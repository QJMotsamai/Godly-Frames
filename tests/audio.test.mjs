import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { encodeWav, decodeWav } from '../src/audio/wav.js';
import { encodeFlacFile, encodeFlacForMp4 } from '../src/audio/flac.js';
import { AudioTimeline } from '../src/audio/mixer.js';
import { renderSoundtrack, synthWhoosh, synthImpact, synthChime } from '../src/audio/synth.js';
import { encodeVideo, inspectMp4 } from '../src/render/encoders.js';

test('WAV encode/decode round-trip preserves stereo interleaved PCM', () => {
  const sampleRate = 22050;
  const frames = 1024;
  const pcm = new Float32Array(frames * 2);
  for (let i = 0; i < frames; i++) {
    pcm[i * 2] = Math.sin((i / sampleRate) * 440 * Math.PI * 2) * 0.5;
    pcm[i * 2 + 1] = Math.cos((i / sampleRate) * 660 * Math.PI * 2) * 0.4;
  }
  const wav = encodeWav(pcm, { sampleRate, channels: 2 });
  assert.equal(Buffer.from(wav.subarray(0, 4)).toString('ascii'), 'RIFF');
  const decoded = decodeWav(wav, { targetSampleRate: sampleRate, targetChannels: 2 });
  assert.equal(decoded.sampleRate, sampleRate);
  assert.equal(decoded.channels, 2);
  assert.equal(decoded.frames, frames);
  for (let i = 0; i < pcm.length; i++) {
    assert.ok(Math.abs(decoded.pcm[i] - pcm[i]) < 1e-4);
  }
});

test('Pure-JS RFC 9639 FLAC encoder produces valid STREAMINFO + deterministic frames', () => {
  const audio = renderSoundtrack({ duration: 0.4, sampleRate: 22050, style: 'launch' });
  const flacFile = encodeFlacFile(audio.pcm, { sampleRate: audio.sampleRate, channels: audio.channels });
  assert.equal(Buffer.from(flacFile.subarray(0, 4)).toString('ascii'), 'fLaC');

  const a = encodeFlacForMp4(audio.pcm, { sampleRate: audio.sampleRate, channels: audio.channels });
  const b = encodeFlacForMp4(audio.pcm, { sampleRate: audio.sampleRate, channels: audio.channels });
  assert.equal(a.streamInfo.length, 34);
  assert.ok(a.frames.length >= 2);
  assert.equal(a.totalSamples, Math.floor(audio.pcm.length / audio.channels));
  assert.deepEqual(a.frames[0], b.frames[0], 'FLAC frame encoding must be deterministic');
});

test('AudioTimeline mixes clips with automatic voiceover ducking deterministically', () => {
  const tl = new AudioTimeline({ duration: 1.0, sampleRate: 22050 });
  tl.addTrack({ pcm: synthWhoosh({ duration: 0.4, sampleRate: 22050 }), start: 0, volume: 0.8, role: 'music' });
  tl.addTrack({ pcm: synthImpact({ duration: 0.35, sampleRate: 22050 }), start: 0.25, volume: 0.9, role: 'sfx', pan: -0.25 });
  tl.addTrack({ pcm: synthChime({ duration: 0.4, sampleRate: 22050 }), start: 0.4, volume: 0.7, role: 'voice' });
  const mix1 = tl.mix();
  const mix2 = tl.mix();
  assert.equal(mix1.pcm.length, 22050 * 2);
  assert.deepEqual(mix1.pcm, mix2.pcm);
  let peak = 0;
  for (let i = 0; i < mix1.pcm.length; i++) peak = Math.max(peak, Math.abs(mix1.pcm[i]));
  assert.ok(peak > 0.05 && peak <= 1.0, `Expected audible bounded mix, got peak=${peak}`);
});

test('Native MP4 H.264 + FLAC audio muxing produces a valid, deterministic two-track ISO-BMFF container', () => {
  const w = 64, h = 48, fps = 12, framesCount = 6;
  const rgbFrames = Array.from({ length: framesCount }, (_, f) => {
    const rgb = new Uint8Array(w * h * 3);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 3;
      rgb[i] = (x * 4 + f * 20) & 255;
      rgb[i + 1] = (y * 5) & 255;
      rgb[i + 2] = 160;
    }
    return rgb;
  });
  const audio = renderSoundtrack({ duration: framesCount / fps, sampleRate: 22050, style: 'cyber' });
  const enc1 = encodeVideo(rgbFrames, { format: 'mp4', encoder: 'h264', fps, width: w, height: h, qp: 28, audio });
  const enc2 = encodeVideo(rgbFrames, { format: 'mp4', encoder: 'h264', fps, width: w, height: h, qp: 28, audio });

  assert.equal(enc1.container, 'mp4-h264-flac');
  assert.equal(enc1.hasAudio, true);

  const h1 = createHash('sha256').update(enc1.data).digest('hex');
  const h2 = createHash('sha256').update(enc2.data).digest('hex');
  assert.equal(h1, h2, 'H.264 + FLAC MP4 must be byte-for-byte deterministic');

  const inspected = inspectMp4(enc1.data);
  assert.equal(inspected.valid, true, 'MP4 box tree must parse cleanly');

  const ascii = Buffer.from(enc1.data).toString('latin1');
  assert.ok(ascii.includes('avc1'), 'Expected H.264 avc1 video sample entry');
  assert.ok(ascii.includes('avcC'), 'Expected H.264 avcC config box');
  assert.ok(ascii.includes('soun'), 'Expected soun audio handler box');
  assert.ok(ascii.includes('fLaC'), 'Expected ISO-BMFF fLaC audio sample entry');
  assert.ok(ascii.includes('dfLa'), 'Expected ISO-BMFF dfLa FLACSpecificBox');
});
