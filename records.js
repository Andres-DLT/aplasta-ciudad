'use strict';
// The world records: one table for everyone who plays, kept in a free Supabase project (supabase/records.sql).
// A player who wants their records there writes a name (no account, no email, nothing else); the server gives this
// device a token, and each finished round of one player (campaign, against the clock, free play, the daily challenge) goes to the table. The
// server checks every name and score and keeps each player's best per mode and monster. The game never waits on it:
// with no connection, or with the table down, it plays as before and sends the round later.

const WR_CFG = { url: SERVER.url, key: SERVER.key };   // servidor.js; the tables only open through the server's checks
(function () { // a test on this computer may point the game at another table: ?wrurl=…&wrkey=…
  if (!['localhost', '127.0.0.1'].includes(location.hostname)) return;
  const params = new URLSearchParams(location.search);   // (index.html's comes later)
  if (params.get('wrurl')) WR_CFG.url = params.get('wrurl');
  if (params.get('wrkey')) WR_CFG.key = params.get('wrkey');
})();
const WR_MODES = ['campaign', 'time', 'free', 'daily'];
// the tables by city and by week (supabase/lugares.sql): the same modes but the daily challenge, which is a table of its own each day
const WR_PLACE_MODES = ['campaign', 'time', 'free'];
// The second table began when the combo changed (emocion.js): its points are not the ones from before. The first one stays as it
// was, to look at, and a round that was waiting on this device since then still goes to it.
const WR_NOW = 2;
function wrMode(m, v) { return v === WR_NOW ? m + '2' : m; }   // how the server calls that table's modes
const WR_KEY = 'aplasta-ciudad-mundial';
const WR = { me: null, last: null, boards: {}, old: false, busy: false, flushT: 0, el: null, tab: 'time', mon: '', place: '', week: false, view: 'list', msg: '' };
function wrOn() { return !!(WR_CFG.url && WR_CFG.key) && !MANUAL; }
function wrLoad() {
  try { const o = JSON.parse(localStorage.getItem(WR_KEY) || 'null'); if (o && typeof o === 'object') return { nick: o.nick || '', token: o.token || '', pend: Array.isArray(o.pend) ? o.pend.slice(0, 8) : [] }; } catch (e) { /* no storage */ }
  return { nick: '', token: '', pend: [] };
}
WR.me = wrLoad();
function wrSave() { try { localStorage.setItem(WR_KEY, JSON.stringify(WR.me)); } catch (e) { /* no storage */ } }
function wrSigned() { return !!(WR.me.token && WR.me.nick); }

// one call to the table: the server's answer, or an error when it can't be reached in 8 seconds
async function wrCall(fn, body) {
  const ctl = typeof AbortController === 'function' ? new AbortController() : null;
  const t = setTimeout(() => ctl && ctl.abort(), 8000);
  try {
    const res = await fetch(WR_CFG.url.replace(/\/+$/, '') + '/rest/v1/rpc/' + fn, {
      method: 'POST', headers: { apikey: WR_CFG.key, 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctl ? ctl.signal : undefined,
    });
    if (!res.ok) throw new Error('http ' + res.status);
    const j = await res.json();
    if (!j || typeof j !== 'object') throw new Error('answer');
    return j;
  } finally { clearTimeout(t); }
}

// ---- a finished round -----------------------------------------------------------------------------------------------
function wrRound(st) {
  return { v: WR_NOW, mode, monster: monKind, score: Math.round(st.score), pct: Math.round(st.city * 10) / 10, secs: Math.round(st.t * 10) / 10,
    level: mode === 'campaign' ? st.level : null, city: cityNum, day: mode === 'daily' ? today() : 0, place: (typeof themeOf === 'function' && themeOf(cityNum)) || '' };
}
function wrSendable(st) { return wrOn() && camp !== RETO.camp && !(HX.rule && mode !== 'daily') && PL.n === 1 && !NET.on && WR_MODES.includes(mode) && st.score > 0; }
function wrRoundEnd(st) { // game.js: a round of one player just ended (after the local records)
  WR.last = null;
  if (!wrSendable(st)) return;
  const r = wrRound(st);
  if (wrSigned()) { WR.last = { r, s: 'send' }; wrSend(r, WR.last); return; }
  // no name yet: a round worth keeping (a new local record) waits on this device for one
  if (HX.place > 0) { wrQueue(r); WR.last = { r, s: 'need' }; }
  else WR.last = { r, s: 'none' };
}
function wrQueue(r) { // keep the best waiting round of each mode and monster (and day)
  const k = x => (x.v || 1) + '|' + x.mode + '|' + x.monster + '|' + x.day;
  const i = WR.me.pend.findIndex(p => k(p) === k(r));
  if (i >= 0) { if (WR.me.pend[i].score >= r.score) return; WR.me.pend.splice(i, 1); }
  WR.me.pend.unshift(r); WR.me.pend = WR.me.pend.slice(0, 8); wrSave();
}
async function wrSend(r, mark) {
  try {
    const j = await wrCall('ac_submit', { p_token: WR.me.token, p_mode: wrMode(r.mode, r.v || 1), p_monster: r.monster, p_score: r.score, p_pct: r.pct, p_secs: r.secs,
      p_level: r.level, p_city: r.city, p_day: r.day });
    if (j.ok) {
      WR.boards = {};   // the tables changed
      if (mark) Object.assign(mark, { s: 'saved', rank: j.rank, total: j.total, best: j.best, up: j.improved });
      await wrSendPlace(r, mark);
      return true;
    }
    if (j.err === 'auth') { WR.me.token = ''; wrSave(); wrQueue(r); if (mark) mark.s = 'need'; return false; }   // the table doesn't know this device any more: it waits for a name
    if (j.err === 'slow' || j.err === 'limit') { wrQueue(r); if (mark) mark.s = 'later'; return false; }
    if (j.err === 'mode' && r.v === WR_NOW) { wrQueue(r); if (mark) mark.s = 'soon'; return false; }   // the server doesn't have this table yet: the round waits for it
    if (mark) mark.s = 'no';   // the server didn't take it (a score or a round it doesn't believe)
    return true;
  } catch (e) { wrQueue(r); if (mark) mark.s = 'later'; return false; }
}
async function wrSendPlace(r, mark) { // the same round, to its city's table and the week's. If they can't be reached, the world table has it
  if ((r.v || 1) !== WR_NOW || !r.place || !/^[a-z]{2,12}$/.test(r.place) || !WR_PLACE_MODES.includes(r.mode)) return;
  try {
    const j = await wrCall('ac_submit_place', { p_token: WR.me.token, p_mode: wrMode(r.mode, WR_NOW), p_monster: r.monster, p_score: r.score, p_pct: r.pct, p_secs: r.secs, p_level: r.level, p_place: r.place });
    if (j.ok) { WR.boards = {}; if (mark) mark.pl = { week: j.week, city: j.city }; if (WR.el) wrRender(); }
  } catch (e) { /* not there yet, or no connection: only the world table has it */ }
}
async function wrFlush() { // send what waits on this device, a few seconds apart
  if (!wrOn() || !wrSigned() || WR.flushing || !WR.me.pend.length) return;
  WR.flushing = true;
  try {
    while (WR.me.pend.length && wrSigned()) {
      const r = WR.me.pend[WR.me.pend.length - 1];
      WR.me.pend.pop(); wrSave();
      const mark = WR.last && WR.last.r === r ? WR.last : null;
      if (!(await wrSend(r, mark))) break;
      await new Promise(f => setTimeout(f, 3500));
    }
  } finally { WR.flushing = false; }
}
setTimeout(wrFlush, 4000);
setInterval(wrFlush, 120000);
addEventListener('online', () => setTimeout(wrFlush, 1500));

// ---- the boards, kept for half a minute ------------------------------------------------------------------------------
function wrBoardKey(m, mon, pl, wk) { return wrMode(m, WR.old ? 1 : WR_NOW) + '|' + (mon || '') + '|' + (m === 'daily' ? today() : 0) + (pl || wk ? '|' + (pl || '') + '|' + (wk ? 1 : 0) : ''); }
function wrBoard(m, mon, force, pl, wk) { // pl, wk: one city's table and this week's (supabase/lugares.sql), with no monster
  const byPlace = !WR.old && WR_PLACE_MODES.includes(m) && !!(pl || wk);
  const k = byPlace ? wrBoardKey(m, '', pl, wk) : wrBoardKey(m, mon), b = WR.boards[k];
  if (b && !force && (b.loading || performance.now() - b.at < 30000)) return b;
  const nb = WR.boards[k] = { loading: true, at: performance.now(), data: b && b.data, err: false };
  (byPlace ? wrCall('ac_board_place', { p_mode: wrMode(m, WR_NOW), p_place: pl || '', p_week: wk ? 1 : 0, p_token: WR.me.token || null })
    : wrCall('ac_board', { p_mode: wrMode(m, WR.old ? 1 : WR_NOW), p_monster: mon || null, p_day: m === 'daily' ? today() : 0, p_token: WR.me.token || null }))
    .then(j => { nb.loading = false; nb.at = performance.now(); if (j.ok) { nb.data = j; nb.err = false; if (WR.me.token && !j.signed) { WR.me.token = ''; wrSave(); } } else nb.err = j.err === 'mode' || j.err === 'place' ? 'soon' : 'net'; wrRender(); })
    .catch(e => { nb.loading = false; nb.at = performance.now(); nb.err = byPlace && /http 404/.test(String(e)) ? 'soon' : 'net'; wrRender(); });   // 404: the server doesn't have these tables yet
  return nb;
}

// ---- in the game's own picture: a line on the end screens and a peek at the table on the title ------------------------
function wrEndLine() { // [text, colour] under the round's figures, or null
  const L = WR.last;
  if (!L || !wrOn()) return null;
  const blink = Math.floor(uiT * 4) % 2 ? COL.yellow : COL.white;   // [text, colour, stands out]
  if (L.s === 'send') return [t('TABLA MUNDIAL: ENVIANDO TU PARTIDA…', 'WORLD TABLE: SENDING YOUR ROUND…'), COL.gray];
  if (L.s === 'saved') {
    const W = L.pl && L.pl.week, C = L.pl && L.pl.city, cn = cityLabel(L.r.city);   // the week's table and the city's (lugares.sql), when they answered
    if (!(L.up && L.rank === 1)) {
      if (W && W.up && W.rank === 1) return [t('¡ERES EL NÚMERO 1 DE LA SEMANA EN ' + MODE_NAME[L.r.mode] + '!', "YOU'RE THIS WEEK'S NUMBER 1 IN " + tr(MODE_NAME[L.r.mode]) + '!'), blink, true];
      if (C && C.up && C.rank === 1) return [t('¡ERES EL NÚMERO 1 EN ' + cn + '!', "YOU'RE NUMBER 1 IN " + tr(cn) + '!'), blink, true];
      if (!L.up && W && W.up) return [t('TABLA DE LA SEMANA: PUESTO ' + W.rank + ' DE ' + W.total, "THIS WEEK'S TABLE: PLACE " + W.rank + ' OF ' + W.total), blink, true];
    }
    if (L.up && L.rank === 1) return [t('¡ERES EL NÚMERO 1 DEL MUNDO EN ' + MODE_NAME[L.r.mode] + '!', "YOU'RE NUMBER 1 IN THE WORLD IN " + tr(MODE_NAME[L.r.mode]) + '!'), blink, true];
    if (L.up) return [t('¡NUEVO RÉCORD MUNDIAL TUYO! PUESTO ' + L.rank + ' DE ' + L.total, 'YOUR NEW WORLD RECORD! PLACE ' + L.rank + ' OF ' + L.total), blink, true];
    return [t('TABLA MUNDIAL: PUESTO ' + L.rank + ' DE ' + L.total + ' · TU MEJOR: ' + L.best, 'WORLD TABLE: PLACE ' + L.rank + ' OF ' + L.total + ' · YOUR BEST: ' + L.best), COL.gray];
  }
  if (L.s === 'need') return [t('ESCRIBE TU NOMBRE Y ENTRA A LA TABLA MUNDIAL', 'WRITE YOUR NAME AND JOIN THE WORLD TABLE'), COL.yellow, true];
  if (L.s === 'later') return [t('SIN CONEXIÓN CON LA TABLA: LA ENVÍO DESPUÉS', 'NO CONNECTION TO THE TABLE: IT GOES LATER'), COL.gray];
  if (L.s === 'soon') return [t('LA TABLA NUEVA ABRE PRONTO. TU PARTIDA YA ESTÁ GUARDADA', 'THE NEW TABLE OPENS SOON. YOUR ROUND IS SAVED'), COL.gray];
  if (L.s === 'no') return [t('ESTA PARTIDA NO ENTRÓ A LA TABLA MUNDIAL', "THIS ROUND DIDN'T MAKE THE WORLD TABLE"), COL.gray];
  return null;
}
function wrDrawEnd(g) { // game.js: the end screens of one player
  const l = wrEndLine();
  if (l) text5(g, l[0], RW / 2, 165, l[1], { align: 'center' });
}
function wrEndButton() { // menu.js: one more button on the end screens
  if (!wrOn() || PL.n !== 1 || NET.on || !WR_MODES.includes(mode)) return null;
  const need = WR.last && WR.last.s === 'need';
  return ['world', need ? t('GUARDAR MI NOMBRE', 'SAVE MY NAME') : t('TABLA MUNDIAL', 'WORLD TABLE'), () => wrOpen(need ? 'join' : 'list')];
}
function wrTab() { return WR_MODES.includes(mode) ? mode : 'time'; }
function wrDrawPanel(g, x, y, w, h) { // menu.js: the right panel while RÉCORDS MUNDIALES is in focus
  const m = wrTab(), b = wrBoard(m, '');
  text5(g, t('TABLA MUNDIAL · ', 'WORLD TABLE · ') + (m === 'daily' ? t('RETO DE HOY', "TODAY'S CHALLENGE") : tr(MODE_NAME[m])), x + 6, y + 5, COL.orange);
  const d = b.data;
  if (!d) { wrap5(b.err === 'soon' ? wrErr('soon').toUpperCase() : b.err ? t('NO HAY CONEXIÓN CON LA TABLA AHORA. EL JUEGO SIGUE IGUAL.', "NO CONNECTION TO THE TABLE RIGHT NOW. THE GAME PLAYS THE SAME.") : t('CARGANDO…', 'LOADING…'), w - 12).forEach((s, i) => text5(g, s, x + 6, y + 22 + i * 9, COL.gray)); return; }
  const top = d.top.slice(0, 7);
  if (!top.length) wrap5(t('NADIE HA ENTRADO A ESTA TABLA TODAVÍA. ¡SÉ EL PRIMERO!', 'NOBODY IS ON THIS TABLE YET. BE THE FIRST!'), w - 12).forEach((s, i) => text5(g, s, x + 6, y + 22 + i * 9, COL.white));
  top.forEach((r, i) => {
    const yy = y + 20 + i * 11, c = r.me ? COL.yellow : i === 0 ? COL.white : COL.gray;
    text5(g, String(r.r), x + 14, yy, COL.orange, { align: 'right' });
    text5(g, r.n, x + 20, yy, c);
    text5(g, String(r.s), x + w - 8, yy, c, { align: 'right' });
  });
  let yy = y + 20 + 7 * 11 + 4;
  if (d.me) text5(g, t('TÚ: PUESTO ', 'YOU: PLACE ') + d.me.r + t(' DE ', ' OF ') + d.total + ' · ' + d.me.s, x + 6, yy, COL.yellow);
  else if (wrSigned()) text5(g, t('JUEGAS COMO ', 'PLAYING AS ') + WR.me.nick, x + 6, yy, COL.yellow);
  else wrap5(t('SIN NOMBRE TODAVÍA: TUS RÉCORDS SE QUEDAN EN ESTE APARATO.', 'NO NAME YET: YOUR RECORDS STAY ON THIS DEVICE.'), w - 12).forEach((s, i) => text5(g, s, x + 6, yy + i * 9, COL.gray));
  text5(g, inputMode === 'touch' ? t('TOCA PARA VER TODA LA TABLA', 'TAP TO SEE THE WHOLE TABLE') : t('ENTER: VER TODA LA TABLA', 'ENTER: SEE THE WHOLE TABLE'), x + 6, y + h - 12, COL.gray);
}

// ---- the whole table and the player's name: a small sheet over the game -------------------------------------------------
function wrTabName(m) { return { campaign: t('Campaña', 'Campaign'), time: t('Contrarreloj', 'Time attack'), free: t('Libre', 'Free play'), daily: t('Reto de hoy', "Today's challenge") }[m]; }
function wrErr(k) {
  return ({ nick: t('El nombre va de 3 a 12 letras o números, sin espacios.', 'The name is 3 to 12 letters or numbers, no spaces.'),
    rude: t('Ese nombre no se puede usar. Prueba otro.', "That name can't be used. Try another."),
    slow: t('Demasiados intentos desde aquí. Prueba en un rato.', 'Too many tries from here. Try again in a while.'),
    soon: t('La tabla nueva abre pronto. Tus récords se guardan en este aparato y entran solos.', 'The new table opens soon. Your records are kept on this device and go in by themselves.'),
    net: t('No hay conexión con la tabla ahora. Tus récords se quedan en este aparato.', 'No connection to the table right now. Your records stay on this device.') })[k];
}
function wrBusy() { // the sheet is open: menu.js and ui.js leave the screen to it
  if (WR.el && !document.body.contains(WR.el)) WR.el = null;
  return !!WR.el;
}
function wrKeys() { // menu.js, while the sheet is open: a controller moves through it (the keyboard reaches it directly)
  if (!WR.el) return;
  const pad = inputMode === 'pad';
  if (pressed('Escape') || (pad && pressed('Space'))) { if (WR.view !== 'list') wrView('list'); else wrClose(); return; }
  const f = [...WR.el.querySelectorAll('button, select, input')].filter(e => !e.disabled && e.offsetParent !== null);
  const i = f.indexOf(document.activeElement);
  if (pressed('ArrowDown') || pressed('ArrowRight')) { (f[(i + 1) % f.length] || f[0]).focus(); return; }
  if (pressed('ArrowUp') || pressed('ArrowLeft')) { (f[(i - 1 + f.length) % f.length] || f[0]).focus(); return; }
  if ((pressed('Enter') || pressed('KeyJ')) && document.activeElement && document.activeElement.tagName === 'BUTTON') document.activeElement.click();
}
function wrCap(s) { s = String(s).toLowerCase(); return s.charAt(0).toUpperCase() + s.slice(1); }
function wrEsc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]); }
function wrOpen(view) {
  if (!wrOn()) return;
  if (typeof needsNet === 'function' && needsNet()) return;   // instalar.js: offline, it says so
  if (!WR.el) {
    if (!document.getElementById('wrcss')) { const st = document.createElement('style'); st.id = 'wrcss'; st.textContent = WR_CSS; document.head.appendChild(st); }
    const el = WR.el = document.createElement('div'); el.id = 'wr'; el.tabIndex = -1;
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', t('Récords mundiales', 'World records'));
    document.body.appendChild(el);
    for (const ev of ['keydown', 'keyup']) el.addEventListener(ev, e => {
      e.stopPropagation();
      if (ev === 'keydown' && e.key === 'Escape') { if (WR.view !== 'list') wrView('list'); else wrClose(); }
    });
    for (const ev of ['pointerdown', 'pointerup', 'pointermove']) el.addEventListener(ev, e => e.stopPropagation());
    el.addEventListener('click', e => { if (e.target === el) wrClose(); });
    down.clear(); hit.clear();
  }
  WR.tab = wrTab(); WR.mon = ''; WR.msg = ''; WR.old = false; WR.week = false;
  WR.place = WR_PLACE_MODES.includes(WR.tab) && (scene === 'over' || scene === 'results') && typeof themeOf === 'function' ? themeOf(cityNum) || '' : '';   // after a round: its city's table first
  wrView(view || 'list');
}
function wrClose() { WR.old = false; if (WR.el) { WR.el.remove(); WR.el = null; } down.clear(); hit.clear(); sfx('ui_back'); }
function wrView(v) { WR.view = v; WR.msg = ''; wrRender(true); }
function wrRender(focus) {
  const el = WR.el; if (!el) return;
  const act = document.activeElement, keep = act && el.contains(act) ? act.dataset.k : null;
  let h = '<div class="card"><div class="top"><b>' + t('Récords mundiales', 'World records') + '</b><button class="x" data-k="x" aria-label="' + t('Cerrar', 'Close') + '">✕</button></div>';
  if (WR.view === 'list') {
    if (WR.old) h += '<p class="head">' + t('Tabla anterior, con el combo de antes', 'The table before the new combo') + '</p>';
    h += '<div class="tabs">' + WR_MODES.filter(m => !WR.old || m !== 'daily').map(m => '<button data-k="t-' + m + '" class="' + (m === WR.tab ? 'on' : '') + '">' + wrTabName(m) + '</button>').join('') + '</div>';
    h += '<select data-k="mon" aria-label="' + t('Monstruo', 'Monster') + '"><option value="">' + t('Todos los monstruos', 'All monsters') + '</option>' + MON_ORDER.map(k => '<option value="' + k + '"' + (k === WR.mon ? ' selected' : '') + '>' + wrEsc(wrCap(tr(MON[k].tag))) + '</option>').join('') + '</select>';
    const byPl = !WR.old && WR_PLACE_MODES.includes(WR.tab), pl = byPl ? WR.place : '', wk = byPl && WR.week;
    if (byPl) {   // the tables by city and by week (lugares.sql)
      h += '<div class="tabs two"><button data-k="w-0" class="' + (wk ? '' : 'on') + '">' + t('De siempre', 'All time') + '</button><button data-k="w-1" class="' + (wk ? 'on' : '') + '">' + t('Esta semana', 'This week') + '</button></div>';
      h += '<select data-k="place" aria-label="' + t('Ciudad', 'City') + '"><option value="">' + t('Todas las ciudades', 'All cities') + '</option>' + REAL_CITIES.filter(c => THEMES[c.key] && THEMES[c.key].label).map(c => '<option value="' + c.key + '"' + (c.key === pl ? ' selected' : '') + '>' + wrEsc(t(THEMES[c.key].label[0], THEMES[c.key].label[1])) + '</option>').join('') + '</select>';
    }
    h = h.replace('<select data-k="mon"', pl || wk ? '<select hidden data-k="mon"' : '<select data-k="mon"');   // a city's table and the week's keep each player's best, with any monster
    if (WR.tab === 'daily') h += '<p class="sub">' + reglaToday() + '</p>';   // reglas.js
    const b = wrBoard(WR.tab, WR.mon, false, pl, wk), d = b.data;
    if (wk && d && d.ends) { const e = new Date(d.ends); if (!isNaN(e)) h += '<p class="sub">' + t('Tabla nueva el ', 'New table on ') + wrEsc(e.toLocaleString(LANG === 'en' ? 'en-US' : 'es-MX', { weekday: 'long', hour: 'numeric', minute: '2-digit' })) + '</p>'; }
    if (!d) h += '<p class="note">' + (b.err ? wrErr(b.err) : t('Cargando…', 'Loading…')) + '</p>';
    else if (!d.top.length) h += '<p class="note">' + t('Nadie ha entrado a esta tabla todavía. ¡Sé el primero!', 'Nobody is on this table yet. Be the first!') + '</p>';
    else {
      h += '<ol>' + d.top.map(r => '<li class="' + (r.me ? 'me' : '') + '"><span class="r">' + wrEsc(r.r) + '</span><span class="n">' + wrEsc(r.n) + '</span><span class="m">' +
        wrEsc(MON[r.m] ? wrCap(tr(MON[r.m].tag)) : '') + (r.l ? ' · ' + t('N', 'L') + wrEsc(r.l) : '') + '</span><span class="s">' + wrEsc(r.s) + '</span></li>').join('') + '</ol>';
      if (d.me && !d.top.some(r => r.me)) h += '<p class="mine">' + t('Tu puesto: ', 'Your place: ') + d.me.r + t(' de ', ' of ') + d.total + ' · ' + d.me.s + '</p>';
      else h += '<p class="sub">' + d.total + (d.total === 1 ? t(' jugador', ' player') : t(' jugadores', ' players')) + (WR.tab === 'daily' ? t(' hoy', ' today') : wk ? t(' esta semana', ' this week') : '') + '</p>';
    }
    if (wrSigned()) h += '<div class="foot"><span>' + t('Juegas como ', 'Playing as ') + '<b>' + wrEsc(WR.me.nick) + '</b></span><button data-k="rename" class="lite">' + t('Cambiar', 'Change') + '</button></div><button data-k="forget" class="link">' + t('Borrar mis datos', 'Delete my data') + '</button>';
    else h += '<div class="foot"><button data-k="join" class="go">' + t('Guardar mi nombre', 'Save my name') + '</button></div>' +
      '<p class="sub">' + (WR.me.pend.length ? t('Tienes ', 'You have ') + WR.me.pend.length + (WR.me.pend.length === 1 ? t(' récord que espera tu nombre.', ' record waiting for your name.') : t(' récords que esperan tu nombre.', ' records waiting for your name.'))
        : t('Es opcional: si no, tus récords se quedan solo en este aparato.', "It's optional: otherwise your records stay on this device only.")) + '</p>';
    if (scene === 'title' && !WR.old) h += '<button data-k="local" class="link">' + t('Mis 5 mejores en este aparato', 'My top 5 on this device') + '</button>';
    h += '<button data-k="old" class="link">' + (WR.old ? t('Ver la tabla de ahora', 'See the table of now') : t('Ver la tabla anterior', 'See the table from before')) + '</button>';
  } else if (WR.view === 'forget') {
    h += '<p class="head">' + t('¿Borrar tus datos de la tabla mundial?', 'Delete your data from the world table?') + '</p>' +
      '<p class="small">' + t('Se borran tu nombre y todos tus puntajes. No se pueden recuperar.', "Your name and all your scores are deleted. They can't be recovered.") + '</p>' +
      (WR.msg ? '<p class="err">' + wrEsc(WR.msg) + '</p>' : '') +
      '<div class="foot"><button data-k="erase" class="go">' + t('Borrar', 'Delete') + '</button><button data-k="back" class="lite">' + t('Volver', 'Back') + '</button></div>';
  } else {
    const join = WR.view === 'join';
    h += '<form data-k="f"><p class="head">' + (join ? t('Tu nombre en la tabla mundial', 'Your name on the world table') : t('Cambiar tu nombre', 'Change your name')) + '</p>' +
      '<label>' + t('Nombre', 'Name') + '<input data-k="nick" maxlength="12" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="' + t('3 a 12 letras', '3 to 12 letters') + '"></label>' +
      '<p class="small">' + (join ? t('Solo tu nombre, sin cuenta ni correo. Este aparato lo recuerda para tus siguientes récords.', 'Just your name, no account or email. This device remembers it for your next records.')
        : t('Tus récords se quedan; solo cambia el nombre que se ve.', 'Your records stay; only the name shown changes.')) + '</p>' +
      (WR.msg ? '<p class="err">' + wrEsc(WR.msg) + '</p>' : '') +
      '<div class="foot"><button type="submit" data-k="ok" class="go">' + t('Guardar', 'Save') + '</button><button type="button" data-k="back" class="lite">' + t('Volver', 'Back') + '</button></div>' +
      (join ? '<button type="button" data-k="privacy" class="link">' + t('Privacidad', 'Privacy') + '</button>' : '') + '</form>';
  }
  const vals = {};
  el.querySelectorAll('input').forEach(i => { vals[i.dataset.k] = i.value; });
  el.innerHTML = h + '</div>';
  el.querySelectorAll('input').forEach(i => { if (vals[i.dataset.k]) i.value = vals[i.dataset.k]; });
  wrWire(el);
  const want = keep && el.querySelector('[data-k="' + keep + '"]');
  if (want) want.focus();
  else if (focus) { const f = el.querySelector('input') || el.querySelector('.tabs .on') || el.querySelector('button'); if (f) setTimeout(() => f.focus(), 30); }
}
function wrWire(el) {
  el.querySelectorAll('button').forEach(b => b.addEventListener('click', e => {
    const k = b.dataset.k;
    if (k === 'x') wrClose();
    else if (k.startsWith('t-')) { WR.tab = k.slice(2); sfx('ui_change'); wrRender(); }
    else if (k.startsWith('w-')) { WR.week = k === 'w-1'; sfx('ui_change'); wrRender(); }
    else if (k === 'join' || k === 'rename' || k === 'forget') { sfx('ui_open'); wrView(k); }
    else if (k === 'old') { WR.old = !WR.old; if (WR.tab === 'daily') WR.tab = 'time'; sfx('ui_change'); wrRender(); }
    else if (k === 'erase') wrErase(b);
    else if (k === 'privacy') privacyOpen();
    else if (k === 'back') { sfx('ui_back'); wrView('list'); }
    else if (k === 'local') { wrClose(); if (WR_MODES.includes(WR.tab) && WR.tab !== mode && !twoP()) setMode(WR.tab); openScr('records'); }
    if (b.type !== 'submit') e.preventDefault();
  }));
  const sel = el.querySelector('select[data-k="mon"]');
  if (sel) sel.addEventListener('change', () => { WR.mon = sel.value; wrRender(); });
  const pls = el.querySelector('select[data-k="place"]');
  if (pls) pls.addEventListener('change', () => { WR.place = pls.value; sfx('ui_change'); wrRender(); });
  const form = el.querySelector('form');
  if (form) form.addEventListener('submit', e => { e.preventDefault(); wrSign(); });
  const nick = el.querySelector('[data-k="nick"]');
  if (nick) nick.addEventListener('input', () => { const v = nick.value.toUpperCase().replace(/[^A-Z0-9ÑÁÉÍÓÚÜ]/g, '').slice(0, 12); if (v !== nick.value) nick.value = v; });
}
// the name, the records and this device's token leave the server; the scores kept on the device stay
async function wrErase(b) {
  if (WR.busy) return;
  WR.busy = true; b.disabled = true; b.textContent = t('Un momento…', 'One moment…');
  let j = null; try { j = await wrCall('ac_forget', { p_token: WR.me.token }); } catch (e) { /* no connection */ }
  WR.busy = false;
  if (!j || !j.ok && j.err !== 'auth') { WR.msg = wrErr('net'); wrRender(); return; }   // 'auth': the server no longer knows this device, so there is nothing left there
  WR.me = { nick: '', token: '', pend: [] }; WR.last = null; WR.boards = {}; wrSave();
  sfx('ui_ok'); showBanner(t('TUS DATOS SE BORRARON', 'YOUR DATA WAS DELETED'), 2.4, '#ffd34a');
  wrView('list');
}
async function wrSign() {
  if (WR.busy || !WR.el) return;
  const nick = WR.el.querySelector('[data-k="nick"]').value.trim().toUpperCase();
  const say = m => { WR.msg = m; wrRender(); };
  if (!/^[A-Z0-9ÑÁÉÍÓÚÜ]{3,12}$/.test(nick)) return say(wrErr('nick'));
  WR.busy = true;
  const okBtn = WR.el.querySelector('[data-k="ok"]'); if (okBtn) { okBtn.disabled = true; okBtn.textContent = t('Un momento…', 'One moment…'); }
  const rename = WR.view === 'rename' && wrSigned();
  try {
    const j = await wrCall(rename ? 'ac_rename' : 'ac_register', rename ? { p_token: WR.me.token, p_nick: nick } : { p_nick: nick });
    WR.busy = false;
    if (!j.ok && j.err === 'auth') { WR.me.token = ''; wrSave(); WR.view = 'join'; return say(wrErr('net')); }
    if (!j.ok) return say(wrErr(j.err) || wrErr('net'));
    WR.me.nick = j.nick; if (j.token) WR.me.token = j.token; wrSave(); WR.boards = {};
    if (WR.last && WR.last.s === 'need') WR.last.s = 'send';
    sfx('ui_ok'); showBanner(rename ? t('AHORA TE LLAMAS ', 'NOW YOU ARE ') + j.nick : t('¡LISTO, ' + j.nick + '! YA ESTÁS EN LA TABLA', 'DONE, ' + j.nick + '! YOU ARE ON THE TABLE'), 2.4, '#ffd34a');
    wrView('list');
    wrFlush();
  } catch (e) { WR.busy = false; say(wrErr('net')); }
}

const WR_CSS = `
#wr { position: fixed; inset: 0; z-index: 30; display: flex; align-items: center; justify-content: center; background: rgba(10,4,16,0.6);
  padding: max(10px, var(--st, env(safe-area-inset-top))) max(10px, var(--sr, env(safe-area-inset-right))) max(10px, var(--sb, env(safe-area-inset-bottom))) max(10px, var(--sl, env(safe-area-inset-left)));
  font: 700 14px/1.25 ui-monospace, "SF Mono", Menlo, Consolas, monospace; letter-spacing: 0.03em; color: #fff; outline: none; }
#wr .card { width: min(460px, 100%); max-height: 100%; overflow-y: auto; overscroll-behavior: contain; background: #1a0c28; border: 2px solid #05020a; border-radius: 12px;
  box-shadow: inset 0 2px 0 rgba(255,170,90,0.5), 0 6px 30px rgba(0,0,0,0.5); padding: 14px; display: flex; flex-direction: column; gap: 10px; }
#wr .top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
#wr .top b { color: #ffd34a; font-size: 17px; }
#wr button, #wr select, #wr input { font: inherit; color: inherit; }
#wr button { min-height: 40px; border-radius: 10px; border: 2px solid #05020a; background: rgba(26,12,40,0.9); color: #fff; padding: 0 12px; cursor: pointer;
  box-shadow: inset 0 2px 0 rgba(255,170,90,0.45), 0 2px 0 #05020a; -webkit-tap-highlight-color: transparent; }
#wr button:focus-visible, #wr select:focus-visible, #wr input:focus-visible { outline: 2px solid #ffd34a; outline-offset: 1px; }
#wr button:disabled { opacity: 0.6; }
#wr .x { min-width: 40px; padding: 0; }
#wr .tabs { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }
#wr .tabs button { padding: 0 4px; font-size: 12px; min-height: 36px; } #wr .tabs.two { grid-template-columns: repeat(2, 1fr); }
#wr .tabs button.on, #wr button.go { background: rgba(150,40,20,0.95); color: #ffd34a; box-shadow: inset 0 2px 0 #ffd34a, 0 2px 0 #05020a; }
#wr select { min-height: 38px; border-radius: 10px; border: 2px solid #05020a; background: #2a1440; color: #fff; padding: 0 8px; }
#wr ol { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 2px; }
#wr li { display: grid; grid-template-columns: 2.4em 1fr auto 5.5em; gap: 8px; align-items: baseline; padding: 6px 8px; border-radius: 8px; background: rgba(255,255,255,0.04); }
#wr li:nth-child(1) .r { color: #ffd34a; } #wr li:nth-child(2) .r, #wr li:nth-child(3) .r { color: #ffb070; }
#wr li .r { color: #ff8a1e; text-align: right; } #wr li .n { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
#wr li .m { color: #a8aec0; font-size: 11px; font-weight: 400; } #wr li .s { text-align: right; font-variant-numeric: tabular-nums; }
#wr li.me { background: rgba(150,40,20,0.6); box-shadow: inset 0 0 0 1px #ffd34a; color: #ffd34a; }
#wr .note, #wr .sub, #wr .small { color: #a8aec0; font-weight: 400; margin: 0; }
#wr .small { font-size: 12px; } #wr .mine { color: #ffd34a; margin: 0; } #wr .err { color: #ff8070; margin: 0; } #wr .head { color: #ff8a1e; margin: 0; }
#wr .foot { display: flex; gap: 8px; align-items: center; justify-content: space-between; flex-wrap: wrap; }
#wr .foot button { flex: 1; } #wr .foot span { flex: 1 1 auto; } #wr .foot span b { color: #ffd34a; }
#wr .foot button.lite { flex: 0 0 auto; }
#wr form { display: flex; flex-direction: column; gap: 10px; margin: 0; }
#wr label { display: flex; flex-direction: column; gap: 4px; color: #ffb070; font-size: 12px; }
#wr input { font-size: 22px; letter-spacing: 0.18em; text-transform: uppercase; text-align: center; padding: 8px; border-radius: 8px; border: 2px solid #05020a; background: #f6efe0; color: #33261c; }
#wr button.link { background: none; border: none; box-shadow: none; color: #ffb070; text-decoration: underline; min-height: 32px; align-self: center; }
@media (max-width: 380px) { #wr .tabs { grid-template-columns: repeat(2, 1fr); } #wr .tabs.two { grid-template-columns: repeat(2, 1fr); } #wr li { grid-template-columns: 2em 1fr 5em; } #wr li .m { display: none; } }
@media (max-height: 460px) { #wr .card { padding: 10px; gap: 6px; } #wr li { padding: 3px 8px; } #wr button { min-height: 34px; } }
body.paint #wr { background: rgba(var(--inkr, 51,38,28),0.3); font: 19px/1.25 "Patrick Hand", "Comic Sans MS", cursive; letter-spacing: 0; color: var(--ink, #33261c); }
body.paint #wr .card { background: var(--card, #f6efe0); border: 2px solid var(--ink, #33261c); border-radius: 26px 20px 28px 18px; box-shadow: 0 12px 30px rgba(var(--inkr, 51,38,28),0.3); }
body.paint #wr .top b { font: 25px/1.1 "Permanent Marker", "Patrick Hand", cursive; color: var(--gold, #8a4e0c); }
body.paint #wr .mine, body.paint #wr .foot span b { color: var(--gold, #8a4e0c); } body.paint #wr .head, body.paint #wr label { color: var(--acc, #c4531c); font-size: 17px; }
body.paint #wr button, body.paint #wr select { background: rgba(var(--papr, 246,239,224),0.9); color: var(--ink, #33261c); border: 1.5px solid rgba(var(--inkr, 51,38,28),0.55); border-radius: 16px 12px 16px 11px; box-shadow: 0 2px 0 rgba(var(--inkr, 51,38,28),0.3); font-size: 17px; }
body.paint #wr .tabs button.on, body.paint #wr button.go { background: linear-gradient(var(--b1, #ecb35e), var(--b2, #dc9536)); color: var(--bi, #3b1a04); border-color: var(--bl, #6e3a08); box-shadow: 0 2px 0 rgba(var(--inkr, 51,38,28),0.4); }
body.paint #wr li { background: rgba(var(--papr, 246,239,224),0.55); border: 1px solid rgba(var(--inkr, 51,38,28),0.15); }
body.paint #wr li.me { background: var(--sel, #ecd6ad); color: var(--ink, #33261c); box-shadow: inset 0 0 0 2px var(--gold, #8a4e0c); }
body.paint #wr li .m, body.paint #wr .note, body.paint #wr .sub, body.paint #wr .small { color: var(--ink2, #6f604f); } body.paint #wr li .r { color: var(--acc, #c4531c); }
body.paint #wr li:nth-child(1) .r { color: var(--gold, #8a4e0c); } body.paint #wr li:nth-child(2) .r, body.paint #wr li:nth-child(3) .r { color: var(--acc, #c4531c); } body.paint #wr .err { color: var(--red, #a82a22); }
body.paint #wr input { border: 2px solid var(--ink, #33261c); background: rgb(var(--papr, 255,250,240)); color: var(--ink, #33261c); font-family: inherit; }
body.paint #wr button.link { background: none; border: none; box-shadow: none; color: var(--acc, #c4531c); }
body.paint #wr .tabs button { font-size: 16px; } body.paint #wr li .m { font-size: 15px; }`;
