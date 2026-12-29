'use strict';
// The daily challenge's rule: every day plays in its own way, the same for everyone who plays that day. Eight take turns by the
// date, so two days in a row are never alike, and it can be told today what comes tomorrow. A friend's challenge from another day
// brings that day's rule along (reto.js). Everywhere else there is none: rooms, the campaign and the other records play as always.
// tune: what it multiplies in config.js while it lasts.

const REGLAS = {
  vidrio: { n: ['Todo de vidrio', 'All glass'], l: ['Cada edificio se rompe de un golpe', 'Every building breaks in one blow'] },
  luna: { n: ['Poca gravedad', 'Low gravity'], l: ['Todo flota y tu pisotón llega más lejos', 'Everything floats and your stomp reaches further'], tune: { walkSpeed: 1.2, stompRadius: 1.4, stompCooldown: 0.6 } },
  rayos: { n: ['Noche de rayos', 'Lightning night'], l: ['Cada relámpago carga tu rayo', 'Every lightning bolt charges your beam'] },
  titan: { n: ['Día de titanes', 'Day of the titans'], l: ['El combo cuesta la mitad: hazte gigante', 'The combo costs half: become a giant'], tune: { comboNeed: 0.5, comboLast: 1.25 } },
  coches: { n: ['Coches explosivos', 'Exploding cars'], l: ['Pisa un coche y vuela lo que tenga junto', 'Step on a car and it blows up what is beside it'] },
  fuego: { n: ['Puños de fuego', 'Fists of fire'], l: ['Tus golpes prenden los edificios', 'Your punches set the buildings on fire'] },
  prisa: { n: ['A toda prisa', 'In a hurry'], l: ['Dos minutos, y la ciudad está frágil', 'Two minutes, and the city is brittle'], tune: { roundTime: 0.5 } },
  meteoros: { n: ['Lluvia de meteoritos', 'Meteor shower'], l: ['No paran de caer: sal de los círculos', "They don't stop falling: get out of the circles"] },
};
const REGLA_TURNO = ['vidrio', 'rayos', 'luna', 'titan', 'coches', 'fuego', 'prisa', 'meteoros'];
const CRISTAL = [[0.62, 1.3, 1.6], [0.85, 1.15, 1.7], [0.7, 1.5, 1.35], [1.35, 1.05, 1.6]];   // city.js: the colours of a city of glass
const REGLA = { f: {} };   // f: the tuning it changes now (index.html, tune)

function dayNum(d) { return Math.round(Date.UTC(Math.floor(d / 10000), Math.floor(d / 100) % 100 - 1, d % 100) / 864e5); }   // 20261224 → days, to count from one to another
function dayAfter(d) { const x = new Date(Math.floor(d / 10000), Math.floor(d / 100) % 100 - 1, d % 100 + 1, 12); return x.getFullYear() * 10000 + (x.getMonth() + 1) * 100 + x.getDate(); }
function reglaDe(day) { return REGLA_TURNO[dayNum(day) % REGLA_TURNO.length]; }
function reglaPick() {
  const q = MANUAL ? params.get('regla') : '';
  if (REGLAS[q]) return q;
  if (PL.n > 1 && twoP() || NET.on) return '';
  if (mode === 'daily') return reglaDe(today());
  return RETO.on && mode === RETO.mode && REGLAS[RETO.rule] ? RETO.rule : '';
}
function reglaIs(id) { return HX.rule === id; }
function reglaName(id) { const r = REGLAS[id]; return r ? t(r.n[0], r.n[1]) : ''; }
function reglaLow(id) { const s = reglaName(id); return s.charAt(0).toLowerCase() + s.slice(1); }
function reglaToday() { return t('Hoy: ', 'Today: ') + reglaLow(reglaDe(today())); }
function reglaTomorrow() { return t('Mañana: ', 'Tomorrow: ') + reglaLow(reglaDe(dayAfter(today()))) + '.'; }

// ---- a round begins (index.html reset): the rule is known before the city is built
function reglaReset() {
  HX.rule = reglaPick(); REGLA.f = REGLAS[HX.rule] && REGLAS[HX.rule].tune || {};
  HX.reg = { next: 2.5, every: HX.rule === 'meteoros' ? 2.8 : 2.6, L: [], marks: [], t: 0, secs: 1e9 };
}
function reglaSay() { // game.js: the city is up, and this is what is different today
  const r = REGLAS[HX.rule]; if (!r) return;
  showBanner((mode === 'daily' ? t('HOY: ', 'TODAY: ') : '') + reglaName(HX.rule).toUpperCase(), 3.4, '#ffd34a');
  HX.hint = { text: t(r.l[0], r.l[1]).toUpperCase(), t: 7, max: 7 };
}
function gravK() { return HX.rule === 'luna' ? 0.2 : 1; }   // city.js, army.js, fx.js: how hard things fall
function reglaCity() { // city.js resetCity: every wall turns to glass, and is what it was again when the rule is gone
  const on = HX.rule === 'vidrio'; if (!on && !CITY.glass) return; CITY.glass = on;
  for (const b of CITY.buildings) {
    if (b.weight !== 1) continue;   // a real map's hill stays a hill
    if (b.mat0 === undefined) b.mat0 = b.mat; b.mat = on ? 3 : b.mat0;
    for (const bl of b.blocks) { if (bl.mat0 === undefined) { bl.mat0 = bl.mat; bl.paint0 = bl.paint; } bl.mat = on ? 3 : bl.mat0; bl.paint = on ? null : bl.paint0; }
  }
}
function reglaPunch(x, y, z, r) { // city.js hitBlocks: what is left standing round the fist catches fire
  let n = 0; for (const bl of CITY.blocks) { if (!bl.alive || bl.burn > 0) continue; const dx = bl.x - x, dy = bl.y - Math.max(y, 3), dz = bl.z - z; if (dx * dx + dy * dy + dz * dz < (r + 2.6) * (r + 2.6) && ignite(bl, true) && ++n >= 7) break; }
  if (n) fxLight(x, 4, z, 14, 1.6, 0.8, 0.25, 0.25);
}
function reglaStep(dt) { // emocion.js emoStep: what comes from the sky all through the round
  const e = HX.reg; if (!e || !HX.rule || state.ending) return;
  if (HX.rule === 'rayos') stormStep(e, dt);
  else if (HX.rule === 'meteoros') { e.t += dt; if (!sorIs('meteoros')) meteorStep(e, dt); }
}
