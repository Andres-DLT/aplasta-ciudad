'use strict';
// The painted HUD and menus for the watercolour style: hand-lettered words with a paper halo, panels of
// paper with ink edges and washes of colour in place of the PS1 pixel font and dark glass panels.
// It swaps the drawing helpers of font.js and the palette of game.js; every screen keeps its layout.
// Only loaded words: no layout here, so the same menus work with either look.

if (STYLE.ui === 'paint') {
  const P = {
    ink: '#33261c', paper: [244, 236, 220], wash: [236, 206, 160],
    body: '"Patrick Hand", "Comic Sans MS", "Chalkboard SE", cursive',
    title: '"Permanent Marker", "Patrick Hand", "Comic Sans MS", cursive',
  };
  // the fonts ship with the game (fonts/), so it still plays offline; until they load, a system hand stands in
  if (window.FontFace && document.fonts) {
    [['Patrick Hand', 'fonts/PatrickHand-Regular.ttf'], ['Permanent Marker', 'fonts/PermanentMarker-Regular.ttf']].forEach(([n, u]) => {
      const f = new FontFace(n, 'url(' + u + ')');
      f.load().then(ff => { document.fonts.add(ff); }).catch(() => { /* the fallback hand is fine */ });
    });
  }
  // the palette: the inks of the colours chosen in AJUSTES (theme.js), by day or at night
  applyTheme();
  // colours still written as PS1 hex in the screens, turned into this palette's inks
  const MAP = {};
  const mapNow = () => {
    const T = PAINT;
    MAP['#ffffff'] = MAP['#fff'] = MAP['#000'] = MAP['#000000'] = T.ink; MAP['#ffd34a'] = T.gold; MAP['#ff8a1e'] = T.acc; MAP['#ff4a3a'] = T.red;
    MAP['#58e05a'] = T.green; MAP['#a8aec0'] = T.ink2; MAP['#8ae8ff'] = MAP['#c8f4ff'] = T.night ? '#8cd0e8' : '#2a6f8c'; MAP['#5ab0ff'] = T.night ? '#8cb8f0' : '#2f5f9a';
  };
  mapNow();
  const applyTheme0 = applyTheme;
  applyTheme = function () { applyTheme0(); mapNow(); };
  const rgbOf = c => {
    if (typeof c !== 'string') return null;
    let m = c.match(/^#([0-9a-f]{6})$/i);
    if (m) { const n = parseInt(m[1], 16); return [n >> 16, (n >> 8) & 255, n & 255, 1]; }
    m = c.match(/^#([0-9a-f]{3})$/i);
    if (m) return [...m[1]].map(h => parseInt(h + h, 16)).concat(1);
    m = c.match(/^rgba?\(([^)]+)\)$/);
    if (m) { const v = m[1].split(',').map(Number); return [v[0], v[1], v[2], v.length > 3 ? v[3] : 1]; }
    return null;
  };
  const lum = v => (0.299 * v[0] + 0.587 * v[1] + 0.114 * v[2]) / 255;
  const ink = c => MAP[String(c).toLowerCase()] || c;
  // a fill for a panel or box: dark glass becomes paper, a warm highlight becomes a wash of ochre
  const paperize = (c, a0) => {
    const v = rgbOf(c);
    if (!v) return c;
    const a = Math.min(1, (a0 === undefined ? v[3] : a0));
    if (v[0] > 110 && v[1] < 80 && v[2] < 60) return 'rgba(' + PAINT.wash.join(',') + ',' + Math.max(0.9, a) + ')';
    if (lum(v) < 0.25) return 'rgba(' + PAINT.paper.join(',') + ',' + Math.min(0.95, a + 0.1) + ')';
    return c;
  };
  const halo = c => { const v = rgbOf(c); return v && lum(v) > 0.6 ? 'rgba(20,14,10,0.75)' : PAINT.halo; };
  const fontOf = (sc, title) => ((title ? 8.6 : 10.2) * sc).toFixed(2) + 'px ' + (title ? P.title : P.body);
  const mc = document.createElement('canvas').getContext('2d');

  // a rectangle whose edges wander a little, the same every frame
  const wob = (g, x, y, w, h, amp) => {
    amp = amp === undefined ? 0.7 : amp;
    const h0 = (x * 12.9898 + y * 78.233 + w * 3.17 + h * 1.31);
    const r = i => (Math.sin(h0 + i * 17.17) * 43758.5453 % 1) * amp;
    g.beginPath();
    const n = Math.max(2, Math.round(w / 14)), m = Math.max(2, Math.round(h / 14));
    g.moveTo(x + r(0), y + r(1));
    for (let i = 1; i <= n; i++) g.lineTo(x + w * i / n + r(i * 3), y + r(i * 3 + 1));
    for (let i = 1; i <= m; i++) g.lineTo(x + w + r(i * 5 + 40), y + h * i / m + r(i * 5 + 41));
    for (let i = 1; i <= n; i++) g.lineTo(x + w - w * i / n + r(i * 7 + 80), y + h + r(i * 7 + 81));
    for (let i = 1; i < m; i++) g.lineTo(x + r(i * 11 + 120), y + h - h * i / m + r(i * 11 + 121));
    g.closePath();
  };

  textW = function (s, sc, title) { mc.font = fontOf(sc || 1, title); return mc.measureText(String(s).toUpperCase()).width; };
  text5 = function (g, s, x, y, color, o) {
    o = o || {};
    const sc = o.scale || 1, c = ink(color);
    s = String(s).toUpperCase();
    g.save();
    g.font = fontOf(sc); g.textBaseline = 'alphabetic';
    g.textAlign = o.align === 'center' ? 'center' : o.align === 'right' ? 'right' : 'left';
    if (o.shadow !== false) { g.lineJoin = 'round'; g.lineWidth = 2.4 * Math.sqrt(sc); g.strokeStyle = halo(c); g.strokeText(s, x, y + 7 * sc); }
    g.fillStyle = c; g.fillText(s, x, y + 7 * sc);
    g.restore();
  };
  textFx = function (g, s, x, y, bands, o) {
    o = o || {};
    const sc = o.scale || 1;
    s = String(s).toUpperCase();
    g.save();
    g.font = fontOf(sc, true); g.textBaseline = 'alphabetic';
    g.textAlign = o.align === 'center' ? 'center' : o.align === 'right' ? 'right' : 'left';
    const by = y + 7.5 * sc;
    const b = (bands || FX.white).map(ink);
    const gr = g.createLinearGradient(0, y - sc, 0, by + sc);
    gr.addColorStop(0, b[0]); gr.addColorStop(1, b[b.length - 1]);
    g.lineJoin = 'round';
    g.lineWidth = 3.2 * Math.sqrt(sc); g.strokeStyle = PAINT.halo; g.strokeText(s, x, by);
    g.fillStyle = gr; g.fillText(s, x, by);
    g.globalAlpha = 0.35; g.lineWidth = 0.6; g.strokeStyle = PAINT.night ? 'rgba(0,0,0,0.6)' : PAINT.ink; g.strokeText(s, x, by);
    g.restore();
  };
  box5 = function (g, x, y, w, h, fill, border) {
    g.save();
    wob(g, x, y, w, h, Math.min(0.8, h * 0.08));
    g.fillStyle = paperize(fill); g.fill();
    if (border) { g.lineWidth = 0.7; g.strokeStyle = PAINT.line(0.8); g.stroke(); }
    g.restore();
  };
  bar5 = function (g, x, y, w, h, frac, fill, back, border) {
    frac = Math.max(0, Math.min(1, frac));
    g.save();
    wob(g, x, y, w, h, 0.4);
    g.fillStyle = PAINT.barBack; g.fill();
    const iw = (w - 2) * frac;
    if (iw > 0.5) {
      const c = ink(fill);
      wob(g, x + 1, y + 1, iw, h - 2, 0.35);
      g.fillStyle = c; g.globalAlpha = 0.85; g.fill();
      g.globalAlpha = 0.25; g.fillStyle = PAINT.halo; g.fillRect(x + 1, y + 1, iw, Math.max(1, (h - 2) * 0.35));
      g.globalAlpha = 1;
    }
    wob(g, x, y, w, h, 0.4);
    g.lineWidth = 0.7; g.strokeStyle = PAINT.line(0.85); g.stroke();
    g.restore();
  };
  panel5 = function (g, x, y, w, h, o) {
    o = o || {};
    g.save();
    wob(g, x + 1.5, y + 2, w, h, 0.9);
    g.fillStyle = PAINT.shadow; g.fill();                   // a soft shadow under the paper
    wob(g, x, y, w, h, 0.9);
    const f = o.fill ? paperize(o.fill) : 'rgba(' + PAINT.paper.join(',') + ',0.94)';
    g.fillStyle = f; g.fill();
    const gr = g.createLinearGradient(x, y, x + w * 0.3, y + h);   // a darker wash pooled along one side
    gr.addColorStop(0, PAINT.pool); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fill();
    g.lineWidth = o.edge === '#ffd34a' ? 1.3 : 0.75; g.strokeStyle = o.edge === '#ffd34a' ? PAINT.gold : PAINT.line(0.75); g.stroke();
    g.restore();
  };
  key5 = function (g, label, xr, y, color) {
    label = String(label).toUpperCase();
    const w = textW(label) + 6, x = xr - w;
    g.save();
    wob(g, x, y - 3, w, 12, 0.4);
    g.fillStyle = 'rgba(' + PAINT.paper.join(',') + ',0.95)'; g.fill();
    g.lineWidth = 0.7; g.strokeStyle = PAINT.line(0.85); g.stroke();
    g.restore();
    text5(g, label, x + 3, y - 1, color ? ink(color) : PAINT.gold, { shadow: false });
    return x;
  };
}
