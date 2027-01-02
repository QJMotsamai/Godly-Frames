/**
 * Deterministic multi-track timeline audio mixer.
 *
 * Combines music beds, voiceover tracks, and frame-synced SFX with smooth
 * cosine fades, stereo panning, automatic voiceover ducking, and a soft-clip
 * mastering limiter. Same inputs => bit-identical PCM.
 */

export class AudioTimeline {
  constructor({ duration, sampleRate = 44100, channels = 2 } = {}) {
    if (!Number.isFinite(duration) || duration <= 0) throw new Error('AudioTimeline: positive duration required');
    this.duration = duration;
    this.sampleRate = sampleRate;
    this.channels = channels;
    this.totalFrames = Math.ceil(duration * sampleRate);
    this.tracks = [];
  }

  /**
   * Add an audio clip (stereo interleaved Float32Array) at `start` seconds.
   * Role can be `'music' | 'voice' | 'sfx'`; `'voice'` tracks automatically
   * trigger ducking on `'music'` tracks when `duckMusic` is enabled.
   */
  addTrack({ pcm, start = 0, volume = 1, fadeIn = 0.01, fadeOut = 0.02, pan = 0, role = 'sfx' }) {
    this.tracks.push({ pcm, start, volume, fadeIn, fadeOut, pan, role });
    return this;
  }

  /** Mix all tracks into a mastered stereo Float32Array. */
  mix({ duckMusic = 0.35, masterGain = 0.92 } = {}) {
    const { totalFrames, sampleRate, channels } = this;
    const out = new Float32Array(totalFrames * channels);

    // Precompute voice envelope for automatic music ducking
    const voiceEnv = new Float32Array(totalFrames);
    let hasVoice = false;
    for (const tr of this.tracks) {
      if (tr.role !== 'voice') continue;
      hasVoice = true;
      const s0 = Math.max(0, Math.round(tr.start * sampleRate));
      const frames = Math.floor(tr.pcm.length / channels);
      for (let i = 0; i < frames && s0 + i < totalFrames; i++) {
        let amp = 0;
        for (let c = 0; c < channels; c++) amp = Math.max(amp, Math.abs(tr.pcm[i * channels + c]));
        if (amp > voiceEnv[s0 + i]) voiceEnv[s0 + i] = amp;
      }
    }
    if (hasVoice) {
      // Smooth attack/release envelope follower (~60ms attack, ~250ms release)
      let env = 0;
      const atk = Math.exp(-1 / (sampleRate * 0.04));
      const rel = Math.exp(-1 / (sampleRate * 0.25));
      for (let i = 0; i < totalFrames; i++) {
        const target = Math.min(1, voiceEnv[i] * 3.5);
        env = target > env ? target + (env - target) * atk : target + (env - target) * rel;
        voiceEnv[i] = env;
      }
    }

    for (const tr of this.tracks) {
      const startSample = Math.round(tr.start * sampleRate);
      const clipFrames = Math.floor(tr.pcm.length / channels);
      const fadeInSamples = Math.max(1, Math.round(tr.fadeIn * sampleRate));
      const fadeOutSamples = Math.max(1, Math.round(tr.fadeOut * sampleRate));
      const panL = Math.cos((Math.max(-1, Math.min(1, tr.pan)) + 1) * Math.PI * 0.25);
      const panR = Math.sin((Math.max(-1, Math.min(1, tr.pan)) + 1) * Math.PI * 0.25);

      for (let i = 0; i < clipFrames; i++) {
        const dstIdx = startSample + i;
        if (dstIdx < 0 || dstIdx >= totalFrames) continue;
        let env = 1;
        if (i < fadeInSamples) env *= 0.5 - 0.5 * Math.cos((i / fadeInSamples) * Math.PI);
        if (i > clipFrames - fadeOutSamples) {
          const rem = clipFrames - i;
          env *= 0.5 - 0.5 * Math.cos((rem / fadeOutSamples) * Math.PI);
        }
        let gain = tr.volume * env;
        if (hasVoice && tr.role === 'music') {
          gain *= 1 - (1 - duckMusic) * voiceEnv[dstIdx];
        }
        if (channels === 2) {
          out[dstIdx * 2] += tr.pcm[i * 2] * gain * panL * 1.4142;
          out[dstIdx * 2 + 1] += tr.pcm[i * 2 + 1] * gain * panR * 1.4142;
        } else {
          for (let c = 0; c < channels; c++) out[dstIdx * channels + c] += tr.pcm[i * channels + c] * gain;
        }
      }
    }

    // Soft-clip tanh mastering limiter prevents digital clipping while preserving punch
    for (let i = 0; i < out.length; i++) {
      out[i] = Math.tanh(out[i] * masterGain);
    }
    return { pcm: out, sampleRate, channels, frames: totalFrames, duration: this.duration };
  }
}
