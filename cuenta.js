'use strict';
// How the game is played, counted without knowing who plays: totals per day of a few things (the game opened, a round
// started, the tutorial finished…), added up on the game's own server (supabase/conteo.sql). What goes out is only a name
// and a number: no player, no device, no address, nothing that joins two of them. This device decides by itself whether it
// is new or coming back, and remembers only that. The privacy page (privacidad.html) says so and has a switch to stop it.

const CU_KEY = 'aplasta-ciudad-cuenta', CU_OFF = 'aplasta-ciudad-cuenta-no';
const CU = { q: {}, on: false, rounds: 0, first: false, busy: false, fr: null };
function cuentaMay() {
  if (MANUAL || !(SERVER.url && SERVER.key)) return false;
  if (window.__errores) return false;   // the app under test in a simulator (pruebas/remoto.js)
  if (location.hostname === 'localhost' && !APP && !NET_Q.get('cuenta')) return false;   // the game under test: only when the test asks, to its own address. Inside the app the address is localhost too
  try { if (navigator.globalPrivacyControl || localStorage.getItem(CU_OFF) === '1') return false; } catch (e) { /* no storage */ }
  return true;
}
function cuenta(name, n) { if (CU.on) CU.q[name] = Math.min(50, (CU.q[name] || 0) + (n || 1)); }
function cuentaSend() { // everything waiting, in one message; if it can't go now it waits for the next
  const names = Object.keys(CU.q);
  if (!CU.on || CU.busy || !names.length) return;
  const e = CU.q; CU.q = {}; CU.busy = true;
  const back = () => { for (const k in e) cuenta(k, e[k]); };
  try {
    fetch((NET_Q.get('cuenta') || SERVER.url) + '/rest/v1/rpc/ac_count', { method: 'POST', keepalive: true, headers: { apikey: SERVER.key, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_events: e }) })
      .then(r => { if (!r.ok && r.status >= 500) back(); }, back).finally(() => { CU.busy = false; });
  } catch (er) { CU.busy = false; back(); }
}
// the game opens: once a day for each device, and whether it is new, back the next day, or back after a week
function cuentaOpen() {
  CU.on = cuentaMay(); if (!CU.on) return;
  setTimeout(cuentaSend, 8000); setInterval(cuentaSend, 60000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { CU.fr = null; cuentaSend(); } });
  addEventListener('pagehide', cuentaSend);
  const day = today(), num = d => Math.round(Date.UTC(Math.floor(d / 10000), Math.floor(d / 100) % 100 - 1, d % 100) / 864e5);
  let o = null;
  try { o = JSON.parse(localStorage.getItem(CU_KEY) || 'null'); } catch (e) { /* damaged: as new */ }
  if (!o || !(o.first > 20200101)) { o = { first: day, last: 0, back: [] }; CU.first = true; cuenta('nuevo'); }
  if (o.last !== day) {
    cuenta('abre'); cuenta(APP ? 'en_app' : isStandalone() ? 'en_instalado' : 'en_web'); cuenta(matchMedia('(pointer: coarse)').matches ? 'en_celular' : 'en_computadora');
    const gone = num(day) - num(o.first), k = gone === 1 ? 'dia_1' : gone >= 7 ? 'dia_7' : gone > 1 ? 'dia_2a6' : '';
    if (k && !(o.back || []).includes(k)) { cuenta('regresa_' + k); o.back = (o.back || []).concat(k); }
    o.last = day;
  }
  CU.first = o.first === day;   // its first day: how far a new player gets
  try { localStorage.setItem(CU_KEY, JSON.stringify(o)); } catch (e) { CU.first = false; }
}
// a round starts and ends: the scene says it, so every way of starting one is counted once
let _cuScene = '', _cuState = null;
function cuentaTick() { // index.html, every step
  if (!CU.on || scene === _cuScene && state === _cuState) return;
  const was = _cuScene, same = state === _cuState; _cuScene = scene; _cuState = state;
  if (scene === 'play' && (was !== 'pause' || !same)) {
    CU.rounds++; CU.fr = { n: 0, t: performance.now() };
    const how = NET.on ? 'sala_' : TV.on ? 'tele_' : '';
    cuenta('juega_' + how + mode); if (!isParody(monKind)) cuenta('con_' + monKind); else cuenta('con_parodia');
    if (CU.rounds === 2) cuenta('otra');
    if (CU.first && CU.rounds <= 3) cuenta('nuevo_juega_' + CU.rounds);
    if (retoLive()) cuenta('reto_juega');
  } else if ((scene === 'results' || scene === 'over') && (was === 'play' || was === 'pause')) {
    cuenta((scene === 'results' ? 'gana_' : 'pierde_') + mode);
    if (inCamp()) cuenta('nivel_' + (HX.lvl + 1) + (scene === 'results' ? '_gana' : '_pierde'));
    if (retoLive() && state.score > RETO.score) cuenta('reto_gana');
    if (CU.first && CU.rounds === 1) cuenta('nuevo_acaba_1');
    cuentaFps();
  }
}
function cuentaFrame() { if (CU.fr && scene === 'play') CU.fr.n++; }
function cuentaFps() { // how smooth it ran on this kind of device, in three steps
  const f = CU.fr; CU.fr = null; if (!f) return;
  const s = (performance.now() - f.t) / 1000; if (s < 20) return;
  const v = f.n / s;
  cuenta((matchMedia('(pointer: coarse)').matches ? 'celular_' : 'compu_') + (v >= 50 ? 'fluido' : v >= 30 ? 'regular' : 'lento'));
}
