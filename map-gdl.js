'use strict';
// Guadalajara: the cross of squares round the Cathedral and the long Plaza Tapatía that runs east from it to the
// Hospicio Cabañas, in metres from the middle of the Cathedral (20.6767, -103.3475), u east and v north. Drawn by hand
// from published coordinates and sizes (Wikipedia, the INAH, the Gobierno de Jalisco):
//   the Cathedral, its twin spires 65 m (rebuilt in 1854) · the Hospicio Cabañas 20.6769, -103.3376, about 165 by 150 m,
//   its chapel's dome 32 m · the Teatro Degollado at the east end of the Plaza de la Liberación · the Palacio de Gobierno
//   on the east side of the Plaza de Armas · the Rotonda de los Jaliscienses Ilustres north of the Cathedral
// The four squares round the Cathedral, the Plaza Tapatía over the calzada Independencia, the Mercado San Juan de Dios
// by the calzada and avenida Javier Mina are where those points put them, to within some tens of metres; the streets of
// the Centro Histórico, with their houses of one and two floors in cantera and painted walls, follow the pattern of the
// quarter, not surveyed house by house. One unit is 7.7 m (1/0.13): a block of the game is 15.4 m, two colonial floors.

const GD = realFrame(0.13, -48, -16);
const GD_CALZ = 677;   // the calzada Independencia, under the Plaza Tapatía
// The great avenues (Alcalde, Juárez, the calzada, Hidalgo, Reforma) are drawn a little wider than they are, so a monster
// and the surprises have room to come down them (sorpresas.js sorPath needs three blocks of open street)
// the squares and the places that hold no ordinary building: u0, u1, v0, v1
const GD_SITES = {
  cat: [-50, 50, -40, 40], guad: [-175, -50, -50, 50], armas: [-55, 50, -168, -70], palacio: [50, 158, -172, -68],
  rot: [-55, 50, 68, 160], lib: [50, 272, -50, 50], degollado: [272, 356, -52, 52], tapatia: [356, 945, -48, 48],
  hospicio: [945, 1115, -80, 80], mercado: [700, 875, -322, -155], municipal: [-160, -66, 78, 154],
};
const GD_ST = [
  { pts: [[-400, 60], [1130, 60]], half: 18 },                // avenida Hidalgo, north of the Cathedral
  { pts: [[-400, -60], [1130, -60]], half: 14 },              // avenida Morelos, south of it
  { pts: [[-400, -180], [690, -180]], half: 7 },              // Pedro Moreno
  { pts: [[-400, -335], [1130, -335]], half: 25 },            // avenida Juárez, Javier Mina east of the calzada
  { pts: [[-400, -450], [1130, -450]], half: 7 }, { pts: [[-400, -560], [1130, -560]], half: 7 },
  { pts: [[-400, 170], [1130, 170]], half: 7 },               // Independencia
  { pts: [[-400, 280], [1130, 280]], half: 20 },              // avenida Reforma
  { pts: [[-400, 390], [1130, 390]], half: 7 }, { pts: [[-400, 500], [1130, 500]], half: 8 },
  { pts: [[-185, -620], [-185, 620]], half: 25 },             // avenida Alcalde and 16 de Septiembre
  { pts: [[-290, -620], [-290, 620]], half: 7 }, { pts: [[-385, -620], [-385, 620]], half: 7 },
  { pts: [[GD_CALZ, -620], [GD_CALZ, -52]], half: 27 }, { pts: [[GD_CALZ, 52], [GD_CALZ, 620]], half: 27 },   // the calzada Independencia, the Macrobús in the middle
  ...[55, 195, 365, 480, 585, 800, 915, 1125].flatMap(u => [{ pts: [[u, 64], [u, 620]], half: 6 }, { pts: [[u, -64], [u, -620]], half: 6 }]),
];
const GD_COL = [[1.1, 0.94, 0.82], [1.06, 0.84, 0.52], [0.92, 0.54, 0.4], [1.16, 1.12, 1.04], [1.12, 0.98, 0.62], [0.6, 0.7, 0.9], [0.72, 0.86, 0.66], [0.98, 0.7, 0.62]];
const GD_CANTERA = [1.1, 0.98, 0.84], GD_TILE = [1.36, 1.1, 0.34], GD_JAC = [0.6, 0.44, 0.86];
function gdReserved(u0, u1, v0, v1) {
  for (const k in GD_SITES) { const r = GD_SITES[k]; if (u1 > r[0] - 4 && u0 < r[1] + 4 && v1 > r[2] - 4 && v0 < r[3] + 4) return true; }
  return false;
}

// ---- the monuments ---------------------------------------------------------------------------------------------------------
function gdItems() {
  const F = GD, out = [];
  const add = it => { if (it) out.push(it); };
  // the Cathedral (1561-1618): the nave and its chapels, the dome over the crossing, the two towers on the west front, their
  // spires of yellow tiles. It faces the Plaza Guadalajara and the avenida Alcalde
  add(siteItem(F, 'GD_CATEDRAL', 0, 0, 6, 4, 3, { mat: 2, name: 'la Catedral de Guadalajara', mon: true, front: { ax: 'x', s: -1 },
    shape: (ix, iy, iz) => iy === 0 ? 2 : ix === 0 && (iz === 0 || iz === 3) ? 2 : iy === 1 && iz >= 1 && iz <= 2 ? 2 : 0,
    paint: (ix, iy) => iy === 0 ? [GD_CANTERA[0], GD_CANTERA[1], GD_CANTERA[2]] : [1.14, 1.04, 0.9] }));
  // the Palacio de Gobierno (1790): two floors of baroque cantera round its patio, on the east side of the Plaza de Armas
  add(lotItem(F, 'GD_PALACIO', 58, 150, -165, -74, 1, { mat: 2, name: 'el Palacio de Gobierno', mon: true, front: { ax: 'x', s: -1 },
    shape: (ix, iy, iz, A) => ix > 0 && iz > 0 && ix < 5 && iz < 5 && (ix + iz) % 2 === 0 ? 0 : 2, paint: () => [1.08, 0.9, 0.74, 1] }));
  // the Teatro Degollado (1866): its portico of sixteen columns facing the Plaza de la Liberación, the stage house behind
  add(lotItem(F, 'GD_DEGOLLADO', 278, 352, -44, 44, 2, { mat: 2, name: 'el Teatro Degollado', mon: true, front: { ax: 'x', s: -1 },
    shape: (ix, iy) => iy === 0 || ix >= 2 ? 2 : 0, paint: () => [1.12, 1.04, 0.88] }));
  // the Hospicio Cabañas (1810): one great building of a single floor and two, round twenty-three patios, the chapel in
  // the middle with its dome
  add(lotItem(F, 'GD_HOSPICIO', 950, 1110, -74, 74, 2, { mat: 2, name: 'el Hospicio Cabañas', mon: true, front: { ax: 'x', s: -1 },
    shape: (ix, iy, iz) => {
      const midz = iz === 4;
      if (iy === 1) return midz && ix >= 2 && ix <= 7 ? 2 : 0;   // the chapel's nave, higher than the rest
      if (!midz && ix % 3 === 1 && iz % 3 === 1) return 0;     // the patios
      return 2;
    },
    paint: (ix, iy) => iy ? [1.12, 1.02, 0.88] : [1.06, 0.94, 0.78, 1] }));
  // the Mercado San Juan de Dios (1958): three floors of stalls under its concrete roofs, by the calzada
  add(lotItem(F, 'GD_MERCADO', 705, 870, -318, -160, 2, { mat: 2, name: 'el Mercado San Juan de Dios', mon: true, front: { ax: 'x', s: -1 },
    shape: (ix, iy, iz) => iy === 0 || (ix + iz) % 3 !== 0 ? 2 : 0, paint: (ix, iy) => iy ? [0.96, 0.94, 0.9] : [0.88, 0.78, 0.66, 1] }));
  // the Palacio Municipal across avenida Hidalgo, and the old houses of the Centro, their walls of cantera or painted
  add(lotItem(F, 'GD_MUNICIPAL', -158, -70, 82, 150, 1, { mat: 2, name: 'el Palacio Municipal', front: { ax: 'z', s: -1 }, paint: () => [1.08, 0.92, 0.76, 1] }));
  let k = 0;
  fillLots(F, add, () => 'GDL' + (k++), { u0: -400, u1: 1130, v0: -620, v1: 620, streets: GD_ST, reserved: gdReserved, maxA: 3, maxB: 3, gap: 4,
    zone: (u, v, h) => {
      const near = Math.hypot(u / 1.6, v) < 420;   // the Centro keeps its low houses; around it, a few floors more
      const floors = near ? (h < 0.72 ? 1 : 2) : (h < 0.4 ? 1 : h < 0.85 ? 2 : 3);
      const c = GD_COL[Math.floor(h * 53) % GD_COL.length];
      return { floors, mat: 2, col: c, plain: h > 0.18, house: floors === 1 };
    } });
  return out;
}

// ---- the ground: the squares, the Plaza Tapatía, the calzada ---------------------------------------------------------------
function gdPaint(g) {
  const F = GD, P = mapPen(F, g);
  const ASPH = '#4d4c52', PAVE = '#c9b9a2', CANT = '#d8c2a4', GRASS = '#6b9850', WATER = '#5f8fb0';
  g.fillStyle = '#a99a88'; g.fillRect(-200, -202, 400, 280);
  for (const s of GD_ST) { P.line(s.pts, s.half * 2, PAVE); P.line(s.pts, Math.max(4, s.half * 2 - 6), ASPH); }
  // the Macrobús lanes in the middle of the calzada
  P.line([[GD_CALZ, -620], [GD_CALZ, 620]], 7, '#8a3a32');
  // the cross of squares round the Cathedral, paved in cantera, their gardens and fountains
  for (const k of ['guad', 'armas', 'rot', 'lib']) { const r = GD_SITES[k]; P.rect(r[0], r[1], r[2], r[3], CANT); }
  P.rect(-40, 40, -40, 40, '#cdb79a');
  for (const [u, v] of [[-112, 0], [0, -118], [0, 112], [160, 0]]) P.circle(u, v, 9, WATER);
  for (const [u0, u1, v0, v1] of [[-48, -12, -160, -128], [12, 48, -160, -128], [-48, -12, -108, -78], [12, 48, -108, -78], [70, 120, -44, -20], [70, 120, 20, 44], [200, 260, -44, -20], [200, 260, 20, 44]]) P.rect(u0, u1, v0, v1, GRASS);
  P.ring(0, 112, 24, 3, '#e8d9c2');   // the Rotonda's circle
  // the Plaza Tapatía: its long paving, the fountains in a row down the middle, the planters
  P.rect(356, 945, -48, 48, '#d3c1a6');
  for (let u = 400; u < 930; u += 52) if (Math.abs(u - GD_CALZ) > 40) P.rect(u, u + 26, -6, 6, WATER);
  for (let u = 380; u < 930; u += 40) { P.rect(u, u + 14, -40, -30, GRASS); P.rect(u, u + 14, 30, 40, GRASS); }
  // the Hospicio's forecourt, and the patios inside it are drawn by its walls
  P.rect(915, 948, -80, 80, '#cdb89a');
  // the market's street of stalls
  P.rect(700, 880, -328, -322, '#b29c80');
}

// ---- the life of the streets: jacarandas, the horse carriages, the Macrobús, the kiosk and the Rotonda --------------------------
function gdStreet(H) {
  const F = GD, { r, free, car, bench, addItem, part, trafficLight } = H;
  const at = (u, v) => [F.x(u), F.z(v)];
  const BRONZE = [0.46, 0.36, 0.24], STONE = [1.12, 1.04, 0.9];
  // the kiosk of the Plaza de Armas (1910, cast in Paris): eight columns of iron under its round roof
  let p = at(0, -118);
  const kio = [part(false, 0, 0, 0, 3.2, 0.5, 3.2, STONE)];
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; kio.push(part(false, Math.cos(a) * 1.25, 0.5, Math.sin(a) * 1.25, 0.18, 2.0, 0.18, [0.24, 0.3, 0.26])); }
  kio.push(part(false, 0, 2.5, 0, 3.2, 0.3, 3.2, [0.24, 0.3, 0.26]), part(true, 0, 2.8, 0, 3.0, 1.0, 3.0, [0.28, 0.36, 0.3]), part(false, 0, 3.8, 0, 0.2, 0.6, 0.2, [1.3, 1.0, 0.4]));
  addItem('mon', p[0], p[1], 0, 1.7, kio, { name: 'el kiosco de la Plaza de Armas', len: 3, pts: 900 });
  // the Rotonda de los Jaliscienses Ilustres: seventeen fluted columns in a ring round the square north of the Cathedral
  p = at(0, 112);
  const rot = [];
  for (let i = 0; i < 17; i++) { const a = i / 17 * 6.283; rot.push(part(false, Math.cos(a) * 2.6, 0, Math.sin(a) * 2.6, 0.35, 3.0, 0.35, STONE)); }
  for (let i = 0; i < 17; i++) { const a = (i + 0.5) / 17 * 6.283; rot.push(part(false, Math.cos(a) * 2.6, 3.0, Math.sin(a) * 2.6, 1.0, 0.35, 0.5, STONE)); }
  addItem('mon', p[0], p[1], 0, 2.9, rot, { name: 'la Rotonda de los Jaliscienses Ilustres', len: 3, pts: 1100 });
  // the Inmolación de Quetzalcóatl (1982): the bronze spiral that rises over the Plaza Tapatía, and its four serpents
  p = at(820, 0);
  const qz = [part(false, 0, 0, 0, 2.4, 0.4, 2.4, [0.5, 0.48, 0.46])];
  for (let i = 0; i < 9; i++) { const a = i * 0.8; qz.push(part(false, Math.cos(a) * (0.9 - i * 0.06), 0.4 + i * 0.42, Math.sin(a) * (0.9 - i * 0.06), 0.5, 0.5, 0.5, BRONZE)); }
  for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.4; qz.push(part(false, Math.cos(a) * 1.4, 0.4, Math.sin(a) * 1.4, 0.3, 1.6, 0.3, BRONZE)); }
  qz.push(part(false, 0, 4.2, 0, 0.3, 0.9, 0.3, [0.9, 0.6, 0.3]));
  addItem('mon', p[0], p[1], 0, 1.4, qz, { name: 'la Inmolación de Quetzalcóatl', len: 5, pts: 1100 });
  // the jacarandas in flower: in rows along the squares and the Plaza Tapatía, along Alcalde and the calzada
  const jac = (u, v) => {
    const q = at(u, v); if (!free(q[0], q[1], 1.1)) return;
    const h = 2.2 + r() * 0.9, c = [GD_JAC[0] * (0.9 + r() * 0.2), GD_JAC[1], GD_JAC[2] * (0.92 + r() * 0.15)];
    addItem('tree', q[0], q[1], r() * 6.28, 1.2, [part(false, 0, 0, 0, 0.35, h, 0.35, [0.42, 0.32, 0.26]), part(false, 0, h - 0.3, 0, 2.6, 1.3, 2.4, c), part(false, 0.3, h + 0.7, -0.2, 1.8, 0.8, 1.7, c)]);
  };
  for (let u = 376; u < 930; u += 26) for (const v of [-35, 35]) if (Math.abs(u - GD_CALZ) > 30 && r() < 0.85) jac(u, v);
  for (let v = -600; v < 600; v += 24) for (const u of [-206, -164, GD_CALZ - 30, GD_CALZ + 30]) if (r() < 0.6) jac(u, v);
  for (const k of ['guad', 'armas', 'rot', 'lib']) { const s = GD_SITES[k]; for (let i = 0; i < 6; i++) jac(s[0] + 8 + r() * (s[1] - s[0] - 16), s[2] + 8 + r() * (s[3] - s[2] - 16)); }
  for (let u = 70; u < 260; u += 30) for (const v of [-30, 30]) { const q = at(u, v); if (free(q[0], q[1], 1)) bench(q[0], q[1], 0); }
  // the calandrias, the horse carriages that wait by the Cathedral and the Plaza Guadalajara
  const carriage = (u, v, yaw) => {
    const q = at(u, v); if (!free(q[0], q[1], 1.2)) return;
    const W = [1.2, 1.18, 1.12], B = [0.12, 0.12, 0.14];
    addItem('car', q[0], q[1], yaw, 1.4, [part(false, 0, 0.6, 1.4, 0.55, 0.7, 1.5, W), part(false, 0, 1.3, 2.0, 0.35, 0.5, 0.5, W), part(false, 0, 0, 1.4, 0.4, 0.6, 1.2, W),
      part(false, 0, 0.5, -0.7, 1.4, 0.9, 1.8, B), part(false, 0, 1.4, -1.0, 1.5, 0.12, 1.4, B), part(false, 0, 0.1, -0.7, 1.7, 0.6, 0.2, [0.7, 0.5, 0.2])], { tint: B });
  };
  for (let k = 0; k < 4; k++) carriage(-58 - k * 22, -48, Math.PI / 2);
  for (let k = 0; k < 3; k++) carriage(-170 + k * 26, 52, -Math.PI / 2);
  // the Macrobús on its lanes down the calzada, and the traffic of the avenues
  for (const [v, dir] of [[-500, 1], [300, -1], [-200, -1]]) {
    const q = at(GD_CALZ + dir * 3, v), C = [0.75, 0.22, 0.2];
    const it = addItem('car', q[0], q[1], dir > 0 ? Math.PI : 0, 2.4, [part(false, 0, 0.2, 0, 2.2, 0.4, 7.5, [0.12, 0.12, 0.14]), part(false, 0, 0.6, 0, 2.4, 1.8, 8, C), part(false, 0, 1.4, 0, 2.44, 0.6, 7.6, [0.3, 0.38, 0.46])], { tint: C, big: true });
    if (it) { it.move = { alongX: false, dir: -dir, lane: q[0], sp: 5 + r() * 2, honk: 0 }; ST.movers.push(it); }
  }
  for (const s of GD_ST) {
    const P = s.pts;
    for (let i = 1; i < P.length; i++) {
      const a = P[i - 1], b = P[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nu = -(b[1] - a[1]) / L, nv = (b[0] - a[0]) / L, yaw = Math.atan2(b[0] - a[0], -(b[1] - a[1]) || 1e-6);
      for (let t = 6; t < L; t += 14) {
        if (r() > 0.17) continue;
        const sd = r() < 0.5 ? 1 : -1, off = Math.max(1.5, s.half - 4), q = at(a[0] + (b[0] - a[0]) * t / L + nu * sd * off, a[1] + (b[1] - a[1]) * t / L + nv * sd * off);
        if (free(q[0], q[1], 1.2)) car(q[0], q[1], yaw, r);
      }
    }
  }
  for (let k = 0; k < 8; k++) {
    const L = [[60, 1], [60, -1], [-335, 1], [-335, -1]][k % 4], q = at(-380 + r() * 1480, L[0] + L[1] * 4);
    if (!free(q[0], q[1], 1.6)) continue;
    const it = car(q[0], q[1], L[1] > 0 ? Math.PI / 2 : -Math.PI / 2, r);
    if (it) { it.move = { alongX: true, dir: L[1], lane: q[1], sp: 5 + r() * 4, honk: 0 }; ST.movers.push(it); }
  }
  for (const [u, v] of [[-170, 70], [-170, -70], [60, -70], [GD_CALZ - 20, -320], [GD_CALZ + 20, 70]]) { const q = at(u, v); if (free(q[0], q[1], 0.6)) trafficLight(q[0], q[1], 0, r()); }
}
function gdLamps() {
  const F = GD, out = [];
  for (let v = -600; v < 600; v += 40) for (const u of [-206, -164]) out.push([F.x(u), F.z(v)]);
  for (let u = 60; u < 940; u += 44) for (const v of [-44, 44]) out.push([F.x(u), F.z(v)]);
  for (let u = -390; u < 1120; u += 46) out.push([F.x(u), F.z(-312)]);
  return out.filter(p => p[0] > -99 && p[0] < 99 && p[1] > -99 && p[1] < 66);
}

// ---- dressing: the spires and the dome of the Cathedral, the portico of the Degollado, the Hospicio's dome -------------------
function gdDeco(b, d) {
  const A = ARCH[b.key], top = iy => floorBlocks(b, iy);
  if (b.key === 'GD_CATEDRAL') {
    // the two spires of yellow and blue tiles, each on its tower, and the crosses on them
    for (const iz of [0, 3]) {
      const s = [blockAt(b, 0, 2, iz)], x = d.bx(0), z = d.bz(iz);
      pp('box', s, x, 3 * BS, z, 1.5, 0.5, 1.5, [1.14, 1.04, 0.9]);
      pp('spire', s, x, 3 * BS + 0.5, z, 1.4, 5.2, 1.4, GD_TILE);
      for (const dx of [-0.6, 0.6]) pp('spire', s, x + dx, 3 * BS + 0.5, z + (iz ? -0.6 : 0.6), 0.25, 1.4, 0.25, [0.4, 0.5, 0.9]);
      pp('box', s, x, 3 * BS + 5.7, z, 0.1, 0.8, 0.5, [1.3, 1.1, 0.5]);
    }
    // the dome over the crossing, tiled like the spires, with its lantern
    dome([blockAt(b, 4, 1, 1), blockAt(b, 4, 1, 2)], d.bx(4), 2 * BS, b.cz, 2.1, [1.25, 1.06, 0.42], [1.3, 1.1, 0.5]);
    // the west front between the towers: its door and the round window above
    pp('box', [blockAt(b, 0, 0, 1), blockAt(b, 0, 0, 2)], d.x0 - 0.05, 0, b.cz, 0.12, 1.6, 1.2, [0.3, 0.2, 0.14]);
    pp('box', [blockAt(b, 0, 0, 1), blockAt(b, 0, 0, 2)], d.x0 - 0.05, 2.4, b.cz, 0.12, 0.8, 0.8, [0.42, 0.5, 0.8]);
    return true;
  }
  if (b.key === 'GD_DEGOLLADO') {
    // the sixteen Corinthian columns of the portico, the pediment with its frieze of Apollo and the nine Muses
    for (let i = 0; i < 8; i++) { const z = d.z0 + 0.6 + i * (b.nz * BS - 1.2) / 7; pp('box', top(0), d.x0 + 0.5, 0, z, 0.36, BS - 0.3, 0.36, [1.18, 1.1, 0.96]); }
    pp('box', top(0), d.x0 + 1.0, BS - 0.3, b.cz, 2.0, 0.5, b.nz * BS, [1.16, 1.08, 0.94]);
    pp('box', top(0), d.x0 + 1.0, BS + 0.2, b.cz, 1.8, 1.0, b.nz * BS * 0.6, [1.12, 1.04, 0.9]);
    pp('box', top(1), d.bx(b.nx - 1), d.top, b.cz, 2.4, 0.8, b.nz * BS - 1, [0.6, 0.5, 0.42]);
    return true;
  }
  if (b.key === 'GD_HOSPICIO') {
    // the chapel's dome over the middle of the building, and the portico of its west front
    dome([blockAt(b, 5, 1, 4), blockAt(b, 6, 1, 4)], b.cx, 2 * BS, b.cz, 2.3, [1.12, 1.06, 0.94], [1.15, 1.08, 0.94], 3.2);
    for (let i = 0; i < 6; i++) pp('box', [blockAt(b, 0, 0, 3 + (i % 3))], d.x0 - 0.2, 0, b.cz - 2.5 + i, 0.3, BS - 0.2, 0.3, [1.16, 1.06, 0.92]);
    return true;
  }
  if (b.key === 'GD_PALACIO') {   // its clock over the door, in the middle of the west front
    const s = [blockAt(b, 0, 0, Math.floor(b.nz / 2))];
    pp('box', s, d.x0 - 0.1, BS - 0.1, b.cz, 0.3, 1.4, 1.6, [1.1, 0.92, 0.76]);
    pp('box', s, d.x0 - 0.28, BS + 0.4, b.cz, 0.05, 0.6, 0.6, [1.2, 1.18, 1.1]);
    return true;
  }
  if (b.key === 'GD_MERCADO') {   // its row of concrete roofs
    for (let ix = 0; ix < b.nx; ix += 2) pp('box', d.all, d.bx(ix) + 1, d.top, b.cz, 1.8, 0.35, b.nz * BS - 0.5, [0.9, 0.88, 0.84]);
    return true;
  }
  if (b.key.startsWith('GD_')) return false;
  // the flat roofs of the Centro: a parapet round each, and on a few of the taller ones a black water tank
  pp('box', d.all, b.cx, d.top, b.cz, b.nx * BS - 0.1, 0.35, b.nz * BS - 0.1, [b.tint[0] * 0.86, b.tint[1] * 0.86, b.tint[2] * 0.86]);
  if (!(A && A.house) && d.h2 < 0.2) pp('tank', [d.corner(0, 0)], d.bx(0), d.top + 0.35, d.bz(0), 0.8, 0.9, 0.8, C_TINACO);
  return true;
}

cityWords('Guadalajara', 'Guadalajara'); cityWords('la Catedral de Guadalajara', 'Guadalajara Cathedral'); cityWords('el Palacio de Gobierno', 'the Government Palace');
cityWords('el Teatro Degollado', 'the Degollado Theatre'); cityWords('el Hospicio Cabañas', 'the Hospicio Cabañas'); cityWords('el Mercado San Juan de Dios', 'the San Juan de Dios Market');
cityWords('el Palacio Municipal', 'the City Hall'); cityWords('el kiosco de la Plaza de Armas', 'the bandstand of the Plaza de Armas');
cityWords('la Rotonda de los Jaliscienses Ilustres', 'the Rotunda of Illustrious Jaliscans'); cityWords('la Inmolación de Quetzalcóatl', 'the Immolation of Quetzalcóatl');
THEMES.gdl = {
  key: 'gdl', name: 'GUADALAJARA', short: 'GDL', label: ['Guadalajara', 'Guadalajara'], line: ['La Catedral y la Plaza Tapatía hasta el Hospicio Cabañas', 'The Cathedral and the Plaza Tapatía to the Hospicio Cabañas'],
  goalBlocks: 2800,   // the blocks that count as 100%: set so every city takes about the same time (city.js goalTotal)
  items: gdItems, paint: gdPaint, street: gdStreet, lamps: gdLamps, deco: gdDeco,
  itemK: { car: 0.38, tree: 0.62, bench: 0.48, light: 0.48, hydrant: 0.48, stop: 0.5, stat: 0.76, lamp: 0.44 },
  fuel: [[-330, -500], [-310, -500], [-330, -520], [-310, -520]].map(p => [GD.x(p[0]), GD.z(p[1])]),
  spawns: [[96, GD.z(60)], [96, GD.z(-335)], [-96, GD.z(60)], [-96, GD.z(-335)], [GD.x(GD_CALZ), -94], [GD.x(GD_CALZ), 60], [GD.x(-185), -94]],
  cars: [[1.2, 1.2, 1.22], [0.14, 0.14, 0.16], [0.75, 0.2, 0.18], [0.3, 0.4, 0.6], [0.62, 0.64, 0.68], [0.95, 0.85, 0.3]],
  skyHide: () => true,
  bounds: [-96, 96, -94, 62],
  start: [GD.x(560), GD.z(-170)],   // just south of the Plaza Tapatía, looking up it: the Centro's streets are too narrow to come up in (game.js toOpenSpot)
  tint(b) {
    const A = ARCH[b.key];
    if (A && A.paintAll) return { c: A.paintAll };
    if (A && A.col) return { c: A.plain ? [A.col[0], A.col[1], A.col[2], 1] : A.col, plain: !!A.plain };
    return null;
  },
  fountains: [[GD.x(-112), GD.z(0), ''], [GD.x(160), GD.z(0), '']],
  backdrop(g) { gdBackdrop(g); },
};
REAL_CITIES.push({ key: 'gdl', num: 1542 });   // the year Guadalajara was founded where it stands, in the valley of Atemajac
SECRET_CITIES[1542] = 'gdl';

// the rest of the city, low and wide on every side; to the west the spire of the Templo Expiatorio and the towers
// round the Minerva, and beyond them the forest of La Primavera; the Cerro del Cuatro to the south
function gdBackdrop(g) {
  const F = GD, spots = [];
  for (let u = -2200; u < 2600; u += 44) for (let v = -1900; v < 1900; v += 44) {
    const x = F.x(u), z = F.z(v);
    if (x > -100 && x < 100 && z > -100 && z < 64) continue;
    const h = mh(Math.round(u), Math.round(v)); if (h < 0.1) continue;
    spots.push({ x, z, w: (24 + h * 12) * F.S, d: (24 + mh(Math.round(v), Math.round(u)) * 12) * F.S, h: (1.6 + h * h * 4) * BS * 0.8, t: h });
  }
  const geo = makeBox(1, 1, 1, 2); geo.translate(0, 0.5, 0);
  const m = makeInstanced(geo, ps1Mat({ mat: 2, base: [1, 1, 1], texel: 8, tintAttr: true }), spots.length, { tint: true });
  const t = m.geometry.attributes.aTint.array;
  spots.forEach((p, i) => {
    _sm.compose(_sp.set(p.x, 0, p.z), _sq.identity(), _ss.set(p.w, p.h, p.d)); m.setMatrixAt(i, _sm);
    const c = GD_COL[Math.floor(p.t * 97) % GD_COL.length];
    t[i * 4] = c[0] * 0.9; t[i * 4 + 1] = c[1] * 0.9; t[i * 4 + 2] = c[2] * 0.9; t[i * 4 + 3] = -(0.05 + 0.4 * p.t);
  });
  m.count = spots.length; m.instanceMatrix.needsUpdate = true; m.geometry.attributes.aTint.needsUpdate = true; g.add(m);
  // the hills: La Primavera to the west, the Cerro del Cuatro to the south, the barranca's edge to the north-east
  for (let k = 0; k < 8; k++) farCone(g, F.x(-2800 - (k % 3) * 300), F.z(-1500 + k * 420), 180 + (k % 3) * 40, 22 + (k % 4) * 8, [0.4, 0.5, 0.34], 0, 12);
  for (let k = 0; k < 5; k++) farCone(g, F.x(-600 + k * 400), F.z(-2600 - (k % 2) * 200), 200, 26 + (k % 3) * 8, [0.52, 0.5, 0.4], 0, 12);
  const W = ps1Mat({ mat: 0, base: [1.1, 1.0, 0.9], texel: 8, fogMax: 0.55 }), G = ps1Mat({ mat: 0, base: [0.5, 0.56, 0.62], texel: 8, fogMax: 0.55 });
  // the Templo Expiatorio, its gothic spire 1.35 km to the west
  let x = F.x(-1350 * 0.55), z = F.z(-350 * 0.55), s = F.S * 0.7;
  g.add(meshAt(makeBox(26 * s, 30 * s, 60 * s, 2), W, x, 15 * s, z)); g.add(meshAt(makeBox(12 * s, 55 * s, 12 * s, 2), W, x - 30 * s, 27 * s, z));
  farCone(g, x - 30 * s, z, 6 * s, 30 * s, [1.1, 1.0, 0.9], 0, 6); g.children[g.children.length - 1].position.y = 55 * s;
  // the towers round the Minerva and along avenida Vallarta, farther west
  for (const [dx, dz, h] of [[-22, -6, 120], [-26, 4, 90], [-30, -14, 140], [-18, 12, 80], [-34, 2, 110]]) g.add(meshAt(makeBox(9, h * F.S * 0.5, 9, 2), G, F.x(-400) + dx * 2.2, h * F.S * 0.25, F.z(200) + dz * 2.2 - 40));
}
