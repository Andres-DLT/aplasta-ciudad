'use strict';
// La app de Android en el simulador, con toques de verdad (adb). Uso: node app-android.js ruta/app-debug.apk
const { _android: android } = require('playwright');
const { wait, req, none, foto, navegador, fin } = require('./app-comun');
const { execFileSync } = require('child_process');
const PKG = 'com.andresdlt.aplastaciudad';
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 1 << 26 }).trim();
let device, page;

async function abrir() { // la app desde su ícono, y la página de adentro
  adb('shell', 'am', 'start', '-W', '-n', PKG + '/.MainActivity');
  const wv = await device.webView({ pkg: PKG }, { timeout: 90000 }); page = await wv.page();
  await page.waitForFunction(() => window.game && !document.body.classList.contains('booting'), null, { timeout: 90000 });
}
const cerrar = async () => { adb('shell', 'am', 'force-stop', PKG); await wait(800); };
const cap = async n => foto('android-' + n, await device.screenshot());
const scale = () => page.evaluate(() => devicePixelRatio);
// de un punto de la página al punto de la pantalla: la app usa la pantalla completa
async function tocar(x, y) { const k = await scale(); adb('shell', 'input', 'tap', String(Math.round(x * k)), String(Math.round(y * k))); }
async function deslizar(x1, y1, x2, y2, ms = 350) { const k = await scale(); adb('shell', 'input', 'swipe', ...[x1, y1, x2, y2].map(v => String(Math.round(v * k))), String(ms)); }

(async () => {
  [device] = await android.devices(); device.setDefaultTimeout(90000);
  await device.installApk(process.argv[2]);
  await req('APP-1', 'La app abre sin errores y a pantalla completa', async () => {
    await abrir(); await wait(3000); await cap('1-inicio');
    const r = await page.evaluate(() => ({ app: APP, w: innerWidth, h: innerHeight, sw: screen.width, sh: screen.height, dpr: devicePixelRatio, ua: navigator.userAgent, vw: VW, vh: VH, errs: window.__errores || [], sec: isSecureContext, rtc: typeof RTCPeerConnection }));
    console.log('        ' + JSON.stringify(r)); return r.app && Math.abs(r.h - r.sh) < 3 && !r.errs.length || JSON.stringify(r.errs) + ' ' + r.h + ' de ' + r.sh;
  });
  await fin();
})().catch(e => { console.error(e); process.exit(2); });
