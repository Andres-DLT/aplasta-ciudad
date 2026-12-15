'use strict';
// The city: blocks you can break, the fire that eats the wood, debris that turns into rubble, dust.
// A block is 2 x 2 x 2. A building is a stack of blocks; a block with nothing under it falls.

const BS = 2;
const GRID = 100, GOFF = 100;           // the block grid covers -100..100 on both axes
const MAT_HP = [0, 1, 3, 1];            // wood 1, brick 3, glass 1
const ARCH = {                          // nx, nz: footprint in blocks; ny: floors
  H3: { nx: 3, nz: 3, ny: 2, mat: 1, name: 'casa' },
  W64: { nx: 6, nz: 4, ny: 2, mat: 1, name: 'bodega' },
  W63: { nx: 6, nz: 3, ny: 2, mat: 1, name: 'bodega' },
  A44: { nx: 4, nz: 4, ny: 4, mat: 2, name: 'edificio' },
  T33: { nx: 3, nz: 3, ny: 7, mat: 2, name: 'torre de ladrillo' },
  G33: { nx: 3, nz: 3, ny: 6, mat: 3, name: 'torre de cristal' },
  G33T: { nx: 3, nz: 3, ny: 8, mat: 3, name: 'torre de cristal' },
  G44S: { nx: 4, nz: 4, ny: 6, mat: 3, name: 'torre de cristal' },
  O44: { nx: 4, nz: 4, ny: 6, mat: 2, glassFrom: 2, name: 'oficinas' },
  TOWER: { nx: 4, nz: 4, ny: 11, mat: 3, name: 'la torre del puerto', main: true }, // floors set from the city's size
};
// [plot centre x, plot centre z, [[archetype, offset x, offset z (in blocks from the plot's corner)]...]]
// A plot is 16 x 16 (8 x 8 blocks); the roads between plots are 8 wide.
const LAYOUT = [
  [-48, 48, [['A44', 0, 0], ['H3', 5, 0], ['H3', 5, 4]]],
  [-24, 48, [['H3', 0, 0], ['H3', 4, 4]]],
  [0, 48, [['W64', 1, 0], ['H3', 2, 5]]],
  [24, 48, [['H3', 0, 0], ['H3', 4, 4]]],
  [48, 48, [['TOWER', 2, 2]]],
  [-48, 24, [['T33', 0, 0], ['A44', 4, 4]]],
  [-24, 24, [['O44', 0, 0], ['H3', 5, 0]]],
  [0, 24, [['G33', 0, 0], ['A44', 4, 4]]],
  [24, 24, [['H3', 0, 0], ['H3', 4, 0], ['H3', 2, 4]]],
  [48, 24, [['W63', 1, 5]]],
  [-48, 0, [['H3', 0, 0], ['H3', 4, 4]]],
  [-24, 0, [['A44', 0, 0], ['H3', 5, 5]]],
  [0, 0, []],
  [24, 0, [['G33T', 0, 0], ['H3', 4, 4]]],
  [48, 0, [['H3', 0, 0], ['H3', 4, 4]]],
  [-48, -24, [['W64', 1, 0]]],
  [-24, -24, [['A44', 0, 0], ['H3', 5, 0]]],
  [0, -24, [['G44S', 0, 0]]],
  [24, -24, [['H3', 0, 0], ['H3', 4, 4]]],
  [48, -24, [['A44', 0, 0]]],
];
const FUEL_AT = [ // x, z of each fuel tank: the farm east of the middle, and a few by the north-east corner
  [43.4, 18.8], [52.6, 18.8], [43.4, 23.2], [52.6, 23.2],
  [53.0, -29.2], [53.0, -24.8], [53.0, -20.4],
];
const FUEL_R = 2.1, FUEL_H = 4.6;

const WOOD_TINTS = [[0.56, 0.64, 0.78], [0.66, 0.70, 0.78], [0.74, 0.66, 0.60], [0.50, 0.60, 0.66], [0.70, 0.62, 0.74]];
const BRICK_TINTS = [[1.0, 1.0, 1.0], [0.82, 0.72, 0.70], [0.92, 0.84, 0.86], [1.1, 0.95, 0.9]];
const GLASS_TINTS = [[0.85, 1.0, 1.1], [0.95, 1.05, 1.0], [0.8, 0.95, 1.15]];

const CITY = {
  built: false, blocks: [], buildings: [], fuel: [], total: 0, tower: null, num: 1,
  colH: new Uint8Array(GRID * GRID), meshes: {}, count: [0, 0, 0, 0], ground: null,
};
const G = {            // numbers of the run that are not part of the state tests read
  destroyed: 0, curCause: 'punch', noSettle: false,
  accBlocks: 0, accPts: 0, accRage: 0, accKilled: 0, accGlass: 0, accX: 0, accY: 0, accZ: 0, accBuildings: 0,
  fireClock: 0, shake: 0, freeze: 0,
};
const burning = [];
const settleList = [];
const PLAYER_CAUSES = { punch: 1, stomp: 1, fire: 1, boom: 1, crumble: 1 };

// ---- building the city once --------------------------------------------------------------------
function layoutItems() {
  let others = 0;
  for (const p of LAYOUT) for (const it of p[2]) if (it[0] !== 'TOWER') { const a = ARCH[it[0]]; others += a.nx * a.nz * a.ny; }
  const floors = Math.max(7, Math.round(0.12 * others / 0.88 / 16)); // the port tower is about 12% of the city
  const items = [];
  for (const p of LAYOUT) for (const it of p[2]) {
    const a = Object.assign({}, ARCH[it[0]], { key: it[0] });
    if (it[0] === 'TOWER') a.ny = floors;
    items.push({ a, px: p[0], pz: p[1], ox: it[1], oz: it[2], pi: LAYOUT.indexOf(p) });
  }
  return items;
}
function colIndex(x, z) { return Math.floor((x + GOFF) / BS) + Math.floor((z + GOFF) / BS) * GRID; }

function buildCityOnce(scene) {
  const items = layoutItems();
  items.forEach((it, id) => {
    const a = it.a;
    const b = { id, key: a.key, name: a.name, main: !!a.main, nx: a.nx, ny: a.ny, nz: a.nz, mat: a.mat, blocks: [], grid: new Array(a.nx * a.ny * a.nz).fill(null),
      alive: 0, total: 0, done: false, crumble: -1, lastCause: 'punch', cx: 0, cz: 0, tint: [1, 1, 1], pi: it.pi, ox0: it.ox, oz0: it.oz };
    const x0 = it.px - 8 + it.ox * BS, z0 = it.pz - 8 + it.oz * BS;
    b.cx = x0 + a.nx; b.cz = z0 + a.nz;
    for (let iy = 0; iy < a.ny; iy++) for (let iz = 0; iz < a.nz; iz++) for (let ix = 0; ix < a.nx; ix++) {
      const mat = a.glassFrom !== undefined && iy >= a.glassFrom ? 3 : a.mat;
      const bl = { x: x0 + ix * BS + 1, y: iy * BS + 1, z: z0 + iz * BS + 1, mat, ix, iy, iz, b, hp: MAT_HP[mat], alive: 1, burn: 0, heat: 0, seed: 0, tr: 1, tg: 1, tb: 1, shade: 1, slot: 0, col: 0 };
      bl.col = colIndex(bl.x, bl.z);
      bl.slot = CITY.count[mat]++;
      b.blocks.push(bl); b.grid[(iy * a.nz + iz) * a.nx + ix] = bl; CITY.blocks.push(bl);
    }
    b.total = b.blocks.length;
    CITY.buildings.push(b);
    if (b.main) CITY.tower = b;
  });
  CITY.total = CITY.blocks.length;
  FUEL_AT.forEach(f => { CITY.fuel.push({ x: f[0], z: f[1], hp: 3, alive: 1, boomT: -1, heat: 0, mesh: null }); });
  // one instanced mesh per material, each with its own tint and burn attributes
  const defs = [null,
    { mat: ps1Mat({ mat: 1, base: [1, 1, 1], texel: 8, tintAttr: true, burnAttr: true }) },
    { mat: ps1Mat({ mat: 2, base: [0.80, 0.32, 0.25], texel: 8, tintAttr: true, burnAttr: true }) },
    { mat: ps1Mat({ mat: 3, base: [1, 1, 1], texel: 8, tintAttr: true, burnAttr: true }) }];
  for (let m = 1; m <= 3; m++) {
    const mesh = makeInstanced(makeBox(BS, BS, BS, 2), defs[m].mat, Math.max(1, CITY.count[m]), { tint: true, burn: true });
    mesh.count = CITY.count[m];
    scene.add(mesh); CITY.meshes[m] = mesh;
  }
  buildGround(scene);
  initDebris(scene);
  initParticles(scene);
  CITY.built = true;
}

function buildGround(scene) {
  const groundMat = ps1Mat({ mat: 5, base: [1, 1, 1], texel: 8 });
  const ground = new THREE.Mesh(makeBox(400, 1.6, 280, 2), groundMat);
  ground.position.set(0, -0.8, -62); // top face at y = 0, the quay edge at z = 78
  scene.add(ground);
  const grassMat = ps1Mat({ mat: 6, base: [1, 1, 1], texel: 8, offset: true });
  const plaza = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), grassMat);
  plaza.rotation.x = -Math.PI / 2; plaza.position.set(0, 0.04, 0);
  scene.add(plaza);
  const seaMat = ps1Mat({ mat: 7, base: [1, 1, 1], texel: 8 });
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), seaMat);
  sea.rotation.x = -Math.PI / 2; sea.position.set(0, -1.0, 200);
  scene.add(sea);
  // the pier: planks on posts, left of where the monster rises
  const pierMat = ps1Mat({ mat: 0, base: [0.46, 0.33, 0.23], texel: 8 });
  const pier = new THREE.Mesh(makeBox(7, 0.7, 26, 2), pierMat);
  pier.position.set(-17, -0.2, 84); scene.add(pier);
  for (let k = 0; k < 5; k++) for (const sx of [-1, 1]) {
    const post = new THREE.Mesh(makeBox(0.7, 4, 0.7, 2), pierMat);
    post.position.set(-17 + sx * 3.1, -2.2, 74 + k * 5.5); scene.add(post);
  }
  // fuel tanks
  CITY.fuel.forEach(f => {
    f.mesh = makeFuelTank(FUEL_R, FUEL_H); f.mesh.position.x = f.x; f.mesh.position.z = f.z; scene.add(f.mesh);
  });
  CITY.ground = ground;
}

// ---- the state of a run ----------------------------------------------------------------------------
// ---- a different city for every number ---------------------------------------------------------
// The plots stay where they are (roads, plaza, port tower, fuel farms); the other sixteen trade their
// buildings and may be mirrored, so every city has the same blocks of each material, in new places.
// City 1 is the original layout.
const FIXED_PLOTS = ['48,48', '0,0', '48,24', '48,-24'];
function cityPlan(n) {
  const plan = LAYOUT.map(p => ({ px: p[0], pz: p[1], mx: false, mz: false }));
  if (n === 1) return plan;
  let s = (n * 2654435761) | 0;
  const r = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const free = [];
  LAYOUT.forEach((p, i) => { if (!FIXED_PLOTS.includes(p[0] + ',' + p[1])) free.push(i); });
  const spots = free.map(i => [LAYOUT[i][0], LAYOUT[i][1]]);
  for (let i = spots.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = spots[i]; spots[i] = spots[j]; spots[j] = t; }
  free.forEach((i, k) => { plan[i] = { px: spots[k][0], pz: spots[k][1], mx: r() < 0.5, mz: r() < 0.5 }; });
  return plan;
}
function placeCity(n) {
  if (CITY.num === n) return;
  CITY.num = n;
  const plan = cityPlan(n);
  for (const b of CITY.buildings) {
    const P = plan[b.pi];
    const ox = P.mx ? 8 - b.nx - b.ox0 : b.ox0, oz = P.mz ? 8 - b.nz - b.oz0 : b.oz0;
    const x0 = P.px - 8 + ox * BS, z0 = P.pz - 8 + oz * BS;
    b.cx = x0 + b.nx; b.cz = z0 + b.nz;
    for (const bl of b.blocks) { bl.x = x0 + bl.ix * BS + 1; bl.z = z0 + bl.iz * BS + 1; bl.col = colIndex(bl.x, bl.z); }
  }
}

function resetCity() {
  placeCity(typeof cityNum === 'number' ? cityNum : 1);
  CITY.colH.fill(0);
  burning.length = 0; settleList.length = 0;
  G.destroyed = 0; G.accBlocks = G.accPts = G.accRage = G.accKilled = G.accGlass = G.accBuildings = 0;
  G.accX = G.accY = G.accZ = 0; G.fireClock = 0; G.shake = 0; G.freeze = 0; G.noSettle = false;
  for (const b of CITY.buildings) {
    b.alive = b.total; b.done = false; b.crumble = -1; b.lastCause = 'punch';
    const pal = b.mat === 1 ? WOOD_TINTS : b.mat === 3 ? GLASS_TINTS : BRICK_TINTS;
    b.tint = pal[Math.floor(rng() * pal.length)];
    for (const bl of b.blocks) {
      const base = bl.mat === 1 ? WOOD_TINTS : bl.mat === 3 ? GLASS_TINTS : BRICK_TINTS;
      const t = bl.mat === b.mat ? b.tint : base[0];
      const sh = 0.92 + 0.16 * rng();
      bl.alive = 1; bl.hp = MAT_HP[bl.mat]; bl.burn = 0; bl.heat = 0; bl.shade = sh;
      bl.tr = t[0] * sh; bl.tg = t[1] * sh; bl.tb = t[2] * sh; bl.seed = rng();
      CITY.colH[bl.col]++;
      writeBlock(bl);
    }
  }
  for (const f of CITY.fuel) { f.hp = 3; f.alive = 1; f.boomT = -1; f.heat = 0; f.mesh.visible = true; fuelCells(f, 1); }
  for (let m = 1; m <= 3; m++) { CITY.meshes[m].instanceMatrix.needsUpdate = true; CITY.meshes[m].geometry.attributes.aTint.needsUpdate = true; CITY.meshes[m].geometry.attributes.aBurn.needsUpdate = true; }
  clearDebris(); clearParticles();
}
function fuelCells(f, d) { // a tank blocks the ground under it like a one-block building
  for (const dx of [-1, 1]) for (const dz of [-1, 1]) {
    const i = colIndex(f.x + dx, f.z + dz);
    CITY.colH[i] = Math.max(0, Math.min(250, CITY.colH[i] + d));
  }
}
function writeBlock(bl) {
  const mesh = CITY.meshes[bl.mat], a = mesh.instanceMatrix.array, o = bl.slot * 16;
  if (bl.alive) { a[o] = 1; a[o + 5] = 1; a[o + 10] = 1; a[o + 12] = bl.x; a[o + 13] = bl.y; a[o + 14] = bl.z; }
  else { a[o] = 0; a[o + 5] = 0; a[o + 10] = 0; }
  a[o + 15] = 1;
  const t = mesh.geometry.attributes.aTint.array, k = bl.slot * 4;
  t[k] = bl.tr; t[k + 1] = bl.tg; t[k + 2] = bl.tb; t[k + 3] = bl.seed;
  mesh.geometry.attributes.aBurn.array[bl.slot] = bl.burn > 0 ? 1 : 0;
}
const dirtyMat = [false, false, false, false];
function touchBlock(bl) { writeBlock(bl); dirtyMat[bl.mat] = true; }

// ---- breaking blocks ---------------------------------------------------------------------------------
function blockPoints(bl) { return bl.mat === 2 ? tune.pointsBrick : bl.mat === 3 ? tune.pointsGlass : tune.pointsWood; }

// dx, dz: the way it is thrown; sp: how hard; hold: seconds it hangs before it falls
function killBlock(bl, cause, dx, dz, sp, hold) {
  if (!bl.alive) return;
  bl.alive = 0; bl.burn = 0; bl.heat = 0;
  const b = bl.b;
  b.alive--; b.lastCause = cause === 'fall' ? G.curCause : cause;
  CITY.colH[bl.col]--;
  touchBlock(bl);
  G.destroyed++;
  const c = cause === 'fall' ? G.curCause : cause;
  if (PLAYER_CAUSES[c]) {
    G.accBlocks++; G.accPts += blockPoints(bl);
    if (c === 'punch' || c === 'stomp') G.accRage++;
  }
  G.accKilled++;
  G.accX += bl.x; G.accY += bl.y; G.accZ += bl.z;
  if (bl.mat === 3) G.accGlass++;
  spawnDebris(bl, c, dx, dz, sp, hold || 0);
  if (!G.noSettle) settleList.push(bl);
}

// blocks with nothing under them fall: the whole column above a gap, from the bottom up
function settleColumns() {
  if (!settleList.length) return;
  const seen = new Set();
  const list = settleList.splice(0, settleList.length);
  G.noSettle = true;
  for (const k of list) {
    const b = k.b, key = b.id * 10000 + k.ix * 100 + k.iz;
    if (seen.has(key)) continue;
    seen.add(key);
    let gapY = -1;
    for (let iy = 0; iy < b.ny; iy++) {
      const bl = b.grid[(iy * b.nz + k.iz) * b.nx + k.ix];
      if (!bl.alive) { if (gapY < 0) gapY = iy; }
      else if (gapY >= 0) killBlock(bl, 'fall', 0, 0, 0, 0.10 + (iy - gapY) * 0.06 + rng() * 0.12);
    }
  }
  G.noSettle = false;
}

function darken(bl, f) { bl.shade *= f; bl.tr *= f; bl.tg *= f; bl.tb *= f; touchBlock(bl); }

// A hit on every block inside a sphere (or, for a stomp, a disc on the ground that reaches up to maxY).
// o: cause, dx/dz (thrown that way), speed, radial (throw away from the centre), maxY, disc
function hitBlocks(cx, cy, cz, r, dmg, o) {
  G.curCause = o.cause;
  const r2 = r * r;
  let killed = 0, hurt = 0;
  for (const bl of CITY.blocks) {
    if (!bl.alive) continue;
    const dx = bl.x - cx, dz = bl.z - cz;
    let d2;
    if (o.disc) { if (bl.y > o.maxY) continue; d2 = dx * dx + dz * dz; }
    else { const dy = bl.y - cy; d2 = dx * dx + dy * dy + dz * dz; }
    if (d2 > r2) continue;
    bl.hp -= dmg;
    if (bl.hp <= 0) {
      let tx = o.dx || 0, tz = o.dz || 0;
      if (o.radial) { const d = Math.sqrt(dx * dx + dz * dz) || 1; tx = tx * 0.4 + dx / d; tz = tz * 0.4 + dz / d; }
      killBlock(bl, o.cause, tx, tz, (o.speed || 10) * (0.6 + 0.8 * rng()), 0);
      killed++;
    } else { darken(bl, 0.78); hurt++; if (bl.mat === 2 && rng() < 0.4) puffDust(bl.x, bl.y, bl.z, 0.6); }
  }
  if (killed || o.settle !== false) settleColumns();
  return killed + hurt * 0;
}

// ---- fire --------------------------------------------------------------------------------------------------
function ignite(bl) {
  if (!bl.alive || bl.mat !== 1 || bl.burn > 0) return false;
  bl.burn = tune.burnTime * (0.75 + 0.5 * rng());
  burning.push(bl); touchBlock(bl);
  return true;
}
function updateFire(dt) {
  // each burning block counts down, then falls in pieces
  for (let k = burning.length - 1; k >= 0; k--) {
    const bl = burning[k];
    if (!bl.alive) { burning.splice(k, 1); continue; }
    bl.burn -= dt;
    if (bl.burn <= 0) { burning.splice(k, 1); G.curCause = 'fire'; killBlock(bl, 'fire', 0, 0, 0, 0.05 + rng() * 0.3); }
  }
  // it jumps to near wooden blocks; and now and then an ember lands further off
  G.fireClock += dt;
  if (G.fireClock >= 0.5) {
    G.fireClock -= 0.5;
    const R2 = tune.spreadRadius * tune.spreadRadius, chance = tune.spreadChance;
    const fresh = [];
    if (burning.length) for (const bl of CITY.blocks) {
      if (!bl.alive || bl.mat !== 1 || bl.burn > 0) continue;
      for (let k = 0; k < burning.length; k++) {
        const s = burning[k], dx = s.x - bl.x, dy = s.y - bl.y, dz = s.z - bl.z;
        if (dx * dx + dy * dy + dz * dz < R2 && rng() < chance) { fresh.push(bl); break; }
      }
    }
    for (const bl of fresh) ignite(bl);
    if (burning.length) {
      const R3 = R2 * 6;
      for (let n = 0; n < 2; n++) { // an ember: a random wooden block within reach of a burning one, more than a step away
        const s = burning[Math.floor(rng() * burning.length)];
        if (rng() >= 0.5) continue;
        for (let tries = 0; tries < 24; tries++) {
          const t = CITY.blocks[Math.floor(rng() * CITY.blocks.length)];
          if (!t.alive || t.mat !== 1 || t.burn > 0) continue;
          const dx = s.x - t.x, dz = s.z - t.z;
          if (dx * dx + dz * dz < R3) { ignite(t); puff(2, s.x, s.y + 2, s.z, (t.x - s.x) * 1.5, 7, (t.z - s.z) * 1.5, 0.7, 0.5, 0.3, 1, 0.8, 0.3, -14, 0.1); break; }
        }
      }
    }
  }
  // flames and smoke over burning blocks
  const n = Math.min(burning.length, 160);
  for (let k = 0; k < n; k++) {
    const bl = burning[(k + (G.fireTick | 0)) % burning.length];
    if (rng() < 0.10) puff(1, bl.x + (rng() - 0.5) * 1.6, bl.y + 1 + rng(), bl.z + (rng() - 0.5) * 1.6, (rng() - 0.5), 3.5 + rng() * 3, (rng() - 0.5), 0.55 + rng() * 0.4, 1.7, 0.5, 1.0, 0.45 + rng() * 0.3, 0.1, 2, 0.5);
    if (rng() < 0.03 && PT.live < 800) puff(0, bl.x + (rng() - 0.5) * 1.5, bl.y + 1.5, bl.z + (rng() - 0.5) * 1.5, (rng() - 0.5) * 1.5, 3.5, (rng() - 0.5) * 1.5, 2.2 + rng(), 1.6, 4.2, 0.20, 0.17, 0.2, 0.5, 0.4);
  }
  G.fireTick = (G.fireTick | 0) + 7;
}

// ---- debris and rubble --------------------------------------------------------------------------------------
const DN = 3400;
const DB = {
  x: new Float32Array(DN), y: new Float32Array(DN), z: new Float32Array(DN),
  vx: new Float32Array(DN), vy: new Float32Array(DN), vz: new Float32Array(DN),
  rx: new Float32Array(DN), ry: new Float32Array(DN), rz: new Float32Array(DN),
  vrx: new Float32Array(DN), vry: new Float32Array(DN), vrz: new Float32Array(DN),
  sz: new Float32Array(DN), hold: new Float32Array(DN), bounce: new Uint8Array(DN), st: new Uint8Array(DN), flat: new Float32Array(DN),
  next: 0, mesh: null, dirty: true,
};
const _dm = new THREE.Object3D();
function initDebris(scene) {
  const mat = ps1Mat({ mat: 13, base: [1, 1, 1], texel: 6, tintAttr: true });
  DB.mesh = makeInstanced(makeBox(1, 1, 1, 1), mat, DN, { tint: true });
  DB.mesh.count = DN;
  scene.add(DB.mesh);
}
function clearDebris() {
  DB.st.fill(0); DB.next = 0;
  const a = DB.mesh.instanceMatrix.array;
  for (let i = 0; i < DN; i++) { const o = i * 16; a.fill(0, o, o + 16); a[o + 15] = 1; }
  DB.mesh.instanceMatrix.needsUpdate = true; DB.dirty = true;
}
function debSlot() {
  for (let k = 0; k < DN; k++) { const i = (DB.next + k) % DN; if (DB.st[i] === 0) { DB.next = (i + 1) % DN; return i; } }
  const i = DB.next; DB.next = (i + 1) % DN; return i; // everything is busy: the oldest goes
}
// a piece of anything: position, throw, size, tint, how long it hangs
function spawnPiece(x, y, z, vx, vy, vz, size, tr, tg, tb, hold) {
  const i = debSlot();
  DB.x[i] = x; DB.y[i] = y; DB.z[i] = z; DB.vx[i] = vx; DB.vy[i] = vy; DB.vz[i] = vz;
  DB.rx[i] = rng() * 6.28; DB.ry[i] = rng() * 6.28; DB.rz[i] = rng() * 6.28;
  DB.vrx[i] = (rng() - 0.5) * 12; DB.vry[i] = (rng() - 0.5) * 12; DB.vrz[i] = (rng() - 0.5) * 12;
  DB.sz[i] = size; DB.hold[i] = hold; DB.bounce[i] = 0; DB.flat[i] = 1; DB.st[i] = hold > 0 ? 1 : 2;
  const t = DB.mesh.geometry.attributes.aTint.array, k = i * 4;
  t[k] = tr; t[k + 1] = tg; t[k + 2] = tb; t[k + 3] = rng();
  DB.mesh.geometry.attributes.aTint.needsUpdate = true;
  DB.dirty = true;
  return i;
}
function spawnDebris(bl, c, dx, dz, sp, hold) {
  let vx, vy, vz;
  const r = rng();
  if (c === 'punch') { vx = dx * sp + (rng() - 0.5) * 5; vz = dz * sp + (rng() - 0.5) * 5; vy = 4 + r * 9; }
  else if (c === 'stomp') { vx = dx * sp * 0.9; vz = dz * sp * 0.9; vy = 6 + r * 8; }
  else if (c === 'boom' || c === 'shell') { vx = dx * sp * 1.3; vz = dz * sp * 1.3; vy = 9 + r * 10; }
  else { vx = (rng() - 0.5) * 3; vz = (rng() - 0.5) * 3; vy = r * 2; }
  let tr = bl.tr * 0.85, tg = bl.tg * 0.85, tb = bl.tb * 0.85;
  if (bl.mat === 3) { tr = 0.62; tg = 0.85; tb = 0.98; }
  spawnPiece(bl.x, bl.y, bl.z, vx, vy, vz, 1.55 + rng() * 0.5, tr, tg, tb, hold);
  if (bl.mat === 3) {
    for (let k = 0; k < 2; k++) puff(2, bl.x, bl.y, bl.z, (rng() - 0.5) * 12 + dx * sp * 0.5, 3 + rng() * 9, (rng() - 0.5) * 12 + dz * sp * 0.5, 0.7 + rng() * 0.5, 0.45, 0.2, 0.8, 0.95, 1.0, -26, 0.1);
  } else if (c === 'punch' || c === 'stomp' || c === 'boom' || c === 'shell') {
    if (rng() < 0.5) puffDust(bl.x, bl.y, bl.z, 1);
  } else if (rng() < 0.15) puffDust(bl.x, bl.y, bl.z, 0.7);
}
function updateDebris(dt) {
  for (let i = 0; i < DN; i++) {
    const s = DB.st[i];
    if (s === 0 || s === 3) continue;
    if (s === 1) { DB.hold[i] -= dt; if (DB.hold[i] <= 0) DB.st[i] = 2; continue; }
    DB.vy[i] -= 30 * dt;
    DB.x[i] += DB.vx[i] * dt; DB.y[i] += DB.vy[i] * dt; DB.z[i] += DB.vz[i] * dt;
    DB.rx[i] += DB.vrx[i] * dt; DB.ry[i] += DB.vry[i] * dt; DB.rz[i] += DB.vrz[i] * dt;
    const floor = DB.sz[i] * 0.34;
    if (DB.y[i] < floor) {
      DB.y[i] = floor;
      if (DB.z[i] > 80) { DB.st[i] = 0; hideDebris(i); continue; } // fell in the sea
      if (DB.vy[i] < -7 && DB.bounce[i] < 2) {
        DB.vy[i] = -DB.vy[i] * 0.28; DB.vx[i] *= 0.55; DB.vz[i] *= 0.55; DB.vrx[i] *= 0.5; DB.vry[i] *= 0.5; DB.vrz[i] *= 0.5; DB.bounce[i]++;
        if (rng() < 0.4) puffDust(DB.x[i], 0.5, DB.z[i], 0.9);
      } else {
        DB.st[i] = 3; DB.flat[i] = 0.6; DB.rx[i] = Math.round(DB.rx[i] / 1.5708) * 1.5708; DB.rz[i] = Math.round(DB.rz[i] / 1.5708) * 1.5708;
        DB.y[i] = DB.sz[i] * 0.3;
        writeDebris(i);
      }
    }
  }
  DB.dirty = true;
}
function hideDebris(i) { const a = DB.mesh.instanceMatrix.array, o = i * 16; a.fill(0, o, o + 16); a[o + 15] = 1; }
function writeDebris(i) {
  _dm.position.set(DB.x[i], DB.y[i], DB.z[i]);
  _dm.rotation.set(DB.rx[i], DB.ry[i], DB.rz[i]);
  _dm.scale.set(DB.sz[i], DB.sz[i] * DB.flat[i], DB.sz[i]);
  _dm.updateMatrix();
  _dm.matrix.toArray(DB.mesh.instanceMatrix.array, i * 16);
}
function syncDebris() {
  if (!DB.dirty) return;
  for (let i = 0; i < DN; i++) { const s = DB.st[i]; if (s === 1 || s === 2) writeDebris(i); }
  DB.mesh.instanceMatrix.needsUpdate = true; DB.dirty = false;
}

// ---- particles: flat sprites that always face the camera -----------------------------------------------------------
const PN = 1100;
const PT = {
  x: new Float32Array(PN), y: new Float32Array(PN), z: new Float32Array(PN),
  vx: new Float32Array(PN), vy: new Float32Array(PN), vz: new Float32Array(PN),
  life: new Float32Array(PN), max: new Float32Array(PN), s0: new Float32Array(PN), s1: new Float32Array(PN),
  r: new Float32Array(PN), g: new Float32Array(PN), b: new Float32Array(PN), gy: new Float32Array(PN), drag: new Float32Array(PN),
  ty: new Uint8Array(PN), alive: new Uint8Array(PN), next: 0, live: 0, mesh: null,
};
const sprites = []; // one-frame sprites for things that are entities (shots, shells): [x, y, z, size, type, r, g, b]
function initParticles(scene) {
  const geo = new THREE.PlaneGeometry(2, 2);
  const tint = new THREE.InstancedBufferAttribute(new Float32Array(PN * 4), 4); tint.setUsage(THREE.DynamicDrawUsage);
  const type = new THREE.InstancedBufferAttribute(new Float32Array(PN), 1); type.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aTint', tint); geo.setAttribute('aType', type);
  const mesh = new THREE.InstancedMesh(geo, particleMat(), PN);
  mesh.frustumCulled = false; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.count = 0; mesh.renderOrder = 5;
  scene.add(mesh); PT.mesh = mesh;
}
function clearParticles() { PT.alive.fill(0); PT.live = 0; sprites.length = 0; }
// ty: 0 smoke or dust, 1 flame, 2 spark or shard, 3 fireball, 4 water
function puff(ty, x, y, z, vx, vy, vz, life, s0, s1, r, g, b, gy, drag) {
  let i = -1;
  for (let k = 0; k < PN; k++) { const j = (PT.next + k) % PN; if (!PT.alive[j]) { i = j; break; } }
  if (i < 0) return;
  PT.next = (i + 1) % PN; PT.alive[i] = 1; PT.live++;
  PT.x[i] = x; PT.y[i] = y; PT.z[i] = z; PT.vx[i] = vx; PT.vy[i] = vy; PT.vz[i] = vz;
  PT.life[i] = life; PT.max[i] = life; PT.s0[i] = s0; PT.s1[i] = s1; PT.r[i] = r; PT.g[i] = g; PT.b[i] = b; PT.gy[i] = gy; PT.drag[i] = drag; PT.ty[i] = ty;
}
let _dustBudget = 0;
function puffDust(x, y, z, k) {
  if (_dustBudget <= 0) return;
  _dustBudget--;
  puff(0, x + (rng() - 0.5), y, z + (rng() - 0.5), (rng() - 0.5) * 3, 1 + rng() * 3, (rng() - 0.5) * 3, 1.0 + rng() * 1.1, 1.8 * k, 4.8 * k, 0.60, 0.50, 0.46, 0, 0.9);
}
function updateParticles(dt) {
  _dustBudget = 70;
  for (let i = 0; i < PN; i++) {
    if (!PT.alive[i]) continue;
    PT.life[i] -= dt;
    if (PT.life[i] <= 0) { PT.alive[i] = 0; PT.live--; continue; }
    PT.vy[i] += PT.gy[i] * dt;
    const d = Math.max(0, 1 - PT.drag[i] * dt);
    PT.vx[i] *= d; PT.vz[i] *= d; if (PT.ty[i] !== 2) PT.vy[i] *= d;
    PT.x[i] += PT.vx[i] * dt; PT.y[i] += PT.vy[i] * dt; PT.z[i] += PT.vz[i] * dt;
    if (PT.y[i] < 0.2 && PT.ty[i] === 2) { PT.y[i] = 0.2; PT.vy[i] *= -0.3; }
  }
}
function syncParticles() {
  const mesh = PT.mesh, m = mesh.instanceMatrix.array, t = mesh.geometry.attributes.aTint.array, ty = mesh.geometry.attributes.aType.array;
  let n = 0;
  for (let i = 0; i < PN && n < PN; i++) {
    if (!PT.alive[i]) continue;
    const u = 1 - PT.life[i] / PT.max[i];
    const s = PT.s0[i] + (PT.s1[i] - PT.s0[i]) * u;
    const a = Math.min(1, (1 - u) * 1.7);
    const o = n * 16;
    m[o] = s; m[o + 1] = 0; m[o + 2] = 0; m[o + 3] = 0; m[o + 4] = 0; m[o + 5] = s; m[o + 6] = 0; m[o + 7] = 0;
    m[o + 8] = 0; m[o + 9] = 0; m[o + 10] = s; m[o + 11] = 0; m[o + 12] = PT.x[i]; m[o + 13] = PT.y[i]; m[o + 14] = PT.z[i]; m[o + 15] = 1;
    t[n * 4] = PT.r[i]; t[n * 4 + 1] = PT.g[i]; t[n * 4 + 2] = PT.b[i]; t[n * 4 + 3] = a;
    ty[n] = PT.ty[i];
    n++;
  }
  for (let k = 0; k < sprites.length && n < PN; k++, n++) {
    const sp = sprites[k], o = n * 16, s = sp[3];
    m[o] = s; m[o + 1] = 0; m[o + 2] = 0; m[o + 3] = 0; m[o + 4] = 0; m[o + 5] = s; m[o + 6] = 0; m[o + 7] = 0;
    m[o + 8] = 0; m[o + 9] = 0; m[o + 10] = s; m[o + 11] = 0; m[o + 12] = sp[0]; m[o + 13] = sp[1]; m[o + 14] = sp[2]; m[o + 15] = 1;
    t[n * 4] = sp[5]; t[n * 4 + 1] = sp[6]; t[n * 4 + 2] = sp[7]; t[n * 4 + 3] = 1;
    ty[n] = sp[4];
  }
  sprites.length = 0;
  mesh.count = n;
  mesh.instanceMatrix.needsUpdate = true;
  mesh.geometry.attributes.aTint.needsUpdate = true; mesh.geometry.attributes.aType.needsUpdate = true;
}

// ---- the blocks' buffers, once per drawing -----------------------------------------------------------------------------
function syncBlocks() {
  for (let m = 1; m <= 3; m++) {
    if (!dirtyMat[m]) continue;
    const mesh = CITY.meshes[m];
    mesh.instanceMatrix.needsUpdate = true;
    mesh.geometry.attributes.aTint.needsUpdate = true; mesh.geometry.attributes.aBurn.needsUpdate = true;
    dirtyMat[m] = false;
  }
}

// ---- where a body can stand ------------------------------------------------------------------------------------------------
function blockedAt(x, z, r) {
  const g0x = Math.floor((x - r + GOFF) / BS), g1x = Math.floor((x + r + GOFF) / BS);
  const g0z = Math.floor((z - r + GOFF) / BS), g1z = Math.floor((z + r + GOFF) / BS);
  for (let gz = g0z; gz <= g1z; gz++) for (let gx = g0x; gx <= g1x; gx++) {
    if (gx < 0 || gz < 0 || gx >= GRID || gz >= GRID) continue;
    if (CITY.colH[gx + gz * GRID] > 0) {
      const cx = gx * BS - GOFF + 1, cz = gz * BS - GOFF + 1;
      const nx = Math.max(cx - 1, Math.min(x, cx + 1)), nz = Math.max(cz - 1, Math.min(z, cz + 1));
      const dx = x - nx, dz = z - nz;
      if (dx * dx + dz * dz < r * r) return true;
    }
  }
  return false;
}
// the tallest column near a point: a shot flying lower than this hits the wall
function wallHeightAt(x, z) {
  const gx = Math.floor((x + GOFF) / BS), gz = Math.floor((z + GOFF) / BS);
  if (gx < 0 || gz < 0 || gx >= GRID || gz >= GRID) return 0;
  return CITY.colH[gx + gz * GRID] * BS;
}
