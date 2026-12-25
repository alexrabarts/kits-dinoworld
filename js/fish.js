import * as THREE from 'three';
import { instances } from './gfx.js';
import { loft, foil, merge, ball, curve, V, clamp, smooth, damp, rng } from './geo.js';
import { zone, CITY } from './map.js';
import { uw, SURF } from './water.js';

const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
function model({ h, w, paint, fin, fin2 = fin, tail = 1, dors = 1, eye = .026, jaw = 0 }) {
  const HH = curve([[0, .012], [.06, .3], [.2, .75], [.4, 1], [.62, .8], [.85, .27], [1, .24]].map(([t, v]) => [t, v * h]));
  const WW = curve([[0, .01], [.06, .4], [.2, .85], [.35, 1], [.6, .7], [.85, .2], [1, .06]].map(([t, v]) => [t, v * w]));
  const parts = [loft(26, 16, (t) => ({ z: .5 - t * .84, y: 0, w: WW(t), h: HH(t) }), (p) => paint(p[2], p[1] / h))];
  const X = [1, 0, 0], d = dors;
  parts.push(foil([0, h * .7, .2], [0, h * .5, -.26], [0, h * (1 + .55 * d), -.02], [0, h * (.7 + .45 * d), -.33], .006, X, fin, fin2, .5));
  parts.push(foil([0, -h * .7, -.02], [0, -h * .45, -.27], [0, -h * (1 + .4 * d), -.16], [0, -h * (.7 + .3 * d), -.32], .006, X, fin, fin2, .4));
  parts.push(foil([0, h * .2, -.31], [0, -.01, -.36], [0, h * .85 * tail, -.52], [0, h * .6 * tail, -.54], .006, X, fin, fin2, .1));
  parts.push(foil([0, -h * .2, -.31], [0, .01, -.36], [0, -h * .85 * tail, -.52], [0, -h * .6 * tail, -.54], .006, X, fin, fin2, .1));
  for (const s of [-1, 1]) {
    parts.push(foil([s * w * .85, -h * .1, .2], [s * w * .85, -h * .35, .13], [s * (w + .13), -h * .5, .02], [s * (w + .1), -h * .65, .02], .004, [0, 1, 0], fin, fin2, .3));
    const ez = .355, ew = WW((.5 - ez) / .84) * .82;
    parts.push(ball(eye, s * ew, h * .2, ez, [.95, .95, .9], 10), ball(eye * .68, s * (ew + eye * .5), h * .2, ez + eye * .18, [.005, .005, .01], 8),
      ball(eye * .22, s * (ew + eye * 1.05), h * .2 + eye * .35, ez + eye * .35, [2.5, 2.5, 2.5], 5));
  }
  if (jaw) for (let i = -4; i <= 4; i++) { const a = i / 4 * 1.2;
    parts.push(ball(.011, Math.sin(a) * w * .5, -h * .1, .4 + Math.cos(a) * .07, [.95, .95, .85], 5)); }
  return merge(parts);
}
const band = (z, c, r, s = .012) => smooth(r + s, r - s, Math.abs(z - c));
const OR = [1, .2, .012], WH = [.95, .95, .92], BK = [.01, .01, .015];
export const SPECIES = [
  { n: 54, len: 1.05, schools: 6, spread: 4, h: .2, w: .1, fin: [1, .25, .02], fin2: BK, dors: .7, eye: .03, y: [2.5, 9],
    paint: (z, y) => { let c = mix(OR, [1, .42, .05], smooth(.2, -1, y)); for (const k of [.24, -.02, -.27]) { c = mix(c, BK, band(z, k, .062)); c = mix(c, WH, band(z, k, .045)); } return c; } },
  { n: 48, len: 1.2, schools: 3, spread: 6, h: .24, w: .085, fin: [.02, .1, .85], fin2: [1, .72, .02], dors: .5, eye: .024, y: [8, 22],
    paint: (z, y) => { let c = [.015, .13, .9]; const k = smooth(.12, .3, Math.abs(y - .25 + z * .7)) ; c = mix([.004, .008, .06], c, Math.max(k, smooth(.18, .3, z)));
      return mix(c, [1, .72, .02], smooth(-.26, -.3, z)); } },
  { n: 40, len: 1.1, schools: 4, spread: 4, h: .33, w: .07, fin: [1, .7, .03], fin2: [1, .9, .3], dors: .8, eye: .024, y: [5, 16],
    paint: (z, y) => { let c = mix([1, .72, .02], [1, .95, .7], smooth(.1, -.9, y)); c = mix(c, BK, band(z, .345, .035)); c = mix(c, BK, band(z, -.24, .03)); return c; } },
  { n: 130, len: .85, schools: 3, spread: 8, h: .12, w: .06, fin: [.45, .6, .7], tail: 1.5, dors: .7, eye: .026, y: [14, 32], metal: .85,
    paint: (z, y) => mix([.8, .9, .95], [.06, .22, .38], smooth(.1, .5, y)) },
  { n: 60, len: .8, schools: 4, spread: 4, h: .17, w: .08, fin: [1, .15, .5], fin2: [.6, .1, 1], tail: 1.6, dors: 1.2, eye: .03, y: [4, 13],
    paint: (z, y) => mix([1, .16, .42], [1, .5, .3], smooth(.3, -.5, y)) },
];
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = V(), d = V(), up = V(0, 1, 0), right = V(), u2 = V(), t1 = V();
export class Fishes {
  constructor(scene, world) {
    this.world = world; this.rand = rng(9); this.list = []; this.schools = []; this.meshes = [];
    SPECIES.forEach((sp, si) => {
      const g = model(sp), ph = new Float32Array(sp.n * 2);
      for (let i = 0; i < sp.n; i++) { ph[i * 2] = this.rand() * 6.28; ph[i * 2 + 1] = .85 + this.rand() * .3; }
      g.setAttribute('aPh', new THREE.InstancedBufferAttribute(ph, 2));
      sp.rim = { uRim: { value: new THREE.Color(0, 0, 0) } };
      const m = instances(g, uw(new THREE.MeshPhysicalMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: sp.metal ? .2 : .34,
        metalness: sp.metal || .12, iridescence: sp.big ? 0 : .7, iridescenceIOR: 1.6 }), {
        uniforms: sp.rim, vpars: 'attribute vec2 aPh;',
        vert: `float bk=smoothstep(.35,-.5,position.z);transformed.x+=sin(uTime*${sp.big ? '6.' : '13.'}*aPh.y+aPh.x+position.z*7.)*bk*bk*.13;`,
        fpars: 'uniform vec3 uRim;',
        color: 'float sc=sin(vObj.z*150.+sin(vObj.y*95.)*1.4)*sin(vObj.y*150.);diffuseColor.rgb*=.94+.12*sc;',
        rim: 'outgoingLight+=uRim*pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.);',
      }), sp.n);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.castShadow = true; m.receiveShadow = !!sp.big;
      scene.add(m); this.meshes.push(m);
      const schools = [];
      if (!sp.big) for (let i = 0; i < sp.schools; i++) { const s = { sp, pos: this.spot(sp), to: this.spot(sp), t: 0 }; schools.push(s); this.schools.push(s); }
      for (let i = 0; i < sp.n; i++) {
        const sc = schools[i % schools.length], r = () => (this.rand() * 2 - 1);
        const f = { sp, si, i, school: sc, off: V(r(), r() * .6, r()).multiplyScalar(sp.spread || 0), size: sp.len * (.8 + this.rand() * .45),
          pos: V(), vel: V(r(), 0, r()), alive: true, wait: 0, grow: 1, cool: 0, to: V(), t: 0, ph: this.rand() * 9 };
        f.pos.copy(sc ? sc.pos : this.spot(sp)).add(f.off); f.to.copy(this.spot(sp)); this.list.push(f);
      }
    });
  }
  spot(sp) {
    for (;;) { const x = this.city ? 218 + this.rand() * 144 : (this.rand() - .5) * 230, z = this.city ? -335 + this.rand() * 250 : 40 + this.rand() * 115, h = this.world.height(x, z), y = h + sp.y[0] * .7 + this.rand() * (sp.y[1] - sp.y[0]) * .7;
      if (h < -7) return V(x, Math.min(-1.5, y), z); }
  }
  update(dt, c) {
    const city = zone(c.pos.x, c.pos.z) === CITY; if (city !== !!this.city) { this.city = city; for (const s of this.schools) { s.pos.copy(this.spot(s.sp)); s.t = 0; } for (const f of this.list) f.pos.copy(f.school ? f.school.pos : this.spot(f.sp)).add(f.off); } // the small fish live in the sea that the hero is in
    for (const s of this.schools) {
      s.t -= dt; if (s.t < 0 || s.pos.distanceTo(s.to) < 5) { s.to.copy(this.spot(s.sp)); s.t = 16; }
      s.pos.addScaledVector(d.copy(s.to).sub(s.pos).normalize(), dt * 2.6); s.pos.y = clamp(s.pos.y, this.world.height(s.pos.x, s.pos.z) + 2, -1.5);
    }
    for (const f of this.list) {
      const sp = f.sp, dist = f.pos.distanceTo(c.pos), t = f.ph + c.time; let sped, turn = 2.6;
      t1.copy(f.school.pos).add(f.off); t1.x += Math.sin(t * .7) * 2; t1.y += Math.sin(t * .9 + 2) * 1.1; t1.z += Math.cos(t * .6) * 2;
      d.copy(t1).sub(f.pos); const L = d.length(); sped = clamp(1.2 + L * .5, 1.2, 7); d.multiplyScalar(1 / (L + .01));
      const scare = c.scare; if (dist < scare) { const k = 1 - dist / scare; d.multiplyScalar(1 - k).addScaledVector(t1.copy(f.pos).sub(c.pos).normalize(), k * 1.6).normalize(); sped = 5 + k * 4; turn = 7; }
      d.multiplyScalar(sped); f.vel.lerp(d, damp(turn, dt)); f.pos.addScaledVector(f.vel, dt); f.pos.y = Math.min(-.7, Math.max(f.pos.y, this.world.height(f.pos.x, f.pos.z) + .5));
      // Orient without roll, so the fish always stay upright.
      t1.copy(f.vel).normalize(); right.crossVectors(up, t1).normalize(); u2.crossVectors(t1, right);
      const s = f.size * .62; M.makeBasis(right, u2, t1); Q.setFromRotationMatrix(M); M.compose(f.pos, Q, S.set(s, s, s));
      this.meshes[f.si].setMatrixAt(f.i, M);
    }
    for (const m of this.meshes) m.instanceMatrix.needsUpdate = true;
  }
}
