'use strict';
// Short missions, one at a time: something to do in the next few seconds, picked from what this city and this moment have,
// and with its prize at once: health, the beam full, or ten seconds more on the clock. Missing one costs nothing.
// They run in the fixed step and draw from rng(), so two phones in a room get the same ones (net.js). There are none in VS, in
// the guided first minute, against a boss, during a surprise (sorpresas.js) or in the last stretch: there the round already
// says what to do.

const MIS_FIRST = 16, MIS_EVERY = 30, MIS_MORE = 10;   // seconds: the first one, one every so often, and what the clock gives back
const MIS_PRIZE = { vida: ['PREMIO: VIDA', '#58e05a'], rayo: ['PREMIO: RAYO', '#8ae8ff'], tiempo: ['PREMIO: +10 S', '#ffd34a'] };

function misReset() { HX.mis = { at: MIS_FIRST, cur: null, say: null, done: 0, tries: 0, last: [], pace: 0, rayT: 0, rayN: 0 }; HX.extra = 0; }

// ---- what can be asked now: each one says whether it fits, how many and in how long -------------------------------------
const misNear = (o, r) => Math.hypot(o.x - M.x, o.z - M.z) < r;
function misMonument() { // a monument of this city that still stands, not too far: a building with its name, or a statue in the street
  const all = [];
  for (const b of CITY.buildings) if (b.name && (b.main ? !b.done : b.mon && !b.said)) all.push({ name: b.name, x: b.cx, z: b.cz, y: b.ny * BS, b });
  for (const it of ST.items) if (it.kind === 'mon' && it.st === 'ok' && it.name) all.push({ name: it.name, x: it.x, z: it.z, y: (it.y || 0) + 7, it });
  const L = all.map(o => [Math.hypot(o.x - M.x, o.z - M.z), o]).filter(o => o[0] < 85).sort((p, q) => p[0] - q[0] || p[1].x - q[1].x).slice(0, 4);
  return L.length ? L[Math.floor(rng() * L.length)][1] : null;
}
const MISSIONS = {
  mon: { w: 5, start() { const o = misMonument(); if (!o) return null; const d = Math.hypot(o.x - M.x, o.z - M.z); return { text: 'TIRA ' + o.name.toUpperCase(), need: 1, secs: Math.min(32, 20 + Math.round(d / 14)), aim: o }; } },
  edi: { w: 4, start() { return { need: clamp(Math.round(HX.mis.pace * 15 * 1.2), 3, 24), secs: 15, text: n => 'TIRA ' + n + ' EDIFICIOS' }; } },
  coche: { w: 3, start() { const n = ST.items.filter(i => i.kind === 'car' && i.st === 'ok' && misNear(i, 50)).length; return n < 9 ? null : { need: 5, secs: 18, text: () => 'APLASTA 5 COCHES' }; } },
  arbol: { w: 2, start() { const n = ST.items.filter(i => i.kind === 'tree' && i.st === 'ok' && misNear(i, 45)).length; return n < 14 ? null : { need: 8, secs: 16, text: () => 'TUMBA 8 ÁRBOLES' }; } },
  tropa: { w: 3, start() { return ARMY.soldiers.filter(s => s.st !== 2).length < 7 ? null : { need: 6, secs: 20, text: () => 'APLASTA 6 SOLDADOS' }; } },
  tanque: { w: 3, start() { return ARMY.tanks.length ? { need: 1, secs: 22, text: () => 'DESTRUYE UN TANQUE' } : null; } },
  heli: { w: 2, start() { return ARMY.helis.length && M.rage > 30 ? { need: 1, secs: 25, text: () => 'DERRIBA UN HELICÓPTERO' } : null; } },
  combo: { w: 3, start() { const lv = HX.combo.lv; if (lv > 4 || HX.titan > 0) return null; const n = clamp(lv + 2, 4, 6); return { need: n, secs: 20, text: () => 'SUBE EL COMBO A X' + n, now: () => HX.combo.lv }; } },
  limpio: { w: 2, start() { return ARMY.tanks.length + ARMY.helis.length < 1 ? null : { need: 12, secs: 12, text: () => 'QUE NO TE PEGUEN EN 12 S', wait: true }; } },
  rayo: { w: 3, start() { return PL.n > 1 || M.ray < 55 ? null : { need: 4, secs: 25, text: () => 'TIRA 4 EDIFICIOS CON EL RAYO' }; } },
};
function misPick() {
  const m = HX.mis, ids = Object.keys(MISSIONS).filter(k => !m.last.includes(k));
  for (let tries = 0; tries < 6 && ids.length; tries++) {   // one at random, the ones with more weight more often; if it doesn't fit now, another
    let r = rng() * ids.reduce((s, k) => s + MISSIONS[k].w, 0), id = ids[0];
    for (const k of ids) { r -= MISSIONS[k].w; if (r < 0) { id = k; break; } }
    const o = MISSIONS[id].start(); if (o) return Object.assign(o, { id });
    ids.splice(ids.indexOf(id), 1);
  }
  return null;
}
function misPrize() { // what is missing most
  const hurt = PL.n > 1 ? PL.list.some(p => p.M.hp < 0.5 * tune.monsterHp * MON[p.kind].hp * PERK.hp) : M.hp < 0.5 * maxHp(), full = PL.n > 1 ? PL.list.every(p => p.M.ray >= 60) : M.ray >= 60;
  return hurt ? 'vida' : timed() && tune.roundTime - clockT() < 80 ? 'tiempo' : !full ? 'rayo' : timed() ? 'tiempo' : 'vida';
}
function misStart(o) {
  const m = HX.mis;
  m.cur = Object.assign(o, { t: 0, got: 0, prize: misPrize(), text: typeof o.text === 'function' ? o.text(o.need) : o.text });
  m.say = null; m.tries++; m.last = [o.id, ...m.last].slice(0, 3);
  sfx('mision'); cuenta('mision');
  hintOnce('mision', 'CUMPLE LA MISIÓN ANTES DE QUE SE ACABE SU BARRA Y GANAS EL PREMIO');
}

// ---- what happens in the round counts for it -----------------------------------------------------------------------------
function misGain(id, n, what) {
  const m = HX.mis, c = m && m.cur; if (id === 'edi' && m) m.pace += (n || 1) / 15;   // how fast this player goes, in buildings a second
  if (!c || c.id !== id || c.wait || c.now) return;
  if (c.aim && what !== (c.aim.b || c.aim.it)) return;
  c.got += n || 1;
}
function misHurt() { const c = HX.mis && HX.mis.cur; if (c && c.wait) misEnd(false); }   // 'limpio': one blow and it is over
function misEnd(ok) {
  const m = HX.mis, c = m.cur; if (!c) return;
  m.cur = null; m.say = { ok, t: ok ? 1.8 : 1.2, text: ok ? '¡MISIÓN CUMPLIDA!' : c.need > 2 && !c.wait && c.got >= c.need * 0.6 ? '¡CASI! ' + Math.floor(c.got) + ' DE ' + c.need : 'SERÁ LA PRÓXIMA', prize: c.prize };
  if (!ok) { sfx('empty', 0.5); return; }
  m.done++; sfx('premio'); rumble(0.6, 120); cuenta('mision_si');
  if (c.prize === 'tiempo') HX.extra += MIS_MORE;
  else forPlayers(() => { if (M.dead) return;
    if (c.prize === 'vida') M.hp = Math.min(maxHp(), M.hp + maxHp() * 0.35); else { M.ray = 100; M.rayReady = true; }
    for (let k = 0; k < 10; k++) fx('glint', M.x + vspread(3), M.y + vrand(3, 14), M.z + vspread(3), vspread(5), vrand(4, 9), vspread(5), 0.9, 0.6, 0.3, c.prize === 'vida' ? 0.4 : 0.6, 1.0, c.prize === 'vida' ? 0.4 : 1.0); });
}

// ---- each step (emocion.js emoStep) ------------------------------------------------------------------------------------------
function misQuiet() { return vsOn() || state.ending || HX.fin > 0 || furyOn() || (BOSS.on && !BOSS.dead) || (typeof tutOn === 'function' && tutOn()); }
function misStep(dt) {
  const m = HX.mis; if (!m) return;
  m.pace *= 1 - dt / 15;
  if (m.say) { m.say.t -= dt; if (m.say.t <= 0) m.say = null; }
  const c = m.cur;
  if (c) {
    if (misQuiet() || sorOn()) { m.cur = null; return; }   // something bigger began: it is dropped, and nobody loses anything
    c.t += dt;
    if (c.wait) c.got = c.t; else if (c.now) c.got = c.now();
    if (c.got >= c.need) { misEnd(true); return; }
    if (c.t >= c.secs || (c.aim && !c.wait && (c.aim.b ? (c.aim.b.main ? c.aim.b.done : c.aim.b.said) : c.aim.it.st !== 'ok'))) misEnd(false);   // out of time, or the army brought it down
    return;
  }
  if (clockT() < m.at) return;
  m.at += MIS_EVERY;
  if (misQuiet() || sorOn()) return;
  const o = misPick(); if (o) misStart(o);
}

// ---- how it looks: a small card at the bottom, with the time it has left as a bar, and an arrow over what has to fall --------------
function drawMission(g, y) { // true while there is one to show
  const m = HX.mis; if (!m || state.ending) return false;
  const c = m.cur, s = m.say; if (!c && !s) return false;
  if (s) {
    const P = MIS_PRIZE[s.prize], a = clamp(s.t / 0.4, 0, 1), tx = s.ok ? s.text : s.text, w = Math.max(textW(tx), s.ok ? textW(P[0]) : 0) + 26;
    g.globalAlpha = a; panel5(g, (RW - w) / 2, y + (s.ok ? 0 : 10), w, s.ok ? 24 : 14, { edge: s.ok ? P[1] : undefined });
    text5(g, tx, RW / 2, y + (s.ok ? 5 : 14), s.ok ? COL.white : COL.gray, { align: 'center' }); if (s.ok) text5(g, P[0].replace('PREMIO: ', ''), RW / 2, y + 14, P[1], { align: 'center' });
    g.globalAlpha = 1; return true;
  }
  const lines = wrap5(c.text, 214).slice(0, 2), P = MIS_PRIZE[c.prize], cnt = c.need > 1 && !c.wait ? Math.min(c.need, Math.floor(c.got)) + '/' + c.need : '';
  const w = Math.max(150, ...lines.map(l => textW(l) + 16), textW(P[0]) + textW(cnt) + 30), h = 9 * lines.length + 19, y0 = y + 25 - h, x = (RW - w) / 2, k = 1 - c.t / c.secs;
  panel5(g, x, y0, w, h, { edge: P[1] });
  lines.forEach((l, i) => text5(g, l, RW / 2, y0 + 4 + i * 9, c.t < 1.2 && Math.floor(uiT * 8) % 2 ? COL.yellow : COL.white, { align: 'center' }));
  const y1 = y0 + 4 + lines.length * 9; text5(g, P[0], x + 6, y1, P[1]); if (cnt) text5(g, cnt, x + w - 6, y1, COL.yellow, { align: 'right' });
  g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(x + 5, y0 + h - 5, w - 10, 2); g.fillStyle = k < 0.3 ? COL.red : COL.yellow; g.fillRect(x + 5, y0 + h - 5, (w - 10) * clamp(k, 0, 1), 2);
  if (PL.n < 2) drawAim(g);
  return true;
}
function aimSpot() { // where it is, when what has to fall is one thing: the mission's, or the surprise's (sorpresas.js)
  const c = HX.mis && HX.mis.cur, e = HX.ev; if (c && c.aim) return [c.aim.x, c.aim.y, c.aim.z];
  if (!sorOn()) return null;
  if (e.id === 'pinata') return [e.x, 20, e.z];
  if (e.id === 'pipa') return e.live ? [e.x, 4, e.z] : null;
  const w = e.id === 'tren' && e.cars.find(q => q.ok); return w ? [w.x, 4, w.z] : null;
}
function arrow5(g, x, y, r) { // pointing to the right, turned r
  g.save(); g.translate(x, y); g.rotate(r); g.fillStyle = '#ffd34a'; g.strokeStyle = '#33160a'; g.lineWidth = 1.4;
  g.beginPath(); g.moveTo(8, 0); g.lineTo(-1, -7); g.lineTo(-1, -3); g.lineTo(-9, -3); g.lineTo(-9, 3); g.lineTo(-1, 3); g.lineTo(-1, 7); g.closePath(); g.fill(); g.stroke(); g.restore();
}
function drawAim(g) { // an arrow over the place; at the edge of the screen when it is out of sight
  const q = aimSpot(); if (!q) return;
  const [x, y, z] = q, d = Math.hypot(x - M.x, z - M.z); if (d < 7) return;
  const a = angDiff(cam.yaw, Math.atan2(x - M.x, z - M.z)), s = Math.abs(a) < 1.1 ? project(x, y + 4, z) : null, bob = Math.sin(uiT * 7) * 3, in_ = s && s[0] > 12 && s[0] < RW - 12;
  if (in_) arrow5(g, s[0], clamp(s[1], HX.banner ? 90 : 62, 168) + bob, Math.PI / 2);
  else arrow5(g, a < 0 ? RW - 14 + bob : 14 - bob, 100, a < 0 ? 0 : Math.PI);   // a negative turn is to the right
}
function drawAimTwo(g, me, x0, x1) { // with two players each one has its own, by where its camera looks: between the bars and the arrow to the friend (players.js)
  const s = aimSpot(); if (!s || HX.banner || me.M.dead || state.ending) return;
  const dx = s[0] - me.M.x, dz = s[2] - me.M.z; if (Math.hypot(dx, dz) < 9) return;
  const a = angDiff(me.cam.yaw === undefined ? cam.yaw : me.cam.yaw, Math.atan2(dx, dz)), bob = Math.sin(uiT * 7) * 2;
  if (Math.abs(a) < 0.6) arrow5(g, (x0 + x1) / 2 - a * (x1 - x0) * 0.5, 74 + bob, Math.PI / 2);
  else arrow5(g, a < 0 ? x1 - 14 + bob : x0 + 14 - bob, 76, a < 0 ? 0 : Math.PI);
}
