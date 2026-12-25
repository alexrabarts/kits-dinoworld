// Making friends: pick up the food that an animal likes, aim at its mouth, and let go when the ring is green.
// A miss is never lost: the animal eats the food from the ground, and likes the hero a little more.
// Also the babies: some eggs hatch, and the little one follows the hero and sniffs out food.
import * as THREE from 'three';
import { uw } from './water.js';
import { Beast, SPECIES } from './beasts.js';
import { V, ball, clamp, damp, merge, rod, tint } from './geo.js';

const RED = [.85, .06, .1], LEAF = [.16, .5, .1], SILVER = [.45, .62, .72], MEAT = [.72, .2, .12], BONE = [.92, .86, .7];
const model = {
  berries: () => [ball(.13, -.09, 0, 0, RED), ball(.13, .1, .02, .04, RED), ball(.13, 0, .12, -.03, [.7, .03, .16]), tint(new THREE.ConeGeometry(.09, .1, 5).translate(0, .26, -.03), ...LEAF)],
  ferns: () => [-2, -1, 0, 1, 2].flatMap((i) => { const a = i * .42, tip = (k) => V(Math.sin(a) * k, Math.cos(a) * k * .75 - .2, i % 2 * .06 * k), l = [rod(tip(0), tip(.75), .025, .012, [.2, .32, .07], 5)]; for (let k = 1; k < 7; k++) { const p = tip(k * .11), w = .19 - k * .02; l.push(tint(new THREE.SphereGeometry(1, 7, 5).scale(w, .035, .02).rotateZ(-a).translate(p.x, p.y, p.z), .12, .42 + k * .03, .08)); } return l; }),
  melon: () => [tint(new THREE.SphereGeometry(.27, 18, 13).scale(1.18, 1, 1), .2, .55, .12), ...[0, 1, 2, 3, 4, 5].map((i) => tint(new THREE.TorusGeometry(.272, .012, 5, 30).rotateY(i * Math.PI / 6).scale(1.18, 1, 1), .06, .26, .05))],
  fish: () => [tint(new THREE.SphereGeometry(1, 18, 12).scale(.11, .16, .34), ...SILVER), tint(new THREE.ConeGeometry(.17, .22, 4).scale(.3, 1, 1).rotateX(Math.PI / 2).translate(0, 0, -.4), .3, .46, .58), ball(.03, .075, .05, .22, [.02, .02, .03]), ball(.03, -.075, .05, .22, [.02, .02, .03])],
  meat: () => [tint(new THREE.SphereGeometry(1, 18, 12).scale(.19, .19, .25).translate(0, 0, .06), ...MEAT), rod(V(0, 0, -.1), V(0, 0, -.42), .05, .04, BONE, 8), ball(.07, .045, 0, -.44, BONE), ball(.07, -.045, 0, -.44, BONE)] };
const LIKES = { triceratops: 'ferns', parasaurolophus: 'ferns', ankylosaurus: 'ferns', alamosaurus: 'ferns', pachycephalosaurus: 'melon', trex: 'meat', carnotaurus: 'meat', velociraptor: 'meat' }, WORD = { berries: 'berries', ferns: 'ferns', melon: 'a melon', fish: 'fish', meat: 'meat' };
const likes = (b) => LIKES[b.key] || (b.o.all ? 'melon' : 'fish'), plain = (b) => ({ ferns: 'berries', melon: 'berries', meat: 'fish', fish: 'meat' }[likes(b)]); // the plain food never runs out
const REACH = 12, NEAR = 30, TALL = 7, BAG = 6;
// How many eggs the hero has found when a baby hatches
const CHICKS = [[3, 'triceratops', .17, 'A baby Triceratops!'], [9, 'parasaurolophus', .16, 'A baby Parasaurolophus!'], [16, 'velociraptor', .5, 'A baby Velociraptor!'], [24, 'ankylosaurus', .19, 'A baby Ankylosaurus!'], [32, 'trex', .13, 'A baby Tyrannosaurus rex!']];
const $ = (id) => document.getElementById(id), HEART = 'M12 21S2.500 14.700 2.500 8.300A5.300 5.300 0 0 1 12 5.200a5.300 5.300 0 0 1 9.500 3.100C21.500 14.700 12 21 12 21z';
const t1 = V(), t2 = V(), t3 = V(), t4 = V(), t5 = V();

export class Feeding {
  // rules: { can(b), need, fed(b, n), quiet() }
  constructor(g, scene, rules) {
    Object.assign(this, { g, rules, b: null, on: false, by: null, aim: V(), rest: V(), good: false, fly: null, bag: {}, wait: 0, hint: 0 }); const mat = uw(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .45, clearcoat: .4 }), { emis: 'totalEmissiveRadiance+=diffuseColor.rgb*.25;' });
    this.shape = Object.fromEntries(Object.entries(model).map(([k, f]) => [k, merge(f())])); const add = (n = 'berries') => { const m = new THREE.Mesh(this.shape[n], mat); m.castShadow = true; m.visible = false; scene.add(m); return m; };
    this.snack = add(); this.held = add(); this.items = Array.from({ length: 3 }, () => ({ m: add(), kind: '', on: false }));
    const dot = new THREE.MeshBasicMaterial({ color: 0xffe07a, fog: false }), dg = new THREE.SphereGeometry(.055, 10, 8); this.dots = Array.from({ length: 9 }, () => { const m = new THREE.Mesh(dg, dot); m.visible = false; scene.add(m); return m; });
    $('trust').innerHTML = '';
  }
  // ---------- Which animal ----------
  near(b) { b.maw(t1); return Math.hypot(t1.x - this.g.pos.x, t1.z - this.g.pos.z) - (this.g.mount ? this.g.mount.rad : 0); }
  pick(want) {
    const g = this.g; let best = null, d = 1e9; for (const b of g.beasts) { if (b === g.mount || b.friend || !b.root.visible || b.pos.distanceToSquared(g.pos) > 1600 || !this.rules.can(b) || (b.o.kind === 'sea' ? !g.swim && !g.mount : g.swim && b.o.kind === 'land')) continue; const k = this.near(b); if (k > REACH || Math.abs(t1.y - g.pos.y) > 16) continue; const s = k - (b.key === want ? 20 : 0); if (s < d) { d = s; best = b; } } return best; }
  target(b) { const f = this.food(b), n = this.bag[f]; return { label: this.on ? (this.good ? 'Let go!' : 'Wait for green') : `Throw ${WORD[f]}${n ? ` (${n})` : ''}`, go: () => this.quick(), feed: true, b }; }
  food(b) { const f = likes(b); return this.bag[f] > 0 ? f : plain(b); }
  size(b) { return clamp(.42 + b.rad * .35, .5, 1.25); } // how near to the mouth is near enough
  // ---------- Hold, aim, let go ----------
  press(by) { const b = this.g.target?.feed && this.g.target.b; if (!b || this.on || this.fly) return false; this.on = true; this.by = by; this.last = null; this.aim.copy(this.rest); return true; }
  drag(dx, dy) { const c = this.g.cam, k = 2 * Math.tan(c.fov * Math.PI / 360) * c.position.distanceTo(this.spot(t1)) / innerHeight; this.move(dx * k, -dy * k); }
  move(x, y) { const e = this.g.cam.matrixWorld.elements; this.aim.add(t2.set(e[0], e[1], e[2]).multiplyScalar(x)).add(t2.set(e[4], e[5], e[6]).multiplyScalar(y)); t2.copy(this.aim).sub(this.rest).clampLength(0, this.size(this.b) * 3); this.aim.copy(this.rest).add(t2); }
  release(by) { if (!this.on || this.by !== by) return; this.on = false; this.toss(); }
  cancel() { this.on = false; this.by = null; }
  quick() { if (this.on || this.fly || (this.g.bot && !this.good)) return; this.toss(); }
  spot(out) { return out.copy(this.b.pos).add(this.aim); }
  toss() {
    const g = this.g, b = this.b; if (!b || this.fly) return; const kind = this.food(b), top = this.high(b), hit = this.good; if (this.bag[kind]) this.bag[kind]--; g.hero.toss = .34; g.hero.cock = false; g.audio.tone(260, 620, .16, .14, 'sine');
    const from = this.hand(V()), to = this.spot(V()); if (top) to.y = Math.min(to.y, g.pos.y + TALL - 1.5); this.fly = { t: 0, T: .3 + from.distanceTo(to) * .022, from, to, b, hit, kind, top, shut: b.gape < .55, liked: kind === likes(b) }; if (hit) b.wait = this.fly.T + .1; this.snack.geometry = this.shape[kind];
  }
  hand(out) { const g = this.g; return out.copy(g.mount ? g.hero.root.position : g.pos).add(t5.set(-Math.cos(g.hero.root.rotation.y) * .2, g.swim ? .3 : 1.15, Math.sin(g.hero.root.rotation.y) * .2)); }
  high(b) { b.maw(t4); return t4.y - this.hand(t3).y > TALL; } // too high to throw
  land(f) {
    const g = this.g, b = f.b, first = !this.rules.known(b), k = (f.liked ? 2 : 1) * (first ? 1 : 2); // a second friend of the same kind is quicker
    if (f.hit) { b.maw(t1); b.chew = 1; b.wait = 0; if (b.dizzy) b.t = Math.max(0, b.t - 2.2); g.audio.chomp(b.fed); g.fx.burst(t1, 14, { kind: 1, col: [1, .35, .5], size: .6, spd: 4 }); g.pop(t1, f.liked ? 'Yum yum!' : 'Yum!'); g.heal(); this.show = g.time + 2.5; this.rules.fed(b, b.o.all ? 1 : 2 * k); return; }
    this.crumb = { p: f.to.clone(), t: 1.15, b, n: b.o.all ? 1 : k }; b.peck = 1.3; g.pop(f.to, f.top ? 'Too high!' : f.shut ? 'Wait for green!' : 'Nearly!'); if (f.top && !this.told) { this.told = true; g.say('Its head is too high!', 'Wait for it to look down', 'Its head is too high! Wait for it to look down!', 3000); }
  }
  // ---------- Food on the ground ----------
  forage(dt) {
    const g = this.g; this.wait -= dt; for (const i of this.items) { if (!i.on) continue; const m = i.m; m.rotation.y += dt * 1.6; m.position.y = i.y + Math.sin(g.time * 2.4 + i.y * 9) * .08; const d = m.position.distanceTo(g.mid); if (d < 1.7 + (g.mount ? g.mount.rad : 0)) this.take(i); else if (d > 60) i.on = m.visible = false; }
    if (this.wait > 0) return; this.wait = 1.2; const slot = this.items.find((i) => !i.on); if (!slot) return; let b = null, d = NEAR; for (const q of g.beasts) if (!q.friend && !q.o.all && q.root.visible && this.rules.soon(q)) { const k = q.pos.distanceTo(g.pos); if (k < d && (q.o.kind !== 'sea' || g.pos.y < 0)) { d = k; b = q; } } if (!b || (this.bag[likes(b)] || 0) >= BAG) return;
    for (let n = 0; n < 8; n++) { const a = Math.random() * 6.283, r = 4 + Math.random() * 7, c = d > 14 ? b.pos : g.pos, x = c.x + Math.sin(a) * r, z = c.z + Math.cos(a) * r, h = g.world.height(x, z), sea = b.o.kind === 'sea'; if (!g.world.inside(x, z) || (sea ? h > -3 : h < .4) || Math.abs(h - g.pos.y) > (sea ? 99 : 5)) continue; t1.set(x, 0, z); g.world.collide(t1, .8, true); if (Math.hypot(t1.x - x, t1.z - z) > .05) continue;
      slot.kind = likes(b); slot.y = sea ? clamp(g.pos.y + (Math.random() - .5) * 4, h + 1, -1) : h + .55; slot.m.geometry = this.shape[slot.kind]; slot.m.position.set(x, slot.y, z); slot.m.scale.setScalar(1.5); slot.on = slot.m.visible = true; return; } }
  take(i, kid) { const g = this.g, n = this.bag[i.kind] = Math.min(BAG, (this.bag[i.kind] || 0) + 1); i.on = i.m.visible = false; this.wait = Math.max(this.wait, 5); g.audio.tone(520 + n * 60, 980 + n * 80, .14, .16, 'sine'); g.pop(i.m.position, kid ? 'Found some!' : 'Got it!'); if (!this.liked && this.rules.quiet()) { this.liked = true; g.say('A favourite food!', 'It gives twice as much love', 'You found a favourite food! It gives twice as much love!', 3600); } }
  // ---------- Every frame ----------
  update(dt, live) {
    const g = this.g, T = g.target, was = this.b, b = this.on ? this.b : T?.feed ? T.b : null; if (!live || (this.on && (b.friend || !this.rules.can(b) || this.near(b) > REACH + 6))) this.cancel(); if (live) this.forage(dt); this.b = live && b && !b.friend ? b : null;
    if (this.fly) { const f = this.fly, m = this.snack; f.t += dt / f.T; if (f.hit) f.b.maw(f.to); const k = clamp(f.t); m.visible = true; m.position.lerpVectors(f.from, f.to, k); m.position.y += Math.sin(k * Math.PI) * (.5 + f.from.distanceTo(f.to) * .09); m.rotation.x += dt * 9; m.scale.setScalar(1.25); if (f.hit && f.b.key === 'velociraptor' && (1 - f.t) * f.T < .28 && !(f.b.leap > 0)) f.b.leap = 1; if (f.t >= 1) { this.fly = null; m.visible = !f.hit; this.land(f); } }
    if (this.crumb) { const c = this.crumb, m = this.snack; c.t -= dt; const h = Math.max(g.world.height(c.p.x, c.p.z) + .18, c.p.y < 0 && c.b.o.kind === 'sea' ? c.p.y - 1.5 : -.4); c.p.y = Math.max(h, c.p.y - dt * (g.swim ? 2 : 9)); if (!this.fly) m.position.copy(c.p); if (c.t <= 0) { this.crumb = null; if (!this.fly) m.visible = false; if (!c.b.friend) { g.audio.noise(1400, 500, .06, .25, 1.4); this.show = g.time + 2; this.rules.fed(c.b, c.n); } } }
    const q = this.b; g.hero.cock = this.on; this.held.visible = this.on; for (const d of this.dots) d.visible = false; if (!q) { this.good = false; $('ring').hidden = $('aim').hidden = true; this.trust(this.g.time < (this.show || 0) ? was || this.old : null); return; }
    this.old = q; q.woo = .4; q.maw(t1); t2.copy(t1).sub(q.pos); if (q !== was) { this.rest.copy(t2); this.aim.copy(t2); } t4.copy(this.rest); this.rest.lerp(t2, damp(q.bow > .3 ? 4 : .9, dt)); if (this.on) this.aim.add(t4.subVectors(this.rest, t4)); /* a held aim goes with the head when it comes down */ const r = this.size(q);
    if (this.on) { t3.copy(t2).sub(this.aim); if (t3.length() < r * 1.6) this.aim.addScaledVector(t3, damp(1.6, dt)); /* a little help */ } else this.aim.copy(this.rest);
    const off = this.aim.distanceTo(t2); this.good = !this.fly && q.chew <= 0 && q.gape > .55 && off < r * (this.on ? 1.1 : 1.6) && !this.high(q); q.maw(t1);
    if (this.on) { this.held.geometry = this.shape[this.food(q)]; this.hand(this.held.position); this.held.position.y += .25; const a = this.held.position, z = this.spot(t2); this.dots.forEach((d, i) => { const k = (i + 1 + (g.time * 2 % 1)) / 11; d.visible = true; d.position.lerpVectors(a, z, k); d.position.y += Math.sin(k * Math.PI) * (.5 + a.distanceTo(z) * .09); }); }
    if (!this.hinted && this.rules.quiet() && live) { this.hinted = true; const touch = document.body.classList.contains('touch'); g.say('Aim at its mouth!', touch ? 'Hold the button. Let go when the ring is green' : 'Hold E. Let go when the ring is green', 'Hold the button, and aim at its mouth! Let go when the ring is green!', 5200); }
    this.circle('ring', t1, r, this.good ? 'good' : this.high(q) ? 'far' : ''); this.circle('aim', this.on ? this.spot(t2) : null, r * .5, this.good ? 'good' : ''); this.trust(q);
  }
  circle(id, p, r, cls) { const e = $(id), c = this.g.cam; if (!p) { e.hidden = true; return; } const L = c.position.distanceTo(p); t3.copy(p).project(c); e.hidden = t3.z > 1 || Math.abs(t3.x) > 1.05 || Math.abs(t3.y) > 1.05; if (e.hidden) return; const s = Math.max(id === 'ring' ? 74 : 34, r * 2 * innerHeight / (2 * Math.tan(c.fov * Math.PI / 360) * L)); e.className = cls; e.style.width = e.style.height = `${s.toFixed(0)}px`; e.style.left = `${(t3.x * .5 + .5) * 100}%`; e.style.top = `${(.5 - t3.y * .5) * 100}%`; if (id === 'ring') this.px = [(t3.x * .5 + .5) * innerWidth, (.5 - t3.y * .5) * innerHeight, s]; }
  over(x, y) { return !!this.b && !$('ring').hidden && !!this.px && Math.hypot(x - this.px[0], y - this.px[1]) < Math.max(80, this.px[2]); } // is this point of the screen on the mouth?
  trust(b) { // the hearts over its head
    const e = $('trust'), c = this.g.cam; e.hidden = !b || (b.friend && b.happy <= 0); if (e.hidden) return; const n = Math.ceil(b.need / 2), full = b.friend ? b.need : b.fed, k = `${n}:${full}`; if (e.dataset.k !== k) { e.dataset.k = k; e.innerHTML = Array.from({ length: n }, (_, i) => `<svg viewBox="0 0 24 24" class="${full >= i * 2 + 2 ? 'all' : full > i * 2 ? 'half' : ''}"><path d="${HEART}"/><path class="f" d="${HEART}"/></svg>`).join(''); }
    b.maw(t3); t3.y += .5 + b.rad * .75; t3.project(c); e.hidden = t3.z > 1 || Math.abs(t3.x) > 1.1; e.style.left = `${clamp(t3.x * .5 + .5, .16, .84) * 100}%`; e.style.top = `${clamp(.5 - t3.y * .5 - .035, .2, .62) * 100}%`; }
  // ---------- Reset ----------
  clear() { this.cancel(); this.b = this.fly = this.crumb = null; this.bag = {}; this.hinted = this.told = this.liked = false; this.snack.visible = this.held.visible = false; for (const i of this.items) i.on = i.m.visible = false; }
}

export class Chicks {
  constructor(g, scene, feed) { this.g = g; this.feed = feed; this.list = CHICKS.map(([at, key, k, say], i) => { const b = new Beast(scene, key, V(0, 0, 0), i + 2); if (b.stars) { scene.remove(b.stars); b.stars = null; } b.friend = b.ridden = true; b.full = k; b.neck?.[2].scale.setScalar(1.35); b.root.visible = false; return { at, b, say, out: false, i }; }); }
  born(p) { const g = this.g, c = this.list.find((q) => !q.out && g.eggs >= q.at); if (!c) return; c.out = true; c.b.pos.copy(p); c.b.yaw = Math.atan2(g.pos.x - p.x, g.pos.z - p.z); c.b.size(.03); c.b.happy = 2.5; g.audio.shell(); g.audio.roar(2.6); g.fx.burst(p, 40, { kind: 1, col: [1, .95, .8], size: .6, spd: 7 }); g.say(c.say, 'It wants to follow you', `${c.say} It wants to follow you!`, 4200); }
  update(dt, live) {
    const g = this.g, m = g.mount, w = g.world, away = g.swim || (m && m.o.kind !== 'land') || !live; let n = 0; for (const c of this.list) {
      const b = c.b; if (g.eggs < c.at) { c.out = false; b.root.visible = false; continue; } if (!c.out) { c.out = true; b.size(b.full); b.root.visible = false; } const i = n++; // a loaded game: they are here already
      if (away && live) { if (b.root.visible) { b.root.visible = false; g.fx.burst(b.pos, 8, { kind: 2, col: [.8, .75, .6], size: .5, spd: 2 }); } continue; } if (!live) { if (b.root.visible) b.pose(dt, g, 0, 1); continue; }
      const back = 2 + i * .9 + (m ? m.rad * 2 + m.o.len * .35 : 0), side = (i % 2 ? 1 : -1) * (.9 + (m ? m.rad : 0)); t1.set(g.pos.x - Math.sin(g.yaw) * back + Math.cos(g.yaw) * side, 0, g.pos.z - Math.cos(g.yaw) * back - Math.sin(g.yaw) * side); let far = Math.hypot(b.pos.x - t1.x, b.pos.z - t1.z);
      if (!b.root.visible || far > 24 || Math.abs(b.pos.y - g.pos.y) > 9) { if (w.height(t1.x, t1.z) < .2 || g.air) { b.root.visible = far < 24 && b.root.visible; continue; } b.pos.copy(t1); b.pos.y = w.height(t1.x, t1.z); b.yaw = g.yaw; b.root.visible = true; b.gait?.reset(); far = 0; }
      const food = !m && this.feed.items.find((q) => q.on && q.m.position.distanceTo(g.pos) < 11 && Math.abs(q.m.position.y - g.pos.y) < 3); if (food && i === n - 1) { t1.copy(food.m.position); far = Math.hypot(b.pos.x - t1.x, b.pos.z - t1.z) + 1; if (far < 1.7) { this.feed.take(food, true); b.happy = 1.2; } }
      b.size(b.k + (b.full - b.k) * damp(3, dt)); const rest = far < (g.speed > 1 ? .7 : 1.8) || b.happy > 0; b.steer(rest ? g.pos : t1, rest ? 0 : Math.min(16, 1.5 + far * 1.9), rest ? 2 : 6, dt); if (rest && Math.random() < dt * .05) { b.happy = 1.4; g.audio.roar(3); } b.dizzy = 0; b.move(dt, g); b.pose(dt, g, b.happy > 0 ? Math.max(0, Math.sin(b.happy * 9)) * .7 : 0, rest ? 1 : 0);
    } }
  clear() { for (const c of this.list) { c.out = false; c.b.root.visible = false; } }
}
export { likes, SPECIES };
