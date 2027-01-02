/**
 * Extruded 3D geometric block typography generator.
 *
 * Builds real 3D triangle meshes (`Mesh[]`) for uppercase letters, digits,
 * and punctuation so brand wordmarks and kinetic 3D headlines can be lit,
 * reflected, and ray-traced directly inside any Godly Frames 3D scene.
 */
import { Mesh, boxGeometry } from '../core/scene.js';
import { V, Mat4 } from '../core/math.js';

// Each glyph is defined on a 5×7 normalized grid via crisp merged horizontal/vertical bars:
// [x0, y0, x1, y1] in [0..5] × [0..7] (y=0 bottom, y=7 top).
const GLYPH_RECTS = {
  A: [[0,0,1.1,5.6],[3.9,0,5,5.6],[0.7,5.6,4.3,7],[1,2.6,4,3.7]],
  B: [[0,0,1.15,7],[1,5.9,4.1,7],[1,3.1,4.0,4.15],[1,0,4.2,1.1],[3.8,4.0,4.9,6.2],[3.9,0.8,5,3.3]],
  C: [[0,0.8,1.15,6.2],[0.8,5.9,4.9,7],[0.8,0,4.9,1.1]],
  D: [[0,0,1.15,7],[1,5.9,3.9,7],[1,0,3.9,1.1],[3.7,0.9,4.95,6.1]],
  E: [[0,0,1.15,7],[1,5.9,4.8,7],[1,3.0,4.1,4.1],[1,0,4.8,1.1]],
  F: [[0,0,1.15,7],[1,5.9,4.8,7],[1,3.0,4.0,4.1]],
  G: [[0,0.8,1.15,6.2],[0.8,5.9,4.9,7],[0.8,0,4.9,1.1],[3.8,0.8,5,3.8],[2.4,2.8,5,3.85]],
  H: [[0,0,1.15,7],[3.85,0,5,7],[1,3.0,4,4.1]],
  I: [[1.9,0,3.1,7],[0.7,5.9,4.3,7],[0.7,0,4.3,1.1]],
  J: [[3.6,0.9,4.8,7],[0.5,0,4.0,1.1],[0,0.8,1.15,2.4]],
  K: [[0,0,1.15,7],[1.1,2.9,2.6,4.1],[2.3,3.9,3.7,5.5],[3.4,5.3,4.9,7],[2.3,1.7,3.7,3.1],[3.4,0,4.9,1.9]],
  L: [[0,0,1.15,7],[1,0,4.8,1.15]],
  M: [[0,0,1.1,7],[3.9,0,5,7],[1.0,4.6,2.1,6.4],[2.9,4.6,4.0,6.4],[1.9,3.4,3.1,5.0]],
  N: [[0,0,1.1,7],[3.9,0,5,7],[1.0,4.3,2.2,6.0],[1.9,2.8,3.1,4.5],[2.8,1.2,4.0,3.0]],
  O: [[0,0.8,1.15,6.2],[3.85,0.8,5,6.2],[0.8,5.9,4.2,7],[0.8,0,4.2,1.1]],
  P: [[0,0,1.15,7],[1,5.9,4.2,7],[1,3.0,4.2,4.1],[3.85,3.8,5,6.2]],
  Q: [[0,0.8,1.15,6.2],[3.85,0.8,5,6.2],[0.8,5.9,4.2,7],[0.8,0,4.2,1.1],[3.1,0,5.2,1.2]],
  R: [[0,0,1.15,7],[1,5.9,4.2,7],[1,3.0,4.2,4.1],[3.85,3.8,5,6.2],[2.7,1.6,3.9,3.1],[3.6,0,4.9,1.8]],
  S: [[0.5,5.9,4.8,7],[0,3.4,1.15,6.2],[0.8,3.0,4.2,4.1],[3.85,0.8,5,3.5],[0.2,0,4.4,1.1]],
  T: [[0,5.9,5,7],[1.92,0,3.08,6.0]],
  U: [[0,0.8,1.15,7],[3.85,0.8,5,7],[0.8,0,4.2,1.1]],
  V: [[0,3.2,1.15,7],[3.85,3.2,5,7],[0.8,1.3,2.0,3.5],[3.0,1.3,4.2,3.5],[1.85,0,3.15,1.6]],
  W: [[0,0,1.1,7],[3.9,0,5,7],[1.0,0.8,2.1,2.6],[2.9,0.8,4.0,2.6],[1.9,2.1,3.1,3.8]],
  X: [[0,5.1,1.3,7],[3.7,5.1,5,7],[1.0,3.8,2.2,5.3],[2.8,3.8,4.0,5.3],[1.8,2.7,3.2,4.3],[1.0,1.7,2.2,3.2],[2.8,1.7,4.0,3.2],[0,0,1.3,1.9],[3.7,0,5,1.9]],
  Y: [[0,4.2,1.15,7],[3.85,4.2,5,7],[1.0,3.1,4.0,4.4],[1.92,0,3.08,3.4]],
  Z: [[0,5.9,5,7],[0,0,5,1.1],[3.2,4.5,4.7,6.0],[2.0,3.0,3.5,4.6],[0.9,1.5,2.4,3.1],[0.2,0.9,1.6,1.8]],
  '0': [[0,0.8,1.15,6.2],[3.85,0.8,5,6.2],[0.8,5.9,4.2,7],[0.8,0,4.2,1.1]],
  '1': [[1.9,0,3.1,7],[0.8,5.3,2.2,6.4],[0.8,0,4.2,1.1]],
  '2': [[0.4,5.9,4.6,7],[3.85,3.5,5,6.2],[0.6,3.0,4.3,4.1],[0,0.8,1.15,3.5],[0,0,5,1.1]],
  '3': [[0.4,5.9,4.6,7],[3.85,0.8,5,6.2],[1.4,3.0,4.2,4.1],[0.4,0,4.6,1.1]],
  '4': [[0,3.0,1.15,7],[3.6,0,4.8,7],[0.8,2.9,5,4.0]],
  '5': [[0,5.9,4.8,7],[0,3.2,1.15,6.2],[0.8,3.1,4.4,4.2],[3.85,0.8,5,3.6],[0.2,0,4.4,1.1]],
  '6': [[0,0.8,1.15,6.2],[0.8,5.9,4.6,7],[0.8,3.0,4.4,4.1],[3.85,0.8,5,3.5],[0.8,0,4.4,1.1]],
  '7': [[0,5.9,5,7],[3.5,3.8,4.8,6.1],[2.6,1.8,3.9,4.0],[1.9,0,3.2,2.0]],
  '8': [[0,0.8,1.15,6.2],[3.85,0.8,5,6.2],[0.8,5.9,4.2,7],[0.8,3.0,4.2,4.1],[0.8,0,4.2,1.1]],
  '9': [[0,3.4,1.15,6.2],[3.85,0.8,5,6.2],[0.8,5.9,4.2,7],[0.8,3.0,4.2,4.1],[0.6,0,4.4,1.1]],
  '-': [[0.8,3.0,4.2,4.1]],
  '.': [[1.9,0,3.1,1.2]],
  '!': [[1.9,2.1,3.1,7],[1.9,0,3.1,1.2]],
  '+': [[0.6,3.0,4.4,4.1],[1.95,1.6,3.05,5.5]],
  ' ': [],
};

/**
 * Add an extruded 3D wordmark to `scene` with optional per-letter animation callback.
 *
 * @param {Scene} scene
 * @param {string} text
 * @param {object} opts {
 *   material, accentMaterial, height = 0.9, depth = 0.28,
 *   letterSpacing = 0.16, position = V(0, 1, 0), rotation = Mat4.identity(),
 *   perLetter = (index, total) => ({ offset: V(0,0,0), rotY: 0, scale: 1 })
 * }
 */
export function addText3D(scene, text, {
  material,
  accentMaterial = null,
  height = 0.9,
  depth = 0.28,
  letterSpacing = 0.18,
  position = V(0, 1, 0),
  rotation = Mat4.identity(),
  perLetter = null,
} = {}) {
  const str = String(text || '').toUpperCase();
  const unit = height / 7;
  const charW = 5 * unit;
  const step = charW + letterSpacing * height;
  const totalW = Math.max(0, str.length * step - letterSpacing * height);
  const startX = -totalW * 0.5;
  const baseMat = Mat4.translation(position.x, position.y, position.z).mul(rotation);
  const meshes = [];

  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    const rects = GLYPH_RECTS[ch];
    if (!rects || !rects.length) continue;
    const cx = startX + i * step + charW * 0.5;
    const anim = perLetter ? (perLetter(i, str.length) || {}) : {};
    const off = anim.offset || V(0, 0, 0);
    const sc = anim.scale ?? 1;
    const lMat = baseMat
      .mul(Mat4.translation(cx + off.x, off.y, off.z))
      .mul(Mat4.rotY(anim.rotY || 0))
      .mul(Mat4.rotX(anim.rotX || 0))
      .mul(Mat4.scale(sc, sc, sc));

    for (const [x0, y0, x1, y1] of rects) {
      const rw = (x1 - x0) * unit;
      const rh = (y1 - y0) * unit;
      const lx = ((x0 + x1) * 0.5 - 2.5) * unit;
      const ly = ((y0 + y1) * 0.5 - 3.5) * unit;
      const mesh = new Mesh(boxGeometry(rw, rh, depth), material, { name: `text3d-${ch}-${i}` });
      mesh.transform = lMat.mul(Mat4.translation(lx, ly, 0));
      scene.add(mesh);
      meshes.push(mesh);
      // Optional front metallic/emissive face trim for razor-sharp studio legibility
      if (accentMaterial) {
        const trim = new Mesh(boxGeometry(rw * 0.94, rh * 0.94, 0.025), accentMaterial, { name: `text3d-trim-${ch}-${i}` });
        trim.transform = lMat.mul(Mat4.translation(lx, ly, depth * 0.5 + 0.01));
        scene.add(trim);
        meshes.push(trim);
      }
    }
  }
  return meshes;
}
