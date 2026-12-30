'use strict';
// Evolution: every round gives the monster DNA (ADN), one for each ten points its level earns (nivel.js), and the player
// spends it on that monster: three powers that grow in three steps each, and looks (colours) to unlock and wear.
// The DNA comes from the level points, so whoever already played has DNA waiting. Spending it never lowers the level.
// The powers count only in rounds of one player, and not in the daily challenge (the same for everyone that day), online,
// in two players or in a fight: there everybody plays with the monster as it comes. The looks are only to look at; online,
// each phone tells the other which look it wears (net.js), so both see the same two monsters.
// The parody characters (mods.js) grow their powers too, but keep their own colours.

const EVO_KEY = 'aplasta-ciudad-evolucion';
const EVO_COST = [15, 30, 50];   // what each step of a power asks for, from the first
const EVO_UPS = [ // [id, name, what each step does, what it changes in PERK (campaign.js)]
  { id: 'golpe', name: ['Golpe', 'Strike'], line: r => t('+' + 8 * r + ' % de daño con golpes y +' + 4 * r + ' % de alcance del pisotón', '+' + 8 * r + '% strike damage and +' + 4 * r + '% stomp reach'),
    put: r => { PERK.punch *= 1 + 0.08 * r; PERK.stomp *= 1 + 0.04 * r; } },
  { id: 'especial', name: ['Especial', 'Special'], line: r => t('Gasta ' + 8 * r + ' % menos furia y la llena ' + 6 * r + ' % más rápido', 'Uses ' + 8 * r + '% less fury and fills it ' + 6 * r + '% faster'),
    put: r => { PERK.cost *= 1 - 0.08 * r; PERK.rage *= 1 + 0.06 * r; } },
  { id: 'piel', name: ['Piel', 'Hide'], line: r => t('+' + 7 * r + ' % de vida máxima', '+' + 7 * r + '% max health'),
    put: r => { PERK.hp *= 1 + 0.07 * r; } },
];
// the looks: a new colour for the body (h, s, l from 0 to 1) and one for what glows (eyes, plates, crystals)
const EVO_SKINS = [
  { id: 'orig', name: ['Original', 'Original'], cost: 0 },
  { id: 'sombra', name: ['Sombra', 'Shadow'], cost: 20, body: (h, s, l) => [h, s * 0.55, l * 0.42], glow: (h, s, l) => [0.76, 0.9, Math.max(l, 0.62)] },
  { id: 'arrecife', name: ['Arrecife', 'Reef'], cost: 30, body: (h, s, l) => [(h + 0.5) % 1, Math.max(0.35, Math.min(1, s * 1.15)), l], glow: (h, s, l) => [(h + 0.5) % 1, s, l] },
  { id: 'glaciar', name: ['Glaciar', 'Glacier'], cost: 40, body: (h, s, l) => [0.56, 0.38, 0.42 + 0.45 * l], glow: () => [0.52, 1, 0.7] },
  { id: 'magma', name: ['Magma', 'Magma'], cost: 40, body: (h, s, l) => [0.01, 0.5, l * 0.36], glow: () => [0.07, 1, 0.58] },
  { id: 'espectro', name: ['Espectro', 'Specter'], cost: 60, body: (h, s, l) => [0.36, 0.16, 0.6 + 0.32 * l], glow: () => [0.33, 1, 0.62] },
];
const EVO = { sp: Object.create(null), up: Object.create(null), own: Object.create(null), sk: Object.create(null), who: null, gain: 0 };
(function evoLoad() {
  try {
    const o = JSON.parse(localStorage.getItem(EVO_KEY) || '{}'), has = (a, k) => a && typeof a === 'object' && Object.prototype.hasOwnProperty.call(a, k);
    for (const k of Object.keys(MON)) {
      if (has(o.sp, k) && typeof o.sp[k] === 'number' && o.sp[k] > 0) EVO.sp[k] = Math.min(Math.floor(o.sp[k]), 99999);
      if (has(o.up, k) && Array.isArray(o.up[k])) EVO.up[k] = EVO_UPS.map((u, i) => Math.max(0, Math.min(EVO_COST.length, o.up[k][i] | 0)));
      if (has(o.own, k) && Array.isArray(o.own[k])) EVO.own[k] = o.own[k].filter(s => EVO_SKINS.some(q => q.id === s && q.cost));
      if (has(o.sk, k) && evoHas(k, o.sk[k])) EVO.sk[k] = o.sk[k];
    }
  } catch (e) { /* no storage, or it was damaged: start from nothing */ }
})();
function evoSave() { try { localStorage.setItem(EVO_KEY, JSON.stringify({ sp: EVO.sp, up: EVO.up, own: EVO.own, sk: EVO.sk })); } catch (e) { /* no storage */ } }

// ---- what each monster has -----------------------------------------------------------------------------------------
function evoSpent(k) { return EVO.sp[k] || 0; }
function evoAdn(k) { return Math.max(0, Math.floor(nivPts(k) / 10) - evoSpent(k)); }
function evoRank(k, i) { return EVO.up[k] ? EVO.up[k][i] : 0; }
function evoHas(k, s) { return s === 'orig' || !!(EVO.own[k] && EVO.own[k].includes(s)); }
function evoSkin(k) { return MON[k] && !isParody(k) && EVO.sk[k] && evoHas(k, EVO.sk[k]) ? EVO.sk[k] : 'orig'; }
function evoNext(k) { // the cheapest thing still to get for this monster, or 0 when it has everything
  const c = EVO_UPS.map((u, i) => evoRank(k, i) < EVO_COST.length ? EVO_COST[evoRank(k, i)] : 0).concat(isParody(k) ? [] : EVO_SKINS.filter(s => !evoHas(k, s.id)).map(s => s.cost)).filter(Boolean);
  return c.length ? Math.min(...c) : 0;
}
function evoCanBuy(k) { const n = evoNext(k); return n > 0 && evoAdn(k) >= n; }
function evoPay(k, n) { if (evoAdn(k) < n) return false; EVO.sp[k] = evoSpent(k) + n; return true; }
function evoBuyUp(k, i) {
  const r = evoRank(k, i); if (r >= EVO_COST.length) return false;
  if (!evoPay(k, EVO_COST[r])) { showBanner(t('TE FALTAN ', 'YOU NEED ') + (EVO_COST[r] - evoAdn(k)) + t(' DE ADN', ' MORE DNA'), 1.6, '#ffd34a'); sfx('ui_back'); return false; }
  if (!EVO.up[k]) EVO.up[k] = EVO_UPS.map(() => 0);
  EVO.up[k][i] = r + 1; evoSave(); sfx('premio', 0.8); cuenta('evo_' + EVO_UPS[i].id); return true;
}
function evoBuySkin(k, id) {
  const s = EVO_SKINS.find(q => q.id === id); if (!s || isParody(k)) return false;
  if (!evoHas(k, id)) {
    if (!evoPay(k, s.cost)) { showBanner(t('TE FALTAN ', 'YOU NEED ') + (s.cost - evoAdn(k)) + t(' DE ADN', ' MORE DNA'), 1.6, '#ffd34a'); sfx('ui_back'); return false; }
    (EVO.own[k] = EVO.own[k] || []).push(id); sfx('premio', 0.8); cuenta('evo_aspecto');
  } else sfx('ui_ok');
  EVO.sk[k] = id; evoSave(); return true;
}

// ---- the powers: they multiply the campaign's own (campaign.js applyPerks), in the rounds where they count -------------
function evoCounts() { return !twoP() && !(typeof NET !== 'undefined' && NET.on) && mode !== 'daily'; }
const evoPerks0 = applyPerks;
applyPerks = function () { // eslint-disable-line no-global-assign
  evoPerks0();
  if (!evoCounts()) return;
  EVO_UPS.forEach((u, i) => { const r = evoRank(monKind, i); if (r) u.put(r); });
};

// ---- the looks: the monster's own materials, copied for this body and recoloured each frame -------------------------
// Copying keeps what the game does to the originals as it plays (the hurt flash, a crab's plates that pulse, the golem's
// lava): each frame the copy takes the original's colour and changes it the same way.
function evoHsl(r, g, b) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return [0, 0, l];
  const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}
function evoRgb(h, s, l, out) {
  const f = (p, q, x) => { x = (x % 1 + 1) % 1; return x < 1 / 6 ? p + (q - p) * 6 * x : x < 1 / 2 ? q : x < 2 / 3 ? p + (q - p) * (2 / 3 - x) * 6 : p; };
  s = Math.max(0, Math.min(1, s)); l = Math.max(0, Math.min(1, l));
  if (!s) return out.set(l, l, l);
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  return out.set(f(p, q, h + 1 / 3), f(p, q, h), f(p, q, h - 1 / 3));
}
function evoCopy(o) {
  const u = Object.assign({}, o.uniforms); u.uBase = { value: o.uniforms.uBase.value.clone() }; u.uGlow = { value: o.uniforms.uGlow.value };
  const m = new THREE.ShaderMaterial({ uniforms: u, vertexShader: o.vertexShader, fragmentShader: o.fragmentShader, defines: Object.assign({}, o.defines), side: o.side,
    transparent: o.transparent, depthWrite: o.depthWrite, blending: o.blending });
  m.polygonOffset = o.polygonOffset; m.polygonOffsetFactor = o.polygonOffsetFactor; m.polygonOffsetUnits = o.polygonOffsetUnits;
  return m;
}
function evoPaint(R, kind, sk) { // put this look on this body (or take it off); then keep its colours in step
  if (!R || !R.root) return;
  sk = isParody(kind) ? 'orig' : sk || 'orig';
  if (R.evoSk !== sk) {
    const E = R.evoE || (R.evoE = { mats: new Map(), meshes: [] });
    for (const [mesh, o] of E.meshes) mesh.material = o;   // back to its own
    E.meshes = []; R.evoSk = sk;
    if (sk !== 'orig') {
      const skip = new Set(R.nivG || []);
      R.root.traverse(n => {
        if (!n.isMesh || skip.has(n) || !n.material || !n.material.uniforms || !n.material.uniforms.uBase) return;
        const o = n.material; if (!E.mats.has(o)) E.mats.set(o, evoCopy(o));
        E.meshes.push([n, o]); n.material = E.mats.get(o);
      });
    }
  }
  if (sk === 'orig') return;
  const S = EVO_SKINS.find(s => s.id === sk), E = R.evoE, seen = new Set();
  for (const [, o] of E.meshes) {
    if (seen.has(o)) continue; seen.add(o);
    const c = E.mats.get(o), b = o.uniforms.uBase.value, g = o.uniforms.uGlow.value, hsl = evoHsl(Math.min(1, b.x), Math.min(1, b.y), Math.min(1, b.z));
    const n = (g >= 0.8 ? S.glow : S.body)(hsl[0], hsl[1], hsl[2]); evoRgb(n[0], n[1], n[2], c.uniforms.uBase.value); c.uniforms.uGlow.value = g;
  }
}
// nivel.js draws each body's level each frame (nivPose in a round, nivDress on the title): the look goes on right after it
const evoDress0 = nivDress, evoPose0 = nivPose;
nivDress = function (R, kind, lv) { evoDress0(R, kind, lv); evoPaint(R, kind, EVO.who !== null ? EVO.who : evoSkin(kind)); };   // eslint-disable-line no-global-assign
nivPose = function (R, kind, lv, m) { // eslint-disable-line no-global-assign
  const i = PL.n > 1 ? Math.max(0, PL.list.findIndex(p => p.M === m)) : 0, rival = typeof BOSS !== 'undefined' && BOSS.b && BOSS.b.riv && BOSS.b.m === m;
  EVO.who = rival ? 'orig' : NET.on && PL.n > 1 && i !== NET.me ? (EVO_SKINS.some(s => s.id === NET.otherSk) ? NET.otherSk : 'orig') : evoSkin(kind);
  try { evoPose0(R, kind, lv, m); } finally { EVO.who = null; }
};

// ---- the end of a round: what the round gave, in DNA (nivel.js shows the level's points) ------------------------------
const evoEnd0 = nivEnd, evoLine0 = nivEndLine;
nivEnd = function (st) { // eslint-disable-line no-global-assign
  const k = PL.n > 1 ? (NET.on ? PL.kinds[NET.me] : PL.kinds[0]) : monKind, a = Math.floor(nivPts(k) / 10);   // the same monster nivEnd names in NIV.gain
  evoEnd0(st); EVO.gain = NIV.gain ? Math.floor(nivPts(k) / 10) - a : 0;
};
nivEndLine = function () { // eslint-disable-line no-global-assign
  const h = evoLine0(), g = NIV.gain; if (!h || !g) return h;
  return h.replace(/<em>\+\d+<\/em>/, '<em>+' + Math.max(0, EVO.gain) + ' ADN</em>');
};

// ---- the screen: a monster's DNA, its powers and its looks (ui.js shows it as 'evo') -------------------------------------
DICO.dna = '<path d="M7 3c0 6 10 6 10 12s-10 3-10 6M17 3c0 6-10 6-10 12M17 21c0-2-3-3-5-4"/><path d="M8.5 7h7M8.5 17h7M10 12h4"/>';
function evoOpen(k) { EVO.k = MON[k] ? k : monKind; openScr('evo'); }
function evoChip(k) { // ui.js: the way in, under a monster's name
  const n = evoAdn(k), can = evoCanBuy(k);
  return btn('chip evochip' + (can ? ' can' : ''), dico('dna') + ' ' + t('Evolucionar', 'Evolve') + ' · <b>' + n + ' ADN</b>' + (can ? '<em class="dot"></em>' : ''), () => evoOpen(k));
}
function evoHtml() {
  const k = MON[EVO.k] ? EVO.k : monKind, K = MON[k], n = evoAdn(k), counts = evoCounts();
  let h = '<div class="page full evo"><header>' + btn('back', '‹', goBack, ' aria-label="' + t('Volver', 'Back') + '"') + '<b>' + dEsc(descName(K.name)) + '</b></header><div class="body">';
  h += '<div class="adn">' + dico('dna') + '<b data-live="1">' + n + '</b><span>' + t('ADN para gastar', 'DNA to spend') + '</span></div>';
  h += '<div class="dim" style="margin:2px 2px 8px">' + t('Cada partida le da ADN a este monstruo. Úsalo para mejorar sus poderes y cambiar su aspecto.', 'Every round gives this monster DNA. Spend it on its powers and its look.') + '</div>';
  h += '<div class="sub">' + t('Poderes', 'Powers') + '</div>';
  EVO_UPS.forEach((u, i) => {
    const r = evoRank(k, i), full = r >= EVO_COST.length, c = full ? 0 : EVO_COST[r];
    h += btn('row' + (full ? ' on' : n < c ? ' off' : ''), '<div><b>' + t(u.name[0], u.name[1]) + ' · ' + r + '/' + EVO_COST.length + '</b><small>' + (r ? dEsc(u.line(r)) : '') + (full ? '' : (r ? ' · ' : '') + t('Siguiente: ', 'Next: ') + dEsc(u.line(r + 1))) + '</small></div><span class="end">' + (full ? '✓' : c + ' ADN') + '</span>', () => evoBuyUp(k, i), i === 0 ? ' data-first="1"' : '');
  });
  h += '<div class="dim" style="margin:6px 2px 0;font-size:15px">' + t('Los poderes cuentan en partidas de un jugador, menos el reto diario.', 'Powers count in one-player rounds, except the daily challenge.') + (counts ? '' : ' ' + t('En este modo no cuentan.', "They don't count in this mode.")) + '</div>';
  h += '<div class="sub">' + t('Aspecto', 'Look') + '</div>';
  if (isParody(k)) h += '<div class="dim" style="margin:2px">' + t('Los personajes de parodia conservan sus colores.', 'The parody characters keep their own colours.') + '</div>';
  else for (const s of EVO_SKINS) {
    const own = evoHas(k, s.id), on = evoSkin(k) === s.id;
    h += btn('row' + (on ? ' on' : own || n >= s.cost ? '' : ' off'), '<i class="sw" style="' + evoSwatch(k, s) + '"></i><div><b>' + t(s.name[0], s.name[1]) + '</b><small>' + (own ? (on ? t('Lo lleva puesto', 'Wearing it') : t('Tuyo · toca para ponérselo', 'Yours · tap to wear it')) : s.cost + ' ADN') + '</small></div><span class="end">' + (on ? '✓' : own ? t('Poner', 'Wear') : s.cost + ' ADN') + '</span>', () => evoBuySkin(k, s.id));
  }
  return h + '</div></div>';
}
const EVO_BODY = { reptil: [0.50, 0.93, 0.20], cangrejo: [0.92, 0.30, 0.16], golem: [0.56, 0.47, 0.44], pulpo: [0.66, 0.34, 0.86], ala: [0.24, 0.32, 0.66], escarabajo: [0.16, 0.42, 0.30], gorila: [0.86, 0.90, 0.98] };   // each one's skin (monsters.js R.skin)
function evoSwatch(k, s) { // two colours: its body and what glows, in this look
  const v = new THREE.Vector3(), one = (c, f) => { if (f) { const q = evoHsl(Math.min(1, c[0]), Math.min(1, c[1]), Math.min(1, c[2])), n = f(q[0], q[1], q[2]); evoRgb(n[0], n[1], n[2], v); c = [v.x, v.y, v.z]; } return 'rgb(' + c.map(x => Math.round(Math.min(1, x) * 255)).join(',') + ')'; };
  return 'background:linear-gradient(135deg,' + one(EVO_BODY[k] || [0.5, 0.5, 0.5], s.body) + ' 0 58%,' + one(MON[k].beam || [1, 1, 1], s.glow) + ' 58% 100%)';
}

const EVO_CSS = `
#dui .chip.evochip { position: relative; } #dui .chip.evochip b { font-weight: 400; color: var(--gold); } #dui .chip.evochip .dot { position: absolute; top: -3px; right: -3px; }
#dui .evo .adn { display: flex; align-items: center; gap: 8px; margin: 2px 2px 4px; font-size: 18px; } #dui .evo .adn .ico { width: 30px; height: 30px; color: var(--gold); }
#dui .evo .adn b { font: 30px/1 "Permanent Marker", "Patrick Hand", cursive; color: var(--gold); }
#dui .evo .row.off { opacity: 0.55; } #dui .evo .row .end { white-space: nowrap; }
#dui .evo .sw { flex: 0 0 auto; width: 30px; height: 30px; border-radius: 50%; border: 2px solid rgba(var(--inkr),0.55); margin-right: 10px; }`;
(function () { const st = document.createElement('style'); st.id = 'evocss'; st.textContent = EVO_CSS; document.head.appendChild(st); })();
