// Play together: up to four players on one island, joined by a code. Every device talks directly to the device of the host
// (WebRTC), which passes messages on to the others. PeerJS only introduces them. Nothing loads and nobody is contacted until a player starts or joins a game.
//
// Each animal is moved by one player at a time, its owner. That is the host, unless a guest rides it or it hunts a guest.
// Eggs, friends and story steps only ever get added, so players merge each other's progress in any order.
// Data from other players is never trusted: every number, index and list is checked before use.
import * as THREE from 'three';
import { Hero, girl } from './hero.js';
import { V, clamp, damp } from './geo.js';
import { MotherShip } from './alien.js';
import { AIR } from './dogfight.js';

const LIB = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js', SRI = 'sha384-x0YgkOr/3UOZP2CRDxGW9e0Q+2Qjyr3uJrm4xU32Y7ZCNAo7Cc7bjhrZMi/dwczu';
const ROOM = 'kits-dinoworld-', ABC = 'BCDFGHJKLMNPQRSTVWXZ', SIZE = 6, MAX = 4, RATE = 1 / 12, STALE = 2.5;
const STATES = ['roam', 'stalk', 'aim', 'lunge', 'tired'], MODES = ['idle', 'run', 'air', 'swim', 'ride', 'ship', 'robot', 'pillion']; // pillion: behind another player, who steers
// So that players can tell each other apart. `mark` is the arrow over the head, and `name` is its colour. Player 0 is Kit. `her` is a girl: see be() in hero.js.
// The other colours multiply those of the model.
export const LOOKS = [
  { name: 'yellow', mark: 0xffd23f },
  { name: 'red', mark: 0xff5d47, shirt: [2.6, .4, .8], her: true, tall: 1.08 },
  { name: 'blue', mark: 0x4fc3ff, shirt: [.4, .8, 5], hair: [.16, .15, .17], skin: [.36, .3, .27], tall: 1.03 },
  { name: 'purple', mark: 0xc77bff, shirt: [1.8, .35, 6], hair: [1.35, .62, .36], skin: [1.12, 1.16, 1.2], flower: [1, 4, 1.5], her: true, tall: .97 }];
export { MAX };
const num = (v, a, b) => (Number.isFinite(v) ? clamp(v, a, b) : null), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), r2 = (v) => Math.round(v * 100) / 100, int = (v, n) => Number.isInteger(v) && v >= 0 && v < n;
export const tidy = (s) => String(s || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, SIZE);

let lib = null;
const loadLib = () => lib ||= new Promise((ok, no) => { if (window.Peer) return ok(); const s = document.createElement('script'); s.src = LIB; s.integrity = SRI; s.crossOrigin = 'anonymous'; s.onload = () => ok(); s.onerror = () => { lib = null; s.remove(); no(new Error('offline')); }; document.head.append(s); });

export class Net {
  // on: { status, joined, left, welcome, merge, pack, lost }
  constructor(g, scene, on) { Object.assign(this, { g, scene, onEvent: on, on: false, guest: false, id: 0, code: '', peer: null, conns: new Map(), mates: new Map(), owner: g.beasts.map(() => 0), seen: g.beasts.map(() => null), idle: g.beasts.map(() => 0), wait: 0, clock: 0, merging: false, ask: 0 }); }
  get count() { return this.on ? this.mates.size + 1 : 1; }

  // ---------- Joining ----------
  async host() {
    if (this.peer) return; girl().catch(() => {}); await loadLib(); const code = Array.from(crypto.getRandomValues(new Uint32Array(SIZE)), (v) => ABC[v % ABC.length]).join('');
    await new Promise((ok, no) => { const p = this.peer = new window.Peer(ROOM + code, { debug: 0 }); let open = false;
      p.on('open', () => { open = true; Object.assign(this, { on: true, guest: false, id: 0, code }); ok(); }); p.on('connection', (c) => this.accept(c)); let t = 0; const again = () => { clearTimeout(t); t = setTimeout(() => { if (p.destroyed || !p.disconnected) return; p.reconnect(); again(); }, 4000); }; p.on('disconnected', again); // without the internet the game goes on. New friends can join when it is back
      p.on('error', (e) => { if (!open) { p.destroy(); this.peer = null; no(e); } }); });
  }
  async join(code) {
    if (this.peer) return; girl().catch(() => {}); await loadLib();
    await new Promise((ok, no) => { const p = this.peer = new window.Peer({ debug: 0 }); let done = false; /* once joined, only a closed connection ends the game */ const fail = (e) => { if (done) { this.lost(); return; } done = true; clearTimeout(t); p.destroy(); this.peer = null; no(e); }, t = setTimeout(() => fail(new Error('timeout')), 20000);
      p.on('error', (e) => { if (!done) fail(e); }); p.on('open', () => { const c = p.connect(ROOM + code, { reliable: true, serialization: 'json' }); this.conns.set(0, c); c.on('error', (e) => { if (!done) fail(e); }); c.on('close', () => fail(new Error('closed')));
        c.on('data', (d) => { if (!done) { if (d?.t === 'full') return fail(new Error('full')); if (d?.t !== 'w' || !int(d.id, MAX) || !d.id) return; done = true; clearTimeout(t); Object.assign(this, { on: true, guest: true, id: d.id, code }); this.hear(0, d); ok(); } else this.hear(0, d); }); }); });
  }
  accept(c) {
    c.on('open', () => { let id = 1; while (this.conns.has(id)) id++; if (id >= MAX) { c.send({ t: 'full' }); setTimeout(() => c.close(), 500); return; }
      this.conns.set(id, c); const bye = () => { if (this.conns.get(id) !== c) return; this.conns.delete(id); this.drop(id); this.tell({ t: 'x', p: id }); }; c.on('close', bye); c.on('error', bye); c.on('iceStateChanged', (s) => { if (s === 'failed' || s === 'closed') bye(); }); c.on('data', (d) => this.hear(id, d));
      c.send({ t: 'w', id, d: this.onEvent.pack(), o: this.owner }); this.mate(id); });
  }
  lost() { if (!this.on) return; this.on = false; this.onEvent.lost(); }
  drop(id) { const m = this.mates.get(id); if (!m) return; this.mates.delete(id); m.hero.remove(); this.scene.remove(m.mark); m.mark.geometry.dispose(); m.mark.material.dispose(); if (m.ship) this.scene.remove(m.ship.root, m.ship.beam); this.owner.forEach((o, i) => { if (o === id) this.settle(i); }); this.onEvent.left(this.count, id); }
  mate(id) { // the hero of another player
    let m = this.mates.get(id); if (m) return m; const look = LOOKS[id], hero = new Hero(this.scene); hero.dress(look); hero.root.visible = false;
    const mark = new THREE.Mesh(new THREE.ConeGeometry(.16, .3, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: look.mark, depthTest: false, transparent: true, fog: false })); mark.renderOrder = 9; mark.visible = false; this.scene.add(mark);
    m = { id, hero, mark, to: V(), pos: V(), yaw: 0, pitch: 0, speed: 0, turn: 0, mode: 'idle', mount: -1, zap: 0, cries: 0, at: -9, fresh: true }; this.mates.set(id, m); this.onEvent.joined(this.count, id); return m;
  }

  // ---------- Talking ----------
  tell(d, skip = -1) { for (const [id, c] of this.conns) if (id !== skip && c.open) { if (d.t === 's' && c.dataChannel?.bufferedAmount > 65536) continue; c.send(d); } }
  push() { if (this.on && !this.merging) this.tell({ t: 'p', d: this.onEvent.pack() }); }
  sleep(t) { if (this.on) this.tell({ t: 'z' }); } // all players go to sleep, or wake up, together
  restart() { if (this.on && !this.guest) for (const [id, c] of this.conns) if (c.open) c.send({ t: 'w', id, d: this.onEvent.pack(), o: this.owner }); }
  hear(from, d) { // `from` is the connection the message came through, which a sender cannot fake
    if (!d || typeof d !== 'object') return; const host = !this.guest, n = this.owner.length;
    if (d.t === 's') { if (!host && !this.g.night.nap) { const c = num(d.c, 0, 1e3); if (c !== null && Math.abs(c - this.g.night.t) > 1.5) this.g.night.set(c); } const id = host ? from : d.p; if (!int(id, MAX) || id === this.id) return; this.pose(id, d); if (host) this.tell({ t: 's', p: id, h: d.h, b: d.b, r: d.r, w: d.w }, from); }
    else if (d.t === 'p') { this.merging = true; try { this.onEvent.merge(d.d); } finally { this.merging = false; } if (host) this.tell({ t: 'p', d: this.onEvent.pack() }, from); }
    else if (d.t === 'r') { const p = host ? from : d.p; if (!int(p, MAX) || p === this.id || typeof d.k !== 'string') return; if (host) this.tell({ t: 'r', p, k: d.k.slice(0, 4), n: d.n, i: d.i, s: d.s, to: d.to, l: Array.isArray(d.l) ? d.l.slice(0, MAX) : undefined }, from); this.g.race.hear(p, d); }
    else if (d.t === 'z') { if (host) this.tell({ t: 'z' }, from); const n = this.g.night; if (!n.nap && this.g.mode !== 'title') n.nap = .001; }
    else if (host && d.t === 'own' && int(d.i, n)) { const busy = this.riderOf(d.i), free = (busy < 0 || busy === from) && (this.owner[d.i] === 0 || this.owner[d.i] === from || d.r === 1); if (free) this.owner[d.i] = from; this.tell({ t: 'o', i: d.i, p: this.owner[d.i] }); }
    else if (host && d.t === 'free' && int(d.i, n) && this.owner[d.i] === from) { this.settle(d.i); this.tell({ t: 'o', i: d.i, p: 0 }); }
    else if (!host && d.t === 'o' && int(d.i, n) && int(d.p, MAX)) this.owner[d.i] = d.p;
    else if (!host && d.t === 'x' && int(d.p, MAX) && d.p) this.drop(d.p);
    else if (!host && d.t === 'w') { this.merging = true; try { this.onEvent.welcome(d.d); } finally { this.merging = false; } if (Array.isArray(d.o)) d.o.slice(0, n).forEach((o, i) => { this.owner[i] = int(o, MAX) ? o : 0; }); this.mate(0); }
  }
  pose(id, d) {
    const h = d.h, now = this.clock; if (Array.isArray(h) && h.length >= 10) { const x = num(h[0], -170, 375), y = num(h[1], -80, 160), z = num(h[2], -470, 180), yaw = num(h[3], -1e4, 1e4), pitch = num(h[4], -2, 2), sp = num(h[5], -40, 60), turn = num(h[6], -2, 2); if ([x, y, z, yaw, pitch, sp, turn].includes(null) || !int(h[7], MODES.length)) return;
      const m = this.mate(id); m.to.set(x, y, z); Object.assign(m, { ty: yaw, pitch, speed: sp, turn, mode: MODES[h[7]], mount: int(h[8], this.owner.length) ? h[8] : -1, zap: h[9] === 1, buck: h[9] === 2, flip: h[9] === 3, at: now }); if (int(h[10], 100) && h[10] !== m.cries) { m.cries = h[10]; if (!m.fresh) this.onEvent.cry(m); } if (int(h[11], 256) && h[11] !== m.worn) { m.worn = h[11]; m.hero.wear(h[11] >> 4, h[11] & 15); } if (m.fresh || m.pos.distanceTo(m.to) > 14) { m.pos.copy(m.to); m.yaw = yaw; m.fresh = false; } }
    if (Array.isArray(d.r) && (id === 0 || this.mates.get(id)?.mode === 'robot')) { const v = [num(d.r[0], -170, 375), num(d.r[1], -80, 160), num(d.r[2], -470, 180), num(d.r[3], -10, 10), num(d.r[4], -5, 60)]; if (!v.includes(null)) this.g.robo.far = { p: V(v[0], v[1], v[2]), yaw: v[3], sp: v[4], at: now }; }
    if (Array.isArray(d.w) && int(d.w[7], AIR.length)) { const v = [num(d.w[0], -250, 400), num(d.w[1], -10, 200), num(d.w[2], -470, 300), num(d.w[3], -10, 10), num(d.w[4], -2, 2), num(d.w[5], -3, 3), num(d.w[6], -5, 80)]; if (!v.includes(null)) this.g.duel.far = { p: V(v[0], v[1], v[2]), yaw: v[3], pitch: v[4], roll: v[5], sp: v[6], state: AIR[d.w[7]], at: now }; }
    if (Array.isArray(d.b)) for (const a of d.b.slice(0, this.owner.length)) { if (!Array.isArray(a) || !int(a[0], this.owner.length) || this.owner[a[0]] !== id || !int(a[7], STATES.length)) continue; const v = [num(a[1], -170, 375), num(a[2], -80, 160), num(a[3], -470, 180), num(a[4], -1e4, 1e4), num(a[5], -2, 2), num(a[6], -5, 60)]; if (v.includes(null)) continue; this.seen[a[0]] = { p: V(v[0], v[1], v[2]), yaw: v[3], pitch: v[4], speed: v[5], state: STATES[a[7]], happy: a[8] === 1, at: now }; }
  }

  // ---------- Owning animals ----------
  riderOf(i) { if (this.g.mount === this.g.beasts[i] && !this.g.pillion) return this.id; for (const m of this.mates.values()) if (m.mount === i && m.mode !== 'pillion') return m.id; return -1; } // the player who steers
  full(i) { return (this.g.pillion && this.g.mount === this.g.beasts[i]) || [...this.mates.values()].some((m) => m.mount === i && m.mode === 'pillion'); }
  taken(b) { if (!this.on) return false; const r = this.riderOf(this.g.beasts.indexOf(b)); return r >= 0 && r !== this.id; }
  claim(b, ride = false) { if (!this.on) return; const i = this.g.beasts.indexOf(b); if (this.owner[i] === this.id && !ride) return; this.owner[i] = this.id; this.idle[i] = 0; this.tell(this.guest ? { t: 'own', i, r: ride ? 1 : 0 } : { t: 'o', i, p: 0 }); }
  settle(i) { const b = this.g.beasts[i]; this.owner[i] = 0; this.seen[i] = null; b.ridden = false; b.pitch = 0; b.to.copy(b.pos); if (b.friend && !b.o.boss) { b.homeP.copy(b.pos); if (b.o.kind === 'air') b.homeP.y = 0; } b.set('roam'); }
  // Move an animal that another player owns. Returns false when this player should move it.
  drive(b, i, dt) {
    if (!this.on) return false; const g = this.g;
    if (this.owner[i] === this.id) { if (this.guest && g.mount !== b) { this.idle[i] = b.state === 'roam' ? this.idle[i] + dt : 0; if (this.idle[i] > 2.5) { this.owner[i] = 0; this.idle[i] = 0; this.seen[i] = null; this.tell({ t: 'free', i }); } } return false; }
    const s = this.seen[i]; if (!s || this.clock - s.at > STALE) return false; const o = b.o; b.sleep -= dt; b.t += dt; b.ridden = this.taken(b);
    if (o.hunt && !b.friend && !b.ridden && s.state === 'roam' && b.sleep < 0 && !g.hunter && !g.hunt.calm && g.mode === 'play' && g.safe < 0 && !g.cine && this.clock > this.ask && (o.kind === 'land' ? !g.swim && !(g.mount && g.mount.o.kind !== 'land') : g.swim || g.mount?.o.kind === 'sea') && b.dist(g.pos) < o.hunt && (!o.boss || g.pos.distanceTo(b.homeP) < o.hunt * 1.5)) { this.ask = this.clock + 1.5; b.set('roam'); this.claim(b); return false; }
    const dy = wrap(s.yaw - b.yaw) * damp(9, dt); b.yaw += dy; b.roll += (clamp(-dy / Math.max(dt, .004) * .4, -.7, .7) - b.roll) * damp(4, dt); b.pitch += (s.pitch - b.pitch) * damp(9, dt); b.speed += (s.speed - b.speed) * damp(9, dt); b.dir.set(Math.sin(b.yaw) * Math.cos(b.pitch), Math.sin(b.pitch), Math.cos(b.yaw) * Math.cos(b.pitch));
    t1.copy(s.p).addScaledVector(b.dir, s.speed * Math.min(.3, this.clock - s.at)); if (b.pos.distanceTo(t1) > 14) b.pos.copy(t1); else b.pos.lerp(t1, damp(11, dt)); if (o.kind === 'land') b.pos.y = Math.max(g.world.height(b.pos.x, b.pos.z), o.wade ? -2 : -.5);
    if (b.state !== s.state) b.set(s.state); b.happy = s.happy ? Math.max(b.happy, .3) : Math.max(0, b.happy - dt); b.dizzy = s.state === 'tired' ? 1 : 0; b.pose(dt, g, { stalk: .3, aim: 1, lunge: 1, tired: .4 }[s.state] || 0, 0); return true;
  }

  // ---------- Every frame ----------
  update(dt, lasers) {
    if (!this.on) return; const g = this.g; this.clock += dt; const at = g.beasts.indexOf(g.mount); if (at >= 0 && !g.pillion && this.owner[at] !== this.id) this.onEvent.bumped(); g.beasts.forEach((b, i) => { b.two = this.full(i); });
    for (const m of this.mates.values()) { const old = this.clock - m.at > 6, h = m.hero, b = m.mount >= 0 ? g.beasts[m.mount] : null; h.root.visible = m.mark.visible = !m.fresh && !old; h.crown.visible = !!g.paraded && !h.hat; if (m.ship) m.ship.root.visible = !m.fresh && !old && m.mode === 'ship'; if (m.fresh || old) { if (old) m.mount = -1; continue; }
      m.pos.lerp(m.to, damp(11, dt)); m.yaw += wrap(m.ty - m.yaw) * damp(11, dt); if (b) { b.seat(h.root.position, m.mode === 'pillion'); h.root.quaternion.copy(b.root.quaternion); } else { h.root.position.copy(m.pos); h.root.rotation.set(0, m.yaw, m.mode === 'swim' ? m.turn * .3 : 0, 'YXZ'); }
      if (m.mode === 'ship') { const s = m.ship ||= new MotherShip(this.scene); s.mode = 'fly'; s.root.scale.setScalar(1.6); s.root.visible = true; s.pos.copy(m.pos); s.yaw = m.yaw; s.pitch = m.pitch; s.roll = m.turn * .7; s.pose(); s.spin.rotation.y = g.time * .22; s.seat(h.root.position); }
      if (m.mode === 'robot') { g.robo.seat(h.root.position); h.root.rotation.set(0, g.robo.yaw, 0); if (m.id < this.id && g.mount === g.robo) this.onEvent.bumped(); }
      if (m.mode === 'pillion' && b && m.id < this.id && g.pillion && g.mount === b) this.onEvent.bumped(); // two got on behind at the same moment: there is room for one
      h.wet = !!b && (b.o.kind === 'sea' || !!b.o.all) && m.pos.y < -.5; h.update(dt, b || m.mode === 'ship' || m.mode === 'robot' ? 'ride' : m.mode === 'ride' || m.mode === 'pillion' ? 'idle' : m.mode, m.speed, m.pitch, m.turn); h.place(g.world.height);
      const d = h.root.position.distanceTo(g.cam.position), k = clamp(d / 9, 1, 9); m.mark.scale.setScalar(k); m.mark.position.copy(h.root.position); m.mark.position.y += (m.mode === 'swim' ? .8 : 1.55) + k * .22 + Math.sin(g.time * 4) * .06 * k; m.mark.rotation.y = g.time * 2;
      if (m.flip && !m.was) h.spin = 1; m.was = m.flip; // a jump in the air
      if (b && m.buck && (m.bt = (m.bt || 0) - dt) < 0) { m.bt = 1.4; b.kick(m.side = -(m.side || 1)); } h.rodeo = !!b && m.buck; // a first ride
      if (b && m.zap && g.lasers && (m.zt = (m.zt || 0) - dt) < 0) { m.zt = .3; b.arm(); (b.bod || b.root).updateWorldMatrix(true, false); for (const q of b.muzzle || []) { t1.copy(q); (b.bod || b.root).localToWorld(t1); lasers.shoot(t1.clone(), t1.clone().addScaledVector(b.dir, 60), .1 + b.rad * .05); } } }
    this.wait -= dt; if (this.wait > 0 || g.mode === 'title') return; this.wait = RATE; const m = g.mount, mode = m === g.robo ? 6 : m === g.ship ? 5 : m && g.pillion ? 7 : m ? 4 : g.swim ? 3 : g.air || g.cliff.on ? 2 : g.speed > .4 ? 1 : 0, live = g.mode === 'play';
    const q = g.robo, lead = q.state !== 'away' && q.state !== 'drop' && (m === q || (!this.guest && ![...this.mates.values()].some((x) => x.mode === 'robot')));
    const f = g.duel, air = AIR.indexOf(f.state), fly = air >= 0 && f.lead();
    this.tell({ t: 's', p: this.id, ...(this.guest ? {} : { c: r2(g.night.t) }), ...(fly ? { w: [r2(f.pos.x), r2(f.pos.y), r2(f.pos.z), r2(wrap(f.yaw)), r2(f.pitch), r2(f.roll), r2(f.speed), air] } : {}), ...(lead ? { r: [r2(q.pos.x), r2(q.pos.y), r2(q.pos.z), r2(wrap(q.yaw)), r2(q.speed)] } : {}), h: [r2(g.pos.x), r2(g.pos.y), r2(g.pos.z), r2(g.yaw), r2(g.pitch), live ? r2(g.speed) : 0, r2(clamp(g.turn, -1, 1)), mode, m ? g.beasts.indexOf(m) : -1, g.buck.on ? 2 : g.zapT > 0 ? 1 : g.hero.spin > 0 ? 3 : 0, g.cries || 0, g.wear.me[0] * 16 + g.wear.me[1]],
      b: g.beasts.flatMap((b, i) => (this.owner[i] !== this.id ? [] : [[i, r2(b.pos.x), r2(b.pos.y), r2(b.pos.z), r2(wrap(b.yaw)), r2(clamp(b.pitch, -1.5, 1.5)), r2(b.speed), Math.max(0, STATES.indexOf(b.state)), b.happy > 0 ? 1 : 0]])) });
  }
  nearest() { let best = null, d = 1e9; for (const m of this.mates.values()) if (!m.fresh) { const k = m.pos.distanceTo(this.g.pos); if (k < d) { d = k; best = m; } } return best; }
}
const t1 = V();
