'use strict';
// The people of the city. They walk, stop and look around; when the monster comes they see it, point at it, film it, shout
// and run: down the streets, out of the buildings it hits, out of the cars it is about to step on. A stomp throws them off
// their feet, and they get up and keep running. Nobody is ever hurt: whoever it is about to step on jumps clear.
// Pigeons take off all at once, and a few dogs bark and run.
//
// All of it is only for the eyes and the ears: it reads the round and never changes it (not its random numbers, its score or
// its city), so each phone in a room may have its own crowd (net.js), and a slow one a smaller one.
// One instanced mesh draws every piece: a person is eight boxes at most, a dog seven, a pigeon three.

const GE = { on: false, list: [], dogs: [], birds: [], mesh: null, n: 0, f: 0, seed: 1, seen: new Set(), say: null, sayT: 3, loud: 0, near: 0, scan: 0, words: [] };
const GE_MAX = 112, GE_PARTS = 8, GE_DOGS = 3, GE_FLOCKS = 4, GE_BIRDS = 9;
const G_CALM = 0, G_SEE = 1, G_RUN = 2, G_JUMP = 3, G_DOWN = 4, G_AWAY = 5;   // walking · sees it · running · in the air · on the ground · off the map, waiting for a place
const GE_SHIRT = [[0.86, 0.22, 0.20], [0.20, 0.42, 0.80], [0.95, 0.78, 0.24], [0.94, 0.94, 0.90], [0.24, 0.58, 0.38], [0.92, 0.50, 0.68], [0.32, 0.30, 0.36], [0.96, 0.56, 0.22], [0.48, 0.74, 0.86], [0.56, 0.36, 0.66]];
const GE_PANTS = [[0.20, 0.26, 0.42], [0.18, 0.18, 0.20], [0.52, 0.44, 0.34], [0.36, 0.40, 0.46], [0.62, 0.58, 0.50]];
const GE_HAIR = [[0.12, 0.09, 0.08], [0.24, 0.15, 0.10], [0.42, 0.28, 0.16], [0.72, 0.56, 0.32], [0.66, 0.64, 0.62]];
const GE_SKIN = [[0.96, 0.78, 0.64], [0.86, 0.66, 0.50], [0.72, 0.51, 0.37], [0.52, 0.36, 0.26], [0.38, 0.26, 0.19]];
function geR() { GE.seed = (Math.imul(GE.seed, 1664525) + 1013904223) | 0; return (GE.seed >>> 8) / 16777216; }   // its own random numbers
const gePick = a => a[Math.floor(geR() * a.length)], geIn = (a, b) => a + geR() * (b - a);

function geInit() {
  const geo = makeBoxIdx(1, 1, 1, 1);
  GE.mesh = makeInstanced(geo, ps1Mat({ mat: 0, base: [1, 1, 1], texel: 8, tintAttr: true, glow: 0.34 }), GE_MAX * GE_PARTS + GE_DOGS * 7 + GE_FLOCKS * GE_BIRDS * 3, { tint: true });
  GE.mesh.count = 0; worldScene.add(GE.mesh);
}
function geCrowd() { return Math.round((typeof QUALITY !== 'undefined' && QUALITY < 0.75 ? 0.45 : inputMode === 'touch' ? 0.75 : 1) * GE_MAX); }

// ---- who they run from, and round whom they live ------------------------------------------------------------------------
function geMonsters() { return PL.n > 1 && PL.list.length > 1 ? PL.list.map(p => p.M) : [M]; }
function geThreats() {
  const a = geMonsters().filter(m => m.y > -14).map(m => ({ x: m.x, z: m.z, y: m.y, r: 3.4, vx: m.vx, vz: m.vz }));
  const b = BOSS.b; if (b && !BOSS.dead) a.push({ x: b.x, z: b.z, y: b.y, r: 4 * b.K.scale, vx: 0, vz: 0 });
  return a;
}
function geCentre(i) { const ms = geMonsters(); return ms.length > 1 ? (NET.on ? ms[NET.me] : ms[i % ms.length]) : ms[0]; }   // the crowd follows this phone's monster; on a split screen, half and half
function geBounds() { return (CITY.T && CITY.T.bounds) || [-70, 70, -48, 72]; }
function geWet(x, z) { return !!(CITY.T && CITY.T.wet && CITY.T.wet(x, z)); }   // a river painted on the map
function geFree(x, z) { const B = geBounds(); return x > B[0] + 1 && x < B[1] - 1 && z > B[2] + 1 && z < Math.min(B[3], 73) - 1 && !blockedAt(x, z, 0.75) && !geWet(x, z); }
function geOpen(x, z) { let n = 0; for (const [a, b] of [[3, 3], [-3, 3], [3, -3], [-3, -3]]) if (geFree(x + a, z + b)) n++; return n; }   // 4: a wide street or a square, 0: an alley
function geWalk(x, z) { return geFree(x, z) && (blockedAt(x + 5, z, 1) || blockedAt(x - 5, z, 1) || blockedAt(x, z + 5, 1) || blockedAt(x, z - 5, 1)); }   // by a building: a pavement
function geHidden(x, z) { // a building stands between the camera and that spot, or the camera looks elsewhere: nobody sees who turns up there
  const a = Math.atan2(x - cam.pos[0], z - cam.pos[2]); if (Math.abs(angDiff(cam.yaw, a)) > 0.95) return true;
  for (let s = 0.25; s < 0.96; s += 0.07) if (wallHeightAt(lerp(cam.pos[0], x, s), lerp(cam.pos[2], z, s)) > lerp(cam.pos[1], 1.5, s)) return true;
  return false;
}
function geSpot(cx, cz, r0, r1, hide) { // somewhere to stand, that far from there; hide: only out of sight
  let any = null;
  for (let k = 0; k < 26; k++) {
    const a = geR() * 6.283, d = geIn(r0, r1), x = cx + Math.sin(a) * d, z = cz + Math.cos(a) * d;
    if (!geFree(x, z) || (hide && d < 70 && !geHidden(x, z))) continue;
    const n = geOpen(x, z); if (n < 2) { any = any || [x, z]; continue; }
    if (n === 4 || geWalk(x, z)) return [x, z];
  }
  return any;
}

// ---- a new round ----------------------------------------------------------------------------------------------------------
function resetGente() {
  if (!GE.mesh) geInit();
  GE.seed = (CITY.num * 7919 + 13) | 0; GE.f = 0; GE.seen.clear(); GE.say = null; GE.sayT = 4; GE.loud = 0; GE.near = 0;
  GE.n = geCrowd(); GE.list.length = 0; GE.dogs.length = 0; GE.birds.length = 0;
  GE.words = geWords(); GE.on = true;
  const K = CITY.T && CITY.T.itemK, size = K && K.car < 0.6 ? 0.8 : 1;   // a real map's streets are drawn smaller: people too, but not so much that they can't be seen
  for (let i = 0; i < GE.n; i++) {
    const c = geCentre(i), s = geSpot(c.x, c.z, 13, 74);
    GE.list.push({ i, x: s ? s[0] : 0, z: s ? s[1] : 0, y: 0, yaw: geR() * 6.283, sp: 0, vx: 0, vy: 0, vz: 0, st: s ? G_CALM : G_AWAY, t: geIn(0.5, 4), ph: geR() * 6.283, tilt: 0, seen: false, wait: 0,
      size: geIn(1.0, 1.18) * size, arms: geR() < 0.55, film: geR() < 0.3, long: geR() < 0.45, pace: geIn(6.4, 9), stroll: geIn(1.5, 2.4),
      shirt: gePick(GE_SHIRT), pants: gePick(GE_PANTS), hair: gePick(GE_HAIR), skin: gePick(GE_SKIN), bag: geR() < 0.35 ? gePick(GE_SHIRT) : null });
  }
  for (let i = 0; i < GE_DOGS; i++) { const c = geCentre(i), s = geSpot(c.x, c.z, 14, 40); if (s) GE.dogs.push({ x: s[0], z: s[1], y: 0, yaw: geR() * 6.283, sp: 0, vy: 0, run: false, t: geIn(0, 3), ph: 0, tint: gePick([[0.62, 0.42, 0.24], [0.92, 0.88, 0.80], [0.22, 0.19, 0.18]]), bark: geIn(0.5, 2) }); }
  for (let i = 0; i < GE_FLOCKS; i++) {
    const c = geCentre(i), s = geSpot(c.x, c.z, 16, 58); if (!s) continue;
    const F = { x: s[0], z: s[1], t: 0, fly: false, b: [] };
    for (let k = 0; k < GE_BIRDS; k++) F.b.push({ x: s[0] + geIn(-3, 3), z: s[1] + geIn(-3, 3), y: 0, yaw: geR() * 6.283, ph: geR() * 6.283, vx: 0, vy: 0, vz: 0, w: geIn(0, 0.35), tint: gePick([[0.62, 0.64, 0.70], [0.48, 0.50, 0.58], [0.88, 0.88, 0.90]]) });
    GE.birds.push(F);
  }
}

// ---- what scares them all at once (game.js, army.js, campaign.js) ----------------------------------------------------------
function geNoise(x, z, r) { // something loud there: whoever is near stops being calm
  if (!GE.on) return;
  for (const p of GE.list) if (p.st === G_CALM && Math.hypot(p.x - x, p.z - z) < r) geLook(p, x, z, geIn(0.05, 0.6));
  for (const F of GE.birds) if (!F.fly && Math.hypot(F.x - x, F.z - z) < r) geFly(F, x, z);
}
function geShock(x, z, r, up) { // a stomp, a blast or a building coming down: off their feet
  if (!GE.on) return;
  for (const p of GE.list) {
    if (p.st === G_AWAY || p.st === G_JUMP) continue;
    const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz); if (d > r) continue;
    const k = 1 - d / r; geThrow(p, dx / (d || 1), dz / (d || 1), 3 + 7 * k, (up || 6) * (0.6 + 0.6 * k));
  }
  geNoise(x, z, r * 2.4);
}
function geThrow(p, ux, uz, v, up) { p.st = G_JUMP; p.vx = ux * v; p.vz = uz * v; p.vy = up; p.yaw = Math.atan2(ux, uz); p.t = 0; p.seen = true; }
function geLook(p, x, z, secs) { p.st = G_SEE; p.t = secs; p.sp = 0; p.yaw = Math.atan2(x - p.x, z - p.z); }
function geOut(b, t, n) { // people inside run out of it
  const hx = b.nx * BS / 2 + 1.4, hz = b.nz * BS / 2 + 1.4;
  const far = GE.list.filter(p => { if (p.st === G_AWAY) return true; const d = Math.hypot(p.x - t.x, p.z - t.z); return d > 50 || (d > 26 && p.st !== G_JUMP && geHidden(p.x, p.z)); }).slice(0, n);
  let k = 0;
  for (const p of far) for (let q = 0; q < 10; q++) {
    const side = Math.floor(geR() * 4), u = geIn(-1, 1), x = b.cx + (side < 2 ? (side ? hx : -hx) : u * hx), z = b.cz + (side < 2 ? u * hz : (side === 2 ? hz : -hz));
    if (!geFree(x, z) || Math.hypot(x - t.x, z - t.z) < 6 || (q < 7 && geOpen(x + (x - b.cx) / hx * 2, z + (z - b.cz) / hz * 2) < 2)) continue;   // by the side that opens onto a street, if it has one
    p.x = x; p.z = z; p.y = 0; p.tilt = 0; p.st = G_RUN; p.seen = true; p.wait = 0.12 * k++; p.yaw = Math.atan2(x - b.cx, z - b.cz); p.t = 0; geScream(p, 0.6); break;
  }
}
function geCar(x, z, ux, uz) { // street.js: a car about to be flattened: its driver gets out just in time
  if (!GE.on) return;
  const c = geCentre(0), p = GE.list.find(q => q.st === G_AWAY) || GE.list.find(q => Math.hypot(q.x - c.x, q.z - c.z) > 50); if (!p) return;
  const s = geR() < 0.5 ? 1 : -1; p.x = x + uz * 2.4 * s; p.z = z - ux * 2.4 * s; if (blockedAt(p.x, p.z, 0.6)) return;
  p.y = 0.6; p.wait = 0; geThrow(p, uz * s, -ux * s, 8, 7);
}

// ---- one step -------------------------------------------------------------------------------------------------------------
function genteStep(dt) { // game.js and players.js, after the world's own step
  if (!GE.on) return;
  const s0 = seed, v0 = vseed;   // the round's random numbers go on as if nobody were here (two phones in a room, each with its own crowd)
  try { geStep(dt); } finally { seed = s0; vseed = v0; }
}
function geStep(dt) {
  GE.f++; GE.near = 0;
  const T = geThreats();
  if (GE.f % 9 === 0 && state.t > 1) { // they leave a building when the monster comes near it, and once more when it is hit
    const c = geCentre(GE.f / 9); let out = 0;
    for (const b of CITY.buildings) {
      if (b.mon || b.done || out > 1) continue;
      const d = Math.hypot(b.cx - c.x, b.cz - c.z) - Math.max(b.nx, b.nz); if (d > 20) continue;
      const hitNow = b.alive < b.total, k = b.id * 2 + (hitNow ? 1 : 0);
      if (GE.seen.has(k)) continue;
      GE.seen.add(k); if (hitNow) GE.seen.add(k - 1);
      geOut(b, c, (hitNow ? 3 : 2) + Math.min(4, Math.floor(b.total / 40))); out++;
    }
  }
  for (const p of GE.list) gePerson(p, T, dt);
  for (const d of GE.dogs) geDog(d, T, dt);
  for (const F of GE.birds) geFlock(F, T, dt);
  GE.sayT -= dt; if (GE.say) { GE.say.t -= dt; if (GE.say.t <= 0) GE.say = null; }
}
function geNearest(x, z, T) { let best = null, bd = 1e9; for (const t of T) { const d = Math.hypot(t.x - x, t.z - z); if (d < bd) { bd = d; best = t; } } return best ? [best, bd] : [null, 1e9]; }
function gePerson(p, T, dt) {
  if (p.wait > 0) { p.wait -= dt; return; }
  const [t, d] = geNearest(p.x, p.z, T);
  if (p.st === G_AWAY) {   // a place for it, now and then
    if ((GE.f + p.i * 7) % 40 === 0) { const c = geCentre(p.i), s = geSpot(c.x, c.z, 24, 66, true); if (s) { p.x = s[0]; p.z = s[1]; p.y = 0; p.tilt = 0; p.st = G_CALM; p.seen = false; p.t = geIn(1, 4); p.yaw = geR() * 6.283; } }
    return;
  }
  if (p.st === G_JUMP) {
    p.vy -= 26 * dt; p.y += p.vy * dt; geMove(p, p.vx * dt, p.vz * dt); p.tilt = Math.min(1.45, p.tilt + dt * 5);
    if (p.y <= 0 && p.vy < 0 && geWet(p.x, p.z)) { p.st = G_AWAY; fx('splash', p.x, 0.6, p.z, 0, 0, 0, 0.5, 1.2, 1.4); sfxAt('splash', 0.25, p.x, p.z); return; }   // into the river
    if (p.y <= 0 && p.vy < 0) { p.y = 0; p.st = G_DOWN; p.t = geIn(0.3, 0.8); puffDust(p.x, 0.4, p.z, 0.5); }
    return;
  }
  if (t && t.y > -3 && d < t.r + 1.9) { // about to be stepped on: clear, to the side
    const ux = (p.x - t.x) / (d || 1), uz = (p.z - t.z) / (d || 1); p.y = 0.05; geThrow(p, ux, uz, 13, 6.5); geScream(p, 0.9); return;
  }
  if (p.st === G_DOWN) { p.t -= dt; p.tilt += ((p.t < 0.22 ? 0 : 1.5) - p.tilt) * Math.min(1, dt * 14); if (p.t <= 0) { p.st = G_RUN; p.tilt = 0; p.t = 0; } return; }
  if (p.st === G_SEE) {
    p.t -= dt; if (t) p.yaw += angDiff(p.yaw, Math.atan2(t.x - p.x, t.z - p.z)) * Math.min(1, dt * 9);
    if (p.t <= 0) { p.st = G_RUN; p.t = 0; p.seen = true; geScream(p, 0.7); }
    if (d < 40) GE.near++;
    return;
  }
  const think = (GE.f + p.i * 5) % 14 === 0;
  if (p.st === G_CALM) {
    p.t -= dt;
    if (t && t.y > -9 && think && (d < 30 || (d < 46 && geR() < 0.25))) { geLook(p, t.x, t.z, d < 15 ? geIn(0.05, 0.3) : geIn(0.3, p.film ? 2.6 : 1.5)); return; }
    if (p.t <= 0) { p.t = geIn(1.5, 5); if (geR() < 0.25) p.sp = 0; else { p.sp = p.stroll; p.yaw += geIn(-0.9, 0.9); } }
  } else { // running
    if (d < 40) GE.near++;
    if (think) {
      if (d > 74 || (d > 46 && geHidden(p.x, p.z))) { p.st = G_AWAY; return; }   // away and out of sight: someone else turns up nearer
      p.goal = geWay(p, T);
      if (d > 56) { p.t += 0.25; if (p.t > 3) { p.st = G_CALM; p.t = geIn(1, 3); p.sp = p.stroll; } } else p.t = 0;
      if (GE.sayT <= 0 && d > 9 && d < 34) geSay(p);
    }
    if (p.goal !== undefined) p.yaw += angDiff(p.yaw, p.goal) * Math.min(1, dt * 10);
    const want = p.pace * (d < 16 ? 1.15 : d > 45 ? 0.75 : 1); p.sp += (want - p.sp) * Math.min(1, dt * 6);
    if (geR() < dt * 0.035 && d > 14) { p.vx = Math.sin(p.yaw) * 5; p.vz = Math.cos(p.yaw) * 5; p.vy = 3; p.y = 0.05; p.st = G_JUMP; return; }   // some trip
  }
  p.ph += p.sp * dt * 2.1;
  if (p.sp > 0 && !geMove(p, Math.sin(p.yaw) * p.sp * dt, Math.cos(p.yaw) * p.sp * dt)) { if (p.st === G_CALM) p.yaw += 1.7; else if (!think) p.goal = p.yaw + (p.i % 2 ? 1.2 : -1.2); }
}
function geMove(p, dx, dz) { // walks into a wall and slides along it; the edge of the map stops it
  const B = geBounds(), ok = (x, z) => x > B[0] && x < B[1] && z > B[2] && z < Math.min(B[3], 76) && !blockedAt(x, z, 0.6) && !geWet(x, z);
  if (ok(p.x + dx, p.z + dz)) { p.x += dx; p.z += dz; return true; }
  if (ok(p.x + dx, p.z)) { p.x += dx; return true; }
  if (ok(p.x, p.z + dz)) { p.z += dz; return true; }
  if (blockedAt(p.x, p.z, 0.3)) { p.x += dx; p.z += dz; return true; }   // rubble or a wall fell round it: let it walk out
  return false;
}
function geWay(p, T) { // the way out: away from every threat, with street ahead, and without turning round for nothing
  let best = p.yaw, bv = -1e9, ax = 0, az = 0;
  for (const t of T) { const dx = p.x - t.x - t.vx * 0.5, dz = p.z - t.z - t.vz * 0.5, d2 = dx * dx + dz * dz + 4; ax += dx / d2; az += dz / d2; }
  const away = Math.atan2(ax, az);
  for (let k = 0; k < 9; k++) {
    const a = away + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.62, ux = Math.sin(a), uz = Math.cos(a);
    let free = 0; for (const s of [2, 4.5, 8, 12]) { if (!geFree(p.x + ux * s, p.z + uz * s)) break; free++; }
    const v = Math.cos(a - away) * 1.7 + free * 0.8 + (free > 2 ? geOpen(p.x + ux * 7, p.z + uz * 7) * 0.5 : 0) + Math.cos(a - p.yaw) * 0.5 + (geR() - 0.5) * 0.5;   // the wide streets pull
    if (v > bv) { bv = v; best = a; }
  }
  return best;
}
function geDog(d, T, dt) {
  const [t, r] = geNearest(d.x, d.z, T);
  d.t -= dt; d.bark -= dt;
  if (t && t.y > -9 && r < 34) d.run = true; else if (r > 60) d.run = false;
  if (r > 90) { const c = geCentre(0), s = geSpot(c.x, c.z, 42, 70, true); if (s) { d.x = s[0]; d.z = s[1]; d.run = false; } }
  if ((GE.f + 3) % 10 === 0 && d.run) d.goal = geWay(d, T);
  if (d.run && d.goal !== undefined) d.yaw += angDiff(d.yaw, d.goal) * Math.min(1, dt * 12);
  if (!d.run && d.t <= 0) { d.t = geIn(1, 4); d.sp = geR() < 0.5 ? 0 : 2.6; d.yaw += geIn(-1.2, 1.2); }
  if (d.run) d.sp += (13 - d.sp) * Math.min(1, dt * 5);
  if (t && t.y > -3 && r < t.r + 1.6) { d.x += (d.x - t.x) / (r || 1) * 16 * dt; d.z += (d.z - t.z) / (r || 1) * 16 * dt; }
  d.ph += d.sp * dt * 2.4;
  if (d.sp > 0 && !geMove(d, Math.sin(d.yaw) * d.sp * dt, Math.cos(d.yaw) * d.sp * dt)) d.yaw += 1.4;
  if (d.bark <= 0 && r < 44) { d.bark = d.run ? geIn(0.7, 2) : geIn(3, 8); sfxAt('bark', d.run ? 0.8 : 0.4, d.x, d.z); }
}
function geFly(F, x, z) {
  F.fly = true; F.t = 0; sfxAt('wings', 0.8, F.x, F.z);
  const a = Math.atan2(F.x - x, F.z - z);
  for (const b of F.b) { const k = a + geIn(-0.7, 0.7), v = geIn(9, 15); b.vx = Math.sin(k) * v; b.vz = Math.cos(k) * v; b.vy = geIn(7, 12); b.yaw = k; }
}
function geFlock(F, T, dt) {
  F.t += dt;
  if (!F.fly) {
    const [t, r] = geNearest(F.x, F.z, T); if (t && t.y > -6 && r < 21) geFly(F, t.x, t.z);
    if (GE.f % 24 === 0) for (const b of F.b) if (geR() < 0.3) { b.yaw += geIn(-1, 1); b.x += Math.sin(b.yaw) * 0.3; b.z += Math.cos(b.yaw) * 0.3; }
    return;
  }
  for (const b of F.b) { if (F.t < b.w) continue; b.x += b.vx * dt; b.z += b.vz * dt; b.y = Math.min(46, b.y + b.vy * dt); b.vy = Math.max(1.5, b.vy - 3 * dt); b.ph += dt * 26; }
  if (F.t > 9) { const c = geCentre(0), s = geSpot(c.x, c.z, 34, 66, true); F.t = 0; if (s) { F.fly = false; F.x = s[0]; F.z = s[1]; for (const b of F.b) { b.x = s[0] + geIn(-3, 3); b.z = s[1] + geIn(-3, 3); b.y = 0; } } }
}

// ---- what they shout: one at a time, over whoever is near and in sight -------------------------------------------------------
const GE_SAY = [['¡CORRAN!', 'RUN!'], ['¡AHÍ VIENE!', "IT'S COMING!"], ['¡AUXILIO!', 'HELP!'], ['¡MI COCHE!', 'MY CAR!'], ['¡ES ENORME!', "IT'S HUGE!"], ['¡MAMÁ!', 'MOMMY!'], ['¡NO PUEDE SER!', 'NO WAY!'], ['¡POR AQUÍ!', 'THIS WAY!'],
  ['¡VIENE ENOJADO!', "IT'S ANGRY!"], ['¡ESTÁS GRABANDO!', 'ARE YOU FILMING?'], ['¡NO TENGO SEGURO!', "I'M NOT INSURED!"], ['¡HOY NO TRABAJO!', 'NO WORK TODAY!']];
const GE_SAY_CITY = { cdmx: [['¡AGUAS!', 'WATCH OUT!'], ['¡NO MANCHES!', 'NO WAY!'], ['¡CÓRRELE!', 'RUN FOR IT!'], ['¡MIS TACOS!', 'MY TACOS!']], nyc: [['¡TAXI! ¡TAXI!', 'TAXI! TAXI!'], ['¡MI PIZZA!', 'MY PIZZA!']],
  tokyo: [['¡KAIJU!', 'KAIJU!'], ['¡EL TREN, RÁPIDO!', 'THE TRAIN, QUICK!']], paris: [['¡MON DIEU!', 'MON DIEU!'], ['¡MI BAGUETTE!', 'MY BAGUETTE!']], rio: [['¡A LA PLAYA!', 'TO THE BEACH!'], ['¡MEU DEUS!', 'MEU DEUS!']], cairo: [['¡YALLA, YALLA!', 'YALLA, YALLA!'], ['¡MI CAMELLO!', 'MY CAMEL!']],
  gdl: [['¡ÁNDALE, CÓRRELE!', 'COME ON, RUN!'], ['¡MI TORTA AHOGADA!', 'MY TORTA AHOGADA!']], london: [['¡MI TÉ!', 'MY TEA!'], ['¡CUIDADO CON EL HUECO!', 'MIND THE GAP!']], rome: [['¡MAMMA MIA!', 'MAMMA MIA!'], ['¡MI VESPA!', 'MY VESPA!']] };
function geWords() { return GE_SAY.concat(GE_SAY_CITY[CITY.theme] || [], GE_SAY_CITY[CITY.theme] || []); }
function geSay(p) {
  if (PL.n > 1 && !NET.on) return;   // a split screen has no room for it
  const w = gePick(GE.words); GE.say = { p, w, t: 1.5 }; GE.sayT = geIn(3.5, 7);
}
function genteHud(g) { // game.js and net.js, over the picture
  const S = GE.say; if (!S || S.p.st === G_AWAY || scene !== 'play') return;
  const s = project(S.p.x, S.p.y + 3.4, S.p.z), txt = t(S.w[0], S.w[1]); if (!s || s[0] < 6 || s[0] > RW - 6 || s[1] < 52 || s[1] > RH - 30) return;
  const w = textW(txt) + 8, x = clamp(s[0] - w / 2, 3, RW - w - 3), y = s[1] - 11;
  g.globalAlpha = clamp(Math.min(S.t / 0.25, (1.5 - S.t) / 0.12), 0, 1);
  panel5(g, x, y, w, 11, { fill: STYLE.ui === 'paint' ? 'rgba(255,250,240,0.94)' : 'rgba(255,255,255,0.95)', edge: 'rgba(40,26,18,0.7)' });
  text5(g, txt, x + w / 2, y + 2, '#2a1a12', { align: 'center', shadow: false });
  g.globalAlpha = 1;
}
let _geCry = 0;
function geScream(p, v) { // voces.js: one shout at a time comes out of the crowd; the crowd itself is a sound of its own (GE.near)
  if (state.t - _geCry < 1.3 && state.t >= _geCry) return;   // now and then: a shout says more when it isn't one of sixty
  if (geR() < 0.35) return;
  _geCry = state.t; sfxAt(p.long ? 'cry_hi' : 'cry_lo', v * geIn(0.6, 1), p.x, p.z);
}

// ---- drawing ----------------------------------------------------------------------------------------------------------------
const _gw = { a: null, t: null, k: 0, sy: 0, cy: 1, x: 0, y: 0, z: 0, s: 1 };
// one box: w x h x d, hanging from (px, py, pz) in the body's own frame by (oy, oz), turned `th` forward; the body leans `lean`
function geBox(px, py, pz, lean, th, oy, oz, w, h, d, c, side) {
  const G0 = _gw, s = G0.s, cl = Math.cos(lean), sl = Math.sin(lean), ct = Math.cos(lean + th), st = Math.sin(lean + th);
  const fy = py * cl - pz * sl + oy * ct - oz * st, fz = py * sl + pz * cl + oy * st + oz * ct, a = G0.a, o = G0.k * 16, sx = px + (side || 0);
  a[o] = G0.cy * w * s; a[o + 1] = 0; a[o + 2] = -G0.sy * w * s; a[o + 3] = 0;
  a[o + 4] = G0.sy * st * h * s; a[o + 5] = ct * h * s; a[o + 6] = G0.cy * st * h * s; a[o + 7] = 0;
  a[o + 8] = G0.sy * ct * d * s; a[o + 9] = -st * d * s; a[o + 10] = G0.cy * ct * d * s; a[o + 11] = 0;
  a[o + 12] = G0.x + (G0.cy * sx + G0.sy * fz) * s; a[o + 13] = G0.y + fy * s; a[o + 14] = G0.z + (-G0.sy * sx + G0.cy * fz) * s; a[o + 15] = 1;
  const t = G0.t, q = G0.k * 4; t[q] = c[0]; t[q + 1] = c[1]; t[q + 2] = c[2]; t[q + 3] = 0.5;
  G0.k++;
}
function geAt(x, y, z, yaw, s) { _gw.x = x; _gw.y = y; _gw.z = z; _gw.sy = Math.sin(yaw); _gw.cy = Math.cos(yaw); _gw.s = s; }
function syncGente() {
  if (!GE.on || !GE.mesh) return;
  _gw.a = GE.mesh.instanceMatrix.array; _gw.t = GE.mesh.geometry.attributes.aTint.array; _gw.k = 0;
  const now = uiT, night = SHARED.uNight.value;
  for (const p of GE.list) {
    if (p.st === G_AWAY || p.wait > 0) continue;
    const run = p.st === G_RUN, see = p.st === G_SEE, air = p.st === G_JUMP, down1 = p.st === G_DOWN;
    const sw = Math.sin(p.ph) * (run ? 0.95 : p.sp > 0 && !see ? 0.45 : 0) * (air || down1 ? 0 : 1), lean = air || down1 ? p.tilt : run ? 0.2 : 0;
    geAt(p.x, p.y + (run ? Math.abs(Math.sin(p.ph)) * 0.16 : 0) + (down1 ? 0.25 * Math.min(1, p.tilt) : 0), p.z, p.yaw, p.size);
    const flail = Math.sin(now * 21 + p.i) * 0.45, up = Math.PI - 0.35;   // arms: up in the air and waving, or pumping
    let a0 = -sw, a1 = sw;
    if (air) { a0 = up + flail; a1 = up - flail; } else if (run && p.arms) { a0 = -up + flail; a1 = -up - flail; } else if (see) { a0 = p.film ? -1.5 : -1.35; a1 = p.film ? -1.5 : 0; } else if (down1) { a0 = -2.4; a1 = -2.4; }
    geBox(-0.2, 0.86, 0, lean, sw, -0.43, 0, 0.34, 0.86, 0.36, p.pants); geBox(0.2, 0.86, 0, lean, -sw, -0.43, 0, 0.34, 0.86, 0.36, p.pants);
    geBox(0, 1.28, 0, lean, 0, 0, 0, 0.84, 0.86, 0.5, p.shirt);
    geBox(-0.54, 1.62, 0, lean, a0, -0.37, 0, 0.23, 0.76, 0.26, p.arms ? p.skin : p.shirt); geBox(0.54, 1.62, 0, lean, a1, -0.37, 0, 0.23, 0.76, 0.26, p.arms ? p.skin : p.shirt);
    geBox(0, 1.98, 0.02, lean, 0, 0, 0, 0.5, 0.52, 0.5, p.skin);
    geBox(0, p.long ? 2.02 : 2.2, p.long ? -0.1 : -0.02, lean, 0, 0, 0, 0.58, p.long ? 0.6 : 0.24, p.long ? 0.44 : 0.56, p.hair);
    if (p.bag) geBox(0, 1.3, -0.38, lean, 0, 0, 0, 0.6, 0.66, 0.3, p.bag);
    if (see && p.film && Math.sin(now * 7 + p.i * 2.1) > 0.985) fxNow('glow', p.x + Math.sin(p.yaw) * 0.9, 1.9, p.z + Math.cos(p.yaw) * 0.9, 1.1 + night, 1, 1, 1, 1, 1.6);   // a phone's flash
  }
  for (const d of GE.dogs) {
    const sw = Math.sin(d.ph) * (d.run ? 1 : d.sp > 0 ? 0.5 : 0), hop = d.run ? Math.abs(Math.sin(d.ph)) * 0.25 : 0; geAt(d.x, hop, d.z, d.yaw, 0.95);
    geBox(0, 0.72, 0, 0, 0, 0, 0, 0.46, 0.46, 1.15, d.tint); geBox(0, 1.02, 0.7, 0, 0, 0, 0, 0.42, 0.42, 0.52, d.tint);
    for (const [x, z, k] of [[-0.15, 0.4, 1], [0.15, 0.4, -1], [-0.15, -0.4, -1], [0.15, -0.4, 1]]) geBox(x, 0.55, z, 0, sw * k, -0.27, 0, 0.15, 0.54, 0.16, d.tint);
    geBox(0, 0.9, -0.55, 0, -2.2 + Math.sin(now * 14) * 0.25, -0.25, 0, 0.12, 0.5, 0.12, d.tint);
  }
  for (const F of GE.birds) for (const b of F.b) {
    if (b.y > 44) continue;
    const fly = F.fly && F.t >= b.w, fl = fly ? Math.sin(b.ph) * 0.34 : 0; geAt(b.x, b.y + (fly ? 0 : 0.18), b.z, b.yaw, 1);
    geBox(0, 0, 0, fly ? 0 : Math.max(0, Math.sin(now * 5 + b.ph)) * 0.5, 0, 0, 0, 0.2, 0.2, 0.46, b.tint);
    if (fly) { geBox(-0.36, fl, 0, 0, 0, 0, 0, 0.56, 0.06, 0.3, b.tint); geBox(0.36, fl, 0, 0, 0, 0, 0, 0.56, 0.06, 0.3, b.tint); }
  }
  GE.mesh.count = _gw.k; GE.mesh.instanceMatrix.needsUpdate = true; GE.mesh.geometry.attributes.aTint.needsUpdate = true;
}
