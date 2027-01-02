import {
  Scene, Camera, Mesh, Material, Light,
  sphereGeometry, planeGeometry, boxGeometry, Geometry,
} from '../src/core/scene.js';
import { V, Mat4, TAU } from '../src/core/math.js';

/**
 * Architectural Neon Portal & Levitating Studio Monolith.
 *
 * Receding obsidian portal arches with warm amber & electric cyan emissive
 * trims reflect to infinity across a mirror-wet floor, framing a rotating
 * brushed-gold & glowing-crystal geometric centerpiece.
 */

export const DURATION = 2.4;

function torusGeometry(major = 1, minor = 0.038, segments = 44, sides = 8) {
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

function add(scene, geo, mat, pos = V(0, 0, 0), rot = Mat4.identity(), scale = V(1, 1, 1)) {
  const mesh = new Mesh(geo, mat);
  mesh.transform = Mat4.translation(pos.x, pos.y, pos.z).mul(rot).mul(Mat4.scale(scale.x, scale.y, scale.z));
  scene.add(mesh);
}

export function createScene({ time = 0 } = {}) {
  const phase = ((time % DURATION) + DURATION) % DURATION / DURATION;
  const u = phase * TAU;

  const camX = Math.sin(u) * 0.48;
  const camZ = 5.3 + Math.cos(u) * 0.32;
  const scene = new Scene({
    camera: new Camera({
      position: V(camX, 1.48 + Math.sin(u) * 0.08, camZ),
      target: V(0, 1.35, -0.5),
      fov: 38,
    }),
    background: [0.01, 0.014, 0.028],
    envIntensity: 0.32,
  });

  const wetFloor = new Material({
    albedo: [0.016, 0.022, 0.036], metallic: 0.65, roughness: 0.045, coat: 1.0, coatRoughness: 0.015,
  });
  const archObsidian = new Material({
    albedo: [0.024, 0.03, 0.044], metallic: 0.42, roughness: 0.18,
  });
  const satinWhite = new Material({
    albedo: [0.88, 0.91, 0.96], metallic: 0.15, roughness: 0.14, coat: 0.95,
  });
  const gold = new Material({
    albedo: [1.0, 0.8, 0.34], metallic: 1.0, roughness: 0.1,
  });
  const cyanNeon = new Material({
    albedo: [0.1, 0.9, 1.0], emission: [0.45, 3.6, 5.0], roughness: 0.15,
  });
  const amberNeon = new Material({
    albedo: [1.0, 0.65, 0.2], emission: [4.6, 1.9, 0.38], roughness: 0.15,
  });
  const rubyOrb = new Material({
    albedo: [0.95, 0.18, 0.38], metallic: 0.25, roughness: 0.1, emission: [0.45, 0.05, 0.14], coat: 1.0,
  });

  add(scene, planeGeometry(40, 40), wetFloor);
  add(scene, planeGeometry(26, 14), new Material({
    albedo: [0.012, 0.018, 0.036], roughness: 0.95,
  }), V(0, 5, -9), Mat4.rotX(Math.PI / 2));

  // Four receding architectural portal arches with alternating cyan & amber neon trims.
  const zPositions = [1.2, -1.0, -3.2, -5.4];
  zPositions.forEach((z, idx) => {
    const neon = idx % 2 === 0 ? cyanNeon : amberNeon;
    const w = 2.65, h = 2.95;
    add(scene, boxGeometry(0.24, h, 0.28), archObsidian, V(-w / 2, h / 2, z));
    add(scene, boxGeometry(0.24, h, 0.28), archObsidian, V(w / 2, h / 2, z));
    add(scene, boxGeometry(w + 0.24, 0.24, 0.28), archObsidian, V(0, h, z));
    add(scene, boxGeometry(0.04, h - 0.18, 0.04), neon, V(-w / 2 + 0.13, h / 2, z + 0.145));
    add(scene, boxGeometry(0.04, h - 0.18, 0.04), neon, V(w / 2 - 0.13, h / 2, z + 0.145));
    add(scene, boxGeometry(w - 0.22, 0.04, 0.04), neon, V(0, h - 0.13, z + 0.145));
  });

  // Levitating rotating centerpiece: glossy ceramic-white & gold cube + glowing cyan core + gold gimbal ring!
  const center = V(0, 1.38 + Math.sin(u) * 0.12, -0.2);
  const cubeRot = Mat4.rotY(u).mul(Mat4.rotX(0.62)).mul(Mat4.rotZ(0.45));
  add(scene, boxGeometry(0.64, 0.64, 0.64), satinWhite, center, cubeRot);
  add(scene, boxGeometry(0.7, 0.12, 0.7), gold, center, cubeRot);
  add(scene, torusGeometry(0.96, 0.038, 48, 8), gold, center, Mat4.rotY(-u).mul(Mat4.rotX(0.72)));
  add(scene, sphereGeometry(0.21, 16, 20), rubyOrb, center.add(V(Math.cos(u) * 1.12, Math.sin(u) * 0.24, Math.sin(u) * 0.55)));

  // Floor runway accent rails
  add(scene, boxGeometry(0.035, 0.015, 10), cyanNeon, V(-1.18, 0.01, -2.0));
  add(scene, boxGeometry(0.035, 0.015, 10), amberNeon, V(1.18, 0.01, -2.0));

  scene.addLight(new Light({
    type: 'area', position: V(-2.2, 3.2, 3.6), target: center,
    color: [0.35, 0.82, 1.0], intensity: 310, radius: 1.5,
  }));
  scene.addLight(new Light({
    type: 'area', position: V(2.4, 3.0, 3.0), target: center,
    color: [1.0, 0.72, 0.38], intensity: 320, radius: 1.5,
  }));
  scene.addLight(new Light({
    type: 'point', position: V(0, 1.4, -4.5), color: [0.4, 0.75, 1.0], intensity: 160,
  }));

  return scene.seek(time);
}

export function applyFrame(scene, time) {
  return createScene({ time });
}
