'use strict';
// The octopus's water. When it comes up out of the sea a tsunami comes in behind it: a swell that rises out at sea, breaks
// over the quay and runs up the streets as a wall of foam, slowing as it goes, then fills them and drains back to the sea.
// A city with a river (Paris, London) floods from its banks too. The water only goes where the streets take it (the
// buildings stand in its way), and it carries off what it meets: cars, benches, umbrellas and kiosks float away and are
// left as wrecks where the water leaves them, trees and street lights fall, soldiers are swept off, the ground floors of
// wooden houses give way. The rubble floats and drifts with the current. Later in the round a stomp of the octopus raises
// a smaller wave of its own, once the last one has drained.
//
// The water is a grid of squares of 2 x 2 (the city's own blocks), from the sea to the back of the map. When a wave starts,
// one pass works out when it reaches every square and how deep it gets there (the fastest way along the streets, the
// wave losing its strength with every metre of land). From then on everything follows the round's clock: the drawing in
// the vertex shader (ps1.js, USE_FLOOD), with nothing sent to the GPU each frame, and the game here with the same sums.
// It is part of the game (what it knocks over scores, and it takes no random numbers but the effects' own vrng), so both
// phones of a room flood the same.

const FL_C = 2, FL_X0 = -100, FL_Z0 = -100, FL_NX = 100, FL_NZ = 115, FL_N = FL_NX * FL_NZ;   // x -100..100, z -100..130
const FL_QUAY = 78, FL_SEA_V = 24;   // where the land ends, and how fast a wave runs across open water
const FLOOD = {
  st: 0, kind: '', t0: 0, TH: 0, DR: 0, end: 0, next: 0, said: 0,
  arr: new Float32Array(FL_N), P: new Float32Array(FL_N), C: new Float32Array(FL_N), V: new Float32Array(FL_N),
  fx: new Float32Array(FL_N), fz: new Float32Array(FL_N), d: new Float32Array(FL_N), R: new Float32Array(FL_N), v0: new Float32Array(FL_N),
  sea: new Uint8Array(FL_N), order: [], lo: 0, hits: [], hitAt: 0, tanks: new Set(),
  mesh: null, uni: null, vx: 0, vz: 0,
};
const FL_NEVER = 9999;
const FL_SWEEP = { car: 0.42, bench: 0.3, stop: 0.36, hydrant: 0.3 };   // what floats off, and how deep the water must be for it (times its size)

function flCell(x, z) {
  const i = Math.floor((x - FL_X0) / FL_C), j = Math.floor((z - FL_Z0) / FL_C);
  return i < 0 || j < 0 || i >= FL_NX || j >= FL_NZ ? -1 : j * FL_NX + i;
}
function flBlocked(i, j) {   // a building stands on this square (the city's grid ends at z = 100: beyond is sea)
  if (j >= 100) return false;
  return CITY.colH[i + j * GRID] > 0;
}
function flOn() { return FLOOD.st === 1; }

// ---- the depth of the water on one square, now: the same sums as the vertex shader (ps1.js) ----------------------------------
function flDrainAt(a) { return Math.max(a + 2.5, FLOOD.TH - a * 0.35); }
function flSmooth(a, b, x) { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
function flDepthCell(c, t) {   // [still water, the crest on top of it]
  const a = FLOOD.arr[c]; if (a >= FL_NEVER) return 0;
  const L = t - a; if (L < 0) return 0;
  const ds = flDrainAt(a), dr = 1 - flSmooth(ds, ds + FLOOD.DR, t);
  _flCrest = FLOOD.C[c] * Math.exp(-L * 1.8) * dr;
  return FLOOD.P[c] * flSmooth(0, 0.9, L) * dr;
}
let _flCrest = 0;
// the water at a point: its depth (crest included), and where it runs (FLOOD.vx, vz)
function floodAt(x, z) {
  FLOOD.vx = 0; FLOOD.vz = 0; _flCrest = 0;
  if (FLOOD.st !== 1) return 0;
  const c = flCell(x, z); if (c < 0 || FLOOD.sea[c]) return 0;
  const t = state.t - FLOOD.t0, d = flDepthCell(c, t), cr = _flCrest;
  if (d + cr <= 0.02) return 0;
  const a = FLOOD.arr[c], L = t - a, ds = flDrainAt(a);
  const u = t > ds ? -1.8 : FLOOD.V[c] * Math.exp(-L / 1.6) * 0.9 + 0.7;   // in with the wave, slower and slower; back out to sea as it drains
  FLOOD.vx = FLOOD.fx[c] * u; FLOOD.vz = FLOOD.fz[c] * u;
  return d + cr;
}
function floodDepth(x, z) { return floodAt(x, z); }
function floodCrest() { return _flCrest; }   // of the last floodAt

// ---- a wave starts: when it reaches each square, how deep, which way it runs ----------------------------------------------------
// kind 'tsunami': in from the open sea along the whole coast (and up the river, if the city has one); 'ola': out from a point
function floodStart(kind, x, z) {
  if (FLOOD.st === 1 || !CITY.colH) return false;
  const big = kind === 'tsunami';
  const F = FLOOD, arr = F.arr, d = F.d;
  arr.fill(FL_NEVER); d.fill(0); F.P.fill(0); F.C.fill(0); F.V.fill(0); F.fx.fill(0); F.fz.fill(0);
  for (let j = 0; j < FL_NZ; j++) for (let i = 0; i < FL_NX; i++) F.sea[j * FL_NX + i] = FL_Z0 + (j + 0.5) * FL_C > FL_QUAY ? 1 : 0;
  // the sources: a time to start at, and how far and fast the water goes on land from there
  const H = flHeap(); H.n = 0;
  F.tMax = big ? 11 : 6;
  const src = (c, t, R, v0) => { if (t < arr[c]) { arr[c] = t; d[c] = 0; F.R[c] = R; F.v0[c] = v0; H.push(c, t); } };
  if (big) {
    for (let j = FL_NZ - 2; j < FL_NZ; j++) for (let i = 0; i < FL_NX; i++) src(j * FL_NX + i, 0, 104, 16);
    const T = CITY.T;
    if (T && T.wet) for (let j = 0; j < 100; j++) for (let i = 0; i < FL_NX; i++) {   // the river rises a moment after the sea breaks
      const cx = FL_X0 + (i + 0.5) * FL_C, cz = FL_Z0 + (j + 0.5) * FL_C;
      if (T.wet(cx, cz)) src(j * FL_NX + i, 2.4 + (FL_QUAY - cz) * 0.004, 56, 10);
    }
  } else {
    for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) {
      const c = flCell(x + di * FL_C, z + dj * FL_C); if (c < 0) continue;
      const i = c % FL_NX, j = (c / FL_NX) | 0; if (flBlocked(i, j) || di * di + dj * dj > 5) continue;
      src(c, 0, 40, 12);
    }
  }
  if (!H.n) return false;
  // the fastest way to each square: on land the wave slows as it spends its strength, and stops where it is spent
  while (H.n) {
    const a = H.pop(), ta = arr[a];
    if (H.lastKey > ta + 1e-6) continue;   // an older, slower entry for a square already reached sooner
    const ai = a % FL_NX, aj = (a / FL_NX) | 0;
    for (let k = 0; k < 8; k++) {
      const di = FL_DI[k], dj = FL_DJ[k], bi = ai + di, bj = aj + dj;
      if (bi < 0 || bj < 0 || bi >= FL_NX || bj >= FL_NZ) continue;
      if (flBlocked(bi, bj)) continue;
      if (di && dj && (flBlocked(ai + di, aj) || flBlocked(ai, aj + dj))) continue;   // no squeezing between two corners
      const b = bj * FL_NX + bi, L = di && dj ? 2.828 : 2;
      let tb, db;
      if (F.sea[b]) { db = d[a]; tb = ta + L / FL_SEA_V; }
      else {
        db = d[a] + L; if (db >= F.R[a] * 0.97) continue;
        tb = ta + L / Math.max(1.2, F.v0[a] * (1 - db / F.R[a]));
      }
      if (tb >= arr[b] || tb > F.tMax) continue;   // late water goes no further
      arr[b] = tb; d[b] = db; F.R[b] = F.R[a]; F.v0[b] = F.v0[a]; F.fx[b] = di / (L / 2); F.fz[b] = dj / (L / 2);
      H.push(b, tb);
    }
  }
  // how deep, how high the crest, how fast it comes in
  F.order.length = 0;
  for (let c = 0; c < FL_N; c++) {
    if (arr[c] >= FL_NEVER) continue;
    F.order.push(c);
    if (F.sea[c]) {
      const z0 = FL_Z0 + ((c / FL_NX) | 0) * FL_C + 1;
      F.C[c] = big ? 1.0 + 4.6 * Math.max(0, 1 - (z0 - FL_QUAY) / 50) : 1.3 * Math.max(0, 1 - Math.hypot(FL_X0 + (c % FL_NX) * FL_C + 1 - x, z0 - z) / 34);
      F.V[c] = FL_SEA_V;
      if (!F.fx[c] && !F.fz[c]) F.fz[c] = -1;
    } else {
      const q = d[c] / F.R[c];
      F.P[c] = (big ? 1.55 : 0.95) * (0.22 + 0.78 * Math.pow(1 - q, 0.8));
      F.C[c] = (big ? 3.4 : 1.6) * Math.pow(1 - q, 1.4) + 0.2;
      F.V[c] = Math.max(1.2, F.v0[c] * (1 - q));
    }
  }
  F.order.sort((p, q) => arr[p] - arr[q]); F.lo = 0;
  F.kind = kind; F.t0 = state.t; F.TH = big ? 13 : 6.5; F.DR = big ? 5 : 3; F.st = 1; F.said = 0;
  let last = 0; for (const c of F.order) last = Math.max(last, flDrainAt(arr[c]) + F.DR);
  F.end = last + 0.2;
  // the ground floors it will break: a few wooden ones, where the crest is highest (not in a fight)
  F.hits.length = 0; F.hitAt = 0; F.tanks.clear();
  if (PL.mode !== 'vs') for (const bl of CITY.blocks) {
    if (!bl.alive || bl.iy !== 0 || bl.mat !== 1) continue;
    let best = -1, bt = FL_NEVER;
    for (const [ox, oz] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) { const c = flCell(bl.x + ox, bl.z + oz); if (c >= 0 && !F.sea[c] && arr[c] < bt) { bt = arr[c]; best = c; } }
    if (best < 0 || F.C[best] < (big ? 2.4 : 1.5)) continue;
    F.hits.push({ bl, at: bt + 0.12, fx: F.fx[best], fz: F.fz[best], c: F.C[best] });
  }
  F.hits.sort((p, q) => q.c - p.c || p.at - q.at); F.hits.length = Math.min(F.hits.length, big ? 18 : 6);   // the strongest few: a push, not the round
  F.hits.sort((p, q) => p.at - q.at);
  flUpload();
  return true;
}
const FL_DI = [1, -1, 0, 0, 1, 1, -1, -1], FL_DJ = [0, 0, 1, -1, 1, -1, 1, -1];
let _flH = null;
function flHeap() { // a binary heap of squares by time
  if (_flH) return _flH;
  const k = new Float32Array(FL_N * 8), v = new Int32Array(FL_N * 8);
  _flH = { n: 0, lastKey: 0,
    push(c, t) { let i = this.n++; while (i > 0) { const p = (i - 1) >> 1; if (k[p] <= t) break; k[i] = k[p]; v[i] = v[p]; i = p; } k[i] = t; v[i] = c; },
    pop() {
      const top = v[0]; this.lastKey = k[0]; const lk = k[--this.n], lv = v[this.n]; let i = 0;
      for (;;) { let c = 2 * i + 1; if (c >= this.n) break; if (c + 1 < this.n && k[c + 1] < k[c]) c++; if (k[c] >= lk) break; k[i] = k[c]; v[i] = v[c]; i = c; }
      k[i] = lk; v[i] = lv; return top;
    } };
  return _flH;
}

// ---- the water's mesh: a grid over the city whose height the vertex shader works out from the round's clock ---------------------
function initFlood(scene) {
  const nx = FL_NX + 1, nz = FL_NZ + 1, pos = new Float32Array(nx * nz * 3), uv = new Float32Array(nx * nz * 2), nor = new Float32Array(nx * nz * 3);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const v = j * nx + i; pos[v * 3] = FL_X0 + i * FL_C; pos[v * 3 + 2] = FL_Z0 + j * FL_C; nor[v * 3 + 1] = 1; uv[v * 2] = i; uv[v * 2 + 1] = j;
  }
  const idx = new Uint32Array(FL_NX * FL_NZ * 6); let k = 0;
  for (let j = 0; j < FL_NZ; j++) for (let i = 0; i < FL_NX; i++) { const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1; idx[k++] = a; idx[k++] = c; idx[k++] = b; idx[k++] = b; idx[k++] = c; idx[k++] = d; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('aFlood', new THREE.BufferAttribute(new Float32Array(nx * nz * 4), 4));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  const mat = ps1Mat({ mat: 15, base: [1, 1, 1], texel: 8, flood: true });
  FLOOD.uni = mat.uniforms.uFl;
  const m = new THREE.Mesh(g, mat);
  m.frustumCulled = false; m.visible = false; m.userData.noShadow = true; m.renderOrder = 1;
  scene.add(m); FLOOD.mesh = m;
}
function flUpload() {   // each corner takes the soonest of the squares round it (so the water reaches the walls)
  const F = FLOOD, nx = FL_NX + 1, at = F.mesh.geometry.attributes.aFlood, A = at.array;
  for (let j = 0; j <= FL_NZ; j++) for (let i = 0; i <= FL_NX; i++) {
    let a = FL_NEVER, P = 0, C = 0;
    for (let dj = -1; dj <= 0; dj++) for (let di = -1; di <= 0; di++) {
      const ci = i + di, cj = j + dj; if (ci < 0 || cj < 0 || ci >= FL_NX || cj >= FL_NZ) continue;
      const c = cj * FL_NX + ci; if (F.arr[c] >= FL_NEVER) continue;
      if (F.arr[c] < a) a = F.arr[c]; if (F.P[c] > P) P = F.P[c]; if (F.C[c] > C) C = F.C[c];
    }
    const v = (j * nx + i) * 4;
    A[v] = a; A[v + 1] = P; A[v + 2] = C; A[v + 3] = FL_Z0 + j * FL_C > FL_QUAY + 0.5 ? 1 : 0;
  }
  at.needsUpdate = true;
  // only the squares this wave reaches are drawn
  const ix = F.mesh.geometry.index, I = ix.array; let k = 0;
  for (const c of F.order) { const i = c % FL_NX, j = (c / FL_NX) | 0, a = j * nx + i, b = a + 1, cc = a + nx, d = cc + 1; I[k++] = a; I[k++] = cc; I[k++] = b; I[k++] = b; I[k++] = cc; I[k++] = d; }
  ix.needsUpdate = true; F.mesh.geometry.setDrawRange(0, k);
  F.uni.value.set(0, F.TH, F.DR, 0);
  F.mesh.visible = true;
}
function syncFlood() {   // once per drawing: only the clock moves
  if (!FLOOD.mesh) return;
  FLOOD.mesh.visible = FLOOD.st === 1;
  if (FLOOD.st === 1) FLOOD.uni.value.x = state.t - FLOOD.t0;
}
function clearFlood() {
  FLOOD.st = 0; FLOOD.next = 0; FLOOD.hits.length = 0; FLOOD.order.length = 0; FLOOD.sweptN = 0;
  if (ST.swept) ST.swept.length = 0;
  if (FLOOD.mesh) FLOOD.mesh.visible = false;
}

// ---- the octopus: the tsunami as it comes up, a wave of its own when it stomps ------------------------------------------------
function floodRise(m) { if (floodStart('tsunami', m.x, m.z)) { sfxAt('tsunami', 1, m.x, Math.min(m.z, FL_QUAY)); FLOOD.said = 1; } }
function floodStomp(m) {
  if (FLOOD.st === 1 || state.t < FLOOD.next) return;
  if (!floodStart('ola', m.x, m.z)) return;
  showBanner('¡OLA!', 1.2, '#8ad8ff'); sfxAt('tsunami', 0.55, m.x, m.z); G.shake = Math.max(G.shake, 0.5);
}

// ---- one step of the round --------------------------------------------------------------------------------------------------------
function floodStep(dt) {
  const F = FLOOD;
  if (F.st !== 1) { flSweptStep(dt); return; }
  const t = state.t - F.t0;
  if (t > F.end) { F.st = 0; F.next = state.t + 9; flSweptStep(dt); return; }
  // the big one: a word and a shake as it breaks over the quay
  if (F.kind === 'tsunami' && F.said === 1 && t > 2.0) { F.said = 2; showBanner('¡TSUNAMI!', 1.8, '#8ad8ff'); G.shake = Math.max(G.shake, 0.9); rumblePattern([90, 40, 160, 60, 90], 0.8); cam.kick = Math.max(cam.kick, 0.6); }
  // spray and foam along the front as it runs
  while (F.lo < F.order.length && F.arr[F.order[F.lo]] < t - 0.45) F.lo++;
  let hi = F.lo; while (hi < F.order.length && F.arr[F.order[hi]] <= t) hi++;
  const span = hi - F.lo;
  if (span > 0) for (let k = 0; k < Math.min(7, 1 + (span >> 3)); k++) {
    const c = F.order[F.lo + Math.floor(vrng() * span)], cx = FL_X0 + (c % FL_NX) * FL_C + 1, cz = FL_Z0 + ((c / FL_NX) | 0) * FL_C + 1;
    const h = F.C[c] * (F.sea[c] ? 1 : 0.8), y = (F.sea[c] ? -1 : F.P[c] * 0.5) + h;
    fx('drop', cx + vspread(1), y, cz + vspread(1), F.fx[c] * 5 + vspread(3), vrand(3, 7) + h, F.fz[c] * 5 + vspread(3), vrand(0.6, 1.1), 0.4, 0.3);
    if (vrng() < (F.kind === 'ola' ? 0.18 : 0.4)) fx('steam', cx, y + 0.3, cz, F.fx[c] * 3 + vspread(1), vrand(0.5, 2), F.fz[c] * 3 + vspread(1), vrand(0.7, 1.2), 1.0, 3.0 + h * 0.4);
  }
  // the ground floors it breaks
  if (F.hitAt < F.hits.length) {
    let any = false; G.curCause = 'wave';
    while (F.hitAt < F.hits.length && F.hits[F.hitAt].at <= t) {
      const h = F.hits[F.hitAt++]; if (!h.bl.alive) continue;
      killBlock(h.bl, 'wave', h.fx, h.fz, 6, 0); any = true;
      if (vrng() < 0.5) fx('drop', h.bl.x, 1.5, h.bl.z, h.fx * 4 + vspread(2), vrand(4, 8), h.fz * 4 + vspread(2), 0.9, 0.45, 0.3);
    }
    if (any) settleColumns();
  }
  // the streets: what floats off, what falls
  if (ST.ready) for (const it of ST.items) {
    if (it.st !== 'ok' || it.onB) continue;
    const w = floodAt(it.x, it.z); if (w <= 0.05) continue;
    const need = FL_SWEEP[it.kind];
    if (need !== undefined && w > need * (it.r / (it.kind === 'car' ? 1.6 : 1)) + 0.12) flSweep(it);
    else if ((it.kind === 'tree' || it.kind === 'light') && _flCrest > 1.1) knock(it, FLOOD.vx || 1, FLOOD.vz, 'wave');
  }
  // the army: soldiers are swept off, the crest knocks a tank about once
  for (const s of ARMY.soldiers) if (s.st !== 2 && floodAt(s.x, s.z) > 0.45) killSoldier(s, FLOOD.vx || 0.01, FLOOD.vz, 7, 'wave');
  for (const tk of ARMY.tanks.slice()) { if (F.tanks.has(tk)) continue; floodAt(tk.x, tk.z); if (_flCrest > 1.5) { F.tanks.add(tk); hurtTank(tk, 0.9, 'wave'); } }
  // the people run from it, or are carried a little way and get up again (gente.js: nobody is hurt)
  if (GE.on) for (const p of GE.list) {
    if (p.st === G_AWAY || p.st === G_JUMP || p.st === G_DOWN) continue;
    if (floodAt(p.x, p.z) > 0.4) { const u = Math.hypot(FLOOD.vx, FLOOD.vz) || 1; geThrow(p, FLOOD.vx / u, FLOOD.vz / u, 4 + Math.min(6, u * 0.4), 3); }
  }
  flSweptStep(dt);
  flDebris(dt);
}
// a piece of the street that floats off: it counts as knocked over, and goes where the water goes
function flSweep(it) {
  it.st = 'swept'; it.move = null; it.t = 0; it.vx = FLOOD.vx; it.vz = FLOOD.vz; it.y = 0; it.hits = 0;
  it.spin = (it.x * 7.1 + it.z * 3.3) % 2 > 1 ? 1.2 : -1.2;   // no random number: the same both ways
  if (it.kind === 'car') { geCar(it.x, it.z, it.vx, it.vz); misGain('coche'); sorCar(); sfxAt('car', 0.5, it.x, it.z); }
  else if (it.kind === 'hydrant') ST.spray.push({ x: it.x, z: it.z, t: 4 });
  const v = ST_POINTS[it.kind] || 5; state.score += v; addPopup(it.x, 2, it.z, v, 1);
  FLOOD.sweptN = (FLOOD.sweptN || 0) + 1;
  if (!ST.swept) ST.swept = [];
  ST.swept.push(it);
}
function flSweptStep(dt) {
  const list = ST.swept; if (!list || !list.length) return;
  const k = CITY.T && CITY.T.itemK, kc = k ? (typeof k === 'object' ? k.car || 1 : k) : 1;
  for (let i = list.length - 1; i >= 0; i--) {
    const it = list[i];
    if (it.st !== 'swept') { list.splice(i, 1); continue; }
    it.t += dt;
    const w = floodAt(it.x, it.z), sea = it.z > FL_QUAY + 1;
    if (sea) {   // carried back out to sea: it goes under
      it.y = (it.y || 0) - dt * 1.4; it.x += it.vx * dt * 0.5; it.z += Math.max(0.5, it.vz) * dt * 0.5;
      if (it.y < -2.5) { it.st = 'gone'; list.splice(i, 1); }
      writeItem(it); continue;
    }
    if (w < 0.08 || it.t > 30) {   // the water has gone: it stays where it was left, a wreck
      it.st = 'crushed'; it.y = 0; it.squash = it.kind === 'car' ? 0.8 : 0.6; it.burnt = Math.max(it.burnt, 0.35); it.fall = it.kind === 'car' ? 0 : 0.6; it.fx = it.vx || 1; it.fz = it.vz || 0;
      writeItem(it); list.splice(i, 1); continue;
    }
    const a = Math.min(1, dt * 2.2);
    it.vx += (FLOOD.vx - it.vx) * a; it.vz += (FLOOD.vz - it.vz) * a;
    const nx = it.x + it.vx * dt, nz = it.z + it.vz * dt, B = CITY.T && CITY.T.bounds, r = it.r * 0.55;
    if (blockedAt(nx, nz, r) || (B && (nx < B[0] - 4 || nx > B[1] + 4 || nz < B[2] - 4))) {   // against a wall: it bumps and turns
      it.vx *= -0.3; it.vz *= -0.3; it.spin = -it.spin; it.hits++;
      if (it.hits < 4 && it.kind === 'car') sfxAt('crash', 0.25, it.x, it.z);
    } else { it.x = nx; it.z = nz; }
    const sp = Math.hypot(it.vx, it.vz);
    it.yaw += it.spin * dt * Math.min(1.5, 0.3 + sp * 0.12);
    it.y = Math.max(0, w - 0.45 * (it.kind === 'car' ? kc : 0.6)) + Math.sin(it.t * 3 + it.x) * 0.06;
    it.fall = Math.sin(it.t * 1.7 + it.z) * 0.12; it.fx = it.vz || 0.01; it.fz = -it.vx;
    if (vrng() < 0.08 && sp > 2) fx('drop', it.x, it.y + 0.6, it.z, vspread(2), vrand(2, 4), vspread(2), 0.6, 0.3, 0.25);
    writeItem(it);
  }
}
// the rubble on the ground floats off and drifts with the current; where the water leaves it, it settles again
function flDebris(dt) {
  if (!DB.mesh) return;
  const t = state.t - FLOOD.t0;
  for (let i = 0; i < DN; i++) {
    const s = DB.st[i];
    if (s !== 3 && s !== 4) continue;
    if (s === 3 && DB.sz[i] > 2.3) continue;
    const c = flCell(DB.x[i], DB.z[i]); if (c < 0 || FLOOD.sea[c]) { if (s === 4) { DB.y[i] -= dt * 1.5; if (DB.y[i] < -2) { DB.st[i] = 0; hideDebris(i); } else writeDebris(i); } continue; }
    const w = flDepthCell(c, t) + _flCrest;
    if (s === 3) {
      if (w < 0.3 + DB.sz[i] * 0.2) continue;
      if (DB.pk[i] >= 0) { RUB[DB.pk[i]] = Math.max(0, RUB[DB.pk[i]] - DB.pa[i]); DB.pk[i] = -1; }
      DB.st[i] = 4; DB.flat[i] = 1;
    }
    if (w < 0.12) { DB.st[i] = 2; DB.vx[i] = DB.vz[i] = 0; DB.vy[i] = 0; continue; }   // let it fall back and settle (updateDebris)
    floodAt(DB.x[i], DB.z[i]);
    const k = 1 / (1 + DB.sz[i] * 0.5), nx = DB.x[i] + FLOOD.vx * k * dt, nz = DB.z[i] + FLOOD.vz * k * dt;
    if (!blockedAt(nx, nz, 0.4)) { DB.x[i] = nx; DB.z[i] = nz; }
    DB.y[i] = w - DB.sz[i] * 0.3 + Math.sin(t * 2.3 + i) * 0.05;
    DB.ry[i] += dt * (i % 2 ? 0.6 : -0.6); DB.rx[i] += dt * 0.15;
    writeDebris(i);
  }
  DB.dirty = true;
}
