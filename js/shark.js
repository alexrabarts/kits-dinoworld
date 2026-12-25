import * as THREE from 'three';
import { loft, foil, merge, ball, cone, curve, tint, clamp, smooth, V } from './geo.js';
import { uw } from './water.js';
import { FADEP, FADE, fadeU } from './world.js';

const H = curve([[0, .007], [.03, .028], [.08, .052], [.16, .083], [.28, .112], [.4, .12], [.55, .101], [.7, .067], [.85, .035], [.95, .022], [1, .016]]);
const W = curve([[0, .007], [.03, .036], [.08, .064], [.16, .088], [.28, .104], [.4, .105], [.55, .085], [.7, .054], [.85, .032], [.93, .03], [1, .01]]);
const CY = curve([[0, .014], [.12, .01], [.35, 0], [1, .012]]);
const Z = (t) => .5 - .94 * t;
const LIP = -.02, HINGE = .27;
const TOP0 = [.075, .16, .235], MID0 = [.2, .33, .42], BELLY0 = [.86, .9, .9], GUM = [.42, .05, .08], DARK = [.07, .008, .02];

const SWIM = `
  float bk=smoothstep(.28,-.6,position.z);
  float wv=sin(uSwim+position.z*6.)*uAmp;
  transformed.x+=wv*bk*bk*.115+uBend*bk*bk*.3+sin(uSwim-1.2)*uAmp*.008*(1.-bk);`;
const SPARS = 'uniform float uSwim,uAmp,uBend;';

export class Shark {
  constructor(tone = {}, see = fadeU()) {
    const TOP = tone.top || TOP0, MID = tone.mid || MID0, BELLY = tone.belly || BELLY0;
    this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body);
    this.u = { ...see, uSwim: { value: 0 }, uAmp: { value: 1 }, uBend: { value: 0 }, uGold: { value: 0 }, uHit: { value: 0 } };
    const inMouth = (t) => t > .075 && t < .25;
    const hull = loft(110, 56, (t) => ({ z: Z(t), y: CY(t), w: W(t), h: H(t) }),
      (p, t, a, cut) => {
        if (cut) { const k = smooth(.09, .2, t); return GUM.map((g, i) => g + (DARK[i] - g) * k); }
        const line = -.012 + Math.sin(p[2] * 30) * .006 + Math.sin(p[2] * 71) * .003 + smooth(.25, .5, p[2]) * .012;
        const k = smooth(line - .008, line + .008, p[1]), k2 = smooth(.02, .1, p[1]);
        return TOP.map((c, i) => { const up = MID[i] + (c - MID[i]) * k2; return BELLY[i] + (up - BELLY[i]) * k; });
      },
      (p, t) => {
        if (inMouth(t) && p[1] < LIP) { p[1] = LIP + .03 * smooth(.1, .2, t) * (1 - Math.abs(p[0]) / .1); return 1; } return 0;
      });
    const fins = [
      foil([0, .1, .12], [0, .085, -.06], [0, .265, -.075], [0, .245, -.1], .012, [1, 0, 0], TOP, [.04, .08, .12], .5),
      foil([0, .048, -.24], [0, .042, -.29], [0, .083, -.305], [0, .078, -.315], .005, [1, 0, 0], TOP),
      foil([0, -.035, -.25], [0, -.03, -.29], [0, -.078, -.31], [0, -.072, -.32], .005, [1, 0, 0], MID),
      foil([0, .03, -.405], [0, -.002, -.445], [0, .245, -.6], [0, .222, -.615], .009, [1, 0, 0], TOP, [.04, .08, .12], .1),
      foil([0, .018, -.405], [0, .02, -.45], [0, -.15, -.545], [0, -.135, -.56], .009, [1, 0, 0], TOP, [.04, .08, .12], .1)];
    for (const s of [-1, 1]) {
      fins.push(foil([s * .085, -.045, .15], [s * .08, -.055, .02], [s * .325, -.135, -.07], [s * .3, -.13, -.095], .009, [0, 1, 0], MID, TOP, .45));
      fins.push(foil([s * .035, -.07, -.13], [s * .03, -.065, -.18], [s * .1, -.105, -.205], [s * .09, -.1, -.215], .005, [0, 1, 0], MID));
    }
    const arc = (f, n, r) => Array.from({ length: n }, (_, i) => f((i / (n - 1) * 2 - 1) * 1.36, r));
    const teethU = arc((a) => { const s = .0085 + .004 * Math.cos(a);
      return cone(s * .6, s * 2.1 + .008, V(Math.sin(a) * .079, LIP + .011, .262 + Math.cos(a) * .15), V(0, -1, .12), [.98, .97, .9], 4); }, 19);
    const teethU2 = arc((a) => cone(.0045, .022, V(Math.sin(a) * .069, LIP + .016, .258 + Math.cos(a) * .135), V(0, -1, -.1), [.95, .93, .86], 4), 16);
    const eyes = [];
    for (const s of [-1, 1]) eyes.push(
      ball(.0185, s * .0705, .026, .352, [.012, .013, .016], 16), ball(.0165, s * .0745, .0265, .354, [.004, .004, .008], 16),
      ball(.0045, s * .0885, .034, .3575, [3, 3, 3], 8), ball(.005, s * .034, -.002, .458, [.02, .03, .05], 8));

    const fr = SPARS.replace('uSwim,uAmp,uBend', 'uGold,uHit') + FADEP;
    const opts = (emis = '') => ({ uniforms: this.u, vpars: SPARS, vert: SWIM, fpars: fr,
      color: `${FADE}
        float skin=fbm(vObj.zy*vec2(60.,90.)+vObj.x*40.);
        diffuseColor.rgb*=.86+.3*skin;
        float up=smoothstep(.0,.06,vObj.y);
        diffuseColor.rgb*=1.-.22*up*smoothstep(.45,.62,fbm(vObj.zx*vec2(17.,30.)+3.));
        ${emis}
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.55,.08)*(.35+dot(diffuseColor.rgb,vec3(.6))),uGold);`,
      emis: 'roughnessFactor=mix(roughnessFactor,.22,uGold);metalnessFactor=mix(metalnessFactor,.75,uGold);totalEmissiveRadiance+=vec3(.9,.1,.08)*uHit;',
      normal: 'normal=normalize(normal+(vec3(fbm(vObj.zy*210.),fbm(vObj.yz*190.+4.),0.)-.45)*.12);' });
    const gills = `for(int i=0;i<5;i++){float gz=.205-float(i)*.0175+abs(vObj.y)*.16;
        float g=smoothstep(.0035,.0008,abs(vObj.z-gz))*smoothstep(.052,.035,abs(vObj.y-.004))*step(.05,abs(vObj.x));
        diffuseColor.rgb*=1.-.85*g;}`;
    const phys = () => new THREE.MeshPhysicalMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .42, metalness: .05, clearcoat: .45, clearcoatRoughness: .3 });
    this.mat = uw(phys(), opts(gills));
    const plain = uw(new THREE.MeshPhysicalMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .16, clearcoat: 1 }), { uniforms: this.u, vpars: SPARS, vert: SWIM, fpars: FADEP, color: FADE });
    const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    depth.onBeforeCompile = (s) => { Object.assign(s.uniforms, this.u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + SPARS).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + SWIM); };
    const add = (g, m, p = this.body) => { const o = new THREE.Mesh(g, m); o.castShadow = true; o.customDepthMaterial = depth; o.frustumCulled = false; p.add(o); return o; };
    add(merge([hull, ...fins]), this.mat);
    add(merge([...teethU, ...teethU2, ...eyes]), plain);

    // Lower jaw hangs from a hinge so the mouth can really open.
    this.jaw = new THREE.Group(); this.jaw.position.set(0, LIP, Z(HINGE)); this.body.add(this.jaw);
    const jl = .165;
    const jawG = loft(26, 30, (t) => {
      const z = jl * (1 - t) - .012, u = clamp((z + .012) / jl), r = Math.sqrt(Math.max(.0004, 1 - u * u));
      return { z, y: 0, w: .089 * r, h: (.03 + .058 * (1 - u)) * Math.sqrt(r) };
    }, (p, t, a, top) => top ? GUM.map((g, i) => g * (1.25 - .75 * t)) : BELLY, (p) => { if (p[1] > -.004) { p[1] = -.004 - .012 * (1 - Math.abs(p[0]) / .09); return 1; } return 0; });
    const teethL = arc((a) => { const s = .0075 + .003 * Math.cos(a);
      return cone(s * .5, s * 2, V(Math.sin(a) * .073, -.007, -.008 + Math.cos(a) * .143), V(0, 1, .1), [.98, .97, .9], 4); }, 17);
    const tongue = tint(new THREE.SphereGeometry(1, 14, 10).scale(.045, .012, .075).translate(0, -.012, .05), .72, .16, .2);
    add(merge([jawG]), uw(phys(), opts()), this.jaw);
    add(merge([...teethL, tongue]), plain, this.jaw);
    this.open = 0; this.gape = 0; this.chomp = 0;
  }
  bite() { this.chomp = 1; }
  update(dt, speed, bend) {
    const u = this.u;
    u.uSwim.value += dt * (2.6 + speed * .34);
    u.uAmp.value += ((.62 + speed * .026) - u.uAmp.value) * Math.min(1, dt * 5);
    u.uBend.value += (bend - u.uBend.value) * Math.min(1, dt * 5);
    u.uHit.value *= Math.exp(-dt * 5);
    this.chomp = Math.max(0, this.chomp - dt * 4.5);
    const want = this.chomp > 0 ? Math.sin(this.chomp * Math.PI) * 1.1 : this.gape;
    this.open += (want - this.open) * Math.min(1, dt * 20);
    this.jaw.rotation.x = .02 + this.open * .62;
    this.body.rotation.x = -this.open * .1;
  }
}
