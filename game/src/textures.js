// Every surface is baked on the GPU from code: albedo + roughness in alpha, and a normal map from the same height.
import { THREE, NOISE, Pass, rng, TAU } from './core.js';

const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const INK = a => `rgba(255,255,255,${a})`;

// ---- brush drawing: white ink on black is "how much cobalt" -------------------------------------------------
function petal(g, x, y, a, len, wid, ink) {
  g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = INK(ink); g.beginPath(); g.moveTo(0, 0);
  g.bezierCurveTo(len * .3, -wid, len * .8, -wid, len, 0); g.bezierCurveTo(len * .8, wid, len * .3, wid, 0, 0); g.fill();
  g.strokeStyle = INK(Math.min(1, ink + .35)); g.lineWidth = Math.max(1, wid * .12); g.stroke();
  g.beginPath(); g.moveTo(len * .1, 0); g.lineTo(len * .8, 0); g.stroke(); g.restore();
}
function rosette(g, x, y, r, n, ink = .55) {
  for (let i = 0; i < n; i++) petal(g, x, y, i / n * TAU, r, r * 1.9 / n, ink);
  for (let i = 0; i < n; i++) petal(g, x, y, (i + .5) / n * TAU, r * .62, r * 1.2 / n, ink + .25);
  g.fillStyle = INK(1); g.beginPath(); g.arc(x, y, r * .16, 0, TAU); g.fill();
}
function vine(g, x, y, a, len, R, depth = 0) {
  const steps = 26, turn = (R() - .5) * .22 + (R() < .5 ? .09 : -.09); g.lineCap = 'round';
  for (let i = 0; i < steps; i++) {
    const nx = x + Math.cos(a) * len / steps, ny = y + Math.sin(a) * len / steps;
    g.strokeStyle = INK(.85); g.lineWidth = Math.max(1, len * .026 * (1 - i / steps * .8)); g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke();
    x = nx; y = ny; a += turn * (1 + i / steps);
    if (i % 5 === 3) petal(g, x, y, a + (i % 2 ? 1 : -1) * 1.0, len * .16, len * .045, .4 + R() * .3);
    if (depth < 1 && i === 9) vine(g, x, y, a + (turn > 0 ? -1.2 : 1.2), len * .6, R, depth + 1);
  }
  if (depth === 0) rosette(g, x, y, len * .13, 6, .6);
}
function paintTiles() {
  const S = 1024, n = 4, t = S / n, [c, g] = canvas(S, S), R = rng(41);
  g.fillStyle = '#000'; g.fillRect(0, 0, S, S);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    g.save(); g.beginPath(); g.rect(i * t, j * t, t, t); g.clip(); g.translate(i * t + t / 2, j * t + t / 2);
    const kind = (i + j) % 2;
    if (kind === 0) {
      for (let k = 0; k < 4; k++) { g.save(); g.rotate(k * TAU / 4); const Q = rng(7 + (i * 3 + j) % 3); vine(g, t * .1, t * .1, .35, t * .42, Q); g.restore(); }
      rosette(g, 0, 0, t * .17, 8, .7);
    } else {
      rosette(g, 0, 0, t * .36, 12, .35); g.strokeStyle = INK(.8); g.lineWidth = 3; g.beginPath(); g.arc(0, 0, t * .4, 0, TAU); g.stroke();
      g.lineWidth = 7; g.strokeStyle = INK(.6); g.beginPath(); g.arc(0, 0, t * .435, 0, TAU); g.stroke();
    }
    for (let k = 0; k < 4; k++) { g.save(); g.rotate(k * TAU / 4); g.fillStyle = INK(.75); g.beginPath(); g.moveTo(-t / 2, -t / 2); g.arc(-t / 2, -t / 2, t * .15, 0, TAU / 4); g.fill();
      g.strokeStyle = INK(.9); g.lineWidth = 3; g.beginPath(); g.arc(-t / 2, -t / 2, t * .2, 0, TAU / 4); g.stroke(); g.restore(); }
    g.restore();
  }
  return c;
}
// Bands that wrap a turned form: v runs up the pot, u wraps around.
function paintBands(seed, W = 1024, H = 1024) {
  const [c, g] = canvas(W, H), R = rng(seed); g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  const line = (y, w, a) => { g.fillStyle = INK(a); g.fillRect(0, y, W, w); };
  const bands = [[0, .1, 'key'], [.1, .42, 'vine'], [.42, .52, 'scale'], [.52, .86, 'flower'], [.86, 1, 'drops']];
  for (const [a, b, kind] of bands) {
    const y = a * H, h = (b - a) * H; line(y, 9, .95); line(y + 15, 3, .7);
    if (kind === 'key') { g.fillStyle = INK(.75); g.fillRect(0, y + 22, W, h - 30); for (let x = 0; x < 16; x++) { g.fillStyle = '#000'; g.fillRect(x * 64 + 10, y + 34, 44, 10); g.fillRect(x * 64 + 10, y + 34, 9, 40); g.fillRect(x * 64 + 30, y + 58, 24, 9); } }
    if (kind === 'vine') for (let x = 0; x < 4; x++) for (const o of [-W, 0, W]) { const Q = rng(seed * 7 + x % 2); g.save(); g.translate(x * W / 4 + 30 + o, y + h * .55); if (x % 2) g.scale(1, -1); vine(g, 0, 0, -.3, W * .27, Q); g.restore(); }
    if (kind === 'scale') for (let k = 0; k < 3; k++) for (let x = 0; x <= 32; x++) { g.strokeStyle = INK(.8); g.lineWidth = 4; g.beginPath(); g.arc((x + k % 2 / 2) * 32, y + 26 + k * 24, 16, 0, Math.PI); g.stroke(); }
    if (kind === 'flower') for (let x = 0; x < 5; x++) { const cx = (x + .5) * W / 5; rosette(g, cx, y + h * .5, h * .38, 10, .4); for (const s of [-1, 1]) petal(g, cx + W / 10, y + h * .5, s * TAU / 4, h * .4, 20, .6); }
    if (kind === 'drops') for (let x = 0; x < 24; x++) petal(g, (x + .5) * W / 24, y + 24, TAU / 4, h * .75, 14, .75);
  }
  return c;
}
// The painted face of the Ware. x across the face, y down.
function paintFace() {
  const S = 1024, [c, g] = canvas(S, S); g.fillStyle = '#f4efe6'; g.fillRect(0, 0, S, S);
  const blush = (x, y, r, col) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, col); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, S, S); };
  for (const s of [-1, 1]) {
    const X = x => 512 + s * x; blush(X(210), 600, 130, 'rgba(214,78,64,.42)'); blush(X(165), 440, 120, 'rgba(24,46,140,.30)');
    g.strokeStyle = '#13235f'; g.lineCap = 'round';
    g.lineWidth = 15; g.beginPath(); g.moveTo(X(70), 468); g.quadraticCurveTo(X(165), 520, X(262), 452); g.stroke();
    g.lineWidth = 6; for (let i = 0; i < 9; i++) { const t = i / 8, x = 80 + t * 176, y = 474 + Math.sin(t * Math.PI) * 26 - t * 8; g.beginPath(); g.moveTo(X(x), y); g.quadraticCurveTo(X(x + 6 + t * 12), y + 18, X(x + 12 + t * 34), y + 34 - t * 6); g.stroke(); }
    g.lineWidth = 9; g.beginPath(); g.moveTo(X(62), 338); g.quadraticCurveTo(X(160), 276, X(272), 340); g.stroke();
    g.lineWidth = 5; g.strokeStyle = '#2a49b4'; g.beginPath(); g.moveTo(X(150), 560); g.bezierCurveTo(X(140), 680, X(210), 700, X(190), 800); g.stroke();
    for (let i = 0; i < 4; i++) petal(g, X(158 + i * 8), 590 + i * 52, s > 0 ? .9 : 2.2, 44, 12, 0);
    g.fillStyle = '#20398f'; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(X(158 + i * 9), 600 + i * 52, 11 - i * 1.6, 0, TAU); g.fill(); }
  }
  g.fillStyle = '#a3171d'; g.beginPath(); g.moveTo(448, 742); g.quadraticCurveTo(486, 712, 512, 728); g.quadraticCurveTo(538, 712, 576, 742); g.quadraticCurveTo(512, 800, 448, 742); g.fill();
  g.strokeStyle = '#4e0a0f'; g.lineWidth = 5; g.beginPath(); g.moveTo(444, 742); g.quadraticCurveTo(512, 758, 580, 742); g.stroke();
  g.save(); g.translate(512, 210); g.fillStyle = '#c8922f'; for (let i = 0; i < 8; i++) { g.rotate(TAU / 8); g.beginPath(); g.ellipse(0, -46, 11, 32, 0, 0, TAU); g.fill(); } g.fillStyle = '#20398f'; g.beginPath(); g.arc(0, 0, 18, 0, TAU); g.fill(); g.restore();
  return c;
}
// Story murals: the makers, the night the moon broke, and what the Ware went on to feed the kilns.
function paintMural(kind) {
  const W = 1024, H = 640, [c, g] = canvas(W, H), R = rng(90 + kind); g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  const kiln = (x, y, s, a) => { g.fillStyle = INK(a); g.beginPath(); g.moveTo(x - s * .5, y); g.bezierCurveTo(x - s * .62, y - s * .7, x - s * .12, y - s * .8, x - s * .13, y - s * 1.35); g.lineTo(x + s * .13, y - s * 1.35); g.bezierCurveTo(x + s * .12, y - s * .8, x + s * .62, y - s * .7, x + s * .5, y); g.fill(); };
  const man = (x, y, s, a, bell) => { g.fillStyle = INK(a); g.beginPath(); g.arc(x, y - s, s * .15, 0, TAU); g.fill(); g.beginPath(); g.moveTo(x - s * .1, y - s * .85); g.lineTo(x + s * .1, y - s * .85); g.lineTo(x + s * (bell ? .42 : .16), y); g.lineTo(x - s * (bell ? .42 : .16), y); g.fill(); g.strokeStyle = INK(a); g.lineWidth = s * .07; g.beginPath(); g.moveTo(x, y - s * .75); g.lineTo(x + s * .42, y - s * .62); g.stroke(); };
  for (let k = 0; k < 3; k++) { g.fillStyle = INK(.12 + k * .1); g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 16) g.lineTo(x, 330 + k * 60 + Math.sin(x * .008 * (k + 1) + k * 2) * 38 + Math.sin(x * .031 + k) * 12); g.lineTo(W, H); g.fill(); }
  const mx = 740, my = 150, mr = 96; g.fillStyle = INK(.22); g.beginPath(); g.arc(mx, my, mr + 34, 0, TAU); g.fill(); g.fillStyle = '#000'; g.beginPath(); g.arc(mx, my, mr, 0, TAU); g.fill(); g.strokeStyle = INK(.9); g.lineWidth = 5; g.stroke();
  if (kind > 0) for (let k = 0; k < 7; k++) { let x = mx, y = my, a = k / 7 * TAU + R(); g.lineWidth = 6; g.beginPath(); g.moveTo(x, y); while (Math.hypot(x - mx, y - my) < mr) { a += (R() - .5) * 1.4; x += Math.cos(a) * 18; y += Math.sin(a) * 18; g.lineTo(x, y); } g.stroke(); }
  for (let i = 0; i < 7; i++) kiln(80 + i * 140 + R() * 40, 430 + R() * 40, 90 + R() * 60, .4 + R() * .3);
  if (kind === 0) for (let i = 0; i < 6; i++) man(130 + i * 150, 590, 90 + R() * 20, .95, i % 2);
  if (kind === 1) for (let i = 0; i < 9; i++) man(80 + i * 108, 600, 80 + R() * 40, .95, true);
  if (kind === 2) { kiln(780, 610, 330, .9); g.fillStyle = '#000'; g.beginPath(); g.arc(780, 540, 58, Math.PI, 0); g.lineTo(838, 610); g.lineTo(722, 610); g.fill(); for (let i = 0; i < 4; i++) man(150 + i * 95, 600, 130, .95, true); g.save(); g.translate(590, 500); g.rotate(1.5); man(0, 60, 110, .8, false); g.restore(); }
  for (let i = 0; i < 14; i++) { const x = R() * W, y = 40 + R() * 220, s = 8 + R() * 10; g.strokeStyle = INK(.8); g.lineWidth = 3; g.beginPath(); g.moveTo(x - s, y - s * .5); g.quadraticCurveTo(x - s * .3, y - s * .6, x, y); g.quadraticCurveTo(x + s * .3, y - s * .6, x + s, y - s * .5); g.stroke(); }
  g.strokeStyle = INK(.95); g.lineWidth = 16; g.strokeRect(12, 12, W - 24, H - 24); g.lineWidth = 4; g.strokeRect(32, 32, W - 64, H - 64);
  return c;
}

const COBALT = `
vec3 cobalt(vec3 base,float d,float n){ d=clamp(d*(.72+n*.6),0.,1.); vec3 wash=vec3(.17,.31,.80),deep=vec3(.018,.045,.24); vec3 ink=mix(wash,deep,smoothstep(.25,1.,d)); return mix(base,ink,smoothstep(.02,.5,d)); }
`;
const SURF = {
  tile: `vec4 surf(vec2 uv,out float h){ vec2 g=uv*4.,c=floor(g),f=fract(g); float id=h21(mod(c,4.)); vec2 e=min(f,1.-f); float ed=min(e.x,e.y);
    float grout=smoothstep(.008,.022,ed); float w=pfbm(uv*8.,8.); float chip=smoothstep(.62,.66,pfbm(uv*16.+3.,16.)+.22*(1.-smoothstep(0.,.09,ed)));
    float ink=texture(tPaint,uv+(w-.5)*.004).r; vec3 glaze=mix(vec3(.93,.93,.90),vec3(.78,.85,.90),id*.8+w*.25); vec3 col=cobalt(glaze,ink,w*1.4);
    vec3 v=pvor(uv*26.,26.); float craze=smoothstep(.035,.0,v.x)*step(.45,id); col=mix(col,col*vec3(.62,.52,.40),craze*.4);
    col=mix(col,vec3(.50,.36,.25)*(.7+w*.6),chip); col=mix(vec3(.20,.17,.14),col,grout); float dirt=smoothstep(.45,.8,pfbm(uv*5.+9.,5.)); col*=mix(vec3(1.),vec3(.78,.74,.68),dirt*.5);
    h=grout*(.55+smoothstep(0.,.10,ed)*.12+(id-.5)*.10+pn(uv*12.,12.)*.05)-chip*.22-craze*.01; return vec4(col,mix(.85,mix(.10+dirt*.22+craze*.1,.9,chip),grout)); }`,
  floor: `vec4 surf(vec2 uv,out float h){ vec2 g=uv*3.; float row=floor(g.y); g.x+=.5*mod(row,2.); vec2 c=mod(vec2(floor(g.x),row),3.),f=fract(g); float id=h21(c+2.); vec2 e=min(f,1.-f); float w=pfbm(uv*9.,9.),w2=pfbm(uv*28.+5.,28.);
    float ed=min(e.x,e.y)+(w2-.5)*.02; float gr=smoothstep(.012,.035,ed); vec3 col=mix(vec3(.40,.36,.33),vec3(.52,.47,.41),id)*(.62+w*.7); col=mix(col,vec3(.27,.31,.36),step(.72,id)*.75);
    vec2 q=abs(f-.5); float inlay=step(.86,h21(c+9.))*smoothstep(.03,.02,abs(q.x+q.y-.27)); col=mix(col,vec3(.05,.10,.36),inlay*.85);
    vec3 v=pvor(uv*7.,7.); float crack=smoothstep(.022,.0,v.x+(w2-.5)*.05)*step(.55,h21(c+4.)); col*=1.-crack*.6; col=mix(vec3(.09,.085,.075),col,gr); col*=.85+.3*w2;
    h=gr*(.5+id*.16+w*.14+w2*.07)-crack*.18; return vec4(col,mix(.95,.42+w*.42,gr)); }`,
  clay: `vec4 surf(vec2 uv,out float h){ float w=pfbm(uv*5.,5.),w2=pfbm(uv*24.+5.,24.),w3=pfbm(uv*60.,60.); vec2 q=uv*9.+(vec2(pfbm(uv*9.,9.),pfbm(uv*9.+4.,9.))-.5)*.9; vec3 v=pvor(q,9.); float dry=smoothstep(.45,.62,w); float crack=smoothstep(.06,.0,v.x)*dry; float grit=smoothstep(.66,.74,w2);
    vec3 col=mix(vec3(.74,.70,.66),vec3(.93,.90,.86),w*.7+w2*.4); col=mix(col,vec3(.80,.68,.58),smoothstep(.55,.8,pfbm(uv*3.+8.,3.))*.5); col*=1.-crack*.55; col=mix(col,vec3(.60,.55,.50),grit*.35); h=w*.5+w2*.22+w3*.10+dry*.12*smoothstep(0.,.3,v.x)-crack*.30+grit*.12; return vec4(col,.80+w2*.18); }`,
  brick: `vec4 surf(vec2 uv,out float h){ vec2 g=uv*vec2(5.,14.); float row=floor(g.y); g.x+=.5*mod(row,2.); vec2 c=mod(vec2(floor(g.x),row),vec2(5.,14.)),f=fract(g); float id=h21(c+1.),w=pfbm(uv*10.,10.),w2=pfbm(uv*40.,40.);
    vec2 e=min(f,1.-f)*vec2(1.,.38); float gr=smoothstep(.012,.04,min(e.x,e.y)+(w2-.5)*.03); vec3 col=mix(vec3(.30,.115,.065),vec3(.47,.22,.12),id); col=mix(col,vec3(.12,.075,.07),step(.78,h21(c+5.))*.8); col*=.55+w*.95;
    float glaze=smoothstep(.56,.70,pfbm(uv*3.+11.,3.)); col=mix(col,vec3(.055,.05,.06),glaze*.75); col=mix(vec3(.25,.215,.18)*(.6+w*.6),col,gr); h=gr*(.5+id*.22+w2*.16)+w*.1; return vec4(col,mix(.92,mix(.78,.25,glaze),gr)); }`,
  plaster: `vec4 surf(vec2 uv,out float h){ float w=pfbm(uv*6.,6.),w2=pfbm(uv*30.,30.),w3=pfbm(uv*3.+4.,3.); vec3 col=mix(vec3(.70,.63,.53),vec3(.82,.77,.68),w); col*=.8+w2*.35; float peel=smoothstep(.56,.585,w3*.7+w*.36);
    vec2 g=uv*vec2(8.,22.); g.x+=.5*mod(floor(g.y),2.); vec2 f=fract(g),e=min(f,1.-f); float b=smoothstep(.02,.10,min(e.x,e.y*.5)); vec3 br=mix(vec3(.2,.15,.12),vec3(.42,.21,.13)*(.6+h21(mod(floor(g),vec2(8.,22.)))*.7),b);
    col=mix(col,br,peel); col*=mix(1.,.55,smoothstep(.5,.72,pfbm(vec2(uv.x*14.,uv.y*2.),14.))*.7); h=(1.-peel)*.5+w2*.10+peel*b*.18; return vec4(col,.78+w2*.18); }`,
  roof: `vec4 surf(vec2 uv,out float h){ vec2 g=uv*vec2(8.,6.); float row=floor(g.y); vec2 f=fract(g); vec2 c=vec2(floor(g.x),row); float id=h21(mod(c,vec2(8.,6.))),w=pfbm(uv*10.,10.); float rib=sqrt(max(0.,1.-pow((f.x-.5)*2.1,2.))); float lip=smoothstep(0.,.14,f.y);
    vec3 col=mix(vec3(.035,.075,.32),vec3(.07,.20,.50),id)*(.6+w*.8); col=mix(col,vec3(.36,.30,.25),step(.93,id)*.8); col*=.3+.7*lip; col=mix(col,vec3(.22,.24,.16),smoothstep(.58,.7,w)*.6); h=rib*.8*(1.-f.y*.35)+w*.04; return vec4(col,.14+w*.25+smoothstep(.58,.7,w)*.5); }`,
  wood: `vec4 surf(vec2 uv,out float h){ float p=floor(uv.x*6.),fx=fract(uv.x*6.); float id=h21(vec2(p,3.)); float w=pfbm(vec2(uv.x*48.,uv.y*3.+id*7.),48.); float g=pfbm(vec2(uv.x*90.,uv.y*4.),90.); float gap=smoothstep(.0,.05,min(fx,1.-fx));
    vec3 col=mix(vec3(.10,.055,.035),vec3(.27,.155,.09),w*.8+id*.3); col*=.6+g*.8; col*=.25+.75*gap; h=gap*.6+g*.2+w*.15; return vec4(col,.55+g*.35); }`,
  metal: `vec4 surf(vec2 uv,out float h){ float w=pfbm(uv*6.,6.),w2=pfbm(uv*50.,50.),s=pfbm(vec2(uv.x*4.,uv.y*120.),120.); float worn=smoothstep(.45,.68,w); vec3 col=vec3(1.)*(.55+s*.35+w2*.3); col=mix(col,vec3(.42,.26,.16),worn*.55); h=w2*.12+s*.05-worn*.05; return vec4(col,.45+worn*.5+s*.25); }`,
  porcelain: `vec4 surf(vec2 uv,out float h){ float w=pfbm(uv*8.,8.),w2=pfbm(uv*3.+5.,3.); float ink=texture(tPaint,vec2(uv.x,uv.y)+(w-.5)*.003).r; vec3 col=cobalt(mix(vec3(.90,.885,.85),vec3(.80,.85,.87),w2),ink,w*1.4);
    vec3 v=pvor(uv*22.,22.); float craze=smoothstep(.03,.0,v.x)*smoothstep(.42,.6,w2); col=mix(col,col*vec3(.66,.55,.42),craze*.5); h=w*.05-ink*.015; return vec4(col,.45+w2*.35); }`,
  crackle: `vec4 surf(vec2 uv,out float h){ vec2 q=uv*7.+(vec2(pfbm(uv*7.,7.),pfbm(uv*7.+31.,7.))-.5)*.5; vec3 v=pvor(q,7.); vec3 v2=pvor(uv*19.,19.); h=0.; return vec4(v.x,v.y,v2.x,v2.y); }`,
  ripple: `vec4 surf(vec2 uv,out float h){ float a=pfbm(uv*6.,6.),b=pfbm(uv*11.+3.,11.); h=abs(a-.5)*.9+b*.5; return vec4(a,b,0.,1.); }`,
};
export function bakeTextures(renderer) {
  const T = {}, aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const tex = c => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; t.generateMipmaps = true; return t; };
  const bake = (name, key, size, strength, paint, srgb = true) => {
    const common = NOISE + COBALT + 'uniform sampler2D tPaint;layout(location=0) out highp vec4 o;\n' + SURF[key];
    const make = (body, isColor) => {
      const rt = new THREE.WebGLRenderTarget(size, size, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter,
        wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: aniso, colorSpace: isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace });
      const pass = new Pass(common + body, { tPaint: { value: paint ?? null } }, { glslVersion: THREE.GLSL3 }); pass.render(renderer, rt); pass.mat.dispose(); return rt.texture; };
    const map = make('void main(){float h;o=clamp(surf(vUv,h),0.,1.);}', srgb);
    const normal = strength ? make(`void main(){float a,b,c;float e=1./${size}.;surf(vUv,a);surf(vUv+vec2(e,0.),b);surf(vUv+vec2(0.,e),c);vec3 n=normalize(vec3((a-b)*${strength.toFixed(1)},(a-c)*${strength.toFixed(1)},1.));o=vec4(n*.5+.5,1.);}`, false) : null;
    T[name] = { map, normal };
  };
  const pTiles = tex(paintTiles()), pA = tex(paintBands(3)), pB = tex(paintBands(11));
  bake('tile', 'tile', 1024, 14, pTiles); bake('floor', 'floor', 1024, 16); bake('brick', 'brick', 1024, 18); bake('plaster', 'plaster', 1024, 12);
  bake('clay', 'clay', 1024, 15); bake('roof', 'roof', 512, 26); bake('wood', 'wood', 512, 10); bake('metal', 'metal', 512, 5); bake('porcelain', 'porcelain', 1024, 6, pA); bake('dress', 'porcelain', 1024, 6, pB);
  bake('ripple', 'ripple', 512, 22, null, false); bake('crackle', 'crackle', 1024, 0, null, false);
  for (let k = 0; k < 3; k++) bake('mural' + k, 'tile', 1024, 10, tex(paintMural(k)));
  const face = tex(paintFace()); face.colorSpace = THREE.SRGBColorSpace; T.face = { map: face };
  T.sprites = { map: paintSprites() };
  renderer.setRenderTarget(null);
  return T;
}
// 4x2 atlas: soft puff, spark, star flash, ring, leaf, shard, glow, smoke swirl
function paintSprites() {
  const s = 256, [c, g] = canvas(s * 4, s * 2), R = rng(5);
  const cell = (i, f) => { g.save(); g.beginPath(); g.rect(i % 4 * s, Math.floor(i / 4) * s, s, s); g.clip(); g.translate(i % 4 * s + s / 2, Math.floor(i / 4) * s + s / 2); f(); g.restore(); };
  const rad = (r, stops, x = 0, y = 0) => { const q = g.createRadialGradient(x, y, 0, x, y, r); for (const [p, a] of stops) q.addColorStop(p, INK(a)); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
  cell(0, () => { for (let i = 0; i < 46; i++) { const a = R() * TAU, d = Math.sqrt(R()) * 62; rad(26 + R() * 34, [[0, .16], [1, 0]], Math.cos(a) * d, Math.sin(a) * d); } });
  cell(1, () => { g.scale(1, .16); rad(120, [[0, 1], [.25, .9], [1, 0]]); });
  cell(2, () => { rad(60, [[0, 1], [.4, .7], [1, 0]]); for (let i = 0; i < 9; i++) { g.save(); g.rotate(i / 9 * TAU + R() * .4); const l = 70 + R() * 52; const q = g.createLinearGradient(0, 0, l, 0); q.addColorStop(0, INK(1)); q.addColorStop(1, INK(0)); g.fillStyle = q; g.beginPath(); g.moveTo(0, -13); g.lineTo(l, 0); g.lineTo(0, 13); g.fill(); g.restore(); } });
  cell(3, () => rad(124, [[0, 0], [.72, 0], [.88, 1], [1, 0]]));
  cell(4, () => { g.fillStyle = INK(1); g.beginPath(); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU - TAU / 4; g.lineTo(Math.cos(a) * 108, Math.sin(a) * 108); g.lineTo(Math.cos(a + .63) * 38, Math.sin(a + .63) * 38); } g.fill(); });
  cell(5, () => { g.fillStyle = INK(1); g.beginPath(); g.moveTo(-80, -40); g.lineTo(60, -90); g.lineTo(92, 40); g.lineTo(-30, 84); g.fill(); });
  cell(6, () => rad(126, [[0, 1], [.12, .6], [.35, .18], [1, 0]]));
  cell(7, () => { for (let i = 0; i < 70; i++) { const a = R() * TAU, d = Math.sqrt(R()) * 74, k = R(); rad(9 + k * 32, [[0, .1 + k * .1], [1, 0]], Math.cos(a) * d, Math.sin(a) * d); } });
  const t = new THREE.CanvasTexture(c); t.generateMipmaps = true; return t;
}
