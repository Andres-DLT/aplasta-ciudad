'use strict';
// The menus. Every screen outside play is a short list of items: the title (play, mode, monster, sky, city,
// settings), the lists of modes and monsters, the settings, the pause and the end of a round. Each item knows
// where it sits on the 384x216 picture, so the same list is drawn in the game's pixel font and answers every way
// of playing: the arrows or W A S D (up and down pick, left and right change), Enter, Escape to go back; a
// controller's d-pad, A and B; the mouse (point and click, the < > arrows change a value); a finger (tap).

const UI = {
  scr: 'main',      // the title's screen: main | pick | set | controls | records
  sel: 0,           // the item in focus
  items: [],        // what the current screen shows, laid out (rebuilt every step)
  pick: null,       // an open list: { what: 'mode' | 'mon' | 'p0' | 'p1' }
  from: [],         // where to go back to: [screen, item id]
  scene: null, key: '', lockT: 0, askT: -9, pdown: null, mouse: false,
};
const MENU_SCENES = ['title', 'pause', 'over', 'results', 'perk'];
const LX = 10, LW = 168, RX = 188, RWD = 186, PY = 42; // the left list and the right panel on the title and pause

// ---- what each item does --------------------------------------------------------------------------------------
function startPlay() {
  if (perkDue()) { openPerks(); scene = 'perk'; sfx('ui_open'); return; }   // campaign.js: a level won, its power still to pick
  reset(); scene = 'play'; sfx('roar', 0.5);
}
function toTitle() {
  if (RETO.on && RETO.beat) retoOff();   // reto.js: a challenge already won is over
  reset(); scene = 'title'; UI.scr = 'main'; UI.pick = null; UI.from = []; UI.key = '';
  if (TV.on) { UI.from = [['main', null, 'friends'], ['friends', null, 'tele']]; UI.scr = 'tele'; }   // the TV goes back to its own lobby
}
function otherCity() { reset(true); sfx('ui_change'); }   // a random one, never the city on screen (index.html newCityNum)
function setPlayerKind(i, kind) {
  PL.kinds[i] = kind; savePKinds(); monPickT = uiT;
  if (i === 0) monKind = kind;
  reset(); sfx('roar', 0.3);
}
function cyclePlayer(i, d) { setPlayerKind(i, MON_ORDER[(MON_ORDER.indexOf(PL.kinds[i]) + d + MON_ORDER.length) % MON_ORDER.length]); }
function setMonster(kind) {
  if (kind === monKind || !monOpen(kind)) return;
  monKind = kind; try { localStorage.setItem(MON_KEY, kind); } catch (e) { /* no storage */ }
  monPickT = uiT; reset(); sfx('roar', 0.35);
}
function campProgress() { return CAMPS.one.lvl > 0 || CAMPS.one.perks.length > 0 || CAMPS.one.offer.length > 0; }
function openScr(scr, pick) { UI.from.push([UI.scr, UI.pick, cur() && cur().id]); UI.scr = scr; UI.pick = pick || null; UI.key = ''; sfx('ui_open'); }
function goBack() {
  if (UI.scr === 'lobby' && NET.on) netLeave();   // out of the lobby is out of the room (net.js)
  if (UI.scr === 'tele' && TV.on) {   // out of the TV's lobby is the end of the TV mode (tele.js); a phone's back button can't do it
    if (inputMode === 'tele') return false;
    teleClose();
  }
  const f = UI.from.pop();
  if (!f) return false;
  UI.scr = f[0]; UI.pick = f[1]; UI.key = ''; UI.want = f[2]; sfx('ui_back');
  return true;
}
function cur() { return UI.items[UI.sel]; }
// the sound, in AJUSTES and the pause: all of it on or off (M), the music and the effects each with its own level
// (the arrows change it by 10 %; a click or Enter turns it off, or back on at the level it had)
function soundRows(L, y) {
  y = row(L, y, 'sound', 'SONIDO', muted ? 'NO' : 'SÍ', () => setMuted(!muted), () => setMuted(!muted));
  y = row(L, y, 'music', 'MÚSICA', soundPct(SND.music), toggleMusic, stepMusic);
  return row(L, y, 'sfx', 'EFECTOS', SND.sfx <= 0 ? 'APAGADOS' : soundPct(SND.sfx), toggleSfx, stepSfx);
}

// ---- the lists ----------------------------------------------------------------------------------------------
const MODE_GROUPS = [['UN JUGADOR', ['campaign', 'time', 'free', 'daily']]];   // the two-player modes live in CON AMIGOS
function row(list, y, id, label, val, act, chg, more) {
  list.push(Object.assign({ id, t: 'row', label, val, x: LX, y, w: LW, h: 16, act, chg }, more || {}));
  return y + 17;
}
function titleItems() {
  const L = [];
  if (UI.scr === 'pick') {
    const w = UI.pick.what;
    let y = PY + 4;
    if (w === 'mode') {
      for (const [head, ms] of MODE_GROUPS) {
        L.push({ t: 'text', label: head, x: LX, y, w: LW, h: 10 }); y += 11;
        for (const m of ms) y = row(L, y, 'o:' + m, MODE_NAME[m], m === mode ? 'ACTUAL' : '', () => { setMode(m); goBack(); UI.want = 'play'; }, null, { opt: m, cur: m === mode });
        y += 3;
      }
    } else {
      const i = w === 'mon' ? -1 : Number(w[1]), now = i < 0 ? monKind : PL.kinds[i];
      L.push({ t: 'text', label: i < 0 ? 'ELIGE TU MONSTRUO' : 'MONSTRUO DEL JUGADOR ' + (i + 1), x: LX, y, w: LW, h: 10 }); y += 12;
      for (const k of MON_ORDER) y = row(L, y, 'o:' + k, MON[k].tag, k === now ? 'ACTUAL' : monOpen(k) ? '' : 'POR GANAR', () => { if (i < 0) setMonster(k); else setPlayerKind(i, k); goBack(); }, null, { opt: k, cur: k === now });
    }
    row(L, y + 2, 'back', 'VOLVER', '', goBack);
    return L;
  }
  if (UI.scr === 'set') {
    let y = PY + 4;
    L.push({ t: 'text', label: 'AJUSTES', x: LX, y, w: LW, h: 10 }); y += 12;
    y = soundRows(L, y);
    y = row(L, y, 'calm', 'CÁMARA', calm ? 'TRANQUILA' : 'CON TEMBLOR', () => { calm = !calm; }, () => { calm = !calm; });
    y = row(L, y, 'slow', 'CÁMARA LENTA', SLOW.on ? 'SÍ' : 'NO', () => setSlowOn(!SLOW.on), () => setSlowOn(!SLOW.on));
    y = row(L, y, 'clima', 'CLIMA', CLIMA_SET.on ? 'SÍ' : 'NO', climaToggle, climaToggle);   // clima.js
    y = row(L, y, 'gfx', 'GRÁFICOS', GFX.hi ? 'ALTOS' : 'LIGEROS', gfxToggle, gfxToggle);   // style.js
    y = row(L, y, 'controls', 'CONTROLES', '', () => openScr('controls'), null, { more: true });
    y = row(L, y, 'records', 'RÉCORDS', '', () => openScr('records'), null, { more: true });
    y = row(L, y, 'mods', 'MODS', MODS.on ? 'PARODIA: SÍ' : 'PARODIA: NO', () => setMods(!MODS.on), () => setMods(!MODS.on));   // mods.js
    y = fullRow(L, y, row, false);   // pads.js
    y = row(L, y, 'privacy', 'PRIVACIDAD', '', privacyOpen, null, { more: true });   // nativa.js
    if (canInstall()) y = row(L, y, 'install', 'INSTALAR EL JUEGO', '', installGame);
    if (campProgress()) {
      const asking = uiT - UI.askT < 3;
      y = row(L, y, 'zero', asking ? '¿SEGURO? OTRA VEZ' : 'CAMPAÑA DE CERO', '', () => {
        if (uiT - UI.askT < 3) { restartCampaign(); UI.askT = -9; if (mode === 'campaign') reset(); showBanner('CAMPAÑA DESDE EL NIVEL 1', 1.6, '#ffd34a'); }
        else { UI.askT = uiT; sfx('ui_ok'); }
      }, null, { warn: asking });
    }
    row(L, y + 4, 'back', 'VOLVER', '', goBack);
    return L;
  }
  if (UI.scr === 'friends') return friendsItems(L, PY + 4);
  if (UI.scr === 'tele') return teleItems(L, row, PY + 4);          // the TV with phones as controllers (tele.js)
  if (UI.scr === 'net') return netIntroItems(L, row, PY + 4);     // online (net.js): before a room, and the room itself
  if (UI.scr === 'lobby') return netItems(L, row, PY + 4);
  if (UI.scr === 'controls' || UI.scr === 'records' || UI.scr === 'home') {
    L.push({ id: 'back', t: 'btn', label: 'VOLVER', x: (RW - 80) / 2, y: 190, w: 80, h: 20, act: goBack });
    return L;
  }
  // the main screen: play first, then what the round will be
  L.push({ id: 'play', t: 'big', label: 'JUGAR', x: LX, y: PY + 2, w: LW, h: 26, act: startPlay });
  let y = PY + 33;
  y = row(L, y, 'mode', 'MODO', MODE_NAME[mode], () => openScr('pick', { what: 'mode' }), d => cycleMode(d));
  if (twoP()) for (const i of [0, 1]) y = row(L, y, 'p' + i, 'JUGADOR ' + (i + 1), MON[PL.kinds[i]].tag, () => openScr('pick', { what: 'p' + i }), d => cyclePlayer(i, d), { pcol: PCOL[i] });
  else y = row(L, y, 'mon', 'MONSTRUO', MK().tag, () => openScr('pick', { what: 'mon' }), d => cycleMonster(d));
  if (!inCamp()) y = row(L, y, 'sky', 'CIELO', nightStart ? 'NOCHE' : 'EL SUYO', toggleNight, toggleNight);
  if (!inCamp() && mode !== 'daily') y = row(L, y, 'city', 'CIUDAD', cityShort(cityNum), () => cycleCity(1), cycleCity);   // cities.js
  y = row(L, y, 'friends', 'CON AMIGOS', '', () => openScr('friends'), null, { more: true });
  if (typeof wrOn === 'function' && wrOn()) y = row(L, y, 'world', 'RÉCORDS MUNDIALES', '', () => wrOpen('list'), null, { more: true });   // records.js
  row(L, y, 'set', 'AJUSTES', '', () => openScr('set'), null, { more: true });   // CONTROLES is in AJUSTES: in play the keys show by themselves
  return L;
}
// CON AMIGOS: the two ways to play with someone else. Together or VS is picked inside each one. A split screen with a
// keyboard or two controllers is not a third way: the phones as controllers do the same with nothing to buy, and AirPlay
// or a cable only decide which screen shows the picture.
const FRIENDS = {
  net: ['SALA EN LÍNEA', 'CADA QUIEN EN SU CELULAR.'],
  tele: ['CELULAR COMO CONTROL', 'EL JUEGO EN LA TELE Y TU CELULAR ES EL CONTROL. FUNCIONA CON AIRPLAY.'],
};
function friendsItems(L, y) {
  L.push({ t: 'text', label: '2 JUGADORES', x: LX, y, w: LW, h: 10 }); y += 12;
  y = row(L, y, 'net', 'SALA EN LÍNEA', '', () => { if (typeof needsNet === 'function' && needsNet()) return; openScr('net'); }, null, { more: true });   // instalar.js: offline, it says so
  y = row(L, y, 'tele', 'CELULAR COMO CONTROL', '', () => { if (typeof needsNet === 'function' && needsNet()) return; teleOpen(); openScr('tele'); }, null, { more: true });
  row(L, y + 2, 'back', 'VOLVER', '', goBack);
  return L;
}
function drawFriendsRight(g, x, y, w, h) {
  const it = cur(), f = FRIENDS[it && it.id] || ['CON AMIGOS', ''];
  textFx(g, f[0], x + 6, y + 4, FX.gold, { scale: textW(f[0], 2) > w - 40 ? 1 : 2 });
  let yy = y + 24;
  for (const s of wrap5(f[1], w - 12)) { text5(g, s, x + 6, yy, COL.white); yy += 9; }
}
function pauseItems() {
  const L = [];
  if (NET.lock) return netPauseItems(L, row, PY + 33);
  L.push({ id: 'go', t: 'big', label: 'SEGUIR', x: LX, y: PY + 2, w: LW, h: 26, act: () => { scene = 'play'; } });
  let y = PY + 33;
  y = row(L, y, 'again', inCamp() ? 'REINTENTAR NIVEL' : 'REINICIAR CIUDAD', '', () => { reset(); scene = 'play'; });
  if (fotoOk()) y = row(L, y, 'foto', 'MODO FOTO', '', fotoOpen);   // foto.js
  if (typeof tutOn === 'function' && tutOn()) y = row(L, y, 'skiptut', 'SALTAR EL TUTORIAL', '', () => { scene = 'play'; tutSkip(); });   // tutorial.js
  y = soundRows(L, y);
  y = row(L, y, 'calm', 'CÁMARA', calm ? 'TRANQUILA' : 'CON TEMBLOR', () => { calm = !calm; }, () => { calm = !calm; });
  if (inputMode === 'touch') y = fullRow(L, y, row, true);   // pads.js
  y = row(L, y, 'menu', 'MENÚ PRINCIPAL', '', toTitle);
  const gone = TV.on ? teleGone() : '';   // tele.js: a phone that dropped, and how to come back
  if (gone) L.push({ t: 'text', label: gone, x: LX, y: y + 4, w: LW, h: 10 });
  return L;
}
function btnRow(labels, y) { // buttons side by side, centred
  const gap = 8, ws = labels.map(b => textW(b[1]) + 22), tot = ws.reduce((a, b) => a + b, 0) + gap * (labels.length - 1);
  let x = Math.floor((RW - tot) / 2);
  return labels.map((b, i) => { const it = { id: b[0], t: 'btn', label: b[1], x, y, w: ws[i], h: 20, act: b[2] }; x += ws[i] + gap; return it; });
}
function endItems() { // share.js: COMPARTIR joins the row when it fits, else sits under it
  if (NET.on && PL.n > 1) return netEndItems();
  const L = endRow(), sh = typeof shareItem === 'function' ? shareItem() : null;
  if (!sh || !L.length) return L;
  const all = btnRow(L.map(it => [it.id, it.label, it.act]).concat([sh]), L[0].y), z = all[all.length - 1];
  if (all[0].x >= 4 && z.x + z.w <= RW - 4) return all;
  const b = btnRow([sh], L[0].y + 22); b[0].h = 16;   // under the row, at the foot of the picture
  return L.concat(b);
}
function endRow() {
  const wb = typeof wrEndButton === 'function' ? wrEndButton() : null, W = a => wb ? a.concat([wb]) : a;   // records.js: the world table
  const again = () => { reset(); scene = 'play'; }, fresh = () => { reset(true); scene = 'play'; };
  if (inCamp()) {
    if (scene === 'over' || retoLive()) return btnRow(W([['again', retoLive() ? 'OTRA VEZ' : 'REINTENTAR NIVEL ' + (camp.lvl + 1), again], ['menu', 'MENÚ PRINCIPAL', toTitle]]), 176);
    if (HX.campDone) return btnRow(W([['new', 'CAMPAÑA NUEVA', () => { HX.campDone = false; reset(); scene = 'play'; }], ['menu', 'MENÚ PRINCIPAL', () => { HX.campDone = false; toTitle(); }]]), 176);
    return btnRow(W([['perk', 'ELEGIR UN PODER', () => { openPerks(); scene = 'perk'; sfx('ui_open'); }]]), 176);
  }
  if (retoLive()) return btnRow([['again', 'OTRA VEZ', again], ['menu', 'MENÚ PRINCIPAL', toTitle]], 176);   // reto.js
  if (mode === 'daily') return btnRow(W([['again', 'OTRA VEZ EL RETO', again], ['menu', 'MENÚ PRINCIPAL', toTitle]]), 176);
  return btnRow(W([['fresh', 'CIUDAD NUEVA', fresh], ['again', 'REPETIR CIUDAD', again], ['menu', 'MENÚ', toTitle]]), 176);
}
function perkItems() {
  if (NET.on) return netPerkItems();   // net.js: two in a room take turns
  const offer = HX.offer || [], cw = 112, gap = 8, x0 = Math.floor((RW - (cw * 3 + gap * 2)) / 2);
  const L = offer.map((p, i) => ({ id: 'k' + i, t: 'card', x: x0 + i * (cw + gap), y: 55, w: cw, h: 102, tapTwice: true, act: () => { HX.psel = i; choosePerk(); reset(); scene = 'play'; sfx('roar', 0.6); } }));
  return L.concat(btnRow([['take', 'ELEGIR ESTE PODER', () => { const it = L[HX.psel]; if (it) it.act(); }]], 180));
}
function buildItems() {
  if (scene === 'title') return titleItems();
  if (scene === 'pause') return pauseItems();
  if (scene === 'perk') return perkItems();
  return endItems();
}

// ---- the pointer: the mouse and fingers, in the picture's own pixels ------------------------------------------------
function ptrAt(e) {
  const r = stage.getBoundingClientRect();
  return [(e.clientX - r.left) / r.width * VIEWW - SAFE_L, (e.clientY - r.top) / r.height * RH];   // the HUD's units (its box may sit inside a wider picture)
}
function itemAt(x, y) {
  for (let i = 0; i < UI.items.length; i++) { const it = UI.items[i]; if (it.t !== 'text' && x >= it.x - 2 && x < it.x + it.w + 2 && y >= it.y - 1 && y < it.y + it.h + 1) return i; }
  return -1;
}
function zoneOf(it, x) { // a row with a value: its < and > arrows change it; the rest of the row opens or does it
  if (!it.chg) return 0;
  if (x < it.x + 78 && x >= it.x + 60) return -1;
  if (x >= it.x + it.w - 20) return 1;
  return 0;
}
function onMenuPtr(type, e) {
  if (typeof duiActive === 'function' && duiActive()) return;   // ui.js answers its own buttons
  if (!MENU_SCENES.includes(scene)) { if (UI.mouse) { UI.mouse = false; stage.style.cursor = ''; } return; }
  if (e.target && e.target.closest && e.target.closest('#touch button, #stick, #tlist')) return;
  const [x, y] = ptrAt(e), i = itemAt(x, y);
  if (type === 'move') {
    if (e.pointerType !== 'mouse') return;
    UI.mouse = true;
    stage.style.cursor = i >= 0 ? 'pointer' : '';
    if (i >= 0 && i !== UI.sel) { UI.sel = i; if (scene === 'perk' && UI.items[i].t === 'card') HX.psel = i; }
    return;
  }
  if (type === 'down') { UI.pdown = i >= 0 ? { i, z: zoneOf(UI.items[i], x), touch: e.pointerType !== 'mouse' } : null; return; }
  const d = UI.pdown; UI.pdown = null;
  if (!d || d.i !== i || uiT < UI.lockT) return;
  const it = UI.items[i];
  if (it.tapTwice && d.touch && UI.sel !== i) { UI.sel = i; HX.psel = i; sfx('ui_move'); return; } // a finger picks first, then chooses
  UI.sel = i;
  if (scene === 'perk' && it.t === 'card') HX.psel = i;
  if (d.z && it.chg) { it.chg(d.z); sfx('ui_change'); } else if (it.act) { sfx('ui_ok'); it.act(); }
}
addEventListener('pointermove', e => onMenuPtr('move', e));
addEventListener('pointerdown', e => onMenuPtr('down', e));
addEventListener('pointerup', e => onMenuPtr('up', e));

// ---- one step of a menu: the keys, then the focus kept on something that can take it ---------------------------------
function selectable(i) { const it = UI.items[i]; return it && it.t !== 'text'; }
function moveSel(d, quiet, stay) { // stay: a held key stops at the end of the list instead of going round
  const n = UI.items.length;
  for (let k = 1; k <= n; k++) {
    const j = UI.sel + d * k;
    if (stay && (j < 0 || j >= n)) return;
    const i = (j + n * 4) % n; if (selectable(i)) { UI.sel = i; if (!quiet) sfx('ui_move'); return; }
  }
}
// up and down, held: one step at once, then on their own after a moment, so a long list doesn't take a press per row
// (1: pressed now, 2: held and repeating; the keyboard's own repeat is ignored, a controller has none)
const NAV_UP = ['ArrowUp', 'KeyW'], NAV_DN = ['ArrowDown', 'KeyS'], NAV = { code: '', t: 0 };
function navRep(codes) {
  for (const c of codes) if (pressed(c)) { NAV.code = c; NAV.t = uiT + 0.38; return 1; }
  if (codes.includes(NAV.code) && down.has(NAV.code) && uiT >= NAV.t) { NAV.t = uiT + 0.085; return 2; }
  return 0;
}
function menuStep() {
  UI.items = buildItems();
  if (typeof wrBusy === 'function' && wrBusy()) { wrKeys(); return; }   // records.js: its sheet is open over the menu
  if (typeof shareBusy === 'function' && shareBusy()) { shareKeys(); return; }   // share.js: its sheet is open over the end screen
  const key = scene + '|' + UI.scr + '|' + (UI.pick ? UI.pick.what : '');
  if (UI.scene !== scene) { // a new scene: a moment before a key counts (a held punch or stomp must not choose), then the first item
    UI.scene = scene; UI.pdown = null;
    UI.lockT = scene === 'over' || scene === 'results' ? uiT + 0.8 : scene === 'perk' ? uiT + 0.4 : 0;
  }
  if (key !== UI.key) { // a new screen: start on the item that opened it, on the current option of a list, or on the first
    UI.key = key;
    let i = UI.want ? UI.items.findIndex(it => it.id === UI.want) : -1;
    if (i < 0) i = UI.items.findIndex(it => it.cur);
    if (i < 0 && scene === 'perk') i = HX.psel || 0;
    UI.sel = Math.max(0, i); UI.want = null;
  }
  if (UI.sel >= UI.items.length) UI.sel = UI.items.length - 1;
  if (!selectable(UI.sel)) moveSel(1, true);
  const it = cur();
  if (scene === 'perk' && it && it.t === 'card') HX.psel = UI.sel;
  if (typeof duiActive === 'function' && duiActive()) { duiKeys(); return; }   // ui.js: this screen is drawn in HTML
  if (uiT < UI.lockT) return;
  const pad = inputMode === 'pad';
  const up = navRep(NAV_UP), dn = navRep(NAV_DN);
  const lt = pressed('ArrowLeft') || pressed('KeyA'), rt = pressed('ArrowRight') || pressed('KeyD');
  const ok = pressed('Enter') || pressed('KeyJ') || pressed('NumpadEnter') || (!pad && pressed('Space'));
  const back = pressed('Escape') || pressed('Backspace') || (pad && pressed('Space'));
  if (up) { moveSel(-1, false, up === 2); return; }
  if (dn) { moveSel(1, false, dn === 2); return; }
  if (lt || rt) {
    if (it && it.chg) { it.chg(rt ? 1 : -1); sfx('ui_change'); }
    else if (it && it.t === 'card') { const n = UI.items.filter(x => x.t === 'card').length; UI.sel = (UI.sel + (rt ? 1 : n - 1)) % n; HX.psel = UI.sel; sfx('ui_move'); }
    else if (it && it.t === 'btn') moveSel(rt ? 1 : -1);
    return;
  }
  if (ok && it && it.act) { sfx('ui_ok'); it.act(); return; }
  if (back) { if (scene === 'title') goBack(); else if (scene === 'pause') { if (NET.lock) netResume(); else scene = 'play'; } }
}

// ---- drawing ---------------------------------------------------------------------------------------------------
function menuDraw(g) {
  UI.items.forEach((it, i) => {
    let on = i === UI.sel; const blink = Math.floor(uiT * 3) % 2 === 0, locked = uiT < UI.lockT;
    if (it.t === 'text') { text5(g, it.label, it.x + 6, it.y + 1, COL.orange); return; }
    if (it.t === 'big') {
      panel5(g, it.x, it.y, it.w, it.h, { fill: on ? 'rgba(150,40,20,0.95)' : 'rgba(90,20,14,0.85)', edge: on ? '#ffd34a' : 'rgba(255,170,90,0.6)' });
      if (on) { g.fillStyle = '#ffd34a'; g.fillRect(it.x, it.y, it.w, 1); g.fillRect(it.x, it.y + it.h - 1, it.w, 1); g.fillRect(it.x, it.y, 1, it.h); g.fillRect(it.x + it.w - 1, it.y, 1, it.h); }
      textFx(g, it.label, it.x + it.w / 2, it.y + 7, on ? FX.gold : FX.white, { scale: 2, align: 'center' });
      if (on && blink) { text5(g, '>', it.x + 8, it.y + 10, COL.yellow); text5(g, '<', it.x + it.w - 13, it.y + 10, COL.yellow); }
      return;
    }
    if (it.t === 'row') {
      if (on) panel5(g, it.x, it.y, it.w, it.h, { fill: it.warn ? 'rgba(170,30,20,0.95)' : 'rgba(150,40,20,0.9)', edge: '#ffd34a' });
      if (on && blink) text5(g, '>', it.x + 3, it.y + 4, COL.yellow, { shadow: false });
      const lc = it.warn ? COL.white : on ? COL.yellow : it.pcol || COL.white;
      text5(g, it.label, it.x + 10, it.y + 4, lc);
      if (it.chg) {
        const vx = it.x + 70, vr = it.x + it.w - 6, ac = on ? COL.yellow : COL.orange;
        text5(g, '<', vx, it.y + 4, ac); text5(g, '>', vr - 5, it.y + 4, ac);
        text5(g, it.val, (vx + 5 + vr - 5) / 2, it.y + 4, on ? COL.white : COL.yellow, { align: 'center' });
      } else if (it.val) text5(g, it.val, it.x + it.w - 6, it.y + 4, on ? COL.white : COL.gray, { align: 'right' });
      else if (it.more) text5(g, '>', it.x + it.w - 11, it.y + 4, on ? COL.yellow : COL.orange);
      return;
    }
    if (it.t === 'btn') {
      if (it.id === 'take') on = true;   // the power's button always reads as the way to choose
      panel5(g, it.x, it.y, it.w, it.h, { fill: on ? 'rgba(150,40,20,0.95)' : 'rgba(26,12,40,0.9)', edge: on ? '#ffd34a' : 'rgba(255,170,90,0.55)' });
      if (on) { g.fillStyle = '#ffd34a'; g.fillRect(it.x, it.y, it.w, 1); g.fillRect(it.x, it.y + it.h - 1, it.w, 1); g.fillRect(it.x, it.y, 1, it.h); g.fillRect(it.x + it.w - 1, it.y, 1, it.h); }
      if (locked) { g.globalAlpha = 0.45; }
      text5(g, it.label, it.x + it.w / 2, it.y + 7, on ? COL.yellow : COL.white, { align: 'center' });
      g.globalAlpha = 1;
    }
  });
}
// one line on how to move through the menu, for the keyboard and the controller (a finger needs none)
function menuHint(g, x, y, w, back) {
  if (inputMode === 'touch') return;
  if (tallTouch()) return;
  const s = inputMode === 'tele' ? 'FLECHAS Y OK EN TU CELULAR' : inputMode === 'pad' ? 'CRUCETA · A: ACEPTAR' + (back ? ' · B: ' + back.split(': ')[1] : '')
    : UI.mouse ? 'HAZ CLIC' + (back ? ' · ' + back : ' O USA LAS FLECHAS') : 'FLECHAS · ENTER' + (back ? ' · ' + back : ' · O HAZ CLIC');
  text5(g, s, x + w / 2, y, COL.gray, { align: 'center' });
}

// ---- the right panel: what the round will be, and the monster ------------------------------------------------------
function modeLines(m) {
  const mins = Math.round(tune.roundTime / 60) + ' MINUTOS';
  if (m === 'campaign' || m === 'camp2') return [{ s: 'NIVEL ' + (camp.lvl + 1) + ' DE ' + CAMP_LEVELS.length + ': ' + LV().name, c: COL.yellow },
    { s: 'DERRIBA EL ' + LV().goal + '% Y VENCE AL JEFE ' + BOSS_KINDS[LV().boss].name + '.' },
    { s: camp.perks.length ? 'PODERES GANADOS: ' + camp.perks.length : 'SEIS CIUDADES CON SU JEFE.', c: COL.gray }];
  if (m === 'time') return [{ s: 'UN JUGADOR · ' + mins, c: COL.yellow }, { s: 'DERRIBA EL ' + tune.winPercent + '% DE LA CIUDAD ANTES DE QUE SE ACABE EL TIEMPO.' }];
  if (m === 'free') return [{ s: 'UN JUGADOR · SIN RELOJ', c: COL.yellow }, { s: 'DERRIBA EL ' + tune.winPercent + '% ANTES DE QUE EL EJÉRCITO TE DERRIBE.' }];
  if (m === 'daily') return [{ s: 'RETO DEL ' + dayLabel() + ' · ' + mins, c: COL.yellow }, { s: reglaToday().toUpperCase() + '.' }, { s: 'LA MISMA CIUDAD PARA TODOS HOY. DERRIBA EL ' + tune.winPercent + '%.' }];
  if (m === 'coop') return [{ s: 'PANTALLA DIVIDIDA · ' + mins, c: COL.yellow }, { s: 'JUNTOS: DERRIBEN EL ' + tune.winPercent + '% DE LA CIUDAD ANTES DE QUE SE ACABE EL TIEMPO.' }];
  return [{ s: 'PANTALLA DIVIDIDA · 3 RONDAS', c: COL.yellow }, { s: 'MONSTRUO CONTRA MONSTRUO: GANA QUIEN GANE 2 RONDAS.' }];
}
function drawModeInfo(g, m, x, y, w) {
  textFx(g, MODE_NAME[m], x + 6, y + 4, m === 'campaign' || m === 'camp2' || m === 'daily' ? FX.fire : FX.gold, { scale: 2 });
  let yy = y + 22, n = 0;
  for (const l of modeLines(m)) for (const s of wrap5(l.s, w - 12)) { if (n++ < 4) text5(g, s, x + 6, yy, l.c || COL.white); yy += 9; }
}
function statRow(g, label, v, x, y) {
  text5(g, label, x, y, COL.gray);
  for (let i = 0; i < 5; i++) { g.fillStyle = i < v ? COL.yellow : 'rgba(255,255,255,0.14)'; g.fillRect(x + 44 + i * 8, y, 6, 5); }
}
function withMon(kind, f) { const k0 = monKind; monKind = kind; try { f(); } finally { monKind = k0; } }
function drawMonInfo(g, kind, x, y, w, h) { // the monster turning in a window, its name, what it does, three bars
  withMon(kind, () => {
    const K = MK(), pw = 82;
    g.clearRect(x + 4, y + 4, pw, h - 8);
    g.strokeStyle = 'rgba(255,170,90,0.7)'; g.lineWidth = 1; g.strokeRect(x + 3.5, y + 3.5, pw + 1, h - 7);
    drawMonsterPreview(x + 4, y + 4, pw, h - 8);
    const tx = x + pw + 10, tw = w - pw - 14;
    let yy = y + 6;
    for (const s of wrap5(K.name, tw)) { text5(g, s, tx, yy, COL.yellow); yy += 9; }
    const parts = K.line.split(' · ');
    yy += 2;
    for (const s of wrap5(parts[0], tw)) { text5(g, s, tx, yy, COL.white); yy += 9; }
    const lim = y + h - 36;
    for (const s of wrap5('ESPECIAL: ' + K.spName, tw)) { if (yy <= lim) text5(g, s, tx, yy, COL.orange); yy += 9; }
    const sy = y + h - 30;
    statRow(g, 'VIDA', K.stats[0], tx, sy); statRow(g, 'FUERZA', K.stats[1], tx, sy + 9); statRow(g, 'VELOC.', K.stats[2], tx, sy + 18);
  });
}
function drawPlayersInfo(g, kinds, x, y, w, h) { // two players: each one's monster and its keys
  const cw = Math.floor((w - 12) / 2);
  for (let i = 0; i < 2; i++) {
    const cx = x + 4 + i * (cw + 4), K = MON[kinds[i]], ph = 54;
    g.clearRect(cx, y + 4, cw, ph);
    g.strokeStyle = PCOL[i]; g.lineWidth = 1; g.strokeRect(cx - 0.5, y + 3.5, cw + 1, ph + 1);
    withMon(kinds[i], () => drawMonsterPreview(cx, y + 4, cw, ph));
    text5(g, 'J' + (i + 1) + ' ' + K.tag, cx + 2, y + ph + 9, PCOL[i]);
    const padN = PADS.length >= 2 ? i + 1 : PADS.length === 1 && i === 1 ? 1 : 0;
    const keys = padN ? ['CONTROL ' + padN, 'A GOLPE  B PISA', 'X ' + K.spName.slice(0, 7)]
      : i === 0 ? ['WASD: CAMINAR', 'F GOLPE G PISA', 'H ESP.  T RAYO'] : ['FLECHAS: MOVER', 'K GOLPE L PISA', 'O ESP.  I RAYO'];
    keys.forEach((s, k) => text5(g, s, cx + 2, y + ph + 19 + k * 9, k ? COL.gray : COL.white));
  }
}
function drawTitleRight(g) {
  const x = RX, y = PY, w = RWD, h = 216 - PY - 4;
  panel5(g, x, y, w, h);
  const it = cur(), pk = UI.scr === 'pick' && it && it.opt ? it.opt : null;
  if (UI.scr === 'set') { drawSettingsInfo(g, it ? it.id : '', x, y, w, h); return; }
  if (UI.scr === 'net' || UI.scr === 'lobby') { drawNetRight(g, x, y, w, h); return; }
  if (UI.scr === 'main' && it && it.id === 'world') { wrDrawPanel(g, x, y, w, h); return; }   // records.js
  if (UI.scr === 'friends') { drawFriendsRight(g, x, y, w, h); return; }
  if (UI.scr === 'tele') { drawTeleRight(g, x, y, w, h); return; }
  const m = UI.pick && UI.pick.what === 'mode' && pk ? pk : mode;
  drawModeInfo(g, m, x, y, w);
  g.fillStyle = 'rgba(255,170,90,0.25)'; g.fillRect(x + 6, y + 63, w - 12, 1);
  const my = y + 65, mh = h - 67;
  const two = m === 'coop' || m === 'camp2' || m === 'vs';
  if (two) {
    const kinds = PL.kinds.slice();
    if (pk && UI.pick.what[0] === 'p') kinds[Number(UI.pick.what[1])] = pk;
    drawPlayersInfo(g, kinds, x, my, w, mh);
  } else drawMonInfo(g, pk && UI.pick.what === 'mon' ? pk : monKind, x, my, w, mh);
}
function drawControlsCompact(g, x, y, w) {
  text5(g, 'CONTROLES', x + 6, y + 5, COL.orange);
  const rows = guideRows().flat(), gap = rows.length > 11 ? 11 : 12;
  rows.forEach((r, i) => { key5(g, r[0], x + 82, y + 18 + i * gap); text5(g, r[1], x + 88, y + 18 + i * gap, COL.white); });
}
function drawTopCompact(g, x, y, w) {
  const top = readTop();
  text5(g, 'MEJORES · ' + MODE_NAME[mode], x + 6, y + 5, COL.orange);
  for (let i = 0; i < 5; i++) {
    const r = top[i], yy = y + 20 + i * 11;
    text5(g, String(i + 1), x + 8, yy, COL.orange);
    if (!r) { text5(g, '-', x + 70, yy, '#6a6080', { align: 'right' }); continue; }
    const c = i === 0 ? COL.white : COL.gray;
    text5(g, String(r.s), x + 70, yy, c, { align: 'right' });
    text5(g, r.p + '%', x + 104, yy, c, { align: 'right' });
    if (r.m && MON[r.m]) text5(g, MON[r.m].tag, x + 112, yy, c);
  }
  if (!top.length) wrap5('AÚN NO HAY PARTIDAS EN ESTE MODO.', w - 12).forEach((s, i) => text5(g, s, x + 6, y + 82 + i * 9, COL.gray));
}
function drawSettingsInfo(g, id, x, y, w, h) {
  const say = (head, body) => {
    text5(g, head, x + 6, y + 5, COL.orange);
    wrap5(body, w - 12).forEach((s, i) => text5(g, s, x + 6, y + 18 + i * 9, COL.white));
  };
  if (id === 'controls') drawControlsCompact(g, x, y, w);
  else if (id === 'records') drawTopCompact(g, x, y, w);
  else if (id === 'sound') say('SONIDO', 'TODO EL SONIDO, LA MÚSICA Y LOS EFECTOS. EN CUALQUIER MOMENTO LO CAMBIAS CON LA TECLA M.');
  else if (id === 'music') say('MÚSICA', 'EL VOLUMEN DE LA MÚSICA. CON < > LO SUBES O BAJAS; ENTER O UN CLIC LA APAGA PARA JUGAR SOLO CON LOS EFECTOS.');
  else if (id === 'sfx') say('EFECTOS', 'EL VOLUMEN DE LOS GOLPES, PISADAS, DERRUMBES Y EXPLOSIONES. CON < > LO SUBES O BAJAS; ENTER O UN CLIC LOS APAGA.');
  else if (id === 'slow') say('CÁMARA LENTA', 'CUANDO CAEN MUCHOS EDIFICIOS A LA VEZ O UN MONUMENTO, EL TIEMPO VA MÁS LENTO UN MOMENTO. SIGUES CONTROLANDO A TU MONSTRUO.');
  else if (id === 'calm') say('CÁMARA', 'TRANQUILA: LA PANTALLA TIEMBLA MENOS CON LOS GOLPES Y LOS DERRUMBES, Y EL CONTROL O EL TELÉFONO NO VIBRAN. TECLA V.');
  else if (id === 'mods') say('MODS', MODS_INFO);
  else if (id === 'privacy') say('PRIVACIDAD', 'QUÉ SE GUARDA, DÓNDE, Y CÓMO BORRARLO.');
  else if (id === 'install') say('INSTALAR', 'AGREGA APLASTA CIUDAD A TU PANTALLA DE INICIO: ABRE COMO UNA APP Y SE JUEGA SIN CONEXIÓN.');
  else if (id === 'zero') say('CAMPAÑA DE CERO', 'BORRA EL AVANCE (NIVEL ' + (CAMPS.one.lvl + 1) + ', ' + CAMPS.one.perks.length + ' PODERES) Y EMPIEZA EN EL NIVEL 1. PULSA DOS VECES PARA CONFIRMAR.');
  else say('AJUSTES', 'SONIDO, CÁMARA, CONTROLES Y TUS MEJORES PUNTAJES.');
}

// ---- a phone held upright: the picture is too small to tap, so the same menu also shows as big buttons under it ----
const TLIST_CSS = `
#tlist { position: fixed; left: max(12px, var(--sl, env(safe-area-inset-left))); right: max(12px, var(--sr, env(safe-area-inset-right))); bottom: max(12px, var(--sb, env(safe-area-inset-bottom)));
  display: flex; flex-direction: column; gap: 8px; overflow-y: auto; touch-action: pan-y; overscroll-behavior: contain; -webkit-overflow-scrolling: touch; z-index: 6; font: 700 15px/1 ui-monospace, "SF Mono", Menlo, Consolas, monospace; letter-spacing: 0.04em; }
#tlist .h { color: #ff8a1e; font-size: 12px; padding: 4px 4px 0; }
#tlist .r { display: flex; gap: 6px; flex: 0 0 auto; }
#tlist .r button { flex: 1; }
#tlist small { display: block; color: #a8aec0; font-size: 12px; margin-top: 6px; font-weight: 400; }
#tlist button.card { padding: 10px 12px; }
#tlist button { flex: 0 0 auto; font: inherit; color: #fff; background: rgba(26,12,40,0.9); border: 2px solid #05020a; border-radius: 10px; min-height: 48px; padding: 0 12px;
  box-shadow: inset 0 2px 0 rgba(255,170,90,0.5), 0 3px 0 #05020a; text-align: left; -webkit-tap-highlight-color: transparent; }
#tlist button b { color: #ffd34a; font-weight: 700; float: right; }
#tlist button.ar { flex: 0 0 48px; text-align: center; color: #ffd34a; padding: 0; font-size: 20px; }
#tlist button.big { text-align: center; font-size: 19px; min-height: 56px; background: rgba(150,40,20,0.95); color: #ffd34a; box-shadow: inset 0 2px 0 #ffd34a, 0 3px 0 #05020a; }
#tlist button.on { border-color: #ffd34a; }
#tlist button:active { transform: translateY(2px); }
#tlist[hidden] { display: none; }`;
let tlist = null, tlistSig = '';
function tallTouch() { return document.body.classList.contains('touch') && innerHeight > innerWidth * 1.15; }
function syncTouchList() {
  const show = tallTouch() && MENU_SCENES.includes(scene) && !FOTO.on && !(typeof duiActive === 'function' && duiActive());
  if (!show) { if (tlist && !tlist.hidden) { tlist.hidden = true; tlistSig = ''; } return; }
  if (!tlist) {
    const st = document.createElement('style'); st.textContent = TLIST_CSS; document.head.appendChild(st);
    tlist = document.createElement('div'); tlist.id = 'tlist'; document.body.appendChild(tlist);
    tlist.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b || uiT < UI.lockT) return;
      const it = UI.items[Number(b.dataset.i)]; if (!it) return;
      startAudio();
      if (it.tapTwice && UI.sel !== Number(b.dataset.i)) { UI.sel = Number(b.dataset.i); HX.psel = UI.sel; sfx('ui_move'); return; } // a power: tap to pick it, tap again (or the button) to choose
      UI.sel = Number(b.dataset.i);
      if (scene === 'perk' && it.t === 'card') HX.psel = UI.sel;
      const z = Number(b.dataset.z || 0);
      if (z && it.chg) { it.chg(z); sfx('ui_change'); } else if (it.act) { sfx('ui_ok'); it.act(); }
    });
  }
  const top = stage.getBoundingClientRect().bottom + 10;
  tlist.style.top = Math.round(top) + 'px';
  const offer = HX.offer || [];
  const label = it => tr(it.t === 'card' ? (offer[Number(it.id.slice(1))] || {}).name || '' : it.label);
  const sig = LANG + scene + '|' + UI.items.map(it => it.t + label(it) + (it.val || '')).join('|') + '|' + UI.sel;
  if (sig === tlistSig && !tlist.hidden) return;
  tlistSig = sig; tlist.hidden = false;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  tlist.innerHTML = UI.items.map((it, i) => {
    if (it.t === 'text') return '<div class="h">' + esc(tr(it.label)) + '</div>';
    const on = i === UI.sel ? ' on' : '', main = it.t === 'big' || it.id === 'take' ? ' big' : it.t === 'card' ? ' card' : '';
    if (it.t === 'card') { const p = offer[Number(it.id.slice(1))] || {}; return '<button class="' + main + on + '" data-i="' + i + '">' + esc(tr(p.name || '')) + '<small>' + esc(tr(p.desc || '')) + '</small></button>'; }
    const val = it.val ? ' <b>' + esc(tr(it.val)) + '</b>' : it.more ? ' <b>&gt;</b>' : '';
    const btn = '<button class="' + main + on + '" data-i="' + i + '">' + esc(label(it)) + val + '</button>';
    return it.chg ? '<div class="r"><button class="ar" data-i="' + i + '" data-z="-1" aria-label="Anterior">&lsaquo;</button>' + btn + '<button class="ar" data-i="' + i + '" data-z="1" aria-label="Siguiente">&rsaquo;</button></div>' : btn;
  }).join('');
}
