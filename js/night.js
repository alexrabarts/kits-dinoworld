// Day and night. The sun goes down, the moon and the stars come up, the jungle and the sea glow, and three kinds of animal come out.
// The straw bed in the baby camp lets the hero sleep until morning, or until night.
import * as THREE from 'three';
import { points, shader } from './gfx.js';
import { U, SUN, uw } from './water.js';
import { Beast, OWLS, SPECIES } from './beasts.js';
import { V, ball, clamp, damp, lerp, merge, rng, rod, smooth } from './geo.js';

const DAY = 240, DUSK = 24, NIGHT = 150, DAWN = 18, ALL = DAY + DUSK + NIGHT + DAWN, TAU = Math.PI * 2;
const NOON = SUN.clone(), MOON = V(-.5, .62, -.6).normalize(), t1 = V(), sunAt = (to, k, out) => { const a = Math.atan2(to.x, to.z), e = lerp(.19, Math.asin(to.y), k); return out.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)); };
const PACK = { shuvuuia: 4, anurognathus: 5, ophthalmosaurus: 3 };

export class Night {
  // rules: { free(): the clock may run, open(): the hero may sleep }
  constructor(g, scene, rules) {
    Object.assign(this, { g, rules, t: 0, dark: 0, low: 0, gone: 0, nap: 0, seen: false, chirp: 0 }); this.flies(scene); this.lamps(scene);
    this.list = OWLS.flatMap((k) => Array.from({ length: PACK[k] }, (_, i) => { const b = new Beast(scene, k, V(0, -60, 0), i); b.friend = true; b.root.visible = false; b.out = false; b.ph0 = i * 1.9; return b; }));
  }
  get on() { return this.dark > .6; }
  // ---------- Things that glow ----------
  flies(scene) {
    const n = 240, p = new Float32Array(n * 3), r = rng(31), S = 40; for (let i = 0; i < n * 3; i++) p[i] = r() * S; const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); this.u = { ...U, uPx: { value: 1 }, uY: { value: 0 } };
    const m = this.fly = points(geo, shader({ uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `uniform float uTime,uPx,uNight,uY;varying float vA;void main(){float a=position.x*3.1,b=position.z*2.3;vec3 p=position+vec3(sin(uTime*.5+a)*1.6+sin(uTime*1.3+b)*.4,0.,cos(uTime*.43+b)*1.6);vec2 q=mod(p.xz-cameraPosition.xz,${S}.)-${S / 2}.;float d=length(q);vec3 w=vec3(q.x+cameraPosition.x,uY+.3+fract(position.y*.37)*2.6+sin(uTime*.7+a)*.35,q.y+cameraPosition.z);
        float on=smoothstep(.1,.7,sin(uTime*(.8+fract(position.y)*.7)+a*2.));vA=on*uNight*smoothstep(${S / 2}.,${S / 2 - 6}.,d)*smoothstep(1.,3.,d);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);gl_PointSize=uPx*(1.4+fract(position.x*5.))*.115/max(length(w-cameraPosition),.5);}`,
      fragmentShader: 'varying float vA;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(1.3,1.5,.35)*vA*(pow(max(1.-r,0.),3.)*.8+smoothstep(.3,.1,r)*1.6),1.);}' }));
    m.frustumCulled = false; m.renderOrder = 5; m.visible = false; scene.add(m);
  }
  lamps(scene) { // two lamps in the baby camp, and their light on the ground
    const g = this.g, H = g.camp.home, l = [], c = []; for (const p of g.camp.hooks) { l.push(rod(V(p.x, p.y + .1, p.z), V(p.x, p.y - .12, p.z), .012, .012, [.2, .14, .08], 5)); c.push(ball(.11, p.x, p.y - .22, p.z, [1, .62, .2], 12)); for (let i = 0; i < 5; i++) l.push(rod(V(p.x + Math.sin(i / 5 * TAU) * .115, p.y - .12, p.z + Math.cos(i / 5 * TAU) * .115), V(p.x + Math.sin(i / 5 * TAU) * .115, p.y - .34, p.z + Math.cos(i / 5 * TAU) * .115), .01, .01, [.2, .14, .08], 4)); }
    const m = new THREE.Mesh(merge([...l, ...c]), uw(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6 }), { emis: 'totalEmissiveRadiance+=vec3(5.,2.3,.6)*uNight*step(.8,vColor.r)*(.9+.1*sin(uTime*7.+wPos.x*3.));' })); m.position.copy(H); scene.add(m);
    const R = 7.5, q = new THREE.PlaneGeometry(R * 2, R * 2, 40, 40).rotateX(-Math.PI / 2), a = q.attributes.position; for (let i = 0; i < a.count; i++) a.setY(i, g.world.height(H.x + a.getX(i), H.z + a.getZ(i)) - H.y + .07); const s = g.camp.hooks[0].clone().add(g.camp.hooks[1]).multiplyScalar(.5);
    const p = new THREE.Mesh(q, shader({ uniforms: { uNight: U.uNight, uTime: U.uTime, uC: { value: new THREE.Vector2(s.x, s.z) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 vP;void main(){vP=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 vP;uniform float uNight,uTime;uniform vec2 uC;void main(){float d=length(vP-uC),e=smoothstep(7.4,4.5,length(vP));gl_FragColor=vec4(vec3(1.,.5,.16)*.3*exp(-d*d*.09)*e*uNight*(.93+.07*sin(uTime*7.)),1.);}' })); p.position.copy(H); p.renderOrder = 1; scene.add(p); this.glow = p;
  }
  // ---------- The clock ----------
  sky() {
    const t = this.t, a = DAY + DUSK, b = a + NIGHT; let k; if (t < DAY) { k = 1; this.dark = this.low = this.gone = 0; sunAt(NOON, 1, SUN); }
    else if (t < a) { k = (t - DAY) / DUSK; this.dark = smooth(.5, .85, k); this.low = smooth(0, .4, k) * smooth(.75, .5, k); this.gone = smooth(.4, .56, k) * smooth(.72, .58, k); if (k < .57) sunAt(NOON, smooth(.57, 0, k), SUN); else sunAt(MOON, smooth(.57, 1, k), SUN); }
    else if (t < b) { this.dark = 1; this.low = this.gone = 0; sunAt(MOON, 1, SUN); }
    else { k = (t - b) / DAWN; this.dark = smooth(.5, .15, k); this.low = smooth(.3, .5, k) * smooth(1, .65, k); this.gone = smooth(.28, .42, k) * smooth(.6, .44, k); if (k < .43) sunAt(MOON, smooth(.43, 0, k), SUN); else sunAt(NOON, smooth(.43, 1, k), SUN); }
  }
  set(t) { this.t = clamp(t, 0, ALL - .01); this.sky(); }
  near(bed) { const g = this.g; return g.goal > 1 && !this.nap && this.rules.open() && bed.distanceTo(g.pos) < 2.2 ? { label: this.t < DAY + DUSK * .5 ? 'Sleep until night' : 'Sleep until morning', go: () => this.sleep() } : null; }
  sleep() { this.nap = .001; this.g.net.sleep(); this.g.audio.tone(330, 165, 1.4, .14, 'sine', 0, .6); }
  wake() { const g = this.g, day = this.t >= DAY + DUSK * .5; for (const c of g.camp.kids) c.next -= 90; this.set(day ? ALL - DAWN * .45 : DAY + DUSK * .8); g.hearts = 5; g.shout(day ? 'Good morning!' : 'Good night!', day ? 'You feel strong again' : 'Look for the animals that wake up now', 3400); g.audio.say(day ? 'Good morning!' : 'It is night! Look, everything glows!'); if (!day) this.seen = true; g.saved(); }
  update(dt, live) {
    const g = this.g; if (this.nap) { const was = this.nap; this.nap += dt / 2.6; if (was < .5 && this.nap >= .5) this.wake(); if (this.nap >= 1) this.nap = 0; } this.fade = this.nap ? smooth(0, .4, this.nap) * smooth(1, .6, this.nap) : 0;
    if (live && !this.nap && this.rules.free()) this.t = (this.t + dt) % ALL; this.sky(); const out = this.dark > .3, cam = g.cam.position, h = g.world.height(cam.x, cam.z);
    if (live && this.dark === 1 && !this.seen && g.feed.rules.quiet() && !g.hunter) { this.seen = true; g.say('It is night!', 'Some animals only come out now', 'It is night! Look, everything glows! Some animals only come out at night!', 4600); }
    this.fly.visible = U.uNight.value > .02 && cam.y > 0 && g.world.roof(cam.x, cam.z) === Infinity; if (this.fly.visible) { this.u.uPx.value = g.fx.u.uPx.value; const y = Math.max(g.world.height(g.pos.x, g.pos.z), 0); this.u.uY.value += (y - this.u.uY.value) * damp(Math.abs(y - this.u.uY.value) > 12 ? 60 : 1.5, dt); }
    this.glow.visible = U.uNight.value > .02 && cam.distanceTo(g.camp.home) < 110; if (out && live && cam.y > 0 && h > 1 && (this.chirp -= dt) < 0) { this.chirp = .5 + Math.random() * 1.6; const f = 3900 + Math.random() * 700; for (let i = 0; i < 3; i++) g.audio.tone(f, f * 1.02, .035, .012, 'sine', i * .06); }
    for (const b of this.list) this.move(b, dt, out && live, live);
  }
  // ---------- The animals of the night ----------
  put(b, i) { // somewhere near the hero, but out of the way
    const g = this.g, w = g.world, sea = b.o.kind === 'sea', a = Math.random() * TAU, r = sea ? 22 + Math.random() * 20 : b.o.kind === 'air' ? 9 + Math.random() * 14 : 16 + Math.random() * 12, x = g.pos.x + Math.sin(a) * r, z = g.pos.z + Math.cos(a) * r, y = w.height(x, z); if (!w.inside(x, z, 4) || w.roof(x, z) < Infinity) return false;
    if (sea ? y > -8 : y < 1.4 || y > 22) return false; b.pos.set(x, sea ? Math.max(-6, y + 2) : b.o.kind === 'air' ? y + 2.6 : y, z); b.homeP.copy(b.pos); b.to.copy(b.pos); b.t = 99; b.rest = 0; b.yaw = Math.random() * TAU; b.speed = 0; b.gait?.reset(); return true; }
  move(b, dt, out, live) {
    const g = this.g, w = g.world, sea = b.o.kind === 'sea', air = b.o.kind === 'air', far = b.pos.distanceTo(g.pos), right = sea ? g.pos.y < -.4 || g.pos.z > 0 : g.pos.y > -.6; if (!live) { if (b.root.visible) b.pose(dt, g, 0, 0); return; }
    if (b.out && (!out || !right || far > (sea ? 75 : 46))) { if (far > 14 || !right || (b.size(b.k * Math.exp(-dt * 4)), b.k < b.o.k0 * .1)) { b.out = b.root.visible = false; } } if (!b.out) { if (!out || !right || Math.random() > dt * 3 || !this.put(b)) return; b.out = true; b.size(b.o.k0); }
    const d = b.pos.distanceTo(g.cam.position); b.root.visible = d < 90 && (sea ? g.cam.position.y < 0 || d < 30 : g.cam.position.y > 0); if (!b.root.visible) { if (Math.random() < dt * .1) b.out = false; return; }
    if (air) { // it flies in loops after the insects, and now and then it comes to look at the hero
      const T = g.time * .55 + b.ph0, look = g.photo.on && b.ph0 < 4, R = look ? 3.2 : 5.5; t1.set((look ? g.pos.x + Math.sin(g.photo.yaw) * 5 : b.homeP.x) + Math.sin(T * 1.3) * R, 0, (look ? g.pos.z + Math.cos(g.photo.yaw) * 5 : b.homeP.z) + Math.sin(T * 2.1 + b.ph0) * R); if (!look && far > 16) { b.homeP.x += (g.pos.x - b.homeP.x) * dt * .3; b.homeP.z += (g.pos.z - b.homeP.z) * dt * .3; } t1.y = Math.max(w.height(t1.x, t1.z), 0) + 2.3 + Math.sin(T * 1.7) * .9; b.steer(t1, look ? 2.6 : 4.6, 3.4, dt); b.happy = 0; b.move(dt, g); b.pose(dt, g, Math.max(0, Math.sin(T * 5)) * .6, look ? 1 : 0); return; }
    if (sea) { if (far > 34) b.homeP.set(g.pos.x, 0, g.pos.z); b.update(dt, g); return; }
    // The little runner: it stops to listen, and runs off when the hero comes too fast.
    const near = far < 7 && g.speed > 5.5 && !g.photo.on || (g.mount && far < 9); if (near && !(b.run > 0)) { b.run = 1.6 + Math.random(); g.audio.tone(1500, 2300, .09, .06, 'triangle'); g.audio.tone(1700, 2600, .08, .05, 'triangle', .12); }
    if (b.run > 0) { b.run -= dt; const a = Math.atan2(b.pos.x - g.pos.x, b.pos.z - g.pos.z) + Math.sin(b.ph0 + g.time) * .5; t1.set(b.pos.x + Math.sin(a) * 8, 0, b.pos.z + Math.cos(a) * 8); b.steer(t1, 8.5, 6, dt); b.happy = 0; b.move(dt, g); b.pose(dt, g, 0, 0); if (b.run <= 0) { b.homeP.copy(b.pos); b.to.copy(b.pos); } return; } b.update(dt, g);
  }
  left() { return OWLS.filter((k) => !this.g.photo.album[k]).length; }
  pack() { return Math.round(this.t); }
  load(t) { if (Number.isFinite(t)) this.set(t); this.seen = this.t > DAY; }
  clear() { this.nap = 0; this.seen = false; this.set(0); for (const b of this.list) b.out = b.root.visible = false; }
}
for (const k of OWLS) SPECIES[k].k0 = SPECIES[k].k || 1;
