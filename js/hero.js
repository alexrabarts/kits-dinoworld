// The hero: a young explorer with tousled light-brown hair. outfit.js makes the clothes and the hair.
import * as THREE from 'three';
import { merge, ball, rod, tint, foil, lerp, smooth, clamp, damp, V, noise, rng } from './geo.js';
import { uw } from './water.js';
import { SKIN, hair, torso, backpack, shorts, thigh, boot, sleeve, forearm } from './outfit.js';


// Strands are drawn in the shader, and each size fades out before it is thinner than a pixel.
const STRANDS = `{diffuseColor.rgb*=uHair;float px=length(fwidth(vObj))/max(length(vObj.xz),.02);for(int i=0;i<3;i++){float f=i==0?26.:i==1?62.:135.;float v=vn(vec2(vHs.x*f,vHs.y*2.5+float(i)*7.));diffuseColor.rgb*=1.+(smoothstep(.15,.85,v)-.5)*(i==0?.5:.85)*(1.-smoothstep(.25,.7,px*f));}}`;
const EYE = { x: .068, y: .004, z: .147, r: .037 };
const bump = (x, y, cx, cy, w, h) => Math.exp(-(((x - cx) / w) ** 2 + ((y - cy) / h) ** 2)), mouth = (x) => -.09 + x * x * 8;
// A child's head: round cheeks above a small chin, eye sockets, a button nose, lips and dimples. Rows and columns crowd toward the face.
function face() {
  const g = new THREE.SphereGeometry(1, 190, 130), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const el = Math.asin(clamp(y, -1, 1)), az = Math.atan2(x, z), a2 = az - .62 * Math.sin(az), e2 = el - .24 * Math.sin(2 * el) - .03; y = Math.sin(e2); x = Math.sin(a2) * Math.cos(e2); z = Math.cos(a2) * Math.cos(e2);
    const d = smooth(-.1, -1, y), ck = Math.exp(-((Math.abs(x) - .55) ** 2 * 9 + (y + .32) ** 2 * 11)) * Math.max(0, z); x *= 1 - d * .2 + ck * .07; z *= 1 - d * .06 + ck * .07; x *= .19; y *= y < 0 ? .205 : .2; z *= .185;
    if (z > 0) { const q = Math.abs(x), f = smooth(.02, .08, z), m = y - mouth(q), t = clamp(1 - (q / .052) ** 2);
      z += f * (-.008 * bump(q, y, EYE.x, EYE.y, .036, .034) + .002 * bump(q, y, .062, .056, .045, .016) // sockets and brow
        + .0035 * Math.exp(-((x / .016) ** 2)) * smooth(.04, -.01, y) * smooth(-.055, -.035, y) + .019 * bump(x, y, 0, -.034, .021, .0165) + .006 * bump(q, y, .0185, -.039, .01, .01) // nose
        + t * (.0055 * bump(0, m, 0, .0045, 1, .0045) + .007 * bump(0, m, 0, -.007, 1, .006) - .0035 * bump(0, m, 0, 0, 1, .0016)) - .0008 * bump(x, y, 0, -.068, .005, .01) // lips and the groove above them
        - .0022 * bump(q, m, .06, .001, .008, .01) + .004 * bump(x, y, 0, -.15, .03, .02) - .0015 * bump(x, y, 0, -.118, .03, .009)); } // dimples and chin
    p.setXYZ(i, x, y, z);
  } g.computeVertexNormals(); return g; }
// Skin detail is drawn in the shader so it stays sharp close up: blush, freckles, lips, nostrils and lid shadows.
const FACE = `{vec3 p=vObj,c=diffuseColor.rgb;float x=abs(p.x),y=p.y,fr=smoothstep(.03,.09,p.z),aa=length(fwidth(p))*.8+.0002;
  c*=.94+.12*fbm(p.xy*38.+p.z*30.);
  c=mix(c,vec3(.88,.25,.18),fr*(.46*exp(-(pow((x-.108)/.042,2.)+pow((y+.05)/.034,2.)))+.26*exp(-(pow(p.x/.02,2.)+pow((y+.033)/.016,2.)))));
  vec2 fq=p.xy*135.+7.,fi=floor(fq),ff=fract(fq)-.5-(vec2(h21(fi+2.),h21(fi+5.))-.5)*.5;float fk=h21(fi+11.);
  c*=1.-vec3(.3,.42,.5)*step(.45,fk)*smoothstep(.12+.14*fk,.04,length(ff))*fr*exp(-pow((y+.026)/.024,2.))*smoothstep(.135,.1,x)*(1.-smoothstep(.2,.6,aa*135.));
  c*=1.-vec3(.12,.2,.22)*fr*exp(-pow((length(vec2(x-.068,y-.004))-.036)/.006,2.));
  float t=clamp(1.-pow(x/.052,2.),0.,1.),d=y-(-.09+x*x*8.),up=(.0068+.0022*exp(-pow((x-.011)/.007,2.))-.0016*exp(-pow(x/.005,2.)))*sqrt(t),lo=.0115*t;
  c=mix(c,vec3(.66,.2,.17)*(.92+.16*vn(vec2(p.x*900.,1.))),fr*.72*smoothstep(up+aa,up-aa,d)*smoothstep(-lo-aa,-lo+aa,d)*step(x,.052));
  c=mix(c,vec3(.2,.045,.035),fr*.85*(1.-smoothstep(.0012*sqrt(t)+.0003,.0012*sqrt(t)+.0003+aa,abs(d)))*smoothstep(.06,.052,x));
  c=mix(c,vec3(.24,.08,.05),fr*.55*smoothstep(1.,.4,length(vec2((x-.0095)/.005,(y+.049)/.003))));
  diffuseColor.rgb=c;}`;
// Eyes: a brown iris with rays and a dark rim, a pupil, a soft shadow under the lid and a glint.
const EYES = `float gl=0.;{vec2 q=vec2(abs(vObj.x)-.0665,vObj.y-.0025)*.93;float s=sign(vObj.x),r=length(q),aa=length(fwidth(vObj.xy))*.8+.0002,an=atan(q.y,q.x*s);
  vec3 w=vec3(.8,.78,.75)*mix(vec3(1.),vec3(1.,.8,.76),smoothstep(.02,.036,r));
  float ray=.65+.7*vn(vec2(an*9.+20.,r*160.));vec3 ir=mix(vec3(.24,.105,.035),vec3(.09,.036,.014),smoothstep(.008,.02,r))*ray;ir*=1.+1.1*smoothstep(.004,-.013,q.y);ir*=1.-.75*smoothstep(.0168,.0205,r);
  w=mix(w,ir,smoothstep(.0208+aa,.0208-aa,r));w=mix(w,vec3(.006),smoothstep(.0102+aa,.0102-aa,r));w*=mix(1.,.6,smoothstep(.014,.028,q.y));
  vec2 h=vec2(vObj.x-s*.0665-.0062,q.y-.0068),h2=vec2(vObj.x-s*.0665+.006,q.y+.0075);gl=smoothstep(.0055+aa,.0055-aa,length(h))+.35*smoothstep(.0024+aa,.0024-aa,length(h2));diffuseColor.rgb=mix(w,vec3(1.),min(gl,1.));}`;
// Cloth. Near-white vertices are the green shirt: below the last button it falls open over a pale vest, the belt and the shorts.
const PRINT = `{float mn=min(vColor.r,min(vColor.g,vColor.b)),px=length(fwidth(vObj)),fd=1.-smoothstep(.0012,.004,px),wv=mix(1.,.86+.28*vn(vObj.xy*vec2(620.,260.)+vObj.z*400.),fd);float bl=fbm(vObj.xy*17.+vObj.z*13.+4.);
  if(vColor.r>.7&&vColor.b<.4)diffuseColor.rgb*=.94+.12*bl;else if(mn>.5){vec3 sh=vec3(.2,.205,.062)*uHide*(.62+.8*bl);if(mn>.945&&mn<.955&&vObj.z>.02&&vObj.y<.13){float w=.005+(.13-vObj.y)*.4,e=abs(vObj.x-.006)-w,k=smoothstep(px,-px,e);vec3 un=vObj.y>.022?vec3(.4,.35,.25)*(.8+.4*bl):vObj.y>-.022?vec3(.16,.065,.03):vec3(.17,.085,.04)*(.7+.6*bl);sh=mix(sh,un*(.55+.45*smoothstep(0.,-.02,e)),k);}diffuseColor.rgb=sh*wv;}
  else diffuseColor.rgb*=(.74+.52*bl)*wv;}`;
export class Hero {
  constructor(scene) {
    const R = this.root = new THREE.Group(), B = this.body = new THREE.Group(); B.position.y = .56; R.add(B); scene.add(R); this.u = { uHit: { value: 0 }, uGold: { value: 0 }, uFlow: { value: 0 }, uHide: { value: new THREE.Color(1, 1, 1) }, uHair: { value: new THREE.Color(1, 1, 1) } };
    const mat = (o = {}, x = {}) => uw(new THREE.MeshPhysicalMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .78, ...o }), { uniforms: this.u, fpars: 'uniform float uHit,uGold;uniform vec3 uHide;', color: PRINT, emis: 'totalEmissiveRadiance+=vec3(1.,.1,.05)*uHit*.5+vec3(1.,.6,.1)*uGold*.12;', ...x });
    const M = mat(), S = mat({ roughness: .55, sheen: .2, sheenColor: new THREE.Color(1, .4, .25) }, { color: 'diffuseColor.rgb*=.94+.12*fbm(vObj.xy*38.+vObj.z*30.);' }), H = mat({ roughness: .5, clearcoat: .2, clearcoatRoughness: .45 }, { color: STRANDS, fpars: 'uniform float uHit,uGold;uniform vec3 uHair;varying vec2 vHs;', vpars: 'uniform float uFlow;attribute vec2 hs;varying vec2 vHs;', vert: 'vHs=hs;float hk=smoothstep(.08,-.2,position.y)+smoothstep(.235,.27,length(position))*.35;float hp=position.x*14.+position.z*9.;transformed.x+=(sin(uTime*2.1+hp)+sin(uTime*5.3+hp*1.7)*.5*uFlow)*.009*hk;transformed.z+=(sin(uTime*2.6+hp)*.007-uFlow*(.075+.02*sin(uTime*9.+hp)))*hk;transformed.y+=uFlow*hk*(.045+.012*sin(uTime*8.+hp));' }), add = (g, p, m = M) => { const o = new THREE.Mesh(g, m); o.castShadow = true; o.receiveShadow = m !== H; p.add(o); return o; };
    add(torso(), B); add(shorts(), B); add(backpack(), B, mat({ roughness: .62 }));
    const hd = this.head = new THREE.Group(); hd.position.set(0, .585, .005); hd.scale.setScalar(1.12); B.add(hd);
    const fg = face(), fp = fg.attributes.position, skinZ = (x, y) => { let z = 0, d = 1e9; for (let i = 0; i < fp.count; i++) { const zz = fp.getZ(i); if (zz < .05) continue; const q = (fp.getX(i) - x) ** 2 + (fp.getY(i) - y) ** 2; if (q < d) { d = q; z = zz; } } return z; };
    const ear = (s) => [tint(new THREE.SphereGeometry(1, 20, 16).scale(.02, .047, .033).translate(s * .2, -.025, -.002), ...SKIN), tint(new THREE.TorusGeometry(1, .2, 10, 30, 4.9).rotateZ(-1.15).rotateY(Math.PI / 2).scale(.022, .037, .025).translate(s * .2125, -.024, -.002), ...SKIN), tint(new THREE.SphereGeometry(1, 14, 10).scale(.005, .019, .012).translate(s * .2155, -.025, .002), ...SKIN.map((v, i) => v * [.86, .72, .68][i])), tint(new THREE.SphereGeometry(1, 10, 8).scale(.011, .014, .015).translate(s * .2075, -.06, .004), ...SKIN)];
    const hs = mat({ roughness: .5, sheen: .25, sheenColor: new THREE.Color(1, .4, .25), clearcoat: .12, clearcoatRoughness: .5 }, { color: FACE });
    add(tint(fg, ...SKIN), hd, hs); add(merge([-1, 1].flatMap(ear)), hd, S);
    this.eyes = new THREE.Group(); hd.add(this.eyes); add(merge([-1, 1].map((s) => tint(new THREE.SphereGeometry(EYE.r, 40, 30).translate(s * EYE.x, EYE.y, EYE.z), 1, 1, 1))), this.eyes, mat({ roughness: .12, clearcoat: 1, clearcoatRoughness: .05 }, { color: EYES, emis: 'totalEmissiveRadiance+=vec3(1.1)*gl;' }));
    // Eyelids: the upper pair turns down to blink. A dark lash line sits on the rim.
    const rim = (r, el, t, c, up) => tint(new THREE.TorusGeometry(r * Math.cos(el), t, 6, 48).rotateX(Math.PI / 2).translate(0, r * Math.sin(el) * up, 0), ...c), LASH = [.07, .035, .02], lr = EYE.r + .0022;
    this.lids = [-1, 1].map((s) => { const o = new THREE.Group(); o.position.set(s * EYE.x, EYE.y, EYE.z); hd.add(o); const l = [tint(new THREE.SphereGeometry(lr, 36, 14, 0, Math.PI * 2, 0, Math.PI / 2 - .26), ...SKIN.map((v, i) => v * [.95, .86, .84][i])), rim(lr, .26, .0017, LASH, 1)]; add(merge(l), o, S); return o; });
    add(merge([-1, 1].flatMap((s) => [tint(new THREE.SphereGeometry(lr - .0006, 36, 12, 0, Math.PI * 2, Math.PI / 2 + .74, Math.PI / 2 - .74), ...SKIN), rim(lr - .0006, .74, .001, [.66, .36, .27], -1)].map((g) => g.translate(s * EYE.x, EYE.y, EYE.z)))), hd, S);
    const br = rng(5), brow = []; for (const s of [-1, 1]) for (let i = 0; i < 70; i++) { const u = i / 69, x = lerp(.031, .108, u), y = .0615 + (i % 3 - 1) * .0028 * (1 - u * .6) + Math.sin(u * 2.6) * .008 - u * .005 + (br() - .5) * .005 * (1 - u * .6), L = .0125 + br() * .006, up = lerp(.45, -.4, u) + (br() - .5) * .25, x2 = x + Math.cos(up) * L, y2 = y + Math.sin(up) * L * .6, k = .75 + br() * .5; brow.push(rod(V(s * x, y, skinZ(x, y) + .0004), V(s * x2, y2, skinZ(x2, y2) + .0022), .0017, .0005, [.27 * k, .145 * k, .06 * k], 5)); }
    add(merge(brow), hd, M);
    add(hair(), hd, H);
    this.mask = add(merge([tint(new THREE.TorusGeometry(1, .14, 10, 36).scale(.128, .066, .1).translate(0, .006, .196), .98, .78, .05), tint(new THREE.TorusGeometry(.2, .012, 6, 40).rotateX(Math.PI / 2), .05, .05, .07)]), hd); const gl = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12).scale(.12, .06, .02).translate(0, .006, .2), new THREE.MeshPhysicalMaterial({ color: 0x9fe8ff, transparent: true, opacity: .28, roughness: .05, depthWrite: false })); this.mask.add(gl);
    const joint = (p, x, y, z, g, g2, l) => { const a = new THREE.Group(), b = new THREE.Group(); a.position.set(x, y, z); b.position.y = -l; p.add(a); a.add(b); add(g, a, M); add(g2, b, M); return [a, b]; };
    this.arms = [-1, 1].map((s) => joint(B, s * .142, .335, 0, sleeve(s), forearm(s), .15));
    this.legs = [-1, 1].map((s) => joint(B, s * .072, -.05, 0, thigh(s), boot(s), .23));
    this.fins = this.legs.map(([, b]) => add(foil([-.05, -.25, .05], [.05, -.25, .05], [-.1, -.27, .36], [.1, -.27, .36], .008, [0, 1, 0], [.98, .78, .05]), b));
    const G = [1.15, .74, .16], cr = [tint(new THREE.CylinderGeometry(.158, .15, .04, 40, 1, true), ...G), tint(new THREE.TorusGeometry(.151, .008, 8, 44).rotateX(Math.PI / 2).translate(0, -.02, 0), ...G)]; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, x = Math.sin(a) * .16, z = Math.cos(a) * .16; cr.push(tint(new THREE.ConeGeometry(.034, .075, 4).scale(1, 1, .4).rotateY(a).translate(x, .054, z), ...G), ball(.012, x * 1.02, .096, z * 1.02, G, 8), ball(.0125, x * 1.0, 0, z * 1.0, [[1.3, .1, .2], [.1, .5, 1.4], [.1, 1.1, .4]][i % 3], 8)); }
    this.crown = add(merge(cr), hd, mat({ metalness: .75, roughness: .22 }, { color: '', emis: 'totalEmissiveRadiance+=diffuseColor.rgb*.22;' })); this.crown.scale.setScalar(1.12); this.crown.position.set(0, .2, -.012); this.crown.rotation.x = -.06; this.crown.visible = false;
    this.ph = 0; this.wave = 0; this.blink = 2; this.p = {};
  }
  dress([hide, hair]) { this.u.uHide.value.setRGB(...hide); this.u.uHair.value.setRGB(...hair); }
  remove() { this.root.removeFromParent(); this.root.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); }
  // mode: idle, run, air, swim or ride
  update(dt, mode, sp, pitch, turn) {
    this.ph += dt * (mode === 'swim' ? 4.5 + sp * .35 : 3 + sp * 1.55); this.wave = Math.max(0, this.wave - dt); this.u.uHit.value *= Math.exp(-dt * 5); const f = this.ph, s = Math.sin(f), A = clamp(sp / 7), P = { bx: 0, by: .56, a0: [0, 0], a1: [-.25, -.25], az: .12, l0: [0, 0], l1: [.05, .05], hx: 0 };
    if (mode === 'run' || mode === 'idle') { P.bx = A * .2; P.by = .56 + Math.abs(Math.cos(f)) * .045 * A + Math.sin(f * .5) * .004; P.a0 = [s * .95 * A, -s * .95 * A]; P.a1 = [-.25 - A * 1.1, -.25 - A * 1.1]; P.l0 = [-s * 1.0 * A, s * 1.0 * A]; P.l1 = [.05 + Math.max(0, Math.cos(f)) * 1.5 * A, .05 + Math.max(0, -Math.cos(f)) * 1.5 * A]; P.hx = -A * .12; }
    if (mode === 'air') { P.a0 = [-2.2, -2.2]; P.az = .55; P.l0 = [-.7, .25]; P.l1 = [1, .7]; }
    if (mode === 'swim') { P.bx = 1.45 - pitch; P.by = .1; P.a0 = [-2.7 + s * .5, -2.7 + s * .5]; P.a1 = [-.2, -.2]; P.az = .35 + Math.max(0, -s) * .5; P.l0 = [Math.sin(f * 1.7) * .4, -Math.sin(f * 1.7) * .4]; P.l1 = [.2, .2]; P.hx = -.75; }
    if (mode === 'ride') { P.by = .1 + Math.sin(f * .5) * .012; P.bx = .12; P.a0 = [-.95, -.95]; P.a1 = [-.5, -.5]; P.l0 = [-1.1, -1.1]; P.l1 = [1.05, 1.05]; P.lz = 1.05; }
    this.u.uFlow.value += ((mode === 'idle' ? .06 : clamp(sp / 16, .1, 1)) - this.u.uFlow.value) * damp(4, dt);
    const k = damp(12, dt), g = this.p, L = (n, v) => (g[n] = g[n] === undefined ? v : g[n] + (v - g[n]) * k);
    this.body.rotation.x = L('bx', P.bx); this.body.rotation.z = L('bz', mode === 'swim' ? 0 : turn * .12 * A); this.body.position.y = L('by', P.by);
    this.arms.forEach(([a, b], i) => { const q = i ? 1 : -1, wv = i && this.wave > 0; a.rotation.set(L('a' + i, wv ? -.1 : P.a0[i]), 0, L('z' + i, wv ? 2.6 + Math.sin(this.wave * 14) * .3 : q * P.az)); b.rotation.x = L('b' + i, wv ? -.2 : P.a1[i]); });
    this.legs.forEach(([a, b], i) => { a.rotation.set(L('l' + i, P.l0[i]), 0, L('m' + i, (i ? 1 : -1) * (P.lz || .02))); b.rotation.x = L('n' + i, P.l1[i]); });
    this.head.rotation.x = L('hx', P.hx); this.head.rotation.y = L('hy', -turn * .35); this.mask.visible = mode === 'swim' || this.wet; for (const x of this.fins) x.visible = mode === 'swim'; this.blink -= dt; for (const l of this.lids) l.rotation.x = lerp(-.4, .95, clamp(1 - Math.abs(this.blink - .08) / .08)); if (this.blink < 0) this.blink = 2 + Math.random() * 3;
  }
}
