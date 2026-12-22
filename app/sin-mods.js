'use strict';
// The app goes without the parody characters: copiar.js puts this file in place of mods.js. The web game keeps them.
const PARODY_ORDER = [], MODS = { on: false }, MODS_WORDS = [], MODS_INFO = '';
function isParody() { return false; }
function setMods() { /* none here */ }
function modsProper(s) { return s; }
function modsJet() { /* none here */ }
try { localStorage.removeItem('aplasta-ciudad-mods'); } catch (e) { /* no storage */ }
