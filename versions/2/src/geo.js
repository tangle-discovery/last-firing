// Shape kit: chamfered boxes, turned (lathed) forms, the porcelain mask, and a batcher that merges parts by material.
import { THREE, clamp, smooth, TAU } from './core.js';
const V = THREE.Vector3;
function fromTris(pos, uv) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g; }
export function box(w, h, d, b = 0) {
  if (!b) return new THREE.BoxGeometry(w, h, d).toNonIndexed();
  b = Math.min(b, w * .49, h * .49, d * .49); const pos = [], H = [w / 2, h / 2, d / 2];
  const pt = (s, ax) => { const p = [0, 0, 0]; for (let i = 0; i < 3; i++) p[i] = s[i] * (i === ax ? H[i] : H[i] - b); return p; };
  const tri = (a, b2, c, n) => { const u = new V(...b2).sub(new V(...a)), v = new V(...c).sub(new V(...a)); if (u.cross(v).dot(new V(...n)) < 0) pos.push(...a, ...c, ...b2); else pos.push(...a, ...b2, ...c); };
  const quad = (a, b2, c, d2, n) => { tri(a, b2, c, n); tri(a, c, d2, n); };
  for (let ax = 0; ax < 3; ax++) { const u = (ax + 1) % 3, v = (ax + 2) % 3;
    for (const s of [-1, 1]) { const c = (a, e) => { const q = [0, 0, 0]; q[ax] = s; q[u] = a; q[v] = e; return pt(q, ax); }; const n = [0, 0, 0]; n[ax] = s; quad(c(-1, -1), c(1, -1), c(1, 1), c(-1, 1), n); }
    for (const su of [-1, 1]) for (const sv of [-1, 1]) { const c = (e, f) => { const q = [0, 0, 0]; q[ax] = e; q[u] = su; q[v] = sv; return pt(q, f); }; const n = [0, 0, 0]; n[u] = su; n[v] = sv; quad(c(-1, u), c(1, u), c(1, v), c(-1, v), n); } }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) tri(pt([x, y, z], 0), pt([x, y, z], 1), pt([x, y, z], 2), [x, y, z]);
  const g = fromTris(pos, new Array(pos.length / 3 * 2).fill(0)); g.userData.flat = true; return g;
}
export function spline(pts, n = 24) { const c = new THREE.CatmullRomCurve3(pts.map(p => new V(p[0], p[1], 0)), false, 'catmullrom', .5); return c.getPoints(n).map(p => [Math.max(p.x, 0), p.y]); }
export function lathe(pts, seg = 24, uRep = 1, vRep = 1, a0 = 0, a1 = TAU) {
  const g = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg, a0, a1), uv = g.attributes.uv, n = pts.length; const L = [0]; for (let i = 1; i < n; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * uRep, L[i % n] / L[n - 1] * vRep); return g;
}
export const cyl = (r0, r1, h, seg = 16, open = false) => new THREE.CylinderGeometry(r0, r1, h, seg, 1, open);
export const cap = (r, l, s = 5, k = 10) => new THREE.CapsuleGeometry(r, l, s, k);
export const ball = (r, a = 16, b = 12) => new THREE.SphereGeometry(r, a, b);
export function boxUV(g, s = .5) { // project world-size texture along the dominant axis
  if (g.index) g = g.toNonIndexed(); const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i += 3) { const nx = Math.abs(n.getX(i) + n.getX(i + 1) + n.getX(i + 2)), ny = Math.abs(n.getY(i) + n.getY(i + 1) + n.getY(i + 2)), nz = Math.abs(n.getZ(i) + n.getZ(i + 1) + n.getZ(i + 2));
    for (let k = i; k < i + 3; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k); let a, b; if (ny >= nx && ny >= nz) { a = x; b = z; } else if (nx > nz) { a = z; b = y; } else { a = x; b = y; } uv[k * 2] = a * s; uv[k * 2 + 1] = b * s; } }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
export function merge(list) { // list of geometries already in place; keeps position, normal, uv, color
  list = list.map(g => g.index ? g.toNonIndexed() : g); let n = 0; for (const g of list) n += g.attributes.position.count;
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), C = new Float32Array(n * 3).fill(1); let o = 0;
  for (const g of list) { const a = g.attributes, c = a.position.count; P.set(a.position.array.subarray(0, c * 3), o * 3); N.set(a.normal.array.subarray(0, c * 3), o * 3); if (a.uv) U.set(a.uv.array.subarray(0, c * 2), o * 2); if (a.color) C.set(a.color.array.subarray(0, c * 3), o * 3); o += c; }
  const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.BufferAttribute(P, 3)); r.setAttribute('normal', new THREE.BufferAttribute(N, 3)); r.setAttribute('uv', new THREE.BufferAttribute(U, 2)); r.setAttribute('color', new THREE.BufferAttribute(C, 3)); r.computeBoundingSphere(); r.computeBoundingBox(); return r;
}
export function tint(g, r, gg = r, b = r) { const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { c[i * 3] = r; c[i * 3 + 1] = gg; c[i * 3 + 2] = b; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; }
export const at = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => { const S = Array.isArray(s) ? new V(...s) : new V(s, s, s); return g.applyMatrix4(new THREE.Matrix4().compose(new V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), S)); };

// A model built from named materials: parts('brass', geo) ... then .group(materials)
export class Kit {
  constructor() { this.m = new Map(); }
  add(mat, g, ...pos) { if (g.userData.flat) boxUV(g, this.uv ?? 4.5); if (pos.length) at(g, ...pos); if (!this.m.has(mat)) this.m.set(mat, []); this.m.get(mat).push(g); return this; }
  group(mats, cast = true) { const o = new THREE.Group(); for (const [k, l] of this.m) { const mesh = new THREE.Mesh(merge(l), typeof k === 'string' ? mats[k] : k); mesh.castShadow = cast; mesh.receiveShadow = true; mesh.name = k; o.add(mesh); } return o; }
}
// ---- the mask: a serene face pressed into a shell. side: -1 left half, 1 right half, 0 whole ----------------------
export function maskGeo(rx = .115, ry = .165, rz = .12, side = 0, nu = 44, nv = 56) {
  const pos = [], uv = [], idx = [], ga = (x, m, s) => Math.exp(-((x - m) ** 2) / (2 * s * s)); const u0 = side > 0 ? 0 : -1, u1 = side < 0 ? 0 : 1;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const a = (u0 + (u1 - u0) * i / nu) * 1.5, b = (j / nv * 2 - 1) * 1.45; let X = Math.sin(a) * Math.cos(b), Y = Math.sin(b), Z = Math.cos(a) * Math.cos(b); const ax = Math.abs(X); let d = 0;
    const nt = smooth(.30, -.16, Y) * smooth(-.27, -.185, Y); d += nt * (.045 + .20 * smooth(.25, -.14, Y)) * ga(X, 0, .055 + .055 * smooth(.1, -.17, Y)); d += .035 * ga(Y, -.19, .045) * ga(ax, .11, .045);
    d += .050 * ga(Y, .27, .075) * ga(ax, .30, .20); d -= .115 * ga(Y, .10, .10) * ga(ax, .34, .15); d += .075 * ga(Y, .075, .062) * ga(ax, .345, .115); d += .045 * ga(Y, -.14, .15) * ga(ax, .47, .13);
    d -= .035 * ga(Y, -.44, .20) * ga(ax, .32, .08); d += .080 * ga(Y, -.465, .062) * ga(X, 0, .145); d -= .045 * ga(Y, -.468, .014) * ga(X, 0, .15); d -= .03 * ga(Y, -.60, .035) * ga(X, 0, .12); d += .085 * ga(Y, -.78, .11) * ga(X, 0, .15);
    const jaw = 1 - .36 * smooth(.05, -1, Y); pos.push(X * rx * jaw, Y * ry, (Z * .86 + d * smooth(0, .4, Z)) * rz); uv.push(clamp(X * .43 + .5), clamp(Y * .46 + .5)); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, b, d, a, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// The bell skirt every figurine glides on: fluted, scalloped hem.
export function skirtGeo(r = .6, h = 1.05, flutes = 9, depth = .10, seg = 72) {
  const pts = spline([[r * .20, h], [r * .30, h * .93], [r * .56, h * .74], [r * .78, h * .46], [r * .93, h * .18], [r, h * .02], [r * .93, 0]], 26), g = lathe(pts, seg, 3, 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 + depth * Math.cos(a * flutes) * Math.pow(1 - y / h, 1.3); p.setXYZ(i, x * k, y + Math.cos(a * flutes) * depth * h * .12 * Math.pow(1 - y / h, 3), z * k); }
  g.computeVertexNormals(); return g;
}
export const torsoGeo = (s = 1, n = 22, m = 28) => { const g = lathe(spline([[.055, 0], [.10, .03], [.095, .10], [.125, .24], [.165, .36], [.15, .45], [.07, .505], [.045, .56], [.05, .62]], n), m, 2, 1); g.scale(s, s, s * .78); g.computeVertexNormals(); return g; };
export const armGeo = (len, r, n = 12, m = 14) => lathe(spline([[r * .35, 0], [r * 1.05, len * .10], [r, len * .35], [r * .7, len * .75], [r * .5, len]], n), m, 1, .5);
