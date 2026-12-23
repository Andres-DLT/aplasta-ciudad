'use strict';
// The daily challenge's streak: how many days in a row its round was played to the end, won or lost. A day counts once, and
// it forgives one missed day a week.
// It lives on this device, and the day is the device's own, the same that picks the challenge's city (index.html today()).

const RACHA_KEY = 'aplasta-ciudad-racha';
const RACHA = { d: 0, n: 0, best: 0, off: 0, up: false, saved: false };   // the last day that counted, how many in a row, the longest, the last day it forgave, and whether the round that just ended added one, or came after a day off
try { const o = JSON.parse(localStorage.getItem(RACHA_KEY) || 'null'); if (o && o.d > 20200101 && o.n > 0) { RACHA.d = o.d | 0; RACHA.n = o.n | 0; RACHA.best = Math.max(o.n | 0, o.best | 0); RACHA.off = o.off | 0; } } catch (e) { /* no storage */ }
function dayBefore(d) { const x = new Date(Math.floor(d / 10000), Math.floor(d / 100) % 100 - 1, d % 100 - 1, 12); return x.getFullYear() * 10000 + (x.getMonth() + 1) * 100 + x.getDate(); }
function rachaDone() { return RACHA.d === today(); }
// One day off a week: missing a single day doesn't end it, if it hasn't forgiven another in the seven days before
function rachaOff(day) { return RACHA.d === dayBefore(day) && (!RACHA.off || dayNum(day) - dayNum(RACHA.off) >= 7); }   // day: the one missed (reglas.js dayNum)
function rachaN() { const y = dayBefore(today()); return rachaDone() || RACHA.d === y || rachaOff(y) ? RACHA.n : 0; }
function rachaEnd(day) { // game.js: the round of that day's challenge ended
  RACHA.up = RACHA.saved = false;
  if (!(day > RACHA.d)) return;
  const y = dayBefore(day), off = rachaOff(y);
  RACHA.n = RACHA.d === y || off ? RACHA.n + 1 : 1; if (off) { RACHA.off = y; RACHA.saved = RACHA.n > 1; }
  RACHA.d = day; RACHA.best = Math.max(RACHA.best, RACHA.n); RACHA.up = true;
  try { localStorage.setItem(RACHA_KEY, JSON.stringify({ d: RACHA.d, n: RACHA.n, best: RACHA.best, off: RACHA.off })); } catch (e) { /* no storage */ }
  if (typeof cuenta === 'function' && [2, 3, 7, 14, 30, 100].includes(RACHA.n)) cuenta('racha_' + RACHA.n);
  if (RACHA.saved && typeof cuenta === 'function') cuenta('racha_perdona');
}
// the words: short, and the same everywhere
function rachaDays(n) { return n + (n === 1 ? t(' día', ' day') : t(' días', ' days')); }
function rachaText() { return t('Racha: ', 'Streak: ') + rachaDays(rachaN()); }
function rachaNudge() { return rachaN() > 0 && !rachaDone() && mode !== 'daily'; }   // ui.js: today's is still to play
function rachaEndLine() { return mode === 'daily' && PL.n <= 1 && rachaN() ? rachaText() + (RACHA.saved ? t(' (ayer fue tu día libre). ', ' (yesterday was your day off). ') : '. ') + reglaTomorrow() : ''; }   // reglas.js: what comes tomorrow
