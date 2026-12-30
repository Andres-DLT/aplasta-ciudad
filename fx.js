'use strict';
// Effects in the PS1 look. A 128 x 128 atlas of 16 x 16 sprites is drawn in code when the game starts
// (a fireball, smoke, flames, sparks, rings, splashes...), with no image file. Two pools of quads use it:
// one dithered and shaded (smoke, dust, water), one added on top (fire, sparks, glows). Up to eight point
// lights from the fires, the breath and the explosions light the city at each vertex (ps1.js).
// Every random number here is vrng(), so the looks never move the game's own rng().

// ---- random numbers for looks only ----------------------------------------------------------------------------
let vseed = 7;
function vrng() {
  vseed = (vseed + 0x6D2B79F5) | 0;
  let t = Math.imul(vseed ^ (vseed >>> 15), vseed | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function vreset(s) { vseed = Math.imul(s | 0, 2654435761) | 0; }
function vrand(a, b) { return a + (b - a) * vrng(); }
function vspread(s) { return (vrng() - 0.5) * 2 * s; }

// ---- the atlas: 64 sprites of 16 x 16, grey value and coverage, drawn once -------------------------------------
const ATLAS = { tex: null, canvas: null };
function _h2(x, y, s) {
  let n = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 982451653)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  n ^= n >>> 16;
  return (n >>> 0) / 4294967296;
}
function _vn(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const sx = xf * xf * (3 - 2 * xf), sy = yf * yf * (3 - 2 * yf);
  const a = _h2(xi, yi, s), b = _h2(xi + 1, yi, s), c = _h2(xi, yi + 1, s), d = _h2(xi + 1, yi + 1, s);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
function _fbm(x, y, s) { return _vn(x, y, s) * 0.55 + _vn(x * 2.1, y * 2.1, s + 7) * 0.3 + _vn(x * 4.3, y * 4.3, s + 13) * 0.15; }
function makeAtlas() {
  const C = HIRES ? 48 : 16, A = C * 8;   // the smooth styles draw each sprite with more pixels
  const cv = document.createElement('canvas'); cv.width = A; cv.height = A;
  const g = cv.getContext('2d'), img = g.createImageData(A, A), D = img.data;
  const hyp = Math.hypot, cl = (v, a, b) => Math.max(a, Math.min(b, v));
  // fn(u, v): u and v run from -1 to 1 across the sprite, v up; it returns [value, coverage] or null
  const cell = (ci, fn) => {
    const ox = (ci % 8) * C, oy = Math.floor(ci / 8) * C, hc = C / 2;
    for (let py = 0; py < C; py++) for (let px = 0; px < C; px++) {
      const u = (px + 0.5) / hc - 1, v = 1 - (py + 0.5) / hc;
      const r = fn(u, v) || [0, 0];
      const o = ((oy + py) * A + ox + px) * 4, val = Math.round(cl(r[0], 0, 1) * 255);
      D[o] = val; D[o + 1] = val; D[o + 2] = val; D[o + 3] = Math.round(cl(r[1], 0, 1) * 255);
    }
  };
  // 0-7: a fireball that swells, then breaks into holes (its value is heat)
  for (let f = 0; f < 8; f++) cell(f, (u, v) => {
    const t = f / 7, r = hyp(u, v), R = 0.42 + 0.5 * Math.min(1, t * 1.7);
    const n = _fbm(u * 2.6 + f * 0.31 + 5, v * 2.6 - f * 0.47 + 5, 3);
    const dens = 1 - r / R + (n - 0.5) * (0.8 + t * 0.5);
    if (dens <= 0 || (t > 0.4 && n < 0.16 + (t - 0.4) * 0.95)) return null;
    const heat = dens * 1.5 + (1 - t) * 0.5 - t * 0.45 + (n - 0.5) * 0.45;
    return [cl(heat / 1.3, 0.04, 1), dens < 0.07 ? 0.5 : 1];
  });
  // 8-11: smoke puffs, lit from above
  for (let k = 0; k < 4; k++) cell(8 + k, (u, v) => {
    const n = _fbm(u * 2.2 + k * 3.7 + 11, v * 2.2 + k * 1.3 + 11, 17 + k);
    const dens = 0.86 - hyp(u, v * 1.06) + (n - 0.5) * 0.8;
    if (dens <= 0) return null;
    return [0.58 + 0.42 * cl(0.55 + v * 0.45 - u * 0.2 + (n - 0.5) * 0.7, 0, 1), dens < 0.1 ? 0.5 : 1];
  });
  // 12-15: dust, flatter and more ragged
  for (let k = 0; k < 4; k++) cell(12 + k, (u, v) => {
    const n = _fbm(u * 2.8 + k * 2.9 + 3, v * 2.8 + k * 4.1 + 3, 41 + k);
    const dens = 0.82 - hyp(u, (v + 0.15) * 1.35) + (n - 0.5) * 1.0;
    if (dens <= 0) return null;
    return [0.65 + 0.35 * cl(0.5 + v * 0.5 + (n - 0.5) * 0.8, 0, 1), dens < 0.12 ? 0.5 : 1];
  });
  // 16-23: a flame standing up, eight frames of flicker (value is heat)
  for (let f = 0; f < 8; f++) cell(16 + f, (u, v) => {
    const ph = f / 8 * Math.PI * 2, h = (v + 1) / 2;
    const n = _fbm(u * 2.0 + 9, h * 3.2 - f * 0.55 + 9, 29);
    const sway = Math.sin(ph + h * 4.2) * 0.13 * h;
    const width = 0.6 * Math.pow(Math.max(0, 1 - h), 0.7) * (h < 0.2 ? Math.sqrt(h / 0.2) : 1) + (n - 0.5) * 0.24;
    const x = Math.abs(u - sway);
    if (h > 0.97 || width <= 0 || x > width) return null;
    return [cl(0.2 + (1 - x / width) * 0.8 * (1 - h * 0.55) + (n - 0.5) * 0.3, 0.05, 1), 1];
  });
  // 24: a spark, a four-point star
  cell(24, (u, v) => {
    const au = Math.abs(u), av = Math.abs(v);
    return ((au < 0.16 && av < 0.85 - au * 2) || (av < 0.16 && au < 0.85 - av * 2)) ? [1 - 0.5 * Math.max(au, av), 1] : null;
  });
  // 25: an ember, a hot dot with a dim rim
  cell(25, (u, v) => { const r = hyp(u, v); return r < 0.32 ? [1, 1] : r < 0.55 ? [0.45, 0.6] : null; });
  // 26: a chip or a shard
  cell(26, (u, v) => (v > -0.62 && v < 0.85 && Math.abs(u + v * 0.25) < (0.75 - v) * 0.42) ? [0.55 + 0.45 * cl(0.5 - u * 0.6 + v * 0.3, 0, 1), 1] : null);
  // 27: a ring
  cell(27, (u, v) => { const r = hyp(u, v); return r > 0.74 && r < 0.96 ? [1, 1] : r > 0.6 && r <= 0.74 ? [0.5, 0.5] : null; });
  // 28: a glow in four steps
  cell(28, (u, v) => { const r = hyp(u, v); return r > 0.96 ? null : [Math.max(0.12, Math.floor((1 - r) * 4.2) / 4), 1]; });
  // 29: a muzzle flash, six spikes
  cell(29, (u, v) => {
    const r = hyp(u, v), rad = 0.3 + 0.62 * Math.pow(Math.abs(Math.cos(Math.atan2(v, u) * 3)), 5);
    return r < rad ? [1 - 0.55 * r / rad, 1] : null;
  });
  // 30: a drop of water
  cell(30, (u, v) => (hyp(u, v + 0.28) < 0.38 || (v > -0.28 && v < 0.6 && Math.abs(u) < 0.3 * (0.6 - v))) ? [0.7 + 0.3 * cl(0.4 - u + v * 0.4, 0, 1), 1] : null);
  // 31: the arc a swung fist leaves
  cell(31, (u, v) => { const r = hyp(u, v); return (r > 0.5 && r < 0.95 && u > -0.25) ? [cl(0.35 + 0.65 * (1 - Math.abs(v) * 0.9), 0.2, 1), 1] : null; });
  // 32-35: a splash, a crown of water that rises and falls; its foot is the bottom of the sprite
  for (let f = 0; f < 4; f++) cell(32 + f, (u, v) => {
    const top = [0.12, 0.55, 0.78, 0.42][f], spread = [0.45, 0.62, 0.78, 0.92][f];
    const au = Math.abs(u), h = (v + 1) / 2, n = _vn(u * 6 + f, 2.5, 61);
    const lim = top * (0.6 + 0.6 * n) * (1 - Math.pow(au / spread, 2));
    if (au > spread || h > lim + 0.12 || (f === 3 && _vn(u * 9, v * 9, 63) < 0.35)) return null;
    return [0.7 + 0.3 * cl(1 - h / Math.max(0.05, lim), 0, 1), 1];
  });
  // 36: foam, a broken ring
  cell(36, (u, v) => { const r = hyp(u, v); return (r > 0.7 && r < 0.95 && _vn(Math.atan2(v, u) * 3 + 10, 1.5, 71) > 0.38) ? [1, 1] : null; });
  // 37: a scorch mark
  cell(37, (u, v) => { const dens = 0.85 - hyp(u, v) + (_fbm(u * 2.4 + 21, v * 2.4 + 21, 81) - 0.5) * 0.9; return dens > 0 ? [1, dens < 0.12 ? 0.5 : 1] : null; });
  // 38: cracks in the ground
  cell(38, (u, v) => {
    const r = hyp(u, v), a = Math.atan2(v, u);
    if (r < 0.16) return [1, 1];
    if (r > 0.97) return null;
    return Math.abs(Math.sin(a * 3.5 + _vn(r * 4, a, 91) * 1.6)) < 0.10 + 0.06 * (1 - r) ? [1, 1] : null;
  });
  // 39: a soft spot of light
  cell(39, (u, v) => { const r = hyp(u, v); return r > 0.96 ? null : [Math.max(0.1, Math.floor((1 - r) * 3.2) / 3), 1]; });
  // 40-43: billows, heavy puffs of three lumps
  for (let k = 0; k < 4; k++) cell(40 + k, (u, v) => {
    let dens = -1;
    for (const q of [[-0.35, -0.15, 0.55], [0.32, -0.1, 0.52], [0.0, 0.3, 0.58]]) dens = Math.max(dens, q[2] - hyp(u - q[0] + (k - 1.5) * 0.04, v - q[1]));
    const n = _fbm(u * 2.5 + k * 5.3 + 31, v * 2.5 + k * 2.2 + 31, 101 + k);
    dens += (n - 0.5) * 0.35;
    if (dens <= 0) return null;
    return [0.55 + 0.45 * cl(0.5 + v * 0.5 - u * 0.15 + (n - 0.5) * 0.6, 0, 1), dens < 0.06 ? 0.5 : 1];
  });
  // 44: a flash, rays round a white core
  cell(44, (u, v) => {
    const r = hyp(u, v), a = Math.atan2(v, u);
    const ray = 0.45 + 0.5 * Math.pow(Math.abs(Math.sin(a * 4 + 0.4)), 8) + 0.15 * Math.pow(Math.abs(Math.sin(a * 7)), 6);
    return r < 0.3 ? [1, 1] : r < ray ? [cl(1 - r / ray, 0.15, 1), 1] : null;
  });
  // 45: steam, a thin wisp
  cell(45, (u, v) => { const dens = 0.7 - hyp(u, v) * 0.85 + (_fbm(u * 2 + 51, v * 2 + 51, 111) - 0.5) * 1.1; return dens > 0.05 ? [0.85 + 0.15 * v, dens < 0.15 ? 0.5 : 1] : null; });
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(cv);
  tex.magFilter = HIRES ? THREE.LinearFilter : THREE.NearestFilter; tex.minFilter = HIRES ? THREE.LinearFilter : THREE.NearestFilter; tex.generateMipmaps = false;
  tex.needsUpdate = true;
  ATLAS.tex = tex; ATLAS.canvas = cv;
  return tex;
}

// ---- kinds of effect ----------------------------------------------------------------------------------------------------
// pool 0 dithered and shaded, 1 added. mode: as in ps1.js. cell: the first sprite; vars: one of so many picked
// at birth; frames: played over the life, or looped at fps. a: alpha, br: brightness, gy: gravity, drag,
// spin: turning speed, fade: how soon before the end it fades, grow 1: grows fast then slow, cool: brightness
// lost over the life, floor 1: lands on the ground (and sinks in the sea)
const FXK = {}, FXL = [];
let FX_LOCAL = false;
function fxKind(name, o) {
  const k = Object.assign({ pool: 0, mode: 0, cell: 0, vars: 1, frames: 1, loop: 0, fps: 12, rgb: [1, 1, 1], a: 1, br: 1, gy: 0, drag: 0, spin: 0, fade: 1.7, grow: 0, cool: 0, floor: 0 }, o);
  k.id = FXL.length; k.name = name; FXK[name] = k; FXL.push(k);
}
fxKind('smoke', { cell: 8, vars: 4, rgb: [0.25, 0.22, 0.25], a: 0.95, gy: 1.0, drag: 0.6, spin: 0.5, grow: 1 });
fxKind('billow', { cell: 40, vars: 4, rgb: [0.21, 0.19, 0.21], a: 0.95, gy: 1.2, drag: 0.45, spin: 0.25, grow: 1 });
fxKind('plume', { cell: 40, vars: 4, rgb: [0.15, 0.135, 0.13], a: 0.97, gy: 0.9, drag: 0.35, spin: 0.15, grow: 1, fade: 1.4 });   // a burning building's column of smoke
fxKind('dust', { cell: 12, vars: 4, rgb: [0.64, 0.56, 0.50], a: 0.8, drag: 1.6, spin: 0.6, grow: 1, fade: 1.4 });
fxKind('steam', { cell: 45, rgb: [0.86, 0.88, 0.92], a: 0.7, gy: 1.5, drag: 0.9, spin: 0.4, grow: 1, fade: 1.3 });
fxKind('drop', { cell: 30, rgb: [0.70, 0.84, 1.0], gy: -28, drag: 0.1, floor: 1, fade: 4 });
fxKind('chip', { cell: 26, rgb: [0.60, 0.55, 0.50], gy: -28, drag: 0.2, spin: 9, floor: 1, fade: 4 });
fxKind('splash', { cell: 32, frames: 4, rgb: [0.82, 0.90, 1.0], a: 0.95, fade: 3 });
fxKind('ring', { mode: 3, cell: 27, rgb: [0.70, 0.64, 0.56], a: 0.85, grow: 1, fade: 1.5 });
fxKind('ripple', { mode: 3, cell: 36, rgb: [0.78, 0.86, 0.98], a: 0.8, grow: 1, fade: 1.5, spin: 0.3 });
fxKind('scorch', { mode: 3, cell: 37, rgb: [0.06, 0.05, 0.05], a: 0.92, fade: 8 });
fxKind('cracks', { mode: 3, cell: 38, rgb: [0.08, 0.07, 0.08], fade: 8 });
fxKind('fire', { pool: 1, mode: 1, cell: 16, frames: 8, loop: 1, fps: 14, br: 1.1, gy: 3, drag: 1.2, cool: 0.5, fade: 2.5 });
fxKind('jet', { pool: 1, mode: 1, cell: 0, frames: 8, br: 1.1, gy: 2, drag: 0.7, spin: 2.5, cool: 0.65, fade: 2.2, grow: 1 });
fxKind('explo', { pool: 1, mode: 1, cell: 0, frames: 8, br: 1.3, gy: 1.5, drag: 1.4, spin: 0.6, cool: 0.4, fade: 3, grow: 1 });
fxKind('spark', { pool: 1, mode: 2, cell: 24, rgb: [1.0, 0.78, 0.35], br: 1.2, gy: -24, drag: 0.5, spin: 7, floor: 1, fade: 2 });
fxKind('ember', { pool: 1, mode: 2, cell: 25, rgb: [1.0, 0.52, 0.14], br: 1.2, gy: 2.5, drag: 0.6, fade: 2 });
fxKind('glint', { pool: 1, mode: 2, cell: 24, rgb: [0.80, 0.95, 1.0], br: 1.3, gy: -22, drag: 0.3, spin: 9, floor: 1, fade: 2 });
fxKind('glow', { pool: 1, mode: 2, cell: 28, rgb: [1.0, 0.60, 0.20], fade: 2 });
fxKind('flash', { pool: 1, mode: 2, cell: 44, rgb: [1.0, 0.93, 0.70], br: 1.4, fade: 3, grow: 1 });
fxKind('muzzle', { pool: 1, mode: 2, cell: 29, rgb: [1.0, 0.84, 0.40], br: 1.4, fade: 4 });
fxKind('smear', { pool: 1, mode: 2, cell: 31, rgb: [1.0, 0.94, 0.78], br: 0.9, fade: 2 });
fxKind('shock', { pool: 1, mode: 4, cell: 27, rgb: [1.0, 0.75, 0.42], grow: 1, fade: 1.6 });
fxKind('spot', { pool: 1, mode: 4, cell: 39, rgb: [1.0, 0.95, 0.78], br: 0.45, fade: 2 });

// ---- the two pools -------------------------------------------------------------------------------------------------------------
const FXN = 1600;
function fxPool(add) {
  const F = () => new Float32Array(FXN);
  return { add, k: new Uint8Array(FXN), alive: new Uint8Array(FXN), cell: new Uint8Array(FXN),
    x: F(), y: F(), z: F(), vx: F(), vy: F(), vz: F(), life: F(), max: F(), s0: F(), s1: F(),
    r: F(), g: F(), b: F(), a: F(), br: F(), rot: F(), vr: F(), seed: F(), next: 0, live: 0, now: [], mesh: null };
}
const FXP = { pools: [fxPool(false), fxPool(true)], ready: false };
function initParticles(scene) {
  const atlas = makeAtlas(), quad = new THREE.PlaneGeometry(2, 2);
  FXP.pools.forEach(P => {
    const g = new THREE.InstancedBufferGeometry();
    g.index = quad.index; g.setAttribute('position', quad.getAttribute('position'));
    for (const nm of ['aPS', 'aCR', 'aCol']) g.setAttribute(nm, new THREE.InstancedBufferAttribute(new Float32Array(FXN * 4), 4).setUsage(THREE.DynamicDrawUsage));
    g.instanceCount = 0;
    const mesh = new THREE.Mesh(g, spriteMat(atlas, P.add));
    mesh.frustumCulled = false; mesh.renderOrder = P.add ? 6 : 5;
    scene.add(mesh); P.mesh = mesh;
  });
  FXP.ready = true;
}
function clearParticles() { for (const P of FXP.pools) { P.alive.fill(0); P.live = 0; P.now.length = 0; } LT.list.length = 0; }

// one effect: its kind, where, its speed, life in seconds, half size at birth and at death; r < 0 (or none)
// keeps the kind's colour, br its brightness
function fx(name, x, y, z, vx, vy, vz, life, s0, s1, r, g, b, br) {
  const K = FXK[name];
  if (!K || !FXP.ready) return -1;
  const P = FXP.pools[K.pool];
  // the random looks are drawn first, used or not: a full pool must not change how many numbers a step takes
  // (online, both phones' steps take the same numbers, whatever each one has on screen)
  // FX_LOCAL: an effect that only some phones draw (the smoke of high graphics) takes its numbers from Math.random()
  const R = FX_LOCAL ? Math.random : vrng;
  const cell = K.cell + (K.vars > 1 ? Math.floor(R() * K.vars) : 0), rot = (K.mode > 2.5 || K.spin) ? R() * 6.283 : 0, vr = K.spin * (R() - 0.5) * 2, sd = R();
  let i = -1;
  for (let k = 0; k < FXN; k++) { const j = (P.next + k) % FXN; if (!P.alive[j]) { i = j; break; } }
  if (i < 0) return -1;
  P.next = (i + 1) % FXN; P.alive[i] = 1; P.live++;
  P.k[i] = K.id; P.x[i] = x; P.y[i] = y; P.z[i] = z; P.vx[i] = vx; P.vy[i] = vy; P.vz[i] = vz;
  P.life[i] = life; P.max[i] = life; P.s0[i] = s0; P.s1[i] = s1;
  if (r === undefined || r < 0) { P.r[i] = K.rgb[0]; P.g[i] = K.rgb[1]; P.b[i] = K.rgb[2]; } else { P.r[i] = r; P.g[i] = g; P.b[i] = b; }
  P.a[i] = K.a; P.br[i] = br === undefined ? K.br : br;
  P.cell[i] = cell; P.rot[i] = rot; P.vr[i] = vr; P.seed[i] = sd;
  return i;
}
function fxSkip(name) { const K = FXK[name]; if (!K) return; if (K.vars > 1) vrng(); if (K.mode > 2.5 || K.spin) vrng(); vrng(); vrng(); }   // what fx() takes, without the sprite
// a sprite for this drawing only (a shot in flight, a glow on the monster): r < 0 keeps the kind's colour
function fxNow(name, x, y, z, size, r, g, b, a, br, rot) {
  const K = FXK[name];
  if (!K || !FXP.ready) return;
  const P = FXP.pools[K.pool];
  if (P.now.length >= 420) return;
  const own = r === undefined || r < 0;
  P.now.push([K, x, y, z, size, own ? K.rgb[0] : r, own ? K.rgb[1] : g, own ? K.rgb[2] : b, rot || 0, br === undefined ? K.br : br, a === undefined ? 1 : a]);
}
// the old call, kept for anything that still uses it: ty 0 smoke or dust, 1 flame, 2 spark, 3 fireball, 4 water
function puff(ty, x, y, z, vx, vy, vz, life, s0, s1, r, g, b) {
  const name = ty === 1 ? 'fire' : ty === 2 ? 'spark' : ty === 3 ? 'explo' : ty === 4 ? 'drop' : (r > 0.4 ? 'dust' : 'smoke');
  return fx(name, x, y, z, vx, vy, vz, life, s0, s1, ty === 0 || ty === 2 ? r : -1, g, b);
}
let _dustBudget = 0;
function puffDust(x, y, z, k) {
  const a = vspread(0.5), b = vspread(0.5), c = vspread(1.5), d = 1 + vrng() * 3, e = vspread(1.5), f = 0.9 + vrng() * 1.0;
  if (_dustBudget <= 0) { fxSkip('dust'); return; }   // the same numbers taken either way
  _dustBudget--;
  fx('dust', x + a, y, z + b, c, d, e, f, 1.2 * k, 3.4 * k);
}
function updateParticles(dt) {
  const gk = gravK();   // reglas.js
  _dustBudget = 70;
  for (const P of FXP.pools) {
    for (let i = 0; i < FXN; i++) {
      if (!P.alive[i]) continue;
      P.life[i] -= dt;
      if (P.life[i] <= 0) { P.alive[i] = 0; P.live--; continue; }
      const K = FXL[P.k[i]];
      P.vy[i] += (K.gy < 0 ? K.gy * gk : K.gy) * dt;
      const d = Math.max(0, 1 - K.drag * dt);
      P.vx[i] *= d; P.vz[i] *= d; if (K.gy > -10) P.vy[i] *= d;
      P.x[i] += P.vx[i] * dt; P.y[i] += P.vy[i] * dt; P.z[i] += P.vz[i] * dt;
      P.rot[i] += P.vr[i] * dt;
      if (K.floor && P.y[i] < 0.15) {
        if (P.z[i] > 79) { P.alive[i] = 0; P.live--; continue; } // into the sea
        P.y[i] = 0.15; P.vy[i] *= -0.3; P.vx[i] *= 0.6; P.vz[i] *= 0.6; P.vr[i] *= 0.5;
      }
    }
  }
  updateLights(dt);
}
function syncParticles() {
  const t = uiT;
  for (const P of FXP.pools) {
    const g = P.mesh.geometry, ps = g.attributes.aPS.array, cr = g.attributes.aCR.array, co = g.attributes.aCol.array;
    let n = 0;
    for (let i = 0; i < FXN; i++) {
      if (!P.alive[i]) continue;
      const K = FXL[P.k[i]], u = 1 - P.life[i] / P.max[i], gu = K.grow ? 1 - (1 - u) * (1 - u) : u;
      let cell = P.cell[i];
      if (K.frames > 1) cell += K.loop ? Math.floor(t * K.fps + P.seed[i] * K.frames) % K.frames : Math.min(K.frames - 1, Math.floor(u * K.frames));
      const o = n * 4;
      ps[o] = P.x[i]; ps[o + 1] = P.y[i]; ps[o + 2] = P.z[i]; ps[o + 3] = P.s0[i] + (P.s1[i] - P.s0[i]) * gu;
      cr[o] = cell; cr[o + 1] = P.rot[i]; cr[o + 2] = K.mode; cr[o + 3] = P.br[i] * (1 - u * K.cool);
      co[o] = P.r[i]; co[o + 1] = P.g[i]; co[o + 2] = P.b[i]; co[o + 3] = P.a[i] * Math.min(1, (1 - u) * K.fade);
      n++;
    }
    for (const s of P.now) {
      if (n >= FXN) break;
      const K = s[0], o = n * 4;
      ps[o] = s[1]; ps[o + 1] = s[2]; ps[o + 2] = s[3]; ps[o + 3] = s[4];
      cr[o] = K.cell + (K.frames > 1 ? Math.floor(t * K.fps) % K.frames : 0); cr[o + 1] = s[8]; cr[o + 2] = K.mode; cr[o + 3] = s[9];
      co[o] = s[5]; co[o + 1] = s[6]; co[o + 2] = s[7]; co[o + 3] = s[10];
      n++;
    }
    P.now.length = 0;
    g.instanceCount = n;
    g.attributes.aPS.needsUpdate = true; g.attributes.aCR.needsUpdate = true; g.attributes.aCol.needsUpdate = true;
  }
}

// ---- lights ---------------------------------------------------------------------------------------------------------------------
const LT = { list: [] }; // short lights from explosions and shots: x, y, z, radius, colour, life
function fxLight(x, y, z, rad, r, g, b, life) { if (LT.list.length >= 10) LT.list.shift(); LT.list.push({ x, y, z, rad, r, g, b, life, max: life }); }
function updateLights(dt) { for (let i = LT.list.length - 1; i >= 0; i--) { LT.list[i].life -= dt; if (LT.list[i].life <= 0) LT.list.splice(i, 1); } }
const _lc = new Map();
// before each drawing: the lights given (the breath, wrecks), then explosions, then the biggest clusters of fire.
// Each given light: [x, y, z, radius, r, g, b]
function uploadLights(given) {
  const PL = SHARED.uPL.value, PC = SHARED.uPC.value, t = uiT;
  const boost = tune.fireLight * (0.5 + 0.9 * SHARED.uNight.value);
  let n = 0;
  const put = (x, y, z, rad, r, g, b) => { if (n < 8) { PL[n].set(x, y, z, rad); PC[n].set(r, g, b); n++; } };
  if (given) for (const e of given) put(e[0], e[1], e[2], e[3], e[4] * boost, e[5] * boost, e[6] * boost);
  for (let i = LT.list.length - 1; i >= 0 && n < 6; i--) {
    const L = LT.list[i], k = (L.life / L.max) * boost * 1.3;
    put(L.x, L.y, L.z, L.rad, L.r * k, L.g * k, L.b * k);
  }
  if (burning.length && n < 8) {
    _lc.clear();
    for (const bl of burning) {
      const key = Math.floor((bl.x + 200) / 12) * 1000 + Math.floor((bl.z + 200) / 12);
      let c = _lc.get(key);
      if (!c) { c = { n: 0, x: 0, y: 0, z: 0, k: key }; _lc.set(key, c); }
      c.n++; c.x += bl.x; c.y += bl.y; c.z += bl.z;
    }
    const arr = Array.from(_lc.values()).sort((a, b) => b.n - a.n);
    for (const c of arr) {
      if (n >= 8) break;
      const fl = 0.86 + 0.1 * Math.sin(t * 11 + c.k * 0.37) + 0.06 * Math.sin(t * 23 + c.k);
      const nt = SHARED.uNight.value, s = Math.min(1.5, 0.45 + 0.1 * c.n) * fl * boost;
      const R = Math.min(26 + 12 * nt, (10 + 2.4 * Math.sqrt(c.n)) * (1 + 0.45 * nt));   // at night the glow reaches across the street
      put(c.x / c.n, c.y / c.n + 1.8, c.z / c.n, R, 1.0 * s, 0.42 * s, 0.12 * s);
    }
    // at night the fires throw a flickering pool of orange light on the street around them
    const night = SHARED.uNight.value;
    if (night > 0.15) for (let i = 0; i < Math.min(14, arr.length); i++) {
      const c = arr[i], fl = 0.8 + 0.2 * Math.sin(t * 13 + c.k * 0.7) + 0.1 * Math.sin(t * 29 + c.k), x = c.x / c.n, z = c.z / c.n;
      const a = Math.min(0.9, 0.25 + 0.05 * c.n) * night * fl * tune.fireLight;
      fxNow('spot', x, 0.17, z, Math.min(14, 4 + 1.6 * Math.sqrt(c.n)), 1.0, 0.5, 0.16, 1, a, 0);                        // the bright pool at its foot
      fxNow('spot', x, 0.15, z, Math.min(30, 10 + 3.2 * Math.sqrt(c.n)), 1.0, 0.42, 0.12, 1, a * 0.45, 0);               // and a wide warm wash on the street round it
      if (i < 8) fxNow('glow', x, c.y / c.n + 5, z, Math.min(16, 5 + 1.4 * Math.sqrt(c.n)), 1.0, 0.45, 0.14, 1, a * 0.35, 0);   // the smoke above lit from below
    }
  }
  for (; n < 8; n++) { PL[n].set(0, -999, 0, 1); PC[n].set(0, 0, 0); }
}

// ---- what makes each thing look the way it does -------------------------------------------------------------------------------------------
// an explosion: a flash, a fireball of puffs, black smoke, sparks; on the ground a ring of heat and a scorch mark
function fxExplosion(x, y, z, r, ground) {
  const k = r / 6;
  fx('flash', x, y + 1, z, 0, 0, 0, 0.13, 2 + 3 * k, 4.5 + 6 * k);
  for (let i = 0; i < 11; i++) {
    const a = vrng() * 6.283, sp = (2 + vrng() * 7) * k;
    fx('explo', x + vspread(r * 0.25), y + 0.6 + vrng() * r * 0.3, z + vspread(r * 0.25), Math.cos(a) * sp, 2 + vrng() * 6 * k, Math.sin(a) * sp, 0.5 + vrng() * 0.35, 1.2 * k + 0.7, 3.4 * k + 1.3);
  }
  for (let i = 0; i < 8; i++) fx('billow', x + vspread(r * 0.3), y + 1.5, z + vspread(r * 0.3), vspread(1.5), 3 + vrng() * 4, vspread(1.5), 2.4 + vrng() * 1.6, 1.8 * k + 1, 5.5 * k + 2);
  for (let i = 0; i < 14; i++) fx('spark', x, y + 1, z, vspread(13 * k + 4), 6 + vrng() * 14, vspread(13 * k + 4), 0.5 + vrng() * 0.5, 0.36, 0.22);
  for (let i = 0; i < 8; i++) fx('ember', x + vspread(r * 0.3), y + 1, z + vspread(r * 0.3), vspread(6 * k + 2), vrand(5, 12), vspread(6 * k + 2), vrand(0.9, 1.6), 0.34, 0.2);
  // a second, smaller burst just after the first, a little off to one side
  for (let i = 0; i < 4; i++) fx('explo', x + vspread(r * 0.5), y + 2 + vrng() * r * 0.4, z + vspread(r * 0.5), vspread(2), 3 + vrng() * 3, vspread(2), 0.45, 0.6 + 0.5 * k, 2.2 * k + 1);
  if (ground) {
    fx('shock', x, 0.16, z, 0, 0, 0, 0.36, r * 0.3, r * 1.7);
    fx('scorch', x, 0.07, z, 0, 0, 0, 26, r * 0.55, r * 0.62);
    fx('ring', x, 0.12, z, 0, 0, 0, 0.6, r * 0.4, r * 2.1);
    if (typeof spawnPiece === 'function') for (let i = 0; i < 4 + Math.round(k * 3); i++) { // lumps of street and metal thrown up
      const a = vrng() * 6.283, sp = vrand(5, 12) * (0.6 + k * 0.5), g = 0.12 + vrng() * 0.14;
      spawnPiece(x + vspread(1.5), y + 1, z + vspread(1.5), Math.cos(a) * sp, vrand(9, 18), Math.sin(a) * sp, vrand(0.5, 1.1), g, g * 0.95, g * 0.9, 0);
    }
  }
  fxLight(x, y + 3, z, 12 + r * 2.6, 2.2, 1.2, 0.45, 0.55);
}
// the breath, one step of it: fireballs thrown down the cone, a white-hot core at the mouth, embers and smoke
function fxFlameJet(mx, my, mz, dx, dy, dz, range) {
  for (let k = 0; k < 3; k++) {
    const sp = range * 1.5 * vrand(0.85, 1.15), s = sp * 0.15;
    fx('jet', mx + vspread(0.3), my + vspread(0.25), mz + vspread(0.3), dx * sp + vspread(s), dy * sp + vspread(s), dz * sp + vspread(s), vrand(0.5, 0.68), 0.45, vrand(3.0, 4.2));
  }
  fx('glow', mx, my, mz, dx * 4, dy * 4, dz * 4, 0.06, 2.2, 2.6, 1.0, 0.85, 0.5, 1.2);
  if (vrng() < 0.4) fx('ember', mx + dx * range * 0.5, my + dy * range * 0.5, mz + dz * range * 0.5, dx * 8 + vspread(4), 3 + vrng() * 4, dz * 8 + vspread(4), vrand(0.6, 1.1), 0.3, 0.2);
  if (vrng() < 0.22) fx('smoke', mx + dx * range * 0.85, my + dy * range * 0.85 + 1, mz + dz * range * 0.85, dx * 3, 2.5, dz * 3, vrand(1.4, 2.0), 1.5, 4.6);
}
// fire on burning blocks: flames, tall smoke and embers, a fair share of them each step whatever the count
function fireVisuals() {
  const n = burning.length;
  if (!n) return;
  const each = (want, fn) => { let k = want; while (k > 0) { if (k < 1 && vrng() > k) break; k -= 1; fn(burning[Math.floor(vrng() * n)]); } };
  each(Math.min(16, n * 0.14), bl => fx('fire', bl.x + vspread(0.75), bl.y + 0.4 + vrng() * 0.8, bl.z + vspread(0.75), vspread(0.4), vrand(2.2, 4.2), vspread(0.4), vrand(0.5, 0.85), vrand(0.9, 1.5), 0.35));
  each(Math.min(2.6, n * 0.035), bl => fx('billow', bl.x + vspread(0.6), bl.y + 1.6, bl.z + vspread(0.6), 0.8 + vspread(0.5), vrand(2.4, 3.8), -0.3 + vspread(0.5), vrand(3.2, 4.8), 1.3, vrand(4.6, 7.0)));
  each(Math.min(1.6, n * 0.025), bl => fx('ember', bl.x, bl.y + 1.4, bl.z, vspread(2.5), vrand(4, 8), vspread(2.5), vrand(1.0, 1.9), 0.32, 0.2));
  fireSmoke();
}
// thick smoke: every burning building sends up a dark column from the top of its fire, bent by the city's wind; at night
// its foot glows with the fire under it. How much depends on the graphics (gfxSmoke), so it draws with FX_LOCAL.
const SMOKE = { by: new Map(), wind: { cdmx: [0.5, 0.2], nyc: [1.4, -0.6], tokyo: [0.4, 0.3], paris: [0.7, 0.4], rio: [-0.9, -0.8], cairo: [2.6, 0.9], gdl: [0.5, -0.3], london: [1.2, 0.8], rome: [0.6, -0.2] } };
function fireSmoke() {
  const amt = typeof gfxSmoke === 'function' ? gfxSmoke() : 1;
  if (amt <= 0 || !burning.length) return;
  const by = SMOKE.by; by.clear();
  for (const bl of burning) {
    let c = by.get(bl.b);
    if (!c) { c = { n: 0, x: 0, z: 0, top: 0 }; by.set(bl.b, c); }
    c.n++; c.x += bl.x; c.z += bl.z; if (bl.y > c.top) c.top = bl.y;
  }
  const w = SMOKE.wind[typeof CITY !== 'undefined' ? CITY.theme : ''] || [0.6, 0.3], night = SHARED.uNight.value;
  FX_LOCAL = true;
  let budget = 1.4 * amt;   // puffs this step, at most, over the whole city
  for (const [, c] of by) {
    if (budget <= 0) break;
    const want = Math.min(0.5, 0.05 + 0.035 * Math.sqrt(c.n)) * amt;
    if (Math.random() > want) continue;
    budget -= 1;
    const x = c.x / c.n, z = c.z / c.n, big = Math.min(1.8, 0.8 + 0.12 * Math.sqrt(c.n));
    const glow = night > 0.3 && Math.random() < 0.3, k = 0.82 + 0.3 * Math.random();
    const r = glow ? 0.3 * k : 0.13 * k, g = glow ? 0.15 * k : 0.12 * k, b = glow ? 0.08 * k : 0.12 * k;
    fx('plume', x + (Math.random() - 0.5) * 2.5, c.top + 1.5, z + (Math.random() - 0.5) * 2.5, w[0] * (0.7 + Math.random() * 0.6), 3 + Math.random() * 2.2, w[1] * (0.7 + Math.random() * 0.6),
      6.5 + Math.random() * 3, 2.2 * big, (7 + Math.random() * 4) * big, r, g, b);
  }
  FX_LOCAL = false;
}
// water thrown up where something heavy goes in
function fxSplash(x, z, n) {
  for (let k = 0; k < n; k++) { const a = vrng() * 6.283, sp = vrand(4, 13); fx('drop', x + Math.cos(a) * 3, 0, z + Math.sin(a) * 3, Math.cos(a) * sp, vrand(7, 17), Math.sin(a) * sp, vrand(0.9, 1.5), 0.45, 0.35); }
  for (let k = 0; k < 3; k++) { const a = vrng() * 6.283; fx('splash', x + Math.cos(a) * 3.5, 1.4, z + Math.sin(a) * 3.5, 0, 0, 0, 0.55, 2.6, 2.6); }
  fx('ripple', x, -0.92, z, 0, 0, 0, 1.6, 2, 11);
  for (let k = 0; k < 4; k++) fx('steam', x + vspread(3), 1, z + vspread(3), vspread(1), vrand(1, 3), vspread(1), 1.4, 1.5, 4.2);
}
// a foot coming down: dust and a ring on land, a ripple and drops in the water
function fxStep(x, z, wet, flood) {
  if (wet || flood > 0.25) {   // the sea, or a flooded street (agua.js): at the water's surface
    const y = wet ? -0.94 : flood + 0.08;
    fx('ripple', x, y, z, 0, 0, 0, 1.0, 1.2, 4.8);
    for (let k = 0; k < 5; k++) { const a = vrng() * 6.283, sp = vrand(2, 6); fx('drop', x, y + 0.44, z, Math.cos(a) * sp, vrand(5, 10), Math.sin(a) * sp, 0.7, 0.35, 0.3); }
    return;
  }
  fx('ring', x, 0.1, z, 0, 0, 0, 0.45, 1.0, 3.6);
  for (let k = 0; k < 5; k++) { const a = vrng() * 6.283, sp = vrand(2, 4.5); fx('dust', x + Math.cos(a), 0.5, z + Math.sin(a), Math.cos(a) * sp, vrand(0.6, 1.6), Math.sin(a) * sp, vrand(0.7, 1.1), 0.8, 2.0); }
}
function fxSparks(x, y, z, n, sp, name) {
  for (let k = 0; k < n; k++) fx(name || 'spark', x, y, z, vspread(sp), vrand(sp * 0.3, sp), vspread(sp), vrand(0.35, 0.7), 0.34, 0.2);
}
function fxMuzzle(x, y, z, size, light) {
  fx('muzzle', x, y, z, 0, 0, 0, 0.07, size, size * 1.2);
  fx('glow', x, y, z, 0, 0, 0, 0.08, size * 1.4, size * 1.6, 1.0, 0.75, 0.35, 0.8);
  if (light) fxLight(x, y, z, 9, 1.4, 0.9, 0.4, 0.14);
}

// a heavy blow: chunks of the wall it broke, thrown forward
function fxChunks(x, y, z, n, dx, dz) {
  for (let i = 0; i < n; i++) {
    const g = 0.45 + vrng() * 0.3;
    spawnPiece(x + vspread(1.5), y + vspread(1.5), z + vspread(1.5), dx * vrand(8, 16) + vspread(4), vrand(6, 13), dz * vrand(8, 16) + vspread(4), vrand(0.7, 1.4), g, g * 0.92, g * 0.88, 0);
  }
}
// a building comes down: big slabs fall off its top, a burst of pixel chips, a column of dust that rolls up,
// and a flash at its foot
function fxCollapse(b, sz) {
  const top = Math.max(4, b.ny * BS * 0.75), t = b.tint;
  const n = Math.min(12, 3 + Math.round(b.total / 12));
  for (let i = 0; i < n; i++) {
    const sh = 0.6 + vrng() * 0.25;
    spawnPiece(b.cx + vspread(b.nx), top * vrand(0.5, 1), b.cz + vspread(b.nz), vspread(9), vrand(4, 12), vspread(9), vrand(2.2, 3.4), t[0] * sh, t[1] * sh, t[2] * sh, vrng() * 0.25);
  }
  for (let i = 0; i < 18; i++) fx('chip', b.cx + vspread(b.nx), vrand(1, top), b.cz + vspread(b.nz), vspread(12), vrand(5, 15), vspread(12), vrand(0.9, 1.4), 0.45, 0.35, t[0] * 0.8, t[1] * 0.8, t[2] * 0.8);
  for (let i = 0; i < 6; i++) fx('billow', b.cx + vspread(b.nx * 0.8), vrand(1, top * 0.6), b.cz + vspread(b.nz * 0.8), vspread(2), vrand(3, 7), vspread(2), vrand(2.6, 3.8), 2.2 * sz, 7 * sz, 0.42, 0.38, 0.36);
  fx('flash', b.cx, 1.5, b.cz, 0, 0, 0, 0.12, 2, 5 * sz);
  fx('shock', b.cx, 0.15, b.cz, 0, 0, 0, 0.4, 2, 9 * sz);
  fxSparks(b.cx, 2, b.cz, 8, 10);
}
// the crab's boiling steam: white clouds that swell down the cone, hot drops and a few bubbles
function fxSteamJet(mx, my, mz, dx, dy, dz, range) {
  for (let k = 0; k < 3; k++) {
    const sp = range * 1.4 * vrand(0.8, 1.15), s = sp * 0.16;
    fx('steam', mx + vspread(0.3), my + vspread(0.3), mz + vspread(0.3), dx * sp + vspread(s), dy * sp + vspread(s), dz * sp + vspread(s), vrand(0.5, 0.7), 0.5, vrand(2.6, 3.8));
  }
  fx('glow', mx, my, mz, dx * 4, dy * 4, dz * 4, 0.06, 1.6, 2.2, 0.6, 1.0, 0.9, 0.9);
  if (vrng() < 0.6) fx('drop', mx, my, mz, dx * range + vspread(3), dy * range + 3, dz * range + vspread(3), vrand(0.6, 0.9), 0.35, 0.3, 0.8, 1.0, 1.0);
}
// the golem's lava: heavy glowing blobs that fall in an arc, sparks and black smoke
function fxLavaJet(mx, my, mz, dx, dy, dz, range) {
  for (let k = 0; k < 2; k++) {
    const sp = range * 1.25 * vrand(0.85, 1.1), s = sp * 0.12;
    fx('jet', mx + vspread(0.3), my, mz + vspread(0.3), dx * sp + vspread(s), dy * sp + vspread(s) + 2, dz * sp + vspread(s), vrand(0.55, 0.7), 0.5, vrand(2.2, 3.2), 1.0, 0.42, 0.12, 0.95);
  }
  if (vrng() < 0.7) fx('ember', mx, my, mz, dx * range * 1.2 + vspread(3), dy * range + 6, dz * range * 1.2 + vspread(3), vrand(0.8, 1.2), 0.7, 0.45, 1.0, 0.5, 0.1, 1.3);
  fx('glow', mx, my, mz, dx * 4, dy * 4, dz * 4, 0.06, 1.8, 2.4, 1.0, 0.5, 0.15, 1.1);
  if (vrng() < 0.25) fx('smoke', mx + dx * range * 0.6, my + dy * range * 0.6 + 1, mz + dz * range * 0.6, dx * 2, 2.5, dz * 2, vrand(1.4, 2.0), 1.4, 4.2, 0.12, 0.1, 0.1);
}
// the octopus's tentacles reaching out: a spray of sea water and ink along the arc in front
function fxTentacles(m, mx, my, mz, fwx, fwz, range) {
  const sw = Math.sin(uiT * 9) * 0.9, c = Math.cos(sw), s = Math.sin(sw);
  const ux = fwx * c - fwz * s, uz = fwz * c + fwx * s;
  for (let k = 0; k < 2; k++) {
    const d = range * vrand(0.3, 1);
    fx('drop', m.x + ux * d, vrand(2, 9), m.z + uz * d, -ux * 4 + vspread(3), vrand(3, 7), -uz * 4 + vspread(3), vrand(0.6, 0.9), 0.4, 0.3);
  }
  if (vrng() < 0.35) fx('smoke', m.x + ux * range * 0.7, vrand(2, 6), m.z + uz * range * 0.7, vspread(1), 1.5, vspread(1), vrand(1.0, 1.6), 1.2, 3.6, 0.16, 0.08, 0.2);
  if (vrng() < 0.3) fx('ripple', m.x + ux * range * 0.8, 0.2, m.z + uz * range * 0.8, 0, 0, 0, 0.7, 1, 4);
}
