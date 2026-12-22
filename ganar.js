'use strict';
// Monsters to win: a new player starts with three, and the first four bosses of the campaign give one more each.
// Whoever had already played before this existed keeps all seven, and so does a browser that can't save (it could never win
// them). With friends, in a room or with the phones at the TV, everyone picks any of them. The parody characters (mods.js)
// are not part of this.

const OWN_KEY = 'aplasta-ciudad-ganados';
const OWN_PRIZE = ['golem', 'ala', 'escarabajo', 'gorila'];   // OWN_PRIZE[i]: what the boss of level i + 1 gives
const OWN = { set: null, fresh: '' };   // set: the ones won, or null when all are open · fresh: the one just won (the end screen)
function ownLoad() {
  if (new URLSearchParams(location.search).get('manual') === '1') return null;   // tests
  try {
    const s = localStorage.getItem(OWN_KEY);
    if (s === null) {   // the first time with this version: anything saved by a finished round, the tutorial or a choice means an old player
      const old = Object.keys(localStorage).some(k => /^aplasta-ciudad-(top5|reto-|campana|best|tutorial|monstruo|mundial|postales|2j)/.test(k));
      localStorage.setItem(OWN_KEY, old ? '"todos"' : '[]');
      return old ? null : new Set();
    }
    const a = JSON.parse(s);
    return Array.isArray(a) ? new Set(a.filter(k => OWN_PRIZE.includes(k))) : null;
  } catch (e) { return null; }
}
OWN.set = ownLoad();
function monOpen(k) { return !OWN.set || !OWN_PRIZE.includes(k) || OWN.set.has(k) || twoP() || (typeof NET !== 'undefined' && NET.on); }
function ownWin(lvl) { // campaign.js: the boss of that level fell
  const k = OWN_PRIZE[lvl]; OWN.fresh = '';
  if (!OWN.set || !k || OWN.set.has(k)) return;
  OWN.set.add(k); OWN.fresh = k;
  try { localStorage.setItem(OWN_KEY, JSON.stringify([...OWN.set])); } catch (e) { /* no storage */ }
}
function ownHow(k) { const i = OWN_PRIZE.indexOf(k); return i < 0 ? '' : t('Vence al jefe del nivel ' + (i + 1) + ' de la campaña.', 'Beat the boss of campaign level ' + (i + 1) + '.'); }
function ownStep(kind, d) { // the next monster that way that can be played
  let i = MON_ORDER.indexOf(kind);
  for (let k = 0; k < MON_ORDER.length; k++) { i = (i + d + MON_ORDER.length) % MON_ORDER.length; if (monOpen(MON_ORDER[i])) break; }
  return MON_ORDER[i];
}
