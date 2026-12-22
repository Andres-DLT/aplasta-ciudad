'use strict';
// The daily challenge's streak: how many days in a row its round was played to the end, won or lost. A day counts once.
// It lives on this device, and the day is the device's own, the same that picks the challenge's city (index.html today()).

const RACHA_KEY = 'aplasta-ciudad-racha';
const RACHA = { d: 0, n: 0, best: 0, up: false };   // the last day that counted, how many in a row, the longest, and whether the round that just ended added one
try { const o = JSON.parse(localStorage.getItem(RACHA_KEY) || 'null'); if (o && o.d > 20200101 && o.n > 0) { RACHA.d = o.d | 0; RACHA.n = o.n | 0; RACHA.best = Math.max(o.n | 0, o.best | 0); } } catch (e) { /* no storage */ }
function dayBefore(d) { const x = new Date(Math.floor(d / 10000), Math.floor(d / 100) % 100 - 1, d % 100 - 1, 12); return x.getFullYear() * 10000 + (x.getMonth() + 1) * 100 + x.getDate(); }
function rachaDone() { return RACHA.d === today(); }
function rachaN() { return rachaDone() || RACHA.d === dayBefore(today()) ? RACHA.n : 0; }   // a day missed ends it
function rachaEnd(day) { // game.js: the round of that day's challenge ended
  RACHA.up = false;
  if (!(day > RACHA.d)) return;
  RACHA.n = RACHA.d === dayBefore(day) ? RACHA.n + 1 : 1; RACHA.d = day; RACHA.best = Math.max(RACHA.best, RACHA.n); RACHA.up = true;
  try { localStorage.setItem(RACHA_KEY, JSON.stringify({ d: RACHA.d, n: RACHA.n, best: RACHA.best })); } catch (e) { /* no storage */ }
  if (typeof cuenta === 'function' && [2, 3, 7, 14, 30, 100].includes(RACHA.n)) cuenta('racha_' + RACHA.n);
}
// the words: short, and the same everywhere
function rachaDays(n) { return n + (n === 1 ? t(' día', ' day') : t(' días', ' days')); }
function rachaText() { return t('Racha: ', 'Streak: ') + rachaDays(rachaN()); }
function rachaNudge() { return rachaN() > 0 && !rachaDone() && mode !== 'daily'; }   // ui.js: today's is still to play
function rachaEndLine() { return mode === 'daily' && PL.n <= 1 && rachaN() ? rachaText() + t('. Mañana hay otro reto.', '. A new one comes tomorrow.') : ''; }
