'use strict';
// The noises of things: shots, the tank's cannon, rockets, cars crushed, horns, alarms, tyres, glass, concrete, whole buildings
// coming down, and the engines of what moves. Like the voices (voces.js), each one is built once out of noise and tones on that
// same thread, in layers, the way the real thing sounds: the crack, the body, what breaks, and the street answering back. A few
// of each kind, played a little higher or lower every time, so no two sound the same. Until they are ready, audio.js makes a
// simpler one on the spot.

const RZ_SR = 32000;
let _rzS = 987654321;
const rzR = () => { _rzS = (Math.imul(_rzS, 1664525) + 1013904223) | 0; return (_rzS >>> 8) / 16777216; }, rzIn = (a, b) => a + rzR() * (b - a);
const rzNew = (sec, st) => Array.from({ length: st ? 2 : 1 }, () => new Float32Array(Math.ceil(sec * RZ_SR)));

// ---- layers: each adds itself to the sound at a moment. d: how fast it dies away (seconds to a third) ----------------------------
// noise through a filter that may slide from f to g: 'l' keeps what is below, 'h' what is above, 'b' a band
function rzNoise(o, at, d, vol, kind, f, g, x) {
  x = x || {}; const sr = RZ_SR, i0 = Math.max(0, Math.floor(at * sr)), n = Math.min(o[0].length - i0, Math.floor((x.len || d * 6) * sr)), q = 1 / (x.q || (kind === 'b' ? 1.4 : 0.75)), atk = (x.atk || 0.0008) * sr;
  const fall = Math.exp(-1 / (d * sr)), hold = (x.hold || 0) * sr, slide = (x.glide || d * 2.5) * sr, up = g === undefined ? 0 : Math.log(g / f), k = kind === 'l' ? 0 : kind === 'h' ? 1 : 2;
  for (let c = 0; c < o.length; c++) {
    let lo = 0, bd = 0, w = 0, am = 1, e = vol * (o.length > 1 ? 1 + (c ? 1 : -1) * (x.pan || 0) : 1), s0 = (_rzS + c * 7919) | 0; const out = o[c];
    for (let i = 0; i < n; i++) {
      if ((i & 31) === 0) { w = 2 * Math.sin(Math.PI * Math.min(0.16, f * Math.exp(up * Math.min(1, i / slide)) / sr)); if (x.am) am = 1 - x.amd * (0.5 + 0.5 * Math.sin(6.2832 * x.am * i / sr)); }
      s0 = (Math.imul(s0, 1664525) + 1013904223) | 0; const s = (s0 >> 8) / 8388608;
      lo += w * bd; const hi = s - lo - q * bd; bd += w * hi;
      out[i0 + i] += (k === 0 ? lo : k === 1 ? hi : bd) * e * am * (i < atk ? i / atk : 1);
      if (i > hold) e *= fall;
    }
    _rzS = s0;
  }
}
function rzTone(o, at, d, vol, f, g, x) { // a tone that slides; x.w: 0 pure, 1 a horn's buzz
  x = x || {}; const sr = RZ_SR, i0 = Math.floor(at * sr), n = Math.min(o[0].length - i0, Math.floor((x.len || d * 7) * sr)), atk = (x.atk || 0.001) * sr, rel = (x.rel || 0) * sr; let ph = rzR();
  for (let i = 0; i < n; i++) {
    const t = i / sr, fr = f * Math.pow((g || f) / f, Math.min(1, t / (x.glide || d * 2.5))) * (1 + (x.vib || 0) * Math.sin(2 * Math.PI * (x.vf || 6) * t)); ph += fr / sr;
    const s = Math.sin(2 * Math.PI * ph), y = x.w ? Math.tanh(s * (1 + 5 * x.w)) * 0.7 + 0.3 * Math.sin(4 * Math.PI * ph) * x.w : s;
    const e = y * vol * Math.min(1, i / atk, rel ? (n - i) / rel : 1) * Math.exp(-Math.max(0, t - (x.hold || 0)) / d);
    for (const c of o) c[i0 + i] += e;
  }
}
function rzRing(o, at, d, vol, f, pan) { // struck metal: partials that don't line up, the high ones die first
  for (const [m, a] of [[1, 1], [1.51, 0.5], [2.76, 0.65], [4.07, 0.35], [5.4, 0.4], [8.93, 0.2]]) if (f * m < RZ_SR * 0.45) rzPing(o, at, d / Math.sqrt(m), vol * a, f * m * rzIn(0.985, 1.015), pan);
}
function rzPing(o, at, d, vol, f, pan) {
  const sr = RZ_SR, i0 = Math.floor(at * sr), n = Math.min(o[0].length - i0, Math.floor(d * 5 * sr)), r = Math.exp(-1 / (d * sr)), k = 2 * r * Math.cos(6.2832 * f / sr), p0 = rzR() * 6.28; if (n <= 0) return;
  for (let c = 0; c < o.length; c++) { const g = vol * (o.length > 1 ? 1 + (c ? 1 : -1) * (pan || 0) : 1), out = o[c]; let y1 = Math.sin(p0) * g, y2 = Math.sin(p0 - 6.2832 * f / sr) * g / r; for (let i = 0; i < n; i++) { const y = k * y1 - r * r * y2; y2 = y1; y1 = y; out[i0 + i] += i < 12 ? y * i / 12 : y; } }
}
function rzBits(o, at, len, many, vol, lo, hi, x) { // pieces falling: many short knocks, thick at first and then fewer
  x = x || {}; for (let k = 0; k < many; k++) { const u = Math.pow(rzR(), x.thin || 1.7), f = lo * Math.pow(hi / lo, rzR()); rzNoise(o, at + u * len, rzIn(0.006, x.d || 0.03), vol * rzIn(0.2, 1) * (1 - 0.7 * u), 'b', f, f * 0.7, { q: rzIn(1.5, 5), pan: rzIn(-0.8, 0.8) }); }
}
function rzShards(o, at, len, many, vol, d) { for (let k = 0; k < many; k++) { const u = Math.pow(rzR(), 1.6); rzPing(o, at + u * len, rzIn(0.012, d || 0.07), vol * rzIn(0.15, 0.7) * (1 - 0.5 * u), 2300 * Math.pow(4.4, rzR()), rzIn(-0.8, 0.8)); } }
function rzStreet(o, wet) { // the street answers: the walls give it back a few times, duller each time
  const sr = RZ_SR;
  for (let c = 0; c < o.length; c++) { const src = o[c].slice(), out = o[c]; for (const [ms, g, lp] of [[31, 0.5, 0.45], [53, 0.4, 0.36], [89, 0.34, 0.28], [137, 0.26, 0.2], [211, 0.19, 0.15], [307, 0.12, 0.11]]) { const d = Math.floor(ms * (c ? 1.07 : 1) / 1000 * sr); let y = 0; for (let i = d; i < out.length; i++) { y += (src[i - d] - y) * lp; out[i] += y * g * wet; } } }
}
function rzDone(o, drive) { // the same height for all, a soft ceiling, and no click at the end
  let top = 1e-6; for (const c of o) for (let i = 0; i < c.length; i++) top = Math.max(top, Math.abs(c[i]));
  const k = (drive || 1) / top, z = Math.tanh(drive || 1), r = Math.floor(0.03 * RZ_SR); for (const c of o) for (let i = 0; i < c.length; i++) c[i] = Math.tanh(c[i] * k) / z * 0.95 * Math.min(1, (c.length - i) / r);
  return o;
}

// ---- the sounds. [how many of each, how loud, how it is made] ----------------------------------------------------------------------
const RZ = {
  // the soldiers and their machines
  shot: [4, 1, () => { const o = rzNew(0.5); rzNoise(o, 0, 0.004, 2.2, 'h', 2400); rzNoise(o, 0.0005, 0.018, 2.4, 'b', rzIn(1000, 1500), 520, { q: 0.8 }); rzNoise(o, 0.004, 0.05, 0.5, 'b', 1700, 700, { q: 0.7 }); rzStreet(o, 0.45); rzTone(o, 0, 0.018, 0.7, rzIn(200, 250), 85); rzRing(o, 0.03, 0.012, 0.1, 2300); return rzDone(o, 2.2); }],
  shell: [3, 0.6, () => { const o = rzNew(1.9); rzNoise(o, 0, 0.005, 1.2, 'h', 1500); rzNoise(o, 0, 0.13, 1.5, 'l', 5200, 240, { glide: 0.3 }); rzTone(o, 0, 0.2, 1.5, 98, 33, { glide: 0.25 }); rzRing(o, 0.004, 0.13, 0.12, rzIn(300, 380)); rzNoise(o, 0.05, 0.4, 0.35, 'l', 420, 160); rzStreet(o, 0.9); return rzDone(o, 2.2); }],
  whistle: [2, 0.28, () => { const o = rzNew(1.1), f = rzIn(1700, 2100); rzTone(o, 0, 9, 0.5, f, f * 0.34, { len: 1.08, glide: 1.08, atk: 0.35, vib: 0.006, vf: 9, rel: 0.02 }); rzNoise(o, 0, 9, 0.8, 'b', f * 1.05, f * 0.36, { q: 9, len: 1.08, glide: 1.08, atk: 0.5 }); return rzDone(o, 1.2); }],
  rocket: [3, 0.6, () => { const o = rzNew(0.95); rzNoise(o, 0, 0.006, 0.8, 'h', 2000); rzNoise(o, 0, 0.17, 1.3, 'b', 480, 2400, { q: 0.8, atk: 0.03, glide: 0.4 }); rzNoise(o, 0, 0.14, 1, 'l', 320, 200); rzNoise(o, 0.05, 0.2, 0.5, 'h', 3000, 5200, { atk: 0.05, am: 46, amd: 0.6 }); rzStreet(o, 0.5); return rzDone(o, 1.7); }],
  whiz: [3, 0.34, () => { const o = rzNew(0.32), f = rzIn(2600, 3800); rzNoise(o, 0, 0.05, 1, 'b', f, f * 0.4, { q: 7, atk: 0.05, glide: 0.2 }); rzPing(o, 0.07, 0.05, 0.3, f * 0.8); return rzDone(o); }],
  // the street
  car: [4, 0.8, () => { const o = rzNew(1.35, 1); rzNoise(o, 0, 0.02, 1.4, 'l', 4200, 900); rzTone(o, 0, 0.055, 1.1, 135, 50); for (let k = 0; k < 6; k++) rzRing(o, rzIn(0, 0.16), rzIn(0.03, 0.1), rzIn(0.12, 0.3), rzIn(170, 620), rzIn(-0.5, 0.5)); rzBits(o, 0.01, 0.42, 34, 0.9, 500, 3200); rzNoise(o, 0.02, 0.02, 0.5, 'h', 4200); rzShards(o, 0.03, 0.6, 22, 0.34, 0.06); let at = 0.42, gap = 0.17; const h = rzIn(620, 980); while (gap > 0.022 && at < 1.2) { rzRing(o, at, 0.035, 0.1, h, 0.4); at += gap; gap *= 0.8; } rzStreet(o, 0.5); return rzDone(o, 2); }],
  alarm: [3, 0.3, i => { const o = rzNew(2.7), at = 0.1; if (i === 0) for (let k = 0; k < 8; k++) rzTone(o, at + k * 0.31, 9, 0.5, k % 2 ? 990 : 760, 0, { len: 0.29, w: 0.6, rel: 0.02 }); else if (i === 1) for (let k = 0; k < 5; k++) rzTone(o, at + k * 0.5, 9, 0.5, 620, 1500, { len: 0.46, glide: 0.44, w: 0.6, rel: 0.02 }); else for (let k = 0; k < 6; k++) { rzTone(o, at + k * 0.43, 9, 0.4, 440, 0, { len: 0.24, w: 0.9, rel: 0.02 }); rzTone(o, at + k * 0.43, 9, 0.4, 554, 0, { len: 0.24, w: 0.9, rel: 0.02 }); } rzStreet(o, 0.35); return rzDone(o); }],
  honk: [5, 0.22, i => { const o = rzNew(1.1), T = [[[415, 523], [0, 0.17], [0.24, 0.42]], [[196, 247], [0, 0.75]], [[480, 604], [0, 0.1], [0.16, 0.1], [0.32, 0.34]], [[370, 466], [0, 0.62]], [[690, 696], [0, 0.12], [0.19, 0.2]]][i]; for (const [at, len] of T.slice(1)) for (const f of T[0]) rzTone(o, at, 9, 0.5, f, 0, { len, w: 1, atk: 0.012, rel: 0.03 }); rzStreet(o, 0.55); return rzDone(o, 1.3); }],
  skid: [3, 0.42, () => { const o = rzNew(0.95), f = rzIn(1050, 1450); rzTone(o, 0, 0.35, 0.5, f, f * 0.72, { hold: 0.2, atk: 0.03, vib: 0.03, vf: 37, w: 0.5, len: 0.9, glide: 0.8 }); rzNoise(o, 0, 0.3, 1, 'b', f * 1.6, f, { q: 5, hold: 0.22, atk: 0.03, am: 71, amd: 0.5, len: 0.9 }); rzNoise(o, 0, 0.3, 0.35, 'l', 700, 300, { hold: 0.2, len: 0.9 }); rzStreet(o, 0.4); return rzDone(o, 1.3); }],
  hydrant: [2, 0.4, () => { const o = rzNew(2.4); rzRing(o, 0, 0.12, 0.5, 480); rzNoise(o, 0, 0.01, 1, 'l', 3000); rzNoise(o, 0.04, 0.7, 0.7, 'h', 1500, 2600, { hold: 0.9, atk: 0.06, am: 17, amd: 0.25, len: 2.3 }); rzNoise(o, 0.04, 0.7, 0.4, 'b', 500, 700, { hold: 0.9, atk: 0.06, len: 2.3 }); return rzDone(o, 1.4); }],
  tree: [3, 0.45, () => { const o = rzNew(1.25); for (let k = 0; k < 7; k++) rzNoise(o, k * rzIn(0.012, 0.04), 0.008, rzIn(0.5, 1), 'b', rzIn(900, 2600), 500, { q: 3 }); rzTone(o, 0.05, 0.14, 0.3, 210, 95, { w: 0.6, vib: 0.08, vf: 23 }); rzNoise(o, 0.3, 0.16, 0.8, 'b', 2600, 1300, { q: 0.7, atk: 0.12, am: 31, amd: 0.5 }); rzNoise(o, 0.62, 0.09, 0.9, 'l', 900, 300); rzBits(o, 0.6, 0.4, 16, 0.5, 900, 3500); return rzDone(o, 1.5); }],
  wings: [2, 0.34, () => { const o = rzNew(1.3, 1); for (let b = 0; b < 7; b++) { const f = rzIn(10, 14), a = rzIn(0, 0.2), p = rzIn(-0.7, 0.7); for (let k = 0; k < 11; k++) rzNoise(o, a + k / f, 0.016, rzIn(0.4, 1) * (1 - k / 13), 'b', rzIn(700, 1500), 500, { q: 0.9, pan: p, atk: 0.006 }); } return rzDone(o, 1.2); }],
  // what the monster breaks
  crash: [5, 0.95, () => { const o = rzNew(0.95); rzNoise(o, 0, 0.012, 1.2, 'b', rzIn(1300, 2400), 900, { q: 0.9 }); rzNoise(o, 0, 0.055, 1.2, 'l', rzIn(1700, 2600), 380); rzTone(o, 0, 0.05, 0.9, rzIn(120, 170), 55); rzBits(o, 0.01, 0.6, 30, 0.8, 380, 2800); rzStreet(o, 0.35); return rzDone(o, 1.9); }],
  glass: [4, 0.62, () => { const o = rzNew(1.05, 1); rzNoise(o, 0, 0.018, 0.9, 'h', 3600); rzNoise(o, 0.01, 0.09, 0.22, 'h', 5200); rzShards(o, 0, 0.75, 46, 0.5, 0.09); rzBits(o, 0.02, 0.3, 12, 0.25, 2500, 7000); rzStreet(o, 0.25); return rzDone(o, 1.2); }],
  boom: [2, 0.82, () => { const o = rzNew(2.9, 1); rzNoise(o, 0, 0.005, 1.3, 'h', 1200); rzNoise(o, 0, 0.21, 1.7, 'l', 7500, 190, { glide: 0.42 }); rzNoise(o, 0.09, 0.16, 0.7, 'l', 2600, 200, { pan: 0.4 }); rzNoise(o, 0.17, 0.2, 0.5, 'l', 1700, 150, { pan: -0.4 }); rzTone(o, 0, 0.34, 1.9, 84, 27, { glide: 0.45 }); rzNoise(o, 0.1, 0.75, 0.55, 'l', 260, 90); rzBits(o, 0.12, 1.7, 60, 0.34, 600, 4200, { d: 0.02 }); rzStreet(o, 0.5); return rzDone(o, 2.4); }],
  collapse: [2, 0.74, () => { const o = rzNew(3.7, 1); rzNoise(o, 0, 0.018, 1, 'b', 1700, 900); for (let k = 0; k < 7; k++) { const at = k * rzIn(0.13, 0.2); rzNoise(o, at, rzIn(0.06, 0.16), rzIn(0.6, 1.1) * (1 - k * 0.07), 'l', rzIn(900, 2400), 240, { pan: rzIn(-0.6, 0.6) }); rzTone(o, at, 0.12, rzIn(0.5, 1), rzIn(70, 100), 32); } rzNoise(o, 0, 0.8, 0.95, 'l', 420, 85, { glide: 1.8 }); rzTone(o, 0, 0.75, 0.8, 46, 26); rzBits(o, 0.05, 2.5, 120, 0.62, 320, 3000, { d: 0.05, thin: 1.4 }); rzShards(o, 0.15, 1.3, 26, 0.2, 0.06); rzNoise(o, 0.5, 0.75, 0.13, 'h', 2400, 1500, { atk: 0.5, len: 3 }); rzStreet(o, 0.45); return rzDone(o, 2.1); }],
  clang: [3, 0.85, () => { const o = rzNew(1.5); rzNoise(o, 0, 0.004, 1.2, 'h', 2500); rzRing(o, 0, 0.42, 0.8, rzIn(250, 340)); rzRing(o, 0.002, 0.2, 0.4, rzIn(520, 700)); rzTone(o, 0, 0.09, 1.2, 160, 55); rzBits(o, 0.01, 0.35, 10, 0.4, 2500, 6500); rzStreet(o, 0.5); return rzDone(o, 1.8); }],
  // engines, each a loop that joins its own end
  heli: [1, 0.8, () => { // two blades slapping the air twelve times a second, the turbine and the tail
    const o = rzNew(1), sr = RZ_SR, n = o[0].length, a = o[0]; let lp = 0, bp = 0, lo = 0;
    for (let k = 0; k < 12; k++) { const at = Math.floor(k / 12 * n), v = k % 2 ? 0.88 : 1; let ph = 0, l2 = 0, b2 = 0; for (let i = 0; i < n / 7; i++) { const t = i / sr; ph += (112 * Math.exp(-t / 0.05) + 42) / sr; const s = rzR() * 2 - 1, w = 0.13; l2 += w * b2; const hi = s - l2 - 0.9 * b2; b2 += w * hi; a[(at + i) % n] += v * (Math.sin(6.283 * ph) * 1.1 * Math.exp(-t / 0.032) + b2 * 1.1 * Math.exp(-t / 0.011) + l2 * 0.35 * Math.exp(-t / 0.045)); } }
    for (let i = 0; i < n * 2; i++) { const j = i % n, t = j / sr, s = rzR() * 2 - 1; lp += (s - lp) * 0.05; bp += (lp - bp) * 0.02; if (i >= n) a[j] += (lp - bp) * 0.55 * (0.6 + 0.4 * Math.cos(2 * Math.PI * 12 * t)) + 0.03 * Math.sin(2 * Math.PI * 1180 * t) + 0.018 * Math.sin(2 * Math.PI * 2362 * t) + 0.05 * Math.tanh(3 * Math.sin(2 * Math.PI * 63 * t)); }
    return rzLoop(o, 1.6); }],
  tank: [1, 0.8, () => { // a slow heavy diesel, no two strokes alike, and the tracks clattering
    const o = rzNew(2), sr = RZ_SR, n = o[0].length, a = o[0], add = (at, f, d, v) => { for (let i = 0; i < d * 6 * sr; i++) a[(at + i) % n] += Math.sin(6.283 * f * i / sr) * v * Math.min(1, i / 10) * Math.exp(-i / sr / d); };
    for (let k = 0; k < 54; k++) { const at = Math.floor((k + rzIn(-0.06, 0.06) + 1) / 54 * n) % n, v = rzIn(0.55, 1); add(at, rzIn(58, 74), 0.018, v); let l = 0; for (let i = 0; i < 0.035 * sr; i++) { l += (rzR() * 2 - 1 - l) * 0.09; a[(at + i) % n] += l * v * 1.5 * Math.exp(-i / sr / 0.01); } }
    for (let k = 0; k < 30; k++) { const at = Math.floor((k + rzR() * 0.3) / 30 * n); for (const f of [820, 1430, 2210]) add(at, f * rzIn(0.96, 1.04), 0.007, rzIn(0.1, 0.22)); }
    return rzLoop(o, 1.7); }],
  auto: [1, 0.5, () => { const o = rzNew(1), sr = RZ_SR, n = o[0].length, a = o[0]; let l = 0, h = 0; for (let i = 0; i < n * 2; i++) { const j = i % n, t = j / sr; l += (rzR() * 2 - 1 - l) * 0.3; h += (l - h) * 0.06; if (i < n) continue; let s = 0; for (let q = 1; q < 9; q++) s += Math.sin(2 * Math.PI * 52 * q * t + q * q) * (q % 2 ? 0.7 : 1) / Math.pow(q, 0.8); a[j] = s * 0.3 * (0.85 + 0.15 * Math.sin(2 * Math.PI * 26 * t)) + (l - h) * 0.28; } return rzLoop(o, 1.3); }],
  sirena: [1, 0.5, () => { const o = rzNew(3), sr = RZ_SR, n = o[0].length, a = o[0]; let ph = 0; for (let i = 0; i < n; i++) { const u = i / n, k = u < 0.4 ? u / 0.4 : 1 - (u - 0.4) / 0.6, f = 640 * Math.pow(2.15, 0.5 - 0.5 * Math.cos(Math.PI * k)); ph += f / sr; a[i] = Math.tanh(2.6 * Math.sin(6.283 * ph)) * 0.6 + 0.2 * Math.sin(12.566 * ph); } const F = Math.round(ph) / ph; ph = 0; for (let i = 0; i < n; i++) { const u = i / n, k = u < 0.4 ? u / 0.4 : 1 - (u - 0.4) / 0.6; ph += 640 * F * Math.pow(2.15, 0.5 - 0.5 * Math.cos(Math.PI * k)) / sr; a[i] = Math.tanh(2.6 * Math.sin(6.283 * ph)) * 0.6 + 0.2 * Math.sin(12.566 * ph); } return rzLoop(o, 1); }],
};
function rzLoop(o, drive) { let top = 1e-6; for (const v of o[0]) top = Math.max(top, Math.abs(v)); for (let i = 0; i < o[0].length; i++) o[0][i] = Math.tanh(o[0][i] / top * drive) / Math.tanh(drive) * 0.9; return o; }
function rzMake(k, i) { return RZ[k][2](i); }
const RZ_LOOPS = ['heli', 'tank', 'auto', 'sirena'];

// ---- playing one ------------------------------------------------------------------------------------------------------------------------
function rzPlay(name, v, at, o) { // audio.js sfx: true when there is one ready
  const b = voPick(name); if (!b) return false;
  o = o || {}; const ac = audio.ac, t = sndNow() + (at || 0), s = ac.createBufferSource(), g = ac.createGain();
  const r = (o.rate || 1) * sndRnd(0.92, 1.09), vol = v * (RZ[name] ? RZ[name][1] : 1), len = Math.min(o.most || 99, b.duration / r);
  s.buffer = b; s.playbackRate.value = r; g.gain.setValueAtTime(vol, t);
  if (o.fade) { g.gain.setValueAtTime(vol, t + Math.max(0, len - o.fade)); g.gain.linearRampToValueAtTime(0.0001, t + len); }
  let n = s; if (o.bp) { const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = o.bp; f.Q.value = o.q || 0.8; n.connect(f); n = f; }
  n.connect(g).connect(o.dirt ? sndShaper() : sndOut()); s.start(t); if (o.fade) s.stop(t + len + 0.05);
  return true;
}
