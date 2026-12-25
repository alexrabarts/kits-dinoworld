// Walking. A foot that is on the ground stays at one point of the world until it lifts, and the leg is bent to fit. So feet never slide.
import * as THREE from 'three';
import { V, clamp, lerp, smooth, damp } from './geo.js';

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), frac = (x) => x - Math.floor(x);
export class Gait {
  // legs: { x, z, walk, run }: the place under the hip, and where the leg is in the cycle for each pace. H is the height of the hip. All in the units of the model.
  constructor(legs, H, o = {}) { this.o = { long: .92, ahead: [.6, .38], lift: [.09, .22], out: .06, push: [.85, .98], ...o }; this.H = H; this.R = legs.reduce((a, l) => a + Math.hypot(l.x, l.z), 0) / legs.length; this.ph = Math.random(); this.v = V(); this.at = V(); this.fresh = true; this.speed = this.pace = this.turn = this.rate = 0; this.d = .64; this.feet = legs.map((l) => ({ ...l, p: V(), yaw: 0, down: true, s: 1, up: 0, heel: 0, fx: 0, fz: 0, fy: 0, h0: 0, g: 0 })); }
  reset() { this.fresh = true; }
  // Put the feet down where they are now, for example after a jump.
  land(pts) { pts.forEach((p, i) => { const f = this.feet[i]; f.p.copy(p); f.down = true; f.heel = 0; f.up = 0; f.s = 1; }); this.fresh = false; this.kept = true; }
  update(dt, pos, yaw, k, ground) {
    this.ground = ground;
    const H = this.H * k, ahead = lerp(...this.o.ahead, this.pace), c = Math.cos(yaw), s = Math.sin(yaw), g = Math.sqrt(9.8 * H), o = this.o; if (dt <= 0) return;
    const dx = pos.x - this.at.x, dz = pos.z - this.at.z, jump = Math.hypot(dx, dz) > .6 + 45 * dt; this.at.copy(pos);
    if (this.fresh || (jump && !this.kept)) { this.fresh = false; this.v.set(0, 0, 0); this.speed = 0; for (const f of this.feet) { f.p.set(pos.x + (f.x * c + f.z * s) * k, 0, pos.z + (f.z * c - f.x * s) * k); f.p.y = f.g = ground(f.p.x, f.p.z); f.yaw = yaw + Math.sign(f.x) * o.out; f.down = true; f.up = f.heel = 0; f.s = 1; } this.last = yaw; return; }
    this.kept = false; this.last ??= yaw; const a = damp(16, dt); if (!jump) { this.v.x += (dx / dt - this.v.x) * a; this.v.z += (dz / dt - this.v.z) * a; } this.turn += (wrap(yaw - this.last) / dt - this.turn) * a; this.last = yaw; this.speed = Math.hypot(this.v.x, this.v.z);
    // The speed of the feet, so an animal that turns on the spot steps round.
    const w = this.turn, v = Math.hypot(this.speed, w * this.R * k), u = v / g, go = v > .045 * g, run = this.pace = smooth(.6, 1.7, u);
    // d: how much of the cycle a foot is down. S: how far the body travels over it in that time.
    const d = lerp(.64, .29, run) - .1 * smooth(1.7, 4, u), S = Math.max(1e-4, Math.min(H * Math.min(o.long, (o.short ?? .33) + .5 * u), v * d * 4.4 * Math.sqrt(H / 9.8))), F = v * d / S; if (go) this.ph += F * dt; this.rate = F; const lx = this.v.x * c - this.v.z * s, lz = this.v.x * s + this.v.z * c, over = (1 - d) / Math.max(F, .01), up = this.feet.reduce((n, f) => n + !f.down, 0); let free = up;
    for (const f of this.feet) {
      const p = frac(this.ph + lerp(f.walk, f.run, run)), hx = pos.x + (f.x * c + f.z * s) * k, hz = pos.z + (f.z * c - f.x * s) * k, ex = f.p.x - hx, ez = f.p.z - hz, want = yaw + Math.sign(f.x) * o.out, vx = lx + w * f.z * k, vz = lz - w * f.x * k, vf = Math.hypot(vx, vz), Sf = Math.max(1e-4, S * vf / Math.max(v, 1e-4));
      if (f.down) {
        const far = Math.hypot(ex, ez), window = go && p >= d && p < d + (1 - d) * .6, twist = Math.abs(wrap(want - f.yaw));
        if (window || (go && far > S * .56 + H * .3) || (!go && free === 0 && (far > H * .09 || twist > .4)) || (go && twist > 1.1)) { f.down = false; free++; f.s = 0; f.fx = ex * c - ez * s; f.fz = ex * s + ez * c; f.fy = wrap(f.yaw - yaw); f.h0 = f.heel; f.gone = window ? 0 : 1; }
        else { const r = vf > .01 ? -((ex * c - ez * s) * vx + (ex * s + ez * c) * vz) / vf / (Sf * (1 - ahead)) : 0, w = go ? smooth(.25, 1, r) * lerp(...o.push, run) : 0; f.heel = f.heel < 0 && w === 0 ? f.heel * Math.exp(-dt * 20) : f.heel + (Math.max(w, 0) - f.heel) * damp(40, dt); }
      }
      if (!f.down) {
        const left = go ? (f.gone ? over * .7 * (1 - f.s) : p >= d ? (1 - p) / F : 0) : clamp(.24 * Math.sqrt(H / .5), .2, .5) * (1 - f.s); f.s = left <= dt ? 1 : f.s + (1 - f.s) * dt / left;
        const q = f.s, T = go ? Math.min(over, .9 * H / Math.max(v, .1)) : 0, tx = go ? vx / v * S * ahead : 0, tz = go ? vz / v * S * ahead : 0, mx = -vx * T, mz = -vz * T, q2 = q * q, q3 = q2 * q, a0 = 2 * q3 - 3 * q2 + 1, b0 = q3 - 2 * q2 + q, a1 = 3 * q2 - 2 * q3, b1 = q3 - q2, X = a0 * f.fx + b0 * mx + a1 * tx + b1 * mx, Z = a0 * f.fz + b0 * mz + a1 * tz + b1 * mz;
        f.p.x = hx + X * c + Z * s; f.p.z = hz + Z * c - X * s; f.g = ground(f.p.x, f.p.z); f.up = H * lerp(...o.lift, run) * (go ? 1 : .7) * Math.sin(Math.PI * q ** .85); f.p.y = f.g + f.up; f.yaw = yaw + lerp(f.fy, wrap(want - yaw), smooth(0, 1, q));
        const peak = go ? lerp(.55, 1.15, run) : .15, end = go ? lerp(-.26, .02, run) * clamp(u * 3) : 0; f.heel = q < .3 ? lerp(f.h0, peak, smooth(0, .3, q)) : lerp(peak, end, smooth(.3, .95, q));
        if (q >= 1) { f.down = true; f.up = 0; f.p.y = f.g; }
      }
    }
    this.d = d; this.S = S;
  }
  // Height of the body in the cycle, from -1 to 1: low over the foot when it runs, high when it walks.
  get bob() { return Math.cos(4 * Math.PI * (this.ph - this.d / 2)) * lerp(1, -1, smooth(.25, .6, this.pace)); }
  get swing() { return Math.cos(2 * Math.PI * (this.ph - .02)); } // 1 when the first leg is in front
}

const n = V(), f = V(), t = V(), X = V(), Y = V(), Z = V(), M = new THREE.Matrix4();
// Bend a leg of two bones from `hip` so that it ends at `to`. The knee points along `pole`. `side` is -1 for a joint that bends the other way. Returns the bend; `q` gets the turn of the upper bone.
export function bend(hip, to, a, b, pole, side, q) {
  n.copy(to).sub(hip); const D = clamp(n.length(), Math.abs(a - b) * 1.02 + 1e-4, (a + b) * .9995); n.normalize(); f.copy(pole).multiplyScalar(side).addScaledVector(n, -side * pole.dot(n)).normalize();
  const A = clamp((a * a + D * D - b * b) / (2 * a * D), -1, 1), B = clamp((a * a + b * b - D * D) / (2 * a * b), -1, 1); t.copy(n).multiplyScalar(A).addScaledVector(f, Math.sqrt(1 - A * A)); X.crossVectors(f, n).multiplyScalar(side); Y.copy(t).negate(); X.addScaledVector(Y, -X.dot(Y)).normalize(); Z.crossVectors(X, Y); q.setFromRotationMatrix(M.makeBasis(X, Y, Z)); return side * (Math.PI - Math.acos(B));
}

// Stand a body with two-bone legs on the feet of a gait. `legs`: { a, b, c } joints (hip, knee, ankle); a sits on `bod`. `shape`: fh is the height of the ankle, F the length from ankle to toes.
// la, lb are the bone lengths, and ta, tb the angles that the bones have in the rest pose. `raise(i)` lifts one foot, for a stamp, or all of them, for a jump.
const hip = V(), pole = V(), qb = new THREE.Quaternion(), qa = new THREE.Quaternion(), qf = new THREE.Quaternion(), mi = new THREE.Matrix4(), eu = new THREE.Euler(), AX = V(1, 0, 0);
export function plant(G, legs, bod, dt, k, shape, raise) {
  const { fh, F, la, lb, ta = 0, tb = 0 } = shape, reach = (la + lb) * k * .982; bod.updateWorldMatrix(true, false); let low = 0;
  legs.forEach((l, i) => {
    // The foot turns with the slope. While it lifts, it turns about its toes.
    const o = G.feet[i], h = raise ? raise(i) : 0, y = o.yaw, f = F * k * .8, sn = Math.sin(y), cs = Math.cos(y), want = clamp(Math.atan2(G.ground(o.p.x + sn * f, o.p.z + cs * f) - G.ground(o.p.x, o.p.z), f), -.6, .6); if (!o.down || o.tilt === undefined || o.was !== true) o.tilt = o.down || o.tilt === undefined ? want : o.tilt + (want - o.tilt) * damp(14, dt); o.was = o.down;
    const t = o.tilt, a = o.pitch = Math.max(0, o.heel) - t, fwd = f * (Math.cos(t) - Math.cos(a)) + fh * k * Math.sin(a), p = l.to ||= V(); p.set(o.p.x + fwd * sn, o.p.y + h + f * (Math.sin(t) + Math.sin(a)) + fh * k * Math.cos(a), o.p.z + fwd * cs);
    if (o.down && !h) { hip.copy(l.a.position); bod.localToWorld(hip); const d = Math.hypot(p.x - hip.x, p.z - hip.z); low = Math.max(low, hip.y - p.y - Math.sqrt(Math.max(.01 * reach * reach, reach * reach - d * d))); }
  });
  G.sink = Math.max(low, (G.sink || 0) * Math.exp(-10 * dt)); if (G.sink > 1e-4) { bod.position.y -= Math.min(G.sink / k, G.H * .4); bod.updateWorldMatrix(false, false); }
  mi.copy(bod.matrixWorld).invert(); bod.getWorldQuaternion(qb).invert();
  legs.forEach((l, i) => {
    const o = G.feet[i]; hip.copy(l.to).applyMatrix4(mi); pole.set(Math.sin(o.yaw), 0, Math.cos(o.yaw)).applyQuaternion(qb); const e = bend(l.a.position, hip, la, lb, pole, 1, qa);
    l.a.quaternion.copy(qa).multiply(qf.setFromAxisAngle(AX, ta)); l.b.quaternion.setFromAxisAngle(AX, e + tb - ta); qa.copy(l.a.quaternion).multiply(l.b.quaternion).invert(); l.c.quaternion.setFromEuler(eu.set(o.pitch, o.yaw, 0, 'YXZ')).premultiply(qb).premultiply(qa);
  });
}
