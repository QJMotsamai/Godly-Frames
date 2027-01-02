/**
 * Plug-and-play Creative Branded 3D + Motion-Graphics Video Template Packs.
 *
 * Each template combines:
 *  - Multi-shot cinematic 3D direction (`cameras.js`)
 *  - Real 3D extruded typography & studio props (`typography3d.js`, `scene.js`)
 *  - Branded frosted-glass motion-graphics overlays (`motionGraphics.js`)
 *  - Beat-synced native procedural audio (`synth.js` -> FLAC-in-MP4)
 *
 * Works with both the fast deterministic rasterizer (instant 24-30 fps) and
 * the multi-core tiled Monte Carlo path tracer.
 */
import {
  Scene, Mesh, Material, Light,
  sphereGeometry, planeGeometry, boxGeometry, capsuleGeometry, Geometry,
} from '../core/scene.js';
import { V, Mat4, clamp, TAU } from '../core/math.js';
import {
  ease, orbitRig, dollyReveal, heroLowAngle, craneSweep, whipPanRig, evaluateShotDirector,
} from './cameras.js';
import { addText3D } from './typography3d.js';
import {
  drawText, drawKineticHeadline, drawPillBadge, drawMetricCard,
  drawWaveform, drawLowerThird, drawRoundedRect, drawFrostedPanel, applyCinematicPass,
} from './motionGraphics.js';
import { renderSoundtrack } from '../audio/synth.js';

function torusGeo(major = 1, minor = 0.04, segments = 44, sides = 8) {
  const pos = [], nrm = [], uvs = [], idx = [];
  for (let i = 0; i <= segments; i++) {
    const u = (i / segments) * TAU;
    for (let j = 0; j <= sides; j++) {
      const v = (j / sides) * TAU;
      const r = major + minor * Math.cos(v);
      pos.push(r * Math.cos(u), minor * Math.sin(v), r * Math.sin(u));
      nrm.push(Math.cos(v) * Math.cos(u), Math.sin(v), Math.cos(v) * Math.sin(u));
      uvs.push(i / segments, j / sides);
    }
  }
  for (let i = 0; i < segments; i++) for (let j = 0; j < sides; j++) {
    const a = i * (sides + 1) + j, b = a + sides + 1;
    idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  return new Geometry(pos, idx, uvs, nrm);
}

function addMesh(scene, geo, mat, pos = V(0, 0, 0), rot = Mat4.identity(), scale = V(1, 1, 1)) {
  const m = new Mesh(geo, mat);
  m.transform = Mat4.translation(pos.x, pos.y, pos.z).mul(rot).mul(Mat4.scale(scale.x, scale.y, scale.z));
  scene.add(m);
  return m;
}

const STUDIO_FLOOR = () => new Material({
  albedo: [0.025, 0.036, 0.068], metallic: 0.45, roughness: 0.14, coat: 0.9,
});
const STUDIO_SWEEP = (tint = [0.015, 0.028, 0.065]) => new Material({
  albedo: tint, roughness: 0.88,
  texture: (u, v, p) => {
    const h = clamp((p.y + 0.5) / 7.5, 0, 1);
    const r = clamp(1 - Math.hypot(p.x * 0.22, (p.y - 1.8) * 0.3), 0, 1);
    return {
      albedo: [tint[0] + 0.03 * h + 0.04 * r * r, tint[1] + 0.05 * h + 0.065 * r * r, tint[2] + 0.095 * h + 0.12 * r * r],
      emission: [0.008 * r * r, 0.02 * r * r, 0.045 * r * r],
    };
  },
});

function addStudioLights(scene, target = V(0, 1.2, 0)) {
  scene.addLight(new Light({ type: 'area', position: V(-3.8, 4.8, 4.4), target, color: [1.0, 0.86, 0.68], intensity: 340, radius: 1.8 }));
  scene.addLight(new Light({ type: 'area', position: V(4.2, 3.2, 2.8), target, color: [0.35, 0.76, 1.0], intensity: 280, radius: 1.6 }));
  scene.addLight(new Light({ type: 'directional', direction: V(0.2, -0.75, -0.55), color: [0.78, 0.88, 1.0], intensity: 1.15 }));
}

// ---------------------------------------------------------------------------
// 1. PRODUCT LAUNCH — Apple/Stripe-style commercial launch film
// ---------------------------------------------------------------------------
export function createProductLaunchTemplate({
  brand = 'GODLY',
  headline = 'BUILT FOR CINEMA',
  tagline = '24 FPS · NATIVE AUDIO · ZERO GPU',
  duration = 4.0,
} = {}) {
  const cutTimes = [duration * 0.34, duration * 0.68];
  const shots = [
    { id: 'reveal', start: 0, end: cutTimes[0], camera: u => dollyReveal(u, { target: V(0, 1.18, 0), fromRadius: 6.8, toRadius: 4.9, angle: 0.32, sweep: -0.22 }) },
    { id: 'specs', start: cutTimes[0], end: cutTimes[1], camera: u => heroLowAngle(u, { target: V(0.45, 1.12, 0), radius: 4.6, height: 1.05, startAngle: -0.45, endAngle: 0.25 }) },
    { id: 'endcard', start: cutTimes[1], end: duration, camera: u => craneSweep(u, { target: V(0, 1.25, 0), radius: 5.5, startHeight: 2.8, endHeight: 1.75, startAngle: 0.42, endAngle: -0.05 }) },
  ];

  const gold = new Material({ albedo: [1.0, 0.82, 0.36], metallic: 0.55, roughness: 0.16, coat: 0.95, emission: [0.26, 0.16, 0.03] });
  const obsidian = new Material({ albedo: [0.06, 0.08, 0.14], metallic: 0.38, roughness: 0.12, coat: 0.95 });
  const cyanNeon = new Material({ albedo: [0.22, 0.92, 1.0], emission: [0.35, 2.4, 3.6], roughness: 0.15 });
  const coral = new Material({ albedo: [0.98, 0.3, 0.58], metallic: 0.2, roughness: 0.14, coat: 0.92, emission: [0.18, 0.04, 0.1] });
  const porcelain = new Material({ albedo: [0.94, 0.96, 1.0], metallic: 0.12, roughness: 0.14, coat: 0.95 });

  return {
    id: 'product-launch',
    name: 'Commercial Product Launch',
    duration,
    cutTimes,
    createScene({ time = 0 } = {}) {
      const t = clamp(time, 0, duration);
      const dir = evaluateShotDirector(t, shots);
      const u = (t / duration) * TAU;
      const scene = new Scene({ camera: dir.camera, background: [0.01, 0.016, 0.036], envIntensity: 0.36 });

      addMesh(scene, planeGeometry(34, 34), STUDIO_FLOOR());
      addMesh(scene, planeGeometry(26, 14), STUDIO_SWEEP([0.014, 0.024, 0.06]), V(0, 4.5, -5.0), Mat4.rotX(Math.PI / 2));

      // Sleek sculpted hardware centerpiece: levitating obsidian/gold monolith + orbiting neon & coral rings
      const bob = Math.sin(u * 2) * 0.08;
      const corePos = V(dir.index === 1 ? 0.85 : 0, 1.2 + bob, 0);
      const coreRot = Mat4.rotY(u * 0.85 + 0.3).mul(Mat4.rotX(0.28)).mul(Mat4.rotZ(0.18));

      addMesh(scene, boxGeometry(0.95, 1.32, 0.24), obsidian, corePos, coreRot);
      addMesh(scene, boxGeometry(1.01, 1.38, 0.08), gold, corePos, coreRot);
      addMesh(scene, sphereGeometry(0.22, 16, 22), cyanNeon, corePos.add(V(0, 0, 0.16)), coreRot, V(1, 1, 0.45));
      addMesh(scene, torusGeo(1.18, 0.024, 48, 8), cyanNeon, corePos, Mat4.rotY(-u).mul(Mat4.rotX(0.65)));
      addMesh(scene, torusGeo(1.42, 0.03, 48, 8), gold, corePos, Mat4.rotY(u * 0.6).mul(Mat4.rotZ(0.55)));
      addMesh(scene, sphereGeometry(0.18, 14, 20), coral, corePos.add(V(Math.cos(u * 1.5) * 1.48, Math.sin(u * 2) * 0.22, Math.sin(u * 1.5) * 0.9)));

      // Floor halo pedestal
      addMesh(scene, torusGeo(1.4, 0.018, 48, 8), cyanNeon, V(corePos.x, 0.03, 0));

      // On the end-card shot, extrude the actual 3D brand wordmark right behind the hero!
      if (dir.index === 2) {
        const pop = ease.outBack(clamp(dir.localU * 2.2, 0, 1));
        addText3D(scene, brand.slice(0, 7), {
          material: porcelain,
          accentMaterial: gold,
          height: 0.72 * pop,
          depth: 0.22,
          position: V(0, 2.38, -1.2),
        });
      }

      addStudioLights(scene, corePos);
      return scene.seek(t);
    },
    applyOverlay(rgb, w, h, { time = 0 } = {}) {
      const t = clamp(time, 0, duration);
      const dir = evaluateShotDirector(t, shots);
      const s = w / 640; // responsive scale factor from 640×360 baseline

      applyCinematicPass(rgb, w, h, { flash: dir.transitionFlash * 0.65, letterbox: 0.035 });

      // Top-left live brand pill & top-right beat waveform
      drawPillBadge(rgb, w, h, `${brand} · LAUNCH FILM`, 24 * s, 22 * s, clamp(t * 2.2, 0, 1), {
        size: 9.5 * s, accent: [56, 232, 255], accentEnd: [139, 92, 246],
      });
      drawWaveform(rgb, w, h, {
        x: w - 108 * s, y: 24 * s, width: 84 * s, height: 18 * s, bars: 12, time: t,
        accent: [56, 232, 255], accentEnd: [251, 191, 36],
      });

      if (dir.index === 0) {
        // Shot 1: Hero commercial headline reveal
        drawKineticHeadline(rgb, w, h, headline, w * 0.5, h - 104 * s, clamp(dir.localU * 1.45, 0, 1), {
          size: 32 * s, color: [250, 252, 255], colorEnd: [96, 225, 255], align: 'center',
        });
        drawText(rgb, w, h, tagline, w * 0.5, h - 58 * s, {
          size: 11 * s, tracking: 0.22, color: [185, 208, 240], align: 'center',
          alpha: ease.outCubic(clamp((dir.localU - 0.22) * 2.2, 0, 1)),
        });
      } else if (dir.index === 1) {
        // Shot 2: Frosted glass UI metric cards on left while 3D product sweeps right!
        drawText(rgb, w, h, 'NEXT-GEN ENGINE', 28 * s, 70 * s, {
          size: 10.5 * s, tracking: 0.22, color: [56, 232, 255],
          alpha: ease.outCubic(clamp(dir.localU * 2.6, 0, 1)),
        });
        drawKineticHeadline(rgb, w, h, 'REAL 3D MOTION', 28 * s, 88 * s, clamp(dir.localU * 1.8, 0, 1), {
          size: 23 * s, color: [250, 252, 255], colorEnd: [251, 191, 36], align: 'left',
        });
        drawMetricCard(rgb, w, h, {
          x: 28 * s, y: 138 * s, width: 176 * s, height: 70 * s,
          label: 'SMOOTH PLAYBACK', value: '24 FPS HD', fillRatio: 0.94,
          progress: clamp((dir.localU - 0.08) * 2.0, 0, 1),
          accent: [56, 232, 255], accentEnd: [124, 92, 255],
        });
        drawMetricCard(rgb, w, h, {
          x: 28 * s, y: 220 * s, width: 176 * s, height: 70 * s,
          label: 'NATIVE SOUND', value: 'H264 + FLAC', fillRatio: 0.88,
          progress: clamp((dir.localU - 0.22) * 2.0, 0, 1),
          accent: [251, 191, 36], accentEnd: [244, 63, 94],
        });
      } else {
        // Shot 3: Clean brand end-card lockup
        drawKineticHeadline(rgb, w, h, `${brand} FRAMES`, w * 0.5, h - 102 * s, clamp(dir.localU * 1.8, 0, 1), {
          size: 30 * s, color: [250, 252, 255], colorEnd: [251, 191, 36], align: 'center',
        });
        drawPillBadge(rgb, w, h, 'ONE COMMAND · ZERO GPU · OPEN SOURCE', w * 0.5, h - 56 * s, clamp((dir.localU - 0.15) * 2.2, 0, 1), {
          size: 9.5 * s, accent: [251, 191, 36], accentEnd: [56, 232, 255], align: 'center',
        });
      }
      return rgb;
    },
    renderAudio({ sampleRate = 44100 } = {}) {
      return renderSoundtrack({ duration, sampleRate, style: 'launch', bpm: 120, cutTimes });
    },
  };
}

// ---------------------------------------------------------------------------
// 2. KINETIC 3D BRAND ANTHEM — Huge Extruded 3D Typography + Motion Graphics
// ---------------------------------------------------------------------------
export function createKinetic3DBrandTemplate({
  brand = 'GODLY',
  words = ['CREATE', 'BOLD', 'GODLY'],
  subtitle = '3D KINETIC TYPOGRAPHY · ZERO BLENDER',
  duration = 3.6,
} = {}) {
  const list = Array.isArray(words) && words.length ? words : ['CREATE', 'BOLD', brand];
  const seg = duration / list.length;
  const cutTimes = list.slice(1).map((_, i) => (i + 1) * seg);
  const shots = list.map((word, idx) => ({
    id: `word-${idx}`,
    word,
    start: idx * seg,
    end: (idx + 1) * seg,
    camera: idx % 2 === 0
      ? u => whipPanRig(u, { target: V(0, 1.15, 0), radius: 5.8, height: 1.55, fromAngle: -0.95, toAngle: 0.14 })
      : u => dollyReveal(u, { target: V(0, 1.15, 0), fromRadius: 7.1, toRadius: 5.2, angle: -0.22, sweep: 0.34 }),
  }));

  const chrome = new Material({ albedo: [0.45, 0.55, 0.78], metallic: 0.35, roughness: 0.16, coat: 0.95, emission: [0.06, 0.1, 0.18] });
  const gold = new Material({ albedo: [0.98, 0.72, 0.26], metallic: 0.45, roughness: 0.16, coat: 0.95, emission: [0.22, 0.12, 0.02] });
  const cyanNeon = new Material({ albedo: [0.25, 0.94, 1.0], emission: [0.32, 1.65, 2.45], roughness: 0.15 });
  const magentaNeon = new Material({ albedo: [1.0, 0.38, 0.72], emission: [1.95, 0.38, 1.25], roughness: 0.15 });
  const amberNeon = new Material({ albedo: [1.0, 0.82, 0.34], emission: [2.1, 1.25, 0.28], roughness: 0.15 });

  const palettes = [
    { body: chrome, trim: cyanNeon, accent: [56, 232, 255] },
    { body: gold, trim: magentaNeon, accent: [244, 114, 182] },
    { body: chrome, trim: amberNeon, accent: [251, 191, 36] },
  ];

  return {
    id: 'kinetic-3d-brand',
    name: 'Kinetic 3D Typography Anthem',
    duration,
    cutTimes,
    createScene({ time = 0 } = {}) {
      const t = clamp(time, 0, duration);
      const dir = evaluateShotDirector(t, shots);
      const pal = palettes[dir.index % palettes.length];
      const u = (t / duration) * TAU;
      const scene = new Scene({ camera: dir.camera, background: [0.008, 0.012, 0.028], envIntensity: 0.34 });

      addMesh(scene, planeGeometry(36, 36), STUDIO_FLOOR());
      addMesh(scene, planeGeometry(28, 14), STUDIO_SWEEP([0.012, 0.018, 0.045]), V(0, 4.5, -5.4), Mat4.rotX(Math.PI / 2));

      // Huge kinetic extruded 3D word with staggered per-letter pop-in & subtle 3D wave!
      addText3D(scene, dir.shot.word, {
        material: pal.body,
        accentMaterial: pal.trim,
        height: 1.15,
        depth: 0.34,
        letterSpacing: 0.16,
        position: V(0, 1.25, 0),
        perLetter: (i, total) => {
          const lp = clamp((dir.localU - i * 0.055) * 2.4, 0, 1);
          const pop = ease.outBack(lp);
          return {
            offset: V(0, (1 - pop) * -0.55 + Math.sin(u * 2 + i * 0.65) * 0.05, (1 - pop) * -0.8),
            rotY: (1 - ease.outCubic(lp)) * 0.65,
            scale: Math.max(0.05, pop),
          };
        },
      });

      // Dynamic background neon ring framing the 3D wordmark
      addMesh(scene, torusGeo(2.35, 0.024, 52, 8), pal.trim, V(0, 1.25, -0.9), Mat4.rotX(Math.PI * 0.5).mul(Mat4.rotZ(u * 0.5)));
      addMesh(scene, boxGeometry(5.6, 0.02, 0.04), pal.trim, V(0, 0.02, 0.85));

      addStudioLights(scene, V(0, 1.2, 0));
      return scene.seek(t);
    },
    applyOverlay(rgb, w, h, { time = 0 } = {}) {
      const t = clamp(time, 0, duration);
      const dir = evaluateShotDirector(t, shots);
      const pal = palettes[dir.index % palettes.length];
      const s = w / 640;

      applyCinematicPass(rgb, w, h, { flash: dir.transitionFlash * 0.72, letterbox: 0.045 });

      drawPillBadge(rgb, w, h, `${brand} · SCENE 0${dir.index + 1}/0${list.length}`, 24 * s, 26 * s, 1, {
        size: 9 * s, accent: pal.accent,
      });
      drawWaveform(rgb, w, h, {
        x: w - 108 * s, y: 28 * s, width: 84 * s, height: 18 * s, bars: 12, time: t,
        accent: pal.accent, accentEnd: [255, 255, 255],
      });
      drawLowerThird(rgb, w, h, {
        title: `${dir.shot.word} IN 3D`,
        subtitle,
        x: 24 * s,
        y: h - 78 * s,
        progress: clamp(dir.localU * 2.4, 0, 1),
        accent: pal.accent,
      });
      return rgb;
    },
    renderAudio({ sampleRate = 44100 } = {}) {
      return renderSoundtrack({ duration, sampleRate, style: 'cyber', bpm: 128, cutTimes });
    },
  };
}

// ---------------------------------------------------------------------------
// 3. AGENCY MOTION GRAPHICS REEL — Bold Editorial UI + 3D Glass Accents
// ---------------------------------------------------------------------------
export function createAgencyMotionTemplate({
  brand = 'GODLY',
  headline = 'MOTION WITHOUT LIMITS',
  duration = 3.6,
} = {}) {
  const cutTimes = [duration * 0.5];
  const shots = [
    { id: 'headline', start: 0, end: cutTimes[0], camera: u => orbitRig(u, { target: V(0, 1.2, 0), radius: 5.8, height: 1.8, startAngle: -0.25, sweep: 0.5 }) },
    { id: 'metrics', start: cutTimes[0], end: duration, camera: u => orbitRig(u, { target: V(0, 1.2, 0), radius: 5.4, height: 1.5, startAngle: 0.35, sweep: 0.45 }) },
  ];

  const violet = new Material({ albedo: [0.6, 0.3, 1.0], metallic: 0.32, roughness: 0.14, coat: 0.95, emission: [0.14, 0.06, 0.28] });
  const cyan = new Material({ albedo: [0.15, 0.88, 1.0], metallic: 0.28, roughness: 0.12, coat: 0.95, emission: [0.06, 0.38, 0.58] });
  const gold = new Material({ albedo: [1.0, 0.82, 0.34], metallic: 0.5, roughness: 0.15, coat: 0.95, emission: [0.28, 0.18, 0.04] });
  const coral = new Material({ albedo: [0.98, 0.32, 0.56], metallic: 0.22, roughness: 0.14, coat: 0.95, emission: [0.22, 0.05, 0.12] });

  return {
    id: 'agency-motion-reel',
    name: 'Creative Agency Motion Graphics',
    duration,
    cutTimes,
    createScene({ time = 0 } = {}) {
      const t = clamp(time, 0, duration);
      const dir = evaluateShotDirector(t, shots);
      const u = (t / duration) * TAU;
      const scene = new Scene({ camera: dir.camera, background: [0.015, 0.018, 0.046], envIntensity: 0.42 });

      addMesh(scene, planeGeometry(36, 36), STUDIO_FLOOR());
      addMesh(scene, planeGeometry(28, 15), STUDIO_SWEEP([0.025, 0.022, 0.075]), V(0, 4.5, -5.2), Mat4.rotX(Math.PI / 2));

      // Playful dynamic sculptural 3D motion backdrop (floating geometric spheres, capsules & rings)
      const shapes = [
        { p: V(-2.35, 1.7 + Math.sin(u) * 0.28, -0.8), s: 0.48, mat: violet },
        { p: V(2.25, 1.35 + Math.cos(u * 1.5) * 0.25, -0.4), s: 0.42, mat: cyan },
        { p: V(1.65, 2.35 + Math.sin(u * 2) * 0.18, -1.6), s: 0.32, mat: coral },
        { p: V(-1.45, 0.72 + Math.cos(u * 2) * 0.16, 0.6), s: 0.28, mat: gold },
      ];
      for (const sh of shapes) addMesh(scene, sphereGeometry(sh.s, 18, 24), sh.mat, sh.p);
      addMesh(scene, torusGeo(1.75, 0.06, 48, 10), gold, V(0.3, 1.35, -1.2), Mat4.rotY(u * 0.8).mul(Mat4.rotX(0.75)));
      addMesh(scene, torusGeo(1.15, 0.045, 44, 10), cyan, V(-0.6, 1.6, -1.5), Mat4.rotY(-u).mul(Mat4.rotZ(0.55)));

      addStudioLights(scene, V(0, 1.3, 0));
      return scene.seek(t);
    },
    applyOverlay(rgb, w, h, { time = 0 } = {}) {
      const t = clamp(time, 0, duration);
      const dir = evaluateShotDirector(t, shots);
      const s = w / 640;

      applyCinematicPass(rgb, w, h, { flash: dir.transitionFlash * 0.65 });

      drawPillBadge(rgb, w, h, `${brand} STUDIO · MOTION ENGINE`, 26 * s, 22 * s, clamp(t * 2.5, 0, 1), {
        size: 9.5 * s, accent: [167, 139, 250], accentEnd: [56, 232, 255],
      });
      drawWaveform(rgb, w, h, {
        x: w - 110 * s, y: 24 * s, width: 84 * s, height: 18 * s, bars: 12, time: t,
        accent: [167, 139, 250], accentEnd: [244, 114, 182],
      });

      if (dir.index === 0) {
        // Shot 1: Center frosted hero typography card + bold kinetic display headline
        const p = clamp(dir.localU * 1.8, 0, 1);
        drawFrostedPanel(rgb, w, h, 52 * s, 82 * s, w - 104 * s, 188 * s, 18 * s, {
          tint: [14, 18, 42], tintAlpha: 0.62, blurRadius: 7, border: [167, 139, 250], borderAlpha: 0.45, alpha: ease.outCubic(p),
        });
        drawText(rgb, w, h, 'BRANDED 3D + MOTION GRAPHICS', w * 0.5, 108 * s, {
          size: 10.5 * s, tracking: 0.22, color: [56, 232, 255], align: 'center', alpha: ease.outCubic(p), shadow: false,
        });
        drawKineticHeadline(rgb, w, h, headline, w * 0.5, 140 * s, clamp(dir.localU * 1.55, 0, 1), {
          size: 30 * s, color: [250, 252, 255], colorEnd: [244, 114, 182], align: 'center',
        });
        drawPillBadge(rgb, w, h, '3D RAY TRACING', 112 * s, 212 * s, clamp((dir.localU - 0.15) * 2.4, 0, 1), {
          size: 9 * s, accent: [56, 232, 255],
        });
        drawPillBadge(rgb, w, h, 'KINETIC TYPE', 256 * s, 212 * s, clamp((dir.localU - 0.25) * 2.4, 0, 1), {
          size: 9 * s, accent: [244, 114, 182],
        });
        drawPillBadge(rgb, w, h, 'NATIVE AUDIO', 392 * s, 212 * s, clamp((dir.localU - 0.35) * 2.4, 0, 1), {
          size: 9 * s, accent: [251, 191, 36],
        });
      } else {
        // Shot 2: Animated dashboard & chart race frosted card!
        const p = clamp(dir.localU * 1.9, 0, 1);
        drawFrostedPanel(rgb, w, h, 36 * s, 68 * s, w - 72 * s, 248 * s, 16 * s, {
          tint: [12, 16, 36], tintAlpha: 0.66, blurRadius: 7, border: [56, 232, 255], borderAlpha: 0.42, alpha: ease.outCubic(p),
        });
        drawKineticHeadline(rgb, w, h, 'BENCHMARK PERFORMANCE', 58 * s, 88 * s, p, {
          size: 20 * s, color: [250, 252, 255], colorEnd: [56, 232, 255],
        });

        const bars = [
          { label: 'GODLY FRAMES 3D + FX', val: '100%', ratio: 0.96, c1: [56, 232, 255], c2: [124, 92, 255] },
          { label: 'TILED MULTI-CORE CPU', val: '4X FAST', ratio: 0.84, c1: [167, 139, 250], c2: [244, 114, 182] },
          { label: 'ZERO-DEP H264 + FLAC', val: 'NATIVE', ratio: 0.90, c1: [251, 191, 36], c2: [249, 115, 22] },
        ];
        bars.forEach((b, i) => {
          const bp = ease.outCubic(clamp((dir.localU - 0.08 - i * 0.1) * 2.2, 0, 1));
          const by = (138 + i * 56) * s;
          drawText(rgb, w, h, b.label, 58 * s, by, { size: 10.5 * s, tracking: 0.14, color: [216, 228, 250], alpha: bp, shadow: false });
          drawText(rgb, w, h, b.val, w - 58 * s, by, { size: 11 * s, color: b.c1, align: 'right', alpha: bp, shadow: false });
          const trackW = w - 116 * s;
          drawRoundedRect(rgb, w, h, 58 * s, by + 20 * s, trackW, 13 * s, 6.5 * s, { fill: [30, 42, 72], alpha: 0.78 * bp });
          drawRoundedRect(rgb, w, h, 58 * s, by + 20 * s, Math.max(12 * s, trackW * b.ratio * bp), 13 * s, 6.5 * s, {
            fill: b.c1, fillEnd: b.c2, alpha: bp,
          });
        });
      }
      return rgb;
    },
    renderAudio({ sampleRate = 44100 } = {}) {
      return renderSoundtrack({ duration, sampleRate, style: 'agency', bpm: 124, cutTimes });
    },
  };
}

// ---------------------------------------------------------------------------
// 4. CHARACTER BRAND INTRO — Expressive 3D Mascot + Creator Title Card
// ---------------------------------------------------------------------------
export function createCharacterBrandTemplate({
  brand = 'GODLY',
  headline = 'MEET YOUR 3D STUDIO',
  tagline = 'CHARACTERS · MOTION · SOUND',
  duration = 3.2,
} = {}) {
  const cutTimes = [duration * 0.5];
  const porcelain = new Material({ albedo: [0.94, 0.96, 1.0], metallic: 0.08, roughness: 0.14, coat: 0.92 });
  const obsidian = new Material({ albedo: [0.025, 0.036, 0.065], metallic: 0.35, roughness: 0.06, coat: 1.0 });
  const gold = new Material({ albedo: [1.0, 0.82, 0.36], metallic: 0.5, roughness: 0.15, coat: 0.95, emission: [0.28, 0.18, 0.04] });
  const cyan = new Material({ albedo: [0.18, 0.92, 1.0], emission: [0.28, 2.4, 3.6], roughness: 0.15 });
  const coral = new Material({ albedo: [0.98, 0.3, 0.58], metallic: 0.2, roughness: 0.14, coat: 0.92, emission: [0.18, 0.04, 0.1] });

  const shots = [
    { id: 'intro', start: 0, end: cutTimes[0], camera: u => dollyReveal(u, { target: V(-0.4, 1.35, 0), fromRadius: 6.4, toRadius: 5.2, angle: 0.22, sweep: -0.18 }) },
    { id: 'wave', start: cutTimes[0], end: duration, camera: u => orbitRig(u, { target: V(-0.3, 1.35, 0), radius: 5.1, height: 1.85, startAngle: 0.04, sweep: 0.35 }) },
  ];

  function limb(scene, a, b, r1, r2, mat) {
    const dir = b.sub(a), len = Math.max(1e-4, dir.len());
    const y = dir.norm(), ref = Math.abs(y.y) < 0.9 ? V(0, 1, 0) : V(1, 0, 0);
    const x = ref.cross(y).norm(), z = x.cross(y).norm(), mid = a.add(b).scale(0.5);
    const m = new Mesh(capsuleGeometry(V(0, -len / 2, 0), V(0, len / 2, 0), r1, r2, 10, 3), mat);
    m.transform = new Mat4([x.x, x.y, x.z, 0, y.x, y.y, y.z, 0, z.x, z.y, z.z, 0, mid.x, mid.y, mid.z, 1]);
    scene.add(m);
  }

  return {
    id: 'character-brand-intro',
    name: '3D Mascot & Creator Brand Intro',
    duration,
    cutTimes,
    createScene({ time = 0 } = {}) {
      const t = clamp(time, 0, duration);
      const dir = evaluateShotDirector(t, shots);
      const u = (t / duration) * TAU;
      const scene = new Scene({ camera: dir.camera, background: [0.01, 0.016, 0.036], envIntensity: 0.35 });

      addMesh(scene, planeGeometry(36, 36), STUDIO_FLOOR());
      addMesh(scene, planeGeometry(26, 14), STUDIO_SWEEP([0.016, 0.025, 0.062]), V(0, 4.5, -4.8), Mat4.rotX(Math.PI / 2));

      // Place mascot cleanly on the right third so branded typography & cards breathe on the left!
      const cx = 0.72;
      const hover = Math.sin(u * 2) * 0.05;
      const rot = Mat4.rotY(-0.22 + Math.sin(u) * 0.14);
      const toB = p => rot.applyPoint(p).add(V(cx, 0.25 + hover, 0));

      addMesh(scene, torusGeo(1.15, 0.02, 44, 8), cyan, V(cx, 0.08, 0));
      addMesh(scene, sphereGeometry(0.44, 16, 22), porcelain, toB(V(0, 1.05, 0)), rot, V(0.95, 1.15, 0.78));
      addMesh(scene, torusGeo(0.27, 0.04, 30, 8), gold, toB(V(0, 1.54, 0)), rot);
      addMesh(scene, sphereGeometry(0.085, 12, 16), cyan, toB(V(0, 1.12, 0.36)), rot, V(1, 1, 0.4));

      const head = toB(V(0, 1.92, 0));
      addMesh(scene, sphereGeometry(0.43, 18, 24), porcelain, head, rot, V(1.06, 0.9, 0.9));
      addMesh(scene, sphereGeometry(0.33, 16, 22), obsidian, toB(V(0, 1.93, 0.27)), rot, V(1.08, 0.58, 0.46));
      for (const ex of [-0.13, 0.13]) addMesh(scene, sphereGeometry(0.056, 10, 14), cyan, toB(V(ex, 1.95, 0.43)), rot, V(0.88, 1.18, 0.35));
      addMesh(scene, sphereGeometry(0.068, 10, 14), cyan, toB(V(0, 2.55, 0)), rot);
      limb(scene, toB(V(0, 2.28, 0)), toB(V(0, 2.5, 0)), 0.02, 0.015, gold);

      const wave = Math.sin(u * 2) * 0.26;
      limb(scene, toB(V(-0.44, 1.38, 0)), toB(V(-0.68, 0.98, 0.08)), 0.08, 0.062, porcelain);
      limb(scene, toB(V(0.44, 1.38, 0)), toB(V(0.75, 1.58 + wave * 0.16, 0.06)), 0.08, 0.066, porcelain);
      limb(scene, toB(V(0.75, 1.58 + wave * 0.16, 0.06)), toB(V(0.92 + wave * 0.3, 1.98, 0.14)), 0.066, 0.058, porcelain);
      addMesh(scene, sphereGeometry(0.16, 14, 18), coral, V(cx + Math.cos(u) * 1.4, 1.5 + Math.sin(u * 2) * 0.18, Math.sin(u) * 0.8));

      addStudioLights(scene, V(cx, 1.3, 0));
      return scene.seek(t);
    },
    applyOverlay(rgb, w, h, { time = 0 } = {}) {
      const t = clamp(time, 0, duration);
      const dir = evaluateShotDirector(t, shots);
      const s = w / 640;

      applyCinematicPass(rgb, w, h, { flash: dir.transitionFlash * 0.65 });

      drawPillBadge(rgb, w, h, `${brand} · CREATOR PACK`, 26 * s, 26 * s, clamp(t * 2.5, 0, 1), {
        size: 9.5 * s, accent: [56, 232, 255], accentEnd: [244, 63, 94],
      });
      drawKineticHeadline(rgb, w, h, headline, 26 * s, 74 * s, clamp(t * 1.2, 0, 1), {
        size: 25 * s, color: [250, 252, 255], colorEnd: [56, 232, 255],
      });
      drawText(rgb, w, h, tagline, 26 * s, 114 * s, {
        size: 10.5 * s, tracking: 0.18, color: [190, 210, 240],
        alpha: ease.outCubic(clamp((t - 0.25) * 2.0, 0, 1)),
      });
      drawMetricCard(rgb, w, h, {
        x: 26 * s, y: 152 * s, width: 196 * s, height: 74 * s,
        label: 'ONE-COMMAND TEMPLATE', value: `${brand} V2`, fillRatio: 0.92,
        progress: clamp((t - 0.35) * 1.8, 0, 1),
        accent: [244, 114, 182], accentEnd: [56, 232, 255],
      });
      drawLowerThird(rgb, w, h, {
        title: 'PLUG-AND-PLAY 3D RIG',
        subtitle: 'ANIMATED CHARACTER + BRAND OVERLAYS + AUDIO',
        x: 26 * s, y: h - 74 * s,
        progress: clamp((t - 0.6) * 2.0, 0, 1),
        accent: [56, 232, 255],
      });
      return rgb;
    },
    renderAudio({ sampleRate = 44100 } = {}) {
      return renderSoundtrack({ duration, sampleRate, style: 'playful', bpm: 122, cutTimes });
    },
  };
}

export const TEMPLATES = {
  'product-launch': createProductLaunchTemplate,
  'kinetic-3d-brand': createKinetic3DBrandTemplate,
  'agency-motion-reel': createAgencyMotionTemplate,
  'character-brand-intro': createCharacterBrandTemplate,
};

export function listTemplates() {
  return [
    { id: 'product-launch', name: 'Commercial Product Launch', description: 'Apple/Stripe-style multi-shot 3D product reveal with kinetic headlines, frosted-glass spec cards, and synced launch soundtrack.' },
    { id: 'kinetic-3d-brand', name: 'Kinetic 3D Typography Anthem', description: 'Extruded 3D chrome/gold/neon typography slamming across a mirror studio stage with whip-pan cuts and cyber audio.' },
    { id: 'agency-motion-reel', name: 'Creative Agency Motion Graphics', description: 'Bold editorial frosted-glass UI cards, animated metric bar race, kinetic type, and floating 3D sculptural accents.' },
    { id: 'character-brand-intro', name: '3D Mascot & Creator Brand Intro', description: 'Expressive 3D studio mascot paired with branded creator title lockup, lower-third, and playful synth sting.' },
  ];
}

export function createTemplate(id, opts = {}) {
  const factory = TEMPLATES[id];
  if (!factory) {
    throw new Error(`Unknown template "${id}". Available templates: ${Object.keys(TEMPLATES).join(', ')}`);
  }
  return factory(opts);
}
