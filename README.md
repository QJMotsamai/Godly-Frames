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
  <img src="https://img.shields.io/badge/path%20tracer-CPU%20Monte%20Carlo-0ea5e9?style=flat" alt="CPU Monte Carlo path tracer">
  <img src="https://img.shields.io/badge/encoders-MP4%20%7C%20H.264%20%7C%20GIF%20%7C%20APNG-7c3aed?style=flat" alt="Built-in native video encoders">
  <img src="https://img.shields.io/badge/runtime%20deps-0-16a34a?style=flat" alt="Zero runtime dependencies">
</p>

<p align="center"><b>The open-source photorealistic 3D animation engine: path-trace, simulate, encode — on CPU.</b></p>

<p align="center">Write a 3D scene. Seek any frame. Render photorealistic MP4 — no GPU, no FFmpeg, no browser required.</p>

<p align="center">
  <a href="#quick-start"><img src="docs/readme/cta-quickstart.svg" height="52" alt="Render your first 3D film"></a>&nbsp;&nbsp;
  <a href="#made-with-godly-frames"><img src="docs/readme/cta-showcase.svg" height="52" alt="Watch the 3D Showcase"></a>
</p>

<p align="center">
  <a href="#quick-start">Quickstart</a> ·
  <a href="#made-with-godly-frames">Showcase</a> ·
  <a href="#how-it-works">Scene API</a> ·
  <a href="#godly-frames-vs-hyperframes">vs HyperFrames</a> ·
  <a href="#agent-apis">Agent MCP & HTTP</a> ·
  <a href="docs/CLI.md">CLI Docs</a> ·
  <a href="https://github.com/QJMotsamai/GODLY-FRAMES/issues">Issues</a>
</p>

<p align="center">
  <a href="docs/assets/godly-frames-hero.mp4">
    <img src="docs/assets/godly-frames-hero.webp" width="820" alt="Godly Frames CPU Monte Carlo path-traced 3D character animation: glossy porcelain studio droid waving and blinking over a mirror obsidian turntable with refracting crystal glass and 24K gold orbs">
  </a>
</p>
<p align="center">
  <sub><b>100% rendered on CPU by Godly Frames' Monte Carlo path tracer</b> — GGX microfacets, glass refraction &amp; Cauchy dispersion, mirror reflections, soft area-light shadows, à-trous wavelet denoising, Bloom &amp; AgX tone mapping · <a href="docs/assets/godly-frames-hero.mp4">Watch MP4</a> · <a href="examples/readme-hero.mjs">Inspect scene source</a></sub>
</p>

Godly Frames is a free, open-source (**Apache 2.0**) deterministic **3D animation, path-tracing, and video engine** for people and AI agents. While HTML-first tools like HyperFrames animate flat web pages inside headless Chrome, Godly Frames renders **real physically based 3D worlds** — stylized Pixar-style characters, refractive crystal glass, brushed 24K gold, volumetric-style architectural portals, physics simulations, and procedural biology — directly on your CPU with **zero runtime dependencies**.

The contract is mathematical: **the same frame number always produces the exact same pixels**, forward or in reverse, verified by SHA-256 replay hashes (`godly verify`) and seek-order parity checks (`godly parity`). Native **MP4 (MJPEG or pure-JS H.264), GIF, APNG, PNG, and JPEG** encoders are built right in — so you can go from JavaScript or JSON to a finished video without installing a GPU driver, Blender, Chrome, or FFmpeg.

**Contributer: qophe junior motsamai**

## Four ways to use it

|                                      | Best for                                                                                                                                             | Start                                                                                          |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| **Local CLI (`godly`)**              | Path-traced or rasterized stills, PNG sequences, and native MP4 / H.264 / GIF / APNG video straight from `.mjs` scenes or typed JSON.                | `git clone https://github.com/QJMotsamai/GODLY-FRAMES.git && cd GODLY-FRAMES && npm run doctor` |
| **AI coding agents (MCP & HTTP)**    | Letting Claude Code, Codex, Cursor, or custom agent pipelines submit async 3D render jobs, poll status, and retrieve finished MP4/GIF artifacts.     | `npm run agent:mcp` (stdio) or `npm run agent:http` (`0.0.0.0:8124`)                           |
| **JavaScript 3D Scene API**          | Authoring custom 3D scenes, characters, rigs, PBR/glass materials, cloth/fluid/IK physics, and post-processing pipelines in plain ESM JavaScript.    | [`examples/readme-hero.mjs`](examples/readme-hero.mjs) · [How It Works](#how-it-works)         |
| **Seekable HTML capture (optional)** | Motion graphics, UI demos, and decks when you *also* want HyperFrames-style seekable HTML/CSS/JS capture in the same toolchain.                      | [`examples/repo-showcase.html`](examples/repo-showcase.html) · [CLI Capture](docs/CLI.md)      |

Zero runtime npm dependencies. Works out of the box on **Node.js 20+** on Linux, macOS, and Windows. Playwright/Chromium capture and FFmpeg masters are optional adapters, never prerequisites.

## Made with Godly Frames

Every animation below is a **live, seamless 3D render produced directly by Godly Frames' built-in CPU Monte Carlo path tracer** — real ray-traced reflections, refractions, global illumination, soft shadows, à-trous denoising, Bloom, and AgX tone mapping. **Zero stock footage. Zero Blender. Zero GPU.**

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

<p align="center"><sub>Click any animation to open its native MP4 render, or click <code>source</code> to inspect the deterministic JavaScript scene that generated it.</sub></p>

## What you can make

| What you want to render | Included example | Engine capabilities behind it |
| ----------------------- | ---------------- | ----------------------------- |
| **Stylized & Pixar-style 3D character animation** | [`examples/readme-hero.mjs`](examples/readme-hero.mjs), [`examples/character.mjs`](examples/character.mjs) | Articulated rigs, skinning, procedural anatomy/skin, expressive posing, camera moves |
| **Photorealistic luxury product & optical glass reels** | [`examples/showcase-luxury.mjs`](examples/showcase-luxury.mjs), [`examples/showcase.mjs`](examples/showcase.mjs) | GGX microfacets, metallic/clearcoat, refractive transmission, Cauchy dispersion, softboxes |
| **Miniature 3D worlds, dioramas & sci-fi sequences** | [`examples/showcase-orrery.mjs`](examples/showcase-orrery.mjs), [`examples/showcase-terrarium.mjs`](examples/showcase-terrarium.mjs), [`examples/showcase-monolith.mjs`](examples/showcase-monolith.mjs) | Area/point/emissive lighting, BVH ray acceleration, mirror floors, Bloom & AgX tone mapping |
| **Physics, kinetic sculptures & particle/cloth/fluid sims** | [`examples/showcase-kinetic.mjs`](examples/showcase-kinetic.mjs), [`examples/simulation.mjs`](examples/simulation.mjs) | Fixed-step deterministic simulation, XPBD/PBD cloth, curl-noise flow, grid fluids, IK |
| **Photorealistic portraits & procedural biology** | [`examples/portrait.mjs`](examples/portrait.mjs) | Subsurface scattering (SSS), hemoglobin Beer-Lambert absorption, pores, veins, iris fibers |
| **Motion graphics & seekable HTML compositions** | [`examples/motion-graphic.mjs`](examples/motion-graphic.mjs), [`examples/repo-showcase.html`](examples/repo-showcase.html) | Springs, timelines, shot direction, optional Chromium capture + native encoders |
| **Agent-generated videos from JSON or RFC 6902 patches** | [`examples/scene.json`](examples/scene.json), [`examples/typed-scene.mjs`](examples/typed-scene.mjs) | JSON Schema validation, typed errors, deterministic patch replay, HTTP & MCP servers |

## Quick start

Clone the repository and render a photorealistic path-traced 3D still or MP4 right on your CPU — no GPU, no FFmpeg, and no browser download needed.

```bash
git clone https://github.com/QJMotsamai/GODLY-FRAMES.git
cd GODLY-FRAMES
npm test          # verify deterministic core & encoders
npm run doctor    # check runtime environment
```

### Render a photorealistic path-traced 3D still

```bash
node scripts/render-frame.mjs examples/readme-hero.mjs \
  --mode path --width 960 --height 540 --samples 16 --bounces 4 \
  --out out/hero-pathtraced.png
```

### Render a complete 3D animation to native MP4 (zero FFmpeg)

```bash
# Fast deterministic raster preview (renders in seconds)
node src/cli/godly.mjs video examples/readme-hero.mjs \
  --mode raster --width 640 --height 360 --fps 12 --duration 3 \
  --format mp4 --out out/hero-fast.mp4

# Full photorealistic CPU Monte Carlo path-traced sequence + native MP4
node scripts/render-readme-animation.mjs \
  --scene examples/readme-hero.mjs --mode path \
  --width 560 --height 315 --fps 10 --duration 3 --samples 8 --bounces 4 \
  --out out/hero-frames

node src/cli/godly.mjs video out/hero-frames --fps 10 --format mp4 --out out/hero-pathtraced.mp4

# Pure-JavaScript H.264/AVC MP4 track (still zero FFmpeg)
node src/cli/godly.mjs video out/hero-frames --fps 10 --format mp4 --encoder h264 --out out/hero-h264.mp4
```

### Prove frame-for-frame determinism

```bash
# Renders forward and in reverse through fresh scene instances, asserting identical SHA-256 hashes
node src/cli/godly.mjs verify examples/readme-hero.mjs --frames 6 --width 160 --height 90 --mode raster

# Verifies seek-order & parallel worker parity
node src/cli/godly.mjs parity examples/readme-hero.mjs --frames 6 --width 160 --height 90 --mode raster
```

See [`docs/CLI.md`](docs/CLI.md) for every command and [`docs/DETERMINISM.md`](docs/DETERMINISM.md) for the mathematical replay guarantees.

## How It Works

Every scene is a pure, deterministic JavaScript function of `time` (or a validated JSON scene document). Godly Frames builds a BVH over the world-space geometry, traces rays with low-discrepancy R2/Halton sampling (or z-buffer rasterizes for fast previews), runs an edge-preserving **à-trous wavelet denoiser**, composites **Bloom & Vignette**, tone-maps through **AgX**, and encodes straight to **MP4 / H.264 / GIF / APNG / PNG**.

```js
import { Scene, Camera, Mesh, Material, Light, sphereGeometry, planeGeometry } from './src/core/scene.js';
import { V, Mat4, TAU } from './src/core/math.js';

export function createScene({ time = 0 } = {}) {
  const u = (time / 3) * TAU;
  const scene = new Scene({
    camera: new Camera({ position: V(Math.sin(u) * 4.5, 1.8, Math.cos(u) * 4.5), target: V(0, 1, 0), fov: 34 }),
    background: [0.01, 0.016, 0.036],
    envIntensity: 0.35,
  });

  // Mirror-gloss obsidian floor
  scene.add(new Mesh(planeGeometry(30, 30), new Material({
    albedo: [0.02, 0.025, 0.04], metallic: 0.5, roughness: 0.08, coat: 1.0,
  })));

  // Refracting crystal glass sphere with Cauchy spectral dispersion
  const crystal = new Mesh(sphereGeometry(0.65, 24, 32), new Material({
    albedo: [0.99, 0.995, 1.0], roughness: 0.015, transmission: 0.97, ior: 1.54, dispersion: 0.06,
  }));
  crystal.transform = Mat4.translation(0, 1.0 + Math.sin(u) * 0.12, 0);
  scene.add(crystal);

  scene.addLight(new Light({
    type: 'area', position: V(-3.5, 4.5, 3.8), target: V(0, 1, 0), color: [1, 0.85, 0.62], intensity: 360, radius: 1.6,
  }));
  return scene.seek(time);
}
```

Open any of the 6 showcase modules under [`examples/`](examples/) to see full multi-material lighting, character rigs, and seamless loops.

## Why Godly Frames beats HTML-only video renderers

- **True physically based 3D, not CSS workarounds.** Real ray-traced glass refraction, Cauchy dispersion, mirror reflections, soft area-light shadows, subsurface scattering, and global illumination — impossible to fake convincingly with DOM layers.
- **Photorealistic OR stylized — same engine.** Render Pixar-style characters, Monument-Valley dioramas, luxury commercial glass & gold, or cyberpunk architecture from one compact codebase.
- **Zero-dependency CPU core.** No GPU, no CUDA, no Blender installation, no headless Chrome, and no FFmpeg required for the full 3D-to-MP4 pipeline.
- **Built-in à-trous wavelet denoiser + cinema post-FX.** Clean path-traced frames at low sample counts, followed by mipmap Bloom, Vignette, and AgX / ACES Filmic tone mapping.
- **Cryptographic determinism.** `godly verify` and `godly parity` prove frame-exact reproducibility across forward/reverse seeks and multi-worker runs.
- **Built-in native media encoders.** Pure-JavaScript MP4 (MJPEG & H.264/AVC), GIF, APNG, PNG, and JPEG encoders included out of the box.
- **Native Agent APIs (MCP + HTTP).** First-class stdio MCP server and REST job queue so coding agents can generate, patch, verify, and download 3D animations autonomously.

## Godly Frames vs HyperFrames

HyperFrames turns seekable HTML pages into MP4 video via headless Chrome and FFmpeg. Godly Frames is built for **true photorealistic and stylized 3D animation** — while still supporting optional seekable HTML capture when you want both in one engine.

| Capability | **Godly Frames 2.0** | **HyperFrames** |
| ---------- | -------------------- | --------------- |
| **Core rendering engine** | **Native CPU Monte Carlo Path Tracer + Z-Buffer Rasterizer** | Headless Chrome DOM/Canvas/WebGL capture |
| **Photorealistic 3D lighting** | **Built-in GGX, glass refraction, dispersion, SSS, mirror reflections, area shadows** | Depends on external Three.js / WebGL scenes inside HTML |
| **Denoising & Cinema Post-FX** | **Built-in 4-level à-trous denoiser, Bloom, Vignette, AgX & ACES tone mapping** | External shaders / CSS filters |
| **Physics & Procedural Biology** | **Built-in XPBD cloth, fluid, curl-noise flow, IK, procedural skin/anatomy** | External JS libraries |
| **Zero-dependency MP4 / H.264** | **Yes — native pure-JS MP4 (MJPEG & H.264), GIF, APNG, PNG encoders** | Requires FFmpeg + headless Chrome |
| **Deterministic proofs** | **Built-in `godly verify` (forward/reverse SHA-256) & `godly parity` harness** | Seek contract & golden baselines |
| **Typed scene & patch API** | **JSON Schema validation + RFC 6902 scene patches** | HTML files + skills |
| **Agent integration** | **Local MCP stdio server + REST HTTP render service + CLI** | Agent skills + CLI + cloud Studio |
| **Hosted web studio & registry** | Local-first open-source core (no account or credits needed) | Hosted browser/desktop Studio, block registry & paid cloud credits |

**The bottom line:** if you want a hosted drag-and-drop web video editor for social clips and captions, HyperFrames Studio is built for that. If you want **genuinely photorealistic or stylized 3D animation, real ray-traced optics, physics, cryptographic determinism, and zero-dependency local/agent rendering with no cloud credits**, Godly Frames beats it hands down. See [`docs/COMPARE.md`](docs/COMPARE.md) for the full technical matrix.

## The Godly Frames Stack

| Subsystem | Location | What it provides |
| --------- | -------- | ---------------- |
| **Path Tracer & BVH** | [`src/core/pathtracer.js`](src/core/pathtracer.js), [`src/core/bvh.js`](src/core/bvh.js) | Monte Carlo ray tracing, GGX, NEE, Cauchy dispersion, Beer-Lambert absorption, SSS, caustics, DOF |
| **Rasterizer & Composer** | [`src/render/rasterizer.js`](src/render/rasterizer.js), [`src/render/composer.js`](src/render/composer.js), [`src/render/denoise.js`](src/render/denoise.js) | Fast deterministic z-buffer rasterizer, à-trous wavelet denoiser, Bloom, Vignette, AgX/ACES |
| **Scene Graph & Schema** | [`src/core/scene.js`](src/core/scene.js), [`src/core/schema.js`](src/core/schema.js), [`src/core/patch.js`](src/core/patch.js) | Cameras, lights, geometries, LBS/DQS skinning, JSON Schema validation, RFC 6902 patches |
| **Physics & Biology** | [`src/phys/`](src/phys/), [`src/bio/`](src/bio/) | XPBD/PBD cloth, grid fluid, curl-noise flow, IK, procedural skin profiles, pores, veins, iris |
| **Direction & Motion** | [`src/director/`](src/director/), [`src/core/timeline.js`](src/core/timeline.js) | Shot specs, camera moves, clip timelines, easing, spring physics |
| **Native Encoders** | [`src/render/mp4.js`](src/render/mp4.js), [`src/render/h264.js`](src/render/h264.js), [`src/render/gif.js`](src/render/gif.js), [`src/render/apng.js`](src/render/apng.js), [`src/render/png.js`](src/render/png.js) | Pure-JavaScript MP4 (MJPEG & H.264), GIF89a, APNG, PNG, and JPEG encoding |
| **Verification Harness** | [`src/core/verify.js`](src/core/verify.js), [`src/render/parity.js`](src/render/parity.js) | Forward/reverse SHA-256 frame verification and worker/seek parity checks |
| **CLI & Agent Servers** | [`src/cli/godly.mjs`](src/cli/godly.mjs), [`src/cli/agent.mjs`](src/cli/agent.mjs), [`src/agent/`](src/agent/) | `godly` CLI, `godly-agent` HTTP REST API, and stdio MCP server |
| **Optional Adapters** | [`src/render/capture.js`](src/render/capture.js), [`integrations/`](integrations/) | Seekable Chromium HTML capture, optional FFmpeg H.264 masters, upstream references |

| Binary | Entry point | Purpose |
| ------ | ----------- | ------- |
| `godly` | `src/cli/godly.mjs` | `still`, `render`, `video`, `capture`, `validate`, `lint`, `verify`, `parity`, `check`, `doctor` |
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
    "entry": "examples/readme-hero.mjs",
    "kind": "scene",
    "format": "mp4",
    "frames": 24,
    "width": 560,
    "height": 315,
    "async": true
  }'
```

Poll the returned `/api/jobs/:id` endpoint until completed, then download the rendered video from `/api/artifacts/:job/:file`.

## CPU & optional MAGI-1 scope

The entire built-in path tracer, rasterizer, denoiser, biology, textures, physics, and native video encoders run **100% on CPU**. Optional upstream reference code for MAGI-1 is included under `vendor/upstream/` alongside a deterministic chunk-scheduling adapter and CPU procedural fallback; **no MAGI-1 GPU weights are bundled, and native CPU inference of those weights is not claimed**.

## Documentation & Community

- [CLI Reference](docs/CLI.md) · [Architecture](docs/ARCHITECTURE.md) · [Workflow](docs/WORKFLOW.md)
- [Determinism](docs/DETERMINISM.md) · [Science & Optics](docs/SCIENCE.md) · [Procedural Textures](docs/TEXTURES.md)
- [Honest Comparison Matrix](docs/COMPARE.md) · [Asset Provenance](docs/assets/README.md) · [Third-Party Notices](THIRD_PARTY.md)
- [Repository](https://github.com/QJMotsamai/GODLY-FRAMES) · [GitHub Issues](https://github.com/QJMotsamai/GODLY-FRAMES/issues)

## Licensing & Attribution

The original Godly Frames core is licensed under the **Apache License 2.0** ([`LICENSE`](LICENSE)). Optional vendored upstream references in `vendor/upstream/` retain their own original licenses (MIT, GPL, GPL-3.0-or-later, or Apache-2.0 — notably Dream Textures and Baku carry GPL terms, and MAGI-1 carries Apache-2.0 terms). Review [`THIRD_PARTY.md`](THIRD_PARTY.md) and [`docs/REPOS.md`](docs/REPOS.md) before redistributing a combined archive.

**Contributer: qophe junior motsamai**
