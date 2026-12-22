'use strict';
// Rio de Janeiro: Copacabana round the Copacabana Palace (-22.9671, -43.1785), in metres: u along the beach towards Leme
// (45° east of north) and v inland, away from the sea, from the building line of the avenida Atlântica. Drawn by hand:
// the avenida Atlântica with its two carriageways and its promenade in Roberto Burle Marx's black and white waves, the
// sand, the sea, the avenida Nossa Senhora de Copacabana and the streets behind it, and the hill at the back with its
// favela, follow the published plans and photographs of the neighbourhood, to within some tens of metres; the blocks of
// flats along them follow the pattern of Copacabana, not surveyed one by one. Sugarloaf Mountain (-22.9492, -43.1545)
// and Corcovado with Christ the Redeemer (-22.9519, -43.2105) stand in their true directions from the hotel.
// One unit is 6.25 m: a block of the game is 12.5 m, about four floors.

const RJ = realFrame(0.16, 0, 49.2);
const RJ_ST = [
  { pts: [[-700, -22], [700, -22]], half: 32 },                                   // the avenida Atlântica, from the building line to the promenade
  { pts: [[-700, 130], [700, 130]], half: 12 },                                   // the avenida Nossa Senhora de Copacabana
  { pts: [[-700, 245], [700, 245]], half: 9 },                                    // the street behind it
  { pts: [[-700, 345], [700, 345]], half: 8 },
  { pts: [[620, -60], [620, 700]], half: 20 },                                    // the avenida Princesa Isabel, the way to Botafogo
  ...[-560, -430, -300, -165, 75, 205, 340, 480].map(u => ({ pts: [[u, -60], [u + 6, 400]], half: 8 })),   // the cross streets, from the beach inland
];
const RJ_PALACE = [-50, 60, 10, 92];
const RJ_COLS = [[1.2, 1.14, 1.02], [1.1, 0.95, 0.78], [1.05, 0.88, 0.86], [0.92, 1.0, 1.06], [1.12, 1.08, 0.86], [0.98, 1.02, 0.94], [1.15, 1.15, 1.15], [0.86, 0.9, 0.96]];
const RJ_FAVELA = [[1.4, 0.6, 0.3], [0.4, 0.7, 1.3], [1.35, 1.2, 0.4], [0.5, 1.1, 0.5], [1.3, 0.5, 0.7], [1.2, 1.15, 1.05], [0.9, 0.5, 0.35]];
function rjReserved(u0, u1, v0, v1) {
  const r = RJ_PALACE; if (u1 > r[0] && u0 < r[1] && v1 > r[2] && v0 < r[3] + 40) return true;
  if (u1 > 500 && u0 < 565 && v1 > 186 && v0 < 236) return true;   // the filling station
  return v1 > 425;   // the hill
}

// ---- the landmarks: the Copacabana Palace, and the hill with its favela -------------------------------------------------------
function rjItems() {
  const F = RJ, out = [];
  const add = it => { if (it) out.push(it); };
  // the Copacabana Palace (1923): seven floors of white stone facing the sea, the higher middle with its terraces,
  // the annex tower behind
  add(lotItem(F, 'RJ_PALACE', RJ_PALACE[0], RJ_PALACE[1], RJ_PALACE[2], RJ_PALACE[3], 3, { mat: 2, name: 'el Copacabana Palace', mon: true, front: { ax: 'z', s: 1 },
    shape: (ix, iy, iz) => iy < 2 || (ix >= 3 && ix <= 5 && iz >= 2) ? 2 : 0, paint: () => [1.24, 1.22, 1.16, 1] }));
  add(lotItem(F, 'RJ_ANEXO', -30, 20, 95, 128, 5, { mat: 2, name: 'el anexo del Copacabana Palace', paint: () => [1.2, 1.18, 1.12, 1], front: { ax: 'z', s: 1 } }));
  // the hill behind the neighbourhood: rock and forest, its slopes covered with the small painted houses of the favela
  const hill = (key, u0, u1, v0, v1, peak) => {
    const it = lotItem(F, key, u0, u1, v0, v1, peak + 1, { mat: 2, name: 'el morro', front: { ax: 'z', s: 1 }, weight: 0.25 });
    if (!it) return;
    const A = it.a, H = (ix, iz) => {
      const a = (ix + 0.5) / A.nx - 0.5, c = (iz + 0.5) / A.nz;   // c: 0 far, 1 at the foot by the streets
      return Math.max(0, Math.round(peak * Math.min(1, 1.1 - c) * (1 - 2.4 * a * a) + mh(ix, iz) * 0.8));
    };
    A.shape = (ix, iy, iz) => { const h = H(ix, iz); if (iy < h) return 2; if (iy === h && h > 0 && h < peak - 1 && mh(ix * 3, iz * 7) < 0.7) return 2; return 0; };
    A.paint = (ix, iy, iz) => {
      const h = H(ix, iz);
      if (iy === h) { const c = RJ_FAVELA[Math.floor(mh(ix * 5, iz * 3) * RJ_FAVELA.length)]; return [c[0], c[1], c[2], 1]; }   // a house
      if (iy === h - 1) return h > peak - 2 ? [0.36, 0.56, 0.3] : [0.6, 0.56, 0.48];   // forest on the top, the cleared slope below the houses
      return [0.5, 0.48, 0.44];   // the granite
    };
    add(it);
  };
  hill('RJ_MORRO_A', -620, -140, 430, 600, 5);
  hill('RJ_MORRO_B', -60, 600, 430, 600, 6);
  // the blocks of flats of Copacabana: a wall of twelve to twenty floors on the avenida Atlântica, ten to sixteen behind it,
  // and eight to twelve on the streets up to the hill (a block of the game is about four floors)
  let k = 0;
  fillLots(F, add, () => 'RJL' + (k++), { u0: -620, u1: 620, v0: 0, v1: 400, streets: RJ_ST, reserved: rjReserved, maxA: 3, maxB: 3,
    zone: (u, v, h) => {
      const front = v < 60, floors = front ? 3 + Math.floor(h * 2.6) : v < 260 ? 3 + Math.floor(h * 1.8) : 2 + Math.floor(h * 2);
      return { floors, mat: 2, col: RJ_COLS[Math.floor(h * 43) % RJ_COLS.length], plain: true, flats: true };
    } });
  return out;
}

// ---- the ground: the sand, the waves of the promenade, the avenues --------------------------------------------------------------
function rjPaint(g) {
  const F = RJ, P = mapPen(F, g);
  const ASPH = '#4a4a50', PAVE = '#d2ccbe';
  g.fillStyle = '#a8a094'; g.fillRect(-200, -202, 400, 280);
  for (const s of RJ_ST.slice(1)) { P.line(s.pts, s.half * 2, PAVE); P.line(s.pts, Math.max(4, s.half * 2 - 7), ASPH); }
  // the sand, from the promenade to the water
  P.rect(-2000, 2000, -54, -400, '#e8d6a6');
  P.rect(-2000, 2000, -150, -400, '#d9c48f');   // the wet sand by the water
  // the avenida Atlântica: the pavement in waves along the buildings, the two carriageways with the planted median, the promenade
  P.rect(-2000, 2000, 10, 0, '#e9e5dc');
  P.rect(-2000, 2000, 0, -18, ASPH); P.rect(-2000, 2000, -18, -24, '#7e9a6a'); P.rect(-2000, 2000, -24, -42, ASPH);
  P.rect(-2000, 2000, -42, -54, '#ece8de');
  for (const d of [-6, -12, -30, -36]) P.line([[-2000, d], [2000, d]], 0.3, '#e6e4dc', [3, 5]);
  // the black waves of the promenade: Burle Marx's mosaic of black and white stones
  g.strokeStyle = '#2a2a2e'; g.lineWidth = 1.2 * F.S * 2;
  for (const band of [[-48, 2.2], [5, 1.6]]) {
    g.beginPath();
    for (let u = -800; u <= 800; u += 2) { const v = band[0] + Math.sin(u / 7) * band[1]; const x = F.x(u), z = F.z(v); u === -800 ? g.moveTo(x, z) : g.lineTo(x, z); }
    g.stroke();
  }
  // the pool behind the Copacabana Palace
  P.rect(0, 40, 70, 88, '#5aa7c8');
  P.rect(505, 560, 190, 232, '#b9b2a4');   // the filling station by the avenida Princesa Isabel
}

// ---- the life of the beach and the street: palms, umbrellas, kiosks, lifeguard towers, volleyball nets, the traffic ---------------
function rjStreet(H) {
  const F = RJ, { r, free, car, addItem, part, trafficLight } = H;
  const at = (u, v) => [F.x(u), F.z(v)];
  const palm = (u, v) => {
    const q = at(u, v); if (!free(q[0], q[1], 1.0)) return;
    const h = 4 + r() * 1.5, G = [0.3, 0.62, 0.3];
    addItem('tree', q[0], q[1], r() * 6.28, 1.0, [part(false, 0, 0, 0, 0.35, h, 0.35, [0.6, 0.48, 0.34]), part(false, 1.0, h - 0.2, 0, 2.2, 0.2, 0.7, G), part(false, -1.0, h - 0.2, 0, 2.2, 0.2, 0.7, G),
      part(false, 0, h - 0.2, 1.0, 0.7, 0.2, 2.2, G), part(false, 0, h - 0.2, -1.0, 0.7, 0.2, 2.2, G), part(false, 0, h, 0, 0.6, 0.4, 0.6, [0.5, 0.42, 0.28])]);
  };
  // palms along the promenade and the median of the avenida Atlântica
  for (let u = -620; u < 640; u += 15) { palm(u + r() * 4, -51); if (r() < 0.5) palm(u + 7, -21); }
  // the kiosks on the promenade and the lifeguard towers on the sand
  for (let u = -560; u < 620; u += 160) {
    let q = at(u, -58);
    if (free(q[0], q[1], 1.4)) addItem('stop', q[0], q[1], 0, 1.4, [part(false, 0, 0, 0, 2.4, 2.2, 2.4, [1.2, 1.2, 1.18]), part(false, 0, 2.2, 0, 3.4, 0.3, 3.4, [0.9, 0.4, 0.25]), part(false, 0, 1.2, 1.25, 2.2, 0.8, 0.1, [0.3, 0.45, 0.6])]);
    q = at(u + 80, -120);
    if (free(q[0], q[1], 1.2)) addItem('stop', q[0], q[1], 0, 1.2, [part(false, -0.8, 0, -0.8, 0.2, 2.4, 0.2, [0.9, 0.9, 0.9]), part(false, 0.8, 0, -0.8, 0.2, 2.4, 0.2, [0.9, 0.9, 0.9]), part(false, -0.8, 0, 0.8, 0.2, 2.4, 0.2, [0.9, 0.9, 0.9]), part(false, 0.8, 0, 0.8, 0.2, 2.4, 0.2, [0.9, 0.9, 0.9]),
      part(false, 0, 2.4, 0, 2.0, 1.2, 2.0, [1.3, 0.35, 0.25]), part(false, 0, 3.6, 0, 2.3, 0.2, 2.3, [1.25, 1.2, 1.1])]);
  }
  // umbrellas in every colour, volleyball nets
  const UMB = [[1.4, 0.4, 0.3], [1.4, 1.2, 0.3], [0.3, 0.7, 1.3], [0.4, 1.2, 0.5], [1.3, 0.5, 1.0], [1.3, 1.3, 1.3]];
  for (let k = 0; k < 70; k++) {
    const q = at(-620 + r() * 1240, -70 - r() * 70); if (!free(q[0], q[1], 0.9)) continue;
    addItem('stop', q[0], q[1], 0, 0.8, [part(false, 0, 0, 0, 0.1, 1.8, 0.1, [0.9, 0.9, 0.9]), part(true, 0, 1.6, 0, 2.2, 0.6, 2.2, UMB[k % UMB.length])]);
  }
  for (let u = -520; u < 600; u += 230) {
    const q = at(u, -100); if (!free(q[0], q[1], 1.6)) continue;
    addItem('stop', q[0], q[1], 0, 1.6, [part(false, -2, 0, 0, 0.15, 2.4, 0.15, [0.9, 0.9, 0.9]), part(false, 2, 0, 0, 0.15, 2.4, 0.15, [0.9, 0.9, 0.9]), part(false, 0, 1.6, 0, 4.0, 0.8, 0.05, [1.2, 1.2, 1.2])]);
  }
  // trees along the cross streets and Nossa Senhora de Copacabana
  for (let u = -620; u < 620; u += 14) for (const v of [120, 140]) { const q = at(u, v); if (r() < 0.35 && free(q[0], q[1], 1.1)) H.tree(q[0], q[1], false); }
  // parked cars, and the traffic on the avenida Atlântica: yellow taxis, white cars, buses
  for (const s of RJ_ST.slice(1)) {
    const P = s.pts;
    for (let i = 1; i < P.length; i++) {
      const a = P[i - 1], b = P[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nu = -(b[1] - a[1]) / L, nv = (b[0] - a[0]) / L, yaw = Math.atan2(b[0] - a[0], -(b[1] - a[1]) || 1e-6);
      for (let t = 6; t < L; t += 12) {
        if (r() > 0.25) continue;
        const sd = r() < 0.5 ? 1 : -1, off = Math.max(1.6, s.half - 6), q = at(a[0] + (b[0] - a[0]) * t / L + nu * sd * off, a[1] + (b[1] - a[1]) * t / L + nv * sd * off);
        if (free(q[0], q[1], 1.2)) car(q[0], q[1], yaw, r);
      }
    }
  }
  for (let k = 0; k < 14; k++) {
    const lane = k % 2 ? -9 : -33, dir = k % 2 ? 1 : -1, q = at(-620 + r() * 1240, lane);
    if (!free(q[0], q[1], 1.6)) continue;
    const it = car(q[0], q[1], dir > 0 ? Math.PI / 2 : -Math.PI / 2, r);
    if (it) { it.move = { alongX: true, dir, lane: q[1], sp: 7 + r() * 5, honk: 0 }; ST.movers.push(it); }
  }
  for (const u of [-430, -165, 205, 480]) { const q = at(u + 10, 8); if (free(q[0], q[1], 0.6)) trafficLight(q[0], q[1], 0, r()); }
}
function rjLamps() {
  const F = RJ, out = [];
  for (let u = -620; u < 640; u += 30) { out.push([F.x(u), F.z(-21)]); out.push([F.x(u + 15), F.z(-50)]); }
  for (let u = -620; u < 640; u += 40) out.push([F.x(u), F.z(120)]);
  return out.filter(p => p[0] > -99 && p[0] < 99 && p[1] > -99 && p[1] < 70);
}

// ---- dressing the buildings: the balconies of the flats, the Palace's terraces and flags ---------------------------------------------
function rjDeco(b, d) {
  const A = ARCH[b.key], top = iy => floorBlocks(b, iy);
  if (b.key === 'RJ_PALACE') {
    pp('box', top(2), b.cx + 1, d.top, b.cz, 8.4, 0.5, 6, [1.2, 1.18, 1.1]);
    for (const dx of [-6, 0, 6]) pp('box', top(1), b.cx + dx, 4, d.z0 + b.nz * BS + 0.1, 0.1, 1.6, 0.1, [1.3, 1.3, 1.3]);
    pp('box', top(1), b.cx, 4.6, d.z0 + b.nz * BS + 0.4, b.nx * BS - 2, 0.2, 0.8, [0.9, 0.86, 0.8]);   // the long balcony over the entrance
    return true;
  }
  if (b.key.startsWith('RJ_MORRO')) return true;
  if (A && A.flats) {
    // the balconies on the front, a band on each floor, and the water tanks and machine rooms on the roof
    const f = A.front;
    if (f.ax === 'z') for (let iy = 1; iy < b.ny; iy++) pp('box', d.all, b.cx, iy * BS + 0.1, f.s > 0 ? d.z0 + b.nz * BS + 0.35 : d.z0 - 0.35, b.nx * BS - 0.4, 0.15, 0.7, [1.18, 1.18, 1.16]);
    if (d.h1 < 0.5) pp('box', [d.corner(0, 0)], d.bx(0), d.top, d.bz(0), 1.4, 1.0, 1.4, [0.85, 0.84, 0.8]);
    return true;
  }
  return false;
}

cityWords('Río de Janeiro', 'Rio de Janeiro'); cityWords('el Copacabana Palace', 'the Copacabana Palace'); cityWords('el morro', 'the hill');
cityWords('el anexo del Copacabana Palace', 'the annex of the Copacabana Palace');
THEMES.rio = {
  key: 'rio', name: 'RÍO DE JANEIRO', short: 'RÍO', label: ['Río de Janeiro', 'Rio de Janeiro'], line: ['Copacabana, la playa y el morro', 'Copacabana, the beach and the hill'],
  goalBlocks: 3000,   // the blocks that count as 100%: set so every city takes about the same time (city.js goalTotal)
  items: rjItems, paint: rjPaint, street: rjStreet, lamps: rjLamps, deco: rjDeco,
  itemK: { car: 0.45, tree: 0.75, bench: 0.55, light: 0.55, hydrant: 0.55, stop: 0.6, stat: 0.9, lamp: 0.5 },
  fuel: [[515, 200], [515, 220], [545, 200], [545, 220]].map(p => [RJ.x(p[0]), RJ.z(p[1])]),
  spawns: [[-96, RJ.z(-33)], [96, RJ.z(-9)], [-96, RJ.z(130)], [96, RJ.z(130)], [RJ.x(620), -94], [-96, RJ.z(245)]],
  cars: [[1.45, 1.2, 0.25], [1.45, 1.2, 0.25], [1.25, 1.25, 1.28], [0.6, 0.62, 0.66], [0.14, 0.14, 0.16], [0.75, 0.2, 0.18]],
  skyHide: () => true,
  bounds: [-96, 96, -94, 96],   // the monster can walk into the sea
  mapZ: 78,   // the map runs on to the water's edge: the sand of the beach
  tint(b) {
    const A = ARCH[b.key];
    if (A && A.paintAll) return { c: A.paintAll };
    if (A && A.col) return { c: A.plain ? [A.col[0], A.col[1], A.col[2], 1] : A.col, plain: !!A.plain };
    return null;
  },
  backdrop(g) { rjBackdrop(g); },
};
REAL_CITIES.push({ key: 'rio', num: 1565 });   // the year the city was founded
SECRET_CITIES[1565] = 'rio';

// what is seen from Copacabana: the rest of the beach and its flats both ways, the hills behind, Sugarloaf Mountain and
// the Morro da Urca at the end of the beach, and Corcovado with Christ the Redeemer inland, each in its true direction
function rjBackdrop(g) {
  const F = RJ, spots = [];
  const uv = (e, n) => [0.707 * (e + n), 0.707 * (n - e)];
  for (const side of [-1, 1]) for (let u = 640; u < 1700; u += 26) for (let v = 10; v < 420; v += 30) {
    const h = mh(Math.round(u * side), Math.round(v)); if (h < 0.1) continue;
    spots.push({ x: F.x(side * u), z: F.z(v), w: 20 * F.S, d: 22 * F.S, h: (v < 60 ? 3 + h * 2 : 2 + h * 2) * BS, t: h });
  }
  const geo = makeBox(1, 1, 1, 2); geo.translate(0, 0.5, 0);
  const m = makeInstanced(geo, ps1Mat({ mat: 2, base: [1, 1, 1], texel: 8, tintAttr: true }), spots.length, { tint: true });
  const t = m.geometry.attributes.aTint.array;
  spots.forEach((p, i) => {
    _sm.compose(_sp.set(p.x, 0, p.z), _sq.identity(), _ss.set(p.w, p.h, p.d)); m.setMatrixAt(i, _sm);
    const c = RJ_COLS[Math.floor(p.t * 97) % RJ_COLS.length];
    t[i * 4] = c[0] * 0.9; t[i * 4 + 1] = c[1] * 0.9; t[i * 4 + 2] = c[2] * 0.9; t[i * 4 + 3] = -(0.05 + 0.4 * p.t);
  });
  m.count = spots.length; m.instanceMatrix.needsUpdate = true; m.geometry.attributes.aTint.needsUpdate = true; g.add(m);
  const place = (e, n, dist) => { const q = uv(e, n), L = Math.hypot(q[0], q[1]), dd = Math.min(dist, L); return { x: F.x(q[0] / L * dd), z: F.z(q[1] / L * dd), k: dd / L }; };
  const GREEN = [0.36, 0.5, 0.32], ROCK = [0.52, 0.52, 0.5];
  // the hills right behind the neighbourhood
  for (let k = 0; k < 7; k++) farCone(g, F.x(-900 + k * 300), F.z(1250 + (k % 2) * 200), 85 + (k % 3) * 14, 42 + (k % 2) * 22, GREEN, 0, 18);
  // Sugarloaf (396 m) and the Morro da Urca, 3 km on at the end of the beach
  let p = place(2460, 1990, 700), s = F.S * p.k * 1.6;
  farCone(g, p.x, p.z, 150 * s, 396 * s, ROCK, 0, 18);
  p = place(1900, 1900, 640); s = F.S * p.k * 1.6;
  farCone(g, p.x, p.z, 240 * s, 220 * s, GREEN, 0, 16);
  // the Morro do Leme, closing the beach
  p = place(1280, 345, 1150); farCone(g, p.x, p.z, 45, 30, GREEN, 0, 16);
  // Corcovado (704 m) and Christ the Redeemer (30 m, arms 28 m) on its top, 3.7 km inland
  p = place(-3280, 1690, 640); s = F.S * p.k * 1.6;
  farCone(g, p.x, p.z, 420 * s, 704 * s, GREEN, 0, 18);
  const W = ps1Mat({ mat: 0, base: [1.45, 1.43, 1.38], texel: 8, fogMax: 0.5 }), top = 704 * s;
  g.add(meshAt(makeBox(8 * s, 38 * s, 8 * s, 2), W, p.x, top + 19 * s - 1, p.z));
  g.add(meshAt(makeBox(28 * s, 5 * s, 4 * s, 2), W, p.x, top + 30 * s - 1, p.z));
}
