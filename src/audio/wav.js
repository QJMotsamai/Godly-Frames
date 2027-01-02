/**
 * Zero-dependency deterministic PCM WAV reader & writer.
 *
 * Decodes 8/16/24/32-bit integer PCM and 32-bit IEEE float WAV files into
 * stereo interleaved Float32Array samples in [-1, 1], with deterministic
 * linear resampling when the source sample rate differs from targetSampleRate.
 */

export function decodeWav(buffer, { targetSampleRate = null, targetChannels = 2 } = {}) {
  const buf = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
  if (buf.length < 44 || buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WAVE') {
    throw new Error('decodeWav: not a valid RIFF/WAVE file');
  }
  let fmt = null, dataStart = -1, dataSize = 0;
  let offset = 12;
  while (offset + 8 <= buf.length) {
    const id = buf.toString('ascii', offset, offset + 4);
    const size = buf.readUInt32LE(offset + 4);
    const body = offset + 8;
    if (id === 'fmt ') {
      fmt = {
        audioFormat: buf.readUInt16LE(body),
        channels: buf.readUInt16LE(body + 2),
        sampleRate: buf.readUInt32LE(body + 4),
        bitsPerSample: buf.readUInt16LE(body + 14),
      };
    } else if (id === 'data') {
      dataStart = body;
      dataSize = Math.min(size, buf.length - body);
    }
    offset = body + size + (size & 1);
  }
  if (!fmt || dataStart < 0) throw new Error('decodeWav: missing fmt or data chunk');
  const { audioFormat, channels, sampleRate, bitsPerSample } = fmt;
  if (audioFormat !== 1 && audioFormat !== 3) {
    throw new Error(`decodeWav: unsupported WAV format ${audioFormat} (only PCM=1 and IEEE float=3 supported)`);
  }
  const bytesPerSample = bitsPerSample >> 3;
  const frameCount = Math.floor(dataSize / (bytesPerSample * channels));
  const raw = new Float32Array(frameCount * channels);

  for (let i = 0; i < frameCount * channels; i++) {
    const p = dataStart + i * bytesPerSample;
    if (audioFormat === 3 && bitsPerSample === 32) {
      raw[i] = buf.readFloatLE(p);
    } else if (bitsPerSample === 8) {
      raw[i] = (buf[p] - 128) / 128;
    } else if (bitsPerSample === 16) {
      raw[i] = buf.readInt16LE(p) / 32768;
    } else if (bitsPerSample === 24) {
      let v = buf[p] | (buf[p + 1] << 8) | (buf[p + 2] << 16);
      if (v & 0x800000) v |= ~0xffffff;
      raw[i] = v / 8388608;
    } else if (bitsPerSample === 32) {
      raw[i] = buf.readInt32LE(p) / 2147483648;
    } else {
      throw new Error(`decodeWav: unsupported bit depth ${bitsPerSample}`);
    }
  }

  // Channel conversion (mono <-> stereo)
  const outCh = targetChannels || channels;
  let aligned;
  if (channels === outCh) {
    aligned = raw;
  } else {
    aligned = new Float32Array(frameCount * outCh);
    for (let f = 0; f < frameCount; f++) {
      if (outCh === 2 && channels === 1) {
        const s = raw[f];
        aligned[f * 2] = s;
        aligned[f * 2 + 1] = s;
      } else if (outCh === 1) {
        let sum = 0;
        for (let c = 0; c < channels; c++) sum += raw[f * channels + c];
        aligned[f] = sum / channels;
      } else {
        for (let c = 0; c < outCh; c++) aligned[f * outCh + c] = raw[f * channels + (c % channels)];
      }
    }
  }

  // Deterministic linear resampling if targetSampleRate is requested
  const outRate = targetSampleRate || sampleRate;
  if (outRate === sampleRate) {
    return { pcm: aligned, sampleRate: outRate, channels: outCh, frames: frameCount, duration: frameCount / outRate };
  }
  const outFrames = Math.max(1, Math.round(frameCount * (outRate / sampleRate)));
  const resampled = new Float32Array(outFrames * outCh);
  const ratio = sampleRate / outRate;
  for (let i = 0; i < outFrames; i++) {
    const srcPos = i * ratio;
    const i0 = Math.min(frameCount - 1, Math.floor(srcPos));
    const i1 = Math.min(frameCount - 1, i0 + 1);
    const frac = srcPos - i0;
    for (let c = 0; c < outCh; c++) {
      const a = aligned[i0 * outCh + c];
      const b = aligned[i1 * outCh + c];
      resampled[i * outCh + c] = a + (b - a) * frac;
    }
  }
  return { pcm: resampled, sampleRate: outRate, channels: outCh, frames: outFrames, duration: outFrames / outRate };
}

/** Encode interleaved Float32Array [-1, 1] PCM into a deterministic 16-bit PCM WAV Buffer. */
export function encodeWav(pcm, { sampleRate = 44100, channels = 2 } = {}) {
  const sampleCount = pcm.length;
  const dataSize = sampleCount * 2;
  const buf = Buffer.alloc(44 + dataSize);
  buf.write('RIFF', 0, 'ascii');
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8, 'ascii');
  buf.write('fmt ', 12, 'ascii');
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(channels, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * channels * 2, 28);
  buf.writeUInt16LE(channels * 2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36, 'ascii');
  buf.writeUInt32LE(dataSize, 40);
  for (let i = 0; i < sampleCount; i++) {
    const s = Math.max(-1, Math.min(1, pcm[i]));
    buf.writeInt16LE(s < 0 ? Math.round(s * 32768) : Math.round(s * 32767), 44 + i * 2);
  }
  return buf;
}
