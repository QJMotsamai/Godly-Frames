<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/logo/dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="docs/logo/light.svg">
    <img alt="Godly Frames" src="docs/logo/light.svg" width="380">
  </picture>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/version-3.0.0-4f46e5?style=flat" alt="Version 3.0.0">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-Apache%202.0-blue.svg?style=flat" alt="Apache 2.0 License"></a>
  <img src="https://img.shields.io/badge/node-%3E%3D20-brightgreen?style=flat" alt="Node.js 20+">
  <img src="https://img.shields.io/badge/studio-Local%20NLE%20%7C%201080p60%20%2F%204K30-0ea5e9?style=flat" alt="Free Local NLE Studio 1080p60 4K30">
  <img src="https://img.shields.io/badge/blocks-20%20HTML%2FWebGL%2F3D%20%2B%20Karaoke%20Captions-7c3aed?style=flat" alt="20 HTML WebGL 3D Motion Blocks and Word Captions">
  <img src="https://img.shields.io/badge/runtime%20deps-0-16a34a?style=flat" alt="Zero runtime dependencies">
</p>

<p align="center"><b>The free, local-first 1080p60 video studio &amp; deterministic HTML/WebGL/3D engine for creators and AI agents.</b></p>

<p align="center">Real typography, CSS, GPU WebGL shaders, word-level karaoke captions, a built-in NLE Studio, Chromium + FFmpeg 1080p60/4K30 delivery — <i>plus</i> an embedded CPU path tracer &amp; zero-dependency fallback when you're offline.</p>

<p align="center">
  <a href="#quick-start"><img src="docs/readme/cta-quickstart.svg" height="52" alt="Launch Local Studio"></a>&nbsp;&nbsp;
  <a href="#made-with-godly-frames"><img src="docs/readme/cta-showcase.svg" height="52" alt="Watch the Showcase"></a>
</p>

<p align="center">
  <a href="#local-nle-studio">Local Studio</a> ·
  <a href="#quick-start">Quickstart</a> ·
  <a href="#20-open-source-motion-blocks--karaoke-captions">20 Blocks &amp; Captions</a> ·
  <a href="#made-with-godly-frames">Showcase</a> ·
  <a href="#godly-frames-v3-vs-hyperframes">vs HyperFrames</a> ·
  <a href="#agent-apis--skillmd">Agent MCP &amp; SKILL.md</a> ·
  <a href="docs/CLI.md">CLI Docs</a>
</p>

<p align="center">
  <a href="docs/assets/godly-frames-brand-launch.mp4">
    <img src="docs/assets/godly-frames-brand-launch.webp" width="820" alt="Godly Frames branded commercial launch reel with kinetic typography, frosted glass UI cards, 3D visuals, and synced sound">
  </a>
</p>
<p align="center">
  <sub><b>One deterministic engine, two rendering gears:</b> 1080p60 / 4K30 HTML/CSS/WebGL + Chromium &amp; FFmpeg for real client delivery — plus built-in CPU 3D path tracing &amp; zero-dep H.264/FLAC MP4 encoding for offline/sandbox builds · <a href="docs/assets/godly-frames-brand-launch.mp4">Watch MP4 with sound</a> · <a href="SKILL.md">Read Agent SKILL.md</a></sub>
</p>

Godly Frames is a free, open-source (**Apache 2.0**) **local-first programmatic video studio** built to rival HyperFrames without cloud credits, watermarks, or closed Studio gates.

- **Real delivery specs (`godly build` &amp; `scripts/fast-pipeline.mjs`):** Author in real **HTML, CSS Grid/Flexbox, Google/web fonts, SVG, images, video, GPU WebGL GLSL shaders, and Three.js**, and render at **1080p60 or 4K30** via sharded **Chromium + FFmpeg (`libx264` CRF 18 + `aac`)**.
- **Free Local NLE Studio (`npm run studio`):** Interactive dark-mode timeline scrubber, 60 fps live preview, 16:9 / 9:16 / 1:1 / 4K switching, **20 open-source commercial motion blocks**, **SRT/VTT/Whisper karaoke captions**, synced studio audio, and live RFC 6902 JSON patching — running on your machine at `$0`.
- **Unique superpower HyperFrames doesn't ship:** A built-in **multi-core tiled CPU Monte Carlo path tracer** (glass refraction, Cauchy dispersion, 24K gold, characters, physics) + **zero-dependency H.264/FLAC MP4 &amp; WAV encoders** so you can bake photorealistic 3D assets directly into 1080p60 HTML compositions (`hybrid-pathtraced-3d`) AND still render MP4s in restricted CI/sandboxes where Chrome or FFmpeg aren't installed.

**Contributer: qophe junior motsamai**

## Local NLE Studio

Launch the full visual studio on your machine in one command — zero account, zero cloud credits:

```bash
git clone https://github.com/QJMotsamai/GODLY-FRAMES.git
cd GODLY-FRAMES
npm run studio   # opens http://localhost:3333
```

What's inside `godly studio`:
- **6 multi-shot commercial presets** (`saas-launch-1080p`, `tiktok-viral-9x16`, `agency-showreel-1080p`, `product-demo-code`, `podcast-clip-1x1`, `hybrid-3d-brand`)
- **Aspect ratio &amp; FPS switching:** `1920×1080` (16:9), `1080×1920` (9:16 Reels/TikTok), `1080×1080` (1:1 Square), and `3840×2160` (4K UHD) at `24 / 30 / 60 fps`
- **Multi-track visual timeline:** Draggable frame-accurate scrubber, `-1f` / `+1f` frame stepping, Video / Captions / Audio tracks, clip reordering, and synced audio preview
- **Live Clip Inspector &amp; RFC 6902 Patch API:** Edit any headline, chart dataset, CLI command, media URL, or brand theme swatch live — or let an AI agent patch the running Studio via `POST /api/patch`
- **1-click Export:** Download a standalone `godly lint`-verified seek-deterministic HTML5 composition or render directly via Chromium + FFmpeg

## 20 Open-Source Motion Blocks & Karaoke Captions

Every block in [`src/blocks/catalog.js`](src/blocks/catalog.js) is deterministic (`window.__godly.seek(t)` / `window.godlySeek(t)` / `window.frame(t, n)`), passes `godly lint` with zero errors, and works at any aspect ratio:

| Category | Built-in Open-Source Blocks |
| --- | --- |
| **Hero &amp; WebGL 3D** | `webgl-aurora-hero` (GPU GLSL fluid aurora), `webgl-3d-holo-stage` (GPU GLSL raymarched 3D holographic orb) |
| **Kinetic Typography** | `kinetic-split-headline`, `chapter-title-wipe`, `lower-third-overlay` |
| **Product &amp; SaaS UI** | `browser-product-mockup` (3D tilted macOS window), `terminal-code-typing`, `bento-feature-grid`, `split-screen-compare`, `pricing-tier-reveal` |
| **Data &amp; Charts** | `revenue-chart-growth` (animated SVG bezier area chart), `benchmark-bar-race`, `big-stat-counter` |
| **Media &amp; Hybrid 3D** | `hybrid-pathtraced-3d` (CPU ray-traced 3D loops inside 1080p60 HTML UI), `media-showcase-frame` (Ken Burns image/video frame) |
| **Social &amp; Creator** | `social-hook-vertical` (9:16 Reels/TikTok opener), `podcast-audiogram`, `logo-trust-marquee`, `testimonial-spotlight`, `cta-endcard-lockup` |

### Word-Level Captions Engine (`src/studio/captions.js`)
Paste **SRT, WebVTT, Whisper JSON (`segments[].words`), Deepgram JSON, or flat word arrays** and choose from 4 deterministic styles:
- `karaoke-pop` — Viral Reels/TikTok active word highlight pop
- `glass-pill` — Frosted glass caption bar with glowing active word (SaaS / launches)
- `minimal-editorial` — Clean editorial subtitle with active underline
- `bold-creator` — Heavy black-stroked creator display captions

## Quick start

```bash
git clone https://github.com/QJMotsamai/GODLY-FRAMES.git
cd GODLY-FRAMES
npm test          # 90/90 tests: Studio, captions, 20 blocks, tiled BVH, FLAC-in-MP4 & determinism
```

### 1. Boot the Local Studio (recommended)

```bash
npm run studio
# Open http://localhost:3333 — scrub 60 fps WebGL/HTML timelines, edit blocks & captions, export 1080p60
```

### 2. Build a 1080p60 / 4K30 HTML/WebGL video from CLI

```bash
# List all 20 blocks, 6 presets, and 4 caption styles
node src/cli/godly.mjs blocks

# Build a 1080p60 SaaS launch film (uses Chromium + FFmpeg x264/AAC automatically when installed;
# otherwise emits standalone seek-deterministic HTML5 + WAV soundtrack)
node src/cli/godly.mjs build saas-launch-1080p --width 1920 --height 1080 --fps 60 --out out/launch.mp4

# Build a 9:16 TikTok/Reels vertical video with word-level karaoke captions from any SRT/VTT/Whisper file
node src/cli/godly.mjs build tiktok-viral-9x16 \
  --captions path/to/subtitles.srt --caption-style karaoke-pop \
  --out out/reel-9x16.mp4

# Lint any HTML composition for strict determinism (forbids Math.random / Date.now / wall-clock timers)
node src/cli/godly.mjs lint out/launch.html
```

### 3. Zero-dependency CPU 3D Templates, Tiled Path Tracing & Native Audio MP4

When you're in a sandbox/CI with **no Chrome and no FFmpeg** — or want to bake photorealistic ray-traced 3D loops to drop into your 1080p60 HTML scenes:

```bash
# One-command 24 fps branded 3D reel with native H.264 + lossless FLAC sound (zero FFmpeg)
node src/cli/godly.mjs template product-launch --brand ACME --headline "SHIP IN 3D" --out out/acme.mp4

# Multi-core worker_threads tiled CPU path tracing (bit-exact parity with single-threaded PathTracer)
node src/cli/godly.mjs still examples/readme-hero.mjs \
  --mode path --tiled --workers 4 --width 960 --height 540 --samples 16 --bounces 4 \
  --out out/hero-pathtraced.png

# Cryptographic forward-vs-reverse SHA-256 replay proof
node src/cli/godly.mjs verify examples/readme-hero.mjs --frames 6 --width 160 --height 90 --mode raster
```

## Made with Godly Frames

### 24 FPS Zero-Dependency Branded Reels (with Native H.264 + FLAC Sound)

Rendered directly on CPU with zero Chrome and zero FFmpeg via `godly template`:

<table>
<tr>
  <td align="center" valign="bottom" width="50%">
    <a href="docs/assets/godly-frames-brand-launch.mp4"><img src="docs/assets/godly-frames-brand-launch.webp" width="400" alt="24 fps Commercial Product Launch film with 3D hardware reveal, frosted glass KPI cards, extruded 3D wordmark, and native FLAC soundtrack"></a><br>
    <b>Commercial Product Launch (<code>product-launch</code>)</b><br>
    <sub><a href="examples/template-product-launch.mjs">source</a> · <a href="docs/assets/godly-frames-brand-launch.mp4">MP4 + Sound</a> · 24 fps · 3-shot cut · glass UI cards</sub>
  </td>
  <td align="center" valign="bottom" width="50%">
    <a href="docs/assets/godly-frames-brand-agency.mp4"><img src="docs/assets/godly-frames-brand-agency.webp" width="400" alt="24 fps Creative Agency Motion Graphics reel with frosted glass hero card, animated bar race, and 3D accents"></a><br>
    <b>Agency Motion Graphics Reel (<code>agency-motion-reel</code>)</b><br>
    <sub><a href="examples/template-agency-motion.mjs">source</a> · <a href="docs/assets/godly-frames-brand-agency.mp4">MP4 + Sound</a> · 24 fps · frosted glass · bar race</sub>
  </td>
</tr>
<tr>
  <td align="center" valign="bottom" width="50%">
    <a href="docs/assets/godly-frames-brand-kinetic.mp4"><img src="docs/assets/godly-frames-brand-kinetic.webp" width="400" alt="24 fps Kinetic 3D Typography Anthem with extruded 3D letters and whip-pan camera cuts"></a><br>
    <b>Kinetic 3D Typography Anthem (<code>kinetic-3d-brand</code>)</b><br>
    <sub><a href="examples/template-kinetic-brand.mjs">source</a> · <a href="docs/assets/godly-frames-brand-kinetic.mp4">MP4 + Sound</a> · 24 fps · extruded 3D text · whip-pan</sub>
  </td>
  <td align="center" valign="bottom" width="50%">
    <a href="docs/assets/godly-frames-brand-creator.mp4"><img src="docs/assets/godly-frames-brand-creator.webp" width="400" alt="24 fps 3D Mascot and Creator Brand Intro with waving studio droid and broadcast lower-third"></a><br>
    <b>3D Mascot &amp; Creator Intro (<code>character-brand-intro</code>)</b><br>
    <sub><a href="examples/template-character-brand.mjs">source</a> · <a href="docs/assets/godly-frames-brand-creator.mp4">MP4 + Sound</a> · 24 fps · animated 3D rig · lower-third</sub>
  </td>
</tr>
</table>

### Path-Traced 3D Assets (Ready to Bake &amp; Drop into 1080p60 HTML Compositions)

Real CPU Monte Carlo ray tracing (GGX microfacets, Cauchy dispersion, soft area shadows, à-trous wavelet denoising, AgX tone mapping) — use them standalone or composite them at 1080p60 inside the `hybrid-pathtraced-3d` Studio block:

<table>
<tr>
  <td align="center" valign="bottom" width="33%">
    <a href="docs/assets/godly-frames-hero.mp4"><img src="docs/assets/godly-frames-hero.webp" width="270" alt="Path-traced stylized 3D robot character waving and blinking over a reflective obsidian pedestal"></a><br>
    <b>Stylized 3D character</b><br>
    <sub><a href="examples/readme-hero.mjs">source</a> · <a href="docs/assets/godly-frames-hero.mp4">MP4</a></sub>
  </td>
  <td align="center" valign="bottom" width="33%">
    <a href="docs/assets/godly-frames-showcase-luxury.mp4"><img src="docs/assets/godly-frames-showcase-luxury.webp" width="270" alt="Path-traced luxury crystal glass and 24K gold product studio"></a><br>
    <b>Crystal &amp; 24K gold studio</b><br>
    <sub><a href="examples/showcase-luxury.mjs">source</a> · <a href="docs/assets/godly-frames-showcase-luxury.mp4">MP4</a></sub>
  </td>
  <td align="center" valign="bottom" width="33%">
    <a href="docs/assets/godly-frames-showcase-orrery.mp4"><img src="docs/assets/godly-frames-showcase-orrery.webp" width="270" alt="Path-traced celestial brass orrery"></a><br>
    <b>Celestial brass orrery</b><br>
    <sub><a href="examples/showcase-orrery.mjs">source</a> · <a href="docs/assets/godly-frames-showcase-orrery.mp4">MP4</a></sub>
  </td>
</tr>
<tr>
  <td align="center" valign="bottom" width="33%">
    <a href="docs/assets/godly-frames-showcase-kinetic.mp4"><img src="docs/assets/godly-frames-showcase-kinetic.webp" width="270" alt="Path-traced kinetic chrome and glass pendulum wave"></a><br>
    <b>Kinetic chrome wave</b><br>
    <sub><a href="examples/showcase-kinetic.mjs">source</a> · <a href="docs/assets/godly-frames-showcase-kinetic.mp4">MP4</a></sub>
  </td>
  <td align="center" valign="bottom" width="33%">
    <a href="docs/assets/godly-frames-showcase-monolith.mp4"><img src="docs/assets/godly-frames-showcase-monolith.webp" width="270" alt="Path-traced cyberpunk neon portal corridor"></a><br>
    <b>Neon portal &amp; monolith</b><br>
    <sub><a href="examples/showcase-monolith.mjs">source</a> · <a href="docs/assets/godly-frames-showcase-monolith.mp4">MP4</a></sub>
  </td>
  <td align="center" valign="bottom" width="33%">
    <a href="docs/assets/godly-frames-showcase-terrarium.mp4"><img src="docs/assets/godly-frames-showcase-terrarium.webp" width="270" alt="Path-traced floating emerald sanctuary diorama"></a><br>
    <b>Floating sanctuary</b><br>
    <sub><a href="examples/showcase-terrarium.mjs">source</a> · <a href="docs/assets/godly-frames-showcase-terrarium.mp4">MP4</a></sub>
  </td>
</tr>
</table>

## Godly Frames v3 vs HyperFrames

An honest side-by-side comparison — where HyperFrames still leads (ecosystem maturity, hosted cloud/Lambda fleet, 150+ registry catalog) and where Godly Frames v3 beats it right now:

| Capability | **Godly Frames 3.0** | **HyperFrames** |
| --- | --- | --- |
| **1080p60 / 4K30 HTML/CSS/WebGL + FFmpeg** | **Yes** (`godly build` &amp; `scripts/fast-pipeline.mjs`: 2× supersampled Chromium + FFmpeg `libx264` CRF 18 + `aac`) | **Yes** (core strength, battle-tested at scale) |
| **Interactive Visual Studio** | **Free local-first NLE Studio (`npm run studio`)** — zero account, zero cloud credits, live RFC 6902 patching | Hosted web/desktop Studio + cloud credits |
| **Word-Level Karaoke Captions** | **Built-in SRT / WebVTT / Whisper / Deepgram parser** + 4 viral styles (`karaoke-pop`, `glass-pill`, `minimal-editorial`, `bold-creator`) | Caption blocks via registry |
| **Motion Block Catalog** | **20 built-in Apache-2.0 HTML/WebGL/3D blocks + 6 presets** (zero registry lock-in) | **150+ catalog blocks** (ecosystem leader) |
| **Built-In Ray-Traced 3D Engine** | **Yes** — multi-core tiled CPU Monte Carlo path tracer + physics + biology, composable inside 1080p60 HTML (`hybrid-pathtraced-3d`) | External Three.js / WebGL code only |
| **Zero-Dependency CI / Sandbox Fallback** | **Yes** — compiles standalone HTML5 and ships native pure-JS H.264/FLAC MP4, WAV, GIF, APNG when Chrome/FFmpeg aren't available | Requires Chromium + FFmpeg |
| **Determinism Proofs &amp; Live Patching** | **`godly lint` + `godly verify` (forward/reverse SHA-256) + `godly parity` + RFC 6902 live patches** | Seek contract + LFS golden baselines |
| **AI Agent APIs** | **`SKILL.md` + local MCP stdio server + REST HTTP render queue + Studio `/api/patch`** | Agent skills + CLI + cloud API |
| **Cloud / Lambda Distributed Render** | Self-hosted CLI/HTTP/Docker (local-first) | Managed cloud / Lambda rendering |

## Agent APIs & `SKILL.md`

Godly Frames ships with a complete [`SKILL.md`](SKILL.md) for Claude Code / Cursor / Codex, plus both an **MCP stdio server** and an **HTTP render service**:

```bash
# Live-edit a running Godly Studio timeline from an AI agent via RFC 6902 JSON Patch
curl -X POST http://127.0.0.1:3333/api/patch \
  -H 'Content-Type: application/json' \
  -d '{"ops":[{"op":"replace","path":"/clips/0/props/headline","value":"SHIP AT 60 FPS"}]}'

# Start the MCP stdio server or REST HTTP render queue
export GODLY_ALLOWED_REPO_ROOTS="$PWD"
export GODLY_WORK_DIR="$PWD/.agent-work"
npm run agent:mcp
npm run agent:http   # listens on 0.0.0.0:8124
```

## The Godly Frames v3 Stack

| Subsystem | Location | What it provides |
| --- | --- | --- |
| **Local NLE Studio** | [`src/studio/server.js`](src/studio/server.js), [`src/studio/ui.html`](src/studio/ui.html), [`src/studio/compiler.js`](src/studio/compiler.js) | Interactive browser Studio, multi-track timeline, live WebGL/HTML preview, RFC 6902 patch API, standalone HTML compiler |
| **Motion Block Catalog &amp; Captions** | [`src/blocks/catalog.js`](src/blocks/catalog.js), [`src/studio/captions.js`](src/studio/captions.js) | 20 commercial HTML/CSS/SVG/WebGL blocks, 6 presets (16:9 / 9:16 / 1:1), SRT/VTT/Whisper word-level captions engine |
| **1080p60 Pro Delivery Pipeline** | [`src/render/pipeline.js`](src/render/pipeline.js), [`scripts/fast-pipeline.mjs`](scripts/fast-pipeline.mjs), [`src/composition/index.js`](src/composition/index.js) | Auto-detects Chromium + FFmpeg (`libx264` CRF 18 + `aac`), sharded 2× supersampled capture, strict determinism linter |
| **Native Audio Engine** | [`src/audio/wav.js`](src/audio/wav.js), [`src/audio/flac.js`](src/audio/flac.js), [`src/audio/mixer.js`](src/audio/mixer.js), [`src/audio/synth.js`](src/audio/synth.js) | Pure-JS WAV codec, RFC 9639 FLAC encoder, multi-track `AudioTimeline` with voiceover ducking, procedural studio soundtracks |
| **Tiled Path Tracer &amp; 3D Templates** | [`src/core/bvh.js`](src/core/bvh.js), [`src/render/tiledPathTracer.js`](src/render/tiledPathTracer.js), [`src/templates/packs.js`](src/templates/packs.js) | Flat TypedArray BVH, bit-exact `worker_threads` tiled ray tracing, GGX/dispersion/SSS, 4 one-command CPU 3D templates |
| **Native Encoders &amp; Verification** | [`src/render/mp4.js`](src/render/mp4.js), [`src/render/h264.js`](src/render/h264.js), [`src/core/verify.js`](src/core/verify.js) | Zero-dep two-track `avc1`+`fLaC` MP4, GIF, APNG, PNG, forward/reverse SHA-256 verification &amp; parity harness |

## Documentation & Licensing

- [Agent `SKILL.md`](SKILL.md) · [CLI Reference](docs/CLI.md) · [Architecture](docs/ARCHITECTURE.md) · [Determinism](docs/DETERMINISM.md)
- [Honest Comparison Matrix](docs/COMPARE.md) · [Asset Provenance](docs/assets/README.md) · [Third-Party Notices](THIRD_PARTY.md)

The original Godly Frames core is licensed under the **Apache License 2.0** ([`LICENSE`](LICENSE)). Optional vendored upstream references in `vendor/upstream/` retain their own original licenses; see [`THIRD_PARTY.md`](THIRD_PARTY.md) before redistributing.

**Contributer: qophe junior motsamai**
