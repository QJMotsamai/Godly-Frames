# Presentation Assets & Provenance

Every animated WebP, MP4, and still used by the root [`README.md`](../../README.md) is rendered directly from deterministic Godly Frames 3D scene modules under [`examples/`](../../examples/) using the built-in CPU Monte Carlo path tracer (`src/core/pathtracer.js`), à-trous wavelet denoiser (`src/render/denoise.js`), Bloom/Vignette/AgX composer (`src/render/composer.js`), and native MP4 encoder (`src/render/mp4.js`). No stock footage, external 3D renders, GPU, or FFmpeg binary was used.

## Path-Traced 3D README Hero & Showcase Reels

| Asset (Animated WebP + Native MP4) | Resolution / Frames | Samples / Bounces | Reproducible Scene Source |
| ---------------------------------- | ------------------- | ----------------- | ------------------------- |
| `godly-frames-hero.webp` / `.mp4` | 560×315 · 30f @ 10 fps (3.0s loop) | 8 spp · 4 bounces · denoised | [`examples/readme-hero.mjs`](../../examples/readme-hero.mjs) |
| `godly-frames-showcase-luxury.webp` / `.mp4` | 384×216 · 24f @ 10 fps (2.4s loop) | 6 spp · 4 bounces · denoised | [`examples/showcase-luxury.mjs`](../../examples/showcase-luxury.mjs) |
| `godly-frames-showcase-orrery.webp` / `.mp4` | 384×216 · 24f @ 10 fps (2.4s loop) | 6 spp · 4 bounces · denoised | [`examples/showcase-orrery.mjs`](../../examples/showcase-orrery.mjs) |
| `godly-frames-showcase-kinetic.webp` / `.mp4` | 384×216 · 24f @ 10 fps (2.4s loop) | 6 spp · 4 bounces · denoised | [`examples/showcase-kinetic.mjs`](../../examples/showcase-kinetic.mjs) |
| `godly-frames-showcase-monolith.webp` / `.mp4` | 384×216 · 24f @ 10 fps (2.4s loop) | 6 spp · 4 bounces · denoised | [`examples/showcase-monolith.mjs`](../../examples/showcase-monolith.mjs) |
| `godly-frames-showcase-terrarium.webp` / `.mp4` | 384×216 · 24f @ 10 fps (2.4s loop) | 6 spp · 4 bounces · denoised | [`examples/showcase-terrarium.mjs`](../../examples/showcase-terrarium.mjs) |

## Reproducing any reel

```bash
# 1. Render the path-traced PNG frame sequence on CPU
node scripts/render-readme-animation.mjs \
  --scene examples/readme-hero.mjs --mode path \
  --width 560 --height 315 --fps 10 --duration 3 --samples 8 --bounces 4 \
  --out out/hero-frames

# 2. Encode a browser-playable H.264/AVC MP4 natively (zero FFmpeg)
node src/cli/godly.mjs video out/hero-frames --fps 10 --format mp4 --encoder h264 --qp 22 --out docs/assets/godly-frames-hero.mp4
```

Additional legacy presentation assets (`godly-frames-cover.png`, `godly-frames-workflow.png`, `godly-frames-explainer.mp4`, `godly-frames-explainer.srt`, and still studies) are retained in this directory for reference.
