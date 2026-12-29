'use strict';
// The colours of the paper and the ink: five palettes, each by day and at night (AJUSTES · COLORES and
// MODO NOCHE). One table feeds both halves of the look: the CSS variables of the menus and buttons drawn in
// HTML (ui.js, pads.js, menu.js) and the ink, paper and washes the painted HUD draws with (paint-ui.js).
// The choice is kept on this device. Only the watercolour style changes; the PS1 style keeps its own colours.

const PALETTES = {
  // ink, the second ink, the accent (titles and focus), the warm one (values, gold), the button's two washes and
  // its ink, the paper, the page around the picture; by day and at night
  sol: {
    name: ['ATARDECER', 'SUNSET'],
    day: { ink: '#33261c', ink2: '#6f604f', acc: '#c4531c', gold: '#8a4e0c', sun: '#e9a23b', red: '#a82a22', green: '#3d7330',
      b1: '#ecb35e', b2: '#dc9536', bl: '#6e3a08', bi: '#3b1a04', paper: [236, 226, 206], card: '#f0e5cf', sel: '#ecd6ad', page: ['#e3d4b8', '#d6c3a2', '#c2aa82'] },
    night: { ink: '#e2d5c0', ink2: '#b3a690', acc: '#f08a4b', gold: '#f0b964', sun: '#f5b84a', red: '#ff6a4d', green: '#8fd07c',
      b1: '#f0b964', b2: '#d98a2a', bl: '#6e3a08', bi: '#2a1404', paper: [42, 35, 32], card: '#2f2724', sel: '#4a3a2a', page: ['#2b2320', '#1f1a18', '#141110'] },
  },
  mar: {
    name: ['BAHÍA', 'BAY'],
    day: { ink: '#1c2a40', ink2: '#566479', acc: '#1f7a8c', gold: '#2b5a8a', sun: '#e07a5f', red: '#c2413a', green: '#2f7a55',
      b1: '#6cc3cf', b2: '#2f97ab', bl: '#164e5c', bi: '#0b2c35', paper: [238, 242, 240], card: '#f3f6f4', sel: '#d6ebee', page: ['#e6eeee', '#d3e0e4', '#b7c9d2'] },
    night: { ink: '#e2ecf2', ink2: '#9fb2c2', acc: '#5fd0df', gold: '#8cc4f0', sun: '#ff9b7f', red: '#ff7a6e', green: '#7fd6a0',
      b1: '#6cc3cf', b2: '#2f97ab', bl: '#164e5c', bi: '#0b2c35', paper: [22, 32, 44], card: '#1a2633', sel: '#1f4652', page: ['#16202c', '#111924', '#0b1119'] },
  },
  selva: {
    name: ['SELVA', 'JUNGLE'],
    day: { ink: '#1e3022', ink2: '#5c6b57', acc: '#3f7d3a', gold: '#7a6a12', sun: '#d9a520', red: '#b2432c', green: '#3f7d3a',
      b1: '#e8c552', b2: '#cfa023', bl: '#5e4a05', bi: '#2f2502', paper: [240, 241, 226], card: '#f4f5e8', sel: '#e2ecc8', page: ['#ebeedb', '#dbe1c6', '#c1cba6'] },
    night: { ink: '#e8eedc', ink2: '#a9b49c', acc: '#8fd07c', gold: '#f0cf5a', sun: '#f0c040', red: '#ff7a5c', green: '#8fd07c',
      b1: '#e8c552', b2: '#cfa023', bl: '#5e4a05', bi: '#2f2502', paper: [26, 34, 26], card: '#1f2a1f', sel: '#3a4a22', page: ['#1a221a', '#141a14', '#0d120d'] },
  },
  lava: {
    name: ['LAVA', 'LAVA'],
    day: { ink: '#281e22', ink2: '#6b5a5e', acc: '#c0262d', gold: '#7a1f2b', sun: '#f08a24', red: '#c0262d', green: '#3d7330',
      b1: '#f26b4f', b2: '#d63c2f', bl: '#6b1210', bi: '#fff3ee', paper: [243, 233, 229], card: '#f7eeea', sel: '#f6d3c8', page: ['#f0e3de', '#e3cec6', '#cfb0a6'] },
    night: { ink: '#f6e6e2', ink2: '#c7a9a4', acc: '#ff5a4f', gold: '#ffb08a', sun: '#ffa040', red: '#ff5a4f', green: '#8fd07c',
      b1: '#f26b4f', b2: '#d63c2f', bl: '#6b1210', bi: '#fff3ee', paper: [36, 22, 24], card: '#2c1b1c', sel: '#5a2420', page: ['#261718', '#1c1112', '#120a0b'] },
  },
  lila: {
    name: ['LAVANDA', 'LAVENDER'],
    day: { ink: '#2c203e', ink2: '#6a5d7c', acc: '#9a3d8f', gold: '#5b3b8c', sun: '#e86f9a', red: '#c23a5d', green: '#3d7330',
      b1: '#c79be6', b2: '#9d6bd0', bl: '#3e2266', bi: '#1f0f36', paper: [242, 236, 244], card: '#f6f1f7', sel: '#e9d9f2', page: ['#efe7f1', '#e0d3e6', '#c8b6d2'] },
    night: { ink: '#f0e8f8', ink2: '#b8aac8', acc: '#e58ad8', gold: '#c7a6f5', sun: '#ff8fb6', red: '#ff6f8f', green: '#8fd07c',
      b1: '#c79be6', b2: '#9d6bd0', bl: '#3e2266', bi: '#1f0f36', paper: [32, 24, 42], card: '#251e32', sel: '#45305e', page: ['#201a2c', '#181322', '#100c17'] },
  },
};
const PAL_ORDER = ['sol', 'mar', 'selva', 'lava', 'lila'];
const THEME_KEY = 'aplasta-ciudad-colores';
const THEME = { pal: 'sol', night: false };
try { const t = JSON.parse(localStorage.getItem(THEME_KEY) || '{}'); if (PALETTES[t.pal]) THEME.pal = t.pal; } catch (e) { /* no storage */ }
THEME.night = true;   // the menus and the scoreboard start dark, every time (AJUSTES › Modo noche turns them light for the visit)

// what paint-ui.js draws with, refreshed by applyTheme()
const PAINT = {};
const hexRgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const mixRgb = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
function themeColors() { const p = PALETTES[THEME.pal] || PALETTES.sol; return THEME.night ? p.night : p.day; }
function applyTheme() {
  const c = themeColors(), ink = hexRgb(c.ink), pap = c.paper, night = THEME.night;
  Object.assign(PAINT, {
    night, ink: c.ink, ink2: c.ink2, acc: c.acc, gold: c.gold, red: c.red, green: c.green,
    paper: pap, wash: hexRgb(c.sel), inkRgb: ink,
    line: a => 'rgba(' + ink.join(',') + ',' + a + ')',
    barBack: 'rgba(' + mixRgb(pap, ink, 0.1).join(',') + ',0.92)',
    shadow: night ? 'rgba(0,0,0,0.35)' : 'rgba(70,48,30,0.18)',
    pool: night ? 'rgba(0,0,0,0.18)' : 'rgba(190,150,100,0.10)',
    halo: 'rgba(' + pap.join(',') + ',0.95)',
    preview: parseInt(mixRgb(pap, ink, 0.07).map(v => v.toString(16).padStart(2, '0')).join(''), 16),
  });
  // the HUD's ink names (game.js COL and FX) become this palette's inks; the screens keep calling them by name
  if (typeof COL === 'object' && STYLE.ui === 'paint') {
    Object.assign(COL, { white: c.ink, yellow: c.gold, orange: c.acc, red: c.red, green: c.green, gray: c.ink2, dim: veil(0.55), night: veil(0.62) });
    Object.assign(FX, { fire: [c.sun, c.acc], gold: [c.gold, c.gold], white: [c.ink, c.ink], red: [c.red, c.red] });
  }
  // the HTML half: CSS variables on the page
  const r = document.documentElement.style, set = (k, v) => r.setProperty(k, v);
  set('--ink', c.ink); set('--ink2', c.ink2); set('--acc', c.acc); set('--gold', c.gold); set('--sun', c.sun); set('--red', c.red); set('--green', c.green);
  set('--inkr', ink.join(',')); set('--papr', pap.join(',')); set('--pap', 'rgb(' + pap.join(',') + ')');
  set('--card', c.card); set('--sel', c.sel); set('--b1', c.b1); set('--b2', c.b2); set('--bl', c.bl); set('--bi', c.bi);
  set('--page1', c.page[0]); set('--page2', c.page[1]); set('--page3', c.page[2]);
  document.documentElement.classList.toggle('night', night);
  document.documentElement.dataset.pal = THEME.pal;
  const tc = document.querySelector('meta[name="theme-color"]'); if (tc) tc.setAttribute('content', c.page[1]);
}
function setTheme(pal, night) {
  if (pal && PALETTES[pal]) THEME.pal = pal;
  if (night !== undefined) THEME.night = !!night;
  try { localStorage.setItem(THEME_KEY, JSON.stringify(THEME)); } catch (e) { /* no storage */ }
  applyTheme();
}
// the veil over the picture behind a menu: this palette's paper by day, its dark paper at night
veil = function (a) {
  if (STYLE.ui !== 'paint') return 'rgba(8,4,16,' + a + ')';
  const p = PAINT.paper || [242, 233, 214];
  return 'rgba(' + p.join(',') + ',' + (a * (PAINT.night ? 0.9 : 0.85)).toFixed(3) + ')';
};
applyTheme();
