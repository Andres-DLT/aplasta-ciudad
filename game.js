'use strict';
// Aplasta Ciudad: the monster, the round, the camera, the HUD and the screens.
// The look is ps1.js, the city city.js, the army army.js; index.html keeps the test hooks.

const HX = { flashT: 0, acted: false, endT: 0, best: 0, why: '', banner: null, popups: [], combo: { lv: 1, fill: 0, safe: 0, drop: 0 }, hurtT: 0, blackT: 0, lastCrash: -9, lastHit: -9, lastGlass: -9,
  hpShow: 100, cityFlash: 0, lastCity: 0, multPop: 0, lastMult: 1, introB: 0, screenT: 0, trail: [] };
let M = null, worldReady = false, worldScene = null, camera = null, monster = null;
const cam = { kick: 0, roll: 0, yaw: Math.PI, pitch: 0.42, tx: 0, ty: 9, tz: 86, pos: [0, 20, 120], prev: [0, 20, 120], look: [0, 8, 86], lprev: [0, 8, 86], shx: 0, shy: 0, shz: 0, fov: 0 };
let uiT = 0, calm = false; // calm: the camera shakes a quarter as much (V)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease3 = u => 1 - Math.pow(1 - clamp(u, 0, 1), 3);
const BEST_KEY = 'aplasta-ciudad-best-2';   // the 2: since the combo of emocion.js. The ones from before stay on the device, untouched (drawTop shows them)

function logEvent(e) { events.push(e); if (events.length > 120) events.shift(); }
function fmtTime(s) { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
function readBest() { try { return Number(localStorage.getItem(BEST_KEY)) || 0; } catch (e) { return 0; } }
function saveBest(v) { try { if (v > readBest()) localStorage.setItem(BEST_KEY, String(v)); } catch (e) { /* no storage */ } }
// the five best rounds: points, how much of the city fell, which city, the day
const TOP_KEY = 'aplasta-ciudad-top5-2', TOP_OLD = 'aplasta-ciudad-top5';   // against the clock; free play and each day's challenge keep their own
const DAILY_PREFIX = 'aplasta-ciudad-reto2-';
const MES = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'];
function topKey(old) { return mode === 'daily' ? DAILY_PREFIX + today() : (old ? TOP_OLD : TOP_KEY) + ({ free: '-libre', campaign: '-campana', coop: '-2j', camp2: '-campana-2j' }[mode] || ''); }
function dayLabel() { const d = new Date(); return d.getDate() + ' ' + MES[d.getMonth()]; }
function readTop(old) {
  try { const a = JSON.parse(localStorage.getItem(topKey(old)) || '[]'); return Array.isArray(a) ? a.filter(r => r && typeof r.s === 'number').slice(0, 5) : []; } catch (e) { return []; }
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
  camera = new THREE.PerspectiveCamera(60, VIEWW / RH, 0.5, 520);
  worldScene.add(makeSky());
  buildCityOnce(worldScene);
  monster = monsterModel(monKind);
  worldScene.add(monster.root);
  initLamps(worldScene);
  initArmy(worldScene);
  initProps(worldScene);
  initStreet(worldScene);
  initFlood(worldScene);   // agua.js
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
    stepIdx: 0, roarT: 0, roarCd: 0, blinkT: 3, riseAt: 0, slowT: 0, burnT: 0, hurtFx: 0, flinchT: 0, squashT: 0, rageFull: false, mouth: [0, 0, 0], fdir: [0, 0, 1], ray: 0, rayReady: false, rayAsked: false,
    holdT: 0, camT: 0, quakeT: 0.5, cbN: 0, cbT: -9, stunT: 0, stunOk: 0, frzT: 0, chill: 0, muteT: 0, vsHitT: 0, vsThrowT: 0, vsRamT: 0 };   // the last ones: the fight (players.js)
}

// Where a monster comes up: in a city drawn from its real map the usual place can be inside a building, so it moves to the
// nearest spot with room to walk. The two of a fight get an arena: a clear stretch with one at each end, face to face.
function roomAt(x, z, r) { // how many of the eight ways out are clear for 14 units (none if the spot itself is not)
  if (blockedAt(x, z, r)) return 0;
  let n = 0;
  for (let k = 0; k < 8; k++) { const dx = Math.sin(k * Math.PI / 4), dz = Math.cos(k * Math.PI / 4); let ok = true; for (let d = 2; d <= 14 && ok; d += 2) ok = !blockedAt(x + dx * d, z + dz * d, r); if (ok) n++; }
  return n;
}
function toOpenSpot(m, r) {
  const B = CITY.T && CITY.T.bounds; if (!B) return;   // the first city starts in the sea, always clear
  const S = CITY.T.start;   // a city too built up near the usual place says where its open ground is (map-gdl.js): there first, each player at its own offset
  for (const [ax, az] of (S ? [[S[0] + m.x, S[1]]] : []).concat([[m.x, m.z]])) {
    const x0 = clamp(ax, B[0], B[1]), z0 = clamp(az, B[2], B[3]);
    for (let R = 0; R <= 60; R += 2) for (let k = 0; k < (R ? 16 : 1); k++) {
      const x = x0 + Math.sin(k * Math.PI / 8) * R, z = z0 - Math.cos(k * Math.PI / 8) * R;
      if (x < B[0] || x > B[1] || z < B[2] || z > B[3] || roomAt(x, z, r) < 2) continue;
      m.x = x; m.z = z; return;
    }
  }
}
const ARENA = { key: '', a: null, b: null };
function arenaSpots() {
  const B = CITY.T && CITY.T.bounds; if (!B) return [[-17, 60], [17, 60]];
  if (ARENA.key === CITY.theme) return [ARENA.a, ARENA.b];
  let best = -1;
  for (let x = B[0] + 18; x <= B[1] - 18; x += 4) for (let z = B[2] + 8; z <= B[3] - 4; z += 4) for (const [ux, uz] of [[1, 0], [0, 1], [0.7071, 0.7071], [0.7071, -0.7071]]) {
    const ax = x - ux * 17, az = z - uz * 17, bx = x + ux * 17, bz = z + uz * 17;
    if (az < B[2] || az > B[3] || bz < B[2] || bz > B[3]) continue;
    let ok = true; for (let d = -17; d <= 17 && ok; d += 2) ok = !blockedAt(x + ux * d, z + uz * d, 3.4);
    if (!ok) continue;
    const v = roomAt(ax, az, 3.2) + roomAt(bx, bz, 3.2) + roomAt(x, z, 3.2) * 1.5 - Math.hypot(x, z) * 0.03;   // room to move, not too far from the middle
    if (v > best) { best = v; ARENA.a = [ax, az]; ARENA.b = [bx, bz]; }
  }
  if (best < 0) { const m = { x: -17, z: 60 }, n = { x: 17, z: 60 }; toOpenSpot(m, 3.2); toOpenSpot(n, 3.2); ARENA.a = [m.x, m.z]; ARENA.b = [n.x, n.z]; }
  ARENA.key = CITY.theme;
  return [ARENA.a, ARENA.b];
}

// ---- sound: audio.js (every effect, the long sounds that follow the game, the levels)

// ---- messages, points, hits on the monster ----------------------------------------------------------------------------
function toggleCalm() { calm = !calm; showBanner(calm ? 'CÁMARA TRANQUILA' : 'CÁMARA CON TEMBLOR', 1.2, '#ffffff'); }
function showBanner(text, secs, color) { HX.banner = { text, t: secs, max: secs, color: color || '#ffffff' }; }
function addPopup(x, y, z, val, mult, label) {
  if (HX.titan > 0 || HX.fin > 0 || sorOn() || HX.popups.length > 4) {   // when everything falls at once, one number that climbs instead of a pile of them
    const p = HX.popups.find(q => q.label === (label || '') && q.age < 0.9), o = HX.popups.find(q => q.label !== (label || '') && q.age < 0.9);
    if (p) { p.val += val; p.mult = mult; p.age = Math.min(p.age, 0.2); x = p.x + (x - p.x) * 0.3; y = p.y + (y - p.y) * 0.3; z = p.z + (z - p.z) * 0.3; }
    for (const q of [p, o]) if (q) Object.assign(q, { x, y, z });   // the points and the health go together, one over the other
    if (p) return;
  }
  const last = HX.popups[HX.popups.length - 1];
  if (!label && last && !last.label && last.age < 0.35 && Math.hypot(last.x - x, last.z - z) < 16) { last.val += val; last.mult = mult; last.age = 0; return; }
  HX.popups.push({ x, y, z, val, mult, age: 0, label: label || '' });
  if (HX.popups.length > 14) HX.popups.shift();
}
function award(pts, x, y, z, cause, kind) { // points for something the monster did, at the combo's multiplier
  if (kind) state.dn[kind] = (state.dn[kind] || 0) + 1;
  comboFeed(pts / 20);
  const mult = comboMult(), v = Math.round(pts * mult);
  state.score += v;
  addPopup(x, y, z, v, mult);
  logEvent({ kind: 'loop', step: 'result' }); logEvent({ kind: 'loop', step: 'reward' });
}
function hurtMonster(a, why) {
  if (M.dead || state.ending === 'win' || untouchable()) return;
  a *= MK().armor * PERK.armor * (why === 'boss' ? 1 : armyDmg()) * (HX.titan > 0 ? 0.35 : 1);   // the crab's shell and the golem's rock take less; the alert makes the army hit harder; a giant barely feels it
  comboHurt(a); if (a >= 2) misHurt();
  M.hp = Math.max(0, M.hp - a);
  HX.hurtT = a >= 5 ? 0.35 : 0.12; M.hurtT = Math.max(M.hurtT, 0.25); M.hurtFx = HX.hurtT;
  if (a >= 5) { G.shake = Math.max(G.shake, 0.75); sfx('hurt', 0.9); G.freeze = Math.max(G.freeze, 3); M.flinchT = 0.35; rumble(0.9, 160); }
  else if (state.t - HX.lastHit > 0.12) { sfx('hit', 0.5); HX.lastHit = state.t; rumble(0.25, 30); }
}

// ---- the run -----------------------------------------------------------------------------------------------------------------
function resetRun() {
  if (!worldReady) initWorld();
  PL.n = twoP() ? 2 : 1; PL.mode = PL.n > 1 ? (mode === 'camp2' ? 'coop' : mode) : '';   // the campaign for two is played together: the same rules as '2 JUGADORES', with its levels and bosses
  if (PL.n > 1) monKind = PL.kinds[0];
  else for (const p of PL.list) if (p.idx === 1) worldScene.remove(p.R.root);
  if (PL.n === 1) PL.list = [];
  useMonster();
  M = newMonster();
  resetCity(); toOpenSpot(M, MK().rad); resetArmy(); resetLamps(); clearPuddles(); resetProps(); resetChallenge(); clearFlood(); HX.beam = null;
  HX.banner = null; HX.popups.length = 0; emoReset(); HX.hurtT = 0; HX.blackT = 0;
  HX.hpShow = maxHp(); HX.cityFlash = 0; HX.lastCity = 0; HX.multPop = 0; HX.lastMult = 1; HX.introB = 0; HX.trail.length = 0;
  vreset(seed);
  cam.yaw = Math.PI; cam.pitch = tune.camPitch; cam.tx = M.x + Math.sin(cam.yaw) * 9; cam.ty = 9; cam.tz = M.z + Math.cos(cam.yaw) * 9;
  computeCamera(); cam.prev = cam.pos.slice(); cam.lprev = cam.look.slice();
  SHARED.uBlackAmt.value = 0;
  applyTimeOfDay(Math.max(nightStart ? 1 : 0, sorDark()), 0);
  if (PL.n > 1) setupPlayers();
  resetGente();   // gente.js: who lives here
  if (CITY.T && CITY.T.name) showBanner(CITY.T.name, 2.6, '#ffd34a');   // a real city says its name as the round starts
  reglaSay();   // reglas.js
}
function newState() { // what tests read: small, plain and JSON-safe
  applyPerks();
  HX.acted = false; HX.endT = 0; HX.why = ''; HX.best = readBest(); HX.place = 0;
  HX.lvl = camp.lvl; HX.perks = inCamp() ? camp.perks.slice() : []; HX.day = today(); RETO.beat = false; OWN.fresh = '';   // the round's own, for its end: by then the campaign may have moved on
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
  const K = MK(), wet = m.z > 78.5 || floodDepth(m.x, m.z) > 0.5;   // agua.js: the flood is water too
  const cap = tune.walkSpeed * K.walk * PERK.walk * (wet ? K.water : 1) * (busy ? 0.25 : m.charging ? 1 : m.breathing ? (K.own === 'propulsor' ? 1.5 : 0.6) : 1) * amt * (1 + 0.35 * titanK()) * vsEffects(m, dt);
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
  const LB = CITY.T && CITY.T.bounds;   // a real map reaches out to its own edges (cities.js)
  if (LB) { m.x = clamp(m.x, LB[0], LB[1]); m.z = clamp(m.z, LB[2], LB[3]); } else { m.x = clamp(m.x, -74, 74); m.z = clamp(m.z, -52, 104); }
  m.speed = Math.hypot(m.x - ox, m.z - oz) / dt;
  m.phase += m.speed * dt * 0.5;
}
function startPunch() {
  M.act = 'punch'; M.actT = 0; M.hitDone = false; M.arm ^= 1; M.bufJ = 0;
  vsFace(M, 15, 1.4, 1.0);   // players.js: a blow turns to the other monster when it is right there
  HX.acted = true; logEvent({ kind: 'loop', step: 'act' }); sfx('swing');
}
function startStomp() {
  M.act = 'stomp'; M.actT = 0; M.hitDone = false; M.bufS = 0; M.stompCd = tune.stompCooldown * PERK.stompCd;
  HX.acted = true; logEvent({ kind: 'loop', step: 'act' });
}
// where the blow lands on the city: how far ahead, and how high. At the monster's reach and at its chest; down low when only
// a ground floor is left there; and nearer when all that stands is a piece of wall right in front of its feet
function punchAt(m, reach, rad, fwx, fwz) {
  const r2 = rad * rad, y0 = tune.punchHeight * bodyS(), cx = m.x + fwx * reach, cz = m.z + fwz * reach;
  let low = false, near = reach, ny = y0;
  for (const bl of CITY.blocks) {
    if (!bl.alive) continue;
    const dx = bl.x - cx, dz = bl.z - cz, d2 = dx * dx + dz * dz;
    if (d2 + (bl.y - y0) * (bl.y - y0) <= r2) return [reach, y0];
    if (d2 + (bl.y - 2) * (bl.y - 2) <= r2) { low = true; continue; }
    const vx = bl.x - m.x, vz = bl.z - m.z, t = vx * fwx + vz * fwz;
    if (t > 0 && t < near && bl.y < y0 + rad && Math.abs(vx * fwz - vz * fwx) < rad * 0.8) { near = t; ny = bl.y; }
  }
  return low ? [reach, 2] : [near, near < reach && ny < 4 ? 2 : y0];
}
function doPunch() {
  const m = M, P = MK().punch, fwx = Math.sin(m.yaw), fwz = Math.cos(m.yaw);
  const big = bodyS(), reach = tune.punchReach * P.reach * big, rad = tune.punchRadius * P.radius * big, dmg = Math.round(tune.punchDamage * P.dmg * PERK.punch * (1 + titanK()));
  const cx = m.x + fwx * reach, cz = m.z + fwz * reach, [near, cy] = punchAt(m, reach, rad, fwx, fwz), bx = m.x + fwx * near, bz = m.z + fwz * near;   // b: on the city; c: on whoever stands there
  const before = G.destroyed;
  let hitAt = null;
  if (P.kind === 'wing' || P.kind === 'horn' || P.kind === 'slam') { hitAt = specialPunch(m, P, near, rad, dmg, fwx, fwz, cy); if (near < reach) hitAt = null; }
  else if (P.kind === 'claw') {
    // the pincer cuts a whole column, from the roof to the street: the tower above it comes down
    hitBlocks(bx, 0, bz, rad, dmg, { cause: 'punch', disc: true, maxY: 60, dx: fwx, dz: fwz, speed: 12 });
    for (let y = 1; y < 22; y += 2.2) fx('spark', bx + vspread(0.6), y, bz + vspread(0.6), vspread(8) + fwx * 6, vrand(2, 6), vspread(8) + fwz * 6, vrand(0.3, 0.55), 0.4, 0.25);
    fx('smear', bx, 8, bz, 0, 0, 0, 0.14, 4.5, 6, 0.6, 1.0, 1.0, 1.2);
  } else if (P.kind === 'lash') {
    // a tentacle lashes far ahead and drags what it hits back toward the octopus
    hitBlocks(bx, cy, bz, rad, dmg, { cause: 'punch', dx: -fwx, dz: -fwz, speed: 13 });
    for (let d = 3; d < reach; d += 1.4) fx('drop', m.x + fwx * d, cy + vspread(1), m.z + fwz * d, vspread(3), vrand(2, 6), vspread(3), 0.6, 0.4, 0.3);
  } else hitBlocks(bx, cy, bz, rad, dmg, { cause: 'punch', dx: fwx, dz: fwz, speed: 17 });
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
  const big = bodyS(), R = tune.stompRadius * MK().stomp * PERK.stomp * big;
  hitBlocks(cx, 0, cz, R, tune.stompDamage * (big > 1.2 ? 2 : 1), { cause: 'stomp', disc: true, maxY: tune.stompMaxHeight * big * big, radial: true, speed: 13 });
  meleeArmy(cx, cz, R, 0, 0, 'stomp'); bossMelee(cx, cz, R, tune.bossStompDamage * PERK.stomp, 'stomp'); vsStomp(m, cx, cz, R);
  breakLamps(cx, cz, R + 1); geShock(cx, cz, R * 1.6, 7);
  if (monKind === 'pulpo') floodStomp(m);   // agua.js: the octopus raises a wave of its own, once the last one has drained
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
function rayKey() { return inputMode === 'pad' ? 'LB' : inputMode === 'touch' || inputMode === 'tele' ? 'RAYO' : 'L'; }
function chargeRay(blocks) {
  const m = M;
  if (m.ray >= 100 || blocks <= 0) return;
  m.ray = Math.min(100, m.ray + blocks * tune.rayGain * PERK.ray / brittle());   // in the last stretch everything falls: it charges as before, not twice as fast
  if (m.ray >= 100 && !m.rayReady) { m.rayReady = true; showBanner('¡RAYO LISTO! PULSA ' + rayKey(), 2.2, '#8ae8ff'); sfx('ready'); rumble(0.4, 80); }
}
function startRay() {
  const m = M;
  m.act = 'ray'; m.actT = 0; m.hitDone = false; m.ray = 0; m.rayReady = false;
  HX.acted = true; logEvent({ kind: 'loop', step: 'act' }); sfx('roar', 0.9);
}
function rayGlow(dt) { // the wind-up: light gathers at the mouth
  const m = M, K = MK(), c = K.beam, ux = Math.sin(m.yaw), uz = Math.cos(m.yaw), big = bodyS();
  const mx = m.x + ux * K.mouthF * big, my = m.y + K.mouthY * big, mz = m.z + uz * K.mouthF * big;
  for (let k = 0; k < 3; k++) {
    const a = vrng() * 6.283, r = 3 + vrng() * 2;
    fx('flash', mx + Math.cos(a) * r, my + vspread(2), mz + Math.sin(a) * r, -Math.cos(a) * r * 4, 0, -Math.sin(a) * r * 4, 0.25, 0.9, 0.2, c[0], c[1], c[2]);
  }
  fxNow('glow', mx, my, mz, 2.5 + vrng() + m.actT * 3, c[0], c[1], c[2], 0.9);
  fxLight(mx, my, mz, 14, c[0] * 0.8, c[1] * 0.8, c[2] * 0.8, 0.05);
}
function doRay() {
  const m = M, K = MK(), c = K.beam, ux = Math.sin(m.yaw), uz = Math.cos(m.yaw);
  const big = bodyS(), sx = m.x + ux * 4, sz = m.z + uz * 4, L = tune.rayRange * big, W = tune.rayWidth * big;
  const inBeam = (x, z) => { const vx = x - sx, vz = z - sz, t = vx * ux + vz * uz; return t >= -2 && t <= L && Math.abs(vx * uz - vz * ux) <= W ? t : -1; };
  G.curCause = 'ray'; HX.mis.rayT = state.t + 2.4; if (HX.mis.cur && HX.mis.cur.id === 'rayo') HX.mis.cur.got = 0;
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
  const y0 = m.y + K.mouthY * big;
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
  sfx('ray', 1); sfxAt('boom', 0.9, ex, ez); rumble(1, 320); geNoise(m.x, m.z, 70); geShock(ex, ez, 14, 8);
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
  const want = ctl && down.has('KeyK') && m.act === null && state.t > 0.5 && !(m.muteT > 0);
  if (want && m.rage > 0.5) {
    m.holdT += dt;
    if (!m.wasBreathing) { HX.acted = true; logEvent({ kind: 'loop', step: 'act' }); }
    m.breathing = true; m.wasBreathing = true;
    m.rage = Math.max(0, m.rage - tune.breathCost * K.cost * PERK.cost * dt);
    const fwx = Math.sin(m.yaw), fwz = Math.cos(m.yaw), big = bodyS(), range = tune.breathRange * K.range * (1 + (big - 1) * 0.6), half = tune.breathAngle * K.angle;
    const mx = m.x + fwx * K.mouthF * big, my = m.y + K.mouthY * big, mz = m.z + fwz * K.mouthF * big;
    vsFace(m, range * 1.2, 0.9, 2.4 * dt);
    if (sp === 'charge') { chargeStep(m, dt); return; }   // the beetle's ram: no cone, it runs
    // aim: up at a helicopter in front of the monster, otherwise down at the roofs (the tentacles reach out level)
    let pitch = sp === 'drag' ? -0.2 : tune.breathPitch, best = 1e9, chase = false;
    for (const h of ARMY.helis) {
      const dx = h.x - mx, dz = h.z - mz, hd = Math.hypot(dx, dz), a = Math.abs(angDiff(m.yaw, Math.atan2(dx, dz)));
      if ((a < 1.4 || hd < 6) && Math.hypot(hd, h.y - my) < range * 1.5 && hd < best) { best = hd; chase = true; pitch = clamp(Math.atan2(h.y - my, Math.max(hd, 0.5)), -0.3, 1.3); }
    }
    const vp = vsPitch(m, mx, my, mz, range); if (vp !== null) { pitch = vp; chase = true; }
    m.aim += (pitch - m.aim) * Math.min(1, dt * (chase ? 12 : 5));
    const cp = Math.cos(m.aim), dx = cp * fwx, dy = Math.sin(m.aim), dz = cp * fwz;
    if (K.jet) modsJet(K, m, mx, my, mz, dx, dy, dz, range);   // mods.js: the parody characters' own look
    else if (sp === 'fire') fxFlameJet(mx, my, mz, dx, dy, dz, range);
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
    const cosA = Math.cos(half), R2 = range * range, hot = heatOf(m) * brittle();
    const cause = sp === 'fire' ? 'fire' : sp;
    G.curCause = cause;
    for (const bl of CITY.blocks) {
      if (!bl.alive) continue;
      const vx = bl.x - mx, vy = bl.y - my, vz = bl.z - mz, d2 = vx * vx + vy * vy + vz * vz;
      let inCone = false;
      if (d2 < R2 && d2 > 0.01) { const d = Math.sqrt(d2); inCone = (vx * dx + vy * dy + vz * dz) / d >= cosA - 0.08; }
      if (inCone) {
        bl.heat += dt * hot;
        if (sp === 'steam') { // boiling steam: nothing catches fire, but glass bursts, wood falls apart and brick cracks
          if (bl.heat > (bl.mat === 3 ? 0.35 : bl.mat === 1 ? 0.6 : K.own === 'tramite' ? 0.85 : 1.0)) killBlock(bl, cause, fwx, fwz, 6, 0);
          else if (rng() < 0.02) darken(bl, 0.97);
        } else {
          if (bl.mat === 1) { if (bl.heat > 0.12) ignite(bl); }
          else if (bl.mat === 3) { if (bl.heat > tune.breathGlassTime * (sp === 'lava' ? 0.8 : 1)) killBlock(bl, cause, fwx, fwz, 5, 0); }
          else if (sp === 'fire' && bl.heat > tune.brickHeat) ignite(bl, true);   // brick, most of a real city: it burns from within (city.js)
          else if (sp === 'lava' && bl.heat > (K.own === 'sol' ? 1.5 : 0.9)) killBlock(bl, cause, fwx, fwz, 3, 0);  // lava melts brick, slowly
          else if (rng() < 0.015) darken(bl, 0.96);
        }
      } else if (bl.heat > 0) bl.heat = Math.max(0, bl.heat - dt * 0.8);
    }
    if (sp === 'lava' && !K.noPuddle) { // where the lava lands it pools on the street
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
    if (ctl && m.charging && m.holdT > 0.5 && K.own === 'home') homeSwing(m);   // abilities.js: the run ends in a swing
    m.holdT = 0;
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
    if (!bl.alive || bl.y > 26) continue;
    const vx = bl.x - m.x, vz = bl.z - m.z, d2 = vx * vx + vz * vz;
    if (d2 > R2 || d2 < 4) continue;
    const d = Math.sqrt(d2);
    if ((vx * fwx + vz * fwz) / d < cosA) continue;
    pick.push([d2 + bl.y * 3, bl]);
  }
  pick.sort((a, b) => a[0] - b[0]);
  G.curCause = 'drag';
  for (let k = 0; k < Math.min(4 * brittle(), pick.length); k++) {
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
  for (let k = 0; k < (b.led ? 4 : 12); k++) fx('dust', b.cx + vspread(5), vrand(0.5, 3), b.cz + vspread(5), vspread(5), vrand(1, 3), vspread(5), vrand(1.3, 2.2), 1.8 * sz, 5.2 * sz);
  fx('ring', b.cx, 0.12, b.cz, 0, 0, 0, 0.7, 3, 12 * sz);
  if (!b.led) fxCollapse(b, sz);   // the ones that fall behind another one raise less dust: there can be many
  G.shake = Math.max(G.shake, 0.3 + Math.min(0.6, b.total / 90)); rumblePattern(b.total > 40 ? [70, 40, 120, 40, 60] : [50, 30, 70], Math.min(1, 0.3 + b.total / 100));
  cam.kick = Math.max(cam.kick, Math.min(0.8, 0.2 + b.total / 120));
  sfxAt('collapse', Math.min(1, 0.4 + b.total / 60), b.cx, b.cz); geShock(b.cx, b.cz, 9 + Math.min(9, b.total / 14), 4);
  if (mine && b.total >= 18) startRoar(0.8);
  if (mine) { furyGain(1); misGain('edi'); if (state.t < HX.mis.rayT) misGain('rayo'); } domino(b);   // emocion.js, misiones.js
  if (mine && !furyOn()) {
    const heal = Math.min(tune.healMax, tune.healBase + tune.healPerBlock * b.total) * PERK.heal * healK();
    M.hp = Math.min(maxHp(), M.hp + heal * maxHp() / 100);
    const bonus = Math.round(tune.buildingBonus * b.total * b.weight * comboMult() * blockWorth());
    state.score += bonus;
    addPopup(b.cx, b.ny * BS + 2, b.cz, bonus, comboMult(), '+VIDA');
    logEvent({ kind: 'loop', step: 'reward' });
  }
  if (b.main) {
    if (mine) misGain('mon', 1, b);
    HX.blackT = 0.9; SHARED.uBlack.value.set(b.cx, b.cz, 56); G.shake = 1;
    showBanner('¡CAYÓ ' + (b.name || 'LA TORRE DEL PUERTO').toUpperCase() + '! SE APAGAN LAS LUCES', 3.4, '#ffd34a');
    sfx('boom', 1); rumble(1, 260);
  }
}
function updateBuildings(dt) {
  for (const b of CITY.buildings) {
    if (b.mon && !b.main && !b.said && b.crown.every(bl => !bl.alive)) {   // a monument of a real city (cities.js): down once its top is
      b.said = true; G.shake = Math.max(G.shake, 0.8); furyGain(FURY_NEED); misGain('mon', 1, b);
      showBanner('¡DERRIBASTE ' + b.name.toUpperCase() + '!', 3.0, '#ffd34a');
      if (typeof postalDown === 'function') postalDown(b.name);   // postales.js: its postcard
      sfx('boom', 0.8); rumble(0.8, 200);
    }
    if (b.done) continue;
    if (b.alive === 0) { b.done = true; onBuildingDown(b); continue; }
    if (b.crumble >= 0) {
      b.crumble -= dt;
      if (b.crumble <= 0) {
        b.crumble = -1; G.curCause = 'crumble';
        for (const bl of b.blocks) if (bl.alive) killBlock(bl, 'crumble', (rng() - 0.5) * 2, (rng() - 0.5) * 2, 3, rng() * 0.5);
      }
    } else if (b.alive <= b.total * (brittle() > 1 ? tune.finalCrumble : tune.crumbleFrac)) b.crumble = tune.crumbleDelay / brittle();
  }
}
function scoring(dt) {
  if (G.accKilled > 0 || G.accEnemies > 0) {
    if (G.accBlocks > 0) {
      comboFeed(G.accFeed * blockWorth() / tune.pointsBrick);
      const mult = comboMult(), pts = Math.round(G.accPts * mult * blockWorth());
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
  G.accBlocks = G.accPts = G.accFeed = G.accRage = G.accKilled = G.accGlass = G.accEnemies = 0; G.accX = G.accY = G.accZ = 0;
  for (let i = HX.popups.length - 1; i >= 0; i--) { HX.popups[i].age += dt; if (HX.popups[i].age > 1.3) HX.popups.splice(i, 1); }
  if (HX.banner) { HX.banner.t -= dt; if (HX.banner.t <= 0) HX.banner = null; }
  HX.hurtT = Math.max(0, HX.hurtT - dt); HX.flashT = Math.max(0, HX.flashT - dt);
}
function checkEnd(dt) {
  const st = state;
  st.city = Math.min(100, Math.round(G.destroyed / goalTotal() * 1000) / 10);
  if (!st.ending) {
    // the campaign: reaching the goal brings the boss; the level is won when the boss falls
    const reached = st.city >= goalPct();
    if (inCamp() && reached && !BOSS.on) spawnBoss();
    if ((furyOn() || M.hp <= 0) && !furyStep(dt)) { st.ending = 'hp'; HX.endT = 1.6; M.dead = true; sfx('lose'); G.shake = 1; rumble(1, 400); }
    else if (inCamp() ? BOSS.dead : reached) { st.ending = 'win'; HX.endT = inCamp() ? 2.6 : 2.0; sfx('win'); showBanner(inCamp() ? '¡NIVEL SUPERADO!' : '¡CIUDAD ARRASADA!', 2, '#ffd34a'); }
    else if (timed() && !(BOSS.on && !BOSS.dead) && clockT() >= tune.roundTime) { st.ending = 'time'; HX.endT = 1.0; sfx('lose'); }
    if (st.ending) {
      st.gained = 'DESTRUISTE ' + Math.floor(st.city) + '% EN ' + fmtTime(timed() ? Math.min(clockT(), tune.roundTime) : st.t);
      if (inCamp()) campaignEnd(st);
      HX.why = st.ending;
      if (camp !== RETO.camp && !(HX.rule && mode !== 'daily')) {   // a friend's campaign level, with the friend's powers, is not this player's record (reto.js), nor is a friend's day with its rule
        HX.bestWas = (readTop()[0] || {}).s | 0; saveBest(st.score); HX.best = readBest(); HX.place = addTop(st);
        wrRoundEnd(st);   // records.js: the world table
      }
      if (mode === 'daily') rachaEnd(HX.day);   // racha.js
      nivEnd(st);   // nivel.js: the monster grows
    }
  } else {
    HX.endT -= dt;
    if (HX.endT <= 0) { scene = st.ending === 'win' ? 'results' : 'over'; HX.screenT = uiT; }
  }
}
function mirror() {
  const st = state;
  st.hp = Math.round(M.hp * 10) / 10; st.rage = Math.round(M.rage * 10) / 10;
  st.combo = Math.round(HX.combo.fill * 100); st.mult = comboMult(); st.wave = ARMY.w.soldierWave; st.alert = ALERT.lvl;
  st.boss = BOSS.b ? Math.round(BOSS.b.hp) : 0;
  st.margin = Math.max(0, M.hp / maxHp()); st.fire = burning.length; // fire: blocks burning right now
  if (st.beat === 'show' && HX.acted) st.beat = 'try';
  if (st.beat === 'try' && ARMY.soldiers.length) st.beat = 'test';
}

// ---- one step of play ---------------------------------------------------------------------------------------------------------
function computeCamera() {
  const dist = tune.camDist * (1 + 0.32 * titanK()), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
  cam.pos = [cam.tx - Math.sin(cam.yaw) * dist * cp, Math.max(3, cam.ty + dist * sp), cam.tz - Math.cos(cam.yaw) * dist * cp];
  cam.look = [cam.tx, cam.ty - 1.5, cam.tz];
}
function updateCamera(dt) {
  const ay = (down.has('ArrowLeft') ? 1 : 0) - (down.has('ArrowRight') ? 1 : 0), ap = (down.has('ArrowDown') ? 1 : 0) - (down.has('ArrowUp') ? 1 : 0);
  cam.yaw += ay * 2.2 * dt; cam.pitch = clamp(cam.pitch + ap * 1.1 * dt, 0.12, 1.25);
  if (state.ending) { cam.yaw += dt * 0.45; cam.pitch += (0.42 - cam.pitch) * Math.min(1, dt); } // the end: a slow turn round the monster
  else if (vsCam(dt, ay)) { /* players.js: over the shoulder, on the other monster */ }
  else if ((PL.n > 1 || TV.on) && !ay && M.speed > 2 && !M.dead) cam.yaw += angDiff(cam.yaw, M.yaw) * Math.min(1, dt * 1.6);   // two players, or a phone as the controller: the camera follows behind the monster
  const k = 1 - Math.exp(-8 * dt);
  // aim a little ahead of the monster, so it sits low in the picture and does not hide what it hits
  const ax = M.x + Math.sin(cam.yaw) * 9, az = M.z + Math.cos(cam.yaw) * 9;
  cam.tx += (ax - cam.tx) * k; cam.tz += (az - cam.tz) * k; cam.ty = 9 + Math.min(0, M.y) * 0.4 + 4 * titanK();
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
  fxStep(x, z, z > 78.5, floodDepth(x, z));   // agua.js: in the flood, a splash at its surface
  const K = MK();
  G.shake = Math.max(G.shake, tune.stepShake * K.stepShake * (1 + 2 * titanK()));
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
  sfx('roar', v || 1); geNoise(m.x, m.z, 62);
  if (state.t > 3) roarBlast();
  G.shake = Math.max(G.shake, 0.45);
}
// the end screens stay alive: the fires keep burning and the camera keeps turning
function endScreenTick(dt) {
  if (PL.n > 1) { endScreenTick2(dt); return; }
  cam.prev = cam.pos.slice(); cam.lprev = cam.look.slice();
  cam.yaw += dt * 0.12; computeCamera();
  fireVisuals(); updateParticles(dt); updateWrecks(dt); genteStep(dt);
}
function splashes(x, z, n) { fxSplash(x, z, n); }
function updatePlay(dt) {
  if (!NET.lock) {   // online these are this phone's own (net.js netLocal), outside the step both phones run
    if (pressed('KeyP') || pressed('Escape')) { scene = 'pause'; return; }
    if (pressed('KeyR')) { reset(); scene = 'play'; return; }
    if (pressed('KeyV')) toggleCalm();
  }
  if (PL.n > 1) { updatePlay2(dt); return; }   // two players: players.js runs each one, then the world once
  playerPre();
  if (G.freeze > 0) { G.freeze--; playerFrozen(dt); updateParticles(dt * 0.25); return; }   // a heavy hit holds the whole world still
  state.t += dt;
  playerStep(dt);
  worldStep(dt);
  genteStep(dt);
  if (typeof tutStep === 'function') tutStep(dt);   // tutorial.js: the guided first minute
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
  const ctl = !m.dead && !st.ending && !(m.stunT > 0);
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
  if (m.splash === 0 && rt > 0.05) { m.splash = 1; splashes(m.x, m.z, 26); sfx('splash'); G.shake = 0.6; if (monKind === 'pulpo') { showBanner('¡LLEGA POR LA COSTA!', 1.8, '#d49aff'); floodRise(m); } }   // agua.js: a tsunami comes in with it
  if (m.splash === 1 && rt > 0.9) { m.splash = 2; splashes(m.x, m.z, 18); sfx('splash', 0.6); }
  if (m.splash === 2 && rt > 1.7) { m.splash = 3; splashes(m.x, m.z, 14); G.shake = 0.5; }
  if (m.splash === 3 && rt > 2.45) { m.splash = 4; startRoar(1); }
  control(dt, ctl); titanWalk(m, dt);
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
  updateArmy(dt); updateChallenge(dt); updateStreet(dt); floodStep(dt); settleColumns();
  scoring(dt); emoStep(dt); retoStep();   // reto.js: a friend's score to beat
  // the sky: sunset at the start, night lit by fire at the end
  const glow = Math.min(1, burning.length / 45);
  applyTimeOfDay(Math.max(sorDark(), nightStart ? 1 : Math.min(1, clockT() / tune.roundTime)), glow);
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
  R.root.rotation.y = yaw; R.root.scale.setScalar(bodyS());   // emocion.js: a giant in Titan mode
  nivPose(R, monKind, BOSS.b && BOSS.b.riv && BOSS.b.m === m ? 1 : nivShown(PL.n > 1 ? Math.max(0, PL.list.findIndex(p => p.M === m)) : 0), m);   // nivel.js: what its level shows
  const walk = clamp(m.speed / (tune.walkSpeed * MK().walk), 0, 1), ph = m.phase;
  const tt = m.act ? m.actT + a * STEP : 0;
  const idle = Math.sin(uiT * 1.7) * 0.5 + 0.5;
  // rest pose
  const sink = (m.stepT || 0) > 0 ? Math.sin(m.stepT / 0.18 * Math.PI) : 0;   // the weight lands on the foot
  R.body.position.y = Math.abs(Math.sin(ph)) * (HX.rule === 'luna' ? 3.2 : 0.55) * walk + idle * 0.08 - 0.5 * sink * walk;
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
  if (m.frzT > 0) R.skin.mat.uniforms.uBase.value.set(lerp(sk[0], 0.65, 0.7), lerp(sk[1], 0.9, 0.7), lerp(sk[2], 1.15, 0.7));   // frozen solid (VS)
  else R.skin.mat.uniforms.uBase.value.set(lerp(sk[0], 1, f), lerp(sk[1], 0.45, f), lerp(sk[2], 0.4, f));
}
function placeCamera() {
  if (FOTO.on) { fotoPlace(); return; }   // foto.js: the photo's own camera
  const a = ALPHA;
  camera.position.set(lerp(cam.prev[0], cam.pos[0], a) + cam.shx, lerp(cam.prev[1], cam.pos[1], a) + cam.shy, lerp(cam.prev[2], cam.pos[2], a) + cam.shz);
  const lk = slowLook([lerp(cam.lprev[0], cam.look[0], a), lerp(cam.lprev[1], cam.look[1], a), lerp(cam.lprev[2], cam.look[2], a)]);   // slowmo.js: toward a big collapse
  camera.lookAt(lk[0], lk[1], lk[2]);
  if (cam.roll) camera.rotateZ(cam.roll);
  const fv = tune.camFov * (1 - slowZoom());   // slowmo.js: narrower while time is slow
  if (cam.fov !== fv) { cam.fov = fv; camera.fov = cam.fov; camera.updateProjectionMatrix(); }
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
  syncBlocks(); syncDebris(); syncArmy(); syncProps(); syncStreet(); syncGente(); syncFlood();
  collectSprites(); challengeSprites();
  monster.root.visible = showMonster;
  if (showMonster) { poseMonster(); poseBoss(); drawBeam(); drawPuddles(); }
  drawLamps();
  // the lights of this drawing: the breath (at the mouth and down the flame), burning wrecks, then fx.js's own
  const given = [];
  if (showMonster && M.breathing && !M.charging) {   // the special lights the street in its own colour
    const p = M.mouth, d = M.fdir, r = tune.breathRange * 0.5, sp = MK().special, c = spLight(MK());
    given.push([p[0], p[1], p[2], 15, c[0] * 0.95, c[1], c[2]], [p[0] + d[0] * r, p[1] + d[1] * r, p[2] + d[2] * r, 22, c[0], c[1] * 0.95, c[2] * 0.9]);
  }
  armyLights(given); bossLights(given);
  if (showMonster) puddleLights(given);
  uploadLights(given);
  syncParticles();
  SHARED.uTime.value = uiT;
  placeCamera();
  renderShadows(worldScene, cam.look);
  styleBegin();
  if (typeof cityCut === 'function') cityCut(showMonster && scene !== 'title' && !FOTO.on, M);   // a photo shows the buildings whole
  renderer.render(worldScene, camera);
  if (typeof cityCut === 'function') cityCut(false);
  styleEnd(camera);
}
function project(x, y, z) {
  _pv.set(x, y, z).project(camera);
  return _pv.z > 1 ? null : [(_pv.x * 0.5 + 0.5) * VIEWW - SAFE_L, (-_pv.y * 0.5 + 0.5) * RH];   // in the HUD's units
}

// ---- the HUD ---------------------------------------------------------------------------------------------------------------------------------
const COL = { white: '#ffffff', yellow: '#ffd34a', orange: '#ff8a1e', red: '#ff4a3a', green: '#58e05a', gray: '#a8aec0', dim: 'rgba(8,4,16,0.55)', night: 'rgba(8,4,16,0.62)' };
const TOUCH_HINTS = ['ARRASTRA LA PANTALLA PARA GIRAR LA CÁMARA', 'DERRIBA EDIFICIOS PARA CARGAR EL RAYO'];
// the first seconds of a round: one short tip at a time, in the order a new player needs them, never all the keys at once
const TIPS_KEY = 'aplasta-ciudad-rondas';
let tipRounds = 0, tipCounted = false;
try { tipRounds = Number(localStorage.getItem(TIPS_KEY)) || 0; } catch (e) { /* no storage */ }
function firstTips() {
  const sp = MK().spName;
  if (inputMode === 'tele') return ['MUEVE LA PALANCA DE TU CELULAR PARA CAMINAR', 'GOLPE, PISOTÓN Y ' + sp + ' ESTÁN EN TU CELULAR', 'DERRIBA EDIFICIOS: EL RAYO SE USA CUANDO SU BOTÓN BRILLA'];
  if (inputMode === 'touch') return TOUCH_HINTS;
  if (inputMode === 'pad') return ['STICK: CAMINAR   A: GOLPE', 'B: PISOTÓN   X: ' + sp, 'DERRIBA EDIFICIOS PARA CARGAR EL RAYO (LB) · START: PAUSA'];
  return ['WASD: CAMINAR   J: GOLPE', 'ESPACIO: PISOTÓN   K: ' + sp, 'DERRIBA EDIFICIOS PARA CARGAR EL RAYO (L) · P: PAUSA'];
}
const FX = {
  fire: ['#fff0a0', '#ffd34a', '#ffa02a', '#ff6a1a', '#e0401a', '#b02414'],
  gold: ['#fffbe0', '#ffe27a', '#ffd34a', '#ffb52a', '#e08a14'],
  white: ['#ffffff', '#ffffff', '#e6e8ff', '#c2c8f0'],
  red: ['#ffd0c0', '#ff7a5a', '#ff4a3a', '#d0221a', '#8a0e0a'],
};
function bandsOf(c) { return c === COL.yellow ? FX.gold : c === COL.red ? FX.red : c === COL.orange ? FX.fire : ['#ffffff', c, c]; }
function topShade(h, a) { // a dark band fading down from the top edge, so titles read over the sky
  const gr = hud.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, veil(a)); gr.addColorStop(1, veil(0));
  hud.fillStyle = gr; hud.fillRect(-SAFE_L, 0, VIEWW, h);
}
// ?poster=1: no HUD, only the title over the picture, for a clean image of the game (the link's preview)
function posterMode() { return params.get('poster') === '1'; }
function drawTitleWord(g, y) { // each letter drops in, then the title bobs as if it floated on the sea
  const full = 'APLASTA CIUDAD', x0 = Math.floor((RW - textW(full, 4, true)) / 2);   // true: measured in the title lettering
  const word = (w, x, bands, i0) => {
    for (let i = 0; i < w.length; i++) {
      const k = i0 + i, d = clamp((uiT - 0.1 - k * 0.06) / 0.5, 0, 1);
      textFx(g, w[i], x + (STYLE.ui ? textW(w.slice(0, i), 4, true) : i * 24), y + Math.round(-60 * (1 - ease3(d)) + Math.sin(uiT * 2.6 + k * 0.6) * 1.4 * d), bands, { scale: 4, outline: '#2a0610' });
    }
  };
  word('APLASTA', x0, FX.fire, 0); word('CIUDAD', x0 + textW('APLASTA ', 4, true), FX.gold, 7);
}
function drawPlayHud() {
  const g = hud, st = state, m = M;
  if (posterMode()) { drawTitleWord(g, 10); return; }
  // health and fury (on a touch screen in the watercolour style, the fury and the beam fill around their own buttons: pads.js)
  const rings = typeof touchOn !== 'undefined' && touchOn && STYLE.ui === 'paint';
  panel5(g, 2, 2, 120, rings ? 15 : 35);
  text5(g, 'VIDA', 5, 6, COL.white);
  const hf = m.hp / maxHp();
  bar5(g, 38, 5, 80, 7, hf, hf > 0.5 ? COL.green : hf > 0.25 ? COL.yellow : (Math.floor(uiT * 6) % 2 ? COL.red : '#ffffff'));
  const hx0 = 39 + Math.round(78 * clamp(hf, 0, 1)), hx1 = 39 + Math.round(78 * clamp(HX.hpShow / maxHp(), 0, 1));
  if (hx1 > hx0) { g.fillStyle = '#ffffff'; g.fillRect(hx0, 6, hx1 - hx0, 5); } // the health just lost, draining away
  if (!rings) {
  text5(g, 'FURIA', 5, 16, COL.orange);
  const full = m.rage >= 99;
  bar5(g, 38, 15, 80, 7, m.rage / 100, m.rage < 20 ? '#c0541a' : full && Math.floor(uiT * 5) % 2 ? COL.yellow : COL.orange);
  if (full) { g.fillStyle = '#fff2a0'; g.fillRect(39 + Math.floor((uiT * 90) % 75), 16, 3, 5); } // full: a glint runs along it
  const bc = MK().beamHex;
  text5(g, 'RAYO', 5, 26, bc);
  const rr = m.ray >= 100;
  bar5(g, 38, 25, 80, 7, m.ray / 100, rr ? (Math.floor(uiT * 5) % 2 ? '#ffffff' : bc) : '#3a8cc0');
  }
  const ly = rings ? 20 : 40;
  if (muted) text5(g, 'SIN SONIDO', 5, ly, COL.gray);
  if (calm) text5(g, 'CÁMARA TRANQUILA', 5, muted ? ly + 9 : ly, COL.gray);
  // the clock and the city bar, in the middle of the HUD's box (wider than 384 on a sideways phone)
  const mid = (RW - RW0) / 2;
  g.save(); g.translate(mid, 0);
  panel5(g, 146, 2, 92, 46);
  const left = timed() ? Math.max(0, tune.roundTime - clockT()) : 999, duel = BOSS.on && !BOSS.dead;
  if (duel) textFx(g, BOSS.b && BOSS.b.riv ? 'PELEA' : 'JEFE', 192, 6, Math.floor(uiT * 3) % 2 ? FX.red : FX.white, { scale: 2, align: 'center' });
  else if (timed()) textFx(g, fmtTime(left), 192, 6, left < 30 && Math.floor(uiT * 4) % 2 ? FX.red : FX.white, { scale: 2, align: 'center' });
  else { textFx(g, fmtTime(st.t), 192, 6, FX.white, { scale: 2, align: 'center' }); text5(g, 'LIBRE', 236, 6, COL.gray, { align: 'right' }); }
  if (inCamp() && !duel) text5(g, 'N' + (HX.lvl + 1), 149, 6, COL.yellow);
  bar5(g, 152, 22, 80, 7, st.city / 100, HX.cityFlash > 0 && Math.floor(uiT * 20) % 2 ? COL.yellow : '#e0e0ff', '#222');
  g.fillStyle = COL.yellow; g.fillRect(152 + 1 + Math.round(78 * goalPct() / 100), 20, 1, 11);
  text5(g, 'CIUDAD ' + Math.floor(st.city) + '% DE ' + goalPct() + '%', 192, 31, COL.white, { align: 'center' });
  drawAlert(g, 192, 40);
  g.restore();
  // points and combo, at the right edge
  g.save(); g.translate(RW - RW0, 0);
  panel5(g, 262, 2, 120, 38);
  text5(g, 'PUNTOS', 378, 6, COL.gray, { align: 'right' });
  textFx(g, String(st.score), 378, 15, FX.gold, { scale: 2, align: 'right' });
  drawCombo(g, 266, 30, 112);   // emocion.js
  if (retoLive()) { // the friend's score, under the player's own
    text5(g, RETO.beat ? '¡RETO SUPERADO!' : 'RETO: ' + shareNum(RETO.score), 380, 43, RETO.beat ? COL.green : COL.orange, { align: 'right' });
  }
  if (HX.multPop > 0) { // the multiplier goes up: it pops under the score
    g.globalAlpha = clamp(HX.multPop / 0.3, 0, 1);
    text5(g, '¡X' + comboMult() + '!', 322, 46 - Math.round(Math.max(0, HX.multPop - 0.45) * 30), COL.yellow, { scale: 2, align: 'center', shadowColor: '#5a1010' });
    g.globalAlpha = 1;
  }
  g.restore();
  genteHud(g);   // gente.js: what somebody shouts
  // popups over where the points came from
  for (const p of HX.popups) {
    const s = project(p.x, p.y + p.age * 5, p.z);
    if (!s) continue;
    g.globalAlpha = clamp(1.6 - p.age * 1.2, 0, 1);
    const txt = p.label ? p.label + ' +' + p.val : '+' + p.val + (p.mult > 1 ? ' X' + p.mult : '');
    const big = p.val >= 300, hop = p.age < 0.16 ? Math.round((0.16 - p.age) * 40) : 0; // it hops in; the big ones are drawn big
    text5(g, txt, clamp(s[0], 40, RW - 40), clamp(s[1] - hop - (p.label ? 15 : 0), 44, RH - 22), p.label ? COL.green : p.mult > 2 || p.val >= 300 ? COL.yellow : COL.white, { align: 'center', scale: big ? 2 : 1, shadowColor: big ? '#3a1010' : undefined });
    g.globalAlpha = 1;
  }
  // a banner for what is arriving
  if (HX.banner) {
    const b = HX.banner, a = clamp(b.t / 0.4, 0, 1), off = Math.round((1 - ease3((b.max - b.t) / 0.22)) * -RW); // it slides in
    g.globalAlpha = a;
    const sc = b.text.length > 24 ? 1 : 2, bh = sc * 7 + 10, by = 52;
    box5(g, off, by, RW, bh, veil(0.66));
    g.fillStyle = b.color; g.fillRect(off, by, RW, 1); g.fillRect(off, by + bh - 1, RW, 1);
    if (sc === 2) textFx(g, b.text, RW / 2 + off, by + 5, bandsOf(b.color), { scale: 2, align: 'center' });
    else text5(g, b.text, RW / 2 + off, by + 5, b.color, { align: 'center' });
    if (b.max - b.t < 0.1) { g.fillStyle = 'rgba(255,255,255,0.45)'; g.fillRect(0, by, RW, bh); }
    g.globalAlpha = 1;
  }
  // the controls: a new player gets one tip at a time for the first seconds (three rounds), then only how to pause
  const tipEnd = tipRounds < 3 ? 18 : 6;
  if (scene === 'play' && st.t > tipEnd && !tipCounted) { tipCounted = true; tipRounds++; try { localStorage.setItem(TIPS_KEY, String(tipRounds)); } catch (e) { /* no storage */ } }
  if (st.t < 0.5) tipCounted = false;
  const guided = typeof tutOn === 'function' && tutOn(), fight = BOSS.on && !BOSS.dead, card = scene === 'play' && !guided && !fight && (drawMission(g, 188) || drawSorpresa(g, 188));   // misiones.js, sorpresas.js
  if (scene !== 'play') { /* a menu is open over the game: it lists the keys itself */ }
  else if (guided) { /* tutorial.js: its own card says one thing at a time */ }
  else if (drawHint(g, card || fight ? 166 : 196)) { /* emocion.js: something new, in a line */ }
  else if (card) { /* the mission, or the surprise, has the place */ }
  else if (st.t < tipEnd && !BOSS.on) {
    const T = firstTips(), k = tipRounds < 3 ? Math.min(T.length - 1, Math.floor(st.t / 6)) : 0, tt = st.t - k * 6;
    g.globalAlpha = clamp(Math.min(tt / 0.3, (tipEnd - st.t) / 0.6, k < T.length - 1 && tipRounds < 3 ? (6 - tt) / 0.4 : 9), 0, 1);
    const tw = Math.min(352, textW(T[k]) + 24);
    panel5(g, (RW - tw) / 2, 196, tw, 15);
    text5(g, T[k], RW / 2, 200, COL.white, { align: 'center' });
    g.globalAlpha = 1;
  } else if (BOSS.on && !BOSS.dead) { /* the boss's bar takes the bottom of the screen */ }
  else if (inputMode === 'kb') text5(g, 'P: PAUSA Y AJUSTES', RW - 3, 207, COL.gray, { align: 'right' });
  else if (inputMode === 'pad') text5(g, 'START: PAUSA', RW - 3, 207, COL.gray, { align: 'right' });
  // the beam: the whole screen flashes white-blue
  if (HX.flashT > 0) { const c = MK().beam; g.fillStyle = 'rgba(' + Math.round(150 + 105 * c[0]) + ',' + Math.round(150 + 105 * c[1]) + ',' + Math.round(150 + 105 * c[2]) + ',' + clamp(HX.flashT * 2.2, 0, 0.6).toFixed(2) + ')'; g.fillRect(-SAFE_L, 0, VIEWW, RH); }
  // a hit on the monster: the edges go red
  if (HX.hurtT > 0) { g.fillStyle = 'rgba(255,30,10,' + (clamp(HX.hurtT * 1.6, 0, 0.5)).toFixed(2) + ')'; g.fillRect(-SAFE_L, 0, VIEWW, 3); g.fillRect(-SAFE_L, RH - 3, VIEWW, 3); g.fillRect(-SAFE_L, 0, 3, RH); g.fillRect(VIEWW - SAFE_L - 3, 0, 3, RH); }
  // low on health: the edges beat red like a heart
  if (hf < 0.3 && !st.ending && !furyOn()) {
    const beat = Math.pow(Math.max(0, Math.sin(uiT * 6.5)), 6);
    if (beat > 0.05) { const w = 2 + Math.round(4 * beat); g.fillStyle = 'rgba(255,20,10,' + (0.35 * beat).toFixed(2) + ')'; g.fillRect(-SAFE_L, 0, VIEWW, w); g.fillRect(-SAFE_L, RH - w, VIEWW, w); g.fillRect(-SAFE_L, 0, w, RH); g.fillRect(VIEWW - SAFE_L - w, 0, w, RH); }
  }
  // the last stretch: a red frame
  drawPeaks(g); drawBossBar();
  if (left < 15 && !st.ending && !(BOSS.on && !BOSS.dead)) { g.fillStyle = 'rgba(255,40,20,0.35)'; if (Math.floor(uiT * 3) % 2) { g.fillRect(-SAFE_L, 0, VIEWW, 1); g.fillRect(-SAFE_L, RH - 1, VIEWW, 1); } }
  if (st.ending === 'win' && scene === 'play') textFx(g, inCamp() ? '¡NIVEL SUPERADO!' : '¡CIUDAD ARRASADA!', RW / 2, 90, FX.gold, { scale: 3, align: 'center' });
}
function dimAll(a) { hud.fillStyle = veil(a); hud.fillRect(-SAFE_L, 0, VIEWW, RH); }   // edge to edge, past the HUD's box
function guideRows() { // the controls for what the player is using, in two columns
  const sp = MK();
  if (inputMode === 'pad') return [[['STICK', 'CAMINAR'], ['STICK DER.', 'CÁMARA'], ['A', 'GOLPE'], ['B', 'PISOTÓN'], ['X / RT', sp.spName], ['LB / LT', 'RAYO']],
    [['START', 'JUGAR / PAUSA'], ['SELECT', 'REINICIAR'], ['CRUCETA', 'MOVERTE EN MENÚS'], ['A / B', 'ACEPTAR / ATRÁS']]];
  if (inputMode === 'tele') return [[['PALANCA', 'CAMINAR'], ['DESLIZA', 'GIRAR CÁMARA'], ['GOLPE', 'PUÑETAZO']],
    [['PISOTÓN', 'ONDA DE CHOQUE'], [sp.spName, 'MANTÉN PULSADO'], ['RAYO', 'CUANDO BRILLE'], ['PAUSA', 'ARRIBA EN TU CELULAR']]];
  if (inputMode === 'touch') return [[['PALANCA', 'CAMINAR'], ['ARRASTRA', 'GIRAR CÁMARA'], ['GOLPE', 'PUÑETAZO']],
    [['PISOTÓN', 'ONDA DE CHOQUE'], [sp.spName, 'MANTÉN PULSADO'], ['RAYO', 'CUANDO ESTÉ CARGADO']]];
  return [[['WASD', 'CAMINAR'], ['FLECHAS', 'CÁMARA'], ['RATÓN', 'ARRASTRA: CÁMARA'], ['J', 'GOLPE'], ['ESPACIO', 'PISOTÓN'], ['K (MANTÉN)', sp.spName], ['L', 'RAYO']],
    [['P / ESC', 'PAUSA'], ['M', 'SONIDO'], ['V', 'MENOS TEMBLOR'], ['R', 'REINICIAR']]];
}
function drawGuide(g, y) {
  const [colA, colB] = guideRows();
  const gap = Math.max(colA.length, colB.length) > 5 ? 10 : 12;
  colA.forEach((r, i) => { key5(g, r[0], 98, y + i * gap); text5(g, r[1], 104, y + i * gap, COL.white); });
  colB.forEach((r, i) => { key5(g, r[0], 250, y + i * gap); text5(g, r[1], 256, y + i * gap, COL.white); });
}
function drawTop(g, y, mark) { // the five best rounds as a small table
  const top = readTop();
  text5(g, mode === 'daily' ? 'RETO DE HOY · ' + dayLabel() + ' · ' + cityLabel(cityNum) : 'MEJORES PUNTAJES · ' + MODE_NAME[mode], RW / 2, y, COL.yellow, { align: 'center' });
  for (let i = 0; i < 5; i++) {
    const r = top[i], yy = y + 11 + i * 10, c = i + 1 === mark ? COL.yellow : i === 0 ? COL.white : COL.gray;
    text5(g, String(i + 1), 30, yy, COL.orange);
    if (!r) { text5(g, '-', 120, yy, '#6a6080', { align: 'right' }); continue; }
    text5(g, String(r.s), 120, yy, c, { align: 'right' });
    text5(g, r.p + '%' + (r.w ? '*' : ''), 176, yy, c, { align: 'right' });
    if (r.c) text5(g, cityShort(r.c), 186, yy, c);
    if (r.m && MON[r.m]) text5(g, MON[r.m].tag, 252, yy, c);
    text5(g, String(r.d), 360, yy, c, { align: 'right' });
  }
  const old = mode === 'daily' ? [] : readTop(true);
  if (old.length) text5(g, 'CON EL COMBO DE ANTES: ' + old.slice(0, 3).map(r => r.s).join('   '), RW / 2, y + 68, COL.gray, { align: 'center' });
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
  const R = it.R, lv = nivOf(monKind);
  restPose(R, uiT); nivDress(R, monKind, lv); if (R.nivRing) R.nivRing.rotation.y = uiT * 0.9;   // nivel.js
  R.root.rotation.y = 0.6 + uiT * 0.55;
  const d = it.h * 2.9;
  PREV.cam.aspect = w / h; PREV.cam.updateProjectionMatrix();
  PREV.cam.position.set(0, it.cy + it.h * 0.55, d); PREV.cam.lookAt(0, it.cy * 0.9, 0); PREV.cam.updateMatrixWorld(true);
  styleViewport(x + SAFE_L, RH - y - h, w, h);
  renderer.setClearColor(STYLE.ui === 'paint' ? (PAINT.preview || 0xe8dcc4) : nightStart ? 0x0a0818 : 0x2a1030, 1);
  const sh = SHARED.uShadowOn.value; SHARED.uShadowOn.value = 0;   // the world's shadows don't reach this little stage
  renderer.render(PREV.scene, PREV.cam);
  SHARED.uShadowOn.value = sh;
  styleViewportReset(); renderer.setClearColor(0x000000, 1);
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
function drawTitleHud() { // the title: the name on top, the menu on the left, what the round will be on the right (menu.js)
  const g = hud;
  if (typeof duiActive === 'function' && duiActive()) { duiDrawTitle(g); return; }   // ui.js draws the menu in HTML; here only the monster in its window
  g.fillStyle = veil(0.16); g.fillRect(-SAFE_L, 0, VIEWW, RH);
  topShade(80, 0.8);
  if (posterMode()) { drawTitleWord(g, 9); return; }
  const gr = g.createLinearGradient(0, 30, 0, RH); gr.addColorStop(0, veil(0)); gr.addColorStop(0.4, veil(0.5)); gr.addColorStop(1, veil(0.8));
  g.fillStyle = gr; g.fillRect(-SAFE_L, 30, VIEWW, RH - 30);
  drawTitleWord(g, 6);
  if (UI.scr === 'controls' || UI.scr === 'records' || UI.scr === 'home') {
    panel5(g, 8, 42, 368, 142);
    if (UI.scr === 'home') {   // an iPhone has no full-screen button in Safari: the game opened from the home screen has the whole screen
      text5(g, 'PANTALLA COMPLETA EN IPHONE', RW / 2, 50, COL.orange, { align: 'center' });
      ['1. EN SAFARI, TOCA COMPARTIR (EL CUADRO CON LA FLECHA)', '2. ELIGE «AGREGAR A INICIO» Y LUEGO «AGREGAR»', '3. ABRE APLASTA CIUDAD DESDE SU ÍCONO'].forEach((t, i) => text5(g, t, 30, 72 + i * 18, COL.white));
      text5(g, 'SE ABRE SIN BARRAS, DE ORILLA A ORILLA, Y JUEGA SIN INTERNET', RW / 2, 136, COL.gray, { align: 'center' });
      text5(g, 'GIRA EL TELÉFONO PARA VERLO EN GRANDE', RW / 2, 152, COL.gray, { align: 'center' });
    } else if (UI.scr === 'controls') {
      text5(g, 'CONTROLES', RW / 2, 48, COL.orange, { align: 'center' }); drawGuide(g, 64);
      text5(g, 'MENÚS: FLECHAS Y ENTER, CLIC O TOQUE · ESC VUELVE', RW / 2, 164, COL.gray, { align: 'center' });
    }
    else drawTop(g, 52, 0);
    menuDraw(g); return;
  }
  panel5(g, LX - 4, PY - 2, LW + 8, RH - PY - 2);
  menuDraw(g);
  menuHint(g, LX - 4, RH - 13, LW + 8, UI.scr !== 'main' && 'ESC: ATRÁS');
  drawTitleRight(g);
}
function drawPauseHud() {
  if (typeof duiActive === 'function' && duiActive()) { dimAll(0.45); return; }
  dimAll(0.7);
  hud.fillStyle = veil(0.8); hud.fillRect(-SAFE_L, 0, VIEWW, PY);
  textFx(hud, 'PAUSA', RW / 2, 8, FX.white, { scale: 4, align: 'center' });
  panel5(hud, LX - 4, PY - 2, LW + 8, RH - PY - 2);
  menuDraw(hud);
  menuHint(hud, LX - 4, RH - 13, LW + 8, 'ESC: SEGUIR');
  panel5(hud, RX, PY, RWD, RH - PY - 4);
  drawControlsCompact(hud, RX, PY, RWD);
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
function winTitle() { return inCamp() ? (HX.campDone ? '¡CAMPAÑA COMPLETA!' : '¡NIVEL ' + (HX.lvl + 1) + ' SUPERADO!') : '¡CIUDAD ARRASADA!'; }
function endButtons() { menuDraw(hud); } // what to do next (menu.js): a new city, this one again, or the menu
function drawOverHud() {
  const st = state;
  if (typeof duiActive === 'function' && duiActive()) { dimAll(0.5); return; }
  if (PL.n > 1) { dimAll(0.55); textFx(hud, HX.why === 'time' ? 'SE ACABÓ EL TIEMPO' : '¡LOS DERRIBARON!', RW / 2, 30, FX.red, { scale: 3, align: 'center' });
    statCard(68, [() => text5(hud, st.gained, RW / 2, 76, COL.white, { align: 'center' }), () => textFx(hud, 'PUNTOS ' + countUp(st.score), RW / 2, 92, FX.gold, { scale: 2, align: 'center' }), bestLine(st), () => nivDrawEnd(hud)]);   // nivel.js
    endButtons(); return; }
  dimAll(0.55);
  topShade(80, 0.6);
  textFx(hud, HX.why === 'time' ? 'SE ACABÓ EL TIEMPO' : '¡TE DERRIBARON!', RW / 2, 30, FX.red, { scale: 3, align: 'center' });
  statCard(68, [
    () => text5(hud, st.gained, RW / 2, 76, COL.white, { align: 'center' }),
    () => textFx(hud, 'PUNTOS ' + countUp(st.score), RW / 2, 92, FX.gold, { scale: 2, align: 'center' }),
    bestLine(st),
    () => text5(hud, downLine(), RW / 2, 132, COL.gray, { align: 'center' }),
    () => text5(hud, inCamp() ? 'NIVEL ' + (HX.lvl + 1) + ' · ' + LV().name + ' · META: ' + goalPct() + '% Y EL JEFE' : MK().tag + ' · ' + MODE_NAME[mode] + ' · META: ' + tune.winPercent + '% · ' + cityLabel(cityNum), RW / 2, 146, COL.gray, { align: 'center' }),
  ]);
  if (typeof wrDrawEnd === 'function') wrDrawEnd(hud);   // records.js
  endButtons();
}
function drawResultsHud() {
  const st = state;
  if (typeof duiActive === 'function' && duiActive()) { dimAll(0.45); return; }
  if (PL.n > 1) { dimAll(0.5);
    const vs = PL.mode === 'vs', w = vs ? PL.round.winner : 0;
    textFx(hud, vs ? (NET.on ? (w === NET.me ? '¡GANASTE!' : '¡GANA TU AMIGO!') : '¡GANA EL JUGADOR ' + (w + 1) + '!') : winTitle(), RW / 2, 30, vs ? (w ? FX.white : FX.gold) : FX.gold, { scale: 3, align: 'center' });
    statCard(68, [() => text5(hud, st.gained, RW / 2, 76, COL.white, { align: 'center' }),
      () => vs ? textFx(hud, MON[PL.kinds[0]].tag + ' ' + PL.round.wins[0] + ' - ' + PL.round.wins[1] + ' ' + MON[PL.kinds[1]].tag, RW / 2, 92, FX.fire, { scale: 2, align: 'center' }) : textFx(hud, 'PUNTOS ' + countUp(st.score), RW / 2, 92, FX.fire, { scale: 2, align: 'center' }), () => nivDrawEnd(hud)]);
    endButtons(); return; }
  dimAll(0.5);
  topShade(80, 0.6);
  textFx(hud, winTitle(), RW / 2, 30, FX.gold, { scale: 3, align: 'center' });
  statCard(68, [
    () => text5(hud, st.gained, RW / 2, 76, COL.white, { align: 'center' }),
    () => textFx(hud, 'PUNTOS ' + countUp(st.score), RW / 2, 92, FX.fire, { scale: 2, align: 'center' }),
    bestLine(st),
    () => text5(hud, downLine(), RW / 2, 132, COL.gray, { align: 'center' }),
    () => text5(hud, HX.campDone ? 'PUNTOS DE TODA LA CAMPAÑA: ' + (HX.campTotal || 0) + '  ·  MEJOR: ' + camp.best : MK().tag + ' · VIDA QUE TE QUEDÓ: ' + Math.round(M.hp / maxHp() * 100) + '%  ·  ' + cityLabel(cityNum), RW / 2, 146, HX.campDone ? COL.yellow : COL.gray, { align: 'center' }),
  ]);
  if (typeof wrDrawEnd === 'function') wrDrawEnd(hud);   // records.js
  endButtons();
}
function drawNoGL() {
  const g = hud;
  g.fillStyle = '#100818'; g.fillRect(-SAFE_L, 0, VIEWW, RH);
  text5(g, 'ESTE NAVEGADOR NO OFRECE WEBGL', RW / 2, 90, COL.white, { align: 'center' });
  text5(g, 'EL JUEGO NECESITA WEBGL PARA DIBUJAR LA CIUDAD', RW / 2, 104, COL.gray, { align: 'center' });
}

// ---- the figures scene: every kind of figure, name under it, drawn as in play -------------------------------------------------------------
let figScene = null, figCam = null, fig = null;
function buildFigures() {
  figScene = new THREE.Scene();
  figCam = new THREE.PerspectiveCamera(34, VIEWW / RH, 0.5, 300);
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
  applyTimeOfDay(0.0, 0, true);
  figCam.position.set(0, 9.5, 64); figCam.lookAt(0, 5.2, 0); figCam.updateMatrixWorld(true);
  if (renderer) renderer.render(figScene, figCam);
  hud.fillStyle = 'rgba(8,4,16,0.0)';
  fig.items.forEach((it, i) => {   // the names take two rows, so the long ones never run together
    _pv.set(it.x, -0.4, 0).project(figCam);
    const sx = (_pv.x * 0.5 + 0.5) * VIEWW - SAFE_L, sy = (-_pv.y * 0.5 + 0.5) * RH;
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
