import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseCaptions, getCaptionAtTime, formatSrt, CAPTION_STYLES } from '../src/studio/captions.js';
import { BLOCK_CATALOG, listBlocks, listPresets, createProjectFromPreset, SAMPLE_SRT } from '../src/blocks/catalog.js';
import { compileCompositionHtml, computeTimeline } from '../src/studio/compiler.js';
import { createStudioServer } from '../src/studio/server.js';
import { lintComposition } from '../src/composition/index.js';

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

test('Motion block catalog ships 20 blocks and 6 commercial presets across 16:9, 9:16, and 1:1', () => {
  assert.equal(BLOCK_CATALOG.length, 20);
  assert.equal(listBlocks().length, 20);
  assert.ok(listBlocks('hero').length >= 1);
  assert.ok(listBlocks('data').length >= 2);

  const presets = listPresets();
  assert.equal(presets.length, 6);
  const ids = presets.map(p => p.id);
  assert.ok(ids.includes('saas-launch-1080p'));
  assert.ok(ids.includes('tiktok-viral-9x16'));
  assert.ok(ids.includes('hybrid-3d-brand'));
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
    assert.equal(st.blocks.length, 20);
    assert.equal(st.presets.length, 6);

    // RFC 6902 live patch from an AI agent
    const patchRes = await fetch(`${base}/api/patch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ops: [{ op: 'replace', path: '/clips/0/props/headline', value: 'PATCHED LIVE BY AGENT' }],
      }),
    });
    const patched = await patchRes.json();
    assert.equal(patched.project.clips[0].props.headline, 'PATCHED LIVE BY AGENT');

    // Synced WAV audio endpoint
    const wavRes = await fetch(`${base}/api/audio.wav`);
    assert.equal(wavRes.status, 200);
    const wavBuf = Buffer.from(await wavRes.arrayBuffer());
    assert.equal(wavBuf.subarray(0, 4).toString('ascii'), 'RIFF');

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
  assert.equal(blocksJson.blocks.length, 20);
  assert.equal(blocksJson.presets.length, 6);

  const dir = mkdtempSync(join(tmpdir(), 'godly-build-'));
  try {
    const outHtml = join(dir, 'launch.html');
    const buildRun = spawnSync(process.execPath, [
      'src/cli/godly.mjs', 'build', 'saas-launch-1080p',
      '--width', '1920', '--height', '1080', '--fps', '60',
      '--out', outHtml,
    ], { encoding: 'utf8' });
    assert.equal(buildRun.status, 0, buildRun.stderr || buildRun.stdout);
    const rep = JSON.parse(buildRun.stdout);
    assert.equal(rep.ok, true);
    assert.equal(rep.width, 1920);
    assert.equal(rep.height, 1080);
    assert.equal(rep.fps, 60);
    assert.ok(existsSync(outHtml));
    assert.ok(existsSync(rep.wavPath));
    const lint = lintComposition(readFileSync(outHtml, 'utf8'));
    assert.equal((lint.issues || []).filter(i => i.severity === 'error').length, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
