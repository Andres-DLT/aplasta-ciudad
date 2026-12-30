'use strict';
// The life of the streets: trees on the kerbs and in the parks round the city, parked cars and a few that drive
// (and turn back when they see the monster), traffic lights, fire hydrants that burst into a fountain, bus stops,
// benches, the fountain in the plaza, and the skyline of the rest of the city beyond the parks.
// All of it can be trampled, punched, burnt or blown away, and it gives a few points.
// Two instanced meshes draw every piece (boxes and cones), each piece with its own size, place and tint.

const ST = { items: [], movers: [], box: null, cone: null, nb: 0, nc: 0, ready: false, dirty: false, spray: [] };
const ST_MAX = { box: 2400, cone: 260 };
const ROAD_X = [-60, -36, -12, 12, 36, 60];   // roads running north-south, at these x
const ROAD_Z = [-36, -12, 12, 36, 60];        // roads running east-west, at these z
const CAR_TINTS = [[0.85, 0.18, 0.15], [0.20, 0.40, 0.85], [0.92, 0.85, 0.80], [0.18, 0.18, 0.22], [0.95, 0.75, 0.15], [0.30, 0.62, 0.35], [0.62, 0.64, 0.70]];
const LEAF = [[0.24, 0.52, 0.22], [0.30, 0.58, 0.25], [0.20, 0.44, 0.24], [0.42, 0.56, 0.20]];

function initStreet(scene) {
  const mat = () => ps1Mat({ mat: 0, base: [1, 1, 1], texel: 8, tintAttr: true });
  const geo = makeBoxIdx(1, 1, 1, 1); geo.translate(0, 0.5, 0);   // standing on y = 0
  ST.box = makeInstanced(geo, mat(), ST_MAX.box, { tint: true }); ST.box.count = 0; scene.add(ST.box);
  ST.cone = makeInstanced(makePyramid(1, 1, 1), mat(), ST_MAX.cone, { tint: true }); ST.cone.count = 0; scene.add(ST.cone);
  buildSkyline(scene);
  buildFountain(scene);
  ST.ready = true;
}

// ---- the rest of the city, far off: blocks with lit windows beyond the parks, out of the monster's reach --------------
function buildSkyline(scene) {
  const spots = [];
  let s = 991;
  const r = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  for (let px = -168; px <= 168; px += 24) for (let pz = -168; pz <= 72; pz += 24) {
    const ring = Math.abs(px) <= 72 && pz >= -48;          // the city itself and its ring of parks
    if (ring || Math.hypot(px, pz + 20) > 210) continue;
    const n = 1 + Math.floor(r() * 3), far = Math.max(Math.abs(px) - 72, -48 - pz);
    for (let k = 0; k < n; k++) {
      const w = 5 + r() * 7, d = 5 + r() * 7, h = 6 + r() * (12 + far * 0.35) + (r() < 0.12 ? 22 : 0);
      spots.push({ x: px + (r() - 0.5) * (16 - w), z: pz + (r() - 0.5) * (16 - d), w, d, h, glass: r() < 0.45, t: r() });
    }
  }
  const make = (glass) => {
    const list = spots.filter(p => p.glass === glass);
    const geo = makeBox(1, 1, 1, 2); geo.translate(0, 0.5, 0);
    const m = makeInstanced(geo, ps1Mat({ mat: glass ? 3 : 2, base: glass ? [1, 1, 1] : [0.80, 0.32, 0.25], texel: 8, tintAttr: true }), list.length, { tint: true });
    const t = m.geometry.attributes.aTint.array;
    list.forEach((p, i) => {
      _sm.compose(_sp.set(p.x, 0, p.z), _sq.identity(), _ss.set(p.w, p.h, p.d)); m.setMatrixAt(i, _sm);
      const pal = glass ? GLASS_TINTS : BRICK_TINTS, c = pal[Math.floor(p.t * pal.length)];
      t[i * 4] = c[0] * 0.8; t[i * 4 + 1] = c[1] * 0.8; t[i * 4 + 2] = c[2] * 0.85; t[i * 4 + 3] = p.t;
    });
    m.count = list.length; m.instanceMatrix.needsUpdate = true; m.geometry.attributes.aTint.needsUpdate = true;
    scene.add(m);
    ST.sky.push({ m, list, glass });
  };
  ST.sky = [];
  make(true); make(false);
  ST.skyTops = spots.filter(p => p.h > 26).map(p => [p.x, p.h + 0.5, p.z]);   // red lights on the tallest
}
// the plaza's fountain: a stone basin, a column, a bowl; the water is sprites (syncStreet)
function buildFountain(scene) {
  const stone = ps1Mat({ mat: 0, base: [0.78, 0.74, 0.68], texel: 8 }), water = ps1Mat({ mat: 7, base: [1, 1, 1], texel: 8 });
  const g = new THREE.Group();
  g.add(meshAt(makeBox(7, 0.9, 7, 2), stone, 0, 0.45, 0));
  g.add(meshAt(makeBox(6, 0.2, 6, 2), water, 0, 0.8, 0));
  g.add(meshAt(makeBox(0.9, 2.6, 0.9, 2), stone, 0, 1.3, 0));
  g.add(meshAt(makeBox(2.6, 0.4, 2.6, 2), stone, 0, 2.7, 0));
  g.position.set(0, 0, 0); scene.add(g);
  ST.fountain = g;
}

// ---- pieces: each street thing is a few boxes and cones that move together ---------------------------------------
const _sm = new THREE.Matrix4(), _sp = new THREE.Vector3(), _sq = new THREE.Quaternion(), _ss = new THREE.Vector3(), _se = new THREE.Euler();
const _pm2 = new THREE.Matrix4(), _pr = new THREE.Matrix4();
function part(cone, x, y, z, w, h, d, tint) { return { cone, x, y, z, w, h, d, tint, slot: -1 }; }
function addItem(kind, x, z, yaw, r, parts, o) {
  const K = CITY.T && CITY.T.itemK, k = !K || kind === 'mon' ? 1 : typeof K === 'object' ? K[kind] || 1 : K;   // a real map's trees, cars and benches, to its own scale (cities.js)
  if (k !== 1) { r *= k; for (const p of parts) { p.x *= k; p.y *= k; p.z *= k; p.w *= k; p.h *= k; p.d *= k; } }
  const it = Object.assign({ kind, x, z, yaw, r, parts, st: 'ok', t: 0, fall: 0, fx: 0, fz: 0, squash: 1, burnt: 0 }, o || {});
  for (const p of parts) {
    if (p.cone) { if (ST.nc >= ST_MAX.cone) return null; p.slot = ST.nc++; }
    else { if (ST.nb >= ST_MAX.box) return null; p.slot = ST.nb++; }
  }
  ST.items.push(it);
  return it;
}
function writeItem(it) {
  // the whole piece: turned to its heading, tipped over by `fall` toward (fx, fz), squashed by `squash`
  _se.set(0, it.yaw, 0); _sq.setFromEuler(_se);
  _sm.compose(_sp.set(it.x, it.y || 0, it.z), _sq, _ss.set(1, it.squash, 1));
  if (it.fall) {
    const ax = new THREE.Vector3(it.fz, 0, -it.fx).normalize();
    _pr.makeRotationAxis(ax, it.fall);
    _sm.premultiply(_pm2.makeTranslation(-it.x, -(it.y || 0), -it.z)).premultiply(_pr).premultiply(_pm2.makeTranslation(it.x, it.y || 0, it.z));
  }
  const dark = it.burnt ? 1 - 0.7 * it.burnt : 1;
  for (const p of it.parts) {
    const mesh = p.cone ? ST.cone : ST.box;
    if (it.st === 'gone') _pm2.makeScale(0, 0, 0);
    else { _pm2.compose(_sp.set(p.x, p.y, p.z), _sq.identity(), _ss.set(p.w, p.h, p.d)); _pm2.premultiply(_sm); }
    mesh.setMatrixAt(p.slot, _pm2);
    const t = mesh.geometry.attributes.aTint.array, k = p.slot * 4;
    t[k] = p.tint[0] * dark; t[k + 1] = p.tint[1] * dark; t[k + 2] = p.tint[2] * dark; t[k + 3] = 0.5;
  }
  ST.dirty = true;
}

// ---- what goes where: the same city number always gets the same streets -------------------------------------------
// a real city (cities.js) paints the far skyline its own colours, and may add what is seen beyond it (volcanoes, a mountain)
function themeSkyline() {
  const T = CITY.T || {};
  if (ST.skyTheme === CITY.theme) return;
  ST.skyTheme = CITY.theme;
  for (const S of ST.sky) {
    const t = S.m.geometry.attributes.aTint.array;
    const k = T.skyH || 1;   // how tall the rest of the city stands
    S.list.forEach((p, i) => {
      const hide = T.skyHide && T.skyHide(p.x, p.z);   // a real map keeps its own buildings there
      _sm.compose(_sp.set(p.x, 0, p.z), _sq.identity(), _ss.set(hide ? 0 : p.w, hide ? 0 : p.h * k, hide ? 0 : p.d)); S.m.setMatrixAt(i, _sm);
      const pal = (S.glass ? T.skyGlass : T.skyWall) || (S.glass ? GLASS_TINTS : BRICK_TINTS), c = pal[Math.floor(p.t * pal.length)];
      t[i * 4] = c[0] * 0.8; t[i * 4 + 1] = c[1] * 0.8; t[i * 4 + 2] = c[2] * 0.85; t[i * 4 + 3] = (S.glass || !T.skyWall) ? p.t : -(0.05 + 0.4 * p.t);
    });
    S.m.geometry.attributes.aTint.needsUpdate = true; S.m.instanceMatrix.needsUpdate = true;
  }
  ST.skyK = T.skyH || 1;
  if (typeof cityBackdrop === 'function') cityBackdrop();
}
function resetStreet() {
  if (!ST.ready) return;
  themeSkyline();
  ST.items.length = 0; ST.movers.length = 0; ST.spray.length = 0; ST.nb = 0; ST.nc = 0; if (ST.swept) ST.swept.length = 0;   // agua.js: what was afloat
  let s = (CITY.num * 2654435761) | 0;
  const r = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const free = (x, z, rad) => !blockedAt(x, z, rad) && !LAMPS.list.some(l => Math.hypot(l.x - x, l.z - z) < 2.2) && !ST.items.some(i => Math.hypot(i.x - x, i.z - z) < i.r + rad + 0.6)
    && !CITY.fuel.some(f => Math.hypot(f.x - x, f.z - z) < FUEL_R + rad + 1);
  const tree = (x, z, park) => {
    const c = LEAF[Math.floor(r() * LEAF.length)], h = park ? 1.6 + r() * 1.2 : 1.4 + r() * 0.6, k = park ? 1 + r() * 0.5 : 0.9 + r() * 0.3;
    const pine = park && r() < 0.5;
    const parts = [part(false, 0, 0, 0, 0.45, h, 0.45, [0.42, 0.30, 0.20])];
    if (pine) { parts.push(part(true, 0, h - 0.3, 0, 2.6 * k, 2.4 * k, 2.6 * k, c)); parts.push(part(true, 0, h + 1.3 * k, 0, 1.9 * k, 2.0 * k, 1.9 * k, c)); }
    else { parts.push(part(false, 0, h, 0, 2.4 * k, 1.8 * k, 2.4 * k, c)); parts.push(part(false, 0, h + 1.8 * k, 0, 1.5 * k, 0.9 * k, 1.5 * k, [c[0] * 1.15, c[1] * 1.15, c[2] * 1.1])); }
    return addItem('tree', x, z, r() * 6.28, 1.2, parts);
  };
  if (CITY.T && CITY.T.street) {   // a real map (cities.js) lays out its own street life, without the bay's plaza fountain
    if (ST.fountain) ST.fountain.visible = false;
    CITY.T.street({ r, free, tree, car, bench, hydrant, busStop, trafficLight, addItem, part }); stPolice();
    for (const it of ST.items) writeItem(it);
    ST.box.count = ST.nb; ST.cone.count = ST.nc;
    ST.box.geometry.attributes.aTint.needsUpdate = true; ST.cone.geometry.attributes.aTint.needsUpdate = true;
    return;
  }
  // the ring of parks round the city: trees, a path of benches
  for (let px = -72; px <= 72; px += 24) for (let pz = -48; pz <= 72; pz += 24) {
    if (!(Math.abs(px) === 72 || pz === -48)) continue;
    for (let k = 0; k < 7; k++) { const x = px + (r() - 0.5) * 13, z = pz + (r() - 0.5) * 13; if (Math.abs(l24(x)) > 1.8 && Math.abs(l24(z)) > 1.8 && free(x, z, 1.3)) tree(x, z, true); }
    if (r() < 0.6) { const x = px + (r() < 0.5 ? -2.6 : 2.6), z = pz + (r() - 0.5) * 8; if (free(x, z, 1)) bench(x, z, Math.PI / 2 * (x > px ? 1 : -1)); }
  }
  // the plaza: a ring of trees round the fountain, benches facing it
  // (a city with a monument in the middle, cities.js, has no fountain there: the trees ring the monument instead)
  const mid = !!(CITY.T && CITY.T.midMon);
  if (ST.fountain) ST.fountain.visible = !mid;
  for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283 + 0.39, rr = mid ? 7.4 : 6.3, x = Math.cos(a) * rr, z = Math.sin(a) * rr; if ((mid || Math.abs(x) > 1.8 && Math.abs(z) > 1.8) && free(x, z, 1.0)) tree(x, z, false); }
  if (!mid) for (const a of [0, 1.57, 3.14, 4.71]) bench(Math.cos(a) * 5.0, Math.sin(a) * 5.0, -a + Math.PI / 2);
  // the kerbs inside the city: trees and hydrants where there is room, a bus stop now and then
  for (let pz = -24; pz <= 48; pz += 24) for (let px = -48; px <= 48; px += 24) {
    if (px === 0 && pz === 0) continue;
    for (const side of [0, 1, 2, 3]) for (let u = -6; u <= 6; u += 4) {
      const off = 7.2, x = px + (side === 0 ? off : side === 1 ? -off : u), z = pz + (side === 2 ? off : side === 3 ? -off : u);
      const q = r();
      if (q < 0.34) { if (free(x, z, 1.4)) tree(x, z, false); }
      else if (q < 0.42) { if (free(x, z, 0.6)) hydrant(x, z); }
      else if (q < 0.47) { if (free(x, z, 1.6)) busStop(x, z, side < 2 ? (side === 0 ? -Math.PI / 2 : Math.PI / 2) : side === 2 ? Math.PI : 0); }
    }
  }
  // traffic lights at the crossings, on one corner each
  for (const x of ROAD_X) for (const z of ROAD_Z) {
    if (Math.abs(x) > 66 || z > 64) continue;
    const cx = x + (r() < 0.5 ? -4.6 : 4.6), cz = z + (r() < 0.5 ? -4.6 : 4.6);
    trafficLight(cx, cz, Math.atan2(x - cx, z - cz), r());
  }
  // parked cars along the kerbs, between the crossings
  for (const x of ROAD_X) for (let z = -44; z <= 66; z += 5.5) { if (Math.abs(l24(z)) < 7 && r() < 0.62) { const side = r() < 0.5 ? -1 : 1, cx = x + side * 2.6; if (free(cx, z, 1.2)) car(cx, z, r() < 0.5 ? 0 : Math.PI, r); } }
  for (const z of ROAD_Z) for (let x = -64; x <= 64; x += 5.5) { if (Math.abs(l24(x)) < 7 && r() < 0.62) { const side = r() < 0.5 ? -1 : 1, cz = z + side * 2.6; if (free(x, cz, 1.2)) car(x, cz, r() < 0.5 ? Math.PI / 2 : -Math.PI / 2, r); } }
  // a few cars on the move, in the lanes
  for (let k = 0; k < 12; k++) {
    const alongX = k % 2 === 0, dir = r() < 0.5 ? 1 : -1;
    const lane = alongX ? ROAD_Z[Math.floor(r() * ROAD_Z.length)] : ROAD_X[Math.floor(r() * ROAD_X.length)];
    const along = -60 + r() * 120, x = alongX ? along : lane - dir * 1.1, z = alongX ? lane + dir * 1.1 : Math.min(62, along);
    const it = car(x, z, alongX ? (dir > 0 ? Math.PI / 2 : -Math.PI / 2) : (dir > 0 ? 0 : Math.PI), r);
    if (it) { it.move = { alongX, dir, lane, sp: 8 + r() * 5, honk: 0 }; ST.movers.push(it); }
  }
  stPolice();
  for (const it of ST.items) writeItem(it);
  ST.box.count = ST.nb; ST.cone.count = ST.nc;
  ST.box.geometry.attributes.aTint.needsUpdate = true; ST.cone.geometry.attributes.aTint.needsUpdate = true;
}
// two of the cars on the move are on duty: a police car and an ambulance, with their lights and their siren (motores.js)
function stPolice() {
  const on = ST.movers.filter(it => it.kind === 'car' && it.parts.length < 6 && !(it.y > 0.5) && it.move.sp > 5 && !(CITY.T && CITY.T.wet && CITY.T.wet(it.x, it.z)));
  for (const [k, body, cabin, em] of [[1, [0.94, 0.95, 0.98], [0.10, 0.16, 0.42], 'policia'], [4, [0.98, 0.98, 0.97], [0.86, 0.16, 0.16], 'ambulancia']]) {
    const it = on[k % Math.max(1, on.length)]; if (!it || it.em) continue;
    it.em = em; it.move.sp *= 1.25; it.parts[1].tint = body; if (it.parts[2]) it.parts[2].tint = cabin;
  }
}
function l24(v) { return ((v + 12) % 24 + 24) % 24 - 12; }   // where a point sits inside its plot, from -12 to 12
function car(x, z, yaw, r) {
  const CT = (CITY.T && CITY.T.cars) || CAR_TINTS, c = CT[Math.floor(r() * CT.length)];
  const van = r() < 0.18;
  const parts = [part(false, 0, 0.2, 0, 1.8, 0.35, 3.8, [0.12, 0.12, 0.14]),                  // wheels
    part(false, 0, 0.5, 0, 1.9, 0.75, 4.0, c),                                                 // body
    part(false, 0, 1.25, van ? 0.1 : -0.2, 1.6, van ? 1.1 : 0.7, van ? 3.4 : 2.1, van ? c : [0.28, 0.40, 0.52])];   // cabin
  if (van) parts.push(part(false, 0, 1.3, 1.3, 1.62, 0.6, 0.9, [0.28, 0.40, 0.52]));
  return addItem('car', x, z, yaw, 1.6, parts, { tint: c });
}
function hydrant(x, z) { return addItem('hydrant', x, z, 0, 0.5, [part(false, 0, 0, 0, 0.5, 0.9, 0.5, [0.85, 0.15, 0.12]), part(false, 0, 0.9, 0, 0.65, 0.2, 0.65, [0.95, 0.85, 0.2])]); }
function bench(x, z, yaw) { return addItem('bench', x, z, yaw, 1.0, [part(false, 0, 0.4, 0, 2.2, 0.15, 0.7, [0.55, 0.36, 0.22]), part(false, 0, 0.55, -0.35, 2.2, 0.6, 0.12, [0.55, 0.36, 0.22]), part(false, -0.9, 0, 0, 0.15, 0.4, 0.6, [0.2, 0.2, 0.22]), part(false, 0.9, 0, 0, 0.15, 0.4, 0.6, [0.2, 0.2, 0.22])]); }
function busStop(x, z, yaw) {
  return addItem('stop', x, z, yaw, 1.6, [part(false, 0, 2.2, 0, 3.4, 0.15, 1.4, [0.3, 0.32, 0.36]), part(false, 0, 0, -0.6, 3.2, 2.2, 0.1, [0.45, 0.7, 0.85]),
    part(false, -1.6, 0, 0, 0.12, 2.2, 1.2, [0.3, 0.32, 0.36]), part(false, 1.6, 0, 0, 0.12, 2.2, 1.2, [0.3, 0.32, 0.36]), part(false, 0, 0.4, -0.3, 2.6, 0.15, 0.5, [0.55, 0.36, 0.22]),
    part(false, 1.3, 2.35, -0.6, 0.6, 0.5, 0.12, [0.95, 0.8, 0.2])]);
}
function trafficLight(x, z, yaw, ph) {
  return addItem('light', x, z, yaw, 0.6, [part(false, 0, 0, 0, 0.22, 4.4, 0.22, [0.2, 0.21, 0.24]), part(false, 0, 4.2, 0.9, 0.18, 0.18, 1.9, [0.2, 0.21, 0.24]), part(false, 0, 3.2, 1.8, 0.55, 1.4, 0.45, [0.15, 0.15, 0.17])], { ph });
}

// ---- breaking them -----------------------------------------------------------------------------------------------------
const ST_POINTS = { car: 40, tree: 5, light: 10, hydrant: 15, bench: 5, stop: 15 };
function knock(it, dx, dz, how) {
  if (it.st !== 'ok') return;
  const d = Math.hypot(dx, dz) || 1;
  it.fx = dx / d; it.fz = dz / d;
  if (it.move) it.move = null;
  if (it.kind === 'car') {
    geCar(it.x, it.z, it.fx, it.fz);   // gente.js: whoever was in it got out in time
    it.st = 'crushed'; it.t = 0; it.squash = 0.4; it.burnt = how === 'fire' || how === 'ray' ? 1 : 0.5;
    fxSparks(it.x, 1, it.z, 6, 9); for (let k = 0; k < 3; k++) puffDust(it.x, 0.8, it.z, 0.9);
    sfxAt('car', 0.8, it.x, it.z);
    if (HX.rule === 'coches' && how !== 'army') { it.boomT = 0.16; it.bomb = how !== 'boom'; }   // reglas.js: today they all blow up; the ones it steps on, big
    else if (it.boomT === undefined && (vrng() < 0.22 || how === 'fire' || how === 'ray')) it.boomT = 0.5 + vrng() * 0.6;   // some go up in flames
  } else if (it.kind === 'hydrant') {
    it.st = 'gone'; it.t = 0; ST.spray.push({ x: it.x, z: it.z, t: 5 });
    sfxAt('hydrant', 0.7, it.x, it.z);
  } else if (it.kind === 'mon') {   // a monument of a real city (cities.js): it topples, with its banner
    it.st = 'falling'; it.t = 0; it.burnt = how === 'fire' || how === 'ray' ? 0.6 : 0;
    for (let k = 0; k < 10; k++) fx('chip', it.x, (it.y || 0) + 3, it.z, vspread(6), vrand(3, 8), vspread(6), 1.0, 0.85, 0.8, 0.7, 0.6, 0.5);
    for (let k = 0; k < 3; k++) puffDust(it.x, (it.y || 0) + 1, it.z, 1.4);
    sfxAt('collapse', 0.9, it.x, it.z); G.shake = Math.max(G.shake, 0.7);
    if (it.name) showBanner('¡DERRIBASTE ' + it.name.toUpperCase() + '!', 3.0, '#ffd34a');
    if (it.name && how !== 'army' && typeof postalDown === 'function') postalDown(it.name);   // postales.js: its postcard
    if (how !== 'army') { furyGain(FURY_NEED); misGain('mon', 1, it); state.score += it.pts || 1500; addPopup(it.x, (it.y || 0) + 4, it.z, it.pts || 1500, 1); }
    writeItem(it); return;
  } else if (it.kind === 'tree' || it.kind === 'light') {
    it.st = 'falling'; it.t = 0; it.burnt = how === 'fire' || how === 'ray' ? 1 : 0;
    for (let k = 0; k < 4; k++) fx('chip', it.x, 2.5, it.z, vspread(4), vrand(2, 6), vspread(4), 0.8, 0.35, 0.3, 0.3, 0.55, 0.22);
    sfxAt('tree', 0.6, it.x, it.z);
  } else {
    it.st = 'gone';
    for (let k = 0; k < 4; k++) spawnPiece(it.x, 1, it.z, vspread(6), vrand(4, 9), vspread(6), vrand(0.4, 0.8), 0.45, 0.4, 0.38, 0);
    sfxAt('crash', 0.3, it.x, it.z);
  }
  if (how !== 'army') { if (it.kind === 'car') { misGain('coche'); sorCar(); } else if (it.kind === 'tree') misGain('arbol'); }   // misiones.js, sorpresas.js
  if (how !== 'army') { const v = ST_POINTS[it.kind] || 5; state.score += v; addPopup(it.x, 2, it.z, v, 1); }   // a few points, outside the combo
  writeItem(it);
}
// a blow on the ground at a point: everything in reach is thrown away from it
function streetHit(x, z, r, how) {
  if (!ST.ready) return;
  for (const it of ST.items) { if (it.st !== 'ok') continue; const dx = it.x - x, dz = it.z - z; if (dx * dx + dz * dz < (r + it.r) * (r + it.r)) knock(it, dx, dz, how); }
  sorHit((a, b, c) => (a - x) * (a - x) + (b - z) * (b - z) < (r + c) * (r + c), how);
}
function streetLine(sx, sz, ux, uz, L, W, how) {
  for (const it of ST.items) { if (it.st !== 'ok') continue; const vx = it.x - sx, vz = it.z - sz, t = vx * ux + vz * uz; if (t >= -2 && t <= L && Math.abs(vx * uz - vz * ux) <= W + it.r) knock(it, ux, uz, how); }
  sorHit((a, b, c) => { const vx = a - sx, vz = b - sz, t = vx * ux + vz * uz; return t >= -2 && t <= L && Math.abs(vx * uz - vz * ux) <= W + c; }, how);
}
function streetCone(test, dt) { // the special's cone: trees catch fire and fall, cars heat up and blow
  for (const it of ST.items) {
    if (it.st !== 'ok' || !test(it.x, 1.5, it.z, it.r)) continue;
    it.heat = (it.heat || 0) + dt;
    if (it.heat > (it.kind === 'car' ? 0.5 : 0.25)) knock(it, it.x - M.x, it.z - M.z, 'fire');
  }
  sorHit((a, b, c) => test(a, 3, b, c), 'fire', true);
}

// ---- one step --------------------------------------------------------------------------------------------------------
function updateStreet(dt) {
  if (!ST.ready) return;
  // the monster's feet, and the boss's, flatten whatever they walk over
  streetTrample();
  if (BOSS.b && BOSS.b.st === 'fight') streetHit(BOSS.b.x, BOSS.b.z, 3.5 * BOSS.b.K.scale, 'army');
  for (const t of ARMY.tanks) for (const it of ST.items) if (it.st === 'ok' && (it.kind === 'car' || it.kind === 'bench' || it.kind === 'hydrant') && Math.abs(it.x - t.x) < 2.6 && Math.abs(it.z - t.z) < 2.6) knock(it, it.x - t.x, it.z - t.z, 'army');
  for (const it of ST.items) {
    if (it.st === 'ok' && it.onB && it.onB.alive < it.onB.total) knock(it, it.fx0 || 1, it.fz0 || 0, 'crumble');   // its pedestal broke under it
    if (it.st === 'falling') {
      it.t += dt;
      it.fall = Math.min(Math.PI / 2 - 0.05, it.fall + dt * (1.5 + it.t * 9) * (it.kind === 'mon' ? 0.3 : 1));   // a tall monument goes over slowly
      if (it.fall >= Math.PI / 2 - 0.05 && !it.landed) {
        it.landed = true; puffDust(it.x + it.fx * 3, 0.5, it.z + it.fz * 3, 1.2);
        if (it.kind === 'mon') { const L = it.len || 6; for (let k = 1; k <= 4; k++) puffDust(it.x + it.fx * L * k / 4, 0.6, it.z + it.fz * L * k / 4, 1.6); G.shake = Math.max(G.shake, 0.6); sfxAt('collapse', 0.7, it.x + it.fx * L / 2, it.z + it.fz * L / 2); }
      }
      writeItem(it);
      if (it.t > 9 && it.kind !== 'mon') { it.st = 'gone'; writeItem(it); }   // a fallen monument stays where it fell
    } else if (it.st === 'crushed' && it.boomT !== undefined && it.boomT > 0) {
      it.boomT -= dt;
      if (vrng() < 0.4) fx('fire', it.x + vspread(0.8), 1.2, it.z + vspread(0.8), 0, vrand(2, 4), 0, 0.4, 0.9, 0.3);
      if (it.boomT <= 0) { it.burnt = 1; writeItem(it); boom(it.x, 1, it.z, it.bomb ? 6.6 : 3.2, 'boom', { dmg: it.bomb ? 2 : 1, monsterDamage: 0, shake: 0.3, soft: true }); }
    }
  }
  // the cars still on the move: down their lane, turning back when the monster is ahead, round again at the end
  for (const it of ST.movers) {
    if (!it.move || it.st !== 'ok') continue;
    const mv = it.move, ax = mv.alongX;
    const ahead = ax ? (M.x - it.x) * mv.dir : (M.z - it.z) * mv.dir, side = ax ? Math.abs(M.z - it.z) : Math.abs(M.x - it.x);
    if (ahead > 0 && ahead < 22 && side < 9 && state.t > 2) { // panic: a U-turn into the other lane
      mv.dir = -mv.dir; it.yaw += Math.PI;
      if (ax) it.z = mv.lane + mv.dir * 1.1; else it.x = mv.lane - mv.dir * 1.1;
      sfxAt('skid', 0.9, it.x, it.z);
      if (mv.honk <= 0) { sfxAt('honk', 1, it.x, it.z); mv.honk = 3; }
    }
    mv.honk -= dt;
    const sp = mv.sp * (ahead > 0 && ahead < 40 && side < 9 ? 1.6 : 1) * dt;
    const LB = CITY.T && CITY.T.bounds, X0 = LB ? LB[0] : -70, X1 = LB ? LB[1] : 70, Z0 = LB ? LB[2] : -46, Z1 = LB ? LB[3] + 4 : 66;   // a real map: round its own edges
    if (ax) { it.x += mv.dir * sp; if (it.x > X1) it.x = X0; if (it.x < X0) it.x = X1; }
    else { it.z += mv.dir * sp; if (it.z > Z1) it.z = Z0; if (it.z < Z0) it.z = Z1; }
    writeItem(it);
  }
  for (let i = ST.spray.length - 1; i >= 0; i--) {
    const w = ST.spray[i];
    w.t -= dt;
    if (vrng() < 0.8) fx('drop', w.x + vspread(0.2), 0.8, w.z + vspread(0.2), vspread(1.4), vrand(9, 14), vspread(1.4), vrand(0.8, 1.3), 0.45, 0.3);
    if (w.t <= 0) ST.spray.splice(i, 1);
  }
}
function streetTrample() {
  if (!ST.ready || M.y <= -3) return;
  const rad = MK().rad + 0.6;
  for (const it of ST.items) if (it.st === 'ok') { const dx = it.x - M.x, dz = it.z - M.z; if (dx * dx + dz * dz < (rad + it.r) * (rad + it.r)) knock(it, dx, dz, 'trample'); }
  sorHit((a, b, c) => (a - M.x) * (a - M.x) + (b - M.z) * (b - M.z) < (rad + c) * (rad + c), 'trample');
}
// once per drawing: the buffers, the lights that blink, the fountain's water
function syncStreet() {
  if (!ST.ready) return;
  if (ST.dirty) { ST.box.instanceMatrix.needsUpdate = true; ST.cone.instanceMatrix.needsUpdate = true; ST.box.geometry.attributes.aTint.needsUpdate = true; ST.cone.geometry.attributes.aTint.needsUpdate = true; ST.dirty = false; }
  const night = SHARED.uNight.value;
  for (const it of ST.items) {
    if (it.st !== 'ok') continue;
    if (it.kind === 'light') { // red, then green, then amber, each light on its own cycle
      const c = (uiT * 0.25 + it.ph) % 1, col = c < 0.45 ? [1, 0.15, 0.1] : c < 0.9 ? [0.2, 1, 0.35] : [1, 0.75, 0.1];
      const hx = it.x + Math.sin(it.yaw) * 1.8, hz = it.z + Math.cos(it.yaw) * 1.8;
      fxNow('glow', hx, 3.9, hz, 0.45 + 0.35 * night, col[0], col[1], col[2], 1, 0.7 + 0.6 * night);
    } else if (it.em && it.move) { // the lights on the roof: red, blue, red, blue
      const on = Math.floor(uiT * 7) % 2, top = it.parts[2] ? it.parts[2].y + it.parts[2].h + 0.25 : 2.2, c = on ? [1, 0.12, 0.1] : [0.15, 0.35, 1], s = on ? 0.4 : -0.4;
      fxNow('glow', it.x + Math.cos(it.yaw) * s, top, it.z - Math.sin(it.yaw) * s, 0.9 + 0.7 * night, c[0], c[1], c[2], 1, 1.2 + 0.6 * night);
    } else if (it.kind === 'car' && night > 0.3 && it.move) { // headlights on the moving cars
      const fx0 = Math.sin(it.yaw), fz0 = Math.cos(it.yaw);
      fxNow('glow', it.x + fx0 * 2.1, 0.8, it.z + fz0 * 2.1, 0.7, 1, 0.95, 0.7, 1, 0.9 * night);
    }
  }
  const skyHide = CITY.T && CITY.T.skyHide;
  if (night > 0.2) for (const p of ST.skyTops || []) if (!skyHide || !skyHide(p[0], p[2])) if (Math.floor(uiT * 1.3 + p[0]) % 2 === 0) fxNow('glow', p[0], (p[1] - 0.5) * (ST.skyK || 1) + 0.5, p[2], 1.4, 1, 0.15, 0.1, 1, 0.7 * night);
  // the fountain: a column of water falling back into the bowl
  for (const f of (CITY.T && CITY.T.fountains) || []) {   // a real map's fountains, while their monument stands (cities.js)
    const it = ST.items.find(q => q.kind === 'mon' && q.name === f[2]);
    if ((!it || it.st === 'ok') && vrng() < 0.7) fx('drop', f[0] + vspread(1.6), 0.6, f[1] + vspread(1.6), vspread(0.8), vrand(3, 5), vspread(0.8), 0.6, 0.35, 0.25);
  }
  if (ST.fountain && ST.fountain.visible && vrng() < 0.6) fx('drop', vspread(0.3), 3.1, vspread(0.3), vspread(2.2), vrand(4, 6), vspread(2.2), 0.8, 0.4, 0.25);
}
