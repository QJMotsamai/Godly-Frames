/**
 * Godly Frames v3.2 — Smart Pro Delivery Pipeline (`godly build` & `godly concat`).
 *
 * Automatically detects the fastest production-grade backend available:
 *  - Pro Mode: Chromium / Chrome Headless + FFmpeg (libx264 CRF 18 + AAC) for
 *    1080p60 / 4K30 HTML/CSS/WebGL/Captions delivery, with full `--shard k/N`
 *    multi-runner CI/Docker frame sharding and `godly concat` lossless stitching.
 *  - Unified Multi-Track Audio: Mixes A1 procedural soundtrack + A2 uploaded WAV
 *    voiceover with automatic ducking (`AudioTimeline`) identically in Studio & CLI.
 *  - Zero-Dep Fallback: Compiles standalone seek-deterministic HTML5 composition,
 *    renders deterministic mixed WAV soundtrack, and supports native CPU 3D/MP4 fallback.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { dirname, resolve, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compileCompositionHtml, computeTimeline } from '../studio/compiler.js';
import { renderSoundtrack } from '../audio/synth.js';
import { encodeWav, decodeWav } from '../audio/wav.js';
import { AudioTimeline } from '../audio/mixer.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, '../..');
const DEFAULT_UPLOADS_DIR = resolve(REPO_ROOT, '.godly-uploads');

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
 * Render unified multi-track stereo PCM audio for a project:
 *   A1: procedural studio soundtrack (cut-synced to V1 clip boundaries)
 *   A2: optional WAV voiceover (`project.voiceoverUrl` or file path) with automatic A1 ducking
 */
export function renderProjectAudio(project, {
  sampleRate = 44100,
  uploadsDir = DEFAULT_UPLOADS_DIR,
} = {}) {
  const timeline = computeTimeline(project);
  const style = project?.soundtrack || 'launch';
  const voiceRef = String(project?.voiceoverUrl || '').trim();
  const cutTimes = timeline.clips.slice(1).map(c => c.start);
  const mixer = new AudioTimeline({ duration: timeline.totalDuration, sampleRate, channels: 2 });
  let hasMusic = false;
  let hasVoice = false;

  if (style !== 'none') {
    const bed = renderSoundtrack({ duration: timeline.totalDuration, sampleRate, style, cutTimes });
    mixer.addTrack({ pcm: bed.pcm, start: 0, volume: 0.9, role: 'music' });
    hasMusic = true;
  }

  if (voiceRef) {
    let vPath = null;
    if (voiceRef.startsWith('/uploads/')) {
      const candidate = resolve(uploadsDir, basename(voiceRef));
      if (candidate.startsWith(resolve(uploadsDir)) && existsSync(candidate)) vPath = candidate;
    } else if (existsSync(resolve(voiceRef))) {
      vPath = resolve(voiceRef);
    }
    if (vPath && vPath.toLowerCase().endsWith('.wav')) {
      const decoded = decodeWav(readFileSync(vPath), { targetSampleRate: sampleRate, targetChannels: 2 });
      mixer.addTrack({
        pcm: decoded.pcm,
        start: Number(project?.voiceoverStart) || 0,
        volume: 1.0,
        role: 'voice',
      });
      hasVoice = true;
    }
  }

  if (!hasMusic && !hasVoice) return null;
  const mixed = mixer.mix({ duckMusic: 0.32 });
  return {
    pcm: mixed.pcm,
    sampleRate,
    channels: 2,
    duration: timeline.totalDuration,
    hasMusic,
    hasVoice,
  };
}

/**
 * Compute real normalized RMS waveform peak buckets (0..1) from interleaved stereo PCM.
 * Used by the Studio timeline so the Audio track renders actual signal energy, not fake bars.
 */
export function computeWaveformPeaks(pcm, channels = 2, buckets = 128) {
  if (!pcm || !pcm.length) return Array.from({ length: buckets }, () => 0.05);
  const totalSamples = Math.floor(pcm.length / channels);
  const step = Math.max(1, Math.floor(totalSamples / buckets));
  const raw = new Float32Array(buckets);
  let maxVal = 1e-4;
  for (let b = 0; b < buckets; b++) {
    const start = b * step;
    const end = Math.min(totalSamples, start + step);
    let sumSq = 0;
    let count = 0;
    for (let s = start; s < end; s += Math.max(1, Math.floor(step / 64))) {
      const idx = s * channels;
      const mono = channels === 2 ? (pcm[idx] + pcm[idx + 1]) * 0.5 : pcm[idx];
      sumSq += mono * mono;
      count++;
    }
    const rms = count ? Math.sqrt(sumSq / count) : 0;
    raw[b] = rms;
    if (rms > maxVal) maxVal = rms;
  }
  return Array.from(raw, v => Number(Math.max(0.06, Math.min(1, v / maxVal)).toFixed(3)));
}

/**
 * Build a Godly Studio project into production output:
 *  - Always writes the deterministic compiled HTML composition (and unified mixed WAV audio)
 *  - Passes exact `--start-frame` / `--end-frame` shard windows into Chromium + FFmpeg
 *  - For single-shard MP4 builds, muxes the mixed A1+A2 WAV directly into AAC 192k
 *  - For multi-shard builds (`--shard k/N`, N > 1), emits video-only shard MP4s + full WAV
 *    ready to stitch seamlessly with `godly concat`.
 */
export function buildComposition(project, {
  out = 'out/godly-video.mp4',
  scale = 1,
  workers,
  shard = '1/1',
  pipe = true,
  includeAudio = true,
  assetBaseUrl = '',
  uploadsDir = DEFAULT_UPLOADS_DIR,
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
  let audioMeta = { hasMusic: false, hasVoice: false };
  if (includeAudio) {
    const mixed = renderProjectAudio(project, { sampleRate: 44100, uploadsDir });
    if (mixed) {
      wavPath = resolve(dirname(outPath), `${stem}.wav`);
      writeFileSync(wavPath, encodeWav(mixed.pcm, { sampleRate: mixed.sampleRate, channels: mixed.channels }));
      audioMeta = { hasMusic: mixed.hasMusic, hasVoice: mixed.hasVoice };
    }
  }

  if (outPath.endsWith('.html')) {
    return {
      ok: true,
      mode: 'html-bundle',
      htmlPath,
      wavPath,
      audio: audioMeta,
      width: project.width || 1920,
      height: project.height || 1080,
      fps,
      duration: timeline.totalDuration,
      shard: shardWindow,
      probe,
    };
  }

  if (probe.pro1080p60Ready) {
    const scriptPath = resolve(__dirname, '../../scripts/fast-pipeline.mjs');
    if (existsSync(scriptPath)) {
      const args = [
        scriptPath,
        '--composition', htmlPath,
        '--width', String(project.width || 1920),
        '--height', String(project.height || 1080),
        '--fps', String(fps),
        '--duration', String(timeline.totalDuration),
        '--start-frame', String(shardWindow.startFrame),
        '--end-frame', String(shardWindow.endFrame),
        '--scale', String(scale),
        '--workers', String(workers || Math.min(4, probe.cores)),
        '--out', outPath,
      ];
      if (pipe) args.push('--pipe');
      // Mux full audio only on single-shard renders; multi-shard renders mux audio in `godly concat`
      if (wavPath && shardWindow.total === 1) args.push('--audio', wavPath);
      const run = spawnSync(process.execPath, args, { encoding: 'utf8', timeout: 600000 });
      if (run.status === 0) {
        return {
          ok: true,
          mode: 'chromium-ffmpeg-1080p60',
          output: outPath,
          htmlPath,
          wavPath,
          audio: audioMeta,
          width: project.width || 1920,
          height: project.height || 1080,
          fps,
          duration: timeline.totalDuration,
          shard: shardWindow,
          probe,
        };
      }
      return {
        ok: false,
        mode: 'chromium-ffmpeg-1080p60',
        error: run.stderr || run.stdout || `fast-pipeline exited ${run.status}`,
        htmlPath,
        wavPath,
        shard: shardWindow,
        probe,
      };
    }
  }

  return {
    ok: true,
    mode: 'html-ready-needs-chrome-ffmpeg',
    htmlPath,
    wavPath,
    audio: audioMeta,
    width: project.width || 1920,
    height: project.height || 1080,
    fps,
    duration: timeline.totalDuration,
    shard: shardWindow,
    probe,
    nextStep: 'Run inside the bundled Dockerfile (`docker compose up`), GitHub Actions workflow, or install Chromium + FFmpeg to render 1080p60 libx264+AAC MP4 directly.',
  };
}

/**
 * Losslessly stitch distributed MP4 shards produced with `--shard k/N` into one final MP4,
 * optionally muxing the unified mixed WAV soundtrack (`--audio`) into AAC 192k with `+faststart`.
 */
export function concatShards(shardPaths, {
  out = 'out/final.mp4',
  audio = null,
} = {}) {
  if (!Array.isArray(shardPaths) || shardPaths.length === 0) {
    throw new Error('concatShards requires at least one shard MP4 path.');
  }
  const resolvedShards = shardPaths.map(p => resolve(p));
  for (const p of resolvedShards) {
    if (!existsSync(p)) throw new Error(`Shard file not found: ${p}`);
  }
  const outPath = resolve(out);
  mkdirSync(dirname(outPath), { recursive: true });
  const listPath = resolve(dirname(outPath), `${basename(outPath)}.concat.txt`);
  const listBody = resolvedShards.map(p => `file '${p.replace(/'/g, "'\\''")}'`).join('\n') + '\n';
  writeFileSync(listPath, listBody, 'utf8');

  const probe = probePipeline();
  const audioPath = audio ? resolve(audio) : null;
  if (audioPath && !existsSync(audioPath)) throw new Error(`Audio file not found: ${audioPath}`);

  if (!probe.ffmpeg) {
    return {
      ok: true,
      mode: 'concat-manifest-only',
      listPath,
      shards: resolvedShards,
      audioPath,
      output: outPath,
      nextStep: `Run ffmpeg -y -f concat -safe 0 -i "${listPath}"${audioPath ? ` -i "${audioPath}" -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -shortest` : ' -c copy'} -movflags +faststart "${outPath}"`,
    };
  }

  const args = ['-y', '-hide_banner', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', listPath];
  if (audioPath) {
    args.push('-i', audioPath, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest');
  } else {
    args.push('-c', 'copy');
  }
  args.push('-movflags', '+faststart', outPath);

  const run = spawnSync(probe.ffmpeg, args, { encoding: 'utf8', timeout: 300000 });
  if (run.status !== 0) {
    throw new Error(`ffmpeg concat failed (${run.status}): ${run.stderr || run.stdout}`);
  }
  return {
    ok: true,
    mode: 'ffmpeg-concat',
    output: outPath,
    listPath,
    shards: resolvedShards,
    audioPath,
  };
}
