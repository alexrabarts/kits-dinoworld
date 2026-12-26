// Models that Blender made: see models/. Each file holds a list of its meshes, and then their numbers.
import * as THREE from 'three';

const wait = {};
export function model(name) { return (wait[name] ||= load(name)); }
async function read(r) { // the same as arrayBuffer(), but it tells the loading bar about each piece
  if (!r.body || !window.loading) return r.arrayBuffer(); const parts = [], from = r.body.getReader(); let n = 0; for (;;) { const { done, value } = await from.read(); if (done) break; parts.push(value); n += value.length; loading.bytes(value.length); }
  const all = new Uint8Array(n); n = 0; for (const p of parts) { all.set(p, n); n += p.length; } return all.buffer; }
async function load(name) {
  const r = await fetch(import.meta.resolve(`../models/${name}.bin`)); if (!r.ok) throw new Error(`${name}: ${r.status}`); const b = await read(r), size = new DataView(b).getUint32(0, true), list = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, size))), out = {}; let at = 4 + size;
  const take = (T, n) => { const a = new T(b, at, n); at += (n * T.BYTES_PER_ELEMENT + 3) & ~3; return a; };
  for (const h of list) {
    const g = new THREE.BufferGeometry(), p = take(Uint16Array, h.n * 3), n = take(Int8Array, h.n * 3), c = take(Uint8Array, h.n * 4), k = take(Uint8Array, h.n), P = new Float32Array(h.n * 3), N = new Float32Array(h.n * 3), C = new Float32Array(h.n * 3);
    for (let i = 0; i < h.n; i++) { const a = (c[i * 4 + 3] / 255) ** 2 * .8 + .2; for (let j = 0; j < 3; j++) { P[i * 3 + j] = h.lo[j] + p[i * 3 + j] / 65535 * h.size; N[i * 3 + j] = n[i * 3 + j] / 127; C[i * 3 + j] = (c[i * 4 + j] / 255) ** 2 * a; } }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('kind', new THREE.BufferAttribute(Float32Array.from(k), 1));
    if (h.skin) { g.setAttribute('skinIndex', new THREE.BufferAttribute(Uint16Array.from(take(Uint8Array, h.n * 4)), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(Float32Array.from(take(Uint8Array, h.n * 4), (v) => v / 255), 4)); }
    g.setIndex(new THREE.BufferAttribute(take(h.big ? Uint32Array : Uint16Array, h.tri * 3), 1)); g.userData.bones = h.bones; out[h.name] = g;
  }
  return out;
}
