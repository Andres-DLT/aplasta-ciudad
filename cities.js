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
function secretCity(n) { return !!SECRET_CITIES[n]; }
function cityTheme(n) { return SECRET_CITIES[n] || null; }
function cityLabel(n) { const T = THEMES[themeOf(n)]; return T && T.short ? T.short + ' · ' + n : String(n); }   // the canvas menus (tr() puts it in English)
function cityLine(n) {   // the HTML menus: "Ciudad 1810 · Ciudad de México"
  const T = THEMES[themeOf(n)];
  return t('Ciudad ', 'City ') + n + (T && T.label ? ' · ' + t(T.label[0], T.label[1]) : '');
}
// the English for what the city says on the HUD: its name as a round starts, and the banners when a monument falls
const CITY_EN = {};
function cityWords(es, en) { CITY_EN[es.toUpperCase()] = en.toUpperCase(); }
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
  if (!BACKDROP[T.key]) { const g = new THREE.Group(); T.backdrop(g); worldScene.add(g); BACKDROP[T.key] = g; }
  BACKDROP[T.key].visible = true;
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

// ---- Mexico City ---------------------------------------------------------------------------------------------------
// The Angel of Independence stands in the middle of its roundabout, with the glass towers of Paseo de la Reforma
// round it; the Palace of Fine Arts, the Monument to the Revolution and the Torre Latinoamericana nearby; the
// rest is old red tezontle stone with grey cantera trim, and houses painted Mexican pink, yellow and blue.
ARCH.MX_ANGEL = {
  nx: 6, nz: 6, ny: 11, mat: 2, name: 'el Ángel de la Independencia', mon: true,
  shape: (ix, iy, iz) => {
    if (iy === 0) return 2;                                                   // the steps
    if (iy <= 2) return ix >= 1 && ix <= 4 && iz >= 1 && iz <= 4 ? 2 : 0;     // the pedestal
    return ix >= 2 && ix <= 3 && iz >= 2 && iz <= 3 ? 2 : 0;                  // the column
  },
  paint: (ix, iy) => iy === 10 ? C_GOLD : iy === 3 ? stone(0.8) : iy >= 4 && iy % 3 === 1 ? stone(0.82) : stone(iy === 0 ? 0.88 : 0.96),
  deco(b, d) {
    const top = floorBlocks(b, 10), cx = b.cx, cz = b.cz, y = 11 * BS;
    // the winged Victory in gold: the body, the wings spread, the laurel wreath held high and the broken chain
    pp('box', top, cx, y, cz, 0.9, 0.9, 0.9, C_GOLD);
    pp('box', top, cx, y + 0.9, cz, 0.8, 2.2, 0.7, C_GOLD);
    pp('box', top, cx, y + 3.1, cz, 0.55, 0.6, 0.55, C_GOLD);
    for (const s of [-1, 1]) {
      pp('box', top, cx + s * 1.05, y + 1.9, cz - 0.3, 1.3, 1.5, 0.18, C_GOLD);
      pp('box', top, cx + s * 1.75, y + 2.7, cz - 0.4, 0.9, 1.1, 0.15, C_GOLD);
    }
    pp('box', top, cx + 0.55, y + 2.8, cz + 0.1, 0.25, 1.5, 0.25, C_GOLD);
    pp('box', top, cx + 0.55, y + 4.3, cz + 0.1, 0.8, 0.22, 0.22, C_GOLD);
    pp('box', top, cx - 0.55, y + 1.6, cz + 0.2, 0.2, 1.0, 0.2, C_GOLD);
    // the capital, a little wider than the column
    pp('box', top, cx, 10 * BS - 0.25, cz, 4.4, 0.3, 4.4, C_GOLD);
    // the four bronze figures on the corners of the pedestal, and the lion led by a child at the front
    const ped = floorBlocks(b, 2), py = 3 * BS;
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      pp('box', ped, cx + sx * 3.2, py, cz + sz * 3.2, 1.2, 1.6, 1.2, C_BRONZE);
      pp('box', ped, cx + sx * 3.2, py + 1.6, cz + sz * 3.2, 0.6, 0.6, 0.6, C_BRONZE);
    }
    const st = floorBlocks(b, 0);
    pp('box', st, cx, BS, cz + 5.2, 1.0, 1.1, 2.4, C_BRONZE);
    pp('box', st, cx, BS + 1.1, cz + 6.0, 0.8, 0.8, 0.8, C_BRONZE);
    pp('box', st, cx + 0.9, BS, cz + 5.4, 0.45, 1.6, 0.45, C_BRONZE);
    // the names of the heroes in gold letters round the pedestal
    for (const s of [-1, 1]) {
      pp('box', ped, cx, 2 * BS, cz + s * 4.05, 4.5, 0.35, 0.1, C_GOLD);
      pp('box', ped, cx + s * 4.05, 2 * BS, cz, 0.1, 0.35, 4.5, C_GOLD);
    }
  },
};
ARCH.MX_BELLAS = {
  nx: 7, nz: 5, ny: 3, mat: 2, name: 'el Palacio de Bellas Artes', mon: true,
  shape: (ix, iy, iz) => iy < 2 ? 2 : ix >= 2 && ix <= 4 && iz >= 1 && iz <= 3 ? 2 : 0,
  paint: (ix, iy) => iy < 2 ? [1.18, 1.13, 1.02, 1] : [1.16, 1.12, 1.04],
  deco(b, d) {
    const DOME = [1.35, 0.72, 0.22], TOPC = [1.3, 1.0, 0.4];
    const drum = floorBlocks(b, 2), roof = floorBlocks(b, 1);
    dome(drum, b.cx, 3 * BS, b.cz, 3.0, DOME, TOPC, 3.6);
    pp('box', drum, b.cx, 3 * BS + 4.6, b.cz, 0.5, 1.0, 0.5, TOPC);    // the eagle on the lantern
    for (const [ix, iz] of [[0, 0], [6, 0], [0, 4], [6, 4]]) dome([blockAt(b, ix, 1, iz)], d.bx(ix), 2 * BS, d.bz(iz), 0.8, DOME, null, 0.9);
    // the front: columns and an arch over the doors, toward the nearest street
    const fz = d.z0 + b.nz * BS + 0.25;
    for (let k = 0; k < 6; k++) pp('box', roof, d.x0 + 3 + k * 1.6, 0, fz, 0.35, 3.4, 0.35, [1.2, 1.16, 1.05]);
    pp('box', roof, b.cx, 3.4, fz, 9.6, 0.45, 0.6, [1.2, 1.16, 1.05]);
    pp('box', roof, b.cx, 2 * BS, fz - 0.1, b.nx * BS, 0.5, 0.4, [1.1, 1.05, 0.95]);
    pp('roof', roof, b.cx, 3.85, fz - 0.05, 4.2, 1.1, 0.6, [1.2, 1.16, 1.05]);
  },
};
ARCH.MX_REVO = {
  nx: 6, nz: 6, ny: 7, mat: 2, name: 'el Monumento a la Revolución', mon: true,
  shape: (ix, iy, iz) => {
    const leg = (ix < 2 || ix > 3) && (iz < 2 || iz > 3);
    if (iy <= 3) return leg ? 2 : 0;                                         // four pillars
    if (iy === 4) return 2;                                                   // the vault over them
    return ix >= 1 && ix <= 4 && iz >= 1 && iz <= 4 ? 2 : 0;                  // the base of the dome
  },
  paint: (ix, iy) => iy === 4 ? [0.86, 0.76, 0.62] : iy >= 5 ? [0.8, 0.72, 0.6] : [0.7, 0.62, 0.52],
  deco(b, d) {
    const base = floorBlocks(b, 6), vault = floorBlocks(b, 4);
    dome(base, b.cx, 7 * BS, b.cz, 3.6, [0.5, 0.76, 0.64], null, 3.4);
    pp('tank', base, b.cx, 7 * BS + 3.3, b.cz, 1.3, 1.5, 1.3, [0.5, 0.76, 0.64]);   // the lantern
    pp('spire', base, b.cx, 7 * BS + 4.8, b.cz, 1.0, 1.2, 1.0, [0.5, 0.76, 0.64]);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {         // the sculpture groups on the corners
      pp('box', vault, b.cx + sx * 4.8, 5 * BS, b.cz + sz * 4.8, 1.6, 1.8, 1.6, [0.62, 0.56, 0.48]);
      pp('box', vault, b.cx + sx * 4.8, 5 * BS + 1.8, b.cz + sz * 4.8, 0.7, 0.8, 0.7, [0.62, 0.56, 0.48]);
    }
    for (const s of [-1, 1]) {                                               // the frieze
      pp('box', vault, b.cx, 4 * BS + 0.6, b.cz + s * 6.05, 11.6, 0.6, 0.1, [0.62, 0.56, 0.48]);
      pp('box', vault, b.cx + s * 6.05, 4 * BS + 0.6, b.cz, 0.1, 0.6, 11.6, [0.62, 0.56, 0.48]);
    }
  },
};
ARCH.MX_LATINO = {
  nx: 4, nz: 4, ny: 16, mat: 3, name: 'la Torre Latinoamericana', main: true, mon: true,
  shape: (ix, iy, iz) => iy < 14 ? 3 : ix >= 1 && ix <= 2 && iz >= 1 && iz <= 2 ? 3 : 0,
  paint: () => null,
  deco(b, d) {
    const top = floorBlocks(b, 15), deck = floorBlocks(b, 13);
    pp('box', top, b.cx, 16 * BS, b.cz, 2.2, 1.6, 2.2, [0.5, 0.54, 0.6]);
    pp('box', top, b.cx, 16 * BS + 1.6, b.cz, 0.45, 9, 0.45, [0.7, 0.72, 0.76], { blink: true });
    pp('box', deck, b.cx, 14 * BS - 0.2, b.cz, 8.6, 0.4, 8.6, [0.55, 0.58, 0.64]);      // the viewpoint's ledge
    for (let iy = 2; iy < 14; iy += 3) pp('box', floorBlocks(b, iy), b.cx, iy * BS - 0.1, b.cz, 8.3, 0.25, 8.3, [0.42, 0.46, 0.52]);
    pp('box', floorBlocks(b, 0), b.cx, 2.2, d.z0 + b.nz * BS + 0.5, b.nx * BS, 0.3, 1.0, [0.35, 0.38, 0.44]);
  },
};
// the old centre: red tezontle walls, grey cantera round the windows and on the corners, a flat roof
ARCH.MX_COL = {
  nx: 4, nz: 4, ny: 3, mat: 2, name: 'casona de tezontle',
  deco(b, d) {
    azotea(b, d, d.h2 < 0.6);
    for (let iy = 1; iy < b.ny; iy++) for (const r of frontRow(b, iy, d.f)) if (r.bl) {   // stone balconies
      const ox = d.f.ax === 'x' ? d.f.s * 0.35 : 0, oz = d.f.ax === 'z' ? d.f.s * 0.35 : 0;
      pp('box', [r.bl], r.x + ox, iy * BS, r.z + oz, d.f.ax === 'x' ? 0.7 : 1.4, 0.15, d.f.ax === 'x' ? 1.4 : 0.7, [0.78, 0.74, 0.68]);
      pp('box', [r.bl], r.x + ox * 2, iy * BS + 0.15, r.z + oz * 2, d.f.ax === 'x' ? 0.08 : 1.4, 0.55, d.f.ax === 'x' ? 1.4 : 0.08, [0.18, 0.18, 0.2]);
    }
    for (const [ix, iz] of [[0, 0], [b.nx - 1, 0], [0, b.nz - 1], [b.nx - 1, b.nz - 1]]) {   // cantera on the corners
      const col = []; for (let iy = 0; iy < b.ny; iy++) col.push(blockAt(b, ix, iy, iz));
      pp('box', col, d.x0 + (ix ? b.nx * BS : 0), 0, d.z0 + (iz ? b.nz * BS : 0), 0.5, b.ny * BS, 0.5, [0.78, 0.74, 0.68]);
    }
    pp('box', d.all, b.cx, d.top - 0.35, b.cz, b.nx * BS + 0.3, 0.35, b.nz * BS + 0.3, [0.78, 0.74, 0.68]);
  },
};
const MX_HOUSE = [[1.25, 0.42, 0.72], [1.2, 0.98, 0.42], [0.42, 0.62, 1.15], [1.15, 0.55, 0.32], [0.5, 0.95, 0.75], [0.95, 0.45, 0.95]];
const MX_TEZONTLE = [[0.82, 0.36, 0.30, 1], [0.74, 0.30, 0.27, 1], [0.88, 0.44, 0.36, 1]];
const MX_CONCRETE = [[1.05, 1.0, 0.92, 1], [0.95, 0.92, 0.88, 1], [1.12, 1.02, 0.82, 1], [0.9, 0.94, 1.0, 1]];

// the same plots as the city by the bay, with the monuments on six of them
function swapKeys(layout, map) { return layout.map(p => [p[0], p[1], p[2].map(it => [map[it[0]] || it[0], it[1], it[2]])]); }
function withPlots(layout, plots) { return layout.map(p => plots[p[0] + ',' + p[1]] ? [p[0], p[1], plots[p[0] + ',' + p[1]]] : p); }

cityWords('Ciudad de México', 'Mexico City'); cityWords('CDMX', 'CDMX');
cityWords('el Ángel de la Independencia', 'the Angel of Independence'); cityWords('el Palacio de Bellas Artes', 'the Palace of Fine Arts');
cityWords('el Monumento a la Revolución', 'the Monument to the Revolution'); cityWords('la Torre Latinoamericana', 'the Torre Latinoamericana');
THEMES.cdmx = {
  key: 'cdmx', name: 'CIUDAD DE MÉXICO', short: 'CDMX', label: ['Ciudad de México', 'Mexico City'], midMon: true,
  layout: withPlots(swapKeys(LAYOUT, { A44: 'MX_COL' }), {
    '0,0': [['MX_ANGEL', 1, 1]],
    '48,48': [['MX_LATINO', 2, 2], ['SHOP', 0, 6], ['SHOP', 6, 0]],
    '48,0': [['MX_BELLAS', 0, 1]],
    '24,-24': [['MX_REVO', 1, 1]],
    '-24,0': [['SKY', 0, 0], ['G44S', 4, 4], ['SHOP', 5, 0]],   // the glass towers of Reforma, either side of the Angel
    '24,0': [['G33T', 0, 0], ['SKY', 4, 4], ['SHOP', 4, 0], ['SHOP', 0, 5]],
  }),
  fixed: ['48,48', '0,0', '48,24', '48,-24', '48,0', '24,-24', '-24,0', '24,0'],
  skyH: 0.6,
  skyWall: [[1.0, 0.95, 0.86], [0.86, 0.82, 0.78], [1.05, 0.9, 0.72], [0.78, 0.5, 0.42], [0.95, 0.75, 0.62]],
  skyGlass: [[0.85, 0.95, 1.05], [0.95, 1.0, 1.0]],
  backdrop(g) {   // the volcanoes over the valley: Popocatépetl, a cone with snow, and Iztaccíhuatl, the sleeping woman
    farCone(g, -150, -330, 130, 125, [0.38, 0.4, 0.55], 0.3, 13);
    farCone(g, 10, -360, 85, 70, [0.42, 0.44, 0.58], 0.24, 9);
    farCone(g, 90, -370, 95, 84, [0.42, 0.44, 0.58], 0.24, 9);
    farCone(g, 170, -360, 80, 62, [0.42, 0.44, 0.58], 0.22, 9);
  },
  cars: [[0.95, 0.35, 0.55], [0.96, 0.92, 0.88], [0.85, 0.18, 0.15], [0.2, 0.4, 0.85], [0.62, 0.64, 0.7], [0.18, 0.18, 0.22], [0.95, 0.35, 0.55]],  // pink and white: the city's taxis
  tint(b, r) {
    if (b.key === 'MX_COL') return { c: MX_TEZONTLE[Math.floor(r() * MX_TEZONTLE.length)], plain: true };
    if (b.key === 'H3' || b.key === 'ROW' || b.key === 'SHOP') return { c: MX_HOUSE[Math.floor(r() * MX_HOUSE.length)] };
    if (b.key === 'APT' || b.key === 'T33' || b.key === 'O44' || b.key === 'CHURCH' || b.key === 'LOFF') {
      if (b.key === 'CHURCH') return { c: [0.86, 0.4, 0.32, 1], plain: true };   // a colonial church in tezontle
      return { c: MX_CONCRETE[Math.floor(r() * MX_CONCRETE.length)], plain: true };
    }
    return null;
  },
  deco(b, d) {   // houses and flats: flat roofs with their black water tank, not pitched ones
    if (b.key === 'H3') {
      azotea(b, d, true);
      if (d.h3 > 0.55) awning(b, d.f, AWNING[Math.floor(d.h1 * AWNING.length)], 1.6);
      return true;
    }
    if (b.key === 'APT' || b.key === 'T33') {
      azotea(b, d, true);
      for (let iy = 1; iy < b.ny; iy++) for (const r of frontRow(b, iy, d.f)) {
        if (!r.bl) continue;
        const ox = d.f.ax === 'x' ? d.f.s * 0.45 : 0, oz = d.f.ax === 'z' ? d.f.s * 0.45 : 0, y = iy * BS;
        addProp('box', [r.bl], r.x + ox, y, r.z + oz, d.f.ax === 'x' ? 0.9 : 1.6, 0.18, d.f.ax === 'x' ? 1.6 : 0.9, [0.62, 0.6, 0.6]);
        addProp('box', [r.bl], r.x + ox * 2, y + 0.18, r.z + oz * 2, d.f.ax === 'x' ? 0.08 : 1.6, 0.6, d.f.ax === 'x' ? 1.6 : 0.08, [0.2, 0.2, 0.22]);
      }
      return true;
    }
    return false;
  },
};

// ---- typing a city's number: a small form over the picture (CIUDAD in the menu, or a digit key on the title) ----------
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
