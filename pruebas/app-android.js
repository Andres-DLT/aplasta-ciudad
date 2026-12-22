'use strict';
// La app de Android en el simulador, con toques de verdad (adb). Uso: node app-android.js ruta/app-debug.apk
const { _android: android } = require('playwright');
const { wait, req, none, foto, fin, pruebas, listo, ligero, espera, inicio } = require('./app-comun');
const { execFileSync } = require('child_process');
const PKG = 'com.andresdlt.aplastaciudad';
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 1 << 26, timeout: 60000 }).trim();
let device, page, dpr = 1, off = { x: 0, y: 0 };
const enfrente = () => (adb('shell', 'dumpsys', 'window').match(/mCurrentFocus=.*/) || [''])[0];

// dónde empieza la página en la pantalla (con un navegador interno viejo, Android la deja debajo de la cámara): se toca un punto y se lee dónde cayó
async function medir() {
  dpr = await page.evaluate(() => devicePixelRatio); const [w, h] = (adb('shell', 'wm', 'size').match(/(\d+)x(\d+)/) || []).slice(1).map(Number), ac = await page.evaluate(() => innerWidth > innerHeight), W = ac ? Math.max(w, h) : Math.min(w, h), H = ac ? Math.min(w, h) : Math.max(w, h);
  await page.evaluate(() => { window.__toque = null; addEventListener('pointerdown', e => { window.__toque = [e.clientX, e.clientY]; e.stopImmediatePropagation(); e.preventDefault(); }, { capture: true, once: true }); addEventListener('click', e => { e.stopImmediatePropagation(); e.preventDefault(); }, { capture: true, once: true }); });
  adb('shell', 'input', 'tap', String(W / 2 | 0), String(H - 40)); await wait(700); const t = await page.evaluate(() => window.__toque); off = t ? { x: Math.round((W / 2 | 0) - t[0] * dpr), y: Math.round(H - 40 - t[1] * dpr) } : { x: 0, y: 0 }; if (off.x || off.y || !t) console.log('        la página empieza en ' + JSON.stringify(off) + (t ? '' : ' (el toque no llegó)'));
}
const T = {
  p: 'APP', lento: true,
  js: (fn, ...a) => page.evaluate(({ f, a }) => (0, eval)('(' + f + ')')(...a), { f: fn.toString(), a }),
  async tocar(x, y) { adb('shell', 'input', 'tap', String(Math.round(x * dpr + off.x)), String(Math.round(y * dpr + off.y))); },
  async deslizar(x1, y1, x2, y2, ms = 300) { adb('shell', 'input', 'swipe', ...[[x1, off.x], [y1, off.y], [x2, off.x], [y2, off.y]].map(([v, o]) => String(Math.round(v * dpr + o))), String(ms)); },
  cap: async n => foto('android-' + n, await device.screenshot()),
  async girar(ac) { adb('shell', 'settings', 'put', 'system', 'accelerometer_rotation', '0'); adb('shell', 'settings', 'put', 'system', 'user_rotation', ac ? '1' : '0'); await wait(2500); if (page) await medir(); },
  async abrir() { // desde su ícono, y la página de adentro
    adb('shell', 'am', 'start', '-W', '-n', PKG + '/.MainActivity'); const wv = await device.webView({ pkg: PKG }, { timeout: 90000 }); page = await wv.page(); page.setDefaultTimeout(60000); await page.waitForFunction(() => document.readyState === 'complete', null, { timeout: 90000 }); await medir();
  },
  async cerrar() { adb('shell', 'am', 'force-stop', PKG); await wait(1200); },
  async red(si) { adb('shell', 'cmd', 'connectivity', 'airplane-mode', si ? 'disable' : 'enable'); await wait(2500); },
  hoja: async () => /chooser|resolver|intentresolver|share/i.test(enfrente()),
  async cerrarHoja() { adb('shell', 'input', 'keyevent', '4'); await wait(1500); if (!enfrente().includes(PKG)) { adb('shell', 'input', 'keyevent', '4'); await wait(1500); } },
};

(async () => {
  [device] = await android.devices(); device.setDefaultTimeout(90000); await device.installApk(process.argv[2]); await T.girar(false);
  await req('APP-1', 'La app abre sin errores y a pantalla completa', async () => {
    await T.abrir(); await listo(T); await wait(3000); await T.cap('1-inicio'); const r = await T.js(() => ({ app: APP, w: innerWidth, h: innerHeight, sw: screen.width, sh: screen.height, dpr: devicePixelRatio, ua: navigator.userAgent, vw: VW, vh: VH, sec: isSecureContext, rtc: typeof RTCPeerConnection, errs: window.__errores || [] }));
    console.log('        ' + JSON.stringify(r)); await ligero(T); const viejo = Number((r.ua.match(/Chrome\/(\d+)/) || [])[1]) < 140; return r.app && !r.errs.length && (viejo ? r.sh - r.h < 60 : Math.abs(r.h - r.sh) < 3) && Math.abs(r.w - r.sw) < 3 || JSON.stringify(r.errs) + ' ' + r.w + 'x' + r.h + ' de ' + r.sw + 'x' + r.sh;
  });
  await pruebas(T);
  await req('APP-13', 'El botón Atrás pausa la partida, regresa de un menú y sale de la app en el inicio', async () => {
    const bad = [], atras = async () => { adb('shell', 'input', 'keyevent', '4'); await wait(1200); }; await inicio(T); await T.js(() => { setMode('time'); startPlay(); }); await espera(T, () => scene === 'play' && state.t > 0.5, 60000); await atras(); if (!(await espera(T, () => scene === 'pause', 6000))) bad.push('no pausa'); await inicio(T); await T.js(() => openScr('set')); await wait(800); await atras(); if (!(await espera(T, () => UI.scr === 'main', 6000))) bad.push('no regresa de Ajustes');
    await T.js(() => { location.href = 'c/index.html'; }); await espera(T, () => !!document.getElementById('s-code'), 20000); await atras(); if (!(await listo(T))) bad.push('no regresa del control'); await wait(800); await atras(); await wait(1200); if (enfrente().includes(PKG)) bad.push('en el inicio no sale: ' + enfrente()); return none(bad);
  });
  await fin();
})().catch(async e => { console.log('enfrente: ' + (() => { try { return enfrente(); } catch (er) { return String(er).slice(0, 100); } })()); console.error(e); try { await T.cap('error'); } catch (er) { /* sin pantalla */ } process.exit(2); });
