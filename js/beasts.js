// The animals. Sizes are in metres and follow published estimates; the hero is about 1.3 m tall.
import * as THREE from 'three';
import { tube, skinAt, foil, merge, ball, cone, rod, tint, clamp, lerp, smooth, damp, V, fbm } from './geo.js';
import { uw } from './water.js';
import { Shark } from './shark.js';
import { REX, MEG, CAVE } from './world.js';
import { uphill, pen } from './map.js';

const GUM = [.42, .07, .08], TOOTH = [.95, .92, .8], CLAW = [.12, .1, .08], TAU = Math.PI * 2;
const painter = (c) => (p, s, t, m) => {
  if (m) return GUM;
  let k = smooth(-.75, -.1, s), q = c.belly.map((v, i) => lerp(v, c.mid[i], k)); k = smooth(.05, .85, s); q = q.map((v, i) => lerp(v, c.top[i], k));
  const n = fbm(p[2] * c.f * .6 + 40, p[1] * c.f * .6 + p[0] * c.f * .3 + 40);
  const w = c.pat === 'stripe' ? smooth(.15, .5, Math.sin(p[2] * c.f * 2.4 + Math.sin(p[1] * c.f + p[0] * c.f) * .9)) * smooth(-.3, .3, s) : c.pat === 'spot' ? smooth(.53, .6, n) * smooth(-.5, 0, s) : 0;
  q = q.map((v, i) => lerp(v, c.mark[i], w * .8)); const g = .82 + n * .36; return q.map((v) => v * g);
};
const eye = (s, e, c = [.95, .62, .08]) => { const [x, y, z, r] = e; return [ball(r * 1.28, s * x * .95, y + r * .12, z, [.05, .045, .04], 12), ball(r, s * (x + r * .2), y, z + r * .12, c, 12), ball(r * .55, s * (x + r * .74), y, z + r * .28, [.004, .004, .006], 10), ball(r * .2, s * (x + r * 1.16), y + r * .32, z + r * .42, [3, 3, 3], 6)]; };
const both = (f) => [-1, 1].flatMap(f);
const horn = (pts, r, c = [.86, .8, .66]) => { const l = []; for (let i = 0; i < pts.length - 1; i++) { const a = i / (pts.length - 1), b = (i + 1) / (pts.length - 1); l.push(rod(V(...pts[i]), V(...pts[i + 1]), r * (1 - a * .92), r * (1 - b * .92), c.map((v) => v * (1 - a * .45)), 10)); } return l; };

const REXBODY = [[2.9, 3.7, .45, .55], [2, 3.55, .85, 1], [.8, 3.4, 1, 1.15], [-.4, 3.4, .85, 1], [-1.8, 3.45, .6, .75], [-4, 3.5, .36, .45], [-6.2, 3.55, .16, .2], [-7.6, 3.5, .03, .04]];
const REXNECK = [[0, 0, .6, .75], [.7, .45, .48, .6], [1.2, .95, .45, .55], [1.7, 1.12, .56, .62], [2.3, 1.1, .53, .55], [3, 1, .36, .42], [3.5, .94, .26, .3], [3.68, .9, .06, .1]];
const REXJAW = [[0, 0, .46, .24], [.9, -.05, .35, .22], [1.7, -.02, .22, .14], [1.88, .01, .05, .05]];
const biped = (H, x, o = {}) => ({ x, z: 0, H, L: [.36, .36, .28], A: [-.55, 1.05, -.75], r: [.42, .2, .11, .1], fh: .06, toes: 3, foot: .34, ...o });
const T = (n, z0, z1, x0, x1, y, h, r, dir) => both((s) => Array.from({ length: n }, (_, i) => { const k = i / (n - 1); return cone(r, h * (.65 + .5 * ((i * 7) % 3) / 2), V(s * lerp(x0, x1, k), y, lerp(z0, z1, k)), V(0, dir, .08), TOOTH, 5); }));

export const SPECIES = {
  triceratops: { name: 'Triceratops', kind: 'land', fact: 'It had three horns. It ate tough plants with hundreds of teeth.', len: 8.5, rad: 1.25, sp: 2.2, run: 15, feeds: 2, ride: [3.15, .1], roar: .8, home: [-34, -48], n: 3,
    c: { top: [.3, .22, .13], mid: [.47, .33, .17], belly: [.72, .6, .42], mark: [.16, .1, .07], pat: 'spot', f: 1.1 },
    body: [[1.9, 1.75, .6, .72], [1, 1.88, 1, 1.05], [-.3, 2.02, 1.22, 1.2], [-1.6, 1.95, .95, 1], [-2.7, 1.6, .45, .5], [-4, 1.1, .2, .22], [-5, .8, .04, .04]],
    neck: { at: [1.85, 1.7], keys: [[0, 0, .62, .75], [.7, -.05, .6, .7], [1.4, -.15, .48, .55], [2, -.4, .27, .36], [2.4, -.72, .06, .14]] }, eye: [.5, .12, 1.3, .085],
    legs: both((s) => [{ x: s * .72, z: -.7, H: 1.9, L: [.5, .5], A: [-.25, .38], r: [.5, .28, .22], fh: .2, toes: 3, foot: .32 }, { x: s * .72, z: 1.25, H: 1.65, L: [.5, .5], A: [.22, -.3], r: [.4, .24, .2], fh: .18, toes: 3, foot: .3 }]),
    extra: (N, pt) => { const f = new THREE.SphereGeometry(1, 44, 26), p = f.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getY(i), p.getX(i)), e = Math.hypot(p.getX(i), p.getY(i)); p.setXYZ(i, p.getX(i) * 1.42 * (1 + .045 * Math.cos(a * 18) * smooth(.75, 1, e)), p.getY(i) * 1.32 * (1 + .045 * Math.cos(a * 18) * smooth(.75, 1, e)), p.getZ(i) * .13 - (1 - e * e) * .1 + e * e * .16); } f.computeVertexNormals();
      N.push(tint(f, (x, y, z) => { const e = Math.hypot(x / 1.42, y / 1.32), a = Math.atan2(y, Math.abs(x)); const b = smooth(.32, .06, Math.hypot(e - .66, (a - .9) * .5)); return z > -.02 ? [0, 1, 2].map((i) => lerp(lerp([.5, .34, .17][i], [.85, .24, .07][i], b), [.75, .62, .42][i], smooth(.86, 1, e))) : [.36, .25, .14]; }).rotateX(-.62).translate(0, .82, .32));
      N.push(...both((s) => horn([[s * .3, .3, 1.35], [s * .37, .72, 1.72], [s * .4, 1.02, 2.2], [s * .36, 1.2, 2.75]], .15)), ...horn([[0, -.02, 1.95], [0, .22, 2.12], [0, .5, 2.2]], .12)); } },
  parasaurolophus: { name: 'Parasaurolophus', kind: 'land', fact: 'Its long crest was hollow. It could toot like a trumpet.', len: 9, rad: 1, sp: 2.6, run: 18, feeds: 2, ride: [3.35, .2], roar: 1.5, home: [22, -52], n: 3,
    c: { top: [.1, .24, .2], mid: [.24, .42, .27], belly: [.8, .74, .5], mark: [.05, .12, .13], pat: 'stripe', f: 1 },
    body: [[2.2, 2.2, .45, .6], [1.2, 2.32, .76, .95], [0, 2.45, .85, 1.05], [-1.4, 2.4, .6, .82], [-3, 2.3, .32, .52], [-4.8, 2.2, .15, .28], [-6, 2.15, .03, .05]],
    neck: { at: [2.45, 1.9], keys: [[0, 0, .42, .54], [.7, .5, .32, .42], [1.2, 1.05, .28, .34], [1.6, 1.28, .29, .3], [2.1, 1.12, .2, .24], [2.55, .94, .21, .1], [2.74, .88, .1, .04]] }, eye: [.25, 1.38, 1.62, .075],
    legs: both((s) => [biped(2.25, s * .5, { r: [.42, .22, .13, .12] }), { x: s * .48, z: 1.5, H: 1.95, L: [.5, .5], A: [.2, -.3], r: [.24, .13, .1], fh: .08, toes: 3, foot: .2 }]),
    extra: (N) => N.push(tube([[2, 1.33, .1, .12], [1.3, 1.68, .13, .17], [.6, 1.98, .12, .16], [-.1, 2.14, .08, .11], [-.3, 2.14, .02, .03]], { rows: 26, seg: 14, paint: (p, s, t) => { const k = smooth(.2, .7, Math.sin(t * 16)); return [lerp(.82, .15, k), lerp(.2, .25, k), lerp(.08, .3, k)]; } })) },
  ankylosaurus: { name: 'Ankylosaurus', kind: 'land', fact: 'It wore bony armour. Its tail had a heavy club on the end.', len: 7, rad: 1.35, sp: 1.6, run: 13, feeds: 2, ride: [2.15, -.1], roar: .7, home: [-72, -62], n: 2,
    c: { top: [.27, .2, .11], mid: [.44, .33, .18], belly: [.66, .55, .38], mark: [.15, .1, .06], pat: 'spot', f: 1.4 },
    body: [[1.6, 1.05, .7, .45], [.8, 1.25, 1.15, .66], [-.4, 1.35, 1.38, .76], [-1.5, 1.25, 1, .6], [-2.6, 1.05, .4, .35], [-3.9, .95, .18, .18], [-4.7, .95, .13, .13]],
    neck: { at: [1.12, 1.5], keys: [[0, 0, .5, .4], [.5, -.05, .47, .37], [.95, -.1, .46, .34], [1.35, -.2, .3, .23], [1.52, -.26, .1, .1]] }, eye: [.42, .02, 1.02, .055],
    legs: both((s) => [{ x: s * .82, z: -1, H: 1.12, L: [.5, .5], A: [-.2, .3], r: [.36, .22, .18], fh: .15, toes: 3, foot: .24 }, { x: s * .85, z: .9, H: 1.05, L: [.5, .5], A: [.2, -.3], r: [.33, .21, .17], fh: .15, toes: 3, foot: .24 }]),
    extra: (N, pt, B, o) => { for (let r = 0; r < 7; r++) for (let i = 0; i < 9; i++) { const z = 1.4 - i * .42, a = lerp(.12, Math.PI - .12, r / 6), q = skinAt(o.body, z, a), k = i / 8; B.push(cone(.17 * (1.2 - k * .5), (r === 0 || r === 6 ? .42 : .17) * (1.2 - k * .4), q, V(Math.cos(a), Math.max(.15, Math.sin(a)), -.25), [.74, .63, .44], 7)); }
      B.push(tint(new THREE.SphereGeometry(1, 16, 10).scale(.42, .24, .36).translate(.2, .95, -4.95), .55, .44, .28), tint(new THREE.SphereGeometry(1, 16, 10).scale(.42, .24, .36).translate(-.2, .95, -4.95), .55, .44, .28)); N.push(...both((s) => [cone(.13, .36, V(s * .38, .18, .72), V(s, .5, -.6), TOOTH, 7), cone(.13, .32, V(s * .4, -.25, .75), V(s, -.35, -.5), TOOTH, 7)])); } },
  pachycephalosaurus: { name: 'Pachycephalosaurus', kind: 'land', fact: 'The bone on top of its head was as thick as a big book.', len: 4.5, rad: .55, sp: 3, run: 17, feeds: 1, ride: [1.9, .1], roar: 1.7, home: [2, -86], n: 3,
    c: { top: [.36, .12, .06], mid: [.55, .27, .11], belly: [.86, .72, .5], mark: [.15, .05, .05], pat: 'stripe', f: 2 },
    body: [[1.1, 1.55, .22, .27], [.6, 1.5, .37, .42], [-.1, 1.45, .4, .45], [-.8, 1.42, .27, .3], [-1.8, 1.4, .12, .14], [-2.7, 1.4, .02, .02]],
    neck: { at: [1.6, .9], keys: [[0, 0, .22, .27], [.35, .35, .17, .2], [.6, .62, .21, .22], [.85, .62, .18, .19], [1.1, .54, .1, .1], [1.2, .5, .03, .03]] }, eye: [.17, .68, .84, .05],
    legs: both((s) => [biped(1.35, s * .25, { r: [.24, .11, .06, .06], fh: .04, foot: .22 }), { arm: 1, x: s * .24, z: .85, H: 1.38, L: [.5, .5], A: [.35, -1.1], r: [.08, .05, .03], fh: 0, toes: 0, foot: 0, len: .55 }]),
    extra: (N) => { N.push(tint(new THREE.SphereGeometry(1, 22, 16).scale(.2, .21, .25).translate(0, .81, .66), .85, .5, .2)); for (let i = 0; i < 12; i++) { const a = lerp(-.3, Math.PI + .3, i / 11); N.push(cone(.035, .09, V(Math.cos(a) * .19, .74, .62 - Math.sin(a) * .24), V(Math.cos(a), .3, -Math.sin(a)), TOOTH, 5)); } } },
  alamosaurus: { name: 'Alamosaurus', kind: 'land', fact: 'It was as long as two buses. It could eat from the tops of trees.', len: 23, rad: 2, sp: 1.8, run: 13, feeds: 3, ride: [5.95, 1.4], roar: .45, home: [-12, -122], n: 2,
    c: { top: [.24, .25, .27], mid: [.4, .39, .38], belly: [.72, .67, .58], mark: [.16, .17, .2], pat: 'spot', f: .5 },
    body: [[3.6, 4.2, .9, 1.1], [2.2, 4.2, 1.5, 1.7], [0, 4.1, 1.78, 1.9], [-2.4, 4, 1.35, 1.5], [-4.5, 3.8, .75, .85], [-8, 3.2, .35, .4], [-12, 2.6, .12, .14], [-14.5, 2.3, .03, .03]],
    neck: { at: [4.6, 3], keys: [[0, 0, .95, 1.1], [1.8, 1.3, .6, .72], [3.6, 3.4, .46, .52], [5.2, 5.6, .38, .42], [6.3, 6.95, .35, .38], [7, 7.3, .43, .42], [7.7, 7.2, .37, .3], [8.3, 7, .24, .18], [8.55, 6.92, .05, .05]] }, eye: [.39, 7.42, 7.05, .08],
    legs: both((s) => [{ x: s * 1, z: -1.4, H: 3.7, L: [.5, .5], A: [-.12, .2], r: [.72, .42, .36], fh: .35, toes: 4, foot: .45 }, { x: s * 1, z: 2.1, H: 3.8, L: [.5, .5], A: [.1, -.16], r: [.62, .38, .33], fh: .35, toes: 4, foot: .4 }]) },
  velociraptor: { name: 'Velociraptor', kind: 'land', fact: 'It was only as big as a turkey, and it had feathers.', len: 2.4, rad: .4, sp: 3.4, run: 19, feeds: 1, ride: [1, .02], roar: 2.4, home: [40, -36], n: 4, hunt: 15, lunge: 13, hero: .5, follow: 1,
    k: 1.25, c: { top: [.25, .13, .07], mid: [.5, .3, .14], belly: [.9, .82, .66], mark: [.09, .05, .05], pat: 'stripe', f: 5 },
    body: [[.5, .68, .09, .11], [.25, .64, .14, .17], [-.05, .6, .14, .16], [-.35, .62, .08, .09], [-.8, .66, .035, .04], [-1.25, .7, .01, .01]],
    neck: { at: [.7, .42], keys: [[0, 0, .09, .11], [.14, .2, .065, .08], [.24, .32, .07, .075], [.38, .34, .055, .055], [.55, .3, .03, .035], [.62, .28, .01, .015]], lip: [.3, .315] }, jaw: { at: [.305, .26], keys: [[0, 0, .05, .025], [.2, -.01, .03, .02], [.33, -.01, .008, .01]] }, eye: [.055, .355, .37, .02],
    legs: both((s) => [biped(.6, s * .1, { r: [.1, .045, .022, .02], fh: .02, foot: .1 }), { arm: 1, x: s * .1, z: .36, H: .62, L: [.5, .5], A: [.5, -1.5], r: [.035, .022, .012], fh: 0, toes: 0, foot: 0, len: .34 }]),
    extra: (N, pt, B) => { const F = [.18, .08, .05], G = [.85, .5, .18]; for (const s of [-1, 1]) for (let i = 0; i < 6; i++) B.push(foil([s * .1, .56 - i * .012, .34 - i * .03], [s * .1, .54 - i * .012, .3 - i * .03], [s * (.3 + i * .008), .5 - i * .035, .12 - i * .075], [s * .27, .49 - i * .035, .08 - i * .075], .004, [0, 1, 0], F, G, .2)); for (let i = -4; i <= 4; i++) B.push(foil([0, .67, -.8 - Math.abs(i) * .02], [0, .67, -.88], [i * .055, .7, -1.45 + Math.abs(i) * .05], [i * .06, .7, -1.5 + Math.abs(i) * .05], .004, [0, 1, 0], F, G, .1)); for (let i = 0; i < 6; i++) N.push(cone(.016, .13, V(0, .39 - i * .035, .27 - i * .035), V(0, .7, -1), G, 4)); } },
  trex: { name: 'Tyrannosaurus rex', kind: 'land', boss: 1, fact: 'T. rex had the strongest bite of any land animal, ever.', len: 12, rad: 1.35, sp: 3, run: 17, feeds: 3, ride: [4.45, 1], roar: .55, home: [REX.x, REX.z], n: 1, hunt: 27, lunge: 21, hero: 1.6,
    c: { top: [.17, .11, .06], mid: [.38, .24, .12], belly: [.74, .6, .42], mark: [.07, .04, .03], pat: 'stripe', f: .8 }, body: REXBODY, neck: { at: [3.85, 2.4], keys: REXNECK, lip: [1.35, .86] }, jaw: { at: [.74, 1.62], keys: REXJAW }, eye: [.47, 1.42, 1.98, .085],
    legs: both((s) => [biped(3.3, s * .72, { r: [.85, .42, .22, .2], fh: .15, foot: .7 }), { arm: 1, x: s * .62, z: 2.3, H: 3.15, L: [.5, .5], A: [.3, -1.2], r: [.17, .1, .06], fh: 0, toes: 0, foot: 0, len: .85 }]),
    extra: (N, pt, B, o, J) => { N.push(...T(10, 1.95, 3.5, .5, .16, .9, .25, .055, -1), ...both((s) => [tint(new THREE.SphereGeometry(1, 14, 10).scale(.1, .075, .3).rotateX(.1).translate(s * .39, 1.56, 1.98), .2, .13, .07)])); J.push(...T(9, .55, 1.72, .36, .13, .08, .2, .05, 1)); } },
  carnotaurus: { name: 'Carnotaurus', kind: 'land', home: [-98, -96], n: 1, hunt: 19, lunge: 17, hero: 1.2, fact: 'It had two bull horns. It was one of the fastest big hunters.', len: 8, rad: .95, sp: 3, run: 23, feeds: 2, ride: [4.4, 1], k: .68, roar: .8,
    c: { top: [.35, .06, .03], mid: [.56, .16, .07], belly: [.84, .62, .4], mark: [.1, .03, .03], pat: 'spot', f: .9 }, body: REXBODY.map(([z, y, w, h]) => [z, y, w * .8, h * .82]), neck: { at: [3.85, 2.4], keys: [[0, 0, .5, .62], [.7, .55, .4, .5], [1.2, 1.1, .4, .5], [1.6, 1.3, .48, .62], [2.1, 1.25, .42, .58], [2.6, 1.1, .3, .46], [2.85, 1, .06, .14]], lip: [1.35, .98] }, jaw: { at: [.86, 1.42], keys: REXJAW.map(([z, y, w, h]) => [z * .75, y, w * .85, h * .8]) }, eye: [.42, 1.52, 1.85, .08],
    legs: both((s) => [biped(3.3, s * .6, { r: [.72, .34, .18, .16], fh: .14, foot: .6 }), { arm: 1, x: s * .55, z: 2.3, H: 3.15, L: [.5, .5], A: [.2, -.5], r: [.13, .08, .05], fh: 0, toes: 0, foot: 0, len: .5 }]),
    extra: (N, pt, B, o, J) => { N.push(...both((s) => horn([[s * .3, 1.75, 1.8], [s * .52, 1.98, 1.86], [s * .68, 2.25, 1.95]], .16, [.3, .22, .16])), ...T(8, 1.75, 2.7, .42, .2, 1, .17, .04, -1)); J.push(...T(7, .5, 1.3, .3, .12, .06, .13, .035, 1)); } },
  spinosaurus: { name: 'Spinosaurus', kind: 'land', wade: 1, home: [-84, -20], n: 1, fact: 'It had a sail on its back and caught fish. It lived before T. rex.', len: 14, rad: 1.2, sp: 2.6, run: 18, feeds: 2, ride: [3.9, 2.45], roar: .6,
    c: { top: [.08, .17, .2], mid: [.18, .34, .34], belly: [.78, .7, .5], mark: [.72, .3, .07], pat: 'stripe', f: .8 }, body: [[3.4, 3.1, .4, .5], [2.3, 3, .75, .9], [.9, 2.9, .9, 1.05], [-.6, 2.8, .75, .9], [-2.2, 2.75, .5, .7], [-4.6, 2.7, .24, .55], [-6.8, 2.7, .1, .4], [-8, 2.7, .02, .1]],
    neck: { at: [3.2, 3], keys: [[0, 0, .45, .58], [.8, .5, .34, .42], [1.4, .95, .33, .38], [1.9, 1.05, .34, .36], [2.6, .9, .22, .24], [3.4, .74, .13, .15], [3.95, .68, .15, .13], [4.1, .66, .04, .05]], lip: [1.8, .76] }, jaw: { at: [.72, 1.75], keys: [[0, 0, .29, .17], [1, -.04, .18, .13], [2, -.05, .13, .1], [2.32, -.04, .03, .04]] }, eye: [.3, 1.22, 2.05, .065],
    legs: both((s) => [biped(2.7, s * .6, { r: [.62, .32, .18, .16], fh: .12, foot: .5 }), { arm: 1, x: s * .55, z: 2.6, H: 2.75, L: [.5, .5], A: [.3, -.9], r: [.2, .13, .08], fh: 0, toes: 0, foot: 0, len: 1.4 }]),
    extra: (N, pt, B, o, J) => { const g = new THREE.PlaneGeometry(1, 1, 44, 12), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) + .5, v = p.getY(i) + .5, z = 2.2 - u * 5, y0 = skinAt(o.body, z, Math.PI / 2).y - .1, h = 1.75 * Math.pow(Math.sin(Math.min(1, u * 1.02) * Math.PI), .55) * (1 + .03 * Math.cos(u * 88)); p.setXYZ(i, Math.sin(u * 88) * .02 * v, y0 + v * h, z - v * .25); } g.computeVertexNormals(); B.push(tint(g, (x, y, z) => { const k = smooth(.2, .6, Math.sin(z * 3.2 + y)), e = smooth(3.8, 5.3, y); return [lerp(.1, .85, k * .6 + e * .4), lerp(.24, .33, k), lerp(.26, .07, k)]; })); N.push(...T(12, 1.95, 3.95, .28, .1, .74, .16, .035, -1)); J.push(...T(10, .3, 2.1, .24, .08, .06, .14, .03, 1)); } },
  quetzalcoatlus: { name: 'Quetzalcoatlus', kind: 'air', fact: 'It was a flying reptile, not a dinosaur. It was as wide as a small plane.', len: 5, rad: .8, sp: 9, run: 24, feeds: 2, ride: [.42, 0], roar: 1.9, home: [8, -8], n: 2,
    c: { top: [.3, .2, .12], mid: [.62, .46, .3], belly: [.93, .87, .75], mark: [.12, .08, .07], pat: 'spot', f: 2.5 }, body: [[.7, 0, .16, .2], [.2, 0, .3, .34], [-.5, 0, .22, .24], [-1, 0, .05, .06]],
    neck: { at: [.02, .55], keys: [[0, 0, .17, .19], [.9, .35, .11, .13], [1.7, .6, .12, .14], [2.1, .64, .14, .18], [3, .52, .055, .075], [3.8, .43, .01, .01]] }, eye: [.12, .7, 2.12, .04], legs: [], extra: (N) => N.push(foil([0, .75, 2.4], [0, .7, 1.8], [0, 1.25, 1.55], [0, 1.15, 1.4], .02, [1, 0, 0], [.9, .2, .08], [1, .65, .1], .3)), wings: 1 },
  elasmosaurus: { name: 'Elasmosaurus', kind: 'sea', fact: 'More than half of its body was neck. It was a sea reptile, not a dinosaur.', len: 11, rad: 1, sp: 3, run: 17, feeds: 2, ride: [.75, .1], roar: 1.1, home: [26, 74], n: 2, depth: -7,
    c: { top: [.05, .17, .25], mid: [.15, .36, .42], belly: [.86, .88, .8], mark: [.03, .09, .16], pat: 'spot', f: 1 }, body: [[1.4, 0, .5, .45], [.5, 0, .97, .7], [-.6, 0, .95, .7], [-1.7, 0, .5, .42], [-2.8, 0, .18, .18], [-3.7, 0, .03, .05]],
    neck: { at: [0, 1.1], keys: [[0, 0, .52, .46], [1.5, .1, .27, .27], [3.5, .32, .18, .19], [5, .5, .16, .17], [5.5, .55, .21, .19], [6, .5, .16, .11], [6.35, .47, .04, .03]] }, eye: [.17, .65, 5.55, .05], legs: [], flip: [[.8, -.2, .7, 2, .6], [.6, -.2, -1.1, 1.6, .5]] },
  archelon: { name: 'Archelon', kind: 'sea', fact: 'This sea turtle was as big as a car.', len: 4.6, rad: 1.2, sp: 2, run: 14, feeds: 1, ride: [.62, 0], roar: 1.3, home: [-34, 58], n: 3, depth: -5,
    c: { top: [.13, .2, .1], mid: [.32, .36, .19], belly: [.88, .82, .6], mark: [.05, .09, .05], pat: 'spot', f: 2.6 }, body: [[1.35, 0, .5, .2], [.9, 0, 1.12, .44], [0, 0, 1.38, .56], [-1, 0, .92, .38], [-1.6, 0, .2, .12]],
    neck: { at: [0, 1.15], keys: [[0, 0, .32, .26], [.6, .05, .3, .27], [1, 0, .21, .2], [1.32, -.14, .04, .08]] }, eye: [.23, .1, .82, .055], legs: [], flip: [[.95, -.05, .8, 2, .55], [.7, -.05, -1.1, .9, .5]], extra: (N, pt, B, o) => { for (let i = 0; i < 9; i++) B.push(cone(.14, .13, skinAt(o.body, .9 - i * .26, Math.PI / 2).add(V(0, -.03, 0)), V(0, 1, -.4), [.45, .42, .22], 6)); } },
  xiphactinus: { name: 'Xiphactinus', kind: 'sea', fact: 'This giant fish swallowed other big fish whole.', len: 5, rad: .6, sp: 5, run: 21, feeds: 1, ride: [.68, .1], roar: 1.8, home: [-10, 84], n: 3, depth: -10,
    c: { top: [.04, .13, .24], mid: [.42, .54, .6], belly: [.9, .93, .93], mark: [.2, .32, .4], pat: 'spot', f: 3 }, body: [[1.6, 0, .28, .48], [.6, 0, .36, .64], [-.8, 0, .25, .45], [-1.9, 0, .08, .16], [-2.1, 0, .03, .15]],
    neck: { at: [0, 1.4], keys: [[0, 0, .3, .52], [.5, .06, .26, .4], [.9, .14, .17, .22], [1.08, .18, .06, .08]], lip: [.35, .02] }, jaw: { at: [-.08, .3], keys: [[0, 0, .2, .26], [.4, .04, .17, .2], [.78, .16, .06, .08]] }, eye: [.24, .2, .5, .075], legs: [], flip: [[.24, -.3, .9, .7, .2]], sharky: 1,
    extra: (N, pt, B, o, J) => { const f = [.06, .16, .26]; B.push(foil([0, .05, -1.95], [0, -.05, -2.1], [0, 1.15, -2.9], [0, 1, -2.98], .03, [1, 0, 0], f), foil([0, -.05, -1.95], [0, .05, -2.1], [0, -1.15, -2.9], [0, -1, -2.98], .03, [1, 0, 0], f), foil([0, .4, -.7], [0, .3, -1.2], [0, .85, -1.15], [0, .75, -1.25], .02, [1, 0, 0], f)); N.push(...T(5, .6, 1.02, .2, .07, .06, .16, .025, -1)); J.push(...T(5, .3, .74, .15, .05, .12, .2, .025, 1)); } },
  mosasaurus: { name: 'Mosasaurus', kind: 'sea', fact: 'It was a giant swimming lizard, and a cousin of snakes.', len: 13.5, rad: 1.15, sp: 4, run: 20, feeds: 2, ride: [1.1, .4], roar: .6, home: [84, 118], n: 1, depth: -14, hunt: 24, lunge: 20, hero: 1.7,
    c: { top: [.03, .12, .17], mid: [.1, .27, .32], belly: [.86, .86, .76], mark: [.02, .06, .09], pat: 'stripe', f: .8 }, body: [[3, 0, .7, .7], [1.5, 0, 1.05, 1], [-.5, 0, 1.1, 1], [-3, 0, .7, .72], [-5.5, 0, .32, .45], [-8, -.15, .12, .3], [-9.3, -.5, .03, .1]],
    neck: { at: [0, 2.6], keys: [[0, 0, .75, .72], [1, .05, .64, .62], [2, .05, .52, .42], [3, 0, .32, .26], [3.75, -.05, .1, .12]], lip: [.95, -.12] }, jaw: { at: [-.2, .95], keys: [[0, 0, .56, .3], [1.2, 0, .4, .22], [2.4, .04, .2, .14], [2.75, .07, .05, .05]] }, eye: [.56, .3, 1.5, .1], legs: [], flip: [[.95, -.4, 1.6, 1.9, .6], [.7, -.4, -2.4, 1.3, .5]],
    extra: (N, pt, B, o, J) => { const f = [.04, .14, .2]; B.push(foil([0, .05, -6.8], [0, -.2, -8.6], [0, 1, -8.6], [0, .85, -8.85], .05, [1, 0, 0], f), foil([0, -.2, -7.2], [0, -.55, -9.1], [0, -1.7, -10], [0, -1.6, -10.2], .05, [1, 0, 0], f)); N.push(...T(11, 1.35, 3.6, .5, .14, -.08, .24, .06, -1)); J.push(...T(10, .5, 2.6, .44, .1, .06, .22, .055, 1)); } },
  cretoxyrhina: { name: 'Cretoxyrhina', kind: 'sea', shark: { top: [.13, .15, .17], mid: [.32, .33, .33] }, fact: 'This real shark swam with the sea reptiles. Its teeth sliced like knives.', len: 7, rad: .85, sp: 5, run: 24, feeds: 2, ride: [.88, .3], roar: .9, home: [-92, 84], n: 2, depth: -11, hunt: 22, lunge: 23, hero: 1.1 },
  megalodon: { name: 'Megalodon', kind: 'sea', boss: 1, shark: { top: [.1, .13, .16], mid: [.24, .29, .32], belly: [.8, .82, .8] }, wide: 1.25, fact: 'The biggest shark ever! It really lived long after the dinosaurs. It time travelled here for you.', len: 16, rad: 2.1, sp: 5, run: 29, feeds: 4, ride: [2.35, 1.1], roar: .38, home: [MEG.x, MEG.z], n: 1, depth: -15, hunt: 38, lunge: 30, hero: 2.7 },
};
export const BABY = 'kitosaurus', KEYS = Object.keys(SPECIES), GENTLE = KEYS.filter((k) => !SPECIES[k].hunt);

// The secret friend is not in KEYS, so it does not count towards the 16 in the book. It walks, swims and flies.
SPECIES[BABY] = { name: 'Kitosaurus', kind: 'air', all: 1, fact: 'Nobody has ever seen one before! It can run, swim and fly.', len: 5.4, rad: .95, sp: 4, run: 27, feeds: 3, ride: [1.95, .1], roar: 1.5, home: [CAVE.x, CAVE.z + 9], n: 0,
  c: { top: [.1, .22, .72], mid: [.12, .62, .78], belly: [1, .82, .42], mark: [.95, .28, .55], pat: 'spot', f: 2 }, body: [[1.3, 1.3, .4, .5], [.6, 1.36, .66, .74], [-.4, 1.34, .7, .76], [-1.3, 1.22, .42, .48], [-2.3, 1.05, .2, .24], [-3.4, 1.05, .03, .04]],
  neck: { at: [1.5, 1.05], keys: [[0, 0, .38, .46], [.35, .5, .29, .34], [.55, .95, .4, .42], [.95, 1.02, .42, .4], [1.35, .88, .27, .26], [1.62, .82, .06, .07]] }, eye: [.35, 1.12, .98, .12], wings: 1, wingAt: [.42, 1.85, .35], wingK: .62, wingC: [[.95, .45, .7], [1, .75, .35], [.16, .3, .75]],
  legs: both((s) => [{ x: s * .42, z: -.75, H: 1.25, L: [.5, .5], A: [-.25, .38], r: [.36, .2, .16], fh: .12, toes: 3, foot: .24 }, { x: s * .4, z: .85, H: 1.2, L: [.5, .5], A: [.22, -.3], r: [.28, .17, .14], fh: .12, toes: 3, foot: .22 }]),
  extra: (N, pt, B, o) => { const g = [1.3, .85, .2]; N.push(...both((s) => horn([[s * .2, 1.32, .72], [s * .3, 1.62, .62], [s * .3, 1.86, .42]], .085, g)), foil([0, 1.35, .95], [0, 1.2, .45], [0, 1.85, .5], [0, 1.6, .15], .03, [1, 0, 0], [.95, .28, .55], [1, .8, .3], .3)); for (let i = 0; i < 9; i++) { const q = skinAt(o.body, .5 - i * .42, Math.PI / 2); if (i !== 1 && i !== 2) B.push(cone(.1 * (1.2 - i * .09), .34 * (1.2 - i * .08), q.add(V(0, -.04, 0)), V(0, 1, -.5), i % 2 ? g : [.95, .28, .55], 6)); } B.push(tint(new THREE.OctahedronGeometry(.24, 0).scale(.45, 1, 1.5).translate(0, 1.07, -3.5), 1, .75, .3)); } };
const VP = 'uniform float uPh,uAmp,uZ,uK;', SWAY = '{float b=max(0.,uZ-position.z);transformed.x+=sin(uPh+position.z*uK)*uAmp*b*b;}';
const FP = 'uniform float uHappy,uHit,uS;';
const cache = {};
function models(key) {
  if (cache[key]) return cache[key]; const o = SPECIES[key], pt = painter(o.c), B = [], N = [], J = [];
  // The front of the body and the root of the neck each taper inside the other. At equal radius the two skins would flicker.
  const [f, ...rest] = o.body, n0 = o.neck.keys[0], front = [[f[0], f[1], f[2] * .6, f[3] * .6], ...rest], root = [[n0[0] - n0[2] * .55, n0[1], n0[2] * .55, n0[3] * .55], ...o.neck.keys];
  B.push(tube(front, { rows: 90, seg: 34, paint: pt }));
  const lip = o.neck.lip, mod = lip ? (p) => { if (p[2] > lip[0] && p[1] < lip[1]) { p[1] = lip[1]; return 1; } return 0; } : null;
  N.push(tube(root, { rows: 80, seg: 30, paint: pt, mod })); if (o.eye) N.push(...both((s) => eye(s, o.eye)));
  if (o.jaw) J.push(tube(o.jaw.keys, { rows: 26, seg: 22, paint: (p, s, t, m) => (m ? [.5, .1, .1] : pt(p, Math.min(s, -.3), t, 0)), mod: (p) => { if (p[1] > .05) { p[1] = .05 - (1 - Math.min(1, Math.abs(p[0]) / .3)) * .03; return 1; } return 0; } }));
  o.extra?.(N, pt, B, o, J);
  const legs = o.legs.map((g) => { const drop = g.A.map((_, i) => Math.cos(g.A.slice(0, i + 1).reduce((a, b) => a + b, 0))), sum = g.L.reduce((a, l, i) => a + l * drop[i], 0), f = g.arm ? g.len : (g.H - g.fh) / sum;
    const seg = g.L.map((l, i) => { l *= f; const a = g.r[i], b = g.r[i + 1]; return { l, g: merge([tube([[0, a * .8, a * .45, a * .45], [0, a * .3, a * .8, a * .9], [0, -l * .25, a * .95, a * 1.1], [0, -l * .65, lerp(a, b, .65), lerp(a, b, .65)], [0, -l, b, b * 1.05], [0, -l - b * .6, b * .5, b * .5]], { rows: 20, seg: 16, paint: (p) => pt([p[0], p[1] + 2, p[2]], -.05, 0, 0) })]) }; });
    const ft = [], w = g.r[g.r.length - 1]; if (g.foot) { ft.push(tint(new THREE.SphereGeometry(1, 14, 10).scale(w * 1.25, Math.max(g.fh, .02) * 1.1, w * 1.35).translate(0, 0, 0), ...o.c.mid)); for (let i = 0; i < g.toes; i++) { const a = (i / (g.toes - 1) - .5) * 1.25, d = V(Math.sin(a), -.06, Math.cos(a)), e = d.clone().multiplyScalar(g.foot); e.y = -g.fh * .55; ft.push(rod(V(0, -g.fh * .2, 0), e, w * .55, w * .36, o.c.mid, 8), cone(w * .3, g.foot * .4, e, V(d.x, -.22, d.z), CLAW, 6)); } }
    if (g.arm) for (const a of [-.35, .35]) ft.push(rod(V(0, w, 0), V(a * w * 2.4, -w * 1.3, w * .8), w * .5, w * .32, o.c.mid, 7), cone(w * .3, w * 2, V(a * w * 2.4, -w * 1.3, w * .8), V(a * .4, -1, .5), CLAW, 6));
    return { ...g, seg, ft: ft.length ? merge(ft) : null }; });
  const flips = (o.flip || []).flatMap(([x, y, z, L, w]) => both((s) => ({ s, at: V(s * x, y, z), g: foil([0, 0, w * .5], [0, 0, -w * .5], [s * L, 0, -w * .75], [s * L * .94, 0, -w * 1.05], .09, [0, 1, 0], o.c.mid, o.c.top, .45) })));
  let wing = null; if (o.wings) { const [w, W2, e] = o.wingC || [[.72, .5, .33], [.72, .5, .33], [.4, .22, .14]]; wing = [-1, 1].map((s) => ({ s, a: merge([foil([0, 0, .5], [0, -.02, -1], [s * 2.3, 0, .75], [s * 2.3, 0, -.55], .02, [0, 1, 0], w, W2, .05), rod(V(0, 0, .5), V(s * 2.3, 0, .75), .1, .06, e, 8)]), b: merge([foil([0, 0, .75], [0, 0, -.55], [s * 3.4, 0, -.35], [s * 3.2, 0, -.5], .015, [0, 1, 0], W2, o.wingC ? w : e, .5), rod(V(0, 0, .75), V(s * 1.9, 0, .55), .06, .04, e, 7), rod(V(s * 1.9, 0, .55), V(s * 3.4, 0, -.35), .04, .012, e, 7)]) })); }
  return cache[key] = { B: merge(B), N: merge(N), J: J.length ? merge(J) : null, legs, flips, wing };
}

export class Beast {
  constructor(scene, key, pos, i = 0) {
    const o = this.o = SPECIES[key]; this.key = key; this.k = o.k || 1; this.root = new THREE.Group(); this.root.scale.setScalar(this.k); scene.add(this.root); this.scene = scene; this.pos = pos.clone(); this.homeP = pos.clone(); this.yaw = i * 2.1; this.pitch = 0; this.roll = 0; this.speed = 0; this.ph = i * 1.7; this.friend = false; this.fed = 0; this.need = o.feeds; this.state = 'roam'; this.t = 0; this.turn = i * 3; this.to = pos.clone(); this.dir = V(0, 0, 1); this.mouth = V(); this.happy = 0; this.open = 0; this.look = 0; this.rad = o.rad * (o.shark ? 1 : this.k); this.sleep = 0; this.lift = 0;
    this.u = { uPh: { value: 0 }, uAmp: { value: .02 }, uZ: { value: 0 }, uK: { value: 1 }, uHappy: { value: 0 }, uHit: { value: 0 }, uS: { value: 3.4 / Math.max(.25, this.rad) } };
    if (o.shark) { this.sh = new Shark(o.shark); this.sh.root.scale.set(o.len * (o.wide || 1), o.len * (o.wide ? 1.12 : 1), o.len); this.root.add(this.sh.root); }
    else {
      const m = models(key), sea = o.kind === 'sea', L = o.len; this.u.uK.value = sea ? 4.2 / L : 2.6 / L; this.u.uZ.value = sea ? L * .06 : -L * .06; this.u.uAmp.value = (sea ? 1.1 : .55) / L;
      const mat = (sway) => uw(new THREE.MeshPhysicalMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: sea ? .38 : .66, clearcoat: sea ? .4 : 0, clearcoatRoughness: .35 }), { uniforms: this.u, vpars: VP, vert: sway ? SWAY : '', fpars: FP,
        // Scales soften, then fade to their average, before the gaps between them are thinner than a pixel.
        color: 'vec2 sq=vec2(vObj.z+vObj.x*.6,vObj.y+vObj.x*.5)*uS*3.;vec2 su=sq/12.;vec4 sc=tA(5.,su),sn=tN(5.,su);diffuseColor.rgb*=(.38+1.05*sc.r)*mix(.8,1.04,sn.z);',
        normal: 'normal=bend(normal,su,sn.xy*.8);',
        emis: 'totalEmissiveRadiance+=vec3(1.,.55,.12)*uHappy*.3+vec3(1.,.3,.03)*uHit*(.22+.16*sin(uTime*9.));' });
      const M = mat(true), M0 = mat(false), add = (g, p, mt = M0) => { const x = new THREE.Mesh(g, mt); x.castShadow = x.receiveShadow = true; p.add(x); return x; };
      this.bod = new THREE.Group(); this.root.add(this.bod); add(m.B, this.bod, M); this.neck = new THREE.Group(); this.neck.position.set(0, ...o.neck.at); this.bod.add(this.neck); add(m.N, this.neck);
      if (m.J) { this.jaw = new THREE.Group(); this.jaw.position.set(0, ...o.jaw.at); this.neck.add(this.jaw); add(m.J, this.jaw); }
      this.legs = m.legs.map((g, i) => { const gs = []; let p = new THREE.Group(); p.position.set(g.x, g.H, g.z); this.bod.add(p); g.seg.forEach((s, j) => { gs.push(p); add(s.g, p); const n = new THREE.Group(); n.position.y = -s.l; p.add(n); p = n; }); if (g.ft) add(g.ft, p); gs.push(p); return { ...g, gs, ph: g.arm ? 0 : m.legs.filter((x) => !x.arm).length > 2 ? [0, Math.PI * .5, Math.PI, Math.PI * 1.5][i % 4] : (g.x > 0 ? 0 : Math.PI) }; });
      this.flips = m.flips.map((f) => { const p = new THREE.Group(); p.position.copy(f.at); this.bod.add(p); add(f.g, p); return { p, s: f.s, z: f.at.z }; });
      if (m.wing) this.wings = m.wing.map((w) => { const a = new THREE.Group(), b = new THREE.Group(); const at = o.wingAt || [.2, .1, 0]; a.position.set(w.s * at[0], at[1], at[2]); a.scale.setScalar(o.wingK || 1); b.position.set(w.s * 2.3, 0, 0); this.bod.add(a); a.add(b); add(w.a, a); add(w.b, b); return { a, b, s: w.s }; });
    }
    if (o.hunt) { this.stars = new THREE.Group(); const r = .5 + this.rad * .9; for (let i = 0; i < 5; i++) { const s = new THREE.Mesh(new THREE.OctahedronGeometry(.12 + this.rad * .16), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.2, .4) })); const a = i / 5 * TAU; s.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); this.stars.add(s); } scene.add(this.stars); this.stars.visible = false; }
    this.sync(0);
  }
  get top() { return this.o.shark ? this.o.len * .27 : (this.o.neck.at[0] + Math.max(...this.o.neck.keys.map((k) => k[1] + k[3]))) * this.k; }
  get head() { return this.mouth; }
  dist(p) { a1.copy(p).sub(this.pos); if (this.o.kind === 'land') a1.y = Math.max(0, Math.abs(a1.y) - this.top); const L = this.o.len * .3, k = clamp(a1.dot(this.dir), -L, L); return a1.addScaledVector(this.dir, -k).length() - this.rad; }
  set(s) { this.state = s; this.t = 0; }
  // Straps two laser cannons to the back, once the alien ship is found.
  arm() {
    if (this.guns) return; const [y, z] = this.o.ride, r = this.o.shark ? this.o.len * .11 * (this.o.wide || 1) : (this.o.body ? Math.abs(skinAt(this.o.body, z, 0).x) : .4) , s = Math.max(.12, Math.min(.42, r * .32)), l = [], M = [.2, .24, .3], C = [.05, 2.2, 2.6];
    for (const k of [-1, 1]) { const x = k * (r * .8 + s * .5), yy = y - s * .5; l.push(rod(V(x, yy, z - s * 1.8), V(x, yy, z + s * 1.6), s * .62, s * .5, M, 14), rod(V(x, yy, z + s * 1.6), V(x, yy, z + s * 3.6), s * .22, s * .2, [.5, .54, .6], 12), ball(s * .3, x, yy, z + s * 3.6, C, 12)); for (let i = 0; i < 3; i++) l.push(tint(new THREE.TorusGeometry(s * .62, s * .09, 8, 22).translate(x, yy, z - s * (1.3 - i * .9)), ...C)); }
    for (let i = 0; i < 9; i++) { const f = (j) => { const a = lerp(-.25, Math.PI + .25, j / 9), h = this.o.shark ? this.o.len * .118 : 0, q = this.o.shark ? V(Math.cos(a) * r, Math.sin(a) * h * (this.o.wide ? 1.12 : 1), z) : skinAt(this.o.body, z, a); return q.multiply(V(1.04, 1, 1)).add(V(0, .03 * this.o.len * .1, 0)); }; l.push(rod(f(i), f(i + 1), s * .16, s * .16, [.24, .12, .06], 6)); }
    this.guns = new THREE.Mesh(merge(l), uw(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .5, roughness: .3 }), { emis: 'totalEmissiveRadiance+=max(diffuseColor.rgb-1.,0.)*1.5;' })); this.guns.castShadow = true; (this.bod || this.root).add(this.guns); this.muzzle = [-1, 1].map((k) => V(k * (r * .8 + s * .5), y - s * .5, z + s * 3.8));
  }
  // Move toward a point. Returns the distance left.
  steer(p, sp, rate, dt, world) {
    a1.copy(p).sub(this.pos); const land = this.o.kind === 'land'; if (land) a1.y = 0; const L = a1.length() || 1, y = Math.atan2(a1.x, a1.z); let d = y - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); const s = clamp(d * 2.2, -1, 1); this.yaw += s * rate * dt; this.roll += (-s * .35 - this.roll) * damp(3, dt);
    if (!land) this.pitch += (clamp(Math.asin(clamp(a1.y / L, -1, 1)), -.7, .7) - this.pitch) * damp(2, dt);
    this.speed += (sp * (Math.abs(d) > 1.6 && land ? .35 : 1) - this.speed) * damp(4, dt); return L;
  }
  size(k) { this.k = k; this.root.scale.setScalar(k); this.rad = this.o.rad * k; }
  trail(dt, g) { // The secret friend follows the hero anywhere: on foot, in the water and in the air.
    const w = g.world, away = g.pos.distanceTo(this.pos), high = g.pos.y > Math.max(w.height(g.pos.x, g.pos.z), 0) + 3 || g.pos.y < -1; this.t += dt; if (away > 75) { this.pos.set(g.pos.x - Math.sin(g.yaw) * 14, g.pos.y + 1, g.pos.z - Math.cos(g.yaw) * 14); }
    const gap = 5.5 + (g.mount ? g.mount.rad * 2.5 : 0); a2.copy(g.pos); if (g.mount) { a2.x -= Math.cos(g.yaw) * (4 + g.mount.rad * 2); a2.z += Math.sin(g.yaw) * (4 + g.mount.rad * 2); } this.steer(a2, this.happy > 0 || away < gap ? 0 : Math.min(30, 3 + (away - gap) * 1.7), 3.2, dt); if (away < gap) this.pitch *= Math.exp(-dt * 5);
    if (!high) { this.pitch *= Math.exp(-dt * 6); this.pos.y += (Math.max(w.height(this.pos.x, this.pos.z), -.5) - this.pos.y) * damp(4, dt); } this.move(dt, g); this.pose(dt, g, this.happy > 0 ? .5 : 0, away < 9 ? 1 : 0);
  }
  update(dt, g) { // AI for an animal that nobody is riding
    if (this.o.all) return this.trail(dt, g);
    const o = this.o, w = g.world, land = o.kind === 'land'; this.t += dt; this.sleep -= dt; const h = this.dist(g.pos), calm = this.friend || !o.hunt; let open = 0, look = 0, dizzy = 0;
    const same = land ? !g.swim && !(g.mount && g.mount.o.kind !== 'land') : g.swim || g.mount?.o.kind === 'sea';
    if (this.state === 'dead') return;
    if (!calm && this.state === 'roam' && this.sleep < 0 && (!g.hunter || g.hunter === this) && g.mode === 'play' && same && h < o.hunt && g.safe < 0 && (!o.boss || g.pos.distanceTo(this.homeP) < o.hunt * 1.5)) { this.set('stalk'); g.onHunt(this); }
    if (calm && !['roam', 'follow'].includes(this.state)) this.set('roam');
    switch (this.state) {
      case 'roam': {
        if (o.kind === 'air' && g.ready?.(this.key) && g.mode === 'play' && !g.swim && !g.mount && this.happy <= 0 && Math.hypot(g.pos.x - this.pos.x, g.pos.z - this.pos.z) < 18) { a2.set(g.pos.x + Math.sin(this.ph) * 3, g.pos.y + 1.9, g.pos.z + Math.cos(this.ph) * 3); const L = this.steer(a2, 1, 2, dt); this.speed = Math.min(6, L * .9); look = 1; break; }
        if (this.happy > 0) { this.speed *= Math.exp(-dt * 6); look = 1; open = Math.max(0, Math.sin(this.happy * 5)) * .8; break; }
        if (this.friend && o.follow && land && !g.swim && !g.mount && h > 3 && h < 40) { this.steer(g.pos, h > 8 ? 9 : 5, 3, dt); break; }
        if (h < (o.kind === 'air' ? 10 : 6.5) && (calm || this.sleep > 0) && g.mode !== 'title') { look = 1; if (o.kind === 'land') { this.speed *= Math.exp(-dt * 5); break; } }
        const L = this.steer(this.to, look && calm ? o.sp * .4 : this.rest > 0 ? 0 : o.sp, land ? .9 : .8, dt); this.rest = (this.rest || 0) - dt;
        if (L < (land ? 2 : 5) || this.t > 18) { this.t = 0; this.rest = land ? 2 + Math.random() * 5 : 0; for (let i = 0; i < 12; i++) { const a = Math.random() * TAU, r = (o.boss ? 13 : 24) * Math.sqrt(Math.random()), x = this.homeP.x + Math.cos(a) * r, z = this.homeP.z + Math.sin(a) * r, y = w.height(x, z); if (w.inside(x, z) && (land ? y > 1.3 && y < 22 : o.kind === 'air' || y < -4)) { this.to.set(x, land ? 0 : o.kind === 'air' ? Math.max(y, 0) + 5 + Math.random() * 6 : clamp((o.depth || -8) + (Math.random() - .5) * 8, y + this.rad + .8, -1.5), z); break; } } }
        break; }
      case 'stalk': open = .3; this.steer(g.pos, o.lunge * .42, 2, dt); if (h < o.lunge * .5 + 1) { this.set('aim'); g.audio.roar(o.roar); if (o.boss) g.shake(.6); } if (!same || h > o.hunt * 1.8 || (o.boss && g.pos.distanceTo(this.homeP) > o.hunt * 2)) { this.sleep = 4; this.to.copy(this.homeP); this.set('roam'); } break;
      case 'aim': open = 1; this.steer(g.pos, 0, 3.2, dt); if (this.t > (o.boss ? 1.15 : .85)) this.set('lunge'); break;
      case 'lunge': open = 1; this.steer(g.pos, o.lunge, this.t < .25 ? 1 : .1, dt); this.speed = Math.max(this.speed, o.lunge * smooth(0, .25, this.t)); if (this.mouth.distanceTo(g.mid) < o.hero + (g.mount ? g.mount.rad * .7 : .35)) { g.hurt(this.mouth); this.sleep = 3; this.set('tired'); } if (this.t > (o.boss ? 1.25 : 1)) this.set('tired'); break;
      case 'tired': dizzy = 1; open = .4 + Math.sin(this.t * 5) * .12; this.speed *= Math.exp(-dt * 4); this.pitch *= Math.exp(-dt * 2); look = 0; if (this.t > (o.boss ? 6.5 : 5)) { this.sleep = 1.6; this.set('roam'); } break;
    }
    this.dizzy = dizzy; this.move(dt, g); this.pose(dt, g, open, look);
  }
  move(dt, g) {
    const w = g.world, o = this.o, land = o.kind === 'land', low = this.pos.y < w.roof(this.pos.x, this.pos.z) && w.roof(this.pos.x, this.pos.z) < Infinity; /* in a cave */ this.happy = Math.max(0, this.happy - dt); this.dir.set(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch)); this.pos.addScaledVector(this.dir, this.speed * dt);
    if (land || o.kind === 'sea' || low) w.hold(this.pos, low ? 1 : 0); else { this.pos.x = clamp(this.pos.x, -165, 370); this.pos.z = clamp(this.pos.z, -465, 166); if (!o.all && !(g.trip & 256) && pen(this.pos) && this.ridden) g.wind?.(); }
    if (land) { if (!(this.push > 0)) w.collide(this.pos, this.rad * .55, true); const y = w.height(this.pos.x, this.pos.z), min = o.wade ? -2 : -.5; if (y < min) uphill(this.pos, dt * 9 * Math.min(3, min - y + .4)); this.pos.y = Math.max(w.height(this.pos.x, this.pos.z), min); this.pitch = 0; }
    else if (o.kind === 'sea') { w.collide(this.pos, this.rad * .7); const y = w.height(this.pos.x, this.pos.z); if (y > -this.rad * 2 - 1) uphill(this.pos, -dt * 12); this.pos.y = Math.min(-this.rad * .55, w.roof(this.pos.x, this.pos.z) - this.rad, Math.max(this.pos.y, y + this.rad * .9)); }
    else if (o.all) { const y = w.over(this.pos.x, this.pos.z, this.pos.y); this.pos.y = Math.max(y, Math.min(this.pos.y, 140, low ? w.roof(this.pos.x, this.pos.z) - this.rad * 1.6 : 140)); }
    else { const y = Math.max(0, w.over(this.pos.x, this.pos.z, this.pos.y)); this.pos.y = Math.max(y + 1.6, Math.min(this.pos.y, 140, low ? w.roof(this.pos.x, this.pos.z) - this.rad : 140)); }
  }
  pose(dt, g, open = 0, look = 0) {
    if (this.o.all) this.low = this.pos.y > -.6 && this.pos.y < g.world.height(this.pos.x, this.pos.z) + .35;
    const o = this.o, u = this.u, sp = this.speed, land = o.kind === 'land' || !!this.low; this.open += (open - this.open) * damp(10, dt); this.look += (look - this.look) * damp(3, dt); this.u.uHappy.value += ((this.happy > 0 ? 1 : 0) - this.u.uHappy.value) * damp(5, dt); u.uHit.value += ((this.dizzy ? 1 : 0) - u.uHit.value) * damp(6, dt);
    if (this.sh) { this.sh.gape = Math.max(this.open, this.happy > 0 ? .5 : .05); this.sh.update(dt, sp * .5, -this.roll * 2); this.sh.u.uHit.value = this.dizzy ? .1 + .06 * Math.sin(this.ph * 9) : 0; if (this.gold) this.sh.u.uGold.value = Math.min(1, this.sh.u.uGold.value + dt * .6); this.ph += dt; }
    else {
      const st = o.legs[0]?.H ? o.legs[0].H * this.k * 1.5 : 1; this.ph += dt * (land ? sp / st * 2.1 : 1.2 + sp * .16); u.uPh.value += dt * (land ? 1.3 + sp * .25 : 1.6 + sp * .3); const run = clamp(sp / (st * 2.4)), A = clamp(sp / st * 1.6, 0, 1) * (.42 + run * .22) * (land ? 1 : .25), T = g.time || 0;
      for (const L of this.legs) { if (L.arm) { L.gs[0].rotation.x = L.A[0] + Math.sin(T * 2 + this.ph * .3) * .08 - run * .3; L.gs[1].rotation.x = L.A[1]; continue; } const f = this.ph + L.ph, sw = Math.sin(f) * A, li = Math.max(0, Math.cos(f)) * A; let sum = 0; L.A.forEach((a, i) => { const r = a + (i === 0 ? -sw * 1.05 - li * .5 : i === 1 ? li * 1.5 * (L.A.length > 2 || L.z <= 0 ? 1 : -1) : -li * .7); L.gs[i].rotation.x = r; sum += r; }); L.gs[L.A.length].rotation.x = -sum + li * .7; }
      const b = land ? Math.abs(Math.sin(this.ph)) * A * st * .055 : 0, hop = this.happy > 0 && land ? Math.abs(Math.sin(this.happy * 7)) * st * .1 : 0; this.bod.position.y = b + hop + Math.sin(T * 1.4 + this.yaw) * .01 * st;
      const graze = land && !o.hunt && !this.ridden && this.look < .3 && sp < .4 && this.happy <= 0 ? 1 : 0; this.gz = (this.gz || 0) + (graze - (this.gz || 0)) * damp(1.3, dt); let ny = 0; if (this.look > .02 && !this.ridden) { ny = Math.atan2(g.pos.x - this.pos.x, g.pos.z - this.pos.z) - this.yaw; ny = clamp(Math.atan2(Math.sin(ny), Math.cos(ny)), -.9, .9) * this.look; }
      this.neck.rotation.set(this.gz * (key3(this.key)) + Math.sin(T * 1.1 + this.homeP.x) * .035 + Math.sin(this.ph * 2) * A * .05 - this.open * .16 + (this.dizzy ? .2 + Math.sin(this.t * 4) * .08 : 0), ny + (this.dizzy ? Math.sin(this.t * 3) * .25 : land ? 0 : Math.sin(u.uPh.value) * .05), 0, 'YXZ');
      if (this.jaw) this.jaw.rotation.x = .02 + this.open * .55;
      for (const f of this.flips) { const q = T * (1.5 + sp * .1) + (f.z < 0 ? 1.6 : 0); f.p.rotation.set(Math.cos(q) * .28, 0, f.s * (Math.sin(q) * .42 - .15)); }
      if (this.wings && this.low && !(this.happy > 0)) for (const q of this.wings) { q.a.rotation.z += (q.s * 1.05 - q.a.rotation.z) * damp(6, dt); q.b.rotation.z += (-q.s * 2.1 - q.b.rotation.z) * damp(6, dt); }
      else if (this.wings) { this.flap = (this.flap || 0) + dt * (this.pitch > .05 || sp > 14 ? 5.5 : 2.6); for (const q of this.wings) { q.a.rotation.z = q.s * (Math.sin(this.flap) * .38 + .1); q.b.rotation.z = q.s * (Math.sin(this.flap - .9) * .42 - .08); } }
    }
    this.sync(dt); if (this.stars) { this.stars.visible = !!this.dizzy; if (this.dizzy) { this.stars.rotation.y += dt * 4; this.stars.position.copy(this.mouth); this.stars.position.y = Math.max(this.stars.position.y, this.pos.y + (this.o.shark ? 1 : 0)) + this.rad * 1.3 + .4; } }
  }
  sync() { const o = this.o; this.root.position.copy(this.pos); this.root.rotation.set(-this.pitch, this.yaw, o.kind === 'land' ? 0 : this.roll * 1.2, 'YXZ'); const f = o.shark ? o.len * .42 : (o.neck.at[1] + o.neck.keys[o.neck.keys.length - 1][0] * .8) * this.k, y = o.shark ? 0 : (o.neck.at[0] + o.neck.keys[o.neck.keys.length - 2][1]) * this.k; this.mouth.copy(this.pos).addScaledVector(this.dir, f); this.mouth.y += y; }
  seat(out) { const [r, z] = this.o.ride, y = this.o.body ? skinAt(this.o.body, z, Math.PI / 2).y + .03 / this.k : r; return (this.root.updateMatrixWorld(), (this.bod || this.root).localToWorld(out.set(0, y, z))); }
  remove() { this.scene.remove(this.root); if (this.stars) this.scene.remove(this.stars); }
}
const key3 = (k) => ({ alamosaurus: .1, triceratops: .22, ankylosaurus: .2, parasaurolophus: .75, pachycephalosaurus: .8 }[k] || .3);
const a1 = V(), a2 = V();
