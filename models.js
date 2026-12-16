'use strict';
// Every figure of the game, built in code from boxes, wedges and spikes in the PS1 look.
// Local axes of each model: +Z is forward, +Y is up. Sizes are in world units (a city block is 2).

const _geo = {};
function boxGeo(w, h, d) { const k = w + 'x' + h + 'x' + d; return _geo[k] || (_geo[k] = makeBox(w, h, d, 2)); }
function finGeo(w, h, d) { const k = 'f' + w + 'x' + h + 'x' + d; return _geo[k] || (_geo[k] = makeFin(w, h, d)); }
function spikeGeo(w, h, d) { const k = 's' + w + 'x' + h + 'x' + d; return _geo[k] || (_geo[k] = makePyramid(w, h, d)); }
function meshAt(geo, mat, x, y, z) { const m = new THREE.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); return m; }
function addBox(parent, w, h, d, mat, x, y, z) { const m = meshAt(boxGeo(w, h, d), mat, x, y, z); parent.add(m); return m; }
function addGroup(parent, x, y, z) { const g = new THREE.Group(); g.position.set(x || 0, y || 0, z || 0); if (parent) parent.add(g); return g; }

// ---- materials -------------------------------------------------------------------------------
const MM = {
  skin: ps1Mat({ mat: 8, base: [0.50, 0.93, 0.20], glow: 0.40 }),
  belly: ps1Mat({ mat: 8, base: [0.86, 0.96, 0.40], glow: 0.40 }),
  dark: ps1Mat({ mat: 8, base: [0.26, 0.60, 0.17], glow: 0.40 }),
  plate: ps1Mat({ mat: 0, base: [1.0, 0.46, 0.03], glow: 1.0 }),
  eye: ps1Mat({ mat: 0, base: [1.0, 0.96, 0.25], glow: 1.0 }),
  mouth: ps1Mat({ mat: 0, base: [0.60, 0.07, 0.10], glow: 0.45 }),
  bone: ps1Mat({ mat: 0, base: [0.95, 0.90, 0.70], glow: 0.55 }),
};
const MA = {
  olive: ps1Mat({ mat: 9, base: [0.38, 0.46, 0.22], glow: 0.10 }),
  oliveDark: ps1Mat({ mat: 9, base: [0.24, 0.30, 0.15], glow: 0.10 }),
  skinTan: ps1Mat({ mat: 0, base: [0.85, 0.65, 0.46], glow: 0.10 }),
  steel: ps1Mat({ mat: 0, base: [0.17, 0.18, 0.21], glow: 0.0 }),
  tread: ps1Mat({ mat: 10, base: [0.22, 0.22, 0.24], glow: 0.0 }),
  glass: ps1Mat({ mat: 0, base: [0.16, 0.30, 0.42], glow: 0.35 }),
  red: ps1Mat({ mat: 0, base: [1.0, 0.10, 0.06], glow: 1.0 }),
  fuel: ps1Mat({ mat: 12, base: [1, 1, 1], glow: 0.05 }),
  burnt: ps1Mat({ mat: 0, base: [0.12, 0.10, 0.09], glow: 0.0 }),               // a wreck, burnt black
  blur: ps1Mat({ mat: 0, base: [0.10, 0.11, 0.13], glow: 0.0, alpha: 0.30 }),   // a spinning rotor's blur
};

// ---- the monster -----------------------------------------------------------------------------
function makeMonster() {
  const root = new THREE.Group();
  const body = addGroup(root, 0, 0, 0);
  const hips = addGroup(body, 0, 7.2, 0);
  addBox(hips, 4.6, 2.2, 3.1, MM.dark, 0, 0.3, 0);
  const spine = addGroup(hips, 0, 1.2, 0);
  addBox(spine, 5.6, 5.4, 3.8, MM.skin, 0, 2.7, 0);
  addBox(spine, 3.9, 4.0, 0.5, MM.belly, 0, 2.5, 1.95);
  const plates = [];
  [[5.0, 2.5], [3.8, 3.1], [2.6, 3.1], [1.4, 2.5], [0.2, 1.9]].forEach(p => {
    const f = meshAt(finGeo(0.8, p[1], 2.4), MM.plate, 0, p[0], -1.9); f.rotation.x = -0.45; spine.add(f); plates.push(f);
  });
  // arms
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = addGroup(spine, s * 3.5, 4.5, 0);
    addBox(sh, 1.8, 3.2, 1.9, MM.skin, 0, -1.5, 0);
    const el = addGroup(sh, 0, -3.0, 0);
    addBox(el, 1.5, 2.9, 1.7, MM.dark, 0, -1.4, 0);
    addBox(el, 2.3, 2.3, 2.4, MM.skin, 0, -3.3, 0.35);
    for (const cx of [-0.7, 0, 0.7]) addBox(el, 0.5, 0.5, 0.9, MM.bone, cx, -3.4, 1.9);
    arms.push({ sh, el });
  }
  // neck, head, jaw
  const neck = addGroup(spine, 0, 5.2, 0.9);
  neck.rotation.x = 0.35;
  addBox(neck, 2.2, 1.7, 2.2, MM.dark, 0, 0.4, 0.2);
  const head = addGroup(neck, 0, 1.3, 0.8);
  addBox(head, 3.6, 2.7, 3.5, MM.skin, 0, 0.9, 0.6);
  addBox(head, 2.5, 1.4, 2.6, MM.skin, 0, 0.35, 2.9);
  const eyes = [addBox(head, 0.5, 0.35, 0.3, MM.eye, 1.15, 1.55, 2.4), addBox(head, 0.5, 0.35, 0.3, MM.eye, -1.15, 1.55, 2.4)];
  const jaw = addGroup(head, 0, -0.35, 1.9);
  addBox(jaw, 2.3, 0.6, 3.0, MM.mouth, 0, -0.15, 1.2);
  for (const cx of [-0.8, 0, 0.8]) addBox(jaw, 0.35, 0.5, 0.35, MM.bone, cx, 0.3, 2.5);
  for (const cx of [-0.8, 0, 0.8]) addBox(head, 0.35, 0.5, 0.35, MM.bone, cx, -0.2, 3.9);
  for (const z of [0.0, -1.0]) { const f = meshAt(finGeo(0.7, 1.8, 1.3), MM.plate, 0, 2.2, z); f.rotation.x = -0.3; head.add(f); }
  const mouth = addGroup(head, 0, 0.1, 4.0);
  // legs
  const legs = [];
  for (const s of [-1, 1]) {
    const hp = addGroup(hips, s * 1.8, -0.5, 0);
    addBox(hp, 2.5, 3.6, 2.8, MM.skin, 0, -1.7, 0);
    const kn = addGroup(hp, 0, -3.2, 0);
    addBox(kn, 2.1, 2.9, 2.3, MM.dark, 0, -1.4, 0.1);
    addBox(kn, 2.7, 1.0, 3.8, MM.dark, 0, -3.0, 0.9);
    for (const cx of [-0.8, 0, 0.8]) addBox(kn, 0.55, 0.6, 0.9, MM.bone, cx, -3.0, 2.9);
    legs.push({ hp, kn });
  }
  // tail: four segments that sway
  const tail = [];
  let parent = addGroup(hips, 0, 0.1, -1.4);
  const segs = [[2.5, 2.3, 3.4], [1.9, 1.8, 3.2], [1.4, 1.4, 3.0], [0.9, 0.9, 2.4]];
  segs.forEach((sg, i) => {
    const g = i === 0 ? parent : addGroup(parent, 0, 0, -segs[i - 1][2]);
    addBox(g, sg[0], sg[1], sg[2], i < 2 ? MM.skin : MM.dark, 0, 0, -sg[2] / 2);
    if (i < 3) { const f = meshAt(finGeo(0.7, 1.6 - i * 0.3, 1.8), MM.plate, 0, sg[1] / 2, -sg[2] / 2); g.add(f); }
    tail.push(g); parent = g;
  });
  const tip = meshAt(spikeGeo(0.9, 2.0, 0.9), MM.plate, 0, 0, -2.4); tip.rotation.x = -Math.PI / 2; parent.add(tip);
  return { root, body, hips, spine, neck, head, jaw, mouth, arms, legs, tail, plates, eyes };
}

// ---- soldiers: five parts each, shared by the game's instanced draw and the figures scene ---------
const SOLDIER_PARTS = [
  { name: 'legs', size: [0.85, 0.8, 0.55], pos: [0, 0.4, 0], mat: 'oliveDark' },
  { name: 'torso', size: [1.0, 1.0, 0.65], pos: [0, 1.3, 0], mat: 'olive' },
  { name: 'head', size: [0.55, 0.55, 0.55], pos: [0, 2.05, 0], mat: 'skinTan' },
  { name: 'helmet', size: [0.72, 0.36, 0.72], pos: [0, 2.42, 0], mat: 'oliveDark' },
  { name: 'rifle', size: [0.17, 0.17, 1.25], pos: [0.55, 1.25, 0.65], mat: 'steel' },
  { name: 'light', size: [0.34, 0.34, 0.34], pos: [0, 2.78, 0], mat: 'red' },
];
function makeSoldierFigure() {
  const g = new THREE.Group();
  SOLDIER_PARTS.forEach(p => { g.add(meshAt(boxGeo(p.size[0], p.size[1], p.size[2]), MA[p.mat], p.pos[0], p.pos[1], p.pos[2])); });
  return g;
}

// ---- the tank ------------------------------------------------------------------------------------
function makeTank() {
  const root = new THREE.Group();
  addBox(root, 1.2, 1.4, 7.0, MA.tread, 2.45, 0.7, 0);
  addBox(root, 1.2, 1.4, 7.0, MA.tread, -2.45, 0.7, 0);
  addBox(root, 3.9, 1.2, 6.2, MA.olive, 0, 1.55, 0);
  addBox(root, 3.9, 0.7, 1.6, MA.olive, 0, 1.25, 3.7);
  const turret = addGroup(root, 0, 2.2, -0.4);
  addBox(turret, 2.8, 1.1, 3.0, MA.oliveDark, 0, 0.55, 0);
  const barrel = addBox(turret, 0.5, 0.5, 4.6, MA.steel, 0, 0.6, 3.6);
  addBox(turret, 0.5, 0.6, 0.5, MA.steel, 0.8, 1.3, -0.6);
  addBox(turret, 0.36, 0.36, 0.36, MA.red, -0.8, 1.4, -0.9);
  return { root, turret, barrel };
}

// ---- the helicopter -------------------------------------------------------------------------------
function makeHeli() {
  const root = new THREE.Group();
  const tilt = addGroup(root, 0, 0, 0);
  addBox(tilt, 2.4, 2.3, 5.4, MA.oliveDark, 0, 0, 0);
  addBox(tilt, 1.9, 1.5, 1.8, MA.glass, 0, -0.25, 3.1);
  addBox(tilt, 0.8, 0.9, 5.2, MA.oliveDark, 0, 0.3, -5.0);
  addBox(tilt, 0.25, 2.2, 1.4, MA.olive, 0, 1.3, -7.2);
  const tailRotor = addGroup(tilt, 0.5, 1.3, -7.2);
  addBox(tailRotor, 0.12, 2.0, 0.35, MA.steel, 0, 0, 0);
  addBox(tilt, 0.35, 0.8, 0.35, MA.steel, 0, 1.5, 0);
  const rotor = addGroup(tilt, 0, 1.95, 0);
  addBox(rotor, 11.5, 0.12, 0.6, MA.steel, 0, 0, 0);
  addBox(rotor, 0.6, 0.12, 11.5, MA.steel, 0, 0, 0);
  const blur = meshAt(_geo.blur || (_geo.blur = new THREE.CylinderGeometry(5.9, 5.9, 0.06, 16, 1)), MA.blur, 0, 1.95, 0);
  tilt.add(blur);
  addBox(tilt, 0.2, 0.2, 4.4, MA.steel, 1.3, -1.7, 0.3);
  addBox(tilt, 0.2, 0.2, 4.4, MA.steel, -1.3, -1.7, 0.3);
  addBox(tilt, 0.18, 0.8, 0.18, MA.steel, 1.3, -1.25, 1.4);
  addBox(tilt, 0.18, 0.8, 0.18, MA.steel, -1.3, -1.25, 1.4);
  addBox(tilt, 0.4, 0.4, 0.4, MA.red, 0, 1.4, -2.2);
  return { root, tilt, rotor, tailRotor };
}

// ---- a fuel tank -----------------------------------------------------------------------------------
function makeFuelTank(r, h) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 8, 1), MA.fuel);
  m.position.y = h / 2;
  return m;
}
