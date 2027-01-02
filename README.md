<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/logo/dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="docs/logo/light.svg">
    <img alt="Godly Frames" src="docs/logo/light.svg" width="380">
  </picture>
</p>

<p align="center">
  <a href="https://github.com/QJMotsamai/GODLY-FRAMES"><img src="https://img.shields.io/github/stars/QJMotsamai/GODLY-FRAMES?style=flat" alt="GitHub stars"></a>
  <img src="https://img.shields.io/badge/version-2.0.0-4f46e5?style=flat" alt="Version 2.0.0">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-Apache%202.0-blue.svg?style=flat" alt="Apache 2.0 License"></a>
  <img src="https://img.shields.io/badge/node-%3E%3D20-brightgreen?style=flat" alt="Node.js 20+">
  <img src="https://img.shields.io/badge/3D%20%2B%20motion-24%20FPS%20%7C%20Tiled%20CPU%20Path%20Tracer-0ea5e9?style=flat" alt="24 FPS Branded Motion Graphics and Tiled CPU Path Tracer">
  <img src="https://img.shields.io/badge/native%20media-H.264%20%2B%20FLAC%20Audio%20MP4-7c3aed?style=flat" alt="Built-in H.264 + FLAC Audio MP4 encoder">
  <img src="https://img.shields.io/badge/runtime%20deps-0-16a34a?style=flat" alt="Zero runtime dependencies">
</p>

<p align="center"><b>The open-source 3D motion-graphics &amp; path-tracing video engine: direct, composite, score, encode — on CPU.</b></p>

<p align="center">Branded product launches, kinetic 3D typography, glassmorphic motion UI, photorealistic path-traced worlds &amp; native sound-enabled H.264 MP4 — no GPU, no Blender, no FFmpeg required.</p>

<p align="center">
  <a href="#quick-start"><img src="docs/readme/cta-quickstart.svg" height="52" alt="Render your first branded 3D film"></a>&nbsp;&nbsp;
  <a href="#made-with-godly-frames"><img src="docs/readme/cta-showcase.svg" height="52" alt="Watch the 3D & Motion Showcase"></a>
</p>

<p align="center">
  <a href="#quick-start">Quickstart</a> ·
  <a href="#made-with-godly-frames">Branded Motion Reels</a> ·
  <a href="#path-traced-3d-worlds">Path-Traced 3D</a> ·
  <a href="#how-it-works">Template &amp; Scene API</a> ·
  <a href="#godly-frames-vs-hyperframes">vs HyperFrames</a> ·
  <a href="#agent-apis">Agent MCP &amp; HTTP</a> ·
  <a href="docs/CLI.md">CLI Docs</a>
</p>

<p align="center">
  <a href="docs/assets/godly-frames-brand-launch.mp4">
    <img src="docs/assets/godly-frames-brand-launch.webp" width="820" alt="Godly Frames 24 fps branded commercial product launch video featuring multi-shot 3D studio hardware, extruded 3D GODLY typography, kinetic headlines, frosted-glass metric cards, beat-synced audio waveform, and native H.264 + FLAC soundtrack">
  </a>
</p>
<p align="center">
  <sub><b>24 FPS Commercial Brand Film rendered in one command by <code>godly template product-launch</code></b> — multi-shot 3D camera cuts, extruded 3D wordmark, frosted-glass motion-graphics cards, kinetic typography, beat-synced waveform &amp; native H.264 + FLAC soundtrack · <a href="docs/assets/godly-frames-brand-launch.mp4">Watch MP4 with sound</a> · <a href="examples/template-product-launch.mjs">Inspect source</a></sub>
</p>

Godly Frames is a free, open-source (**Apache 2.0**) deterministic **3D animation, branded motion-graphics, path-tracing, and sound-enabled video engine** for creators and AI agents. Combine **plug-and-play commercial motion graphics** (kinetic typography, frosted glassmorphic UI cards, animated charts, broadcast lower-thirds, whip-pan transitions) with **real physically based 3D worlds** (extruded 3D type, stylized characters, refractive crystal glass, brushed 24K gold, physics simulations) and **native H.264 + lossless FLAC audio MP4 muxing** — directly on your CPU with **zero runtime dependencies**.

The contract is mathematical: **the same frame number always produces the exact same pixels and audio samples**, forward or in reverse, verified by SHA-256 replay hashes (`godly verify`), multi-core tiled bit-exact parity (`--tiled`), and seek-order checks (`godly parity`). Native **H.264/AVC + FLAC audio MP4, MJPEG MP4, GIF, APNG, PNG, WAV, and FLAC** encoders are built right in — no GPU driver, Blender, Chrome, or FFmpeg required.

**Contributer: qophe junior motsamai**

## Four ways to use it

|                                      | Best for                                                                                                                                                   | Start                                                                                          |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| **One-command Brand Templates**      | Rendering 24 fps commercial launch films, kinetic 3D brand anthems, agency motion reels, and creator intros **with sound** straight from the CLI.         | `node src/cli/godly.mjs template product-launch --brand ACME --out out/launch.mp4`             |
| **Local CLI (`godly`)**              | Multi-core tiled path-traced stills (`--tiled --workers 4`), PNG sequences, and native H.264 + FLAC audio MP4s (`--audio` / `--soundtrack`) from JS/JSON.  | `git clone https://github.com/QJMotsamai/GODLY-FRAMES.git && cd GODLY-FRAMES && npm run doctor` |
| **AI coding agents (MCP & HTTP)**    | Letting Claude Code, Codex, Cursor, or custom agent pipelines submit async 3D &amp; motion-graphics jobs, poll status, and retrieve finished MP4 artifacts.| `npm run agent:mcp` (stdio) or `npm run agent:http` (`0.0.0.0:8124`)                           |
| **JavaScript 3D + Motion API**       | Authoring custom 3D scenes, extruded 3D text, camera rigs, frosted-glass overlays, multi-track audio mixes, and physics sims in plain ESM JavaScript.      | [`src/templates/packs.js`](src/templates/packs.js) · [How It Works](#how-it-works)             |

Zero runtime npm dependencies. Works out of the box on **Node.js 20+** on Linux, macOS, and Windows. Playwright/Chromium capture and FFmpeg masters are optional adapters, never prerequisites.

## Made with Godly Frames

### Creative Branded Motion Graphics & 3D Templates (24 FPS + Native Sound)

Every commercial reel below was generated in **one CLI command** by Godly Frames' built-in template packs — combining **multi-shot 3D direction, extruded 3D typography, anti-aliased kinetic headlines, frosted-glass UI overlays, and beat-synced native FLAC audio muxed straight into H.264 MP4**. **Zero After Effects. Zero Blender. Zero FFmpeg.**

<table>
<tr>
  <td align="center" valign="bottom" width="50%">
    <a href="docs/assets/godly-frames-brand-launch.mp4"><img src="docs/assets/godly-frames-brand-launch.webp" width="400" alt="24 fps Commercial Product Launch film with multi-shot 3D hardware reveal, frosted-glass KPI cards, extruded 3D brand lockup, and launch soundtrack"></a><br>
    <b>Commercial Product Launch (<code>product-launch</code>)</b><br>
    <sub><a href="examples/template-product-launch.mjs">source</a> · <a href="docs/assets/godly-frames-brand-launch.mp4">MP4 + Sound</a> · 24 fps · 3-shot cut · glass UI cards · 3D end-card</sub>
  </td>
  <td align="center" valign="bottom" width="50%">
    <a href="docs/assets/godly-frames-brand-agency.mp4"><img src="docs/assets/godly-frames-brand-agency.webp" width="400" alt="24 fps Creative Agency Motion Graphics reel with frosted-glass hero card, animated metric bar race, glowing pills, and floating 3D sculpture"></a><br>
    <b>Agency Motion Graphics Reel (<code>agency-motion-reel</code>)</b><br>
    <sub><a href="examples/template-agency-motion.mjs">source</a> · <a href="docs/assets/godly-frames-brand-agency.mp4">MP4 + Sound</a> · 24 fps · frosted glass · animated bar race · agency synth</sub>
  </td>
</tr>
<tr>
  <td align="center" valign="bottom" width="50%">
    <a href="docs/assets/godly-frames-brand-kinetic.mp4"><img src="docs/assets/godly-frames-brand-kinetic.webp" width="400" alt="24 fps Kinetic 3D Typography Anthem with extruded 3D letters slamming into frame with whip-pan cuts, neon halo rings, and lower-third titles"></a><br>
    <b>Kinetic 3D Typography Anthem (<code>kinetic-3d-brand</code>)</b><br>
    <sub><a href="examples/template-kinetic-brand.mjs">source</a> · <a href="docs/assets/godly-frames-brand-kinetic.mp4">MP4 + Sound</a> · 24 fps · extruded 3D text · whip-pan cuts · cyber audio</sub>
  </td>
  <td align="center" valign="bottom" width="50%">
    <a href="docs/assets/godly-frames-brand-creator.mp4"><img src="docs/assets/godly-frames-brand-creator.webp" width="400" alt="24 fps 3D Mascot and Creator Brand Intro with waving studio droid, branded title lockup, animated metric badge, and broadcast lower-third"></a><br>
    <b>3D Mascot &amp; Creator Intro (<code>character-brand-intro</code>)</b><br>
    <sub><a href="examples/template-character-brand.mjs">source</a> · <a href="docs/assets/godly-frames-brand-creator.mp4">MP4 + Sound</a> · 24 fps · animated 3D rig · lower-third · playful sting</sub>
  </td>
</tr>
</table>

<p align="center"><sub>Click any reel to open its sound-enabled <b>H.264 + FLAC MP4</b>, or customize it in one command: <code>node src/cli/godly.mjs template product-launch --brand YOURBRAND --headline "YOUR STORY"</code></sub></p>

### Path-Traced 3D Worlds

Need full **Monte Carlo ray-traced optics**? Godly Frames also includes a **flat TypedArray BVH &amp; multi-core tiled CPU path tracer** with GGX microfacets, glass refraction &amp; Cauchy dispersion, mirror reflections, soft area-light shadows, à-trous wavelet denoising, Bloom, and AgX tone mapping:

<table>
<tr>
  <td align="center" valign="bottom" width="33%">
    <a href="docs/assets/godly-frames-hero.mp4"><img src="docs/assets/godly-frames-hero.webp" width="270" alt="Path-traced stylized 3D robot character waving and blinking over a reflective obsidian pedestal"></a><br>
    <b>Stylized 3D character</b><br>
    <sub><a href="examples/readme-hero.mjs">source</a> · <a href="docs/assets/godly-frames-hero.mp4">MP4</a> · character · glass · reflections</sub>
  </td>
  <td align="center" valign="bottom" width="33%">
    <a href="docs/assets/godly-frames-showcase-luxury.mp4"><img src="docs/assets/godly-frames-showcase-luxury.webp" width="270" alt="Path-traced luxury studio product turntable with refractive crystal glass sphere, Cauchy dispersion, and 24K gold gimbal rings"></a><br>
    <b>Crystal &amp; 24K gold product studio</b><br>
    <sub><a href="examples/showcase-luxury.mjs">source</a> · <a href="docs/assets/godly-frames-showcase-luxury.mp4">MP4</a> · dispersion · gold · caustics</sub>
  </td>
  <td align="center" valign="bottom" width="33%">
    <a href="docs/assets/godly-frames-showcase-orrery.mp4"><img src="docs/assets/godly-frames-showcase-orrery.webp" width="270" alt="Path-traced celestial brass orrery with glowing molten sun, ringed sapphire planet, and orbiting moon"></a><br>
    <b>Celestial brass orrery</b><br>
    <sub><a href="examples/showcase-orrery.mjs">source</a> · <a href="docs/assets/godly-frames-showcase-orrery.mp4">MP4</a> · emissive sun · orbits · brass</sub>
  </td>
</tr>
<tr>
  <td align="center" valign="bottom" width="33%">
    <a href="docs/assets/godly-frames-showcase-kinetic.mp4"><img src="docs/assets/godly-frames-showcase-kinetic.webp" width="270" alt="Path-traced kinetic pendulum wave sculpture made of mirror chrome, copper, 24K gold, and crystal glass spheres"></a><br>
    <b>Kinetic chrome &amp; glass wave</b><br>
    <sub><a href="examples/showcase-kinetic.mjs">source</a> · <a href="docs/assets/godly-frames-showcase-kinetic.mp4">MP4</a> · physics · chrome · copper</sub>
  </td>
  <td align="center" valign="bottom" width="33%">
    <a href="docs/assets/godly-frames-showcase-monolith.mp4"><img src="docs/assets/godly-frames-showcase-monolith.webp" width="270" alt="Path-traced cyberpunk neon portal corridor with receding cyan and amber arches reflecting on a mirror-wet floor"></a><br>
    <b>Neon portal &amp; monolith</b><br>
    <sub><a href="examples/showcase-monolith.mjs">source</a> · <a href="docs/assets/godly-frames-showcase-monolith.mp4">MP4</a> · neon arches · wet reflections</sub>
  </td>
  <td align="center" valign="bottom" width="33%">
    <a href="docs/assets/godly-frames-showcase-terrarium.mp4"><img src="docs/assets/godly-frames-showcase-terrarium.webp" width="270" alt="Path-traced stylized floating emerald island sanctuary with faceted golden crystal spire, bonsai trees, and orbiting lantern"></a><br>
    <b>Stylized floating sanctuary</b><br>
    <sub><a href="examples/showcase-terrarium.mjs">source</a> · <a href="docs/assets/godly-frames-showcase-terrarium.mp4">MP4</a> · diorama · stylized 3D · water</sub>
  </td>
</tr>
</table>

## What you can make

| What you want to render | Included example / template | Engine capabilities behind it |
| ----------------------- | --------------------------- | ----------------------------- |
| **Branded commercial launch films &amp; motion UI** | `godly template product-launch`, [`examples/template-product-launch.mjs`](examples/template-product-launch.mjs) | Multi-shot camera director, frosted-glass KPI cards, kinetic headlines, native FLAC soundtrack |
| **Creative agency reels &amp; animated data/charts** | `godly template agency-motion-reel`, [`examples/template-agency-motion.mjs`](examples/template-agency-motion.mjs) | Glassmorphic cards, animated bar races, pill badges, audio waveforms, 3D backdrop sculptures |
| **Extruded 3D kinetic typography anthems** | `godly template kinetic-3d-brand`, [`examples/template-kinetic-brand.mjs`](examples/template-kinetic-brand.mjs) | Real 3D extruded bevel typography (`addText3D`), per-letter spring pop-in, whip-pan camera cuts |
| **Stylized 3D mascots &amp; creator intros** | `godly template character-brand-intro`, [`examples/readme-hero.mjs`](examples/readme-hero.mjs) | Articulated rigs, expressive posing, broadcast lower-thirds, synced synth sting |
| **Photorealistic luxury product &amp; optical glass reels** | [`examples/showcase-luxury.mjs`](examples/showcase-luxury.mjs), [`examples/showcase-orrery.mjs`](examples/showcase-orrery.mjs) | Flat TypedArray BVH, multi-core `--tiled` path tracing, GGX, Cauchy dispersion, à-trous denoiser |
| **Physics, kinetic sculptures &amp; procedural biology** | [`examples/showcase-kinetic.mjs`](examples/showcase-kinetic.mjs), [`examples/portrait.mjs`](examples/portrait.mjs) | Fixed-step XPBD cloth, fluid, curl-noise flow, IK, subsurface scattering &amp; procedural skin |
| **Agent-generated videos from JSON or RFC 6902 patches** | [`examples/scene.json`](examples/scene.json), [`examples/typed-scene.mjs`](examples/typed-scene.mjs) | JSON Schema validation, typed errors, deterministic patch replay, HTTP &amp; MCP servers |

## Quick start

Clone the repository and render a 24 fps branded video **with sound** or a multi-core path-traced 3D still right on your CPU — zero GPU, zero FFmpeg, zero browser required.

```bash
git clone https://github.com/QJMotsamai/GODLY-FRAMES.git
cd GODLY-FRAMES
npm test          # 85/85 deterministic core, tiled BVH, audio muxer & template tests
npm run doctor    # check runtime environment
```

### 1. Render a 24 FPS branded video WITH SOUND in one command

```bash
# List all plug-and-play branded templates
node src/cli/godly.mjs template --list

# Render a 24 fps commercial product launch film (H.264 video + native lossless FLAC audio, zero FFmpeg!)
node src/cli/godly.mjs template product-launch \
  --brand ACME --headline "SHIP IN 3D" --fps 24 --width 640 --height 360 \
  --out out/acme-launch.mp4

# Render an extruded 3D kinetic typography anthem with your own words
node src/cli/godly.mjs template kinetic-3d-brand \
  --brand ACME --words "BUILD,BOLD,BRANDS" --fps 24 \
  --out out/acme-kinetic.mp4
```

### 2. Render any scene with native audio (`--audio` or `--soundtrack`)

```bash
# Attach a procedural beat-synced studio soundtrack (launch | cyber | agency | playful)
node src/cli/godly.mjs video examples/template-agency-motion.mjs \
  --fps 24 --width 640 --height 360 --encoder h264 --soundtrack agency \
  --out out/agency-reel.mp4

# Or mux your own custom WAV voiceover / music track natively into H.264 MP4 (still zero FFmpeg!)
node src/cli/godly.mjs video examples/readme-hero.mjs \
  --fps 24 --encoder h264 --audio path/to/voiceover.wav \
  --out out/hero-voiced.mp4
```

### 3. Multi-core tiled CPU path tracing (bit-exact parallel speedup)

```bash
# Multi-core worker_threads tiled path tracing (bit-for-bit identical to single-threaded PathTracer)
node src/cli/godly.mjs still examples/readme-hero.mjs \
  --mode path --tiled --workers 4 --width 960 --height 540 --samples 16 --bounces 4 \
  --out out/hero-pathtraced.png

# Prove frame-for-frame cryptographic determinism (forward vs reverse SHA-256)
node src/cli/godly.mjs verify examples/readme-hero.mjs --frames 6 --width 160 --height 90 --mode raster
node src/cli/godly.mjs parity examples/readme-hero.mjs --frames 6 --width 160 --height 90 --mode raster
```

See [`docs/CLI.md`](docs/CLI.md) for every command and [`docs/DETERMINISM.md`](docs/DETERMINISM.md) for the mathematical replay guarantees.

## How It Works

Combine **3D scenes**, **extruded 3D typography**, **camera rigs**, **frosted-glass motion graphics**, and **native multi-track audio** in plain ESM JavaScript:

```js
import {
  Scene, Material, Light, planeGeometry,
  addText3D, dollyReveal, drawKineticHeadline, drawMetricCard,
  renderSoundtrack, renderStill, encodeVideo,
} from './src/index.js';
import { V } from './src/core/math.js';

const fps = 24, duration = 3, frames = fps * duration, width = 640, height = 360;
const gold = new Material({ albedo: [1, 0.82, 0.36], metallic: 0.5, roughness: 0.16, emission: [0.25, 0.15, 0.03] });
const cyan = new Material({ albedo: [0.2, 0.92, 1.0], emission: [0.3, 1.8, 2.6], roughness: 0.15 });

const rgbFrames = [];
for (let f = 0; f < frames; f++) {
  const time = f / fps;
  const scene = new Scene({ camera: dollyReveal(time / duration, { target: V(0, 1.2, 0) }), background: [0.01, 0.016, 0.036] });
  scene.add(planeGeometry(30, 30));
  addText3D(scene, 'GODLY', { material: gold, accentMaterial: cyan, height: 1.1, depth: 0.32, position: V(0, 1.25, 0) });
  scene.addLight(new Light({ type: 'area', position: V(-3.5, 4.5, 4), target: V(0, 1.2, 0), intensity: 320, radius: 1.6 }));

  const { rgb } = renderStill(scene.seek(time), { mode: 'raster', width, height, time });
  drawKineticHeadline(rgb, width, height, 'BUILT FOR CINEMA', width / 2, height - 92, time / 1.2, { size: 30, align: 'center' });
  drawMetricCard(rgb, width, height, { x: 24, y: 24, width: 170, height: 68, label: 'OUTPUT', value: '24 FPS + FLAC', progress: time });
  rgbFrames.push(rgb);
}

const audio = renderSoundtrack({ duration, style: 'launch', sampleRate: 44100 });
const mp4 = encodeVideo(rgbFrames, { format: 'mp4', encoder: 'h264', fps, width, height, audio });
```

Open [`src/templates/packs.js`](src/templates/packs.js) or any of the 10 runnable modules under [`examples/`](examples/) to explore complete branded commercial reels and path-traced 3D worlds.

## Why Godly Frames beats HTML-only video renderers

- **Branded motion graphics + real 3D in one engine.** Combine frosted glassmorphic UI cards, kinetic typography, animated charts, and broadcast lower-thirds directly on top of extruded 3D text, characters, and ray-traced optics.
- **Native H.264 video + lossless FLAC audio MP4 (zero FFmpeg).** Built-in pure-JS WAV decoder, multi-track `AudioTimeline` mixer with voiceover ducking, procedural studio soundtracks, RFC 9639 FLAC encoder, and two-track ISO-BMFF `avc1` + `fLaC`/`dfLa` MP4 muxer.
- **Fast multi-core CPU rendering.** Flat TypedArray BVH with front-to-back traversal + `worker_threads` tiled path tracing (`--tiled --workers N`) delivering bit-exact parallel speedups alongside a fast 24–30 fps deterministic rasterizer.
- **Built-in à-trous wavelet denoiser + cinema post-FX.** Clean path-traced frames at low sample counts, followed by mipmap Bloom, Vignette, cut flashes, and AgX / ACES Filmic tone mapping.
- **Cryptographic determinism.** `godly verify` and `godly parity` prove frame-exact reproducibility across forward/reverse seeks and multi-worker runs.
- **Native Agent APIs (MCP + HTTP).** First-class stdio MCP server and REST job queue so coding agents can generate, patch, verify, and download sound-enabled MP4 animations autonomously.

## Godly Frames vs HyperFrames

HyperFrames turns seekable HTML pages into MP4 video via headless Chrome and FFmpeg. Godly Frames delivers **commercial branded motion graphics, real 3D path tracing, and native sound-enabled MP4 encoding** with zero external binaries — while still supporting optional seekable HTML capture when you want both.

| Capability | **Godly Frames 2.0** | **HyperFrames** |
| ---------- | -------------------- | --------------- |
| **Core rendering engine** | **Multi-core Tiled CPU Path Tracer + 24 FPS Rasterizer + Native Motion-Graphics Engine** | Headless Chrome DOM/Canvas/WebGL capture |
| **Branded motion graphics &amp; 3D templates** | **Built-in one-command templates (`godly template`): product launch, agency reel, 3D kinetic type, mascot intro** | HTML/CSS templates + skills |
| **Photorealistic 3D lighting** | **Built-in GGX, glass refraction, Cauchy dispersion, SSS, mirror reflections, area shadows** | Depends on external Three.js / WebGL scenes inside HTML |
| **Native audio &amp; MP4 muxing** | **Pure-JS H.264/AVC + lossless FLAC audio MP4 (`avc1` + `fLaC`), WAV mixer &amp; studio synth — zero FFmpeg** | Requires FFmpeg + headless Chrome |
| **Denoising &amp; Cinema Post-FX** | **Built-in 4-level à-trous denoiser, Bloom, Vignette, AgX &amp; ACES tone mapping** | External shaders / CSS filters |
| **Physics &amp; Procedural Biology** | **Built-in XPBD cloth, fluid, curl-noise flow, IK, procedural skin/anatomy** | External JS libraries |
| **Deterministic proofs** | **Built-in `godly verify` (forward/reverse SHA-256) &amp; `godly parity` + bit-exact tiled workers** | Seek contract &amp; golden baselines |
| **Agent integration** | **Local MCP stdio server + REST HTTP render service + CLI** | Agent skills + CLI + cloud Studio |
| **Hosted web studio &amp; registry** | Local-first open-source core (no account or credits needed) | Hosted browser/desktop Studio, block registry &amp; paid cloud credits |

See [`docs/COMPARE.md`](docs/COMPARE.md) for the full technical matrix.

## The Godly Frames Stack

| Subsystem | Location | What it provides |
| --------- | -------- | ---------------- |
| **Branded Templates &amp; Motion Graphics** | [`src/templates/packs.js`](src/templates/packs.js), [`src/templates/motionGraphics.js`](src/templates/motionGraphics.js), [`src/templates/typography3d.js`](src/templates/typography3d.js), [`src/templates/cameras.js`](src/templates/cameras.js) | One-command branded reels, extruded 3D text, camera rigs, frosted glass panels, kinetic headlines, KPI cards, waveforms, lower-thirds |
| **Native Audio Engine** | [`src/audio/wav.js`](src/audio/wav.js), [`src/audio/flac.js`](src/audio/flac.js), [`src/audio/mixer.js`](src/audio/mixer.js), [`src/audio/synth.js`](src/audio/synth.js) | Pure-JS WAV codec, RFC 9639 FLAC encoder, multi-track `AudioTimeline` with voiceover ducking, beat-synced procedural studio soundtracks |
| **Tiled Path Tracer &amp; Flat BVH** | [`src/core/bvh.js`](src/core/bvh.js), [`src/core/pathtracer.js`](src/core/pathtracer.js), [`src/render/tiledPathTracer.js`](src/render/tiledPathTracer.js) | Cache-friendly TypedArray BVH, `worker_threads` tiled parallel rendering with bit-exact parity, GGX, dispersion, SSS, DOF |
| **Rasterizer &amp; Composer** | [`src/render/rasterizer.js`](src/render/rasterizer.js), [`src/render/composer.js`](src/render/composer.js), [`src/render/denoise.js`](src/render/denoise.js) | Fast 24–30 fps z-buffer rasterizer, à-trous wavelet denoiser, Bloom, Vignette, AgX/ACES |
| **Native Media Encoders** | [`src/render/mp4.js`](src/render/mp4.js), [`src/render/h264.js`](src/render/h264.js), [`src/render/gif.js`](src/render/gif.js), [`src/render/apng.js`](src/render/apng.js), [`src/render/png.js`](src/render/png.js) | Pure-JS two-track MP4 (`avc1` H.264 + `fLaC` audio, or MJPEG + `fLaC`), GIF89a, APNG, PNG, JPEG |
| **Scene Graph, Physics &amp; Biology** | [`src/core/scene.js`](src/core/scene.js), [`src/core/schema.js`](src/core/schema.js), [`src/phys/`](src/phys/), [`src/bio/`](src/bio/) | LBS/DQS skinning, JSON Schema + RFC 6902 patches, XPBD cloth, fluid, flow, IK, procedural skin/anatomy |
| **Verification, CLI &amp; Agent APIs** | [`src/core/verify.js`](src/core/verify.js), [`src/cli/godly.mjs`](src/cli/godly.mjs), [`src/agent/`](src/agent/) | Forward/reverse SHA-256 verification, `godly` CLI (`template`, `video`, `still`, `verify`), HTTP REST &amp; MCP stdio servers |

| Binary | Entry point | Purpose |
| ------ | ----------- | ------- |
| `godly` | `src/cli/godly.mjs` | `template`, `still`, `render`, `video`, `capture`, `validate`, `lint`, `verify`, `parity`, `check`, `doctor` |
| `godly-agent` | `src/cli/agent.mjs` | Start the `http` render job server or `mcp` stdio tool server |

> **Distribution note:** Godly Frames is distributed directly from this Git repository (not currently published to the public npm registry). Clone and run directly with Node.js 20+.

## Agent APIs

Godly Frames ships with both an **MCP stdio server** and an **HTTP render service** so any coding agent can render 3D scenes, check job status, and retrieve finished videos.

### MCP server (stdio)

```bash
export GODLY_ALLOWED_REPO_ROOTS="$PWD"
export GODLY_WORK_DIR="$PWD/.agent-work"
npm run agent:mcp
```

Exposes `render`, `get_job`, and `get_artifact` tools (with direct base64 artifact retrieval for stdio clients).

### HTTP render service

```bash
export GODLY_ALLOWED_REPO_ROOTS="$PWD"
export GODLY_WORK_DIR="$PWD/.agent-work"
npm run agent:http   # listens on 0.0.0.0:8124 (override with PORT / GODLY_AGENT_API_KEY)
```

```bash
curl -X POST http://127.0.0.1:8124/api/render \
  -H 'Content-Type: application/json' \
  -d '{
    "repo_path": "/absolute/path/to/GODLY-FRAMES",
    "entry": "examples/template-product-launch.mjs",
    "kind": "scene",
    "format": "mp4",
    "frames": 48,
    "width": 560,
    "height": 314,
    "async": true
  }'
```

Poll the returned `/api/jobs/:id` endpoint until completed, then download the rendered video from `/api/artifacts/:job/:file`.

## CPU & optional MAGI-1 scope

The entire built-in tiled path tracer, rasterizer, motion-graphics renderer, audio synthesizer/FLAC encoder, denoiser, biology, textures, physics, and native H.264 MP4 encoders run **100% on CPU**. Optional upstream reference code for MAGI-1 is included under `vendor/upstream/` alongside a deterministic chunk-scheduling adapter and CPU procedural fallback; **no MAGI-1 GPU weights are bundled, and native CPU inference of those weights is not claimed**.

## Documentation & Community

- [CLI Reference](docs/CLI.md) · [Architecture](docs/ARCHITECTURE.md) · [Workflow](docs/WORKFLOW.md)
- [Determinism](docs/DETERMINISM.md) · [Science &amp; Optics](docs/SCIENCE.md) · [Procedural Textures](docs/TEXTURES.md)
- [Honest Comparison Matrix](docs/COMPARE.md) · [Asset Provenance](docs/assets/README.md) · [Third-Party Notices](THIRD_PARTY.md)
- [Repository](https://github.com/QJMotsamai/GODLY-FRAMES) · [GitHub Issues](https://github.com/QJMotsamai/GODLY-FRAMES/issues)

## Licensing & Attribution

The original Godly Frames core is licensed under the **Apache License 2.0** ([`LICENSE`](LICENSE)). Optional vendored upstream references in `vendor/upstream/` retain their own original licenses (MIT, GPL, GPL-3.0-or-later, or Apache-2.0 — notably Dream Textures and Baku carry GPL terms, and MAGI-1 carries Apache-2.0 terms). Review [`THIRD_PARTY.md`](THIRD_PARTY.md) and [`docs/REPOS.md`](docs/REPOS.md) before redistributing a combined archive.

**Contributer: qophe junior motsamai**
