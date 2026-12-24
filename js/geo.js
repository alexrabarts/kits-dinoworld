// Procedural modelling helpers. Forward is +Z and up is +Y for every creature.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

export function rng(seed) {
  return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const damp = (k, dt) => 1 - Math.exp(-k * dt);

const h2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g);
  return lerp(lerp(h2(i, j), h2(i + 1, j), f), lerp(h2(i, j + 1), h2(i + 1, j + 1), f), g);
}
export const fbm = (x, y) => noise(x, y) * .5 + noise(x * 2.1 + 5, y * 2.1 + 9) * .3 + noise(x * 4.3 + 2, y * 4.3) * .2;

// Smooth 1D curve through [t, value] keys.
export function curve(keys) {
  return (t) => {
    let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
    const [t0, a] = keys[i], [t1, b] = keys[i + 1], d = t1 - t0, u = clamp((t - t0) / d);
    const pa = keys[Math.max(0, i - 1)], pb = keys[Math.min(keys.length - 1, i + 2)];
    const m0 = (b - pa[1]) / (t1 - pa[0]) * d, m1 = (pb[1] - a) / (pb[0] - t0) * d, u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * b + (u3 - u2) * m1;
  };
}

function build(pos, col, idx) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
function skin(rows, seg, idx) {
  for (let i = 0; i < rows - 1; i++) for (let j = 0; j < seg; j++) {
    const k = (j + 1) % seg, a = i * seg + j, b = i * seg + k, c = a + seg, d = b + seg;
    idx.push(a, c, b, b, c, d);
  }
}
// Body from cross-sections. at(t) -> {z,y,w,h}; mod can move a vertex; paint returns rgb.
export function loft(rows, seg, at, paint, mod) {
  const pos = [], col = [], idx = [];
  for (let i = 0; i < rows; i++) {
    const t = i / (rows - 1), s = at(t);
    for (let j = 0; j < seg; j++) {
      const a = j / seg * Math.PI * 2, p = [Math.cos(a) * s.w, s.y + Math.sin(a) * s.h, s.z];
      const tag = mod ? mod(p, t, a) : 0;
      pos.push(...p); col.push(...paint(p, t, a, tag));
    }
  }
  skin(rows, seg, idx);
  for (const r of [0, rows - 1]) { // close both ends
    const s = at(r / (rows - 1)), k = pos.length / 3, o = r * seg; pos.push(0, s.y, s.z); col.push(...col.slice(o * 3, o * 3 + 3));
    for (let j = 0; j < seg; j++) { const a = o + j, b = o + (j + 1) % seg; r ? idx.push(a, k, b) : idx.push(a, b, k); }
  }
  return build(pos, col, idx);
}
// Fin with a real wing section. Points are [x,y,z]; n is the thickness axis.
export function foil(rl, rt, tl, tt, thick, n, color, tipColor = color, bow = .25) {
  const pos = [], col = [], idx = [], rows = 9, seg = 12;
  for (let i = 0; i < rows; i++) {
    const s = i / (rows - 1), e = Math.pow(s, 1 - bow * .6), taper = Math.sqrt(Math.max(0, 1 - s * s * .985));
    for (let j = 0; j < seg; j++) {
      const a = j / seg * Math.PI * 2, ch = .5 - .5 * Math.cos(a), th = Math.sin(a) * thick * taper * (1 - ch * .6);
      for (let k = 0; k < 3; k++) {
        const l = lerp(rl[k], tl[k], k === 2 ? Math.pow(s, 1 + bow * 2) : e), r = lerp(rt[k], tt[k], k === 2 ? Math.pow(s, 1 - bow) : e);
        pos.push(lerp(l, r, ch) + n[k] * th);
      }
      for (let k = 0; k < 3; k++) col.push(lerp(color[k], tipColor[k], s * s));
    }
  }
  skin(rows, seg, idx); return build(pos, col, idx);
}
export function tint(g, r, gg, b) {
  g.deleteAttribute('uv'); const n = g.attributes.position.count, a = new Float32Array(n * 3);
  const f = typeof r === 'function' ? r : null, p = g.attributes.position;
  for (let i = 0; i < n; i++) { const c = f ? f(p.getX(i), p.getY(i), p.getZ(i)) : [r, gg, b]; a.set(c, i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
export const merge = (l) => mergeGeometries(l.map((g) => { g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; }));
export const ball = (r, x, y, z, c, d = 10) => tint(new THREE.SphereGeometry(r, d, Math.ceil(d * .7)).translate(x, y, z), ...c);
export function cone(r, h, p, dir, c, seg = 6) {
  const g = new THREE.ConeGeometry(r, h, seg).translate(0, h / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir.clone().normalize())).translate(p.x, p.y, p.z);
  return tint(g, ...c);
}
export function rod(a, b, r0, r1, c, seg = 7) {
  const d = b.clone().sub(a), L = d.length();
  const g = new THREE.CylinderGeometry(r1, r0, L, seg, 1).translate(0, L / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())).translate(a.x, a.y, a.z);
  return tint(g, ...c);
}
// Smooth blob pushed around by noise.
export function blob(detail, fn) {
  let g = new THREE.IcosahedronGeometry(1, detail); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-4);
  const p = g.attributes.position, v = V();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); fn(v); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return g;
}
// Body along a path in the side view. Keys are [z, y, halfWidth, halfHeight]; the rings turn with the path.
export function tube(keys, { rows = 48, seg = 22, paint, mod }) {
  let L = 0; const ts = keys.map((k, i) => (i ? L += Math.hypot(k[0] - keys[i - 1][0], k[1] - keys[i - 1][1]) : 0)), cv = [0, 1, 2, 3].map((j) => curve(keys.map((k, i) => [ts[i] / L, k[j]])));
  const s = keys[keys.length - 1][0] < keys[0][0] ? 1 : -1, pos = [], col = [], idx = [];
  for (let i = 0; i < rows; i++) {
    const t = i / (rows - 1), z = cv[0](t), y = cv[1](t), w = Math.max(.002, cv[2](t)), h = Math.max(.002, cv[3](t)), a = Math.max(0, t - .01), b = Math.min(1, t + .01); let dz = cv[0](b) - cv[0](a), dy = cv[1](b) - cv[1](a); const l = Math.hypot(dy, dz) || 1; dy /= l; dz /= l;
    for (let j = 0; j < seg; j++) { const q = j / seg * Math.PI * 2, u = Math.sin(q) * h * s, p = [Math.cos(q) * w, y - dz * u, z + dy * u], m = mod ? mod(p, t) : 0; pos.push(...p); col.push(...paint(p, Math.sin(q), t, m)); }
  }
  skin(rows, seg, idx);
  for (const r of [0, rows - 1]) { const t = r / (rows - 1), k = pos.length / 3, o = r * seg; pos.push(0, cv[1](t), cv[0](t)); col.push(...col.slice(o * 3, o * 3 + 3)); for (let j = 0; j < seg; j++) { const a = o + j, b = o + (j + 1) % seg; r ? idx.push(a, k, b) : idx.push(a, b, k); } }
  return build(pos, col, idx);
}
// Radius of a tube's body at a given z, for placing spikes, plates and eyes on the skin.
export function skinAt(keys, z, ang) {
  let i = 0; while (i < keys.length - 2 && (keys[i + 1][0] - z) * (keys[0][0] - z) > 0) i++;
  const a = keys[i], b = keys[i + 1], t = clamp((z - a[0]) / (b[0] - a[0])), g = [1, 2, 3].map((k) => lerp(a[k], b[k], t)); return V(Math.cos(ang) * g[1], g[0] + Math.sin(ang) * g[2], z);
}
