'use strict';
// Music: a chiptune loop made in code (square-wave lead, triangle bass, noise drums), scheduled a little
// ahead on the audio clock so it never stutters. It plays during the round, gets a lead line once the
// army arrives, and in the last minute it speeds up and the drums double. Against a boss the drums drive
// on every beat and the lead goes up an octave. In the menus it's soft: a warm chord underneath,
// the arpeggio, the bass and a slow tune, no drums.
// It goes to audio.js's MUSIC bus (its own volume in AJUSTES; at 0 nothing is even scheduled).

const MUS = { next: 0, step: 0, bus: null, on: false };
// A minor, four bars: Am, F, G, E. Each bar: bass root, and the chord's notes for the arpeggio (MIDI).
const PROG = [
  { root: 45, chord: [57, 60, 64, 69] },
  { root: 41, chord: [53, 57, 60, 65] },
  { root: 43, chord: [55, 59, 62, 67] },
  { root: 40, chord: [52, 56, 59, 64] },
];
// The lead: one note per eighth (0 = rest), over the four bars
const LEAD = [
  76, 0, 76, 74, 72, 0, 69, 0,   72, 0, 74, 72, 69, 0, 65, 0,
  67, 0, 71, 0, 74, 0, 72, 71,   68, 0, 71, 0, 76, 0, 75, 0,
];
// the menu's tune: a note every half bar, unhurried
const CALMA = [72, 76, 69, 72, 71, 74, 71, 68];
const BASS = [1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 1]; // which sixteenths the bass plays
const OCT = [0, 0, 12, 0, 0, 12, 0, 0, 0, 0, 12, 0, 0, 12, 0, 12];
const midi = n => 440 * Math.pow(2, (n - 69) / 12);

function musVoice(t, freq, dur, type, vol, echo) {
  const ac = audio.ac, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(MUS.tone || MUS.bus); o.start(t); o.stop(t + dur + 0.02);
  if (echo && MUS.echo) g.connect(MUS.echo);
}
function musPad(t, freq, dur, vol) { // a chord that swells and leaves
  const ac = audio.ac, g = ac.createGain(), f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1500;
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.3); g.gain.linearRampToValueAtTime(0.0001, t + dur);
  for (const d of [-7, 7]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = freq; o.detune.value = d; o.connect(f); o.start(t); o.stop(t + dur + 0.02); }
  f.connect(g).connect(MUS.bus);
}
function musSetup(ac) { // the bus, a soft top so the squares don't bite, and an echo for the lead
  MUS.bus = ac.createGain(); MUS.bus.gain.value = 0; MUS.bus.connect(audio.music || audio.out); MUS.next = ac.currentTime + 0.1;
  try {
    MUS.tone = ac.createBiquadFilter(); MUS.tone.type = 'lowpass'; MUS.tone.frequency.value = 5200; MUS.tone.Q.value = 0.5; MUS.tone.connect(MUS.bus);
    const d = ac.createDelay(1), fb = ac.createGain(), lp = ac.createBiquadFilter(), wet = ac.createGain();
    d.delayTime.value = 60 / 136 * 0.75; fb.gain.value = 0.32; lp.type = 'lowpass'; lp.frequency.value = 2200; wet.gain.value = 0.35;
    d.connect(lp).connect(fb).connect(d); lp.connect(wet).connect(MUS.bus);
    MUS.echo = d;
  } catch (e) { MUS.tone = null; MUS.echo = null; }
}
function musNoise(t, dur, vol, hp) {
  const ac = audio.ac, src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  src.buffer = noiseBuf(); f.type = 'highpass'; f.frequency.value = hp;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(MUS.bus); src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.02);
}
function musKick(t, vol) {
  const ac = audio.ac, o = ac.createOscillator(), g = ac.createGain();
  o.type = 'sine'; o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
  o.connect(g).connect(MUS.bus); o.start(t); o.stop(t + 0.2);
}
function musicLevel() { // how loud the music bus is: full in a round, soft in the menus, off at the end
  if (scene === 'play') return state && state.ending ? 0 : 1;
  if (scene === 'title') return 0.8;
  if (scene === 'pause') return 0.4;
  return 0;
}
function musicTick() {
  const off = !audio || !audio.ac || muted || (typeof SND !== 'undefined' && SND.music <= 0);
  if (off) { if (MUS.bus && audio) { MUS.bus.gain.setTargetAtTime(0, audio.ac.currentTime, 0.05); MUS.next = audio.ac.currentTime + 0.1; } return; }
  try {
    const ac = audio.ac;
    if (!MUS.bus) musSetup(ac);
    const lvl = musicLevel();
    const on = scene === 'play' && !!state, titan = on && HX.titan > 0, last = on && HX.fin > 0, fury = on && furyOn();   // emocion.js
    const menu0 = scene !== 'play';
    MUS.bus.gain.setTargetAtTime((titan ? 1.55 : last ? 1.5 : menu0 ? 2.7 : 1.35) * lvl, ac.currentTime, titan ? 0.05 : 0.15);
    if (lvl === 0) { MUS.next = ac.currentTime + 0.1; MUS.step = 0; return; }
    const left = scene === 'play' && state && timed() ? tune.roundTime - clockT() : 999;
    const final = left < 60 || titan || last, armed = scene === 'play' && state && state.t > 20, menu = scene !== 'play';
    const boss = scene === 'play' && typeof BOSS !== 'undefined' && BOSS.on && !BOSS.dead;
    const sixteenth = 60 / (titan ? 188 : last ? 176 : final ? 168 : boss ? 150 : menu ? 112 : 136) / 4;
    if (MUS.next < ac.currentTime) MUS.next = ac.currentTime + 0.02; // after a stall, start again from now
    while (MUS.next < ac.currentTime + 0.18) {
      const t = MUS.next, s = MUS.step % 16, bar = PROG[Math.floor(MUS.step / 16) % 4];
      if (fury) { if (s % 8 === 0 || s % 8 === 2) musKick(t, s % 8 ? 0.45 : 0.7); if (s === 0) musVoice(t, midi(bar.root), sixteenth * 14, 'triangle', 0.3); MUS.next += sixteenth; MUS.step = (MUS.step + 1) % 64; continue; }   // only a heart
      if (BASS[s] && (!menu || s % 4 === 0)) { const n = bar.root + OCT[s]; musVoice(t, midi(n), sixteenth * (menu ? 3.5 : 1.6), 'triangle', menu ? 0.2 : 0.3); musVoice(t, midi(n + 12), sixteenth * (menu ? 2.5 : 1.3), 'triangle', menu ? 0.05 : 0.1); }   // the octave over it is what a phone's speaker plays
      if (menu && s === 0) for (const n of bar.chord.slice(0, 3)) musPad(t, midi(n + 12), sixteenth * 17, 0.045);
      if (menu && s % 8 === 0) musVoice(t, midi(CALMA[Math.floor(MUS.step / 8) % 8]), sixteenth * 7, 'triangle', 0.09, true);
      musVoice(t, midi(bar.chord[s % 4] + (final && s % 8 >= 4 ? 12 : 0)), sixteenth * (menu ? 1.6 : 0.9), menu ? 'triangle' : 'square', menu ? 0.07 : 0.065, menu);
      if ((armed || boss) && s % 2 === 0) { const n = LEAD[(Math.floor(MUS.step / 2)) % LEAD.length]; if (n) musVoice(t, midi(n + (boss || titan ? 12 : 0)), sixteenth * 1.8, 'square', boss ? 0.075 : 0.09, true); }
      if (titan && s % 4 === 0) { musVoice(t, midi(bar.root - 12), sixteenth * 3.4, 'sawtooth', 0.16); musVoice(t, midi(bar.root + 7), sixteenth * 3, 'square', 0.05); }   // a giant's own weight under the tune
      if (!menu) {
        if (s % 8 === 0 || ((final || boss) && s % 4 === 0)) musKick(t, 0.5);
        if (s === 4 || s === 12) musNoise(t, 0.12, 0.22, 1200);
        if (s % 2 === 1) musNoise(t, 0.03, final || boss ? 0.09 : 0.06, 7000);
      } else if (s % 4 === 2) musNoise(t, 0.02, 0.03, 8000);
      MUS.next += sixteenth; MUS.step = (MUS.step + 1) % 64;
    }
  } catch (e) { /* an injected audio context may not do all of this: the game plays on without music */ }
}
