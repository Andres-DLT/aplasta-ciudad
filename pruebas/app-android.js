'use strict';
// La app de Android en el simulador, con toques de verdad (adb). Uso: node app-android.js ruta/app-debug.apk
const { _android: android } = require('playwright');
const { wait, req, none, foto, fin, pruebas, listo, ligero, espera, inicio } = require('./app-comun');
const { execFileSync } = require('child_process');
const PKG = 'com.andresdlt.aplastaciudad';
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 1 << 26, timeout: 60000 }).trim();
let device, page, dpr = 1;
const enfrente = () => (adb('shell', 'dumpsys', 'window').match(/mCurrentFocus=.*/) || [''])[0];

const T = {
  p: 'APP',
  js: (fn, ...a) => page.evaluate(({ f, a }) => (0, eval)('(' + f + ')')(...a), { f: fn.toString(), a }),
  async tocar(x, y) { adb('shell', 'input', 'tap', String(Math.round(x * dpr)), String(Math.round(y * dpr))); },
  async deslizar(x1, y1, x2, y2, ms = 300) { adb('shell', 'input', 'swipe', ...[x1, y1, x2, y2].map(v => String(Math.round(v * dpr))), String(ms)); },
  cap: async n => foto('android-' + n, await device.screenshot()),
  async girar(ac) { adb('shell', 'settings', 'put', 'system', 'accelerometer_rotation', '0'); adb('shell', 'settings', 'put', 'system', 'user_rotation', ac ? '1' : '0'); await wait(1500); },
  async abrir() { // desde su ícono, y la página de adentro
    adb('shell', 'am', 'start', '-W', '-n', PKG + '/.MainActivity'); const wv = await device.webView({ pkg: PKG }, { timeout: 90000 }); page = await wv.page(); page.setDefaultTimeout(60000); await page.waitForFunction(() => document.readyState === 'complete', null, { timeout: 90000 }); dpr = await page.evaluate(() => devicePixelRatio);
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
    console.log('        ' + JSON.stringify(r)); await ligero(T); return r.app && !r.errs.length && Math.abs(r.h - r.sh) < 3 && Math.abs(r.w - r.sw) < 3 || JSON.stringify(r.errs) + ' ' + r.w + 'x' + r.h + ' de ' + r.sw + 'x' + r.sh;
  });
  await pruebas(T);
  await req('APP-13', 'El botón Atrás pausa la partida, regresa de un menú y sale de la app en el inicio', async () => {
    const bad = [], atras = async () => { adb('shell', 'input', 'keyevent', '4'); await wait(1200); }; await inicio(T); await T.js(() => { setMode('time'); startPlay(); }); await espera(T, () => scene === 'play' && state.t > 0.5, 60000); await atras(); if (!(await espera(T, () => scene === 'pause', 6000))) bad.push('no pausa'); await inicio(T); await T.js(() => openScr('set')); await wait(800); await atras(); if (!(await espera(T, () => UI.scr === 'main', 6000))) bad.push('no regresa de Ajustes');
    await T.js(() => { location.href = 'c/index.html'; }); await espera(T, () => !!document.getElementById('s-code'), 20000); await atras(); if (!(await listo(T))) bad.push('no regresa del control'); await wait(800); await atras(); await wait(1200); if (enfrente().includes(PKG)) bad.push('en el inicio no sale: ' + enfrente()); return none(bad);
  });
  await fin();
})().catch(async e => { console.error(e); try { await T.cap('error'); } catch (er) { /* sin pantalla */ } process.exit(2); });
