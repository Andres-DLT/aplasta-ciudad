'use strict';
// La app de iPhone en el simulador, con toques de verdad (Appium), y la página en Safari. Uso: node app-iphone.js ruta/App.app
const { wait, req, foto, fin, pruebas, gestos, listo, ligero, serve, SITIO } = process.argv[2] === 'encender' ? {} : require('./app-comun');
const { execFileSync, spawn } = require('child_process'), fs = require('fs');
const PKG = 'com.andresdlt.aplastaciudad', APPIUM = 'http://127.0.0.1:4723', WDA = process.env.WDA || '';
const sim = (...a) => execFileSync('xcrun', ['simctl', ...a], { encoding: 'utf8', maxBuffer: 1 << 26, timeout: 240000 }).trim();
let S = '', udid = '', ctx = '', off = { x: 0, y: 0 }, log = '';
function w3c(method, url, body) { // sin límite de tiempo: esta máquina a veces tarda minutos en contestar
  return new Promise((ok, no) => {
    const q = require('http').request(APPIUM + url, { method, headers: { 'content-type': 'application/json' } }, r => { let t = ''; r.setEncoding('utf8'); r.on('data', d => { t += d; }); r.on('end', () => { let j; try { j = JSON.parse(t); } catch (e) { no(new Error('Appium contestó ' + t.slice(0, 200))); return; } if (j.value && j.value.error) no(new Error(j.value.error + ': ' + String(j.value.message).slice(0, 300))); else ok(j.value); }); });
    q.on('error', no); if (body !== undefined) q.write(JSON.stringify(body)); q.end();
  });
}
const cmd = (m, u, b) => w3c(m, '/session/' + S + u, b), movil = (n, a = {}) => cmd('POST', '/execute/sync', { script: 'mobile: ' + n, args: [a] });
async function nativo() { if (ctx !== 'NATIVE_APP') { await cmd('POST', '/context', { name: 'NATIVE_APP' }); ctx = 'NATIVE_APP'; } }
async function web() { // la página de adentro
  if (/^WEBVIEW/.test(ctx)) return;
  for (let i = 0; i < 40; i++) { const l = await cmd('GET', '/contexts'), c = l.filter(x => /^WEBVIEW/.test(x)).pop(); if (c) { await cmd('POST', '/context', { name: c }); ctx = c; return; } await wait(1000); }
  throw new Error('no aparece la página');
}
async function sesion(caps) {
  const v = await w3c('POST', '/session', { capabilities: { alwaysMatch: Object.assign({ platformName: 'iOS', 'appium:automationName': 'XCUITest', 'appium:udid': udid, 'appium:noReset': true, 'appium:isHeadless': true, 'appium:newCommandTimeout': 900, 'appium:wdaLaunchTimeout': 600000, 'appium:wdaConnectionTimeout': 600000, 'appium:webviewConnectTimeout': 60000 }, WDA ? { 'appium:usePreinstalledWDA': true, 'appium:prebuiltWDAPath': WDA } : { 'appium:showXcodeLog': true }, caps) } });
  S = v.sessionId; ctx = ''; await cmd('POST', '/timeouts', { script: 60000 });
}
async function dedo(pasos) { await nativo(); await cmd('POST', '/actions', { actions: [{ type: 'pointer', id: 'dedo', parameters: { pointerType: 'touch' }, actions: pasos }] }); }
const T = {
  p: 'APP',
  async js(fn, ...a) { await web(); const v = await cmd('POST', '/execute/async', { script: 'var cb = arguments[arguments.length - 1], a = Array.prototype.slice.call(arguments, 0, -1); Promise.resolve().then(function () { return (' + fn + ').apply(null, a); }).then(function (v) { cb({ v: v === undefined ? null : v }); }, function (e) { cb({ e: String(e) }); });', args: a }); if (v && v.e) throw new Error(v.e); return v && v.v; },
  tocar: (x, y) => dedo([{ type: 'pointerMove', duration: 0, x: Math.round(x + off.x), y: Math.round(y + off.y) }, { type: 'pointerDown', button: 0 }, { type: 'pause', duration: 70 }, { type: 'pointerUp', button: 0 }]),
  deslizar: (x1, y1, x2, y2, ms = 300) => dedo([{ type: 'pointerMove', duration: 0, x: Math.round(x1 + off.x), y: Math.round(y1 + off.y) }, { type: 'pointerDown', button: 0 }, { type: 'pointerMove', duration: ms, x: Math.round(x2 + off.x), y: Math.round(y2 + off.y) }, { type: 'pointerUp', button: 0 }]),
  cap: n => { sim('io', udid, 'screenshot', '/tmp/s.png'); return foto((T.p === 'APP' ? 'iphone-' : 'safari-') + n, fs.readFileSync('/tmp/s.png')); },
  async girar(ac) { await nativo(); await cmd('POST', '/orientation', { orientation: ac ? 'LANDSCAPE' : 'PORTRAIT' }); await wait(1500); },
  async abrir() { await movil('activateApp', { bundleId: PKG }); await wait(3000); ctx = ''; await web(); },
  async cerrar() { await nativo(); await movil('terminateApp', { bundleId: PKG }); await wait(1200); ctx = ''; },
  async hoja() { await nativo(); return (await cmd('POST', '/elements', { using: '-ios predicate string', value: 'name == "ActivityListView" OR type == "XCUIElementTypeActivityIndicator" AND name CONTAINS "Share"' })).length > 0; },
  async cerrarHoja() { await nativo(); const b = await cmd('POST', '/elements', { using: '-ios predicate string', value: 'type == "XCUIElementTypeButton" AND name IN {"Close", "Cerrar", "header.closeButton"}' }); if (b.length) await cmd('POST', '/element/' + Object.values(b[0])[0] + '/click', {}); else { const r = await cmd('GET', '/window/rect'); await T.deslizar(r.width / 2, r.height * 0.55, r.width / 2, r.height * 0.97, 200); } await wait(1500); },
};

// el iPhone 17 del sistema más nuevo. Encenderlo por primera vez tarda, así que se hace antes de armar la app: node app-iphone.js encender
function elegir() {
  const all = JSON.parse(sim('list', 'devices', 'available', '-j')).devices, phones = [];
  for (const rt of Object.keys(all).filter(k => /iOS-\d+-\d+$/.test(k)).sort()) for (const d of all[rt]) if (/^iPhone/.test(d.name)) phones.push(Object.assign({ rt }, d));
  const pick = phones.reverse().find(d => /^iPhone \d+$/.test(d.name)) || phones[0]; if (!pick) throw new Error('esta máquina no trae ningún iPhone simulado');
  console.log('iPhone simulado: ' + pick.name + ' · ' + pick.rt.split('.').pop() + ' · ' + pick.state); return pick;
}
const carga = () => require('os').loadavg()[0], hace = (() => { const t0 = Date.now(); return () => Math.round((Date.now() - t0) / 1000) + ' s'; })();

(async () => {
  const pick = elegir(); udid = pick.udid;
  if (process.argv[2] === 'encender') { sim('boot', udid); return; }
  if (pick.state === 'Shutdown') sim('boot', udid);
  sim('bootstatus', udid, '-b'); console.log('encendido a los ' + hace());
  for (let i = 0; i < 60 && carga() > 7; i++) await wait(8000);   // recién encendido, el teléfono ordena sus cosas y no deja trabajar
  console.log('tranquilo a los ' + hace() + ' (carga ' + carga().toFixed(1) + ')'); sim('install', udid, process.argv[2]);
  sim('launch', udid, PKG); await wait(12000); await T.cap('0-abre'); console.log('la app abrió a los ' + hace());   // aunque lo demás no arranque, así se ve
  const ap = spawn('npx', ['appium', '--log-level', 'info', '--log-no-colors'], { stdio: ['ignore', 'pipe', 'pipe'] }); ap.stdout.on('data', d => { log = (log + d).slice(-60000); }); ap.stderr.on('data', d => { log = (log + d).slice(-60000); });
  for (let i = 0; i < 300; i++) { if (await w3c('GET', '/status').then(() => true, () => false)) break; await wait(1000); } console.log('Appium listo a los ' + hace());
  let err; for (let i = 0; i < 3; i++) { try { await sesion({ 'appium:bundleId': PKG }); err = null; break; } catch (e) { err = e; console.log('intento ' + (i + 1) + ' a los ' + hace() + ': ' + e.message); await wait(15000); } }
  if (err) { const e = err; console.log('Appium no abrió: ' + e.message + '\n' + log.split('\n').filter(l => /error|Error|fail|\bWDA\b/i.test(l)).slice(-60).join('\n').slice(-9000)); ap.kill(); process.exit(2); }
  console.log('sesión abierta a los ' + hace());
  await req('APP-1', 'La app abre sin errores y a pantalla completa', async () => {
    await listo(T); await wait(3000); await T.cap('1-inicio'); const r = await T.js(() => ({ app: APP, w: innerWidth, h: innerHeight, sw: screen.width, sh: screen.height, dpr: devicePixelRatio, ua: navigator.userAgent, vw: VW, vh: VH, sec: isSecureContext, rtc: typeof RTCPeerConnection, errs: window.__errores || [] }));
    console.log('        ' + JSON.stringify(r)); await ligero(T); return r.app && !r.errs.length && Math.abs(r.h - r.sh) < 3 && Math.abs(r.w - r.sw) < 3 || JSON.stringify(r.errs) + ' ' + r.w + 'x' + r.h + ' de ' + r.sw + 'x' + r.sh;
  });
  await pruebas(T);
  // ---- la página en Safari, sin instalar
  await cmd('DELETE', '').catch(() => {}); await serve(); T.p = 'SAF';
  await req('SAF-1', 'La página abre en Safari sin errores', async () => {
    await sesion({ browserName: 'Safari', 'appium:safariInitialUrl': SITIO, 'appium:nativeWebTap': true }); await wait(4000); await web(); if (!(await listo(T))) return 'no carga'; await wait(2500); await T.cap('1-inicio'); await ligero(T);
    await nativo(); const w = (await cmd('POST', '/elements', { using: 'class name', value: 'XCUIElementTypeWebView' }))[0], r = await cmd('GET', '/element/' + Object.values(w)[0] + '/rect'), v = await T.js(() => [innerWidth, innerHeight, visualViewport.offsetTop, APP]); console.log('        página en ' + JSON.stringify(r) + ', mide ' + v); off = { x: r.x, y: r.y }; return !v[3] || 'se cree la app';
  });
  await gestos(T);
  await cmd('DELETE', '').catch(() => {}); ap.kill(); await fin();
})().catch(async e => { console.error(e); console.log(log.slice(-3000)); try { await T.cap('error'); } catch (er) { /* sin pantalla */ } process.exit(2); });
