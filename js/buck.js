// The first ride on each kind of animal: it bucks, and the rider pushes the other way to stay in the middle until it is calm.
import { V, clamp, damp } from './geo.js';
import { KEYS } from './beasts.js';

const $ = (id) => document.getElementById(id), GREEN = .5, KEEP = .7, side = V();
const PUSH = 1.7; // how fast the rider can slide back

export class Bucking {
  // rules: { calm(): no first ride now, off(), done(b) }
  constructor(g, rules) { Object.assign(this, { g, rules, tame: 0, falls: {}, part: {} }); this.stop(); }
  bit(b) { const i = KEYS.indexOf(b.key); return i < 0 ? 0 : 1 << i; } // the secret friend never bucks: the player raised it
  wild(b) { return !!this.bit(b) && !(this.tame & this.bit(b)) && !this.rules.calm(); }
  add(bits) { this.tame |= bits & ((1 << KEYS.length) - 1); if (this.b && !this.wild(this.b)) this.stop(); }
  clear() { this.tame = 0; this.falls = {}; this.part = {}; this.stop(); }
  stop() { this.on = false; this.b = null; this.lean = this.v = this.t = 0; this.g.hero.rodeo = false; $('hold').hidden = true; }
  start(b) {
    const o = b.o; Object.assign(this, { b, on: true, lean: 0, v: 0, t: 0, next: 1.6, dir: Math.random() < .5 ? -1 : 1, done: this.part[b.key] || 0, len: o.boss ? 8 : o.hunt ? 6.5 : 5, kick: o.boss ? 1.3 : o.hunt ? 1.15 : 1, warn: 0 }); this.g.hero.rodeo = true; $('hold').hidden = false; this.draw();
    this.g.say('Hold on tight!', 'Stay in the green', 'Hold on tight! Stay in the green!', 2400);
  }
  // What the animal does by itself while it bucks
  get way() { return { x: this.b.o.kind === 'land' ? Math.sin(this.t * .9) * .5 : .8, y: this.b.o.kind === 'land' ? .12 : 0, b: false }; }
  update(dt, x) {
    const g = this.g, b = this.b; if (g.mount !== b || g.pillion) { this.stop(); return; }
    const ease = .6 ** (this.falls[b.key] || 0); this.t += dt; this.next -= dt; // each fall makes the next try easier, so everyone gets there
    if (this.next < 0) {
      this.next = 1.25 + Math.random() * .4; if (Math.random() < .65) this.dir *= -1; b.kick(this.dir); this.v += this.dir * 2 * this.kick * ease;
      if (b.o.kind === 'land') { g.shake(Math.min(.3, b.rad * .15)); g.audio.tone(90, 45, .16, .25); g.fx.burst(b.pos, 10, { kind: 2, col: [.6, .5, .34], size: 1, spd: 3, life: .7, spread: b.rad }); } else g.audio.noise(900, 300, .25, .2, 1);
    }
    this.v *= Math.exp(-dt * 1.7); this.lean += (this.v + this.lean * .7 * ease + clamp(x, -1, 1) * PUSH) * dt; const a = Math.abs(this.lean);
    if (Math.abs(x) > .2 && a > .9 && Math.sign(x) === Math.sign(this.lean)) this.lean = Math.sign(this.lean) * .9; // a push the wrong way does not throw the rider off
    this.done += dt / this.len * (a < GREEN ? 1 : .3); if (a >= GREEN && this.warn < g.time && a > .62) { this.warn = g.time + 5; g.audio.say('Push the other way!'); }
    if (this.done >= 1) { this.tame |= this.bit(b); this.stop(); this.rules.done(b); return; }
    if (a >= 1.05) { this.falls[b.key] = (this.falls[b.key] || 0) + 1; this.save(); this.stop(); this.rules.off(); g.say('Nearly!', 'Climb on and try again', 'Nearly! Climb on and try again!', 2600); return; }
    this.draw();
  }
  save() { if (this.b) this.part[this.b.key] = Math.min(KEEP, this.done); } // keep most of what the rider did
  seat(root) { if (!this.on) return; side.set(-1, 0, 0).applyQuaternion(root.quaternion); root.position.addScaledVector(side, this.lean * .16); root.rotateZ(clamp(this.lean, -1, 1) * .6); }
  draw() { const a = Math.abs(this.lean), h = $('hold'); $('hm').style.left = `${50 + clamp(this.lean, -1, 1) * 46}%`; $('hc').style.transform = `scaleX(${clamp(this.done)})`; h.dataset.go = a < GREEN ? '' : this.lean > 0 ? 'l' : 'r'; }
}
