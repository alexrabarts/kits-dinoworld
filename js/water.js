// One light model for land and sea. Every lit material goes through uw(), which works out
// how much of the view ray is air and how much is water, so the shoreline needs no special case.
// The sea surface is y = 0.
import * as THREE from 'three';
import { FLAT, GPU, shader, target } from './gfx.js';
import { TEXLIB } from './textures.js';
import { MAPUV } from './map.js';

export const SURF = 0;
export const SUN = new THREE.Vector3(0.62, 0.78, 0.42).normalize();
const c = (r, g, b) => ({ value: new THREE.Color().setRGB(r, g, b) });
export const U = {
  uTime: { value: 0 }, uNight: { value: 0 }, uCaus: { value: null }, uSun: { value: SUN }, uDen: { value: 1 }, uH: { value: null }, uTA: { value: null }, uTN: { value: null }, uAO: { value: null },
  uDeep: c(0.002, 0.024, 0.075), uMid: c(0.004, 0.098, 0.2), uLight: c(0.075, 0.42, 0.54), uTint: c(1, 1, 1),
};
export const MOODS = {
  day:   { deep: [0.002, 0.024, 0.075], mid: [0.004, 0.098, 0.2], light: [0.075, 0.42, 0.54], tint: [1, 1, 1], den: 1, sun: 1 },
  rex:   { deep: [0.002, 0.024, 0.075], mid: [0.004, 0.098, 0.2], light: [0.075, 0.42, 0.54], tint: [1.05, 0.68, 0.5], den: 1, sun: 0.8 },
  meg:   { deep: [0.004, 0.01, 0.05], mid: [0.01, 0.055, 0.15], light: [0.07, 0.3, 0.52], tint: [0.7, 0.75, 0.95], den: 0.85, sun: 0.5 },
  sunset: { deep: [0.004, 0.012, 0.06], mid: [0.03, 0.05, 0.16], light: [0.25, 0.25, 0.42], tint: [1.02, 0.5, 0.52], den: 0.9, sun: 0.6 },
  cave:  { dim: 0, deep: [0.002, 0.02, 0.06], mid: [0.004, 0.07, 0.15], light: [0.06, 0.3, 0.4], tint: [0.42, 0.5, 0.62], den: 1, sun: 0.34 },
  sea:   { dim: 0, deep: [0.001, 0.008, 0.03], mid: [0.003, 0.03, 0.075], light: [0.02, 0.15, 0.2], tint: [0.5, 0.6, 0.7], den: 1.25, sun: 0.3 },
  fire:  { deep: [0.004, 0.02, 0.05], mid: [0.01, 0.08, 0.13], light: [0.1, 0.36, 0.4], tint: [1.12, 0.64, 0.5], den: 1, sun: 0.85 },
  city:  { deep: [0.004, 0.016, 0.07], mid: [0.008, 0.08, 0.2], light: [0.08, 0.42, 0.62], tint: [0.88, 0.92, 1.05], den: 0.6, sun: 0.9 },
  gloom: { dim: .3, deep: [0.002, 0.007, 0.034], mid: [0.004, 0.03, 0.085], light: [0.03, 0.17, 0.28], tint: [0.26, 0.34, 0.62], den: 1.15, sun: 0.1 },
  party: { deep: [0.0, 0.04, 0.1], mid: [0.01, 0.15, 0.25], light: [0.2, 0.6, 0.6], tint: [1.1, 1, 0.92], den: 0.8, sun: 1.1 },
};
// What the night and the low sun do to a mood
const DARK = { deep: [.5, .5, .6], mid: [.3, .34, .5], light: [.22, .34, .55], tint: [.2, .3, .56], sun: .36 }, LOW = { deep: [1, 1, 1], mid: [1, .8, .8], light: [1.1, .75, .7], tint: [1.08, .56, .44], sun: .75 };
export const light = { sun: 1 };
let mood = MOODS.day;
export const setMood = (n) => { mood = MOODS[n]; };
const tmp = new THREE.Color();
export function updateMood(dt, dark = 0, low = 0, gone = 0) { // dark: how much it is night. low: how low the sun is. gone: 1 when neither the sun nor the moon is up
  const k = 1 - Math.exp(-dt * 0.9), q = mood.dim ?? 1, mix = (m, i) => (1 + (DARK[m][i] - 1) * dark * q) * (1 + (LOW[m][i] - 1) * low * q); U.uNight.value += (dark - U.uNight.value) * (1 - Math.exp(-dt * 2));
  for (const [u, m] of [['uDeep', 'deep'], ['uMid', 'mid'], ['uLight', 'light'], ['uTint', 'tint']]) U[u].value.lerp(tmp.setRGB(...mood[m].map((v, i) => v * mix(m, i))), k);
  light.sun += (mood.sun * (1 + (DARK.sun - 1) * dark * q) * (1 + (LOW.sun - 1) * low * q) * (1 - gone * q * .75) - light.sun) * k; U.uDen.value += (mood.den - U.uDen.value) * k;
}
export const NOISE = /* glsl */`
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return vn(p)*.5+vn(p*2.03+7.1)*.25+vn(p*4.1+3.7)*.125+vn(p*8.2)*.0625;}
float cells(vec2 p){vec2 i=floor(p),f=fract(p);float m=9.,m2=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y);vec2 o=vec2(h21(i+g),h21(i+g+17.3));float d=length(g+o-f);if(d<m){m2=m;m=d;}else m2=min(m2,d);}return m2-m;}`;
export const WATER = /* glsl */`
uniform float uTime,uDen,uNight;uniform sampler2D uCaus;uniform vec3 uSun,uDeep,uMid,uLight,uTint;
vec3 skyCol(vec3 d){
  float h=max(d.y,0.);
  vec3 c=mix(vec3(.74,.62,.5),vec3(.3,.55,.78),smoothstep(0.,.17,h));
  c=mix(c,vec3(.075,.25,.6),smoothstep(.12,.85,h));
  float s=max(dot(d,uSun),0.);
  c+=vec3(1.,.72,.4)*(pow(s,6.)*.22+pow(s,40.)*.35);
  vec3 n=mix(vec3(.05,.105,.2),vec3(.007,.017,.055),smoothstep(0.,.55,h))+vec3(.3,.45,.8)*(pow(s,6.)*.08+pow(s,50.)*.2);
  return mix(c*uTint,n,uNight);
}
vec3 waterCol(vec3 d,float y){
  float h=d.y*.5+.5;
  vec3 c=mix(uDeep,uMid,smoothstep(.12,.56,h));
  c=mix(c,uLight,smoothstep(.55,1.05,h)*.8);
  float s=max(dot(d,uSun),0.);
  c+=uLight*(pow(s,5.)*.28+pow(s,30.)*.5);
  return c*mix(.55,1.15,clamp((y+36.)/36.,0.,1.));
}
vec3 inAir(vec3 col,float a,vec3 d){return mix(skyCol(normalize(vec3(d.x,max(d.y,.0)+.02,d.z)))*.92,col,exp(-a*.003));}
vec3 waterFog(vec3 col,vec3 wp){
  vec3 v=wp-cameraPosition;float D=max(length(v),.001);vec3 d=v/D;float cy=cameraPosition.y,f;
  if(cy<0.&&wp.y<=0.)f=1.;else if(cy>=0.&&wp.y>=0.)f=0.;else f=cy<0.?cy/(cy-wp.y):wp.y/(wp.y-cy);
  float dw=D*f,da=(D-dw)*(1.-.6*smoothstep(50.,95.,wp.y)); // haze is thin high up, so the volcano shows from far away
  if(cy>=0.){vec3 T=exp(-dw*vec3(.3,.085,.07));col=col*T+(mix(uMid,uLight,.42)*1.25)*(1.-T);return inAir(col,da,d);}
  col=mix(col,inAir(col,da,d),step(.001,da));
  vec3 T=exp(-dw*uDen*vec3(.024,.0135,.0112));return col*T+waterCol(d,cy)*(1.-T);
}
float caustic(vec3 wp,float lod){vec2 uv=(wp.xz-uSun.xz/uSun.y*wp.y)*.05;return textureLod(uCaus,uv,lod).r;}`;

export function uw(mat, o = {}) {
  if (GPU) return GPU.lit(mat, o);
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, o.uniforms || {});
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nuniform float uTime;varying vec3 vObj;${o.vpars || ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvObj=position;${o.vert || ''}`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vObj;${WATER}${NOISE}${TEXLIB}${o.fpars || ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 wPos=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;${o.color || ''}
        diffuseColor.rgb*=1.-.35*smoothstep(.45,.0,wPos.y)*smoothstep(-.6,.0,wPos.y);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${o.normal || ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${o.emis || ''}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        {float un=smoothstep(.05,-.4,wPos.y);float cl=.62+.5*smoothstep(.32,.6,fbm(wPos.xz*.014+uTime*.012));
        float k=mix(cl,.42+caustic(wPos,0.)*3.,un);reflectedLight.directDiffuse*=k;reflectedLight.directSpecular*=k;}`)
      .replace('#include <opaque_fragment>', `
        {float nd=clamp(dot(normal,normalize(vViewPosition)),0.,1.);float rf=pow(1.-nd,3.);
        float upk=.4+.6*clamp((vec4(normal,0.)*viewMatrix).y+.4,0.,1.);
        outgoingLight+=rf*upk*mix(vec3(.3,.26,.2)*uTint*diffuseColor.rgb*2.,uLight*.35,smoothstep(.0,-.8,wPos.y));${o.rim || ''}}
        #include <opaque_fragment>
        gl_FragColor.rgb=waterFog(max(gl_FragColor.rgb,0.),wPos); // smooth edges can read a vertex colour just outside its triangle, below zero`);
  };
  const key = JSON.stringify([o.vpars, o.vert, o.fpars, o.color, o.normal, o.emis, o.rim]);
  mat.customProgramCacheKey = () => key;
  return mat;
}
if (GPU) GPU.setup(U, WATER + NOISE + TEXLIB);
export class Caustics {
  constructor(size = 512) {
    this.rt = target(size, size, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false });
    this.rt.texture.anisotropy = 4; U.uCaus.value = this.rt.texture;
    this.mat = shader({ uniforms: { uTime: U.uTime }, depthTest: false,
      side: THREE.DoubleSide, vertexShader: FLAT,
      fragmentShader: `varying vec2 vUv;uniform float uTime;
      void main(){float t0=uTime*.55+23.;vec2 p=mod(vUv*6.2831853,6.2831853)-250.;vec2 i=p;float c=1.;
        for(int n=0;n<5;n++){float t=t0*(1.-3.5/float(n+1));
          i=p+vec2(cos(t-i.x)+sin(t+i.y),sin(t-i.y)+cos(t+i.x));
          c+=1./length(vec2(p.x/(sin(i.x+t)/.005),p.y/(cos(i.y+t)/.005)));}
        c/=5.;c=1.17-pow(c,1.4);gl_FragColor=vec4(vec3(clamp(pow(abs(c),8.),0.,1.)),1.);}` });
    this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera();
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat); q.frustumCulled = false; this.scene.add(q);
  }
  render(r) { r.setRenderTarget(this.rt); r.render(this.scene, this.cam); }
}
const VW = 'varying vec3 vW;void main(){vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}';
const WAVE = 'float wave(vec2 p){return fbm(p*.11+uTime*.13)*2.4+fbm(p*.3-uTime*.2)*.9+vn(p*1.1+uTime*.5)*.16;}';
export function makeSurface(scene) {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(700, 40, 24), shader({ side: THREE.BackSide, depthWrite: false, uniforms: U, vertexShader: VW,
    fragmentShader: `${WATER}${NOISE}varying vec3 vW;
    float star(vec2 p,float cut){vec2 i=floor(p),f=fract(p)-.5;float h=h21(i);vec2 o=(vec2(h21(i+3.1),h21(i+7.7))-.5)*.6;return step(cut,h)*smoothstep(.13,.02,length(f-o))*(.35+.65*fract(h*91.))*(.7+.3*sin(uTime*(1.+3.*fract(h*37.))+h*40.));}
    void main(){vec3 d=normalize(vW-cameraPosition);
      if(cameraPosition.y<0.){gl_FragColor=vec4(waterCol(d,cameraPosition.y),1.);return;}
      vec3 c=skyCol(d);float s=max(dot(d,uSun),0.);
      if(uNight>.01&&d.y>0.){vec2 p=d.xz/(d.y+.45);float mw=smoothstep(.5,.0,abs(p.x*.8+p.y*.6-.1+fbm(p*2.)*.3)),up=smoothstep(.02,.3,d.y)*uNight;c+=vec3(.75,.88,1.2)*up*(star(p*46.,.86)*1.6+star(p*88.+9.,.8-.3*mw)*.8)+vec3(.09,.1,.2)*up*mw*fbm(p*5.+3.);}
      if(d.y>.01){vec2 p=d.xz/(d.y+.12);float n=fbm(p*1.1+uTime*.008),m=fbm(p*2.7+n*1.5-uTime*.012);float k=smoothstep(.42,.72,n*.75+m*.4)*smoothstep(.01,.16,d.y);
        float lit=fbm(p*1.1+uTime*.008+uSun.xz*.22);vec3 cl=mix(vec3(1.05,.93,.82),vec3(.55,.52,.6),smoothstep(-.05,.16,n-lit+.06))*uTint;c=mix(c,cl+vec3(1.,.7,.4)*pow(s,14.)*.5,k*.85);}
      c+=vec3(1.,.86,.6)*(smoothstep(.9994,.9998,s)*24.+pow(s,500.)*3.)*(1.-uNight);
      if(uNight>.01){float disc=smoothstep(.99895,.9991,s);vec3 q=(d-uSun)*30.;c=mix(c,vec3(1.5,1.6,1.7)*(.62+.6*smoothstep(.3,.6,fbm(q.xy*2.2+q.z*2.+6.))),disc*uNight);}vec3 lo=mix(uMid,uLight,.42)*1.25;float gap=cameraPosition.y+d.y*650./max(max(abs(d.x),abs(d.z)),.001);lo=mix(lo,skyCol(normalize(vec3(d.x,.02,d.z)))*.92,.86*smoothstep(-cameraPosition.y*.15-.5,-cameraPosition.y*.03,gap));c=mix(c,lo,smoothstep(-.004,-.02,d.y));gl_FragColor=vec4(c,1.);}` })); // Below the horizon: the sea mesh ends 650 m away, so the gap between its edge and the horizon gets the haze colour of the far sea. Nearer down it is deep blue, because clear water at a beach shows it.
  sky.renderOrder = -10; sky.frustumCulled = false;
  const plane = () => new THREE.PlaneGeometry(1300, 1300).rotateX(-Math.PI / 2);
  // From below: a Snell window, with total reflection outside it.
  const below = new THREE.Mesh(plane(), shader({ side: THREE.DoubleSide, uniforms: U, vertexShader: VW, fragmentShader: `${WATER}${NOISE}varying vec3 vW;${WAVE}
    void main(){vec2 p=vW.xz;float e=.25,h=wave(p);vec3 n=normalize(vec3((wave(p+vec2(e,0))-h)/e*.8,-1.,(wave(p+vec2(0,e))-h)/e*.8));
      vec3 v=normalize(vW-cameraPosition);float nd=abs(dot(n,v)),win=smoothstep(.6,.78,nd);
      vec3 sky=mix(vec3(.35,.8,.95),vec3(.9,1.,1.),smoothstep(.3,1.,nd))*uLight*2.1;float sun=pow(max(dot(normalize(v+n*-.35),uSun),0.),90.);
      vec3 col=mix(waterCol(reflect(v,n),-10.)*1.15,sky,win)+vec3(1.,.96,.82)*sun*7.+uLight*pow(caustic(vec3(p.x,0.,p.y),1.),1.5)*.5;
      gl_FragColor=vec4(waterFog(col,vW-vec3(0.,.001,0.)),1.);}` }));
  // From above: sky reflection by Fresnel over the real sea bed, and foam where the bed is shallow.
  // The bed is drawn without refraction, so at a low angle its edge would be a hard line. There (gz) the surface takes the colour of the bed and hides it.
  const above = new THREE.Mesh(plane(), shader({ uniforms: U, transparent: true, depthWrite: true, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: VW,
    fragmentShader: `${WATER}${NOISE}${MAPUV}uniform sampler2D uH;uniform sampler2DArray uTN;varying vec3 vW;${WAVE}
    void main(){vec2 p=vW.xz;vec3 v=vW-cameraPosition;float D=length(v);v/=D;float e=.12+D*.004,h=wave(p),k=.42/(1.+D*.012);
      vec3 n=normalize(vec3(-(wave(p+vec2(e,0))-h)/e*k,1.,-(wave(p+vec2(0,e))-h)/e*k));
      vec2 rp=texture(uTN,vec3(p*.11+uTime*vec2(.012,.02),6.)).xy+texture(uTN,vec3(p.yx*.23-uTime*vec2(.022,.013),6.)).xy-1.;n=normalize(n+vec3(rp.x,0.,rp.y)*.42/(1.+D*.02));
      vec2 u=mapUv(p);float inb=step(0.,u.x)*step(u.x,1.)*step(0.,u.y)*step(u.y,1.);float dep=mix(40.,max(-texture2D(uH,u).r,0.),inb);
      float f=.02+.98*pow(max(1.-max(dot(n,-v),0.),0.),5.);vec3 r=reflect(v,n);r.y=abs(r.y);
      vec3 col=skyCol(r)*f;float s=max(dot(r,uSun),0.);col+=mix(vec3(1.,.82,.55),vec3(.22,.28,.36),uNight)*(pow(s,420.)*22.+pow(s,60.)*.35);
      f*=.8;float a=f;float deep=max(smoothstep(1.5,16.,dep)*.94,smoothstep(.6,3.,dep)*(1.-exp(-dep/max(-v.y,.02)*.16)));vec3 body=mix(uLight*.55+uMid,uDeep*2.5,smoothstep(8.,34.,dep))+uLight*.16*smoothstep(1.2,2.3,h);float gz=smoothstep(.4,.14,-v.y);body=mix(body,mix(vec3(.44,.5,.38)*uTint,uLight*.95+uMid*.6,smoothstep(.1,1.6,dep)),gz*smoothstep(5.,.6,dep));deep=max(deep,gz*smoothstep(.1,.7,dep));col+=body*deep*(1.-f);a=mix(f,1.,deep);
      float w1=sin(dep*5.2-uTime*1.5+vn(p*.25)*5.),nz=fbm(p*.9+vec2(uTime*.12,0.)),fo=smoothstep(1.5,.0,dep)*smoothstep(.15,.95,w1*.5+nz)+smoothstep(.3,.02,dep)*.8;float sh=smoothstep(.0,.16,dep+(fbm(p*1.7+vec2(0.,uTime*.1))-.62)*.16);fo=clamp(fo*(.45+nz),0.,1.)*sh;a*=mix(sh,1.,smoothstep(.1,.3,dep));col*=mix(sh,1.,smoothstep(.1,.3,dep));
      col=mix(col,vec3(.95,.95,.9)*uTint,fo);a=mix(a,1.,fo);if(uNight>.01){float gl=smoothstep(.55,.75,fbm(p*.13+uTime*.02))*smoothstep(.5,.8,vn(p*2.4+uTime*.4))*smoothstep(14.,1.,dep);col+=vec3(.03,.55,.95)*uNight*(fo*.5+gl*.35);} /* tiny living things light up where the water moves */
      vec3 fg=skyCol(normalize(vec3(v.x,.02,v.z)))*.92;float T=exp(-D*.003);gl_FragColor=vec4(mix(fg*a,col,T),a);}` }));
  above.renderOrder = 2; scene.add(sky, below, above);
  return { sky, update(p) { above.visible = p.y >= 0; below.visible = p.y < 0; for (const m of [above, below]) m.position.set(p.x, 0, p.z); } };
}
