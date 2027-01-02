import {
  Scene, Camera, Mesh, Material, Light,
  sphereGeometry, planeGeometry, capsuleGeometry, Geometry,
} from '../src/core/scene.js';
import { V, Mat4, clamp, TAU } from '../src/core/math.js';

/**
 * Godly Frames' photorealistic stylized 3D repository hero.
 *
 * A seamless 3-second loop rendered with the CPU Monte Carlo path tracer
 * (GGX microfacets, glass refraction + Cauchy dispersion, emissive optics,
 * soft area-light shadows, glossy floor reflections, AgX tone mapping, and
 * deterministic à-trous denoising).
 */

export const DURATION = 3;

function torusGeometry(major = 1, minor = 0.04, segments = 44, sides = 8) {
  const positions = [], normals = [], uvs = [], indices = [];
  for (let i = 0; i <= segments; i++) {
    const u = (i / segments) * TAU;
    for (let j = 0; j <= sides; j++) {
      const v = (j / sides) * TAU;
      const ring = major + minor * Math.cos(v);
      positions.push(ring * Math.cos(u), minor * Math.sin(v), ring * Math.sin(u));
      normals.push(Math.cos(v) * Math.cos(u), Math.sin(v), Math.cos(v) * Math.sin(u));
      uvs.push(i / segments, j / sides);
    }
  }
  for (let i = 0; i < segments; i++) for (let j = 0; j < sides; j++) {
    const a = i * (sides + 1) + j, b = a + sides + 1;
    indices.push(a, b, a + 1, a + 1, b, b + 1);
  }
  return new Geometry(positions, indices, uvs, normals);
}

function cylinderGeometry(radius = 1, height = 0.12, segments = 44) {
  const positions = [], normals = [], uvs = [], indices = [];
  const ring = (y, r) => {
    for (let i = 0; i <= segments; i++) {
      const a = (i / segments) * TAU;
      positions.push(r * Math.cos(a), y, r * Math.sin(a));
      normals.push(Math.cos(a), 0, Math.sin(a));
      uvs.push(i / segments, y > 0 ? 1 : 0);
    }
  };
  ring(-height / 2, radius);
  ring(height / 2, radius);
  for (let i = 0; i < segments; i++) {
    const a = i, b = a + segments + 1;
    indices.push(a, b, a + 1, a + 1, b, b + 1);
  }
  for (const [y, ny] of [[-height / 2, -1], [height / 2, 1]]) {
    const start = positions.length / 3;
    positions.push(0, y, 0); normals.push(0, ny, 0); uvs.push(0.5, 0.5);
    for (let i = 0; i <= segments; i++) {
      const a = (i / segments) * TAU;
      positions.push(radius * Math.cos(a), y, radius * Math.sin(a));
      normals.push(0, ny, 0);
      uvs.push(0.5 + 0.5 * Math.cos(a), 0.5 + 0.5 * Math.sin(a));
    }
    for (let i = 0; i < segments; i++) {
      if (ny > 0) indices.push(start, start + i + 1, start + i + 2);
      else indices.push(start, start + i + 2, start + i + 1);
    }
  }
  return new Geometry(positions, indices, uvs, normals);
}

const porcelain = () => new Material({
  name: 'porcelain', albedo: [0.9, 0.92, 0.96], metallic: 0.06, roughness: 0.14, coat: 0.92, coatRoughness: 0.04,
});
const obsidian = () => new Material({
  name: 'obsidian', albedo: [0.018, 0.024, 0.038], metallic: 0.42, roughness: 0.08, coat: 0.95, coatRoughness: 0.03,
});
const visorGlass = () => new Material({
  name: 'visor', albedo: [0.008, 0.012, 0.022], metallic: 0.18, roughness: 0.03, coat: 1.0, coatRoughness: 0.015,
});
const champagneGold = () => new Material({
  name: 'champagne-gold', albedo: [0.98, 0.76, 0.36], metallic: 1.0, roughness: 0.11,
});
const brushedChrome = () => new Material({
  name: 'chrome', albedo: [0.88, 0.91, 0.95], metallic: 1.0, roughness: 0.08,
});
const cyanGlow = (power = 3.2) => new Material({
  name: 'cyan-glow', albedo: [0.1, 0.85, 1.0], emission: [0.08 * power, 0.88 * power, 1.25 * power], roughness: 0.15,
});
const warmAmberGlow = (power = 2.4) => new Material({
  name: 'amber-glow', albedo: [1.0, 0.65, 0.2], emission: [1.25 * power, 0.56 * power, 0.12 * power], roughness: 0.15,
});
const crystalGlass = () => new Material({
  name: 'crystal-glass', albedo: [0.98, 0.99, 1.0], metallic: 0, roughness: 0.015,
  transmission: 0.97, ior: 1.52, dispersion: 0.05, coat: 0.85,
});
const magentaCeramic = () => new Material({
  name: 'magenta-ceramic', albedo: [0.9, 0.18, 0.48], metallic: 0.22, roughness: 0.12, coat: 0.92, coatRoughness: 0.04,
});

function add(scene, geometry, material, position = V(0, 0, 0), rotation = Mat4.identity(), scale = V(1, 1, 1), name = 'part') {
  const mesh = new Mesh(geometry, material, { name });
  mesh.transform = Mat4.translation(position.x, position.y, position.z)
    .mul(rotation).mul(Mat4.scale(scale.x, scale.y, scale.z));
  scene.add(mesh);
  return mesh;
}

function limb(scene, a, b, r1, r2, material, name) {
  const direction = b.sub(a);
  const length = Math.max(1e-4, direction.len());
  const geometry = capsuleGeometry(V(0, -length / 2, 0), V(0, length / 2, 0), r1, r2, 10, 3);
  const mesh = new Mesh(geometry, material, { name });
  const y = direction.norm();
  const ref = Math.abs(y.y) < 0.9 ? V(0, 1, 0) : V(1, 0, 0);
  const x = ref.cross(y).norm();
  const z = x.cross(y).norm();
  const mid = a.add(b).scale(0.5);
  // Column-major basis: columns are x, y, z, translation.
  mesh.transform = new Mat4([
    x.x, x.y, x.z, 0,
    y.x, y.y, y.z, 0,
    z.x, z.y, z.z, 0,
    mid.x, mid.y, mid.z, 1,
  ]);
  scene.add(mesh);
  return mesh;
}

export function createScene({ time = 0 } = {}) {
  const phase = ((time % DURATION) + DURATION) % DURATION / DURATION;
  const u = phase * TAU;

  const camAngle = Math.sin(u) * 0.28 + 0.12;
  const camDist = 6.05 + Math.cos(u) * 0.22;
  const camY = 1.98 + Math.sin(u) * 0.08;

  const scene = new Scene({
    camera: new Camera({
      position: V(Math.sin(camAngle) * camDist, camY, Math.cos(camAngle) * camDist),
      target: V(0, 1.32, 0),
      fov: 34,
      aperture: 0,
    }),
    background: [0.008, 0.014, 0.032],
    envIntensity: 0.24,
  });

  // Mirror-gloss dark obsidian studio floor for reflections & soft shadows.
  add(scene, planeGeometry(36, 36), new Material({
    name: 'studio-floor',
    albedo: [0.018, 0.025, 0.044],
    metallic: 0.45,
    roughness: 0.12,
    coat: 0.92,
    coatRoughness: 0.05,
  }), V(0, 0, 0), Mat4.identity(), V(1, 1, 1), 'studio-floor');

  // Rich cinematic twilight studio sweep so white porcelain & gold pop dramatically.
  const backdropMaterial = new Material({
    name: 'studio-backdrop',
    albedo: [0.01, 0.018, 0.04],
    roughness: 0.9,
    texture: (tu, tv, p) => {
      const h = clamp((p.y + 0.2) / 7.5, 0, 1);
      const radial = clamp(1 - Math.hypot(p.x * 0.24, (p.y - 1.9) * 0.34), 0, 1);
      const glow = radial * radial;
      return {
        albedo: [0.008 + 0.012 * h + 0.018 * glow, 0.014 + 0.024 * h + 0.038 * glow, 0.03 + 0.055 * h + 0.085 * glow],
        emission: [0.004 * glow, 0.012 * glow, 0.032 * glow],
      };
    },
  });
  add(scene, planeGeometry(26, 14), backdropMaterial, V(0, 4.5, -4.6), Mat4.rotX(Math.PI / 2), V(1, 1, 1), 'studio-backdrop');

  // Tiered obsidian & gold turntable pedestal with cyan neon rim.
  add(scene, cylinderGeometry(1.42, 0.1, 44), obsidian(), V(0, 0.05, 0), Mat4.identity(), V(1, 1, 1), 'plinth-base');
  add(scene, cylinderGeometry(1.18, 0.07, 44), obsidian(), V(0, 0.135, 0), Mat4.identity(), V(1, 1, 1), 'plinth-top');
  add(scene, torusGeometry(1.42, 0.018, 48, 8), cyanGlow(2.8), V(0, 0.105, 0), Mat4.identity(), V(1, 1, 1), 'plinth-cyan-ring');
  add(scene, torusGeometry(1.18, 0.014, 48, 8), champagneGold(), V(0, 0.172, 0), Mat4.identity(), V(1, 1, 1), 'plinth-gold-ring');

  // Character motion: buoyant hover, twist, head tilt, cheerful wave, natural blink.
  const hover = Math.sin(u * 2) * 0.05;
  const twist = Math.sin(u) * 0.15;
  const headTilt = Math.sin(u) * 0.09;
  const bodyRot = Mat4.rotY(twist);
  const headRot = Mat4.rotY(twist * 1.4).mul(Mat4.rotZ(headTilt));

  const blinkDist = Math.abs(phase - 0.62);
  const eyeScaleY = blinkDist < 0.045 ? Math.max(0.14, blinkDist / 0.045) : 1.0;

  const baseY = 0.25 + hover;
  const toBody = p => bodyRot.applyPoint(p).add(V(0, baseY, 0));

  // Tapered glossy ceramic torso, gold collar & dark pelvis accent.
  add(scene, sphereGeometry(0.45, 16, 22), porcelain(), toBody(V(0, 1.04, 0)), bodyRot, V(0.95, 1.18, 0.78), 'torso');
  add(scene, torusGeometry(0.28, 0.04, 32, 8), champagneGold(), toBody(V(0, 1.54, 0)), bodyRot, V(1, 1, 0.92), 'collar');
  add(scene, torusGeometry(0.32, 0.032, 32, 8), obsidian(), toBody(V(0, 0.62, 0)), bodyRot, V(1, 0.85, 0.86), 'pelvis-ring');

  // Chest reactor frame + luminous cyan core.
  add(scene, sphereGeometry(0.15, 12, 18), obsidian(), toBody(V(0, 1.12, 0.33)), bodyRot, V(1.15, 0.85, 0.38), 'chest-bezel');
  add(scene, sphereGeometry(0.082, 12, 16), cyanGlow(4.0), toBody(V(0, 1.12, 0.38)), bodyRot, V(1, 1, 0.38), 'chest-core');

  // Sleek rounded head, proud glossy obsidian visor, expressive glowing eyes.
  const headCenter = toBody(V(0, 1.93, 0));
  const toHead = p => headRot.applyPoint(p).add(headCenter);
  add(scene, sphereGeometry(0.44, 18, 24), porcelain(), headCenter, headRot, V(1.06, 0.9, 0.9), 'head');
  add(scene, sphereGeometry(0.34, 16, 22), visorGlass(), toHead(V(0, 0.01, 0.27)), headRot, V(1.08, 0.58, 0.48), 'visor');
  for (const sx of [-0.135, 0.135]) {
    add(scene, sphereGeometry(0.056, 10, 14), cyanGlow(4.2), toHead(V(sx, 0.025, 0.435)), headRot, V(0.88, 1.2 * eyeScaleY, 0.34), 'eye');
  }
  for (const sx of [-0.465, 0.465]) {
    add(scene, sphereGeometry(0.11, 10, 14), champagneGold(), toHead(V(sx, 0.0, 0)), headRot, V(0.45, 1.0, 1.0), 'ear-pod');
    add(scene, sphereGeometry(0.044, 8, 12), cyanGlow(2.4), toHead(V(sx * 1.08, 0.0, 0)), headRot, V(0.4, 0.9, 0.9), 'ear-glow');
  }
  limb(scene, toHead(V(0, 0.37, 0)), toHead(V(0, 0.63, 0)), 0.022, 0.016, brushedChrome(), 'antenna-stem');
  add(scene, sphereGeometry(0.068, 10, 14), cyanGlow(3.8), toHead(V(0, 0.68, 0)), headRot, V(1, 1, 1), 'antenna-orb');

  // Cleanly aligned waving right arm & counterbalanced left arm.
  const wave = Math.sin(u * 2) * 0.26;
  const shoulderL = toBody(V(-0.45, 1.37, 0.02));
  const elbowL = toBody(V(-0.68, 1.02 + Math.sin(u) * 0.04, 0.06));
  const wristL = toBody(V(-0.73, 0.68 + Math.sin(u) * 0.05, 0.14));

  const shoulderR = toBody(V(0.45, 1.37, 0.02));
  const elbowR = toBody(V(0.75, 1.56 + wave * 0.16, 0.06));
  const wristR = toBody(V(0.92 + wave * 0.3, 1.98 - Math.abs(wave) * 0.1, 0.14));

  limb(scene, shoulderL, elbowL, 0.082, 0.068, porcelain(), 'l-upper-arm');
  limb(scene, elbowL, wristL, 0.068, 0.058, porcelain(), 'l-forearm');
  limb(scene, shoulderR, elbowR, 0.082, 0.068, porcelain(), 'r-upper-arm');
  limb(scene, elbowR, wristR, 0.068, 0.058, porcelain(), 'r-forearm');

  for (const p of [shoulderL, elbowL, shoulderR, elbowR]) {
    add(scene, sphereGeometry(0.084, 10, 14), champagneGold(), p, Mat4.identity(), V(1, 1, 1), 'arm-joint');
  }
  add(scene, sphereGeometry(0.092, 10, 14), porcelain(), wristL, Mat4.identity(), V(1, 1, 1.15), 'l-hand');
  add(scene, sphereGeometry(0.092, 10, 14), porcelain(), wristR, Mat4.identity(), V(1, 1, 1.15), 'r-hand');

  // Sleek articulated legs & obsidian/gold hovering boots.
  for (const side of [-1, 1]) {
    const legLift = Math.sin(u * 2 + (side > 0 ? 0 : Math.PI)) * 0.022;
    const hip = toBody(V(side * 0.21, 0.62, 0));
    const knee = toBody(V(side * 0.23, 0.34 + legLift, 0.04));
    const ankle = toBody(V(side * 0.23, 0.11 + legLift, 0.02));
    limb(scene, hip, knee, 0.088, 0.072, porcelain(), 'thigh');
    limb(scene, knee, ankle, 0.072, 0.062, porcelain(), 'shin');
    add(scene, sphereGeometry(0.078, 10, 14), champagneGold(), knee, Mat4.identity(), V(1, 1, 1), 'knee');
    add(scene, sphereGeometry(0.145, 12, 16), obsidian(), toBody(V(side * 0.23, 0.04 + legLift, 0.08)), bodyRot, V(0.95, 0.56, 1.45), 'boot');
    add(scene, torusGeometry(0.11, 0.014, 24, 6), champagneGold(), toBody(V(side * 0.23, 0.09 + legLift, 0.04)), bodyRot, V(1, 1, 1.1), 'boot-trim');
  }

  // Sleek Saturn-tilted luminous amber energy halo encircling the droid.
  const haloRot = Mat4.rotY(u).mul(Mat4.rotX(0.32)).mul(Mat4.rotZ(-0.22));
  add(scene, torusGeometry(1.48, 0.015, 52, 8), warmAmberGlow(2.4), V(0, 1.15 + hover * 0.5, 0), haloRot, V(1, 1, 1), 'orbital-halo');

  // Three hero path-traced material spheres orbiting smoothly:
  // 1) Crystal refractive glass with dispersion, 2) 24K brushed gold, 3) glossy magenta ceramic.
  const props = [
    { r: 1.72, zScale: 0.72, speed: 1, phase0: 0.45, y: 1.12, amp: 0.18, size: 0.25, mat: crystalGlass() },
    { r: 1.88, zScale: 0.68, speed: 1, phase0: 2.55, y: 1.62, amp: 0.15, size: 0.21, mat: champagneGold() },
    { r: 1.62, zScale: 0.75, speed: -1, phase0: 4.55, y: 0.86, amp: 0.14, size: 0.17, mat: magentaCeramic() },
  ];
  props.forEach((o, i) => {
    const a = o.phase0 + u * o.speed;
    const p = V(Math.cos(a) * o.r, o.y + Math.sin(u * 2 + i * 2.1) * o.amp, Math.sin(a) * o.r * o.zScale);
    add(scene, sphereGeometry(o.size, 16, 22), o.mat, p, Mat4.rotY(a), V(1, 1, 1), `orbit-${i}`);
  });

  // Balanced high-contrast 3-point studio lighting (warm key, cool cyan rim, crisp overhead).
  scene.addLight(new Light({
    type: 'area', position: V(-3.8, 4.6, 4.2), target: V(0, 1.3, 0),
    color: [1.0, 0.84, 0.64], intensity: 310, radius: 1.6,
  }));
  scene.addLight(new Light({
    type: 'area', position: V(4.2, 3.0, 2.4), target: V(0, 1.3, 0),
    color: [0.32, 0.68, 1.0], intensity: 230, radius: 1.4,
  }));
  scene.addLight(new Light({
    type: 'area', position: V(0.0, 5.6, -1.6), target: V(0, 1.2, 0),
    color: [0.75, 0.86, 1.0], intensity: 165, radius: 1.8,
  }));

  return scene.seek(time);
}

export function applyFrame(scene, time) {
  return createScene({ time });
}
