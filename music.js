'use strict';
// Music: a chiptune loop made in code (square-wave lead, triangle bass, noise drums), scheduled a little
// ahead on the audio clock so it never stutters. It plays during the round, gets a lead line once the
// army arrives, and in the last minute it speeds up and the drums double. Quiet in the menus.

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
const BASS = [1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 1]; // which sixteenths the bass plays
const OCT = [0, 0, 12, 0, 0, 12, 0, 0, 0, 0, 12, 0, 0, 12, 0, 12];
const midi = n => 440 * Math.pow(2, (n - 69) / 12);

function musVoice(t, freq, dur, type, vol) {
  const ac = audio.ac, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(MUS.bus); o.start(t); o.stop(t + dur + 0.02);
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
  if (scene === 'title') return 0.45;
  if (scene === 'pause') return 0.25;
  return 0;
}
function musicTick() {
  if (!audio || !audio.ac || muted) { if (MUS.bus && audio) MUS.bus.gain.setTargetAtTime(0, audio.ac.currentTime, 0.05); return; }
  try {
    const ac = audio.ac;
    if (!MUS.bus) { MUS.bus = ac.createGain(); MUS.bus.gain.value = 0; MUS.bus.connect(audio.out); MUS.next = ac.currentTime + 0.1; }
    const lvl = musicLevel();
    MUS.bus.gain.setTargetAtTime(0.55 * lvl, ac.currentTime, 0.15);
    if (lvl === 0) { MUS.next = ac.currentTime + 0.1; MUS.step = 0; return; }
    const left = scene === 'play' && state && timed() ? tune.roundTime - state.t : 999;
    const final = left < 60, armed = scene === 'play' && state && state.t > 20;
    const sixteenth = 60 / (final ? 168 : 136) / 4;
    if (MUS.next < ac.currentTime) MUS.next = ac.currentTime + 0.02; // after a stall, start again from now
    while (MUS.next < ac.currentTime + 0.18) {
      const t = MUS.next, s = MUS.step % 16, bar = PROG[Math.floor(MUS.step / 16) % 4];
      if (BASS[s]) musVoice(t, midi(bar.root + OCT[s]), sixteenth * 1.6, 'triangle', 0.34);
      musVoice(t, midi(bar.chord[s % 4] + (final && s % 8 >= 4 ? 12 : 0)), sixteenth * 0.9, 'square', 0.045);
      if (armed && s % 2 === 0) { const n = LEAD[(Math.floor(MUS.step / 2)) % LEAD.length]; if (n) musVoice(t, midi(n), sixteenth * 1.8, 'square', 0.06); }
      if (s % 8 === 0 || (final && s % 4 === 0)) musKick(t, 0.5);
      if (s === 4 || s === 12) musNoise(t, 0.12, 0.22, 1200);
      if (s % 2 === 1) musNoise(t, 0.03, final ? 0.09 : 0.06, 7000);
      MUS.next += sixteenth; MUS.step = (MUS.step + 1) % 64;
    }
  } catch (e) { /* an injected audio context may not do all of this: the game plays on without music */ }
}
