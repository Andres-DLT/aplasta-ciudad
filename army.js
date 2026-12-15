'use strict';
// The army: soldiers (swarms, weak), tanks (telegraphed shells), helicopters (telegraphed line passes,
// only fire brings them down), their shots, the marks they paint on the ground, and explosions.

const SMAX = 44;
const ARMY = {
  soldiers: [], tanks: [], helis: [], bullets: [], shells: [], rockets: [], marks: [],
  sm: [], scene: null, markMat: null,
  w: { soldierNext: 0, tankNext: 0, heliNext: 0, soldierWave: 0, final: false },
};
const _ms = new THREE.Matrix4(), _mp = new THREE.Matrix4(), _mr = new THREE.Matrix4();
const _qa = new THREE.Quaternion(), _qi = new THREE.Quaternion(), _va = new THREE.Vector3(), _vb = new THREE.Vector3(), _vs = new THREE.Vector3(), _ea = new THREE.Euler();

function initArmy(scene) {
  ARMY.scene = scene;
  SOLDIER_PARTS.forEach(p => {
    const mesh = new THREE.InstancedMesh(boxGeo(p.size[0], p.size[1], p.size[2]), MA[p.mat], SMAX);
    mesh.frustumCulled = false; mesh.count = 0; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(mesh); ARMY.sm.push(mesh);
  });
  const mm = ps1Mat({ mat: 20, base: [1.0, 0.12, 0.08], glow: 1, alpha: 0.62, offset: true });
  mm.depthTest = false; mm.depthWrite = false;
  ARMY.markMat = mm;
  const disc = new THREE.CircleGeometry(1, 18); disc.rotateX(-Math.PI / 2);
  const line = new THREE.PlaneGeometry(1, 1); line.rotateX(-Math.PI / 2);
  for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(disc, mm); m.visible = false; m.renderOrder = 20; m.frustumCulled = false; scene.add(m); ARMY.marks.push({ mesh: m, kind: 'disc', used: false }); }
  for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(line, mm); m.visible = false; m.renderOrder = 20; m.frustumCulled = false; scene.add(m); ARMY.marks.push({ mesh: m, kind: 'line', used: false }); }
}
function resetArmy() {
  for (const t of ARMY.tanks) ARMY.scene.remove(t.root);
  for (const h of ARMY.helis) ARMY.scene.remove(h.root);
  ARMY.soldiers.length = 0; ARMY.tanks.length = 0; ARMY.helis.length = 0; ARMY.bullets.length = 0; ARMY.shells.length = 0; ARMY.rockets.length = 0;
  ARMY.marks.forEach(m => { m.used = false; m.mesh.visible = false; });
  const w = ARMY.w;
  w.soldierNext = tune.soldierStart; w.tankNext = tune.tankStart; w.heliNext = tune.heliStart; w.soldierWave = 0; w.final = false;
  ARMY.sm.forEach(m => { m.count = 0; });
}
function allocMark(kind) {
  for (const m of ARMY.marks) if (!m.used && m.kind === kind) { m.used = true; m.mesh.visible = true; return m; }
  return null;
}
function freeMark(m) { if (m) { m.used = false; m.mesh.visible = false; } }
function placeDisc(m, x, z, r) { if (m) { m.mesh.position.set(x, 0.12, z); m.mesh.scale.set(r, 1, r); } }
function placeLine(m, ax, az, bx, bz, w) {
  if (!m) return;
  const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz) || 1;
  m.mesh.position.set((ax + bx) / 2, 0.12, (az + bz) / 2);
  m.mesh.rotation.set(0, Math.atan2(dx, dz) + Math.PI / 2, 0);
  m.mesh.scale.set(len, 1, w);
}

// ---- helpers ------------------------------------------------------------------------------------------------
function angDiff(a, b) { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; }
function moveSlide(e, dx, dz, r) { // walk into a wall and slide along it
  if (!blockedAt(e.x + dx, e.z + dz, r)) { e.x += dx; e.z += dz; return true; }
  if (!blockedAt(e.x + dx, e.z, r)) { e.x += dx; return true; }
  if (!blockedAt(e.x, e.z + dz, r)) { e.z += dz; return true; }
  return false;
}
function clampArena(e) { e.x = Math.max(-82, Math.min(82, e.x)); e.z = Math.max(-76, Math.min(76, e.z)); }
function edgePoint() {
  let best = null, bd = -1;
  for (let k = 0; k < 6; k++) {
    const side = Math.floor(rng() * 3);
    const p = side === 0 ? [-60 + rng() * 120, -66] : side === 1 ? [78, -44 + rng() * 100] : [-78, -44 + rng() * 100];
    const d = Math.hypot(p[0] - M.x, p[1] - M.z);
    if (d > bd) { bd = d; best = p; }
    if (d > 70) break;
  }
  return best;
}

// ---- soldiers ----------------------------------------------------------------------------------------------------
function spawnSoldiers(n) {
  const p = edgePoint();
  for (let k = 0; k < n && ARMY.soldiers.length < SMAX; k++) {
    const x = p[0] + (rng() - 0.5) * 12, z = p[1] + (rng() - 0.5) * 8;
    ARMY.soldiers.push({ x, z, y: 0, yaw: 0, hp: tune.soldierHp, st: 0, phase: rng() * 6.28, fireT: 1 + rng() * 1.4, rx: 0, rz: 0, vx: 0, vy: 0, vz: 0,
      lx: x, lz: z, stuckT: 0, side: 0, sideT: 0, blink: rng() * 6 });
  }
}
function killSoldier(s, dx, dz, power, cause) {
  if (s.st === 2) return;
  s.st = 2;
  const d = Math.hypot(dx, dz) || 1;
  s.vx = dx / d * power * (0.7 + 0.6 * rng()); s.vz = dz / d * power * (0.7 + 0.6 * rng()); s.vy = 11 + rng() * 8;
  award(tune.pointsSoldier, s.x, 2, s.z, cause, 's');
  M.rage = Math.min(100, M.rage + tune.rageSoldier);
  G.accEnemies = (G.accEnemies | 0) + 1;
  for (let k = 0; k < 4; k++) puffDust(s.x, 0.8, s.z, 0.8);
}
function updateSoldiers(dt) {
  const arr = ARMY.soldiers;
  for (let i = arr.length - 1; i >= 0; i--) {
    const s = arr[i];
    s.blink += dt * 5; s.phase += dt * 11;
    if (s.st === 2) {
      s.vy -= 34 * dt; s.x += s.vx * dt; s.z += s.vz * dt; s.y += s.vy * dt; s.rx += 9 * dt; s.rz += 5 * dt;
      if (s.y <= 0) { for (let k = 0; k < 5; k++) puffDust(s.x, 0.6, s.z, 1.1); arr.splice(i, 1); }
      continue;
    }
    const dx = M.x - s.x, dz = M.z - s.z, d = Math.hypot(dx, dz);
    const want = Math.atan2(dx, dz);
    s.yaw += angDiff(s.yaw, want) * Math.min(1, dt * 8);
    if (d < 3.6 && M.y > -4) { killSoldier(s, -dx, -dz, 9, 'trample'); continue; }
    if (s.st === 0) {
      if (d <= tune.soldierRange) s.st = 1;
      else {
        s.sideT -= dt;
        const a = want + (s.sideT > 0 ? s.side : 0);
        const sp = tune.soldierSpeed * dt;
        moveSlide(s, Math.sin(a) * sp, Math.cos(a) * sp, 0.7); clampArena(s);
        s.stuckT += dt;
        if (s.stuckT > 1.2) { // not getting anywhere: go round
          if (Math.hypot(s.x - s.lx, s.z - s.lz) < 1.5) { s.side = rng() < 0.5 ? -1.5 : 1.5; s.sideT = 1.8; }
          s.lx = s.x; s.lz = s.z; s.stuckT = 0;
        }
      }
    } else {
      if (d > tune.soldierRange * 1.3) s.st = 0;
      s.fireT -= dt;
      if (s.fireT <= 0) {
        s.fireT = tune.soldierFire * (0.8 + 0.4 * rng());
        const tx = M.x + (rng() - 0.5) * 4, ty = 5 + rng() * 6, tz = M.z + (rng() - 0.5) * 4;
        const ex = tx - s.x, ey = ty - 1.8, ez = tz - s.z, el = Math.hypot(ex, ey, ez) || 1, v = 52;
        ARMY.bullets.push({ x: s.x, y: 1.8, z: s.z, vx: ex / el * v, vy: ey / el * v, vz: ez / el * v, life: el / v + 0.4 });
        sfx('shot', 0.5);
      }
    }
  }
}

// ---- bullets, shells and rockets ----------------------------------------------------------------------------------------
function shellPos(s) { const u = Math.min(1, s.t / s.dur); return [s.sx + (s.tx - s.sx) * u, s.sy * (1 - u) + 38 * 4 * u * (1 - u), s.sz + (s.tz - s.sz) * u]; }
function rocketPos(r) { const u = Math.min(1, r.t / r.dur); return [r.sx + (r.tx - r.sx) * u, r.sy * (1 - u) * (1 - u) + 0.4, r.sz + (r.tz - r.sz) * u]; }
// the shots as one-frame sprites, rebuilt at every drawing from the lists
function collectSprites() {
  for (const b of ARMY.bullets) sprites.push([b.x, b.y, b.z, 0.5, 2, 1.0, 0.18, 0.12]);
  for (const s of ARMY.shells) { const p = shellPos(s); sprites.push([p[0], p[1], p[2], 1.1, 2, 1.0, 0.7, 0.25]); }
  for (const r of ARMY.rockets) { const p = rocketPos(r); sprites.push([p[0], p[1], p[2], 0.8, 2, 1.0, 0.6, 0.2]); }
}
function updateShots(dt) {
  const bs = ARMY.bullets;
  for (let i = bs.length - 1; i >= 0; i--) {
    const b = bs[i];
    b.life -= dt;
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    let dead = b.life <= 0 || b.y < 0;
    if (!dead && wallHeightAt(b.x, b.z) > b.y) { dead = true; puff(2, b.x, b.y, b.z, 0, 2, 0, 0.3, 0.5, 0.2, 1, 0.5, 0.2, -10, 1); }
    if (!dead && Math.hypot(b.x - M.x, b.z - M.z) < 3.2 && b.y < 16 && M.y > -6) {
      dead = true; hurtMonster(tune.soldierDamage, 'shot');
      puff(2, b.x, b.y, b.z, (rng() - 0.5) * 6, 3 + rng() * 4, (rng() - 0.5) * 6, 0.35, 0.5, 0.2, 1, 0.5, 0.2, -18, 0.5);
    }
    if (dead) bs.splice(i, 1);
  }
  const sh = ARMY.shells;
  for (let i = sh.length - 1; i >= 0; i--) {
    const s = sh[i];
    s.t += dt;
    const u = Math.min(1, s.t / s.dur);
    const p = shellPos(s);
    puff(0, p[0], p[1], p[2], 0, 0.5, 0, 0.6, 0.9, 1.6, 0.5, 0.45, 0.45, 0, 0.5);
    if (u >= 1) {
      sh.splice(i, 1); freeMark(s.mark);
      boom(s.tx, 0.6, s.tz, tune.tankSplash, 'shell', { dmg: 3, monsterDamage: tune.tankDamage, shake: 0.7 });
      if (s.owner) s.owner.shell = null;
    }
  }
  const rk = ARMY.rockets;
  for (let i = rk.length - 1; i >= 0; i--) {
    const r = rk[i];
    r.t += dt;
    const u = Math.min(1, r.t / r.dur);
    const p = rocketPos(r);
    puff(0, p[0], p[1], p[2], 0, 0.5, 0, 0.5, 0.6, 1.4, 0.55, 0.5, 0.5, 0, 0.5);
    if (u >= 1) { rk.splice(i, 1); boom(r.tx, 0.5, r.tz, 3.6, 'shell', { dmg: 3, monsterDamage: tune.heliDamage, shake: 0.4 }); }
  }
}

// ---- tanks ------------------------------------------------------------------------------------------------------------------------------
function spawnTank() {
  const p = edgePoint(), m = makeTank();
  ARMY.scene.add(m.root);
  const t = { x: p[0], z: p[1], yaw: Math.atan2(M.x - p[0], M.z - p[1]), hp: tune.tankHp, root: m.root, turret: m.turret, tur: 0, fireT: 2 + rng() * 1.5,
    shell: null, lx: p[0], lz: p[1], stuckT: 0, side: 0, sideT: 0, phase: 0, hurt: 0 };
  m.root.position.set(t.x, 0, t.z); m.root.rotation.y = t.yaw;
  ARMY.tanks.push(t);
}
function hurtTank(t, dmg, how) {
  if (t.hp <= 0) return;
  t.hp -= dmg; t.hurt = 0.25;
  if (t.hp <= 0) {
    boom(t.x, 1.8, t.z, 4.2, 'boom', { dmg: 1, monsterDamage: 0, shake: 0.5, soft: true });
    for (let k = 0; k < 7; k++) spawnPiece(t.x, 2 + rng() * 2, t.z, (rng() - 0.5) * 16, 8 + rng() * 9, (rng() - 0.5) * 16, 0.9 + rng() * 0.8, 0.22, 0.26, 0.17, 0);
    award(tune.pointsTank, t.x, 4, t.z, how, 't');
    M.rage = Math.min(100, M.rage + tune.rageTank);
    ARMY.scene.remove(t.root);
    if (t.shell) { freeMark(t.shell.mark); const k = ARMY.shells.indexOf(t.shell); if (k >= 0) ARMY.shells.splice(k, 1); t.shell = null; }
    ARMY.tanks.splice(ARMY.tanks.indexOf(t), 1);
  }
}
function updateTanks(dt) {
  for (const t of ARMY.tanks.slice()) {
    const dx = M.x - t.x, dz = M.z - t.z, d = Math.hypot(dx, dz), want = Math.atan2(dx, dz);
    t.hurt = Math.max(0, t.hurt - dt);
    const diff = angDiff(t.yaw, want + (t.sideT > 0 ? t.side : 0));
    t.yaw += Math.max(-1.1 * dt, Math.min(1.1 * dt, diff));
    if (d > tune.tankRange) {
      if (Math.abs(diff) < 1.0) {
        const sp = tune.tankSpeed * dt;
        moveSlide(t, Math.sin(t.yaw) * sp, Math.cos(t.yaw) * sp, 2.6); clampArena(t); t.phase += sp;
      }
      t.sideT -= dt; t.stuckT += dt;
      if (t.stuckT > 1.6) {
        if (Math.hypot(t.x - t.lx, t.z - t.lz) < 2) { t.side = rng() < 0.5 ? -1.2 : 1.2; t.sideT = 2.2; }
        t.lx = t.x; t.lz = t.z; t.stuckT = 0;
      }
    }
    // the turret turns to the monster
    const rel = angDiff(t.yaw + t.tur, want);
    t.tur += Math.max(-2 * dt, Math.min(2 * dt, rel));
    t.root.position.set(t.x, 0, t.z); t.root.rotation.y = t.yaw; t.turret.rotation.y = t.tur;
    if (d < tune.tankRange * 1.2 && !t.shell) {
      t.fireT -= dt;
      if (t.fireT <= 0) {
        const lead = tune.tankWarn * 0.9;
        const tx = M.x + M.vx * lead + (rng() - 0.5) * 3, tz = M.z + M.vz * lead + (rng() - 0.5) * 3;
        const mark = allocMark('disc'); placeDisc(mark, tx, tz, tune.tankSplash);
        const ang = t.yaw + t.tur;
        const s = { sx: t.x + Math.sin(ang) * 4.6, sy: 3, sz: t.z + Math.cos(ang) * 4.6, tx, tz, t: 0, dur: tune.tankWarn, mark, owner: t };
        ARMY.shells.push(s); t.shell = s;
        t.fireT = tune.tankFire * (0.85 + 0.3 * rng());
        puff(3, s.sx, 3, s.sz, Math.sin(ang) * 6, 1, Math.cos(ang) * 6, 0.25, 1.4, 2.2, 1, 0.7, 0.3, 0, 2);
        sfx('shell', 0.8); sfx('beep', 0.5);
      }
    }
  }
}

// ---- helicopters ---------------------------------------------------------------------------------------------------------------------------
function spawnHeli() {
  const m = makeHeli(); ARMY.scene.add(m.root);
  const a = rng() * 6.28, R = 130;
  const h = { x: M.x + Math.sin(a) * R, y: 19, z: M.z + Math.cos(a) * R, yaw: 0, hp: tune.heliHp, st: 'rest', t: 0.9, root: m.root, tilt: m.tilt, rotor: m.rotor, tailRotor: m.tailRotor,
    dx: 0, dz: 1, sx: 0, sz: 0, ex: 0, ez: 0, rocketT: 0, mark: null, hurt: 0 };
  m.root.position.set(h.x, h.y, h.z);
  ARMY.helis.push(h);
}
function planPass(h) {
  const cx = M.x + M.vx * 0.5, cz = M.z + M.vz * 0.5, a = rng() * Math.PI;
  const dx = Math.sin(a), dz = Math.cos(a), L = 120;
  h.dx = dx; h.dz = dz; h.sx = cx - dx * L; h.sz = cz - dz * L; h.ex = cx + dx * L; h.ez = cz + dz * L;
  if (rng() < 0.5) { h.dx = -dx; h.dz = -dz; let t = h.sx; h.sx = h.ex; h.ex = t; t = h.sz; h.sz = h.ez; h.ez = t; }
  h.mark = allocMark('line'); placeLine(h.mark, h.sx, h.sz, h.ex, h.ez, 7);
  h.st = 'warn'; h.t = tune.heliWarn;
  sfx('beep', 0.6);
}
function hurtHeli(h, dmg) {
  if (h.hp <= 0) return;
  h.hp -= dmg; h.hurt = 0.2;
  if (h.hp <= 0) {
    boom(h.x, h.y, h.z, 5, 'boom', { dmg: 0, monsterDamage: 0, shake: 0.6, air: true });
    for (let k = 0; k < 9; k++) spawnPiece(h.x, h.y, h.z, (rng() - 0.5) * 18, 2 + rng() * 8, (rng() - 0.5) * 18, 0.7 + rng() * 0.9, 0.22, 0.26, 0.17, 0);
    award(tune.pointsHeli, h.x, h.y, h.z, 'fire', 'h');
    M.rage = Math.min(100, M.rage + tune.rageHeli);
    freeMark(h.mark);
    ARMY.scene.remove(h.root);
    ARMY.helis.splice(ARMY.helis.indexOf(h), 1);
  }
}
function updateHelis(dt) {
  for (const h of ARMY.helis.slice()) {
    h.hurt = Math.max(0, h.hurt - dt);
    h.rotor.rotation.y += 26 * dt; h.tailRotor.rotation.x += 32 * dt;
    if (h.st === 'rest') {
      h.t -= dt;
      h.yaw += angDiff(h.yaw, Math.atan2(M.x - h.x, M.z - h.z)) * Math.min(1, dt * 2);
      h.y = 19 + Math.sin(state.t * 2 + h.x) * 0.6;
      if (h.t <= 0) planPass(h);
    } else if (h.st === 'warn') {
      h.t -= dt;
      const tx = h.sx - h.x, tz = h.sz - h.z, d = Math.hypot(tx, tz);
      if (d > 2) { const sp = Math.min(d, 70 * dt); h.x += tx / d * sp; h.z += tz / d * sp; }
      h.yaw += angDiff(h.yaw, Math.atan2(h.dx, h.dz)) * Math.min(1, dt * 5);
      if (h.t <= 0) { h.st = 'pass'; h.x = h.sx; h.z = h.sz; h.rocketT = 0; }
    } else {
      h.x += h.dx * tune.heliSpeed * dt; h.z += h.dz * tune.heliSpeed * dt; h.y = 18.5;
      h.yaw = Math.atan2(h.dx, h.dz);
      h.rocketT -= dt;
      if (h.rocketT <= 0) {
        h.rocketT = 0.15;
        ARMY.rockets.push({ sx: h.x, sy: 17.5, sz: h.z, tx: h.x + h.dx * 7, tz: h.z + h.dz * 7, t: 0, dur: 0.42 });
        sfx('shot', 0.3);
      }
      if ((h.x - h.ex) * h.dx + (h.z - h.ez) * h.dz > 0) { freeMark(h.mark); h.mark = null; h.st = 'rest'; h.t = 1.6 + rng() * 1.2; }
    }
    h.root.position.set(h.x, h.y, h.z); h.root.rotation.y = h.yaw; h.tilt.rotation.x = h.st === 'pass' ? 0.22 : 0.05;
  }
}

// ---- explosions ----------------------------------------------------------------------------------------------------------------------------------
// o: dmg (to blocks, default 3), monsterDamage, shake, soft (no fire), air (in the sky: no blocks)
function boom(x, y, z, r, cause, o) {
  o = o || {};
  const k = r / 6;
  for (let i = 0; i < 12; i++) { const a = rng() * 6.28, sp = (3 + rng() * 9) * k; puff(3, x, y + 1, z, Math.cos(a) * sp, 2 + rng() * 7 * k, Math.sin(a) * sp, 0.5 + rng() * 0.45, 2.4 * k + 0.6, 5 * k + 0.8, 1, 0.55 + rng() * 0.2, 0.15, 2, 0.8); }
  for (let i = 0; i < 7; i++) puff(0, x + (rng() - 0.5) * r * 0.6, y + 1, z + (rng() - 0.5) * r * 0.6, (rng() - 0.5) * 4, 3 + rng() * 5, (rng() - 0.5) * 4, 1.8 + rng() * 1.2, 2.4 * k + 0.8, 6.5 * k + 1, 0.22, 0.2, 0.22, 1, 0.3);
  for (let i = 0; i < 9; i++) puff(2, x, y, z, (rng() - 0.5) * 22, 6 + rng() * 12, (rng() - 0.5) * 22, 0.8, 0.5, 0.3, 1, 0.75, 0.25, -24, 0.1);
  G.shake = Math.max(G.shake, (o.shake !== undefined ? o.shake : 0.5));
  sfx('boom', Math.min(1, 0.4 + r / 12));
  if (!o.air) {
    hitBlocks(x, y, z, r, o.dmg !== undefined ? o.dmg : 3, { cause, radial: true, speed: 9 + r, settle: true });
    if (!o.soft) {
      const r2 = r * r * 3.2;
      for (const bl of CITY.blocks) if (bl.alive && bl.mat === 1 && bl.burn <= 0) {
        const dx = bl.x - x, dz = bl.z - z; if (dx * dx + dz * dz < r2 && rng() < 0.55) ignite(bl);
      }
    }
  }
  for (const s of ARMY.soldiers) if (s.st !== 2) { const dx = s.x - x, dz = s.z - z; if (dx * dx + dz * dz < r * r * 1.5) killSoldier(s, dx, dz, 14, cause); }
  for (const t of ARMY.tanks.slice()) { const dx = t.x - x, dz = t.z - z; if (!o.soft && dx * dx + dz * dz < r * r) hurtTank(t, 5, cause); }
  for (const f of CITY.fuel) if (f.alive && f.boomT < 0) { const dx = f.x - x, dz = f.z - z; if (dx * dx + dz * dz < r * r * 1.1) startFuelBoom(f, 0.2 + rng() * 0.3); }
  if (o.monsterDamage) { const d = Math.hypot(M.x - x, M.z - z); if (d < r + 2.6 && M.y > -6) hurtMonster(o.monsterDamage, cause); }
}

// ---- fuel tanks --------------------------------------------------------------------------------------------------------------------------------------------
function startFuelBoom(f, delay) { if (f.alive && f.boomT < 0) f.boomT = delay; }
function hurtFuel(f, dmg) { if (!f.alive) return; f.hp -= dmg; if (f.hp <= 0) startFuelBoom(f, 0.05); }
function updateFuel(dt) {
  for (const f of CITY.fuel) {
    if (!f.alive) continue;
    if (f.boomT >= 0) {
      f.boomT -= dt;
      if (rng() < 0.4) puff(1, f.x + (rng() - 0.5) * 2, FUEL_H, f.z + (rng() - 0.5) * 2, 0, 5, 0, 0.5, 1.6, 0.6, 1, 0.5, 0.1, 2, 0.5);
      if (f.boomT <= 0) {
        f.alive = 0; f.mesh.visible = false; fuelCells(f, -1);
        award(tune.pointsFuel, f.x, 4, f.z, 'boom', 'f');
        boom(f.x, 2.5, f.z, tune.tankBlast, 'boom', { dmg: 3, monsterDamage: 0, shake: 0.9 });
        G.freeze = Math.max(G.freeze, 3);
      }
    }
  }
}

// ---- the monster's hands and breath on the army ---------------------------------------------------------------------------------------------------------
function meleeArmy(cx, cz, r, dirx, dirz, kind) { // kind: punch or stomp
  const stomp = kind === 'stomp';
  let n = 0;
  for (const s of ARMY.soldiers) if (s.st !== 2) {
    const dx = s.x - cx, dz = s.z - cz;
    if (dx * dx + dz * dz < r * r) { killSoldier(s, stomp ? dx : dirx + dx * 0.2, stomp ? dz : dirz + dz * 0.2, stomp ? 13 : 16, kind); n++; }
  }
  for (const t of ARMY.tanks.slice()) {
    const dx = t.x - cx, dz = t.z - cz;
    if (dx * dx + dz * dz < (r + 2.4) * (r + 2.4)) {
      const d = Math.hypot(dx, dz) || 1;
      t.x += dx / d * 2.5; t.z += dz / d * 2.5;
      hurtTank(t, stomp ? tune.stompDamage * 2 : tune.punchDamage * 1.5, kind); n++;
    }
  }
  for (const f of CITY.fuel) if (f.alive) {
    const dx = f.x - cx, dz = f.z - cz;
    if (dx * dx + dz * dz < (r + FUEL_R) * (r + FUEL_R)) { hurtFuel(f, stomp ? 1 : 2); n++; }
  }
  return n;
}
function flameArmy(mx, my, mz, dx, dy, dz, range, half, dt) {
  const cosA = Math.cos(half);
  const test = (x, y, z, rad) => {
    const vx = x - mx, vy = y - my, vz = z - mz, d = Math.hypot(vx, vy, vz);
    if (d > range + rad) return false;
    if (d < 0.01) return true;
    const slack = Math.min(0.5, Math.atan2(rad, d));
    return (vx * dx + vy * dy + vz * dz) / d >= Math.cos(Math.min(1.5, half + slack));
  };
  for (const s of ARMY.soldiers) if (s.st !== 2 && test(s.x, 1.2, s.z, 0.6)) killSoldier(s, s.x - M.x, s.z - M.z, 7, 'fire');
  for (const t of ARMY.tanks.slice()) if (test(t.x, 1.8, t.z, 3)) hurtTank(t, tune.breathTankDamage * dt, 'fire');
  for (const h of ARMY.helis.slice()) if (test(h.x, h.y, h.z, 4.5)) hurtHeli(h, tune.breathHeliDamage * dt);
  for (const f of CITY.fuel) if (f.alive && test(f.x, 2.3, f.z, 2)) { f.heat += dt; if (f.heat > 0.55) startFuelBoom(f, 0.05); }
}

// ---- the waves -------------------------------------------------------------------------------------------------------------------------------------------------
function updateWaves() {
  const w = ARMY.w, t = state.t;
  const fin = w.final ? 0.65 : 1;
  if (t >= w.soldierNext) {
    const n = Math.min(SMAX - ARMY.soldiers.length, tune.soldierMax - ARMY.soldiers.length, tune.soldierGroup + 2 * Math.floor(w.soldierWave / 2));
    if (n > 0) { spawnSoldiers(n); if (w.soldierWave === 0) showBanner('¡EL EJÉRCITO!', 2.4, '#ffd34a'); }
    w.soldierWave++;
    w.soldierNext = t + Math.max(9, tune.soldierEvery - 1.5 * w.soldierWave) * fin;
  }
  if (t >= w.tankNext) {
    if (ARMY.tanks.length < tune.tankMax + (w.final ? 2 : 0)) { spawnTank(); if (!w.tankSeen) { w.tankSeen = true; showBanner('¡TANQUES!', 2.4, '#ff8a3a'); } }
    w.tankNext = t + tune.tankEvery * fin;
  }
  if (t >= w.heliNext) {
    if (ARMY.helis.length < tune.heliMax + (w.final ? 1 : 0)) { spawnHeli(); if (!w.heliSeen) { w.heliSeen = true; showBanner('¡HELICÓPTEROS! ¡SÓLO EL FUEGO LOS BAJA!', 3.2, '#ff5a4a'); } }
    w.heliNext = t + tune.heliEvery * fin;
  }
  if (!w.final && t >= tune.finalWave) {
    w.final = true; showBanner('¡OLA FINAL!', 3, '#ff3a3a');
    spawnSoldiers(Math.min(10, SMAX - ARMY.soldiers.length));
    spawnTank(); spawnTank(); spawnHeli(); spawnHeli();
    w.tankNext = t + 6; w.heliNext = t + 12; w.soldierNext = t + 8;
  }
}

function updateArmy(dt) {
  updateWaves();
  updateSoldiers(dt); updateTanks(dt); updateHelis(dt); updateShots(dt); updateFuel(dt);
  for (const m of ARMY.marks) if (m.used && m.kind === 'disc') m.mesh.scale.y = 1;
}

// ---- drawing: soldiers are instanced parts ---------------------------------------------------------------------------------------------------------------------
function syncArmy() {
  const n = ARMY.soldiers.length;
  for (let p = 0; p < SOLDIER_PARTS.length; p++) ARMY.sm[p].count = n;
  for (let i = 0; i < n; i++) {
    const s = ARMY.soldiers[i];
    const bob = s.st === 0 ? Math.abs(Math.sin(s.phase)) * 0.18 : 0;
    _ea.set(s.st === 2 ? s.rx : (s.st === 0 ? 0.12 : 0), s.yaw, s.st === 2 ? s.rz : 0, 'YXZ');
    _qa.setFromEuler(_ea);
    _va.set(s.x, s.y + bob, s.z); _vs.set(1, 1, 1);
    _ms.compose(_va, _qa, _vs);
    for (let p = 0; p < SOLDIER_PARTS.length; p++) {
      const part = SOLDIER_PARTS[p];
      const blinkOn = part.name !== 'light' || Math.sin(s.blink) > -0.2;
      _vb.set(part.pos[0], part.pos[1], part.pos[2]);
      _vs.set(blinkOn ? 1 : 0.001, blinkOn ? 1 : 0.001, blinkOn ? 1 : 0.001);
      _mp.compose(_vb, _qi, _vs);
      _mr.multiplyMatrices(_ms, _mp);
      ARMY.sm[p].setMatrixAt(i, _mr);
    }
  }
  for (let p = 0; p < SOLDIER_PARTS.length; p++) ARMY.sm[p].instanceMatrix.needsUpdate = true;
  const pulse = 0.7 + 0.3 * Math.sin(state.t * 14);
  ARMY.markMat.uniforms.uAlpha.value = 0.45 + 0.2 * pulse;
}
