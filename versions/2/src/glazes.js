// Glazes: what the dead potters left behind. Each jar offers three; you keep one until the fire is out.
import { TAU, rng, pick } from './core.js';
const B = '#2747b8', G = '#d99a2b', F = '#ff7a2c';
const line = (c, w, col = B) => { c.lineWidth = w; c.strokeStyle = col; c.lineCap = c.lineJoin = 'round'; };
const path = (c, pts, close) => { c.beginPath(); pts.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); if (close) c.closePath(); };
const leaf = (c, a, r0, r1, w) => { c.save(); c.rotate(a); c.beginPath(); c.moveTo(0, -r0); c.quadraticCurveTo(w, -(r0 + r1) / 2, 0, -r1); c.quadraticCurveTo(-w, -(r0 + r1) / 2, 0, -r0); c.restore(); };
// Icons are painted in a circle of radius 1.
export const GLAZES = {
  slow: { n: 'Slow Cooling', d: 'What you heat stays white-hot twice as long.', a: c => { for (const [k, col] of [[1, F], [.62, G], [.3, '#fff2d8']]) { c.beginPath(); c.moveTo(0, -.62 * k); c.bezierCurveTo(.62 * k, -.05, .42 * k, .52, 0, .52); c.bezierCurveTo(-.42 * k, .52, -.55 * k, -.0, 0, -.62 * k); c.fillStyle = col; c.fill(); } } },
  ring: { n: 'Sympathetic Ring', d: 'Each shatter heats enemies from twice as far away.', a: c => { for (let i = 1; i < 5; i++) { line(c, .07, i % 2 ? F : B); c.beginPath(); c.arc(0, 0, i * .15, 0, TAU); c.stroke(); } } },
  arm: { n: 'Long Arm', d: 'The hammer lunge reaches nearly twice as far.', a: c => { c.save(); c.rotate(.7); c.fillStyle = '#7a4a26'; c.fillRect(-.06, -.3, .12, .95); c.fillStyle = B; c.fillRect(-.36, -.58, .72, .32); c.fillStyle = G; c.fillRect(-.09, -.6, .18, .36); c.restore(); } },
  gold: { n: 'Gold Seams', d: 'Each shatter mends 10 health.', a: c => { line(c, .1, G); path(c, [[-.6, -.2], [-.25, -.05], [-.1, -.42], [.18, .02], [.08, .4], [.4, .28], [.62, .5]]); c.stroke(); line(c, .06, G); path(c, [[.18, .02], [.6, -.3]]); c.stroke(); path(c, [[-.25, -.05], [-.42, .48]]); c.stroke(); } },
  hot: { n: 'Red Rivets', d: 'Every gun heats a third faster.', a: c => { for (let i = 0; i < 3; i++) { c.fillStyle = [G, F, G][i]; const x = (i - 1) * .4, y = i === 1 ? -.14 : .06; c.fillRect(x - .08, y, .16, .5); c.beginPath(); c.arc(x, y, .17, Math.PI, 0); c.fill(); } } },
  mag: { n: 'Full Shelf', d: 'Each shatter reloads the gun in your hands.', a: c => { for (let i = 0; i < 3; i++) { line(c, .05); path(c, [[-.55, -.18 + i * .33], [.55, -.18 + i * .33]]); c.stroke(); for (let k = -1; k < 2; k++) { c.fillStyle = (i + k) % 2 ? B : F; c.fillRect(k * .32 - .09, -.38 + i * .33, .18, .18); } } } },
  cold: { n: 'Deep Water', d: 'Quench flasks burst twice as wide.', a: c => { line(c, .08, '#3f8fd8'); for (let i = -1; i < 2; i++) { c.beginPath(); for (let k = 0; k <= 16; k++) { const x = -.6 + k * .075; c[k ? 'lineTo' : 'moveTo'](x, i * .3 + Math.sin(k * .8 + i) * .1); } c.stroke(); } } },
  hands: { n: 'Quick Hands', d: 'Reload and change guns 40% faster.', a: c => { line(c, .09); c.beginPath(); for (let k = 0; k <= 60; k++) { const a = k * .21, r = .08 + k * .0088; c[k ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } c.stroke(); c.fillStyle = F; c.beginPath(); c.arc(.6, .05, .11, 0, TAU); c.fill(); } },
  second: { n: 'Second Firing', d: 'Once in each fight, the blow that would break you sets everything near you ringing hot instead.', a: c => { for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { leaf(c, s * (.35 + i * .42), .1, .66 - i * .05, .16); c.fillStyle = i % 2 ? F : G; c.fill(); } c.fillStyle = B; c.beginPath(); c.arc(0, .1, .17, 0, TAU); c.fill(); } },
  feet: { n: 'Light Feet', d: 'Move 15% faster, and jump once more in the air.', a: c => { for (let i = 0; i < 3; i++) { line(c, .09, [B, G, F][i]); path(c, [[-.4, .5 - i * .34], [0, .14 - i * .34], [.4, .5 - i * .34]]); c.stroke(); } } },
  bone: { n: 'Bone Body', d: 'Take a quarter less damage.', a: c => { c.fillStyle = B; path(c, [[0, -.6], [.48, -.36], [.4, .2], [0, .6], [-.4, .2], [-.48, -.36]], true); c.fill(); line(c, .06, '#f3ebdc'); path(c, [[0, -.44], [0, .42]]); c.stroke(); for (let i = 0; i < 3; i++) { path(c, [[-.26 + i * .04, -.2 + i * .2], [0, -.1 + i * .2], [.26 - i * .04, -.2 + i * .2]]); c.stroke(); } } },
  plate: { n: 'Flying Service', d: 'Each shatter throws three plates at whatever is nearest.', a: c => { for (let i = 0; i < 3; i++) { c.save(); c.rotate(i * TAU / 3 - .5); c.translate(0, -.36); c.fillStyle = [B, F, G][i]; c.beginPath(); c.ellipse(0, 0, .3, .13, 0, 0, TAU); c.fill(); line(c, .035, '#f3ebdc'); c.beginPath(); c.ellipse(0, 0, .17, .065, 0, 0, TAU); c.stroke(); c.restore(); } } },
};
// A dinner plate with the glaze's own mark in the middle.
export function paint(cv, k, px) {
  cv.width = cv.height = px; const c = cv.getContext('2d'), R = px / 2, r = rng([...k].reduce((a, q) => a * 31 + q.charCodeAt(0), 7)); c.translate(R, R); const g = c.createRadialGradient(-R * .3, -R * .4, R * .1, 0, 0, R); g.addColorStop(0, '#fffaf0'); g.addColorStop(.72, '#f1e8d6'); g.addColorStop(1, '#cdbfa6'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, R * .97, 0, TAU); c.fill();
  line(c, R * .035); c.beginPath(); c.arc(0, 0, R * .93, 0, TAU); c.stroke(); line(c, R * .015); for (const q of [.88, .60, .57]) { c.beginPath(); c.arc(0, 0, R * q, 0, TAU); c.stroke(); }
  if (px > 60) { const n = 10 + Math.floor(r() * 9), w = .05 + r() * .05; for (let i = 0; i < n; i++) { const a = i / n * TAU; leaf(c, a, R * .64, R * .85, R * w); c.fillStyle = B; c.fill(); leaf(c, a + TAU / n / 2, R * .70, R * .79, R * w * .8); c.fillStyle = '#6f86d6'; c.fill(); } }
  c.save(); c.scale(R * .62, R * .62); GLAZES[k].a(c); c.restore();
  if (px > 60) { c.globalCompositeOperation = 'source-atop'; line(c, R * .012, G); for (let i = 0; i < 3; i++) { let a = r() * TAU, x = Math.cos(a) * R, y = Math.sin(a) * R; a += Math.PI; c.beginPath(); c.moveTo(x, y); for (let j = 0; j < 5; j++) { a += (r() - .5); x += Math.cos(a) * R * .11; y += Math.sin(a) * R * .11; c.lineTo(x, y); } c.stroke(); } }
  return cv;
}
export function offer(have, n = 3) { const l = Object.keys(GLAZES).filter(k => !have.has(k)), o = []; while (o.length < n && l.length) { const k = pick(l); l.splice(l.indexOf(k), 1); o.push(k); } return o; }
