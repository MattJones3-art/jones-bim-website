// Small building blocks: procedural textures, merged models, instanced schedule elements.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, u) => a + (b - a) * u;
export const smooth = (u) => { u = clamp(u); return u * u * (3 - 2 * u); };
export const ease = (u) => 1 - Math.pow(1 - clamp(u), 3);
export const rng = (s) => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

export function canvasTex(w, h, draw, { repeat, srgb = true, aniso = 8 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  t.anisotropy = aniso;
  return t;
}
// tileable speckle
export function speckle(x, w, h, n, cols, a, b, alpha, r) {
  for (let i = 0; i < n; i++) {
    x.globalAlpha = alpha * (0.4 + r() * 0.6); x.fillStyle = cols[(r() * cols.length) | 0];
    const s = a + r() * (b - a), px = r() * w, py = r() * h;
    for (const ox of [0, -w]) for (const oy of [0, -h]) { if (px + s + ox < 0 || py + s + oy < 0) continue; x.beginPath(); x.ellipse(px + ox, py + oy, s, s * (0.5 + r() * 0.5), r() * 3, 0, 7); x.fill(); }
  }
  x.globalAlpha = 1;
}

const _c = new THREE.Color();
function paint(g, color) {
  if (g.index) g = g.toNonIndexed();
  _c.set(color); const n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = _c.r; a[i * 3 + 1] = _c.g; a[i * 3 + 2] = _c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv');
  return g;
}
export const vmat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.08 });

// collects coloured parts, returns one merged mesh
export class Model {
  constructor() { this.g = []; }
  add(g, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    g = paint(g, color);
    if (rx || ry || rz) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)));
    g.translate(x, y, z); this.g.push(g); return this;
  }
  box(w, h, d, color, x, y, z, rx, ry, rz) { return this.add(new THREE.BoxGeometry(w, h, d), color, x, y, z, rx, ry, rz); }
  rbox(w, h, d, color, x, y, z, rx, ry, rz) { return this.add(new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.16), color, x, y, z, rx, ry, rz); }
  cyl(r, len, color, x, y, z, axis = 'y', r2 = r, seg = 16) { return this.add(new THREE.CylinderGeometry(r2, r, len, seg), color, x, y, z, axis === 'z' ? Math.PI / 2 : 0, 0, axis === 'x' ? Math.PI / 2 : 0); }
  strut(a, b, r, color) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B), g = paint(new THREE.BoxGeometry(r, L, r), color);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()));
    g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); this.g.push(g); return this;
  }
  wheels(xs, zs, r, w) { for (const x of xs) for (const z of zs) { this.cyl(r, w, 0x17181a, x, r, z, 'x', r, 20); this.cyl(r * 0.52, w + 0.03, 0x9a9da1, x, r, z, 'x', r * 0.52, 12); } return this; }
  geo() { const g = mergeGeometries(this.g); this.g = []; return g; }
  mesh(mat = vmat) { const m = new THREE.Mesh(this.geo(), mat); m.castShadow = m.receiveShadow = true; return m; }
}

// wide-flange section, unit length along Z, centred, top of steel at y = 0
export function wideFlange(d, b, tf, tw) {
  const p = (w, h, y) => { const g = new THREE.BoxGeometry(w, h, 1); g.translate(0, y, 0); return g; };
  return mergeGeometries([p(b, tf, -tf / 2), p(b, tf, -d + tf / 2), p(tw, d - tf * 2, -d / 2)]);
}

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), E = new THREE.Euler(), C = new THREE.Color(), GO = new THREE.Color(0x35c45a);
// instanced elements with an install day: each drops in, shows green while in progress, then takes its own colour
export class Sched {
  constructor(geo, mat, items, { shadow = true, tint = 0.85 } = {}) {
    this.items = items; this.tint = tint; this.last = new Float32Array(items.length).fill(-1);
    const m = this.mesh = new THREE.InstancedMesh(geo, mat, items.length);
    m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false;
    items.forEach((e, i) => { e.col = new THREE.Color(e.c ?? 0xffffff); m.setColorAt(i, e.col); });
    this.update(1e4);
  }
  update(day) {
    let ch = false;
    for (let i = 0; i < this.items.length; i++) {
      const e = this.items[i], u = clamp((day - e.t) / e.d), g = clamp((day - e.t - e.d) / 5), k = u + g + (e.out != null && day > e.out ? 9 : 0);
      if (k === this.last[i]) continue;
      this.last[i] = k; ch = true;
      const s = u <= 0 || k >= 9 ? 0 : 1;
      P.set(e.p[0], e.p[1] + (1 - ease(u)) * (e.drop ?? 3), e.p[2]); Q.setFromEuler(E.set(0, e.r || 0, e.rz || 0));
      S.set(...(e.s || [1, 1, 1])).multiplyScalar(s); if (e.grow && s) S.y *= Math.max(0.001, ease(u));
      this.mesh.setMatrixAt(i, M.compose(P, Q, S));
      this.mesh.setColorAt(i, C.copy(e.col).lerp(GO, (1 - g) * this.tint));
    }
    if (ch) { this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor.needsUpdate = true; }
  }
}
