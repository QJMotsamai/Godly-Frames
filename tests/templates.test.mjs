import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { listTemplates, createTemplate } from '../src/templates/packs.js';
import { renderStill } from '../src/render/engine.js';
import { inspectMp4 } from '../src/render/encoders.js';

test('All 4 plug-and-play creative branded templates render 3D scenes, overlays, and synced audio deterministically', () => {
  const catalog = listTemplates();
  assert.equal(catalog.length, 4);

  for (const entry of catalog) {
    const tpl = createTemplate(entry.id, { brand: 'ACME', duration: 1.5 });
    const scene = tpl.createScene({ time: 0.45 });
    assert.ok(scene.meshes.length > 0, `${entry.id} should have 3D meshes`);
    assert.ok(scene.lights.length > 0, `${entry.id} should have lights`);

    const r1 = renderStill(scene, { mode: 'raster', width: 160, height: 90, time: 0.45 });
    const before = new Uint8Array(r1.rgb);
    tpl.applyOverlay(r1.rgb, 160, 90, { time: 0.45 });

    // Overlay must visibly paint branded graphics onto the frame
    let changed = 0;
    for (let i = 0; i < r1.rgb.length; i++) if (r1.rgb[i] !== before[i]) changed++;
    assert.ok(changed > 200, `${entry.id} motion-graphics overlay must visibly modify frame pixels (changed=${changed})`);

    // Audio generation must match duration and be deterministic
    const a1 = tpl.renderAudio({ sampleRate: 16000 });
    const a2 = tpl.renderAudio({ sampleRate: 16000 });
    assert.equal(a1.sampleRate, 16000);
    assert.equal(a1.pcm.length, Math.ceil(1.5 * 16000) * 2);
    assert.deepEqual(a1.pcm, a2.pcm);
  }
});

test('CLI `godly template` renders a valid sound-enabled H.264+FLAC branded MP4 in one command', () => {
  const dir = mkdtempSync(join(tmpdir(), 'godly-tpl-'));
  try {
    const out = join(dir, 'launch.mp4');
    const res = spawnSync(process.execPath, [
      'src/cli/godly.mjs', 'template', 'product-launch',
      '--brand', 'NOVA',
      '--headline', 'LAUNCH READY',
      '--fps', '12',
      '--duration', '0.5',
      '--width', '160',
      '--height', '90',
      '--sample-rate', '22050',
      '--out', out,
    ], { encoding: 'utf8' });
    assert.equal(res.status, 0, res.stderr || res.stdout);
    const report = JSON.parse(res.stdout);
    assert.equal(report.ok, true);
    assert.equal(report.template, 'product-launch');
    assert.equal(report.container, 'mp4-h264-flac');
    assert.equal(report.hasAudio, true);
    assert.equal(report.containerValid, true);
    assert.ok(existsSync(out));
    assert.equal(inspectMp4(readFileSync(out)).valid, true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
