'use strict';
// MODS (AJUSTES › MODS): six parody characters you can switch on, giant caricatures drawn in the same boxes as the
// monsters. Off by default; on, they join the monster list everywhere (one player, two players, VS, online, the TV).
// They are parodies with no relation to the real people: the menus say so. All six get the same treatment: a big
// head, a suit or their usual clothes, one prop and one light-hearted special tied to something well known about them.
// Each reuses a special the game already has (so VS, online and the army all work the same), with its own look.

const MODS_KEY = 'aplasta-ciudad-mods';
const PARODY_ORDER = ['sheinbaum', 'amlo', 'epn', 'trump', 'putin', 'musk'];
const MODS = { on: false };
try { MODS.on = localStorage.getItem(MODS_KEY) === '1'; } catch (e) { /* no storage */ }

Object.assign(MON, {
  sheinbaum: {
    name: 'CLAUDIA SHEINBAUM', tag: 'SHEINBAUM', line: 'CIENTÍFICA · SU ENERGÍA SOLAR DERRITE VIDRIO Y CONCRETO', parody: true, vs: 1.32,
    hp: 1.1, armor: 0.95, walk: 1.05, water: 1, rad: 2.5, stepShake: 0.8, stomp: 1,
    punch: { kind: 'fist', reach: 1, radius: 0.95, dmg: 1.5 },
    special: 'lava', jet: 'solar', own: 'sol', noPuddle: true, spName: 'SOL', spLong: 'ENERGÍA SOLAR', range: 1.05, angle: 0.8, cost: 0.95,
    mouthY: 12.4, mouthF: 6.2, startZ: 86, fist: [0, -3.4, 0.3],
    beam: [1.0, 0.86, 0.35], beamHex: '#ffd45a', roar: [210, 110, 300, 'triangle'], hiss: 900, glowRgb: [1.6, 1.25, 0.45],
    stats: [3, 3, 4],
  },
  amlo: {
    name: 'AMLO', tag: 'AMLO', line: 'BEISBOLERO · BATEA EDIFICIOS Y CORRE AL HOME ATRAVESANDO MANZANAS', parody: true, vs: 0.96,
    hp: 1.2, armor: 0.85, walk: 0.95, water: 1, rad: 2.6, stepShake: 1, stomp: 1,
    punch: { kind: 'wing', reach: 1.0, radius: 0.98, dmg: 1.2 },
    special: 'charge', own: 'home', spName: 'AL HOME', spLong: 'CARRERA AL HOME', range: 1, angle: 1, cost: 1.35,
    mouthY: 15, mouthF: 3, startZ: 86, fist: [0, -3.4, 0.3],
    beam: [1.0, 0.95, 0.85], beamHex: '#fff2d8', roar: [150, 80, 200, 'triangle'], hiss: 600,
    stats: [4, 3, 3],
  },
  epn: {
    name: 'ENRIQUE PEÑA NIETO', tag: 'PEÑA NIETO', line: 'REFORMISTA · SU LLUVIA DE REFORMAS TUMBA VIDRIO Y MADERA', parody: true, vs: 0.95,
    hp: 1.1, armor: 0.95, walk: 1.0, water: 1, rad: 2.5, stepShake: 0.9, stomp: 1,
    punch: { kind: 'fist', reach: 1, radius: 1, dmg: 1.5 },
    special: 'steam', jet: 'paper', own: 'tramite', spName: 'REFORMAS', spLong: 'LLUVIA DE REFORMAS', range: 0.95, angle: 1.1, cost: 0.95,
    mouthY: 12.4, mouthF: 6.2, startZ: 86, fist: [0, -3.4, 0.3],
    beam: [0.92, 0.95, 1.0], beamHex: '#eaf0ff', roar: [170, 90, 240, 'triangle'], hiss: 2400,
    stats: [3, 3, 3],
  },
  trump: {
    name: 'DONALD TRUMP', tag: 'TRUMP', line: 'GOLFISTA · SU PELOTA DE GOLF REBOTA DE EDIFICIO EN EDIFICIO', parody: true, vs: 0.77,
    hp: 1.25, armor: 0.9, walk: 0.9, water: 1, rad: 2.7, stepShake: 1.2, stomp: 1.05,
    punch: { kind: 'horn', reach: 1.05, radius: 0.9, dmg: 1.5 },
    special: 'shock', jet: 'golf', own: 'rebote', spName: 'GOLF', spLong: 'TIRO DE GOLF', range: 1.2, angle: 0.9, cost: 1.0,
    mouthY: 8.5, mouthF: 5.4, startZ: 86, fist: [0, -3.4, 0.3],
    beam: [1.0, 0.85, 0.4], beamHex: '#ffd66a', roar: [120, 60, 160, 'sawtooth'], hiss: 1200, arcRgb: [1.0, 1.0, 0.95], glowRgb: [1.4, 1.4, 1.3],
    stats: [4, 4, 2],
  },
  putin: {
    name: 'VLADÍMIR PUTIN', tag: 'PUTIN', line: 'JUDOKA · SU LLAVE DE JUDO SACUDE LA CALLE Y SU INVIERNO CONGELA', parody: true, vs: 0.78,
    hp: 1.15, armor: 0.9, walk: 0.95, water: 0.9, rad: 2.6, stepShake: 1.3, stomp: 1.2,
    punch: { kind: 'slam', reach: 0.9, radius: 1.15, dmg: 1.4 },
    special: 'ice', own: 'llave', spName: 'INVIERNO', spLong: 'INVIERNO RUSO', range: 0.95, angle: 1.05, cost: 0.95,
    mouthY: 12.4, mouthF: 6.2, startZ: 86, fist: [0, -3.4, 0.3],
    beam: [0.75, 0.92, 1.0], beamHex: '#bfeaff', roar: [100, 50, 140, 'sawtooth'], hiss: 4600,
    stats: [3, 4, 3],
  },
  musk: {
    name: 'ELON MUSK', tag: 'MUSK', line: 'COHETERO · SU PROPULSOR DE COHETE QUEMA LO QUE TIENE ENFRENTE', parody: true, vs: 1.34,
    hp: 0.9, armor: 1.05, walk: 1.15, water: 1.1, rad: 2.5, stepShake: 0.7, stomp: 0.9,
    punch: { kind: 'fist', reach: 1, radius: 1, dmg: 1.5 },
    special: 'fire', jet: 'rocket', own: 'propulsor', spName: 'COHETE', spLong: 'PROPULSOR DE COHETE', range: 1.1, angle: 0.85, cost: 1.0,
    mouthY: 12.4, mouthF: 6.6, startZ: 86, fist: [0, -3.4, 0.3],
    beam: [0.6, 0.8, 1.0], beamHex: '#9cc8ff', roar: [190, 100, 260, 'square'], hiss: 3000, glowRgb: [0.9, 1.1, 1.6],
    stats: [2, 3, 5],
  },
});
// what they say, in English (i18n.js adds these to its own)
const MODS_WORDS = [
  ['VLADÍMIR PUTIN', 'VLADIMIR PUTIN'], ['PEÑA NIETO', 'PEÑA NIETO'],
  ['CIENTÍFICA · SU ENERGÍA SOLAR DERRITE VIDRIO Y CONCRETO', 'SCIENTIST · HER SOLAR POWER MELTS GLASS AND CONCRETE'],
  ['BEISBOLERO · BATEA EDIFICIOS Y CORRE AL HOME ATRAVESANDO MANZANAS', 'BASEBALL FAN · BATS BUILDINGS AND RUNS FOR HOME THROUGH WHOLE BLOCKS'],
  ['REFORMISTA · SU LLUVIA DE REFORMAS TUMBA VIDRIO Y MADERA', 'REFORMER · HIS STORM OF REFORMS KNOCKS DOWN GLASS AND WOOD'],
  ['GOLFISTA · SU PELOTA DE GOLF REBOTA DE EDIFICIO EN EDIFICIO', 'GOLFER · HIS GOLF BALL BOUNCES FROM BUILDING TO BUILDING'],
  ['JUDOKA · SU LLAVE DE JUDO SACUDE LA CALLE Y SU INVIERNO CONGELA', 'JUDOKA · HIS JUDO THROW SHAKES THE STREET AND HIS WINTER FREEZES'],
  ['COHETERO · SU PROPULSOR DE COHETE QUEMA LO QUE TIENE ENFRENTE', 'ROCKETEER · HIS ROCKET BOOSTER BURNS WHATEVER IS AHEAD'],
  ['SU ENERGÍA SOLAR DERRITE VIDRIO Y CONCRETO', 'HER SOLAR POWER MELTS GLASS AND CONCRETE'], ['BATEA EDIFICIOS Y CORRE AL HOME ATRAVESANDO MANZANAS', 'BATS BUILDINGS AND RUNS FOR HOME THROUGH WHOLE BLOCKS'],
  ['SU LLUVIA DE REFORMAS TUMBA VIDRIO Y MADERA', 'HIS STORM OF REFORMS KNOCKS DOWN GLASS AND WOOD'], ['SU PELOTA DE GOLF REBOTA DE EDIFICIO EN EDIFICIO', 'HIS GOLF BALL BOUNCES FROM BUILDING TO BUILDING'],
  ['SU LLAVE DE JUDO SACUDE LA CALLE Y SU INVIERNO CONGELA', 'HIS JUDO THROW SHAKES THE STREET AND HIS WINTER FREEZES'], ['SU PROPULSOR DE COHETE QUEMA LO QUE TIENE ENFRENTE', 'HIS ROCKET BOOSTER BURNS WHATEVER IS AHEAD'],
  ['CIENTÍFICA', 'SCIENTIST'], ['BEISBOLERO', 'BASEBALL FAN'], ['REFORMISTA', 'REFORMER'], ['GOLFISTA', 'GOLFER'], ['JUDOKA', 'JUDOKA'], ['COHETERO', 'ROCKETEER'],
  ['ENERGÍA SOLAR', 'SOLAR POWER'], ['CARRERA AL HOME', 'HOME RUN DASH'], ['LLUVIA DE REFORMAS', 'STORM OF REFORMS'], ['TIRO DE GOLF', 'GOLF SHOT'],
  ['INVIERNO RUSO', 'RUSSIAN WINTER'], ['PROPULSOR DE COHETE', 'ROCKET BOOSTER'],
  ['SOL', 'SUN'], ['AL HOME', 'HOME RUN'], ['REFORMAS', 'REFORMS'], ['INVIERNO', 'WINTER'], ['COHETE', 'ROCKET'],
  ['PERSONAJES DE PARODIA ACTIVADOS', 'PARODY CHARACTERS ON'], ['PERSONAJES DE PARODIA APAGADOS', 'PARODY CHARACTERS OFF'],
  ['ACTIVA LOS PERSONAJES DE PARODIA PRIMERO', 'TURN ON THE PARODY CHARACTERS FIRST'], ['PARODIA: SÍ', 'PARODY: ON'], ['PARODIA: NO', 'PARODY: OFF'],
  ['PERSONAJES DE PARODIA, SIN RELACIÓN CON LAS PERSONAS REALES: SHEINBAUM, AMLO, PEÑA NIETO, TRUMP, PUTIN Y MUSK. ACTIVADOS, SALEN EN LA LISTA DE MONSTRUOS.', 'PARODY CHARACTERS, WITH NO RELATION TO THE REAL PEOPLE: SHEINBAUM, AMLO, PEÑA NIETO, TRUMP, PUTIN AND MUSK. ON, THEY SHOW UP IN THE MONSTER LIST.'],
];
const MODS_INFO = 'PERSONAJES DE PARODIA, SIN RELACIÓN CON LAS PERSONAS REALES: SHEINBAUM, AMLO, PEÑA NIETO, TRUMP, PUTIN Y MUSK. ACTIVADOS, SALEN EN LA LISTA DE MONSTRUOS.';   // menu.js
// their names keep their capitals in the HTML menus, which write the rest in sentence case
const PARODY_PROPER = ['Claudia Sheinbaum', 'Sheinbaum', 'AMLO', 'Enrique Peña Nieto', 'Peña Nieto', 'Donald Trump', 'Trump', 'Vladímir Putin', 'Vladimir Putin', 'Putin', 'Elon Musk', 'Musk'];
function modsProper(s) {
  for (const w of PARODY_PROPER) s = s.replace(new RegExp('(^|[^\\p{L}])' + w + '(?![\\p{L}])', 'giu'), (m, a) => a + w);
  return s;
}
function isParody(k) { return !!(MON[k] && MON[k].parody); }

// ---- the list: on, the six follow the seven monsters; off, they leave it and nobody keeps one -----------------------------
function modsApply() {
  for (const k of PARODY_ORDER) { const i = MON_ORDER.indexOf(k); if (i >= 0) MON_ORDER.splice(i, 1); }
  if (MODS.on) MON_ORDER.push(...PARODY_ORDER);
  if (MODS.on) return;
  try {   // what was saved with a parody character goes back to the first monster
    if (isParody(localStorage.getItem(MON_KEY))) localStorage.setItem(MON_KEY, 'reptil');
    const k2 = JSON.parse(localStorage.getItem('aplasta-ciudad-2j') || 'null');
    if (Array.isArray(k2) && k2.some(isParody)) localStorage.setItem('aplasta-ciudad-2j', JSON.stringify(k2.map(k => isParody(k) ? 'reptil' : k)));
  } catch (e) { /* no storage */ }
}
modsApply();
function setMods(on) {
  MODS.on = !!on;
  try { localStorage.setItem(MODS_KEY, MODS.on ? '1' : '0'); } catch (e) { /* no storage */ }
  modsApply();
  if (!MODS.on) {   // whoever was playing one goes back to the first monster
    let changed = false;
    if (isParody(monKind)) { monKind = 'reptil'; changed = true; }
    if (typeof PL !== 'undefined') PL.kinds.forEach((k, i) => { if (isParody(k)) { PL.kinds[i] = 'reptil'; changed = true; } });
    if (typeof NET !== 'undefined' && isParody(NET.kind)) NET.kind = 'reptil';
    if (changed) { if (typeof savePKinds === 'function') savePKinds(); if (typeof PL !== 'undefined' && PL.n > 1) monKind = PL.kinds[0]; reset(); }
  }
  showBanner(MODS.on ? 'PERSONAJES DE PARODIA ACTIVADOS' : 'PERSONAJES DE PARODIA APAGADOS', 1.6, '#ffd34a');
}

// ---- how each one's special looks (game.js breath() calls K.jet in place of the monster's own) ------------------------------
function modsJet(K, m, mx, my, mz, dx, dy, dz, range) {
  if (K.jet === 'solar') { // a beam of gathered sunlight: a gold core, sparkles, heat shimmer at the far end
    for (let k = 0; k < 3; k++) {
      const u = vrng(), d = range * u;
      fx('glow', mx + dx * d + vspread(0.4), my + dy * d + vspread(0.4), mz + dz * d + vspread(0.4), dx * 3, dy * 3, dz * 3, 0.12, 2.4 - u, 3.2 - u, 1.0, 0.86, 0.35, 1.3);
    }
    fx('glow', mx, my, mz, 0, 0, 0, 0.06, 2.4, 2.8, 1.0, 0.95, 0.6, 1.4);
    if (vrng() < 0.6) fx('glint', mx + dx * range * 0.4, my + dy * range * 0.4, mz + dz * range * 0.4, dx * 10 + vspread(5), vrand(1, 4), dz * 10 + vspread(5), 0.6, 0.45, 0.25, 1.0, 0.9, 0.5);
    if (vrng() < 0.2) fx('steam', mx + dx * range * 0.9, my + dy * range * 0.9, mz + dz * range * 0.9, vspread(1), 2, vspread(1), 0.8, 1.2, 3.2, 1.0, 0.9, 0.75);
    return;
  }
  if (K.jet === 'paper') { // sheets of paper, a storm of them, white with a little shine
    for (let k = 0; k < 3; k++) {
      const sp = range * 1.25 * vrand(0.75, 1.15), s = sp * 0.2;
      fx('chip', mx + vspread(0.4), my + vspread(0.4), mz + vspread(0.4), dx * sp + vspread(s), dy * sp + vspread(s) + 6, dz * sp + vspread(s), vrand(0.7, 1.0), 0.7, 0.7, 0.97, 0.96, 0.9);
    }
    fx('steam', mx, my, mz, dx * range, dy * range + 2, dz * range, 0.5, 0.6, 2.4, 0.95, 0.95, 1.0);
    if (vrng() < 0.4) fx('glint', mx, my, mz, dx * range + vspread(4), dy * range + 4, dz * range + vspread(4), 0.6, 0.5, 0.3, 1.0, 1.0, 1.0);
    return;
  }
  if (K.jet === 'rocket') { // a rocket's exhaust: a white-blue core, an orange edge, smoke behind
    for (let k = 0; k < 3; k++) {
      const sp = range * 1.7 * vrand(0.85, 1.15), s = sp * 0.1;
      fx('jet', mx + vspread(0.2), my + vspread(0.2), mz + vspread(0.2), dx * sp + vspread(s), dy * sp + vspread(s), dz * sp + vspread(s), vrand(0.45, 0.6), 0.4, vrand(2.6, 3.6));
    }
    fx('glow', mx, my, mz, dx * 6, dy * 6, dz * 6, 0.08, 1.8, 2.6, 0.6, 0.8, 1.0, 1.5);
    fx('glow', mx, my, mz, dx * 10, dy * 10, dz * 10, 0.06, 1.0, 1.4, 1.0, 1.0, 1.0, 1.6);
    if (vrng() < 0.35) fx('smoke', mx + dx * range * 0.8, my + dy * range * 0.8 + 1, mz + dz * range * 0.8, dx * 3, 2.5, dz * 3, vrand(1.4, 2.0), 1.5, 4.6);
    return;
  }
}

// ---- the figures ----------------------------------------------------------------------------------------------------------
// one builder for all six: legs and shoes, hips, the clothes (a suit, a guayabera, an embroidered blouse, a judo gi, a jacket
// over a T-shirt), arms with hands, a neck and a big head with a face; then each one's hair, props and details
const PM = {};
function pmat(c, glow) { const k = c.join(',') + '|' + (glow === undefined ? 0.35 : glow); return PM[k] || (PM[k] = ps1Mat({ mat: 0, base: c, glow: glow === undefined ? 0.35 : glow })); }
const THREADS = [[0.95, 0.30, 0.50], [0.25, 0.70, 0.45], [0.98, 0.75, 0.20], [0.30, 0.55, 0.95], [0.85, 0.25, 0.25], [0.65, 0.35, 0.80]];
function makeParody(o) {
  const out = o.outfit || 'suit', skinC = o.skin || [0.86, 0.66, 0.50];
  const C = {
    main: ps1Mat({ mat: 0, base: o.main, glow: 0.35 }),   // the main cloth, its own: the hurt flash whitens this one
    pants: pmat(o.pants || o.main), shirt: pmat(o.shirt || [0.96, 0.95, 0.92]), tie: pmat(o.tie || o.main),
    sleeve: pmat(o.sleeve || o.main), skin: pmat(skinC), hair: pmat(o.hair), shoe: pmat(o.shoe || [0.12, 0.10, 0.10], 0.2),
    sole: pmat(o.sole || [0.05, 0.05, 0.05], 0.2), eye: pmat([0.10, 0.08, 0.08], 0.6), white: pmat([0.98, 0.97, 0.94], 0.5),
    mouth: pmat(o.lips || [0.45, 0.14, 0.14], 0.4), brow: pmat(o.brow || o.hair), nose: pmat(skinC.map(v => v * 0.9)),
    dark: pmat((o.main).map(v => v * 0.72)), light: pmat(o.main.map(v => Math.min(1, v * 0.9 + 0.08))),
  };
  const root = new THREE.Group(), body = addGroup(root, 0, 0, 0), hips = addGroup(body, 0, 7.0, 0);
  addBox(hips, 4.2, 1.9, 2.7, C.pants, 0, 0.1, 0);
  const spine = addGroup(hips, 0, 1.0, 0);
  addBox(spine, 5.0, 5.4, 3.0, C.main, 0, 2.6, 0);
  const front = (w, h, mat, x, y, dz, rz) => { const b = addBox(spine, w, h, 0.2, mat, x, y, 1.55 + (dz || 0)); if (rz) b.rotation.z = rz; return b; };
  if (out === 'suit') {
    addBox(hips, 4.4, 1.3, 2.9, C.main, 0, 0.55, 0);                                     // the jacket's skirt over the hips
    front(1.5, 2.8, C.shirt, 0, 3.9);                                                    // the shirt between the lapels
    if (o.vest) { front(2.2, 2.6, pmat(o.vest), 0, 2.4, 0.02); for (const y of [1.6, 2.4, 3.2]) front(0.22, 0.22, C.shoe, 0, y, 0.1); }
    for (const sx of [-1, 1]) { front(0.65, 3.0, C.dark, sx * 1.0, 3.8, 0.08, sx * 0.33); front(0.5, 0.9, C.dark, sx * 1.5, 5.0, 0.08, sx * 0.9); }   // lapels and their notch
    if (o.tie) { front(0.7, 0.55, C.tie, 0, 5.0, 0.14); front(0.6, o.tieLong ? 4.4 : 3.0, C.tie, 0, o.tieLong ? 2.7 : 3.4, 0.12); }
    if (!o.vest) for (const y of [2.0, 1.0]) front(0.3, 0.3, C.shoe, 0.55, y, 0.08);   // buttons
    front(1.1, 0.12, C.dark, -1.5, 3.6, 0.05);                                          // the breast pocket
    if (o.square) front(0.7, 0.35, C.white, -1.5, 3.8, 0.1);                            // a white pocket square
    if (o.pin) { front(0.32, 0.22, pmat([0.85, 0.12, 0.14], 0.7), 1.5, 4.4, 0.12); front(0.14, 0.12, pmat([0.18, 0.25, 0.65], 0.7), 1.42, 4.47, 0.16); }   // a flag pin
  } else if (out === 'guayabera') { // the white shirt with two pleats down each side of the front and four pockets
    addBox(hips, 4.4, 1.4, 2.9, C.main, 0, 0.5, 0);                                      // worn loose, over the trousers
    for (const sx of [-1, 1]) { for (const dx of [0.6, 1.4]) { front(0.12, 5.0, C.dark, sx * dx, 2.6, 0.03); addBox(spine, 0.12, 5.0, 0.2, C.dark, sx * dx, 2.6, -1.55); } }
    for (const sx of [-1, 1]) for (const y of [4.0, 1.6]) { front(1.0, 0.9, C.light, sx * 1.95, y, 0.05); front(1.0, 0.1, C.dark, sx * 1.95, y + 0.45, 0.08); }
    for (const y of [4.6, 3.6, 2.6, 1.6, 0.6]) front(0.2, 0.2, C.dark, 0, y, 0.05);    // the buttons down the middle
    front(1.4, 0.9, C.skin, 0, 5.05, 0.02);                                              // open at the neck
    for (const sx of [-1, 1]) front(0.9, 0.45, C.main, sx * 0.75, 5.2, 0.12, sx * 0.4);   // the collar
  } else if (out === 'tunic') { // a long white blouse with embroidered flowers round the square neck, down the front and at the hem
    addBox(hips, 4.6, 2.2, 3.0, C.main, 0, -0.1, 0);
    const th = THREADS.map(c => pmat(c, 0.6));
    for (let k = 0; k < 6; k++) { front(0.45, 0.45, th[k % 6], -1.25 + k * 0.5, 4.9, 0.03); }
    for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) front(0.45, 0.45, th[(k + 2) % 6], sx * 1.25, 4.4 - k * 0.5, 0.03);
    front(1.6, 1.6, C.skin, 0, 4.7, 0.01);                                               // the square neckline
    for (let k = 0; k < 5; k++) front(0.38, 0.38, th[(k + 4) % 6], 0, 3.1 - k * 0.55, 0.03);
    for (let k = 0; k < 8; k++) addBox(hips, 0.5, 0.45, 0.2, th[k % 6], -1.9 + k * 0.54, -1.0, 1.55);
  } else if (out === 'gi') { // a judo gi: heavy white cotton, the lapels crossed left over right, a black belt
    addBox(hips, 4.5, 1.5, 2.9, C.main, 0, 0.35, 0);
    front(1.8, 1.6, C.skin, 0, 4.6, 0.0);
    front(0.75, 5.6, C.light, -0.55, 3.0, 0.08, -0.32); front(0.75, 4.2, C.light, 0.75, 3.8, 0.05, 0.35);
    const belt = pmat([0.08, 0.08, 0.09], 0.3);
    addBox(hips, 4.7, 0.6, 3.1, belt, 0, 0.9, 0);
    addBox(hips, 0.7, 0.55, 0.3, belt, 0.3, 0.9, 1.6);
    for (const sx of [-1, 1]) { const e = addBox(hips, 0.38, 1.5, 0.2, belt, 0.3 + sx * 0.35, -0.1, 1.62); e.rotation.z = sx * 0.25; }
  } else if (out === 'jacket') { // an open jacket over a T-shirt
    front(2.2, 5.2, C.shirt, 0, 2.6, 0);
    front(1.1, 0.4, C.shirt, 0, 5.15, 0.02);
    for (const sx of [-1, 1]) { front(0.35, 5.2, C.dark, sx * 1.25, 2.6, 0.04); }      // the zip edges
    addBox(spine, 5.2, 0.6, 3.2, C.dark, 0, 0.0, 0);                                     // the ribbed hem
    addBox(spine, 3.4, 0.6, 3.1, C.dark, 0, 5.3, -0.1);                                 // the collar at the back
  }
  const arms = [];
  for (const sx of [-1, 1]) {
    const sh = addGroup(spine, sx * 3.05, 4.7, 0);
    const wide = out === 'gi' ? 0.3 : 0;
    addBox(sh, 1.5 + wide, 3.0, 1.6 + wide, C.sleeve, 0, -1.3, 0);
    const el = addGroup(sh, 0, -2.7, 0);
    addBox(el, 1.4 + wide, out === 'gi' ? 1.6 : 2.4, 1.5 + wide, C.sleeve, 0, out === 'gi' ? -0.6 : -1.1, 0);
    if (out === 'gi') addBox(el, 1.15, 1.2, 1.2, C.skin, 0, -1.9, 0);                   // the gi's sleeves stop short
    if (out === 'suit') addBox(el, 1.45, 0.4, 1.55, C.shirt, 0, -2.4, 0);               // the cuff
    if (out === 'jacket') addBox(el, 1.5, 0.45, 1.6, C.dark, 0, -2.3, 0);               // the jacket's ribbed cuff
    if (out === 'tunic') { const th = THREADS.map(c => pmat(c, 0.6)); for (let k = 0; k < 3; k++) addBox(el, 0.42, 0.4, 1.6, th[(k + 1) % 6], -0.42 + k * 0.42, -2.2, 0); }
    addBox(el, 1.3, 1.3, 1.25, o.glove && sx === o.glove ? pmat([0.97, 0.97, 0.95], 0.5) : C.skin, 0, -3.2, 0.1);   // the hand
    addBox(el, 0.4, 0.6, 0.45, C.skin, -sx * 0.7, -3.0, 0.45);                          // its thumb
    arms.push({ sh, el });
  }
  const legs = [];
  for (const sx of [-1, 1]) {
    const hp = addGroup(hips, sx * 1.05, -0.6, 0);
    const wide = out === 'gi' ? 0.25 : 0;
    addBox(hp, 1.9 + wide, 3.4, 2.1 + wide, C.pants, 0, -1.5, 0);
    const kn = addGroup(hp, 0, -3.2, 0);
    addBox(kn, 1.8 + wide, 2.5, 2.0 + wide, C.pants, 0, -1.1, 0);
    if (out === 'gi') { addBox(kn, 1.5, 0.7, 2.4, C.skin, 0, -2.75, 0.35); for (let t = 0; t < 4; t++) addBox(kn, 0.3, 0.3, 0.3, C.skin, -0.5 + t * 0.33, -2.95, 1.6); }   // bare feet on the mat
    else {
      addBox(kn, 2.0, 0.75, 3.0, C.shoe, 0, -2.65, 0.45);
      addBox(kn, 2.1, 0.28, 3.15, C.sole, 0, -3.08, 0.45);
      if (o.laces) addBox(kn, 0.9, 0.1, 1.1, C.sole, 0, -2.25, 1.1);
    }
    legs.push({ hp, kn });
  }
  const neck = addGroup(spine, 0, 5.3, 0.2); neck.rotation.x = 0.35;
  addBox(neck, 1.3, 1.0, 1.3, C.skin, 0, 0.3, 0);
  if (out === 'suit') addBox(neck, 1.9, 0.5, 1.6, C.shirt, 0, -0.1, 0.1);              // the collar
  const head = addGroup(neck, 0, 0.8, 0); head.rotation.x = -0.35; head.scale.setScalar(1.3);   // upright, though the neck leans; a big caricature head
  addBox(head, 4.2, 4.4, 4.0, C.skin, 0, 2.2, 0);
  addBox(head, 3.4, 0.6, 3.4, C.skin, 0, -0.1, 0.1);                                   // the chin and jaw, a little narrower
  for (const sx of [-1, 1]) { addBox(head, 0.4, 1.1, 0.8, C.skin, sx * 2.25, 2.2, 0); addBox(head, 0.15, 0.5, 0.3, C.nose, sx * 2.45, 2.2, 0.05); }   // ears
  const eyes = [];
  for (const sx of [-1, 1]) {
    addBox(head, 0.95, 0.7, 0.1, C.white, sx * 0.9, 2.55, 2.02);
    eyes.push(addBox(head, 0.42, 0.5, 0.1, C.eye, sx * 0.82, 2.55, 2.08));
    addBox(head, 0.14, 0.14, 0.05, C.white, sx * 0.72, 2.68, 2.14);                     // a glint in the eye
    const b = addBox(head, 1.15, o.thickBrows ? 0.42 : 0.28, 0.25, C.brow, sx * 0.9, 3.2, 2.0); b.rotation.z = sx * (o.browTilt || 0.06);
    addBox(head, 0.5, 0.35, 0.05, pmat(skinC.map((v, i) => Math.min(1, v * (i ? 0.92 : 1.04))), 0.35), sx * 1.35, 1.6, 2.02);   // a little colour on the cheek
  }
  addBox(head, 0.6, 0.9, 0.5, C.nose, 0, 1.95, 2.15);
  addBox(head, 0.8, 0.25, 0.45, C.nose, 0, 1.55, 2.12);
  const jaw = addGroup(head, 0, 1.15, 1.95);
  addBox(jaw, 1.3, 0.28, 0.2, C.mouth, 0, 0, 0.1);                                    // a smile, open when it shouts
  for (const sx of [-1, 1]) addBox(jaw, 0.32, 0.28, 0.2, C.mouth, sx * 0.75, 0.16, 0.1);
  addBox(jaw, 2.6, 0.55, 0.35, C.skin, 0, -0.42, -0.05);
  const mouth = addGroup(head, 0, 1.2, 2.3);
  const R = rigOf({ root, body, hips, spine, neck, head, jaw, mouth, arms, legs, eyes });
  R.skin = { mat: C.main, rgb: o.main.slice() };
  R.C = C;
  return R;
}
// arms up and forward while the special pours from the hands (every one but the runner)
function handsOut(R, m) {
  if (!m || !m.breathing || m.charging) return;
  const a = -1.45 - (m.aim || 0);
  R.arms.forEach((x, i) => { x.sh.rotation.x = a; x.sh.rotation.z = (i ? 1 : -1) * 0.18; x.el.rotation.x = -0.15; });
  R.jaw.rotation.x = 0.25;
}
// hair: a cap of boxes over the top and back of the head
function hairCap(R, mat, o) {
  const h = R.head;
  addBox(h, 4.4, o.top || 1.0, 4.2, mat, 0, 4.5 + (o.lift || 0), -0.05);
  addBox(h, 4.4, o.back || 3.4, 0.6, mat, 0, 3.0, -2.15);
  for (const sx of [-1, 1]) addBox(h, 0.35, o.side || 1.8, 3.2, mat, sx * 2.2, 3.55, -0.5);
}
// a sash from the shoulder to the hip, in bands of colour
function sash(R, cols, dz) {
  const g = addGroup(R.spine, 0, 2.6, 1.62 + (dz || 0)); g.rotation.z = 0.75;
  cols.forEach((c, i) => addBox(g, 6.8, 0.38, 0.12, pmat(c, 0.5), 0, 0.38 * (cols.length - 1) / 2 - i * 0.38, 0));
  return g;
}

function makeSheinbaum() { // an embroidered white blouse, the presidential sash, hair pulled back, a solar panel
  const R = makeParody({ outfit: 'tunic', main: [0.95, 0.94, 0.90], pants: [0.22, 0.24, 0.34], shoe: [0.45, 0.28, 0.22], sole: [0.25, 0.16, 0.12],
    hair: [0.24, 0.16, 0.12], skin: [0.88, 0.70, 0.56], lips: [0.72, 0.22, 0.30] });
  const C = R.C, h = R.head;
  hairCap(R, C.hair, { top: 1.0, back: 3.6, side: 2.2 });
  addBox(h, 3.6, 0.5, 0.5, C.hair, 0, 4.35, 2.0);                                     // combed back from the forehead
  for (const sx of [-1, 1]) { const sw = addBox(h, 1.9, 0.35, 0.4, C.hair, sx * 0.95, 4.55, 2.05); sw.rotation.z = -sx * 0.18; }   // parted in the middle
  for (const sx of [-1, 1]) { addBox(h, 0.45, 3.0, 3.0, C.hair, sx * 2.28, 2.8, -0.5); addBox(h, 0.35, 0.45, 0.35, pmat([1.0, 0.80, 0.30], 0.8), sx * 2.55, 1.0, 0.7); }   // hair over the ears, gold earrings
  addBox(h, 4.4, 4.0, 0.5, C.hair, 0, 2.6, -2.2);
  addBox(h, 1.0, 0.5, 0.7, pmat([0.62, 0.15, 0.25], 0.6), 0, 2.6, -2.55);             // the hair tie
  addBox(h, 1.2, 2.4, 1.0, C.hair, 0, 1.2, -2.7);                                     // the ponytail, low at the back
  sash(R, [[0.10, 0.50, 0.25], [0.98, 0.98, 0.96], [0.80, 0.12, 0.14]]);
  // a small solar panel in one hand, where the sunlight gathers
  const panel = addGroup(R.arms[1].el, 0, -3.6, 0.9); panel.rotation.x = -0.4;
  addBox(panel, 2.6, 0.22, 1.8, pmat([0.82, 0.84, 0.88], 0.5), 0, -0.02, 0);
  for (const px of [-0.65, 0.65]) for (const pz of [-0.42, 0.42]) addBox(panel, 1.2, 0.24, 0.75, pmat([0.15, 0.25, 0.60], 0.8), px, 0, pz);
  R.extra = (m) => { handsOut(R, m); };
  return R;
}
function makeAmlo() { // a white guayabera, grey trousers, white hair combed to the side, a bat and a glove
  const R = makeParody({ outfit: 'guayabera', main: [0.96, 0.96, 0.93], pants: [0.42, 0.42, 0.44], shoe: [0.22, 0.15, 0.10], sole: [0.10, 0.07, 0.05],
    hair: [0.88, 0.88, 0.86], brow: [0.32, 0.30, 0.30], thickBrows: true, browTilt: -0.12, skin: [0.82, 0.62, 0.48] });
  const C = R.C, h = R.head;
  hairCap(R, C.hair, { top: 1.3, back: 3.2, side: 1.8, lift: 0.1 });
  addBox(h, 2.6, 0.7, 1.4, C.hair, 1.0, 4.85, 1.35);                                  // the side part, combed over
  addBox(h, 1.4, 0.55, 1.2, C.hair, -1.4, 4.7, 1.4);
  addBox(h, 0.2, 0.25, 2.6, pmat([0.70, 0.70, 0.68]), -0.3, 5.15, 0.6);               // the parting line
  // the bat, held at the end of one arm
  const bat = addGroup(R.arms[0].el, 0, -3.3, 0.4); bat.rotation.x = 1.0;
  const wood = pmat([0.80, 0.62, 0.38], 0.45);
  addBox(bat, 0.45, 0.45, 2.2, pmat([0.25, 0.18, 0.12]), 0, 0, 1.0);                  // the taped grip
  addBox(bat, 0.6, 0.6, 1.4, wood, 0, 0, 2.6);
  addBox(bat, 0.8, 0.8, 2.6, wood, 0, 0, 4.4);
  addBox(bat, 0.65, 0.65, 0.3, pmat([0.20, 0.14, 0.10]), 0, 0, -0.1);
  // a baseball glove on the other hand, a ball in it
  const glove = addGroup(R.arms[1].el, 0, -3.3, 0.5);
  addBox(glove, 1.9, 1.8, 1.0, pmat([0.62, 0.36, 0.18], 0.4), 0, 0, 0);
  for (let k = 0; k < 4; k++) addBox(glove, 0.38, 0.7, 0.9, pmat([0.55, 0.30, 0.14], 0.4), -0.6 + k * 0.4, 1.1, 0);
  addBox(glove, 0.8, 0.8, 0.8, pmat([0.97, 0.96, 0.92], 0.5), 0, 0.3, 0.6);
  R.extra = (m, tt) => { // running for home: leaning in, arms pumping; swinging: the bat comes round
    if (m && m.charging) {
      R.spine.rotation.x = 0.45; R.neck.rotation.x = 0.1;
      R.arms.forEach((a, i) => { a.sh.rotation.x = Math.sin((m.phase || uiT * 8) * 1.6 + i * Math.PI) * 1.1; a.el.rotation.x = -1.3; });
    }
    if (m && m.act === 'punch') { const u = clamp(tt / tune.punchTime, 0, 1); R.arms[0].sh.rotation.z = -0.4 + 1.6 * Math.sin(u * Math.PI); bat.rotation.x = 1.0 + 0.5 * Math.sin(u * Math.PI); }
    else bat.rotation.x = 1.0;
  };
  return R;
}
function makeEpn() { // a three-piece navy suit, a silver tie, a pocket square, the tall combed hair, a folder of reforms
  const R = makeParody({ outfit: 'suit', main: [0.14, 0.18, 0.32], vest: [0.20, 0.24, 0.38], tie: [0.72, 0.78, 0.86], square: true, shoe: [0.06, 0.06, 0.07],
    hair: [0.08, 0.07, 0.07], skin: [0.86, 0.68, 0.54] });
  const C = R.C, h = R.head;
  C.white = pmat([0.98, 0.97, 0.94], 0.5);
  hairCap(R, C.hair, { top: 1.1, back: 3.4, side: 2.0 });
  const tuft = addBox(h, 3.8, 1.4, 1.6, C.hair, 0, 5.1, 1.25); tuft.rotation.x = -0.25;   // the tall combed-up front
  addBox(h, 4.0, 0.7, 3.0, C.hair, 0, 5.2, -0.6);
  addBox(h, 3.2, 0.12, 0.2, pmat([0.30, 0.30, 0.34], 0.6), 0.2, 5.5, 2.0);            // the shine on it
  for (const sx of [-1, 1]) addBox(h, 0.4, 1.2, 0.6, C.hair, sx * 2.25, 3.0, 0.6);   // sideburns
  // a green folder full of papers in one hand, with its label
  const fold = addGroup(R.arms[1].el, 0, -3.4, 0.8); fold.rotation.x = -0.3;
  addBox(fold, 1.9, 2.5, 0.45, pmat([0.20, 0.45, 0.32], 0.5), 0, 0, 0);
  addBox(fold, 1.7, 2.3, 0.25, pmat([0.97, 0.96, 0.92], 0.6), 0, 0.25, 0.28);
  addBox(fold, 1.1, 0.35, 0.1, pmat([0.90, 0.80, 0.30], 0.7), 0, 0.5, -0.25);
  // a gold watch on the other wrist
  addBox(R.arms[0].el, 1.5, 0.35, 1.6, pmat([0.95, 0.78, 0.30], 0.7), 0, -2.05, 0);
  R.extra = (m) => { handsOut(R, m); };
  return R;
}
function makeTrump() { // a long navy suit, the long red tie, a flag pin, the swept blond hair, a golf club, a golf bag on his back
  const R = makeParody({ outfit: 'suit', main: [0.12, 0.16, 0.32], tie: [0.86, 0.12, 0.14], tieLong: true, pin: true, glove: 1,
    hair: [0.95, 0.80, 0.42], brow: [0.85, 0.70, 0.40], skin: [0.90, 0.70, 0.54] });
  const C = R.C, h = R.head;
  hairCap(R, C.hair, { top: 1.2, back: 3.2, side: 2.0, lift: 0.1 });
  const sw = addBox(h, 4.6, 1.0, 1.8, C.hair, 0.25, 4.6, 1.5); sw.rotation.z = 0.08; sw.rotation.x = 0.15;   // the swept front
  addBox(h, 1.2, 0.8, 3.4, C.hair, 1.7, 4.4, 0.2);
  addBox(h, 3.0, 0.15, 0.3, pmat([1.0, 0.90, 0.60], 0.6), 0.3, 5.05, 2.25);           // a light streak on the sweep
  // a golf club: a long shaft, a grip and a little head
  const club = addGroup(R.arms[0].el, 0, -3.3, 0.2); club.rotation.x = 0.35;
  addBox(club, 0.22, 6.2, 0.22, pmat([0.72, 0.74, 0.78], 0.6), 0, -3.0, 0);
  addBox(club, 0.6, 0.6, 1.4, pmat([0.30, 0.30, 0.34], 0.5), 0, -6.1, 0.45);
  addBox(club, 0.35, 1.0, 0.35, pmat([0.10, 0.10, 0.10]), 0, 0, 0);
  // a golf bag on his back, with the heads of three more clubs and their covers
  const bag = addGroup(R.spine, 0.6, 2.6, -2.0); bag.rotation.z = -0.45;
  addBox(bag, 1.8, 5.6, 1.6, pmat([0.96, 0.95, 0.93], 0.45), 0, 0, 0);
  addBox(bag, 1.9, 0.6, 1.7, pmat([0.80, 0.12, 0.14], 0.5), 0, 1.6, 0);
  addBox(bag, 1.9, 0.6, 1.7, pmat([0.15, 0.22, 0.55], 0.5), 0, -1.8, 0);
  [[0.84, 0.12, 0.14], [0.15, 0.22, 0.55], [0.95, 0.95, 0.95]].forEach((c, k) => addBox(bag, 0.6, 1.1, 0.6, pmat(c, 0.5), -0.5 + k * 0.5, 3.3, 0));
  R.extra = (m, tt) => { // the special and the blow are swings of the club, low and round
    if (m && m.breathing) { const u = (uiT * 3) % 1; R.arms[0].sh.rotation.x = -0.6 + 1.4 * Math.sin(u * Math.PI * 2); R.arms[0].sh.rotation.z = -0.5; R.arms[1].sh.rotation.x = -0.4; R.spine.rotation.y = 0.4 * Math.sin(u * Math.PI * 2); }
    if (m && m.act === 'punch') { const u = clamp(tt / tune.punchTime, 0, 1); club.rotation.x = 0.35 - 1.2 * Math.sin(u * Math.PI); }
    else club.rotation.x = 0.35;
  };
  return R;
}
function makePutin() { // a white judo gi with a black belt, barefoot, short thin hair
  const R = makeParody({ outfit: 'gi', main: [0.95, 0.95, 0.93], pants: [0.93, 0.93, 0.91], hair: [0.74, 0.66, 0.54], skin: [0.90, 0.74, 0.62] });
  const C = R.C, h = R.head;
  // thin hair: a short band on the sides and the back, a light wash over the top
  addBox(h, 4.4, 1.6, 0.5, C.hair, 0, 3.0, -2.15);
  for (const sx of [-1, 1]) addBox(h, 0.3, 1.4, 3.0, C.hair, sx * 2.2, 3.2, -0.6);
  addBox(h, 3.6, 0.2, 2.6, pmat([0.84, 0.74, 0.62], 0.35), 0, 4.42, -0.6);
  R.extra = (m) => { handsOut(R, m); };
  return R;
}
function makeMusk() { // a black bomber over a black T-shirt, jeans, white sneakers, a jetpack on his back, a rocket booster in his hands
  const R = makeParody({ outfit: 'jacket', main: [0.20, 0.20, 0.23], shirt: [0.08, 0.08, 0.09], sleeve: [0.20, 0.20, 0.23], pants: [0.22, 0.30, 0.46],
    shoe: [0.95, 0.95, 0.95], sole: [0.70, 0.70, 0.72], laces: true, hair: [0.20, 0.15, 0.12], skin: [0.90, 0.74, 0.62] });
  const C = R.C, h = R.head;
  hairCap(R, C.hair, { top: 1.1, back: 3.2, side: 1.6 });
  addBox(h, 4.0, 0.7, 1.2, C.hair, 0, 4.75, 1.5);
  // the jetpack: two tanks, their nozzles, a red stripe
  const jp = addGroup(R.spine, 0, 2.8, -2.0);
  const metal = pmat([0.80, 0.82, 0.86], 0.55), dk = pmat([0.18, 0.18, 0.20], 0.4);
  for (const sx of [-1, 1]) {
    addBox(jp, 1.4, 4.0, 1.4, metal, sx * 1.0, 0, -0.3);
    addBox(jp, 1.0, 0.8, 1.0, dk, sx * 1.0, -2.4, -0.3);
    addBox(jp, 1.45, 0.35, 1.45, pmat([0.80, 0.18, 0.16], 0.5), sx * 1.0, 1.2, -0.3);
    addBox(jp, 0.9, 0.8, 0.2, metal, sx * 1.0, 2.3, -0.3).rotation.x = 0.3;
  }
  addBox(jp, 1.0, 2.6, 0.6, dk, 0, 0, 0.3);
  // a rocket booster held like a leaf blower: the nozzle points ahead
  const rk = addGroup(R.arms[1].el, -0.4, -3.4, 0.6);
  addBox(rk, 1.3, 1.3, 3.6, metal, 0, 0, 1.2);
  addBox(rk, 1.5, 1.5, 0.7, dk, 0, 0, 3.2);
  addBox(rk, 1.35, 0.3, 1.35, pmat([0.80, 0.18, 0.16], 0.5), 0, 0, 0.4);
  const fin = pmat([0.80, 0.18, 0.16], 0.5);
  for (const sx of [-1, 1]) addBox(rk, 0.15, 1.2, 1.0, fin, sx * 0.75, 0.4, -0.3);
  R.extra = (m) => { handsOut(R, m); };
  return R;
}
Object.assign(MON_MAKE, { sheinbaum: makeSheinbaum, amlo: makeAmlo, epn: makeEpn, trump: makeTrump, putin: makePutin, musk: makeMusk });

// ---- after every script: their voices and the sound of their specials; no world records with them ----------------------------
addEventListener('DOMContentLoaded', () => {
  if (typeof VOICE !== 'undefined') Object.assign(VOICE, {   // a big human shout: higher, with open-vowel formants and little rasp
    sheinbaum: { pitch: 230, f: [850, 1500], growl: 0.12, wave: 'triangle', step: 0.8, extra: 'screech' },
    amlo: { pitch: 140, f: [760, 1200], growl: 0.2, wave: 'triangle', step: 1.0, extra: 'chest' },
    epn: { pitch: 150, f: [780, 1250], growl: 0.15, wave: 'triangle', step: 0.9, extra: 'click' },
    trump: { pitch: 120, f: [700, 1150], growl: 0.25, wave: 'sawtooth', step: 1.1, extra: 'chest' },
    putin: { pitch: 125, f: [650, 1100], growl: 0.2, wave: 'triangle', step: 1.05, extra: 'rock' },
    musk: { pitch: 160, f: [820, 1400], growl: 0.15, wave: 'square', step: 0.85, extra: 'buzz' },
  });
  if (typeof BREATH !== 'undefined') Object.assign(BREATH, {
    sheinbaum: { type: 'bandpass', f: 1800, q: 0.9, crackle: 0.2, tone: ['sine', 660], wob: 2 },   // light humming
    amlo: BREATH.escarabajo,
    epn: { type: 'bandpass', f: 2600, q: 0.6, crackle: 0.6, tone: null, wob: 5 },                  // rustling paper
    trump: BREATH.ala,
    putin: BREATH.gorila,
    musk: { type: 'lowpass', f: 700, q: 1.2, crackle: 0.4, tone: ['sawtooth', 55] },               // a rocket's roar
  });
  if (typeof wrSendable === 'function') { const w0 = wrSendable; wrSendable = function (st) { return !isParody(monKind) && w0(st); }; }
});
