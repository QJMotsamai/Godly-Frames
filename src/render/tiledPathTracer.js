/**
 * Tile-based multi-core `worker_threads` path tracer.
 *
 * Splits each frame into deterministic rectangular tiles and distributes them
 * across a reusable pool of Node.js worker threads. Because every pixel's
 * random stream is keyed purely by (frame, x, y, sample), the assembled linear
 * radiance buffer is bit-for-bit identical to single-threaded PathTracer.render().
 */
import { Worker } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { Composer } from './composer.js';
import { denoiseLinear } from './denoise.js';
import { encodePng } from './png.js';

const WORKER_FILE = join(dirname(fileURLToPath(import.meta.url)), 'tileWorker.mjs');

export class TileRenderPool {
  constructor(workerCount = Math.max(1, availableParallelism())) {
    this.workerCount = Math.max(1, workerCount | 0);
    this.workers = [];
    this.revision = 0;
  }

  _ensureWorkers() {
    while (this.workers.length < this.workerCount) {
      this.workers.push(new Worker(WORKER_FILE, { execArgv: [] }));
    }
  }

  /**
   * Render a single path-traced frame across worker threads using tiles.
   * Returns `{ linear, rgb, png, width, height, tiles, workers, ms }`.
   */
  async renderFrame({
    modulePath,
    sceneJson,
    sceneProps,
    width = 640,
    height = 360,
    frame = 0,
    fps = 24,
    time = frame / fps,
    samples = 8,
    maxBounces = 4,
    seed = 0,
    fireflyClamp = 50,
    tileSize = 64,
    denoise = false,
    denoiseOptions = {},
    effects = [],
    exposure = 1,
    toneMapping = 'agx',
    encode = false,
  }) {
    if (!modulePath && sceneJson === undefined) {
      throw new Error('TileRenderPool.renderFrame: supply modulePath or sceneJson');
    }
    this._ensureWorkers();
    const started = Date.now();
    this.revision++;
    const sceneRevision = this.revision;

    // Build deterministic tile list
    const tiles = [];
    let id = 0;
    for (let y0 = 0; y0 < height; y0 += tileSize) {
      const y1 = Math.min(height, y0 + tileSize);
      for (let x0 = 0; x0 < width; x0 += tileSize) {
        const x1 = Math.min(width, x0 + tileSize);
        tiles.push({ id: id++, x0, y0, x1, y1 });
      }
    }

    const linear = new Float32Array(width * height * 3);
    let nextIdx = 0;
    let completed = 0;

    await new Promise((resolve, reject) => {
      let failed = false;
      const activeWorkers = this.workers.slice(0, Math.min(this.workers.length, tiles.length));
      const cleanup = () => {
        for (const w of activeWorkers) {
          w.removeAllListeners('message');
          w.removeAllListeners('error');
        }
      };
      const dispatch = worker => {
        if (failed || nextIdx >= tiles.length) return;
        const tile = tiles[nextIdx++];
        worker.postMessage({
          id: tile.id,
          modulePath,
          sceneJson,
          sceneProps,
          sceneRevision,
          width, height, frame, fps, time,
          samples, maxBounces, seed, fireflyClamp,
          x0: tile.x0, y0: tile.y0, x1: tile.x1, y1: tile.y1,
        });
      };

      for (const worker of activeWorkers) {
        worker.on('message', msg => {
          if (failed) return;
          if (!msg.ok) {
            failed = true; cleanup();
            reject(new Error(msg.error || 'Tile worker failed'));
            return;
          }
          // Copy tile into full linear radiance buffer
          const tw = msg.x1 - msg.x0;
          const th = msg.y1 - msg.y0;
          for (let row = 0; row < th; row++) {
            const srcOff = row * tw * 3;
            const dstOff = ((msg.y0 + row) * width + msg.x0) * 3;
            linear.set(msg.tile.subarray(srcOff, srcOff + tw * 3), dstOff);
          }
          completed++;
          if (completed === tiles.length) {
            cleanup();
            resolve();
          } else {
            dispatch(worker);
          }
        });
        worker.on('error', err => {
          if (failed) return;
          failed = true; cleanup();
          reject(err);
        });
        dispatch(worker);
      }
    });

    const denoised = denoise ? denoiseLinear(linear, width, height, denoiseOptions) : linear;
    const composer = new Composer(width, height, effects);
    const rgb = composer.finish(denoised, { exposure, toneMapping, denoise: false });
    const png = encode ? encodePng(rgb, width, height) : null;

    return {
      linear,
      rgb,
      png,
      width,
      height,
      tiles: tiles.length,
      workers: Math.min(this.workers.length, tiles.length),
      ms: Date.now() - started,
    };
  }

  async close() {
    await Promise.all(this.workers.map(w => w.terminate()));
    this.workers = [];
  }
}

/** One-shot helper for rendering a single path-traced frame with worker_threads tiles. */
export async function renderTiledFrame(options) {
  const pool = new TileRenderPool(options.workers);
  try {
    return await pool.renderFrame(options);
  } finally {
    await pool.close();
  }
}
