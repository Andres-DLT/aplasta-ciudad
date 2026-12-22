'use strict';
// Voices, made here like every other sound (nothing is loaded): the shouts of the people, the crowd running, the murmur of
// a street at peace, the soldiers' orders, a dog. Each one is worked out once, on a thread of its own when the sound starts, as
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
function voCry(low) { // a scream: up at once, held, and down as the air runs out
  const p = low ? voIn(270, 360) : voIn(560, 820), v = voR(), top = p * voIn(1.25, 1.5), long = voIn(0.35, 0.8);
  if (v < 0.55) return voSing([{ s: 0.09, v: 'a', f: p * 0.8, g: top, n: 0.25 }, { s: long, v: 'a', f: top, g: top * voIn(0.88, 1.02), n: 0.16 }, { s: 0.22, v: 'a', w: 'e', f: top * 0.95, g: p * 0.7, a: 0.6, n: 0.3 }], { low, rough: 0.5, vib: 0.02, push: 1.7, open: 1.5, atk: 0.02, air: 0.22 });
  if (v < 0.8) return voSing([{ s: 0.07, v: 'u', w: 'o', f: p * 0.8, g: p, a: 0.5 }, { s: long, v: 'o', f: p * 1.15, g: p * 1.05, n: 0.12 }, { s: 0.2, v: 'o', f: p, g: p * 0.62, a: 0.6, n: 0.25 }], { low, rough: 0.35, vib: 0.015, push: 1.5, open: 1.3, air: 0.14 });   // "¡nooo!"
  return voSing([{ s: 0.05, v: 'a', f: p, g: top, n: 0.3 }, { s: 0.12, v: 'a', f: top, g: p, n: 0.2 }, { s: 0.05, v: 'a', f: p, a: 0.05 }, { s: 0.05, v: 'a', f: p, g: top * 1.06, n: 0.3 }, { s: long * 0.7, v: 'a', w: 'e', f: top * 1.06, g: p * 0.8, n: 0.2 }], { low, rough: 0.45, push: 1.6, open: 1.5, atk: 0.012, air: 0.22 });
}
// an order, as a soldier barks it. The letters without a buzz are air (f, s) or a stop (t, k, g)
function voOrder(k) {
  const p = voIn(165, 205), hi = p * 1.5, F = { s: 0.075, hiss: 5200, a: 0.035 }, S = { s: 0.12, hiss: 7600, a: 0.06 }, stop = { s: 0.045, v: 'u', f: p, a: 0.02 }, T = { s: 0.02, hiss: 6000, a: 0.09 };
  const W = {
    fuego: [F, { s: 0.15, v: 'u', w: 'e', f: p, g: hi }, { s: 0.05, v: 'u', f: hi, a: 0.12 }, { s: 0.24, v: 'o', f: hi, g: p * 0.85 }],
    atras: [{ s: 0.1, v: 'a', f: p }, stop, T, { s: 0.03, v: 'e', f: p * 1.2, a: 0.4 }, { s: 0.26, v: 'a', f: hi, g: p }, S],
    avancen: [{ s: 0.09, v: 'a', f: p }, { s: 0.045, v: 'u', f: p, a: 0.2 }, { s: 0.17, v: 'a', f: hi, g: hi * 0.95 }, { s: 0.05, v: 'i', f: p * 1.2, a: 0.25 }, S, { s: 0.13, v: 'e', w: 'i', f: p * 1.1, g: p * 0.8, a: 0.7 }],
    fire: [F, { s: 0.3, v: 'a', w: 'i', f: hi, g: p }, { s: 0.12, v: 'e', w: 'o', f: p, g: p * 0.8, a: 0.6 }],
    back: [{ s: 0.05, v: 'e', f: p, a: 0.7 }, stop, { s: 0.02, v: 'u', f: p, a: 0.6 }, { s: 0.24, v: 'a', w: 'e', f: hi, g: p }, stop, T],
    move: [{ s: 0.08, v: 'u', f: p, a: 0.3 }, { s: 0.3, v: 'u', w: 'u', f: hi, g: p }, { s: 0.09, v: 'u', f: p * 0.9, a: 0.25, n: 0.4 }],
  }[k];
  return voSing(W, { low: true, rough: 0.22, push: 2.4, open: 1.2, atk: 0.012, rel: 0.08, mouth: 1.04, air: 0.06 });
}
function voBark() { const p = voIn(330, 430); return voSing([{ s: 0.03, v: 'u', w: 'a', f: p * 0.8, g: p * 1.5, n: 0.5 }, { s: 0.09, v: 'a', w: 'o', f: p * 1.5, g: p * 0.75, n: 0.35 }], { low: true, rough: 0.55, push: 2.6, open: 1.8, atk: 0.006, rel: 0.06, mouth: 0.9, air: 0.2 }); }
// many at once, in a loop that joins its own end: a crowd running for its life, or a street on a normal day
function voCrowd(calm) {
  const sr = VO.sr, n = Math.floor((calm ? 5 : 5.5) * sr), L = new Float32Array(n), R = new Float32Array(n);
  const put = (v, at, g, pan) => { const l = g * Math.cos((pan + 1) * Math.PI / 4), r = g * Math.sin((pan + 1) * Math.PI / 4); for (let i = 0; i < v.length; i++) { const k = (at + i) % n; L[k] += v[i] * l; R[k] += v[i] * r; } };
  const V = ['a', 'e', 'i', 'o', 'u'], say = () => V[Math.floor(voR() * 5)];
  const many = calm ? 40 : 64;
  for (let k = 0; k < many; k++) {
    const low = voR() < 0.5, at = Math.floor((k + voR()) / many * n), pan = voIn(-0.95, 0.95);
    if (calm) { // talk: syllables going up and down, nobody in particular
      const p = low ? voIn(100, 145) : voIn(180, 250), seg = []; for (let q = 0; q < 6; q++) { seg.push({ s: voIn(0.07, 0.17), v: say(), w: say(), f: p * voIn(0.9, 1.2), g: p * voIn(0.85, 1.1), n: 0.05 }, { s: voIn(0.02, 0.06), v: 'u', f: p, a: 0.08 }); }
      put(voSing(seg, { low, push: 1, atk: 0.05 }), at, voIn(0.05, 0.14), pan);
    } else put(voCry(low), at, voR() < 0.2 ? voIn(0.16, 0.24) : voIn(0.04, 0.12), pan);   // a few near, most of them far
  }
  if (!calm) for (let i = 0, lo = 0, hp = 0; i < n; i++) { const x = voR() * 2 - 1; lo += (x - lo) * 0.16; hp += (lo - hp) * 0.02; const step = 0.6 + 0.4 * Math.sin(i / sr * 2 * Math.PI * 9); L[i] += (lo - hp) * 0.16 * step; R[i] += (lo - hp) * 0.16 * (1.2 - step); }   // hundreds of shoes
  let top = 1e-6; for (let i = 0; i < n; i++) top = Math.max(top, Math.abs(L[i]), Math.abs(R[i])); const g = 0.85 / top; for (let i = 0; i < n; i++) { L[i] *= g; R[i] *= g; }
  return [L, R];
}

// ---- made on a thread of its own, so the picture never waits for them -----------------------------------------------------------
// what is needed first goes first; a second and a third of each kind come when all have one (ruidos.js: the noises of things)
function voList() {
  const L = [], one = (k, w) => L.push([k, w]), many = (k, a, b) => { for (let i = a; i < b; i++) one(k, i); };
  for (const k of ['crash', 'shot', 'glass']) many(k, 0, 1);
  one('cry_hi'); one('cry_lo'); for (const k of ['heli', 'tank', 'auto', 'car', 'honk', 'shell', 'rocket', 'skid', 'tree', 'wings', 'sirena', 'clang', 'whistle', 'hydrant', 'alarm', 'whiz']) one(k, 0);
  one('bark'); (LANG === 'en' ? ['fire', 'back', 'move'] : ['fuego', 'atras', 'avancen']).forEach(w => one('order', w)); one('crowd'); one('calm'); one('boom', 0); one('collapse', 0);
  for (let i = 0; i < 4; i++) { one('cry_hi'); one('cry_lo'); } one('bark'); one('bark');
  for (const k in RZ) many(k, 1, RZ[k][0]);
  return L;
}
function voMake(k, w) { return RZ[k] ? rzMake(k, w) : k === 'cry_hi' ? [voCry(false)] : k === 'cry_lo' ? [voCry(true)] : k === 'bark' ? [voBark()] : k === 'order' ? [voOrder(w)] : voCrowd(k === 'calm'); }
function voKeep(k, ch) { (VO.b[k] = VO.b[k] || []).push(voBuf(RZ[k] ? RZ_SR : VO.sr, ch)); }
function vocesStart() { // audio.js, once there is sound
  if (VO.todo) return;
  VO.todo = voList();
  const now = window.OfflineAudioContext && audio.ac instanceof OfflineAudioContext, bad = e => { SND.errors = (SND.errors || 0) + 1; SND.lastError = 'voces: ' + e; };
  if (now) { for (const [k, w] of VO.todo) voKeep(k, voMake(k, w)); VO.todo = []; return; }   // tests that record
  if (MANUAL) return;
  try {
    const code = "'use strict';const VO={sr:" + VO.sr + '},VO_V=' + JSON.stringify(VO_V) + ';let _voS=' + (Math.random() * 1e9 | 0) + ';const voR=' + voR + ',voIn=' + voIn + ';' + [voSing, voCry, voOrder, voBark, voCrowd, voMake].join(';') +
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
