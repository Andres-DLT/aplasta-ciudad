'use strict';
// La app de iPhone en el simulador, y la página en Safari, con toques de verdad. Uso: node app-iphone.js ruta/App.app ruta/WDA.app
// Los toques los da WebDriverAgent (WDA), el programa de pruebas de Apple que usa Appium, sin Appium: esta máquina es chica. Lo que
// pasa adentro de la página lo cuenta ella misma (remoto.js), sin depurador.
const { execFileSync } = require('child_process'), fs = require('fs'), os = require('os'), http = require('http'), path = require('path');
const PKG = 'com.andresdlt.aplastaciudad', TOPE = 60000 * (Number(process.env.TOPE) || 60);
const T0 = Date.now(), dice = s => console.log('        [' + Math.round((Date.now() - T0) / 1000) + ' s, carga ' + os.loadavg()[0].toFixed(1) + '] ' + s);
const sim = (...a) => execFileSync('xcrun', ['simctl', ...a], { encoding: 'utf8', maxBuffer: 1 << 26, timeout: 400000, stdio: ['ignore', 'pipe', a[0] === 'io' ? 'ignore' : 'inherit'] }).trim();

// el iPhone 17 del sistema más nuevo. Encenderlo por primera vez tarda, así que se hace antes de armar la app: node app-iphone.js encender
function elegir() {
  const all = JSON.parse(sim('list', 'devices', 'available', '-j')).devices, phones = [];
  for (const rt of Object.keys(all).filter(k => /iOS-\d+-\d+$/.test(k)).sort()) for (const d of all[rt]) if (/^iPhone/.test(d.name)) phones.push(Object.assign({ rt }, d));
  const pick = phones.reverse().find(d => /^iPhone \d+$/.test(d.name)) || phones[0]; if (!pick) throw new Error('esta máquina no trae ningún iPhone simulado');
  dice('iPhone simulado: ' + pick.name + ' · ' + pick.rt.split('.').pop() + ' · ' + pick.state); return pick;
}
const pick = elegir(), udid = pick.udid;
if (process.argv[2] === 'encender') { sim('boot', udid); process.exit(0); }

const { wait, req, none, foto, fin, resumen, pruebas, gestos, listo, ligero, espera, pinta, gancho, serve, SITIO } = require('./app-comun'), { WebSocketServer } = require('ws');

// ---- la página: se conecta sola cada vez que abre
let pag = null, n = 0; const wants = new Map();
new WebSocketServer({ port: 8781 }).on('connection', w => {
  w.on('message', m => { const j = JSON.parse(m); if (j.hola) { pag = w; return; } const f = wants.get(j.id); if (f) { wants.delete(j.id); f(j); } });
  w.on('close', () => { if (pag === w) pag = null; for (const [id, f] of wants) if (f.w === w) { wants.delete(id); f({ e: 'la página cambió' }); } });
});
async function pide(fn, a, ms = 60000) {
  for (const t0 = Date.now(); !pag;) { if (Date.now() - t0 > ms) throw new Error('la página no se conecta'); await wait(200); }
  const w = pag; return new Promise((ok, no) => { const id = ++n, t = setTimeout(() => { wants.delete(id); no(new Error('la página no contestó en ' + ms / 1000 + ' s')); }, ms), f = j => { clearTimeout(t); if (j.e) no(new Error(j.e)); else ok(j.v); }; f.w = w; wants.set(id, f); w.send(JSON.stringify({ id, f: String(fn), a })); });
}

// ---- el dedo
let S = '', off = { x: 0, y: 0 }, modo = 'app';
function wda(method, url, body, ms = 120000) {
  const data = body === undefined ? '' : JSON.stringify(body);
  return new Promise((ok, no) => {
    const q = http.request('http://127.0.0.1:8100' + url, { method, headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(data) }, timeout: ms },   // con su tamaño: WDA no entiende los envíos por partes
      r => { let t = ''; r.setEncoding('utf8'); r.on('data', d => { t += d; }); r.on('end', () => { let j; try { j = JSON.parse(t); } catch (e) { no(new Error('WDA contestó ' + t.slice(0, 200))); return; } if (j.value && j.value.error) no(new Error(j.value.error + ': ' + String(j.value.message).slice(0, 300))); else ok(j); }); });
    q.on('timeout', () => q.destroy(new Error('WDA no contestó en ' + ms / 1000 + ' s'))); q.on('error', no); q.end(data);
  });
}
const cmd = async (m, u, b, ms) => { if (!S) throw new Error('sin WDA no hay toques'); return (await wda(m, '/session/' + S + u, b, ms)).value; };
async function enciendeDedo(ruta) {
  const id = execFileSync('plutil', ['-extract', 'CFBundleIdentifier', 'raw', path.join(ruta, 'Info.plist')], { encoding: 'utf8' }).trim(); sim('install', udid, ruta);
  let dicho = ''; for (let k = 0; k < 3; k++) {
    try { execFileSync('xcrun', ['simctl', 'launch', '--terminate-running-process', udid, id], { encoding: 'utf8', timeout: 300000, env: Object.assign({}, process.env, { SIMCTL_CHILD_USE_PORT: '8100', SIMCTL_CHILD_WDA_PRODUCT_BUNDLE_IDENTIFIER: id }) }); } catch (e) { dice('WDA no arranca: ' + String(e.message).slice(0, 200)); }
    for (const t0 = Date.now(); Date.now() - t0 < 240000;) { try { await wda('GET', '/status', undefined, 20000); const v = await wda('POST', '/session', { capabilities: { alwaysMatch: { shouldWaitForQuiescence: false } } }, 240000); S = v.sessionId || v.value.sessionId; await cmd('POST', '/appium/settings', { settings: { waitForIdleTimeout: 0, animationCoolOffTimeout: 0, snapshotMaxDepth: 25 } }).catch(e => dice('ajustes de WDA: ' + e.message)); dice('WDA listo'); return true; } catch (e) { if (!/ECONNREFUSED|ECONNRESET|socket/.test(String(e)) && e.message !== dicho) dice('WDA: ' + (dicho = e.message)); await wait(3000); } }
  } return false;
}
const dedo = pasos => cmd('POST', '/actions', { actions: [{ type: 'pointer', id: 'dedo', parameters: { pointerType: 'touch' }, actions: pasos }] }), a0 = { button: 0 };
// dónde empieza la página en la pantalla: se toca un punto y se lee dónde cayó
async function medir() {
  const [w, h] = await T.js(() => [innerWidth, innerHeight]), x = w >> 1, y = (h * 0.6) | 0; off = { x: 0, y: 0 };
  await T.js(() => { window.__toque = null; const no = e => { e.stopImmediatePropagation(); e.preventDefault(); }; addEventListener('pointerdown', e => { window.__toque = [e.clientX, e.clientY]; no(e); }, { capture: true, once: true }); addEventListener('click', no, { capture: true, once: true }); setTimeout(() => removeEventListener('click', no, true), 3000); });
  await T.tocar(x, y); const t = await espera(T, () => window.__toque, 15000); if (t) off = { x: x - t[0], y: y - t[1] }; dice('la página empieza en ' + off.x + ',' + off.y + (t ? '' : ' (el toque no llegó)')); await wait(500); return !!t;
}
const T = {
  p: 'APP', lento: true, js: (fn, ...a) => pide(fn, a),
  tocar: (x, y) => dedo([{ type: 'pointerMove', duration: 0, x: Math.round(x + off.x), y: Math.round(y + off.y) }, { type: 'pointerDown', ...a0 }, { type: 'pause', duration: 70 }, { type: 'pointerUp', ...a0 }]),
  deslizar: (x1, y1, x2, y2, ms = 300) => dedo([{ type: 'pointerMove', duration: 0, x: Math.round(x1 + off.x), y: Math.round(y1 + off.y) }, { type: 'pointerDown', ...a0 }, { type: 'pointerMove', duration: ms, x: Math.round(x2 + off.x), y: Math.round(y2 + off.y) }, { type: 'pointerUp', ...a0 }]),
  cap: s => { sim('io', udid, 'screenshot', '/tmp/s.png'); return foto((T.p === 'APP' ? 'iphone-' : 'safari-') + s, fs.readFileSync('/tmp/s.png')); },
  async girar(ac) { await cmd('POST', '/orientation', { orientation: ac ? 'LANDSCAPE' : 'PORTRAIT' }); await wait(1500); },
  async abrir() { pag = null; sim('launch', udid, PKG); if (!(await listo(T, 180000))) throw new Error('el juego no termina de abrir'); },
  async cerrar() { if (S && modo === 'app') { await wda('POST', '/wda/homescreen', {}).catch(e => dice('al inicio del teléfono: ' + e.message)); await wait(3000); } try { sim('terminate', udid, PKG); } catch (e) { /* ya estaba cerrada */ } pag = null; await wait(1200); },
  hoja: async () => (await cmd('POST', '/elements', { using: 'predicate string', value: 'name == "ActivityListView" OR name == "UIActivityContentView"' })).length > 0,
  async cerrarHoja() { const b = await cmd('POST', '/elements', { using: 'predicate string', value: 'type == "XCUIElementTypeButton" AND name IN {"Close", "Cerrar", "header.closeButton"}' }); if (b.length) await cmd('POST', '/element/' + Object.values(b[0])[0] + '/click', {}); else { const r = await cmd('GET', '/window/rect').catch(() => ({ width: 402, height: 874 })), o = off; off = { x: 0, y: 0 }; await T.deslizar(r.width / 2, r.height * 0.55, r.width / 2, r.height * 0.97, 200); off = o; } await wait(1500); },
  async antes() { if (modo !== 'app') return; const vive = await pide(() => 1, [], 15000).catch(() => 0); if (!vive) { dice('la app no contesta: se abre otra vez'); await T.cerrar(); await T.abrir(); await ligero(T); } },
  async alFallar() { console.log('        errores de la página: ' + await pide(() => (window.__errores || []).slice(-6).join(' · ') + ' en ' + location.href, [], 15000).catch(e => e.message)); await T.cap('falla-' + (++fallas)); },
};
let fallas = 0;

setTimeout(async () => { dice('se acabó el tiempo'); await T.cap('al-final').catch(() => {}); resumen(); process.exit(1); }, TOPE);   // antes que el límite de GitHub, que se lleva también el registro
(async () => {
  const [app, dedoApp] = process.argv.slice(2); if (pick.state === 'Shutdown') sim('boot', udid); sim('bootstatus', udid, '-b'); dice('encendido');
  execFileSync('plutil', ['-replace', 'NSAppTransportSecurity', '-json', '{"NSAllowsArbitraryLoads":true}', path.join(app, 'Info.plist')]);   // solo en esta copia: para la conexión de remoto.js
  sim('install', udid, app); sim('launch', udid, PKG); const abre = await listo(T, 400000); dice(abre ? 'la app abrió' : 'la app no contesta'); await T.cap('0-abre');
  console.log(execFileSync('ps', ['-Aro', '%cpu,comm'], { encoding: 'utf8' }).split('\n').slice(0, 9).map(l => '          ' + l.trim().slice(0, 110)).join('\n'));
  await wait(30000);   // recién encendido, el teléfono ordena sus cosas y no deja trabajar
  dice('a probar'); const hay = dedoApp && await enciendeDedo(dedoApp); if (!hay) dice('sin WDA: los requisitos con toques van a fallar');
  if (hay) { sim('launch', udid, PKG); await wait(3000); }
  await req('APP-1', 'La app abre sin errores y a pantalla completa', async () => {
    await listo(T, 120000); await wait(2000); await T.cap('1-inicio'); const r = await T.js(() => ({ app: APP, w: innerWidth, h: innerHeight, sw: screen.width, sh: screen.height, dpr: devicePixelRatio, ua: navigator.userAgent, vw: VW, vh: VH, sec: isSecureContext, rtc: typeof RTCPeerConnection, isla: safeInsets(), errs: window.__errores || [] }));
    dice(JSON.stringify(r)); await ligero(T); if (hay) await medir(); return r.app && !r.errs.length && Math.abs(r.h - r.sh) < 3 && Math.abs(r.w - r.sw) < 3 || JSON.stringify(r.errs) + ' ' + r.w + 'x' + r.h + ' de ' + r.sw + 'x' + r.sh;
  });
  gancho(T); await pruebas(T);
  // ---- la página en Safari, sin instalar
  await T.cerrar(); await serve(); T.p = 'SAF'; modo = 'safari';
  await req('SAF-1', 'La página abre en Safari sin errores', async () => {
    sim('openurl', udid, SITIO); if (!(await listo(T, 180000))) return 'no carga'; await wait(2500); await T.cap('1-inicio'); await ligero(T); const llega = hay && await medir(), r = await T.js(() => [APP, innerWidth, innerHeight, (window.__errores || []).join(' ')]); dice('página de ' + r[1] + 'x' + r[2]); return !r[0] && !r[3] && (llega || !hay) || JSON.stringify(r) + (llega ? '' : ' el toque no llega');
  });
  await gestos(T); await fin();
})().catch(async e => { console.error(e); try { await T.cap('error'); } catch (er) { /* sin pantalla */ } resumen(); process.exit(2); });
