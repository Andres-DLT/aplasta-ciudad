'use strict';
// CELULAR COMO CONTROL: the game on a TV (or the computer plugged into it) and each player's phone as the controller.
// The TV shows a room code and a QR code; a phone scans it and opens c/ (the controller page). Up to two phones play
// (J1 and J2); a third waits its turn. The TV runs the game as it does with controllers: each phone is one more pad
// in PADS (pads.js), holding and pressing the same keys a keyboard does. The phone shows a remote in the menus (arrows,
// OK, back) and a stick with four buttons in play; the TV tells it which, and buzzes it on the heavy hits.
// The connection is sala.js: the game's server to meet, then a direct WebRTC channel to each phone.

const TV = { on: false, S: null, code: '', phones: new Map(), prev: null, mode1: '', stT: 0, askT: -9, qr: null, qrUrl: '', seenT: 0, lastN: 0 };
const TV_HOLD = 15;   // seconds a phone that dropped keeps its place, to come back to it

function teleUrl() { return siteDir() + 'c/'; }
function teleLink() { return teleUrl() + '?s=' + TV.code + serverTest(); }
function teleOpen() {
  if (TV.on) return;
  if (NET.on) netLeave(true);
  TV.on = true; TV.code = codeFrom('SALA=' + (NET_Q.get('code') || '')) || netRand(5, CODE_ABC);   // ?code= only for tests TV.phones.clear(); TV.qr = null; TV.lastN = 0;
  TV.prev = { mode, monKind, kinds: PL.kinds.slice() };
  TV.mode1 = twoP() ? 'campaign' : mode;
  TV.S = salaOpen({ role: 'tv', code: TV.code, onMsg: teleMsg, onPeer: telePeer });
  sfx('ui_ok');
}
function teleClose() {
  if (!TV.on) return;
  if (TV.S) TV.S.close();
  TV.S = null; TV.on = false; TV.phones.clear();
  const p = TV.prev; TV.prev = null;
  if (p) { setMode(p.mode); monKind = p.monKind; PL.kinds = p.kinds; reset(); }
  if (inputMode === 'tele') inputMode = 'kb';
}
// the phones, by place: J1 and J2 play, the rest wait
function telePlayers() { return [...TV.phones.values()].filter(p => p.slot >= 0 && !p.gone); }
function teleBySlot(i) { for (const p of TV.phones.values()) if (p.slot === i) return p; return null; }
function teleN() { return telePlayers().length; }
function teleMsg(id, o) {
  if (o.t === 'hola') {
    let p = TV.phones.get(id);
    if (!p) {
      p = { id, slot: -1, held: 0, taps: 0, cnt: TELE_KEYS.map(() => 0), pend: TELE_KEYS.map(() => 0), q: -1, down: new Set(), heard: salaNow(), gone: false, goneT: 0, sent: '', buzzT: 0 };
      TV.phones.set(id, p);
      teleSeat(p);
      if (p.slot >= 0) { showBanner('J' + (p.slot + 1) + ' SE UNIÓ CON SU CELULAR', 2, PCOL[p.slot]); sfx('ready'); }
      if (p.slot >= 0 && scene === 'title' && UI.scr === 'tele') { UI.key = ''; UI.want = 'play'; }   // the focus on JUGAR: OK starts
    } else if (p.gone) { p.gone = false; if (p.slot >= 0) showBanner('J' + (p.slot + 1) + ' VOLVIÓ', 1.6, PCOL[p.slot]); }
    p.heard = salaNow(); p.sent = '';
    return;
  }
  const p = TV.phones.get(id); if (!p) return;
  p.heard = salaNow();
  if (o.t === 'in') {
    if (o.q <= p.q) return;   // an older message that came in late
    p.q = o.q; p.held = o.m | 0;
    if (Array.isArray(o.c)) TELE_KEYS.forEach((c, i) => { const d = ((o.c[i] | 0) - p.cnt[i] + 256) & 255; if (d > 0 && d < 60) p.pend[i] = Math.min(8, p.pend[i] + d); p.cnt[i] = o.c[i] | 0; });   // every press counts, even several between two of the TV's steps
    else p.taps |= o.k | 0;   // an older controller page
    if (p.slot >= 0) inputMode = 'tele';
    return;
  }
  if (o.t === 'quiero') teleSeat(p);   // a waiting phone asks again for a place
}
function teleSeat(p) { // the first free place: J1, then J2; a place left by a phone that dropped long ago is free again
  if (p.slot >= 0) return;
  for (const i of [0, 1]) {
    const q = teleBySlot(i);
    if (q && q.gone && salaNow() - q.goneT > TV_HOLD && !teleInRound()) { q.slot = -1; TV.phones.delete(q.id); }
    if (!teleBySlot(i)) { p.slot = i; return; }
  }
}
function telePeer(id, st) {
  const p = TV.phones.get(id); if (!p || st !== 'gone') return;
  p.gone = true; p.goneT = salaNow(); p.held = 0; p.taps = 0; p.pend.fill(0);
  if (p.slot < 0) { TV.phones.delete(id); return; }
  showBanner('J' + (p.slot + 1) + ' SE DESCONECTÓ', 2.4, '#ff8a1e');
  if (scene === 'play' && (p.slot === 0 || PL.n > 1)) scene = 'pause';   // the round waits for them
}
function teleGone() { const p = [...TV.phones.values()].find(q => q.gone && q.slot >= 0); return p ? 'J' + (p.slot + 1) + ': VUELVE A ABRIR EL CONTROL' : ''; }
function teleInRound() { return ['play', 'pause', 'over', 'results', 'perk'].includes(scene); }

// ---- every step (pads.js pollPads): each playing phone is one more pad -------------------------------------------------
function telePads() {
  const out = [null, null];
  if (!TV.on) return out;
  const t = salaNow();
  for (const p of TV.phones.values()) {
    if (p.gone && p.slot >= 0 && !teleInRound() && t - p.goneT > TV_HOLD) { TV.phones.delete(p.id); continue; }
    if (t - p.heard > 1.5) { p.held = 0; p.pend.fill(0); }   // nothing from it for a while: let go of whatever it held
    // held now, or pressed and let go between two steps: each press the phone counted is one press here, one step down and
    // one step up, so quick taps that came in together still all count
    const now = new Set(), hit = new Set(), was = p.down;
    TELE_KEYS.forEach((c, i) => {
      const b = 1 << i, held = (p.held | p.taps) & b, wasDown = was.has(c);
      if (held && !(wasDown && p.pend[i] > 0)) { now.add(c); if (!wasDown) { hit.add(c); if (p.pend[i] > 0) p.pend[i]--; } }
      else if (p.pend[i] > 0 && !wasDown) { now.add(c); hit.add(c); p.pend[i]--; }
    });
    p.taps = 0; p.down = now;
    if (p.slot === 0 || p.slot === 1) out[p.slot] = { down: now, hit, tele: p.slot };
  }
  // a seat that freed up while someone waited
  if (!teleInRound()) for (const p of TV.phones.values()) if (p.slot < 0 && !p.gone) teleSeat(p);
  teleModes();
  teleState();
  return out;
}
// the TV's lobby offers the modes that fit how many phones are in: one, the one-player modes; two, together, the campaign or VS
function teleModes() {
  const n = teleN();
  if (n === TV.lastN || scene !== 'title') return;
  TV.lastN = n;
  if (n >= 2 && !twoP()) { TV.mode1 = mode; setMode('coop'); }
  else if (n < 2 && twoP()) setMode(TV.mode1 || 'campaign');
}
function teleModeList() { return teleN() >= 2 ? ['coop', 'camp2', 'vs'] : ['campaign', 'time', 'free', 'daily']; }
function teleLvlStep() { const c = CAMPS.two; if (c.lvl) campZero(c); else CAMPS.two = loadCamp(CAMP2_KEY); reset(); sfx('ui_change'); }   // the campaign for two: the level they were at, or from the start
function teleModeStep(d) { const L = teleModeList(), i = L.indexOf(mode); setMode(L[(i + d + L.length) % L.length]); sfx('ui_change'); }

// ---- what each phone shows: the remote, the controller, or a word on why it waits ----------------------------------------
function teleUi(p) {
  if (p.slot < 0) return 'full';
  if (scene === 'play' && !(state && state.ending)) return p.slot === 0 || PL.n > 1 ? 'play' : 'watch';
  return 'menu';
}
function teleState() {
  const t = salaNow(), force = t - TV.stT > 1;
  if (force) TV.stT = t;
  for (const p of TV.phones.values()) {
    if (p.gone) continue;
    const pl = PL.n > 1 && PL.list[p.slot] ? PL.list[p.slot] : null, kind = pl ? pl.kind : p.slot === 0 ? monKind : PL.kinds[1];
    const m = pl ? pl.M : p.slot === 0 ? M : null;
    const o = { t: 'st', slot: p.slot, ui: teleUi(p), mon: MON[kind] ? both(MON[kind].tag) : '', sp: MON[kind] ? both(MON[kind].spName) : '', ray: !!(m && m.ray >= 100), code: TV.code };
    const s = JSON.stringify(o);
    if (s !== p.sent || force) { p.sent = s; TV.S.send(p.id, o); }
  }
}
// pads.js rumble: the hit's buzz goes to the phone of the monster it hit (in two players, the one in place: players.js _cur)
function teleBuzz(power, ms) {
  if (!TV.on || calm) return;
  const who = typeof _cur !== 'undefined' && _cur ? _cur.idx : PL.n > 1 ? -1 : 0, t = salaNow();
  for (const p of TV.phones.values()) {
    if (p.gone || p.slot < 0 || (who >= 0 && p.slot !== who) || t - p.buzzT < 0.08) continue;
    p.buzzT = t; TV.S.send(p.id, { t: 'buzz', ms: Math.round(ms * Math.min(1, 0.4 + power * 0.6)) });
  }
}

// ---- the TV's lobby (menu.js titleItems, UI.scr === 'tele') ------------------------------------------------------------------
function teleItems(L, row, y) {
  const n = teleN();
  if (n) { L.push({ id: 'play', t: 'big', label: 'JUGAR', x: LX, y, w: LW, h: 26, act: startPlay }); y += 31; }
  else { L.push({ t: 'text', label: 'ESPERANDO CELULARES…', x: LX, y: y + 4, w: LW, h: 10 }); y += 18; }
  y = row(L, y, 'mode', 'MODO', MODE_NAME[mode], () => teleModeStep(1), teleModeStep);
  if (mode === 'camp2') { const far = loadCamp(CAMP2_KEY).lvl; y = row(L, y, 'lvl', 'NIVEL', (camp.lvl + 1) + ' DE ' + CAMP_LEVELS.length, far ? teleLvlStep : null, far ? teleLvlStep : null); }
  if (twoP()) for (const i of [0, 1]) y = row(L, y, 'p' + i, 'J' + (i + 1), MON[PL.kinds[i]].tag, () => cyclePlayer(i, 1), d => cyclePlayer(i, d), { pcol: PCOL[i] });
  else y = row(L, y, 'mon', 'MONSTRUO', MK().tag, () => cycleMonster(1), d => cycleMonster(d));
  const asking = uiT - TV.askT < 3;   // two presses: a phone's OK by mistake doesn't close the room on everyone
  if (!n && document.body.classList.contains('touch')) y = row(L, y, 'ctl', 'UNIRME CON CÓDIGO', '', () => { location.href = APP ? 'c/index.html' : 'c/'; }, null, { more: true });   // this phone is the controller: another screen shows the code
  y = row(L, y + 4, 'leave', !n ? 'VOLVER' : asking ? '¿SEGURO? OTRA VEZ' : 'SALIR DE MODO TELE', '', () => {
    if (!n || uiT - TV.askT < 3) { TV.askT = -9; teleClose(); goBack(); } else { TV.askT = uiT; sfx('ui_ok'); }
  }, null, { warn: !!n && asking });
  const wait = [...TV.phones.values()].filter(p => p.slot < 0 && !p.gone).length;
  if (wait) L.push({ t: 'text', label: wait + (wait > 1 ? ' CELULARES ESPERAN' : ' CELULAR ESPERA') + ' TURNO', x: LX, y: y + 4, w: LW, h: 10 });
  return L;
}
function teleQr() {
  const url = teleLink();
  if (TV.qr && TV.qrUrl === url) return TV.qr;
  TV.qrUrl = url;
  try { const q = qrcode(0, 'L'); q.addData(url); q.make(); TV.qr = q; } catch (e) { TV.qr = null; }
  return TV.qr;
}
function drawTeleRight(g, x, y, w, h) {
  textFx(g, 'CELULAR COMO CONTROL', x + 6, y + 4, FX.gold, {});
  // the QR code, black on white with its quiet margin, always the same size whatever the link's length
  const q = teleQr(), qy = y + 22, qs = 66;
  if (q) {
    const n = q.getModuleCount(), u = (qs - 8) / n;
    g.fillStyle = '#ffffff'; g.fillRect(x + 6, qy, qs, qs);
    g.fillStyle = '#111111';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) g.fillRect(x + 10 + c * u, qy + 4 + r * u, u + 0.05, u + 0.05);
  }
  const tx = x + 14 + qs, tw = w - qs - 18;
  let yy = qy + 2;
  for (const s of wrap5('ESCANEA CON TU CELULAR', tw)) { text5(g, s, tx, yy, COL.white); yy += 9; }
  text5(g, 'O USA EL CÓDIGO', tx, qy + 34, COL.white);
  textFx(g, TV.code, tx, qy + 45, FX.gold, { scale: 2 });
  const u = teleUrl().replace(/^https?:\/\//, '').toUpperCase(), cut = u.indexOf('/'), two = cut > 0 && u.length > 24;
  text5(g, 'EN:', x + 6, qy + qs + 4, COL.gray);
  text5(g, two ? u.slice(0, cut) : u, x + 26, qy + qs + 4, COL.gray);
  if (two) text5(g, u.slice(cut), x + 26, qy + qs + 13, COL.gray);
  // who is in: J1 and J2, with their monster
  const cy = y + h - 52, cw = Math.floor((w - 12) / 2), ph = 32;
  g.fillStyle = 'rgba(255,170,90,0.25)'; g.fillRect(x + 6, cy - 4, w - 12, 1);
  for (let i = 0; i < 2; i++) {
    const cx = x + 4 + i * (cw + 4), p = teleBySlot(i), k = twoP() ? PL.kinds[i] : i === 0 ? monKind : null;
    g.strokeStyle = PCOL[i]; g.lineWidth = 1; g.strokeRect(cx - 0.5, cy - 0.5, cw + 1, ph + 1);
    if (p && !p.gone && k) { g.clearRect(cx, cy, cw, ph); withMon(k, () => drawMonsterPreview(cx, cy, cw, ph)); }
    else text5(g, p && p.gone ? '…' : '?', cx + cw / 2, cy + ph / 2 - 3, COL.gray, { align: 'center' });
    text5(g, 'J' + (i + 1) + (p ? (p.gone ? ' · SE DESCONECTÓ' : ' · CONECTADO') : ' · ESPERANDO'), cx + 2, cy + ph + 4, PCOL[i]);
    if (p && !p.gone && k) text5(g, MON[k].tag, cx + 2, cy + ph + 13, COL.white);
  }
}
// the hints in play (game.js) for a phone in hand
function teleHints() { return ['MUEVE LA PALANCA DE TU CELULAR PARA CAMINAR', 'GOLPE, PISOTÓN Y ' + MK().spName + ' EN LOS BOTONES · RAYO CUANDO BRILLE']; }

// ---- opening the game as the TV: ?tele=1 ----------------------------------------------------------------------------------------
function teleBoot() {
  if (NET_Q.get('tele') !== '1') return;
  scene = 'title';
  teleOpen();
  UI.from = [['main', null, 'friends'], ['friends', null, 'tele']];
  UI.scr = 'tele'; UI.key = '';
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && TV.on && TV.S) TV.S.kick(); });
addEventListener('pagehide', () => { if (TV.on && TV.S) TV.S.close(); });
