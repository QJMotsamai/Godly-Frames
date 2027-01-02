/**
 * Deterministic MP4 muxer for Godly Frames (video + optional native FLAC audio).
 *
 * Packages JPEG frames (muxMp4) or H.264/AVC NAL frames (muxMp4Avc) into a
 * standards-compliant ISO Base File Format container. Optionally muxes a
 * lossless ISO BMFF FLAC (`fLaC` + `dfLa`) stereo audio track natively with
 * zero FFmpeg and zero external dependencies.
 *
 * Determinism: creation/modification times are zero and every box is written
 * in fixed order, so identical inputs always produce byte-identical output.
 */
import { encodeFlacForMp4 } from '../audio/flac.js';

/** Build an ISO-BMFF box: 4-byte big-endian size, type, payload. */
function box(type, ...payloads) {
  const body = Buffer.concat(payloads);
  const head = Buffer.alloc(8);
  head.writeUInt32BE(body.length + 8, 0);
  head.write(type, 4, 'ascii');
  return Buffer.concat([head, body]);
}

function fullBox(type, version, flags, ...payloads) {
  const vf = Buffer.alloc(4);
  vf[0] = version;
  vf.writeUIntBE(flags, 1, 3);
  return box(type, vf, ...payloads);
}

function u32(v) { const b = Buffer.alloc(4); b.writeUInt32BE(v >>> 0); return b; }
function u16(v) { const b = Buffer.alloc(2); b.writeUInt16BE(v & 0xffff); return b; }

const IDENTITY_MATRIX = Buffer.concat([
  u32(0x00010000), u32(0), u32(0),
  u32(0), u32(0x00010000), u32(0),
  u32(0), u32(0), u32(0x40000000),
]);

function mvhd(durationMs, nextTrackId = 2) {
  return fullBox('mvhd', 0, 0,
    u32(0), u32(0),             // creation, modification time (zero: deterministic)
    u32(1000), u32(durationMs), // movie timescale, duration (ms)
    u32(0x00010000),            // rate 1.0
    u16(0x0100),                // volume 1.0
    Buffer.alloc(10),           // reserved
    IDENTITY_MATRIX,
    Buffer.alloc(24),           // pre_defined
    u32(nextTrackId),           // next_track_ID
  );
}

function tkhd(trackDurationMs, width, height, { trackId = 1, volume = 0 } = {}) {
  return fullBox('tkhd', 0, 3,  // flags: enabled | in_movie
    u32(0), u32(0),             // creation, modification
    u32(trackId),               // track_ID
    u32(0),                     // reserved
    u32(trackDurationMs),
    Buffer.alloc(8),            // reserved
    u16(0), u16(0),             // layer, alternate_group
    u16(volume),                // volume (0 for video, 0x0100 for audio)
    u16(0),                     // reserved
    IDENTITY_MATRIX,
    u32(Math.round(width * 65536)), u32(Math.round(height * 65536)), // 16.16 fixed point
  );
}

function mdhd(mediaDuration, timescale) {
  return fullBox('mdhd', 0, 0,
    u32(0), u32(0),
    u32(timescale), u32(mediaDuration),
    u16(0x55c4), u16(0),        // language 'und', pre_defined
  );
}

function hdlr(handlerType = 'vide', name = 'VideoHandler') {
  return fullBox('hdlr', 0, 0,
    u32(0), Buffer.from(handlerType, 'ascii'),
    Buffer.alloc(12), Buffer.from(`${name}\0`, 'ascii'),
  );
}

function vmhd() { return fullBox('vmhd', 0, 1, u16(0), u16(0), u16(0), u16(0)); }
function smhd() { return fullBox('smhd', 0, 0, u16(0), u16(0)); }

function dinf() {
  const url = fullBox('url ', 0, 1); // self-contained
  const dref = fullBox('dref', 0, 0, u32(1), url);
  return box('dinf', dref);
}

/** VisualSampleEntry for an MJPEG track ('jpeg' fourcc). */
function jpegSampleEntry(width, height) {
  const compressor = Buffer.alloc(32);
  const name = 'GodlyFrames';
  compressor[0] = name.length;
  Buffer.from(name, 'ascii').copy(compressor, 1);
  return box('jpeg',
    Buffer.alloc(6), u16(1),          // reserved, data_reference_index
    u16(0), u16(0), u32(0),           // pre_defined, reserved, pre_defined
    u16(width), u16(height),
    u32(0x00480000), u32(0x00480000), // 72 dpi
    u32(0), u16(1),                   // reserved, frame_count
    compressor,
    u16(0x0018), u16(0xffff),         // depth 24, pre_defined -1
  );
}

/** AudioSampleEntry for an ISO-BMFF FLAC track ('fLaC' fourcc + 'dfLa' config box). */
function flacSampleEntry({ sampleRate, channels, bitsPerSample = 16, streamInfo }) {
  const dfLa = fullBox('dfLa', 0, 0, Buffer.from([0x80, 0x00, 0x00, 34]), streamInfo);
  return box('fLaC',
    Buffer.alloc(6), u16(1),          // reserved, data_reference_index
    Buffer.alloc(8),                  // reserved[2]
    u16(channels),                    // channelcount
    u16(bitsPerSample),               // samplesize
    u16(0), u16(0),                   // pre_defined, reserved
    u32((sampleRate << 16) >>> 0),    // samplerate (16.16 fixed point)
    dfLa,
  );
}

/** Prepare optional audio track specification from raw PCM or pre-encoded FLAC. */
function prepareAudioTrack(audio) {
  if (!audio) return null;
  const flac = audio.frames && audio.streamInfo
    ? audio
    : encodeFlacForMp4(audio.pcm, {
        sampleRate: audio.sampleRate || 44100,
        channels: audio.channels || 2,
        blockSize: audio.blockSize || 4096,
      });
  // Run-length encode stts from per-frame sampleCounts
  const runs = [];
  for (const count of flac.sampleCounts) {
    if (runs.length && runs[runs.length - 1].delta === count) runs[runs.length - 1].count++;
    else runs.push({ count: 1, delta: count });
  }
  const sttsBody = Buffer.concat(runs.map(r => Buffer.concat([u32(r.count), u32(r.delta)])));
  const stts = fullBox('stts', 0, 0, u32(runs.length), sttsBody);
  const frameSizes = flac.frames.map(f => f.length);
  const n = frameSizes.length;
  const durationMs = Math.round((flac.totalSamples / flac.sampleRate) * 1000);
  const sampleEntry = flacSampleEntry(flac);

  const buildTrak = stco => {
    const stsd = fullBox('stsd', 0, 0, u32(1), sampleEntry);
    const stsc = fullBox('stsc', 0, 0, u32(1), u32(1), u32(1), u32(1));
    const stsz = fullBox('stsz', 0, 0, u32(0), u32(n), Buffer.concat(frameSizes.map(s => u32(s))));
    const stbl = box('stbl', stsd, stts, stsc, stsz, stco);
    const minf = box('minf', smhd(), dinf(), stbl);
    return box('trak',
      tkhd(durationMs, 0, 0, { trackId: 2, volume: 0x0100 }),
      box('mdia', mdhd(flac.totalSamples, flac.sampleRate), hdlr('soun', 'SoundHandler'), minf));
  };

  return { frames: flac.frames, frameSizes, n, durationMs, buildTrak };
}

/**
 * Mux JPEG frames (+ optional native FLAC audio) into a deterministic MP4.
 * @param {Buffer[]} jpegs one baseline JPEG per frame
 * @param {object} options { width, height, fps, audio }
 * @returns {Buffer} mp4 file bytes
 */
export function muxMp4(jpegs, { width, height, fps = 30, audio = null } = {}) {
  if (!Array.isArray(jpegs) || jpegs.length === 0) throw new Error('muxMp4: supply at least one JPEG frame');
  if (!Number.isFinite(fps) || fps <= 0) throw new Error(`muxMp4: fps must be positive, got ${fps}`);
  if (!width || !height) throw new Error('muxMp4: width and height are required');
  const timescale = 90000;
  const delta = Math.round(timescale / fps);
  const frameSizes = jpegs.map(j => j.length);
  const n = frameSizes.length;
  const mediaDuration = delta * n;
  const trackDurationMs = Math.round((mediaDuration / timescale) * 1000);
  const audioTrack = prepareAudioTrack(audio);
  const movieDurationMs = audioTrack ? Math.max(trackDurationMs, audioTrack.durationMs) : trackDurationMs;

  const ftyp = box('ftyp',
    Buffer.from('isom', 'ascii'), u32(0x200),
    Buffer.from('isom', 'ascii'), Buffer.from('iso2', 'ascii'), Buffer.from('mp41', 'ascii'),
  );

  const buildMoov = (videoStco, audioStco) => {
    const stsd = fullBox('stsd', 0, 0, u32(1), jpegSampleEntry(width, height));
    const stts = fullBox('stts', 0, 0, u32(1), u32(n), u32(delta));
    const stsc = fullBox('stsc', 0, 0, u32(1), u32(1), u32(1), u32(1));
    const stsz = fullBox('stsz', 0, 0, u32(0), u32(n), Buffer.concat(frameSizes.map(s => u32(s))));
    const stbl = box('stbl', stsd, stts, stsc, stsz, videoStco);
    const minf = box('minf', vmhd(), dinf(), stbl);
    const vTrak = box('trak', tkhd(trackDurationMs, width, height),
      box('mdia', mdhd(mediaDuration, timescale), hdlr('vide', 'VideoHandler'), minf));
    if (!audioTrack) return box('moov', mvhd(movieDurationMs, 2), vTrak);
    return box('moov', mvhd(movieDurationMs, 3), vTrak, audioTrack.buildTrak(audioStco));
  };

  const moovSized = buildMoov(
    fullBox('stco', 0, 0, u32(n), Buffer.alloc(n * 4)),
    audioTrack ? fullBox('stco', 0, 0, u32(audioTrack.n), Buffer.alloc(audioTrack.n * 4)) : null,
  );
  const mdatStart = ftyp.length + moovSized.length + 8;
  const videoOffsets = Buffer.alloc(n * 4);
  let cursor = mdatStart;
  for (let i = 0; i < n; i++) { videoOffsets.writeUInt32BE(cursor, i * 4); cursor += frameSizes[i]; }
  let audioOffsets = null;
  if (audioTrack) {
    audioOffsets = Buffer.alloc(audioTrack.n * 4);
    for (let i = 0; i < audioTrack.n; i++) {
      audioOffsets.writeUInt32BE(cursor, i * 4);
      cursor += audioTrack.frameSizes[i];
    }
  }
  const moov = buildMoov(
    fullBox('stco', 0, 0, u32(n), videoOffsets),
    audioTrack ? fullBox('stco', 0, 0, u32(audioTrack.n), audioOffsets) : null,
  );
  if (moov.length !== moovSized.length) {
    throw new Error('muxMp4: internal size mismatch while patching chunk offsets');
  }

  const mdat = audioTrack ? box('mdat', ...jpegs, ...audioTrack.frames) : box('mdat', ...jpegs);
  return Buffer.concat([ftyp, moov, mdat]);
}

/** avcC (AVCDecoderConfigurationRecord) from SPS/PPS NAL units (header included). */
function avcCBox(sps, pps) {
  if (!sps || sps.length < 4 || (sps[0] & 0x1f) !== 7) throw new Error('muxMp4Avc: sps must be an SPS NAL unit (type 7)');
  if (!pps || pps.length < 2 || (pps[0] & 0x1f) !== 8) throw new Error('muxMp4Avc: pps must be a PPS NAL unit (type 8)');
  return box('avcC',
    Buffer.from([1, sps[1], sps[2], sps[3], 0xff, 0xe1]),
    u16(sps.length), Buffer.from(sps),
    Buffer.from([1]),
    u16(pps.length), Buffer.from(pps));
}

/** VisualSampleEntry for an H.264 track ('avc1' fourcc + avcC). */
function avcSampleEntry(width, height, sps, pps) {
  const compressor = Buffer.alloc(32);
  const name = 'GodlyFrames';
  compressor[0] = name.length;
  Buffer.from(name, 'ascii').copy(compressor, 1);
  return box('avc1',
    Buffer.alloc(6), u16(1),
    u16(0), u16(0), u32(0), u32(0), u32(0),
    u16(width), u16(height),
    u32(0x00480000), u32(0x00480000),
    u32(0), u16(1),
    compressor,
    u16(0x0018), u16(0xffff),
    avcCBox(sps, pps));
}

/** Strip an Annex-B start code prefix if present. */
function stripStartCode(nal) {
  if (nal.length > 3 && nal[0] === 0 && nal[1] === 0 && nal[2] === 0 && nal[3] === 1) return nal.subarray(4);
  if (nal.length > 2 && nal[0] === 0 && nal[1] === 0 && nal[2] === 1) return nal.subarray(3);
  return nal;
}

/**
 * Mux H.264 frames (+ optional native FLAC audio) into a deterministic MP4
 * with an 'avc1' video track and optional 'fLaC' audio track.
 * @param {(Buffer|Buffer[])[]} nalFrames one NAL per frame, or NAL arrays
 * @param {object} options { sps, pps, width, height, fps = 30, audio = null }
 * @returns {Buffer} mp4 file bytes
 */
export function muxMp4Avc(nalFrames, { sps, pps, width, height, fps = 30, audio = null } = {}) {
  if (!Array.isArray(nalFrames) || nalFrames.length === 0) throw new Error('muxMp4Avc: supply at least one frame');
  if (!Number.isFinite(fps) || fps <= 0) throw new Error(`muxMp4Avc: fps must be positive, got ${fps}`);
  if (!width || !height) throw new Error('muxMp4Avc: width and height are required');
  const samples = nalFrames.map(frame => {
    const nals = (Array.isArray(frame) ? frame : [frame]).map(n => stripStartCode(Buffer.from(n)));
    if (!nals.length || nals.some(n => n.length === 0)) throw new Error('muxMp4Avc: each frame needs at least one non-empty NAL unit');
    return Buffer.concat(nals.map(n => Buffer.concat([u32(n.length), n])));
  });
  const timescale = 90000;
  const delta = Math.round(timescale / fps);
  const frameSizes = samples.map(s => s.length);
  const n = frameSizes.length;
  const mediaDuration = delta * n;
  const trackDurationMs = Math.round((mediaDuration / timescale) * 1000);
  const audioTrack = prepareAudioTrack(audio);
  const movieDurationMs = audioTrack ? Math.max(trackDurationMs, audioTrack.durationMs) : trackDurationMs;

  const ftyp = box('ftyp',
    Buffer.from('isom', 'ascii'), u32(0x200),
    Buffer.from('isom', 'ascii'), Buffer.from('iso2', 'ascii'),
    Buffer.from('avc1', 'ascii'), Buffer.from('mp41', 'ascii'),
  );

  const sampleEntry = avcSampleEntry(width, height, sps, pps);
  const buildMoov = (videoStco, audioStco) => {
    const stsd = fullBox('stsd', 0, 0, u32(1), sampleEntry);
    const stts = fullBox('stts', 0, 0, u32(1), u32(n), u32(delta));
    const stsc = fullBox('stsc', 0, 0, u32(1), u32(1), u32(1), u32(1));
    const stsz = fullBox('stsz', 0, 0, u32(0), u32(n), Buffer.concat(frameSizes.map(s => u32(s))));
    const syncSamples = Buffer.alloc(n * 4);
    for (let i = 0; i < n; i++) syncSamples.writeUInt32BE(i + 1, i * 4);
    const stss = fullBox('stss', 0, 0, u32(n), syncSamples);
    const stbl = box('stbl', stsd, stts, stsc, stsz, stss, videoStco);
    const minf = box('minf', vmhd(), dinf(), stbl);
    const vTrak = box('trak', tkhd(trackDurationMs, width, height),
      box('mdia', mdhd(mediaDuration, timescale), hdlr('vide', 'VideoHandler'), minf));
    if (!audioTrack) return box('moov', mvhd(movieDurationMs, 2), vTrak);
    return box('moov', mvhd(movieDurationMs, 3), vTrak, audioTrack.buildTrak(audioStco));
  };

  const moovSized = buildMoov(
    fullBox('stco', 0, 0, u32(n), Buffer.alloc(n * 4)),
    audioTrack ? fullBox('stco', 0, 0, u32(audioTrack.n), Buffer.alloc(audioTrack.n * 4)) : null,
  );
  const mdatStart = ftyp.length + moovSized.length + 8;
  const videoOffsets = Buffer.alloc(n * 4);
  let cursor = mdatStart;
  for (let i = 0; i < n; i++) { videoOffsets.writeUInt32BE(cursor, i * 4); cursor += frameSizes[i]; }
  let audioOffsets = null;
  if (audioTrack) {
    audioOffsets = Buffer.alloc(audioTrack.n * 4);
    for (let i = 0; i < audioTrack.n; i++) {
      audioOffsets.writeUInt32BE(cursor, i * 4);
      cursor += audioTrack.frameSizes[i];
    }
  }
  const moov = buildMoov(
    fullBox('stco', 0, 0, u32(n), videoOffsets),
    audioTrack ? fullBox('stco', 0, 0, u32(audioTrack.n), audioOffsets) : null,
  );
  if (moov.length !== moovSized.length) {
    throw new Error('muxMp4Avc: internal size mismatch while patching chunk offsets');
  }

  const mdat = audioTrack ? box('mdat', ...samples, ...audioTrack.frames) : box('mdat', ...samples);
  return Buffer.concat([ftyp, moov, mdat]);
}

/**
 * Walk top-level ISO-BMFF boxes. Used by tests and `godly formats` to
 * verify produced containers without external tools.
 */
export function parseTopLevelBoxes(buf) {
  const out = [];
  let i = 0;
  while (i + 8 <= buf.length) {
    const size = buf.readUInt32BE(i);
    const type = buf.toString('ascii', i + 4, i + 8);
    if (size < 8) throw new Error(`parseTopLevelBoxes: invalid box size ${size} at ${i}`);
    out.push({ type, size, start: i });
    i += size;
  }
  return out;
}
