'use strict';
// The peaks of a round, one rule each:
//  * the combo: eight levels and one bar. What falls fills it, time empties it, and every level asks for more than the one
//    before. A heavy blow takes a level away.
//  * Titan mode: at level eight the monster is a giant for eight seconds.
//  * the last stretch: with half a minute left, or close to the goal, the city turns brittle and the army throws in all it has.
//  * the last fury: the first time the health runs out, six seconds to bring down ten buildings, or a monument, and stand up.
// All of it runs in the fixed step and draws from nothing but the round itself, so two phones in a room see the same (net.js).
// None of it in VS, where the other monster is the fight; and the last fury is for one player: two bring each other back.

const COMBO_TOP = 8, TITAN_SECS = 8, TITAN_BACK = 4, TITAN_GROW = 0.55;
const FINAL_LEFT = 30, FINAL_AT = 0.8, FURY_SECS = 6, FURY_NEED = 10, FURY_BACK = 0.25;

function emoReset() { // game.js: a new round
  Object.assign(HX.combo, { lv: 1, fill: 0, safe: 0, drop: 0 });
  HX.titan = 0; HX.titans = 0; HX.fin = 0; HX.fury = null; HX.back = 0; HX.hint = null; HX.tick = 99;
  misReset(); sorReset();   // misiones.js, sorpresas.js
}

// ---- the combo ---------------------------------------------------------------------------------------------------------
function comboMult() { return HX.combo.lv; }
function comboNeed(lv) { let n = tune.comboNeed; for (let i = 1; i < lv; i++) n *= tune.comboGrow; return n; }   // blocks from this level to the next
function comboLast(lv) { let s = tune.comboLast; for (let i = 1; i < lv; i++) s *= tune.comboTire; return s * PERK.combo; }   // seconds a full bar lasts with nothing falling
function comboFeed(blocks) { // counted in blocks of brick: wood and glass, that fall at a touch, fill it less
  const c = HX.combo;
  if (blocks <= 0 || HX.titan > 0 || vsOn() || state.ending) return;
  c.fill += blocks / comboNeed(c.lv);
  for (let k = 0; k < 2 && c.fill >= 1; k++) {   // one blow, however big, climbs two levels at most
    const over = (c.fill - 1) * comboNeed(c.lv);
    c.lv++; c.fill = Math.max(0.35, over / comboNeed(c.lv));   // a new level starts with a little to lose
    if (c.lv === COMBO_TOP) { titanStart(); return; }
    sfx('combo', 0.8);
    if (c.lv === 3) hintOnce('combo', 'ROMPE SIN PARAR Y EL COMBO SUBE. UN GOLPE LO BAJA.');
  }
  c.fill = Math.min(1, c.fill);
}
function comboDown(hit) {
  const c = HX.combo; if (c.lv < 2) { c.fill = 0; return; }
  c.lv--; c.fill = 0.6; c.drop = 0.7; c.hit = !!hit;
  if (hit || c.lv > 1) sfx('comboDown', hit ? 1 : 0.5);
}
function comboHurt(a) { // game.js: the army reached a monster, and it hurt this much
  const c = HX.combo; if (HX.titan > 0 || state.ending) return;
  if (a < 2) { c.fill = Math.max(0, c.fill - a * 0.04); return; }   // a bullet only scratches the bar
  if (state.t < c.safe) return;   // one blow, one level: a row of bombs counts once
  c.safe = state.t + 1.2; comboDown(true);
}

// ---- Titan mode ----------------------------------------------------------------------------------------------------------
function titanK() { const s = HX.titan || 0; return s > 0 ? ease3(Math.min(1, (TITAN_SECS - s) / 0.5, s / 0.5)) : 0; }   // 0 to 1: it grows, and at the end it shrinks
function bodyS() { return 1 + TITAN_GROW * titanK(); }   // how big the monster is now
function titanStart() {
  HX.titan = TITAN_SECS; HX.titans++; HX.combo.fill = 1;
  G.freeze = Math.max(G.freeze, 12); G.shake = 1.3; cam.kick = 1;
  forPlayers(() => { if (M.dead) return; M.roarT = 1.25; M.roarCd = 6; M.rage = 100; M.titT = 0; fx('shock', M.x, 0.2, M.z, 0, 0, 0, 0.5, 2, 26); fx('ring', M.x, 0.15, M.z, 0, 0, 0, 0.8, 3, 34); geShock(M.x, M.z, 40, 9); });
  showBanner('¡MODO TITÁN!', 1.8, '#ffd34a'); sfx('titan'); cuenta('titan'); rumblePattern([80, 40, 80, 40, 260], 1);
  hintOnce('titan', 'ERES GIGANTE POR 8 SEGUNDOS: CAMINA SOBRE TODO');
}
function titanEnd() {
  HX.titan = 0; Object.assign(HX.combo, { lv: TITAN_BACK, fill: 0.8, safe: state.t + 1 });
  sfx('titanOut'); G.shake = Math.max(G.shake, 0.5);
}
function titanWalk(m, dt) { // each player's step: a giant walks through the buildings, and they come down around it
  if (!(HX.titan > 0) || m.dead || m.y < -4) return;
  m.titT = (m.titT || 0) - dt; if (m.titT > 0) return;
  m.titT = 0.12;
  const s = bodyS(), fx0 = Math.sin(m.yaw), fz0 = Math.cos(m.yaw), before = G.destroyed;
  hitBlocks(m.x + fx0 * 2, 0, m.z + fz0 * 2, 4 * s, 3, { cause: 'charge', disc: true, maxY: 13 * s, radial: true, speed: 15 });
  meleeArmy(m.x, m.z, 5.5 * s, fx0, fz0, 'stomp'); breakLamps(m.x, m.z, 5 * s);
  if (G.destroyed > before) { G.shake = Math.max(G.shake, 0.4); if (state.t - (m.titSnd || 0) > 0.22) { m.titSnd = state.t; sfx('punchHit', 0.6); rumble(0.5, 50); } }
}

// ---- the last stretch ------------------------------------------------------------------------------------------------------
function brittle() { return HX.fin > 0 || furyOn() || HX.rule === 'prisa' ? 2 : 1; }   // how many times harder every blow lands on the city
function finalStep(dt) {
  if (HX.fin > 0) {
    if (BOSS.on) { HX.fin = 0; return; }   // the campaign's boss: now it is a duel
    HX.fin += dt; return;
  }
  if (vsOn() || BOSS.on || state.ending || (typeof tutOn === 'function' && tutOn())) return;
  if (!(timed() && tune.roundTime - clockT() <= FINAL_LEFT) && state.city < goalPct() * FINAL_AT) return;
  HX.fin = dt;
  // what was already broken gives way, in a wave that runs out from the monster
  // (the weakest first, and only a part of what is missing: the rest is for the player to bring down)
  let room = Math.max(0, goalTotal() * goalPct() / 100 - G.destroyed) * tune.finalWaveIn;
  for (const b of CITY.buildings.filter(o => !o.done && o.crumble < 0 && o.alive < o.total && !o.mon && !o.main).sort((p, q) => p.alive - q.alive || p.id - q.id)) {
    room -= b.alive * b.weight; if (room < 0) break;
    b.crumble = 0.2 + Math.hypot(b.cx - M.x, b.cz - M.z) / 25; b.led = true;
  }
  G.shake = Math.max(G.shake, 1); fx('shock', M.x, 0.2, M.z, 0, 0, 0, 0.9, 3, 60);
  ALERT.lvl = 5; ALERT.flash = 2.4; lastWave();
  showBanner('¡RECTA FINAL!', 2.2, '#ff3a3a'); sfx('siren'); cuenta('recta'); rumblePattern([120, 60, 120, 60, 200], 0.9);
  hintOnce('final', 'LA CIUDAD ESTÁ FRÁGIL: TODO CAE MÁS FÁCIL');
}
function domino(b) { // in the last stretch every building that comes down takes the weakest ones beside it, and those go alone
  if (!(HX.fin > 0) || state.ending || b.led) return;
  for (let k = 0; k < tune.finalTakes; k++) {
    let weak = null, wd = 0;
    for (const o of CITY.buildings) {
      if (o.done || o.led || o.crumble >= 0 || o.mon || o.main || o.alive > Math.min(b.total * 2, tune.finalDomino)) continue;
      const d = Math.hypot(o.cx - b.cx, o.cz - b.cz) - Math.max(o.nx, o.nz) - Math.max(b.nx, b.nz);
      if (d < 9 && (!weak || o.alive < weak.alive || (o.alive === weak.alive && d < wd))) { wd = d; weak = o; }
    }
    if (!weak) return;
    weak.led = true; weak.crumble = 0.3 + 0.25 * k;
    fx('dust', (b.cx + weak.cx) / 2, 1, (b.cz + weak.cz) / 2, 0, 3, 0, 1.2, 3, 7);
  }
}

// ---- the last fury -----------------------------------------------------------------------------------------------------------
function furyOn() { return !!(HX.fury && HX.fury.t > 0); }
function furyStart() {
  const m = M;
  HX.fury = { t: FURY_SECS, n: 0, boss: BOSS.on && !BOSS.dead };
  Object.assign(m, { hp: 0, rage: 100, ray: 100, rayReady: true, act: null, actT: 0, stompCd: 0, flinchT: 0, stunT: 0 });   // everything it has left, at once
  HX.banner = null; G.freeze = Math.max(G.freeze, 24); G.shake = 1.4; cam.kick = 1; HX.hpShow = 0;
  sfx('fury'); rumblePattern([200, 80, 200], 1); cuenta('furia');
  if (!HX.fury.boss) hintOnce('furia', 'TIRA 10 EDIFICIOS O UN MONUMENTO Y TE LEVANTAS');
}
function furyStep(dt) { // game.js checkEnd, with no health left: true while the monster is still in it
  const f = HX.fury;
  if (!f) { if (PL.n > 1) return false; furyStart(); return true; }
  if (f.t <= 0) return false;
  M.hp = 0; f.t -= dt;
  if (f.n >= FURY_NEED) { furyBack(); return true; }
  return f.t > 0;
}
function furyGain(n) { if (furyOn()) HX.fury.n += n; }   // a building 1, a monument 10; against a boss, the blows that reach it
function furyBack() { // on its feet again, and with the combo high: from the edge to the top there is little left
  HX.fury.t = 0; M.hp = maxHp() * FURY_BACK; HX.back = state.t + 2; HX.hint = null; cuenta('furia_vuelve');
  for (const s of ARMY.soldiers) if (s.st !== 2) { const dx = s.x - M.x, dz = s.z - M.z; if (dx * dx + dz * dz < 500) killSoldier(s, dx, dz, 16, 'stomp'); }
  fx('shock', M.x, 0.2, M.z, 0, 0, 0, 0.5, 2, 24); fx('ring', M.x, 0.15, M.z, 0, 0, 0, 0.7, 3, 28);
  M.roarCd = 0; startRoar(1); G.shake = 1.2; sfx('ready'); rumble(1, 300);
  const c = HX.combo; if (c.lv < 5) { c.lv = 5; c.fill = 0.7; } c.safe = state.t + 2;
  showBanner('¡DE PIE OTRA VEZ!', 2, '#58e05a');
}
function healK() { return HX.fin > 0 ? tune.finalHeal : HX.fury ? tune.furyHeal : 1; }   // what a building gives back: less once it has fallen, and very little at the end, so it stays close
function untouchable() { return furyOn() || state.t < (HX.back || 0); }

// ---- each step, once for everyone (game.js worldStep, players.js worldStep2) -------------------------------------------------
function emoStep(dt) {
  const c = HX.combo;
  c.drop = Math.max(0, c.drop - dt);
  if (HX.hint) { HX.hint.t -= dt; if (HX.hint.t <= 0) HX.hint = null; }
  if (state.ending) { if (sorOn() && HX.ev.id !== 'rival') sorEnd(); return; }   // the round is over: whoever ended it a giant stays one on the last screen
  if (HX.titan > 0) { HX.titan -= dt; if (HX.titan <= 0) titanEnd(); }
  else if (c.fill > 0 || c.lv > 1) { c.fill -= dt / comboLast(c.lv); if (c.fill <= 0) comboDown(false); }
  finalStep(dt); reglaStep(dt); sorStep(dt); misStep(dt);
  const left = timed() && !(BOSS.on && !BOSS.dead) && !vsOn() ? Math.ceil(tune.roundTime - clockT()) : 99;   // the last ten seconds, one by one
  if (left !== HX.tick) { if (left <= 10 && left > 0) sfx('beep', left <= 3 ? 0.9 : 0.5); HX.tick = left; }
}

// ---- something new explains itself once, in a line ----------------------------------------------------------------------------
const HINT_KEY = 'aplasta-ciudad-vistos';
let HINTS = null;
function hintOnce(id, text) {
  if (typeof tutOn === 'function' && tutOn()) return;   // the guided minute says one thing at a time
  if (!HINTS) { try { HINTS = new Set(JSON.parse(localStorage.getItem(HINT_KEY) || '[]')); } catch (e) { HINTS = new Set(); } }
  if (HINTS.has(id)) return;
  HINTS.add(id); HX.hint = { text, t: 5, max: 5 };
  try { localStorage.setItem(HINT_KEY, JSON.stringify([...HINTS])); } catch (e) { /* no storage: it will say it again another day */ }
}

// ---- how it looks ----------------------------------------------------------------------------------------------------------------
const COMBO_COL = ['', '#a8aec0', '#ffd34a', '#ffd34a', '#ffa02a', '#ff7a1a', '#ff4a3a', '#ff4a3a', '#fff2a0'];
function drawCombo(g, x, y, w) { // the level and its bar (in Titan mode, the seconds left)
  const c = HX.combo, ti = HX.titan > 0;
  if (!ti && c.lv < 2 && c.fill <= 0) return;
  const lost = c.drop > 0 && c.hit && Math.floor(uiT * 12) % 2, col = lost ? '#ffffff' : ti && Math.floor(uiT * 8) % 2 ? '#ffffff' : COMBO_COL[c.lv];
  text5(g, ti ? 'TITÁN X8' : 'COMBO X' + c.lv, x, y, col);
  bar5(g, x + 46, y + 1, w - 46, 5, ti ? HX.titan / TITAN_SECS : c.fill, col, '#222');
}
function drawEdge(g, col, w) { g.fillStyle = col; g.fillRect(-SAFE_L, 0, VIEWW, w); g.fillRect(-SAFE_L, RH - w, VIEWW, w); g.fillRect(-SAFE_L, 0, w, RH); g.fillRect(VIEWW - SAFE_L - w, 0, w, RH); }
function drawPeaks(g) { // over the round, for one player and for two
  if (state.ending) return;
  if (HX.titan > 0) drawEdge(g, 'rgba(255,211,74,' + (0.35 + 0.25 * Math.sin(uiT * 9)).toFixed(2) + ')', 3);
  if (furyOn()) {
    const f = HX.fury, k = f.t / FURY_SECS, beat = Math.pow(Math.max(0, Math.sin(uiT * 9)), 4), cx = RW / 2;
    drawEdge(g, 'rgba(255,30,10,' + (0.3 + 0.4 * beat).toFixed(2) + ')', 5);
    box5(g, 0, 52, RW, 45, veil(0.72)); g.fillStyle = COL.red; g.fillRect(0, 52, RW, 1); g.fillRect(0, 96, RW, 1);
    textFx(g, '¡ÚLTIMA FURIA!', cx, 57, FX.red, { scale: 2, align: 'center' });
    text5(g, f.boss ? (BOSS.b && BOSS.b.riv ? '¡GOLPEA AL RIVAL!' : '¡GOLPEA AL JEFE!') : 'TIRA 10 EDIFICIOS', cx - 34, 77, COL.white, { align: 'center' });
    for (let i = 0; i < FURY_NEED; i++) { g.fillStyle = i < Math.floor(f.n) ? COL.green : 'rgba(255,255,255,0.22)'; g.fillRect(cx + 26 + i * 7, 77, 5, 5); }   // one little square for each one down
    bar5(g, cx - 82, 87, 178, 5, k, k > 0.4 ? COL.orange : COL.red, '#222');
  }
}
function drawHint(g, y = 196) { // true while it shows: it takes the place of the first tips
  const h = HX.hint; if (!h || state.ending) return false;
  g.globalAlpha = clamp(Math.min((h.max - h.t) / 0.25, h.t / 0.5), 0, 1);
  const tw = Math.min(RW - 12, textW(h.text) + 24);
  panel5(g, (RW - tw) / 2, y, tw, 15); text5(g, h.text, RW / 2, y + 4, COL.yellow, { align: 'center' });
  g.globalAlpha = 1; return true;
}
