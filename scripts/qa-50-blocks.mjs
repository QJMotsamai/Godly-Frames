#!/usr/bin/env node
/**
 * Godly Frames — Automated 50-Block Hostile-Copy Layout & Overflow QA Auditor.
 *
 * Loads ALL 50 built-in motion blocks inside real headless Chromium under:
 *   1. 16:9 HD (1920x1080) with extra-long messy copy & unbroken URLs
 *   2. 9:16 Vertical Reels/TikTok (1080x1920) with extra-long messy copy
 *
 * Verifies ZERO runtime page errors and ZERO clipping/overflow outside the stage bounds.
 */
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BLOCK_CATALOG, THEME_PRESETS } from '../src/blocks/catalog.js';
import { compileCompositionHtml } from '../src/studio/compiler.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, '..');
const ASSETS_DIR = resolve(REPO_ROOT, 'docs/assets');

function mutateHostileProps(props) {
  const out = {};
  for (const [k, v] of Object.entries(props || {})) {
    if (typeof v !== 'string') { out[k] = v; continue; }
    if (k === 'videoUrl' || k === 'html' || k === 'css' || k === 'script') {
      out[k] = v;
    } else if (k.toLowerCase().includes('url') || v.startsWith('/assets/')) {
      out[k] = v.startsWith('/assets/') ? v : 'https://super-long-enterprise-subdomain.godlyframes.example.com/studio/v3/launch-preview';
    } else if (k.toLowerCase().includes('headline') || k.toLowerCase().includes('title')) {
      out[k] = `${v} — Ultra-Long Messy Enterprise Headline With Supercalifragilistic Overflow Stress`;
    } else if (k.toLowerCase().includes('sub') || k.toLowerCase().includes('desc') || k.toLowerCase().includes('quote')) {
      out[k] = `${v} Plus extra multi-line copy testing aggressive wrapping, balance, and safe-frame auto-scaling across 16:9 and 9:16 viewports.`;
    } else {
      out[k] = v;
    }
  }
  return out;
}

function buildStressProject({ width, height, hostile }) {
  return {
    id: `qa-50-${width}x${height}`,
    name: `50-Block QA (${width}x${height})`,
    width,
    height,
    fps: 30,
    theme: THEME_PRESETS.obsidian,
    fontPair: 'space-inter',
    soundtrack: 'none',
    captionsEnabled: false,
    clips: BLOCK_CATALOG.map((b, i) => ({
      id: `qa-${i + 1}`,
      blockId: b.id,
      duration: 2.0,
      transition: 'cut',
      props: hostile ? mutateHostileProps(b.defaultProps) : { ...b.defaultProps },
    })),
  };
}

async function auditViewport(browser, { width, height, hostile, label, shotDir }) {
  const proj = buildStressProject({ width, height, hostile });
  const html = compileCompositionHtml(proj, { assetBaseUrl: '', loadGoogleFonts: false });

  const server = createServer((req, res) => {
    const p = new URL(req.url, 'http://127.0.0.1').pathname;
    if (p === '/') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(html); return; }
    if (p.startsWith('/assets/')) {
      const f = resolve(ASSETS_DIR, p.slice('/assets/'.length));
      if (f.startsWith(ASSETS_DIR) && existsSync(f) && statSync(f).isFile()) {
        const mime = extname(f) === '.webp' ? 'image/webp' : extname(f) === '.png' ? 'image/png' : 'application/octet-stream';
        res.writeHead(200, { 'Content-Type': mime }); res.end(readFileSync(f)); return;
      }
    }
    res.writeHead(404).end();
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;

  const errors = [];
  const overflows = [];
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', err => errors.push(err.message));

  try {
    await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load' });
    await page.evaluate(async () => { if (window.__godly?.ready) await window.__godly.ready(); });

    for (let i = 0; i < BLOCK_CATALOG.length; i++) {
      const block = BLOCK_CATALOG[i];
      const t = i * 2.0 + 1.25;
      const metrics = await page.evaluate((sec) => {
        window.__godly.seek(sec);
        const stage = document.getElementById('stage').getBoundingClientRect();
        const box = document.querySelector('#scene-layer .gf-fit-box');
        if (!box) return { ok: false, reason: 'missing .gf-fit-box' };
        const rect = box.getBoundingClientRect();
        const pad = 6;
        const outLeft = rect.left < stage.left - pad;
        const outRight = rect.right > stage.right + pad;
        const outTop = rect.top < stage.top - pad;
        const outBottom = rect.bottom > stage.bottom + pad;
        return {
          ok: !(outLeft || outRight || outTop || outBottom),
          boxW: Math.round(rect.width),
          boxH: Math.round(rect.height),
          stageW: Math.round(stage.width),
          stageH: Math.round(stage.height),
          outLeft, outRight, outTop, outBottom,
        };
      }, t);

      if (!metrics.ok) overflows.push({ blockId: block.id, label, ...metrics });
      if (shotDir && i < 12) {
        await page.screenshot({ path: resolve(shotDir, `block-${String(i + 1).padStart(2, '0')}-${block.id}.jpg`), type: 'jpeg', quality: 82 });
      }
    }
  } finally {
    await ctx.close();
    server.close();
  }

  return { label, width, height, blocksChecked: BLOCK_CATALOG.length, errors, overflows };
}

async function main() {
  const { chromium } = await import('playwright');
  const execPath = [
    process.env.GODLY_BROWSER_PATH, process.env.CHROME_PATH,
    '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome',
  ].find(p => p && existsSync(p));

  const launchOpts = {
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  };
  if (execPath) launchOpts.executablePath = execPath;
  else launchOpts.channel = 'chromium-headless-shell';

  const shotDir = resolve('out/qa-50-blocks');
  mkdirSync(shotDir, { recursive: true });

  const browser = await chromium.launch(launchOpts);
  try {
    const r16x9 = await auditViewport(browser, { width: 1920, height: 1080, hostile: true, label: '16:9-hostile', shotDir });
    const r9x16 = await auditViewport(browser, { width: 1080, height: 1920, hostile: true, label: '9:16-hostile', shotDir: null });
    const summary = {
      ok: r16x9.errors.length === 0 && r9x16.errors.length === 0 && r16x9.overflows.length === 0 && r9x16.overflows.length === 0,
      results: [r16x9, r9x16],
    };
    writeFileSync(resolve(shotDir, 'qa-report.json'), JSON.stringify(summary, null, 2));
    console.log(JSON.stringify(summary, null, 2));
    if (!summary.ok) {
      for (const r of summary.results) {
        for (const err of r.errors) console.log(`::error::[${r.label}] JS Error: ${err}`);
        for (const ov of r.overflows) console.log(`::error::[${r.label}] Overflow on ${ov.blockId}: ${ov.boxW}x${ov.boxH} vs ${ov.stageW}x${ov.stageH} (L:${ov.outLeft} R:${ov.outRight} T:${ov.outTop} B:${ov.outBottom})`);
      }
      process.exitCode = 1;
    }
  } finally {
    await browser.close();
  }
}

main().catch(err => { console.error(err); process.exitCode = 1; });
