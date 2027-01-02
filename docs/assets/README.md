# Rendered Assets Provenance

Every animation in `docs/assets/` is a **real, deterministic render generated directly by Godly Frames on CPU** with zero external stock footage, zero Blender, zero GPU, and zero FFmpeg.

## 24 FPS Branded Motion-Graphics + 3D Reels (with Native FLAC Audio)

Rendered via `node scripts/render-branded-reels.mjs` using Godly Frames' plug-and-play template packs (`src/templates/packs.js`), anti-aliased motion-graphics compositor (`src/templates/motionGraphics.js`), extruded 3D typography (`src/templates/typography3d.js`), procedural studio synthesizer (`src/audio/synth.js`), and native pure-JS two-track **H.264/AVC (`avc1`) + lossless FLAC (`fLaC`/`dfLa`)** MP4 muxer (`src/render/mp4.js`).

| Asset | Template / Source | Resolution | FPS | Frames | MP4 Container | Audio |
| ----- | ----------------- | ---------- | --- | ------ | ------------- | ----- |
| `godly-frames-brand-launch.{webp,mp4}` | `product-launch` ([`examples/template-product-launch.mjs`](../../examples/template-product-launch.mjs)) | `560×314` | 24 | 84 | `mp4-h264-flac` (`avc1` + `fLaC`) | Synced launch soundtrack |
| `godly-frames-brand-agency.{webp,mp4}` | `agency-motion-reel` ([`examples/template-agency-motion.mjs`](../../examples/template-agency-motion.mjs)) | `480×270` | 24 | 77 | `mp4-h264-flac` (`avc1` + `fLaC`) | Synced agency synth |
| `godly-frames-brand-kinetic.{webp,mp4}` | `kinetic-3d-brand` ([`examples/template-kinetic-brand.mjs`](../../examples/template-kinetic-brand.mjs)) | `480×270` | 24 | 72 | `mp4-h264-flac` (`avc1` + `fLaC`) | Synced cyber soundtrack |
| `godly-frames-brand-creator.{webp,mp4}` | `character-brand-intro` ([`examples/template-character-brand.mjs`](../../examples/template-character-brand.mjs)) | `480×270` | 24 | 72 | `mp4-h264-flac` (`avc1` + `fLaC`) | Synced playful sting |

## CPU Monte Carlo Path-Traced 3D Worlds

Rendered via `node scripts/render-readme-animation.mjs` (GGX microfacets, glass refraction &amp; Cauchy dispersion, mirror reflections, soft area shadows, 4-level à-trous wavelet denoising, Bloom, and AgX tone mapping), muxed with Godly Frames' native H.264/AVC (`avc1`) encoder (`--encoder h264 --qp 22`).

| Asset | Source | Resolution | FPS | Frames | MP4 Container |
| ----- | ------ | ---------- | --- | ------ | ------------- |
| `godly-frames-hero.{webp,mp4}` | [`examples/readme-hero.mjs`](../../examples/readme-hero.mjs) | `560×314` | 10 | 30 | `mp4-h264` (`avc1`) |
| `godly-frames-showcase-luxury.{webp,mp4}` | [`examples/showcase-luxury.mjs`](../../examples/showcase-luxury.mjs) | `384×216` | 10 | 24 | `mp4-h264` (`avc1`) |
| `godly-frames-showcase-orrery.{webp,mp4}` | [`examples/showcase-orrery.mjs`](../../examples/showcase-orrery.mjs) | `384×216` | 10 | 24 | `mp4-h264` (`avc1`) |
| `godly-frames-showcase-kinetic.{webp,mp4}` | [`examples/showcase-kinetic.mjs`](../../examples/showcase-kinetic.mjs) | `384×216` | 10 | 24 | `mp4-h264` (`avc1`) |
| `godly-frames-showcase-monolith.{webp,mp4}` | [`examples/showcase-monolith.mjs`](../../examples/showcase-monolith.mjs) | `384×216` | 10 | 24 | `mp4-h264` (`avc1`) |
| `godly-frames-showcase-terrarium.{webp,mp4}` | [`examples/showcase-terrarium.mjs`](../../examples/showcase-terrarium.mjs) | `384×216` | 10 | 24 | `mp4-h264` (`avc1`) |
