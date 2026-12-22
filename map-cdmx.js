'use strict';
// Mexico City: Paseo de la Reforma from the Estela de Luz, at the gate of Chapultepec, to the Angel of Independence,
// with the Diana roundabout between them. Drawn by hand from published coordinates (Wikipedia, CDMX tourism office,
// skyscraperpage.com), in metres from the Diana, u along Reforma (towards the Angel) and v across it (north positive):
//   Estela de Luz 19.423048, -99.175857 · Diana 19.4251879, -99.1716226 · Angel 19.426999833, -99.167709833
//   Torre Mayor 19.424167, -99.175556 · Chapultepec Uno 19.423787, -99.1754994 · Torre Reforma 19.424639, -99.174333
//   Torre BBVA 19.422806, -99.174896 · Torre Diana 19.42667, -99.17206 · Torre HSBC 19.427778, -99.168611
// Reforma here runs 25.2° north of east; the map turns it to run along x. The landmarks, the avenue, its roundabouts,
// medians and side lanes are where those points put them; the side streets and the ordinary buildings between them
// are laid out by hand in the pattern of Colonia Cuauhtémoc (north) and Colonia Juárez (south), not surveyed.
// One unit is 1/0.18 m (5.6 m): the towers stand two to three times the monster's height, the Angel about half.

const MX = realFrame(0.18, 4.5, -6);
const MX_ANGEL_U = 457, MX_ANGEL_V = 7;
// Reforma's centre line, in metres: it bends a little at the Diana and more past the Angel
const MX_REF = [[-1300, 10], [-461, 7], [0, 0], [MX_ANGEL_U, MX_ANGEL_V], [1300, 218]];
const MX_HALF = 31;     // half its width to the outer kerb: central lanes 11, medians to 18, side lanes to 25, pavement to 31
// the side streets: north (Colonia Cuauhtémoc, the river names) and south (Colonia Juárez, the European cities)
const MX_NX = [-440, -330, -250, -140, 0, 120, 240, 340, MX_ANGEL_U, 560];   // Río Ródano … Río Misisipí … Río Tíber
const MX_NP = [195, 340, 480];                                               // Río Lerma and the streets behind it
const MX_SX = [-480, -360, -250, -140, 0, 130, 250, 350, MX_ANGEL_U, 560];   // Lieja … Sevilla … Florencia
const MX_SP = [-150, -270];
const MX_SOUTH = -382;   // the last street, along the waterfront
const MX_PARK = -530;   // west of this, Chapultepec
// the plot of each landmark, kept free of ordinary buildings: u0, u1, v0, v1
const MX_SITES = {
  cu: [-488, -452, 28, 58], mayor: [-432, -376, 46, 96], reforma: [-302, -264, 48, 84], casona: [-294, -272, 32, 46],
  aero: [-198, -162, 36, 66], regis: [-96, -52, 36, 72], diana: [10, 50, 148, 186], hsbc: [380, 428, 84, 118],
  bbva: [-454, -394, -124, -66], imss: [-374, -290, -74, -42], peninsula: [-222, -186, -72, -40], nylife: [378, 416, -78, -42],
  estela: [-532, -482, -90, -31], pemex: [150, 228, -172, -262], pemex2: [-232, -188, -290, -372],
};
const MX_CONC = [[1.06, 0.98, 0.84], [0.96, 0.66, 0.52], [1.12, 1.1, 1.05], [1.14, 1.02, 0.72], [1.06, 0.78, 0.64], [0.86, 0.86, 0.88], [0.82, 0.4, 0.33], [0.82, 0.92, 1.04], [1.12, 0.58, 0.78]];
const MX_GLASS = [[0.8, 0.95, 1.05], [0.7, 0.82, 0.95], [0.85, 1.0, 1.0], [0.62, 0.7, 0.8]];

function mxInside(r, u, v, pad) { return u > r[0] - pad && u < r[1] + pad && v > Math.min(r[2], r[3]) - pad && v < Math.max(r[2], r[3]) + pad; }
function mxReserved(u0, u1, v0, v1) {
  for (const k in MX_SITES) { const r = MX_SITES[k]; if (u1 > r[0] && u0 < r[1] && Math.max(v0, v1) > Math.min(r[2], r[3]) && Math.min(v0, v1) < Math.max(r[2], r[3])) return true; }
  if (Math.hypot((u0 + u1) / 2, (v0 + v1) / 2) < 62 || Math.hypot((u0 + u1) / 2 - MX_ANGEL_U, (v0 + v1) / 2 - MX_ANGEL_V) < 74) return true;   // the roundabouts
  return u0 < MX_PARK;
}
// Reforma's centre v at a point along it
function mxRefV(u) { for (let i = 1; i < MX_REF.length; i++) { const a = MX_REF[i - 1], b = MX_REF[i]; if (u <= b[0]) return a[1] + (b[1] - a[1]) * (u - a[0]) / (b[0] - a[0]); } return MX_REF[MX_REF.length - 1][1]; }

// ---- the landmarks --------------------------------------------------------------------------------------------------------
const MXG = (c) => c, MXW = (c) => [c[0], c[1], c[2], 1];
function mxItems() {
  const F = MX, out = [];
  const add = it => { if (it) out.push(it); };
  // the towers, each where its coordinates put it, at its height (one block is 11 m)
  add(siteItem(F, 'MX_CU', -470, 43, 4, 3, 22, { mat: 3, name: 'Chapultepec Uno', paintAll: [0.55, 0.62, 0.72], front: { ax: 'z', s: 1 } }));
  add(siteItem(F, 'MX_MAYOR', -404, 71, 5, 4, 20, { mat: 3, name: 'la Torre Mayor', mon: true, paintAll: [0.72, 0.98, 1.05], front: { ax: 'z', s: 1 },
    shape: (ix, iy, iz) => iz === 3 && (ix === 0 || ix === 4) ? 0 : 3 }));   // the curved glass front onto Reforma
  add(siteItem(F, 'MX_BBVA', -424, -95, 5, 5, 21, { mat: 3, name: 'la Torre BBVA', mon: true, paintAll: [0.78, 0.76, 0.92], front: { ax: 'z', s: -1 } }));
  add(siteItem(F, 'MX_TREF', -283, 66, 3, 3, 22, { mat: 2, name: 'la Torre Reforma', mon: true, front: { ax: 'z', s: 1 },
    shape: (ix, iy, iz) => ix === 2 || iz === 2 ? 3 : 2, paint: (ix, iy, iz) => ix === 2 || iz === 2 ? null : [0.8, 0.79, 0.76, 1] }));   // bare concrete to the north and west, glass to Reforma
  add(siteItem(F, 'MX_CASONA', -283, 39, 2, 1, 1, { mat: 2, name: 'la casona de Reforma 483', paint: () => [1.1, 1.0, 0.82, 1], front: { ax: 'z', s: 1 } }));
  add(siteItem(F, 'MX_AERO', -180, 51, 3, 3, 7, { mat: 2, name: 'edificio', paint: () => [0.9, 0.9, 0.92, 1], front: { ax: 'z', s: 1 } }));
  add(siteItem(F, 'MX_REGIS', -74, 54, 4, 3, 13, { mat: 3, name: 'el St. Regis', paintAll: [0.86, 1.0, 1.08], front: { ax: 'z', s: 1 } }));
  add(siteItem(F, 'MX_TDIANA', 30, 167, 4, 3, 14, { mat: 3, name: 'la Torre Diana', paintAll: [0.66, 0.84, 1.15], front: { ax: 'z', s: 1 } }));
  add(siteItem(F, 'MX_HSBC', 404, 101, 4, 3, 12, { mat: 3, name: 'la Torre HSBC', paintAll: [0.66, 1.0, 0.92], front: { ax: 'z', s: 1 } }));
  add(siteItem(F, 'MX_IMSS', -332, -58, 7, 2, 5, { mat: 2, name: 'el edificio del IMSS', paint: () => [1.04, 1.0, 0.9, 1], front: { ax: 'z', s: -1 } }));
  add(siteItem(F, 'MX_PEN', -204, -56, 3, 3, 9, { mat: 3, name: 'edificio', paintAll: [0.8, 0.9, 1.0], front: { ax: 'z', s: -1 } }));
  add(siteItem(F, 'MX_NYL', 397, -60, 3, 3, 8, { mat: 3, name: 'edificio', paintAll: [0.72, 0.86, 1.0], front: { ax: 'z', s: -1 } }));
  // the Angel's pedestal: the steps and the square base, with the column standing on it as a monument (mxStreet)
  add(siteItem(F, 'MX_ANGBASE', MX_ANGEL_U, MX_ANGEL_V, 3, 3, 1, { mat: 2, name: 'la base del Ángel', paint: () => [1.0, 0.96, 0.86] }));
  // the ordinary buildings, block by block
  let k = 0;
  const cells = [];
  const nx = [MX_PARK].concat(MX_NX), sx = [MX_PARK].concat(MX_SX);
  for (let i = 0; i + 1 < nx.length; i++) {
    const rows = [MX_HALF].concat(MX_NP).concat([640]);
    for (let j = 0; j + 1 < rows.length; j++) cells.push({ u0: nx[i] + 10, u1: nx[i + 1] - 10, v0: rows[j] + (j ? 10 : 0), v1: rows[j + 1] - 10, north: true, row: j });
  }
  for (let i = 0; i + 1 < sx.length; i++) {
    const rows = [-MX_HALF].concat(MX_SP).concat([MX_SOUTH]);
    for (let j = 0; j + 1 < rows.length; j++) cells.push({ u0: sx[i] + 10, u1: sx[i + 1] - 10, v0: rows[j] - (j ? 10 : 0), v1: rows[j + 1] + 10, north: false, row: j });
  }
  for (const c of cells) {
    const depth = Math.abs(c.v1 - c.v0), s = c.north ? 1 : -1;
    // a row of lots along the street in front, and one along the street behind when the block is deep
    const bands = depth > 90 ? [[0, Math.min(44, depth / 2 - 6)], [depth - Math.min(40, depth / 2 - 6), depth]] : [[0, depth]];
    bands.forEach((bd, bi) => {
      let u = c.u0;
      while (u < c.u1 - 14) {
        const h = mh(Math.round(u), Math.round(c.v0 * 3 + bi)), w = Math.min(c.u1 - u, 24 + h * 22);
        const va = c.v0 + s * bd[0], vb = c.v0 + s * bd[1];
        const onReforma = c.row === 0 && bi === 0, gap = mh(Math.round(u * 7), Math.round(c.v0)) < 0.08;
        if (!gap && !mxReserved(u, u + w, va, vb)) {
          const h2 = mh(Math.round(u * 3), Math.round(c.v0 * 5 + bi));
          let floors, mat;
          if (onReforma) { floors = h2 < 0.25 ? 7 + Math.floor(h2 * 24) : 3 + Math.floor(h2 * 5); mat = h2 < 0.5 ? 3 : 2; }
          else if (c.row === 0) { floors = 2 + Math.floor(h2 * 3); mat = 2; }
          else { floors = 1 + Math.floor(h2 * 2.6); mat = h2 < 0.35 ? 1 : 2; }
          const col = mat === 3 ? MX_GLASS[Math.floor(h * MX_GLASS.length)] : MX_CONC[Math.floor(h * MX_CONC.length)];
          add(lotItem(F, 'MXL' + (k++), u, u + w, va, vb, floors, { mat, col, plain: mat !== 3, front: { ax: 'z', s }, lot: true, low: floors <= 2 }));
        }
        u += w + 2;
      }
    });
  }
  return out;
}

// ---- the ground: Reforma, its medians and roundabouts, the side streets, Chapultepec --------------------------------------------
function mxOffset(pts, d) {   // the same line moved sideways by d metres (to the north for d > 0)
  return pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const du = b[0] - a[0], dv = b[1] - a[1], L = Math.hypot(du, dv) || 1;
    return [p[0] - dv / L * d, p[1] + du / L * d];
  });
}
function mxPaint(g) {
  const F = MX, P = mapPen(F, g);
  const ASPH = '#4a4b56', PAVE = '#bdb7aa', KERB = '#d6d1c4', GRASS = '#5f8f4c', PATH = '#b9a88a', LINE = '#e8e6dc';
  g.fillStyle = '#9c968c'; g.fillRect(-200, -202, 400, 280);   // the blocks: their ground shows where no building stands
  // the streets of the colonias, on to the edge of the map
  const vN = F.v(-202), vS = F.v(78), uW = F.u(-200), uE = F.u(200);
  const street = (pts) => { P.line(pts, 20, PAVE); P.line(pts, 13, ASPH); P.line(pts, 0.4, '#d8c46a', [3, 3]); };
  for (const u of MX_NX) street([[u, MX_HALF], [u, vN]]);
  for (const u of MX_SX) street([[u, -MX_HALF], [u, vS]]);
  for (let u = 660; u < uE; u += 110) { street([[u, MX_HALF], [u, vN]]); street([[u, -MX_HALF], [u, vS]]); }
  for (const v of MX_NP.concat([620])) street([[MX_PARK, v], [uE, v]]);
  for (const v of MX_SP.concat([MX_SOUTH])) street([[MX_PARK, v], [uE, v]]);
  // Chapultepec: the woods, with their paths
  g.fillStyle = '#4e7a3e'; g.fillRect(-200, -202, F.x(MX_PARK) + 200, 280);
  g.strokeStyle = '#a99a7c'; g.lineWidth = 2.2 * F.S * 2;
  for (let k = 0; k < 9; k++) { const v = -380 + k * 110; g.beginPath(); g.moveTo(F.x(uW), F.z(v + 60)); g.bezierCurveTo(F.x(-900), F.z(v - 40), F.x(-700), F.z(v + 80), F.x(MX_PARK), F.z(v)); g.stroke(); }
  // the plazas of the landmarks
  for (const k of ['estela', 'reforma', 'mayor', 'bbva', 'regis']) { const r = MX_SITES[k]; P.rect(r[0] - 6, r[1] + 6, r[2], r[3], '#cfc8b8'); }
  P.rect(MX_SITES.estela[0], MX_SITES.estela[1], -31, -90, '#d9d2c2');
  P.rect(MX_SITES.pemex[0], MX_SITES.pemex[1], MX_SITES.pemex[2], MX_SITES.pemex[3], '#8e8a84');
  P.rect(MX_SITES.pemex2[0], MX_SITES.pemex2[1], MX_SITES.pemex2[2], MX_SITES.pemex2[3], '#8e8a84');
  // Paseo de la Reforma: pavements, side lanes, the two medians with their path and trees, the central lanes
  P.line(MX_REF, MX_HALF * 2, KERB);
  P.line(MX_REF, 50, ASPH);
  P.line(MX_REF, 36, GRASS);
  for (const d of [14.5, -14.5]) P.line(mxOffset(MX_REF, d), 2.6, PATH);
  for (const d of [12, -12, 18, -18]) P.line(mxOffset(MX_REF, d), 0.5, '#cfcac0');
  P.line(MX_REF, 22, ASPH);
  for (const d of [3.7, 7.3, -3.7, -7.3]) P.line(mxOffset(MX_REF, d), 0.35, LINE, [4, 5]);
  for (const d of [21.5, -21.5]) P.line(mxOffset(MX_REF, d), 0.35, LINE, [4, 5]);
  P.line(MX_REF, 0.9, '#d9c04a');
  // the roundabouts: the Diana's fountain, and the Angel's island of stone steps and gardens
  P.circle(0, 0, 46, KERB); P.circle(0, 0, 42, ASPH);
  P.ring(0, 0, 31, 0.35, LINE, [4, 5]);
  P.circle(0, 0, 21, GRASS); P.circle(0, 0, 15, '#cfc8b8'); P.circle(0, 0, 13, '#4f7fa6'); P.ring(0, 0, 13.2, 0.7, '#e5dfd2');
  P.circle(MX_ANGEL_U, MX_ANGEL_V, 60, KERB); P.circle(MX_ANGEL_U, MX_ANGEL_V, 56, ASPH);
  P.ring(MX_ANGEL_U, MX_ANGEL_V, 44, 0.35, LINE, [4, 5]);
  P.circle(MX_ANGEL_U, MX_ANGEL_V, 33, GRASS); P.circle(MX_ANGEL_U, MX_ANGEL_V, 24, '#d7d0c0');
  for (let r = 22; r > 12; r -= 2.2) P.ring(MX_ANGEL_U, MX_ANGEL_V, r, 0.4, '#bfb8a8');   // the steps
  // crossings on Reforma at each side street
  for (const u of MX_NX.concat(MX_SX)) if (Math.abs(u) > 60 && Math.abs(u - MX_ANGEL_U) > 70) { const v = mxRefV(u); P.zebra(u - 8, v, 44, 4, false); }
  // where the side streets meet the outer kerb of a roundabout or Reforma: a little ramp of pavement
  P.circle(MX_SITES.estela[0] + 25, -36, 6, '#d9d2c2');
}

// ---- the life of the street: trees on the medians, the statues of Reforma, lamps, cars, the Metrobús, the monuments ------------
function mxStreet(H) {
  const F = MX, { r, free, tree, car, bench, addItem, part, trafficLight } = H;
  const at = (u, v) => [F.x(u), F.z(v)];
  // the monuments, each a piece that topples when struck
  const mon = (name, u, v, parts, o) => { const p = at(u, v); return addItem('mon', p[0], p[1], 0, o.r || 1.2, parts, Object.assign({ name, len: o.len || 6 }, o)); };
  const GOLD = C_GOLD, STONE = [1.02, 0.98, 0.88], BRONZE = [0.38, 0.32, 0.24], QUARTZ = [1.22, 1.14, 0.92];
  // the Angel: the column (36 m) with its rings and garlands, the capital with four eagles, the gold Victory (6.7 m)
  const base = CITY.buildings.find(b => b.key === 'MX_ANGBASE');
  const ay = base ? base.ny * BS : 2, s = F.S;
  const angel = [part(false, 0, 0, 0, 0.9, 36 * s, 0.9, STONE), part(false, 0, 0, 0, 1.3, 0.6, 1.3, STONE)];
  for (const k of [0.3, 0.55, 0.8]) angel.push(part(false, 0, 36 * s * k, 0, 1.05, 0.25, 1.05, [0.9, 0.86, 0.76]));
  angel.push(part(false, 0, 36 * s - 0.4, 0, 1.4, 0.45, 1.4, GOLD), part(false, 0, 36 * s + 0.05, 0, 0.5, 6.7 * s * 0.55, 0.42, GOLD));
  angel.push(part(false, -0.42, 36 * s + 0.4, -0.12, 0.62, 0.55, 0.08, GOLD), part(false, 0.42, 36 * s + 0.4, -0.12, 0.62, 0.55, 0.08, GOLD));
  angel.push(part(false, 0.28, 36 * s + 0.6, 0.05, 0.1, 0.75, 0.1, GOLD), part(false, 0.28, 36 * s + 1.35, 0.05, 0.36, 0.1, 0.1, GOLD));
  const A = mon('el Ángel de la Independencia', MX_ANGEL_U, MX_ANGEL_V, angel, { r: 1.0, len: 8, pts: 3000, y: ay, fx0: 0, fz0: 1 });
  if (A) { A.y = ay; A.onB = base; }
  // the Estela de Luz: two slender towers of quartz panels, 104 m, lit warm at night
  mon('la Estela de Luz', -503, -36, [part(false, -0.75, 0, 0, 1.1, 104 * s, 1.5, QUARTZ), part(false, 0.75, 0, 0, 1.1, 104 * s, 1.5, QUARTZ),
    part(false, 0, 0, 0, 3.2, 0.6, 2.2, [0.6, 0.6, 0.62])], { r: 1.8, len: 18, pts: 2500 });
  // the Diana: the huntress in bronze on her stone pedestal, in the middle of the fountain, aiming at the northern sky
  mon('la Diana Cazadora', 0, 0, [part(false, 0, 0, 0, 1.4, 0.5, 1.4, STONE), part(false, 0, 0.5, 0, 0.9, 0.9, 0.9, STONE),
    part(false, 0, 1.4, 0, 0.28, 0.75, 0.22, BRONZE), part(false, 0, 2.15, 0, 0.18, 0.2, 0.18, BRONZE),
    part(false, -0.25, 2.05, -0.15, 0.08, 0.08, 0.6, BRONZE), part(false, 0.15, 2.0, 0.2, 0.06, 0.55, 0.06, BRONZE), part(false, 0.1, 1.1, 0.12, 0.1, 0.45, 0.1, BRONZE)], { r: 1.2, len: 3, pts: 2000 });
  // the lions at the gate of Chapultepec
  for (const v of [-38, -62]) mon('', MX_PARK - 6, v, [part(false, 0, 0, 0, 1.1, 1.3, 1.1, STONE), part(false, 0, 1.3, 0, 0.6, 0.55, 1.1, BRONZE), part(false, 0, 1.75, 0.45, 0.45, 0.4, 0.35, BRONZE)], { r: 0.9, len: 2, pts: 300 });
  // the bronze statues of Reforma on their pedestals, along both medians
  for (let u = -500; u < 520; u += 62) for (const d of [14.5, -14.5]) {
    if (Math.abs(u) < 55 || Math.abs(u - MX_ANGEL_U) < 70) continue;
    const p = at(u + (d > 0 ? 0 : 31), mxRefV(u) + d);
    if (free(p[0], p[1], 0.8)) addItem('stat', p[0], p[1], d > 0 ? Math.PI : 0, 0.7, [part(false, 0, 0, 0, 0.7, 1.0, 0.7, [0.75, 0.72, 0.68]), part(false, 0, 1.0, 0, 0.32, 0.8, 0.28, BRONZE), part(false, 0, 1.8, 0, 0.2, 0.22, 0.2, BRONZE)]);
  }
  // trees: the medians of Reforma, close together; the pavements of the side streets; the woods of Chapultepec
  for (let u = -520; u < 560; u += 9) for (const d of [16, 13, -13, -16]) {
    if (Math.hypot(u, 0) < 48 || Math.hypot(u - MX_ANGEL_U, 0) < 62) continue;
    const p = at(u + (d > 14 || d < -14 ? 4.5 : 0), mxRefV(u) + d);
    if (r() < 0.8 && free(p[0], p[1], 1.1)) tree(p[0], p[1], false);
  }
  for (const u of MX_NX) for (let v = 60; v < 540; v += 26) { const p = at(u + (r() < 0.5 ? -8.5 : 8.5), v); if (r() < 0.5 && free(p[0], p[1], 1.2)) tree(p[0], p[1], false); }
  for (const u of MX_SX) for (let v = -60; v > MX_SOUTH; v -= 26) { const p = at(u + (r() < 0.5 ? -8.5 : 8.5), v); if (r() < 0.5 && free(p[0], p[1], 1.2)) tree(p[0], p[1], false); }
  for (let k = 0; k < 120; k++) { const x = -100 + r() * (F.x(MX_PARK) + 98), z = -98 + r() * 158; if (free(x, z, 1.3)) tree(x, z, true); }
  for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283, p = at(MX_ANGEL_U + Math.cos(a) * 28, MX_ANGEL_V + Math.sin(a) * 28); if (free(p[0], p[1], 1)) tree(p[0], p[1], false); }
  // benches on the medians
  for (let u = -470; u < 520; u += 47) for (const d of [14.5, -14.5]) { if (Math.abs(u) < 55 || Math.abs(u - MX_ANGEL_U) < 70) continue; const p = at(u + 12, mxRefV(u) + d); if (free(p[0], p[1], 1)) bench(p[0], p[1], Math.PI / 2); }
  // traffic lights where the side streets cross
  for (const u of MX_NX.concat(MX_SX)) if (Math.abs(u) > 60 && Math.abs(u - MX_ANGEL_U) > 70 && u < 540) { const p = at(u + 9, mxRefV(u) + (MX_NX.includes(u) ? 33 : -33)); if (free(p[0], p[1], 0.6)) trafficLight(p[0], p[1], 0, r()); }
  // parked cars along the side streets, and cars and the red double-decker Metrobús on Reforma
  for (const u of MX_NX) for (let v = 50; v < 520; v += 12) { if (r() < 0.45) { const p = at(u + (r() < 0.5 ? -4.6 : 4.6), v); if (free(p[0], p[1], 1.2)) car(p[0], p[1], 0, r); } }
  for (const u of MX_SX) for (let v = -50; v > MX_SOUTH + 8; v -= 12) { if (r() < 0.45) { const p = at(u + (r() < 0.5 ? -4.6 : 4.6), v); if (free(p[0], p[1], 1.2)) car(p[0], p[1], 0, r); } }
  for (const v of MX_NP.concat(MX_SP)) for (let u = -500; u < 560; u += 13) { if (r() < 0.35) { const p = at(u, v + (r() < 0.5 ? -4.6 : 4.6)); if (free(p[0], p[1], 1.2)) car(p[0], p[1], Math.PI / 2, r); } }
  const lanes = [[5.5, 1], [-5.5, -1], [21.5, 1], [-21.5, -1]];
  for (let k = 0; k < 16; k++) {
    const L = lanes[k % lanes.length], u = -480 + r() * 900, v = mxRefV(u) + L[0], p = at(u, v), bus = k % 5 === 0 && Math.abs(L[0]) < 8;
    if (!free(p[0], p[1], 1.6)) continue;
    const it = bus ? mxBus(H, p[0], p[1], L[1]) : car(p[0], p[1], L[1] > 0 ? Math.PI / 2 : -Math.PI / 2, r);
    if (it) { it.move = { alongX: true, dir: L[1], lane: F.z(mxRefV(0) + L[0]) - L[1] * 1.1, sp: bus ? 6 : 8 + r() * 5, honk: 0 }; ST.movers.push(it); }
  }
}
// the Metrobús on Reforma: a red double-decker
function mxBus(H, x, z, dir) {
  const { addItem, part } = H, RED = [0.85, 0.12, 0.12], GL = [0.25, 0.32, 0.42];
  return addItem('car', x, z, dir > 0 ? Math.PI / 2 : -Math.PI / 2, 2.2, [part(false, 0, 0.2, 0, 2.0, 0.35, 6.6, [0.12, 0.12, 0.14]), part(false, 0, 0.5, 0, 2.2, 2.6, 7.0, RED),
    part(false, 0, 1.0, 0, 2.24, 0.55, 6.4, GL), part(false, 0, 2.1, 0, 2.24, 0.55, 6.4, GL), part(false, 0, 3.1, 0, 2.1, 0.12, 6.8, [0.92, 0.92, 0.9])], { tint: RED });
}
// the lamps of Reforma: on both pavements and both medians, and along the side streets near the avenue
function mxLamps() {
  const F = MX, out = [];
  for (let u = -520; u < 540; u += 26) for (const d of [28, -28, 15.5, -15.5]) {
    if (Math.hypot(u, 0) < 50 || Math.hypot(u - MX_ANGEL_U, 0) < 64) continue;
    out.push([F.x(u + (d === 15.5 || d === -15.5 ? 13 : 0)), F.z(mxRefV(u) + d)]);
  }
  for (const a of [0, 1.57, 3.14, 4.71]) { out.push([F.x(Math.cos(a) * 48), F.z(Math.sin(a) * 48)]); out.push([F.x(MX_ANGEL_U + Math.cos(a + 0.78) * 62), F.z(MX_ANGEL_V + Math.sin(a + 0.78) * 62)]); }
  return out;
}

// ---- dressing the buildings ---------------------------------------------------------------------------------------------------
function mxDeco(b, d) {
  const A = ARCH[b.key];
  if (b.key === 'MX_ANGBASE') {   // the four bronze figures on the corners and the lion led by a child, facing downtown
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      pp('box', [d.corner(sx < 0 ? 0 : 2, sz < 0 ? 0 : 2)], b.cx + sx * 2.3, d.top, b.cz + sz * 2.3, 0.8, 1.0, 0.8, [0.38, 0.32, 0.24]);
      pp('box', [d.corner(sx < 0 ? 0 : 2, sz < 0 ? 0 : 2)], b.cx + sx * 2.3, d.top + 1.0, b.cz + sz * 2.3, 0.4, 0.4, 0.4, [0.38, 0.32, 0.24]);
    }
    pp('box', [blockAt(b, 2, 0, 1)], d.x0 + b.nx * BS + 0.7, 0, b.cz, 1.4, 0.9, 0.6, [0.38, 0.32, 0.24]);
    pp('box', [blockAt(b, 2, 0, 1)], d.x0 + b.nx * BS + 1.2, 0.9, b.cz, 0.4, 0.4, 0.4, [0.38, 0.32, 0.24]);
    for (let k = 0; k < 4; k++) pp('box', d.all, b.cx, 0, b.cz, b.nx * BS + 2.6 - k * 0.6, 0.25 + k * 0.25, b.nz * BS + 2.6 - k * 0.6, [0.95, 0.92, 0.84]);   // the steps
    return true;
  }
  if (b.key === 'MX_CASONA') { pp('box', d.all, b.cx, d.top, b.cz, b.nx * BS + 0.3, 0.4, b.nz * BS + 0.3, [0.9, 0.82, 0.66]); pp('roof', d.all, b.cx, d.top + 0.4, b.cz, b.nx * BS, 1.0, b.nz * BS, [0.55, 0.3, 0.24]); return true; }
  if (b.key === 'MX_BBVA') {   // the white frame of braces and the sky garden every few floors
    for (let iy = 3; iy < b.ny; iy += 4) for (const bl of floorBlocks(b, iy)) if (bl.ix === 0 || bl.iz === 0 || bl.ix === b.nx - 1 || bl.iz === b.nz - 1) pp('box', [bl], bl.x, iy * BS, bl.z, 2.15, 0.5, 2.15, (iy / 4 | 0) % 2 ? [0.95, 0.95, 0.98] : [0.3, 0.6, 0.3]);
    for (const [ix, iz] of [[0, 0], [b.nx - 1, 0], [0, b.nz - 1], [b.nx - 1, b.nz - 1]]) { const col = []; for (let iy = 0; iy < b.ny; iy++) col.push(blockAt(b, ix, iy, iz)); pp('box', col, d.bx(ix) + (ix ? 1 : -1), 0, d.bz(iz) + (iz ? 1 : -1), 0.5, b.ny * BS, 0.5, [0.95, 0.95, 0.98]); }
    pp('box', floorBlocks(b, b.ny - 1), b.cx, d.top, b.cz, 0.3, 3, 0.3, [0.8, 0.8, 0.82], { blink: true });
    return true;
  }
  if (b.key === 'MX_MAYOR') {   // the dampers that show as diamonds up the sides, the crown and its mast
    for (let iy = 1; iy < b.ny; iy += 3) for (const s of [-1, 1]) pp('box', [blockAt(b, s < 0 ? 0 : b.nx - 1, iy, 1)], b.cx + s * (b.nx + 0.06), iy * BS + 0.5, b.cz, 0.1, 1.2, 1.2, [0.85, 0.88, 0.92]);
    pp('box', floorBlocks(b, b.ny - 1), b.cx, d.top, b.cz, 4, 1.2, 3, [0.55, 0.6, 0.66]);
    pp('box', floorBlocks(b, b.ny - 1), b.cx, d.top + 1.2, b.cz, 0.3, 2.6, 0.3, [0.8, 0.8, 0.82], { blink: true });
    return true;
  }
  if (b.key === 'MX_TREF') {   // the long slots cut in the concrete, zig-zagging up the tower
    for (let iy = 1; iy < b.ny; iy += 2) for (let ix = 0; ix < 2; ix++) { const bl = blockAt(b, ix, iy, 0); if (bl) pp('box', [bl], d.bx(ix) + ((iy / 2 | 0) % 2 ? 0.4 : -0.4), iy * BS + 0.6, d.z0 - 0.04, 1.4, 0.35, 0.08, [0.2, 0.22, 0.3]); }
    pp('box', floorBlocks(b, b.ny - 1), b.cx, d.top, b.cz, 0.25, 2, 0.25, [0.8, 0.8, 0.82], { blink: true });
    return true;
  }
  if (A && A.mat === 3) { pp('box', d.all, b.cx, d.top, b.cz, Math.max(1.2, b.nx * BS - 2.4), 0.9, Math.max(1.2, b.nz * BS - 2.4), [0.5, 0.54, 0.6]); if (b.ny >= 8) pp('box', [d.corner(1, 1)], d.bx(1), d.top + 0.9, d.bz(1), 0.2, 2.4, 0.2, [0.3, 0.3, 0.34], { blink: true }); return true; }
  if (A && A.lot) {   // the flat roofs of the colonias: a parapet, a black water tank, now and then a washing line
    azotea(b, d, b.nx * b.nz >= 4 || d.h1 < 0.6);
    if (A.low && d.h3 > 0.6) awning(b, d.f, AWNING[Math.floor(d.h1 * AWNING.length)], 1.5);
    return true;
  }
  return false;
}

cityWords('Ciudad de México', 'Mexico City'); cityWords('CDMX', 'CDMX');
cityWords('el Ángel de la Independencia', 'the Angel of Independence'); cityWords('la Estela de Luz', 'the Estela de Luz');
cityWords('la Diana Cazadora', 'the Diana the Huntress'); cityWords('la Torre Mayor', 'Torre Mayor'); cityWords('la Torre BBVA', 'the BBVA Tower');
cityWords('la Torre Reforma', 'Torre Reforma');
THEMES.cdmx = {
  key: 'cdmx', name: 'CIUDAD DE MÉXICO', short: 'CDMX', label: ['Ciudad de México', 'Mexico City'], line: ['Reforma, de la Estela de Luz al Ángel', 'Reforma, from the Estela de Luz to the Angel'],
  goalBlocks: 2700,   // the blocks that count as 100%: set so every city takes about the same time (city.js goalTotal)
  items: mxItems, paint: mxPaint, street: mxStreet, lamps: mxLamps, deco: mxDeco,
  itemK: { car: 0.5, tree: 0.85, bench: 0.6, light: 0.6, hydrant: 0.6, stop: 0.6, stat: 1, lamp: 0.55 },   // the street to the map's scale: cars of 11 m, trees of 17 m
  // fuel tanks at two filling stations, and the army coming in down Reforma and the side streets
  fuel: [[165, -195], [205, -195], [165, -235], [205, -235], [-210, -305], [-210, -330], [-210, -355]].map(p => [MX.x(p[0]), MX.z(p[1])]),
  spawns: [[-95, MX.z(9)], [95, MX.z(20)], [MX.x(-140), -96], [MX.x(240), -96], [MX.x(340), -96], [MX.x(-360), 58], [MX.x(130), 58], [MX.x(560), -40]],
  cars: [[1.15, 0.45, 0.62], [0.96, 0.92, 0.88], [1.15, 0.45, 0.62], [0.85, 0.18, 0.15], [0.2, 0.4, 0.85], [0.62, 0.64, 0.7], [0.18, 0.18, 0.22]],   // pink and white: the city's taxis
  bounds: [-96, 96, -94, 62],   // the monster walks the whole map, to the Estela de Luz
  skyHide: () => true,   // the rest of the city is drawn on the map's own streets (mxFarCity)
  skyWall: [[1.0, 0.95, 0.86], [0.86, 0.82, 0.78], [1.05, 0.9, 0.72], [0.78, 0.5, 0.42], [0.95, 0.75, 0.62]],
  skyGlass: [[0.85, 0.95, 1.05], [0.95, 1.0, 1.0]],
  tint(b, r) {
    const A = ARCH[b.key];
    if (A && A.paintAll) return { c: A.paintAll };
    if (A && A.col) return { c: A.plain ? [A.col[0], A.col[1], A.col[2], 1] : A.col, plain: !!A.plain };
    return null;
  },
  fountains: [[MX.x(0), MX.z(0), 'la Diana Cazadora']],
  backdrop(g) {
    mxFarCity(g);
    // Chapultepec Castle on its hill, at the far end of Reforma to the west (19.4204, -99.1817)
    const cx = MX.x(-1184), cz = MX.z(-30);
    farCone(g, cx, cz, 34, 22, [0.36, 0.5, 0.32], 0, 12);
    const W = ps1Mat({ mat: 0, base: [1.3, 1.26, 1.16], texel: 8, fogMax: 0.55 }), R = ps1Mat({ mat: 0, base: [0.7, 0.45, 0.36], texel: 8, fogMax: 0.55 });
    g.add(meshAt(makeBox(10, 5, 26, 2), W, cx, 22.5, cz));
    g.add(meshAt(makeBox(4, 9, 4, 2), W, cx + 2, 25, cz - 8));
    g.add(meshAt(makeBox(9.6, 0.8, 25.6, 2), R, cx, 25.4, cz));
    // Popocatépetl and Iztaccíhuatl, 60 km to the south-east, where they really stand from Reforma
    const dir = (az, dist) => { const a = (az - 90) * Math.PI / 180, e = Math.cos(a), n = -Math.sin(a), c = Math.cos(25.2 * Math.PI / 180), s = Math.sin(25.2 * Math.PI / 180); return [(e * c + n * s) * dist, -(-e * s + n * c) * dist]; };
    const p = dir(125, 440), iz = dir(111, 430), iz2 = dir(103, 430);
    farCone(g, p[0], p[1], 130, 125, [0.38, 0.4, 0.55], 0.3, 13);
    farCone(g, iz[0], iz[1], 100, 80, [0.42, 0.44, 0.58], 0.22, 9);
    farCone(g, iz2[0], iz2[1], 90, 70, [0.42, 0.44, 0.58], 0.2, 9);
  },
};

// the rest of the city beyond the play area, on the same streets as the map: blocks of every height, out of reach
function mxFarCity(g) {
  const F = MX, spots = [];
  const NX = [-440, -330, -250, -140, 0, 120, 240, 340, MX_ANGEL_U, 560], cols = [];
  for (let u = 560; u < 1500; u += 110) cols.push(u);
  const allU = NX.concat(cols);
  for (let i = 0; i + 1 < allU.length; i++) for (let v = -1100; v < 1100; v += 140) {
    const ua = allU[i] + 12, ub = allU[i + 1] - 12;
    for (let k = 0; k < 3; k++) {
      const h = mh(i * 31 + k, Math.round(v)), u0 = ua + (ub - ua) * k / 3, u1 = ua + (ub - ua) * (k + 1) / 3 - 4, v0 = v + 12, v1 = v + 116;
      const x0 = F.x(u0), x1 = F.x(u1), z0 = F.z(v1), z1 = F.z(v0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      const refV = mxRefV((u0 + u1) / 2), nearRef = Math.abs(v0 - refV) < 40 || Math.abs(v1 - refV) < 40 || (v0 < refV && v1 > refV);
      if (nearRef || Math.abs(cx) < 104 && cz > -104 || cz > 60 || (u0 + u1) / 2 < MX_PARK) continue;
      const tall = Math.abs((v0 + v1) / 2 - refV) < 200 ? 1 : 0;
      spots.push({ x: cx, z: cz, w: x1 - x0, d: z1 - z0, h: (3 + h * 10 + tall * h * 22) * 2, t: h, glass: !!(tall && h > 0.6) });
    }
  }
  for (const glass of [false, true]) {
    const list = spots.filter(p => p.glass === glass); if (!list.length) continue;
    const geo = makeBox(1, 1, 1, 2); geo.translate(0, 0.5, 0);
    const m = makeInstanced(geo, ps1Mat({ mat: glass ? 3 : 2, base: [1, 1, 1], texel: 8, tintAttr: true }), list.length, { tint: true });
    const t = m.geometry.attributes.aTint.array;
    list.forEach((p, i) => {
      _sm.compose(_sp.set(p.x, 0, p.z), _sq.identity(), _ss.set(p.w, p.h, p.d)); m.setMatrixAt(i, _sm);
      const c = glass ? MX_GLASS[Math.floor(p.t * MX_GLASS.length)] : MX_CONC[Math.floor(p.t * MX_CONC.length)];
      t[i * 4] = c[0] * 0.9; t[i * 4 + 1] = c[1] * 0.9; t[i * 4 + 2] = c[2] * 0.9; t[i * 4 + 3] = glass ? p.t : -(0.05 + 0.4 * p.t);
    });
    m.count = list.length; m.instanceMatrix.needsUpdate = true; m.geometry.attributes.aTint.needsUpdate = true;
    g.add(m);
  }
}
