/**
 * Godly Frames v3 — Seek-Deterministic HTML/CSS/SVG/WebGL Composition Compiler.
 *
 * Compiles a Godly Studio JSON project into a 100% self-contained, zero-dependency,
 * deterministic HTML5 composition compatible with:
 *  - `godly studio` live interactive scrubber (`postMessage({ type: 'seek', time })`)
 *  - `godly build` / `scripts/fast-pipeline.mjs` (1080p60 / 4K30 Chromium + FFmpeg)
 *  - `godly lint` & HyperFrames-style seek contracts (`window.frame`, `window.godlySeek`, `window.__godly.seek`)
 *
 * Zero wall-clock drift, zero Math.random, zero external CDN requirements.
 */
import { BLOCK_MAP, THEME_PRESETS } from '../blocks/catalog.js';
import { parseCaptions } from './captions.js';
import { EXTRA_SHADERS_JS, EXTRA_BLOCKS_CASES_JS, CANVAS3D_HELPER_JS } from './extraRenderers.js';

export const FONT_PAIRS = {
  'space-inter': {
    id: 'space-inter', name: 'Space Grotesk + Inter',
    googleQuery: 'Space+Grotesk:wght@700;800&family=Inter:wght@400;600;800&family=JetBrains+Mono:wght@500;700',
    display: '"Space Grotesk", "Inter", system-ui, sans-serif',
    body: '"Inter", system-ui, sans-serif',
    mono: '"JetBrains Mono", ui-monospace, monospace',
  },
  'jakarta-inter': {
    id: 'jakarta-inter', name: 'Plus Jakarta Sans + Inter',
    googleQuery: 'Plus+Jakarta+Sans:wght@700;800&family=Inter:wght@400;600;800&family=JetBrains+Mono:wght@500;700',
    display: '"Plus Jakarta Sans", "Inter", system-ui, sans-serif',
    body: '"Inter", system-ui, sans-serif',
    mono: '"JetBrains Mono", ui-monospace, monospace',
  },
  'syne-mono': {
    id: 'syne-mono', name: 'Syne + JetBrains Mono',
    googleQuery: 'Syne:wght@700;800&family=Inter:wght@400;600;800&family=JetBrains+Mono:wght@500;700',
    display: '"Syne", system-ui, sans-serif',
    body: '"Inter", system-ui, sans-serif',
    mono: '"JetBrains Mono", ui-monospace, monospace',
  },
  'playfair-inter': {
    id: 'playfair-inter', name: 'Playfair Display + Inter',
    googleQuery: 'Playfair+Display:wght@700;900&family=Inter:wght@400;600;800&family=JetBrains+Mono:wght@500;700',
    display: '"Playfair Display", Georgia, serif',
    body: '"Inter", system-ui, sans-serif',
    mono: '"JetBrains Mono", ui-monospace, monospace',
  },
  'outfit-mono': {
    id: 'outfit-mono', name: 'Outfit + JetBrains Mono',
    googleQuery: 'Outfit:wght@700;900&family=Inter:wght@400;600;800&family=JetBrains+Mono:wght@500;700',
    display: '"Outfit", system-ui, sans-serif',
    body: '"Inter", system-ui, sans-serif',
    mono: '"JetBrains Mono", ui-monospace, monospace',
  },
};

function escHtml(v) {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function safeJson(obj) {
  return JSON.stringify(obj).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');
}

/** Compute normalized timeline layout (start/end per clip and total duration). */
export function computeTimeline(project) {
  const clips = Array.isArray(project?.clips) ? project.clips : [];
  let cursor = 0;
  const timed = clips.map((clip, index) => {
    const def = BLOCK_MAP[clip.blockId] || BLOCK_MAP['webgl-aurora-hero'];
    const duration = Math.max(0.5, Number(clip.duration) || def.defaultDuration || 3);
    const start = Number(cursor.toFixed(4));
    cursor += duration;
    const end = Number(cursor.toFixed(4));
    return {
      id: clip.id || `clip-${index + 1}`,
      blockId: def.id,
      name: def.name,
      category: def.category,
      start,
      end,
      duration,
      transition: clip.transition || (index === 0 ? 'cut' : 'fade'),
      props: { ...def.defaultProps, ...(clip.props || {}) },
    };
  });
  const totalDuration = Number(Math.max(1, cursor).toFixed(4));
  const captions = project?.captionsEnabled !== false ? parseCaptions(project?.captionsSrt || project?.captions || []) : [];
  const overlays = (Array.isArray(project?.overlays) ? project.overlays : []).map((ov, i) => ({
    id: ov.id || `ov-${i + 1}`,
    type: ov.type || ov.kind || 'image', // 'image' | 'video' | 'badge'
    url: ov.url || ov.src || '',
    label: ov.label || ov.text || 'Overlay',
    start: Math.max(0, Number(ov.start) || 0),
    duration: Math.max(0.25, Number(ov.duration) || 3),
    position: ov.position || 'pip-br', // 'pip-br' | 'pip-tr' | 'pip-bl' | 'pip-tl' | 'full-blend'
    opacity: ov.opacity === undefined ? 0.96 : Number(ov.opacity),
    scale: ov.scale === undefined ? 1 : Number(ov.scale),
  }));
  return { clips: timed, totalDuration, captions, overlays };
}

/** Compile a Godly Studio project JSON into a standalone, seek-deterministic HTML document. */
export function compileCompositionHtml(project, { assetBaseUrl = '', loadGoogleFonts = false } = {}) {
  const width = Math.max(320, Number(project?.width) || 1920);
  const height = Math.max(240, Number(project?.height) || 1080);
  const fps = Math.max(10, Math.min(120, Number(project?.fps) || 60));
  const fontPair = FONT_PAIRS[project?.fontPair] || (loadGoogleFonts ? FONT_PAIRS['space-inter'] : null);
  const theme = {
    ...THEME_PRESETS.obsidian,
    ...(project?.theme || {}),
    ...(fontPair ? { fontDisplay: fontPair.display, fontBody: fontPair.body, fontMono: fontPair.mono } : {}),
  };
  const { clips, totalDuration, captions, overlays } = computeTimeline(project);
  const isVertical = height > width;
  const isSquare = Math.abs(width - height) / Math.max(width, height) < 0.15;

  const runtimeData = {
    id: project?.id || 'godly-composition',
    name: project?.name || 'Godly Frames Composition',
    width, height, fps, totalDuration, isVertical, isSquare,
    theme,
    fontPair: project?.fontPair || 'space-inter',
    captionStyle: project?.captionStyle || 'glass-pill',
    captionsEnabled: project?.captionsEnabled !== false,
    assetBaseUrl,
    clips,
    overlays,
    captions,
  };

  const fontLink = loadGoogleFonts && fontPair
    ? `<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=${fontPair.googleQuery}&display=swap">`
    : '';

  const trackMetaHtml = clips.map((c, idx) =>
    `  <div class="gf-meta-clip" data-start="${c.start}" data-duration="${c.duration}" data-track-index="${idx}" data-block="${escHtml(c.blockId)}" hidden></div>`
  ).join('\n');

  return `<!doctype html>
<html lang="en" data-composition-id="${escHtml(runtimeData.id)}" data-width="${width}" data-height="${height}" data-fps="${fps}" data-duration="${totalDuration}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escHtml(runtimeData.name)} — Godly Frames v3</title>
${fontLink}
<style>
  :root {
    --bg: ${theme.bg};
    --surface: ${theme.surface};
    --text: ${theme.text};
    --muted: ${theme.muted};
    --primary: ${theme.primary};
    --accent: ${theme.accent};
    --warm: ${theme.warm};
    --font-display: ${theme.fontDisplay};
    --font-body: ${theme.fontBody};
    --font-mono: ${theme.fontMono};
    --w: ${width}px;
    --h: ${height}px;
    --u: ${Math.min(width, height) / 1080}px;
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 100%; height: 100%; overflow: hidden;
    background: var(--bg); color: var(--text);
    font-family: var(--font-body);
    -webkit-font-smoothing: antialiased;
    text-rendering: geometricPrecision;
  }
  #stage-wrap {
    position: fixed; inset: 0;
    display: flex; align-items: center; justify-content: center;
    background: #02040a;
  }
  #stage {
    position: relative;
    width: var(--w); height: var(--h);
    overflow: hidden;
    background: radial-gradient(120% 90% at 15% 10%, color-mix(in srgb, var(--primary) 16%, var(--bg)), var(--bg) 55%),
                radial-gradient(90% 80% at 88% 85%, color-mix(in srgb, var(--accent) 18%, transparent), transparent 60%);
    transform-origin: center center;
  }
  .gf-grid-bg {
    position: absolute; inset: 0; pointer-events: none; opacity: 0.22;
    background-image:
      linear-gradient(to right, rgba(148,163,184,0.14) 1px, transparent 1px),
      linear-gradient(to bottom, rgba(148,163,184,0.14) 1px, transparent 1px);
    background-size: calc(64 * var(--u)) calc(64 * var(--u));
    mask-image: radial-gradient(ellipse 75% 75% at 50% 50%, black 20%, transparent 100%);
  }
  #scene-layer { position: absolute; inset: 0; overflow: hidden; }
  .gf-scene {
    position: absolute; inset: 0;
    display: flex; flex-direction: column; justify-content: center; align-items: center;
    padding: calc(72 * var(--u)) calc(84 * var(--u));
    will-change: transform, opacity;
  }
  .gf-vertical .gf-scene { padding: calc(104 * var(--u)) calc(52 * var(--u)); }
  .gf-fit-box {
    position: relative; z-index: 2;
    width: 100%; max-width: 100%;
    display: flex; flex-direction: column; justify-content: center; align-items: center;
    transform-origin: center center;
  }
  .gf-scene *, .gf-scene *::before, .gf-scene *::after {
    min-width: 0;
    overflow-wrap: anywhere;
    word-break: break-word;
  }
  .gf-h1, .gf-h2, .gf-sub, .gf-card-title, .gf-card-desc {
    max-width: 100%;
    text-wrap: balance;
  }
  .gf-vertical .gf-scene [style*="grid-template-columns:repeat(3"],
  .gf-vertical .gf-scene [style*="grid-template-columns:repeat(4"],
  .gf-square .gf-scene [style*="grid-template-columns:repeat(4"] {
    grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
  }
  .gf-webgl { position: absolute; inset: 0; width: 100%; height: 100%; display: block; pointer-events: none; }
  .gf-pill {
    display: inline-flex; align-items: center; gap: calc(12 * var(--u));
    max-width: 100%; flex-wrap: wrap; justify-content: center;
    padding: calc(11 * var(--u)) calc(24 * var(--u));
    border-radius: 999px;
    background: rgba(10, 16, 32, 0.72);
    border: 1.5px solid color-mix(in srgb, var(--primary) 55%, transparent);
    backdrop-filter: blur(18px);
    font-family: var(--font-mono);
    font-size: calc(19 * var(--u));
    font-weight: 700;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: var(--primary);
    box-shadow: 0 10px 40px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.12);
  }
  .gf-dot {
    width: calc(11 * var(--u)); height: calc(11 * var(--u)); border-radius: 50%;
    background: var(--primary); box-shadow: 0 0 16px var(--primary);
  }
  .gf-h1 {
    font-family: var(--font-display);
    font-weight: 900;
    font-size: calc(104 * var(--u));
    line-height: 0.96;
    letter-spacing: -0.035em;
    text-align: center;
  }
  .gf-vertical .gf-h1 { font-size: calc(86 * var(--u)); }
  .gf-h2 {
    font-family: var(--font-display);
    font-weight: 800;
    font-size: calc(64 * var(--u));
    line-height: 1.04;
    letter-spacing: -0.03em;
  }
  .gf-sub {
    font-size: calc(30 * var(--u));
    line-height: 1.42;
    color: var(--muted);
    max-width: calc(1060 * var(--u));
    text-align: center;
  }
  .gf-grad-text {
    background: linear-gradient(110deg, #ffffff 15%, var(--primary) 58%, var(--accent) 100%);
    -webkit-background-clip: text; background-clip: text; color: transparent;
  }
  .gf-glass {
    position: relative; overflow: hidden;
    background: linear-gradient(155deg, rgba(19, 28, 52, 0.80), rgba(8, 13, 28, 0.90));
    border: 1.5px solid rgba(255, 255, 255, 0.14);
    border-radius: calc(28 * var(--u));
    backdrop-filter: blur(22px);
    box-shadow: 0 32px 90px rgba(0, 0, 0, 0.58), inset 0 1px 0 rgba(255, 255, 255, 0.18);
  }
  .gf-glass::after {
    content: ""; position: absolute; inset: 0; pointer-events: none;
    background: linear-gradient(115deg, transparent 36%, rgba(255,255,255,0.09) 48%, rgba(56,232,255,0.12) 52%, transparent 64%);
    transform: translateX(var(--sheen-x, -120%));
  }
  .gf-vignette {
    position: absolute; inset: 0; pointer-events: none; z-index: 30;
    background: radial-gradient(ellipse at 50% 50%, transparent 58%, rgba(2, 4, 10, 0.62) 100%);
  }
  .gf-flare {
    position: absolute; inset: 0; pointer-events: none; z-index: 35; opacity: 0;
    background: linear-gradient(102deg, transparent 15%, rgba(56,232,255,0.34) 46%, rgba(255,255,255,0.55) 50%, rgba(139,92,246,0.32) 54%, transparent 85%);
    mix-blend-mode: screen;
  }
  .gf-word-mask { display: inline-block; overflow: hidden; vertical-align: bottom; padding: 0 calc(4 * var(--u)) calc(6 * var(--u)); }
  .gf-word { display: inline-block; margin: 0 calc(7 * var(--u)); will-change: transform, opacity; }
  .gf-bento {
    display: grid; grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: calc(28 * var(--u)); width: 100%; max-width: calc(1500 * var(--u));
  }
  .gf-vertical .gf-bento { grid-template-columns: 1fr; }
  .gf-card { padding: calc(36 * var(--u)); position: relative; overflow: hidden; }
  .gf-card-title { font-family: var(--font-display); font-weight: 800; font-size: calc(34 * var(--u)); margin-bottom: calc(12 * var(--u)); }
  .gf-card-desc { font-size: calc(23 * var(--u)); line-height: 1.45; color: var(--muted); }
  .gf-browser {
    width: 100%; max-width: calc(1460 * var(--u)); overflow: hidden;
    border-radius: calc(26 * var(--u));
    border: 1.5px solid color-mix(in srgb, var(--primary) 35%, rgba(255,255,255,0.16));
    background: rgba(9, 14, 28, 0.92);
    box-shadow: 0 42px 120px rgba(0,0,0,0.65);
  }
  .gf-chrome-bar {
    display: flex; align-items: center; gap: calc(14 * var(--u));
    padding: calc(18 * var(--u)) calc(26 * var(--u));
    background: rgba(255,255,255,0.04); border-bottom: 1px solid rgba(255,255,255,0.09);
  }
  .gf-traffic { display: flex; gap: calc(10 * var(--u)); }
  .gf-traffic span { width: calc(14 * var(--u)); height: calc(14 * var(--u)); border-radius: 50%; display: block; }
  .gf-url {
    flex: 1; text-align: center; font-family: var(--font-mono); font-size: calc(19 * var(--u));
    color: var(--muted); background: rgba(0,0,0,0.35); padding: calc(8 * var(--u)) calc(18 * var(--u)); border-radius: calc(10 * var(--u));
  }
  .gf-term-body {
    padding: calc(44 * var(--u)) calc(48 * var(--u));
    font-family: var(--font-mono); font-size: calc(27 * var(--u)); line-height: 1.65;
  }
  .gf-cursor {
    display: inline-block; width: calc(14 * var(--u)); height: calc(30 * var(--u));
    background: var(--primary); vertical-align: middle; margin-left: 4px;
  }
  .gf-bar-track {
    width: 100%; height: calc(28 * var(--u)); border-radius: 999px;
    background: rgba(148,163,184,0.14); overflow: hidden; margin-top: calc(14 * var(--u));
  }
  .gf-bar-fill {
    height: 100%; border-radius: 999px;
    background: linear-gradient(90deg, var(--primary), var(--accent));
    box-shadow: 0 0 28px color-mix(in srgb, var(--primary) 55%, transparent);
  }
  .gf-split {
    display: grid; grid-template-columns: 1fr 1fr; gap: calc(42 * var(--u));
    width: 100%; max-width: calc(1580 * var(--u)); align-items: center;
  }
  .gf-vertical .gf-split { grid-template-columns: 1fr; }
  .gf-media-box {
    position: relative; width: 100%; aspect-ratio: 16 / 9; overflow: hidden;
    border-radius: calc(28 * var(--u));
    border: 1.5px solid color-mix(in srgb, var(--primary) 45%, rgba(255,255,255,0.18));
    box-shadow: 0 36px 100px rgba(0,0,0,0.65);
    background: #040712;
  }
  .gf-media-box img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .gf-marquee-row {
    display: flex; white-space: nowrap; gap: calc(28 * var(--u));
    font-family: var(--font-display); font-weight: 800; font-size: calc(42 * var(--u));
    letter-spacing: 0.06em; color: var(--text);
  }
  /* Word-Level Captions Overlay */
  #captions-layer {
    position: absolute; left: 50%; bottom: calc(54 * var(--u));
    transform: translateX(-50%); width: 88%; max-width: calc(1440 * var(--u));
    display: flex; justify-content: center; pointer-events: none; z-index: 40;
  }
  .gf-vertical #captions-layer { bottom: calc(220 * var(--u)); }
  .gf-cap-wrap {
    display: inline-flex; flex-wrap: wrap; justify-content: center; align-items: center;
    gap: calc(10 * var(--u)) calc(14 * var(--u));
    text-align: center;
  }
  .gf-cap-glass {
    padding: calc(18 * var(--u)) calc(34 * var(--u));
    border-radius: calc(22 * var(--u));
    background: rgba(6, 10, 22, 0.82);
    border: 1.5px solid color-mix(in srgb, var(--primary) 40%, rgba(255,255,255,0.15));
    backdrop-filter: blur(18px);
    box-shadow: 0 20px 60px rgba(0,0,0,0.6);
  }
  .gf-cap-word {
    font-family: var(--font-display);
    font-weight: 800;
    font-size: calc(40 * var(--u));
    line-height: 1.15;
    color: rgba(248, 250, 252, 0.56);
    padding: calc(4 * var(--u)) calc(8 * var(--u));
    border-radius: calc(12 * var(--u));
    display: inline-block;
  }
  .gf-cap-word.spoken { color: #ffffff; }
  .gf-cap-word.active.style-glass-pill {
    color: #050814; background: var(--primary);
    box-shadow: 0 0 26px color-mix(in srgb, var(--primary) 70%, transparent);
    transform: scale(1.08);
  }
  .gf-cap-word.active.style-karaoke-pop {
    color: #050814; background: var(--warm);
    box-shadow: 0 10px 34px color-mix(in srgb, var(--warm) 65%, transparent);
    transform: scale(1.16) rotate(-1.5deg);
  }
  .gf-cap-word.style-karaoke-pop {
    font-size: calc(54 * var(--u)); font-weight: 900; text-transform: uppercase;
    text-shadow: 0 6px 24px rgba(0,0,0,0.9);
  }
  .gf-cap-word.style-bold-creator {
    font-size: calc(52 * var(--u)); font-weight: 900; text-transform: uppercase;
    -webkit-text-stroke: calc(3 * var(--u)) #000000;
    paint-order: stroke fill;
    text-shadow: 0 8px 26px rgba(0,0,0,0.9);
  }
  .gf-cap-word.active.style-bold-creator { color: var(--warm); transform: scale(1.12); }
  .gf-cap-word.active.style-minimal-editorial {
    color: var(--primary);
    text-decoration: underline;
    text-decoration-thickness: calc(4 * var(--u));
    text-underline-offset: calc(8 * var(--u));
  }
  /* Subtle cinema vignette + progress bar */
  #progress-bar {
    position: absolute; left: 0; bottom: 0; height: calc(6 * var(--u));
    background: linear-gradient(90deg, var(--primary), var(--accent), var(--warm));
    z-index: 50; pointer-events: none;
  }
  #flash-overlay {
    position: absolute; inset: 0; background: #ffffff; opacity: 0;
    pointer-events: none; z-index: 45;
  }
  /* Distinct non-glassmorphism Agency Design Systems (Editorial Light Print & Stark Brutalist) */
  #stage.gf-style-editorial {
    background: var(--bg) !important;
    color: var(--text);
  }
  #stage.gf-style-editorial .gf-grid-bg {
    opacity: 0.14;
    background-image:
      linear-gradient(to right, rgba(17,17,17,0.18) 1px, transparent 1px),
      linear-gradient(to bottom, rgba(17,17,17,0.18) 1px, transparent 1px);
  }
  #stage.gf-style-editorial .gf-vignette { opacity: 0.08; }
  #stage.gf-style-editorial .gf-glass {
    background: var(--surface) !important;
    border: 1.5px solid rgba(17,17,17,0.85) !important;
    border-radius: calc(8 * var(--u)) !important;
    backdrop-filter: none !important;
    box-shadow: calc(10 * var(--u)) calc(10 * var(--u)) 0 rgba(17,17,17,0.12) !important;
    color: var(--text);
  }
  #stage.gf-style-editorial .gf-glass::after { display: none; }
  #stage.gf-style-editorial .gf-pill {
    background: var(--surface) !important;
    border: 1.5px solid var(--text) !important;
    border-radius: calc(4 * var(--u)) !important;
    backdrop-filter: none !important;
    color: var(--primary) !important;
    box-shadow: calc(4 * var(--u)) calc(4 * var(--u)) 0 rgba(17,17,17,0.12) !important;
  }
  #stage.gf-style-editorial .gf-grad-text {
    background: none !important;
    -webkit-text-fill-color: var(--primary) !important;
    color: var(--primary) !important;
  }
  #stage.gf-style-brutalist {
    background: var(--bg) !important;
  }
  #stage.gf-style-brutalist .gf-grid-bg {
    opacity: 0.25;
    background-image:
      linear-gradient(to right, rgba(217,255,0,0.18) 1px, transparent 1px),
      linear-gradient(to bottom, rgba(217,255,0,0.18) 1px, transparent 1px);
  }
  #stage.gf-style-brutalist .gf-glass {
    background: var(--surface) !important;
    border: 2.5px solid var(--primary) !important;
    border-radius: 0 !important;
    backdrop-filter: none !important;
    box-shadow: calc(10 * var(--u)) calc(10 * var(--u)) 0 var(--primary) !important;
  }
  #stage.gf-style-brutalist .gf-glass::after { display: none; }
  #stage.gf-style-brutalist .gf-pill {
    background: var(--primary) !important;
    color: #0a0a0a !important;
    border: 2px solid #0a0a0a !important;
    border-radius: 0 !important;
    backdrop-filter: none !important;
    box-shadow: calc(5 * var(--u)) calc(5 * var(--u)) 0 #ffffff !important;
  }
  #stage.gf-style-brutalist .gf-dot { background: #0a0a0a !important; box-shadow: none !important; }
  #stage.gf-style-brutalist .gf-grad-text {
    background: none !important;
    -webkit-text-fill-color: var(--primary) !important;
    color: var(--primary) !important;
  }
</style>
</head>
<body>
${trackMetaHtml}
<div id="stage-wrap">
  <div id="stage" class="${isVertical ? 'gf-vertical' : ''} ${isSquare ? 'gf-square' : ''} gf-style-${escHtml(theme.surfaceStyle || 'glass')}">
    <div class="gf-grid-bg"></div>
    <div id="scene-layer"></div>
    <div id="overlay-layer" style="position:absolute;inset:0;pointer-events:none;z-index:25"></div>
    <div class="gf-vignette"></div>
    <div id="flare-overlay" class="gf-flare"></div>
    <div id="captions-layer"></div>
    <div id="flash-overlay"></div>
    <div id="progress-bar"></div>
  </div>
</div>
<script>
(function () {
  const DATA = ${safeJson(runtimeData)};
  const stage = document.getElementById('stage');
  const sceneLayer = document.getElementById('scene-layer');
  const overlayLayer = document.getElementById('overlay-layer');
  const captionsLayer = document.getElementById('captions-layer');
  const progressBar = document.getElementById('progress-bar');
  const flashOverlay = document.getElementById('flash-overlay');
  const flareOverlay = document.getElementById('flare-overlay');
  const gsapTimelines = [];
  const lottieAnims = [];

  const clamp = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;
  const mix = (a, b, t) => a + (b - a) * t;
  const outCubic = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
  const outExpo = t => t >= 1 ? 1 : 1 - Math.pow(2, -10 * clamp(t, 0, 1));
  const outBack = t => { const c = 1.70158; const u = clamp(t, 0, 1) - 1; return 1 + (c + 1) * u * u * u + c * u * u; };
  // Closed-form analytical underdamped spring physics (seek-safe to any t >= 0, crisp agency overshoot)
  const spring = (t, stiffness = 220, damping = 18) => {
    if (t <= 0) return 0;
    const wn = Math.sqrt(stiffness);
    const zeta = Math.min(0.98, damping / (2 * wn));
    const wd = wn * Math.sqrt(1 - zeta * zeta);
    const env = Math.exp(-zeta * wn * t);
    return 1 - env * (Math.cos(wd * t) + (zeta / Math.sqrt(1 - zeta * zeta)) * Math.sin(wd * t));
  };
  const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const resolveMedia = url => {
    const s = String(url || '');
    if (!s || s.startsWith('http://') || s.startsWith('https://') || s.startsWith('data:')) return s;
    return (DATA.assetBaseUrl || '') + s;
  };

  function fitStage() {
    const sx = window.innerWidth / DATA.width;
    const sy = window.innerHeight / DATA.height;
    const scale = Math.min(sx, sy);
    stage.style.transform = 'scale(' + scale.toFixed(6) + ')';
  }
  window.addEventListener('resize', fitStage);
  fitStage();

  // Deterministic WebGL GLSL shader renderer (driven purely by localTime — zero wall-clock drift)
  const webglCache = new Map();
  function renderWebglShader(canvas, variant, localTime) {
    if (!canvas) return;
    let state = webglCache.get(canvas);
    if (!state) {
      const gl = canvas.getContext('webgl', { preserveDrawingBuffer: true, antialias: true, alpha: true });
      if (!gl) { webglCache.set(canvas, { unavailable: true }); return; }
      const vsSrc = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.0,1.0);}';
      const fsAurora = \`
        precision mediump float;
        uniform vec2 u_res; uniform float u_t;
        void main() {
          vec2 uv = gl_FragCoord.xy / u_res;
          vec2 p = uv * 2.0 - 1.0; p.x *= u_res.x / u_res.y;
          float w1 = sin(p.x * 2.4 + u_t * 1.1 + cos(p.y * 1.8 - u_t * 0.7));
          float w2 = cos(p.y * 2.6 - u_t * 0.9 + sin(p.x * 2.1 + u_t * 0.8));
          float ribbon = smoothstep(-0.3, 0.95, w1 * 0.55 + w2 * 0.45);
          float glow = exp(-length(p - vec2(sin(u_t*0.7)*0.45, cos(u_t*0.5)*0.25)) * 1.65);
          vec3 base = vec3(0.02, 0.03, 0.09);
          vec3 c1 = vec3(0.12, 0.72, 0.95);
          vec3 c2 = vec3(0.54, 0.28, 0.96);
          vec3 c3 = vec3(0.98, 0.68, 0.18);
          vec3 col = base + mix(c2, c1, ribbon) * 0.42 + c1 * glow * 0.36 + c3 * pow(max(0.0, w1*w2), 3.0) * 0.28;
          gl_FragColor = vec4(col, 0.92);
        }\`;
      const fsHolo = \`
        precision mediump float;
        uniform vec2 u_res; uniform float u_t;
        void main() {
          vec2 uv = gl_FragCoord.xy / u_res;
          vec2 p = uv * 2.0 - 1.0; p.x *= u_res.x / u_res.y;
          vec2 center = vec2(0.45, 0.0);
          vec2 q = p - center;
          float r = length(q);
          float sphere = smoothstep(0.68, 0.65, r);
          float z = sqrt(max(0.0, 0.66*0.66 - r*r));
          vec3 n = normalize(vec3(q, z));
          vec3 l = normalize(vec3(cos(u_t*1.2)*0.8, 0.65, 0.9));
          float diff = max(0.0, dot(n, l));
          float spec = pow(max(0.0, dot(reflect(-l, n), vec3(0.0, 0.0, 1.0))), 26.0);
          float fres = pow(1.0 - max(0.0, n.z), 3.0);
          float bands = 0.5 + 0.5 * sin(n.y * 18.0 + u_t * 3.0 + n.x * 8.0);
          vec3 orb = mix(vec3(0.08, 0.16, 0.42), vec3(0.18, 0.9, 1.0), diff * 0.7 + bands * 0.3)
                   + vec3(0.75, 0.38, 1.0) * fres * 0.95 + vec3(1.0) * spec * 0.9;
          float ring = exp(-abs(r - (0.82 + sin(u_t * 1.4) * 0.04)) * 34.0);
          vec3 halo = vec3(0.22, 0.85, 1.0) * exp(-r * 2.1) * 0.45 + vec3(0.98, 0.75, 0.25) * ring * 0.85;
          vec3 col = mix(vec3(0.02, 0.03, 0.08) + halo, orb, sphere);
          gl_FragColor = vec4(col, 1.0);
        }\`;
      ${EXTRA_SHADERS_JS}
      const compile = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
      const prog = gl.createProgram();
      gl.attachShader(prog, compile(gl.VERTEX_SHADER, vsSrc));
      const frag = variant === 'holo' ? fsHolo : variant === 'cyber' ? fsCyber : variant === 'chrome' ? fsChrome : fsAurora;
      gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, frag));
      gl.linkProgram(prog);
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
      state = { gl, prog, buf, locP: gl.getAttribLocation(prog, 'p'), uRes: gl.getUniformLocation(prog, 'u_res'), uT: gl.getUniformLocation(prog, 'u_t') };
      webglCache.set(canvas, state);
    }
    if (state.unavailable) return;
    const { gl, prog, buf, locP, uRes, uT } = state;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(locP);
    gl.vertexAttribPointer(locP, 2, gl.FLOAT, false, 0, 0);
    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform1f(uT, localTime);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  function renderBlockHtml(clip, lt, u) {
    const p = clip.props || {};
    const e1 = clamp(spring(lt, 230, 19), 0, 1.08);
    const e2 = clamp(spring(lt - 0.14, 210, 18), 0, 1.08);
    const e3 = clamp(spring(lt - 0.28, 195, 18), 0, 1.08);

    switch (clip.blockId) {
      case 'webgl-aurora-hero': {
        const words = String(p.headline || '').split(' ').map((w, i) => {
          const wp = spring(lt - 0.08 - i * 0.065, 250, 18);
          const op = clamp(wp * 1.35, 0, 1);
          const skew = ((1 - clamp(wp, 0, 1.05)) * 7).toFixed(2);
          return '<span class="gf-word-mask"><span class="gf-word ' + (i >= 2 ? 'gf-grad-text' : '') + '" style="opacity:' + op.toFixed(3) + ';transform:translateY(' + ((1 - wp) * 115).toFixed(1) + '%) skewY(' + skew + 'deg)">' + esc(w) + '</span></span>';
        }).join('');
        const floatY = (Math.sin(lt * 1.9) * 5).toFixed(1);
        return '<canvas class="gf-webgl" data-shader="aurora" width="640" height="360"></canvas>' +
          '<div style="position:relative;z-index:2;display:flex;flex-direction:column;align-items:center;gap:calc(30 * var(--u));transform:translateY(' + floatY + 'px)">' +
            '<div class="gf-pill" style="opacity:' + clamp(e1,0,1).toFixed(3) + ';transform:translateY(' + ((1-e1)*28).toFixed(1) + 'px) scale(' + (0.9 + 0.1*e1).toFixed(3) + ')"><span class="gf-dot"></span>' + esc(p.eyebrow) + '</div>' +
            '<div class="gf-h1">' + words + '</div>' +
            '<div class="gf-sub" style="opacity:' + clamp(e2,0,1).toFixed(3) + ';transform:translateY(' + ((1-e2)*28).toFixed(1) + 'px)">' + esc(p.subtitle) + '</div>' +
            '<div class="gf-pill" style="opacity:' + clamp(e3,0,1).toFixed(3) + ';transform:scale(' + (0.88 + 0.12 * e3).toFixed(3) + ');color:var(--text);border-color:color-mix(in srgb,var(--accent) 65%,transparent)">' + esc(p.badge) + '</div>' +
          '</div>';
      }
      case 'kinetic-split-headline': {
        const lines = [p.line1, p.line2, p.line3];
        const rows = lines.map((line, idx) => {
          const lp = spring(lt - idx * 0.16, 240, 19);
          const txt = esc(line).replace(esc(p.highlightWord), '<span class="gf-grad-text">' + esc(p.highlightWord) + '</span>');
          return '<div style="overflow:hidden;padding-bottom:calc(8 * var(--u))"><div class="gf-h1" style="text-align:left;transform:translateY(' + ((1 - lp) * 115).toFixed(1) + '%) skewY(' + ((1 - clamp(lp,0,1)) * 4).toFixed(2) + 'deg);opacity:' + clamp(lp*1.4,0,1).toFixed(3) + '">' + txt + '</div></div>';
        }).join('');
        return '<div style="width:100%;max-width:calc(1560 * var(--u));display:flex;flex-direction:column;gap:calc(20 * var(--u));">' +
          '<div class="gf-pill" style="align-self:flex-start;opacity:' + clamp(e1,0,1).toFixed(3) + '"><span class="gf-dot"></span>' + esc(p.kicker) + '</div>' +
          rows + '</div>';
      }
      case 'browser-product-mockup': {
        const tilt = mix(14, 1.5 * Math.sin(lt * 1.1), clamp(spring(lt, 180, 17), 0, 1.06));
        const rotY = (Math.cos(lt * 0.9) * 2.2).toFixed(2);
        const curT = clamp((lt - 0.65) / 1.1, 0, 1);
        const curE = outExpo(curT);
        const curX = mix(18, 76, curE);
        const curY = mix(82, 56, curE) - Math.sin(curE * Math.PI) * 10;
        const clickRipple = lt > 1.75 ? clamp((lt - 1.75) / 0.55, 0, 1) : 0;
        const cards = [
          [p.metric1Label, p.metric1Value, 'var(--primary)', 0.96],
          [p.metric2Label, p.metric2Value, 'var(--accent)', 0.90],
          [p.metric3Label, p.metric3Value, 'var(--warm)', 0.94],
        ].map((m, i) => {
          const mp = spring(lt - 0.2 - i * 0.11, 230, 18);
          const pop = i === 2 && clickRipple > 0 ? (1 + Math.sin(clickRipple * Math.PI) * 0.045) : 1;
          return '<div class="gf-glass" style="padding:calc(28 * var(--u));opacity:' + clamp(mp*1.4,0,1).toFixed(3) + ';transform:translateY(' + ((1-mp)*36).toFixed(1) + 'px) scale(' + pop.toFixed(3) + ')">' +
            '<div style="font-family:var(--font-mono);font-size:calc(16 * var(--u));color:var(--muted);letter-spacing:0.14em">' + esc(m[0]) + '</div>' +
            '<div style="font-family:var(--font-display);font-weight:800;font-size:calc(30 * var(--u));margin-top:calc(10 * var(--u));color:' + m[2] + '">' + esc(m[1]) + '</div>' +
            '<div class="gf-bar-track" style="height:calc(10 * var(--u))"><div class="gf-bar-fill" style="width:' + (m[3]*100*clamp(mp,0,1)).toFixed(1) + '%;background:' + m[2] + '"></div></div>' +
          '</div>';
        }).join('');
        const cursorSvg = '<div style="position:absolute;left:' + curX.toFixed(1) + '%;top:' + curY.toFixed(1) + '%;pointer-events:none;z-index:12;opacity:' + clamp((lt - 0.45) / 0.25, 0, 1).toFixed(2) + '">' +
          (clickRipple > 0 && clickRipple < 1 ? '<div style="position:absolute;left:-16px;top:-16px;width:44px;height:44px;border-radius:50%;border:3px solid var(--primary);transform:scale(' + (0.4 + clickRipple * 2.1).toFixed(2) + ');opacity:' + (1 - clickRipple).toFixed(2) + '"></div>' : '') +
          '<svg width="34" height="34" viewBox="0 0 24 24" style="filter:drop-shadow(0 6px 14px rgba(0,0,0,0.65))"><path d="M4 2L20 11.5L12.5 13.5L9.5 21L4 2Z" fill="#ffffff" stroke="#050814" stroke-width="1.6"/></svg></div>';
        return '<div class="gf-browser" style="position:relative;transform:perspective(1600px) rotateX(' + tilt.toFixed(2) + 'deg) rotateY(' + rotY + 'deg) scale(' + (0.91 + 0.09 * clamp(e1,0,1.04)).toFixed(3) + ');opacity:' + clamp(e1*1.4,0,1).toFixed(3) + '">' +
          '<div class="gf-chrome-bar"><div class="gf-traffic"><span style="background:#f43f5e"></span><span style="background:#fbbf24"></span><span style="background:#10b981"></span></div><div class="gf-url">' + esc(p.url) + '</div></div>' +
          '<div style="padding:calc(44 * var(--u));display:flex;flex-direction:column;gap:calc(32 * var(--u));">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;gap:calc(20 * var(--u));flex-wrap:wrap">' +
              '<div class="gf-h2 gf-grad-text">' + esc(p.title) + '</div>' +
              '<div class="gf-pill"><span class="gf-dot"></span>' + esc(p.callout) + '</div>' +
            '</div>' +
            '<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:calc(24 * var(--u))">' + cards + '</div>' + cursorSvg +
          '</div></div>';
      }
      case 'terminal-code-typing': {
        const cmd = String(p.command || '');
        const chars = Math.floor(clamp((lt - 0.15) / 1.15, 0, 1) * cmd.length);
        const typed = cmd.slice(0, chars);
        const blink = Math.floor(lt * 4) % 2 === 0 ? 1 : 0.2;
        const lines = [p.line1, p.line2, p.line3].map((l, i) => {
          const lp = outCubic(clamp((lt - 1.35 - i * 0.35) / 0.45, 0, 1));
          return '<div style="margin-top:calc(18 * var(--u));color:' + (i===2?'var(--primary)':'#4ade80') + ';opacity:' + lp.toFixed(3) + ';transform:translateX(' + ((1-lp)*24).toFixed(1) + 'px)">' + esc(l) + '</div>';
        }).join('');
        return '<div class="gf-browser" style="max-width:calc(1480 * var(--u));opacity:' + e1.toFixed(3) + ';transform:translateY(' + ((1-e1)*36).toFixed(1) + 'px)">' +
          '<div class="gf-chrome-bar"><div class="gf-traffic"><span style="background:#f43f5e"></span><span style="background:#fbbf24"></span><span style="background:#10b981"></span></div><div class="gf-url">' + esc(p.windowTitle) + '</div><div class="gf-pill" style="padding:calc(6 * var(--u)) calc(14 * var(--u));font-size:calc(14 * var(--u))">' + esc(p.badge) + '</div></div>' +
          '<div class="gf-term-body">' +
            '<div><span style="color:var(--primary)">❯</span> <span style="color:#ffffff">' + esc(typed) + '</span><span class="gf-cursor" style="opacity:' + blink + '"></span></div>' +
            lines +
          '</div></div>';
      }
      case 'revenue-chart-growth': {
        const vals = String(p.points || '20,35,45,65,80,95').split(',').map(v => clamp(Number(v) || 0, 5, 100));
        const labels = String(p.labels || '').split(',');
        const drawP = outCubic(clamp((lt - 0.25) / 1.5, 0, 1));
        const svgW = 1100, svgH = 380, pad = 44;
        const pts = vals.map((v, i) => [
          pad + (i / Math.max(1, vals.length - 1)) * (svgW - pad * 2),
          svgH - pad - (v / 100) * (svgH - pad * 2),
        ]);
        const dLine = pts.map((pt, i) => (i === 0 ? 'M' : 'L') + pt[0].toFixed(1) + ',' + pt[1].toFixed(1)).join(' ');
        const dArea = dLine + ' L' + pts[pts.length-1][0].toFixed(1) + ',' + (svgH-pad) + ' L' + pts[0][0].toFixed(1) + ',' + (svgH-pad) + ' Z';
        const dots = pts.map((pt, i) => {
          const dp = clamp((drawP * vals.length) - i, 0, 1);
          return '<circle cx="' + pt[0].toFixed(1) + '" cy="' + pt[1].toFixed(1) + '" r="' + (9 * dp).toFixed(1) + '" fill="var(--primary)" stroke="#ffffff" stroke-width="3"/>' +
            '<text x="' + pt[0].toFixed(1) + '" y="' + (svgH - 8) + '" text-anchor="middle" fill="#94a3b8" font-size="18" font-family="monospace">' + esc(labels[i] || '') + '</text>';
        }).join('');
        return '<div class="gf-glass" style="width:100%;max-width:calc(1500 * var(--u));padding:calc(48 * var(--u));opacity:' + e1.toFixed(3) + '">' +
          '<div style="display:flex;justify-content:space-between;align-items:flex-end;margin-bottom:calc(28 * var(--u));gap:calc(20 * var(--u));flex-wrap:wrap">' +
            '<div><div style="font-family:var(--font-mono);color:var(--primary);font-size:calc(18 * var(--u));letter-spacing:0.16em">' + esc(p.eyebrow) + '</div><div class="gf-h2" style="margin-top:calc(8 * var(--u))">' + esc(p.title) + '</div></div>' +
            '<div style="text-align:right"><div class="gf-h2 gf-grad-text">' + esc(p.kpiValue) + '</div><div class="gf-pill" style="margin-top:calc(8 * var(--u));color:#4ade80;border-color:rgba(74,222,128,0.45)">' + esc(p.kpiDelta) + '</div></div>' +
          '</div>' +
          '<svg viewBox="0 0 ' + svgW + ' ' + svgH + '" style="width:100%;height:auto;overflow:visible">' +
            '<defs><linearGradient id="gArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="var(--primary)" stop-opacity="0.42"/><stop offset="100%" stop-color="var(--primary)" stop-opacity="0.0"/></linearGradient></defs>' +
            '<path d="' + dArea + '" fill="url(#gArea)" opacity="' + drawP.toFixed(3) + '"/>' +
            '<path d="' + dLine + '" fill="none" stroke="var(--primary)" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" pathLength="100" stroke-dasharray="100" stroke-dashoffset="' + ((1 - drawP) * 100).toFixed(2) + '"/>' +
            dots +
          '</svg></div>';
      }
      case 'benchmark-bar-race': {
        const rows = [
          [p.row1Label, p.row1Val, Number(p.row1Pct) || 96, 'linear-gradient(90deg,var(--primary),var(--accent))'],
          [p.row2Label, p.row2Val, Number(p.row2Pct) || 88, 'linear-gradient(90deg,var(--accent),#f43f5e)'],
          [p.row3Label, p.row3Val, Number(p.row3Pct) || 80, 'linear-gradient(90deg,var(--warm),#f97316)'],
        ].map((r, i) => {
          const rp = outCubic(clamp((lt - 0.2 - i * 0.18) / 0.85, 0, 1));
          return '<div style="margin-top:calc(30 * var(--u));opacity:' + rp.toFixed(3) + '">' +
            '<div style="display:flex;justify-content:space-between;font-family:var(--font-mono);font-size:calc(22 * var(--u))"><span>' + esc(r[0]) + '</span><span style="color:var(--primary);font-weight:700">' + esc(r[1]) + '</span></div>' +
            '<div class="gf-bar-track"><div class="gf-bar-fill" style="width:' + (r[2] * rp).toFixed(1) + '%;background:' + r[3] + '"></div></div>' +
          '</div>';
        }).join('');
        return '<div class="gf-glass" style="width:100%;max-width:calc(1460 * var(--u));padding:calc(54 * var(--u));opacity:' + e1.toFixed(3) + '">' +
          '<div class="gf-pill"><span class="gf-dot"></span>' + esc(p.eyebrow) + '</div>' +
          '<div class="gf-h2 gf-grad-text" style="margin-top:calc(22 * var(--u))">' + esc(p.title) + '</div>' +
          rows + '</div>';
      }
      case 'bento-feature-grid': {
        const items = [
          [p.card1Title, p.card1Desc, 'var(--primary)'],
          [p.card2Title, p.card2Desc, 'var(--accent)'],
          [p.card3Title, p.card3Desc, 'var(--warm)'],
          [p.card4Title, p.card4Desc, '#4ade80'],
        ].map((it, i) => {
          const ip = outBack(clamp((lt - 0.16 - i * 0.12) / 0.6, 0, 1));
          return '<div class="gf-glass gf-card" style="opacity:' + clamp(ip,0,1).toFixed(3) + ';transform:translateY(' + ((1-ip)*38).toFixed(1) + 'px);border-color:color-mix(in srgb,' + it[2] + ' 38%,rgba(255,255,255,0.12))">' +
            '<div style="width:calc(44 * var(--u));height:calc(8 * var(--u));border-radius:99px;background:' + it[2] + ';margin-bottom:calc(20 * var(--u))"></div>' +
            '<div class="gf-card-title">' + esc(it[0]) + '</div>' +
            '<div class="gf-card-desc">' + esc(it[1]) + '</div>' +
          '</div>';
        }).join('');
        return '<div style="width:100%;max-width:calc(1520 * var(--u));display:flex;flex-direction:column;gap:calc(28 * var(--u));">' +
          '<div style="display:flex;justify-content:space-between;align-items:flex-end;flex-wrap:wrap;gap:calc(16 * var(--u))">' +
            '<div><div style="font-family:var(--font-mono);font-size:calc(19 * var(--u));color:var(--primary);letter-spacing:0.16em">' + esc(p.eyebrow) + '</div><div class="gf-h2" style="margin-top:calc(8 * var(--u))">' + esc(p.title) + '</div></div>' +
          '</div>' +
          '<div class="gf-bento">' + items + '</div></div>';
      }
      case 'webgl-3d-holo-stage': {
        return '<canvas class="gf-webgl" data-shader="holo" width="640" height="360"></canvas>' +
          '<div style="position:relative;z-index:2;width:100%;max-width:calc(1560 * var(--u));display:flex;flex-direction:column;align-items:flex-start;gap:calc(24 * var(--u));">' +
            '<div class="gf-pill" style="opacity:' + e1.toFixed(3) + '"><span class="gf-dot"></span>' + esc(p.eyebrow) + '</div>' +
            '<div class="gf-h1 gf-grad-text" style="text-align:left;max-width:calc(860 * var(--u));opacity:' + e1.toFixed(3) + ';transform:translateY(' + ((1-e1)*36).toFixed(1) + 'px)">' + esc(p.headline) + '</div>' +
            '<div class="gf-sub" style="text-align:left;max-width:calc(740 * var(--u));opacity:' + e2.toFixed(3) + '">' + esc(p.subtitle) + '</div>' +
            '<div style="display:flex;gap:calc(18 * var(--u));opacity:' + e3.toFixed(3) + '">' +
              '<div class="gf-pill" style="color:var(--text)">' + esc(p.stat1) + '</div>' +
              '<div class="gf-pill" style="color:var(--warm);border-color:color-mix(in srgb,var(--warm) 55%,transparent)">' + esc(p.stat2) + '</div>' +
            '</div>' +
          '</div>';
      }
      case 'hybrid-pathtraced-3d': {
        const zoom = mix(1.06, 1.0, outCubic(u));
        return '<div class="gf-split">' +
          '<div style="display:flex;flex-direction:column;gap:calc(24 * var(--u));opacity:' + e1.toFixed(3) + ';transform:translateX(' + ((1-e1)*-36).toFixed(1) + 'px)">' +
            '<div class="gf-pill" style="align-self:flex-start"><span class="gf-dot"></span>' + esc(p.eyebrow) + '</div>' +
            '<div class="gf-h2 gf-grad-text">' + esc(p.headline) + '</div>' +
            '<div class="gf-sub" style="text-align:left">' + esc(p.subtitle) + '</div>' +
            '<div style="font-family:var(--font-mono);font-size:calc(19 * var(--u));color:var(--warm)">' + esc(p.caption) + '</div>' +
          '</div>' +
          '<div class="gf-media-box" style="opacity:' + e2.toFixed(3) + ';transform:scale(' + (0.94 + 0.06 * e2).toFixed(3) + ')">' +
            '<img src="' + esc(resolveMedia(p.mediaUrl)) + '" alt="Path-traced 3D render" style="transform:scale(' + zoom.toFixed(4) + ')"/>' +
          '</div></div>';
      }
      case 'split-screen-compare': {
        return '<div class="gf-split">' +
          '<div class="gf-glass gf-card" style="opacity:' + e1.toFixed(3) + ';border-color:rgba(244,63,94,0.45)">' +
            '<div class="gf-pill" style="color:#fb7185;border-color:rgba(244,63,94,0.5)">' + esc(p.leftBadge) + '</div>' +
            '<div class="gf-h2" style="margin-top:calc(26 * var(--u));font-size:calc(48 * var(--u))">' + esc(p.leftTitle) + '</div>' +
            '<div class="gf-card-desc" style="margin-top:calc(20 * var(--u))">' + esc(p.leftBullets) + '</div>' +
          '</div>' +
          '<div class="gf-glass gf-card" style="opacity:' + e2.toFixed(3) + ';transform:scale(' + (0.95 + 0.05 * e2).toFixed(3) + ');border-color:color-mix(in srgb,var(--primary) 65%,transparent);box-shadow:0 0 80px color-mix(in srgb,var(--primary) 24%,transparent)">' +
            '<div class="gf-pill"><span class="gf-dot"></span>' + esc(p.rightBadge) + '</div>' +
            '<div class="gf-h2 gf-grad-text" style="margin-top:calc(26 * var(--u));font-size:calc(48 * var(--u))">' + esc(p.rightTitle) + '</div>' +
            '<div class="gf-card-desc" style="margin-top:calc(20 * var(--u));color:var(--text)">' + esc(p.rightBullets) + '</div>' +
          '</div></div>';
      }
      case 'social-hook-vertical': {
        return '<div style="display:flex;flex-direction:column;align-items:center;gap:calc(30 * var(--u));text-align:center">' +
          '<div class="gf-pill" style="opacity:' + e1.toFixed(3) + ';color:var(--warm);border-color:color-mix(in srgb,var(--warm) 60%,transparent)"><span class="gf-dot" style="background:var(--warm)"></span>' + esc(p.badge) + '</div>' +
          '<div class="gf-h1" style="opacity:' + e1.toFixed(3) + ';transform:scale(' + (0.85 + 0.15 * outBack(clamp(lt/0.55,0,1))).toFixed(3) + ')">' + esc(p.hookLine1) + '<br><span class="gf-grad-text">' + esc(p.hookLine2) + '</span></div>' +
          '<div class="gf-sub" style="opacity:' + e2.toFixed(3) + '">' + esc(p.subtext) + '</div></div>';
      }
      case 'podcast-audiogram': {
        const bars = Array.from({ length: 28 }, (_, i) => {
          const h = 18 + 78 * Math.abs(Math.sin(lt * 6.5 + i * 0.6) * Math.cos(lt * 3.1 - i * 0.35));
          return '<div style="flex:1;height:' + h.toFixed(1) + '%;border-radius:99px;background:linear-gradient(180deg,var(--primary),var(--accent))"></div>';
        }).join('');
        return '<div class="gf-glass" style="width:100%;max-width:calc(1260 * var(--u));padding:calc(52 * var(--u));display:flex;flex-direction:column;gap:calc(30 * var(--u));opacity:' + e1.toFixed(3) + '">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:calc(16 * var(--u))"><div class="gf-pill"><span class="gf-dot"></span>' + esc(p.showName) + '</div><div style="font-family:var(--font-mono);color:var(--muted);font-size:calc(18 * var(--u))">' + esc(p.role) + '</div></div>' +
          '<div class="gf-h2" style="font-size:calc(46 * var(--u));line-height:1.25">“' + esc(p.quote) + '”</div>' +
          '<div style="display:flex;align-items:center;gap:calc(8 * var(--u));height:calc(120 * var(--u));padding:calc(12 * var(--u)) 0">' + bars + '</div>' +
          '<div style="font-family:var(--font-display);font-weight:800;font-size:calc(28 * var(--u));color:var(--primary)">— ' + esc(p.speaker) + '</div>' +
        '</div>';
      }
      case 'logo-trust-marquee': {
        const shift1 = -(lt * 130) % 900;
        const shift2 = (lt * 110) % 900 - 900;
        return '<div style="width:100%;max-width:100%;display:flex;flex-direction:column;align-items:center;gap:calc(34 * var(--u));overflow:hidden">' +
          '<div class="gf-pill"><span class="gf-dot"></span>' + esc(p.eyebrow) + '</div>' +
          '<div class="gf-h2" style="text-align:center">' + esc(p.title) + '</div>' +
          '<div style="width:100%;overflow:hidden"><div class="gf-marquee-row" style="transform:translateX(' + shift1.toFixed(1) + 'px);color:var(--primary)">' + esc(p.row1) + ' · ' + esc(p.row1) + '</div></div>' +
          '<div style="width:100%;overflow:hidden"><div class="gf-marquee-row" style="transform:translateX(' + shift2.toFixed(1) + 'px);color:var(--muted)">' + esc(p.row2) + ' · ' + esc(p.row2) + '</div></div>' +
        '</div>';
      }
      case 'testimonial-spotlight': {
        return '<div class="gf-glass" style="width:100%;max-width:calc(1380 * var(--u));padding:calc(62 * var(--u));display:flex;flex-direction:column;gap:calc(30 * var(--u));opacity:' + e1.toFixed(3) + ';transform:translateY(' + ((1-e1)*32).toFixed(1) + 'px)">' +
          '<div class="gf-pill" style="align-self:flex-start;color:var(--warm);border-color:color-mix(in srgb,var(--warm) 55%,transparent)">' + esc(p.metric) + '</div>' +
          '<div class="gf-h2" style="font-size:calc(48 * var(--u));line-height:1.25">“' + esc(p.quote) + '”</div>' +
          '<div><div style="font-family:var(--font-display);font-weight:800;font-size:calc(30 * var(--u));color:var(--primary)">' + esc(p.author) + '</div><div style="font-family:var(--font-mono);font-size:calc(19 * var(--u));color:var(--muted);margin-top:calc(6 * var(--u))">' + esc(p.title) + '</div></div>' +
        '</div>';
      }
      case 'pricing-tier-reveal': {
        const tiers = [
          [p.tier1Name, p.tier1Price, p.tier1Desc, false],
          [p.tier2Name, p.tier2Price, p.tier2Desc, true],
          [p.tier3Name, p.tier3Price, p.tier3Desc, false],
        ].map((t, i) => {
          const tp = outBack(clamp((lt - 0.16 - i * 0.14) / 0.6, 0, 1));
          return '<div class="gf-glass gf-card" style="opacity:' + clamp(tp,0,1).toFixed(3) + ';transform:translateY(' + ((1-tp)*42).toFixed(1) + 'px);' + (t[3] ? 'border-color:var(--primary);box-shadow:0 0 80px color-mix(in srgb,var(--primary) 26%,transparent)' : '') + '">' +
            '<div style="font-family:var(--font-mono);font-size:calc(18 * var(--u));color:var(--primary)">' + esc(t[0]) + '</div>' +
            '<div class="gf-h1 gf-grad-text" style="text-align:left;font-size:calc(82 * var(--u));margin:calc(14 * var(--u)) 0">' + esc(t[1]) + '</div>' +
            '<div class="gf-card-desc">' + esc(t[2]) + '</div>' +
          '</div>';
        }).join('');
        return '<div style="width:100%;max-width:calc(1520 * var(--u));display:flex;flex-direction:column;gap:calc(28 * var(--u));">' +
          '<div class="gf-pill" style="align-self:center"><span class="gf-dot"></span>' + esc(p.eyebrow) + '</div>' +
          '<div class="gf-h2" style="text-align:center">' + esc(p.title) + '</div>' +
          '<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:calc(24 * var(--u))">' + tiers + '</div></div>';
      }
      case 'media-showcase-frame': {
        const kb = mix(1.0, 1.1, u);
        return '<div style="width:100%;max-width:calc(1460 * var(--u));display:flex;flex-direction:column;gap:calc(26 * var(--u));opacity:' + e1.toFixed(3) + '">' +
          '<div class="gf-media-box"><img src="' + esc(resolveMedia(p.mediaUrl)) + '" alt="Media showcase" style="transform:scale(' + kb.toFixed(4) + ')"/>' +
            '<div class="gf-pill" style="position:absolute;top:calc(24 * var(--u));left:calc(24 * var(--u))"><span class="gf-dot"></span>' + esc(p.tag) + '</div>' +
            '<div class="gf-glass" style="position:absolute;left:calc(24 * var(--u));bottom:calc(24 * var(--u));padding:calc(22 * var(--u)) calc(32 * var(--u))">' +
              '<div style="font-family:var(--font-display);font-weight:800;font-size:calc(32 * var(--u))">' + esc(p.title) + '</div>' +
              '<div style="font-size:calc(20 * var(--u));color:var(--muted);margin-top:calc(6 * var(--u))">' + esc(p.subtitle) + '</div>' +
            '</div>' +
          '</div></div>';
      }
      case 'big-stat-counter': {
        const target = Number(p.targetNumber) || 60;
        const val = Math.round(target * outExpo(clamp(lt / 1.1, 0, 1)));
        return '<div style="display:flex;flex-direction:column;align-items:center;gap:calc(20 * var(--u));text-align:center">' +
          '<div class="gf-h1 gf-grad-text" style="font-size:calc(190 * var(--u));opacity:' + e1.toFixed(3) + '">' + esc(p.prefix) + val + esc(p.suffix) + '</div>' +
          '<div class="gf-h2" style="opacity:' + e2.toFixed(3) + '">' + esc(p.label) + '</div>' +
          '<div class="gf-sub" style="opacity:' + e3.toFixed(3) + '">' + esc(p.sublabel) + '</div></div>';
      }
      case 'chapter-title-wipe': {
        return '<div style="display:flex;flex-direction:column;align-items:center;gap:calc(22 * var(--u));text-align:center">' +
          '<div class="gf-pill" style="opacity:' + e1.toFixed(3) + '">' + esc(p.chapter) + '</div>' +
          '<div class="gf-h1 gf-grad-text" style="opacity:' + e1.toFixed(3) + ';transform:scale(' + (0.9 + 0.1 * e1).toFixed(3) + ')">' + esc(p.title) + '</div>' +
          '<div style="width:' + (e2 * 360).toFixed(0) + 'px;height:6px;border-radius:99px;background:linear-gradient(90deg,var(--primary),var(--accent))"></div>' +
          '<div class="gf-sub" style="opacity:' + e2.toFixed(3) + '">' + esc(p.subtitle) + '</div></div>';
      }
      case 'lower-third-overlay': {
        return '<div style="position:absolute;left:calc(72 * var(--u));bottom:calc(120 * var(--u));opacity:' + e1.toFixed(3) + ';transform:translateX(' + ((1-e1)*-60).toFixed(1) + 'px)">' +
          '<div class="gf-pill" style="margin-bottom:calc(16 * var(--u))"><span class="gf-dot"></span>' + esc(p.badge) + '</div>' +
          '<div class="gf-glass" style="padding:calc(30 * var(--u)) calc(42 * var(--u));border-left:calc(8 * var(--u)) solid var(--primary)">' +
            '<div class="gf-h2" style="font-size:calc(48 * var(--u))">' + esc(p.name) + '</div>' +
            '<div style="font-family:var(--font-mono);font-size:calc(21 * var(--u));color:var(--primary);margin-top:calc(8 * var(--u))">' + esc(p.role) + '</div>' +
            '<div style="font-size:calc(22 * var(--u));color:var(--muted);margin-top:calc(10 * var(--u))">' + esc(p.topic) + '</div>' +
          '</div></div>';
      }
      ${EXTRA_BLOCKS_CASES_JS}
      default: {
        // cta-endcard-lockup
        return '<div style="display:flex;flex-direction:column;align-items:center;gap:calc(28 * var(--u));text-align:center">' +
          '<div class="gf-pill" style="opacity:' + e1.toFixed(3) + '"><span class="gf-dot"></span>' + esc(p.brand) + '</div>' +
          '<div class="gf-h1 gf-grad-text" style="opacity:' + e1.toFixed(3) + ';transform:scale(' + (0.9 + 0.1 * e1).toFixed(3) + ')">' + esc(p.headline) + '</div>' +
          '<div class="gf-glass" style="padding:calc(22 * var(--u)) calc(42 * var(--u));font-family:var(--font-mono);font-size:calc(26 * var(--u));color:var(--primary);opacity:' + e2.toFixed(3) + ';border-color:color-mix(in srgb,var(--primary) 55%,transparent)">' + esc(p.cta) + '</div>' +
          '<div style="font-family:var(--font-mono);font-size:calc(18 * var(--u));letter-spacing:0.18em;color:var(--muted);opacity:' + e3.toFixed(3) + '">' + esc(p.footer) + '</div></div>';
      }
    }
  }

  function renderCaptions(time) {
    if (!DATA.captionsEnabled || !DATA.captions.length) { captionsLayer.innerHTML = ''; return; }
    let match = null;
    for (let i = 0; i < DATA.captions.length; i++) {
      const c = DATA.captions[i];
      if (time >= c.start && time <= c.end) { match = c; break; }
    }
    if (!match) { captionsLayer.innerHTML = ''; return; }
    const words = match.words || [];
    let activeIdx = words.length - 1;
    for (let i = 0; i < words.length; i++) { if (time <= words[i].end) { activeIdx = i; break; } }
    const style = DATA.captionStyle || 'glass-pill';
    const wrapClass = style === 'glass-pill' ? 'gf-cap-wrap gf-cap-glass' : 'gf-cap-wrap';
    captionsLayer.innerHTML = '<div class="' + wrapClass + '">' + words.map((w, idx) => {
      const cls = ['gf-cap-word', 'style-' + style];
      if (idx < activeIdx) cls.push('spoken');
      if (idx === activeIdx) cls.push('spoken', 'active');
      return '<span class="' + cls.join(' ') + '">' + esc(w.word) + '</span>';
    }).join('') + '</div>';
  }

  ${CANVAS3D_HELPER_JS}

  function renderOverlays(time) {
    const ovs = DATA.overlays || [];
    if (!ovs.length) { overlayLayer.innerHTML = ''; return; }
    const active = ovs.filter(o => time >= o.start && time <= o.start + o.duration);
    if (!active.length) { overlayLayer.innerHTML = ''; return; }
    overlayLayer.innerHTML = active.map(o => {
      const lt = Math.max(0, time - o.start);
      const fade = outCubic(clamp(lt / 0.25, 0, 1)) * outCubic(clamp((o.start + o.duration - time) / 0.25, 0, 1));
      const op = (o.opacity * fade).toFixed(3);
      const posMap = {
        'pip-br': 'right:calc(40 * var(--u));bottom:calc(44 * var(--u));width:26%;aspect-ratio:16/10;',
        'pip-tr': 'right:calc(40 * var(--u));top:calc(40 * var(--u));width:26%;aspect-ratio:16/10;',
        'pip-bl': 'left:calc(40 * var(--u));bottom:calc(44 * var(--u));width:26%;aspect-ratio:16/10;',
        'pip-tl': 'left:calc(40 * var(--u));top:calc(40 * var(--u));width:26%;aspect-ratio:16/10;',
        'full-blend': 'inset:0;width:100%;height:100%;mix-blend-mode:screen;',
      };
      const boxCss = posMap[o.position] || posMap['pip-br'];
      if (o.type === 'badge') {
        return '<div class="gf-pill" style="position:absolute;' + boxCss + 'width:auto;aspect-ratio:auto;opacity:' + op + '"><span class="gf-dot"></span>' + esc(o.label) + '</div>';
      }
      if (o.type === 'video') {
        return '<div style="position:absolute;' + boxCss + 'border-radius:calc(20 * var(--u));overflow:hidden;border:2px solid var(--primary);box-shadow:0 20px 60px rgba(0,0,0,0.65);opacity:' + op + ';transform:scale(' + o.scale + ')"><video class="gf-ov-video" data-lt="' + lt.toFixed(4) + '" src="' + esc(resolveMedia(o.url)) + '" muted playsinline preload="auto" style="width:100%;height:100%;object-fit:cover"></video></div>';
      }
      return '<div style="position:absolute;' + boxCss + 'border-radius:calc(20 * var(--u));overflow:hidden;border:2px solid var(--primary);box-shadow:0 20px 60px rgba(0,0,0,0.65);opacity:' + op + ';transform:scale(' + o.scale + ')"><img src="' + esc(resolveMedia(o.url)) + '" alt="' + esc(o.label) + '" style="width:100%;height:100%;object-fit:cover"/></div>';
    }).join('');
    overlayLayer.querySelectorAll('video.gf-ov-video').forEach(v => {
      const target = Number(v.dataset.lt) || 0;
      if (Number.isFinite(v.duration) && v.duration > 0) v.currentTime = target % v.duration;
    });
  }

  const customScriptCache = new Map();
  let lastClipId = null;
  function seek(rawTime) {
    const t = clamp(Number(rawTime) || 0, 0, DATA.totalDuration);
    progressBar.style.width = ((t / DATA.totalDuration) * 100).toFixed(3) + '%';

    let clip = DATA.clips[DATA.clips.length - 1];
    for (let i = 0; i < DATA.clips.length; i++) {
      if (t >= DATA.clips[i].start && t < DATA.clips[i].end) { clip = DATA.clips[i]; break; }
    }
    if (!clip) return;
    const lt = Math.max(0, t - clip.start);
    const u = clamp(lt / Math.max(0.001, clip.duration), 0, 1);

    // Specular sheen sweep across glass cards + global virtual camera drift rig
    const sheenPct = (-130 + ((lt * 0.55) % 1) * 260).toFixed(1) + '%';
    stage.style.setProperty('--sheen-x', sheenPct);
    const camScale = (1 + u * 0.028).toFixed(4);
    const camY = (Math.sin(lt * 1.15) * -3.5).toFixed(1);

    let tStyle = 'transform:scale(' + camScale + ') translateY(' + camY + 'px);';
    const tr = clamp(lt / 0.36, 0, 1);
    const te = outExpo(tr);
    const sp = spring(lt, 260, 20);
    if (clip.transition === 'fade') {
      tStyle = 'opacity:' + te.toFixed(3) + ';transform:scale(' + camScale + ') translateY(' + camY + 'px);';
    } else if (clip.transition === 'slide') {
      tStyle = 'transform:translateX(' + ((1 - sp) * 140).toFixed(1) + 'px) scale(' + camScale + ');opacity:' + clamp(te * 1.4, 0, 1).toFixed(3) + ';';
    } else if (clip.transition === 'whip-pan') {
      const blur = ((1 - te) * 18).toFixed(1);
      tStyle = 'transform:translateX(' + ((1 - sp) * 460).toFixed(1) + 'px) skewX(' + ((1 - te) * -10).toFixed(2) + 'deg) scale(' + camScale + ');filter:blur(' + blur + 'px);opacity:' + clamp(tr * 3, 0, 1).toFixed(3) + ';';
    } else if (clip.transition === 'blur-zoom') {
      const blur = ((1 - te) * 20).toFixed(1);
      tStyle = 'transform:scale(' + (1.24 - 0.24 * sp + u * 0.028).toFixed(4) + ');filter:blur(' + blur + 'px);opacity:' + clamp(te * 1.5, 0, 1).toFixed(3) + ';';
    } else if (clip.transition === 'iris-wipe') {
      tStyle = 'clip-path:circle(' + (te * 145).toFixed(1) + '% at 50% 50%);transform:scale(' + (1.06 - 0.06 * te + u * 0.028).toFixed(4) + ');';
    } else if (clip.transition === '3d-flip') {
      tStyle = 'transform:perspective(1800px) rotateY(' + ((1 - sp) * -78).toFixed(2) + 'deg) scale(' + (0.9 + 0.1 * clamp(sp,0,1.03)).toFixed(4) + ');opacity:' + clamp(tr * 2.5, 0, 1).toFixed(3) + ';';
    } else if (clip.transition === 'glitch-cut') {
      const g = lt < 0.22 ? Math.sin(lt * 95) * (1 - lt / 0.22) : 0;
      tStyle = 'transform:translateX(' + (g * 26).toFixed(1) + 'px) scale(' + camScale + ');filter:contrast(' + (1 + Math.abs(g) * 0.45).toFixed(2) + ') saturate(' + (1 + Math.abs(g) * 0.8).toFixed(2) + ');';
    } else if (clip.transition === 'zoom') {
      tStyle = 'transform:scale(' + (1.14 - 0.14 * sp + u * 0.028).toFixed(4) + ');opacity:' + te.toFixed(3) + ';';
    }

    // Anamorphic light-leak sweep + micro-flash on shot cuts
    if (clip.start > 0 && lt < 0.28) {
      const pCut = lt / 0.28;
      flashOverlay.style.opacity = ((1 - clamp(lt / 0.12, 0, 1)) * 0.26).toFixed(3);
      flareOverlay.style.opacity = (Math.sin(pCut * Math.PI) * 0.55).toFixed(3);
      flareOverlay.style.transform = 'translateX(' + ((pCut - 0.5) * 90).toFixed(1) + '%)';
    } else {
      flashOverlay.style.opacity = '0';
      flareOverlay.style.opacity = '0';
    }

    if (lastClipId !== clip.id) {
      webglCache.clear();
      lastClipId = clip.id;
    }
    const existingCanvas = sceneLayer.querySelector('canvas.gf-webgl');
    const existingVideos = new Map();
    sceneLayer.querySelectorAll('video.gf-video').forEach(v => {
      if (v.dataset && v.dataset.src) existingVideos.set(v.dataset.src, v);
    });
    const html = '<div class="gf-scene" style="' + tStyle + '"><div class="gf-fit-box">' + renderBlockHtml(clip, lt, u) + '</div></div>';
    const isShaderBlock = ['webgl-aurora-hero', 'webgl-3d-holo-stage', 'webgl-cyber-grid', 'webgl-liquid-chrome'].includes(clip.blockId);
    sceneLayer.innerHTML = html;
    const sceneEl = sceneLayer.querySelector('.gf-scene');
    const fitBox = sceneLayer.querySelector('.gf-fit-box');

    // Preserve active <video class="gf-video"> elements across frames of the same clip to avoid re-decoding 60x/sec
    sceneLayer.querySelectorAll('video.gf-video').forEach(freshVid => {
      const srcKey = freshVid.dataset && freshVid.dataset.src;
      const targetT = Number(freshVid.dataset && freshVid.dataset.targetTime) || 0;
      const prev = srcKey && existingVideos.get(srcKey);
      let activeVid = freshVid;
      if (prev && freshVid.parentNode) {
        prev.dataset.targetTime = String(targetT);
        prev.style.cssText = freshVid.style.cssText;
        freshVid.parentNode.replaceChild(prev, freshVid);
        activeVid = prev;
      }
      try {
        activeVid.pause();
        const dur = Number.isFinite(activeVid.duration) && activeVid.duration > 0 ? activeVid.duration : null;
        const clamped = dur ? Math.min(Math.max(0, targetT), Math.max(0, dur - 0.001)) : Math.max(0, targetT);
        if (Math.abs((activeVid.currentTime || 0) - clamped) > 0.0005) activeVid.currentTime = clamped;
      } catch {}
    });

    // Execute bespoke custom-html-scene deterministic per-frame script (raw HTML/SVG/GSAP composer)
    if (clip.blockId === 'custom-html-scene' && clip.props && clip.props.script) {
      const customRoot = sceneLayer.querySelector('.gf-custom-root');
      if (customRoot) {
        try {
          const cacheKey = clip.id + '::' + clip.props.script;
          let fn = customScriptCache.get(cacheKey);
          if (!fn) {
            fn = new Function('root', 't', 'progress', 'duration', 'h', String(clip.props.script));
            customScriptCache.set(cacheKey, fn);
          }
          fn(customRoot, lt, u, clip.duration, {
            spring, outExpo, outBack, clamp,
            gsap: typeof window !== 'undefined' ? window.gsap : null,
            width: DATA.width, height: DATA.height, u,
          });
        } catch (err) {
          if (typeof console !== 'undefined' && console.warn) console.warn('[custom-html-scene]', err && err.message);
        }
      }
    }

    // Hoist full-bleed WebGL & 3D canvases out of .gf-fit-box so background shaders stay 100% edge-to-edge
    // while foreground typography & UI inside .gf-fit-box still auto-fit safely on any messy copy.
    if (sceneEl && fitBox) {
      const freshWebgl = fitBox.querySelector('canvas.gf-webgl');
      if (freshWebgl) {
        if (existingCanvas && isShaderBlock) {
          freshWebgl.remove();
          sceneEl.insertBefore(existingCanvas, fitBox);
          renderWebglShader(existingCanvas, existingCanvas.dataset.shader, lt);
        } else {
          sceneEl.insertBefore(freshWebgl, fitBox);
          renderWebglShader(freshWebgl, freshWebgl.dataset.shader, lt);
        }
      }
      const cv3d = fitBox.querySelector('canvas.gf-canvas3d');
      if (cv3d) {
        sceneEl.insertBefore(cv3d, fitBox);
        renderCanvas3D(cv3d, lt);
      }

      // Deterministic safe-frame auto-fit guard across ALL blocks (skipped only if custom-html-scene sets fullBleed: true)
      const skipAutoFit = clip.blockId === 'custom-html-scene' && Boolean(clip.props && clip.props.fullBleed);
      if (!skipAutoFit) {
        const safeW = DATA.width * (DATA.isVertical ? 0.88 : 0.90);
        const safeH = DATA.height * (DATA.captionsEnabled ? 0.78 : 0.86);
        const bw = Math.max(fitBox.offsetWidth, fitBox.scrollWidth);
        const bh = Math.max(fitBox.offsetHeight, fitBox.scrollHeight);
        if (bw > safeW || bh > safeH) {
          const fitScale = Math.max(0.28, Math.min(safeW / Math.max(1, bw), safeH / Math.max(1, bh)));
          fitBox.style.transform = 'scale(' + fitScale.toFixed(4) + ')';
        }
      }
    }

    // Sync any registered external GSAP timelines or Lottie vector players deterministically
    for (let i = 0; i < gsapTimelines.length; i++) {
      try { gsapTimelines[i].pause(); gsapTimelines[i].time(t, false); } catch {}
    }
    for (let i = 0; i < lottieAnims.length; i++) {
      try { lottieAnims[i].goToAndStop(t * DATA.fps, true); } catch {}
    }

    renderOverlays(t);
    renderCaptions(t);
  }

  function waitForVideoFrame(video, targetTime) {
    return new Promise(resolve => {
      if (!video) { resolve(); return; }
      let settled = false;
      const done = () => { if (!settled) { settled = true; resolve(); } };
      const timer = setTimeout(done, 1500);
      const finish = () => {
        clearTimeout(timer);
        if (typeof requestAnimationFrame === 'function') {
          requestAnimationFrame(() => requestAnimationFrame(done));
        } else {
          done();
        }
      };
      const doSeek = () => {
        const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : null;
        const clamped = dur ? Math.min(Math.max(0, targetTime), Math.max(0, dur - 0.001)) : Math.max(0, targetTime);
        if (video.readyState >= 2 && Math.abs((video.currentTime || 0) - clamped) < 0.002 && !video.seeking) {
          finish();
          return;
        }
        const onSeeked = () => { video.removeEventListener('seeked', onSeeked); finish(); };
        video.addEventListener('seeked', onSeeked, { once: true });
        try { video.currentTime = clamped; } catch { finish(); }
      };
      if (video.readyState >= 2) doSeek();
      else {
        video.addEventListener('loadeddata', doSeek, { once: true });
        video.addEventListener('error', finish, { once: true });
        try { video.load(); } catch { finish(); }
      }
    });
  }

  async function seekAsync(rawTime) {
    seek(rawTime);
    const videos = Array.from(stage.querySelectorAll('video.gf-video, video.gf-ov-video'));
    if (videos.length === 0) return true;
    await Promise.all(videos.map(v => {
      const target = Number(v.dataset.targetTime ?? v.dataset.lt) || 0;
      return waitForVideoFrame(v, target);
    }));
    return true;
  }

  async function ready() {
    if (document.fonts && document.fonts.ready) { try { await document.fonts.ready; } catch {} }
    const imgs = Array.from(document.images || []);
    await Promise.all(imgs.map(img => img.complete ? Promise.resolve() : new Promise(r => { img.onload = r; img.onerror = r; })));
    return true;
  }

  // Expose unified deterministic seek contracts (Godly v3.3 + Video Decode Barrier + GSAP/Lottie + HyperFrames-compatible)
  window.__godly = {
    seek, seekAsync, ready, data: DATA, version: '3.3.0',
    registerGsap: tl => { if (tl) gsapTimelines.push(tl); },
    registerLottie: anim => { if (anim) lottieAnims.push(anim); },
  };
  window.godlySeek = seek;
  window.godlySeekAsync = seekAsync;
  window.frame = function (t) { seek(t); };

  // Live Studio postMessage listener
  window.addEventListener('message', function (ev) {
    if (ev && ev.data && ev.data.type === 'seek') seek(ev.data.time);
  });

  // Render initial frame deterministically at t = 0
  seek(0);
})();
</script>
</body>
</html>`;
}
