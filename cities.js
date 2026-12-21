'use strict';
// Real cities. Each one is the same plots and roads as always, with its own buildings, colours and monuments,
// modelled by hand in blocks (no map data). A city number belongs to one city: placeCity (city.js) still moves the
// ordinary buildings around for each number, while the monuments keep their plots.
// Some numbers are secret: chance never lands on them, only typing the number (CIUDAD in the menu, or ?seed=)
// opens their city. 1810, the year the War of Independence began, opens Mexico City.
//
// A monument is an archetype in ARCH with a shape (the block's material at ix, iy, iz, or 0), a paint (the block's
// colour: [r, g, b] for smooth stone, [r, g, b, 1] for a painted wall with windows) and a deco (what stands on it:
// statues, domes, masts, as props that fall with the block they stand on). mon: true gives it its banner when it falls.

const SECRET_CITIES = { 1810: 'cdmx' };
// every other number is one of these, picked by a hash of the number; city 1, the made-up bay of the first
// version, is kept for the automated tests (?manual=1) and for whoever types 1
const PUBLIC_CITIES = ['cdmx', 'nyc', 'tokyo', 'paris', 'rio', 'cairo'];   // every number but 1 is one of the real cities (map-*.js)
function secretCity(n) { return !!SECRET_CITIES[n]; }
// the cities of the selector in MODO, in their order: each opens on its own number (the CDMX on 1810)
const REAL_CITIES = [{ key: 'cdmx', num: 1810 }];
function pickCity(key) {
  const c = REAL_CITIES.find(c => c.key === key); if (!c) return;
  if (c.num !== cityNum) { CITY_BACK.push(cityNum); if (CITY_BACK.length > 20) CITY_BACK.shift(); cityNum = c.num; reset(); }
  sfx('ui_change');
}
function cityTheme(n) {
  if (SECRET_CITIES[n]) return SECRET_CITIES[n];
  if (n === 1 || !PUBLIC_CITIES.length) return null;
  let h = Math.imul(n | 0, 2654435761) >>> 0; h ^= h >>> 13; h = Math.imul(h, 1597334677) >>> 0; h ^= h >>> 16;
  return PUBLIC_CITIES[(h >>> 0) % PUBLIC_CITIES.length];
}
// the HTML menus write in sentence case; the names of cities and monuments keep their capitals
function properNames(s) {
  for (const k in THEMES) { const L = THEMES[k].label; if (!L) continue; for (const w of L) { const i = s.toLowerCase().indexOf(w.toLowerCase()); if (i >= 0) s = s.slice(0, i) + w + s.slice(i + w.length); } }
  return s;
}
function cityLabel(n) { const T = THEMES[themeOf(n)]; return T && T.short ? T.short + ' · ' + n : String(n); }   // the canvas menus (tr() puts it in English)
function cityLine(n) {   // the HTML menus: "Ciudad 1810 · Ciudad de México"
  const T = THEMES[themeOf(n)];
  return t('Ciudad ', 'City ') + n + (T && T.label ? ' · ' + t(T.label[0], T.label[1]) : '');
}
// the English for what the city says on the HUD: its name as a round starts, and the banners when a monument falls
const CITY_EN = {}, CITY_EN_CASE = {};   // CITY_EN_CASE: the same English with its capitals, for the HTML menus (postales.js)
function cityWords(es, en) { CITY_EN[es.toUpperCase()] = en.toUpperCase(); CITY_EN_CASE[es.toUpperCase()] = en; }
cityWords('la torre del puerto', 'the harbor tower');
addEventListener('DOMContentLoaded', () => {   // i18n.js loads after this file
  if (typeof TR_RULES === 'undefined') return;
  const en = s => CITY_EN[s] || s;
  TR_RULES.unshift(
    [/^¡DERRIBASTE (.+)!$/, (m, a) => 'YOU TOPPLED ' + en(a) + '!'],
    [/^¡CAYÓ (.+)! SE APAGAN LAS LUCES$/, (m, a) => en(a) + ' FELL! THE LIGHTS GO OUT'],
    [new RegExp('^(' + Object.keys(THEMES).filter(k => THEMES[k].name).map(k => trEsc(THEMES[k].name)).join('|') + ')$'), (m, a) => en(a)]);
  TR_CACHE.clear(); TR_DONE.clear();
});

// ---- the colours that come back ----------------------------------------------------------------------------------
const C_GOLD = [1.45, 1.08, 0.38], C_BRONZE = [0.42, 0.34, 0.24], C_TINACO = [0.16, 0.16, 0.18];
const stone = (k) => [1.04 * k, 0.99 * k, 0.90 * k];
const pp = (kind, sup, x, y, z, sx, sy, sz, tint, o) => addProp(kind, sup.filter(Boolean).length ? sup : [null], x, y, z, sx, sy, sz, tint, o);

// a round dome of stacked drums, standing on y: r is its radius at the base, h its height
function dome(sup, x, y, z, r, tint, top, h) {
  h = h || r * 0.95;
  const n = 6;
  for (let k = 0; k < n; k++) {
    const a = k / n, rr = r * Math.sqrt(Math.max(0.04, 1 - a * a));
    pp('tank', sup, x, y + a * h, z, rr * 2, h / n + 0.02, rr * 2, tint);
  }
  if (top) { pp('tank', sup, x, y + h, z, r * 0.36, r * 0.32, r * 0.36, top); pp('spire', sup, x, y + h + r * 0.32, z, r * 0.24, r * 0.4, r * 0.24, top); }
}
// what is seen beyond the skyline: one group for each city that has one, shown while that city is in play
const BACKDROP = {};
function cityBackdrop() {
  for (const k in BACKDROP) BACKDROP[k].visible = false;
  const T = CITY.T;
  if (!T || !T.backdrop || typeof worldScene === 'undefined' || !worldScene) return;
  if (!BACKDROP[T.key]) { const g = new THREE.Group(); T.backdrop(g); farPieces(g); worldScene.add(g); BACKDROP[T.key] = g; }
  BACKDROP[T.key].visible = true;
}
// The skyline beyond the map is thousands of boxes: each instanced mesh of it is cut into slices around the city, so
// the GPU draws only the slices in front of the camera, and none of it is drawn into the sun's shadow map.
function farPieces(g) {
  const SL = 12, _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();
  for (const o of g.children.slice()) {
    if (!o.isInstancedMesh || o.count < 48) continue;
    const tint = o.geometry.attributes.aTint, geo = boxToIdx(o.geometry);
    geo.computeBoundingSphere();
    const r0 = geo.boundingSphere ? geo.boundingSphere.radius : 1;
    const parts = [];
    for (let i = 0; i < o.count; i++) {
      o.getMatrixAt(i, _m); _m.decompose(_p, _q, _s);
      const k = Math.floor(((Math.atan2(_p.z - 10, _p.x) / (2 * Math.PI)) + 1) * SL) % SL;
      (parts[k] = parts[k] || []).push(i);
    }
    for (const list of parts) {
      if (!list) continue;
      const pg = geo.clone();
      for (const n in pg.attributes) if (pg.attributes[n].isInstancedBufferAttribute) pg.deleteAttribute(n);
      const m = makeInstanced(pg, o.material, list.length, { tint: !!tint });
      const box = new THREE.Box3();
      list.forEach((i, j) => {
        o.getMatrixAt(i, _m); m.setMatrixAt(j, _m);
        _m.decompose(_p, _q, _s);
        const r = r0 * Math.max(_s.x, _s.y, _s.z);
        box.expandByPoint(_p.clone().addScalar(-r)); box.expandByPoint(_p.clone().addScalar(r));
        if (tint) for (let c = 0; c < 4; c++) m.geometry.attributes.aTint.array[j * 4 + c] = tint.array[i * 4 + c];
      });
      m.count = list.length; m.instanceMatrix.needsUpdate = true;
      if (tint) m.geometry.attributes.aTint.needsUpdate = true;
      m.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); m.frustumCulled = true;
      m.position.copy(o.position); m.updateMatrix();
      g.add(m);
    }
    g.remove(o); o.geometry.dispose();
  }
  g.traverse(o => { o.userData.noShadow = true; });
}
function farCone(g, x, z, r, h, tint, snow, seg) {
  const m = ps1Mat({ mat: 0, base: tint, texel: 8, fogMax: 0.6 });
  const geo = new THREE.ConeGeometry(r, h, seg || 9, 1); geo.translate(0, h / 2, 0);
  g.add(meshAt(geo, m, x, -1, z));
  if (snow) {
    const sh = h * snow, sr = r * snow;
    const sg = new THREE.ConeGeometry(sr * 1.02, sh, seg || 9, 1); sg.translate(0, sh / 2, 0);
    g.add(meshAt(sg, ps1Mat({ mat: 0, base: [1.6, 1.6, 1.7], texel: 8, fogMax: 0.5 }), x, h - sh - 1 + 0.3, z));
  }
}

// the blocks of a building at a floor
function floorBlocks(b, iy) { const out = []; for (let iz = 0; iz < b.nz; iz++) for (let ix = 0; ix < b.nx; ix++) { const bl = blockAt(b, ix, iy, iz); if (bl) out.push(bl); } return out; }
// a flat roof: a low wall round the edge and a black water tank (the tinaco of every roof in Mexico)
function azotea(b, d, tank) {
  const z0 = d.z0, x0 = d.x0;
  for (let ix = 0; ix < b.nx; ix++) {
    pp('box', [d.corner(ix, 0)], d.bx(ix), d.top, z0 + 0.15, 2.0, 0.45, 0.3, [b.tint[0] * 0.85, b.tint[1] * 0.85, b.tint[2] * 0.85]);
    pp('box', [d.corner(ix, b.nz - 1)], d.bx(ix), d.top, z0 + b.nz * BS - 0.15, 2.0, 0.45, 0.3, [b.tint[0] * 0.85, b.tint[1] * 0.85, b.tint[2] * 0.85]);
  }
  if (tank) {
    const tx = d.h1 < 0.5 ? 0 : b.nx - 1, tz = d.h2 < 0.5 ? 0 : b.nz - 1;
    pp('tank', [d.corner(tx, tz)], d.bx(tx), d.top, d.bz(tz), 1.5, 1.6, 1.5, C_TINACO);
    pp('box', [d.corner(tx, tz)], d.bx(tx), d.top + 1.6, d.bz(tz), 0.7, 0.2, 0.7, C_TINACO);
  }
  if (d.h3 < 0.5 && b.nx > 2) pp('box', [d.corner(1, 0), d.corner(1, b.nz - 1)], d.bx(1), d.top + 1.1, b.cz, 0.06, 0.06, b.nz * BS - 0.6, [0.8, 0.8, 0.8]);   // a washing line
}

// the old city by the bay keeps its plots; the real cities are drawn from their maps (map-*.js), with the toolkit below
function swapKeys(layout, map) { return layout.map(p => [p[0], p[1], p[2].map(it => [map[it[0]] || it[0], it[1], it[2]])]); }
function withPlots(layout, plots) { return layout.map(p => plots[p[0] + ',' + p[1]] ? [p[0], p[1], plots[p[0] + ',' + p[1]]] : p); }

// ---- a city from its real map ----------------------------------------------------------------------------------------
// Places are given in metres in the city's own frame: u along its main avenue, v across it (positive to the north side).
// S is the game's units per metre; (cx, cz) is where u = 0, v = 0 lands. The avenue runs along x, so every building
// stands square to it, as the blocks along it do.
function realFrame(S, cx, cz) {
  const F = { S, cx, cz };
  F.x = u => u * S + cx; F.z = v => -v * S + cz;
  F.u = x => (x - cx) / S; F.v = z => -(z - cz) / S;
  return F;
}
// a building from a rectangle in metres (u0..u1, v0..v1), snapped inside to the grid of blocks; null if too small
function lotItem(F, key, u0, u1, v0, v1, ny, a) {
  let xa = F.x(Math.min(u0, u1)), xb = F.x(Math.max(u0, u1)), za = F.z(Math.max(v0, v1)), zb = F.z(Math.min(v0, v1));
  const x0 = Math.ceil(xa / BS) * BS, z0 = Math.ceil(za / BS) * BS;
  const nx = Math.floor((xb - x0) / BS), nz = Math.floor((zb - z0) / BS);
  if (nx < 1 || nz < 1 || ny < 1) return null;
  if (x0 < -GOFF + 2 || x0 + nx * BS > GOFF - 2 || z0 < -GOFF + 2 || z0 + nz * BS > 62) return null;
  const A = Object.assign({ nx, nz, ny, key, name: 'edificio' }, a);
  A.nx = nx; A.nz = nz; A.ny = ny;
  ARCH[key] = A;
  return { a: A, x0, z0 };
}
// a building of a known size centred on a point (u, v): nx, nz in blocks
function siteItem(F, key, u, v, nx, nz, ny, a) {
  const x0 = Math.round((F.x(u) - nx * BS / 2) / BS) * BS, z0 = Math.round((F.z(v) - nz * BS / 2) / BS) * BS;
  const A = Object.assign({ nx, nz, ny, key }, a);
  ARCH[key] = A;
  return { a: A, x0, z0 };
}
// the map on the ground: a canvas over the whole ground (x -200..200, z -202..78), drawn in game units
const MAP_PX = 5;
function cityGround() {
  const T = CITY.T;
  if (CITY.plaza) CITY.plaza.visible = !(T && T.paint);
  if (CITY.pier) for (const o of CITY.pier) o.visible = !(T && T.paint);   // the bay's pier belongs to the bay
  SHARED.uMapZ.value = T && T.paint ? T.mapZ || 78 : 64;   // a real map covers the ground to its edge
  if (!T || !T.paint) { SHARED.uMapOn.value = 0; return; }
  if (!T.mapTex) {
    const c = document.createElement('canvas'); c.width = 400 * MAP_PX; c.height = 280 * MAP_PX;
    const g = c.getContext('2d');
    g.setTransform(MAP_PX, 0, 0, MAP_PX, 200 * MAP_PX, 202 * MAP_PX);
    T.paint(g);
    T.mapTex = new THREE.CanvasTexture(c);
    T.mapTex.magFilter = THREE.LinearFilter; T.mapTex.minFilter = THREE.LinearMipmapLinearFilter; T.mapTex.anisotropy = 4;
  }
  SHARED.uMapTex.value = T.mapTex; SHARED.uMapOn.value = 1;
}
// drawing helpers for a map, in the frame's metres
function mapPen(F, g) {
  const P = {
    line(pts, w, col, dash) {
      g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(F.x(p[0]), F.z(p[1])) : g.moveTo(F.x(p[0]), F.z(p[1])));
      g.lineWidth = w * F.S; g.strokeStyle = col; g.lineCap = dash ? 'butt' : 'butt'; g.lineJoin = 'round';
      g.setLineDash(dash ? dash.map(d => d * F.S) : []); g.stroke(); g.setLineDash([]);
    },
    rect(u0, u1, v0, v1, col) { g.fillStyle = col; g.fillRect(F.x(Math.min(u0, u1)), F.z(Math.max(v0, v1)), Math.abs(u1 - u0) * F.S, Math.abs(v1 - v0) * F.S); },
    circle(u, v, r, col) { g.beginPath(); g.arc(F.x(u), F.z(v), r * F.S, 0, Math.PI * 2); g.fillStyle = col; g.fill(); },
    ring(u, v, r, w, col, dash) { g.beginPath(); g.arc(F.x(u), F.z(v), r * F.S, 0, Math.PI * 2); g.lineWidth = w * F.S; g.strokeStyle = col; g.setLineDash(dash ? dash.map(d => d * F.S) : []); g.stroke(); g.setLineDash([]); },
    zebra(u, v, len, w, alongU) {   // a pedestrian crossing: stripes across the road
      g.fillStyle = '#d8d8dc';
      for (let k = -len / 2; k < len / 2; k += 1.6) {
        if (alongU) g.fillRect(F.x(u + k), F.z(v + w / 2), 0.8 * F.S, w * F.S); else g.fillRect(F.x(u - w / 2), F.z(v + k), w * F.S, 0.8 * F.S);
      }
    },
  };
  return P;
}
// a small hash for the same choice every time
function mh(a, b) { let h = Math.imul(a + 7, 2654435761) ^ Math.imul(b + 13, 1597334677); h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; return (h >>> 0) / 4294967296; }

// ---- typing a city's number: a small form over the picture (CIUDAD in the menu, or a digit key on the title) ----------
// streets that are not a grid: polylines in metres with half their width to the building line
function segDist(u, v, a, b) { const du = b[0] - a[0], dv = b[1] - a[1], L = du * du + dv * dv || 1; let t = ((u - a[0]) * du + (v - a[1]) * dv) / L; t = Math.max(0, Math.min(1, t)); return Math.hypot(u - a[0] - t * du, v - a[1] - t * dv); }
function streetDist(streets, u, v) {   // from a point to the nearest building line (negative on the street)
  let best = 1e9;
  for (const s of streets) { const P = s.pts; for (let i = 1; i < P.length; i++) { const d = segDist(u, v, P[i - 1], P[i]) - s.half; if (d < best) best = d; } }
  return best;
}
function nearestFront(streets, u, v) {   // the side of a building that faces its street
  const d = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([du, dv]) => streetDist(streets, u + du * 18, v + dv * 18));
  const k = d.indexOf(Math.min(...d));
  return k < 2 ? { ax: 'x', s: k === 0 ? 1 : -1 } : { ax: 'z', s: k === 2 ? -1 : 1 };
}
// the buildings between such streets: a grid of cells in metres, each lot one to three cells a side, wherever the land is
// free; o.zone(u, v, h, a, b) says what stands there (floors, mat, col, plain, kind) or null for nothing
function fillLots(F, add, key, o) {
  // the cells are the blocks of the game (BS units), so each lot keeps exactly the land it was given
  const C = BS / F.S, X0 = Math.ceil(Math.max(-98, Math.min(F.x(o.u0), F.x(o.u1))) / BS) * BS, Z0 = Math.ceil(Math.max(-98, Math.min(F.z(o.v0), F.z(o.v1))) / BS) * BS;
  const nu = Math.floor((Math.min(98, Math.max(F.x(o.u0), F.x(o.u1))) - X0) / BS), nv = Math.floor((Math.min(62, Math.max(F.z(o.v0), F.z(o.v1))) - Z0) / BS);
  const used = new Uint8Array(Math.max(0, nu * nv));
  const cu = i => F.u(X0 + (i + 0.5) * BS), cv = j => F.v(Z0 + (j + 0.5) * BS);
  const ok = (i, j) => i >= 0 && j >= 0 && i < nu && j < nv && !used[j * nu + i] && streetDist(o.streets, cu(i), cv(j)) > (o.gap || C * 0.42);
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    if (!ok(i, j)) continue;
    const h = mh(i * 7 + 3, j * 13 + 1), wi = 1 + Math.floor(h * (o.maxA || 3)), wj = 1 + Math.floor(mh(j * 5, i * 3) * (o.maxB || 3));
    let a = 1, b = 1;
    while (a < wi && ok(i + a, j)) a++;
    for (; b < wj; b++) { let all = true; for (let k = 0; k < a; k++) if (!ok(i + k, j + b)) all = false; if (!all) break; }
    for (let y = 0; y < b; y++) for (let x = 0; x < a; x++) used[(j + y) * nu + i + x] = 1;
    const ua = F.u(X0 + i * BS - 0.05), ub = F.u(X0 + (i + a) * BS + 0.05), vb = F.v(Z0 + j * BS - 0.05), va = F.v(Z0 + (j + b) * BS + 0.05);   // lotItem snaps inward
    if (o.reserved && o.reserved(ua, ub, va, vb)) continue;
    const z = o.zone((ua + ub) / 2, (va + vb) / 2, h, a, b); if (!z) continue;
    add(lotItem(F, key(), ua, ub, va, vb, z.floors, Object.assign({ lot: true, front: nearestFront(o.streets, (ua + ub) / 2, (va + vb) / 2) }, z)));
  }
}

function askCityNum(first) {
  if (document.getElementById('cityask')) return;
  const box = document.createElement('div'); box.id = 'cityask';
  box.innerHTML = '<form><label for="citynum">NÚMERO DE CIUDAD</label>' +
    '<input id="citynum" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" spellcheck="false" placeholder="' + cityNum + '">' +
    '<p>CADA NÚMERO ES UNA CIUDAD. DEL 1 AL 9999. ALGUNOS ESCONDEN UNA SORPRESA.</p>' +
    '<div class="b"><button type="submit">IR</button><button type="button" class="rnd">AL AZAR</button><button type="button" class="no">CANCELAR</button></div></form>';
  document.body.appendChild(box);
  const inp = box.querySelector('input'), form = box.querySelector('form');
  if (typeof first === 'string') inp.value = first;
  const close = () => { box.remove(); down.clear(); hit.clear(); };
  for (const ev of ['keydown', 'keyup']) box.addEventListener(ev, e => { e.stopPropagation(); if (ev === 'keydown' && e.key === 'Escape') close(); });
  box.querySelector('.no').addEventListener('click', close);
  box.querySelector('.rnd').addEventListener('click', () => { close(); otherCity(1); });
  inp.addEventListener('input', () => { inp.value = inp.value.replace(/[^0-9]/g, '').slice(0, 4); });
  form.addEventListener('submit', e => {
    e.preventDefault();
    const n = Math.floor(Number(inp.value));
    if (!(n >= 1 && n <= 9999)) { inp.value = ''; inp.placeholder = '1 A 9999'; return; }
    close();
    if (n !== cityNum) { CITY_BACK.push(cityNum); if (CITY_BACK.length > 20) CITY_BACK.shift(); cityNum = n; reset(); }
    if (secretCity(n)) { sfx('roar', 0.6); rumble(0.5, 160); } else sfx('ui_ok');
  });
  setTimeout(() => { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }, 30);
}
addEventListener('keydown', e => {   // on the title's main screen a digit opens the box with that digit in it
  if (!/^Digit[0-9]$/.test(e.code) && !/^Numpad[0-9]$/.test(e.code)) return;
  if (typeof scene === 'undefined' || scene !== 'title' || typeof UI === 'undefined' || UI.scr !== 'main' || inCamp() || mode === 'daily') return;
  if (document.getElementById('cityask') || document.getElementById('netask') || (typeof NET !== 'undefined' && NET.on) || (typeof TV !== 'undefined' && TV.on)) return;
  e.preventDefault(); askCityNum(e.code.slice(-1));
});
(function () {
  const css = document.createElement('style');
  css.textContent = `
#cityask { position: fixed; inset: 0; z-index: 20; display: flex; align-items: center; justify-content: center; background: rgba(10,4,16,0.55); }
#cityask form { background: #1a0c28; border: 2px solid #05020a; box-shadow: inset 0 2px 0 rgba(255,170,90,0.5), 0 6px 30px rgba(0,0,0,0.5); border-radius: 12px; padding: 18px; width: min(340px, 88vw);
  display: flex; flex-direction: column; gap: 12px; color: #ffd34a; font: 700 15px/1.2 ui-monospace, Menlo, monospace; text-align: center; }
#cityask input { font: 700 30px/1 ui-monospace, Menlo, monospace; letter-spacing: 0.3em; text-align: center; padding: 10px; border-radius: 8px; border: 2px solid #05020a; background: #f6efe0; color: #33261c; }
#cityask p { margin: 0; font-size: 12px; opacity: 0.8; }
#cityask .b { display: flex; gap: 8px; }
#cityask button { flex: 1; min-height: 46px; font: inherit; border-radius: 10px; border: 2px solid #05020a; background: rgba(150,40,20,0.95); color: #ffd34a; }
#cityask button.no, #cityask button.rnd { background: rgba(26,12,40,0.9); color: #fff; }
body.paint #cityask { background: rgba(70,45,25,0.35); }
body.paint #cityask form { background: #f6efe0; color: #6e3a08; border: 1.5px solid rgba(51,38,28,0.75); box-shadow: 0 2px 0 rgba(51,38,28,0.35), 0 10px 30px rgba(70,45,25,0.35); font-family: "Patrick Hand", "Comic Sans MS", cursive; font-size: 20px; }
body.paint #cityask p { font-size: 16px; }
body.paint #cityask input { border: 1.5px solid rgba(51,38,28,0.75); background: #fffaf0; }
body.paint #cityask button { font-family: "Permanent Marker", "Patrick Hand", cursive; border: 1.5px solid rgba(51,38,28,0.75); background: #c0392b; color: #fff7e6; }
body.paint #cityask button.no, body.paint #cityask button.rnd { background: #fffaf0; color: #33261c; }
`;
  document.head.appendChild(css);
})();
