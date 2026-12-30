'use strict';
// More detail for the real cities (map-*.js), on top of what each map already draws:
// - the shape of the ordinary buildings: tall ones step back as they rise (the New York setback, a crown on the
//   slab towers of Reforma and Shibuya), and some mid-rise ones keep a terrace on their top floor;
// - their fronts: shop windows and signs on the street, ledges between floors and a cornice, and what each city
//   hangs on its walls (New York's fire escapes, Tokyo's vertical signs, the iron balconies of Paris, the long
//   balconies of Copacabana, the satellite dishes of Giza);
// - what stands on their roofs: machine rooms, air units, antennas and tanks.
// The pieces of a front are 'trim' (props.js): thin boxes that fall with their block and cast no shadow, so they
// cost little to draw. Everything comes from a hash of the building, the same in every run and on both phones.

// ---- the shape -------------------------------------------------------------------------------------------------------
function dtKeyHash(s, k) { let h = 2166136261 ^ k; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 13; h = Math.imul(h, 1597334677); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
const DT_SHAPES = { nyc: 1, cdmx: 1, tokyo: 1, rio: 1 };   // Paris keeps its even cornice line, Giza its low town
function dtShape(A, city) {
  if (!A || !A.lot || A.shape || A.mon || !DT_SHAPES[city]) return;
  const nx = A.nx, nz = A.nz, ny = A.ny, h = dtKeyHash(A.key, 1), h2 = dtKeyHash(A.key, 2);
  const base = (iy) => A.glassFrom !== undefined && iy >= A.glassFrom ? 3 : A.mat;
  if (ny >= 8 && nx >= 3 && nz >= 3) {
    // a tower: one setback, or two on the big ones (the wedding cake), or a crown of one floor set in
    const style = city === 'nyc' ? (h < 0.55 ? 'cake' : h < 0.85 ? 'one' : 'crown') : (h < 0.3 ? 'one' : h < 0.6 ? 'crown' : 'none');
    if (style === 'none') return;
    const s1 = Math.max(3, Math.round(ny * (0.55 + 0.22 * h2)));
    const s2 = style === 'cake' && nx >= 5 && nz >= 5 && ny >= 11 ? Math.max(s1 + 2, Math.round(ny * 0.84)) : 99;
    A.shape = (ix, iy, iz) => {
      const inset = style === 'crown' ? (iy >= ny - 1 ? 1 : 0) : iy >= s2 ? 2 : iy >= s1 ? 1 : 0;
      if (inset && (ix < inset || iz < inset || ix > nx - 1 - inset || iz > nz - 1 - inset)) return 0;
      return base(iy);
    };
    A.dt = { steps: style === 'crown' ? [ny - 1] : [s1].concat(s2 < 99 ? [s2] : []) };
  } else if (ny >= 4 && nx >= 3 && nz >= 3 && h < 0.35 && A.front) {
    // a mid-rise with a terrace: its top floor set back from the street
    const f = A.front;
    A.shape = (ix, iy, iz) => {
      if (iy === ny - 1 && (f.ax === 'x' ? ix === (f.s > 0 ? nx - 1 : 0) : iz === (f.s > 0 ? nz - 1 : 0))) return 0;
      return base(iy);
    };
    A.dt = { terrace: true };
  }
}
function dtWrapCities() {
  for (const k in THEMES) {
    const T = THEMES[k];
    if (!T.items || T.dtWrapped) continue;
    const items = T.items;
    T.dtWrapped = true;
    T.items = function () { const out = items.apply(this, arguments); for (const it of out) if (it && it.a) dtShape(it.a, k); return out; };
  }
}
dtWrapCities();

// ---- the fronts and roofs --------------------------------------------------------------------------------------------
const DT_DARK = [0.16, 0.17, 0.2], DT_GLASS = [0.26, 0.32, 0.4], DT_IRON = [0.14, 0.14, 0.16], DT_GREY = [0.58, 0.6, 0.64], DT_WHITE = [1.12, 1.1, 1.05];
const DT_SIGNS = {
  nyc: [[0.9, 0.2, 0.2], [0.2, 0.3, 0.6], [0.15, 0.4, 0.25], [0.95, 0.75, 0.2], [0.12, 0.12, 0.14]],
  cdmx: [[0.95, 0.35, 0.55], [0.2, 0.55, 0.45], [0.95, 0.65, 0.15], [0.25, 0.35, 0.75], [0.85, 0.2, 0.2]],
  tokyo: [[1.5, 0.3, 0.45], [0.3, 0.9, 1.5], [1.5, 1.2, 0.3], [0.45, 1.4, 0.55], [1.4, 0.45, 1.3], [1.5, 0.7, 0.25]],
  paris: [[0.55, 0.12, 0.14], [0.18, 0.32, 0.24], [0.16, 0.2, 0.34], [0.5, 0.36, 0.2]],
  rio: [[0.2, 0.6, 0.55], [0.95, 0.6, 0.2], [0.9, 0.3, 0.3], [0.3, 0.45, 0.85]],
  cairo: [[0.25, 0.55, 0.4], [0.85, 0.5, 0.2], [0.3, 0.4, 0.75], [0.8, 0.25, 0.25]],
  gdl: [[0.95, 0.35, 0.5], [0.2, 0.55, 0.45], [0.95, 0.7, 0.2], [0.3, 0.4, 0.8], [0.6, 0.44, 0.86]],
  london: [[0.12, 0.2, 0.16], [0.5, 0.1, 0.12], [0.14, 0.16, 0.28], [0.62, 0.5, 0.2]],
  rome: [[0.3, 0.42, 0.26], [0.55, 0.16, 0.14], [0.6, 0.45, 0.2], [0.18, 0.24, 0.36]],
};
function dtTrim(sup, x, y, z, sx, sy, sz, tint, o) { return sup && sup.alive !== undefined ? addProp('trim', [sup], x, y, z, sx, sy, sz, tint, o) : null; }
// the face of a block looks onto open air (a street, a yard), not onto the wall of the building next door
function dtOpen(f, bl) {
  const gx = (bl.x - 1 + GOFF) / BS + (f.ax === 'x' ? f.s : 0), gz = (bl.z - 1 + GOFF) / BS + (f.ax === 'z' ? f.s : 0), gy = (bl.y - 1) / BS;
  return !occAt(gx, gy, gz) && !occAt(gx + (f.ax === 'x' ? f.s : 0), gy, gz + (f.ax === 'z' ? f.s : 0));
}
// a box on the face of a block of the front: out from the wall, centred on the block across, from height y
function dtFace(f, r, out, y, w, h, t, tint, along) {
  if (!r || !r.bl || !dtOpen(f, r.bl)) return null;
  const a = along || 0;
  if (f.ax === 'x') return dtTrim(r.bl, r.x + f.s * (out + t / 2), y, r.z + a, t, h, w, tint);
  return dtTrim(r.bl, r.x + a, y, r.z + f.s * (out + t / 2), w, h, t, tint);
}
// one box along a whole floor of the front (each unbroken run of it): a ledge, a band of shop windows, a balcony.
// It stands on every block of its run, and goes when any of them goes.
function dtRun(f, row, out, y, h, t, tint, inset) {
  let run = [];
  const flush = () => {
    if (!run.length) return;
    const n = run.length, cx = run.reduce((a, r) => a + r.x, 0) / n, cz = run.reduce((a, r) => a + r.z, 0) / n, w = n * BS - (inset || 0);
    const sup = run.map(r => r.bl);
    if (f.ax === 'x') addProp('trim', sup, cx + f.s * (out + t / 2), y, cz, t, h, w, tint);
    else addProp('trim', sup, cx, y, cz + f.s * (out + t / 2), w, h, t, tint);
    run = [];
  };
  for (const r of row) { if (r.bl && dtOpen(f, r.bl)) run.push(r); else flush(); }
  flush();
}
function dtDress(b, d) {
  const A = ARCH[b.key], city = CITY.T.key;
  if (!A || A.mon || !A.lot) return;
  const f = A.front || d.f;
  if (!f) return;
  const h = phash(b.id, 11), h2 = phash(b.id, 12), h3 = phash(b.id, 13);
  const glass = b.mat === 3, signs = DT_SIGNS[city] || DT_SIGNS.nyc;
  const darker = [b.tint[0] * 0.78, b.tint[1] * 0.78, b.tint[2] * 0.78], light = [Math.min(1.3, b.tint[0] * 1.12 + 0.08), Math.min(1.3, b.tint[1] * 1.12 + 0.08), Math.min(1.3, b.tint[2] * 1.12 + 0.08)];
  const row0 = frontRow(b, 0, f), wide = row0.length;
  // the shop windows on the street, a band for the signs above them, and now and then an awning
  if (b.ny >= 2 && city !== 'cairo' || city === 'cairo' && h < 0.5) {
    const sc = signs[Math.floor(h2 * signs.length)];
    dtRun(f, row0, 0, 0.25, 1.35, 0.05, DT_GLASS, 0.5);
    for (const r of row0) if (r.bl && (r.bl.ix + r.bl.iz) % 2 === 1) dtFace(f, r, 0.05, 0.25, 0.3, 1.35, 0.06, darker);   // the piers between the windows
    dtRun(f, row0, 0, 1.62, 0.34, 0.08, sc);
    if (h3 < 0.45 && city !== 'tokyo') dtRun(f, row0, 0, 1.98, 0.12, 0.9, sc);
  }
  // the ledges between floors and the cornice at the top of the front
  if (!glass) {
    const every = city === 'paris' ? 99 : b.ny >= 8 ? 3 : 2;   // Paris draws its own lines: the balconies
    for (let iy = every; iy < b.ny; iy += every) dtRun(f, frontRow(b, iy, f), 0, iy * BS - 0.08, 0.16, 0.14, darker);
    dtRun(f, frontRow(b, b.ny - 1, f), 0, b.ny * BS - 0.3, 0.3, 0.3, light);
  } else {
    // a glass tower: the frame of its curtain wall, a mullion every block up the front
    for (const r of frontRow(b, 0, f)) if (r.bl && (r.bl.ix + r.bl.iz) % 2 === 0) {   // one tall mullion up the whole front, every other block
      const col = []; for (let iy = 0; iy < b.ny; iy++) { const q = frontRow(b, iy, f).find(x => x.bl && x.bl.ix === r.bl.ix && x.bl.iz === r.bl.iz); if (!q) break; col.push(q); }
      if (col.length) dtFace(f, col[0], 0, 0, 0.1, col.length * BS, 0.06, [0.5, 0.54, 0.6], -0.95);
    }
  }
  // the terraces of a building that steps back: a parapet along the edge of each one
  if (A.dt && A.dt.steps) for (const s of A.dt.steps) dtTerraceRail(b, s, light);
  // what each city hangs on its fronts
  if (city === 'nyc' && !glass && A.kind === 'mid' && b.ny >= 3 && wide >= 2 && h < 0.7) dtFireEscape(b, f, h2);
  if (city === 'tokyo') dtKanban(b, f, h, h2, signs);
  if (city === 'paris' && A.haus) dtParis(b, f, h, h2);
  if (city === 'rio' && b.ny >= 3) dtRioBalconies(b, f, glass);
  if (city === 'cdmx' && !glass && b.ny >= 3 && h < 0.5) dtBalconies(b, f, DT_IRON, 1);
  if ((city === 'gdl' || city === 'rome') && !glass && b.ny >= 2 && h < 0.55) dtBalconies(b, f, DT_IRON, 1);   // the iron balconies of the Centro and of Monti
  if (city === 'cairo') dtCairo(b, f, h, h2);
  dtRoof(b, city, glass, h, h2, h3);
}
// the parapet round the terrace a setback leaves at floor s
function dtTerraceRail(b, s, tint) {
  for (const bl of b.blocks) {
    if (bl.iy !== s - 1 || blockAt(b, bl.ix, s, bl.iz)) continue;
    const y = s * BS;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (blockAt(b, bl.ix + dx, s - 1, bl.iz + dz)) continue;   // the edge is only where the floor ends
      dtTrim(bl, bl.x + dx * 0.92, y, bl.z + dz * 0.92, dx ? 0.16 : 2.0, 0.45, dz ? 0.16 : 2.0, tint);
    }
  }
}
// New York: the iron fire escape down the front of a walk-up, a landing on each floor and the ladders between them
function dtFireEscape(b, f, h) {
  const n = frontRow(b, 1, f).length;
  if (!n) return;
  const k = Math.floor(h * n), cols = n >= 4 ? [k % n, (k + 2) % n] : [k % n];
  for (const c of cols) for (let iy = 1; iy < b.ny; iy++) {
    const r = frontRow(b, iy, f)[c];
    if (!r || !r.bl) continue;
    const y = iy * BS + 0.05;
    dtFace(f, r, 0, y, 1.9, 0.1, 0.62, DT_IRON);                // the landing
    dtFace(f, r, 0.56, y + 0.1, 1.9, 0.5, 0.05, DT_IRON);       // its railing
    dtFace(f, r, 0.3, y - BS + 0.15, 0.12, BS - 0.15, 0.08, DT_IRON, (iy % 2 ? 0.55 : -0.55));   // the ladder to the floor below
  }
}
// Tokyo: the tall signs that stand out from the corner of a front, lit at night, and the signs over the shops
function dtKanban(b, f, h, h2, signs) {
  if (b.ny < 2 || b.mat === 3 && b.ny > 8) return;
  const row = frontRow(b, 0, f), r0 = row[h < 0.5 ? 0 : row.length - 1];
  if (!r0 || !r0.bl || h2 > 0.75) return;
  const c = signs[Math.floor(h * 97) % signs.length], floors = Math.min(b.ny - 1, 1 + Math.floor(h2 * 4));
  const end = h < 0.5 ? -1 : 1;
  for (let iy = 1; iy <= floors; iy++) {
    const r = frontRow(b, iy, f)[h < 0.5 ? 0 : row.length - 1];
    if (!r || !r.bl) break;
    dtFace(f, r, 0, iy * BS - 0.4, 0.2, BS, 1.1, iy === 1 ? c : c, end * 0.7);
  }
  // little signs between the windows of the upper floors
  if (h2 < 0.3) for (let iy = 1; iy < Math.min(b.ny, 4); iy++) for (const r of frontRow(b, iy, f)) if (r.bl && phash(b.id * 7 + iy, r.bl.ix + r.bl.iz) < 0.3) dtFace(f, r, 0, iy * BS + 1.2, 1.4, 0.5, 0.08, signs[(iy + r.bl.ix + r.bl.iz) % signs.length]);
}
// Paris: the wrought-iron balcony of the second floor along the whole front, the window guards of the others, dormers
function dtParis(b, f, h, h2) {
  const rail = [0.12, 0.12, 0.14];
  const row1 = frontRow(b, 1, f);
  dtRun(f, row1, 0, BS + 0.02, 0.08, 0.5, [0.86, 0.82, 0.74]); dtRun(f, row1, 0.45, BS + 0.1, 0.42, 0.05, rail);
  for (let iy = 2; iy < b.ny; iy++) for (const r of frontRow(b, iy, f)) {
    if (!r.bl) continue;
    if ((r.bl.ix + r.bl.iz + iy) % 2 === 0 || iy === b.ny - 1) dtFace(f, r, 0, iy * BS + 0.35, 1.0, 0.3, 0.06, rail);
  }
  // dormer windows in the zinc of the mansard, one over each block of the front
  for (const r of frontRow(b, b.ny - 1, f)) if (r.bl) dtFace(f, r, -0.9, b.ny * BS + 0.2, 0.7, 0.85, 0.5, [0.9, 0.88, 0.84]);
  // a café's awning in red or green on half the corners
  if (h < 0.5) dtRun(f, frontRow(b, 0, f), 0, 1.75, 0.14, 1.1, h2 < 0.5 ? [0.62, 0.12, 0.12] : [0.16, 0.36, 0.22]);
}
// Rio: on the beach front the balconies run the whole width of every floor, with a glass rail
function dtRioBalconies(b, f, glass) {
  for (let iy = 1; iy < b.ny; iy++) {
    const row = frontRow(b, iy, f);
    dtRun(f, row, 0, iy * BS + 0.5, 1.0, 0.04, DT_GLASS, 0.3);   // the windows and doors behind the balcony
    dtRun(f, row, 0, iy * BS, 0.14, 0.75, DT_WHITE); dtRun(f, row, 0.7, iy * BS + 0.14, 0.5, 0.05, [0.62, 0.8, 0.86]);
    // on the sides that look onto a street, a row of windows on every floor
    for (const g of f.ax === 'x' ? [{ ax: 'z', s: 1 }, { ax: 'z', s: -1 }] : [{ ax: 'x', s: 1 }, { ax: 'x', s: -1 }]) dtRun(g, frontRow(b, iy, g), 0, iy * BS + 0.55, 0.85, 0.04, DT_GLASS, 0.6);
  }
}
// a small iron balcony in front of each window, on every floor but the ground
function dtBalconies(b, f, tint, every) {
  for (let iy = 1; iy < b.ny; iy += every) for (const r of frontRow(b, iy, f)) if (r.bl && (r.bl.ix + r.bl.iz + iy) % 2 === 0) {
    dtFace(f, r, 0, iy * BS + 0.02, 1.3, 0.1, 0.5, [0.7, 0.68, 0.64]);
    dtFace(f, r, 0.45, iy * BS + 0.1, 1.3, 0.4, 0.05, tint);
  }
}
// Giza's town: air units and satellite dishes on the fronts, the iron rods left for a floor still to come
function dtCairo(b, f, h, h2) {
  for (let iy = 1; iy < b.ny; iy++) for (const r of frontRow(b, iy, f)) if (r.bl && phash(b.id + iy * 13, r.bl.ix * 7 + r.bl.iz) < 0.3) dtFace(f, r, 0, iy * BS + 0.4, 0.8, 0.55, 0.45, [0.82, 0.82, 0.8], 0.4);
}
// on the roof: a machine room, air units, an antenna, and each city's own things
function dtRoof(b, city, glass, h, h2, h3) {
  const tops = []; let maxY = -1;
  for (let iz = 0; iz < b.nz; iz++) for (let ix = 0; ix < b.nx; ix++) { const t = colTop(b, ix, iz); if (t) { tops.push(t); if (t.iy > maxY) maxY = t.iy; } }
  const core = tops.filter(t => t.iy === maxY);
  if (!core.length) return;
  const pick = (k) => core[Math.floor(phash(b.id, 40 + k) * core.length)];
  const y = maxY * BS + BS;
  const bigEnough = core.length >= 4;
  if (city === 'paris') {   // over the zinc of the mansard only the chimney pots of the party walls, and an old aerial
    for (let k = 0; k < Math.min(2, Math.ceil(core.length / 4)); k++) { const t = pick(20 + k); dtTrim(t, t.x, y + 1.3, t.z + (phash(b.id, 30 + k) - 0.5), 0.95, 0.45, 0.24, [0.78, 0.46, 0.36]); }   // a row of pots on a stack
    if (h2 < 0.3) { const t = pick(9); dtTrim(t, t.x, y + 1.3, t.z, 0.06, 1.8, 0.06, DT_IRON); }
    return;
  }
  if (bigEnough && h < 0.7) { const t = pick(1); addProp('box', [t], t.x, y, t.z, 1.6, 1.1, 1.4, [0.62, 0.6, 0.58]); }   // the stair or lift room
  const units = Math.min(4, Math.floor(core.length / 2));
  for (let k = 0; k < units; k++) { const t = pick(2 + k); dtTrim(t, t.x + (phash(b.id, 60 + k) - 0.5) * 1.0, y, t.z + (phash(b.id, 70 + k) - 0.5) * 1.0, 0.8, 0.5, 0.6, [0.74, 0.76, 0.8]); }
  if (h2 < 0.45) { const t = pick(9); dtTrim(t, t.x + 0.6, y, t.z - 0.6, 0.08, 2.4 + h3 * 2, 0.08, DT_IRON); }   // an antenna
  if (city === 'cairo' || city === 'rio' || city === 'cdmx') {
    if (h3 < 0.55) { const t = pick(11); dtTrim(t, t.x - 0.5, y + 0.3, t.z + 0.4, 0.9, 0.9, 0.08, DT_WHITE, { ry: 0.7 }); dtTrim(t, t.x - 0.5, y, t.z + 0.4, 0.1, 0.4, 0.1, DT_GREY); }   // a satellite dish
  }
  if (city === 'cairo' && b.ny <= 4 && h < 0.55) {   // the rods of the next floor, and a water tank
    for (const c of core) if ((c.ix + c.iz) % 2 === 0) for (const [dx, dz] of [[-0.8, -0.8], [0.8, 0.8]]) dtTrim(c, c.x + dx, y, c.z + dz, 0.07, 1.4, 0.07, [0.35, 0.22, 0.16]);
    const t = pick(12); addProp('tank', [t], t.x, y, t.z, 1.1, 1.2, 1.1, [0.9, 0.9, 0.88]);
  }
  if (city === 'rio' && bigEnough && h3 > 0.6) { const t = pick(13); dtTrim(t, t.x, y, t.z, 1.8, 0.2, 1.8, [0.3, 0.68, 0.95]); }   // a pool on the roof
  if (city === 'tokyo' && !glass && b.ny >= 3 && h3 < 0.3) {   // a billboard on legs over the roof
    const t = pick(14), s = DT_SIGNS.tokyo[Math.floor(h * 6) % 6];
    dtTrim(t, t.x, y, t.z, 0.1, 1.2, 0.1, DT_IRON); dtTrim(t, t.x, y + 1.2, t.z, 2.6, 1.3, 0.12, s);
  }
}
