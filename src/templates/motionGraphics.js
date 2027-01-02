/**
 * Pure-JavaScript Motion Graphics & Branded Video Overlay Compositor.
 *
 * Renders crisp anti-aliased vector-stroke display typography, kinetic word
 * animations, real frosted-glass (backdrop-blurred) UI cards, animated metric
 * bars, glowing pill badges, lower-thirds, audio waveform bars, and cinematic
 * transitions directly onto sRGB Uint8Array frames — zero browser, zero
 * external font files, 100% deterministic.
 */
import { clamp, mix } from '../core/math.js';
import { ease } from './cameras.js';

// Clean geometric sans-serif stroke paths in normalized [0..1] x [0..1] glyph space (y=0 top, y=1 bottom).
// Each glyph is a list of polylines (arrays of [x, y] points) rendered as smooth anti-aliased rounded capsules.
const FONT_STROKES = {
  A: [[[0.06, 0.98], [0.5, 0.04], [0.94, 0.98]], [[0.23, 0.66], [0.77, 0.66]]],
  B: [[[0.12, 0.05], [0.12, 0.95]], [[0.12, 0.05], [0.64, 0.05], [0.84, 0.14], [0.84, 0.36], [0.64, 0.47], [0.12, 0.47]], [[0.12, 0.47], [0.68, 0.47], [0.88, 0.58], [0.88, 0.84], [0.68, 0.95], [0.12, 0.95]]],
  C: [[[0.88, 0.22], [0.7, 0.05], [0.34, 0.05], [0.12, 0.24], [0.12, 0.76], [0.34, 0.95], [0.7, 0.95], [0.88, 0.78]]],
  D: [[[0.12, 0.05], [0.12, 0.95]], [[0.12, 0.05], [0.58, 0.05], [0.86, 0.24], [0.86, 0.76], [0.58, 0.95], [0.12, 0.95]]],
  E: [[[0.84, 0.05], [0.14, 0.05], [0.14, 0.95], [0.86, 0.95]], [[0.14, 0.48], [0.72, 0.48]]],
  F: [[[0.86, 0.05], [0.14, 0.05], [0.14, 0.95]], [[0.14, 0.48], [0.72, 0.48]]],
  G: [[[0.88, 0.22], [0.7, 0.05], [0.34, 0.05], [0.12, 0.24], [0.12, 0.76], [0.34, 0.95], [0.72, 0.95], [0.88, 0.78], [0.88, 0.52], [0.54, 0.52]]],
  H: [[[0.14, 0.05], [0.14, 0.95]], [[0.86, 0.05], [0.86, 0.95]], [[0.14, 0.48], [0.86, 0.48]]],
  I: [[[0.5, 0.05], [0.5, 0.95]], [[0.24, 0.05], [0.76, 0.05]], [[0.24, 0.95], [0.76, 0.95]]],
  J: [[[0.78, 0.05], [0.78, 0.74], [0.6, 0.95], [0.3, 0.95], [0.14, 0.78]]],
  K: [[[0.14, 0.05], [0.14, 0.95]], [[0.86, 0.05], [0.18, 0.52], [0.88, 0.95]]],
  L: [[[0.16, 0.05], [0.16, 0.95], [0.86, 0.95]]],
  M: [[[0.08, 0.95], [0.08, 0.05], [0.5, 0.62], [0.92, 0.05], [0.92, 0.95]]],
  N: [[[0.14, 0.95], [0.14, 0.05], [0.86, 0.95], [0.86, 0.05]]],
  O: [[[0.34, 0.05], [0.66, 0.05], [0.88, 0.24], [0.88, 0.76], [0.66, 0.95], [0.34, 0.95], [0.12, 0.76], [0.12, 0.24], [0.34, 0.05]]],
  P: [[[0.14, 0.95], [0.14, 0.05], [0.66, 0.05], [0.86, 0.18], [0.86, 0.42], [0.66, 0.54], [0.14, 0.54]]],
  Q: [[[0.34, 0.05], [0.66, 0.05], [0.88, 0.24], [0.88, 0.74], [0.66, 0.95], [0.34, 0.95], [0.12, 0.74], [0.12, 0.24], [0.34, 0.05]], [[0.58, 0.7], [0.92, 0.98]]],
  R: [[[0.14, 0.95], [0.14, 0.05], [0.66, 0.05], [0.86, 0.18], [0.86, 0.42], [0.66, 0.54], [0.14, 0.54]], [[0.54, 0.54], [0.88, 0.95]]],
  S: [[[0.84, 0.2], [0.68, 0.05], [0.32, 0.05], [0.14, 0.18], [0.14, 0.36], [0.32, 0.47], [0.68, 0.53], [0.86, 0.65], [0.86, 0.82], [0.68, 0.95], [0.3, 0.95], [0.12, 0.8]]],
  T: [[[0.08, 0.05], [0.92, 0.05]], [[0.5, 0.05], [0.5, 0.95]]],
  U: [[[0.14, 0.05], [0.14, 0.74], [0.34, 0.95], [0.66, 0.95], [0.86, 0.74], [0.86, 0.05]]],
  V: [[[0.08, 0.05], [0.5, 0.95], [0.92, 0.05]]],
  W: [[[0.05, 0.05], [0.24, 0.95], [0.5, 0.38], [0.76, 0.95], [0.95, 0.05]]],
  X: [[[0.12, 0.05], [0.88, 0.95]], [[0.88, 0.05], [0.12, 0.95]]],
  Y: [[[0.1, 0.05], [0.5, 0.5], [0.9, 0.05]], [[0.5, 0.5], [0.5, 0.95]]],
  Z: [[[0.12, 0.05], [0.88, 0.05], [0.12, 0.95], [0.88, 0.95]]],
  '0': [[[0.34, 0.05], [0.66, 0.05], [0.86, 0.24], [0.86, 0.76], [0.66, 0.95], [0.34, 0.95], [0.14, 0.76], [0.14, 0.24], [0.34, 0.05]], [[0.24, 0.76], [0.76, 0.24]]],
  '1': [[[0.26, 0.22], [0.52, 0.05], [0.52, 0.95]], [[0.24, 0.95], [0.8, 0.95]]],
  '2': [[[0.14, 0.24], [0.32, 0.05], [0.68, 0.05], [0.86, 0.22], [0.86, 0.4], [0.14, 0.95], [0.88, 0.95]]],
  '3': [[[0.16, 0.16], [0.36, 0.05], [0.68, 0.05], [0.86, 0.2], [0.86, 0.38], [0.64, 0.48], [0.42, 0.48]], [[0.64, 0.48], [0.88, 0.62], [0.88, 0.8], [0.68, 0.95], [0.32, 0.95], [0.14, 0.82]]],
  '4': [[[0.72, 0.95], [0.72, 0.05], [0.1, 0.68], [0.9, 0.68]]],
  '5': [[[0.84, 0.05], [0.18, 0.05], [0.16, 0.46], [0.66, 0.46], [0.86, 0.6], [0.86, 0.8], [0.66, 0.95], [0.3, 0.95], [0.14, 0.82]]],
  '6': [[[0.8, 0.16], [0.62, 0.05], [0.32, 0.05], [0.14, 0.26], [0.14, 0.78], [0.34, 0.95], [0.68, 0.95], [0.86, 0.78], [0.86, 0.58], [0.66, 0.46], [0.14, 0.46]]],
  '7': [[[0.12, 0.05], [0.88, 0.05], [0.38, 0.95]]],
  '8': [[[0.34, 0.05], [0.66, 0.05], [0.84, 0.2], [0.84, 0.36], [0.66, 0.48], [0.34, 0.48], [0.16, 0.36], [0.16, 0.2], [0.34, 0.05]], [[0.34, 0.48], [0.66, 0.48], [0.86, 0.62], [0.86, 0.8], [0.66, 0.95], [0.34, 0.95], [0.14, 0.8], [0.14, 0.62], [0.34, 0.48]]],
  '9': [[[0.86, 0.5], [0.34, 0.5], [0.14, 0.36], [0.14, 0.2], [0.34, 0.05], [0.68, 0.05], [0.86, 0.22], [0.86, 0.74], [0.66, 0.95], [0.32, 0.95], [0.18, 0.84]]],
  '.': [[[0.46, 0.88], [0.54, 0.88]]],
  ',': [[[0.52, 0.82], [0.42, 0.99]]],
  ':': [[[0.5, 0.32], [0.5, 0.34]], [[0.5, 0.76], [0.5, 0.78]]],
  '-': [[[0.2, 0.5], [0.8, 0.5]]],
  '/': [[[0.22, 0.95], [0.78, 0.05]]],
  '+': [[[0.18, 0.5], [0.82, 0.5]], [[0.5, 0.2], [0.5, 0.8]]],
  '!': [[[0.5, 0.05], [0.5, 0.68]], [[0.5, 0.88], [0.5, 0.90]]],
  '%': [[[0.2, 0.92], [0.8, 0.08]], [[0.24, 0.2], [0.3, 0.2]], [[0.7, 0.8], [0.76, 0.8]]],
  '·': [[[0.48, 0.5], [0.52, 0.5]]],
  ' ': [],
};

function blendPixel(buf, w, h, x, y, r, g, b, a) {
  if (a <= 0 || x < 0 || y < 0 || x >= w || y >= h) return;
  const alpha = a >= 1 ? 1 : a;
  const inv = 1 - alpha;
  const o = (y * w + x) * 3;
  buf[o] = Math.round(buf[o] * inv + r * alpha);
  buf[o + 1] = Math.round(buf[o + 1] * inv + g * alpha);
  buf[o + 2] = Math.round(buf[o + 2] * inv + b * alpha);
}

/** Smooth signed-distance rounded rectangle (fill + optional hairline border). */
export function drawRoundedRect(buf, w, h, x, y, rw, rh, radius, {
  fill = null,
  fillEnd = null,
  alpha = 1,
  border = null,
  borderAlpha = 0.35,
  borderWidth = 1.2,
} = {}) {
  const rad = Math.min(radius, rw * 0.5, rh * 0.5);
  const cx = x + rw * 0.5, cy = y + rh * 0.5;
  const hx = rw * 0.5 - rad, hy = rh * 0.5 - rad;
  const x0 = Math.max(0, Math.floor(x - 2)), x1 = Math.min(w - 1, Math.ceil(x + rw + 2));
  const y0 = Math.max(0, Math.floor(y - 2)), y1 = Math.min(h - 1, Math.ceil(y + rh + 2));

  for (let py = y0; py <= y1; py++) {
    for (let px = x0; px <= x1; px++) {
      const dx = Math.abs(px + 0.5 - cx) - hx;
      const dy = Math.abs(py + 0.5 - cy) - hy;
      const ox = dx > 0 ? dx : 0, oy = dy > 0 ? dy : 0;
      const d = Math.hypot(ox, oy) + Math.min(Math.max(dx, dy), 0) - rad;
      if (fill && d < 1) {
        const cov = clamp(0.5 - d, 0, 1) * alpha;
        if (cov > 0.002) {
          if (fillEnd) {
            const t = clamp((px - x) / Math.max(1, rw), 0, 1);
            blendPixel(buf, w, h, px, py,
              mix(fill[0], fillEnd[0], t),
              mix(fill[1], fillEnd[1], t),
              mix(fill[2], fillEnd[2], t),
              cov);
          } else {
            blendPixel(buf, w, h, px, py, fill[0], fill[1], fill[2], cov);
          }
        }
      }
      if (border) {
        const bd = Math.abs(d + borderWidth * 0.5) - borderWidth * 0.5;
        if (bd < 1) {
          const bcov = clamp(0.5 - bd, 0, 1) * borderAlpha * alpha;
          if (bcov > 0.002) blendPixel(buf, w, h, px, py, border[0], border[1], border[2], bcov);
        }
      }
    }
  }
}

/** Real backdrop-blurred frosted glass panel (like Apple VisionOS / Stripe UI cards). */
export function drawFrostedPanel(buf, w, h, x, y, rw, rh, radius, {
  tint = [16, 24, 44],
  tintAlpha = 0.58,
  blurRadius = 6,
  border = [190, 220, 255],
  borderAlpha = 0.32,
  alpha = 1,
} = {}) {
  if (alpha <= 0.01) return;
  const x0 = Math.max(0, Math.floor(x)), x1 = Math.min(w, Math.ceil(x + rw));
  const y0 = Math.max(0, Math.floor(y)), y1 = Math.min(h, Math.ceil(y + rh));
  const pw = x1 - x0, ph = y1 - y0;
  if (pw <= 0 || ph <= 0) return;

  // Fast separable 2-pass box blur over the card's backdrop patch
  const tmp = new Uint8Array(pw * ph * 3);
  const blurred = new Uint8Array(pw * ph * 3);
  const rad = Math.max(1, blurRadius | 0);

  for (let row = 0; row < ph; row++) {
    const sy = y0 + row;
    for (let col = 0; col < pw; col++) {
      let sr = 0, sg = 0, sb = 0, cnt = 0;
      const sx = x0 + col;
      for (let k = -rad; k <= rad; k++) {
        const xx = clamp(sx + k, 0, w - 1) | 0;
        const o = (sy * w + xx) * 3;
        sr += buf[o]; sg += buf[o + 1]; sb += buf[o + 2]; cnt++;
      }
      const d = (row * pw + col) * 3;
      tmp[d] = sr / cnt; tmp[d + 1] = sg / cnt; tmp[d + 2] = sb / cnt;
    }
  }
  for (let row = 0; row < ph; row++) {
    for (let col = 0; col < pw; col++) {
      let sr = 0, sg = 0, sb = 0, cnt = 0;
      for (let k = -rad; k <= rad; k++) {
        const rr = clamp(row + k, 0, ph - 1) | 0;
        const o = (rr * pw + col) * 3;
        sr += tmp[o]; sg += tmp[o + 1]; sb += tmp[o + 2]; cnt++;
      }
      const d = (row * pw + col) * 3;
      blurred[d] = sr / cnt; blurred[d + 1] = sg / cnt; blurred[d + 2] = sb / cnt;
    }
  }

  // Composite blurred backdrop + dark glass tint inside rounded-rect SDF
  const r = Math.min(radius, rw * 0.5, rh * 0.5);
  const cx = x + rw * 0.5, cy = y + rh * 0.5;
  const hx = rw * 0.5 - r, hy = rh * 0.5 - r;
  for (let row = 0; row < ph; row++) {
    const py = y0 + row;
    for (let col = 0; col < pw; col++) {
      const px = x0 + col;
      const dx = Math.abs(px + 0.5 - cx) - hx;
      const dy = Math.abs(py + 0.5 - cy) - hy;
      const d = Math.hypot(dx > 0 ? dx : 0, dy > 0 ? dy : 0) + Math.min(Math.max(dx, dy), 0) - r;
      if (d < 1) {
        const cov = clamp(0.5 - d, 0, 1) * alpha;
        const s = (row * pw + col) * 3;
        // Frosted pixel = blurred backdrop tinted toward dark glass + subtle top sheen
        const sheen = Math.max(0, 1 - row / Math.max(1, ph * 0.45)) * 18;
        const gr = clamp(blurred[s] * (1 - tintAlpha) + tint[0] * tintAlpha + sheen, 0, 255);
        const gg = clamp(blurred[s + 1] * (1 - tintAlpha) + tint[1] * tintAlpha + sheen, 0, 255);
        const gb = clamp(blurred[s + 2] * (1 - tintAlpha) + tint[2] * tintAlpha + sheen, 0, 255);
        blendPixel(buf, w, h, px, py, gr, gg, gb, cov);
      }
    }
  }
  drawRoundedRect(buf, w, h, x, y, rw, rh, radius, { border, borderAlpha, borderWidth: 1.25, alpha });
}

/** Distance from point (px, py) to segment (ax, ay)-(bx, by). */
function segDist(px, py, ax, ay, bx, by) {
  const vx = bx - ax, vy = by - ay;
  const len2 = vx * vx + vy * vy;
  let t = len2 > 1e-8 ? ((px - ax) * vx + (py - ay) * vy) / len2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return Math.hypot(px - (ax + vx * t), py - (ay + vy * t));
}

export function measureText(text, { size = 28, tracking = 0.14 } = {}) {
  const s = String(text || '').toUpperCase();
  if (!s.length) return 0;
  const gw = size * 0.62;
  const adv = gw + size * tracking;
  let total = 0;
  for (let i = 0; i < s.length; i++) {
    total += s[i] === ' ' ? gw * 0.6 : (s[i] === 'I' || s[i] === '.' || s[i] === '!' || s[i] === ':' || s[i] === '·') ? adv * 0.55 : adv;
  }
  return Math.max(0, total - size * tracking);
}

/** Render smooth anti-aliased vector-stroke display text with optional gradient & drop shadow. */
export function drawText(buf, w, h, text, x, y, {
  size = 28,
  weight = 0.135,
  tracking = 0.14,
  color = [248, 250, 255],
  colorEnd = null,
  alpha = 1,
  align = 'left',
  shadow = true,
  clipYMin = -1e9,
  clipYMax = 1e9,
} = {}) {
  if (alpha <= 0.01) return;
  const s = String(text || '').toUpperCase();
  const totalW = measureText(s, { size, tracking });
  let cursorX = align === 'center' ? x - totalW * 0.5 : align === 'right' ? x - totalW : x;
  const startX = cursorX;
  const gw = size * 0.62;
  const adv = gw + size * tracking;
  const radius = Math.max(0.85, size * weight * 0.5);
  const pad = Math.ceil(radius + 2);

  for (let ci = 0; ci < s.length; ci++) {
    const ch = s[ci];
    const isNarrow = ch === 'I' || ch === '.' || ch === '!' || ch === ':' || ch === '·';
    const step = ch === ' ' ? gw * 0.6 : isNarrow ? adv * 0.55 : adv;
    const strokes = FONT_STROKES[ch];
    if (strokes && strokes.length) {
      const gx = cursorX - (isNarrow ? gw * 0.22 : 0);
      const bx0 = Math.max(0, Math.floor(gx - pad));
      const bx1 = Math.min(w - 1, Math.ceil(gx + gw + pad));
      const by0 = Math.max(0, Math.floor(Math.max(y - pad, clipYMin)));
      const by1 = Math.min(h - 1, Math.ceil(Math.min(y + size + pad, clipYMax)));

      // Pre-scale stroke segments into pixel space
      const segs = [];
      for (const poly of strokes) {
        for (let k = 0; k < poly.length - 1; k++) {
          segs.push([
            gx + poly[k][0] * gw, y + poly[k][1] * size,
            gx + poly[k + 1][0] * gw, y + poly[k + 1][1] * size,
          ]);
        }
      }

      for (let py = by0; py <= by1; py++) {
        for (let px = bx0; px <= bx1; px++) {
          let minD = 1e9;
          for (let k = 0; k < segs.length; k++) {
            const sg = segs[k];
            const d = segDist(px + 0.5, py + 0.5, sg[0], sg[1], sg[2], sg[3]);
            if (d < minD) minD = d;
          }
          const sd = minD - radius;
          if (shadow && sd < 2.5) {
            // Soft shadow offset down-right
            let shD = 1e9;
            for (let k = 0; k < segs.length; k++) {
              const sg = segs[k];
              const d = segDist(px - 0.8, py - 1.5, sg[0], sg[1], sg[2], sg[3]);
              if (d < shD) shD = d;
            }
            const scov = clamp((radius + 1.8 - shD) / 2.6, 0, 1) * 0.45 * alpha;
            if (scov > 0.01) blendPixel(buf, w, h, px, py, 4, 8, 18, scov);
          }
          if (sd < 1.0) {
            const cov = clamp(0.6 - sd, 0, 1) * alpha;
            if (cov > 0.005) {
              if (colorEnd) {
                const t = clamp((px - startX) / Math.max(1, totalW), 0, 1);
                blendPixel(buf, w, h, px, py,
                  mix(color[0], colorEnd[0], t),
                  mix(color[1], colorEnd[1], t),
                  mix(color[2], colorEnd[2], t),
                  cov);
              } else {
                blendPixel(buf, w, h, px, py, color[0], color[1], color[2], cov);
              }
            }
          }
        }
      }
    }
    cursorX += step;
  }
}

/** Staggered kinetic word-by-word masked slide-up headline. */
export function drawKineticHeadline(buf, w, h, text, x, y, progress, {
  size = 38,
  color = [250, 252, 255],
  colorEnd = [140, 225, 255],
  align = 'left',
  stagger = 0.14,
} = {}) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  if (!words.length) return;
  const spaceW = size * 0.42;
  const widths = words.map(word => measureText(word, { size }));
  const totalW = widths.reduce((a, b) => a + b, 0) + spaceW * (words.length - 1);
  let cx = align === 'center' ? x - totalW * 0.5 : align === 'right' ? x - totalW : x;

  for (let i = 0; i < words.length; i++) {
    const lp = clamp((progress - i * stagger) / Math.max(0.25, 1 - stagger * (words.length - 1)), 0, 1);
    const e = ease.outCubic(lp);
    const yOff = (1 - e) * size * 0.85;
    drawText(buf, w, h, words[i], cx, y + yOff, {
      size,
      color,
      colorEnd,
      alpha: ease.outCubic(clamp(lp * 1.4, 0, 1)),
      align: 'left',
      clipYMin: y - 4,
      clipYMax: y + size + 6,
    });
    cx += widths[i] + spaceW;
  }
}

/** Glowing rounded pill badge (e.g. "NEW · 24 FPS · NATIVE AUDIO"). */
export function drawPillBadge(buf, w, h, label, x, y, progress = 1, {
  size = 11,
  accent = [56, 232, 255],
  accentEnd = [124, 92, 255],
  align = 'left',
} = {}) {
  const e = ease.outBack(clamp(progress, 0, 1));
  const alpha = ease.outCubic(clamp(progress * 1.5, 0, 1));
  if (alpha <= 0.01) return;
  const tw = measureText(label, { size, tracking: 0.18 });
  const pw = tw + size * 2.4;
  const ph = size * 2.05;
  const px = align === 'center' ? x - pw * 0.5 : align === 'right' ? x - pw : x;
  const py = y + (1 - e) * 10;

  drawRoundedRect(buf, w, h, px, py, pw, ph, ph * 0.5, {
    fill: [14, 22, 42],
    alpha: 0.78 * alpha,
    border: accent,
    borderAlpha: 0.75 * alpha,
    borderWidth: 1.3,
  });
  // Small glowing indicator dot on the left
  drawRoundedRect(buf, w, h, px + size * 0.65, py + ph * 0.5 - 3, 6, 6, 3, {
    fill: accent, fillEnd: accentEnd, alpha,
  });
  drawText(buf, w, h, label, px + size * 1.55, py + (ph - size) * 0.5, {
    size, weight: 0.15, tracking: 0.18, color: [238, 246, 255], alpha, shadow: false,
  });
}

/** Frosted-glass animated metric card with counter & progress bar (scales cleanly with card height). */
export function drawMetricCard(buf, w, h, {
  x, y, width: cw = 156, height: ch = 76,
  label = 'RENDER SPEED',
  value = '24 FPS',
  fillRatio = 0.88,
  progress = 1,
  accent = [56, 232, 255],
  accentEnd = [139, 92, 246],
}) {
  const e = ease.outCubic(clamp(progress, 0, 1));
  if (e <= 0.01) return;
  const u = ch / 76;
  const yy = y + (1 - e) * 16 * u;
  drawFrostedPanel(buf, w, h, x, yy, cw, ch, 12 * u, {
    tint: [12, 18, 34], tintAlpha: 0.64, blurRadius: Math.max(3, Math.round(5 * u)),
    border: accent, borderAlpha: 0.38, alpha: e,
  });
  drawText(buf, w, h, label, x + 13 * u, yy + 11 * u, {
    size: 9.2 * u, weight: 0.16, tracking: 0.14, color: [162, 186, 224], alpha: e, shadow: false,
  });
  drawText(buf, w, h, value, x + 13 * u, yy + 28 * u, {
    size: 19 * u, weight: 0.145, color: [250, 252, 255], colorEnd: accent, alpha: e, shadow: false,
  });
  // Animated progress bar track & fill
  const barW = cw - 26 * u;
  const barH = 5.2 * u;
  drawRoundedRect(buf, w, h, x + 13 * u, yy + ch - 14 * u, barW, barH, barH * 0.5, {
    fill: [38, 52, 82], alpha: 0.7 * e,
  });
  drawRoundedRect(buf, w, h, x + 13 * u, yy + ch - 14 * u, Math.max(barH, barW * fillRatio * e), barH, barH * 0.5, {
    fill: accent, fillEnd: accentEnd, alpha: e,
  });
}

/** Animated beat-synced audio waveform equalizer bars. */
export function drawWaveform(buf, w, h, { x, y, width: ww = 96, height: hh = 24, bars = 14, time = 0, accent = [56, 232, 255], accentEnd = [245, 158, 11], alpha = 0.88 }) {
  const step = ww / bars;
  const bw = Math.max(2, step * 0.56);
  for (let i = 0; i < bars; i++) {
    const t = i / Math.max(1, bars - 1);
    const wave = 0.25 + 0.75 * Math.abs(Math.sin(time * 7.5 + i * 0.75) * Math.cos(time * 3.8 - i * 0.42));
    const bh = Math.max(4, hh * wave);
    const col = [
      mix(accent[0], accentEnd[0], t),
      mix(accent[1], accentEnd[1], t),
      mix(accent[2], accentEnd[2], t),
    ];
    drawRoundedRect(buf, w, h, x + i * step, y + (hh - bh) * 0.5, bw, bh, bw * 0.5, {
      fill: col, alpha,
    });
  }
}

/** Broadcast/creator lower-third brand bar (scales cleanly with resolution). */
export function drawLowerThird(buf, w, h, { title, subtitle, x = 28, y = h - 72, progress = 1, accent = [56, 232, 255] }) {
  const e = ease.outCubic(clamp(progress, 0, 1));
  if (e <= 0.01) return;
  const s = w / 640;
  const titleSize = 15.5 * s;
  const subSize = 9.5 * s;
  const tw = Math.max(measureText(title, { size: titleSize }), measureText(subtitle, { size: subSize, tracking: 0.16 })) + 36 * s;
  const cw = tw * e;
  const ch = 48 * s;
  drawFrostedPanel(buf, w, h, x, y, Math.max(12 * s, cw), ch, 10 * s, {
    tint: [10, 16, 30], tintAlpha: 0.68, blurRadius: Math.max(3, Math.round(5 * s)), border: accent, borderAlpha: 0.4, alpha: e,
  });
  drawRoundedRect(buf, w, h, x + 8 * s, y + 9 * s, 3.5 * s, 30 * s, 1.75 * s, { fill: accent, alpha: e });
  drawText(buf, w, h, title, x + 20 * s, y + 10 * s, { size: titleSize, color: [248, 250, 255], alpha: e, shadow: false });
  drawText(buf, w, h, subtitle, x + 20 * s, y + 30 * s, { size: subSize, tracking: 0.16, color: accent, alpha: e * 0.95, shadow: false });
}

/** Cinematic cut flash, diagonal graphic wipe, or letterbox bars. */
export function applyCinematicPass(buf, w, h, { flash = 0, letterbox = 0, accentGlow = null } = {}) {
  if (flash > 0.01) {
    const k = clamp(flash, 0, 0.85);
    const inv = 1 - k;
    for (let i = 0; i < buf.length; i += 3) {
      buf[i] = Math.min(255, Math.round(buf[i] * inv + 245 * k));
      buf[i + 1] = Math.min(255, Math.round(buf[i + 1] * inv + 250 * k));
      buf[i + 2] = Math.min(255, Math.round(buf[i + 2] * inv + 255 * k));
    }
  }
  if (accentGlow) {
    const [ar, ag, ab, strength = 0.18] = accentGlow;
    for (let y = 0; y < h; y++) {
      const v = y / h;
      const g = Math.max(0, 1 - v * 2.6) * strength;
      if (g <= 0.002) continue;
      for (let x = 0; x < w; x++) {
        const o = (y * w + x) * 3;
        buf[o] = Math.min(255, Math.round(buf[o] + ar * g));
        buf[o + 1] = Math.min(255, Math.round(buf[o + 1] + ag * g));
        buf[o + 2] = Math.min(255, Math.round(buf[o + 2] + ab * g));
      }
    }
  }
  if (letterbox > 0) {
    const bar = Math.round(h * letterbox);
    for (let y = 0; y < bar; y++) {
      buf.fill(6, y * w * 3, (y + 1) * w * 3);
      buf.fill(6, (h - 1 - y) * w * 3, (h - y) * w * 3);
    }
  }
}
