import * as THREE from 'three';
import { points, shader } from './gfx.js';
import { V } from './geo.js';
import { SURF } from './water.js';

// One ring buffer of points draws bubbles (kind 0), sparks (kind 1) and sand puffs (kind 2).
export class FX {
  constructor(scene, n = 1400) {
    this.n = n; this.i = 0; this.p = new Float32Array(n * 3); this.c = new Float32Array(n * 3); this.a = new Float32Array(n * 3); // a: size, alpha, kind
    this.v = new Float32Array(n * 3); this.l = new Float32Array(n * 2);
    const g = this.g = new THREE.BufferGeometry();
    for (const [k, arr] of [['position', this.p], ['col', this.c], ['dat', this.a]]) g.setAttribute(k, new THREE.BufferAttribute(arr, 3).setUsage(THREE.DynamicDrawUsage));
    this.u = { uPx: { value: 800 } };
    const m = points(g, shader({ uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: 'attribute vec3 col,dat;varying vec3 vC,vA;uniform float uPx;void main(){vC=col;vA=dat;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(dat.y>0.?dat.x*uPx/-p.z:0.,uPx*.5);vA.y*=exp(p.z*.014)*smoothstep(1.5,6.,-p.z);}',
      fragmentShader: `varying vec3 vC,vA;void main(){vec2 q=gl_PointCoord*2.-1.;float r=length(q);if(r>1.)discard;
        if(vA.z<.5){float rim=smoothstep(.62,.95,r)*smoothstep(1.,.95,r);float hl=smoothstep(.3,.05,length(q-vec2(-.35,-.4)));float lo=smoothstep(.95,.6,length(q-vec2(.2,.25)))*smoothstep(.5,.9,r);
          vec3 c=vC*(rim*.9+lo*.5+.06)+hl*1.3;gl_FragColor=vec4(c*vA.y,(rim*.35+hl*.5)*vA.y);}
        else if(vA.z<1.5){float s=pow(max(1.-r,0.),2.5)*1.6+pow(max(0.,1.-abs(q.x*q.y)*22.)*(1.-r),2.);gl_FragColor=vec4(vC*s*vA.y*1.8,0.);}
        else{float s=pow(max(1.-r,0.),1.5)*vA.y;gl_FragColor=vec4(vC*s*.7,s*.7);}}` }));
    m.frustumCulled = false; m.renderOrder = 6; scene.add(m);
    this.rings = []; this.scene = scene;
  }
  add(p, v, size, life, kind, col) {
    const i = this.i = (this.i + 1) % this.n;
    this.p.set([p.x, p.y, p.z], i * 3); this.v.set([v.x, v.y, v.z], i * 3); this.c.set(col, i * 3); this.a.set([size, 1, kind], i * 3); this.l.set([life, life], i * 2);
  }
  burst(p, n, { spd = 5, size = .3, life = 1.2, kind = 0, col = [.7, .95, 1], spread = .4, up = 0 } = {}) {
    for (let i = 0; i < n; i++) { const d = V(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize(), k = Math.random();
      this.add(p.clone().addScaledVector(d, spread * k), d.multiplyScalar(spd * (.3 + k)).add(V(0, up, 0)), size * (.4 + Math.random()), life * (.5 + Math.random()), kind, col); }
  }
  ring(p, r, col, life = 1, flat = true) {
    const m = new THREE.Mesh(new THREE.RingGeometry(.82, 1, 80), new THREE.MeshBasicMaterial({ color: new THREE.Color(...col), transparent: true, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }));
    if (flat) m.rotation.x = -Math.PI / 2; m.position.copy(p); this.scene.add(m); this.rings.push({ m, r, life, t: 0 });
  }
  update(dt) {
    const { p, v, a, l } = this;
    for (let i = 0; i < this.n; i++) {
      if (l[i * 2] <= 0) { a[i * 3 + 1] = 0; continue; }
      l[i * 2] -= dt; const k = a[i * 3 + 2], q = l[i * 2] / l[i * 2 + 1], dr = Math.exp(-dt * (k === 1 ? 2.2 : 2.8));
      v[i * 3] *= dr; v[i * 3 + 1] = v[i * 3 + 1] * dr + dt * (k === 0 ? 9 : k === 1 ? .8 : -.6); v[i * 3 + 2] *= dr;
      for (let j = 0; j < 3; j++) p[i * 3 + j] += v[i * 3 + j] * dt;
      if (k === 0) p[i * 3] += Math.sin(l[i * 2] * 9 + i) * dt * .5;
      if (k === 2) a[i * 3] += dt * 1.4;
      a[i * 3 + 1] = k === 0 && p[i * 3 + 1] > SURF - .1 ? 0 : Math.min(1, q * 2.5) * (k === 2 ? .55 : 1);
    }
    for (const n of ['position', 'col', 'dat']) this.g.attributes[n].needsUpdate = true;
    this.rings = this.rings.filter((r) => { r.t += dt / r.life; const e = 1 - Math.pow(1 - Math.min(1, r.t), 3); r.m.scale.setScalar(.1 + e * r.r); r.m.material.opacity = (1 - r.t) * .9; if (r.t >= 1) { this.scene.remove(r.m); r.m.geometry.dispose(); r.m.material.dispose(); return false; } return true; });
  }
}
