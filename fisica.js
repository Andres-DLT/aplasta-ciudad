'use strict';
// Light physics for the pieces (city.js's debris): after they move each step, the ones in the air knock into each
// other, land and stack on the ones already lying in the street, bounce off the walls of the buildings still standing
// (instead of passing into them), and a heavy piece that lands on a parked car crushes its roof.
// Looks only: nothing here touches the round (points, the city's blocks, the army), and it takes no random numbers of
// its own. How many pieces it looks after depends on the level (calidad.js), except where both phones must draw the same
// (online and tests by hand: calShared), where it is always the same fixed amount.

const PHY = { TB: 4096, CS: 2.5, head: null, next: null, wallX: null, wallZ: null, crushed: 0 };
function phyInit() {
  PHY.head = new Int32Array(PHY.TB);
  PHY.next = new Int32Array(DN);
}
function phyKey(gx, gz) { return (Math.imul(gx, 73856093) ^ Math.imul(gz, 19349663)) & (PHY.TB - 1); }
// the most pieces in the air it looks after this step
function phyBudget() {
  if (calShared()) return 600;
  return Math.round(1000 * cal().phys);
}
function solidAt(x, z, y) {   // a building still standing there, taller than y
  const gx = Math.floor((x + GOFF) / BS), gz = Math.floor((z + GOFF) / BS);
  if (gx < 0 || gz < 0 || gx >= GRID || gz >= GRID) return false;
  const h = CITY.colH[gx + gz * GRID];
  return h > 0 && y < h * BS;
}
function phyStep(dt) {
  const budget = phyBudget();
  if (budget <= 0 || !DB.moving) return;
  if (!PHY.head) phyInit();
  const H = PHY.head, N = PHY.next, CS = PHY.CS;
  H.fill(-1);
  // every piece in the air or lying in the street, sorted into squares of the map
  for (let i = 0; i < DN; i++) {
    const s = DB.st[i];
    if (s !== 2 && s !== 3) continue;
    const k = phyKey(Math.floor(DB.x[i] / CS), Math.floor(DB.z[i] / CS));
    N[i] = H[k]; H[k] = i;
  }
  let done = 0;
  for (let i = 0; i < DN && done < budget; i++) {
    if (DB.st[i] !== 2) continue;
    done++;
    const ri = DB.sz[i] * 0.48, mi = DB.sz[i] * DB.sz[i] * DB.sz[i];
    // a wall: a piece that just flew in from the street bounces back off the building instead of going into it
    const px = DB.x[i] - DB.vx[i] * dt, pz = DB.z[i] - DB.vz[i] * dt;
    if (solidAt(DB.x[i], DB.z[i], DB.y[i] - ri) && !solidAt(px, pz, DB.y[i] - ri)) {
      const inX = solidAt(DB.x[i], pz, DB.y[i] - ri), inZ = solidAt(px, DB.z[i], DB.y[i] - ri);
      if (inX || !inZ) { DB.x[i] = px; DB.vx[i] *= -0.3; }
      if (inZ || !inX) { DB.z[i] = pz; DB.vz[i] *= -0.3; }
      DB.vrx[i] *= 0.6; DB.vrz[i] *= 0.6;
    }
    const gx = Math.floor(DB.x[i] / CS), gz = Math.floor(DB.z[i] / CS);
    for (let ox = -1; ox <= 1; ox++) for (let oz = -1; oz <= 1; oz++) {
      for (let j = H[phyKey(gx + ox, gz + oz)]; j >= 0; j = N[j]) {
        if (j === i) continue;
        const sj = DB.st[j];
        if (sj !== 2 && sj !== 3) continue;
        if (sj === 2 && j < i) continue;   // each pair in the air once
        const rj = DB.sz[j] * 0.48, dx = DB.x[i] - DB.x[j], dy = DB.y[i] - DB.y[j], dz = DB.z[i] - DB.z[j];
        const R = ri + rj, d2 = dx * dx + dy * dy + dz * dz;
        if (d2 >= R * R || d2 < 1e-6) continue;
        const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, nz = dz / d, over = R - d;
        if (sj === 3) {
          // on a piece lying still: pushed out of it, and if it comes down on top slowly enough, it stays there (a pile)
          DB.x[i] += nx * over; DB.y[i] += ny * over; DB.z[i] += nz * over;
          const vn = DB.vx[i] * nx + DB.vy[i] * ny + DB.vz[i] * nz;
          if (vn < 0) {
            DB.vx[i] -= 1.25 * vn * nx; DB.vy[i] -= 1.25 * vn * ny; DB.vz[i] -= 1.25 * vn * nz;   // a dull bounce
            DB.vx[i] *= 0.8; DB.vz[i] *= 0.8;   // and the rough stone takes some of the slide
          }
          if (ny > 0.55 && Math.abs(DB.vy[i]) < 3.2 && DB.vx[i] * DB.vx[i] + DB.vz[i] * DB.vz[i] < 9) phyRest(i, DB.y[j] + (DB.sz[j] * DB.flat[j] + DB.sz[i] * 0.6) * 0.5);
        } else {
          // two in the air: each pushed apart by the other's weight, and they trade speed along the line between them
          const mj = DB.sz[j] * DB.sz[j] * DB.sz[j], wi = mj / (mi + mj), wj = mi / (mi + mj);
          DB.x[i] += nx * over * wi; DB.y[i] += ny * over * wi; DB.z[i] += nz * over * wi;
          DB.x[j] -= nx * over * wj; DB.y[j] -= ny * over * wj; DB.z[j] -= nz * over * wj;
          const rv = (DB.vx[i] - DB.vx[j]) * nx + (DB.vy[i] - DB.vy[j]) * ny + (DB.vz[i] - DB.vz[j]) * nz;
          if (rv < 0) {
            const imp = -1.3 * rv;   // restitution 0.3
            DB.vx[i] += imp * wi * nx; DB.vy[i] += imp * wi * ny; DB.vz[i] += imp * wi * nz;
            DB.vx[j] -= imp * wj * nx; DB.vy[j] -= imp * wj * ny; DB.vz[j] -= imp * wj * nz;
            DB.vry[i] += (nz - nx) * imp * 0.4; DB.vry[j] -= (nz - nx) * imp * 0.4;   // and set each other turning
          }
        }
        if (DB.st[i] !== 2) break;
      }
    }
    if (DB.st[i] === 2 && DB.sz[i] >= 1.3 && DB.vy[i] < -5 && DB.y[i] < 3.2) phyCar(i);
  }
}
// a piece that comes to rest on top of another: snapped flat like the rest of the pile
function phyRest(i, y) {
  DB.st[i] = 3; DB.flat[i] = 0.6; DB.y[i] = y; DB.pk[i] = -1;
  DB.rx[i] = Math.round(DB.rx[i] / 1.5708) * 1.5708; DB.rz[i] = Math.round(DB.rz[i] / 1.5708) * 1.5708;
  DB.vx[i] = DB.vy[i] = DB.vz[i] = 0;
  writeDebris(i);
}
// a heavy piece coming down on a car that is still whole: its roof goes in (only how it looks: a car crushed by the
// monster still counts the same afterwards)
function phyCar(i) {
  if (typeof ST === 'undefined' || !ST.ready) return;
  const x = DB.x[i], z = DB.z[i];
  for (const it of ST.items) {
    if (it.kind !== 'car' || it.st !== 'ok' || it.dent) continue;
    const dx = it.x - x, dz = it.z - z;
    if (dx * dx + dz * dz > 4.4) continue;
    it.dent = 1; it.squash = Math.min(it.squash, 0.62); it.burnt = Math.max(it.burnt || 0, 0.2);
    writeItem(it);
    DB.vy[i] *= -0.25; DB.vx[i] *= 0.4; DB.vz[i] *= 0.4;
    PHY.crushed++;
    if (typeof sfxAt === 'function') sfxAt('car', 0.35, it.x, it.z);
    return;
  }
}
