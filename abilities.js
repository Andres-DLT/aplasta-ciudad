'use strict';
// What the three newer monsters do that no other one does:
// the lightning bird's chain lightning and wing sweep, the beetle's ram and horn toss, the gorilla's frost and
// double-fist slam. The game calls these from the punch and the special (game.js) with the monster doing it.

// ---- blows -----------------------------------------------------------------------------------------------------------------
// wing: a wide sweep, low and long, that knocks everything sideways · horn: a toss that flings blocks high ·
// slam: both fists into the street, a ring of force that breaks the lower floors
function specialPunch(m, P, reach, rad, dmg, fwx, fwz, cy) {
  const cx = m.x + fwx * reach, cz = m.z + fwz * reach;
  if (P.kind === 'wing') {
    const sx = Math.cos(m.yaw) * (m.arm ? 1 : -1), sz = -Math.sin(m.yaw) * (m.arm ? 1 : -1);
    hitBlocks(cx, 5, cz, rad, dmg, { cause: 'punch', dx: sx, dz: sz, speed: 14 });
    hitBlocks(cx, 1.5, cz, rad * 0.8, dmg, { cause: 'punch', dx: sx, dz: sz, speed: 12 });
    for (let k = 0; k < 10; k++) { const a = (k / 10 - 0.5) * 2.2; fx('glint', cx + Math.cos(m.yaw + a) * rad, 4 + vspread(2), cz - Math.sin(m.yaw + a) * rad, sx * 10, vrand(1, 4), sz * 10, 0.5, 0.5, 0.3, 0.6, 0.8, 1.0); }
    fx('smear', cx, 5, cz, 0, 0, 0, 0.16, rad * 1.3, rad * 1.7, 0.7, 0.85, 1.0, 1.1);
    return [cx, cz, rad * 1.1];
  }
  if (P.kind === 'horn') {
    hitBlocks(cx, Math.min(4, cy), cz, rad, dmg + 1, { cause: 'punch', dx: fwx * 0.4, dz: fwz * 0.4, speed: 24 });
    for (let k = 0; k < 6; k++) fx('chip', cx, 4, cz, vspread(5), vrand(14, 22), vspread(5), 1.1, 0.4, 0.35);
    fx('smear', cx, 6, cz, 0, 0, 0, 0.14, 3, 5, 0.8, 1.0, 0.7, 1.1);
    return [cx, cz, rad];
  }
  // slam
  hitBlocks(cx, 0, cz, rad * 1.15, dmg, { cause: 'punch', disc: true, maxY: 9, radial: true, speed: 13 });
  fx('ring', cx, 0.12, cz, 0, 0, 0, 0.45, 1.5, rad * 2.4);
  fx('cracks', cx, 0.08, cz, 0, 0, 0, 16, rad * 0.8, rad * 0.9);
  for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283; fx('dust', cx + Math.cos(a) * 2, 0.8, cz + Math.sin(a) * 2, Math.cos(a) * 16, vrand(1, 3), Math.sin(a) * 16, 0.6, 1.2, 3); }
  G.shake = Math.max(G.shake, 0.6);
  return [cx, cz, rad * 1.15];
}

// ---- the ram: held, it runs straight through the buildings ahead ------------------------------------------------------------
function chargeStep(m, dt) {
  m.charging = true;
  const fwx = Math.sin(m.yaw), fwz = Math.cos(m.yaw);
  m.chargeT = (m.chargeT || 0) - dt;
  if (vrng() < 0.7) fx('dust', m.x - fwx * 3 + vspread(2), 0.6, m.z - fwz * 3 + vspread(2), -fwx * 4 + vspread(2), vrand(1, 3), -fwz * 4 + vspread(2), 0.8, 1.4, 3.4);
  if (m.chargeT > 0) return;
  m.chargeT = 0.07;
  const cx = m.x + fwx * 4.5, cz = m.z + fwz * 4.5, before = G.destroyed;
  hitBlocks(cx, 4, cz, 4.4 * bodyS(), 3, { cause: 'charge', dx: fwx, dz: fwz, speed: 18 });
  meleeArmy(cx, cz, 4.6, fwx, fwz, 'punch');
  breakLamps(cx, cz, 4.5);
  if ((m.ramHit || 0) <= state.t && bossMelee(cx, cz, 4, 14, 'punch')) m.ramHit = state.t + 0.5;
  if (typeof vsRam === 'function') vsRam(m, cx, cz);
  if (G.destroyed > before) { G.shake = Math.max(G.shake, 0.45); rumble(0.5, 40); if (state.t - (m.ramSnd || 0) > 0.15) { sfx('punchHit', 0.6); m.ramSnd = state.t; } }
}

// ---- chain lightning: it strikes the nearest thing in front, then leaps to the next building, and the next ---------------
function shockStep(m, mx, my, mz, dx, dy, dz, range, half, dt) {
  m.shockT = (m.shockT || 0) - dt;
  if (m.shockT > 0) return;
  m.shockT = 0.11;
  const cosA = Math.cos(half), R2 = range * range, golf = MK().own === 'rebote';
  if (golf) m.shockT = 0.34;   // mods.js: a ball, not a bolt: slower, but every bounce lands heavy
  let best = null, bd = 1e9;
  for (const bl of CITY.blocks) {
    if (!bl.alive) continue;
    const vx = bl.x - mx, vy = bl.y - my, vz = bl.z - mz, d2 = vx * vx + vy * vy + vz * vz;
    if (d2 > R2) continue;
    const d = Math.sqrt(d2);
    if ((vx * dx + vy * dy + vz * dz) / d < cosA - 0.1) continue;
    if (d < bd) { bd = d; best = bl; }
  }
  let from = [mx, my, mz];
  if (!best) { arc(from, [mx + dx * range, my + dy * range, mz + dz * range]); return; }
  G.curCause = 'shock';
  const seen = new Set();
  let cur = best;
  for (let hop = 0; hop < 5 && cur; hop++) {
    seen.add(cur.b);
    arc(from, [cur.x, cur.y, cur.z]);
    if (golf) { hitBlocks(cur.x, cur.y, cur.z, 3.1, 2, { cause: 'shock', dx, dz, speed: 14, settle: false }); fx('flash', cur.x, cur.y, cur.z, 0, 0, 0, 0.1, 1.4, 2.6); }
    else zap(cur);
    // the next: a block of another building, close enough to leap to
    from = [cur.x, cur.y, cur.z];
    let nx = null, nd = 1e9;
    for (const bl of CITY.blocks) {
      if (!bl.alive || seen.has(bl.b)) continue;
      const d = Math.hypot(bl.x - cur.x, bl.y - cur.y, bl.z - cur.z);
      if (d < 16 && d < nd) { nd = d; nx = bl; }
    }
    cur = nx;
  }
  settleColumns();
  sfx(golf ? 'punchHit' : 'zap', golf ? 0.5 : 0.8);
}
function zap(bl) { // a strike on one block: glass bursts, the rest cracks, the building loses its power
  if (bl.b.power === 2) cutPower(bl.b);
  bl.hp -= (bl.mat === 3 ? 9 : 1.5) * brittle();
  if (bl.hp <= 0) killBlock(bl, 'shock', vspread(1), vspread(1), 8, 0);
  else darken(bl, 0.85);
  fxSparks(bl.x, bl.y, bl.z, 4, 10);
  fxLight(bl.x, bl.y, bl.z, 12, 0.7, 0.85, 1.4, 0.12);
}
function arc(a, b) { // a jagged line of light between two points (mods.js: a golf ball's white trail)
  const c = MK().arcRgb || [0.75, 0.85, 1.0], n = Math.max(3, Math.floor(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 1.6));
  for (let i = 0; i <= n; i++) {
    const u = i / n, j = i === 0 || i === n ? 0 : 1;
    fxNow('glow', lerp(a[0], b[0], u) + vspread(0.9) * j, lerp(a[1], b[1], u) + vspread(0.9) * j, lerp(a[2], b[2], u) + vspread(0.9) * j, 0.7, c[0], c[1], c[2], 1, 1.5);
    if (vrng() < 0.3) fx('flash', lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u), 0, 0, 0, 0.08, 1.0, 0.2, 0.8, 0.9, 1.0);
  }
}

// ---- the six parody characters' own twists (mods.js `own`) -----------------------------------------------------------------------
// sol: the longer it is held, the hotter it burns (heatOf) · home: the run ends in a swing (homeSwing) · tramite: whoever the
// paper hits is stuck for a while (jamTroops) · rebote: a ball that bounces from building to building, heavy at every bounce
// (shockStep) · llave: the street shakes and what was frozen falls (quakeFrozen) · propulsor: it runs while it burns (game.js control)
function heatOf(m) { return MK().own === 'sol' ? 1 + Math.min(2.2, m.holdT * 1.1) : 1; }
function homeSwing(m) {
  const fwx = Math.sin(m.yaw), fwz = Math.cos(m.yaw), cx = m.x + fwx * 6, cz = m.z + fwz * 6;
  hitBlocks(cx, 6, cz, 6, 4, { cause: 'charge', dx: fwx, dz: fwz, speed: 26 });
  meleeArmy(cx, cz, 7, fwx, fwz, 'punch'); bossMelee(cx, cz, 6, 18, 'punch'); breakLamps(cx, cz, 7);
  if (typeof vsHome === 'function') vsHome(m, cx, cz, fwx, fwz);
  fx('smear', cx, 7, cz, 0, 0, 0, 0.18, 7, 10, 1.0, 0.95, 0.8, 1.2); fx('ring', cx, 0.12, cz, 0, 0, 0, 0.4, 2, 9);
  m.squashT = 0.3; G.shake = Math.max(G.shake, 0.8); sfx('punchHit', 1); rumble(0.8, 120);
}
function jamTroops(test) { for (const t of ARMY.tanks) if (test(t.x, 1.8, t.z, 3)) t.frozenT = 3; }
function quakeFrozen(m, dt) {
  m.quakeT -= dt; if (m.quakeT > 0) return;
  m.quakeT = 0.9;
  const cx = m.x + Math.sin(m.yaw) * 7, cz = m.z + Math.cos(m.yaw) * 7;
  let n = 0;
  G.curCause = 'ice';
  for (const bl of CITY.blocks) if (bl.alive && bl.frozen && Math.hypot(bl.x - cx, bl.z - cz) < 9) { killBlock(bl, 'ice', bl.x - cx, bl.z - cz, 8, 0); n++; }
  if (n) { settleColumns(); G.shake = Math.max(G.shake, 0.6); G.accGlass++; sfx('stomp', 0.7); rumble(0.5, 80); }
  fx('ring', cx, 0.12, cz, 0, 0, 0, 0.45, 1.5, 10);
}

// ---- frost: what it reaches freezes over; a frozen block breaks at any blow, frozen troops stand still, and kept in the cold it cracks -------------------------
function fxIceJet(mx, my, mz, dx, dy, dz, range) {
  for (let k = 0; k < 3; k++) {
    const sp = range * 1.3 * vrand(0.8, 1.15), s = sp * 0.18;
    fx('steam', mx + vspread(0.3), my + vspread(0.3), mz + vspread(0.3), dx * sp + vspread(s), dy * sp + vspread(s), dz * sp + vspread(s), vrand(0.5, 0.7), 0.4, vrand(2.2, 3.2), 0.75, 0.9, 1.0);
  }
  if (vrng() < 0.7) fx('glint', mx, my, mz, dx * range * 1.2 + vspread(4), dy * range + 2, dz * range * 1.2 + vspread(4), 0.8, 0.5, 0.3, 0.7, 0.95, 1.0);
  fx('glow', mx, my, mz, dx * 4, dy * 4, dz * 4, 0.06, 1.6, 2.2, 0.6, 0.9, 1.0, 0.9);
}
function freezeBlock(bl) {
  if (bl.frozen || !bl.alive) return;
  bl.frozen = true; bl.burn = 0;
  bl.tr = 0.75; bl.tg = 0.92; bl.tb = 1.15; touchBlock(bl);
  if (vrng() < 0.3) fx('glint', bl.x, bl.y + 1, bl.z, vspread(2), vrand(1, 3), vspread(2), 0.5, 0.4, 0.2, 0.8, 0.95, 1.0);
}
function iceStep(m, mx, my, mz, dx, dy, dz, range, half, dt) {
  const cosA = Math.cos(half), R2 = range * range;
  let broke = false;
  for (const bl of CITY.blocks) {
    if (!bl.alive) continue;
    const vx = bl.x - mx, vy = bl.y - my, vz = bl.z - mz, d2 = vx * vx + vy * vy + vz * vz;
    if (d2 > R2 || d2 < 0.01) continue;
    if ((vx * dx + vy * dy + vz * dz) / Math.sqrt(d2) < cosA - 0.08) continue;
    bl.heat += dt * brittle();
    if (!bl.frozen) { if (bl.heat > 0.25) freezeBlock(bl); }
    else if (bl.heat > (bl.mat === 3 ? 0.45 : bl.mat === 1 ? 0.7 : 0.9)) { // kept in the cold it cracks by itself: glass, wood, then brick
      if (vrng() < 0.5) fx('glint', bl.x, bl.y, bl.z, vspread(6), vrand(2, 6), vspread(6), 0.7, 0.5, 0.3, 0.7, 0.9, 1.0);
      G.accGlass++; G.curCause = 'ice'; killBlock(bl, 'ice', dx, dz, 6, 0); broke = true;
    }
  }
  if (broke) settleColumns();
  if (MK().own === 'llave') quakeFrozen(m, dt);
  const test = (x, y, z, rad) => {
    const vx = x - mx, vy = y - my, vz = z - mz, d = Math.hypot(vx, vy, vz);
    if (d > range + rad) return false;
    return d < 0.01 || (vx * dx + vy * dy + vz * dz) / d >= Math.cos(Math.min(1.5, half + Math.min(0.5, Math.atan2(rad, d))));
  };
  for (const s of ARMY.soldiers) if (s.st !== 2 && test(s.x, 1.2, s.z, 0.6)) s.frozenT = 6;
  for (const t of ARMY.tanks.slice()) if (test(t.x, 1.8, t.z, 3)) { t.frozenT = 3.5; hurtTank(t, tune.breathTankDamage * 0.5 * dt, 'ice'); }
  for (const h of ARMY.helis.slice()) if (test(h.x, h.y, h.z, 4.5)) hurtHeli(h, tune.breathHeliDamage * dt);
  bossInCone(test, dt);
  streetCone(test, dt);
  if (typeof vsCone === 'function') vsCone(m, test, dt, 'ice');
}

function spLight(K) { // the colour the special lights the street with
  if (K.glowRgb) return K.glowRgb;
  return K.special === 'fire' || K.special === 'lava' ? [1.6, 0.78, 0.25] : K.beam.map(v => v * 1.4);
}
