/**
 * Format dispatcher and encoder probe for Godly Frames.
 *
 * Every path is deterministic:
 *  - `mp4`  native MJPEG-in-MP4 muxer (zero dependencies, byte-identical)
 *  - `mp4`  native pure-JS H.264 encoder + avc1 muxer (`encoder: 'h264'`)
 *  - `mp4`  via installed FFmpeg with pinned bit-exact flags (universal playback)
 *  - `gif`  dependency-free GIF89a
 *  - `apng` lossless animated PNG
 *  - `png`  numbered frame sequence
 *
 * `probeEncoders()` reports what this machine can do — the AnimForge-style
 * backend probe, extended with the built-in native muxer: MP4 never
 * requires an external tool here.
 */

import { spawnSync } from 'node:child_process';
import { encodeJpeg } from './jpeg.js';
import { muxMp4, muxMp4Avc, parseTopLevelBoxes } from './mp4.js';
import { encodeH264 } from './h264.js';
import { encodeApng } from './apng.js';
import { encodeGif } from './gif.js';
import { encodePng } from './png.js';

export const FORMATS = ['mp4', 'gif', 'apng', 'png'];

/** Locate FFmpeg without failing when absent (probe, never a hard dependency). */
export function findFfmpeg() {
  try {
    const out = spawnSync('which', ['ffmpeg'], { encoding: 'utf8' });
    const path = (out.stdout || '').trim();
    return path || null;
  } catch {
    return null;
  }
}

/** Report available deterministic output paths for this machine. */
export function probeEncoders() {
  const ffmpeg = findFfmpeg();
  return {
    native: { mp4: true, h264: true, gif: true, apng: true, png: true }, // built-in, zero deps
    ffmpeg: ffmpeg ? { path: ffmpeg, formats: ['mp4'], flags: BITEXACT_FLAGS } : null,
    deterministic: true,
    defaultFormat: 'mp4',
  };
}

/**
 * FFmpeg flags pinned for reproducible encoding (no timestamps, no variance).
 * Split into input-side and output-side sets — FFmpeg requires each option
 * on the correct side of `-i`.
 */
export const INPUT_BITEXACT_FLAGS = ['-fflags', '+bitexact'];
export const OUTPUT_BITEXACT_FLAGS = ['-flags:v', '+bitexact', '-fps_mode', 'passthrough', '-bitexact', '-movflags', 'faststart'];
export const BITEXACT_FLAGS = [...INPUT_BITEXACT_FLAGS, ...OUTPUT_BITEXACT_FLAGS];

/**
 * Encode RGB frames into a chosen container.
 * @param {Uint8Array[]} rgbFrames width*height*3 each
 * @param {object} options { format, fps, width, height, quality, encoder, qp }
 *        encoder 'h264' (mp4 only) selects the native pure-JS H.264 encoder
 *        at quantization parameter qp (0..51, default 26) instead of MJPEG;
 *        container is then 'mp4-h264'.
 */
export function encodeVideo(rgbFrames, { format = 'mp4', fps = 30, width, height, quality = 82, encoder = 'native', qp = 26, audio = null } = {}) {
  if (!FORMATS.includes(format)) {
    throw new Error(`encodeVideo: unknown format "${format}". Supported: ${FORMATS.join(', ')}`);
  }
  if (!Array.isArray(rgbFrames) || rgbFrames.length === 0) throw new Error('encodeVideo: supply at least one RGB frame');
  if (encoder === 'h264' && format !== 'mp4') throw new Error('encodeVideo: encoder "h264" is only available with format "mp4"');
  const total = rgbFrames[0].length / 3;
  if (width === undefined && height !== undefined) {
    if (total % height !== 0) throw new Error(`encodeVideo: ${total} pixels do not divide by height ${height}`);
    width = total / height;
  }
  if (height === undefined && width !== undefined) {
    if (total % width !== 0) throw new Error(`encodeVideo: ${total} pixels do not divide by width ${width}`);
    height = total / width;
  }
  if (width === undefined && height === undefined) {
    const side = Math.round(Math.sqrt(total));
    if (side * side !== total) throw new Error(`encodeVideo: cannot infer dimensions from ${total} pixels; pass width/height`);
    width = side; height = side;
  }
  switch (format) {
    case 'mp4': {
      if (encoder === 'h264') {
        const enc = encodeH264(rgbFrames, { width, height, fps, qp });
        const mp4 = muxMp4Avc(enc.slices, { sps: enc.sps, pps: enc.pps, width, height, fps, audio });
        return { data: mp4, container: audio ? 'mp4-h264-flac' : 'mp4-h264', encoder: 'native-h264', frames: rgbFrames.length, hasAudio: !!audio };
      }
      if (encoder !== 'native') throw new Error(`encodeVideo: unknown mp4 encoder "${encoder}" (use 'native' or 'h264')`);
      const jpegs = rgbFrames.map(f => encodeJpeg(f, width, height, { quality }));
      const mp4 = muxMp4(jpegs, { width, height, fps, audio });
      return { data: mp4, container: audio ? 'mp4-mjpeg-flac' : 'mp4-mjpeg', encoder: 'native', frames: rgbFrames.length, hasAudio: !!audio };
    }
    case 'gif': {
      const delay = Math.max(20, Math.round(1000 / fps));
      return { data: encodeGif(rgbFrames, width, height, { delay, loop: 0 }), container: 'gif', encoder: 'native', frames: rgbFrames.length };
    }
    case 'apng':
      return { data: encodeApng(rgbFrames, width, height, { fps }), container: 'apng', encoder: 'native', frames: rgbFrames.length };
    case 'png':
      return {
        data: null,
        pngFrames: rgbFrames.map(f => encodePng(f, width, height)),
        container: 'png-sequence', encoder: 'native', frames: rgbFrames.length,
      };
    default: throw new Error('unreachable');
  }
}

/** Validate a muxed MP4 container structurally without external tools. */
export function inspectMp4(mp4) {
  const boxes = parseTopLevelBoxes(mp4);
  const types = boxes.map(b => b.type);
  const valid = types[0] === 'ftyp' && types.includes('moov') && types.includes('mdat')
    && boxes.reduce((acc, b) => acc + b.size, 0) === mp4.length;
  return { boxes, types, valid };
}

/**
 * Optional FFmpeg encode with pinned bit-exact arguments. Returns null when
 * FFmpeg is absent — callers should fall back to the native muxer, which is
 * why MP4 here never *requires* FFmpeg (unlike HyperFrames/AnimForge).
 */
export function encodeWithFfmpeg(inputPattern, outputPath, { fps = 30, crf = 18 } = {}) {
  const ffmpeg = findFfmpeg();
  if (!ffmpeg) return { ok: false, reason: 'ffmpeg not found on PATH' };
  const args = [
    '-y', '-framerate', String(fps), ...INPUT_BITEXACT_FLAGS, '-i', inputPattern,
    ...OUTPUT_BITEXACT_FLAGS,
    '-c:v', 'libx264', '-crf', String(crf), '-pix_fmt', 'yuv420p',
    '-threads', '1', // frame-threading changes rate control; pin it for reproducibility
    '-metadata', 'creation_time=1970-01-01T00:00:00Z',
    '-color_range', 'tv',
    outputPath,
  ];
  const result = spawnSync(ffmpeg, args, { encoding: 'utf8', timeout: 120000 });
  return { ok: result.status === 0, reason: result.status === 0 ? null : (result.stderr || `ffmpeg exited ${result.status}`), args };
}
