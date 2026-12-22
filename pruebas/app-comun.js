'use strict';
// Lo que comparten las pruebas de la app en Android (app-android.js) y en iPhone (app-iphone.js): los requisitos,
// las capturas (salen en el registro como texto, FOTO|nombre|parte|total|datos) y el sitio en un navegador normal,
// para jugar en línea contra la app.
const fs = require('fs'), path = require('path'), http = require('http');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..'), PORT = 8780, SITIO = 'http://localhost:' + PORT + '/';
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', ttf: 'font/ttf', webmanifest: 'application/manifest+json', json: 'application/json' };
const wait = ms => new Promise(r => setTimeout(r, ms));
const results = [], DIR = path.join(__dirname, 'capturas');
const only = (process.env.SOLO || '').split(/[ ,]+/).filter(Boolean);

async function req(id, text, fn) {
  if (only.length && !only.some(a => id.startsWith(a))) return;
  const t0 = Date.now(); let r;
  try { r = await Promise.race([fn(), wait(240000).then(() => 'pasaron 4 minutos')]); } catch (e) { r = 'la prueba no terminó: ' + String(e && e.message || e).split('\n').slice(0, 3).join(' ').slice(0, 400); }
  const ok = r === true || r === undefined; results.push({ id, ok });
  console.log((ok ? 'pasa  ' : 'FALLA ') + id + '  ' + text + (ok ? '' : '\n        → ' + r) + '  (' + Math.round((Date.now() - t0) / 100) / 10 + ' s)');
}
const none = a => !a.length || a.slice(0, 6).join(' · ') + (a.length > 6 ? ' · y ' + (a.length - 6) + ' más' : '');

async function foto(name, png) {
  fs.mkdirSync(DIR, { recursive: true });
  let b = png;
  try { b = await require('sharp')(png).resize({ width: 900, height: 900, fit: 'inside' }).jpeg({ quality: 60 }).toBuffer(); } catch (e) { console.log('sin sharp: ' + String(e).slice(0, 120)); }
  fs.writeFileSync(path.join(DIR, name + '.jpg'), b);
  const s = b.toString('base64'), n = Math.ceil(s.length / 3000);
  for (let i = 0; i < n; i++) console.log('FOTO|' + name + '|' + (i + 1) + '|' + n + '|' + s.slice(i * 3000, (i + 1) * 3000));
}

let server, browser;
function serve() {
  server = http.createServer((q, r) => {
    let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html';
    const p = path.join(ROOT, f); if (!p.startsWith(ROOT)) { r.writeHead(403); r.end(); return; }
    fs.readFile(p, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPES[p.split('.').pop()] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(e ? '' : d); });
  });
  return new Promise(ok => server.listen(PORT, ok));
}
// el juego en un navegador de esta máquina: el amigo del otro lado, o la tele
async function navegador(q = '', vp = { width: 640, height: 300 }) {
  if (!server) await serve();
  if (!browser) browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
  const ctx = await browser.newContext({ viewport: vp, hasTouch: true, serviceWorkers: 'block', locale: 'es-MX' }), p = await ctx.newPage(); p.errs = [];
  p.on('pageerror', e => p.errs.push(String(e).slice(0, 200)));
  await p.goto(SITIO + 'index.html?render=cheap&lang=es&' + q); await p.waitForFunction(() => window.game && !document.body.classList.contains('booting'), null, { timeout: 90000 });
  await p.evaluate(() => { const d = drawFrame; let k = 0; drawFrame = () => { if (++k % 30 === 0) d(); }; });
  p.shut = () => ctx.close(); return p;
}
async function fin() {
  if (browser) await browser.close(); if (server) server.close();
  const f = results.filter(r => !r.ok); console.log('\n' + results.length + ' requisitos de la app, ' + (results.length - f.length) + ' pasan, ' + f.length + ' fallan');
  process.exit(f.length ? 1 : 0);
}
module.exports = { wait, req, none, foto, navegador, fin, SITIO, PORT, serve };
