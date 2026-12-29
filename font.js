'use strict';
// A 5x7 pixel font drawn in code (no font files), so every word on screen keeps the PS1 look at any
// size and on any machine. Lower case is drawn as capitals; the Spanish accents are drawn above.

const GLYPH_SRC = {
  A: '01110 10001 10001 11111 10001 10001 10001', B: '11110 10001 10001 11110 10001 10001 11110',
  C: '01110 10001 10000 10000 10000 10001 01110', D: '11110 10001 10001 10001 10001 10001 11110',
  E: '11111 10000 10000 11110 10000 10000 11111', F: '11111 10000 10000 11110 10000 10000 10000',
  G: '01110 10001 10000 10111 10001 10001 01111', H: '10001 10001 10001 11111 10001 10001 10001',
  I: '01110 00100 00100 00100 00100 00100 01110', J: '00111 00010 00010 00010 00010 10010 01100',
  K: '10001 10010 10100 11000 10100 10010 10001', L: '10000 10000 10000 10000 10000 10000 11111',
  M: '10001 11011 10101 10101 10001 10001 10001', N: '10001 11001 10101 10011 10001 10001 10001',
  O: '01110 10001 10001 10001 10001 10001 01110', P: '11110 10001 10001 11110 10000 10000 10000',
  Q: '01110 10001 10001 10001 10101 10010 01101', R: '11110 10001 10001 11110 10100 10010 10001',
  S: '01111 10000 10000 01110 00001 00001 11110', T: '11111 00100 00100 00100 00100 00100 00100',
  U: '10001 10001 10001 10001 10001 10001 01110', V: '10001 10001 10001 10001 10001 01010 00100',
  W: '10001 10001 10001 10101 10101 11011 10001', X: '10001 10001 01010 00100 01010 10001 10001',
  Y: '10001 10001 01010 00100 00100 00100 00100', Z: '11111 00001 00010 00100 01000 10000 11111',
  0: '01110 10001 10011 10101 11001 10001 01110', 1: '00100 01100 00100 00100 00100 00100 01110',
  2: '01110 10001 00001 00010 00100 01000 11111', 3: '11110 00001 00001 01110 00001 00001 11110',
  4: '00010 00110 01010 10010 11111 00010 00010', 5: '11111 10000 11110 00001 00001 10001 01110',
  6: '00110 01000 10000 11110 10001 10001 01110', 7: '11111 00001 00010 00100 01000 01000 01000',
  8: '01110 10001 10001 01110 10001 10001 01110', 9: '01110 10001 10001 01111 00001 00010 01100',
  '.': '00000 00000 00000 00000 00000 01100 01100', ',': '00000 00000 00000 00000 01100 00100 01000',
  ':': '00000 01100 01100 00000 01100 01100 00000', ';': '00000 01100 01100 00000 01100 00100 01000',
  '!': '00100 00100 00100 00100 00100 00000 00100', '?': '01110 10001 00001 00010 00100 00000 00100',
  '-': '00000 00000 00000 11111 00000 00000 00000', '+': '00000 00100 00100 11111 00100 00100 00000',
  '%': '11001 11010 00010 00100 01000 01011 10011', '/': '00001 00001 00010 00100 01000 10000 10000',
  '(': '00010 00100 01000 01000 01000 00100 00010', ')': '01000 00100 00010 00010 00010 00100 01000',
  "'": '00100 00100 01000 00000 00000 00000 00000', '"': '01010 01010 01010 00000 00000 00000 00000',
  '·': '00000 00000 00100 00000 00000 00000 00000', '¡': '00100 00000 00100 00100 00100 00100 00100',
  '¿': '00100 00000 00100 01000 10000 10001 01110', '>': '10000 01000 00100 00010 00100 01000 10000',
  '<': '00001 00010 00100 01000 00100 00010 00001', '←': '00000 00100 01000 11111 01000 00100 00000', '→': '00000 00100 00010 11111 00010 00100 00000', '↑': '00100 01110 10101 00100 00100 00100 00000', '↓': '00000 00100 00100 00100 10101 01110 00100', '=': '00000 00000 11111 00000 11111 00000 00000',
  '_': '00000 00000 00000 00000 00000 00000 11111', '*': '00000 10101 01110 11111 01110 10101 00000',
  ' ': '00000 00000 00000 00000 00000 00000 00000',
};
const GLYPHS = {};
for (const k in GLYPH_SRC) GLYPHS[k] = GLYPH_SRC[k].split(' ');
// accented capitals: the base letter and the marks (x, y above the glyph's top row)
const ACCENT = {
  'Á': ['A', [[3, -2], [2, -1]]], 'É': ['E', [[3, -2], [2, -1]]], 'Í': ['I', [[3, -2], [2, -1]]],
  'Ó': ['O', [[3, -2], [2, -1]]], 'Ú': ['U', [[3, -2], [2, -1]]], 'Ü': ['U', [[1, -2], [3, -2]]],
  'Ñ': ['N', [[1, -1], [2, -2], [3, -2], [4, -1]]],
};

const glyphCache = new Map();
function glyphCanvas(ch, color) {
  const key = ch + color;
  let c = glyphCache.get(key);
  if (c) return c;
  c = document.createElement('canvas'); c.width = 5; c.height = 9;
  const g = c.getContext('2d'); g.fillStyle = color;
  const acc = ACCENT[ch];
  const rows = GLYPHS[acc ? acc[0] : ch] || GLYPHS['?'];
  for (let y = 0; y < 7; y++) for (let x = 0; x < 5; x++) if (rows[y][x] === '1') g.fillRect(x, y + 2, 1, 1);
  if (acc) acc[1].forEach(p => g.fillRect(p[0], p[1] + 2, 1, 1));
  glyphCache.set(key, c);
  return c;
}
function textW(s, sc) { s = String(s); return Math.max(0, s.length * 6 - 1) * (sc || 1); }
function drawRun(g, s, x, y, color, sc) {
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch !== ' ') g.drawImage(glyphCanvas(ch, color), x + i * 6 * sc, y - 2 * sc, 5 * sc, 9 * sc);
  }
}
// o: {scale, align: left|center|right, shadow: false, shadowColor}
function text5(g, s, x, y, color, o) {
  o = o || {};
  const sc = o.scale || 1;
  s = String(s).toUpperCase();
  const w = textW(s, sc);
  x = Math.round(x); y = Math.round(y);
  if (o.align === 'center') x -= Math.floor(w / 2); else if (o.align === 'right') x -= w;
  if (o.shadow !== false) drawRun(g, s, x + sc, y + sc, o.shadowColor || '#000', sc);
  drawRun(g, s, x, y, color, sc);
}
function box5(g, x, y, w, h, fill, border) {
  if (border) { g.fillStyle = border; g.fillRect(x, y, w, h); g.fillStyle = fill; g.fillRect(x + 1, y + 1, w - 2, h - 2); }
  else { g.fillStyle = fill; g.fillRect(x, y, w, h); }
}
function bar5(g, x, y, w, h, frac, fill, back, border) {
  frac = Math.max(0, Math.min(1, frac));
  box5(g, x, y, w, h, back || '#222', border || '#000');
  const iw = Math.round((w - 2) * frac);
  if (iw > 0) {
    g.fillStyle = fill; g.fillRect(x + 1, y + 1, iw, h - 2);
    if (h >= 5) { // a lit top row and a shaded bottom row, so the bar reads as a tube
      g.fillStyle = 'rgba(255,255,255,0.38)'; g.fillRect(x + 1, y + 1, iw, 1);
      g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(x + 1, y + h - 2, iw, 1);
    }
  }
  if (h >= 6) { g.fillStyle = 'rgba(0,0,0,0.35)'; for (let t = x + 9; t < x + w - 2; t += 8) g.fillRect(t, y + 1, 1, h - 2); }
}

// ---- dressed-up text and panels for the HUD -------------------------------------------------------------
// textFx: pixel text with a dark outline, a drop shadow and colour bands down the letters (a PS1 title look).
const fxCache = new Map();
function fxRun(s, color, sc, w, h, pad) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  drawRun(c.getContext('2d'), s, pad, pad + 2 * sc, color, sc);
  return c;
}
function textFx(g, s, x, y, bands, o) {
  o = o || {};
  const sc = o.scale || 1, out = o.outline || '#1a0610', sh = o.shadow || '#000000';
  s = String(s).toUpperCase();
  const tw = textW(s, sc), pad = 2 * sc;
  const key = s + '|' + bands.join(',') + '|' + sc + '|' + out + '|' + sh;
  let c = fxCache.get(key);
  if (!c) {
    if (fxCache.size > 240) fxCache.clear();
    const W2 = tw + pad * 2 + sc, H2 = 9 * sc + pad * 2 + 2 * sc;
    const fill = fxRun(s, '#fff', sc, W2, H2, pad), fg = fill.getContext('2d');
    fg.globalCompositeOperation = 'source-atop';
    for (let r = -2; r < 7; r++) { // the letter body is rows 0..6; accents sit above in the first band
      fg.fillStyle = bands[Math.min(bands.length - 1, Math.floor(Math.max(0, r) * bands.length / 7))];
      fg.fillRect(0, pad + (r + 2) * sc, W2, sc);
    }
    const ol = fxRun(s, out, sc, W2, H2, pad), shd = fxRun(s, sh, sc, W2, H2, pad);
    c = document.createElement('canvas'); c.width = W2; c.height = H2;
    const cg = c.getContext('2d');
    cg.globalAlpha = 0.7; cg.drawImage(shd, sc, 2 * sc); cg.globalAlpha = 1;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) cg.drawImage(ol, dx * sc, dy * sc);
    cg.drawImage(fill, 0, 0);
    fxCache.set(key, c);
  }
  x = Math.round(x); y = Math.round(y);
  if (o.align === 'center') x -= Math.floor(tw / 2); else if (o.align === 'right') x -= tw;
  g.drawImage(c, x - pad, y - 2 * sc - pad);
}
// panel5: a dark glass panel with a bevel: a warm lit top edge and a black frame
function panel5(g, x, y, w, h, o) {
  o = o || {};
  g.fillStyle = '#05020a'; g.fillRect(x, y, w, h);
  g.fillStyle = o.fill || 'rgba(26,12,40,0.86)'; g.fillRect(x + 1, y + 1, w - 2, h - 2);
  g.fillStyle = o.edge || 'rgba(255,170,90,0.55)'; g.fillRect(x + 1, y + 1, w - 2, 1);
  g.fillStyle = 'rgba(255,170,90,0.18)'; g.fillRect(x + 1, y + 2, 1, h - 3);
  g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(x + 1, y + h - 2, w - 2, 1);
}
// key5: a key cap drawn around a key's name, right-aligned at xr
function key5(g, label, xr, y, color) {
  label = String(label).toUpperCase();
  const w = textW(label) + 6, x = xr - w;
  g.fillStyle = '#05020a'; g.fillRect(x, y - 3, w, 12);
  g.fillStyle = '#3a2650'; g.fillRect(x + 1, y - 2, w - 2, 10);
  g.fillStyle = '#5e4580'; g.fillRect(x + 1, y - 2, w - 2, 1);
  g.fillStyle = '#1c1028'; g.fillRect(x + 1, y + 7, w - 2, 1);
  text5(g, label, x + 3, y - 1, color || '#ffd34a', { shadow: false });
  return x;
}
