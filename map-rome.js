'use strict';
// Rome: the Colosseum and the Via dei Fori Imperiali that runs from it to the Piazza Venezia, in metres from the middle
// of the Colosseum (41.8902, 12.4922), u east and v north. Drawn by hand from published coordinates and sizes
// (Wikipedia, the Parco archeologico del Colosseo):
//   the Colosseum, an ellipse of 189 by 156 m, 48 m high, its outer ring standing whole on the north side only · the
//   Arch of Constantine 41.8898, 12.4906, 25.9 m wide and 21 m high · the Arch of Titus 41.8906, 12.4885 · the Temple of
//   Venus and Rome 41.8909, 12.4891, 145 by 100 m · the Basilica of Maxentius 41.8917, 12.4886 · the Vittoriano 41.8946,
//   12.4831, 135 m wide and 70 m high (81 with its quadrigae) · Trajan's Column 41.8958, 12.4843, 35 m
// The Palatine hill, the Forum, the Imperial Forums along the via dei Fori Imperiali and the park of the Colle Oppio are
// where those points put them, to within some tens of metres; the streets of Monti and the Celio, with their ochre and
// terracotta palazzi, follow the pattern of those quarters, not surveyed one by one. One unit is 7.1 m (1/0.14): a block
// of the game is 14.3 m, about four floors.

const RO = realFrame(0.14, 35, -7.6);
const RO_FORI = [[-50, 30], [-726, 470]];   // the via dei Fori Imperiali, from the Colosseum to the Piazza Venezia
const RO_SITES = {
  colosseo: [-110, 110, -95, 95], piazza: [-160, 150, -120, 115], constantine: [-150, -115, -60, -30], venus: [-290, -170, 25, 130],
  palatine: [-640, -150, -420, -55], forum: [-560, -300, 40, 300], basilica: [-345, -250, 140, 205], vittoriano: [-830, -680, 425, 560],
  oppio: [100, 360, 120, 420], ludus: [130, 220, -60, 0],
};
function roForiDist(u, v) { return segDist(u, v, RO_FORI[0], RO_FORI[1]); }
const RO_ST = [
  { pts: [RO_FORI[0], RO_FORI[1]], half: 16 },                                // the via dei Fori Imperiali
  { pts: [[-140, -40], [-150, -440]], half: 12 },                             // via di San Gregorio, past the Arch of Constantine
  { pts: [[120, -20], [420, -80]], half: 9 },                                 // via Labicana
  { pts: [[80, -110], [300, -300], [420, -360]], half: 8 },                   // via Claudia, up to the Celio
  { pts: [[60, 110], [140, 160], [420, 200]], half: 8 },                      // via Nicola Salvi and via degli Annibaldi
  { pts: [[-330, 330], [-120, 500], [60, 560]], half: 9 },                    // via Cavour
  { pts: [[-560, 380], [-520, 560]], half: 7 }, { pts: [[-420, 360], [-380, 560]], half: 7 }, { pts: [[-280, 400], [-240, 560]], half: 7 },   // the streets of Monti
  { pts: [[-650, 470], [-120, 470]], half: 6 }, { pts: [[-260, 300], [-40, 300], [60, 330]], half: 6 },
  { pts: [[150, -150], [150, -440]], half: 7 }, { pts: [[280, -100], [280, -440]], half: 7 }, { pts: [[40, -260], [420, -260]], half: 6 }, { pts: [[40, -390], [420, -390]], half: 6 },   // the Celio
  { pts: [[220, 220], [220, 560]], half: 6 }, { pts: [[360, 200], [360, 560]], half: 7 }, { pts: [[60, 560], [420, 560]], half: 7 },
  { pts: [[-830, 420], [-680, 420]], half: 12 },                              // the Piazza Venezia, below the Vittoriano
];
const RO_COL = [[1.08, 0.78, 0.46], [0.98, 0.62, 0.4], [1.1, 0.9, 0.64], [0.86, 0.5, 0.36], [1.12, 1.0, 0.8], [1.04, 0.7, 0.52]];
const RO_TRAV = [1.08, 0.98, 0.8];   // travertine
function roReserved(u0, u1, v0, v1) {
  for (const k in RO_SITES) { const r = RO_SITES[k]; if (u1 > r[0] && u0 < r[1] && v1 > r[2] && v0 < r[3]) return true; }
  const u = (u0 + u1) / 2, v = (v0 + v1) / 2;
  if (roForiDist(u, v) < 70) return true;   // the Imperial Forums along the road, kept open as ruins
  if (Math.hypot(u / 1.25, v) < 150) return true;   // the piazza round the Colosseum
  return false;
}

// ---- the monuments ---------------------------------------------------------------------------------------------------------
function roItems() {
  const F = RO, out = [];
  const add = it => { if (it) out.push(it); };
  // the Colosseum (80 AD): four storeys of arches round the ellipse, the outer ring whole on the north, broken on the south
  // where the inner ring shows; the arena open in the middle
  const NX = 14, NZ = 11, ha = (NX - 1) / 2, hb = (NZ - 1) / 2;
  add(siteItem(F, 'RO_COLOSSEO', 0, 0, NX, NZ, 4, { mat: 2, name: 'el Coliseo', mon: true, front: { ax: 'z', s: -1 },
    shape: (ix, iy, iz) => {
      const e = Math.hypot((ix - ha) / (ha + 0.5), (iz - hb) / (hb + 0.5));
      if (e > 1.02 || e < 0.5) return 0;                      // outside it, and the arena
      const outer = e > 0.84, south = iz > hb && Math.abs(ix - ha) < ha * 0.75;
      if (outer && south) return iy < 1 + (ix % 3 === 0 ? 1 : 0) ? 2 : 0;   // the south side lost its outer ring: ragged stumps
      if (!outer) return iy < (e > 0.72 ? 3 : e > 0.6 ? 2 : 1) ? 2 : 0;   // the stepped seating inside, down to the arena
      return 2;
    },
    paint: (ix, iy, iz) => {
      const e = Math.hypot((ix - ha) / (ha + 0.5), (iz - hb) / (hb + 0.5));
      return e > 0.84 ? [RO_TRAV[0], RO_TRAV[1], RO_TRAV[2], 1] : [0.96, 0.84, 0.66];   // the arcades outside, brick and tufa within
    } }));
  // the Arch of Constantine (315), its three passages, on the old triumphal way
  add(siteItem(F, 'RO_COSTANTINO', -133, -44, 2, 1, 2, { mat: 2, name: 'el Arco de Constantino', mon: true, front: { ax: 'z', s: 1 }, paint: () => [1.12, 1.06, 0.92] }));
  // the Arch of Titus (81) at the top of the Sacra Via
  add(siteItem(F, 'RO_TITO', -307, 44, 1, 1, 1, { mat: 2, name: 'el Arco de Tito', mon: true, front: { ax: 'x', s: 1 }, paint: () => [1.1, 1.02, 0.86] }));
  // the Temple of Venus and Rome (135): its great platform and the stumps of its colonnade, the two apses
  add(lotItem(F, 'RO_VENERE', -285, -175, 30, 125, 1, { mat: 2, name: 'el Templo de Venus y Roma', mon: true, front: { ax: 'x', s: 1 },
    shape: (ix, iy, iz) => { const nx = ARCH.RO_VENERE.nx, nz = ARCH.RO_VENERE.nz; return ix === 0 || iz === 0 || ix === nx - 1 || iz === nz - 1 || (ix === Math.floor(nx / 2) && iz > 1 && iz < nz - 2) ? 2 : 0; },
    paint: () => [1.06, 0.96, 0.8] }));
  // the Basilica of Maxentius (312): the three great vaults of its north aisle, all that stands
  add(lotItem(F, 'RO_MASSENZIO', -345, -252, 172, 205, 3, { mat: 2, name: 'la Basílica de Majencio', mon: true, front: { ax: 'z', s: -1 },
    shape: (ix, iy) => iy === 2 || ix % 2 === 0 ? 2 : 0, paint: () => [0.88, 0.62, 0.46] }));
  // the Vittoriano (1911): the white altar of the nation, its terraces up to the long curved colonnade
  add(lotItem(F, 'RO_VITTORIANO', -822, -686, 430, 552, 5, { mat: 2, name: 'el Vittoriano', mon: true, front: { ax: 'z', s: -1 },
    shape: (ix, iy, iz) => { const nz = ARCH.RO_VITTORIANO.nz; return iz <= nz - 1 - iy * 1 || iy >= 3 && iz >= nz - 3 ? 2 : 0; },   // stepping back from the piazza
    paint: (ix, iy) => iy >= 3 ? [1.3, 1.28, 1.22, 1] : [1.28, 1.26, 1.2] }));
  // the ruins of the Forum below the Palatine: low walls and the stumps of temples, and the Palatine's palaces
  let k = 0;
  for (const [u0, u1, v0, v1] of [[-520, -470, 120, 160], [-470, -420, 180, 220], [-430, -380, 90, 130], [-540, -490, 230, 270], [-390, -350, 220, 260], [-600, -540, -250, -170], [-500, -400, -320, -240], [-380, -300, -200, -140], [-560, -470, -150, -90], [-420, -330, -400, -330]])
    add(lotItem(F, 'RO_RUDERI' + k, u0, u1, v0, v1, 1, { mat: 2, name: 'unas ruinas', front: { ax: 'z', s: 1 }, shape: ((q) => (ix, iy, iz) => { const A = ARCH['RO_RUDERI' + q], edge = ix === 0 || iz === 0 || ix === A.nx - 1 || iz === A.nz - 1; return edge && mh(ix * 3 + q, iz * 5 + q) > 0.3 ? 2 : 0; })(k++), paint: () => [0.92, 0.72, 0.56], weight: 0.6 }));
  // the Ludus Magnus, the gladiators' school beside the Colosseum
  add(lotItem(F, 'RO_LUDUS', 132, 218, -58, -2, 1, { mat: 2, name: 'el Ludus Magnus', front: { ax: 'z', s: 1 }, shape: (ix, iy, iz) => { const A = ARCH.RO_LUDUS; return ix === 0 || iz === 0 || ix === A.nx - 1 || iz === A.nz - 1 ? 2 : 0; }, paint: () => [0.86, 0.6, 0.44], weight: 0.6 }));
  // the palazzi of Monti and the Celio: four to six floors in ochre, terracotta and cream
  fillLots(F, add, () => 'ROL' + (k++), { u0: -840, u1: 430, v0: -440, v1: 600, streets: RO_ST, reserved: roReserved, maxA: 3, maxB: 3, gap: 4,
    zone: (u, v, h) => {
      const floors = h < 0.2 ? 1 : h < 0.85 ? 2 : 3;
      return { floors, mat: 2, col: RO_COL[Math.floor(h * 43) % RO_COL.length], plain: true, roma: true };
    } });
  return out;
}

// ---- the ground: the piazza round the Colosseum, the forums, the Palatine's green, the Colle Oppio ----------------------------------
function roPaint(g) {
  const F = RO, P = mapPen(F, g);
  const ASPH = '#4c4b50', COBBLE = '#6f665e', PAVE = '#c4b39a', GRASS = '#7a8f52', DRY = '#a89a6c', RUIN = '#b5a184';
  g.fillStyle = '#a59784'; g.fillRect(-200, -202, 400, 280);
  // the Palatine and the Forum: dry grass, the paths, the dug-out ground of the ruins
  let r = RO_SITES.palatine; P.rect(r[0], r[1], r[2], r[3], GRASS);
  r = RO_SITES.forum; P.rect(r[0], r[1], r[2], r[3], RUIN);
  P.line([[-560, 160], [-300, 60], [-200, 20]], 10, PAVE);   // the Sacra Via
  r = RO_SITES.oppio; P.rect(r[0], r[1], r[2], r[3], GRASS);
  // the Imperial Forums either side of their road: the excavated paving, a step below the street
  P.line(RO_FORI, 130, RUIN); for (const s of [-1, 1]) P.line(RO_FORI.map(p => [p[0] + s * 16, p[1] + s * 25]), 6, DRY);
  for (const s of RO_ST) { P.line(s.pts, s.half * 2, PAVE); P.line(s.pts, Math.max(4, s.half * 2 - 6), s === RO_ST[0] ? ASPH : COBBLE); }
  // the piazza round the Colosseum, the base of the Meta Sudans, the paving where the Colossus of Nero stood
  P.circle(0, 0, 150, PAVE); P.circle(-95, -10, 9, '#9c8a70'); P.rect(-140, -125, 28, 40, '#b8a688');
  // the Piazza Venezia and its round garden
  P.rect(-840, -680, 380, 430, ASPH); P.circle(-760, 400, 22, GRASS);
}

// ---- the life of the street: umbrella pines, Vespas, the horse carriages, the column of Trajan -------------------------------------
function roStreet(H) {
  const F = RO, { r, free, car, bench, addItem, part, trafficLight } = H;
  const at = (u, v) => [F.x(u), F.z(v)];
  const MARBLE = [1.18, 1.14, 1.04];
  // Trajan's Column (113): the spiral of its reliefs up the shaft, Saint Peter on the top
  let p = at(-655, 580);
  const col = [part(false, 0, 0, 0, 1.7, 1.2, 1.7, MARBLE)];
  for (let i = 0; i < 8; i++) col.push(part(false, 0, 1.2 + i * 0.5, 0, 0.9 - i * 0.02, 0.5, 0.9 - i * 0.02, i % 2 ? MARBLE : [1.08, 1.02, 0.9]));
  col.push(part(false, 0, 5.2, 0, 1.1, 0.25, 1.1, MARBLE), part(false, 0, 5.45, 0, 0.3, 0.7, 0.3, [0.46, 0.38, 0.26]));
  addItem('mon', p[0], p[1], 0, 1.0, col, { name: 'la Columna de Trajano', len: 6, pts: 1200 });
  // the umbrella pines: on the Palatine, the Colle Oppio, along the via dei Fori Imperiali and the via di San Gregorio
  const pine = (u, v) => {
    const q = at(u, v); if (!free(q[0], q[1], 1.2)) return;
    const h = 3.2 + r() * 1.2, G = [0.26, 0.42, 0.24];
    addItem('tree', q[0], q[1], r() * 6.28, 1.3, [part(false, 0, 0, 0, 0.3, h, 0.3, [0.5, 0.36, 0.28]), part(false, 0, h, 0, 3.4, 0.7, 3.2, G), part(false, 0.4, h + 0.5, -0.3, 2.4, 0.5, 2.2, [0.3, 0.48, 0.28])]);
  };
  for (let k = 0; k < 40; k++) pine(-630 + r() * 470, -410 + r() * 340);
  for (let k = 0; k < 30; k++) pine(110 + r() * 240, 130 + r() * 280);
  for (let t = 0; t < 1; t += 0.035) for (const s of [-1, 1]) { const u = RO_FORI[0][0] + (RO_FORI[1][0] - RO_FORI[0][0]) * t, v = RO_FORI[0][1] + (RO_FORI[1][1] - RO_FORI[0][1]) * t; if (r() < 0.7) pine(u + s * 15, v + s * 23); }
  for (let v = -430; v < -70; v += 22) for (const u of [-168, -122]) if (r() < 0.6) pine(u, v);
  // the botticelle, the horse carriages for the tourists, by the Colosseum; and the Vespas parked everywhere
  const carriage = (u, v, yaw) => {
    const q = at(u, v); if (!free(q[0], q[1], 1.2)) return;
    const Hc = [0.5, 0.34, 0.22], B = [0.12, 0.12, 0.14];
    addItem('car', q[0], q[1], yaw, 1.4, [part(false, 0, 0.6, 1.4, 0.55, 0.7, 1.5, Hc), part(false, 0, 1.3, 2.0, 0.35, 0.5, 0.5, Hc), part(false, 0, 0, 1.4, 0.4, 0.6, 1.2, Hc),
      part(false, 0, 0.5, -0.7, 1.4, 0.9, 1.8, B), part(false, 0, 1.4, -1.0, 1.5, 0.12, 1.4, B)], { tint: B });
  };
  for (let k = 0; k < 4; k++) carriage(-170 + k * 20, -100, 0);
  const VES = [[0.6, 0.82, 0.74], [0.85, 0.2, 0.18], [1.1, 1.08, 1.0], [0.2, 0.3, 0.55], [0.95, 0.78, 0.3]];
  const vespa = (x, z, yaw) => { const c = VES[Math.floor(r() * VES.length)]; return addItem('car', x, z, yaw, 0.8, [part(false, 0, 0.2, 0, 0.5, 0.5, 1.5, c), part(false, 0, 0.7, 0.55, 0.45, 0.6, 0.2, c), part(false, 0, 1.25, 0.55, 0.7, 0.08, 0.08, [0.15, 0.15, 0.16]), part(false, 0, 0.7, -0.3, 0.45, 0.2, 0.7, [0.2, 0.16, 0.14])], { tint: c }); };
  for (const s of RO_ST) {
    const P = s.pts;
    for (let i = 1; i < P.length; i++) {
      const a = P[i - 1], b = P[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nu = -(b[1] - a[1]) / L, nv = (b[0] - a[0]) / L, yaw = Math.atan2(b[0] - a[0], -(b[1] - a[1]) || 1e-6);
      for (let t = 6; t < L; t += 12) {
        if (r() > 0.22) continue;
        const sd = r() < 0.5 ? 1 : -1, off = Math.max(1.4, s.half - 4), q = at(a[0] + (b[0] - a[0]) * t / L + nu * sd * off, a[1] + (b[1] - a[1]) * t / L + nv * sd * off);
        if (free(q[0], q[1], 1.0)) (r() < 0.45 ? vespa(q[0], q[1], yaw + Math.PI / 2) : car(q[0], q[1], yaw, r));
      }
    }
  }
  for (const [u, v] of [[-120, -150], [-60, -140], [40, -150], [100, -110], [80, 130]]) { const q = at(u, v); if (free(q[0], q[1], 1)) bench(q[0], q[1], 0); }
  for (const [u, v] of [[-160, -30], [130, -30], [-100, 80], [-740, 430]]) { const q = at(u, v); if (free(q[0], q[1], 0.6)) trafficLight(q[0], q[1], 0, r()); }
}
function roLamps() {
  const F = RO, out = [];
  for (let t = 0; t < 1; t += 0.05) for (const s of [-1, 1]) out.push([F.x(RO_FORI[0][0] + (RO_FORI[1][0] - RO_FORI[0][0]) * t + s * 12), F.z(RO_FORI[0][1] + (RO_FORI[1][1] - RO_FORI[0][1]) * t + s * 18)]);
  for (let a = 0; a < 6.28; a += 0.4) out.push([F.x(Math.cos(a) * 140), F.z(Math.sin(a) * 112)]);
  for (let v = -430; v < -60; v += 40) out.push([F.x(-128), F.z(v)]);
  return out.filter(p => p[0] > -99 && p[0] < 99 && p[1] > -99 && p[1] < 66);
}

// ---- dressing: the Colosseum's arches and attic, the arches' attics, the Vittoriano's quadrigae, the tiled roofs of Rome -------------
function roDeco(b, d) {
  const A = ARCH[b.key], top = iy => floorBlocks(b, iy);
  if (b.key === 'RO_COLOSSEO') {
    // the cornice of the attic, all round the standing outer ring, and the masts that held the awning
    for (const bl of b.blocks) {
      if (bl.iy !== 3) continue;
      if ((bl.ix + bl.iz) % 2 === 0) pp('box', [bl], bl.x, bl.y + BS - 1, bl.z, 0.2, 1.2, 0.2, [1.04, 0.94, 0.76]);
      pp('box', [bl], bl.x, bl.y + BS - 1, bl.z, BS + 0.1, 0.25, BS + 0.1, [1.1, 1.0, 0.82]);
    }
    return true;
  }
  if (b.key === 'RO_COSTANTINO') {
    // the attic with its inscription, the four columns on each face and the dark passages
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) pp('box', d.all, d.x0 + 0.6 + i * 0.95, 0.3, b.cz + s * (BS / 2 + 0.15), 0.25, 2.6, 0.25, [1.0, 0.9, 0.72]);
      pp('box', d.all, b.cx, 0, b.cz + s * (BS / 2 + 0.05), 1.1, 2.2, 0.1, [0.2, 0.17, 0.15]);
      for (const dx of [-1.5, 1.5]) pp('box', d.all, b.cx + dx, 0, b.cz + s * (BS / 2 + 0.05), 0.6, 1.3, 0.1, [0.2, 0.17, 0.15]);
    }
    pp('box', top(1), b.cx, d.top, b.cz, BS * 2, 0.5, BS, [1.12, 1.06, 0.92]);
    return true;
  }
  if (b.key === 'RO_TITO') { pp('box', d.all, b.cx + 1.05, 0, b.cz, 0.1, 1.4, 0.8, [0.2, 0.17, 0.15]); pp('box', d.all, b.cx - 1.05, 0, b.cz, 0.1, 1.4, 0.8, [0.2, 0.17, 0.15]); return true; }
  if (b.key === 'RO_VENERE') {   // the columns that were stood up again, along the platform's edge
    for (const bl of b.blocks) if ((bl.ix + bl.iz) % 2 === 0) pp('box', [bl], bl.x, bl.y + BS - 1, bl.z, 0.4, 1.6, 0.4, [1.12, 1.06, 0.92]);
    return true;
  }
  if (b.key === 'RO_VITTORIANO') {
    // the bronze quadrigae on the two propylaea, the equestrian Victor Emmanuel in front, the colonnade's columns
    for (const ix of [0, b.nx - 1]) { const bl = blockAt(b, ix, 4, b.nz - 1) || blockAt(b, ix, 3, b.nz - 1); if (bl) { pp('box', [bl], bl.x, bl.y + BS - 1, bl.z, 1.6, 1.2, 1.0, [0.42, 0.44, 0.3]); pp('box', [bl], bl.x, bl.y + BS + 0.2, bl.z, 0.4, 1.2, 0.4, [0.5, 0.52, 0.36]); } }
    for (let ix = 1; ix < b.nx - 1; ix++) { const bl = blockAt(b, ix, 3, b.nz - 2); if (bl) pp('box', [bl], bl.x, bl.y + BS - 1, bl.z + 1.1, 0.35, 1.0, 0.35, [1.3, 1.28, 1.22]); }
    const base = blockAt(b, Math.floor(b.nx / 2), 1, 1); if (base) pp('box', [base], b.cx, base.y + BS - 1, base.z - 0.5, 1.2, 1.6, 2.2, [0.42, 0.44, 0.3]);
    return true;
  }
  if (b.key.startsWith('RO_')) return false;
  if (A && A.roma) {
    // the shallow roofs of terracotta tiles, the green shutters, and now and then a roof terrace with its pergola
    if (d.h1 < 0.7) pp('roof', d.all, b.cx, d.top, b.cz, b.nx * BS - 0.2, 1.0, b.nz * BS - 0.2, [0.74, 0.36, 0.24]);
    else { pp('box', d.all, b.cx, d.top, b.cz, b.nx * BS - 0.1, 0.4, b.nz * BS - 0.1, [b.tint[0] * 0.86, b.tint[1] * 0.86, b.tint[2] * 0.86]); pp('box', [d.corner(0, 0)], d.bx(0), d.top + 0.4, d.bz(0), 1.6, 0.9, 1.6, [0.3, 0.5, 0.26]); }
    return true;
  }
  return false;
}

cityWords('Roma', 'Rome'); cityWords('el Coliseo', 'the Colosseum'); cityWords('el Arco de Constantino', 'the Arch of Constantine'); cityWords('el Arco de Tito', 'the Arch of Titus');
cityWords('el Templo de Venus y Roma', 'the Temple of Venus and Roma'); cityWords('la Basílica de Majencio', 'the Basilica of Maxentius'); cityWords('el Vittoriano', 'the Vittoriano');
cityWords('unas ruinas', 'some ruins'); cityWords('el Ludus Magnus', 'the Ludus Magnus'); cityWords('la Columna de Trajano', "Trajan's Column");
THEMES.rome = {
  key: 'rome', name: 'ROMA', short: 'ROMA', label: ['Roma', 'Rome'], line: ['El Coliseo y los Foros Imperiales hasta el Vittoriano', 'The Colosseum and the Imperial Forums to the Vittoriano'],
  goalBlocks: 2650,   // the blocks that count as 100%: set so every city takes about the same time (city.js goalTotal)
  items: roItems, paint: roPaint, street: roStreet, lamps: roLamps, deco: roDeco,
  itemK: { car: 0.4, tree: 0.66, bench: 0.5, light: 0.5, hydrant: 0.5, stop: 0.52, stat: 0.8, lamp: 0.46 },
  fuel: [[380, -420], [400, -420], [380, -400], [400, -400]].map(p => [RO.x(p[0]), RO.z(p[1])]),
  spawns: [[96, RO.z(-60)], [96, RO.z(200)], [RO.x(-150), 48], [RO.x(150), 48], [-96, RO.z(420)], [RO.x(-200), -94], [RO.x(220), -94]],
  cars: [[1.2, 1.2, 1.22], [0.14, 0.14, 0.16], [0.6, 0.62, 0.66], [0.75, 0.2, 0.18], [0.3, 0.45, 0.4], [0.95, 0.85, 0.65]],
  skyHide: () => true,
  bounds: [-96, 96, -94, 62],
  tint(b) {
    const A = ARCH[b.key];
    if (A && A.paintAll) return { c: A.paintAll };
    if (A && A.col) return { c: A.plain ? [A.col[0], A.col[1], A.col[2], 1] : A.col, plain: !!A.plain };
    return null;
  },
  backdrop(g) { roBackdrop(g); },
};
REAL_CITIES.push({ key: 'rome', num: 753 });   // the year, before our era, when Romulus founded Rome, as the Romans counted
SECRET_CITIES[753] = 'rome';

// the rest of Rome, low and the colour of its stone; on the skyline in their true directions from the Colosseum the
// dome of Saint Peter's 3.8 km to the west by north, the Janiculum's ridge, the domes of the centre, the Alban Hills
function roBackdrop(g) {
  const F = RO, spots = [];
  for (let u = -2400; u < 2200; u += 42) for (let v = -2000; v < 2200; v += 42) {
    const x = F.x(u), z = F.z(v);
    if (x > -100 && x < 100 && z > -100 && z < 64) continue;
    const h = mh(Math.round(u), Math.round(v)); if (h < 0.1) continue;
    spots.push({ x, z, w: (26 + h * 12) * F.S, d: (26 + mh(Math.round(v), Math.round(u)) * 12) * F.S, h: (2.2 + h * 2) * BS * 0.8, t: h });
  }
  const geo = makeBox(1, 1, 1, 2); geo.translate(0, 0.5, 0);
  const m = makeInstanced(geo, ps1Mat({ mat: 2, base: [1, 1, 1], texel: 8, tintAttr: true }), spots.length, { tint: true });
  const t = m.geometry.attributes.aTint.array;
  spots.forEach((p, i) => {
    _sm.compose(_sp.set(p.x, 0, p.z), _sq.identity(), _ss.set(p.w, p.h, p.d)); m.setMatrixAt(i, _sm);
    const c = RO_COL[Math.floor(p.t * 97) % RO_COL.length];
    t[i * 4] = c[0] * 0.9; t[i * 4 + 1] = c[1] * 0.9; t[i * 4 + 2] = c[2] * 0.9; t[i * 4 + 3] = -(0.05 + 0.4 * p.t);
  });
  m.count = spots.length; m.instanceMatrix.needsUpdate = true; m.geometry.attributes.aTint.needsUpdate = true; g.add(m);
  const place = (e, n, dist) => { const L = Math.hypot(e, n), dd = Math.min(dist, L); return { x: F.x(e / L * dd), z: F.z(n / L * dd), k: dd / L }; };
  const stone = ps1Mat({ mat: 0, base: [1.1, 1.04, 0.92], texel: 8, fogMax: 0.55 });
  // Saint Peter's: the basilica and Michelangelo's dome, 136 m
  let p = place(-3700, 900, 1300), s = F.S * p.k * 1.5;
  g.add(meshAt(makeBox(150 * s, 45 * s, 210 * s, 2), stone, p.x, 22 * s, p.z)); g.add(meshAt(makeBox(50 * s, 40 * s, 50 * s, 2), stone, p.x, 65 * s, p.z));
  farCone(g, p.x, p.z, 30 * s, 40 * s, [0.62, 0.7, 0.72], 0, 12); g.children[g.children.length - 1].position.y = 85 * s;
  // the Janiculum's ridge with its pines, west of the river; the Alban Hills far to the south-east
  for (let k = 0; k < 6; k++) farCone(g, F.x(-1700 - (k % 2) * 200), F.z(-900 + k * 380), 160, 18 + (k % 3) * 6, [0.38, 0.48, 0.32], 0, 12);
  for (let k = 0; k < 5; k++) farCone(g, F.x(1500 + k * 260), F.z(-2000 - (k % 2) * 300), 300, 40 + (k % 3) * 12, [0.46, 0.54, 0.5], 0, 12);
  // the domes of the centre beyond the Vittoriano: Sant'Andrea della Valle, the Gesù
  for (const [e, n] of [[-1500, 600], [-1200, 450]]) { p = place(e, n, 1300); s = F.S * p.k * 1.5; g.add(meshAt(makeBox(26 * s, 30 * s, 26 * s, 2), stone, p.x, 15 * s, p.z)); farCone(g, p.x, p.z, 14 * s, 22 * s, [0.66, 0.7, 0.7], 0, 10); g.children[g.children.length - 1].position.y = 30 * s; }
}
