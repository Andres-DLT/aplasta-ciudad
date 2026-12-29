'use strict';
// Lo que comparten las pruebas de la app en Android (app-android.js) y en iPhone (app-iphone.js): los requisitos,
// las capturas (salen en el registro como texto, FOTO|nombre|parte|total|datos) y el sitio en un navegador normal,
// para jugar en línea contra la app.
const fs = require('fs'), path = require('path'), http = require('http');
const { chromium, webkit } = require('playwright');
const ROOT = path.join(__dirname, '..'), PORT = 8780, SITIO = 'http://localhost:' + PORT + '/';
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', ttf: 'font/ttf', webmanifest: 'application/manifest+json', json: 'application/json' };
const turno = new (require('async_hooks').AsyncLocalStorage)();   // el requisito que corre: cuando se le acaba el tiempo, lo que le quede por hacer se detiene
const vivo = () => { const t = turno.getStore(); if (t && t.fin) throw new Error('fuera de tiempo'); };
const wait = async ms => { vivo(); await new Promise(r => setTimeout(r, ms)); vivo(); };
const results = [], DIR = path.join(__dirname, 'capturas');
const LIMITE = 60000 * (Number(process.env.MINUTOS) || 4), only = (process.env.SOLO || '').split(/[ ,]+/).filter(Boolean);

let G = null; const gancho = T => { G = T; for (const k of ['js', 'tocar', 'deslizar', 'girar', 'abrir', 'cerrar', 'hoja', 'cerrarHoja']) if (T[k]) { const f = T[k]; T[k] = (...a) => { vivo(); return f(...a); }; } };   // T.antes(): antes de cada requisito · T.alFallar(): qué más contar cuando uno falla
async function req(id, text, fn) {
  if (only.length && !only.some(a => id === a || id.startsWith(a + '-'))) return;
  const t0 = Date.now(); let r;
  try { if (G && G.antes) await G.antes(); } catch (e) { console.log('        no se pudo volver a abrir: ' + String(e && e.message || e).slice(0, 200)); }
  const t = { fin: false }; try { r = await Promise.race([turno.run(t, fn), wait(LIMITE).then(() => { t.fin = true; return 'pasaron ' + LIMITE / 60000 + ' minutos'; })]); } catch (e) { r = 'la prueba no terminó: ' + String(e && e.message || e).split('\n').slice(0, 3).join(' ').slice(0, 400); }
  for (const c of abiertos.splice(0)) await c.close().catch(() => {});   // los navegadores que se quedaron abiertos
  const ok = r === true || r === undefined; results.push({ id, ok });
  console.log((ok ? 'pasa  ' : 'FALLA ') + id + '  ' + text + (ok ? '' : '\n        → ' + r) + '  (' + Math.round((Date.now() - t0) / 100) / 10 + ' s)');
  if (!ok && G && G.alFallar) try { await G.alFallar(); } catch (e) { /* nada más que decir */ }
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

let server, browser, safari; const abiertos = [];
async function serve() {
  if (server) return;
  server = http.createServer((q, r) => {
    let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html';
    const p = path.join(ROOT, f); if (!p.startsWith(ROOT)) { r.writeHead(403); r.end(); return; }
    fs.readFile(p, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPES[p.split('.').pop()] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(e ? '' : /\.html$/.test(p) && /iPhone/.test(q.headers['user-agent']) ? String(d).replace('<meta charset="utf-8">', m => m + '<script>' + fs.readFileSync(path.join(__dirname, 'remoto.js'), 'utf8') + '</script>') : d); });
  });
  await new Promise(ok => server.listen(PORT, ok));
}
// el juego en un navegador de esta máquina: el amigo del otro lado, o la tele
async function navegador(q = '', vp = { width: 640, height: 300 }, pag = 'index.html', conSafari = false) {   // conSafari: con su motor, el mismo que usa el iPhone
  await serve();
  if (conSafari && !safari) safari = await webkit.launch();
  if (!browser) browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
  const ctx = await (conSafari ? safari : browser).newContext({ viewport: vp, hasTouch: true, serviceWorkers: 'block', locale: 'es-MX' }), p = await ctx.newPage(); p.errs = [];
  abiertos.push(ctx); p.on('pageerror', e => p.errs.push(String(e).slice(0, 200))); p.salen = p.reserva = 0; p.on('websocket', w => { const mq = /mqtt/.test(w.url()); w.on('framesent', () => { p[mq ? 'reserva' : 'salen']++; });
    if (!mq) { const s = { t0: Date.now(), oye: Date.now(), huecos: [], fin: 0, avisos: [] }; (p.hilos = p.hilos || []).push(s); w.on('framereceived', f => { const t = Date.now(), d = String(f.payload || ''); if (/"broadcast"/.test(d)) { if (t - s.oye > 700) s.huecos.push([Math.round((t - s.t0) / 100) / 10, t - s.oye]); s.oye = t; } else if (!/phx_reply/.test(d)) s.avisos.push(Math.round((t - s.t0) / 1000) + ' s: ' + d.slice(0, 160)); }); w.on('close', () => { s.fin = Math.round((Date.now() - s.t0) / 100) / 10; }); } });   // cada conexión con el servidor del juego: cuándo se quedó callada y cuándo se cerró
  await p.goto(SITIO + pag + '?render=cheap&lang=es&' + (/\brt=/.test(q) || !process.env.EXTRA ? '' : process.env.EXTRA + '&') + q, { timeout: 120000, waitUntil: 'commit' }); p.shut = () => ctx.close(); if (pag !== 'index.html') return p;
  await p.waitForFunction(() => window.game && !document.body.classList.contains('booting'), null, { timeout: 150000 });
  await p.evaluate(() => { const d = drawFrame; let k = 0; drawFrame = () => { if (++k % 30 === 0) d(); }; }); await p.evaluate(PULSO);
  return p;
}
// cuándo se quedó congelada una página (en estas máquinas pasa, y no es la conexión), y cuándo dejó de oír al servidor del juego
const PULSO = () => { if (window.__pulso) return; let u = Date.now(); window.__pulso = []; setInterval(() => { const t = Date.now(); if (t - u > 900) window.__pulso.push([u, t - u]); u = t; }, 100); }, pausas = v => (v || []).map(([u, ms]) => new Date(u).toISOString().slice(11, 21) + ' por ' + Math.round(ms / 100) / 10 + ' s').join(' · ') || 'nunca', congelada = async p => pausas(await p.evaluate(() => window.__pulso));
const callado = (p, ms = 1500) => (p.hilos || []).map(s => 'conexión de las ' + new Date(s.t0).toISOString().slice(11, 19) + (s.fin ? ' cerrada a los ' + s.fin + ' s' : '') + ': ' + (s.huecos.filter(h => h[1] > ms).map(h => 'hasta las ' + new Date(s.t0 + h[0] * 1000).toISOString().slice(11, 21) + ' por ' + Math.round(h[1] / 100) / 10 + ' s').join(' · ') || 'nunca') + (s.avisos.length ? ' · avisos: ' + s.avisos.join(' | ') : '')).join(' ‖ ');
// ---- los requisitos de la app, iguales en los dos teléfonos --------------------------------------------------------------------
// T, el teléfono: js(función, ...datos) corre adentro de la página · tocar y deslizar son toques de verdad, en puntos de la
// página · cap(nombre) · girar(acostado) · abrir() y cerrar() · atras() (Android) · red(sí) (Android) · hoja() y cerrarHoja()
async function espera(T, fn, ms, ...a) { const t0 = Date.now(); for (;;) { let v; try { v = await T.js(fn, ...a); } catch (e) { v = 0; } if (v) return v; if (Date.now() - t0 > ms) return false; await wait(400); } }
const listo = (T, ms = 90000) => espera(T, () => !!window.game && !document.body.classList.contains('booting'), ms);
const caja = (T, sel) => T.js(s => { const e = [...document.querySelectorAll(s)].find(x => x.getBoundingClientRect().width > 0); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; }, sel);
async function tocarEn(T, sel) { const c = await caja(T, sel); if (!c) throw new Error('no está ' + sel); await T.tocar(c.x, c.y); }
const salta = (T, fn, ...a) => T.js(fn, ...a).catch(e => { if (!/la página cambió/.test(e.message)) throw e; });   // lo que lleva a otra página puede cortar su propia respuesta
const inicio = async T => { const s = await T.js(() => { if (scene !== 'title') toTitle(); while (UI.from.length) goBack(); return UI.scr; }); await pinta(T); return s; };
// espera a que lo último esté dibujado: cuatro cuadros y un respiro (estos simuladores tardan en poner la imagen)
const pinta = async (T, ms = 700) => { await T.js(() => new Promise(ok => { let k = 0; const f = () => { if (++k < 4) requestAnimationFrame(f); else ok(); }; requestAnimationFrame(f); setTimeout(ok, 15000); })).catch(() => {}); await wait(T.lento ? ms * 2 : ms); };
// estos simuladores dibujan sin tarjeta gráfica: la imagen chica (T.lento) y menos cuadros
async function ligero(T) {
  if (T.lento && !(await T.js(() => /render=cheap/.test(location.search)))) { await salta(T, () => { location.replace(location.pathname + '?render=cheap'); }); await wait(1500); await listo(T); }
  await T.js(() => { if (window.__ligero) return; window.__ligero = 1; const d = drawFrame; let k = 0; drawFrame = () => { if (++k % (window.__cada || 6) === 0) d(); }; }); await pinta(T);
}

async function gestos(T) { // deslizar con el dedo: lo mismo en la app y en Safari
  await req(T.p + '-2', 'Ajustes se desliza con el dedo hasta el final', async () => {
    await inicio(T); await T.js(() => { DUI.hintOff = true; openScr('set'); }); await pinta(T); await T.cap('2-ajustes');
    let top = 0, max = 1; for (let i = 0; i < 12; i++) { const b = await caja(T, '#dui .page .body'); await T.deslizar(b.x, b.t + b.h * 0.8, b.x, b.t + b.h * 0.15, 300); await wait(900); const n = await T.js(() => { const e = document.querySelector('#dui .page .body'); return [Math.round(e.scrollTop), e.scrollHeight - e.clientHeight]; }); if (n[0] === top && i > 0) break; [top, max] = n; if (top >= max - 3) break; }
    await T.cap('2-ajustes-final'); return top >= max - 3 && max > 50 || 'se queda en ' + top + ' de ' + max;
  });
  await req(T.p + '-3', 'La hoja de modos se cierra arrastrando su orilla, y el monstruo cambia deslizando', async () => {
    await T.js(() => { if (window.__dedo) return; window.__dedo = []; for (const ev of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) addEventListener(ev, e => { const l = window.__dedo; if (ev === 'pointermove' && l.length && l[l.length - 1][0] === ev) l.pop(); l.push([ev, Math.round(e.clientX), Math.round(e.clientY), e.pointerId, (e.target.className || e.target.id || e.target.tagName || '') + '']); if (l.length > 14) l.shift(); }, true); });
    const bad = []; await inicio(T); await T.js(() => openScr('pick', { what: 'mode' })); await pinta(T); await T.cap('3-modos'); const g = await caja(T, '#dui .sheet .grab') || await caja(T, '#dui .sheet .hd'), v = await T.js(() => [innerWidth, innerHeight, duiTall()]);
    if (v[2]) await T.deslizar(g.x, g.y + 2, g.x, Math.min(v[1] - 6, g.y + v[1] * 0.45), 260); else await T.deslizar(g.l + 14, v[1] / 2, Math.min(v[0] - 4, g.l + v[0] * 0.4), v[1] / 2, 260);
    if (!(await espera(T, () => UI.scr === 'main', 8000))) bad.push('la hoja no se cerró (' + await T.js(() => JSON.stringify([window.__dedo.splice(0), SW.id, SW.kind, DUI.scr])) + ', orilla en ' + JSON.stringify(g) + ')');
    await inicio(T); const k = await T.js(() => monKind), b = await caja(T, '#dui .blob'); await T.deslizar(b.l + b.w * 0.8, b.y, b.l + b.w * 0.2, b.y, 220); await espera(T, k => monKind !== k, 8000, k); const k2 = await T.js(() => [monKind, UI.scr]); if (k2[0] === k) bad.push('el monstruo no cambió (' + k + ', ' + k2[1] + ', ' + await T.js(() => JSON.stringify([window.__dedo, SW.id, SW.kind, DUI.scr])) + ')'); return none(bad);
  });
  await req(T.p + '-4', 'JUGAR empieza la partida, y golpe, pisotón, especial y pausa responden al dedo', async () => {
    const bad = []; await inicio(T); await T.js(() => { TUT.done = true; tipRounds = 3; setMode('time'); if (!window.__h) { window.__h = new Set(); const add = hit.add.bind(hit); hit.add = c => { window.__h.add(c); return add(c); }; } }); await pinta(T); await tocarEn(T, '#dui .play'); if (!(await espera(T, () => scene === 'play', 15000))) return 'JUGAR no empieza (' + await T.js(() => scene + ' ' + UI.scr) + ')';
    await T.js(() => { clearInterval(window.__viva); window.__viva = setInterval(() => { if (scene === 'play') M.hp = 100; }, 200); });   // en una máquina lenta, el ejército lo derribaba antes de los toques
    await espera(T, () => state.t > 1, 60000); await pinta(T); await T.cap('4-partida');
    for (const k of ['KeyJ', 'Space', 'KeyK', 'KeyP']) { await T.js(() => window.__h.clear()); const c = await caja(T, '#touch button[data-k="' + k + '"]'); if (!c) { bad.push('falta ' + k); continue; } await T.tocar(c.x, c.y); if (!(await espera(T, k => window.__h.has(k), 8000, k))) bad.push(k + ' no responde'); await wait(400); }
    if (!(await espera(T, () => scene === 'pause', 8000))) bad.push('la pausa no abre'); await T.js(() => { clearInterval(window.__viva); }); await pinta(T); await T.cap('4-pausa'); return none(bad);
  });
}
const sale = async T => { for (let i = 0; i < 25; i++) { await wait(1000); if (await T.hoja()) { await wait(3500); return T.hoja(); } } return false; };   // la hoja de compartir del teléfono
async function pruebas(T) {
  await gestos(T);
  await req(T.p + '-5', 'Al girar el teléfono, el juego llena la pantalla y la partida sigue', async () => {
    const bad = []; await inicio(T); await T.js(() => { setMode('time'); startPlay(); }); await espera(T, () => scene === 'play' && state.t > 1, 60000); const t = await T.js(() => state.t);
    for (const ac of [true, false]) { await T.girar(ac); await espera(T, a => innerWidth > innerHeight === a, 15000, ac); await wait(1200); await pinta(T); await T.cap(ac ? '5-acostado' : '5-parado'); const r = await T.js(() => { const c = document.getElementById('game').getBoundingClientRect(); return [innerWidth, innerHeight, Math.round(c.width), Math.round(c.height), Math.round(c.left), Math.round(c.top), state.t, scene]; }); if (r[0] > r[1] !== ac) bad.push('no giró: ' + r); if (ac ? r[2] < r[0] - 2 || r[3] < r[1] - 2 : r[2] < r[0] * 0.9 || Math.abs(r[4] * 2 + r[2] - r[0]) > 4) bad.push('no llena: ' + r); if (r[6] < t) bad.push('la partida empezó de nuevo'); }
    await T.girar(true); await wait(1200); await inicio(T); await T.cap('5-inicio-acostado'); await T.js(() => openScr('pick', { what: 'mode' })); await pinta(T); await T.cap('5-modos-acostado'); await T.girar(false); await wait(1500); return none(bad);
  });
  await req(T.p + '-6', 'Lo guardado sigue al cerrar la app y volver a abrirla', async () => {
    await T.js(() => { setTheme('mar'); setMonster('pulpo'); localStorage.setItem('prueba', 'sigue'); }); await wait(800); await T.cerrar(); await T.abrir(); await listo(T); await ligero(T); const r = await T.js(() => [THEME.pal, monKind, localStorage.getItem('prueba'), (window.__errores || []).join(' ')]); return r[0] === 'mar' && r[1] === 'pulpo' && r[2] === 'sigue' && !r[3] || JSON.stringify(r);
  });
  if (T.red) await req(T.p + '-7', 'Sin internet, la app abre y se juega', async () => {
    try { await T.cerrar(); await T.red(false); await T.abrir(); await listo(T); await ligero(T); const r = await T.js(() => { setMode('time'); TUT.done = true; startPlay(); return Promise.race([fetch(SERVER.url, { mode: 'no-cors', cache: 'no-store' }).then(() => 'sí hay internet', () => ''), new Promise(ok => setTimeout(ok, 8000, ''))]); }); const ok = await espera(T, () => scene === 'play' && state.t > 2, 60000); await inicio(T); await T.cap('7-sin-internet'); const e = await T.js(() => (window.__errores || []).join(' ')); return ok && !r && !e || JSON.stringify([ok, r, e]); } finally { await T.red(true); await wait(4000); }
  });
  await req(T.p + '-8', 'Compartir abre la hoja del teléfono, con el link y con una imagen', async () => {
    const abre = async f => { for (let k = 0; k < 2; k++) { await T.js(f); if (await sale(T)) return true; console.log('        la hoja no se queda abierta' + (k ? '' : ': otra vez')); await T.cerrarHoja(); if (T.antes) await T.antes(); await inicio(T); } return false; };   // a veces el simulador la cierra solo
    const bad = []; await inicio(T); if (!(await abre(() => { appShare({ title: 'Aplasta Ciudad', text: 'Juega conmigo. Sala ABCDE', url: SITE + '?sala=ABCDE' }); }))) bad.push('con el link no abre'); await T.cap('8-compartir-link'); await T.cerrarHoja();
    if (!(await abre(() => { document.getElementById('game').toBlob(b => { appShareFile(b, 'aplasta-ciudad.jpg', 'Mira').catch(e => { window.__err8 = String(e && e.message || e); }); }, 'image/jpeg'); }))) bad.push('con la imagen no abre: ' + await T.js(() => window.__err8 || '')); await T.cap('8-compartir-imagen'); await T.cerrarHoja(); return none(bad);
  });
  for (let v = 0; v < (Number(process.env.VECES) || 1); v++) await req(T.p + '-9', 'La app y un navegador juegan en la misma sala por el servidor del juego, sin separarse', async () => {
    const bad = []; await inicio(T); await ligero(T); const code = await T.js(() => { DUI.hintOff = true; openScr('net'); netHost(); openScr('lobby'); return NET.code; }), b = await navegador('sala=' + code);
    if (!(await espera(T, () => NET.state === 'ready', 60000))) { const s = await T.js(() => [NET.state, NET.pipes.list.map(c => [!!c.main, c.up])]), g = await b.evaluate(() => [NET.state, NET.pipes.list.map(c => [!!c.main, c.up])]); await b.shut(); return 'no se conectan: app ' + JSON.stringify(s) + ', navegador ' + JSON.stringify(g); }
    await espera(T, () => NET.pipes.list.some(c => c.main && c.up), 20000); await wait(1500); const con = await T.js(() => [NET.link, Math.round(NET.rtt * 1000), !!NET.pipes.list.find(c => c.main && c.up), NET.pipes.spared]); console.log('        conexión ' + con[0] + ', ' + con[1] + ' ms ida y vuelta, servidor del juego: ' + con[2] + ', reserva: ' + con[3]); if (!con[2]) bad.push('no fue por el servidor del juego'); await T.cap('9-sala');
    const teclas = () => { window.__b = setInterval(() => { if (scene !== 'play') return; for (const k of ['KeyW', 'KeyK', 'KeyA']) Math.random() < 0.5 ? down.add(k) : down.delete(k); if (Math.random() < 0.4) hit.add(['KeyJ', 'Space', 'KeyL'][Math.floor(Math.random() * 3)]); }, 90); };
    const que = () => [scene, NET.state, NET.link, Math.round(NET.rtt * 1000) + 'ms', 'paso', NET.L && NET.L.f, 'D', NET.L && NET.L.D, 'faltan', NET.L && NET.L.f + 1 - NET.L.have, NET.dcR && NET.dcR.readyState, NET.pc && NET.pc.iceConnectionState, 'oído', Math.round(netNow() - NET.lastHeard), 'directo', Math.round(netNow() - NET.dirT), document.hidden ? 'escondida' : ''].join(' ');
    await T.js(() => { window.__cada = 20; }); await b.evaluate(() => { drawFrame = () => {}; });   // lo que se prueba es la conexión: los dos dibujan apenas, porque comparten esta máquina
    await T.js(PULSO);
    for (const [m, a, k] of [['coop', 'reptil', 'golem'], ['vs', 'putin', 'pulpo']]) {
      await b.evaluate(k => { NET.kind = k; sendLobby(); }, k); await wait(800); await T.js((a, m) => { NET.kind = a; NET.mode = m; sendLobby(); netStartGame(); }, a, m); if (!(await espera(T, () => scene === 'play' && NET.lock && NET.L.f > 60, 90000))) { console.log('          app: ' + await T.js(que) + ' · navegador: ' + await b.evaluate(que)); bad.push(m + ': no arranca'); break; }
      await T.js(teclas); await b.evaluate(teclas); const t0 = Date.now(), f0 = await T.js(() => NET.L.f); let va = false; for (let i = 0; i < 12 && !va; i++) { va = await espera(T, () => NET.checks >= 5, 9000); if (!va) console.log('          app: ' + await T.js(que) + ' · navegador: ' + await b.evaluate(que)); if (!va && await T.js(() => !NET.lock)) break; } if (!va) bad.push(m + ': se atora'); const f1 = await T.js(() => NET.L.f), s = (Date.now() - t0) / 1000; await T.cap('9-' + m);
      const r = [await T.js(() => { clearInterval(window.__b); down.clear(); return [NET.desync, NET.checks]; }), await b.evaluate(() => { clearInterval(window.__b); down.clear(); return [NET.desync, NET.checks]; })]; console.log('        ' + m + ': ' + Math.round((f1 - f0) / s) + ' pasos por segundo, ' + r[0][1] + ' comprobaciones'); if (r[0][0] || r[1][0]) bad.push(m + ': se separaron en el paso ' + (r[0][0] || r[1][0]));
      await T.js(() => netToLobby()); await b.evaluate(() => netToLobby()); await wait(1500);
    } console.log('        páginas congeladas: la app ' + pausas(await T.js(() => window.__pulso)) + ' · el navegador ' + await congelada(b)); console.log('        el navegador no oyó al servidor: ' + callado(b));
    bad.push(...b.errs); await T.js(() => { window.__cada = 6; netLeave(); toTitle(); }); await b.shut(); return none(bad);
  });
  await req(T.p + '-10', 'La app sirve de control para la tele, y regresa al juego', async () => {
    const bad = [], tv = await navegador('tele=1'), code = await tv.evaluate(() => TV.code); await salta(T, c => { location.href = 'c/index.html?s=' + c; }, code); const ok = await tv.waitForFunction(() => teleN() === 1, null, { timeout: 60000 }).then(() => true, () => false); if (!ok) bad.push('la tele no ve el celular');
    if (ok) { await tv.evaluate(() => { TUT.done = true; tipRounds = 3; setMode('time'); startPlay(); window.__h = new Set(); const o = telePads; telePads = () => { const r = o(); if (r[0]) for (const c of r[0].hit) window.__h.add(c); return r; }; }); if (!(await espera(T, () => !document.getElementById('s-play').hidden, 30000))) bad.push('no sale el control'); await pinta(T); await T.cap('10-control'); for (const k of ['KeyJ', 'Space']) { const c = await caja(T, '#s-play [data-k=' + k + ']'); await T.tocar(c.x, c.y); if (!(await tv.waitForFunction(k => window.__h.has(k), k, { timeout: 8000 }).then(() => true, () => false))) bad.push(k + ' no llega a la tele'); } console.log('        conexión con la tele: ' + await T.js(() => C.S.link())); }
    await tv.shut(); await T.js(() => { C.S.close(); C.S = null; askCode(); }); await pinta(T); await T.cap('10-codigo'); await tocarEn(T, '#code-back'); if (!(await listo(T))) bad.push('no regresa al juego'); await ligero(T); return none(bad);
  });
  await req(T.p + '-11', 'Los ajustes son los de la web, y los personajes de parodia se activan y juegan', async () => {
    const bad = [], lee = () => [...document.querySelectorAll('#dui .page .row b, #dui .page .sub, #dui .page .opt')].map(e => e.textContent.trim()); await inicio(T); await T.js(() => { setLang('es'); openScr('set'); }); await wait(900); const app = await T.js(lee), b = await navegador('', { width: 402, height: 874 }); await b.evaluate(() => { enableTouch(); openScr('set'); }); await wait(900); const web = await b.evaluate(lee); await b.shut();
    const falta = web.filter(x => !app.includes(x) && !/^(Instalar el juego|Pantalla completa)$/.test(x)), sobra = app.filter(x => !web.includes(x)); if (falta.length || sobra.length || app.length < 15) bad.push('faltan ' + falta + ', sobran ' + sobra);
    await inicio(T); await T.js(() => { openScr('set'); openScr('mods'); setMods(true); }); await pinta(T); await T.cap('11-mods'); await T.js(() => { setMonster('amlo'); }); await inicio(T); await T.cap('11-parodia'); await T.js(() => { setMode('time'); TUT.done = true; startPlay(); }); if (!(await espera(T, () => scene === 'play' && state.t > 1 && monKind === 'amlo', 60000))) bad.push('no juega'); await inicio(T); await T.js(() => { setMods(false); }); if (await T.js(() => MON_ORDER.length) !== 7) bad.push('no se apagan'); return none(bad);
  });
  await req(T.p + '-12', 'La tabla mundial contesta desde la app, y la política de privacidad abre y regresa', async () => {
    const bad = [], j = await T.js(() => wrCall('ac_board', { p_mode: wrMode('campaign', WR_NOW), p_monster: null, p_day: 0, p_token: null }).then(j => j.ok, e => String(e))); if (j !== true) bad.push('la tabla: ' + j); await T.js(() => { wrOpen('list'); }); await wait(2500); await pinta(T); await T.cap('12-records'); await salta(T, () => { wrClose(); privacyOpen(); }); if (!(await espera(T, () => /Privacidad|Privacy/.test(document.title) && !!document.getElementById('back'), 20000))) return 'la política no abre'; await pinta(T); await T.cap('12-privacidad'); await tocarEn(T, '#back'); if (!(await listo(T))) bad.push('no regresa al juego'); await ligero(T); return none(bad);
  });
}

function resumen() { const f = results.filter(r => !r.ok); console.log('\n' + results.length + ' requisitos, ' + (results.length - f.length) + ' pasan, ' + f.length + ' fallan' + (f.length ? ': ' + f.map(r => r.id).join(' ') : '')); return f.length; }
async function fin() { for (const b of [browser, safari]) if (b) await b.close(); if (server) server.close(); process.exit(resumen() ? 1 : 0); }
module.exports = { wait, req, none, foto, navegador, congelada, callado, fin, resumen, pruebas, gestos, listo, ligero, espera, inicio, pinta, gancho, SITIO, serve };
