'use strict';
// Aplasta Ciudad: the monster, the round, the camera, the HUD and the screens.
// The look is ps1.js, the city city.js, the army army.js; index.html keeps the test hooks.

const HX = { flashT: 0, acted: false, endT: 0, best: 0, why: '', banner: null, popups: [], combo: { n: 0, t: 0 }, hurtT: 0, blackT: 0, lastCrash: -9, lastHit: -9, lastGlass: -9,
  hpShow: 100, cityFlash: 0, lastCity: 0, multPop: 0, lastMult: 1, introB: 0, screenT: 0, trail: [] };
let M = null, worldReady = false, worldScene = null, camera = null, monster = null;
const cam = { kick: 0, roll: 0, yaw: Math.PI, pitch: 0.42, tx: 0, ty: 9, tz: 86, pos: [0, 20, 120], prev: [0, 20, 120], look: [0, 8, 86], lprev: [0, 8, 86], shx: 0, shy: 0, shz: 0, fov: 0 };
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
const TOP_KEY = 'aplasta-ciudad-top5';   // against the clock; free play and each day's challenge keep their own
const DAILY_PREFIX = 'aplasta-ciudad-reto-';
const MES = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'];
function topKey() { return mode === 'free' ? TOP_KEY + '-libre' : mode === 'daily' ? DAILY_PREFIX + today() : mode === 'campaign' ? TOP_KEY + '-campana' : TOP_KEY; }
function dayLabel() { const d = new Date(); return d.getDate() + ' ' + MES[d.getMonth()]; }
function readTop() {
  try { const a = JSON.parse(localStorage.getItem(topKey()) || '[]'); return Array.isArray(a) ? a.filter(r => r && typeof r.s === 'number').slice(0, 5) : []; } catch (e) { return []; }
}
function addTop(st) { // returns the place this round took (1..5), or 0
  const day = dayLabel();
  const top = readTop(), row = { s: st.score, p: Math.floor(st.city), c: cityNum, d: day, w: st.ending === 'win' ? 1 : 0, m: monKind };
  if (st.score <= 0) return 0;
  top.push(row); top.sort((a, b) => b.s - a.s);
  const place = top.indexOf(row) + 1;
  try {
    localStorage.setItem(topKey(), JSON.stringify(top.slice(0, 5)));
    if (mode === 'daily') for (let i = localStorage.length - 1; i >= 0; i--) { const k = localStorage.key(i); if (k && k.startsWith(DAILY_PREFIX) && k !== topKey()) localStorage.removeItem(k); }
  } catch (e) { return 0; }
  return place <= 5 ? place : 0;
}

// ---- the world, built once ----------------------------------------------------------------------------------------
function initWorld() {
  worldScene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(60, RW / RH, 0.5, 520);
  worldScene.add(makeSky());
  buildCityOnce(worldScene);
  monster = monsterModel(monKind);
  worldScene.add(monster.root);
  initLamps(worldScene);
  initArmy(worldScene);
  initProps(worldScene);
  initStreet(worldScene);
  worldReady = true;
}
function useMonster() { // the chosen monster's model stands in the world (the others wait off stage)
  const R = monsterModel(monKind);
  if (R === monster) return;
  worldScene.remove(monster.root); monster = R; worldScene.add(R.root);
}
function newMonster() {
  return { x: 0, z: MK().startZ, y: -18, yaw: Math.PI, vx: 0, vz: 0, hp: maxHp(), rage: PERK.rageFull ? 100 : tune.rageStart, act: null, actT: 0, arm: 0, hitDone: false, stompCd: 0,
    bufJ: 0, bufS: 0, breathing: false, aim: tune.breathPitch, phase: 0, speed: 0, hurtT: 0, dead: false, deadT: 0, px: 0, pz: 0, pyaw: Math.PI, splash: 0, empty: false, wasBreathing: false,
    stepIdx: 0, roarT: 0, roarCd: 0, blinkT: 3, riseAt: 0, slowT: 0, burnT: 0, hurtFx: 0, flinchT: 0, squashT: 0, rageFull: false, mouth: [0, 0, 0], fdir: [0, 0, 1], ray: 0, rayReady: false, rayAsked: false };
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
// a band of noise that slides from one pitch to another: rumbles, whooshes, a jet's scream
function noiseSweep(dur, vol, f0, f1, q, at) {
  const ac = audio.ac, t = ac.currentTime + (at || 0), src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  src.buffer = noiseBuf(); src.loop = true; f.type = 'bandpass'; f.Q.value = q || 1.2;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.08, dur * 0.3)); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(f).connect(g).connect(audio.out); src.start(t); src.stop(t + dur + 0.05);
}
// a tone that slides, starting a moment from now
function sweep(f0, f1, dur, type, vol, at) {
  const ac = audio.ac, t = ac.currentTime + (at || 0), o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(10, f1), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(audio.out); o.start(t); o.stop(t + dur + 0.02);
}
function thump(f0, f1, dur, vol, at) {
  const ac = audio.ac, t = ac.currentTime + (at || 0), o = ac.createOscillator(), g = ac.createGain();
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
      case 'punchHit': thump(150, 45, 0.28, 0.55 * v); thump(70, 30, 0.4, 0.5 * v); noiseBurst(0.35, 0.4 * v, 1000); noiseSweep(0.25, 0.25 * v, 2400, 600, 2); break;
      case 'stomp': thump(95, 26, 0.55, 0.9 * v); thump(48, 20, 0.9, 0.8 * v); noiseBurst(0.6, 0.45 * v, 520); noiseSweep(0.9, 0.25 * v, 400, 60, 0.8, 0.05); break;
      case 'crash': noiseBurst(0.45, 0.4 * v, 1300); noiseSweep(0.3, 0.18 * v, 1800 + Math.random() * 800, 500, 2.5); break;
      case 'glass': noiseBurst(0.3, 0.25 * v, 0, 3500); tone(2600, 0.07, 'square', 0.05 * v); break;
      case 'boom': thump(75, 22, 0.8, 0.95 * v); noiseBurst(0.9, 0.7 * v, 700); break;
      case 'shot': tone(820 + 200 * Math.random(), 0.05, 'square', 0.07 * v); break;
      case 'shell': thump(120, 55, 0.3, 0.5 * v); break;
      case 'beep': tone(880, 0.09, 'square', 0.1 * v); break;
      case 'hurt': thump(220, 80, 0.25, 0.6 * v); break;
      case 'hit': tone(240, 0.04, 'square', 0.06 * v); break;
      case 'empty': tone(190, 0.1, 'square', 0.1 * v); break;
      case 'roar': { const r = MK().roar; thump(r[0], r[1], 1.0, 0.8 * v); noiseBurst(1.1, 0.5 * v, 900); tone(r[2], 0.9, r[3], 0.2 * v); break; }
      case 'step': { const p = 0.9 + Math.random() * 0.2; thump(58 * p, 24, 0.36, 0.45 * v); thump(34 * p, 18, 0.5, 0.5 * v); noiseBurst(0.18, 0.12 * v, 280); noiseSweep(0.35, 0.05 * v, 300, 80, 1, 0.04); break; }
      case 'splash': noiseBurst(0.9, 0.5 * v, 1500, 180); thump(80, 30, 0.5, 0.4 * v); break;
      case 'collapse': // a deep rumble, the crack of what gives way, then the rubble rattling down for a while
        thump(62, 20, 1.2, 0.75 * v); thump(38, 16, 1.6, 0.7 * v, 0.05); noiseBurst(1.4, 0.5 * v, 450);
        noiseSweep(1.6, 0.3 * v, 900, 90, 0.7, 0.1);
        for (let i = 0; i < 6; i++) noiseSweep(0.12 + Math.random() * 0.12, 0.16 * v, 2500 + Math.random() * 2500, 900, 3, 0.15 + i * 0.13 + Math.random() * 0.08);
        if (v > 0.7) sweep(140, 55, 1.1, 'sawtooth', 0.05 * v, 0.05);   // a big one groans as its frame bends
        break;
      case 'siren': for (let i = 0; i < 3; i++) { sweep(520, 880, 0.32, 'square', 0.07 * v, i * 0.42); sweep(880, 520, 0.1, 'square', 0.05 * v, i * 0.42 + 0.32); } break;
      case 'jet': noiseSweep(1.6, 0.4 * v, 3800, 500, 1.6); sweep(1900, 300, 1.5, 'sawtooth', 0.05 * v); thump(80, 30, 1.0, 0.3 * v, 0.6); break;
      case 'clang': tone(380 + Math.random() * 60, 0.25, 'square', 0.12 * v); sweep(1200, 700, 0.3, 'triangle', 0.15 * v); thump(160, 60, 0.3, 0.6 * v); noiseBurst(0.2, 0.3 * v, 0, 2500); break;
      case 'missile': for (let i = 0; i < 6; i++) noiseSweep(0.5, 0.18 * v, 700, 2600, 2, i * 0.09); break;
      case 'charge': sweep(120, 1400, 1.1, 'sawtooth', 0.07 * v); sweep(240, 2800, 1.1, 'square', 0.03 * v); break;
      case 'laser': sweep(1800, 120, 0.6, 'sawtooth', 0.16 * v); noiseBurst(0.7, 0.5 * v, 1600); thump(90, 30, 0.7, 0.7 * v); break;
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
    audio.amb = { o, g, bg, f };
  } catch (e) { audio.amb = {}; }
}
function ambience(playing, breathing) {
  if (!audio || !audio.amb || !audio.amb.g) return;
  try {
    const t = audio.ac.currentTime;
    audio.amb.o.frequency.setValueAtTime(560 + 220 * Math.sin(uiT * 2.4), t);
    audio.amb.g.gain.setValueAtTime(playing ? 0.018 : 0, t);
    audio.amb.bg.gain.setValueAtTime(breathing ? 0.35 : 0, t);
    if (audio.amb.f) audio.amb.f.frequency.setValueAtTime(MK().hiss, t); // each monster's special has its own hiss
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
  a *= MK().armor * PERK.armor * (why === 'boss' ? 1 : armyDmg());   // the crab's shell and the golem's rock take less; the alert makes the army hit harder
  M.hp = Math.max(0, M.hp - a);
  HX.hurtT = a >= 5 ? 0.35 : 0.12; M.hurtT = Math.max(M.hurtT, 0.25); M.hurtFx = HX.hurtT;
  if (a >= 5) { G.shake = Math.max(G.shake, 0.75); sfx('hurt', 0.9); G.freeze = Math.max(G.freeze, 3); M.flinchT = 0.35; rumble(0.9, 160); }
  else if (state.t - HX.lastHit > 0.12) { sfx('hit', 0.5); HX.lastHit = state.t; rumble(0.25, 30); }
}

// ---- the run -----------------------------------------------------------------------------------------------------------------
function resetRun() {
  if (!worldReady) initWorld();
  PL.n = twoP() ? 2 : 1; PL.mode = PL.n > 1 ? mode : '';
  if (PL.n > 1) monKind = PL.kinds[0];
  else for (const p of PL.list) if (p.idx === 1) worldScene.remove(p.R.root);
  if (PL.n === 1) PL.list = [];
  useMonster();
  M = newMonster();
  resetCity(); resetArmy(); resetLamps(); clearPuddles(); resetProps(); resetChallenge(); HX.beam = null;
  HX.banner = null; HX.popups.length = 0; HX.combo.n = 0; HX.combo.t = 0; HX.hurtT = 0; HX.blackT = 0;
  HX.hpShow = maxHp(); HX.cityFlash = 0; HX.lastCity = 0; HX.multPop = 0; HX.lastMult = 1; HX.introB = 0; HX.trail.length = 0;
  vreset(seed);
  cam.yaw = Math.PI; cam.pitch = tune.camPitch; cam.tx = M.x + Math.sin(cam.yaw) * 9; cam.ty = 9; cam.tz = M.z + Math.cos(cam.yaw) * 9;
  computeCamera(); cam.prev = cam.pos.slice(); cam.lprev = cam.look.slice();
  SHARED.uBlackAmt.value = 0;
  applyTimeOfDay(nightStart ? 1 : 0, 0);
  if (PL.n > 1) setupPlayers();
}
function newState() { // what tests read: small, plain and JSON-safe
  applyPerks();
  HX.acted = false; HX.endT = 0; HX.why = ''; HX.best = readBest(); HX.place = 0;
  return { t: 0, score: 0, gained: '', monster: monKind, night: nightStart, hp: maxHp(), rage: PERK.rageFull ? 100 : tune.rageStart, alert: 1, boss: 0, level: inCamp() ? camp.lvl + 1 : 0, city: 0, margin: 1, beat: 'show', ending: '', combo: 0, mult: 1, wave: 0, fire: 0,
    dn: { s: 0, t: 0, h: 0, f: 0 } }; // dn: soldiers, tanks, helicopters, fuel tanks brought down
}

// ---- input to the monster ------------------------------------------------------------------------------------------------
function control(dt, ctl) {
  const m = M;
  let ix = 0, iz = 0, amt = 1;
  if (ctl) {
    ix = (down.has('KeyD') ? 1 : 0) - (down.has('KeyA') ? 1 : 0); iz = (down.has('KeyW') ? 1 : 0) - (down.has('KeyS') ? 1 : 0);
  }
  const sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw);
  let wx = sy * iz - cy * ix, wz = cy * iz + sy * ix;
  const len = Math.hypot(wx, wz), busy = m.act !== null;
  const K = MK(), wet = m.z > 78.5;
  const cap = tune.walkSpeed * K.walk * (wet ? K.water : 1) * (busy ? 0.25 : m.charging ? 1 : m.breathing ? 0.6 : 1) * amt * vsEffects(m, dt);
  let tvx = 0, tvz = 0;
  if (len > 0) {
    wx /= len; wz /= len;
    const want = Math.atan2(wx, wz), turn = tune.turnRate * dt * (busy ? 0.4 : 1);
    m.yaw += clamp(angDiff(m.yaw, want), -turn, turn);
    const align = Math.max(0.25, Math.cos(angDiff(m.yaw, want)));
    tvx = wx * cap * align; tvz = wz * cap * align;
  }
  if (m.charging) { // the ram: straight ahead at speed, the stick only steers
    if (len > 0) { const want = Math.atan2(wx, wz); m.yaw += clamp(angDiff(m.yaw, want), -1.6 * dt, 1.6 * dt); }
    tvx = Math.sin(m.yaw) * cap * 2.5; tvz = Math.cos(m.yaw) * cap * 2.5;
  }
  const ac = 75 * dt;
  m.vx += clamp(tvx - m.vx, -ac, ac); m.vz += clamp(tvz - m.vz, -ac, ac);
  const ox = m.x, oz = m.z;
  if (!moveSlide(m, m.vx * dt, m.vz * dt, K.rad)) { m.vx *= 0.3; m.vz *= 0.3; }
  m.x = clamp(m.x, -74, 74); m.z = clamp(m.z, -52, 104);
  m.speed = Math.hypot(m.x - ox, m.z - oz) / dt;
  m.phase += m.speed * dt * 0.5;
}
function startPunch() {
  M.act = 'punch'; M.actT = 0; M.hitDone = false; M.arm ^= 1; M.bufJ = 0;
  HX.acted = true; logEvent({ kind: 'loop', step: 'act' }); sfx('swing');
}
function startStomp() {
  M.act = 'stomp'; M.actT = 0; M.hitDone = false; M.bufS = 0; M.stompCd = tune.stompCooldown * PERK.stompCd;
  HX.acted = true; logEvent({ kind: 'loop', step: 'act' });
}
function doPunch() {
  const m = M, P = MK().punch, fwx = Math.sin(m.yaw), fwz = Math.cos(m.yaw);
  const reach = tune.punchReach * P.reach, rad = tune.punchRadius * P.radius, dmg = Math.round(tune.punchDamage * P.dmg * PERK.punch);
  const cx = m.x + fwx * reach, cz = m.z + fwz * reach, cy = tune.punchHeight;
  const before = G.destroyed;
  let hitAt = null;
  if (P.kind === 'wing' || P.kind === 'horn' || P.kind === 'slam') hitAt = specialPunch(m, P, reach, rad, dmg, fwx, fwz);
  else if (P.kind === 'claw') {
    // the pincer cuts a whole column, from the roof to the street: the tower above it comes down
    hitBlocks(cx, 0, cz, rad, dmg, { cause: 'punch', disc: true, maxY: 60, dx: fwx, dz: fwz, speed: 12 });
    for (let y = 1; y < 22; y += 2.2) fx('spark', cx + vspread(0.6), y, cz + vspread(0.6), vspread(8) + fwx * 6, vrand(2, 6), vspread(8) + fwz * 6, vrand(0.3, 0.55), 0.4, 0.25);
    fx('smear', cx, 8, cz, 0, 0, 0, 0.14, 4.5, 6, 0.6, 1.0, 1.0, 1.2);
  } else if (P.kind === 'lash') {
    // a tentacle lashes far ahead and drags what it hits back toward the octopus
    hitBlocks(cx, cy, cz, rad, dmg, { cause: 'punch', dx: -fwx, dz: -fwz, speed: 13 });
    for (let d = 3; d < reach; d += 1.4) fx('drop', m.x + fwx * d, cy + vspread(1), m.z + fwz * d, vspread(3), vrand(2, 6), vspread(3), 0.6, 0.4, 0.3);
  } else hitBlocks(cx, cy, cz, rad, dmg, { cause: 'punch', dx: fwx, dz: fwz, speed: 17 });
  breakLamps(cx, cz, rad + 1.5);
  if (typeof vsPunch === 'function') vsPunch(m, cx, cz, rad, dmg, fwx, fwz);
  const n = meleeArmy(hitAt ? hitAt[0] : cx, hitAt ? hitAt[1] : cz, (hitAt ? hitAt[2] : rad) + 1.2, P.kind === 'lash' ? -fwx : fwx, P.kind === 'lash' ? -fwz : fwz, 'punch')
    + bossMelee(cx, cz, rad, tune.punchDamage * P.dmg * PERK.punch * tune.bossPunchMult, 'punch');
  const dk = G.destroyed - before;
  if (dk > 0 || n > 0) {
    G.shake = Math.max(G.shake, 0.3 + Math.min(0.5, dk * 0.025) + (P.dmg > 1 ? 0.15 : 0));
    if (dk > 3 || n > 0) G.freeze = Math.max(G.freeze, Math.round(tune.hitPause * 60));
    sfx('punchHit', 0.8); rumble(Math.min(1, 0.35 + dk * 0.03), 45); m.hitT = 0.15;
    cam.kick = Math.max(cam.kick, 0.25 + Math.min(0.35, dk * 0.02));
    for (let k = 0; k < 4; k++) puffDust(cx, cy - 1, cz, 1.3);
    fx('flash', cx, cy, cz, 0, 0, 0, 0.1, 1.6, 3.4);
    fxSparks(cx, cy, cz, 7, 12);
    if (dk > 2) fxChunks(cx, cy, cz, Math.min(6, 1 + dk / 3), fwx, fwz);
  } else { G.shake = Math.max(G.shake, 0.08); }
}
function doStomp() {
  const m = M, fwx = Math.sin(m.yaw), fwz = Math.cos(m.yaw);
  const cx = m.x + fwx * 3, cz = m.z + fwz * 3;
  const R = tune.stompRadius * MK().stomp * PERK.stomp;
  hitBlocks(cx, 0, cz, R, tune.stompDamage, { cause: 'stomp', disc: true, maxY: tune.stompMaxHeight, radial: true, speed: 13 });
  meleeArmy(cx, cz, R, 0, 0, 'stomp'); bossMelee(cx, cz, R, tune.bossStompDamage * PERK.stomp, 'stomp'); vsStomp(m, cx, cz, R);
  breakLamps(cx, cz, R + 1);
  G.shake = Math.max(G.shake, 0.9); G.freeze = Math.max(G.freeze, Math.round(tune.hitPause * 60 * 1.5));
  sfx('stomp'); rumble(0.8, 110); cam.kick = Math.max(cam.kick, 0.7);
  // a ring of dust running out over the ground, a ring of force, cracks left in the street
  for (let k = 0; k < 20; k++) {
    const a = k / 20 * 6.283 + vrng() * 0.2, sp = R / 0.5 * vrand(0.7, 1.2);
    fx('dust', cx + Math.cos(a) * 2, 0.8, cz + Math.sin(a) * 2, Math.cos(a) * sp, vrand(1, 3), Math.sin(a) * sp, vrand(0.55, 0.95), 1.3, 3.4);
  }
  fx('ring', cx, 0.12, cz, 0, 0, 0, 0.5, 1.5, R * 1.2);
  fx('shock', cx, 0.14, cz, 0, 0, 0, 0.28, 1, R * 0.95);
  fx('cracks', cx, 0.08, cz, 0, 0, 0, 22, R * 0.55, R * 0.6);
  for (let k = 0; k < 10; k++) fx('chip', cx + vspread(2), 0.5, cz + vspread(2), vspread(10), vrand(5, 14), vspread(10), 0.9, 0.35, 0.3);
  m.squashT = 0.3;
  if (MK().puddles && cz < 78) addPuddle(cx, cz, 3.4, 7);   // the golem's stomp splashes lava
}
// ---- the beam: charged by bringing buildings down, it clears a whole street ahead ------------------------------
function rayKey() { return inputMode === 'pad' ? 'LB' : inputMode === 'touch' ? 'RAYO' : 'L'; }
function chargeRay(blocks) {
  const m = M;
  if (m.ray >= 100 || blocks <= 0) return;
  m.ray = Math.min(100, m.ray + blocks * tune.rayGain * PERK.ray);
  if (m.ray >= 100 && !m.rayReady) { m.rayReady = true; showBanner('¡RAYO LISTO! PULSA ' + rayKey(), 2.2, '#8ae8ff'); sfx('win', 0.5); rumble(0.4, 80); }
}
function startRay() {
  const m = M;
  m.act = 'ray'; m.actT = 0; m.hitDone = false; m.ray = 0; m.rayReady = false;
  HX.acted = true; logEvent({ kind: 'loop', step: 'act' }); sfx('roar', 0.9);
}
function rayGlow(dt) { // the wind-up: light gathers at the mouth
  const m = M, K = MK(), c = K.beam, ux = Math.sin(m.yaw), uz = Math.cos(m.yaw);
  const mx = m.x + ux * K.mouthF, my = m.y + K.mouthY, mz = m.z + uz * K.mouthF;
  for (let k = 0; k < 3; k++) {
    const a = vrng() * 6.283, r = 3 + vrng() * 2;
    fx('flash', mx + Math.cos(a) * r, my + vspread(2), mz + Math.sin(a) * r, -Math.cos(a) * r * 4, 0, -Math.sin(a) * r * 4, 0.25, 0.9, 0.2, c[0], c[1], c[2]);
  }
  fxNow('glow', mx, my, mz, 2.5 + vrng() + m.actT * 3, c[0], c[1], c[2], 0.9);
  fxLight(mx, my, mz, 14, c[0] * 0.8, c[1] * 0.8, c[2] * 0.8, 0.05);
}
function doRay() {
  const m = M, K = MK(), c = K.beam, ux = Math.sin(m.yaw), uz = Math.cos(m.yaw);
  const sx = m.x + ux * 4, sz = m.z + uz * 4, L = tune.rayRange, W = tune.rayWidth;
  const inBeam = (x, z) => { const vx = x - sx, vz = z - sz, t = vx * ux + vz * uz; return t >= -2 && t <= L && Math.abs(vx * uz - vz * ux) <= W ? t : -1; };
  G.curCause = 'ray';
  for (const bl of CITY.blocks) {
    if (!bl.alive) continue;
    const t = inBeam(bl.x, bl.z);
    if (t < 0) continue;
    HX.rayKilled = (HX.rayKilled || 0) + 1;
    killBlock(bl, 'ray', ux + (rng() - 0.5) * 0.6, uz + (rng() - 0.5) * 0.6, 14 + rng() * 14, t / L * 0.35);
  }
  settleColumns();
  for (const s of ARMY.soldiers) if (s.st !== 2 && inBeam(s.x, s.z) >= 0) killSoldier(s, ux, uz, 18, 'ray');
  for (const t of ARMY.tanks.slice()) if (inBeam(t.x, t.z) >= 0) hurtTank(t, 99, 'ray');
  for (const h of ARMY.helis.slice()) if (inBeam(h.x, h.z) >= 0) hurtHeli(h, 99);
  if (BOSS.b && BOSS.b.hp > 0) { const bb = BOSS.b, vx = bb.x - sx, vz = bb.z - sz, t = vx * ux + vz * uz; if (t >= -2 && t <= L && Math.abs(vx * uz - vz * ux) <= W + 4 * bb.K.scale) bossHit(tune.bossRayDamage, 'ray'); }
  for (const lp of LAMPS.list) if (lp.ok && inBeam(lp.x, lp.z) >= 0) breakLamp(lp, ux, uz);
  streetLine(sx, sz, ux, uz, L, W, 'ray');
  vsRay(m, sx, sz, ux, uz, L, W);
  // the beam itself: a line of light low over the street, a burnt track left on the ground, a blast at its end
  const y0 = m.y + K.mouthY;
  for (let d = 0; d < L; d += 1.6) {
    const x = sx + ux * d, z = sz + uz * d, y = y0 - (y0 - 2) * Math.min(1, d / 18);
    fx('flash', x, Math.max(1.5, y), z, vspread(1.5), 2 + vrng() * 3, vspread(1.5), 0.45 + vrng() * 0.3, 2.6, 0.6, c[0], c[1], c[2]);
    if (vrng() < 0.5) fx('glint', x, Math.max(1.5, y), z, vspread(6), 4 + vrng() * 6, vspread(6), 0.8, 0.5, 0.3, c[0], c[1], c[2]);
    if (vrng() < 0.4) fx('dust', x, 1, z, vspread(4), 3 + vrng() * 4, vspread(4), 0.9, 1.6, 4.5);
    if (d > 6 && z < 78) {
      fx('scorch', x + vspread(0.6), 0.07, z + vspread(0.6), 0, 0, 0, 30, 2.1 + vrng() * 0.5, 2.5 + vrng() * 0.6);   // the burnt track
      fx('glow', x, 0.35, z, 0, 0, 0, 1.4 + vrng() * 0.8, 1.8, 1.2, 1.0, 0.45 + 0.2 * c[1], 0.12, 1.1);              // the ground glows, then cools
      if (vrng() < 0.3) fx('ember', x, 0.6, z, vspread(2), vrand(3, 7), vspread(2), vrand(0.8, 1.6), 0.3, 0.2);
    }
  }
  const ex = sx + ux * L, ez = sz + uz * L;
  fxExplosion(ex, 1, ez, 6, ez < 78);
  for (let k = 0; k < 3; k++) { const d = L * (0.2 + 0.3 * k); fxLight(sx + ux * d, 4, sz + uz * d, 26, c[0] * 1.6, c[1] * 1.6, c[2] * 1.6, 0.8); }
  HX.beam = { sx, sz, ux, uz, L, y0, t: 0.55, max: 0.55 };
  HX.flashT = 0.3; G.shake = 1.2; G.freeze = Math.max(G.freeze, 4); cam.kick = 1;
  sfx('boom', 1); sfx('crash', 1); rumble(1, 320);
  showBanner('¡RAYO!', 1, K.beamHex);
}
// the beam stays a moment after it fires: a white core inside a coloured glow, thinning out
function drawBeam() {
  const B = HX.beam;
  if (!B) return;
  const k = B.t / B.max, c = MK().beam, wob = 0.85 + 0.15 * Math.sin(uiT * 60);
  for (let d = 0; d < B.L; d += 3) {
    const x = B.sx + B.ux * d, z = B.sz + B.uz * d, y = Math.max(1.5, B.y0 - (B.y0 - 2) * Math.min(1, d / 18));
    fxNow('glow', x, y, z, (3.6 + vspread(0.4)) * k * wob, c[0], c[1], c[2], 1, 1.2 * k);
    fxNow('glow', x, y, z, 1.5 * k * wob, 1, 1, 1, 1, 1.4);
  }
}

// the special, held on K: fire for the reptile, boiling steam for the crab, lava for the golem, tentacles for the octopus.
// All of them aim up at a helicopter in front, and all of them spend fury.
function breath(dt, ctl) {
  const m = M, K = MK(), sp = K.special;
  const want = ctl && down.has('KeyK') && m.act === null && state.t > 0.5;
  if (want && m.rage > 0.5) {
    if (!m.wasBreathing) { HX.acted = true; logEvent({ kind: 'loop', step: 'act' }); }
    m.breathing = true; m.wasBreathing = true;
    m.rage = Math.max(0, m.rage - tune.breathCost * K.cost * dt);
    const fwx = Math.sin(m.yaw), fwz = Math.cos(m.yaw), range = tune.breathRange * K.range, half = tune.breathAngle * K.angle;
    const mx = m.x + fwx * K.mouthF, my = m.y + K.mouthY, mz = m.z + fwz * K.mouthF;
    if (sp === 'charge') { chargeStep(m, dt); return; }   // the beetle's ram: no cone, it runs
    // aim: up at a helicopter in front of the monster, otherwise down at the roofs (the tentacles reach out level)
    let pitch = sp === 'drag' ? -0.2 : tune.breathPitch, best = 1e9, chase = false;
    for (const h of ARMY.helis) {
      const dx = h.x - mx, dz = h.z - mz, hd = Math.hypot(dx, dz), a = Math.abs(angDiff(m.yaw, Math.atan2(dx, dz)));
      if ((a < 1.4 || hd < 6) && Math.hypot(hd, h.y - my) < range * 1.5 && hd < best) { best = hd; chase = true; pitch = clamp(Math.atan2(h.y - my, Math.max(hd, 0.5)), -0.3, 1.3); }
    }
    m.aim += (pitch - m.aim) * Math.min(1, dt * (chase ? 12 : 5));
    const cp = Math.cos(m.aim), dx = cp * fwx, dy = Math.sin(m.aim), dz = cp * fwz;
    if (sp === 'fire') fxFlameJet(mx, my, mz, dx, dy, dz, range);
    else if (sp === 'steam') fxSteamJet(mx, my, mz, dx, dy, dz, range);
    else if (sp === 'lava') fxLavaJet(mx, my, mz, dx, dy, dz, range);
    else if (sp === 'ice') fxIceJet(mx, my, mz, dx, dy, dz, range);
    else if (sp === 'drag') fxTentacles(m, mx, my, mz, fwx, fwz, range);
    m.mouth[0] = mx; m.mouth[1] = my; m.mouth[2] = mz; m.fdir[0] = dx; m.fdir[1] = dy; m.fdir[2] = dz;
    if (sp === 'ice') { iceStep(m, mx, my, mz, dx, dy, dz, range, half, dt); return; }
    flameArmy(mx, my, mz, dx, dy, dz, range, half, dt);
    if (sp === 'shock') { shockStep(m, mx, my, mz, dx, dy, dz, range, half, dt); return; }
    if (sp === 'drag') { dragBlocks(m, dt, range, half); return; }
    // heat on the blocks in the cone: what it does depends on the special
    const cosA = Math.cos(half), R2 = range * range;
    const cause = sp === 'fire' ? 'fire' : sp;
    G.curCause = cause;
    for (const bl of CITY.blocks) {
      if (!bl.alive) continue;
      const vx = bl.x - mx, vy = bl.y - my, vz = bl.z - mz, d2 = vx * vx + vy * vy + vz * vz;
      let inCone = false;
      if (d2 < R2 && d2 > 0.01) { const d = Math.sqrt(d2); inCone = (vx * dx + vy * dy + vz * dz) / d >= cosA - 0.08; }
      if (inCone) {
        bl.heat += dt;
        if (sp === 'steam') { // boiling steam: nothing catches fire, but glass bursts, wood falls apart and brick cracks
          if (bl.heat > (bl.mat === 3 ? 0.35 : bl.mat === 1 ? 0.6 : 1.5)) killBlock(bl, cause, fwx, fwz, 6, 0);
          else if (rng() < 0.02) darken(bl, 0.97);
        } else {
          if (bl.mat === 1) { if (bl.heat > 0.12) ignite(bl); }
          else if (bl.mat === 3) { if (bl.heat > tune.breathGlassTime * (sp === 'lava' ? 0.8 : 1)) killBlock(bl, cause, fwx, fwz, 5, 0); }
          else if (sp === 'lava' && bl.heat > 2.0) killBlock(bl, cause, fwx, fwz, 3, 0);  // lava melts brick, slowly
          else if (rng() < 0.015) darken(bl, 0.96);
        }
      } else if (bl.heat > 0) bl.heat = Math.max(0, bl.heat - dt * 0.8);
    }
    if (sp === 'lava') { // where the lava lands it pools on the street
      m.lavaT = (m.lavaT || 0) - dt;
      if (m.lavaT <= 0) {
        m.lavaT = 0.3;
        const t = (my - 0.2) / Math.max(0.15, -dy), d = clamp(t * cp, 4, range * 0.95);
        const px = mx + fwx * d + vspread(1.5), pz = mz + fwz * d + vspread(1.5);
        if (pz < 78) addPuddle(px, pz, 2.4 + vrng(), 6);
      }
    }
    settleColumns();
  } else {
    if (want && !m.empty) { sfx('empty'); showBanner('SIN FURIA: GOLPEA Y PISA PARA RECARGAR', 1.6, '#ff8a3a'); }
    m.empty = want;
    m.breathing = false; m.wasBreathing = false; m.charging = false;
    for (const bl of CITY.blocks) if (bl.heat > 0) bl.heat = Math.max(0, bl.heat - dt * 0.8);
    m.aim += ((sp === 'drag' ? -0.2 : tune.breathPitch) - m.aim) * Math.min(1, dt * 5);
  }
}
// the octopus's tentacles: every moment they tear a few blocks out of the buildings in front and pull them in
function dragBlocks(m, dt, range, half) {
  m.dragT = (m.dragT || 0) - dt;
  if (m.dragT > 0) return;
  m.dragT = 0.11;
  const fwx = Math.sin(m.yaw), fwz = Math.cos(m.yaw), cosA = Math.cos(half), R2 = range * range;
  const pick = [];
  for (const bl of CITY.blocks) {
    if (!bl.alive || bl.y > 20) continue;
    const vx = bl.x - m.x, vz = bl.z - m.z, d2 = vx * vx + vz * vz;
    if (d2 > R2 || d2 < 4) continue;
    const d = Math.sqrt(d2);
    if ((vx * fwx + vz * fwz) / d < cosA) continue;
    pick.push([d2 + bl.y * 3, bl]);
  }
  pick.sort((a, b) => a[0] - b[0]);
  G.curCause = 'drag';
  for (let k = 0; k < Math.min(3, pick.length); k++) {
    const bl = pick[k][1], ddx = m.x - bl.x, ddz = m.z - bl.z, d = Math.hypot(ddx, ddz) || 1;
    killBlock(bl, 'drag', ddx / d, ddz / d, 9 + d * 0.5, 0);
    for (let j = 0; j < 2; j++) fx('drop', bl.x, bl.y, bl.z, vspread(4), vrand(2, 6), vspread(4), 0.7, 0.4, 0.3);
  }
  for (const lp of LAMPS.list) if (lp.ok) { const vx = lp.x - m.x, vz = lp.z - m.z, d = Math.hypot(vx, vz); if (d < range && (vx * fwx + vz * fwz) / d > cosA) breakLamp(lp, -vx / d, -vz / d); }
  settleColumns();
}

// ---- buildings, score, the end ----------------------------------------------------------------------------------------------
function onBuildingDown(b) {
  const mine = PLAYER_CAUSES[b.lastCause] === 1;
  const sz = Math.min(1.6, 0.6 + b.total / 40);
  for (let k = 0; k < 12; k++) fx('dust', b.cx + vspread(5), vrand(0.5, 3), b.cz + vspread(5), vspread(5), vrand(1, 3), vspread(5), vrand(1.3, 2.2), 1.8 * sz, 5.2 * sz);
  fx('ring', b.cx, 0.12, b.cz, 0, 0, 0, 0.7, 3, 12 * sz);
  fxCollapse(b, sz);
  G.shake = Math.max(G.shake, 0.3 + Math.min(0.6, b.total / 90)); rumblePattern(b.total > 40 ? [70, 40, 120, 40, 60] : [50, 30, 70], Math.min(1, 0.3 + b.total / 100));
  cam.kick = Math.max(cam.kick, Math.min(0.8, 0.2 + b.total / 120));
  sfx('collapse', Math.min(1, 0.4 + b.total / 60));
  if (mine && b.total >= 18) startRoar(0.8);
  if (mine) {
    const heal = Math.min(tune.healMax, tune.healBase + tune.healPerBlock * b.total);
    M.hp = Math.min(maxHp(), M.hp + heal * maxHp() / 100);
    const bonus = Math.round(tune.buildingBonus * b.total * comboMult());
    state.score += bonus;
    addPopup(b.cx, b.ny * BS + 2, b.cz, bonus, comboMult(), '+VIDA');
    logEvent({ kind: 'loop', step: 'reward' });
  }
  if (b.main) {
    HX.blackT = 0.9; SHARED.uBlack.value.set(b.cx, b.cz, 56); G.shake = 1;
    showBanner('¡CAYÓ LA TORRE DEL PUERTO! SE APAGAN LAS LUCES', 3.4, '#ffd34a');
    sfx('boom', 1); rumble(1, 260);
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
      M.rage = Math.min(100, M.rage + G.accRage * tune.rageGain * PERK.rage);
      chargeRay(G.accBlocks - (HX.rayKilled || 0));
      logEvent({ kind: 'loop', step: 'reward' });
    }
    logEvent({ kind: 'loop', step: 'result' });
    if (state.t - HX.lastCrash > 0.09) { sfx('crash', Math.min(1, 0.35 + G.accKilled / 14)); HX.lastCrash = state.t; }
    if (G.accGlass > 0 && state.t - HX.lastGlass > 0.1) { sfx('glass', Math.min(1, 0.4 + G.accGlass / 8)); HX.lastGlass = state.t; }
  }
  HX.rayKilled = 0;
  G.accBlocks = G.accPts = G.accRage = G.accKilled = G.accGlass = G.accEnemies = 0; G.accX = G.accY = G.accZ = 0;
  if (HX.combo.t > 0) { HX.combo.t -= dt; if (HX.combo.t <= 0) HX.combo.n = 0; }
  for (let i = HX.popups.length - 1; i >= 0; i--) { HX.popups[i].age += dt; if (HX.popups[i].age > 1.3) HX.popups.splice(i, 1); }
  if (HX.banner) { HX.banner.t -= dt; if (HX.banner.t <= 0) HX.banner = null; }
  HX.hurtT = Math.max(0, HX.hurtT - dt); HX.flashT = Math.max(0, HX.flashT - dt);
}
function checkEnd(dt) {
  const st = state;
  st.city = Math.round(G.destroyed / CITY.total * 1000) / 10;
  if (!st.ending) {
    // the campaign: reaching the goal brings the boss; the level is won when the boss falls
    const reached = st.city >= goalPct();
    if (inCamp() && reached && !BOSS.on) spawnBoss();
    if (M.hp <= 0) { st.ending = 'hp'; HX.endT = 1.6; M.dead = true; sfx('lose'); G.shake = 1; rumble(1, 400); }
    else if (inCamp() ? BOSS.dead : reached) { st.ending = 'win'; HX.endT = inCamp() ? 2.6 : 2.0; sfx('win'); showBanner(inCamp() ? '¡NIVEL SUPERADO!' : '¡CIUDAD ARRASADA!', 2, '#ffd34a'); }
    else if (timed() && !(BOSS.on && !BOSS.dead) && clockT() >= tune.roundTime) { st.ending = 'time'; HX.endT = 1.0; sfx('lose'); }
    if (st.ending) {
      st.gained = 'DESTRUISTE ' + Math.floor(st.city) + '% EN ' + fmtTime(timed() ? Math.min(clockT(), tune.roundTime) : st.t);
      if (inCamp()) campaignEnd(st);
      HX.why = st.ending;
      saveBest(st.score); HX.best = readBest(); HX.place = addTop(st);
    }
  } else {
    HX.endT -= dt;
    if (HX.endT <= 0) { scene = st.ending === 'win' ? 'results' : 'over'; HX.screenT = uiT; }
  }
}
function mirror() {
  const st = state;
  st.hp = Math.round(M.hp * 10) / 10; st.rage = Math.round(M.rage * 10) / 10;
  st.combo = HX.combo.n; st.mult = comboMult(); st.wave = ARMY.w.soldierWave; st.alert = ALERT.lvl;
  st.boss = BOSS.b ? Math.round(BOSS.b.hp) : 0;
  st.margin = Math.max(0, M.hp / maxHp()); st.fire = burning.length; // fire: blocks burning right now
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
  if (state.ending) { cam.yaw += dt * 0.45; cam.pitch += (0.42 - cam.pitch) * Math.min(1, dt); } // the end: a slow turn round the monster
  else if (PL.n > 1 && !ay && M.speed > 2 && !M.dead) cam.yaw += angDiff(cam.yaw, M.yaw) * Math.min(1, dt * 1.6);   // two players: each camera follows behind its monster
  const k = 1 - Math.exp(-8 * dt);
  // aim a little ahead of the monster, so it sits low in the picture and does not hide what it hits
  const ax = M.x + Math.sin(cam.yaw) * 9, az = M.z + Math.cos(cam.yaw) * 9;
  cam.tx += (ax - cam.tx) * k; cam.tz += (az - cam.tz) * k; cam.ty = 9 + Math.min(0, M.y) * 0.4;
  G.shake *= Math.exp(-5 * dt); if (G.shake < 0.01) G.shake = 0;
  const s = G.shake * tune.shake * 1.7 * (calm ? 0.25 : 1);
  cam.kick *= Math.exp(-7 * dt); if (cam.kick < 0.01) cam.kick = 0;
  const kk = cam.kick * tune.shake * (calm ? 0.25 : 1);
  cam.shx = vspread(s / 2); cam.shy = vspread(s / 2) - kk * 1.2; cam.shz = vspread(s / 2);
  cam.roll = vspread(s * 0.018) + Math.sin(state.t * 31) * kk * 0.03; // the picture tilts a little on a heavy blow
  computeCamera();
  // the opening shot: low on the quay, looking up at the monster as it rises, then swinging round behind it
  if (HX.introB < 1) {
    HX.introB = Math.max(HX.introB, clamp((state.t - 1.5) / 1.5, 0, 1));
    if (M.speed > 2 && state.t > 0.4) HX.introB = Math.min(1, HX.introB + dt * 2.5); // walking cuts it short
    const b = HX.introB * HX.introB * (3 - 2 * HX.introB);
    const angI = M.yaw + 0.38, angN = Math.atan2(cam.pos[0] - M.x, cam.pos[2] - M.z);
    const ang = angI + angDiff(angI, angN) * b, r = lerp(24, Math.hypot(cam.pos[0] - M.x, cam.pos[2] - M.z), b);
    cam.pos = [M.x + Math.sin(ang) * r, lerp(2.6, cam.pos[1], b), M.z + Math.cos(ang) * r];
    cam.look = [lerp(M.x, cam.look[0], b), lerp(M.y + 12.5, cam.look[1], b), lerp(M.z, cam.look[2], b)];
  }
}
// a foot comes down: dust or water, a small shake, a thud
function footstep(side) {
  const m = M, s = side ? 1 : -1, x = m.x + Math.cos(m.yaw) * 1.8 * s, z = m.z - Math.sin(m.yaw) * 1.8 * s;
  fxStep(x, z, z > 78.5);
  const K = MK();
  G.shake = Math.max(G.shake, tune.stepShake * K.stepShake);
  breakLamps(m.x, m.z, K.rad + 1.2);
  if (K.puddles && z < 78) addPuddle(x, z, 1.9, 5);
  m.stepT = 0.18;                                               // the body sinks onto the foot (poseMonster)
  cam.kick = Math.max(cam.kick, 0.1 * K.stepShake);
  sfx('step', 0.45 + 0.15 * K.stepShake);
  rumble(0.15 * K.stepShake, 18);
}
function startRoar(v) {
  const m = M;
  if (m.roarCd > 0 || m.dead || state.ending) return;
  m.roarT = 1.25; m.roarCd = 6;
  sfx('roar', v || 1);
  if (state.t > 3) roarBlast();
  G.shake = Math.max(G.shake, 0.45);
}
// the end screens stay alive: the fires keep burning and the camera keeps turning
function endScreenTick(dt) {
  if (PL.n > 1) { endScreenTick2(dt); return; }
  cam.prev = cam.pos.slice(); cam.lprev = cam.look.slice();
  cam.yaw += dt * 0.12; computeCamera();
  fireVisuals(); updateParticles(dt); updateWrecks(dt);
}
function splashes(x, z, n) { fxSplash(x, z, n); }
function updatePlay(dt) {
  if (pressed('KeyP') || pressed('Escape')) { scene = 'pause'; return; }
  if (pressed('KeyR')) { reset(); scene = 'play'; return; }
  if (pressed('KeyV')) toggleCalm();
  if (PL.n > 1) { updatePlay2(dt); return; }   // two players: players.js runs each one, then the world once
  playerPre();
  if (G.freeze > 0) { G.freeze--; playerFrozen(dt); updateParticles(dt * 0.25); return; }   // a heavy hit holds the whole world still
  state.t += dt;
  playerStep(dt);
  worldStep(dt);
}
// ---- one player's part of a step: what was pressed, the moves, the special, the camera -----------------------------------
function playerPre() {
  const m = M, st = state;
  const ctl = !m.dead && !st.ending;
  if (ctl && pressed('KeyJ')) m.bufJ = 0.25;
  if (ctl && pressed('Space')) m.bufS = 0.25;
  if (ctl && pressed('KeyL')) { if (m.ray >= 100) m.bufL = 0.3; else if (!m.rayAsked) { m.rayAsked = true; showBanner('EL RAYO SE CARGA DERRIBANDO EDIFICIOS', 1.8, '#8ae8ff'); sfx('empty'); } }
  m.px = m.x; m.pz = m.z; m.pyaw = m.yaw;
  cam.prev = cam.pos.slice(); cam.lprev = cam.look.slice();
}
function playerFrozen(dt) { M.bufJ -= dt * 0.5; M.bufS -= dt * 0.5; updateCamera(dt); }
function playerStep(dt) {
  const m = M, st = state;
  const ctl = !m.dead && !st.ending;
  m.bufJ -= dt; m.bufS -= dt; m.stompCd -= dt; m.hurtT = Math.max(0, m.hurtT - dt);
  m.roarT = Math.max(0, m.roarT - dt); m.roarCd -= dt; m.flinchT = Math.max(0, m.flinchT - dt); m.squashT = Math.max(0, m.squashT - dt);
  m.stepT = Math.max(0, (m.stepT || 0) - dt); m.hitT = Math.max(0, (m.hitT || 0) - dt);
  m.blinkT -= dt; if (m.blinkT < -0.13) m.blinkT = vrand(2.2, 5);
  if (m.roarT > 0.25 && vrng() < 0.5) { // a roar's hot breath in the air
    const fx0 = Math.sin(m.yaw), fz0 = Math.cos(m.yaw);
    fx('steam', m.x + fx0 * 4.6, m.y + 15.2, m.z + fz0 * 4.6, fx0 * 4 + vspread(1), vrand(1.5, 3), fz0 * 4 + vspread(1), vrand(0.8, 1.2), 0.8, 2.6);
  }
  // the rise from the sea, at the pier
  const rt = st.t - (m.riseAt || 0);
  m.y = -18 * (1 - ease3(rt / 2.4));
  if (m.splash === 0 && rt > 0.05) { m.splash = 1; splashes(m.x, m.z, 26); sfx('splash'); G.shake = 0.6; if (monKind === 'pulpo') showBanner('¡LLEGA POR LA COSTA!', 1.8, '#d49aff'); }
  if (m.splash === 1 && rt > 0.9) { m.splash = 2; splashes(m.x, m.z, 18); sfx('splash', 0.6); }
  if (m.splash === 2 && rt > 1.7) { m.splash = 3; splashes(m.x, m.z, 14); G.shake = 0.5; }
  if (m.splash === 3 && rt > 2.45) { m.splash = 4; startRoar(1); }
  control(dt, ctl);
  const si = Math.floor(m.phase / Math.PI);
  if (si !== m.stepIdx) { m.stepIdx = si; if (m.speed > 2.5 && m.y > -2 && !m.dead) footstep(si & 1); }
  if (m.bufL > 0) m.bufL -= dt;
  if (ctl && m.act === null) {
    if (m.bufL > 0 && m.ray >= 100) { m.bufL = 0; startRay(); } else if (m.bufJ > 0) startPunch(); else if (m.bufS > 0 && m.stompCd <= 0) startStomp();
  }
  if (m.act === 'punch') {
    m.actT += dt;
    if (!m.hitDone && m.actT >= tune.punchTime * 0.40) { m.hitDone = true; doPunch(); }
    if (m.actT >= tune.punchTime) { m.act = null; m.actT = 0; }
  } else if (m.act === 'stomp') {
    m.actT += dt;
    if (!m.hitDone && m.actT >= tune.stompTime * 0.55) { m.hitDone = true; doStomp(); }
    if (m.actT >= tune.stompTime) { m.act = null; m.actT = 0; }
  } else if (m.act === 'ray') {
    m.actT += dt;
    if (!m.hitDone) { rayGlow(dt); if (m.actT >= tune.rayTime * 0.35) { m.hitDone = true; doRay(); } }
    if (m.actT >= tune.rayTime) { m.act = null; m.actT = 0; m.rayAsked = false; }
  }
  breath(dt, ctl);
  if (m.dead) m.deadT += dt;
  if (m.rage >= 99.5 && !m.rageFull) { m.rageFull = true; startRoar(0.7); } else if (m.rage < 90) m.rageFull = false;
  if (HX.beam) { HX.beam.t -= dt; if (HX.beam.t <= 0) HX.beam = null; }
  updateCamera(dt);
  HX.hpShow = M.hp > HX.hpShow ? M.hp : Math.max(M.hp, HX.hpShow - dt * 30);
}
// ---- the world's part: the city, the fire, the army, the streets, the score, the sky, the end ------------------------------
function worldStep(dt) {
  const st = state;
  updateFire(dt); fireVisuals(); settleColumns(); updateBuildings(dt);
  updateDebris(dt); updateParticles(dt); updatePuddles(dt); updatePower(dt);
  updateArmy(dt); updateChallenge(dt); updateStreet(dt); settleColumns();
  scoring(dt);
  // the sky: sunset at the start, night lit by fire at the end
  const glow = Math.min(1, burning.length / 45);
  applyTimeOfDay(nightStart ? 1 : Math.min(1, clockT() / tune.roundTime), glow);
  if (HX.blackT > 0) { HX.blackT -= dt; SHARED.uBlackAmt.value = Math.floor(HX.blackT * 12) % 2 ? 0.15 : 1; }
  else if (SHARED.uBlack.value.z > 0 && CITY.tower && CITY.tower.done) SHARED.uBlackAmt.value = 1;
  ambience(true, M.breathing);
  checkEnd(dt);
  mirror();
  // what the HUD eases toward: a flash when the city drops, the multiplier's pop
  if (st.city > HX.lastCity + 0.4) HX.cityFlash = 0.35;
  HX.lastCity = st.city; HX.cityFlash = Math.max(0, HX.cityFlash - dt);
  const mu = comboMult(); if (mu > HX.lastMult) HX.multPop = 0.6;
  HX.lastMult = mu; HX.multPop = Math.max(0, HX.multPop - dt);
}

// ---- drawing the world ---------------------------------------------------------------------------------------------------------------
const _pv = new THREE.Vector3(), _fist = new THREE.Vector3(), _eye = new THREE.Vector3();
const SKIN = { r: 0.50, g: 0.93, b: 0.20 };
function poseMonster() {
  const m = M, R = monster, a = ALPHA;
  const x = lerp(m.px, m.x, a), z = lerp(m.pz, m.z, a), yaw = m.pyaw + angDiff(m.pyaw, m.yaw) * a;
  const footY = -0.7 * clamp((z - 74) / 6, 0, 1);
  R.root.position.set(x, m.y + footY, z);
  R.root.rotation.y = yaw;
  const walk = clamp(m.speed / (tune.walkSpeed * MK().walk), 0, 1), ph = m.phase;
  const tt = m.act ? m.actT + a * STEP : 0;
  const idle = Math.sin(uiT * 1.7) * 0.5 + 0.5;
  // rest pose
  const sink = (m.stepT || 0) > 0 ? Math.sin(m.stepT / 0.18 * Math.PI) : 0;   // the weight lands on the foot
  R.body.position.y = Math.abs(Math.sin(ph)) * 0.55 * walk + idle * 0.08 - 0.5 * sink * walk;
  R.body.position.z = 0;
  R.body.rotation.x = 0;
  R.spine.rotation.set(0.14 + idle * 0.02, Math.sin(ph) * 0.12 * walk, 0);
  R.neck.rotation.x = 0.35; R.jaw.rotation.x = 0.05 + (m.breathing ? 0.0 : 0);
  R.spine.rotation.z = Math.sin(ph) * 0.06 * walk;                               // the weight rolls from foot to foot
  const br = 1 + 0.025 * Math.sin(uiT * 1.8); R.spine.scale.set(br, 1, br);        // breathing
  R.neck.rotation.y = Math.sin(uiT * 0.45) * 0.18 * (1 - walk);                    // looking about when still
  R.head.rotation.z = 0;
  for (let i = 0; i < 2; i++) {
    const s = i === 0 ? 1 : -1;
    R.legs[i].hp.rotation.x = -Math.sin(ph) * 0.62 * walk * s;
    R.legs[i].kn.rotation.x = Math.max(0, Math.sin(ph) * s) * 0.9 * walk + 0.05;
    R.arms[i].sh.rotation.x = Math.sin(ph) * 0.45 * walk * s + 0.1;
    R.arms[i].sh.rotation.z = (i === 0 ? -1 : 1) * 0.12;
    R.arms[i].el.rotation.x = -0.45;
  }
  if (R.tail.length) R.tail.forEach((t, i) => { t.rotation.y = Math.sin(uiT * 1.6 + i * 0.7 - ph * 0.5) * (0.12 + 0.18 * walk); t.rotation.x = i === 0 ? -0.12 : 0.04; });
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
    R.body.position.z = 1.3 * clamp((lean - 0.14) / 0.26, -0.5, 1);           // the whole body lunges into the blow
    if (m.hitT > 0) R.body.position.z -= 0.6 * m.hitT / 0.15;                // and is thrown back a little by what it hits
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
  // a roar: head up, jaw wide, arms out, the head shaking
  if (m.roarT > 0 && !m.act && !m.breathing && !m.dead) {
    const u = 1 - m.roarT / 1.25, w = clamp(Math.min(u / 0.18, (1 - u) / 0.25), 0, 1);
    R.neck.rotation.x = lerp(R.neck.rotation.x, -0.25, w); R.jaw.rotation.x = lerp(R.jaw.rotation.x, 0.95, w);
    R.spine.rotation.x = lerp(R.spine.rotation.x, -0.16, w);
    R.head.rotation.z = Math.sin(uiT * 32) * 0.045 * w;
    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? -1 : 1;
      R.arms[i].sh.rotation.z = lerp(R.arms[i].sh.rotation.z, s * 0.75, w);
      R.arms[i].sh.rotation.x = lerp(R.arms[i].sh.rotation.x, -0.7, w);
      R.arms[i].el.rotation.x = lerp(R.arms[i].el.rotation.x, -0.9, w);
    }
  }
  // the beam: rear back while it gathers, then the head snaps forward and the jaw opens wide
  if (m.act === 'ray') {
    const u = clamp(tt / tune.rayTime, 0, 1), k = u < 0.35 ? ease3(u / 0.35) : 1 - Math.max(0, (u - 0.7) / 0.3);
    const back = u < 0.35 ? k : 0;
    R.spine.rotation.x = 0.14 - 0.35 * back + (u >= 0.35 ? 0.25 * k : 0);
    R.neck.rotation.x = 0.35 - 0.3 * back + (u >= 0.35 ? 0.25 * k : 0); R.jaw.rotation.x = 0.15 + 0.85 * k;
    R.arms[0].sh.rotation.x = -0.9 * k; R.arms[1].sh.rotation.x = -0.9 * k;
    R.arms[0].sh.rotation.z = -0.6 * k; R.arms[1].sh.rotation.z = 0.6 * k;
  }
  // fire: the head tips to aim and the jaw opens
  if (m.breathing) {
    R.neck.rotation.x = 0.35 - m.aim * 0.9; R.jaw.rotation.x = 0.7;
    R.spine.rotation.x = -0.08 + (-m.aim) * 0.2;
    R.arms[0].sh.rotation.x = 0.4; R.arms[1].sh.rotation.x = 0.4;
  }
  if (m.dead) { const u = clamp(m.deadT / 1.3, 0, 1); R.body.rotation.x = -1.35 * ease3(u); R.body.position.y -= 3 * ease3(u); R.jaw.rotation.x = 0.8; }
  // a heavy hit knocks the body back; a stomp squashes it
  if (m.flinchT > 0) { const k = m.flinchT / 0.35; R.spine.rotation.x -= 0.28 * k; R.neck.rotation.x -= 0.2 * k; }
  const sq = m.squashT > 0 ? m.squashT / 0.3 : 0;
  R.body.scale.set(1 + 0.07 * sq, 1 - 0.11 * sq, 1 + 0.07 * sq);
  const blink = m.blinkT < 0 && m.blinkT > -0.13;
  R.eyes.forEach(e => { e.scale.y = blink ? 0.15 : 1; });
  // where the fist and the eyes are now: a light trail behind a swing, eyes that glow at night
  R.root.updateMatrixWorld(true);
  const pu = m.act === 'punch' ? clamp(tt / tune.punchTime, 0, 1) : 0;
  if (R.extra) { R.extra(m, tt, walk); R.root.updateMatrixWorld(true); }
  const fo = MK().fist;
  if (pu > 0.22 && pu < 0.62) { R.arms[m.arm].el.localToWorld(_fist.set(fo[0], fo[1], fo[2])); HX.trail.push([_fist.x, _fist.y, _fist.z]); if (HX.trail.length > 7) HX.trail.shift(); }
  else if (HX.trail.length) HX.trail.shift();
  HX.trail.forEach((p, i) => fxNow('glow', p[0], p[1], p[2], 0.7 + i * 0.12, 1.0, 0.95, 0.75, (i + 1) / HX.trail.length, 0.8));
  const nt = SHARED.uNight.value, lit = Math.max(nt, m.roarT > 0 ? 1 : 0, m.breathing ? 1 : 0);
  if (lit > 0.2 && !blink && !m.dead) for (const e of R.eyes) { e.getWorldPosition(_eye); fxNow('glow', _eye.x, _eye.y, _eye.z, 0.75, 1.0, 0.9, 0.35, 1, 0.3 + 0.8 * lit); }
  // hurt: the skin goes white
  const f = m.hurtT > 0 ? Math.min(1, m.hurtT * 4) : 0;
  const sk = R.skin.rgb;
  R.skin.mat.uniforms.uBase.value.set(lerp(sk[0], 1, f), lerp(sk[1], 0.45, f), lerp(sk[2], 0.4, f));
}
function placeCamera() {
  const a = ALPHA;
  camera.position.set(lerp(cam.prev[0], cam.pos[0], a) + cam.shx, lerp(cam.prev[1], cam.pos[1], a) + cam.shy, lerp(cam.prev[2], cam.pos[2], a) + cam.shz);
  camera.lookAt(lerp(cam.lprev[0], cam.look[0], a), lerp(cam.lprev[1], cam.look[1], a), lerp(cam.lprev[2], cam.look[2], a));
  if (cam.roll) camera.rotateZ(cam.roll);
  if (cam.fov !== tune.camFov) { cam.fov = tune.camFov; camera.fov = cam.fov; camera.updateProjectionMatrix(); }
  camera.updateMatrixWorld(true);
}
function titleCamera() { // a slow look over the city from the sea, before the monster rises
  const a = Math.sin(uiT * 0.22) * 0.38;
  cam.prev = cam.pos = [Math.sin(a) * 118, 44, 14 + Math.cos(a) * 118];
  cam.lprev = cam.look = [0, 9, 10];
  cam.shx = cam.shy = cam.shz = 0; cam.roll = 0;
}
function renderWorld(showMonster) {
  if (!renderer) return;
  syncBlocks(); syncDebris(); syncArmy(); syncProps(); syncStreet();
  collectSprites(); challengeSprites();
  monster.root.visible = showMonster;
  if (showMonster) { poseMonster(); poseBoss(); drawBeam(); drawPuddles(); }
  drawLamps();
  // the lights of this drawing: the breath (at the mouth and down the flame), burning wrecks, then fx.js's own
  const given = [];
  if (showMonster && M.breathing && !M.charging) {   // the special lights the street in its own colour
    const p = M.mouth, d = M.fdir, r = tune.breathRange * 0.5, sp = MK().special, c = sp === 'fire' || sp === 'lava' ? [1.6, 0.78, 0.25] : MK().beam.map(v => v * 1.4);
    given.push([p[0], p[1], p[2], 15, c[0] * 0.95, c[1], c[2]], [p[0] + d[0] * r, p[1] + d[1] * r, p[2] + d[2] * r, 22, c[0], c[1] * 0.95, c[2] * 0.9]);
  }
  armyLights(given); bossLights(given);
  if (showMonster) puddleLights(given);
  uploadLights(given);
  syncParticles();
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
function hints1() { const n = MK().spName, sp = n.length > 6 ? ' ' : '  '; return ['WASD: CAMINAR', 'J: GOLPE', 'ESPACIO: PISOTÓN', 'K: ' + n, 'L: RAYO'].join(sp); }
const HINTS2 = 'FLECHAS/RATÓN: CÁMARA  P: PAUSA  M: SONIDO  R: REINICIAR';
const HINTS3 = 'V: CÁMARA TRANQUILA (MENOS TEMBLOR)';
function padHints() { return ['STICK: CAMINAR  A: GOLPE  B: PISOTÓN  X/RT: ' + MK().spName, 'LB/LT: RAYO  STICK DERECHO: CÁMARA  START: PAUSA']; }
const TOUCH_HINTS = ['ARRASTRA LA PANTALLA PARA GIRAR LA CÁMARA', 'DERRIBA EDIFICIOS PARA CARGAR EL RAYO'];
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
// ?poster=1: no HUD, only the title over the picture, for a clean image of the game (the link's preview)
function posterMode() { return params.get('poster') === '1'; }
function drawTitleWord(g, y) { // each letter drops in, then the title bobs as if it floated on the sea
  const full = 'APLASTA CIUDAD', x0 = Math.floor((RW - textW(full, 4)) / 2);
  const word = (w, x, bands, i0) => {
    for (let i = 0; i < w.length; i++) {
      const k = i0 + i, d = clamp((uiT - 0.1 - k * 0.06) / 0.5, 0, 1);
      textFx(g, w[i], x + i * 24, y + Math.round(-60 * (1 - ease3(d)) + Math.sin(uiT * 2.6 + k * 0.6) * 1.4 * d), bands, { scale: 4, outline: '#2a0610' });
    }
  };
  word('APLASTA', x0, FX.fire, 0); word('CIUDAD', x0 + textW('APLASTA ', 4), FX.gold, 7);
}
function drawPlayHud() {
  const g = hud, st = state, m = M;
  if (posterMode()) { drawTitleWord(g, 10); return; }
  // health and fury
  panel5(g, 2, 2, 120, 35);
  text5(g, 'VIDA', 5, 6, COL.white);
  const hf = m.hp / maxHp();
  bar5(g, 38, 5, 80, 7, hf, hf > 0.5 ? COL.green : hf > 0.25 ? COL.yellow : (Math.floor(uiT * 6) % 2 ? COL.red : '#ffffff'));
  const hx0 = 39 + Math.round(78 * clamp(hf, 0, 1)), hx1 = 39 + Math.round(78 * clamp(HX.hpShow / maxHp(), 0, 1));
  if (hx1 > hx0) { g.fillStyle = '#ffffff'; g.fillRect(hx0, 6, hx1 - hx0, 5); } // the health just lost, draining away
  text5(g, 'FURIA', 5, 16, COL.orange);
  const full = m.rage >= 99;
  bar5(g, 38, 15, 80, 7, m.rage / 100, m.rage < 20 ? '#c0541a' : full && Math.floor(uiT * 5) % 2 ? COL.yellow : COL.orange);
  if (full) { g.fillStyle = '#fff2a0'; g.fillRect(39 + Math.floor((uiT * 90) % 75), 16, 3, 5); } // full: a glint runs along it
  const bc = MK().beamHex;
  text5(g, 'RAYO', 5, 26, bc);
  const rr = m.ray >= 100;
  bar5(g, 38, 25, 80, 7, m.ray / 100, rr ? (Math.floor(uiT * 5) % 2 ? '#ffffff' : bc) : '#3a8cc0');
  if (muted) text5(g, 'SIN SONIDO', 5, 40, COL.gray);
  if (calm) text5(g, 'CÁMARA TRANQUILA', 5, muted ? 49 : 40, COL.gray);
  // the clock and the city bar
  panel5(g, 146, 2, 92, 46);
  const left = timed() ? Math.max(0, tune.roundTime - clockT()) : 999, duel = BOSS.on && !BOSS.dead;
  if (duel) textFx(g, 'JEFE', 192, 6, Math.floor(uiT * 3) % 2 ? FX.red : FX.white, { scale: 2, align: 'center' });
  else if (timed()) textFx(g, fmtTime(left), 192, 6, left < 30 && Math.floor(uiT * 4) % 2 ? FX.red : FX.white, { scale: 2, align: 'center' });
  else { textFx(g, fmtTime(st.t), 192, 6, FX.white, { scale: 2, align: 'center' }); text5(g, 'LIBRE', 236, 6, COL.gray, { align: 'right' }); }
  if (inCamp() && !duel) text5(g, 'N' + (camp.lvl + 1), 149, 6, COL.yellow);
  bar5(g, 152, 22, 80, 7, st.city / 100, HX.cityFlash > 0 && Math.floor(uiT * 20) % 2 ? COL.yellow : '#e0e0ff', '#222');
  g.fillStyle = COL.yellow; g.fillRect(152 + 1 + Math.round(78 * goalPct() / 100), 20, 1, 11);
  text5(g, 'CIUDAD ' + Math.floor(st.city) + '%', 192, 31, COL.white, { align: 'center' });
  drawAlert(g, 192, 40);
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
  if (HX.multPop > 0) { // the multiplier goes up: it pops under the score
    g.globalAlpha = clamp(HX.multPop / 0.3, 0, 1);
    text5(g, '¡X' + comboMult() + '!', 322, 46 - Math.round(Math.max(0, HX.multPop - 0.45) * 30), COL.yellow, { scale: 2, align: 'center', shadowColor: '#5a1010' });
    g.globalAlpha = 1;
  }
  // popups over where the points came from
  for (const p of HX.popups) {
    const s = project(p.x, p.y + p.age * 5, p.z);
    if (!s) continue;
    g.globalAlpha = clamp(1.6 - p.age * 1.2, 0, 1);
    const txt = p.label ? p.label + ' +' + p.val : '+' + p.val + (p.mult > 1 ? ' X' + p.mult : '');
    const big = p.val >= 300, hop = p.age < 0.16 ? Math.round((0.16 - p.age) * 40) : 0; // it hops in; the big ones are drawn big
    text5(g, txt, clamp(s[0], 40, RW - 40), clamp(s[1] - hop, 44, RH - 22), p.label ? COL.green : p.mult > 2 || p.val >= 300 ? COL.yellow : COL.white, { align: 'center', scale: big ? 2 : 1, shadowColor: big ? '#3a1010' : undefined });
    g.globalAlpha = 1;
  }
  // a banner for what is arriving
  if (HX.banner) {
    const b = HX.banner, a = clamp(b.t / 0.4, 0, 1), off = Math.round((1 - ease3((b.max - b.t) / 0.22)) * -RW); // it slides in
    g.globalAlpha = a;
    const sc = b.text.length > 24 ? 1 : 2, bh = sc * 7 + 10, by = 52;
    box5(g, off, by, RW, bh, 'rgba(8,4,16,0.66)');
    g.fillStyle = b.color; g.fillRect(off, by, RW, 1); g.fillRect(off, by + bh - 1, RW, 1);
    if (sc === 2) textFx(g, b.text, RW / 2 + off, by + 5, bandsOf(b.color), { scale: 2, align: 'center' });
    else text5(g, b.text, RW / 2 + off, by + 5, b.color, { align: 'center' });
    if (b.max - b.t < 0.1) { g.fillStyle = 'rgba(255,255,255,0.45)'; g.fillRect(0, by, RW, bh); }
    g.globalAlpha = 1;
  }
  // the controls, always on screen: all of them at the start, the keys that matter afterwards
  if (scene !== 'play') { /* a menu is open over the game: it lists the keys itself */ }
  else if (st.t < 18 && !BOSS.on) {
    g.globalAlpha = clamp((18 - st.t) / 2, 0, 1);
    const H = inputMode === 'pad' ? padHints() : inputMode === 'touch' ? TOUCH_HINTS : [hints1(), HINTS2, HINTS3];
    const y0 = 213 - H.length * 9 - 3;
    panel5(g, 24, y0 - 4, 336, H.length * 9 + 4);
    H.forEach((h, i) => text5(g, h, RW / 2, y0 + i * 9, i ? COL.gray : COL.white, { align: 'center' }));
    g.globalAlpha = 1;
  } else if (BOSS.on && !BOSS.dead) { /* the boss's bar takes the bottom of the screen */ }
  else if (inputMode === 'kb') text5(g, 'P PAUSA  M SONIDO  V TEMBLOR  R REINICIAR', RW - 3, 207, COL.gray, { align: 'right' });
  else if (inputMode === 'pad') text5(g, 'START PAUSA  SELECT REINICIAR', RW - 3, 207, COL.gray, { align: 'right' });
  // the beam: the whole screen flashes white-blue
  if (HX.flashT > 0) { const c = MK().beam; g.fillStyle = 'rgba(' + Math.round(150 + 105 * c[0]) + ',' + Math.round(150 + 105 * c[1]) + ',' + Math.round(150 + 105 * c[2]) + ',' + clamp(HX.flashT * 2.2, 0, 0.6).toFixed(2) + ')'; g.fillRect(0, 0, RW, RH); }
  // a hit on the monster: the edges go red
  if (HX.hurtT > 0) { g.fillStyle = 'rgba(255,30,10,' + (clamp(HX.hurtT * 1.6, 0, 0.5)).toFixed(2) + ')'; g.fillRect(0, 0, RW, 3); g.fillRect(0, RH - 3, RW, 3); g.fillRect(0, 0, 3, RH); g.fillRect(RW - 3, 0, 3, RH); }
  // low on health: the edges beat red like a heart
  if (hf < 0.3 && !st.ending) {
    const beat = Math.pow(Math.max(0, Math.sin(uiT * 6.5)), 6);
    if (beat > 0.05) { const w = 2 + Math.round(4 * beat); g.fillStyle = 'rgba(255,20,10,' + (0.35 * beat).toFixed(2) + ')'; g.fillRect(0, 0, RW, w); g.fillRect(0, RH - w, RW, w); g.fillRect(0, 0, w, RH); g.fillRect(RW - w, 0, w, RH); }
  }
  // the last stretch: a red frame
  drawBossBar();
  if (left < 15 && !st.ending && !(BOSS.on && !BOSS.dead)) { g.fillStyle = 'rgba(255,40,20,0.35)'; if (Math.floor(uiT * 3) % 2) { g.fillRect(0, 0, RW, 1); g.fillRect(0, RH - 1, RW, 1); } }
  if (st.ending === 'win' && scene === 'play') textFx(g, inCamp() ? '¡NIVEL SUPERADO!' : '¡CIUDAD ARRASADA!', RW / 2, 90, FX.gold, { scale: 3, align: 'center' });
}
function dimAll(a) { hud.fillStyle = 'rgba(8,4,16,' + a + ')'; hud.fillRect(0, 0, RW, RH); }
function guideRows() { // the controls for what the player is using, in two columns
  const sp = MK();
  if (inputMode === 'pad') return [[['STICK', 'CAMINAR'], ['STICK DER.', 'CÁMARA'], ['A', 'GOLPE'], ['B', 'PISOTÓN'], ['X / RT', sp.spName], ['LB / LT', 'RAYO']],
    [['START', 'JUGAR / PAUSA'], ['SELECT', 'REINICIAR'], ['Y', 'OTRA CIUDAD'], ['CRUCETA', 'MODO, MONSTRUO'], ['L3 / R3', 'NOCHE (MENÚ)']]];
  if (inputMode === 'touch') return [[['PALANCA', 'CAMINAR'], ['ARRASTRA', 'GIRAR CÁMARA'], ['GOLPE', 'PUÑETAZO']],
    [['PISOTÓN', 'ONDA DE CHOQUE'], [sp.spName, 'MANTÉN PULSADO'], ['RAYO', 'CUANDO ESTÉ CARGADO']]];
  return [[['WASD', 'CAMINAR'], ['FLECHAS/RATÓN', 'CÁMARA'], ['J', 'GOLPE'], ['ESPACIO', 'PISOTÓN'], ['K (MANTENER)', sp.spName], ['L', 'RAYO']],
    [['P', 'PAUSA'], ['M', 'SONIDO'], ['V', 'MENOS TEMBLOR'], ['R', 'REINICIAR'], ['N', 'OTRA CIUDAD'], ['T', 'NOCHE (EN EL MENÚ)']]];
}
function drawGuide(g, y) {
  const [colA, colB] = guideRows();
  const gap = Math.max(colA.length, colB.length) > 5 ? 10 : 12;
  colA.forEach((r, i) => { key5(g, r[0], 98, y + i * gap); text5(g, r[1], 104, y + i * gap, COL.white); });
  colB.forEach((r, i) => { key5(g, r[0], 250, y + i * gap); text5(g, r[1], 256, y + i * gap, COL.white); });
}
function drawTop(g, y, mark) { // the five best rounds as a small table
  const top = readTop();
  text5(g, mode === 'daily' ? 'RETO DE HOY · ' + dayLabel() + ' · CIUDAD ' + cityNum : 'MEJORES PUNTAJES · ' + MODE_NAME[mode], RW / 2, y, COL.yellow, { align: 'center' });
  for (let i = 0; i < 5; i++) {
    const r = top[i], yy = y + 11 + i * 10, c = i + 1 === mark ? COL.yellow : i === 0 ? COL.white : COL.gray;
    text5(g, String(i + 1), 30, yy, COL.orange);
    if (!r) { text5(g, '-', 120, yy, '#6a6080', { align: 'right' }); continue; }
    text5(g, String(r.s), 120, yy, c, { align: 'right' });
    text5(g, r.p + '%' + (r.w ? '*' : ''), 176, yy, c, { align: 'right' });
    text5(g, 'CIUDAD ' + r.c, 186, yy, c);
    if (r.m && MON[r.m]) text5(g, MON[r.m].tag, 252, yy, c);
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
// the menu's monster card: its name, what it is good at, three bars, and the monster itself turning in a window
const PREV = { scene: null, cam: null, models: {}, box: new THREE.Box3(), v: new THREE.Vector3() };
function previewModel(kind) {
  if (!PREV.scene) {
    PREV.scene = new THREE.Scene();
    PREV.cam = new THREE.PerspectiveCamera(30, 1, 0.5, 300);
    const floor = new THREE.Mesh(makeBox(40, 1, 40, 2), ps1Mat({ mat: 5, base: [1, 1, 1], texel: 8 }));
    floor.position.y = -0.5; PREV.scene.add(floor);
  }
  let it = PREV.models[kind];
  if (!it) {
    const R = MON_MAKE[kind]();
    restPose(R, 0); R.root.updateMatrixWorld(true);
    PREV.box.setFromObject(R.root);
    const size = PREV.box.getSize(new THREE.Vector3()), mid = PREV.box.getCenter(new THREE.Vector3());
    it = PREV.models[kind] = { R, h: Math.max(size.y, size.x * 0.75, size.z * 0.6), cy: mid.y };
    R.root.visible = false; PREV.scene.add(R.root);
  }
  return it;
}
function drawMonsterPreview(x, y, w, h) {
  if (!renderer) return;
  const it = previewModel(monKind);
  for (const k in PREV.models) PREV.models[k].R.root.visible = k === monKind;
  const R = it.R;
  restPose(R, uiT);
  R.root.rotation.y = 0.6 + uiT * 0.55;
  const d = it.h * 2.9;
  PREV.cam.aspect = w / h; PREV.cam.updateProjectionMatrix();
  PREV.cam.position.set(0, it.cy + it.h * 0.55, d); PREV.cam.lookAt(0, it.cy * 0.9, 0); PREV.cam.updateMatrixWorld(true);
  renderer.setScissorTest(true);
  renderer.setScissor(x, RH - y - h, w, h); renderer.setViewport(x, RH - y - h, w, h);
  renderer.setClearColor(nightStart ? 0x0a0818 : 0x2a1030, 1);
  renderer.render(PREV.scene, PREV.cam);
  renderer.setScissorTest(false); renderer.setViewport(0, 0, RW, RH); renderer.setClearColor(0x000000, 1);
}
function statBar(g, label, v, x, y) {
  text5(g, label, x, y, COL.gray);
  for (let i = 0; i < 5; i++) { g.fillStyle = i < v ? COL.yellow : 'rgba(255,255,255,0.14)'; g.fillRect(x + 62 + i * 9, y, 7, 5); }
}
function drawMonsterCard(g, y) {
  const K = MK(), n = MON_ORDER.indexOf(monKind) + 1;
  const keys = inputMode === 'touch' ? 'TOCA MONSTRUO PARA CAMBIAR' : keyName('↑ ↓', 'CRUCETA ↑ ↓') + ': CAMBIAR';
  text5(g, 'MONSTRUO ' + n + ' DE ' + MON_ORDER.length + ' · ' + keys, 16, y, COL.gray);
  textFx(g, K.name, 16, y + 9, monKind === 'pulpo' ? FX.white : FX.gold, { scale: 2 });
  const parts = K.line.split(' · ');
  text5(g, parts[0], 16, y + 27, COL.white);
  if (parts[1]) text5(g, parts[1], 16, y + 36, COL.orange);
  statBar(g, 'VIDA', K.stats[0], 16, y + 47);
  statBar(g, 'FUERZA', K.stats[1], 16, y + 56);
  statBar(g, 'VELOCIDAD', K.stats[2], 16, y + 65);
  text5(g, 'K: ' + K.spName, 136, y + 47, COL.orange);
}
function drawTitleHud() {
  const g = hud;
  g.fillStyle = 'rgba(8,4,16,0.16)'; g.fillRect(0, 0, RW, RH);
  topShade(80, 0.8);
  if (posterMode()) { drawTitleWord(g, 9); return; }
  const gr = g.createLinearGradient(0, 104, 0, RH); gr.addColorStop(0, 'rgba(8,4,16,0)'); gr.addColorStop(0.3, 'rgba(8,4,16,0.55)'); gr.addColorStop(1, 'rgba(8,4,16,0.85)');
  g.fillStyle = gr; g.fillRect(0, 104, RW, RH - 104);
  drawTitleWord(g, 9);
  text5(g, mode === 'vs' ? 'DOS MONSTRUOS · UNA CIUDAD · PANTALLA DIVIDIDA' : mode === 'coop' ? 'DOS MONSTRUOS JUNTOS · PANTALLA DIVIDIDA' : inCamp() ? 'NIVEL ' + (camp.lvl + 1) + ' DE ' + CAMP_LEVELS.length + ' · ' + LV().name : 'UN MONSTRUO · UNA CIUDAD · ' + (timed() ? Math.round(tune.roundTime / 60) + ' MINUTOS' : 'SIN RELOJ'), RW / 2, 45, inCamp() ? COL.yellow : COL.white, { align: 'center' });
  const goal = mode === 'vs' ? 'DERRIBA AL OTRO MONSTRUO: GANA QUIEN GANE 2 RONDAS' : mode === 'coop' ? 'JUNTOS: DERRIBEN EL ' + tune.winPercent + '% DE LA CIUDAD EN 4 MINUTOS' : inCamp() ? 'DERRIBA EL ' + goalPct() + '% Y VENCE AL JEFE: ' + BOSS_KINDS[LV().boss].name
    : timed() ? 'DERRIBA EL ' + tune.winPercent + '% DE LA CIUDAD ANTES DE QUE SE ACABE EL TIEMPO'
    : 'DERRIBA EL ' + tune.winPercent + '% DE LA CIUDAD ANTES DE QUE EL EJÉRCITO TE DERRIBE', gw = textW(goal) + 12;
  box5(g, Math.floor((RW - gw) / 2), 55, gw, 12, 'rgba(160,30,18,0.88)', '#2a0610');
  g.fillStyle = 'rgba(255,200,120,0.5)'; g.fillRect(Math.floor((RW - gw) / 2) + 1, 56, gw - 2, 1);
  text5(g, goal, RW / 2, 58, COL.yellow, { align: 'center', shadowColor: '#4a0a08' });
  // which city this is, the sky, and how to get another
  const sky = nightStart ? 'DE NOCHE' : 'AL ATARDECER';
  const cl = inCamp() ? (camp.perks.length ? 'PODERES: ' + camp.perks.length + ' · ' : '') + sky + (camp.lvl > 0 && inputMode !== 'touch' ? '  ·  ' + keyName('N', 'Y') + ': EMPEZAR DE CERO' : '')
    : mode === 'daily' ? 'RETO DEL ' + dayLabel() + ' · CIUDAD ' + cityNum + ' · ' + sky
    : 'CIUDAD ' + cityNum + ' · ' + sky + (inputMode === 'touch' ? '' : '  ·  ' + keyName('N', 'Y') + ': OTRA CIUDAD');
  text5(g, cl, RW / 2, 71, COL.white, { align: 'center' });
  // the mode, with arrows to change it
  const ml = '< ' + MODE_NAME[mode] + ' >', mw = textW(ml, 2) + 16;
  panel5(g, Math.floor((RW - mw) / 2), 80, mw, 19, { fill: 'rgba(26,12,40,0.82)', edge: 'rgba(255,170,90,0.7)' });
  textFx(g, ml, RW / 2, 83, mode === 'daily' || inCamp() ? FX.fire : FX.gold, { scale: 2, align: 'center' });
  const sub = inputMode === 'touch' ? '' : keyName('← →', 'CRUCETA ← →') + ': MODO' + (inCamp() ? '' : '  ·  ' + keyName('T', 'L3') + ': ' + (nightStart ? 'ATARDECER' : 'NOCHE')) + (canInstall() && inputMode !== 'touch' ? '  ·  I: INSTALAR' : '');
  if (sub) text5(g, sub, RW / 2, 101, COL.gray, { align: 'center' });
  if (twoP()) { drawTitle2(g); if (inputMode !== 'touch') pill(g, keyName('ENTER', 'START') + ': JUGAR', 198, Math.floor(uiT * 2) % 2 === 0); else text5(g, 'PARA 2 JUGADORES CONECTA CONTROLES O UN TECLADO', RW / 2, 200, COL.yellow, { align: 'center' }); return; }
  // the panel: the monster card most of the time; the controls and the best rounds take turns with it
  const cyc = (uiT % 16), recent = uiT - monPickT < 8;
  const show = recent || cyc < 8 ? 'card' : (cyc < 12 || !readTop().length) ? 'guide' : 'top';
  panel5(g, 8, 109, 368, 82);
  if (show === 'card') {
    drawMonsterCard(g, 114);
    const px = 262, py = 113, pw = 108, ph = 74;
    g.clearRect(px, py, pw, ph);
    g.strokeStyle = 'rgba(255,170,90,0.7)'; g.lineWidth = 1; g.strokeRect(px - 0.5, py - 0.5, pw + 1, ph + 1);
    drawMonsterPreview(px, py, pw, ph);
  } else if (show === 'top') drawTop(g, 115, 0); else drawGuide(g, 116);
  if (inputMode !== 'touch') pill(g, keyName('ENTER', 'START') + ': JUGAR', 198, Math.floor(uiT * 2) % 2 === 0);
}
function drawPauseHud() {
  dimAll(0.6);
  textFx(hud, 'PAUSA', RW / 2, 18, FX.white, { scale: 5, align: 'center' });
  const rows = guideRows().flat(), gap = rows.length > 10 ? 10 : 11, h = rows.length * gap + 10;
  panel5(hud, 60, 50, 264, h);
  controlsList(hud, 57, gap);
  text5(hud, MK().name + ' · ' + MODE_NAME[mode] + ' · CIUDAD ' + cityNum, RW / 2, 50 + h + 3, COL.gray, { align: 'center' });
  if (inputMode !== 'touch') pill(hud, keyName('P', 'START') + ': SEGUIR', 197, Math.floor(uiT * 2) % 2 === 0);
}
function countUp(v) { return Math.round(v * ease3((uiT - HX.screenT) / 1.1)); }
function downLine() { const d = state.dn; return 'SOLDADOS ' + d.s + ' · TANQUES ' + d.t + ' · HELICÓPTEROS ' + d.h; }
function statCard(y0, rows) { // a panel with the round's figures
  panel5(hud, 30, y0, 324, 92);
  rows.forEach(r => r());
}
function bestLine(st) {
  if (HX.place > 0) return () => text5(hud, '¡NUEVO RÉCORD! PUESTO ' + HX.place + ' DE 5', RW / 2, 118, Math.floor(uiT * 4) % 2 ? COL.yellow : COL.white, { align: 'center' });
  const top = readTop();
  return () => text5(hud, 'MEJOR EN ' + MODE_NAME[mode] + ': ' + Math.max(top[0] ? top[0].s : 0, st.score), RW / 2, 118, COL.gray, { align: 'center' });
}
function endButtons() { // what to do next: a new city, or this one again
  if (inputMode === 'touch') return;
  if (inCamp()) {
    const lbl = state.ending !== 'win' ? 'REINTENTAR NIVEL ' + (camp.lvl + 1) : HX.campDone ? 'CAMPAÑA NUEVA' : 'ELEGIR UN PODER';
    pill(hud, keyName('ENTER', 'START') + ': ' + lbl, 188, Math.floor(uiT * 2) % 2 === 0); return;
  }
  if (mode === 'daily') { pill(hud, keyName('ENTER', 'START') + ': OTRA VEZ EL RETO', 188, Math.floor(uiT * 2) % 2 === 0); return; }
  text5(hud, keyName('R', 'SELECT') + ': REPETIR CIUDAD ' + cityNum, RW / 2, 168, COL.gray, { align: 'center' });
  pill(hud, keyName('ENTER', 'START') + ': CIUDAD NUEVA', 188, Math.floor(uiT * 2) % 2 === 0);
}
function drawOverHud() {
  const st = state;
  if (PL.n > 1) { dimAll(0.55); textFx(hud, HX.why === 'time' ? 'SE ACABÓ EL TIEMPO' : '¡LOS DERRIBARON!', RW / 2, 30, FX.red, { scale: 3, align: 'center' });
    statCard(68, [() => text5(hud, st.gained, RW / 2, 76, COL.white, { align: 'center' }), () => textFx(hud, 'PUNTOS ' + countUp(st.score), RW / 2, 92, FX.gold, { scale: 2, align: 'center' }), bestLine(st)]);
    if (inputMode !== 'touch') pill(hud, 'ENTER: OTRA VEZ', 188, Math.floor(uiT * 2) % 2 === 0); return; }
  dimAll(0.55);
  topShade(80, 0.6);
  textFx(hud, HX.why === 'time' ? 'SE ACABÓ EL TIEMPO' : '¡TE DERRIBARON!', RW / 2, 30, FX.red, { scale: 3, align: 'center' });
  statCard(68, [
    () => text5(hud, st.gained, RW / 2, 76, COL.white, { align: 'center' }),
    () => textFx(hud, 'PUNTOS ' + countUp(st.score), RW / 2, 92, FX.gold, { scale: 2, align: 'center' }),
    bestLine(st),
    () => text5(hud, downLine(), RW / 2, 132, COL.gray, { align: 'center' }),
    () => text5(hud, inCamp() ? 'NIVEL ' + (camp.lvl + 1) + ' · ' + LV().name + ' · META: ' + goalPct() + '% Y EL JEFE' : MK().tag + ' · ' + MODE_NAME[mode] + ' · META: ' + tune.winPercent + '% DE LA CIUDAD ' + cityNum, RW / 2, 146, COL.gray, { align: 'center' }),
  ]);
  endButtons();
}
function drawResultsHud() {
  const st = state;
  if (PL.n > 1) { dimAll(0.5);
    const vs = PL.mode === 'vs', w = vs ? PL.round.winner : 0;
    textFx(hud, vs ? '¡GANA EL JUGADOR ' + (w + 1) + '!' : '¡CIUDAD ARRASADA!', RW / 2, 30, vs ? (w ? FX.white : FX.gold) : FX.gold, { scale: 3, align: 'center' });
    statCard(68, [() => text5(hud, st.gained, RW / 2, 76, COL.white, { align: 'center' }),
      () => vs ? textFx(hud, MON[PL.kinds[0]].tag + ' ' + PL.round.wins[0] + ' - ' + PL.round.wins[1] + ' ' + MON[PL.kinds[1]].tag, RW / 2, 92, FX.fire, { scale: 2, align: 'center' }) : textFx(hud, 'PUNTOS ' + countUp(st.score), RW / 2, 92, FX.fire, { scale: 2, align: 'center' })]);
    if (inputMode !== 'touch') pill(hud, 'ENTER: OTRA VEZ', 188, Math.floor(uiT * 2) % 2 === 0); return; }
  dimAll(0.5);
  topShade(80, 0.6);
  textFx(hud, inCamp() ? (HX.campDone ? '¡CAMPAÑA COMPLETA!' : '¡NIVEL ' + (camp.lvl + 1) + ' SUPERADO!') : '¡CIUDAD ARRASADA!', RW / 2, 30, FX.gold, { scale: 3, align: 'center' });
  statCard(68, [
    () => text5(hud, st.gained, RW / 2, 76, COL.white, { align: 'center' }),
    () => textFx(hud, 'PUNTOS ' + countUp(st.score), RW / 2, 92, FX.fire, { scale: 2, align: 'center' }),
    bestLine(st),
    () => text5(hud, downLine(), RW / 2, 132, COL.gray, { align: 'center' }),
    () => text5(hud, HX.campDone ? 'PUNTOS DE TODA LA CAMPAÑA: ' + (HX.campTotal || 0) + '  ·  MEJOR: ' + camp.best : MK().tag + ' · VIDA QUE TE QUEDÓ: ' + Math.round(M.hp / maxHp() * 100) + '%  ·  CIUDAD ' + cityNum, RW / 2, 146, HX.campDone ? COL.yellow : COL.gray, { align: 'center' }),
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
  const mon = makeReptil(), sol = makeSoldierFigure(), tk = makeTank(), he = makeHeli(), fu = makeFuelTank(FUEL_R, FUEL_H), jet = makeJet(), boss = makeMecha(0);
  boss.root.scale.setScalar(1);
  const items = [
    { name: 'MONSTRUO', obj: mon.root, x: -24, s: 0.4, ry: 0.55, y: 0 },
    { name: 'SOLDADO', obj: sol, x: -16, s: 2.6, ry: 0.6, y: 0 },
    { name: 'TANQUE', obj: tk.root, x: -8, s: 1.1, ry: 0.65, y: 0 },
    { name: 'HELICÓPTERO', obj: he.root, x: 0.5, s: 0.8, ry: 0.9, y: 4.0 },
    { name: 'CAZA', obj: jet, x: 9, s: 0.75, ry: 0.9, y: 4.5 },
    { name: 'JEFE', obj: boss.root, x: 17, s: 0.42, ry: -0.5, y: 0 },
    { name: 'DEPÓSITO', obj: fu, x: 24.5, s: 1.3, ry: 0, y: 0 },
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
  figCam.position.set(0, 9.5, 64); figCam.lookAt(0, 5.2, 0); figCam.updateMatrixWorld(true);
  if (renderer) renderer.render(figScene, figCam);
  hud.fillStyle = 'rgba(8,4,16,0.0)';
  fig.items.forEach((it, i) => {   // the names take two rows, so the long ones never run together
    _pv.set(it.x, -0.4, 0).project(figCam);
    const sx = (_pv.x * 0.5 + 0.5) * RW, sy = (-_pv.y * 0.5 + 0.5) * RH;
    text5(hud, it.name, sx, clamp(sy + 6 + (i % 2) * 11, 0, RH - 12), COL.white, { align: 'center' });
  });
  text5(hud, 'CADA FIGURA A SU PROPIA ESCALA', RW / 2, 8, COL.gray, { align: 'center' });
}

// ---- the page's icon: the monster's head in 16 x 16 pixels, drawn in code -------------------------------
function makeFavicon() {
  try {
    const c = document.createElement('canvas'); c.width = c.height = 32;
    const g = c.getContext('2d'), px = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x * 2, y * 2, w * 2, h * 2); };
    px(0, 0, 16, 16, '#1a0d24');
    px(3, 1, 2, 3, '#ff7a10'); px(7, 0, 2, 4, '#ff7a10'); px(11, 1, 2, 3, '#ff7a10');   // plates
    px(2, 4, 12, 9, '#7fe33a'); px(2, 4, 12, 2, '#4f9a2a');                              // head and brow
    px(4, 7, 2, 2, '#fff04a'); px(10, 7, 2, 2, '#fff04a');                               // eyes
    px(3, 11, 10, 3, '#9a1418'); px(4, 11, 1, 1, '#f4ecd0'); px(7, 11, 1, 1, '#f4ecd0'); px(10, 11, 1, 1, '#f4ecd0'); // jaw, teeth
    const link = document.createElement('link'); link.rel = 'icon'; link.type = 'image/png'; link.href = c.toDataURL('image/png');
    document.head.appendChild(link);
  } catch (e) { /* no icon */ }
}
