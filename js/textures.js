// Surface textures, drawn once on the GPU when the game starts. There are no image files.
// uTA holds colour (as a square root) and height. uTN holds slope, shade in the gaps, and roughness. Each material is one layer, and every layer tiles.
import * as THREE from 'three';
import { FLAT, GPU, layers, shader, target } from './gfx.js';
import { U } from './water.js';

export const TEX = { grass: 0, litter: 1, sand: 2, rock: 3, bark: 4, scales: 5, ripple: 6 };
const LIB = /* glsl */`
float h1(vec2 p){p=fract(p*vec2(.1031,.1130)+.071);p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.y*17.3);}
vec2 hh(vec2 p){return vec2(h1(p+11.),h1(p+57.));}
float pv(vec2 p,vec2 n,float s){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(h1(mod(i,n)+s),h1(mod(i+vec2(1,0),n)+s),f.x),mix(h1(mod(i+vec2(0,1),n)+s),h1(mod(i+vec2(1,1),n)+s),f.x),f.y);}
float pf(vec2 u,vec2 n,float s){float v=0.,a=.5;for(int i=0;i<6;i++){v+=a*pv(u*n,n,s);n*=2.;a*=.5;s+=13.;}return v;}
// Distance to the nearest edge between cells, distance to the nearest point, and the number of that cell.
vec3 wo(vec2 u,vec2 n,float s,float j){vec2 p=u*n,i=floor(p),f=fract(p);float a=9.,b=9.,id=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),c=mod(i+g,n)+s,o=.5+(hh(c)-.5)*j;float d=length(g+o-f);if(d<a){b=a;a=d;id=h1(c+3.);}else b=min(b,d);}return vec3(b-a,a,id);}
mat2 ro(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}`;
const GEN = /* glsl */`
vec4 grass(vec2 u){float H=.12*pf(u,vec2(8),1.);vec3 c=mix(vec3(.035,.05,.012),vec3(.09,.075,.03),pf(u,vec2(12),2.));
  for(int l=0;l<6;l++){float fl=float(l),n=15.+fl*2.;vec2 p=u*n,i=floor(p),f=fract(p);
    for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec2 g=vec2(x,y),k=mod(i+g,vec2(n))+fl*19.;vec2 q=f-g-hh(k);q=ro(h1(k+5.)*6.283)*q;float L=1.+h1(k+7.)*.95,t=q.x/L;if(t<0.||t>1.)continue;
      q.y+=t*t*(h1(k+9.)-.5)*.7;float w=.085*(1.-t*t)*(.5+t);float d=abs(q.y);if(d>w)continue;float z=.1+fl*.085+t*.32+(1.-d/w)*.07;if(z<H)continue;H=z;float v=h1(k+2.);
      c=mix(vec3(.05,.115,.014),mix(vec3(.17,.27,.035),vec3(.3,.3,.075),step(.86,v)),t*.75+v*.25)*(.7+.45*v)*(.82+.3*smoothstep(.0,.6,d/w));}}
  return vec4(c,H);}
vec4 litter(vec2 u){float a=pf(u,vec2(6),3.),b=pf(u,vec2(28),4.);float H=.18*a+.12*b;vec3 c=mix(vec3(.075,.045,.024),vec3(.23,.145,.08),a*.6+b*.55);
  vec3 s=wo(u,vec2(22),5.,.9);if(s.z>.72){float r=.36-s.y;if(r>0.){H=max(H,.16+sqrt(r)*.35);c=mix(vec3(.2,.18,.16),vec3(.4,.35,.28),fract(s.z*37.))*(.7+.5*b);}}
  for(int l=0;l<4;l++){float fl=float(l),n=7.+fl*2.;vec2 p=u*n,i=floor(p),f=fract(p);
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),k=mod(i+g,vec2(n))+fl*23.+90.;if(h1(k+1.)<.35)continue;vec2 q=ro(h1(k+5.)*6.283)*(f-g-hh(k));float L=.42+.3*h1(k+6.),t=q.x/L+.5;if(t<0.||t>1.)continue;q.y+=(t-.5)*(t-.5)*.25;
      float w=L*.27*pow(max(sin(t*3.1416),0.),.8)*(1.-.35*t);float d=abs(q.y);if(d>w)continue;float z=.3+fl*.1+.09*sin(t*3.+fl)+.09*d/w;if(z<H)continue;H=z;float v=h1(k+2.);
      vec3 lc=v<.4?vec3(.36,.19,.07):v<.65?vec3(.45,.3,.11):v<.85?vec3(.22,.12,.06):vec3(.2,.24,.06);float ve=smoothstep(.02,.0,abs(fract(t*7.-d/L*2.5)-.5)*.14);c=lc*(.72+.4*b+.2*d/w)*(1.+.35*smoothstep(.018,.0,d))*(1.-.18*ve);}}
  return vec4(c,H);}
vec4 sand(vec2 u){float a=pf(u,vec2(5),6.),g=pv(u*300.,vec2(300),7.),g2=pv(u*140.,vec2(140),8.);float H=.35*a+.07*g+.07*g2;vec3 c=mix(vec3(.56,.42,.25),vec3(.76,.61,.4),a*.7+.25*g2)*(.86+.24*g);
  vec3 s=wo(u,vec2(17),9.,.95);if(s.z>.86){float r=.17+.12*fract(s.z*91.)-s.y;if(r>0.){H+=sqrt(r)*.6;c=mix(vec3(.75,.66,.56),vec3(.42,.33,.27),fract(s.z*53.))*(.8+.3*g2);}}return vec4(c,H);}
vec4 rock(vec2 u){vec2 q=u+(vec2(pf(u,vec2(4),10.),pf(u,vec2(4),11.))-.5)*.16;float a=pf(q,vec2(4),12.),b=pf(q,vec2(18),13.),r=1.-abs(pf(q,vec2(3,7),14.)*2.-1.);
  float e=min(wo(q,vec2(3,4),15.,1.).x,wo(q,vec2(7,8),16.,1.).x*1.6),k=smoothstep(.0,.07,e);float H=(.38*a+.22*b+.3*r*r)*(.55+.45*k);
  vec3 c=mix(vec3(.15,.135,.125),vec3(.44,.375,.3),a*.55+r*.35+(b-.5)*.8)*(.45+.55*k);c=mix(c,vec3(.36,.38,.26),smoothstep(.56,.64,pf(u,vec2(9),17.))*.55);c*=.86+.28*pv(u*220.,vec2(220),18.);return vec4(c,H);}
vec4 bark(vec2 u){vec2 q=u+vec2(pf(u,vec2(5,3),20.)-.5,(pf(u,vec2(3,5),21.)-.5)*.6)*.12;vec3 e=wo(q,vec2(8,3),22.,.95);float k=smoothstep(.0,.3,e.x),f=pf(q,vec2(44,5),23.),b=pf(u,vec2(20),24.),l=smoothstep(.0,.12,abs(fract(q.y*9.+e.z*3.)-.5));
  float H=.62*k+.26*f*(.4+.6*k)+.1*l*k;vec3 c=mix(vec3(.13,.1,.085),vec3(.62,.54,.46),k*.55+f*.55-.12+(e.z-.5)*.22)*(.78+.4*b);return vec4(c,H);}
vec4 scales(vec2 u){vec2 q=u+(vec2(pf(u,vec2(5),30.),pf(u,vec2(5),31.))-.5)*.05;vec3 a=wo(q,vec2(12),32.,.8),b=wo(q,vec2(36),33.,.9);float k=smoothstep(.0,.34,a.x),m=smoothstep(.0,.4,b.x),f=pf(u,vec2(40),34.);
  float H=.62*sqrt(k)+.16*m*(.5+.5*k)+.12*f;float c=(.3+.62*smoothstep(.0,.2,a.x))*(.8+.2*m)*(.84+.3*a.z)*(.86+.28*f);return vec4(vec3(c)*.92,H);}
vec4 ripple(vec2 u){float a=pf(u,vec2(6,9),40.),b=pf(u+a*.1,vec2(15,11),41.);return vec4(vec3(.5),1.-abs(a*2.-1.)*.75-abs(b*2.-1.)*.4);}
vec4 gen(vec2 u){return KIND==0?grass(u):KIND==1?litter(u):KIND==2?sand(u):KIND==3?rock(u):KIND==4?bark(u):KIND==5?scales(u):ripple(u);}`;
// Slope strength and roughness of each layer
const REL = [[.012, .82], [.016, .95], [.007, .9], [.03, .88], [.022, .9], [.011, .55], [.02, .1]];

// Leaflets for one half of a frond: across is x (rib to edge), along is y. Three kinds sit side by side, and the last quarter is solid for trunks.
const LEAF = /* glsl */`
void main(){float col=floor(vUv.x*4.);vec2 p=vec2(fract(vUv.x*4.),vUv.y);if(col>2.5){gl_FragColor=vec4(vec3(.625),1.);return;}
  float N=col<.5?17.:col<1.5?30.:25.,sl=col<.5?1.6:col<1.5?3.4:6.,W=col<.5?.47:col<1.5?.36:.34;float x=p.x/.97,t=p.y*N-x*sl-x*x*sl*.35;float id=floor(t),f=fract(t)-.5,v=h1(vec2(id+40.,col+3.)),L=.86+.14*h1(vec2(id+80.,col+9.));float s=x/L;
  float w=W*pow(max(1.-s,0.),col<.5?.55:.42)*smoothstep(-.12,.16,s);if(col<.5)w*=.74+.3*abs(sin(x*30.));float d=abs(f);
  float a=clamp(.5+(w-d)*4.,0.,1.);if(s>1.)a=0.;float mid=smoothstep(.05,.01,d),ve=.5+.5*sin((d*3.-x*(col<.5?5.:2.))*42.);
  vec3 c=vec3(1.)*(.72+.36*v)*(.62+.42*smoothstep(0.,.3,x))*(1.+.4*mid)*(.93+.1*ve)*(.86+.3*smoothstep(0.,W,f+W*.5));c=mix(c,c*vec3(1.55,1.05,.6),smoothstep(.78,1.,s)*step(.45,v)*.8);
  if(x<.05){a=1.;c=vec3(1.25,1.05,.75)*(.75+.35*sin(x/.05*1.57+1.2));}gl_FragColor=vec4(clamp(c*.625,0.,1.),a);}`;

// The mean of each layer as it must be: colour, then slope and shade. An old graphics chip can drop a heavy step without an error, and the ground is then black.
const MEAN = [[[76, 90, 39], [116, 93, 67], [203, 180, 143], [137, 130, 117], [155, 143, 132], [203, 203, 203], [180, 180, 180]], [[128, 128, 150], [128, 127, 122], [128, 128, 140], [128, 127, 236], [127, 128, 204], [128, 128, 230], [128, 127, 255]]];
export const report = { tries: [] }; // what the check found, for ?check

function paint(r, S, small, mips = true, plain = []) { // plain: layers that get one flat colour, because this device cannot draw them
  const n = REL.length, an = Math.min(small ? 4 : 8, r.capabilities?.getMaxAnisotropy?.() ?? 8), opt = { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: mips, minFilter: mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, anisotropy: an };
  const A = layers(S, S, n, opt), N = layers(S, S, n, opt), L = target(1024, 1024, { ...opt, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
  const sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); q.frustumCulled = false; sc.add(q);
  const P = GPU ? 1 : 4, c = S / P; if (!GPU) for (const t of [A, N]) { r.initRenderTarget(t); t.scissorTest = true; t.texture.generateMipmaps = false; }
  const draw = (fs, rt, layer) => { const m = shader({ vertexShader: FLAT, side: THREE.DoubleSide, fragmentShader: `varying vec2 vUv;${LIB}${fs}`, depthTest: false }); q.material = m;
    if (GPU || rt === L) { r.setRenderTarget(rt, layer); r.render(sc, cam); } else for (let k = 0; k < P * P; k++) { // in small pieces, each sent on its own, so that no single step is too long for a slow chip
      if (k === P * P - 1 && layer === n - 1) rt.texture.generateMipmaps = mips; rt.scissor.set(k % P * c, Math.floor(k / P) * c, c, c); r.setRenderTarget(rt, layer); r.render(sc, cam); r.getContext().flush(); }
    m.dispose(); };
  REL.forEach(([s, ro], i) => { const G = GEN.replaceAll('KIND', i), flat = (k) => `void main(){gl_FragColor=vec4(${MEAN[k][i].map((v) => (v / 255).toFixed(4))},${k ? ro.toFixed(2) : '.4'});}`;
    draw(plain.includes(i) ? flat(0) : `${G}void main(){const float e=${(.25 / S).toFixed(7)};vec4 t=(gen(vUv+vec2(e,e*.5))+gen(vUv+vec2(-e*.5,e))+gen(vUv-vec2(e,e*.5))+gen(vUv+vec2(e*.5,-e)))*.25;gl_FragColor=vec4(sqrt(clamp(t.rgb,0.,1.)),clamp(t.a,0.,1.));}`, A, i);
    draw(plain.includes(i) ? flat(1) : `${G}void main(){const float e=${(1 / S).toFixed(7)};float h=gen(vUv).a;vec2 d=vec2(h-gen(vUv+vec2(e,0.)).a,h-gen(vUv+vec2(0.,e)).a)*${(s / (1 / S)).toFixed(4)};d/=sqrt(1.+dot(d,d));gl_FragColor=vec4(d*.5+.5,smoothstep(-.05,.5,h),${ro.toFixed(2)}-h*.12);}`, N, i); });
  draw(LEAF, L, 0); r.setRenderTarget(null); q.geometry.dispose(); return { A, N, L, drop() { A.dispose(); N.dispose(); L.dispose(); } };
}
// Read the mean of each layer back from the graphics chip: near, from the full picture, and far, from its smallest copy.
function measure(r, { A, N }) {
  const n = REL.length, m = shader({ uniforms: { a: { value: A.texture }, b: { value: N.texture } }, vertexShader: FLAT, depthTest: false, fragmentShader: `precision highp sampler2DArray;uniform sampler2DArray a,b;void main(){vec2 g=floor(gl_FragCoord.xy);vec3 c=vec3(0.);
    if(g.y<2.){for(int i=0;i<256;i++){vec3 u=vec3(fract(float(i)*vec2(.7548777,.5698403)),g.x);c+=g.y<1.?textureLod(a,u,0.).rgb:textureLod(b,u,0.).rgb;}c/=256.;}else c=g.y<3.?textureLod(a,vec3(.5,.5,g.x),12.).rgb:textureLod(b,vec3(.5,.5,g.x),12.).rgb;gl_FragColor=vec4(c,1.);}` });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), sc = new THREE.Scene(), rt = target(n, 4, { depthBuffer: false }), o = new Uint8Array(n * 16); q.frustumCulled = false; sc.add(q); r.setRenderTarget(rt); r.render(sc, new THREE.OrthographicCamera()); r.readRenderTargetPixels(rt, 0, 0, n, 4, o); r.setRenderTarget(null); m.dispose(); q.geometry.dispose(); rt.dispose();
  const row = (y) => Array.from({ length: n }, (_, k) => [...o.slice((y * n + k) * 4, (y * n + k) * 4 + 3)]), wrong = (y) => row(y).flatMap((v, k) => (v.some((x, e) => Math.abs(x - MEAN[y % 2][k][e]) > 20) ? [k] : [])); return { near: [...new Set([...wrong(0), ...wrong(1)])], far: [...new Set([...wrong(2), ...wrong(3)])], mean: [0, 1, 2, 3].map(row) };
}
export function makeTextures(r, small) {
  let S = small ? 512 : 1024, t = paint(r, S, small); if (!GPU) { let mips = true, plain = []; for (let k = 0; k < 4; k++) { const d = measure(r, t); report.tries.push({ size: S, mips, plain, ...d }); if (!d.near.length && (!mips || !d.far.length)) break;
    if (!d.near.length || (mips && d.near.length === REL.length)) mips = false; else if (S > 256) S = 256; else plain = [...new Set([...plain, ...d.near])]; // only the far copies are wrong: do without them. The picture is wrong: draw it smaller, and then in one colour
    console.warn('drawing the surfaces again:', JSON.stringify(report.tries.at(-1))); t.drop(); t = paint(r, S, small, mips, plain); } }
  U.uTA.value = t.A.texture; U.uTN.value = t.N.texture; return t.L.texture;
}
export const TEXLIB = /* glsl */`
uniform sampler2DArray uTA,uTN;
vec4 tA(float k,vec2 u){vec4 t=texture(uTA,vec3(u,k));t.rgb*=t.rgb;return t;}
vec4 tN(float k,vec2 u){vec4 t=texture(uTN,vec3(u,k));t.xy=t.xy*2.-1.;return t;}
vec3 toW(vec3 n){return normalize((vec4(n,0.)*viewMatrix).xyz);}
vec3 toV(vec3 n){return (viewMatrix*vec4(n,0.)).xyz;}
vec3 triW(vec3 n){vec3 w=pow(abs(n),vec3(5.));return w/(w.x+w.y+w.z);}
vec4 triA(float k,vec3 p,vec3 n){vec3 w=triW(n);return tA(k,p.zy)*w.x+tA(k,p.xz)*w.y+tA(k,p.xy)*w.z;}
vec4 triN(float k,vec3 p,vec3 n){vec3 w=triW(n);vec4 a=tN(k,p.zy),b=tN(k,p.xz),c=tN(k,p.xy);return vec4(vec3(0.,a.y,a.x)*w.x+vec3(b.x,0.,b.y)*w.y+vec3(c.xy,0.)*w.z,a.z*w.x+b.z*w.y+c.z*w.z);}
vec3 bend(vec3 n,vec2 u,vec2 s){vec3 a=dFdx(-vViewPosition),b=dFdy(-vViewPosition),p=cross(b,n),q=cross(n,a);vec2 x=dFdx(u),y=dFdy(u);vec3 T=p*x.x+q*y.x,B=p*x.y+q*y.y;float m=max(dot(T,T),dot(B,B));return m>0.?normalize(n+(T*s.x+B*s.y)*inversesqrt(m)):n;}`;
