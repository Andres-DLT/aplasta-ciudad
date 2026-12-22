'use strict';
// Paris: the Eiffel Tower and the axis it stands on, from the Trocadéro across the Seine by the Pont d'Iéna to the
// Champ de Mars, in metres from the middle of the tower (48.85837, 2.29448): u along the axis towards the École Militaire
// (133° from north) and v across it towards the north-east. Drawn by hand from published coordinates and sizes
// (Wikipedia, the Société d'exploitation de la tour Eiffel):
//   the tower 330 m, base 125 m square, first floor 57 m, second 116 m, top 276 m · Palais de Chaillot 48.8620, 2.2885
// The river, the quays, the bridge, the gardens of the Trocadéro and the Champ de Mars, the avenues of Suffren and
// La Bourdonnais and the boulevard de Grenelle with line 6 of the Métro on its viaduct are where those points put
// them, to within some tens of metres; the streets of the 7th, 15th and 16th arrondissements and their Haussmann
// buildings follow the pattern of those quarters, not surveyed one by one. One unit is 8.3 m (1/0.12): a block of the
// game is 16.7 m, about a Haussmann building with its roof.

const PA = realFrame(0.12, 2.4, -5.2);
const PA_RIVER = { u0: -275, u1: -140 };   // the Seine between its quays
const PA_ST = [
  { pts: [[-128, -700], [-122, 0], [-118, 800]], half: 14 },          // quai Branly
  { pts: [[-292, -700], [-290, 0], [-300, 800]], half: 14 },          // avenue de New York, on the north bank
  { pts: [[-60, -700], [-60, -90], [-60, 90], [-60, 800]], half: 9 },  // avenue Gustave Eiffel and rue de l'Université
  { pts: [[60, -700], [60, 800]], half: 7 },
  { pts: [[-120, -215], [800, -215]], half: 15 },                     // avenue de Suffren
  { pts: [[-120, 245], [800, 245]], half: 15 },                       // avenue de La Bourdonnais
  { pts: [[-110, -470], [800, -470]], half: 18 },                     // boulevard de Grenelle, under the Métro
  { pts: [[-120, 420], [800, 420]], half: 9 }, { pts: [[-120, 560], [800, 560]], half: 9 }, { pts: [[-118, 690], [800, 690]], half: 12 },   // rue Augereau, avenue Rapp side, avenue Bosquet
  { pts: [[-110, -340], [800, -340]], half: 7 }, { pts: [[-110, -600], [800, -600]], half: 8 },
  { pts: [[200, 245], [200, 800]], half: 7 }, { pts: [[360, 245], [360, 800]], half: 9 }, { pts: [[520, 245], [520, 800]], half: 7 }, { pts: [[680, 245], [680, 800]], half: 8 },   // rue Saint-Dominique, de Grenelle...
  { pts: [[200, -215], [200, -700]], half: 7 }, { pts: [[360, -215], [360, -700]], half: 9 }, { pts: [[520, -215], [520, -700]], half: 7 }, { pts: [[680, -215], [680, -700]], half: 8 },
  { pts: [[-118, 600], [200, 800]], half: 10 },                       // avenue Rapp, towards the Alma
  { pts: [[-800, -330], [-560, -150]], half: 12 }, { pts: [[-800, 330], [-560, 150]], half: 12 },   // the avenues up to the Trocadéro
  { pts: [[-560, -700], [-560, -300]], half: 10 }, { pts: [[-560, 300], [-560, 800]], half: 10 },  // avenue du Président Wilson, rue Benjamin Franklin
  { pts: [[-420, -700], [-420, -300]], half: 7 }, { pts: [[-420, 300], [-420, 800]], half: 7 }, { pts: [[-700, -700], [-700, -330]], half: 7 }, { pts: [[-700, 330], [-700, 800]], half: 7 },
  { pts: [[-800, -520], [-300, -520]], half: 6 }, { pts: [[-800, 520], [-300, 520]], half: 6 },
];
// the parks and the places that hold no ordinary building: u0, u1, v0, v1
const PA_SITES = {
  tower: [-65, 65, -65, 65], champ: [65, 820, -200, 230], troca: [-560, -300, -300, 300], chaillot: [-700, -560, -330, 330], place: [-860, -700, -160, 160],
  branly: [-112, -70, 180, 420], river: [PA_RIVER.u0 - 6, PA_RIVER.u1 + 6, -900, 900], gustave: [-112, -70, -200, 180],
};
const PA_STONE = [[1.12, 1.06, 0.92], [1.08, 1.02, 0.88], [1.14, 1.1, 1.0], [1.04, 0.96, 0.84], [1.1, 1.04, 0.94]];
const PA_ZINC = [0.42, 0.46, 0.52];
function paReserved(u0, u1, v0, v1) {
  for (const k in PA_SITES) { const r = PA_SITES[k]; if (u1 > r[0] && u0 < r[1] && v1 > r[2] && v0 < r[3]) return true; }
  if (Math.hypot((u0 + u1) / 2 + 780, (v0 + v1) / 2) < 120) return true;   // the place du Trocadéro
  return false;
}

// ---- the landmarks --------------------------------------------------------------------------------------------------------
function paItems() {
  const F = PA, out = [];
  const add = it => { if (it) out.push(it); };
  const IRON = [0.62, 0.47, 0.34];
  // the Eiffel Tower (1889): four legs leaning in to the first floor (57 m), to the second (116 m), the shaft to the top
  // floor (276 m) and the antenna. Its platforms and shaft hang on the legs and come down when half the legs are gone
  add(siteItem(F, 'PA_EIFFEL', 0, 0, 7, 7, 18, { mat: 2, name: 'la Torre Eiffel', mon: true, front: { ax: 'x', s: -1 },
    shape: (ix, iy, iz) => {
      const c = (lo, hi) => (ix === lo || ix === hi) && (iz === lo || iz === hi);
      if (iy < 3) return (ix <= 1 || ix >= 5) && (iz <= 1 || iz >= 5) ? 2 : 0;   // the four legs
      if (iy === 3) return (ix >= 1 && ix <= 5 && iz >= 1 && iz <= 5) && (ix === 1 || ix === 5 || iz === 1 || iz === 5) ? 2 : 0;   // the first floor
      if (iy === 4) return c(1, 5) || c(2, 4) ? 2 : 0;
      if (iy < 7) return c(2, 4) ? 2 : 0;
      if (iy === 7) return ix >= 2 && ix <= 4 && iz >= 2 && iz <= 4 ? 2 : 0;   // the second floor
      if (iy < 10) return (ix === 3 && iz >= 2 && iz <= 4) || (iz === 3 && ix >= 2 && ix <= 4) ? 2 : 0;
      return ix === 3 && iz === 3 ? 2 : 0;   // the slender top, to the top floor
    },
    paint: () => IRON }));
  // the Palais de Chaillot (1937): its two curved wings opening to the river, the pavilions at the esplanade
  for (const s of [-1, 1]) {
    add(lotItem(F, 'PA_CHAILLOT_P' + s, -660, -590, s * 60, s * 115, 2, { mat: 2, name: 'el Palacio de Chaillot', paint: () => [1.14, 1.1, 1.0, 1], front: { ax: 'x', s: 1 } }));
    add(lotItem(F, 'PA_CHAILLOT_A' + s, -650, -600, s * 115, s * 230, 2, { mat: 2, name: 'el Palacio de Chaillot', paint: () => [1.12, 1.08, 0.98, 1], front: { ax: 'x', s: 1 } }));
    add(lotItem(F, 'PA_CHAILLOT_B' + s, -610, -545, s * 225, s * 280, 2, { mat: 2, name: 'el Palacio de Chaillot', paint: () => [1.12, 1.08, 0.98, 1], front: { ax: 'z', s: -s } }));
    add(lotItem(F, 'PA_CHAILLOT_C' + s, -548, -470, s * 260, s * 305, 2, { mat: 2, name: 'el Palacio de Chaillot', paint: () => [1.12, 1.08, 0.98, 1], front: { ax: 'z', s: -s } }));
  }
  // the Musée du quai Branly (2006): the long building on its columns, with the coloured boxes on its river front
  add(lotItem(F, 'PA_BRANLY', -112, -70, 180, 420, 2, { mat: 2, name: 'el Museo del Quai Branly', paint: (ix, iy, iz) => iy === 0 ? [0.5, 0.36, 0.26, 1] : [0.72, 0.3, 0.22, 1], front: { ax: 'x', s: -1 },
    shape: (ix, iy, iz) => iy === 1 || iz % 3 === 0 ? 2 : 0 }));
  // the viaduct of Métro line 6 along the boulevard de Grenelle, on its columns, falling a span at a time
  for (let u = -100; u < 800; u += 50) add(lotItem(F, 'PA_METRO' + u, u, u + 50, -484, -456, 2, { mat: 2, name: 'el viaducto del Metro', front: { ax: 'z', s: 1 },
    shape: (ix, iy) => iy === 1 ? 2 : ix === 1 ? 2 : 0, paint: (ix, iy) => iy === 1 ? [0.3, 0.42, 0.34] : [0.86, 0.8, 0.7] }));
  // the Haussmann blocks of the 7th, 15th and 16th arrondissements
  let k = 0;
  fillLots(F, add, () => 'PAL' + (k++), { u0: -860, u1: 820, v0: -720, v1: 820, streets: PA_ST, reserved: paReserved, maxA: 3, maxB: 3,
    zone: (u, v, h) => {
      const floors = h < 0.12 ? 1 : 2;   // six or seven floors and the roof: one or two blocks of the game
      return { floors, mat: 2, col: PA_STONE[Math.floor(h * 41) % PA_STONE.length], plain: true, haus: true };
    } });
  return out;
}

// ---- the ground: the Seine, the bridge, the gardens of the Trocadéro and the Champ de Mars ---------------------------------------
function paPaint(g) {
  const F = PA, P = mapPen(F, g);
  const ASPH = '#4a4a50', PAVE = '#c3bcae', GRASS = '#6a9a50', GRAVEL = '#d6c9a8', WATER = '#5b86a8';
  g.fillStyle = '#a49c90'; g.fillRect(-200, -202, 400, 280);
  for (const s of PA_ST) { P.line(s.pts, s.half * 2, PAVE); P.line(s.pts, Math.max(4, s.half * 2 - 8), ASPH); }
  // the Seine between its stone quays, and the lower quays at the water
  P.rect(PA_RIVER.u0 - 6, PA_RIVER.u1 + 6, -2000, 2000, '#b9b0a0');
  P.rect(PA_RIVER.u0, PA_RIVER.u1, -2000, 2000, WATER);
  // the Pont d'Iéna across it, on the axis
  P.rect(PA_RIVER.u0 - 8, PA_RIVER.u1 + 8, -18, 18, '#cfc6b4'); P.rect(PA_RIVER.u0 - 8, PA_RIVER.u1 + 8, -12, 12, ASPH);
  // the Champ de Mars: its long lawns and gravel walks, rows of trees on each side
  const C = PA_SITES.champ;
  P.rect(C[0], C[1], C[2], C[3], GRAVEL);
  for (let u = 100; u < 800; u += 120) { P.rect(u, u + 100, -90, -20, GRASS); P.rect(u, u + 100, 20, 90, GRASS); }
  P.rect(70, 820, -160, -120, GRASS); P.rect(70, 820, 150, 190, GRASS);
  // under the tower: the paving between the four legs and the garden ponds round it
  P.rect(-70, 70, -70, 70, '#cfc6b4');
  P.circle(30, -110, 22, WATER); P.circle(30, 130, 16, WATER);
  // the gardens of the Trocadéro: the lawns going up to the palace and the long basin of the Warsaw fountain with its jets
  const T = PA_SITES.troca;
  P.rect(T[0], T[1], T[2], T[3], GRASS);
  P.rect(-520, -320, -40, 40, '#cfc6b4'); P.rect(-500, -340, -24, 24, WATER);
  for (const s of [-1, 1]) { P.line([[-320, s * 60], [-540, s * 110]], 6, GRAVEL); P.line([[-320, s * 140], [-540, s * 230]], 6, GRAVEL); }
  P.rect(-700, -600, -60, 60, '#ddd6c6');   // the esplanade between the two wings
  P.circle(-780, 0, 110, ASPH); P.circle(-780, 0, 40, '#cfc6b4');   // the place du Trocadéro
}

// ---- the life of the street: the four warriors of the bridge, the trees, the boats on the Seine, line 6 ---------------------------
function paStreet(H) {
  const F = PA, { r, free, tree, car, bench, addItem, part, trafficLight } = H;
  const at = (u, v) => [F.x(u), F.z(v)];
  const STONE = [1.12, 1.08, 0.98];
  // the equestrian statues at the ends of the Pont d'Iéna: the Gaulish and Roman warriors on the left bank, the Greek and
  // Arab warriors on the right
  for (const [name, u, v] of [['el guerrero galo', -128, -22], ['el guerrero romano', -128, 22], ['el guerrero griego', -290, -22], ['el guerrero árabe', -290, 22]]) {
    const p = at(u, v);
    addItem('mon', p[0], p[1], 0, 1.1, [part(false, 0, 0, 0, 1.4, 1.8, 2.6, STONE), part(false, 0, 1.8, 0, 0.8, 1.1, 2.2, STONE), part(false, 0, 2.6, 0.8, 0.5, 0.9, 0.6, STONE),
      part(false, 0, 2.9, -0.1, 0.5, 1.2, 0.5, STONE), part(false, 0, 4.1, -0.1, 0.35, 0.35, 0.35, STONE)], { name, len: 4, pts: 1200 });
  }
  // Gustave Eiffel's bust by the north pillar
  let p = at(-40, -70);
  addItem('mon', p[0], p[1], 0, 0.7, [part(false, 0, 0, 0, 0.8, 1.4, 0.8, [0.84, 0.82, 0.78]), part(false, 0, 1.4, 0, 0.6, 0.7, 0.45, [1.3, 1.05, 0.5])], { name: 'el busto de Gustave Eiffel', len: 2, pts: 500 });
  // the trees: in rows along the Champ de Mars, round the tower's gardens, along the quays and the boulevards
  for (let u = 80; u < 800; u += 11) for (const v of [-190, -175, -110, 110, 205, 220]) { const q = at(u, v); if (r() < 0.85 && free(q[0], q[1], 1.1)) tree(q[0], q[1], false); }
  for (let v = -700; v < 800; v += 12) for (const u of [-110, -146, -268, -306]) { const q = at(u, v); if (Math.abs(v) > 30 && r() < 0.7 && free(q[0], q[1], 1.1)) tree(q[0], q[1], false); }
  for (let u = -100; u < 800; u += 13) for (const v of [-232, -452, 262]) { const q = at(u, v); if (r() < 0.6 && free(q[0], q[1], 1.1)) tree(q[0], q[1], false); }
  for (let k = 0; k < 40; k++) { const q = at(-540 + r() * 230, -290 + r() * 580); if (Math.abs(F.v(q[1])) > 50 && free(q[0], q[1], 1.2)) tree(q[0], q[1], true); }
  for (let u = 120; u < 780; u += 60) for (const v of [-100, 100]) { const q = at(u, v); if (free(q[0], q[1], 1)) bench(q[0], q[1], Math.PI / 2); }
  // cars parked along the avenues and the boulevard; traffic lights at the corners of the tower
  for (const s of PA_ST) {
    const P = s.pts;
    for (let i = 1; i < P.length; i++) {
      const a = P[i - 1], b = P[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nu = -(b[1] - a[1]) / L, nv = (b[0] - a[0]) / L, yaw = Math.atan2(b[0] - a[0], -(b[1] - a[1]) || 1e-6);
      for (let t = 6; t < L; t += 13) {
        if (r() > 0.2) continue;
        const sd = r() < 0.5 ? 1 : -1, off = Math.max(1.6, s.half - 6), q = at(a[0] + (b[0] - a[0]) * t / L + nu * sd * off, a[1] + (b[1] - a[1]) * t / L + nv * sd * off);
        if (free(q[0], q[1], 1.2)) car(q[0], q[1], yaw, r);
      }
    }
  }
  for (const [u, v] of [[-110, -80], [-110, 80], [75, -230], [75, 230]]) { const q = at(u, v); if (free(q[0], q[1], 0.6)) trafficLight(q[0], q[1], 0, r()); }
  // the bateaux-mouches on the Seine, up and down the river
  for (const [u, dir] of [[-185, 1], [-230, -1], [-200, 1]]) {
    const q = at(u, dir > 0 ? -400 : 400), W = [1.25, 1.25, 1.26];
    const parts = [part(false, 0, 0, 0, 3.2, 0.8, 14, W), part(false, 0, 0.8, 0, 2.8, 1.0, 11, [0.45, 0.56, 0.66]), part(false, 0, 1.8, 0, 2.9, 0.15, 11.2, W), part(false, 0, 0.1, 0, 3.24, 0.3, 14.04, [0.22, 0.3, 0.5])];
    const it = addItem('car', q[0], q[1], 0, 2.4, parts, { tint: W });
    if (it) { it.move = { alongX: false, dir: -dir, lane: q[0], sp: 3 + r() * 1.5, honk: 0 }; ST.movers.push(it); }
  }
  // traffic on the avenue de Suffren and the quai
  for (let k = 0; k < 10; k++) {
    const L = [[-215, 1], [-215, -1], [245, 1], [245, -1], [-125, 1]][k % 5], u = -60 + r() * 840, q = at(L[1] > 0 && L[0] === -125 ? -125 : u, L[0] + L[1] * 4);
    if (!free(q[0], q[1], 1.6)) continue;
    const it = car(q[0], q[1], L[1] > 0 ? Math.PI / 2 : -Math.PI / 2, r);
    if (it) { it.move = { alongX: true, dir: L[1], lane: q[1], sp: 6 + r() * 4, honk: 0 }; ST.movers.push(it); }
  }
}
function paLamps() {
  const F = PA, out = [];
  for (let u = 80; u < 800; u += 40) for (const v of [-200, 230]) out.push([F.x(u), F.z(v)]);
  for (let v = -700; v < 800; v += 40) for (const u of [-140, -276]) out.push([F.x(u), F.z(v)]);
  for (const s of [-1, 1]) for (let k = 0; k < 6; k++) out.push([F.x(-142 - k * 26), F.z(s * 17)]);   // the bridge's lamps
  return out.filter(p => p[0] > -99 && p[0] < 99 && p[1] > -99 && p[1] < 66);
}

// ---- dressing the buildings: the tower's arches and antenna, the zinc roofs of Paris ---------------------------------------------
function paDeco(b, d) {
  const A = ARCH[b.key], top = iy => floorBlocks(b, iy);
  if (b.key === 'PA_EIFFEL') {
    const IRON = [0.62, 0.47, 0.34], DARK = [0.42, 0.32, 0.24];
    // the great arches between the legs under the first floor, on each side
    for (let k = 0; k < 4; k++) {
      const ax = k < 2 ? 'x' : 'z', s = k % 2 ? 1 : -1;
      for (let j = 0; j < 5; j++) {
        const t = (j - 2) / 2, y = 4.3 - t * t * 1.6, along = t * 4.4;
        const x = ax === 'x' ? b.cx + s * (b.nx - 0.6) : b.cx + along, z = ax === 'z' ? b.cz + s * (b.nz - 0.6) : b.cz + along;
        pp('box', top(3), x, y, z, ax === 'x' ? 0.5 : 2.2, 0.6, ax === 'z' ? 0.5 : 2.2, DARK);
      }
    }
    // the cross-bracing of the legs, the restaurant floor's frieze, the top's lantern and the antenna
    for (let iy = 0; iy < 3; iy++) for (const [ix, iz] of [[1, 1], [5, 1], [1, 5], [5, 5]]) pp('box', [blockAt(b, ix, iy, iz)], d.bx(ix), iy * BS + 1, d.bz(iz), 2.3, 0.3, 2.3, DARK);
    pp('box', top(3), b.cx, 3 * BS + 1.4, b.cz, 10.4, 0.5, 10.4, DARK);
    pp('box', top(7), b.cx, 8 * BS, b.cz, 6.4, 0.4, 6.4, DARK);
    pp('box', top(17), b.cx, d.top, b.cz, 1.6, 1.0, 1.6, IRON);
    pp('spire', top(17), b.cx, d.top + 1.0, b.cz, 0.6, 6.0, 0.6, [0.9, 0.86, 0.8], { blink: true });
    return true;
  }
  if (b.key.startsWith('PA_METRO')) {   // the green railings of the viaduct
    for (const s of [-1, 1]) pp('box', top(1), b.cx, d.top, b.cz + s * (b.nz - 0.1), b.nx * BS, 0.5, 0.1, [0.26, 0.42, 0.32]);
    return true;
  }
  if (b.key.startsWith('PA_CHAILLOT')) { pp('box', top(1), b.cx, d.top, b.cz, b.nx * BS, 0.4, b.nz * BS, [1.0, 0.96, 0.88]); return true; }
  if (b.key === 'PA_BRANLY') {   // the boxes in their colours on the river front
    const COL = [[1.3, 0.55, 0.2], [0.9, 0.3, 0.2], [1.2, 0.95, 0.3], [0.5, 0.3, 0.2], [0.35, 0.55, 0.35]];
    for (let iz = 0; iz < b.nz; iz += 1) pp('box', [blockAt(b, 0, 1, iz)], d.x0 - 0.8, 2.4 + (iz % 2) * 0.5, d.bz(iz), 1.6, 1.4, 1.6, COL[iz % COL.length]);
    return true;
  }
  if (A && A.haus) {
    // the mansard roof in zinc, set in from the stone front, with its dormers and the chimney stacks on the party walls
    pp('box', d.all, b.cx, d.top, b.cz, b.nx * BS - 1.0, 1.3, b.nz * BS - 1.0, PA_ZINC);
    if (d.h1 < 0.4) pp('box', [d.corner(0, 0)], d.bx(0) - 0.6, d.top + 1.3, d.bz(0), 0.5, 0.9, 1.4, [0.78, 0.5, 0.4]);
    // the balcony of the fifth floor along the front
    const f = A.front;
    if (b.ny >= 2 && d.h2 < 0.5) pp('box', d.all, f.ax === 'x' ? b.cx + f.s * (b.nx + 0.15) : b.cx, BS * 2 - 1.1, f.ax === 'z' ? b.cz + f.s * (b.nz + 0.15) : b.cz, f.ax === 'x' ? 0.3 : b.nx * BS, 0.15, f.ax === 'z' ? 0.3 : b.nz * BS, [0.2, 0.2, 0.22]);
    return true;
  }
  return false;
}

cityWords('París', 'Paris'); cityWords('la Torre Eiffel', 'the Eiffel Tower'); cityWords('el Palacio de Chaillot', 'the Palais de Chaillot');
cityWords('el Museo del Quai Branly', 'the Quai Branly Museum'); cityWords('el viaducto del Metro', 'the Métro viaduct');
cityWords('el guerrero galo', 'the Gaulish warrior'); cityWords('el guerrero romano', 'the Roman warrior'); cityWords('el guerrero griego', 'the Greek warrior');
cityWords('el guerrero árabe', 'the Arab warrior'); cityWords('el busto de Gustave Eiffel', 'the bust of Gustave Eiffel');
THEMES.paris = {
  key: 'paris', name: 'PARÍS', short: 'PARÍS', label: ['París', 'Paris'], line: ['La Torre Eiffel, del Trocadero al Campo de Marte', 'The Eiffel Tower, from the Trocadéro to the Champ de Mars'],
  goalBlocks: 2250,   // the blocks that count as 100%: set so every city takes about the same time (city.js goalTotal)
  items: paItems, paint: paPaint, street: paStreet, lamps: paLamps, deco: paDeco,
  itemK: { car: 0.34, tree: 0.6, bench: 0.42, light: 0.42, hydrant: 0.42, stop: 0.45, stat: 0.7, lamp: 0.4 },   // the street to the map's scale
  fuel: [[420, -540], [440, -540], [420, -560], [440, -560]].map(p => [PA.x(p[0]), PA.z(p[1])]),
  spawns: [[96, PA.z(-215)], [96, PA.z(245)], [96, PA.z(-470)], [-96, PA.z(-150)], [-96, PA.z(150)], [PA.x(-128), -94], [PA.x(-128), 60]],
  cars: [[0.62, 0.64, 0.68], [1.2, 1.2, 1.22], [0.14, 0.14, 0.16], [0.75, 0.2, 0.18], [0.3, 0.36, 0.5], [0.9, 0.86, 0.78]],
  skyHide: () => true,
  bounds: [-96, 96, -94, 62],
  wet: (x, z) => x > Math.min(PA.x(PA_RIVER.u0), PA.x(PA_RIVER.u1)) - 0.5 && x < Math.max(PA.x(PA_RIVER.u0), PA.x(PA_RIVER.u1)) + 0.5 && Math.abs(z - PA.z(0)) > 1.6,   // the Seine, but not its bridge: nobody walks on it (gente.js)
  tint(b) {
    const A = ARCH[b.key];
    if (A && A.paintAll) return { c: A.paintAll };
    if (A && A.col) return { c: A.plain ? [A.col[0], A.col[1], A.col[2], 1] : A.col, plain: !!A.plain };
    return null;
  },
  fountains: [[PA.x(-420), PA.z(0), ''], [PA.x(-360), PA.z(0), '']],
  backdrop(g) { paFarCity(g); },
};
REAL_CITIES.push({ key: 'paris', num: 1889 });   // the year the tower opened
SECRET_CITIES[1889] = 'paris';

// the rest of Paris: the sea of Haussmann roofs on every side, and in their true directions from the tower the Arc de
// Triomphe, the dome of the Invalides, the Montparnasse tower, the towers of La Défense at the end of the axis, the
// Front de Seine and Sacré-Cœur on its hill
function paFarCity(g) {
  const F = PA, spots = [];
  const uv = (e, n) => [0.735 * e - 0.678 * n, 0.678 * e + 0.735 * n];
  for (let u = -1800; u < 1900; u += 46) for (let v = -1700; v < 1700; v += 46) {
    if (u > PA_RIVER.u0 - 30 && u < PA_RIVER.u1 + 30) continue;
    const x = F.x(u), z = F.z(v);
    if (x > -100 && x < 100 && z > -100 && z < 64) continue;
    const h = mh(Math.round(u), Math.round(v)); if (h < 0.12) continue;
    spots.push({ x, z, w: (26 + h * 12) * F.S, d: (26 + mh(Math.round(v), Math.round(u)) * 12) * F.S, h: (z > 60 && z < 140 ? 2.4 : 2.6 + h * 1.2) * 1.0, t: h });
  }
  const geo = makeBox(1, 1, 1, 2); geo.translate(0, 0.5, 0);
  const m = makeInstanced(geo, ps1Mat({ mat: 2, base: [1, 1, 1], texel: 8, tintAttr: true }), spots.length, { tint: true });
  const roofs = makeInstanced(geo, ps1Mat({ mat: 0, base: [1, 1, 1], texel: 8, tintAttr: true }), spots.length, { tint: true });
  const t = m.geometry.attributes.aTint.array, t2 = roofs.geometry.attributes.aTint.array;
  spots.forEach((p, i) => {
    _sm.compose(_sp.set(p.x, 0, p.z), _sq.identity(), _ss.set(p.w, p.h, p.d)); m.setMatrixAt(i, _sm);
    _sm.compose(_sp.set(p.x, p.h, p.z), _sq.identity(), _ss.set(p.w * 0.9, 0.9, p.d * 0.9)); roofs.setMatrixAt(i, _sm);
    const c = PA_STONE[Math.floor(p.t * 97) % PA_STONE.length];
    t[i * 4] = c[0] * 0.9; t[i * 4 + 1] = c[1] * 0.9; t[i * 4 + 2] = c[2] * 0.9; t[i * 4 + 3] = -(0.05 + 0.4 * p.t);
    t2[i * 4] = PA_ZINC[0]; t2[i * 4 + 1] = PA_ZINC[1]; t2[i * 4 + 2] = PA_ZINC[2]; t2[i * 4 + 3] = 1;
  });
  for (const mm of [m, roofs]) { mm.count = spots.length; mm.instanceMatrix.needsUpdate = true; mm.geometry.attributes.aTint.needsUpdate = true; g.add(mm); }
  const stoneM = ps1Mat({ mat: 0, base: [1.25, 1.2, 1.08], texel: 8, fogMax: 0.55 }), darkM = ps1Mat({ mat: 0, base: [0.4, 0.44, 0.5], texel: 8, fogMax: 0.55 }), goldM = ps1Mat({ mat: 0, base: [1.5, 1.15, 0.45], texel: 8, fogMax: 0.55 });
  const place = (e, n, dist) => { const q = uv(e, n), L = Math.hypot(q[0], q[1]); const dd = Math.min(dist, L); return { x: F.x(q[0] / L * dd), z: F.z(q[1] / L * dd), k: dd / L }; };
  // the Arc de Triomphe, 50 m, 1.7 km to the north
  let p = place(37, 1712, 1700), s = F.S * p.k * 1.4;
  g.add(meshAt(makeBox(45 * s, 36 * s, 22 * s, 2), stoneM, p.x, 18 * s, p.z)); g.add(meshAt(makeBox(48 * s, 14 * s, 24 * s, 2), stoneM, p.x, 43 * s, p.z));
  // the Invalides: the gilded dome on its drum, 107 m, 1.4 km to the east
  p = place(1318, -378, 1370); s = F.S * p.k * 1.4;
  g.add(meshAt(makeBox(60 * s, 30 * s, 60 * s, 2), stoneM, p.x, 15 * s, p.z)); g.add(meshAt(makeBox(30 * s, 35 * s, 30 * s, 2), stoneM, p.x, 47 * s, p.z));
  farCone(g, p.x, p.z, 17 * s, 40 * s, [1.4, 1.1, 0.45], 0, 10); g.children[g.children.length - 1].position.y = 63 * s;
  // the Montparnasse tower, 210 m, 2.7 km to the south-east
  p = place(2007, -1813, 1500); s = F.S * p.k * 1.4;
  g.add(meshAt(makeBox(50 * s, 210 * s, 32 * s, 2), darkM, p.x, 105 * s, p.z));
  // La Défense, 5.8 km away beyond the Trocadéro, at the end of the axis: the Grande Arche and the towers round it
  for (const [e, n, w, h] of [[-4285, 3803, 110, 110], [-4100, 3500, 40, 231], [-3900, 3650, 40, 187], [-4400, 3500, 35, 202], [-3800, 3400, 35, 165]]) {
    p = place(e, n, 1400); s = F.S * p.k * 1.4;
    g.add(meshAt(makeBox(w * s, h * s, w * 0.8 * s, 2), w > 100 ? stoneM : darkM, p.x, h * s / 2, p.z));
  }
  // the towers of the Front de Seine, 98 m, across the river to the south-west
  for (const [e, n] of [[-799, -1179], [-700, -1300], [-900, -1100], [-620, -1180]]) { p = place(e, n, 1400); s = F.S * p.k * 1.4; g.add(meshAt(makeBox(30 * s, 98 * s, 30 * s, 2), stoneM, p.x, 49 * s, p.z)); }
  // Sacré-Cœur, white on the hill of Montmartre, 5.6 km to the north-east
  p = place(3560, 3147, 1500); s = F.S * p.k * 1.4;
  farCone(g, p.x, p.z, 260 * s, 110 * s, [0.5, 0.58, 0.42], 0, 12);
  g.add(meshAt(makeBox(60 * s, 50 * s, 80 * s, 2), stoneM, p.x, 135 * s, p.z));
  farCone(g, p.x, p.z, 16 * s, 40 * s, [1.35, 1.32, 1.25], 0, 10); g.children[g.children.length - 1].position.y = 160 * s;
  void goldM;
}
