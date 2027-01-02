/**
 * High-speed flat-array BVH over triangle arrays for CPU ray tracing.
 *
 * Optimizations over pointer-chasing trees:
 *  - Flat TypedArray storage for node AABBs (`Float64Array`) and child/leaf
 *    indices (`Int32Array`) for tight CPU cache locality.
 *  - Precomputed flat `(v0, e1, e2)` triangle geometry buffer (`Float64Array`)
 *    so the inner Möller–Trumbore loop never dereferences nested Vec3 objects.
 *  - Front-to-back near-child-first traversal using a preallocated Int32Array
 *    stack (zero per-ray heap allocation).
 *  - Deterministic bit-exact tie-breaking (identical scene => identical hits).
 */
import { V } from './math.js';

export class BVH {
  constructor(triangles, leafSize = 4) {
    this.triangles = triangles;
    this.nodes = [];
    this.leafSize = leafSize;
    this.ordered = [];
    this._stack = new Int32Array(128);
    this._stackT = new Float64Array(128);
    if (!triangles.length) {
      this._nodeBounds = new Float64Array(0);
      this._nodeMeta = new Int32Array(0);
      this._triData = new Float64Array(0);
      this._triRefs = [];
      return;
    }
    const n = triangles.length;
    const prims = new Array(n);
    for (let i = 0; i < n; i++) {
      const tri = triangles[i];
      const minX = Math.min(tri.v0.x, tri.v1.x, tri.v2.x);
      const minY = Math.min(tri.v0.y, tri.v1.y, tri.v2.y);
      const minZ = Math.min(tri.v0.z, tri.v1.z, tri.v2.z);
      const maxX = Math.max(tri.v0.x, tri.v1.x, tri.v2.x);
      const maxY = Math.max(tri.v0.y, tri.v1.y, tri.v2.y);
      const maxZ = Math.max(tri.v0.z, tri.v1.z, tri.v2.z);
      prims[i] = {
        i,
        minX, minY, minZ,
        maxX, maxY, maxZ,
        cx: (minX + maxX) * 0.5,
        cy: (minY + maxY) * 0.5,
        cz: (minZ + maxZ) * 0.5,
      };
    }
    this._build(prims, 0, n);
    this._flatten();
  }

  _build(prims, start, end) {
    const idx = this.nodes.length;
    let minX = 1e30, minY = 1e30, minZ = 1e30;
    let maxX = -1e30, maxY = -1e30, maxZ = -1e30;
    for (let i = start; i < end; i++) {
      const p = prims[i];
      if (p.minX < minX) minX = p.minX;
      if (p.minY < minY) minY = p.minY;
      if (p.minZ < minZ) minZ = p.minZ;
      if (p.maxX > maxX) maxX = p.maxX;
      if (p.maxY > maxY) maxY = p.maxY;
      if (p.maxZ > maxZ) maxZ = p.maxZ;
    }
    const count = end - start;
    const node = {
      min: V(minX, minY, minZ),
      max: V(maxX, maxY, maxZ),
      minX, minY, minZ, maxX, maxY, maxZ,
      left: -1, right: -1, start: 0, count: 0,
    };
    this.nodes.push(node);
    if (count <= this.leafSize) {
      node.start = this.ordered.length;
      for (let i = start; i < end; i++) this.ordered.push(prims[i].i);
      node.count = count;
      return idx;
    }
    const ex = maxX - minX, ey = maxY - minY, ez = maxZ - minZ;
    const slice = prims.slice(start, end);
    if (ex >= ey && ex >= ez) slice.sort((a, b) => a.cx - b.cx || a.i - b.i);
    else if (ey >= ez) slice.sort((a, b) => a.cy - b.cy || a.i - b.i);
    else slice.sort((a, b) => a.cz - b.cz || a.i - b.i);
    for (let i = 0; i < count; i++) prims[start + i] = slice[i];
    const mid = start + (count >> 1);
    node.left = this._build(prims, start, mid);
    node.right = this._build(prims, mid, end);
    return idx;
  }

  _flatten() {
    const nodeCount = this.nodes.length;
    const bounds = new Float64Array(nodeCount * 6);
    const meta = new Int32Array(nodeCount * 4); // left, right, start, count
    for (let i = 0; i < nodeCount; i++) {
      const n = this.nodes[i];
      const b = i * 6;
      bounds[b] = n.minX; bounds[b + 1] = n.minY; bounds[b + 2] = n.minZ;
      bounds[b + 3] = n.maxX; bounds[b + 4] = n.maxY; bounds[b + 5] = n.maxZ;
      const m = i * 4;
      meta[m] = n.left; meta[m + 1] = n.right; meta[m + 2] = n.start; meta[m + 3] = n.count;
    }
    this._nodeBounds = bounds;
    this._nodeMeta = meta;

    const triCount = this.ordered.length;
    const triData = new Float64Array(triCount * 9); // v0(3), e1(3), e2(3)
    const triRefs = new Array(triCount);
    const triOpaque = new Uint8Array(triCount);
    for (let i = 0; i < triCount; i++) {
      const tri = this.triangles[this.ordered[i]];
      triRefs[i] = tri;
      triOpaque[i] = tri.material.transmission > 0.99 ? 0 : 1;
      const o = i * 9;
      const v0x = tri.v0.x, v0y = tri.v0.y, v0z = tri.v0.z;
      triData[o] = v0x; triData[o + 1] = v0y; triData[o + 2] = v0z;
      triData[o + 3] = tri.v1.x - v0x; triData[o + 4] = tri.v1.y - v0y; triData[o + 5] = tri.v1.z - v0z;
      triData[o + 6] = tri.v2.x - v0x; triData[o + 7] = tri.v2.y - v0y; triData[o + 8] = tri.v2.z - v0z;
    }
    this._triData = triData;
    this._triRefs = triRefs;
    this._triOpaque = triOpaque;
  }

  /** Nearest ray-triangle hit along (origin, dir) up to tMax. */
  intersect(origin, dir, tMax = Infinity) {
    const bounds = this._nodeBounds;
    if (!bounds.length) return null;
    const meta = this._nodeMeta;
    const triData = this._triData;
    const triRefs = this._triRefs;
    const ox = origin.x, oy = origin.y, oz = origin.z;
    const dx = dir.x, dy = dir.y, dz = dir.z;
    const idx = 1 / (dx || 1e-12), idy = 1 / (dy || 1e-12), idz = 1 / (dz || 1e-12);

    // Quick root AABB check
    let t0 = (bounds[0] - ox) * idx, t1 = (bounds[3] - ox) * idx;
    let rmin = t0 < t1 ? t0 : t1, rmax = t0 > t1 ? t0 : t1;
    t0 = (bounds[1] - oy) * idy; t1 = (bounds[4] - oy) * idy;
    let nmin = t0 < t1 ? t0 : t1, nmax = t0 > t1 ? t0 : t1;
    if (nmin > rmin) rmin = nmin; if (nmax < rmax) rmax = nmax;
    t0 = (bounds[2] - oz) * idz; t1 = (bounds[5] - oz) * idz;
    nmin = t0 < t1 ? t0 : t1; nmax = t0 > t1 ? t0 : t1;
    if (nmin > rmin) rmin = nmin; if (nmax < rmax) rmax = nmax;
    if (rmax < (rmin > 0 ? rmin : 0) || rmin >= tMax) return null;

    const stack = this._stack;
    const stackT = this._stackT;
    let sp = 1;
    stack[0] = 0;
    stackT[0] = rmin;

    let bestT = tMax;
    let bestK = -1, bestU = 0, bestV = 0;

    while (sp > 0) {
      sp--;
      if (stackT[sp] >= bestT) continue;
      const nodeIdx = stack[sp];
      const m = nodeIdx * 4;
      const count = meta[m + 3];
      if (count > 0) {
        const start = meta[m + 2];
        const end = start + count;
        for (let k = start; k < end; k++) {
          const o = k * 9;
          const e1x = triData[o + 3], e1y = triData[o + 4], e1z = triData[o + 5];
          const e2x = triData[o + 6], e2y = triData[o + 7], e2z = triData[o + 8];
          const px = dy * e2z - dz * e2y;
          const py = dz * e2x - dx * e2z;
          const pz = dx * e2y - dy * e2x;
          const det = e1x * px + e1y * py + e1z * pz;
          if (det > -1e-10 && det < 1e-10) continue;
          const invDet = 1 / det;
          const tvx = ox - triData[o], tvy = oy - triData[o + 1], tvz = oz - triData[o + 2];
          const u = (tvx * px + tvy * py + tvz * pz) * invDet;
          if (u < -1e-6 || u > 1.000001) continue;
          const qx = tvy * e1z - tvz * e1y;
          const qy = tvz * e1x - tvx * e1z;
          const qz = tvx * e1y - tvy * e1x;
          const v = (dx * qx + dy * qy + dz * qz) * invDet;
          if (v < -1e-6 || u + v > 1.000001) continue;
          const t = (e2x * qx + e2y * qy + e2z * qz) * invDet;
          if (t < 1e-5 || t >= bestT) continue;
          // Backface check before accepting bestT
          const tri = triRefs[k];
          const w = 1 - u - v;
          const nx = tri.n0.x * w + tri.n1.x * u + tri.n2.x * v;
          const ny = tri.n0.y * w + tri.n1.y * u + tri.n2.y * v;
          const nz = tri.n0.z * w + tri.n1.z * u + tri.n2.z * v;
          const front = nx * dx + ny * dy + nz * dz < 0;
          if (!front && !tri.material.doubleSided && !(tri.material.transmission > 0)) continue;
          bestT = t;
          bestK = k;
          bestU = u;
          bestV = v;
        }
      } else {
        const left = meta[m];
        const right = meta[m + 1];
        // Test left AABB
        const lb = left * 6;
        t0 = (bounds[lb] - ox) * idx; t1 = (bounds[lb + 3] - ox) * idx;
        let lmin = t0 < t1 ? t0 : t1, lmax = t0 > t1 ? t0 : t1;
        t0 = (bounds[lb + 1] - oy) * idy; t1 = (bounds[lb + 4] - oy) * idy;
        nmin = t0 < t1 ? t0 : t1; nmax = t0 > t1 ? t0 : t1;
        if (nmin > lmin) lmin = nmin; if (nmax < lmax) lmax = nmax;
        t0 = (bounds[lb + 2] - oz) * idz; t1 = (bounds[lb + 5] - oz) * idz;
        nmin = t0 < t1 ? t0 : t1; nmax = t0 > t1 ? t0 : t1;
        if (nmin > lmin) lmin = nmin; if (nmax < lmax) lmax = nmax;
        const hitL = lmax >= (lmin > 0 ? lmin : 0) && lmin < bestT;

        // Test right AABB
        const rb = right * 6;
        t0 = (bounds[rb] - ox) * idx; t1 = (bounds[rb + 3] - ox) * idx;
        let rmin2 = t0 < t1 ? t0 : t1, rmax2 = t0 > t1 ? t0 : t1;
        t0 = (bounds[rb + 1] - oy) * idy; t1 = (bounds[rb + 4] - oy) * idy;
        nmin = t0 < t1 ? t0 : t1; nmax = t0 > t1 ? t0 : t1;
        if (nmin > rmin2) rmin2 = nmin; if (nmax < rmax2) rmax2 = nmax;
        t0 = (bounds[rb + 2] - oz) * idz; t1 = (bounds[rb + 5] - oz) * idz;
        nmin = t0 < t1 ? t0 : t1; nmax = t0 > t1 ? t0 : t1;
        if (nmin > rmin2) rmin2 = nmin; if (nmax < rmax2) rmax2 = nmax;
        const hitR = rmax2 >= (rmin2 > 0 ? rmin2 : 0) && rmin2 < bestT;

        // Push farther child first so nearer child is popped first (tightens bestT early)
        if (hitL && hitR) {
          if (lmin < rmin2) {
            stack[sp] = right; stackT[sp++] = rmin2;
            stack[sp] = left;  stackT[sp++] = lmin;
          } else {
            stack[sp] = left;  stackT[sp++] = lmin;
            stack[sp] = right; stackT[sp++] = rmin2;
          }
        } else if (hitL) {
          stack[sp] = left; stackT[sp++] = lmin;
        } else if (hitR) {
          stack[sp] = right; stackT[sp++] = rmin2;
        }
      }
    }

    if (bestK < 0) return null;
    const tri = triRefs[bestK];
    const u = bestU, v = bestV, w = 1 - u - v;
    let nx = tri.n0.x * w + tri.n1.x * u + tri.n2.x * v;
    let ny = tri.n0.y * w + tri.n1.y * u + tri.n2.y * v;
    let nz = tri.n0.z * w + tri.n1.z * u + tri.n2.z * v;
    const nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl; ny /= nl; nz /= nl;
    const front = nx * dx + ny * dy + nz * dz < 0;
    if (!front) { nx = -nx; ny = -ny; nz = -nz; }
    return {
      t: bestT,
      point: V(ox + dx * bestT, oy + dy * bestT, oz + dz * bestT),
      normal: V(nx, ny, nz),
      uv: [
        tri.uv0[0] * w + tri.uv1[0] * u + tri.uv2[0] * v,
        tri.uv0[1] * w + tri.uv1[1] * u + tri.uv2[1] * v,
      ],
      tri,
      front,
    };
  }

  /** Fast any-hit shadow query with zero allocation. */
  occluded(origin, dir, maxT) {
    const bounds = this._nodeBounds;
    if (!bounds.length) return false;
    const meta = this._nodeMeta;
    const triData = this._triData;
    const triRefs = this._triRefs;
    const triOpaque = this._triOpaque;
    const ox = origin.x, oy = origin.y, oz = origin.z;
    const dx = dir.x, dy = dir.y, dz = dir.z;
    const idx = 1 / (dx || 1e-12), idy = 1 / (dy || 1e-12), idz = 1 / (dz || 1e-12);

    const stack = this._stack;
    let sp = 1;
    stack[0] = 0;

    while (sp > 0) {
      const nodeIdx = stack[--sp];
      const b = nodeIdx * 6;
      let t0 = (bounds[b] - ox) * idx, t1 = (bounds[b + 3] - ox) * idx;
      let tmin = t0 < t1 ? t0 : t1, tmax = t0 > t1 ? t0 : t1;
      t0 = (bounds[b + 1] - oy) * idy; t1 = (bounds[b + 4] - oy) * idy;
      let nmin = t0 < t1 ? t0 : t1, nmax = t0 > t1 ? t0 : t1;
      if (nmin > tmin) tmin = nmin; if (nmax < tmax) tmax = nmax;
      t0 = (bounds[b + 2] - oz) * idz; t1 = (bounds[b + 5] - oz) * idz;
      nmin = t0 < t1 ? t0 : t1; nmax = t0 > t1 ? t0 : t1;
      if (nmin > tmin) tmin = nmin; if (nmax < tmax) tmax = nmax;
      if (tmax < (tmin > 0 ? tmin : 0) || tmin >= maxT) continue;

      const m = nodeIdx * 4;
      const count = meta[m + 3];
      if (count > 0) {
        const start = meta[m + 2];
        const end = start + count;
        for (let k = start; k < end; k++) {
          if (!triOpaque[k]) continue;
          const o = k * 9;
          const e1x = triData[o + 3], e1y = triData[o + 4], e1z = triData[o + 5];
          const e2x = triData[o + 6], e2y = triData[o + 7], e2z = triData[o + 8];
          const px = dy * e2z - dz * e2y;
          const py = dz * e2x - dx * e2z;
          const pz = dx * e2y - dy * e2x;
          const det = e1x * px + e1y * py + e1z * pz;
          if (det > -1e-10 && det < 1e-10) continue;
          const invDet = 1 / det;
          const tvx = ox - triData[o], tvy = oy - triData[o + 1], tvz = oz - triData[o + 2];
          const u = (tvx * px + tvy * py + tvz * pz) * invDet;
          if (u < -1e-6 || u > 1.000001) continue;
          const qx = tvy * e1z - tvz * e1y;
          const qy = tvz * e1x - tvx * e1z;
          const qz = tvx * e1y - tvy * e1x;
          const v = (dx * qx + dy * qy + dz * qz) * invDet;
          if (v < -1e-6 || u + v > 1.000001) continue;
          const t = (e2x * qx + e2y * qy + e2z * qz) * invDet;
          if (t < 1e-5 || t > maxT) continue;
          const tri = triRefs[k];
          const w = 1 - u - v;
          const nx = tri.n0.x * w + tri.n1.x * u + tri.n2.x * v;
          const ny = tri.n0.y * w + tri.n1.y * u + tri.n2.y * v;
          const nz = tri.n0.z * w + tri.n1.z * u + tri.n2.z * v;
          if (nx * dx + ny * dy + nz * dz < 0 || tri.material.doubleSided || tri.material.transmission > 0) {
            return true;
          }
        }
      } else {
        stack[sp++] = meta[m];
        stack[sp++] = meta[m + 1];
      }
    }
    return false;
  }
}
