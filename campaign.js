'use strict';
// The challenge and the progression: the army's alert level, the fighter jets, the campaign's nine levels,
// the boss at the end of each one, and the powers you pick between levels. One player, or two together ('camp2').
// Everything here runs on the fixed step and draws from rng() like the rest of the game, so a city with the
// same inputs plays out the same way.

// ---- the campaign: nine real cities, each harder, each ending with a boss ---------------------------------------------
// goal: % of the city to bring down before the boss comes · pace, dmg: how fast the army comes and how hard it hits
// alert: the alert level the army starts at · boss: which machine waits at the end (see BOSS_KINDS)
const CAMP_LEVELS = [   // each level is one of the real cities (cities.js), on its own number
  { name: 'COPACABANA', city: 1565, goal: 60, pace: 0.85, dmg: 0.85, alert: 1, night: false, boss: 0 },
  { name: 'GUADALAJARA', city: 1542, goal: 62, pace: 0.9, dmg: 0.9, alert: 1, night: false, boss: 0 },
  { name: 'LA TORRE EIFFEL', city: 1889, goal: 65, pace: 0.95, dmg: 0.95, alert: 1, night: false, boss: 1 },
  { name: 'EL COLISEO', city: 753, goal: 67, pace: 1.0, dmg: 1.0, alert: 1, night: false, boss: 1 },
  { name: 'LAS PIRÁMIDES', city: 2560, goal: 70, pace: 1.05, dmg: 1.05, alert: 1, night: false, boss: 1 },
  { name: 'EL BIG BEN', city: 1859, goal: 72, pace: 1.08, dmg: 1.07, alert: 2, night: false, boss: 2 },
  { name: 'TOKIO DE NOCHE', city: 1964, goal: 75, pace: 1.12, dmg: 1.1, alert: 2, night: true, boss: 2 },
  { name: 'NUEVA YORK', city: 1776, goal: 80, pace: 1.25, dmg: 1.2, alert: 2, night: false, boss: 3 },
  { name: 'LA CAPITAL', city: 1810, goal: 85, pace: 1.4, dmg: 1.3, alert: 3, night: true, boss: 4 },
];
// the bosses: original machines built from boxes, each one bigger and with more tricks
const BOSS_KINDS = [
  { name: 'CENTINELA', hp: 170, scale: 1.0, speed: 6.5, laser: false, salvo: 4, color: [0.62, 0.66, 0.72], trim: [1.0, 0.78, 0.15], core: [0.4, 1.0, 1.0] },
  { name: 'CENTINELA MK-II', hp: 220, scale: 1.08, speed: 7, laser: false, salvo: 6, color: [0.46, 0.54, 0.34], trim: [1.0, 0.62, 0.12], core: [0.6, 1.0, 0.4] },
  { name: 'MARTILLO', hp: 270, scale: 1.15, speed: 7.2, laser: true, salvo: 6, color: [0.28, 0.34, 0.56], trim: [0.75, 0.85, 1.0], core: [1.0, 0.3, 0.3] },
  { name: 'ACORAZADO', hp: 330, scale: 1.22, speed: 6.4, laser: true, salvo: 8, color: [0.74, 0.62, 0.42], trim: [0.9, 0.2, 0.12], core: [1.0, 0.6, 0.2] },
  { name: 'TITÁN DE ACERO', hp: 420, scale: 1.32, speed: 7.6, laser: true, salvo: 9, color: [0.20, 0.20, 0.24], trim: [1.0, 0.82, 0.25], core: [1.0, 0.2, 0.9] },
];
// the powers: three of them, drawn at random, are offered after each level; each can be taken once
const PERKS = [
  { id: 'vida', name: 'PIEL GRUESA', desc: '+30% DE VIDA MÁXIMA' },
  { id: 'puno', name: 'PUÑOS DE ROCA', desc: 'TUS GOLPES HACEN +50% DE DAÑO' },
  { id: 'pisoton', name: 'TERREMOTO', desc: 'EL PISOTÓN LLEGA 35% MÁS LEJOS Y RECARGA ANTES' },
  { id: 'rayo', name: 'NÚCLEO RADIANTE', desc: 'EL RAYO SE CARGA 60% MÁS RÁPIDO' },
  { id: 'furia', name: 'SANGRE CALIENTE', desc: 'EMPIEZAS CON FURIA LLENA Y GANAS 50% MÁS' },
  { id: 'coraza', name: 'ESCAMAS DE ACERO', desc: 'RECIBES 25% MENOS DAÑO' },
  { id: 'regen', name: 'REGENERACIÓN', desc: 'RECUPERAS VIDA POCO A POCO' },
  { id: 'rugido', name: 'RUGIDO SÍSMICO', desc: 'TU RUGIDO DERRIBA SOLDADOS Y ATURDE TANQUES' },
  { id: 'zancada', name: 'ZANCADA', desc: 'CAMINAS 20% MÁS RÁPIDO' },
  { id: 'aliento', name: 'ALIENTO LARGO', desc: 'TU ESPECIAL GASTA 35% MENOS FURIA' },
  { id: 'hambre', name: 'HAMBRE', desc: 'CADA EDIFICIO QUE CAE TE CURA EL DOBLE' },
  { id: 'imparable', name: 'IMPARABLE', desc: 'TU COMBO DURA EL DOBLE' },
];
const CAMP_KEY = 'aplasta-ciudad-campana', CAMP2_KEY = CAMP_KEY + '-2j';
const PERK0 = { hp: 1, punch: 1, stomp: 1, stompCd: 1, ray: 1, rage: 1, rageFull: false, armor: 1, regen: 0, roar: false, walk: 1, cost: 1, heal: 1, combo: 1 }, PERK = Object.assign({}, PERK0);
// lvl: the level to play · perks: the powers held · offer: the three to pick from, once a level is won (kept, so closing the
// game then loses nothing and the three don't change) · total, best, wins: the points of the whole campaign, and how often it was won
function loadCamp(key) {
  try {
    const c = JSON.parse(localStorage.getItem(key) || 'null'), ids = a => a.filter(p => PERKS.some(q => q.id === p));
    if (c && typeof c.lvl === 'number' && !c.n) { const was = CAMP_OLD6[c.lvl | 0]; c.lvl = was ? Math.max(0, CAMP_LEVELS.findIndex(L => L.city === was)) : 0; }   // a save from the six levels: the same city in the nine
    if (c && typeof c.lvl === 'number' && Array.isArray(c.perks)) return { n: CAMP_LEVELS.length, lvl: Math.max(0, Math.min(CAMP_LEVELS.length - 1, c.lvl | 0)), perks: ids(c.perks), offer: Array.isArray(c.offer) ? ids(c.offer).slice(0, 3) : [], total: c.total | 0, wins: c.wins | 0, best: c.best | 0 };
  } catch (e) { /* no storage */ }
  return { n: CAMP_LEVELS.length, lvl: 0, perks: [], offer: [], total: 0, wins: 0, best: 0 };
}
const CAMP_OLD6 = [1565, 1889, 2560, 1964, 1776, 1810];   // the cities of the campaign when it had six levels
// the campaign being played: this player's own, the one played by two (each phone keeps a copy), or a friend's challenge (reto.js)
const CAMPS = { one: loadCamp(CAMP_KEY), two: loadCamp(CAMP2_KEY) };
function campNow() { return mode === 'camp2' ? CAMPS.two : mode === 'campaign' && RETO.on && RETO.camp ? RETO.camp : CAMPS.one; }
Object.defineProperty(window, 'camp', { get: campNow });
function saveCamp() {
  const c = campNow(); if (c === RETO.camp) return;
  if (c === CAMPS.two && NET.on && NET.role === 'guest' && loadCamp(CAMP2_KEY).lvl > c.lvl) return;   // a guest who got further with someone else keeps that
  try { localStorage.setItem(c === CAMPS.two ? CAMP2_KEY : CAMP_KEY, JSON.stringify(c)); } catch (e) { /* no storage */ }
}
function LV() { return CAMP_LEVELS[camp.lvl]; }
function inCamp() { return typeof mode !== 'undefined' && (mode === 'campaign' || mode === 'camp2'); }
function goalPct() { return inCamp() ? LV().goal : tune.winPercent; }
function applyPerks() { // the powers you hold change these numbers; outside the campaign they are all neutral. With two, they are for both
  Object.assign(PERK, PERK0);
  if (!inCamp()) return;
  for (const p of camp.perks) {
    if (p === 'vida') PERK.hp = 1.3;
    else if (p === 'puno') PERK.punch = 1.5;
    else if (p === 'pisoton') { PERK.stomp = 1.35; PERK.stompCd = 0.7; }
    else if (p === 'rayo') PERK.ray = 1.6;
    else if (p === 'furia') { PERK.rage = 1.5; PERK.rageFull = true; }
    else if (p === 'coraza') PERK.armor = 0.75;
    else if (p === 'regen') PERK.regen = 0.7;    // % of max health per second
    else if (p === 'rugido') PERK.roar = true;
    else if (p === 'zancada') PERK.walk = 1.2;
    else if (p === 'aliento') PERK.cost = 0.65;
    else if (p === 'hambre') PERK.heal = 2;
    else if (p === 'imparable') PERK.combo = 2;
  }
}
function perkName(id) { const p = PERKS.find(q => q.id === id); return p ? p.name : id; }
// the three powers offered after a level: at random. Two phones in a room draw the same three, from the round they just played
function perkOffer() {
  const left = PERKS.filter(p => !camp.perks.includes(p.id));
  let s = NET.on || MANUAL ? (camp.lvl + 1) * 7919 + camp.perks.length * 31 + Math.round(state.score) * 7 + G.destroyed * 13 | 0 : Math.floor(Math.random() * 0x7fffffff);
  const r = () => { s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff; return s / 0x80000000; };
  for (let i = left.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = left[i]; left[i] = left[j]; left[j] = t; }
  return left.slice(0, 3);
}

// ---- the alert: the more of the city falls, the harder the army pushes back --------------------------------------
const ALERT = { lvl: 1, flash: 0 };
const ALERT_TEXT = ['', '', '¡ALERTA 2! MÁS TROPAS EN CAMINO', '¡ALERTA 3! LLEGAN LOS CAZAS', '¡ALERTA 4! EL EJÉRCITO VA CON TODO', '¡ALERTA MÁXIMA!'];
function resetAlert() { ALERT.lvl = inCamp() ? LV().alert : 1; ALERT.flash = 0; }
function armyPace() { return (inCamp() ? LV().pace : 1) * (1 + 0.1 * (ALERT.lvl - 1)); }   // how often the army comes
// How hard it hits: gentle at first, and near the end it can turn a round around. It goes with how much of the city is down, not
// with the clock like the alert, so whoever goes slowly is not punished for it.
const ARMY_HIT = [0, 0, 0.1, 0.4, 1, 2.2];
function armyDmg() { return (inCamp() ? LV().dmg : 1) * (1 + tune.alertDmg * ARMY_HIT[Math.min(5, (inCamp() ? LV().alert : 1) + Math.floor(state.city / 20) + (HX.fin > 0 ? 1 : 0))]) * (BOSS.b && BOSS.b.riv ? 0.5 : 1); }   // with another monster in the city (sorpresas.js) it has two to shoot at
function updateAlert(dt) {
  ALERT.flash = Math.max(0, ALERT.flash - dt);
  const base = inCamp() ? LV().alert : 1;
  const want = Math.min(5, base + Math.floor(state.city / 20) + (state.t > 150 ? 1 : 0));
  if (want > ALERT.lvl) {
    ALERT.lvl = want; ALERT.flash = 2.4;
    showBanner(ALERT_TEXT[want], 2.6, want >= 4 ? '#ff3a3a' : '#ff8a3a');
    sfx('siren'); rumblePattern([40, 80, 40, 80, 40], 0.5);
    if (want >= 3 && JETS.next > state.t + 8) JETS.next = state.t + 5;
  }
}
// the clock: in the campaign it stops while the boss is fighting
function clockT() { return state.t - (HX.bossClock || 0) - (HX.extra || 0); }   // HX.extra: the time a mission gave back (misiones.js)

// ---- fighter jets: a red line on the ground, a scream overhead, then a row of bombs along the line -------------
const JETS = { list: [], bombs: [], next: 1e9, seen: false };
const _jetMat = {};
function jetMats() {
  if (!_jetMat.body) {
    _jetMat.body = ps1Mat({ mat: 0, base: [0.50, 0.55, 0.60], glow: 0.08 });
    _jetMat.dark = ps1Mat({ mat: 0, base: [0.30, 0.33, 0.38], glow: 0.05 });
    _jetMat.glass = ps1Mat({ mat: 0, base: [0.30, 0.55, 0.80], glow: 0.5 });
    _jetMat.fire = ps1Mat({ mat: 0, base: [1.0, 0.55, 0.15], glow: 1.0 });
  }
  return _jetMat;
}
function makeJet() {
  const J = jetMats(), root = new THREE.Group();
  addBox(root, 1.6, 1.4, 9.0, J.body, 0, 0, 0);                 // fuselage
  addBox(root, 1.1, 0.9, 2.2, J.glass, 0, 0.75, 2.2);           // canopy
  const nose = meshAt(spikeGeo(1.4, 2.4, 1.2), J.body, 0, 0, 4.4); nose.rotation.x = Math.PI / 2; root.add(nose);
  addBox(root, 9.5, 0.25, 3.2, J.dark, 0, -0.1, -0.8);          // wings
  addBox(root, 4.2, 0.2, 1.6, J.dark, 0, 0.1, -4.0);            // tailplane
  addBox(root, 0.25, 2.4, 1.8, J.dark, 0, 1.4, -3.8);           // fin
  addBox(root, 0.4, 0.4, 2.0, J.body, 2.6, -0.5, 0.2); addBox(root, 0.4, 0.4, 2.0, J.body, -2.6, -0.5, 0.2); // bombs under the wings
  addBox(root, 1.0, 1.0, 0.4, J.fire, 0, 0, -4.7);              // the engine's glow
  return root;
}
function resetJets() {
  for (const j of JETS.list) { ARMY.scene.remove(j.root); freeMark(j.mark); }
  JETS.list.length = 0; JETS.bombs.length = 0; JETS.next = 1e9; JETS.seen = false;
}
function spawnJet(offset) {
  const root = makeJet(); ARMY.scene.add(root);
  const lead = 1.4, tx = clamp(M.x + M.vx * lead, -70, 70), tz = clamp(M.z + M.vz * lead, -60, 76);
  const a = rng() * Math.PI * 2, dx = Math.sin(a), dz = Math.cos(a), px = -dz * (offset || 0), pz = dx * (offset || 0);
  const half = 34, j = {
    root, dx, dz, y: 24, st: 'warn', t: tune.jetWarn, sx: tx + px - dx * half, sz: tz + pz - dz * half, ex: tx + px + dx * half, ez: tz + pz + dz * half,
    x: 0, z: 0, nextD: 0, mark: allocMark('line'), dropped: 0, sound: false,
  };
  j.x = j.sx - dx * 150; j.z = j.sz - dz * 150;
  placeLine(j.mark, j.sx, j.sz, j.ex, j.ez, 9);
  root.position.set(j.x, j.y, j.z); root.rotation.y = a; root.visible = false;
  JETS.list.push(j);
  sfx('beep', 0.7);
  if (!JETS.seen) { JETS.seen = true; showBanner('¡CAZAS! SAL DE LA LÍNEA ROJA', 2.6, '#ff5a4a'); }
}
function updateJets(dt) {
  if (ALERT.lvl >= 3 && !BOSS.on && state.t >= JETS.next && !state.ending && !armyBlind()) {
    spawnJet(0);
    if (ALERT.lvl >= 5) spawnJet((rng() < 0.5 ? -1 : 1) * 14);
    JETS.next = state.t + tune.jetEvery / armyPace() * (0.85 + 0.3 * rng());
  }
  for (let i = JETS.list.length - 1; i >= 0; i--) {
    const j = JETS.list[i];
    if (j.st === 'warn') {
      j.t -= dt;
      if (j.t < 0.9 && !j.sound) { j.sound = true; sfx('jet'); }
      if (j.t <= 0) { j.st = 'run'; j.root.visible = true; }
    }
    if (j.st === 'warn' && j.t < 0.9) j.root.visible = true;
    if (j.root.visible) {
      const sp = tune.jetSpeed * dt;
      j.x += j.dx * sp; j.z += j.dz * sp;
      j.root.position.set(j.x, j.y, j.z); j.root.rotation.z = Math.sin(state.t * 3 + i) * 0.08;
      if (vrng() < 0.7) fx('smoke', j.x - j.dx * 5, j.y, j.z - j.dz * 5, vspread(0.5), 0, vspread(0.5), vrand(0.6, 1.0), 0.6, 1.8, 0.75, 0.75, 0.8);
      // past the start of the line: bombs away, one every few metres until the end of the line
      const along = (j.x - j.sx) * j.dx + (j.z - j.sz) * j.dz, L = Math.hypot(j.ex - j.sx, j.ez - j.sz);
      if (j.st === 'run' && along >= j.nextD && j.nextD <= L) {
        JETS.bombs.push({ x: j.sx + j.dx * j.nextD, z: j.sz + j.dz * j.nextD, y: j.y - 1, t: 0, dur: 0.55, vx: j.dx * 18, vz: j.dz * 18, sx: j.x, sz: j.z });
        j.nextD += 8.5; j.dropped++;
      }
      if (along > L + 170) { ARMY.scene.remove(j.root); JETS.list.splice(i, 1); }
      else if (along > L + 4 && j.mark) { j.markT = (j.markT || 0) + dt; if (j.markT > 0.7) { freeMark(j.mark); j.mark = null; } }
    }
  }
  for (let i = JETS.bombs.length - 1; i >= 0; i--) {
    const b = JETS.bombs[i];
    b.t += dt;
    if (b.t >= b.dur) {
      JETS.bombs.splice(i, 1);
      boom(b.x, 0.6, b.z, tune.jetSplash, 'shell', { dmg: 2, monsterDamage: tune.jetDamage, shake: 0.55 });
    }
  }
}
function jetSprites() {
  for (const b of JETS.bombs) {
    const u = b.t / b.dur, x = lerp(b.sx, b.x, u), z = lerp(b.sz, b.z, u), y = lerp(b.y, 0.6, u * u);
    fxNow('ember', x, y, z, 0.7, 0.4, 0.4, 0.4, 1, 1.0);
    fxNow('glow', x, y + 0.6, z, 0.6, 1.0, 0.6, 0.3, 0.6, 0.7);
  }
  for (const j of JETS.list) if (j.root.visible) fxNow('glow', j.x - j.dx * 5, j.y, j.z - j.dz * 5, 1.6, 1.0, 0.6, 0.25, 1, 1.2);
}

// ---- the boss: a giant machine that drops from the sky when the city is nearly gone ---------------------------------
const BOSS = { on: false, dead: false, b: null, models: {} };
function bossMats(k) {
  const K = BOSS_KINDS[k];
  return {
    hull: ps1Mat({ mat: 0, base: K.color, glow: 0.10 }),
    dark: ps1Mat({ mat: 0, base: [K.color[0] * 0.45, K.color[1] * 0.45, K.color[2] * 0.48], glow: 0.05 }),
    trim: ps1Mat({ mat: 0, base: K.trim, glow: 0.35 }),
    core: ps1Mat({ mat: 0, base: K.core, glow: 1.0 }),
    eye: ps1Mat({ mat: 0, base: [1.0, 0.15, 0.08], glow: 1.0 }),
    steel: ps1Mat({ mat: 0, base: [0.20, 0.21, 0.24], glow: 0.0 }),
  };
}
function makeMecha(k) {
  const C = bossMats(k), K = BOSS_KINDS[k];
  const root = new THREE.Group(), body = addGroup(root, 0, 0, 0);
  const legs = [];
  for (const s of [-1, 1]) {
    const hip = addGroup(body, s * 2.2, 7.4, 0);
    addBox(hip, 2.4, 3.8, 2.8, C.hull, 0, -1.8, 0);
    addBox(hip, 2.8, 1.0, 3.0, C.trim, 0, -0.2, 0);
    const knee = addGroup(hip, 0, -3.6, 0);
    addBox(knee, 2.7, 3.6, 3.0, C.dark, 0, -1.6, 0.1);
    addBox(knee, 2.0, 1.4, 0.5, C.trim, 0, -0.6, 1.7);            // knee plate
    addBox(knee, 3.4, 1.0, 4.8, C.steel, 0, -3.4, 0.6);           // foot
    for (const cx of [-1, 0, 1]) addBox(knee, 0.7, 0.6, 0.8, C.hull, cx, -3.4, 3.2);
    legs.push({ hip, knee });
  }
  addBox(body, 5.6, 2.0, 3.6, C.steel, 0, 7.8, 0);                 // pelvis
  const torso = addGroup(body, 0, 8.8, 0);
  addBox(torso, 7.4, 6.4, 4.8, C.hull, 0, 3.2, 0);
  addBox(torso, 5.2, 2.6, 0.5, C.trim, 0, 4.4, 2.5);               // chest plate
  for (let i = 0; i < 4; i++) addBox(torso, 0.9, 0.5, 0.2, C.steel, -1.8 + i * 1.2, 4.4, 2.8); // hazard stripes
  const core = addBox(torso, 1.8, 1.8, 0.5, C.core, 0, 2.0, 2.5);  // the reactor: it glows when hurt
  addBox(torso, 6.0, 1.2, 1.6, C.dark, 0, 5.8, -2.6);              // back pack
  for (const s of [-1, 1]) { addBox(torso, 0.8, 2.6, 0.8, C.steel, s * 2.2, 7.6, -2.6); addBox(torso, 1.1, 0.5, 1.1, C.dark, s * 2.2, 9.0, -2.6); } // exhausts
  const arms = [], pods = [];
  for (const s of [-1, 1]) {
    const sh = addGroup(torso, s * 4.6, 5.2, 0);
    addBox(sh, 3.0, 2.8, 3.4, C.dark, s * 0.4, 0, 0);
    const pod = addGroup(sh, s * 0.4, 2.0, 0);                     // missile pod on the shoulder
    addBox(pod, 2.6, 1.6, 2.8, C.hull, 0, 0, 0);
    for (const px of [-0.7, 0.7]) for (const pz of [-0.6, 0.6]) addBox(pod, 0.5, 0.5, 0.3, C.eye, px, 0.2, pz + 1.3 * (pz > 0 ? 1 : 0.2));
    pods.push(pod);
    addBox(sh, 1.9, 3.6, 1.9, C.hull, s * 0.4, -2.8, 0);
    const el = addGroup(sh, s * 0.4, -4.6, 0);
    addBox(el, 2.4, 3.4, 2.6, C.dark, 0, -1.6, 0.2);
    addBox(el, 1.0, 1.0, 3.2, C.steel, 0, -2.6, 1.8);              // arm cannon
    addBox(el, 2.9, 1.2, 3.0, C.trim, 0, -3.6, 0.2);               // fist
    arms.push({ sh, el });
  }
  const neck = addGroup(torso, 0, 6.6, 0.3);
  addBox(neck, 1.6, 1.0, 1.6, C.steel, 0, 0.3, 0);
  const head = addGroup(neck, 0, 0.8, 0);
  addBox(head, 3.2, 2.4, 3.2, C.hull, 0, 1.2, 0);
  const eye = addBox(head, 2.6, 0.6, 0.4, C.eye, 0, 1.4, 1.7);    // the visor
  addBox(head, 0.3, 2.6, 0.3, C.steel, 1.1, 3.4, -0.6);            // antenna
  const tip = addBox(head, 0.5, 0.5, 0.5, C.eye, 1.1, 4.8, -0.6);
  if (K.laser) { addBox(head, 1.0, 1.0, 1.2, C.trim, 0, 2.7, 0.6); }  // the laser's eye on top
  if (k >= 3) for (const s of [-1, 1]) { const h = meshAt(spikeGeo(0.9, 2.2, 0.9), C.trim, s * 1.4, 2.4, 0); h.rotation.z = -s * 0.4; head.add(h); }
  root.scale.setScalar(K.scale);
  return { root, body, torso, legs, arms, pods, neck, head, eye, core, tip, C };
}
function bossModel(k) { return BOSS.models[k] || (BOSS.models[k] = makeMecha(k)); }
function resetBoss() {
  if (BOSS.b) { ARMY.scene.remove(BOSS.b.R.root); for (const mk of BOSS.b.marks) freeMark(mk); }
  BOSS.on = false; BOSS.dead = false; BOSS.b = null; BOSS.missiles = [];
  HX.bossClock = 0;
}
function spawnBoss() {
  const k = LV().boss, K = BOSS_KINDS[k], R = bossModel(k);
  // it lands in front of the monster, on the city side, a fair way off
  const a = cam.yaw + (rng() - 0.5) * 0.8;
  let x = clamp(M.x + Math.sin(a) * 30, -66, 66), z = clamp(M.z + Math.cos(a) * 30, -60, 70);
  if (Math.hypot(x - M.x, z - M.z) < 18) { x = clamp(M.x, -60, 60); z = clamp(M.z - 28, -60, 70); }
  const hp = K.hp * (PL.n > 1 ? BOSS_TWO : 1);
  const b = { k, K, R, x, z, px: x, pz: z, y: 70, py: 70, yaw: Math.atan2(M.x - x, M.z - z), hp, max: hp, st: 'drop', t: 0, atkCd: 2.4, act: null, actT: 0, aim: [0, 0],
    marks: [], walk: 0, hurtT: 0, stagger: 0, deadT: 0, crushT: 0, hitBy: 0, boomT: 0, laserHit: false, stepIdx: 0, show: 0 };
  R.root.position.set(x, 70, z); R.root.rotation.set(0, b.yaw, 0);
  ARMY.scene.add(R.root);
  BOSS.on = true; BOSS.b = b; BOSS.missiles = [];
  // the jets and the waves step back: this is a duel
  for (const j of JETS.list) { ARMY.scene.remove(j.root); freeMark(j.mark); }
  JETS.list.length = 0;
  const mk = allocMark('disc'); placeDisc(mk, x, z, 8 * K.scale); b.marks.push(mk);
  showBanner('¡ALERTA! ¡LLEGA ' + K.name + '!', 2.6, '#ff3a3a');
  sfx('siren'); sfx('jet', 0.6);
  logEvent({ kind: 'boss', step: 'spawn' });
}
const BOSS_TWO = 1.7;   // how much more it takes against two monsters
// with two players it goes after one for a while, then after the other; never after a fallen one
function bossAim(b, dt) {
  if (PL.n < 2) return;
  b.tgT = (b.tgT || 0) - dt;
  if (!b.tg || b.tg.M.dead || b.tgT <= 0 && !b.act) {
    const up = PL.list.filter(p => !p.M.dead);
    b.tg = up.length < 2 ? up[0] || PL.list[0] : b.tg && !b.tg.M.dead ? up.find(p => p !== b.tg) : nearestPlayer(b.x, b.z);
    b.tgT = 5 + rng() * 3;
  }
  aimAt(b.tg);
}
function bossHit(dmg, how) { // the monster lands a blow on the boss
  const b = BOSS.b;
  if (!b || b.st === 'drop' || b.st === 'dying' || b.hp <= 0) return;
  b.hp -= dmg; b.hurtT = 0.18; furyGain(dmg / 9);   // emocion.js: the last fury, against a boss
  HX.bossHurt = 0.3;
  if (how !== 'fire') {
    fxSparks(b.x, 8 * b.K.scale, b.z, 10, 16);
    sfxAt(b.riv ? 'punchHit' : 'clang', Math.min(1, 0.4 + dmg / 20), b.x, b.z); rumble(0.6, 60);
    G.freeze = Math.max(G.freeze, 2);
  } else if (vrng() < 0.2) fxSparks(b.x + vspread(2), 9, b.z + vspread(2), 2, 8);
  if (dmg >= 30) { b.stagger = 1.2; b.act = null; clearBossMarks(); }
  comboFeed(dmg * 0.35); state.score += Math.round(dmg * 6 * comboMult());   // the combo counts against it too
  if (b.hp <= 0) {
    b.hp = 0; b.st = 'dying'; b.deadT = 0; clearBossMarks();
    showBanner('¡' + b.K.name + ' CAE!', 2.4, '#ffd34a');
    sfx('boom', 1); G.shake = 1.2; rumble(1, 300);
  }
}
function clearBossMarks() { const b = BOSS.b; if (!b) return; for (const mk of b.marks) freeMark(mk); b.marks.length = 0; }
function bossNear(x, z, r) { const b = BOSS.b; return b && b.st !== 'drop' && b.hp > 0 && Math.hypot(b.x - x, b.z - z) < r + 4.2 * b.K.scale; }
// the player's moves on the boss: called from the punch, the stomp, the special and the beam
function bossMelee(cx, cz, r, dmg, how) { if (bossNear(cx, cz, r)) { bossHit(dmg, how); return 1; } return 0; }
function bossInCone(test, dt) { const b = BOSS.b; if (b && b.hp > 0 && b.st !== 'drop' && test(b.x, 9 * b.K.scale, b.z, 5 * b.K.scale)) bossHit(tune.bossSpecialDps * dt, 'fire'); }

function updateBoss(dt) {
  const b = BOSS.b;
  if (!b) return;
  bossAim(b, dt);
  b.px = b.x; b.pz = b.z; b.py = b.y;
  b.hurtT = Math.max(0, b.hurtT - dt); b.stagger = Math.max(0, b.stagger - dt);
  const K = b.K, S = K.scale, dk = inCamp() ? LV().dmg : 1;
  const dx = M.x - b.x, dz = M.z - b.z, d = Math.hypot(dx, dz), want = Math.atan2(dx, dz);
  if (b.st === 'drop') {
    b.t += dt;
    const u = clamp(b.t / 1.3, 0, 1);
    b.y = 70 * (1 - u * u);
    if (vrng() < 0.8) fx('fire', b.x + vspread(2), b.y + 2, b.z + vspread(2), vspread(2), -8, vspread(2), 0.35, 1.6, 0.6);   // the thrusters
    if (u >= 1) {
      b.st = 'fight'; b.y = 0; b.t = 0; clearBossMarks();
      hitBlocks(b.x, 0, b.z, 7 * S, 3, { cause: 'boss', disc: true, maxY: 30, radial: true, speed: 14 });
      fxExplosion(b.x, 1, b.z, 7, true);
      fx('ring', b.x, 0.12, b.z, 0, 0, 0, 0.8, 3, 26);
      fx('shock', b.x, 0.14, b.z, 0, 0, 0, 0.4, 1, 18);
      for (let k = 0; k < 24; k++) { const a = k / 24 * 6.283; fx('dust', b.x + Math.cos(a) * 4, 1, b.z + Math.sin(a) * 4, Math.cos(a) * 22, vrand(2, 5), Math.sin(a) * 22, vrand(0.8, 1.3), 2, 5); }
      G.shake = 1.4; cam.kick = 1; G.freeze = Math.max(G.freeze, 5);
      sfx('boom', 1); sfx('stomp', 1); rumblePattern([140, 60, 220, 60, 90], 1);
      forPlayers(() => { if (Math.hypot(M.x - b.x, M.z - b.z) < 9 * S) hurtMonster(10 * dk, 'boss'); });
      meleeArmy(b.x, b.z, 8 * S, 0, 0, 'stomp'); geShock(b.x, b.z, 20 * S, 9);
      startRoar(0.6);
    }
    return;
  }
  if (b.st === 'dying') {
    b.deadT += dt;
    if (b.riv) { rivalOver(b, dt); return; }   // sorpresas.js: another monster, not a machine
    b.boomT -= dt;
    if (b.boomT <= 0) {
      b.boomT = 0.22;
      const ex = b.x + vspread(3 * S), ey = vrand(4, 14) * S, ez = b.z + vspread(3 * S);
      fxExplosion(ex, ey, ez, 3.5, false); sfxAt('boom', 0.6, ex, ez); G.shake = Math.max(G.shake, 0.6);
      for (let k = 0; k < 3; k++) spawnPiece(ex, ey, ez, vspread(10), vrand(6, 14), vspread(10), vrand(0.8, 1.6), K.color[0] * 0.5, K.color[1] * 0.5, K.color[2] * 0.5, 0);
    }
    if (b.deadT > 2.4 && !BOSS.dead) {
      BOSS.dead = true;
      fxExplosion(b.x, 6, b.z, 10, true); fx('ring', b.x, 0.12, b.z, 0, 0, 0, 0.9, 4, 30);
      for (let k = 0; k < 18; k++) spawnPiece(b.x, vrand(3, 12), b.z, vspread(16), vrand(8, 20), vspread(16), vrand(1, 2.2), K.color[0] * 0.5, K.color[1] * 0.5, K.color[2] * 0.5, 0);
      sfx('boom', 1); sfx('collapse', 1); G.shake = 1.5; HX.flashT = 0.35; rumble(1, 500);
      award(tune.pointsBoss * (1 + LV().boss), b.x, 14, b.z, 'boss', null);
      ARMY.scene.remove(b.R.root);
      logEvent({ kind: 'boss', step: 'down' });
    }
    return;
  }
  // fighting
  if (b.riv) { b.t += dt; rivalFight(b, dt, d, want); return; }
  if (b.stagger <= 0) b.yaw += clamp(angDiff(b.yaw, want), -2.2 * dt, 2.2 * dt);
  // walking up to the monster, crushing what is in the way
  if (!b.act && b.stagger <= 0 && d > 11 * S) {
    const sp = K.speed * dt * Math.min(1, Math.max(0.2, Math.cos(angDiff(b.yaw, want))));
    b.x += Math.sin(b.yaw) * sp; b.z += Math.cos(b.yaw) * sp; b.walk += sp * 0.45;
    b.x = clamp(b.x, -74, 74); b.z = clamp(b.z, -66, 76);
    b.crushT -= dt;
    if (b.crushT <= 0) { b.crushT = 0.2; hitBlocks(b.x + Math.sin(b.yaw) * 2.5, 0, b.z + Math.cos(b.yaw) * 2.5, 4.2 * S, 3, { cause: 'boss', disc: true, maxY: 40, dx: Math.sin(b.yaw), dz: Math.cos(b.yaw), speed: 8 }); }
    const si = Math.floor(b.walk / Math.PI);
    if (si !== b.stepIdx) { b.stepIdx = si; G.shake = Math.max(G.shake, 0.35); sfxAt('mechStep', 0.9, b.x, b.z); rumble(0.3, 40); fxStep(b.x + Math.cos(b.yaw) * 2.2 * (si & 1 ? 1 : -1), b.z - Math.sin(b.yaw) * 2.2 * (si & 1 ? 1 : -1), false); }
  }
  // it shoves the monster back if they stand too close
  forPlayers(() => { const ox = M.x - b.x, oz = M.z - b.z, e = Math.hypot(ox, oz); if (e < 6.5 * S && e > 0.01) { const push = (6.5 * S - e) * 0.5; moveSlide(M, ox / e * push, oz / e * push, MK().rad); } });
  // choosing an attack
  if (!b.act && b.stagger <= 0) {
    b.atkCd -= dt;
    if (b.atkCd <= 0) {
      if (d < 15 * S && rng() < 0.65) startBossAct(b, 'slam');
      else if (K.laser && rng() < 0.5) startBossAct(b, 'laser');
      else startBossAct(b, 'salvo');
    }
  }
  if (b.act) {
    b.actT += dt;
    if (b.act === 'slam') {
      if (b.actT >= 1.35 && !b.done) {
        b.done = true; clearBossMarks();
        boom(b.aim[0], 0.6, b.aim[1], 6.2 * S, 'boss', { dmg: 3, monsterDamage: 11 * dk, shake: 1.1 });
        fx('shock', b.aim[0], 0.14, b.aim[1], 0, 0, 0, 0.3, 1, 12 * S); fx('cracks', b.aim[0], 0.08, b.aim[1], 0, 0, 0, 18, 6 * S, 6.5 * S);
        sfxAt('stomp', 1, b.x, b.z); rumble(0.9, 160); cam.kick = Math.max(cam.kick, 0.6);
      }
      if (b.actT >= 2.6) endBossAct(b);   // its fists stay stuck in the street a moment: the time to hit back
    } else if (b.act === 'salvo') {
      if (b.actT >= 0.5 && !b.done) {
        b.done = true;
        const n = K.salvo;
        for (let i = 0; i < n; i++) {
          const r = i === 0 ? 0 : 3 + rng() * 9, a = rng() * 6.283;
          const tx = clamp(M.x + M.vx * 1.2 + Math.sin(a) * r, -80, 80), tz = clamp(M.z + M.vz * 1.2 + Math.cos(a) * r, -74, 100);
          const mk = allocMark('disc'); placeDisc(mk, tx, tz, 4.2);
          const pod = i & 1;
          BOSS.missiles.push({ sx: b.x + Math.cos(b.yaw) * 5 * S * (pod ? 1 : -1), sz: b.z - Math.sin(b.yaw) * 5 * S * (pod ? 1 : -1), sy: 18 * S, tx, tz, t: -i * 0.12, dur: 1.35, mark: mk });
        }
        sfxAt('missile', 1, b.x, b.z); for (const p of b.R.pods) { p.getWorldPosition(_bv); fxMuzzle(_bv.x, _bv.y + 1, _bv.z, 1.6, true); }
      }
      if (b.actT >= 1.4) endBossAct(b);
    } else if (b.act === 'laser') {
      const L = 80;
      if (b.actT < 1.15) { // charging: the eye fills with light, the line on the ground locks on
        b.R.eye.getWorldPosition(_bv);
        fxNow('glow', _bv.x, _bv.y, _bv.z, 1.5 + b.actT * 3, 1.0, 0.25, 0.15, 1, 1.4);
        if (vrng() < 0.6) fx('flash', _bv.x + vspread(3), _bv.y + vspread(3), _bv.z + vspread(3), 0, 0, 0, 0.2, 0.8, 0.1, 1, 0.3, 0.2);
      } else if (!b.done) {
        b.done = true; clearBossMarks();
        const ux = Math.sin(b.aim[2]), uz = Math.cos(b.aim[2]), sx = b.x + ux * 3, sz = b.z + uz * 3;
        G.curCause = 'boss';
        for (const bl of CITY.blocks) {
          if (!bl.alive || bl.y > 14) continue;
          const vx = bl.x - sx, vz = bl.z - sz, t = vx * ux + vz * uz;
          if (t >= 0 && t <= L && Math.abs(vx * uz - vz * ux) <= 2.6) killBlock(bl, 'boss', ux, uz, 12, t / L * 0.3);
        }
        settleColumns();
        forPlayers(() => { const vx = M.x - sx, vz = M.z - sz, t = vx * ux + vz * uz; if (t >= -2 && t <= L && Math.abs(vx * uz - vz * ux) <= 3.0 + MK().rad * 0.6) hurtMonster(19 * dk, 'boss'); });
        for (const s of ARMY.soldiers) if (s.st !== 2) { const vx = s.x - sx, vz = s.z - sz, t = vx * ux + vz * uz; if (t >= 0 && t <= L && Math.abs(vx * uz - vz * ux) <= 3) killSoldier(s, ux, uz, 14, 'boss'); }
        HX.laser = { sx, sz, ux, uz, L, y0: 16 * S, t: 0.5, max: 0.5 };
        for (let dd = 0; dd < L; dd += 2) {
          const x = sx + ux * dd, z = sz + uz * dd;
          fx('flash', x, 1.5, z, vspread(1.5), 2 + vrng() * 3, vspread(1.5), 0.4 + vrng() * 0.3, 2.2, 0.5, 1, 0.3, 0.2);
          if (dd > 4 && z < 78) fx('scorch', x + vspread(0.5), 0.07, z + vspread(0.5), 0, 0, 0, 25, 1.6, 2.0);
        }
        fxLight(sx + ux * 20, 4, sz + uz * 20, 30, 1.8, 0.4, 0.3, 0.6);
        sfxAt('laser', 1, b.x, b.z); G.shake = Math.max(G.shake, 0.9); rumble(0.8, 200);
      }
      if (b.actT >= 1.9) endBossAct(b);
    }
  }
  // its missiles in the air
  for (let i = BOSS.missiles.length - 1; i >= 0; i--) {
    const m = BOSS.missiles[i];
    m.t += dt;
    if (m.t <= 0) continue;
    const p = missilePos(m);
    if (vrng() < 0.8) fx('smoke', p[0], p[1], p[2], 0, 0.5, 0, 0.6, 0.4, 1.4, 0.6, 0.58, 0.58);
    if (m.t >= m.dur) {
      BOSS.missiles.splice(i, 1); freeMark(m.mark);
      boom(m.tx, 0.6, m.tz, 4.2, 'boss', { dmg: 2, monsterDamage: 5.5 * dk, shake: 0.5 });
    }
  }
}
const _bv = new THREE.Vector3();
function missilePos(m) { const u = clamp(m.t / m.dur, 0, 1); return [lerp(m.sx, m.tx, u), m.sy * (1 - u) + 30 * 4 * u * (1 - u) * 0.6 + 0.5, lerp(m.sz, m.tz, u)]; }
function startBossAct(b, act) {
  b.act = act; b.actT = 0; b.done = false;
  const S = b.K.scale;
  if (act === 'slam') {
    const fx0 = Math.sin(b.yaw), fz0 = Math.cos(b.yaw);
    b.aim[0] = b.x + fx0 * 5.5 * S; b.aim[1] = b.z + fz0 * 5.5 * S;
    const mk = allocMark('disc'); placeDisc(mk, b.aim[0], b.aim[1], 6.2 * S); b.marks.push(mk);
    sfx('beep', 0.8);
  } else if (act === 'laser') {
    b.aim[2] = Math.atan2(M.x + M.vx * 0.6 - b.x, M.z + M.vz * 0.6 - b.z); b.yaw = b.aim[2];
    const ux = Math.sin(b.aim[2]), uz = Math.cos(b.aim[2]);
    const mk = allocMark('line'); placeLine(mk, b.x + ux * 3, b.z + uz * 3, b.x + ux * 83, b.z + uz * 83, 6.5); b.marks.push(mk);
    sfx('charge');
  } else sfx('beep', 0.6);
}
function endBossAct(b) { b.act = null; b.actT = 0; clearBossMarks(); b.atkCd = 2.1 / Math.sqrt(armyPace()) * (0.8 + 0.4 * rng()); }
function bossSprites() {
  for (const m of BOSS.missiles) {
    if (m.t <= 0) continue;
    const p = missilePos(m);
    fxNow('glow', p[0], p[1], p[2], 1.1, 1.0, 0.5, 0.2, 1, 1.2); fxNow('ember', p[0], p[1], p[2], 0.55, 1, 0.9, 0.6, 1, 1.4);
  }
  if (HX.laser) {
    const B = HX.laser, k = B.t / B.max;
    for (let d = 0; d < B.L; d += 3) {
      const x = B.sx + B.ux * d, z = B.sz + B.uz * d, y = Math.max(1.4, B.y0 - (B.y0 - 1.5) * Math.min(1, d / 14));
      fxNow('glow', x, y, z, 2.8 * k, 1.0, 0.25, 0.15, 1, 1.2 * k);
      fxNow('glow', x, y, z, 1.1 * k, 1, 1, 1, 1, 1.4);
    }
  }
}
function updateLaser(dt) { if (HX.laser) { HX.laser.t -= dt; if (HX.laser.t <= 0) HX.laser = null; } }
// the boss's pose: a heavy, stiff walk, arms that rise before a slam, a stagger when it is hit hard
function poseBoss() {
  const b = BOSS.b;
  if (!b || BOSS.dead) return;
  if (b.riv) { poseRival(b); return; }
  const R = b.R, a = ALPHA, S = b.K.scale;
  const x = lerp(b.px, b.x, a), z = lerp(b.pz, b.z, a), y = lerp(b.py, b.y, a);
  R.root.position.set(x, y, z); R.root.rotation.y = b.yaw;
  const ph = b.walk, moving = !b.act && b.st === 'fight' && b.stagger <= 0;
  const w = moving ? 1 : 0;
  R.body.position.y = Math.abs(Math.sin(ph)) * 0.6 * w;
  R.torso.rotation.set(0.05, Math.sin(ph) * 0.1 * w, Math.sin(ph) * 0.04 * w);
  for (let i = 0; i < 2; i++) {
    const s = i ? -1 : 1;
    R.legs[i].hip.rotation.x = -Math.sin(ph) * 0.5 * w * s;
    R.legs[i].knee.rotation.x = Math.max(0, Math.sin(ph) * s) * 0.7 * w;
    R.arms[i].sh.rotation.set(Math.sin(ph) * 0.3 * w * s, 0, 0);
    R.arms[i].el.rotation.x = -0.3;
  }
  if (b.act === 'slam') {
    const u = clamp(b.actT / 1.35, 0, 1), down = b.actT >= 1.35 ? clamp(1 - (b.actT - 2.1) / 0.5, 0, 1) : 0;
    const up = b.actT < 1.35 ? ease3(u) : 0;
    for (const A of R.arms) { A.sh.rotation.x = -2.6 * up + 0.4 * down; A.el.rotation.x = -0.6 * up; }
    R.torso.rotation.x = -0.25 * up + 0.4 * down;
    R.body.position.y = -1.2 * down;
  } else if (b.act === 'salvo') {
    const k = clamp(b.actT / 0.4, 0, 1);
    R.torso.rotation.x = -0.18 * k;
    for (const A of R.arms) A.sh.rotation.x = -0.4 * k;
  } else if (b.act === 'laser') {
    const k = clamp(b.actT / 0.6, 0, 1);
    R.neck.rotation.x = 0.15 * k; R.torso.rotation.x = 0.1 * k;
    for (const A of R.arms) { A.sh.rotation.z = (A === R.arms[0] ? 1 : -1) * 0.4 * k; }
  } else R.neck.rotation.x = 0;
  if (b.stagger > 0) { const k = b.stagger / 1.2; R.torso.rotation.x -= 0.45 * k; R.body.position.y -= 0.8 * k; R.root.rotation.z = Math.sin(uiT * 30) * 0.03 * k; }
  else R.root.rotation.z = 0;
  if (b.st === 'dying') { const u = clamp(b.deadT / 2.4, 0, 1); R.root.rotation.z = 0.5 * ease3(u); R.body.position.y = -2 * u; R.root.position.y = y - 2 * u * u; }
  // the reactor and the eye: they flash white when hit, the tip of the antenna blinks
  const hurt = b.hurtT > 0 ? 1 : 0, low = b.hp / b.max;
  R.C.core.uniforms.uBase.value.set(...(hurt ? [1, 1, 1] : b.K.core));
  R.C.hull.uniforms.uBase.value.set(...(hurt ? [1, 0.9, 0.85] : b.K.color));
  R.tip.visible = Math.floor(uiT * 3) % 2 === 0;
  R.core.getWorldPosition(_bv);
  fxNow('glow', _bv.x, _bv.y, _bv.z, 1.6 + Math.sin(uiT * 8) * 0.2, b.K.core[0], b.K.core[1], b.K.core[2], 1, 0.8);
  R.eye.getWorldPosition(_bv);
  fxNow('glow', _bv.x, _bv.y, _bv.z, 1.2, 1.0, 0.25, 0.15, 1, 0.7 + SHARED.uNight.value * 0.5);
  // badly hurt: it smokes and sparks
  if (low < 0.5 && b.st === 'fight' && vrng() < (0.6 - low)) { fx('smoke', x + vspread(2 * S), vrand(8, 14) * S, z + vspread(2 * S), vspread(1), 3, vspread(1), 1.2, 1, 3, 0.2, 0.2, 0.22); if (vrng() < 0.3) fxSparks(x + vspread(2), 11 * S, z + vspread(2), 2, 8); }
}
function bossLights(out) {
  const b = BOSS.b;
  if (!b || BOSS.dead || b.riv) return;
  const c = b.K.core;
  out.push([b.x, 10 * b.K.scale, b.z, 14, c[0] * 0.9, c[1] * 0.9, c[2] * 0.9]);
}

// ---- the roar power: a ring of force that throws soldiers and stops tanks for a moment -------------------------
function roarBlast() {
  if (!PERK.roar) return;
  const r = 20;
  for (const s of ARMY.soldiers) if (s.st !== 2) { const dx = s.x - M.x, dz = s.z - M.z; if (dx * dx + dz * dz < r * r) killSoldier(s, dx, dz, 15, 'stomp'); }
  for (const t of ARMY.tanks.slice()) { const dx = t.x - M.x, dz = t.z - M.z; if (dx * dx + dz * dz < r * r) { t.fireT += 2.5; hurtTank(t, 2, 'stomp'); } }
  fx('ring', M.x, 0.2, M.z, 0, 0, 0, 0.6, 3, r * 1.1);
  fx('shock', M.x, 0.25, M.z, 0, 0, 0, 0.35, 2, r);
  rumble(0.7, 160);
}

// ---- one step: everything in this file that moves --------------------------------------------------------------
function resetChallenge() { resetAlert(); resetJets(); resetBoss(); HX.laser = null; HX.bossHurt = 0; if (ALERT.lvl >= 3) JETS.next = 30; }
function updateChallenge(dt) {
  const m0 = M, k0 = monKind;
  updateAlert(dt);
  if (PL.n > 1) { const p = PL.list[Math.floor(state.t / 9) % 2]; aimAt(p.M.dead ? PL.list[1 - p.idx] : p); }   // the jets go for one, then for the other
  updateJets(dt);
  updateBoss(dt);
  M = m0; monKind = k0;
  updateLaser(dt);
  if (BOSS.on && !BOSS.dead) HX.bossClock = (HX.bossClock || 0) + dt;
  HX.bossHurt = Math.max(0, (HX.bossHurt || 0) - dt);
  if (PERK.regen > 0 && !state.ending) forPlayers(() => { if (!M.dead) M.hp = Math.min(maxHp(), M.hp + PERK.regen / 100 * maxHp() * dt); });
}
function challengeSprites() { jetSprites(); bossSprites(); }

// ---- the end of a campaign level, and the choice of a power ---------------------------------------------------------
function campaignEnd(st) {
  HX.campDone = false;
  if (st.ending !== 'win' || camp === RETO.camp) return;   // a friend's challenge doesn't move this player's campaign
  ownWin(camp.lvl);   // ganar.js: the first bosses give a monster
  camp.total = (camp.total || 0) + st.score;
  if (camp.lvl >= CAMP_LEVELS.length - 1) {   // the last city: the campaign is won, and starts again from the first
    HX.campDone = true; HX.campTotal = camp.total;
    camp.wins = (camp.wins | 0) + 1; camp.best = Math.max(camp.best | 0, HX.campTotal);
    campZero(camp);
  } else camp.offer = perkOffer().map(p => p.id);
  saveCamp();
}
function perkDue() { return inCamp() && !!camp.offer && camp.offer.length > 0; }   // a level is won and its power is still to pick
function openPerks() { HX.offer = camp.offer.map(id => PERKS.find(p => p.id === id)); HX.psel = 0; HX.screenT = uiT; }
function choosePerk(id) {
  id = id || (HX.offer && HX.offer[HX.psel] || {}).id;
  if (id && !camp.perks.includes(id)) camp.perks.push(id);
  camp.offer = [];
  camp.lvl = Math.min(CAMP_LEVELS.length - 1, camp.lvl + 1);
  saveCamp();
}
function campZero(c) { c.lvl = 0; c.perks = []; c.offer = []; c.total = 0; }
function restartCampaign() { campZero(CAMPS.one); try { localStorage.setItem(CAMP_KEY, JSON.stringify(CAMPS.one)); } catch (e) { /* no storage */ } }
// words wrapped to fit a width in pixels of the 5x7 font (6 px a letter)
function wrap5(s, w) {
  const out = [], max = Math.floor((w + 1) / 6);
  let line = '';
  for (const word of s.split(' ')) { const t = line ? line + ' ' + word : word; if (t.length > max && line) { out.push(line); line = word; } else line = t; }
  if (line) out.push(line);
  return out;
}
function drawPerkHud() {
  const g = hud, offer = HX.offer || [];
  dimAll(0.62);
  topShade(70, 0.6);
  textFx(g, '¡NIVEL ' + (camp.lvl + 1) + ' SUPERADO!', RW / 2, 14, FX.gold, { scale: 3, align: 'center' });
  text5(g, NET.on ? netPerkTitle() : 'ELIGE UN PODER PARA EL NIVEL ' + (camp.lvl + 2) + ': ' + CAMP_LEVELS[Math.min(camp.lvl + 1, CAMP_LEVELS.length - 1)].name, RW / 2, 42, COL.white, { align: 'center' });
  const cw = 112, gap = 8, x0 = Math.floor((RW - (cw * 3 + gap * 2)) / 2);
  offer.forEach((p, i) => {
    const x = x0 + i * (cw + gap), on = i === HX.psel, y = 58 + (on ? -3 : 0);
    panel5(g, x, y, cw, 96, { fill: on ? 'rgba(150,40,20,0.92)' : 'rgba(26,12,40,0.86)', edge: on ? '#ffd34a' : 'rgba(255,170,90,0.5)' });
    wrap5(p.name, cw - 10).forEach((l, k) => text5(g, l, x + cw / 2, y + 10 + k * 10, on ? COL.yellow : COL.white, { align: 'center', scale: 1 }));
    g.fillStyle = on ? 'rgba(255,211,74,0.6)' : 'rgba(255,255,255,0.15)'; g.fillRect(x + 10, y + 32, cw - 20, 1);
    wrap5(p.desc, cw - 12).forEach((l, k) => text5(g, l, x + cw / 2, y + 40 + k * 10, on ? COL.white : COL.gray, { align: 'center' }));
    if (on) text5(g, Math.floor(uiT * 3) % 2 ? '> ELEGIR <' : '  ELEGIR  ', x + cw / 2, y + 82, COL.yellow, { align: 'center' });
  });
  const have = camp.perks.map(perkName);
  if (have.length) text5(g, 'YA TIENES: ' + have.join(' · '), RW / 2, 166, COL.gray, { align: 'center' });
  menuDraw(g);   // menu.js: the button under the cards; a click or a tap on a card chooses it too
}
// the boss's health along the bottom of the screen
function drawBossBar() {
  const b = BOSS.b;
  if (!b || BOSS.dead) return;
  const g = hud, w = 300, x = Math.floor((RW - w) / 2), y = 192;
  panel5(g, x - 4, y - 4, w + 8, 20, { fill: 'rgba(30,6,10,0.85)', edge: HX.bossHurt > 0 ? '#ffffff' : '#ff4a3a' });
  text5(g, b.K.name, x, y, COL.red);
  text5(g, b.st === 'drop' ? 'LLEGANDO' : Math.ceil(b.hp / b.max * 100) + '%', x + w, y, COL.white, { align: 'right' });
  bar5(g, x, y + 8, w, 5, b.hp / b.max, HX.bossHurt > 0 ? '#ffffff' : b.hp / b.max < 0.3 && Math.floor(uiT * 6) % 2 ? COL.yellow : COL.red, '#2a0a0a');
}
// the alert level: five stars under the clock
function drawAlert(g, cx, y) {
  const n = ALERT.lvl, flash = ALERT.flash > 0 && Math.floor(uiT * 8) % 2;
  text5(g, 'ALERTA', cx - 4, y, flash ? COL.white : n >= 4 ? COL.red : COL.orange, { align: 'right' });
  for (let i = 0; i < 5; i++) text5(g, '*', cx + 2 + i * 7, y, i < n ? (flash ? COL.white : n >= 4 ? COL.red : COL.yellow) : 'rgba(255,255,255,0.18)');
}
