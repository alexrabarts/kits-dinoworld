// Which graphics system draws the game. WebGPU is first choice. WebGL 2 is the fallback, when the browser has no WebGPU or it does not start.
// Every shader is written once, in GLSL. WebGL uses it as it is; gpu.js turns it into WebGPU shaders.
// Safari, and every browser on an iPad or iPhone, uses WebGL too: their WebGPU leaves out the hero, and shows an empty screen for seconds while it starts.
// Add ?webgl to the address to use the fallback, or ?webgpu to try WebGPU in Safari.
import * as THREE from 'three';

export let GPU = null; // the WebGPU half, or null
export const canvas = document.getElementById('c');
const asks = new URLSearchParams(location.search), safari = /AppleWebKit\//.test(navigator.userAgent) && !/Chrome\//.test(navigator.userAgent) && !asks.has('webgpu'); // Chrome on an iPad calls itself CriOS, and is Safari inside
const old = safari || (() => { try { return asks.has('webgl') || sessionStorage.getItem('dino-webgl') === '1'; } catch { return false; } })();
if (navigator.gpu && !old) try { const G = await import('./gpu.js'); await G.start(canvas); GPU = G; } catch (e) { console.warn('WebGPU did not start, so the game uses WebGL.', e); }
export const renderer = GPU ? GPU.renderer : new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
export const lost = (f) => GPU?.renderer.backend.device.lost.then((e) => { if (e.reason === 'destroyed') return; try { sessionStorage.setItem('dino-webgl', '1'); } catch { /* storage can be blocked */ } f(); });

export const shader = (o) => (GPU ? GPU.shader(o) : new THREE.ShaderMaterial(o));
export const instances = (g, m, n) => (GPU ? new GPU.Instances(g, m, n) : new THREE.InstancedMesh(g, m, n));
export const points = (g, m) => (GPU ? GPU.points(g, m) : new THREE.Points(g, m));
export const target = (w, h, o) => (GPU ? new THREE.RenderTarget(w, h, o) : new THREE.WebGLRenderTarget(w, h, o));
export const layers = (w, h, depth, o) => (GPU ? new THREE.RenderTarget(w, h, { ...o, depth }) : new THREE.WebGLArrayRenderTarget(w, h, depth, o));
// A picture that is drawn once and then used as a texture has its first row at v = 0 in both systems.
export const FLAT = `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.x,${GPU ? '-' : ''}position.y,0.,1.);}`;
export const refresh = (sun) => { if (GPU) GPU.shade(sun); else renderer.shadowMap.needsUpdate = true; };
