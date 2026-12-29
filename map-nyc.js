'use strict';
// New York: Midtown Manhattan from 33rd to 47th Street, between Sixth and Third Avenue. Drawn by hand on the
// grid of the Commissioners' Plan (streets 60 ft wide, 34th and 42nd 100 ft; blocks 200 ft deep; Third to Sixth
// Avenue 920 ft between avenues, Madison and Lexington set in the middle later) and placed by published coordinates
// (Wikipedia, skyscrapercenter.com), in metres from the middle of Fifth Avenue at 42nd Street: u uptown along the
// avenues (the grid leans 29° east of true north) and v east along the streets:
//   Empire State Building 40.748440, -73.985664 · Chrysler Building 40.751652, -73.975311
//   Grand Central Terminal 40.752726, -73.977229 · One Vanderbilt 40.7530, -73.9785 · Library 40.7531, -73.9822
//   MetLife Building 40.7536, -73.9761 · Bank of America Tower 40.7553, -73.9844
// The landmarks stand on their own lots at their heights; the ordinary buildings between them follow the pattern
// of each part of Midtown (towers on the avenues and on 42nd Street, lower walk-ups mid-block, Murray Hill's
// brownstones), not surveyed one by one. One unit is 6.25 m (1/0.16): a block of the game is 12.5 m, about 3 floors.

const NY = realFrame(0.16, 23.6, -3);
// the streets: u of the middle and half the width, 32nd to 48th
const NY_ST = {};
(function () {
  const half = n => n === 34 || n === 42 ? 15.2 : 9.15;
  NY_ST[42] = [0, 15.2];
  for (let n = 41; n >= 32; n--) { const p = NY_ST[n + 1]; NY_ST[n] = [p[0] - p[1] - 61 - half(n), half(n)]; }
  for (let n = 43; n <= 48; n++) { const p = NY_ST[n - 1]; NY_ST[n] = [p[0] + p[1] + 61 + half(n), half(n)]; }
})();
const nyU = n => NY_ST[n][0];
// the avenues: v of the middle and half the width (to the building line); Vanderbilt only from 42nd Street north
const NY_AV = { sixth: [-311, 15.2], fifth: [0, 15.2], madison: [155, 12.2], vanderbilt: [275, 7.5], park: [317, 21.3], lex: [478, 11.4], third: [634, 15.2] };
// Broadway, crossing Sixth Avenue at Herald Square (34th to 35th) on its way north-west to Times Square
const NY_BWAY = [[-900, -240], [-645, -311], [-420, -380], [-300, -417]];
function nyBwayV(u) { const B = NY_BWAY; for (let i = 1; i < B.length; i++) if (u <= B[i][0]) return B[i - 1][1] + (B[i][1] - B[i - 1][1]) * (u - B[i - 1][0]) / (B[i][0] - B[i - 1][0]); return B[B.length - 1][1]; }
// the plots of the landmarks, kept free of ordinary buildings: u0, u1, v0, v1
const NY_SITES = {
  esb: [-722, -661, -144, -15], nypl: [-155.5, -15.2, -296, -15.2], grace: [15.2, 76.2, -296, -196], fifth500: [15.2, 76.2, -60, -15.2],
  boa: [15.2, 76.2, -400, -326], onevan: [15.2, 76.2, 167.2, 267.5], gct: [15.2, 234.6, 282.5, 466.6], helmsley: [252.9, 313.9, 282.5, 351],
  lincoln: [-76.2, -15.2, 167.2, 295.7], bowery: [-76.2, -15.2, 338.3, 420], chanin: [-76.2, -15.2, 420, 466.6], chrysler: [15.2, 76.2, 489.4, 551],
  mobil: [-76.2, -15.2, 489.4, 619], morgan: [-472, -411, 167.2, 260], lordtaylor: [-313.6, -252.8, -100, -15.2], altman: [-636.4, -569.4, 15.2, 142.8],
  macys: [-636.4, -569.4, -420, -340], herald: [-645, -569.4, -340, -296],
};
const NY_BRICK = [[0.86, 0.42, 0.33], [0.7, 0.38, 0.3], [0.62, 0.36, 0.28], [1.0, 0.8, 0.6], [1.04, 0.92, 0.76], [0.9, 0.62, 0.46], [0.78, 0.5, 0.4]];
const NY_STONE = [[1.06, 1.0, 0.9], [0.98, 0.92, 0.8], [1.08, 1.04, 0.96], [0.9, 0.86, 0.8], [1.02, 0.9, 0.74]];
const NY_GLASS = [[0.62, 0.74, 0.86], [0.5, 0.58, 0.66], [0.72, 0.86, 0.92], [0.42, 0.48, 0.55], [0.8, 0.88, 0.95]];

function nyReserved(u0, u1, v0, v1) {
  for (const k in NY_SITES) { const r = NY_SITES[k]; if (u1 > r[0] && u0 < r[1] && v1 > r[2] && v0 < r[3]) return true; }
  // Broadway and Herald Square
  for (const u of [u0, u1]) { const bv = nyBwayV(u); if (v0 < bv + 16 && v1 > bv - 16) return true; }
  return false;
}

// ---- the landmarks --------------------------------------------------------------------------------------------------------
function nyItems() {
  const F = NY, out = [];
  const add = it => { if (it) out.push(it); };
  const box = (ix, iz, x0, x1, z0, z1) => ix >= x0 && ix <= x1 && iz >= z0 && iz <= z1;
  // the Empire State Building (1931): 381 m to the top of the mast, on the whole lot from Fifth Avenue between 33rd and
  // 34th; five floors to the lot line, then the setbacks at the 6th, 21st, 30th, 72nd and 81st floors and the mast
  add(siteItem(F, 'NY_ESB', -691.3, -79.6, 5, 10, 28, { mat: 2, name: 'el Empire State', mon: true, front: { ax: 'z', s: -1 },
    shape: (ix, iy, iz) => {
      if (iy < 2) return 2;
      if (iy < 7) return box(ix, iz, 0, 4, 1, 8) ? 2 : 0;
      if (iy < 9) return box(ix, iz, 1, 3, 2, 7) ? 2 : 0;
      if (iy < 22) return box(ix, iz, 1, 3, 3, 6) ? 2 : 0;
      if (iy < 25) return box(ix, iz, 1, 3, 4, 5) ? 2 : 0;
      return box(ix, iz, 2, 2, 4, 5) ? 2 : 0;
    },
    paint: (ix, iy) => iy >= 25 ? [1.18, 1.16, 1.1, 1] : [1.03, 0.98, 0.88, 1] }));
  // the Chrysler Building (1930): 319 m with its spire, on the corner of Lexington and 42nd; the base to the 16th
  // floor fills the lot, the shaft rises to the eagles of the 61st floor, then the stainless steel crown of arches
  add(siteItem(F, 'NY_CHRY', 45.7, 520.2, 5, 5, 21, { mat: 2, name: 'el edificio Chrysler', mon: true, front: { ax: 'z', s: 1 },
    shape: (ix, iy, iz) => {
      if (iy < 5) return 2;
      if (iy < 18) return box(ix, iz, 1, 3, 1, 3) ? 2 : 0;
      if (iy < 19) return (ix === 2 && iz >= 1 && iz <= 3) || (iz === 2 && ix >= 1 && ix <= 3) ? 2 : 0;
      return ix === 2 && iz === 2 ? 2 : 0;
    },
    paint: (ix, iy) => iy >= 18 ? [1.3, 1.32, 1.36, 1] : [1.1, 1.08, 1.04, 1] }));
  // Grand Central Terminal (1913): the Beaux-Arts head house on 42nd Street, from Vanderbilt Avenue to the Grand Hyatt,
  // the great windows over the concourse, and the Park Avenue Viaduct round it
  add(lotItem(F, 'NY_GCT', 15.2, 150, 285, 408, 3, { mat: 2, name: 'la estación Grand Central', mon: true, front: { ax: 'x', s: -1 },
    shape: (ix, iy, iz) => iy < 2 ? 2 : (ix <= 1 || (iz >= 2 && iz <= 7 && ix <= 7)) ? 2 : 0,
    paint: () => [1.1, 1.04, 0.9, 1] }));
  add(lotItem(F, 'NY_HYATT', 15.2, 76.2, 410, 466.6, 8, { mat: 3, name: 'el Grand Hyatt', paintAll: [0.46, 0.52, 0.56], front: { ax: 'x', s: -1 } }));
  add(lotItem(F, 'NY_GRAYBAR', 82, 160, 420, 466.6, 10, { mat: 2, name: 'el edificio Graybar', col: [1.02, 0.86, 0.66], front: { ax: 'z', s: -1 },
    shape: (ix, iy, iz) => iy >= 8 && ix === 0 ? 0 : 2 }));
  // the MetLife Building (1963), the old Pan Am, astride Park Avenue north of the station: 246 m, an elongated octagon
  add(lotItem(F, 'NY_METLIFE', 157, 234.6, 285, 408, 20, { mat: 2, name: 'el edificio MetLife', mon: true, front: { ax: 'x', s: -1 },
    shape: (ix, iy, iz) => {
      if (iy < 2) return 2;
      if (ix < 1 || ix > 4 || iz < 1 || iz > 8) return 0;
      if ((iz === 1 || iz === 8) && (ix === 1 || ix === 4)) return 0;
      return 2;
    },
    paint: () => [0.86, 0.86, 0.84, 1] }));
  // the Helmsley Building (1929), with Park Avenue running through its arches and its gilded roof and lantern
  add(siteItem(F, 'NY_HELMSLEY', 283.4, 317, 5, 7, 14, { mat: 2, name: 'el edificio Helmsley', front: { ax: 'x', s: -1 },
    shape: (ix, iy, iz) => {
      if (iy < 3) return (iz === 2 || iz === 4) && iy < 2 ? 0 : 2;   // two portals for the avenue
      return box(ix, iz, 1, 3, 2, 4) ? 2 : 0;
    },
    paint: () => [1.06, 0.98, 0.86, 1] }));
  // One Vanderbilt (2020): 427 m to the spire, the whole block from Madison to Vanderbilt, tapering in steps
  add(lotItem(F, 'NY_1VAN', 15.2, 76.2, 167.2, 267.5, 31, { mat: 3, name: 'el One Vanderbilt', mon: true, front: { ax: 'x', s: -1 },
    shape: (ix, iy, iz) => {
      if (iy < 3) return 3;
      if (iy < 15) return box(ix, iz, 0, 4, 1, 6) ? 3 : 0;
      if (iy < 23) return box(ix, iz, 0, 3, 1, 5) ? 3 : 0;
      if (iy < 29) return box(ix, iz, 1, 3, 2, 5) ? 3 : 0;
      return box(ix, iz, 1, 2, 3, 4) ? 3 : 0;
    },
    paintAll: [0.78, 0.86, 0.92] }));
  // One Grand Central Place (the Lincoln Building, 1930), 205 m, across 42nd Street from the station
  add(lotItem(F, 'NY_LINCOLN', -76.2, -15.2, 190, 285, 16, { mat: 2, name: 'el edificio Lincoln', front: { ax: 'x', s: 1 },
    shape: (ix, iy, iz) => iy < 6 ? 2 : iy < 13 ? (box(ix, iz, 1, 3, 1, 5) ? 2 : 0) : (box(ix, iz, 2, 2, 2, 4) ? 2 : 0),
    paint: () => [1.04, 0.98, 0.86, 1] }));
  add(lotItem(F, 'NY_BOWERY', -76.2, -15.2, 340, 418, 5, { mat: 2, name: 'el banco Bowery', col: [1.08, 1.02, 0.9], plain: true, front: { ax: 'x', s: 1 } }));
  // the Chanin Building (1929), 197 m of terracotta and brick on the corner of Lexington and 42nd
  add(lotItem(F, 'NY_CHANIN', -76.2, -15.2, 420, 466.6, 16, { mat: 2, name: 'el edificio Chanin', front: { ax: 'x', s: 1 },
    shape: (ix, iy, iz) => iy < 4 ? 2 : iy < 12 ? (box(ix, iz, 1, 3, 0, 2) ? 2 : 0) : (box(ix, iz, 2, 3, 1, 1) ? 2 : 0),
    paint: (ix, iy) => iy < 1 ? [0.66, 0.5, 0.32, 1] : [1.02, 0.82, 0.62, 1] }));
  // the Socony–Mobil Building (1956), 174 m in embossed stainless steel, Lexington to Third on 42nd Street
  add(lotItem(F, 'NY_MOBIL', -76.2, -15.2, 489.4, 619, 14, { mat: 2, name: 'el edificio Socony-Mobil', front: { ax: 'x', s: 1 },
    shape: (ix, iy, iz) => iy < 2 ? 2 : box(ix, iz, 1, 3, 2, 7) ? 2 : 0,
    paint: () => [1.12, 1.16, 1.22, 1] }));
  // Fifth Avenue at 42nd: 500 Fifth (1931, 212 m) on the corner, and the W. R. Grace Building (1971, 192 m), whose
  // travertine front sweeps in a concave curve down to 42nd Street and Bryant Park
  add(lotItem(F, 'NY_500F', 15.2, 76.2, -60, -15.2, 17, { mat: 2, name: '500 Fifth Avenue', front: { ax: 'z', s: -1 },
    shape: (ix, iy, iz) => iy < 6 ? 2 : iy < 14 ? (ix >= 1 && ix <= 3 ? 2 : 0) : (ix >= 1 && ix <= 2 && iz >= 1 ? 2 : 0),
    paint: () => [1.0, 0.92, 0.8, 1] }));
  add(lotItem(F, 'NY_GRACE', 15.2, 76.2, -296, -196, 15, { mat: 2, name: 'el edificio Grace', mon: true, front: { ax: 'x', s: -1 },
    shape: (ix, iy) => iy < 1 ? (ix === 2 || ix === 3 ? 2 : 0) : iy < 4 ? (ix >= 1 && ix <= 3 ? 2 : 0) : 2,
    paint: (ix, iy, iz) => iz % 2 ? [1.16, 1.14, 1.08, 1] : [1.1, 1.08, 1.02, 1] }));
  // the Bank of America Tower (2009): 366 m with its spire, on Sixth Avenue at 42nd, faceted glass
  add(lotItem(F, 'NY_BOA', 15.2, 76.2, -400, -326.2, 23, { mat: 3, name: 'la Torre Bank of America', mon: true, front: { ax: 'z', s: -1 },
    shape: (ix, iy, iz) => iy < 3 ? 3 : iy < 16 ? (iz >= 1 ? 3 : 0) : iy < 21 ? (ix >= 1 && ix <= 3 && iz >= 1 && iz <= 4 ? 3 : 0) : (ix >= 1 && ix <= 2 && iz >= 2 && iz <= 3 ? 3 : 0),
    paintAll: [0.84, 0.94, 1.0] }));
  // the New York Public Library (1911), white marble, set back from Fifth Avenue on its terrace; Bryant Park behind it
  add(lotItem(F, 'NY_NYPL', -155, -16, -117, -36, 2, { mat: 2, name: 'la Biblioteca Pública de Nueva York', mon: true, front: { ax: 'z', s: -1 },
    shape: (ix, iy, iz) => iy === 0 ? 2 : (iz >= 2 && iz <= 3 && ((ix >= 1 && ix <= 3) || (ix >= 6 && ix <= 8))) ? 0 : 2,
    paint: () => [1.2, 1.17, 1.1, 1] }));
  // the Morgan Library (1906), pink Tennessee marble, Madison Avenue at 36th
  add(lotItem(F, 'NY_MORGAN', -472, -411, 167.2, 230, 1, { mat: 2, name: 'la Biblioteca Morgan', paint: () => [1.14, 1.02, 0.92, 1], front: { ax: 'z', s: 1 } }));
  // the department stores: Lord & Taylor (1914) on Fifth at 38th, B. Altman (1906) on Fifth at 34th, Macy's (1902) on Herald Square
  add(lotItem(F, 'NY_LT', -313.6, -252.8, -100, -15.2, 3, { mat: 2, name: 'Lord & Taylor', paint: () => [0.98, 0.9, 0.78, 1], front: { ax: 'z', s: -1 } }));
  add(lotItem(F, 'NY_ALTMAN', -636.4, -569.4, 15.2, 142.8, 3, { mat: 2, name: 'B. Altman', paint: () => [1.08, 1.04, 0.94, 1], front: { ax: 'z', s: 1 } }));
  add(lotItem(F, 'NY_MACYS', -636.4, -569.4, -420, -340, 4, { mat: 2, name: "Macy's", col: [0.92, 0.72, 0.56], front: { ax: 'z', s: -1 } }));

  // the ordinary buildings, city block by city block
  let k = 0;
  const streets = []; for (let n = 32; n <= 48; n++) streets.push(n);
  for (let i = 0; i + 1 < streets.length; i++) {
    const sa = NY_ST[streets[i]], sb = NY_ST[streets[i + 1]], u0 = sa[0] + sa[1], u1 = sb[0] - sb[1], uMid = (u0 + u1) / 2;
    if (u1 < -790 || u0 > 470) continue;
    const north = uMid > 0;
    const avs = [[-560, 0], NY_AV.sixth, NY_AV.fifth, NY_AV.madison].concat(north ? [NY_AV.vanderbilt] : []).concat([NY_AV.park, NY_AV.lex, NY_AV.third]);
    for (let j = 0; j + 1 < avs.length; j++) {
      const v0 = avs[j][0] + avs[j][1], v1 = avs[j + 1][0] - avs[j + 1][1];
      if (v1 - v0 < 12) continue;
      nyCell(F, add, () => 'NYL' + (k++), u0, u1, v0, v1, avs[j][0] === -560, avs[j + 1][0] === 634, streets[i]);
    }
  }
  return out;
}
// the buildings of one city block: a tower or a loft on each avenue corner, and rows of narrower buildings mid-block,
// facing the street in front and the one behind, with the back yards between them
function nyCell(F, add, key, u0, u1, v0, v1, westEdge, eastEdge, st) {
  const du = u1 - u0, core = u0 > -330 || st === 41 || st === 42 || st === 33;   // north of 38th, and the blocks on 42nd and 34th
  const murray = (u1 < -330 && v0 > 150), garment = (u1 < -330 && v1 < 0);
  const lot = (a, b, c, d, floors, front, kind, h) => {
    if (b - a < 8 || Math.abs(d - c) < 8 || nyReserved(Math.min(a, b), Math.max(a, b), Math.min(c, d), Math.max(c, d))) return;
    let mat = 2, col, plain = false;
    if (kind === 'tower') {
      if (h < 0.45) { mat = 3; col = NY_GLASS[Math.floor(h * 11) % NY_GLASS.length]; }
      else { plain = true; col = NY_STONE[Math.floor(h * 13) % NY_STONE.length]; }
    } else if (kind === 'brownstone') { col = h < 0.6 ? [0.56, 0.36, 0.28] : NY_BRICK[Math.floor(h * 17) % NY_BRICK.length]; }
    else { col = NY_BRICK[Math.floor(h * 17) % NY_BRICK.length]; if (h > 0.82) { plain = true; col = NY_STONE[Math.floor(h * 7) % NY_STONE.length]; } }
    add(lotItem(F, key(), a, b, c, d, floors, { mat, col, plain, front, lot: true, kind, low: floors <= 2, wt: kind !== 'tower' && floors >= 2 && floors <= 6 }));
  };
  const H = (a, b) => mh(Math.round(a * 3), Math.round(b * 5));
  // the corners on each avenue: the whole depth of the block
  const ends = [];
  if (!westEdge) ends.push([v0, 1]);
  if (!eastEdge) ends.push([v1, -1]);
  let va = v0, vb = v1;
  for (const [v, s] of ends) {
    const h = H(u0 + v, v), w = Math.min((v1 - v0) / 2 - 4, (core ? 26 : 20) + h * 22);
    const floors = core ? 5 + Math.floor(h * h * 14) : murray ? 3 + Math.floor(h * 6) : 3 + Math.floor(h * 4);
    const split = du > 50 && h > 0.55;   // now and then two buildings on the corner, one on each street
    if (split) { lot(u0, u0 + du / 2 - 1, v, v + s * w, floors, { ax: 'z', s: -s }, 'tower', h); lot(u0 + du / 2 + 1, u1, v, v + s * w, Math.max(2, floors - 3), { ax: 'z', s: -s }, 'tower', 1 - h); }
    else lot(u0, u1, v, v + s * w, floors, { ax: 'z', s: -s }, 'tower', h);
    if (s > 0) va = v + w + 2; else vb = v - w - 2;
  }
  // mid-block: a row on the street in front (south) and one on the street behind (north)
  const depth = Math.min(25, du / 2 - 4);
  for (const side of [0, 1]) {
    let v = va;
    while (v < vb - 7) {
      const h = H(v + side * 31, u0), w = Math.min(vb - v, (murray ? 7 : 10) + h * (core ? 26 : 16));
      let floors, kind;
      if (murray) { floors = h < 0.7 ? 1 + (h > 0.35 ? 1 : 0) : 3 + Math.floor(h * 5); kind = floors <= 2 ? 'brownstone' : 'mid'; }
      else if (core) { floors = 2 + Math.floor(h * h * 9); kind = floors >= 6 ? 'tower' : 'mid'; }
      else { floors = 2 + Math.floor(h * 4); kind = 'mid'; }
      if (H(v * 7, u0 + side) > 0.08) {
        if (side === 0) lot(u0, u0 + depth, v, v + w, floors, { ax: 'x', s: -1 }, kind, h);
        else lot(u1 - depth, u1, v, v + w, floors, { ax: 'x', s: 1 }, kind, h);
      }
      v += w + 1;
    }
  }
}

// ---- the ground: the avenues and streets, the crossings, Bryant Park, the library terrace, Herald Square -------------------------
function nyPaint(g) {
  const F = NY, P = mapPen(F, g);
  const ASPH = '#45464f', PAVE = '#b8b4ab', KERB = '#cfcbc1', LINE = '#e6e4dc', YEL = '#d9b84a';
  g.fillStyle = '#9a958c'; g.fillRect(-200, -202, 400, 280);   // the blocks: their ground shows where no building stands
  const uS = F.u(-200), uN = F.u(200), vW = F.v(78), vE = F.v(-202);
  // a street: the pavements to the building line, then the roadway
  const road = (pts, half, two) => {
    P.line(pts, half * 2, PAVE);
    P.line(pts, half * 2 - 9.6, ASPH);
    if (two) P.line(pts, 0.9, YEL);
  };
  const gctBlock = (u, v) => u > 0 && u < 240 && v > 270 && v < 470;
  // the numbered streets: 43rd and 44th end at the station, 41st at Bryant Park
  for (let n = 30; n <= 52; n++) {
    const u = n <= 48 ? (NY_ST[n] ? NY_ST[n][0] : null) : nyU(48) + (n - 48) * 79.25;
    const uu = u === null ? nyU(32) - (32 - n) * 79.25 : u, half = NY_ST[n] ? NY_ST[n][1] : 9.15, wide = n === 34 || n === 42;
    if (n === 41) { road([[uu, vW], [uu, -311]], half); road([[uu, 0], [uu, vE]], half); continue; }
    if (n === 43 || n === 44) { road([[uu, vW], [uu, 275]], half); road([[uu, 478], [uu, vE]], half); continue; }
    road([[uu, vW], [uu, vE]], half, wide);
  }
  // the avenues, one way but for Park; Park Avenue stops at the station and goes round it on the viaduct
  for (const k of ['sixth', 'fifth', 'madison', 'lex', 'third']) { const [v, h] = NY_AV[k]; road([[uS, v], [uN, v]], h); }
  road([[nyU(42), 275], [uN, 275]], NY_AV.vanderbilt[1]);
  road([[uS, 317], [-15, 317]], 21.3, true); road([[245, 317], [uN, 317]], 21.3, true);
  // Park Avenue's planted medians in Murray Hill, over the tunnel, to 40th Street
  for (let n = 32; n < 40; n++) { const a = NY_ST[n][0] + NY_ST[n][1] + 3, b = NY_ST[n + 1][0] - NY_ST[n + 1][1] - 3; P.rect(a, b, 314, 320, '#5c8a4a'); }
  // the viaduct ramp, rising in the middle of Park Avenue from 40th Street to the bridge over 42nd
  P.rect(nyU(40) + 10, nyU(42) + 15, 311, 323, '#5d5d66'); P.rect(nyU(40) + 10, nyU(42) + 15, 310, 311, KERB); P.rect(nyU(40) + 10, nyU(42) + 15, 323, 324, KERB);
  // Broadway and Herald Square
  P.line(NY_BWAY, 24, PAVE); P.line(NY_BWAY, 15, ASPH);
  P.rect(NY_ST[34][0] + 15, NY_ST[35][0] - 9, -335, -318, '#7f9a6a');
  // lane lines on the avenues
  for (const k of ['sixth', 'fifth', 'madison', 'lex']) { const v = NY_AV[k][0]; for (const d of [-3.4, 0, 3.4]) P.line([[uS, v + d], [uN, v + d]], 0.3, LINE, [3, 6]); }
  // the crossings at each corner
  for (let n = 32; n <= 48; n++) {
    const u = NY_ST[n][0], hs = NY_ST[n][1];
    for (const k in NY_AV) {
      const [v, h] = NY_AV[k];
      if (k === 'vanderbilt' && u < 0) continue;
      if (k === 'park' && u > -10 && u < 250) continue;
      P.zebra(u + hs + 2, v, h * 2 - 9, 3, false); P.zebra(u - hs - 2, v, h * 2 - 9, 3, false);
      P.zebra(u, v + h + 2, hs * 2 - 9, 3, true); P.zebra(u, v - h - 2, hs * 2 - 9, 3, true);
    }
  }
  // Bryant Park: the lawn, the gravel walks under the plane trees, the terrace behind the library and the fountain
  const bp = NY_SITES.nypl;
  P.rect(bp[0], bp[1], bp[2], -117, '#c9bb9c');
  P.rect(bp[0] + 22, bp[1] - 22, -270, -140, '#6b9a52');
  P.rect(bp[0] + 6, bp[1] - 6, -125, -117, '#d5cbb6');
  P.circle((bp[0] + bp[1]) / 2, -285, 7, '#cfc6b2'); P.circle((bp[0] + bp[1]) / 2, -285, 5, '#4f7fa6');
  // the library's terrace and its steps down to Fifth Avenue
  P.rect(bp[0], bp[1], -36, -15.2, '#ddd7ca');
  for (let d = 0; d < 5; d++) P.rect(-102, -70, -16 - d * 2, -15.2 - d * 2, d % 2 ? '#d0c9ba' : '#e6e0d3');
  P.rect(-150, -125, -36, -20, '#7aa064'); P.rect(-45, -20, -36, -20, '#7aa064');
  // the plazas of the towers
  for (const k of ['grace', 'boa']) { const r = NY_SITES[k]; P.rect(r[0], r[1], r[2], r[3], '#c7c1b4'); }
  P.rect(NY_SITES.esb[0], NY_SITES.esb[1], NY_SITES.esb[2], NY_SITES.esb[3], '#c9c3b6');
}

// ---- the life of the street: the trees of the side streets and Bryant Park, the lamps, the taxis and buses, the lions ------------
function nyStreet(H) {
  const F = NY, { r, free, tree, car, bench, addItem, part, trafficLight, hydrant } = H;
  const at = (u, v) => [F.x(u), F.z(v)];
  const mon = (name, u, v, parts, o) => { const p = at(u, v); return addItem('mon', p[0], p[1], o.yaw || 0, o.r || 1.2, parts, Object.assign({ name, len: o.len || 3 }, o)); };
  const STONE = [1.1, 1.06, 0.98], BRONZE = [0.36, 0.32, 0.26], GREEN = [0.25, 0.48, 0.35];
  // Patience and Fortitude, the marble lions on the library steps
  for (const [name, u] of [['el león Paciencia', -112], ['el león Fortaleza', -60]]) {
    mon(name, u, -27, [part(false, 0, 0, 0, 1.6, 0.9, 3.2, STONE), part(false, 0, 0.9, -0.4, 1.0, 0.8, 2.0, STONE), part(false, 0, 1.4, 0.9, 1.0, 1.1, 0.9, STONE),
      part(false, 0, 1.6, 1.35, 0.6, 0.5, 0.3, STONE), part(false, 0, 1.0, -1.4, 0.25, 0.25, 0.8, STONE)], { r: 1.2, len: 3, pts: 900, yaw: -Math.PI / 2 });
  }
  // William Cullen Bryant on his bronze seat behind the library, and Gertrude Stein on the park's terrace
  mon('la estatua de William Cullen Bryant', -85, -122, [part(false, 0, 0, 0, 2.2, 0.8, 1.6, [0.86, 0.84, 0.8]), part(false, 0, 0.8, 0, 0.9, 1.0, 0.8, BRONZE), part(false, 0, 1.8, 0, 0.4, 0.4, 0.4, BRONZE)], { r: 1.1, len: 2, pts: 400, yaw: Math.PI / 2 });
  // the plane trees of Bryant Park, in rows along the walks of 40th and 42nd Street, and round the lawn
  const bp = NY_SITES.nypl;
  for (let v = -282; v < -125; v += 8) for (const u of [bp[0] + 8, bp[0] + 15, bp[1] - 8, bp[1] - 15]) { const p = at(u, v); if (r() < 0.9 && free(p[0], p[1], 1.0)) tree(p[0], p[1], false); }
  for (let v = -262; v < -150; v += 14) for (const u of [bp[0] + 30, bp[1] - 30]) { const p = at(u, v); if (free(p[0], p[1], 1.0)) bench(p[0], p[1], Math.PI / 2); }
  // the trees of the side streets, one every two or three lots, more in Murray Hill
  for (let n = 32; n <= 48; n++) {
    const u = NY_ST[n][0], hs = NY_ST[n][1];
    for (let v = -390; v < 600; v += 11) {
      const mur = v > 155 && u < -330;
      if (r() > (mur ? 0.5 : 0.22)) continue;
      const side = r() < 0.5 ? 1 : -1, p = at(u + side * (hs - 2.2), v);
      if (nyOnAvenue(v, 4) || !free(p[0], p[1], 1.2)) continue;
      tree(p[0], p[1], false);
    }
  }
  // hydrants and traffic lights on the corners, the subway entrances on 42nd and 34th, the steam stacks
  for (let n = 32; n <= 48; n++) for (const k of ['sixth', 'fifth', 'madison', 'park', 'lex']) {
    const u = NY_ST[n][0], hs = NY_ST[n][1], [v, h] = NY_AV[k];
    if (k === 'park' && u > -10 && u < 250) continue;
    const p = at(u + hs + 2, v + h - 1.5); if (free(p[0], p[1], 0.6)) trafficLight(p[0], p[1], Math.PI, r());
    const q = at(u - hs - 2, v - h + 1.5); if (r() < 0.5 && free(q[0], q[1], 0.6)) hydrant(q[0], q[1]);
  }
  for (const [u, v] of [[-22, 8], [-22, -260], [22, 140], [-22, 330], [-653, -290], [-653, 8], [-638, 160]]) {
    const p = at(u, v);   // a subway entrance: the railings and the green globes
    if (free(p[0], p[1], 1.2)) addItem('stop', p[0], p[1], 0, 1.4, [part(false, 0, 0, -1, 2.2, 1.0, 0.1, GREEN), part(false, -1.1, 0, 0, 0.1, 1.0, 2.0, GREEN), part(false, 1.1, 0, 0, 0.1, 1.0, 2.0, GREEN),
      part(false, -1.1, 1.0, 1.0, 0.1, 0.9, 0.1, GREEN), part(false, -1.1, 1.9, 1.0, 0.4, 0.4, 0.4, [0.5, 1.4, 0.6]), part(false, 1.1, 1.0, 1.0, 0.1, 0.9, 0.1, GREEN), part(false, 1.1, 1.9, 1.0, 0.4, 0.4, 0.4, [0.5, 1.4, 0.6])]);
  }
  for (const [u, v] of [[-402, 80], [-164, 236], [85, -120], [-560, 400], [164, 560]]) {
    const p = at(u, v);   // the orange and white chimneys over the steam pipes
    if (free(p[0], p[1], 0.8)) addItem('stop', p[0], p[1], 0, 0.7, [part(false, 0, 0, 0, 0.9, 0.9, 0.9, [1.4, 0.55, 0.15]), part(false, 0, 0.9, 0, 0.9, 0.5, 0.9, [1.4, 1.36, 1.3]), part(false, 0, 1.4, 0, 0.9, 0.9, 0.9, [1.4, 0.55, 0.15]), part(false, 0, 2.3, 0, 0.9, 0.4, 0.9, [1.4, 1.36, 1.3])]);
  }
  // cars parked along the side streets, and the traffic on the avenues: yellow cabs and the city's blue and white buses
  for (let n = 32; n <= 48; n++) {
    const u = NY_ST[n][0], hs = NY_ST[n][1];
    for (let v = -390; v < 600; v += 9) {
      if (r() > 0.28 || nyOnAvenue(v, 6)) continue;
      const p = at(u + (r() < 0.5 ? 1 : -1) * (hs - 6.8), v);
      if (free(p[0], p[1], 1.2)) car(p[0], p[1], 0, r);
    }
  }
  const lanes = [];   // [v of the lane, way]: Fifth and Lexington go downtown, Sixth, Madison and Third uptown, Park both
  for (const d of [-3.4, 0, 3.4]) { lanes.push([NY_AV.fifth[0] + d, -1], [NY_AV.lex[0] + d, -1], [NY_AV.sixth[0] + d, 1], [NY_AV.madison[0] + d, 1]); }
  lanes.push([NY_AV.park[0] + 5, 1], [NY_AV.park[0] - 5, -1]);
  for (let k = 0; k < 26; k++) {
    const L = lanes[k % lanes.length], u = -740 + r() * 1180;
    if (L[0] > 300 && L[0] < 340 && u > -20 && u < 250) continue;
    const p = at(u, L[0]), bus = k % 7 === 3;
    if (!free(p[0], p[1], 1.6)) continue;
    const it = bus ? nyBus(H, p[0], p[1], L[1]) : car(p[0], p[1], L[1] > 0 ? Math.PI / 2 : -Math.PI / 2, r);
    if (it) { it.move = { alongX: true, dir: L[1], lane: p[1], sp: bus ? 5 : 7 + r() * 5, honk: 0 }; ST.movers.push(it); }
  }
}
function nyOnAvenue(v, pad) { for (const k in NY_AV) { const [c, h] = NY_AV[k]; if (Math.abs(v - c) < h + pad) return true; } return false; }
// a city bus: blue and white
function nyBus(H, x, z, dir) {
  const { addItem, part } = H, W = [1.2, 1.2, 1.22], BL = [0.2, 0.38, 0.85], GL = [0.25, 0.32, 0.42];
  return addItem('car', x, z, dir > 0 ? Math.PI / 2 : -Math.PI / 2, 2.2, [part(false, 0, 0.2, 0, 2.0, 0.35, 6.6, [0.12, 0.12, 0.14]), part(false, 0, 0.5, 0, 2.2, 2.0, 7.0, W),
    part(false, 0, 0.55, 0, 2.24, 0.4, 7.04, BL), part(false, 0, 1.3, 0, 2.24, 0.7, 6.6, GL), part(false, 0, 2.5, 0, 2.1, 0.12, 6.8, [0.9, 0.9, 0.9])], { tint: W });
}
// the lamps: both sides of each avenue, a lamp at each corner and one mid-block on the long blocks
function nyLamps() {
  const F = NY, out = [];
  for (const k of ['sixth', 'fifth', 'madison', 'park', 'lex']) {
    const [v, h] = NY_AV[k];
    for (let n = 32; n <= 48; n++) {
      const u = NY_ST[n][0] + NY_ST[n][1] + 4;
      if (k === 'park' && u > -10 && u < 250) continue;
      out.push([F.x(u), F.z(v + h - 1.2)], [F.x(u + 30), F.z(v - h + 1.2)]);
    }
  }
  for (let n = 32; n <= 48; n++) for (const v of [-160, 80, 240, 400, 560]) out.push([F.x(NY_ST[n][0] + NY_ST[n][1] - 1.2), F.z(v)]);
  return out.filter(p => p[0] > -99 && p[0] < 99 && p[1] > -99 && p[1] < 66);
}

// ---- dressing the buildings ---------------------------------------------------------------------------------------------------
const NY_STEEL = [1.3, 1.32, 1.36], NY_DARK = [0.22, 0.24, 0.3], NY_WOOD = [0.6, 0.44, 0.3];
function nyDeco(b, d) {
  const A = ARCH[b.key];
  const top = (iy) => floorBlocks(b, iy);
  if (b.key === 'NY_ESB') {
    // the aluminium spandrels running up the shaft, the 86th-floor deck, the mast and the antenna, lit at night
    for (let iz = 3; iz <= 6; iz++) pp('box', [blockAt(b, 1, 9, iz), blockAt(b, 1, 21, iz)], d.x0 + 2, 18, d.bz(iz), 0.1, 26, 0.3, [0.8, 0.82, 0.86]);
    for (let iz = 3; iz <= 6; iz++) pp('box', [blockAt(b, 3, 9, iz), blockAt(b, 3, 21, iz)], d.x0 + 8, 18, d.bz(iz), 0.1, 26, 0.3, [0.8, 0.82, 0.86]);
    pp('box', top(24), b.cx, 50, b.cz, 6.4, 0.5, 4.4, [0.9, 0.9, 0.92]);
    pp('box', top(27), b.cx, d.top, b.cz, 1.6, 2.6, 1.6, [1.2, 1.18, 1.1]);
    pp('spire', top(27), b.cx, d.top + 2.6, b.cz, 0.7, 10, 0.7, [0.85, 0.86, 0.9], { blink: true });
    pp('box', top(25), b.cx, 50.5, b.cz, 2.4, 3.5, 4.2, [1.4, 1.2, 0.55]);
    return true;
  }
  if (b.key === 'NY_CHRY') {
    // the crown: seven arches of stainless steel narrowing in steps, with their triangular windows, then the needle
    for (let k = 0; k < 6; k++) {
      const w = 7.2 - k * 1.1, y = 36 + k * 1.5;
      pp('box', top(17 + Math.min(3, k >> 1)), b.cx, y, b.cz, w, 1.0, w, NY_STEEL);
      for (const s of [-1, 1]) { pp('box', top(17 + Math.min(3, k >> 1)), b.cx + s * (w / 2 + 0.02), y + 0.3, b.cz, 0.05, 0.5, w * 0.3, NY_DARK); pp('box', top(17 + Math.min(3, k >> 1)), b.cx, y + 0.3, b.cz + s * (w / 2 + 0.02), w * 0.3, 0.5, 0.05, NY_DARK); }
    }
    pp('spire', top(20), b.cx, d.top, b.cz, 0.8, 9, 0.8, NY_STEEL, { blink: true });
    // the eagles of the 61st floor, out from the four corners, and the winged radiator caps of the 31st
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      pp('box', [blockAt(b, sx < 0 ? 1 : 3, 17, sz < 0 ? 1 : 3)], b.cx + sx * 3.4, 35.2, b.cz + sz * 3.4, 0.6, 0.5, 0.6, NY_STEEL);
      pp('box', [blockAt(b, sx < 0 ? 1 : 3, 8, sz < 0 ? 1 : 3)], b.cx + sx * 3.2, 17.4, b.cz + sz * 3.2, 0.5, 0.4, 0.5, NY_STEEL);
    }
    for (let iy = 0; iy < 18; iy += 1) for (const s of [-1, 1]) pp('box', [blockAt(b, 2, iy, s < 0 ? 1 : 3)], b.cx, iy * BS + 1, b.cz + s * (iy < 5 ? 5.02 : 3.02), 0.5, 2, 0.05, [0.36, 0.38, 0.42]);   // the dark brick stripes
    return true;
  }
  if (b.key === 'NY_GCT') {
    // the three great arched windows between the columns on 42nd Street, Mercury and the Tiffany clock on top, the copper roof
    const x = d.x0 - 0.04;
    for (const dz of [-6, 0, 6]) { pp('box', [blockAt(b, 0, 1, 5)], x, 1.4, b.cz + dz, 0.08, 3.4, 3.4, NY_DARK); pp('box', [blockAt(b, 0, 2, 5)], x, 4.8, b.cz + dz, 0.08, 0.8, 2.4, NY_DARK); }
    for (const dz of [-9, -3, 3, 9]) pp('box', [blockAt(b, 0, 1, 5)], x - 0.2, 1, b.cz + dz, 0.5, 4.6, 0.7, [1.16, 1.1, 0.96]);
    pp('box', [blockAt(b, 0, 2, 5)], x + 0.6, 6, b.cz, 1.2, 1.0, 9, [1.12, 1.06, 0.92]);
    pp('box', [blockAt(b, 0, 2, 5)], x + 0.6, 7, b.cz, 1.0, 1.6, 2.0, [0.5, 0.72, 0.6]);
    pp('box', [blockAt(b, 0, 2, 5)], x + 0.1, 7.3, b.cz, 0.2, 1.0, 1.0, [1.5, 1.3, 0.6]);
    pp('box', top(2).filter(bl => bl.ix >= 2), b.cx + 2, d.top, b.cz, (b.nx - 3) * BS, 0.6, 12, [0.48, 0.7, 0.6]);
    // the Park Avenue Viaduct: a deck on columns round the station, from the bridge over 42nd Street
    return true;
  }
  if (b.key === 'NY_METLIFE') {
    pp('box', top(19), b.cx, d.top, b.cz, 9.6, 0.7, 14, [0.7, 0.7, 0.7]);
    for (const s of [-1, 1]) pp('box', top(19), b.cx + s * 4.05, d.top - 1.4, b.cz, 0.08, 1.1, 8, [1.5, 1.5, 1.55]);   // the name on the top, east and west
    return true;
  }
  if (b.key === 'NY_HELMSLEY') {
    pp('roof', top(13), b.cx, d.top, b.cz, 5.6, 3.2, 5.6, [1.4, 1.08, 0.4]);
    pp('box', top(13), b.cx, d.top + 3.2, b.cz, 0.9, 1.6, 0.9, [1.45, 1.12, 0.42]);
    pp('spire', top(13), b.cx, d.top + 4.8, b.cz, 0.5, 1.6, 0.5, [1.45, 1.12, 0.42]);
    pp('box', [blockAt(b, 0, 2, 3)], d.x0 - 0.05, 4.6, b.cz, 0.08, 1.2, 1.2, [1.3, 1.25, 1.0]);   // the clock
    return true;
  }
  if (b.key === 'NY_1VAN') {   // the terracotta spandrels on the glass and the spire
    for (let iy = 3; iy < 31; iy += 2) for (const bl of floorBlocks(b, iy)) if (bl.ix === 0) pp('box', [bl], bl.x - 1.02, iy * BS + 0.2, bl.z, 0.05, 0.3, 2.0, [0.96, 0.88, 0.76]);
    pp('spire', top(30), b.cx, d.top, b.cz, 0.6, 5, 0.6, [0.9, 0.9, 0.92], { blink: true });
    return true;
  }
  if (b.key === 'NY_BOA') { pp('spire', top(22), b.cx, d.top, b.cz, 0.5, 12, 0.5, [0.9, 0.92, 0.96], { blink: true }); return true; }
  if (b.key === 'NY_LINCOLN' || b.key === 'NY_CHANIN') {
    pp('roof', top(b.ny - 1), b.cx, d.top, b.cz, 2.6, 2.0, 4.0, b.key === 'NY_CHANIN' ? [0.62, 0.46, 0.28] : [0.5, 0.56, 0.54]);
    return true;
  }
  if (b.key === 'NY_NYPL') {
    // the portico on Fifth Avenue: six pairs of Corinthian columns under the attic, and the three arches of the entrance
    const z = d.z0 - 0.4;
    for (let k = 0; k < 6; k++) pp('box', [blockAt(b, 4, 0, 0)], b.cx - 3.75 + k * 1.5, 0, z, 0.5, 3.6, 0.5, [1.22, 1.2, 1.14]);
    pp('box', [blockAt(b, 4, 1, 0)], b.cx, 3.6, z, 9.6, 0.6, 1.0, [1.22, 1.2, 1.14]);
    for (const dx of [-2, 0, 2]) pp('box', [blockAt(b, 4, 0, 0)], b.cx + dx, 0, d.z0 - 0.02, 1.2, 2.2, 0.05, NY_DARK);
    return true;
  }
  if (b.key === 'NY_MACYS') { pp('box', [blockAt(b, b.nx - 1, 3, 0)], d.x0 + b.nx * BS - 3, 6.4, d.z0 - 0.06, 4.4, 1.0, 0.08, [1.5, 0.2, 0.2]); return true; }
  if (b.key === 'NY_ESB' || b.key === 'NY_GRACE') return true;
  if (b.key.startsWith('NY_') && !(A && A.lot)) {   // the other landmarks: a plain parapet, a mast on the tall ones
    pp('box', top(b.ny - 1), b.cx, d.top, b.cz, b.nx * BS - 0.4, 0.4, b.nz * BS - 0.4, [b.tint[0] * 0.8, b.tint[1] * 0.8, b.tint[2] * 0.8]);
    if (b.ny >= 10) pp('box', top(b.ny - 1), b.cx, d.top + 0.4, b.cz, 0.2, 2.4, 0.2, [0.3, 0.3, 0.34], { blink: true });
    return true;
  }
  if (A && A.lot) {
    if (A.mat === 3) { pp('box', d.all, b.cx, d.top, b.cz, Math.max(1.2, b.nx * BS - 2.4), 0.8, Math.max(1.2, b.nz * BS - 2.4), [0.5, 0.54, 0.6]); return true; }
    // the parapet, and on the old brick buildings the wooden water tower on its steel legs, the city's mark on the skyline
    for (let ix = 0; ix < b.nx; ix++) for (const iz of [0, b.nz - 1]) pp('box', [d.corner(ix, iz)], d.bx(ix), d.top, iz ? d.z0 + b.nz * BS - 0.15 : d.z0 + 0.15, 2.0, 0.4, 0.3, [b.tint[0] * 0.8, b.tint[1] * 0.8, b.tint[2] * 0.8]);
    if (A.wt && d.h1 < 0.55) {
      const tx = d.h2 < 0.5 ? 0 : b.nx - 1, tz = d.h3 < 0.5 ? 0 : b.nz - 1, x = d.bx(tx), z = d.bz(tz), sup = [d.corner(tx, tz)];
      pp('box', sup, x, d.top, z, 1.2, 1.0, 1.2, [0.2, 0.2, 0.22]);
      pp('tank', sup, x, d.top + 1.0, z, 1.5, 1.4, 1.5, NY_WOOD);
      pp('roof', sup, x, d.top + 2.4, z, 1.6, 0.7, 1.6, [0.3, 0.28, 0.26]);
    }
    if (A.kind === 'brownstone') { const f = d.f; if (f) pp('box', [blockAt(b, 0, 0, 0)], b.cx + (f.ax === 'x' ? f.s * (b.nx + 0.6) : 0), 0, b.cz + (f.ax === 'z' ? f.s * (b.nz + 0.6) : 0), 1.0, 0.9, 1.0, [0.5, 0.33, 0.26]); }   // the stoop
    return true;
  }
  return false;
}

cityWords('Nueva York', 'New York'); cityWords('el Empire State', 'the Empire State'); cityWords('el edificio Chrysler', 'the Chrysler Building');
cityWords('la estación Grand Central', 'Grand Central Terminal'); cityWords('el edificio MetLife', 'the MetLife Building'); cityWords('el One Vanderbilt', 'One Vanderbilt');
cityWords('la Biblioteca Pública de Nueva York', 'the New York Public Library'); cityWords('el edificio Grace', 'the Grace Building');
cityWords('la Torre Bank of America', 'the Bank of America Tower'); cityWords('el león Paciencia', 'Patience the lion'); cityWords('el león Fortaleza', 'Fortitude the lion');
cityWords('la estatua de William Cullen Bryant', 'the statue of William Cullen Bryant');
THEMES.nyc = {
  key: 'nyc', name: 'NUEVA YORK', short: 'NY', label: ['Nueva York', 'New York'], line: ['Midtown, del Empire State al Chrysler', 'Midtown, from the Empire State to the Chrysler'],
  goalBlocks: 4100,   // the blocks that count as 100%: set so every city takes about the same time (city.js goalTotal)
  items: nyItems, paint: nyPaint, street: nyStreet, lamps: nyLamps, deco: nyDeco,
  itemK: { car: 0.45, tree: 0.75, bench: 0.55, light: 0.55, hydrant: 0.55, stop: 0.6, stat: 0.9, lamp: 0.5 },
  // fuel tanks in a garage on West 36th Street, and the army coming down the avenues and along 42nd and 34th Street
  fuel: [[-440, -180], [-440, -200], [-420, -180], [-420, -200], [-460, -190]].map(p => [NY.x(p[0]), NY.z(p[1])]),
  spawns: [[-96, NY.z(0)], [96, NY.z(0)], [-96, NY.z(155)], [96, NY.z(155)], [-96, NY.z(478)], [96, NY.z(-311)], [NY.x(0), 60], [NY.x(-646), 60], [NY.x(-646), -96]],
  cars: [[1.45, 1.1, 0.2], [1.45, 1.1, 0.2], [1.45, 1.1, 0.2], [0.14, 0.14, 0.16], [0.95, 0.95, 0.96], [0.55, 0.58, 0.64], [0.2, 0.3, 0.6], [1.45, 1.1, 0.2]],   // mostly yellow cabs
  skyHide: () => true,
  bounds: [-96, 96, -94, 62],   // the monster walks the whole map
  tint(b) {
    const A = ARCH[b.key];
    if (A && A.paintAll) return { c: A.paintAll };
    if (A && A.col) return { c: A.plain ? [A.col[0], A.col[1], A.col[2], 1] : A.col, plain: !!A.plain };
    return null;
  },
  fountains: [[NY.x(-85), NY.z(-285), '']],
  backdrop(g) { nyFarCity(g); },
};
REAL_CITIES.push({ key: 'nyc', num: 1776 });
SECRET_CITIES[1776] = 'nyc';

// the rest of Manhattan beyond the play area, on the same grid: Midtown's towers all round, Rockefeller Center,
// the towers of 57th Street and the United Nations, Hudson Yards, and One World Trade
// Center at the end of the avenues downtown, each where it stands
function nyFarCity(g) {
  const F = NY, spots = [];
  const avs = [-1400, -1130, -860, -585, -311, 0, 155, 317, 478, 634, 850, 1080];
  const sts = []; for (let n = 20; n <= 62; n++) sts.push(n <= 48 && n >= 32 ? NY_ST[n][0] : n < 32 ? nyU(32) - (32 - n) * 79.25 : nyU(48) + (n - 48) * 79.25);
  for (let i = 0; i + 1 < avs.length; i++) for (let j = 0; j + 1 < sts.length; j++) {
    const v0 = avs[i] + 16, v1 = avs[i + 1] - 16, u0 = sts[j] + 10, u1 = sts[j + 1] - 10;
    const n = Math.max(1, Math.round((v1 - v0) / 70));
    for (let k = 0; k < n; k++) {
      const a = v0 + (v1 - v0) * k / n, b = v0 + (v1 - v0) * (k + 1) / n - 6, cu = (u0 + u1) / 2, cv = (a + b) / 2;
      const x = F.x(cu), z = F.z(cv);
      if (x > -102 && x < 102 && z > -102 && z < 64) continue;
      const h = mh(i * 37 + k, j * 11), midtown = cu > -900 && cu < 1300 ? 1 : 0.5;
      // behind the camera, on the near side, the blocks stay low so they never stand between it and the monster
      const bh = z > 60 && z < 160 ? 2 + h * 4 : (3 + h * 9 + midtown * h * h * 26) * 1.6;
      spots.push({ x, z, w: (b - a) * F.S, d: (u1 - u0) * F.S, h: bh, t: h, glass: h > 0.75 && bh > 8 });
    }
  }
  // the tall ones, by their coordinates: [u, v, width, depth, height in metres, glass]
  const tall = [
    [590, -170, 60, 30, 259, false],    // 30 Rockefeller Plaza
    [1190, -230, 18, 18, 435, false],   // 111 West 57th
    [1200, -700, 36, 36, 472, true],    // Central Park Tower
    [1190, 395, 28, 28, 426, false],    // 432 Park Avenue
    [250, 1160, 22, 87, 155, true],     // the Secretariat of the United Nations
    [-731, -1410, 60, 60, 387, true],   // 30 Hudson Yards
    [-731, -1250, 50, 50, 300, true],
  ];
  for (const [u, v, w, dd, hm, gl] of tall) spots.push({ x: F.x(u), z: F.z(v), w: dd * F.S, d: w * F.S, h: hm * F.S, t: 0.5, glass: gl });
  // One World Trade Center, 541 m, 4.6 km downtown at the end of Fifth and Sixth Avenue: drawn nearer and smaller, in the same line
  const k = 520 / (4600 * F.S);
  spots.push({ x: F.x(0) - 520, z: F.z(-120), w: 60 * F.S * k * 1.6, d: 60 * F.S * k * 1.6, h: 417 * F.S * k * 1.6, t: 0.9, glass: true });
  for (const kind of ['stone', 'glass', 'sign']) {
    const list = spots.filter(p => (kind === 'sign' ? p.sign : !p.sign && (kind === 'glass') === !!p.glass)); if (!list.length) continue;
    const geo = makeBox(1, 1, 1, 2); geo.translate(0, 0.5, 0);
    const m = makeInstanced(geo, ps1Mat({ mat: kind === 'glass' ? 3 : 2, base: [1, 1, 1], texel: 8, tintAttr: true }), list.length, { tint: true });
    const t = m.geometry.attributes.aTint.array;
    const SIGNS = [[1.6, 0.3, 0.35], [0.3, 0.7, 1.6], [1.6, 1.3, 0.3], [0.4, 1.5, 0.6], [1.5, 0.4, 1.4]];
    list.forEach((p, i) => {
      _sm.compose(_sp.set(p.x, p.y || 0, p.z), _sq.identity(), _ss.set(p.w, p.h, p.d)); m.setMatrixAt(i, _sm);
      const c = kind === 'sign' ? SIGNS[i % SIGNS.length] : kind === 'glass' ? NY_GLASS[Math.floor(p.t * NY_GLASS.length)] : p.t < 0.5 ? NY_BRICK[Math.floor(p.t * 2 * NY_BRICK.length)] : NY_STONE[Math.floor((p.t - 0.5) * 2 * NY_STONE.length)];
      t[i * 4] = c[0] * 0.9; t[i * 4 + 1] = c[1] * 0.9; t[i * 4 + 2] = c[2] * 0.9; t[i * 4 + 3] = kind === 'glass' ? p.t : kind === 'sign' ? -0.9 : -(0.05 + 0.4 * p.t);
    });
    m.count = list.length; m.instanceMatrix.needsUpdate = true; m.geometry.attributes.aTint.needsUpdate = true;
    g.add(m);
  }
  // One World Trade Center's spire
  g.add(meshAt(makeBox(0.6, 124 * F.S * k * 1.6, 0.6, 2), ps1Mat({ mat: 0, base: [1.2, 1.2, 1.25], texel: 8, fogMax: 0.6 }), F.x(0) - 520, 417 * F.S * k * 1.6 + 124 * F.S * k * 0.8, F.z(-120)));
}
