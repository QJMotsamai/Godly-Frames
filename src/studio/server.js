/**
 * Godly Frames v3 — Free Local-First NLE Video Studio Server (`godly studio`).
 *
 * Pure Node.js HTTP server (zero runtime dependencies, binds to 0.0.0.0 for
 * local + proxied browser previews) serving:
 *  - Interactive NLE Studio UI (`/`)
 *  - Live compiled HTML5/WebGL composition preview (`/preview`)
 *  - Synthesized WAV soundtrack synced to playhead (`/api/audio.wav`)
 *  - Live project state, block catalog, presets, RFC 6902 patch endpoint & export APIs
 */
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { resolve, dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  BLOCK_CATALOG, BLOCK_CATEGORIES, THEME_PRESETS,
  listPresets, createProjectFromPreset,
} from '../blocks/catalog.js';
import { CAPTION_STYLES, parseCaptions } from './captions.js';
import { compileCompositionHtml, computeTimeline } from './compiler.js';
import { probePipeline, buildComposition } from '../render/pipeline.js';
import { renderSoundtrack } from '../audio/synth.js';
import { encodeWav } from '../audio/wav.js';
import { applyPatch } from '../core/patch.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, '../..');
const ASSETS_DIR = resolve(REPO_ROOT, 'docs/assets');
const UI_PATH = resolve(__dirname, 'ui.html');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.mp4': 'video/mp4',
  '.wav': 'audio/wav',
};

function readJsonBody(req) {
  return new Promise((resolveBody, reject) => {
    let raw = '';
    req.on('data', chunk => {
      raw += chunk;
      if (raw.length > 5 * 1024 * 1024) { reject(new Error('Body too large')); req.destroy(); }
    });
    req.on('end', () => {
      try { resolveBody(raw ? JSON.parse(raw) : {}); } catch (e) { reject(e); }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

export function createStudioServer({
  preset = 'saas-launch-1080p',
  initialProject = null,
} = {}) {
  let activeProject = initialProject ? structuredClone(initialProject) : createProjectFromPreset(preset);
  let audioCacheKey = '';
  let audioCacheBuf = null;

  const getStatePayload = () => ({
    version: '3.0.0',
    project: activeProject,
    timeline: computeTimeline(activeProject),
    blocks: BLOCK_CATALOG,
    categories: BLOCK_CATEGORIES,
    presets: listPresets(),
    themes: Object.values(THEME_PRESETS),
    captionStyles: CAPTION_STYLES,
    pipeline: probePipeline(),
  });

  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url || '/', 'http://studio.local');
      const pathname = decodeURIComponent(url.pathname);

      // Serve Studio UI
      if (req.method === 'GET' && (pathname === '/' || pathname === '/index.html')) {
        const html = readFileSync(UI_PATH, 'utf8');
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end(html);
        return;
      }

      // Live compiled composition iframe preview
      if (req.method === 'GET' && pathname === '/preview') {
        const html = compileCompositionHtml(activeProject, { assetBaseUrl: '' });
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end(html);
        return;
      }

      // Static assets from docs/assets/ for path-traced 3D & media layers
      if (req.method === 'GET' && pathname.startsWith('/assets/')) {
        const rel = pathname.slice('/assets/'.length).replace(/\.\./g, '');
        const full = resolve(ASSETS_DIR, rel);
        if (!full.startsWith(ASSETS_DIR) || !existsSync(full) || !statSync(full).isFile()) {
          res.writeHead(404); res.end('Not found'); return;
        }
        const mime = MIME[extname(full).toLowerCase()] || 'application/octet-stream';
        res.writeHead(200, { 'Content-Type': mime, 'Cache-Control': 'public, max-age=300' });
        res.end(readFileSync(full));
        return;
      }

      // API: full Studio state
      if (req.method === 'GET' && pathname === '/api/state') {
        sendJson(res, 200, getStatePayload());
        return;
      }

      // API: update project or switch preset
      if (req.method === 'POST' && pathname === '/api/project') {
        const body = await readJsonBody(req);
        if (body.preset) {
          activeProject = createProjectFromPreset(body.preset);
        } else if (body.project) {
          activeProject = body.project;
        }
        sendJson(res, 200, getStatePayload());
        return;
      }

      // API: RFC 6902 live JSON Patch (for AI agents & live inspector edits)
      if (req.method === 'POST' && pathname === '/api/patch') {
        const body = await readJsonBody(req);
        const ops = Array.isArray(body.ops) ? body.ops : Array.isArray(body) ? body : [];
        activeProject = applyPatch(activeProject, ops, { validate: false }).scene;
        sendJson(res, 200, getStatePayload());
        return;
      }

      // API: parse captions (SRT / VTT / Whisper JSON)
      if (req.method === 'POST' && pathname === '/api/captions/parse') {
        const body = await readJsonBody(req);
        const cues = parseCaptions(body.input ?? body.srt ?? '');
        sendJson(res, 200, { ok: true, count: cues.length, cues });
        return;
      }

      // API: synthesized synced WAV soundtrack for Studio playback
      if (req.method === 'GET' && pathname === '/api/audio.wav') {
        const timeline = computeTimeline(activeProject);
        const style = activeProject.soundtrack || 'launch';
        const cutTimes = timeline.clips.slice(1).map(c => c.start);
        const key = `${style}:${timeline.totalDuration}:${cutTimes.join(',')}`;
        if (key !== audioCacheKey || !audioCacheBuf) {
          const audio = renderSoundtrack({ duration: timeline.totalDuration, sampleRate: 22050, style, cutTimes });
          audioCacheBuf = encodeWav(audio.pcm, { sampleRate: audio.sampleRate, channels: audio.channels });
          audioCacheKey = key;
        }
        res.writeHead(200, {
          'Content-Type': 'audio/wav',
          'Content-Length': audioCacheBuf.length,
          'Cache-Control': 'no-store',
        });
        res.end(audioCacheBuf);
        return;
      }

      // API: compile & download standalone seek-deterministic HTML composition
      if (req.method === 'GET' && pathname === '/api/export/html') {
        const html = compileCompositionHtml(activeProject, { assetBaseUrl: '' });
        res.writeHead(200, {
          'Content-Type': 'text/html; charset=utf-8',
          'Content-Disposition': `attachment; filename="${(activeProject.id || 'godly-composition').replace(/[^a-z0-9-_]/gi, '-')}.html"`,
        });
        res.end(html);
        return;
      }

      // API: trigger build / render
      if (req.method === 'POST' && pathname === '/api/render') {
        const body = await readJsonBody(req);
        const out = join('out', `${(activeProject.id || 'godly-studio').replace(/[^a-z0-9-_]/gi, '-')}.${body.format === 'html' ? 'html' : 'mp4'}`);
        const report = buildComposition(activeProject, { out, scale: body.scale || 1, includeAudio: body.includeAudio !== false });
        sendJson(res, 200, report);
        return;
      }

      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: `Not found: ${pathname}` }));
    } catch (err) {
      sendJson(res, 500, { ok: false, error: err.message || String(err) });
    }
  });

  return {
    server,
    getProject: () => activeProject,
    setProject: p => { activeProject = p; },
    listen(port = 3333, host = '0.0.0.0') {
      return new Promise(resolveListen => {
        server.listen(port, host, () => {
          const addr = server.address();
          resolveListen({ host, port: typeof addr === 'object' && addr ? addr.port : port });
        });
      });
    },
  };
}
