'use strict';
// The sounds that go with what moves: the helicopters' blades, the tanks' engines, the cars, a police siren, and the crowd.
// Each kind has one or two voices that never stop; every moment they go to the ones nearest to the monster, louder or
// softer, clearer or muffled, from the side they are on, and a little higher coming than going, as anything that passes by.

const MO = { v: {}, k: 0, d: new Map(), crowd: null };
const MO_KINDS = { heli: [2, 0.62], tank: [2, 0.42], auto: [2, 0.17], sirena: [1, 0.1] };   // how many voices, how loud
function moOf(kind) { // what makes that sound now: [thing, x, z, how loud it is right now]
  if (kind === 'heli') return ARMY.helis.map(h => [h, h.x, h.z, h.st === 'pass' ? 1.15 : 0.9]);
  if (kind === 'tank') return ARMY.tanks.map(t => [t, t.x, t.z, t.frozenT > 0 ? 0 : Math.hypot(t.x - (t.moX === undefined ? t.x : t.moX), t.z - (t.moZ === undefined ? t.z : t.moZ)) > 0.05 ? 1 : 0.5]);
  const on = ST.movers.filter(it => it.move && it.st === 'ok' && !(it.y > 1));
  if (kind === 'sirena') return state.t % 26 < 11 && state.t > 5 ? on.filter(it => it.em && Math.hypot(it.x - M.x, it.z - M.z) < 60).map(it => [it, it.x, it.z, 1]) : [];   // on and off
  return on.filter(it => !it.em).map(it => [it, it.x, it.z, 1]);
}
function moVoice(kind) {
  const b = VO.b[kind]; if (!b || !b.length) return null;
  const ac = audio.ac, src = ac.createBufferSource(), lp = ac.createBiquadFilter(), g = ac.createGain(); let pan = null, end = g;
  src.buffer = b[0]; src.loop = true; lp.type = 'lowpass'; lp.frequency.value = 9000; g.gain.value = 0; src.connect(lp).connect(g);
  if (ac.createStereoPanner) { pan = ac.createStereoPanner(); g.connect(pan); end = pan; }
  end.connect(audio.out); src.start(0, Math.random() * b[0].duration);
  return { src, lp, g, pan, who: null };
}
function motoresTick(on) { // audio.js ambience, every step (three times slower is plenty)
  if (!audio || !audio.amb || !audio.amb.wg || ++MO.k % 3) return;
  const t = audio.ac.currentTime, busy = on && !muted && SND.sfx > 0, dt = STEP * 3;
  for (const kind in MO_KINDS) {
    const [n, vol] = MO_KINDS[kind], L = busy ? moOf(kind) : [];
    if (!MO.v[kind]) { if (!L.length) continue; const a = []; for (let i = 0; i < n; i++) { const v = moVoice(kind); if (v) a.push(v); } if (!a.length) continue; MO.v[kind] = a; }
    const near = L.map(e => { SND.pos = { x: e[1], z: e[2] }; const P = placeOf(kind); SND.pos = null; return { e, P, d: Math.hypot(e[1] - M.x, e[2] - M.z) }; }).sort((a, b) => a.d - b.d).slice(0, n);
    const V = MO.v[kind], left = near.filter(x => !V.some(v => v.who === x.e[0]));
    for (const v of V) {
      let x = near.find(q => q.e[0] === v.who);
      if (!x && left.length) { x = left.shift(); v.who = x.e[0]; }
      if (!x) { v.who = null; v.g.gain.setTargetAtTime(0, t, 0.12); continue; }
      const was = MO.d.get(v.who), toward = was === undefined ? 0 : clamp((was - x.d) / dt, -60, 60); MO.d.set(v.who, x.d);
      v.src.playbackRate.setTargetAtTime((kind === 'tank' ? (x.e[3] > 0.7 ? 1.1 : 0.86) : kind === 'auto' ? 0.8 + (x.e[0].move ? x.e[0].move.sp : 8) * 0.045 : 1) * (1 + toward * 0.0026), t, 0.1);
      v.g.gain.setTargetAtTime(vol * x.e[3] * x.P.gain, t, 0.09);
      v.lp.frequency.setTargetAtTime(x.P.lp ? Math.max(420, x.P.lp * 0.8) : 9000, t, 0.12);
      if (v.pan) v.pan.pan.setTargetAtTime(x.P.pan, t, 0.08);
    }
  }
  if (MO.k % 9 === 0) for (const T of ARMY.tanks) { T.moX = T.x; T.moZ = T.z; }
  if (MO.d.size > 60) MO.d.clear();
  // the crowd: running and shouting near the monster, or going about its day
  if (!MO.crowd && VO.b.crowd && VO.b.calm) MO.crowd = ['crowd', 'calm'].map(k => { const ac = audio.ac, s = ac.createBufferSource(), g = ac.createGain(); s.buffer = VO.b[k][0]; s.loop = true; g.gain.value = 0; s.connect(g).connect(audio.out); s.start(); return g; });
  if (MO.crowd) {
    const many = Math.min(1, GE.near / 26), calm = GE.on && !muted && (scene === 'title' || busy && state.t < 60) ? Math.max(0, 1 - many * 4) : 0;
    MO.crowd[0].gain.setTargetAtTime(busy ? (0.15 + 0.13 * Math.exp(-state.t / 25)) * Math.pow(many, 0.9) : 0, t, 0.35);   // loudest at first: nobody wants four minutes of screams
    MO.crowd[1].gain.setTargetAtTime((scene === 'title' ? 0.09 : 0.13) * calm, t, 0.7);
  }
}
