'use strict';
// Cairo: the plateau of Giza, in metres from the middle of the Great Pyramid (29.9792, 31.1342), u east and v north.
// The three pyramids, the Sphinx and the temples stand where their published coordinates and sizes put them (Wikipedia):
//   Khufu 29.9792, 31.1342, base 230.3 m, 138.5 m high now · Khafre 29.9761, 31.1308, base 215.3 m, 136.4 m
//   Menkaure 29.9725, 31.1281, base 102.2 m, 61 m · the Great Sphinx 29.9753, 31.1376, 73 m long, 20 m high, facing east
// The queens' pyramids, the mastaba fields, Khafre's causeway and valley temple follow the plans of the site; the village
// of Nazlet el-Samman below the plateau, with its brick houses and their roofs bristling with steel for the next floor,
// follows the pattern of the village, not surveyed house by house. One unit is 7.7 m (1/0.13): a block of the game is
// 15.4 m.

const CA = realFrame(0.13, -10.2, -65.4);
const CA_PYR = {
  khufu: { u: 0, v: 0, base: 230.3, h: 138.5, name: 'la Gran Pirámide de Keops' },
  khafre: { u: -328, v: -344, base: 215.3, h: 136.4, name: 'la pirámide de Kefrén', cap: true },
  menkaure: { u: -588, v: -743, base: 102.2, h: 61, name: 'la pirámide de Micerino' },
};
const CA_SPHINX = { u: 328, v: -432 };
// the roads of the plateau and the streets of the village
const CA_ST = [
  { pts: [[820, 160], [300, 150], [140, 135], [-140, 135], [-200, 60], [-200, -150]], half: 7 },   // the road up from the village to the Great Pyramid and round it
  { pts: [[-200, -150], [-480, -540], [-700, -840]], half: 6 },                                     // on to Menkaure and the desert
  { pts: [[820, -470], [440, -470], [420, -380], [420, 200]], half: 9 },                            // the street along the foot of the plateau, facing the Sphinx
  ...[-700, -620, -540, -390, -300, -220, -140, -60, 20, 100, 180].map(v => ({ pts: [[440, v], [830, v + 8]], half: 4 })),   // the lanes of the village
  ...[520, 610, 700, 790].map(u => ({ pts: [[u, -760], [u + 6, 220]], half: 4 })),
];
const CA_VILLAGE = [440, 830, -780, 230];
const CA_BRICK = [[0.9, 0.5, 0.36], [0.82, 0.46, 0.34], [0.96, 0.6, 0.44], [1.04, 0.9, 0.72], [0.98, 0.84, 0.66], [0.78, 0.5, 0.4]];
const CA_STONE = [1.1, 0.96, 0.72];

function caReserved(u0, u1, v0, v1) {
  if (!(u0 >= CA_VILLAGE[0] && u1 <= CA_VILLAGE[1] && v0 >= CA_VILLAGE[2] && v1 <= CA_VILLAGE[3])) return true;   // only the village is built up
  return false;
}

// ---- the monuments ---------------------------------------------------------------------------------------------------------
function caItems() {
  const F = CA, out = [];
  const add = it => { if (it) out.push(it); };
  // a pyramid of blocks: square to the compass, each course set in from the one below as the true slope gives it
  const pyramid = (key, P, o) => {
    const n = Math.max(3, Math.round(P.base * F.S / BS)), layers = Math.max(2, Math.round(P.h * F.S / BS)), half = (n - 1) / 2;
    add(siteItem(F, key, P.u, P.v, n, n, layers, Object.assign({ mat: 2, name: P.name, mon: true, front: { ax: 'z', s: 1 }, weight: 0.4,
      shape: (ix, iy, iz) => Math.max(Math.abs(ix - half), Math.abs(iz - half)) <= half * (1 - iy / layers) + 0.35 ? 2 : 0,
      paint: (ix, iy) => P.cap && iy >= layers - 2 ? [1.28, 1.2, 1.02] : [CA_STONE[0] * (0.96 + 0.04 * (iy % 2)), CA_STONE[1], CA_STONE[2]] }, o)));
  };
  for (const k in CA_PYR) pyramid('CA_' + k.toUpperCase(), CA_PYR[k]);
  // the queens' pyramids: three east of Khufu, three south of Menkaure
  for (let i = 0; i < 3; i++) pyramid('CA_QK' + i, { u: 175, v: 70 - i * 62, base: 46, h: 30, name: 'una pirámide de las reinas' });
  for (let i = 0; i < 3; i++) pyramid('CA_QM' + i, { u: -665 + i * 58, v: -850, base: 40, h: 24, name: 'una pirámide de las reinas' });
  // the Great Sphinx, lying in its quarry facing the sunrise: the body, the head with its headdress, the paws before it
  add(siteItem(F, 'CA_SPHINX', CA_SPHINX.u, CA_SPHINX.v, 5, 2, 2, { mat: 2, name: 'la Esfinge', mon: true, front: { ax: 'x', s: 1 },
    shape: (ix, iy) => iy === 0 ? 2 : ix === 3 ? 2 : 0, paint: (ix, iy) => iy ? [1.12, 0.94, 0.68] : [1.02, 0.86, 0.62] }));
  // Khafre's valley temple beside the Sphinx, in granite, and his mortuary temple at the pyramid's east face
  add(lotItem(F, 'CA_VALLEY', 300, 345, -530, -470, 1, { mat: 2, name: 'el templo del valle', paint: () => [0.86, 0.72, 0.6], front: { ax: 'x', s: 1 } }));
  add(lotItem(F, 'CA_MORT', -205, -150, -380, -310, 1, { mat: 2, name: 'el templo de Kefrén', paint: () => [1.0, 0.86, 0.64], front: { ax: 'x', s: 1 } }));
  // the mastabas: the stone tombs of the court in rows, west of the Great Pyramid and east of it
  let k = 0;
  for (let u = -330; u < -150; u += 30) for (let v = -110; v < 190; v += 34) if (mh(Math.round(u), Math.round(v)) > 0.15) add(lotItem(F, 'CA_MAS' + (k++), u, u + 22, v, v + 26, 1, { mat: 2, name: 'una mastaba', paint: () => [1.04, 0.92, 0.7], front: { ax: 'x', s: 1 } }));
  for (let u = 215; u < 300; u += 30) for (let v = -80; v < 110; v += 34) if (mh(Math.round(u), Math.round(v)) > 0.2) add(lotItem(F, 'CA_MAS' + (k++), u, u + 22, v, v + 26, 1, { mat: 2, name: 'una mastaba', paint: () => [1.04, 0.92, 0.7], front: { ax: 'x', s: 1 } }));
  // the village of Nazlet el-Samman: brick and concrete houses of three to six floors, some still waiting for the next one
  fillLots(F, add, () => 'CAL' + (k++), { u0: CA_VILLAGE[0], u1: CA_VILLAGE[1], v0: CA_VILLAGE[2], v1: CA_VILLAGE[3], streets: CA_ST, reserved: caReserved, maxA: 2, maxB: 2, gap: 4,
    zone: (u, v, h) => {
      const floors = 1 + Math.floor(h * 2.3), brick = h < 0.62;
      return { floors, mat: 2, col: CA_BRICK[Math.floor(h * 37) % CA_BRICK.length], plain: !brick, house: true, rebar: h > 0.25 && h < 0.7 };
    } });
  return out;
}

// ---- the ground: the desert, the limestone of the plateau, the roads, the Sphinx's enclosure ---------------------------------------
function caPaint(g) {
  const F = CA, P = mapPen(F, g);
  g.fillStyle = '#dcc596'; g.fillRect(-200, -202, 400, 280);
  // the plateau's rock, paler where the ground is worn round the monuments
  for (const k in CA_PYR) { const p = CA_PYR[k]; P.rect(p.u - p.base * 0.75, p.u + p.base * 0.75, p.v - p.base * 0.75, p.v + p.base * 0.75, '#e3cfa2'); }
  // Khafre's causeway from the valley temple up to the pyramid, and the Sphinx in the hollow of its quarry
  P.line([[322, -500], [-150, -345]], 10, '#cdb487');
  P.rect(290, 368, -462, -400, '#b89c6e');
  // the village: its streets, and the ground between its houses
  P.rect(CA_VILLAGE[0], 1200, CA_VILLAGE[2], CA_VILLAGE[3], '#a8977e');
  for (const s of CA_ST) { P.line(s.pts, s.half * 2, '#c2b59c'); P.line(s.pts, Math.max(3, s.half * 2 - 4), s.half >= 6 ? '#59565a' : '#8f8676'); }
  // the parking ground of the tour buses by the Great Pyramid
  P.rect(160, 330, 150, 200, '#b6aa94');
}

// ---- the life of the plateau and the village: camels, horses and carts, tour buses, palms, the cars of the village --------------
function caStreet(H) {
  const F = CA, { r, free, car, addItem, part } = H;
  const at = (u, v) => [F.x(u), F.z(v)];
  // camels for the tourists, waiting near the pyramids
  const camel = (u, v) => {
    const q = at(u, v); if (!free(q[0], q[1], 0.8)) return;
    const B = [0.72, 0.52, 0.32], S = [0.85, 0.2, 0.2];
    addItem('car', q[0], q[1], r() * 6.28, 0.9, [part(false, -0.3, 0, -0.5, 0.15, 1.2, 0.15, B), part(false, 0.3, 0, -0.5, 0.15, 1.2, 0.15, B), part(false, -0.3, 0, 0.5, 0.15, 1.2, 0.15, B), part(false, 0.3, 0, 0.5, 0.15, 1.2, 0.15, B),
      part(false, 0, 1.2, 0, 0.7, 0.6, 1.6, B), part(false, 0, 1.8, 0, 0.5, 0.4, 0.6, S), part(false, 0, 1.5, 0.95, 0.25, 0.9, 0.25, B), part(false, 0, 2.3, 1.15, 0.3, 0.3, 0.5, B)], { tint: B });
  };
  for (let k = 0; k < 14; k++) camel(180 + r() * 120, 120 + r() * 60);
  for (let k = 0; k < 10; k++) camel(-420 + r() * 120, -560 - r() * 90);
  // the white tour buses on the car park
  for (let k = 0; k < 6; k++) {
    const q = at(180 + k * 25, 175); if (!free(q[0], q[1], 1.8)) continue;
    addItem('car', q[0], q[1], 0, 2.0, [part(false, 0, 0.2, 0, 2.0, 0.35, 6.6, [0.12, 0.12, 0.14]), part(false, 0, 0.5, 0, 2.2, 2.2, 7.0, [1.25, 1.25, 1.26]), part(false, 0, 1.4, 0, 2.24, 0.7, 6.6, [0.25, 0.32, 0.42]), part(false, 0, 0.6, 0, 2.24, 0.3, 7.04, [0.9, 0.6, 0.2])], { tint: [1.25, 1.25, 1.26] });
  }
  // palms in the village and along the street below the plateau
  const palm = (u, v) => {
    const q = at(u, v); if (!free(q[0], q[1], 1.0)) return;
    const h = 4 + r() * 1.5, G = [0.32, 0.55, 0.26];
    addItem('tree', q[0], q[1], r() * 6.28, 1.0, [part(false, 0, 0, 0, 0.35, h, 0.35, [0.55, 0.42, 0.3]), part(false, 1.0, h - 0.2, 0, 2.2, 0.2, 0.7, G), part(false, -1.0, h - 0.2, 0, 2.2, 0.2, 0.7, G),
      part(false, 0, h - 0.2, 1.0, 0.7, 0.2, 2.2, G), part(false, 0, h - 0.2, -1.0, 0.7, 0.2, 2.2, G)]);
  };
  for (let v = -760; v < 220; v += 18) if (r() < 0.6) palm(432 + r() * 4, v);
  for (let k = 0; k < 30; k++) palm(450 + r() * 370, -770 + r() * 990);
  // cars and horse carts in the village streets
  for (const s of CA_ST) {
    const P = s.pts;
    for (let i = 1; i < P.length; i++) {
      const a = P[i - 1], b = P[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nu = -(b[1] - a[1]) / L, nv = (b[0] - a[0]) / L, yaw = Math.atan2(b[0] - a[0], -(b[1] - a[1]) || 1e-6);
      for (let t = 6; t < L; t += 16) {
        if (r() > 0.18) continue;
        const sd = r() < 0.5 ? 1 : -1, q = at(a[0] + (b[0] - a[0]) * t / L + nu * sd * 1.5, a[1] + (b[1] - a[1]) * t / L + nv * sd * 1.5);
        if (free(q[0], q[1], 1.2)) car(q[0], q[1], yaw, r);
      }
    }
  }
}
function caLamps() {
  const F = CA, out = [];
  for (let v = -760; v < 220; v += 40) out.push([F.x(428), F.z(v)]);
  for (let u = 440; u < 820; u += 40) out.push([F.x(u), F.z(-458)]);
  for (let u = -140; u < 300; u += 45) out.push([F.x(u), F.z(147)]);
  return out.filter(p => p[0] > -99 && p[0] < 99 && p[1] > -99 && p[1] < 66);
}

// ---- dressing: the Sphinx's head and paws, the village's roofs ---------------------------------------------------------------
function caDeco(b, d) {
  const A = ARCH[b.key];
  if (b.key === 'CA_SPHINX') {
    const S = [1.1, 0.92, 0.66], hx = d.x0 + 3 * BS + 1;
    pp('box', [blockAt(b, 3, 1, 0), blockAt(b, 3, 1, 1)], hx + 0.4, BS * 2, b.cz, 1.4, 0.9, 2.6, S);        // the top of the headdress
    for (const s of [-1, 1]) pp('box', [blockAt(b, 3, 1, 0)], hx, BS + 0.2, b.cz + s * 1.5, 1.4, 2.2, 0.5, S);   // its lappets
    pp('box', [blockAt(b, 3, 1, 0)], hx + 1.05, BS + 1.0, b.cz, 0.15, 0.9, 1.0, [0.95, 0.78, 0.56]);             // the face
    for (const s of [-1, 1]) pp('box', [blockAt(b, 4, 0, s < 0 ? 0 : 1)], d.x0 + b.nx * BS + 1.6, 0, b.cz + s * 0.9, 3.4, 0.7, 0.8, S);   // the paws
    return true;
  }
  if (b.key.startsWith('CA_') && !(A && A.lot)) return true;
  if (A && A.house) {
    // a low wall round the roof, and on the unfinished ones the steel rods sticking up for the next floor
    pp('box', d.all, b.cx, d.top, b.cz, b.nx * BS - 0.1, 0.4, b.nz * BS - 0.1, [b.tint[0] * 0.85, b.tint[1] * 0.85, b.tint[2] * 0.85]);
    if (A.rebar) for (const [ix, iz] of [[0, 0], [b.nx - 1, 0], [0, b.nz - 1], [b.nx - 1, b.nz - 1]]) pp('box', [d.corner(ix, iz)], d.bx(ix) + (ix ? 0.8 : -0.8), d.top, d.bz(iz) + (iz ? 0.8 : -0.8), 0.06, 1.4, 0.06, [0.35, 0.3, 0.28]);
    if (d.h2 < 0.35) pp('box', [d.corner(0, 0)], d.bx(0), d.top + 0.4, d.bz(0), 0.9, 0.7, 0.9, [0.8, 0.8, 0.82]);   // a water tank
    return true;
  }
  return false;
}

cityWords('El Cairo', 'Cairo'); cityWords('la Gran Pirámide de Keops', 'the Great Pyramid of Khufu'); cityWords('la pirámide de Kefrén', 'the Pyramid of Khafre');
cityWords('la pirámide de Micerino', 'the Pyramid of Menkaure'); cityWords('la Esfinge', 'the Sphinx'); cityWords('una pirámide de las reinas', "a queens' pyramid");
cityWords('el templo del valle', 'the Valley Temple'); cityWords('el templo de Kefrén', 'the temple of Khafre'); cityWords('una mastaba', 'a mastaba');
THEMES.cairo = {
  key: 'cairo', name: 'EL CAIRO', short: 'EL CAIRO', label: ['El Cairo', 'Cairo'], line: ['Las pirámides de Guiza y la Esfinge', 'The pyramids of Giza and the Sphinx'],
  goalBlocks: 1900,   // the blocks that count as 100%: set so every city takes about the same time (city.js goalTotal)
  items: caItems, paint: caPaint, street: caStreet, lamps: caLamps, deco: caDeco,
  itemK: { car: 0.38, tree: 0.65, bench: 0.48, light: 0.48, hydrant: 0.48, stop: 0.5, stat: 0.78, lamp: 0.44 },
  fuel: [[760, -740], [780, -740], [760, -720], [780, -720]].map(p => [CA.x(p[0]), CA.z(p[1])]),
  spawns: [[96, CA.z(150)], [96, CA.z(-470)], [96, CA.z(-300)], [-96, CA.z(-700)], [CA.x(0), 60], [CA.x(600), -94]],
  cars: [[1.25, 1.25, 1.26], [1.25, 1.25, 1.26], [0.14, 0.14, 0.16], [0.6, 0.62, 0.66], [0.7, 0.2, 0.18], [0.85, 0.78, 0.6]],
  skyHide: () => true,
  bounds: [-96, 96, -94, 62],
  tint(b) {
    const A = ARCH[b.key];
    if (A && A.paintAll) return { c: A.paintAll };
    if (A && A.col) return { c: A.plain ? [A.col[0], A.col[1], A.col[2], 1] : A.col, plain: !!A.plain };
    return null;
  },
  backdrop(g) { caBackdrop(g); },
};
REAL_CITIES.push({ key: 'cairo', num: 2560 });   // about the year, before our era, when the Great Pyramid was finished
SECRET_CITIES[2560] = 'cairo';

// the desert to the west and south in low dunes; to the east, Giza and Cairo beyond the village, and on the skyline the
// Cairo Tower and the towers along the Nile, each in its true direction from the Great Pyramid
function caBackdrop(g) {
  const F = CA, spots = [];
  for (let u = 840; u < 2400; u += 40) for (let v = -1600; v < 1400; v += 40) {
    const h = mh(Math.round(u), Math.round(v)); if (h < 0.12) continue;
    const x = F.x(u), z = F.z(v);
    spots.push({ x, z, w: (24 + h * 10) * F.S, d: (24 + mh(Math.round(v), Math.round(u)) * 10) * F.S, h: (2 + h * 4) * BS * 0.9, t: h });
  }
  for (let u = -100; u < 840; u += 44) for (let v = 300; v < 1500; v += 44) {
    if (u < 300 && v < 600) continue;
    const h = mh(Math.round(u * 3), Math.round(v)); if (h < 0.2) continue;
    spots.push({ x: F.x(u), z: F.z(v), w: (22 + h * 10) * F.S, d: 26 * F.S, h: (2 + h * 4) * BS * 0.9, t: h });
  }
  const geo = makeBox(1, 1, 1, 2); geo.translate(0, 0.5, 0);
  const m = makeInstanced(geo, ps1Mat({ mat: 2, base: [1, 1, 1], texel: 8, tintAttr: true }), spots.length, { tint: true });
  const t = m.geometry.attributes.aTint.array;
  spots.forEach((p, i) => {
    _sm.compose(_sp.set(p.x, 0, p.z), _sq.identity(), _ss.set(p.w, p.h, p.d)); m.setMatrixAt(i, _sm);
    const c = CA_BRICK[Math.floor(p.t * 97) % CA_BRICK.length];
    t[i * 4] = c[0] * 0.9; t[i * 4 + 1] = c[1] * 0.9; t[i * 4 + 2] = c[2] * 0.9; t[i * 4 + 3] = -(0.05 + 0.4 * p.t);
  });
  m.count = spots.length; m.instanceMatrix.needsUpdate = true; m.geometry.attributes.aTint.needsUpdate = true; g.add(m);
  // the dunes of the Western Desert
  for (let k = 0; k < 10; k++) farCone(g, F.x(-1100 - (k % 3) * 200) , F.z(-1400 + k * 300), 90 + (k % 4) * 20, 10 + (k % 3) * 6, [1.15, 0.98, 0.7], 0, 16);
  for (let k = 0; k < 8; k++) farCone(g, F.x(-800 + k * 260), F.z(-1500 - (k % 2) * 200), 90, 9 + (k % 3) * 5, [1.15, 0.98, 0.7], 0, 16);
  // the Cairo Tower, 187 m, 12.5 km to the north-east, and the towers along the Nile around it
  const k = 520 / (12500 * F.S) * 1.6, s = F.S * k, d = Math.hypot(9600, 8000), ex = 9600 / d, ny = 8000 / d, x = F.x(ex * 520 / F.S * 0.13 / 0.13), z = F.z(ny * 520 / F.S * 0.13 / 0.13);
  const W = ps1Mat({ mat: 0, base: [1.1, 1.08, 1.0], texel: 8, fogMax: 0.55 });
  g.add(meshAt(makeBox(14 * s, 187 * s, 14 * s, 2), W, x, 93 * s, z));
  g.add(meshAt(makeBox(24 * s, 14 * s, 24 * s, 2), W, x, 175 * s, z));
  for (const [dx, h] of [[-30, 140], [25, 150], [-55, 110], [50, 120]]) g.add(meshAt(makeBox(18 * s * 3, h * s, 18 * s * 3, 2), W, x + dx, h * s / 2, z + dx * 0.3));
}
