'use strict';
// La especificación del juego como pruebas: cada requisito tiene un identificador, y pasa o falla corriendo el juego
// en un navegador. Uso: npm install && npm test   (o: node espec.js JUE LIN  para solo esas áreas)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), PORT = Number(process.env.PUERTO) || 8780, MQ = PORT + 1, RT = PORT + 2;
const URL0 = 'http://localhost:' + PORT + '/', BROKER = 'rt=' + encodeURIComponent('ws://localhost:' + RT) + '&broker=' + encodeURIComponent('ws://localhost:' + MQ);   // el servidor de salas y el de reserva, en esta máquina
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', ttf: 'font/ttf', webmanifest: 'application/manifest+json', json: 'application/json', svg: 'image/svg+xml' };
const wait = ms => new Promise(r => setTimeout(r, ms));
const slow = p => p.evaluate(() => { const d = drawFrame; let k = 0; drawFrame = () => { if (++k % 12 === 0) d(); }; });   // sin tarjeta gráfica el dibujo se come la prueba: menos cuadros
const only = process.argv.slice(2).filter(a => !a.startsWith('-')), results = [];
let browser, server, mq, rt; const pasa = { rt: [], mq: [] };   // lo que pasó por cada servidor

function serve() {
  server = http.createServer((q, r) => {
    let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html';
    const p = path.join(ROOT, f); if (!p.startsWith(ROOT)) { r.writeHead(403); r.end(); return; }
    fs.readFile(p, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPES[p.split('.').pop()] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(e ? '' : d); });
  });
  return new Promise(ok => server.listen(PORT, ok));
}
function salasUp() { // el servidor de salas del juego: un canal de Supabase Realtime, lo justo para que dos se encuentren
  const WS = require('ws'), rooms = new Map(); rt = new WS.Server({ port: RT });
  rt.on('connection', c => { let T = ''; c.on('message', b => {
    const m = JSON.parse(b), back = (o, topic) => c.send(JSON.stringify({ event: 'phx_reply', topic, ref: m.ref, payload: { status: 'ok', response: o } }));
    if (m.event === 'phx_join') { T = m.topic; if (!rooms.has(T)) rooms.set(T, new Set()); rooms.get(T).add(c); back({ postgres_changes: [] }, T); }
    else if (m.event === 'heartbeat') back({}, 'phoenix');
    else if (m.event === 'broadcast') { pasa.rt.push({ at: Date.now(), s: m.payload.payload.s }); for (const o of rooms.get(T) || []) if (o !== c) o.send(JSON.stringify({ event: 'broadcast', topic: T, ref: null, payload: m.payload })); }
  }); c.on('close', () => rooms.has(T) && rooms.get(T).delete(c)); });
}
function brokerUp() { // los de reserva: un servidor MQTT en esta máquina, en lugar de los públicos
  salasUp(); const aedes = require('aedes')(), h = http.createServer(), WS = require('ws');
  new WS.Server({ server: h, handleProtocols: () => 'mqtt' }).on('connection', (c, r) => aedes.handle(WS.createWebSocketStream(c), r));
  aedes.on('publish', (k, c) => { if (c) pasa.mq.push({ at: Date.now(), s: String(k.payload) }); }); mq = h; return new Promise(ok => h.listen(MQ, ok));
}
const launch = () => chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
async function open(q = '', o = {}) {
  const ctx = o.ctx || await browser.newContext({ viewport: o.vp || { width: 844, height: 390 }, isMobile: !!o.touch, hasTouch: !!o.touch, serviceWorkers: o.sw ? 'allow' : 'block', locale: o.locale || 'es-MX' });
  if (o.init) await ctx.addInitScript(o.init);
  for (const f in o.con || {}) await ctx.route('**/' + f, r => r.fulfill({ contentType: 'text/javascript', body: o.con[f](fs.readFileSync(path.join(ROOT, f), 'utf8')) }));   // con otra versión de un archivo
  const p = await ctx.newPage(); p.errs = [];
  p.on('pageerror', e => p.errs.push(String(e).slice(0, 200)));
  await p.goto(URL0 + (o.page || 'index.html') + '?' + q, { waitUntil: 'load' });
  if (!o.page) await p.waitForFunction(() => window.game && !document.body.classList.contains('booting'), null, { timeout: 60000 });
  p.shut = () => ctx.close(); return p;
}
const hand = (q, o) => open('manual=1&render=cheap&' + q, o);   // el juego avanza solo cuando la prueba lo pide
async function req(id, text, fn) {
  if (only.length && !only.some(a => id.startsWith(a))) return;
  const t0 = Date.now(); let r;
  try { r = await fn(); } catch (e) { r = 'la prueba no terminó: ' + String(e).split('\n')[0].slice(0, 200); }
  const ok = r === true || r === undefined; results.push({ id, text, ok, why: ok ? '' : String(r) });
  console.log((ok ? 'pasa  ' : 'FALLA ') + id + '  ' + text + (ok ? '' : '\n        → ' + r) + '  (' + Math.round((Date.now() - t0) / 100) / 10 + ' s)');
}
const none = a => !a.length || a.slice(0, 6).join(' · ') + (a.length > 6 ? ' · y ' + (a.length - 6) + ' más' : '');

const HUELLA = '3:k94p02.ako3dq';   // LIN-8: la versión de la sala y la huella de sus dos partidas
const CITIES = ['cdmx', 'nyc', 'tokyo', 'paris', 'rio', 'cairo'];
const PHONES = [[844, 390], [667, 375], [667, 280], [568, 320], [800, 304], [915, 412], [390, 844], [360, 640], [320, 568], [1024, 768]];

async function main() {
  await serve(); await brokerUp(); browser = await launch();

  // ---- ARR: abrir el juego
  await req('ARR-1', 'Abre sin errores en teléfono, tableta y computadora', async () => {
    const bad = []; for (const [w, h] of [[844, 390], [390, 844], [1024, 768], [1440, 900]]) { const p = await open('', { vp: { width: w, height: h }, touch: w < 1100 }); await wait(800); if (p.errs.length) bad.push(w + 'x' + h + ': ' + p.errs[0]); await p.shut(); } return none(bad);
  });
  await req('ARR-2', 'La imagen no cambia de tamaño después de aparecer', async () => {
    const p = await open('', { touch: true }), s = () => p.evaluate(() => VW + 'x' + VH + document.getElementById('stage').style.cssText), a = await s(); await wait(2500); const b = await s(); await p.shut(); return a === b || a + ' → ' + b;
  });
  await req('ARR-3', 'Los menús arrancan en modo noche aunque se haya guardado el de día', async () => {
    const p = await open('', { init: () => localStorage.setItem('aplasta-ciudad-colores', '{"pal":"mar","night":false}') }), r = await p.evaluate(() => THEME.night && THEME.pal === 'mar'); await p.shut(); return r;
  });
  await req('ARR-4', 'Datos guardados dañados no impiden abrir', async () => {
    const p = await open('', { init: () => { for (const k of ['aplasta-ciudad-colores', 'aplasta-ciudad-campana', 'aplasta-ciudad-top5', 'aplasta-ciudad-top5-campana', 'aplasta-ciudad-2j', 'aplasta-ciudad-monstruo', 'aplasta-ciudad-mode', 'aplasta-ciudad-sonido', 'aplasta-ciudad-postales', 'aplasta-ciudad-idioma']) localStorage.setItem(k, '{"roto":[1,'); } });
    const r = await p.evaluate(() => { startPlay(); game.step(5, true); openScr; return scene; }); const e = p.errs; await p.shut(); return r === 'play' && !e.length || r + ' ' + e[0];
  });
  await req('ARR-5', 'Sin permiso para guardar en el navegador, el juego funciona', async () => {
    const p = await open('', { init: () => { Object.defineProperty(window, 'localStorage', { get() { throw new Error('bloqueado'); } }); Object.defineProperty(window, 'sessionStorage', { get() { throw new Error('bloqueado'); } }); } });
    const r = await p.evaluate(() => { setMode('time'); startPlay(); game.step(30, true); scene = 'pause'; game.step(3, true); toTitle(); openScr('set'); game.step(3, true); return scene; }); const e = p.errs; await p.shut(); return r === 'title' && !e.length || e[0];
  });
  await req('ARR-6', 'Instalado, abre y juega sin internet', async () => {
    const p = await open('', { sw: true }); await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForFunction(async () => { for (const k of await caches.keys()) if ((await (await caches.open(k)).keys()).length > 40) return true; return false; }, null, { timeout: 30000 });
    await p.context().setOffline(true); await p.reload({ waitUntil: 'load' }); await p.waitForFunction(() => window.game, null, { timeout: 30000 });
    const r = await p.evaluate(() => { startPlay(); game.step(5, true); return scene; }); const e = p.errs; await p.shut(); return r === 'play' && !e.length || e[0] || r;
  });

  await req('ARR-7', 'Nada queda tapado por la isla o la muesca del teléfono, parado o acostado', async () => {
    const bad = []; for (const [w, h, safe, isla] of [[402, 874, '0,0,62,34', [[138, 11, 264, 48]]], [874, 402, '62,62,0,21', [[11, 138, 48, 264], [826, 138, 863, 264]]]]) { const p = await open('render=cheap&lang=es&safe=' + safe, { vp: { width: w, height: h }, touch: true }); await slow(p); await p.evaluate(() => { DUI.hintOff = true; TUT.done = true; tipRounds = 3; });
      for (const s of ['main', 'mode', 'mon', 'set', 'mods', 'friends', 'play', 'pause']) { await p.evaluate(s => { if (s === 'play') { while (UI.from.length) goBack(); setMode('time'); startPlay(); } else if (s === 'pause') scene = 'pause'; else { while (UI.from.length) goBack(); if (s === 'mode' || s === 'mon') openScr('pick', { what: s }); else if (s !== 'main') openScr(s); } }, s); await wait(450);
        bad.push(...(await p.evaluate(([isla, donde]) => [...document.querySelectorAll('#dui button, #dui .logo, #dui header b, #dui h3, #touch button, #tlist button')].filter(e => { const r = e.getBoundingClientRect(); if (!r.width || getComputedStyle(e).visibility === 'hidden') return false; const g = document.createRange(); g.selectNodeContents(e); const q = e.matches('.logo') ? g.getBoundingClientRect() : r; return isla.some(i => q.left < i[2] && q.right > i[0] && q.top < i[3] && q.bottom > i[1]); }).map(e => donde + ': ' + (e.textContent.trim().slice(0, 20) || e.id)), [isla, s + (w > h ? ' acostado' : ' parado')]))); }
      await p.shut(); } return none(bad);
  });
  await req('ARR-8', 'Si el teléfono avisa tarde dónde está su cámara, la página se acomoda sola', async () => {
    const p = await open('lang=es&render=cheap', { vp: { width: 402, height: 874 }, touch: true }), lee = () => p.evaluate(() => [Math.round(stage.getBoundingClientRect().top), document.body.style.getPropertyValue('--st')]); await wait(600); const a = await lee(); await p.evaluate(() => { safeInsets = () => [0, 0, 62, 34]; }); const ok = await p.waitForFunction(() => document.body.style.getPropertyValue('--st') === '62px', null, { timeout: 15000 }).then(() => true, () => false), b = await lee(); await p.shut(); return ok && b[0] >= 62 && b[0] > a[0] || JSON.stringify([a, b]);
  });

  // ---- MEN: los menús
  const SCREENS = ['main', 'mode', 'mon', 'set', 'friends', 'net', 'controls', 'records', 'mods', 'install', 'postales'];
  const goto = (p, s) => p.evaluate(s => { while (UI.from.length) goBack(); if (s === 'mode' || s === 'mon') openScr('pick', { what: s }); else if (s !== 'main') openScr(s); }, s);
  await req('MEN-1', 'Cada pantalla abre y Atrás regresa a la anterior', async () => {
    const p = await open('', { touch: true }), bad = []; for (const s of SCREENS.slice(1)) { await goto(p, s); await wait(350); const a = await p.evaluate(() => { const x = UI.scr; goBack(); return x; }); await wait(200); const b = await p.evaluate(() => UI.scr); if (a === 'main' || b !== 'main') bad.push(s + ': ' + a + ' → ' + b); } bad.push(...p.errs); await p.shut(); return none(bad);
  });
  await req('MEN-2', 'Nada se sale de su botón ni de la pantalla, en los dos idiomas', async () => {
    const bad = []; for (const [w, h] of [[320, 568], [390, 844], [667, 280], [844, 390]]) for (const lang of ['es', 'en']) {
      const p = await open('render=cheap&lang=' + lang, { vp: { width: w, height: h }, touch: true }); await slow(p); await p.evaluate(() => { DUI.hintOff = true; setMode('time'); });
      for (const s of ['main', 'mode', 'mon', 'set', 'mods', 'install', 'postales']) { await goto(p, s); await wait(260); bad.push(...(await p.evaluate(() => [...document.querySelectorAll('#dui button, #dui .row, #dui h3')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (e.scrollWidth > e.clientWidth + 2 || r.right > innerWidth + 1 || r.left < -1); }).map(e => e.textContent.trim().slice(0, 24)))).map(x => w + 'x' + h + ' ' + lang + ' ' + s + ': ' + x)); }
      await p.shut(); } return none([...new Set(bad)]);
  });
  await req('MEN-3', 'Las listas largas se deslizan con el dedo hasta el final', async () => {
    const p = await open('render=cheap', { vp: { width: 667, height: 331 }, touch: true }), c = await p.context().newCDPSession(p), bad = []; await slow(p);
    for (const s of ['mode', 'set', 'mods', 'install']) { await p.evaluate(() => setMode('time')); await goto(p, s); await wait(500);
      const box = () => p.evaluate(() => { const e = document.querySelector('#dui .sheet .scr, #dui .page .body'); const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, t: r.top, b: r.bottom, top: e.scrollTop, max: e.scrollHeight - e.clientHeight }; });
      let b = await box(); for (let k = 0; k < 14 && b.top < b.max - 3; k++) { await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: b.x, y: b.b - 14 }] }); for (let i = 1; i <= 8; i++) { await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: b.x, y: b.b - 14 - (b.b - b.t - 28) * i / 8 }] }); await wait(12); } await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await wait(250); b = await box(); }
      if (b.top < b.max - 3) bad.push(s + ' se queda en ' + Math.round(b.top) + ' de ' + b.max); }
    await p.shut(); return none(bad);
  });
  await req('MEN-4', 'Las ciudades salen con su nombre, nunca con un número', async () => {
    const p = await hand('mode=time&lang=es'), bad = await p.evaluate(() => { const seen = [], t0 = text5, f0 = textFx; text5 = (g, s, ...a) => { seen.push(String(s)); return t0(g, s, ...a); }; textFx = (g, s, ...a) => { seen.push(String(s)); return f0(g, s, ...a); };
      const out = []; for (const c of REAL_CITIES) { cityNum = c.num; reset(); scene = 'play'; game.step(3, true); state.score = 900; addTop(state); HX.why = 'time'; scene = 'over'; game.step(3, true); scene = 'results'; game.step(3, true); scene = 'title'; UI.scr = 'records'; game.step(3, true); UI.scr = 'main'; game.step(2, true); const h = document.querySelector('#dui'); if (h) seen.push(h.textContent); for (const s of seen) if (new RegExp('(^|\\D)' + c.num + '(\\D|$)').test(s)) out.push(c.key + ': ' + s.slice(0, 60)); seen.length = 0; } return [...new Set(out)]; }); await p.shut(); return none(bad);
  });
  await req('MEN-5', 'En inglés no quedan textos en español', async () => {
    const p = await hand('mode=time&lang=en', { touch: true }), bad = await p.evaluate(() => { const raw = new Set(), t0 = text5, f0 = textFx; const keep = s => { s = tr(String(s)); raw.add(s); }; text5 = (g, s, ...a) => { keep(s); return t0(g, s, ...a); }; textFx = (g, s, ...a) => { keep(s); return f0(g, s, ...a); };
      const html = () => { const d = document.querySelector('#dui'); if (d) for (const e of d.querySelectorAll('b, small, button, .sub, h3, .goal')) if (!e.children.length) raw.add(e.textContent.trim()); };
      for (const s of ['main', 'set', 'friends', 'net', 'controls', 'records', 'mods']) { scene = 'title'; UI.from = []; UI.scr = s; UI.key = ''; for (let i = 0; i < 4; i++) { game.step(2, true); if (UI.items.length) UI.sel = i % UI.items.length; } html(); }
      for (const m of ['campaign', 'time', 'free', 'daily', 'coop', 'vs']) { setMode(m); reset(); scene = 'play'; game.step(4, true); if (m === 'vs') for (const x of ['¡COMBO!', '¡CORTADO!', '¡CHOQUE!', '¡FRENADO!', '¡CONGELADO!', '¡HIELO ROTO!', '¡SIN PODER!', '¡LLAVE!', '¡JONRÓN!', '¡RAYO LISTO!', 'CONGELADO', 'ATURDIDO', 'SIN PODER', 'ARDIENDO', 'LENTO']) keep(x); scene = 'pause'; game.step(3, true); html(); HX.why = 'time'; scene = 'over'; game.step(3, true); html(); if (PL.round) PL.round.winner = 0; scene = 'results'; game.step(3, true); }
      for (const k of [...MON_ORDER, ...PARODY_ORDER]) { keep(MON[k].name); keep(MON[k].spName); keep(MON[k].spLong); keep(MON[k].line); }
      const ES = /(^|[^\p{L}])(el|la|los|las|de|del|con|para|tu|una|ciudad|jugador|jugar|golpe|sala|nivel|edificios|rayo|y)(?![\p{L}])|[ñ¿¡]/iu, OK = /La Ciudad|Aplasta|Peña|Rio de Janeiro|Español|El Cairo|de Triomphe|LA CAPITAL|la Luz/i;
      return [...raw].filter(s => ES.test(s) && !OK.test(s)).map(s => s.slice(0, 70)); }); await p.shut(); return none(bad);
  });
  await req('MEN-6', 'Todo se puede usar solo con el teclado', async () => {
    const p = await open('render=cheap', { vp: { width: 1280, height: 720 } }); await slow(p); await p.evaluate(() => { DUI.hintOff = true; }); const bad = [];
    await p.keyboard.press('Enter'); await wait(500); if (await p.evaluate(() => scene) !== 'play') bad.push('Enter no empieza'); await p.keyboard.press('Escape'); await wait(500); if (await p.evaluate(() => scene) !== 'pause') bad.push('Esc no pausa');
    await p.keyboard.press('Escape'); await wait(400); if (await p.evaluate(() => scene) !== 'play') bad.push('Esc no sigue'); await p.evaluate(() => toTitle()); await wait(500);
    for (const s of ['mode', 'set']) { await goto(p, s); await wait(400); const n = await p.evaluate(() => document.querySelectorAll('#dui .sheet [data-a], #dui .page [data-a]').length), at = () => p.evaluate(() => { const f = document.querySelector('#dui .f'); return f ? f.textContent.trim().slice(0, 30) : ''; }), seen = new Set([await at()]); for (let i = 0; i < n * 2 + 6; i++) { await p.keyboard.press(i % 3 === 2 ? 'ArrowRight' : 'ArrowDown'); const t0 = await p.evaluate(() => uiT); await p.waitForFunction(t => uiT > t + 0.05, t0, { timeout: 5000 }); seen.add(await at()); } if (s === 'mode' && ![...seen].some(x => /Libre/.test(x))) bad.push('en la lista de modos el foco se queda en: ' + [...seen].join(', ')); if (seen.size < 5) bad.push(s + ': el foco solo llega a ' + seen.size); await p.keyboard.press('Escape'); await wait(300); if (await p.evaluate(() => UI.scr) !== 'main') bad.push(s + ': Esc no vuelve'); }
    bad.push(...p.errs); await p.shut(); return none(bad);
  });
  await req('MEN-7', 'Los botones de los menús miden al menos 36 px de alto para el dedo', async () => {
    const bad = []; for (const [w, h] of [[390, 844], [667, 331]]) { const p = await open('render=cheap', { vp: { width: w, height: h }, touch: true }); await slow(p); await p.evaluate(() => { DUI.hintOff = true; setMode('time'); }); for (const s of ['main', 'mode', 'mon', 'set', 'mods']) { await goto(p, s); await wait(260); bad.push(...(await p.evaluate(() => [...document.querySelectorAll('#dui button[data-a]')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height < 36; }).map(e => e.textContent.trim().slice(0, 20) + ' ' + Math.round(e.getBoundingClientRect().height) + ' px'))).map(x => w + 'x' + h + ' ' + s + ': ' + x)); } await p.shut(); } return none([...new Set(bad)]);
  });

  await req('MEN-8', 'Un deslizamiento rápido cuenta aunque el teléfono vaya lento y solo avise dónde empezó y dónde terminó', async () => {
    const p = await open('render=cheap&lang=es', { vp: { width: 402, height: 874 }, touch: true }), bad = []; await slow(p); const flick = (sel, dx, dy) => p.evaluate(([sel, dx, dy]) => { const e = document.querySelector(sel), r = e.getBoundingClientRect(), x = r.left + r.width / 2 - dx / 2, y = r.top + r.height / 2 - (dy ? 0 : 0); for (const [t, a, b] of [['pointerdown', x, y], ['pointerup', x + dx, y + dy]]) e.dispatchEvent(new PointerEvent(t, { bubbles: true, pointerId: 7, isPrimary: true, pointerType: 'touch', clientX: a, clientY: b })); }, [sel, dx, dy]);
    await wait(500); const a = await p.evaluate(() => monKind); await flick('#dui [data-blob]', -120, 0); await wait(400); if (await p.evaluate(() => monKind) === a) bad.push('el monstruo no cambia');
    await p.evaluate(() => openScr('pick', { what: 'mode' })); await wait(600); await flick('#dui .sheet .hd', 0, 320); await wait(700); if (await p.evaluate(() => UI.scr) !== 'main') bad.push('la hoja no se cierra'); await p.shut(); return none(bad);
  });

  // ---- CTL: los controles táctiles en la partida
  await req('CTL-1', 'Ningún botón táctil tapa a otro ni se sale, en 10 tamaños de pantalla', async () => {
    const p = await hand('touch=1&mode=time', { touch: true }), bad = []; await p.evaluate(() => { enableTouch(); reset(); scene = 'play'; });
    for (const [w, h] of PHONES) { await p.setViewportSize({ width: w, height: h }); await wait(90); bad.push(...(await p.evaluate(() => { scene = 'play'; document.body.dataset.scene = 'play'; showForScene(); fit(); const q = [...document.querySelectorAll('#acts button, #pausebtn, #soundbtn, #stick')].filter(e => getComputedStyle(e).display !== 'none' && e.getClientRects().length).map(e => ({ n: e.id || e.dataset.k, r: e.getBoundingClientRect() })), o = []; q.forEach((a, i) => { if (a.r.left < 0 || a.r.top < 0 || a.r.right > innerWidth || a.r.bottom > innerHeight) o.push(a.n + ' fuera'); q.slice(i + 1).forEach(b => { const ra = a.r.width / 2, rb = b.r.width / 2, d = Math.hypot(a.r.left + ra - b.r.left - rb, a.r.top + a.r.height / 2 - b.r.top - b.r.height / 2); if (d < Math.min(ra, a.r.height / 2) + Math.min(rb, b.r.height / 2) - 1) o.push(a.n + ' sobre ' + b.n); }); }); return o; })).map(x => w + 'x' + h + ': ' + x)); } await p.shut(); return none(bad);
  });
  await req('CTL-2', 'Cada botón táctil hace lo suyo, y la palanca funciona junto con un botón', async () => {
    const p = await hand('touch=1&mode=time', { touch: true }), c = await p.context().newCDPSession(p), bad = []; await p.evaluate(() => { enableTouch(); reset(); scene = 'play'; document.body.dataset.scene = 'play'; showForScene(); fit(); game.step(200, false); });
    const at = s => p.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, s), st = await at('#stick');
    for (const [s, k] of [['#acts [data-k=KeyJ]', 'KeyJ'], ['#acts [data-k=Space]', 'Space'], ['#spbtn', 'KeyK'], ['#raybtn', 'KeyL'], ['#pausebtn', 'KeyP']]) { const q = await at(s); await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: st.x, y: st.y, id: 1 }] }); await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: st.x, y: st.y - 40, id: 1 }] }); await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: st.x, y: st.y - 40, id: 1 }, { ...q, id: 2 }] }); const h = await p.evaluate(() => [...touchWant].join('+')); if (!h.includes(k) || !h.includes('KeyW')) bad.push(s + ' da ' + h); await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); const z = await p.evaluate(() => [...touchWant].join('+')); if (z) bad.push('queda pegado ' + z); } await p.shut(); return none(bad);
  });
  await req('CTL-3', 'Los nombres de los botones se leen: contraste de 4.5 a 1 o más, en los 5 colores', async () => {
    const p = await hand('touch=1&mode=time', { touch: true }), bad = await p.evaluate(() => { enableTouch(); reset(); scene = 'play'; document.body.dataset.scene = 'play'; showForScene(); fit(); const L = c => { const f = c.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2]; }, N = s => (s.match(/[\d.]+/g) || []).map(Number), out = [];
      for (const pal of PAL_ORDER) for (const night of [true, false]) { setTheme(pal, night); for (const b of document.querySelectorAll('#acts button')) { const s = getComputedStyle(b), a = L(N(s.color).slice(0, 3)), bg = L(N(s.backgroundColor).slice(0, 3)), k = (Math.max(a, bg) + 0.05) / (Math.min(a, bg) + 0.05); if (k < 4.5) out.push(pal + (night ? ' noche ' : ' día ') + b.textContent + ' ' + k.toFixed(1)); } } return out; }); await p.shut(); return none(bad);
  });
  await req('CTL-4', 'Girar el teléfono a media partida no la reinicia ni la rompe', async () => {
    const p = await hand('touch=1&mode=time', { touch: true }); await p.evaluate(() => { enableTouch(); reset(); scene = 'play'; game.step(300, false); state.score = 777; }); for (const [w, h] of [[390, 844], [844, 390], [390, 844]]) { await p.setViewportSize({ width: w, height: h }); await wait(150); await p.evaluate(() => game.step(10, true)); } const r = await p.evaluate(() => state.score >= 777 && scene === 'play'); const e = p.errs; await p.shut(); return r && !e.length || e[0] || 'se perdió la partida';
  });

  // ---- JUE: la partida
  await req('JUE-1', 'Los 13 personajes juegan en las 6 ciudades sin errores ni posiciones imposibles', async () => {
    const p = await hand('mode=time'), bad = await p.evaluate(CITIES => { const out = []; let q = 7; const R = () => { q = (q * 1103515245 + 12345) & 0x7fffffff; return q / 0x7fffffff; }; const K = [...new Set([...MON_ORDER, ...PARODY_ORDER])];
      for (const c of CITIES) for (const k of K) { cityNum = REAL_CITIES.find(x => x.key === c).num; monKind = k; mode = 'time'; try { reset(); scene = 'play'; M.ray = 100; for (let f = 0; f < 1500; f++) { if (f % 12 === 0) { for (const z of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyK', 'ArrowLeft']) R() < 0.35 ? down.add(z) : down.delete(z); if (R() < 0.6) hit.add(['KeyJ', 'Space', 'KeyL'][Math.floor(R() * 3)]); } game.step(1, false); } const B = CITY.T.bounds; if (![M.x, M.z, M.y, M.hp, state.score, state.city].every(Number.isFinite)) out.push(k + ' en ' + c + ': valor imposible'); if (M.x < B[0] - 1 || M.x > B[1] + 1 || M.z < B[2] - 1 || M.z > B[3] + 1) out.push(k + ' en ' + c + ': fuera del mapa'); } catch (e) { out.push(k + ' en ' + c + ': ' + e.message); } down.clear(); } return out; }, CITIES); await p.shut(); return none(bad);
  });
  await req('JUE-2', 'Nadie aparece dentro de un edificio, en ningún modo', async () => {
    const p = await hand('mode=time'), bad = await p.evaluate(() => { const out = []; for (const m of ['campaign', 'time', 'free', 'coop', 'vs']) for (const c of m === 'campaign' ? CAMP_LEVELS.map((_, i) => ({ lvl: i, key: 'nivel ' + (i + 1) })) : REAL_CITIES) { if (c.lvl !== undefined) camp.lvl = c.lvl; else cityNum = c.num; mode = m; monKind = 'cangrejo'; PL.kinds = ['cangrejo', 'escarabajo']; PL.round = null; reset(); scene = 'play'; game.step(190, false); (PL.n > 1 ? PL.list.map(q => q.M) : [M]).forEach((u, i) => { if (blockedAt(u.x, u.z, 2.9)) out.push(m + ' ' + c.key + ' J' + (i + 1)); }); } camp.lvl = 0; return out; }); await p.shut(); return none(bad);
  });
  await req('JUE-3', 'Se gana al llegar a la meta, y se pierde sin vida o sin tiempo', async () => {
    const p = await hand('mode=time'), r = await p.evaluate(() => { const o = []; mode = 'time'; reset(); scene = 'play'; game.step(60, false); G.destroyed = goalTotal() * 0.91; game.step(200, false); o.push(state.ending + '/' + scene); reset(); scene = 'play'; game.step(60, false); M.hp = 0; game.step(200, false); o.push(state.ending + '/' + scene); reset(); scene = 'play'; state.t = tune.roundTime; game.step(200, false); o.push(state.ending + '/' + scene); return o.join(' '); }); await p.shut(); return r === 'win/results hp/over time/over' || r;
  });
  await req('JUE-4', 'La campaña se completa: 6 niveles, su jefe y un poder entre cada uno', async () => {
    const p = await hand('mode=campaign'), r = await p.evaluate(() => { mode = 'campaign'; restartCampaign(); const o = []; for (let i = 0; i < 6; i++) { reset(); scene = 'play'; game.step(200, false); if (camp.lvl !== i) o.push('nivel ' + camp.lvl + ' en vez de ' + i); G.destroyed = goalTotal() * goalPct() / 100 + 5; game.step(400, false); if (!BOSS.b) { o.push('sin jefe en ' + (i + 1)); break; } for (let k = 0; k < 400 && !BOSS.dead; k++) { M.hp = maxHp(); bossHit(40, 'ray'); game.step(6, false); } M.hp = maxHp(); game.step(500, false); if (scene !== 'results') { o.push('nivel ' + (i + 1) + ' acaba en ' + scene + ' ' + state.ending); break; } if (i < 5) { openPerks(); scene = 'perk'; HX.psel = 0; choosePerk(); } } o.push(HX.campDone ? 'completa' : 'no terminó'); return o.join(' · '); }); const e = p.errs; await p.shut(); return r === 'completa' && !e.length || r + ' ' + (e[0] || '');
  });
  await req('JUE-5', 'El especial de cada personaje derriba edificios sin ayuda de golpes', async () => {
    const p = await hand('mode=time'), bad = await p.evaluate(() => { const out = []; for (const k of new Set([...MON_ORDER, ...PARODY_ORDER])) { let best = 0; for (const c of ['nyc', 'cairo', 'cdmx']) { cityNum = REAL_CITIES.find(x => x.key === c).num; monKind = k; mode = 'time'; reset(); scene = 'play'; game.step(200, false); let n = null, d = 1e9; for (const b of CITY.blocks) if (b.iy > 1 && b.iy < 5) { const q = Math.hypot(b.x - M.x, b.z - M.z); if (q > 5 && q < d) { d = q; n = b; } } M.yaw = M.pyaw = Math.atan2(n.x - M.x, n.z - M.z); ARMY.w.soldierNext = 1e9; const g0 = G.destroyed; for (let f = 0; f < 420; f++) { M.rage = 100; down.add('KeyK'); game.step(1, false); } down.clear(); best = Math.max(best, G.destroyed - g0); } if (best < 8) out.push(k + ' (' + MON[k].spName + ') solo ' + Math.round(best) + ' bloques en 7 s'); } return out; }); await p.shut(); return none(bad);
  });
  await req('JUE-6', 'El rayo se carga, se dispara y despeja la calle con los 13 personajes', async () => {
    const p = await hand('mode=time&seed=1776'), bad = await p.evaluate(() => { const out = []; for (const k of new Set([...MON_ORDER, ...PARODY_ORDER])) { monKind = k; mode = 'time'; reset(); scene = 'play'; game.step(200, false); let n = null, d = 1e9; for (const b of CITY.blocks) { const q = Math.hypot(b.x - M.x, b.z - M.z); if (q > 8 && q < d) { d = q; n = b; } } M.yaw = M.pyaw = Math.atan2(n.x - M.x, n.z - M.z); M.ray = 100; const g0 = G.destroyed; hit.add('KeyL'); game.step(90, false); if (G.destroyed - g0 < 20 || M.ray > 60) out.push(k + ': ' + (G.destroyed - g0)); } return out; }); await p.shut(); return none(bad);
  });
  await req('JUE-7', 'En pausa el reloj no avanza, y cambiar de pestaña pausa solo', async () => {
    const p = await open('mode=time'); await p.evaluate(() => { startPlay(); }); await wait(900); await p.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }); await wait(200); const a = await p.evaluate(() => [scene, state.t]); await wait(900); const b = await p.evaluate(() => [scene, state.t]); await p.shut(); return a[0] === 'pause' && a[1] === b[1] || JSON.stringify([a, b]);
  });
  await req('JUE-8', 'Cada paso del juego cuesta menos de 8 ms en promedio (la mitad de un cuadro)', async () => {
    const p = await hand('mode=time'), bad = await p.evaluate(CITIES => CITIES.map(c => { cityNum = REAL_CITIES.find(x => x.key === c).num; mode = 'time'; monKind = 'reptil'; reset(); scene = 'play'; game.step(200, false); const t = performance.now(); for (let f = 0; f < 900; f++) { M.rage = 100; f % 200 < 120 ? down.add('KeyK') : down.delete('KeyK'); down.add('KeyW'); if (f % 20 === 0) hit.add('KeyJ'); game.step(1, false); } down.clear(); return [c, (performance.now() - t) / 900]; }).filter(x => x[1] > 8).map(x => x[0] + ' ' + x[1].toFixed(1) + ' ms'), CITIES); await p.shut(); return none(bad);
  });

  // ---- GUA: lo que se guarda
  await req('GUA-1', 'Se conservan idioma, sonido, colores, monstruo y modo al volver a abrir', async () => {
    const p = await open('', { sw: false }); await p.evaluate(() => { setLang('en'); setTheme('lava'); setMonster('pulpo'); setMode('free'); while (SND.music > 0.35) stepMusic(-1); }); await wait(200); const a = await p.evaluate(() => [LANG, THEME.pal, monKind, mode, SND.music.toFixed(1)].join()); await p.reload({ waitUntil: 'load' }); await p.waitForFunction(() => window.game); const b = await p.evaluate(() => [LANG, THEME.pal, monKind, mode, SND.music.toFixed(1)].join()); await p.shut(); return a === b || a + ' → ' + b;
  });
  await req('GUA-2', 'Los cinco mejores puntajes quedan en orden, cada modo con los suyos', async () => {
    const p = await hand('mode=time'), r = await p.evaluate(() => { localStorage.clear(); for (const [m, v] of [['time', [50, 900, 300, 700, 100, 800, 20]], ['free', [5]]]) { mode = m; reset(); for (const s of v) { state.score = s; addTop(state); } } mode = 'time'; const a = readTop().map(x => x.s).join(); mode = 'free'; return a + ' / ' + readTop().map(x => x.s).join(); }); await p.shut(); return r === '900,800,700,300,100 / 5' || r;
  });
  await req('GUA-3', 'El avance de la campaña se conserva', async () => {
    const p = await open(''); await p.evaluate(() => { camp.lvl = 3; camp.perks = ['vida']; saveCamp(); }); await p.reload({ waitUntil: 'load' }); await p.waitForFunction(() => window.game); const r = await p.evaluate(() => camp.lvl + ' ' + camp.perks); await p.shut(); return r === '3 vida' || r;
  });

  // ---- VS: pelea entre monstruos
  await req('VS-1', 'Golpe, pisotón, rayo y el especial de los 13 lastiman al rival', async () => {
    const p = await hand('mode=vs'), bad = await p.evaluate(() => { const out = [], mk = k => { PL.kinds = [k, 'reptil']; mode = 'vs'; PL.round = null; cityNum = 2560; reset(); scene = 'play'; const keys = [new Set(), new Set()], taps = [new Set(), new Set()]; buildInputs = () => { PL.inp = [0, 1].map(i => { const h = new Set(taps[i]); taps[i].clear(); return { d: keys[i], h }; }); }; game.step(200, false); const [a, b] = PL.list.map(q => q.M); b.x = a.x + Math.sin(a.yaw) * 9; b.z = a.z + Math.cos(a.yaw) * 9; return { a, b, keys, taps }; };
      for (const k of new Set([...MON_ORDER, ...PARODY_ORDER])) for (const [n, f] of [['golpe', s => { s.taps[0].add('KeyJ'); game.step(40, false); }], ['pisotón', s => { s.taps[0].add('Space'); game.step(60, false); }], ['rayo', s => { s.a.ray = 100; s.taps[0].add('KeyL'); game.step(90, false); }], ['especial', s => { s.a.rage = 100; s.keys[0].add('KeyK'); game.step(90, false); s.keys[0].clear(); game.step(5, false); }]]) { const s = mk(k), h = s.b.hp; f(s); if (h - s.b.hp < 1) out.push(k + ' ' + n + ' ' + (h - s.b.hp).toFixed(1)); } return out; }); await p.shut(); return none(bad);
  });
  await req('VS-2', 'Una pelea termina: gana quien gana 2 rondas, y hay un ganador', async () => {
    const p = await hand('mode=vs'), r = await p.evaluate(() => { mode = 'vs'; PL.kinds = ['golem', 'pulpo']; PL.round = null; reset(); scene = 'play'; buildInputs = () => { PL.inp = [0, 1].map(() => ({ d: new Set(), h: new Set() })); }; for (let k = 0; k < 3 && scene === 'play'; k++) { game.step(300, false); if (state.ending) break; PL.list[1].M.hp = 0; game.step(260, false); } return scene + ' ' + PL.round.wins + ' ' + PL.round.winner; }); await p.shut(); return r === 'results 2,0 0' || r;
  });
  await req('VS-3', 'Congelar, aturdir o quitar el poder siempre se acaba', async () => {
    const p = await hand('mode=vs'), r = await p.evaluate(() => { mode = 'vs'; PL.kinds = ['gorila', 'reptil']; PL.round = null; cityNum = 2560; reset(); scene = 'play'; const k = [new Set(['KeyK']), new Set()]; buildInputs = () => { PL.inp = k.map(d => ({ d, h: new Set() })); }; game.step(200, false); const [a, b] = PL.list.map(q => q.M); b.x = a.x + Math.sin(a.yaw) * 10; b.z = a.z + Math.cos(a.yaw) * 10; let run = 0, most = 0, froze = false; for (let f = 0; f < 900; f++) { a.rage = 100; b.hp = 100; game.step(1, false); if (b.stunT > 0) { run++; most = Math.max(most, run); froze = froze || b.frzT > 0; } else run = 0; } return [froze, most / 60 < 1.6, most]; }); await p.shut(); return r[0] && r[1] || JSON.stringify(r);
  });

  // ---- LIN: sala en línea
  const room = async (o = {}) => { const vp = { width: 560, height: 260 }, h = await open('lang=es&render=cheap&' + (o.hq || BROKER), { vp, touch: true, init: o.hinit, con: o.hcon }); if (o.espera) { await h.evaluate(() => { openScr('net'); netHost(); }); await wait(o.espera); } await h.evaluate(() => { DUI.hintOff = true; if (!NET.on) { openScr('net'); netHost(); } openScr('lobby'); }); const code = await h.evaluate(() => NET.code), g = await open('lang=es&render=cheap&sala=' + code + '&' + (o.gq || BROKER), { vp, touch: true, con: o.gcon }); if (!o.raw) await Promise.all([h, g].map(p => p.waitForFunction(() => NET.state === 'ready', null, { timeout: 60000 }))); for (const p of [h, g]) await p.evaluate(() => { const d = drawFrame; let k = 0; drawFrame = () => { if (++k % 40 === 0) d(); }; }); return { h, g, code, end: async () => { await h.shut(); await g.shut(); } }; };
  const start = async (r, m, a, b) => { await r.g.evaluate(k => { NET.kind = k; sendLobby(); }, b); await wait(300); await r.h.evaluate(([k, m]) => { NET.kind = k; NET.mode = m; sendLobby(); netStartGame(); }, [a, m]); await Promise.all([r.h, r.g].map(p => p.waitForFunction(() => scene === 'play' && NET.lock && NET.L.f > 200, null, { timeout: 60000 }))); };
  await req('LIN-1', 'El segundo jugador puede disparar el rayo con su botón táctil', async () => {
    const r = await room(); await start(r, 'coop', 'reptil', 'golem'); await Promise.all([r.h, r.g].map(p => p.evaluate(() => { NET.lock; }))); 
    // los dos teléfonos cargan el rayo de J2 en el mismo paso, para no separarlos
    await Promise.all([r.h, r.g].map(p => p.evaluate(() => { const at = Math.ceil(NET.L.f / 200) * 200 + 400, u = updatePlay2; updatePlay2 = dt => { if (NET.L.f === at) PL.list[1].M.ray = 100; u(dt); }; })));
    await r.g.waitForFunction(() => PL.list[1].M.ray >= 100, null, { timeout: 40000 }); const q = await r.g.evaluate(() => { const b = document.getElementById('raybtn').getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; });
    await r.g.touchscreen.tap(q.x, q.y); const ok = await r.h.waitForFunction(() => PL.list[1].M.act === 'ray' || PL.list[1].M.ray < 50, null, { timeout: 8000 }).then(() => true, () => 'tocó RAYO y no salió'); const s = await r.g.evaluate(() => scene + ' desync ' + NET.desync); await r.end(); return ok === true ? s === 'play desync 0' || s : ok + ' (' + s + ')';
  });
  await req('LIN-2', 'Los dos teléfonos ven exactamente la misma partida (juntos y VS)', async () => {
    const r = await room(), bad = []; for (const [m, a, b] of [['vs', 'gorila', 'trump'], ['vs', 'epn', 'golem'], ['coop', 'putin', 'musk']]) { await start(r, m, a, b); for (const p of [r.h, r.g]) await p.evaluate(() => { window.__b = setInterval(() => { for (const k of ['KeyW', 'KeyK', 'KeyA']) Math.random() < 0.5 ? down.add(k) : down.delete(k); if (Math.random() < 0.4) hit.add(['KeyJ', 'Space', 'KeyL'][Math.floor(Math.random() * 3)]); }, 90); }); await wait(12000); for (const p of [r.h, r.g]) { const x = await p.evaluate(() => { clearInterval(window.__b); down.clear(); return [NET.desync, NET.checks]; }); if (x[0] || x[1] < 3) bad.push(m + ' ' + a + '-' + b + ': paso ' + x[0] + ', ' + x[1] + ' comprobaciones'); } await Promise.all([r.h, r.g].map(p => p.evaluate(() => netToLobby()))); await wait(700); } bad.push(...r.h.errs, ...r.g.errs); await r.end(); return none(bad);
  });
  await req('LIN-3', 'Si uno pausa, el otro espera, y al seguir continúan', async () => {
    const r = await room(); await start(r, 'coop', 'reptil', 'golem'); await r.g.evaluate(() => hit.add('KeyP')); await wait(1500); const a = await r.h.evaluate(() => [NET.remotePause, NET.L.f]); await wait(1200); const b = await r.h.evaluate(() => NET.L.f); await r.g.evaluate(() => netResume()); await wait(2500); const c = await r.h.evaluate(() => [NET.remotePause, NET.L.f, NET.desync]); await r.end(); return a[0] && b - a[1] < 40 && !c[0] && c[1] > b + 20 && !c[2] || JSON.stringify([a, b, c]);
  });
  await req('LIN-4', 'Si uno se va, el otro recibe aviso y no se queda trabado', async () => {
    const r = await room(); await start(r, 'coop', 'reptil', 'golem'); await r.g.shut(); const ok = await r.h.waitForFunction(() => !NET.lock || scene !== 'play', null, { timeout: 30000 }).then(() => true, () => 'a los 30 s sigue esperando'); const s = await r.h.evaluate(() => scene + ' ' + UI.scr); await r.h.shut(); return ok === true || ok + ' (' + s + ')';
  });
  await req('LIN-5', 'Un tercero ve «sala llena», y un código que no existe avisa', async () => {
    const r = await room(), t = await open('sala=' + r.code + '&' + BROKER, { vp: { width: 560, height: 260 } }); const a = await t.waitForFunction(() => NET.state === 'full', null, { timeout: 25000 }).then(() => true, () => false); const st = await t.evaluate(() => NET.state); await t.evaluate(() => { netLeave(true); }); await wait(400); await t.evaluate(() => { netJoin('ZZZZZ'); openScr('lobby'); }); const b = await t.waitForFunction(() => NET.state === 'nohost', null, { timeout: 25000 }).then(() => true, () => false); await t.shut(); await r.end(); return a && b || 'tercero: ' + st + ', código falso: ' + b;
  });

  await req('LIN-6', 'Si el servidor del juego no responde, la sala se abre por los de reserva', async () => {
    const muerto = BROKER.replace(String(RT), '9'), r = await room({ hq: muerto }); const a = await Promise.all([r.h, r.g].map(p => p.evaluate(() => [NET.state, NET.pipes.spared, NET.pipes.list.find(c => c.main).up]))); await r.end(); return a[0][0] === 'ready' && a[1][0] === 'ready' && a[0][1] && !a[0][2] || JSON.stringify(a);
  });
  await req('LIN-7', 'Con versiones distintas, cada quien lee quién tiene que actualizar', async () => {
    const vieja = { 'net.js': s => s.replace(/const NET_V = \d+/, 'const NET_V = 1') }, r = await room({ raw: true, gcon: vieja }), bad = [];
    const g = await r.g.waitForFunction(() => NET.state === 'ver', null, { timeout: 30000 }).then(() => r.g.evaluate(() => { const s = netStatus(); return s.t + ' ' + s.s; }), () => 'no avisa'), h = await r.h.evaluate(() => { const s = netStatus(); return s.t + ' ' + s.s; }); await r.end();
    if (!/VERSIONES DISTINTAS VUELVE A CARGAR/.test(g)) bad.push('el del juego viejo lee: ' + g); if (!/VERSIONES DISTINTAS TU AMIGO TIENE QUE ACTUALIZAR/.test(h)) bad.push('el del juego nuevo lee: ' + h); return none(bad);
  });
  await req('LIN-8', 'Si cambia algo de la partida, sube la versión de la sala (NET_V)', async () => {
    // dos partidas con las mismas teclas en los mismos pasos: su huella solo cambia si cambió el juego
    const r = await room(), h = []; for (const [m, a, b, city] of [['coop', 'reptil', 'golem', 1776], ['vs', 'gorila', 'pulpo', 1964]]) {
      for (const p of [r.h, r.g]) await p.evaluate(() => { netKeys = i => { const f = NET.L.f, d = new Set(), h = new Set(), k = (f >> 5) + i * 3; if (f < 30) return { d, h }; d.add(['KeyW', 'KeyA', 'KeyW', 'KeyD', 'KeyW', 'KeyS'][k % 6]); if (k % 5 === 1) d.add('KeyK'); if (f % 40 === i * 7) h.add('KeyJ'); if (f % 150 === 60 + i) h.add('Space'); if (f % 400 === 300) h.add('KeyL'); return { d, h }; }; netCam = () => {}; const u = netAfterStep; if (!window.__u) { window.__u = u; netAfterStep = () => { window.__u(); if (NET.L.f === 900) window.__huella = netHash(); }; } window.__huella = 0; });
      await r.h.evaluate(c => { NET.city = c; NET.night = false; }, city); await start(r, m, a, b); await Promise.all([r.h, r.g].map(p => p.waitForFunction(() => window.__huella, null, { timeout: 150000 }))); const [x, y] = await Promise.all([r.h, r.g].map(p => p.evaluate(() => window.__huella))); h.push(x === y ? x.toString(36) : x + '≠' + y); await Promise.all([r.h, r.g].map(p => p.evaluate(() => netToLobby()))); await wait(700); }
    const v = await r.h.evaluate(() => NET_V), now = v + ':' + h.join('.'); await r.end(); return now === HUELLA || 'la partida cambió: sube NET_V en net.js y pon aquí HUELLA = \'' + now + '\' (era ' + HUELLA + ')';
  });
  await req('LIN-9', 'Las direcciones de los teléfonos no pasan por los servidores de reserva', async () => {
    pasa.mq.length = pasa.rt.length = 0; const r = await room({ espera: 9500 }), sp = await r.h.evaluate(() => NET.pipes.spared); await wait(1500); await r.end(); const n = l => l.filter(x => /"t":"(sdp|ice)"/.test(x.s)).length; return sp && n(pasa.rt) > 0 && n(pasa.mq) === 0 || 'reserva abierta: ' + sp + ', por el del juego ' + n(pasa.rt) + ', por la reserva ' + n(pasa.mq);
  });
  await req('LIN-10', 'Sin conexión directa, la partida sigue por el servidor y no pasa de 13 mensajes por segundo por teléfono', async () => {
    const r = await room({ hq: BROKER + '&p2p=0', gq: BROKER + '&p2p=0' }); await start(r, 'vs', 'reptil', 'golem'); const f0 = await r.h.evaluate(() => NET.L.f); pasa.rt.length = 0; const t0 = Date.now(); await wait(10000); const s = (Date.now() - t0) / 1000, per = pasa.rt.length / s / 2, a = await Promise.all([r.h, r.g].map(p => p.evaluate(() => [NET.link, NET.desync, NET.L.f, NET.L.D]))); await r.end();
    return a.every(x => x[0] === 'relay' && !x[1]) && per < 13 && a[0][2] - f0 > 200 || Math.round(per * 10) / 10 + ' por segundo, ' + (a[0][2] - f0) + ' pasos en ' + Math.round(s) + ' s, ' + JSON.stringify(a);
  });

  const muda = () => { const s = RTCDataChannel.prototype.send; window.__habla = () => { RTCDataChannel.prototype.send = s; }; RTCDataChannel.prototype.send = () => {}; };   // la conexión directa dice que sigue abierta, pero ya no lleva nada
  await req('LIN-11', 'Si la conexión directa se corta a media partida, sigue por el servidor sin separarse, y regresa cuando vuelve', async () => {
    const bad = []; for (const [n, quien] of [['se corta', ['h', 'g']], ['se corta de un solo lado', ['g']]]) {
      const r = await room(), lee = () => Promise.all([r.h, r.g].map(p => p.evaluate(() => [NET.link, NET.L ? NET.L.f : 0, NET.desync, scene, NET.L ? NET.L.D : 0]))); if (!(await Promise.all([r.h, r.g].map(p => p.waitForFunction(() => NET.link === 'p2p', null, { timeout: 15000 }).then(() => true, () => false)))).every(Boolean)) { await r.end(); return 'no empezó con conexión directa'; } await start(r, 'vs', 'reptil', 'golem');
      for (const p of [r.h, r.g]) await p.evaluate(() => { window.__b = setInterval(() => { if (scene !== 'play') return; for (const k of ['KeyW', 'KeyK', 'KeyA']) Math.random() < 0.5 ? down.add(k) : down.delete(k); if (Math.random() < 0.4) hit.add(['KeyJ', 'Space'][Math.floor(Math.random() * 2)]); }, 90); });
      const d0 = (await lee())[0][4]; for (const q of quien) await r[q].evaluate(muda); await wait(5000); const a = await lee(); await wait(9000); const b = await lee(); if (!b.every((x, i) => x[0] === 'relay' && !x[2] && x[3] === 'play' && x[1] - a[i][1] > 180)) bad.push(n + ': ' + JSON.stringify([d0, a, b]));
      for (const q of quien) await r[q].evaluate(() => window.__habla()); await wait(8000); const c = await lee(); if (!c.every((x, i) => x[0] === 'p2p' && !x[2] && x[1] > b[i][1] + 150)) bad.push(n + ', al volver: ' + JSON.stringify([b, c])); if (!(await r.h.evaluate(() => NET.checks)) ) bad.push(n + ': sin comprobaciones'); bad.push(...r.h.errs, ...r.g.errs); await r.end(); } return none(bad);
  });

  await req('LIN-12', 'Si la partida se corta mientras golpeas, los golpes no tocan nada de la sala', async () => {
    const r = await room(); await start(r, 'coop', 'reptil', 'golem'); await r.h.evaluate(() => { window.__n = 0; netShare = () => { window.__n++; }; NET.city0 = NET.city; window.__b = setInterval(() => { hit.add('KeyJ'); hit.add('Space'); if (scene === 'title' && !window.__t) window.__t = setTimeout(() => clearInterval(window.__b), 400); }, 60); }); await r.g.evaluate(() => { netSend = viaServer = () => {}; }); await r.g.shut();
    const ok = await r.h.waitForFunction(() => scene === 'title' && UI.scr === 'lobby', null, { timeout: 30000 }).then(() => true, () => 'no vuelve a la sala'); await wait(2500); const s = await r.h.evaluate(() => [window.__n, UI.scr, NET.city === NET.city0]); await r.h.evaluate(() => hit.add('KeyJ')); await wait(500); const luego = await r.h.evaluate(() => window.__n); await r.h.shut(); return ok === true && s.join() === '0,lobby,true' && luego === 1 || ok + ' ' + s + ', después ' + luego;
  });

  await req('LIN-13', 'Si un aviso se pierde al cambiar de red, la partida empieza igual, y salir de ella la termina para los dos', async () => {
    const r = await room({ hq: BROKER + '&p2p=0', gq: BROKER + '&p2p=0' }), bad = [], corta = (p, ms) => p.evaluate(ms => { const P = NET.pipes, s = P.send; P.send = () => false; setTimeout(() => { P.send = s; }, ms); }, ms), va = p => p.waitForFunction(() => scene === 'play' && NET.lock && NET.L.f > 90, null, { timeout: 20000 }).then(() => true, () => false);
    await corta(r.g, 2000); await r.g.evaluate(() => { NET.kind = 'pulpo'; sendLobby(); }); await wait(6500); if (await r.h.evaluate(() => NET.other) !== 'pulpo') bad.push('J1 no se entera del monstruo de J2');
    await corta(r.h, 2500); await r.h.evaluate(() => { NET.mode = 'coop'; netStartGame(); }); const a = await Promise.all([va(r.h), va(r.g)]); if (!a.every(Boolean)) bad.push('no empieza: ' + a); else {
      const g = await r.g.evaluate(() => [NET.g, PL.kinds.join()]); if (g[0] !== 1 || g[1] !== (await r.h.evaluate(() => PL.kinds.join()))) bad.push('empezó dos veces o distinto: ' + g);
      await corta(r.g, 2500); await r.g.evaluate(() => { netSend({ t: 'bye_round' }, 'ctl'); netToLobby(); }); if (!(await r.h.waitForFunction(() => scene === 'title' && UI.scr === 'lobby' && NET.state === 'ready', null, { timeout: 25000 }).then(() => true, () => false))) bad.push('J1 se queda en la partida: ' + await r.h.evaluate(() => scene + ' ' + NET.state)); }
    bad.push(...r.h.errs, ...r.g.errs); await r.end(); return none(bad);
  });

  await req('LIN-14', 'Si los teléfonos iban lentos al empezar, la respuesta mejora sola en la partida, sin perder ningún golpe', async () => {
    const r = await room(), bad = []; await Promise.all([r.h, r.g].map(p => p.waitForFunction(() => NET.link === 'p2p', null, { timeout: 15000 }))); await r.h.evaluate(() => { const d = netDelay; netDelay = () => { netDelay = d; return 24; }; }); await start(r, 'vs', 'reptil', 'golem'); const d0 = await r.h.evaluate(() => NET.L.D0);
    for (const p of [r.h, r.g]) await p.evaluate(() => { window.__g = new Set(); const k = netAfterStep, bit = 1 << NET_KEYS.indexOf('KeyJ'); netAfterStep = () => { if (NET.L.cur[1][1] & bit) window.__g.add(NET.L.f); k(); }; });
    await r.g.evaluate(() => { window.__n = 0; window.__b = setInterval(() => { if (window.__n >= 40) { clearInterval(window.__b); return; } if (hit.has('KeyJ')) return; window.__n++; hit.add('KeyJ'); }, 150); }); await r.g.waitForFunction(() => window.__n >= 40, null, { timeout: 60000 }); await wait(2500);
    const x = await Promise.all([r.h, r.g].map(p => p.evaluate(() => [NET.L.D, window.__g.size, NET.desync, scene]))); if (d0 !== 24) bad.push('empezó con ' + d0); if (!x.every(v => v[0] <= 12 && !v[2] && v[3] === 'play')) bad.push('no mejora: ' + JSON.stringify(x)); if (x[0][1] !== 40 || x[1][1] !== 40) bad.push('golpes: ' + x[0][1] + ' y ' + x[1][1] + ' de 40'); bad.push(...r.h.errs, ...r.g.errs); await r.end(); return none(bad);
  });

  // ---- TEL: el celular como control
  const tv = async (q = '') => { const p = await open('lang=es&render=cheap&tele=1&' + q + BROKER, { vp: { width: 640, height: 360 } }); await p.evaluate(() => { const d = drawFrame; let k = 0; drawFrame = () => { if (++k % 30 === 0) d(); }; }); return { p, code: await p.evaluate(() => TV.code) }; };
  const pad = (code, q = '') => open('s=' + code + '&' + q + BROKER, { page: 'c/', vp: { width: 700, height: 340 }, touch: true });
  await req('TEL-1', 'Con dos celulares se juega de dos, y un tercero espera su turno', async () => {
    const t = await tv(), a = await pad(t.code); await t.p.waitForFunction(() => teleN() === 1, null, { timeout: 40000 }); const b = await pad(t.code); await t.p.waitForFunction(() => teleN() === 2 && twoP(), null, { timeout: 40000 }); const c = await pad(t.code); await t.p.waitForFunction(() => TV.phones.size === 3, null, { timeout: 40000 }); const r = await t.p.evaluate(() => [...TV.phones.values()].map(x => x.slot).sort().join()); for (const x of [a, b, c, t.p]) await x.shut(); return r === '-1,0,1' || r;
  });
  await req('TEL-2', 'Los botones del celular mueven a su monstruo: golpe, pisotón, especial, rayo y pausa, con conexión directa y sin ella', async () => {
    const bad = []; for (const via of ['', 'p2p=0&']) { const t = await tv(via), a = await pad(t.code, via); await t.p.waitForFunction(() => teleN() === 1, null, { timeout: 40000 }); await t.p.evaluate(() => { setMode('time'); startPlay(); }); await a.waitForSelector('#s-play:not([hidden])', { timeout: 20000 }); await t.p.waitForFunction(() => state.t > 3, null, { timeout: 60000 });
    const keys = await a.evaluate(() => [...document.querySelectorAll('#s-play [data-k]')].map(e => { const r = e.getBoundingClientRect(); return { k: e.dataset.k, x: r.left + r.width / 2, y: r.top + r.height / 2, ok: r.width > 30 && document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === e }; }));
    for (const k of ['KeyJ', 'Space', 'KeyK', 'KeyL', 'KeyP']) { const q = keys.find(x => x.k === k); if (!q) { bad.push(via + 'falta ' + k); continue; } if (!q.ok) { bad.push(via + k + ' tapado'); continue; } await t.p.evaluate(() => { window.__h = new Set(); const d = window.__o || telePads; window.__o = d; telePads = () => { const r = d(); if (r[0]) for (const c of r[0].hit) window.__h.add(c); return r; }; }); await a.touchscreen.tap(q.x, q.y); const ok = await t.p.waitForFunction(k => window.__h.has(k), k, { timeout: 5000 }).then(() => true, () => false); if (!ok) bad.push(via + k + ' no llega'); } await a.shut(); await t.p.shut(); } return none(bad);
  });
  await req('TEL-3', 'Si un celular se desconecta, la partida se pausa', async () => {
    const t = await tv(), a = await pad(t.code); await t.p.waitForFunction(() => teleN() === 1, null, { timeout: 40000 }); await t.p.evaluate(() => { setMode('time'); startPlay(); }); await wait(1500); await a.shut(); const ok = await t.p.waitForFunction(() => scene === 'pause', null, { timeout: 25000 }).then(() => true, () => 'siguió jugando sola'); await t.p.shut(); return ok;
  });

  await req('TEL-4', 'Con una tele de otra versión, el celular lo dice', async () => {
    const p = await open('lang=es&render=cheap&tele=1&' + BROKER, { vp: { width: 640, height: 360 }, con: { 'sala.js': s => s.replace(/const SALA_V = \d+/, 'const SALA_V = 99') } }), a = await pad(await p.evaluate(() => TV.code)); const ok = await a.waitForFunction(() => /Versiones distintas/.test(document.querySelector('#msg-h').textContent), null, { timeout: 30000 }).then(() => true, () => 'no avisa'); const t = await a.evaluate(() => document.querySelector('#msg-t').textContent); await a.shut(); await p.shut(); return ok === true && /cargar esta página/.test(t) || ok + ' ' + t;
  });

  await req('TEL-5', 'En el celular los botones no se tocan ni se salen, y dicen lo suyo en su idioma aunque la tele esté en otro', async () => {
    const t = await tv(), a = await open('lang=en&s=' + t.code + '&' + BROKER, { page: 'c/', vp: { width: 700, height: 340 }, touch: true, init: () => { try { localStorage.setItem('aplasta-ciudad-idioma', 'en'); } catch (e) { /* sin permiso */ } } }), bad = []; await t.p.waitForFunction(() => teleN() === 1, null, { timeout: 40000 }); await t.p.evaluate(() => { setMode('time'); setMonster('reptil'); startPlay(); }); await a.waitForSelector('#s-play:not([hidden])', { timeout: 20000 });
    const w = await a.evaluate(() => [...document.querySelectorAll('#s-play [data-mon], #s-play [data-k]')].map(e => e.textContent).join()); if (w !== 'Reptile,Pause,Fire,Beam,Stomp,Punch') bad.push('dicen ' + w);
    for (const [vw, vh] of [[320, 568], [360, 640], [402, 874], [412, 915], [768, 1024], [568, 320], [640, 360], [844, 390], [932, 430], [1180, 820]]) { await a.setViewportSize({ width: vw, height: vh }); await wait(120);
      bad.push(...await a.evaluate(() => { const c = [...document.querySelectorAll('#acts button, #stick')].map(e => { const r = e.getBoundingClientRect(); return { n: e.dataset.k || 'palanca', x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width / 2, h: r.height / 2, t: r.top }; }), out = [], z = innerWidth + 'x' + innerHeight, bar = document.querySelector('#s-play .bar').getBoundingClientRect().bottom; for (const p of c) { if (Math.abs(p.r - p.h) > 1) out.push(z + ' ' + p.n + ' no es redondo'); if (p.x - p.r < 0 || p.x + p.r > innerWidth || p.y + p.r > innerHeight || p.t < bar) out.push(z + ' ' + p.n + ' se sale'); if (p.n !== 'palanca' && p.r < 27) out.push(z + ' ' + p.n + ' mide ' + Math.round(p.r * 2)); for (const q of c) if (p.n < q.n && Math.hypot(p.x - q.x, p.y - q.y) < p.r + q.r + 1) out.push(z + ' ' + p.n + ' toca ' + q.n); } return out; })); }
    await a.shut(); await t.p.shut(); return none(bad);
  });

  await req('TEL-6', 'Si la conexión directa con la tele se corta, los botones siguen llegando por el servidor y la partida no se pausa', async () => {
    const t = await tv(), a = await pad(t.code); await t.p.waitForFunction(() => teleN() === 1, null, { timeout: 40000 }); await t.p.evaluate(() => { setMode('time'); startPlay(); window.__h = new Set(); const d = telePads; telePads = () => { const r = d(); if (r[0]) for (const c of r[0].hit) window.__h.add(c); return r; }; }); await a.waitForSelector('#s-play:not([hidden])', { timeout: 20000 }); await a.waitForFunction(() => C.S.link() === 'p2p', null, { timeout: 20000 });
    await a.evaluate(muda); await t.p.evaluate(muda); await wait(4000); await t.p.evaluate(() => window.__h.clear()); const q = await a.evaluate(() => { const r = document.querySelector('#s-play [data-k=KeyJ]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); await a.touchscreen.tap(...q); const ok = await t.p.waitForFunction(() => window.__h.has('KeyJ'), null, { timeout: 5000 }).then(() => true, () => false); await wait(7000); const s = [ok, await a.evaluate(() => C.S.link()), await t.p.evaluate(() => scene + ' ' + teleN())];
    await a.evaluate(() => window.__habla()); await t.p.evaluate(() => window.__habla()); await wait(6000); s.push(await a.evaluate(() => C.S.link())); await a.shut(); await t.p.shut(); return s.join() === 'true,relay,play 1,p2p' || s.join();
  });

  // ---- SEG: seguridad y datos
  await req('SEG-1', 'Un nombre o puntaje malicioso de la tabla mundial se muestra como texto', async () => {
    const p = await open(''), r = await p.evaluate(() => { const x = '<img src=x onerror="window.__malo=1">'; wrBoard = () => ({ data: { top: [{ r: x, n: x, m: 'reptil', l: x, s: x, me: false }], total: 1 } }); WR.me.nick = x; WR.me.token = 'x'; wrOpen('list'); return WR.el ? WR.el.querySelectorAll('img').length : 'no abrió'; }); await wait(300); const m = await p.evaluate(() => window.__malo); await p.shut(); return r === 0 && !m || 'se inyectó: ' + r;
  });
  await req('SEG-2', 'El código no contiene llaves secretas', async () => {
    const bad = []; for (const f of fs.readdirSync(ROOT).filter(f => /\.(js|html)$/.test(f))) { const s = fs.readFileSync(path.join(ROOT, f), 'utf8'); if (/service_role|sk_live|-----BEGIN|AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{30}/.test(s)) bad.push(f); for (const m of s.matchAll(/eyJ[\w-]+\.(eyJ[\w-]+)\./g)) if (/service_role/.test(Buffer.from(m[1], 'base64').toString())) bad.push(f + ' (llave de servicio)'); } return none(bad);
  });
  await req('SEG-3', 'La política de privacidad se abre desde Ajustes y los récords, en los dos idiomas, y regresa al juego', async () => {
    const bad = []; for (const [lang, palabra] of [['es', 'Récords mundiales'], ['en', 'World records']]) for (const desde of ['ajustes', 'récords']) {
      const p = await open('render=cheap&lang=' + lang, { vp: { width: 390, height: 844 }, touch: true }); await slow(p);
      if (desde === 'ajustes') { await goto(p, 'set'); await wait(300); await p.locator('#dui .row', { hasText: lang === 'es' ? 'Privacidad' : 'Privacy' }).click(); } else { await p.evaluate(() => { WR.me.token = ''; wrBoard = () => ({ data: { top: [], total: 0 } }); wrOpen('join'); }); await p.locator('#wr [data-k=privacy]').click(); }
      await p.waitForURL('**/privacidad.html', { timeout: 15000 }); const t = await p.evaluate(() => ({ txt: document.querySelector('main').innerText, ancho: document.documentElement.scrollWidth - innerWidth })); if (!t.txt.includes(palabra)) bad.push(lang + ' desde ' + desde + ': otro idioma'); if (t.ancho > 1) bad.push('se sale ' + t.ancho + ' px');
      await p.locator('#back').click(); await p.waitForFunction(() => window.game, null, { timeout: 60000 }).catch(() => bad.push('no regresa')); bad.push(...p.errs); await p.shut(); } return none(bad);
  });
  await req('SEG-4', 'Un jugador puede borrar su nombre y sus récords del servidor', async () => {
    const p = await open('render=cheap&lang=es', { vp: { width: 390, height: 844 }, touch: true, init: () => { if (!localStorage.getItem('ya')) { localStorage.setItem('ya', '1'); localStorage.setItem('aplasta-ciudad-mundial', JSON.stringify({ nick: 'KAIJU', token: 'abc', pend: [] })); } } }), calls = []; let falla = true;
    await p.context().route('**/rest/v1/rpc/*', async q => { const f = q.request().url().split('/').pop(); calls.push(f + ' ' + q.request().postData()); if (f === 'ac_forget') { if (falla) { falla = false; return q.abort(); } return q.fulfill({ json: { ok: true } }); } return q.fulfill({ json: { ok: true, top: [], me: null, total: 0, nick: 'KAIJU', signed: true } }); });
    await p.evaluate(() => wrOpen('list')); await p.locator('#wr [data-k=forget]').click(); await p.locator('#wr [data-k=erase]').click(); await p.locator('#wr .err').waitFor({ timeout: 10000 }); const sigue = await p.evaluate(() => WR.me.token); await p.locator('#wr [data-k=erase]').click(); await p.locator('#wr [data-k=join]').waitFor({ timeout: 10000 });
    const g = await p.evaluate(() => localStorage.getItem('aplasta-ciudad-mundial')), c = calls.filter(x => /ac_forget/.test(x)); await p.shut(); return sigue === 'abc' && c.length === 2 && /"p_token":"abc"/.test(c[1]) && !/KAIJU|abc/.test(g) || JSON.stringify([sigue, c, g]);
  });
  await req('SEG-5', 'El juego no carga nada de otros sitios: ni rastreadores ni anuncios', async () => {
    const ctx = await browser.newContext({ viewport: { width: 844, height: 390 } }), fuera = new Set(); ctx.on('request', q => { const h = new URL(q.url()).hostname; if (h && h !== 'localhost') fuera.add(h); }); const p = await open('render=cheap&lang=es', { ctx }); await slow(p);
    await p.evaluate(() => { setMode('time'); startPlay(); }); await wait(4000); for (const s of ['set', 'mode', 'install']) { await p.evaluate(() => toTitle()); await goto(p, s); await wait(300); } await p.shut(); return none([...fuera].filter(h => !/^obhrdmbonbiwzxbgkcnl\.supabase\.co$/.test(h)));
  });

  // ---- UI: la app y la web son la misma
  const APPDE = () => { const P = ms => Object.fromEntries(ms.map(m => [m, () => Promise.resolve({ uri: 'file:///x' })])); window.Capacitor = { isNativePlatform: () => true, Plugins: { App: Object.assign(P(['minimizeApp']), { addListener() {} }), Share: P(['share']), Filesystem: P(['writeFile']) } }; };   // como si fuera la app
  const WEBDE = () => { Object.defineProperty(navigator, 'standalone', { value: true }); };   // la web, abierta desde su ícono
  const COMP = () => { navigator.share = () => Promise.resolve(); navigator.canShare = () => true; };   // los dos teléfonos saben compartir
  await req('UI-1', 'La app y la web muestran exactamente las mismas pantallas', async () => {
    const bad = [], TODAS = ['main', 'mode', 'mon', 'set', 'mods', 'friends', 'net', 'controls', 'records', 'postales', 'play', 'pause', 'results', 'compartir', 'mundial', 'nombre', 'borrar', 'conparodia'];
    for (const [w, h, lang, safe] of [[402, 874, 'es', '0,0,62,34'], [874, 402, 'en', '62,62,0,21'], [390, 700, 'en', '0,0,0,0']]) {
      const [app, web] = await Promise.all([APPDE, WEBDE].map(async f => { const c = await browser.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, serviceWorkers: 'block', locale: 'es-MX' }); await c.addInitScript(COMP); return open('manual=1&touch=1&render=cheap&seed=1776&mode=time&lang=' + lang + '&safe=' + safe, { ctx: c, init: f }); }));
      for (const p of [app, web]) await p.evaluate(() => { const s = document.createElement('style'); s.textContent = '*, *::before, *::after { animation: none !important; transition: none !important; caret-color: transparent !important; }'; document.head.appendChild(s); clipType = () => ''; });   // quietas, para compararlas
      const ver = async p => p.evaluate(() => { const q = s => { const e = document.querySelector(s); return e ? e.innerHTML : ''; }, abs = [...document.querySelectorAll('#dui *, #touch *, #tlist *, #wr *, .card *')].map(e => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)].join(); }).join(' '); return q('#dui') + q('#tlist') + q('#touch') + q('#wr') + (typeof SHARE !== 'undefined' && SHARE.el ? SHARE.el.innerHTML.replace(/blob:[^"]+/g, 'blob') : '') + abs; });
      for (const s of TODAS) {
        const pon = p => p.evaluate(s => { DUI.hintOff = true; if (SHARE.el) shareClose(); if (WR.el) wrClose(); if (scene !== 'title') toTitle(); while (UI.from.length) goBack(); WR.me = { nick: '', token: '', pend: [] };
          if (s === 'mode' || s === 'mon') openScr('pick', { what: s }); else if (s === 'play' || s === 'pause') { startPlay(); game.step(90, false); if (s === 'pause') scene = 'pause'; } else if (s === 'results' || s === 'compartir') { startPlay(); game.step(30, false); state.score = 900; HX.why = 'time'; scene = 'results'; if (s === 'compartir') { game.step(2, true); shareOpen(); } }
          else if (s === 'mundial' || s === 'nombre' || s === 'borrar') { wrBoard = () => ({ data: { top: [{ r: 1, n: 'KAIJU', m: 'reptil', s: 900, l: 0, me: s !== 'nombre' }], total: 1 } }); if (s !== 'nombre') WR.me = { nick: 'KAIJU', token: 'x', pend: [] }; wrOpen('list'); if (s !== 'mundial') wrView(s === 'nombre' ? 'join' : 'forget'); } else if (s === 'conparodia') { setMods(true); setMonster('amlo'); } else if (s !== 'main') openScr(s); game.step(6, true); }, s);
        await Promise.all([pon(app), pon(web)]); await wait(250); if (s === 'compartir') await Promise.all([app, web].map(p => p.waitForFunction(() => { const i = SHARE.el && SHARE.el.querySelector('img'); return i && i.complete && i.naturalWidth > 0; }, null, { timeout: 30000 }))); await Promise.all([app, web].map(p => p.evaluate(() => { if (document.activeElement) document.activeElement.blur(); game.step(1, true); }))); await wait(120);
        const [x, y] = [await ver(app), await ver(web)]; if (x !== y) { let i = 0; while (x[i] === y[i]) i++; bad.push(s + ' ' + w + 'x' + h + ': «' + x.slice(Math.max(0, i - 30), i + 50) + '» y «' + y.slice(Math.max(0, i - 30), i + 50) + '»'); continue; }
        if (s !== 'compartir') { const [a, b] = await Promise.all([app, web].map(p => p.screenshot({ animations: 'disabled' }))); if (!a.equals(b)) bad.push(s + ' ' + w + 'x' + h + ': la imagen cambia'); }
      } bad.push(...app.errs, ...web.errs); await app.shut(); await web.shut(); } return none(bad);
  });
  await req('UI-2', 'En Ajustes, la app solo deja fuera lo que ya tiene: instalar y pantalla completa', async () => {
    const lista = async (init, q = '') => { const p = await open('render=cheap&lang=es&' + q, { vp: { width: 402, height: 874 }, touch: true, init }); await slow(p); await p.evaluate(() => { openScr('set'); }); await wait(600); const l = await p.evaluate(() => [...document.querySelectorAll('#dui .page .row b, #dui .page .sub, #dui .page .opt')].map(e => e.textContent.trim())); await p.shut(); return l; };
    const app = await lista(APPDE), web = await lista(() => {}), falta = web.filter(x => !app.includes(x)), sobra = app.filter(x => !web.includes(x)); return falta.every(x => /^(Instalar el juego|Pantalla completa)$/.test(x)) && !sobra.length && app.includes('Mods') && app.length > 15 || 'faltan ' + falta + ', sobran ' + sobra;
  });
  await req('UI-3', 'La app lleva los mismos archivos que la web, sin cambiarles nada', async () => {
    require('child_process').execFileSync(process.execPath, [path.join(ROOT, 'app/copiar.js')], { stdio: 'pipe', env: Object.assign({}, process.env, { APP_PRUEBA: '' }) }); const W = path.join(ROOT, 'app/www'), bad = [], anda = d => { for (const f of fs.readdirSync(path.join(W, d))) { const k = path.join(d, f); if (fs.statSync(path.join(W, k)).isDirectory()) anda(k); else if (!fs.readFileSync(path.join(W, k)).equals(fs.readFileSync(path.join(ROOT, k)))) bad.push(k + ' es distinto'); } }; anda('');
    const usa = (f, d) => { for (const m of fs.readFileSync(path.join(W, f), 'utf8').matchAll(/(?:src|href)="([^"#?:]+)"/g)) if (!/^(\/\/|data)/.test(m[1]) && !fs.existsSync(path.join(W, d, m[1]))) bad.push(f + ' pide ' + m[1]); }; usa('index.html', ''); usa('c/index.html', 'c'); usa('privacidad.html', ''); return none(bad);
  });

  await browser.close(); server.close(); mq.close(); rt.close();
  const f = results.filter(r => !r.ok); console.log('\n' + results.length + ' requisitos, ' + (results.length - f.length) + ' pasan, ' + f.length + ' fallan');
  if (process.env.SALIDA) fs.writeFileSync(process.env.SALIDA, JSON.stringify(results, null, 1));
  process.exit(f.length ? 1 : 0);
}
main().catch(e => { console.error(e); process.exit(2); });
