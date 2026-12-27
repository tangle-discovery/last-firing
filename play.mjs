#!/usr/bin/env node
// Play a browser game the way a person does: real key and mouse input, then look at the screen.
//
// usage: node play.mjs <folder with index.html, or one built .html page> <steps.json> <output folder> [WIDTHxHEIGHT]
// Needs Node 22 or newer and Google Chrome or Chromium. If yours is somewhere unusual, set CHROME to its path.
//
// steps.json is a list, run in order:
//   {"wait": 500}                          let the game run
//   {"key": "w", "ms": 800}                hold one key; {"keys": ["w","Shift"], "ms": 800} holds several
//   {"mouse": [x, y]}                      move the pointer to a point
//   {"look": [dx, dy], "ms": 300}          drag-free mouse travel, for turning the view
//   {"drag": [dx, dy], "ms": 300}          the same travel with the left button held
//   {"click": [x, y], "ms": 60}            press the left button; "button": "right" for the other one
//   {"shot": "name"}                       save name.png
//   {"eval": "LF.enter(3)"}                run a line inside the page and print what it returns; LF is the running game
//   {"film": "name", "ms": 2000, "steps": [...]}   save a strip of frames while the inner steps run
//
// Prints one JSON line: screenshots written, console errors, and frame times measured over the whole run.
// A folder is served with no network beyond itself. A single .html page is served with the exact policy Disco gives a
// post's page, so what works here works in a post.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const [gameArg, stepsArg, outArg, size = '1280x720'] = process.argv.slice(2);
if (!outArg) { console.error('usage: play.mjs <game folder> <steps.json> <output folder> [WIDTHxHEIGHT]'); process.exit(2); }
const single = /\.html?$/.test(gameArg), game = path.resolve(single ? path.dirname(gameArg) : gameArg), out = path.resolve(outArg);
const [width, height] = size.split('x').map(Number);
const steps = JSON.parse(fs.readFileSync(stepsArg, 'utf8'));
fs.mkdirSync(out, { recursive: true });
const sleep = ms => new Promise(done => setTimeout(done, ms));

const types = { html: 'text/html; charset=utf-8', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json',
  wasm: 'application/wasm', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', svg: 'image/svg+xml', mp3: 'audio/mpeg', ogg: 'audio/ogg',
  wav: 'audio/wav', woff2: 'font/woff2', glb: 'application/octet-stream' };
const server = http.createServer((request, response) => {
  const name = decodeURIComponent(new URL(request.url, 'http://x').pathname);
  const file = path.join(game, name === '/' ? (single ? path.basename(gameArg) : 'index.html') : name);
  if (!file.startsWith(game + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { response.writeHead(404).end(); return; }
  const here = `http://localhost:${server.address().port}/`;
  const type = types[path.extname(file).slice(1)] ?? 'application/octet-stream';
  response.writeHead(200, { 'content-type': type, 'access-control-allow-origin': '*', 'cache-control': 'no-store',
    ...(type.startsWith('text/html') && { 'content-security-policy': single ? "sandbox allow-scripts; default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:" : ['sandbox allow-scripts', "default-src 'none'",
      `script-src 'unsafe-inline' 'wasm-unsafe-eval' data: blob: ${here}`, `style-src 'unsafe-inline' data: ${here}`,
      `img-src data: blob: ${here}`, `media-src data: blob: ${here}`, `font-src data: blob: ${here}`,
      `connect-src data: blob: ${here}`, "worker-src 'none'", "frame-src 'none'"].join('; ') }) });
  fs.createReadStream(file).pipe(response);
});
await new Promise(done => server.listen(0, 'localhost', done));

const chrome = process.env.CHROME ?? ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'].find(file => fs.existsSync(file));
if (!chrome) { console.error('Chrome was not found. Set CHROME to its path.'); process.exit(2); }
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'play-'));
const browser = spawn(chrome, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
  `--window-size=${width},${height}`, ...(process.platform === 'linux' ? ['--use-angle=vulkan'] : []), '--enable-gpu', '--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--mute-audio',
  '--hide-scrollbars', '--use-mock-keychain', '--password-store=basic', '--disable-background-networking', '--disable-component-update', '--disable-sync', '--no-default-browser-check', '--no-first-run', '--autoplay-policy=no-user-gesture-required', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const finish = code => { browser.kill('SIGKILL'); server.close(); fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5 }); process.exit(code); };
process.on('uncaughtException', error => { console.error(error); finish(1); });
process.on('unhandledRejection', error => { console.error(error); finish(1); });
const limit = setTimeout(() => { console.log(JSON.stringify({ error: 'The run passed three minutes and was stopped.' })); finish(1); }, 180_000);
const port = await new Promise((done, fail) => { let text = '';
  browser.stderr.on('data', chunk => { text += chunk; const hit = /ws:\/\/127\.0\.0\.1:(\d+)/.exec(text); if (hit) done(hit[1]); });
  browser.on('exit', () => fail(new Error('Chromium exited: ' + text.slice(-400)))); });
const target = (await (await fetch(`http://localhost:${port}/json`)).json()).find(entry => entry.type === 'page');
const socket = new WebSocket(target.webSocketDebuggerUrl);
await new Promise(done => socket.addEventListener('open', done));
let next = 0; const waiting = new Map(), problems = [];
socket.addEventListener('message', event => {
  const message = JSON.parse(event.data);
  if (message.id) { waiting.get(message.id)?.(message); waiting.delete(message.id); return; }
  if (message.method === 'Runtime.exceptionThrown') problems.push(message.params.exceptionDetails.exception?.description ?? message.params.exceptionDetails.text);
  if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') problems.push(message.params.args.map(a => a.value ?? a.description).join(' '));
  if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') problems.push(message.params.entry.text);
});
const call = (method, params = {}) => new Promise(done => { const id = ++next; waiting.set(id, done); socket.send(JSON.stringify({ id, method, params })); });
for (const domain of ['Page', 'Runtime', 'Log']) await call(domain + '.enable');
await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
await call('Page.addScriptToEvaluateOnNewDocument', { source:
  'window.__frames=[];(function tick(last){requestAnimationFrame(now=>{if(last)window.__frames.push(now-last);tick(now)})})()' });
await call('Page.navigate', { url: `http://localhost:${server.address().port}/` });
await sleep(1500);

const named = { Shift: 16, Control: 17, Alt: 18, Enter: 13, Escape: 27, Tab: 9, Space: 32, ' ': 32, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40 };
const keyOf = key => ({ key: key === 'Space' ? ' ' : key, windowsVirtualKeyCode: named[key] ?? key.toUpperCase().charCodeAt(0),
  code: key === ' ' || key === 'Space' ? 'Space' : key in named ? key + (['Shift', 'Control', 'Alt'].includes(key) ? 'Left' : '') : /\d/.test(key) ? 'Digit' + key : 'Key' + key.toUpperCase(),
  ...(key.length === 1 && { text: key }), ...(key === 'Enter' && { text: '\r' }), ...(key === 'Space' && { text: ' ' }) });
let at = [width / 2, height / 2]; const shots = []; const clock = Date.now();
const mouse = (type, extra = {}) => call('Input.dispatchMouseEvent', { type, x: at[0], y: at[1], ...extra });
async function travel([dx, dy], ms, held) {
  const parts = Math.max(4, Math.round(ms / 16));
  if (held) await mouse('mousePressed', { button: 'left', buttons: 1, clickCount: 1 });
  for (let i = 0; i < parts; i++) { at = [at[0] + dx / parts, at[1] + dy / parts]; await mouse('mouseMoved', held ? { button: 'left', buttons: 1 } : {}); await sleep(ms / parts); }
  if (held) await mouse('mouseReleased', { button: 'left', clickCount: 1 });
}
async function shot(name) {
  const file = path.join(out, name + '.png');
  const answer = await call('Page.captureScreenshot', { format: 'png' });
  if (!answer.result?.data) { problems.push('No picture for ' + name + ': ' + JSON.stringify(answer.error)); return; }
  fs.writeFileSync(file, Buffer.from(answer.result.data, 'base64')); shots.push(file);
}
async function run(list) {
  for (const step of list) {
    if (step.eval) { const r = await call('Runtime.evaluate', { expression: step.eval, returnByValue: true, awaitPromise: true });
      console.log('EVAL ' + JSON.stringify(r.result?.exceptionDetails?.exception?.description ?? r.result?.result?.value ?? null)); }
    else if (step.wait) await sleep(step.wait);
    else if (step.key || step.keys) {
      const keys = step.keys ?? [step.key];
      for (const key of keys) await call('Input.dispatchKeyEvent', { type: 'keyDown', ...keyOf(key) });
      await sleep(step.ms ?? 80);
      for (const key of keys) { const { text, ...rest } = keyOf(key); await call('Input.dispatchKeyEvent', { type: 'keyUp', ...rest }); }
    } else if (step.mouse) { at = step.mouse; await mouse('mouseMoved'); }
    else if (step.look || step.drag) await travel(step.look ?? step.drag, step.ms ?? 300, Boolean(step.drag));
    else if (step.click) {
      at = step.click; const button = step.button ?? 'left', buttons = button === 'right' ? 2 : 1;
      await mouse('mouseMoved'); await mouse('mousePressed', { button, buttons, clickCount: 1 }); await sleep(step.ms ?? 60);
      await mouse('mouseReleased', { button, clickCount: 1 });
    } else if (step.shot) await shot(step.shot);
    else if (step.film) {
      // The browser's own live capture: one picture for each frame it draws, about 20 a second.
      let count = 0, last = 0;
      const save = event => {
        const message = JSON.parse(event.data); if (message.method !== 'Page.screencastFrame') return;
        call('Page.screencastFrameAck', { sessionId: message.params.sessionId });
        if (Date.now() - last < 45) return; last = Date.now();
        const file = path.join(out, `${step.film}-${String(count++).padStart(3, '0')}.jpg`);
        fs.writeFileSync(file, Buffer.from(message.params.data, 'base64')); shots.push(file);
      };
      socket.addEventListener('message', save);
      await call('Page.startScreencast', { format: 'jpeg', quality: 80, maxWidth: width, maxHeight: height });
      await run(step.steps ?? [{ wait: step.ms ?? 2000 }]);
      await call('Page.stopScreencast'); socket.removeEventListener('message', save);
    }
  }
}
await run(steps);
const frames = (await call('Runtime.evaluate', { expression: 'JSON.stringify(window.__frames.slice(30))', returnByValue: true })).result?.result?.value;
const times = JSON.parse(frames ?? '[]').sort((a, b) => a - b), pick = share => times.length ? +times[Math.floor(times.length * share)].toFixed(1) : null;
clearTimeout(limit);
console.log(JSON.stringify({ shots, problems: [...new Set(problems)].slice(0, 12), frames: times.length, frameMs: { p50: pick(0.5), p95: pick(0.95), worst: pick(0.999) } }));
finish(0);
