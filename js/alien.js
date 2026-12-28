// The alien story: a device in a temple ruin, the mother ship, the hidden technology, lasers and space rocks.
import * as THREE from 'three';
import { shader } from './gfx.js';
import { V, merge, tint, ball, rod, blob, fbm, noise, lerp, rng } from './geo.js';
import { uw } from './water.js';
import { TEMPLE, SEE, SEEP, CLEARVIEW } from './world.js';

export const CY = [.05, 2.4, 2.9], MT = [.34, .38, .44], TAU = Math.PI * 2, R = rng(41);
export const glow = (k = 1) => ({ emis: `totalEmissiveRadiance+=max(diffuseColor.rgb-.9,0.)*(1.1+.7*sin(uTime*3.+vObj.x*2.))*${k.toFixed(1)};` });
export const column = (h, r0, r1, pow, amp) => new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, 28, 1, true).translate(0, h / 2, 0), shader({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 } }, vertexShader: 'varying vec2 u;varying float d;void main(){u=uv;vec4 p=modelViewMatrix*vec4(position,1.);d=-p.z;gl_Position=projectionMatrix*p;}', fragmentShader: `varying vec2 u;varying float d;uniform float t;void main(){float a=(pow(max(1.-u.y,0.),${pow.toFixed(1)})*.7+.3)*(.65+.35*sin(u.y*70.+t*6.))*${amp.toFixed(2)}*smoothstep(1.5,8.,d);gl_FragColor=vec4(vec3(.1,1.,.85)*a,1.);}` }));
// Worn stone: moss on top, cracks, and alien glyphs that glow.
export const stone = () => uw(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92 }), {
  uniforms: SEE, fpars: SEEP, color: `${CLEARVIEW}vec3 wn=toW(vNormal);vec4 st=triA(3.,wPos*.42,wn),sn=triN(3.,wPos*.42,wn);vec2 q=vec2(wPos.x+wPos.z,wPos.y);float a=fbm(q*1.3),b=fbm(q*4.+wPos.z);diffuseColor.rgb*=(.5+a*.5+b*.2)*(.35+st.rgb*2.3)*mix(.6,1.,sn.w);diffuseColor.rgb*=1.-.55*smoothstep(.06,.0,abs(fbm(q*.9+7.)-.47));
    diffuseColor.rgb=mix(diffuseColor.rgb,tA(0.,wPos.xz*.7+wPos.y*.5).rgb*(.8+.5*b),clamp(smoothstep(.35,.95,wn.y+a*.5)*.75+smoothstep(.55,.68,fbm(wPos.xz*.6+wPos.y*.5+3.))*.6,0.,.92));`,
  normal: 'normal=normalize(normal+toV(sn.xyz)*1.2);' });
export const box = (w, h, d, x, y, z, k = 1, ry = 0) => { const g = new THREE.BoxGeometry(w, h, d, 3, 3, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const X = p.getX(i) * 3 / w, Y = p.getY(i) * 3 / h, Z = p.getZ(i) * 3 / d, c = (Math.abs(X) > 1.4) + (Math.abs(Y) > 1.4) + (Math.abs(Z) > 1.4), q = c > 1 ? .045 * c : 0, m = (noise(p.getX(i) * 2 + x * 3 + 90, p.getY(i) * 2 + z * 3 + 90) - .5) * .1; p.setXYZ(i, p.getX(i) - Math.sign(X) * q + m, p.getY(i) - Math.sign(Y) * q, p.getZ(i) - Math.sign(Z) * q + m); } g.computeVertexNormals(); return tint(g.rotateY(ry).translate(x, y, z), .56 * k, .5 * k, .4 * k); };
export function glyph(x, y, z, s, seed) { // A ring, a dot and short strokes, set just proud of the wall
  const l = [tint(new THREE.TorusGeometry(s, s * .1, 6, 28, TAU * (.6 + .1 * (seed % 4))).rotateZ(seed * 1.3).translate(x, y, z), ...CY), ball(s * .22, x, y, z, CY, 8)]; for (let i = 0; i < 3; i++) { const a = seed * 2.1 + i * 2.2; l.push(rod(V(x + Math.cos(a) * s * 1.3, y + Math.sin(a) * s * 1.3, z), V(x + Math.cos(a) * s * 1.75, y + Math.sin(a) * s * 1.75, z), s * .09, s * .09, CY, 5)); } return l; }
export function gadget() { // One piece of alien technology
  const l = [tint(new THREE.OctahedronGeometry(.42, 0).scale(1, 1.5, 1), ...CY)]; for (let i = 0; i < 3; i++) l.push(tint(new THREE.TorusGeometry(.78, .06, 8, 40, TAU * .82).rotateZ(i).rotateX(i * 1.05).rotateY(i * .7), ...MT)); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; l.push(rod(V(Math.cos(a) * .3, 0, Math.sin(a) * .3), V(Math.cos(a) * .95, 0, Math.sin(a) * .95), .05, .1, MT, 8), ball(.12, Math.cos(a) * .98, 0, Math.sin(a) * .98, [2.6, 1.7, .3], 8)); } return merge(l); }
export const techMat = () => uw(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .7, roughness: .25 }), glow());

export class Temple {
  constructor(scene, world) {
    const y = world.height(TEMPLE.x, TEMPLE.z), L = [], G = [], hit = (x, z, r) => world.trees.push({ x: TEMPLE.x + x, z: TEMPLE.z + z, r }); this.p = V(TEMPLE.x, y + 2.1, TEMPLE.z); this.root = new THREE.Group(); this.root.position.set(TEMPLE.x, y, TEMPLE.z); scene.add(this.root);
    for (let i = -4; i <= 4; i++) for (let j = -3; j <= 5; j++) if (R() > .16) L.push(box(1.9, .3, 1.9, i * 2 + R() * .1, -.1 - R() * .06, j * 2, .8 + R() * .3)); // floor
    for (let k = 0; k < 6; k++) { const w = 17 - k * 2.7, d = 9.5 - k * 1.45; for (let i = 0; i < 6 - (k >> 1); i++) { const n = 6 - (k >> 1); if (k === 5 && i === 0) continue; L.push(box(w / n - .06, 1.5, d, (i + .5) / n * w - w / 2, .7 + k * 1.5, -11.5, .82 + R() * .3)); } } // stepped pyramid
    for (const x of [-6.5, -3.2, 0, 3.2, 6.5]) hit(x, -11, 4.2);
    L.push(box(3.4, 3.6, .5, 0, 1.8, -6.75, .5)); for (const s of [-1, 1]) L.push(box(.9, 4.2, 1.1, s * 2.1, 2.1, -6.6, 1.05)); L.push(box(5.6, .9, 1.3, 0, 4.6, -6.6, 1.1)); G.push(...glyph(0, 4.6, -5.93, .26, 3), ...glyph(0, 2.2, -6.47, .75, 1)); for (let i = 0; i < 8; i++) { const s = i % 2 ? 1 : -1, r = i >> 1; G.push(...glyph(s * (3.7 + (i % 3) * .3), 1 + r * 1.5, -6.72 - r * .72 + .02, .3, i + 2)); }
    [[-7, 6, 5.2], [7, 6, 5.4], [-7, 1.2, 3], [7, 1.2, 5.2], [-7, -3.4, 5], [7, -3.4, 1.7]].forEach(([x, z, h], q) => { hit(x, z, .8); L.push(box(1.7, .5, 1.7, x, .25, z, 1.05)); for (let i = 0; i * .95 < h - .5; i++) L.push(tint(new THREE.CylinderGeometry(.56, .6, .93, 14).rotateY(R()).translate(x + (R() - .5) * .12, .97 + i * .95, z + (R() - .5) * .12), .56, .5, .4)); if (h > 4.5) L.push(box(1.7, .45, 1.7, x, h + .2, z, 1.1, R() * .2)); G.push(...glyph(x, 1.7, z + .6, .2, q + 1)); });
    L.push(box(15.8, .7, 1.4, 0, 5.95, 6, 1.05)); for (const [x, z, a] of [[-4.3, 3.8, .5], [4.6, -1.6, 2]]) for (let i = 0; i < 3; i++) L.push(tint(new THREE.CylinderGeometry(.56, .58, .95, 14).rotateZ(Math.PI / 2).rotateY(a).translate(x + Math.cos(a) * i, .52, z - Math.sin(a) * i), .52, .47, .38)); hit(-3.6, 3.3, 1); hit(4.2, -2.4, 1);
    L.push(box(2.3, .4, 2.3, 0, .2, 0, .9), box(1.5, .8, 1.5, 0, .75, 0, 1.05), box(1.9, .25, 1.9, 0, 1.25, 0, 1.15)); hit(0, 0, 1.15); G.push(...glyph(0, .77, .8, .2, 2));
    for (const [l, m] of [[L, stone()], [G, uw(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5 }), glow(.8))]]) { const o = new THREE.Mesh(merge(l), m); o.castShadow = o.receiveShadow = true; this.root.add(o); }
    this.device = new THREE.Mesh(gadget(), techMat()); this.device.scale.setScalar(.6); this.device.position.set(0, 2.15, 0); this.root.add(this.device); this.beam = column(26, .5, .9, 1.6, .3); this.beam.position.y = 1.4; this.beam.renderOrder = 4; this.root.add(this.beam);
  }
  update(t, found) { this.device.visible = this.beam.visible = !found; this.device.rotation.y = t * 1.2; this.device.position.y = 2.15 + Math.sin(t * 2) * .1; this.beam.material.uniforms.t.value = t; }
}
// Metal plates for the ship. The rings, plates, rivets and windows come from the distance to the middle and the angle, so they need no texture map.
export const PLATE = {
  color: `float hr=length(vObj.xz)+.0001,hu=atan(vObj.z,vObj.x)/6.2831853+.5,lit=step(1.2,max(diffuseColor.g,diffuseColor.r)),top=step(.1,vObj.y),hx=length(dFdx(vObj))+length(dFdy(vObj));vec2 hd=vObj.xz/hr;
    float rk=hr/.46+top*.5,ri=floor(rk),hn=floor(5.+ri*2.6),ak=hu*hn+fract(ri*.37)+top*.3,ai=mod(floor(ak),hn),er=min(fract(rk),1.-fract(rk))*.46,ea=min(fract(ak),1.-fract(ak))/hn*6.2831853*hr;
    float id=fract(sin(ri*127.1+ai*311.7+top*74.7)*4375.85),ed=min(er,ea),seam=(1.-smoothstep(.008,.02+hx,ed))*clamp(.05/hx,0.,1.);
    float wear=fbm(vObj.xz*5.+vObj.y*7.),soot=fbm(hd*13.+hr*.45)*smoothstep(1.2,5.,hr);
    vec3 pl=diffuseColor.rgb*(.62+.62*id)*(.72+.55*wear);pl=mix(pl,vec3(.2,.36,.4)*(.6+.8*wear),step(.8,id)*.75);pl=mix(pl,vec3(.42,.27,.13)*(.6+.8*wear),step(.93,id)*.8);
    float slat=step(.62,id)*step(id,.8)*step(.05,ed)*step(.5,fract(hr*16.))*clamp(.03/hx,0.,1.);pl*=1.-.55*slat;pl*=1.-.5*smoothstep(.42,.75,soot);
    vec2 rv=vec2(fract(ak*6.)-.5,0.);rv.x*=6.2831853*hr/(hn*6.);rv.y=er-.055;float riv=(1.-smoothstep(.009,.016+hx,length(rv)))*clamp(.012/hx,0.,1.);pl=mix(pl,vec3(.7,.75,.8),riv*.7);
    pl+=vec3(.2,.22,.24)*smoothstep(.05,.02,ed)*(1.-seam)*wear;pl*=1.-.88*seam;
    float wa=hu*72.,wb=(hr-4.72)/.2,wi=fract(sin(floor(wa)*91.7+top*3.)*437.5),win=step(0.,wb)*step(wb,1.)*step(.22,fract(wa))*step(fract(wa),.78);pl=mix(pl,wi>.3?mix(vec3(2.3,1.7,.8),vec3(.5,2.,2.3),step(.75,wi)):vec3(.02,.03,.04),win);
    diffuseColor.rgb=mix(pl,diffuseColor.rgb,lit);`,
  normal: `if(lit<.5&&win<.5){float hs=smoothstep(.05,.0,ed)*clamp(.04/hx,0.,1.);vec2 ho=er<ea?hd*(fract(rk)<.5?-1.:1.):vec2(-hd.y,hd.x)*(fract(ak)<.5?-1.:1.);normal=bend(normal,vObj.xz,ho*hs*.55+(id-.5)*hd*.12);}roughnessFactor=mix(clamp(.24+.3*wear+.35*seam+.2*id,0.,1.),roughnessFactor,lit);`,
};
export function hull() { // the body of a mother ship
  const l = [tint(new THREE.LatheGeometry([[0, -1.1], [1.2, -1.15], [1.5, -.85], [3.4, -.45], [5.4, 0], [5.5, .14], [3.6, .55], [2.1, .95], [1.9, 1]].map((p) => new THREE.Vector2(...p)), 96), ...MT), tint(new THREE.TorusGeometry(1.35, .1, 8, 60).rotateX(Math.PI / 2).translate(0, -1, 0), ...CY), tint(new THREE.TorusGeometry(3.4, .05, 8, 90).rotateX(Math.PI / 2).translate(0, -.46, 0), ...CY)], DK = [.12, .14, .17];
  for (let i = 0; i < 30; i++) { const a = i / 30 * TAU; l.push(ball(.1, Math.cos(a) * 5.45, .06, Math.sin(a) * 5.45, i % 3 ? CY : [2.8, 1.6, .3], 8)); if (i % 3 === 0) l.push(rod(V(Math.cos(a) * 1.6, -.9, Math.sin(a) * 1.6), V(Math.cos(a) * 4.6, -.24, Math.sin(a) * 4.6), .09, .05, [.2, .23, .28], 6)); }
  for (let i = 0; i < 6; i++) { const a = (i + .5) / 6 * TAU, x = Math.cos(a), z = Math.sin(a); // engines below, and housings and pipes above
    l.push(tint(new THREE.CylinderGeometry(.5, .4, .42, 24, 1, true).translate(x * 2.5, -.82, z * 2.5), ...DK), tint(new THREE.TorusGeometry(.4, .06, 8, 28).rotateX(Math.PI / 2).translate(x * 2.5, -1.03, z * 2.5), .4, .43, .48), tint(new THREE.CircleGeometry(.36, 24).rotateX(Math.PI / 2).translate(x * 2.5, -.96, z * 2.5), .1, 1.9, 2.3));
    l.push(tint(new THREE.BoxGeometry(.9, .22, .5).rotateZ(-.27).translate(3, .72, 0).rotateY(-a), .24, .27, .32), tint(new THREE.BoxGeometry(.4, .16, .7).rotateZ(-.27).translate(3.75, .56, 0).rotateY(-a), ...DK), rod(V(x * 2.2, .95, z * 2.2), V(x * 4.7, .33, z * 4.7), .05, .05, [.45, .3, .16], 8)); }
  for (let i = 0; i < 4; i++) l.push(tint(new THREE.TorusGeometry(1.96, .035, 6, 40, Math.PI).rotateY(i / 4 * Math.PI).translate(0, .95, 0), .42, .46, .52)); l.push(tint(new THREE.TorusGeometry(1.98, .09, 8, 60).rotateX(Math.PI / 2).translate(0, .97, 0), .42, .46, .52)); // the frame of the dome
  l.push(tint(new THREE.CircleGeometry(1.95, 48).rotateX(-Math.PI / 2).translate(0, .98, 0), .3, .33, .38), tint(new THREE.TorusGeometry(1.15, .04, 6, 48).rotateX(Math.PI / 2).translate(0, .99, 0), ...CY), tint(new THREE.CylinderGeometry(.34, .62, .5, 28).translate(0, 1.23, 0), ...DK), tint(new THREE.TorusGeometry(.35, .035, 6, 36).rotateX(Math.PI / 2).translate(0, 1.47, 0), ...CY)); for (let i = 0; i < 5; i++) { const a = (i - 2) * .5; l.push(tint(new THREE.BoxGeometry(.62, .24, .26).rotateX(-.35).translate(0, 1.08, 1.6).rotateY(a), .2, .23, .28), tint(new THREE.BoxGeometry(.48, .02, .16).rotateX(.5).translate(0, 1.23, 1.55).rotateY(a), ...(i % 2 ? [2.2, 1.4, .3] : [.1, 1.7, 2.1]))); } // the deck and its controls
  return merge(l);
}
export class MotherShip {
  constructor(scene) {
    this.root = new THREE.Group(); this.root.scale.setScalar(5.5); this.root.visible = false; scene.add(this.root); const spin = this.spin = new THREE.Group(); this.root.add(spin); spin.add(new THREE.Mesh(hull(), uw(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .6, roughness: .32 }), { ...PLATE, ...glow() })), new THREE.Mesh(new THREE.SphereGeometry(1.95, 36, 18, 0, TAU, 0, Math.PI / 2).translate(0, .95, 0), new THREE.MeshPhysicalMaterial({ color: 0x7dffd8, emissive: 0x0a4a3e, transparent: true, opacity: .08, roughness: .05, depthWrite: false })));
    this.pos = this.root.position; this.in = 0; this.home = V(6, 78, -40); this.mode = 'sky'; this.pad = V(); this.beam = column(1, 1, 1.7, .5, .5); this.beam.renderOrder = 4; this.beam.visible = false; scene.add(this.beam);
    // The rest lets a player ride it like an animal.
    Object.assign(this, { o: { name: 'mother ship', kind: 'air', len: 13, ride: [2.6, 0], run: 38, roar: .4, neck: null }, k: 1, rad: 4, yaw: 0, pitch: 0, roll: 0, speed: 0, dizzy: 0, happy: 0, friend: true, dir: V(0, 0, 1), muzzle: [V(-3.6, -.1, 4), V(3.6, -.1, 4)] }); }
  arm() {} set() {}
  seat(out) { return out.copy(this.pos).add(V(0, 2.42, 0)); }
  come(p, world) { this.pad.copy(p); this.base = Math.max(world.height(p.x, p.z), -.2); if (this.mode === 'sky' && !this.in) this.pos.set(p.x + 50, 120, p.z - 90); this.mode = 'park'; }
  move(dt, g) { const f = g.world.over(this.pos.x, this.pos.z, 999); this.dir.set(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch)); this.pos.addScaledVector(this.dir, this.speed * dt); this.pos.x = Math.min(370, Math.max(-165, this.pos.x)); this.pos.z = Math.min(160, Math.max(-465, this.pos.z)); this.pos.y += (Math.min(140, Math.max(this.pos.y, Math.max(f, 0) + 9)) - this.pos.y) * Math.min(1, dt * 6); }
  pose() { this.root.rotation.set(-this.pitch * .5, this.yaw, this.roll * .9, 'YXZ'); }
  update(dt, t, on) {
    this.root.visible = on || this.mode !== 'sky'; this.beam.visible = this.mode === 'park'; this.spin.rotation.y = t * .22; if (!this.root.visible) { this.in = 0; return; } this.beam.material.uniforms.t.value = t;
    if (this.mode === 'sky') { this.in = Math.min(1, this.in + dt / 4.5); const e = 1 - Math.pow(1 - this.in, 3); this.root.scale.setScalar(5.5); this.pos.set(this.home.x + (1 - e) * 90, this.home.y + (1 - e) * 190 + Math.sin(t * .5) * 1.5, this.home.z - (1 - e) * 260); this.root.rotation.set(Math.sin(t * .3) * .05, 0, Math.cos(t * .37) * .05); return; }
    this.root.scale.lerp(d.set(1.6, 1.6, 1.6), Math.min(1, dt * 1.2)); if (this.mode === 'fly') return;
    d.copy(this.pad); d.y = this.base + 9 + Math.sin(t * 1.3) * .3; this.pos.lerp(d, Math.min(1, dt * 1.6)); this.root.rotation.set(Math.sin(t * .9) * .04, this.yaw, Math.cos(t * .8) * .04, 'YXZ'); this.beam.position.set(this.pos.x, this.base - .5, this.pos.z); this.beam.scale.set(1.5, Math.max(1, this.pos.y - this.base), 1.5);
  }
}
export class Tech {
  constructor(scene, world) {
    const g = gadget(), m = techMat(), pod = merge([tint(new THREE.CylinderGeometry(1, 1.35, .5, 8), ...MT.map((v) => v * .7)), tint(new THREE.TorusGeometry(1, .07, 6, 40).rotateX(Math.PI / 2).translate(0, .26, 0), ...CY)]);
    this.list = [[-44, -88], [-90, -62], [82, -26], [34, 62], [-34, 74]].map(([x, z]) => { for (const t of [...world.trees.map((t) => [t.x, t.z, t.r]), ...world.rocks.map((r) => [r.p.x, r.p.z, r.r]), ...world.eggList.map((e) => [e.p.x, e.p.z, 1.5])]) { const dx = x - t[0], dz = z - t[1], L = Math.hypot(dx, dz) || 1, q = t[2] + 1.9; if (L < q) { x = t[0] + dx / L * q; z = t[1] + dz / L * q; } }
      const y = world.height(x, z), o = new THREE.Group(), c = new THREE.Mesh(g, m), b = new THREE.Mesh(pod, m), k = column(80 - y, .7, 3, .8, .24); o.position.set(x, y, z); c.position.y = 1.9; b.position.y = .15; c.castShadow = b.castShadow = true; k.renderOrder = 4; o.add(c, b, k); scene.add(o); return { o, c, k, p: V(x, y + 1.9, z), sea: y < 0, got: false }; });
  }
  update(t, shown) { for (const q of this.list) { q.o.visible = shown; q.c.visible = q.k.visible = !q.got; q.c.rotation.y = t * 1.5; q.c.position.y = 1.9 + (q.up || 0) + Math.sin(t * 2 + q.p.x) * .15; q.k.material.uniforms.t.value = t; } }
}

const Y = V(0, 1, 0), d = V();
export class Lasers {
  constructor(scene) { const g = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true).translate(0, .5, 0); this.b = Array.from({ length: 12 }, () => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(.3, 5, 6), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); m.visible = false; m.frustumCulled = false; m.renderOrder = 7; scene.add(m); return { m, t: 0 }; }); this.i = 0; }
  shoot(a, b, w = .09) { const q = this.b[this.i = (this.i + 1) % this.b.length]; d.copy(b).sub(a); q.w = w; q.l = d.length(); q.m.position.copy(a); q.m.quaternion.setFromUnitVectors(Y, d.normalize()); q.t = 1; q.m.visible = true; }
  update(dt) { for (const q of this.b) if (q.t > 0) { q.t -= dt * 6; q.m.visible = q.t > 0; q.m.scale.set(q.w * Math.max(.01, q.t), q.l, q.w * Math.max(.01, q.t)); q.m.material.opacity = Math.max(0, q.t); } }
}
export class Rocks {
  constructor(scene, g) {
    this.g = g; this.wait = 3; const geo = blob(5, (v) => { v.multiplyScalar(.7 + fbm(v.x * 2 + 20, v.y * 2 + v.z + 20) * .6); });
    const mat = uw(new THREE.MeshStandardMaterial({ color: 0x3a2a24, roughness: .9 }), { emis: 'float cr=fbm(vObj.xy*3.+vObj.z*2.5+4.);totalEmissiveRadiance+=vec3(5.,1.1,.12)*smoothstep(.07,.0,abs(cr-.47))+vec3(.9,.2,.03)*.35;' });
    this.list = Array.from({ length: 7 }, () => { const m = new THREE.Mesh(geo, mat); m.visible = false; m.frustumCulled = false; scene.add(m); return { m, on: false, p: m.position, v: V() }; });
  }
  clear() { for (const r of this.list) { r.on = r.m.visible = false; } }
  boom(r, hit) { const { fx, audio } = this.g; r.on = r.m.visible = false; audio.boom(); fx.burst(r.p, 46, { kind: 1, col: hit ? [.3, 1, 1] : [1, .5, .12], size: 1.7, spd: 18, life: .8 }); fx.burst(r.p, 24, { kind: 2, col: [.45, .36, .3], size: 1.6, spd: 8, life: 1.3 }); fx.ring(r.p, hit ? 9 : 6, hit ? [.3, 1.4, 1.6] : [1.5, .6, .15], .7, !hit); }
  update(dt, on) {
    const g = this.g, w = g.world; this.wait -= dt;
    if (on && this.wait < 0) { const r = this.list.find((q) => !q.on); this.wait = g.storming() ? .9 + Math.random() * .6 : g.goal === 6 ? 1.2 + Math.random() : 2.6 + Math.random() * 2; if (r) { const a = g.yaw + (Math.random() - .5) * 1.5, k = 26 + Math.random() * 26, x = g.pos.x + Math.sin(a) * k, z = g.pos.z + Math.cos(a) * k, T = 7, to = V(x, w.over(x, z, 999), z); const deep = g.pos.y < -2; r.p.set(x + Math.sin(a) * 45, deep ? 6 : 62, z + Math.cos(a) * 45); r.v.copy(to).sub(r.p).multiplyScalar(1 / T); r.s = 1.5 + Math.random(); r.m.scale.setScalar(r.s); r.on = r.m.visible = true; } }
    for (const r of this.list) if (r.on) { r.p.addScaledVector(r.v, dt); r.m.rotation.x += dt * 2; r.m.rotation.y += dt * 1.3; for (let i = 0; i < 2; i++) g.fx.add(r.p.clone().add(V(Math.random() - .5, Math.random() - .5, Math.random() - .5)), V().copy(r.v).multiplyScalar(-.25), lerp(1.2, 2.6, Math.random()), .8, 1, [1, .45, .1]); if (r.p.y < w.over(r.p.x, r.p.z, 999) + .5) { const near = r.p.distanceTo(g.mid); this.boom(r); if (near < 40) g.shake(.5 * (1 - near / 40)); if (near < 4.5) g.hurt(r.p); } }
  }
}
