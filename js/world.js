import * as THREE from 'three';
import { rng, noise, fbm, smooth, lerp, clamp, V, blob, tint, merge, rod, ball, cone, tube } from './geo.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { uw, U, WATER, NOISE } from './water.js';

export const REX = V(62, 0, -84), MEG = V(0, 0, 128), TEMPLE = V(28, 0, -100), CAVE = V(-38, 0, -112), START = V(-6, 0, -22);
export const ISLES = [V(58, 0, 82), V(-66, 0, 96)];
const R = rng(77), TAU = Math.PI * 2;
const PAL = [[1, .16, .22], [1, .38, .1], [1, .3, .55], [.55, .16, .85], [.95, .7, .15], [.1, .7, .62], [.95, .5, .5]];

// A leaf spray: a curved rib with a wing on each side. The leaf texture cuts the wings into leaflets (kind 0 fern, 1 cycad and conifer, 2 palm). Every fern, cycad and tree crown is made of these.
function frond(len, wide, droop, kind, col, tip = col, rows = 7) {
  const pos = [], nor = [], c = [], uv = [], at = (s) => [0, Math.sin(s * droop) / droop * len * .62 - s * s * droop * len * .3, s * len];
  const put = (s, k, e) => { const p = at(s), w = wide * Math.sin(Math.pow(s, .7) * Math.PI * .9 + .2) * e; pos.push(k * w, p[1] - w * .3, p[2]); nor.push(k * e * .6, .9, .15); uv.push((kind + .02 + e * .96) / 4, .01 + s * .98); c.push(...col.map((q, i) => lerp(q * .6, tip[i], s * .55 + e * .45))); };
  for (let i = 0; i < rows; i++) for (const k of [-1, 1]) { const a = i / rows, b = (i + 1) / rows; for (const [s, e] of [[a, 0], [a, 1], [b, 1], [a, 0], [b, 1], [b, 0]]) put(s, k, e); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g;
}
// Bark wraps round a trunk. Its uv.x starts at 2, which tells the shader that this is not a leaf.
function wrapBark(g, r) { g = g.toNonIndexed(); const n = g.attributes.normal, p = g.attributes.position, uv = new Float32Array(p.count * 2), rep = Math.max(1, Math.round(r * TAU / 1.1)); for (let i = 0; i < p.count; i += 3) { let a0 = 0; for (let j = 0; j < 3; j++) { let a = Math.atan2(n.getZ(i + j), n.getX(i + j)); if (!j) a0 = a; else a -= Math.round((a - a0) / TAU) * TAU; uv.set([3 + (a / TAU + 1) * rep, p.getY(i + j) / 1.7], (i + j) * 2); } } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g; }
const plant = (l) => mergeGeometries(l.map((g) => { if (g.index) g = g.toNonIndexed(); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2).fill(1), 2)); return g; }));
const nearCave = (x, z, r) => Math.hypot(x - CAVE.x, z - CAVE.z) < r;
export class World {
  constructor(scene, leaf) {
    this.leaf = leaf; this.shade = []; this.scene = scene; this.rocks = []; this.trees = [];
    this.terrain(); this.boulders(); this.forest(); this.coral(); this.kelp(); this.eggs(); this.jellies(); this.motes(); this.volcano(); this.ground(); this.grass(); this.trees = this.trees.filter((t) => !nearCave(t.x, t.z, 12)); this.rocks = this.rocks.filter((r) => !nearCave(r.p.x, r.p.z, 11 + Math.min(3, r.r)));
  }
  grass() { // One patch of blades follows the camera and wraps round it, so there is grass wherever you look.
    const S = 44, n = matchMedia('(pointer:coarse)').matches ? 7000 : 15000, pos = [], col = [], nor = []; for (let i = 0; i < 9; i++) { const a = i * .7 + R(), h = .14 + R() * .24, w = .013, x = (R() - .5) * .26, z = (R() - .5) * .26, l = .05 + R() * .09, c = Math.cos(a), s = Math.sin(a); for (const [q, y] of [[-1, 0], [1, 0], [.75, .55], [-1, 0], [.75, .55], [-.75, .55], [-.75, .55], [.75, .55], [0, 1]]) { const k = y * y; pos.push(x + c * w * q + s * l * k, y * h * (1 - k * .12), z - s * w * q + c * l * k); nor.push(s * .25, 1, c * .25); const b = .5 + y * .8; col.push((.17 + y * .07) * b, .29 * b, .045 * b); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const m = new THREE.InstancedMesh(g, uw(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .8 }), { vpars: `uniform sampler2D uH;${NOISE}`, fpars: 'uniform sampler2D uAO;', color: 'diffuseColor.rgb*=(.7+.6*fbm(wPos.xz*.5))*mix(vec3(1.),vec3(1.35,1.02,.8),smoothstep(.45,.75,fbm(wPos.xz*.07)))*texture2D(uAO,wPos.xz/460.+.5).r;', normal: 'normal=normalize(vNormal);', // both faces of a blade take the light from above
      vert: `vec2 gt=instanceMatrix[3].xz,gc=cameraPosition.xz,gw=mod(gt-gc,${S}.)-${S / 2}.;float gd=length(gw);gw+=gc;float gh=texture2D(uH,gw/460.+.5).r;float gs=smoothstep(${S / 2}.,${S / 2 - 8}.,gd)*smoothstep(2.4,3.1,gh)*step(gh,24.)*(1.-.85*smoothstep(.5,.6,fbm(gw*.16+5.)));transformed*=gs;transformed.x+=sin(uTime*1.7+gw.x*.5+gw.y*.3)*.07*position.y*3.*gs;transformed.xz+=(gw-gt);transformed.y+=(gh-.03)/instanceMatrix[1][1];` }), n), M = new THREE.Matrix4();
    for (let i = 0; i < n; i++) { const s = .7 + R() * .8; m.setMatrixAt(i, M.makeScale(1, s, 1).setPosition(R() * S, 0, R() * S)); } m.frustumCulled = false; m.receiveShadow = true; this.scene.add(m); this.gr = m;
  }
  coast(x) { return (noise(x * .018 + 30, 4.3) - .5) * 40; }
  height(x, z) {
    const d = z - this.coast(x); let h;
    if (d < 0) h = 3.1 * smooth(0, -28, d) + smooth(-18, -62, d) * (fbm(x * .021 + 40, z * .021 + 40) * 15 - 4.5) + fbm(x * .09 + 9, z * .09 + 70) * 1.1 * smooth(-10, -40, d);
    else h = -(d * .075 + 25 * smooth(8, 78, d)) + smooth(20, 70, d) * (fbm(x * .03 + 50, z * .03 + 50) * 11 - 5);
    h = lerp(h, 3.2, smooth(34, 17, Math.hypot(x - REX.x, z - REX.z)));
    h = lerp(h, 4, smooth(30, 16, Math.hypot(x - TEMPLE.x, z - TEMPLE.z)));
    for (const i of ISLES) { const q = Math.hypot(x - i.x, z - i.z); h = lerp(h, 2.4 - q * .1, smooth(30, 9, q)); }
    const e = Math.max(Math.abs(x) - 128, -z - 122) + noise(x * .05 + 9, z * .05 + 9) * 14;
    return h + smooth(4, 60, e) * (34 + 34 * noise(x * .03 + 20, z * .03 + 20));
  }
  // Instances are split into blocks, and into land and sea, so that only near blocks in view are drawn.
  ground() { // Soft shade under every plant and rock, kept in one map of the whole island
    const n = 1024, k = n / 460, a = new Float32Array(n * n).fill(1); for (const [x, z, r, s] of this.shade) { const X = (x + 230) * k, Z = (z + 230) * k, q = Math.max(1.3, r * k); for (let j = Math.max(0, Math.floor(Z - q)); j <= Math.min(n - 1, Z + q); j++) for (let i = Math.max(0, Math.floor(X - q)); i <= Math.min(n - 1, X + q); i++) { const d = Math.hypot(i + .5 - X, j + .5 - Z) / q; if (d < 1) a[j * n + i] *= 1 - s * (1 - d) * (1 - d * d * .5); } }
    const t = new THREE.DataTexture(Uint8Array.from(a, (v) => Math.max(v, .22) * 255), n, n, THREE.RedFormat); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; U.uAO.value = t; this.shade = null;
  }
  put(g, mat, list, shadow = true, far = 260, ao = 0, dark = .5) { // ao: how wide a shade it puts on the ground
    if (ao) for (const e of list) if (e.s) this.shade.push([e.p.x, e.p.z, ao * e.s, dark]);
    const cells = new Map(), o = new THREE.Object3D(), c = new THREE.Color(); for (const e of list) { if (!e.s || nearCave(e.p.x, e.p.z, 11 + Math.min(3, e.s))) continue; const k = list.length < 40 ? 0 : `${Math.floor(e.p.x / 58)},${Math.floor(e.p.z / 58)},${e.p.y < 0}`; cells.has(k) ? cells.get(k).push(e) : cells.set(k, [e]); } let m;
    for (const l of cells.values()) { m = new THREE.InstancedMesh(g, mat, l.length);
      l.forEach((e, i) => { o.position.copy(e.p); o.rotation.set(e.rx || 0, e.ry || 0, e.rz || 0); o.scale.set(e.s * (e.sx || 1), e.s * (e.sy || 1), e.s * (e.sx || 1)); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.setRGB(...(e.c || [1, 1, 1]))); });
      m.castShadow = shadow; m.receiveShadow = true; m.computeBoundingSphere(); this.scene.add(m); (this.blocks ||= []).push({ m, far, sea: l[0].p.y < 0, any: cells.size === 1 && l.some((e) => e.p.y >= 0) }); }
    return m; }
  cull(p) { const under = p.y < 0; for (const b of this.blocks) { const s = b.m.boundingSphere; b.m.visible = (b.sea === under || (b.any && !under)) && s.center.distanceTo(p) - s.radius < (under ? Math.min(b.far, 130) : b.far); } }
  spot(land, lo = 1.6, hi = 16) { // land: height range above the sea; sea: depth range below it
    for (;;) { const x = (R() - .5) * 270, z = land ? -2 - R() * 145 : 22 + R() * 140, h = this.height(x, z), k = land ? h : -h;
      if (k < lo || k > hi || Math.hypot(x - REX.x, z - REX.z) < 25 || Math.hypot(x - TEMPLE.x, z - TEMPLE.z) < 18 || Math.hypot(x - START.x, z - START.z) < 11) continue; return V(x, h, z); }
  }
  terrain() {
    const N = 300, S = 460, g = new THREE.PlaneGeometry(S, S, N, N).rotateX(-Math.PI / 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, this.height(p.getX(i), p.getZ(i)));
    g.computeVertexNormals();
    const n = 256, data = new Float32Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) data[j * n + i] = this.height(((i + .5) / n - .5) * S, ((j + .5) / n - .5) * S);
    const half = new Uint16Array(n * n); for (let i = 0; i < data.length; i++) half[i] = THREE.DataUtils.toHalfFloat(data[i]);
    const t = new THREE.DataTexture(half, n, n, THREE.RedFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; U.uH.value = t;
    const m = new THREE.Mesh(g, uw(new THREE.MeshStandardMaterial({ roughness: .95 }), { vpars: 'varying float vSl;', vert: 'vSl=normal.y;',
      fpars: `varying float vSl;float rip(vec2 p){float w=fbm(p*.09)*7.;return pow(.5+.5*sin(p.x*1.9+p.y*.7+w+vn(p*.5)*2.),1.6)*(.4+.6*fbm(p*.05+4.));}
        uniform sampler2D uAO;`,
      color: `vec2 w=wPos.xz,wr=mat2(.8,.6,-.6,.8)*w;float n1=fbm(w*.07),n2=fbm(w*1.7),ao=texture2D(uAO,w/460.+.5).r,wet=smoothstep(.75,.1,wPos.y+n2*.2)*step(-.2,wPos.y);vec3 wn=toW(vNormal);
        float ld=smoothstep(1.9,3.3,wPos.y+(n2-.45)*2.2),rk=smoothstep(.86,.7,vSl+(n2-.5)*.18);vec3 gc=vec3(0.),gn=vec3(0.);float gr=.9;
        if(ld<.999){vec4 t=tA(2.,w*.45),q=tN(2.,w*.45);vec3 c=t.rgb*(.84+.55*tA(2.,wr*.09).a)*1.08;c*=mix(1.,.72+.42*rip(w),smoothstep(.6,-.6,wPos.y))*mix(1.,.55,wet);gc=c;gn=vec3(q.x,0.,q.y);gr=mix(q.w,.22,wet);}
        if(ld>.001){float lm=smoothstep(.44,.6,fbm(w*.16+5.))+(1.-ao)*.45;vec2 ug=w*.4,ul=wr*.36;vec4 g=tA(0.,ug),l=tA(1.,ul),q=tN(0.,ug),v=tN(1.,ul);float m=smoothstep(-.1,.1,(lm-.5)*.9+(l.a-g.a)*.4);
          float big=.62+.75*tA(0.,wr*.083).a;vec3 c=mix(g.rgb*big*1.35*mix(vec3(1.),vec3(1.5,1.08,.8),smoothstep(.5,.78,n1)),l.rgb*(.75+.5*n2)*1.15,m);vec4 r=mix(q,v,m);c*=mix(.62,1.,r.z);
          float k=smoothstep(.12,.88,ld+(mix(g.a,l.a,m)-.4)*.7*(1.-abs(ld*2.-1.)));gc=mix(gc,c,k);gn=mix(gn,vec3(r.x,0.,r.y),k);gr=mix(gr,r.w,k);}
        if(rk>.001){vec3 p=wPos*.17;vec4 t=triA(3.,p,wn),q=triN(3.,p,wn);vec3 c=t.rgb*(.75+.6*triA(3.,wPos.yzx*.031,wn.yzx).a)*mix(.6,1.,q.w)*1.15;c=mix(c,c*vec3(.55,.95,.35),smoothstep(.45,.65,fbm(w*.12))*.7*step(0.,wPos.y));float k=smoothstep(.2,.8,rk+(t.a-.4)*.6*(1.-abs(rk*2.-1.)));gc=mix(gc,c,k);gn=mix(gn,q.xyz*1.3,k);gr=mix(gr,.88,k);}
        diffuseColor.rgb=gc*ao;`,
      normal: `{float e=.06,u=smoothstep(.5,-.4,wPos.y);if(u>0.){float h=rip(w);gn+=vec3(h-rip(w+vec2(e,0)),0.,h-rip(w+vec2(0,e)))/e*.12*u*(1.-smoothstep(25.,60.,length(vViewPosition)));}normal=normalize(normal+toV(gn));roughnessFactor=gr;}` }));
    m.receiveShadow = true; m.castShadow = false; this.scene.add(m);
  }
  boulders() {
    const mat = uw(new THREE.MeshStandardMaterial({ roughness: .9 }), {
      color: `vec3 wn=toW(vNormal);vec3 tp=wPos*.33;float a=fbm(wPos.xz*.9+wPos.y*.7),b=fbm(wPos.xy*2.3+wPos.z);vec4 t=triA(3.,tp,wn),q=triN(3.,tp,wn);
        vec3 rk=t.rgb*1.25*(.7+.6*a);float un=step(wPos.y,0.);rk=mix(rk,mix(vec3(.5,.1,.24),vec3(.8,.32,.1),b)*(.5+t.a),smoothstep(.52,.68,fbm(wPos.xz*.33+wPos.y*.4+8.))*.7*un);
        float ms=smoothstep(.35,.8,wn.y+a*.4-t.a*.35)*.92;vec4 g=tA(0.,wPos.xz*.75);rk=mix(rk,g.rgb*mix(vec3(.95),vec3(.6,1.3,1.6),un)*(.7+b),ms);diffuseColor.rgb=rk*mix(.55,1.,q.w)*(.55+.45*smoothstep(-.7,.3,wn.y));`,
      normal: 'normal=normalize(normal+toV(mix(q.xyz*1.3,tN(0.,wPos.xz*.75).xzy*vec3(1.,0.,1.),ms)));' });
    for (let k = 0; k < 4; k++) {
      const g = blob(11, (v) => { const n = fbm(v.x * 1.4 + k * 9 + 20, v.y * 1.4 + v.z * 1.7 + 20), m = fbm(v.x * 4 + v.z * 3 + 30, v.y * 4 + k + 30); v.multiplyScalar(.55 + n * .75 + m * .16); v.y *= .75 + k * .14; });
      const list = []; for (let i = 0; i < 26; i++) { const land = i % 2, s = land ? .6 + R() ** 2 * 3 : 1 + R() ** 2 * 6, p = this.spot(land, land ? 1 : 4, land ? 20 : 40); for (let q = 0; q < 8; q++) p.y = Math.min(p.y, this.height(p.x + Math.cos(q * .785) * s * .6, p.z + Math.sin(q * .785) * s * .6)); p.y += s * .12; list.push({ p, s, ry: R() * TAU }); this.rocks.push({ p, r: s * .9 }); }
      this.put(g, mat, list, true, 260, 1.5, .75);
    }
  }
  forest() {
    const wind = (k, h) => `{float ph=instanceMatrix[3].x*.21+instanceMatrix[3].z*.17;float k=pow(max(position.y,0.)/${h.toFixed(1)},2.)*${k.toFixed(2)}+length(position.xz)*.02;transformed.x+=sin(uTime*1.3+ph+position.z*.6)*k;transformed.z+=cos(uTime*1.05+ph+position.x*.6)*k*.7;}`;
    const mat = (k, h, map) => uw(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .62, ...(map ? { map, alphaTest: .4, alphaToCoverage: true } : {}) }), { vert: wind(k, h), ...(map ? { color: 'bool wood=vMapUv.x>1.5;diffuseColor.rgb*=1.6;if(wood)diffuseColor.rgb*=tA(4.,vMapUv).rgb*3.1;', normal: 'if(wood){vec4 q=tN(4.,vMapUv);normal=bend(normal,vMapUv,q.xy*1.2);roughnessFactor=q.w;}' } : { color: 'const bool wood=false;' }), emis: 'if(!wood)totalEmissiveRadiance+=diffuseColor.rgb*vec3(.32,.34,.1)*pow(max(dot(normalize(vViewPosition),-normalize((viewMatrix*vec4(uSun,0.)).xyz)),0.),3.)*2.2;' });
    const G = [.09, .24, .03], G2 = [.3, .46, .07], BR = [.3, .19, .11];
    const ring = (n, y, o) => Array.from({ length: n }, (_, i) => frond(o.len * (.85 + R() * .3), o.w, o.d, o.t, o.a || G, o.b || G2, o.r).rotateX(-(o.up || 0) + (R() - .5) * .25).rotateY(i / n * TAU + (o.off || 0) + R() * .25).translate(0, y, 0));
    const fern = plant([...ring(8, 0, { len: 1, w: .24, d: 1.5, t: 0, up: .35 }), ...ring(4, .02, { len: .7, w: .2, d: 1.2, t: 0, up: .85, r: 5 })]);
    const horsetail = merge(Array.from({ length: 5 }, (_, k) => { const x = (R() - .5) * .5, z = (R() - .5) * .5, h = .7 + R() * .5, l = [rod(V(x, 0, z), V(x, h, z), .014, .006, [.2, .36, .07], 4)]; for (let i = 1; i < 6; i++) for (let j = 0; j < 4; j++) { const a = j / 4 * TAU + i + k, y = h * i / 6; l.push(cone(.007, .13 * (1.2 - i / 6), V(x, y, z), V(Math.cos(a), .8, Math.sin(a)), [.25, .44, .09], 3)); } return merge(l); }));
    const trunk = (h, r0, r1, c, bend = 0) => tube([[0, -.3, r0 * 1.3, r0 * 1.3], [bend * .3, h * .15, r0, r0], [bend * .7, h * .6, (r0 + r1) / 2, (r0 + r1) / 2], [bend, h, r1, r1]], { rows: 34, seg: 9, paint: (p) => { const k = .7 + .5 * Math.abs(Math.sin(p[1] * 9 / r0 * .16)); return c.map((v) => v * k); } }), bark = (...a) => wrapBark(trunk(...a), a[1]);
    const cycad = plant([bark(1.1, .3, .26, BR), ...ring(16, 1.05, { len: 2, w: .34, d: 1.2, t: 1, up: .5, a: [.05, .17, .05], b: [.2, .38, .1] }), ...ring(9, 1.1, { len: 1.5, w: .28, d: .8, t: 1, up: 1, a: [.07, .2, .05], b: [.28, .46, .1] }), ball(.2, 0, 1.3, 0, [.75, .4, .08], 8)]);
    const treefern = plant([bark(6, .24, .15, [.2, .12, .07], .5), ...ring(15, 6, { len: 3, w: .62, d: 1.5, t: 0, up: .45 }).map((g) => g.translate(0, 0, .5)), ...ring(8, 6.1, { len: 2, w: .46, d: 1, t: 0, up: 1 }).map((g) => g.translate(0, 0, .5))]);
    const arau = () => { const l = [bark(17, .55, .16, [.26, .17, .12])]; for (let i = 0; i < 11; i++) { const k = i / 10, y = 6.5 + k * 11; l.push(...ring(9 - Math.floor(k * 3), y, { len: 5.6 * (1 - k * .72), w: .95 * (1 - k * .45), d: .9, t: 1, up: .12 + k * .35, off: i, a: [.03, .12, .04], b: [.13, .3, .07], r: 5 })); } return plant(l); };
    const palm = plant([bark(5, .2, .13, [.42, .3, .18], 1.1), ...ring(13, 5, { len: 2.7, w: .62, d: 1.8, t: 2, up: .4, a: [.09, .25, .04], b: [.35, .5, .1] }).map((g) => g.translate(0, 0, 1.1))]);
    const list = (n, s0, s1, lo, hi, r) => Array.from({ length: n }, () => { const p = this.spot(1, lo, hi), s = lerp(s0, s1, R()), k = .75 + R() * .5; if (r) this.trees.push({ x: p.x, z: p.z, r: r * s }); p.y -= .08; return { p, s, ry: R() * TAU, c: [k, k * (.9 + R() * .2), k] }; });
    const clumps = Array.from({ length: 150 }, () => this.spot(1, 2.6, 18)), near = (n, s0, s1, w) => Array.from({ length: n }, (_, i) => { const c = clumps[i % 150], a = R() * TAU, r = Math.sqrt(R()) * w, x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r, y = this.height(x, z), k = .7 + R() * .6; return { p: V(x, y - .04, z), s: y < 2 || Math.hypot(x - REX.x, z - REX.z) < 19 || Math.hypot(x - TEMPLE.x, z - TEMPLE.z) < 11 ? 0 : lerp(s0, s1, R()), ry: R() * TAU, c: [k, k, k] }; });
    this.put(fern, mat(.05, 1, this.leaf), near(3300, .5, 1.5, 9), false, 85, .95, .42); this.put(horsetail, mat(.08, 1), near(1000, .7, 1.4, 8), false, 60);
    this.put(cycad, mat(.06, 3, this.leaf), list(120, .6, 1.25, 2.4, 14, .5), true, 260, 1.9, .6); this.put(treefern, mat(.25, 8, this.leaf), list(85, .7, 1.25, 2.8, 14, .4), true, 260, 2.2, .5);
    const am = mat(.3, 18, this.leaf); this.put(arau(), am, list(52, .8, 1.25, 4, 18, .7), true, 260, 3.6, .6); this.put(arau(), am, list(48, .6, 1.1, 4, 18, .7), true, 260, 3.6, .6);
    const pl = list(26, .8, 1.3, 1.5, 2.8, .3); for (const i of ISLES) for (let k = 0; k < 7; k++) { const a = k * 2.4, r = 2 + k, x = i.x + Math.cos(a) * r, z = i.z + Math.sin(a) * r; pl.push({ p: V(x, this.height(x, z) - .1, z), s: .9 + R() * .4, ry: R() * TAU }); this.trees.push({ x, z, r: .35 }); } this.put(palm, mat(.2, 6, this.leaf), pl, true, 260, 1.6, .4);
    const petal = merge([rod(V(), V(0, .42, 0), .012, .008, [.2, .4, .08], 4), ball(.05, 0, .43, 0, [1, .75, .1], 6), ...Array.from({ length: 6 }, (_, i) => { const a = i / 6 * TAU; return tint(new THREE.SphereGeometry(1, 6, 4).scale(.085, .02, .05).translate(.1, 0, 0).rotateZ(.35).rotateY(a).translate(0, .43, 0), 1, 1, 1); })]);
    this.put(petal, mat(.08, 1), near(700, .7, 1.2, 10).map((e) => ({ ...e, c: [[1, .5, .7], [1, .95, .85], [1, .72, .2], [.7, .5, 1]][Math.floor(R() * 4)] })), false, 55);
  }
  coral() {
    const branch = (flat) => { const l = []; const go = (a, dir, len, r, n) => { const b = a.clone().addScaledVector(dir, len), k = lerp(1.15, .5, n / 5); l.push(rod(a, b, r, r * .72, [k, k, k], 5)); if (!n) { l.push(ball(r * .85, b.x, b.y, b.z, [1.7, 1.6, 1.5], 5)); return; }
      const c = flat ? 2 : 2 + (R() > .6); for (let i = 0; i < c; i++) { const e = dir.clone(); if (flat) e.applyAxisAngle(V(0, 0, 1), (i ? 1 : -1) * (.25 + R() * .3)); else e.add(V(R() - .5, R() * .25, R() - .5).multiplyScalar(1.5)); go(b, e.normalize(), len * (.72 + R() * .2), r * .72, n - 1); } }; go(V(), V(0, 1, 0), .3, flat ? .045 : .075, flat ? 5 : 4); return merge(l); };
    const tubes = () => { const l = []; for (let i = 0; i < 8; i++) { const h = .4 + R() * .9, r = .09 + R() * .07, x = (R() - .5) * .7, z = (R() - .5) * .7; l.push(tint(new THREE.LatheGeometry([[r * .7, 0], [r, h * .5], [r * 1.12, h], [r * .95, h * 1.02], [r * .75, h * .93], [r * .6, h * .4]].map((q) => new THREE.Vector2(...q)), 12).translate(x, 0, z), (px, py) => { const k = .5 + py / h * .7; return [k, k, k]; })); } return merge(l); };
    const brain = tint(blob(13, (v) => { const a = Math.sin(v.x * 9 + Math.sin(v.z * 8) * 1.8) * Math.sin(v.z * 9 + Math.sin(v.y * 8) * 1.8); v.multiplyScalar(1 + a * .035); v.y *= .72; }), (x, y, z) => { const k = clamp((Math.hypot(x, y / .72, z) - .96) * 11, .3, 1.1); return [k, k, k]; });
    const anem = () => { const l = []; for (let i = 0; i < 40; i++) { const a = i * 2.4, r = Math.sqrt(i / 40) * .32, b = V(Math.cos(a) * r, 0, Math.sin(a) * r), e = b.clone().add(V(Math.cos(a) * r * 1.3, .5 + R() * .16, Math.sin(a) * r * 1.3)); l.push(rod(b, e, .035, .025, [1, 1, 1], 5), ball(.04, e.x, e.y, e.z, [2, 1.7, 2], 5)); } return merge(l); };
    const mat = uw(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .62, side: THREE.DoubleSide }), { color: 'diffuseColor.rgb*=.75+.5*fbm(wPos.xz*3.+wPos.y*3.);', emis: 'totalEmissiveRadiance+=diffuseColor.rgb*diffuseColor.rgb*.13;' });
    const gardens = Array.from({ length: 34 }, () => this.spot(0, 5, 32));
    const many = (n, s0, s1) => Array.from({ length: n }, () => { const c = gardens[Math.floor(R() * 34)], a = R() * TAU, r = Math.sqrt(R()) * 9, x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r, y = this.height(x, z); return { p: V(x, y - .1, z), s: y > -3 ? 0 : lerp(s0, s1, R() * R()), ry: R() * TAU, rx: (R() - .5) * .25, c: PAL[Math.floor(R() * 7)].map((v) => v * (.75 + R() * .5)) }; });
    this.put(branch(false), mat, many(110, 1, 3)); this.put(branch(false), mat, many(110, 1, 3)); this.put(branch(true), mat, many(90, 1.3, 3.4)); this.put(tubes(), mat, many(130, 1, 2.6)); this.put(brain, mat, many(90, .5, 1.9)); this.put(anem(), mat, many(110, 1, 2.2));
    // Ammonites: coiled shells that jet slowly through the sea.
    const l = []; let p = null; for (let i = 0; i <= 90; i++) { const a = i / 90 * TAU * 2.6, r = .07 * Math.exp(a * .14), q = V(0, Math.sin(a) * r * 1.6, Math.cos(a) * r * 1.6); if (p) { const k = i % 4 < 2 ? 1 : .55; l.push(rod(p, q, r * .5, r * .5, [.95 * k, .55 * k, .28 * k], 8)); } p = q; }
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; l.push(rod(p, p.clone().add(V(Math.cos(a) * .12, .28, Math.sin(a) * .12)), .025, .006, [.9, .5, .45], 4)); } l.push(ball(.05, .16, p.y, p.z, [.02, .02, .03], 7), ball(.05, -.16, p.y, p.z, [.02, .02, .03], 7));
    this.ammo = Array.from({ length: 34 }, () => { const s = this.spot(0, 7, 34); return { p: V(s.x, s.y + 1.5 + R() * 6, s.z), s: .8 + R() * 1.3, a: R() * 9 }; }); this.am = this.put(merge(l), uw(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .3, iridescence: .8, clearcoat: .6 })), this.ammo); this.am.frustumCulled = false;
  }
  kelp() {
    const l = [tint(new THREE.CylinderGeometry(.002, .0045, 1, 5, 24).translate(0, .5, 0), .4, .42, .1)];
    for (let i = 0; i < 34; i++) { const y = .05 + i / 34 * .95, g = new THREE.PlaneGeometry(.016, .11, 1, 4).translate(0, .055, 0), p = g.attributes.position; for (let k = 0; k < p.count; k++) p.setX(k, p.getX(k) * Math.sin(clamp(p.getY(k) / .11 * .9 + .1) * Math.PI)); l.push(tint(g.rotateX(.95).rotateY(i * 2.4).translate(0, y, 0), .5 + y * .4, .55 + y * .25, .08)); }
    const m = uw(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .5 }), { vert: '{float ph=instanceMatrix[3].x*.2+instanceMatrix[3].z*.17;float k=position.y;transformed.x+=(sin(uTime*.6+ph+k*3.)*.07+.03)*k;transformed.z+=cos(uTime*.5+ph+k*2.4)*.06*k;}', emis: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(.16,.2,.05)*(.3+vObj.y);' });
    const kl = []; for (let c = 0; c < 9; c++) { const o = this.spot(0, 14, 34); if (Math.hypot(o.x - MEG.x, o.z - MEG.z) < 32) continue; for (let i = 0; i < 16; i++) { const x = o.x + (R() - .5) * 17, z = o.z + (R() - .5) * 17, y = this.height(x, z), s = Math.min(-y - 2, 12 + R() * 14); if (s > 5) kl.push({ p: V(x, y - .2, z), s, ry: R() * TAU, c: [.8 + R() * .4, .9 + R() * .3, .8] }); } } this.put(merge(l), m, kl);
  }
  eggs() {
    const nest = []; for (let i = 0; i < 70; i++) { const a = R() * TAU, r = .62 + R() * .3, y = .06 + R() * .22, k = .6 + R() * .6; nest.push(rod(V(Math.cos(a) * r, y, Math.sin(a) * r), V(Math.cos(a + .7) * r, y + (R() - .3) * .16, Math.sin(a + .7) * r), .035, .02, [.36 * k, .24 * k, .12 * k], 4)); }
    const ng = merge(nest), nm = uw(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 })), eg = new THREE.SphereGeometry(1, 28, 20), p = eg.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = 1 - y * .16; p.setXYZ(i, p.getX(i) * .3 * k, y * .41 + .41, p.getZ(i) * .3 * k); } eg.computeVertexNormals();
    const beam = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: 'varying vec2 vUv;varying float vD;void main(){vUv=uv;vec4 p=modelViewMatrix*vec4(position,1.);vD=-p.z;gl_Position=projectionMatrix*p;}', fragmentShader: 'varying vec2 vUv;varying float vD;uniform float uTime;void main(){float a=pow(1.-vUv.y,2.)*smoothstep(0.,.2,vUv.y)*(.6+.4*sin(uTime*2.+vUv.x*18.));gl_FragColor=vec4(vec3(1.,.72,.25)*a*.5*exp(-vD*.008)*smoothstep(2.,7.,vD),1.);}' });
    const cols = [[.95, .85, .62], [.45, .78, .85], [.95, .55, .5], [.6, .8, .42], [.75, .6, .92]], at = [[-14, -34], [6, -44], [-32, -38], [24, -36], [-46, -58], [40, -52], [-8, -70], [18, -84], [-62, -82], [-28, -98], [84, -48], [-92, -52], [6, -112], [-70, -112]];
    this.eggList = []; for (const i of ISLES) for (let k = 0; k < 3; k++) at.push([i.x + Math.cos(k * 2.1 + 1) * 5.2, i.z + Math.sin(k * 2.1 + 1) * 5.2]);
    at.forEach(([x, z], i) => { for (const t of [...this.trees.map((t) => [t.x, t.z, t.r]), ...this.rocks.map((r) => [r.p.x, r.p.z, r.r])]) { const dx = x - t[0], dz = z - t[1], L = Math.hypot(dx, dz), m = t[2] + 1.3; if (L < m) { x = t[0] + dx / L * m; z = t[1] + dz / L * m; } }
      const o = new THREE.Group(), c = cols[i % 5], n = new THREE.Mesh(ng, nm), e = new THREE.Mesh(eg, uw(new THREE.MeshPhysicalMaterial({ color: new THREE.Color(...c), roughness: .35, clearcoat: .5 }), { color: 'float sp=smoothstep(.56,.62,fbm(vObj.xy*9.+vObj.z*11.));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.25,.13,.08),sp*.75);', emis: 'totalEmissiveRadiance+=diffuseColor.rgb*(.16+.1*sin(uTime*3.));' })); e.position.y = .1; e.castShadow = n.castShadow = n.receiveShadow = true; o.add(n, e);
      const b = new THREE.Mesh(new THREE.CylinderGeometry(.5, .8, 9, 20, 1, true).translate(0, 4.5, 0), beam); b.renderOrder = 4; o.add(b); o.position.set(x, this.height(x, z), z); this.scene.add(o); this.eggList.push({ e, b, p: o.position, got: false }); });
  }
  jellies() {
    const n = 18, tent = []; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, r = i % 2 ? .75 : .3; tent.push(new THREE.PlaneGeometry(i % 2 ? .05 : .2, 3.2, 1, 16).translate(0, -1.6, 0).rotateY(a).translate(Math.cos(a) * r, .1, Math.sin(a) * r)); }
    const m = new THREE.InstancedMesh(merge([new THREE.SphereGeometry(1, 28, 14, 0, TAU, 0, Math.PI * .56), ...tent]), new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: `varying vec3 vN,vV,vC,vP;uniform float uTime;void main(){vec3 p=position;float ph=instanceMatrix[3].x;float pu=sin(uTime*1.7+ph);float low=smoothstep(.6,-.3,p.y);p.xz*=1.+pu*.16*low;p.y+=pu*.08;
        if(position.y<-.2){float k=-position.y;p.x+=sin(uTime*1.6+k*2.1+ph)*.16*k;p.z+=cos(uTime*1.3+k*1.8+ph)*.14*k;}vP=position;vC=instanceColor;vec4 mv=modelViewMatrix*instanceMatrix*vec4(p,1.);vN=normalize(mat3(modelViewMatrix)*mat3(instanceMatrix)*normal);vV=mv.xyz;gl_Position=projectionMatrix*mv;}`,
      fragmentShader: `varying vec3 vN,vV,vC,vP;void main(){float f=pow(1.-abs(dot(normalize(vN),normalize(vV))),1.6);float a=atan(vP.z,vP.x);float t=vP.y<-.05?(1.+vP.y/3.4)*.5:f*1.1+.1+.25*pow(.5+.5*sin(a*16.),6.)*(1.-vP.y);gl_FragColor=vec4(vC*t*1.25*exp(length(vV)*-.02)*smoothstep(2.5,9.,length(vV)),1.);}` }), n);
    const c = new THREE.Color(); this.jl = Array.from({ length: n }, (_, i) => { const s = this.spot(0, 15, 34); m.setColorAt(i, c.setRGB(...[[.9, .3, 1], [.25, .75, 1], [1, .45, .55], [.35, 1, .8]][i % 4])); return { p: V(s.x, -5 - R() * 7, s.z), s: .5 + R() * .9, ph: R() * 9 }; });
    m.frustumCulled = false; m.renderOrder = 3; this.scene.add(m); this.jm = m; this.jo = new THREE.Object3D();
  }
  motes() { // plankton in the sea, drifting spores on land
    const n = 1300, p = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) p[i] = R() * 50; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { ...U, uPx: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'uniform float uTime,uPx;varying float vA,vU;void main(){vec3 p=position+vec3(sin(uTime*.3+position.y)*.8+uTime*.3,uTime*-.16,cos(uTime*.25+position.x)*.8);p=mod(p-cameraPosition,50.)-25.;float d=length(p);vec3 w=p+cameraPosition;vU=step(cameraPosition.y,0.);vA=smoothstep(25.,12.,d)*smoothstep(.8,3.,d)*(.4+.6*fract(position.x*7.3));if((w.y<0.)!=(cameraPosition.y<0.))vA=0.;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);gl_PointSize=uPx*(26.+30.*fract(position.z*3.1))/d*mix(.022,.045,vU);}',
      fragmentShader: 'varying float vA,vU;uniform vec3 uLight;void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(mix(vec3(1.,.85,.5)*.8,uLight+.25,vU)*vA*smoothstep(.5,.1,r)*.6,1.);}' }));
    m.frustumCulled = false; m.renderOrder = 5; this.scene.add(m); this.pk = m;
  }
  volcano() {
    const g = new THREE.ConeGeometry(1, 1, 120, 70, true), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const h = p.getY(i) + .5, a = Math.atan2(p.getZ(i), p.getX(i)); let r = lerp(1, .13, Math.pow(h, .55)); r *= 1 + (noise(a * 5 + 30, h * 5) - .5) * .25 + (noise(a * 14 + 60, h * 9) - .5) * .1; p.setXYZ(i, Math.cos(a) * r * 130, h * 128 - (h > .97 ? 5 : 0) + noise(a * 6 + 9, 3) * 6 * h, Math.sin(a) * r * 130); } g.computeVertexNormals();
    const m = new THREE.Mesh(g, uw(new THREE.MeshStandardMaterial({ roughness: .95, side: THREE.DoubleSide }), { color: 'float a=fbm(vec2(atan(vObj.z,vObj.x)*9.,vObj.y*.05)),b=fbm(wPos.xy*.06);vec4 vt=tA(3.,vec2(atan(vObj.z,vObj.x)*6.,vObj.y*.03));diffuseColor.rgb=mix(vec3(.13,.085,.08),vec3(.34,.24,.2),a)*(.5+1.3*vt.a);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.09,.15,.05),smoothstep(62.,20.,vObj.y+b*34.));',
      emis: 'float la=fbm(vec2(atan(vObj.z,vObj.x)*7.+3.,vObj.y*.02));float lv=smoothstep(.045,.0,abs(la-.47))*smoothstep(45.,112.,vObj.y+fbm(wPos.xy*.1)*20.)+smoothstep(118.,124.,vObj.y);totalEmissiveRadiance+=vec3(5.,.95,.12)*lv*(.75+.35*fbm(vec2(vObj.x*.2,vObj.y*.2+uTime*1.2)));' }));
    m.position.set(-34, -6, -270); this.scene.add(m); this.vent = V(-34, 124, -270);
    const n = 90, q = new Float32Array(n * 3), s = new THREE.BufferGeometry(); for (let i = 0; i < n; i++) q.set([i / n, R(), R()], i * 3); s.setAttribute('position', new THREE.BufferAttribute(q, 3));
    const sm = new THREE.Points(s, new THREE.ShaderMaterial({ uniforms: { ...U, uPx: this.pk.material.uniforms.uPx }, transparent: true, depthWrite: false, vertexShader: 'uniform float uTime,uPx;varying float vL,vR;void main(){float l=fract(position.x+uTime*.018);vL=l;vR=position.z;vec3 p=vec3(-34.+l*l*95.+(position.y-.5)*(12.+l*46.),122.+l*92.,-270.+(position.z-.5)*(12.+l*46.));vec4 v=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=uPx*10.*(16.+l*62.)/-v.z;}',
      fragmentShader: `${NOISE}varying float vL,vR;uniform vec3 uTint;uniform float uTime;void main(){vec2 q=gl_PointCoord*2.-1.;float r=length(q)+fbm(q*1.6+vR*20.+uTime*.05)*.75;float a=smoothstep(1.05,.3,r)*smoothstep(0.,.06,vL)*(1.-vL)*.42;vec3 c=mix(vec3(.2,.15,.16),vec3(.62,.52,.5),clamp(.5-q.y*.5+vL*.3,0.,1.));c+=vec3(1.6,.4,.05)*smoothstep(.14,.0,vL);gl_FragColor=vec4(c*uTint,a);}` })); sm.frustumCulled = false; sm.renderOrder = 1; this.scene.add(sm); this.smoke = sm;
  }
  update(dt, t) {
    const o = this.jo; this.jl.forEach((j, i) => { o.position.set(j.p.x + Math.sin(t * .1 + j.ph) * 4, j.p.y + Math.sin(t * .4 + j.ph) * 1.6, j.p.z + Math.cos(t * .12 + j.ph) * 4); o.rotation.set(Math.sin(t * .3 + j.ph) * .2, 0, Math.cos(t * .27 + j.ph) * .2); o.scale.setScalar(j.s); o.updateMatrix(); this.jm.setMatrixAt(i, o.matrix); }); this.jm.instanceMatrix.needsUpdate = true;
    this.ammo.forEach((a, i) => { o.position.set(a.p.x + Math.sin(t * .16 + a.a) * 5, a.p.y + Math.sin(t * .5 + a.a) * .5, a.p.z + Math.cos(t * .16 + a.a) * 5); o.rotation.set(Math.sin(t + a.a) * .1, t * .16 + a.a, 0); o.scale.setScalar(a.s); o.updateMatrix(); this.am.setMatrixAt(i, o.matrix); }); this.am.instanceMatrix.needsUpdate = true;
    for (const e of this.eggList) if (!e.got) e.e.rotation.z = Math.sin(t * 9 + e.p.x) * .09 * Math.max(0, Math.sin(t * 1.4 + e.p.z));
  }
  collide(p, r, land) {
    if (land) for (const k of this.trees) { const dx = p.x - k.x, dz = p.z - k.z, m = k.r + r, L = Math.hypot(dx, dz); if (L < m && L > 1e-4) { p.x += dx * (m - L) / L; p.z += dz * (m - L) / L; } }
    for (const k of this.rocks) { const dx = p.x - k.p.x, dy = land ? 0 : p.y - k.p.y, dz = p.z - k.p.z, m = k.r * (land ? .85 : 1) + r, L = Math.hypot(dx, dy, dz); if (L < m && L > 1e-4 && Math.abs(p.y - k.p.y) < k.r + r) { const f = (m - L) / L; p.x += dx * f; p.y += dy * f; p.z += dz * f; } }
  }
}
