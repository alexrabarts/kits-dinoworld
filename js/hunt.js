// The food hunt: Archelon knows the way in the dark sunken city, but it is hungry. The hero rides it and follows the smell to ammonites.
// They hide in the sand, then squirt away backwards. The last one is golden, and full of star light.
// g.meal counts what is eaten. Like the rest of the story it only ever grows, so two players can merge theirs.
import * as THREE from 'three';
import { V, rng, clamp, damp, merge, ball, rod } from './geo.js';
import { uw } from './water.js';
import { CITY, HOME, zone, height, inside, hold, tunnelAt } from './map.js';

export const MEALS = 6; // five ammonites, then the golden one
export const HUNGRY = { key: 'archelon', p: V() }; // stands in for a closed place, so that the story asks for the right animal
const TAU = Math.PI * 2, SMELL = 45, BITES = 3, t1 = V(), t2 = V(), t3 = V();

// The shell is a tube that grows as it winds, with ribs. The animal looks along +z and swims along -z.
function ammonite(gold) {
  const N = 640, S = 16, W = 4.4, Y = .6, pos = [], col = [], idx = [], at = (k) => { const R = Y * Math.exp((k - 1) * W * .56), a = (k - 1) * W * TAU; return [Math.cos(a) * R, Math.sin(a) * R, R]; };
  for (let i = 0; i <= N; i++) { const k = i / N, [y, z, R] = at(k), w0 = .5 + .5 * Math.sin(k * W * TAU * 22), rib = 1 + .13 * w0 * w0, r = R * .29 * rib, l = Math.hypot(y, z) || 1;
    for (let j = 0; j < S; j++) { const q = j / S * TAU, o = Math.cos(q) * r, w = Math.sin(q) * r * 1.05; pos.push(w, y + y / l * o, z + z / l * o); const b = clamp(.5 + 1.6 * Math.sin(k * W * TAU * 3.5 + Math.cos(q) * 1.4)), s = (.38 + .62 * w0) * (.45 + .55 * clamp(.75 + Math.cos(q) * .9)); /* dark between the ribs, and where one turn meets the next */ col.push(...(gold ? [1 * s, (.5 + .16 * b) * s, .06 * s] : [(.92 - .5 * b) * s, (.8 - .68 * b) * s, (.62 - .5 * b) * s])); }
    if (i) for (let j = 0; j < S; j++) { const a = (i - 1) * S + j, b = (i - 1) * S + (j + 1) % S; idx.push(a, a + S, b, b, a + S, b + S); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  // The mouth of the shell opens towards +z.
  const skin = gold ? [1, .72, .3] : [.86, .34, .26], l = [g, ball(.16, 0, Y, .04, skin, 14)]; for (const s of [-1, 1]) l.push(ball(.075, s * .14, Y + .06, .1, [.95, .92, .8], 12), ball(.045, s * .19, Y + .07, .125, [.01, .01, .02], 10));
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; let p = V(Math.cos(a) * .08, Y + Math.sin(a) * .08, .14), r = .038; for (let j = 1; j < 6; j++) { const e = V(Math.cos(a) * (.08 + j * .03) + Math.sin(j * 1.4 + i) * .02, Y + Math.sin(a) * (.08 + j * .03) - j * j * .005, .14 + j * .1); l.push(rod(p, e, r, r * .78, skin, 6)); p = e; r *= .78; } }
  return merge(l);
}

export class Hunt {
  constructor(g, scene, world) {
    this.g = g; this.job = HUNGRY; g.meal = 0; const make = (gold) => { const m = new THREE.Mesh(ammonite(gold), uw(new THREE.MeshPhysicalMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .3, clearcoat: .6, metalness: gold ? .55 : 0, iridescence: gold ? 0 : .5, iridescenceIOR: 1.6 }), { emis: gold ? 'totalEmissiveRadiance+=diffuseColor.rgb*(.5+.3*sin(uTime*4.+vObj.z*5.));' : 'totalEmissiveRadiance+=diffuseColor.rgb*.16;' })); m.castShadow = true; m.visible = false; m.rotation.order = 'YXZ'; m.scale.setScalar(gold ? 2.3 : 1.35); scene.add(m); return m; };
    this.small = make(false); this.big = make(true); this.p = V(); this.v = V(); this.sites = { [CITY]: this.chain(world, V(240, 0, -262), 23), [HOME]: this.chain(world, V(-34, 0, 62), 29) }; this.clear(); }
  chain(world, from, seed) { // hiding places in the open sand, each one a short swim from the last
    const r = rng(seed), all = [], out = [], sea = seed === 23 ? [218, 362, -325, -100] : [-112, 112, 48, 150]; for (let i = 0; i < 6000 && all.length < 90; i++) { const x = sea[0] + r() * (sea[1] - sea[0]), z = sea[2] + r() * (sea[3] - sea[2]), h = height(x, z); if (h > -10 || !inside(x, z, 14) || tunnelAt(x, z, 14) || world.rocks.some((q) => Math.hypot(q.p.x - x, q.p.z - z) < q.r + 4)) continue; all.push(V(x, h, z)); }
    const open = (a, b) => { for (let k = 0; k <= 30; k++) { t1.lerpVectors(a, b, k / 30); t1.y = Math.max(height(t1.x, t1.z) + 3, Math.min(-3, height(a.x, a.z) + 5 + (b.y - a.y) * k / 30)); t2.copy(t1); world.collide(t1, 3); if (t1.distanceTo(t2) > .05) return false; } return true; }; // no wreck or rock in the way
    let at = from; while (out.length < MEALS) { let b = null, bs = 1e9; for (const q of all) { const d = Math.hypot(q.x - at.x, q.z - at.z), s = Math.abs(d - 48) + out.reduce((n, o) => n + Math.max(0, 40 - o.distanceTo(q)), 0) + (open(at, q) ? 0 : 200); if (s < bs) { bs = s; b = q; } } out.push(b); at = b; } return out; }
  get done() { return this.g.meal >= MEALS; }
  get lit() { const g = this.g; return this.done || g.goal > 11 || g.journey.wet > 0; } // the star stones in the sunken city shine
  get calm() { const g = this.g; return g.mount?.key === 'archelon' && g.lockNow() === HUNGRY; } // hunters leave the turtle alone while it looks for food: one chase at a time
  get gold() { return this.g.meal === MEALS - 1; }
  get turtle() { let b = null, d = 1e9; for (const q of this.g.beasts) if (q.key === 'archelon' && q.ridden) { const k = q.pos.distanceTo(this.p); if (k < d) { d = k; b = q; } } return b; } // the one that hunts: this player's, or a friend's
  clear() { Object.assign(this, { state: 'off', land: -1, n: -1, t: 0, power: 1, wait: 0, bites: 0, lost: 0, tire: 0, puff: 0, trail: 0, beep: 0, told: 0 }); this.small.visible = this.big.visible = false; }
  hide(p) { this.state = 'hide'; this.tire = 0; this.power = 1; this.wait = 0; this.p.copy(p); this.p.y = height(p.x, p.z) + (this.gold ? .5 : .25); this.v.set(0, 0, 0); this.yaw = p.x * 7; }
  at() { // The arrow only leads to the right part of the sea. From there on, the smell shows the way, and the arrow comes back if that takes long.
    if (this.state === 'off') return this.sites[this.land < 0 ? CITY : this.land][Math.min(this.g.meal, MEALS - 1)]; return this.g.pos.distanceTo(this.p) > SMELL || this.lost > 22 ? this.p : null; }
  add(n, quiet) { // eaten: by this player, or by a friend
    const g = this.g; if (n <= g.meal) return; const dark = !this.lit; g.meal = n; this.state = 'off'; this.n = -1; if (quiet) return; const last = g.goal === g.goals.length - 1;
    if (this.done) { g.audio.win(); g.audio.charge(); g.gain(30); for (const b of g.beasts) if (b.key === 'archelon' && b.friend) b.happy = 3; if (dark || !last) { if (g.goal === 11) g.look({ pos: g.journey.pyrTop }, 4.6, 34); g.say('Archelon is full!', 'Its shell shines, and the star stones shine back', 'Archelon is full! Its shell shines, and the star stones shine back! Follow the light beams!', 5200); } else g.say('Archelon is full!', 'Its shell shines, and it swims faster', 'Archelon is full! Its shell shines! Now it is the fastest turtle in the sea!', 5000); }
    else if (this.gold) g.say('A golden ammonite!', 'It is big and fast. Bite it three times', 'Now find the golden ammonite! It is big, and full of star light! Bite it three times!', 4600);
    else if (n === 1) g.say('Crunch!', 'Archelon can crack hard shells', 'Crunch! Archelon can crack hard shells with its beak!', 3600); else g.gain(5); }
  bite(m) {
    const g = this.g; m.cry = 1; g.audio.crunch(); g.fx.burst(this.p, 26, this.gold ? { kind: 1, col: [1, .75, .2], size: .9, spd: 8 } : { kind: 2, col: [.7, .5, .4], size: .8, spd: 4 }); if (this.gold && ++this.bites < BITES) { g.pop(this.p, `${this.bites} of ${BITES}!`); g.shake(.2); this.tire *= .5; this.power = 1; this.squirt(m, 1.15); this.safe = .9; return; }
    g.pop(this.p, 'Crunch!'); g.audio.chomp(g.meal); g.heal(); m.happy = 1.6; g.fx.ring(this.p, 5, [1.5, 1.1, .3], .8, false); this.add(g.meal + 1); g.saved(); }
  squirt(m, k = 1) { // away from the turtle, with a cloud of ink
    const g = this.g; t1.copy(this.p).sub(m.pos).setY(0).normalize(); const a = (Math.random() - .5) * 1.5, c = Math.cos(a), s = Math.sin(a), sp = (this.gold ? 21 : 17) * this.power * k; this.v.set((t1.x * c + t1.z * s) * sp, (this.p.y < height(this.p.x, this.p.z) + 3 ? .28 : (Math.random() - .5) * .4) * sp, (t1.z * c - t1.x * s) * sp); this.power *= .74; this.wait = 1.25; g.fx.burst(this.p, 12, { kind: 2, col: this.gold ? [.8, .6, .2] : [.12, .08, .16], size: 1.3, spd: 2.4, life: 1.6 }); g.audio.noise(500, 1500, .25, .35, .9); }
  update(dt, on) { // on: the story asks for the hunt now
    const g = this.g, here = zone(g.pos.x, g.pos.z), land = here === HOME ? HOME : CITY; if (!on || this.done) { if (this.state !== 'off') this.clear(); this.land = land; return; }
    if (this.land !== land || this.n !== g.meal || this.state === 'off') { if (this.n !== g.meal) this.bites = 0; this.land = land; this.n = g.meal; this.lost = 0; this.hide(this.sites[land][g.meal]); }
    if (this.calm && g.hunter && !g.hunter.o.boss) { g.hunter.sleep = 6; g.hunter.set('roam'); g.hunter = null; }
    const gold = this.gold, m = gold ? this.big : this.small, w = this.turtle, d = w ? this.p.distanceTo(w.pos) : 1e9, mine = w && w === g.mount && !g.pillion, r = gold ? 1.1 : .65; this.t += dt; this.safe = (this.safe || 0) - dt; this.small.visible = !gold; this.big.visible = gold; m.visible = this.p.distanceTo(g.cam.position) < 130;
    if (this.state === 'hide') { if ((this.puff -= dt) < 0) { this.puff = .22; t1.copy(this.p); t1.y += .8; g.fx.add(t1, t2.set(0, 1.5, 0), gold ? .34 : .22, 2.6, 0, [.8, .95, 1]); } if (d < 11) { this.state = 'dart'; g.fx.burst(this.p, 24, { kind: 2, col: [.75, .66, .48], size: 1.6, spd: 4 }); this.squirt(w); if (mine && !this.told) { this.told = 1; g.say('It swims away!', 'Go fast, and catch it', 'It swims away! Go fast, and catch it!', 3000); } } }
    else { this.wait -= dt; this.v.multiplyScalar(Math.exp(-dt * 1.5)); this.p.addScaledVector(this.v, dt); hold(this.p, 9); g.world.collide(this.p, r + .4); const h = height(this.p.x, this.p.z) + r + .5; if (this.p.y < h) { this.p.y += (h - this.p.y) * damp(9, dt); this.v.y = Math.max(0, this.v.y); } this.p.y = Math.min(this.p.y, -1.8);
      if (this.wait < 0 && d < 15 && this.power > .2) this.squirt(w); if (w) this.tire += dt; if (this.tire > 12 && d < 60) this.p.addScaledVector(t1.copy(w.pos).sub(this.p).normalize(), 2.5 * dt); /* a tired one cannot get away, so a long chase always ends */ if (d > 60) this.hide(this.p); else if (this.v.length() < 3 && this.power <= .2) this.v.y += Math.sin(this.t * 3) * dt; }
    // The shell goes first. In the sand it lies on its side, half covered.
    const sp = this.v.length(), dart = this.state === 'dart'; if (dart && sp > 1) { const y = Math.atan2(-this.v.x, -this.v.z) - this.yaw; this.yaw += Math.atan2(Math.sin(y), Math.cos(y)) * damp(10, dt); } m.position.copy(this.p); m.rotation.set(dart ? clamp(this.v.y * .05, -.6, .6) + Math.sin(this.t * 5) * .06 : -.3, this.yaw, dart ? Math.sin(this.t * 3) * .1 : 1.05 + Math.sin(this.t * 1.5) * .04); if (dart && sp > 5 && Math.random() < dt * 30) g.fx.burst(this.p, 1, { size: .2, spd: 1, spread: .5 }); if (gold && Math.random() < dt * 14) g.fx.burst(this.p, 1, { kind: 1, col: [1, .8, .3], size: .5, spd: 1.5, spread: 1.2 });
    if (!w) return; if (w === g.mount) { this.smell(dt, w, d); this.lost = dart ? 0 : d < SMELL + 25 ? this.lost + dt : 0; }
    if (mine && this.safe <= 0 && dart) { w.maw(t1); if (Math.min(t1.distanceTo(this.p), d - w.rad * .6) < 1.5 + r + clamp((this.tire - 8) * .12, 0, 2.4)) this.bite(w); } }
  smell(dt, w, d) { // golden specks drift from the nose of the turtle to the food, and a soft beep gets quicker
    const g = this.g; if (d > SMELL + 25 || this.state === 'dart') return; const near = clamp(1 - d / (SMELL + 25)); w.maw(t1); t2.copy(this.p).sub(t1).normalize(); if ((this.trail -= dt) < 0) { this.trail = .022; const k = Math.min(4 + Math.random() * 18, d), a = this.t * 2.4 - k * .55 + (Math.random() < .5 ? Math.PI : 0), R = .9 + k * .07; t3.copy(t1).addScaledVector(t2, k); t3.x += Math.cos(a) * R * t2.z; t3.z -= Math.cos(a) * R * t2.x; t3.y += 1 + Math.sin(a) * R; g.fx.add(t3, t1.copy(t2).multiplyScalar(4), .6 + near * .5, 1.2, 1, [1.3, .8, .15]); }
    if ((this.beep -= dt) < 0) { this.beep = 1.7 - near * 1.35; g.audio.tone(420 + near * 420, 520 + near * 480, .09, .09, 'sine', 0, .3); } }
}
