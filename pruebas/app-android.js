'use strict';
// La app de Android en el simulador, con toques de verdad (adb). Uso: node app-android.js ruta/app-debug.apk
const { wait, req, none, foto, fin, pruebas, listo, ligero, espera, inicio, gancho } = require('./app-comun');
const { execFileSync } = require('child_process'), http = require('http'), WS = require('ws');
const PKG = 'com.andresdlt.aplastaciudad', PUERTO = 9333;
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 1 << 26, timeout: 90000 }).trim();
const T0 = Date.now(), dice = s => console.log('        [' + Math.round((Date.now() - T0) / 1000) + ' s] ' + s);
const enfrente = () => (adb('shell', 'dumpsys', 'window').match(/mCurrentFocus=.*/) || [''])[0];
let dpr = 1, off = { x: 0, y: 0 }, ws = null, n = 0; const wants = new Map();
// lo último que dijo la página (errores, conexiones con los servidores), para cuando algo falla
const dicho = [], apunta = s => { dicho.push('[' + Math.round((Date.now() - T0) / 1000) + ' s] ' + s.replace(/apikey=[^& ]+/, 'apikey=…').slice(0, 260)); if (dicho.length > 60) dicho.shift(); }, sockets = new Map();
function evento(m, p) {
  if (m === 'Runtime.consoleAPICalled' && /error|warning|assert/.test(p.type)) apunta(p.type + ': ' + p.args.map(a => a.value || a.preview && a.preview.properties.map(x => x.name + '=' + x.value).join(',') || a.description || '').join(' ')); else if (m === 'Log.entryAdded') apunta('aviso: ' + p.entry.text + ' ' + (p.entry.url || '')); else if (m === 'Runtime.exceptionThrown') apunta('error: ' + (p.exceptionDetails.exception && p.exceptionDetails.exception.description || p.exceptionDetails.text));
  else if (m === 'Network.webSocketCreated') { sockets.set(p.requestId, p.url.replace(/^wss?:\/\/([^/]+).*/, '$1')); apunta('abre ' + sockets.get(p.requestId)); } else if (m === 'Network.webSocketHandshakeResponseReceived') apunta('contesta ' + sockets.get(p.requestId) + ' ' + p.response.status); else if (m === 'Network.webSocketFrameError') apunta('falla ' + sockets.get(p.requestId) + ' ' + p.errorMessage); else if (m === 'Network.webSocketClosed') apunta('cierra ' + sockets.get(p.requestId));
}

// ---- la página de adentro, por el puerto de depuración que abre la app de prueba
const lista = () => new Promise((ok, no) => { const q = http.get({ host: '127.0.0.1', port: PUERTO, path: '/json', timeout: 8000 }, r => { let t = ''; r.on('data', d => { t += d; }); r.on('end', () => { try { ok(JSON.parse(t)); } catch (e) { no(e); } }); }); q.on('error', no); q.on('timeout', () => q.destroy(new Error('no contesta'))); });
async function conectar() {
  if (ws) { ws.removeAllListeners(); ws.on('error', () => {}); ws.terminate(); ws = null; } let why = '';
  for (let i = 0; i < 60; i++) {
    try {
      const pid = adb('shell', 'pidof', PKG).split(/\s+/)[0]; adb('forward', 'tcp:' + PUERTO, 'localabstract:webview_devtools_remote_' + pid); const p = (await lista()).find(x => x.type === 'page' && x.webSocketDebuggerUrl); if (!p) throw new Error('todavía no hay página');
      ws = await new Promise((ok, no) => { const w = new WS(p.webSocketDebuggerUrl, { perMessageDeflate: false }); w.on('open', () => ok(w)); w.on('error', no); }); ws.on('message', m => { const j = JSON.parse(m); if (j.method) evento(j.method, j.params); else if (wants.has(j.id)) { wants.get(j.id)(j); wants.delete(j.id); } }); const este = ws; ws.on('error', () => {}); ws.on('close', () => { if (ws === este) { ws = null; apunta('la app se cerró'); for (const f of wants.values()) f({ error: { message: 'la app se cerró' } }); wants.clear(); } }); for (const d of ['Runtime', 'Log', 'Network']) await pide(d + '.enable', {}, 20000); return;
    } catch (e) { why = String(e.message || e).slice(0, 200); await wait(1500); }
  } throw new Error('no contesta la página: ' + why);
}
function pide(method, params, ms = 60000) { return new Promise((ok, no) => { const id = ++n, t = setTimeout(() => { wants.delete(id); no(new Error('la página no contestó en ' + ms / 1000 + ' s')); }, ms); wants.set(id, j => { clearTimeout(t); if (j.error) no(new Error(j.error.message)); else ok(j.result); }); if (!ws) { clearTimeout(t); wants.delete(id); no(new Error('la app no está abierta')); return; } try { ws.send(JSON.stringify({ id, method, params })); } catch (e) { clearTimeout(t); wants.delete(id); no(e); } }); }

// dónde empieza la página en la pantalla (con un navegador interno viejo, Android la deja debajo de la cámara): se toca un punto y se lee dónde cayó
async function medir() {
  dpr = await T.js(() => devicePixelRatio); const [w, h] = (adb('shell', 'wm', 'size').match(/Override size: (\d+)x(\d+)/) || adb('shell', 'wm', 'size').match(/(\d+)x(\d+)/)).slice(1).map(Number), ac = await T.js(() => innerWidth > innerHeight), W = ac ? Math.max(w, h) : Math.min(w, h), H = ac ? Math.min(w, h) : Math.max(w, h);
  await T.js(() => { window.__toque = null; const no = e => { e.stopImmediatePropagation(); e.preventDefault(); }; addEventListener('pointerdown', e => { window.__toque = [e.clientX, e.clientY]; no(e); }, { capture: true, once: true }); addEventListener('click', no, { capture: true, once: true }); setTimeout(() => removeEventListener('click', no, true), 3000); });
  adb('shell', 'input', 'tap', String(W / 2 | 0), String(H - 24)); const t = await espera(T, () => window.__toque, 15000); off = t ? { x: Math.round((W / 2 | 0) - t[0] * dpr), y: Math.round(H - 24 - t[1] * dpr) } : { x: 0, y: 0 }; dice('la página mide ' + dpr + ' por punto y empieza en ' + off.x + ',' + off.y + (t ? '' : ' (el toque no llegó)')); await wait(500);
}
const T = {
  p: 'APP', lento: true,
  async js(fn, ...a) { const r = await pide('Runtime.evaluate', { expression: '(' + fn + ')(' + a.map(x => JSON.stringify(x)).join(',') + ')', awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception && r.exceptionDetails.exception.description || r.exceptionDetails.text).split('\n')[0]); return r.result.value; },
  async tocar(x, y) { adb('shell', 'input', 'tap', String(Math.round(x * dpr + off.x)), String(Math.round(y * dpr + off.y))); },
  async deslizar(x1, y1, x2, y2, ms = 300) { adb('shell', 'input', 'swipe', ...[[x1, off.x], [y1, off.y], [x2, off.x], [y2, off.y]].map(([v, o]) => String(Math.round(v * dpr + o))), String(ms)); },
  cap: async s => { const b = execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1 << 26, timeout: 60000 }), i = b.indexOf(Buffer.from([0x89, 0x50, 0x4e, 0x47])); if (i < 0) { console.log('sin captura: ' + b.subarray(0, 200)); return; } await foto('android-' + s, b.subarray(i)); },   // Android puede anteponer un aviso
  async girar(ac) { adb('shell', 'settings', 'put', 'system', 'accelerometer_rotation', '0'); adb('shell', 'settings', 'put', 'system', 'user_rotation', ac ? '1' : '0'); await wait(2500); if (ws) await medir(); },
  async abrir() { adb('shell', 'am', 'start', '-W', '-n', PKG + '/.MainActivity'); await conectar(); if (!(await listo(T, 180000))) throw new Error('el juego no termina de abrir'); await medir(); },   // desde su ícono
  async cerrar() { adb('shell', 'input', 'keyevent', '3'); await wait(3500); adb('shell', 'am', 'force-stop', PKG); await wait(1200); },   // como una persona: primero al inicio del teléfono (ahí guarda), luego se cierra
  async red(si) { adb('shell', 'cmd', 'connectivity', 'airplane-mode', si ? 'disable' : 'enable'); await wait(2500); },
  hoja: async () => /chooser|resolver|intentresolver|share/i.test(enfrente()),
  async antes() { dicho.length = 0; if (!ws || !enfrente().includes(PKG)) { dice('la app no estaba enfrente (' + enfrente() + '): se abre otra vez'); await T.cerrar(); await T.abrir(); await ligero(T); } },
  async alFallar() { console.log('        enfrente: ' + enfrente() + '\n        ' + dicho.slice(-25).join('\n        ')); const x = adb('shell', 'dumpsys', 'activity', 'exit-info', PKG).split('\n').filter(l => /timestamp=|reason=|description=/.test(l)).slice(0, 6).map(l => l.trim()).join(' · '); console.log('        últimos cierres: ' + x.slice(0, 700)); },
  async cerrarHoja() { for (let i = 0; i < 5; i++) { const f = enfrente(); if (f.includes(PKG)) return; if (await T.hoja()) adb('shell', 'input', 'keyevent', '4'); await wait(1800); } },   // Atrás solo con la hoja enfrente: sin ella, la app se iría al fondo
};

(async () => {
  dice(adb('devices').split('\n').slice(1).join(' ')); console.log(adb('install', '-r', '-g', process.argv[2])); await T.girar(false); dice('instalada');
  await req('APP-1', 'La app abre sin errores y a pantalla completa', async () => {
    await T.abrir(); await wait(4000); await T.cap('1-inicio'); const r = await T.js(() => ({ app: APP, w: innerWidth, h: innerHeight, sw: screen.width, sh: screen.height, dpr: devicePixelRatio, ua: navigator.userAgent, vw: VW, vh: VH, sec: isSecureContext, rtc: typeof RTCPeerConnection, isla: safeInsets(), errs: window.__errores || [] }));
    dice(JSON.stringify(r)); await ligero(T); const viejo = Number((r.ua.match(/Chrome\/(\d+)/) || [])[1]) < 140; return r.app && !r.errs.length && (viejo ? r.sh - r.h < 60 : Math.abs(r.h - r.sh) < 3) && Math.abs(r.w - r.sw) < 3 || JSON.stringify(r.errs) + ' ' + r.w + 'x' + r.h + ' de ' + r.sw + 'x' + r.sh;
  });
  if (!ws) { console.log('enfrente: ' + enfrente()); await T.cap('error'); process.exit(2); }
  gancho(T);
  await pruebas(T);
  await req('APP-13', 'El botón Atrás pausa la partida, regresa de un menú y sale de la app en el inicio', async () => {
    const bad = [], atras = async () => { adb('shell', 'input', 'keyevent', '4'); await wait(1200); }; await inicio(T); await T.js(() => { setMode('time'); startPlay(); }); await espera(T, () => scene === 'play' && state.t > 0.5, 60000); await atras(); if (!(await espera(T, () => scene === 'pause', 8000))) bad.push('no pausa'); await inicio(T); await T.js(() => openScr('set')); await wait(800); await atras(); if (!(await espera(T, () => UI.scr === 'main', 8000))) bad.push('no regresa de Ajustes');
    await T.js(() => { location.href = 'c/index.html'; }); await espera(T, () => !!document.getElementById('s-code'), 20000); await wait(800); let sale = 0; for (let i = 0; i < 3 && !sale; i++) { await atras(); sale = await espera(T, () => !!window.game, 12000); } if (!sale || !(await listo(T))) bad.push('no regresa del control');   // el primer Atrás cierra el teclado, si salió await wait(1500); await atras(); await wait(2000); if (enfrente().includes(PKG)) bad.push('en el inicio no sale: ' + enfrente()); return none(bad);
  });
  await fin();
})().catch(async e => { console.error(e); try { console.log('enfrente: ' + enfrente()); await T.cap('error'); } catch (er) { /* sin pantalla */ } process.exit(2); });
