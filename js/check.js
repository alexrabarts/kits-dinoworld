// Add ?check to the address: one page that shows how this device draws the ground. Take a photo of it to find a fault on a tablet that is not at hand.
import * as THREE from 'three';
import { GPU, renderer } from './gfx.js';
import { U } from './water.js';
import { report } from './textures.js';
import { Quality } from './quality.js';

export function check(g, sun) {
  const o = document.createElement('canvas'), W = 460, H = 280, src = document.getElementById('c'), x = o.getContext('2d'), w = g.world, cam = g.cam; o.width = W * 3; o.height = H * 2 + 250; x.fillStyle = '#111'; x.fillRect(0, 0, o.width, o.height); let n = 0;
  const pic = (name) => { for (let i = 0; i < 3; i++) g.draw(); const X = n % 3 * W, Y = Math.floor(n / 3) * H; n++; x.drawImage(src, X, Y, W, H); x.font = 'bold 20px sans-serif'; x.fillStyle = '#000a'; x.fillRect(X, Y, W, 28); x.fillStyle = '#fff'; x.fillText(name, X + 8, Y + 21); };
  const view = (a, h, b) => { cam.position.set(a[0], w.height(...a) + h, a[1]); cam.lookAt(b[0], w.height(...b), b[1]); cam.fov = 58; cam.updateProjectionMatrix(); w.cull(cam.position); };
  g.frozen = true; g.mode = 'play'; const near = [[-12, -34], 1.8, [-30, -60]], far = [[-20, -10], 14, [0, -70]]; view(...near); pic('1 near'); view(...far); pic('2 far');
  sun.shadow.intensity = 0; pic('3 no shadow'); sun.shadow.intensity = 1; w.gr.visible = w.far.visible = false; pic('4 no grass blades'); w.gr.visible = true; w.far.visible = w.far.count > 0;
  const keep = U.uAO.value, one = new THREE.DataTexture(new Uint8Array([255, 0, 0, 255]), 1, 1); one.needsUpdate = true; U.uAO.value = one; pic('5 no soft shade'); U.uAO.value = keep;
  const h = U.uH.value, ash = new THREE.DataTexture(new Uint16Array([THREE.DataUtils.toHalfFloat(5), 0]), 1, 1, THREE.RGFormat, THREE.HalfFloatType); ash.needsUpdate = true; U.uH.value = ash; pic('6 no ash'); U.uH.value = h;
  const lines = [navigator.userAgent.slice(0, 130), `${GPU ? 'WebGPU' : 'WebGL'}  screen ${innerWidth}x${innerHeight}x${devicePixelRatio}  level ${Quality.LEVELS[g.quality.level].id}${g.quality.isFixed ? ' (chosen)' : ''}  sharp ${g.scale.toFixed(2)}`]; if (!GPU) { const gl = renderer.getContext(); lines.push(`${gl.getParameter(gl.RENDERER)}  textures ${gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS)}  size ${gl.getParameter(gl.MAX_TEXTURE_SIZE)}  error ${gl.getError()}`); }
  for (const t of report.tries) { lines.push(`size ${t.size} mips ${t.mips} wrong near [${t.near}] far [${t.far}]`); for (const [k, m] of ['colour near', 'slope near', 'colour far', 'slope far'].entries()) lines.push(`   ${k + 1} ${m}: ${t.mean[k].map((v) => v.join('/')).join('  ')}`); }
  x.font = '15px monospace'; x.fillStyle = '#fff'; lines.forEach((l, i) => x.fillText(l, 8, H * 2 + 22 + i * 19)); o.id = 'check'; o.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;object-fit:contain;z-index:99;background:#111'; document.body.append(o); return lines;
}
