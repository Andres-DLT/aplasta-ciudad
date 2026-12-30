'use strict';
// London: Westminster, both banks of the Thames at Westminster Bridge, in metres from the middle of the Elizabeth Tower
// (51.50073, -0.12463), u east and v north. Drawn by hand from published coordinates and sizes (Wikipedia, the UK
// Parliament, Historic England):
//   the Elizabeth Tower, Big Ben's, 96 m, its four clock faces 7 m across, 55 m up · the Victoria Tower 98.5 m, at the
//   south-west corner of the Palace (51.49847, -0.12545) · the Central Tower 91 m · Westminster Abbey 51.4993, -0.1273,
//   its west towers 69 m · the London Eye 51.5033, -0.1196, 135 m across · Westminster Bridge, 252 m
// The Palace along the river, Westminster Hall, Parliament Square, Whitehall, Portcullis House, County Hall and St
// Thomas' on the south bank are where those points put them, to within some tens of metres; the streets of Westminster
// and Lambeth and their buildings of Portland stone and London brick follow the pattern of those quarters, not surveyed
// one by one. One unit is 5 m (1/0.2): a block of the game is 10 m, about three floors.

const LO = realFrame(0.2, -7, -13);
const LO_RIVER = { u0: 46, u1: 296 };   // the Thames between its embankments
const LO_BRIDGE = { v0: 6, v1: 30 };    // Westminster Bridge across it
const LO_SITES = {
  palace: [-66, 40, -262, -10], tower: [-12, 12, -12, 12], hall: [-66, -36, -114, -34], vgard: [-40, 42, -440, -262],
  square: [-172, -86, -62, 10], abbey: [-276, -100, -206, -112], eye: [296, 372, 200, 340], jubilee: [296, 460, 200, 420],
  county: [300, 404, 36, 196], stthomas: [300, 404, -330, -4], portc: [-46, 24, 26, 74], river: [LO_RIVER.u0 - 4, LO_RIVER.u1 + 4, -900, 900],
};
const LO_ST = [
  { pts: [[-76, 20], [-76, 700]], half: 12 },                      // Parliament Street and Whitehall
  { pts: [[-560, 18], [LO_RIVER.u0, 18]], half: 10 },              // Great George Street and Bridge Street
  { pts: [[LO_RIVER.u1, 18], [700, 18]], half: 11 },               // Westminster Bridge Road
  { pts: [[38, 26], [38, 700]], half: 10 },                        // the Victoria Embankment
  { pts: [[-72, -60], [-72, -700]], half: 9 },                     // St Margaret Street and Abingdon Street, Millbank
  { pts: [[-560, -86], [-80, -86]], half: 9 },                     // Broad Sanctuary and Victoria Street
  { pts: [[-560, -226], [-80, -226]], half: 7 }, { pts: [[-560, -360], [-80, -360]], half: 8 },
  { pts: [[-560, -500], [40, -500]], half: 9 },                    // Horseferry Road, to Lambeth Bridge
  { pts: [[-300, -700], [-300, -86]], half: 7 }, { pts: [[-430, -700], [-430, 700]], half: 8 },
  { pts: [[-200, 18], [-200, 700]], half: 7 },                     // Horse Guards Road, by the park
  { pts: [[-200, 200], [-76, 200]], half: 6 },                     // Downing Street
  { pts: [[-76, 360], [38, 360]], half: 7 }, { pts: [[-76, 520], [38, 520]], half: 7 },
  { pts: [[408, -700], [408, 700]], half: 9 },                     // Belvedere Road and Lambeth Palace Road
  { pts: [[520, -700], [520, 700]], half: 10 },                    // York Road and Lambeth Road
  { pts: [[408, 260], [700, 260]], half: 7 }, { pts: [[408, -200], [700, -200]], half: 8 }, { pts: [[408, -420], [700, -420]], half: 7 },
  { pts: [[620, -700], [620, 700]], half: 7 },
];
const LO_STONE = [[1.14, 1.1, 1.0], [1.08, 1.04, 0.94], [1.12, 1.08, 0.98]], LO_BRICK = [[0.72, 0.42, 0.32], [0.62, 0.38, 0.3], [0.8, 0.52, 0.38], [0.86, 0.76, 0.58]];
const LO_GOLD = [0.98, 0.86, 0.6], LO_GOTH = [1.0, 0.88, 0.66];   // the Anston limestone of the Palace, a honey colour
function loReserved(u0, u1, v0, v1) {
  for (const k in LO_SITES) { const r = LO_SITES[k]; if (u1 > r[0] && u0 < r[1] && v1 > r[2] && v0 < r[3]) return true; }
  if (u0 < -206 && v1 > 26) return true;   // St James's Park; the government offices of Whitehall stand east of it
  return false;
}

// ---- the monuments ---------------------------------------------------------------------------------------------------------
function loItems() {
  const F = LO, out = [];
  const add = it => { if (it) out.push(it); };
  // the Elizabeth Tower (1859): its shaft, the belfry with the four clock faces, the gilded spire
  add(siteItem(F, 'LO_BIGBEN', 0, 0, 2, 2, 8, { mat: 2, name: 'el Big Ben', mon: true, front: { ax: 'x', s: 1 }, paint: (ix, iy) => iy >= 6 ? [1.06, 0.92, 0.66] : [LO_GOTH[0] * 1.04, LO_GOTH[1] * 1.04, LO_GOTH[2] * 1.04] }));   // smooth stone: its tracery is in the deco
  // the Palace of Westminster (1840-1870): the long river front with its corner pavilions, the courts within
  // in two parts, north and south of the Central Tower
  for (const [key, v0, v1] of [['LO_PALACE', -104, -16], ['LO_PALACE_S', -250, -132]]) add(lotItem(F, key, -30, 40, v0, v1, 3, { mat: 2, name: 'el Palacio de Westminster', mon: key === 'LO_PALACE', front: { ax: 'x', s: 1 },
    shape: (ix, iy, iz) => {
      const nx = ARCH[key].nx, nz = ARCH[key].nz;
      if (iy === 2) return ix === nx - 1 || iz === 0 || iz === nz - 1 || iz % 6 === 3 ? 2 : 0;   // the top floor along the river, the pavilions
      return ix > 0 && ix < nx - 2 && iz % 5 !== 0 && iz > 1 && iz < nz - 2 && (ix + iz) % 3 === 0 ? 0 : 2;   // the courts
    },
    paint: () => [LO_GOTH[0], LO_GOTH[1], LO_GOTH[2], 1] }));
  add(lotItem(F, 'LO_LORDS', -66, -30, -244, -120, 2, { mat: 2, name: 'el Palacio de Westminster', front: { ax: 'x', s: -1 }, paint: () => [LO_GOTH[0], LO_GOTH[1], LO_GOTH[2], 1] }));
  // the Central Tower over the lobby, and the Victoria Tower at the south-west corner
  add(siteItem(F, 'LO_CENTRAL', -12, -118, 2, 2, 6, { mat: 2, name: 'la Torre Central', mon: true, front: { ax: 'x', s: -1 }, paint: () => [LO_GOTH[0], LO_GOTH[1], LO_GOTH[2]] }));
  add(siteItem(F, 'LO_VICTORIA', -45, -250, 2, 2, 9, { mat: 2, name: 'la Torre Victoria', mon: true, front: { ax: 'x', s: -1 }, paint: () => [LO_GOTH[0], LO_GOTH[1], LO_GOTH[2]] }));
  // Westminster Hall (1097), its great roof of oak over the oldest walls of the Palace
  add(lotItem(F, 'LO_HALL', -66, -38, -110, -36, 2, { mat: 2, name: 'el Westminster Hall', front: { ax: 'x', s: -1 }, paint: () => [0.92, 0.84, 0.68] }));
  // Westminster Abbey: the nave and its aisles, the two west towers, the transepts, the Lady Chapel at the east end
  add(siteItem(F, 'LO_ABBEY', -195, -160, 16, 4, 7, { mat: 2, name: 'la Abadía de Westminster', mon: true, front: { ax: 'x', s: -1 },
    shape: (ix, iy, iz) => {
      if (ix <= 1 && (iz === 0 || iz === 3)) return 2;            // the west towers
      if (iy < 2) return 2;                                       // the aisles
      if (iy === 2) return iz === 1 || iz === 2 ? 2 : 0;          // the nave, higher
      if (iy === 3 && ix >= 9 && ix <= 10 && (iz === 1 || iz === 2)) return 2;   // the lantern over the crossing
      return 0;
    },
    paint: (ix, iy) => [0.94, 0.88, 0.74] }));
  for (const s of [-1, 1]) add(lotItem(F, 'LO_ABBEY_T' + s, -154, -128, -160 + s * 21, -160 + s * 46, 3, { mat: 2, name: 'la Abadía de Westminster', front: { ax: 'z', s }, paint: () => [0.94, 0.88, 0.74] }));
  // the London Eye (2000): the wheel over the river's edge, on its legs, the capsules round its rim
  add(siteItem(F, 'LO_EYE', 334, 272, 1, 14, 15, { mat: 2, name: 'el London Eye', mon: true, front: { ax: 'x', s: -1 },
    shape: (ix, iy, iz) => {
      const dz = iz - 6.5, dy = iy - 7.6, r = Math.hypot(dz, dy);
      if (Math.abs(r - 6.6) < 0.62) return 2;                     // the rim
      if (Math.abs(dz) < 0.6 && iy <= 8) return 2;                // the legs and the hub
      return 0;
    },
    paint: () => [1.2, 1.2, 1.24] }));
  // County Hall (1922), its curved front on the river, and St Thomas' Hospital opposite the Palace
  add(lotItem(F, 'LO_COUNTY', 304, 400, 40, 192, 4, { mat: 2, name: 'el County Hall', front: { ax: 'x', s: -1 }, paint: () => [1.12, 1.08, 0.98, 1] }));
  add(lotItem(F, 'LO_STTHOMAS', 304, 400, -324, -10, 4, { mat: 2, name: 'el Hospital de Santo Tomás', front: { ax: 'x', s: -1 },
    shape: (ix, iy, iz) => iz % 8 === 7 && iy > 0 ? 0 : 2, paint: (ix, iy) => iy ? [1.1, 1.08, 1.04, 1] : [0.7, 0.44, 0.34, 1] }));
  // Portcullis House (2001), with its row of bronze chimneys on the roof
  add(lotItem(F, 'LO_PORTC', -44, 22, 30, 72, 3, { mat: 2, name: 'el Portcullis House', front: { ax: 'z', s: -1 }, paint: () => [0.86, 0.8, 0.68, 1] }));
  // the buildings of Westminster: the government offices along Whitehall in Portland stone, brick flats and mansion blocks
  // behind Victoria Street and in Lambeth
  let k = 0;
  fillLots(F, add, () => 'LOL' + (k++), { u0: -560, u1: 700, v0: -700, v1: 700, streets: LO_ST, reserved: loReserved, maxA: 3, maxB: 3,
    zone: (u, v, h) => {
      const gov = u < -80 && u > -200 && v > 20;   // Whitehall
      if (gov) return { floors: 3 + (h < 0.4 ? 1 : 0), mat: 2, col: LO_STONE[Math.floor(h * 31) % 3], plain: true, gov: true };
      const brick = h < 0.6, floors = h < 0.15 ? 2 : h < 0.75 ? 3 : h < 0.93 ? 4 : 6;
      return { floors, mat: brick ? 2 : h > 0.9 ? 3 : 2, col: brick ? LO_BRICK[Math.floor(h * 37) % LO_BRICK.length] : LO_STONE[Math.floor(h * 41) % 3], plain: true, lon: true };
    } });
  return out;
}

// ---- the ground: the Thames, the bridge, the embankments, Parliament Square, the gardens and the park --------------------------
function loPaint(g) {
  const F = LO, P = mapPen(F, g);
  const ASPH = '#45464c', PAVE = '#b7b3aa', GRASS = '#5d8a4a', WATER = '#5c6d68';
  g.fillStyle = '#9f9a90'; g.fillRect(-200, -202, 400, 280);
  for (const s of LO_ST) { P.line(s.pts, s.half * 2, PAVE); P.line(s.pts, Math.max(4, s.half * 2 - 6), ASPH); }
  // the Thames between its granite embankments
  P.rect(LO_RIVER.u0 - 4, LO_RIVER.u1 + 4, -3000, 3000, '#8f8c84');
  P.rect(LO_RIVER.u0, LO_RIVER.u1, -3000, 3000, WATER);
  // Westminster Bridge, painted green like the benches of the Commons, and its road
  P.rect(LO_RIVER.u0 - 6, LO_RIVER.u1 + 6, LO_BRIDGE.v0, LO_BRIDGE.v1, '#4f7a5a'); P.rect(LO_RIVER.u0 - 6, LO_RIVER.u1 + 6, LO_BRIDGE.v0 + 3, LO_BRIDGE.v1 - 3, ASPH);
  // Parliament Square, its lawn and paths; the gardens by the Palace; St James's Park and its lake to the north-west
  let r = LO_SITES.square; P.rect(r[0], r[1], r[2], r[3], PAVE); P.rect(r[0] + 6, r[1] - 6, r[2] + 6, r[3] - 6, GRASS);
  r = LO_SITES.vgard; P.rect(r[0], r[1], r[2], r[3], GRASS);
  P.rect(-560, -206, 26, 700, GRASS); P.rect(-500, -260, 280, 360, '#5a7b8c');
  r = LO_SITES.jubilee; P.rect(r[0], r[1], r[2], r[3], GRASS);
  // the paving round the Abbey and the Palace's yards
  P.rect(-290, -90, -215, -96, PAVE); P.rect(-70, 40, -262, -10, '#c2b69c');
}

// ---- the life of the street: red buses, black cabs, phone boxes, plane trees, Boudica and Churchill -----------------------------
function loStreet(H) {
  const F = LO, { r, free, car, bench, addItem, part, trafficLight } = H;
  const at = (u, v) => [F.x(u), F.z(v)];
  const BRONZE = [0.32, 0.34, 0.3], STONE = [1.1, 1.06, 0.96];
  // Boudica and her daughters in their chariot, at the end of the bridge
  let p = at(30, 34);
  addItem('mon', p[0], p[1], Math.PI / 2, 1.4, [part(false, 0, 0, 0, 2.2, 1.6, 3.6, STONE), part(false, 0, 1.6, -0.5, 1.4, 0.8, 1.6, BRONZE), part(false, -0.4, 1.6, 0.9, 0.35, 1.0, 1.4, BRONZE),
    part(false, 0.4, 1.6, 0.9, 0.35, 1.1, 1.4, BRONZE), part(false, 0, 2.4, -0.6, 0.35, 1.0, 0.35, BRONZE), part(false, 0, 3.4, -0.6, 0.08, 0.9, 0.08, BRONZE)], { name: 'la estatua de Boudica', len: 3, pts: 900 });
  // Churchill in his greatcoat, on the corner of Parliament Square that faces the Commons
  p = at(-92, -2);
  addItem('mon', p[0], p[1], 0, 0.9, [part(false, 0, 0, 0, 1.4, 2.2, 1.4, STONE), part(false, 0, 2.2, 0, 1.0, 1.6, 0.8, BRONZE), part(false, 0, 3.8, 0, 0.45, 0.45, 0.45, BRONZE)], { name: 'la estatua de Churchill', len: 3, pts: 700 });
  // the red telephone boxes
  for (const [u, v] of [[-90, 40], [-90, 120], [-90, 300], [420, 30], [-60, -70]]) { const q = at(u, v); if (free(q[0], q[1], 0.6)) addItem('bench', q[0], q[1], 0, 0.6, [part(false, 0, 0, 0, 0.9, 2.4, 0.9, [0.82, 0.08, 0.08]), part(false, 0, 2.4, 0, 1.0, 0.25, 1.0, [0.82, 0.08, 0.08])]); }
  // the plane trees along the Embankment, in the square and the gardens; the park's trees
  for (let v = 40; v < 700; v += 13) for (const u of [30, 50]) { const q = at(u, v); if (r() < 0.8 && free(q[0], q[1], 1.1)) H.tree(q[0], q[1], true); }
  for (let v = -440; v < -270; v += 14) for (const u of [-30, 0, 30]) { const q = at(u, v); if (r() < 0.7 && free(q[0], q[1], 1.1)) H.tree(q[0], q[1], true); }
  for (let k = 0; k < 40; k++) { const q = at(-550 + r() * 340, 40 + r() * 640); if (free(q[0], q[1], 1.2)) H.tree(q[0], q[1], true); }
  for (let k = 0; k < 14; k++) { const q = at(300 + r() * 160, 340 + r() * 80); if (free(q[0], q[1], 1.2)) H.tree(q[0], q[1], true); }
  for (const [u, v] of [[-160, -50], [-100, -50], [-160, 0], [-130, -55]]) { const q = at(u, v); if (free(q[0], q[1], 1)) bench(q[0], q[1], 0); }
  // black cabs and cars parked along the streets
  const cab = (x, z, yaw) => { const B = [0.08, 0.08, 0.09]; return addItem('car', x, z, yaw, 1.5, [part(false, 0, 0.25, 0, 1.7, 0.7, 4.2, B), part(false, 0, 0.95, -0.2, 1.6, 0.75, 2.4, B), part(false, 0, 1.0, -0.2, 1.62, 0.4, 2.0, [0.3, 0.34, 0.4]), part(false, 0, 1.75, 0, 0.5, 0.15, 0.3, [1.4, 1.1, 0.3])], { tint: B }); };
  for (const s of LO_ST) {
    const P = s.pts;
    for (let i = 1; i < P.length; i++) {
      const a = P[i - 1], b = P[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nu = -(b[1] - a[1]) / L, nv = (b[0] - a[0]) / L, yaw = Math.atan2(b[0] - a[0], -(b[1] - a[1]) || 1e-6);
      for (let t = 6; t < L; t += 14) {
        if (r() > 0.2) continue;
        const sd = r() < 0.5 ? 1 : -1, off = Math.max(1.6, s.half - 4), q = at(a[0] + (b[0] - a[0]) * t / L + nu * sd * off, a[1] + (b[1] - a[1]) * t / L + nv * sd * off);
        if (free(q[0], q[1], 1.2)) (r() < 0.4 ? cab(q[0], q[1], yaw) : car(q[0], q[1], yaw, r));
      }
    }
  }
  // the red double-deckers on the bridge and up Whitehall, and the cabs with them
  const bus = (x, z, yaw) => { const R = [0.86, 0.1, 0.1]; return addItem('car', x, z, yaw, 2.4, [part(false, 0, 0.2, 0, 2.3, 0.4, 9, [0.1, 0.1, 0.12]), part(false, 0, 0.6, 0, 2.5, 3.4, 9.6, R), part(false, 0, 1.4, 0, 2.54, 0.6, 9.2, [0.26, 0.3, 0.36]), part(false, 0, 2.9, 0, 2.54, 0.6, 9.2, [0.26, 0.3, 0.36])], { tint: R, big: true }); };
  for (let k = 0; k < 8; k++) {
    const L = [[18, 1], [18, -1], [18, 1], [18, -1]][k % 4], u = -420 + r() * 1100, q = at(u, L[0] + L[1] * 5);
    if (!free(q[0], q[1], 1.6)) continue;
    const it = (k % 2 ? bus : cab)(q[0], q[1], L[1] > 0 ? Math.PI / 2 : -Math.PI / 2);
    if (it) { it.move = { alongX: true, dir: L[1], lane: q[1], sp: 4 + r() * 3, honk: 0 }; ST.movers.push(it); }
  }
  for (let k = 0; k < 5; k++) {
    const dir = k % 2 ? 1 : -1, q = at(-76 + dir * 5, 60 + r() * 600);
    if (!free(q[0], q[1], 1.6)) continue;
    const it = (k < 3 ? bus : cab)(q[0], q[1], dir > 0 ? Math.PI : 0);
    if (it) { it.move = { alongX: false, dir: -dir, lane: q[0], sp: 4 + r() * 3, honk: 0 }; ST.movers.push(it); }
  }
  // the river boats under the bridge
  for (const [u, dir] of [[110, 1], [230, -1]]) {
    const q = at(u, dir > 0 ? -400 : 400), W = [1.2, 1.2, 1.22];
    const it = addItem('car', q[0], q[1], 0, 2.4, [part(false, 0, 0, 0, 3.4, 0.9, 13, W), part(false, 0, 0.9, 0, 3.0, 1.0, 9, [0.3, 0.36, 0.44]), part(false, 0, 1.9, 0, 3.1, 0.15, 9.2, W), part(false, 0, 0.1, 0, 3.44, 0.3, 13.04, [0.12, 0.2, 0.44])], { tint: W });
    if (it) { it.move = { alongX: false, dir: -dir, lane: q[0], sp: 3 + r() * 1.5, honk: 0 }; ST.movers.push(it); }
  }
  for (const [u, v] of [[-90, 30], [-60, 6], [30, 6], [300, 30], [420, 6]]) { const q = at(u, v); if (free(q[0], q[1], 0.6)) trafficLight(q[0], q[1], 0, r()); }
}
function loLamps() {
  const F = LO, out = [];
  for (let u = LO_RIVER.u0; u < LO_RIVER.u1; u += 28) for (const v of [LO_BRIDGE.v0 + 1, LO_BRIDGE.v1 - 1]) out.push([F.x(u), F.z(v)]);   // the bridge's lamps
  for (let v = 30; v < 700; v += 30) out.push([F.x(44), F.z(v)]);   // the dolphin lamps of the Embankment
  for (let v = 20; v < 700; v += 40) out.push([F.x(-90), F.z(v)]);
  for (let v = -700; v < 400; v += 36) out.push([F.x(300), F.z(v)]);
  return out.filter(p => p[0] > -99 && p[0] < 99 && p[1] > -99 && p[1] < 66);
}

// ---- dressing: the clock faces and spire of Big Ben, the pinnacles of the Palace, the Eye's capsules, London's chimneys ------------
function loDeco(b, d) {
  const A = ARCH[b.key], top = iy => floorBlocks(b, iy);
  const GOTH = [LO_GOTH[0], LO_GOTH[1], LO_GOTH[2]], DARK = [0.24, 0.26, 0.3];
  if (b.key === 'LO_BIGBEN') {
    // the four clock faces, white with their black hands and gilded frames, below the belfry
    const y = 5 * BS + 1.0, half = BS;
    for (const [ax, s] of [['x', 1], ['x', -1], ['z', 1], ['z', -1]]) {
      const ox = ax === 'x' ? s * (half + 0.12) : 0, oz = ax === 'z' ? s * (half + 0.12) : 0, w = ax === 'x' ? 0.15 : 3.0, dd = ax === 'z' ? 0.15 : 3.0;
      pp('box', top(5), b.cx + ox, y - 0.2, b.cz + oz, w + (ax === 'x' ? 0.05 : 0.5), 3.2, dd + (ax === 'z' ? 0.05 : 0.5), [1.2, 1.0, 0.5]);
      pp('box', top(5), b.cx + ox * 1.02, y, b.cz + oz * 1.02, w, 2.8, dd, [1.35, 1.32, 1.22]);
      pp('box', top(5), b.cx + ox * 1.04, y + 1.0, b.cz + oz * 1.04, ax === 'x' ? 0.05 : 0.2, 1.1, ax === 'z' ? 0.05 : 0.2, [0.08, 0.08, 0.08]);
      pp('box', top(5), b.cx + ox * 1.04 + (ax === 'z' ? 0.4 : 0), y + 1.3, b.cz + oz * 1.04 + (ax === 'x' ? 0.4 : 0), ax === 'x' ? 0.05 : 0.8, 0.14, ax === 'z' ? 0.05 : 0.8, [0.08, 0.08, 0.08]);
    }
    // the shaft's long panels of tracery, two to a face, up to the clock
    for (let iy = 0; iy < 5; iy++) for (const [ax, s] of [['x', 1], ['x', -1], ['z', 1], ['z', -1]]) for (const o of [-0.9, 0.9]) {
      const ox = ax === 'x' ? s * (half + 0.06) : o, oz = ax === 'z' ? s * (half + 0.06) : o;
      pp('box', top(iy), b.cx + ox, iy * BS + 0.3, b.cz + oz, ax === 'x' ? 0.08 : 0.5, BS - 0.6, ax === 'z' ? 0.08 : 0.5, [0.8, 0.68, 0.48]);
    }
    // the belfry's openings, the iron spire with its gilded trim, the cross and orb at the top
    for (const s of [-1, 1]) pp('box', top(7), b.cx + s * (half + 0.1), 7 * BS + 0.4, b.cz, 0.1, 1.2, 2.2, DARK);
    pp('box', top(7), b.cx, d.top, b.cz, 3.6, 0.6, 3.6, [1.1, 0.96, 0.66]);
    pp('spire', top(7), b.cx, d.top + 0.6, b.cz, 3.0, 6.4, 3.0, [0.3, 0.34, 0.38]);
    for (const [dx, dz] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) pp('spire', top(7), b.cx + dx, d.top + 0.6, b.cz + dz, 0.4, 2.0, 0.4, [1.3, 1.1, 0.5]);
    pp('box', top(7), b.cx, d.top + 7.0, b.cz, 0.1, 1.2, 0.1, [1.4, 1.15, 0.5], { blink: true });
    return true;
  }
  if (b.key === 'LO_VICTORIA' || b.key === 'LO_CENTRAL') {
    // the pinnacles at the four corners, the flag of the Victoria Tower, the spire of the Central Tower
    for (const [ix, iz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) pp('spire', top(b.ny - 1), d.bx(ix) + (ix ? 0.8 : -0.8), d.top, d.bz(iz) + (iz ? 0.8 : -0.8), 0.6, 2.6, 0.6, GOTH);
    if (b.key === 'LO_CENTRAL') pp('spire', top(b.ny - 1), b.cx, d.top, b.cz, 2.8, 5.4, 2.8, GOTH);
    else { pp('box', top(b.ny - 1), b.cx, d.top, b.cz, 0.12, 4.0, 0.12, [0.3, 0.3, 0.32]); pp('box', top(b.ny - 1), b.cx + 0.9, d.top + 3.0, b.cz, 1.6, 0.9, 0.06, [0.85, 0.15, 0.2]); }
    return true;
  }
  if (b.key === 'LO_PALACE' || b.key === 'LO_PALACE_S' || b.key === 'LO_LORDS') {
    // the pinnacles along the river front and the steep roofs of iron behind them
    const f = A.front;
    for (let iz = 0; iz < b.nz; iz++) { const bl = blockAt(b, f.s > 0 ? b.nx - 1 : 0, b.ny - 1, iz) || blockAt(b, f.s > 0 ? b.nx - 1 : 0, b.ny - 2, iz); if (bl) pp('spire', [bl], f.s > 0 ? d.x0 + b.nx * BS : d.x0, bl.y + BS - 1, d.bz(iz), 0.4, 1.6, 0.4, GOTH); }
    for (let iz = 0; iz < b.nz; iz += 6) { const bl = blockAt(b, b.nx - 1, b.ny - 1, iz); if (bl) pp('roof', [bl], d.bx(b.nx - 1), d.top, d.bz(iz), BS, 1.6, BS, [0.3, 0.33, 0.36]); }
    return true;
  }
  if (b.key === 'LO_HALL') { pp('roof', d.all, b.cx, d.top, b.cz, b.nx * BS, 3.4, b.nz * BS, [0.36, 0.38, 0.4]); return true; }
  if (b.key === 'LO_ABBEY' || b.key.startsWith('LO_ABBEY_T')) {
    if (b.key === 'LO_ABBEY') {
      for (const iz of [0, 3]) for (const [dx, dz] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) pp('spire', [blockAt(b, 0, 6, iz) || blockAt(b, 0, 5, iz)], d.bx(0) + dx, 7 * BS, d.bz(iz) + dz, 0.5, 2.2, 0.5, [0.94, 0.88, 0.74]);
      pp('roof', top(2), b.cx + 2, 3 * BS, b.cz, (b.nx - 4) * BS, 2.2, 2 * BS, [0.4, 0.42, 0.44]);
      pp('box', [blockAt(b, 0, 2, 1), blockAt(b, 0, 2, 2)], d.x0 - 0.05, 2 * BS + 0.6, b.cz, 0.1, 2.6, 2.4, [0.4, 0.46, 0.7]);   // the great west window
    } else pp('roof', d.all, b.cx, d.top, b.cz, b.nx * BS, 2.0, b.nz * BS, [0.4, 0.42, 0.44]);
    return true;
  }
  if (b.key === 'LO_EYE') {
    // the white capsules on the rim, outward of it, and the cables to the hub
    for (const bl of b.blocks) {
      const dz = bl.iz - 6.5, dy = bl.iy - 7.6, r = Math.hypot(dz, dy);
      if (Math.abs(r - 6.6) >= 0.62 || (bl.iz + bl.iy) % 2) continue;
      pp('box', [bl], b.cx, bl.y + dy / r * 1.2 + 0.4, bl.z + dz / r * 1.2, 1.4, 1.0, 1.6, [0.6, 0.7, 0.78]);
    }
    return true;
  }
  if (b.key === 'LO_PORTC') {   // the bronze chimneys that cool Portcullis House
    for (let ix = 0; ix < b.nx; ix += 2) for (const iz of [0, b.nz - 1]) pp('box', [d.corner(ix, iz)], d.bx(ix), d.top, d.bz(iz), 0.7, 2.6, 0.7, [0.5, 0.42, 0.3]);
    return true;
  }
  if (b.key === 'LO_COUNTY') { pp('roof', d.all, b.cx, d.top, b.cz, b.nx * BS - 0.6, 1.8, b.nz * BS - 0.6, [0.62, 0.36, 0.3]); return true; }
  if (b.key.startsWith('LO_')) return false;
  if (A && A.lon) {
    // the chimney stacks of London on the party walls, their pots, and now and then a slate roof
    if (d.h1 < 0.6) for (const ix of [0, b.nx - 1]) { pp('box', [d.corner(ix, 0)], d.bx(ix), d.top, d.bz(0) + 0.4, 0.6, 1.0, 1.4, [b.tint[0] * 0.9, b.tint[1] * 0.9, b.tint[2] * 0.9]); pp('box', [d.corner(ix, 0)], d.bx(ix), d.top + 1.0, d.bz(0) + 0.4, 0.25, 0.4, 1.2, [0.7, 0.45, 0.35]); }
    if (d.h2 < 0.35) pp('roof', d.all, b.cx, d.top, b.cz, b.nx * BS - 0.4, 1.4, b.nz * BS - 0.4, [0.3, 0.32, 0.36]);
    return true;
  }
  if (A && A.gov) { pp('box', d.all, b.cx, d.top, b.cz, b.nx * BS - 1.0, 1.0, b.nz * BS - 1.0, [0.42, 0.46, 0.5]); return true; }
  return false;
}

cityWords('Londres', 'London'); cityWords('el Big Ben', 'Big Ben'); cityWords('el Palacio de Westminster', 'the Palace of Westminster');
cityWords('la Torre Central', 'the Central Tower'); cityWords('la Torre Victoria', 'the Victoria Tower'); cityWords('el Westminster Hall', 'Westminster Hall');
cityWords('la Abadía de Westminster', 'Westminster Abbey'); cityWords('el London Eye', 'the London Eye'); cityWords('el County Hall', 'County Hall');
cityWords('el Hospital de Santo Tomás', "St Thomas' Hospital"); cityWords('el Portcullis House', 'Portcullis House');
cityWords('la estatua de Boudica', 'the statue of Boudica'); cityWords('la estatua de Churchill', 'the statue of Churchill');
THEMES.london = {
  key: 'london', name: 'LONDRES', short: 'LONDRES', label: ['Londres', 'London'], line: ['El Big Ben, el Parlamento y el London Eye', 'Big Ben, Parliament and the London Eye'],
  goalBlocks: 3300,   // the blocks that count as 100%: set so every city takes about the same time (city.js goalTotal)
  items: loItems, paint: loPaint, street: loStreet, lamps: loLamps, deco: loDeco,
  itemK: { car: 0.5, tree: 0.75, bench: 0.6, light: 0.6, hydrant: 0.6, stop: 0.62, stat: 0.9, lamp: 0.55 },   // the street to the map's scale
  fuel: [[560, -560], [580, -560], [560, -580], [580, -580]].map(p => [LO.x(p[0]), LO.z(p[1])]),
  spawns: [[96, LO.z(18)], [96, LO.z(-200)], [-96, LO.z(18)], [-96, LO.z(-360)], [LO.x(-76), -94], [LO.x(408), -94], [LO.x(-72), 60], [LO.x(408), 60]],
  cars: [[0.08, 0.08, 0.09], [0.62, 0.64, 0.68], [1.2, 1.2, 1.22], [0.22, 0.3, 0.5], [0.6, 0.14, 0.14], [0.3, 0.34, 0.3]],
  skyHide: () => true,
  bounds: [-96, 96, -94, 62],
  wet: (x, z) => x > LO.x(LO_RIVER.u0) - 0.5 && x < LO.x(LO_RIVER.u1) + 0.5 && (z < LO.z(LO_BRIDGE.v1) - 0.5 || z > LO.z(LO_BRIDGE.v0) + 0.5),   // the Thames, but not its bridge (gente.js)
  tint(b) {
    const A = ARCH[b.key];
    if (A && A.paintAll) return { c: A.paintAll };
    if (A && A.col) return { c: A.plain ? [A.col[0], A.col[1], A.col[2], 1] : A.col, plain: !!A.plain };
    return null;
  },
  backdrop(g) { loBackdrop(g); },
};
REAL_CITIES.push({ key: 'london', num: 1859 });   // the year Big Ben first rang and its clock started
SECRET_CITIES[1859] = 'london';

// the rest of London round Westminster, and on the skyline, each in its true direction from the Elizabeth Tower: the
// Shard 3.2 km to the east, the towers of the City 3 km to the north-east, St Paul's dome, Battersea's chimneys
function loBackdrop(g) {
  const F = LO, spots = [];
  for (let u = -2200; u < 2400; u += 40) for (let v = -2200; v < 2200; v += 40) {
    if (u > LO_RIVER.u0 - 20 && u < LO_RIVER.u1 + 20 && v > -2200) continue;
    const x = F.x(u), z = F.z(v);
    if (x > -100 && x < 100 && z > -100 && z < 64) continue;
    const h = mh(Math.round(u), Math.round(v)); if (h < 0.12) continue;
    spots.push({ x, z, w: (24 + h * 12) * F.S, d: (24 + mh(Math.round(v), Math.round(u)) * 12) * F.S, h: (2.6 + h * h * 4) * BS * 0.9, t: h });
  }
  const geo = makeBox(1, 1, 1, 2); geo.translate(0, 0.5, 0);
  const m = makeInstanced(geo, ps1Mat({ mat: 2, base: [1, 1, 1], texel: 8, tintAttr: true }), spots.length, { tint: true });
  const t = m.geometry.attributes.aTint.array;
  spots.forEach((p, i) => {
    _sm.compose(_sp.set(p.x, 0, p.z), _sq.identity(), _ss.set(p.w, p.h, p.d)); m.setMatrixAt(i, _sm);
    const c = p.t < 0.6 ? LO_BRICK[Math.floor(p.t * 97) % LO_BRICK.length] : LO_STONE[Math.floor(p.t * 97) % 3];
    t[i * 4] = c[0] * 0.9; t[i * 4 + 1] = c[1] * 0.9; t[i * 4 + 2] = c[2] * 0.9; t[i * 4 + 3] = -(0.05 + 0.4 * p.t);
  });
  m.count = spots.length; m.instanceMatrix.needsUpdate = true; m.geometry.attributes.aTint.needsUpdate = true; g.add(m);
  // the river on beyond the map, both ways
  const water = ps1Mat({ mat: 0, base: [0.36, 0.42, 0.42], texel: 8, fogMax: 0.6 });
  for (const [v0, v1] of [[700, 2400], [-2400, -700]]) g.add(meshAt(makeBox((LO_RIVER.u1 - LO_RIVER.u0) * F.S, 0.1, (v1 - v0) * F.S, 2), water, F.x((LO_RIVER.u0 + LO_RIVER.u1) / 2), -0.9, F.z((v0 + v1) / 2)));
  const glass = ps1Mat({ mat: 0, base: [0.52, 0.6, 0.7], texel: 8, fogMax: 0.55 }), stone = ps1Mat({ mat: 0, base: [1.1, 1.06, 0.96], texel: 8, fogMax: 0.55 }), brick = ps1Mat({ mat: 0, base: [0.7, 0.5, 0.4], texel: 8, fogMax: 0.55 });
  const place = (e, n, dist) => { const L = Math.hypot(e, n), dd = Math.min(dist, L); return { x: F.x(e / L * dd), z: F.z(n / L * dd), k: dd / L }; };
  // the Shard, 310 m, 3.2 km to the east by south-east
  let p = place(3000, -200, 1200), s = F.S * p.k * 1.5;
  farCone(g, p.x, p.z, 30 * s, 310 * s, [0.6, 0.68, 0.78], 0, 4);
  // the towers of the City: the Gherkin, the Walkie-Talkie, the Cheesegrater, 22 Bishopsgate
  for (const [e, n, w, h] of [[3200, 1200, 40, 180], [3000, 1050, 45, 160], [3150, 1100, 40, 225], [3250, 1180, 45, 278], [3350, 1000, 40, 200]]) { p = place(e, n, 1200); s = F.S * p.k * 1.5; g.add(meshAt(makeBox(w * s, h * s, w * s, 2), glass, p.x, h * s / 2, p.z)); }
  // St Paul's Cathedral and its dome, 2.6 km to the north-east
  p = place(2350, 1100, 1200); s = F.S * p.k * 1.5;
  g.add(meshAt(makeBox(150 * s, 40 * s, 70 * s, 2), stone, p.x, 20 * s, p.z)); g.add(meshAt(makeBox(40 * s, 40 * s, 40 * s, 2), stone, p.x, 60 * s, p.z));
  farCone(g, p.x, p.z, 26 * s, 32 * s, [0.6, 0.66, 0.6], 0, 10); g.children[g.children.length - 1].position.y = 80 * s;
  // Battersea Power Station, its four white chimneys, 3 km up the river to the south-west
  p = place(-1600, -2500, 1200); s = F.S * p.k * 1.5;
  g.add(meshAt(makeBox(160 * s, 50 * s, 150 * s, 2), brick, p.x, 25 * s, p.z));
  for (const [dx, dz] of [[-70, -65], [70, -65], [-70, 65], [70, 65]]) g.add(meshAt(makeBox(9 * s, 103 * s, 9 * s, 2), stone, p.x + dx * s, 51 * s, p.z + dz * s));
}
