'use strict';
// La app de iPhone en el simulador, con toques de verdad (Appium). Uso: node app-iphone.js ruta/App.app
const { wait, req, none, foto, navegador, fin } = require('./app-comun');
const { execFileSync, spawn } = require('child_process');
const PKG = 'com.andresdlt.aplastaciudad', APPIUM = 'http://127.0.0.1:4723';
const sim = (...a) => execFileSync('xcrun', ['simctl', ...a], { encoding: 'utf8', maxBuffer: 1 << 26 }).trim();
let S = '', udid = '';
async function w3c(method, url, body) {
  const r = await fetch(APPIUM + url, { method, headers: { 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
  const j = await r.json(); if (j.value && j.value.error) throw new Error(j.value.error + ': ' + String(j.value.message).slice(0, 300)); return j.value;
}
const cmd = (m, u, b) => w3c(m, '/session/' + S + u, b);
const cap = async n => foto('iphone-' + n, Buffer.from(await cmd('GET', '/screenshot'), 'base64'));
const nativo = () => cmd('POST', '/context', { name: 'NATIVE_APP' });
async function web() { // la página de adentro
  for (let i = 0; i < 30; i++) { const c = (await cmd('GET', '/contexts')).find(x => /^WEBVIEW/.test(x)); if (c) { await cmd('POST', '/context', { name: c }); return; } await wait(1000); }
  throw new Error('no aparece la página de la app');
}
const js = (f, ...args) => cmd('POST', '/execute/sync', { script: 'return (' + f + ').apply(null, arguments)', args });

(async () => {
  const all = JSON.parse(sim('list', 'devices', 'available', '-j')).devices, phones = [];
  for (const rt of Object.keys(all).filter(k => /iOS/.test(k)).sort()) for (const d of all[rt]) if (/^iPhone/.test(d.name)) phones.push(Object.assign({ rt }, d));
  const pick = phones.reverse().find(d => /^iPhone \d+$/.test(d.name)) || phones[0]; if (!pick) throw new Error('esta máquina no trae ningún iPhone simulado');
  udid = pick.udid; console.log('iPhone simulado: ' + pick.name + ' · ' + pick.rt.split('.').pop());
  sim('boot', udid); sim('bootstatus', udid, '-b'); sim('install', udid, process.argv[2]);
  const ap = spawn('npx', ['appium', '--log-level', 'warn'], { stdio: ['ignore', 'pipe', 'pipe'] }); let log = ''; ap.stdout.on('data', d => { log += d; }); ap.stderr.on('data', d => { log += d; });
  for (let i = 0; i < 60; i++) { try { if ((await fetch(APPIUM + '/status')).ok) break; } catch (e) { /* todavía no */ } await wait(1000); }
  try {
    const v = await w3c('POST', '/session', { capabilities: { alwaysMatch: { platformName: 'iOS', 'appium:automationName': 'XCUITest', 'appium:udid': udid, 'appium:bundleId': PKG, 'appium:noReset': true, 'appium:newCommandTimeout': 600, 'appium:wdaLaunchTimeout': 600000, 'appium:wdaConnectionTimeout': 600000, 'appium:webviewConnectTimeout': 60000, 'appium:showXcodeLog': false } } });
    S = v.sessionId;
  } catch (e) { console.log('Appium no abrió: ' + e.message + '\n' + log.slice(-3000)); await foto('iphone-0-sin-appium', require('fs').readFileSync((sim('io', udid, 'screenshot', '/tmp/s.png'), '/tmp/s.png'))); ap.kill(); process.exit(2); }
  await req('APP-1', 'La app abre sin errores y a pantalla completa', async () => {
    await wait(6000); await cap('1-inicio'); await web();
    for (let i = 0; i < 60 && !(await js(() => !!window.game && !document.body.classList.contains('booting'))); i++) await wait(1000);
    const r = await js(() => ({ app: APP, w: innerWidth, h: innerHeight, sw: screen.width, sh: screen.height, dpr: devicePixelRatio, ua: navigator.userAgent, vw: VW, vh: VH, errs: window.__errores || [], sec: isSecureContext, rtc: typeof RTCPeerConnection }));
    console.log('        ' + JSON.stringify(r)); await nativo(); await cap('1-inicio-listo'); return r.app && !r.errs.length || JSON.stringify(r.errs);
  });
  await cmd('DELETE', ''); ap.kill(); await fin();
})().catch(e => { console.error(e); process.exit(2); });
