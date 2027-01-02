/**
 * Deterministic tile worker for parallel CPU path tracing.
 *
 * Caches the built PathTracer + BVH for the current (sourceKey, frame, time,
 * width, height) so a worker can render multiple tiles from the same frame
 * without rebuilding the BVH on every tile. Every pixel uses pure
 * (frame, x, y, sample) low-discrepancy seeding, guaranteeing byte-exact
 * identity with single-threaded PathTracer.render().
 */
import { parentPort } from 'node:worker_threads';
import { pathToFileURL } from 'node:url';
import { PathTracer } from '../core/pathtracer.js';
import { sceneFromJSON } from '../director/director.js';

let cachedKey = null;
let cachedTracer = null;
const moduleCache = new Map();

async function getModule(modulePath) {
  let mod = moduleCache.get(modulePath);
  if (!mod) {
    mod = await import(pathToFileURL(modulePath).href);
    moduleCache.set(modulePath, mod);
  }
  return mod;
}

async function getTracer(job) {
  const key = `${job.modulePath || 'json'}|${job.frame}|${job.time}|${job.width}|${job.height}|${job.samples}|${job.maxBounces}|${job.seed}|${job.fireflyClamp}|${job.sceneRevision || 0}`;
  if (cachedKey === key && cachedTracer) return cachedTracer;

  let scene;
  if (job.sceneJson !== undefined) {
    scene = sceneFromJSON(job.sceneJson).seek(job.time);
  } else {
    const mod = await getModule(job.modulePath);
    if (typeof mod.createScene === 'function') {
      scene = mod.createScene({ time: job.time, frame: job.frame, fps: job.fps, ...(job.sceneProps || {}) });
    } else if (typeof mod.default?.createScene === 'function') {
      scene = mod.default.createScene({ time: job.time, frame: job.frame, fps: job.fps, ...(job.sceneProps || {}) });
    } else {
      scene = mod.scene || mod.default;
    }
    if (typeof mod.applyFrame === 'function') {
      const next = mod.applyFrame(scene, job.time);
      if (next && next !== scene) scene = next;
    }
    scene.seek(job.time);
  }

  cachedTracer = new PathTracer(scene, {
    width: job.width,
    height: job.height,
    samples: job.samples,
    maxBounces: job.maxBounces,
    frame: job.frame,
    seed: job.seed,
    fireflyClamp: job.fireflyClamp,
  });
  cachedKey = key;
  return cachedTracer;
}

parentPort.on('message', async msg => {
  try {
    const tracer = await getTracer(msg);
    const tile = tracer.renderRegion(msg.x0, msg.y0, msg.x1, msg.y1);
    parentPort.postMessage(
      { ok: true, id: msg.id, x0: msg.x0, y0: msg.y0, x1: msg.x1, y1: msg.y1, tile },
      [tile.buffer],
    );
  } catch (err) {
    parentPort.postMessage({ ok: false, id: msg.id, error: String(err?.stack || err) });
  }
});
