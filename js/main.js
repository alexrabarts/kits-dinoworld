import * as THREE from 'three';
import { Net, LOOKS, tidy } from './net.js';
import { U, SUN, Caustics, makeSurface, updateMood, setMood, light, WATER } from './water.js';
import { Post } from './post.js';
import { World, REX, MEG, START } from './world.js';
import { Beast, SPECIES, KEYS } from './beasts.js';
import { Hero } from './hero.js';
import { Fishes } from './fish.js';
import { Temple, MotherShip, Tech, Lasers, Rocks } from './alien.js';
import { FX } from './fx.js';
import { Audio } from './audio.js';
import { V, clamp, lerp, damp, smooth } from './geo.js';

const $ = (id) => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion: reduce)').matches, canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(60, 1, .1, 900);
const sun = new THREE.DirectionalLight(0xffdfb0, 3.9), hemi = new THREE.HemisphereLight(0xa9cbe8, 0x6b5a3c, .95); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -36, right: 36, top: 36, bottom: -36, near: 1, far: 190 }); sun.shadow.bias = -.0005; sun.shadow.normalBias = .05; sun.shadow.radius = 3; scene.add(sun, sun.target, hemi);
const caustics = new Caustics(), sea = makeSurface(scene);
{ // Reflections come from a tiny copy of the sky.
  const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: U, vertexShader: 'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `${WATER}varying vec3 v;void main(){vec3 d=normalize(v);gl_FragColor=vec4(mix(skyCol(d),vec3(.13,.13,.06),smoothstep(.05,-.15,d.y)),1.);}` })));
  const p = new THREE.PMREMGenerator(renderer); scene.environment = p.fromScene(s, .02).texture; p.dispose(); }
const world = new World(scene), fx = new FX(scene), audio = new Audio(), hero = new Hero(scene), fish = new Fishes(scene, world), post = new Post(renderer), temple = new Temple(scene, world), ship = new MotherShip(scene), tech = new Tech(scene, world), lasers = new Lasers(scene);

const HEARTS = 5, LEVELS = [0, 30, 70, 120, 180, 260, 360, 480], ROCKS = 8, EGGS = world.eggList.length;
const START_POS = V(START.x, world.height(START.x, START.z), START.z);
const g = window.game = { world, fx, audio, hero, pos: START_POS.clone(), mid: V(), yaw: 0, cyaw: 0, pitch: 0, speed: 0, vy: 0, turn: 0, air: false, swim: false, mount: null, hunter: null, knock: V(), hearts: HEARTS, safe: 0, energy: 1, xp: 0, level: 1, eggs: 0, zapped: 0, rode: false, device: false, called: false, tech: 0, lasers: false, goal: 0, mode: 'title', cine: null, shk: 0, time: 0, feedT: 0, zapT: 0, target: null };
g.shake = (n) => { if (!calm) g.shk = Math.max(g.shk, n); };
const rocks = new Rocks(scene, g); g.rocks = rocks;
g.beasts = KEYS.flatMap((k) => Array.from({ length: SPECIES[k].n }, (_, i) => { const o = SPECIES[k], a = i * 2.3, r = i ? 9 : 0, x = o.home[0] + Math.cos(a) * r, z = o.home[1] + Math.sin(a) * r, h = world.height(x, z); return new Beast(scene, k, V(x, o.kind === 'land' ? h : o.kind === 'air' ? Math.max(h, 0) + 8 : Math.max(o.depth, h + 2), z), i); }));
const one = (k) => g.beasts.find((b) => b.key === k), rex = one('trex'), meg = one('megalodon'), friends = () => new Set(g.beasts.filter((b) => b.friend).map((b) => b.key));
const net = g.net = new Net(g, scene, { pack: () => pack(), merge: (d) => merge(d), welcome: (d) => welcome(d), joined: (n) => mates(n, true), left: (n) => mates(n, false), lost: () => lost(), bumped: () => getOff() });
const needLevel = (o) => o === SPECIES.megalodon ? 5 : o === SPECIES.trex ? 4 : o.hunt ? 3 : 1;

// ---------- HUD ----------
$('hearts').innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 21S2.500 14.700 2.500 8.300A5.300 5.300 0 0 1 12 5.200a5.300 5.300 0 0 1 9.500 3.100C21.500 14.700 12 21 12 21z"/></svg>'.repeat(HEARTS);
const icon = { egg: '<svg viewBox="0 0 48 32"><path fill="#ffe2ae" d="M24 1c7 0 11 11 11 17a11 11 0 0 1-22 0C13 12 17 1 24 1z"/><g fill="#a5642a"><circle cx="20" cy="12" r="2.500"/><circle cx="28" cy="16" r="3"/><circle cx="21" cy="22" r="2"/></g></svg>',
  dino: '<svg viewBox="0 0 48 32"><path fill="#8fdc5a" d="M2 13q10 7 17 1 4-4 9-3l4-8q2-2 6-2 8 0 9 5l-1 4-9 1q-1 6-6 10v9h-6v-7h-6v7h-6v-9Q6 23 2 13z"/><circle cx="39" cy="5" r="1.500" fill="#2a1a12"/></svg>',
  ship: '<svg viewBox="0 0 48 32"><path fill="#7dffd8" d="M14 15a10 11 0 0 1 20 0z"/><ellipse cx="24" cy="18" rx="22" ry="7" fill="#9aa7b5"/><g fill="#3fe0dc"><circle cx="10" cy="19" r="2"/><circle cx="24" cy="21.500" r="2"/><circle cx="38" cy="19" r="2"/></g></svg>',
  temple: '<svg viewBox="0 0 48 32"><path fill="#c9b48a" d="M18 3h12v6h6v7h6v7h5v7H1v-7h5v-7h6V9h6z"/><path fill="#3fe0dc" d="M20 30v-9a4 4 0 0 1 8 0v9z"/></svg>', tech: '<svg viewBox="0 0 48 32"><path fill="#3fe0dc" d="m24 4 7 12-7 12-7-12z"/><g fill="none" stroke="#c8d2dc" stroke-width="2.500"><ellipse cx="24" cy="16" rx="20" ry="6"/><ellipse cx="24" cy="16" rx="20" ry="6" transform="rotate(60 24 16)"/></g></svg>',
  rock: '<svg viewBox="0 0 48 32"><path fill="#ff8a2a" d="M46 1 24 9l5 3z"/><path fill="#8a6a58" d="M10 11 21 7l9 6 1 10-8 7-13-2-5-9z"/><circle cx="16" cy="17" r="3" fill="#5a4034"/><circle cx="23" cy="23" r="2" fill="#5a4034"/></svg>',
  shark: '<svg viewBox="0 0 48 32"><path fill="#9fc3d6" d="M1 18Q12 6 25 8l5-7 2 9q6 3 8 6l7-7-2 10 2 9-8-6q-8 6-20 5l-3 5-3-6Q6 24 1 18z"/><circle cx="10" cy="15" r="1.600" fill="#241208"/></svg>',
  star: '<svg viewBox="0 0 48 32"><path fill="#ffd23f" d="m24 1 4.500 10 11 1-8.500 7 3 11-10-6-10 6 3-11-8.500-7 11-1z"/></svg>' };
const near = (f) => { let b = null, d = 1e9; for (const x of g.beasts) if (f(x)) { const k = x.pos.distanceToSquared(g.pos); if (k < d) { d = k; b = x; } } return b?.pos; };
const nearEgg = () => { let b = null, d = 1e9; for (const e of world.eggList) if (!e.got) { const k = e.p.distanceToSquared(g.pos); if (k < d) { d = k; b = e.p; } } return b; };
const GOALS = [
  { ic: 'egg', text: 'Find 3 dinosaur eggs', say: 'Find three dinosaur eggs! Follow the arrow!', n: () => [g.eggs, 3], at: nearEgg },
  { ic: 'dino', text: 'Feed a dinosaur', say: 'Now be nice to a dinosaur! Feed it to make a friend!', n: () => [friends().size, 1], at: () => near((b) => !b.friend && !b.o.hunt && b.o.kind === 'land') },
  { ic: 'dino', text: 'Ride your dinosaur', say: 'Your friend will let you ride! Climb on!', n: () => [+g.rode, 1], at: () => near((b) => b.friend) },
  { ic: 'temple', text: 'Find the old temple', say: 'There is an old temple in the jungle. Something strange is inside! Go and find it!', n: () => [+g.device, 1], at: () => temple.p },
  { ic: 'ship', text: 'Call the mother ship', say: 'Use the alien device! Call the mother ship!', n: () => [+g.called, 1], at: () => null },
  { ic: 'tech', text: 'Find the alien technology', say: 'Follow the light beams! Alien technology is hidden in the jungle and under the sea!', n: () => [g.tech, tech.list.length], at: () => { let b = null, d = 1e9; for (const q of tech.list) if (!q.got) { const k = q.p.distanceTo(g.pos) + (q.sea ? 1e3 : 0); if (k < d) { d = k; b = q.p; } } return b; } },
  { ic: 'rock', text: 'Ride and zap space rocks', say: 'Space rocks are falling! Ride a dinosaur and zap them with your lasers!', n: () => [g.zapped, ROCKS], at: () => g.mount ? rocks.list.find((r) => r.on)?.p : near((b) => b.friend) },
  { ic: 'dino', text: 'Make friends with T. rex', say: 'Now find the T. rex! Dodge when it charges. Feed it when it is dizzy!', n: () => [rex.friend ? rex.need : rex.fed, rex.need], at: () => rex.pos },
  { ic: 'shark', text: 'Find the megalodon', say: 'One more friend! The giant megalodon is deep in the sea. Dodge it, then feed it!', n: () => [meg.friend ? meg.need : meg.fed, meg.need], at: () => meg.pos },
  { ic: 'star', text: 'Fill your dino book', say: '', n: () => [friends().size, KEYS.length], at: () => near((b) => !friends().has(b.key)) || nearEgg() }];
function hud() {
  [...$('hearts').children].forEach((h, i) => h.classList.toggle('off', i >= g.hearts)); const s = GOALS[g.goal], [a, b] = s.n();
  if ($('goal').dataset.s !== String(g.goal)) { $('goal').dataset.s = g.goal; $('gi').innerHTML = icon[s.ic]; $('gt').textContent = s.text; }
  $('gb').style.transform = `scaleX(${clamp(a / b)})`; $('gn').textContent = b > 1 ? `${Math.min(a, b)} of ${b}` : ''; $('eggs').textContent = `${g.eggs} of ${EGGS}`;
  const l0 = LEVELS[g.level - 1], l1 = LEVELS[g.level]; $('ln').textContent = `Level ${g.level}`; $('lb').style.transform = `scaleX(${l1 ? clamp((g.xp - l0) / (l1 - l0)) : 1})`;
  const h = g.hunter; $('boss').hidden = !h || !!g.cine; if (h) { const ok = g.level >= needLevel(h.o); $('bn').textContent = h.o.name; $('bb').style.transform = `scaleX(${h.fed / h.need})`; $('boss').classList.toggle('open', !!h.dizzy); $('bh').textContent = h.dizzy ? (ok ? 'Feed it now!' : 'Run away!') : 'Dodge!'; }
  const m = g.mount; $('off').hidden = !m; $('zap').hidden = !(m && g.lasers); $('dash').textContent = m || g.swim ? 'Fast' : 'Jump'; $('energy').hidden = !(m || g.swim); $('rise').hidden = $('dive').hidden = !(g.swim || (m && m.o.kind !== 'land'));
  const t = g.target; $('act').hidden = !t; if (t) { $('act').lastElementChild.textContent = t.label; $('act').classList.toggle('no', !t.go); }
}
let bigT; function shout(t, sub = '', ms = 2400) { $('big').textContent = t; $('sub').textContent = sub; $('shout').classList.remove('go'); void $('shout').offsetWidth; $('shout').classList.add('go'); clearTimeout(bigT); bigT = setTimeout(() => $('shout').classList.remove('go'), ms); }
function pop(p, t) { const q = p.clone().project(cam); if (q.z > 1) return; const e = document.createElement('b'); e.className = 'pop'; e.textContent = t; e.style.left = `${clamp(q.x * .5 + .5, .1, .9) * 100}%`; e.style.top = `${clamp(-q.y * .5 + .5, .2, .8) * 100}%`; $('hud').append(e); setTimeout(() => e.remove(), 900); }

// ---------- Input ----------
const keys = {}, inp = { mode: 'keys', mx: 0, my: 0, x: 0, y: 0 };
const KEY = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', Space: 'b', ShiftLeft: 'b', ShiftRight: 'b', KeyF: 'z', KeyX: 'z' };
addEventListener('keydown', (e) => { if (e.target instanceof HTMLInputElement) return; const k = KEY[e.code], live = g.mode === 'play'; if (k && live) { keys[k] = 1; if ('lrud'.includes(k)) inp.mode = 'keys'; e.preventDefault(); } if (e.repeat) return;
  if (live && (e.code === 'KeyE' || e.code === 'Enter')) act(); if (live && e.code === 'KeyQ') getOff(); if (e.code === 'KeyB' && (live || g.mode === 'book')) book(); if ((e.code === 'KeyP' || e.code === 'Escape') && g.mode !== 'title' && g.mode !== 'win') g.mode === 'book' ? play() : pause(); if (e.code === 'KeyM') sound(); if (e.code === 'KeyI') flip(!inp.flip); });
addEventListener('keyup', (e) => { const k = KEY[e.code]; if (k) keys[k] = 0; }); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; inp.click = inp.dash = inp.zap = inp.rise = inp.dive = false; fingers.clear(); if (stick) letGo(); });
// Touch: the left side is the stick. On the right side, drag looks round, two fingers zoom and a tap does the action.
let stick = null, drag = 0, pinch = 0; const fingers = new Map(), touchy = () => document.body.classList.add('touch'); if (matchMedia('(pointer:coarse)').matches) touchy();
const zoom = (k) => { g.zoom = clamp((g.zoom || 1) * k, .65, 1.8); }, spread = () => { const [p, q] = [...fingers.values()]; return Math.hypot(p.x - q.x, p.y - q.y); };
function knob(x, y) { $('stick').firstElementChild.style.transform = `translate(${x}px,${y}px)`; }
function letGo() { stick = null; inp.x = inp.y = 0; $('stick').removeAttribute('style'); $('stick').classList.remove('on'); knob(0, 0); }
canvas.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse') { inp.click = true; drag = 1; return; } touchy(); e.preventDefault(); canvas.setPointerCapture?.(e.pointerId); inp.mode = 'touch';
  if (!stick && e.clientX < innerWidth * .5) { stick = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, far: 0 }; inp.x = inp.y = 0; const s = $('stick'); s.style.left = e.clientX + 'px'; s.style.top = e.clientY + 'px'; s.classList.add('on'); }
  else { fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, t: e.timeStamp, far: 0 }); if (fingers.size === 2) pinch = spread(); } });
addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse') { if (Math.abs(e.movementX) + Math.abs(e.movementY) > 2) inp.mode = 'mouse'; inp.mx = e.clientX / innerWidth * 2 - 1; inp.my = 1 - e.clientY / innerHeight * 2; if (drag && !g.mount && !g.swim) g.cyaw -= e.movementX * .006; return; }
  if (stick && e.pointerId === stick.id) { const px = e.clientX - stick.x, py = e.clientY - stick.y, L = Math.hypot(px, py), k = 1 / Math.max(64, L); stick.far = Math.max(stick.far, L); inp.x = px * k; inp.y = -py * k; if (Math.abs(inp.x) < .12) inp.x = 0; if (Math.abs(inp.y) < .12) inp.y = 0; knob(px * k * 46, py * k * 46); return; }
  const f = fingers.get(e.pointerId); if (!f) return; const dx = e.clientX - f.x, dy = e.clientY - f.y; f.x = e.clientX; f.y = e.clientY; f.far += Math.hypot(dx, dy); if (g.mode !== 'play' || g.cine) return;
  if (fingers.size === 2) { const n = spread(); if (pinch > 0) zoom(pinch / Math.max(n, 1)); pinch = n; return; }
  if (g.mount || g.swim) { g.yaw -= dx * .005; if (g.swim || g.mount.o.kind !== 'land') g.pitch = clamp(g.pitch - dy * .004 * (inp.flip ? -1 : 1), -1, 1); } else g.cyaw -= dx * .006; });
const tap = (f, e) => { if (e.type === 'pointerup' && f.far < 14 && e.timeStamp - f.t < 280) { if (g.target?.go) act(); else inp.tap = true; } };
const up = (e) => { if (e.pointerType === 'mouse') { inp.click = false; drag = 0; return; } if (stick && e.pointerId === stick.id) { tap(stick, e); letGo(); } const f = fingers.get(e.pointerId); if (f) { fingers.delete(e.pointerId); pinch = 0; if (!fingers.size) tap(f, e); } };
addEventListener('pointerup', up); addEventListener('pointercancel', up); document.addEventListener('pointerleave', () => { inp.mx = inp.my = 0; });
addEventListener('wheel', (e) => { if (g.mode === 'play') zoom(Math.exp(e.deltaY * .001)); }, { passive: true }); for (const n of ['gesturestart', 'dblclick']) document.addEventListener(n, (e) => e.preventDefault());
for (const k of ['dash', 'zap', 'rise', 'dive']) { const b = $(k); b.addEventListener('pointerdown', (e) => { e.preventDefault(); inp[k] = true; b.classList.add('held'); b.setPointerCapture(e.pointerId); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, () => { inp[k] = false; b.classList.remove('held'); }); }
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
const dz = (v) => Math.sign(v) * Math.max(0, Math.abs(v) - .1) / .9; let padWas = {};
function read(walk) { // walk: up means forward, and the mouse does not steer
  if (g.bot) return g.bot(walk);
  let x = 0, y = 0, aim = inp.mode === 'mouse' && !walk, b = !!(keys.b || inp.dash), z = !!(keys.z || inp.zap || (inp.click && g.mount) || inp.tap); inp.tap = false; const pad = [...(navigator.getGamepads?.() || [])].find(Boolean);
  if (aim) { x = dz(clamp(inp.mx * 1.5, -1, 1)); y = dz(clamp(inp.my * 1.35, -1, 1)); } else if (inp.mode === 'touch') { x = inp.x; y = inp.y; } else { x = (keys.r || 0) - (keys.l || 0); y = (keys.u || 0) - (keys.d || 0); }
  if (pad) { const px = dz(pad.axes[0] || 0), py = dz(pad.axes[1] || 0), q = (i) => !!pad.buttons[i]?.pressed; if (px || py) { x = px; y = -py; aim = false; inp.mode = 'keys'; } b ||= q(0) || q(7); z ||= q(2) || q(5); if (q(3) && !padWas.a) act(); if (q(1) && !padWas.o) getOff(); padWas = { a: q(3), o: q(1) }; }
  if (inp.flip && !walk) y = -y; if (!walk && (inp.rise || inp.dive)) { y = inp.rise ? 1 : -1; aim = false; } // the Up and Down buttons always mean what they say
  return { x, y, b, z, aim };
}

// ---------- Rules ----------
const LEVEL_UP = { 2: 'Now you can ride your friends', 3: 'Now the hunters can be friends', 4: 'Now you can feed the T. rex', 5: 'Now you can feed the megalodon' };
function gain(n) { g.xp += n; while (LEVELS[g.level] !== undefined && g.xp >= LEVELS[g.level]) { g.level++; g.hearts = HEARTS; audio.grow(); const t = LEVEL_UP[g.level] || 'You run even faster'; later(() => { shout(`Level ${g.level}!`, t); audio.say(`Level ${g.level}! ${t}!`); }); fx.burst(g.mid, 40, { kind: 1, col: [.5, 1, .3], size: .8, spd: 7 }); } }
const queue = []; let qT = 0; const later = (f) => queue.push(f); // Messages wait their turn, so spoken lines do not cut each other off.
function seaTip() { // The last pieces are under water, and nothing else says that the hero can swim.
  if (g.tip || g.goal !== 5 || g.cine || !tech.list.every((q) => q.got || q.sea)) return; g.tip = true; const how = document.body.classList.contains('touch') ? 'Hold the down button to dive' : 'Hold the down key to dive'; later(() => { shout('Now swim!', `Walk into the sea. ${how} to the light beam`, 6500); audio.say(`The rest is under the sea! Walk into the water and swim. ${how} to the light beam!`); });
}
function talk(dt) { qT -= dt; if (qT < 0 && queue.length && !g.cine) { queue.shift()(); qT = 3.2; } }
function goals() { const [a, b] = GOALS[g.goal].n(); if (a < b || g.goal === GOALS.length - 1) return; g.goal++; gain(10); const s = GOALS[g.goal]; if (g.goal < GOALS.length - 1) later(() => { shout(s.text); audio.say(s.say); }); save(); }
function getEgg(e) { e.got = true; e.e.visible = e.b.visible = false; g.eggs++; g.hearts = Math.min(HEARTS, g.hearts + 1); audio.shell(); pop(e.p, 'Egg!'); fx.burst(e.p.clone().add(V(0, .5, 0)), 40, { kind: 1, col: [1, .75, .3], size: .7, spd: 6 }); gain(10); if (g.eggs === EGGS) { hero.u.uGold.value = 1; later(() => { shout('Every egg!', 'You found them all'); audio.say('Wow! You found every single egg!'); }); } save(); }
function befriend(b) {
  b.friend = true; b.set('roam'); b.happy = 2.4; hero.wave = 2; if (g.hunter === b) g.hunter = null; const o = b.o, first = g.beasts.filter((x) => x.key === b.key && x.friend).length === 1; audio.shell(); audio.roar(o.roar); fx.ring(b.pos, o.len * .7, [1.5, 1.1, .3], 1); if (g.lasers) b.arm();
  if (b === meg) { finale(); gain(60); } else { gain(first ? (o.boss ? 50 : o.hunt ? 25 : 15) : 5); if (first) { shout(`${o.name} is your friend!`, o.fact, 5200); audio.say(`${o.name} is your friend! ${o.fact}`); qT = 5.5; } else shout(`Another ${o.name} friend!`); } save();
}
function finale() { meg.gold = true; setMood('party'); audio.mood = 'party'; audio.win(); g.party = 40; cine(meg, 6.5, 24); shout('Gold star!', 'Megalodon is your friend', 6000); audio.say(`You did it! Megalodon is your friend! ${meg.o.fact}`); setTimeout(() => { if (g.mode !== 'play') return; $('wt').textContent = `You made friends with ${friends().size} of ${KEYS.length} kinds of animal and found ${g.eggs} of ${EGGS} eggs. Now ride the golden megalodon!`; g.mode = 'win'; screen('win'); $('keep').focus(); }, 7500); }
function feed(b) { if (g.feedT > 0) return; g.feedT = .75; b.fed++; hero.wave = .6; audio.chomp(b.fed); g.snack = { t: 0, from: g.mid.clone().add(V(0, .4, 0)), b }; fx.burst(b.head, 14, { kind: 1, col: [1, .35, .5], size: .6, spd: 4 }); g.hearts = Math.min(HEARTS, g.hearts + 1); if (b.fed >= b.need) befriend(b); else { net.push(); pop(b.head, 'Yum!'); if (!b.dizzy) b.happy = 1; } }
function ride(b) { if (g.level < 2 || net.taken(b)) return; net.claim(b, true); g.mount = b; b.ridden = true; b.set('roam'); b.happy = 0; g.swim = false; g.air = false; g.pitch = 0; g.yaw = b.yaw; g.speed = b.speed; b.roll = 0; hero.root.visible = true; audio.call(); if (g.lasers) b.arm(); if (!g.rode) g.rode = true; g.knock.set(0, 0, 0); save(); }
function getOff() { const b = g.mount; if (!b || g.cine) return; g.mount = null; b.ridden = false; b.to.copy(b.pos); b.homeP.copy(b.pos); if (b.o.kind === 'air') b.homeP.y = 0; b.pitch = 0; const side = b.rad + 1; b.seat(v1); g.pos.set(b.pos.x - Math.cos(b.yaw) * side, b.o.kind === 'air' ? b.pos.y : v1.y, b.pos.z + Math.sin(b.yaw) * side); if (b.o.kind === 'land') g.pos.y = Math.max(world.height(g.pos.x, g.pos.z), b.pos.y); g.swim = b.o.kind === 'sea'; g.air = !g.swim; g.vy = 0; g.speed = 0; g.pitch = 0; }
function act() { if (g.cine) return; const t = g.target; if (t?.go) t.go(); }
function aimAct() { // What the action button does right now
  g.target = null; let best = null, d = 5; for (const b of g.beasts) { if (b === g.mount || b.pos.distanceToSquared(g.pos) > 1600 || net.taken(b)) continue; const land = b.o.kind === 'land', k = b.dist(g.mount ? g.pos : g.mid) - (land ? 0 : 1); if (k < d && !(b.friend && g.mount)) { d = k; best = b; } }
  if (g.device && !g.called && !g.mount) { g.target = { label: 'Call the mother ship', go: callShip }; return; } if (!best) { if (g.device && !g.called) g.target = { label: 'Call the mother ship', go: callShip }; return; } const b = best, o = b.o, L = needLevel(o), n = o.name;
  if (b.friend) g.target = g.level < 2 ? { label: 'Get to level 2 to ride' } : { label: `Ride the ${n}`, go: () => ride(b), b };
  else if (o.hunt && !b.dizzy) return; else g.target = g.level < L ? { label: `Get to level ${L} to feed the ${n}` } : { label: `Feed the ${n}`, go: () => feed(b), b };
}
function findDevice() { g.device = true; audio.charge(); gain(30); fx.ring(temple.p, 14, [.2, 1.5, 1.4], 1.2); fx.burst(temple.p, 50, { kind: 1, col: [.2, 1, .9], size: .9, spd: 9 }); cine({ pos: temple.p }, 4.5, 13); shout('An alien device!', 'It can call the mother ship', 4500); audio.say('Wow! An ancient alien device! It can call the mother ship!'); save(); }
function callShip() { g.called = true; hero.wave = 3; audio.call(); audio.charge(); audio.roar(.3); g.shake(.5); fx.ring(g.mid, 20, [.2, 1.5, 1.4], 1.5); cine(ship, 7, 0); g.cine.low = true; shout('The mother ship!', 'Its beams show the hidden technology', 6500); audio.say('The mother ship is here! Its light beams show where the alien technology is hidden!'); save(); }
function getTech(q) { q.got = true; g.tech++; audio.shell(); gain(10); fx.burst(q.p, 50, { kind: 1, col: [.2, 1, .9], size: 1, spd: 9 }); fx.ring(q.p, 8, [.2, 1.5, 1.4], .8, false); pop(q.p, `${g.tech} of ${tech.list.length}!`); if (g.tech === tech.list.length) discover(); else save(); }
function discover() { g.lasers = true; audio.charge(); audio.grow(); gain(30); g.beasts.forEach((b) => { if (b.friend) b.arm(); }); fx.ring(g.mid, 16, [.2, 1.5, 1.4], 1.4); qT = 5; shout('Dino lasers!', 'Your friends now have lasers. Climb on and zap!', 5000); audio.say('You found all the alien technology! Now all your friends have lasers! Climb on and zap!'); save(); }
function fire() {
  const m = g.mount; g.zapT = .3; m.arm(); (m.bod || m.root).updateWorldMatrix(true, false); v3.set(Math.sin(g.yaw) * Math.cos(g.pitch), Math.sin(g.pitch), Math.cos(g.yaw) * Math.cos(g.pitch)); let hit = null, best = .62;
  for (const r of rocks.list) if (r.on) { v2.copy(r.p).sub(g.pos); const L = v2.length(), a = v2.divideScalar(L).angleTo(v3); if (L < 120 && a < 1.15 && a * .54 < best) { best = a * .54; hit = r; } }
  if (!hit) for (const b of g.beasts) if (b.o.hunt && !b.friend && b !== m && !b.dizzy) { v2.copy(b.pos).sub(g.pos); const L = v2.length(), a = v2.divideScalar(L).angleTo(v3); if (L < 38 && a < best) { best = a; hit = b; } }
  const end = hit ? (hit.o ? hit.head : hit.p).clone() : g.pos.clone().addScaledVector(v3, 70); for (const q of m.muzzle) { v1.copy(q); (m.bod || m.root).localToWorld(v1); lasers.shoot(v1.clone(), end, .1 + m.rad * .05); fx.add(v1, V(), 1.6 + m.rad, .15, 1, [.2, 1, 1]); } audio.zap();
  if (hit?.o) { fx.burst(end, 20, { kind: 1, col: [.3, 1, 1], size: .8, spd: 9 }); net.claim(hit); hit.set('tired'); g.hunter = hit; pop(end, 'Dizzy!'); } else if (hit) { rocks.boom(hit, true); g.zapped++; pop(end, 'Zap!'); gain(3); if (g.zapped % 4 === 0) save(); }
}
g.onHunt = (b) => { g.hunter = b; if (!b.met) { b.met = true; const t = b.o.boss ? 'Dodge when it charges!' : 'Dodge, then feed it!'; shout(`${b.o.name}!`, t); audio.say(`Look out! ${b.o.name}! ${t}`); } };
g.hurt = (from) => {
  if (g.safe > 0 || g.mode !== 'play' || g.cine) return; g.hearts--; g.safe = 2.2; audio.hurt(); post.fx.uHurt.value = 1; hero.u.uHit.value = 1; g.shake(.9); if (!g.mount) { g.knock.copy(g.pos).sub(from).setY(0).normalize().multiplyScalar(16); if (!g.swim) { g.vy = 5; g.air = true; } }
  if (g.hearts <= 0) { getOff(); g.hearts = HEARTS; g.safe = 5; g.pos.copy(START_POS); g.swim = g.air = false; g.vy = g.pitch = 0; g.yaw = g.cyaw = Math.PI; g.knock.set(0, 0, 0); if (g.hunter) { g.hunter.sleep = 6; g.hunter.set('roam'); g.hunter = null; } snap(); shout('Ouch! Try again', 'You keep your eggs and your friends', 2800); audio.say('Ouch! Try again!'); }
};
function cine(b, len, R) { g.cine = { b, len, R, t: 0 }; }
function call(b) { // A friend from the book comes to the hero, in the right place for that animal.
  play(); if (!b) return; if (g.mount) getOff(); net.claim(b); const k = b.o.kind; for (let i = 0; i < 60; i++) { const a = g.yaw + (i % 2 ? 1 : -1) * i * .2, r = 6 + b.rad + i * (k === 'sea' ? 2 : .4), x = g.pos.x + Math.sin(a) * r, z = clamp(g.pos.z + Math.cos(a) * r + (k === 'sea' && !g.swim ? i * 1.6 : 0), -118, 160), h = world.height(x, z); if (Math.abs(x) < 118 && (k === 'land' ? h > 1 : k === 'sea' ? h < -b.rad * 2 - 2.5 : 1)) { b.pos.set(x, k === 'land' ? h : k === 'sea' ? Math.max(-3 - b.rad, h + b.rad) : Math.max(h, 0) + 5, z); b.homeP.copy(b.pos); b.to.copy(b.pos); b.t = 0; b.rest = 25; b.yaw = Math.atan2(g.pos.x - x, g.pos.z - z); b.happy = 1.5; break; } }
  audio.roar(b.o.roar); shout(`Here comes ${b.o.name}!`, k === 'sea' && !g.swim ? 'Look in the sea' : '');
}

// ---------- Save ----------
const SAVE = 'kits-dinoworld';
function pack() { return { xp: g.xp, zapped: g.zapped, rode: g.rode, device: g.device, called: g.called, tech: tech.list.map((q) => +q.got), lasers: g.lasers, goal: g.goal, eggs: world.eggList.map((e) => +e.got), friends: g.beasts.map((b) => +b.friend), fed: g.beasts.map((b) => b.fed), kinds: KEYS.join() }; }
function save() { net.push(); if (net.guest) return; try { // a guest keeps their own saved game
    localStorage.setItem(SAVE, JSON.stringify(pack())); } catch { /* storage can be blocked */ } }
function load(d) { if (!d || !(d.xp > 0) || d.kinds !== KEYS.join() || d.friends?.length !== g.beasts.length || d.eggs?.length !== EGGS || d.tech?.length !== tech.list.length) return; g.tech = 0; d.tech.forEach((v, i) => { tech.list[i].got = !!v; g.tech += v; }); Object.assign(g, { xp: d.xp, zapped: d.zapped, rode: d.rode, device: d.device, called: d.called, lasers: d.lasers, goal: Math.min(d.goal, GOALS.length - 1), eggs: 0, level: LEVELS.filter((l) => d.xp >= l).length });
  d.eggs.forEach((v, i) => { const e = world.eggList[i]; e.got = !!v; e.e.visible = e.b.visible = !v; g.eggs += v; }); d.friends.forEach((v, i) => { const b = g.beasts[i]; b.friend = !!v; if (v && g.lasers) b.arm(); }); if (meg.friend) meg.gold = true; if (g.eggs === EGGS) hero.u.uGold.value = 1; }

// ---------- Screens ----------
function screen(n) { for (const s of ['title', 'paused', 'win', 'book', 'friends']) $(s).hidden = s !== n; $('hud').hidden = n === 'title' || n === 'book' || n === 'friends'; document.body.classList.toggle('playing', !n); }
function play() { audio.start(); if (g.mode === 'title') { rex.ridden = false; g.mount = null; rex.pos.set(REX.x, world.height(REX.x, REX.z), REX.z); rex.homeP.copy(rex.pos); rex.to.copy(rex.pos); g.pos.copy(START_POS); g.pos.x += net.id * 1.5; g.pos.y = world.height(g.pos.x, g.pos.z); g.yaw = g.cyaw = Math.PI; g.speed = 0; g.safe = 3; snap(); const s = GOALS[g.goal]; shout(s.text, '', 2800); audio.say(s.say); qT = 3; } g.mode = 'play'; screen(null); document.activeElement?.blur(); }
function pause() { if (g.mode === 'play') { g.mode = 'pause'; screen('paused'); $('resume').focus(); } else play(); }
function reset() { g.tip = false; if (!net.guest) try { localStorage.removeItem(SAVE); } catch { /* storage can be blocked */ } if (g.mount) g.mount.ridden = false; for (const e of world.eggList) { e.got = false; e.e.visible = e.b.visible = true; } for (const b of g.beasts) { Object.assign(b, { friend: false, fed: 0, met: false, gold: false, ridden: false, happy: 0, sleep: 0 }); b.set('roam'); b.dizzy = 0; const h = b.o.home; b.homeP.set(h[0], b.homeP.y, h[1]); if (b.sh) b.sh.u.uGold.value = 0; if (b.guns) { b.guns.removeFromParent(); b.guns = null; } b.to.copy(b.homeP); } hero.u.uGold.value = 0; for (const q of tech.list) q.got = false; rocks.clear(); queue.length = 0;
  Object.assign(g, { xp: 0, level: 1, eggs: 0, zapped: 0, rode: false, device: false, called: false, tech: 0, lasers: false, goal: 0, hearts: HEARTS, mount: null, hunter: null, swim: false, air: false, pitch: 0, cine: null, party: 0, mode: 'title' }); if (!net.guest) net.restart(); play(); }
function sound() { const on = audio.toggle(); $('snd').setAttribute('aria-pressed', !on); $('snd').title = on ? 'Turn sound off' : 'Turn sound on'; }
function flip(on) { inp.flip = on; for (const b of document.querySelectorAll('.flip')) { b.setAttribute('aria-checked', on); b.lastElementChild.textContent = on ? 'On' : 'Off'; } try { localStorage.setItem('dino-invert', on ? '1' : '0'); } catch { /* storage can be blocked */ } }
let cards = null, invited = false;
function portraits() { // Draw each animal once, off screen, for its card in the book.
  const W = 400, H = 250, rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.FloatType, samples: 4 }), s = new THREE.Scene(), c = new THREE.PerspectiveCamera(28, W / H, .1, 200), l = new THREE.DirectionalLight(0xfff0d8, 2.3), buf = new Float32Array(W * H * 4), keep = [renderer.shadowMap.enabled, U.uTint.value.clone()]; l.position.set(4, 7, 6); s.add(l, new THREE.HemisphereLight(0xd8e8ff, 0x8a7a5a, .8)); s.environment = scene.environment; s.environmentIntensity = .4; U.uTint.value.setRGB(1, 1, 1); renderer.setClearColor(0, 0); cards = {};
  for (const k of KEYS) { const b = new Beast(s, k, V(0, 50, 0)), box = new THREE.Box3(), o = b.o; b.yaw = 1.05; b.pose(.3, g, .5, 0); b.root.updateMatrixWorld(true); box.setFromObject(b.root); const m = box.getCenter(V()), z = box.getSize(V()), D = Math.max(z.x / 2 / Math.tan(.244 * 1.6), z.y / 2 / Math.tan(.244)) * 1.12 + z.z * .4; if (b.stars) b.stars.visible = false; c.position.set(m.x, m.y + D * .08, m.z + D); c.lookAt(m); c.updateMatrixWorld(); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(s, c); renderer.readRenderTargetPixels(rt, 0, 0, W, H, buf); b.remove();
    const e = document.createElement('canvas'); e.width = W; e.height = H; const x = e.getContext('2d'), im = x.createImageData(W, H); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const q = ((H - 1 - j) * W + i) * 4, r = (j * W + i) * 4; for (let n = 0; n < 3; n++) { const v = Math.max(0, buf[q + n]); im.data[r + n] = 255 * Math.pow(v * (2.51 * v + .03) / (v * (2.43 * v + .59) + .14), 1 / 2.2); } im.data[r + 3] = buf[q + 3] * 255; } x.putImageData(im, 0, 0); e.setAttribute('aria-hidden', 'true'); cards[k] = e; }
  renderer.setRenderTarget(null); renderer.setClearColor(0, 1); U.uTint.value.copy(keep[1]); rt.dispose();
}
function book() { if (g.mode === 'book') { play(); return; } if (g.mode !== 'play' || g.cine) return; g.mode = 'book'; if (!cards) portraits(); const f = friends(); $('bs').textContent = `You have ${f.size} of ${KEYS.length} friends.`; const box = $('cards'); box.replaceChildren(); box.scrollTop = 0;
  for (const k of [...KEYS].sort((a, b) => f.has(b) - f.has(a))) { const o = SPECIES[k], ok = f.has(k), d = document.createElement('article'), t = document.createElement('div'), h = document.createElement('h3'), p = document.createElement('p'); d.className = ok ? 'card' : 'card new'; h.textContent = o.name; p.textContent = ok ? o.fact : `Lives ${{ land: 'on land', sea: 'in the sea', air: 'in the sky' }[o.kind]}. ${needLevel(o) > 1 ? `Reach level ${needLevel(o)} to feed it.` : 'Feed it to make a friend.'}`; t.append(h, p); if (ok) { const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Call'; b.setAttribute('aria-label', `Call the ${o.name}`); b.onclick = () => call(g.beasts.find((q) => q.key === k && q.friend && !net.taken(q))); t.append(b); } const v = document.createElement('figure'); v.append(cards[k]); d.append(v, t); box.append(d); } screen('book'); $('shut').focus({ preventScroll: true }); }
let flipped = false; try { flipped = localStorage.getItem('dino-invert') === '1'; } catch { /* storage can be blocked */ } flip(flipped); for (const b of document.querySelectorAll('.flip')) b.onclick = () => flip(!inp.flip);

// ---------- Play together ----------
function mates(n, came) { status(); if (g.mode === 'title') return; const t = came ? 'A friend is here!' : 'A friend left'; later(() => { shout(t, came ? 'Look for the arrow over their head' : '', 3000); audio.say(t); }); }
function merge(d) { // Add what a friend found. Progress only ever grows, so the order does not matter.
  const list = (a, n) => Array.isArray(a) && a.length === n; if (!d || d.kinds !== KEYS.join() || !list(d.friends, g.beasts.length) || !list(d.fed, g.beasts.length) || !list(d.eggs, EGGS) || !list(d.tech, tech.list.length)) return;
  d.eggs.forEach((v, i) => { const e = world.eggList[i]; if (v && !e.got) getEgg(e); }); d.fed.forEach((v, i) => { const b = g.beasts[i]; if (Number.isInteger(v)) b.fed = Math.max(b.fed, Math.min(v, b.need)); }); d.friends.forEach((v, i) => { const b = g.beasts[i]; if (v && !b.friend) { b.fed = b.need; befriend(b); } });
  if (d.rode) g.rode = true; if (d.device && !g.device) findDevice(); if (d.called && !g.called) callShip(); d.tech.forEach((v, i) => { const q = tech.list[i]; if (v && !q.got && g.called) getTech(q); });
  if (Number.isInteger(d.zapped)) g.zapped = Math.max(g.zapped, Math.min(d.zapped, 1e4)); if (Number.isFinite(d.xp) && d.xp > g.xp) { g.xp = Math.min(d.xp, 1e5); gain(0); }
}
function welcome(d) { hero.dress(LOOKS[net.id]); reset(); if (d && Number.isFinite(d.xp) && Number.isInteger(d.goal) && d.goal >= 0) { load(d); g.xp = Math.min(g.xp, 1e5); g.zapped = Number.isInteger(g.zapped) ? g.zapped : 0; } net.merging = true; merge(d); g.hearts = HEARTS; const s = GOALS[g.goal]; $('restart').hidden = $('again').hidden = true; shout('Playing together!', s.text, 3500); audio.say('You are playing together!'); }
function lost() { g.mode = 'pause'; screen('friends'); $('fr-pick').hidden = $('fr-room').hidden = true; $('fr-say').textContent = 'The game with your friend ended.'; $('fr-back').textContent = 'OK'; g.over = true; }
const WHY = { 'peer-unavailable': 'No game has that code. Check it and try again.', full: 'That game is full.', timeout: 'Could not reach that game. Try again.', closed: 'Could not reach that game. Try again.' };
const link = () => `${location.origin}${location.pathname}?join=${net.code}`;
function status(t) { $('fr-pick').hidden = net.on; $('fr-room').hidden = !net.on; if (net.on) { $('fr-code').textContent = net.code; $('fr-share').hidden = net.guest; } $('fr-say').textContent = t ?? (!net.on ? 'Start a game, then give the code to a friend.' : net.count > 1 ? 'Your friend is here!' : 'Give a friend this code, or send the link.'); $('fr-back').textContent = net.on ? 'Go to the island' : 'Back'; $('meet').hidden = !(net.on && net.count > 1); }
function together() { if (g.mode === 'play') g.mode = 'pause'; screen('friends'); status(); }
async function link2(f, busy) { for (const id of ['fr-host', 'fr-join']) $(id).disabled = true; status(busy); try { await f(); status(); } catch (e) { status(WHY[e.type] || WHY[e.message] || 'Could not connect. Check the internet and try again.'); } finally { for (const id of ['fr-host', 'fr-join']) $(id).disabled = false; } }
$('fr-host').onclick = () => { audio.start(); link2(() => net.host(), 'Starting a game…'); };
$('fr-form').onsubmit = (e) => { e.preventDefault(); const c = tidy($('fr-in').value); $('fr-in').value = c; $('fr-in').blur(); if (c.length < 6) { status('The code has 6 letters.'); return; } audio.start(); link2(() => net.join(c), 'Looking for your friend…'); };
$('fr-share').onclick = async () => { const d = { title: "Kit's Dinoworld", text: `Play Kit's Dinoworld with me! The code is ${net.code}`, url: link() }; try { if (navigator.share) await navigator.share(d); else { await navigator.clipboard.writeText(d.url); status('The link is copied. Send it to a friend.'); } } catch (e) { if (e.name !== 'AbortError') status(link()); } };
$('fr-back').onclick = () => { if (g.over) { location.replace(location.pathname); return; } if (net.on || g.mode === 'pause') play(); else { screen('title'); } };
$('meet').onclick = () => { const m = net.nearest(); play(); if (!m) return; if (g.mount) getOff(); const deep = world.height(m.pos.x, m.pos.z) < -.85; g.pos.set(clamp(m.pos.x + 1.5, -120, 120), 0, m.pos.z); const h = world.height(g.pos.x, g.pos.z); g.swim = deep && h < -.85; g.pos.y = g.swim ? clamp(m.pos.y, h + .6, -.5) : Math.max(h, 0); g.air = false; g.vy = g.speed = g.pitch = 0; g.safe = 3; snap(); };
$('tog').onclick = $('tog2').onclick = together;
{ const c = tidy(new URLSearchParams(location.search).get('join')); if (c) { history.replaceState(null, '', location.pathname); $('fr-in').value = c; together(); status('Your friend sent you a code. Press Join.'); invited = true; } }
$('play').onclick = play; $('resume').onclick = play; $('keep').onclick = play; $('shut').onclick = play; $('again').onclick = reset; $('restart').onclick = reset; $('snd').onclick = (e) => { sound(); e.currentTarget.blur(); }; $('pz').onclick = pause; $('bk').onclick = book; $('act').onclick = (e) => { act(); e.currentTarget.blur(); }; $('off').onclick = (e) => { getOff(); e.currentTarget.blur(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) { audio.c?.suspend(); if (g.mode === 'play') pause(); } else audio.c?.resume(); });
try { load(JSON.parse(localStorage.getItem(SAVE))); } catch { /* storage can be blocked */ }
window.claude?.hot?.snapshot?.(pack); if (window.claude?.hot?.ready) window.claude.hot.ready((d) => { if (d) load(d); }); else if (window.claude?.hot?.data) load(window.claude.hot.data);

// ---------- Movement ----------
const v1 = V(), v2 = V(), v3 = V(), camPos = V(), camLook = V(); let fov = 60;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
function edge() { g.pos.x = clamp(g.pos.x, -122, 122); g.pos.z = clamp(g.pos.z, -124, 164); }
function burn(dt, want) { if (g.energy <= 0) g.puff = true; if (g.puff && (g.energy > .3 || !want)) g.puff = false; const on = want && !g.puff; g.energy = clamp(g.energy + dt * (on ? -.22 : .4)); $('en').style.transform = `scaleX(${g.energy})`; return on; }
function tilt(i, dt, lim) { if (i.aim) { g.pitch += (i.y * .95 - g.pitch) * damp(3.6, dt); g.tl = 0; } else { g.tl = lerp(g.tl || 0, i.y, damp(14, dt)); g.pitch = clamp(g.pitch + g.tl * 1.6 * dt, -lim, lim); } }
function walk(dt, i) {
  let f = i.y, r = i.x, L = Math.hypot(f, r); if (L > 1) { f /= L; r /= L; L = 1; } let dx = Math.sin(g.cyaw) * f - Math.cos(g.cyaw) * r, dz2 = Math.cos(g.cyaw) * f + Math.sin(g.cyaw) * r; if (i.wx !== undefined) { dx = i.wx; dz2 = i.wz; L = Math.hypot(dx, dz2); }
  const top = 8 + g.level * .35, was = g.yaw; if (L > .1) { const w = Math.atan2(dx, dz2); g.yaw += wrap(w - g.yaw) * damp(12, dt); } g.turn += (clamp(wrap(g.yaw - was) / dt * -.12, -1, 1) - g.turn) * damp(8, dt); g.speed += (L * top - g.speed) * damp(L > .1 ? 7 : 11, dt);
  const s = g.speed / Math.max(L, .01); if (L > .1) g.pos.addScaledVector(v1.set(dx * s, 0, dz2 * s), dt); else g.pos.addScaledVector(v1.set(Math.sin(g.yaw), 0, Math.cos(g.yaw)), g.speed * dt); g.pos.addScaledVector(g.knock, dt); edge(); world.collide(g.pos, .35, true);
  for (const b of g.beasts) if (b.o.kind === 'land' && !b.dizzy) { const k = b.dist(g.pos) - .35; if (k < 0 && k > -b.rad) { v2.copy(g.pos).sub(b.pos).setY(0); if (Math.abs(g.pos.y - b.pos.y) < b.top) g.pos.addScaledVector(v2.normalize(), Math.min(-k, dt * 9)); } }
  const h = world.height(g.pos.x, g.pos.z); if (i.b && !g.air && !g.jh) { g.vy = 8.6; g.air = true; audio.tone(300, 620, .16, .12); } g.jh = i.b; if (g.air) { g.vy -= 21 * dt; g.pos.y += g.vy * dt; if (g.pos.y <= h) { g.pos.y = h; g.air = false; if (g.vy < -7) fx.burst(g.pos, 8, { kind: 2, col: [.7, .58, .4], size: .5, spd: 2, life: .6 }); g.vy = 0; } } else if (g.pos.y - h > .7) { g.air = true; g.vy = 0; } else g.pos.y = h;
  if (h < -.85 && g.pos.y < -.7) { g.swim = true; g.air = false; g.pitch = -.12; g.pos.y = -.5; fx.burst(g.pos, 26, { size: .4, spd: 4 }); audio.noise(900, 300, .4, .4, .7); }
  const d = wrap(g.yaw - g.cyaw); if (L > .1) g.cyaw += d * dt * 1.7 * clamp(.35 + Math.cos(d) * .65); if (g.speed > 5 && !g.air && Math.random() < dt * 9) fx.burst(g.pos, 1, { kind: 2, col: [.6, .5, .34], size: .3, spd: .6, life: .5, spread: .1 });
  hero.update(dt, g.air ? 'air' : g.speed > .4 ? 'run' : 'idle', g.speed, 0, g.turn);
}
function swim(dt, i) {
  const fast = burn(dt, i.b); g.turn = lerp(g.turn, i.x, damp(7, dt)); g.yaw -= g.turn * 2.2 * dt; tilt(i, dt, 1.1); g.speed += ((fast ? 13 : 6.4 + g.level * .2) - g.speed) * damp(3, dt); v1.set(Math.sin(g.yaw) * Math.cos(g.pitch), Math.sin(g.pitch), Math.cos(g.yaw) * Math.cos(g.pitch)); g.pos.addScaledVector(v1, g.speed * dt).addScaledVector(g.knock, dt); edge(); world.collide(g.pos, .5); const h = world.height(g.pos.x, g.pos.z);
  if (g.pos.y > -.3) { g.pos.y = -.3; if (g.pitch > 0) g.pitch *= 1 - damp(8, dt); } if (g.pos.y < h + .5) { g.pos.y = h + .5; if (g.pitch < 0) g.pitch *= 1 - damp(6, dt); } if (h > -.6) { g.swim = false; g.pitch = 0; g.pos.y = h; g.air = false; } g.cyaw = g.yaw;
  if (Math.random() < dt * (fast ? 30 : 6)) fx.burst(g.pos, 1, { size: .14, spd: 1, spread: .4 }); hero.update(dt, 'swim', g.speed, g.pitch, g.turn); return fast;
}
function jam(m, dt, want) { // A ridden dinosaur wedged between a rock and a tree pushes through. The temple walls stay solid.
  const stuck = want && g.speed > 1 && Math.hypot(m.pos.x - v3.x, m.pos.z - v3.z) < g.speed * dt * .25 && m.pos.distanceTo(g.temple.p) > 16; g.jam = stuck ? (g.jam || 0) + dt : 0; if (g.jam > .5) { g.jam = 0; m.push = .9; }
}
function riding(dt, i) {
  const m = g.mount, o = m.o, land = o.kind === 'land', fast = burn(dt, i.b), heavy = clamp(1.35 - o.len * .03, .7, 1.2); g.turn = lerp(g.turn, i.x, damp(6, dt)); g.yaw -= g.turn * (land ? 2 : 1.7) * heavy * dt; if (land) g.pitch = 0; else tilt(i, dt, .95);
  const go = land ? (i.y < -.2 ? -.18 : Math.max(i.y, Math.abs(i.x) * .4, fast ? 1 : 0)) : 1, top = o.run * (fast ? 1.25 : land ? .85 : .6); g.speed += (go * top - g.speed) * damp(2.6, dt); m.yaw = g.yaw; m.pitch = g.pitch; m.roll += ((land ? 0 : g.turn * .7) - m.roll) * damp(4, dt); m.speed = g.speed; m.dizzy = 0; m.push = (m.push || 0) - dt; v3.copy(m.pos); m.move(dt, g); jam(m, dt, land && go > .3); if (!land && m.pos.y >= -m.rad * .56 && o.kind === 'sea' && g.pitch > 0) g.pitch *= 1 - damp(6, dt);
  m.pose(dt, g, fast ? .5 : .06, 0); g.pos.copy(m.pos); g.cyaw = g.yaw; if (land && g.speed > 7 && Math.random() < dt * 14) fx.burst(m.pos, 1, { kind: 2, col: [.6, .5, .34], size: 1.2, spd: 1.5, life: .7, spread: m.rad }); if (o.boss && land && g.speed > 4) { g.stomp = (g.stomp || 0) + g.speed * dt; if (g.stomp > 5) { g.stomp = 0; g.shake(.12); audio.tone(70, 32, .2, .4); } }
  hero.update(dt, 'ride', g.speed, 0, g.turn); return fast;
}
function snap() { camLook.set(g.pos.x, g.pos.y + 1.3, g.pos.z); camPos.set(g.pos.x - Math.sin(g.cyaw) * 6, g.pos.y + 3, g.pos.z - Math.cos(g.cyaw) * 6); }
function wet(p, under) { const f = world.height(p.x, p.z); p.y = Math.max(p.y, f + .7); if (under) p.y = Math.min(p.y, -.6); else p.y = Math.max(p.y, .7); }
function follow(dt, fast) {
  const c = g.cine, wide = clamp(1.2 / cam.aspect, 1, 1.6), m = g.mount;
  if (c?.low) { c.t += dt; v1.set(g.pos.x - Math.sin(g.cyaw) * 7 * wide, g.pos.y + 1.4, g.pos.z - Math.cos(g.cyaw) * 7 * wide); if (c.t <= dt * 1.5) { g.cyaw = Math.atan2(ship.home.x - g.pos.x, ship.home.z - g.pos.z); } wet(v1, false); camPos.lerp(v1, damp(4, dt)); v2.copy(g.pos).lerp(ship.pos, .5); v2.y += 4; camLook.lerp(v2, damp(3, dt)); if (c.t > c.len) { g.cine = null; g.safe = 2; snap(); } }
  else if (c) { c.t += dt; const p = c.b.pos, a = g.cyaw + 2.5 + c.t * .22; v1.set(p.x + Math.sin(a) * c.R * wide, p.y + c.R * .28, p.z + Math.cos(a) * c.R * wide); wet(v1, p.y < -.5); if (c.t <= dt * 1.5) camPos.copy(v1); camPos.lerp(v1, damp(3, dt)); camLook.copy(p); if (c.t > c.len) { g.cine = null; g.safe = 2; snap(); } }
  else { const L = m ? m.o.len * m.k : 0, D = (m ? 3.4 + Math.min(L * .72, 13) : g.swim ? 4.2 : 5.4) * wide * (g.zoom || 1), hy = m ? m.o.ride[0] * m.k : g.swim ? .1 : .95, p = m || g.swim ? g.pitch : 0; v3.set(Math.sin(g.cyaw) * Math.cos(p * .7), Math.sin(p * .7), Math.cos(g.cyaw) * Math.cos(p * .7)); v2.copy(g.pos).addScaledVector(v3, -D); v2.y += hy + (m ? 1.3 + L * .1 : g.swim ? .9 : 1.3); wet(v2, g.pos.y < -1.4); camPos.lerp(v2, damp(m ? 7 : 8, dt)); wet(camPos, g.pos.y < -1.4); v1.copy(g.pos).addScaledVector(v3, m ? L * .35 + 1.5 : 1.6); v1.y += hy + (m ? .4 : .25); camLook.lerp(v1, damp(12, dt)); }
  fov += ((fast ? 74 : 60) - fov) * damp(5, dt); cam.position.copy(camPos); cam.lookAt(camLook); if ((m && m.o.kind !== 'land') || g.swim) cam.rotateZ(c ? 0 : -g.turn * .05);
  if (g.shk > .01) { const s = g.shk * .25, t = g.time * 37; cam.position.x += Math.sin(t) * s; cam.position.y += Math.abs(Math.sin(t * 1.31 + 2)) * s; g.shk *= Math.exp(-dt * 5); }
}
function titleShot(dt) { // The hero rides T. rex round the beach.
  const a = g.time * .13 + 2.4, R = 10.5, m = g.mount = rex; m.ridden = true; g.pos.set(START.x + Math.sin(a) * R, 0, START.z + Math.cos(a) * R); g.yaw = a + Math.PI / 2; m.pos.copy(g.pos); m.pos.y = Math.max(-.4, world.height(g.pos.x, g.pos.z)); m.yaw = g.yaw; m.speed = 1.4; m.dir.set(Math.sin(g.yaw), 0, Math.cos(g.yaw)); m.dizzy = 0; m.pose(dt, g, .35 + .3 * Math.sin(g.time * .9), 0); g.pos.copy(m.pos); g.turn = 0; hero.update(dt, 'ride', 1, 0, 0);
  const w = cam.aspect > 1.1, b = g.yaw + .72 + Math.sin(g.time * .2) * .16, D = w ? 11.5 : 17; cam.position.set(m.pos.x + Math.sin(b) * D, m.pos.y + 2.1, m.pos.z + Math.cos(b) * D); cam.position.y = Math.max(cam.position.y, world.height(cam.position.x, cam.position.z) + 1, .8); v2.copy(m.pos).sub(cam.position).setY(0).normalize(); v1.set(-v2.z, 0, v2.x); camLook.copy(m.pos).addScaledVector(v1, w ? -3.1 : 0).addScaledVector(m.dir, w ? .8 : 1.5); camLook.y += w ? 3.5 : 3.1; cam.lookAt(camLook); camPos.copy(cam.position); fov = 46;
}
function arrow() { // Point at the goal when it is off screen.
  const e = $('arrow'), t = g.hunter ? g.hunter.pos : GOALS[g.goal].at(); if (!t || g.mode !== 'play' || g.cine) { e.hidden = true; return; } v2.copy(t); if (g.pos.y > -1) v2.y = Math.max(v2.y, 0) + 1; v1.copy(v2).applyMatrix4(cam.matrixWorldInverse); const beh = v1.z > 0; v2.project(cam); const on = !beh && Math.abs(v2.x) < .8 && Math.abs(v2.y) < .7; e.hidden = false; e.classList.toggle('danger', !!g.hunter);
  if (on) { if (t.distanceTo(g.pos) < 16) { e.hidden = true; return; } e.style.left = `${(v2.x * .5 + .5) * 100}%`; e.style.top = `${Math.max(14, (-v2.y * .5 + .5) * 100 - 9)}%`; e.style.transform = `translate(-50%,-50%) translateY(${Math.sin(g.time * 5) * 6}px) rotate(90deg)`; return; }
  let x = v1.x / cam.aspect, y = clamp(v1.y, -Math.abs(v1.x) * .6, Math.abs(v1.x) * .6); if (beh && Math.abs(x) < .01) x = 1; const L = Math.hypot(x, y) || 1; x /= L; y /= L; const m = Math.min(1 / Math.abs(x || .001), 1 / Math.abs(y || .001)); e.style.left = `${50 + x * m * 40}%`; e.style.top = `${48 - y * m * 30}%`; e.style.transform = `translate(-50%,-50%) rotate(${Math.atan2(-y, x * cam.aspect)}rad)`;
}

// ---------- Frame ----------
const weak = document.body.classList.contains('touch'); if (weak) sun.shadow.mapSize.set(1536, 1536); // tablets start a little softer, then sharpen if they can
let scale = weak ? .8 : 1, top = 1, held = 0, odd = false, acc = 0, frames = 0, tick = 0; const snack = new THREE.Mesh(new THREE.SphereGeometry(.2, 14, 10), new THREE.MeshStandardMaterial({ color: 0xff3b4a, emissive: 0x7a1010 })); snack.visible = false; scene.add(snack);
function resize() { const w = innerWidth, h = innerHeight, pr = Math.min(devicePixelRatio, 1.6) * scale; renderer.setPixelRatio(pr); renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); const W = Math.floor(w * pr), H = Math.floor(h * pr); post.size(W, H); fx.u.uPx.value = H * .8; world.pk.material.uniforms.uPx.value = H * .08; }
addEventListener('resize', resize);
function tune(ms) { // Lower the render scale if the device cannot hold the frame rate.
  acc += ms; if (++frames < 45) return; const a = acc / frames; acc = frames = 0; let s = scale; if (a > 21) { top = s = scale * .86; held = 25; } else if (a < 17.6 && scale < 1) { if (scale < top - .02) s = scale * 1.08; else if (--held < 0) top = 1; } const n = clamp(s, .42, 1); if (Math.abs(n - scale) > .02) { scale = n; resize(); } }
function step(dt) {
  const live = g.mode === 'play', title = g.mode === 'title'; if ((g.mode === 'pause' || g.mode === 'book') && !net.on) return; tick++; // with friends, the island never stops
  g.time += dt; U.uTime.value += dt; updateMood(dt); g.safe -= dt; g.feedT -= dt; g.zapT -= dt; g.party = Math.max(0, (g.party || 0) - dt); g.knock.multiplyScalar(Math.exp(-dt * 4)); let fast = false;
  if (title) titleShot(dt); else if (live) { const i = g.cine ? { x: 0, y: 0 } : read(!g.swim && (!g.mount || g.mount.o.kind === 'land')); if (g.mount) fast = riding(dt, i); else if (g.swim) fast = swim(dt, i); else walk(dt, i); if (i.act) act(); if (i.off) getOff(); if (i.z && g.mount && g.lasers && g.zapT < 0 && !g.cine) fire(); }
  const m = g.mount; g.mid.copy(g.pos); if (!m && !g.swim) g.mid.y += .75;
  if (m) { m.seat(hero.root.position); hero.root.quaternion.copy(m.root.quaternion); } else { hero.root.position.copy(g.pos); hero.root.rotation.set(0, g.yaw, g.swim ? g.turn * .3 : 0, 'YXZ'); } hero.wet = m?.o.kind === 'sea' && g.pos.y < -.5; hero.root.visible = !(g.safe > 0 && g.safe < 2.1 && live && !g.cine && Math.sin(g.time * 26) > .5);
  if (!title) {
    g.beasts.forEach((b, n) => { if (b === g.mount) { b.root.visible = true; return; } const d = b.pos.distanceTo(cam.position), slow = d > 75; b.root.visible = d < 165 && (b.o.kind !== 'sea' || cam.position.y < 0 || d < 45) && (b.o.kind === 'sea' || cam.position.y > 0 || d < 45); if (net.drive(b, n, dt)) return; if (!slow || (tick + n) % 4 === 0) b.update(slow ? dt * 4 : dt, g); });
    if (g.hunter && (g.hunter.state === 'roam' || g.hunter.friend)) g.hunter = null;
  }
  if (live) { for (const e of world.eggList) if (!e.got && Math.hypot(e.p.x - g.pos.x, e.p.z - g.pos.z) < 1.9 + (m ? m.rad : 0) && Math.abs(e.p.y - g.pos.y) < 4) getEgg(e); if (!g.device && !g.cine && temple.p.distanceTo(g.mid) < 4 + (m ? m.rad * 1.5 : 0)) findDevice(); if (g.called && !g.cine) for (const q of tech.list) if (!q.got && q.p.distanceTo(g.mid) < (q.sea ? 4 : 2.8) + (m ? m.rad * 1.3 : 0)) getTech(q); aimAct(); goals(); seaTip(); talk(dt); }
  net.update(dt, lasers); rocks.update(dt, live && g.lasers && !!m && !g.cine); lasers.update(dt); temple.update(g.time, g.device); ship.update(dt, g.time, g.called); tech.update(g.time, g.called);
  if (g.snack) { const s = g.snack; s.t += dt * 2.6; snack.visible = s.t < 1; snack.position.copy(s.from).lerp(s.b.head, s.t); snack.position.y += Math.sin(s.t * Math.PI) * 1.2; if (s.t >= 1) g.snack = null; }
  const zone = rex.friend || g.pos.distanceTo(rex.homeP) > 34 ? (meg.friend || g.pos.distanceTo(meg.homeP) > 48 || g.pos.y > -.5 ? 'day' : 'meg') : 'rex'; setMood(g.party > 0 ? 'party' : zone); audio.mood = g.party > 0 ? 'party' : g.hunter ? 'boss' : 'reef';
  world.update(dt, g.time); fish.update(dt, { pos: g.pos, scare: m ? 4 + m.rad * 1.5 : 3, time: g.time }); fx.update(dt); if (!title) follow(dt, fast);
  const under = cam.position.y < 0; sea.sky.position.copy(cam.position); sea.update(cam.position.y); if (Math.abs(cam.fov - fov) > .05) { cam.fov = fov; cam.updateProjectionMatrix(); } sun.intensity = 3.9 * light.sun; hemi.intensity = (under ? 1.05 : .95) * light.sun; hemi.color.setHex(under ? 0x8fd6e4 : 0xa9cbe8); scene.environmentIntensity = (under ? .4 : .5) * light.sun; world.gr.visible = !under; world.cull(cam.position); for (const q of fish.meshes) q.visible = under; world.smoke.visible = !under; world.jm.visible = under;
  const f = g.cine && !g.cine.low ? g.cine.b.pos : g.pos; v1.copy(f); if (!g.cine) v1.addScaledVector(v2.set(Math.sin(g.cyaw), 0, Math.cos(g.cyaw)), title ? 0 : 14); sun.target.position.set(Math.round(v1.x / 2) * 2, v1.y, Math.round(v1.z / 2) * 2); sun.position.copy(sun.target.position).addScaledVector(SUN, 95); sun.target.updateMatrixWorld();
  const p = post.fx, q = post.mShaft.uniforms; p.uDash.value += ((fast && !calm ? 1 : 0) - p.uDash.value) * damp(6, dt); p.uHurt.value *= Math.exp(-dt * 2.6); p.uWob.value = under && !calm ? 1 : 0; q.uUnder.value = under ? 1 : 0; cam.updateMatrixWorld(); v1.copy(cam.position).addScaledVector(SUN, 500); v2.copy(v1).applyMatrix4(cam.matrixWorldInverse); v1.project(cam); q.uSunS.value.set(v1.x * .5 + .5, v1.y * .5 + .5, v2.z < 0 ? smooth(2.2, 1, Math.max(Math.abs(v1.x), Math.abs(v1.y))) : 0);
  if (!title) { hud(); arrow(); } document.body.classList.toggle('cine', !!g.cine);
}
g.step = step; g.goals = GOALS; g.cam = cam; g.ship = ship; g.temple = temple; g.techs = tech.list; g.act = act; g.read = read; g.tp = (x, z, y) => { g.pos.set(x, y ?? world.height(x, z), z); g.swim = y !== undefined; snap(); };
g.draw = () => { odd = !odd; if (odd) renderer.shadowMap.needsUpdate = true; caustics.render(renderer); post.render(scene, cam); g.info = renderer.info.render; };
let last = 0; function loop(t) { requestAnimationFrame(loop); const ms = t - last; last = t; if (!g.frozen) { step(Math.min(.05, ms / 1000)); if (g.mode !== 'book') g.draw(); if (ms < 200 && !document.hidden) tune(ms); g.ms = ms; g.scale = scale; } audio.update(); }
resize(); setMood('day'); if (!invited) screen('title');
(renderer.compileAsync ? renderer.compileAsync(scene, cam) : Promise.resolve()).catch(() => {}).then(() => { document.body.classList.add('ready'); $('play').disabled = false; $('play').textContent = g.xp ? 'Keep playing' : 'Play'; $('play').focus({ preventScroll: true }); requestAnimationFrame((t) => { last = t; loop(t); }); });
