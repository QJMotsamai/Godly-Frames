/**
 * Godly Frames v3 — Open-Source HTML/CSS/SVG/WebGL Motion Block Catalog & Commercial Presets.
 *
 * 20 production-grade, seek-deterministic motion blocks using real browser typography,
 * CSS Grid/Flexbox, SVG data visualization, real image/video slots, WebGL GLSL shaders,
 * and Godly Frames path-traced 3D asset slots — zero cloud credits, zero vendor lock-in.
 */

import { EXTRA_BLOCKS } from './extraBlocks.js';

export const BLOCK_CATEGORIES = [
  { id: 'hero', label: 'Hero & Intros' },
  { id: 'typography', label: 'Kinetic Type' },
  { id: 'ui', label: 'Product & UI' },
  { id: 'data', label: 'Charts & KPIs' },
  { id: '3d-webgl', label: '3D & WebGL Shaders' },
  { id: 'media', label: 'Media & Hybrid 3D' },
  { id: 'social', label: 'Social & Creator' },
  { id: 'outro', label: 'CTAs & Outros' },
];

export const BLOCK_CATALOG = [
  {
    id: 'webgl-aurora-hero',
    name: 'WebGL Shader Aurora Hero',
    category: 'hero',
    defaultDuration: 3.5,
    description: 'Real GPU GLSL fluid aurora shader backdrop with staggered split-word headline, pill badge, and floating CTA.',
    defaultProps: {
      eyebrow: 'INTRODUCING GODLY FRAMES 3.0',
      headline: 'SHIP 1080P60 VIDEO FROM CODE',
      subtitle: 'Real HTML, CSS, WebGL shaders, word-level captions, and native 3D — rendered deterministically.',
      badge: 'OPEN SOURCE · APACHE 2.0',
      shaderSpeed: 1.0,
    },
  },
  {
    id: 'kinetic-split-headline',
    name: 'Kinetic Split-Word Manifesto',
    category: 'typography',
    defaultDuration: 3.0,
    description: 'High-impact agency-grade staggered typography slamming in with masked line reveals and accent highlight.',
    defaultProps: {
      kicker: 'ZERO CLOUD CREDITS',
      line1: 'DESIGN IN HTML.',
      line2: 'ANIMATE AT 60 FPS.',
      line3: 'OWN THE STACK.',
      highlightWord: '60 FPS.',
    },
  },
  {
    id: 'browser-product-mockup',
    name: 'macOS Browser Product Stage',
    category: 'ui',
    defaultDuration: 4.0,
    description: '3D perspective-tilted glass browser window with live animated product UI, cursor highlight, and floating callout cards.',
    defaultProps: {
      url: 'app.godlyframes.dev/studio',
      title: 'LIVE TIMELINE STUDIO',
      metric1Label: 'RESOLUTION',
      metric1Value: '1920×1080 · 60 FPS',
      metric2Label: 'ENCODER',
      metric2Value: 'H.264 + AAC · CRF 18',
      metric3Label: 'DETERMINISM',
      metric3Value: 'SHA-256 VERIFIED',
      callout: 'Scrub any frame with zero drift',
    },
  },
  {
    id: 'terminal-code-typing',
    name: 'Developer CLI & Code Reveal',
    category: 'ui',
    defaultDuration: 3.8,
    description: 'Deterministic character-by-character CLI typing simulation with syntax-highlighted output and live status badges.',
    defaultProps: {
      windowTitle: 'zsh — godly-frames',
      command: 'npx godly studio --fps 60 --resolution 1080p',
      line1: '✓ Loaded 20 open-source HTML/CSS/WebGL motion blocks',
      line2: '✓ Synced SRT word-level karaoke captions (14 cues)',
      line3: '✓ Studio live at http://localhost:3333 — 1080p60 ready',
      badge: 'MCP + HTTP + CLI',
    },
  },
  {
    id: 'revenue-chart-growth',
    name: 'Animated Revenue & Growth Chart',
    category: 'data',
    defaultDuration: 3.5,
    description: 'Smooth SVG bezier area chart with animated stroke draw-in, glowing live data points, and rolling KPI counters.',
    defaultProps: {
      eyebrow: 'REAL-TIME ANALYTICS',
      title: '10X FASTER PRODUCTION',
      kpiValue: '$148,920',
      kpiDelta: '+284% YoY',
      points: '18,28,35,48,62,74,94',
      labels: 'Q1,Q2,Q3,Q4,Q1,Q2,NOW',
    },
  },
  {
    id: 'benchmark-bar-race',
    name: 'Benchmark Comparison Bars',
    category: 'data',
    defaultDuration: 3.4,
    description: 'Animated horizontal comparison bars with gradient fills, rolling numbers, and winner badge.',
    defaultProps: {
      eyebrow: 'ENGINE BENCHMARK',
      title: 'LOCAL-FIRST PERFORMANCE',
      row1Label: 'GODLY FRAMES V3 (HTML + WEBGL + 3D)',
      row1Val: '1080P60 · FREE',
      row1Pct: 98,
      row2Label: 'CHROME + FFMPEG PIPELINE',
      row2Val: 'CRF 18 · AAC',
      row2Pct: 92,
      row3Label: 'ZERO-DEP CPU FALLBACK',
      row3Val: 'BUILT-IN',
      row3Pct: 86,
    },
  },
  {
    id: 'bento-feature-grid',
    name: 'Apple-Style Bento Feature Grid',
    category: 'ui',
    defaultDuration: 3.8,
    description: 'Staggered 4-card glassmorphic bento grid with glowing icon tiles, crisp micro-copy, and ambient light sweep.',
    defaultProps: {
      eyebrow: 'EVERYTHING INCLUDED',
      title: 'ONE ENGINE. ZERO LIMITS.',
      card1Title: '1080P60 & 4K30',
      card1Desc: 'GPU-accelerated Chromium + FFmpeg x264/AAC export.',
      card2Title: 'LOCAL NLE STUDIO',
      card2Desc: 'Timeline scrubber, live props, hot reload — free forever.',
      card3Title: 'WORD CAPTIONS',
      card3Desc: 'SRT, VTT & Whisper JSON karaoke subtitles built in.',
      card4Title: 'AGENT MCP + 3D',
      card4Desc: 'RFC 6902 live patches, SHA-256 proofs & ray-traced 3D.',
    },
  },
  {
    id: 'webgl-3d-holo-stage',
    name: 'WebGL 3D Holographic Orb Stage',
    category: '3d-webgl',
    defaultDuration: 3.6,
    description: 'Real-time GPU WebGL raymarched/procedural holographic 3D sphere shader paired with editorial side typography.',
    defaultProps: {
      eyebrow: 'GPU SHADER ENGINE',
      headline: 'REAL-TIME 3D AT 60 FPS',
      subtitle: 'Procedural GLSL shaders and Three.js canvases locked to the exact video frame clock.',
      stat1: '60 FPS',
      stat2: '4K READY',
    },
  },
  {
    id: 'hybrid-pathtraced-3d',
    name: 'Hybrid Path-Traced 3D + UI Stage',
    category: 'media',
    defaultDuration: 3.8,
    description: 'Composites a real Godly Frames CPU path-traced 3D animation seamlessly inside a 1080p60 glassmorphic motion UI.',
    defaultProps: {
      eyebrow: 'HYBRID 3D + HTML PIPELINE',
      headline: 'RAY-TRACED 3D MEETS WEB UI',
      subtitle: 'Bake photorealistic glass & gold 3D loops with Godly PathTracer and layer crisp web typography on top.',
      mediaUrl: '/assets/godly-frames-hero.webp',
      caption: 'Rendered on CPU · Composited at 1080p60',
    },
  },
  {
    id: 'split-screen-compare',
    name: 'Split-Screen Before / After',
    category: 'ui',
    defaultDuration: 3.4,
    description: 'Animated sliding divider comparing old slow workflows against Godly Frames v3.',
    defaultProps: {
      leftBadge: 'OLD WORKFLOW',
      leftTitle: 'LOCKED IN PAID CLOUD CREDITS',
      leftBullets: 'Monthly seat fees · Closed cloud Studio · No native 3D path tracer',
      rightBadge: 'GODLY FRAMES V3',
      rightTitle: 'LOCAL-FIRST OPEN STUDIO',
      rightBullets: 'Free local NLE Studio · 1080p60 HTML + WebGL + 3D · MCP & SHA-256 proofs',
    },
  },
  {
    id: 'social-hook-vertical',
    name: 'Viral 9:16 Social Hook',
    category: 'social',
    defaultDuration: 2.8,
    description: 'Punchy high-retention opener built for TikTok, Instagram Reels, and YouTube Shorts with giant kinetic hook.',
    defaultProps: {
      badge: 'STOP PAYING FOR VIDEO CREDITS',
      hookLine1: 'THIS ENTIRE VIDEO',
      hookLine2: 'WAS CODED IN 10 SECONDS',
      subtext: '100% open source · local studio · 1080p60',
    },
  },
  {
    id: 'podcast-audiogram',
    name: 'Podcast & Creator Audiogram',
    category: 'social',
    defaultDuration: 4.0,
    description: 'Reactive multi-bar stereo audio visualizer, speaker badge, episode title, and spotlight quote.',
    defaultProps: {
      showName: 'CREATOR BUILD LOG · EP. 12',
      speaker: 'QOPHE JUNIOR MOTSAMAI',
      role: 'CREATOR OF GODLY FRAMES',
      quote: 'Great video tools should belong to builders — fast, open, deterministic, and running right on your machine.',
    },
  },
  {
    id: 'logo-trust-marquee',
    name: 'Animated Stack & Partner Marquee',
    category: 'social',
    defaultDuration: 3.0,
    description: 'Seamless dual-row infinite marquee showcasing integrations, technologies, or client brands.',
    defaultProps: {
      eyebrow: 'WORKS WITH YOUR ENTIRE STACK',
      title: 'BUILT FOR MODERN TEAMS & AI AGENTS',
      row1: 'HTML5 · CSS GRID · WEBGL2 · THREE.JS · GSAP · FFMPEG · CHROMIUM · NODE.JS',
      row2: 'CLAUDE CODE · CURSOR · CODEX · MCP SERVER · REST API · SRT CAPTIONS · PATH TRACER',
    },
  },
  {
    id: 'testimonial-spotlight',
    name: 'Editorial Testimonial Card',
    category: 'social',
    defaultDuration: 3.4,
    description: 'Large quotation reveal inside a frosted glass spotlight card with star accents and author lockup.',
    defaultProps: {
      quote: 'We replaced a brittle cloud rendering bill with Godly Frames Studio — 1080p60 launches, real fonts, and CI-verified determinism.',
      author: 'ALEX RIVERA',
      title: 'HEAD OF MOTION · STUDIO NOVA',
      metric: '4.2X FASTER TURNAROUND',
    },
  },
  {
    id: 'pricing-tier-reveal',
    name: 'Pricing & Tier Spotlight',
    category: 'ui',
    defaultDuration: 3.6,
    description: '3-column SaaS pricing cards animating in with glowing highlighted plan badge.',
    defaultProps: {
      eyebrow: 'TRANSPARENT PRICING',
      title: 'ZERO CREDITS. ZERO WATERMARKS.',
      tier1Name: 'LOCAL CLI',
      tier1Price: '$0',
      tier1Desc: 'Unlimited 1080p60 & 4K renders on your CPU/GPU',
      tier2Name: 'GODLY STUDIO',
      tier2Price: '$0',
      tier2Desc: 'Full visual timeline, 20+ blocks, captions & live hot reload',
      tier3Name: 'AGENT MCP + API',
      tier3Price: '$0',
      tier3Desc: 'Self-hosted MCP stdio + HTTP render server, Apache 2.0',
    },
  },
  {
    id: 'media-showcase-frame',
    name: 'Media / Image / Video Frame',
    category: 'media',
    defaultDuration: 3.5,
    description: 'Ken Burns zoom-and-pan showcase for any real PNG/JPG/WebP/SVG asset or video clip with lower-third caption.',
    defaultProps: {
      mediaUrl: '/assets/godly-frames-showcase-luxury.webp',
      title: 'PHOTOREALISTIC 3D PRODUCT STUDIO',
      subtitle: 'Drop in any image, video, or path-traced 3D render with smooth camera motion.',
      tag: '4K MEDIA LAYER',
    },
  },
  {
    id: 'big-stat-counter',
    name: 'Giant Hero KPI Counter',
    category: 'data',
    defaultDuration: 2.8,
    description: 'Full-frame animated numeric counter with radial spotlight glow and punchy subtitle.',
    defaultProps: {
      prefix: '',
      targetNumber: 60,
      suffix: ' FPS',
      label: 'FRAME-EXACT 1080P & 4K DELIVERY',
      sublabel: 'Zero dropped frames · Bit-exact seek contract · Native audio sync',
    },
  },
  {
    id: 'chapter-title-wipe',
    name: 'Cinematic Chapter Divider',
    category: 'typography',
    defaultDuration: 2.2,
    description: 'Bold numbered chapter title card with diagonal graphic wipe and accent bar.',
    defaultProps: {
      chapter: 'CHAPTER 01',
      title: 'THE NEW STANDARD',
      subtitle: 'HTML + WebGL + Ray-Traced 3D in one deterministic timeline',
    },
  },
  {
    id: 'lower-third-overlay',
    name: 'Broadcast Lower-Third Scene',
    category: 'typography',
    defaultDuration: 3.0,
    description: 'Clean studio backdrop with animated broadcast nameplate, live status pill, and topic ticker.',
    defaultProps: {
      badge: 'LIVE DEMO',
      name: 'GODLY FRAMES STUDIO',
      role: 'OPEN-SOURCE LOCAL VIDEO ENGINE',
      topic: 'Real Fonts · WebGL Shaders · Karaoke Captions · FFmpeg x264',
    },
  },
  {
    id: 'cta-endcard-lockup',
    name: 'Brand CTA End-Card',
    category: 'outro',
    defaultDuration: 3.2,
    description: 'Clean commercial brand lockup with glowing CTA pill, install command, and GitHub URL.',
    defaultProps: {
      brand: 'GODLY FRAMES',
      headline: 'BUILD YOUR NEXT FILM IN CODE',
      cta: 'git clone github.com/QJMotsamai/GODLY-FRAMES',
      footer: 'APACHE 2.0 · LOCAL STUDIO · 1080P60 · ZERO CLOUD CREDITS',
    },
  },
  ...EXTRA_BLOCKS,
];

export const BLOCK_MAP = Object.fromEntries(BLOCK_CATALOG.map(b => [b.id, b]));

export const THEME_PRESETS = {
  obsidian: {
    id: 'obsidian', name: 'Obsidian Cyan',
    bg: '#050814', surface: '#0e1629', text: '#f8fafc', muted: '#94a3b8',
    primary: '#38e8ff', accent: '#8b5cf6', warm: '#fbbf24',
    fontDisplay: '"Space Grotesk", "Inter", system-ui, -apple-system, sans-serif',
    fontBody: '"Inter", system-ui, -apple-system, sans-serif',
    fontMono: '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace',
  },
  editorial: {
    id: 'editorial', name: 'Editorial Gold',
    bg: '#09090b', surface: '#18181b', text: '#fafafa', muted: '#a1a1aa',
    primary: '#fbbf24', accent: '#f43f5e', warm: '#38bdf8',
    fontDisplay: '"Plus Jakarta Sans", "Inter", system-ui, sans-serif',
    fontBody: '"Inter", system-ui, sans-serif',
    fontMono: '"JetBrains Mono", ui-monospace, monospace',
  },
  emerald: {
    id: 'emerald', name: 'Neon Emerald',
    bg: '#03110d', surface: '#0a221c', text: '#ecfdf5', muted: '#6ee7b7',
    primary: '#10b981', accent: '#38bdf8', warm: '#f59e0b',
    fontDisplay: '"Space Grotesk", system-ui, sans-serif',
    fontBody: '"Inter", system-ui, sans-serif',
    fontMono: '"JetBrains Mono", ui-monospace, monospace',
  },
  crimson: {
    id: 'crimson', name: 'Creator Pulse', surfaceStyle: 'glass',
    bg: '#0c0512', surface: '#1d0d2b', text: '#fdf4ff', muted: '#d8b4fe',
    primary: '#f43f5e', accent: '#a855f7', warm: '#38e8ff',
    fontDisplay: '"Space Grotesk", system-ui, sans-serif',
    fontBody: '"Inter", system-ui, sans-serif',
    fontMono: '"JetBrains Mono", ui-monospace, monospace',
  },
  'editorial-paper': {
    id: 'editorial-paper', name: 'Swiss Editorial Paper (Light)', surfaceStyle: 'editorial',
    bg: '#f6f3eb', surface: '#ffffff', text: '#111111', muted: '#52525b',
    primary: '#d9381e', accent: '#111111', warm: '#b45309',
    fontDisplay: '"Playfair Display", "Inter", Georgia, serif',
    fontBody: '"Inter", system-ui, sans-serif',
    fontMono: '"JetBrains Mono", ui-monospace, monospace',
  },
  'brutalist-signal': {
    id: 'brutalist-signal', name: 'Brutalist Signal (Stark)', surfaceStyle: 'brutalist',
    bg: '#0a0a0a', surface: '#141414', text: '#ffffff', muted: '#a3a3a3',
    primary: '#d9ff00', accent: '#ffffff', warm: '#ff4d00',
    fontDisplay: '"Syne", "Space Grotesk", system-ui, sans-serif',
    fontBody: '"Inter", system-ui, sans-serif',
    fontMono: '"JetBrains Mono", ui-monospace, monospace',
  },
};

export const SAMPLE_SRT = `1
00:00:00,200 --> 00:00:03,200
Meet Godly Frames three point oh — ship 1080p sixty video straight from code.

2
00:00:03,400 --> 00:00:06,400
Real typography, WebGL shaders, and a free local Studio with zero cloud credits.

3
00:00:06,600 --> 00:00:10,200
Drop in live dashboards, code demos, and photorealistic ray-traced 3D loops.

4
00:00:10,400 --> 00:00:13,600
Export universal H.264 MP4s with FFmpeg or run zero-dependency anywhere.
`;

export const COMPOSITION_PRESETS = {
  'saas-launch-1080p': {
    id: 'saas-launch-1080p',
    name: 'SaaS Product Launch (16:9 · 1080p60)',
    description: 'Full Stripe/Linear-grade commercial launch film with WebGL aurora hero, macOS Studio mockup, CLI demo, live growth chart, hybrid 3D stage & CTA.',
    width: 1920, height: 1080, fps: 60,
    theme: THEME_PRESETS.obsidian,
    soundtrack: 'launch',
    captionStyle: 'glass-pill',
    captionsEnabled: true,
    captionsSrt: SAMPLE_SRT,
    clips: [
      { id: 'c1', blockId: 'webgl-aurora-hero', duration: 3.4, transition: 'cut', props: { ...BLOCK_MAP['webgl-aurora-hero'].defaultProps } },
      { id: 'c2', blockId: 'browser-product-mockup', duration: 3.4, transition: 'whip-pan', props: { ...BLOCK_MAP['browser-product-mockup'].defaultProps } },
      { id: 'c3', blockId: 'hybrid-pathtraced-3d', duration: 3.6, transition: 'blur-zoom', props: { ...BLOCK_MAP['hybrid-pathtraced-3d'].defaultProps } },
      { id: 'c4', blockId: 'revenue-chart-growth', duration: 3.2, transition: '3d-flip', props: { ...BLOCK_MAP['revenue-chart-growth'].defaultProps } },
      { id: 'c5', blockId: 'cta-endcard-lockup', duration: 3.0, transition: 'iris-wipe', props: { ...BLOCK_MAP['cta-endcard-lockup'].defaultProps } },
    ],
  },
  'tiktok-viral-9x16': {
    id: 'tiktok-viral-9x16',
    name: 'Viral Reels / TikTok (9:16 · 1080×1920)',
    description: 'Vertical high-retention social clip with viral karaoke-pop word captions, kinetic hook, split comparison, and creator CTA.',
    width: 1080, height: 1920, fps: 60,
    theme: THEME_PRESETS.crimson,
    soundtrack: 'cyber',
    captionStyle: 'karaoke-pop',
    captionsEnabled: true,
    captionsSrt: `1
00:00:00,150 --> 00:00:02,700
Stop paying monthly cloud credits just to render programmatic video.

2
00:00:02,850 --> 00:00:05,800
Godly Frames gives you a full local Studio at sixty frames per second.

3
00:00:05,950 --> 00:00:09,000
Real web fonts, WebGL shaders, karaoke captions, and ray-traced 3D — totally free.
`,
    clips: [
      { id: 'v1', blockId: 'social-hook-vertical', duration: 2.8, transition: 'cut', props: { ...BLOCK_MAP['social-hook-vertical'].defaultProps } },
      { id: 'v2', blockId: 'bento-feature-grid', duration: 3.1, transition: 'whip-pan', props: { ...BLOCK_MAP['bento-feature-grid'].defaultProps } },
      { id: 'v3', blockId: 'cta-endcard-lockup', duration: 3.1, transition: 'glitch-cut', props: { ...BLOCK_MAP['cta-endcard-lockup'].defaultProps } },
    ],
  },
  'agency-showreel-1080p': {
    id: 'agency-showreel-1080p',
    name: 'Creative Agency Showreel (16:9 · 1080p60)',
    description: 'Swiss kinetic manifesto, WebGL holographic orb stage, bento grid, partner marquee, and editorial testimonial.',
    width: 1920, height: 1080, fps: 60,
    theme: THEME_PRESETS.editorial,
    soundtrack: 'agency',
    captionStyle: 'minimal-editorial',
    captionsEnabled: false,
    captionsSrt: '',
    clips: [
      { id: 'a1', blockId: 'kinetic-split-headline', duration: 3.0, transition: 'cut', props: { ...BLOCK_MAP['kinetic-split-headline'].defaultProps } },
      { id: 'a2', blockId: 'webgl-3d-holo-stage', duration: 3.4, transition: 'iris-wipe', props: { ...BLOCK_MAP['webgl-3d-holo-stage'].defaultProps } },
      { id: 'a3', blockId: 'bento-feature-grid', duration: 3.4, transition: 'whip-pan', props: { ...BLOCK_MAP['bento-feature-grid'].defaultProps } },
      { id: 'a4', blockId: 'testimonial-spotlight', duration: 3.2, transition: '3d-flip', props: { ...BLOCK_MAP['testimonial-spotlight'].defaultProps } },
      { id: 'a5', blockId: 'cta-endcard-lockup', duration: 2.8, transition: 'blur-zoom', props: { ...BLOCK_MAP['cta-endcard-lockup'].defaultProps } },
    ],
  },
  'product-demo-code': {
    id: 'product-demo-code',
    name: 'DevTool & AI Agent Launch (16:9 · 1080p60)',
    description: 'CLI typing demo, benchmark comparison bars, split-screen workflow proof, and zero-credit pricing reveal.',
    width: 1920, height: 1080, fps: 60,
    theme: THEME_PRESETS.emerald,
    soundtrack: 'cyber',
    captionStyle: 'glass-pill',
    captionsEnabled: true,
    captionsSrt: `1
00:00:00,200 --> 00:00:03,600
One command boots a full 1080p sixty video studio right on your machine.

2
00:00:03,800 --> 00:00:07,000
Let Claude Code, Cursor, or Codex drive scenes live over MCP and HTTP.
`,
    clips: [
      { id: 'd1', blockId: 'terminal-code-typing', duration: 3.8, transition: 'cut', props: { ...BLOCK_MAP['terminal-code-typing'].defaultProps } },
      { id: 'd2', blockId: 'benchmark-bar-race', duration: 3.4, transition: 'slide', props: { ...BLOCK_MAP['benchmark-bar-race'].defaultProps } },
      { id: 'd3', blockId: 'split-screen-compare', duration: 3.4, transition: 'fade', props: { ...BLOCK_MAP['split-screen-compare'].defaultProps } },
      { id: 'd4', blockId: 'pricing-tier-reveal', duration: 3.4, transition: 'zoom', props: { ...BLOCK_MAP['pricing-tier-reveal'].defaultProps } },
    ],
  },
  'podcast-clip-1x1': {
    id: 'podcast-clip-1x1',
    name: 'Podcast & Creator Clip (1:1 · 1080×1080)',
    description: 'Square audiogram with animated waveform equalizer, speaker card, and synced word-level captions.',
    width: 1080, height: 1080, fps: 30,
    theme: THEME_PRESETS.obsidian,
    soundtrack: 'playful',
    captionStyle: 'bold-creator',
    captionsEnabled: true,
    captionsSrt: `1
00:00:00,200 --> 00:00:03,800
Great video tools should belong to builders — fast, open, and deterministic.
`,
    clips: [
      { id: 'p1', blockId: 'podcast-audiogram', duration: 4.0, transition: 'cut', props: { ...BLOCK_MAP['podcast-audiogram'].defaultProps } },
      { id: 'p2', blockId: 'cta-endcard-lockup', duration: 2.8, transition: 'fade', props: { ...BLOCK_MAP['cta-endcard-lockup'].defaultProps } },
    ],
  },
  'hybrid-3d-brand': {
    id: 'hybrid-3d-brand',
    name: 'Hybrid Ray-Traced 3D + Web UI (16:9 · 1080p60)',
    description: 'The signature HyperFrames killer: photorealistic Godly Frames CPU path-traced 3D loops composited inside a 1080p60 HTML/CSS/WebGL commercial.',
    width: 1920, height: 1080, fps: 60,
    theme: THEME_PRESETS.editorial,
    soundtrack: 'launch',
    captionStyle: 'glass-pill',
    captionsEnabled: false,
    captionsSrt: '',
    clips: [
      { id: 'h1', blockId: 'hybrid-pathtraced-3d', duration: 3.6, transition: 'cut', props: { ...BLOCK_MAP['hybrid-pathtraced-3d'].defaultProps, mediaUrl: '/assets/godly-frames-hero.webp' } },
      { id: 'h2', blockId: 'media-showcase-frame', duration: 3.4, transition: 'zoom', props: { ...BLOCK_MAP['media-showcase-frame'].defaultProps, mediaUrl: '/assets/godly-frames-showcase-luxury.webp', title: 'REFRACTIVE CRYSTAL & 24K GOLD', subtitle: 'Monte Carlo Cauchy dispersion path-traced on CPU, framed in 1080p60 web UI.' } },
      { id: 'h3', blockId: 'big-stat-counter', duration: 2.8, transition: 'slide', props: { ...BLOCK_MAP['big-stat-counter'].defaultProps } },
      { id: 'h4', blockId: 'cta-endcard-lockup', duration: 3.0, transition: 'fade', props: { ...BLOCK_MAP['cta-endcard-lockup'].defaultProps } },
    ],
  },
};

export function listBlocks(category = null) {
  return category ? BLOCK_CATALOG.filter(b => b.category === category) : BLOCK_CATALOG;
}

export function listPresets() {
  return Object.values(COMPOSITION_PRESETS).map(({ id, name, description, width, height, fps, clips }) => ({
    id, name, description, width, height, fps,
    clipCount: clips.length,
    duration: Number(clips.reduce((acc, c) => acc + (c.duration || 3), 0).toFixed(2)),
  }));
}

export function createProjectFromPreset(presetId = 'saas-launch-1080p') {
  const preset = COMPOSITION_PRESETS[presetId] || COMPOSITION_PRESETS['saas-launch-1080p'];
  return structuredClone(preset);
}
