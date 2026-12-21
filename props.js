'use strict';
// What sits on the roofs: gabled roofs and chimneys on the houses, water tanks and air units on the brick blocks,
// skylights and neon signs on the warehouses, masts with blinking lights on the towers. Each piece stands on
// a block of the roof; when that block goes, the piece falls apart into debris with it.
// Three instanced meshes draw them all: boxes, gabled roofs and tanks, each piece with its own size and tint.

const PROPS = { list: [], n: { box: 0, roof: 0, tank: 0, spire: 0, trim: 0 }, ready: false };
const PROP_KINDS = ['box', 'roof', 'tank', 'spire', 'trim'];   // trim: the small boxes of a front (ledges, signs, balconies), drawn without a shadow
const PROP_MAX = { box: 14000, roof: 1400, tank: 1600, spire: 600, trim: 16000 };

// a gabled roof one unit wide, high and deep, standing on y = 0, the ridge along x
function makeGable() {
  const A = [-0.5, 0, -0.5], B = [0.5, 0, -0.5], C = [0.5, 0, 0.5], D = [-0.5, 0, 0.5], E = [-0.5, 1, 0], F = [0.5, 1, 0];
  return geoFromTris([[D, C, F], [D, F, E], [B, A, E], [B, E, F], [A, D, E], [C, B, F], [A, B, C], [A, C, D]], [0, 0.3, 0]);
}
// Like the blocks (city.js), the pieces are drawn in squares of the map, one instanced mesh for each kind in each square,
// so the GPU skips the squares out of view; a piece that falls sends the GPU only its own place in the list.
function initProps(scene) {
  const cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 8, 1); cyl.translate(0, 0.5, 0);
  PROPS.geo = { box: makeBoxIdx(1, 1, 1, 1), roof: makeGable(), tank: cyl, spire: makePyramid(1, 1, 1), trim: makeBoxIdx(1, 1, 1, 1) };
  const boxMat = ps1Mat({ mat: 0, base: [1, 1, 1], texel: 8, tintAttr: true });
  PROPS.mat = { box: boxMat, trim: boxMat, roof: ps1Mat({ mat: 1, base: [1, 1, 1], texel: 8, tintAttr: true }),
    tank: ps1Mat({ mat: 1, base: [1, 1, 1], texel: 8, tintAttr: true }), spire: ps1Mat({ mat: 0, base: [1, 1, 1], texel: 8, tintAttr: true }) };
  PROPS.scene = scene; PROPS.chunks = []; PROPS.key = '';
  PROPS.ready = true;
}
// the pieces of this city, sorted into their squares; made again only when the city changes
function chunkProps() {
  const key = CITY.theme + ':' + CITY.num + ':' + PROPS.list.length;
  if (PROPS.key === key) { PROPS.list.forEach((p, i) => { const q = PROPS.placed[i]; p.ch = q.ch; p.slot = q.slot; }); return; }
  PROPS.key = key;
  for (const ch of PROPS.chunks) { PROPS.scene.remove(ch.mesh); ch.mesh.geometry.dispose(); ch.mesh.dispose(); }
  PROPS.chunks = [];
  const by = new Map();
  for (const p of PROPS.list) {
    const cx = Math.max(0, Math.min(3, Math.floor((p.x + GOFF) / 50))), cz = Math.max(0, Math.min(3, Math.floor((p.z + GOFF) / 50)));   // bigger squares than the blocks': fewer pieces, fewer meshes
    const k = p.kind + ':' + cx + ':' + cz;
    let ch = by.get(k);
    if (!ch) { ch = { kind: p.kind, list: [], lo: 1e9, hi: -1, box: new THREE.Box3(), mesh: null }; by.set(k, ch); PROPS.chunks.push(ch); }
    p.ch = ch; p.slot = ch.list.length; ch.list.push(p);
    const r = Math.max(p.sx, p.sz) * 0.75 + 0.5;
    ch.box.expandByPoint(new THREE.Vector3(p.x - r, p.y - 0.5, p.z - r)); ch.box.expandByPoint(new THREE.Vector3(p.x + r, p.y + p.sy + 0.5, p.z + r));
  }
  for (const ch of PROPS.chunks) {
    const m = makeInstanced(PROPS.geo[ch.kind].clone(), PROPS.mat[ch.kind], ch.list.length, { tint: true });
    m.count = ch.list.length;
    m.boundingSphere = ch.box.getBoundingSphere(new THREE.Sphere()); m.frustumCulled = true;
    if (ch.kind === 'trim') m.userData.noShadow = true;
    ch.mesh = m; PROPS.scene.add(m);
  }
  PROPS.placed = PROPS.list.map(p => ({ ch: p.ch, slot: p.slot }));
}
function propsDirty(p) { const ch = p.ch; if (!ch) return; if (p.slot < ch.lo) ch.lo = p.slot; if (p.slot > ch.hi) ch.hi = p.slot; }
function propsUpload() {
  for (const ch of PROPS.chunks) {
    if (ch.hi < ch.lo) continue;
    const n = ch.hi - ch.lo + 1;
    for (const [at, w] of [[ch.mesh.instanceMatrix, 16], [ch.mesh.geometry.attributes.aTint, 4]]) { at.clearUpdateRanges(); at.addUpdateRange(ch.lo * w, n * w); at.needsUpdate = true; }
    ch.lo = 1e9; ch.hi = -1;
  }
}
// a number from a building and a salt, the same every time, so a city's roofs never change between runs
function phash(a, b) { let h = Math.imul(a + 1, 2654435761) ^ Math.imul(b + 7, 1597334677); h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; return (h >>> 0) / 4294967296; }
const ROOF_TINTS = [[0.62, 0.22, 0.18], [0.30, 0.32, 0.42], [0.36, 0.44, 0.30], [0.55, 0.36, 0.22]];
const NEON = [[1.0, 0.25, 0.55], [0.3, 0.95, 1.0], [1.0, 0.85, 0.2], [0.6, 1.0, 0.35]];
function topBlock(b, ix, iz) { return b.grid[((b.ny - 1) * b.nz + iz) * b.nx + ix]; }
function blockAt(b, ix, iy, iz) { return ix < 0 || iz < 0 || iy < 0 || ix >= b.nx || iz >= b.nz || iy >= b.ny ? null : b.grid[(iy * b.nz + iz) * b.nx + ix]; }
function colTop(b, ix, iz) { for (let iy = b.ny - 1; iy >= 0; iy--) { const bl = blockAt(b, ix, iy, iz); if (bl) return bl; } return null; }
function addProp(kind, supports, x, y, z, sx, sy, sz, tint, o) {
  if (PROPS.n[kind] >= PROP_MAX[kind] || supports.some(s => !s)) return null;
  const p = Object.assign({ kind, slot: PROPS.n[kind]++, sup: supports, x, y, z, sx, sy, sz, ry: 0, tint, alive: true, blink: false, neon: false }, o || {});
  PROPS.list.push(p);
  return p;
}
const AWNING = [[0.95, 0.25, 0.22], [0.25, 0.70, 0.35], [0.25, 0.45, 0.95], [1.0, 0.78, 0.2], [0.9, 0.9, 0.92]];
// the side of a building that faces the nearest street: plots are centred on multiples of 24
function frontOf(b) {
  if (ARCH[b.key] && ARCH[b.key].front) return ARCH[b.key].front;   // a real map's building knows its street (cities.js)
  const dx = b.cx - Math.round(b.cx / 24) * 24, dz = b.cz - Math.round(b.cz / 24) * 24;
  return Math.abs(dx) > Math.abs(dz) ? { ax: 'x', s: dx >= 0 ? 1 : -1 } : { ax: 'z', s: dz >= 0 ? 1 : -1 };
}
// the blocks of one floor along the front, with the point just outside each one's face
function frontRow(b, iy, f) {
  const out = [], x0 = b.cx - b.nx, z0 = b.cz - b.nz;
  if (f.ax === 'x') { const ix = f.s > 0 ? b.nx - 1 : 0; for (let iz = 0; iz < b.nz; iz++) out.push({ bl: blockAt(b, ix, iy, iz), x: f.s > 0 ? x0 + b.nx * BS : x0, z: z0 + iz * BS + 1 }); }
  else { const iz = f.s > 0 ? b.nz - 1 : 0; for (let ix = 0; ix < b.nx; ix++) out.push({ bl: blockAt(b, ix, iy, iz), x: x0 + ix * BS + 1, z: f.s > 0 ? z0 + b.nz * BS : z0 }); }
  return out;
}
// an awning over the ground floor's front, in one colour, the width of the building
function awning(b, f, tint, h) {
  const row = frontRow(b, 0, f).filter(r => r.bl), sup = row.map(r => r.bl);
  if (!row.length) return;
  const cx = row.reduce((a, r) => a + r.x, 0) / row.length, cz = row.reduce((a, r) => a + r.z, 0) / row.length, w = row.length * BS - 0.4;
  const ox = f.ax === 'x' ? f.s * 0.7 : 0, oz = f.ax === 'z' ? f.s * 0.7 : 0;
  addProp('box', sup, cx + ox, h || 1.5, cz + oz, f.ax === 'x' ? 1.4 : w, 0.25, f.ax === 'x' ? w : 1.4, tint);
  addProp('box', sup, cx + ox * 1.9, (h || 1.5) - 0.35, cz + oz * 1.9, f.ax === 'x' ? 0.12 : w, 0.45, f.ax === 'x' ? w : 0.12, [Math.min(1.2, tint[0] * 1.3), Math.min(1.2, tint[1] * 1.3), Math.min(1.2, tint[2] * 1.3)]);
}
function resetProps() {
  if (!PROPS.ready) return;
  PROPS.list.length = 0; for (const k in PROPS.n) PROPS.n[k] = 0;
  for (const b of CITY.buildings) {
    const top = b.ny * BS, h1 = phash(b.id, 1), h2 = phash(b.id, 2), h3 = phash(b.id, 3);
    const x0 = b.cx - b.nx, z0 = b.cz - b.nz;                       // the building's corner
    const bx = (ix) => x0 + ix * BS + 1, bz = (iz) => z0 + iz * BS + 1;
    const corner = (cx, cz) => topBlock(b, cx, cz);
    const all = []; for (let iz = 0; iz < b.nz; iz++) for (let ix = 0; ix < b.nx; ix++) all.push(topBlock(b, ix, iz));
    const f = frontOf(b);
    // a city's own buildings and monuments dress themselves (cities.js); a city can also dress the common ones its way
    if (typeof dtDress === 'function' && CITY.T && CITY.T.items) dtDress(b, { top, x0, z0, bx, bz, f, h1, h2, h3 });   // detalle.js: the fronts and roofs of a real city
    if (ARCH[b.key] && ARCH[b.key].deco) { ARCH[b.key].deco(b, { top, x0, z0, bx, bz, corner, all, f, h1, h2, h3 }); continue; }
    if (CITY.T && CITY.T.deco && CITY.T.deco(b, { top, x0, z0, bx, bz, corner, all, f, h1, h2, h3 })) continue;
    if (b.key === 'H3') { // a house: a pitched roof over the whole top, a chimney, and now and then an awning over the door
      const along = h1 < 0.5, t = ROOF_TINTS[Math.floor(h2 * ROOF_TINTS.length)];
      addProp('roof', all, b.cx, top, b.cz, b.nx * BS + 0.6, 2.4, b.nz * BS + 0.6, t, { ry: along ? 0 : Math.PI / 2 });
      const cx = h3 < 0.5 ? 0 : b.nx - 1, cz = h1 < 0.3 ? 0 : b.nz - 1;
      addProp('box', [corner(cx, cz)], bx(cx), top + 0.4, bz(cz), 0.8, 2.6, 0.8, [0.55, 0.30, 0.25]);
      if (h3 > 0.55) awning(b, f, AWNING[Math.floor(h1 * AWNING.length)], 1.6);
    } else if (b.key === 'SHOP') { // a shop: a striped awning, a lit sign on the roof, an air unit
      const c = AWNING[Math.floor(h1 * AWNING.length)];
      awning(b, f, c, 1.5);
      const n = NEON[Math.floor(h2 * NEON.length)], row = frontRow(b, 0, f);
      const sx = row.reduce((a, r) => a + r.x, 0) / row.length, sz = row.reduce((a, r) => a + r.z, 0) / row.length;
      addProp('box', all, sx - (f.ax === 'x' ? f.s * 0.3 : 0), top, sz - (f.ax === 'z' ? f.s * 0.3 : 0), f.ax === 'x' ? 0.3 : 3.4, 1.3, f.ax === 'x' ? 3.4 : 0.3, n, { neon: true });
      addProp('box', [all[all.length - 1]], b.cx + (h3 - 0.5), top, b.cz - (h3 - 0.5), 0.9, 0.6, 0.9, [0.7, 0.72, 0.76]);
    } else if (b.key === 'ROW') { // a row of narrow houses: a little pitched roof and a chimney on each tall one, awnings below
      for (let ix = 0; ix < b.nx; ix++) {
        const tb = colTop(b, ix, 0), tb2 = colTop(b, ix, 1), y = tb.y + 1;
        if (ix % 2 === 0) {
          addProp('roof', [tb, tb2], bx(ix), y, b.cz, 2.3, 1.4, b.nz * BS + 0.4, ROOF_TINTS[(b.id + ix) % ROOF_TINTS.length], { ry: Math.PI / 2 });
          addProp('box', [tb], bx(ix) + 0.5, y + 0.2, bz(0), 0.5, 1.8, 0.5, [0.5, 0.3, 0.25]);
        } else addProp('box', [tb], bx(ix), y, b.cz, 2.0, 0.35, b.nz * BS, [0.4, 0.34, 0.3]);
      }
      awning(b, f, AWNING[Math.floor(h2 * AWNING.length)], 1.4);
    } else if (b.key === 'APT') { // apartments: a balcony on every floor of the front, a water tank on top
      for (let iy = 1; iy < b.ny; iy++) for (const r of frontRow(b, iy, f)) {
        if (!r.bl) continue;
        const ox = f.ax === 'x' ? f.s * 0.45 : 0, oz = f.ax === 'z' ? f.s * 0.45 : 0, y = iy * BS;
        addProp('box', [r.bl], r.x + ox, y, r.z + oz, f.ax === 'x' ? 0.9 : 1.6, 0.18, f.ax === 'x' ? 1.6 : 0.9, [0.62, 0.6, 0.6]);
        addProp('box', [r.bl], r.x + ox * 2, y + 0.18, r.z + oz * 2, f.ax === 'x' ? 0.08 : 1.6, 0.6, f.ax === 'x' ? 1.6 : 0.08, [0.25, 0.25, 0.3]);
      }
      const tx = h1 < 0.5 ? 0 : b.nx - 1, tz = h2 < 0.5 ? 0 : b.nz - 1;
      for (const dx of [-0.6, 0.6]) for (const dz of [-0.6, 0.6]) addProp('box', [corner(tx, tz)], bx(tx) + dx, top, bz(tz) + dz, 0.2, 1.3, 0.2, [0.3, 0.26, 0.22]);
      addProp('tank', [corner(tx, tz)], bx(tx), top + 1.3, bz(tz), 1.9, 1.9, 1.9, [0.6, 0.45, 0.32]);
      addProp('box', [corner(1, 1)], bx(1), top, bz(1), 1.2, 0.7, 1.0, [0.72, 0.74, 0.78]);
      awning(b, f, [0.3, 0.3, 0.36], 1.8);
    } else if (b.key === 'LOFF') { // the L-shaped offices: air units on the roof and a glass canopy at the door
      for (const c of [[0, 0], [1, 3], [3, 1]]) { const tb = colTop(b, c[0], c[1]); if (tb) addProp('box', [tb], bx(c[0]), tb.y + 1, bz(c[1]), 1.3, 0.8, 1.0, [0.7, 0.72, 0.76]); }
      const tb = colTop(b, 0, 2); if (tb) addProp('box', [tb], bx(0), tb.y + 1, bz(2), 0.2, 3.5, 0.2, [0.3, 0.3, 0.34], { blink: true });
      awning(b, f, [0.4, 0.75, 0.9], 2.0);
    } else if (b.key === 'CHURCH') { // the church: a pitched roof over the nave, a spire on the tower, a clock under it
      const nave = []; for (let iz = 1; iz < b.nz; iz++) for (let ix = 0; ix < b.nx; ix++) nave.push(blockAt(b, ix, 1, iz));
      addProp('roof', nave, b.cx, 2 * BS, z0 + 2 + (b.nz - 1), b.nx * BS + 0.6, 3.2, (b.nz - 1) * BS + 0.4, [0.42, 0.24, 0.2], { ry: Math.PI / 2 });
      const tw = colTop(b, 1, 0);
      addProp('spire', [tw], bx(1), tw.y + 1, bz(0), 2.2, 4.5, 2.2, [0.32, 0.36, 0.46]);
      addProp('box', [tw], bx(1), tw.y + 1 + 4.5, bz(0), 0.18, 1.2, 0.18, [1.0, 0.85, 0.3]);
      addProp('box', [blockAt(b, 1, 4, 0)], bx(1), 4 * BS + 0.3, z0 - 0.06, 1.3, 1.3, 0.15, [1.2, 1.15, 0.95]);
      for (const ix of [0, 2]) addProp('box', [blockAt(b, ix, 2, 0)], bx(ix), 3 * BS, bz(0), 1.6, 0.4, 1.6, [0.75, 0.7, 0.66]);
    } else if (b.key === 'SKY') { // the stepped skyscraper: planters on the lower ledge, air units on the upper, a spire on top
      for (let ix = 0; ix < b.nx; ix++) for (let iz = 0; iz < b.nz; iz++) {
        const tb = colTop(b, ix, iz), iy = tb ? tb.iy : -1;
        if (iy === 4 && (ix + iz) % 2 === 0) addProp('box', [tb], bx(ix), tb.y + 1, bz(iz), 1.4, 0.6, 1.4, [0.30, 0.55, 0.28]);
        if (iy === 8 && (ix === 2 || iz === 2) && (ix + iz) % 2 === 0) addProp('box', [tb], bx(ix), tb.y + 1, bz(iz), 1.2, 0.7, 1.0, [0.72, 0.74, 0.78]);
      }
      const tb = colTop(b, 0, 0);
      addProp('box', [tb], bx(0) + 1, tb.y + 1, bz(0) + 1, 2.6, 1.2, 2.6, [0.42, 0.46, 0.52]);
      addProp('spire', [tb], bx(0) + 1, tb.y + 2.2, bz(0) + 1, 1.4, 4.0, 1.4, [0.7, 0.75, 0.82]);
      addProp('box', [tb], bx(0) + 1, tb.y + 6.2, bz(0) + 1, 0.18, 3, 0.18, [0.3, 0.3, 0.34], { blink: true });
    } else if (b.key === 'W64' || b.key === 'W63') { // a warehouse: skylights, vents, and a neon sign on one edge
      for (let ix = 1; ix < b.nx - 1; ix += 2) addProp('box', [corner(ix, 1)], bx(ix) + 1, top, bz(1), 2.6, 0.5, 1.4, [0.45, 0.70, 0.85]);
      addProp('box', [corner(0, b.nz - 1)], bx(0), top, bz(b.nz - 1), 1.0, 1.2, 1.0, [0.55, 0.55, 0.6]);
      if (h2 < 0.7) {
        const ix = Math.floor(b.nx / 2) - 1, c = NEON[Math.floor(h3 * NEON.length)];
        addProp('box', [corner(ix, 0), corner(ix + 1, 0)], bx(ix) + 1, top, z0 + 0.4, 0.25, 1.2, 0.25, [0.3, 0.3, 0.32]);
        addProp('box', [corner(ix, 0), corner(ix + 1, 0)], bx(ix) + 1, top + 1.2, z0 + 0.4, 4.6, 1.6, 0.3, c, { neon: true });
      }
      const doors = frontRow(b, 0, f);   // big loading doors on the street side
      for (let k = 0; k < doors.length; k += 2) { const r = doors[k]; if (r.bl) addProp('box', [r.bl], r.x + (f.ax === 'x' ? f.s * 0.05 : 0), 0.1, r.z + (f.ax === 'z' ? f.s * 0.05 : 0), f.ax === 'x' ? 0.12 : 1.6, 1.6, f.ax === 'x' ? 1.6 : 0.12, [0.35, 0.38, 0.42]); }
    } else if (b.mat === 2) { // brick: a water tank on legs, air units, a low wall round the edge
      const tx = h1 < 0.5 ? 0 : b.nx - 1, tz = h2 < 0.5 ? 0 : b.nz - 1;
      for (const dx of [-0.6, 0.6]) for (const dz of [-0.6, 0.6]) addProp('box', [corner(tx, tz)], bx(tx) + dx, top, bz(tz) + dz, 0.2, 1.3, 0.2, [0.3, 0.26, 0.22]);
      addProp('tank', [corner(tx, tz)], bx(tx), top + 1.3, bz(tz), 1.9, 1.9, 1.9, [0.6, 0.45, 0.32]);
      addProp('box', [corner(tx, tz)], bx(tx), top + 3.2, bz(tz), 1.2, 0.4, 1.2, [0.45, 0.33, 0.25]);
      const ax = b.nx - 1 - tx, az = b.nz - 1 - tz;
      addProp('box', [corner(ax, az)], bx(ax), top, bz(az), 1.3, 0.8, 1.0, [0.72, 0.74, 0.78]);
      if (b.nx > 3) addProp('box', [corner(ax, tz)], bx(ax), top, bz(tz), 1.0, 0.7, 1.3, [0.68, 0.70, 0.74]);
      for (let ix = 0; ix < b.nx; ix++) { addProp('box', [corner(ix, 0)], bx(ix), top, z0 + 0.15, 2.0, 0.5, 0.3, [0.5, 0.36, 0.3]); addProp('box', [corner(ix, b.nz - 1)], bx(ix), top, z0 + b.nz * BS - 0.15, 2.0, 0.5, 0.3, [0.5, 0.36, 0.3]); }
      if (b.ny >= 6) addProp('box', [corner(1, 1)], bx(1), top, bz(1), 0.18, 4.5, 0.18, [0.25, 0.25, 0.28], { blink: true });
      // ledges between floors on the front: they read as storeys from far away
      for (let iy = 1; iy < b.ny; iy++) for (const r of frontRow(b, iy, f)) if (r.bl) addProp('box', [r.bl], r.x + (f.ax === 'x' ? f.s * 0.1 : 0), iy * BS - 0.1, r.z + (f.ax === 'z' ? f.s * 0.1 : 0), f.ax === 'x' ? 0.25 : 2.0, 0.2, f.ax === 'x' ? 2.0 : 0.25, [0.55, 0.42, 0.36]);
      awning(b, f, [0.3, 0.3, 0.36], 1.8);
    } else if (b.mat === 3) { // glass: a machine room on the roof and a tall mast with a red light
      const big = b.main;
      addProp('box', [corner(1, 1)], bx(1), top, bz(1), 2.6, 1.6, 2.6, [0.42, 0.46, 0.52]);
      addProp('box', [corner(1, 1)], bx(1), top + 1.6, bz(1), 0.25, big ? 9 : 5, 0.25, [0.30, 0.30, 0.34], { blink: true });
      if (big) for (const c of [[0, 0], [b.nx - 1, 0], [0, b.nz - 1], [b.nx - 1, b.nz - 1]]) addProp('box', [corner(c[0], c[1])], bx(c[0]), top, bz(c[1]), 0.2, 3, 0.2, [0.3, 0.3, 0.34], { blink: true });
      else if (h3 < 0.6) addProp('box', [corner(b.nx - 1, b.nz - 1)], bx(b.nx - 1), top, bz(b.nz - 1), 1.6, 0.25, 1.6, [0.8, 0.8, 0.85]);  // a helipad slab
      addProp('box', [blockAt(b, 0, 0, 0), blockAt(b, b.nx - 1, 0, 0)], b.cx, 2.0, z0 - 0.5, b.nx * BS, 0.3, 1.0, [0.35, 0.38, 0.44]);   // the lobby's canopy
    }
  }
  if (typeof resetStreet === 'function') resetStreet();
  chunkProps();
  for (const p of PROPS.list) writeProp(p);
  propsUpload();
}
const _pm = new THREE.Matrix4(), _pq = new THREE.Quaternion(), _pp = new THREE.Vector3(), _ps = new THREE.Vector3(), _pe = new THREE.Euler();
function writeProp(p) {
  if (!p.ch) return;
  const m = p.ch.mesh;
  if (p.alive) {
    _pe.set(0, p.ry, 0); _pq.setFromEuler(_pe);
    _pp.set(p.x, p.y + (p.kind === 'box' || p.kind === 'trim' ? p.sy / 2 : 0), p.z); _ps.set(p.sx, p.sy, p.sz);
    _pm.compose(_pp, _pq, _ps);
  } else _pm.makeScale(0, 0, 0);
  m.setMatrixAt(p.slot, _pm);
  const t = m.geometry.attributes.aTint.array, k = p.slot * 4;
  t[k] = p.tint[0]; t[k + 1] = p.tint[1]; t[k + 2] = p.tint[2]; t[k + 3] = 0.5;
  propsDirty(p);
}
// a piece whose block has gone breaks up: once per drawing, or online once per step (net.js), where the debris it
// throws must come out the same on both phones
function breakProps() {
  if (!PROPS.ready) return;
  for (const p of PROPS.list) {
    if (!p.alive) continue;
    let ok = true;
    for (const s of p.sup) if (!s || !s.alive) { ok = false; break; }
    if (ok) continue;
    p.alive = false; writeProp(p);
    const n = p.kind === 'roof' ? 6 : p.kind === 'tank' ? 4 : p.kind === 'trim' ? (p.sx * p.sy * p.sz > 0.3 ? 1 : 0) : 1;   // a thin ledge breaks up into nothing worth throwing
    for (let i = 0; i < n; i++) spawnPiece(p.x + vspread(p.sx / 3), p.y + 0.6, p.z + vspread(p.sz / 3), vspread(6), vrand(4, 10), vspread(6), vrand(0.5, 1.1) * Math.min(1.6, Math.max(0.5, p.sx / 2)), p.tint[0], p.tint[1], p.tint[2], 0);
    if (p.neon) fxSparks(p.x, p.y + 1, p.z, 8, 10);
  }
}
// once per drawing: masts blink, neon signs glow at night; the trim of the fronts far from the camera is not drawn
// (a ledge or a sign a hundred units away is a pixel, and the fog is thick there)
const _pc = new THREE.Vector3();
function syncProps() {
  if (!PROPS.ready) return;
  if (typeof camera !== 'undefined' && camera) for (const ch of PROPS.chunks) if (ch.kind === 'trim') {
    const s = ch.mesh.boundingSphere;
    ch.mesh.visible = (typeof PL !== 'undefined' && PL.n > 1) || camera.position.distanceTo(s.center) - s.radius < 105;   // two cameras on one screen: all of it
  }
  if (!(typeof NET !== 'undefined' && NET.lock)) breakProps();
  const night = SHARED.uNight.value, blinkOn = Math.floor(uiT * 1.6) % 2 === 0;
  for (const p of PROPS.list) {
    if (!p.alive) continue;
    if (p.blink && blinkOn) fxNow('glow', p.x, p.y + p.sy + 0.1, p.z, 0.55 + 0.5 * night, 1.0, 0.15, 0.1, 1, 0.5 + 0.8 * night);
    if (p.neon && p.sup[0].b.power === 2) { // the sign lights up as night falls, and goes out with the building's power
      const k = 0.35 + 0.65 * night, f = 0.9 + 0.1 * Math.sin(uiT * 23 + p.x);
      fxNow('glow', p.x, p.y + p.sy * 0.5, p.z, 2.4 * k * f, p.tint[0], p.tint[1], p.tint[2], 0.8, 0.5 * k);
    }
  }
  propsUpload();
}
