'use strict';
// Every monster grows: from level 1 to 10, a little with each round it plays, won or lost, and its body shows it.
// A level is only to look at. It changes no number of the round (health, blows, reach, speed), so nobody has an edge from it
// in a room, in a fight or in the records, and it never touches the seeds. In a room each phone tells the other its level, so
// both see the same two monsters (net.js).

const NIV_KEY = 'aplasta-ciudad-niveles', NIV_MAX = 10;
const NIV_AT = [0, 120, 320, 600, 960, 1400, 1950, 2600, 3400, 4400];   // what each level asks for, from the start: the first round is almost always one
const NIV = { pts: {}, gain: null };   // pts: what each monster has · gain: what the round that just ended gave { kind, n, from, to }
try { const o = JSON.parse(localStorage.getItem(NIV_KEY) || '{}'); if (o && typeof o === 'object') for (const k in o) if (typeof o[k] === 'number' && o[k] > 0) NIV.pts[k] = Math.min(Math.floor(o[k]), 99999); } catch (e) { /* no storage */ }

function nivPts(k) { return Object.prototype.hasOwnProperty.call(NIV.pts, k) ? NIV.pts[k] : 0; }
function nivOfPts(p) { let l = 1; while (l < NIV_MAX && p >= NIV_AT[l]) l++; return l; }
function nivOf(k) { return nivOfPts(nivPts(k)); }
function nivLeft(k) { const l = nivOf(k); return l >= NIV_MAX ? 0 : NIV_AT[l] - nivPts(k); }   // for the next one
function nivPart(k) { const l = nivOf(k); return l >= NIV_MAX ? 1 : (nivPts(k) - NIV_AT[l - 1]) / (NIV_AT[l] - NIV_AT[l - 1]); }

// ---- what a round gives: how much of the city fell, the missions, the surprise and winning ---------------------------------
function nivWorth(st) {
  if (st.t < 12) return 0;   // a round left at once
  if (vsOn()) return PL.round && PL.round.wins[NET.on ? NET.me : 0] > 1 ? 160 : 100;
  return Math.max(20, Math.round(Math.min(100, st.city) * 2.6)) + 20 * HX.mis.done + (st.ending === 'win' ? 60 : 0) + (HX.ev.st === 2 && HX.ev.won ? 25 : 0);
}
function nivEnd(st) { // game.js, players.js: a round just ended. Online, only this phone's own monster grows here
  NIV.gain = null; if (st.nivDone) return; st.nivDone = true;
  const n = nivWorth(st); if (!n) return;
  const L = PL.n > 1 ? (NET.on ? [PL.kinds[NET.me]] : [...new Set(PL.kinds)]) : [monKind];
  L.forEach((k, i) => { const from = nivOf(k); NIV.pts[k] = Math.min(99999, nivPts(k) + n); const to = nivOf(k); if (!i) NIV.gain = { kind: k, n, from, to }; if (to > from) { cuenta('crece_' + to); sfx('premio', 0.8); } });
  try { localStorage.setItem(NIV_KEY, JSON.stringify(NIV.pts)); } catch (e) { /* no storage */ }
}

// ---- what shows on the body at each one -----------------------------------------------------------------------------------------
const NIV_NEW = [null, null, ['Picos en los hombros', 'Shoulder spikes'], ['Cristales en la espalda', 'Crystals on its back'], ['Brazaletes de energía', 'Energy bracelets'], ['Cuernos nuevos', 'New horns'],
  ['Cristales más grandes', 'Bigger crystals'], ['Marcas que brillan', 'Glowing marks'], ['Chispas a su alrededor', 'Sparks around it'], ['Un aro de energía', 'A ring of energy'], ['Todo de oro', 'All in gold']];
function nivNew(l, kind) { return l === 5 && isParody(kind) ? t('Rodilleras con picos', 'Spiked knee pads') : t(NIV_NEW[l][0], NIV_NEW[l][1]); }
function nivScale(l) { return 1 + 0.012 * ((l || 1) - 1); }

const NIV_M = {};   // its materials: the bone, the gold, and one glow for each monster
function nivGlow(kind) { const b = MON[kind].beam; return NIV_M[kind] || (NIV_M[kind] = ps1Mat({ mat: 0, base: b.slice(), glow: 1.0 })); }
function nivBone(gold) { return gold ? NIV_M.gold || (NIV_M.gold = ps1Mat({ mat: 0, base: [1.0, 0.86, 0.30], glow: 0.9 })) : NIV_M.bone || (NIV_M.bone = ps1Mat({ mat: 0, base: [0.96, 0.92, 0.78], glow: 0.5 })); }
function nivBox(G) { // the box round what a part of the body is made of, in that part's own frame
  const B = new THREE.Box3(), b = new THREE.Box3();
  for (const c of G.children) if (c.isMesh) { c.updateMatrix(); if (!c.geometry.boundingBox) c.geometry.computeBoundingBox(); B.union(b.copy(c.geometry.boundingBox).applyMatrix4(c.matrix)); }
  return B.isEmpty() ? null : B;
}
function nivJoin(L) { // many small pieces as one, so a high level costs a modest phone six or seven draws and not forty
  const P = [], N = [], U = [], v = new THREE.Vector3(), nm = new THREE.Matrix3();
  for (const [geo, m] of L) {
    const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv; nm.getNormalMatrix(m);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); P.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z); U.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); return g;
}
function nivDress(R, kind, lv) { // put on this body what its level shows; nothing to do while the level is the same
  lv = lv || 1; if (R.niv === lv) return;
  if (R.nivG) for (const m of R.nivG) { m.parent && m.parent.remove(m); m.geometry.dispose(); }
  if (R.nivB === undefined) R.nivB = { spine: nivBox(R.spine), head: nivBox(R.head), arms: R.arms.map(a => nivBox(a.el)), legs: R.legs.map(l => nivBox(l.kn)) };
  R.nivG = []; R.niv = lv; R.nivRing = null; if (lv < 2) return;
  const gold = lv >= 10, bag = new Map(), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
  const put = (part, glow, geo, x, y, z, rx, ry, rz) => { const k = glow ? 'g' : 'b'; if (!bag.has(part)) bag.set(part, {}); const o = bag.get(part); (o[k] = o[k] || []).push([geo, M4.clone().compose(new THREE.Vector3(x, y, z), Q.setFromEuler(E.set(rx || 0, ry || 0, rz || 0)).clone(), new THREE.Vector3(1, 1, 1))]); };
  const B = R.nivB.spine, W = Math.min(B.max.x, 4.2), H = B.max.y - B.min.y, top = B.max.y, back = B.min.z, mz = (B.min.z + B.max.z) / 2, big = lv >= 6 ? 1.45 : 1;
  for (const s of [-1, 1]) { // the shoulders: one spike each, then three
    put(R.spine, false, spikeGeo(1.5, 3.0, 1.5), s * W * 0.92, top - H * 0.14, mz, 0, 0, -s * 0.72);
    if (lv >= 6) { put(R.spine, false, spikeGeo(1.1, 2.2, 1.1), s * W * 0.96, top - H * 0.3, mz + 0.9, 0.35, 0, -s * 1.15); put(R.spine, false, spikeGeo(1.1, 2.2, 1.1), s * W * 0.7, top - H * 0.05, mz - 0.9, -0.35, 0, -s * 0.35); }
    if (lv >= 3) for (const [y, x, h] of [[0.86, 0.36, 2.6], [0.6, 0.52, 2.1], [0.36, 0.4, 1.5]]) put(R.spine, true, spikeGeo(0.95 * big, h * big, 0.95 * big), s * W * x, B.min.y + H * y, back + 0.25, -0.95, 0, -s * 0.38);
    if (lv >= 7) for (const y of [0.74, 0.5, 0.26]) put(R.spine, true, boxGeo(W * 0.42, 0.3, 0.16), s * W * 0.72, B.min.y + H * y, back - 0.06, 0, 0, s * 0.5);
  }
  if (lv >= 4) R.arms.forEach((a, i) => { // a band round each forearm, across its longest side
    const b = R.nivB.arms[i]; if (!b) return; const s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()), L = s.z > s.y ? 'z' : 'y', at = L === 'y' ? b.max.y - s.y * 0.3 : b.min.z + s.z * 0.28;
    const w = Math.min(s.x, 2.4) + 0.35, d = Math.min(L === 'y' ? s.z : s.y, 2.6) + 0.35;
    if (L === 'y') put(a.el, true, boxGeo(w, 0.55, d), c.x, at, 0); else put(a.el, true, boxGeo(w, d, 0.55), c.x, c.y, at);
  });
  if (lv >= 5) {
    const h = R.nivB.head;
    if (h && !isParody(kind)) { const w = Math.min(h.max.x, 2.6); for (const s of [-1, 1]) { put(R.head, false, spikeGeo(0.85, 2.8, 0.85), s * w * 0.72, h.max.y - 0.35, (h.min.z + h.max.z) / 2 - 0.4, -0.55, 0, -s * 0.5); if (lv >= 8) put(R.head, false, spikeGeo(0.6, 1.7, 0.6), s * w * 0.3, h.max.y - 0.2, (h.min.z + h.max.z) / 2 - 0.2, -0.35, 0, -s * 0.18); } }
    R.legs.forEach((l, i) => { const b = R.nivB.legs[i]; if (b && (isParody(kind) || lv >= 7)) put(l.kn, false, spikeGeo(0.9, 1.6, 0.9), (b.min.x + b.max.x) / 2, b.max.y - 0.35, b.max.z - 0.15, Math.PI / 2, 0, 0); });
  }
  for (const [part, o] of bag) for (const k in o) { const m = new THREE.Mesh(nivJoin(o[k]), k === 'g' ? nivGlow(kind) : nivBone(gold)); part.add(m); R.nivG.push(m); }
  if (lv >= 9) { // the ring: dashes of light turning round its feet
    const L = []; for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; L.push([boxGeo(1.7, 0.18, 0.34), M4.clone().compose(new THREE.Vector3(Math.sin(a) * 6.2, 0.28, Math.cos(a) * 6.2), Q.setFromEuler(E.set(0, a, 0)).clone(), new THREE.Vector3(1, 1, 1))]); }
    const m = R.nivRing = new THREE.Mesh(nivJoin(L), gold ? nivBone(true) : nivGlow(kind)); R.root.add(m); R.nivG.push(m);
  }
}
function nivPose(R, kind, lv, m) { // each frame it is drawn (game.js poseMonster): the size, the ring, and the sparks of the highest ones
  nivDress(R, kind, lv); if (lv < 2) return;
  R.root.scale.multiplyScalar(nivScale(lv));
  if (R.nivRing) R.nivRing.rotation.y = uiT * 0.9;
  if (lv >= 8 && m && !m.dead && m.y > -2) { const c = lv >= 10 ? [1, 0.82, 0.3] : MON[kind].beam; for (let i = 0; i < 7; i++) { const u = (uiT * 0.45 + i / 7) % 1, a = i * 2.4 + uiT * 0.7, r = 4.6 + Math.sin(i * 5.1) * 0.9; fxNow('glow', R.root.position.x + Math.sin(a) * r, m.y + 1 + u * 15, R.root.position.z + Math.cos(a) * r, 0.75 * (1 - u) + 0.15, c[0], c[1], c[2], 1 - u, 1.3); } }
}
function nivShown(i) { // the level a player's monster is drawn with: mine on this phone, my friend's as their phone said
  if (PL.n < 2) return nivOf(monKind);
  return NET.on && i !== NET.me ? clamp(NET.otherLv | 0, 1, NIV_MAX) || 1 : nivOf(PL.kinds[i]);
}

// ---- the words --------------------------------------------------------------------------------------------------------------------
function nivText(k) { return t('Nivel ', 'Level ') + nivOf(k); }
function nivBar(k) { return '<span class="nivb" aria-hidden="true"><i style="width:' + Math.round(100 * nivPart(k)) + '%"></i></span>'; }   // ui.js: under its name

// ---- one goal at the end of a round, and only one: the nearest -----------------------------------------------------------------------
// Something far away is not a goal: it is only shown when a quarter or less is missing. A level is always near enough.
function metaCerca() { // { text, k }: k is how much is missing, from 0 (it was that close) to 1
  const L = [], far = 0.25, st = state, k = PL.n > 1 && NET.on ? PL.kinds[NET.me] : PL.n > 1 ? PL.kinds[0] : monKind;
  if (!vsOn() && st.ending !== 'win') {
    if (BOSS.on && !BOSS.dead && BOSS.b && !BOSS.b.riv) { const u = Math.max(0.01, BOSS.b.hp / BOSS.b.max); if (u < 0.7) L.push([u * 0.5, t('Al jefe le quedaba ' + Math.ceil(u * 100) + ' % de vida', 'The boss had ' + Math.ceil(u * 100) + '% health left')]); }
    else { const f = Math.max(1, Math.ceil(goalPct() - st.city)); if (f / goalPct() < far) L.push([f / goalPct(), t((PL.n > 1 ? 'Les faltó ' : 'Te faltó ') + f + ' % de la ciudad', 'You were ' + f + '% of the city short')]); }
  }
  if (PL.n < 2 && !NET.on && !RETO.on) { const a = metaTable(); if (a && a[0] < far) L.push(a); }
  const own = nivLeft(k) > 0, who = own ? k : MON_ORDER.filter(q => monOpen(q) && nivLeft(q)).sort((a, b) => nivPart(b) - nivPart(a))[0];   // this one is at the top: the next one is whoever is nearest
  if (who) L.push([(1 - nivPart(who)) * (own ? 0.9 : 1), shareNum(nivLeft(who)) + (inCamp() || !own ? t(' para subir a ' + descName(MON[who].tag) + ' al nivel ', ' to take ' + descName(MON[who].tag) + ' to level ') : t(' para el nivel ', ' to level ')) + (nivOf(who) + 1)]);   // in the campaign, where the cities are levels too, it says whose
  L.sort((a, b) => a[0] - b[0]); return L.length ? { k: L[0][0], text: L[0][1] } : null;
}
function metaTable() { // my own best round; and when this one is the best, whoever is right above me on the world table
  const s = Math.round(state.score), b = HX.bestWas | 0; if (s <= 0) return null;
  if (b > s) return [(b - s) / b, t('A ' + shareNum(b - s) + ' puntos de tu récord', shareNum(b - s) + ' points short of your record')];
  if (!(wrOn() && wrSigned() && WR_MODES.includes(mode))) return null;
  const L = WR.last, q = L && L.s === 'saved' ? wrBoard(mode, '') : WR.boards[wrBoardKey(mode, '')], d = q && q.data, mine = Math.max(s, L && L.best | 0);   // asked for once the round is in
  const up = d && d.top && d.top.filter(r => !r.me && r.s > mine).sort((x, y) => x.s - y.s)[0];
  return up ? [(up.s - s) / up.s, t('A ' + shareNum(up.s - s) + ' puntos de ', shareNum(up.s - s) + ' points behind ') + up.n] : null;
}
function nivEndLine() { // the monster's line on the card: what it got, and what came out on it if it went up
  const g = NIV.gain; if (!g) return '';
  const up = g.to > g.from, name = descName(MON[g.kind].tag);
  return '<div class="niv' + (up ? ' up' : '') + '"><b>' + dEsc(name) + ' · ' + nivText(g.kind) + '</b><em>+' + g.n + '</em>' + nivBar(g.kind) + (up ? '<small>' + t('¡Creció! ', 'It grew! ') + dEsc(nivNew(g.to, g.kind)) + '</small>' : '') + '</div>';
}
function nivDrawEnd(g) { // the same two things where the end is drawn on the picture: two players (game.js)
  const n = NIV.gain, m = metaCerca(), tag = n && tr(MON[n.kind].tag);
  if (n) text5(g, n.to > n.from ? t('¡' + tag + ' SUBIÓ AL NIVEL ' + n.to + '! ', tag + ' REACHED LEVEL ' + n.to + '! ') + nivNew(n.to, n.kind).toUpperCase() : tag + t(' · NIVEL ', ' · LEVEL ') + n.to + ' · +' + n.n, RW / 2, 132, n.to > n.from ? COL.yellow : COL.gray, { align: 'center' });
  if (m) text5(g, m.text.toUpperCase(), RW / 2, 146, COL.white, { align: 'center' });
}
