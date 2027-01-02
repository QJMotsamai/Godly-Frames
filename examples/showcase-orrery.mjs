import {
  Scene, Camera, Mesh, Material, Light,
  sphereGeometry, planeGeometry, Geometry,
} from '../src/core/scene.js';
import { V, Mat4, clamp, TAU } from '../src/core/math.js';

/**
 * Stylized 3D Celestial Brass Orrery.
 *
 * A luminous molten-gold sun illuminates counter-rotating brushed-brass gimbal
 * rings, a sapphire ringed planet with an orbiting chrome moon, a terracotta
 * world, and an amethyst outer planet over a glossy midnight studio floor.
 */

export const DURATION = 2.4;

function torusGeometry(major = 1, minor = 0.032, segments = 44, sides = 8) {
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

  const camAngle = Math.sin(u) * 0.24 + 0.18;
  const scene = new Scene({
    camera: new Camera({
      position: V(Math.sin(camAngle) * 5.4, 2.35 + Math.cos(u) * 0.14, Math.cos(camAngle) * 5.4),
      target: V(0, 1.32, 0),
      fov: 34,
    }),
    background: [0.012, 0.02, 0.048],
    envIntensity: 0.42,
  });

  const midnightFloor = new Material({
    albedo: [0.018, 0.028, 0.056], metallic: 0.48, roughness: 0.1, coat: 0.92, coatRoughness: 0.035,
  });
  const brass = new Material({
    albedo: [0.98, 0.78, 0.36], metallic: 1.0, roughness: 0.16,
  });
  const chrome = new Material({
    albedo: [0.9, 0.93, 0.98], metallic: 1.0, roughness: 0.1,
  });
  const sunMat = new Material({
    albedo: [1.0, 0.85, 0.4], emission: [5.5, 2.7, 0.55], roughness: 0.2,
  });
  const oceanPlanet = new Material({
    albedo: [0.14, 0.54, 0.95], metallic: 0.2, roughness: 0.16, coat: 0.9,
  });
  const terracotta = new Material({
    albedo: [0.94, 0.36, 0.2], metallic: 0.12, roughness: 0.28, coat: 0.45,
  });
  const amethyst = new Material({
    albedo: [0.7, 0.3, 0.96], metallic: 0.32, roughness: 0.12, coat: 0.9,
  });
  const iceRing = new Material({
    albedo: [0.85, 0.94, 1.0], metallic: 0.35, roughness: 0.14, emission: [0.18, 0.36, 0.55],
  });

  add(scene, planeGeometry(34, 34), midnightFloor);
  add(scene, planeGeometry(26, 14), new Material({
    albedo: [0.014, 0.024, 0.058], roughness: 0.9,
    texture: (tu, tv, p) => {
      const r = clamp(1 - Math.hypot(p.x * 0.22, (p.y - 1.8) * 0.32), 0, 1);
      return { albedo: [0.014 + 0.03 * r * r, 0.024 + 0.045 * r * r, 0.055 + 0.095 * r * r] };
    },
  }), V(0, 4.5, -5.5), Mat4.rotX(Math.PI / 2));

  const center = V(0, 1.38, 0);

  // Radiant golden sun core + gleaming thick brass gimbal rings.
  add(scene, sphereGeometry(0.42, 18, 24), sunMat, center);
  add(scene, torusGeometry(0.7, 0.034, 44, 8), brass, center, Mat4.rotY(u).mul(Mat4.rotX(0.68)));
  add(scene, torusGeometry(1.18, 0.026, 48, 8), brass, center, Mat4.rotX(0.16).mul(Mat4.rotZ(0.12)));
  add(scene, torusGeometry(1.78, 0.028, 52, 8), brass, center, Mat4.rotX(-0.14).mul(Mat4.rotZ(-0.16)));
  add(scene, torusGeometry(2.15, 0.022, 52, 8), chrome, center, Mat4.rotY(-u * 0.5).mul(Mat4.rotX(0.52)));

  // Floor brass compass ring directly under the orrery.
  add(scene, torusGeometry(1.52, 0.026, 48, 8), brass, V(0, 0.03, 0));
  add(scene, torusGeometry(0.86, 0.02, 40, 8), chrome, V(0, 0.03, 0));

  // Spread the 3 planets around the sun for a balanced composition at every frame!
  const p1A = u * 2 + 0.25;
  const p1 = V(Math.cos(p1A) * 1.18, center.y + Math.sin(p1A) * 0.16, Math.sin(p1A) * 1.18);
  add(scene, sphereGeometry(0.18, 14, 18), terracotta, p1);

  const p2A = u + 2.45;
  const p2 = V(Math.cos(p2A) * 1.78, center.y - Math.sin(p2A) * 0.22, Math.sin(p2A) * 1.78);
  add(scene, sphereGeometry(0.26, 16, 22), oceanPlanet, p2);
  add(scene, torusGeometry(0.45, 0.028, 32, 8), iceRing, p2, Mat4.rotZ(0.42).mul(Mat4.rotX(0.35)), V(1, 0.45, 1));
  const moonA = u * 3;
  const moonPos = p2.add(V(Math.cos(moonA) * 0.56, Math.sin(moonA) * 0.12, Math.sin(moonA) * 0.56));
  add(scene, sphereGeometry(0.085, 10, 14), chrome, moonPos);

  const p3A = -u + 5.2;
  const p3 = V(Math.cos(p3A) * 2.15, center.y + Math.sin(p3A) * 0.42, Math.sin(p3A) * 1.55);
  add(scene, sphereGeometry(0.21, 14, 18), amethyst, p3);

  scene.addLight(new Light({ type: 'point', position: center, color: [1.0, 0.76, 0.34], intensity: 240 }));
  scene.addLight(new Light({
    type: 'area', position: V(-3.8, 4.6, 4.0), target: center,
    color: [0.48, 0.76, 1.0], intensity: 280, radius: 1.9,
  }));
  scene.addLight(new Light({
    type: 'area', position: V(4.2, 3.6, 2.8), target: center,
    color: [1.0, 0.88, 0.68], intensity: 260, radius: 1.6,
  }));

  return scene.seek(time);
}

export function applyFrame(scene, time) {
  return createScene({ time });
}
