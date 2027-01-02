/**
 * Godly Frames v3 — Deterministic Word-Level Captions & Subtitles Engine.
 *
 * Parses SRT, WebVTT, Whisper JSON (`{ segments: [{ words }] }`), Deepgram JSON,
 * or flat word arrays (`[{ word, start, end }]`) into a normalized, seek-safe
 * timeline. When only cue-level SRT/VTT timestamps are present, word timings are
 * deterministically distributed by weighted character/punctuation duration.
 */

/** Parse `HH:MM:SS,mmm` or `MM:SS.mmm` timestamp into seconds. */
export function parseTimestamp(str) {
  const s = String(str || '').trim().replace(',', '.');
  const parts = s.split(':').map(Number);
  if (parts.some(n => !Number.isFinite(n))) return 0;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0] || 0;
}

/** Format seconds into `HH:MM:SS,mmm` SRT timestamp. */
export function formatSrtTime(sec) {
  const clamped = Math.max(0, Number(sec) || 0);
  const h = Math.floor(clamped / 3600);
  const m = Math.floor((clamped % 3600) / 60);
  const s = Math.floor(clamped % 60);
  const ms = Math.round((clamped - Math.floor(clamped)) * 1000);
  const pad = (n, len = 2) => String(n).padStart(len, '0');
  return `${pad(h)}:${pad(m)}:${pad(s)},${pad(ms, 3)}`;
}

/** Deterministically distribute word timestamps across a cue interval [start, end]. */
export function distributeWords(text, start, end) {
  const tokens = String(text || '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  if (!tokens.length) return [];
  const span = Math.max(0.05, end - start);
  const weights = tokens.map(w => {
    const clean = w.replace(/[^a-zA-Z0-9]/g, '');
    const pause = /[.!?]$/.test(w) ? 2.4 : /[,;:]$/.test(w) ? 1.2 : 0;
    return Math.max(2, clean.length) + pause;
  });
  const totalW = weights.reduce((a, b) => a + b, 0);
  let cursor = start;
  return tokens.map((word, idx) => {
    const dur = (weights[idx] / totalW) * span;
    const wStart = cursor;
    const wEnd = idx === tokens.length - 1 ? end : cursor + dur;
    cursor = wEnd;
    return { word, start: Number(wStart.toFixed(4)), end: Number(wEnd.toFixed(4)) };
  });
}

/** Parse SRT or WebVTT text into normalized cues with word-level timings. */
export function parseSrtOrVtt(input) {
  const raw = String(input || '').replace(/\r\n/g, '\n').replace(/^WEBVTT[^\n]*\n+/, '').trim();
  if (!raw) return [];
  const blocks = raw.split(/\n{2,}/);
  const cues = [];
  for (const block of blocks) {
    const lines = block.split('\n').map(l => l.trim()).filter(Boolean);
    if (!lines.length) continue;
    const arrowIdx = lines.findIndex(l => l.includes('-->'));
    if (arrowIdx === -1) continue;
    const [startStr, endStrRaw] = lines[arrowIdx].split('-->');
    const endStr = String(endStrRaw || '').trim().split(/\s+/)[0];
    const start = parseTimestamp(startStr);
    const end = parseTimestamp(endStr);
    const text = lines.slice(arrowIdx + 1).join(' ').replace(/<[^>]+>/g, '').trim();
    if (!text || end <= start) continue;
    cues.push({
      id: `cue-${cues.length + 1}`,
      start: Number(start.toFixed(4)),
      end: Number(end.toFixed(4)),
      text,
      words: distributeWords(text, start, end),
    });
  }
  return cues;
}

/** Group flat word-level timestamps into punchy cues of `maxWordsPerCue` words. */
export function groupWordsIntoCues(words, { maxWordsPerCue = 5, maxGapSeconds = 0.6 } = {}) {
  const clean = (Array.isArray(words) ? words : [])
    .map(w => ({
      word: String(w.word ?? w.text ?? '').trim(),
      start: Number(w.start ?? w.startTime ?? 0),
      end: Number(w.end ?? w.endTime ?? (Number(w.start ?? 0) + 0.25)),
    }))
    .filter(w => w.word && Number.isFinite(w.start) && Number.isFinite(w.end));

  const cues = [];
  let bucket = [];
  const flush = () => {
    if (!bucket.length) return;
    cues.push({
      id: `cue-${cues.length + 1}`,
      start: bucket[0].start,
      end: bucket[bucket.length - 1].end,
      text: bucket.map(w => w.word).join(' '),
      words: bucket,
    });
    bucket = [];
  };
  for (const w of clean) {
    if (bucket.length && (bucket.length >= maxWordsPerCue || (w.start - bucket[bucket.length - 1].end) > maxGapSeconds)) {
      flush();
    }
    bucket.push(w);
    if (/[.!?]$/.test(w.word) && bucket.length >= 2) flush();
  }
  flush();
  return cues;
}

/**
 * Auto-detect and parse SRT, WebVTT, Whisper JSON, Deepgram JSON, or flat word JSON.
 */
export function parseCaptions(input, opts = {}) {
  if (!input) return [];
  if (Array.isArray(input)) {
    if (input.length && input[0]?.words) return input;
    return groupWordsIntoCues(input, opts);
  }
  if (typeof input === 'object') {
    if (Array.isArray(input.cues)) return input.cues;
    if (Array.isArray(input.words)) return groupWordsIntoCues(input.words, opts);
    if (Array.isArray(input.segments)) {
      const words = [];
      for (const seg of input.segments) {
        if (Array.isArray(seg.words) && seg.words.length) words.push(...seg.words);
        else if (seg.text) words.push(...distributeWords(seg.text, seg.start || 0, seg.end || 1));
      }
      return groupWordsIntoCues(words, opts);
    }
    const dgWords = input?.results?.channels?.[0]?.alternatives?.[0]?.words;
    if (Array.isArray(dgWords)) return groupWordsIntoCues(dgWords, opts);
    return [];
  }
  const str = String(input).trim();
  if (!str) return [];
  if (str.startsWith('[') || str.startsWith('{')) {
    try {
      return parseCaptions(JSON.parse(str), opts);
    } catch {
      // fall through to SRT/VTT
    }
  }
  return parseSrtOrVtt(str);
}

/** Export normalized cues back to standard SRT format. */
export function formatSrt(cues) {
  return (Array.isArray(cues) ? cues : []).map((c, i) => (
    `${i + 1}\n${formatSrtTime(c.start)} --> ${formatSrtTime(c.end)}\n${c.text}\n`
  )).join('\n');
}

/** Pure deterministic seek lookup: active cue, active word index, and word progress at `time`. */
export function getCaptionAtTime(cues, time) {
  if (!Array.isArray(cues) || !cues.length) return null;
  for (const cue of cues) {
    if (time >= cue.start && time <= cue.end) {
      const words = Array.isArray(cue.words) && cue.words.length ? cue.words : distributeWords(cue.text, cue.start, cue.end);
      let activeIndex = words.length - 1;
      for (let i = 0; i < words.length; i++) {
        if (time <= words[i].end) { activeIndex = i; break; }
      }
      const w = words[activeIndex];
      const wordProgress = w && w.end > w.start ? Math.max(0, Math.min(1, (time - w.start) / (w.end - w.start))) : 1;
      const cueProgress = cue.end > cue.start ? Math.max(0, Math.min(1, (time - cue.start) / (cue.end - cue.start))) : 1;
      return { cue, words, activeIndex, wordProgress, cueProgress };
    }
  }
  return null;
}

export const CAPTION_STYLES = [
  { id: 'karaoke-pop', name: 'Viral Karaoke Pop', description: 'Bold word-by-word highlight pill with elastic scale pop (Reels / TikTok / Shorts).' },
  { id: 'glass-pill', name: 'Glassmorphic Pill', description: 'Frosted dark glass bar with glowing active-word accent (SaaS / Product Launch).' },
  { id: 'minimal-editorial', name: 'Minimal Editorial', description: 'High-contrast clean typography with smooth word opacity sweep.' },
  { id: 'bold-creator', name: 'Bold Creator Stroke', description: 'Heavy outline display subtitle with vivid yellow/cyan word pop.' },
];
