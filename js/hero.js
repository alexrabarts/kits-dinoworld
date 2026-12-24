// The hero: a boy with a light-brown bowl cut, in a hide tunic, shorts and jungle vines.
import * as THREE from 'three';
import { tube, merge, ball, rod, cone, tint, foil, lerp, smooth, clamp, damp, V, noise, rng } from './geo.js';
import { uw } from './water.js';

const SKIN = [.74, .44, .31], CLOTH = [.9, .885, .86], HEM = [.34, .19, .08], SHORTS = [.3, .18, .09], VINE = [.16, .3, .06], LEAF = [.2, .46, .07], LEAF2 = [.42, .62, .14];
const hairCol = (k) => [lerp(.24, .72, k), lerp(.125, .44, k), lerp(.045, .19, k)];
// A modern bowl cut: an even line over the ears and round to the nape, with a wispy fringe swept to one side.
// Layers must never cross, or they flicker: one closed shell, then locks, then wisps, each on its own radius.
// Every layer bends by the same amount at the same distance from the crown, so neighbours keep their order.
function hair() {
  const R = rng(12), TAU = Math.PI * 2, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), pos = [], col = [], hs = [], idx = [];
  const front = (a) => 1 - smooth(.3, 1.25, Math.abs(wrap(a)));
  const line = (a) => { a = wrap(a); const f = .088 - .034 * smooth(-.5, .75, a); a = Math.abs(a); return lerp(lerp(f, -.03, smooth(.75, 1.15, a)), -.085, smooth(1.5, 2.3, a)); };
  const at = (a, k, end, r) => { const top = Math.acos(clamp(end / r, 0, 1)), s = k * (r * top + Math.max(0, -end)), th = Math.min(s / r, top), y = Math.cos(th) * r - Math.max(0, s - r * top), q = Math.sin(th) * r - smooth(.06, -.09, y) * .006, w = a + front(a) * .3 * Math.min(1.2, (s / .24) ** 2); return V(Math.sin(w) * q * 1.02, y, Math.cos(w) * q * .985 - .012 * Math.cos(th)); };
  // One strip of hair, `n` columns by `m` rows. hs holds the strand angle and the distance from root to tip.
  const strip = (n, m, f) => { const o = pos.length / 3; for (let i = 0; i <= m; i++) for (let j = 0; j <= n; j++) { const { a, k, end, r, c } = f(j / n, i / m), p = at(a, k, end, r); pos.push(p.x, p.y, p.z); col.push(...c); hs.push(a, k); } for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const p = o + i * (n + 1) + j, q = p + n + 1; idx.push(p, q, p + 1, p + 1, q, q + 1); } return o; };
  // The shell. Its hem is cut into pointed tufts, longer and more uneven at the front.
  const T = 46, tuft = Array.from({ length: T }, () => ({ d: .55 + R() * .9, c: .3 + R() * .34, x: .3 + R() * .4 })), N = T * 8, M = 26;
  const hem = (u) => { const t = u * T, q = tuft[Math.floor(t) % T], e = t - Math.floor(t), v = e < q.x ? 1 - e / q.x : (e - q.x) / (1 - q.x), a = Math.PI + u * TAU; return line(a) - .008 + v * q.d * lerp(.014, .036, front(a)); };
  const o = strip(N, M, (u, k) => { const t = u * T, q = tuft[Math.floor(t) % T], z = tuft[Math.floor(t + .5) % T], e = t - Math.floor(t), g = Math.abs(e - .5) * 2; return { a: Math.PI + u * TAU, k: Math.max(k, .004), end: hem(u), r: .2085 - g ** 4 * .003 * smooth(.1, .5, k), c: hairCol(lerp(q.c, z.c, .3) * lerp(.8, 1.12, k)) }; });
  // Separate locks, evenly spaced with a gap between them.
  for (let i = 0; i < 34; i++) { const c0 = Math.PI + (i + .5) / 34 * TAU, k0 = .16 + R() * .3, end = hem((i + .5) / 34) - .004 + R() * .012, tone = .42 + R() * .34, w = TAU / 34 * (.26 + R() * .12);
    strip(6, 16, (u, v) => { const m = u * 2 - 1, t = Math.min(1, v * 3.2) ** .7 * (1 - smooth(.5, 1, v) * .94); return { a: c0 + m * w * t, k: lerp(k0, 1, v), end, r: .213 + (1 - m * m) * .0045 * t, c: hairCol(tone * lerp(.86, 1.1, v)) }; }); }
  // Fine loose wisps over the forehead, each on its own radius. Elsewhere they would show as dots along the outline.
  for (let i = 0; i < 40; i++) { const a = lerp(-.85, .65, R()), end = line(a) + (R() - .6) * .03, k0 = .5 + R() * .25, b = (R() - .5) * .22, c = hairCol(.35 + R() * .5); strip(1, 10, (u, v) => ({ a: a + b * v * v + (u - .5) * .016 * (1 - v * .7), k: lerp(k0, 1, v), end, r: .2195 + i * .00008, c })); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('hs', new THREE.Float32BufferAttribute(hs, 2)); g.setIndex(idx); g.computeVertexNormals();
  const n = g.attributes.normal; for (let i = 0; i <= M; i++) { const p = o + i * (N + 1), q = p + N, v = V(n.getX(p) + n.getX(q), n.getY(p) + n.getY(q), n.getZ(p) + n.getZ(q)).normalize(); n.setXYZ(p, v.x, v.y, v.z); n.setXYZ(q, v.x, v.y, v.z); } // close the seam at the back
  return g;
}
// Strands are drawn in the shader, and each size fades out before it is thinner than a pixel.
const STRANDS = `{diffuseColor.rgb*=uHair;float px=length(fwidth(vObj))/max(length(vObj.xz),.02);for(int i=0;i<3;i++){float f=i==0?26.:i==1?62.:135.;float v=vn(vec2(vHs.x*f,vHs.y*2.5+float(i)*7.));diffuseColor.rgb*=1.+(smoothstep(.15,.85,v)-.5)*(i==0?.5:.85)*(1.-smoothstep(.25,.7,px*f));}}`;
const EYE = { x: .068, y: .004, z: .143, r: .042 };
const bump = (x, y, cx, cy, w, h) => Math.exp(-(((x - cx) / w) ** 2 + ((y - cy) / h) ** 2)), mouth = (x) => -.092 + x * x * 9.5;
// A child's head: round cheeks above a small chin, eye sockets, a button nose, lips and dimples. Rows and columns crowd toward the face.
function face() {
  const g = new THREE.SphereGeometry(1, 190, 130), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const el = Math.asin(clamp(y, -1, 1)), az = Math.atan2(x, z), a2 = az - .62 * Math.sin(az), e2 = el - .24 * Math.sin(2 * el) - .03; y = Math.sin(e2); x = Math.sin(a2) * Math.cos(e2); z = Math.cos(a2) * Math.cos(e2);
    const d = smooth(-.1, -1, y), ck = Math.exp(-((Math.abs(x) - .55) ** 2 * 9 + (y + .32) ** 2 * 11)) * Math.max(0, z); x *= 1 - d * .2 + ck * .07; z *= 1 - d * .06 + ck * .07; x *= .19; y *= y < 0 ? .205 : .2; z *= .185;
    if (z > 0) { const q = Math.abs(x), f = smooth(.02, .08, z), m = y - mouth(q), t = clamp(1 - (q / .046) ** 2);
      z += f * (-.008 * bump(q, y, EYE.x, EYE.y, .036, .034) + .002 * bump(q, y, .062, .056, .045, .016) // sockets and brow
        + .0035 * Math.exp(-((x / .016) ** 2)) * smooth(.04, -.01, y) * smooth(-.055, -.035, y) + .019 * bump(x, y, 0, -.034, .021, .0165) + .006 * bump(q, y, .0185, -.039, .01, .01) // nose
        + t * (.0055 * bump(0, m, 0, .0045, 1, .0045) + .007 * bump(0, m, 0, -.007, 1, .006) - .0035 * bump(0, m, 0, 0, 1, .0016)) - .0008 * bump(x, y, 0, -.068, .005, .01) // lips and the groove above them
        - .0022 * bump(q, m, .053, .001, .008, .01) + .004 * bump(x, y, 0, -.15, .03, .02) - .0015 * bump(x, y, 0, -.118, .03, .009)); } // dimples and chin
    p.setXYZ(i, x, y, z);
  } g.computeVertexNormals(); return g; }
// Skin detail is drawn in the shader so it stays sharp close up: blush, freckles, lips, nostrils and lid shadows.
const FACE = `{vec3 p=vObj,c=diffuseColor.rgb;float x=abs(p.x),y=p.y,fr=smoothstep(.03,.09,p.z),aa=length(fwidth(p))*.8+.0002;
  c*=.94+.12*fbm(p.xy*38.+p.z*30.);
  c=mix(c,vec3(.88,.25,.18),fr*(.46*exp(-(pow((x-.108)/.042,2.)+pow((y+.05)/.034,2.)))+.26*exp(-(pow(p.x/.02,2.)+pow((y+.033)/.016,2.)))));
  vec2 fq=p.xy*135.+7.,fi=floor(fq),ff=fract(fq)-.5-(vec2(h21(fi+2.),h21(fi+5.))-.5)*.5;float fk=h21(fi+11.);
  c*=1.-vec3(.3,.42,.5)*step(.45,fk)*smoothstep(.12+.14*fk,.04,length(ff))*fr*exp(-pow((y+.026)/.024,2.))*smoothstep(.135,.1,x)*(1.-smoothstep(.2,.6,aa*135.));
  c*=1.-vec3(.12,.2,.22)*fr*exp(-pow((length(vec2(x-.068,y-.004))-.04)/.006,2.));
  float t=clamp(1.-pow(x/.046,2.),0.,1.),d=y-(-.092+x*x*9.5),up=(.0068+.0022*exp(-pow((x-.011)/.007,2.))-.0016*exp(-pow(x/.005,2.)))*sqrt(t),lo=.0115*t;
  c=mix(c,vec3(.66,.2,.17)*(.92+.16*vn(vec2(p.x*900.,1.))),fr*.72*smoothstep(up+aa,up-aa,d)*smoothstep(-lo-aa,-lo+aa,d)*step(x,.046));
  c=mix(c,vec3(.2,.045,.035),fr*.85*(1.-smoothstep(.0012*sqrt(t)+.0003,.0012*sqrt(t)+.0003+aa,abs(d)))*smoothstep(.054,.046,x));
  c=mix(c,vec3(.24,.08,.05),fr*.55*smoothstep(1.,.4,length(vec2((x-.0095)/.005,(y+.049)/.003))));
  diffuseColor.rgb=c;}`;
// Eyes: a brown iris with rays and a dark rim, a pupil, a soft shadow under the lid and a glint.
const EYES = `float gl=0.;{vec2 q=vec2(abs(vObj.x)-.0665,vObj.y-.0045);float s=sign(vObj.x),r=length(q),aa=length(fwidth(vObj.xy))*.8+.0002,an=atan(q.y,q.x*s);
  vec3 w=vec3(.8,.78,.75)*mix(vec3(1.),vec3(1.,.8,.76),smoothstep(.02,.036,r));
  float ray=.65+.7*vn(vec2(an*9.+20.,r*160.));vec3 ir=mix(vec3(.34,.16,.05),vec3(.13,.055,.02),smoothstep(.008,.02,r))*ray;ir*=1.+1.1*smoothstep(.004,-.013,q.y);ir*=1.-.75*smoothstep(.0168,.0205,r);
  w=mix(w,ir,smoothstep(.0208+aa,.0208-aa,r));w=mix(w,vec3(.006),smoothstep(.0102+aa,.0102-aa,r));w*=mix(1.,.6,smoothstep(.014,.028,q.y));
  vec2 h=vec2(vObj.x-s*.0665-.0062,q.y-.0068),h2=vec2(vObj.x-s*.0665+.006,q.y+.0075);gl=smoothstep(.0055+aa,.0055-aa,length(h))+.35*smoothstep(.0024+aa,.0024-aa,length(h2));diffuseColor.rgb=mix(w,vec3(1.),min(gl,1.));}`;
const leaf = (p, d, s, c = LEAF) => { const w = V().crossVectors(d, V(.2, .3, 1)).normalize().multiplyScalar(s * .28), m = p.clone().addScaledVector(d, s * .5), e = p.clone().addScaledVector(d, s), f = (v) => [v.x, v.y, v.z]; return merge([foil(f(p), f(p.clone().addScaledVector(d, .002)), f(m.clone().add(w)), f(m.clone().sub(w)), .003, [0, .3, 1], c, c, 0), foil(f(m.clone().add(w)), f(m.clone().sub(w)), f(e), f(e.clone().addScaledVector(d, .002)), .003, [0, .3, 1], c, LEAF2, 0)]); };
const ring = (rx, rz, y, r, n = 40) => { const l = []; for (let i = 0; i < n; i++) { const f = (j) => { const a = j / n * Math.PI * 2; return V(Math.cos(a) * rx, y + Math.sin(a * 5) * r * .7, Math.sin(a) * rz); }; l.push(rod(f(i), f(i + 1), r, r, i % 2 ? VINE : [.24, .38, .1], 6)); } return l; };
// The tunic is spotted hide. Cloth vertices are near white, which marks where to print it.
const PRINT = `if(min(vColor.r,min(vColor.g,vColor.b))>.5){vec2 sp=vec2(vObj.x+vObj.z*.8,vObj.y)*21.+vec2(3.,40.);vec2 ci=floor(sp),cf=fract(sp)-.5;cf+=vec2(h21(ci+3.)-.5,h21(ci+9.)-.5)*.35;float cr=length(cf*vec2(1.,.8+h21(ci)*.5))+(fbm(sp*2.5)-.45)*.16;
  vec3 hide=mix(vec3(.5,.27,.09),vec3(.74,.46,.18),fbm(vObj.xy*14.+vObj.z*9.+5.));hide=mix(hide,vec3(.36,.17,.05),smoothstep(.17,.1,cr)*.6);diffuseColor.rgb=mix(hide*uHide,vec3(.07,.035,.02),smoothstep(.31,.26,cr)*smoothstep(.13,.18,cr));}`;
export class Hero {
  constructor(scene) {
    const R = this.root = new THREE.Group(), B = this.body = new THREE.Group(); B.position.y = .56; R.add(B); scene.add(R); this.u = { uHit: { value: 0 }, uGold: { value: 0 }, uFlow: { value: 0 }, uHide: { value: new THREE.Color(1, 1, 1) }, uHair: { value: new THREE.Color(1, 1, 1) } };
    const mat = (o = {}, x = {}) => uw(new THREE.MeshPhysicalMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .6, ...o }), { uniforms: this.u, fpars: 'uniform float uHit,uGold;uniform vec3 uHide;', color: PRINT, emis: 'totalEmissiveRadiance+=vec3(1.,.1,.05)*uHit*.5+vec3(1.,.6,.1)*uGold*.12;', ...x });
    const M = mat(), S = mat({ roughness: .55, sheen: .2, sheenColor: new THREE.Color(1, .4, .25) }), H = mat({ roughness: .5, clearcoat: .2, clearcoatRoughness: .45 }, { color: STRANDS, fpars: 'uniform float uHit,uGold;uniform vec3 uHair;varying vec2 vHs;', vpars: 'uniform float uFlow;attribute vec2 hs;varying vec2 vHs;', vert: 'vHs=hs;float hk=smoothstep(.08,-.2,position.y)+smoothstep(.235,.27,length(position))*.35;float hp=position.x*14.+position.z*9.;transformed.x+=(sin(uTime*2.1+hp)+sin(uTime*5.3+hp*1.7)*.5*uFlow)*.009*hk;transformed.z+=(sin(uTime*2.6+hp)*.007-uFlow*(.075+.02*sin(uTime*9.+hp)))*hk;transformed.y+=uFlow*hk*(.045+.012*sin(uTime*8.+hp));' }), add = (g, p, m = M) => { const o = new THREE.Mesh(g, m); o.castShadow = true; o.receiveShadow = m !== H; p.add(o); return o; };
    const pt = (c) => () => c, sash = []; for (let i = 0; i < 26; i++) { const f = (j) => { const a = j / 26 * Math.PI * 2, x = Math.cos(a) * .135; return V(x, .2 + x * 1.25, Math.sin(a) * .1); }; sash.push(rod(f(i), f(i + 1), .012, .012, i % 2 ? VINE : [.24, .38, .1], 6)); if (i % 4 === 1) sash.push(leaf(f(i), V(Math.cos(i) * .5, -.8, Math.sin(i / 26 * 6.283)).normalize(), .07, i % 8 === 1 ? LEAF : LEAF2)); }
    const teeth = []; for (let i = -4; i <= 4; i++) { const a = i * .21; teeth.push(cone(.011, i ? .034 : .055, V(Math.sin(a) * .1, .375 - Math.cos(a) * .045, .05 + Math.cos(a) * .05), V(0, -1, .25), [.82, .72, .44], 6)); if (i < 4) { const b2 = a + .21; teeth.push(rod(V(Math.sin(a) * .1, .378 - Math.cos(a) * .045, .05 + Math.cos(a) * .05), V(Math.sin(b2) * .1, .378 - Math.cos(b2) * .045, .05 + Math.cos(b2) * .05), .005, .005, [.25, .14, .07], 5)); } }
    add(merge([tube([[0, .4, .05, .05], [0, .37, .105, .072], [0, .22, .122, .088], [0, .05, .128, .096], [0, -.03, .124, .094], [0, -.09, .1, .08]], { rows: 34, seg: 26, paint: (p) => (p[1] > .366 ? HEM : p[1] < -.055 ? SHORTS : CLOTH) }), ...ring(.134, .102, .035, .015), ...Array.from({ length: 11 }, (_, i) => { const a = i / 11 * Math.PI * 2; return leaf(V(Math.cos(a) * .138, .03, Math.sin(a) * .106), V(Math.cos(a) * .35, -1, Math.sin(a) * .35).normalize(), .1 + (i % 3) * .015, i % 2 ? LEAF : LEAF2); }), ...sash, ...teeth, rod(V(0, .37, 0), V(0, .47, .005), .045, .042, SKIN, 10)]), B);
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
    const br = rng(5), brow = []; for (const s of [-1, 1]) for (let i = 0; i < 34; i++) { const u = i / 33, x = lerp(.03, .106, u), y = .0665 + Math.sin(u * 2.6) * .008 - u * .005 + (br() - .5) * .005 * (1 - u * .6), L = .013 + br() * .006, up = lerp(.45, -.4, u) + (br() - .5) * .25, x2 = x + Math.cos(up) * L, y2 = y + Math.sin(up) * L * .6, k = .75 + br() * .5; brow.push(rod(V(s * x, y, skinZ(x, y) + .0004), V(s * x2, y2, skinZ(x2, y2) + .0022), .0015, .0004, [.4 * k, .24 * k, .11 * k], 5)); }
    add(merge(brow), hd, M);
    add(hair(), hd, H);
    this.mask = add(merge([tint(new THREE.TorusGeometry(1, .14, 10, 36).scale(.128, .066, .1).translate(0, .006, .196), .98, .78, .05), tint(new THREE.TorusGeometry(.2, .012, 6, 40).rotateX(Math.PI / 2), .05, .05, .07)]), hd); const gl = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12).scale(.12, .06, .02).translate(0, .006, .2), new THREE.MeshPhysicalMaterial({ color: 0x9fe8ff, transparent: true, opacity: .28, roughness: .05, depthWrite: false })); this.mask.add(gl);
    const limb = (l, a, b, c, c2, cut) => tube([[0, a * .7, a * .5, a * .5], [0, 0, a, a], [0, -l * .5, (a + b) / 2, (a + b) / 2], [0, -l, b, b], [0, -l - b * .7, b * .4, b * .4]], { rows: 18, seg: 14, paint: (p) => (-p[1] / l < cut ? c : c2) });
    const joint = (p, x, y, z, g, g2, l) => { const a = new THREE.Group(), b = new THREE.Group(); a.position.set(x, y, z); b.position.y = -l; p.add(a); a.add(b); add(g, a, S); add(g2, b, S); return [a, b]; };
    this.arms = [-1, 1].map((s) => joint(B, s * .145, .335, 0, merge([limb(.15, .052, .036, CLOTH, SKIN, .6), ...ring(.05, .05, -.075, .008, 16), leaf(V(s * .05, -.075, .01), V(s * .6, -.8, .2).normalize(), .075), leaf(V(s * .05, -.075, -.01), V(s * .7, .5, -.2).normalize(), .06, LEAF2)]), merge([limb(.14, .035, .028, SKIN, SKIN, 1), ball(.037, 0, -.165, .004, SKIN, 10), rod(V(0, -.15, .02), V(-s * .024, -.18, .038), .012, .01, SKIN, 6)]), .15));
    this.legs = [-1, 1].map((s) => joint(B, s * .068, -.05, 0, limb(.23, .072, .052, SHORTS, SKIN, .84), merge([limb(.185, .05, .036, SKIN, SKIN, 1), rod(V(0, -.17, 0), V(0, -.24, 0), .029, .03, SKIN, 10), tint(new THREE.SphereGeometry(1, 16, 12).scale(.04, .028, .075).translate(0, -.252, .035), ...SKIN), ...[-2, -1, 0, 1, 2].map((t) => ball(t === -s * 2 ? .016 : .0115, t * .0155, -.258, .104 - Math.abs(t) * .006, SKIN, 8))]), .23));
    this.fins = this.legs.map(([, b]) => add(foil([-.05, -.25, .05], [.05, -.25, .05], [-.1, -.27, .36], [.1, -.27, .36], .008, [0, 1, 0], [.98, .78, .05]), b));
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
    this.body.rotation.x = L('bx', P.bx); this.body.rotation.z = L('bz', mode === 'swim' ? 0 : -turn * .12 * A); this.body.position.y = L('by', P.by);
    this.arms.forEach(([a, b], i) => { const q = i ? 1 : -1, wv = i && this.wave > 0; a.rotation.set(L('a' + i, wv ? -.1 : P.a0[i]), 0, L('z' + i, wv ? 2.6 + Math.sin(this.wave * 14) * .3 : q * P.az)); b.rotation.x = L('b' + i, wv ? -.2 : P.a1[i]); });
    this.legs.forEach(([a, b], i) => { a.rotation.set(L('l' + i, P.l0[i]), 0, L('m' + i, (i ? 1 : -1) * (P.lz || .02))); b.rotation.x = L('n' + i, P.l1[i]); });
    this.head.rotation.x = L('hx', P.hx); this.head.rotation.y = L('hy', -turn * .35); this.mask.visible = mode === 'swim' || this.wet; for (const x of this.fins) x.visible = mode === 'swim'; this.blink -= dt; for (const l of this.lids) l.rotation.x = lerp(-.52, .95, clamp(1 - Math.abs(this.blink - .08) / .08)); if (this.blink < 0) this.blink = 2 + Math.random() * 3;
  }
}
