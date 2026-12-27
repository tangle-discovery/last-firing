// The sky over Saltmere: baked clouds, live stars, and the moon that broke and was mended with gold.
import { THREE, NOISE, v3 } from './core.js';
import { G } from './pipeline.js';
export const SKY = {
  uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() }, uCloudLit: { value: new THREE.Color() }, uCloudDark: { value: new THREE.Color() },
  uMoon: { value: new THREE.Vector4(0, .3, -1, .2) }, uMoonI: { value: 1 }, uStars: { value: 1 }, uCover: { value: .5 }, uSunDisk: { value: 1 },
};
const BASE = /* glsl */`uniform vec3 uTop,uMid,uHor,uGlow,uCloudLit,uCloudDark;uniform vec4 uMoon;uniform float uMoonI,uStars,uCover,uSunDisk;
vec3 grad(vec3 d){ float y=max(d.y,0.); vec3 c=mix(uHor,uMid,smoothstep(0.,.24,y)); c=mix(c,uTop,smoothstep(.12,.75,y)); float s=max(dot(d,uSunDir),0.); c+=uGlow*(pow(s,4.)*.35+pow(s,28.)*.9)*(1.-.5*y); return c; }`;
export const SKYFN = /* glsl */`uniform samplerCube tSky;` + BASE + /* glsl */`
vec3 skyLow(vec3 d){ d.y=max(d.y,.004); vec4 k=textureCube(tSky,d); vec3 c=grad(d); vec3 m=normalize(uMoon.xyz); c+=vec3(1.,.93,.82)*uMoonI*(smoothstep(cos(uMoon.w*1.02),cos(uMoon.w*.98),dot(d,m))*.75+pow(max(dot(d,m),0.),40.)*.12); return c*k.a+k.rgb; }`;
const VERT = 'out vec3 vD;void main(){vD=(modelMatrix*vec4(position,0.)).xyz;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(vD,1.);gl_Position=p.xyww;}';
export class Sky {
  constructor(renderer) {
    this.r = renderer; this.rt = new THREE.WebGLCubeRenderTarget(1024, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); G.tSky.value = this.rt.texture;
    const u = { ...SKY, uSunDir: G.uSunDir, uTime: G.uTime, tSky: G.tSky };
    const geo = new THREE.SphereGeometry(1, 48, 24);
    this.cloud = new THREE.Mesh(geo, new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: u, vertexShader: VERT, fragmentShader: 'precision highp float;in vec3 vD;uniform vec3 uSunDir;' + NOISE + BASE + /* glsl */`
      float dens(vec2 p,float k){ vec2 w=vec2(fbm3(vec3(p*.7,k)),fbm3(vec3(p*.7+9.,k+4.))); float d=fbm3(vec3(p*vec2(.55,1.25)+w*1.5,k)); return smoothstep(.62-uCover*.32,.92-uCover*.18,d); }
      void main(){ vec3 d=normalize(vD); vec3 col=vec3(0.); float tr=1.; if(d.y>-.02){ float y=max(d.y,0.)+.075; vec2 p=d.xz/y; vec2 s=normalize(uSunDir.xz+1e-4)*.22;
        for(int i=0;i<2;i++){ float k=float(i); vec2 q=p*(1.-.35*k)+k*13.; float a=dens(q,3.+k*7.); if(a>.003){ float sh=dens(q+s,3.+k*7.)*.6+dens(q+s*2.4,3.+k*7.)*.4; float lit=exp(-sh*2.4)*(1.-a*.35); float g=pow(max(dot(d,uSunDir),0.),6.); vec3 c=mix(uCloudDark,uCloudLit,lit*(.55+.45*g))+uGlow*g*lit*1.1*(1.-a*.6); c=mix(c,grad(d)*1.02,smoothstep(.14,.0,d.y)*.85); a*=smoothstep(0.,.05,d.y); a*=.94-.3*k; col+=tr*a*c; tr*=1.-a; } } }
        gl_FragColor=vec4(col,tr); }` }));
    this.dome = new THREE.Mesh(geo, new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: u, vertexShader: VERT, fragmentShader: 'precision highp float;in vec3 vD;uniform vec3 uSunDir;uniform float uTime;uniform samplerCube tSky;' + NOISE + BASE + /* glsl */`
      void main(){ vec3 d=normalize(vD); vec3 e=vec3(d.x,max(d.y,.002),d.z); vec4 k=textureCube(tSky,e); vec3 c=grad(e);
        vec3 sp=d*210.; vec3 id=floor(sp); float st=h31(id); if(st>.9965&&d.y>.02){ vec3 f=fract(sp)-.5; float b=smoothstep(.30,.0,length(f)); c+=vec3(.8,.9,1.2)*b*uStars*(st-.9965)*620.*(.65+.35*sin(uTime*2.+st*9000.))*smoothstep(.02,.3,d.y); }
        c+=uGlow*uSunDisk*smoothstep(.99968,.9998,dot(d,uSunDir))*22.;
        vec3 m=normalize(uMoon.xyz); float md=dot(d,m),R=uMoon.w; c+=vec3(1.,.90,.74)*uMoonI*(pow(max(md,0.),30.)*.10+pow(max(md,0.),240.)*.12);
        if(md>cos(R*1.7)){ vec3 mx=normalize(cross(vec3(0,1,0),m)),my=cross(m,mx); vec2 q=vec2(dot(d,mx),dot(d,my))/sin(R); float r=length(q); vec2 w=q+(vec2(n3(vec3(q*4.,1.)),n3(vec3(q*4.,7.)))-.5)*.16; vec3 v=pvor(w*2.1+20.,64.); vec3 v2=pvor(w*5.6+33.,128.);
          float gone=step(.74,v.y)*step(.42,q.x+q.y*.4); vec2 q2=(q-vec2(.20,.085))/1.; float r3=length(q2); vec2 w2=q2+(vec2(n3(vec3(q2*4.,1.)),n3(vec3(q2*4.,7.)))-.5)*.16; vec3 vb=pvor(w2*2.1+20.,64.); float drift=step(.74,vb.y)*step(.42,q2.x+q2.y*.4)*step(r3,1.)*smoothstep(.03,.05,vb.x);
          float aa=fwidth(r)*1.2; float disc=smoothstep(1.,1.-aa,r)*(1.-gone); float inside=max(disc,drift); vec2 qq=disc>.5?q:q2; float rr=length(qq); vec3 vv=disc>.5?v:vb;
          if(inside>.001){ float z=sqrt(max(0.,1.-rr*rr)); vec3 nn=vec3(qq,z); float li=.42+.62*clamp(dot(nn,normalize(vec3(-.55,.25,.75))),0.,1.); float sea=fbm3(vec3(qq*2.1,3.)); vec3 g=mix(vec3(.93,.90,.84),vec3(.14,.25,.62),smoothstep(.50,.68,sea)*.85); float rim=smoothstep(.02,.0,abs(rr-.90))+smoothstep(.012,.0,abs(rr-.84)); g=mix(g,vec3(.10,.18,.55),clamp(rim,0.,1.)*.8); float pet=abs(fract(atan(qq.y,qq.x)/6.2832*28.)-.5); g=mix(g,vec3(.12,.2,.58),step(rr,.835)*step(.775,rr)*smoothstep(.28,.2,pet)*.7);
            vec3 mc=g*li*1.15*uMoonI; float seam=smoothstep(.045,.012,vv.x)+.55*smoothstep(.02,.004,v2.x)*step(.62,v2.y); mc=mix(mc,vec3(2.6,1.35,.34)*uMoonI*(.75+.25*sin(uTime*.5+vv.y*20.)),clamp(seam,0.,1.)); c=mix(c,mc,inside); } }
        c=c*k.a+k.rgb; if(d.y<.0)c=mix(c,uHor*.6,smoothstep(0.,-.12,d.y)); gl_FragColor=vec4(c,1.); }` }));
    this.dome.frustumCulled = this.cloud.frustumCulled = false; this.dome.renderOrder = 100; // drawn after solids so hidden sky costs nothing
    this.scene = new THREE.Scene(); this.scene.add(this.cloud); this.cc = new THREE.CubeCamera(.1, 10, this.rt);
  }
  set(p) {
    const c = (u, h, k = 1) => u.value.set(h).multiplyScalar(k); c(SKY.uTop, ...p.top); c(SKY.uMid, ...p.mid); c(SKY.uHor, ...p.hor); c(SKY.uGlow, ...p.glow); c(SKY.uCloudLit, ...p.lit); c(SKY.uCloudDark, ...p.dark);
    SKY.uMoon.value.set(...p.moon); SKY.uMoonI.value = p.moonI; SKY.uStars.value = p.stars; SKY.uCover.value = p.cover; SKY.uSunDisk.value = p.disk ?? 1; G.uSunDir.value.copy(v3(...p.sun).normalize());
    c(G.uSunCol, ...p.sunCol); c(G.uFogCol, ...p.fogCol); c(G.uFogSun, ...p.fogSun); G.uFog.value.set(...p.fog); G.uShaft.value = p.shaft;
    this.cc.update(this.r, this.scene);
  }
}
