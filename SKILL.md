# Godly Frames v3 — AI Agent Video Authoring Skill (`SKILL.md`)

Use this skill whenever asked to create, edit, preview, verify, or render **1080p60 / 4K30 programmatic videos, SaaS product launches, Reels/TikTok clips with karaoke captions, interactive WebGL/3D reels, or deterministic HTML/CSS/SVG compositions** with Godly Frames.

## Core Architecture (Read First)

Godly Frames v3 combines **two complementary rendering layers** under one deterministic seek contract (`window.__godly.seek(t)` / `window.godlySeek(t)` / `window.frame(t, n)`):

1. **Primary 1080p60 / 4K30 HTML/CSS/SVG/WebGL Engine (`godly studio` & `godly build`)**
   - Uses real browser typography, CSS Grid/Flexbox, SVG charts, real `<img>`/`<video>` layers, GPU WebGL GLSL shaders, and word-level SRT/VTT/Whisper captions.
   - Renders at 1080p60 / 4K30 via **Chromium + FFmpeg (`libx264` CRF 18 + `aac`)** when installed on the host, or compiles a standalone deterministic HTML5 composition + WAV soundtrack with zero runtime dependencies.
2. **Built-In CPU 3D Path Tracer & Zero-Dep Media Encoders (`godly still`, `godly video`, `godly template`)**
   - Multi-core tiled Monte Carlo path tracer (`--tiled --workers N`) for baking photorealistic glass/metal/character 3D assets directly on CPU, which can be dropped into any HTML composition via the `hybrid-pathtraced-3d` block.
   - Zero-dependency H.264/AVC + lossless FLAC MP4 muxer as a sandbox/CI fallback when FFmpeg is absent.

## Quick Commands for Agents

```bash
# 1. Boot the free local-first NLE Studio (timeline scrubber, 20 blocks, captions, synced audio)
npm run studio
# -> http://localhost:3333 (API: GET /api/state, POST /api/project, POST /api/patch, POST /api/render)

# 2. List all 20 built-in commercial HTML/CSS/WebGL blocks & 6 presets
node src/cli/godly.mjs blocks

# 3. Build a 1080p60 SaaS launch or 9:16 TikTok reel (auto-uses Chromium+FFmpeg when present)
node src/cli/godly.mjs build saas-launch-1080p --out out/launch.mp4
node src/cli/godly.mjs build tiktok-viral-9x16 --captions captions.srt --caption-style karaoke-pop --out out/reel.mp4

# 4. Lint any HTML composition for strict determinism (forbids Math.random / Date.now / wall-clock drift)
node src/cli/godly.mjs lint out/launch.html

# 5. Live-patch a running Studio session using RFC 6902 JSON Patch
curl -X POST http://127.0.0.1:3333/api/patch \
  -H 'Content-Type: application/json' \
  -d '{"ops":[{"op":"replace","path":"/clips/0/props/headline","value":"SHIP AT 60 FPS"}]}'

# 6. Start the MCP stdio or HTTP render server for autonomous agent render queues
npm run agent:mcp
npm run agent:http
```

## Available Motion Blocks (`src/blocks/catalog.js`)

| Category | Block IDs |
| --- | --- |
| **Hero & Intros** | `webgl-aurora-hero` |
| **Kinetic Type** | `kinetic-split-headline`, `chapter-title-wipe`, `lower-third-overlay` |
| **Product & UI** | `browser-product-mockup`, `terminal-code-typing`, `bento-feature-grid`, `split-screen-compare`, `pricing-tier-reveal` |
| **Charts & KPIs** | `revenue-chart-growth`, `benchmark-bar-race`, `big-stat-counter` |
| **3D & WebGL** | `webgl-3d-holo-stage` |
| **Media & Hybrid 3D** | `hybrid-pathtraced-3d`, `media-showcase-frame` |
| **Social & Creator** | `social-hook-vertical`, `podcast-audiogram`, `logo-trust-marquee`, `testimonial-spotlight` |
| **CTAs & Outros** | `cta-endcard-lockup` |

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
