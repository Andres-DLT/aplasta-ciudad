'use strict';
// Reta a un amigo: the link that goes out with a finished round carries that round (mode, city, sky, monster and score).
// Whoever opens it plays the same city in the same mode with that score to beat, whenever they like: the two don't have to be
// there at once. In the campaign it carries the level and the powers held too, so both play it with the same ones, and the
// friend's own campaign stays as it was.
//
// ?reto=<mode>.<city>.<sky>.<score>.<monster>.<more>.<name>  (numbers in base 36; more: the day of the daily challenge, or
// the campaign's level and its powers). Anyone can write one of these, so everything in it is checked before it is used.

const RETO = { card: '', rule: '', on: false, mode: '', city: 0, night: false, score: 0, kind: '', name: '', day: 0, camp: null, beat: false, prev: null };
const RETO_MODE = { t: 'time', f: 'free', d: 'daily', c: 'campaign' };
const RETO_PERK = 'vupyrcgsaebk';   // one letter for each power, in the order of PERKS (campaign.js)

function retoLive() { return RETO.on && mode === RETO.mode && PL.n <= 1 && !NET.on; }   // the round on screen is the challenge

// ---- the link of the round that just ended ---------------------------------------------------------------------------
function retoLink() {
  const m = Object.keys(RETO_MODE).find(k => RETO_MODE[k] === mode); if (!m || PL.n > 1 || NET.on) return '';
  const more = m === 'd' ? HX.day.toString(36) : m === 't' && HX.rule ? 'r' + REGLA_TURNO.indexOf(HX.rule) : m === 'c' ? HX.lvl + HX.perks.map(p => RETO_PERK[PERKS.findIndex(q => q.id === p)]).join('') : '';
  const nick = wrSigned() ? WR.me.nick : '';
  return siteHere() + '?reto=' + encodeURIComponent([m, cityNum.toString(36), nightStart ? 1 : 0, Math.round(state.score).toString(36), isParody(monKind) ? '' : monKind, more, nick, SOR_IDS.indexOf(HX.ev.id)].join('.'));   // the last one: the surprise that came (sorpresas.js)
}
function retoText() { // what goes with it
  return t('Hice ', 'I scored ') + shareNum(state.score) + t(' puntos en ', ' points in ') + shareCity() + (isParody(monKind) ? '' : t(' con ', ' as ') + shareMon(monKind)) + t('. ¿Me superas?', '. Can you beat me?');
}
async function retoSend() { // the phone's own share sheet; where there is none, the link is copied. Only text: with a picture some apps drop the link
  const text = retoText(), url = retoLink(); cuenta('reto_manda');
  if (APP) { appShare({ text, url }); return ''; }
  if (navigator.share) { try { await navigator.share({ text, url }); } catch (e) { /* closed without sending */ } return ''; }
  try { await navigator.clipboard.writeText(text + ' ' + url); return t('Reto copiado: pégaselo a tu amigo.', 'Challenge copied: paste it to your friend.'); } catch (e) { return url; }
}

// ---- opening one ----------------------------------------------------------------------------------------------------
function retoRead(s) {
  const p = String(s || '').slice(0, 90).split('.'), num = (x, lo, hi) => { const n = /^[0-9a-z]{1,8}$/.test(x || '') ? parseInt(x, 36) : NaN; return n >= lo && n <= hi ? n : 0; };
  const m = Object.prototype.hasOwnProperty.call(RETO_MODE, p[0]) ? RETO_MODE[p[0]] : '', city = num(p[1], 1, 99999), score = num(p[3], 1, 9999999);
  if (!m || !city || !score) return null;
  const o = { mode: m, city, night: p[2] === '1', score, kind: MON_ORDER.includes(p[4]) && !isParody(p[4]) ? p[4] : '', name: /^[A-ZÑ0-9]{3,12}$/.test(p[6] || '') ? p[6] : '', day: 0, camp: null, rule: '', card: /^[0-7]$/.test(p[7] || '') ? SOR_IDS[Number(p[7])] : '' };
  if (m === 'daily') { o.day = num(p[5], 20200101, 21000101); if (o.day !== today() || city !== dailyNum(o.day)) { o.mode = 'time'; o.rule = o.day ? reglaDe(o.day) : ''; } }   // another day's challenge: the same city and that day's rule (reglas.js), against the clock
  if (m === 'time' && /^r[0-7]$/.test(p[5] || '')) o.rule = REGLA_TURNO[Number(p[5][1])];
  if (m === 'campaign') {
    const g = /^([0-9])([a-z]{0,12})$/.exec(p[5] || ''); if (!g || Number(g[1]) >= CAMP_LEVELS.length) return null;
    const perks = [...new Set([...g[2]].map(c => (PERKS[RETO_PERK.indexOf(c)] || {}).id).filter(Boolean))].slice(0, Number(g[1]));   // a level can't have more powers than levels before it
    o.camp = { lvl: Number(g[1]), perks, wins: 0, best: 0, total: 0 };
  }
  return o;
}
function retoOpen(o) { // the home takes the challenge's mode and city; JUGAR starts it
  Object.assign(RETO, o, { on: false, beat: false, prev: RETO.prev || { mode, city: ownCity, night: nightStart } });
  mode = o.mode; if (mode !== 'campaign') { cityNum = o.city; nightStart = o.night; }
  RETO.on = true; reset();
}
function retoOff() { // back to the player's own mode and city
  if (!RETO.on) return;
  RETO.on = false; RETO.camp = null;
  const p = RETO.prev; RETO.prev = null; try { sessionStorage.removeItem('aplasta-ciudad-reto'); } catch (e) { /* no storage */ }
  if (!p || twoP() || NET.on) return;
  mode = p.mode; ownCity = cityNum = p.city; nightStart = p.night; reset();
}
function retoBoot() { // index.html: ?reto=… (kept for this tab, so a reload doesn't lose it)
  let s = NET_Q.get('reto');
  if (s) { try { history.replaceState(null, '', location.pathname); } catch (e) { /* keep the address */ } cuenta('reto_abre'); }
  else if (!MANUAL && !NET.on) try { s = sessionStorage.getItem('aplasta-ciudad-reto'); } catch (e) { /* no storage */ }
  const o = s && !NET.on && retoRead(s); if (!o) return;
  try { sessionStorage.setItem('aplasta-ciudad-reto', s); } catch (e) { /* no storage */ }
  retoOpen(o);
}

// ---- during the round and at its end ----------------------------------------------------------------------------------
function retoStep() { // game.js, every step: the moment it is beaten
  if (!retoLive() || RETO.beat || state.score <= RETO.score) return;
  RETO.beat = true; showBanner('¡SUPERASTE EL RETO!', 2.4, '#58e05a'); sfx('ready'); rumble(0.5, 120);
}
function retoWho() { return RETO.name || t('tu amigo', 'your friend'); }
function retoHome() { return t('Supera a ' + (RETO.name || 'tu amigo') + ': ', 'Beat ' + retoWho() + ': ') + shareNum(RETO.score) + t(' puntos', ' points'); }
function retoEndLine() { // [text, won]
  if (!retoLive()) return null;
  const d = Math.round(state.score) - RETO.score;
  return d > 0 ? [t('¡Superaste a ' + (RETO.name || 'tu amigo') + ' por ', 'You beat ' + retoWho() + ' by ') + shareNum(d) + t(' puntos!', ' points!'), true]
    : [t('Te faltaron ', 'You were ') + shareNum(1 - d) + t(' puntos para superar a ' + (RETO.name || 'tu amigo') + '.', ' points short of beating ' + retoWho() + '.'), false];
}
