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
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { cpus, tmpdir } from 'node:os';
import { dirname, extname, resolve, basename, join } from 'node:path';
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

/**
 * Probe FFmpeg for a working hardware H.264 encoder (NVENC / VideoToolbox / QSV / VAAPI)
 * with a live 1-frame null-mux check so CPU-only environments cleanly fall back to libx264.
 */
export function detectBestH264Encoder(ffmpegBin = null, requested = 'auto') {
  const bin = ffmpegBin || whichBin(['ffmpeg']);
  const mode = String(requested || 'auto').toLowerCase();
  if (!bin || mode === 'cpu' || mode === 'x264' || mode === 'libx264') {
    return { encoder: 'libx264', hw: false, label: 'CPU libx264' };
  }
  const listRes = spawnSync(bin, ['-hide_banner', '-encoders'], { encoding: 'utf8', timeout: 5000 });
  const avail = listRes.stdout || '';
  const candidates = [
    { id: 'nvenc', encoder: 'h264_nvenc', label: 'NVIDIA NVENC GPU' },
    { id: 'videotoolbox', encoder: 'h264_videotoolbox', label: 'Apple VideoToolbox GPU' },
    { id: 'qsv', encoder: 'h264_qsv', label: 'Intel QSV GPU' },
    { id: 'vaapi', encoder: 'h264_vaapi', label: 'Linux VAAPI GPU' },
  ].filter(c => mode === 'auto' || mode === c.id || mode === c.encoder);
  for (const cand of candidates) {
    if (!avail.includes(cand.encoder)) continue;
    const probe = spawnSync(bin, [
      '-hide_banner', '-loglevel', 'error',
      '-f', 'lavfi', '-i', 'color=c=black:s=256x256:d=0.04:r=25',
      '-frames:v', '1', '-pix_fmt', 'yuv420p',
      '-c:v', cand.encoder, '-f', 'null', '-',
    ], { encoding: 'utf8', timeout: 5000 });
    if (probe.status === 0) return { encoder: cand.encoder, hw: true, label: cand.label };
  }
  return { encoder: 'libx264', hw: false, label: 'CPU libx264' };
}

/** Probe host machine for Chromium, FFmpeg, hardware GPU encoder, and CPU cores. */
export function probePipeline() {
  const ffmpeg = whichBin(['ffmpeg']);
  const ffprobe = whichBin(['ffprobe']);
  const chromium = process.env.GODLY_BROWSER_PATH || process.env.CHROME_PATH || process.env.PUPPETEER_EXECUTABLE_PATH
    || whichBin(['chromium', 'chromium-browser', 'google-chrome', 'google-chrome-stable']);
  const coreCount = Math.max(1, cpus().length);
  const pro1080p60Ready = Boolean(ffmpeg && chromium);
  const hwEncoder = detectBestH264Encoder(ffmpeg, 'auto');
  return {
    pro1080p60Ready,
    ffmpeg: ffmpeg || null,
    ffprobe: ffprobe || null,
    chromium: chromium || null,
    hwEncoder,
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

const TRANSCODE_VIDEO_EXTS = new Set(['.mp4', '.mov', '.m4v', '.mkv', '.avi']);

/**
 * Guarantee any local video (iPhone HEVC/H.264 .mov/.mp4, Loom screen recording, etc.)
 * plays & seeks frame-exact inside open-source Chromium Headless Shell by auto-creating
 * a deterministic SHA-256 cached VP8/Opus .webm proxy with tight 15-frame keyframe intervals.
 */
export function ensureBrowserPlayableVideo(filePath, {
  proxyDir = DEFAULT_UPLOADS_DIR,
  ffmpegBin = null,
} = {}) {
  if (!filePath) return { path: filePath, originalPath: filePath, transcoded: false, cached: false };
  const abs = resolve(filePath);
  if (!existsSync(abs)) return { path: filePath, originalPath: abs, transcoded: false, cached: false };
  const ext = extname(abs).toLowerCase();
  if (!TRANSCODE_VIDEO_EXTS.has(ext)) {
    return { path: abs, originalPath: abs, transcoded: false, cached: false };
  }
  const bin = ffmpegBin || whichBin(['ffmpeg']);
  if (!bin) {
    return { path: abs, originalPath: abs, transcoded: false, cached: false, reason: 'ffmpeg-not-installed' };
  }
  const st = statSync(abs);
  const sig = createHash('sha256')
    .update(`${abs}|${st.size}|${Math.floor(st.mtimeMs)}`)
    .digest('hex')
    .slice(0, 16);
  const targetDir = resolve(proxyDir);
  mkdirSync(targetDir, { recursive: true });
  const proxyName = `proxy-${sig}.webm`;
  const proxyPath = join(targetDir, proxyName);
  if (existsSync(proxyPath) && statSync(proxyPath).size > 256) {
    return { path: proxyPath, name: proxyName, originalPath: abs, transcoded: true, cached: true };
  }
  const res = spawnSync(bin, [
    '-y', '-hide_banner', '-loglevel', 'error',
    '-i', abs,
    '-c:v', 'libvpx', '-b:v', '2.5M', '-deadline', 'realtime', '-cpu-used', '4', '-g', '15', '-pix_fmt', 'yuv420p',
    '-c:a', 'libopus', '-b:a', '128k',
    proxyPath,
  ], { encoding: 'utf8', timeout: 180000 });
  if (res.status === 0 && existsSync(proxyPath) && statSync(proxyPath).size > 256) {
    return { path: proxyPath, name: proxyName, originalPath: abs, transcoded: true, cached: false };
  }
  // Retry video-only (for silent screen recordings without an audio stream)
  const resSilent = spawnSync(bin, [
    '-y', '-hide_banner', '-loglevel', 'error',
    '-i', abs, '-an',
    '-c:v', 'libvpx', '-b:v', '2.5M', '-deadline', 'realtime', '-cpu-used', '4', '-g', '15', '-pix_fmt', 'yuv420p',
    proxyPath,
  ], { encoding: 'utf8', timeout: 180000 });
  if (resSilent.status === 0 && existsSync(proxyPath) && statSync(proxyPath).size > 256) {
    return { path: proxyPath, name: proxyName, originalPath: abs, transcoded: true, cached: false };
  }
  return { path: abs, originalPath: abs, transcoded: false, cached: false, error: res.stderr || resSilent.stderr };
}

function resolveLocalMedia(ref, uploadsDir) {
  const s = String(ref || '').trim();
  if (!s || /^https?:\/\//i.test(s) || /^data:/i.test(s)) return null;
  if (s.startsWith('/uploads/')) {
    const candidate = resolve(uploadsDir, basename(s));
    if (candidate.startsWith(resolve(uploadsDir)) && existsSync(candidate)) return candidate;
    return null;
  }
  const abs = resolve(s);
  return existsSync(abs) ? abs : null;
}

function extractVideoAudioToPcm(videoPath, { trimStart = 0, duration, sampleRate = 44100, ffmpegBin }) {
  if (!ffmpegBin || !videoPath || !existsSync(videoPath)) return null;
  const tmpWav = join(tmpdir(), `godly-vaudio-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}.wav`);
  try {
    const args = [
      '-y', '-hide_banner', '-loglevel', 'error',
      '-ss', String(Math.max(0, Number(trimStart) || 0)),
      '-t', String(Math.max(0.05, Number(duration) || 1)),
      '-i', videoPath,
      '-vn', '-acodec', 'pcm_s16le', '-ar', String(sampleRate), '-ac', '2',
      tmpWav,
    ];
    const res = spawnSync(ffmpegBin, args, { encoding: 'utf8', timeout: 30000 });
    if (res.status !== 0 || !existsSync(tmpWav)) return null;
    const buf = readFileSync(tmpWav);
    if (buf.length <= 44) return null;
    return decodeWav(buf, { targetSampleRate: sampleRate, targetChannels: 2 });
  } catch {
    return null;
  } finally {
    try { if (existsSync(tmpWav)) unlinkSync(tmpWav); } catch {}
  }
}

/**
 * Render unified multi-track stereo PCM audio for a project:
 *   A1: procedural studio soundtrack (cut-synced to V1 clip boundaries)
 *   A2: optional WAV voiceover (`project.voiceoverUrl`) with automatic A1 ducking
 *   A3: embedded audio tracks from timeline `<video>` B-roll/avatar clips & V2 video overlays (with A1 ducking)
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
  let videoAudioCount = 0;

  if (style !== 'none') {
    const bed = renderSoundtrack({ duration: timeline.totalDuration, sampleRate, style, cutTimes });
    mixer.addTrack({ pcm: bed.pcm, start: 0, volume: 0.9, role: 'music' });
    hasMusic = true;
  }

  if (voiceRef) {
    const vPath = resolveLocalMedia(voiceRef, uploadsDir);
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

  // Extract & mix embedded audio from V1 video clips (`video-broll-stage`, etc.) and V2 video overlays
  const ffmpegBin = whichBin(['ffmpeg']);
  if (ffmpegBin) {
    for (const clip of timeline.clips) {
      const p = clip.props || {};
      const vol = p.videoVolume === undefined ? 1.0 : Number(p.videoVolume);
      if (!p.videoUrl || !(vol > 0)) continue;
      const vPath = resolveLocalMedia(p.videoUrl, uploadsDir);
      if (!vPath) continue;
      const extracted = extractVideoAudioToPcm(vPath, {
        trimStart: Number(p.trimStart) || 0,
        duration: clip.duration,
        sampleRate,
        ffmpegBin,
      });
      if (extracted && extracted.pcm && extracted.pcm.length) {
        mixer.addTrack({ pcm: extracted.pcm, start: clip.start, volume: Math.min(2, vol), role: 'voice' });
        hasVoice = true;
        videoAudioCount++;
      }
    }
    for (const ov of (timeline.overlays || [])) {
      if (ov.type !== 'video' || !ov.url) continue;
      const vol = ov.volume === undefined ? 1.0 : Number(ov.volume);
      if (!(vol > 0)) continue;
      const vPath = resolveLocalMedia(ov.url, uploadsDir);
      if (!vPath) continue;
      const extracted = extractVideoAudioToPcm(vPath, {
        trimStart: Number(ov.trimStart) || 0,
        duration: ov.duration,
        sampleRate,
        ffmpegBin,
      });
      if (extracted && extracted.pcm && extracted.pcm.length) {
        mixer.addTrack({ pcm: extracted.pcm, start: ov.start, volume: Math.min(2, vol), role: 'voice' });
        hasVoice = true;
        videoAudioCount++;
      }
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
    videoAudioCount,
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
  hwaccel = 'auto',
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

  // Auto-proxy any local H.264/HEVC .mp4/.mov video clips to VP8 .webm for open-source Chromium frame-exact seeking
  // while keeping original high-quality files intact for renderProjectAudio() extraction.
  const htmlProject = structuredClone(project);
  const ffmpegBin = probe.ffmpeg;
  if (ffmpegBin) {
    const rewriteVideoRef = (ref) => {
      const local = resolveLocalMedia(ref, uploadsDir);
      if (!local) return ref;
      const proxied = ensureBrowserPlayableVideo(local, { proxyDir: uploadsDir, ffmpegBin });
      if (proxied.transcoded && proxied.name) return `/uploads/${proxied.name}`;
      return ref;
    };
    for (const clip of (htmlProject.clips || [])) {
      if (clip?.props?.videoUrl) clip.props.videoUrl = rewriteVideoRef(clip.props.videoUrl);
    }
    for (const ov of (htmlProject.overlays || [])) {
      if (ov?.type === 'video' && ov.url) ov.url = rewriteVideoRef(ov.url);
    }
  }
  const html = compileCompositionHtml(htmlProject, { assetBaseUrl, loadGoogleFonts: true });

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
        '--hwaccel', String(hwaccel || 'auto'),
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
