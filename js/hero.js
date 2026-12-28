// The hero: a young explorer with tousled light-brown hair. Blender makes the body, the clothes and the face (models/boy.py). outfit.js makes the hair and the backpack.
import * as THREE from 'three';
import { merge, ball, tint, foil, lerp, smooth, clamp, damp, V } from './geo.js';
import { uw } from './water.js';
import { hair, ringlets, flower, backpack } from './outfit.js';
import { model } from './model.js';
import { Gait, bend } from './gait.js';
import { HATS, RAINBOW, hat, paint } from './hats.js';

const BOY = await model('boy'), SHARED = new Set(Object.values(BOY)); // meshes that more than one hero can use
let GIRL = null; export const girl = () => (GIRL ||= model('girl').then((m) => { m.curls = ringlets(); m.flower = flower(); for (const q of Object.values(m)) SHARED.add(q); return m; }).catch((e) => { GIRL = null; throw e; })); // only loaded to play together
// Strands are drawn in the shader, and each size fades out before it is thinner than a pixel.
const STRANDS = `{diffuseColor.rgb*=uHair;float px=length(fwidth(vObj))/max(length(vObj.xz),.02);for(int i=0;i<3;i++){float f=i==0?26.:i==1?62.:135.;float v=vn(vec2(vHs.x*f,vHs.y*2.5+float(i)*7.));diffuseColor.rgb*=1.+(smoothstep(.15,.85,v)-.5)*(i==0?.5:.85)*(1.-smoothstep(.25,.7,px*f));}}`;
// The pose and the sizes that models/boy.py uses.
const EYE = { x: .0585, y: 0, z: .1225, r: .04 }, ARM = .75, LEG = .1, SH = [.112, .318, -.004], HIP = [.062, -.045, 0], UPPER = .145, FORE = .13, THIGH = .235, SHIN = .225, SOLE = .055, BALL = .055, HEEL = .055, TALL = .56, SKIN = [.74, .44, .31];
// Skin detail is drawn in the shader so it stays sharp close up: blush, freckles, lips, nostrils and lid shadows.
const FACE = `{vec3 p=vObj,c=diffuseColor.rgb*uSkin;float x=abs(p.x),y=p.y,fr=smoothstep(.03,.09,p.z),aa=length(fwidth(p))*.8+.0002;
  c*=.94+.12*fbm(p.xy*38.+p.z*30.);
  c=mix(c,vec3(.88,.25,.18),fr*(.46*exp(-(pow((x-.092)/.036,2.)+pow((y+.048)/.03,2.)))+.26*exp(-(pow(p.x/.02,2.)+pow((y+.03)/.015,2.)))));
  vec2 fq=p.xy*135.+7.,fi=floor(fq),ff=fract(fq)-.5-(vec2(h21(fi+2.),h21(fi+5.))-.5)*.5;float fk=h21(fi+11.);
  c*=1.-vec3(.3,.42,.5)*step(.45,fk)*smoothstep(.12+.14*fk,.04,length(ff))*fr*exp(-pow((y+.026)/.024,2.))*smoothstep(.12,.09,x)*(1.-smoothstep(.2,.6,aa*135.));
  c*=1.-vec3(.03,.06,.07)*fr*exp(-pow((length(vec2(x-.0585,y))-.04)/.006,2.));
  float t=clamp(1.-pow(x/.04,2.),0.,1.),d=y-(-.079+x*x*7.5),up=(.0058+.0022*exp(-pow((x-.011)/.007,2.))-.0016*exp(-pow(x/.005,2.)))*sqrt(t),lo=.0105*t;
  c=mix(c,vec3(.66,.2,.17)*(.92+.16*vn(vec2(p.x*900.,1.))),fr*.55*smoothstep(up+aa,up-aa,d)*smoothstep(-lo-aa,-lo+aa,d)*step(x,.04));
  c=mix(c,vec3(.2,.045,.035),fr*.85*(1.-smoothstep(.0012*sqrt(t)+.0003,.0012*sqrt(t)+.0003+aa,abs(d)))*smoothstep(.045,.038,x));
  c=mix(c,vec3(.24,.08,.05),fr*.55*smoothstep(1.,.4,length(vec2((x-.0063)/.0036,(y+.042)/.0025))));
  diffuseColor.rgb=c;}`;
// Eyes: a brown iris with rays and a dark rim, a pupil, a soft shadow under the lid and a glint.
const EYES = `float gl=0.;{vec2 q=vec2(abs(vObj.x)-.0572,vObj.y)*.82;float s=sign(vObj.x),r=length(q),aa=length(fwidth(vObj.xy))*.8+.0002,an=atan(q.y,q.x*s);
  vec3 w=vec3(.8,.78,.75)*mix(vec3(1.),vec3(1.,.8,.76),smoothstep(.02,.036,r));
  float ray=.65+.7*vn(vec2(an*9.+20.,r*160.));vec3 ir=mix(vec3(.24,.105,.035),vec3(.09,.036,.014),smoothstep(.008,.02,r))*ray;ir*=1.+1.1*smoothstep(.004,-.013,q.y);ir*=1.-.75*smoothstep(.0168,.0205,r);
  w=mix(w,ir,smoothstep(.0208+aa,.0208-aa,r));w=mix(w,vec3(.006),smoothstep(.0102+aa,.0102-aa,r));w*=mix(1.,.6,smoothstep(.014,.028,q.y));
  vec2 h=vec2(vObj.x-s*.0572-.0062,q.y-.0068),h2=vec2(vObj.x-s*.0572+.006,q.y+.0075);gl=smoothstep(.0055+aa,.0055-aa,length(h))+.35*smoothstep(.0024+aa,.0024-aa,length(h2));diffuseColor.rgb=mix(w,vec3(1.),min(gl,1.));}`;
// Cloth. `kind` says what each part is made of: 0 skin, 1 shirt, 2 cloth, 3 leather, 4 wool, 5 metal, 6 scarf.
const CLOTH = `{float px=length(fwidth(vObj)),fd=1.-smoothstep(.0009,.0034,px),bl=fbm(vObj.xy*21.+vObj.z*17.+4.);vec2 q=vec2(atan(vObj.x,vObj.z)*.12,vObj.y);
  if(vK<.5)diffuseColor.rgb*=(.95+.1*bl)*uSkin;else if(vK<2.5||vK>5.5){if(vK<1.5)diffuseColor.rgb*=uHide;float w=.5+.5*sin(q.x*2600.)*sin(q.y*2600.);diffuseColor.rgb*=(.84+.32*bl)*mix(1.,.8+.36*w,fd);}
  else if(vK<3.5)diffuseColor.rgb*=(.7+.6*bl)*mix(1.,.86+.28*vn(q*420.),fd);else if(vK<4.5)diffuseColor.rgb*=mix(1.,.8+.4*vn(q*700.),fd);}`;
const X = V(1, 0, 0), E = new THREE.Euler(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), m0 = new THREE.Matrix4(), a0 = V(), a1 = V(), a2 = V(), a3 = V();
export class Hero {
  constructor(scene) {
    const R = this.root = new THREE.Group(), B = this.body = new THREE.Group(); B.position.y = TALL; R.add(B); scene.add(R); this.u = { uHit: { value: 0 }, uGold: { value: 0 }, uFlow: { value: 0 }, uHide: { value: new THREE.Color(1, 1, 1) }, uSkin: { value: new THREE.Color(1, 1, 1) }, uHair: { value: new THREE.Color(1, 1, 1) } };
    const GLOW = 'totalEmissiveRadiance+=diffuseColor.rgb*.13;totalEmissiveRadiance+=vec3(1.,.1,.05)*uHit*.5+vec3(1.,.6,.1)*uGold*.12;', mat = (o = {}, x = {}) => uw(new THREE.MeshPhysicalMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .74, ...o }), { uniforms: this.u, fpars: 'uniform float uHit,uGold;', color: 'diffuseColor.rgb*=.86+.28*fbm(vObj.xy*17.+vObj.z*13.+4.);', emis: GLOW, ...x });
    const soft = (tone) => mat({ roughness: .55, sheen: .2, sheenColor: new THREE.Color(1, .4, .25) }, { uniforms: { ...this.u, uTone: tone }, fpars: 'uniform float uHit,uGold;uniform vec3 uTone;', color: 'diffuseColor.rgb*=uTone*(.94+.12*fbm(vObj.xy*38.+vObj.z*30.));' }), S = soft({ value: new THREE.Color(1, 1, 1) }), H = mat({ roughness: .5, clearcoat: .2, clearcoatRoughness: .45 }, { color: STRANDS, fpars: 'uniform float uHit,uGold;uniform vec3 uHair;varying vec2 vHs;', vpars: 'uniform float uFlow;attribute vec2 hs;varying vec2 vHs;', vert: 'vHs=hs;float hk=smoothstep(.08,-.2,position.y)+smoothstep(.235,.27,length(position))*.35;float hp=position.x*14.+position.z*9.;transformed.x+=(sin(uTime*2.1+hp)+sin(uTime*5.3+hp*1.7)*.5*uFlow)*.009*hk;transformed.z+=(sin(uTime*2.6+hp)*.007-uFlow*(.075+.02*sin(uTime*9.+hp)))*hk;transformed.y+=uFlow*hk*(.045+.012*sin(uTime*8.+hp));' }), add = (g, p, m = S) => { const o = new THREE.Mesh(g, m); o.castShadow = true; o.receiveShadow = m !== H; p.add(o); return o; };
    // The bones, in the order that models/boy.py gives them. The skin is bound in the pose of the model: arms and legs a little out.
    const bone = (p, x, y, z, a = 0) => { const b = new THREE.Bone(); b.position.set(x, y, z); b.rotation.z = a; p.add(b); return b; }, hips = this.hips = bone(B, 0, 0, 0), chest = this.chest = bone(hips, 0, .07, 0), up = V(0, -.07, 0);
    this.arms = [-1, 1].map((s) => { const a = bone(chest, s * SH[0], SH[1] + up.y, SH[2], s * ARM), b = bone(a, 0, -UPPER, 0), c = bone(b, 0, -FORE, 0); return [a, b, c]; }); this.legs = [-1, 1].map((s) => { const a = bone(hips, s * HIP[0], HIP[1], HIP[2], s * LEG), b = bone(a, 0, -THIGH, 0), c = bone(b, 0, -SHIN, 0, -s * LEG), d = bone(c, 0, -.03, BALL); return [a, b, c, d]; });
    const body = this.skin = new THREE.SkinnedMesh(BOY.body, mat({}, { color: CLOTH, vpars: 'attribute float kind;varying float vK;', vert: 'vK=kind;', fpars: 'uniform float uHit,uGold;uniform vec3 uHide,uSkin;varying float vK;' })); body.castShadow = body.receiveShadow = true; body.frustumCulled = false; B.add(body); R.updateMatrixWorld(true); body.bind(new THREE.Skeleton([hips, chest, ...this.arms.flat(), ...this.legs.flat()]), body.matrixWorld);
    const pk = add(backpack(), chest, mat({ roughness: .62 })); pk.position.copy(up);
    const hd = this.head = new THREE.Group(); hd.position.set(0, .562 + up.y, .005); hd.scale.setScalar(.93); chest.add(hd);
    const face = add(BOY.face, hd, mat({ roughness: .5, sheen: .25, sheenColor: new THREE.Color(1, .4, .25), clearcoat: .12, clearcoatRoughness: .5 }, { color: FACE, fpars: 'uniform float uHit,uGold;uniform vec3 uSkin;' })), brows = add(BOY.hair, hd, soft(this.u.uHair)), lid = soft(this.u.uSkin);
    this.eyes = new THREE.Group(); hd.add(this.eyes); add(merge([-1, 1].map((s) => tint(new THREE.SphereGeometry(EYE.r, 40, 30).translate(s * EYE.x, EYE.y, EYE.z), 1, 1, 1))), this.eyes, mat({ roughness: .12, clearcoat: 1, clearcoatRoughness: .05 }, { color: EYES, emis: 'totalEmissiveRadiance+=vec3(1.1)*gl;' }));
    this.lids = [-1, 1].map((s) => { const o = new THREE.Group(); o.position.set(s * EYE.x, EYE.y, EYE.z); hd.add(o); add(tint(new THREE.SphereGeometry(EYE.r + .0011, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), ...SKIN.map((v, i) => v * [.9, .8, .78][i])), o, lid); return o; }); // the lids that turn down to blink
    const locks = add(hair(), hd, H); locks.scale.set(.815, .84, .885); locks.position.set(0, .025, -.017); this.k = 1; this.look = { face, brows, locks, soft, add, boy: locks.geometry };
    this.mask = add(merge([tint(new THREE.TorusGeometry(1, .14, 10, 36).scale(.128, .066, .1).translate(0, .006, .196), .98, .78, .05), tint(new THREE.TorusGeometry(.2, .012, 6, 40).rotateX(Math.PI / 2), .05, .05, .07)]), hd); const gl = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12).scale(.12, .06, .02).translate(0, .006, .2), new THREE.MeshPhysicalMaterial({ color: 0x9fe8ff, transparent: true, opacity: .28, roughness: .05, depthWrite: false })); this.mask.add(gl);
    this.mask.position.z = -.014;
    this.fins = this.legs.map(([, , c]) => add(foil([-.05, -.04, .05], [.05, -.04, .05], [-.1, -.05, .36], [.1, -.05, .36], .008, [0, 1, 0], [.98, .78, .05]), c));
    const G = [1.15, .74, .16], cr = [tint(new THREE.CylinderGeometry(.158, .15, .04, 40, 1, true), ...G), tint(new THREE.TorusGeometry(.151, .008, 8, 44).rotateX(Math.PI / 2).translate(0, -.02, 0), ...G)]; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, x = Math.sin(a) * .16, z = Math.cos(a) * .16; cr.push(tint(new THREE.ConeGeometry(.034, .075, 4).scale(1, 1, .4).rotateY(a).translate(x, .054, z), ...G), ball(.012, x * 1.02, .096, z * 1.02, G, 8), ball(.0125, x * 1.0, 0, z * 1.0, [[1.3, .1, .2], [.1, .5, 1.4], [.1, 1.1, .4]][i % 3], 8)); }
    this.crown = add(merge(cr), hd, mat({ metalness: .75, roughness: .22 }, { color: '', emis: 'totalEmissiveRadiance+=diffuseColor.rgb*.22;' })); this.crown.scale.setScalar(1.12); this.crown.position.set(0, .2, -.012); this.crown.rotation.x = -.06; this.crown.visible = false;
    this.wave = this.toss = 0; this.cock = false; this.blink = 2; this.p = {}; this.ph = 0; this.t = Math.random() * 20; this.mode = ''; this.mix = 1; this.old = [...this.arms.flat(), ...this.legs.flat()].map((b) => [b, b.quaternion.clone()]); this.dip = this.dipV = this.acc = this.was = 0;
    this.gait = new Gait([-1, 1].map((s, i) => ({ x: s * .068, z: .035, walk: i / 2, run: i / 2 })), TALL - .045);
  }
  dress({ shirt, hair = [1, 1, 1], skin = [1, 1, 1], flower = [1, 1, 1], her, tall = 1 }) { this.own = shirt; this.shirt(); this.u.uHair.value.setRGB(...hair); this.u.uSkin.value.setRGB(...skin); this.petal = flower; this.tall = tall; this.her = !!her; if (her) girl().then((m) => { if (this.her && !this.gone) this.be(m); }).catch(() => {}); else this.be(null); }
  be(m) { // her own face, ringlets and height, on the same body
    const L = this.look; L.face.geometry = (m || BOY).face; L.brows.geometry = (m || BOY).hair; L.locks.geometry = m ? m.curls : L.boy; this.root.scale.setScalar(this.k = this.tall); this.head.scale.setScalar(m ? .885 : .93);
    if (m && !L.flower) { L.flower = L.add(m.flower, this.head, L.soft({ value: new THREE.Color(...this.petal) })); L.flower.position.set(-.142, .098, .078); L.flower.rotation.set(-.35, -1.05, .2, 'YXZ'); } if (L.flower) L.flower.visible = !!m && !this.hat;
  }
  // Things to wear: a hat and a colour, as numbers from hats.js.
  wear(h = 0, c = 0) { this.col = c; this.shirt(); if ((this.hatN || 0) === h) return; this.hatN = h; this.hat?.removeFromParent(); this.hat = hat(h); const L = this.look; L.locks.scale.y = HATS[h]?.flat ? .7 : .84; if (L.flower) L.flower.visible = !!this.her && !this.hat; if (this.hat) { this.hat.scale.setScalar(.178); this.hat.position.set(0, HATS[h].flat ? .085 : HATS[h].id === 'party' ? .15 : .1, -.022); this.hat.rotation.x = HATS[h].id === 'party' ? -.14 : -.07; this.head.add(this.hat); } }
  shirt() { const v = this.u.uHide.value; if (this.col) paint(this.col, this.t || 0, 'shirt', v); else v.setRGB(...(this.own || [1, 1, 1])); }
  remove() { this.gone = true; this.hat?.removeFromParent(); this.look.boy.dispose(); this.root.removeFromParent(); this.root.traverse((o) => { if (!SHARED.has(o.geometry)) o.geometry?.dispose(); o.material?.dispose(); o.skeleton?.dispose(); }); }
  // mode: idle, run, air, swim or ride. Call this first, then put the root in its place, then call place().
  update(dt, mode, sp, pitch, turn) {
    if (this.floating) mode = 'air'; // the light of the mother ship lifts him
    const foot = mode === 'run' || mode === 'idle'; if (mode !== 'climb') this.grip = null; if (mode === 'idle') mode = 'run'; if (mode !== this.mode) { for (const o of this.old) o[1].copy(o[0].quaternion); this.mix = 0; if (this.mode === 'air' && foot) this.dipV = -1.15; this.mode = mode; this.landing = foot; }
    if (this.col === RAINBOW) this.shirt(); if (this.hat?.blade) this.hat.blade.rotation.y += dt * (4 + Math.abs(sp) * 2.5);
    this.dt = dt; this.foot = foot; this.sp = sp; this.pitch = pitch; this.turn = turn; this.t += dt; this.ph += dt * (4.5 + sp * .35); this.mix = Math.min(1, this.mix + dt / (foot ? .13 : .22)); this.wave = Math.max(0, this.wave - dt); this.toss = Math.max(0, this.toss - dt); this.spin = mode === 'air' ? Math.max(0, (this.spin || 0) - dt / .5) : 0; this.u.uHit.value *= Math.exp(-dt * 5); if (dt > 0) { this.acc += (clamp((sp - this.was) / dt / 30, -1, 1) - this.acc) * damp(9, dt); this.was = sp; } this.dipV += (-this.dip * 260 - this.dipV * 19) * dt; this.dip += this.dipV * dt;
    this.u.uFlow.value += ((foot && sp < .4 ? .06 : clamp(sp / 16, .1, 1)) - this.u.uFlow.value) * damp(4, dt); this.mask.visible = mode === 'swim' || !!this.wet; for (const x of this.fins) x.visible = mode === 'swim'; this.blink -= dt; for (const l of this.lids) l.rotation.x = lerp(-.8, .62, clamp(1 - Math.abs(this.blink - .08) / .08)); if (this.blink < 0) this.blink = 2 + Math.random() * 3;
  }
  // `ground` gives the height of the land. It is not needed in the water or on an animal.
  place(ground) {
    const { dt, foot, mode, sp, turn, t, gait: G, wave } = this; if (dt === undefined) return; const R = this.root, B = this.body, g = this.p, k = damp(12, dt), L = (n, v, r = k) => (g[n] = g[n] === undefined ? v : g[n] + (v - g[n]) * r);
    if (foot) { if (this.landing && ground) { R.updateMatrixWorld(true); G.land(this.legs.map(([, , c]) => { a0.set(0, 0, BALL).applyMatrix4(c.matrixWorld); a0.y = ground(a0.x, a0.z); return a0.clone(); })); this.landing = false; } if (ground) G.update(dt, R.position, R.rotation.y, this.k, ground); } else G.reset();
    const run = foot ? G.pace : 0, go = foot ? clamp(G.speed / 1.6) : 0, sw = foot ? G.swing : 0, bob = foot ? G.bob : 0, still = foot ? 1 - go : 0, f = this.ph, s = Math.sin(f), br = Math.sin(t * 1.9), sway = Math.sin(t * .55) * still, look = Math.sin(t * .37) * Math.sin(t * .23 + 1) * still;
    // How the body leans, turns and rises. az: arms out from the side.
    const P = { bx: 0, by: TALL, bz: 0, cx: 0, a0: [0, 0], a1: [-.25, -.25], az: .13, l0: [0, 0], l1: [.05, .05], hx: 0, hz: 0 };
    if (foot) { P.bx = lerp(.03, .17, run) * go + this.acc * .2; P.by = TALL + this.dip * .11 - lerp(.016, .056, run) * go + bob * lerp(.008, .034, run) * go - .004 * still + br * .0012; P.bz = turn * .2 * clamp(sp / 7); P.cx = .02 * br * still + run * .05; const A = lerp(.5, .95, run) * go; P.a0 = [-sw * A + .06 * still + run * .1, sw * A + .06 * still + run * .1]; P.a1 = [0, 1].map((i) => -.2 - .1 * go - run * (1.15 + (i ? sw : -sw) * -.25)); P.az = .15 + .012 * br * still; P.hx = -P.bx * .85 + bob * .025 * go; }
    if (mode === 'air') { P.bx = .1; P.a0 = [-.5, -1.1]; P.a1 = [-.7, -.5]; P.az = .95; P.l0 = [-1.05, .1]; P.l1 = [1.25, .85]; P.hx = .05; if (this.spin > .15) { P.a0 = [-1.3, -1.3]; P.a1 = [-1.2, -1.2]; P.az = .2; P.l0 = [-1.9, -1.9]; P.l1 = [2, 2]; P.hx = .4; } }
    if (mode === 'swim') { P.bx = 1.45 - this.pitch; P.by = .1; P.a0 = [-2.7 + s * .5, -2.7 + s * .5]; P.a1 = [-.2, -.2]; P.az = .35 + Math.max(0, -s) * .5; P.l0 = [Math.sin(f * 1.7) * .4, -Math.sin(f * 1.7) * .4]; P.l1 = [.18 + Math.max(0, Math.cos(f * 1.7)) * .35, .18 + Math.max(0, -Math.cos(f * 1.7)) * .35]; P.hx = -.75; }
    if (mode === 'ride') { P.by = .1 + Math.sin(f * .5) * .012; P.bx = .12 + sp * .006; P.a0 = [-.95, -.95]; P.a1 = [-.5, -.5]; P.l0 = [-1.1, -1.1]; P.l1 = [1.05, 1.05]; P.lz = 1.05; P.hx = -.08; if (this.rodeo) { P.a0 = [-.95, -2.7 + Math.sin(t * 9) * .25]; P.a1 = [-.5, -.35]; } }
    if (mode === 'climb') { const y = this.grip ? (this.grip[0].y + this.grip[1].y) / 2 - R.position.y : 1.1, u = smooth(1.13 * this.k, .74 * this.k, y); P.bx = lerp(-.1, .1, u); P.l0 = [0, 1].map((i) => lerp(-.25, -1.15, u) + Math.sin(t * 7.5 + i * Math.PI) * lerp(.34, .2, u)); P.l1 = [0, 1].map((i) => lerp(.55, 1.5, u) + Math.sin(t * 7.5 + i * Math.PI + 1) * .28); P.lz = .12; P.hx = lerp(-.5, -.1, u) + (this.peer ? .35 : 0); P.hy = this.peer ? 1.05 : 0; }
    B.rotation.set(L('bx', P.bx) + smooth(0, 1, 1 - (this.spin || 1)) * 6.2832, 0, L('bz', P.bz)); const fast = foot ? damp(30, dt) : k; B.position.set(0, L('by', P.by, fast), 0);
    // The hips and the chest turn against each other, and the weight moves over the foot that stands.
    this.hips.rotation.set(0, -sw * .13 * go, sway * .03 + Math.sin(6.283 * (G.ph - .1)) * .035 * go * (foot ? 1 : 0)); this.hips.position.x = sway * .012 + Math.sin(6.283 * (G.ph + .07)) * -.01 * go; this.chest.rotation.set(L('cx', P.cx), sw * lerp(.2, .3, run) * go + look * .12, -sway * .045);
    const set = (b, x, y, z) => { q0.setFromEuler(E.set(x, y, z)); b.quaternion.copy(q0); };
    this.arms.forEach(([a, b, c], i) => { const q = i ? 1 : -1; if (i && (this.cock || this.toss > 0)) { const w = this.toss / .34, f = damp(26, dt); set(a, L('a1', this.cock ? -2.75 : lerp(-.75, -2.9, w * w), f), 0, L('z1', .22, f)); set(b, L('b1', this.cock ? -1.25 : -.15, f), 0, L('y1', 0, f)); set(c, 0, 0, L('w1', 0)); return; } const wv = i && wave > 0; set(a, L('a' + i, wv ? -.1 : P.a0[i], foot && !wv && run > .2 ? damp(28, dt) : k), 0, L('z' + i, wv ? 2.5 + Math.sin(wave * 14) * .22 : q * P.az)); set(b, L('b' + i, wv ? -.25 : P.a1[i]), 0, L('y' + i, wv ? .25 + Math.sin(wave * 14 - .7) * .35 : -q * (.06 + run * .35))); set(c, .05 * s, 0, L('w' + i, wv ? Math.sin(wave * 14 - 1.3) * .3 : 0)); });
    this.head.rotation.set(L('hx', P.hx), L('hy', (P.hy || 0) - turn * .35 + look * .5 - (foot ? sw * .12 * go : 0)), -this.chest.rotation.z - sway * .02);
    if (mode === 'climb' && this.grip) this.reach();
    if (foot && ground) this.stand(); else this.legs.forEach(([a, b, c, d], i) => { set(a, P.l0[i], 0, (i ? 1 : -1) * (P.lz || .04)); set(b, P.l1[i], 0, 0); set(c, mode === 'swim' ? .9 : mode === 'ride' ? .1 : .45, 0, 0); set(d, 0, 0, 0); });
    if (this.mix < 1) { const w = smooth(0, 1, this.mix); for (const [b, q] of this.old) { if (foot && this.arms.flat().includes(b)) continue; b.quaternion.copy(q0.copy(q).slerp(b.quaternion, w)); } }
  }
  // Put both hands on the rock.
  reach() {
    this.root.updateMatrixWorld(true); m0.copy(this.chest.matrixWorld).invert(); this.chest.getWorldQuaternion(q2).invert(); this.arms.forEach(([a, b, c], i) => { const s = i ? 1 : -1; a2.copy(this.grip[i]).applyMatrix4(m0); a3.set(-s * .75, .6, -.25); const e = bend(a.position, a2, UPPER, FORE, a3, -1, q0); a.quaternion.copy(q0); b.quaternion.setFromAxisAngle(X, e); c.quaternion.setFromEuler(E.set(-.55, 0, 0)); });
  }
  // Bend each leg so that its foot is where the gait has put it.
  stand() {
    const R = this.root, hips = this.hips, K = this.k; hips.position.y = 0; R.updateMatrixWorld(true); let low = 0;
    // The hips come down when a leg does not reach, for example on a slope.
    const feet = this.gait.feet.map((f, i) => { const h = f.heel, c = Math.cos(h), s = Math.sin(h), a = a0.set(0, h > 0 ? SOLE * c + BALL * s : SOLE * c - HEEL * s, h > 0 ? -BALL * c + SOLE * s : -BALL - HEEL + HEEL * c + SOLE * s).multiplyScalar(K), y = f.yaw, p = V(f.p.x + a.z * Math.sin(y), f.p.y + a.y, f.p.z + a.z * Math.cos(y)); a1.set(...HIP); a1.x *= i ? 1 : -1; hips.localToWorld(a1); const flat = Math.hypot(p.x - a1.x, p.z - a1.z), r = (THIGH + SHIN - .003) * K, top = p.y + Math.sqrt(Math.max(.01, r * r - flat * flat)); if (f.down) low = Math.max(low, a1.y - top); return p; });
    this.low = Math.max(low, (this.low || 0) * Math.exp(-14 * this.dt)); if (this.low > 1e-4) { hips.position.y = -Math.min(this.low / K, .16); R.updateMatrixWorld(true); }
    m0.copy(hips.matrixWorld).invert(); hips.getWorldQuaternion(q2).invert();
    this.legs.forEach(([a, b, c, d], i) => { const f = this.gait.feet[i], s = i ? 1 : -1; a1.set(...HIP); a1.x *= s; a2.copy(feet[i]).applyMatrix4(m0); a3.set(Math.sin(f.yaw), .15, Math.cos(f.yaw)).applyQuaternion(q2); const e = bend(a1, a2, THIGH, SHIN, a3, 1, q0); a.quaternion.copy(q0); b.quaternion.setFromAxisAngle(X, e); q1.copy(q0).multiply(b.quaternion).invert(); q0.setFromEuler(E.set(f.heel, f.yaw, 0, 'YXZ')); E.order = 'XYZ'; c.quaternion.copy(q1).multiply(q2).multiply(q0); d.quaternion.setFromAxisAngle(X, -Math.max(0, f.heel) * (f.down ? 1 : .35)); });
  }
}
