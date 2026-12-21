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
    name: 'CLAUDIA SHEINBAUM', tag: 'SHEINBAUM', line: 'CIENTÍFICA · SU ENERGÍA SOLAR DERRITE VIDRIO Y CONCRETO', parody: true,
    hp: 1.0, armor: 1, walk: 1.05, water: 1, rad: 2.5, stepShake: 0.8, stomp: 1,
    punch: { kind: 'fist', reach: 1, radius: 1, dmg: 1.1 },
    special: 'lava', jet: 'solar', noPuddle: true, spName: 'SOL', spLong: 'ENERGÍA SOLAR', range: 1.05, angle: 0.8, cost: 0.95,
    mouthY: 12.4, mouthF: 6.2, startZ: 86, fist: [0, -3.4, 0.3],
    beam: [1.0, 0.86, 0.35], beamHex: '#ffd45a', roar: [210, 110, 300, 'triangle'], hiss: 900, glowRgb: [1.6, 1.25, 0.45],
    stats: [3, 3, 4],
  },
  amlo: {
    name: 'AMLO', tag: 'AMLO', line: 'BEISBOLERO · BATEA EDIFICIOS Y CORRE AL HOME ATRAVESANDO MANZANAS', parody: true,
    hp: 1.2, armor: 0.85, walk: 0.95, water: 1, rad: 2.6, stepShake: 1, stomp: 1,
    punch: { kind: 'wing', reach: 1.05, radius: 1.3, dmg: 1.2 },
    special: 'charge', spName: 'AL HOME', spLong: 'CARRERA AL HOME', range: 1, angle: 1, cost: 1.2,
    mouthY: 15, mouthF: 3, startZ: 86, fist: [0, -3.4, 0.3],
    beam: [1.0, 0.95, 0.85], beamHex: '#fff2d8', roar: [150, 80, 200, 'triangle'], hiss: 600,
    stats: [4, 3, 3],
  },
  epn: {
    name: 'ENRIQUE PEÑA NIETO', tag: 'PEÑA NIETO', line: 'REFORMISTA · SU LLUVIA DE REFORMAS TUMBA VIDRIO Y MADERA', parody: true,
    hp: 1.0, armor: 1, walk: 1.0, water: 1, rad: 2.5, stepShake: 0.9, stomp: 1,
    punch: { kind: 'fist', reach: 1, radius: 1.05, dmg: 1.2 },
    special: 'steam', jet: 'paper', spName: 'REFORMAS', spLong: 'LLUVIA DE REFORMAS', range: 0.95, angle: 1.1, cost: 0.95,
    mouthY: 12.4, mouthF: 6.2, startZ: 86, fist: [0, -3.4, 0.3],
    beam: [0.92, 0.95, 1.0], beamHex: '#eaf0ff', roar: [170, 90, 240, 'triangle'], hiss: 2400,
    stats: [3, 3, 3],
  },
  trump: {
    name: 'DONALD TRUMP', tag: 'TRUMP', line: 'GOLFISTA · SU PELOTA DE GOLF REBOTA DE EDIFICIO EN EDIFICIO', parody: true,
    hp: 1.25, armor: 0.9, walk: 0.9, water: 1, rad: 2.7, stepShake: 1.2, stomp: 1.05,
    punch: { kind: 'horn', reach: 1.05, radius: 0.95, dmg: 1.5 },
    special: 'shock', jet: 'golf', spName: 'GOLF', spLong: 'TIRO DE GOLF', range: 1.2, angle: 0.9, cost: 1.0,
    mouthY: 8.5, mouthF: 5.4, startZ: 86, fist: [0, -3.4, 0.3],
    beam: [1.0, 0.85, 0.4], beamHex: '#ffd66a', roar: [120, 60, 160, 'sawtooth'], hiss: 1200, arcRgb: [1.0, 1.0, 0.95], glowRgb: [1.4, 1.4, 1.3],
    stats: [4, 4, 2],
  },
  putin: {
    name: 'VLADÍMIR PUTIN', tag: 'PUTIN', line: 'JUDOKA · SU LLAVE DE JUDO SACUDE LA CALLE Y SU INVIERNO CONGELA', parody: true,
    hp: 1.15, armor: 0.9, walk: 0.95, water: 0.9, rad: 2.6, stepShake: 1.3, stomp: 1.2,
    punch: { kind: 'slam', reach: 0.9, radius: 1.15, dmg: 1.4 },
    special: 'ice', spName: 'INVIERNO', spLong: 'INVIERNO RUSO', range: 0.95, angle: 1.05, cost: 0.95,
    mouthY: 12.4, mouthF: 6.2, startZ: 86, fist: [0, -3.4, 0.3],
    beam: [0.75, 0.92, 1.0], beamHex: '#bfeaff', roar: [100, 50, 140, 'sawtooth'], hiss: 4600,
    stats: [4, 4, 2],
  },
  musk: {
    name: 'ELON MUSK', tag: 'MUSK', line: 'COHETERO · SU PROPULSOR DE COHETE QUEMA LO QUE TIENE ENFRENTE', parody: true,
    hp: 0.9, armor: 1.05, walk: 1.15, water: 1.1, rad: 2.5, stepShake: 0.7, stomp: 0.9,
    punch: { kind: 'fist', reach: 1, radius: 1, dmg: 1 },
    special: 'fire', jet: 'rocket', spName: 'COHETE', spLong: 'PROPULSOR DE COHETE', range: 1.1, angle: 0.85, cost: 1.0,
    mouthY: 12.4, mouthF: 6.6, startZ: 86, fist: [0, -3.4, 0.3],
    beam: [0.6, 0.8, 1.0], beamHex: '#9cc8ff', roar: [190, 100, 260, 'square'], hiss: 3000, glowRgb: [0.9, 1.1, 1.6],
    stats: [2, 3, 5],
  },
});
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
function modsLight(K) { // the colour the special lights the street with
  if (K.glowRgb) return K.glowRgb;
  return K.special === 'fire' || K.special === 'lava' ? [1.6, 0.78, 0.25] : K.beam.map(v => v * 1.4);
}

// ---- the figures ----------------------------------------------------------------------------------------------------------
// one builder for all six: legs, hips, a jacket (or a shirt), arms with hands, a neck and a big head; then what makes each one
const PM = {};
function pmat(c, glow) { const k = c.join(',') + '|' + (glow || 0.35); return PM[k] || (PM[k] = ps1Mat({ mat: 0, base: c, glow: glow === undefined ? 0.35 : glow })); }
function makeParody(o) {
  const C = {
    suit: ps1Mat({ mat: 0, base: o.suit, glow: 0.35 }),   // its own: the hurt flash whitens this one
    pants: pmat(o.pants || o.suit), shirt: pmat(o.shirt || [0.96, 0.95, 0.92]), tie: pmat(o.tie || o.suit),
    skin: pmat(o.skin || [0.86, 0.66, 0.50]), hair: pmat(o.hair), shoe: pmat(o.shoe || [0.12, 0.10, 0.10], 0.2),
    eye: pmat([0.10, 0.08, 0.08], 0.6), white: pmat([0.98, 0.97, 0.94], 0.5), mouth: pmat(o.lips || [0.45, 0.14, 0.14], 0.4),
    brow: pmat(o.brow || o.hair), nose: pmat((o.skin || [0.86, 0.66, 0.50]).map(v => v * 0.9)),
  };
  const root = new THREE.Group(), body = addGroup(root, 0, 0, 0), hips = addGroup(body, 0, 7.0, 0);
  addBox(hips, 4.2, 1.9, 2.7, C.pants, 0, 0.1, 0);
  const spine = addGroup(hips, 0, 1.0, 0);
  addBox(spine, 5.0, 5.4, 3.0, o.tee ? C.shirt : C.suit, 0, 2.6, 0);             // the jacket (or the shirt)
  if (!o.tee) {
    const v = addBox(spine, 1.5, 2.6, 0.2, C.shirt, 0, 4.0, 1.55); void v;          // the shirt between the lapels
    for (const s of [-1, 1]) { const l = addBox(spine, 0.6, 2.8, 0.25, C.suit, s * 0.95, 3.9, 1.62); l.rotation.z = s * 0.35; }   // lapels
    if (o.tie) addBox(spine, 0.6, o.tieLong ? 4.2 : 2.9, 0.2, C.tie, 0, o.tieLong ? 2.9 : 3.6, 1.7);
    for (const y of [2.0, 1.0]) addBox(spine, 0.3, 0.3, 0.15, C.shoe, 0.5, y, 1.58);   // buttons
  }
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = addGroup(spine, s * 3.05, 4.7, 0);
    addBox(sh, 1.5, 3.0, 1.6, o.tee ? C.shirt : C.suit, 0, -1.3, 0);
    const el = addGroup(sh, 0, -2.7, 0);
    addBox(el, 1.4, 2.4, 1.5, o.tee ? C.skin : C.suit, 0, -1.1, 0);
    if (!o.tee) addBox(el, 1.45, 0.4, 1.55, C.shirt, 0, -2.4, 0);                    // the cuff
    addBox(el, 1.3, 1.3, 1.3, C.skin, 0, -3.2, 0.1);                                  // the hand
    arms.push({ sh, el });
  }
  const legs = [];
  for (const s of [-1, 1]) {
    const hp = addGroup(hips, s * 1.05, -0.6, 0);
    addBox(hp, 1.9, 3.4, 2.1, C.pants, 0, -1.5, 0);
    const kn = addGroup(hp, 0, -3.2, 0);
    addBox(kn, 1.8, 2.9, 2.0, C.pants, 0, -1.3, 0);
    addBox(kn, 2.0, 0.9, 3.0, C.shoe, 0, -2.75, 0.45);
    legs.push({ hp, kn });
  }
  const neck = addGroup(spine, 0, 5.3, 0.2); neck.rotation.x = 0.35;
  addBox(neck, 1.3, 1.0, 1.3, C.skin, 0, 0.3, 0);
  if (!o.tee) addBox(neck, 1.9, 0.5, 1.6, C.shirt, 0, -0.1, 0.1);                     // the collar
  const head = addGroup(neck, 0, 0.8, 0); head.rotation.x = -0.35; head.scale.setScalar(1.3);   // upright, though the neck leans; a big caricature head
  addBox(head, 4.2, 4.4, 4.0, C.skin, 0, 2.2, 0);
  for (const s of [-1, 1]) addBox(head, 0.4, 1.1, 0.8, C.skin, s * 2.25, 2.2, 0);   // ears
  const eyes = [];
  for (const s of [-1, 1]) {
    addBox(head, 0.95, 0.7, 0.1, C.white, s * 0.9, 2.55, 2.02);
    eyes.push(addBox(head, 0.42, 0.5, 0.1, C.eye, s * 0.82, 2.55, 2.08));
    const b = addBox(head, 1.15, o.thickBrows ? 0.42 : 0.28, 0.25, C.brow, s * 0.9, 3.2, 2.0); b.rotation.z = s * (o.browTilt || 0.06);
  }
  addBox(head, 0.6, 0.9, 0.5, C.nose, 0, 1.95, 2.15);
  const jaw = addGroup(head, 0, 1.15, 1.95);
  addBox(jaw, 1.3, 0.28, 0.2, C.mouth, 0, 0, 0.1);                                    // a smile, open when it shouts
  for (const sx of [-1, 1]) addBox(jaw, 0.32, 0.28, 0.2, C.mouth, sx * 0.75, 0.16, 0.1);
  addBox(jaw, 2.6, 0.55, 0.35, C.skin, 0, -0.42, -0.05);
  const mouth = addGroup(head, 0, 1.2, 2.3);
  const R = rigOf({ root, body, hips, spine, neck, head, jaw, mouth, arms, legs, eyes });
  R.skin = { mat: C.suit, rgb: o.suit.slice() };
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
  for (const s of [-1, 1]) addBox(h, 0.35, o.side || 1.8, 3.2, mat, s * 2.2, 3.55, -0.5);
}

function makeSheinbaum() {
  const R = makeParody({ suit: [0.93, 0.92, 0.88], pants: [0.24, 0.26, 0.36], hair: [0.24, 0.16, 0.12], skin: [0.88, 0.70, 0.56], lips: [0.72, 0.22, 0.30], tee: false });
  const C = R.C, h = R.head;
  hairCap(R, C.hair, { top: 1.0, back: 3.6, side: 2.2 });
  addBox(h, 3.6, 0.5, 0.5, C.hair, 0, 4.35, 2.0);                                     // combed back from the forehead
  addBox(h, 1.6, 1.6, 1.4, C.hair, 0, 2.6, -2.9);                                     // the bun at the back
  for (const sx of [-1, 1]) { addBox(h, 0.45, 3.4, 3.0, C.hair, sx * 2.28, 2.6, -0.5); addBox(h, 0.35, 0.45, 0.35, pmat([1.0, 0.80, 0.30], 0.8), sx * 2.55, 1.0, 0.7); }   // long hair over the ears, small gold earrings
  addBox(h, 4.4, 4.4, 0.5, C.hair, 0, 2.2, -2.2);
  // the blouse: embroidered flowers across the chest and on the cuffs, in bright threads
  const thr = [[0.95, 0.30, 0.50], [0.25, 0.70, 0.45], [0.98, 0.75, 0.20], [0.30, 0.55, 0.95], [0.85, 0.25, 0.25]].map(c => pmat(c, 0.6));
  for (let i = 0; i < 7; i++) addBox(R.spine, 0.55, 0.55, 0.2, thr[i % 5], -1.8 + i * 0.6, 4.4 - Math.abs(i - 3) * 0.25, 1.62);
  R.arms.forEach(a => { for (let i = 0; i < 3; i++) addBox(a.el, 0.4, 0.35, 0.2, thr[(i + 1) % 5], -0.4 + i * 0.4, -2.0, 0.8); });
  // the presidential sash: green, white and red, from the shoulder to the hip
  const sash = addGroup(R.spine, 0, 2.6, 1.62); sash.rotation.z = 0.75;
  [[0.10, 0.50, 0.25], [0.98, 0.98, 0.96], [0.80, 0.12, 0.14]].forEach((c, i) => addBox(sash, 6.6, 0.38, 0.12, pmat(c, 0.5), 0, 0.38 - i * 0.38, 0));
  // a small solar panel in one hand, where the sunlight gathers
  const panel = addGroup(R.arms[1].el, 0, -3.6, 0.9); panel.rotation.x = -0.4;
  addBox(panel, 2.4, 0.2, 1.6, pmat([0.15, 0.25, 0.55], 0.7), 0, 0, 0);
  for (const x of [-0.6, 0, 0.6]) addBox(panel, 0.06, 0.22, 1.6, pmat([0.75, 0.80, 0.90], 0.6), x, 0, 0);
  R.extra = (m) => { handsOut(R, m); };
  return R;
}
function makeAmlo() {
  const R = makeParody({ suit: [0.24, 0.27, 0.34], hair: [0.86, 0.86, 0.84], brow: [0.32, 0.30, 0.30], thickBrows: true, browTilt: -0.12,
    tie: [0.62, 0.15, 0.20], skin: [0.84, 0.64, 0.50] });
  const C = R.C, h = R.head;
  hairCap(R, C.hair, { top: 1.3, back: 3.2, side: 1.8, lift: 0.1 });
  addBox(h, 2.6, 0.7, 1.4, C.hair, 1.0, 4.85, 1.35);                                  // the side part, combed over
  addBox(h, 1.4, 0.55, 1.2, C.hair, -1.4, 4.7, 1.4);
  // the bat, held at the end of one arm
  const bat = addGroup(R.arms[0].el, 0, -3.3, 0.4); bat.rotation.x = 1.0;
  const wood = pmat([0.80, 0.62, 0.38], 0.45);
  addBox(bat, 0.45, 0.45, 2.2, wood, 0, 0, 1.0);
  addBox(bat, 0.75, 0.75, 3.2, wood, 0, 0, 3.6);
  addBox(bat, 0.55, 0.55, 0.3, pmat([0.20, 0.14, 0.10]), 0, 0, -0.1);
  // a baseball glove on the other hand
  addBox(R.arms[1].el, 1.8, 1.7, 1.0, pmat([0.62, 0.36, 0.18], 0.4), 0, -3.3, 0.6);
  R.bat = bat;
  R.extra = (m, tt) => { // running for home: leaning in, arms pumping; swinging: the bat comes round
    if (m && m.charging) {
      R.spine.rotation.x = 0.45; R.neck.rotation.x = 0.1;
      R.arms.forEach((a, i) => { a.sh.rotation.x = Math.sin((m.phase || uiT * 8) * 1.6 + i * Math.PI) * 1.1; a.el.rotation.x = -1.3; });
    }
    if (m && m.act === 'punch') { const u = clamp(tt / tune.punchTime, 0, 1); R.arms[0].sh.rotation.z = -0.4 + 1.6 * Math.sin(u * Math.PI); bat.rotation.x = 1.0 + 0.5 * Math.sin(u * Math.PI); }
    else { R.arms[0].sh.rotation.z = R.arms[0].sh.rotation.z || 0; bat.rotation.x = 1.0; }
  };
  return R;
}
function makeEpn() {
  const R = makeParody({ suit: [0.16, 0.20, 0.34], hair: [0.08, 0.07, 0.07], tie: [0.68, 0.78, 0.90], skin: [0.86, 0.68, 0.54] });
  const C = R.C, h = R.head;
  hairCap(R, C.hair, { top: 1.1, back: 3.4, side: 2.0 });
  const tuft = addBox(h, 3.8, 1.3, 1.6, C.hair, 0, 5.05, 1.25); tuft.rotation.x = -0.25;   // the tall combed-up front
  addBox(h, 4.0, 0.6, 3.0, C.hair, 0, 5.15, -0.6);
  // a folder full of papers in one hand
  const fold = addGroup(R.arms[1].el, 0, -3.4, 0.8); fold.rotation.x = -0.3;
  addBox(fold, 1.8, 2.4, 0.4, pmat([0.20, 0.45, 0.32], 0.5), 0, 0, 0);
  addBox(fold, 1.6, 2.2, 0.2, pmat([0.97, 0.96, 0.92], 0.6), 0, 0.2, 0.25);
  R.extra = (m) => { handsOut(R, m); };
  return R;
}
function makeTrump() {
  const R = makeParody({ suit: [0.13, 0.17, 0.32], hair: [0.95, 0.80, 0.42], brow: [0.85, 0.70, 0.40], tie: [0.86, 0.12, 0.14], tieLong: true, skin: [0.90, 0.70, 0.54] });
  const C = R.C, h = R.head;
  hairCap(R, C.hair, { top: 1.2, back: 3.2, side: 2.0, lift: 0.1 });
  const sw = addBox(h, 4.6, 1.0, 1.8, C.hair, 0.25, 4.6, 1.5); sw.rotation.z = 0.08; sw.rotation.x = 0.15;   // the swept front
  addBox(h, 1.2, 0.8, 3.4, C.hair, 1.7, 4.4, 0.2);
  // a golf club: a long shaft and a little head, and a white ball tee'd up when it swings
  const club = addGroup(R.arms[0].el, 0, -3.3, 0.2); club.rotation.x = 0.35;
  addBox(club, 0.22, 6.2, 0.22, pmat([0.72, 0.74, 0.78], 0.6), 0, -3.0, 0);
  addBox(club, 0.6, 0.6, 1.4, pmat([0.30, 0.30, 0.34], 0.5), 0, -6.1, 0.45);
  addBox(club, 0.35, 0.8, 0.35, pmat([0.10, 0.10, 0.10]), 0, 0, 0);
  R.extra = (m, tt) => { // the special and the blow are swings of the club, low and round
    if (m && m.breathing) { const u = (uiT * 3) % 1; R.arms[0].sh.rotation.x = -0.6 + 1.4 * Math.sin(u * Math.PI * 2); R.arms[0].sh.rotation.z = -0.5; R.arms[1].sh.rotation.x = -0.4; R.spine.rotation.y = 0.4 * Math.sin(u * Math.PI * 2); }
    if (m && m.act === 'punch') { const u = clamp(tt / tune.punchTime, 0, 1); club.rotation.x = 0.35 - 1.2 * Math.sin(u * Math.PI); }
    else club.rotation.x = 0.35;
  };
  return R;
}
function makePutin() {
  const R = makeParody({ suit: [0.20, 0.21, 0.24], hair: [0.74, 0.66, 0.54], tie: [0.18, 0.26, 0.52], skin: [0.90, 0.74, 0.62] });
  const C = R.C, h = R.head;
  // thin hair: a short band on the sides and the back, a light wash over the top
  addBox(h, 4.4, 1.6, 0.5, C.hair, 0, 3.0, -2.15);
  for (const s of [-1, 1]) addBox(h, 0.3, 1.4, 3.0, C.hair, s * 2.2, 3.2, -0.6);
  addBox(h, 3.6, 0.2, 2.6, pmat([0.84, 0.74, 0.62], 0.35), 0, 4.42, -0.6);
  // a judo black belt tied round the waist, over the suit
  const belt = pmat([0.08, 0.08, 0.09], 0.3);
  addBox(R.hips, 4.4, 0.6, 2.9, belt, 0, 0.8, 0);
  for (const s of [-1, 1]) { const e = addBox(R.hips, 0.4, 1.4, 0.2, belt, s * 0.4, 0.0, 1.5); e.rotation.z = s * 0.3; }
  R.extra = (m) => { handsOut(R, m); };
  return R;
}
function makeMusk() {
  const R = makeParody({ suit: [0.10, 0.10, 0.12], tee: true, shirt: [0.10, 0.10, 0.12], pants: [0.20, 0.26, 0.40], hair: [0.20, 0.15, 0.12], skin: [0.90, 0.74, 0.62] });
  const C = R.C, h = R.head;
  hairCap(R, C.hair, { top: 1.1, back: 3.2, side: 1.6 });
  addBox(h, 4.0, 0.7, 1.2, C.hair, 0, 4.75, 1.5);
  // a rocket booster held in both hands like a leaf blower: the nozzle points ahead
  const rk = addGroup(R.arms[1].el, -0.4, -3.4, 0.6);
  addBox(rk, 1.3, 1.3, 3.6, pmat([0.90, 0.90, 0.92], 0.5), 0, 0, 1.2);
  addBox(rk, 1.5, 1.5, 0.7, pmat([0.20, 0.20, 0.22], 0.4), 0, 0, 3.2);
  const fin = pmat([0.80, 0.18, 0.16], 0.5);
  for (const s of [-1, 1]) addBox(rk, 0.15, 1.2, 1.0, fin, s * 0.75, 0.4, -0.3);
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
