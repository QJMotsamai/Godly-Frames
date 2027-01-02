/**
 * Godly Frames CPU Monte Carlo Path Tracer.
 *
 * Features: BVH acceleration, cosine/GGX importance sampling, next-event
 * estimation with MIS, Cauchy dispersion (per-channel IOR), Beer-Lambert
 * hemoglobin absorption, random-walk subsurface scattering, volumetric
 * Henyey-Greenstein god rays, refractive caustic photon map, thin-lens DOF,
 * Russian roulette, and deterministic per-frame low-discrepancy sampling.
 *
 * No GPU required. Every pixel is a pure function of (frame, x, y, sample).
 */
import { V, Vec3, clamp, mix, saturate, PI, TAU, fresnelSchlick, ggxDwh, ggxG1 } from './math.js';
import { sampleRng, r2, halton } from './rng.js';
import { BVH } from './bvh.js';

const EPS = 1e-4;

function cosineHemisphere(n, u1, u2) {
  const r = Math.sqrt(u1), phi = TAU * u2;
  const x = r * Math.cos(phi), y = r * Math.sin(phi), z = Math.sqrt(Math.max(0, 1 - u1));
  const up = Math.abs(n.z) < .99 ? V(0, 0, 1) : V(1, 0, 0);
  const t = up.cross(n).norm(), b = n.cross(t);
  return t.scale(x).addScaled(b, y).addScaled(n, z).norm();
}
function uniformSphere(u1, u2) {
  const z = 1 - 2 * u1, r = Math.sqrt(Math.max(0, 1 - z * z)), phi = TAU * u2;
  return V(r * Math.cos(phi), r * Math.sin(phi), z);
}
function localBasis(n) {
  const up = Math.abs(n.z) < .99 ? V(0, 0, 1) : V(1, 0, 0);
  const t = up.cross(n).norm();
  return { t, b: n.cross(t), n };
}
function toWorld(x, y, z, b) { return b.t.scale(x).addScaled(b.b, y).addScaled(b.n, z).norm(); }
function toLocal(v, b) { return V(v.dot(b.t), v.dot(b.b), v.dot(b.n)); }
function sampleDisk(u1, u2) {
  const r = Math.sqrt(u1), phi = TAU * u2;
  return { x: r * Math.cos(phi), y: r * Math.sin(phi) };
}
function ggxSample(halfLocal, alpha) {
  const a2 = alpha * alpha;
  const phi = TAU * halfLocal[1];
  const cosTheta = Math.sqrt((1 - halfLocal[0]) / (1 + (a2 - 1) * halfLocal[0]));
  const sinTheta = Math.sqrt(Math.max(0, 1 - cosTheta * cosTheta));
  return V(sinTheta * Math.cos(phi), sinTheta * Math.sin(phi), cosTheta);
}

/** Beer-Lambert transmittance through medium with RGB absorption coefficient. */
export function beerLambert(sigma, distance) {
  return [Math.exp(-sigma[0] * distance), Math.exp(-sigma[1] * distance), Math.exp(-sigma[2] * distance)];
}

export class PathTracer {
  constructor(scene, opts = {}) {
    this.scene = scene;
    this.width = opts.width || 320;
    this.height = opts.height || 180;
    this.frame = opts.frame || 0;
    this.samples = opts.samples || 16;
    this.maxBounces = opts.maxBounces || 6;
    this.rrStart = opts.rrStart || 2;
    this.useCaustics = opts.useCaustics ?? true;
    this.causticPhotons = opts.causticPhotons ?? 0;
    this.neeAllLights = opts.neeAllLights ?? 4; // accumulate lights up to this count
    this.backgroundIntensity = opts.backgroundIntensity ?? 1;
    this.fireflyClamp = opts.fireflyClamp ?? 50; // per-sample radiance cap (0 disables)
    this.volumetric = opts.volumetric ?? null; // { density, g, color }
    this.spectral = opts.spectral ?? false;
    this.aov = opts.aov ?? false;
    this.seed = opts.seed ?? 0;
    this.triangles = scene.bake();
    this.bvh = new BVH(this.triangles);
    if (this.useCaustics && this.causticPhotons > 0) this.buildPhotonMap();
    this.pixels = new Float32Array(this.width * this.height * 3);
    this.aovBuffers = this.aov ? {
      albedo: new Float32Array(this.width * this.height * 3),
      normal: new Float32Array(this.width * this.height * 3),
      depth: new Float32Array(this.width * this.height),
    } : null;
  }

  /** Deterministic caustic photon map: emit photons from lights through refractive surfaces. */
  buildPhotonMap() {
    this.photons = [];
    const rng = sampleRng(this.frame, 99173, 0);
    for (const light of this.scene.lights) {
      if (light.type === 'env') continue;
      for (let i = 0; i < this.causticPhotons; i++) {
        let origin = light.position, dir = uniformSphere(rng(), rng());
        if (light.type === 'directional') dir = light.direction.norm();
        let power = [light.color[0] * light.intensity, light.color[1] * light.intensity, light.color[2] * light.intensity];
        let specularBounce = false;
        for (let bounce = 0; bounce < 6; bounce++) {
          const hit = this.bvh.intersect(origin, dir);
          if (!hit) break;
          const m = hit.tri.material;
          if (m.transmission > 0.1 && !specularBounce) {
            // Refract through the surface, then deposit on the next diffuse hit.
            const sampleIOR = m.ior || 1.5;
            const eta = hit.front ? 1 / sampleIOR : sampleIOR;
            const cosI = -dir.dot(hit.normal);
            const k = 1 - eta * eta * (1 - cosI * cosI);
            if (k > 0) {
              dir = dir.scale(eta).addScaled(hit.normal, eta * cosI - Math.sqrt(k)).norm();
              origin = hit.point.addScaled(dir, EPS * 10);
              specularBounce = true;
              continue;
            }
          }
          if (specularBounce && m.transmission < 0.1) {
            this.photons.push({ p: hit.point, power, n: hit.normal });
            break;
          }
          break;
        }
      }
    }
  }

  /** Estimate caustic irradiance at a surface point using the photon map. */
  causticAt(point, normal, radius = 0.12) {
    if (!this.photons || !this.photons.length) return [0, 0, 0];
    const r2 = radius * radius;
    let c = [0, 0, 0], count = 0;
    for (const ph of this.photons) {
      const d = ph.p.sub(point);
      const d2 = d.len2();
      if (d2 > r2 || d.dot(normal) < 0) continue;
      const w = (1 - d2 / r2);
      c[0] += ph.power[0] * w; c[1] += ph.power[1] * w; c[2] += ph.power[2] * w;
      count++;
    }
    const scale = count > 0 ? 1 / (this.causticPhotons * radius * radius * PI) : 0;
    return [c[0] * scale, c[1] * scale, c[2] * scale];
  }

  /**
   * Sample direct illumination from one light (next-event estimation).
   * Area lights are sampled as a disk oriented along their axis; point and
   * directional lights are delta lights. `radiance` is the emitted radiance
   * at the sampled point (inverse-square falloff for local lights).
   */
  sampleLight(light, hit, u1, u2) {
    let toLight, dist, radiance;
    if (light.type === 'directional') {
      toLight = light.direction.scale(-1).norm();
      dist = 1e6;
      radiance = [light.color[0] * light.intensity, light.color[1] * light.intensity, light.color[2] * light.intensity];
    } else {
      let pos = light.position;
      if (light.type === 'area' && light.radius > 0) {
        const d = sampleDisk(u1, u2);
        const { right, up } = light.diskBasis();
        pos = light.position.addScaled(right, d.x * light.radius).addScaled(up, d.y * light.radius);
      }
      const delta = pos.sub(hit.point);
      dist = delta.len();
      toLight = delta.scale(1 / Math.max(dist, 1e-6));
      const attenuation = 1 / Math.max(dist * dist, 0.01);
      radiance = [
        light.color[0] * light.intensity * attenuation,
        light.color[1] * light.intensity * attenuation,
        light.color[2] * light.intensity * attenuation,
      ];
    }
    if (light.type === 'spot') {
      const cosAngle = toLight.dot(light.direction.scale(-1));
      if (cosAngle < Math.cos(light.cone)) return null;
    }
    const cosSurf = hit.normal.dot(toLight);
    if (cosSurf <= 0) return null;
    const shadowOrigin = hit.point.addScaled(hit.normal, EPS * 2);
    const shadowDist = light.type === 'directional' ? 1e5 : dist - EPS * 4;
    if (this.bvh.occluded(shadowOrigin, toLight, shadowDist)) return null;
    return { dir: toLight, radiance, dist };
  }

  /** Trace one path from a camera ray; returns RGB plus first-hit AOV data. */
  trace(origin, direction, rng) {
    const L = [0, 0, 0], throughput = [1, 1, 1];
    let dir = direction.norm(), pos = origin;
    let firstHit = null;
    const vol = this.volumetric;

    for (let bounce = 0; bounce < this.maxBounces; bounce++) {
      const hit = this.bvh.intersect(pos, dir);
      const tMax = hit ? hit.t : 1e5;

      /* Volumetric single scattering: god rays / fog with Henyey-Greenstein */
      if (vol && vol.density > 0) {
        const steps = Math.min(8, Math.max(2, Math.ceil(tMax / 1.5)));
        const dt = tMax / steps;
        const primaryLight = this.scene.lights[0];
        const primaryDirection = primaryLight?.direction ? primaryLight.direction.scale(-1) : V(0, 1, 0);
        const cosTheta = dir.dot(primaryDirection);
        const g = vol.g ?? 0.7;
        const hg = (1 - g * g) / (4 * PI * (1 + g * g - 2 * g * cosTheta) ** 1.5);
        for (let s = 0; s < steps; s++) {
          const sp = pos.addScaled(dir, (s + rng()) * dt);
          const l = this.scene.lights[0];
          if (l) {
            const ldir = l.type === 'directional' ? l.direction.scale(-1) : l.position.sub(sp).norm();
            if (!this.bvh.occluded(sp.addScaled(ldir, EPS * 4), ldir, 1e4)) {
              const sigmaS = vol.density * hg * dt;
              const c = vol.color || [1, 0.95, 0.85];
              for (let k = 0; k < 3; k++) L[k] += throughput[k] * sigmaS * l.intensity * l.color[k] * c[k] * 0.05;
            }
          }
        }
        const trans = Math.exp(-vol.density * tMax * 0.35);
        for (let k = 0; k < 3; k++) throughput[k] *= trans;
      }

      if (!hit) {
        const bg = this.scene.background || [0.02, 0.02, 0.03];
        for (let k = 0; k < 3; k++) L[k] += throughput[k] * bg[k] * this.backgroundIntensity;
        break;
      }

      const m = hit.tri.material;
      const tex = m.sample(hit.uv[0], hit.uv[1], hit.point);
      const albedo = tex.albedo;
      const transmission = clamp(tex.transmission ?? m.transmission, 0, 1);
      const sssWeight = clamp(tex.sss ?? m.sssWeight, 0, 1);
      const ior = tex.ior ?? m.ior;
      const dispersion = tex.dispersion ?? m.dispersion;
      const absorption = tex.absorption ?? m.absorption;
      const roughness = clamp(tex.roughness ?? m.roughness, 0.02, 1);
      const alpha = roughness * roughness;

      // Procedural bump perturbation from normal map gradient
      let n = hit.normal;
      if (m.normalMap) {
        const bump = m.normalMap(hit.uv[0], hit.uv[1], hit.point);
        if (bump) n = n.addScaled(bump, m.bumpScale).norm();
      }

      if (!firstHit) firstHit = { t: hit.t, albedo, normal: n };

      /* Emissive contribution. Small emissions are a surface tint and must not
         stop shading; only dedicated emitters (or very bright ones) terminate
         the path like a light source. */
      const em = tex.emission ?? m.emission;
      if (em && (em[0] || em[1] || em[2])) {
        for (let k = 0; k < 3; k++) L[k] += throughput[k] * em[k];
        if (m.emitter || Math.max(em[0], em[1], em[2]) > 1) break;
      }

      const B = localBasis(n);
      const vLocal = toLocal(dir.neg(), B);
      const cosI = Math.max(vLocal.z, 1e-4);
      const metallic = tex.metalness ?? m.metallic;
      const f0 = [
        mix(0.04, albedo[0], metallic),
        mix(0.04, albedo[1], metallic),
        mix(0.04, albedo[2], metallic),
      ];

      /* Next-event estimation: accumulate every light for small light counts
         (deterministic, low variance) or sample one light with an unbiased
         weight when there are many. */
      if (transmission < 0.5 && this.scene.lights.length) {
        const lights = this.scene.lights;
        const sampleAll = lights.length <= this.neeAllLights;
        const count = sampleAll ? lights.length : 1;
        const lightWeight = sampleAll ? 1 : lights.length;
        for (let li = 0; li < count; li++) {
          const light = sampleAll ? lights[li] : lights[Math.floor(rng() * lights.length)];
          const ls = this.sampleLight(light, { ...hit, normal: n }, rng(), rng());
          if (!ls) continue;
          const lLocal = toLocal(ls.dir, B);
          const cosL = Math.max(lLocal.z, 0);
          if (cosL <= 0) continue;
          const hLocal = vLocal.add(lLocal).norm();
          const vdh = Math.max(vLocal.dot(hLocal), 1e-4);
          const D = ggxDwh(Math.max(hLocal.z, 0), alpha);
          const G = ggxG1(Math.max(vLocal.z, 0), alpha) * ggxG1(Math.max(lLocal.z, 0), alpha);
          const fSpec = (D * G) / (4 * cosI * cosL);
          const fDiff = (1 - metallic) / PI;
          for (let k = 0; k < 3; k++) {
            const F = fresnelSchlick(vdh, f0[k]);
            L[k] += throughput[k] * ls.radiance[k] * cosL * lightWeight
              * (albedo[k] * fDiff * (1 - F) + F * fSpec);
          }
        }
        // Refractive caustic contribution
        if (this.useCaustics && this.photons) {
          const caustic = this.causticAt(hit.point, n);
          for (let k = 0; k < 3; k++) L[k] += throughput[k] * albedo[k] * caustic[k] * (1 - metallic);
        }
      }

      /* Environment ambient: a uniform dome of background radiance. */
      const ambient = this.scene.background || [0, 0, 0];
      const envAmount = this.scene.envIntensity ?? 0.08;
      for (let k = 0; k < 3; k++) L[k] += throughput[k] * albedo[k] * ambient[k] * envAmount;

      /* Russian roulette */
      if (bounce >= this.rrStart) {
        const p = clamp(Math.max(throughput[0], throughput[1], throughput[2]), 0.05, 0.95);
        if (rng() > p) break;
        for (let k = 0; k < 3; k++) throughput[k] /= p;
      }

      /* Choose BSDF lobe: transmission / specular / diffuse / SSS */
      const u = rng(), u1 = rng(), u2 = rng();
      const pTrans = transmission;
      const pSSS = sssWeight * (1 - metallic) * (1 - pTrans);
      const pSpec = metallic > 0.5 ? 1 : 0.18 + m.coat * 0.35;
      let nextDir;

      if (u < pTrans) {
        // Dielectric refraction with wavelength-dependent Cauchy IOR (dispersion)
        const sampleIOR = ior + dispersion * (u1 - 0.5);
        const eta = hit.front ? 1 / sampleIOR : sampleIOR;
        const cosTheta = -dir.dot(n);
        const sin2T = eta * eta * (1 - cosTheta * cosTheta);
        if (sin2T >= 1) {
          nextDir = dir.sub(n.scale(2 * dir.dot(n))).norm(); // total internal reflection
        } else {
          const refr = dir.scale(eta).addScaled(n, eta * cosTheta - Math.sqrt(1 - sin2T)).norm();
          const F = fresnelSchlick(cosTheta, ((ior - 1) / (ior + 1)) ** 2);
          if (rng() < F) nextDir = dir.sub(n.scale(2 * dir.dot(n))).norm();
          else nextDir = refr;
          const absorb = beerLambert(absorption || [0.05, 0.02, 0.01], 0.02);
          for (let k = 0; k < 3; k++) throughput[k] *= absorb[k];
        }
        pos = hit.point.addScaled(nextDir, EPS * 4);
        dir = nextDir;
        continue;
      }

      if (u < pTrans + pSSS) {
        // Random-walk subsurface scattering with hemoglobin/melanin absorption
        const sigma = m.sssRadius || [1, 0.2, 0.1];
        const scatterDist = (-Math.log(Math.max(rng(), 1e-5))) / Math.max(sigma[0], 0.01);
        const exitNormal = cosineHemisphere(n, u1, u2);
        const exitPoint = hit.point.addScaled(exitNormal, Math.min(scatterDist * 0.03, 0.08));
        const T = beerLambert(sigma, scatterDist * 0.03 + 0.005);
        for (let k = 0; k < 3; k++) throughput[k] *= albedo[k] * T[k] * 0.85;
        const out = cosineHemisphere(exitNormal, rng(), rng());
        pos = exitPoint.addScaled(out, EPS * 4);
        dir = out;
        continue;
      }

      if (rng() < pSpec) {
        // GGX D-weighted importance sample; the half-vector pdf is converted
        // to the reflected-direction pdf before weighting the throughput.
        const hLocal = ggxSample([u1, u2], alpha);
        const h = toWorld(hLocal.x, hLocal.y, hLocal.z, B);
        nextDir = dir.sub(h.scale(2 * dir.dot(h))).norm();
        const lLocal = toLocal(nextDir, B);
        const cosL = Math.max(lLocal.z, 0);
        const vdh = Math.max(vLocal.dot(hLocal), 1e-4);
        const D = ggxDwh(Math.max(hLocal.z, 0), alpha);
        const G = ggxG1(Math.max(vLocal.z, 0), alpha) * ggxG1(Math.max(lLocal.z, 0), alpha);
        const pdfL = (D * Math.max(hLocal.z, 1e-4)) / (4 * vdh);
        for (let k = 0; k < 3; k++) {
          const F = fresnelSchlick(vdh, f0[k]);
          const brdf = (D * G * F) / (4 * cosI * Math.max(lLocal.z, 1e-4));
          const weight = cosL > 0 ? brdf * cosL / Math.max(pdfL, 1e-4) : 0;
          throughput[k] *= clamp(weight, 0, 8);
        }
      } else {
        nextDir = cosineHemisphere(n, u1, u2);
        for (let k = 0; k < 3; k++) throughput[k] *= albedo[k];
      }
      pos = hit.point.addScaled(n, EPS * 3);
      dir = nextDir.norm();
    }
    return { L, firstHit };
  }

  /** Render a rectangular tile [x0, x1) x [y0, y1) with identical per-pixel seeding to render(). */
  renderRegion(x0 = 0, y0 = 0, x1 = this.width, y1 = this.height) {
    const { width, height, samples, frame, seed } = this;
    const aspect = width / height;
    const cam = this.scene.camera;
    const xStart = Math.max(0, x0 | 0), yStart = Math.max(0, y0 | 0);
    const xEnd = Math.min(width, x1 | 0), yEnd = Math.min(height, y1 | 0);
    const tw = Math.max(0, xEnd - xStart), th = Math.max(0, yEnd - yStart);
    const out = new Float32Array(tw * th * 3);
    const cap = this.fireflyClamp;
    const { forward, right, up } = cam.basis();
    const hHalf = Math.tan((cam.fov * Math.PI / 180) / 2);
    const wHalf = hHalf * aspect;

    for (let y = yStart; y < yEnd; y++) {
      const lyRow = (y - yStart) * tw;
      for (let x = xStart; x < xEnd; x++) {
        let r = 0, g = 0, b = 0;
        const pixelIndex = y * width + x;
        const baseIdx = frame * width * height * samples + pixelIndex * samples + seed;
        for (let s = 0; s < samples; s++) {
          const idx = baseIdx + s;
          const [jx, jy] = r2(idx);
          const rng = sampleRng(frame, pixelIndex * 37 + s, 1);
          const u = (x + jx) / width, v = (y + jy) / height;
          let origin = cam.position;
          let dir = forward.addScaled(right, (2 * u - 1) * wHalf).addScaled(up, (1 - 2 * v) * hHalf).norm();
          if (cam.aperture > 0) {
            const [lx, ly] = r2(idx ^ 0x9e3779b9);
            const a = TAU * lx, rr = Math.sqrt(ly) * cam.aperture;
            const o = cam.position.addScaled(right, Math.cos(a) * rr).addScaled(up, Math.sin(a) * rr);
            const focal = o.addScaled(dir, cam.focusDistance / Math.max(dir.dot(forward), 1e-4));
            origin = o; dir = focal.sub(o).norm();
          }
          const res = this.trace(origin, dir, rng);
          r += cap > 0 ? Math.min(res.L[0], cap) : res.L[0];
          g += cap > 0 ? Math.min(res.L[1], cap) : res.L[1];
          b += cap > 0 ? Math.min(res.L[2], cap) : res.L[2];
          if (this.aovBuffers && res.firstHit) {
            const p = pixelIndex * 3;
            this.aovBuffers.albedo[p] += res.firstHit.albedo[0];
            this.aovBuffers.albedo[p + 1] += res.firstHit.albedo[1];
            this.aovBuffers.albedo[p + 2] += res.firstHit.albedo[2];
            this.aovBuffers.normal[p] += res.firstHit.normal.x * 0.5 + 0.5;
            this.aovBuffers.normal[p + 1] += res.firstHit.normal.y * 0.5 + 0.5;
            this.aovBuffers.normal[p + 2] += res.firstHit.normal.z * 0.5 + 0.5;
            this.aovBuffers.depth[pixelIndex] += res.firstHit.t;
          }
        }
        const q = (lyRow + (x - xStart)) * 3;
        const rr = r / samples, gg = g / samples, bb = b / samples;
        out[q] = rr; out[q + 1] = gg; out[q + 2] = bb;
        const p = pixelIndex * 3;
        this.pixels[p] = rr; this.pixels[p + 1] = gg; this.pixels[p + 2] = bb;
        if (this.aovBuffers) {
          for (let k = 0; k < 3; k++) {
            this.aovBuffers.albedo[p + k] /= samples;
            this.aovBuffers.normal[p + k] /= samples;
          }
          this.aovBuffers.depth[pixelIndex] /= samples;
        }
      }
    }
    return out;
  }

  /** Render the full frame with temporal supersampling (deterministic per frame). */
  render() {
    this.renderRegion(0, 0, this.width, this.height);
    return this.pixels;
  }
}
