#!/usr/bin/env node
// Turn game/ into the single page Disco runs: every script inside one HTML file, and nothing fetched.
//   npm install --no-save esbuild@0.28.2
//   node build.mjs            writes last-firing.html
//   node build.mjs versions/1 other.html     builds an earlier version the same way
import fs from 'node:fs';
import path from 'node:path';

const here = import.meta.dirname, [folder = 'game', out = 'last-firing.html'] = process.argv.slice(2);
const game = path.resolve(here, folder);
const esbuild = process.env.ESBUILD_MODULE ? await import(process.env.ESBUILD_MODULE) : await import('esbuild');
const three = path.join(here, 'game/vendor/three.module.js');

const starter = `import { start } from './src/main.js';
const fail = e => { document.getElementById('load').classList.remove('off'); document.querySelector('#load span').textContent = 'This game needs WebGL2, and this browser could not start it. ' + (e?.message ?? ''); console.error(e); };
Promise.resolve().then(start).catch(fail);`;
// The game draws and synthesises everything, so three.js's two loaders that reach the network are never called. esbuild keeps
// them, and Disco refuses a page that can reach the network, so they are taken out of the page. game/ keeps the original file.
const noLoaders = { name: 'no-network-loaders', setup: b => b.onLoad({ filter: /three\.core\.js$/ }, ({ path: file }) => {
  let contents = fs.readFileSync(file, 'utf8');
  for (const name of ['FileLoader', 'ImageBitmapLoader']) {
    const at = contents.indexOf(`\nclass ${name} extends Loader {`), end = contents.indexOf('\n}\n', at);
    if (at < 0 || end < 0) throw new Error('three.js changed: ' + name);
    contents = contents.slice(0, at) + `\nclass ${name} extends Loader { load() { throw new Error('This page loads nothing.'); } }\n` + contents.slice(end + 3);
  }
  return { contents, loader: 'js' };
}) };
const { outputFiles: [script] } = await esbuild.build({ stdin: { contents: starter, resolveDir: game }, bundle: true, minify: true, write: false,
  format: 'esm', target: 'es2022', charset: 'utf8', legalComments: 'inline', alias: { three }, plugins: [noLoaders] });

const policy = "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:";
// Disco shows a page at the width of the post. Ask for a taller frame there, so the title menu fits; full screen is unchanged.
const frame = `<script>if(parent!==self){const ask=()=>parent.postMessage({type:'disco-resize',height:Math.max(560,Math.round(innerWidth*.5625))},'*');ask();addEventListener('load',ask)}</script>`;
let html = fs.readFileSync(path.join(game, 'index.html'), 'utf8');
const swap = (from, to) => { if (!(from instanceof RegExp ? from.test(html) : html.includes(from))) throw new Error('index.html changed: ' + from); html = html.replace(from, () => to); };
swap('<meta charset="utf-8">', `<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${policy}">`);
swap(/<script type="importmap">.*?<\/script>/s, frame);
swap(/<script type="module">.*?<\/script>/s, `<script type="module">${script.text}</script>`);

// The words Disco's page check refuses, so a build that would be refused fails here.
const refused = /\b(?:fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|importScripts|RTCPeerConnection)\b|\bimport\s*\(|<(?:iframe|embed|object|form|base)\b|document\.cookie|localStorage|sessionStorage|indexedDB|window\.open|\bsrc\s*=\s*["']?(?:https?:)?\/\/|\bhref\s*=\s*["']?(?:https?:)?\/\//gi;
const hits = [...html.matchAll(refused)].map(m => html.slice(Math.max(0, m.index - 60), m.index + 60));
fs.writeFileSync(path.resolve(here, out), html);
console.log(JSON.stringify({ out, bytes: Buffer.byteLength(html), refused: hits.length }));
if (hits.length) { console.error(hits.slice(0, 8).join('\n---\n')); process.exitCode = 1; }
