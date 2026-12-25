// The camera. On foot or in the water the player looks through it, and drags to aim. On an animal the view stays the same, so the player can steer.
// A picture gets up to three stars: one for the animal, one for a big animal in the middle, and one for its face or for something that it does.
// The best picture of each animal goes in the dino book. Pictures stay on this device.
import { BABY, KEYS, OWLS, SPECIES } from './beasts.js';
import { canvas } from './gfx.js';
import { V, clamp } from './geo.js';

const $ = (id) => document.getElementById(id), KEEP = 'kits-dinoworld-photos', W = 480, H = 300, t1 = V(), t2 = V(), t3 = V();
const KINDS = [...KEYS, BABY, ...OWLS], STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2 3 6.700 7.300.800-5.400 5 1.500 7.200L12 18l-6.400 3.700 1.500-7.200-5.400-5L9 8.700z"/></svg>';
const real = (q) => q && Number.isInteger(q.s) && q.s > 0 && q.s < 4 && typeof q.d === 'string' && /^data:image\/jpeg;base64,[\w+/=]+$/.test(q.d);
export const stars = (n) => { const e = document.createElement('span'); e.className = 'stars'; e.setAttribute('role', 'img'); e.setAttribute('aria-label', `${n} of 3 stars`); e.innerHTML = STAR.repeat(3); [...e.children].forEach((s, i) => s.classList.toggle('on', i < n)); return e; };

export class Photo {
  constructor(g) {
    this.g = g; this.on = false; this.yaw = this.pitch = 0; this.fov = 50; this.hit = null; this.t = 0; this.album = {}; this.hinted = false; this.free = 0;
    try { const d = JSON.parse(localStorage.getItem(KEEP)); if (d) for (const [k, q] of Object.entries(d)) if ((KINDS.includes(k) || k.startsWith('kid:')) && real(q)) this.album[k] = { s: q.s, d: q.d }; } catch { /* storage can be blocked */ }
    $('cam').onclick = (e) => { this.toggle(); e.currentTarget.blur(); }; $('ph-shut').onclick = (e) => { this.close(); e.currentTarget.blur(); }; $('ph-snap').onclick = (e) => { this.shoot(); e.currentTarget.blur(); };
  }
  get kinds() { return KINDS.filter((k) => this.album[k]).length; }
  get total() { return KINDS.length; }
  left(b) { return KINDS.includes(b.key) && !this.album[b.key]; }
  get look() { return this.on && !this.g.mount; } // the player looks through the camera, and the hero stands still
  save() { try { localStorage.setItem(KEEP, JSON.stringify(this.album)); } catch { /* storage can be full or blocked */ } }
  forget() { for (const k in this.album) if (k.startsWith('kid:')) delete this.album[k]; this.save(); } // the babies of an old game are gone; the pictures of the animals stay
  // ---------- Open and close ----------
  toggle() { if (this.on) this.close(); else this.open(); }
  open() { const g = this.g; if (g.mode !== 'play' || g.cine || g.parade.on || g.feed.on || g.buck.on || g.air && !g.mount) return; this.on = true; this.yaw = g.mount ? g.yaw : g.cyaw; this.pitch = g.swim ? g.pitch : 0; this.fov = 50; this.hit = null; this.t = 0; this.hinted = true; this.show(); g.audio.tone(900, 1300, .08, .12, 'sine'); }
  close() { if (!this.on) return; const g = this.g; this.on = false; if (!g.mount) { g.cyaw = this.yaw; if (g.swim) g.yaw = this.yaw; g.safe = Math.max(g.safe, 1.5); g.snap(); } this.show(); }
  show() { $('shot').hidden = !this.on; document.body.classList.toggle('snap', this.on); document.body.classList.toggle('foot', this.look); }
  // ---------- Aim ----------
  drag(dx, dy) { const k = this.fov / 60; this.yaw -= dx * .005 * k; this.pitch = clamp(this.pitch - dy * .005 * k, -1.1, 1.1); }
  turn(x, y, dt) { this.yaw -= x * dt * 1.5; this.pitch = clamp(this.pitch + y * dt * 1.1, -1.1, 1.1); }
  zoom(k) { this.fov = clamp(this.fov * k, 16, 65); }
  view(cam, at, to) { const g = this.g; at.copy(g.pos); at.y += g.swim ? .35 : 1.35; if (g.swim && at.y > -.25) at.y = g.pos.y < -.8 ? -.25 : .3; to.set(at.x + Math.sin(this.yaw) * Math.cos(this.pitch), at.y + Math.sin(this.pitch), at.z + Math.cos(this.yaw) * Math.cos(this.pitch)); }
  // ---------- What is in the picture ----------
  things() { const g = this.g; return [...g.beasts.filter((b) => b.root.visible && b.state !== 'dead').map((b) => ({ b, id: b.key, name: b.o.name })), ...g.night.list.filter((b) => b.root.visible).map((b) => ({ b, id: b.key, name: b.o.name })), ...g.camp.kids.filter((c) => c.b.root.visible).map((c) => ({ b: c.b, id: `kid:${c.key}`, name: c.name, c }))]; }
  find() { // the best animal in the frame, with its stars
    const g = this.g, cam = g.cam, w = g.world, wide = Math.tan(cam.fov * Math.PI / 360), under = cam.position.y < 0; let best = null, top = .02; cam.updateMatrixWorld();
    for (const q of this.things()) { const b = q.b, land = b.o.kind === 'land' || b.low; t1.copy(b.pos); if (land) t1.y += b.top * .5; const L = t1.distanceTo(cam.position); if (L > 120 || (b.pos.y < -b.rad - .3) !== under && !(b.o.kind === 'sea' && b.pos.y > -2.5)) continue;
      t2.copy(t1).project(cam); const x = Math.abs(t2.x) * Math.min(1, cam.aspect / 1.6), y = Math.abs(t2.y); if (t2.z > 1 || x > .8 || y > .85) continue; const flat = Math.abs(Math.sin(b.yaw - Math.atan2(t1.x - cam.position.x, t1.z - cam.position.z))), size = Math.max(b.o.len * b.k * (.35 + .65 * flat), b.top || 0) / (2 * L * wide); if (size < .09) continue;
      let hid = false; for (let i = 1; i < 9 && !hid; i++) { t3.lerpVectors(cam.position, t1, i / 9.5); hid = w.height(t3.x, t3.z) > t3.y + .3; } if (hid) continue;
      t3.copy(b.mouth).project(cam); const mid = Math.max(x, y), head = t3.z < 1 && Math.abs(t3.x) * Math.min(1, cam.aspect / 1.6) < .97 && Math.abs(t3.y) < .97, a = Math.atan2(cam.position.x - b.pos.x, cam.position.z - b.pos.z) - b.yaw, face = Math.cos(a) > .25, busy = b.happy > 0 || b.open > .3 || b.cry > 0 || !!b.dizzy, s = 1 + (size > .27 && size < 2.6 && mid < .5 && head) + ((face || busy) && head), v = Math.min(size, 1) - mid * .5 + .6 - (b === g.mount ? 1 : 0); if (v > top || !best) { top = v; best = { ...q, s, size, mid, head, face: face || busy }; } }
    return best; }
  update(dt, ok) {
    const g = this.g; if (this.on && (!ok || g.mode !== 'play')) { this.close(); return; } this.free += dt;
    if (!this.on) { $('cam').hidden = !ok || g.goal < 2; if (ok && !this.hinted && g.goal > 2 && !this.kinds && g.feed.rules.quiet() && !g.hunter) { this.hinted = true; g.say(`Take a photo!`, 'Press the camera', 'Press the camera to take a photo of a dinosaur!', 3600); } return; }
    if (document.body.classList.contains('foot') !== this.look) this.show(); if (this.look) g.safe = Math.max(g.safe, 2.5); this.t -= dt; if (this.t > 0) return; this.t = .15; const h = this.hit = this.find(), f = $('ph-name'); $('shot').classList.toggle('good', h?.s === 3); f.replaceChildren(h ? h.name : 'Find a dinosaur', ...(h ? [stars(h.s)] : [])); $('ph-tip').textContent = !h ? (this.look ? 'Drag to look round. Pinch to zoom' : 'Ride near an animal') : h.size <= .27 ? 'Go nearer, or zoom in' : h.size >= 2.6 ? 'Too near! Zoom out' : !h.head ? 'Get its head in the picture' : h.mid >= .5 ? 'Put it in the middle' : h.face ? 'Perfect! Take the photo' : 'Wait until it looks at you';
  }
  // ---------- Take it ----------
  shoot() {
    const g = this.g; if (!this.on || this.free < .7) return; this.free = 0; const h = this.find(); g.draw(); const o = document.createElement('canvas'), sw = canvas.width, sh = canvas.height, cw = Math.min(sw, sh * W / H), ch = cw * H / W; o.width = W; o.height = H; o.getContext('2d').drawImage(canvas, (sw - cw) / 2, (sh - ch) / 2, cw, ch, 0, 0, W, H); const d = o.toDataURL('image/jpeg', .82);
    g.audio.noise(5200, 2200, .05, .5, 1.2); g.audio.noise(2600, 1200, .07, .4, 1.2, .09); const old = h && this.album[h.id], better = h && (!old || h.s >= old.s), card = $('ph-card'), i = new Image(), p = document.createElement('p'); i.src = d; i.alt = ''; p.textContent = !h ? 'No dinosaur in this one' : !old ? `New in your dino book!` : better ? `This one goes in your dino book!` : 'Your book has a better one'; const b = document.createElement('b'); b.textContent = h ? h.name : `Oops!`; card.replaceChildren(i, b, ...(h ? [stars(h.s)] : []), p); card.classList.remove('go'); void card.offsetWidth; card.classList.add('go');
    if (!h) return; const first = !this.kinds, guest = h.c && g.net.guest; if (better) { this.album[h.id] = { s: h.s, d }; if (!guest) this.save(); } if (!old) g.gain(5); if (!old || h.s === 3) h.b.happy = Math.max(h.b.happy, h.b.friend ? 1.2 : 0);
    if (!old && this.kinds === this.total && !h.c) { this.close(); g.party = 30; g.audio.win(); g.say(`Star photographer!`, 'You have a photo of every animal', 'Wow! You have a photo of every kind of animal!', 5200); } else if (first) g.audio.say('Great photo! It is in your dino book!'); else if (h.s === 3) { g.audio.shell(); g.audio.say(h.c ? 'Wow!' : `Wow! ${h.name}!`); } else if (!old && !h.c) g.audio.say(`${h.name}!`);
  }
}
