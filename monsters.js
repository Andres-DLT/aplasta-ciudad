'use strict';
// The four monsters you can play, each an original design built from boxes in the PS1 look.
// Every model gives the same rig as makeMonster() (body, hips, spine, neck, head, jaw, arms, legs, tail,
// plates, eyes), so the game's walk, punch, stomp and roar poses work on all of them; `extra` adds what
// only that monster does (a crab's pincers, an octopus's tentacles, a golem's glowing cracks).
// The numbers in each kind multiply the values in config.js, so tuning there still moves every monster.

const MON_KEY = 'aplasta-ciudad-monstruo';
const MON_ORDER = ['reptil', 'cangrejo', 'golem', 'pulpo'];
const MON = {
  reptil: {
    name: 'REPTIL DE FUEGO', tag: 'REPTIL', line: 'EQUILIBRADO · SU FUEGO TREPA POR LOS EDIFICIOS',
    hp: 1.15, armor: 0.95, walk: 1, water: 1, rad: 2.6, stepShake: 1, stomp: 1,
    punch: { kind: 'fist', reach: 1, radius: 1, dmg: 1.5 },
    special: 'fire', spName: 'FUEGO', spLong: 'ALIENTO DE FUEGO', range: 1.1, angle: 1, cost: 1,
    mouthY: 15, mouthF: 4.4, startZ: 86, fist: [0, -3.3, 0.6],
    beam: [0.55, 0.92, 1.0], beamHex: '#8ae8ff', roar: [110, 55, 70, 'sawtooth'], hiss: 700,
    stats: [3, 3, 3],      // vida, fuerza, velocidad, out of 5, for the menu
  },
  cangrejo: {
    name: 'CANGREJO BLINDADO', tag: 'CANGREJO', line: 'AGUANTA MÁS · SUS PINZAS CORTAN TORRES ENTERAS',
    hp: 1.5, armor: 0.7, walk: 0.86, water: 1.15, rad: 3.0, stepShake: 0.8, stomp: 0.9,
    punch: { kind: 'claw', reach: 1.05, radius: 0.72, dmg: 1.5 },
    special: 'steam', spName: 'VAPOR', spLong: 'VAPOR HIRVIENTE', range: 0.78, angle: 1.05, cost: 0.95,
    mouthY: 6.2, mouthF: 5.8, startZ: 86, fist: [0, 0.2, 4.6],
    beam: [0.55, 1.0, 0.78], beamHex: '#8affc4', roar: [260, 140, 520, 'square'], hiss: 3200,
    stats: [5, 3, 2],
  },
  golem: {
    name: 'GÓLEM DE LAVA', tag: 'GÓLEM', line: 'LENTO Y PESADO · SUS CHARCOS DE LAVA DERRITEN LO QUE TOCAN',
    hp: 1.35, armor: 0.85, walk: 0.72, water: 0.8, rad: 2.8, stepShake: 2.4, stomp: 1.32,
    punch: { kind: 'fist', reach: 1.02, radius: 1.3, dmg: 1.5 },
    special: 'lava', spName: 'LAVA', spLong: 'ESCUPIR LAVA', range: 0.85, angle: 0.85, cost: 0.9,
    mouthY: 14.6, mouthF: 3.4, startZ: 86, fist: [0, -3.6, 0.4], puddles: true,
    beam: [1.0, 0.6, 0.22], beamHex: '#ffa04a', roar: [62, 24, 41, 'sawtooth'], hiss: 380,
    stats: [4, 5, 1],
  },
  pulpo: {
    name: 'PULPO MARINO', tag: 'PULPO', line: 'LLEGA POR LA COSTA · SUS TENTÁCULOS ARRASTRAN EDIFICIOS',
    hp: 1.05, armor: 0.95, walk: 1.05, water: 1.7, rad: 2.7, stepShake: 0.5, stomp: 1,
    punch: { kind: 'lash', reach: 1.6, radius: 1.12, dmg: 1 },
    special: 'drag', spName: 'TENTÁCULOS', spLong: 'TENTÁCULOS QUE ARRASTRAN', range: 1.0, angle: 1.35, cost: 0.95,
    mouthY: 8.6, mouthF: 3.6, startZ: 102, fist: [0, -3.0, 0],
    beam: [0.86, 0.6, 1.0], beamHex: '#d49aff', roar: [180, 60, 95, 'triangle'], hiss: 1100,
    stats: [3, 3, 4],
  },
};
function savedMonster() { try { const k = localStorage.getItem(MON_KEY); return MON[k] && monOpen(k) ? k : 'reptil'; } catch (e) { return 'reptil'; } }   // ganar.js: one still to win can't be picked
let monKind = 'reptil';
function MK() { return MON[monKind]; }
function maxHp() { return tune.monsterHp * MK().hp * PERK.hp; }

// ---- materials for one monster: its own colours, so the hurt flash only whitens that one -------------------------
function monMats(c) {
  return {
    skin: ps1Mat({ mat: c.skinMat || 8, base: c.skin, glow: 0.40 }),
    belly: ps1Mat({ mat: c.skinMat || 8, base: c.belly, glow: 0.40 }),
    dark: ps1Mat({ mat: c.skinMat || 8, base: c.dark, glow: 0.40 }),
    plate: ps1Mat({ mat: 0, base: c.plate, glow: c.plateGlow === undefined ? 1.0 : c.plateGlow }),
    eye: ps1Mat({ mat: 0, base: c.eye, glow: 1.0 }),
    mouth: ps1Mat({ mat: 0, base: c.mouth, glow: c.mouthGlow === undefined ? 0.45 : c.mouthGlow }),
    bone: ps1Mat({ mat: 0, base: c.bone, glow: 0.55 }),
  };
}
let _monMats = null;
function monMatsFor(kind) {
  if (!_monMats) _monMats = {
    cangrejo: monMats({ skin: [0.92, 0.30, 0.16], belly: [0.98, 0.82, 0.58], dark: [0.62, 0.16, 0.12], plate: [0.40, 0.92, 1.0], plateGlow: 0.85,
      eye: [0.30, 1.0, 0.95], mouth: [0.35, 0.06, 0.10], bone: [0.98, 0.92, 0.80] }),
    golem: monMats({ skinMat: 13, skin: [0.56, 0.47, 0.44], belly: [0.40, 0.33, 0.32], dark: [0.36, 0.29, 0.28], plate: [0.46, 0.40, 0.38], plateGlow: 0.3,
      eye: [1.0, 0.86, 0.30], mouth: [1.0, 0.45, 0.06], mouthGlow: 1.0, bone: [1.0, 0.55, 0.10] }),
    pulpo: monMats({ skin: [0.66, 0.34, 0.86], belly: [1.0, 0.70, 0.78], dark: [0.38, 0.18, 0.58], plate: [1.0, 0.45, 0.70], plateGlow: 0.9,
      eye: [1.0, 0.95, 0.40], mouth: [0.20, 0.06, 0.18], bone: [0.92, 0.84, 0.55] }),
  };
  return _monMats[kind];
}
function rigOf(o) { return Object.assign({ tail: [], plates: [], eyes: [], arms: [], legs: [] }, o); }

// ---- the reptile: the game's first monster -----------------------------------------------------------------
function makeReptil() {
  const R = makeMonster();
  // the details: brows, horns swept back from the cheeks, spikes on the shoulders and forearms, a ribbed belly, scales
  for (const s of [-1, 1]) {
    addBox(R.head, 0.95, 0.35, 0.7, MM.dark, s * 1.15, 1.95, 2.2);
    const h = meshAt(spikeGeo(0.6, 1.8, 0.6), MM.bone, s * 1.6, 1.4, -0.7); h.rotation.set(-Math.PI / 2 + 0.35, 0, -s * 0.35); R.head.add(h);
    addBox(R.head, 0.3, 0.2, 0.12, MM.mouth, s * 0.55, 0.8, 4.2);
  }
  R.arms.forEach((a, i) => {
    const s = i ? 1 : -1;
    const sp = meshAt(spikeGeo(0.8, 1.7, 0.8), MM.bone, s * 0.35, 0.2, -0.3); sp.rotation.z = -s * 0.55; a.sh.add(sp);
    const f = meshAt(finGeo(0.45, 1.1, 1.6), MM.plate, s * 0.75, -1.4, -0.5); f.rotation.z = -s * Math.PI / 2; a.el.add(f);
  });
  R.legs.forEach(l => { const k = meshAt(spikeGeo(0.7, 1.2, 0.7), MM.bone, 0, -0.3, 1.1); k.rotation.x = Math.PI / 2; l.kn.add(k); });
  for (const y of [1.4, 2.4, 3.4]) addBox(R.spine, 3.6, 0.22, 0.1, MM.dark, 0, y, 2.24);
  for (const p of [[-1.6, 1.6], [1.4, 2.2], [-0.9, 3.8], [1.7, 4.4], [0.3, 1.0]]) addBox(R.spine, 0.9, 0.8, 0.12, MM.dark, p[0], p[1], -1.96);
  R.tail.forEach((t, i) => { if (i < 3) addBox(t, [2.6, 2.0, 1.5][i], 0.25, 0.5, MM.dark, 0, 0, -0.8); });
  R.skin = { mat: MM.skin, rgb: [0.50, 0.93, 0.20] };
  return R;
}

// ---- the armoured crab: a wide shell on six legs, two big pincers, eyes on stalks -----------------------------------
function makeCangrejo() {
  const C = monMatsFor('cangrejo');
  const root = new THREE.Group(), body = addGroup(root, 0, 0, 0), hips = addGroup(body, 0, 3.9, 0);
  const spine = addGroup(hips, 0, 0, 0);
  addBox(spine, 9.4, 3.0, 7.0, C.skin, 0, 1.2, 0);
  addBox(spine, 7.8, 1.3, 5.8, C.dark, 0, 3.2, -0.2);
  addBox(spine, 6.4, 0.9, 5.6, C.belly, 0, -0.5, 0);
  addBox(spine, 10.2, 1.0, 1.4, C.dark, 0, 0.9, 3.4);              // the shell's front rim
  const plates = [];
  [[-2.6, -1.4], [0, -0.6], [2.6, -1.4], [-1.3, 1.4], [1.3, 1.4]].forEach(p => {   // glowing knobs on the shell
    const s = meshAt(spikeGeo(1.1, 1.3, 1.1), C.plate, p[0], 3.8, p[1]); spine.add(s); plates.push(s);
  });
  for (const sx of [-1, 1]) { const s = meshAt(spikeGeo(1.0, 2.0, 1.0), C.dark, sx * 4.9, 1.6, 2.6); s.rotation.z = -sx * 1.2; spine.add(s); }
  const neck = addGroup(spine, 0, 1.6, 3.5); const head = addGroup(neck, 0, 0, 0.4);
  addBox(head, 3.2, 1.4, 1.2, C.dark, 0, 0, 0.2);
  const eyes = [];
  for (const sx of [-1, 1]) {
    const st = addGroup(head, sx * 1.0, 0.6, 0.3); st.rotation.z = -sx * 0.25;
    addBox(st, 0.45, 2.2, 0.45, C.skin, 0, 1.1, 0);
    eyes.push(addBox(st, 0.8, 0.8, 0.8, C.eye, 0, 2.4, 0.1));
  }
  const jaw = addGroup(head, 0, -0.6, 0.6);
  for (const sx of [-1, 1]) addBox(jaw, 0.9, 0.5, 1.2, C.mouth, sx * 0.55, -0.1, 0.4);
  addBox(jaw, 0.4, 0.4, 0.4, C.bone, 0, -0.1, 0.9);
  const mouth = addGroup(head, 0, -0.4, 1.4);
  const arms = [], pins = [];
  for (const s of [-1, 1]) {
    const sh = addGroup(spine, s * 4.0, 1.4, 2.6);
    addBox(sh, 1.5, 1.5, 3.0, C.skin, s * 0.5, 0, 1.4);
    const el = addGroup(sh, s * 0.8, 0, 2.9);
    addBox(el, 1.8, 1.7, 2.2, C.dark, 0, 0, 1.0);
    addBox(el, 2.9, 2.5, 2.8, C.skin, 0, 0.2, 3.1);                  // the palm of the pincer
    addBox(el, 1.0, 0.9, 2.8, C.bone, 0, -0.65, 5.6);                // the fixed finger
    const pin = addGroup(el, 0, 0.9, 4.4);
    addBox(pin, 1.0, 0.9, 2.8, C.bone, 0, 0, 1.3);                   // the finger that opens and closes
    addBox(pin, 0.5, 0.5, 0.5, C.plate, 0, -0.5, 2.4);
    arms.push({ sh, el }); pins.push(pin);
  }
  const legs = [];
  for (const s of [-1, 1]) { // three legs a side: up and out from the shell, then a long slanted shin down to a pointed foot
    const hp = addGroup(hips, s * 3.9, 0.3, -0.6);
    const kn = addGroup(hp, s * 2.9, 1.0, 0);
    for (let k = 0; k < 3; k++) {
      const z = (k - 1) * 2.1;
      const up = addBox(hp, 3.4, 0.8, 0.8, C.skin, s * 1.4, 0.5, z); up.rotation.z = s * 0.38;
      const sh = addBox(kn, 0.8, 5.0, 0.8, C.dark, s * 0.85, -2.3, z); sh.rotation.z = s * 0.35;
      const ft = addBox(kn, 0.5, 1.0, 0.5, C.bone, s * 1.75, -4.7, z); ft.rotation.z = s * 0.35;
    }
    legs.push({ hp, kn });
  }
  // the details: barnacles on the shell, spines along its rim, feelers, teeth on the pincers
  for (const p of [[-2.2, 1.8], [2.9, 0.6], [-3.2, -1.6], [1.2, -2.4], [3.4, -1.9], [-0.6, 2.4]]) addBox(spine, 0.7, 0.45, 0.7, C.belly, p[0], 3.95, p[1]);
  for (const sx of [-1, 1]) for (const z of [-2.4, -0.8, 0.8]) { const sp = meshAt(spikeGeo(0.6, 1.2, 0.6), C.dark, sx * 4.8, 2.2, z); sp.rotation.z = -sx * 1.3; spine.add(sp); }
  for (const sx of [-1, 1]) { const a = addBox(head, 0.15, 3.6, 0.15, C.dark, sx * 0.45, 1.8, 0.9); a.rotation.set(0.7, 0, -sx * 0.35); }
  arms.forEach(a => { for (const z of [4.6, 5.4, 6.2]) { const t = meshAt(spikeGeo(0.35, 0.5, 0.35), C.bone, 0, -0.2, z); a.el.add(t); } });
  const R = rigOf({ root, body, hips, spine, neck, head, jaw, mouth, arms, legs, plates, eyes, pins });
  R.skin = { mat: C.skin, rgb: [0.92, 0.30, 0.16] };
  R.extra = (m, tt, walk) => {
    const open = 0.25 + 0.2 * Math.sin(uiT * 3);
    pins.forEach(p => { p.rotation.x = -open; });
    plates.forEach((p, i) => { p.scale.y = 1 + 0.12 * Math.sin(uiT * 4 + i); });
    if (m && m.act === 'punch') { // the pincer rises, opens wide, then chops down and snaps shut
      const u = clamp(tt / tune.punchTime, 0, 1), i = m.arm;
      const up = u < 0.3 ? ease3(u / 0.3) : u < 0.45 ? 1 - (u - 0.3) / 0.15 * 1.6 : -0.6 + (u - 0.45) / 0.55 * 0.6;
      arms[i].sh.rotation.x = -1.0 * up; arms[i].el.rotation.x = -0.3 * up - 0.1;
      pins[i].rotation.x = u < 0.4 ? -0.9 : 0.05;
    }
    if (m && m.breathing) { pins.forEach(p => { p.rotation.x = -0.5 - 0.3 * Math.sin(uiT * 20); }); }
    for (const e of eyes) e.parent.rotation.x = Math.sin(uiT * 2.2 + e.position.x) * 0.15;
  };
  return R;
}

// ---- the lava golem: blocks of dark rock, huge fists, cracks that glow --------------------------------------------------
function makeGolem() {
  const C = monMatsFor('golem');
  const lava = ps1Mat({ mat: 0, base: [1.0, 0.48, 0.08], glow: 1.0 });
  const root = new THREE.Group(), body = addGroup(root, 0, 0, 0), hips = addGroup(body, 0, 6.6, 0);
  addBox(hips, 5.4, 2.4, 3.4, C.dark, 0, 0.2, 0);
  const spine = addGroup(hips, 0, 1.2, 0);
  addBox(spine, 7.4, 6.2, 4.6, C.skin, 0, 3.1, 0);
  addBox(spine, 5.0, 2.0, 0.4, C.dark, 0, 1.0, 2.4);
  const veins = [];
  for (const v of [[-1.6, 3.2, 0.25, 4.4, 0.3], [1.9, 2.6, -0.3, 3.4, 0.3], [0.2, 5.0, 0.9, 1.8, 0.3]]) {
    const b = addBox(spine, 0.7, v[3], 0.3, lava, v[0], v[1], 2.34); b.rotation.z = v[2]; veins.push(b);
  }
  const core = addBox(spine, 2.0, 2.0, 0.4, lava, 0, 4.2, 2.36); veins.push(core);
  for (const v of [[-2.2, 2.4], [2.4, 4.1]]) { const b = addBox(spine, 0.4, 3.0, 0.3, lava, v[0], v[1], -2.34); b.rotation.z = 0.4; veins.push(b); }
  const plates = [];
  for (const s of [-1, 1]) { const r = addBox(spine, 2.6, 2.2, 2.8, C.plate, s * 3.7, 6.3, -0.2); r.rotation.set(0.3, 0.2 * s, 0.25 * s); plates.push(r); }
  const neck = addGroup(spine, 0, 6.2, 0.6);
  neck.rotation.x = 0.35;
  addBox(neck, 2.2, 1.0, 2.0, C.dark, 0, 0.2, 0);
  const head = addGroup(neck, 0, 0.8, 0.4);
  addBox(head, 3.2, 2.6, 2.8, C.skin, 0, 1.0, 0.4);
  addBox(head, 3.6, 0.8, 1.0, C.dark, 0, 1.9, 1.6);
  const eyes = [addBox(head, 0.8, 0.4, 0.3, C.eye, 0.85, 1.25, 1.85), addBox(head, 0.8, 0.4, 0.3, C.eye, -0.85, 1.25, 1.85)];
  const jaw = addGroup(head, 0, 0.1, 1.2);
  addBox(jaw, 2.4, 0.7, 1.4, C.mouth, 0, -0.1, 0.3);
  const mouth = addGroup(head, 0, 0.2, 2.2);
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = addGroup(spine, s * 4.8, 5.0, 0);
    addBox(sh, 2.6, 3.4, 2.6, C.skin, 0, -1.6, 0);
    const el = addGroup(sh, 0, -3.4, 0);
    addBox(el, 2.6, 3.0, 2.6, C.dark, 0, -1.5, 0);
    addBox(el, 3.6, 3.2, 3.6, C.skin, 0, -3.8, 0.4);
    for (const cx of [-1.0, 0, 1.0]) veins.push(addBox(el, 0.55, 0.55, 0.4, lava, cx, -3.6, 2.3));
    arms.push({ sh, el });
  }
  const legs = [];
  for (const s of [-1, 1]) {
    const hp = addGroup(hips, s * 1.9, -0.6, 0);
    addBox(hp, 2.8, 3.0, 3.0, C.skin, 0, -1.4, 0);
    const kn = addGroup(hp, 0, -2.8, 0);
    addBox(kn, 2.6, 2.6, 2.6, C.dark, 0, -1.2, 0);
    addBox(kn, 3.2, 1.0, 3.8, C.dark, 0, -2.7, 0.4);
    veins.push(addBox(kn, 0.4, 1.8, 0.3, lava, 0.4, -1.0, 1.32));
    legs.push({ hp, kn });
  }
  // the details: horns of rock, boulders grown into its back, glowing crystals, cracks down the legs
  for (const sx of [-1, 1]) { const h = meshAt(spikeGeo(0.9, 1.8, 0.9), C.dark, sx * 1.25, 2.2, 0.1); h.rotation.z = -sx * 0.35; head.add(h); }
  for (const p of [[-1.8, 5.2, 0.3], [1.6, 2.4, -0.2], [0.2, 4.0, 0.5], [-2.4, 1.8, -0.4]]) { const r = addBox(spine, 1.8, 1.5, 1.3, C.plate, p[0], p[1], -2.6); r.rotation.set(p[2], p[2] * 0.7, p[2] * 1.3); }
  for (const p of [[-3.2, 7.6, -0.6, 0.5], [3.4, 7.4, -0.2, -0.4], [0.6, 6.6, -2.2, 0.15]]) { const c = meshAt(spikeGeo(0.7, 2.0, 0.7), lava, p[0], p[1], p[2]); c.rotation.z = p[3]; spine.add(c); veins.push(c); }
  legs.forEach(l => { const v = addBox(l.hp, 0.35, 2.0, 0.3, lava, -0.5, -1.4, 1.52); v.rotation.z = 0.3; veins.push(v); });
  const R = rigOf({ root, body, hips, spine, neck, head, jaw, mouth, arms, legs, plates, eyes });
  R.skin = { mat: C.skin, rgb: [0.56, 0.47, 0.44] };
  R.extra = (m) => { // the cracks pulse with heat, brighter when it spits lava
    const k = 0.75 + 0.25 * Math.sin(uiT * 3.1) + (m && m.breathing ? 0.3 : 0);
    lava.uniforms.uBase.value.set(Math.min(1.2, 1.0 * k), 0.42 * k + 0.06, 0.06);
  };
  return R;
}

// ---- the sea octopus: a tall mantle, big eyes, eight tentacles ------------------------------------------------------------
function makePulpo() {
  const C = monMatsFor('pulpo');
  const root = new THREE.Group(), body = addGroup(root, 0, 0, 0), hips = addGroup(body, 0, 6.0, 0);
  const spine = addGroup(hips, 0, 0, 0);
  addBox(spine, 6.4, 5.4, 5.8, C.skin, 0, 3.6, -0.4);
  addBox(spine, 5.2, 2.6, 4.8, C.skin, 0, 7.4, -0.9);
  addBox(spine, 3.6, 1.4, 3.4, C.dark, 0, 9.2, -1.2);
  addBox(spine, 4.6, 1.6, 4.6, C.dark, 0, 1.0, 0);
  const plates = [];
  for (const p of [[-3.25, 4.6, 0.4], [3.25, 4.6, -0.6], [-2.7, 7.2, -1.2], [2.7, 6.6, 0.2], [0, 8.8, -3.4]]) {
    const b = addBox(spine, 0.5, 0.9, 0.9, C.plate, p[0], p[1], p[2]); if (p[0] === 0) b.scale.set(1.8, 1, 0.5); plates.push(b);
  }
  const neck = addGroup(spine, 0, 3.4, 2.4);
  const head = addGroup(neck, 0, 0, 0);
  const eyes = [];
  for (const sx of [-1, 1]) {
    addBox(head, 1.9, 1.9, 0.6, C.belly, sx * 1.65, 0.7, 0.2);
    eyes.push(addBox(head, 1.0, 0.45, 0.3, C.eye, sx * 1.65, 0.7, 0.55));
  }
  const jaw = addGroup(head, 0, -1.6, 0.2);
  addBox(jaw, 1.2, 0.9, 1.2, C.bone, 0, 0, 0.3);
  const mouth = addGroup(head, 0, -1.0, 1.4);
  // a tentacle: a group at its root (turned to face out), then four segments that curl
  const tents = [];
  const tentacle = (ang, len) => {
    const base = addGroup(hips, Math.sin(ang) * 2.2, 0.4, Math.cos(ang) * 2.2);
    base.rotation.y = ang;
    const segs = [];
    let par = base;
    const L = [3.0, 2.7, 2.4, 2.0].map(v => v * len);
    L.forEach((l, k) => {
      const g = addGroup(par, 0, k ? -L[k - 1] : 0, 0);
      g.userData.tilt = k ? 0.28 : -0.75;
      g.rotation.x = g.userData.tilt;
      const w = 1.6 - k * 0.3;
      addBox(g, w, l, w, k % 2 ? C.dark : C.skin, 0, -l / 2, 0);
      if (k > 0) addBox(g, w * 0.55, w * 0.55, 0.3, C.belly, 0, -l / 2, w / 2 + 0.05);   // the suckers
      segs.push(g); par = g;
    });
    return { base, segs };
  };
  const angs = [0.45, -0.45, 2.6, -2.6, 1.3, -1.3, 1.95, -1.95];
  const all = angs.map((a, i) => tentacle(a, i < 2 ? 1.1 : 1));
  // the two front tentacles are the arms, the two back ones the legs; the rest wave on their own
  const arms = [{ sh: all[0].base, el: all[0].segs[1] }, { sh: all[1].base, el: all[1].segs[1] }];
  const legs = [{ hp: all[2].base, kn: all[2].segs[1] }, { hp: all[3].base, kn: all[3].segs[1] }];
  for (let i = 4; i < 8; i++) tents.push(all[i]);
  // the details: spots on the mantle, fins at its top, heavy brows over the eyes
  for (const p of [[-3.22, 2.6, -1.6], [3.22, 3.2, 0.8], [-3.22, 5.0, 1.2], [3.22, 5.6, -2.2], [-2.62, 7.9, -0.2], [2.62, 7.4, -2.0]]) addBox(spine, 0.12, 0.8, 0.9, C.dark, p[0], p[1], p[2]);
  for (const p of [[-1.8, 2.2], [1.4, 4.6], [-0.6, 6.0], [1.2, 1.6]]) addBox(spine, 0.9, 0.8, 0.12, C.dark, p[0], p[1], -3.32);
  for (const sx of [-1, 1]) { const f = meshAt(finGeo(0.4, 1.8, 2.6), C.dark, sx * 2.5, 8.2, -1.0); f.rotation.z = -sx * 1.15; spine.add(f); }
  for (const sx of [-1, 1]) { const b = addBox(head, 2.0, 0.4, 0.6, C.dark, sx * 1.65, 1.75, 0.35); b.rotation.z = sx * 0.22; }
  const R = rigOf({ root, body, hips, spine, neck, head, jaw, mouth, arms, legs, plates, eyes });
  R.skin = { mat: C.skin, rgb: [0.66, 0.34, 0.86] };
  R.extra = (m, tt, walk) => {
    const reach = m && m.breathing ? 1 : 0;
    tents.forEach((t, i) => {
      t.base.rotation.x = Math.sin(uiT * 2.1 + i * 1.7) * (0.12 + 0.2 * walk);
      t.segs.forEach((g, k) => { g.rotation.x = g.userData.tilt + Math.sin(uiT * 2.6 + i * 1.3 + k * 0.9) * 0.18 * (1 + walk); });
    });
    for (let i = 0; i < 2; i++) { // the front pair curls at the tip; reaching out, they uncurl and lash
      const a = all[i];
      a.segs[2].rotation.x = a.segs[2].userData.tilt + 0.2 * Math.sin(uiT * 3 + i) - reach * 0.4;
      a.segs[3].rotation.x = a.segs[3].userData.tilt + 0.3 * Math.sin(uiT * 3.4 + i) - reach * 0.3;
      if (reach) { arms[i].sh.rotation.x = -1.35 + Math.sin(uiT * 14 + i * 2) * 0.25; arms[i].el.rotation.x = -0.1; arms[i].sh.rotation.z = (i ? -1 : 1) * (0.3 + 0.25 * Math.sin(uiT * 9 + i)); }
    }
    plates.forEach((p, i) => { p.scale.y = 1 + 0.25 * Math.sin(uiT * 5 + i * 1.3); });
    R.body.position.y += Math.sin(uiT * 1.4) * 0.25;
  };
  return R;
}

const MON_MAKE = { reptil: makeReptil, cangrejo: makeCangrejo, golem: makeGolem, pulpo: makePulpo };
const _monCache = {};
function monsterModel(kind) { return _monCache[kind] || (_monCache[kind] = MON_MAKE[kind]()); }

// a calm idle pose, for the menu's turning monster
function restPose(R, t) {
  R.body.position.y = 0; R.body.rotation.x = 0; R.body.scale.set(1, 1, 1);
  R.spine.rotation.set(0.1 + 0.02 * Math.sin(t * 1.7), 0, 0);
  R.neck.rotation.set(0.35, Math.sin(t * 0.5) * 0.25, 0); R.jaw.rotation.x = 0.08 + 0.06 * Math.max(0, Math.sin(t * 0.9));
  R.head.rotation.z = 0;
  R.arms.forEach((a, i) => { a.sh.rotation.x = 0.1 + 0.05 * Math.sin(t * 1.6 + i); a.sh.rotation.z = (i ? 1 : -1) * 0.12; a.el.rotation.x = -0.45; });
  R.legs.forEach(l => { l.hp.rotation.x = 0; l.kn.rotation.x = 0.05; });
  R.tail.forEach((g, i) => { g.rotation.y = Math.sin(t * 1.6 + i * 0.7) * 0.15; g.rotation.x = i === 0 ? -0.12 : 0.04; });
  if (R.extra) R.extra(null, 0, 0);
}

// ---- three more monsters, each with its own special, blow and way of moving -------------------------------------------
Object.assign(MON, {
  ala: {
    name: 'ALA RELÁMPAGO', tag: 'ALA', line: 'RÁPIDA Y FRÁGIL · SU RAYO SALTA DE UN EDIFICIO A OTRO',
    hp: 0.8, armor: 1.1, walk: 1.25, water: 1.3, rad: 2.4, stepShake: 0.5, stomp: 0.85,
    punch: { kind: 'wing', reach: 0.9, radius: 1.36, dmg: 1 },
    special: 'shock', spName: 'DESCARGA', spLong: 'DESCARGA EN CADENA', range: 1.25, angle: 0.9, cost: 1.0,
    mouthY: 15.5, mouthF: 4.2, startZ: 86, fist: [0, -3.0, 0],
    beam: [0.75, 0.85, 1.0], beamHex: '#b8c8ff', roar: [300, 120, 640, 'sawtooth'], hiss: 4200,
    stats: [1, 4, 5],
  },
  escarabajo: {
    name: 'ESCARABAJO TITÁN', tag: 'ESCARABAJO', line: 'BLINDADO · EMBISTE Y ATRAVIESA MANZANAS ENTERAS',
    hp: 1.3, armor: 0.6, walk: 0.9, water: 0.9, rad: 3.0, stepShake: 1.2, stomp: 0.9,
    punch: { kind: 'horn', reach: 1.0, radius: 0.85, dmg: 2 },
    special: 'charge', spName: 'EMBESTIDA', spLong: 'EMBESTIDA CON EL CUERNO', range: 1, angle: 1, cost: 1.15,
    mouthY: 5.0, mouthF: 6.0, startZ: 86, fist: [0, 0, 3.6],
    beam: [0.6, 1.0, 0.5], beamHex: '#a0ff80', roar: [90, 40, 180, 'square'], hiss: 260,
    stats: [5, 4, 2],
  },
  gorila: {
    name: 'GORILA GLACIAR', tag: 'GORILA', line: 'PESADO · SU ALIENTO CONGELA: LO HELADO SE ROMPE DE UN GOLPE',
    hp: 1.2, armor: 0.9, walk: 0.95, water: 0.9, rad: 2.9, stepShake: 1.8, stomp: 1.35,
    punch: { kind: 'slam', reach: 0.85, radius: 1.2, dmg: 1.5 },
    special: 'ice', spName: 'HIELO', spLong: 'ALIENTO DE HIELO', range: 0.95, angle: 1.1, cost: 0.9,
    mouthY: 13.4, mouthF: 3.6, startZ: 86, fist: [0, -4.4, 0.6],
    beam: [0.7, 0.95, 1.0], beamHex: '#a8f0ff', roar: [70, 30, 110, 'sawtooth'], hiss: 5200,
    stats: [3, 4, 3],
  },
});
MON_ORDER.push('ala', 'escarabajo', 'gorila');
{
  const base = monMatsFor('golem');   // fills the cache with the first three
  void base;
  _monMats.ala = monMats({ skin: [0.24, 0.32, 0.66], belly: [0.98, 0.90, 0.55], dark: [0.14, 0.18, 0.40], plate: [0.55, 0.95, 1.0], plateGlow: 1.0,
    eye: [1.0, 1.0, 0.7], mouth: [0.30, 0.10, 0.20], bone: [1.0, 0.85, 0.35] });
  _monMats.escarabajo = monMats({ skin: [0.16, 0.42, 0.30], belly: [0.62, 0.50, 0.25], dark: [0.08, 0.20, 0.16], plate: [0.55, 1.0, 0.45], plateGlow: 0.9,
    eye: [1.0, 0.35, 0.15], mouth: [0.25, 0.12, 0.08], bone: [0.90, 0.80, 0.50] });
  _monMats.gorila = monMats({ skin: [0.86, 0.90, 0.98], belly: [0.34, 0.38, 0.48], dark: [0.62, 0.68, 0.80], plate: [0.55, 0.92, 1.0], plateGlow: 1.0,
    eye: [0.5, 0.95, 1.0], mouth: [0.30, 0.10, 0.16], bone: [0.90, 0.96, 1.0] });
}

// ---- the lightning bird: thin and fast, wings on its arms, a glowing crest that sparks -----------------------------------
function makeAla() {
  const C = monMatsFor('ala');
  const root = new THREE.Group(), body = addGroup(root, 0, 0, 0), hips = addGroup(body, 0, 7.4, 0);
  addBox(hips, 3.6, 1.8, 2.8, C.dark, 0, 0.2, 0);
  const spine = addGroup(hips, 0, 1.0, 0);
  addBox(spine, 4.4, 5.0, 3.4, C.skin, 0, 2.6, 0);
  addBox(spine, 3.0, 3.8, 0.4, C.belly, 0, 2.4, 1.75);
  const crest = [];
  for (const p of [[4.6, 1.6], [3.4, 2.0], [2.2, 1.6]]) { const f = meshAt(finGeo(0.5, p[1], 1.8), C.plate, 0, p[0], -1.7); f.rotation.x = -0.7; spine.add(f); crest.push(f); }
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = addGroup(spine, s * 2.8, 4.3, -0.2);
    addBox(sh, 1.2, 3.0, 1.2, C.skin, 0, -1.4, 0);
    const el = addGroup(sh, 0, -2.8, 0);
    addBox(el, 1.0, 3.0, 1.0, C.dark, 0, -1.4, 0);
    const wing = addBox(el, 0.2, 5.2, 4.8, C.dark, s * 0.5, -0.6, -2.6); wing.rotation.x = 0.25;   // the membrane
    addBox(el, 0.25, 0.4, 4.6, C.plate, s * 0.55, 1.9, -2.2);                                      // its glowing edge
    for (const cz of [-0.35, 0.35]) addBox(el, 0.35, 0.35, 0.9, C.bone, cz, -3.1, 0.5);
    arms.push({ sh, el });
  }
  const neck = addGroup(spine, 0, 5.0, 0.6); neck.rotation.x = 0.35;
  addBox(neck, 1.4, 2.6, 1.4, C.dark, 0, 1.1, 0);
  const head = addGroup(neck, 0, 2.3, 0.2);
  addBox(head, 2.4, 1.8, 2.6, C.skin, 0, 0.6, 0.3);
  const beak = meshAt(spikeGeo(1.4, 3.0, 1.0), C.bone, 0, 0.4, 1.5); beak.rotation.x = Math.PI / 2; head.add(beak);
  const hc = meshAt(finGeo(0.4, 2.4, 2.6), C.plate, 0, 1.5, -0.8); hc.rotation.x = -0.9; head.add(hc); crest.push(hc);
  const eyes = [addBox(head, 0.2, 0.45, 0.6, C.eye, 1.22, 0.9, 1.0), addBox(head, 0.2, 0.45, 0.6, C.eye, -1.22, 0.9, 1.0)];
  const jaw = addGroup(head, 0, -0.2, 1.3);
  addBox(jaw, 1.0, 0.35, 2.0, C.bone, 0, -0.1, 0.6);
  const mouth = addGroup(head, 0, 0.3, 3.0);
  const legs = [];
  for (const s of [-1, 1]) {
    const hp = addGroup(hips, s * 1.5, -0.5, 0);
    addBox(hp, 1.6, 3.2, 1.8, C.skin, 0, -1.5, 0);
    const kn = addGroup(hp, 0, -3.0, 0);
    addBox(kn, 0.9, 3.0, 0.9, C.dark, 0, -1.5, -0.3);
    for (const cx of [-0.6, 0, 0.6]) { const t = addBox(kn, 0.35, 0.3, 1.6, C.bone, cx, -3.3, 0.4); t.rotation.y = cx * 0.5; }
    legs.push({ hp, kn });
  }
  const tail = [];
  let par = addGroup(hips, 0, 0.2, -1.2);
  [[1.4, 1.2, 2.6], [1.0, 0.9, 2.4], [0.7, 0.6, 2.2]].forEach((sg, i) => {
    const g = i === 0 ? par : addGroup(par, 0, 0, -[2.6, 2.4][i - 1]);
    addBox(g, sg[0], sg[1], sg[2], i ? C.dark : C.skin, 0, 0, -sg[2] / 2);
    tail.push(g); par = g;
  });
  const tip = meshAt(finGeo(1.6, 0.3, 1.8), C.plate, 0, 0, -2.4); par.add(tip);
  const R = rigOf({ root, body, hips, spine, neck, head, jaw, mouth, arms, legs, tail, plates: [], eyes });
  R.skin = { mat: C.skin, rgb: [0.24, 0.32, 0.66] };
  R.extra = (m) => { // the crest crackles; the wings beat a little as it walks, hard while it shoots lightning
    const k = 0.75 + 0.25 * Math.sin(uiT * 13) + (m && m.breathing ? 0.4 : 0);
    C.plate.uniforms.uBase.value.set(0.55 * k, 0.95 * k, 1.0 * k);
    crest.forEach((c, i) => { c.scale.y = 1 + 0.1 * Math.sin(uiT * 9 + i); });
    if (m && m.breathing) arms.forEach((a, i) => { a.sh.rotation.z = (i ? 1 : -1) * (0.9 + 0.3 * Math.sin(uiT * 22)); });
  };
  return R;
}

// ---- the titan beetle: a heavy shell on six legs, a horn to ram with, jaws that pinch ------------------------------------
function makeEscarabajo() {
  const C = monMatsFor('escarabajo');
  const root = new THREE.Group(), body = addGroup(root, 0, 0, 0), hips = addGroup(body, 0, 4.8, 0);
  const spine = addGroup(hips, 0, 0, 0);
  addBox(spine, 7.2, 3.6, 9.0, C.skin, 0, 1.6, -0.6);             // the shell
  addBox(spine, 0.4, 3.8, 9.2, C.dark, 0, 1.7, -0.6);              // the seam down its middle
  addBox(spine, 6.0, 1.0, 7.6, C.belly, 0, -0.6, -0.4);            // the underside
  const plates = [];
  for (const p of [[-2.2, 1.0], [2.2, 1.0], [-2.2, -2.6], [2.2, -2.6]]) { const g = addBox(spine, 1.6, 0.25, 2.4, C.plate, p[0], 3.5, p[1]); plates.push(g); }
  const neck = addGroup(spine, 0, 1.2, 3.9);
  const head = addGroup(neck, 0, 0, 0.6);
  addBox(head, 3.8, 2.4, 2.6, C.dark, 0, 0.3, 0.8);
  const horn = addGroup(head, 0, 1.2, 1.6);                          // the great horn: forward, then up
  const h1 = addBox(horn, 1.0, 1.0, 3.4, C.bone, 0, 0.4, 1.4); h1.rotation.x = -0.35;
  const h2 = meshAt(spikeGeo(0.9, 2.8, 0.9), C.bone, 0, 1.4, 3.1); h2.rotation.x = 0.35; horn.add(h2);
  const eyes = [addBox(head, 0.5, 0.5, 0.3, C.eye, 1.4, 0.7, 2.15), addBox(head, 0.5, 0.5, 0.3, C.eye, -1.4, 0.7, 2.15)];
  const jaw = addGroup(head, 0, -0.6, 2.0);
  for (const s of [-1, 1]) { const m = addBox(jaw, 0.5, 0.4, 1.6, C.bone, s * 0.9, 0, 0.6); m.rotation.y = -s * 0.35; }
  const mouth = addGroup(head, 0, 0, 2.4);
  const arms = [], legs = [];
  const leg = (parent, s, z) => {
    const hp = addGroup(parent, s * 3.4, 0.2, z);
    const up = addBox(hp, 3.0, 0.8, 0.8, C.dark, s * 1.3, 0.5, 0); up.rotation.z = s * 0.45;
    const kn = addGroup(hp, s * 2.6, 1.0, 0);
    const sh = addBox(kn, 0.8, 4.4, 0.8, C.skin, s * 0.6, -2.0, 0); sh.rotation.z = s * 0.25;
    addBox(kn, 0.5, 0.6, 1.0, C.bone, s * 1.2, -4.2, 0.3);
    return { hp, kn };
  };
  const front = [leg(spine, -1, 2.6), leg(spine, 1, 2.6)];
  for (const f of front) arms.push({ sh: f.hp, el: f.kn });
  legs.push(leg(hips, -1, -0.6), leg(hips, 1, -0.6));
  const rear = [leg(hips, -1, -3.6), leg(hips, 1, -3.6)];
  const R = rigOf({ root, body, hips, spine, neck, head, jaw, mouth, arms, legs, plates: [], eyes });
  R.skin = { mat: C.skin, rgb: [0.16, 0.42, 0.30] };
  R.horn = horn;
  R.extra = (m, tt, walk) => { // the back legs follow the walk; ramming, the head drops and the horn points ahead
    rear.forEach((l, i) => { l.hp.rotation.x = Math.sin((m ? m.phase : uiT) + i * Math.PI) * 0.5 * walk; });
    plates.forEach((p, i) => { p.scale.x = 1 + 0.1 * Math.sin(uiT * 5 + i); });
    if (m && m.charging) { neck.rotation.x = 0.35; horn.rotation.x = 0.4; R.body.position.y -= 0.6; R.spine.rotation.x = 0.2; }
    else { neck.rotation.x = 0; horn.rotation.x = 0; }
    if (m && m.act === 'punch') { const u = clamp(tt / tune.punchTime, 0, 1); horn.rotation.x = u < 0.35 ? 0.5 * u / 0.35 : u < 0.5 ? 0.5 - 1.6 * (u - 0.35) / 0.15 : -1.1 * (1 - (u - 0.5) / 0.5); }
  };
  return R;
}

// ---- the glacier gorilla: white fur, long arms, fists like boulders, ice growing out of its back ---------------------------
function makeGorila() {
  const C = monMatsFor('gorila');
  const root = new THREE.Group(), body = addGroup(root, 0, 0, 0), hips = addGroup(body, 0, 5.6, 0);
  addBox(hips, 5.0, 2.2, 3.4, C.dark, 0, 0.2, 0);
  const spine = addGroup(hips, 0, 1.0, 0);
  addBox(spine, 7.4, 6.0, 4.6, C.skin, 0, 3.4, -0.2);
  addBox(spine, 4.6, 4.0, 0.4, C.belly, 0, 3.2, 2.15);              // the bare chest
  const plates = [], ice = [];
  for (const p of [[-1.8, 6.6, -1.6, 0.3], [0.4, 7.0, -2.0, -0.2], [2.2, 6.2, -1.4, -0.4], [-0.6, 5.0, -2.4, 0.2], [1.4, 4.2, -2.4, 0.5]]) {
    const c = meshAt(spikeGeo(0.9, 2.4, 0.9), C.plate, p[0], p[1], p[2]); c.rotation.set(-0.7, 0, p[3]); spine.add(c); ice.push(c);
  }
  const neck = addGroup(spine, 0, 6.2, 0.8); neck.rotation.x = 0.35;
  addBox(neck, 2.0, 1.0, 2.0, C.skin, 0, 0.2, 0);
  const head = addGroup(neck, 0, 0.8, 0.2);
  addBox(head, 3.2, 2.8, 2.8, C.skin, 0, 1.0, 0.2);
  addBox(head, 2.6, 1.8, 0.5, C.belly, 0, 0.7, 1.6);                // the face
  addBox(head, 3.0, 0.6, 0.8, C.dark, 0, 1.8, 1.5);                 // the brow
  const eyes = [addBox(head, 0.6, 0.3, 0.2, C.eye, 0.7, 1.3, 1.9), addBox(head, 0.6, 0.3, 0.2, C.eye, -0.7, 1.3, 1.9)];
  const jaw = addGroup(head, 0, 0.2, 1.4);
  addBox(jaw, 2.0, 0.7, 0.9, C.mouth, 0, -0.2, 0.3);
  for (const s of [-1, 1]) addBox(jaw, 0.3, 0.5, 0.3, C.bone, s * 0.7, 0.2, 0.7);
  const mouth = addGroup(head, 0, 0.4, 2.0);
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = addGroup(spine, s * 4.6, 5.4, 0);
    addBox(sh, 2.8, 4.2, 2.8, C.skin, 0, -1.9, 0);
    const shard = meshAt(spikeGeo(0.8, 1.8, 0.8), C.plate, s * 0.6, 0.4, -0.4); shard.rotation.z = -s * 0.6; sh.add(shard); ice.push(shard);
    const el = addGroup(sh, 0, -3.9, 0);
    addBox(el, 2.4, 3.8, 2.4, C.dark, 0, -1.8, 0);
    addBox(el, 3.6, 3.2, 3.6, C.belly, 0, -4.4, 0.4);              // the fist
    arms.push({ sh, el });
  }
  const legs = [];
  for (const s of [-1, 1]) {
    const hp = addGroup(hips, s * 1.9, -0.6, 0);
    addBox(hp, 2.6, 2.6, 2.8, C.skin, 0, -1.2, 0);
    const kn = addGroup(hp, 0, -2.4, 0);
    addBox(kn, 2.3, 2.2, 2.4, C.dark, 0, -1.0, 0);
    addBox(kn, 2.8, 0.9, 3.4, C.belly, 0, -2.3, 0.5);
    legs.push({ hp, kn });
  }
  const R = rigOf({ root, body, hips, spine, neck, head, jaw, mouth, arms, legs, plates, eyes });
  R.skin = { mat: C.skin, rgb: [0.86, 0.90, 0.98] };
  R.extra = (m) => { // the ice on its back shines, brighter while it breathes frost; it beats its chest when it roars
    const k = 0.8 + 0.2 * Math.sin(uiT * 2.4) + (m && m.breathing ? 0.3 : 0);
    C.plate.uniforms.uBase.value.set(0.55 * k, 0.92 * k, 1.0 * k);
    if (m && m.roarT > 0 && !m.act) arms.forEach((a, i) => { a.sh.rotation.x = -1.3 + 0.3 * Math.sin(uiT * 24 + i * Math.PI); a.el.rotation.x = -1.6; a.sh.rotation.z = (i ? 1 : -1) * 0.2; });
  };
  return R;
}
MON_MAKE.ala = makeAla; MON_MAKE.escarabajo = makeEscarabajo; MON_MAKE.gorila = makeGorila;
