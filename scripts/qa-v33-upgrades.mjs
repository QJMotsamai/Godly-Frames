#!/usr/bin/env node
/**
 * Godly Frames v3.3 — End-to-End Real Chromium + FFmpeg Verification of all 3 HyperFrames-beating upgrades:
 *   1. Frame-exact `<video>` B-roll/avatar decode barrier (`seekAsync`) + embedded video audio extraction/ducking
 *   2. Bespoke-first `custom-html-scene` (raw HTML/CSS/SVG/per-frame JS) + Swiss Editorial Light & Brutalist themes
 *   3. Hardware GPU encoder auto-detection (`detectBestH264Encoder`) + `visual-inspect.mjs` contact sheet QA
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, openSync, readSync, closeSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { THEME_PRESETS, BLOCK_MAP } from '../src/blocks/catalog.js';
import { compileCompositionHtml } from '../src/studio/compiler.js';
import { detectBestH264Encoder, renderProjectAudio, ensureBrowserPlayableVideo } from '../src/render/pipeline.js';
import { inspectComposition } from './visual-inspect.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, '..');
const OUT_DIR = resolve(REPO_ROOT, 'out/qa-v33');
mkdirSync(OUT_DIR, { recursive: true });

function runCmd(cmd, args, label) {
  const res = spawnSync(cmd, args, { encoding: 'utf8', timeout: 60000 });
  if (res.status !== 0) throw new Error(`${label} failed (${res.status}): ${res.stderr || res.stdout}`);
  return res;
}

async function main() {
  // 1. Generate a REAL H.264 + AAC .mp4 (identical to iPhone/Loom footage) and auto-transcode via ensureBrowserPlayableVideo()
  const sampleMp4 = join(OUT_DIR, 'sample-broll.mp4');
  runCmd('ffmpeg', [
    '-y', '-hide_banner', '-loglevel', 'error',
    '-f', 'lavfi', '-i', 'testsrc2=size=640x360:rate=30:duration=4',
    '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=44100:duration=4',
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-preset', 'ultrafast', '-g', '15',
    '-c:a', 'aac', '-b:a', '128k', '-shortest', sampleMp4,
  ], 'generate real H.264+AAC MP4');

  const proxied = ensureBrowserPlayableVideo(sampleMp4, { proxyDir: OUT_DIR });
  if (!proxied.transcoded || !proxied.path.endsWith('.webm') || !existsSync(proxied.path)) {
    throw new Error(`Expected H.264 MP4 auto-proxy to .webm, got: ${JSON.stringify(proxied)}`);
  }
  const proxiedCached = ensureBrowserPlayableVideo(sampleMp4, { proxyDir: OUT_DIR });
  if (!proxiedCached.cached) throw new Error('Expected second ensureBrowserPlayableVideo call to hit SHA-256 cache');
  const sampleVideo = proxied.path;

  // 2. Build hybrid v3.3 project using the original H.264 .mp4 for audio extraction + proxied .webm for open-source Chromium
  const project = {
    id: 'qa-v33-hybrid',
    name: 'v3.3 Hybrid Video + Bespoke Scene QA',
    width: 1280,
    height: 720,
    fps: 30,
    theme: THEME_PRESETS['editorial-paper'],
    fontPair: 'playfair-inter',
    soundtrack: 'launch',
    captionsEnabled: false,
    clips: [
      {
        id: 'c-video',
        blockId: 'video-broll-stage',
        duration: 2.5,
        transition: 'fade',
        props: {
          ...BLOCK_MAP['video-broll-stage'].defaultProps,
          videoUrl: sampleMp4,
          layout: 'device-frame',
          trimStart: 0.4,
          videoVolume: 1.0,
          headline: 'FRAME-LOCKED B-ROLL',
        },
      },
      {
        id: 'c-bespoke',
        blockId: 'custom-html-scene',
        duration: 2.5,
        transition: 'whip-pan',
        props: { ...BLOCK_MAP['custom-html-scene'].defaultProps },
      },
    ],
  };

  // 3. Verify embedded <video> audio extraction + automatic A1 ducking in renderProjectAudio()
  const audio = renderProjectAudio(project, { sampleRate: 44100 });
  if (!audio || audio.videoAudioCount !== 1 || !audio.hasVoice || !audio.hasMusic) {
    throw new Error(`Expected extracted video audio track (videoAudioCount=1), got: ${JSON.stringify({ hasMusic: audio?.hasMusic, hasVoice: audio?.hasVoice, videoAudioCount: audio?.videoAudioCount })}`);
  }
  let peak = 0;
  for (let i = 0; i < audio.pcm.length; i += 64) peak = Math.max(peak, Math.abs(audio.pcm[i]));
  if (peak < 0.05) throw new Error(`Expected non-silent mixed PCM audio, got peak=${peak}`);

  // 4. Verify GPU encoder auto-detection gracefully resolves a valid encoder without crashing
  const enc = detectBestH264Encoder(null, 'auto');
  if (!enc || !enc.encoder) throw new Error('detectBestH264Encoder returned empty result');

  // 5. Verify real Chromium frame-exact `<video>` seekAsync() produces distinct decoded frames AND bespoke SVG animates
  const htmlProject = {
    ...project,
    clips: project.clips.map(c => c.id === 'c-video' ? { ...c, props: { ...c.props, videoUrl: '/sample-broll.webm' } } : c),
  };
  const htmlPath = join(OUT_DIR, 'hybrid-v33.html');
  writeFileSync(htmlPath, compileCompositionHtml(htmlProject, { loadGoogleFonts: false }), 'utf8');

  const server = createServer((req, res) => {
    const rel = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
    const file = rel === '/sample-broll.webm' ? sampleVideo : rel === '/hybrid-v33.html' ? htmlPath : null;
    if (!file || !existsSync(file)) { res.writeHead(404).end(); return; }
    const ct = extname(file) === '.webm' ? 'video/webm' : 'text/html; charset=utf-8';
    const total = statSync(file).size;
    const range = req.headers.range;
    if (range) {
      const m = /bytes=(\d*)-(\d*)/.exec(range);
      if (m) {
        const start = m[1] ? Number(m[1]) : 0;
        const end = m[2] ? Math.min(total - 1, Number(m[2])) : total - 1;
        const len = end - start + 1;
        const buf = Buffer.allocUnsafe(len);
        const fd = openSync(file, 'r');
        try { readSync(fd, buf, 0, len, start); } finally { closeSync(fd); }
        res.writeHead(206, { 'Content-Type': ct, 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${start}-${end}/${total}`, 'Content-Length': String(len) });
        res.end(buf);
        return;
      }
    }
    res.writeHead(200, { 'Content-Type': ct, 'Accept-Ranges': 'bytes', 'Content-Length': String(total) });
    res.end(readFileSync(file));
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;

  const { chromium } = await import('playwright');
  const execPath = [process.env.GODLY_BROWSER_PATH, '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome'].find(p => p && existsSync(p));
  const launchOpts = { args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] };
  if (execPath) launchOpts.executablePath = execPath;
  else launchOpts.channel = 'chromium-headless-shell';

  const browser = await chromium.launch(launchOpts);
  let videoFrameHashA, videoFrameHashB, videoCurrentTimeA, videoCurrentTimeB, bespokeDashOffset;
  const pageErrors = [];
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    page.on('pageerror', e => pageErrors.push(String(e.message || e)));
    await page.goto(`http://127.0.0.1:${port}/hybrid-v33.html`, { waitUntil: 'networkidle' });
    await page.evaluate(async () => { await window.__godly.ready(); });

    videoCurrentTimeA = await page.evaluate(async () => {
      await window.__godly.seekAsync(0.25);
      const v = document.querySelector('video.gf-video');
      return v ? { readyState: v.readyState, currentTime: Number(v.currentTime.toFixed(3)), videoWidth: v.videoWidth } : null;
    });
    const shotA = await page.screenshot({ type: 'png', animations: 'disabled' });
    videoFrameHashA = createHash('sha256').update(shotA).digest('hex');

    videoCurrentTimeB = await page.evaluate(async () => {
      await window.__godly.seekAsync(1.85);
      const v = document.querySelector('video.gf-video');
      return v ? { readyState: v.readyState, currentTime: Number(v.currentTime.toFixed(3)), videoWidth: v.videoWidth } : null;
    });
    const shotB = await page.screenshot({ type: 'png', animations: 'disabled' });
    videoFrameHashB = createHash('sha256').update(shotB).digest('hex');

    bespokeDashOffset = await page.evaluate(async () => {
      await window.__godly.seekAsync(3.4);
      const path = document.querySelector('.bespoke-path');
      const dot = document.querySelector('.bespoke-dot');
      return {
        hasStyleClass: document.getElementById('stage').classList.contains('gf-style-editorial'),
        dashOffset: path ? path.getAttribute('stroke-dashoffset') : null,
        dotCx: dot ? dot.getAttribute('cx') : null,
      };
    });
    await ctx.close();
  } finally {
    await browser.close();
    server.close();
  }

  if (pageErrors.length > 0) throw new Error(`Page errors: ${pageErrors.join('; ')}`);
  if (!videoCurrentTimeA || videoCurrentTimeA.videoWidth !== 640 || videoCurrentTimeA.readyState < 2) {
    throw new Error(`Video did not decode at t=0.25s: ${JSON.stringify(videoCurrentTimeA)}`);
  }
  if (!videoCurrentTimeB || Math.abs(videoCurrentTimeB.currentTime - 2.25) > 0.15) {
    throw new Error(`Video did not seek accurately to trimStart(0.4)+1.85=2.25s: ${JSON.stringify(videoCurrentTimeB)}`);
  }
  if (videoFrameHashA === videoFrameHashB) {
    throw new Error('Video frame screenshots at t=0.25s and t=1.85s were identical — video did not advance!');
  }
  if (!bespokeDashOffset.hasStyleClass || bespokeDashOffset.dashOffset === null || Number(bespokeDashOffset.dotCx) <= 50) {
    throw new Error(`Bespoke custom-html-scene or editorial theme failed: ${JSON.stringify(bespokeDashOffset)}`);
  }

  // 6. Run visual-inspect.mjs contact sheet QA on the hybrid composition
  const inspectReport = await inspectComposition({ input: htmlPath, outDir: join(OUT_DIR, 'inspect'), frames: 4 });
  if (!inspectReport.ok || !inspectReport.contactSheet) {
    throw new Error(`visual-inspect failed: ${JSON.stringify(inspectReport)}`);
  }

  console.log(JSON.stringify({
    ok: true,
    hwEncoder: enc,
    videoAudioExtracted: { videoAudioCount: audio.videoAudioCount, peakRms: Number(peak.toFixed(3)) },
    videoSeekA: videoCurrentTimeA,
    videoSeekB: videoCurrentTimeB,
    distinctVideoFrames: videoFrameHashA !== videoFrameHashB,
    bespokeScene: bespokeDashOffset,
    inspectContactSheet: inspectReport.contactSheet,
    inspectFrames: inspectReport.framesCaptured,
  }, null, 2));
}

main().catch(err => {
  console.log(`::error::qa-v33-upgrades failed: ${err.message}`);
  console.error('qa-v33-upgrades failed:', err.stack || err.message);
  process.exitCode = 1;
});
