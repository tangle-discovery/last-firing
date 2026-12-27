// Surface materials for the world, the Ware and the tools, plus the water, glaze and particle shaders.
import { THREE, NOISE, v3, rand } from './core.js';
import { G, AIR } from './pipeline.js';
import { SKY, SKYFN } from './sky.js';
export const M = {}; let T;
const col = h => new THREE.Color(h);
function rough(m, lo = .04) { // roughness travels in the albedo's alpha
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', `float roughnessFactor=clamp(roughness*diffuseColor.a,${lo.toFixed(2)},1.);`); }; m.customProgramCacheKey = () => 'rough' + lo; return m;
}
// Walls carry tile to waist height and weathered indigo limewash above it, so white porcelain has something dark to stand against.
// The wall's own floor height rides in vertex colour red, over 16 m.
function limewash(T) {
  const m = new THREE.MeshStandardMaterial({ map: T.tile.map, normalMap: T.tile.normal, vertexColors: true });
  m.onBeforeCompile = s => { s.uniforms.tP = { value: T.plaster.map }; s.uniforms.tPN = { value: T.plaster.normal }; s.vertexShader = s.vertexShader.replace('void main() {', 'varying float vHy;void main(){').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvHy=(modelMatrix*vec4(transformed,1.)).y-vColor.r*16.;');
    s.fragmentShader = 'varying float vHy;uniform sampler2D tP,tPN;\n' + s.fragmentShader.replace('#include <color_fragment>', '').replace('#include <map_fragment>', `vec4 ti=texture2D(map,vMapUv),pl=texture2D(tP,vMapUv*.55); float up=smoothstep(1.50,1.515,vHy); float worn=smoothstep(.30,.62,pl.r); vec3 wash=mix(vec3(.055,.10,.30),vec3(.13,.23,.50),smoothstep(.35,.9,pl.g))*(.65+pl.g*.55); vec3 pc=mix(pl.rgb*.62,wash,worn); pc=mix(pc,pl.rgb*.8,smoothstep(3.6,6.5,vHy+pl.g*3.)*.35);
      float band=step(abs(vHy-1.56),.06); pc=mix(pc,vec3(.82,.78,.70),band); diffuseColor*=vec4(mix(ti.rgb,pc,up),mix(ti.a,pl.a,up));`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(diffuseColor.a,.04,1.);').replace('#include <normal_fragment_maps>', 'vec3 mapN=mix(texture2D(normalMap,vNormalMapUv).xyz,texture2D(tPN,vNormalMapUv*.55).xyz,up)*2.-1.; mapN.xy*=normalScale; normal=normalize(tbn*mapN);'); };
  m.customProgramCacheKey = () => 'limewash'; return m;
}
// Open clay: textures laid from three sides, iron-stained beds in the cut faces, and a dark wet hem at the waterline.
function openClay(T) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1 }); m.onBeforeCompile = s => { s.uniforms.tC = { value: T.clay.map }; s.uniforms.tN = { value: T.clay.normal };
    s.vertexShader = 'varying vec3 vWp,vNw;\n' + s.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWp=(modelMatrix*vec4(transformed,1.)).xyz;vNw=normalize(mat3(modelMatrix)*objectNormal);');
    s.fragmentShader = 'varying vec3 vWp,vNw;uniform sampler2D tC,tN;' + NOISE + s.fragmentShader.replace('#include <map_fragment>', `vec3 nw=normalize(vNw),bw=pow(abs(nw),vec3(5.)); bw/=bw.x+bw.y+bw.z; vec4 cy=texture2D(tC,vWp.xz*.17),cx=texture2D(tC,vWp.zy*vec2(.17,.13)),cz=texture2D(tC,vWp.xy*vec2(.17,.13)); vec4 cl=cx*bw.x+cy*bw.y+cz*bw.z; float far=texture2D(tC,vWp.xz*.031).g; float steep=smoothstep(.86,.60,nw.y);
        float bed=n3(vec3(vWp.x*.05,vWp.y*1.15+n3(vWp*.12)*2.6,vWp.z*.05)); vec3 st=mix(vec3(1.),vec3(1.,.80,.68),smoothstep(.50,.66,bed)); st=mix(st,vec3(.98,.62,.46),smoothstep(.72,.80,bed)); st=mix(st,vec3(.82,.88,.94),smoothstep(.30,.18,bed)); float rill=n3(vec3((vWp.x+vWp.z)*1.7,vWp.y*.22,3.)); vec3 kc=cl.rgb*mix(vec3(1.),st*(.80+.32*rill),steep)*(.80+.30*far);
        float wt=smoothstep(.62,.10,vWp.y+(cl.g-.7)*.8); kc*=mix(vec3(1.),vec3(.62,.66,.64),wt); diffuseColor.rgb*=kc;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(cl.a,.22,wt);')
      .replace('#include <normal_fragment_maps>', `vec3 ty=texture2D(tN,vWp.xz*.17).xyz*2.-1.,tx=texture2D(tN,vWp.zy*vec2(.17,.13)).xyz*2.-1.,tz=texture2D(tN,vWp.xy*vec2(.17,.13)).xyz*2.-1.; vec3 dn=vec3(ty.x,0.,ty.y)*bw.y+vec3(0.,tx.y,tx.x)*bw.x+vec3(tz.x,tz.y,0.)*bw.z; normal=normalize((viewMatrix*vec4(normalize(nw+dn*.85*(1.-wt*.7)),0.)).xyz);`); };
  m.customProgramCacheKey = () => 'clay'; return m;
}
export function initMaterials(tex) {
  T = tex; const std = (t, o = {}) => rough(new THREE.MeshStandardMaterial({ map: T[t].map, normalMap: T[t].normal, vertexColors: true, ...o }), t === 'roof' ? .72 : .04);
  Object.assign(M, {
    tile: std('tile'), floor: std('floor'), brick: std('brick'), plaster: std('plaster'), roof: std('roof', { side: THREE.DoubleSide }), wood: std('wood'), iron: std('metal', { color: 0x30343c, metalness: .85, roughness: .95 }),
    brass: std('metal', { color: 0xc98f3c, metalness: 1, roughness: .62 }), gold: std('metal', { color: 0xffb648, metalness: 1, roughness: .45 }), porcelain: std('porcelain', { roughness: .55 }), dress: std('dress', { roughness: .55 }),
    clay: openClay(T), ivory: std('metal', { color: 0xfff4e2, metalness: 0, roughness: .95 }), wall: limewash(T), mural0: std('mural0'), mural1: std('mural1'), mural2: std('mural2'),
    bone: std('metal', { map: null, normalMap: null, color: 0xece4d6, roughness: .22 }),
    glow: new THREE.MeshBasicMaterial({ color: col('#ff7a24').multiplyScalar(5.5) }), glowSoft: new THREE.MeshBasicMaterial({ color: col('#ffb46a').multiplyScalar(2.6) }), glowBlue: new THREE.MeshBasicMaterial({ color: col('#7fb4ff').multiplyScalar(2) }),
    black: new THREE.MeshBasicMaterial({ color: 0x020203 }), decal: null,
  });
  M.bone.onBeforeCompile = () => {}; M.bone.customProgramCacheKey = () => 'bone';
  // Furnace mouths, molten glaze: a slow crust drifting over white heat.
  M.molten = new THREE.ShaderMaterial({ uniforms: { uTime: G.uTime, uHot: { value: 1 } }, vertexShader: 'out vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: 'precision highp float;in vec3 vW;uniform float uTime,uHot;' + NOISE + `void main(){ vec2 p=(vW.xz+vW.y*.7)*.8; float t=uTime*.05; vec2 w=vec2(n3(vec3(p*1.3,t*2.)),n3(vec3(p*1.3+7.,t*2.)))-.5; float a=n3(vec3(p*1.5+w*2.4+vec2(t,0.),t)); float b=n3(vec3(p*4.+w*3.,t*3.)); vec3 v=pvor(p*1.1+w*2.2+(b-.5)*.35+vec2(t*.6,0.),4096.); float vein=smoothstep(.13,.0,v.x)*(.35+a); float heat=clamp(a*.55+vein*.8+b*.22-.18,0.,1.); vec3 c=mix(vec3(.05,.006,.002),vec3(2.4,.34,.03),smoothstep(.18,.62,heat)); c=mix(c,vec3(6.5,2.6,.55),smoothstep(.6,1.,heat)); gl_FragColor=vec4(c*uHot,1.); }` });
  M.flame = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: G.uTime, uHot: { value: 1 } }, vertexShader: 'out vec2 vUv;out vec3 vW;void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: 'precision highp float;in vec2 vUv;in vec3 vW;uniform float uTime,uHot;' + NOISE + `void main(){ vec2 p=vUv; float n=fbm3(vec3(p.x*4.+vW.x,p.y*2.6-uTime*1.9,vW.z+uTime*.5)); float s=1.-abs(p.x-.5)*2.; float f=smoothstep(.0,.5,s*(1.15-p.y)+n*.85-.55)*(1.-smoothstep(.55,1.,p.y)); vec3 c=mix(vec3(1.6,.16,.01),vec3(5.,2.1,.5),f*f)*f*1.4*uHot; gl_FragColor=vec4(c,f); }` });
  return M;
}
// ---- the Ware: glazed skin that crazes, chips away cell by cell and glows with what is burning inside ------------
export function wareMaterial(kind = 'dress', o = {}) {
  const u = { uDmg: { value: 0 }, uHeat: { value: 0 }, uMend: { value: 0 }, uFlash: { value: 0 }, uCold: { value: 0 }, uTime: G.uTime, tCrack: { value: T.crackle.map }, uCS: { value: o.crack ?? 1 }, uSeed: { value: Math.random() }, uRim: { value: o.rim ?? 1 }, uIn: { value: o.inner ?? 1 } };
  const m = new THREE.MeshStandardMaterial({ map: T[kind]?.map ?? null, normalMap: T[kind]?.normal ?? null, side: THREE.DoubleSide, roughness: o.rough ?? .5, color: o.color ?? 0xffffff, metalness: 0, envMapIntensity: 1.6 });
  if (kind === 'face') m.roughness = .16; m.userData.u = u; const hasA = kind !== 'face';
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec2 vCk;void main(){vCk=uv;');
    s.fragmentShader = 'uniform float uDmg,uHeat,uMend,uFlash,uCold,uTime,uCS,uSeed,uRim,uIn;uniform sampler2D tCrack;varying vec2 vCk;\n' + s.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec4 ck=texture2D(tCrack,vCk*uCS+uSeed); float cell=fract(ck.y*7.3+uSeed); float gone=uDmg*.62; if(cell<gone-.12)discard;
        float prox=smoothstep(.30,0.,cell-gone+.12)*step(.02,uDmg); float cw=.012+uDmg*.06; float crack=smoothstep(cw,cw*.25,ck.x)*smoothstep(0.,.12,uDmg+uHeat*.4)+smoothstep(.02,.004,ck.z)*smoothstep(.15,.5,uDmg)*.6; crack=clamp(crack,0.,1.);
        diffuseColor.rgb*=1.-crack*.75; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.62,.16),uMend*smoothstep(.10,.05,ck.x)); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.75,.9,1.15)+.12,uCold);`)
      .replace('#include <roughnessmap_fragment>', hasA ? 'float roughnessFactor=clamp(roughness*diffuseColor.a+crack*.4,.06,1.);' : 'float roughnessFactor=roughness;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=uMend*smoothstep(.10,.05,ck.x);')
      .replace('#include <emissivemap_fragment>', `float pul=.75+.25*sin(uTime*7.+ck.y*20.); totalEmissiveRadiance+=vec3(5.,1.25,.18)*(crack*(uDmg*1.1+uHeat)+prox*uDmg*.35*smoothstep(.16,.0,ck.x))*pul*(1.-uCold); totalEmissiveRadiance+=vec3(1.9,.30,.03)*uHeat*uHeat*(.5+.5*ck.y)*pul;
        if(!gl_FrontFacing)totalEmissiveRadiance+=vec3(2.6,.55,.07)*uIn*smoothstep(.02,.2,uDmg)*pul; totalEmissiveRadiance+=vec3(1.4,1.1,.8)*uFlash; { float rim=pow(1.-abs(dot(normalize(vViewPosition),normal)),3.); totalEmissiveRadiance+=diffuseColor.rgb*rim*vec3(.55,.62,.85)*uRim; }`); };
  m.customProgramCacheKey = () => 'ware' + hasA; return m;
}
// ---- water and glazed floors ------------------------------------------------------------------------------------
export function liquid(gloss, o = {}) {
  const u = { ...G, ...SKY, tRip: { value: T.ripple.normal }, uTint: { value: col(o.tint ?? '#0b2b33') }, uAmt: { value: o.amount ?? 1 }, uRip: { value: o.ripple ?? 1 }, uInside: { value: o.inside ?? 0 }, uAmb: { value: col(o.ambient ?? '#000') } };
  return new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, defines: gloss ? { GLOSS: 1 } : {},
    vertexShader: 'out vec3 vW;out float vZ;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vec4 v=viewMatrix*w;vZ=-v.z;gl_Position=projectionMatrix*v;}',
    fragmentShader: 'precision highp float;in vec3 vW;in float vZ;uniform sampler2D tDepth,tScene,tRip;uniform mat4 uView,uProj,uInvVP;uniform vec2 uRes;uniform float uTime,uAmt,uRip,uInside;uniform vec3 uTint,uAmb,uSunCol;' + NOISE + AIR + SKYFN + /* glsl */`
      void main(){ vec2 sc=gl_FragCoord.xy/uRes; float sz=lin(texture2D(tDepth,sc).r);
        #ifdef GLOSS
        if(sz<vZ-.03-vZ*.004)discard;
        #else
        if(sz<vZ)discard;
        #endif
        vec3 V=normalize(uCam-vW); vec2 p=vW.xz; float t=uTime; float dist=length(uCam-vW);
        #ifdef GLOSS
        float pud=n3(vec3(p*.33,2.))*.65+n3(vec3(p*1.2,5.))*.35; float wet=smoothstep(.46,.60,pud); vec3 rn=texture2D(tRip,p*.45).xyz*2.-1.; vec3 N=normalize(vec3(rn.xy*mix(.10,.012,wet)*uRip,1.)).xzy;
        #else
        vec3 a=texture2D(tRip,p*.043+t*vec2(.006,.004)).xyz*2.-1.,b=texture2D(tRip,p*.11+t*vec2(-.010,.007)).xyz*2.-1.,c=texture2D(tRip,p*.37+t*vec2(.02,-.016)).xyz*2.-1.; float fall=1./(1.+dist*.035); vec3 N=normalize(vec3((a.xy*.10+b.xy*.10+c.xy*.09*fall)*uRip*(.35+fall*.65),1.)).xzy;
        #endif
        vec3 R=reflect(-V,N); R.y=abs(R.y)+.002; R=normalize(R); float cs=clamp(dot(N,V),0.,1.); float F=.02+.98*pow(1.-cs,5.);
        vec3 env=mix(skyLow(R),uAmb,uInside); vec4 f0=airAt(vW+R*180.); env=mix(env,mix(f0.rgb,env,.5),uInside>.5?0.:f0.a*.6);
        // march the reflection through the depth buffer
        vec3 vp=(uView*vec4(vW,1.)).xyz,vr=mat3(uView)*R; float st=.14+vZ*.035,tt=st*(.4+.6*h21(gl_FragCoord.xy+fract(t)*61.)); vec3 hit=vec3(0.); float ok=0.; 
        for(int i=0;i<26;i++){ vec3 q=vp+vr*tt; if(q.z>-.06)break; vec4 c=uProj*vec4(q,1.); vec2 u=c.xy/c.w*.5+.5; if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)break; float dz=lin(texture2D(tDepth,u).r); float df=-q.z-dz; if(df>0.&&df<st*2.2+.25){ float lo=tt-st,hi=tt; for(int k=0;k<4;k++){ float m=(lo+hi)*.5; vec3 qq=vp+vr*m; vec4 cc=uProj*vec4(qq,1.); u=cc.xy/cc.w*.5+.5; if(-qq.z>lin(texture2D(tDepth,u).r))hi=m; else lo=m; } vec2 ed=smoothstep(vec2(0.),vec2(.10),u)*smoothstep(vec2(1.),vec2(.90),u); hit=min(texture2D(tScene,u).rgb,vec3(14.)); vec4 fg=airAt(vW+R*hi); hit=mix(hit,fg.rgb,fg.a); ok=ed.x*ed.y; break; } tt+=st; st*=1.17; }
        vec3 refl=mix(env,hit,ok);
        #ifdef GLOSS
        float k=clamp((F*1.25+.05)*mix(.22,1.,wet)*uAmt,0.,.95); vec4 f=airAt(vW); gl_FragColor=vec4(refl*k*(1.-f.a),k*.8*(1.-f.a));
        #else
        float th=sz-vZ; vec2 u2=sc+N.xz*.045*min(th,2.)/(1.+vZ*.12); float z2=lin(texture2D(tDepth,u2).r); if(z2<vZ){u2=sc;z2=sz;} float dep=(z2-vZ)*(.25+cs); vec3 under=texture2D(tScene,u2).rgb; vec3 ab=exp(-dep*vec3(.95,.42,.36)); vec3 body=under*ab+uTint*(1.-ab.g);
        vec3 H=normalize(V+uSunDir); vec3 spec=uSunCol*pow(max(dot(N,H),0.),420.)*4.; float foam=smoothstep(.34,.0,th)*(.35+.65*n3(vec3(p*5.,t*.8))); vec3 wc=mix(body,refl,F)+spec; wc=mix(wc,vec3(.62,.60,.58)*(.25+uFogCol),foam*.45); vec4 f=airAt(vW); wc=mix(wc,f.rgb,f.a); gl_FragColor=vec4(wc,1.);
        #endif
      }` });
}
// ---- one draw call of premultiplied billboards: alpha 0 adds light, alpha 1 covers --------------------------------
export class Particles {
  constructor(max = 1800) {
    this.max = max; this.list = []; const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.c = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    for (const [n, x] of [['aP', this.a], ['aC', this.b], ['aV', this.c]]) { x.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, x); }
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...G, tAtlas: T.sprites ? { value: T.sprites.map } : null }, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `attribute vec4 aP,aC,aV;out vec2 vUv2;out vec4 vC;out float vZ;out vec3 vW; void main(){ vec4 v=viewMatrix*vec4(aP.xyz,1.); float cell=floor(aV.w); float ang=fract(aV.w)*6.2832; vec2 q=position.xy; vC=aC; vW=aP.xyz;
        float len=length(aV.xyz); if(len>.0001){ vec3 a=aP.xyz-aV.xyz*.5,b=aP.xyz+aV.xyz*.5; vec4 va=viewMatrix*vec4(a,1.),vb=viewMatrix*vec4(b,1.); vec2 d=vb.xy/max(-vb.z,.05)-va.xy/max(-va.z,.05); d=length(d)>1e-5?normalize(d):vec2(0.,1.); vec4 m=mix(va,vb,q.x*.5+.5); m.xy+=vec2(-d.y,d.x)*q.y*aP.w+d*q.x*aP.w; v=m; }
        else { float c=cos(ang),s=sin(ang); v.xy+=mat2(c,s,-s,c)*q*aP.w; }
        vZ=-v.z; vUv2=(vec2(mod(cell,4.),1.-floor(cell/4.))+q*.496+.5)/vec2(4.,2.); gl_Position=projectionMatrix*v; }`,
      fragmentShader: 'precision highp float;in vec2 vUv2;in vec4 vC;in float vZ;in vec3 vW;uniform sampler2D tAtlas,tDepth;uniform vec2 uRes;' + AIR + `void main(){ float a=texture2D(tAtlas,vUv2).a; float z=lin(texture2D(tDepth,gl_FragCoord.xy/uRes).r); float s=clamp((z-vZ)*(vC.a>.02?1.8:9.)+(vC.a>.02?0.:.6),0.,1.)*smoothstep(.05,vC.a>.02?2.4:.35,vZ); if(a*s<.002)discard; vec4 f=airAt(vW); vec3 c=vC.rgb*(1.-f.a)+f.rgb*f.a*vC.a; gl_FragColor=vec4(c,vC.a)*a*s; }` }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 10; this.g = g;
  }
  // o: p, v, life, size, size1, col, a (cover), cell, grav, drag, spin, stretch, fade
  add(o) { if (this.list.length >= this.max) this.list.splice(0, 40); this.list.push({ t: 0, life: 1, size: .1, a: 0, cell: 0, grav: 0, drag: 0, rot: Math.random(), spin: 0, stretch: 0, vx: o.v?.x ?? 0, vy: o.v?.y ?? 0, vz: o.v?.z ?? 0, x: o.p.x, y: o.p.y, z: o.p.z, ...o }); }
  update(dt, ground) {
    let n = 0; const A = this.a.array, B = this.b.array, C = this.c.array, L = this.list; let w = 0;
    for (let i = 0; i < L.length; i++) { const p = L[i]; p.t += dt; if (p.t >= p.life) continue; L[w++] = p;
      const k = Math.exp(-p.drag * dt); p.vx *= k; p.vy = p.vy * k - p.grav * dt; p.vz *= k; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.sway) { p.x += Math.sin(p.t * 2 + p.rot * 40) * p.sway * dt; p.z += Math.cos(p.t * 1.7 + p.rot * 31) * p.sway * dt; }
      if (p.floor !== undefined && p.y < p.floor) { p.y = p.floor; p.vy *= -.35; p.vx *= .6; p.vz *= .6; }
      const t = p.t / p.life, j = n * 4, s = p.size1 !== undefined ? p.size + (p.size1 - p.size) * (1 - (1 - t) * (1 - t)) : p.size, f = (p.fadeIn ? Math.min(1, p.t / p.fadeIn) : 1) * (p.hold && t < p.hold ? 1 : 1 - Math.pow(p.hold ? (t - p.hold) / (1 - p.hold) : t, p.pow ?? 1.4));
      A[j] = p.x; A[j + 1] = p.y; A[j + 2] = p.z; A[j + 3] = s; B[j] = p.col[0] * f; B[j + 1] = p.col[1] * f; B[j + 2] = p.col[2] * f; B[j + 3] = p.a * f;
      if (p.line) { C[j] = p.line.x; C[j + 1] = p.line.y; C[j + 2] = p.line.z; } else if (p.stretch) { C[j] = p.vx * p.stretch; C[j + 1] = p.vy * p.stretch; C[j + 2] = p.vz * p.stretch; } else C[j] = C[j + 1] = C[j + 2] = 0;
      C[j + 3] = p.cell + ((((p.rot + p.spin * p.t) % 1) + 1) % 1) * .999; n++; }
    L.length = w; this.g.instanceCount = n; for (const x of [this.a, this.b, this.c]) { x.clearUpdateRanges(); x.addUpdateRange(0, n * 4); x.needsUpdate = true; }
  }
}
