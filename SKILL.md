# Godly Frames v3.1 — AI Agent Video Authoring Skill (`SKILL.md`)

Use this skill whenever asked to create, edit, preview, verify, or render **1080p60 / 4K30 programmatic videos, SaaS product launches, Reels/TikTok clips with karaoke captions, V2 PiP/B-roll overlays with ducked voiceovers, interactive WebGL/3D/GSAP/Lottie reels, or deterministic HTML/CSS/SVG compositions** with Godly Frames.

## Core Architecture (Read First)

Godly Frames v3.1 combines **two complementary rendering layers** under one deterministic seek contract (`window.__godly.seek(t)` / `window.__godly.ready()` / `window.godlySeek(t)` / `window.frame(t, n)`):

1. **Primary 1080p60 / 4K30 HTML/CSS/SVG/WebGL Engine (`godly studio`, `godly build`, `Dockerfile`)**
   - Uses real browser typography (**5 Google Font pairings** + `document.fonts.ready` gate), CSS Grid/Flexbox, SVG charts, **real uploaded images/videos/voiceover WAVs (`POST /api/upload`)**, **multi-track V2 Overlay / PiP / B-Roll compositing**, **4 GPU WebGL GLSL shaders** (`aurora`, `plasma`, `cyber`, `chrome`), **3D Canvas wireframe stage**, deterministic **GSAP & Lottie adapters** (`window.__godly.registerGsap`, `window.__godly.registerLottie`), and word-level SRT/VTT/Whisper captions.
   - Renders at 1080p60 / 4K30 via **Chromium + FFmpeg (`libx264` CRF 18 + `aac`)** locally or inside the bundled **`Dockerfile` / `docker-compose.yml`**, with **`--shard k/N`** planning for free parallel CI rendering across multiple runners.
2. **Built-In CPU 3D Path Tracer & Zero-Dep Media Encoders (`godly still`, `godly video`, `godly template`)**
   - Multi-core tiled Monte Carlo path tracer (`--tiled --workers N`) for baking photorealistic glass/metal/character 3D assets directly on CPU, which can be dropped into any HTML composition via the `hybrid-pathtraced-3d` block.
   - Zero-dependency H.264/AVC + lossless FLAC MP4 muxer and `AudioTimeline` voiceover ducking mixer (`A1 Music + A2 Voiceover WAV`).

## Quick Commands for Agents

```bash
# 1. Boot the free local-first NLE Studio (50 blocks, V2 overlays, media/WAV upload, captions, 5 font pairs)
npm run studio
# -> http://localhost:3333 (API: GET /api/state, POST /api/project, POST /api/patch, POST /api/upload, POST /api/render)

# Or run the turnkey Chromium + FFmpeg 1080p60/4K30 container:
docker compose up --build

# 2. List all 50 built-in commercial HTML/CSS/WebGL/3D blocks & 6 presets
node src/cli/godly.mjs blocks

# 3. Build a 1080p60 SaaS launch, 9:16 TikTok reel, or distributed CI shards (--shard k/N + godly concat)
node src/cli/godly.mjs build saas-launch-1080p --font-pair syne-mono --voiceover voice.wav --out out/launch.mp4
node src/cli/godly.mjs build tiktok-viral-9x16 --captions captions.srt --caption-style karaoke-pop --out out/reel.mp4
node src/cli/godly.mjs build saas-launch-1080p --shard 1/4 --out out/shard-1.mp4
node src/cli/godly.mjs concat out/shard-1.mp4 out/shard-2.mp4 out/shard-3.mp4 out/shard-4.mp4 --audio out/shard-1.wav --out out/final-1080p60.mp4

# 4. Upload real images, videos, or voiceover WAVs into the running Studio
curl -X POST "http://127.0.0.1:3333/api/upload?name=voiceover.wav" --data-binary @voiceover.wav

# 5. Live-patch a running Studio session using RFC 6902 JSON Patch (text, V2 overlays, A2 voiceover)
curl -X POST http://127.0.0.1:3333/api/patch \
  -H 'Content-Type: application/json' \
  -d '{"ops":[{"op":"replace","path":"/clips/0/props/headline","value":"SHIP AT 60 FPS"}]}'

# 6. Lint any HTML composition for strict determinism (forbids Math.random / Date.now / wall-clock drift)
node src/cli/godly.mjs lint out/launch.html

# 7. Start the MCP stdio or HTTP render server for autonomous agent render queues
npm run agent:mcp
npm run agent:http
```

## Available Motion Blocks (`src/blocks/catalog.js` + `src/blocks/extraBlocks.js` — 50 Total)

| Category | Core & Extended Block IDs (50 Built-In) |
| --- | --- |
| **Hero & Intros** | `webgl-aurora-hero`, `countdown-launch-hero`, `editorial-magazine-cover`, `feature-announcement-banner`, `brand-monogram-intro` |
| **Kinetic Type** | `kinetic-split-headline`, `chapter-title-wipe`, `lower-third-overlay`, `typewriter-manifesto`, `stacked-impact-words`, `neon-glitch-title`, `quote-pullout-editorial` |
| **Product & UI** | `browser-product-mockup`, `terminal-code-typing`, `bento-feature-grid`, `split-screen-compare`, `pricing-tier-reveal`, `iphone-mobile-mockup`, `ai-chat-demo`, `notification-cascade`, `code-diff-review`, `kanban-sprint-board`, `api-json-response`, `changelog-release-notes`, `command-palette-search`, `integration-hub-orbit` |
| **Charts & KPIs** | `revenue-chart-growth`, `benchmark-bar-race`, `big-stat-counter`, `radial-kpi-rings`, `lighthouse-100-scores`, `global-latency-map`, `funnel-conversion-bars`, `before-after-slider`, `milestone-roadmap-timeline` |
| **3D & WebGL Shaders** | `webgl-3d-holo-stage`, `webgl-cyber-horizon`, `webgl-liquid-chrome`, `canvas-3d-wireframe-stage`, `gsap-timeline-adapter`, `lottie-vector-stage` |
| **Media & Hybrid 3D** | `hybrid-pathtraced-3d`, `media-showcase-frame`, `picture-in-picture-demo`, `dual-device-showcase` |
| **Social & Creator** | `social-hook-vertical`, `podcast-audiogram`, `logo-trust-marquee`, `testimonial-spotlight`, `viral-listicle-cards`, `creator-subscribe-cta` |
| **CTAs & Outros** | `cta-endcard-lockup`, `qr-code-endcard` |

## Captions Styles (`src/studio/captions.js`)

Pass SRT, WebVTT, Whisper JSON (`{ segments: [{ words }] }`), Deepgram JSON, or flat `[{ word, start, end }]` arrays with any of these styles:
- `karaoke-pop` — Viral Reels/TikTok word pop with elastic scale highlight
- `glass-pill` — Frosted glass subtitle pill with glowing active word (SaaS / commercial)
- `minimal-editorial` — Clean high-contrast editorial caption with active underline
- `bold-creator` — Heavy black-stroked creator display subtitles

## Determinism Rules (Mandatory for Custom HTML Compositions)

1. Always declare `data-composition-id`, `data-width`, `data-height`, and `data-fps` on `<html>`.
2. Derive **every** visual state (CSS transforms, opacity, SVG `stroke-dashoffset`, WebGL `u_time`, typed character counts, active caption word) purely from the `time` argument passed to `window.godlySeek(time)` / `window.frame(time, frameIndex)`.
3. Never call `Math.random()`, `Date.now()`, `performance.now()`, or drive visuals from `requestAnimationFrame` wall-clock time during render capture.
4. Run `node src/cli/godly.mjs lint <file.html>` before shipping to verify zero determinism violations.
