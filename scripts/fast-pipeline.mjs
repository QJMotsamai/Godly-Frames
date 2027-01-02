#!/usr/bin/env node
/**
 * CPU-fast 2x-supersampled motion pipeline for GODLY-FRAMES.
 *
 * Bun + Playwright Chromium Headless Shell (deviceScaleFactor: 2) + sharded
 * parallel PNG capture + FFmpeg lanczos downscale and high-quality encode.
 * This is an optional presentation/composition path: the core 3D engine stays
 * zero-dependency and deterministic.
 *
 *   bun scripts/fast-pipeline.mjs \
 *     --composition examples/repo-fast-explainer.html \
 *     --width 1920 --height 1080 --fps 60 --duration 6 --scale 2 --workers 2 \
 *     --out docs/assets/godly-frames-readme-preview.mp4
 *
 * Optional native footage and sample-accurate audio mixing (no browser
 * screenshot of footage or audio):
 *
 *   ... --footage clip.mp4 --audio music.wav --out composed.mp4
 *
 * Compositions expose a deterministic `window.godlySeek(seconds)` (or
 * `window.frame(seconds)` / `window.timeline.time(seconds)`) function.
 */
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, openSync, readSync, closeSync, readFileSync, statSync } from 'node:fs';
import { cpus, homedir } from 'node:os';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SCRIPT = fileURLToPath(import.meta.url);
const REPO_ROOT = resolve(dirname(SCRIPT), '..');

function parseArgs(argv) {
  const opts = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next === undefined || next.startsWith('--')) opts[key] = true;
      else { opts[key] = next; i++; }
    } else opts._.push(a);
  }
  return opts;
}

function firstExisting(...paths) {
  for (const p of paths) if (p && existsSync(p)) return p;
  return null;
}

function findRuntime(preferred) {
  const candidates = preferred === 'bun'
    ? [join(homedir(), '.bun', 'bin', 'bun'), 'bun']
    : preferred === 'node'
      ? [process.execPath]
      : [join(homedir(), '.bun', 'bin', 'bun'), process.execPath];
  for (const c of candidates) {
    if (c === 'bun' || c === process.execPath) return c;
    if (existsSync(c)) return c;
  }
  return process.execPath;
}

function findFfmpeg() {
  return firstExisting(
    process.env.FFMPEG_PATH,
    join(homedir(), '.local', 'bin', 'ffmpeg'),
    'ffmpeg',
  ) || 'ffmpeg';
}

/**
 * Probe FFmpeg for a working hardware H.264 encoder (NVENC / VideoToolbox / QSV / VAAPI)
 * verified with a 1-frame null-mux test so CPU-only containers fall back cleanly to libx264.
 */
function detectBestH264Encoder(ffmpegBin, requested = 'auto') {
  const mode = String(requested || 'auto').toLowerCase();
  if (mode === 'cpu' || mode === 'x264' || mode === 'libx264') {
    return { encoder: 'libx264', hw: false, label: 'CPU libx264' };
  }
  const listRes = spawnSync(ffmpegBin, ['-hide_banner', '-encoders'], { encoding: 'utf8', timeout: 5000 });
  const avail = listRes.stdout || '';
  const candidates = [
    { id: 'nvenc', encoder: 'h264_nvenc', label: 'NVIDIA NVENC GPU' },
    { id: 'videotoolbox', encoder: 'h264_videotoolbox', label: 'Apple VideoToolbox GPU' },
    { id: 'qsv', encoder: 'h264_qsv', label: 'Intel QSV GPU' },
    { id: 'vaapi', encoder: 'h264_vaapi', label: 'Linux VAAPI GPU' },
  ].filter(c => mode === 'auto' || mode === c.id || mode === c.encoder);

  for (const cand of candidates) {
    if (!avail.includes(cand.encoder)) continue;
    const probe = spawnSync(ffmpegBin, [
      '-hide_banner', '-loglevel', 'error',
      '-f', 'lavfi', '-i', 'color=c=black:s=256x256:d=0.04:r=25',
      '-frames:v', '1', '-pix_fmt', 'yuv420p',
      '-c:v', cand.encoder, '-f', 'null', '-',
    ], { encoding: 'utf8', timeout: 5000 });
    if (probe.status === 0) return { encoder: cand.encoder, hw: true, label: cand.label };
  }
  return { encoder: 'libx264', hw: false, label: 'CPU libx264' };
}

function buildH264Args(enc, { crf = 16, preset = 'veryfast' } = {}) {
  if (enc.encoder === 'h264_nvenc') {
    return ['-c:v', 'h264_nvenc', '-pix_fmt', 'yuv420p', '-preset', 'p4', '-rc', 'vbr', '-cq', String(crf)];
  }
  if (enc.encoder === 'h264_videotoolbox') {
    return ['-c:v', 'h264_videotoolbox', '-pix_fmt', 'yuv420p', '-q:v', '68'];
  }
  if (enc.encoder === 'h264_qsv' || enc.encoder === 'h264_vaapi') {
    return ['-c:v', enc.encoder, '-pix_fmt', 'yuv420p', '-b:v', '12M'];
  }
  return ['-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', String(crf), '-preset', preset, '-tune', 'animation'];
}

function run(cmd, args, label) {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    child.stdout.on('data', d => { out += d; });
    child.stderr.on('data', d => { out += d; });
    child.on('error', reject);
    child.on('close', code => {
      if (code === 0) resolvePromise(out);
      else reject(new Error(`${label} exited ${code}:\n${out.slice(-3000)}`));
    });
  });
}

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.json': 'application/json',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.wav': 'audio/wav', '.mp3': 'audio/mpeg',
};

function serveRoot(root, compositionPath) {
  const compDir = dirname(resolve(compositionPath));
  const compBase = `/${resolve(compositionPath).split('/').pop()}`;
  const assetsDir = resolve(root, 'docs/assets');
  const uploadsDir = resolve(root, '.godly-uploads');
  const server = createServer((req, res) => {
    let rel;
    try { rel = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname); }
    catch { res.writeHead(400).end(); return; }
    let file = null;
    if (rel === '/__composition__.html' || rel === compBase) file = resolve(compositionPath);
    else if (rel.startsWith('/assets/')) file = resolve(assetsDir, rel.slice('/assets/'.length));
    else if (rel.startsWith('/uploads/')) file = resolve(uploadsDir, rel.slice('/uploads/'.length));
    else {
      const inComp = resolve(compDir, `.${rel}`);
      const inRoot = resolve(root, `.${rel}`);
      if (inComp.startsWith(compDir) && existsSync(inComp) && statSync(inComp).isFile()) file = inComp;
      else if (inRoot.startsWith(root) && existsSync(inRoot) && statSync(inRoot).isFile()) file = inRoot;
    }
    if (!file || !existsSync(file) || !statSync(file).isFile()) {
      res.writeHead(404).end('not found'); return;
    }
    const contentType = MIME[extname(file).toLowerCase()] || 'application/octet-stream';
    const total = statSync(file).size;
    const range = req.headers.range;
    // Byte-range (206 Partial Content) support is required for frame-exact Chromium <video> seeking
    if (range) {
      const m = /bytes=(\d*)-(\d*)/.exec(range);
      if (m) {
        const start = m[1] ? Number(m[1]) : 0;
        const end = m[2] ? Math.min(total - 1, Number(m[2])) : total - 1;
        if (start <= end && start < total) {
          const chunkLen = end - start + 1;
          const buf = Buffer.allocUnsafe(chunkLen);
          const fd = openSync(file, 'r');
          try { readSync(fd, buf, 0, chunkLen, start); } finally { closeSync(fd); }
          res.writeHead(206, {
            'Content-Type': contentType,
            'Accept-Ranges': 'bytes',
            'Content-Range': `bytes ${start}-${end}/${total}`,
            'Content-Length': String(chunkLen),
          });
          res.end(buf);
          return;
        }
      }
    }
    res.writeHead(200, {
      'Content-Type': contentType,
      'Accept-Ranges': 'bytes',
      'Content-Length': String(total),
    });
    res.end(readFileSync(file));
  });
  return new Promise(resolvePromise => {
    server.listen(0, '127.0.0.1', () => resolvePromise({ server, port: server.address().port }));
  });
}

async function worker(opts) {
  const { chromium } = await import('playwright');
  const width = Number(opts.width), height = Number(opts.height);
  const scale = Number(opts.scale), fps = Number(opts.fps);
  const start = Number(opts.start), end = Number(opts.end);
  const framesDir = resolve(opts.frames);
  mkdirSync(framesDir, { recursive: true });

  const execPath = firstExisting(
    process.env.GODLY_BROWSER_PATH,
    process.env.CHROME_PATH,
    process.env.PUPPETEER_EXECUTABLE_PATH,
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/bin/google-chrome',
  );
  const launchOpts = {
    args: [
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--font-render-hinting=none',
    ],
  };
  if (execPath) launchOpts.executablePath = execPath;
  else launchOpts.channel = 'chromium-headless-shell';

  const browser = await chromium.launch(launchOpts);
  try {
    const context = await browser.newContext({
      viewport: { width, height },
      deviceScaleFactor: scale,
      reducedMotion: 'reduce',
    });
    const page = await context.newPage();
    await page.goto(opts.url, { waitUntil: 'networkidle' });
    await page.evaluate(async () => {
      if (window.__godly && typeof window.__godly.ready === 'function') await window.__godly.ready();
      else if (document.fonts && document.fonts.ready) await document.fonts.ready;
    });
    for (let frame = start; frame < end; frame++) {
      const t = frame / fps;
      await page.evaluate(async (seconds) => {
        if (window.__godly && typeof window.__godly.seekAsync === 'function') await window.__godly.seekAsync(seconds);
        else if (window.__godly && typeof window.__godly.seek === 'function') await window.__godly.seek(seconds);
        else if (typeof window.godlySeekAsync === 'function') await window.godlySeekAsync(seconds);
        else if (typeof window.godlySeek === 'function') await window.godlySeek(seconds);
        else if (typeof window.frame === 'function') await window.frame(seconds);
        else if (window.timeline && typeof window.timeline.time === 'function') window.timeline.time(seconds);
        else if (typeof window.seek === 'function') await window.seek(seconds);
      }, t);
      const file = join(framesDir, `frame-${String(frame).padStart(5, '0')}.png`);
      await page.screenshot({ path: file, type: 'png', animations: 'disabled' });
      if ((frame - start) % 30 === 0) {
        console.log(`worker ${opts.worker}: frame ${frame}/${end - 1} (t=${t.toFixed(2)}s)`);
      }
    }
    await context.close();
  } finally {
    await browser.close();
  }
}

async function encode(opts) {
  const ffmpeg = findFfmpeg();
  const width = Number(opts.width), height = Number(opts.height);
  const fps = Number(opts.fps);
  const startFrame = Number(opts.startFrame || 0);
  const endFrame = Number(opts.endFrame || Math.round(fps * Number(opts.duration)));
  const frames = Math.max(1, endFrame - startFrame);
  const framesDir = resolve(opts.framesDir || opts.frames);
  const out = resolve(opts.out);
  mkdirSync(dirname(out), { recursive: true });

  const input = join(framesDir, 'frame-%05d.png');
  const args = [
    '-y', '-hide_banner', '-loglevel', 'error',
    '-framerate', String(fps),
    '-start_number', String(startFrame),
    '-i', input,
    '-frames:v', String(frames),
  ];
  const hasFootage = opts.footage && opts.footage !== true;
  const hasAudio = opts.audio && opts.audio !== true;
  if (hasFootage) args.push('-i', resolve(opts.footage));
  if (hasAudio) args.push('-i', resolve(opts.audio));

  if (hasFootage) {
    // Footage is handled natively by FFmpeg: frame-accurate, no screenshot loss.
    // Graphics are rendered as transparent PNGs and composited on top in one pass.
    const graph = [
      `[0:v]scale=${width}:${height}:flags=lanczos,format=rgba[gfx]`,
      `[1:v]scale=${width}:${height},fps=${fps}[base]`,
      `[base][gfx]overlay=0:0:format=auto[v]`,
    ];
    if (hasAudio) graph.push(`[1:a][2:a]amix=inputs=2:duration=first,loudnorm[a]`);
    args.push('-filter_complex', graph.join(';'), '-map', '[v]');
    if (hasAudio) args.push('-map', '[a]');
  } else {
    args.push('-vf', `scale=${width}:${height}:flags=lanczos`);
    if (hasAudio) args.push('-map', '0:v', '-map', '1:a', '-c:a', 'aac', '-b:a', '192k');
  }

  if (opts.codec === 'av1') {
    args.push('-c:v', 'libsvtav1', '-preset', '6', '-crf', String(opts.crf || 20));
  } else {
    const enc = detectBestH264Encoder(ffmpeg, opts.hwaccel || 'auto');
    args.push(...buildH264Args(enc, { crf: opts.crf || 16, preset: opts.preset || 'veryfast' }));
  }
  args.push('-threads', '0', '-movflags', '+faststart', out);
  await run(ffmpeg, args, 'ffmpeg encode');
  const size = statSync(out).size;

  let gif = null;
  if (opts.gif && opts.gif !== true) {
    gif = resolve(opts.gif);
    mkdirSync(dirname(gif), { recursive: true });
    // Two-pass palettegen + ordered dither: far cleaner than plain 256-colour GIF.
    const gf = ['-y', '-hide_banner', '-loglevel', 'error', '-framerate', String(fps), '-i', input,
      '-vf', 'scale=960:-2:flags=lanczos,split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=3',
      '-loop', '0', gif];
    await run(ffmpeg, gf, 'ffmpeg gif');
  }
  console.log(JSON.stringify({
    ok: true, out, gif, frames, width, height, fps,
    scale: Number(opts.scale), codec: opts.codec || 'x264', bytes: size, gifBytes: gif ? statSync(gif).size : null,
  }, null, 2));
}

async function renderPiped({ url, width, height, scale, fps, startFrame, endFrame, out, audio, crf, preset, codec, hwaccel, workers }) {
  const { chromium } = await import('playwright');
  const ffmpegBin = findFfmpeg();
  const outPath = resolve(out);
  mkdirSync(dirname(outPath), { recursive: true });
  const frames = Math.max(1, endFrame - startFrame);
  const enc = codec === 'av1' ? { encoder: 'libsvtav1', hw: false, label: 'AV1 SVT' } : detectBestH264Encoder(ffmpegBin, hwaccel || 'auto');

  const execPath = firstExisting(
    process.env.GODLY_BROWSER_PATH,
    process.env.CHROME_PATH,
    process.env.PUPPETEER_EXECUTABLE_PATH,
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/bin/google-chrome',
  );
  const launchOpts = {
    args: [
      '--no-sandbox', '--disable-dev-shm-usage',
      '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
      '--font-render-hinting=none',
    ],
  };
  if (execPath) launchOpts.executablePath = execPath;
  else launchOpts.channel = 'chromium-headless-shell';

  const hasAudio = audio && audio !== true;
  const ffArgs = [
    '-y', '-hide_banner', '-loglevel', 'error',
    '-f', 'image2pipe', '-vcodec', 'mjpeg', '-framerate', String(fps), '-i', 'pipe:0',
  ];
  if (hasAudio) ffArgs.push('-i', resolve(audio));
  ffArgs.push('-vf', `scale=${width}:${height}:flags=lanczos`);
  if (hasAudio) ffArgs.push('-map', '0:v', '-map', '1:a', '-c:a', 'aac', '-b:a', '192k', '-shortest');
  if (codec === 'av1') ffArgs.push('-c:v', 'libsvtav1', '-preset', '6', '-crf', String(crf || 20));
  else ffArgs.push(...buildH264Args(enc, { crf: crf || 16, preset: preset || 'veryfast' }));
  ffArgs.push('-threads', '0', '-movflags', '+faststart', outPath);

  const ff = spawn(ffmpegBin, ffArgs, { stdio: ['pipe', 'pipe', 'pipe'] });
  let ffErr = '';
  ff.stderr.on('data', d => { ffErr += d; });
  const ffDone = new Promise((res, rej) => {
    ff.on('error', rej);
    ff.on('close', code => code === 0 ? res() : rej(new Error(`ffmpeg pipe exited ${code}:\n${ffErr.slice(-2000)}`)));
  });

  const writeFrame = buf => new Promise(res => {
    if (ff.stdin.write(buf)) res();
    else ff.stdin.once('drain', res);
  });

  const browser = await chromium.launch(launchOpts);
  try {
    const pageCount = Math.max(1, Math.min(4, Number(workers || 2)));
    const slots = [];
    for (let i = 0; i < pageCount; i++) {
      const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale, reducedMotion: 'reduce' });
      const page = await ctx.newPage();
      const cdp = await ctx.newCDPSession(page);
      await page.goto(url, { waitUntil: 'networkidle' });
      await page.evaluate(async () => {
        if (window.__godly && typeof window.__godly.ready === 'function') await window.__godly.ready();
        else if (document.fonts && document.fonts.ready) await document.fonts.ready;
      });
      slots.push({ ctx, page, cdp });
    }

    const t0 = Date.now();
    for (let batchStart = startFrame; batchStart < endFrame; batchStart += pageCount) {
      const batch = [];
      for (let i = 0; i < pageCount && batchStart + i < endFrame; i++) {
        const frame = batchStart + i;
        const slot = slots[i];
        batch.push((async () => {
          const seconds = frame / fps;
          await slot.page.evaluate(async (s) => {
            if (window.__godly && typeof window.__godly.seekAsync === 'function') await window.__godly.seekAsync(s);
            else if (window.__godly && typeof window.__godly.seek === 'function') await window.__godly.seek(s);
            else if (typeof window.godlySeekAsync === 'function') await window.godlySeekAsync(s);
            else if (typeof window.godlySeek === 'function') await window.godlySeek(s);
            else if (typeof window.frame === 'function') await window.frame(s);
          }, seconds);
          const { data } = await slot.cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 95 });
          return Buffer.from(data, 'base64');
        })());
      }
      const bufs = await Promise.all(batch);
      for (const b of bufs) await writeFrame(b);
      if ((batchStart - startFrame) % 60 < pageCount) {
        const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
        console.log(`pipe: frame ${Math.min(endFrame, batchStart + pageCount)}/${endFrame} (${elapsed}s · ${enc.label})`);
      }
    }

    ff.stdin.end();
    await ffDone;
    for (const s of slots) await s.ctx.close();
  } finally {
    await browser.close();
  }

  console.log(JSON.stringify({
    ok: true, mode: 'cdp-jpeg-pipe', encoder: enc.encoder, hwAccel: enc.hw, out: outPath, frames, width, height, fps, scale,
    bytes: statSync(outPath).size,
  }, null, 2));
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.worker !== undefined) {
    await worker(opts);
    return;
  }
  if (opts['doctor'] || opts['check']) {
    console.log(JSON.stringify({
      bun: firstExisting(join(homedir(), '.bun', 'bin', 'bun')),
      ffmpeg: findFfmpeg(),
      playwright: (() => { try { return resolve('node_modules/playwright/package.json'); } catch { return null; } })(),
      cores: cpus().length,
    }, null, 2));
    return;
  }

  const composition = resolve(opts.composition || opts._[0] || 'examples/repo-fast-explainer.html');
  if (!existsSync(composition)) throw new Error(`composition not found: ${composition}`);
  const width = Number(opts.width || 1920), height = Number(opts.height || 1080);
  const fps = Number(opts.fps || 60), duration = Number(opts.duration || 6);
  const scale = Number(opts.scale || 2);
  const totalFrames = Math.max(1, Math.round(fps * duration));
  const startFrame = Math.max(0, Math.min(totalFrames, Number(opts['start-frame'] ?? 0)));
  const endFrame = Math.max(startFrame, Math.min(totalFrames, Number(opts['end-frame'] ?? totalFrames)));
  const frames = Math.max(1, endFrame - startFrame);
  const workers = Math.max(1, Math.min(8, Number(opts.workers || Math.max(1, Math.floor(cpus().length / 2) || 1))));
  const framesDir = resolve(opts.frames || `out/fast-frames-${startFrame}-${endFrame}`);
  const runtime = findRuntime(opts.runtime);
  const ffmpeg = findFfmpeg();
  console.log(JSON.stringify({ composition, width, height, fps, duration, scale, totalFrames, startFrame, endFrame, frames, workers, runtime, ffmpeg }, null, 2));

  const { server, port } = await serveRoot(REPO_ROOT, composition);
  try {
    const url = `http://127.0.0.1:${port}/__composition__.html`;
    if (opts.pipe) {
      await renderPiped({
        url, width, height, scale, fps, startFrame, endFrame,
        out: opts.out, audio: opts.audio, crf: opts.crf, preset: opts.preset, codec: opts.codec, hwaccel: opts.hwaccel, workers,
      });
      return;
    }
    const chunk = Math.ceil(frames / workers);
    const jobs = [];
    for (let w = 0; w < workers; w++) {
      const start = startFrame + w * chunk;
      const end = Math.min(endFrame, start + chunk);
      if (start >= end) continue;
      const args = [SCRIPT, '--worker', String(w), '--url', url,
        '--width', String(width), '--height', String(height), '--scale', String(scale),
        '--fps', String(fps), '--start', String(start), '--end', String(end), '--frames', framesDir];
      jobs.push(run(runtime, args, `worker ${w}`));
    }
    await Promise.all(jobs);
    await encode({ ...opts, width, height, fps, duration, scale, startFrame, endFrame, frames, framesDir });
  } finally {
    server.close();
  }
}

main().catch(error => {
  console.error(`fast-pipeline: ${error.message}`);
  if (process.env.DEBUG) console.error(error.stack);
  process.exitCode = 1;
});
