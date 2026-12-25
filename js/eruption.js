// The volcano wakes when its star stone is taken: a countdown, then lava bombs rain down until the hero is in the water.
import * as THREE from 'three';
import { V, clamp, lerp, smooth, tint } from './geo.js';
import { uw } from './water.js';
import { VOLCANO, LAVA, FIRE, height, zone, inside, lava, roof } from './map.js';

const TAU = Math.PI * 2, WAIT = 10, FLY = 2.7, HIT = 2.3, up = V(0, 1, 0), n = V();
export class Eruption {
  constructor(scene, g) {
    this.g = g; this.on = false; this.t = 0; this.next = 0; this.after = 0; this.at = V(); this.el = document.getElementById('count');
    const rock = tint(new THREE.IcosahedronGeometry(1, 4), .07, .045, .035), p = rock.attributes.position; for (let i = 0; i < p.count; i++) { n.fromBufferAttribute(p, i); const k = 1 + .16 * Math.sin(n.x * 5 + n.y * 3) * Math.sin(n.y * 4 + n.z * 5) + .06 * Math.sin(n.z * 11 + n.x * 9); p.setXYZ(i, n.x * k, n.y * k, n.z * k); } rock.computeVertexNormals();
    const mat = uw(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 }), { emis: 'float lk=fbm(vObj.xy*2.6+vObj.z*3.1);totalEmissiveRadiance+=vec3(2.6,.52,.05)*(.1+smoothstep(.46,.6,lk)*1.5);' });
    this.bombs = Array.from({ length: 16 }, () => { const m = new THREE.Mesh(rock, mat), r = new THREE.Mesh(new THREE.RingGeometry(.72, 1, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.7, .22, .04), transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); m.visible = r.visible = false; m.castShadow = true; scene.add(m, r); return { m, r, a: V(), b: V(), t: -1 }; });
    // The closest open water, seen from the volcano.
    let best = 1e9; for (let i = 0; i < 72; i++) for (let r = 60; r < 135; r += 4) { const x = VOLCANO.x + Math.cos(i / 72 * TAU) * r, z = VOLCANO.z + Math.sin(i / 72 * TAU) * r; if (r < best && height(x, z) < -2 && height(x + 5, z) < -1 && height(x - 5, z) < -1 && inside(x, z, 6) && zone(x, z) === FIRE && roof(x, z) === Infinity) { best = r; this.at.set(x, 0, z); } }
    this.goal = { ic: 'star', text: 'Run to the water!', say: 'The volcano is erupting! Run to the water!', n: () => [clamp(this.t / WAIT), 1], at: () => this.at };
  }
  start() { if (this.on) return; this.on = true; this.t = 0; this.sec = WAIT; this.next = 0; this.last = this.g.pos.clone(); this.show(WAIT); }
  stop() { this.on = false; this.show(); }
  show(s) { this.el.hidden = s === undefined; if (s !== undefined) { this.el.textContent = s; this.el.classList.toggle('hot', s <= 5); this.el.classList.remove('beat'); void this.el.offsetWidth; this.el.classList.add('beat'); } }
  get wet() { const p = this.g.pos; return this.g.swim || (p.y < 7 && height(p.x, p.z) < -1); }
  throwAt(x, z) {
    const b = this.bombs.find((q) => q.t < 0); if (!b) return; const a = Math.random() * TAU; b.a.set(VOLCANO.x + Math.cos(a) * 5, LAVA + 2, VOLCANO.z + Math.sin(a) * 5); b.b.set(x, Math.max(height(x, z), 0), z); b.t = 0; b.s = .55 + Math.random() * .6; b.m.scale.setScalar(b.s); b.m.visible = true; b.h = 34 + Math.random() * 16;
    n.set(height(x - 1, z) - height(x + 1, z), 2, height(x, z - 1) - height(x, z + 1)).normalize(); b.r.quaternion.setFromUnitVectors(V(0, 0, 1), n); b.r.position.copy(b.b).addScaledVector(n, .25);
  }
  land(b) {
    const g = this.g, p = b.b, d = g.pos.distanceTo(p), sea = p.y < .05 && height(p.x, p.z) < 0; b.t = -1; b.m.visible = b.r.visible = false; g.fx.burst(p, 26, { kind: 1, col: [1, .42, .08], size: 1.7, spd: 13, up: 5, life: 1 }); g.fx.burst(p, 9, { kind: 2, col: sea ? [.85, .88, .9] : [.2, .17, .16], size: 2.6, spd: 4, up: 3, life: 1.6 }); if (d < 55) { g.fx.ring(p.clone().setY(p.y + .4), 5, [1.8, .6, .1], .5); g.shake(.5 * (1 - d / 55)); if (d < 30) g.audio.boom(); }
    if (d < HIT + (g.mount ? g.mount.rad * .5 : 0) && !this.wet) g.hurt(p);
  }
  update(dt, live) {
    const g = this.g, hot = this.on && this.t > WAIT;
    for (const b of this.bombs) if (b.t >= 0) { b.t += dt / FLY; const k = Math.min(1, b.t); b.m.position.lerpVectors(b.a, b.b, k); b.m.position.y += b.h * 4 * k * (1 - k) * (1 - k * .35); b.m.rotation.x += dt * 4; b.m.rotation.z += dt * 2.6; if (Math.random() < dt * 40) g.fx.add(b.m.position, V((Math.random() - .5) * 2, 1, (Math.random() - .5) * 2), 1.5 * b.s, .8, 1, [1, .4, .08]); if (Math.random() < dt * 12) g.fx.add(b.m.position, V(0, .6, 0), 1.6 * b.s, 1.5, 2, [.16, .14, .14]); const near = smooth(.35, .6, k); b.r.visible = near > 0; b.r.material.opacity = near * (.55 + .4 * Math.sin(b.t * 40)); b.r.scale.setScalar(lerp(HIT * 1.7, HIT, k)); if (b.t >= 1) this.land(b); }
    if (hot || this.after > 0) { this.after -= dt; g.shake(.1); if (Math.random() < dt * 34) { const a = Math.random() * TAU, r = Math.random() * 7, p = V(VOLCANO.x + Math.cos(a) * r, LAVA, VOLCANO.z + Math.sin(a) * r); g.fx.burst(p, 9, { kind: 1, col: [1, .4, .07], size: 3.4, spd: 11, up: 46, life: 2.4 }); g.fx.burst(p.setY(LAVA + 12), 2, { kind: 2, col: [.13, .11, .11], size: 9, spd: 5, up: 13, life: 4 }); } }
    if (!this.on || !live) return; this.t += dt; if (g.pos.distanceTo(this.last) > 25) { this.stop(); return; } /* out of hearts, or through a gate */ this.last.copy(g.pos);
    if (this.t > 5 && (this.wet || Math.hypot(g.pos.x - VOLCANO.x, g.pos.z - VOLCANO.z) > 175)) { this.won(hot); return; }
    const s = Math.ceil(WAIT - this.t); if (s !== this.sec && s >= 0) { this.sec = s; if (s > 0) { this.show(s); g.audio.tone(s <= 5 ? 880 : 520, s <= 5 ? 860 : 500, .12, s <= 5 ? .2 : .12, 'square'); if (s <= 4) g.audio.say(String(s)); g.shake(.12 + .3 * (1 - s / WAIT)); if (s % 5 === 0) g.audio.noise(120, 40, 1.2, .5, .6); } else this.blow(); }
    if (this.t < 3.5) return; if (this.t > WAIT + 100) { this.stop(); return; }
    if ((this.next -= dt) < 0) { this.next = hot ? lerp(.6, .36, smooth(0, 12, this.t - WAIT)) : 1.1; const f = Math.random() < .55 ? 1 : 0, a = Math.random() * TAU, r = f ? 1 + Math.random() * 5 : 8 + Math.random() * 34, l = f * FLY * Math.min(9, g.speed) * .8; const x = g.pos.x + Math.sin(g.yaw) * l + Math.cos(a) * r, z = g.pos.z + Math.cos(g.yaw) * l + Math.sin(a) * r; if (!lava(V(x, 0, z))) this.throwAt(x, z); }
  }
  blow() { const g = this.g, p = V(VOLCANO.x, LAVA + 4, VOLCANO.z); this.show(); this.el.hidden = true; g.audio.boom(); g.audio.boom(); g.audio.roar(.35); g.shake(1); g.flash?.(); g.fx.burst(p, 160, { kind: 1, col: [1, .5, .1], size: 4.5, spd: 26, up: 40, life: 2.6, spread: 7 }); g.fx.ring(p, 60, [2.4, .8, .15], 1.6); g.say('Eruption!', 'Dodge the red rings. Get to the water!', 'The volcano is erupting! Dodge the lava! Get to the water!', 3400); }
  won(hot) { const g = this.g; this.stop(); this.after = 9; if (!hot) this.blow(); g.audio.win(); g.gain(25); g.say('You escaped!', 'The water keeps you safe from the lava', 'You did it! You escaped from the volcano! The water keeps you safe!', 4600); }
}
