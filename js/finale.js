// What happens when the dino book is full: the parade, the volcano cave, the secret egg, and more things to zap.
import * as THREE from 'three';
import { points, shader } from './gfx.js';
import { V, merge, tint, ball, rod, cone, blob, fbm, lerp, clamp, damp, smooth, rng } from './geo.js';
import { uw } from './water.js';
import { CAVE, START } from './world.js';
import { VOLCANO } from './map.js';
import { KEYS, SPECIES } from './beasts.js';

const TAU = Math.PI * 2, glow = (k) => ({ emis: `totalEmissiveRadiance+=max(diffuseColor.rgb-.75,0.)*(1.+.5*sin(uTime*2.5+vObj.x*3.+vObj.y*2.))*${k.toFixed(2)};` });
export const HUES = [[1, .25, .35], [1, .6, .1], [1, .9, .25], [.35, 1, .4], [.25, .8, 1], [.75, .45, 1]];

// Fireworks move on the graphics card: each point knows only its start, its speed and its birth time.
export class Fireworks {
  constructor(scene, px, n = 1800) {
    this.n = n; this.i = 0; this.t = 0; const g = this.g = new THREE.BufferGeometry(); this.a = {};
    for (const [k, s] of [['position', 3], ['vel', 3], ['col', 3], ['dat', 3]]) { this.a[k] = new THREE.BufferAttribute(new Float32Array(n * s), s).setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, this.a[k]); }
    this.a.dat.array.fill(-99); this.u = { uT: { value: 0 }, uPx: px };
    this.m = points(g, shader({ uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute vec3 vel,col,dat;uniform float uT,uPx;varying vec3 vC;void main(){float t=uT-dat.x,q=t/dat.y;float on=step(0.,t)*step(q,1.);vec3 p=position+vel*(1.-exp(-1.7*t))/1.7;p.y-=dat.z*t*t*.9;vec4 v=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=on*clamp(uPx*dat.z*1.5/-v.z,2.5,60.);vC=col*(1.-q)*(1.6+.9*sin(t*30.+position.x+vel.y*9.));}',
      fragmentShader: 'varying vec3 vC;void main(){float r=length(gl_PointCoord*2.-1.);if(r>1.)discard;gl_FragColor=vec4(vC*pow(max(1.-r,0.),1.6)*2.2,1.);}' })); this.m.frustumCulled = false; this.m.renderOrder = 6; this.m.visible = false; scene.add(this.m);
  }
  pop(p, size = 30, count = 110) {
    const c = HUES[Math.floor(Math.random() * 6)], c2 = Math.random() < .4 ? HUES[Math.floor(Math.random() * 6)] : c, { position, vel, col, dat } = this.a; this.m.visible = true; this.last = this.t;
    for (let j = 0; j < count; j++) { const i = this.i = (this.i + 1) % this.n, d = V(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize().multiplyScalar(size * (j % 3 ? 1.6 : .9) * (.9 + Math.random() * .2)); position.setXYZ(i, p.x, p.y, p.z); vel.setXYZ(i, d.x, d.y, d.z); col.setXYZ(i, ...(j % 3 ? c : c2)); dat.setXYZ(i, this.t, 1.6 + Math.random() * 1.2, size * .045); }
    for (const k in this.a) this.a[k].needsUpdate = true;
  }
  update(dt) { this.t += dt; this.u.uT.value = this.t; if (this.t - (this.last ?? -9) > 4) this.m.visible = false; }
}

// ---------- The parade ----------
const LAND = KEYS.filter((k) => SPECIES[k].kind === 'land'), AIR = KEYS.filter((k) => SPECIES[k].kind === 'air'), SEA = KEYS.filter((k) => SPECIES[k].kind === 'sea'); // the megalodon is last in SPECIES
const ORDER = [...LAND, ...AIR, ...SEA], INTRO = 5, EACH = 2.7, OUT = INTRO + ORDER.length * EACH, END = OUT + 9.5, WALK = 2.2;
export class Parade {
  constructor(g, sparks) { this.g = g; this.sparks = sparks; this.on = false; this.focus = V(); this.off = {}; this.side = {}; const e = [2, 2]; LAND.forEach((k, i) => { const r = SPECIES[k].rad * (SPECIES[k].k || 1) + .7, s = e[0] <= e[1] ? 0 : 1; e[s] += r; this.side[k] = (s ? 1 : -1) * e[s]; e[s] += r; }); let x = 0; for (const k of LAND) { const L = SPECIES[k].len * (SPECIES[k].k || 1); x += L * .55; this.off[k] = x; x += L * .5 + 2.5; } }
  start(done) {
    const g = this.g; this.on = true; this.t = 0; this.at = -1; this.done = done; this.fw = 0; this.crowned = false; this.keep = g.beasts.map((b) => ({ p: b.pos.clone(), y: b.yaw, h: b.homeP.clone() })); this.cast = ORDER.map((k) => g.beasts.find((b) => b.key === k)); this.cut = true;
    const x = START.x + (g.net?.id || 0) * 1.5, z = g.world.coast(x) - 4; g.pos.set(x, g.world.height(x, z), z); g.yaw = g.cyaw = Math.PI; g.speed = g.vy = g.pitch = 0; g.swim = g.air = false; g.cine = { show: true, b: { pos: this.focus }, t: 0, len: 1e9 };
    this.on2 = null; g.shout('You filled the dino book!', 'Every kind of animal is your friend', 4400); g.audio.win(); g.audio.say('You filled the whole dino book! Every animal is your friend! Here comes the great dinosaur parade!');
  }
  stop() { if (!this.on) return; const g = this.g; this.on = false; g.beasts.forEach((b, i) => { const k = this.keep[i]; b.pos.copy(k.p); b.yaw = k.y; b.homeP.copy(k.h); b.to.copy(k.p); b.pitch = b.roll = b.speed = b.happy = 0; b.set('roam'); }); g.cine = null; g.safe = 3; g.snap(); this.done(); }
  update(dt) {
    const g = this.g, w = g.world, t = this.t += dt, at = t < INTRO ? -1 : Math.min(ORDER.length, Math.floor((t - INTRO) / EACH)); const T = Math.min(t, INTRO + LAND.length * EACH);
    if (at !== this.at) { const side = (i) => (i < 0 ? 0 : i < LAND.length ? 1 : i < LAND.length + AIR.length ? 2 : i < ORDER.length ? 3 : 4); this.cut = side(at) !== side(this.at); this.at = at;
      if (at >= 0 && at < ORDER.length) { const o = SPECIES[ORDER[at]]; g.shout(o.name, '', EACH * 1000 - 300); g.audio.say(`${o.name}!`); g.audio.roar(o.roar); }
      else if (at === ORDER.length) { g.shout('Dino Master!', 'A gold crown for the best friend a dinosaur ever had', 8500); g.audio.win(); g.audio.say('You are the Dino Master! Here is your golden crown!'); g.hero.wave = 8; } }
    if (at === ORDER.length && t > OUT + 1 && !this.crowned) { this.crowned = true; g.hero.crown.visible = true; g.audio.shell(); g.fx.burst(g.pos.clone().add(V(0, 1.4, 0)), 50, { kind: 1, col: [1, .8, .2], size: .5, spd: 4 }); }
    this.fw -= dt; if (this.fw < 0) { this.fw = at < 0 || at === ORDER.length ? .3 : .7; const sea = at === ORDER.length && Math.random() < .75; this.sparks.pop(sea ? V(START.x + (Math.random() - .5) * 130, 34 + Math.random() * 34, 130 + Math.random() * 50) : V(VOLCANO.x + (Math.random() - .5) * 170, 150 + Math.random() * 60, -300), sea ? 26 : 46); g.audio.noise(600, 70, .5, .1, .7); }
    for (const b of g.beasts) b.root.visible = false;
    this.cast.forEach((b, i) => { const o = b.o, star = i === at; b.root.visible = true; b.dizzy = 0; b.ridden = false; b.roll = b.pitch = 0; b.happy = 0; b.yaw = -Math.PI / 2;
      if (o.kind === 'land') { const x = -20 + this.off[b.key] - WALK * T, z = w.coast(x) - 8.5, z2 = w.coast(x - 1) - 8.5; b.pos.set(x, Math.max(w.height(x, z), -.3), z); b.yaw = Math.atan2(-1, z2 - z); b.speed = t < INTRO + LAND.length * EACH ? WALK : 0; if (at === ORDER.length) { const X = START.x + this.side[b.key], Z = w.coast(X) - 1.5 - b.o.len * b.k * .3; b.pos.set(X, Math.max(w.height(X, Z), -.3) + Math.max(0, Math.sin(t * 5 + i * 1.7)) * .25, Z); b.yaw = Math.PI; } }
      else if (o.kind === 'air') { const a = t * .8, c = at === ORDER.length ? START.x : -45; b.pos.set(c + Math.cos(a) * 11, 10 + Math.sin(t * .7) * 1.5, w.coast(c) - 4 + Math.sin(a) * 11); b.yaw = Math.atan2(-Math.sin(a), Math.cos(a)); b.speed = 9; b.roll = -.4; }
      else { const big = b.key === 'megalodon', n = i - LAND.length - AIR.length, t0 = INTRO + i * EACH, last = at === ORDER.length, per = last ? 4.2 + n * .3 : EACH * 2, p = (((t - (last ? OUT - n * .5 : t0)) / per) % 1 + 1) % 1 * (last ? 1.6 : 2), up = 2.5 + o.len * (big ? .62 : .42), z = w.coast(START.x) + (last ? 24 + (n % 3) * 9 + (big ? 6 : 0) : 25), x0 = START.x + (last ? (big ? 9 : (n - 2) * 13) : 9), y = !last && !star ? -9 : p < 1 ? -3.5 + Math.sin(p * Math.PI) * (up + 3.5) : -9, vy = Math.cos(p * Math.PI) * (up + 3.5) * Math.PI / (EACH * 1.02), was = b.pos.y;
        b.pos.set(x0 + 9 - p * 20, y, z); b.pitch = p < 1 ? Math.atan2(vy, 8) * .8 : 0; b.speed = 9; if (Math.sign(was + .4) !== Math.sign(y + .4) && Math.abs(was - y) < 4) { const s = V(b.pos.x, .3, z); g.fx.burst(s, 34, { kind: 2, col: [.85, .97, 1], size: 1 + b.rad * .8, spd: 4 + o.len * .5, up: 4, life: .9 }); g.fx.ring(s, 3 + o.len * .5, [.6, .9, 1], .9); g.audio.noise(900, 200, .5, .25, .6); } }
      b.dir.set(Math.sin(b.yaw) * Math.cos(b.pitch), Math.sin(b.pitch), Math.cos(b.yaw) * Math.cos(b.pitch)); b.pose(dt, g, star ? .5 + .5 * Math.sin(t * 5) : .05, 0); });
    if (t > END) this.stop();
  }
  camera(dt, pos, look, wide) {
    const g = this.g, w = g.world, t = this.t, i = this.at, b = this.cast[i], cx = START.x, cz = w.coast(cx), p = c1, l = c2; let k = 2.6;
    if (i < 0) { p.set(cx + 6 - t, 3.5 + t * .5, cz + 9); l.set(VOLCANO.x, 92, VOLCANO.z); this.focus.copy(g.pos); }
    else if (!b) { const q = clamp((t - OUT) / 8); p.set(cx + 1.2 - q * 2, g.pos.y + 1.2 + q * 2.6, cz - 4 - (3 + q * 11) * wide); l.set(cx + .4, g.pos.y + 1.05 + q * 1.6, cz); this.focus.copy(g.pos); }
    else { const L = b.o.len * b.k, tall = b.top; this.focus.copy(b.pos); if (b.o.kind === 'land') { p.set(b.pos.x - 2 - L * .62, b.pos.y + .9 + tall * .32, b.pos.z + (3.4 + L * .55) * wide); l.set(b.pos.x + L * .12, b.pos.y + tall * .5, b.pos.z); } else if (b.o.kind === 'air') { p.set(-45, 3, w.coast(-45) + 9 * wide); l.copy(b.pos); k = 4; } else { p.set(cx - 2, 2.4, cz + 17 - L * .75 * wide - 4); l.set(cx + 6, 1.8 + L * .12, cz + 25); this.focus.set(cx, 0, cz + 10); } }
    p.y = Math.max(p.y, w.height(p.x, p.z) + .7, .7); if (this.cut) { this.cut = false; pos.copy(p); look.copy(l); } else { pos.lerp(p, damp(k, dt)); look.lerp(l, damp(k + 1, dt)); }
  }
}
const c1 = V(), c2 = V();

// ---------- The volcano cave ----------
export const crystal = (h, c, n = 5, seed = 1) => { const r = rng(seed), l = []; for (let i = 0; i < n; i++) { const a = i / n * TAU + r(), k = i ? .5 + r() * .35 : 1, d = V(Math.cos(a) * (i ? .42 : .05), 1, Math.sin(a) * (i ? .42 : .05)).normalize(), b = V(Math.cos(a) * h * .16 * (i ? 1 : 0), -.1, Math.sin(a) * h * .16 * (i ? 1 : 0)), t = b.clone().addScaledVector(d, h * k * .72), q = c.map((v) => v * (.75 + r() * .5)); l.push(rod(b, t, h * .085 * k, h * .12 * k, q, 6), cone(h * .12 * k, h * .28 * k, t, d, q.map((v) => v * 1.25), 6)); } return merge(l); };
export const crysMat = () => uw(new THREE.MeshPhysicalMaterial({ vertexColors: true, flatShading: true, roughness: .12, clearcoat: 1, clearcoatRoughness: .1 }), glow(.9));
export class Cave {
  constructor(scene, world) {
    const y = Math.min(...[[0, 0], [4, 0], [-4, 0], [0, 5]].map(([x, z]) => world.height(CAVE.x + x, CAVE.z + z))), R = rng(9), L = [], o = this.root = new THREE.Group(); o.position.set(CAVE.x, y, CAVE.z); scene.add(o); this.y = y;
    for (let i = 0; i < 15; i++) { const a = lerp(-.12, Math.PI + .12, i / 14), r = 6.4 + R() * .8, s = 1.9 + R() * .9; L.push(blob(3, (v) => { v.multiplyScalar(.75 + fbm(v.x * 1.6 + i * 3 + 20, v.y * 1.6 + v.z + 20) * .5); }).scale(s, s, s * 1.5).translate(Math.cos(a) * r, Math.sin(a) * r * .95 + .4, -1 - R())); }
    for (let i = 0; i < 9; i++) { const a = R() * Math.PI, r = 9 + R() * 3.5, s = 2.4 + R() * 1.6; L.push(blob(3, (v) => { v.multiplyScalar(.75 + fbm(v.x * 1.4 + i * 5 + 50, v.y * 1.4 + v.z + 30) * .5); }).scale(s, s, s).translate(Math.cos(a) * r, Math.sin(a) * r * .6, -5 - R() * 3)); }
    const rock = new THREE.Mesh(merge(L.map((g) => tint(g, .3, .22, .19))), uw(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 }), { color: 'vec3 wn=toW(vNormal);vec4 st=triA(3.,wPos*.3,wn),sn=triN(3.,wPos*.3,wn);float a=fbm(wPos.xy*.8+wPos.z*.5);diffuseColor.rgb*=(.55+a)*(.35+st.rgb*2.4)*mix(.55,1.,sn.w);', normal: 'normal=normalize(normal+toV(sn.xyz)*1.2);', emis: 'float la=fbm(vObj.xy*.55+vObj.z*.4+9.);totalEmissiveRadiance+=vec3(4.,.8,.1)*smoothstep(.03,.0,abs(la-.45))*(.7+.4*sin(uTime*1.5+vObj.x));' })); rock.castShadow = rock.receiveShadow = true; o.add(rock);
    const back = new THREE.Mesh(new THREE.CircleGeometry(7, 40), shader({ vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;void main(){float r=length(u-vec2(0.,-.25));gl_FragColor=vec4(mix(vec3(1.5,.55,.12),vec3(.03,.012,.02),smoothstep(0.,.75,r)),1.);}' })); back.position.set(0, 1.2, -4.2); o.add(back);
    // The egg: as tall as two heroes, with a rainbow shell.
    const eg = new THREE.SphereGeometry(1, 48, 36), p = eg.attributes.position; for (let i = 0; i < p.count; i++) { const h = p.getY(i); p.setXYZ(i, p.getX(i) * (1 - h * .18), h * 1.32, p.getZ(i) * (1 - h * .18)); } eg.computeVertexNormals();
    this.egg = new THREE.Mesh(tint(eg, (x, yy, z) => { const n = fbm(x * 2.2 + 30, yy * 2.2 + z * 2 + 30), q = HUES[Math.floor(clamp((yy + 1.32) / 2.64 + n * .25 - .1, 0, .99) * 6)]; return n > .52 ? [.75, .68, .5] : q.map((v) => v * .55); }), uw(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .25, clearcoat: 1 }), { fpars: 'uniform float uCrack;', uniforms: this.u = { uCrack: { value: 0 } }, emis: 'float ck=fbm(vObj.xy*2.6+vObj.z*2.1+4.);totalEmissiveRadiance+=diffuseColor.rgb*.12+vec3(5.,4.,1.6)*uCrack*smoothstep(.045*uCrack,.0,abs(ck-.47));' })); this.egg.scale.setScalar(1.35); this.egg.position.set(0, 1.7, -.6); this.egg.castShadow = true; o.add(this.egg); this.eggP = V(CAVE.x, y + 1.7, CAVE.z - .6);
    const nest = []; for (let i = 0; i < 46; i++) { const a = R() * TAU, r = 1.3 + R() * .5, b = a + .5 + R() * .7; nest.push(rod(V(Math.cos(a) * r, .1 + R() * .5, Math.sin(a) * r - .6), V(Math.cos(b) * r, .1 + R() * .5, Math.sin(b) * r - .6), .07, .05, [.4 + R() * .15, .27, .12], 5)); } const ns = new THREE.Mesh(merge(nest), uw(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 }), {})); ns.castShadow = true; o.add(ns);
    // The door: five clusters. Each hit breaks one.
    const m = crysMat(); this.list = [[0, 4.6, 0], [-2.7, 4, 1], [2.7, 4.1, 2], [-4.7, 3, 3], [4.7, 3.1, 4]].map(([x, h, i]) => { const c = new THREE.Mesh(crystal(h, HUES[(i + 4) % 6], 6, i + 3), m); c.position.set(x, 0, 3.4 - Math.abs(x) * .15); c.castShadow = true; o.add(c); return { m: c, p: V(CAVE.x + x, y + h * .45, CAVE.z + 3.4), on: false, far: 90 }; });
    for (const x of [-6.8, 6.8]) world.trees.push({ x: CAVE.x + x, z: CAVE.z - .5, r: 2 }); this.wall = { x: CAVE.x, z: CAVE.z + 3.4, r: 3.6 }; world.trees.push(this.wall, { x: CAVE.x, z: CAVE.z - 6, r: 5 });
  }
  set(open, hatched, ready) { for (const c of this.list) { if (open) c.m.visible = false; else if (!ready) c.m.visible = true; c.on = ready && !open && c.m.visible; } this.wall.r = open ? -1 : 3.6; this.egg.visible = !hatched; }
  get left() { return this.list.filter((c) => c.m.visible).length; }
  update(t, wob) { const e = this.egg; e.rotation.z = Math.sin(t * 11) * (.02 * Math.max(0, Math.sin(t * 1.3)) + wob * .13); e.rotation.x = Math.cos(t * 9) * wob * .08; this.u.uCrack.value = wob; }
}

// ---------- More things to zap ----------
export class Zaps {
  constructor(scene, g) {
    this.g = g; const R = rng(123), w = g.world, m = crysMat(), geos = HUES.map((c, i) => crystal(1, c, 5, i + 20)); this.list = [];
    for (let i = 0, tries = 0; i < 26 && tries < 4000; tries++) { const x = (R() - .5) * 220, z = -112 + R() * 225, y = w.height(x, z), sea = i % 2; if ((sea ? y > -5 : y < 1.6) || Math.hypot(x - CAVE.x, z - CAVE.z) < 16 || Math.hypot(x - START.x, z - START.z) < 12 || w.trees.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + 1.4) || w.rocks.some((r) => Math.hypot(r.p.x - x, r.p.z - z) < r.r + 1)) continue;
      const s = 1.7 + R() * 1.6, o = new THREE.Mesh(geos[i % 6], m); o.scale.setScalar(s); o.position.set(x, y, z); o.rotation.y = R() * TAU; o.castShadow = true; o.visible = false; scene.add(o); this.list.push({ kind: 'crystal', m: o, p: V(x, y + s * .5, z), on: false, wait: 0, far: 60, col: HUES[i % 6], s }); i++; }
    // Zap-bots: small cheeky robots that fly round the player. They never hurt anyone.
    const B = [tint(new THREE.SphereGeometry(.5, 22, 16).scale(1, .8, 1), .75, .78, .85), tint(new THREE.TorusGeometry(.62, .1, 8, 30).rotateX(Math.PI / 2), 1.3, .4, .9), ball(.27, 0, .06, .34, [.02, .03, .05], 14), ball(.13, 0, .08, .54, [.5, 2, 2.4], 10), rod(V(0, .38, 0), V(0, .75, 0), .03, .03, [.5, .5, .55], 6), ball(.1, 0, .8, 0, [2.4, 1.6, .3], 8), ...[-1, 1].map((s) => rod(V(s * .5, -.1, 0), V(s * .85, -.35, .2), .07, .04, [.5, .52, .6], 6))], bm = uw(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .3, roughness: .3 }), glow(.9)), bg = merge(B);
    for (let i = 0; i < 4; i++) { const o = new THREE.Mesh(bg, bm); o.castShadow = true; o.visible = false; scene.add(o); this.list.push({ kind: 'bot', m: o, p: o.position, on: false, wait: 2 + i * 3, far: 70, a: i * 1.7, col: [.4, 1, 1] }); }
    // A golden comet: rare, and it takes three hits.
    const c = new THREE.Mesh(blob(4, (v) => { v.multiplyScalar(.8 + fbm(v.x * 2 + 20, v.y * 2 + v.z + 20) * .4); }), uw(new THREE.MeshStandardMaterial({ color: 0xffc23a, metalness: .6, roughness: .25 }), { emis: 'totalEmissiveRadiance+=vec3(1.6,.95,.2)*.7;' })); c.visible = false; c.scale.setScalar(2.4); c.frustumCulled = false; scene.add(c); this.comet = { kind: 'comet', m: c, p: c.position, on: false, wait: 25, far: 170, v: V(), hp: 3, col: [1, .8, .2] }; this.list.push(this.comet);
  }
  clear() { for (const q of this.list) { q.on = q.m.visible = false; q.wait = q.kind === 'crystal' ? 0 : 5; } }
  hit(q) { // returns the text to show, and the points
    const { fx, audio } = this.g; if (q.kind === 'comet' && --q.hp > 0) { fx.burst(q.p, 30, { kind: 1, col: q.col, size: 1.4, spd: 14 }); audio.shell(); return [`${q.hp} more!`, 1]; }
    q.on = q.m.visible = false; fx.burst(q.p, q.kind === 'comet' ? 90 : 40, { kind: 1, col: q.col, size: q.kind === 'comet' ? 2 : 1, spd: q.kind === 'comet' ? 22 : 10 }); fx.ring(q.p, q.kind === 'comet' ? 14 : 5, q.col.map((v) => v * 1.5), .7, false);
    if (q.kind === 'crystal') { q.wait = 70; audio.shell(); return ['Crystal!', 2]; } if (q.kind === 'bot') { q.wait = 6 + Math.random() * 8; audio.tone(1300, 160, .5, .14, 'square', 0, .4); audio.noise(2000, 300, .3, .3); return ['Zapped!', 3]; }
    q.wait = 50 + Math.random() * 30; audio.boom(); audio.win(); return ['Golden comet!', 15]; }
  update(dt, on, armed) {
    const g = this.g, w = g.world, t = g.time;
    for (const q of this.list) { q.wait -= dt;
      if (q.kind === 'crystal') { q.on = on && q.wait < 0; const d = q.p.distanceTo(g.cam.position); q.m.visible = q.on && d < 140 && (q.p.y < 0) === (g.cam.position.y < 0); continue; }
      if (!on || !armed) { q.on = q.m.visible = false; continue; }
      if (!q.on) { if (q.wait > 0) continue; q.on = q.m.visible = true; if (q.kind === 'comet') { q.hp = 3; const a = g.yaw + (Math.random() - .5) * .8; q.p.set(g.pos.x + Math.sin(a) * 110 - Math.cos(a) * 80, 55, g.pos.z + Math.cos(a) * 110 + Math.sin(a) * 80); q.v.set(Math.cos(a) * 11, -.6, -Math.sin(a) * 11); q.life = 15; g.audio.charge(); } else { q.a = Math.random() * TAU; q.p.set(g.pos.x + Math.sin(g.yaw) * 60, g.pos.y + 14, g.pos.z + Math.cos(g.yaw) * 60); } }
      if (q.kind === 'comet') { q.life -= dt; q.p.addScaledVector(q.v, dt); q.m.rotation.x += dt * 1.5; q.m.rotation.z += dt; for (let i = 0; i < 2; i++) g.fx.add(q.p.clone().add(V(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(2)), V().copy(q.v).multiplyScalar(-.3), 2.6, 1.1, 1, [1, .75, .2]); if (q.life < 0) { q.on = q.m.visible = false; q.wait = 40; } continue; }
      const a = g.yaw + Math.sin(t * .35 + q.a) * .75, r = 21 + Math.sin(t * .6 + q.a * 3) * 7; b1.set(g.pos.x + Math.sin(a) * r, g.pos.y + 3 + Math.sin(t * 1.1 + q.a * 2) * 2.5, g.pos.z + Math.cos(a) * r); const h = w.height(b1.x, b1.z); b1.y = g.pos.y < -2 ? clamp(b1.y, h + 1.5, -1.5) : Math.max(b1.y, Math.max(h, 0) + 2.2); q.p.lerp(b1, damp(1.6, dt)); q.m.rotation.set(Math.sin(t * 3 + q.a) * .2, Math.atan2(g.pos.x - q.p.x, g.pos.z - q.p.z), Math.sin(t * 2.3 + q.a) * .3); }
  }
}
const b1 = V();
