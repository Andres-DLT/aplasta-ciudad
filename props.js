'use strict';
// What sits on the roofs: gabled roofs and chimneys on the houses, water tanks and air units on the brick blocks,
// skylights and neon signs on the warehouses, masts with blinking lights on the towers. Each piece stands on
// a block of the roof; when that block goes, the piece falls apart into debris with it.
// Three instanced meshes draw them all: boxes, gabled roofs and tanks, each piece with its own size and tint.

const PROPS = { list: [], box: null, roof: null, tank: null, n: { box: 0, roof: 0, tank: 0 }, ready: false };
const PROP_MAX = { box: 900, roof: 120, tank: 80 };

// a gabled roof one unit wide, high and deep, standing on y = 0, the ridge along x
function makeGable() {
  const A = [-0.5, 0, -0.5], B = [0.5, 0, -0.5], C = [0.5, 0, 0.5], D = [-0.5, 0, 0.5], E = [-0.5, 1, 0], F = [0.5, 1, 0];
  return geoFromTris([[D, C, F], [D, F, E], [B, A, E], [B, E, F], [A, D, E], [C, B, F], [A, B, C], [A, C, D]], [0, 0.3, 0]);
}
function initProps(scene) {
  const mk = (geo, mat, n) => { const m = makeInstanced(geo, mat, n, { tint: true }); m.count = 0; scene.add(m); return m; };
  PROPS.box = mk(makeBox(1, 1, 1, 1), ps1Mat({ mat: 0, base: [1, 1, 1], texel: 8, tintAttr: true }), PROP_MAX.box);
  PROPS.roof = mk(makeGable(), ps1Mat({ mat: 1, base: [1, 1, 1], texel: 8, tintAttr: true }), PROP_MAX.roof);
  const cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 8, 1); cyl.translate(0, 0.5, 0);
  PROPS.tank = mk(cyl, ps1Mat({ mat: 1, base: [1, 1, 1], texel: 8, tintAttr: true }), PROP_MAX.tank);
  PROPS.ready = true;
}
// a number from a building and a salt, the same every time, so a city's roofs never change between runs
function phash(a, b) { let h = Math.imul(a + 1, 2654435761) ^ Math.imul(b + 7, 1597334677); h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; return (h >>> 0) / 4294967296; }
const ROOF_TINTS = [[0.62, 0.22, 0.18], [0.30, 0.32, 0.42], [0.36, 0.44, 0.30], [0.55, 0.36, 0.22]];
const NEON = [[1.0, 0.25, 0.55], [0.3, 0.95, 1.0], [1.0, 0.85, 0.2], [0.6, 1.0, 0.35]];
function topBlock(b, ix, iz) { return b.grid[((b.ny - 1) * b.nz + iz) * b.nx + ix]; }
function addProp(kind, supports, x, y, z, sx, sy, sz, tint, o) {
  if (PROPS.n[kind] >= PROP_MAX[kind]) return null;
  const p = Object.assign({ kind, slot: PROPS.n[kind]++, sup: supports, x, y, z, sx, sy, sz, ry: 0, tint, alive: true, blink: false, neon: false }, o || {});
  PROPS.list.push(p);
  return p;
}
function resetProps() {
  if (!PROPS.ready) return;
  PROPS.list.length = 0; PROPS.n.box = PROPS.n.roof = PROPS.n.tank = 0;
  for (const b of CITY.buildings) {
    const top = b.ny * BS, h1 = phash(b.id, 1), h2 = phash(b.id, 2), h3 = phash(b.id, 3);
    const x0 = b.cx - b.nx, z0 = b.cz - b.nz;                       // the building's corner
    const bx = (ix) => x0 + ix * BS + 1, bz = (iz) => z0 + iz * BS + 1;
    const corner = (cx, cz) => topBlock(b, cx, cz);
    const all = []; for (let iz = 0; iz < b.nz; iz++) for (let ix = 0; ix < b.nx; ix++) all.push(topBlock(b, ix, iz));
    if (b.key === 'H3') { // a house: a pitched roof over the whole top and a chimney
      const along = h1 < 0.5, t = ROOF_TINTS[Math.floor(h2 * ROOF_TINTS.length)];
      addProp('roof', all, b.cx, top, b.cz, b.nx * BS + 0.6, 2.4, b.nz * BS + 0.6, t, { ry: along ? 0 : Math.PI / 2 });
      const cx = h3 < 0.5 ? 0 : b.nx - 1, cz = h1 < 0.3 ? 0 : b.nz - 1;
      addProp('box', [corner(cx, cz)], bx(cx), top + 0.4, bz(cz), 0.8, 2.6, 0.8, [0.55, 0.30, 0.25]);
    } else if (b.key === 'W64' || b.key === 'W63') { // a warehouse: skylights, vents, and a neon sign on one edge
      for (let ix = 1; ix < b.nx - 1; ix += 2) addProp('box', [corner(ix, 1)], bx(ix) + 1, top, bz(1), 2.6, 0.5, 1.4, [0.45, 0.70, 0.85]);
      addProp('box', [corner(0, b.nz - 1)], bx(0), top, bz(b.nz - 1), 1.0, 1.2, 1.0, [0.55, 0.55, 0.6]);
      if (h2 < 0.7) {
        const ix = Math.floor(b.nx / 2) - 1, c = NEON[Math.floor(h3 * NEON.length)];
        addProp('box', [corner(ix, 0), corner(ix + 1, 0)], bx(ix) + 1, top, z0 + 0.4, 0.25, 1.2, 0.25, [0.3, 0.3, 0.32]);
        addProp('box', [corner(ix, 0), corner(ix + 1, 0)], bx(ix) + 1, top + 1.2, z0 + 0.4, 4.6, 1.6, 0.3, c, { neon: true });
      }
    } else if (b.mat === 2 || b.key === 'O44') { // brick: a water tank on legs, air units, a low wall round the edge
      const tx = h1 < 0.5 ? 0 : b.nx - 1, tz = h2 < 0.5 ? 0 : b.nz - 1;
      for (const dx of [-0.6, 0.6]) for (const dz of [-0.6, 0.6]) addProp('box', [corner(tx, tz)], bx(tx) + dx, top, bz(tz) + dz, 0.2, 1.3, 0.2, [0.3, 0.26, 0.22]);
      addProp('tank', [corner(tx, tz)], bx(tx), top + 1.3, bz(tz), 1.9, 1.9, 1.9, [0.6, 0.45, 0.32]);
      addProp('box', [corner(tx, tz)], bx(tx), top + 3.2, bz(tz), 1.2, 0.4, 1.2, [0.45, 0.33, 0.25]);
      const ax = b.nx - 1 - tx, az = b.nz - 1 - tz;
      addProp('box', [corner(ax, az)], bx(ax), top, bz(az), 1.3, 0.8, 1.0, [0.72, 0.74, 0.78]);
      if (b.nx > 3) addProp('box', [corner(ax, tz)], bx(ax), top, bz(tz), 1.0, 0.7, 1.3, [0.68, 0.70, 0.74]);
      for (let ix = 0; ix < b.nx; ix++) { addProp('box', [corner(ix, 0)], bx(ix), top, z0 + 0.15, 2.0, 0.5, 0.3, [0.5, 0.36, 0.3]); addProp('box', [corner(ix, b.nz - 1)], bx(ix), top, z0 + b.nz * BS - 0.15, 2.0, 0.5, 0.3, [0.5, 0.36, 0.3]); }
      if (b.ny >= 6) addProp('box', [corner(1, 1)], bx(1), top, bz(1), 0.18, 4.5, 0.18, [0.25, 0.25, 0.28], { blink: true });
    } else if (b.mat === 3) { // glass: a machine room on the roof and a tall mast with a red light
      const big = b.main;
      addProp('box', [corner(1, 1)], bx(1), top, bz(1), 2.6, 1.6, 2.6, [0.42, 0.46, 0.52]);
      addProp('box', [corner(1, 1)], bx(1), top + 1.6, bz(1), 0.25, big ? 9 : 5, 0.25, [0.30, 0.30, 0.34], { blink: true });
      if (big) for (const c of [[0, 0], [b.nx - 1, 0], [0, b.nz - 1], [b.nx - 1, b.nz - 1]]) addProp('box', [corner(c[0], c[1])], bx(c[0]), top, bz(c[1]), 0.2, 3, 0.2, [0.3, 0.3, 0.34], { blink: true });
      else if (h3 < 0.6) addProp('box', [corner(b.nx - 1, b.nz - 1)], bx(b.nx - 1), top, bz(b.nz - 1), 1.6, 0.25, 1.6, [0.8, 0.8, 0.85]);  // a helipad slab
    }
  }
  for (const p of PROPS.list) writeProp(p);
  for (const k of ['box', 'roof', 'tank']) { const m = PROPS[k]; m.count = PROPS.n[k]; m.instanceMatrix.needsUpdate = true; m.geometry.attributes.aTint.needsUpdate = true; }
}
const _pm = new THREE.Matrix4(), _pq = new THREE.Quaternion(), _pp = new THREE.Vector3(), _ps = new THREE.Vector3(), _pe = new THREE.Euler();
function writeProp(p) {
  const m = PROPS[p.kind];
  if (p.alive) {
    _pe.set(0, p.ry, 0); _pq.setFromEuler(_pe);
    _pp.set(p.x, p.y + (p.kind === 'box' ? p.sy / 2 : 0), p.z); _ps.set(p.sx, p.sy, p.sz);
    _pm.compose(_pp, _pq, _ps);
  } else _pm.makeScale(0, 0, 0);
  m.setMatrixAt(p.slot, _pm);
  const t = m.geometry.attributes.aTint.array, k = p.slot * 4;
  t[k] = p.tint[0]; t[k + 1] = p.tint[1]; t[k + 2] = p.tint[2]; t[k + 3] = 0.5;
}
// once per drawing: a piece whose block has gone breaks up; masts blink, neon signs glow at night
function syncProps() {
  if (!PROPS.ready) return;
  const dirty = { box: false, roof: false, tank: false };
  const night = SHARED.uNight.value, blinkOn = Math.floor(uiT * 1.6) % 2 === 0;
  for (const p of PROPS.list) {
    if (!p.alive) continue;
    let ok = true;
    for (const s of p.sup) if (!s || !s.alive) { ok = false; break; }
    if (!ok) {
      p.alive = false; writeProp(p); dirty[p.kind] = true;
      const n = p.kind === 'roof' ? 6 : p.kind === 'tank' ? 4 : 1;
      for (let i = 0; i < n; i++) spawnPiece(p.x + vspread(p.sx / 3), p.y + 0.6, p.z + vspread(p.sz / 3), vspread(6), vrand(4, 10), vspread(6), vrand(0.5, 1.1) * Math.min(1.6, Math.max(0.5, p.sx / 2)), p.tint[0], p.tint[1], p.tint[2], 0);
      if (p.neon) fxSparks(p.x, p.y + 1, p.z, 8, 10);
      continue;
    }
    if (p.blink && blinkOn) fxNow('glow', p.x, p.y + p.sy + 0.1, p.z, 0.55 + 0.5 * night, 1.0, 0.15, 0.1, 1, 0.5 + 0.8 * night);
    if (p.neon && p.sup[0].b.power === 2) { // the sign lights up as night falls, and goes out with the building's power
      const k = 0.35 + 0.65 * night, f = 0.9 + 0.1 * Math.sin(uiT * 23 + p.x);
      fxNow('glow', p.x, p.y + p.sy * 0.5, p.z, 2.4 * k * f, p.tint[0], p.tint[1], p.tint[2], 0.8, 0.5 * k);
    }
  }
  for (const k in dirty) if (dirty[k]) PROPS[k].instanceMatrix.needsUpdate = true;
}
