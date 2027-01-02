#!/usr/bin/env node
/** Godly Frames command line: still, render, check and doctor. */
import { pathToFileURL } from 'node:url';
import { resolve, dirname } from 'node:path';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';

const args = process.argv.slice(2);
const command = args.shift() || 'doctor';
const options = {};
const positional = [];
for (let i = 0; i < args.length; i++) {
  const arg = args[i];
  if (arg.startsWith('--')) {
    const key = arg.slice(2);
    const value = args[i + 1] && !args[i + 1].startsWith('--') ? args[++i] : true;
    options[key] = value;
  } else positional.push(arg);
}
const number = (key, fallback) => options[key] === undefined ? fallback : Number(options[key]);
const bool = key => options[key] === true || options[key] === 'true';

async function loadScene(source) {
  if (!source) throw new Error('Supply a scene module or JSON file');
  const path = resolve(source);
  if (path.endsWith('.json')) {
    const { sceneFromJSON } = await import('../director/director.js');
    return sceneFromJSON(JSON.parse(readFileSync(path, 'utf8')));
  }
  const module = await import(pathToFileURL(path).href);
  if (typeof module.createScene === 'function') return module.createScene({ time: number('time', 0) });
  if (module.default?.createScene) return module.default.createScene({ time: number('time', 0) });
  if (module.scene) return module.scene;
  if (module.default) return module.default;
  throw new Error(`Scene module ${source} must export createScene(), scene, or default`);
}

/**
 * Resolve a scene source for the verify/parity/video pipelines:
 * a JSON object (validated downstream) or a (time, frame) => scene factory.
 * Fresh scene instances per call keep every pipeline replay-safe.
 */
async function resolveSceneSource(source) {
  const path = resolve(source);
  if (path.endsWith('.json')) return JSON.parse(readFileSync(path, 'utf8'));
  const module = await import(pathToFileURL(path).href);
  const factory = (time, frame) => {
    if (typeof module.createScene === 'function') return module.createScene({ time, frame }).seek(time);
    if (module.default?.createScene === 'function') return module.default.createScene({ time, frame }).seek(time);
    const scene = module.scene || module.default;
    if (!scene) throw new Error(`Scene module ${source} must export createScene(), scene, or default`);
    return scene.seek(time);
  };
  // Tagged so `godly parity` can hand the module path to a worker thread
  // (workers import the file themselves; they cannot see a closure).
  factory.modulePath = path;
  return factory;
}

async function main() {
  if (command === 'doctor') {
    const { textureCatalog } = await import('../render/textures.js');
    const ffmpeg = spawnSync('which', ['ffmpeg'], { encoding: 'utf8' }).stdout.trim();
    console.log(JSON.stringify({
      name: 'Godly Frames', node: process.version, platform: process.platform,
      version: '2.0.0',
      cpu: true, gpuRequired: false, ffmpeg: ffmpeg || null,
      nativeEncoding: { mp4: true, h264: true, gif: true, apng: true, png: true, note: 'MP4 (MJPEG or native H.264) muxed natively; ffmpeg optional for H.264 masters' },
      textures: textureCatalog().length,
      optionalAdapters: ['react-postprocessing', 'claude-animation-skills', 'motion-design-skill', 'face-3d-skill', 'dream-textures', 'baku', 'MAGI-1'],
      magiNote: 'MAGI-1 weights are not bundled; full model inference/training requires compatible hardware. CPU fallback is procedural.',
    }, null, 2));
    return;
  }
  if (command === 'check') {
    const scene = await loadScene(positional[0]);
    scene.seek(number('time', 0));
    const triangles = scene.bake().length;
    console.log(JSON.stringify({ ok: true, scene: positional[0], meshes: scene.meshes.length, lights: scene.lights.length, triangles }, null, 2));
    return;
  }
  if (command === 'still') {
    const { renderStill } = await import('../render/engine.js');
    const output = resolve(options.out || 'out/still.png');
    const width = number('width', 320), height = number('height', 180);
    const time = number('time', 0), frame = number('frame', 0);
    const mode = options.mode || 'path';
    let result;
    if ((bool('tiled') || options.workers !== undefined) && mode === 'path' && positional[0] && !positional[0].endsWith('.json')) {
      const { renderTiledFrame } = await import('../render/tiledPathTracer.js');
      const { compose, toRGB } = await import('../render/composer.js');
      const { encodePng } = await import('../render/png.js');
      const tiled = await renderTiledFrame({
        modulePath: resolve(positional[0]),
        width, height, time, frame,
        samples: number('samples', 8), maxBounces: number('bounces', 5),
        workers: options.workers ? Number(options.workers) : undefined,
        tileSize: number('tile-size', 64),
      });
      const rgb = toRGB(compose(tiled.linear, width, height, { exposure: number('exposure', 1), toneMapping: options.tone || 'agx', effects: [] }), width, height);
      result = { width, height, rgb, png: encodePng(width, height, rgb), workers: tiled.workers, tiles: tiled.tiles };
    } else {
      const scene = await loadScene(positional[0]);
      result = renderStill(scene, {
        time, frame, width, height,
        samples: number('samples', 8), mode, maxBounces: number('bounces', 5),
        exposure: number('exposure', 1), toneMapping: options.tone || 'agx', effects: [],
      });
    }
    mkdirSync(dirname(output), { recursive: true }); writeFileSync(output, result.png);
    console.log(`Wrote ${output} (${result.width}x${result.height})`);
    return;
  }
  if (command === 'capture') {
    const { captureHtmlSequence } = await import('../render/capture.js');
    const source = positional[0];
    if (!source) throw new Error('Supply an HTML composition to capture');
    const fps = number('fps', 10), duration = number('duration', 1);
    const result = await captureHtmlSequence({
      composition: resolve(source),
      outputDirectory: resolve(options.out || 'out/capture'),
      width: number('width', 320), height: number('height', 180),
      fps, duration, frames: number('frames', Math.round(fps * duration)),
      executablePath: options.browser || process.env.GODLY_BROWSER_PATH || process.env.CHROME_PATH || process.env.PUPPETEER_EXECUTABLE_PATH,
      tempRoot: options.temp || process.env.GODLY_TMPDIR || process.env.TMPDIR,
      serveRoot: options['serve-root'] ? resolve(options['serve-root']) : undefined,
      noSandbox: bool('no-sandbox') || process.env.GODLY_NO_SANDBOX === '1',
      protocolTimeoutMs: number('protocol-timeout', 15000),
    });
    const { frameTimings, ...summary } = result;
    console.log(JSON.stringify(summary, null, 2));
    return;
  }
  if (command === 'render') {
    const { renderSequence, renderGifSequence } = await import('../render/engine.js');
    const source = positional[0];
    const path = resolve(source);
    const isJSON = path.endsWith('.json');
    const module = isJSON ? null : await import(pathToFileURL(path).href);
    const { sceneFromJSON } = isJSON ? await import('../director/director.js') : {};
    const factory = isJSON
      ? (time) => sceneFromJSON(JSON.parse(readFileSync(path, 'utf8'))).seek(time)
      : (time, frame) => {
          if (typeof module.createScene === 'function') return module.createScene({ time, frame }).seek(time);
          if (module.default?.createScene) return module.default.createScene({ time, frame }).seek(time);
          const scene = module.scene || module.default;
          if (!scene) throw new Error('Scene module must export createScene(), scene, or default');
          return scene.seek(time);
        };
    const fps = number('fps', 30), duration = number('duration', 2), frames = number('frames', Math.round(fps * duration));
    const outputDirectory = resolve(options.out || 'out/frames');
    const width = number('width', 160), height = number('height', 90);
    const renderOptions = {
      fps, duration, frames, outputDirectory, width, height,
      samples: number('samples', 2), mode: options.mode || 'raster', maxBounces: number('bounces', 4),
      exposure: number('exposure', 1), toneMapping: options.tone || 'agx',
    };
    const wantsGif = options.gif !== undefined;
    const gifPath = wantsGif ? resolve(typeof options.gif === 'string' ? options.gif : 'out/godly-frames.gif') : null;
    const rendered = wantsGif
      ? renderGifSequence(factory, { ...renderOptions, outputPath: gifPath })
      : { results: renderSequence(factory, renderOptions) };
    const results = rendered.results;
    const manifest = { source, fps, duration, frames: results.length, width, height, outputDirectory, gif: gifPath };
    writeFileSync(`${outputDirectory}/manifest.json`, JSON.stringify(manifest, null, 2));
    let video = null;
    const ffmpeg = spawnSync('which', ['ffmpeg'], { encoding: 'utf8' }).stdout.trim();
    const wantsVideo = options.video !== undefined || bool('encode-video');
    if (ffmpeg && wantsVideo) {
      video = resolve(typeof options.video === 'string' ? options.video : 'out/godly-frames.mp4'); mkdirSync(dirname(video), { recursive: true });
      await new Promise((resolvePromise, reject) => {
        const child = spawn(ffmpeg, ['-y', '-framerate', String(fps), '-i', `${outputDirectory}/frame-%05d.png`, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', video], { stdio: 'inherit' });
        child.on('error', reject); child.on('close', code => code === 0 ? resolvePromise() : reject(new Error(`ffmpeg exited ${code}`)));
      });
    }
    console.log(JSON.stringify({ ...manifest, video, note: video ? null : 'PNG sequence written. Use --gif for a dependency-free GIF, --format mp4 via `godly video`, or install ffmpeg and rerun with --video.' }, null, 2));
    return;
  }
  if (command === 'validate') {
    const { validateSceneJSON, formatIssues } = await import('../core/schema.js');
    const file = positional[0];
    if (!file) throw new Error('Supply a scene JSON file to validate');
    const data = JSON.parse(readFileSync(resolve(file), 'utf8'));
    const issues = validateSceneJSON(data);
    const errors = issues.filter(i => i.severity === 'error');
    console.log(JSON.stringify({ ok: errors.length === 0, file, errors: errors.length, warnings: issues.length - errors.length, issues, formatted: formatIssues(issues) }, null, 2));
    if (errors.length) process.exitCode = 1;
    return;
  }
  if (command === 'patch') {
    const { applyPatch } = await import('../core/patch.js');
    const { validateSceneJSON, formatIssues } = await import('../core/schema.js');
    const [sceneFile, patchFile] = positional;
    if (!sceneFile || !patchFile) throw new Error('Usage: godly patch <scene.json> <patch.json> [-o out.json]');
    const scene = JSON.parse(readFileSync(resolve(sceneFile), 'utf8'));
    const patch = JSON.parse(readFileSync(resolve(patchFile), 'utf8'));
    try {
      const { scene: next, applied } = applyPatch(scene, patch);
      const out = resolve(options.out || 'out/patched-scene.json');
      mkdirSync(dirname(out), { recursive: true });
      writeFileSync(out, `${JSON.stringify(next, null, 2)}\n`);
      const issues = validateSceneJSON(next);
      console.log(JSON.stringify({ ok: true, applied: applied.length, out, remainingWarnings: issues.length, issues: formatIssues(issues) }, null, 2));
    } catch (error) {
      console.log(JSON.stringify({ ok: false, error: error.message, index: error.index ?? null, issues: error.issues?.length ? formatIssues(error.issues) : undefined }, null, 2));
      process.exitCode = 1;
    }
    return;
  }
  if (command === 'lint') {
    const { lintComposition, parseComposition } = await import('../composition/index.js');
    const file = positional[0];
    if (!file) throw new Error('Supply an HTML composition to lint');
    const html = readFileSync(resolve(file), 'utf8');
    const { issues, manifest } = lintComposition(html);
    const errors = issues.filter(i => i.severity === 'error');
    console.log(JSON.stringify({ ok: errors.length === 0, file, manifest, issues, errors: errors.length }, null, 2));
    if (errors.length) process.exitCode = 1;
    return;
  }
  if (command === 'verify') {
    const { buildReplayManifest, compareWithGolden } = await import('../core/verify.js');
    const source = positional[0];
    if (!source) throw new Error('Supply a scene JSON or .mjs module to verify');
    const sceneSource = await resolveSceneSource(source);
    const manifest = buildReplayManifest({
      source: sceneSource,
      fps: number('fps', 24), frames: number('frames', 8),
      render: {
        mode: options.mode || 'raster', width: number('width', 160), height: number('height', 90),
        samples: number('samples', 4), toneMapping: options.tone || 'agx',
      },
    });
    let goldenResult = null;
    if (options.golden) {
      const golden = JSON.parse(readFileSync(resolve(options.golden), 'utf8'));
      goldenResult = compareWithGolden(manifest, golden);
    }
    const outPath = options.out ? resolve(options.out) : null;
    if (outPath) { mkdirSync(dirname(outPath), { recursive: true }); writeFileSync(outPath, `${JSON.stringify(manifest, null, 2)}\n`); }
    const ok = manifest.seekOrderIndependent && (!goldenResult || goldenResult.ok);
    console.log(JSON.stringify({ ok, manifest, goldenResult, out: outPath }, null, 2));
    if (!ok) process.exitCode = 1;
    return;
  }
  if (command === 'parity') {
    const { parityReport } = await import('../render/parity.js');
    const source = positional[0];
    if (!source) throw new Error('Supply a scene JSON or .mjs module');
    const sceneSource = await resolveSceneSource(source);
    const report = await parityReport({
      source: sceneSource, frames: number('frames', 4), fps: number('fps', 24),
      workers: number('workers', 2),
      render: { mode: options.mode || 'raster', width: number('width', 160), height: number('height', 90), samples: number('samples', 2) },
    });
    console.log(JSON.stringify(report, null, 2));
    if (!report.pass) process.exitCode = 1;
    return;
  }
  if (command === 'video') {
    const { encodeVideo, inspectMp4, encodeWithFfmpeg } = await import('../render/encoders.js');
    const { decodePng } = await import('../render/png.js');
    const { createHash } = await import('node:crypto');
    const { readdirSync } = await import('node:fs');
    const input = positional[0];
    if (!input) throw new Error('Supply a scene (.json/.mjs) or a directory of frame-*.png files');
    const fps = number('fps', 30);
    const format = options.format || 'mp4';
    const out = resolve(options.out || `out/godly-frames.${format}`);
    mkdirSync(dirname(out), { recursive: true });
    let rgbFrames = [], width = number('width', 0) || undefined, height = number('height', 0) || undefined;
    const inputPath = resolve(input);
    const isScene = /\.(json|mjs|js)$/.test(inputPath);
    let sceneModule = null;
    if (isScene) {
      const { renderStill } = await import('../render/engine.js');
      const useTiled = (bool('tiled') || options.workers !== undefined) && (options.mode || 'raster') === 'path' && !inputPath.endsWith('.json');
      let sceneSource = await resolveSceneSource(input);
      if (!inputPath.endsWith('.json')) sceneModule = await import(pathToFileURL(inputPath).href);
      if (typeof sceneSource !== 'function') {
        const { sceneFromJSON } = await import('../director/director.js');
        const spec = sceneSource;
        sceneSource = (time, frame) => sceneFromJSON(spec).seek(time);
      }
      const durationSec = number('duration', sceneModule?.DURATION ?? 2);
      const frames = number('frames', Math.round(fps * durationSec));
      const w = number('width', 320), h = number('height', 180);
      if (useTiled) {
        const { TileRenderPool } = await import('../render/tiledPathTracer.js');
        const { compose, toRGB } = await import('../render/composer.js');
        const pool = new TileRenderPool({ workers: options.workers ? Number(options.workers) : undefined, tileSize: number('tile-size', 64) });
        try {
          for (let f = 0; f < frames; f++) {
            const time = f / fps;
            const tiled = await pool.renderFrame({
              modulePath: inputPath, width: w, height: h, time, frame: f,
              samples: number('samples', 2), maxBounces: number('bounces', 4),
            });
            const rgb = toRGB(compose(tiled.linear, w, h, { toneMapping: options.tone || 'agx', effects: [] }), w, h);
            if (typeof sceneModule?.applyOverlay === 'function') sceneModule.applyOverlay(rgb, w, h, { time, frame: f, frames, fps });
            rgbFrames.push(rgb);
            width = w; height = h;
          }
        } finally {
          await pool.close();
        }
      } else {
        for (let f = 0; f < frames; f++) {
          const time = f / fps;
          const result = renderStill(sceneSource(time, f), {
            time, frame: f, mode: options.mode || 'raster', width: w, height: h,
            samples: number('samples', 2), maxBounces: number('bounces', 4), toneMapping: options.tone || 'agx',
          });
          if (typeof sceneModule?.applyOverlay === 'function') sceneModule.applyOverlay(result.rgb, result.width, result.height, { time, frame: f, frames, fps });
          rgbFrames.push(result.rgb);
          width = result.width; height = result.height;
        }
      }
    } else {
      const files = readdirSync(inputPath).filter(f => f.endsWith('.png')).sort();
      if (!files.length) throw new Error(`No PNG frames found in ${input}`);
      const decoded = files.map(f => decodePng(readFileSync(`${inputPath}/${f}`)));
      width = decoded[0].width; height = decoded[0].height;
      if (decoded.some(d => d.width !== width || d.height !== height)) throw new Error('Mixed frame dimensions in sequence');
      rgbFrames = decoded.map(d => d.rgb);
    }
    // Optional native audio track (WAV file, procedural studio soundtrack, or scene module renderAudio())
    let audio = null;
    if (!bool('no-audio') && format === 'mp4') {
      const audioDuration = rgbFrames.length / fps;
      if (options.audio) {
        const { decodeWav } = await import('../audio/wav.js');
        audio = decodeWav(readFileSync(resolve(options.audio)));
      } else if (options.soundtrack) {
        const { renderSoundtrack } = await import('../audio/synth.js');
        audio = renderSoundtrack({ duration: audioDuration, style: String(options.soundtrack), sampleRate: number('sample-rate', 44100) });
      } else if (typeof sceneModule?.renderAudio === 'function') {
        audio = sceneModule.renderAudio({ duration: audioDuration, sampleRate: number('sample-rate', 44100) });
      }
    }
    let written = out, container = null, encoder = null, hasAudio = false;
    if (options.encoder === 'ffmpeg' && format === 'mp4') {
      const pattern = isScene ? null : `${inputPath}/frame-%05d.png`;
      if (!pattern) throw new Error('--encoder ffmpeg needs a PNG frame directory input');
      const result = encodeWithFfmpeg(pattern, out, { fps });
      if (!result.ok) throw new Error(`ffmpeg encode failed: ${result.reason}`);
      container = 'mp4-h264'; encoder = 'ffmpeg (bit-exact flags)';
    } else {
      const result = encodeVideo(rgbFrames, {
        format, fps, width, height, quality: number('quality', 82),
        encoder: options.encoder === 'h264' ? 'h264' : 'native', qp: number('qp', 26), audio,
      });
      encoder = result.encoder; container = result.container; hasAudio = Boolean(result.hasAudio);
      if (format === 'png') {
        const dir = out;
        mkdirSync(dir, { recursive: true });
        result.pngFrames.forEach((bytes, i) => writeFileSync(`${dir}/frame-${String(i).padStart(5, '0')}.png`, bytes));
        written = dir;
      } else {
        writeFileSync(out, result.data);
      }
    }
    const data = format === 'png' ? null : readFileSync(written);
    console.log(JSON.stringify({
      ok: true, output: written, format, container, encoder, hasAudio, fps,
      frames: rgbFrames.length, width, height,
      bytes: data ? data.length : null,
      sha256: data ? createHash('sha256').update(data).digest('hex') : null,
      containerValid: data && container && container.startsWith('mp4-') ? inspectMp4(data).valid : undefined,
    }, null, 2));
    return;
  }
  if (command === 'template') {
    const { listTemplates, createTemplate } = await import('../templates/packs.js');
    const { renderStill } = await import('../render/engine.js');
    const { encodeVideo, inspectMp4 } = await import('../render/encoders.js');
    const { createHash } = await import('node:crypto');
    if (bool('list') || !positional[0]) {
      console.log(JSON.stringify({ templates: listTemplates() }, null, 2));
      return;
    }
    const templateId = positional[0];
    const template = createTemplate(templateId, {
      brand: options.brand || 'GODLY',
      headline: options.headline,
      tagline: options.tagline,
      subtitle: options.subtitle,
      words: options.words ? String(options.words).split(',').map(s => s.trim()).filter(Boolean) : undefined,
      duration: options.duration ? Number(options.duration) : undefined,
    });
    const fps = number('fps', 24);
    const width = number('width', 640);
    const height = number('height', 360);
    const mode = options.mode || 'raster';
    const format = options.format || 'mp4';
    const encoderOpt = options.encoder || (format === 'mp4' ? 'h264' : 'native');
    const frames = number('frames', Math.round(fps * template.duration));
    const out = resolve(options.out || `out/${templateId}.${format}`);
    mkdirSync(dirname(out), { recursive: true });
    const rgbFrames = [];
    for (let f = 0; f < frames; f++) {
      const time = f / fps;
      const result = renderStill(template.createScene({ time, frame: f }), {
        time, frame: f, mode, width, height,
        samples: number('samples', 4), maxBounces: number('bounces', 4), toneMapping: options.tone || 'agx',
      });
      template.applyOverlay(result.rgb, width, height, { time, frame: f, frames, fps });
      rgbFrames.push(result.rgb);
    }
    let audio = null;
    if (!bool('no-audio') && format === 'mp4') {
      if (options.audio) {
        const { decodeWav } = await import('../audio/wav.js');
        audio = decodeWav(readFileSync(resolve(options.audio)));
      } else {
        audio = template.renderAudio({ sampleRate: number('sample-rate', 44100) });
      }
    }
    const encoded = encodeVideo(rgbFrames, {
      format, fps, width, height, quality: number('quality', 84),
      encoder: encoderOpt === 'h264' ? 'h264' : 'native', qp: number('qp', 24), audio,
    });
    if (format === 'png') {
      mkdirSync(out, { recursive: true });
      encoded.pngFrames.forEach((bytes, i) => writeFileSync(`${out}/frame-${String(i).padStart(5, '0')}.png`, bytes));
    } else {
      writeFileSync(out, encoded.data);
    }
    const data = format === 'png' ? null : readFileSync(out);
    console.log(JSON.stringify({
      ok: true, template: templateId, output: out, format,
      container: encoded.container, encoder: encoded.encoder, hasAudio: Boolean(encoded.hasAudio),
      fps, frames, width, height,
      bytes: data ? data.length : null,
      sha256: data ? createHash('sha256').update(data).digest('hex') : null,
      containerValid: data && encoded.container?.startsWith('mp4-') ? inspectMp4(data).valid : undefined,
    }, null, 2));
    return;
  }
  if (command === 'formats') {
    const { probeEncoders, FORMATS } = await import('../render/encoders.js');
    const { probePipeline } = await import('../render/pipeline.js');
    console.log(JSON.stringify({ formats: FORMATS, ...probeEncoders(), pipeline: probePipeline() }, null, 2));
    return;
  }
  if (command === 'studio') {
    const { createStudioServer } = await import('../studio/server.js');
    const port = number('port', Number(process.env.PORT) || 3333);
    const host = options.host || '0.0.0.0';
    const preset = options.preset || positional[0] || 'saas-launch-1080p';
    const studio = createStudioServer({ preset });
    const bound = await studio.listen(port, host);
    console.log(`Godly Frames Studio v3 listening on http://${bound.host}:${bound.port} (preset: ${preset})`);
    return;
  }
  if (command === 'blocks') {
    const { listBlocks, listPresets, BLOCK_CATEGORIES } = await import('../blocks/catalog.js');
    const { CAPTION_STYLES } = await import('../studio/captions.js');
    console.log(JSON.stringify({
      categories: BLOCK_CATEGORIES,
      blocks: listBlocks(options.category || null),
      presets: listPresets(),
      captionStyles: CAPTION_STYLES,
    }, null, 2));
    return;
  }
  if (command === 'captions') {
    const { parseCaptions } = await import('../studio/captions.js');
    const file = positional[0];
    if (!file) throw new Error('Supply an SRT, WebVTT, or Whisper/Deepgram JSON captions file');
    const cues = parseCaptions(readFileSync(resolve(file), 'utf8'));
    console.log(JSON.stringify({ ok: true, file: resolve(file), cues: cues.length, sample: cues.slice(0, 3) }, null, 2));
    return;
  }
  if (command === 'build') {
    const { createProjectFromPreset } = await import('../blocks/catalog.js');
    const { buildComposition } = await import('../render/pipeline.js');
    const source = positional[0] || 'saas-launch-1080p';
    let project;
    if (source.endsWith('.json')) {
      project = JSON.parse(readFileSync(resolve(source), 'utf8'));
    } else {
      project = createProjectFromPreset(source);
    }
    if (options.width) project.width = Number(options.width);
    if (options.height) project.height = Number(options.height);
    if (options.fps) project.fps = Number(options.fps);
    if (options.soundtrack) project.soundtrack = String(options.soundtrack);
    if (options.captions) {
      project.captionsEnabled = true;
      project.captionsSrt = readFileSync(resolve(options.captions), 'utf8');
    }
    if (options['caption-style']) project.captionStyle = String(options['caption-style']);
    if (options['font-pair']) project.fontPair = String(options['font-pair']);
    if (options.voiceover) project.voiceoverUrl = String(options.voiceover);
    const report = buildComposition(project, {
      out: options.out || `out/${project.id || 'godly-video'}.mp4`,
      scale: number('scale', 1),
      workers: options.workers ? Number(options.workers) : undefined,
      shard: options.shard || '1/1',
      hwaccel: options.hwaccel || 'auto',
      includeAudio: !bool('no-audio'),
    });
    console.log(JSON.stringify(report, null, 2));
    return;
  }
  if (command === 'inspect') {
    const { inspectComposition } = await import('../../scripts/visual-inspect.mjs');
    const report = await inspectComposition({
      input: positional[0] || options.preset || 'saas-launch-1080p',
      outDir: options.out || 'out/inspect',
      frames: number('frames', 6),
    });
    console.log(JSON.stringify(report, null, 2));
    if (!report.ok) process.exitCode = 1;
    return;
  }
  if (command === 'concat') {
    const { concatShards } = await import('../render/pipeline.js');
    if (!positional.length) throw new Error('Supply shard MP4 paths: godly concat shard-1.mp4 shard-2.mp4 --out final.mp4 [--audio mix.wav]');
    const report = concatShards(positional, {
      out: options.out || 'out/final.mp4',
      audio: options.audio || null,
    });
    console.log(JSON.stringify(report, null, 2));
    return;
  }
  if (command === 'init') {
    const { defineScene } = await import('../core/schema.js');
    const name = positional[0] || 'godly-project';
    const root = resolve(name);
    mkdirSync(root, { recursive: true });
    const scene = defineScene({
      camera: { position: [0, 1.2, 4], target: [0, 1, 0], fov: 45 },
      background: [0.01, 0.015, 0.025],
      lights: [{ type: 'area', position: [-2, 3, 3], intensity: 20, color: [1, 0.9, 0.8] }],
      meshes: [
        { type: 'sphere', radius: 0.8, center: [0, 1, 0], material: { albedo: [0.75, 0.3, 0.15], roughness: 0.35 } },
        { type: 'box', width: 1.2, height: 1.2, depth: 1.2, center: [1.6, 0.6, -0.5], material: { albedo: [0.85, 0.85, 0.88], roughness: 0.2, metallic: 0.9 } },
        { type: 'plane', width: 12, depth: 12, y: 0, material: { albedo: [0.08, 0.09, 0.1], roughness: 0.85 } },
      ],
    });
    writeFileSync(`${root}/scene.json`, `${JSON.stringify(scene, null, 2)}\n`);
    writeFileSync(`${root}/composition.html`, `<!doctype html>
<!-- Godly Frames composition: deterministic HTML capture target.
     Lint it: godly lint composition.html · Capture it: godly capture composition.html -->
<html data-composition-id="main" data-width="320" data-height="180" data-fps="30">
<head><meta charset="utf-8"><style>
  body { margin: 0; background: #04060a; color: #e8e2d4; font: 600 16px system-ui; }
  .stage { position: relative; width: 320px; height: 180px; overflow: hidden; }
  .title { position: absolute; left: 16px; top: 60px; font-size: 22px; letter-spacing: 1px; }
</style></head>
<body class="stage">
  <div class="title" data-start="0" data-duration="2" data-track-index="0">GODLY FRAMES</div>
  <div class="title" data-start="2" data-duration="2" data-track-index="1">DETERMINISTIC. ALWAYS.</div>
  <script>
    // Frame function contract: pure function of (frame, fps). No Math.random, no Date.now.
    window.frame = function (t, n) {
      document.querySelectorAll('.title').forEach(el => {
        const start = Number(el.dataset.start), duration = Number(el.dataset.duration);
        const local = t - start;
        const p = Math.min(Math.max(local / duration, 0), 1);
        el.style.opacity = String(p);
        el.style.transform = 'translateY(' + String((1 - p) * 12) + 'px)';
      });
    };
  </script>
</body>
</html>
`);
    writeFileSync(`${root}/README.md`, `# ${name}

A Godly Frames project scaffolded by \`godly init\`.

\`\`\`bash
godly validate scene.json   # schema check
godly still scene.json --out still.png
godly verify scene.json     # replay proof: same input, same frames, same output
godly video scene.json --fps 30 --format mp4 --out video.mp4   # no ffmpeg needed
godly lint composition.html # determinism lint for HTML compositions
\`\`\`

- \`scene.json\` — typed 3D scene document (validated against schema v2).
- \`composition.html\` — HyperFrames-style data-attribute composition.
\`\`\`
`);
    console.log(JSON.stringify({ ok: true, project: root, files: ['scene.json', 'composition.html', 'README.md'] }, null, 2));
    return;
  }
  throw new Error(`Unknown command: ${command}`);
}

main().catch(error => { console.error(error.stack || error); process.exitCode = 1; });
