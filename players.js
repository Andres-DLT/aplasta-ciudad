'use strict';
// Two players on one screen, split down the middle, for a TV: "2 JUGADORES" (together against the clock), "CAMPAÑA ENTRE DOS"
// (together through the campaign's levels, with their bosses and powers: campaign.js) and "VS" (monster against monster, best
// of three rounds, in the city).
// The game's own code is written for one monster (M, monster, monKind, cam). To run two, each player keeps its own
// copy of those, and swapIn() puts one player's copy in place while its part of the step runs; the city, the army
// and the streets then run once for both. Keys: player 1 on W A S D + F G H T, player 2 on the arrows + K L O I;
// with one controller it plays player 2, with two each player has one.

const PL = { n: 1, mode: '', list: [], kinds: ['reptil', 'golem'], models: {}, round: null };
const P2_KEY = 'aplasta-ciudad-2j';
const PKEYS = [
  { KeyW: 'KeyW', KeyS: 'KeyS', KeyA: 'KeyA', KeyD: 'KeyD', KeyF: 'KeyJ', KeyG: 'Space', KeyH: 'KeyK', KeyT: 'KeyL' },
  { ArrowUp: 'KeyW', ArrowDown: 'KeyS', ArrowLeft: 'KeyA', ArrowRight: 'KeyD', KeyK: 'KeyJ', KeyL: 'Space', KeyO: 'KeyK', KeyI: 'KeyL' },
];
const PCOL = ['#ffd34a', '#6ae8ff'];
try { const k = JSON.parse(localStorage.getItem(P2_KEY) || 'null'); if (Array.isArray(k) && k.every(x => MON[x])) PL.kinds = k; } catch (e) { /* no storage */ }
function twoP() { return typeof mode !== 'undefined' && (mode === 'coop' || mode === 'camp2' || mode === 'vs'); }
function savePKinds() { try { localStorage.setItem(P2_KEY, JSON.stringify(PL.kinds)); } catch (e) { /* no storage */ } }

// ---- the inputs of each player, from the keyboard and the controllers ------------------------------------------------------
// each player gets the keys of one-player play (KeyW.., KeyJ punch, Space stomp, KeyK special, KeyL beam, arrows camera)
function playerPads() { if (typeof TV !== 'undefined' && TV.on) return [TV_PADS[0] || PADS[0] || null, TV_PADS[1] || (TV_PADS[0] ? PADS[0] : PADS[1]) || null];   // tele.js: J1's phone, J2's phone
  const n = PADS.length; return n >= 2 ? [PADS[0], PADS[1]] : n === 1 ? [null, PADS[0]] : [null, null]; }
function buildInputs() {
  if (NET.lock) { PL.inp = [netKeys(0), netKeys(1)]; return; }   // online: each player's keys from its own phone (net.js)
  const pads = playerPads();
  PL.inp = [0, 1].map(i => {
    const d = new Set(), h = new Set(), map = PKEYS[i];
    for (const k in map) { if (down.has(k)) d.add(map[k]); if (hit.has(k)) h.add(map[k]); }
    const pad = pads[i];
    if (pad) { for (const c of pad.down) d.add(c); for (const c of pad.hit) h.add(c); }
    return { d, h };
  });
}
// ---- putting one player in place -------------------------------------------------------------------------------------------
const HX_PL = ['hurtT', 'hpShow', 'flashT', 'beam', 'introB', 'trail'];
let _saveDown = null, _saveHit = null, _cur = null;
function swapIn(p, keys) {
  _cur = p;
  M = p.M; monster = p.R; monKind = p.kind;
  Object.assign(cam, p.cam);
  for (const k of HX_PL) HX[k] = p.hx[k];
  if (keys) {
    _saveDown = new Set(down); _saveHit = new Set(hit);
    down.clear(); hit.clear();
    const inp = PL.inp[p.idx];
    for (const c of inp.d) down.add(c); for (const c of inp.h) hit.add(c);
  }
}
function swapOut(p) {
  p.cam = Object.assign({}, cam);
  for (const k of HX_PL) p.hx[k] = HX[k];
  if (_saveDown) { down.clear(); hit.clear(); for (const c of _saveDown) down.add(c); for (const c of _saveHit) hit.add(c); _saveDown = _saveHit = null; }
  _cur = null;
}
// a light swap, for the army: aim at this player's monster
function aimAt(p) { M = p.M; monKind = p.kind; }
function nearestPlayer(x, z) {
  let best = PL.list[0], bd = 1e9;
  for (const p of PL.list) { if (p.M.dead) continue; const d = Math.hypot(p.M.x - x, p.M.z - z); if (d < bd) { bd = d; best = p; } }
  return best;
}
// an army unit picks the nearest monster to go after
function armyAim(u) { if (PL.n < 2) return; u.tgT = (u.tgT || 0) - STEP; if (!u.tg || u.tgT <= 0) { u.tg = nearestPlayer(u.x, u.z); u.tgT = 2; } aimAt(u.tg); }
function forPlayers(fn) { if (PL.n < 2) { fn(); return; } const m0 = M, k0 = monKind; for (const p of PL.list) { aimAt(p); fn(p); } M = m0; monKind = k0; }

// ---- a new round: both monsters, each with its own model, camera and numbers ---------------------------------------------------
function modelFor(slot, kind) {
  if (slot === 0) return monsterModel(kind);
  return PL.models[kind] || (PL.models[kind] = MON_MAKE[kind]());
}
function setupPlayers() {
  for (const p of PL.list) if (p.idx === 1) worldScene.remove(p.R.root);
  PL.list = [];
  const vs = PL.mode === 'vs';
  for (let i = 0; i < 2; i++) {
    const kind = PL.kinds[i];
    monKind = kind;
    const R = i === 0 ? monster : modelFor(1, kind);
    if (i === 1) worldScene.add(R.root);
    const m = newMonster();
    m.x = i ? 14 : -10;
    if (vs) { const S = arenaSpots(), o = S[1 - i]; m.x = S[i][0]; m.z = S[i][1]; m.yaw = m.pyaw = Math.atan2(o[0] - m.x, o[1] - m.z); }   // game.js: face to face, with a clear stretch between them
    else toOpenSpot(m, MK().rad);
    m.px = m.x; m.pz = m.z;
    const p = { idx: i, kind, R, M: m, cam: {}, hx: { hurtT: 0, hpShow: m.hp, flashT: 0, beam: null, introB: 0, trail: [] } };
    Object.assign(cam, { yaw: vs ? m.yaw : Math.PI, pitch: tune.camPitch, kick: 0, roll: 0 });
    cam.tx = m.x + Math.sin(cam.yaw) * 9; cam.ty = 9; cam.tz = m.z + Math.cos(cam.yaw) * 9;
    computeCamera(); cam.prev = cam.pos.slice(); cam.lprev = cam.look.slice();
    p.cam = Object.assign({}, cam);
    PL.list.push(p);
  }
  monKind = PL.kinds[0]; M = PL.list[0].M; monster = PL.list[0].R;
  Object.assign(cam, PL.list[0].cam);
  if (vs) PL.round = PL.round && PL.round.keep ? PL.round : { n: 1, wins: [0, 0], t: 0, endT: 0, msg: '' };
  PL.down = [0, 0]; PL.msg = null; PL.clashT = 0;
}
// ---- one step with two players ------------------------------------------------------------------------------------------------
function updatePlay2(dt) {
  buildInputs();
  const L = PL.list;
  for (const p of L) { swapIn(p, true); if (NET.lock) netCam(p.idx); playerPre(); swapOut(p); }
  if (G.freeze > 0) { G.freeze--; for (const p of L) { swapIn(p, true); playerFrozen(dt); swapOut(p); } updateParticles(dt * 0.25); return; }
  state.t += dt;
  for (const p of L) {
    swapIn(p, true);
    if (PL.mode !== 'vs' || !PL.round.endT) playerStep(dt);
    else { M.px = M.x; M.pz = M.z; updateCamera(dt); }
    if (M.dead && PL.mode === 'coop') respawnTick(p, dt);
    swapOut(p);
  }
  if (PL.mode === 'vs') { vsBodies(); if (PL.msg && PL.msg.t > 0) PL.msg.t -= dt; }
  swapIn(L[0]);
  worldStep2(dt);
  swapOut(L[0]);
  aimAt(L[1]); streetTrample(); aimAt(L[0]);
  if (NET.lock) breakProps();   // online the roofs' pieces fall in the step, the same on both phones
  genteStep(dt);
}
// the world once for both: like worldStep, with the end of a round for two
function worldStep2(dt) {
  const st = state;
  updateFire(dt); fireVisuals(); settleColumns(); updateBuildings(dt);
  updateDebris(dt); updateParticles(dt); updatePuddles(dt); updatePower(dt);
  if (PL.mode !== 'vs') { updateArmy(dt); updateChallenge(dt); }
  aimAt(PL.list[0]);
  updateStreet(dt); floodStep(dt); settleColumns();
  scoring(dt); emoStep(dt);
  const glow = Math.min(1, burning.length / 45);
  applyTimeOfDay(Math.max(sorDark(), nightStart ? 1 : Math.min(1, clockT() / tune.roundTime)), glow);
  if (HX.blackT > 0) { HX.blackT -= dt; SHARED.uBlackAmt.value = Math.floor(HX.blackT * 12) % 2 ? 0.15 : 1; }
  else if (SHARED.uBlack.value.z > 0 && CITY.tower && CITY.tower.done) SHARED.uBlackAmt.value = 1;
  ambience(true, PL.list.some(p => p.M.breathing));
  if (PL.mode === 'vs') vsRoundTick(dt); else coopEnd(dt);
  st.city = Math.min(100, Math.round(G.destroyed / goalTotal() * 1000) / 10);
  st.hp = Math.round(PL.list[0].M.hp * 10) / 10; st.hp2 = Math.round(PL.list[1].M.hp * 10) / 10;
  st.combo = Math.round(HX.combo.fill * 100); st.mult = comboMult();
  if (st.city > HX.lastCity + 0.4) HX.cityFlash = 0.35;
  HX.lastCity = st.city; HX.cityFlash = Math.max(0, HX.cityFlash - dt);
}
// together: a fallen monster comes back from the sea after a while; both down at once is the end
function respawnTick(p, dt) {
  const m = M;
  if (m.deadT > 6 && !state.ending) {
    const keep = { x: m.x };
    Object.assign(m, newMonster());
    m.x = clamp(keep.x, -40, 40); toOpenSpot(m, MK().rad); m.hp = maxHp() * 0.5; m.riseAt = state.t;
    showBanner('¡VUELVE EL JUGADOR ' + (p.idx + 1) + '!', 1.6, PCOL[p.idx]);
  }
}
function coopEnd(dt) {
  const st = state;
  st.city = Math.min(100, Math.round(G.destroyed / goalTotal() * 1000) / 10);
  if (!st.ending) {
    for (const p of PL.list) if (p.M.hp <= 0 && !p.M.dead) { p.M.dead = true; p.M.deadT = 0; sfx('lose'); G.shake = 1; showBanner('¡CAYÓ EL JUGADOR ' + (p.idx + 1) + '! VUELVE EN UN MOMENTO', 2, PCOL[p.idx]); }
    const c2 = inCamp(), reached = st.city >= goalPct();   // the campaign: the goal brings the boss, and its fall wins the level
    if (c2 && reached && !BOSS.on) spawnBoss();
    if (c2 ? BOSS.dead : reached) { st.ending = 'win'; HX.endT = c2 ? 2.6 : 2; sfx('win'); showBanner(c2 ? '¡NIVEL SUPERADO!' : '¡CIUDAD ARRASADA!', 2, '#ffd34a'); }
    else if (PL.list.every(p => p.M.dead)) { st.ending = 'hp'; HX.endT = 1.6; sfx('lose'); }
    else if (!(BOSS.on && !BOSS.dead) && clockT() >= tune.roundTime) { st.ending = 'time'; HX.endT = 1; sfx('lose'); }
    if (st.ending) { st.gained = 'DESTRUYERON ' + Math.floor(st.city) + '% EN ' + fmtTime(Math.min(clockT(), tune.roundTime)); HX.why = st.ending; if (c2) campaignEnd(st); saveBest(st.score); HX.best = readBest(); HX.place = addTop(st); nivEnd(st); }
  } else { HX.endT -= dt; if (HX.endT <= 0) { scene = st.ending === 'win' ? 'results' : 'over'; HX.screenT = uiT; } }
}

// ---- VS: monster against monster --------------------------------------------------------------------------------------------------
const VS_ROUND = 120;   // seconds a round lasts; at the end, the one with more health left wins it
function opponentOf(m) { return PL.list.find(p => p.M !== m); }
function vsOn() { return PL.n > 1 && PL.mode === 'vs'; }
// How a fight goes: three punches in a row, the third one heavy; a punch or a stomp cuts the other's special; a stomp
// stops a punch halfway; two punches at once clash and push both back. Being stunned leaves a moment when it can't happen again.
function vsSay(text, i) { PL.msg = { text, t: 0.9, i }; }   // one word over the fight, on both screens
function vsStun(om, secs) { if (om.stunOk > state.t) return false; om.stunT = secs; om.stunOk = state.t + secs + 1.6; om.act = null; om.actT = 0; om.breathing = om.charging = false; om.flinchT = 0.35; om.bufJ = om.bufS = 0; return true; }
function vsFace(m, dist, arc, most) { // turn toward the other monster, if it is near and more or less in front
  if (!vsOn()) return;
  const om = opponentOf(m).M; if (om.dead) return;
  const dx = om.x - m.x, dz = om.z - m.z; if (dx * dx + dz * dz > dist * dist) return;
  const a = angDiff(m.yaw, Math.atan2(dx, dz)); if (Math.abs(a) < arc) m.yaw += clamp(a, -most, most);
}
function vsPitch(m, mx, my, mz, range) { // the special aims at the other monster's chest
  if (!vsOn()) return null;
  const om = opponentOf(m).M, dx = om.x - mx, dz = om.z - mz, d = Math.hypot(dx, dz);
  if (om.dead || d > range + 4 || Math.abs(angDiff(m.yaw, Math.atan2(dx, dz))) > 1) return null;
  return clamp(Math.atan2(om.y + 8 - my, Math.max(d, 1)), -1, 0.8);
}
// a blow lands on the other monster: its own armour, a flinch, a shove, a flash on its half of the screen
function hurtOther(o, dmg, kx, kz, push, blow) {
  const om = o.M;
  if (om.dead || om.y < -6 || PL.round.endT || state.ending) return false;
  if (blow && om.frzT > 0) { // frozen solid: it shatters
    dmg *= 1.6; om.frzT = 0; om.stunT = 0;
    for (let k = 0; k < 12; k++) fx('glint', om.x + vspread(3), om.y + vrand(3, 13), om.z + vspread(3), vspread(12), vrand(3, 10), vspread(12), 0.8, 0.7, 0.3, 0.75, 0.95, 1.0);
    sfxAt('glass', 1, om.x, om.z); vsSay('¡HIELO ROTO!', 1 - o.idx);
  }
  const at = opponentOf(om).M;
  if (blow) { // a fight feeds itself: every blow gives fury and beam, and taking one gives some fury too
    at.rage = Math.min(100, at.rage + dmg * 1.6); om.rage = Math.min(100, om.rage + dmg * 0.8);
    if (at.ray < 100) { at.ray = Math.min(100, at.ray + dmg * 0.9); if (at.ray >= 100 && !at.rayReady) { at.rayReady = true; sfx('ready'); vsSay('¡RAYO LISTO!', 1 - o.idx); } }
  }
  dmg *= (1 + MON[o.kind].armor) / 2 * vsPow(at) * 0.65;   // half of what its shell stops against the army
  om.hp = Math.max(0, om.hp - dmg); om.hurtT = 0.3; om.hurtFx = dmg >= 5 ? 0.35 : 0.15;
  const k0 = monKind; monKind = o.kind;   // the one who is hit cries out, on its own half of the screen
  if (dmg >= 5) { om.flinchT = 0.35; G.freeze = Math.max(G.freeze, 3); sfxAt('hurt', 0.9, om.x, om.z); G.shake = Math.max(G.shake, 0.6); }
  else if (state.t - (om.lastHit || 0) > 0.12) { sfxAt('hit', 0.6, om.x, om.z); om.lastHit = state.t; }
  monKind = k0;
  if (push) { const d = Math.hypot(kx, kz) || 1; for (let k = 0; k < 4; k++) moveSlide(om, kx / d * push / 4, kz / d * push / 4, MON[o.kind].rad); vsBounds(om); }
  fxSparks(om.x, om.y + 8, om.z, 6, 12);
  rumble(Math.min(1, dmg / 10), 80);
  return true;
}
function vsBounds(m) { const B = CITY.T && CITY.T.bounds; if (B) { m.x = clamp(m.x, B[0], B[1]); m.z = clamp(m.z, B[2], B[3]); } else { m.x = clamp(m.x, -74, 74); m.z = clamp(m.z, -52, 104); } }
function vsCut(om, i) { if (!om.breathing) return 1; om.breathing = false; om.charging = false; om.muteT = Math.max(om.muteT, 0.8); vsSay('¡CORTADO!', i); return 1.3; }
// A blow against buildings differs a lot from one monster to the next (reach, size, strength). In a fight those gaps are
// a third of what they are there, and VS_POW evens out the rest: measured with every character fighting every other one.
const VS_POW = { reptil: 0.92, cangrejo: 0.82, golem: 0.74, pulpo: 1.25, ala: 1.91, escarabajo: 0.63, gorila: 1.12 };
function vsPow(m) { const p = PL.list.find(q => q.M === m); return p && (VS_POW[p.kind] || MON[p.kind].vs) || 1; }
function vsPunch(m, cx, cz, rad, dmg, fwx, fwz) {
  if (!vsOn()) return;
  const o = opponentOf(m), om = o.M, me = 1 - o.idx, P = MK().punch, dx = om.x - m.x, dz = om.z - m.z, d = Math.hypot(dx, dz);
  if (d > (10.5 + (P.reach - 1) * 4) + MON[o.kind].rad - 2.6 || Math.abs(angDiff(m.yaw, Math.atan2(dx, dz))) > 0.85 + (P.radius - 1) * 0.35 || om.dead || PL.round.endT) return;
  dmg = tune.punchDamage * (1 + (P.dmg - 1) / 3);
  if (om.act === 'punch' && !om.hitDone && om.actT > tune.punchTime * 0.25 && (PL.clashT || 0) <= state.t && Math.abs(angDiff(om.yaw, Math.atan2(m.x - om.x, m.z - om.z))) < 1) { // both at once: a clash
    om.hitDone = true; m.cbN = om.cbN = 0; PL.clashT = state.t + 3;
    for (const [a, s, k] of [[om, 1, o.kind], [m, -1, monKind]]) { for (let q = 0; q < 4; q++) moveSlide(a, fwx * s, fwz * s, MON[k].rad); vsBounds(a); a.flinchT = 0.2; }
    fxSparks(cx, 9, cz, 16, 18); fx('flash', cx, 9, cz, 0, 0, 0, 0.12, 3, 6); G.freeze = Math.max(G.freeze, 4); G.shake = Math.max(G.shake, 0.7); sfxAt('clang', 0.8, cx, cz); vsSay('¡CHOQUE!', -1);
    return;
  }
  m.cbN = state.t - m.cbT < 1.4 ? m.cbN + 1 : 1; m.cbT = state.t;
  const third = m.cbN >= 3, cut = vsCut(om, me);
  if (!hurtOther(o, dmg * tune.vsPunchMult * cut * (third ? 1.7 : 1), fwx, fwz, third ? 7 : 1.6, true)) return;
  if (third) { m.cbN = 0; vsStun(om, 0.45); fx('shock', om.x, 0.14, om.z, 0, 0, 0, 0.3, 1, 9); vsSay('¡COMBO!', me); }
}
function vsStomp(m, cx, cz, R) {
  if (!vsOn()) return;
  const o = opponentOf(m), om = o.M, me = 1 - o.idx, d = Math.hypot(om.x - cx, om.z - cz);
  if (d >= R + MON[o.kind].rad || om.dead || PL.round.endT) return;
  const stop = om.act === 'punch' && !om.hitDone, cut = vsCut(om, me);
  if (!hurtOther(o, tune.vsStompDamage * cut, om.x - cx, om.z - cz, 3.5, true)) return;
  om.squashT = 0.3;
  if (stop && vsStun(om, 0.4)) vsSay('¡FRENADO!', me);
}
// the special on the other monster: each one does something of its own besides the damage (a second, and what it leaves)
const VS_DPS = { fire: 13, steam: 12, lava: 11, drag: 10, shock: 13, ice: 10, sol: 7, tramite: 10, rebote: 0, llave: 8, propulsor: 11 };
function vsCone(m, test, dt, sp) {
  if (!vsOn()) return;
  const o = opponentOf(m), om = o.M, K = MK(), me = 1 - o.idx, own = K.own;
  if (!test(om.x, om.y + 8, om.z, MON[o.kind].rad + 1.5)) { om.chill = Math.max(0, om.chill - dt * 0.5); return; }
  sp = sp || K.special;
  const dx = m.x - om.x, dz = m.z - om.z, d = Math.hypot(dx, dz) || 1;
  const dps = own && VS_DPS[own] !== undefined ? VS_DPS[own] : VS_DPS[sp] || 8;
  if (dps && !hurtOther(o, dps * dt * heatOf(m), 0, 0, 0)) return;
  if (own === 'tramite') { if (om.muteT <= 0) vsSay('¡SIN PODER!', me); om.muteT = 2; om.breathing = om.charging = false; return; }   // paper: it can't use its special
  if (own === 'rebote') { if (m.vsHitT <= state.t) { m.vsHitT = state.t + 0.34; hurtOther(o, 5, -dx, -dz, 3, true); arc([m.mouth[0], m.mouth[1], m.mouth[2]], [om.x, om.y + 9, om.z]); } return; }   // the ball: a blow at a time, each a shove
  if (own === 'propulsor') { om.burnT = Math.max(om.burnT, 1); moveSlide(om, -dx / d * 7 * dt, -dz / d * 7 * dt, MON[o.kind].rad); vsBounds(om); return; }   // the exhaust pushes it away
  if (own === 'llave' && d < 11 && m.vsThrowT <= state.t) { // up close: caught and thrown over the shoulder
    m.vsThrowT = state.t + 2.6; hurtOther(o, 9, dx, dz, 15, true); vsStun(om, 0.5); om.squashT = 0.3; sfxAt('stomp', 0.9, om.x, om.z); vsSay('¡LLAVE!', me); return;
  }
  if (sp === 'ice') { // frost: it slows down, and long enough in it, it freezes solid
    om.slowT = 1.5; om.chill += dt;
    if (om.chill > 1.1 && om.y > -4) { om.chill = 0; if (vsStun(om, 1.3)) { om.frzT = 1.3; vsCut(om, me); vsSay('¡CONGELADO!', me); sfxAt('glass', 0.7, om.x, om.z); } }
  } else if (sp === 'drag') { if (d > 6) { moveSlide(om, dx / d * 11 * dt, dz / d * 11 * dt, MON[o.kind].rad); vsBounds(om); } }   // the tentacles reel it in
  else if (sp === 'lava' && !own) om.burnT = 2.5;                        // lava: it keeps burning a while (and its pools: vsPuddle)
  else if (sp === 'fire') om.burnT = Math.max(om.burnT, 1.5);
  else if (sp === 'steam') om.rage = Math.max(0, om.rage - 30 * dt);     // steam: it saps the other's fury
  else if (sp === 'shock' && vrng() < 0.08) { om.act = null; om.flinchT = 0.25; arc([m.mouth[0], m.mouth[1], m.mouth[2]], [om.x, om.y + 9, om.z]); }   // a jolt that interrupts
}
function vsPuddle(p) { // a pool of lava burns whoever stands in it, but not the golem
  if (!vsOn()) return;
  for (const q of PL.list) if (!MON[q.kind].puddles && q.M.y > -2 && Math.hypot(q.M.x - p.x, q.M.z - p.z) < p.r + 1) hurtOther(q, 1, 0, 0, 0);
}
function vsRam(m, cx, cz) {
  if (!vsOn()) return;
  const o = opponentOf(m), om = o.M;
  if (m.vsRamT > state.t) return;
  if (Math.hypot(om.x - cx, om.z - cz) < 4.5 + MON[o.kind].rad) { hurtOther(o, MK().own === 'home' ? 7 : 10, Math.sin(m.yaw), Math.cos(m.yaw), MK().own === 'home' ? 4 : 8, true); m.vsRamT = state.t + 1; sfx('punchHit', 1); }
}
function vsHome(m, cx, cz, fwx, fwz) { // the swing at the end of the run sends it flying
  if (!vsOn()) return;
  const o = opponentOf(m), om = o.M;
  if (Math.hypot(om.x - cx, om.z - cz) < 7 + MON[o.kind].rad && hurtOther(o, 12, fwx, fwz, 16, true)) { vsStun(om, 0.4); vsSay('¡JONRÓN!', 1 - o.idx); }
}
function vsRay(m, sx, sz, ux, uz, L, W) {
  if (!vsOn()) return;
  const o = opponentOf(m), om = o.M, vx = om.x - sx, vz = om.z - sz, t = vx * ux + vz * uz;
  if (t >= -2 && t <= L && Math.abs(vx * uz - vz * ux) <= W + MON[o.kind].rad) hurtOther(o, tune.vsRayDamage, ux, uz, 6, true);
}
// the lasting effects of the other's special, each step: stunned, slowed by frost, burning (returns how fast it can walk)
function vsEffects(m, dt) {
  if (!vsOn()) return 1;
  m.muteT = Math.max(0, m.muteT - dt); m.frzT = Math.max(0, m.frzT - dt);
  if (m.burnT > 0) { m.burnT -= dt; const p = PL.list.find(q => q.M === m); if (p) hurtOther(p, 3 * dt, 0, 0, 0); if (vrng() < 0.3) fx('fire', m.x + vspread(2), m.y + vrand(2, 10), m.z + vspread(2), 0, 3, 0, 0.4, 1.0, 0.3); }
  if (m.slowT > 0) { m.slowT -= dt; if (vrng() < 0.2) fx('glint', m.x + vspread(2), m.y + vrand(2, 12), m.z + vspread(2), 0, 1, 0, 0.6, 0.4, 0.2, 0.8, 0.95, 1); }
  if (m.stunT > 0) { m.stunT -= dt; return 0; }
  return m.slowT > 0 ? 0.45 : 1;
}
function vsCam(dt, turning) { // near the other monster the camera keeps it in view, a little to one side of our own back; a hand on the camera wins
  if (!vsOn()) return false;
  if (turning) M.camT = state.t + 1.5;
  const om = opponentOf(M).M, dx = om.x - M.x, dz = om.z - M.z, d = Math.hypot(dx, dz);
  if (d > 42 || M.dead || om.dead || M.camT > state.t) return false;
  cam.yaw += angDiff(cam.yaw, Math.atan2(dx, dz) + (d < 18 ? 0.8 : d < 28 ? 0.5 : 0.25)) * Math.min(1, dt * 2.6);
  return true;
}
function vsBodies() { // two bodies can't stand in the same place
  const [a, b] = PL.list, need = MON[a.kind].rad + MON[b.kind].rad + 0.6, dx = b.M.x - a.M.x, dz = b.M.z - a.M.z, d = Math.hypot(dx, dz);
  if (d >= need || a.M.dead || b.M.dead || a.M.y < -6 || b.M.y < -6) return;
  const ux = d > 0.01 ? dx / d : 1, uz = d > 0.01 ? dz / d : 0, k = (need - d) / 2;
  moveSlide(a.M, -ux * k, -uz * k, MON[a.kind].rad); moveSlide(b.M, ux * k, uz * k, MON[b.kind].rad); vsBounds(a.M); vsBounds(b.M);
}
// what each fighter carries now, in a word; and the arrow to the other one when it is out of sight
function vsTag(m) { return m.frzT > 0 ? 'CONGELADO' : m.stunT > 0 ? 'ATURDIDO' : m.muteT > 0 ? 'SIN PODER' : m.burnT > 0 ? 'ARDIENDO' : m.slowT > 0 ? 'LENTO' : m.cbN > 0 && state.t - m.cbT < 1.4 ? 'COMBO ' + m.cbN : ''; }
function rivalArrow(g, me, oth, x0, x1) {
  if (!me || !oth || oth.M.dead || state.ending) return;
  const dx = oth.M.x - me.M.x, dz = oth.M.z - me.M.z, d = Math.hypot(dx, dz), a = angDiff(me.cam.yaw === undefined ? cam.yaw : me.cam.yaw, Math.atan2(dx, dz));
  if (d < 10 || (Math.abs(a) < 0.55 && d < 45)) return;
  const front = Math.abs(a) < 0.55, right = a < 0, x = front ? (x0 + x1) / 2 : right ? x1 - 14 : x0 + 14, y = front ? 52 : 96;   // a negative turn is to the right
  g.fillStyle = PCOL[oth.idx]; g.beginPath();
  if (front) { g.moveTo(x, y - 6); g.lineTo(x - 5, y + 2); g.lineTo(x + 5, y + 2); } else { const s = right ? 1 : -1; g.moveTo(x + 7 * s, y); g.lineTo(x - 2 * s, y - 7); g.lineTo(x - 2 * s, y + 7); }
  g.closePath(); g.fill();
  text5(g, Math.round(d) + ' M', x, y + (front ? 5 : 11), PCOL[oth.idx], { align: 'center' });
}
function drawVsMsg(g) { const q = PL.msg; if (!q || q.t <= 0 || PL.mode !== 'vs') return; g.globalAlpha = clamp(q.t / 0.3, 0, 1); textFx(g, q.text, RW / 2, 84, q.i < 0 ? FX.white : bandsOf(PCOL[q.i]), { scale: 2, align: 'center' }); g.globalAlpha = 1; }
function vsRoundTick(dt) {
  const R = PL.round, st = state;
  if (st.ending) { HX.endT -= dt; if (HX.endT <= 0) { scene = 'results'; HX.screenT = uiT; } return; }
  if (R.endT > 0) { // between rounds: a pause, then both monsters back at full health, in what is left of the city
    R.endT -= dt;
    if (R.endT <= 0) {
      R.n++; R.t = 0; R.endT = 0;
      PL.list.forEach((p, i) => { const keepR = p.M; Object.assign(keepR, newMonster()); monKind = p.kind; keepR.hp = maxHp(); const S = arenaSpots(), o = S[1 - i]; keepR.x = keepR.px = S[i][0]; keepR.z = keepR.pz = S[i][1]; keepR.yaw = keepR.pyaw = p.cam.yaw = Math.atan2(o[0] - keepR.x, o[1] - keepR.z); keepR.riseAt = st.t; p.hx.hpShow = keepR.hp; });
      monKind = PL.kinds[0];
      showBanner('RONDA ' + R.n, 1.6, '#ffffff'); sfx('siren', 0.6);
    }
    return;
  }
  R.t += dt;
  const [a, b] = PL.list;
  let winner = -1;
  if (a.M.hp <= 0 || b.M.hp <= 0) winner = a.M.hp > 0 ? 0 : b.M.hp > 0 ? 1 : (a.M.hp >= b.M.hp ? 0 : 1);
  else if (R.t >= VS_ROUND) winner = a.M.hp / MON[a.kind].hp >= b.M.hp / MON[b.kind].hp ? 0 : 1;
  if (winner < 0) return;
  const loser = PL.list[1 - winner];
  if (loser.M.hp <= 0) { loser.M.dead = true; loser.M.deadT = 0; }
  R.wins[winner]++;
  sfx('roar', 1); G.shake = 1; rumble(1, 300);
  if (R.wins[winner] >= 2) {
    st.ending = 'win'; HX.endT = 2.6; R.winner = winner; R.keep = false;
    showBanner('¡GANA EL JUGADOR ' + (winner + 1) + '!', 2.6, PCOL[winner]); sfx('win');
    st.gained = MON[PL.list[winner].kind].name + ' GANA ' + R.wins[winner] + ' A ' + R.wins[1 - winner]; nivEnd(st);   // nivel.js
  } else { R.endT = 3; showBanner('¡RONDA PARA EL JUGADOR ' + (winner + 1) + '!', 2.6, PCOL[winner]); }
}

// ---- the end screens keep turning, both cameras ---------------------------------------------------------------------------------------
function endScreenTick2(dt) {
  for (const p of PL.list) { swapIn(p); cam.prev = cam.pos.slice(); cam.lprev = cam.look.slice(); cam.yaw += dt * 0.12; computeCamera(); swapOut(p); }
  swapIn(PL.list[0]); swapOut(PL.list[0]);
  fireVisuals(); updateParticles(dt); updateWrecks(dt); genteStep(dt);
}

// ---- drawing: both monsters posed once, then the city drawn twice, left half and right half ------------------------------------------
function renderSplit() {
  if (!renderer) return;
  syncBlocks(); syncDebris(); syncArmy(); syncProps(); syncStreet(); syncGente(); syncFlood();
  collectSprites(); challengeSprites(); poseBoss();
  const given = [];
  for (const p of PL.list) {
    swapIn(p);
    monster.root.visible = true;
    poseMonster(); drawBeam();
    const c = p.idx ? [0.4, 0.9, 1.0] : [1.0, 0.85, 0.3], bob = Math.sin(uiT * 4) * 0.4;   // a light of the player's colour over its head, to find it from the other half
    fxNow('glow', M.x, M.y + 21 + bob, M.z, 1.5, c[0], c[1], c[2], 1, 1.3); fxNow('glow', M.x, M.y + 19.6 + bob, M.z, 0.8, c[0], c[1], c[2], 1, 1.1);
    if (M.breathing && !M.charging) { const q = M.mouth, c = spLight(MK()); given.push([q[0], q[1], q[2], 15, c[0], c[1], c[2]]); }
    swapOut(p);
  }
  drawPuddles(); drawLamps();
  armyLights(given); bossLights(given); puddleLights(given);
  uploadLights(given);
  syncParticles();
  SHARED.uTime.value = uiT;
  const w = VIEWW / 2;   // each half of the whole picture (edge to edge on a sideways phone)
  renderShadows(worldScene, [0, 0, 26]);   // one shadow map over the whole city, for both halves
  styleBegin();
  PL.list.forEach((p, i) => {
    swapIn(p);
    placeCamera();
    camera.aspect = w / RH; camera.fov = tune.camFov + 10; camera.updateProjectionMatrix();
    styleViewport(i * w, 0, w, RH);
    if (typeof cityCut === 'function') cityCut(true, M);
    renderer.render(worldScene, camera);
    if (typeof cityCut === 'function') cityCut(false);
    swapOut(p);
  });
  styleViewportReset();
  styleEnd(camera);
  camera.aspect = VIEWW / RH; camera.fov = cam.fov = tune.camFov; camera.updateProjectionMatrix();
  swapIn(PL.list[0]); swapOut(PL.list[0]);
}
// together, in the middle: the clock and how much of the city is down; in the campaign, the level, its goal and the boss too
function drawTogether(g, w) {
  const st = state, duel = BOSS.on && !BOSS.dead, left = Math.max(0, tune.roundTime - clockT());
  panel5(g, w - 46, 2, 92, inCamp() ? 29 : 20);
  text5(g, duel ? (BOSS.b && BOSS.b.riv ? '¡PELEA!' : '¡JEFE!') : (inCamp() ? 'N' + (HX.lvl + 1) + ' ' : '') + fmtTime(left) + '  ' + Math.floor(st.city) + '%', w, 5, (duel || left < 30) && Math.floor(uiT * 4) % 2 ? COL.red : COL.white, { align: 'center' });
  bar5(g, w - 40, 13, 80, 5, st.city / 100, '#e0e0ff', '#222');
  if (inCamp()) { g.fillStyle = COL.yellow; g.fillRect(w - 40 + 1 + Math.round(78 * goalPct() / 100), 11, 1, 9); drawAlert(g, w, 22); }
  if (duel) drawBossBar(); else text5(g, String(st.score), w, RH - 24, COL.yellow, { align: 'center' });
  if (HX.combo.lv > 1 || HX.titan > 0) { panel5(g, w - 50, RH - 40, 100, 12); drawCombo(g, w - 46, RH - 37, 92); }   // emocion.js: one combo for both
  drawPeaks(g); const card = !duel && (drawMission(g, 146) || drawSorpresa(g, 146)); drawHint(g, card ? 126 : 154);   // misiones.js, sorpresas.js: for both
}
// the HUD for two: each half its own bars, the middle the clock and the city (together) or the rounds (VS)
function drawHud2() {
  const g = hud, st = state, vs = PL.mode === 'vs', w = RW / 2;
  PL.list.forEach((p, i) => {
    const m = p.M, x0 = i * w, K = MON[p.kind], mh = tune.monsterHp * K.hp * PERK.hp, px = i ? RW - 101 : 3, py = vs ? 3 : 25;
    panel5(g, px, py, 98, 34);
    text5(g, 'J' + (i + 1) + ' ' + K.tag, px + 3, py + 3, PCOL[i]);
    const y = py + 12, hf = m.hp / mh;
    bar5(g, px + 3, y, 92, 6, hf, hf > 0.5 ? COL.green : hf > 0.25 ? COL.yellow : COL.red);
    bar5(g, px + 3, y + 8, 44, 4, m.rage / 100, COL.orange);
    bar5(g, px + 51, y + 8, 44, 4, m.ray / 100, m.ray >= 100 && Math.floor(uiT * 5) % 2 ? '#ffffff' : K.beamHex);
    if (vs) { const s = vsTag(m); if (s) text5(g, s, i ? RW - 5 : 5, 40, COL.yellow, { align: i ? 'right' : 'left' }); }
    rivalArrow(g, p, PL.list[1 - i], x0, x0 + w); drawAimTwo(g, p, x0, x0 + w);   // misiones.js: what the mission asks for
    if (m.dead && !vs) text5(g, 'VUELVE EN ' + Math.max(0, Math.ceil(6 - m.deadT)), x0 + w / 2, 100, PCOL[i], { align: 'center', scale: 1 });
    const hurt = m.hurtFx || 0;
    if (hurt > 0) { g.fillStyle = 'rgba(255,30,10,' + clamp(hurt * 1.6, 0, 0.5).toFixed(2) + ')'; g.fillRect(x0, 0, w, 3); g.fillRect(x0, RH - 3, w, 3); g.fillRect(x0, 0, 3, RH); g.fillRect(x0 + w - 3, 0, 3, RH); m.hurtFx = Math.max(0, hurt - STEP); }
    if (st.t < 10) text5(g, TV.on ? (TV_PADS[i] ? 'CELULAR ' + (i + 1) : 'J' + (i + 1) + ': SIN CELULAR') : i === 0 ? (PADS.length >= 2 ? 'CONTROL 1' : 'WASD · F G H · T') : (PADS.length >= 1 ? 'CONTROL ' + (PADS.length >= 2 ? 2 : 1) : 'FLECHAS · K L O · I'), x0 + w / 2, RH - 12, COL.gray, { align: 'center' });
  });
  g.fillStyle = '#05020a'; g.fillRect(w - 1, 0, 2, RH);   // the line between the halves
  if (vs) {
    const R = PL.round;
    panel5(g, w - 34, 2, 68, 30);
    textFx(g, R.endT ? 'K.O.' : fmtTime(Math.max(0, VS_ROUND - R.t)), w, 5, R.endT ? FX.red : FX.white, { scale: 2, align: 'center' });
    for (let i = 0; i < 2; i++) for (let k = 0; k < 2; k++) { g.fillStyle = k < R.wins[i] ? PCOL[i] : 'rgba(255,255,255,0.2)'; g.fillRect(w + (i ? 6 + k * 8 : -12 - k * 8), 23, 6, 5); }
    text5(g, 'RONDA ' + R.n, w, 36, COL.gray, { align: 'center' });
  } else {
    drawTogether(g, w);
  }
  drawVsMsg(g);
  if (HX.banner) {
    const b = HX.banner, a = clamp(b.t / 0.4, 0, 1);
    g.globalAlpha = a; box5(g, 0, 60, RW, 16, veil(0.66)); text5(g, b.text, RW / 2, 65, b.color, { align: 'center' }); g.globalAlpha = 1;
  }
}

