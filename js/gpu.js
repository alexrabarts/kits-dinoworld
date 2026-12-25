// Draws the game with WebGPU. The shaders in the other files are GLSL. This file reads that GLSL and builds three.js shader nodes from it, which become WGSL.
// It knows only the part of GLSL that the game uses, and stops with an error for anything else.
import * as THREE from 'three';
import * as G from 'three/webgpu';
const T = G.TSL;

export let renderer = null;
export async function start(canvas) {
  if (!await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' })) throw new Error('no graphics adapter');
  renderer = new G.WebGPURenderer({ canvas, antialias: false, depth: false, powerPreference: 'high-performance' }); await renderer.init();
  if (!renderer.backend.isWebGPUBackend) throw new Error('no WebGPU device'); renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // the last pass writes the final colours itself
}

// ---------- Read GLSL ----------
const TYPES = new Set(['void', 'float', 'int', 'bool', 'vec2', 'vec3', 'vec4', 'mat2', 'mat3', 'mat4', 'sampler2D', 'sampler2DArray']);
const PREC = { '||': 1, '&&': 2, '==': 3, '!=': 3, '<': 4, '>': 4, '<=': 4, '>=': 4, '+': 5, '-': 5, '*': 6, '/': 6 };
class Reader {
  constructor(s) { this.t = s.replace(/\/\*[^]*?\*\/|\/\/.*/g, ' ').match(/(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?|[A-Za-z_]\w*|[-+*/]=|\+\+|--|&&|\|\||[<>=!]=|\S/g) || []; this.i = 0; }
  get p() { return this.t[this.i]; }
  eat(x) { if (this.p === x) { this.i++; return true; } return false; }
  need(x) { if (!this.eat(x)) throw new Error(`GLSL: expected ${x} but found ${this.t.slice(Math.max(0, this.i - 8), this.i + 4).join(' ')}`); }
  next() { return this.t[this.i++]; }
  expr() { // assignment, then ?:, then the rest
    const a = this.tern(), op = this.p; if (/^[-+*/]?=$/.test(op || '')) { this.i++; return { k: 'set', op: op[0] === '=' ? '' : op[0], a, b: this.expr() }; } return a; }
  tern() { const c = this.bin(1); if (!this.eat('?')) return c; const a = this.expr(); this.need(':'); return { k: 'sel', c, a, b: this.expr() }; }
  bin(m) { let a = this.un(); for (;;) { const q = PREC[this.p]; if (!q || q < m) return a; const op = this.next(); a = { k: 'bin', op, a, b: this.bin(q + 1) }; } }
  un() { if (this.eat('-')) return { k: 'neg', a: this.un() }; if (this.eat('+')) return this.un(); if (this.eat('!')) return { k: 'not', a: this.un() }; if (this.p === '++' || this.p === '--') { const op = this.next()[0]; return { k: 'set', op, a: this.un(), b: { k: 'num', v: 1 } }; } return this.post(); }
  post() { let a; const t = this.next(); if (t === '(') { a = this.expr(); this.need(')'); } else if (/^[\d.]/.test(t)) a = { k: 'num', v: +t }; else if (t === 'true' || t === 'false') a = { k: 'num', v: t === 'true' }; else if (/^\w/.test(t || '')) { if (this.eat('(')) { const args = []; if (!this.eat(')')) { do args.push(this.expr()); while (this.eat(',')); this.need(')'); } a = { k: 'call', f: t, args }; } else a = { k: 'id', n: t }; } else throw new Error(`GLSL: unexpected ${t} in ${this.t.slice(Math.max(0, this.i - 9), this.i + 4).join(' ')}`);
    for (;;) { if (this.eat('.')) a = { k: 'dot', a, m: this.next() }; else if (this.eat('[')) { a = { k: 'at', a, i: this.expr() }; this.need(']'); } else if (this.p === '++' || this.p === '--') a = { k: 'set', op: this.next()[0], a, b: { k: 'num', v: 1 } }; else return a; } }
  decl() { const c = this.eat('const'), type = this.next(), l = []; do { const n = this.next(); l.push({ n, e: this.eat('=') ? this.expr() : null }); } while (this.eat(',')); this.need(';'); return { k: 'decl', c, type, l }; }
  body() { const s = this.stmt(); return s.k === 'block' ? s.l : [s]; }
  stmt() {
    if (this.eat('{')) { const l = []; while (!this.eat('}')) l.push(this.stmt()); return { k: 'block', l }; } if (this.eat(';')) return { k: 'block', l: [] };
    if (this.eat('if')) { this.need('('); const c = this.expr(); this.need(')'); const a = this.body(); return { k: 'if', c, a, b: this.eat('else') ? this.body() : [] }; }
    if (this.eat('for')) { this.need('('); this.need('int'); const n = this.next(); this.need('='); const from = this.expr(); this.need(';'); this.next(); const op = this.next(), to = this.expr(); this.need(';'); this.expr(); this.need(')'); return { k: 'for', n, from, op, to, l: this.body() }; }
    if (this.eat('return')) { const e = this.p === ';' ? null : this.expr(); this.need(';'); return { k: 'return', e }; } for (const w of ['continue', 'discard']) if (this.eat(w)) { this.need(';'); return { k: w }; }
    if (this.p === 'const' || (TYPES.has(this.p) && /^[A-Za-z_]/.test(this.t[this.i + 1]))) return this.decl(); const e = this.expr(); this.need(';'); return { k: 'do', e }; }
  file() { // uniforms, varyings, attributes and functions
    const o = { uniform: {}, varying: {}, attribute: {}, fn: {} }; while (this.i < this.t.length) { if (this.eat(';')) continue; const q = this.p; if (o[q] && q !== 'fn') { this.i++; const ty = this.next(); do o[q][this.next()] = ty; while (this.eat(',')); this.need(';'); continue; }
      const i0 = this.i, ret = this.next(), n = this.next(); if (!TYPES.has(ret)) throw new Error(`GLSL: unknown type ${ret}`); this.need('('); const ps = []; while (!this.eat(')')) { this.eat(','); ps.push({ type: this.next(), n: this.next() }); } const l = this.stmt().l; o.fn[n] = { ret, n, ps, l, text: this.t.slice(i0, this.i).join(' ') }; } return o; }
}
const files = new Map(), file = (s) => { if (!files.has(s)) files.set(s, new Reader(s).file()); return files.get(s); };
const bits = new Map(), lines = (s) => { if (!bits.has(s)) { const r = new Reader(s), l = []; while (r.i < r.t.length) l.push(r.stmt()); bits.set(s, l); } return bits.get(s); };
const join = (...s) => s.filter(Boolean).map(file).reduce((a, b) => { for (const k in a) Object.assign(a[k], b[k]); return a; }, { uniform: {}, varying: {}, attribute: {}, fn: {} });

// ---------- Build nodes from it ----------
const num = (v) => typeof v === 'number', N = (v) => (num(v) ? T.float(v) : typeof v === 'boolean' ? T.bool(v) : v);
const MATH = { sin: 1, cos: 1, tan: 1, exp: 1, sqrt: 1, abs: 1, floor: 1, fract: 1, sign: 1, asin: 1, acos: 1 };
const sstep = T.Fn(([a, b, x]) => { const t = x.sub(a).div(b.sub(a)).clamp(0, 1).toVar(); return t.mul(t).mul(T.float(3).sub(t.mul(2))); }).setLayout({ name: 'kit_smooth', type: 'float', inputs: ['a', 'b', 'x'].map((name) => ({ name, type: 'float' })) }); // WGSL does not allow the edges in falling order
const mod = (a, b) => (num(a) && num(b) ? a - b * Math.floor(a / b) : N(a).sub(N(b).mul(N(a).div(b).floor())));
const LONG = { fwidth: 'fwidth', inversesqrt: 'inverseSqrt', dFdx: 'dFdx', dFdy: 'dFdy', normalize: 'normalize', length: 'length', pow: 'pow', min: 'min', max: 'max', clamp: 'clamp', mix: 'mix', step: 'step', dot: 'dot', cross: 'cross', reflect: 'reflect', atan: 'atan', distance: 'distance' };
const DIM = { vec2: 2, vec3: 3, vec4: 4 }, OPS = { '+': ['add', (a, b) => a + b], '-': ['sub', (a, b) => a - b], '*': ['mul', (a, b) => a * b], '/': ['div', (a, b) => a / b], '<': ['lessThan', (a, b) => a < b], '>': ['greaterThan', (a, b) => a > b], '<=': ['lessThanEqual', (a, b) => a <= b], '>=': ['greaterThanEqual', (a, b) => a >= b], '==': ['equal', (a, b) => a === b], '!=': ['notEqual', (a, b) => a !== b], '&&': ['and', (a, b) => a && b], '||': ['or', (a, b) => a || b] };
const has = (l, k) => l.some((s) => s.k === k || (s.k === 'if' && (has(s.a, k) || has(s.b, k))) || (s.k === 'block' && has(s.l, k)) || (s.k === 'for' && has(s.l, k)));
const ends = (l) => { const s = l.at(-1); return !!s && (s.k === 'return' || (s.k === 'block' && ends(s.l)) || (s.k === 'if' && s.b.length > 0 && ends(s.a) && ends(s.b))); };
const written = (l, n) => JSON.stringify(l).includes(`"a":{"k":"id","n":"${n}"}`) && new RegExp(`"k":"set","op":"[-+*/]?","a":(\\{"k":"(dot|at)","a":)?\\{"k":"id","n":"${n}"\\}`).test(JSON.stringify(l));
class Shader { // the names that one stage of one shader knows. three.js keeps the code of a function with the uniform names of the shader that made it, so no two shaders may share one
  constructor(src, find, tag) { this.src = src; this.find = find; this.tag = tag; this.made = {}; this.fns = {}; this.ids = 0; }
  look(n) { return n in this.made ? this.made[n] : (this.made[n] = this.find(n)); }
  local(f) { // Does a function read something that only the main function can see? Then it is written out where it is used.
    if (f.local === undefined) { f.local = false; f.local = [...new Set(f.text.match(/[A-Za-z_]\w*/g))].some((w) => w === 'vViewPosition' || w === 'gl_FragCoord' || w === 'gl_PointCoord' || w === 'dFdx' || w === 'fwidth' || (w in this.src.varying && !f.ps.some((p) => p.n === w)) || (w !== f.n && w in this.src.fn && this.local(this.src.fn[w]))); } return f.local; }
  call(n, args) {
    const f = this.src.fn[n]; if (!f) throw new Error(`GLSL: no function ${n}`); if (this.local(f)) return this.inline(f, args);
    const q = this.fns[n] ||= T.Fn((a) => this.inline(f, [...a], true)).setLayout({ name: `${n}_${this.tag}`, type: f.ret, inputs: f.ps.map((p) => ({ name: `p_${p.n}`, type: p.type })) }); return q(...args.map(N)); }
  inline(f, args, own) { const e = new Map(); f.ps.forEach((p, i) => { const v = N(args[i]); e.set(p.n, written(f.l, p.n) || !own ? T[p.type](v).toVar() : v); }); const last = f.l.at(-1), head = f.l.slice(0, -1); head.shared = true; if (last?.k === 'return' && !has(head, 'return')) { this.run(head, e); return N(this.ev(last.e, e)); } const out = T[f.ret](...Array(DIM[f.ret] || 1).fill(0)).toVar(); this.run(f.l, e, out); return out; }
  run(l, up, out) {
    const e = new Map(up); e.up = up; const get = e; for (let i = 0; i < l.length; i++) { const s = l[i]; switch (s.k) {
      case 'decl': for (const d of s.l) { const v = d.e ? this.ev(d.e, get) : null; get.set(d.n, s.c && (num(v) || typeof v === 'boolean') ? v : (v === null ? T[s.type](...Array(DIM[s.type] || 1).fill(0)) : T[s.type](N(v))).toVar()); if (l.shared) up.set(d.n, get.get(d.n)); } break;
      case 'do': this.ev(s.e, get); break; case 'block': if (has(s.l, 'return')) { this.run([...s.l, ...l.slice(i + 1)], get, out); return; } this.run(s.l, get, out); break;
      case 'if': { const c = this.ev(s.c, get), r = has([s], 'return'), rest = r ? l.slice(i + 1) : [], a = [...s.a, ...(r && !ends(s.a) ? rest : [])], b = [...s.b, ...(r && !ends(s.b) ? rest : [])]; if (!c.isNode) this.run(c ? a : b, get, out); else { const q = T.If(c, () => { this.run(a, get, out); }); if (b.length) q.Else(() => { this.run(b, get, out); }); } if (r) return; break; }
      case 'for': { const name = `${s.n}${this.tag}${this.ids++}`; T.Loop({ start: T.int(this.ev(s.from, get)), end: T.int(this.ev(s.to, get)), type: 'int', condition: s.op, name }, (o) => { const q = new Map(get); q.set(s.n, o[name]); this.run(s.l, q, out); }); break; }
      case 'return': if (s.e && out) out.assign(N(this.ev(s.e, get))); return; case 'continue': T.Continue(); return; case 'discard': T.Discard(); break; default: throw new Error(`GLSL: ${s.k}`); } } }
  ev(x, e) { switch (x.k) {
    case 'num': return x.v; case 'id': return e.has(x.n) ? e.get(x.n) : this.look(x.n);
    case 'neg': { const a = this.ev(x.a, e); return num(a) ? -a : a.negate(); } case 'not': { const a = this.ev(x.a, e); return a.isNode ? a.not() : !a; }
    case 'bin': { const a = this.ev(x.a, e), b = this.ev(x.b, e), [m, f] = OPS[x.op]; if (!a?.isNode && !b?.isNode) return f(a, b); return N(a)[m](N(b)); }
    case 'sel': { const c = this.ev(x.c, e); if (!c.isNode) return this.ev(c ? x.a : x.b, e); return T.select(c, N(this.ev(x.a, e)), N(this.ev(x.b, e))); }
    case 'dot': { const a = N(this.ev(x.a, e)); return a[x.m]; } case 'at': { const a = this.ev(x.a, e), i = this.ev(x.i, e); return a.kitCols && num(i) ? a.kitCols[i] : a.element(num(i) ? T.uint(i) : i); }
    case 'set': { const a = this.ev(x.a, e); let b = this.ev(x.b, e); if (x.op) b = a[OPS[x.op][0]](N(b)); a.assign(N(b)); return a; }
    case 'call': { const n = x.f; if (/^texture/.test(n) && !(n in this.src.fn)) { const s = this.ev(x.args[0], e), u = this.ev(x.args[1], e); if (s.value.isDepthTexture) return s.load(T.ivec2(u.clamp(0, .9999).mul(s.kitSize))); let t = s.kitArray ? s.sample(u.xy).depth(T.int(u.z.add(.5))) : s.sample(u); if (n === 'textureLod') t = t.level(N(this.ev(x.args[2], e))); return t; }
      const a = x.args.map((q) => this.ev(q, e)); if (n in this.src.fn) return this.call(n, a); if (n === 'float' || n === 'int') return num(a[0]) ? a[0] : T[n](a[0]); if (DIM[n]) return a.length === 1 && num(a[0]) ? T[n](...Array(DIM[n]).fill(a[0])) : a.length === 1 ? T[n](a[0]) : T[n](...a.map(N)); if (/^mat/.test(n)) return T[n](...a.map(N));
      if (n === 'mod') return mod(a[0], a[1]); if (a.every(num) && Math[n]) return Math[n](...a); if (n === 'smoothstep') return sstep(...a.map(N)); if (n === 'inversesqrt') return T.inverseSqrt(N(a[0])); if (MATH[n] || LONG[n]) return T[LONG[n] || n](...a.map(N)); throw new Error(`GLSL: no function ${n}`); }
    default: throw new Error(`GLSL: ${x.k}`); } }
}

// ---------- Uniforms ----------
let U = {}, LIB = ''; const common = {}, shared = (n, u) => { // one value for the whole game, such as the time
  if (!common[n]) { const q = common[n] = T.uniform(u.value).setGroup(T.renderGroup); Object.defineProperty(q, 'value', { get: () => u.value, set() { /* it has one owner */ } }); q.kitShared = true; } return common[n]; };
const blank = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); blank.needsUpdate = true;
const sampler = (n, u, array) => { const k = u === U[n] ? n : null; if (k && common[k]) return common[k]; const q = T.texture(u.value || blank); Object.defineProperty(q, 'value', { get: () => u.value || blank, set() { /* it has one owner */ } }); q.kitArray = array; const wh = new THREE.Vector2(); q.kitSize = T.uniform(wh).onRenderUpdate(() => { const i = u.value?.image; return i ? wh.set(i.width, i.height) : wh; }); q.kitShared = !!k; if (k) common[k] = q; return q; };
const own = (n, u) => T.uniform(u.value).onObjectUpdate(({ object }) => object.material.kit?.[n]?.value); // each material has its own value, but they share one shader
const uniformOf = (src, us, n) => { const ty = src.uniform[n], u = us?.[n] || U[n]; if (!u) throw new Error(`GLSL: uniform ${n} has no value`); return /^sampler/.test(ty) ? sampler(n, u, ty === 'sampler2DArray') : u === U[n] ? shared(n, u) : own(n, u); };
const inst = () => { const c = [0, 1, 2, 3].map((i) => T.attribute(`iM${i}`, 'vec4')), m = T.mat4(...c); m.kitCols = c; return m; };
const VERTEX = { position: () => T.positionGeometry, normal: () => T.normalGeometry, uv: () => T.attribute('uv', 'vec2'), color: () => T.attribute('color', 'vec3'), instanceMatrix: inst, instanceColor: () => T.attribute('iC', 'vec3'), modelMatrix: () => T.modelWorldMatrix, modelViewMatrix: () => T.modelViewMatrix, viewMatrix: () => T.cameraViewMatrix, projectionMatrix: () => T.cameraProjectionMatrix, cameraPosition: () => T.cameraPosition, normalMatrix: () => T.modelNormalMatrix };
const FRAGMENT = { viewMatrix: VERTEX.viewMatrix, cameraPosition: VERTEX.cameraPosition, vObj: () => T.positionGeometry, wPos: () => T.positionWorld, vViewPosition: () => T.positionView.negate(), vNormal: () => T.normalViewGeometry, vColor: () => T.varying(T.attribute('color', 'vec3')), vMapUv: () => T.uv(), diffuseColor: () => T.diffuseColor, gl_FragCoord: () => T.vec4(T.screenCoordinate.xy, 0, 1) };
const names = (src, us, table) => (n) => { if (n in src.uniform) return uniformOf(src, us, n); if (n in src.varying) return T.varyingProperty(src.varying[n], `kv_${n}`); if (n in src.attribute) return T.attribute(n, src.attribute[n]); if (table[n]) return table[n](); throw new Error(`GLSL: unknown name ${n}`); };

// ---------- Lit materials ----------
export function setup(u, lib) { U = u; LIB = lib; }
const parts = new Map();
const kind = (Base) => class extends Base {
  customProgramCacheKey() { return `kit${this.kitKey}`; }
  setupDiffuseColor(b) {
    super.setupDiffuseColor(b); if (b.geometry.hasAttribute('iC')) T.diffuseColor.rgb.mulAssign(T.varying(T.attribute('iC', 'vec3'))); const o = this.kitCode, src = join(LIB, o.fpars), s = new Shader(src, names(src, this.kit, FRAGMENT), 'f'), e = new Map(), go = (t) => { if (t) { const l = lines(t); l.shared = true; s.run(l, e); } };
    e.set('normal', T.vec3(0).toVar()); e.set('roughnessFactor', T.float(T.materialRoughness).toVar()); e.set('metalnessFactor', T.float(T.materialMetalness).toVar()); e.set('totalEmissiveRadiance', T.vec3(0).toVar()); b.context.kit = { s, e, go }; // the parts of one shader share their variables
    go(o.color); go('diffuseColor.rgb*=1.-.35*smoothstep(.45,.0,wPos.y)*smoothstep(-.6,.0,wPos.y);');
    let n = T.normalViewGeometry; if (this.side === THREE.DoubleSide && !this.flatShading) n = n.mul(T.faceDirection); else if (this.side === THREE.BackSide) n = n.negate(); e.get('normal').assign(n); go(o.normal); go(o.emis); }
  setupNormal(b) { return b.context.kit.e.get('normal'); }
  setupVariants(b) { const { e } = b.context.kit; this.roughnessNode = e.get('roughnessFactor'); this.metalnessNode = e.get('metalnessFactor'); super.setupVariants(b); this.roughnessNode = this.metalnessNode = null; }
  setupLighting(b) { this.emissiveNode = b.context.kit.e.get('totalEmissiveRadiance'); const r = super.setupLighting(b); this.emissiveNode = null; return r; }
  setupOutput(b, out) { const { e, go } = b.context.kit, c = out.toVar(); e.set('outgoingLight', c.rgb.toVar());
    go('float nd=clamp(dot(normal,normalize(vViewPosition)),0.,1.);float rf=pow(1.-nd,3.);float upk=.4+.6*clamp((vec4(normal,0.)*viewMatrix).y+.4,0.,1.);outgoingLight+=rf*upk*mix(vec3(.3,.26,.2)*uTint*diffuseColor.rgb*2.,uLight*.35,smoothstep(.0,-.8,wPos.y));'); go(this.kitCode.rim); go('outgoingLight=waterFog(outgoingLight,wPos);'); return super.setupOutput(b, T.vec4(e.get('outgoingLight'), c.a)); }
};
const Standard = kind(G.MeshStandardNodeMaterial), Physical = kind(G.MeshPhysicalNodeMaterial);
function place(o, us) { // moves each point, then puts it where its copy stands
  const src = join('uniform float uTime;', o.vpars), l = lines(o.vert || ''); return T.Fn((b) => { const s = new Shader(src, names(src, us, VERTEX), 'v'), t = T.positionGeometry.toVar(); s.run(l, new Map([['transformed', t]])); if (b.object.isSkinnedMesh) return T.positionLocal.add(t.sub(T.positionGeometry)); if (!b.geometry.hasAttribute('iM0')) return t;
    const m = inst(), c = m.kitCols.map((q) => q.xyz), n = T.normalLocal.div(T.vec3(c[0].dot(c[0]), c[1].dot(c[1]), c[2].dot(c[2]))).toVar(); T.normalLocal.assign(c[0].mul(n.x).add(c[1].mul(n.y)).add(c[2].mul(n.z))); return c[0].mul(t.x).add(c[1].mul(t.y)).add(c[2].mul(t.z)).add(c[3]); })(); }
export function lit(mat, o) {
  const m = new (mat.isMeshPhysicalMaterial ? Physical : Standard)(); for (const k in mat) if (!/^(uuid|type|id|version|onBefore|customProgram)/.test(k) && typeof mat[k] !== 'function') m[k] = mat[k];
  const key = JSON.stringify([o.vpars, o.vert, o.fpars, o.color, o.normal, o.emis, o.rim]); if (!parts.has(key)) parts.set(key, { id: parts.size, place: place(o, o.uniforms) }); const p = parts.get(key); m.kitKey = `${m.type}${p.id}`; m.kitCode = o; m.kit = o.uniforms || {}; m.positionNode = p.place; return m; }
export function sunlight(sun) { // cloud shade on land, and moving light under water
  const src = join(LIB), rgb = T.uniform(new THREE.Color()).setGroup(T.renderGroup), c = new THREE.Color(); Object.defineProperty(rgb, 'value', { get: () => c.copy(sun.color).multiplyScalar(sun.intensity), set() { /* it follows the sun */ } });
  sun.colorNode = T.Fn(() => { const s = new Shader(src, names(src, null, FRAGMENT), 's'), e = new Map([['k', T.float(1).toVar()]]); s.run(lines('float un=smoothstep(.05,-.4,wPos.y);float cl=.62+.5*smoothstep(.32,.6,fbm(wPos.xz*.014+uTime*.012));k=mix(cl,.42+caustic(wPos,0.)*3.,un);'), e); return rgb.mul(e.get('k')); })(); sun.shadow.autoUpdate = false; }

// ---------- Unlit shaders ----------
class Plain extends G.NodeMaterial { customProgramCacheKey() { return `kit${this.kitKey}`; } }
export function shader(o) {
  const m = new Plain(), { vertexShader: vs, fragmentShader: fs, uniforms = {}, ...rest } = o; Object.assign(m, rest); m.lights = m.fog = false; m.uniforms = m.kit = uniforms;
  const key = vs + fs; let p = parts.get(key); if (!p) { const us = Object.fromEntries(Object.entries(uniforms)), v = join(vs), f = join(fs); p = { id: parts.size }; parts.set(key, p); const dot = /gl_PointSize/.test(vs);
    p.v = T.Fn(() => { const s = new Shader(v, names(v, us, VERTEX), 'v'), pos = T.vec4(0, 0, 0, 1).toVar(), size = T.float(1).toVar(); s.run(v.fn.main.l, new Map([['gl_Position', pos], ['gl_PointSize', size]])); if (dot) { const c = T.attribute('corner', 'vec2'); T.varyingProperty('vec2', 'kv_pc').assign(T.vec2(c.x.add(.5), T.float(.5).sub(c.y))); pos.xy.addAssign(c.mul(size).mul(2).div(T.screenSize).mul(pos.w)); } return pos; })();
    p.f = T.Fn(() => { const s = new Shader(f, names(f, us, { ...FRAGMENT, gl_PointCoord: () => T.varyingProperty('vec2', 'kv_pc') }), 'f'), c = T.vec4(0).toVar(); s.run(f.fn.main.l, new Map([['gl_FragColor', c]])); return c; })(); }
  m.kitKey = `s${p.id}`; m.vertexNode = p.v; m.fragmentNode = p.f; return m; }

// ---------- Many copies of one thing ----------
export class Instances extends THREE.Mesh {
  constructor(g, mat, n) { const q = new THREE.InstancedBufferGeometry(); q.index = g.index; for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); super(q, mat); this.count = n; this.kitG = g; const a = new Float32Array(n * 16), b = new THREE.InstancedInterleavedBuffer(a, 16); for (let i = 0; i < 4; i++) q.setAttribute(`iM${i}`, new THREE.InterleavedBufferAttribute(b, 4, i * 4)); this.instanceMatrix = { array: a, setUsage: (u) => b.setUsage(u), set needsUpdate(v) { if (v) b.needsUpdate = true; } }; this.boundingSphere = null; }
  get count() { return this.geometry.instanceCount; } set count(n) { this.geometry.instanceCount = n; }
  setMatrixAt(i, m) { m.toArray(this.instanceMatrix.array, i * 16); } getMatrixAt(i, m) { m.fromArray(this.instanceMatrix.array, i * 16); }
  setColorAt(i, c) { if (!this.kitTint) { this.kitTint = new THREE.InstancedBufferAttribute(new Float32Array(this.count * 3).fill(1), 3); this.geometry.setAttribute('iC', this.kitTint); } c.toArray(this.kitTint.array, i * 3); }
  computeBoundingSphere() { const g = this.kitG, s = new THREE.Sphere(), m = new THREE.Matrix4(); if (!g.boundingSphere) g.computeBoundingSphere(); this.boundingSphere = new THREE.Sphere().makeEmpty(); for (let i = 0; i < this.count; i++) { this.getMatrixAt(i, m); this.boundingSphere.union(s.copy(g.boundingSphere).applyMatrix4(m)); } }
}
export function points(g, mat) { // WebGPU has no big points, so each one is a small square that faces the camera
  const q = new THREE.InstancedBufferGeometry(); for (const k in g.attributes) { const a = g.attributes[k], b = new THREE.InstancedBufferAttribute(a.array, a.itemSize); b.setUsage(a.usage); g.setAttribute(k, b); q.setAttribute(k, b); } q.instanceCount = g.attributes.position.count; q.setAttribute('corner', new THREE.BufferAttribute(new Float32Array([-.5, -.5, .5, -.5, .5, .5, -.5, .5]), 2)); q.setIndex([0, 1, 2, 0, 2, 3]); const m = new THREE.Mesh(q, mat); m.frustumCulled = false; return m; }
export const PMREM = G.PMREMGenerator;
export function compile(scene, cam, rt) { // compileAsync takes the depth setting from the canvas and not from the target
  renderer.setRenderTarget(rt); renderer.depth = true; const p = renderer.compileAsync(scene, cam); renderer.depth = false; renderer.setRenderTarget(null); return p; }
export const shade = (sun) => { renderer._nodes.nodeFrame.update(); sun.shadow.needsUpdate = true; }; // three.js draws a shadow only once for each frame number
export const wait = () => renderer.backend.device.queue.onSubmittedWorkDone();
