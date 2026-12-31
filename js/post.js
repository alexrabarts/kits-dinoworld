// Frame pipeline: HDR scene -> light shafts + ambient occlusion -> bloom -> grade.
import * as THREE from 'three';
import { GPU, shader, target } from './gfx.js';
import { U, WATER } from './water.js';

// In WebGPU the first row of a drawn picture is its top row, so v counts down the screen.
const VS = `varying vec2 vUv;void main(){vUv=${GPU ? 'vec2(uv.x,1.-uv.y)' : 'uv'};gl_Position=vec4(position.xy,0.,1.);}`;
const rt = (o = {}) => target(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, ...o });

export class Post {
  constructor(renderer) {
    this.r = renderer; this.glow = this.rays = 1; this.part = 2; // the graphics level sets these: how much of the bloom and of the light shafts is there, and the size of the shafts
    this.scene = rt({ depthBuffer: true, samples: 4 });
    this.scene.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.shaft = rt();
    this.mips = Array.from({ length: 6 }, () => rt());
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false;
    this.qs = new THREE.Scene(); this.qs.add(this.quad); this.qc = new THREE.OrthographicCamera();
    const mk = (uniforms, fragmentShader, extra = {}) => shader({
      last: true, uniforms, vertexShader: VS, fragmentShader, depthTest: false, depthWrite: false, ...extra });

    this.mShaft = mk({ ...U, tD: { value: null }, uPI: { value: new THREE.Matrix4() }, uCW: { value: new THREE.Matrix4() }, uRes: { value: new THREE.Vector2() }, uUnder: { value: 0 }, uSunS: { value: new THREE.Vector3() } }, `
      ${WATER}
      varying vec2 vUv;uniform sampler2D tD;uniform mat4 uPI,uCW;uniform vec2 uRes;uniform float uUnder;uniform vec3 uSunS;
      vec3 vp(vec2 uv){vec4 p=uPI*vec4(${GPU ? 'uv.x*2.-1.,1.-uv.y*2.,texture2D(tD,uv).r' : 'vec3(uv,texture2D(tD,uv).r)*2.-1.'},1.);return p.xyz/p.w;}
      void main(){
        vec3 P=vp(vUv);float dist=length(P);
        vec3 ro=uCW[3].xyz,rd=normalize(mat3(uCW)*P);
        float n=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
        float L=min(dist,75.);if(rd.y>0.)L=min(L,max(-ro.y,0.)/max(rd.y,.0001));
        float s=0.,st=L/18.;
        if(uUnder>.5)for(int i=0;i<18;i++){float t=(float(i)+n)*st;vec3 p=ro+rd*t;
          float c=caustic(p,2.);
          s+=smoothstep(.24,.62,c)*exp(-t*.022)*exp(p.y*.03);}
        s*=st/75.;
        float ph=.35+1.5*pow(max(dot(rd,uSun),0.),3.);
        // Scalable ambient obscurance from depth alone. It never goes under .3: thin blades in front of each other would turn black.
        vec3 N=normalize(cross(dFdx(P),dFdy(P)));float ao=0.;
        float rad=clamp(1.7/-P.z,.004,.12);
        for(int i=0;i<9;i++){float a=(float(i)+n)*2.4,rr=sqrt((float(i)+.5)/9.)*rad;
          vec3 v=vp(vUv+vec2(cos(a)*uRes.y/uRes.x,sin(a))*rr)-P;float vv=dot(v,v);
          ao+=max(0.,dot(v,N)-.03-.002*dist)/(vv+.12)*step(vv,9.);}
        ao=.3+.7*exp(-ao*.286);ao=mix(ao,1.,smoothstep(20.,60.,dist));
        float ray=0.;if(uUnder<.5&&uSunS.z>0.){vec2 dl=(uSunS.xy-vUv);for(int i=0;i<16;i++){vec2 q=vUv+dl*(float(i)+n)/16.;ray+=step(.99999,texture2D(tD,clamp(q,.001,.999)).r);}ray=ray/16.*pow(max(dot(rd,uSun),0.),5.)*uSunS.z;}
        gl_FragColor=vec4(uLight*s*ph*8.*uUnder+vec3(1.,.72,.42)*uTint*ray*.42,ao);
      }`);
    this.mDown = mk({ t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } }, `
      varying vec2 vUv;uniform sampler2D t;uniform vec2 px;uniform float first;
      vec3 s(float x,float y){return min(texture2D(t,vUv+px*vec2(x,y)).rgb,vec3(24.));}
      void main(){vec3 c=s(0.,0.)*.25+(s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.))*.125+(s(-2.,0.)+s(2.,0.)+s(0.,2.)+s(0.,-2.))*.0625;
        if(first>.5){float b=max(c.r,max(c.g,c.b));c*=smoothstep(.75,1.7,b);}
        gl_FragColor=vec4(c,1.);}`);
    this.mUp = mk({ t: { value: null }, px: { value: new THREE.Vector2() } }, `
      varying vec2 vUv;uniform sampler2D t;uniform vec2 px;
      vec3 s(float x,float y){return texture2D(t,vUv+px*vec2(x,y)).rgb;}
      void main(){gl_FragColor=vec4((s(0.,0.)*4.+(s(1.,0.)+s(-1.,0.)+s(0.,1.)+s(0.,-1.))*2.+s(1.,1.)+s(-1.,1.)+s(1.,-1.)+s(-1.,-1.))/16.*.85,1.);}`,
      { blending: THREE.AdditiveBlending, transparent: true });
    this.mOut = mk({
      tS: { value: null }, tV: { value: null }, tB: { value: null }, uTime: U.uTime, vpx: { value: new THREE.Vector2() },
      uHurt: { value: 0 }, uDash: { value: 0 }, uFlash: { value: 0 }, uZap: { value: 0 }, uWob: { value: 1 }, uGlow: { value: 1 }, uRays: { value: 1 }, uExp: { value: 1.12 },
    }, `
      varying vec2 vUv;uniform sampler2D tS,tV,tB;uniform vec2 vpx;uniform float uTime,uHurt,uDash,uFlash,uZap,uWob,uGlow,uRays,uExp;
      vec3 aces(vec3 x){return clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.);}
      void main(){
        vec2 q=vUv-.5;float r2=dot(q,q);
        vec2 uv=vUv+vec2(sin(vUv.y*13.+uTime*1.3),cos(vUv.x*11.+uTime*1.1))*.0011*uWob*smoothstep(.02,.3,r2);
        float ab=(.0018+uDash*.007+uHurt*.012+uZap*.01)*r2*4.;
        vec3 c=vec3(0.);float w=0.,jt=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
        // Radial blur strengthens at the edge of the screen during a dash.
        for(int i=0;i<6;i++){float f=(float(i)+jt)/6.;vec2 o=-q*f*r2*uDash*.17;
          c.r+=texture2D(tS,uv+o-q*ab).r;c.g+=texture2D(tS,uv+o).g;c.b+=texture2D(tS,uv+o+q*ab).b;w+=1.;}
        c/=w;
        if(uRays>.001){vec4 v=vec4(0.);
          for(int x=0;x<4;x++)for(int y=0;y<4;y++)v+=texture2D(tV,uv+(vec2(x,y)-1.5)*vpx);
          v/=16.;
          c=mix(c,c*v.a+v.rgb,uRays);}
        c+=texture2D(tB,uv).rgb*.16*uGlow;
        c=max(c,0.)*uExp; // below zero the curve makes black and green dots
        c=aces(c);
        c=pow(c,vec3(1./2.2));
        float l=dot(c,vec3(.3,.59,.11));
        c=mix(vec3(l),c,1.14);
        c=mix(c,c*c*(3.-2.*c),.32);
        c*=1.-smoothstep(.16,.62,r2)*.55;
        c=mix(c,vec3(.95,.12,.16),uHurt*smoothstep(.05,.45,r2)*.75);
        c+=vec3(.5,.85,1.)*uZap*.25;c=mix(c,vec3(.62,1.,1.),min(uFlash,1.)*.85);
        c+=(fract(sin(dot(gl_FragCoord.xy+uTime,vec2(12.9898,78.233)))*43758.5453)-.5)*.014;
        gl_FragColor=vec4(c,1.);
      }`);
    this.fx = this.mOut.uniforms;
  }
  size(w, h) {
    this.scene.setSize(w, h);
    this.shaft.setSize(Math.max(2, Math.floor(w / this.part)), Math.max(2, Math.floor(h / this.part)));
    let a = w, b = h;
    for (const m of this.mips) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); m.setSize(a, b); }
  }
  samples(n) { if (this.scene.samples === n) return false; this.scene.samples = n; this.scene.setSize(4, 4); return true; } // call size() next
  pass(mat, target) {
    this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.qs, this.qc);
  }
  render(scene, cam) {
    const r = this.r, ac = r.autoClear;
    r.setRenderTarget(this.scene); r.autoClear = true; r.render(scene, cam); r.autoClear = false;
    let u = this.mShaft.uniforms;
    u.tD.value = this.scene.depthTexture; u.uPI.value.copy(cam.projectionMatrixInverse); u.uCW.value.copy(cam.matrixWorld);
    u.uRes.value.set(this.shaft.width, this.shaft.height);
    if (this.rays > 0) this.pass(this.mShaft, this.shaft);
    if (this.glow > 0) this.bloom();
    u = this.fx; u.tS.value = this.scene.texture; u.tV.value = this.shaft.texture; u.tB.value = this.mips[0].texture; u.uGlow.value = this.glow; u.uRays.value = this.rays;
    u.vpx.value.set(1 / this.shaft.width, 1 / this.shaft.height);
    this.pass(this.mOut, null);
    r.autoClear = ac;
  }
  bloom() {
    let src = this.scene, u;
    this.mips.forEach((m, i) => {
      u = this.mDown.uniforms; u.t.value = src.texture; u.px.value.set(1 / src.width, 1 / src.height); u.first.value = i ? 0 : 1;
      this.pass(this.mDown, m); src = m;
    });
    for (let i = this.mips.length - 1; i > 0; i--) {
      u = this.mUp.uniforms; u.t.value = this.mips[i].texture; u.px.value.set(1 / this.mips[i].width, 1 / this.mips[i].height);
      this.pass(this.mUp, this.mips[i - 1]);
    }
  }
}
