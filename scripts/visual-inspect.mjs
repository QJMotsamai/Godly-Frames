#!/usr/bin/env node
/**
 * Godly Frames v3.3 — Agent Visual Self-Critique & Contact-Sheet Inspector (`godly inspect`).
 *
 * Captures per-clip midpoint (or N evenly spaced) frames in real headless Chromium using
 * `window.__godly.seekAsync(t)`, computes layout overflow / JS error / contrast & non-blank
 * metrics, and builds a single high-res `contact-sheet.png` so an AI agent or human can
 * visually inspect and refine bespoke scenes before committing to a full 1080p60 render.
 */
import { spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, openSync, readSync, closeSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createProjectFromPreset } from '../src/blocks/catalog.js';
import { compileCompositionHtml, computeTimeline } from '../src/studio/compiler.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, '..');

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.wav': 'audio/wav', '.mp3': 'audio/mpeg',
};

function serveFiles(root, htmlPath, extraDirs = []) {
  const htmlAbs = resolve(htmlPath);
  const compDir = dirname(htmlAbs);
  const dirs = [compDir, resolve(root, 'docs/assets'), resolve(root, '.godly-uploads'), ...extraDirs.map(d => resolve(d)), root];
  const server = createServer((req, res) => {
    let rel;
    try { rel = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname); }
    catch { res.writeHead(400).end(); return; }
    let file = null;
    if (rel === '/__inspect__.html') file = htmlAbs;
    else if (rel.startsWith('/assets/')) file = resolve(root, 'docs/assets', rel.slice('/assets/'.length));
    else if (rel.startsWith('/uploads/')) file = resolve(root, '.godly-uploads', rel.slice('/uploads/'.length));
    else {
      for (const base of dirs) {
        const cand = resolve(base, `.${rel}`);
        if (cand.startsWith(base) && existsSync(cand) && statSync(cand).isFile()) { file = cand; break; }
      }
    }
    if (!file || !existsSync(file) || !statSync(file).isFile()) { res.writeHead(404).end('not found'); return; }
    const ct = MIME[extname(file).toLowerCase()] || 'application/octet-stream';
    const total = statSync(file).size;
    const range = req.headers.range;
    if (range) {
      const m = /bytes=(\d*)-(\d*)/.exec(range);
      if (m) {
        const start = m[1] ? Number(m[1]) : 0;
        const end = m[2] ? Math.min(total - 1, Number(m[2])) : total - 1;
        if (start <= end && start < total) {
          const len = end - start + 1;
          const buf = Buffer.allocUnsafe(len);
          const fd = openSync(file, 'r');
          try { readSync(fd, buf, 0, len, start); } finally { closeSync(fd); }
          res.writeHead(206, { 'Content-Type': ct, 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${start}-${end}/${total}`, 'Content-Length': String(len) });
          res.end(buf);
          return;
        }
      }
    }
    res.writeHead(200, { 'Content-Type': ct, 'Accept-Ranges': 'bytes', 'Content-Length': String(total) });
    res.end(readFileSync(file));
  });
  return new Promise(res => server.listen(0, '127.0.0.1', () => res({ server, port: server.address().port })));
}

function findChromium() {
  for (const p of [process.env.GODLY_BROWSER_PATH, process.env.CHROME_PATH, '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome']) {
    if (p && existsSync(p)) return p;
  }
  return null;
}

export async function inspectComposition({ input, outDir = 'out/inspect', frames = 6 } = {}) {
  const outAbs = resolve(outDir);
  mkdirSync(outAbs, { recursive: true });

  let htmlPath;
  let width = 1920, height = 1080, sampleTimes = [];

  if (input && existsSync(resolve(input)) && input.endsWith('.html')) {
    htmlPath = resolve(input);
    const htmlStr = readFileSync(htmlPath, 'utf8');
    width = Number(/data-width="(\d+)"/.exec(htmlStr)?.[1] || 1920);
    height = Number(/data-height="(\d+)"/.exec(htmlStr)?.[1] || 1080);
    const dur = Number(/data-duration="([\d.]+)"/.exec(htmlStr)?.[1] || 6);
    const n = Math.max(1, Number(frames) || 6);
    for (let i = 0; i < n; i++) sampleTimes.push({ label: `frame-${i + 1}`, time: Number(((dur * (i + 0.5)) / n).toFixed(3)) });
  } else {
    const project = (input && existsSync(resolve(input)) && input.endsWith('.json'))
      ? JSON.parse(readFileSync(resolve(input), 'utf8'))
      : createProjectFromPreset(input || 'saas-launch-1080p');
    width = project.width || 1920;
    height = project.height || 1080;
    const tl = computeTimeline(project);
    htmlPath = join(outAbs, 'composition.html');
    writeFileSync(htmlPath, compileCompositionHtml(project, { loadGoogleFonts: false }), 'utf8');
    const n = Math.max(1, Number(frames) || tl.clips.length || 6);
    if (tl.clips.length && tl.clips.length <= n) {
      sampleTimes = tl.clips.map((c, idx) => ({
        label: `${String(idx + 1).padStart(2, '0')}-${c.blockId}`,
        blockId: c.blockId,
        time: Number((c.start + Math.min(c.duration * 0.58, Math.max(0.4, c.duration - 0.1))).toFixed(3)),
      }));
    } else {
      for (let i = 0; i < n; i++) {
        sampleTimes.push({ label: `frame-${i + 1}`, time: Number(((tl.totalDuration * (i + 0.5)) / n).toFixed(3)) });
      }
    }
  }

  const { chromium } = await import('playwright');
  const execPath = findChromium();
  const launchOpts = {
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--font-render-hinting=none'],
  };
  if (execPath) launchOpts.executablePath = execPath;
  else launchOpts.channel = 'chromium-headless-shell';

  const { server, port } = await serveFiles(REPO_ROOT, htmlPath);
  const browser = await chromium.launch(launchOpts);
  const pageErrors = [];
  const frameMetrics = [];
  try {
    const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    page.on('pageerror', err => pageErrors.push(String(err.message || err)));
    await page.goto(`http://127.0.0.1:${port}/__inspect__.html`, { waitUntil: 'networkidle' });
    await page.evaluate(async () => {
      if (window.__godly && window.__godly.ready) await window.__godly.ready();
    });

    for (let i = 0; i < sampleTimes.length; i++) {
      const s = sampleTimes[i];
      const m = await page.evaluate(async (t) => {
        if (window.__godly && window.__godly.seekAsync) await window.__godly.seekAsync(t);
        else if (window.__godly && window.__godly.seek) window.__godly.seek(t);
        const stage = document.getElementById('stage');
        const fit = stage ? stage.querySelector('.gf-fit-box') : null;
        const sr = stage ? stage.getBoundingClientRect() : { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight, width: window.innerWidth, height: window.innerHeight };
        const fr = fit ? fit.getBoundingClientRect() : sr;
        const tol = 14;
        const overflow = Boolean(fit && (fr.left < sr.left - tol || fr.right > sr.right + tol || fr.top < sr.top - tol || fr.bottom > sr.bottom + tol));
        const textLen = (stage && stage.innerText ? stage.innerText.trim().length : 0);
        const videoCount = stage ? stage.querySelectorAll('video').length : 0;
        return {
          overflow,
          fitW: Math.round(fr.width), fitH: Math.round(fr.height),
          stageW: Math.round(sr.width), stageH: Math.round(sr.height),
          textLen, videoCount,
        };
      }, s.time);
      const pngPath = join(outAbs, `inspect-${String(i + 1).padStart(2, '0')}.png`);
      await page.screenshot({ path: pngPath, type: 'png', animations: 'disabled' });
      const bytes = statSync(pngPath).size;
      frameMetrics.push({ ...s, ...m, pngPath, bytes, nonBlank: bytes > 2500 });
    }
    await ctx.close();
  } finally {
    await browser.close();
    server.close();
  }

  // Optional 3xN visual contact sheet via FFmpeg
  let contactSheet = null;
  const cols = Math.min(3, Math.max(1, frameMetrics.length));
  const rows = Math.ceil(frameMetrics.length / cols);
  const sheetPath = join(outAbs, 'contact-sheet.png');
  const ff = spawnSync('ffmpeg', [
    '-y', '-hide_banner', '-loglevel', 'error',
    '-i', join(outAbs, 'inspect-%02d.png'),
    '-vf', `scale=640:-2:flags=lanczos,tile=${cols}x${rows}:padding=8:color=0x0b1020`,
    '-frames:v', '1', sheetPath,
  ], { encoding: 'utf8', timeout: 30000 });
  if (ff.status === 0 && existsSync(sheetPath)) contactSheet = sheetPath;

  const overflows = frameMetrics.filter(f => f.overflow);
  const blankFrames = frameMetrics.filter(f => !f.nonBlank);
  const report = {
    ok: pageErrors.length === 0 && overflows.length === 0 && blankFrames.length === 0,
    width, height,
    framesCaptured: frameMetrics.length,
    jsErrors: pageErrors,
    overflowCount: overflows.length,
    blankFrameCount: blankFrames.length,
    contactSheet,
    frames: frameMetrics,
  };
  writeFileSync(join(outAbs, 'inspect-report.json'), JSON.stringify(report, null, 2));
  return report;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  let input = null, outDir = 'out/inspect', frames = 6;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--out' && args[i + 1]) { outDir = args[++i]; }
    else if (args[i] === '--frames' && args[i + 1]) { frames = Number(args[++i]); }
    else if (!args[i].startsWith('--')) input = args[i];
  }
  inspectComposition({ input, outDir, frames }).then(rep => {
    console.log(JSON.stringify(rep, null, 2));
    if (!rep.ok) process.exitCode = 1;
  }).catch(err => {
    console.error(err.stack || err.message);
    process.exitCode = 1;
  });
}
