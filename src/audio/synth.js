/**
 * Deterministic procedural studio audio & foley synthesizer.
 *
 * Generates commercial launch beds, beat-synced electronic pulses, cinematic
 * risers, whooshes, bass impacts, and UI chimes purely from math — zero
 * external audio files, zero randomness, bit-exact across runs.
 */
import { AudioTimeline } from './mixer.js';

const TAU = Math.PI * 2;
const midiToHz = m => 440 * (2 ** ((m - 69) / 12));

/** Deterministic stateless white-noise hash in [-1, 1]. */
function hashNoise(i, seed = 1) {
  let x = (i * 374761393 + seed * 668265263) | 0;
  x = Math.imul(x ^ (x >>> 13), 1274126177);
  x = x ^ (x >>> 16);
  return ((x >>> 0) / 2147483648) - 1;
}

/** Smooth cinematic whoosh transition SFX. */
export function synthWhoosh({ duration = 0.55, sampleRate = 44100, peakFreq = 900, pitch = 180 } = {}) {
  const n = Math.max(1, Math.round(duration * sampleRate));
  const out = new Float32Array(n * 2);
  let lpL = 0, lpR = 0;
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const env = Math.sin(t * Math.PI) ** 1.6;
    const cutoff = Math.min(0.45, (120 + peakFreq * env) / sampleRate);
    const nL = hashNoise(i, 11), nR = hashNoise(i, 29);
    lpL += (nL - lpL) * cutoff;
    lpR += (nR - lpR) * cutoff;
    const tone = Math.sin(TAU * (pitch + 240 * env) * (i / sampleRate)) * 0.25;
    const sL = (lpL * 1.8 + tone) * env;
    const sR = (lpR * 1.8 + tone) * env;
    out[i * 2] = sL * (1 - 0.2 * t);
    out[i * 2 + 1] = sR * (0.8 + 0.2 * t);
  }
  return out;
}

/** Deep cinematic sub-bass impact hit for scene cuts & logo slams. */
export function synthImpact({ duration = 0.9, sampleRate = 44100, startHz = 135, endHz = 36 } = {}) {
  const n = Math.max(1, Math.round(duration * sampleRate));
  const out = new Float32Array(n * 2);
  let phase = 0;
  let lp = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sampleRate;
    const env = Math.exp(-t * 4.2);
    const freq = endHz + (startHz - endHz) * Math.exp(-t * 14);
    phase += (TAU * freq) / sampleRate;
    const sub = Math.sin(phase) * env;
    const punch = Math.sin(phase * 2.0) * Math.exp(-t * 18) * 0.4;
    lp += (hashNoise(i, 7) - lp) * 0.12;
    const transient = lp * Math.exp(-t * 28) * 0.6;
    const s = Math.tanh((sub + punch + transient) * 1.35);
    out[i * 2] = s;
    out[i * 2 + 1] = s;
  }
  return out;
}

/** Crisp glassmorphic UI pop / shimmer chime for title reveals & cards. */
export function synthChime({ duration = 0.65, sampleRate = 44100, midi = 76 } = {}) {
  const n = Math.max(1, Math.round(duration * sampleRate));
  const out = new Float32Array(n * 2);
  const f0 = midiToHz(midi);
  for (let i = 0; i < n; i++) {
    const t = i / sampleRate;
    const env = (1 - Math.exp(-t * 180)) * Math.exp(-t * 5.5);
    const sL = (Math.sin(TAU * f0 * t) + 0.35 * Math.sin(TAU * f0 * 2.002 * t) + 0.15 * Math.sin(TAU * f0 * 3 * t)) * env * 0.55;
    const sR = (Math.sin(TAU * f0 * 0.999 * t) + 0.35 * Math.sin(TAU * f0 * 1.998 * t) + 0.15 * Math.sin(TAU * f0 * 3 * t)) * env * 0.55;
    out[i * 2] = sL;
    out[i * 2 + 1] = sR;
  }
  return out;
}

/** Warm analog-style stereo chord pad. */
export function synthChordPad({ duration = 4, sampleRate = 44100, notes = [48, 55, 60, 64, 67] } = {}) {
  const n = Math.max(1, Math.round(duration * sampleRate));
  const out = new Float32Array(n * 2);
  const freqs = notes.map(midiToHz);
  for (let i = 0; i < n; i++) {
    const t = i / sampleRate;
    const u = i / n;
    const env = Math.min(1, u * 5) * Math.min(1, (1 - u) * 5);
    const shimmer = 0.65 + 0.35 * Math.sin(TAU * 0.5 * t);
    let l = 0, r = 0;
    for (let k = 0; k < freqs.length; k++) {
      const f = freqs[k];
      const detune = 1 + (k % 2 === 0 ? 0.003 : -0.003);
      l += Math.sin(TAU * f * t) + 0.25 * Math.sin(TAU * f * 2 * t) * shimmer;
      r += Math.sin(TAU * f * detune * t + 0.4) + 0.25 * Math.sin(TAU * f * 2 * detune * t) * shimmer;
    }
    const scale = (0.35 / freqs.length) * env;
    out[i * 2] = l * scale;
    out[i * 2 + 1] = r * scale;
  }
  return out;
}

/**
 * Render a complete beat-synced commercial soundtrack bed + transitions.
 * Styles: `'launch' | 'cyber' | 'agency' | 'playful'`
 */
export function renderSoundtrack({ duration = 4, sampleRate = 44100, style = 'launch', bpm = 120, cutTimes = [] } = {}) {
  const timeline = new AudioTimeline({ duration, sampleRate, channels: 2 });
  const beat = 60 / bpm;

  const palettes = {
    launch:  { chords: [[45, 52, 57, 60, 64], [48, 55, 60, 64, 67]], arp: [69, 72, 76, 79, 81] },
    cyber:   { chords: [[43, 50, 55, 58, 62], [41, 48, 53, 57, 60]], arp: [67, 70, 74, 79, 82] },
    agency:  { chords: [[48, 55, 60, 64, 69], [50, 57, 62, 65, 69]], arp: [72, 76, 79, 81, 84] },
    playful: { chords: [[52, 59, 64, 68, 71], [55, 62, 67, 71, 74]], arp: [76, 79, 83, 86, 88] },
  };
  const pal = palettes[style] || palettes.launch;

  // Lush harmonic pad shifting every 2 seconds
  const seg = Math.max(1.5, duration / 2);
  for (let idx = 0, t = 0; t < duration; idx++, t += seg) {
    const d = Math.min(seg + 0.35, duration - t);
    if (d <= 0.1) break;
    timeline.addTrack({
      pcm: synthChordPad({ duration: d, sampleRate, notes: pal.chords[idx % pal.chords.length] }),
      start: t, volume: 0.72, fadeIn: 0.15, fadeOut: 0.25, role: 'music',
    });
  }

  // Rhythmic bass pulse & sparkle arpeggio on beats
  for (let step = 0, t = 0; t < duration - 0.05; step++, t += beat * 0.5) {
    if (step % 2 === 0) {
      timeline.addTrack({
        pcm: synthImpact({ duration: 0.32, sampleRate, startHz: 115, endHz: 42 }),
        start: t, volume: step % 4 === 0 ? 0.52 : 0.34, fadeIn: 0.002, fadeOut: 0.04, role: 'music',
      });
    }
    const note = pal.arp[step % pal.arp.length];
    timeline.addTrack({
      pcm: synthChime({ duration: 0.28, sampleRate, midi: note }),
      start: t, volume: 0.22, fadeIn: 0.004, fadeOut: 0.05, pan: ((step % 2) * 2 - 1) * 0.35, role: 'music',
    });
  }

  // Synced whoosh + impact SFX on scene transitions
  for (const ct of cutTimes) {
    if (ct > 0.2 && ct < duration) {
      timeline.addTrack({
        pcm: synthWhoosh({ duration: 0.42, sampleRate }),
        start: Math.max(0, ct - 0.24), volume: 0.55, fadeIn: 0.02, fadeOut: 0.06, role: 'sfx',
      });
      timeline.addTrack({
        pcm: synthImpact({ duration: 0.55, sampleRate, startHz: 150, endHz: 38 }),
        start: ct, volume: 0.58, fadeIn: 0.002, fadeOut: 0.08, role: 'sfx',
      });
    }
  }

  return timeline.mix({ masterGain: 0.9 });
}
