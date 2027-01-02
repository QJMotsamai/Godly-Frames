/**
 * Godly Frames v3 — Smart Pro Delivery Pipeline (`godly build`).
 *
 * Automatically detects the fastest production-grade backend available:
 *  - Pro Mode: Chromium / Chrome Headless + FFmpeg (libx264 CRF 18 + AAC) for
 *    1080p60 / 4K30 HTML/CSS/WebGL/Captions delivery.
 *  - Zero-Dep Fallback: Compiles standalone seek-deterministic HTML5 composition,
 *    renders deterministic WAV soundtrack, and supports native CPU 3D/MP4 fallback.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { dirname, resolve, basename } from 'node:path';
import { compileCompositionHtml, computeTimeline } from '../studio/compiler.js';
import { renderSoundtrack } from '../audio/synth.js';
import { encodeWav } from '../audio/wav.js';

function whichBin(names) {
  for (const name of names) {
    const res = spawnSync('which', [name], { encoding: 'utf8' });
    if (res.status === 0 && res.stdout.trim()) return res.stdout.trim();
  }
  return null;
}

/** Probe host machine for Chromium, FFmpeg, Playwright, and CPU cores. */
export function probePipeline() {
  const ffmpeg = whichBin(['ffmpeg']);
  const ffprobe = whichBin(['ffprobe']);
  const chromium = process.env.GODLY_BROWSER_PATH || process.env.CHROME_PATH || process.env.PUPPETEER_EXECUTABLE_PATH
    || whichBin(['chromium', 'chromium-browser', 'google-chrome', 'google-chrome-stable']);
  const coreCount = Math.max(1, cpus().length);
  const pro1080p60Ready = Boolean(ffmpeg && chromium);
  return {
    pro1080p60Ready,
    ffmpeg: ffmpeg || null,
    ffprobe: ffprobe || null,
    chromium: chromium || null,
    cores: coreCount,
    recommendedMode: pro1080p60Ready ? 'chromium-ffmpeg-1080p60' : 'standalone-html-plus-native',
  };
}

/**
 * Compute deterministic frame window for distributed CI / Docker shard rendering.
 * Example: `computeShardWindow(360, '2/4')` => `{ index: 2, total: 4, startFrame: 90, endFrame: 180, frames: 90 }`.
 */
export function computeShardWindow(totalFrames, shardSpec = '1/1') {
  const m = /^(\d+)\/(\d+)$/.exec(String(shardSpec || '1/1').trim());
  if (!m) throw new Error(`Invalid --shard "${shardSpec}". Use format "k/N", e.g. "1/4".`);
  const index = Number(m[1]), total = Number(m[2]);
  if (total < 1 || index < 1 || index > total) throw new Error(`Shard "${shardSpec}" out of range.`);
  const startFrame = Math.floor(((index - 1) * totalFrames) / total);
  const endFrame = Math.floor((index * totalFrames) / total);
  return { index, total, startFrame, endFrame, frames: Math.max(0, endFrame - startFrame) };
}

/**
 * Build a Godly Studio project into production output:
 *  - Always writes the deterministic compiled HTML composition (and optional WAV audio)
 *  - Supports distributed `--shard k/N` planning for parallel CI/Docker rendering
 *  - When Chromium + FFmpeg are available and `format === 'mp4'`, invokes the
 *    sharded 2x-supersampled Chromium + FFmpeg libx264/AAC pipeline (`scripts/fast-pipeline.mjs`).
 */
export function buildComposition(project, {
  out = 'out/godly-video.mp4',
  scale = 1,
  workers,
  shard = '1/1',
  includeAudio = true,
  assetBaseUrl = '',
} = {}) {
  const probe = probePipeline();
  const outPath = resolve(out);
  mkdirSync(dirname(outPath), { recursive: true });
  const timeline = computeTimeline(project);
  const fps = project.fps || 60;
  const totalFrames = Math.max(1, Math.round(timeline.totalDuration * fps));
  const shardWindow = computeShardWindow(totalFrames, shard);
  const html = compileCompositionHtml(project, { assetBaseUrl, loadGoogleFonts: true });

  const stem = basename(outPath).replace(/\.[^.]+$/, '');
  const htmlPath = outPath.endsWith('.html') ? outPath : resolve(dirname(outPath), `${stem}.html`);
  writeFileSync(htmlPath, html, 'utf8');

  let wavPath = null;
  if (includeAudio && project?.soundtrack && project.soundtrack !== 'none') {
    const cutTimes = timeline.clips.slice(1).map(c => c.start);
    const audio = renderSoundtrack({
      duration: timeline.totalDuration,
      sampleRate: 44100,
      style: project.soundtrack,
      cutTimes,
    });
    wavPath = resolve(dirname(outPath), `${stem}.wav`);
    writeFileSync(wavPath, encodeWav(audio.pcm, { sampleRate: audio.sampleRate, channels: audio.channels }));
  }

  if (outPath.endsWith('.html')) {
    return {
      ok: true,
      mode: 'html-bundle',
      htmlPath,
      wavPath,
      width: project.width || 1920,
      height: project.height || 1080,
      fps,
      duration: timeline.totalDuration,
      shard: shardWindow,
      probe,
    };
  }

  if (probe.pro1080p60Ready) {
    const scriptPath = resolve(dirname(new URL(import.meta.url).pathname), '../../scripts/fast-pipeline.mjs');
    if (existsSync(scriptPath)) {
      const args = [
        scriptPath,
        '--composition', htmlPath,
        '--width', String(project.width || 1920),
        '--height', String(project.height || 1080),
        '--fps', String(project.fps || 60),
        '--duration', String(timeline.totalDuration),
        '--scale', String(scale),
        '--workers', String(workers || Math.min(4, probe.cores)),
        '--out', outPath,
      ];
      if (wavPath) args.push('--audio', wavPath);
      const run = spawnSync(process.execPath, args, { encoding: 'utf8', timeout: 600000 });
      if (run.status === 0) {
        return {
          ok: true,
          mode: 'chromium-ffmpeg-1080p60',
          output: outPath,
          htmlPath,
          wavPath,
          width: project.width || 1920,
          height: project.height || 1080,
          fps: project.fps || 60,
          duration: timeline.totalDuration,
          probe,
        };
      }
      return {
        ok: false,
        mode: 'chromium-ffmpeg-1080p60',
        error: run.stderr || run.stdout || `fast-pipeline exited ${run.status}`,
        htmlPath,
        wavPath,
        probe,
      };
    }
  }

  return {
    ok: true,
    mode: 'html-ready-needs-chrome-ffmpeg',
    htmlPath,
    wavPath,
    width: project.width || 1920,
    height: project.height || 1080,
    fps,
    duration: timeline.totalDuration,
    shard: shardWindow,
    probe,
    nextStep: 'Run inside the bundled Dockerfile (`docker compose up`) or install Chromium + FFmpeg to render 1080p60 libx264+AAC MP4 directly.',
  };
}
