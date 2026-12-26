// Surface textures. They are pictures in tex/, which tex/bake.js drew. The game does not draw them itself: a slow graphics chip can drop a heavy step,
// and a picture that only the chip holds is gone after the chip resets. The ground was then black. Now the numbers stay in memory, and the chip gets them again.
// uTA holds colour (as a square root) and height. uTN holds slope, shade in the gaps, and roughness. Each material is one layer, and every layer tiles.
import * as THREE from 'three';
import { FLAT, GPU, shader, target } from './gfx.js';
import { get } from './model.js';
import { U } from './water.js';

export const TEX = { grass: 0, litter: 1, sand: 2, rock: 3, bark: 4, scales: 5, ripple: 6 };
// The mean of each layer as it must be: colour and height, then slope, shade and roughness. The last one is the leaf picture.
const MEAN = [[[76, 90, 39, 86], [116, 93, 67, 61], [203, 180, 143, 62], [137, 130, 116, 118], [155, 143, 132, 147], [203, 203, 203, 152], [180, 180, 180, 192]], [[128, 128, 150, 199], [127, 127, 122, 235], [128, 127, 140, 222], [128, 127, 236, 210], [128, 128, 204, 212], [128, 128, 230, 122], [128, 128, 255, 3]]], LEAF = [155, 149, 144, 154];
const n = MEAN[0].length, small = matchMedia('(pointer:coarse)').matches, pause = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
export const report = { tries: [] }; // what the guard found, for ?check

// ---------- From the internet to memory ----------
async function picture(name) { const b = new Blob([await get(`../tex/${name}.webp`)], { type: 'image/webp' }); try { return await createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); } catch { const i = new Image(), u = URL.createObjectURL(b); i.src = u; await i.decode(); URL.revokeObjectURL(u); return i; } }
// Fill the channels from `at` on, for each layer. An old tablet can give an empty picture when its memory is full, so the mean must be right too.
async function unpack(pic, out, S, count, at, k, mean) {
  for (let turn = 0; turn < 3; turn++) { if (turn) await pause(400 * turn); const e = document.createElement('canvas'); e.width = e.height = S; const x = e.getContext('2d', { willReadFrequently: true }); let good = !!x;
    for (let i = 0; i < count && good; i++) { x.drawImage(pic, 0, i * S, S, S, 0, 0, S, S); const d = x.getImageData(0, 0, S, S).data, o = i * S * S * 4, sum = [0, 0, 0]; for (let p = 0; p < d.length; p += 4) for (let c = 0; c < k; c++) { const v = d[p + c]; out[o + p + at + c] = v; sum[c] += v; } good = sum.slice(0, k).every((v, c) => Math.abs(v / (S * S) - mean[i][at + c]) < 12); }
    e.width = e.height = 0; if (good) return; }
  console.warn('a texture could not be read, so it gets one flat colour'); for (let i = 0; i < count; i++) for (let p = 0, o = i * S * S * 4; p < S * S * 4; p += 4) for (let c = at; c < at + k; c++) out[o + p + c] = mean[i][c]; }
async function load(S) {
  const A = new Uint8Array(S * S * 4 * n), N = new Uint8Array(S * S * 4 * n), L = new Uint8Array(1024 * 1024 * 4), jobs = [['a', A, 0, 3], ['b', A, 3, 1], ['nx', N, 0, 1], ['ny', N, 1, 1], ['ns', N, 2, 1], ['nr', N, 3, 1]].map(([f, out, at, k]) => [picture(f + S), out, S, n, at, k, MEAN[out === A ? 0 : 1]]); jobs.push([picture('leaf'), L, 1024, 1, 0, 3, [LEAF]], [picture('leafa'), L, 1024, 1, 3, 1, [LEAF]]);
  const pics = await Promise.all(jobs.map((j) => j[0])); for (const [i, j] of jobs.entries()) { await unpack(pics[i], ...j.slice(1)); pics[i].close?.(); } return { S, A, N, L }; }
const coming = load(small ? 512 : 1024); coming.catch(() => {}); // it starts at once, next to the models

// ---------- From memory to the graphics chip ----------
let all = null; // [colour, slope, leaf]
export async function makeTextures(r) {
  if (!small) window.loading?.more(); const { S, A, N, L } = await coming, set = (t, wrap) => { t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = wrap; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = Math.min(small ? 4 : 8, r.capabilities?.getMaxAnisotropy?.() ?? 8); t.needsUpdate = true; return t; };
  all = [set(new THREE.DataArrayTexture(A, S, S, n), THREE.RepeatWrapping), set(new THREE.DataArrayTexture(N, S, S, n), THREE.RepeatWrapping), set(new THREE.DataTexture(L, 1024, 1024), THREE.ClampToEdgeWrapping)];
  U.uTA.value = all[0]; U.uTN.value = all[1]; await guard(r); return all[2]; }

// Read the mean of each layer back from the chip: near, from the full picture, and far, from its smallest copy. The chip itself picks the copy: far points lie one whole picture apart.
// After the layers comes the leaf picture, and then a grey control. When the control is wrong, the check failed and not the textures, so nothing changes.
const W = 64; // WebGPU reads back rows of 256 bytes
async function measure(r) {
  const m = shader({ uniforms: { a: { value: all[0] }, b: { value: all[1] }, l: { value: all[2] } }, vertexShader: FLAT, side: THREE.DoubleSide, depthTest: false, fragmentShader: `${GPU ? '' : 'precision highp sampler2DArray;'}uniform sampler2DArray a,b;uniform sampler2D l;void main(){vec2 g=floor(gl_FragCoord.xy);vec3 c=vec3(0.);float k=min(g.x,${n - 1}.),m=g.y<2.?1.:0.;
    for(int i=0;i<256;i++){vec2 u=mix(vec2(.5)+g,fract(float(i)*vec2(.7548777,.5698403)),m);vec3 p=texture(a,vec3(u,k)).rgb,q=texture(b,vec3(u,k)).rgb,t=texture2D(l,u).rgb;c+=g.x>${n + .5}?vec3(.25,.5,.75):g.x>${n - .5}?t:mod(g.y,2.)<.5?p:q;}gl_FragColor=vec4(c/256.,1.);}` });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), sc = new THREE.Scene(), rt = target(W, 4, { depthBuffer: false }), buf = new Uint8Array(W * 16); q.frustumCulled = false; sc.add(q); let o;
  try { r.setRenderTarget(rt); r.render(sc, new THREE.OrthographicCamera()); r.setRenderTarget(null); o = GPU ? await r.readRenderTargetPixelsAsync(rt, 0, 0, W, 4) : await r.readRenderTargetPixelsAsync(rt, 0, 0, W, 4, buf); } finally { m.dispose(); q.geometry.dispose(); rt.dispose(); }
  if (o.length < W * 16 || [64, 128, 191].some((v, c) => Math.abs(o[(n + 1) * 4 + c] - v) > 3)) throw new Error('the control is wrong');
  const row = (y) => Array.from({ length: n + 1 }, (_, k) => [...o.slice((y * W + k) * 4, (y * W + k) * 4 + 3)]), wrong = (y) => row(y).flatMap((v, k) => (v.some((x, e) => Math.abs(x - (k === n ? LEAF : MEAN[y % 2][k])[e]) > 20) ? [k] : [])); return { near: [...new Set([...wrong(0), ...wrong(1)])], far: [...new Set([...wrong(2), ...wrong(3)])], mean: [0, 1, 2, 3].map(row) };
}
const half = (t) => { const { data, width: w, height: h, depth = 1 } = t.image, s = w / 2, out = new Uint8Array(s * s * 4 * depth); for (let k = 0, o = 0; k < depth; k++) for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) for (let c = 0; c < 4; c++) { const p = (k * w * h + y * w + x) * 4 + c; out[o++] = (data[p] + data[p + 4] + data[p + w * 4] + data[p + w * 4 + 4]) >> 2; } t.image = { ...t.image, data: out, width: s, height: s }; };
let busy = null; export const gone = (r) => !GPU && r.getContext().isContextLost();
// Make sure that the chip holds the right pictures. Send wrong ones again, then without the far copies, and then smaller.
export function guard(r) { return (busy ||= mend(r).catch((e) => { console.warn('the textures could not be checked:', e.message); }).finally(() => { busy = null; })); }
async function mend(r) {
  for (let turn = 0; turn < 5 && all && !gone(r); turn++) { const d = await measure(r), mips = all[0].generateMipmaps; if (gone(r)) return; report.tries.push({ size: all[0].image.width, mips, ...d }); if (report.tries.length > 6) report.tries.splice(1, 1); if (!d.near.length && (!mips || !d.far.length)) return;
    console.warn('sending the textures again:', JSON.stringify({ near: d.near, far: d.far })); for (const t of all) { if (GPU) { t.needsUpdate = true; continue; } /* WebGPU cannot change a texture that a frame still uses */ t.dispose(); if (turn && !d.near.length) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; } else if (turn > 1 && t.image.width > 256) half(t); t.needsUpdate = true; } await pause(150 * turn); }
}
export const TEXLIB = /* glsl */`
uniform sampler2DArray uTA,uTN;
vec4 tA(float k,vec2 u){vec4 t=texture(uTA,vec3(u,k));t.rgb*=t.rgb;return t;}
vec4 tN(float k,vec2 u){vec4 t=texture(uTN,vec3(u,k));t.xy=t.xy*2.-1.;return t;}
vec3 toW(vec3 n){return normalize((vec4(n,0.)*viewMatrix).xyz);}
vec3 toV(vec3 n){return (viewMatrix*vec4(n,0.)).xyz;}
vec3 triW(vec3 n){vec3 w=pow(abs(n),vec3(5.));return w/(w.x+w.y+w.z);}
vec4 triA(float k,vec3 p,vec3 n){vec3 w=triW(n);return tA(k,p.zy)*w.x+tA(k,p.xz)*w.y+tA(k,p.xy)*w.z;}
vec4 triN(float k,vec3 p,vec3 n){vec3 w=triW(n);vec4 a=tN(k,p.zy),b=tN(k,p.xz),c=tN(k,p.xy);return vec4(vec3(0.,a.y,a.x)*w.x+vec3(b.x,0.,b.y)*w.y+vec3(c.xy,0.)*w.z,a.z*w.x+b.z*w.y+c.z*w.z);}
vec3 bend(vec3 n,vec2 u,vec2 s){vec3 a=dFdx(-vViewPosition),b=dFdy(-vViewPosition),p=cross(b,n),q=cross(n,a);vec2 x=dFdx(u),y=dFdy(u);vec3 T=p*x.x+q*y.x,B=p*x.y+q*y.y;float m=max(dot(T,T),dot(B,B));return m>0.?normalize(n+(T*s.x+B*s.y)*inversesqrt(m)):n;}`;
