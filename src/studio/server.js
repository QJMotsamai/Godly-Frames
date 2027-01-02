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
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync, statSync } from 'node:fs';
import { resolve, dirname, extname, join, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  BLOCK_CATALOG, BLOCK_CATEGORIES, THEME_PRESETS,
  listPresets, createProjectFromPreset,
} from '../blocks/catalog.js';
import { CAPTION_STYLES, parseCaptions } from './captions.js';
import { compileCompositionHtml, computeTimeline, FONT_PAIRS } from './compiler.js';
import {
  probePipeline, buildComposition, renderProjectAudio, computeWaveformPeaks,
} from '../render/pipeline.js';
import { encodeWav } from '../audio/wav.js';
import { applyPatch } from '../core/patch.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, '../..');
const ASSETS_DIR = resolve(REPO_ROOT, 'docs/assets');
const UPLOADS_DIR = resolve(REPO_ROOT, '.godly-uploads');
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
  '.webm': 'video/webm',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
};

function readRawBody(req, maxBytes = 25 * 1024 * 1024) {
  return new Promise((resolveBody, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', chunk => {
      total += chunk.length;
      if (total > maxBytes) { reject(new Error('Upload too large')); req.destroy(); return; }
      chunks.push(chunk);
    });
    req.on('end', () => resolveBody(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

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
  let waveformCache = null;

  const ensureAudioCache = () => {
    const timeline = computeTimeline(activeProject);
    const style = activeProject.soundtrack || 'launch';
    const voiceUrl = activeProject.voiceoverUrl || '';
    const voiceStart = Number(activeProject.voiceoverStart) || 0;
    const cutTimes = timeline.clips.slice(1).map(c => c.start);
    const key = `${style}:${voiceUrl}:${voiceStart}:${timeline.totalDuration}:${cutTimes.join(',')}`;
    if (key !== audioCacheKey || !audioCacheBuf) {
      const sampleRate = 22050;
      const mixed = renderProjectAudio(activeProject, { sampleRate, uploadsDir: UPLOADS_DIR });
      if (mixed) {
        audioCacheBuf = encodeWav(mixed.pcm, { sampleRate: mixed.sampleRate, channels: mixed.channels });
        waveformCache = {
          peaks: computeWaveformPeaks(mixed.pcm, mixed.channels, 128),
          duration: mixed.duration,
          hasMusic: mixed.hasMusic,
          hasVoice: mixed.hasVoice,
        };
      } else {
        const silent = new Float32Array(Math.max(2, Math.round(timeline.totalDuration * sampleRate)) * 2);
        audioCacheBuf = encodeWav(silent, { sampleRate, channels: 2 });
        waveformCache = {
          peaks: Array.from({ length: 128 }, () => 0.05),
          duration: timeline.totalDuration,
          hasMusic: false,
          hasVoice: false,
        };
      }
      audioCacheKey = key;
    }
    return { audioCacheBuf, waveformCache };
  };

  const listUploads = () => {
    if (!existsSync(UPLOADS_DIR)) return [];
    return readdirSync(UPLOADS_DIR)
      .filter(f => !f.startsWith('.'))
      .map(f => ({ name: f, url: `/uploads/${f}`, ext: extname(f).toLowerCase() }));
  };

  const getStatePayload = () => ({
    version: '3.2.0',
    project: activeProject,
    timeline: computeTimeline(activeProject),
    blocks: BLOCK_CATALOG,
    categories: BLOCK_CATEGORIES,
    presets: listPresets(),
    themes: Object.values(THEME_PRESETS),
    fontPairs: Object.values(FONT_PAIRS),
    captionStyles: CAPTION_STYLES,
    uploads: listUploads(),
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
        const html = compileCompositionHtml(activeProject, { assetBaseUrl: '', loadGoogleFonts: true });
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end(html);
        return;
      }

      // Uploaded user media / video / voiceover files
      if (req.method === 'GET' && pathname.startsWith('/uploads/')) {
        const rel = basename(pathname.slice('/uploads/'.length));
        const full = resolve(UPLOADS_DIR, rel);
        if (!full.startsWith(UPLOADS_DIR) || !existsSync(full) || !statSync(full).isFile()) {
          res.writeHead(404); res.end('Not found'); return;
        }
        const mime = MIME[extname(full).toLowerCase()] || 'application/octet-stream';
        res.writeHead(200, { 'Content-Type': mime, 'Cache-Control': 'no-store' });
        res.end(readFileSync(full));
        return;
      }

      // API: upload real PNG/JPG/WebP/SVG/MP4/WebM/WAV media or voiceover files
      if (req.method === 'POST' && pathname === '/api/upload') {
        const rawName = String(url.searchParams.get('name') || 'upload.bin').replace(/[^a-zA-Z0-9._-]/g, '_');
        const ext = extname(rawName).toLowerCase();
        const allowed = new Set(['.png', '.jpg', '.jpeg', '.webp', '.svg', '.mp4', '.webm', '.wav', '.mp3']);
        if (!allowed.has(ext)) { sendJson(res, 400, { ok: false, error: `Unsupported file type: ${ext}` }); return; }
        const data = await readRawBody(req);
        mkdirSync(UPLOADS_DIR, { recursive: true });
        const safeName = `${Date.now()}-${rawName}`;
        writeFileSync(resolve(UPLOADS_DIR, safeName), data);
        sendJson(res, 200, { ok: true, name: safeName, url: `/uploads/${safeName}`, bytes: data.length, uploads: listUploads() });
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

      // API: real RMS waveform peaks computed from the mixed A1+A2 PCM buffer
      if (req.method === 'GET' && pathname === '/api/waveform') {
        const { waveformCache: wf } = ensureAudioCache();
        sendJson(res, 200, { ok: true, ...wf });
        return;
      }

      // API: synthesized + multi-track mixed WAV soundtrack (A1 music + A2 voiceover with auto-ducking)
      if (req.method === 'GET' && pathname === '/api/audio.wav') {
        const { audioCacheBuf: buf } = ensureAudioCache();
        res.writeHead(200, {
          'Content-Type': 'audio/wav',
          'Content-Length': buf.length,
          'Cache-Control': 'no-store',
        });
        res.end(buf);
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
