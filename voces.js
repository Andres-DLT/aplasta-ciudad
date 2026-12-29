'use strict';
// Voices, made here like every other sound (nothing is loaded): the shouts of the people, the crowd running, a street at
// peace, an officer's whistle, a dog. Each voice is worked out once, on a thread of its own when the sound starts, as
// a throat does it: a buzz at the voice's pitch, some breath, and the four resonances of the mouth that make an A, an E or an
// O; a scream is also rough, its loudness trembling some 70 times a second. Then audio.js plays them like recordings.

const VO = { b: {}, todo: null, sr: 22050 };
// the mouth's resonances for each vowel (Hz), for a high and a low voice
const VO_V = { hi: { a: [900, 1350, 2850, 4100], e: [600, 2250, 2950, 4200], i: [360, 2700, 3300, 4400], o: [560, 950, 2750, 3900], u: [400, 900, 2700, 3900] },
  lo: { a: [740, 1150, 2500, 3500], e: [500, 1850, 2500, 3500], i: [300, 2250, 3000, 3600], o: [520, 880, 2400, 3300], u: [340, 820, 2250, 3300] } };
let _voS = 20261222;
const voR = () => { _voS = (Math.imul(_voS, 1664525) + 1013904223) | 0; return (_voS >>> 8) / 16777216; }, voIn = (a, b) => a + voR() * (b - a);

// one voice. seg: [{ s: seconds, v: vowel, w: vowel it slides to, f, g: pitch from and to, a: loudness, n: breath (0..1), hiss: only air, at that pitch }]
function voSing(seg, o) {
  const sr = VO.sr, V = VO_V[o.low ? 'lo' : 'hi'], total = seg.reduce((a, s) => a + s.s, 0), out = new Float32Array(Math.floor(total * sr)), k = [0, 1, 2, 3].map(() => ({ y1: 0, y2: 0, b: 0, c: 0, a: 0 }));
  const BW = [90, 120, 170, 260], GA = [1, 0.85, 0.6, 0.42], air = o.air === undefined ? 0.05 : o.air; let ph = 0, i = 0, jit = 0, rough = voR() * 6.28, amp = 0, h1 = 0, h2 = 0, an = 0;
  for (const s of seg) {
    const n = Math.floor(s.s * sr), v0 = V[s.v || 'a'], v1 = V[s.w || s.v || 'a'];
    for (let j = 0; j < n && i < out.length; j++, i++) {
      const u = j / n;
      if (j % 48 === 0) for (let q = 0; q < 4; q++) { // the mouth moves from one vowel to the next
        const f = (v0[q] + (v1[q] - v0[q]) * Math.min(1, u * 1.4)) * (o.mouth || 1), r = Math.exp(-Math.PI * BW[q] * (o.open || 1) / sr), c = k[q];
        c.b = 2 * r * Math.cos(2 * Math.PI * f / sr); c.c = -r * r; c.a = (1 - r) * Math.sqrt(1 - 2 * r * Math.cos(4 * Math.PI * f / sr) + r * r);
      }
      if (j % 90 === 0) jit = (voR() - 0.5) * (o.jit === undefined ? 0.02 : o.jit);
      const f0 = s.hiss ? 0 : (s.f + ((s.g === undefined ? s.f : s.g) - s.f) * u) * (1 + jit) * (1 + (o.vib || 0) * Math.sin(i / sr * 2 * Math.PI * 6.2));
      ph += f0 / sr; if (ph >= 1) ph -= 1;
      const open = 0.62, g = ph < open ? Math.sin(Math.PI * ph / open) * (1 - 0.4 * ph / open) - (ph > open * 0.86 ? (ph - open * 0.86) / (open * 0.14) * 0.9 : 0) : 0, noise = voR() * 2 - 1;
      let x = s.hiss ? noise * 0.9 : g * 1.5 - 0.45 + noise * (s.n === undefined ? 0.1 : s.n);
      if (o.rough && !s.hiss) { rough += 2 * Math.PI * (66 + 18 * jit * 50) / sr; x *= 1 - o.rough * (0.5 + 0.5 * Math.sin(rough)); }
      const want = s.a === undefined ? 1 : s.a; amp += (want - amp) * 0.0035;
      let y = 0;
      if (s.hiss) { h1 += (x - h1) * Math.min(1, s.hiss / sr * 6.28); h2 += (h1 - h2) * 0.25; y = (h1 - h2) * 0.9; }   // air through the teeth
      else for (let q = 0; q < 4; q++) { const c = k[q], z = c.a * x + c.b * c.y1 + c.c * c.y2; c.y2 = c.y1; c.y1 = z; y += z * GA[q] * (q % 2 ? -1 : 1); }
      if (!s.hiss) { an += (noise - an) * 0.55; y += (noise - an) * air * (0.4 + g) * (o.rough ? 1 - o.rough * (0.5 + 0.5 * Math.sin(rough)) : 1); }   // the breath over it, up to the top of the ear
      out[i] = y * amp;
    }
  }
  for (let q = 0, lp = 0, w = 1 - Math.exp(-2 * Math.PI * (o.low ? 130 : 260) / sr); q < 2; q++, lp = 0) for (let j = 0; j < out.length; j++) { lp += (out[j] - lp) * w; out[j] -= lp; }   // nothing under the voice
  // it opens and closes softly, and every voice comes out equally loud
  const a = Math.floor((o.atk || 0.03) * sr), r = Math.floor((o.rel || 0.12) * sr); let top = 1e-6;
  for (let j = 0; j < out.length; j++) { out[j] *= Math.min(1, j / a, (out.length - j) / r); top = Math.max(top, Math.abs(out[j])); }
  const g = 0.9 / top; for (let j = 0; j < out.length; j++) out[j] = Math.tanh(out[j] * g * (o.push || 1.2)) * 0.92;
  return out;
}
const voBuf = (sr, ch) => { const b = audio.ac.createBuffer(ch.length, ch[0].length, sr); ch.forEach((c, i) => b.getChannelData(i).set(c)); return b; };

// ---- what each one says ---------------------------------------------------------------------------------------------------
// A shout is never one throat alone: made by a machine, that sounds like a machine. Three or four together, each at its own
// pitch and a moment apart, a few metres off with the street around them, sound like people on a roller coaster
function voThroat(low) {
  const p = low ? voIn(205, 275) : voIn(400, 540), top = p * voIn(1.2, 1.4), long = voIn(0.3, 0.65), o = { low, rough: voIn(0.04, 0.12), vib: voIn(0.012, 0.028), jit: 0.035, push: 0.9, open: 1.5, atk: 0.05, rel: 0.2, air: 0.12, mouth: voIn(0.93, 1.08) };
  return voSing([{ s: 0.1, v: 'a', f: p * 0.85, g: top, n: 0.2, a: 0.7 }, { s: long, v: 'a', w: voR() < 0.7 ? 'a' : 'o', f: top, g: top * voIn(0.9, 1), n: 0.12 }, { s: 0.28, v: 'a', w: 'o', f: top * 0.93, g: p * 0.72, a: 0.45, n: 0.25 }], o);
}
function voCry(low) {
  const sr = VO.sr, V = [voThroat(low), voThroat(low), voThroat(!low), voThroat(low)], at = V.map((v, i) => Math.floor((i ? voIn(0.03, 0.22) : 0) * sr)), out = new Float32Array(Math.max(...V.map((v, i) => v.length + at[i])) + Math.floor(0.3 * sr));
  V.forEach((v, k) => { const g = k ? voIn(0.35, 0.6) : 0.8; for (let i = 0; i < v.length; i++) out[at[k] + i] += v[i] * g; });
  return voFar(out, 2600);
}
function voFar(o, hz) { // a few metres of street: the top end softens and the walls answer
  const sr = VO.sr, dry = o.slice(), w = 1 - Math.exp(-2 * Math.PI * hz / sr); let top = 1e-6;
  for (const [ms, g] of [[37, 0.28], [71, 0.2], [113, 0.14], [179, 0.08]]) { const d = Math.floor(ms / 1000 * sr); for (let i = d; i < o.length; i++) o[i] += dry[i - d] * g; }
  for (let q = 0; q < 2; q++) { let l = 0; for (let i = 0; i < o.length; i++) { l += (o[i] - l) * w; o[i] = l; } }
  const r = Math.floor(0.05 * sr); for (const x of o) top = Math.max(top, Math.abs(x));
  for (let i = 0; i < o.length; i++) o[i] *= 0.9 / top * Math.min(1, (o.length - i) / r);
  return o;
}
function voSilbato() { // the officer's whistle: two short blows, the pea inside making it tremble
  const sr = VO.sr, out = new Float32Array(Math.floor(0.75 * sr)), f = voIn(2350, 2600); let ph = 0, n = 0;
  for (const [at, len] of [[0, 0.16], [0.24, 0.38]]) for (let i = 0; i < len * sr; i++) { const t = i / sr, tr = Math.sin(6.2832 * 34 * t); ph += f * (1 + 0.022 * tr) / sr; n += (voR() * 2 - 1 - n) * 0.5; out[Math.floor(at * sr) + i] = (Math.sin(6.2832 * ph) * (0.7 + 0.3 * tr) + n * 0.12) * Math.min(1, t / 0.012, (len - t) / 0.05) * 0.8; }
  return out;
}
function voBark() { const p = voIn(330, 430); return voSing([{ s: 0.03, v: 'u', w: 'a', f: p * 0.8, g: p * 1.5, n: 0.5 }, { s: 0.09, v: 'a', w: 'o', f: p * 1.5, g: p * 0.75, n: 0.35 }], { low: true, rough: 0.3, push: 1.6, open: 1.8, atk: 0.006, rel: 0.06, mouth: 0.9, air: 0.2 }); }
// long beds, in a loop that joins its own end: a crowd running for its life far down the street, or a street on a normal day.
// The normal day has no voices: talk made by a machine is the strangest sound there is. Traffic far away, and birds
function voCrowd(calm) {
  const sr = VO.sr, n = Math.floor((calm ? 11 : 9) * sr), L = new Float32Array(n), R = new Float32Array(n);
  const put = (v, at, g, pan) => { const l = g * Math.cos((pan + 1) * Math.PI / 4), r = g * Math.sin((pan + 1) * Math.PI / 4); for (let i = 0; i < v.length; i++) { const k = (at + i) % n; L[k] += v[i] * l; R[k] += v[i] * r; } };
  if (calm) {
    for (let k = 0; k < 7; k++) { const len = Math.floor(voIn(2.6, 4.2) * sr), v = new Float32Array(len), w = voIn(0.03, 0.06); let a = 0, b = 0, h = 0; for (let i = 0; i < len; i++) { a += (voR() * 2 - 1 - a) * w; b += (a - b) * w; h += (b - h) * 0.008; v[i] = (b - h) * Math.pow(Math.sin(Math.PI * i / len), 2) * 7; } put(v, Math.floor((k + voR() * 0.6) / 7 * n), voIn(0.5, 0.8), voIn(-0.8, 0.8)); }   // cars going by, streets away
    for (let k = 0; k < 6; k++) { const f = voIn(2500, 3700), pan = voIn(-0.9, 0.9), at = voR() * 11, many = 2 + Math.floor(voR() * 4), g = voIn(0.05, 0.12); for (let q = 0; q < many; q++) { const len = Math.floor(voIn(0.05, 0.11) * sr), v = new Float32Array(len), f1 = f * voIn(0.95, 1.1), up = voIn(-0.2, 0.25); let ph = 0; for (let i = 0; i < len; i++) { ph += f1 * (1 + up * i / len) / sr; v[i] = Math.sin(6.2832 * ph) * Math.pow(Math.sin(Math.PI * i / len), 2); } put(v, Math.floor((at + q * 0.15) * sr), g, pan); } }   // a bird here and there
  } else {
    for (let k = 0; k < 60; k++) put(voThroat(voR() < 0.5), Math.floor((k + voR()) / 60 * n), voIn(0.05, 0.13), voIn(-0.95, 0.95));
    for (const c of [L, R]) { const w = 1 - Math.exp(-2 * Math.PI * 1500 / sr); let a = 0, b = 0; for (let i = 0; i < n * 2; i++) { const j = i % n; a += (c[j] - a) * w; b += (a - b) * w; if (i >= n) c[j] = b; } }   // far away
    for (let k = 0; k < 420; k++) { const len = Math.floor(0.045 * sr), v = new Float32Array(len), w = voIn(0.1, 0.24); let a = 0, b = 0; for (let i = 0; i < len; i++) { a += (voR() * 2 - 1 - a) * w; b += (a - b) * 0.05; v[i] = (a - b) * Math.exp(-i / sr / 0.011) * Math.min(1, i / 20); } put(v, Math.floor(voR() * n), voIn(0.15, 0.5), voIn(-0.9, 0.9)); }   // hundreds of shoes
  }
  let top = 1e-6; for (let i = 0; i < n; i++) top = Math.max(top, Math.abs(L[i]), Math.abs(R[i])); const g = 0.85 / top; for (let i = 0; i < n; i++) { L[i] *= g; R[i] *= g; }
  return [L, R];
}

// ---- made on a thread of its own, so the picture never waits for them -----------------------------------------------------------
// what is needed first goes first; a second and a third of each kind come when all have one (ruidos.js: the noises of things)
function voList() {
  const L = [], one = (k, w) => L.push([k, w]), many = (k, a, b) => { for (let i = a; i < b; i++) one(k, i); };
  for (const k of ['crash', 'shot', 'glass']) many(k, 0, 1);
  one('cry_hi'); one('cry_lo'); for (const k of ['heli', 'tank', 'auto', 'car', 'honk', 'shell', 'rocket', 'skid', 'tree', 'wings', 'sirena', 'clang', 'whistle', 'hydrant', 'alarm', 'whiz']) one(k, 0);
  one('bark'); one('silbato'); one('silbato'); one('crowd'); one('calm'); one('boom', 0); one('collapse', 0);
  for (let i = 0; i < 4; i++) { one('cry_hi'); one('cry_lo'); } one('bark'); one('bark');
  for (const k in RZ) many(k, 1, RZ[k][0]);
  return L;
}
function voMake(k, w) { return RZ[k] ? rzMake(k, w) : k === 'cry_hi' ? [voCry(false)] : k === 'cry_lo' ? [voCry(true)] : k === 'bark' ? [voBark()] : k === 'silbato' ? [voSilbato()] : voCrowd(k === 'calm'); }
function voKeep(k, ch) { (VO.b[k] = VO.b[k] || []).push(voBuf(RZ[k] ? RZ_SR : VO.sr, ch)); }
function vocesStart() { // audio.js, once there is sound
  if (VO.todo) return;
  VO.todo = voList();
  const now = window.OfflineAudioContext && audio.ac instanceof OfflineAudioContext, bad = e => { SND.errors = (SND.errors || 0) + 1; SND.lastError = 'voces: ' + e; };
  if (now) { for (const [k, w] of VO.todo) voKeep(k, voMake(k, w)); VO.todo = []; return; }   // tests that record
  if (MANUAL) return;
  try {
    const code = "'use strict';const VO={sr:" + VO.sr + '},VO_V=' + JSON.stringify(VO_V) + ';let _voS=' + (Math.random() * 1e9 | 0) + ';const voR=' + voR + ',voIn=' + voIn + ';' + [voSing, voThroat, voCry, voFar, voSilbato, voBark, voCrowd, voMake].join(';') +
      ';const RZ_SR=' + RZ_SR + ';let _rzS=' + (Math.random() * 1e9 | 0) + ';const rzR=' + rzR + ',rzIn=' + rzIn + ',rzNew=' + rzNew + ';' + [rzNoise, rzTone, rzRing, rzPing, rzBits, rzShards, rzStreet, rzDone, rzLoop, rzMake].join(';') +
      ';const RZ={' + Object.keys(RZ).map(k => k + ':[' + RZ[k][0] + ',' + RZ[k][1] + ',' + RZ[k][2] + ']').join(',') + '}' +
      ';onmessage=e=>{for(const[k,w]of e.data){const c=voMake(k,w);postMessage([k,c],c.map(x=>x.buffer));}postMessage(null);close();};';
    const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' })), wk = new Worker(url);
    wk.onmessage = e => { if (!e.data) { URL.revokeObjectURL(url); VO.todo = []; return; } if (audio) try { voKeep(e.data[0], e.data[1]); } catch (er) { bad(er); } };
    wk.onerror = e => { bad(e.message); voSlow(); };
    wk.postMessage(VO.todo);
  } catch (e) { voSlow(); }
}
function voSlow() { // no threads here: one voice at a time, between frames, and no crowds
  const list = VO.todo.filter((x, i, a) => !['crowd', 'calm', 'collapse', 'boom'].includes(x[0]) && !VO.b[x[0]] && a.findIndex(y => y[0] === x[0]) === i); VO.todo = [];
  const next = () => { const x = list.shift(); if (!x || !audio) return; try { voKeep(x[0], voMake(x[0], x[1])); } catch (e) { return; } setTimeout(next, 120); };
  setTimeout(next, 500);
}
function voPick(k) { const a = VO.b[k]; return a && a.length ? a[Math.floor(Math.random() * a.length)] : null; }
