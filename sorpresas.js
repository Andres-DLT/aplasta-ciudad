'use strict';
// One surprise in every round, from a deck of eight that doesn't repeat until all of them have come out: an electric storm, a
// blackout, a runaway train, a petrol truck, meteorites, another monster that comes to fight, rush hour and a giant piñata.
// It comes once, before the first minute is over, and lasts a few seconds. Everything that changes the round draws from rng(), so two
// phones in a room see the same one: the one who opened the room deals the card (net.js). The daily challenge has one for each day,
// and a friend's challenge brings the friend's. None in VS, and no other monster in the campaign, which has its own bosses.

const SOR_IDS = ['tormenta', 'apagon', 'tren', 'pipa', 'meteoros', 'rival', 'trafico', 'pinata'];
const DECK_KEY = 'aplasta-ciudad-baraja', RIVALS = ['reptil', 'cangrejo', 'golem', 'pulpo', 'ala', 'escarabajo', 'gorila'];
const sorRnd = (a, b) => a + (b - a) * rng();

// ---- the deck ----------------------------------------------------------------------------------------------------------------
function deckRead() { try { const a = JSON.parse(localStorage.getItem(DECK_KEY) || '[]'); return Array.isArray(a) ? a.filter(k => SOR_IDS.includes(k)) : []; } catch (e) { return []; } }
function deckSave(a) { try { localStorage.setItem(DECK_KEY, JSON.stringify(a)); } catch (e) { /* no storage: each round deals from a whole deck */ } }
function deckDeal(camp) { const k = deckTop(!!camp); deckSave(deckRead().filter(q => q !== k)); return k; }   // net.js: for a room, taken at once
function deckTop(camp = inCamp()) { // the next card, without taking it: a round left before its surprise doesn't spend it
  let d = deckRead();
  if (!d.some(k => !camp || k !== 'rival')) { d = SOR_IDS.slice(); for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)), x = d[i]; d[i] = d[j]; d[j] = x; } deckSave(d); }
  return camp ? d.find(k => k !== 'rival') : d[0];
}
function sorPick() {
  const q = MANUAL || location.hostname === 'localhost' ? params.get('evento') : '';   // tests
  if (mode === 'vs' || q === 'no') return '';
  if (SOR_IDS.includes(q)) return q;
  if (NET.on) return SOR_IDS.includes(NET.card) ? NET.card : '';
  if (mode === 'daily') { const k = dailyNum(today()) % SOR_IDS.length, twin = { rayos: 'tormenta', meteoros: 'meteoros', coches: 'pipa' }[reglaDe(today())]; return SOR_IDS[SOR_IDS[k] === twin ? (k + 3) % SOR_IDS.length : k]; }   // not the same as the day's rule
  if (RETO.on && mode === RETO.mode) return SOR_IDS.includes(RETO.card) ? RETO.card : '';
  if (MANUAL) { const k = SOR_IDS[cityNum % SOR_IDS.length]; return inCamp() && k === 'rival' ? 'tormenta' : k; }
  return deckTop();
}
function sorReset() { // a new round
  const e = HX.ev; if (e && e.objs) for (const o of e.objs) ARMY.scene.remove(o);
  HX.ev = { id: sorPick(), st: 0, at: 40 + rng() * 14, t: 0, secs: 20, dark: 0, objs: [], marks: [], got: 0, need: 0 };
}
function sorOn() { return !!HX.ev && HX.ev.st === 1; }
function sorIs(id) { return sorOn() && HX.ev.id === id; }
function armyBlind() { return sorIs('apagon'); }   // army.js, campaign.js: with the lights out nobody aims
function sorDark() { return HX.rule === 'rayos' ? 1 : HX.ev ? HX.ev.dark : 0; }   // how far the sky goes toward the night

// ---- a way through the streets: from one side of the city to the other, passing near a point ---------------------------------
function sorPath(px, pz) {
  const LB = CITY.T && CITY.T.bounds || [-72, 72, -50, 70], N = GRID, open = new Uint8Array(N * N), from = new Int32Array(N * N).fill(-1), at = i => [(i % N) * BS - GOFF + 1, Math.floor(i / N) * BS - GOFF + 1];
  const wet = CITY.T && CITY.T.wet;
  for (let gz = 1; gz < N - 1; gz++) for (let gx = 1; gx < N - 1; gx++) { const x = gx * BS - GOFF + 1, z = gz * BS - GOFF + 1; if (x > LB[0] - 4 && x < LB[1] + 4 && z > LB[2] - 4 && z < LB[3] + 4 && z < 77 && !blockedAt(x, z, 1.5) && !(wet && wet(x, z))) open[gx + gz * N] = 1; }
  let s = -1, sd = 1e9; for (let i = 0; i < N * N; i++) if (open[i]) { const [x, z] = at(i), d = (x - px) * (x - px) + (z - pz) * (z - pz); if (d < sd) { sd = d; s = i; } }
  if (s < 0) return null;
  const q = [s]; from[s] = s; for (let k = 0; k < q.length; k++) { const c = q[k]; for (const d of [1, -1, N, -N, N + 1, N - 1, -N + 1, -N - 1]) { const n = c + d; if (n < 0 || n >= N * N || !open[n] || from[n] >= 0) continue; if ((d === N + 1 || d === -N - 1 || d === N - 1 || d === -N + 1) && (!open[c + (Math.abs(d) > 1 ? (d > 0 ? N : -N) : 0)])) continue; from[n] = c; q.push(n); } }
  if (q.length < 60) return null;
  const a = rng() * 6.283, far = (ux, uz) => { let b = s, bv = -1e9; for (const i of q) { const [x, z] = at(i), v = (x - px) * ux + (z - pz) * uz - 0.35 * Math.abs((x - px) * uz - (z - pz) * ux); if (v > bv) { bv = v; b = i; } } return b; };
  const walk = i => { const L = []; while (from[i] !== i) { L.push(at(i)); i = from[i]; } L.push(at(i)); return L; };
  let A = walk(far(Math.sin(a), Math.cos(a))), B = walk(far(-Math.sin(a), -Math.cos(a))); if (A.length < B.length) [A, B] = [B, A];   // the longer half first: whatever comes, comes from afar
  let P = [...A, ...B.reverse().slice(1)]; const mid = A.length - 1;
  for (let k = 0; k < 3; k++) P = P.map((p, i) => i === 0 || i === P.length - 1 ? p : [(P[i - 1][0] + p[0] * 2 + P[i + 1][0]) / 4, (P[i - 1][1] + p[1] * 2 + P[i + 1][1]) / 4]);   // round the corners
  const D = [0]; for (let i = 1; i < P.length; i++) D.push(D[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  return D[D.length - 1] < 50 ? null : { P, D, len: D[D.length - 1], mid: D[mid] };   // mid: how far along it passes near the point
}
function onPath(W, s) { // [x, z, heading] that far along
  s = clamp(s, 0, W.len - 0.01); let lo = 0, hi = W.D.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (W.D[m] <= s) lo = m; else hi = m; }
  const a = W.P[lo], b = W.P[hi], u = (s - W.D[lo]) / (W.D[hi] - W.D[lo] || 1); return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, Math.atan2(b[0] - a[0], b[1] - a[1])];
}
function sorAhead(d) { return [M.x + Math.sin(cam.yaw) * d, M.z + Math.cos(cam.yaw) * d]; }

// ---- the models: a few boxes each -----------------------------------------------------------------------------------------------
const SOR_M = {};
function sorMat(r, g, b, glow) { return ps1Mat({ mat: 0, base: [r, g, b], glow: glow || 0.08 }); }
function wagonModel(i) {
  const g = new THREE.Group(), C = i ? sorMat(0.93, 0.88, 0.76) : sorMat(0.86, 0.16, 0.12), D = sorMat(0.16, 0.17, 0.2), W = sorMat(0.35, 0.62, 0.8, 0.5), S = sorMat(0.98, 0.72, 0.12, 0.3);
  addBox(g, 2.6, 0.7, 6.4, D, 0, 0.5, 0); addBox(g, 2.9, 2.6, 6.6, C, 0, 2.1, 0); addBox(g, 3.0, 0.4, 6.7, S, 0, 1.2, 0); addBox(g, 3.0, 0.8, 5.4, W, 0, 2.7, 0); addBox(g, 2.4, 0.4, 6.0, D, 0, 3.6, 0);
  if (!i) { addBox(g, 2.0, 1.2, 1.0, D, 0, 1.3, 3.6); addBox(g, 0.6, 0.6, 0.3, sorMat(1, 0.95, 0.6, 1), 0, 2.4, 3.5); }
  return g;
}
function truckModel() {
  const g = new THREE.Group(), R = sorMat(0.9, 0.2, 0.12, 0.2), D = sorMat(0.15, 0.15, 0.18), T = sorMat(0.9, 0.9, 0.92, 0.15), Y = sorMat(1, 0.8, 0.1, 0.6);
  addBox(g, 2.4, 0.6, 7.4, D, 0, 0.5, 0); addBox(g, 2.4, 2.2, 1.9, R, 0, 1.8, 2.9); addBox(g, 2.1, 0.8, 0.3, sorMat(0.4, 0.7, 0.9, 0.4), 0, 2.2, 3.9);
  addBox(g, 2.6, 2.2, 5.0, T, 0, 2.0, -0.9); addBox(g, 2.0, 2.7, 4.8, T, 0, 2.0, -0.9); addBox(g, 2.75, 0.5, 5.05, R, 0, 2.0, -0.9); addBox(g, 0.7, 0.5, 0.7, Y, 0, 3.6, 2.9);
  return g;
}
function pinataModel() { // a star of seven points in paper colours, hanging from its rope
  const g = new THREE.Group(), s = addGroup(g, 0, 0, 0), P = [[0.95, 0.2, 0.45], [1, 0.75, 0.1], [0.2, 0.75, 0.45], [0.2, 0.55, 0.95], [0.75, 0.3, 0.9], [1, 0.45, 0.1], [0.95, 0.9, 0.3]];
  addBox(s, 2.6, 2.6, 2.6, sorMat(0.95, 0.35, 0.55, 0.35), 0, 0, 0); const b2 = addBox(s, 2.6, 2.6, 2.6, sorMat(0.98, 0.8, 0.2, 0.35), 0, 0, 0); b2.rotation.set(0.78, 0.78, 0);
  for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283, m = meshAt(spikeGeo(1.3, 3.0, 1.3), sorMat(P[i][0], P[i][1], P[i][2], 0.4), Math.sin(a) * 2.2, Math.cos(a) * 2.2, 0); m.rotation.z = -a; s.add(m); }
  addBox(g, 0.12, 40, 0.12, sorMat(0.8, 0.7, 0.5), 0, 21, 0); g.userData.star = s; return g;
}
const BUS = [[0.86, 0.14, 0.12], [0.98, 0.72, 0.1], [0.16, 0.5, 0.3], [0.2, 0.42, 0.85]];
function jamBus(x, z, yaw) { // rush hour's buses: long and easy to step on
  const K = CITY.T && CITY.T.itemK, k = Math.max(1, 1 / (typeof K === 'object' ? K.car || 1 : K || 1)) * 0.85, c = BUS[Math.floor(rng() * BUS.length)], P = (y, w, h, d, t) => part(false, 0, y * k, 0, w * k, h * k, d * k, t);
  return addItem('car', x, z, yaw, 2.6 * k, [P(0.2, 2.2, 0.5, 7.6, [0.12, 0.12, 0.14]), P(0.6, 2.5, 1.1, 8, c), P(1.7, 2.4, 0.8, 7.7, [0.28, 0.4, 0.52]), P(2.5, 2.5, 0.35, 8, c)], { tint: c, big: true });
}
function sorAdd(key, make) { const o = SOR_M[key] || (SOR_M[key] = make()); o.visible = true; ARMY.scene.add(o); HX.ev.objs.push(o); return o; }

function sorBolt(a, b) { // lightning from the clouds: a thick, broken line, for a moment
  let ox = 0, oz = 0; const n = 30;
  for (let i = 0; i <= n; i++) { const u = i / n; ox += vspread(5); oz += vspread(5); const k = 1 - u, x = lerp(a[0], b[0], u) + ox * k, y = lerp(a[1], b[1], u), z = lerp(a[2], b[2], u) + oz * k; fxNow('glow', x, y, z, 1.9, 0.55, 0.7, 1, 1, 1.4); fxNow('glow', x, y, z, 0.9, 1, 1, 1, 1, 2); }
}

function stormStep(e, dt) { // rain, and every so often a bolt on what stands tallest nearby: the storm's, and the lightning night's (reglas.js)
  for (let k = 0; k < 7; k++) { const a = vrng() * 6.283, r = 4 + vrng() * 40; fx('drop', M.x + Math.sin(a) * r, 22 + vspread(8), M.z + Math.cos(a) * r, 3, -46, 1, 0.5, 0.75, 0.75, 0.75, 0.85, 1.0, 1.2); }
  if (e.bolt && e.bolt.t > 0) { e.bolt.t -= dt; sorBolt(e.bolt.a, e.bolt.b); }
  e.next -= dt; if (e.next > 0) return; e.next = e.every || 0.95;
  let b = null; for (let k = 0; k < 26; k++) { const o = CITY.buildings[Math.floor(rng() * CITY.buildings.length)]; const d = Math.hypot(o.cx - M.x, o.cz - M.z); if (o.done || !o.alive || o.main || o.mon || d > 48 || d > 12 && k < 10 && Math.abs(angDiff(cam.yaw, Math.atan2(o.cx - M.x, o.cz - M.z))) > 0.7) continue; if (!b || o.ny > b.ny) b = o; }   // it goes for what stands tallest, in sight if it can
  if (!b) return;
  let y = 1; for (const bl of b.blocks) if (bl.alive) y = Math.max(y, bl.y);
  e.bolt = { t: 0.22, a: [b.cx + vspread(9), 62, b.cz + vspread(9)], b: [b.cx, y, b.cz] };
  hitBlocks(b.cx, y - 1, b.cz, 5.2, 4, { cause: 'shock', radial: true, speed: 13 }); if (b.power === 2) cutPower(b);
  fxLight(b.cx, y + 2, b.cz, 40, 1.2, 1.4, 2.2, 0.3); fxSparks(b.cx, y, b.cz, 10, 14); sfxAt('trueno', 1, b.cx, b.cz); G.shake = Math.max(G.shake, 0.4);
  forPlayers(() => { if (M.dead || M.ray >= 100) return; const c = Math.hypot(b.cx - M.x, b.cz - M.z) < 16; M.ray = Math.min(100, M.ray + (c ? 26 : 10)); if (M.ray >= 100 && !M.rayReady) { M.rayReady = true; sfx('ready'); } });
}
function meteorStep(e, dt) { // red circles on the ground, and what comes down on them a moment later: the surprise's, and the meteor shower's (reglas.js)
  e.next -= dt;
  if (e.next <= 0 && e.t < e.secs - 1.4) {
    e.next = e.every || 0.62; let x = M.x + M.vx * 0.9 + sorRnd(-3, 3), z = M.z + M.vz * 0.9 + sorRnd(-3, 3);
    if (rng() < 0.75) for (let k = 0; k < 12; k++) { const b = CITY.buildings[Math.floor(rng() * CITY.buildings.length)]; if (b.done || Math.hypot(b.cx - M.x, b.cz - M.z) > 44) continue; x = b.cx; z = b.cz; break; }
    const mk = allocMark('disc'); placeDisc(mk, x, z, 6); if (mk) e.marks.push(mk); e.L.push({ x, z, t: 1.25, mk });
  }
  for (let i = e.L.length - 1; i >= 0; i--) {
    const q = e.L[i]; q.t -= dt;
    if (q.t < 0.65) { const u = q.t / 0.65, y = 62 * u, x = q.x - 26 * u, z = q.z - 14 * u; fxNow('glow', x, y, z, 3.4, 1, 0.55, 0.15, 1, 1.6); fxNow('glow', x, y, z, 1.6, 1, 0.95, 0.7, 1, 1.6); fx('fire', x, y, z, vspread(2), 4, vspread(2), 0.5, 2.0, 0.6); if (vrng() < 0.5) fx('smoke', x, y, z, vspread(1), 1, vspread(1), 1.1, 1.4, 3.4, 0.3, 0.26, 0.24); }
    if (q.t <= 0) { e.L.splice(i, 1); freeMark(q.mk); const k = e.marks.indexOf(q.mk); if (k >= 0) e.marks.splice(k, 1); boom(q.x, 1, q.z, 6.2, 'boom', { dmg: 3, monsterDamage: 6 / armyDmg(), shake: 0.6 }); }
  }
}

// ---- each surprise: what it says, how long it lasts, and what it does ------------------------------------------------------------------
const SORPRESAS = {
  tormenta: { name: '¡TORMENTA ELÉCTRICA!', line: 'CADA RELÁMPAGO CARGA TU RAYO', secs: 17, night: 0.8,
    start(e) { e.next = 0.8; },
    step(e, dt) { stormStep(e, dt); } },
  apagon: { name: '¡APAGÓN!', line: 'EL EJÉRCITO NO TE VE: APROVECHA', secs: 18, night: 1,
    start() { SHARED.uBlack.value.set(0, 0, 400); sfx('apagon'); for (const h of ARMY.helis) if (h.st !== 'pass') { freeMark(h.mark); h.mark = null; h.st = 'rest'; h.t = 1; } },
    step(e, dt) { SHARED.uBlackAmt.value = e.t < 0.7 && Math.floor(e.t * 14) % 2 ? 0.2 : 1; forPlayers(() => { if (!M.dead && M.hp > 0) M.hp = Math.min(maxHp(), M.hp + maxHp() * 0.02 * dt); }); },   // hidden in the dark, it gets its breath back
    end() { // the lights again: the army takes a moment to find the monster, not all at once
      const T = CITY.tower; SHARED.uBlackAmt.value = T && T.done ? 1 : 0; if (T) SHARED.uBlack.value.set(T.cx, T.cz, 56); sfx('ready');
      for (const s of ARMY.soldiers) s.fireT = sorRnd(1, 4); for (const k of ARMY.tanks) k.fireT = Math.max(k.fireT, sorRnd(1.5, 5)); for (const h of ARMY.helis) if (h.st === 'rest') h.t = Math.max(h.t, sorRnd(1.5, 5)); JETS.next = Math.max(JETS.next, state.t + 4);
    } },
  tren: { name: '¡TREN EN FUGA!', line: 'PARA EL TREN', secs: 24, prize: 'vida',
    can() { const [x, z] = sorAhead(12); return sorPath(x, z); },
    start(e, W) { e.W = W; e.s = Math.max(0, W.mid - 66); e.sp = 14; e.need = 5; e.cars = Array.from({ length: 5 }, (_, i) => ({ o: sorAdd('w' + i, () => wagonModel(i)), ok: true, i })); sfx('tren'); this.step(e, 0); },
    step(e, dt) {
      if (!e.cars[0].ok) e.sp = Math.max(0, e.sp - 16 * dt); e.s += e.sp * dt; e.toot = (e.toot || 4) - dt; if (e.toot < 0 && e.sp > 6) { e.toot = 5; sfxAt('tren', 0.8, e.cars[0].x, e.cars[0].z); }
      for (const c of e.cars) { const p = onPath(e.W, e.s - c.i * 7.2); c.x = p[0]; c.z = p[1]; if (c.ok) { c.o.position.set(p[0], 0, p[1]); c.o.rotation.y = p[2]; c.o.visible = e.s - c.i * 7.2 > 0; if (e.sp > 4 && vrng() < 0.25) puffDust(p[0], 0.5, p[1], 0.7); } }
      if (e.got >= e.need) sorWin(e); else if (e.s - 4 * 7.2 >= e.W.len - 1) sorEnd('EL TREN ESCAPÓ');
    },
    hit(e, test, how, soft) { for (const c of e.cars) if (c.ok && test(c.x, c.z, 2.6)) { if (soft && (c.heat = (c.heat || 0) + STEP) < 0.4) continue; c.ok = false; c.o.visible = false; e.got++; fxExplosion(c.x, 1.5, c.z, 3.4, true); for (let k = 0; k < 6; k++) spawnPiece(c.x, 2, c.z, vspread(9), vrand(7, 15), vspread(9), vrand(0.7, 1.4), c.i ? 0.9 : 0.8, c.i ? 0.85 : 0.2, c.i ? 0.7 : 0.15, 0); sfxAt('car', 1, c.x, c.z); G.shake = Math.max(G.shake, 0.6); award(tune.pointsTank, c.x, 4, c.z, how, null); } } },
  pipa: { name: '¡PIPA DE GASOLINA!', line: 'HAZLA EXPLOTAR JUNTO A LOS EDIFICIOS', secs: 24,
    can() { const [x, z] = sorAhead(10); return sorPath(x, z); },
    start(e, W) { e.W = W; e.o = sorAdd('pipa', truckModel); e.need = 3; e.wait = 0; this.next(e); },
    next(e) { e.s = Math.max(0, e.W.mid - 40); e.live = true; e.o.visible = true; sfxAt('honk', 1, M.x, M.z); },
    step(e, dt) {
      if (!e.live) { e.wait -= dt; if (e.wait <= 0) { if (e.got >= e.need) { sorEnd(); return; } this.next(e); } return; }
      e.s += 10.5 * dt; const p = onPath(e.W, e.s); e.x = p[0]; e.z = p[1]; e.o.position.set(p[0], 0, p[1]); e.o.rotation.y = p[2];
      if (e.s >= e.W.len - 1) { e.live = false; e.o.visible = false; e.got++; e.wait = 0.8; }
    },
    hit(e, test, how, soft) { if (!e.live || !test(e.x, e.z, 2.8) || soft && (e.heat = (e.heat || 0) + STEP) < 0.3) return; e.heat = 0; e.live = false; e.o.visible = false; e.got++; e.wait = 1.6; boom(e.x, 1, e.z, 13, 'boom', { dmg: 3, monsterDamage: 0, shake: 1.2 }); G.freeze = Math.max(G.freeze, 5); rumble(1, 300); } },
  meteoros: { name: '¡METEORITOS!', line: 'SAL DE LOS CÍRCULOS ROJOS', secs: 17, night: 0.55,
    start(e) { e.next = 0.4; e.L = []; },
    step(e, dt) { meteorStep(e, dt); } },
  rival: { name: '', line: '', secs: 34, prize: 'todo',
    start(e) { rivalSpawn(e); },
    step(e) { if (!BOSS.on) return; const b = BOSS.b; if (b && b.st === 'fight' && e.t >= e.secs) { b.st = 'dying'; b.deadT = 0; b.run = true; showBanner('¡SE FUE A OTRA CIUDAD!', 1.8, '#a8aec0'); } } },
  trafico: { name: '¡HORA PICO!', line: 'CADA COCHE SUBE EL COMBO', secs: 20, prize: 'rayo',
    can() { const [x, z] = sorAhead(14), W = sorPath(x, z); return W || (ST.items.filter(i => i.kind === 'car' && i.st === 'ok' && misNear(i, 45)).length > 14 ? { P: [] } : null); },
    start(e, W) { // the jam: cars nose to tail along the street ahead
      if (W.P.length) for (let k = 0; k < 40; k++) { const s = W.mid + (k >> 2) * 4.8 * (k & 1 ? 1 : -1), lane = k & 2 ? 1.5 : -1.5; if (s < 0 || s > W.len) continue; const p = onPath(W, s), x = p[0] + Math.cos(p[2]) * lane, z = p[1] - Math.sin(p[2]) * lane; if (blockedAt(x, z, 0.9) || ST.items.some(i => i.st === 'ok' && Math.hypot(i.x - x, i.z - z) < (i.big || k % 3 === 0 ? 5.4 : 2.4))) continue; const it = k % 3 ? car(x, z, p[2], rng) : jamBus(x, z, p[2]); if (it) writeItem(it); }
      ST.box.count = ST.nb; ST.dirty = true; e.honk = 0; e.need = clamp(Math.floor(ST.items.filter(i => i.kind === 'car' && i.st === 'ok' && misNear(i, 45)).length * 0.5), 5, 12);
    },
    step(e, dt) { e.honk -= dt; if (e.honk <= 0) { e.honk = 0.45 + vrng() * 0.4; const L = ST.items.filter(i => i.kind === 'car' && i.st === 'ok' && Math.hypot(i.x - M.x, i.z - M.z) < 40); if (L.length) { const c = L[Math.floor(vrng() * L.length)]; sfxAt('honk', 1, c.x, c.z); } } if (e.got >= e.need) sorWin(e); } },
  pinata: { name: '¡PIÑATA GIGANTE!', line: 'DALE HASTA ROMPERLA', secs: 26, prize: 'todo',
    can() { // an open spot; better one that can be seen from here
      let any = null; for (let k = 0; k < 70; k++) { const a = cam.yaw + sorRnd(-1.2, 1.2), d = sorRnd(17, 34), ux = Math.sin(a), uz = Math.cos(a), x = M.x + ux * d, z = M.z + uz * d, LB = CITY.T && CITY.T.bounds; if (z > 74 || LB && (x < LB[0] || x > LB[1] || z < LB[2] || z > LB[3]) || blockedAt(x, z, 2.6)) continue; let see = true; for (let q = 4; q < d && see; q += 2) see = !blockedAt(M.x + ux * q, M.z + uz * q, 1); if (see) return { x, z }; any = any || { x, z }; } return any; },
    start(e, p) { e.x = p.x; e.z = p.z; e.need = 5; e.cd = 0; e.o = sorAdd('pinata', pinataModel); this.step(e, 0); },
    step(e, dt) { e.cd -= dt; e.sw = Math.max(0, (e.sw || 0) - dt); const k = 0.12 + 0.5 * (e.sw || 0); e.o.scale.setScalar(1.8); e.o.position.set(e.x, 11 + 8 * Math.max(0, 1 - e.t), e.z); e.o.rotation.set(Math.sin(e.t * 5) * k, e.t * 0.8, Math.cos(e.t * 4.3) * k); if (e.got >= e.need) sorWin(e); },
    hit(e, test, how, soft) { if (e.cd > 0 || how === 'trample' || !test(e.x, e.z, 5)) return; e.cd = soft ? 0.5 : 0.22; e.got++; e.sw = 0.8; for (let k = 0; k < 14; k++) fx('chip', e.x + vspread(2), 7 + vspread(2), e.z + vspread(2), vspread(9), vrand(2, 9), vspread(9), 1.1, 0.4, 0.3, vrng(), vrng(), vrng()); sfxAt('punchHit', 0.7, e.x, e.z); } },
};

// ---- its life ------------------------------------------------------------------------------------------------------------------------------
function sorStep(dt) { // emocion.js emoStep
  const e = HX.ev; if (!e || !e.id) return;
  const S = SORPRESAS[e.id], want = e.st === 1 && S.night || 0; e.dark += clamp(want - e.dark, -dt * 0.8, dt * 0.8);
  if (e.st === 2) return;
  if (e.st === 0) {
    if (clockT() < e.at) return;
    if (HX.fin > 0) { e.st = 2; return; }   // a round that went that fast has no room for it
    if (misQuiet() || HX.titan > 0 || HX.mis.cur) return;   // one thing at a time
    const go = S.can ? S.can() : true;
    if (!go) { e.id = e.id === 'pinata' ? 'tormenta' : 'pinata'; if (e.swap) { e.st = 2; return; } e.swap = true; return; }   // this city has no room for it now: another card
    e.st = 1; e.t = 0; e.secs = S.secs; e.got = 0; HX.mis.at = Math.max(HX.mis.at, clockT() + S.secs + 3);
    if (S.name) { showBanner(S.name, 2.4, '#ffd34a'); sfx('mision'); }
    S.start(e, go); cuenta('sorpresa_' + e.id);
    if (!NET.on && !MANUAL && mode !== 'daily' && !RETO.on) deckSave(deckRead().filter(k => k !== e.id));
    return;
  }
  e.t += dt;
  if (e.id !== 'rival' && (state.ending || HX.fin > 0 || (BOSS.on && !BOSS.dead))) { sorEnd(); return; }
  S.step(e, dt);
  if (e.st === 1 && e.id !== 'rival' && e.t >= e.secs) sorEnd();
}
function sorEnd(text) { // over, with or without a prize
  const e = HX.ev; if (e.st !== 1) return; e.st = 2;
  const S = SORPRESAS[e.id]; if (S.end) S.end(e);
  for (const m of e.marks) freeMark(m); e.marks.length = 0; for (const o of e.objs) o.visible = false;
  if (text) showBanner(text, 1.4, '#a8aec0');
}
function sorWin(e) { // the prize, at once
  const all = SORPRESAS[e.id].prize === 'todo', p = SORPRESAS[e.id].prize;
  if (e.id === 'pinata') { for (let k = 0; k < 70; k++) fx('chip', e.x + vspread(2), 7.5 + vspread(2), e.z + vspread(2), vspread(15), vrand(5, 18), vspread(15), vrand(1.4, 2.6), 0.55, 0.4, 0.3 + 0.7 * vrng(), 0.3 + 0.7 * vrng(), 0.3 + 0.7 * vrng()); fx('flash', e.x, 7.5, e.z, 0, 0, 0, 0.15, 4, 9); G.shake = Math.max(G.shake, 0.7); }
  sorEnd(); sfx('premio'); rumble(0.8, 200); cuenta('sorpresa_si');
  forPlayers(() => { if (M.dead) return; if (all || p === 'vida') M.hp = Math.min(maxHp(), M.hp + maxHp() * 0.4); if (all || p === 'rayo') { M.ray = 100; M.rayReady = true; } if (all) M.rage = 100; });
  showBanner(all ? '¡PREMIO! VIDA, FURIA Y RAYO' : p === 'vida' ? '¡PREMIO! VIDA' : '¡PREMIO! RAYO LLENO', 2, '#58e05a');
}
// a blow, a stomp, a blast, the special or the beam: whatever the surprise put in the street may be in its way (street.js)
function sorHit(test, how, soft) { const e = HX.ev; if (!sorOn() || how === 'army' || how === 'boom' && e.id === 'pipa' && e.wait > 0) return; const S = SORPRESAS[e.id]; if (S.hit) S.hit(e, test, how, soft); }
function sorCar() { if (!sorIs('trafico')) return; HX.ev.got++; comboFeed(9); }   // street.js: a car under its feet

// ---- another monster comes to fight: it uses the boss's place in the round (campaign.js), with its own body and its own blows ------------
function rivalSpawn(e) {
  const L = RIVALS.filter(k => PL.n > 1 ? !PL.kinds.includes(k) : k !== monKind), kind = L[Math.floor(rng() * L.length)], k0 = monKind;
  monKind = kind; const m = newMonster(); monKind = k0;
  const R = modelFor(1, kind), a = cam.yaw + (rng() - 0.5) * 0.8, LB = CITY.T && CITY.T.bounds || [-66, 66, -46, 70];
  const x = clamp(M.x + Math.sin(a) * 30, LB[0] + 4, LB[1] - 4), z = clamp(M.z + Math.cos(a) * 30, LB[2] + 4, Math.min(72, LB[3] - 4)), hp = 135 * (PL.n > 1 ? BOSS_TWO : 1);
  const b = { riv: kind, K: { name: MON[kind].tag, scale: 1, speed: 9, color: R.skin.rgb.slice() }, R, m, x, z, px: x, pz: z, y: 70, py: 70, yaw: Math.atan2(M.x - x, M.z - z), hp, max: hp, st: 'drop', t: 0, atkCd: 1.6, act: null, actT: 0, aim: [0, 0], marks: [], walk: 0, hurtT: 0, stagger: 0, deadT: 0, crushT: 0, boomT: 0, trail: [] };
  Object.assign(m, { x, z, px: x, pz: z, y: 70, yaw: b.yaw, pyaw: b.yaw, riseAt: -99, splash: 9 });
  R.root.visible = true; ARMY.scene.add(R.root); BOSS.on = true; BOSS.dead = false; BOSS.b = b; BOSS.missiles = [];
  for (const j of JETS.list) { ARMY.scene.remove(j.root); freeMark(j.mark); } JETS.list.length = 0;
  const mk = allocMark('disc'); placeDisc(mk, x, z, 8); b.marks.push(mk);
  showBanner('¡LLEGA ' + MON[kind].tag + '!', 2.4, '#ff3a3a'); sfx('siren'); hintOnce('rival', 'OTRO MONSTRUO QUIERE TU CIUDAD: GÁNALE');
}
function rivalFight(b, dt, d, want) { // campaign.js updateBoss, once it is on the ground
  const m = b.m; if (b.stagger <= 0 && !b.act) b.yaw += clamp(angDiff(b.yaw, want), -3 * dt, 3 * dt);
  let sp = 0;
  if (!b.act && b.stagger <= 0 && d > 8.5) {
    sp = b.K.speed * dt * Math.min(1, Math.max(0.25, Math.cos(angDiff(b.yaw, want)))); b.x += Math.sin(b.yaw) * sp; b.z += Math.cos(b.yaw) * sp;
    b.crushT -= dt; if (b.crushT <= 0) { b.crushT = 0.2; hitBlocks(b.x + Math.sin(b.yaw) * 2, 0, b.z + Math.cos(b.yaw) * 2, 4, 3, { cause: 'boss', disc: true, maxY: 30, dx: Math.sin(b.yaw), dz: Math.cos(b.yaw), speed: 9 }); }
  }
  m.speed = sp / dt; m.phase += sp * 0.5; const si = Math.floor(m.phase / Math.PI); if (si !== b.stepIdx) { b.stepIdx = si; if (sp) { sfxAt('step', 0.9, b.x, b.z); G.shake = Math.max(G.shake, 0.2); } }
  forPlayers(() => { const ox = M.x - b.x, oz = M.z - b.z, e = Math.hypot(ox, oz); if (e < 5.6 && e > 0.01) { const p = (5.6 - e) * 0.5; moveSlide(M, ox / e * p, oz / e * p, MK().rad); } });
  if (b.stagger > 0) { b.act = null; clearBossMarks(); }
  else if (!b.act) {
    b.atkCd -= dt;
    if (b.atkCd <= 0 && d < 12) { b.act = rng() < 0.62 ? 'punch' : 'stomp'; b.actT = 0; b.done = false; m.arm ^= 1; const mk = allocMark('disc'), r = b.act === 'punch' ? 5 : 9.5, f = b.act === 'punch' ? 7 : 2; b.hx = b.x + Math.sin(b.yaw) * f; b.hz = b.z + Math.cos(b.yaw) * f; b.hr = r; placeDisc(mk, b.hx, b.hz, r); if (mk) b.marks.push(mk); if (b.act === 'stomp') sfxAt('roar', 0.7, b.x, b.z); }
  } else {
    b.actT += dt; const T = b.act === 'punch' ? 0.95 : 1.25, hit = b.act === 'punch' ? 0.45 : 0.55;   // the blow lands about halfway: the red circle says where
    if (!b.done && b.actT >= T * hit) {
      b.done = true; clearBossMarks(); hitBlocks(b.hx, 0, b.hz, b.hr, 3, { cause: 'boss', disc: true, maxY: 16, radial: true, speed: 14 }); fx('ring', b.hx, 0.12, b.hz, 0, 0, 0, 0.45, 1.5, b.hr * 1.3); sfxAt(b.act === 'punch' ? 'punchHit' : 'stomp', 1, b.hx, b.hz); G.shake = Math.max(G.shake, 0.7);
      forPlayers(() => { const ox = M.x - b.hx, oz = M.z - b.hz, e = Math.hypot(ox, oz); if (e < b.hr + 1.2 && M.y > -6) { hurtMonster(b.act === 'punch' ? 9 : 7, 'boss'); for (let k = 0; k < 4; k++) moveSlide(M, Math.sin(b.yaw) * 1.4, Math.cos(b.yaw) * 1.4, MK().rad); } });
    }
    if (b.actT >= T) { b.act = null; b.atkCd = 0.7 + rng() * 0.7; }
  }
}
function rivalOver(b, dt) { // beaten, or tired of it: one leap and it is gone, and the round goes on
  if (b.deadT < 0.9 && !b.run) return true;
  b.leap = (b.leap || 0) + dt; b.y = 90 * b.leap * b.leap; b.x += Math.sin(b.yaw) * -14 * dt; b.z += Math.cos(b.yaw) * -14 * dt;
  if (b.leap > 1.1) { ARMY.scene.remove(b.R.root); clearBossMarks(); BOSS.on = false; BOSS.b = null; BOSS.dead = false; const e = HX.ev; if (b.run) sorEnd(); else if (e && e.st === 1) { award(tune.pointsHeli * 4, M.x, 14, M.z, 'boss', null); sorWin(e); } }
  return true;
}
function poseRival(b) { // drawn with the same pose as the player's own (game.js poseMonster), with its own numbers in place
  const m = b.m, T = b.act === 'punch' ? 0.95 : 1.25, k = { M, monster, monKind, trail: HX.trail, titan: HX.titan };
  Object.assign(m, { px: b.px, pz: b.pz, x: b.x, z: b.z, y: b.y, pyaw: b.yaw, yaw: b.yaw, act: b.act, actT: b.act ? b.actT / T * (b.act === 'punch' ? tune.punchTime : tune.stompTime) : 0, hurtT: b.hurtT, flinchT: b.stagger > 0 ? 0.35 : 0, roarT: b.st === 'fight' && b.t < 3 ? 1 : 0, dead: false });
  M = m; monster = b.R; monKind = b.riv; HX.trail = b.trail; HX.titan = 0;
  try { poseMonster(); if (b.st === 'dying' && !b.run) b.R.body.rotation.x = -0.5 * Math.min(1, b.deadT / 0.5); } finally { M = k.M; monster = k.monster; monKind = k.monKind; HX.trail = k.trail; HX.titan = k.titan; }
}

// ---- how it looks: its line and its time, where the missions go (misiones.js) ----------------------------------------------------------------
function drawSorpresa(g, y) {
  if (!sorOn() || state.ending || HX.ev.id === 'rival') return false;
  const e = HX.ev, S = SORPRESAS[e.id], cnt = e.need && e.id !== 'pipa' ? Math.min(e.need, e.got) + '/' + e.need : '', w = Math.max(150, textW(S.line) + textW(cnt) + (cnt ? 24 : 16)), x = (RW - w) / 2, y0 = y + 7;
  panel5(g, x, y0, w, 18, { edge: '#ff8a1e' }); text5(g, S.line, cnt ? x + 7 : RW / 2, y0 + 4, COL.white, { align: cnt ? 'left' : 'center' }); if (cnt) text5(g, cnt, x + w - 7, y0 + 4, COL.yellow, { align: 'right' });
  g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(x + 5, y0 + 13, w - 10, 2); g.fillStyle = COL.orange; g.fillRect(x + 5, y0 + 13, (w - 10) * clamp(1 - e.t / e.secs, 0, 1), 2);
  if (PL.n < 2) drawAim(g);
  return true;
}
