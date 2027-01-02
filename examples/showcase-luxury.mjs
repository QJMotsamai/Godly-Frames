import {
  Scene, Camera, Mesh, Material, Light,
  sphereGeometry, planeGeometry, boxGeometry, Geometry,
} from '../src/core/scene.js';
import { V, Mat4, clamp, TAU } from '../src/core/math.js';

/**
 * Photorealistic luxury product & optical dispersion study.
 *
 * Crystal glass with Cauchy dispersion, brushed 24K gold gimbal rings,
 * emerald & ruby refractive gems, and warm studio softboxes over a mirror-
 * gloss obsidian floor. Seamless 2.4-second loop.
 */

export const DURATION = 2.4;

function torusGeometry(major = 1, minor = 0.055, segments = 44, sides = 10) {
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

function cylinderGeometry(radius = 1, height = 0.14, segments = 40) {
  const positions = [], normals = [], uvs = [], indices = [];
  for (const y of [-height / 2, height / 2]) {
    for (let i = 0; i <= segments; i++) {
      const a = (i / segments) * TAU;
      positions.push(radius * Math.cos(a), y, radius * Math.sin(a));
      normals.push(Math.cos(a), 0, Math.sin(a));
      uvs.push(i / segments, y > 0 ? 1 : 0);
    }
  }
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
      normals.push(0, ny, 0); uvs.push(0.5 + 0.5 * Math.cos(a), 0.5 + 0.5 * Math.sin(a));
    }
    for (let i = 0; i < segments; i++) {
      if (ny > 0) indices.push(start, start + i + 1, start + i + 2);
      else indices.push(start, start + i + 2, start + i + 1);
    }
  }
  return new Geometry(positions, indices, uvs, normals);
}

function add(scene, geo, mat, pos = V(0, 0, 0), rot = Mat4.identity(), scale = V(1, 1, 1)) {
  const mesh = new Mesh(geo, mat);
  mesh.transform = Mat4.translation(pos.x, pos.y, pos.z).mul(rot).mul(Mat4.scale(scale.x, scale.y, scale.z));
  scene.add(mesh);
}

export function createScene({ time = 0 } = {}) {
  const phase = ((time % DURATION) + DURATION) % DURATION / DURATION;
  const u = phase * TAU;

  const camAngle = Math.sin(u) * 0.25 + 0.35;
  const scene = new Scene({
    camera: new Camera({
      position: V(Math.sin(camAngle) * 4.75, 1.82 + Math.sin(u) * 0.1, Math.cos(camAngle) * 4.75),
      target: V(0, 1.08, 0),
      fov: 32,
    }),
    background: [0.025, 0.028, 0.042],
    envIntensity: 0.52,
  });

  const obsidianFloor = new Material({
    albedo: [0.026, 0.03, 0.042], metallic: 0.5, roughness: 0.09, coat: 1.0, coatRoughness: 0.025,
  });
  const matteSlate = new Material({
    albedo: [0.04, 0.044, 0.058], metallic: 0.35, roughness: 0.2, coat: 0.8,
  });
  const gold24k = new Material({
    albedo: [1.0, 0.8, 0.36], metallic: 1.0, roughness: 0.14,
  });
  const roseGold = new Material({
    albedo: [0.98, 0.62, 0.5], metallic: 1.0, roughness: 0.14,
  });
  const crystal = new Material({
    albedo: [0.99, 0.995, 1.0], metallic: 0, roughness: 0.015,
    transmission: 0.97, ior: 1.54, dispersion: 0.06, coat: 1.0,
  });
  const emeraldGem = new Material({
    albedo: [0.18, 0.88, 0.56], metallic: 0.35, roughness: 0.08, coat: 1.0,
  });
  const rubyGem = new Material({
    albedo: [0.92, 0.16, 0.34], metallic: 0.35, roughness: 0.08, coat: 1.0,
  });
  const warmGlow = new Material({
    albedo: [1.0, 0.78, 0.38], emission: [3.4, 1.85, 0.5], roughness: 0.2,
  });

  add(scene, planeGeometry(30, 30), obsidianFloor);
  add(scene, planeGeometry(24, 12), new Material({
    albedo: [0.03, 0.034, 0.05], roughness: 0.88,
    texture: (tu, tv, p) => {
      const r = clamp(1 - Math.hypot(p.x * 0.25, (p.y - 1.6) * 0.35), 0, 1);
      return { albedo: [0.025 + 0.05 * r * r, 0.028 + 0.045 * r * r, 0.04 + 0.055 * r * r] };
    },
  }), V(0, 4, -5), Mat4.rotX(Math.PI / 2));

  // Luminous overhead studio softbox reflector (makes gold & crystal gleam like a watch ad!).
  add(scene, planeGeometry(5.5, 2.2), new Material({
    albedo: [1, 0.96, 0.9], emission: [1.8, 1.65, 1.4], roughness: 0.5,
  }), V(-0.6, 4.4, 0.5), Mat4.rotX(Math.PI));

  // Stepped circular obsidian plinth with warm champagne underglow.
  add(scene, cylinderGeometry(1.38, 0.12, 44), matteSlate, V(0, 0.06, 0));
  add(scene, cylinderGeometry(0.98, 0.12, 44), obsidianFloor, V(0, 0.18, 0));
  add(scene, torusGeometry(1.38, 0.016, 44, 8), warmGlow, V(0, 0.125, 0));
  add(scene, torusGeometry(0.98, 0.022, 44, 8), gold24k, V(0, 0.242, 0));

  // Centerpiece: levitating crystal glass sphere + radiant golden core + thick 24K & rose-gold gimbal rings.
  const bob = Math.sin(u) * 0.065;
  const center = V(0, 1.14 + bob, 0);
  add(scene, sphereGeometry(0.54, 20, 26), crystal, center);
  add(scene, sphereGeometry(0.19, 14, 18), warmGlow, center);
  add(scene, torusGeometry(0.82, 0.048, 48, 10), gold24k, center, Mat4.rotY(u).mul(Mat4.rotX(0.48)));
  add(scene, torusGeometry(1.02, 0.036, 48, 10), roseGold, center, Mat4.rotY(-u).mul(Mat4.rotZ(0.68)).mul(Mat4.rotX(-0.32)));

  // Orbiting emerald & ruby glossy gems.
  const gemA = V(Math.cos(u + 0.5) * 1.48, 1.02 + Math.sin(u * 2) * 0.16, Math.sin(u + 0.5) * 1.48);
  const gemB = V(Math.cos(u + Math.PI + 0.5) * 1.48, 1.32 - Math.sin(u * 2) * 0.16, Math.sin(u + Math.PI + 0.5) * 1.48);
  add(scene, sphereGeometry(0.24, 16, 22), emeraldGem, gemA);
  add(scene, sphereGeometry(0.22, 16, 22), rubyGem, gemB);

  // Subtle gold-capped monolith pillars in background.
  for (let i = 0; i < 3; i++) {
    const a = u * 0.5 + (i * TAU) / 3 + 0.4;
    const p = V(Math.cos(a) * 1.9, 0.36, Math.sin(a) * 1.9);
    add(scene, boxGeometry(0.22, 0.72, 0.22), matteSlate, p, Mat4.rotY(-a));
    add(scene, boxGeometry(0.24, 0.045, 0.24), gold24k, V(p.x, 0.73, p.z), Mat4.rotY(-a));
  }

  scene.addLight(new Light({
    type: 'area', position: V(-3.6, 4.2, 3.8), target: center,
    color: [1.0, 0.86, 0.62], intensity: 420, radius: 1.8,
  }));
  scene.addLight(new Light({
    type: 'area', position: V(3.8, 3.0, 2.2), target: center,
    color: [0.48, 0.78, 1.0], intensity: 310, radius: 1.6,
  }));
  scene.addLight(new Light({
    type: 'area', position: V(0.0, 5.0, -2.0), target: center,
    color: [1.0, 0.94, 0.85], intensity: 220, radius: 2.0,
  }));

  return scene.seek(time);
}

export function applyFrame(scene, time) {
  return createScene({ time });
}
