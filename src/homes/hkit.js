import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, u) => a + (b - a) * u;
export const smooth = (u) => { u = clamp(u); return u * u * (3 - 2 * u); };
export const span = (t, a, b) => smooth((t - a) / (b - a));
export const rng = (s) => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// texture whose uv unit is one foot: `ft` = how many feet the tile covers
export function tex(px, ft, draw, { srgb = true } = {}) {
  const [w, h] = Array.isArray(px) ? px : [px, px], [fw, fh] = Array.isArray(ft) ? ft : [ft, ft];
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / fw, 1 / fh); t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.userData = { c }; return t;
}
export function normalFrom(heightTex, k = 2) {
  const s = heightTex.userData.c, w = s.width, h = s.height, d = s.getContext('2d').getImageData(0, 0, w, h).data;
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), o = x.createImageData(w, h);
  const H = (i, j) => d[(((j + h) % h) * w + (i + w) % w) * 4] / 255;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const a = (H(i - 1, j) - H(i + 1, j)) * k, b = (H(i, j + 1) - H(i, j - 1)) * k, l = 1 / Math.hypot(a, b, 1), q = (j * w + i) * 4;
    o.data[q] = (a * l * .5 + .5) * 255; o.data[q + 1] = (b * l * .5 + .5) * 255; o.data[q + 2] = (l * .5 + .5) * 255; o.data[q + 3] = 255;
  }
  x.putImageData(o, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.copy(heightTex.repeat); t.anisotropy = 8; return t;
}
export function noise(x, w, h, n, cols, a, b, al, r) { for (let i = 0; i < n; i++) { x.globalAlpha = al * r(); x.fillStyle = cols[i % cols.length]; const s = a + (b - a) * r(); x.fillRect(r() * w, r() * h, s, s); } x.globalAlpha = 1; }

// world-space uvs in feet
export function worldUV(g) {
  if (g.index) g = g.toNonIndexed();
  const p = g.attributes.position; g.computeVertexNormals(); const n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i += 3) {
    const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i)), nz = Math.abs(n.getZ(i));
    for (let k = i; k < i + 3; k++) {
      const X = p.getX(k), Y = p.getY(k), Z = p.getZ(k);
      if (ny > nx && ny > nz) { uv[k * 2] = X; uv[k * 2 + 1] = Z; } else if (nx > nz) { uv[k * 2] = Z; uv[k * 2 + 1] = Y; } else { uv[k * 2] = X; uv[k * 2 + 1] = Y; }
    }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
export const box = (x0, y0, z0, x1, y1, z1) => { const g = new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return worldUV(g); };
export const cyl = (x, y0, y1, z, r, s = 20, r2 = r) => { const g = new THREE.CylinderGeometry(r2, r, y1 - y0, s).toNonIndexed(); g.translate(x, (y0 + y1) / 2, z); return g; };
// member between two points with a rectangular section, w = horizontal width, d = depth
export function beam(a, b, w, d) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B), g = new THREE.BoxGeometry(w, d, L);
  const m = new THREE.Matrix4().lookAt(B, A, Math.abs(B.clone().sub(A).normalize().y) > .99 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)); g.applyMatrix4(m); g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
  return worldUV(g);
}
// polygon in (u,y) extruded from z0..z1; holes = [u0,y0,u1,y1]
export function slab(poly, holes, z0, z1) {
  const s = new THREE.Shape(poly.map(([a, b]) => new THREE.Vector2(a, b)));
  for (const [a, b, c, d] of holes || []) { const h = new THREE.Path(); h.moveTo(a, b); h.lineTo(a, d); h.lineTo(c, d); h.lineTo(c, b); h.closePath(); s.holes.push(h); }
  const g = new THREE.ExtrudeGeometry(s, { depth: z1 - z0, bevelEnabled: false }); g.translate(0, 0, z0); return g;
}
export const wallZ = (poly, holes, z0, z1) => worldUV(slab(poly, holes, z0, z1));            // wall in the x-y plane
export const wallX = (poly, holes, x0, x1) => { const g = slab(poly, holes, x0, x1); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getX(i), c = p.getZ(i); p.setXYZ(i, c, p.getY(i), a); } // mirror: flip winding
  const q = g.index ? g.toNonIndexed() : g, r = q.attributes.position; for (let i = 0; i < r.count; i += 3) { const x = r.getX(i), y = r.getY(i), z = r.getZ(i); r.setXYZ(i, r.getX(i + 2), r.getY(i + 2), r.getZ(i + 2)); r.setXYZ(i + 2, x, y, z); } return worldUV(q); };
export const clean = (g) => { if (g.index) g = g.toNonIndexed(); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); if (!g.attributes.normal) g.computeVertexNormals(); return g; };
export const merge = (gs) => mergeGeometries(gs.flat(9).map(clean));
