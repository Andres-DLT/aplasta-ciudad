'use strict';
// Two players on one screen, split down the middle, for a TV: "2 JUGADORES" (together against the clock) and
// "VS" (monster against monster, best of three rounds, in the city).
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
function twoP() { return typeof mode !== 'undefined' && (mode === 'coop' || mode === 'vs'); }
function savePKinds() { try { localStorage.setItem(P2_KEY, JSON.stringify(PL.kinds)); } catch (e) { /* no storage */ } }

// ---- the inputs of each player, from the keyboard and the controllers ------------------------------------------------------
// each player gets the keys of one-player play (KeyW.., KeyJ punch, Space stomp, KeyK special, KeyL beam, arrows camera)
function playerPads() { const n = PADS.length; return n >= 2 ? [PADS[0], PADS[1]] : n === 1 ? [null, PADS[0]] : [null, null]; }
function buildInputs() {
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
    m.x = vs ? (i ? 30 : -30) : (i ? 14 : -10);
    const p = { idx: i, kind, R, M: m, cam: {}, hx: { hurtT: 0, hpShow: m.hp, flashT: 0, beam: null, introB: 0, trail: [] } };
    Object.assign(cam, { yaw: Math.PI, pitch: tune.camPitch, kick: 0, roll: 0 });
    cam.tx = m.x + Math.sin(cam.yaw) * 9; cam.ty = 9; cam.tz = m.z + Math.cos(cam.yaw) * 9;
    computeCamera(); cam.prev = cam.pos.slice(); cam.lprev = cam.look.slice();
    p.cam = Object.assign({}, cam);
    PL.list.push(p);
  }
  monKind = PL.kinds[0]; M = PL.list[0].M; monster = PL.list[0].R;
  Object.assign(cam, PL.list[0].cam);
  if (vs) PL.round = PL.round && PL.round.keep ? PL.round : { n: 1, wins: [0, 0], t: 0, endT: 0, msg: '' };
  PL.down = [0, 0];
}
// ---- one step with two players ------------------------------------------------------------------------------------------------
function updatePlay2(dt) {
  buildInputs();
  const L = PL.list;
  for (const p of L) { swapIn(p, true); playerPre(); swapOut(p); }
  if (G.freeze > 0) { G.freeze--; for (const p of L) { swapIn(p, true); playerFrozen(dt); swapOut(p); } updateParticles(dt * 0.25); return; }
  state.t += dt;
  for (const p of L) {
    swapIn(p, true);
    if (PL.mode !== 'vs' || !PL.round.endT) playerStep(dt);
    else { M.px = M.x; M.pz = M.z; updateCamera(dt); }
    if (M.dead && PL.mode === 'coop') respawnTick(p, dt);
    swapOut(p);
  }
  swapIn(L[0]);
  worldStep2(dt);
  swapOut(L[0]);
  aimAt(L[1]); streetTrample(); aimAt(L[0]);
}
// the world once for both: like worldStep, with the end of a round for two
function worldStep2(dt) {
  const st = state;
  updateFire(dt); fireVisuals(); settleColumns(); updateBuildings(dt);
  updateDebris(dt); updateParticles(dt); updatePuddles(dt); updatePower(dt);
  if (PL.mode !== 'vs') { updateArmy(dt); updateChallenge(dt); }
  aimAt(PL.list[0]);
  updateStreet(dt); settleColumns();
  scoring(dt);
  const glow = Math.min(1, burning.length / 45);
  applyTimeOfDay(nightStart ? 1 : Math.min(1, clockT() / tune.roundTime), glow);
  if (HX.blackT > 0) { HX.blackT -= dt; SHARED.uBlackAmt.value = Math.floor(HX.blackT * 12) % 2 ? 0.15 : 1; }
  else if (SHARED.uBlack.value.z > 0 && CITY.tower && CITY.tower.done) SHARED.uBlackAmt.value = 1;
  ambience(true, PL.list.some(p => p.M.breathing));
  if (PL.mode === 'vs') vsRoundTick(dt); else coopEnd(dt);
  st.city = Math.round(G.destroyed / CITY.total * 1000) / 10;
  st.hp = Math.round(PL.list[0].M.hp * 10) / 10; st.hp2 = Math.round(PL.list[1].M.hp * 10) / 10;
  st.combo = HX.combo.n; st.mult = comboMult();
  if (st.city > HX.lastCity + 0.4) HX.cityFlash = 0.35;
  HX.lastCity = st.city; HX.cityFlash = Math.max(0, HX.cityFlash - dt);
}
// together: a fallen monster comes back from the sea after a while; both down at once is the end
function respawnTick(p, dt) {
  const m = M;
  if (m.deadT > 6 && !state.ending) {
    const keep = { x: m.x };
    Object.assign(m, newMonster());
    m.x = clamp(keep.x, -40, 40); m.hp = maxHp() * 0.5; m.riseAt = state.t;
    showBanner('¡VUELVE EL JUGADOR ' + (p.idx + 1) + '!', 1.6, PCOL[p.idx]);
  }
}
function coopEnd(dt) {
  const st = state;
  st.city = Math.round(G.destroyed / CITY.total * 1000) / 10;
  if (!st.ending) {
    for (const p of PL.list) if (p.M.hp <= 0 && !p.M.dead) { p.M.dead = true; p.M.deadT = 0; sfx('lose'); G.shake = 1; showBanner('¡CAYÓ EL JUGADOR ' + (p.idx + 1) + '! VUELVE EN UN MOMENTO', 2, PCOL[p.idx]); }
    if (st.city >= tune.winPercent) { st.ending = 'win'; HX.endT = 2; sfx('win'); showBanner('¡CIUDAD ARRASADA!', 2, '#ffd34a'); }
    else if (PL.list.every(p => p.M.dead)) { st.ending = 'hp'; HX.endT = 1.6; sfx('lose'); }
    else if (st.t >= tune.roundTime) { st.ending = 'time'; HX.endT = 1; sfx('lose'); }
    if (st.ending) { st.gained = 'DESTRUYERON ' + Math.floor(st.city) + '% EN ' + fmtTime(Math.min(st.t, tune.roundTime)); HX.why = st.ending; saveBest(st.score); HX.best = readBest(); HX.place = addTop(st); }
  } else { HX.endT -= dt; if (HX.endT <= 0) { scene = st.ending === 'win' ? 'results' : 'over'; HX.screenT = uiT; } }
}

// ---- VS: monster against monster --------------------------------------------------------------------------------------------------
const VS_ROUND = 120;   // seconds a round lasts; at the end, the one with more health left wins it
function opponentOf(m) { return PL.list.find(p => p.M !== m); }
function vsOn() { return PL.n > 1 && PL.mode === 'vs'; }
// a blow lands on the other monster: its own armour, a flinch, a shove, a flash on its half of the screen
function hurtOther(o, dmg, kx, kz, push) {
  const om = o.M;
  if (om.dead || om.y < -6 || PL.round.endT) return;
  dmg *= MON[o.kind].armor;
  om.hp = Math.max(0, om.hp - dmg); om.hurtT = 0.3; om.hurtFx = dmg >= 5 ? 0.35 : 0.15;
  if (dmg >= 5) { om.flinchT = 0.35; G.freeze = Math.max(G.freeze, 3); sfx('hurt', 0.9); G.shake = Math.max(G.shake, 0.6); }
  else if (state.t - (om.lastHit || 0) > 0.12) { sfx('hit', 0.6); om.lastHit = state.t; }
  if (push) { const d = Math.hypot(kx, kz) || 1; moveSlide(om, kx / d * push, kz / d * push, MON[o.kind].rad); }
  fxSparks(om.x, om.y + 8, om.z, 6, 12);
  rumble(Math.min(1, dmg / 10), 80);
}
function vsPunch(m, cx, cz, rad, dmg, fwx, fwz) {
  if (!vsOn()) return;
  const o = opponentOf(m), om = o.M, d = Math.hypot(om.x - cx, om.z - cz);
  if (d < rad + MON[o.kind].rad + 1) hurtOther(o, dmg * tune.vsPunchMult, fwx, fwz, 2.5);
}
function vsStomp(m, cx, cz, R) {
  if (!vsOn()) return;
  const o = opponentOf(m), om = o.M, d = Math.hypot(om.x - cx, om.z - cz);
  if (d < R + MON[o.kind].rad) { hurtOther(o, tune.vsStompDamage, om.x - cx, om.z - cz, 3.5); om.squashT = 0.3; }
}
// the special on the other monster: each does something of its own besides the damage
function vsCone(m, test, dt, sp) {
  if (!vsOn()) return;
  const o = opponentOf(m), om = o.M;
  if (!test(om.x, om.y + 8, om.z, MON[o.kind].rad + 1.5)) return;
  sp = sp || MK().special;
  const dps = { fire: 9, steam: 10, lava: 8, drag: 5, shock: 11, ice: 6 }[sp] || 8;
  hurtOther(o, dps * dt, 0, 0, 0);
  if (sp === 'ice') om.slowT = 1.5;                                      // frost: it slows down
  else if (sp === 'drag') { const dx = m.x - om.x, dz = m.z - om.z, d = Math.hypot(dx, dz) || 1; if (d > 6) moveSlide(om, dx / d * 9 * dt, dz / d * 9 * dt, MON[o.kind].rad); }   // the tentacles reel it in
  else if (sp === 'lava') om.burnT = 2.5;                                // lava: it keeps burning a while
  else if (sp === 'steam') om.rage = Math.max(0, om.rage - 30 * dt);     // steam: it saps the other's fury
  else if (sp === 'shock' && vrng() < 0.08) { om.act = null; om.flinchT = 0.25; arc([m.mouth[0], m.mouth[1], m.mouth[2]], [om.x, om.y + 9, om.z]); }   // a jolt that interrupts
}
function vsRam(m, cx, cz) {
  if (!vsOn()) return;
  const o = opponentOf(m), om = o.M;
  if ((m.vsRamT || 0) > state.t) return;
  if (Math.hypot(om.x - cx, om.z - cz) < 4.5 + MON[o.kind].rad) { hurtOther(o, 12, Math.sin(m.yaw), Math.cos(m.yaw), 8); m.vsRamT = state.t + 0.6; sfx('punchHit', 1); }
}
function vsRay(m, sx, sz, ux, uz, L, W) {
  if (!vsOn()) return;
  const o = opponentOf(m), om = o.M, vx = om.x - sx, vz = om.z - sz, t = vx * ux + vz * uz;
  if (t >= -2 && t <= L && Math.abs(vx * uz - vz * ux) <= W + MON[o.kind].rad) hurtOther(o, tune.vsRayDamage, ux, uz, 6);
}
// the lasting effects of the other's special, each step: slowed by frost, burning from lava
function vsEffects(m, dt) {
  if (!vsOn()) return 1;
  if (m.burnT > 0) { m.burnT -= dt; const p = PL.list.find(q => q.M === m); if (p) hurtOther(p, 3 * dt, 0, 0, 0); if (vrng() < 0.3) fx('fire', m.x + vspread(2), m.y + vrand(2, 10), m.z + vspread(2), 0, 3, 0, 0.4, 1.0, 0.3); }
  if (m.slowT > 0) { m.slowT -= dt; if (vrng() < 0.2) fx('glint', m.x + vspread(2), m.y + vrand(2, 12), m.z + vspread(2), 0, 1, 0, 0.6, 0.4, 0.2, 0.8, 0.95, 1); return 0.45; }
  return 1;
}
function vsRoundTick(dt) {
  const R = PL.round, st = state;
  if (st.ending) { HX.endT -= dt; if (HX.endT <= 0) { scene = 'results'; HX.screenT = uiT; } return; }
  if (R.endT > 0) { // between rounds: a pause, then both monsters back at full health, in what is left of the city
    R.endT -= dt;
    if (R.endT <= 0) {
      R.n++; R.t = 0; R.endT = 0;
      PL.list.forEach((p, i) => { const keepR = p.M; Object.assign(keepR, newMonster()); monKind = p.kind; keepR.hp = maxHp(); keepR.x = i ? 30 : -30; keepR.riseAt = st.t; p.hx.hpShow = keepR.hp; });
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
    st.gained = MON[PL.list[winner].kind].name + ' GANA ' + R.wins[winner] + ' A ' + R.wins[1 - winner];
  } else { R.endT = 3; showBanner('¡RONDA PARA EL JUGADOR ' + (winner + 1) + '!', 2.6, PCOL[winner]); }
}

// ---- the end screens keep turning, both cameras ---------------------------------------------------------------------------------------
function endScreenTick2(dt) {
  for (const p of PL.list) { swapIn(p); cam.prev = cam.pos.slice(); cam.lprev = cam.look.slice(); cam.yaw += dt * 0.12; computeCamera(); swapOut(p); }
  swapIn(PL.list[0]); swapOut(PL.list[0]);
  fireVisuals(); updateParticles(dt); updateWrecks(dt);
}

// ---- drawing: both monsters posed once, then the city drawn twice, left half and right half ------------------------------------------
function renderSplit() {
  if (!renderer) return;
  syncBlocks(); syncDebris(); syncArmy(); syncProps(); syncStreet();
  collectSprites(); challengeSprites();
  const given = [];
  for (const p of PL.list) {
    swapIn(p);
    monster.root.visible = true;
    poseMonster(); drawBeam();
    const c = p.idx ? [0.4, 0.9, 1.0] : [1.0, 0.85, 0.3], bob = Math.sin(uiT * 4) * 0.4;   // a light of the player's colour over its head, to find it from the other half
    fxNow('glow', M.x, M.y + 21 + bob, M.z, 1.5, c[0], c[1], c[2], 1, 1.3); fxNow('glow', M.x, M.y + 19.6 + bob, M.z, 0.8, c[0], c[1], c[2], 1, 1.1);
    if (M.breathing && !M.charging) { const q = M.mouth, c = MK().special === 'fire' || MK().special === 'lava' ? [1.6, 0.78, 0.25] : MK().beam.map(v => v * 1.4); given.push([q[0], q[1], q[2], 15, c[0], c[1], c[2]]); }
    swapOut(p);
  }
  drawPuddles(); drawLamps();
  armyLights(given); bossLights(given); puddleLights(given);
  uploadLights(given);
  syncParticles();
  SHARED.uTime.value = uiT;
  const w = RW / 2;
  renderer.setScissorTest(true);
  PL.list.forEach((p, i) => {
    swapIn(p);
    placeCamera();
    camera.aspect = w / RH; camera.fov = tune.camFov + 10; camera.updateProjectionMatrix();
    renderer.setScissor(i * w, 0, w, RH); renderer.setViewport(i * w, 0, w, RH);
    renderer.render(worldScene, camera);
    swapOut(p);
  });
  renderer.setScissorTest(false); renderer.setViewport(0, 0, RW, RH);
  camera.aspect = RW / RH; camera.fov = cam.fov = tune.camFov; camera.updateProjectionMatrix();
  swapIn(PL.list[0]); swapOut(PL.list[0]);
}
// the HUD for two: each half its own bars, the middle the clock and the city (together) or the rounds (VS)
function drawHud2() {
  const g = hud, st = state, vs = PL.mode === 'vs', w = RW / 2;
  PL.list.forEach((p, i) => {
    const m = p.M, x0 = i * w, K = MON[p.kind], mh = tune.monsterHp * K.hp, px = i ? RW - 101 : 3, py = vs ? 3 : 25;
    panel5(g, px, py, 98, 34);
    text5(g, 'J' + (i + 1) + ' ' + K.tag, px + 3, py + 3, PCOL[i]);
    const y = py + 12, hf = m.hp / mh;
    bar5(g, px + 3, y, 92, 6, hf, hf > 0.5 ? COL.green : hf > 0.25 ? COL.yellow : COL.red);
    bar5(g, px + 3, y + 8, 44, 4, m.rage / 100, COL.orange);
    bar5(g, px + 51, y + 8, 44, 4, m.ray / 100, m.ray >= 100 && Math.floor(uiT * 5) % 2 ? '#ffffff' : K.beamHex);
    if (m.dead && !vs) text5(g, 'VUELVE EN ' + Math.max(0, Math.ceil(6 - m.deadT)), x0 + w / 2, 100, PCOL[i], { align: 'center', scale: 1 });
    const hurt = m.hurtFx || 0;
    if (hurt > 0) { g.fillStyle = 'rgba(255,30,10,' + clamp(hurt * 1.6, 0, 0.5).toFixed(2) + ')'; g.fillRect(x0, 0, w, 3); g.fillRect(x0, RH - 3, w, 3); g.fillRect(x0, 0, 3, RH); g.fillRect(x0 + w - 3, 0, 3, RH); m.hurtFx = Math.max(0, hurt - STEP); }
    if (st.t < 10) text5(g, i === 0 ? (PADS.length >= 2 ? 'CONTROL 1' : 'WASD · F G H · T') : (PADS.length >= 1 ? 'CONTROL ' + (PADS.length >= 2 ? 2 : 1) : 'FLECHAS · K L O · I'), x0 + w / 2, RH - 12, COL.gray, { align: 'center' });
  });
  g.fillStyle = '#05020a'; g.fillRect(w - 1, 0, 2, RH);   // the line between the halves
  if (vs) {
    const R = PL.round;
    panel5(g, w - 34, 2, 68, 30);
    textFx(g, R.endT ? 'K.O.' : fmtTime(Math.max(0, VS_ROUND - R.t)), w, 5, R.endT ? FX.red : FX.white, { scale: 2, align: 'center' });
    for (let i = 0; i < 2; i++) for (let k = 0; k < 2; k++) { g.fillStyle = k < R.wins[i] ? PCOL[i] : 'rgba(255,255,255,0.2)'; g.fillRect(w + (i ? 6 + k * 8 : -12 - k * 8), 23, 6, 5); }
    text5(g, 'RONDA ' + R.n, w, 36, COL.gray, { align: 'center' });
  } else {
    panel5(g, w - 46, 2, 92, 20);
    const left = Math.max(0, tune.roundTime - st.t);
    text5(g, fmtTime(left) + '  ' + Math.floor(st.city) + '%', w, 5, left < 30 && Math.floor(uiT * 4) % 2 ? COL.red : COL.white, { align: 'center' });
    bar5(g, w - 40, 13, 80, 5, st.city / 100, '#e0e0ff', '#222');
    text5(g, String(st.score), w, RH - 24, COL.yellow, { align: 'center' });
  }
  if (HX.banner) {
    const b = HX.banner, a = clamp(b.t / 0.4, 0, 1);
    g.globalAlpha = a; box5(g, 0, 60, RW, 16, 'rgba(8,4,16,0.66)'); text5(g, b.text, RW / 2, 65, b.color, { align: 'center' }); g.globalAlpha = 1;
  }
}

// ---- the menu for two: each player picks a monster with its own keys --------------------------------------------------------------
function titleInput2() {
  buildInputs();
  for (let i = 0; i < 2; i++) {
    const h = PL.inp[i].h;
    const d = h.has('KeyS') ? 1 : h.has('KeyW') ? -1 : 0;
    if (d) { PL.kinds[i] = MON_ORDER[(MON_ORDER.indexOf(PL.kinds[i]) + d + MON_ORDER.length) % MON_ORDER.length]; savePKinds(); monPickT = uiT; sfx('roar', 0.3); if (i === 0) { monKind = PL.kinds[0]; reset(); } return true; }
  }
  return false;
}
function drawTitle2(g) {
  const vs = PL.mode === 'vs';
  panel5(g, 8, 109, 368, 82);
  for (let i = 0; i < 2; i++) {
    const x = i ? 196 : 12, K = MON[PL.kinds[i]];
    text5(g, 'JUGADOR ' + (i + 1), x + 4, 114, PCOL[i]);
    textFx(g, K.tag, x + 4, 124, i ? FX.white : FX.gold, { scale: 2 });
    text5(g, 'K: ' + K.spName, x + 4, 142, COL.orange);
    text5(g, i === 0 ? (PADS.length >= 2 ? 'CRUCETA ↑↓' : 'W S: CAMBIAR') : (PADS.length >= 1 ? 'CRUCETA ↑↓' : '↑ ↓: CAMBIAR'), x + 4, 152, COL.gray);
    const keys = i === 0 ? (PADS.length >= 2 ? 'CONTROL 1' : 'WASD  F GOLPE  G PISOTÓN  H ' + K.spName.slice(0, 6) + '  T RAYO') : (PADS.length >= 1 ? 'CONTROL ' + (PADS.length >= 2 ? 2 : 1) : 'FLECHAS  K GOLPE  L PISOTÓN  O ESP.  I RAYO');
    wrap5(keys, 100).forEach((l, k) => text5(g, l, x + 4, 164 + k * 9, COL.white));
    const px = x + 112, py = 113, pw = 62, ph = 74;
    g.clearRect(px, py, pw, ph);
    const k0 = monKind; monKind = PL.kinds[i]; drawMonsterPreview(px, py, pw, ph); monKind = k0;
  }
}
