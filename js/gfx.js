// Which graphics system draws the game. WebGPU is first choice. WebGL 2 is the fallback, when the browser has no WebGPU or it does not start.
// Every shader is written once, in GLSL. WebGL uses it as it is; gpu.js turns it into WebGPU shaders.
// Safari, and every browser on an iPad or iPhone, uses WebGL too: their WebGPU takes several times longer to start, and shows an empty screen meanwhile.
// Add ?webgl to the address to use the fallback, or ?webgpu to try WebGPU in Safari.
import * as THREE from 'three';

export let GPU = null; // the WebGPU half, or null
export const canvas = document.getElementById('c');
const asks = new URLSearchParams(location.search), safari = /AppleWebKit\//.test(navigator.userAgent) && !/Chrome\//.test(navigator.userAgent) && !asks.has('webgpu'); // Chrome on an iPad calls itself CriOS, and is Safari inside
const old = safari || (() => { try { return asks.has('webgl') || sessionStorage.getItem('dino-webgl') === '1'; } catch { return false; } })();
// A browser with a headset uses WebGL as well, because three.js can draw to a headset only with that.
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms, false));
export const HEADSET = !asks.has('webgpu') && !!navigator.xr && await Promise.race([navigator.xr.isSessionSupported('immersive-vr').catch(() => false), wait(1500)]);
if (navigator.gpu && !old && !HEADSET) try { const G = await import('./gpu.js'); await G.start(canvas); GPU = G; } catch (e) { console.warn('WebGPU did not start, so the game uses WebGL.', e); }
export const renderer = GPU ? GPU.renderer : new THREE.WebGLRenderer({ canvas, antialias: HEADSET, /* the headset takes its smooth edges from this */ powerPreference: 'high-performance' });
export const lost = (f) => GPU?.renderer.backend.device.lost.then((e) => { if (e.reason === 'destroyed') return; try { sessionStorage.setItem('dino-webgl', '1'); } catch { /* storage can be blocked */ } f(); });

// The headset is drawn to straight, with no last step for the colours (post.js), so there each shader does that itself. In a normal picture these two lines change nothing. `last`: this shader is the last step.
// Light that adds up (additive blending) adds up after the curve here, so it needs less of itself, or a beam turns white.
// Sparks (custom blending) add up where their alpha is 0, and cover where it is 1.
// The shader's own main gets another name, because it can stop early with a return.
const graded = (s, less) => s.replace(/void main\(\)/, 'void draw0()') + `\nvoid main(){draw0();${less ? `\n#ifdef TONE_MAPPING\ngl_FragColor.rgb*=${less};\n#endif` : ''}\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`;
export const shader = ({ last, ...o }) => (GPU ? GPU.shader(o) : new THREE.ShaderMaterial(HEADSET && !last ? { ...o, fragmentShader: graded(o.fragmentShader, o.blending === THREE.AdditiveBlending ? '.3' : o.blending === THREE.CustomBlending && o.depthWrite === false ? 'mix(.22,1.,clamp(gl_FragColor.a,0.,1.))' : '') } : o));
export const instances = (g, m, n) => (GPU ? new GPU.Instances(g, m, n) : new THREE.InstancedMesh(g, m, n));
export const points = (g, m) => (GPU ? GPU.points(g, m) : new THREE.Points(g, m));
export const target = (w, h, o) => (GPU ? new THREE.RenderTarget(w, h, o) : new THREE.WebGLRenderTarget(w, h, o));
// A picture that is drawn once and then used as a texture has its first row at v = 0 in both systems.
export const FLAT = `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.x,${GPU ? '-' : ''}position.y,0.,1.);}`;
export const refresh = (sun) => { if (GPU) GPU.shade(sun); else renderer.shadowMap.needsUpdate = true; };
