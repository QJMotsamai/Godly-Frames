#!/usr/bin/env node
/**
 * Render a deterministic scene module to a PNG sequence for repository media.
 *
 * Uses only the core Node engine (CPU path tracer or deterministic rasterizer,
 * à-trous denoiser, Bloom/Vignette composer, AgX tone mapping, native PNG).
 *
 *   node scripts/render-readme-animation.mjs \
 *     --scene examples/readme-hero.mjs --mode path \
 *     --width 560 --height 315 --fps 12 --duration 3 \
 *     --samples 10 --bounces 4 --out out/readme-hero
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

function parseArgs(argv) {
  const opts = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith('--')) { opts._.push(arg); continue; }
    const key = arg.slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith('--')) opts[key] = true;
    else { opts[key] = next; i++; }
  }
  return opts;
}
const opts = parseArgs(process.argv.slice(2));
const number = (key, fallback) => opts[key] === undefined || opts[key] === true ? fallback : Number(opts[key]);
const scenePath = resolve(opts.scene || opts._[0] || 'examples/readme-hero.mjs');
const width = number('width', 560), height = number('height', 315);
const fps = number('fps', 12), duration = number('duration', 3);
const total = Math.round(fps * duration);
const start = number('start', 0), end = number('end', total);
const mode = opts.mode || 'path';
const samples = number('samples', 10), bounces = number('bounces', 4);
const exposure = number('exposure', 1.05), seed = number('seed', 0);
const outDir = resolve(opts.out || 'out/readme-animation');
const useEffects = opts.effects !== 'false';
mkdirSync(outDir, { recursive: true });

const mod = await import(pathToFileURL(scenePath).href);
const createScene = mod.createScene || mod.default?.createScene;
if (typeof createScene !== 'function') throw new Error(`${scenePath} does not export createScene`);
const { Rasterizer } = await import('../src/render/rasterizer.js');
const { PathTracer } = await import('../src/core/pathtracer.js');
const { Composer, effects } = await import('../src/render/composer.js');
const { denoiseLinear } = await import('../src/render/denoise.js');
const { encodePng } = await import('../src/render/png.js');

const started = Date.now();
for (let frame = start; frame < end; frame++) {
  const time = frame / fps;
  let scene = createScene({ time, frame, fps });
  if (typeof mod.applyFrame === 'function') {
    const next = mod.applyFrame(scene, time);
    if (next && next !== scene) scene = next;
  }
  scene.seek(time);
  let linear;
  if (mode === 'path') {
    const tracer = new PathTracer(scene, {
      width, height, samples, maxBounces: bounces, frame, seed, fireflyClamp: 14,
    });
    linear = tracer.render();
    if (opts.denoise !== 'false') {
      linear = denoiseLinear(linear, width, height, {
        iterations: number('denoise-iters', 3),
        noise: number('denoise-noise', 3.0),
        firefly: number('denoise-firefly', 12),
      });
    }
  } else {
    const raster = new Rasterizer(width, height, { background: scene.background });
    linear = raster.render(scene);
  }
  const composer = new Composer(width, height, useEffects ? [
    effects.bloom({ luminanceThreshold: 1.0, intensity: 0.22, radius: 4, mipmapBlur: true }),
    effects.vignette({ darkness: 0.22 }),
  ] : []);
  const rgb = composer.finish(linear, {
    exposure, toneMapping: opts.tone || 'agx', denoise: false,
  });
  const file = `${outDir}/frame-${String(frame).padStart(5, '0')}.png`;
  writeFileSync(file, encodePng(rgb, width, height));
  if ((frame - start) % 4 === 0 || frame === end - 1) {
    const elapsed = (Date.now() - started) / 1000;
    const done = frame - start + 1;
    console.log(`frame ${frame + 1}/${end}  ${elapsed.toFixed(1)}s  ${(elapsed / done).toFixed(2)}s/frame`);
  }
}
console.log(JSON.stringify({
  ok: true, scene: scenePath, mode, outDir, start, end, width, height, fps,
  samples: mode === 'path' ? samples : undefined, seconds: (Date.now() - started) / 1000,
}));
