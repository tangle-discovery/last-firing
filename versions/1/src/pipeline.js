// The frame: HDR scene -> half-res ambient occlusion + sun shafts + lamp glow -> fog -> water/particles -> bloom -> grade -> FXAA.
import { THREE, Pass, NOISE } from './core.js';
const HF = THREE.HalfFloatType;
export const G = { // uniforms shared by everything that needs to know about air, sun and camera
  uTime: { value: 0 }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color(1, 1, 1) }, uFogCol: { value: new THREE.Color() }, uFogSun: { value: new THREE.Color() },
  uFog: { value: new THREE.Vector4(.01, .06, 0, .9) }, // density, height falloff, base height, ceiling on opacity
  uShaft: { value: 1 }, uInvVP: { value: new THREE.Matrix4() }, uVP: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Vector3() }, uView: { value: new THREE.Matrix4() }, uProj: { value: new THREE.Matrix4() },
  uNF: { value: new THREE.Vector2(.05, 900) }, uRes: { value: new THREE.Vector2() }, tDepth: { value: null }, tScene: { value: null }, tSky: { value: null },
  uLampP: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }, uLampC: { value: Array.from({ length: 8 }, () => new THREE.Vector3()) },
};
export const AIR = /* glsl */`
uniform vec3 uSunDir,uFogCol,uFogSun,uCam;uniform vec4 uFog;uniform vec2 uNF;
float lin(float d){float z=d*2.-1.;return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-z*(uNF.y-uNF.x));}
vec4 airAt(vec3 wp){vec3 d=wp-uCam;float t=length(d);vec3 r=d/max(t,1e-3);float k=uFog.y*r.y;k=abs(k)<1e-4?1e-4:k;
 float od=uFog.x*exp(-uFog.y*(uCam.y-uFog.z))*(1.-exp(-clamp(t*k,-40.,40.)))/k;float a=min(1.-exp(-max(od,0.)),uFog.w);
 float s=max(dot(r,uSunDir),0.);return vec4(mix(uFogCol,uFogSun,.75*pow(s,5.)+.12*s),a);}
`;
const IGN = 'float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}';
export class Pipeline {
  constructor(renderer, w, h) {
    this.r = renderer; this.scale = 1; this.fx = { exposure: { value: 1 }, hurt: { value: 0 }, chill: { value: 0 }, fade: { value: 0 }, sat: { value: 1.08 }, warm: { value: 0 }, ads: { value: 0 }, pulse: { value: 0 } };
    this.air = new Pass(NOISE + AIR + IGN + /* glsl */`
      precision highp sampler2DShadow; uniform sampler2D tDepth;uniform sampler2DShadow tShadow;uniform mat4 uInvVP,uVP,uShadowM;uniform vec2 uRes;uniform vec3 uSunCol;uniform float uShaft,uTime;uniform vec4 uLampP[8];uniform vec3 uLampC[8];
      vec3 wpos(vec2 uv,float d){vec4 p=uInvVP*vec4(uv*2.-1.,d*2.-1.,1.);return p.xyz/p.w;}
      void main(){ float d=texture2D(tDepth,vUv).r; vec3 p=wpos(vUv,d); float z=lin(d); vec2 px=1./uRes; float n=ign(gl_FragCoord.xy);
        float ao=1.;
        if(z<70.){ vec3 l=wpos(vUv-vec2(px.x,0.),texture2D(tDepth,vUv-vec2(px.x,0.)).r),r=wpos(vUv+vec2(px.x,0.),texture2D(tDepth,vUv+vec2(px.x,0.)).r),b=wpos(vUv-vec2(0.,px.y),texture2D(tDepth,vUv-vec2(0.,px.y)).r),t=wpos(vUv+vec2(0.,px.y),texture2D(tDepth,vUv+vec2(0.,px.y)).r);
          vec3 dx=dot(r-p,r-p)<dot(p-l,p-l)?r-p:p-l,dy=dot(t-p,t-p)<dot(p-b,p-b)?t-p:p-b; vec3 nn=normalize(cross(dx,dy)); float R=clamp(z*.12,.06,1.15); float rs=R/z*.62; float occ=0.;
          for(int i=0;i<10;i++){ float fi=(float(i)+n)/10.; float a=fi*15.7+n*6.283; vec2 o=vec2(cos(a),sin(a)*uRes.x/uRes.y)*fi*rs; vec2 u=vUv+o; float sd=texture2D(tDepth,u).r; vec3 v=wpos(u,sd)-p; float l2=dot(v,v); occ+=max(0.,dot(v,nn)-.012*z*.4)/(l2+.012*R)*smoothstep(R*R*3.,0.,l2)*R; }
          ao=clamp(1.-occ*.155,0.,1.); ao*=ao; ao=mix(ao,1.,smoothstep(45.,70.,z)); }
        vec3 ray=p-uCam; float T=length(ray); ray/=T; vec3 g=vec3(0.);
        if(uShaft>0.){ float far=min(T,62.),st=far/18.,acc=0.; for(int i=0;i<18;i++){ vec3 q=uCam+ray*(float(i)+n)*st; vec4 s=uShadowM*vec4(q,1.); s.xyz/=s.w; float lit=(all(greaterThan(s.xy,vec2(0.)))&&all(lessThan(s.xy,vec2(1.)))&&s.z<1.)?texture(tShadow,s.xyz):1.;
            acc+=lit*(.55+.9*n3(q*.22+vec3(uTime*.12,0.,uTime*.05)))*exp(-uFog.y*max(0.,q.y-uFog.z)); } float c=dot(ray,uSunDir); float ph=.10+.62*pow(max(c,0.),6.)+.25*max(c,0.); g+=uSunCol*acc*st*ph*uShaft*.0042; }
        for(int i=0;i<8;i++){ if(uLampP[i].w<=0.)continue; vec3 q=uCam-uLampP[i].xyz; float b=dot(ray,q),c=dot(q,q),s=1./sqrt(max(c-b*b,.02)); float l=s*(atan((T+b)*s)-atan(b*s)); g+=uLampC[i]*l*l/(l+2.2)*uLampP[i].w; }
        gl_FragColor=vec4(g,ao); }`, { ...G, tShadow: { value: null }, uShadowM: { value: new THREE.Matrix4() } });
    this.blur = new Pass(AIR + /* glsl */`uniform sampler2D tAir,tDepth;uniform vec2 uPx;
      void main(){ float z=lin(texture2D(tDepth,vUv).r); vec4 s=vec4(0.);float w=0.; for(int j=0;j<4;j++)for(int i=0;i<4;i++){ vec2 u=vUv+(vec2(i,j)-1.5)*uPx; float zz=lin(texture2D(tDepth,u).r); float k=exp(-abs(zz-z)/(z*.03+.02))+1e-4; s+=texture2D(tAir,u)*k; w+=k; } gl_FragColor=s/w; }`, { ...G, tAir: { value: null }, uPx: { value: new THREE.Vector2() } });
    this.lit = new Pass(AIR + /* glsl */`uniform sampler2D tScene,tDepth,tAir;uniform mat4 uInvVP;uniform vec2 uAirPx;
      void main(){ vec3 c=min(texture2D(tScene,vUv).rgb,vec3(60.)); float d=texture2D(tDepth,vUv).r; vec4 p=uInvVP*vec4(vUv*2.-1.,d*2.-1.,1.); vec3 wp=p.xyz/p.w; float z=lin(d);
        vec4 a=vec4(0.);float w=0.; for(int i=0;i<4;i++){ vec2 u=vUv+(vec2(i%2,i/2)-.5)*uAirPx; float k=1./(abs(lin(texture2D(tDepth,u).r)-z)+.02*z); a+=texture2D(tAir,u)*k; w+=k; } a/=w;
        float L=dot(c,vec3(.3,.6,.1)); c*=mix(a.a,1.,smoothstep(.9,3.5,L)); if(d<1.){ vec4 f=airAt(wp); c=mix(c,f.rgb,f.a); } gl_FragColor=vec4(c+a.rgb,1.); }`, { ...G, tAir: { value: null }, uAirPx: { value: new THREE.Vector2() } });
    this.down = new Pass(/* glsl */`uniform sampler2D t;uniform vec2 px;uniform float first; vec3 s(vec2 o){vec3 c=texture2D(t,vUv+o*px).rgb; if(first>.5){ c=min(c,vec3(24.)); float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.55,2.2,l)*.9+.05; c/=1.+l*.12; } return c;}
      void main(){ vec3 c=s(vec2(0.))*.125; c+=(s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.125; c+=(s(vec2(-2,0))+s(vec2(2,0))+s(vec2(0,-2))+s(vec2(0,2)))*.0625; c+=(s(vec2(-2,-2))+s(vec2(2,-2))+s(vec2(-2,2))+s(vec2(2,2)))*.03125; gl_FragColor=vec4(c,1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } });
    this.up = new Pass(/* glsl */`uniform sampler2D t;uniform vec2 px;uniform float k; void main(){ vec3 c=vec3(0.); for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){float w=(i==0?2.:1.)*(j==0?2.:1.);c+=texture2D(t,vUv+vec2(i,j)*px).rgb*w;} gl_FragColor=vec4(c/16.*k,1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
    this.final = new Pass(NOISE + /* glsl */`uniform sampler2D t,tBloom;uniform float exposure,hurt,chill,fade,sat,warm,uTime,ads,pulse;uniform vec2 uRes;
      vec3 aces(vec3 v){ v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v; vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.432951)+.238081; return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.); }
      void main(){ vec2 q=vUv-.5; float r2=dot(q,q); float ca=(.0016+hurt*.010+pulse*.012)*r2*4.; vec2 uv=vUv; uv+=q*pulse*-.02*(1.-r2);
        vec3 c=vec3(texture2D(t,uv-q*ca).r,texture2D(t,uv).g,texture2D(t,uv+q*ca).b); vec3 b=texture2D(tBloom,uv).rgb; c+=b*.16; c*=exposure;
        c*=1.-smoothstep(.12,.62,r2)*(.55+ads*.35); c=aces(c*1.25); float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,sat*(1.-hurt*.55));
        c=mix(c,c*vec3(1.08,.98,.88)+vec3(.012,.0,.0),warm); c+=(vec3(.0,.004,.014)*(1.-l)); 
        float edge=smoothstep(.10,.5,r2); float cr=smoothstep(.62,.7,h21(floor(vUv*uRes/3.))*.3+edge); c=mix(c,vec3(.45,.03,.015)*(.4+l),edge*hurt*.85); c=mix(c,vec3(.55,.75,.95)*(.3+l*.9),edge*chill*.7);
        c=pow(max(c,0.),vec3(1./2.2)); c=mix(c,c*c*(3.-2.*c),.38); c+=(h21(gl_FragCoord.xy+fract(uTime)*517.)-.5)*.028; c*=1.-fade; gl_FragColor=vec4(c,dot(c,vec3(.299,.587,.114))); }`, { ...this.fx, t: { value: null }, tBloom: { value: null }, uTime: G.uTime, uRes: G.uRes });
    this.fxaa = new Pass(/* glsl */`uniform sampler2D t;uniform vec2 px; void main(){ vec4 m=texture2D(t,vUv); float a=texture2D(t,vUv+vec2(-1,-1)*px).a,b=texture2D(t,vUv+vec2(1,-1)*px).a,c=texture2D(t,vUv+vec2(-1,1)*px).a,d=texture2D(t,vUv+vec2(1,1)*px).a; float lo=min(m.a,min(min(a,b),min(c,d))),hi=max(m.a,max(max(a,b),max(c,d))); if(hi-lo<max(.04,hi*.10)){gl_FragColor=vec4(m.rgb,1.);return;}
      vec2 dir=vec2(-((a+b)-(c+d)),((a+c)-(b+d))); float rd=max((a+b+c+d)*.03125,.0078); dir=clamp(dir/(min(abs(dir.x),abs(dir.y))+rd),-8.,8.)*px; vec3 A=.5*(texture2D(t,vUv+dir*(1./3.-.5)).rgb+texture2D(t,vUv+dir*(2./3.-.5)).rgb),B=A*.5+.25*(texture2D(t,vUv-dir*.5).rgb+texture2D(t,vUv+dir*.5).rgb); float l=dot(B,vec3(.299,.587,.114)); gl_FragColor=vec4(l<lo||l>hi?A:B,1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() } });
    this.resize(w, h);
  }
  resize(w, h) {
    this.w = w; this.h = h; const W = Math.max(320, Math.round(w * this.scale)), H = Math.max(180, Math.round(h * this.scale));
    for (const t of [this.main, this.airRT, this.airB, this.litRT, this.ldr, ...(this.mips ?? [])]) t?.dispose(); this.main?.depthTexture?.dispose();
    const rt = (a, b, o = {}) => new THREE.WebGLRenderTarget(a, b, { type: HF, depthBuffer: false, ...o });
    const depth = new THREE.DepthTexture(W, H, THREE.UnsignedIntType); depth.minFilter = depth.magFilter = THREE.NearestFilter;
    this.main = rt(W, H, { depthBuffer: true, depthTexture: depth, samples: this.msaa ?? 4 });
    const hw = W >> 1, hh = H >> 1; this.airRT = rt(hw, hh); this.airB = rt(hw, hh); this.litRT = rt(W, H); this.ldr = rt(W, H, { type: THREE.UnsignedByteType });
    this.mips = []; for (let i = 1; i <= 6; i++) this.mips.push(rt(Math.max(4, W >> i), Math.max(4, H >> i)));
    G.uRes.value.set(W, H); G.tDepth.value = depth; G.tScene.value = this.main.texture;
    this.blur.u.tAir.value = this.airRT.texture; this.blur.u.uPx.value.set(1 / hw, 1 / hh); this.lit.u.tAir.value = this.airB.texture; this.lit.u.uAirPx.value.set(1 / hw, 1 / hh);
    this.final.u.t.value = this.litRT.texture; this.final.u.tBloom.value = this.mips[0].texture; this.fxaa.u.t.value = this.ldr.texture; this.fxaa.u.px.value.set(1 / W, 1 / H);
  }
  render(scene, fxScene, camera, sun) {
    const r = this.r; camera.updateMatrixWorld(); G.uCam.value.setFromMatrixPosition(camera.matrixWorld); G.uView.value.copy(camera.matrixWorldInverse); G.uProj.value.copy(camera.projectionMatrix);
    G.uVP.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); G.uInvVP.value.copy(G.uVP.value).invert(); G.uNF.value.set(camera.near, camera.far);
    r.autoClear = true; r.setRenderTarget(this.main); r.render(scene, camera); r.autoClear = false;
    if (sun?.shadow.map) { this.air.u.tShadow.value = sun.shadow.map.depthTexture; this.air.u.uShadowM.value.copy(sun.shadow.matrix); }
    this.air.render(r, this.airRT); this.blur.render(r, this.airB); this.lit.render(r, this.litRT);
    r.setRenderTarget(this.litRT); r.render(fxScene, camera);
    let src = this.litRT; this.mips.forEach((m, i) => { this.down.u.t.value = src.texture; this.down.u.px.value.set(1 / src.width, 1 / src.height); this.down.u.first.value = i ? 0 : 1; this.down.render(r, m); src = m; });
    for (let i = this.mips.length - 1; i > 0; i--) { const s = this.mips[i]; this.up.u.t.value = s.texture; this.up.u.px.value.set(1 / s.width, 1 / s.height); this.up.u.k.value = .92; this.up.render(r, this.mips[i - 1]); }
    this.final.render(r, this.ldr); this.fxaa.render(r, null);
  }
}
