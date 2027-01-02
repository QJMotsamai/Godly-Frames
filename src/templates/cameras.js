/**
 * Reusable cinematic camera rigs & multi-shot director presets.
 *
 * Every rig is a pure deterministic function of normalized progress `u` in [0, 1]
 * (or absolute `time`), returning a configured `Camera` instance.
 */
import { Camera } from '../core/scene.js';
import { V, clamp, mix, TAU } from '../core/math.js';

export const ease = {
  linear: t => clamp(t, 0, 1),
  smooth: t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); },
  outCubic: t => { t = clamp(t, 0, 1); return 1 - (1 - t) ** 3; },
  inOutCubic: t => { t = clamp(t, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - ((-2 * t + 2) ** 3) / 2; },
  outExpo: t => { t = clamp(t, 0, 1); return t === 1 ? 1 : 1 - (2 ** (-10 * t)); },
  inOutExpo: t => {
    t = clamp(t, 0, 1);
    if (t === 0 || t === 1) return t;
    return t < 0.5 ? (2 ** (20 * t - 10)) / 2 : (2 - (2 ** (-20 * t + 10))) / 2;
  },
  outBack: t => {
    t = clamp(t, 0, 1);
    const c1 = 1.70158, c3 = c1 + 1;
    return 1 + c3 * ((t - 1) ** 3) + c1 * ((t - 1) ** 2);
  },
};

/** Smooth turntable orbit around `target`. */
export function orbitRig(u, {
  target = V(0, 1.1, 0),
  radius = 5.6,
  height = 1.85,
  startAngle = -0.35,
  sweep = 0.75,
  fov = 35,
  bob = 0.08,
} = {}) {
  const a = startAngle + ease.inOutCubic(u) * sweep;
  return new Camera({
    position: V(target.x + Math.sin(a) * radius, height + Math.sin(u * Math.PI) * bob, target.z + Math.cos(a) * radius),
    target,
    fov,
  });
}

/** Dramatic push-in dolly reveal (great for product launches & opening titles). */
export function dollyReveal(u, {
  target = V(0, 1.1, 0),
  fromRadius = 7.4,
  toRadius = 4.6,
  fromHeight = 2.4,
  toHeight = 1.45,
  angle = 0.25,
  sweep = -0.18,
  fov = 34,
} = {}) {
  const e = ease.outCubic(u);
  const r = mix(fromRadius, toRadius, e);
  const h = mix(fromHeight, toHeight, e);
  const a = angle + sweep * e;
  return new Camera({
    position: V(target.x + Math.sin(a) * r, h, target.z + Math.cos(a) * r),
    target,
    fov,
  });
}

/** Low-angle hero power shot gliding horizontally across the subject. */
export function heroLowAngle(u, {
  target = V(0, 1.15, 0),
  radius = 4.4,
  height = 0.82,
  startAngle = -0.55,
  endAngle = 0.45,
  fov = 38,
} = {}) {
  const a = mix(startAngle, endAngle, ease.inOutCubic(u));
  return new Camera({
    position: V(target.x + Math.sin(a) * radius, height, target.z + Math.cos(a) * radius),
    target,
    fov,
  });
}

/** Elevated crane sweep descending toward the subject. */
export function craneSweep(u, {
  target = V(0, 1.0, 0),
  radius = 5.8,
  startHeight = 3.8,
  endHeight = 1.65,
  startAngle = 0.65,
  endAngle = -0.15,
  fov = 35,
} = {}) {
  const e = ease.outCubic(u);
  const a = mix(startAngle, endAngle, e);
  return new Camera({
    position: V(target.x + Math.sin(a) * radius, mix(startHeight, endHeight, e), target.z + Math.cos(a) * radius),
    target,
    fov,
  });
}

/** High-energy whip-pan arrival that snaps smoothly into a hero angle. */
export function whipPanRig(u, {
  target = V(0, 1.1, 0),
  radius = 5.0,
  height = 1.55,
  fromAngle = -1.65,
  toAngle = 0.12,
  fov = 36,
} = {}) {
  const e = ease.outExpo(u);
  const a = mix(fromAngle, toAngle, e);
  return new Camera({
    position: V(target.x + Math.sin(a) * radius, height, target.z + Math.cos(a) * radius),
    target,
    fov: fov + (1 - e) * 8,
  });
}

/**
 * Multi-shot timeline director.
 * Accepts `shots = [{ start, end, camera(localU), id }]` and returns the
 * active shot info `{ shot, index, localTime, localU, transitionFlash }` for `time`.
 */
export function evaluateShotDirector(time, shots) {
  let index = 0;
  for (let i = 0; i < shots.length; i++) {
    if (time >= shots[i].start) index = i;
  }
  const shot = shots[index];
  const dur = Math.max(1e-4, shot.end - shot.start);
  const localTime = clamp(time - shot.start, 0, dur);
  const localU = clamp(localTime / dur, 0, 1);
  // Short cut flash pulse right on shot boundaries (after shot 0)
  const distFromStart = Math.abs(time - shot.start);
  const transitionFlash = index > 0 && distFromStart < 0.16 ? (1 - distFromStart / 0.16) ** 2 : 0;
  return {
    shot,
    index,
    localTime,
    localU,
    camera: shot.camera(localU, localTime),
    transitionFlash,
  };
}
