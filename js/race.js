// Races: ride a friend through the rings against the clock. One course on land, one in the sea and one in the air. The best times are kept.
import * as THREE from 'three';
import { uw } from './water.js';
import { V, ball, clamp, damp, merge, rod, tint } from './geo.js';

const TAU = Math.PI * 2, Z = V(0, 0, 1), t1 = V(), t2 = V();
// Points as [x, z] on land, and [x, height, z] in the sea and in the air. The rings move away from trees and rocks by themselves.
export const COURSES = [
  { id: 'land', name: 'Jungle race', R: 3.3, pace: 13, at: [[14, -28], [36, -24], [60, -28], [82, -42], [88, -58], [64, -56], [44, -64], [22, -68], [2, -80], [-14, -92], [-30, -92], [-52, -92], [-66, -74], [-62, -54], [-46, -42], [-30, -32], [-8, -30]] },
  { id: 'sea', name: 'Ocean race', R: 3.4, pace: 15.5, at: [[2, -5.5, 36], [22, -7, 46], [42, -5, 58], [36, -14, 76], [16, -20, 84], [-6, -12, 76], [-22, -6, 62], [-42, -12, 58], [-62, -9, 64], [-88, -14, 70], [-92, -8, 50], [-66, -5, 40], [-40, -8, 44], [-18, -4, 36]] },
  { id: 'air', name: 'Sky race', R: 4.6, pace: 17, at: [[-10, 13, -12], [20, 19, -26], [52, 24, -40], [84, 28, -62], [92, 34, -96], [60, 27, -108], [28, 24, -98], [0, 30, -84], [-34, 23, -70], [-66, 30, -84], [-94, 26, -62], [-90, 18, -24], [-74, 14, 14], [-38, 9, 34], [2, 12, 30], [30, 16, 8], [10, 12, -10]] }];
export const show = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;

export class Race {
  // rules: { open(): races may start, saved() }
  constructor(g, scene, rules) {
    Object.assign(this, { g, rules, c: null, t: 0, i: 0, best: [0, 0, 0], told: {}, el: document.getElementById('count') }); const w = g.world;
    const ring = (n) => { const l = [tint(new THREE.TorusGeometry(1, .065, 12, 56), 1, .5, .03)]; for (let i = 0; i < n; i++) { const a = i / n * TAU; l.push(ball(.095, Math.cos(a), Math.sin(a), 0, i % 2 ? [1, .3, .3] : [.25, .8, 1], 12)); } return merge(l); }; this.geo = ring(10);
    const mat = (k) => uw(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .35, transparent: true, opacity: k ? 1 : .6, fog: false }), { emis: `totalEmissiveRadiance+=diffuseColor.rgb*${k ? '(.55+.2*sin(uTime*5.))' : '.25'};` }); const [now, next] = [mat(1), mat(0)];
    this.a = new THREE.Mesh(this.geo, now); this.b = new THREE.Mesh(this.geo, next); for (const m of [this.a, this.b]) { m.visible = false; scene.add(m); }
    const ghost = new THREE.Mesh(this.geo, new THREE.MeshBasicMaterial({ color: 0xffc23a, transparent: true, opacity: .4, depthFunc: THREE.GreaterDepth, depthWrite: false, fog: false })); ghost.renderOrder = 4; this.a.add(ghost); // the next ring shows through trees and rocks
    const post = (x) => [rod(V(x, -4, 0), V(x, 1.4, 0), .05, .04, [.36, .24, .13], 8), ball(.09, x, 1.45, 0, [1, .72, .16], 10)], flags = []; for (let i = 0; i < 14; i++) for (let j = 0; j < 2; j++) flags.push(tint(new THREE.BoxGeometry(2 / 14, .13, .03).translate(-1 + (i + .5) * 2 / 14, 1.2 + j * .13, 0), ...((i + j) % 2 ? [.95, .95, .92] : [.05, .05, .06]))); const sign = merge([...post(-1), ...post(1), ...flags]);
    this.list = COURSES.map((o, n) => { const p = o.at.map((q) => (q.length === 2 ? V(q[0], 0, q[1]) : V(...q))); p.forEach((q) => this.place(q, o, w)); const dir = p.map((q, i) => t1.copy(p[Math.min(i + 1, p.length - 1)]).sub(p[Math.max(i - 1, 0)]).setY(n === 0 ? 0 : (p[Math.min(i + 1, p.length - 1)].y - p[Math.max(i - 1, 0)].y) * .5).normalize().clone()); let L = 0; for (let i = 1; i < p.length; i++) L += p[i].distanceTo(p[i - 1]);
      const c = { ...o, n, p, dir, len: L, par: [L / o.pace, L / o.pace * 1.35] }; const m = c.gate = new THREE.Mesh(n ? this.geo : sign, n ? next : now); m.scale.setScalar(o.R); m.position.copy(p[0]); m.quaternion.setFromUnitVectors(Z, dir[0]); m.castShadow = !n; m.visible = false; scene.add(m); return c; });
    for (const q of this.list[0].p) w.mow(q.x, q.z, 3.2);
  }
  place(q, o, w) { // on open ground, or at a safe depth
    if (o.id === 'land') { for (let k = 0; k < 40; k++) { let far = true; for (const [x, z, r] of [...w.trees.filter((t) => !t.slim).map((t) => [t.x, t.z, t.r]), ...w.rocks.map((r) => [r.p.x, r.p.z, r.r]), ...this.g.techs0.map((p) => [p.x, p.z, 2.5])]) { const dx = q.x - x, dz = q.z - z, d = Math.hypot(dx, dz) || .01, m = r + 4.2; if (d < m) { q.x += dx / d * (m - d + .1); q.z += dz / d * (m - d + .1); far = false; } } if (far) break; } q.y = w.height(q.x, q.z) + 2; }
    else if (o.id === 'sea') q.y = Math.max(q.y, w.height(q.x, q.z) + 5); else q.y = Math.max(q.y, Math.max(0, w.height(q.x, q.z)) + 7); }
  get on() { return !!this.c; }
  fits(c, m) { return !!m && m !== this.g.ship && m !== this.g.robo && !this.g.pillion && (m.o.kind === c.id || !!m.o.all); }
  stars(n) { const b = this.best[n], c = this.list[n]; return !b ? 0 : b <= c.par[0] ? 3 : b <= c.par[1] ? 2 : 1; }
  get total() { return this.stars(0) + this.stars(1) + this.stars(2); }
  get spot() { return this.c && this.c.p[this.i]; }
  gateNear() { const g = this.g; return this.on || !this.rules.open() ? null : this.list.find((c) => c.gate.visible && Math.hypot(g.pos.x - c.p[0].x, g.pos.z - c.p[0].z) < 7 + (g.mount ? g.mount.rad : 0) && Math.abs(g.pos.y - c.p[0].y) < 9); }
  near() { const g = this.g; if (this.on) return null; const c = this.gateNear(); return !c ? null : this.fits(c, g.mount) ? { label: `Start the ${c.name.toLowerCase()}`, go: () => this.start(c) } : g.mount || g.buck.on ? null : { label: { land: 'Ride a friend to race', sea: 'Ride a sea friend to race', air: 'Ride a flying friend to race' }[c.id] }; }
  start(c) {
    const g = this.g, m = g.mount; Object.assign(this, { c, i: 1, t: -3.2, was: 4 }); c.gate.visible = c.id === 'land'; m.pos.copy(c.p[0]); if (c.id === 'land') m.pos.y = g.world.height(m.pos.x, m.pos.z); m.yaw = g.yaw = g.cyaw = Math.atan2(c.p[1].x - c.p[0].x, c.p[1].z - c.p[0].z); m.pitch = g.pitch = 0; g.speed = m.speed = 0; g.pos.copy(m.pos); g.energy = 1; g.snap(); this.el.hidden = false; this.el.classList.remove('hot'); this.rings();
    g.shout(c.name, 'Ride through every ring', 2600); }
  rings() { const c = this.c, set = (m, i, k) => { m.visible = !!c && i < c.p.length; if (m.visible) { m.position.copy(c.p[i]); m.quaternion.setFromUnitVectors(Z, c.dir[i]); m.scale.setScalar(c.R * k); } }; set(this.a, this.i, 1); set(this.b, this.i + 1, .8); }
  stop(why) { if (!this.on) return; this.c = null; this.el.hidden = true; this.rings(); if (why) { this.g.shout(why, 'Go back to the start to try again', 2600); } }
  // While it counts down, nobody moves.
  get wait() { return this.on && this.t < 0; }
  update(dt) {
    const g = this.g, c = this.c; if (!c) { const open = this.rules.open(); for (const q of this.list) q.gate.visible = open && (q.id === 'land' ? g.goal > 2 : q.id === 'sea' ? g.goal > 5 : g.goal > 14) && g.cam.position.distanceTo(q.p[0]) < 170 && (q.id === 'sea') === (g.cam.position.y < 0); const n = this.gateNear(); if (n && !this.told[n.id] && g.feed.rules.quiet()) { this.told[n.id] = 1; if (!this.best[n.n]) g.say(n.name, 'Go through the rings as fast as you can', 'Look, a race! Ride a friend through all the rings, as fast as you can!', 4200); } return; }
    if (!this.fits(c, g.mount)) { this.stop('The race stopped'); return; } if (g.cine) return; g.safe = Math.max(g.safe, 3); this.t += dt; const m = g.mount;
    if (this.t < 0) { const n = Math.ceil(-this.t); if (n < this.was && n <= 3) { this.was = n; this.beat(String(n)); g.audio.tone(440, 440, .16, .2); g.audio.say(['One!', 'Two!', 'Three!'][n - 1]); } return; }
    if (this.was) { this.was = 0; g.audio.tone(880, 880, .4, .22); g.audio.say('Go!'); g.pop(m.pos, 'Go!'); this.el.classList.remove('beat'); } this.el.textContent = this.t.toFixed(1); const p = c.p[this.i], d = c.dir[this.i]; t1.copy(m.pos); if (c.id === 'land') t1.y += 1.2; else if (m.o.ride) t1.y += .2; const gap = t2.copy(t1).sub(p), side = gap.dot(d), out = Math.sqrt(Math.max(0, gap.lengthSq() - side * side));
    this.a.scale.setScalar(c.R * (1 + .04 * Math.sin(g.time * 6))); this.b.scale.lerp(t2.setScalar(c.R * .8), damp(6, dt));
    if (Math.abs(side) < 1.6 + g.speed * dt + m.rad * .5 && out < c.R + .7 + m.rad * .35) this.pass(p); else if (gap.length() > 95) this.stop('Too far away!');
  }
  beat(t) { const e = this.el; e.textContent = t; e.classList.remove('beat'); void e.offsetWidth; e.classList.add('beat'); }
  pass(p) {
    const g = this.g, c = this.c; this.i++; g.energy = Math.min(1, g.energy + .25); g.audio.tone(520 + this.i * 34, 1040 + this.i * 68, .16, .2, 'triangle'); g.fx.burst(p, 26, { kind: 1, col: [1, .8, .2], size: .7, spd: 8 }); if (this.i < c.p.length) { this.rings(); return; }
    const n = c.n, t = Math.round(this.t * 10) / 10, old = this.best[n], best = !old || t < old, was = this.stars(n); if (best) this.best[n] = t; const s = t <= c.par[0] ? 3 : t <= c.par[1] ? 2 : 1; this.stop(''); g.audio.win(); g.party = Math.max(g.party || 0, 6); g.mount.happy = 0; for (let i = 0; i < 5; i++) g.sparks?.pop(t1.set(p.x + (Math.random() - .5) * 30, Math.max(p.y, 0) + 16 + Math.random() * 12, p.z + (Math.random() - .5) * 30), 14);
    g.gain(best ? 12 + 6 * Math.max(0, this.stars(n) - was) : 5); g.shout(`${'★'.repeat(s)}${'☆'.repeat(3 - s)}  ${show(t)}`, best && old ? 'A new best time!' : best ? c.name : `Your best time is ${show(this.best[n])}`, 5200); g.audio.say(best && old ? 'A new best time! You are so fast!' : s === 3 ? 'Three stars! You are so fast!' : 'You did it! What a race!'); this.rules.saved(); }
  pack() { return this.best.map((b) => Math.round(b * 10)); }
  load(l) { if (Array.isArray(l)) this.best = [0, 1, 2].map((i) => (Number.isInteger(l[i]) && l[i] > 50 && l[i] < 36000 ? l[i] / 10 : 0)); }
  clear() { this.stop(''); this.best = [0, 0, 0]; this.told = {}; }
}
