/**
 * Zero-dependency RFC 9639 lossless FLAC encoder for native MP4 audio muxing.
 *
 * Uses SUBFRAME_VERBATIM (16-bit signed PCM) with normative CRC-8 (poly 0x07),
 * CRC-16 (poly 0x8005), and STREAMINFO MD5 checksum. Produces spec-compliant
 * FLAC frames and STREAMINFO metadata for ISO BMFF `fLaC`/`dfLa` MP4 tracks
 * (natively playable in Chrome, Firefox, Edge, Safari, VLC, and FFmpeg) as
 * well as standalone `.flac` files.
 */
import { createHash } from 'node:crypto';

const CRC8_TABLE = new Uint8Array(256);
const CRC16_TABLE = new Uint16Array(256);
for (let i = 0; i < 256; i++) {
  let c8 = i;
  for (let b = 0; b < 8; b++) c8 = (c8 & 0x80) ? ((c8 << 1) ^ 0x07) & 0xff : (c8 << 1) & 0xff;
  CRC8_TABLE[i] = c8;
  let c16 = i << 8;
  for (let b = 0; b < 8; b++) c16 = (c16 & 0x8000) ? ((c16 << 1) ^ 0x8005) & 0xffff : (c16 << 1) & 0xffff;
  CRC16_TABLE[i] = c16;
}

export function crc8(bytes, length = bytes.length) {
  let c = 0;
  for (let i = 0; i < length; i++) c = CRC8_TABLE[c ^ bytes[i]];
  return c;
}

export function crc16(bytes, length = bytes.length) {
  let c = 0;
  for (let i = 0; i < length; i++) c = ((c << 8) ^ CRC16_TABLE[((c >>> 8) ^ bytes[i]) & 0xff]) & 0xffff;
  return c;
}

/** Encode a non-negative integer using FLAC's extended UTF-8 frame-number coding. */
function encodeUtf8Number(n) {
  if (n < 0x80) return [n];
  if (n < 0x800) return [0xc0 | (n >>> 6), 0x80 | (n & 0x3f)];
  if (n < 0x10000) return [0xe0 | (n >>> 12), 0x80 | ((n >>> 6) & 0x3f), 0x80 | (n & 0x3f)];
  if (n < 0x200000) return [0xf0 | (n >>> 18), 0x80 | ((n >>> 12) & 0x3f), 0x80 | ((n >>> 6) & 0x3f), 0x80 | (n & 0x3f)];
  throw new Error(`encodeFlac: frame index ${n} exceeds UTF-8 coding range`);
}

function sampleRateCodeFor(rate) {
  const map = { 88200: 1, 176400: 2, 192000: 3, 8000: 4, 16000: 5, 22050: 6, 24000: 7, 32000: 8, 44100: 9, 48000: 10, 96000: 11 };
  if (map[rate] !== undefined) return { code: map[rate], extra: [] };
  if (rate <= 65535) return { code: 0x0d, extra: [(rate >>> 8) & 0xff, rate & 0xff] };
  throw new Error(`encodeFlac: unsupported sample rate ${rate}`);
}

/** Convert Float32Array interleaved [-1, 1] or Int16Array into Int16Array. */
function toInt16Pcm(pcm) {
  if (pcm instanceof Int16Array) return pcm;
  const out = new Int16Array(pcm.length);
  for (let i = 0; i < pcm.length; i++) {
    const s = Math.max(-1, Math.min(1, pcm[i]));
    out[i] = s < 0 ? Math.round(s * 32768) : Math.round(s * 32767);
  }
  return out;
}

/** Build the 34-byte STREAMINFO metadata payload (without the 4-byte block header). */
function buildStreamInfo({ minBlockSize, maxBlockSize, minFrameSize, maxFrameSize, sampleRate, channels, bitsPerSample, totalSamples, md5 }) {
  const out = Buffer.alloc(34);
  out.writeUInt16BE(minBlockSize, 0);
  out.writeUInt16BE(maxBlockSize, 2);
  out.writeUIntBE(minFrameSize, 4, 3);
  out.writeUIntBE(maxFrameSize, 7, 3);
  // 20-bit sampleRate | 3-bit (channels - 1) | 5-bit (bps - 1) | 36-bit totalSamples = 8 bytes
  const sr = BigInt(sampleRate & 0xfffff);
  const ch = BigInt((channels - 1) & 0x7);
  const bps = BigInt((bitsPerSample - 1) & 0x1f);
  const ts = BigInt(totalSamples) & 0xfffffffffn;
  const packed = (sr << 44n) | (ch << 41n) | (bps << 36n) | ts;
  out.writeBigUInt64BE(packed, 10);
  md5.copy(out, 18, 0, 16);
  return out;
}

/**
 * Encode interleaved audio PCM into lossless FLAC frames + STREAMINFO for MP4 muxing.
 * @param {Float32Array|Int16Array} pcm interleaved samples
 * @param {object} options { sampleRate = 44100, channels = 2, blockSize = 4096 }
 */
export function encodeFlacForMp4(pcm, { sampleRate = 44100, channels = 2, blockSize = 4096 } = {}) {
  if (channels < 1 || channels > 8) throw new Error(`encodeFlac: channels must be 1..8, got ${channels}`);
  if (blockSize < 16 || blockSize > 65535) throw new Error(`encodeFlac: invalid blockSize ${blockSize}`);
  const int16 = toInt16Pcm(pcm);
  const totalSamples = Math.floor(int16.length / channels);
  if (totalSamples === 0) throw new Error('encodeFlac: audio buffer is empty');

  // Compute MD5 of interleaved little-endian signed 16-bit PCM (RFC 9639 §8.2)
  const leBytes = Buffer.alloc(totalSamples * channels * 2);
  for (let i = 0; i < totalSamples * channels; i++) leBytes.writeInt16LE(int16[i], i * 2);
  const md5 = createHash('md5').update(leBytes).digest();

  const { code: srCode, extra: srExtra } = sampleRateCodeFor(sampleRate);
  const chanAssign = channels - 1; // 0=mono, 1=independent stereo, etc.
  const sampleSizeCode = 0b100;    // 16 bits per sample

  const frames = [];
  const sampleCounts = [];
  let minBlockSize = Infinity, maxBlockSize = 0;
  let minFrameSize = Infinity, maxFrameSize = 0;

  let offset = 0;
  let frameIndex = 0;
  while (offset < totalSamples) {
    const count = Math.min(blockSize, totalSamples - offset);
    // Header bytes
    const headerBytes = [
      0xff, 0xf8,                                      // sync 14b + reserved 0 + fixed blocking 0
      (0x07 << 4) | (srCode & 0x0f),                   // 0x07 = 16-bit (blockSize - 1) follows
      ((chanAssign & 0x0f) << 4) | ((sampleSizeCode & 0x07) << 1),
      ...encodeUtf8Number(frameIndex),
      ((count - 1) >>> 8) & 0xff, (count - 1) & 0xff,
      ...srExtra,
    ];
    headerBytes.push(crc8(headerBytes));

    // Body: header + (channels * (1-byte verbatim subframe header + count * 2 bytes BE)) + 2-byte CRC16
    const frameLen = headerBytes.length + channels * (1 + count * 2) + 2;
    const frame = Buffer.alloc(frameLen);
    for (let i = 0; i < headerBytes.length; i++) frame[i] = headerBytes[i];
    let pos = headerBytes.length;
    for (let c = 0; c < channels; c++) {
      frame[pos++] = 0x02; // 0 (pad) | 000001 (SUBFRAME_VERBATIM) | 0 (no wasted bits)
      for (let s = 0; s < count; s++) {
        frame.writeInt16BE(int16[(offset + s) * channels + c], pos);
        pos += 2;
      }
    }
    const c16 = crc16(frame, pos);
    frame.writeUInt16BE(c16, pos);

    frames.push(frame);
    sampleCounts.push(count);
    if (count < minBlockSize) minBlockSize = count;
    if (count > maxBlockSize) maxBlockSize = count;
    if (frameLen < minFrameSize) minFrameSize = frameLen;
    if (frameLen > maxFrameSize) maxFrameSize = frameLen;

    offset += count;
    frameIndex++;
  }

  const streamInfo = buildStreamInfo({
    minBlockSize, maxBlockSize, minFrameSize, maxFrameSize,
    sampleRate, channels, bitsPerSample: 16, totalSamples, md5,
  });

  return { frames, sampleCounts, streamInfo, sampleRate, channels, bitsPerSample: 16, totalSamples };
}

/** Encode a standalone `.flac` audio file Buffer. */
export function encodeFlacFile(pcm, options = {}) {
  const { frames, streamInfo } = encodeFlacForMp4(pcm, options);
  const magic = Buffer.from('fLaC', 'ascii');
  const blockHeader = Buffer.from([0x80, 0x00, 0x00, 34]); // last metadata block, type 0 (STREAMINFO), len 34
  return Buffer.concat([magic, blockHeader, streamInfo, ...frames]);
}
