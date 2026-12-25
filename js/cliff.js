// The cliff: the alien device needs to be up high, so the hero climbs to call the mother ship. A young Carnotaurus smells the snack in
// his back pocket and hangs on to the seat of his shorts, so the first pull-ups are hard work. It only wanted the snack.
import * as THREE from 'three';
import { Beast } from './beasts.js';
import { uw } from './water.js';
import { V, clamp, damp, fbm, lerp, merge, noise, rod, smooth, tint } from './geo.js';

const TAU = Math.PI * 2, AT = V(-34, 0, -70), OUT = .8, FACE = 4.55, FIRST = 2.5, GAP = 1.02, STEPS = 7, HIGH = FIRST + GAP * STEPS; // the last hold is the edge of the top
const HELD = 3; // pull-ups with a dinosaur on his shorts
const HANG = 1.13, CHIN = .74, HIPS = .56, BODY = .27; // how far the feet are under the hands, with straight and with bent arms, and how far the body is from the rock
const SIDE = [0, .03, -.03, .34, -.3, .3, -.22, 0], F = V(Math.sin(OUT), 0, Math.cos(OUT)), S = V(Math.cos(OUT), 0, -Math.sin(OUT)), UP = V(0, 1, 0), Z = V(0, 0, 1);
const t1 = V(), t2 = V(), t3 = V(), t4 = V(), e1 = new THREE.Euler(), q1 = new THREE.Quaternion();
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), ease = (k) => smooth(0, 1, k);

export class Cliff {
  // rules: { call(): the hero is at the top and can call the ship, saved() }
  constructor(g, scene, rules) {
    Object.assign(this, { g, rules, phase: '', t: 0, n: 0, q: 0, s: 0, up: 0, been: false, grip: [V(), V()], focus: V() }); const w = g.world, base = Math.min(...Array.from({ length: 16 }, (_, i) => w.height(AT.x + Math.sin(i / 16 * TAU) * 5.6, AT.z + Math.cos(i / 16 * TAU) * 5.6)), 99);
    this.foot = AT.clone().addScaledVector(F, FACE + 1.5); this.foot.y = w.height(this.foot.x, this.foot.z); this.y = this.foot.y; this.base = base; this.top = this.y + HIGH; this.rock(w, scene);
    w.mow(AT.x, AT.z, 7.5); for (const [f, r] of [[9, 5.5], [15, 5], [20, 4]]) w.mow(AT.x + F.x * f, AT.z + F.z * f, r); w.mow(AT.x + F.x * 9 + S.x * 6, AT.z + F.z * 9 + S.z * 6, 4.5); w.rocks.push({ p: V(AT.x, this.y, AT.z), r: 6.2 }, { p: V(AT.x, this.y + 6.5, AT.z), r: 5 });
    const b = this.dino = new Beast(scene, 'carnotaurus', V(AT.x, -60, AT.z), 3); b.size(.5); b.friend = true; b.root.visible = false;
    // The seat of the shorts, pulled out long by the teeth
    const c = new THREE.CylinderGeometry(1, .24, 1, 14, 9, true).rotateX(-Math.PI / 2).translate(0, 0, .5), p = c.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i), a = Math.atan2(p.getY(i), p.getX(i)), k = (1 - .3 * Math.sin(z * Math.PI)) * (1 + .13 * Math.sin(a * 6 + z * 5) * z); p.setXY(i, p.getX(i) * k, p.getY(i) * k); } c.computeVertexNormals();
    const cloth = uw(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .8 }), { color: 'diffuseColor.rgb*=.8+.4*fbm(vObj.xy*9.+vObj.z*7.);' }); this.seat = new THREE.Mesh(tint(c, .22, .11, .05), cloth); this.seat.castShadow = true; this.seat.visible = false; scene.add(this.seat);
    const flap = new THREE.PlaneGeometry(.26, .22, 5, 5), fp = flap.attributes.position; for (let i = 0; i < fp.count; i++) fp.setZ(i, Math.sin(fp.getX(i) * 21) * .025 + Math.cos(fp.getY(i) * 17) * .02); flap.computeVertexNormals(); this.scrap = new THREE.Mesh(tint(flap, .22, .11, .05), cloth); this.scrap.visible = false; scene.add(this.scrap);
    this.snack = new THREE.Mesh(g.feed.shape.meat, uw(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .45, clearcoat: .4 }), { emis: 'totalEmissiveRadiance+=diffuseColor.rgb*.2;' })); this.snack.scale.setScalar(.42); this.snack.visible = false; scene.add(this.snack);
    // A big plaster, on the shorts for good
    const strip = (a) => tint(new THREE.CapsuleGeometry(.017, .062, 5, 10).scale(1, 1, .3).rotateZ(a), .95, .62, .42), pad = tint(new THREE.BoxGeometry(.034, .034, .012), .98, .9, .8); this.patch = new THREE.Mesh(merge([strip(.8), strip(-.8), pad]), uw(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7 }), {})); this.patch.position.set(.052, -.062, -.112); this.patch.rotation.set(.12, Math.PI - .32, 0, 'YXZ'); this.patch.visible = false; g.hero.hips.add(this.patch);
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(.34, .62, 1, 28, 1, true).translate(0, .5, 0), new THREE.MeshBasicMaterial({ color: 0x5fffe6, transparent: true, opacity: .2, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); this.beam.visible = false; this.beam.renderOrder = 4; scene.add(this.beam);
  }
  get on() { return !!this.phase; }
  get play() { return this.phase === 'heave' || this.phase === 'free'; }
  // ---------- The rock ----------
  rock(w, scene) {
    const A = 150, J = 64, low = this.base - 2.5 - this.y, pos = [], ix = [], H = HIGH; const side = (a, y) => { // the distance from the middle, with layers, cracks and a flat front to climb
      const x = Math.sin(a), z = Math.cos(a), k = y / H; let r = 5 + (noise(x * 1.7 + 8, z * 1.7 + y * .16 + 4) - .5) * 1.7 + (fbm(x * 5 + 3, z * 5 + y * .7) - .5) * .75 + (1 - k) * .55; const l = y * 1.25 + noise(x * 2 + 1, z * 2) * 1.4, f = l - Math.floor(l); r += (smooth(0, .18, f) * smooth(1, .75, f) - .5) * .28; const c = Math.abs(noise(x * 6 + 20, z * 6 + y * .05) - .5); r -= smooth(.07, 0, c) * .55; r -= smooth(H - .5, H, y) * .25; return r; };
    const at = (a, y) => { const r = side(a, y); let x = Math.sin(a) * r, z = Math.cos(a) * r; const f = smooth(2.5, 1.35, Math.abs(x)) * (z > 0 ? 1 : 0), face = FACE + (fbm(x * 1.6 + 4, y * 1.5) - .5) * .3; z = lerp(z, face, f); if (z > 0) z = Math.min(z, face - smooth(1.5, 5, Math.abs(x)) * 1.1 + (r - 5.2) * .35 * smooth(1.35, 2.5, Math.abs(x))); /* no part of the front stands in the way of the camera */ return [x, y, z]; };
    for (let j = 0; j <= J; j++) for (let i = 0; i <= A; i++) pos.push(...at(i / A * TAU + Math.PI, lerp(low, H, j / J))); const rings = 9; for (let j = 1; j <= rings; j++) for (let i = 0; i <= A; i++) { const p = at(i / A * TAU + Math.PI, H), k = 1 - j / rings, q = Math.hypot(p[0], p[2]) * k; pos.push(p[0] * k, H + smooth(4.2, 1.5, q) * .3 * (fbm(p[0] * k * .8 + 7, p[2] * k * .8) + .2) + smooth(0, .4, FACE - q) * .03, p[2] * k); }
    const W = A + 1; for (let j = 0; j < J + rings; j++) for (let i = 0; i < A; i++) { const a = j * W + i, b = a + 1, c = a + W, d = c + 1; ix.push(a, b, d, a, d, c); } let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals();
    const add = (geo, m = w.rockMat) => { const o = new THREE.Mesh(geo, m); o.position.set(AT.x, this.y, AT.z); o.rotation.y = OUT; o.castShadow = o.receiveShadow = true; scene.add(o); return o; }; this.m = add(g);
    // The holds are pale where hands have worn them
    const l = []; for (let i = 0; i < STEPS; i++) { const s = new THREE.SphereGeometry(1, 22, 14), p = s.attributes.position; for (let j = 0; j < p.count; j++) { const x = p.getX(j), y = p.getY(j), z = p.getZ(j), n = .86 + .32 * fbm(x * 2 + i * 7, y * 2 + z * 2 + 9); p.setXYZ(j, x * n * .5, (y > 0 ? y * .05 : y * .2) * n, z * n * .36); } s.computeVertexNormals(); const y = FIRST + GAP * i - .045; s.translate(SIDE[i], y, FACE - .08); l.push(tint(s, .66, .56, .42)); }
    add(merge(l), uw(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92 }), { color: 'diffuseColor.rgb*=.62+.75*fbm(vObj.xz*7.+vObj.y*9.);' }));
  }
  hold(i) { return i >= STEPS ? HIGH : FIRST + GAP * i; }
  point(x, y, z, out = V()) { return out.copy(AT).addScaledVector(S, x).addScaledVector(F, z).setY(this.y + y); } // from the cliff to the world
  ground = () => this.top;
  clear(p) { t1.copy(this.g.pos).sub(AT).setY(0).normalize(); const k = (p.x - this.g.pos.x) * t1.z - (p.z - this.g.pos.z) * t1.x < 0 ? -3.4 : 3.4; p.x = this.g.pos.x + t1.x * .6 + t1.z * k; p.z = this.g.pos.z + t1.z * .6 - t1.x * k; } // the camera goes to the side of the hero, not into the rock
  within(x, z, y) { return y < this.top + .3 && Math.hypot(x - AT.x, z - AT.z) < 5.4; }
  // ---------- Start and stop ----------
  near() { const g = this.g; if (this.on || g.swim || !g.device || Math.hypot(g.pos.x - this.foot.x, g.pos.z - this.foot.z) > (g.mount ? 5 : 2.6) || g.pos.y > this.y + 3) return null; return g.mount ? { label: 'Get off to climb' } : { label: g.called ? 'Climb the cliff again' : 'Climb the cliff', go: () => this.start() }; }
  start() {
    const g = this.g; if (this.on || g.hunter) return; this.short = this.been; this.go('intro'); this.t = this.short ? 3.9 : 0; this.n = this.q = this.s = this.up = this.yank = this.jump = this.sore = this.lean = 0; this.bit = this.held = false; this.fall = undefined; this.pull = 1.6; this.had = {}; this.high = false; this.from = g.pos.clone(); this.patch.visible = false; this.g.air = false; g.vy = 0; g.knock.set(0, 0, 0); this.scrap.visible = false; this.ate = 0; g.speed = 0;
    const b = this.dino; b.size(.5); b.dizzy = b.happy = b.cry = 0; b.pos.copy(this.point(4.6, 0, FACE + 13)); b.pos.y = g.world.height(b.pos.x, b.pos.z); b.yaw = OUT + Math.PI - .3; b.speed = 0; b.gait?.reset(); b.root.visible = true; this.stay = b.pos.clone(); this.cut();
    if (!this.short) { g.shout('Climb up high!', 'The alien device needs to see the sky', 2600); g.audio.say('The alien device only works up high! Climb the cliff!'); }
  }
  go(p) { this.phase = p; this.t = 0; this.fresh = true; }
  cut() { this.g.cine = { own: true, b: { pos: this.focus }, t: 0, len: 1e9 }; this.fresh = true; }
  once(k, f) { if (!this.had[k]) { this.had[k] = 1; f(); } }
  stop() { if (this.g.cine?.own) this.g.cine = null; this.phase = ''; this.high = false; this.seat.visible = this.snack.visible = this.scrap.visible = this.beam.visible = false; this.dino.root.visible = false; this.patch.visible = this.been; this.g.hero.grip = null; this.g.hero.peer = 0; this.g.hero.floating = false; }
  load(m) { this.been = m === 1; this.stop(); }
  // ---------- Every frame ----------
  update(dt, i) {
    const g = this.g; this.t += dt; g.safe = 3; g.speed = 0; g.air = false; g.vy = 0; g.hero.peer = 0; this.mode = 'idle'; this[this.phase](dt, i); g.cyaw = g.yaw; if (!this.on) return; this.wear(); g.hero.update(dt, this.mode, g.speed, 0, 0);
  }
  late(dt) { if (this.on) this.jaws(dt); } // after the hero has his pose, because the teeth hold his shorts
  intro(dt) {
    const g = this.g, b = this.dino, t = this.t, wall = this.point(.25, 0, FACE + 1.35, t1), H = g.world.height; g.yaw += wrap((t < 3.4 ? OUT + Math.PI : t < 4.6 ? OUT + .35 : OUT + Math.PI) - g.yaw) * damp(9, dt);
    if (t < 1.2) { g.pos.lerpVectors(this.from, wall, ease(t / 1.2)); g.speed = 2; this.mode = 'run'; } else if (t < 5.35) { g.pos.copy(wall); if (t > 3.5 && t < 4.4) { this.once('jump', () => { g.audio.tone(400, 1100, .16, .16, 'triangle'); g.pop(g.hero.head.getWorldPosition(t2).add(UP), '!'); }); g.pos.y += Math.max(0, Math.sin((t - 3.5) / .42 * Math.PI)) * .3 * (t < 3.92 ? 1 : 0); this.mode = t < 3.92 ? 'air' : 'idle'; } }
    if (t < 5.35) g.pos.y = H(g.pos.x, g.pos.z) + (this.mode === 'air' ? Math.max(0, g.pos.y - wall.y) : 0);
    if (t > 1.9) this.once('sniff', () => { g.pop(b.maw(t2), 'Sniff sniff'); g.audio.noise(2600, 1500, .1, .2, 2); g.audio.noise(2600, 1500, .1, .2, 2, .22); g.audio.say('Uh oh! Something smells the snack in your pocket!'); });
    if (t > 3.9) this.once('roar', () => { b.cry = 1; g.audio.cry('carnotaurus', .9); g.shake(.35); if (this.short) g.shout('Here it comes again!', '', 1800); });
    const T = t - 4.55; if (T > 0) { const k = clamp(T / 1.25), to = this.point(0, 0, FACE + 2.5, t2); b.pos.lerpVectors(this.stay, to, k * k * (1.6 - .6 * k)); b.pos.y = H(b.pos.x, b.pos.z); b.yaw += wrap(Math.atan2(to.x - this.stay.x, to.z - this.stay.z) - b.yaw) * damp(8, dt); if (k > .7) b.yaw += wrap(OUT + Math.PI - b.yaw) * damp(9, dt); b.speed = k < 1 ? 11 : 0; if (k < 1 && Math.random() < dt * 24) g.fx.burst(b.pos, 2, { kind: 2, col: [.6, .5, .34], size: .8, spd: 1.5, life: .6 }); }
    this.open = t > 1.9 && t < 3.7 ? .12 + .1 * Math.sin(t * 16) : T > .5 ? .95 : 0;
    if (t > 5.2) { this.once('leap', () => { g.audio.tone(300, 760, .2, .14); this.a = g.pos.clone(); }); const k = clamp((t - 5.2) / .5); this.hang(0, 0, t3); g.pos.lerpVectors(this.a, t3, k); g.pos.y = lerp(this.a.y, t3.y, k) + Math.sin(k * Math.PI) * .25; this.mode = k < .55 ? 'air' : 'climb'; this.hands(0, 0); }
    if (t > 5.85) this.once('chomp', () => { this.bit = true; g.audio.chomp(4); g.audio.hurt(); g.hero.u.uHit.value = 1; g.shake(.7); g.pop(this.bum(t2).addScaledVector(UP, .5), 'Chomp!'); g.audio.say('Ow! It bit your bum!'); });
    if (t > 8.3) { this.go('heave'); g.cine = null; const how = document.body.classList.contains('touch') ? 'Tap Pull, again and again' : 'Press Space, again and again'; g.shout('Pull up!', how, 3600); g.audio.say('Pull yourself up! Press it again and again!'); }
  }
  hang(i, q, out) { // where the feet are when the hands are on hold i. q: 0 is straight arms, 1 is the chin over the rock
    return this.point(SIDE[i], this.hold(i) - lerp(HANG, CHIN, q), FACE + BODY + .13 - q * .05, out); }
  hands(i, k, was = i) { const h = this.g.hero, l = this.grip, a = ease(k * 2), b = ease(k * 2 - 1); [a, b].forEach((m, s) => { const x = s ? -.13 : .13, z = FACE + .16; this.point(SIDE[was] + x, this.hold(was) + .02, z, l[s]); if (k > 0) { l[s].lerp(this.point(SIDE[i] + x, this.hold(i) + .02, z, t4), m); l[s].addScaledVector(F, Math.sin(m * Math.PI) * .12); } }); h.grip = l; }
  tug() { // one press
    if (!this.play || this.up > 0) return; const g = this.g, h = this.phase === 'heave'; this.q = Math.min(1, this.q + (h ? .2 : .3)); this.kick = 1; g.audio.tone(190 + this.q * 240, 250 + this.q * 330, .1, .12, 'triangle'); if (h && Math.random() < .3) g.audio.noise(500, 900, .14, .12, 2); if (this.q >= 1) this.reach(); }
  reach() { const g = this.g; this.up = .001; g.audio.tone(420, 900, .16, .12); if (this.phase === 'heave' && this.n < HELD - 1) { const s = ['Heave!', 'It will not let go!'][this.n]; g.shout(s, '', 1300); g.audio.say(s); } }
  climb(dt, i, drag) { // the part that both halves of the climb share
    const g = this.g; if (i.hop || (i.b && !this.held)) this.tug(); this.held = i.b; this.kick = (this.kick || 0) * Math.exp(-dt * 6); this.mode = 'climb'; g.yaw = OUT + Math.PI;
    if (this.up > 0) { this.up += dt / .5; const k = clamp(this.up), a = this.hang(this.n, 1, t1), b = this.hang(Math.min(this.n + 1, STEPS), 0, t2); g.pos.lerpVectors(a, b, ease(k)); this.hands(Math.min(this.n + 1, STEPS), k, this.n); if (this.up >= 1) { this.up = 0; this.n++; this.q = this.s = 0; g.fx.burst(this.grip[0], 6, { kind: 2, col: [.7, .6, .45], size: .3, spd: 1, life: .5 }); return true; } return false; }
    this.q = Math.max(0, this.q - drag * dt); this.s = (this.s || 0) + (this.q - (this.s || 0)) * damp(11, dt); this.hang(this.n, this.s, g.pos); g.pos.addScaledVector(S, Math.sin(this.t * 5) * .025 * (1 - this.s)); this.hands(this.n, 0); return false;
  }
  // His shorts are in its teeth: the dinosaur pulls down, and goes up with him when it will not let go.
  heave(dt, i) {
    const g = this.g; this.pull = (this.pull ?? 1.6) - dt; if (this.pull < 0 && !this.up) { this.pull = 1.5 + Math.random(); this.yank = 1; this.q = Math.max(0, this.q - .12); g.audio.tone(120, 70, .3, .3, 'sawtooth'); g.shake(.12); } this.yank = (this.yank || 0) * Math.exp(-dt * 5); g.hero.peer = Math.sin(this.t * 1.3) > .2 ? 1 : 0;
    if (this.climb(dt, i, .14) && this.n >= HELD) { this.go('rip'); this.cut(); } }
  rip(dt) {
    const g = this.g, b = this.dino, t = this.t; this.mode = 'climb'; g.yaw = OUT + Math.PI; const free = t > 1.1; this.hang(this.n, free ? .5 * Math.exp(-(t - 1.1) * 3) + .1 : .06 * Math.sin(t * 30), g.pos); this.hands(this.n, 0); this.open = .1;
    if (!free) { g.hero.peer = 1; this.yank = t; if (t > .1) this.once('creak', () => { g.audio.tone(300, 900, .9, .1, 'sawtooth'); }); return; }
    this.once('rip', () => { this.bit = false; g.audio.noise(1500, 5200, .28, .6, 1.2); g.audio.noise(4200, 1800, .2, .4, 1.6, .16); g.shake(.4); g.pop(this.bum(t2).addScaledVector(UP, .4), 'Riiip!'); g.fx.burst(this.bum(t2), 16, { kind: 2, col: [.45, .24, .12], size: .4, spd: 3 }); this.drop = b.root.position.clone(); this.fall = 0; this.ate = .001; });
    if (t > 2) this.once('says', () => { g.audio.say('Riiip! Now climb, quick!'); }); if (t > 3) { this.go('free'); g.cine = null; this.snap = 1.7; this.jump = 0; this.q = this.s = 0; g.shout('Climb!', 'Pull up before it jumps', 2600); }
  }
  // Then it jumps at him. Straight arms are too low.
  free(dt, i) {
    const g = this.g, b = this.dino, reach = this.n < 5; if (reach || this.jump) { this.snap -= dt; if (!this.jump && this.snap < 0 && !this.up) { this.jump = .001; g.audio.cry('carnotaurus', .35); } }
    if (this.jump) { const was = this.jump; this.jump += dt / 1.5; b.nap = this.jump < .42; if (was < .45 && this.jump >= .45) g.audio.noise(700, 250, .25, .25, 1); if (was < .66 && this.jump >= .66) { g.audio.chomp(2); g.pop(b.maw(t2), 'Snap!'); if (this.q < .3 && !this.up && this.n < 5) { this.q = 0; g.hero.u.uHit.value = 1; g.audio.hurt(); g.shake(.4); g.shout('Ow! My bum!', 'Pull up before it jumps', 1700); g.audio.say('Ow! My bum!'); } } if (this.jump >= 1) { this.jump = 0; this.snap = 1.5 + Math.random(); } }
    if (this.climb(dt, i, .1) && this.n >= STEPS) { this.go('over'); this.cut(); }
  }
  over(dt) { // over the edge
    const g = this.g, t = this.t, k = clamp(t / 1.25), a = this.hang(STEPS, 0, t1), b = this.point(0, HIGH, FACE - .75, t2); b.y = this.top + .02; this.mode = k < .8 ? 'climb' : 'idle'; g.yaw = OUT + Math.PI; g.pos.lerpVectors(a, b, smooth(.45, 1, k)); g.pos.y = lerp(a.y, b.y, smooth(0, .72, k)); this.hands(STEPS, 0); if (k > .55) for (const p of this.grip) p.addScaledVector(F, -(k - .55) * .7);
    if (t > 1.25) { this.high = true; g.hero.grip = null; this.go('view'); } }
  view(dt) {
    const g = this.g, b = this.dino, t = this.t; g.pos.copy(this.point(0, 0, FACE - .75, t1)); g.pos.y = this.top; if (t > .3) g.yaw += wrap(OUT - g.yaw) * damp(6, dt); if (t > .9) this.once('did', () => { g.hero.wave = 2; g.audio.win(); g.shout('You did it!', '', 2000); g.audio.say(this.short ? 'You did it! What a climb!' : 'You did it! And look! It only wanted your snack!'); if (!this.short) g.gain(30); else g.gain(5); });
    if (t > 2.4) { b.happy = 1; this.once('yum', () => { g.audio.chomp(3); this.ate = 2; g.pop(b.maw(t2).add(UP), 'Yum!'); g.fx.burst(b.maw(t2), 14, { kind: 1, col: [1, .4, .5], size: .5, spd: 2 }); }); }
    if (t > 5.2) { this.been = true; this.go('ship'); if (this.short || g.called) { this.rules.saved(); this.t = 1e3; } else { g.yaw = Math.atan2(g.ship.home.x - g.pos.x, g.ship.home.z - g.pos.z); this.rules.call(); } }
  }
  ship() { const g = this.g; g.pos.y = this.top; if (g.cine?.low) return; this.go('down'); this.a = g.pos.clone(); this.b0 = this.point(-2.2, 0, FACE + 5.5).clone(); this.b0.y = g.world.height(this.b0.x, this.b0.z); this.cut(); g.audio.charge(); } // it waits for the scene with the mother ship
  down(dt) { // the beam puts him on the ground
    const g = this.g, b = this.dino, k = clamp(this.t / 3.4), p = this.beam; g.hero.floating = true; this.high = false; this.mode = 'air'; g.pos.lerpVectors(this.a, this.b0, smooth(.08, .75, k)); g.pos.y = lerp(this.a.y + smooth(0, .15, k) * .8, this.b0.y, smooth(.12, 1, k)); g.yaw += dt * 1.6 * (1 - k); p.visible = true; p.position.set(g.pos.x, g.pos.y - .4, g.pos.z); p.scale.set(1, 70, 1); p.material.opacity = .09 * smooth(0, .1, k) * smooth(1, .92, k); if (Math.random() < dt * 26) g.fx.burst(g.pos, 2, { kind: 1, col: [.3, 1, .9], size: .4, spd: 2 });
    b.happy = 0; b.yaw += wrap(OUT + .9 - b.yaw) * damp(3, dt); if (Math.abs(wrap(OUT + .9 - b.yaw)) < .5) { b.speed = 6; b.pos.addScaledVector(t1.set(Math.sin(b.yaw), 0, Math.cos(b.yaw)), dt * 6); b.pos.y = g.world.height(b.pos.x, b.pos.z); }
    if (k >= 1) { g.pos.copy(this.b0); g.hero.floating = false; g.cine = null; this.stop(); g.safe = 2; g.snap(); this.rules.saved(); } }
  // ---------- The teeth, the shorts and the snack ----------
  bum(out) { return this.g.hero.hips.localToWorld(out.set(0, -.055, -.1)); }
  wear() { this.patch.visible = this.been || this.phase === 'view' && this.t > 1; }
  jaws(dt) {
    const g = this.g, b = this.dino, w = g.world, held = this.bit; this.g.hero.root.updateMatrixWorld(true); this.bum(t1); const pocket = this.phase === 'intro' || this.phase === 'heave' || (this.phase === 'rip' && held); this.snack.visible = this.ate < 2 && !(this.phase === 'down' || this.phase === 'ship'); this.seat.visible = held; this.scrap.visible = !held && this.ate > 0 && this.phase !== 'down' && this.phase !== 'ship';
    if (held) { // the body turns about its feet to reach. When that is not enough, it leaves the ground and kicks
      const y = this.yank || 0, up = (this.s || 0) + (this.up > 0 ? .3 : 0); b.open = .1; b.speed = 0; b.pos.copy(this.point(0, 0, FACE + 2.5, t2)); b.pos.y = w.height(b.pos.x, b.pos.z); b.yaw = OUT + Math.PI + Math.sin(this.t * 7) * .07; t3.copy(t1).addScaledVector(F, .4 + .16 * up + y * .12).addScaledVector(UP, -.1 - .24 * up - y * .18).addScaledVector(S, Math.sin(this.t * 7) * .06 * (1 + y));
      b.root.rotation.set(0, 0, 0); b.maw(t2).sub(b.root.position); const L = Math.hypot(t2.y, 2.2), low = t3.y - b.pos.y, fly = this.fly = low > L * .985; if (fly) b.leap = 1; b.pose(dt, g, .1, 0); b.maw(t2).sub(b.root.position); const r = Math.hypot(t2.y, t2.x, t2.z), a = Math.asin(clamp(t2.y / r, -1, 1)), want = Math.asin(clamp(low / r, .3, .96)), lean = clamp(want - a, -.3, .62); this.lean = (this.lean || 0) + (lean - (this.lean || 0)) * damp(9, dt);
      if (fly) b.legs.forEach((l, i) => l.gs[0].rotateX(Math.sin(this.t * 13 + i * Math.PI) * .12)); b.root.quaternion.multiply(q1.setFromEuler(e1.set(-this.lean, 0, 0))); b.root.updateMatrixWorld(true); b.maw(t2); b.root.position.add(t4.copy(t3).sub(t2)); if (!fly) b.root.position.y = Math.min(b.root.position.y, b.pos.y + .1); b.root.updateMatrixWorld(true); b.maw(t2);
      this.seat.position.copy(t1).addScaledVector(F, -.045); t4.copy(t2).addScaledVector(F, .06).sub(this.seat.position); const len = t4.length(); this.seat.quaternion.setFromUnitVectors(Z, t4.normalize()); this.seat.scale.set(.105, .1, len); this.lift = b.root.position.y - b.pos.y;
    } else if (this.fall !== undefined && this.fall < 1) { // bump
      this.fall = Math.min(1, this.fall + dt / .5); b.leap = 1; b.pose(dt, g, .3, 0); const k = this.fall; b.root.position.lerpVectors(this.drop, b.pos, k); b.root.position.y = lerp(this.drop.y, b.pos.y, k * k); b.root.rotateX(-(this.lean || 0) * (1 - k)); if (k >= 1) { b.leap = 0; b.dizzy = 1; this.sore = 2.2; this.lean = 0; g.audio.tone(80, 34, .3, .5); g.shake(.35); g.fx.burst(b.pos, 26, { kind: 2, col: [.6, .5, .34], size: 1.1, spd: 3, life: .8 }); }
    } else {
      if (this.sore > 0 && (this.sore -= dt) <= 0) b.dizzy = 0; const j = this.phase === 'free' && this.jump > .42 ? Math.sin((this.jump - .42) / .58 * Math.PI) : 0; if (this.phase !== 'intro' && this.phase !== 'down') { b.speed = 0; this.point(.1, 0, FACE + 3, t2); b.pos.x += (t2.x - b.pos.x) * damp(4, dt); b.pos.z += (t2.z - b.pos.z) * damp(4, dt); b.pos.y = w.height(b.pos.x, b.pos.z); b.yaw += wrap(OUT + Math.PI - b.yaw) * damp(5, dt); } if (this.phase !== 'free') b.nap = false;
      if (j > 0) b.leap = 1; b.pose(dt, g, j > .25 ? .95 : this.phase === 'view' && this.ate < 2 ? .15 + .15 * Math.sin(this.t * 9) : this.phase === 'intro' ? this.open : .1, 1); if (j > 0) { const y = clamp(t1.y - b.pos.y - 2.75, .4, 3.4); b.root.position.y = b.pos.y + j * y; b.root.rotateX(-.5 * j); } else if (b.leap >= .9) b.leap = 0; }
    b.root.updateMatrixWorld(true); if (pocket) { const h = g.hero.hips; h.localToWorld(this.snack.position.set(.075, .045, -.115)); h.getWorldQuaternion(this.snack.quaternion).multiply(q1.setFromEuler(e1.set(1.75, .25, 0))); } else if (this.ate) { b.maw(t2); this.snack.position.copy(t2).addScaledVector(UP, -.02); this.snack.quaternion.setFromEuler(e1.set(0, b.yaw + Math.PI / 2, 0)); this.scrap.position.copy(t2).addScaledVector(UP, -.12); this.scrap.quaternion.setFromEuler(e1.set(.3 * Math.sin(this.g.time * 6), b.yaw + .4, 0)); }
  }
  // ---------- The camera ----------
  camera(dt, pos, look, wide) {
    const g = this.g, t = this.t, p = this.phase, b = this.dino, A = t1, L = t2; let k = 4, W = 1 + (wide - 1) * .9; const near = (s, f, y, lf = 0, ly = 0) => { A.copy(g.pos).addScaledVector(S, s * W).addScaledVector(F, f * W); A.y += y; L.copy(g.pos).addScaledVector(F, lf); L.y += ly; };
    if (p === 'intro') {
      if (t < 1.9) { near(2.6, 4.2, 1, -.6, 1.5 + t * .9); this.shot(0); }
      else if (t < 3.45) { b.maw(L); A.copy(L).addScaledVector(F, -3.1 * W).addScaledVector(S, -1.5 * W); A.y = L.y + .1; this.shot(1); }
      else if (t < 5.75) { near(5.6, 3.4, 1.7, 1.9, 1.15); this.shot(2); k = 5; }
      else { this.bum(L); L.addScaledVector(F, .32); A.copy(L).addScaledVector(S, 2.5 * W).addScaledVector(F, .75 * W); A.y += .12; this.shot(3); } }
    else if (p === 'heave') { near(2.95, 1.75, .6, .6, .5 - (this.n + this.s) * .07); this.shot(4); k = 3; }
    else if (p === 'rip') { if (t < 1.1) { this.bum(L); L.addScaledVector(F, .25); A.copy(L).addScaledVector(S, (2.3 - t * .35) * W).addScaledVector(F, .7 * W); this.shot(5); } else { near(6.2, 4.2, -.4, 1.2, -.5); this.shot(6); k = 5; } }
    else if (p === 'free') { { const w = this.wd = lerp(this.wd ?? 1, this.n < 5 ? 1 : 0, damp(2, dt)); near(3.6 + w * 1.6, 3.2 + w * .8, .7 - w * .5, .5 + w * .5, .3 - w * .9); } this.shot(7); k = 3; }
    else if (p === 'over') { near(2.6, 2.9, 1.5, -.2, .6); this.shot(8); }
    else if (p === 'view' || p === 'ship') { if (t < 2.4) { near(1.5, 3.1, 1.2, 0, .85); this.shot(9); } else { b.maw(L); L.y -= .45; L.addScaledVector(F, 1); A.copy(L).addScaledVector(F, 1.2).addScaledVector(S, 4.4 * W); A.y += .6; this.shot(10); } }
    else if (p === 'down') { near(5.2, 6.4, 1.9, 0, .7); this.shot(11); k = 3; }
    A.y = Math.max(A.y, g.world.height(A.x, A.z) + .45); if (this.fresh) { this.fresh = false; pos.copy(A); look.copy(L); } else { pos.lerp(A, damp(k, dt)); look.lerp(L, damp(k * 1.5, dt)); } this.focus.copy(L);
  }
  shot(n) { if (n !== this.was) { this.was = n; if (!(n === 7 || n === 9 || n === 4)) this.fresh = true; } } // these three move on from the shot before
}
export { STEPS };
