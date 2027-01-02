import {
  Scene, Camera, Mesh, Material, Light,
  sphereGeometry, planeGeometry, capsuleGeometry, Geometry,
} from '../src/core/scene.js';
import { V, Mat4, clamp, TAU } from '../src/core/math.js';

/**
 * Stylized Floating Sanctuary Diorama.
 *
 * A charming stylized floating emerald-and-sandstone island hovering above a
 * sapphire mirror pool, crowned by a faceted translucent amber crystal spire,
 * sculpted bonsai trees, an orbiting warm lantern, and a brushed-gold halo.
 */

export const DURATION = 2.4;

function octahedronGeometry(radius = 0.3, height = 0.85) {
  const top = [0, height / 2, 0], bot = [0, -height / 2, 0];
  const ring = [[radius, 0, 0], [0, 0, radius], [-radius, 0, 0], [0, 0, -radius]];
  const pos = [], idx = [];
  const pushTri = (a, b, c) => {
    const base = pos.length / 3;
    pos.push(...a, ...b, ...c);
    idx.push(base, base + 1, base + 2);
  };
  for (let i = 0; i < 4; i++) {
    const a = ring[i], b = ring[(i + 1) % 4];
    pushTri(top, b, a);
    pushTri(bot, a, b);
  }
  return new Geometry(pos, idx);
}

function torusGeometry(major = 1, minor = 0.03, segments = 44, sides = 8) {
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

function cylinderGeometry(radius = 1, height = 0.2, segments = 36) {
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

  const camAngle = Math.sin(u) * 0.28 + 0.35;
  const scene = new Scene({
    camera: new Camera({
      position: V(Math.sin(camAngle) * 5.5, 2.3 + Math.cos(u) * 0.1, Math.cos(camAngle) * 5.5),
      target: V(0, 1.25, 0),
      fov: 34,
    }),
    background: [0.015, 0.032, 0.07],
    envIntensity: 0.38,
  });

  const waterPool = new Material({
    albedo: [0.02, 0.085, 0.17], metallic: 0.42, roughness: 0.06, coat: 1.0, coatRoughness: 0.02,
  });
  const sandstone = new Material({
    albedo: [0.8, 0.56, 0.36], metallic: 0.04, roughness: 0.58,
  });
  const emeraldGrass = new Material({
    albedo: [0.14, 0.62, 0.36], metallic: 0.04, roughness: 0.48,
  });
  const mintFoliage = new Material({
    albedo: [0.22, 0.8, 0.5], metallic: 0.04, roughness: 0.38, coat: 0.25,
  });
  const trunkWood = new Material({
    albedo: [0.38, 0.2, 0.12], metallic: 0.04, roughness: 0.62,
  });
  const amberCrystal = new Material({
    albedo: [1.0, 0.62, 0.16], metallic: 0.25, roughness: 0.08, coat: 1.0, emission: [0.55, 0.24, 0.03],
  });
  const lanternGlow = new Material({
    albedo: [1.0, 0.78, 0.38], emission: [4.2, 2.1, 0.55], roughness: 0.15,
  });
  const gold = new Material({
    albedo: [1.0, 0.8, 0.36], metallic: 1.0, roughness: 0.14,
  });
  const warmStone = new Material({
    albedo: [0.88, 0.84, 0.76], metallic: 0.05, roughness: 0.35,
  });

  add(scene, planeGeometry(36, 36), waterPool);
  add(scene, planeGeometry(28, 15), new Material({
    albedo: [0.018, 0.042, 0.095], roughness: 0.9,
    texture: (tu, tv, p) => {
      const r = clamp(1 - Math.hypot(p.x * 0.22, (p.y - 1.8) * 0.34), 0, 1);
      return { albedo: [0.018 + 0.03 * r * r, 0.04 + 0.065 * r * r, 0.09 + 0.12 * r * r] };
    },
  }), V(0, 4.5, -5.5), Mat4.rotX(Math.PI / 2));

  // Glowing cyan water ripple ring beneath the floating island.
  const ripple = 1.15 + Math.sin(u * 2) * 0.12;
  add(scene, torusGeometry(ripple, 0.016, 44, 6), new Material({
    albedo: [0.3, 0.88, 1.0], emission: [0.45, 1.7, 2.5], roughness: 0.2,
  }), V(0, 0.02, 0));

  const bob = Math.sin(u) * 0.1;
  const rot = Mat4.rotY(u * 0.5);
  const toIsland = p => rot.applyPoint(p).add(V(0, 0.92 + bob, 0));

  add(scene, sphereGeometry(0.96, 16, 20), sandstone, toIsland(V(0, -0.18, 0)), rot, V(1.12, 0.56, 1.12));
  add(scene, cylinderGeometry(1.12, 0.2, 36), sandstone, toIsland(V(0, 0.04, 0)), rot);
  add(scene, cylinderGeometry(1.16, 0.12, 36), emeraldGrass, toIsland(V(0, 0.18, 0)), rot);

  // Stepped stone sanctuary altar + faceted rotating amber crystal diamond!
  add(scene, cylinderGeometry(0.44, 0.1, 24), warmStone, toIsland(V(0, 0.28, 0)), rot);
  add(scene, octahedronGeometry(0.28, 0.86), amberCrystal, toIsland(V(0, 0.92 + Math.sin(u * 2) * 0.06, 0)), Mat4.rotY(-u));

  const trees = [
    { x: -0.66, z: 0.24, h: 0.42, r: 0.28 },
    { x: 0.6, z: -0.3, h: 0.36, r: 0.24 },
    { x: -0.25, z: -0.68, h: 0.32, r: 0.22 },
  ];
  for (const tr of trees) {
    const base = toIsland(V(tr.x, 0.24, tr.z));
    add(scene, capsuleGeometry(V(0, 0, 0), V(0, tr.h, 0), 0.05, 0.03, 8, 2), trunkWood, base, rot);
    add(scene, sphereGeometry(tr.r, 12, 16), mintFoliage, toIsland(V(tr.x, 0.24 + tr.h + tr.r * 0.55, tr.z)), rot, V(1.1, 0.85, 1.1));
    add(scene, sphereGeometry(tr.r * 0.72, 10, 14), emeraldGrass, toIsland(V(tr.x + 0.1, 0.24 + tr.h + tr.r * 0.9, tr.z - 0.05)), rot);
  }

  // Orbiting warm floating lantern + thicker gleaming gold celestial halo.
  const lanternPos = V(Math.cos(u + 1.2) * 1.48, 1.62 + Math.sin(u * 2) * 0.16, Math.sin(u + 1.2) * 1.48);
  add(scene, sphereGeometry(0.12, 12, 16), lanternGlow, lanternPos);
  add(scene, torusGeometry(1.62, 0.028, 48, 8), gold, V(0, 1.32 + bob * 0.5, 0), Mat4.rotY(-u).mul(Mat4.rotX(0.45)).mul(Mat4.rotZ(0.25)));

  scene.addLight(new Light({ type: 'point', position: lanternPos, color: [1.0, 0.72, 0.32], intensity: 110 }));
  scene.addLight(new Light({
    type: 'area', position: V(-3.8, 4.6, 4.2), target: V(0, 1.2, 0),
    color: [1.0, 0.86, 0.65], intensity: 350, radius: 1.8,
  }));
  scene.addLight(new Light({
    type: 'area', position: V(4.2, 3.2, -1.8), target: V(0, 1.2, 0),
    color: [0.42, 0.76, 1.0], intensity: 260, radius: 1.6,
  }));

  return scene.seek(time);
}

export function applyFrame(scene, time) {
  return createScene({ time });
}
