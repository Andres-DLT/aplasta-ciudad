'use strict';
// Slow motion when the destruction is massive: several buildings down at once, a great mass of blocks in a moment,
// a monument or the port's tower falling. Time slows to a third for a second and a half of real time, black bars
// close in from the top and the bottom, the camera narrows on the collapse and the sound goes muffled. The player
// keeps control the whole time (a key pressed waits for the next step, never lost), and AJUSTES can turn it off.
// Online (net.js) the two phones must run the same steps at the same pace, so there time never slows; the moment is
// still kept. Each moment is kept as a few small frames, the biggest of the round, for the share card and clip
// (share.js).

const SLOW_KEY = 'aplasta-ciudad-lenta';
const SLOW = {
  on: true,          // AJUSTES: slow motion on big collapses
  st: null,          // the round these counters belong to (a new state object is a new round)
  hist: [],          // the last 1.5 s of steps: [time, weight down, buildings down, x, z]
  lastD: 0, seen: null, cool: 0,
  r: 0, dur: 0, k: 0, vis: false,   // real seconds left, the length, how deep it is now (0..1), whether time slows
  x: 0, z: 0, label: '', mag: 0, n: 0,
  cap: null,         // the moment being kept: { mag, label, frames, t, last }
  best: null,        // the biggest moment of the round
  sets: [[], []],    // two sets of small canvases, reused: one being written, one kept
  endShot: null, endT: 0, lp: null,
};
try { SLOW.on = localStorage.getItem(SLOW_KEY) !== '0'; } catch (e) { /* no storage */ }
function setSlowOn(on) { SLOW.on = !!on; if (!on) SLOW.r = 0; try { localStorage.setItem(SLOW_KEY, on ? '1' : '0'); } catch (e) { /* no storage */ } }
const SLOW_MIN = 0.3, SLOW_LEN = 1.9, SLOW_FPS = 12, SLOW_FRAMES = 24, SLOW_W = 480;

// ---- each step of play: what came down, and whether it was massive ------------------------------------------------
function slowNew() {
  SLOW.st = state; SLOW.hist.length = 0; SLOW.lastD = G.destroyed; SLOW.cool = 0; SLOW.r = 0; SLOW.k = 0;
  SLOW.seen = new Set(); for (const b of CITY.buildings) if (b.done || (b.mon && b.said)) SLOW.seen.add(b);
  SLOW.best = null; SLOW.cap = null; SLOW.endShot = null; SLOW.endT = 0; SLOW.n = 0;
}
function slowStep() { try { slowStep0(); } catch (e) { SLOW.r = 0; } }   // never in the way of the game
function slowStep0() {
  if (scene !== 'play' || !state) return;
  if (SLOW.st !== state) slowNew();
  const now = state.t, d = Math.max(0, G.destroyed - SLOW.lastD);
  SLOW.lastD = G.destroyed;
  let nb = 0, mon = null, sx = 0, sz = 0, sw = 0;
  if (d > 0 || SLOW.hist.length) {
    for (const b of CITY.buildings) {
      if (SLOW.seen.has(b)) continue;
      const fell = b.done, top = b.mon && b.said;
      if (!fell && !top) continue;
      SLOW.seen.add(b);
      if (b.main || top) mon = b;
      nb++; sx += b.cx * b.total; sz += b.cz * b.total; sw += b.total;
    }
  }
  if (d > 0 || nb) SLOW.hist.push([now, d, nb, sw ? sx / sw : M.x, sw ? sz / sw : M.z, sw || d]);
  while (SLOW.hist.length && now - SLOW.hist[0][0] > 1.5) SLOW.hist.shift();
  SLOW.cool -= STEP;
  if (state.ending || now < 2 || (SLOW.cool > 0 && !mon)) return;
  let D = 0, B = 0, X = 0, Z = 0, W = 0;
  for (const h of SLOW.hist) { if (now - h[0] <= 1.2) D += h[1]; B += h[2]; X += h[3] * h[5]; Z += h[4] * h[5]; W += h[5]; }
  const mag = D / 35 + B + (mon ? 4 : 0);
  if (mag < (HX.titan > 0 || HX.fin > 0 ? 10 : 3.2)) return;   // in Titan mode and the last stretch (emocion.js) everything falls: only the biggest moments
  if (SLOW.r > 0 && mag <= SLOW.mag + 1.5) return;   // already slow: only a much bigger one takes over
  const name = mon ? tr((mon.name || 'LA TORRE DEL PUERTO').toUpperCase()) : '';
  slowStart(mag, mon ? '¡' + name + '!' : B >= 2 ? t('¡' + B + ' EDIFICIOS!', B + ' BUILDINGS!') : t('¡DESTROZO MASIVO!', 'MASSIVE DESTRUCTION!'), W ? X / W : M.x, W ? Z / W : M.z);
  SLOW.hist.length = 0; SLOW.cool = 6;
}
function slowStart(mag, label, x, z) {
  const extend = SLOW.r > 0;
  SLOW.mag = mag; SLOW.label = label; SLOW.x = x; SLOW.z = z; SLOW.n++;
  SLOW.vis = SLOW.on && !NET.lock;
  SLOW.dur = SLOW_LEN + Math.min(0.5, (mag - 3.2) * 0.06);
  SLOW.r = extend ? Math.max(SLOW.r, SLOW.dur * 0.6) : SLOW.dur;
  if (SLOW.vis) { slowSound(true); rumble(0.6, 260); }
  slowKeep(mag, label);
}
// the loop (index.html) asks how fast time runs this frame; fdt: the frame's real seconds
function slowScale(fdt) {
  if (SLOW.r <= 0) { SLOW.k = 0; return 1; }
  if (scene !== 'play') { SLOW.r = 0; SLOW.k = 0; slowSound(false); return 1; }
  SLOW.r -= fdt;
  const p = 1 - SLOW.r / SLOW.dur;
  let k = p < 0.08 ? p / 0.08 : p < 0.7 ? 1 : Math.max(0, 1 - (p - 0.7) / 0.3);
  k = k * k * (3 - 2 * k);
  if (SLOW.r <= 0) { k = 0; slowSound(false); }
  else if (p >= 0.7 && !SLOW.out) { SLOW.out = true; slowSound(false); }
  if (p < 0.7) SLOW.out = false;
  SLOW.k = SLOW.vis ? k : 0;
  return 1 - (1 - SLOW_MIN) * SLOW.k;
}

// ---- the sound: muffled while it lasts (a low-pass in front of the limiter, put in the first time) -------------------
function slowSound(on) {
  if (typeof audio === 'undefined' || !audio || !audio.ac) return;
  const ac = audio.ac;
  try {
    if (!SLOW.lp) {
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 20000; lp.Q.value = 0.9;
      audio.master.disconnect();
      audio.master.connect(lp);
      lp.connect(audio.final && audio.final !== audio.master ? audio.final : ac.destination);
      SLOW.lp = lp;
    }
    const f = SLOW.lp.frequency, t0 = ac.currentTime;
    f.cancelScheduledValues(t0); f.setValueAtTime(f.value, t0);
    if (on) { f.exponentialRampToValueAtTime(650, t0 + 0.18); sfx('boom', 0.7); duckMusic(0.6, 1.8); }
    else f.exponentialRampToValueAtTime(20000, t0 + 0.45);
  } catch (e) { /* the sound stays as it was */ }
}

// ---- the picture: the camera closes in (game.js placeCamera), bars, a warm edge and the words -----------------------
function slowZoom() { return PL.n > 1 ? 0 : SLOW.k * 0.17; }   // how much narrower the view gets
function slowLook(p) {   // the camera's aim drifts a little toward the collapse
  if (!SLOW.k || PL.n > 1) return p;
  const a = SLOW.k * 0.3;
  return [p[0] + (SLOW.x - p[0]) * a, p[1] + (4 - p[1]) * a * 0.5, p[2] + (SLOW.z - p[2]) * a];
}
function slowDraw(g) {
  const k = SLOW.k; if (k <= 0.01) return;
  const bh = Math.round(16 * k), L = -SAFE_L, Wd = VIEWW;
  g.save();
  const v = g.createRadialGradient(L + Wd / 2, RH / 2, RH * 0.35, L + Wd / 2, RH / 2, Wd * 0.62);
  v.addColorStop(0, 'rgba(255,170,90,0)'); v.addColorStop(1, 'rgba(120,40,10,' + (0.32 * k) + ')');
  g.fillStyle = v; g.fillRect(L, 0, Wd, RH);
  g.fillStyle = 'rgba(12,7,5,0.94)';
  g.fillRect(L, 0, Wd, bh); g.fillRect(L, RH - bh, Wd, bh);
  g.restore();
}
function slowDrawText(g) {   // over the HUD: the words, in the lower third
  const k = SLOW.k; if (k <= 0.6) return;
  g.save(); g.globalAlpha = Math.min(1, (k - 0.6) / 0.3);
  textFx(g, SLOW.label, RW / 2, RH - 62, FX.gold, { scale: 2, align: 'center' });
  text5(g, t('CÁMARA LENTA', 'SLOW MOTION'), RW / 2, RH - 42, COL.white, { align: 'center' });
  g.restore();
}

// ---- keeping the moment: small frames of the game's picture, the biggest moment of the round -------------------------
function slowKeep(mag, label) {
  if (!renderer) return;
  if (SLOW.cap && SLOW.cap.mag >= mag) return;
  if (!SLOW.cap && SLOW.best && SLOW.best.mag >= mag) return;
  const set = SLOW.sets[0] === (SLOW.best && SLOW.best.frames) ? SLOW.sets[1] : SLOW.sets[0];
  let half = -1;   // a split screen (two players on one screen): the half of the player nearer the collapse
  if (PL.n > 1 && !(NET.on && NET.L) && PL.list.length > 1) { const d = p => Math.hypot(p.M.x - SLOW.x, p.M.z - SLOW.z); half = d(PL.list[0]) <= d(PL.list[1]) ? 0 : 1; }
  SLOW.cap = { mag, label, frames: set, n: 0, t: 0, last: -1, half };
}
function slowGrab(dst, half) {   // the game's canvas (kept between frames) into a small one; half: one side of a split screen
  let cw = canvas.width, sx = 0; const ch = canvas.height; if (!cw || !ch) return false;
  if (half >= 0) { cw = Math.floor(cw / 2); sx = half * cw; }
  const w = SLOW_W, h = Math.round(Math.min(300, w * ch / cw));
  if (dst.width !== w || dst.height !== h) { dst.width = w; dst.height = h; }
  const c = dst.getContext('2d');
  const sh = Math.min(ch, cw * h / w), sy = (ch - sh) / 2;   // a very wide picture: the middle of it
  if (renderer.present) renderer.present();   // webgpu.js: the frame onto the canvas before it is read
  try { c.drawImage(canvas, sx, sy, cw, sh, 0, 0, w, h); return true; } catch (e) { return false; }
}
// after each drawing of play (index.html)
function slowAfterDraw(fdt) { try { slowAfterDraw0(fdt); } catch (e) { SLOW.cap = null; } }
function slowAfterDraw0(fdt) {
  const cap = SLOW.cap;
  if (cap) {
    cap.t += fdt;
    const want = Math.floor(cap.t * SLOW_FPS);
    if (want > cap.last && cap.n < SLOW_FRAMES) {
      cap.last = want;
      if (!cap.frames[cap.n]) cap.frames[cap.n] = document.createElement('canvas');
      if (slowGrab(cap.frames[cap.n], cap.half)) cap.n++;
    }
    if (cap.n >= SLOW_FRAMES || cap.t > SLOW_FRAMES / SLOW_FPS + 0.3) {
      if (cap.n >= 4 && (!SLOW.best || cap.mag >= SLOW.best.mag)) SLOW.best = cap;
      SLOW.cap = null;
    }
  }
  if (state && state.ending && !SLOW.endShot) {   // the end of the round: one still, as the camera turns round the monster
    SLOW.endT += fdt;
    if (SLOW.endT > 0.7) { const c = document.createElement('canvas'); if (slowGrab(c)) SLOW.endShot = c; else SLOW.endShot = false; }
  }
}
// the moment for the share card: the biggest one, else the end of the round
function slowMoment() {
  const b = SLOW.best || (SLOW.cap && SLOW.cap.n >= 4 ? SLOW.cap : null);
  return { frames: b ? b.frames.slice(0, b.n) : [], label: b ? b.label : '', end: SLOW.endShot || null };
}
