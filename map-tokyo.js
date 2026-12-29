'use strict';
// Tokyo: Shibuya, round the scramble crossing in front of the station, in metres from the middle of the crossing
// (35.65950, 139.70056): u east and v north. Drawn by hand from published coordinates (Wikipedia, skyscrapercenter.com):
//   Shibuya Scramble Square 35.65806, 139.70139 (229.7 m) · Shibuya Hikarie 35.6590, 139.7036 (182.5 m)
//   Shibuya Stream 35.6573, 139.7028 (180 m) · Cerulean Tower 35.6564, 139.6987 (184 m) · Hachikō 35.6590, 139.7006
// The station, the JR lines on their embankment, Route 246 with the Metropolitan Expressway over it, Meiji-dori, Dogenzaka,
// Bunkamura-dori, Center Gai, Inokashira-dori and Kōen-dori are where those points put them, to within some tens of
// metres; the lanes between them and the ordinary buildings follow the pattern of Udagawachō, Dōgenzaka and
// Sakuragaokachō, not surveyed one by one. One unit is 6.25 m: a block of the game is 12.5 m, about 3 floors.

const TK = realFrame(0.16, -6.4, -22);
// the streets: polylines in metres and half their width to the building line
const TK_ST = [
  { pts: [[-8, -12], [-140, -34], [-300, -110], [-620, -215]], half: 12 },                // Dōgenzaka, up the slope to the south-west
  { pts: [[-140, -24], [-300, 55], [-460, 115], [-620, 150]], half: 8 },                  // Bunkamura-dori, from the fork at the 109
  { pts: [[-22, 24], [-120, 105], [-250, 185], [-380, 262]], half: 5, walk: true },       // Center Gai
  { pts: [[0, 10], [-30, 120], [-110, 240], [-260, 430], [-330, 540]], half: 10 },        // Inokashira-dori
  { pts: [[-30, 118], [-5, 260], [15, 540]], half: 9 },                                    // Kōen-dori, up to Parco and Yoyogi
  { pts: [[232, 540], [215, 0], [205, -260], [225, -620]], half: 15 },                    // Meiji-dori
  { pts: [[-620, -245], [-200, -226], [120, -210], [400, -182], [720, -150]], half: 20 }, // Route 246, under the expressway
  { pts: [[215, -30], [420, 12], [720, 62]], half: 9 },                                    // Miyamasuzaka, up to Aoyama
  { pts: [[-60, -232], [-62, -420], [-40, -620]], half: 7 },                               // Sakuragaoka
  { pts: [[-120, 105], [-150, 300], [-165, 540]], half: 5 },                               // the lanes of Udagawachō
  { pts: [[-110, 240], [60, 330], [232, 360]], half: 6 },                                  // Jinnan
  { pts: [[230, -120], [720, -92]], half: 7 },
  { pts: [[-620, -390], [-62, -385]], half: 6 },
  { pts: [[-300, -110], [-330, -238]], half: 6 },
  { pts: [[-300, 55], [-330, 262]], half: 5 }, { pts: [[-460, 115], [-480, -150]], half: 5 }, { pts: [[-620, -40], [-300, -40]], half: 5 },
  { pts: [[-250, 185], [-240, 420], [-280, 540]], half: 5 }, { pts: [[-620, 330], [-150, 330]], half: 5 }, { pts: [[-380, 262], [-620, 260]], half: 5 },
  { pts: [[232, 200], [720, 230]], half: 6 }, { pts: [[420, 12], [440, 540]], half: 6 }, { pts: [[400, -182], [430, -620]], half: 6 },
  { pts: [[205, -400], [720, -380]], half: 6 }, { pts: [[-62, -500], [-620, -520]], half: 5 }, { pts: [[-200, -226], [-210, -620]], half: 5 },
  { pts: [[60, 330], [70, 540]], half: 5 }, { pts: [[-5, 260], [-150, 300]], half: 4 },
];
// the JR lines (Yamanote and Saikyō) on their embankment, north to south past the station; the Tōyoko line runs beneath
const TK_RAIL = { u0: 98, u1: 142 };
const TK_HACHIKO = [-12, 92, -112, -22];   // Hachikō Square, from the crossing to the station: u0, u1, v0, v1
const TK_SITES = {
  scramble: [38, 112, -196, -134], station: [92, 200, -132, -40], hikarie: [268, 332, -92, -28], stream: [150, 190, -320, -280],
  fukuras: [-175, -125, -205, -155], mark: [-260, -28, -112, -58], t109: [-205, -165, -38, 8], qfront: [-70, -22, 36, 70],
  magnet: [16, 60, 26, 64], seibuA: [-85, -45, 130, 175], seibuB: [-15, 30, 130, 175], parco: [-90, -30, 270, 330],
  cerulean: [-195, -145, -365, -325], sakura: [-5, 45, -450, -410], hachiko: TK_HACHIKO,
};
const TK_CONC = [[1.06, 1.04, 1.0], [0.9, 0.9, 0.88], [1.04, 0.98, 0.9], [0.8, 0.8, 0.82], [1.1, 1.08, 1.06], [0.96, 0.9, 0.84], [0.72, 0.74, 0.78], [1.02, 0.95, 0.98]];
const TK_GLASS = [[0.6, 0.7, 0.8], [0.45, 0.5, 0.56], [0.7, 0.84, 0.9], [0.36, 0.4, 0.46]];
const TK_SIGN = [[1.6, 0.3, 0.3], [1.5, 1.3, 0.25], [0.3, 0.8, 1.6], [0.4, 1.4, 0.5], [1.5, 0.45, 1.3], [1.6, 0.8, 0.2], [1.4, 1.4, 1.4]];

function tkReserved(u0, u1, v0, v1) {
  for (const k in TK_SITES) { const r = TK_SITES[k]; if (u1 > r[0] && u0 < r[1] && v1 > r[2] && v0 < r[3]) return true; }
  if (u1 > TK_RAIL.u0 - 4 && u0 < TK_RAIL.u1 + 4) return true;   // the railway
  if (Math.hypot((u0 + u1) / 2, (v0 + v1) / 2) < 40) return true;   // the crossing
  return false;
}
function tk246(u) { const P = TK_ST[6].pts; for (let i = 1; i < P.length; i++) if (u <= P[i][0]) return P[i - 1][1] + (P[i][1] - P[i - 1][1]) * (u - P[i - 1][0]) / (P[i][0] - P[i - 1][0]); return P[P.length - 1][1]; }

// ---- the landmarks --------------------------------------------------------------------------------------------------------
function tkItems() {
  const F = TK, out = [];
  const add = it => { if (it) out.push(it); };
  const box = (ix, iz, x0, x1, z0, z1) => ix >= x0 && ix <= x1 && iz >= z0 && iz <= z1;
  // Shibuya Scramble Square (2019), 229.7 m, over the station: the podium of the station's own floors, the tower with its
  // fins, and the open roof of Shibuya Sky
  add(lotItem(F, 'TK_SCRAMBLE', 38, 112, -196, -134, 18, { mat: 3, name: 'el Shibuya Scramble Square', mon: true, front: { ax: 'z', s: -1 },
    shape: (ix, iy, iz) => iy < 4 ? 3 : iy < 16 ? (box(ix, iz, 0, 4, 0, 3) ? 3 : 0) : (box(ix, iz, 1, 4, 1, 3) ? 3 : 0), paintAll: [0.76, 0.86, 0.94] }));
  // the station: the Tōkyū and JR buildings between Hachikō Square and Meiji-dori, three floors over the street
  add(lotItem(F, 'TK_STATION', 92, 200, -132, -40, 3, { mat: 2, name: 'la estación de Shibuya', front: { ax: 'x', s: -1 },
    shape: (ix, iy, iz) => iy < 2 || ix >= 6 ? 2 : 0, paint: (ix, iy) => iy < 1 ? [0.92, 0.9, 0.86, 1] : [0.86, 0.88, 0.9, 1] }));
  // Shibuya Hikarie (2012), 182.5 m, across Meiji-dori: the shopping floors, and the office tower over them in layers
  add(lotItem(F, 'TK_HIKARIE', 268, 332, -92, -28, 15, { mat: 3, name: 'el Shibuya Hikarie', mon: true, front: { ax: 'x', s: -1 },
    shape: (ix, iy, iz) => iy < 6 ? 3 : (box(ix, iz, 1, 4, 0, 4) ? 3 : 0),
    paint: (ix, iy) => [0.66 + (iy % 3) * 0.08, 0.76 + (iy % 3) * 0.06, 0.84, 1] }));
  add(lotItem(F, 'TK_STREAM', 150, 190, -320, -280, 14, { mat: 3, name: 'el Shibuya Stream', paintAll: [0.86, 0.92, 0.96], front: { ax: 'x', s: 1 } }));
  add(lotItem(F, 'TK_FUKURAS', -175, -125, -205, -155, 8, { mat: 3, name: 'el Shibuya Fukuras', paintAll: [0.7, 0.78, 0.82], front: { ax: 'x', s: 1 } }));
  // Shibuya Mark City: the long building up Dōgenzaka, with the Keiō Inokashira line's station in it and a hotel tower at each end
  add(lotItem(F, 'TK_MARK', -260, -28, -112, -58, 8, { mat: 2, name: 'el Shibuya Mark City', front: { ax: 'z', s: -1 },
    shape: (ix, iy) => iy < 2 ? 2 : (ix >= 4 && ix <= 7) || (ix >= 12 && ix <= 14 && iy < 6) ? 2 : 0, paint: () => [0.9, 0.86, 0.8, 1] }));
  // the 109 at the fork of Dōgenzaka and Bunkamura-dori, its silver cylinder with the name facing the crossing
  add(lotItem(F, 'TK_109', -205, -165, -38, 8, 4, { mat: 2, name: 'el 109', mon: true, front: { ax: 'x', s: 1 },
    shape: (ix, iy, iz) => iy < 3 ? 2 : (ix === 2 && iz >= 1 && iz <= 2 ? 2 : 0), paint: () => [1.14, 1.14, 1.16, 1] }));
  // round the crossing: QFRONT with its giant screen, MAGNET, the two Seibu stores, Parco up Kōen-dori
  add(lotItem(F, 'TK_QFRONT', -70, -22, 36, 70, 3, { mat: 3, name: 'el QFRONT', paintAll: [0.4, 0.46, 0.52], front: { ax: 'x', s: 1 } }));
  add(lotItem(F, 'TK_MAGNET', 16, 60, 26, 64, 3, { mat: 2, name: 'el MAGNET', paint: () => [0.92, 0.92, 0.94, 1], front: { ax: 'z', s: 1 } }));
  add(lotItem(F, 'TK_SEIBUA', -85, -45, 130, 175, 3, { mat: 2, name: 'el Seibu', paint: () => [1.06, 1.02, 0.94, 1], front: { ax: 'x', s: 1 } }));
  add(lotItem(F, 'TK_SEIBUB', -15, 30, 130, 175, 3, { mat: 2, name: 'el Seibu', paint: () => [1.06, 1.02, 0.94, 1], front: { ax: 'x', s: -1 } }));
  add(lotItem(F, 'TK_PARCO', -90, -30, 270, 330, 7, { mat: 3, name: 'el Parco', paintAll: [0.62, 0.68, 0.74], front: { ax: 'x', s: 1 } }));
  // south of Route 246: the Cerulean Tower on Sakuragaoka and Shibuya Sakura Stage
  add(lotItem(F, 'TK_CERULEAN', -195, -145, -365, -325, 15, { mat: 3, name: 'la Cerulean Tower', mon: true, paintAll: [0.7, 0.82, 0.92], front: { ax: 'z', s: -1 },
    shape: (ix, iy, iz) => iy < 12 || box(ix, iz, 1, 2, 0, 2) ? 3 : 0 }));
  add(lotItem(F, 'TK_SAKURA', -5, 45, -450, -410, 14, { mat: 3, name: 'el Sakura Stage', paintAll: [0.82, 0.88, 0.92], front: { ax: 'z', s: 1 } }));
  // the Metropolitan Expressway (Route 3) on its columns over Route 246: each span falls when its columns go
  for (let u = -560; u < 660; u += 40) {
    const v = tk246(u + 20);
    if (u + 40 > TK_RAIL.u0 - 6 && u < TK_RAIL.u1 + 6) continue;   // the railway passes under it here: no columns
    add(lotItem(F, 'TK_SHUTO' + u, u, u + 40, v - 12, v + 12, 2, { mat: 2, name: 'la autopista Shuto', front: { ax: 'z', s: -1 },
      shape: (ix, iy) => iy === 1 ? 2 : ix === 1 ? 2 : 0, paint: () => [0.78, 0.78, 0.76, 1] }));
  }
  // the ordinary buildings of the neighbourhoods
  let k = 0;
  fillLots(F, add, () => 'TKL' + (k++), { u0: -620, u1: 720, v0: -620, v1: 560, streets: TK_ST, reserved: tkReserved, maxA: 4, maxB: 3,
    zone: (u, v, h, a, b) => {
      const ds = Math.hypot(u - 70, v + 80), near = ds < 260 ? 1 - ds / 260 : 0;
      let floors = 1 + Math.floor(h * 2.4 + near * 3.5 * h * h);
      if (h > 0.96 && a * b >= 6) floors += 4;   // now and then an office tower
      const glass = floors >= 4 && h > 0.6;
      const c = glass ? TK_GLASS[Math.floor(h * 31) % TK_GLASS.length] : TK_CONC[Math.floor(h * 37) % TK_CONC.length];
      return { floors, mat: glass ? 3 : 2, col: c, plain: !glass, sign: floors >= 2 && mh(Math.round(u), Math.round(v)) < 0.4 };
    } });
  return out;
}

// ---- the ground: the streets, the crossing, Hachikō Square, the railway ------------------------------------------------------
function tkPaint(g) {
  const F = TK, P = mapPen(F, g);
  const ASPH = '#45464f', PAVE = '#bdb8ae', LINE = '#e8e6dc';
  g.fillStyle = '#9c978e'; g.fillRect(-200, -202, 400, 280);
  for (const s of TK_ST) { P.line(s.pts, s.half * 2, PAVE); if (!s.walk) P.line(s.pts, Math.max(4, s.half * 2 - 7), ASPH); else P.line(s.pts, s.half * 2 - 2, '#c9b9a0'); }
  for (const s of TK_ST) if (s.half >= 9) P.line(s.pts, 0.35, LINE, [3, 5]);
  // the railway: the embankment, the ballast and four tracks
  P.rect(TK_RAIL.u0, TK_RAIL.u1, -640, 560, '#7d776d');
  for (const d of [6, 15, 29, 38]) { P.line([[TK_RAIL.u0 + d, -640], [TK_RAIL.u0 + d, 560]], 0.4, '#3a3a40'); P.line([[TK_RAIL.u0 + d + 1.1, -640], [TK_RAIL.u0 + d + 1.1, 560]], 0.4, '#3a3a40'); }
  // Hachikō Square and the paving round the station
  P.rect(TK_HACHIKO[0], TK_HACHIKO[1], TK_HACHIKO[2], TK_HACHIKO[3], '#cfc6b4');
  P.rect(12, 30, -80, -60, '#6b9a52');
  // the scramble: the open crossing, its four sides and the two diagonals across it
  P.circle(0, 0, 40, ASPH);
  for (const a of [0, 1.57, 3.14, 4.71]) P.zebra(Math.cos(a) * 26, Math.sin(a) * 26, 30, 5, Math.abs(Math.sin(a)) > 0.5);
  g.save(); g.translate(F.x(0), F.z(0));
  for (const ang of [0.785, -0.785]) { g.save(); g.rotate(ang); g.fillStyle = '#d8d8dc'; for (let k = -30; k < 30; k += 1.6) g.fillRect(k * F.S, -2.5 * F.S, 0.8 * F.S, 5 * F.S); g.restore(); }
  g.restore();
}

// ---- the life of the street: Hachikō, the trees, the taxis, the trains of the Yamanote line -----------------------------------------
function tkStreet(H) {
  const F = TK, { r, free, tree, car, addItem, part, trafficLight } = H;
  const at = (u, v) => [F.x(u), F.z(v)];
  const BRONZE = [0.42, 0.36, 0.28], STONE = [0.8, 0.78, 0.74];
  // Hachikō, the faithful dog, on his pedestal in the square, and the Moyai head from Niijima at the south exit
  let p = at(22, -58);
  addItem('mon', p[0], p[1], Math.PI / 2, 0.9, [part(false, 0, 0, 0, 1.2, 1.1, 1.6, STONE), part(false, 0, 1.1, 0, 0.5, 0.6, 1.1, BRONZE), part(false, 0, 1.6, 0.5, 0.4, 0.5, 0.4, BRONZE),
    part(false, 0, 1.15, -0.55, 0.15, 0.4, 0.15, BRONZE), part(false, 0.15, 2.05, 0.5, 0.1, 0.2, 0.1, BRONZE), part(false, -0.15, 2.05, 0.5, 0.1, 0.2, 0.1, BRONZE)], { name: 'a Hachikō', len: 2, pts: 1500 });
  p = at(20, -128);
  addItem('mon', p[0], p[1], 0, 0.8, [part(false, 0, 0, 0, 1.0, 0.4, 1.0, [0.6, 0.58, 0.55]), part(false, 0, 0.4, 0, 0.8, 1.6, 0.7, [0.62, 0.6, 0.56]), part(false, 0, 1.4, 0.36, 0.5, 0.2, 0.1, [0.4, 0.38, 0.36])], { name: 'la Moyai', len: 2, pts: 500 });
  // the trees of Hachikō Square and along Meiji-dori and Route 246
  for (let k = 0; k < 10; k++) { const q = at(20 + r() * 60, -40 - r() * 60); if (free(q[0], q[1], 1.1)) tree(q[0], q[1], false); }
  for (const s of [TK_ST[5], TK_ST[6]]) {
    const P = s.pts;
    for (let i = 1; i < P.length; i++) {
      const a = P[i - 1], b = P[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nu = -(b[1] - a[1]) / L, nv = (b[0] - a[0]) / L;
      for (let t = 0; t < L; t += 16) for (const sd of [1, -1]) {
        const q = at(a[0] + (b[0] - a[0]) * t / L + nu * sd * (s.half - 2), a[1] + (b[1] - a[1]) * t / L + nv * sd * (s.half - 2));
        if (r() < 0.55 && free(q[0], q[1], 1.1)) tree(q[0], q[1], false);
      }
    }
  }
  // traffic lights at the crossing's corners
  for (const a of [0.6, 2.2, 3.8, 5.4]) { const q = at(Math.cos(a) * 40, Math.sin(a) * 40); if (free(q[0], q[1], 0.6)) trafficLight(q[0], q[1], a, r()); }
  // parked and moving cars: dark blue taxis, white cars, the buses of Tōkyū
  for (const s of TK_ST) {
    if (s.walk) continue;
    const P = s.pts;
    for (let i = 1; i < P.length; i++) {
      const a = P[i - 1], b = P[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nu = -(b[1] - a[1]) / L, nv = (b[0] - a[0]) / L, yaw = Math.atan2(b[0] - a[0], -(b[1] - a[1]) || 1e-6);
      for (let t = 6; t < L; t += 14) {
        if (r() > 0.22) continue;
        const sd = r() < 0.5 ? 1 : -1, off = Math.max(1.6, s.half - 6), q = at(a[0] + (b[0] - a[0]) * t / L + nu * sd * off, a[1] + (b[1] - a[1]) * t / L + nv * sd * off);
        if (Math.hypot(q[0] - F.x(0), q[1] - F.z(0)) < 8) continue;
        if (free(q[0], q[1], 1.2)) car(q[0], q[1], yaw, r);
      }
    }
  }
  // the traffic on Meiji-dori, north and south
  for (let k = 0; k < 8; k++) {
    const dir = k % 2 ? 1 : -1, v = -560 + r() * 1080, u = 215 + dir * 4, q = at(u, v);
    if (!free(q[0], q[1], 1.6)) continue;
    const it = car(q[0], q[1], dir > 0 ? Math.PI : 0, r);
    if (it) { it.move = { alongX: false, dir: -dir, lane: q[0] + dir * 1.1, sp: 6 + r() * 4, honk: 0 }; ST.movers.push(it); }
  }
  // the Yamanote line: light green and silver trains on the outer and inner tracks
  for (const [d, dir] of [[15.5, 1], [29.5, -1]]) {
    const q = at(TK_RAIL.u0 + d, dir > 0 ? 300 : -300), G = [0.4, 0.85, 0.35], S = [1.15, 1.16, 1.2];
    const parts = [];
    for (let c = 0; c < 4; c++) { const z = (c - 1.5) * 7; parts.push(part(false, 0, 0.3, z, 2.2, 2.4, 6.8, S), part(false, 0, 1.0, z, 2.24, 0.35, 6.8, G), part(false, 0, 1.6, z, 2.24, 0.6, 6.2, [0.25, 0.3, 0.38])); }
    const it = addItem('car', q[0], q[1], 0, 3, parts, { tint: S });
    if (it) { it.move = { alongX: false, dir: -dir, lane: q[0] + dir * 1.1, sp: 9, honk: 0 }; ST.movers.push(it); }
  }
}
// the lamps along the big streets
function tkLamps() {
  const F = TK, out = [];
  for (const s of TK_ST) {
    if (s.half < 8) continue;
    const P = s.pts;
    for (let i = 1; i < P.length; i++) {
      const a = P[i - 1], b = P[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nu = -(b[1] - a[1]) / L, nv = (b[0] - a[0]) / L;
      for (let t = 10; t < L; t += 34) for (const sd of [1, -1]) out.push([F.x(a[0] + (b[0] - a[0]) * t / L + nu * sd * (s.half - 1.2)), F.z(a[1] + (b[1] - a[1]) * t / L + nv * sd * (s.half - 1.2))]);
    }
  }
  return out.filter(p => p[0] > -99 && p[0] < 99 && p[1] > -99 && p[1] < 66);
}

// ---- dressing the buildings: the signs of Shibuya --------------------------------------------------------------------------
function tkDeco(b, d) {
  const A = ARCH[b.key], top = iy => floorBlocks(b, iy);
  if (b.key === 'TK_SCRAMBLE') {   // the fins up the tower and Shibuya Sky on the roof: its glass rail and the helipad ring
    for (let iy = 4; iy < 16; iy += 1) for (const bl of floorBlocks(b, iy)) if (bl.iz === 0) pp('box', [bl], bl.x, iy * BS, bl.z - 1.05, 0.12, 2, 0.12, [0.95, 0.96, 0.98]);
    pp('box', top(17), b.cx, d.top, b.cz, (b.nx - 1) * BS, 0.6, (b.nz - 1) * BS, [0.8, 0.95, 1.05]);
    pp('box', top(17), b.cx, d.top + 0.6, b.cz, 3, 0.1, 3, [1.4, 1.4, 1.4]);
    return true;
  }
  if (b.key === 'TK_STATION') {   // the arched roof of the Ginza line's platform, over Meiji-dori
    pp('roof', top(2), d.x0 + b.nx * BS - 3, d.top, b.cz, 6, 1.8, b.nz * BS, [0.85, 0.86, 0.9]);
    return true;
  }
  if (b.key === 'TK_109') {   // the silver cylinder and the name at its top
    pp('tank', top(3), b.cx + 1, d.top - 2, b.cz, 4.2, 4, 4.2, [1.2, 1.2, 1.24]);
    pp('box', top(3), b.cx + 3.2, d.top - 1, b.cz, 0.1, 1.2, 3, [0.15, 0.15, 0.2]);
    return true;
  }
  if (b.key === 'TK_QFRONT' || b.key === 'TK_MAGNET') {   // the giant screens over the crossing
    const f = ARCH[b.key].front, x = f.ax === 'x' ? b.cx + f.s * (b.nx + 0.06) : b.cx, z = f.ax === 'z' ? b.cz + f.s * (b.nz + 0.06) : b.cz;
    pp('box', top(2), x, 2.6, z, f.ax === 'x' ? 0.1 : b.nx * BS - 1, 3, f.ax === 'z' ? 0.1 : b.nz * BS - 1, [0.9, 1.5, 1.6]);
    return true;
  }
  if (b.key.startsWith('TK_SHUTO')) {   // the soundproof walls along the deck
    for (const s of [-1, 1]) pp('box', top(1), b.cx, d.top, b.cz + s * (b.nz - 0.1), b.nx * BS, 0.8, 0.12, [0.85, 0.86, 0.84]);
    return true;
  }
  if (b.key.startsWith('TK_') && !(A && A.lot)) { pp('box', top(b.ny - 1), b.cx, d.top, b.cz, b.nx * BS - 0.6, 0.5, b.nz * BS - 0.6, [0.6, 0.62, 0.66]); return true; }
  if (A && A.lot) {
    // the roof: a parapet, the air conditioners and now and then a billboard on a frame
    if (b.nx * b.nz >= 4) pp('box', d.all, b.cx, d.top, b.cz, b.nx * BS - 0.2, 0.35, b.nz * BS - 0.2, [b.tint[0] * 0.8, b.tint[1] * 0.8, b.tint[2] * 0.8]);
    else if (d.h1 < 0.3) pp('box', [d.corner(0, 0)], d.bx(0), d.top, d.bz(0), 0.9, 0.6, 0.9, [0.85, 0.86, 0.88]);   // an air conditioner
    if (d.h2 < 0.22 && b.ny >= 2) pp('box', d.all, b.cx, d.top + 0.4, b.cz, b.nx * BS - 0.8, 1.6, 0.15, TK_SIGN[Math.floor(d.h3 * TK_SIGN.length)]);
    // the vertical signs down the corner of the front, one for each floor's shop
    if (A.sign) {
      const f = A.front, n = Math.min(b.ny * 2, 8), col = TK_SIGN[Math.floor(d.h1 * TK_SIGN.length)];
      const x = f.ax === 'x' ? b.cx + f.s * (b.nx + 0.25) : b.cx - b.nx + 0.5, z = f.ax === 'z' ? b.cz + f.s * (b.nz + 0.25) : b.cz - b.nz + 0.5;
      pp('box', [blockAt(b, f.ax === 'x' ? (f.s > 0 ? b.nx - 1 : 0) : 0, 0, f.ax === 'z' ? (f.s > 0 ? b.nz - 1 : 0) : 0)], x, 1.2, z, 0.35, n * 0.9, 0.35, col);
    }
    return true;
  }
  return false;
}

cityWords('Tokio', 'Tokyo'); cityWords('el Shibuya Scramble Square', 'Shibuya Scramble Square'); cityWords('el Shibuya Hikarie', 'Shibuya Hikarie');
cityWords('el 109', 'the 109'); cityWords('la Cerulean Tower', 'the Cerulean Tower'); cityWords('a Hachikō', 'Hachikō'); cityWords('la Moyai', 'the Moyai statue');
THEMES.tokyo = {
  key: 'tokyo', name: 'TOKIO', short: 'TOKIO', label: ['Tokio', 'Tokyo'], line: ['Shibuya, el cruce y la estación', 'Shibuya, the crossing and the station'],
  goalBlocks: 4300,   // the blocks that count as 100%: set so every city takes about the same time (city.js goalTotal)
  items: tkItems, paint: tkPaint, street: tkStreet, lamps: tkLamps, deco: tkDeco,
  itemK: { car: 0.45, tree: 0.75, bench: 0.55, light: 0.55, hydrant: 0.55, stop: 0.6, stat: 0.9, lamp: 0.5 },
  fuel: [[-430, -300], [-430, -320], [-410, -300], [-410, -320]].map(p => [TK.x(p[0]), TK.z(p[1])]),
  spawns: [[-96, TK.z(-245)], [96, TK.z(-160)], [TK.x(215), -94], [TK.x(220), 60], [-96, TK.z(-200)], [TK.x(-200), -94]],
  cars: [[0.2, 0.22, 0.38], [0.2, 0.22, 0.38], [1.25, 1.25, 1.28], [1.25, 1.25, 1.28], [0.14, 0.14, 0.16], [0.6, 0.62, 0.66], [1.4, 1.1, 0.25], [0.3, 0.6, 0.4]],
  skyHide: () => true,
  bounds: [-96, 96, -94, 62],
  tint(b) {
    const A = ARCH[b.key];
    if (A && A.paintAll) return { c: A.paintAll };
    if (A && A.col) return { c: A.plain ? [A.col[0], A.col[1], A.col[2], 1] : A.col, plain: !!A.plain };
    return null;
  },
  backdrop(g) { tkFarCity(g); },
};
REAL_CITIES.push({ key: 'tokyo', num: 1964 });   // the year of the Tokyo Olympics
SECRET_CITIES[1964] = 'tokyo';

// the rest of Tokyo: a wide low city on every side, Shinjuku's towers to the north, Roppongi, Tokyo Tower and the Skytree
// to the east, and Mount Fuji far to the west-south-west, each in its true direction from the crossing
function tkFarCity(g) {
  const F = TK, spots = [];
  for (let u = -1500; u < 1600; u += 42) for (let v = -1400; v < 1400; v += 42) {
    const x = F.x(u), z = F.z(v);
    if (x > -100 && x < 100 && z > -100 && z < 64) continue;
    const h = mh(Math.round(u), Math.round(v)); if (h < 0.15) continue;
    const bh = z > 60 && z < 160 ? 1.5 + h * 3 : (2 + h * 7 + (h > 0.9 ? 14 : 0)) * 1.3;
    spots.push({ x, z, w: (16 + h * 22) * F.S, d: (22 + mh(Math.round(v), Math.round(u)) * 16) * F.S, h: bh, t: h, glass: h > 0.85 });
  }
  const dir = (e, n, dist) => { const L = Math.hypot(e, n); return [F.x(0) + e / L * dist, F.z(0) - n / L * dist]; };
  const far = (e, n, w, hm, gl) => { const k = 520 / (Math.hypot(e, n) * F.S), p = dir(e, n, 520); spots.push({ x: p[0], z: p[1], w: w * F.S * k * 1.6, d: w * F.S * k * 1.6, h: hm * F.S * k * 1.6, t: 0.6, glass: gl }); };
  far(-800, 3340, 60, 243, false); far(-700, 3300, 50, 243, false);   // the Tokyo Metropolitan Government Building's twin towers
  far(-1100, 3450, 45, 235, true); far(-500, 3500, 45, 225, true); far(-950, 3200, 40, 210, true);   // Shinjuku's other towers
  far(2600, 80, 50, 238, true);   // Roppongi Hills Mori Tower
  far(3600, 140, 50, 325, true);  // Azabudai Hills Mori JP Tower
  for (const glass of [false, true]) {
    const list = spots.filter(p => p.glass === glass);
    const geo = makeBox(1, 1, 1, 2); geo.translate(0, 0.5, 0);
    const m = makeInstanced(geo, ps1Mat({ mat: glass ? 3 : 2, base: [1, 1, 1], texel: 8, tintAttr: true }), list.length, { tint: true });
    const t = m.geometry.attributes.aTint.array;
    list.forEach((p, i) => {
      _sm.compose(_sp.set(p.x, 0, p.z), _sq.identity(), _ss.set(p.w, p.h, p.d)); m.setMatrixAt(i, _sm);
      const c = glass ? TK_GLASS[Math.floor(p.t * TK_GLASS.length) % TK_GLASS.length] : TK_CONC[Math.floor(p.t * 97) % TK_CONC.length];
      t[i * 4] = c[0] * 0.9; t[i * 4 + 1] = c[1] * 0.9; t[i * 4 + 2] = c[2] * 0.9; t[i * 4 + 3] = glass ? p.t : -(0.05 + 0.4 * p.t);
    });
    m.count = list.length; m.instanceMatrix.needsUpdate = true; m.geometry.attributes.aTint.needsUpdate = true;
    g.add(m);
  }
  // Tokyo Tower, 333 m, 4.1 km to the east: its four legs, the two decks and the antenna, in white and international orange
  const tw = dir(4100, -100, 520), k = 520 / (4100 * F.S) * 1.6, s = F.S * k;
  const OR = ps1Mat({ mat: 0, base: [1.5, 0.45, 0.15], texel: 8, fogMax: 0.55 }), WH = ps1Mat({ mat: 0, base: [1.4, 1.4, 1.38], texel: 8, fogMax: 0.55 });
  const bands = [[0, 30, 80, OR], [30, 55, 58, WH], [55, 90, 44, OR], [90, 120, 32, WH], [120, 145, 24, OR], [145, 160, 30, WH], [160, 200, 14, OR], [200, 225, 9, WH], [225, 250, 7, OR], [250, 256, 12, WH], [256, 290, 3, OR], [290, 333, 1.5, WH]];
  for (const [y0, y1, w, mat] of bands) g.add(meshAt(makeBox(w * s, (y1 - y0) * s, w * s, 2), mat, tw[0], (y0 + y1) / 2 * s, tw[1]));
  // the Skytree, 634 m, 11.5 km to the north-east
  const sk = dir(10000, 5670, 560), k2 = 560 / (11500 * F.S) * 1.6, s2 = F.S * k2;
  g.add(meshAt(makeBox(60 * s2, 350 * s2, 60 * s2, 2), WH, sk[0], 175 * s2, sk[1]));
  g.add(meshAt(makeBox(40 * s2, 100 * s2, 40 * s2, 2), WH, sk[0], 400 * s2, sk[1]));
  g.add(meshAt(makeBox(12 * s2, 184 * s2, 12 * s2, 2), WH, sk[0], 542 * s2, sk[1]));
  // Mount Fuji, 3,776 m, 95 km away to the west-south-west, snow on its top
  const fu = dir(-87000, -38000, 470);
  farCone(g, fu[0], fu[1], 150, 95, [0.42, 0.46, 0.62], 0.3, 14);
}
