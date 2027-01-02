#!/usr/bin/env node
/**
 * Render Godly Frames' 4 flagship 24 fps creative branded motion-graphics + 3D reels:
 *  - Commercial Product Launch (`godly-frames-brand-launch.{mp4,webp}`)
 *  - Kinetic 3D Typography Anthem (`godly-frames-brand-kinetic.{mp4,webp}`)
 *  - Creative Agency Motion Graphics (`godly-frames-brand-agency.{mp4,webp}`)
 *  - 3D Mascot & Creator Brand Intro (`godly-frames-brand-creator.{mp4,webp}`)
 *
 * Every MP4 is natively muxed with H.264 (avc1) + lossless FLAC (fLaC/dfLa) audio
 * using zero FFmpeg, and every WebP is an inline 24-bit smooth preview for GitHub.
 */
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createTemplate } from '../src/templates/packs.js';
import { renderStill } from '../src/render/engine.js';
import { encodePng } from '../src/render/png.js';
import { encodeVideo, inspectMp4 } from '../src/render/encoders.js';

const OUT_DIR = resolve('docs/assets');
mkdirSync(OUT_DIR, { recursive: true });

const REELS = [
  {
    id: 'product-launch',
    slug: 'godly-frames-brand-launch',
    width: 560, height: 314, fps: 24,
    opts: { brand: 'GODLY', headline: 'BUILT FOR CINEMA', tagline: '24 FPS · NATIVE AUDIO · ZERO GPU', duration: 3.5 },
  },
  {
    id: 'agency-motion-reel',
    slug: 'godly-frames-brand-agency',
    width: 480, height: 270, fps: 24,
    opts: { brand: 'GODLY', headline: 'MOTION WITHOUT LIMITS', duration: 3.2 },
  },
  {
    id: 'kinetic-3d-brand',
    slug: 'godly-frames-brand-kinetic',
    width: 480, height: 270, fps: 24,
    opts: { brand: 'GODLY', words: ['CREATE', 'MOTION', 'GODLY'], subtitle: '3D KINETIC TYPOGRAPHY · ZERO BLENDER', duration: 3.0 },
  },
  {
    id: 'character-brand-intro',
    slug: 'godly-frames-brand-creator',
    width: 480, height: 270, fps: 24,
    opts: { brand: 'GODLY', headline: 'MEET YOUR 3D STUDIO', tagline: 'CHARACTERS · MOTION · SOUND', duration: 3.0 },
  },
];

const summary = [];

for (const reel of REELS) {
  const t0 = Date.now();
  const tpl = createTemplate(reel.id, reel.opts);
  const frames = Math.round(reel.fps * tpl.duration);
  const tmpDir = `/tmp/gf-reel-${reel.slug}`;
  rmSync(tmpDir, { recursive: true, force: true });
  mkdirSync(tmpDir, { recursive: true });

  const rgbFrames = [];
  for (let f = 0; f < frames; f++) {
    const time = f / reel.fps;
    const res = renderStill(tpl.createScene({ time, frame: f }), {
      mode: 'raster', width: reel.width, height: reel.height, time, frame: f, toneMapping: 'agx',
    });
    tpl.applyOverlay(res.rgb, reel.width, reel.height, { time, frame: f, frames, fps: reel.fps });
    rgbFrames.push(res.rgb);
    writeFileSync(join(tmpDir, `frame-${String(f).padStart(5, '0')}.png`), encodePng(res.rgb, reel.width, reel.height));
  }

  // 1. Native H.264 + FLAC sound-enabled MP4 (zero FFmpeg)
  const audio = tpl.renderAudio({ sampleRate: 22050 });
  const encoded = encodeVideo(rgbFrames, {
    format: 'mp4', encoder: 'h264', qp: 24,
    fps: reel.fps, width: reel.width, height: reel.height, audio,
  });
  const mp4Path = join(OUT_DIR, `${reel.slug}.mp4`);
  writeFileSync(mp4Path, encoded.data);
  const inspected = inspectMp4(encoded.data);
  if (!inspected.valid) throw new Error(`Invalid MP4 container for ${reel.slug}`);

  // 2. Smooth 24 fps animated WebP for GitHub README inline playback
  const webpPath = join(OUT_DIR, `${reel.slug}.webp`);
  const py = spawnSync('python3', ['-c', `
import glob, sys
from PIL import Image
files = sorted(glob.glob(sys.argv[1] + '/frame-*.png'))
imgs = [Image.open(f).convert('RGB') for f in files]
dur = int(round(1000 / int(sys.argv[3])))
imgs[0].save(sys.argv[2], format='WEBP', save_all=True, append_images=imgs[1:], duration=dur, loop=0, quality=80, method=4)
`, tmpDir, webpPath, String(reel.fps)], { encoding: 'utf8' });
  if (py.status !== 0) throw new Error(`WebP encode failed for ${reel.slug}: ${py.stderr}`);

  const mp4Kb = Math.round(encoded.data.length / 1024);
  const webpKb = Math.round((await import('node:fs')).statSync(webpPath).size / 1024);
  const sha = createHash('sha256').update(encoded.data).digest('hex').slice(0, 12);
  summary.push({
    slug: reel.slug,
    template: reel.id,
    resolution: `${reel.width}x${reel.height}`,
    fps: reel.fps,
    frames,
    container: encoded.container,
    hasAudio: encoded.hasAudio,
    mp4Kb,
    webpKb,
    sha256Prefix: sha,
    elapsedMs: Date.now() - t0,
  });
  console.log(`Rendered ${reel.slug}: ${frames}f @ ${reel.fps}fps (${reel.width}x${reel.height}) — MP4 ${mp4Kb} KB (${encoded.container}), WebP ${webpKb} KB in ${Date.now() - t0}ms`);
}

console.log(JSON.stringify({ ok: true, reels: summary }, null, 2));
