// Virtual reality, made for the browser of a Quest 3. The player looks through the eyes of the hero, on foot and on an animal.
// The head of the player is a camera (`eye`) inside a moving stand (`rig`). Every frame the game camera is put at the eyes, so culling and sounds follow the head.
// Nothing here turns or tilts the view by itself, because that makes people ill. The player looks and pushes the stick, and the hero or the animal goes that way.
// A film scene is a still viewpoint. It jumps, in a blink, when the film camera has moved far.
// The headset does not show the HTML page, so boards in the world copy its texts and its menus.
import * as THREE from 'three';
import { GPU, HEADSET, renderer, refresh } from './gfx.js';
import { uw } from './water.js';
import { V, ball, clamp, damp, merge, rod } from './geo.js';

const $ = (id) => document.getElementById(id), TAU = Math.PI * 2, wrap = (a) => a - TAU * Math.round(a / TAU), UP = V(0, 1, 0);
const EYES = 1.35, SEATED = .8, STEP = Math.PI / 6, STROLL = .6; // STROLL: the share of the full running speed without the grip button
const FONT = '"Lilita One","Arial Rounded MT Bold",system-ui,sans-serif', TEXT = 'Nunito,system-ui,sans-serif', SUN = '#ffd23f', FOAM = '#f2fffd', DEEP = '#2a1a12';
// Lowest first. The sharpness goes down before the level does.
const LEVELS = [{ reach: .3, plants: .12, shadowMap: 1024, shadowEvery: 6 }, { reach: .4, plants: .25, shadowMap: 1024, shadowEvery: 4 }, { reach: .55, plants: .45, shadowMap: 1024, shadowEvery: 3 }], SHARP = [.65, 1];
const t1 = V(), t2 = V(), t3 = V(), q3 = V(), q1 = new THREE.Quaternion(), ray = new THREE.Raycaster();
const yawOf = (q) => { t3.set(0, 0, -1).applyQuaternion(q); if (Math.abs(t3.y) > .95) t3.set(0, Math.sign(-t3.y), 0).applyQuaternion(q); return Math.atan2(t3.x, t3.z); }; // straight up or down has no direction, so the top of the head tells it
const set = (o, f) => { for (const [k, v] of Object.entries(f)) if (o[k] !== v) o[k] = v; };

class Board { // a flat picture in the world, drawn again only when `key` changes
  constructor(w, h, wide) {
    this.c = document.createElement('canvas'); this.c.width = w; this.c.height = h; this.x = this.c.getContext('2d'); this.t = new THREE.CanvasTexture(this.c); this.t.colorSpace = THREE.SRGBColorSpace; this.t.anisotropy = 4;
    this.m = new THREE.Mesh(new THREE.PlaneGeometry(wide, wide * h / w), new THREE.MeshBasicMaterial({ map: this.t, transparent: true, depthTest: false, depthWrite: false, toneMapped: false })); this.m.renderOrder = 50; this.m.visible = false; this.m.frustumCulled = false; }
  draw(key, f) { if (this.key === key) return; this.key = key; this.x.clearRect(0, 0, this.c.width, this.c.height); f(this.x, this.c.width, this.c.height); this.t.needsUpdate = true; }
}
const box = (x, l, t, w, h, r, fill) => { x.fillStyle = fill; x.beginPath(); x.roundRect(l, t, w, h, r); x.fill(); };
const bar = (x, l, t, w, h, k, fill) => { box(x, l, t, w, h, h / 2, '#150b06'); if (k > .01) box(x, l + 4, t + 4, Math.max(h - 8, (w - 8) * clamp(k)), h - 8, h / 2, fill); };
const write = (x, s, l, t, font, fill, align = 'left', most) => { x.font = font; x.textAlign = align; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.strokeStyle = DEEP; x.lineWidth = 8; x.strokeText(s, l, t, most); x.fillStyle = fill; x.fillText(s, l, t, most); };
const lines = (x, s, font, w) => { x.font = font; const out = ['']; for (const word of s.split(/\s+/)) { const n = `${out.at(-1)} ${word}`.trim(); if (x.measureText(n).width > w && out.at(-1)) out.push(word); else out[out.length - 1] = n; } return out; };
const heart = (x, l, t, s, fill, part = 1) => { const p = new Path2D('M12 21S2.5 14.7 2.5 8.300A5.300 5.300 0 0 1 12 5.200a5.300 5.300 0 0 1 9.500 3.100C21.500 14.700 12 21 12 21z'); x.save(); x.translate(l, t); x.scale(s / 24, s / 24); x.fillStyle = '#2a1a12b0'; x.fill(p); x.beginPath(); x.rect(0, 0, 24 * part, 24); x.clip(); x.fillStyle = fill; x.fill(p); x.restore(); };
const scaled = (id) => +(/scaleX\(([\d.e-]+)\)/.exec($(id).style.transform)?.[1] ?? 0);

// Simple copies of a big model, for a distance: points that are close together become one. A copy uses the same points, so it needs no memory for new ones.
const COPIES = new WeakMap(), SMALL = 1500, FAR = [[4.5, 28], [13, 11]]; // from how many times its own size away, and how many steps there are in that size
const simple = (g) => { if (COPIES.has(g)) return COPIES.get(g); const p = g.attributes.position, kind = g.attributes.kind, ix = g.index, n = ix ? ix.count : p.count, out = []; if (!g.boundingSphere) g.computeBoundingSphere(); let least = n;
  for (const [, cells] of FAR) { const s = cells / g.boundingSphere.radius, at = new Map(), to = new Uint32Array(p.count), l = [], q = (v) => Math.round(v * s) + 64; // a number for each small box
    for (let i = 0; i < p.count; i++) { const k = ((q(p.getX(i)) * 4096 + q(p.getY(i))) * 4096 + q(p.getZ(i))) * 16 + (kind ? kind.getX(i) : 0); let a = at.get(k); if (a === undefined) at.set(k, a = i); to[i] = a; }
    for (let i = 0; i < n; i += 3) { const a = to[ix ? ix.getX(i) : i], b = to[ix ? ix.getX(i + 1) : i + 1], c = to[ix ? ix.getX(i + 2) : i + 2]; if (a !== b && b !== c && a !== c) l.push(a, b, c); }
    if (l.length > least * .75) { out.push(out.at(-1) || g); continue; } least = l.length; const o = new THREE.BufferGeometry(); Object.assign(o, { attributes: g.attributes, morphAttributes: g.morphAttributes, morphTargetsRelative: g.morphTargetsRelative, boundingSphere: g.boundingSphere, boundingBox: g.boundingBox }); o.setIndex(l); out.push(o); }
  COPIES.set(g, out); return out; };

// How much surface a model has. Thin leaves and stems can vanish from a simple copy, and then the copy is no use.
const surface = (g) => { const p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count, a = V(), b = V(), c = V(); let s = 0; for (let i = 0; i < n; i += 3) { const k = (j) => ix ? ix.getX(i + j) : i + j; a.fromBufferAttribute(p, k(0)); b.fromBufferAttribute(p, k(1)).sub(a); c.fromBufferAttribute(p, k(2)).sub(a); s += b.cross(c).length(); } return s; };
const light = (g) => { if (g.lite) return g.lite; const l = simple(g)[0]; return g.lite = l !== g && surface(l) > surface(g) * .8 ? l : g; };

export class VR {
  // game: { scene, cam, hero, world, caustics, sun, size(h, tan), level(l), back(), frame(t), play(), pause(), book(), act(), off(), hey(), cry(), again(), lead(), mood() }
  constructor(g, game) {
    Object.assign(this, { g, G: game, on: false, ready: false, turn: 0, mid: V(0, EYES, 0), at: V(), seat: V(), black: 0, tunnel: 0, comfort: true, held: new Map(), was: {}, n: 0 });
    try { this.comfort = localStorage.getItem('dino-vr-comfort') !== '0'; } catch { /* storage can be blocked */ }
    this.buttons = [$('vr'), $('vr2')]; for (const b of this.buttons) b.onclick = () => this.enter();
    if (!HEADSET || GPU) return; this.offer(true); navigator.xr.addEventListener?.('devicechange', () => navigator.xr.isSessionSupported('immersive-vr').then((ok) => this.offer(ok)).catch(() => {}));
  }
  offer(ok) { this.can = ok; this.label(); if (ok && this.open && !this.made) this.prepare(); }
  label() { for (const b of this.buttons) { b.hidden = !this.can; b.disabled = !this.ready; b.textContent = this.ready ? 'Enter VR' : 'Getting VR ready…'; } }
  start() { this.open = true; if (this.can && !this.made) this.prepare(); } // the game is loaded

  // ---------- Make everything before the first visit ----------
  build() {
    const { scene } = this.G, rig = this.rig = new THREE.Group(), eye = this.eye = new THREE.PerspectiveCamera(90, 1, .06, 900); rig.add(eye); rig.visible = false; scene.add(rig);
    for (const p of this.g.tribe.all) { p.skin.boundingSphere = new THREE.Sphere(V(0, .6, 0), 1.6); p.skin.frustumCulled = true; } // people behind the player are not drawn
    // One sheet over the whole view: the dark edge while moving, the blink, and red when hurt. It works out the angle from the middle for each eye, so both see the same edge.
    this.lens = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { uEdge: { value: 3 }, uBlack: { value: 0 }, uTone: { value: new THREE.Vector4() } }, vertexShader: 'varying vec2 v;void main(){v=(position.xy+vec2(projectionMatrix[2][0],projectionMatrix[2][1]))/vec2(projectionMatrix[0][0],projectionMatrix[1][1]);gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: 'varying vec2 v;uniform float uEdge,uBlack;uniform vec4 uTone;void main(){float r=length(v),e=smoothstep(uEdge,uEdge+.35,r),t=uTone.a*smoothstep(.1,.9,r);float a=max(max(e,uBlack),t);gl_FragColor=vec4(uTone.rgb*t*(1.-max(e,uBlack))/max(a,.001),a);}' })); this.lens.frustumCulled = false; this.lens.renderOrder = 99; rig.add(this.lens);
    this.info = new Board(1024, 384, 1.1); this.big = new Board(1024, 320, 1.7); this.menu = new Board(1024, 1024, 1.5); this.love = new Board(512, 96, 1); this.pops = Array.from({ length: 4 }, () => Object.assign(new Board(512, 128, 1), { t0: -9 })); rig.add(this.info.m, this.big.m, this.menu.m); scene.add(this.love.m, ...this.pops.map((p) => p.m));
    const plain = (c, o) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false, depthTest: false, transparent: true, ...o });
    this.arrow = new THREE.Mesh(merge([ball(.001, 0, 0, 0, [1, 1, 1]), rod(V(0, 0, -.07), V(0, 0, .02), .014, .014, [1, 1, 1], 10), rod(V(0, 0, .02), V(0, 0, .1), .042, .001, [1, 1, 1], 14)]), new THREE.MeshStandardMaterial({ color: SUN, emissive: SUN, emissiveIntensity: .35, roughness: .5, depthTest: false, transparent: true })); this.arrow.renderOrder = 51; rig.add(this.arrow);
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(1, .045, 8, 48), plain('#fff')); this.spot = new THREE.Mesh(new THREE.TorusGeometry(1, .1, 8, 32), plain('#fff')); for (const m of [this.ring, this.spot]) { m.renderOrder = 49; scene.add(m); }
    const skin = [.86, .56, .4], cuff = [.2, .34, .14], mat = uw(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6 })), beam = plain('#fff', { opacity: .55 });
    const hand = (s) => merge([ball(.036, 0, 0, 0, skin), ball(.03, 0, -.004, -.03, skin), rod(V(-.018, -.002, -.03), V(-.016, -.02, -.07), .012, .01, skin, 8), rod(V(.002, 0, -.035), V(.002, -.018, -.076), .012, .01, skin, 8), rod(V(.021, -.002, -.03), V(.02, -.02, -.068), .011, .009, skin, 8), rod(V(-s * .025, .01, -.005), V(-s * .045, .022, -.04), .013, .01, skin, 8), rod(V(0, 0, .025), V(0, .004, .13), .032, .045, cuff, 14)]);
    this.hands = [0, 1].map((i) => { const c = renderer.xr.getController(i), p = renderer.xr.getControllerGrip(i), h = { c, p, src: null, m: new THREE.Mesh(hand(1), mat), line: new THREE.Mesh(new THREE.CylinderGeometry(.0025, .0025, 1, 6).rotateX(Math.PI / 2).translate(0, 0, -.5), beam) }; h.shape = { left: hand(-1), right: h.m.geometry }; h.line.renderOrder = 52; h.line.visible = false; p.add(h.m); c.add(h.line); rig.add(c, p);
      c.addEventListener('connected', (e) => { h.src = e.data; h.m.geometry = h.shape[e.data.handedness] || h.shape.right; }); c.addEventListener('disconnected', () => { if (h.src) this.held.delete(h.src); h.src = null; }); return h; });
  }
  async prepare() { // The headset gets its own copy of every shader: it is drawn to straight, with the colours of the last step of the flat picture (post.js) in each material.
    this.made = true; this.build(); const { scene, cam } = this.G, rt = new THREE.WebGLRenderTarget(4, 4, { colorSpace: THREE.SRGBColorSpace }), tone = renderer.toneMapping; rt.isXRRenderTarget = true; await this.models(); this.lean(false); // makes the copies now
    await new Promise((ok) => setTimeout(ok, 400)); this.shine(true); renderer.setRenderTarget(rt); try { renderer.compile(scene, cam); } finally { renderer.toneMapping = tone; renderer.setRenderTarget(null); }
    for (let i = 0; i < 600 && !renderer.info.programs.every((p) => p.isReady()); i++) await new Promise((ok) => setTimeout(ok, 100));
    rt.dispose(); this.ready = true; this.label(); }
  shine(on) { renderer.toneMapping = on ? THREE.CustomToneMapping : THREE.NoToneMapping; }

  lean(on) { // fish, corals and plants: there are many of each, so every one of them gets a light copy
    this.herd ??= [...this.g.world.blocks.map((b) => b.m), ...this.G.fish.meshes].filter((m) => (m.geometry.index?.count ?? m.geometry.attributes.position.count) > 900).map((m) => ({ m, g: m.geometry, low: light(m.geometry), n: this.G.fish.meshes.includes(m) && m.count })); for (const q of this.herd) { q.m.geometry = on ? q.low : q.g; if (q.n) q.m.count = on ? Math.ceil(q.n * .6) : q.n; } }
  async models() { // find the big models. A model that has more than one user has one copy
    this.many = []; const l = []; this.G.scene.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && !o.geometry.isInstancedBufferGeometry && (o.geometry.index?.count ?? o.geometry.attributes.position?.count ?? 0) > SMALL * 3 && !this.G.world.land2.l.some((q) => q.g === o.geometry)) l.push(o); });
    let t = performance.now(); for (const m of l) { const low = simple(m.geometry); if (low.at(-1) !== m.geometry) this.many.push({ m, all: [m.geometry, ...low], now: 0 }); if (performance.now() - t > 12) { await new Promise((ok) => setTimeout(ok)); t = performance.now(); } } }
  far(off) { const at = this.G.cam.position; for (const q of this.many) { const { m, all } = q; if (!all.includes(m.geometry)) continue; /* it got other clothes */ const s = all[0].boundingSphere, r = s.radius * m.matrixWorld.getMaxScaleOnAxis(), d = t1.copy(s.center).applyMatrix4(m.matrixWorld).distanceTo(at) - r; let n = 0; if (!off) FAR.forEach(([k], i) => { if (d > Math.max(8, r * k) * (q.now > i ? .9 : 1)) n = i + 1; }); q.now = n; m.geometry = all[n]; } }

  // ---------- In and out ----------
  async enter() {
    if (this.on || !this.ready || this.busy) return; this.busy = true; this.g.audio.start(); this.g.photo.close(); let s;
    try { s = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking', 'layers'] }); renderer.xr.setReferenceSpaceType('local-floor'); renderer.xr.setFoveation(1); s.addEventListener('end', () => setTimeout(() => this.left()), { once: true }); /* three.js cleans up first */
      for (const [n, v] of [['selectstart', true], ['selectend', false]]) s.addEventListener(n, (e) => this.trigger(e.inputSource, v)); s.addEventListener('visibilitychange', () => { this.drop(); if (s.visibilityState !== 'visible' && this.g.mode === 'play') this.G.pause(); });
      this.session = s; this.G.halt(); await renderer.xr.setSession(s);
    } catch (e) { console.warn(`VR did not start.`, e); if (s && !this.over) await s.end().catch(() => {}); this.busy = this.over = false; this.session = null; this.G.run(); for (const b of this.buttons) b.textContent = 'VR did not start. Try again'; return; }
    this.busy = false; if (this.over) { this.over = false; this.session = null; this.G.run(); return; } // it ended while it started
    const rates = s.supportedFrameRates; if (rates?.includes?.(72)) s.updateTargetFrameRate?.(72).catch(() => {}); // the game has a lot to draw, so the calmest rate
    this.on = true; this.fresh = this.lost = true; this.staged = false; this.black = 1; this.n = 0; this.li = 0; this.sharp = .9; this.pace = { t: 0, n: 0, good: 0, hold: 0 }; this.seen = null; this.last = null; renderer.xr.enabled = true; this.shine(true); this.rig.visible = true; this.lean(true); this.models(); this.G.level(LEVELS[this.li]); document.body.classList.add('vr');
    renderer.xr.getReferenceSpace()?.addEventListener?.('reset', () => { this.fresh = this.lost = true; }); if (this.g.mode !== 'play') this.G.play(); renderer.xr.setAnimationLoop((t) => this.G.frame(t));
  }
  left() {
    if (!this.on) { this.over = this.busy; return; } this.on = false; this.session = null; this.drop(); renderer.xr.setAnimationLoop(null); renderer.xr.enabled = false; this.shine(false); this.far(true); this.lean(false); this.rig.visible = false; for (const m of [this.ring, this.spot, this.love.m, ...this.pops.map((p) => p.m)]) m.visible = false; document.body.classList.remove('vr'); this.G.back(); if (this.g.mode === 'play') this.G.pause(); this.G.run(); }
  drop() { this.held.clear(); this.g.feed.cancel(); }

  // ---------- Hands ----------
  pad(side) { const s = this.hands.find((h) => h.src?.handedness === side)?.src, p = s?.gamepad; return p && p.axes.length >= 4 ? p : null; }
  get sticks() { return !!(this.pad('left') || this.pad('right')); }
  holder(src) { return this.hands.find((h) => h.src === src); }
  aim(o, d) { const h = this.holder(this.last) || this.hands.find((q) => q.src?.handedness === 'right') || this.hands.find((q) => q.src); if (!h) return false; h.c.updateWorldMatrix(true, false); o?.setFromMatrixPosition(h.c.matrixWorld); d.set(0, 0, -1).transformDirection(h.c.matrixWorld); return true; } // where the last used hand points
  hand(out) { if (!this.on || this.staged) return false; const h = this.holder(this.last); if (!h) return false; out.setFromMatrixPosition(h.p.matrixWorld); return true; }
  buzz(k, ms) { try { (this.holder(this.last)?.src.gamepad?.hapticActuators?.[0])?.pulse?.(k, ms); } catch { /* not every controller can shake */ } }
  trigger(src, down) {
    const g = this.g; if (!this.on) return; const id = `vr-${src.handedness}`;
    if (!down) { const h = this.held.get(src); this.held.delete(src); g.feed.release(id); if (h?.walk && h.t < .25 && src.handedness !== 'left' && g.mode === 'play') this.G.act(); return; }
    this.last = src; if (g.mode !== 'play') { this.press(); return; }
    const hold = { t: 0, walk: !this.sticks && src.handedness !== 'right' }; this.held.set(src, hold); if (hold.walk) return; // hands without a stick: pinch with the left one to go
    if (g.feed.press(id)) return; if (g.parade.on || g.target?.go) { this.G.act(); hold.done = true; } else hold.zap = true;
  }
  input(dt) { // once a frame, before the game moves
    const g = this.g, L = this.pad('left'), R = this.pad('right'), now = { a: R?.buttons[4]?.pressed, b: R?.buttons[5]?.pressed, x: L?.buttons[4]?.pressed, y: L?.buttons[5]?.pressed, s: L?.buttons[3]?.pressed }, hit = (k) => now[k] && !this.was[k], live = g.mode === 'play'; for (const h of this.held.values()) h.t += dt;
    this.hop = hit('a'); this.dash = !!now.a; this.run = !!(L?.buttons[1]?.pressed || R?.buttons[1]?.pressed); if (hit('y')) live ? this.G.pause() : g.mode === 'name' || this.G.play(); if (live) { if (hit('b')) g.mount ? this.G.off() : this.G.hey(); if (hit('x')) g.mount ? this.G.cry() : this.G.again(); if (hit('s')) this.G.book(); } this.was = now;
    const x = R?.axes[2] || 0; if (Math.abs(x) < .4) this.stepped = false; else if (Math.abs(x) > .7 && !this.stepped) { this.stepped = true; if (live && !this.staged) { this.turn -= Math.sign(x) * STEP; this.black = Math.max(this.black, .7); } }
    this.wheel = Math.abs(R?.axes[3] || 0) > .2 ? R.axes[3] : Math.abs(L?.axes[3] || 0) > .2 ? L.axes[3] : 0;
  }
  read(walk) { // the same answer as read() in main.js. The stick is a direction from where the player looks
    const g = this.g, p = this.pad('left'), dead = (v) => Math.sign(v) * Math.max(0, Math.abs(v) - .15) / .85; let x = dead(p?.axes[2] || 0), y = -dead(p?.axes[3] || 0), z = false; for (const h of this.held.values()) { if (h.walk && h.t > .25) y = 1; if (h.zap || (h.done && h.t > .4)) z = true; }
    const raw = { x, y, z, b: this.dash, hop: this.hop, aim: false, go: 1 }; if (g.buck.on || g.cliff.on || g.pillion) return raw; const push = Math.min(1, Math.hypot(x, y));
    if (walk && !g.mount) { const k = this.run ? 1 : STROLL; return { ...raw, b: false, x: x * k, y: y * k }; }
    const way = push > .05 ? this.look + Math.atan2(-x, y) : g.yaw, off = wrap(way - g.yaw), steer = clamp(-off * 2.2, -1, 1), b = this.dash || this.run; if (walk) return { ...raw, b: b && push > .05, x: push > .05 ? steer : 0, y: push > .05 ? push * clamp(1.3 - Math.abs(off) * .5, .25, 1) : 0 };
    return { ...raw, b: b && push > .05, x: steer, y: push > .05 ? clamp(this.tip * (y < -.3 ? -1 : 1) / .95, -1, 1) : clamp(g.pitch / .95, -1, 1), aim: true, go: push > .05 ? .35 + push * .65 : 0 };
  }

  // ---------- The view ----------
  head() { // the head in the room, from the headset
    renderer.xr.updateCamera(this.eye); if (this.fresh && this.eye.position.lengthSq() > 0) { this.fresh = false; this.mid.copy(this.eye.position); } this.gaze(); }
  gaze() { this.look = wrap(yawOf(this.eye.quaternion) + this.turn); t1.set(0, 0, -1).applyQuaternion(this.eye.quaternion); this.tip = Math.asin(clamp(t1.y, -1, 1)); }
  face(yaw) { this.turn = wrap(yaw - yawOf(this.eye.quaternion)); this.mid.x = this.eye.position.x; this.mid.z = this.eye.position.z; }
  point() { // aim the food with the hand, on a sheet through the mouth
    const f = this.g.feed; if (!this.aim(t1, t2)) return; f.b.maw(q3).sub(t1); const d = q3.length(), k = q3.dot(t2) / d; if (k < .2) return; f.point(t1.addScaledVector(t2, d / k)); }
  rest(dt) { this.black = Math.max(0, this.black - dt * 4); this.tunnel *= Math.exp(-dt * 8); this.sync(); } // the game stands still, and the head does not
  sync() { const { cam } = this.G, R = this.rig; cam.position.copy(this.eye.position).applyMatrix4(R.matrixWorld); cam.quaternion.copy(R.quaternion).multiply(this.eye.quaternion); cam.updateMatrixWorld(); }
  cut() { this.lost = true; } // the hero is in a new place
  place(dt) { // after the game put its own camera, `cam`. In a film scene that camera tells where to stand
    const { g } = this, { cam, hero, world } = this.G, P = this.at, m = g.mount, film = !!g.cine || g.parade.on || g.cliff.on || g.wear.on; this.black = Math.max(0, this.black - dt * 4);
    if (film) { if (g.wear.on) t1.copy(g.wear.who?.b.pos || g.pos).sub(cam.position); /* the one who gets the clothes is in the middle, and the board is on the right */ else cam.getWorldDirection(t1); const yaw = Math.atan2(t1.x, t1.z), far = P.distanceTo(cam.position), swing = Math.abs(wrap(yaw - this.filmYaw)); this.calm = (this.calm || 0) - dt; if (!this.staged || (g.wear.on && this.whom !== g.wear.who) || (this.calm < 0 && (far > 4 || swing > .7))) { this.staged = true; this.whom = g.wear.who; this.calm = 1.6; P.copy(cam.position); this.filmYaw = yaw; this.face(yaw); this.black = 1; } this.tunnel = 0; }
    else {
      if (this.staged || this.lost || m !== this.seen) { if (this.staged || this.lost || m) this.face(this.lost || m ? g.yaw : g.cyaw); this.staged = this.lost = false; this.seen = m; this.black = 1; this.y = null; if (m) this.sit(m, 1); }
      if (g.pillion && m) { this.turn = wrap(this.turn + wrap(m.yaw - (this.my ?? m.yaw))); this.my = m.yaw; } else this.my = undefined;
      if (m) { this.sit(m, damp(3, dt)); P.copy(this.seat).applyAxisAngle(UP, m.yaw).add(m.pos); P.y += SEATED; } else { P.copy(g.pos); P.y += g.swim ? .35 : EYES; }
      if ((g.swim || m) && Math.abs(P.y) < .28) P.y = g.pos.y < (m ? -.6 - this.seat.y : -.8) ? -.28 : .3; // never right in the surface of the water
      const c = world.roof(P.x, P.z); if (g.pos.y < c) P.y = Math.min(P.y, c - .35); this.y = this.y === null || Math.abs(this.y - P.y) > 3 ? P.y : this.y + (P.y - this.y) * damp(g.air || m ? 30 : 14, dt); P.y = this.y; hero.root.visible = false;
      const go = this.comfort ? clamp((g.speed + Math.abs(g.vy) * (g.air ? .5 : 0)) / 9) : 0; this.tunnel += (go - this.tunnel) * damp(5, dt);
      t1.copy(this.eye.position).sub(this.mid).setY(0); const d = t1.length(); if (d > .5) this.mid.addScaledVector(t1, (d - .5) / d); // the body comes along when the player really walks away from it
    }
    const R = this.rig; R.rotation.y = this.turn; R.position.copy(t1.copy(this.mid).applyAxisAngle(UP, this.turn)).multiplyScalar(-1).add(P); R.updateMatrixWorld(true); this.gaze(); if (!film) { if (!g.pillion) g.cyaw = this.look; if (!m && !g.swim && g.speed < .5) g.yaw += wrap(this.look - g.yaw) * damp(8, dt); }
    this.sync();
  }
  sit(m, k) { m.seat(t2, this.g.pillion); t2.sub(m.pos).applyAxisAngle(UP, -m.yaw); this.seat.lerp(t2, k); } // slowly, so that the steps of the animal do not shake the view
  get first() { return this.on && !this.staged; }

  // ---------- Boards ----------
  pop(p, s) { if (!this.on) return; const b = this.pops.reduce((a, c) => (c.t0 < a.t0 ? c : a)); b.t0 = this.g.time; b.p = p.clone(); b.draw(s, (x, w, h) => write(x, s, w / 2, h / 2, `72px ${FONT}`, SUN, 'center', w - 20)); }
  turned(m, p, size) { m.position.copy(p); m.quaternion.copy(this.G.cam.quaternion); m.scale.setScalar(size); }
  show(dt) { // after the game moved
    const { g } = this, live = g.mode === 'play', H = this.eye.position, ly = yawOf(this.eye.quaternion), cam = this.G.cam.position, off = wrap(ly - (this.hy ?? ly)); this.hy = Math.abs(off) > .45 || this.sliding ? (this.hy ?? ly) + off * damp(6, dt) : this.hy ?? ly; this.sliding = Math.abs(off) > (this.sliding ? .05 : .45);
    const put = (m, a, d, y) => { m.position.set(H.x + Math.sin(a) * d, H.y + y, H.z + Math.cos(a) * d); m.rotation.set(-Math.atan2(-y, d), a + Math.PI, 0, 'YXZ'); };
    // What to do, hearts, and what the trigger does
    const film = !!g.cine, talk = $('shout').classList.contains('go'), act = !$('act').hidden && $('act').lastElementChild.textContent, no = $('act').classList.contains('no'), boss = !$('boss').hidden, buck = !$('hold').hidden, count = $('count').hidden ? '' : $('count').textContent; set(this.info.m, { visible: live && (!film || !!act) });
    if (this.info.m.visible) { put(this.info.m, this.hy, 1.5, -.62); const lean = Math.round(parseFloat($('hm').style.left) || 50), k = [g.hearts, $('gt').textContent, $('gn').textContent, scaled('gb').toFixed(2), act, no, boss && [$('bn').textContent, $('bh').textContent, scaled('bb').toFixed(2)], buck && [lean, scaled('hc').toFixed(1)], (g.mount || g.swim) && scaled('en').toFixed(1), film, count, $('hey').hidden, !g.mount];
      this.info.draw(JSON.stringify(k), (x, w) => {
        if (act) { const s = no ? act : `Trigger: ${act}`; x.font = `40px ${FONT}`; const W = Math.min(w - 40, x.measureText(s).width + 64); box(x, (w - W) / 2, 6, W, 70, 35, no ? '#2a1a12d0' : SUN); x.fillStyle = no ? FOAM : '#40210a'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(s, w / 2, 42, w - 80); }
        if (film) return; if (boss || buck || count) { if (count) write(x, count, w / 2, 118, `76px ${FONT}`, SUN, 'center'); else if (buck) { box(x, 112, 100, 800, 36, 18, '#150b06'); box(x, 312, 104, 400, 28, 14, '#8fdc5a'); box(x, 112 + 8 * lean - 14, 90, 28, 56, 14, '#fff'); } else { write(x, $('bn').textContent, 112, 104, `34px ${FONT}`, FOAM); write(x, $('bh').textContent, 912, 104, `34px ${FONT}`, SUN, 'right'); bar(x, 112, 128, 800, 26, scaled('bb'), '#ff5d47'); } }
        box(x, 60, 166, 904, 208, 44, '#2a1a12d8'); write(x, $('gt').textContent, 100, 218, `48px ${FONT}`, FOAM, 'left', 680); write(x, $('gn').textContent, 924, 218, `800 34px ${TEXT}`, FOAM, 'right'); bar(x, 100, 254, 824, 28, scaled('gb'), SUN); for (let i = 0; i < $('hearts').children.length; i++) heart(x, 96 + i * 58, 300, 56, i < g.hearts ? '#ff5d47' : '#0000'); if (g.mount || g.swim) { write(x, 'Fast', 600, 330, `800 32px ${TEXT}`, FOAM); bar(x, 690, 316, 234, 28, scaled('en'), '#8fdc5a'); } else if (!$('hey').hidden) write(x, `B: ${$('hey').lastElementChild.textContent}`, 924, 330, `800 32px ${TEXT}`, FOAM, 'right', 460); }); }
    set(this.big.m, { visible: live && talk }); if (talk) { put(this.big.m, this.hy, 2.3, .3); const a = $('big').textContent, b = $('sub').textContent; this.big.draw(`${a}|${b}`, (x, w) => { const l = lines(x, a, `92px ${FONT}`, w - 40).slice(0, 2), n = lines(x, b, `800 42px ${TEXT}`, w - 80).slice(0, 2); l.forEach((s, i) => write(x, s, w / 2, 62 + i * 92, `92px ${FONT}`, FOAM, 'center')); n.forEach((s, i) => write(x, s, w / 2, 62 + l.length * 92 + i * 48 - 16, `800 42px ${TEXT}`, FOAM, 'center')); }); }
    // The arrow over the goal board points at the goal in the world
    const to = live && !film && !g.cliff.on && !g.parade.on ? this.G.lead() : null; set(this.arrow, { visible: !!to }); if (to) { put(this.arrow, this.hy, 1.35, -.34); t1.copy(this.arrow.position).applyMatrix4(this.rig.matrixWorld); t2.copy(to).sub(t1); if (t2.length() > 12) t2.y *= .5; this.arrow.quaternion.setFromUnitVectors(t3.set(0, 0, 1), t2.normalize()).premultiply(q1.copy(this.rig.quaternion).invert()); this.arrow.material.color.set(g.hunter || !$('arrow').classList.contains('danger') ? (g.hunter ? '#ff5d47' : SUN) : '#ff5d47'); }
    // The mouth to aim at, and the hearts over the head
    const f = g.feed, b = live ? f.b : null; set(this.ring, { visible: !!b }); set(this.spot, { visible: !!b && f.on }); if (b) { const r = f.size(b), c = f.good ? '#7dff5a' : f.high(b) ? '#9a9a9a' : '#fff'; this.turned(this.ring, b.maw(t1), r); this.ring.material.color.set(c); if (f.on) { this.turned(this.spot, f.spot(t1), r * .5); this.spot.material.color.set(c); } if (f.good && !this.good && f.on) this.buzz(.5, 60); } this.good = f.good;
    const l = $('trust').hidden || !live ? null : f.b || f.old; set(this.love.m, { visible: !!l }); if (l) { const n = Math.ceil(l.need / 2), full = l.friend ? l.need : l.fed; this.love.draw(`${n}:${full}`, (x, w) => { const s = Math.min(84, w / n); for (let i = 0; i < n; i++) heart(x, w / 2 + (i - n / 2) * s, 6, s * .95, '#ff5d47', clamp(full - i * 2, 0, 2) / 2); }); l.maw(t1); t1.y += .6 + l.rad * .8; this.turned(this.love.m, t1, clamp(t1.distanceTo(cam) * .22, .6, 4)); }
    for (const p of this.pops) { const a = (g.time - p.t0) / .9; p.m.visible = live && a >= 0 && a < 1; if (p.m.visible) { t1.copy(p.p); t1.y += a * .8; this.turned(p.m, t1, clamp(t1.distanceTo(cam) * .3, .5, 5) * Math.min(1, a * 6)); p.m.material.opacity = Math.min(1, (1 - a) * 3); } }
    this.list(dt, live, put); for (const h of this.hands) { h.m.visible = !!h.src && h.src.targetRayMode === 'tracked-pointer'; h.line.visible = !!h.src && (!live || (h.src === this.last && f.on)); if (live) h.line.scale.z = 3; }
    // The sheet over the view
    const u = this.lens.material.uniforms, o = this.G.mood(); u.uEdge.value = 3 - this.tunnel * 2.05; u.uBlack.value = clamp(this.black, 0, 1); if (o.flash > o.hurt) u.uTone.value.set(.62, 1, 1, Math.min(1, o.flash)); else u.uTone.value.set(.95, .12, .16, Math.min(1, o.hurt) * .8); if (o.hurt > .95 && !this.ached) this.buzz(.9, 200); this.ached = o.hurt > .95; this.lens.visible = this.tunnel > .03 || this.black > .01 || u.uTone.value.w > .02; renderer.toneMappingExposure = 1.12 * (1 - o.night);
  }

  // ---------- Menus: the open screen of the page, as a list ----------
  gather() {
    const s = [...document.querySelectorAll('.screen')].find((e) => !e.hidden), out = []; if (!s) return out; const SKIP = ['gfx-pause', 'flip-pause', 'mv2', 'vr2', 'fr-share'], extra = (text, go) => out.push({ kind: 'button', text, go });
    for (const e of s.querySelectorAll('h2,h3,p,button,b#fr-code')) { if (e.closest('[hidden]') || e.closest('form') || SKIP.includes(e.id)) continue; const text = (e.innerText || e.textContent || e.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim() || e.getAttribute('aria-label'); if (!text) continue; const button = e.tagName === 'BUTTON'; out.push({ kind: button ? 'button' : e.tagName === 'P' ? 'p' : e.tagName.toLowerCase(), text, el: e, off: e.disabled, main: e.classList.contains('go'), on: e.getAttribute('aria-pressed') === 'true', small: button && !!e.closest('#nm-list,#wr-who,#wr-hat,#wr-col'), go: button && !e.disabled ? () => e.click() : null }); }
    if (s.id === 'book') out.splice(1, 0, out.pop()); /* the way back comes first, because the list is long */
    if (s.id === 'paused') { extra('Dino book', () => { this.G.play(); this.G.book(); }); extra(`Dark edges when you move: ${this.comfort ? 'On' : 'Off'}`, () => { this.comfort = !this.comfort; try { localStorage.setItem('dino-vr-comfort', this.comfort ? '1' : '0'); } catch { /* storage can be blocked */ } }); extra('Leave VR', () => this.session?.end()); out.push({ kind: 'p', text: `Left stick: go where you look. Right stick: turn. Trigger: throw food, ride and zap. A: jump, or go fast. B: call a friend, or get off. X: hear the goal, or roar. Grip: run.` }); }
    return out; }
  list(dt, live, put) {
    const B = this.menu; if (live) { B.m.visible = false; this.items = this.over1 = null; this.menuOf = ''; return; } const W = B.c.width, HT = B.c.height, x = B.x;
    if (this.n % 8 === 0 || !this.items) { const id = this.g.mode + ([...document.querySelectorAll('.screen')].find((e) => !e.hidden)?.id || ''); if (id !== this.menuOf) { this.menuOf = id; this.roll = 0; this.menuYaw = yawOf(this.eye.quaternion); }
      let y = 36, col = 0; this.items = this.gather(); for (const i of this.items) { if (!i.small && col) { y += 96; col = 0; } i.l = 50; i.w = W - 100; if (i.small) { i.w = (W - 132) / 3; i.l = 50 + col * (i.w + 16); i.y = y; i.h = 82; if (++col === 3) { col = 0; y += 96; } continue; } const f = i.font = i.kind === 'h2' ? `76px ${FONT}` : i.kind === 'h3' ? `42px ${FONT}` : i.kind === 'b' ? `96px ${FONT}` : `800 32px ${TEXT}`; i.y = y; if (i.kind === 'button') { i.h = 82; y += 96; } else { i.ls = lines(x, i.text, f, i.w); i.lh = i.kind === 'h2' ? 84 : i.kind === 'h3' ? 50 : i.kind === 'b' ? 104 : 40; i.h = i.ls.length * i.lh; y += i.h + 14; } } this.tall = y + (col ? 96 : 0) + 20; }
    B.m.visible = this.items.length > 0; put(B.m, this.menuYaw + (this.g.mode === 'wear' ? -.62 : 0), 1.7, -.08); this.roll = clamp(this.roll + this.wheel * dt * 1100, 0, Math.max(0, this.tall - HT)); B.m.updateWorldMatrix(true, false);
    this.over1 = null; for (const h of [...this.hands].sort((a, b) => (a.src === this.last) - (b.src === this.last))) { if (!h.src) continue; h.c.updateWorldMatrix(true, false); ray.ray.origin.setFromMatrixPosition(h.c.matrixWorld); ray.ray.direction.set(0, 0, -1).transformDirection(h.c.matrixWorld); const q = ray.intersectObject(B.m)[0]; h.line.scale.z = q ? q.distance : 2.2; if (!q) continue; const X = q.uv.x * W, Y = (1 - q.uv.y) * HT + this.roll, i = this.items.find((k) => k.go && X >= k.l && X <= k.l + k.w && Y >= k.y && Y <= k.y + k.h); if (i) this.over1 = i; }
    const o = this.over1; B.draw(JSON.stringify([this.items.map((i) => [i.text, i.off, i.on]), Math.round(this.roll), o && this.items.indexOf(o)]), () => { box(x, 0, 0, W, HT, 60, '#2a1a12ee'); x.save(); x.beginPath(); x.roundRect(0, 0, W, HT, 60); x.clip(); x.translate(0, -Math.round(this.roll)); for (const i of this.items) { if (i.y + i.h < this.roll || i.y > this.roll + HT) continue; if (i.kind === 'button') { const hot = i === o; box(x, i.l, i.y, i.w, i.h, 41, hot ? '#fff' : i.main || i.on ? SUN : i.off ? '#ffffff14' : '#8a3b12'); x.font = `${i.small ? 32 : 40}px ${FONT}`; x.fillStyle = hot || i.main || i.on ? '#40210a' : i.off ? '#ffffff80' : FOAM; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(i.text, i.l + i.w / 2, i.y + i.h / 2 + 2, i.w - 30); } else i.ls.forEach((s, k) => { x.font = i.font; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = i.kind === 'h3' || i.kind === 'b' ? SUN : FOAM; x.fillText(s, W / 2, i.y + (k + .5) * i.lh); }); } x.restore(); if (this.tall > HT) { const s = HT / this.tall; box(x, W - 26, 60 + (HT - 120) * this.roll / this.tall, 10, (HT - 120) * s, 5, '#ffffff90'); } });
  }
  press() { const i = this.over1; if (!i) return; this.g.audio.tone(620, 880, .08, .12, 'sine'); this.items = null; i.go(); }

  // ---------- Every frame ----------
  tick(ms) { // keep up with the headset: fewer pixels first, then fewer plants
    const s = this.session, P = this.pace, want = 1000 / (s?.frameRate || 72); this.n++; P.hold -= ms; if (ms < 200 && this.n > 90) { P.t += ms; P.n++; } if (P.n >= 60) { const k = P.t / P.n / want; P.t = P.n = 0; P.good = k < 1.05 ? P.good + 1 : 0; if (k > 1.15) { P.hold = 45000; if (this.sharp > SHARP[0]) this.sharp = Math.max(SHARP[0], this.sharp - .1); else if (this.li > 0) this.G.level(LEVELS[--this.li]); } else if (P.good > 8 && P.hold < 0) { P.good = 0; if (this.sharp < SHARP[1]) this.sharp = Math.min(SHARP[1], this.sharp + .05); else if (this.li < LEVELS.length - 1) this.G.level(LEVELS[++this.li]); } }
    const x = renderer.xr, f = x.getFrame(), p = f?.getViewerPose(x.getReferenceSpace()); if (p) for (const v of p.views) v.requestViewportScale?.(this.sharp); }
  draw() {
    const { scene, caustics, sun } = this.G, x = renderer.xr, to = renderer.getRenderTarget(), eyes = x.getCamera().cameras; if (!eyes.length) return; const l = LEVELS[this.li]; if (this.n % l.shadowEvery === 0) refresh(sun); if (this.n % 9 === 1) this.far();
    if (this.n % 2 === 0) { x.enabled = false; caustics.render(renderer); x.enabled = true; renderer.setRenderTarget(to); } this.G.size(eyes[0].viewport.w, eyes[0].projectionMatrix.elements[5]); renderer.render(scene, this.eye); }
}

// The last step of the flat picture, for one colour. three.js calls it at the end of every shader when it draws straight to the headset.
if (!GPU) THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', `vec3 CustomToneMapping(vec3 c){c=max(c,0.)*toneMappingExposure;c=clamp(c*(2.51*c+.03)/(c*(2.43*c+.59)+.14),0.,1.);c=pow(c,vec3(1./2.2));c=clamp(mix(vec3(dot(c,vec3(.3,.59,.11))),c,1.14),0.,1.);c=mix(c,c*c*(3.-2.*c),.32);return pow(c,vec3(2.2));}`);
