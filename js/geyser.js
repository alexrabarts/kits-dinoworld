// Hot springs in the volcano land. Each one bubbles, then throws up a jet of steam. A hero on foot who stands in the jet flies up, with no harm done.
import * as THREE from 'three';
import { V, rng, tint, merge, lerp } from './geo.js';
import { uw } from './water.js';
import { VOLCANO, FIRETEMPLE, LAGOON, FIRE, TUNNELS, ramp, height, top, zone, inside } from './map.js';

const TAU = Math.PI * 2, REST = 6, JET = 1.7, R = 1.5;
export class Geysers {
  constructor(g, scene, world) {
    this.g = g; this.list = []; const r = rng(77), free = (x, z) => zone(x, z) === FIRE && inside(x, z, 9) && Math.hypot(x - VOLCANO.x, z - VOLCANO.z) > 92 && Math.hypot(x - FIRETEMPLE.x, z - FIRETEMPLE.z) > 24 && Math.hypot(x - LAGOON.x, z - LAGOON.z) > 36 && ramp.near(x, z) > 9 && !TUNNELS.some((t) => t.near(x, z) < 16) && !world.trees.some((t) => Math.hypot(t.x - x, t.z - z) < 4) && !world.rocks.some((q) => Math.hypot(q.p.x - x, q.p.z - z) < q.r + 3.5) && !world.eggList.some((e) => Math.hypot(e.p.x - x, e.p.z - z) < 7) && !this.list.some((q) => Math.hypot(q.p.x - x, q.p.z - z) < 24);
    for (let i = 0; i < 4000 && this.list.length < 11; i++) { const x = VOLCANO.x + (r() - .5) * 270, z = VOLCANO.z + (r() - .5) * 230, y = top(x, z), a = height(x + 1.6, z) - y, b = height(x, z + 1.6) - y; if (y < 1.6 || y > 12 || Math.hypot(a, b) > .5 || !free(x, z)) continue; this.list.push({ p: V(x, y, z), n: V(-a, 1.6, -b).normalize(), t: r() * REST, on: 0 }); }
    // Rings of minerals round a hot pool: white, yellow, orange and rust from the inside to the outside.
    const steps = [[1.02, .02], [1.16, .3], [1.34, .34], [1.6, .2], [2, .08], [2.6, -.12]], cols = [[.5, .75, .7], [.9, .85, .66], [.88, .62, .16], [.7, .28, .06], [.34, .13, .06], [.17, .11, .09]];
    const mound = new THREE.LatheGeometry(steps.map(([q, y]) => new THREE.Vector2(q, y)), 56); { const p = mound.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const k = i % steps.length, a = Math.atan2(p.getZ(i), p.getX(i)), w = 1 + (.09 * Math.sin(a * 3 + 1) + .05 * Math.sin(a * 7)) * (k / 3); p.setX(i, p.getX(i) * w); p.setZ(i, p.getZ(i) * w); c.set(cols[k], i * 3); } mound.deleteAttribute('uv'); mound.setAttribute('color', new THREE.BufferAttribute(c, 3)); mound.computeVertexNormals(); }
    const rock = uw(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55, side: THREE.DoubleSide }), { color: 'diffuseColor.rgb*=.6+.8*fbm(vObj.xz*5.);' });
    const pool = uw(new THREE.MeshStandardMaterial({ color: 0x0c6f78, roughness: .08 }), { emis: 'float q=length(vObj.xz)/1.05,b=fbm(vObj.xz*3.+uTime*vec2(.5,.7));totalEmissiveRadiance+=mix(vec3(.02,.42,.5),vec3(.3,.75,.45),smoothstep(.3,1.,q+b*.3))*(.45+.7*b);' });
    for (const q of this.list) { const o = new THREE.Group(), m = new THREE.Mesh(mound, rock), s = new THREE.Mesh(new THREE.CircleGeometry(1.12, 40).rotateX(-Math.PI / 2).translate(0, .14, 0), pool); m.receiveShadow = true; o.add(m, s); o.position.copy(q.p); o.quaternion.setFromUnitVectors(V(0, 1, 0), q.n); scene.add(o); q.o = o; world.clear?.(q.p.x, q.p.z, 3); }
  }
  update(dt, live) {
    const g = this.g, c = g.cam.position; for (const q of this.list) { const d = q.p.distanceTo(c); q.o.visible = d < 240; if (d > 150) continue; q.t += dt; const e = q.t - REST;
      if (e < 0) { if (Math.random() < dt * (e > -1.4 ? 26 : 3)) g.fx.add(V(q.p.x + (Math.random() - .5) * 1.4, q.p.y + .3, q.p.z + (Math.random() - .5) * 1.4), V((Math.random() - .5) * .5, e > -1.4 ? 2.6 : .9, (Math.random() - .5) * .5), e > -1.4 ? .7 : 1.1, 1.3, 2, [.86, .9, .92]); continue; }
      if (!q.on) { q.on = 1; if (live && d < 45) g.audio.noise(500, 2600, 1.3, .5 * (1 - d / 45), .7); }
      for (let i = Math.floor(dt * 55 + Math.random()); i > 0; i--) { const s = Math.random(); g.fx.add(V(q.p.x + (Math.random() - .5) * .8, q.p.y + .4 + s * 2, q.p.z + (Math.random() - .5) * .8), V((Math.random() - .5) * 2.4, lerp(9, 17, Math.random()), (Math.random() - .5) * 2.4), lerp(.35, 1.7, Math.random() ** 2), lerp(.6, 1.4, Math.random()), 2, Math.random() < .5 ? [.9, .95, .97] : [.66, .76, .8]); }
      if (live && !g.mount && !g.swim && g.vy < 8 && Math.hypot(g.pos.x - q.p.x, g.pos.z - q.p.z) < R && g.pos.y - q.p.y < 3 && g.pos.y > q.p.y - 1) { g.vy = 18; g.air = true; g.pop(g.mid, 'Whee!'); g.audio.tone(260, 1300, .7, .2); g.hero.wave = 1.4; }
      if (e > JET) { q.t = Math.random() * 1.5; q.on = 0; } }
  }
}
