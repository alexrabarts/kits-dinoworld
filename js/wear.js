// Things to wear. Eggs and photos with three stars unlock hats and colours for the hero and for the babies.
import * as THREE from 'three';
import { HATS, COLOURS, RAINBOW, hat, paint } from './hats.js';
import { V, damp } from './geo.js';

const $ = (id) => document.getElementById(id), t1 = V(), t2 = V(), LIST = { hat: HATS, col: COLOURS };
// Where a hat sits on each baby: height and distance from the bone of the head, size, and how far it leans back.
const FIT = { triceratops: { at: .5, s: .42 }, pachycephalosaurus: { y: -.35 }, parasaurolophus: { at: .72, s: 1.25 }, velociraptor: { at: .42, s: 1.5 }, alamosaurus: { s: 1.15 }, carnotaurus: { s: .85 }, ankylosaurus: { s: .8 } };
const whole = (v, n) => (Number.isInteger(v) && v >= 0 && v < n ? v : 0);

export class Wardrobe {
  // rules: { open(): what stops it now, or '' }
  constructor(g, rules) { Object.assign(this, { g, rules, me: [0, 0], kids: {}, who: null, on: false, back: null, n: undefined, wait: 0 }); $('wr-done').onclick = () => g.play(); }
  get stars() { return Object.values(this.g.photo.album).filter((q) => q.s === 3).length; }
  has(o) { return o.stars ? this.stars >= o.stars : this.g.eggs >= (o.eggs || 0); }
  get open() { return [...HATS, ...COLOURS].filter((o) => this.has(o)).length; }
  of(c) { return c ? (this.kids[c.key] ||= [0, 0]) : this.me; }
  // ---------- Putting it on ----------
  dress() { const h = this.g.hero; h.wear(...this.me); for (const c of this.g.camp.list) this.put(c.b, ...(this.kids[c.key] || [0, 0])); }
  put(b, h, col) {
    b.dye = col; b.u.uDye.value.w = col ? .8 : 0; if (col) this.tone(b); if (b.hatN === h) return; b.hatN = h; b.hat?.removeFromParent(); b.hat = hat(h); if (!b.hat) return; const f = this.fit(b); b.hat.scale.setScalar(f.s); b.hat.position.set(0, f.y, f.z); b.hat.rotation.x = f.a; b.neck[2].add(b.hat); }
  tone(b) { const v = b.u.uDye.value; paint(b.dye, this.g.time, 'skin', tone); v.x = tone.r; v.y = tone.g; v.z = tone.b; }
  fit(b) { // from the shape of the head: the top of it, over the eyes
    if (b.hatAt) return b.hatAt; const H = b.neck[2], s = b.skin, n = s.skeleton.bones.indexOf(H), p = s.geometry.attributes.position, I = s.geometry.attributes.skinIndex, W = s.geometry.attributes.skinWeight, m = new THREE.Matrix4().multiplyMatrices(s.skeleton.boneInverses[n], s.bindMatrix), v = []; for (let i = 0; i < p.count; i++) { let w = 0; for (let k = 0; k < 4; k++) if (I.getComponent(i, k) === n) w += W.getComponent(i, k); if (w > .6) v.push(V().fromBufferAttribute(p, i).applyMatrix4(m)); }
    const F = FIT[b.key] || {}, z1 = Math.max(...v.map((q) => q.z)), z0 = Math.min(...v.map((q) => q.z)), z = z0 + (z1 - z0) * (F.at ?? .35), near = v.filter((q) => Math.abs(q.z - z) < (z1 - z0) * .1), wide = Math.max(.01, ...near.map((q) => Math.abs(q.x))), mid = near.filter((q) => Math.abs(q.x) < wide * .5), top = mid.length ? Math.max(...mid.map((q) => q.y)) : 0; return b.hatAt = { y: top + (F.y || 0) * wide, z, s: wide * (F.s ?? .95), a: F.a ?? -.12, n: v.length }; }
  // ---------- The screen ----------
  show() { const g = this.g; g.open('wear'); this.on = true; this.yaw = this.clear(); g.yaw = g.cyaw = this.yaw; g.speed = 0; this.pick(null); this.first = true; g.audio.say('What do you want to wear?'); }
  clear() { // the way with the most open ground in front, so nothing stands between the camera and the hero
    const g = this.g, w = g.world, p = g.pos, near = [...w.trees.map((t) => [t.x, t.z, t.r]), ...w.rocks.map((r) => [r.p.x, r.p.z, r.r])].filter(([x, z]) => Math.hypot(x - p.x, z - p.z) < 14); let best = g.yaw, bs = -1e9; for (let i = 0; i < 24; i++) { const a = g.yaw + i / 24 * Math.PI * 2; let s = -Math.min(i, 24 - i) * .05, h0 = w.height(p.x, p.z); for (let d = 1; d < 5; d += .5) { const x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d, h = w.height(x, z); s -= Math.max(0, h - h0 - .3) * 3 + Math.max(0, -h) * .5; for (const [tx, tz, r] of near) s -= Math.max(0, r + .9 - Math.hypot(tx - x, tz - z)) * 2; } if (s > bs) { bs = s; best = a; } } return best; }
  pick(c) { this.home(); this.who = c; const g = this.g; if (c) { const b = c.b, a = this.yaw + Math.PI / 2, d = .9 + b.o.len * b.k * .35; this.back = { b, p: b.pos.clone(), y: b.yaw }; b.pos.set(g.pos.x + Math.sin(a) * d, 0, g.pos.z + Math.cos(a) * d); b.pos.y = g.world.height(b.pos.x, b.pos.z); b.yaw = this.yaw; b.speed = b.happy = 0; b.nap = false; b.gait?.reset(); b.root.visible = true; } this.snap = true; this.draw(); }
  home() { const q = this.back; if (q) { q.b.pos.copy(q.p); q.b.yaw = q.y; q.b.gait?.reset(); this.back = null; } }
  close() { this.on = false; this.home(); this.who = null; this.g.cyaw = this.g.yaw; this.g.saved(); }
  draw() {
    const g = this.g, w = this.of(this.who), tabs = $('wr-who'), face = (c) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'alt'; b.textContent = c ? c.name : g.net.id === 1 ? 'Me' : 'Kit'; b.setAttribute('aria-pressed', String(this.who === c)); b.onclick = () => this.pick(c); return b; }; tabs.replaceChildren(...(g.camp.kids.length ? [null, ...g.camp.kids].map(face) : []));
    ['hat', 'col'].forEach((id, k) => { $(`wr-${id}`).replaceChildren(...LIST[id].map((o, i) => { const b = document.createElement('button'), ok = this.has(o), need = o.stars ? `${o.stars} ★★★` : `${o.eggs} ${o.eggs === 1 ? 'egg' : 'eggs'}`; b.type = 'button'; b.className = `wr ${ok ? '' : 'no'}`; b.setAttribute('aria-label', ok ? o.name : `${o.name}: ${o.stars ? `${o.stars} photos with three stars` : need}`); b.setAttribute('aria-pressed', String(w[k] === i)); if (k) { const d = document.createElement('i'); d.style.background = o.css; b.append(d); } else b.innerHTML = o.icon; if (!ok) { const s = document.createElement('small'); s.textContent = need; b.append(s); } b.onclick = () => this.choose(k, i, o, ok); return b; })); }); }
  choose(k, i, o, ok) { const g = this.g; if (!ok) { g.audio.tone(300, 200, .16, .12); $('wr-say').textContent = o.stars ? `${o.name}: take ${o.stars} ${o.stars > 1 ? 'photos' : 'photo'} with three stars. You have ${this.stars}.` : `${o.name}: find ${o.eggs} ${o.eggs === 1 ? 'egg' : 'eggs'}. You have ${g.eggs}.`; g.audio.say(o.stars ? 'Take more photos with three stars!' : 'Find more eggs!'); return; }
    this.of(this.who)[k] = i; $('wr-say').textContent = o.name; this.dress(); this.draw(); $(k ? 'wr-col' : 'wr-hat').children[i].focus({ preventScroll: true }); if (o.say) g.audio.say(o.say); g.audio.tone(620, 990, .12, .14, 'triangle'); const b = this.who?.b; if (b) b.happy = 1; else g.hero.wave = 1; g.fx.burst(t1.copy(b ? b.pos : g.pos).setY((b ? b.pos.y + b.top : g.pos.y + 1.25)), 16, { kind: 1, col: [1, .85, .4], size: .3, spd: 2.5 }); }
  // ---------- Every frame ----------
  update(dt, live) {
    const g = this.g; if (this.on && g.mode !== 'wear') this.close(); for (const c of g.camp.list) { const b = c.b; if (!c.out || !b.root.visible) continue; if (b.dye === RAINBOW) this.tone(b); if (b.hat?.blade) b.hat.blade.rotation.y += dt * (3 + b.speed * 3); if (this.on && c === this.who) b.happy = Math.max(0, b.happy - dt); }
    if (!live) return; const n = this.open; if (this.n === undefined || n < this.n) { this.n = n; return; } if (n > this.n && (this.wait -= dt) < 0 && g.feed.rules.quiet() && !g.bot) { this.n = n; g.say('Something new to wear!', 'Open the dino book to put it on', 'You have something new to wear! Open the dino book to put it on!', 4200); } }
  camera() { // in front of the hero or the baby, which stands beside the buttons
    const g = this.g, cam = g.cam, b = this.who?.b, tall = innerHeight > innerWidth, a = this.yaw + .28, p = b ? b.pos : g.pos, top = b ? b.top : 1.12, d = (b ? Math.max(1.7, top * 1.6 + b.o.len * b.k * .85) : 2.05) * (tall ? 1.5 : 1), sx = tall ? 0 : d * .36 * Math.min(1.25, cam.aspect / 1.6), y = p.y + top * (tall ? .02 : .56); t1.set(p.x + Math.sin(a) * d, y + top * .28, p.z + Math.cos(a) * d); const lx = Math.sin(a + Math.PI / 2) * sx, lz = Math.cos(a + Math.PI / 2) * sx; t2.set(p.x + lx, y, p.z + lz); t1.x += lx * .6; t1.z += lz * .6; t1.y = Math.max(t1.y, g.world.height(t1.x, t1.z) + .25); if (this.snap) { this.eye = t1.clone(); this.aim = t2.clone(); this.snap = false; } else { this.eye.lerp(t1, damp(6, 1 / 60)); this.aim.lerp(t2, damp(6, 1 / 60)); } cam.position.copy(this.eye); cam.lookAt(this.aim); }
  // ---------- Saved games ----------
  pack() { return { me: this.me, kids: this.kids }; }
  load(d) { const two = (q) => (Array.isArray(q) ? [whole(q[0], HATS.length), whole(q[1], COLOURS.length)] : [0, 0]); this.me = two(d?.me); this.kids = {}; for (const c of this.g.camp.list) if (d?.kids?.[c.key]) this.kids[c.key] = two(d.kids[c.key]); this.n = undefined; this.dress(); }
}
const tone = new THREE.Color();
