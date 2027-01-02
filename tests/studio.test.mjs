import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, existsSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, basename, resolve } from 'node:path';
import { parseCaptions, getCaptionAtTime, formatSrt, CAPTION_STYLES } from '../src/studio/captions.js';
import { BLOCK_CATALOG, THEME_PRESETS, listBlocks, listPresets, createProjectFromPreset, SAMPLE_SRT } from '../src/blocks/catalog.js';
import { compileCompositionHtml, computeTimeline, FONT_PAIRS } from '../src/studio/compiler.js';
import { computeShardWindow, computeWaveformPeaks, detectBestH264Encoder, ensureBrowserPlayableVideo } from '../src/render/pipeline.js';
import { createStudioServer } from '../src/studio/server.js';
import { lintComposition } from '../src/composition/index.js';
import { encodeWav } from '../src/audio/wav.js';

test('Captions engine parses SRT, WebVTT, and Whisper JSON with deterministic word timings', () => {
  const srtCues = parseCaptions(SAMPLE_SRT);
  assert.equal(srtCues.length, 4);
  assert.ok(srtCues[0].words.length > 5);

  const active = getCaptionAtTime(srtCues, 1.0);
  assert.ok(active);
  assert.equal(active.cue.id, 'cue-1');
  assert.ok(active.activeIndex >= 0 && active.activeIndex < active.words.length);

  // Round-trip SRT formatting
  const exported = formatSrt(srtCues);
  assert.equal(parseCaptions(exported).length, 4);

  // WebVTT support
  const vtt = `WEBVTT\n\n00:00.000 --> 00:01.500\nHello world from Godly\n`;
  const vttCues = parseCaptions(vtt);
  assert.equal(vttCues.length, 1);
  assert.equal(vttCues[0].words.length, 4);

  // Whisper JSON word-level support
  const whisper = {
    segments: [{
      words: [
        { word: 'Ship', start: 0.1, end: 0.4 },
        { word: '1080p60', start: 0.45, end: 0.9 },
        { word: 'fast.', start: 0.95, end: 1.3 },
      ],
    }],
  };
  const wCues = parseCaptions(whisper);
  assert.equal(wCues.length, 1);
  assert.equal(wCues[0].words.length, 3);
  assert.equal(CAPTION_STYLES.length, 4);
});

test('Motion block catalog ships 52 unique blocks, 6 design themes & 6 commercial presets across 16:9, 9:16, and 1:1', () => {
  assert.equal(BLOCK_CATALOG.length, 52);
  assert.equal(listBlocks().length, 52);
  assert.equal(new Set(BLOCK_CATALOG.map(b => b.id)).size, 52);
  assert.ok(listBlocks('hero').length >= 1);
  assert.ok(listBlocks('ui').length >= 9);
  assert.ok(listBlocks('data').length >= 6);
  assert.ok(listBlocks('3d-webgl').length >= 4);
  assert.ok(listBlocks('media').some(b => b.id === 'video-broll-stage'));
  assert.ok(listBlocks('ui').some(b => b.id === 'custom-html-scene'));
  assert.ok(Object.keys(FONT_PAIRS).length >= 5);
  assert.equal(THEME_PRESETS['editorial-paper'].surfaceStyle, 'editorial');
  assert.equal(THEME_PRESETS['brutalist-signal'].surfaceStyle, 'brutalist');

  const presets = listPresets();
  assert.equal(presets.length, 6);
  const ids = presets.map(p => p.id);
  assert.ok(ids.includes('saas-launch-1080p'));
  assert.ok(ids.includes('tiktok-viral-9x16'));
  assert.ok(ids.includes('hybrid-3d-brand'));
});

test('Compiler emits V2 overlays, seekAsync video barrier, bespoke custom-html-scene, design systems & GPU encoder probe', () => {
  const proj = createProjectFromPreset('saas-launch-1080p');
  proj.fontPair = 'syne-mono';
  proj.theme = THEME_PRESETS['editorial-paper'];
  proj.overlays = [
    { id: 'ov-1', type: 'badge', start: 0, duration: 4, label: 'LIVE 60 FPS', position: 'pip-tl' },
    { id: 'ov-2', type: 'image', start: 1, duration: 3, url: '/assets/godly-frames-hero.webp', position: 'pip-br' },
  ];
  const html = compileCompositionHtml(proj, { loadGoogleFonts: true });
  assert.ok(html.includes('fonts.googleapis.com'));
  assert.ok(html.includes('id="overlay-layer"'));
  assert.ok(html.includes('registerGsap'));
  assert.ok(html.includes('registerLottie'));
  assert.ok(html.includes('async function ready()'));
  assert.ok(html.includes('async function seekAsync('));
  assert.ok(html.includes('waitForVideoFrame'));
  assert.ok(html.includes('gf-style-editorial'));
  assert.ok(html.includes('gf-style-brutalist'));
  assert.ok(html.includes('custom-html-scene'));
  assert.ok(html.includes('video-broll-stage'));
  assert.ok(html.includes('fsCyber'));
  assert.ok(html.includes('fsChrome'));
  assert.ok(html.includes('renderCanvas3D'));
  assert.ok(html.includes('const spring ='));
  assert.ok(html.includes('whip-pan'));
  assert.ok(html.includes('blur-zoom'));
  assert.ok(html.includes('iris-wipe'));
  assert.ok(html.includes('3d-flip'));
  assert.ok(html.includes('glitch-cut'));
  assert.ok(html.includes('--sheen-x'));
  assert.ok(html.includes('gf-fit-box'));

  const enc = detectBestH264Encoder(null, 'cpu');
  assert.equal(enc.encoder, 'libx264');
  assert.equal(enc.hw, false);

  const webmPassthrough = ensureBrowserPlayableVideo('docs/assets/godly-frames-hero.webp');
  assert.equal(webmPassthrough.transcoded, false);

  // Stress-test ALL 52 blocks with hostile long copy & XSS payloads across 16:9, 9:16, and 1:1
  for (const [w, h] of [[1920, 1080], [1080, 1920], [1080, 1080]]) {
    const stressProj = {
      id: `stress-${w}x${h}`,
      name: 'Hostile 52-Block Stress Test',
      width: w, height: h, fps: 60,
      soundtrack: 'none',
      captionsEnabled: false,
      clips: BLOCK_CATALOG.map((b, i) => ({
        id: `s-${i}`,
        blockId: b.id,
        duration: 2,
        transition: 'whip-pan',
        props: Object.fromEntries(
          Object.entries(b.defaultProps || {}).map(([k, v]) =>
            typeof v === 'string' && !v.startsWith('/assets/') && !['html', 'css', 'script', 'videoUrl'].includes(k)
              ? [k, `${v} <script>alert(1)</script> SupercalifragilisticUltraLongUnbrokenEnterpriseCopy2027`]
              : [k, v]
          )
        ),
      })),
    };
    const stressHtml = compileCompositionHtml(stressProj);
    assert.ok(!stressHtml.includes('<script>alert(1)</script>'), 'raw script tags in props must be escaped');
    const lint = lintComposition(stressHtml);
    const errors = (lint.issues || []).filter(i => i.severity === 'error');
    assert.equal(errors.length, 0, `52-block stress test (${w}x${h}) must pass godly lint with 0 errors`);
  }

  const shards = [1, 2, 3, 4].map(k => computeShardWindow(360, `${k}/4`));
  assert.equal(shards[0].startFrame, 0);
  assert.equal(shards[3].endFrame, 360);
  assert.equal(shards.reduce((s, x) => s + x.frames, 0), 360);
});

test('Compiled runtime JS executes cleanly across all 52 blocks via seekAsync with zero syntax or runtime errors', async () => {
  const proj = {
    id: 'exec-52', name: 'Exec 52', width: 1920, height: 1080, fps: 60,
    theme: THEME_PRESETS['brutalist-signal'], soundtrack: 'none', captionsEnabled: false,
    clips: BLOCK_CATALOG.map((b, i) => ({
      id: `c-${i}`, blockId: b.id, duration: 2, transition: 'whip-pan', props: { ...b.defaultProps },
    })),
  };
  const html = compileCompositionHtml(proj, { loadGoogleFonts: false });
  const script = html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
  assert.ok(script, 'compiled HTML must contain runtime script');
  const mkEl = () => ({
    style: { setProperty() {} }, dataset: {}, _html: '',
    get innerHTML() { return this._html; }, set innerHTML(v) { this._html = String(v); },
    querySelector() { return null; }, querySelectorAll() { return []; },
    getBoundingClientRect() { return { width: 1920, height: 1080, left: 0, top: 0, right: 1920, bottom: 1080 }; },
  });
  const els = {
    stage: mkEl(), 'scene-layer': mkEl(), 'overlay-layer': mkEl(),
    'captions-layer': mkEl(), 'progress-bar': mkEl(), 'flash-overlay': mkEl(), 'flare-overlay': mkEl(),
  };
  const prevWin = globalThis.window, prevDoc = globalThis.document;
  try {
    globalThis.window = { innerWidth: 1920, innerHeight: 1080, addEventListener() {} };
    globalThis.document = { getElementById: id => els[id] || mkEl(), fonts: { ready: Promise.resolve() }, images: [] };
    new Function(script)();
    for (let i = 0; i < BLOCK_CATALOG.length; i++) {
      await globalThis.window.__godly.seekAsync(i * 2 + 1.1);
      assert.ok(els['scene-layer'].innerHTML.length > 20, `block ${BLOCK_CATALOG[i].id} produced empty output`);
      assert.ok(!els['scene-layer'].innerHTML.includes('undefined'), `block ${BLOCK_CATALOG[i].id} rendered undefined`);
    }
  } finally {
    globalThis.window = prevWin;
    globalThis.document = prevDoc;
  }
});

test('HTML5/WebGL composition compiler produces deterministic, godly-lint-clean output for all 6 presets', () => {
  for (const preset of listPresets()) {
    const project = createProjectFromPreset(preset.id);
    const tl = computeTimeline(project);
    assert.ok(tl.totalDuration > 3, `${preset.id} should have duration > 3s`);

    const html1 = compileCompositionHtml(project);
    const html2 = compileCompositionHtml(project);
    assert.equal(html1, html2, `Compiled HTML for ${preset.id} must be deterministic`);
    assert.ok(html1.includes('window.__godly'));
    assert.ok(html1.includes('window.godlySeek'));
    assert.ok(html1.includes('window.frame'));

    const lint = lintComposition(html1);
    const errors = (lint.issues || []).filter(i => i.severity === 'error');
    assert.equal(errors.length, 0, `Compiled HTML for ${preset.id} must pass godly lint with 0 errors: ${JSON.stringify(errors)}`);
  }
});

test('Local Studio HTTP server supports live preview, RFC 6902 patching, captions, and synced WAV audio', async () => {
  const studio = createStudioServer({ preset: 'saas-launch-1080p' });
  const { port } = await studio.listen(0, '127.0.0.1');
  const base = `http://127.0.0.1:${port}`;
  try {
    const uiRes = await fetch(`${base}/`);
    assert.equal(uiRes.status, 200);
    assert.ok((await uiRes.text()).includes('GODLY FRAMES STUDIO'));

    const prevRes = await fetch(`${base}/preview`);
    assert.equal(prevRes.status, 200);
    assert.ok((await prevRes.text()).includes('window.__godly'));

    const stateRes = await fetch(`${base}/api/state`);
    const st = await stateRes.json();
    assert.equal(st.blocks.length, 52);
    assert.equal(st.presets.length, 6);
    assert.ok(st.fontPairs.length >= 5);

    // Upload a real WAV voiceover and mix it on A2 with auto-ducking of A1 music
    const voicePcm = new Float32Array(22050 * 2);
    for (let i = 0; i < voicePcm.length; i += 2) {
      const s = Math.sin((2 * Math.PI * 440 * (i / 2)) / 22050) * 0.2;
      voicePcm[i] = s; voicePcm[i + 1] = s;
    }
    const voiceWav = encodeWav(voicePcm, { sampleRate: 22050, channels: 2 });
    const upRes = await fetch(`${base}/api/upload?name=test-voice.wav`, { method: 'POST', body: voiceWav });
    const upJson = await upRes.json();
    assert.equal(upJson.ok, true);
    assert.ok(upJson.url.startsWith('/uploads/'));
    assert.equal((await fetch(`${base}${upJson.url}`)).status, 200);

    // RFC 6902 live patch from an AI agent (text + A2 voiceover link)
    const patchRes = await fetch(`${base}/api/patch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ops: [
          { op: 'replace', path: '/clips/0/props/headline', value: 'PATCHED LIVE BY AGENT' },
          { op: 'add', path: '/voiceoverUrl', value: upJson.url },
        ],
      }),
    });
    const patched = await patchRes.json();
    assert.equal(patched.project.clips[0].props.headline, 'PATCHED LIVE BY AGENT');

    // Synced mixed WAV audio endpoint (A1 Music + A2 Ducked Voiceover)
    const wavRes = await fetch(`${base}/api/audio.wav`);
    assert.equal(wavRes.status, 200);
    const wavBuf = Buffer.from(await wavRes.arrayBuffer());
    assert.equal(wavBuf.subarray(0, 4).toString('ascii'), 'RIFF');
    unlinkSync(resolve('.godly-uploads', basename(upJson.url)));

    // Captions parse endpoint
    const capRes = await fetch(`${base}/api/captions/parse`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ srt: SAMPLE_SRT }),
    });
    const capData = await capRes.json();
    assert.equal(capData.ok, true);
    assert.equal(capData.count, 4);
  } finally {
    await new Promise(r => studio.server.close(r));
  }
});

test('CLI `godly blocks` and `godly build` compile standalone deterministic 1080p60 compositions', () => {
  const blocksRun = spawnSync(process.execPath, ['src/cli/godly.mjs', 'blocks'], { encoding: 'utf8' });
  assert.equal(blocksRun.status, 0, blocksRun.stderr);
  const blocksJson = JSON.parse(blocksRun.stdout);
  assert.equal(blocksJson.blocks.length, 52);
  assert.equal(blocksJson.presets.length, 6);

  const dir = mkdtempSync(join(tmpdir(), 'godly-build-'));
  try {
    // Write a real temporary WAV voiceover to verify CLI A1+A2 ducked mixing
    const voicePcm = new Float32Array(22050 * 2);
    for (let i = 0; i < voicePcm.length; i += 2) {
      const s = Math.sin((2 * Math.PI * 330 * (i / 2)) / 22050) * 0.25;
      voicePcm[i] = s; voicePcm[i + 1] = s;
    }
    const voicePath = join(dir, 'voice.wav');
    writeFileSync(voicePath, encodeWav(voicePcm, { sampleRate: 22050, channels: 2 }));

    const outHtml = join(dir, 'launch.html');
    const buildRun = spawnSync(process.execPath, [
      'src/cli/godly.mjs', 'build', 'saas-launch-1080p',
      '--width', '1920', '--height', '1080', '--fps', '60', '--shard', '1/2',
      '--voiceover', voicePath,
      '--out', outHtml,
    ], { encoding: 'utf8' });
    assert.equal(buildRun.status, 0, buildRun.stderr || buildRun.stdout);
    const rep = JSON.parse(buildRun.stdout);
    assert.equal(rep.ok, true);
    assert.equal(rep.width, 1920);
    assert.equal(rep.height, 1080);
    assert.equal(rep.fps, 60);
    assert.equal(rep.shard.total, 2);
    assert.ok(rep.shard.frames > 0);
    assert.equal(rep.audio.hasMusic, true);
    assert.equal(rep.audio.hasVoice, true);
    assert.ok(existsSync(outHtml));
    assert.ok(existsSync(rep.wavPath));
    const lint = lintComposition(readFileSync(outHtml, 'utf8'));
    assert.equal((lint.issues || []).filter(i => i.severity === 'error').length, 0);

    // Verify `godly concat` shard manifest generation & CLI wiring
    const s1 = join(dir, 'shard-1.mp4');
    const s2 = join(dir, 'shard-2.mp4');
    writeFileSync(s1, Buffer.from('mock-shard-1'));
    writeFileSync(s2, Buffer.from('mock-shard-2'));
    const concatRun = spawnSync(process.execPath, [
      'src/cli/godly.mjs', 'concat', s1, s2, '--audio', rep.wavPath, '--out', join(dir, 'final.mp4'),
    ], { encoding: 'utf8' });
    assert.equal(concatRun.status, 0, concatRun.stderr || concatRun.stdout);
    const concatRep = JSON.parse(concatRun.stdout);
    assert.equal(concatRep.ok, true);
    assert.equal(concatRep.shards.length, 2);
    assert.ok(existsSync(concatRep.listPath));
    assert.ok(readFileSync(concatRep.listPath, 'utf8').includes('shard-1.mp4'));
    assert.equal(computeWaveformPeaks(voicePcm, 2, 32).length, 32);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
