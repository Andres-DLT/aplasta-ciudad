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
  // shaped buildings: shape(ix, iy, iz) gives the block's material there, or 0 for no block. Every column runs
  // from the ground up with no gaps, so a block always stands on the one below it.
  SHOP: { nx: 2, nz: 2, ny: 1, mat: 1, name: 'tienda' },
  ROW: { nx: 4, nz: 2, ny: 3, mat: 1, name: 'casas en hilera', shape: (ix, iy) => iy < 2 || ix % 2 === 0 ? 1 : 0 },
  APT: { nx: 3, nz: 3, ny: 5, mat: 2, name: 'departamentos' },
  LOFF: { nx: 4, nz: 4, ny: 3, mat: 2, name: 'oficinas', shape: (ix, iy, iz) => ix >= 2 && iz >= 2 ? 0 : iy >= 1 ? 3 : 2 },
  SKY: { nx: 4, nz: 4, ny: 12, mat: 3, name: 'rascacielos', shape: (ix, iy, iz) => iy < 2 ? 2 : iy < 5 ? 3 : iy < 9 ? (ix < 3 && iz < 3 ? 3 : 0) : (ix < 2 && iz < 2 ? 3 : 0) },
  CHURCH: { nx: 3, nz: 6, ny: 6, mat: 2, name: 'iglesia', shape: (ix, iy, iz) => iy < 2 ? 2 : iz === 0 && ix === 1 ? 2 : iz === 0 && iy < 3 ? 2 : 0 },
};
// [plot centre x, plot centre z, [[archetype, offset x, offset z (in blocks from the plot's corner)]...]]
// A plot is 16 x 16 (8 x 8 blocks); the roads between plots are 8 wide.
const LAYOUT = [
  [-48, 48, [['A44', 0, 0], ['H3', 5, 0], ['H3', 5, 4], ['SHOP', 1, 5]]],
  [-24, 48, [['H3', 0, 0], ['H3', 4, 4], ['SHOP', 5, 0], ['APT', 0, 5]]],
  [0, 48, [['W64', 1, 0], ['H3', 2, 5], ['SHOP', 6, 5]]],
  [24, 48, [['H3', 0, 0], ['H3', 4, 4], ['SHOP', 5, 0], ['APT', 0, 5]]],
  [48, 48, [['TOWER', 2, 2], ['SHOP', 0, 6], ['SHOP', 6, 0]]],
  [-48, 24, [['T33', 0, 0], ['A44', 4, 4], ['SHOP', 5, 0], ['APT', 0, 4]]],
  [-24, 24, [['O44', 0, 0], ['H3', 5, 0], ['ROW', 1, 5]]],
  [0, 24, [['G33', 0, 0], ['A44', 4, 4], ['SHOP', 4, 0], ['SHOP', 0, 5]]],
  [24, 24, [['H3', 0, 0], ['H3', 4, 0], ['H3', 2, 4], ['SHOP', 6, 5]]],
  [48, 24, [['W63', 1, 5]]],
  [-48, 0, [['H3', 0, 0], ['CHURCH', 4, 1], ['SHOP', 0, 5]]],
  [-24, 0, [['A44', 0, 0], ['H3', 5, 5], ['SHOP', 5, 1], ['ROW', 0, 6]]],
  [0, 0, []],
  [24, 0, [['G33T', 0, 0], ['H3', 4, 4], ['LOFF', 4, 0], ['SHOP', 0, 5]]],
  [48, 0, [['H3', 0, 0], ['H3', 4, 4], ['SKY', 4, 0]]],
  [-48, -24, [['W64', 1, 0], ['ROW', 1, 5], ['SHOP', 6, 5]]],
  [-24, -24, [['A44', 0, 0], ['H3', 5, 0], ['APT', 0, 5], ['SHOP', 5, 5]]],
  [0, -24, [['G44S', 0, 0], ['SKY', 4, 4], ['SHOP', 5, 0]]],
  [24, -24, [['H3', 0, 0], ['H3', 4, 4], ['ROW', 0, 5], ['SHOP', 5, 0]]],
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
const SHOP_TINTS = [[1.15, 0.62, 0.55], [0.62, 0.95, 0.70], [1.1, 0.95, 0.55], [0.65, 0.78, 1.15], [1.05, 0.70, 1.0]]; // small shops: painted bright
const STONE_TINTS = [[1.35, 1.30, 1.18], [1.25, 1.22, 1.15]];                                                     // the church: pale stone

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
const PLAYER_CAUSES = { punch: 1, stomp: 1, fire: 1, boom: 1, crumble: 1, ray: 1, steam: 1, lava: 1, drag: 1, charge: 1, shock: 1, ice: 1, wave: 1 };

// ---- building the city -------------------------------------------------------------------------------------
// Every city number belongs to a city (cities.js): its own buildings and monuments on the same plots and roads.
// The blocks of the city in play are rebuilt only when the city changes; the meshes are made once, big enough
// for the largest city.
const THEMES = { bahia: { key: 'bahia', layout: LAYOUT, fixed: FIXED_PLOTS_BAHIA() } };
function FIXED_PLOTS_BAHIA() { return ['48,48', '0,0', '48,24', '48,-24']; }
function themeOf(n) { return (typeof cityTheme === 'function' && cityTheme(n)) || 'bahia'; }
function layoutItems(T) {
  if (T.items) return T.items().map((it, pi) => ({ a: Object.assign({}, it.a, { key: it.a.key }), px: it.x0 + 8, pz: it.z0 + 8, ox: 0, oz: 0, pi }));   // a city drawn from its real map (cities.js)
  const layout = T.layout;
  let others = 0;
  for (const p of layout) for (const it of p[2]) if (it[0] !== 'TOWER') { const a = ARCH[it[0]]; others += a.nx * a.nz * a.ny; }
  const floors = Math.max(7, Math.min(14, Math.round(0.12 * others / 0.88 / 16))); // the port tower is about 12% of the city, 14 floors at most
  const items = [];
  layout.forEach((p, pi) => { for (const it of p[2]) {
    const a = Object.assign({}, ARCH[it[0]], { key: it[0] });
    if (it[0] === 'TOWER') a.ny = floors;
    items.push({ a, px: p[0], pz: p[1], ox: it[1], oz: it[2], pi });
  } });
  return items;
}
function colIndex(x, z) { return Math.floor((x + GOFF) / BS) + Math.floor((z + GOFF) / BS) * GRID; }
function itemCount(items) {
  const n = [0, 0, 0, 0];
  for (const it of items) { const a = it.a; for (let iy = 0; iy < a.ny; iy++) for (let iz = 0; iz < a.nz; iz++) for (let ix = 0; ix < a.nx; ix++) { const m = a.shape ? a.shape(ix, iy, iz) : a.glassFrom !== undefined && iy >= a.glassFrom ? 3 : a.mat; if (m) n[m]++; } }
  return n;
}

function buildCityOnce(scene) {
  FUEL_AT.forEach(f => { CITY.fuel.push({ x: f[0], z: f[1], hp: 3, alive: 1, boomT: -1, heat: 0, mesh: null }); });
  // one material for each of wood, brick and glass; the blocks are drawn in pieces of the map (chunkBlocks)
  CITY.scene = scene;
  CITY.mats = [null,
    ps1Mat({ mat: 1, base: [1, 1, 1], texel: 8, tintAttr: true, burnAttr: true, cut: true }),
    ps1Mat({ mat: 2, base: [0.80, 0.32, 0.25], texel: 8, tintAttr: true, burnAttr: true, cut: true }),
    ps1Mat({ mat: 3, base: [1, 1, 1], texel: 8, tintAttr: true, burnAttr: true, cut: true })];
  CITY.boxGeo = makeBoxIdx(BS, BS, BS, 2);
  buildCity(themeOf(typeof cityNum === 'number' ? cityNum : 1));
  buildGround(scene);
  initDebris(scene);
  initParticles(scene);
  CITY.built = true;
}
// the blocks of one city: its buildings stand on the plots of its layout (placeCity moves them for each number)
function buildCity(key) {
  const T = THEMES[key] || THEMES.bahia;
  CITY.theme = T.key; CITY.T = T; CITY.num = -1;
  CITY.blocks.length = 0; CITY.buildings.length = 0; CITY.count = [0, 0, 0, 0]; CITY.tower = null;
  layoutItems(T).forEach((it, id) => {
    const a = it.a;
    const b = { id, key: a.key, name: a.name, main: !!a.main, mon: !!a.mon, nx: a.nx, ny: a.ny, nz: a.nz, mat: a.mat, blocks: [], grid: new Array(a.nx * a.ny * a.nz).fill(null),
      alive: 0, total: 0, done: false, crumble: -1, lastCause: 'punch', cx: 0, cz: 0, tint: [1, 1, 1], pi: it.pi, ox0: it.ox, oz0: it.oz, hang: [], legs: 0, hangFell: false, weight: a.weight === undefined ? 1 : a.weight };
    const x0 = it.px - 8 + it.ox * BS, z0 = it.pz - 8 + it.oz * BS;
    b.cx = x0 + a.nx; b.cz = z0 + a.nz;
    for (let iy = 0; iy < a.ny; iy++) for (let iz = 0; iz < a.nz; iz++) for (let ix = 0; ix < a.nx; ix++) {
      const mat = a.shape ? a.shape(ix, iy, iz) : a.glassFrom !== undefined && iy >= a.glassFrom ? 3 : a.mat;
      if (!mat) continue;   // a shaped building: nothing here
      const bl = { x: x0 + ix * BS + 1, y: iy * BS + 1, z: z0 + iz * BS + 1, mat, ix, iy, iz, b, hp: MAT_HP[mat], alive: 1, lag: 0, burn: 0, heat: 0, seed: 0, tr: 1, tg: 1, tb: 1, shade: 1, slot: 0, col: 0,
        paint: a.paint ? a.paint(ix, iy, iz) : null };
      bl.col = colIndex(bl.x, bl.z);
      CITY.count[mat]++;
      b.blocks.push(bl); b.grid[(iy * a.nz + iz) * a.nx + ix] = bl; CITY.blocks.push(bl);
    }
    // an arch or a deck: blocks whose column does not reach the ground hang from the rest, and fall when half the legs are gone
    for (const bl of b.blocks) { if (b.grid[bl.iz * a.nx + bl.ix]) b.legs++; else b.hang.push(bl); }
    b.total = b.blocks.length;
    const topY = Math.max(...b.blocks.map(bl => bl.iy)); b.crown = b.blocks.filter(bl => bl.iy === topY);   // a monument is down when its top is
    CITY.buildings.push(b);
    if (b.main) CITY.tower = b;
  });
  CITY.total = CITY.blocks.length;
  CITY.wtotal = CITY.buildings.reduce((a, b) => a + b.total * b.weight, 0);   // what the goal counts: terrain weighs less
  CITY.chunkKey = '';
}

function buildGround(scene) {
  const groundMat = ps1Mat({ mat: 5, base: [1, 1, 1], texel: 8 });
  const ground = new THREE.Mesh(makeBox(400, 1.6, 280, 2), groundMat);
  ground.position.set(0, -0.86, -62); // its sides make the quay wall; the quay edge at z = 78
  scene.add(ground);
  const top = new THREE.Mesh(new THREE.PlaneGeometry(400, 280, 100, 70), groundMat);
  top.rotation.x = -Math.PI / 2; top.position.set(0, 0, -62); // the top at y = 0, a vertex every 4 units
  scene.add(top);
  const grassMat = ps1Mat({ mat: 6, base: [1, 1, 1], texel: 8, offset: true });
  const plaza = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), grassMat);
  plaza.rotation.x = -Math.PI / 2; plaza.position.set(0, 0.04, 0);
  scene.add(plaza); CITY.plaza = plaza;
  const seaMat = ps1Mat({ mat: 7, base: [1, 1, 1], texel: 8 });
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), seaMat);
  sea.rotation.x = -Math.PI / 2; sea.position.set(0, -1.0, 200);
  scene.add(sea);
  // the pier: planks on posts, left of where the monster rises
  const pierMat = ps1Mat({ mat: 0, base: [0.46, 0.33, 0.23], texel: 8 });
  const pier = new THREE.Mesh(makeBox(7, 0.7, 26, 2), pierMat);
  pier.position.set(-17, -0.2, 84); scene.add(pier); CITY.pier = [pier];
  for (let k = 0; k < 5; k++) for (const sx of [-1, 1]) {
    const post = new THREE.Mesh(makeBox(0.7, 4, 0.7, 2), pierMat);
    post.position.set(-17 + sx * 3.1, -2.2, 74 + k * 5.5); scene.add(post); CITY.pier.push(post);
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
function cityPlan(n) {
  const T = CITY.T || THEMES.bahia, LAY = T.layout, FIXED_PLOTS = T.fixed;
  const plan = LAY.map(p => ({ px: p[0], pz: p[1], mx: false, mz: false }));
  if (n === 1) return plan;
  let s = (n * 2654435761) | 0;
  const r = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const free = [];
  LAY.forEach((p, i) => { if (!FIXED_PLOTS.includes(p[0] + ',' + p[1])) free.push(i); });
  const spots = free.map(i => [LAY[i][0], LAY[i][1]]);
  for (let i = spots.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = spots[i]; spots[i] = spots[j]; spots[j] = t; }
  free.forEach((i, k) => { plan[i] = { px: spots[k][0], pz: spots[k][1], mx: r() < 0.5, mz: r() < 0.5 }; });
  return plan;
}
function placeCity(n) {
  if (CITY.num === n) return;
  CITY.num = n;
  if (CITY.T.items) return;   // a real map: everything stands where it stands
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
  const n = typeof cityNum === 'number' ? cityNum : 1;
  if (themeOf(n) !== CITY.theme) buildCity(themeOf(n));
  placeCity(n); reglaCity();   // reglas.js: a day with everything made of glass
  fireNeighbours();
  chunkBlocks();
  if (typeof cityGround === 'function') cityGround();   // cities.js: the real map's streets on the ground
  CITY.colH.fill(0);
  _powerClock = 0;   // the power's clock starts with the round: online, two phones count it from the same step (at night it draws numbers)
  burning.length = 0; settleList.length = 0;
  G.destroyed = 0; G.accBlocks = G.accPts = G.accFeed = G.accRage = G.accKilled = G.accGlass = G.accBuildings = 0;
  G.accX = G.accY = G.accZ = 0; G.fireClock = 0; G.shake = 0; G.freeze = 0; G.noSettle = false;
  for (const b of CITY.buildings) {
    b.alive = b.total; b.done = false; b.crumble = -1; b.lastCause = 'punch'; b.power = 2; b.powerT = 0; b.hangFell = false; b.said = false; b.led = false;
    // the city's own colours (cities.js): tint picks one for the building; plain is a wall in that colour, painted, not brick
    const own = CITY.T.tint && !(CITY.glass && b.mat === 3) ? CITY.T.tint(b, rng) : null;
    const pal = b.key === 'SHOP' && !CITY.glass ? SHOP_TINTS : b.key === 'CHURCH' ? STONE_TINTS : CITY.glass && b.mat === 3 ? CRISTAL : b.mat === 1 ? WOOD_TINTS : b.mat === 3 ? GLASS_TINTS : BRICK_TINTS;
    const pick = pal[Math.floor(rng() * pal.length)];
    b.tint = own && own.c ? own.c : pick;
    for (const bl of b.blocks) {
      const base = bl.mat === 1 ? WOOD_TINTS : bl.mat === 3 ? GLASS_TINTS : BRICK_TINTS;
      const t = bl.paint || (bl.mat === b.mat ? b.tint : base[0]);
      const sh = bl.paint ? 0.96 + 0.08 * rng() : 0.92 + 0.16 * rng();
      bl.alive = 1; bl.lag = 0; bl.hp = MAT_HP[bl.mat]; bl.burn = 0; bl.heat = 0; bl.shade = sh; bl.frozen = false;
      bl.tr = t[0] * sh; bl.tg = t[1] * sh; bl.tb = t[2] * sh; bl.seed = rng();
      // below zero the shader paints the wall in its tint: down to -0.5 with windows, below that smooth stone
      if (bl.paint) bl.seed = bl.paint[3] ? -(0.05 + 0.4 * bl.seed) : -(0.55 + 0.4 * bl.seed);
      else if (own && own.plain && bl.mat === b.mat) bl.seed = -(0.05 + 0.4 * bl.seed);
      CITY.colH[bl.col]++;
    }
  }
  occRebuild();
  for (const bl of CITY.blocks) writeBlock(bl);
  const FA = CITY.T.fuel || FUEL_AT;   // a real map puts its fuel tanks where it has room for them
  CITY.fuel.forEach((f, i) => { const p = FA[i] || FUEL_AT[i]; f.x = p[0]; f.z = p[1]; if (f.mesh) { f.mesh.position.x = f.x; f.mesh.position.z = f.z; } });
  for (const f of CITY.fuel) { f.hp = 3; f.alive = 1; f.boomT = -1; f.heat = 0; f.mesh.visible = true; fuelCells(f, 1); }
  clearDebris(); clearParticles();
}
function fuelCells(f, d) { // a tank blocks the ground under it like a one-block building
  for (const dx of [-1, 1]) for (const dz of [-1, 1]) {
    const i = colIndex(f.x + dx, f.z + dz);
    CITY.colH[i] = Math.max(0, Math.min(250, CITY.colH[i] + d));
  }
}
// ---- drawing the blocks ---------------------------------------------------------------------------------------
// The map is cut in squares of CH units, and each square draws its wood, its brick and its glass as one instanced
// mesh, so the GPU skips the squares the camera can't see. Inside a square only the blocks that can be seen are drawn:
// alive, and with at least one face open to the air (a block walled in on all sides is skipped until a neighbour
// goes). The drawn ones sit at the front of the square's list and the mesh draws that many; a change sends the GPU
// only the part of the list that changed. None of this touches the game's numbers: it is the drawing alone.
const CH = 34, CHN = Math.ceil(2 * GOFF / CH), OH = 64;
const OCC = new Uint8Array(GRID * GRID * OH);   // 1 where a living block stands: x, z by the block grid, y by floors
function occAt(gx, gy, gz) { return gx < 0 || gz < 0 || gx >= GRID || gz >= GRID || gy >= OH ? 0 : OCC[(gy * GRID + gz) * GRID + gx]; }
function occIdx(bl) { return (((bl.y - 1) / BS) * GRID + (bl.z - 1 + GOFF) / BS) * GRID + (bl.x - 1 + GOFF) / BS; }
function occRebuild() {
  OCC.fill(0);
  for (const bl of CITY.blocks) if (bl.alive && bl.y < OH * BS) OCC[occIdx(bl)] = 1;
}
function buried(bl) {
  const gx = (bl.x - 1 + GOFF) / BS, gz = (bl.z - 1 + GOFF) / BS, gy = (bl.y - 1) / BS;
  return occAt(gx + 1, gy, gz) && occAt(gx - 1, gy, gz) && occAt(gx, gy, gz + 1) && occAt(gx, gy, gz - 1) && occAt(gx, gy + 1, gz) && (gy === 0 || occAt(gx, gy - 1, gz));
}
// a block is gone: it no longer walls in its neighbours, so the ones beside it may now show
function occFree(bl) {
  if (bl.y >= OH * BS) return;
  OCC[occIdx(bl)] = 0;
  const gx = (bl.x - 1 + GOFF) / BS, gz = (bl.z - 1 + GOFF) / BS, gy = (bl.y - 1) / BS;
  for (const d of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0]]) {
    if (!occAt(gx + d[0], gy + d[1], gz + d[2])) continue;
    const n = OCC_BL.get(((gy + d[1]) * GRID + gz + d[2]) * GRID + gx + d[0]);
    if (n && n.alive && n.ch && n.slot >= n.ch.n) touchBlock(n);
  }
}
const OCC_BL = new Map();   // the block at each place of the grid, to find a neighbour
function chunkBlocks() {
  const key = CITY.theme + ':' + (CITY.T.items ? '' : CITY.num) + (CITY.glass ? ':v' : '');
  if (CITY.chunkKey === key || !CITY.mats) return;
  CITY.chunkKey = key;
  for (const ch of CITY.chunks || []) { CITY.scene.remove(ch.mesh); ch.mesh.geometry.dispose(); ch.mesh.dispose(); }
  CITY.chunks = [];
  OCC_BL.clear();
  const byKey = new Map();
  for (const bl of CITY.blocks) {
    if (bl.y < OH * BS) OCC_BL.set(occIdx(bl), bl);
    const cx = Math.max(0, Math.min(CHN - 1, Math.floor((bl.x + GOFF) / CH))), cz = Math.max(0, Math.min(CHN - 1, Math.floor((bl.z + GOFF) / CH)));
    const k = (bl.mat * CHN + cz) * CHN + cx;
    let ch = byKey.get(k);
    if (!ch) { ch = { mat: bl.mat, list: [], n: 0, lo: 1e9, hi: -1, min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9], mesh: null }; byKey.set(k, ch); CITY.chunks.push(ch); }
    bl.ch = ch; bl.slot = ch.list.length; ch.list.push(bl);
    const p = [bl.x, bl.y, bl.z];
    for (let i = 0; i < 3; i++) { ch.min[i] = Math.min(ch.min[i], p[i] - 1.5); ch.max[i] = Math.max(ch.max[i], p[i] + 1.5); }
  }
  for (const ch of CITY.chunks) {
    const mesh = makeInstanced(CITY.boxGeo.clone(), CITY.mats[ch.mat], ch.list.length, { tint: true, burn: true });
    const box = new THREE.Box3(new THREE.Vector3(ch.min[0], ch.min[1], ch.min[2]), new THREE.Vector3(ch.max[0], ch.max[1], ch.max[2]));
    mesh.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
    mesh.boundingBox = box;
    mesh.frustumCulled = true;
    mesh.count = 0; mesh.visible = false;
    ch.mesh = mesh;
    CITY.scene.add(mesh);
  }
}
function chPut(ch, bl, j) { ch.list[j] = bl; bl.slot = j; }
function chWrite(ch, bl) {
  const mesh = ch.mesh, i = bl.slot, a = mesh.instanceMatrix.array, o = i * 16;
  a[o] = 1; a[o + 5] = 1; a[o + 10] = 1; a[o + 12] = bl.x; a[o + 13] = bl.y; a[o + 14] = bl.z; a[o + 15] = 1;
  const t = mesh.geometry.attributes.aTint.array, k = i * 4;
  t[k] = bl.tr; t[k + 1] = bl.tg; t[k + 2] = bl.tb; t[k + 3] = bl.seed;
  // aBurn: 1 burning; below zero the building's power is failing (-0.5, the windows flicker) or gone (-1, dark)
  const pw = bl.b.power;
  mesh.geometry.attributes.aBurn.array[i] = bl.burn > 0 ? 1 : pw === 0 ? -1 : pw === 1 ? -0.5 : 0;
  if (i < ch.lo) ch.lo = i;
  if (i > ch.hi) ch.hi = i;
}
function writeBlock(bl) {
  const ch = bl.ch;
  if (!ch) return;
  const want = (bl.alive || bl.lag > 0) && !buried(bl), shown = bl.slot < ch.n;   // a block that lost its support stands drawn until its floor's turn (lagStep)
  if (want && !shown) {   // to the end of the drawn part
    const j = ch.n, other = ch.list[j];
    chPut(ch, other, bl.slot); chPut(ch, bl, j); ch.n++;
  } else if (!want && shown) {   // the last drawn one takes its place
    const j = ch.n - 1, other = ch.list[j];
    chPut(ch, other, bl.slot); chPut(ch, bl, j); ch.n--;
    if (other !== bl) chWrite(ch, other);
  }
  if (want) chWrite(ch, bl);
  ch.cnt = true;
}
function touchBlock(bl) { writeBlock(bl); }

// ---- breaking blocks ---------------------------------------------------------------------------------
function blockPoints(bl) { return bl.mat === 2 ? tune.pointsBrick : bl.mat === 3 ? tune.pointsGlass : tune.pointsWood; }

// dx, dz: the way it is thrown; sp: how hard; hold: seconds it hangs before it falls
function killBlock(bl, cause, dx, dz, sp, hold) {
  if (!bl.alive) return;
  bl.alive = 0; bl.burn = 0; bl.heat = 0; bl.frozen = false;
  const b = bl.b;
  b.alive--; b.lastCause = cause === 'fall' ? G.curCause : cause;
  CITY.colH[bl.col]--;
  const sinks = cause === 'fall' || cause === 'crumble';   // it lost what held it: it comes down with its floor, not thrown
  if (sinks) { bl.lag = Math.max(0.02, cause === 'crumble' ? 0.04 + floorLag(bl.iy) * 0.85 + floorJit(b, bl.iy) : hold || 0); bl.ldx = dx || 0; bl.ldz = dz || 0; LAGQ.push(bl); }
  touchBlock(bl);
  occFree(bl);
  G.destroyed += b.weight;   // terrain (a real map's hill) counts for less than a building
  const c = cause === 'fall' ? G.curCause : cause;
  if (PLAYER_CAUSES[c]) {
    const pts = blockPoints(bl) * b.weight;   // a hill's rock is worth as little as it counts
    G.accBlocks++; G.accPts += pts; G.accFeed += c === 'fire' || c === 'crumble' ? pts * 0.5 : pts;   // the combo: what falls by itself counts half (emocion.js)
    if (c === 'punch' || c === 'stomp') G.accRage++;
  }
  G.accKilled++;
  G.accX += bl.x; G.accY += bl.y; G.accZ += bl.z;
  if (bl.mat === 3) G.accGlass++;
  if (!sinks) spawnDebris(bl, c, dx, dz, sp, hold || 0);
  if (!G.noSettle) settleList.push(bl);
  if (b.power === 2) cutPower(b);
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
      if (!bl) break;   // the top of a shaped building's column
      if (!bl.alive) { if (gapY < 0) gapY = iy; }
      else if (gapY >= 0) killBlock(bl, 'fall', 0, 0, 0, floorLag(iy - gapY) + floorJit(b, iy));   // floor after floor, from the break up
    }
    if (b.hang.length && !b.hangFell) {   // an arch, a deck, the arms of a statue: down when half its legs are gone
      let up = 0;
      for (const bl of b.blocks) if (bl.alive && b.grid[bl.iz * b.nx + bl.ix]) up++;
      if (up <= b.legs * 0.5) { b.hangFell = true; for (const bl of b.hang) if (bl.alive) killBlock(bl, 'fall', 0, 0, 0, 0.08 + floorLag(bl.iy) * 0.6 + floorJit(b, bl.iy) * 3); }
    }
  }
  G.noSettle = false;
}

function darken(bl, f) { bl.shade *= f; bl.tr *= f; bl.tg *= f; bl.tb *= f; touchBlock(bl); }

// A hit on every block inside a sphere (or, for a stomp, a disc on the ground that reaches up to maxY).
// o: cause, dx/dz (thrown that way), speed, radial (throw away from the centre), maxY, disc
function hitBlocks(cx, cy, cz, r, dmg, o) {
  G.curCause = o.cause; dmg *= brittle();   // emocion.js: twice as much in the last stretch
  const r2 = r * r;
  let killed = 0, hurt = 0;
  for (const bl of CITY.blocks) {
    if (!bl.alive) continue;
    const dx = bl.x - cx, dz = bl.z - cz;
    let d2;
    if (o.disc) { if (bl.y > o.maxY) continue; d2 = dx * dx + dz * dz; }
    else { const dy = bl.y - cy; d2 = dx * dx + dy * dy + dz * dz; }
    if (d2 > r2) continue;
    bl.hp -= bl.frozen ? 99 : dmg;   // a frozen block shatters at any blow
    if (bl.hp <= 0) {
      if (bl.frozen) { G.accGlass++; for (let k = 0; k < 2; k++) fx('glint', bl.x, bl.y, bl.z, vspread(8), vrand(3, 8), vspread(8), 0.7, 0.5, 0.3, 0.7, 0.9, 1.0); }
      let tx = o.dx || 0, tz = o.dz || 0;
      if (o.radial) { const d = Math.sqrt(dx * dx + dz * dz) || 1; tx = tx * 0.4 + dx / d; tz = tz * 0.4 + dz / d; }
      killBlock(bl, o.cause, tx, tz, (o.speed || 10) * (0.6 + 0.8 * vrng()), 0);
      killed++;
    } else { darken(bl, 0.78); hurt++; if (bl.mat === 2 && vrng() < 0.4) puffDust(bl.x, bl.y, bl.z, 0.6); }
  }
  if (o.cause === 'punch' && HX.rule === 'fuego') reglaPunch(cx, cy, cz, r);   // reglas.js
  if (killed || o.settle !== false) settleColumns();
  if ((o.disc || cy - r < 3) && typeof streetHit === 'function') streetHit(cx, cz, r, PLAYER_CAUSES[o.cause] ? o.cause : 'army');
  return killed + hurt * 0;
}

// ---- fire --------------------------------------------------------------------------------------------------
// Wood catches at once and passes it on far. The real cities have next to none: there it is brick that catches, once the
// monster's own fire has heated it for a moment (inside: game.js breath). It burns from within, and climbs the building.
function ignite(bl, inside) {
  if (!bl.alive || (bl.mat !== 1 && !inside) || bl.burn > 0 || bl.frozen) return false;
  bl.burn = (bl.mat === 1 ? tune.burnTime : tune.burnInside) * (0.75 + 0.5 * rng());
  burning.push(bl); touchBlock(bl);
  return true;
}
function climbFire(s) { // half a second of a brick or glass block burning: up to the floor above, or to the room next door
  const b = s.b, at = (x, y, z) => x < 0 || z < 0 || x >= b.nx || z >= b.nz || y >= b.ny ? null : b.grid[(y * b.nz + z) * b.nx + x];
  const up = at(s.ix, s.iy + 1, s.iz), k = Math.floor(rng() * 4), side = at(s.ix + (k === 0 ? 1 : k === 1 ? -1 : 0), s.iy, s.iz + (k === 2 ? 1 : k === 3 ? -1 : 0));
  if (up && rng() < tune.climbChance) ignite(up, true);
  if (side && rng() < tune.climbChance * 0.6) ignite(side, true);
}
function updateFire(dt) {
  // each burning block counts down, then falls in pieces
  for (let k = burning.length - 1; k >= 0; k--) {
    const bl = burning[k];
    if (!bl.alive || bl.frozen) { burning.splice(k, 1); continue; }   // frost puts it out
    bl.burn -= dt;
    if (bl.burn <= 0) { burning.splice(k, 1); G.curCause = 'fire'; killBlock(bl, 'fire', 0, 0, 0, 0.05 + vrng() * 0.3); }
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
    for (let k = 0, n = burning.length; k < n; k++) if (burning[k].mat !== 1) climbFire(burning[k]);
    fireJump();
    if (burning.length) {
      const R3 = R2 * 6;
      for (let n = 0; n < 2; n++) { // an ember: a random wooden block within reach of a burning one, more than a step away
        const s = burning[Math.floor(rng() * burning.length)];
        if (rng() >= 0.5) continue;
        for (let tries = 0; tries < 24; tries++) {
          const t = CITY.blocks[Math.floor(rng() * CITY.blocks.length)];
          if (!t.alive || t.mat !== 1 || t.burn > 0) continue;
          const dx = s.x - t.x, dz = s.z - t.z;
          if (dx * dx + dz * dz < R3) { ignite(t); fx('ember', s.x, s.y + 2, s.z, (t.x - s.x) * 1.5, 7, (t.z - s.z) * 1.5, 0.9, 0.45, 0.3); break; }
        }
      }
    }
  }
}

// ---- fire between buildings: a burning building heats the ones across the street, until one catches ---------------
// Each building knows its neighbours within a street's width (jumpRadius) once the city is placed. Every half second
// each burning block warms the neighbours of its building, more the closer it is; a building that has taken enough
// heat catches on the wall that faces the fire, at the height the fire reaches, and burns up from there (climbFire).
// Rain and snow slow it down, the desert wind feeds it, the surprise's storm nearly puts it out. Terrain and ruins
// (weight < 1) never catch this way. Everything here takes rng() in a fixed order: online, both phones burn alike.
function fireNeighbours() {
  const B = CITY.buildings, R = tune.jumpRadius;
  for (const b of B) { b.warm = 0; b.wx = b.wy = b.wz = 0; b.near = []; }
  for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) {
    const a = B[i], c = B[j];
    const gx = Math.max(0, Math.abs(a.cx - c.cx) - a.nx - c.nx), gz = Math.max(0, Math.abs(a.cz - c.cz) - a.nz - c.nz);
    if (gx * gx + gz * gz >= R * R) continue;
    if (c.weight >= 1) a.near.push(c);
    if (a.weight >= 1) c.near.push(a);
  }
}
// how readily fire jumps in this city now: the weather of each city is the same on both phones (clima.js CLIMA)
function fireDamp() {
  const C = typeof CLIMA !== 'undefined' ? CLIMA[CITY.theme] : null, w = C ? C.wx : null;
  let k = w ? (1 - 0.5 * w[0] - 0.35 * w[1]) * (1 + 0.3 * w[2]) : 1;
  if (typeof HX !== 'undefined' && (HX.ev && HX.ev.id === 'tormenta' && HX.ev.st === 1 || HX.rule === 'rayos')) k *= 0.35;
  return Math.max(0.2, k);
}
function fireJump() {
  const R = tune.jumpRadius, k = tune.jumpHeat * fireDamp();
  if (k > 0) for (let i = 0, n = burning.length; i < n; i++) {
    const s = burning[i], near = s.b.near;
    if (!near || !near.length) continue;
    for (const c of near) {
      if (c.alive <= 0) continue;
      const dx = Math.max(0, Math.abs(s.x - c.cx) - c.nx), dz = Math.max(0, Math.abs(s.z - c.cz) - c.nz), d2 = dx * dx + dz * dz;
      if (d2 >= R * R) continue;
      const h = k * (1 - Math.sqrt(d2) / R);
      c.warm += h; c.wx += s.x * h; c.wy += s.y * h; c.wz += s.z * h;
    }
  }
  let caught = 0;
  for (const c of CITY.buildings) {   // in the city's own order: the same on both phones
    if (c.warm <= 0) continue;
    if (c.warm >= 1 && caught < tune.jumpMax && c.alive > 0 && catchFrom(c)) { caught++; c.warm = 0.25 * rng(); c.wx = c.wy = c.wz = 0; continue; }
    if (c.warm < 0.002) { c.warm = 0; c.wx = c.wy = c.wz = 0; continue; }
    c.warm *= 0.85; c.wx *= 0.85; c.wy *= 0.85; c.wz *= 0.85;
  }
}
// the block of c nearest the heat that reached it catches, and an ember shows where it came from
function catchFrom(c) {
  const hx = c.wx / c.warm, hy = c.wy / c.warm, hz = c.wz / c.warm;
  let best = null, bd = 1e9;
  for (const bl of c.blocks) {
    if (!bl.alive || bl.burn > 0 || bl.frozen) continue;
    const dx = bl.x - hx, dy = (bl.y - hy) * 1.6, dz = bl.z - hz, d = dx * dx + dy * dy + dz * dz;
    if (d < bd) { bd = d; best = bl; }
  }
  if (!best || !ignite(best, true)) return false;
  fx('ember', hx, hy + 1, hz, (best.x - hx) * 1.2, 6, (best.z - hz) * 1.2, 0.9, 0.5, 0.3);
  fx('fire', best.x, best.y + 0.5, best.z, 0, 2.5, 0, 0.7, 1.0, 1.6);
  return true;
}

// ---- debris and rubble --------------------------------------------------------------------------------------
// Pieces of anything that breaks: thrown, they fall, bounce and stay on the ground as rubble. A big piece that lands hard
// breaks in two or three that bounce off; they pile up where they land (RUB), and roll off a pile that is already high.
// None of it is part of the game's numbers, but its random numbers are vrng(): the same on both phones of a room.
const DN = 3400;
const DB = {
  x: new Float32Array(DN), y: new Float32Array(DN), z: new Float32Array(DN),
  vx: new Float32Array(DN), vy: new Float32Array(DN), vz: new Float32Array(DN),
  rx: new Float32Array(DN), ry: new Float32Array(DN), rz: new Float32Array(DN),
  vrx: new Float32Array(DN), vry: new Float32Array(DN), vrz: new Float32Array(DN),
  sz: new Float32Array(DN), hold: new Float32Array(DN), bounce: new Uint8Array(DN), st: new Uint8Array(DN), flat: new Float32Array(DN),
  pk: new Int32Array(DN), pa: new Float32Array(DN),   // the heap a settled piece added to, and how much
  next: 0, mesh: null, dirty: true, moving: 0, thud: 0,
};
const RUB = new Float32Array(GRID * GRID);   // how high the rubble lies on each square of the block grid
const RUB_MAX = 2.6, RUB_SLIDE = 1.5, SPLIT_MAX = 36, SPLIT_BUSY = 1100;
function rubCell(x, z) {
  const gx = Math.floor((x + GOFF) / BS), gz = Math.floor((z + GOFF) / BS);
  return gx < 0 || gz < 0 || gx >= GRID || gz >= GRID ? -1 : gz * GRID + gx;
}
const _dm = new THREE.Object3D();
function initDebris(scene) {
  const mat = ps1Mat({ mat: 13, base: [1, 1, 1], texel: 6, tintAttr: true });
  DB.mesh = makeInstanced(makeBox(1, 1, 1, 1), mat, DN, { tint: true });
  DB.mesh.count = DN;
  scene.add(DB.mesh);
}
function clearDebris() {
  DB.st.fill(0); DB.next = 0; DB.pk.fill(-1); DB.moving = 0; DB.thud = 0; RUB.fill(0);
  for (const bl of LAGQ) bl.lag = 0;
  LAGQ.length = 0;
  const a = DB.mesh.instanceMatrix.array;
  for (let i = 0; i < DN; i++) { const o = i * 16; a.fill(0, o, o + 16); a[o + 15] = 1; }
  DB.mesh.instanceMatrix.needsUpdate = true; DB.dirty = true;
}
function debSlot() {
  for (let k = 0; k < DN; k++) { const i = (DB.next + k) % DN; if (DB.st[i] === 0) { DB.next = (i + 1) % DN; return i; } }
  const i = DB.next; DB.next = (i + 1) % DN; // everything is busy: the oldest goes, and the heap it lay on with it
  if (DB.st[i] === 3 && DB.pk[i] >= 0) RUB[DB.pk[i]] = Math.max(0, RUB[DB.pk[i]] - DB.pa[i]);
  DB.pk[i] = -1;
  return i;
}
// a piece of anything: position, throw, size, tint, how long it hangs
function spawnPiece(x, y, z, vx, vy, vz, size, tr, tg, tb, hold) {
  const i = debSlot();
  DB.x[i] = x; DB.y[i] = y; DB.z[i] = z; DB.vx[i] = vx; DB.vy[i] = vy; DB.vz[i] = vz;
  DB.rx[i] = vrng() * 6.28; DB.ry[i] = vrng() * 6.28; DB.rz[i] = vrng() * 6.28;
  DB.vrx[i] = vspread(6); DB.vry[i] = vspread(6); DB.vrz[i] = vspread(6);
  DB.sz[i] = size; DB.hold[i] = hold; DB.bounce[i] = 0; DB.flat[i] = 1; DB.st[i] = hold > 0 ? 1 : 2; DB.pk[i] = -1;
  const t = DB.mesh.geometry.attributes.aTint.array, k = i * 4;
  t[k] = tr; t[k + 1] = tg; t[k + 2] = tb; t[k + 3] = vrng();
  DB.mesh.geometry.attributes.aTint.needsUpdate = true;
  DB.dirty = true;
  return i;
}
function spawnDebris(bl, c, dx, dz, sp, hold) {
  let vx, vy, vz;
  const r = vrng();
  if (c === 'punch') { vx = dx * sp + vspread(2.5); vz = dz * sp + vspread(2.5); vy = 4 + r * 9; }
  else if (c === 'stomp') { vx = dx * sp * 0.9; vz = dz * sp * 0.9; vy = 6 + r * 8; }
  else if (c === 'boom' || c === 'shell') { vx = dx * sp * 1.3; vz = dz * sp * 1.3; vy = 9 + r * 10; }
  else if (c === 'drag') { vx = dx * sp; vz = dz * sp; vy = 5 + r * 6; }
  else if (c === 'wave') { vx = dx * sp + vspread(1.5); vz = dz * sp + vspread(1.5); vy = 1.5 + r * 2.5; }   // agua.js: the water knocks it inward, low
  else if (c === 'steam' || c === 'lava') { vx = dx * sp * 0.6 + vspread(2); vz = dz * sp * 0.6 + vspread(2); vy = 2 + r * 4; }
  else { vx = vspread(1.5); vz = vspread(1.5); vy = r * 2; }
  let tr = bl.tr * 0.85, tg = bl.tg * 0.85, tb = bl.tb * 0.85;
  if (bl.mat === 3) { tr = 0.62; tg = 0.85; tb = 0.98; }
  spawnPiece(bl.x, bl.y, bl.z, vx, vy, vz, 1.55 + vrng() * 0.5, tr, tg, tb, hold);
  if (bl.mat === 3) { // glass: glints that catch the light, a shard or two
    for (let k = 0; k < 3; k++) fx('glint', bl.x, bl.y, bl.z, vspread(6) + dx * sp * 0.5, vrand(3, 12), vspread(6) + dz * sp * 0.5, vrand(0.6, 1.1), 0.42, 0.25);
    if (vrng() < 0.6) fx('chip', bl.x, bl.y, bl.z, vspread(5) + dx * sp * 0.4, vrand(4, 10), vspread(5) + dz * sp * 0.4, 1.2, 0.4, 0.4, 0.62, 0.86, 1.0);
  } else if (c === 'punch' || c === 'stomp' || c === 'boom' || c === 'shell' || c === 'drag') {
    if (vrng() < 0.5) puffDust(bl.x, bl.y, bl.z, 1);
    if (vrng() < 0.35) fx('chip', bl.x, bl.y, bl.z, vx * 0.8 + vspread(3), vy + 2, vz * 0.8 + vspread(3), 1.1, 0.35, 0.35, tr, tg, tb);
  } else if (vrng() < 0.15) puffDust(bl.x, bl.y, bl.z, 0.7);
}

// ---- floors that come down ----------------------------------------------------------------------------------------
// What loses its support (settleColumns, a building that crumbles) is already gone for the game, but it is still drawn
// standing (writeBlock) until its turn: the floor just above the break first, then the next one, and so on, quicker the
// taller the tower. Each block of a floor waits the same, so the floor comes down whole, spills a little out of its
// building, the higher the further, and leans as it falls; on the ground it breaks (updateDebris).
const LAGQ = [];
function floorLag(k) { return 0.08 + k * 0.1 / (1 + k * 0.09); }   // the k-th floor above the break: 0.17 s, 0.43 s at 5, 0.61 s at 10, under 1 s at 50
function floorJit(b, iy) { return (((Math.imul(b.id + 1, 73856093) ^ Math.imul(iy + 1, 19349663)) >>> 0) % 1000) * 0.00004; }   // 0..0.04, the same for a whole floor
function lagStep(dt) {
  let j = 0;
  for (let k = 0; k < LAGQ.length; k++) {
    const bl = LAGQ[k];
    if (bl.alive) { bl.lag = 0; continue; }   // a new round stood it up again
    bl.lag -= dt;
    if (bl.lag > 0) { LAGQ[j++] = bl; continue; }
    bl.lag = 0; touchBlock(bl); dropBlock(bl);
  }
  LAGQ.length = j;
}
function dropBlock(bl) {
  const b = bl.b, ox = bl.x - b.cx, oz = bl.z - b.cz, d = Math.sqrt(ox * ox + oz * oz) || 1, ux = ox / d, uz = oz / d;
  const out = 0.4 + bl.iy * 0.07, lean = 0.5 + floorJit(b, bl.iy) * 25;   // the whole floor leans the same, away from the middle
  let tr = bl.tr * 0.95, tg = bl.tg * 0.95, tb = bl.tb * 0.95;
  if (bl.mat === 3) { tr = 0.42; tg = 0.58; tb = 0.76; }   // dark like the standing glass; its broken bits are pale (splitPiece)
  const i = spawnPiece(bl.x, bl.y, bl.z, ux * out + bl.ldx * 1.4, -1.5, uz * out + bl.ldz * 1.4, 1.94, tr, tg, tb, 0);
  DB.rx[i] = 0; DB.ry[i] = 0; DB.rz[i] = 0;   // it starts as it stood
  DB.vrx[i] = uz * lean + vspread(0.25); DB.vry[i] = vspread(0.3); DB.vrz[i] = -ux * lean + vspread(0.25);
  if (bl.mat === 3 && vrng() < 0.35) fx('glint', bl.x, bl.y, bl.z, vspread(5), vrand(2, 7), vspread(5), vrand(0.6, 1.0), 0.42, 0.25);
}
// a piece that lands hard breaks: it keeps most of itself and throws two or three smaller ones that bounce off
function splitPiece(i, base, vy) {
  const s = DB.sz[i], t = DB.mesh.geometry.attributes.aTint.array, k = i * 4, glass = t[k + 2] > t[k] * 1.5;
  const tr = glass ? 0.62 : t[k] * 0.92, tg = glass ? 0.85 : t[k + 1] * 0.92, tb = glass ? 0.98 : t[k + 2] * 0.92;
  const n = s > 2.1 ? 3 : 2, up = -vy;
  for (let m = 0; m < n; m++) {
    const c = spawnPiece(DB.x[i] + vspread(s * 0.3), base + s * 0.4, DB.z[i] + vspread(s * 0.3), DB.vx[i] * 0.5 + vspread(6.5), up * vrand(0.25, 0.45), DB.vz[i] * 0.5 + vspread(6.5), s * vrand(0.28, 0.42), tr, tg, tb, 0);
    DB.bounce[c] = 1;
  }
  DB.sz[i] = s * 0.72; DB.vy[i] = up * 0.22; DB.vx[i] *= 0.5; DB.vz[i] *= 0.5; DB.bounce[i] = 1;
  DB.vrx[i] = vspread(4); DB.vry[i] = vspread(3); DB.vrz[i] = vspread(4);
  if (vrng() < 0.5) puffDust(DB.x[i], base + 0.6, DB.z[i], 0.8 + s * 0.2);
  if (DB.thud <= 0 && s > 1.6) { DB.thud = 0.16; sfxAt('crash', Math.min(0.55, 0.2 + s * 0.12), DB.x[i], DB.z[i]); }   // a floor hits the ground
}
function settlePiece(i, cell, base) {
  DB.st[i] = 3; DB.flat[i] = 0.6; DB.rx[i] = Math.round(DB.rx[i] / 1.5708) * 1.5708; DB.rz[i] = Math.round(DB.rz[i] / 1.5708) * 1.5708;
  DB.y[i] = base + DB.sz[i] * 0.3;
  DB.pk[i] = -1;
  if (cell >= 0) {
    const s = DB.sz[i], a = Math.min(RUB_MAX - RUB[cell], s * s * s * 0.11);
    if (a > 0) { RUB[cell] += a; DB.pk[i] = cell; DB.pa[i] = a; }
  }
  writeDebris(i);
}
function updateDebris(dt) {
  lagStep(dt);
  const GR = 30 * gravK();   // reglas.js
  const busy = DB.moving > SPLIT_BUSY;
  let splits = 0, moving = 0;
  DB.thud -= dt;
  for (let i = 0; i < DN; i++) {
    const s = DB.st[i];
    if (s === 0 || s >= 3) continue;   // 4: afloat (agua.js moves it)
    if (s === 1) { DB.hold[i] -= dt; if (DB.hold[i] <= 0) DB.st[i] = 2; continue; }
    moving++;
    DB.vy[i] -= GR * dt;
    DB.x[i] += DB.vx[i] * dt; DB.y[i] += DB.vy[i] * dt; DB.z[i] += DB.vz[i] * dt;
    DB.rx[i] += DB.vrx[i] * dt; DB.ry[i] += DB.vry[i] * dt; DB.rz[i] += DB.vrz[i] * dt;
    const cell = rubCell(DB.x[i], DB.z[i]), base = cell >= 0 ? RUB[cell] : 0, floor = base + DB.sz[i] * 0.34;
    if (DB.y[i] >= floor) continue;
    DB.y[i] = floor;
    if (DB.z[i] > 80) { DB.st[i] = 0; hideDebris(i); continue; } // fell in the sea
    const vy = DB.vy[i];
    if (vy < -6 && DB.sz[i] >= 1.15 && DB.bounce[i] === 0 && !busy && splits < SPLIT_MAX) { splitPiece(i, base, vy); splits++; }
    else if (vy < -4.5 && DB.bounce[i] < 3) {
      DB.vy[i] = -vy * (DB.sz[i] < 1 ? 0.42 : 0.3); DB.vx[i] *= 0.62; DB.vz[i] *= 0.62; DB.bounce[i]++;
      DB.vrx[i] = DB.vrx[i] * 0.5 + vspread(2); DB.vrz[i] = DB.vrz[i] * 0.5 + vspread(2);
      if (vrng() < 0.3) puffDust(DB.x[i], base + 0.5, DB.z[i], 0.7);
    } else if (base > RUB_SLIDE && DB.bounce[i] < 6) {   // the heap is high here: it rolls off
      DB.vx[i] = vspread(3.5); DB.vz[i] = vspread(3.5); DB.vy[i] = 2.2; DB.bounce[i]++;
    } else settlePiece(i, cell, base);
  }
  DB.moving = moving;
  if (typeof phyStep === 'function') phyStep(dt);   // fisica.js: the pieces knock into each other, pile up and bounce off walls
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

// ---- the blocks' buffers, once per drawing -----------------------------------------------------------------------------
// a part of a buffer to send the GPU. A mesh out of view sends nothing, so its parts pile up until it is drawn
// (three.js sends them then, merged); past a few, the whole buffer goes instead.
function addRange(at, start, count) {
  if (at.updateRanges.length > 24) { at.clearUpdateRanges(); at.addUpdateRange(0, at.array.length); }
  else at.addUpdateRange(start, count);
  at.needsUpdate = true;
}
// the cutaway: in play, the city does not hide the monster. Its walls between the camera and the monster's chest are
// not drawn (ps1.js, CUTAWAY), so tall buildings never fill the picture when the camera passes behind them
function cityCut(on, m) {
  const U = SHARED.uCutR;
  if (!on || !m || typeof camera === 'undefined' || !camera) { U.value = 0; return; }
  SHARED.uCutA.value.copy(camera.position);
  SHARED.uCutB.value.set(m.x, (m.y || 0) + 8, m.z);
  U.value = 6;
}
function syncBlocks() {
  for (const ch of CITY.chunks || []) {
    const mesh = ch.mesh;
    if (ch.hi >= ch.lo) {
      const n = ch.hi - ch.lo + 1, ats = [[mesh.instanceMatrix, 16], [mesh.geometry.attributes.aTint, 4], [mesh.geometry.attributes.aBurn, 1]];
      for (const [at, w] of ats) addRange(at, ch.lo * w, n * w);
      ch.lo = 1e9; ch.hi = -1;
    }
    if (ch.cnt) { mesh.count = ch.n; mesh.visible = ch.n > 0; ch.cnt = false; }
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

// ---- the power: a building that is hit loses its lights (they flicker, then go dark); at night, as the city
// falls, whole blocks lose power one after another -------------------------------------------------------------------
function setPower(b, p) {
  if (b.power === p) return;
  b.power = p;
  for (const bl of b.blocks) if (bl.alive) touchBlock(bl);
}
function cutPower(b) {
  b.power = 1; b.powerT = 0.5 + vrng() * 0.6;
  for (const bl of b.blocks) if (bl.alive) touchBlock(bl);
}
let _powerClock = 0;
function updatePower(dt) {
  for (const b of CITY.buildings) {
    if (b.power !== 1) continue;
    b.powerT -= dt;
    if (b.powerT <= 0) {
      setPower(b, 0);
      if (b.alive > 0 && SHARED.uNight.value > 0.3) { // a transformer pops on the roof as the lights die
        const top = b.ny * BS;
        fxSparks(b.cx, top, b.cz, 6, 9, 'glint');
        fx('flash', b.cx, top, b.cz, 0, 0, 0, 0.1, 1, 2.4, 0.6, 0.85, 1.0);
      }
    }
  }
  _powerClock += dt;
  if (_powerClock < 1.2) return;
  _powerClock = 0;
  const night = SHARED.uNight.value, lost = G.destroyed / Math.max(1, CITY.total);
  if (night < 0.35 || vrng() > lost * 1.6) return;
  const on = CITY.buildings.filter(b => b.power === 2 && b.alive > 0);
  if (on.length) cutPower(on[Math.floor(vrng() * on.length)]);
}

// ---- street lamps along the roads: lit at night, knocked over by the monster -------------------------------------------
const LAMPS = { list: [], posts: null, heads: null };
const LAMP_MAX = 240;
function gridLamps() {
  const L = [];
  const add = (x, z) => L.push({ x, z, ok: true, i: L.length });
  // along each road running north-south, then each running east-west, midway between crossings, on alternate kerbs
  for (const rx of [-60, -36, -12, 12, 36, 60]) for (const z of [-24, 0, 24, 48, 72]) add(rx + ((z / 24) & 1 ? 3.4 : -3.4), z);
  for (const rz of [-36, -12, 12, 36, 60]) for (const x of [-48, -24, 0, 24, 48]) add(x, rz + ((x / 24) & 1 ? 3.4 : -3.4));
  return L;
}
// a real map (cities.js) puts its street lamps along its own streets
function layoutLamps() {
  const pos = CITY.T && CITY.T.lamps ? CITY.T.lamps() : null;
  const key = CITY.T && CITY.T.lamps ? CITY.theme : 'grid';
  if (LAMPS.key === key) return;
  LAMPS.key = key;
  LAMPS.list = pos ? pos.slice(0, LAMP_MAX).map((p, i) => ({ x: p[0], z: p[1], ok: true, i })) : gridLamps();
  for (let i = LAMPS.list.length; i < LAMP_MAX; i++) { _lampMatrix(LAMPS.posts, i, 0, 0, 0, false); _lampMatrix(LAMPS.heads, i, 0, 0, 0, false); }
  LAMPS.posts.count = LAMPS.heads.count = LAMPS.list.length;
}
function initLamps(scene) {
  LAMPS.list = gridLamps(); LAMPS.key = 'grid';
  const L = LAMPS.list;
  const post = ps1Mat({ mat: 0, base: [0.22, 0.23, 0.27], texel: 8 });
  const head = ps1Mat({ mat: 0, base: [1.0, 0.86, 0.52], glow: 1 });
  LAMPS.posts = makeInstanced(makeBox(0.36, 5.2, 0.36, 2), post, LAMP_MAX, {});
  LAMPS.heads = makeInstanced(makeBox(0.9, 0.4, 0.9, 2), head, LAMP_MAX, {});
  LAMPS.posts.count = LAMPS.heads.count = L.length;
  scene.add(LAMPS.posts); scene.add(LAMPS.heads);
  LAMPS.headMat = head;
}
function lampK() { const K = CITY.T && CITY.T.itemK; return !K ? 1 : typeof K === 'object' ? K.lamp || 1 : K; }   // a real map's street things are to its own scale (cities.js)
function _lampMatrix(mesh, i, x, y, z, on) {
  const a = mesh.instanceMatrix.array, o = i * 16, k = lampK();
  a.fill(0, o, o + 16); a[o + 15] = 1;
  if (on) { a[o] = k; a[o + 5] = k; a[o + 10] = k; a[o + 12] = x; a[o + 13] = y * k; a[o + 14] = z; }
  mesh.instanceMatrix.needsUpdate = true;
}
function resetLamps() {
  layoutLamps();
  for (const lp of LAMPS.list) { lp.ok = true; _lampMatrix(LAMPS.posts, lp.i, lp.x, 2.6, lp.z, true); _lampMatrix(LAMPS.heads, lp.i, lp.x, 5.3, lp.z, true); }
}
function breakLamp(lp, dx, dz) {
  if (!lp.ok) return;
  lp.ok = false;
  _lampMatrix(LAMPS.posts, lp.i, 0, 0, 0, false); _lampMatrix(LAMPS.heads, lp.i, 0, 0, 0, false);
  spawnPiece(lp.x, 2.6, lp.z, (dx || 0) * 6 + vspread(3), vrand(4, 8), (dz || 0) * 6 + vspread(3), 0.9, 0.22, 0.23, 0.27, 0);
  if (SHARED.uNight.value > 0.25) { fxSparks(lp.x, 5.3, lp.z, 6, 8, 'glint'); fx('flash', lp.x, 5.3, lp.z, 0, 0, 0, 0.08, 0.6, 1.6, 1.0, 0.9, 0.6); }
}
function breakLamps(x, z, r) {
  const r2 = r * r;
  for (const lp of LAMPS.list) if (lp.ok) { const dx = lp.x - x, dz = lp.z - z; if (dx * dx + dz * dz < r2) { const d = Math.sqrt(dx * dx + dz * dz) || 1; breakLamp(lp, dx / d, dz / d); } }
}
// each lit lamp: a glow at its head and a pool of light on the street, only near the camera and only at night
function drawLamps() {
  const night = SHARED.uNight.value;
  const lit = Math.max(0, Math.min(1, (night - 0.3) / 0.3));
  if (LAMPS.headMat) LAMPS.headMat.uniforms.uBase.value.set(0.35 + 0.65 * lit, 0.32 + 0.54 * lit, 0.3 + 0.22 * lit);
  if (lit <= 0 || typeof camera === 'undefined' || !camera) return;
  const cx = camera.position.x, cz = camera.position.z, bk = SHARED.uBlack.value, ba = SHARED.uBlackAmt.value;
  let n = 0;
  for (const lp of LAMPS.list) {
    if (!lp.ok || n >= 34) continue;
    const dx = lp.x - cx, dz = lp.z - cz;
    if (dx * dx + dz * dz > 150 * 150) continue;
    if (ba > 0.5 && Math.hypot(lp.x - bk.x, lp.z - bk.y) < bk.z * 0.8) continue;   // the port tower's blackout
    const fl = lp.i % 7 === 3 ? (Math.sin(uiT * 23 + lp.i) > 0.6 ? 0.3 : 1) : 1;      // a few old bulbs flicker
    fxNow('glow', lp.x, 5.3 * lampK(), lp.z, 0.9 * lampK(), 1.0, 0.86, 0.52, 1, 0.9 * lit * fl);
    fxNow('spot', lp.x, 0.18, lp.z, 4.2 * lampK(), 1.0, 0.82, 0.48, 1, 0.42 * lit * fl, 0);
    n++;
  }
}

// ---- lava puddles: the golem leaves them as it walks and where its lava lands; they burn what is in them -------------------
const PUD = [];
function clearPuddles() { PUD.length = 0; }
function addPuddle(x, z, r, life) {
  for (const p of PUD) if (Math.hypot(p.x - x, p.z - z) < p.r * 0.6) { p.life = Math.max(p.life, life); p.r = Math.min(4.2, Math.max(p.r, r)); return; }
  if (PUD.length >= 22) PUD.shift();
  PUD.push({ x, z, r, life, max: life, tick: 0 });
  fx('scorch', x, 0.06, z, 0, 0, 0, life + 14, r * 0.9, r * 1.05);
  for (let k = 0; k < 4; k++) fx('ember', x + vspread(r * 0.5), 0.4, z + vspread(r * 0.5), vspread(2), vrand(3, 6), vspread(2), vrand(0.5, 0.9), 0.35, 0.2);
}
function updatePuddles(dt) {
  for (let i = PUD.length - 1; i >= 0; i--) {
    const p = PUD[i];
    p.life -= dt;
    if (p.life <= 0) { PUD.splice(i, 1); continue; }
    if (vrng() < 0.25) fx('fire', p.x + vspread(p.r * 0.6), 0.3, p.z + vspread(p.r * 0.6), 0, vrand(1.5, 3), 0, vrand(0.3, 0.5), vrand(0.4, 0.8), 0.2);
    if (vrng() < 0.08) fx('smoke', p.x, 0.8, p.z, vspread(0.5), 2, vspread(0.5), 1.4, 0.8, 2.6, 0.15, 0.12, 0.12);
    p.tick -= dt;
    if (p.tick > 0) continue;
    p.tick = 0.4;
    const r2 = (p.r + 1.2) * (p.r + 1.2);
    G.curCause = 'lava';
    for (const bl of CITY.blocks) if (bl.alive && bl.y < 3 && bl.burn <= 0) { // it sets wood on fire and eats into the ground floor of the rest, until what stands on it comes down
      const dx = bl.x - p.x, dz = bl.z - p.z; if (dx * dx + dz * dz >= r2) continue;
      if (bl.mat === 1) ignite(bl); else { bl.hp -= tune.lavaMelt; if (bl.hp <= 0) killBlock(bl, 'lava', dx, dz, 3, 0); else if (vrng() < 0.5) darken(bl, 0.9); }
    }
    settleColumns();
    for (const s of ARMY.soldiers) if (s.st !== 2) { const dx = s.x - p.x, dz = s.z - p.z; if (dx * dx + dz * dz < p.r * p.r) killSoldier(s, dx, dz, 6, 'lava'); }
    for (const t of ARMY.tanks.slice()) { const dx = t.x - p.x, dz = t.z - p.z; if (dx * dx + dz * dz < (p.r + 2) * (p.r + 2)) hurtTank(t, 1.4, 'lava'); }
    vsPuddle(p);   // players.js: it burns the other monster too
  }
}
function drawPuddles() {
  for (const p of PUD) {
    const k = Math.min(1, p.life / 1.5), fl = 0.85 + 0.15 * Math.sin(uiT * 7 + p.x);
    fxNow('spot', p.x, 0.14, p.z, p.r, 1.0, 0.36, 0.06, 1, 1.3 * k * fl, 0);
    fxNow('spot', p.x, 0.16, p.z, p.r * 0.55, 1.0, 0.8, 0.3, 1, 0.9 * k * fl, 0);
  }
}
function puddleLights(out) {
  let n = 0;
  for (let i = PUD.length - 1; i >= 0 && n < 2; i--, n++) { const p = PUD[i], k = Math.min(1, p.life / 1.5); out.push([p.x, 1.5, p.z, 9 + p.r * 2, 1.0 * k, 0.35 * k, 0.06 * k]); }
}
// what "the city" counts for the goal: all of it, or for a real map (cities.js) its own number of blocks. A tower of New
// York brings down far more blocks at once than a house of Cairo, so each city has its own; two monsters together face more.
// A block is worth more in a city that asks for fewer, so a record is as hard to beat in one as in another (and the world
// table's ceiling, supabase/records.sql, fits them all).
const COOP_GOAL = 1.75;
function blockWorth() { return CITY.T && CITY.T.goalBlocks ? 2600 / CITY.T.goalBlocks : 1; }
function goalTotal() { const all = CITY.wtotal || CITY.total, goal = (CITY.T && CITY.T.goalBlocks) || all; return Math.min(all, PL.n > 1 && PL.mode === 'coop' ? goal * COOP_GOAL : goal); }
