'use strict';
// Sound: every effect is synthesised, nothing is loaded. Voices and noises are built once on a thread of their own
// (voces.js, ruidos.js) and played like recordings; engines follow what moves (motores.js); the monster's own sounds, and
// any of the others that isn't ready yet, are made here on the spot. One graph for the whole game:
//
//   each sound -> its own distance gain, muffle filter and stereo pan -> EFFECTS bus --+
//                                         \-> a send to the city's echo (reverb) ------+-> master -> limiter -> speakers
//   the menus, the combo, missions and prizes -> their own way in, at the EFFECTS level, over the crashes ----+
//   music.js -> MUSIC bus -> a duck that dips under big hits ----------------------------+
//
// The player sets the music and the effects apart (AJUSTES and the pause), and M turns all of it off; the three are
// kept in the browser. Sounds that happen somewhere in the city (shots, explosions, a car, a building) are panned and
// muffled by where they are; in two players, what happens near player 1 leans left and near player 2 right, to match
// the split screen. Everything is guarded: a test may inject a context that can't do all of this.

const SND_KEY = 'aplasta-ciudad-sonido';
const SND = {
  music: 0.7, sfx: 1,          // the player's levels, 0..1 (0: off)
  lastMusic: 0.7, lastSfx: 1,  // what a click on MÚSICA or EFECTOS goes back to after turning it off
  dest: null, send: null,      // where the sound being built goes (set by sfx for each call)
  last: {}, recent: [],        // when each sound last played, and how many started lately (a cap so nothing piles up)
  pos: null,                   // a place in the city for the sound being built (sfxAt)
};
const FX_K = 0.72;   // the effects at full, against the music and the prizes
let audio = null, muted = false;
(function loadSound() {
  if (new URLSearchParams(location.search).get('manual') === '1') return; // tests start from the defaults
  try {
    const s = JSON.parse(localStorage.getItem(SND_KEY) || 'null');
    if (!s) return;
    muted = !!s.off;
    if (Number.isFinite(s.music)) SND.music = Math.max(0, Math.min(1, s.music));
    if (Number.isFinite(s.sfx)) SND.sfx = Math.max(0, Math.min(1, s.sfx));
    if (Number.isFinite(s.lastMusic) && s.lastMusic > 0) SND.lastMusic = s.lastMusic;
    if (Number.isFinite(s.lastSfx) && s.lastSfx > 0) SND.lastSfx = s.lastSfx;
  } catch (e) { /* no storage */ }
})();
function saveSound() {
  try { localStorage.setItem(SND_KEY, JSON.stringify({ off: muted ? 1 : 0, music: SND.music, sfx: SND.sfx, lastMusic: SND.lastMusic, lastSfx: SND.lastSfx })); } catch (e) { /* no storage */ }
}

// ---- the graph ----------------------------------------------------------------------------------------------------
function startAudio() {
  if (!audio) {
    const ac = window.GAME_AUDIO || new (window.AudioContext || window.webkitAudioContext)(); // tests may inject one
    const out = ac.createGain(); out.gain.value = muted ? 0 : tune.volume;
    audio = { ac, master: out, out: null, music: null, duck: null };
    let last = out;
    try { // a gentle limiter, so a dozen explosions at once get louder without cracking
      const lim = ac.createDynamicsCompressor();
      lim.threshold.value = -13; lim.knee.value = 8; lim.ratio.value = 9; lim.attack.value = 0.002; lim.release.value = 0.22;
      const low = ac.createBiquadFilter(); low.type = 'highpass'; low.frequency.value = 34; low.Q.value = 0.6;   // under this no speaker plays anything, and it only pushed the limiter
      out.connect(low); low.connect(lim); last = lim;
    } catch (e) { /* plain output */ }
    last.connect(ac.destination); audio.final = last;   // (tests may record from here)
    const fxBus = ac.createGain(); fxBus.gain.value = SND.sfx * FX_K; fxBus.connect(out);
    const music = ac.createGain(); music.gain.value = SND.music;
    let duck = null;
    try { duck = ac.createGain(); music.connect(duck); duck.connect(out); } catch (e) { music.connect(out); duck = null; }
    const ui = ac.createGain(); ui.gain.value = SND.sfx; ui.connect(out);
    audio.out = fxBus; audio.ui = ui; audio.music = music; audio.duck = duck;
    try { // the city's echo: a short stereo tail made of decaying noise
      const conv = ac.createConvolver(), len = Math.floor(ac.sampleRate * 2.2), ir = ac.createBuffer(2, len, ac.sampleRate);
      for (let c = 0; c < 2; c++) {
        const d = ir.getChannelData(c); let s = 777 + c * 991;
        for (let i = 0; i < len; i++) {
          s = (s * 1664525 + 1013904223) | 0;
          const t = i / ac.sampleRate, early = t < 0.09 && (i % 613 < 3) ? 0.6 : 0; // a few early bounces off the walls
          d[i] = (((s >>> 8) / 8388608) - 1) * Math.pow(1 - i / len, 2.6) * (0.55 + 0.45 * Math.exp(-t * 3)) + early * Math.exp(-t * 20);
        }
      }
      conv.buffer = ir;
      const send = ac.createGain(), tone = ac.createBiquadFilter(), ret = ac.createGain();
      send.gain.value = 1; tone.type = 'lowpass'; tone.frequency.value = 3200; ret.gain.value = 0.32;
      send.connect(tone).connect(conv).connect(ret).connect(fxBus);
      audio.verb = send;
    } catch (e) { audio.verb = null; }
    ensureAmbience(); vocesStart();
  }
  if ((audio.ac.state === 'suspended' || audio.ac.state === 'interrupted') && !(window.OfflineAudioContext && audio.ac instanceof OfflineAudioContext)) {
    try { const r = audio.ac.resume(); if (r && r.catch) r.catch(() => { /* a later touch tries again */ }); } catch (e) { /* later */ }
  }
}
// another tab: the speakers go quiet at once (the round is paused anyway), and come back with the page
document.addEventListener('visibilitychange', () => {
  if (!audio || !audio.ac.suspend) return;
  try { if (document.hidden) audio.ac.suspend(); else audio.ac.resume(); } catch (e) { /* ignore */ }
});
function applyLevels() {
  if (!audio) return;
  const t = audio.ac.currentTime;
  try {
    audio.master.gain.setTargetAtTime(muted ? 0 : tune.volume, t, 0.02);
    audio.out.gain.setTargetAtTime(SND.sfx * FX_K, t, 0.03); audio.ui.gain.setTargetAtTime(SND.sfx, t, 0.03);
    audio.music.gain.setTargetAtTime(SND.music, t, 0.03);
  } catch (e) { audio.master.gain.value = muted ? 0 : tune.volume; }
}
function setMuted(m) { muted = m; applyLevels(); saveSound(); }
addEventListener('tune', () => applyLevels()); // a 'tune' event means a value moved: the volume follows
function soundPct(v) { return v <= 0 ? 'APAGADA' : Math.round(v * 100) + '%'; }
function setMusicLevel(v) {
  SND.music = Math.round(Math.max(0, Math.min(1, v)) * 10) / 10;
  if (SND.music > 0) SND.lastMusic = SND.music;
  if (muted && SND.music > 0) muted = false;    // turning a level up means the player wants to hear it
  applyLevels(); saveSound();
}
function setSfxLevel(v) {
  SND.sfx = Math.round(Math.max(0, Math.min(1, v)) * 10) / 10;
  if (SND.sfx > 0) SND.lastSfx = SND.sfx;
  if (muted && SND.sfx > 0) muted = false;
  applyLevels(); saveSound();
  sfx('punchHit', 0.6); // so the player hears the new level
}
function stepMusic(d) { setMusicLevel(SND.music + d * 0.1); }
function stepSfx(d) { setSfxLevel(SND.sfx + d * 0.1); }
function toggleMusic() { setMusicLevel(SND.music > 0 ? 0 : (SND.lastMusic || 0.7)); }
function toggleSfx() { setSfxLevel(SND.sfx > 0 ? 0 : (SND.lastSfx || 1)); }
// big hits press the music down for a moment, so the crash is heard
function duckMusic(amount, secs) {
  if (!audio || !audio.duck) return;
  try {
    const g = audio.duck.gain, t = audio.ac.currentTime, lo = 1 - amount;
    g.cancelScheduledValues(t); g.setValueAtTime(Math.min(1, g.value), t);
    g.linearRampToValueAtTime(lo, t + 0.03); g.setTargetAtTime(1, t + 0.05, secs / 3);
  } catch (e) { /* ignore */ }
}

// ---- buffers made once: white noise, and a crackle (sparse sharp grains: rubble, fire, debris) --------------------------
function noiseBuf() {
  if (!audio.noise) {
    const ac = audio.ac, n = Math.floor(ac.sampleRate * 1), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
    let s = 12345;
    for (let i = 0; i < n; i++) { s = (s * 1664525 + 1013904223) | 0; d[i] = ((s >>> 8) / 8388608) - 1; }
    audio.noise = b;
  }
  return audio.noise;
}
function crackleBuf() {
  if (!audio.crackle) {
    const ac = audio.ac, n = Math.floor(ac.sampleRate * 2), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
    let s = 4242, env = 0, amp = 0;
    for (let i = 0; i < n; i++) {
      s = (s * 1664525 + 1013904223) | 0;
      const r = (s >>> 8) / 16777216;
      if (r < 0.0016) { env = 1; amp = 0.3 + ((s >>> 3) & 255) / 255 * 0.7; }   // a grain starts
      env *= 0.985;
      s = (s * 1664525 + 1013904223) | 0;
      d[i] = (((s >>> 8) / 8388608) - 1) * env * amp;
    }
    audio.crackle = b;
  }
  return audio.crackle;
}
let _sndShape = null, _sndCurve = null;
function sndShaper() { // a soft clip: warmth and grit on roars, booms and the ray (one per sound, through its own strip)
  if (!_sndShape) {
    if (!_sndCurve) { const n = 1024; _sndCurve = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; _sndCurve[i] = Math.tanh(x * 2.6) / Math.tanh(2.6); } }
    const w = audio.ac.createWaveShaper(); w.curve = _sndCurve; _sndShape = w; w.connect(sndOut());
  }
  return _sndShape;
}
function sndOut() { return SND.dest || audio.out; }

// ---- building blocks: each starts `at` seconds from now and goes to the sound being built ----------------------------------
const sndNow = () => audio.ac.currentTime;
function sndEnv(g, t, vol, atk, dur) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(Math.max(0.0002, vol), t + atk);
  g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(atk + 0.005, dur));
}
function sndOsc(type, f0, f1, dur, vol, at, o) { // a tone that slides from f0 to f1
  o = o || {};
  const ac = audio.ac, t = sndNow() + (at || 0), s = ac.createOscillator(), g = ac.createGain();
  s.type = type; s.frequency.setValueAtTime(f0, t);
  if (f1 && f1 !== f0) s.frequency.exponentialRampToValueAtTime(Math.max(10, f1), t + (o.glide || dur));
  if (o.detune) s.detune.value = o.detune;
  if (o.vib) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = o.vib[0]; lg.gain.value = o.vib[1]; l.connect(lg).connect(s.frequency); l.start(t); l.stop(t + dur + 0.05); }
  sndEnv(g, t, vol, o.atk || 0.004, dur);
  let node = s;
  if (o.lp) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; f.Q.value = o.q || 0.7; node.connect(f); node = f; }
  if (o.bp) { const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = o.bp; f.Q.value = o.q || 2; node.connect(f); node = f; }
  node.connect(g).connect(o.dirt ? sndShaper() : sndOut()); s.start(t); s.stop(t + dur + 0.05);
  return s;
}
// noise through a filter that can slide: impacts, whooshes, rumbles, hiss. o: { type, f0, f1, q, atk, buf, rate, dirt }
function sndNoise(dur, vol, at, o) {
  o = o || {};
  const ac = audio.ac, t = sndNow() + (at || 0), src = ac.createBufferSource(), g = ac.createGain();
  src.buffer = o.buf === 'crackle' ? crackleBuf() : noiseBuf(); src.loop = true;
  if (o.rate) src.playbackRate.value = o.rate;
  let node = src;
  if (o.type) {
    const f = ac.createBiquadFilter(); f.type = o.type; f.Q.value = o.q || (o.type === 'bandpass' ? 1.2 : 0.7);
    f.frequency.setValueAtTime(o.f0, t);
    if (o.f1 && o.f1 !== o.f0) f.frequency.exponentialRampToValueAtTime(Math.max(20, o.f1), t + (o.glide || dur));
    node.connect(f); node = f;
  }
  if (o.hp) { const f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = o.hp; node.connect(f); node = f; }
  sndEnv(g, t, vol, o.atk || 0.003, dur);
  node.connect(g).connect(o.dirt ? sndShaper() : sndOut());
  src.start(t, Math.random() * 0.9); src.stop(t + dur + 0.05);
}
function sndThump(f0, f1, dur, vol, at) { // the weight of a hit; a phone's speaker can't play it, so a little of it goes higher up
  sndOsc('sine', f0, f1, dur, vol, at, { glide: dur * 0.6 });
  if (vol > 0.4) sndOsc('triangle', f0 * 3, Math.max(90, f1 * 3), dur * 0.45, vol * 0.2, at, { glide: dur * 0.35, lp: 900 });
}
function tone(freq, dur, type = 'square', vol = 0.3) { if (!audio || muted) return; try { sndOsc(type, freq, freq, dur, vol, 0); } catch (e) { /* ignore */ } }
const sndRnd = (a, b) => a + Math.random() * (b - a);
// a metal ring: a few partials that don't line up, each fading at its own pace
function sndMetal(f, dur, vol, at) {
  const parts = [[1, 1], [2.76, 0.6], [5.4, 0.4], [8.93, 0.25]];
  for (const [m, a] of parts) sndOsc('sine', f * m, f * m * 0.995, dur / Math.sqrt(m), vol * a, at, { atk: 0.002 });
}
// glass: tiny high pings scattered over a moment, over a bright hiss
function sndShards(n, vol, at, spread) {
  sndNoise(0.25, vol * 0.5, at, { type: 'highpass', f0: 4200 });
  for (let i = 0; i < n; i++) { const f = sndRnd(2600, 7200); sndOsc(i % 2 ? 'triangle' : 'sine', f, f * 0.97, sndRnd(0.05, 0.16), vol * sndRnd(0.25, 0.5), (at || 0) + sndRnd(0, spread || 0.25), { atk: 0.001 }); }
}

// ---- each monster's voice ---------------------------------------------------------------------------------------------
// pitch: the roar's root; f: two formants (the shape of the throat); growl: how much rasp; extra: its own touch
const VOICE = {
  reptil:     { pitch: 92,  f: [620, 1150], growl: 0.55, wave: 'sawtooth', step: 1.0,  extra: 'fire' },
  cangrejo:   { pitch: 210, f: [900, 2300], growl: 0.25, wave: 'square',   step: 0.85, extra: 'click' },
  golem:      { pitch: 52,  f: [380, 820],  growl: 0.8,  wave: 'sawtooth', step: 1.35, extra: 'rock' },
  pulpo:      { pitch: 130, f: [520, 980],  growl: 0.35, wave: 'triangle', step: 0.9,  extra: 'wet' },
  ala:        { pitch: 260, f: [1300, 2900], growl: 0.3, wave: 'sawtooth', step: 0.7,  extra: 'screech' },
  escarabajo: { pitch: 78,  f: [460, 1400], growl: 0.6,  wave: 'square',   step: 1.15, extra: 'buzz' },
  gorila:     { pitch: 66,  f: [440, 900],  growl: 0.5,  wave: 'sawtooth', step: 1.25, extra: 'chest' },
};
function sndVoice() { return VOICE[monKind] || VOICE.reptil; }
function roarSound(v, short) {
  const V = sndVoice(), ac = audio.ac, t = sndNow(), dur = short ? 0.42 : sndRnd(1.05, 1.3), p = V.pitch * sndRnd(0.94, 1.06);
  // the throat: two sources a little out of tune, rising then falling, with a wobble, through two formants and grit
  const bus = ac.createGain(); bus.gain.value = 1;
  const f1 = ac.createBiquadFilter(), f2 = ac.createBiquadFilter();
  f1.type = 'bandpass'; f1.frequency.value = V.f[0]; f1.Q.value = 3; f2.type = 'bandpass'; f2.frequency.value = V.f[1]; f2.Q.value = 4;
  const mix = ac.createGain(); mix.gain.value = 1;
  bus.connect(f1).connect(mix); bus.connect(f2).connect(mix);
  const low = ac.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = V.pitch * 3; bus.connect(low).connect(mix);
  // the vowel opens and closes: the formants slide up as the roar swells, down as it dies
  f1.frequency.setValueAtTime(V.f[0] * 0.7, t); f1.frequency.linearRampToValueAtTime(V.f[0] * 1.15, t + dur * 0.35); f1.frequency.linearRampToValueAtTime(V.f[0] * 0.6, t + dur);
  f2.frequency.setValueAtTime(V.f[1] * 0.8, t); f2.frequency.linearRampToValueAtTime(V.f[1] * 1.1, t + dur * 0.4); f2.frequency.linearRampToValueAtTime(V.f[1] * 0.7, t + dur);
  const g = ac.createGain(); sndEnv(g, t, 0.72 * v, short ? 0.03 : 0.12, dur);
  mix.connect(g).connect(sndShaper());
  for (const det of [-14, 9]) {
    const s = ac.createOscillator(); s.type = V.wave; s.detune.value = det;
    s.frequency.setValueAtTime(p * 0.8, t); s.frequency.linearRampToValueAtTime(p * 1.12, t + dur * 0.3); s.frequency.exponentialRampToValueAtTime(p * 0.62, t + dur);
    const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = sndRnd(5, 8); lg.gain.value = p * 0.06; l.connect(lg).connect(s.frequency);
    const sg = ac.createGain(); sg.gain.value = 0.5; s.connect(sg).connect(bus);
    s.start(t); s.stop(t + dur + 0.05); l.start(t); l.stop(t + dur + 0.05);
  }
  // the rasp: noise shaped by the same throat
  const n = ac.createBufferSource(), ng = ac.createGain(); n.buffer = noiseBuf(); n.loop = true; ng.gain.value = V.growl * 0.8;
  const am = ac.createOscillator(), amg = ac.createGain(); am.frequency.value = p * 0.5; amg.gain.value = V.growl * 0.6; am.connect(amg).connect(ng.gain); // the rattle in the throat
  n.connect(ng).connect(bus); n.start(t, Math.random()); n.stop(t + dur + 0.05); am.start(t); am.stop(t + dur + 0.05);
  sndThump(p * 1.6, p * 0.5, Math.min(0.9, dur * 0.7), 0.45 * v);       // the chest
  if (!short) {
    if (V.extra === 'screech') sndOsc('sawtooth', 1800, 2600, dur * 0.6, 0.05 * v, 0.05, { bp: 2400, q: 3, vib: [11, 60] });
    if (V.extra === 'click') for (let i = 0; i < 7; i++) sndNoise(0.025, 0.25 * v, 0.05 + i * 0.09 + sndRnd(0, 0.03), { type: 'bandpass', f0: sndRnd(3000, 4500), q: 4 });
    if (V.extra === 'rock') sndNoise(dur, 0.35 * v, 0, { buf: 'crackle', type: 'lowpass', f0: 900, rate: 0.5 });
    if (V.extra === 'wet') for (let i = 0; i < 6; i++) { const f = sndRnd(300, 700); sndOsc('sine', f, f * 2.2, 0.07, 0.12 * v, 0.1 + i * 0.13, { atk: 0.005 }); }
    if (V.extra === 'buzz') sndOsc('sawtooth', 140, 120, dur, 0.06 * v, 0, { lp: 900, vib: [38, 30] });
    if (V.extra === 'chest') for (let i = 0; i < 4; i++) { sndThump(110, 45, 0.16, 0.6 * v, dur * 0.55 + i * 0.13); sndNoise(0.06, 0.2 * v, dur * 0.55 + i * 0.13, { type: 'lowpass', f0: 600 }); }
    if (V.extra === 'fire') sndNoise(dur * 0.8, 0.12 * v, 0.1, { buf: 'crackle', type: 'highpass', f0: 1200 });
  }
}
function stepSound(v, mech) {
  const V = mech ? { step: 1.3, extra: 'mech' } : sndVoice(), w = V.step, p = sndRnd(0.9, 1.1);
  sndThump(62 * p / Math.sqrt(w), 22, 0.45 * w, 0.72 * v);                     // the ground takes the weight
  sndThump(30 * p, 16, 0.7 * w, 0.66 * v, 0.01);                              // the sub you feel
  sndNoise(0.16, 0.32 * v, 0, { type: 'lowpass', f0: 420 * p, q: 1.2 });        // the impact
  sndNoise(0.5 * w, 0.18 * v, 0.03, { buf: 'crackle', type: 'lowpass', f0: 1800, f1: 600 }); // grit and gravel jumping
  if (V.extra === 'click') sndNoise(0.03, 0.16 * v, 0, { type: 'bandpass', f0: 3800, q: 5 });          // chitin on asphalt
  if (V.extra === 'rock') sndNoise(0.35, 0.3 * v, 0.01, { buf: 'crackle', type: 'bandpass', f0: 700, q: 0.8, rate: 0.6 }); // stone grinding
  if (V.extra === 'wet') sndNoise(0.22, 0.2 * v, 0.02, { type: 'bandpass', f0: 500, f1: 1800, q: 3 });   // a slap and a squelch
  if (V.extra === 'buzz' || V.extra === 'chest') sndNoise(0.05, 0.12 * v, 0, { type: 'bandpass', f0: 1600, q: 2 });
  if (V.extra === 'mech') { sndMetal(sndRnd(140, 170), 0.5, 0.12 * v, 0.02); sndNoise(0.4, 0.14 * v, 0.06, { type: 'bandpass', f0: 2400, f1: 900, q: 1.5 }); } // a clank and its hydraulics
}
function boomSound(v) {
  const big = v > 0.75;
  sndNoise(0.05, 0.9 * v, 0, { type: 'highpass', f0: 1200 });                                   // the crack
  sndNoise(1.1 + v * 0.8, 0.9 * v, 0, { type: 'lowpass', f0: 4200, f1: 160, glide: 0.9, dirt: true }); // the blast rolling off
  sndThump(90, 24, 0.9 + v * 0.5, 1.0 * v);                                                     // the punch in the chest
  sndThump(46, 18, 1.4, 0.7 * v, 0.02);
  sndNoise(1.6 + v, 0.22 * v, 0.15, { buf: 'crackle', type: 'bandpass', f0: 1500, f1: 500, q: 0.8 }); // burning bits falling
  if (big) sndNoise(2.2, 0.18 * v, 0.25, { type: 'lowpass', f0: 300, f1: 80, q: 0.8 });             // the long rumble after
}
function collapseSound(v) {
  const big = v > 0.7;
  sndNoise(0.06, 0.6 * v, 0, { type: 'bandpass', f0: 1800, q: 1 });                                // the first crack
  sndThump(64, 20, 1.3, 0.8 * v); sndThump(36, 16, 1.8, 0.75 * v, 0.06);
  sndNoise(1.8, 0.55 * v, 0.02, { type: 'lowpass', f0: 1100, f1: 140, glide: 1.6, dirt: true });   // the building coming down
  sndNoise(2.0 + v, 0.42 * v, 0.1, { buf: 'crackle', type: 'lowpass', f0: 2600, f1: 700, glide: 1.8 }); // concrete breaking all the way down
  for (let i = 0; i < 5; i++) sndNoise(sndRnd(0.05, 0.12), 0.35 * v, 0.15 + i * 0.22 + sndRnd(0, 0.1), { type: 'bandpass', f0: sndRnd(1500, 3500), q: 2 }); // snaps
  if (big) {
    sndOsc('sawtooth', 130, 52, 1.3, 0.08 * v, 0.05, { lp: 500 });                               // the frame groans as it bends
    sndShards(6, 0.18 * v, 0.2, 0.6);                                                               // the last windows go
    sndNoise(1.6, 0.12 * v, 1.0, { type: 'bandpass', f0: 600, f1: 200, q: 0.8 });                  // the dust cloud
  }
}
function winSound() { // a short brass fanfare, on the audio clock
  const N = [[523, 0, 0.18], [659, 0.15, 0.18], [784, 0.3, 0.18], [1046, 0.45, 0.7]];
  for (const [f, at, d] of N) for (const det of [-6, 6]) sndOsc('sawtooth', f, f, d, 0.06, at, { lp: 2400, detune: det, atk: 0.02 });
  for (const f of [523, 659, 784]) sndOsc('triangle', f, f, 0.9, 0.05, 0.45, { atk: 0.02 });
  sndNoise(0.9, 0.05, 0.45, { type: 'highpass', f0: 6000 });                                   // a cymbal
  sndThump(130, 50, 0.4, 0.4, 0.45);
}
function loseSound() { // four notes down, the last one wavers and fades
  const N = [[330, 0], [294, 0.24], [262, 0.48], [196, 0.75]];
  N.forEach(([f, at], i) => sndOsc('sawtooth', f, i === 3 ? f * 0.94 : f, i === 3 ? 1.1 : 0.24, 0.07, at, { lp: 1400, atk: 0.02, vib: i === 3 ? [5, 6] : null }));
  sndThump(90, 30, 0.8, 0.4, 0.75);
}

// ---- where a sound is: pan, distance and the echo ----------------------------------------------------------------------
// how much of each sound goes to the city's echo (big ones carry)
const VERB = { boom: 0.6, collapse: 0.55, roar: 0.5, stomp: 0.45, siren: 0.7, jet: 0.5, laser: 0.5, ray: 0.55, shell: 0.45, shot: 0.3,
  cry_hi: 0.5, cry_lo: 0.5, order: 0.5, ouch: 0.1, bark: 0.3, skid: 0.25, whistle: 0.2, wings: 0.15, clang: 0.4, missile: 0.35, step: 0.2, mechStep: 0.3, punchHit: 0.25, crash: 0.25, glass: 0.2, car: 0.3, splash: 0.25, tsunami: 0.5, honk: 0.35, alarm: 0.4, tree: 0.25, zap: 0.35 };
// the least time between two of the same sound, so a burst of hits doesn't pile into noise
const GAP = { cry_hi: 0.8, cry_lo: 0.8, order: 5, empty: 0.4, radio: 6, ouch: 0.14, bark: 0.3, skid: 0.35, whistle: 0.25, whiz: 0.1, wings: 0.4, tree: 0.05, shot: 0.03, crash: 0.06, glass: 0.07, hit: 0.05, step: 0.06, beep: 0.08, boom: 0.04, collapse: 0.1, honk: 0.4, car: 0.05, zap: 0.06, ui_move: 0.03, ui_change: 0.04, ui_ok: 0.06, ui_open: 0.06, ui_back: 0.06 };
// what the player must hear over any crash, and how much louder than it is made
const CLEAR = { combo: 5, comboDown: 2.5, mision: 3.2, premio: 2.4, ready: 3.6, beep: 3.5, win: 1.3, ui_move: 2.4, ui_change: 2.4, ui_ok: 2.4, ui_open: 2.4, ui_back: 2.4 };
const GLOBAL = new Set(['ready','mision', 'premio', 'apagon', 'combo', 'comboDown', 'titan', 'titanOut', 'fury', 'beep', 'siren', 'win', 'lose', 'ui_move', 'ui_change', 'ui_ok', 'ui_open', 'ui_back', 'jet', 'foto']); // heard the same everywhere
function placeOf(name) { // { gain, pan, lp } for the sound being built
  const out = { gain: 1, pan: 0, lp: 0 };
  if (GLOBAL.has(name) || typeof M === 'undefined' || !M) return out;
  const online = typeof NET !== 'undefined' && NET.on && NET.L && PL.n > 1 && PL.list.length > 1;   // online: heard from this phone's own monster
  const two = !online && typeof PL !== 'undefined' && PL.n > 1;
  let pos = SND.pos;
  if (online && !pos && M !== ownP().M) pos = { x: M.x, z: M.z };   // the other monster's roar and steps come from where it is
  if (!pos) { // the monster's own sounds: centred, or on its half of the screen
    if (two) { const i = PL.list.findIndex(p => p.M === M); if (i >= 0) out.pan = i === 0 ? -0.45 : 0.45; }
    return out;
  }
  let d, pan;
  if (two) {
    const d0 = Math.hypot(PL.list[0].M.x - pos.x, PL.list[0].M.z - pos.z), d1 = Math.hypot(PL.list[1].M.x - pos.x, PL.list[1].M.z - pos.z);
    d = Math.min(d0, d1); pan = 0.6 * (d0 - d1) / (d0 + d1 + 1);
  } else {
    const me = online ? ownP() : null, LM = me ? me.M : M, C = me && M !== me.M && me.cam.look ? me.cam : cam;
    const lx = LM.x, lz = LM.z;                    // listen at the monster, look along the camera
    d = Math.hypot(pos.x - lx, pos.z - lz);
    let fx = C.look[0] - C.pos[0], fz = C.look[2] - C.pos[2]; const fl = Math.hypot(fx, fz) || 1; fx /= fl; fz /= fl;
    const rx = -fz, rz = fx, sx = (pos.x - lx) / (d || 1), sz = (pos.z - lz) / (d || 1);
    pan = (sx * rx + sz * rz) * Math.min(1, d / 14) * 0.85;
  }
  const far = Math.max(0, d - 12) / 55;
  out.gain = Math.max(0.1, 1 / (1 + far * far));
  out.pan = Math.max(-0.9, Math.min(0.9, pan));
  out.lp = d > 18 ? Math.max(700, 16000 * Math.exp(-d / 70)) : 0;  // far away: the top end is lost
  return out;
}
function sfxAt(name, v, x, z) { SND.pos = { x, z }; sfx(name, v); SND.pos = null; }

// ---- the ones built beforehand (voces.js, ruidos.js): true when that sound was ready ------------------------------------------
function sfxBuilt(name, v) {
  switch (name) {
    case 'shot': case 'rocket': case 'whiz': case 'honk': case 'skid': case 'hydrant': case 'tree': case 'wings': case 'crash': case 'glass': return rzPlay(name, v);
    case 'whistle': return rzPlay(name, v, 0, { rate: 1 });
    case 'clang': return rzPlay(name, v);
    case 'shell': return rzPlay(name, v);
    case 'boom': if (!rzPlay(name, v, 0, { rate: 1.22 - 0.27 * v })) return false; duckMusic(0.3 + 0.3 * v, 0.8); return true;   // a small one is higher and shorter
    case 'collapse': if (!rzPlay(name, v, 0, { rate: 1.38 - 0.42 * v })) return false; duckMusic(0.35 + 0.25 * v, 1.0); return true;
    case 'car': if (!rzPlay(name, v)) return false; if (Math.random() < 0.3) rzPlay('alarm', v, 0.35); return true;   // now and then its alarm goes off
    case 'missile': if (!voPick('rocket')) return false; for (let i = 0; i < 6; i++) rzPlay('rocket', 0.55 * v, i * 0.09); return true;
    case 'siren': return rzPlay('sirena', 0.4 * v, 0, { rate: 0.6, fade: 0.8 });   // the alert goes up: an air raid siren over the city
    // people, soldiers and dogs
    case 'cry_hi': case 'cry_lo': rzPlay(name, 0.2 * v); return true;
    case 'ouch': sndOsc('sine', sndRnd(480, 600), 170, 0.1, 0.2 * v, 0, { atk: 0.002 }); sndNoise(0.05, 0.1 * v, 0, { type: 'bandpass', f0: 1100, q: 1.2 }); return true;   // a soldier under the foot: a small pop, as in a cartoon
    case 'order': rzPlay('silbato', 0.2 * v); return true;   // the officer calls them with his whistle
    case 'bark': rzPlay(name, 0.42 * v); return true;
    case 'radio': // a soldier's radio: static, two tones, static
      sndNoise(0.07, 0.2 * v, 0, { type: 'bandpass', f0: 2300, q: 1.4 }); sndNoise(0.5, 0.05 * v, 0.06, { type: 'bandpass', f0: 1800, q: 1 }); sndOsc('square', 880, 880, 0.09, 0.05 * v, 0.14, { bp: 1500 }); sndOsc('square', 1175, 1175, 0.13, 0.05 * v, 0.26, { bp: 1500 }); sndNoise(0.12, 0.16 * v, 0.5, { type: 'bandpass', f0: 2600, q: 1.1 });
      return true;
    default: return false;
  }
}

// ---- the sounds ------------------------------------------------------------------------------------------------------
function sfx(name, v) {
  if (!audio || muted || SND.sfx <= 0) return;
  v = v === undefined ? 1 : v;
  const ac = audio.ac, t = ac.currentTime;
  if (t - (SND.last[name] || -9) < (GAP[name] || 0.012)) return;
  while (SND.recent.length && SND.recent[0] < t - 0.12) SND.recent.shift();
  if (SND.recent.length > 22 && !GLOBAL.has(name) && name !== 'boom' && name !== 'collapse' && name !== 'roar') return; // too much at once: the small ones wait
  SND.last[name] = t; SND.recent.push(t);
  let chain = null;
  try { // this sound's own strip: distance, muffle, pan, and a send to the echo
    const P = placeOf(name);
    chain = ac.createGain(); chain.gain.value = P.gain * (CLEAR[name] || 1);
    let node = chain;
    if (P.lp) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = P.lp; node.connect(f); node = f; }
    if (ac.createStereoPanner && P.pan) { const p = ac.createStereoPanner(); p.pan.value = P.pan; node.connect(p); node = p; }
    node.connect(CLEAR[name] ? audio.ui : audio.out);
    if (audio.verb && VERB[name]) { const s = ac.createGain(); s.gain.value = VERB[name] * (P.lp ? 1.4 : 1); node.connect(s).connect(audio.verb); }
    SND.dest = chain; _sndShape = null;   // grit made in this call goes through this strip too
    // a moment later every node of this sound has stopped: let them go
    setTimeout(() => { try { chain.disconnect(); } catch (e) { /* gone */ } }, 6000);
  } catch (e) { SND.dest = null; }
  try {
    if (!sfxBuilt(name, v)) switch (name) {
      // the monster
      case 'swing': sndNoise(0.22, 0.75 * v, 0, { type: 'bandpass', f0: 350, f1: 1600, glide: 0.12, q: 1.6, atk: 0.06 }); sndNoise(0.18, 0.3 * v, 0.08, { type: 'bandpass', f0: 1600, f1: 500, q: 1.6 }); break;
      case 'punchHit':
        sndNoise(0.03, 0.7 * v, 0, { type: 'highpass', f0: 1800 });                         // the crack of the hit
        sndThump(150, 45, 0.3, 0.7 * v); sndThump(70, 30, 0.45, 0.55 * v);
        sndNoise(0.35, 0.45 * v, 0, { type: 'lowpass', f0: 1300, f1: 300, dirt: true });
        if (!rzPlay('crash', 0.8 * v, 0.01)) sndNoise(0.6, 0.3 * v, 0.02, { buf: 'crackle', type: 'lowpass', f0: 3000, f1: 900 });  // what it broke, crumbling
        duckMusic(0.25, 0.3); break;
      case 'stomp':
        sndNoise(0.05, 0.6 * v, 0, { type: 'lowpass', f0: 2500 });
        sndThump(95, 24, 0.7, 1.0 * v); sndThump(46, 16, 1.2, 0.9 * v, 0.02);
        sndNoise(0.8, 0.55 * v, 0, { type: 'lowpass', f0: 600, f1: 120, dirt: true });
        sndNoise(1.1, 0.3 * v, 0.06, { type: 'bandpass', f0: 420, f1: 70, q: 0.9 });             // the shock rolling out over the ground
        if (!rzPlay('crash', 0.9 * v, 0.04, { rate: 0.72 })) sndNoise(1.2, 0.32 * v, 0.05, { buf: 'crackle', type: 'lowpass', f0: 2600, f1: 600 });    // everything around rattles
        duckMusic(0.45, 0.6); break;
      case 'step': stepSound(v, false); break;
      case 'mechStep': stepSound(v, true); break;
      case 'roar': roarSound(v, false); duckMusic(0.4, 1.0); break;
      case 'hurt': roarSound(0.55 * v, true); sndThump(200, 70, 0.25, 0.5 * v); sndNoise(0.08, 0.3 * v, 0, { type: 'highpass', f0: 1500 }); break;
      case 'hit': sndOsc('sine', sndRnd(1300, 1700), 700, 0.05, 0.06 * v, 0, { atk: 0.001 }); sndNoise(0.03, 0.1 * v, 0, { type: 'bandpass', f0: 3000, q: 3 }); break; // a bullet off the hide
      case 'empty': sndOsc('square', 220, 150, 0.12, 0.06 * v, 0, { lp: 900 }); sndOsc('square', 150, 110, 0.16, 0.06 * v, 0.11, { lp: 700 }); break;
      case 'splash':
        sndNoise(0.12, 0.45 * v, 0, { type: 'lowpass', f0: 900 }); sndThump(80, 30, 0.5, 0.5 * v);
        sndNoise(1.1, 0.4 * v, 0.02, { type: 'bandpass', f0: 600, f1: 2600, glide: 0.25, q: 0.9 });
        sndNoise(1.4, 0.25 * v, 0.3, { type: 'highpass', f0: 2500 });                               // the spray falling back
        for (let i = 0; i < 6; i++) { const f = sndRnd(350, 900); sndOsc('sine', f, f * 2, 0.06, 0.08 * v, 0.2 + sndRnd(0, 0.8), { atk: 0.004 }); } // bubbles
        break;
      case 'tsunami': // agua.js: the swell coming in from far off, the wave breaking over the quay, the water rushing up the streets
        sndNoise(2.2, 0.5 * v, 0, { type: 'lowpass', f0: 180, f1: 900, glide: 2.0, atk: 1.7 });
        sndOsc('sine', 38, 55, 2.2, 0.35 * v, 0, { atk: 1.6 });
        sndNoise(0.5, 0.75 * v, 2.0, { type: 'lowpass', f0: 2400, f1: 400, dirt: true }); sndThump(70, 28, 1.2, 0.8 * v, 2.0);
        sndNoise(4.5, 0.42 * v, 2.05, { type: 'bandpass', f0: 1400, f1: 500, glide: 4.2, q: 0.6, atk: 0.08 });     // the rush up the streets
        sndNoise(3.2, 0.22 * v, 2.2, { type: 'highpass', f0: 3200, atk: 0.2 });                                      // the spray
        for (let i = 0; i < 9; i++) { const f = sndRnd(250, 700); sndOsc('sine', f, f * 2.2, 0.07, 0.06 * v, 2.3 + sndRnd(0, 3), { atk: 0.004 }); }   // things bobbing
        duckMusic(0.5, 3.5); break;
      case 'zap': // the chain of lightning: a sharp electric snap and a buzz
        sndNoise(0.04, 0.5 * v, 0, { type: 'highpass', f0: 2500 });
        sndOsc('sawtooth', sndRnd(900, 1500), 180, 0.18, 0.08 * v, 0, { lp: 5000 });
        sndOsc('square', 60, 60, 0.25, 0.05 * v, 0, { lp: 1200, vib: [50, 40] });
        sndNoise(0.3, 0.2 * v, 0.02, { buf: 'crackle', type: 'highpass', f0: 2000 }); break;
      case 'ray': // the monster's beam: a quick rise, then a roaring blast that tears down the street
        sndOsc('sawtooth', 300, 2400, 0.14, 0.06 * v, 0);
        for (const det of [-25, 0, 25]) sndOsc('sawtooth', 900, 140, 1.0, 0.07 * v, 0.1, { detune: det, lp: 4000, glide: 0.9, dirt: true });
        sndNoise(1.2, 0.6 * v, 0.1, { type: 'bandpass', f0: 3000, f1: 400, q: 0.8, dirt: true });
        sndThump(110, 26, 1.1, 1.0 * v, 0.1); sndThump(50, 18, 1.6, 0.8 * v, 0.12);
        duckMusic(0.6, 1.2); break;
      case 'ready': [784, 988, 1175, 1568].forEach((f, i) => { sndOsc('triangle', f, f, 0.25, 0.07, i * 0.06, { atk: 0.004 }); sndOsc('sine', f * 2, f * 2, 0.15, 0.03, i * 0.06 + 0.02); }); break;
      // the peaks of a round (emocion.js)
      case 'combo': { // one level up: a note higher each time
        const f = [523, 523, 587, 659, 784, 880, 1047, 1175, 1319][HX.combo.lv] || 1319;
        sndOsc('square', f, f, 0.09, 0.05 * v, 0, { lp: 5200, atk: 0.002 }); sndOsc('triangle', f * 1.5, f * 1.5, 0.24, 0.09 * v, 0.07, { atk: 0.004 }); break; }
      case 'comboDown': sndOsc('square', 392, 247, 0.2, 0.06 * v, 0, { lp: 1500 }); sndOsc('triangle', 196, 123, 0.3, 0.1 * v, 0.05); break;
      case 'titan': // it grows: the ground first, then a chord that climbs, and the roar over it all
        sndThump(90, 20, 1.8, 1.0 * v); sndThump(48, 16, 2.2, 0.8 * v, 0.05);
        [131, 196, 262, 330, 392].forEach((f, i) => sndOsc('sawtooth', f / 2, f, 1.3, 0.05 * v, i * 0.05, { lp: 2800, glide: 0.45, dirt: true }));
        sndNoise(1.5, 0.4 * v, 0, { type: 'bandpass', f0: 200, f1: 3600, glide: 0.7, q: 0.8, dirt: true });
        roarSound(v, false); duckMusic(0.5, 0.9); break;
      case 'titanOut': sndOsc('sawtooth', 392, 98, 0.9, 0.06 * v, 0, { lp: 1700, glide: 0.8 }); sndThump(70, 22, 0.9, 0.6 * v); break;
      case 'fury': // no health left: two heartbeats and a low growl
        for (const at of [0, 0.62]) { sndThump(72, 30, 0.28, 1.0 * v, at); sndThump(60, 26, 0.3, 0.7 * v, at + 0.2); }
        sndOsc('sawtooth', 104, 78, 1.5, 0.08 * v, 0, { lp: 650, dirt: true, vib: [6, 6] }); sndOsc('square', 622, 587, 0.5, 0.04 * v, 0, { lp: 2200 }); sndOsc('square', 622, 587, 0.5, 0.04 * v, 0.62, { lp: 2200 });
        duckMusic(0.8, 1.4); break;
      // missions and surprises (misiones.js, sorpresas.js)
      case 'mision': [659, 988].forEach((f, i) => { sndOsc('triangle', f, f, 0.22, 0.11 * v, i * 0.1, { atk: 0.004 }); sndOsc('square', f, f, 0.08, 0.03 * v, i * 0.1, { lp: 4000 }); }); break;
      case 'premio': [784, 988, 1175, 1568, 1976].forEach((f, i) => { sndOsc('triangle', f, f, 0.3, 0.1 * v, i * 0.07, { atk: 0.004 }); sndOsc('square', f / 2, f / 2, 0.12, 0.03 * v, i * 0.07, { lp: 3500 }); }); sndNoise(0.5, 0.08 * v, 0.28, { type: 'highpass', f0: 6000 }); break;
      case 'trueno': // lightning close by: the crack, then the roll
        sndNoise(0.05, 0.9 * v, 0, { type: 'highpass', f0: 1800 }); sndNoise(0.3, 0.6 * v, 0.02, { type: 'bandpass', f0: 1600, f1: 300, q: 0.7, dirt: true });
        sndThump(90, 24, 1.2, 0.8 * v, 0.04); sndNoise(1.7, 0.4 * v, 0.1, { type: 'lowpass', f0: 420, f1: 90, dirt: true }); duckMusic(0.3, 0.6); break;
      case 'apagon': sndOsc('sawtooth', 220, 40, 1.4, 0.08 * v, 0, { lp: 1400, glide: 1.2 }); sndOsc('square', 120, 30, 1.2, 0.05 * v, 0.05, { lp: 700, glide: 1.1 }); sndNoise(0.08, 0.3 * v, 0, { type: 'highpass', f0: 2500 }); break;
      case 'tren': for (const [at, d] of [[0, 0.35], [0.45, 0.9]]) for (const f of [311, 370, 466]) sndOsc('sawtooth', f, f * 0.98, d, 0.045 * v, at, { lp: 2400, atk: 0.03 }); break;   // its whistle: three notes together
      // the city
      case 'crash': // concrete giving way under a hand or a foot
        sndNoise(0.04, 0.4 * v, 0, { type: 'bandpass', f0: sndRnd(1200, 2400), q: 1.5 });
        sndNoise(0.4, 0.4 * v, 0, { type: 'lowpass', f0: sndRnd(1100, 1600), f1: 300 });
        sndNoise(0.55, 0.32 * v, 0.02, { buf: 'crackle', type: 'lowpass', f0: 3200, f1: 1000 });
        sndThump(sndRnd(90, 120), 40, 0.25, 0.3 * v); break;
      case 'glass': sndShards(Math.round(4 + 5 * v), 0.22 * v, 0, 0.18); break;
      case 'collapse': collapseSound(v); duckMusic(0.35 + 0.25 * v, 1.0); break;
      case 'boom': boomSound(v); duckMusic(0.3 + 0.3 * v, 0.8); break;
      case 'car': // a car flattened: the roof folds, the windows burst, and now and then its alarm goes off
        sndNoise(0.05, 0.5 * v, 0, { type: 'bandpass', f0: 2200, q: 1 });
        sndMetal(sndRnd(260, 340), 0.35, 0.08 * v, 0); sndNoise(0.4, 0.35 * v, 0, { type: 'lowpass', f0: 1400, f1: 400 });
        sndThump(120, 50, 0.25, 0.35 * v); sndShards(5, 0.16 * v, 0.02, 0.15);
        if (Math.random() < 0.3) for (let i = 0; i < 6; i++) { sndOsc('square', 700, 1150, 0.3, 0.035 * v, 0.35 + i * 0.32, { lp: 2600, glide: 0.28 }); }
        break;
      case 'honk': sndOsc('square', 420, 420, 0.16, 0.05 * v, 0, { lp: 1800 }); sndOsc('square', 334, 334, 0.16, 0.05 * v, 0, { lp: 1800 }); sndOsc('square', 420, 420, 0.22, 0.05 * v, 0.22, { lp: 1800 }); sndOsc('square', 334, 334, 0.22, 0.05 * v, 0.22, { lp: 1800 }); break;
      case 'hydrant': sndNoise(0.06, 0.4 * v, 0, { type: 'bandpass', f0: 1500, q: 2 }); sndMetal(520, 0.3, 0.06 * v, 0); sndNoise(2.2, 0.22 * v, 0.03, { type: 'highpass', f0: 1800 }); break; // a clank, then the jet of water
      case 'tree': sndNoise(0.05, 0.4 * v, 0, { type: 'bandpass', f0: 2200, q: 2 }); sndOsc('sawtooth', 180, 90, 0.5, 0.04 * v, 0.03, { lp: 600, vib: [14, 10] }); sndNoise(0.5, 0.25 * v, 0.35, { type: 'bandpass', f0: 1200, f1: 400, q: 0.8 }); break; // crack, creak, the leaves
      // the army
      case 'shot': // a rifle: a sharp pop that the distance softens
        sndNoise(0.03, 0.4 * v, 0, { type: 'bandpass', f0: sndRnd(1400, 2200), q: 0.9 }); sndThump(sndRnd(260, 340), 90, 0.06, 0.18 * v); sndNoise(0.12, 0.08 * v, 0.01, { type: 'lowpass', f0: 900 }); break;
      case 'rocket': sndNoise(0.5, 0.3 * v, 0, { type: 'bandpass', f0: 800, f1: 3000, q: 1.5 }); sndNoise(0.04, 0.3 * v, 0, { type: 'highpass', f0: 1500 }); break;
      case 'shell': // a tank's cannon
        sndNoise(0.04, 0.8 * v, 0, { type: 'highpass', f0: 1000 }); sndThump(120, 36, 0.5, 0.8 * v);
        sndNoise(0.7, 0.45 * v, 0, { type: 'lowpass', f0: 1800, f1: 200, dirt: true }); break;
      case 'beep': sndOsc('square', 1175, 1175, 0.07, 0.06 * v, 0, { lp: 3500 }); sndOsc('square', 1175, 1175, 0.07, 0.06 * v, 0.1, { lp: 3500 }); break; // the warning before a shot lands
      case 'siren': // an air raid siren over the city: it winds up, wails twice and winds down
        for (let i = 0; i < 2; i++) {
          sndOsc('sawtooth', 280, 760, 0.7, 0.05 * v, i * 1.3, { lp: 1600, glide: 0.6, atk: 0.2 });
          sndOsc('sawtooth', 760, 330, 0.7, 0.05 * v, i * 1.3 + 0.62, { lp: 1600, atk: 0.05 });
          sndOsc('triangle', 560, 1520, 0.7, 0.04 * v, i * 1.3, { glide: 0.6, atk: 0.2 });
        }
        break;
      case 'jet': { // a fighter streaks across, left to right, its pitch falling as it passes
        const ac2 = audio.ac, t2 = sndNow(), p = ac2.createStereoPanner ? ac2.createStereoPanner() : null;
        if (p) { p.pan.setValueAtTime(-0.9, t2); p.pan.linearRampToValueAtTime(0.9, t2 + 1.8); p.connect(sndOut()); SND.dest = p; }
        sndNoise(1.9, 0.5 * v, 0, { type: 'bandpass', f0: 1200, f1: 3800, glide: 0.8, q: 1.1, atk: 0.7 });
        sndNoise(1.0, 0.5 * v, 0.8, { type: 'bandpass', f0: 3200, f1: 500, q: 1.1 });
        sndOsc('sawtooth', 1500, 1700, 0.85, 0.035 * v, 0, { lp: 3000, atk: 0.6 }); sndOsc('sawtooth', 1600, 600, 1.0, 0.035 * v, 0.85, { lp: 3000 });
        sndThump(70, 26, 1.0, 0.35 * v, 0.8); break;
      }
      // the bosses
      case 'clang': sndMetal(sndRnd(300, 380), 0.9, 0.16 * v, 0); sndNoise(0.05, 0.4 * v, 0, { type: 'highpass', f0: 2500 }); sndThump(160, 60, 0.3, 0.6 * v); sndNoise(0.4, 0.15 * v, 0.02, { buf: 'crackle', type: 'highpass', f0: 3000 }); break;
      case 'missile': for (let i = 0; i < 6; i++) { sndNoise(0.7, 0.22 * v, i * 0.09, { type: 'bandpass', f0: 600, f1: 3200, glide: 0.5, q: 1.6 }); sndNoise(0.03, 0.25 * v, i * 0.09, { type: 'highpass', f0: 2000 }); } break;
      case 'charge': // the boss winds up its laser: rising, faster and faster
        sndOsc('sawtooth', 110, 1400, 1.2, 0.07 * v, 0, { lp: 2500, vib: [9, 25], atk: 0.1 });
        sndOsc('square', 220, 2800, 1.2, 0.025 * v, 0, { lp: 4000, atk: 0.1 });
        sndNoise(1.2, 0.12 * v, 0, { type: 'bandpass', f0: 400, f1: 4000, q: 4, atk: 0.3 }); break;
      case 'laser':
        for (const det of [-30, 0, 30]) sndOsc('sawtooth', 1800, 120, 0.75, 0.09 * v, 0, { detune: det, lp: 5000, dirt: true });
        sndNoise(0.9, 0.55 * v, 0, { type: 'bandpass', f0: 2200, f1: 500, q: 0.8 }); sndThump(90, 28, 0.9, 0.9 * v);
        duckMusic(0.5, 0.9); break;
      // the end
      case 'win': winSound(); break;
      case 'lose': loseSound(); break;
      // the menus: small, soft, and each says what happened
      case 'ui_move': sndOsc('triangle', 1320, 1320, 0.035, 0.08 * v, 0, { atk: 0.001 }); break;
      case 'ui_change': sndOsc('square', 880, 880, 0.03, 0.05 * v, 0, { lp: 3000, atk: 0.001 }); sndOsc('square', 1175, 1175, 0.04, 0.05 * v, 0.035, { lp: 3000, atk: 0.001 }); break;
      case 'ui_open': sndOsc('triangle', 660, 990, 0.09, 0.11 * v, 0, { atk: 0.002 }); sndOsc('sine', 1320, 1320, 0.08, 0.03 * v, 0.05); break;
      case 'ui_back': sndOsc('triangle', 990, 620, 0.09, 0.11 * v, 0, { atk: 0.002 }); break;
      case 'foto': sndNoise(0.025, 0.22 * v, 0, { type: 'bandpass', f0: 4200, q: 1.4 }); sndNoise(0.04, 0.16 * v, 0.075, { type: 'bandpass', f0: 2400, q: 1.2 }); sndOsc('square', 2200, 1400, 0.02, 0.03 * v, 0.07, { lp: 5000 }); break;   // foto.js: the shutter
      case 'ui_ok': sndOsc('triangle', 784, 784, 0.07, 0.09 * v, 0, { atk: 0.002 }); sndOsc('triangle', 1175, 1175, 0.12, 0.09 * v, 0.06, { atk: 0.002 }); break;
      default: break;
    }
  } catch (e) { SND.errors = (SND.errors || 0) + 1; SND.lastError = name + ': ' + e; } // a sound never stops the game (tests read the count)
  SND.dest = null; _sndShape = null;
}

// ---- long sounds that follow the game: the city's air, a siren far off, fires, and the monster's special ---------------
// the special's sound for each monster: the filter on its noise, and a tone under it for some
const BREATH = {
  reptil:     { type: 'lowpass', f: 900, q: 0.8, crackle: 0.5, tone: null },            // a roaring flame that crackles
  cangrejo:   { type: 'highpass', f: 2600, q: 0.7, crackle: 0, tone: null },             // boiling steam
  golem:      { type: 'lowpass', f: 380, q: 2.5, crackle: 0.3, tone: ['sine', 48], wob: 3 }, // lava, thick and bubbling
  pulpo:      { type: 'bandpass', f: 1100, q: 1.2, crackle: 0, tone: null, wob: 7 },      // a jet of water
  ala:        { type: 'highpass', f: 3500, q: 0.7, crackle: 0.7, tone: ['sawtooth', 62] }, // electricity: buzz and sparks
  escarabajo: { type: 'lowpass', f: 600, q: 1.5, crackle: 0.2, tone: ['square', 38] },    // the charge: a deep engine-like drone
  gorila:     { type: 'highpass', f: 4800, q: 0.7, crackle: 0, tone: ['sine', 1800], wob: 0.6 }, // freezing air that rings
};
function ensureAmbience() {
  if (!audio || audio.amb) return;
  try {
    const ac = audio.ac, bus = audio.out;
    const loop = (buf) => { const s = ac.createBufferSource(); s.buffer = buf; s.loop = true; s.start(0, Math.random()); return s; };
    // the air: wind over the bay, slowly moving
    const wind = loop(noiseBuf()), wf = ac.createBiquadFilter(), wg = ac.createGain();
    wf.type = 'lowpass'; wf.frequency.value = 380; wf.Q.value = 0.6; wg.gain.value = 0; wind.connect(wf).connect(wg).connect(bus);
    // a siren somewhere far off, on and off
    const so = ac.createOscillator(), sf = ac.createBiquadFilter(), sg = ac.createGain();
    so.type = 'sawtooth'; so.frequency.value = 600; sf.type = 'lowpass'; sf.frequency.value = 1100; sg.gain.value = 0;
    so.connect(sf).connect(sg); sg.connect(bus); if (audio.verb) { const s = ac.createGain(); s.gain.value = 1.2; sg.connect(s).connect(audio.verb); }
    so.start();
    // the fires: crackling that grows with how much is burning
    const fire = loop(crackleBuf()), ff = ac.createBiquadFilter(), fg = ac.createGain();
    ff.type = 'highpass'; ff.frequency.value = 700; fg.gain.value = 0; fire.connect(ff).connect(fg).connect(bus);
    const roarF = loop(noiseBuf()), rf = ac.createBiquadFilter(), rg = ac.createGain();
    rf.type = 'lowpass'; rf.frequency.value = 260; rg.gain.value = 0; roarF.connect(rf).connect(rg).connect(bus);
    // the special: noise through the monster's filter, its crackle, and its tone
    const bn = loop(noiseBuf()), bf = ac.createBiquadFilter(), bg = ac.createGain();
    bf.type = 'lowpass'; bf.frequency.value = 900; bg.gain.value = 0; bn.connect(bf).connect(bg).connect(bus);
    const bc = loop(crackleBuf()), bcg = ac.createGain(); bcg.gain.value = 0; bc.connect(bcg).connect(bus);
    const bo = ac.createOscillator(), bof = ac.createBiquadFilter(), bog = ac.createGain();
    bo.type = 'sine'; bo.frequency.value = 50; bof.type = 'lowpass'; bof.frequency.value = 1200; bog.gain.value = 0; bo.connect(bof).connect(bog).connect(bus); bo.start();
    const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = 3; lg.gain.value = 0; lfo.connect(lg).connect(bf.frequency); lfo.start();
    // the special leans to its player's half in two players
    let bp = null; try { bp = ac.createStereoPanner(); bg.disconnect(); bcg.disconnect(); bog.disconnect(); bg.connect(bp); bcg.connect(bp); bog.connect(bp); bp.connect(bus); } catch (e) { bp = null; }
    audio.amb = { wg, wf, so, sg, fg, rg, bf, bg, bcg, bo, bog, lfo, lg, bp, kind: '', sirenT: 8 + Math.random() * 10, sirenOn: 0 };
  } catch (e) { audio.amb = {}; SND.errors = (SND.errors || 0) + 1; SND.lastError = 'ambience: ' + e; }
}
function ambience(playing, breathing) {
  if (!audio || !audio.amb || !audio.amb.wg) return;
  const A = audio.amb;
  try {
    const t = audio.ac.currentTime, tc = 0.08;
    const city = playing && scene === 'play';
    motoresTick(city);   // motores.js: what moves, and the crowd
    A.wg.gain.setTargetAtTime(scene === 'title' ? 0.05 : city ? 0.07 : 0.03, t, 0.5);
    A.wf.frequency.setTargetAtTime(300 + 160 * Math.sin(uiT * 0.23) + 90 * Math.sin(uiT * 0.71), t, 0.3);
    // the far siren: one wail every so often, while the round goes on
    A.sirenT -= STEP;
    if (A.sirenT <= 0) { A.sirenOn = A.sirenOn > 0 ? 0 : 7 + Math.random() * 4; A.sirenT = A.sirenOn || 14 + Math.random() * 16; }
    if (A.sirenOn > 0) A.sirenOn -= STEP;
    const wail = 520 + 260 * Math.sin(uiT * 1.7);
    A.so.frequency.setTargetAtTime(wail, t, 0.05);
    A.sg.gain.setTargetAtTime(city && A.sirenOn > 0 ? 0.012 * Math.min(1, A.sirenOn / 1.5) : 0, t, 0.6);
    // the fires
    const fires = typeof burning !== 'undefined' ? burning.length : 0, heat = city || scene === 'over' || scene === 'results' ? Math.min(1, fires / 40) : 0;
    A.fg.gain.setTargetAtTime(0.25 * heat, t, 0.4); A.rg.gain.setTargetAtTime(0.18 * heat, t, 0.5);
    // the special
    const k = monKind, B = BREATH[k] || BREATH.reptil;
    if (A.kind !== k) {
      A.kind = k; A.bf.type = B.type; A.bf.frequency.setValueAtTime(B.f, t); A.bf.Q.value = B.q;
      if (B.tone) { A.bo.type = B.tone[0]; A.bo.frequency.setValueAtTime(B.tone[1], t); }
      A.lfo.frequency.setValueAtTime(B.wob || 3, t); A.lg.gain.setValueAtTime(B.wob ? B.f * 0.3 : 0, t);
    }
    const on = breathing ? 1 : 0;
    A.bg.gain.setTargetAtTime(0.42 * on, t, on ? tc * 0.5 : tc);
    A.bcg.gain.setTargetAtTime(0.3 * B.crackle * on, t, tc);
    A.bog.gain.setTargetAtTime(B.tone ? 0.05 * on : 0, t, tc);
    if (A.bp) {
      let pan = 0;
      if (typeof PL !== 'undefined' && PL.n > 1 && !(typeof NET !== 'undefined' && NET.on)) { const a = PL.list[0].M.breathing, b = PL.list[1].M.breathing; pan = a && !b ? -0.45 : b && !a ? 0.45 : 0; }
      A.bp.pan.setTargetAtTime(pan, t, 0.05);
    }
  } catch (e) { SND.errors = (SND.errors || 0) + 1; SND.lastError = 'ambience: ' + e; }
}
