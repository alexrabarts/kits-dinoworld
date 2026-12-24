// The shape of the whole world, with no drawing: three lands, the caves that join them, the volcano, and the way from one place to another.
// height() is the ground that everything walks and swims over. In a cave it is the cave floor. top() is the ground as if there were no caves,
// so it is also the hill over a cave. Dry caves stay above y = 0 and sea caves stay below it, because the light treats y < 0 as water.
import { V, noise, fbm, smooth, lerp, clamp } from './geo.js';

export const REX = V(62, 0, -84), MEG = V(0, 0, 128), TEMPLE = V(28, 0, -100), CAVE = V(-38, 0, -112), START = V(-6, 0, -22);
export const SKY = V(-98, 0, 132); // a tower of rock in the sea. Only a flyer can get to the top
export const ISLES = [V(58, 0, 82), V(-66, 0, 96)];
export const MAP = { s: 760, x: 95, z: -150 };
export const MAPUV = `vec2 mapUv(vec2 p){return (p-vec2(${MAP.x}.,${MAP.z}.))/${MAP.s}.+.5;}`;
export const HOME = 0, FIRE = 1, CITY = 2;
export const VOLCANO = V(-25, 0, -350), PEAK = 115, LAVA = 104, LAGOON = V(86, 0, -322), FIRETEMPLE = V(-126, 0, -298), GATE = V(300, 0, -118);
const TAU = Math.PI * 2, A0 = Math.PI - .35, TURNS = 1.25, R0 = 78, R1 = 17;
const box = (x, z, cx, cz, rx, rz, r = 55) => { const a = Math.abs(x - cx) - rx + r, b = Math.abs(z - cz) - rz + r; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - r; };
const fire = (x, z) => box(x, z, -25, -345, 135, 115), city = (x, z) => box(x, z, 290, -210, 75, 130);
const home = (x, z) => Math.max(Math.abs(x) - 122, -z - 124, z - 164);
export const zone = (x, z) => { const a = home(x, z), b = fire(x, z), c = city(x, z); return a <= b && a <= c ? HOME : b <= c ? FIRE : CITY; };
export const coast = (x) => (noise(x * .018 + 30, 4.3) - .5) * 40;

// A smooth line through [x, z, ...values], sampled about every 2 m.
class Line {
  constructor(keys) {
    const p = this.p = []; for (let i = 0; i < keys.length - 1; i++) { const a = keys[Math.max(0, i - 1)], b = keys[i], c = keys[i + 1], d = keys[Math.min(keys.length - 1, i + 2)], n = Math.max(2, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / 2)); for (let j = 0; j < n + (i === keys.length - 2); j++) { const t = j / n; p.push(b.map((_, k) => (k > 1 ? lerp(b[k], c[k], t * t * (3 - 2 * t)) : .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t)))); } }
    this.n = p.length; this.box = [Math.min(...p.map((q) => q[0])), Math.max(...p.map((q) => q[0])), Math.min(...p.map((q) => q[1])), Math.max(...p.map((q) => q[1]))]; this.i = 0; this.d = 0;
  }
  far(x, z, m) { const b = this.box; return x < b[0] - m || x > b[1] + m || z < b[2] - m || z > b[3] + m; }
  near(x, z) { // sets i, the place along the line, and returns the distance to it
    const p = this.p, n = this.n; let j = 0, d = 1e9; for (let i = 0; i < n; i += 4) { const k = (p[i][0] - x) ** 2 + (p[i][1] - z) ** 2; if (k < d) { d = k; j = i; } } d = 1e9;
    for (let i = Math.max(0, j - 5), e = Math.min(n - 2, j + 5); i <= e; i++) { const a = p[i], b = p[i + 1], ux = b[0] - a[0], uz = b[1] - a[1], t = clamp(((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz)), k = (a[0] + ux * t - x) ** 2 + (a[1] + uz * t - z) ** 2; if (k < d) { d = k; this.i = i + t; } }
    return this.d = Math.sqrt(d);
  }
  get(k, i = this.i) { const a = Math.min(this.n - 2, Math.floor(i)), t = i - a; return lerp(this.p[a][k], this.p[a + 1][k], t); }
  at(i, y = 1, out = V()) { i = clamp(i, 0, this.n - 1); return out.set(this.get(0, i), this.get(2, i) + y, this.get(1, i)); }
  dir(i) { const a = this.p[Math.max(0, Math.min(this.n - 1, i) - 1)], b = this.p[Math.min(this.n - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; }
}
export const arch = (u, h) => h * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 2.4)), .62);

// ---------- The ground without caves ----------
export const cone = (r) => PEAK * Math.pow(clamp((R0 - r) / (R0 - R1)), 1.12);
export const ramp = new Line(Array.from({ length: 41 }, (_, i) => { const t = i / 40, a = A0 + TAU * TURNS * t, r = lerp(R0 + 5, R1 - 1.5, t); return [VOLCANO.x + Math.cos(a) * r, VOLCANO.z + Math.sin(a) * r, 3.2 + cone(r)]; }));
const polar = (a, r) => [VOLCANO.x + Math.cos(a) * r, VOLCANO.z + Math.sin(a) * r, 0];
// Lava runs down the cone below the path, so nobody has to cross it.
export const RIVERS = [[A0 + 1.8 * Math.PI, 41, 80], [A0 + 1.3 * Math.PI, 53, 87]].map(([a, r0, r1]) => new Line(Array.from({ length: 6 }, (_, i) => polar(a + Math.sin(i * 1.7) * .05, lerp(r0, r1, i / 5)))));
export function top(x, z) {
  const d = z - coast(x), eF = fire(x, z), eC = city(x, z); let h;
  if (d < 0) h = 3.1 * smooth(0, -28, d) + smooth(-18, -62, d) * (fbm(x * .021 + 40, z * .021 + 40) * 15 - 4.5) + fbm(x * .09 + 9, z * .09 + 70) * 1.1 * smooth(-10, -40, d);
  else h = -(d * .075 + 25 * smooth(8, 78, d)) + smooth(20, 70, d) * (fbm(x * .03 + 50, z * .03 + 50) * 11 - 5);
  h = lerp(h, 3.2, smooth(34, 17, Math.hypot(x - REX.x, z - REX.z)));
  h = lerp(h, 4, smooth(30, 16, Math.hypot(x - TEMPLE.x, z - TEMPLE.z)));
  for (const i of ISLES) { const q = Math.hypot(x - i.x, z - i.z); h = lerp(h, 2.4 - q * .1, smooth(30, 9, q)); }
  if (eF < 30) {
    let f = 2.6 + fbm(x * .035 + 11, z * .035 + 61) * 3.4 + fbm(x * .16, z * .16 + 33) * .5; f = lerp(f, 4, smooth(24, 13, Math.hypot(x - FIRETEMPLE.x, z - FIRETEMPLE.z)));
    const q = Math.hypot(x - LAGOON.x, z - LAGOON.z); f = lerp(f, -14, smooth(27, 7, q)); const r = Math.hypot(x - VOLCANO.x, z - VOLCANO.z);
    if (r < 92) { const bump = (fbm(x * .11 + 70, z * .11 + 20) - .5) * 7 * smooth(R0 + 8, R0 - 14, r) * smooth(R1, R1 + 10, r); let c = 3.2 + cone(r) + bump; if (r < 13.6) c = lerp(3.2 + PEAK, LAVA - 4, smooth(13.6, 10.5, r)); if (r > 13) { const k = ramp.near(x, z); c = lerp(c, ramp.get(2), smooth(6, 3.2, k)); } f = lerp(f, c, smooth(92, 80, r)); }
    h = lerp(h, f, smooth(30, 0, eF)); }
  if (eC < 30) { let c = -25 + (fbm(x * .03 + 5, z * .03 + 90) - .5) * 12 + fbm(x * .1, z * .1 + 50) * 1.5; const q = Math.hypot(x - GATE.x, z - GATE.z); c = lerp(c, 3.2 - Math.max(0, q - 9) * .28, smooth(34, 12, q)); h = lerp(h, c, smooth(30, 0, eC)); }
  const e = Math.min(Math.max(Math.abs(x) - 128, -z - 122), eF, eC) + noise(x * .05 + 9, z * .05 + 9) * 14; if (e <= 4) return h;
  const low = 1 - .4 * smooth(16, 0, box(x, z, -20, -188, 140, 24, 10)); // a lower ridge here, so the volcano shows from the beach
  return h + smooth(4, 60, e) * (34 + 34 * noise(x * .03 + 20, z * .03 + 20)) * low;
}

// ---------- Caves: [x, z, floor, half width, roof height] ----------
class Tunnel extends Line {
  constructor(name, a, b, wet, keys) {
    for (const k of [keys[0], keys.at(-1)]) k[2] = top(k[0], k[1]); super(keys); Object.assign(this, { name, a, b, wet }); const covered = (i) => { const q = this.p[i]; return top(q[0], q[1]) > q[2] + q[4] + 1.2; };
    this.s0 = 0; while (this.s0 < this.n - 1 && !covered(this.s0)) this.s0++; this.s1 = this.n - 1; while (this.s1 > 0 && !covered(this.s1)) this.s1--; }
  roof(x, z) { if (this.far(x, z, 16) || this.near(x, z) > this.get(3) || this.i < this.s0 || this.i > this.s1) return Infinity; return this.get(2) + arch(this.d / this.get(3), this.get(4)); }
}
export const TUNNELS = [
  new Tunnel('glow', HOME, FIRE, false, [[-4, -119, 0, 7, 9], [-4, -134, 3.6, 7, 9], [6, -155, 4.4, 7, 9], [2, -178, 4.2, 13.5, 13], [-12, -200, 4.2, 7, 9], [-20, -224, 3.8, 7, 9], [-18, -246, 0, 7, 9]]),
  new Tunnel('sea', FIRE, CITY, true, [[90, -323, 0, 8, 9], [112, -322, -13, 8, 9], [136, -312, -14, 8, 9], [162, -300, -16, 13.5, 11], [190, -291, -15, 8, 9], [212, -286, -16, 8, 9], [232, -282, 0, 8, 9]]),
  new Tunnel('home', CITY, HOME, true, [[262, -96, 0, 8, 9], [244, -66, -16, 8, 9], [216, -26, -15, 8, 9], [188, 8, -16, 12, 11], [160, 42, -15, 8, 9], [134, 64, -15, 8, 9], [106, 80, 0, 8, 9]])];
export function height(x, z) {
  let h = top(x, z); const q = Math.hypot(x - SKY.x, z - SKY.z); if (q < 34) { const a = Math.atan2(z - SKY.z, x - SKY.x), e = q + Math.sin(a * 3 + 1) * 1.6 + Math.sin(a * 7) * .8 + (noise(x * .35 + 9, z * .35) - .5) * 3, f = 45 + fbm(x * .2, z * .2 + 7) * 3; h = Math.max(h, lerp(-26, f, smooth(24, 13, e)), lerp(-26, 24, smooth(28, 19, e + Math.sin(a * 2) * 2))); } for (const t of TUNNELS) { if (t.far(x, z, 22)) continue; const d = t.near(x, z), w = t.get(3); if (d < w + 7) h = lerp(h, t.get(2) + (fbm(x * .3 + 7, z * .3 + 3) - .5) * .5, smooth(w + 7, w + .5, d)); }
  return h;
}
export const tunnelAt = (x, z, m = 0) => TUNNELS.find((t) => !t.far(x, z, 16 + m) && t.near(x, z) < t.get(3) + m && t.i >= t.s0 - m && t.i <= t.s1 + m);
export const sunk = (x, z) => TUNNELS.some((t) => !t.far(x, z, 16) && t.near(x, z) < t.get(3) + 1.5 && t.i > t.s0 && t.i < t.s1); // here the cave wall has its own floor, so the ground mesh goes out of sight
export function roof(x, z) { for (const t of TUNNELS) { const r = t.roof(x, z); if (r < Infinity) return r; } return Infinity; }
export const over = (x, z, y) => (y > roof(x, z) + 1 ? top(x, z) : height(x, z)); // the ground under a point, which may be above a cave or in it
export const ash = (x, z) => smooth(16, -22, fire(x, z)) * lerp(.25, 1, smooth(16, 44, Math.hypot(x - LAGOON.x, z - LAGOON.z)));

// ---------- Limits ----------
export function edge(x, z) { // how far a point is outside the places where anything may go
  let e = Math.min(home(x, z), fire(x, z) + 4, city(x, z) + 4); for (const t of TUNNELS) if (!t.far(x, z, 40)) e = Math.min(e, t.near(x, z) - t.get(3) + 1.2); return e; }
export const inside = (x, z, m = 4) => Math.min(home(x, z), fire(x, z), city(x, z)) < -m;
export function hold(p, m = 0) { for (let i = 0; i < 5; i++) { const e = edge(p.x, p.z) + m; if (e <= 0) return p; const a = (edge(p.x + .3, p.z) + m - e) / .3, b = (edge(p.x, p.z + .3) + m - e) / .3, L = Math.hypot(a, b) || 1; p.x -= a / L * (e + .01); p.z -= b / L * (e + .01); } return p; }
export function pen(p) { // Before the star gate opens, the wind keeps flyers in the land they are in. Returns true when it pushes.
  const f = (x, z) => Math.min(home(x, z), fire(x, z), city(x, z)) - 12, e = f(p.x, p.z); if (e <= 0) return false; const a = f(p.x + .5, p.z) - e, b = f(p.x, p.z + .5) - e, L = Math.hypot(a, b) || 1; p.x -= a / L * e; p.z -= b / L * e; return true; }
export function uphill(p, k) { const a = height(p.x + .5, p.z) - height(p.x - .5, p.z), b = height(p.x, p.z + .5) - height(p.x, p.z - .5), L = Math.hypot(a, b) || 1; p.x += a / L * k; p.z += b / L * k; }
export function lava(p) { const r = Math.hypot(p.x - VOLCANO.x, p.z - VOLCANO.z); if (r < 12.4) return p.y < LAVA + .7; if (r > 95) return false; for (const l of RIVERS) if (!l.far(p.x, p.z, 4) && l.near(p.x, p.z) < 1.7 && p.y < height(p.x, p.z) + .7) return true; return false; }

// ---------- The way to a place ----------
const w1 = V(), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export function way(p, t, fly) { // The next point to head for. Flyers go straight.
  if (!t || fly) return t; const b = zone(t.x, t.z), a = zone(p.x, p.z), T = TUNNELS.find((l) => !l.far(p.x, p.z, 8) && l.near(p.x, p.z) < l.get(3) + 1 && l.i > 1 && l.i < l.n - 2); // the open mouths count too
  const Q = tunnelAt(t.x, t.z), q = Q ? (Q.near(t.x, t.z), Q.i) : 0, along = (L, k) => L.at(k, L.wet ? 3 : 1, w1); if (T) T.near(p.x, p.z); const i = T ? T.i : 0; // near() leaves the place along the cave in i
  if (T && T === Q) return Math.abs(q - i) < 6 ? t : along(T, i + Math.sign(q - i) * 5);
  if (T) return along(T, i + ((b === T.b || (b !== T.a && i > T.n / 2)) ? 5 : -5));
  if (Q && (Q.a === a || Q.b === a)) return along(Q, Q.a === a ? 3 : Q.n - 4);
  if (a !== b) { const L = TUNNELS.find((l) => (l.a === a && l.b === b) || (l.a === b && l.b === a)); return L.at(L.a === a ? 3 : L.n - 4, L.wet ? 3 : 1, w1); }
  if (a !== FIRE) return t; const x = p.x - VOLCANO.x, z = p.z - VOLCANO.z, r = Math.hypot(x, z), tx = t.x - VOLCANO.x, tz = t.z - VOLCANO.z;
  if (t.y > 25) { ramp.near(t.x, t.z); const k = ramp.i; if (ramp.near(p.x, p.z) < 7 && Math.abs(ramp.i - k) < 5 && t.y < 100) return t; if (r < 20 && p.y > 100) return t; if (r < 88 || ramp.near(p.x, p.z) < 7) { ramp.near(p.x, p.z); return ramp.at(ramp.i + 4, 1, w1); } return around(p, x, z, ramp.p[0][0] - VOLCANO.x, ramp.p[0][1] - VOLCANO.z) || ramp.at(1, 1, w1); }
  return p.y > 14 ? t : around(p, x, z, tx, tz) || t;
}
function around(p, x, z, tx, tz) { const d = wrap(Math.atan2(tz, tx) - Math.atan2(z, x)); if (Math.abs(d) < .75) return null; const a = Math.atan2(z, x) + Math.sign(d) * .45, r = 98; w1.set(VOLCANO.x + Math.cos(a) * r, 0, VOLCANO.z + Math.sin(a) * r); w1.y = height(w1.x, w1.z) + 1; return w1; }
