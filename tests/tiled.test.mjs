import test from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { PathTracer } from '../src/core/pathtracer.js';
import { renderTiledFrame, TileRenderPool } from '../src/render/tiledPathTracer.js';
import { createScene } from '../examples/readme-hero.mjs';

const HERO_PATH = resolve('examples/readme-hero.mjs');

test('PathTracer.renderRegion matches full PathTracer.render bit-for-bit', () => {
  const scene = createScene({ time: 0.4 });
  const w = 48, h = 32;
  const pt = new PathTracer(scene, { width: w, height: h, samples: 2, maxBounces: 3, frame: 2 });
  const full = pt.render();

  const stitched = new Float32Array(w * h * 3);
  const tiles = [
    [0, 0, 24, 16],
    [24, 0, 48, 16],
    [0, 16, 24, 32],
    [24, 16, 48, 32],
  ];
  for (const [x0, y0, x1, y1] of tiles) {
    const sub = pt.renderRegion(x0, y0, x1, y1);
    const tw = x1 - x0;
    for (let dy = 0; dy < y1 - y0; dy++) {
      const dst = ((y0 + dy) * w + x0) * 3;
      const src = dy * tw * 3;
      stitched.set(sub.subarray(src, src + tw * 3), dst);
    }
  }
  assert.deepEqual(stitched, full, 'Tiled PathTracer.renderRegion must be bit-identical to full render()');
});

test('worker_threads TileRenderPool matches single-threaded PathTracer bit-for-bit and is deterministic', async () => {
  const w = 64, h = 36;
  const time = 0.25, frame = 1, samples = 2, maxBounces = 3;
  const expected = new PathTracer(createScene({ time }), { width: w, height: h, samples, maxBounces, frame }).render();

  const run1 = await renderTiledFrame({
    modulePath: HERO_PATH, width: w, height: h, time, frame, samples, maxBounces, workers: 2, tileSize: 32,
  });
  assert.deepEqual(run1.linear, expected, 'Multi-worker tiled render must match single-threaded render bit-for-bit');
  assert.equal(run1.workers, 2);
  assert.ok(run1.tiles >= 4);

  const pool = new TileRenderPool({ workers: 2, tileSize: 32 });
  try {
    const run2 = await pool.renderFrame({
      modulePath: HERO_PATH, width: w, height: h, time, frame, samples, maxBounces,
    });
    assert.deepEqual(run2.linear, run1.linear, 'Repeated tiled renders must be deterministic');
  } finally {
    await pool.close();
  }
});
