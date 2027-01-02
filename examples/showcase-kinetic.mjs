import {
  Scene, Camera, Mesh, Material, Light,
  sphereGeometry, planeGeometry, boxGeometry, capsuleGeometry,
} from '../src/core/scene.js';
import { V, Mat4, TAU } from '../src/core/math.js';

/**
 * Photorealistic Kinetic Chrome & Crystal Wave Sculpture.
 *
 * Seven suspended chrome, 24K gold, copper, and crystal glass pendulums swing
 * in a synchronized traveling phase wave beneath an obsidian gallery arch,
 * casting sweeping reflections across a polished dark stone floor.
 */

export const DURATION = 2.4;

function add(scene, geo, mat, pos = V(0, 0, 0), rot = Mat4.identity(), scale = V(1, 1, 1)) {
  const mesh = new Mesh(geo, mat);
  mesh.transform = Mat4.translation(pos.x, pos.y, pos.z).mul(rot).mul(Mat4.scale(scale.x, scale.y, scale.z));
  scene.add(mesh);
}

function rod(scene, a, b, r, mat) {
  const dir = b.sub(a), len = Math.max(1e-4, dir.len());
  const geo = capsuleGeometry(V(0, -len / 2, 0), V(0, len / 2, 0), r, r, 8, 2);
  const y = dir.norm();
  const ref = Math.abs(y.y) < 0.9 ? V(0, 1, 0) : V(1, 0, 0);
  const x = ref.cross(y).norm(), z = x.cross(y).norm();
  const mid = a.add(b).scale(0.5);
  const mesh = new Mesh(geo, mat);
  mesh.transform = new Mat4([x.x, x.y, x.z, 0, y.x, y.y, y.z, 0, z.x, z.y, z.z, 0, mid.x, mid.y, mid.z, 1]);
  scene.add(mesh);
}

export function createScene({ time = 0 } = {}) {
  const phase = ((time % DURATION) + DURATION) % DURATION / DURATION;
  const u = phase * TAU;

  const camAngle = Math.sin(u) * 0.2 + 0.32;
  const scene = new Scene({
    camera: new Camera({
      position: V(Math.sin(camAngle) * 5.6, 1.82 + Math.cos(u) * 0.08, Math.cos(camAngle) * 5.6),
      target: V(0, 1.15, 0),
      fov: 35,
    }),
    background: [0.018, 0.022, 0.032],
    envIntensity: 0.4,
  });

  const marbleFloor = new Material({
    albedo: [0.028, 0.032, 0.044], metallic: 0.48, roughness: 0.08, coat: 0.95, coatRoughness: 0.03,
  });
  const obsidian = new Material({
    albedo: [0.024, 0.028, 0.038], metallic: 0.45, roughness: 0.16, coat: 0.85,
  });
  const chrome = new Material({
    albedo: [0.94, 0.96, 0.99], metallic: 1.0, roughness: 0.06,
  });
  const gold = new Material({
    albedo: [1.0, 0.8, 0.36], metallic: 1.0, roughness: 0.09,
  });
  const copper = new Material({
    albedo: [0.98, 0.48, 0.3], metallic: 1.0, roughness: 0.1,
  });
  const crystal = new Material({
    albedo: [0.98, 0.99, 1.0], metallic: 0, roughness: 0.015,
    transmission: 0.96, ior: 1.52, dispersion: 0.045,
  });
  const amberStrip = new Material({
    albedo: [1.0, 0.76, 0.38], emission: [3.2, 1.65, 0.42], roughness: 0.2,
  });

  add(scene, planeGeometry(34, 34), marbleFloor);
  add(scene, planeGeometry(26, 14), new Material({
    albedo: [0.022, 0.026, 0.038], roughness: 0.88,
  }), V(0, 4.5, -4.8), Mat4.rotX(Math.PI / 2));

  // Clean obsidian architectural frame with recessed warm gallery light bar (no coplanar overlap!).
  add(scene, boxGeometry(4.3, 0.12, 1.4), obsidian, V(0, 0.06, 0));
  add(scene, boxGeometry(0.14, 2.58, 0.18), obsidian, V(-2.05, 1.35, 0));
  add(scene, boxGeometry(0.14, 2.58, 0.18), obsidian, V(2.05, 1.35, 0));
  add(scene, boxGeometry(4.3, 0.14, 0.22), obsidian, V(0, 2.66, 0));
  add(scene, boxGeometry(3.82, 0.04, 0.06), amberStrip, V(0, 2.555, 0));

  const mats = [chrome, copper, gold, crystal, gold, copper, chrome];
  const count = 7;
  const rodLen = 1.58;
  for (let i = 0; i < count; i++) {
    const x = (i - (count - 1) / 2) * 0.54;
    const swing = Math.sin(u + i * 0.72) * 0.56;
    const pivot = V(x, 2.52, 0);
    const bob = V(x, 2.52 - Math.cos(swing) * rodLen, Math.sin(swing) * rodLen);
    rod(scene, pivot, bob, 0.018, chrome);
    add(scene, sphereGeometry(0.225, 16, 22), mats[i], bob);
  }

  scene.addLight(new Light({
    type: 'area', position: V(-3.8, 4.2, 4.2), target: V(0, 1.1, 0),
    color: [1.0, 0.86, 0.65], intensity: 390, radius: 1.8,
  }));
  scene.addLight(new Light({
    type: 'area', position: V(4.2, 3.0, 2.8), target: V(0, 1.1, 0),
    color: [0.42, 0.78, 1.0], intensity: 320, radius: 1.6,
  }));
  scene.addLight(new Light({
    type: 'area', position: V(0, 4.6, -2.5), target: V(0, 1.0, 0),
    color: [1.0, 0.82, 0.62], intensity: 190, radius: 1.6,
  }));

  return scene.seek(time);
}

export function applyFrame(scene, time) {
  return createScene({ time });
}
