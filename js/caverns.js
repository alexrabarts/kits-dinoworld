// The caves that join the lands: rock walls, the hill over each cave, the cave mouths, crystals and glowing plants.
// Sunlight never reaches a cave wall. Light from the crystals and the mouths is worked out once and kept in the vertex colours.
import * as THREE from 'three';
import { V, rng, fbm, lerp, clamp, smooth, blob, tint, merge, rod, ball, cone } from './geo.js';
import { uw } from './water.js';
import { TUNNELS, arch, top, height } from './map.js';
import { crystal } from './finale.js';
import { stone, box, glyph, glow } from './alien.js';

const TAU = Math.PI * 2, R = rng(601);
const wallMat = () => uw(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, side: THREE.DoubleSide }), {
  color: `vec3 gl=vColor,wn=toW(normalize(vNormal)),tp=wPos*.23;vec4 st=triA(3.,tp,wn),sn=triN(3.,tp,wn);float n1=fbm(wPos.xz*.19+wPos.y*.27);
    diffuseColor.rgb=st.rgb*mix(vec3(.62,.58,.78),vec3(1.05,.78,.6),n1)*(.6+.9*triA(3.,wPos.zxy*.05,wn.zxy).a)*mix(.4,1.15,sn.w)*1.15;
    diffuseColor.rgb*=.8+.4*smoothstep(.1,.0,abs(fract(wPos.y*.42+n1*1.6)-.5));`,
  normal: 'normal=normalize(normal+toV(sn.xyz)*1.5);',
  rim: 'vec3 N=toW(normal);outgoingLight=diffuseColor.rgb*(vec3(.07,.095,.17)*(.6+.4*N.y)+gl*(.62+.38*N.y)+gl*pow(1.-nd,3.)*.7);' });

export class Caverns {
  constructor(scene, world) {
    const wall = wallMat(), cm = uw(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .15 }), { emis: 'float cz=clamp(fbm(vObj.xz*2.+vObj.y*1.4),0.,1.);totalEmissiveRadiance+=diffuseColor.rgb*diffuseColor.rgb*(.35+1.5*cz)*(1.+.2*sin(uTime*1.3+wPos.x+wPos.z));' }), gm = uw(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .45 }), { emis: 'totalEmissiveRadiance+=max(diffuseColor.rgb-.35,0.)*(1.15+.35*sin(uTime*1.4+wPos.x*.7+wPos.z*.5));' }), st = stone(), gy = uw(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5 }), glow(.8));
    this.list = TUNNELS.map((t, ti) => {
      const inG = new THREE.Group(), lights = [], CR = [], GL = [], RK = [], S = [], G = [], hue = t.wet ? [[.15, .75, 1], [.25, 1, .75], [.7, .4, 1]] : [[.2, .9, 1], [1, .35, .75], [.6, .45, 1], [.3, 1, .55]]; scene.add(inG);
      const put = (i, u, out = V()) => { const p = t.at(i, 0), [dx, dz] = t.dir(Math.round(i)), w = t.get(3, i); return out.set(p.x + dz * u * w, 0, p.z - dx * u * w).setY(height(p.x + dz * u * w, p.z - dx * u * w)); };
      for (const [i, k] of [[t.s0 - 1, 1], [t.s1 + 1, 1]]) { const p = t.at(i, 4); lights.push([p.x, p.y, p.z, t.wet ? [.35, .95, 1.2] : [1.8, 1.5, 1.1], k * .8, .035]); }
      // Crystals on both sides, with glowing plants between them
      let n = 0; for (let i = t.s0 + 3; i < t.s1 - 1; i += 3 + R() * 1.6) { const side = n % 2 ? 1 : -1, u = side * (.8 + R() * .1), p = put(i, u), c = hue[Math.floor(R() * hue.length)], h = 1.3 + R() * 2.1, [dx, dz] = t.dir(Math.round(i)); n++;
        CR.push(crystal(h, c, 5 + Math.floor(R() * 3), n + ti * 50).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(-dz * side * .35, 1, dx * side * .35).normalize())).translate(p.x, p.y, p.z)); lights.push([p.x, p.y + h * .7, p.z, c, .4 + h * .12, .13]);
        const q = put(i + 1.4, -side * (.74 + R() * .16)); for (let k = 0; k < 6; k++) { const a = R() * TAU, r = R() * 1.1, x = q.x + Math.cos(a) * r, z = q.z + Math.sin(a) * r, H = t.wet ? .8 + R() * 1.6 : .25 + R() * .6, y = q.y - .05, g = hue[(n + k) % hue.length].map((v) => v * 1.25); if (t.wet) { const bx = x + (R() - .5) * .5, bz = z + (R() - .5) * .5; GL.push(rod(V(x, y, z), V(bx, y + H, bz), .035, .02, [.1, .28, .22], 6), ball(.09 + R() * .07, bx, y + H, bz, g, 10)); } else GL.push(rod(V(x, y, z), V(x, y + H, z), .05, .035, [.33, .32, .3], 7), tint(new THREE.SphereGeometry(.15 + H * .22, 14, 7, 0, TAU, 0, Math.PI * .5).scale(1, .75, 1).translate(x, y + H - .03, z), ...g)); }
        lights.push([q.x, q.y + .6, q.z, hue[n % hue.length], .22, .2]); }
      const lit = (x, y, z) => { const c = [0, 0, 0]; for (const [a, b, d, q, k, f] of lights) { const m = k / (1 + f * ((x - a) ** 2 + (y - b) ** 2 + (z - d) ** 2)); if (m > .004) for (let j = 0; j < 3; j++) c[j] += q[j] * m; } return c; };
      // The wall is a tube: the floor is the ground that the hero walks on, and the rest is an arch pushed outward by noise.
      const F = 10, K = 24, ring = F + K - 1, pos = [], col = [], idx = [], a0 = t.s0 - 1, a1 = t.s1 + 1, step = .8, rows = Math.round((a1 - a0) / step) + 1;
      for (let r = 0; r < rows; r++) { const i = a0 + r * step, c = t.at(i, 0), [dx, dz] = [0, 1].map((k) => { const q = Math.min(t.n - 2, Math.max(0, Math.floor(i))), f = i - q; return lerp(t.dir(q)[k], t.dir(q + 1)[k], clamp(f)); }), w = t.get(3, clamp(i, 0, t.n - 1)), H = t.get(4, clamp(i, 0, t.n - 1));
        for (let j = 0; j < ring; j++) { let u, y, o = 0; if (j <= F) { u = -1 + j / F * 2; const x = c.x + dz * u * w, z = c.z - dx * u * w; y = height(x, z) - (r < 2 || r > rows - 3 ? .3 : 0); } else { u = Math.cos((j - F) / K * Math.PI); const e = arch(u, H), x = c.x + dz * u * w, z = c.z - dx * u * w; o = .15 + smooth(0, H * .3, e) * (.3 + fbm(x * .33 + e * .25 + 40, z * .33 + e * .3 + 40) * 2.4); y = c.y + e + o * (e / H); u += Math.sign(u) * Math.min(1, Math.abs(u) * 1.4) * o / w * (1 - e / H * .6); }
          const x = c.x + dz * u * w, z = c.z - dx * u * w; pos.push(x, y, z); col.push(...lit(x, y, z)); }
        if (r) for (let j = 0; j < ring; j++) { const a = (r - 1) * ring + j, b = (r - 1) * ring + (j + 1) % ring; idx.push(a, a + ring, b, b, a + ring, b + ring); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); const tube = new THREE.Mesh(g, wall); tube.receiveShadow = false; inG.add(tube);
      // Stone teeth, on the roof and on the floor
      for (let i = t.s0 + 2; i < t.s1 - 1; i += .8) { const u = (R() - .5) * 1.5, H = arch(u, t.get(4, i)), p = put(i, u), L = Math.min(.7 + R() ** 2 * 3.6, H - 4.6); if (L > .5) RK.push(cone(.16 + L * .13, L + 1.4, V(p.x, t.at(i, 0).y + H + 1.4, p.z), V((R() - .5) * .1, -1, (R() - .5) * .1), [1, 1, 1], 9)); if (R() < .45) { const q = put(i + .5, (R() < .5 ? -1 : 1) * (.8 + R() * .14)), l = .6 + R() * 1.6; RK.push(cone(.2 + l * .16, l, V(q.x, q.y - .1, q.z), V((R() - .5) * .2, 1, (R() - .5) * .2), [1, 1, 1], 9)); } }
      const teeth = merge(RK); tint(teeth, lit); inG.add(new THREE.Mesh(teeth, wall));
      // The widest place holds a mystery: a standing stone in a ring of star pictures.
      const mid = t.p.reduce((b, q, i) => (q[3] > t.p[b][3] ? i : b), 0), m = this[t.name] = t.at(mid, 0); m.y = height(m.x, m.z); if (t.name !== 'home') { const ry = Math.atan2(...t.dir(mid)); S.push(...[[0, .3, 2.6, .6], [0, 2.4, 1.5, 3.8], [0, 4.5, 1.9, .5]].map(([, y, w, h]) => box(w, h, w * .5, 0, y, 0, .8))); G.push(...glyph(0, 3.2, .42, .4, 2), ...glyph(0, 1.8, .42, .25, 5), ...glyph(0, 3.2, -.42, .4, 3), ...glyph(0, 1.8, -.42, .25, 6));
        const fl = []; for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; fl.push(...glyph(Math.cos(a) * 5.4, Math.sin(a) * 5.4, 0, .55, i)); } fl.push(tint(new THREE.TorusGeometry(4, .06, 6, 80), .05, 2.4, 2.9), tint(new THREE.TorusGeometry(6.8, .06, 6, 90), .05, 2.4, 2.9)); G.push(...fl.map((q) => q.rotateX(-Math.PI / 2).translate(0, .14, 0)));
        for (const [l, mt] of [[S, st], [G, gy]]) { const o = new THREE.Mesh(merge(l), mt); o.position.copy(m); o.rotation.y = ry; inG.add(o); } world.rocks.push({ p: V(m.x, m.y + 2, m.z), r: 1.5 }); }
      inG.add(new THREE.Mesh(merge(CR), cm), new THREE.Mesh(merge(GL), gm));
      this.cover(scene, world, t); this.mouth(scene, world, t, t.s0, -1); this.mouth(scene, world, t, t.s1, 1); return { t, g: inG };
    });
  }
  cover(scene, world, t) { // the hill over the cave, laid over the gap that the cave cuts in the ground
    const C = 18, pos = [], nor = [], idx = []; let r = 0; for (let i = t.s0 - 1; i <= t.s1 + 1; i++, r++) { const k = clamp(i, 0, t.n - 1), c = t.at(k, 0), [dx, dz] = t.dir(k), w = t.get(3, k), H = t.get(4, k), end = i < t.s0 || i > t.s1;
      for (let j = 0; j <= C; j++) { const v = (j / C * 2 - 1) * (w + 9.5), x = c.x + dz * v, z = c.z - dx * v, d = Math.abs(v), T = top(x, z), a = c.y + arch(Math.min(1, d / (w + 1)), H); let y = Math.max(T, a + 2.2 * smooth(w + 3, w, d)); if (end) y = Math.min(y, a + .4); if (d > w + 8) y = T - 1.6; pos.push(x, y, z); const e = .8, gx = top(x - e, z) - top(x + e, z), gz = top(x, z - e) - top(x, z + e), L = Math.hypot(gx, 2 * e, gz); nor.push(gx / L, 2 * e / L, gz / L); }
      if (r) for (let j = 0; j < C; j++) { const a = (r - 1) * (C + 1) + j, b = a + 1, q = a + C + 1; idx.push(a, b, q, b, q + 1, q); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); const m = new THREE.Mesh(g, world.land); m.castShadow = m.receiveShadow = true; scene.add(m);
  }
  mouth(scene, world, t, i, side) { // boulders round the opening
    const c = t.at(i + side * .5, 0), [dx, dz] = t.dir(clamp(i, 0, t.n - 1)), w = t.get(3, i), H = t.get(4, i), L = []; for (let k = 0; k < 17; k++) { const f = k / 16, a = lerp(-.05, Math.PI + .05, f), u = Math.cos(a), y = arch(clamp(Math.abs(u), 0, 1), H), s = 1.7 + R() * 1.3, o = (w + 1.1 + s * .35) / w, x = c.x + dz * u * w * o, z = c.z - dx * u * w * o; L.push(blob(4, (v) => { v.multiplyScalar(.72 + fbm(v.x * 1.7 + k * 3 + 20, v.y * 1.7 + v.z + i + 20) * .6); }).scale(s, s, s * 1.25).rotateY(R() * 3).translate(x + dx * side * R(), c.y + y + s * .55, z + dz * side * R())); }
    for (let k = 0; k < 8; k++) { const u = (k % 2 ? 1 : -1) * (1.35 + R() * .5), s = 1.2 + R() * 1.7, q = 1 + R() * 5, x = c.x + dz * u * w + dx * side * q, z = c.z - dx * u * w + dz * side * q; L.push(blob(4, (v) => { v.multiplyScalar(.7 + fbm(v.x * 1.6 + k * 7 + 50, v.y * 1.6 + v.z + i + 30) * .6); }).scale(s, s * .9, s).translate(x, height(x, z) + s * .3, z)); }
    const m = new THREE.Mesh(merge(L), world.rockMat); m.castShadow = m.receiveShadow = true; scene.add(m);
  }
  update(p) { for (const c of this.list) c.g.visible = !c.t.far(p.x, p.z, 60); }
}
