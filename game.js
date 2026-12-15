'use strict';
// Aplasta Ciudad: the monster, the round, the camera, the HUD and the screens.
// The look is ps1.js, the city city.js, the army army.js; index.html keeps the test hooks.

const HX = { acted: false, endT: 0, best: 0, why: '', banner: null, popups: [], combo: { n: 0, t: 0 }, hurtT: 0, blackT: 0, lastCrash: -9, lastHit: -9, lastGlass: -9 };
let M = null, worldReady = false, worldScene = null, camera = null, monster = null;
const cam = { yaw: Math.PI, pitch: 0.42, tx: 0, ty: 9, tz: 86, pos: [0, 20, 120], prev: [0, 20, 120], look: [0, 8, 86], lprev: [0, 8, 86], shx: 0, shy: 0, shz: 0, fov: 0 };
let uiT = 0, calm = false; // calm: the camera shakes a quarter as much (V)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease3 = u => 1 - Math.pow(1 - clamp(u, 0, 1), 3);
const BEST_KEY = 'aplasta-ciudad-best';

function logEvent(e) { events.push(e); if (events.length > 120) events.shift(); }
function fmtTime(s) { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
function readBest() { try { return Number(localStorage.getItem(BEST_KEY)) || 0; } catch (e) { return 0; } }
function saveBest(v) { try { if (v > readBest()) localStorage.setItem(BEST_KEY, String(v)); } catch (e) { /* no storage */ } }
// the five best rounds: points, how much of the city fell, which city, the day
const TOP_KEY = 'aplasta-ciudad-top5';
const MES = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'];
function readTop() {
  try { const a = JSON.parse(localStorage.getItem(TOP_KEY) || '[]'); return Array.isArray(a) ? a.filter(r => r && typeof r.s === 'number').slice(0, 5) : []; } catch (e) { return []; }
}
function addTop(st) { // returns the place this round took (1..5), or 0
  const d = new Date(), day = d.getDate() + ' ' + MES[d.getMonth()];
  const top = readTop(), row = { s: st.score, p: Math.floor(st.city), c: cityNum, d: day, w: st.ending === 'win' ? 1 : 0 };
  if (st.score <= 0) return 0;
  top.push(row); top.sort((a, b) => b.s - a.s);
  const place = top.indexOf(row) + 1;
  try { localStorage.setItem(TOP_KEY, JSON.stringify(top.slice(0, 5))); } catch (e) { return 0; }
  return place <= 5 ? place : 0;
}

// ---- the world, built once ----------------------------------------------------------------------------------------
function initWorld() {
  worldScene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(60, RW / RH, 0.5, 520);
  worldScene.add(makeSky());
  buildCityOnce(worldScene);
  monster = makeMonster();
  worldScene.add(monster.root);
  initArmy(worldScene);
  worldReady = true;
}
function newMonster() {
  return { x: 0, z: 86, y: -18, yaw: Math.PI, vx: 0, vz: 0, hp: tune.monsterHp, rage: tune.rageStart, act: null, actT: 0, arm: 0, hitDone: false, stompCd: 0,
    bufJ: 0, bufS: 0, breathing: false, aim: tune.breathPitch, phase: 0, speed: 0, hurtT: 0, dead: false, deadT: 0, px: 0, pz: 0, pyaw: Math.PI, splash: 0, empty: false, wasBreathing: false };
}

// ---- sound: all synthesised, all guarded (tests may inject their own audio context) --------------------------------------
function noiseBuf() {
  if (!audio.noise) {
    const ac = audio.ac, n = Math.floor(ac.sampleRate * 1), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
    let s = 12345;
    for (let i = 0; i < n; i++) { s = (s * 1664525 + 1013904223) | 0; d[i] = ((s >>> 8) / 8388608) - 1; }
    audio.noise = b;
  }
  return audio.noise;
}
function noiseBurst(dur, vol, lp, hp) {
  const ac = audio.ac, t = ac.currentTime, src = ac.createBufferSource(), g = ac.createGain();
  src.buffer = noiseBuf();
  let node = src;
  if (lp) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; node.connect(f); node = f; }
  if (hp) { const f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp; node.connect(f); node = f; }
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  node.connect(g).connect(audio.out); src.start(t); src.stop(t + dur);
}
function thump(f0, f1, dur, vol) {
  const ac = audio.ac, t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
  o.type = 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(10, f1), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(audio.out); o.start(t); o.stop(t + dur);
}
function sfx(name, v) {
  if (!audio || muted) return;
  v = v === undefined ? 1 : v;
  try {
    switch (name) {
      case 'swing': noiseBurst(0.14, 0.18 * v, 1800, 300); break;
      case 'punchHit': thump(150, 45, 0.28, 0.55 * v); noiseBurst(0.35, 0.4 * v, 1000); break;
      case 'stomp': thump(95, 26, 0.55, 0.9 * v); noiseBurst(0.6, 0.45 * v, 520); break;
      case 'crash': noiseBurst(0.45, 0.4 * v, 1300); break;
      case 'glass': noiseBurst(0.3, 0.25 * v, 0, 3500); tone(2600, 0.07, 'square', 0.05 * v); break;
      case 'boom': thump(75, 22, 0.8, 0.95 * v); noiseBurst(0.9, 0.7 * v, 700); break;
      case 'shot': tone(820 + 200 * Math.random(), 0.05, 'square', 0.07 * v); break;
      case 'shell': thump(120, 55, 0.3, 0.5 * v); break;
      case 'beep': tone(880, 0.09, 'square', 0.1 * v); break;
      case 'hurt': thump(220, 80, 0.25, 0.6 * v); break;
      case 'hit': tone(240, 0.04, 'square', 0.06 * v); break;
      case 'empty': tone(190, 0.1, 'square', 0.1 * v); break;
      case 'roar': thump(110, 55, 1.0, 0.8 * v); noiseBurst(1.1, 0.5 * v, 900); tone(70, 0.9, 'sawtooth', 0.2 * v); break;
      case 'win': [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.25, 'square', 0.12), i * 130)); break;
      case 'lose': [330, 262, 196, 130].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'sawtooth', 0.14), i * 190)); break;
      default: break;
    }
  } catch (e) { /* a sound never stops the game */ }
}
// the siren over the empty city, and the flame's roar, are two long sounds that follow the game
function ensureAmbience() {
  if (!audio || audio.amb) return;
  try {
    const ac = audio.ac;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'triangle'; o.frequency.value = 600; g.gain.value = 0; o.connect(g).connect(audio.out); o.start();
    const src = ac.createBufferSource(), f = ac.createBiquadFilter(), bg = ac.createGain();
    src.buffer = noiseBuf(); src.loop = true; f.type = 'lowpass'; f.frequency.value = 700; bg.gain.value = 0;
    src.connect(f); f.connect(bg); bg.connect(audio.out); src.start();
    audio.amb = { o, g, bg };
  } catch (e) { audio.amb = {}; }
}
function ambience(playing, breathing) {
  if (!audio || !audio.amb || !audio.amb.g) return;
  try {
    const t = audio.ac.currentTime;
    audio.amb.o.frequency.setValueAtTime(560 + 220 * Math.sin(uiT * 2.4), t);
    audio.amb.g.gain.setValueAtTime(playing ? 0.018 : 0, t);
    audio.amb.bg.gain.setValueAtTime(breathing ? 0.35 : 0, t);
  } catch (e) { /* ignore */ }
}

// ---- messages, points, hits on the monster ----------------------------------------------------------------------------
function toggleCalm() { calm = !calm; showBanner(calm ? 'CÁMARA TRANQUILA' : 'CÁMARA CON TEMBLOR', 1.2, '#ffffff'); }
function showBanner(text, secs, color) { HX.banner = { text, t: secs, max: secs, color: color || '#ffffff' }; }
function comboMult() { return Math.min(tune.comboMax, 1 + Math.floor(HX.combo.n / tune.comboStep)); }
function addPopup(x, y, z, val, mult, label) {
  const last = HX.popups[HX.popups.length - 1];
  if (!label && last && !last.label && last.age < 0.35 && Math.hypot(last.x - x, last.z - z) < 16) { last.val += val; last.mult = mult; last.age = 0; return; }
  HX.popups.push({ x, y, z, val, mult, age: 0, label: label || '' });
  if (HX.popups.length > 14) HX.popups.shift();
}
function award(pts, x, y, z, cause, kind) { // points for something the monster did, at the combo's multiplier
  if (kind) state.dn[kind] = (state.dn[kind] || 0) + 1;
  HX.combo.n += 1; HX.combo.t = tune.comboWindow;
  const mult = comboMult(), v = Math.round(pts * mult);
  state.score += v;
  addPopup(x, y, z, v, mult);
  logEvent({ kind: 'loop', step: 'result' }); logEvent({ kind: 'loop', step: 'reward' });
}
function hurtMonster(a, why) {
  if (M.dead || state.ending === 'win') return;
  M.hp = Math.max(0, M.hp - a);
  HX.hurtT = a >= 5 ? 0.35 : 0.12; M.hurtT = Math.max(M.hurtT, 0.25);
  if (a >= 5) { G.shake = Math.max(G.shake, 0.75); sfx('hurt', 0.9); G.freeze = Math.max(G.freeze, 3); }
  else if (state.t - HX.lastHit > 0.12) { sfx('hit', 0.5); HX.lastHit = state.t; }
}

// ---- the run -----------------------------------------------------------------------------------------------------------------
function resetRun() {
  if (!worldReady) initWorld();
  M = newMonster();
  resetCity(); resetArmy();
  HX.banner = null; HX.popups.length = 0; HX.combo.n = 0; HX.combo.t = 0; HX.hurtT = 0; HX.blackT = 0;
  cam.yaw = Math.PI; cam.pitch = tune.camPitch; cam.tx = M.x + Math.sin(cam.yaw) * 9; cam.ty = 9; cam.tz = M.z + Math.cos(cam.yaw) * 9;
  computeCamera(); cam.prev = cam.pos.slice(); cam.lprev = cam.look.slice();
  SHARED.uBlackAmt.value = 0;
  applyTimeOfDay(0, 0);
}
function newState() { // what tests read: small, plain and JSON-safe
  HX.acted = false; HX.endT = 0; HX.why = ''; HX.best = readBest(); HX.place = 0;
  return { t: 0, score: 0, gained: '', hp: tune.monsterHp, rage: tune.rageStart, city: 0, margin: 1, beat: 'show', ending: '', combo: 0, mult: 1, wave: 0, fire: 0,
    dn: { s: 0, t: 0, h: 0, f: 0 } }; // dn: soldiers, tanks, helicopters, fuel tanks brought down
}

// ---- input to the monster ------------------------------------------------------------------------------------------------
function control(dt, ctl) {
  const m = M;
  let ix = 0, iz = 0;
  if (ctl) { ix = (down.has('KeyD') ? 1 : 0) - (down.has('KeyA') ? 1 : 0); iz = (down.has('KeyW') ? 1 : 0) - (down.has('KeyS') ? 1 : 0); }
  const sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw);
  let wx = sy * iz - cy * ix, wz = cy * iz + sy * ix;
  const len = Math.hypot(wx, wz), busy = m.act !== null;
  const cap = tune.walkSpeed * (busy ? 0.25 : m.breathing ? 0.6 : 1);
  let tvx = 0, tvz = 0;
  if (len > 0) {
    wx /= len; wz /= len;
    const want = Math.atan2(wx, wz), turn = tune.turnRate * dt * (busy ? 0.4 : 1);
    m.yaw += clamp(angDiff(m.yaw, want), -turn, turn);
    const align = Math.max(0.25, Math.cos(angDiff(m.yaw, want)));
    tvx = wx * cap * align; tvz = wz * cap * align;
  }
  const ac = 75 * dt;
  m.vx += clamp(tvx - m.vx, -ac, ac); m.vz += clamp(tvz - m.vz, -ac, ac);
  const ox = m.x, oz = m.z;
  if (!moveSlide(m, m.vx * dt, m.vz * dt, 2.6)) { m.vx *= 0.3; m.vz *= 0.3; }
  m.x = clamp(m.x, -74, 74); m.z = clamp(m.z, -52, 104);
  m.speed = Math.hypot(m.x - ox, m.z - oz) / dt;
  m.phase += m.speed * dt * 0.5;
}
function startPunch() {
  M.act = 'punch'; M.actT = 0; M.hitDone = false; M.arm ^= 1; M.bufJ = 0;
  HX.acted = true; logEvent({ kind: 'loop', step: 'act' }); sfx('swing');
}
function startStomp() {
  M.act = 'stomp'; M.actT = 0; M.hitDone = false; M.bufS = 0; M.stompCd = tune.stompCooldown;
  HX.acted = true; logEvent({ kind: 'loop', step: 'act' });
}
function doPunch() {
  const m = M, fx = Math.sin(m.yaw), fz = Math.cos(m.yaw);
  const cx = m.x + fx * tune.punchReach, cz = m.z + fz * tune.punchReach, cy = tune.punchHeight;
  const before = G.destroyed;
  hitBlocks(cx, cy, cz, tune.punchRadius, tune.punchDamage, { cause: 'punch', dx: fx, dz: fz, speed: 17 });
  const n = meleeArmy(cx, cz, tune.punchRadius + 1.2, fx, fz, 'punch');
  const dk = G.destroyed - before;
  if (dk > 0 || n > 0) {
    G.shake = Math.max(G.shake, 0.3 + Math.min(0.4, dk * 0.02));
    if (dk > 3 || n > 0) G.freeze = Math.max(G.freeze, Math.round(tune.hitPause * 60));
    sfx('punchHit', 0.8);
    for (let k = 0; k < 4; k++) puffDust(cx, cy - 1, cz, 1.3);
  } else { G.shake = Math.max(G.shake, 0.08); }
}
function doStomp() {
  const m = M, fx = Math.sin(m.yaw), fz = Math.cos(m.yaw);
  const cx = m.x + fx * 3, cz = m.z + fz * 3;
  hitBlocks(cx, 0, cz, tune.stompRadius, tune.stompDamage, { cause: 'stomp', disc: true, maxY: tune.stompMaxHeight, radial: true, speed: 13 });
  meleeArmy(cx, cz, tune.stompRadius, 0, 0, 'stomp');
  G.shake = Math.max(G.shake, 0.9); G.freeze = Math.max(G.freeze, Math.round(tune.hitPause * 60 * 1.5));
  sfx('stomp');
  // a ring of dust running out over the ground
  const R = tune.stompRadius;
  for (let k = 0; k < 30; k++) {
    const a = k / 30 * 6.283 + rng() * 0.2, sp = R / 0.5 * (0.7 + 0.5 * rng());
    puff(0, cx + Math.cos(a) * 2, 0.8, cz + Math.sin(a) * 2, Math.cos(a) * sp, 1 + rng() * 2, Math.sin(a) * sp, 0.55 + rng() * 0.4, 1.4, 4.2, 0.62, 0.52, 0.46, 0, 2.2);
  }
  for (let k = 0; k < 10; k++) puff(2, cx, 0.5, cz, (rng() - 0.5) * 20, 5 + rng() * 9, (rng() - 0.5) * 20, 0.7, 0.4, 0.2, 0.8, 0.7, 0.55, -26, 0.1);
}
function breath(dt, ctl) {
  const m = M;
  const want = ctl && down.has('KeyK') && m.act === null && state.t > 0.5;
  if (want && m.rage > 0.5) {
    if (!m.wasBreathing) { HX.acted = true; logEvent({ kind: 'loop', step: 'act' }); }
    m.breathing = true; m.wasBreathing = true;
    m.rage = Math.max(0, m.rage - tune.breathCost * dt);
    const fx = Math.sin(m.yaw), fz = Math.cos(m.yaw);
    const mx = m.x + fx * 4.4, my = m.y + 15.0, mz = m.z + fz * 4.4;
    // aim: up at a helicopter in front of the monster, otherwise down at the roofs
    let pitch = tune.breathPitch, best = 1e9, chase = false;
    for (const h of ARMY.helis) {
      const dx = h.x - mx, dz = h.z - mz, hd = Math.hypot(dx, dz), a = Math.abs(angDiff(m.yaw, Math.atan2(dx, dz)));
      if ((a < 1.4 || hd < 6) && Math.hypot(hd, h.y - my) < tune.breathRange * 1.5 && hd < best) { best = hd; chase = true; pitch = clamp(Math.atan2(h.y - my, Math.max(hd, 0.5)), -0.3, 1.3); }
    }
    m.aim += (pitch - m.aim) * Math.min(1, dt * (chase ? 12 : 5));
    const cp = Math.cos(m.aim), dx = cp * fx, dy = Math.sin(m.aim), dz = cp * fz;
    for (let k = 0; k < 3; k++) {
      const sp = 20 + rng() * 7, sx = (rng() - 0.5) * 3, sy = (rng() - 0.5) * 3, sz = (rng() - 0.5) * 3;
      puff(1, mx + (rng() - 0.5) * 0.8, my + (rng() - 0.5) * 0.6, mz + (rng() - 0.5) * 0.8, dx * sp + sx, dy * sp + sy, dz * sp + sz, 0.5 + rng() * 0.25, 1.1, 3.4, 1.0, 0.5 + rng() * 0.35, 0.08, 1.5, 1.0);
    }
    if (rng() < 0.3) puff(0, mx + dx * 8, my + dy * 8, mz + dz * 8, dx * 6, 2 + rng() * 2, dz * 6, 1.2, 1.5, 4, 0.25, 0.2, 0.2, 1, 0.5);
    flameArmy(mx, my, mz, dx, dy, dz, tune.breathRange, tune.breathAngle, dt);
    // heat on the blocks in the cone: wood catches, glass shatters
    const cosA = Math.cos(tune.breathAngle), R2 = tune.breathRange * tune.breathRange;
    G.curCause = 'fire';
    for (const bl of CITY.blocks) {
      if (!bl.alive) continue;
      const vx = bl.x - mx, vy = bl.y - my, vz = bl.z - mz, d2 = vx * vx + vy * vy + vz * vz;
      let inCone = false;
      if (d2 < R2 && d2 > 0.01) { const d = Math.sqrt(d2); inCone = (vx * dx + vy * dy + vz * dz) / d >= cosA - 0.08; }
      if (inCone) {
        if (bl.mat === 1) { bl.heat += dt; if (bl.heat > 0.12) ignite(bl); }
        else if (bl.mat === 3) { bl.heat += dt; if (bl.heat > tune.breathGlassTime) killBlock(bl, 'fire', fx, fz, 5, 0); }
        else if (rng() < 0.015) darken(bl, 0.96);
      } else if (bl.heat > 0) bl.heat = Math.max(0, bl.heat - dt * 0.8);
    }
    settleColumns();
  } else {
    if (want && !m.empty) { sfx('empty'); showBanner('SIN FURIA: GOLPEA Y PISA PARA RECARGAR', 1.6, '#ff8a3a'); }
    m.empty = want;
    m.breathing = false; m.wasBreathing = false;
    for (const bl of CITY.blocks) if (bl.heat > 0) bl.heat = Math.max(0, bl.heat - dt * 0.8);
    m.aim += (tune.breathPitch - m.aim) * Math.min(1, dt * 5);
  }
}

// ---- buildings, score, the end ----------------------------------------------------------------------------------------------
function onBuildingDown(b) {
  const mine = PLAYER_CAUSES[b.lastCause] === 1;
  if (mine) {
    const heal = Math.min(tune.healMax, tune.healBase + tune.healPerBlock * b.total);
    M.hp = Math.min(tune.monsterHp, M.hp + heal * tune.monsterHp / 100);
    const bonus = Math.round(tune.buildingBonus * b.total * comboMult());
    state.score += bonus;
    addPopup(b.cx, b.ny * BS + 2, b.cz, bonus, comboMult(), '+VIDA');
    logEvent({ kind: 'loop', step: 'reward' });
  }
  if (b.main) {
    HX.blackT = 0.9; SHARED.uBlack.value.set(b.cx, b.cz, 56); G.shake = 1;
    showBanner('¡CAYÓ LA TORRE DEL PUERTO! SE APAGAN LAS LUCES', 3.4, '#ffd34a');
    sfx('boom', 1);
  }
}
function updateBuildings(dt) {
  for (const b of CITY.buildings) {
    if (b.done) continue;
    if (b.alive === 0) { b.done = true; onBuildingDown(b); continue; }
    if (b.crumble >= 0) {
      b.crumble -= dt;
      if (b.crumble <= 0) {
        b.crumble = -1; G.curCause = 'crumble';
        for (const bl of b.blocks) if (bl.alive) killBlock(bl, 'crumble', (rng() - 0.5) * 2, (rng() - 0.5) * 2, 3, rng() * 0.5);
      }
    } else if (b.alive <= b.total * tune.crumbleFrac) b.crumble = tune.crumbleDelay;
  }
}
function scoring(dt) {
  if (G.accKilled > 0 || G.accEnemies > 0) {
    if (G.accBlocks > 0) {
      HX.combo.n += G.accBlocks; HX.combo.t = tune.comboWindow;
      const mult = comboMult(), pts = Math.round(G.accPts * mult);
      state.score += pts;
      addPopup(G.accX / G.accKilled, G.accY / G.accKilled + 2, G.accZ / G.accKilled, pts, mult);
      M.rage = Math.min(100, M.rage + G.accRage * tune.rageGain);
      logEvent({ kind: 'loop', step: 'reward' });
    }
    logEvent({ kind: 'loop', step: 'result' });
    if (state.t - HX.lastCrash > 0.09) { sfx('crash', Math.min(1, 0.35 + G.accKilled / 14)); HX.lastCrash = state.t; }
    if (G.accGlass > 0 && state.t - HX.lastGlass > 0.1) { sfx('glass', Math.min(1, 0.4 + G.accGlass / 8)); HX.lastGlass = state.t; }
  }
  G.accBlocks = G.accPts = G.accRage = G.accKilled = G.accGlass = G.accEnemies = 0; G.accX = G.accY = G.accZ = 0;
  if (HX.combo.t > 0) { HX.combo.t -= dt; if (HX.combo.t <= 0) HX.combo.n = 0; }
  for (let i = HX.popups.length - 1; i >= 0; i--) { HX.popups[i].age += dt; if (HX.popups[i].age > 1.3) HX.popups.splice(i, 1); }
  if (HX.banner) { HX.banner.t -= dt; if (HX.banner.t <= 0) HX.banner = null; }
  HX.hurtT = Math.max(0, HX.hurtT - dt);
}
function checkEnd(dt) {
  const st = state;
  st.city = Math.round(G.destroyed / CITY.total * 1000) / 10;
  if (!st.ending) {
    if (st.city >= tune.winPercent) { st.ending = 'win'; HX.endT = 2.0; sfx('win'); showBanner('¡CIUDAD ARRASADA!', 2, '#ffd34a'); }
    else if (M.hp <= 0) { st.ending = 'hp'; HX.endT = 1.6; M.dead = true; sfx('lose'); G.shake = 1; }
    else if (st.t >= tune.roundTime) { st.ending = 'time'; HX.endT = 1.0; sfx('lose'); }
    if (st.ending) {
      st.gained = 'DESTRUISTE ' + Math.floor(st.city) + '% EN ' + fmtTime(Math.min(st.t, tune.roundTime));
      HX.why = st.ending;
      saveBest(st.score); HX.best = readBest(); HX.place = addTop(st);
    }
  } else {
    HX.endT -= dt;
    if (HX.endT <= 0) scene = st.ending === 'win' ? 'results' : 'over';
  }
}
function mirror() {
  const st = state;
  st.hp = Math.round(M.hp * 10) / 10; st.rage = Math.round(M.rage * 10) / 10;
  st.combo = HX.combo.n; st.mult = comboMult(); st.wave = ARMY.w.soldierWave;
  st.margin = Math.max(0, M.hp / tune.monsterHp); st.fire = burning.length; // fire: blocks burning right now
  if (st.beat === 'show' && HX.acted) st.beat = 'try';
  if (st.beat === 'try' && ARMY.soldiers.length) st.beat = 'test';
}

// ---- one step of play ---------------------------------------------------------------------------------------------------------
function computeCamera() {
  const dist = tune.camDist, cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
  cam.pos = [cam.tx - Math.sin(cam.yaw) * dist * cp, Math.max(3, cam.ty + dist * sp), cam.tz - Math.cos(cam.yaw) * dist * cp];
  cam.look = [cam.tx, cam.ty - 1.5, cam.tz];
}
function updateCamera(dt) {
  const ay = (down.has('ArrowLeft') ? 1 : 0) - (down.has('ArrowRight') ? 1 : 0), ap = (down.has('ArrowDown') ? 1 : 0) - (down.has('ArrowUp') ? 1 : 0);
  cam.yaw += ay * 2.2 * dt; cam.pitch = clamp(cam.pitch + ap * 1.1 * dt, 0.12, 1.25);
  const k = 1 - Math.exp(-8 * dt);
  // aim a little ahead of the monster, so it sits low in the picture and does not hide what it hits
  const ax = M.x + Math.sin(cam.yaw) * 9, az = M.z + Math.cos(cam.yaw) * 9;
  cam.tx += (ax - cam.tx) * k; cam.tz += (az - cam.tz) * k; cam.ty = 9 + Math.min(0, M.y) * 0.4;
  G.shake *= Math.exp(-5 * dt); if (G.shake < 0.01) G.shake = 0;
  const s = G.shake * tune.shake * 1.7 * (calm ? 0.25 : 1);
  cam.shx = (rng() - 0.5) * s; cam.shy = (rng() - 0.5) * s; cam.shz = (rng() - 0.5) * s;
  computeCamera();
}
function splashes(x, z, n) {
  for (let k = 0; k < n; k++) { const a = rng() * 6.283, sp = 4 + rng() * 9; puff(4, x + Math.cos(a) * 3, 0, z + Math.sin(a) * 3, Math.cos(a) * sp, 6 + rng() * 9, Math.sin(a) * sp, 0.9 + rng() * 0.5, 1.2, 0.6, 0.8, 0.9, 1.0, -22, 0.2); }
}
function updatePlay(dt) {
  if (pressed('KeyP') || pressed('Escape')) { scene = 'pause'; return; }
  if (pressed('KeyR')) { reset(); scene = 'play'; return; }
  if (pressed('KeyV')) toggleCalm();
  const m = M, st = state;
  const ctl = !m.dead && !st.ending;
  if (ctl && pressed('KeyJ')) m.bufJ = 0.25;
  if (ctl && pressed('Space')) m.bufS = 0.25;
  m.px = m.x; m.pz = m.z; m.pyaw = m.yaw;
  cam.prev = cam.pos.slice(); cam.lprev = cam.look.slice();
  if (G.freeze > 0) { // a heavy hit holds the whole world still for a moment
    G.freeze--; m.bufJ -= dt * 0.5; m.bufS -= dt * 0.5;
    updateParticles(dt * 0.25); updateCamera(dt);
    return;
  }
  st.t += dt;
  m.bufJ -= dt; m.bufS -= dt; m.stompCd -= dt; m.hurtT = Math.max(0, m.hurtT - dt);
  // the rise from the sea, at the pier
  m.y = -18 * (1 - ease3(st.t / 2.4));
  if (m.splash === 0 && st.t > 0.05) { m.splash = 1; splashes(m.x, m.z, 26); sfx('roar'); G.shake = 0.6; }
  if (m.splash === 1 && st.t > 0.9) { m.splash = 2; splashes(m.x, m.z, 18); }
  if (m.splash === 2 && st.t > 1.7) { m.splash = 3; splashes(m.x, m.z, 14); G.shake = 0.5; }
  control(dt, ctl);
  if (ctl && m.act === null) {
    if (m.bufJ > 0) startPunch(); else if (m.bufS > 0 && m.stompCd <= 0) startStomp();
  }
  if (m.act === 'punch') {
    m.actT += dt;
    if (!m.hitDone && m.actT >= tune.punchTime * 0.40) { m.hitDone = true; doPunch(); }
    if (m.actT >= tune.punchTime) { m.act = null; m.actT = 0; }
  } else if (m.act === 'stomp') {
    m.actT += dt;
    if (!m.hitDone && m.actT >= tune.stompTime * 0.55) { m.hitDone = true; doStomp(); }
    if (m.actT >= tune.stompTime) { m.act = null; m.actT = 0; }
  }
  breath(dt, ctl);
  if (m.dead) m.deadT += dt;
  updateFire(dt); settleColumns(); updateBuildings(dt);
  updateDebris(dt); updateParticles(dt);
  updateArmy(dt); settleColumns();
  scoring(dt);
  updateCamera(dt);
  // the sky: sunset at the start, night lit by fire at the end
  const glow = Math.min(1, burning.length / 45);
  applyTimeOfDay(Math.min(1, st.t / tune.roundTime), glow);
  if (HX.blackT > 0) { HX.blackT -= dt; SHARED.uBlackAmt.value = Math.floor(HX.blackT * 12) % 2 ? 0.15 : 1; }
  else if (SHARED.uBlack.value.z > 0 && CITY.tower && CITY.tower.done) SHARED.uBlackAmt.value = 1;
  ambience(true, m.breathing);
  checkEnd(dt);
  mirror();
}

// ---- drawing the world ---------------------------------------------------------------------------------------------------------------
const _pv = new THREE.Vector3();
const SKIN = { r: 0.50, g: 0.93, b: 0.20 };
function poseMonster() {
  const m = M, R = monster, a = ALPHA;
  const x = lerp(m.px, m.x, a), z = lerp(m.pz, m.z, a), yaw = m.pyaw + angDiff(m.pyaw, m.yaw) * a;
  const footY = -0.7 * clamp((z - 74) / 6, 0, 1);
  R.root.position.set(x, m.y + footY, z);
  R.root.rotation.y = yaw;
  const walk = clamp(m.speed / tune.walkSpeed, 0, 1), ph = m.phase;
  const tt = m.act ? m.actT + a * STEP : 0;
  const idle = Math.sin(uiT * 1.7) * 0.5 + 0.5;
  // rest pose
  R.body.position.y = Math.abs(Math.sin(ph)) * 0.55 * walk + idle * 0.08;
  R.body.rotation.x = 0;
  R.spine.rotation.set(0.14 + idle * 0.02, Math.sin(ph) * 0.12 * walk, 0);
  R.neck.rotation.x = 0.35; R.jaw.rotation.x = 0.05 + (m.breathing ? 0.0 : 0);
  for (let i = 0; i < 2; i++) {
    const s = i === 0 ? 1 : -1;
    R.legs[i].hp.rotation.x = -Math.sin(ph) * 0.62 * walk * s;
    R.legs[i].kn.rotation.x = Math.max(0, Math.sin(ph) * s) * 0.9 * walk + 0.05;
    R.arms[i].sh.rotation.x = Math.sin(ph) * 0.45 * walk * s + 0.1;
    R.arms[i].sh.rotation.z = (i === 0 ? -1 : 1) * 0.12;
    R.arms[i].el.rotation.x = -0.45;
  }
  R.tail.forEach((t, i) => { t.rotation.y = Math.sin(uiT * 1.6 + i * 0.7 - ph * 0.5) * (0.12 + 0.18 * walk); t.rotation.x = i === 0 ? -0.12 : 0.04; });
  R.plates.forEach((p, i) => { p.rotation.x = -0.45 + Math.sin(uiT * 2 + i) * 0.03; });
  // a punch: wind back, swing through, hold, recover
  if (m.act === 'punch') {
    const u = clamp(tt / tune.punchTime, 0, 1), i = m.arm, o = 1 - i;
    let sh, el, tw, lean;
    if (u < 0.25) { const k = u / 0.25; sh = lerp(0.1, 0.95, k); el = lerp(-0.45, -1.3, k); tw = lerp(0, -0.35, k); lean = lerp(0.14, 0.0, k); }
    else if (u < 0.45) { const k = (u - 0.25) / 0.2, e = k * k; sh = lerp(0.95, -1.25, e); el = lerp(-1.3, -0.15, e); tw = lerp(-0.35, 0.5, e); lean = lerp(0.0, 0.4, e); }
    else if (u < 0.6) { sh = -1.25; el = -0.15; tw = 0.5; lean = 0.4; }
    else { const k = (u - 0.6) / 0.4; sh = lerp(-1.25, 0.1, k); el = lerp(-0.15, -0.45, k); tw = lerp(0.5, 0, k); lean = lerp(0.4, 0.14, k); }
    const sgn = i === 0 ? 1 : -1;
    R.arms[i].sh.rotation.x = sh; R.arms[i].el.rotation.x = el;
    R.arms[o].sh.rotation.x = -0.35; R.arms[o].el.rotation.x = -0.9;
    R.spine.rotation.set(lean, tw * sgn, 0);
  }
  // a stomp: lift a leg, slam it down, the whole body drops
  if (m.act === 'stomp') {
    const u = clamp(tt / tune.stompTime, 0, 1);
    let lift, drop;
    if (u < 0.5) { const k = u / 0.5; lift = ease3(k); drop = 0; }
    else if (u < 0.58) { const k = (u - 0.5) / 0.08; lift = 1 - k; drop = k; }
    else { const k = (u - 0.58) / 0.42; lift = 0; drop = 1 - k; }
    R.legs[0].hp.rotation.x = -1.15 * lift; R.legs[0].kn.rotation.x = 1.1 * lift;
    R.body.position.y = -0.8 * drop - 0.3 * lift;
    R.spine.rotation.x = 0.14 - 0.2 * lift + 0.25 * drop;
    R.arms[0].sh.rotation.x = -0.6 * lift; R.arms[1].sh.rotation.x = -0.6 * lift;
    R.arms[0].sh.rotation.z = -0.5 * lift; R.arms[1].sh.rotation.z = 0.5 * lift;
  }
  // fire: the head tips to aim and the jaw opens
  if (m.breathing) {
    R.neck.rotation.x = 0.35 - m.aim * 0.9; R.jaw.rotation.x = 0.7;
    R.spine.rotation.x = -0.08 + (-m.aim) * 0.2;
    R.arms[0].sh.rotation.x = 0.4; R.arms[1].sh.rotation.x = 0.4;
  }
  if (m.dead) { const u = clamp(m.deadT / 1.3, 0, 1); R.body.rotation.x = -1.35 * ease3(u); R.body.position.y -= 3 * ease3(u); R.jaw.rotation.x = 0.8; }
  // hurt: the skin goes white
  const f = m.hurtT > 0 ? Math.min(1, m.hurtT * 4) : 0;
  MM.skin.uniforms.uBase.value.set(lerp(SKIN.r, 1, f), lerp(SKIN.g, 0.45, f), lerp(SKIN.b, 0.4, f));
}
function placeCamera() {
  const a = ALPHA;
  camera.position.set(lerp(cam.prev[0], cam.pos[0], a) + cam.shx, lerp(cam.prev[1], cam.pos[1], a) + cam.shy, lerp(cam.prev[2], cam.pos[2], a) + cam.shz);
  camera.lookAt(lerp(cam.lprev[0], cam.look[0], a), lerp(cam.lprev[1], cam.look[1], a), lerp(cam.lprev[2], cam.look[2], a));
  if (cam.fov !== tune.camFov) { cam.fov = tune.camFov; camera.fov = cam.fov; camera.updateProjectionMatrix(); }
  camera.updateMatrixWorld(true);
}
function titleCamera() { // a slow look over the city from the sea, before the monster rises
  const a = Math.sin(uiT * 0.22) * 0.38;
  cam.prev = cam.pos = [Math.sin(a) * 118, 44, 14 + Math.cos(a) * 118];
  cam.lprev = cam.look = [0, 9, 10];
  cam.shx = cam.shy = cam.shz = 0;
}
function renderWorld(showMonster) {
  if (!renderer) return;
  syncBlocks(); syncDebris(); syncArmy();
  collectSprites(); syncParticles();
  monster.root.visible = showMonster;
  if (showMonster) poseMonster();
  SHARED.uTime.value = uiT;
  placeCamera();
  renderer.render(worldScene, camera);
}
function project(x, y, z) {
  _pv.set(x, y, z).project(camera);
  return _pv.z > 1 ? null : [(_pv.x * 0.5 + 0.5) * RW, (-_pv.y * 0.5 + 0.5) * RH];
}

// ---- the HUD ---------------------------------------------------------------------------------------------------------------------------------
const COL = { white: '#ffffff', yellow: '#ffd34a', orange: '#ff8a1e', red: '#ff4a3a', green: '#58e05a', gray: '#a8aec0', dim: 'rgba(8,4,16,0.55)', night: 'rgba(8,4,16,0.62)' };
const HINTS1 = 'WASD: CAMINAR  J: GOLPE  ESPACIO: PISOTÓN  K: FUEGO';
const HINTS2 = 'FLECHAS/RATÓN: CÁMARA  P: PAUSA  M: SONIDO  R: REINICIAR';
const HINTS3 = 'V: CÁMARA TRANQUILA (MENOS TEMBLOR)';
const PAD_HINTS = ['STICK: CAMINAR  A: GOLPE  B: PISOTÓN  X/RT: FUEGO', 'STICK DERECHO: CÁMARA  START: PAUSA'];
const TOUCH_HINTS = ['ARRASTRA LA PANTALLA PARA GIRAR LA CÁMARA'];
const FX = {
  fire: ['#fff0a0', '#ffd34a', '#ffa02a', '#ff6a1a', '#e0401a', '#b02414'],
  gold: ['#fffbe0', '#ffe27a', '#ffd34a', '#ffb52a', '#e08a14'],
  white: ['#ffffff', '#ffffff', '#e6e8ff', '#c2c8f0'],
  red: ['#ffd0c0', '#ff7a5a', '#ff4a3a', '#d0221a', '#8a0e0a'],
};
function bandsOf(c) { return c === COL.yellow ? FX.gold : c === COL.red ? FX.red : c === COL.orange ? FX.fire : ['#ffffff', c, c]; }
function topShade(h, a) { // a dark band fading down from the top edge, so titles read over the sky
  const gr = hud.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, 'rgba(8,4,16,' + a + ')'); gr.addColorStop(1, 'rgba(8,4,16,0)');
  hud.fillStyle = gr; hud.fillRect(0, 0, RW, h);
}
function drawPlayHud() {
  const g = hud, st = state, m = M;
  // health and fury
  panel5(g, 2, 2, 120, 25);
  text5(g, 'VIDA', 5, 6, COL.white);
  const hf = m.hp / tune.monsterHp;
  bar5(g, 38, 5, 80, 7, hf, hf > 0.5 ? COL.green : hf > 0.25 ? COL.yellow : (Math.floor(uiT * 6) % 2 ? COL.red : '#ffffff'));
  text5(g, 'FURIA', 5, 16, COL.orange);
  const full = m.rage >= 99;
  bar5(g, 38, 15, 80, 7, m.rage / 100, m.rage < 20 ? '#c0541a' : full && Math.floor(uiT * 5) % 2 ? COL.yellow : COL.orange);
  if (muted) text5(g, 'SIN SONIDO', 5, 30, COL.gray);
  if (calm) text5(g, 'CÁMARA TRANQUILA', 5, muted ? 39 : 30, COL.gray);
  // the clock and the city bar
  panel5(g, 146, 2, 92, 38);
  const left = Math.max(0, tune.roundTime - st.t);
  textFx(g, fmtTime(left), 192, 6, left < 30 && Math.floor(uiT * 4) % 2 ? FX.red : FX.white, { scale: 2, align: 'center' });
  bar5(g, 152, 22, 80, 7, st.city / 100, '#e0e0ff', '#222');
  g.fillStyle = COL.yellow; g.fillRect(152 + 1 + Math.round(78 * tune.winPercent / 100), 20, 1, 11);
  text5(g, 'CIUDAD ' + Math.floor(st.city) + '%', 192, 31, COL.white, { align: 'center' });
  // points and combo
  panel5(g, 262, 2, 120, 38);
  text5(g, 'PUNTOS', 378, 6, COL.gray, { align: 'right' });
  textFx(g, String(st.score), 378, 15, FX.gold, { scale: 2, align: 'right' });
  if (HX.combo.n > 0) {
    const mu = comboMult();
    text5(g, 'COMBO ' + HX.combo.n, 266, 31, mu > 1 ? COL.yellow : COL.gray);
    if (mu > 1) text5(g, 'X' + mu, 378, 31, COL.yellow, { align: 'right' });
    bar5(g, 330, 33, 36, 4, HX.combo.t / tune.comboWindow, COL.yellow, '#222');
  }
  // popups over where the points came from
  for (const p of HX.popups) {
    const s = project(p.x, p.y + p.age * 5, p.z);
    if (!s) continue;
    g.globalAlpha = clamp(1.6 - p.age * 1.2, 0, 1);
    const txt = p.label ? p.label + ' +' + p.val : '+' + p.val + (p.mult > 1 ? ' X' + p.mult : '');
    text5(g, txt, clamp(s[0], 30, RW - 30), clamp(s[1], 44, RH - 18), p.label ? COL.green : p.mult > 2 ? COL.yellow : COL.white, { align: 'center' });
    g.globalAlpha = 1;
  }
  // a banner for what is arriving
  if (HX.banner) {
    const b = HX.banner, a = clamp(b.t / 0.4, 0, 1);
    g.globalAlpha = a;
    const sc = b.text.length > 24 ? 1 : 2, bh = sc * 7 + 10;
    box5(g, 0, 45, RW, bh, 'rgba(8,4,16,0.66)');
    g.fillStyle = b.color; g.fillRect(0, 45, RW, 1); g.fillRect(0, 45 + bh - 1, RW, 1);
    if (sc === 2) textFx(g, b.text, RW / 2, 50, bandsOf(b.color), { scale: 2, align: 'center' });
    else text5(g, b.text, RW / 2, 50, b.color, { align: 'center' });
    g.globalAlpha = 1;
  }
  // the controls, always on screen: all of them at the start, the keys that matter afterwards
  if (scene !== 'play') { /* a menu is open over the game: it lists the keys itself */ }
  else if (st.t < 18) {
    g.globalAlpha = clamp((18 - st.t) / 2, 0, 1);
    const H = inputMode === 'pad' ? PAD_HINTS : inputMode === 'touch' ? TOUCH_HINTS : [HINTS1, HINTS2, HINTS3];
    const y0 = 213 - H.length * 9 - 3;
    panel5(g, 24, y0 - 4, 336, H.length * 9 + 4);
    H.forEach((h, i) => text5(g, h, RW / 2, y0 + i * 9, i ? COL.gray : COL.white, { align: 'center' }));
    g.globalAlpha = 1;
  } else if (inputMode === 'kb') text5(g, 'P PAUSA  M SONIDO  V TEMBLOR  R REINICIAR', RW - 3, 207, COL.gray, { align: 'right' });
  else if (inputMode === 'pad') text5(g, 'START PAUSA  SELECT REINICIAR', RW - 3, 207, COL.gray, { align: 'right' });
  // a hit on the monster: the edges go red
  if (HX.hurtT > 0) { g.fillStyle = 'rgba(255,30,10,' + (clamp(HX.hurtT * 1.6, 0, 0.5)).toFixed(2) + ')'; g.fillRect(0, 0, RW, 3); g.fillRect(0, RH - 3, RW, 3); g.fillRect(0, 0, 3, RH); g.fillRect(RW - 3, 0, 3, RH); }
  // the last stretch: a red frame
  if (left < 15 && !st.ending) { g.fillStyle = 'rgba(255,40,20,0.35)'; if (Math.floor(uiT * 3) % 2) { g.fillRect(0, 0, RW, 1); g.fillRect(0, RH - 1, RW, 1); } }
  if (st.ending === 'win' && scene === 'play') textFx(g, '¡CIUDAD ARRASADA!', RW / 2, 90, FX.gold, { scale: 3, align: 'center' });
}
function dimAll(a) { hud.fillStyle = 'rgba(8,4,16,' + a + ')'; hud.fillRect(0, 0, RW, RH); }
function guideRows() { // the controls for what the player is using, in two columns
  if (inputMode === 'pad') return [[['STICK', 'CAMINAR'], ['STICK DER.', 'CÁMARA'], ['A', 'GOLPE'], ['B', 'PISOTÓN'], ['X / RT', 'FUEGO (MANTENER)']],
    [['START', 'JUGAR / PAUSA'], ['SELECT', 'REINICIAR'], ['Y', 'OTRA CIUDAD']]];
  if (inputMode === 'touch') return [[['PALANCA', 'CAMINAR'], ['ARRASTRA', 'GIRAR CÁMARA'], ['GOLPE', 'PUÑETAZO']],
    [['PISOTÓN', 'ONDA DE CHOQUE'], ['FUEGO', 'MANTÉN PULSADO']]];
  return [[['WASD', 'CAMINAR'], ['FLECHAS/RATÓN', 'CÁMARA'], ['J', 'GOLPE'], ['ESPACIO', 'PISOTÓN'], ['K (MANTENER)', 'ALIENTO DE FUEGO']],
    [['P', 'PAUSA'], ['M', 'SONIDO'], ['V', 'MENOS TEMBLOR'], ['R', 'REINICIAR'], ['N', 'OTRA CIUDAD']]];
}
function drawGuide(g, y) {
  const [colA, colB] = guideRows();
  colA.forEach((r, i) => { key5(g, r[0], 98, y + i * 12); text5(g, r[1], 104, y + i * 12, COL.white); });
  colB.forEach((r, i) => { key5(g, r[0], 250, y + i * 12); text5(g, r[1], 256, y + i * 12, COL.white); });
}
function drawTop(g, y, mark) { // the five best rounds as a small table
  const top = readTop();
  text5(g, 'MEJORES PUNTAJES', RW / 2, y, COL.yellow, { align: 'center' });
  for (let i = 0; i < 5; i++) {
    const r = top[i], yy = y + 11 + i * 10, c = i + 1 === mark ? COL.yellow : i === 0 ? COL.white : COL.gray;
    text5(g, String(i + 1), 30, yy, COL.orange);
    if (!r) { text5(g, '-', 120, yy, '#6a6080', { align: 'right' }); continue; }
    text5(g, String(r.s), 120, yy, c, { align: 'right' });
    text5(g, r.p + '%' + (r.w ? '*' : ''), 176, yy, c, { align: 'right' });
    text5(g, 'CIUDAD ' + r.c, 196, yy, c);
    text5(g, String(r.d), 360, yy, c, { align: 'right' });
  }
}
function controlsList(g, y, gap) {
  const rows = guideRows().flat();
  rows.forEach((r, i) => { key5(g, r[0], 186, y + i * gap); text5(g, r[1], 194, y + i * gap, COL.white); });
}
function pill(g, label, y, on) { // the big call to action: a lit plate that pulses
  const w = textW(label, 2) + 20, x = Math.floor((RW - w) / 2);
  panel5(g, x, y - 4, w, 22, { fill: on ? 'rgba(150,40,20,0.92)' : 'rgba(90,20,14,0.92)', edge: on ? '#ffd34a' : 'rgba(255,170,90,0.7)' });
  textFx(g, label, RW / 2, y + 1, on ? FX.gold : FX.white, { scale: 2, align: 'center' });
}
function keyName(kb, pad) { return inputMode === 'pad' ? pad : kb; }
function drawTitleHud() {
  const g = hud;
  g.fillStyle = 'rgba(8,4,16,0.16)'; g.fillRect(0, 0, RW, RH);
  topShade(80, 0.8);
  const gr = g.createLinearGradient(0, 112, 0, RH); gr.addColorStop(0, 'rgba(8,4,16,0)'); gr.addColorStop(0.3, 'rgba(8,4,16,0.55)'); gr.addColorStop(1, 'rgba(8,4,16,0.85)');
  g.fillStyle = gr; g.fillRect(0, 112, RW, RH - 112);
  const full = 'APLASTA CIUDAD', x0 = Math.floor((RW - textW(full, 4)) / 2), ty = 9 + (Math.floor(uiT * 1.5) % 2);
  textFx(g, 'APLASTA', x0, ty, FX.fire, { scale: 4, outline: '#2a0610' });
  textFx(g, 'CIUDAD', x0 + textW('APLASTA ', 4), ty, FX.gold, { scale: 4, outline: '#2a0610' });
  text5(g, 'UN MONSTRUO · UNA CIUDAD · 4 MINUTOS', RW / 2, 45, COL.white, { align: 'center' });
  const goal = 'DERRIBA EL ' + tune.winPercent + '% DE LA CIUDAD ANTES DE QUE SE ACABE EL TIEMPO', gw = textW(goal) + 12;
  box5(g, Math.floor((RW - gw) / 2), 55, gw, 12, 'rgba(160,30,18,0.88)', '#2a0610');
  g.fillStyle = 'rgba(255,200,120,0.5)'; g.fillRect(Math.floor((RW - gw) / 2) + 1, 56, gw - 2, 1);
  text5(g, goal, RW / 2, 58, COL.yellow, { align: 'center', shadowColor: '#4a0a08' });
  // which city this is, and how to get another
  const cl = 'CIUDAD ' + cityNum + (inputMode === 'touch' ? '' : '  ·  ' + keyName('N', 'Y') + ': OTRA CIUDAD');
  text5(g, cl, RW / 2, 72, COL.white, { align: 'center' });
  // the controls and the best rounds take turns in the panel
  const showTop = readTop().length > 0 && Math.floor(uiT / 6) % 2 === 1;
  panel5(g, 8, 124, 368, 66);
  if (showTop) drawTop(g, 129, 0); else drawGuide(g, 131);
  if (inputMode !== 'touch') pill(g, keyName('ENTER', 'START') + ': JUGAR', 198, Math.floor(uiT * 2) % 2 === 0);
}
function drawPauseHud() {
  dimAll(0.6);
  textFx(hud, 'PAUSA', RW / 2, 18, FX.white, { scale: 5, align: 'center' });
  const rows = guideRows().flat(), gap = 11, h = rows.length * gap + 10;
  panel5(hud, 60, 57, 264, h);
  controlsList(hud, 64, gap);
  text5(hud, 'CIUDAD ' + cityNum, RW / 2, 57 + h + 4, COL.gray, { align: 'center' });
  if (inputMode !== 'touch') pill(hud, keyName('P', 'START') + ': SEGUIR', 197, Math.floor(uiT * 2) % 2 === 0);
}
function downLine() { const d = state.dn; return 'SOLDADOS ' + d.s + ' · TANQUES ' + d.t + ' · HELICÓPTEROS ' + d.h; }
function statCard(y0, rows) { // a panel with the round's figures
  panel5(hud, 30, y0, 324, 92);
  rows.forEach(r => r());
}
function bestLine(st) {
  if (HX.place > 0) return () => text5(hud, '¡NUEVO RÉCORD! PUESTO ' + HX.place + ' DE 5', RW / 2, 118, Math.floor(uiT * 4) % 2 ? COL.yellow : COL.white, { align: 'center' });
  return () => text5(hud, 'MEJOR ' + Math.max(HX.best, st.score), RW / 2, 118, COL.gray, { align: 'center' });
}
function endButtons() { // what to do next: a new city, or this one again
  if (inputMode === 'touch') return;
  text5(hud, keyName('R', 'SELECT') + ': REPETIR CIUDAD ' + cityNum, RW / 2, 168, COL.gray, { align: 'center' });
  pill(hud, keyName('ENTER', 'START') + ': CIUDAD NUEVA', 188, Math.floor(uiT * 2) % 2 === 0);
}
function drawOverHud() {
  const st = state;
  dimAll(0.55);
  topShade(80, 0.6);
  textFx(hud, HX.why === 'time' ? 'SE ACABÓ EL TIEMPO' : '¡TE DERRIBARON!', RW / 2, 30, FX.red, { scale: 3, align: 'center' });
  statCard(68, [
    () => text5(hud, st.gained, RW / 2, 76, COL.white, { align: 'center' }),
    () => textFx(hud, 'PUNTOS ' + st.score, RW / 2, 92, FX.gold, { scale: 2, align: 'center' }),
    bestLine(st),
    () => text5(hud, downLine(), RW / 2, 132, COL.gray, { align: 'center' }),
    () => text5(hud, 'META: ' + tune.winPercent + '% DE LA CIUDAD ' + cityNum, RW / 2, 146, COL.gray, { align: 'center' }),
  ]);
  endButtons();
}
function drawResultsHud() {
  const st = state;
  dimAll(0.5);
  topShade(80, 0.6);
  textFx(hud, '¡CIUDAD ARRASADA!', RW / 2, 30, FX.gold, { scale: 3, align: 'center' });
  statCard(68, [
    () => text5(hud, st.gained, RW / 2, 76, COL.white, { align: 'center' }),
    () => textFx(hud, 'PUNTOS ' + st.score, RW / 2, 92, FX.fire, { scale: 2, align: 'center' }),
    bestLine(st),
    () => text5(hud, downLine(), RW / 2, 132, COL.gray, { align: 'center' }),
    () => text5(hud, 'VIDA QUE TE QUEDÓ: ' + Math.round(M.hp) + '%  ·  CIUDAD ' + cityNum, RW / 2, 146, COL.gray, { align: 'center' }),
  ]);
  endButtons();
}
function drawNoGL() {
  const g = hud;
  g.fillStyle = '#100818'; g.fillRect(0, 0, RW, RH);
  text5(g, 'ESTE NAVEGADOR NO OFRECE WEBGL', RW / 2, 90, COL.white, { align: 'center' });
  text5(g, 'EL JUEGO NECESITA WEBGL PARA DIBUJAR LA CIUDAD', RW / 2, 104, COL.gray, { align: 'center' });
}

// ---- the figures scene: every kind of figure, name under it, drawn as in play -------------------------------------------------------------
let figScene = null, figCam = null, fig = null;
function buildFigures() {
  figScene = new THREE.Scene();
  figCam = new THREE.PerspectiveCamera(34, RW / RH, 0.5, 300);
  figScene.add(makeSky());
  const floor = new THREE.Mesh(makeBox(120, 1, 40, 2), ps1Mat({ mat: 0, base: [0.28, 0.24, 0.34], texel: 8 }));
  floor.position.set(0, -0.5, 0); figScene.add(floor);
  const mon = makeMonster(), sol = makeSoldierFigure(), tk = makeTank(), he = makeHeli(), fu = makeFuelTank(FUEL_R, FUEL_H);
  const items = [
    { name: 'MONSTRUO', obj: mon.root, x: -19, s: 0.46, ry: 0.55, y: 0 },
    { name: 'SOLDADO', obj: sol, x: -9.2, s: 3.1, ry: 0.6, y: 0 },
    { name: 'TANQUE', obj: tk.root, x: 1.2, s: 1.35, ry: 0.65, y: 0 },
    { name: 'HELICÓPTERO', obj: he.root, x: 12.5, s: 0.95, ry: 0.9, y: 4.0 },
    { name: 'DEPÓSITO', obj: fu, x: 22.5, s: 1.6, ry: 0, y: 0 },
  ];
  items.forEach(it => { it.obj.position.set(it.x, it.y, 0); it.obj.scale.setScalar(it.s); it.obj.rotation.y = it.ry; figScene.add(it.obj); });
  fig = { items, mon, he, tk };
}
function drawFigures() {
  if (!figScene) buildFigures();
  const R = fig.mon;
  R.spine.rotation.x = 0.14; R.neck.rotation.x = 0.35; R.jaw.rotation.x = 0.05;
  R.arms.forEach(a => { a.sh.rotation.x = 0.1; a.el.rotation.x = -0.45; });
  fig.he.rotor.rotation.y = state.t * 20; fig.he.tilt.rotation.x = 0.05;
  SHARED.uTime.value = uiT;
  applyTimeOfDay(0.0, 0);
  figCam.position.set(0, 9.5, 52); figCam.lookAt(2, 5.2, 0); figCam.updateMatrixWorld(true);
  if (renderer) renderer.render(figScene, figCam);
  hud.fillStyle = 'rgba(8,4,16,0.0)';
  fig.items.forEach(it => {
    _pv.set(it.x, -0.4, 0).project(figCam);
    const sx = (_pv.x * 0.5 + 0.5) * RW, sy = (-_pv.y * 0.5 + 0.5) * RH;
    text5(hud, it.name, sx, clamp(sy + 6, 0, RH - 12), COL.white, { align: 'center' });
  });
  text5(hud, 'CADA FIGURA A SU PROPIA ESCALA', RW / 2, 8, COL.gray, { align: 'center' });
}
