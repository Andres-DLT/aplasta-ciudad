'use strict';
// The first minute: whoever opens the link for the first time plays a guided start. One small task at a time
// (walk, turn the camera, punch, stomp, the special, a whole building, the beam), each done by doing it, with the
// clock stopped and the army held back until the last one. The words follow what the player is using (keys, a
// controller, the touch buttons or a phone at the TV) and the language (i18n.js). It can be skipped from its card,
// with Enter on a keyboard, or from the pause; AJUSTES › Repetir el tutorial plays it again.
// ?tutorial=1 shows it on every round (tests); ?tutorial=0 never.

const TUT_KEY = 'aplasta-ciudad-tutorial';
const TUT = { on: false, done: false, force: false, state: null, i: 0, t: 0, ok: 0, a: 0, b: 0, base: 0, el: null, arrow: null, target: null, shown: '', glow: null, rounds: 0 };
try { TUT.done = localStorage.getItem(TUT_KEY) === '1'; } catch (e) { /* no storage */ }
function tutOn() { return TUT.on; }
function tutParam() { return typeof params !== 'undefined' ? params.get('tutorial') : null; }
// who gets it: one player on this screen (or one phone at the TV), never online, never in the automated tests
function tutWanted() {
  if (tutParam() === '0' || (typeof posterMode === 'function' && posterMode())) return false;
  if (PL.n !== 1 || (typeof NET !== 'undefined' && NET.on)) return false;
  if (tutParam() === '1' || TUT.force) return true;
  if (typeof MANUAL !== 'undefined' && MANUAL) return false;
  return !TUT.done && tipRounds === 0;   // someone who has played before already knows the keys
}
function tutFinish(skipped) {
  if (!TUT.force) cuenta(skipped ? 'tut_salta' : 'tut_termina');
  TUT.on = false; TUT.force = false; TUT.done = true;
  try { localStorage.setItem(TUT_KEY, '1'); } catch (e) { /* no storage */ }
  if (tipRounds < 3) { tipRounds = 3; try { localStorage.setItem(TIPS_KEY, '3'); } catch (e) { /* no storage */ } }   // the old tips would say it all again
  tutHide();
  if (skipped && scene === 'play') showBanner(t('¡A ARRASAR! EL RELOJ EMPIEZA YA', 'GO SMASH! THE CLOCK STARTS NOW'), 2, '#ffd34a');
}
function tutSkip() { if (TUT.on) { sfx('ui_back'); tutFinish(true); } }
function tutReplay() { TUT.force = true; TUT.done = false; try { localStorage.removeItem(TUT_KEY); } catch (e) { /* no storage */ } }

// ---- the words, for what the player holds ------------------------------------------------------------------------
function tutKeys() {
  const im = inputMode, tv = im === 'tele';
  if (im === 'pad') return { walk: t('Mueve el stick izquierdo.', 'Move the left stick.'), cam: t('Mueve el stick derecho.', 'Move the right stick.'), punch: 'A', stomp: 'B', sp: t('Mantén X', 'Hold X'), ray: 'LB' };
  if (im === 'touch' || tv) return {
    walk: tv ? t('Mueve la palanca de tu celular.', 'Move the stick on your phone.') : t('Mueve la palanca de abajo a la izquierda.', 'Move the stick at the bottom left.'),
    cam: tv ? t('Desliza el dedo en el espacio libre de tu celular.', 'Swipe in the empty space on your phone.') : t('Desliza el dedo en la pantalla, fuera de los botones.', 'Swipe on the screen, away from the buttons.'),
    punch: t('el botón GOLPE', 'the PUNCH button'), stomp: t('el botón PISOTÓN', 'the STOMP button'), sp: t('Mantén el botón ', 'Hold the ') + tr(MK().spName) + t('', ' button'), ray: t('el botón RAYO', 'the BEAM button') };
  return { walk: t('Usa W A S D.', 'Use W A S D.'), cam: t('Usa las flechas, o arrastra con el mouse.', 'Use the arrow keys, or drag with the mouse.'), punch: 'J', stomp: t('Espacio', 'Space'), sp: t('Mantén K', 'Hold K'), ray: 'L' };
}
const TUT_STEPS = [
  { id: 'walk', key: 'KeyW', head: () => t('Camina hacia la ciudad', 'Walk into the city'), line: k => k.walk },
  { id: 'cam', head: () => t('Gira la cámara', 'Turn the camera'), line: k => k.cam },
  { id: 'punch', key: 'KeyJ', head: () => t('Golpea un edificio', 'Punch a building'), line: k => t('Acércate y pulsa ', 'Get close and press ') + k.punch + '.', arrow: true },
  { id: 'stomp', key: 'Space', head: () => t('Da un pisotón', 'Stomp'), line: k => t('Pulsa ', 'Press ') + k.stomp + t(': tumba lo que tienes alrededor.', ': it knocks down what is around you.') },
  { id: 'sp', key: 'KeyK', head: () => t('Usa tu especial: ', 'Use your special: ') + desc(MK().spName), line: k => k.sp + t('. Gasta furia, que se llena al golpear.', '. It uses fury, which fills as you hit things.') },
  { id: 'build', head: () => t('Derriba un edificio entero', 'Bring down a whole building'), line: () => t('Cada edificio que cae te cura y carga el rayo.', 'Every building that falls heals you and charges the beam.'), arrow: true },
  { id: 'ray', key: 'KeyL', head: () => t('¡Tu rayo está listo!', 'Your beam is ready!'), line: k => t('Pulsa ', 'Press ') + k.ray + t(': arrasa toda la calle de enfrente.', ': it wipes out the whole street ahead.') },
  { id: 'end', head: () => t('¡Listo! Ahora arrasa la ciudad', 'Done! Now smash the city'), line: () => (inCamp() ? t('Llega a la meta y vence al jefe. ', 'Reach the goal and beat the boss. ') : '') + t('El reloj y el ejército empiezan ya.', 'The clock and the army start now.') },
];
function tutStepNow() { return TUT_STEPS[TUT.i]; }

// ---- each step of play (game.js updatePlay, one player) ------------------------------------------------------------
function tutStep(dt) {
  if (TUT.state !== state) {   // a new round
    TUT.state = state; TUT.on = tutWanted(); TUT.i = 0; TUT.t = 0; TUT.ok = 0; TUT.a = 0; TUT.b = 0;
    if (TUT.on) { TUT.rounds++; tutBegin(); if (!TUT.force && TUT.rounds === 1) cuenta('tut_empieza'); }
  }
  if (!TUT.on) return;
  if (state.ending) { tutHide(); return; }
  if (inputMode === 'kb' && pressed('Enter')) { tutSkip(); return; }
  // the clock waits, and so does the army (campaign.js clockT, army.js waves): as if this minute never happened
  HX.bossClock = (HX.bossClock || 0) + dt;
  const w = ARMY.w; w.soldierNext += dt; w.tankNext += dt; w.heliNext += dt;
  if (state.t < 2.7) return;   // the monster still rises from the sea
  const s = tutStepNow(), m = M;
  TUT.t += dt;
  if (TUT.ok > 0) {   // done: the tick shows a moment, then the next one
    TUT.ok -= dt;
    if (TUT.ok <= 0) { TUT.i++; TUT.t = 0; TUT.a = 0; TUT.b = 0; tutEnter(); if (TUT.i >= TUT_STEPS.length) tutFinish(false); }
    return;
  }
  let done = false;
  if (s.id === 'walk') { TUT.a += Math.hypot(m.x - m.px, m.z - m.pz); done = TUT.a > 4; }
  else if (s.id === 'cam') { if (!TUT.b) { TUT.b = 1; TUT.base = cam.yaw; } TUT.a = Math.max(TUT.a, Math.abs(angDiff(TUT.base, cam.yaw)), Math.abs(cam.pitch - tune.camPitch) * 2); done = TUT.a > 0.9 || TUT.t > 12; }
  else if (s.id === 'punch') { if (m.act === 'punch') TUT.b = 1; done = TUT.b && G.destroyed - TUT.base >= 2; }
  else if (s.id === 'stomp') { if (m.act === 'stomp' && m.hitDone) done = true; }
  else if (s.id === 'sp') { if (m.breathing || m.charging) TUT.a += dt; if (m.rage < 30) m.rage = 100; done = TUT.a > 1.1; }
  else if (s.id === 'build') done = CITY.buildings.filter(b => b.done).length > TUT.base;
  else if (s.id === 'ray') { if (m.ray < 100 && m.act !== 'ray') m.ray = 100; done = m.act === 'ray' && m.hitDone; }
  else if (s.id === 'end') done = TUT.t > 4;
  if (done) { TUT.ok = s.id === 'end' ? 0.01 : 0.75; if (s.id !== 'end') { sfx('ready', 0.6); rumble(0.3, 60); } }
}
function tutBegin() { tutEnter(); }
function tutEnter() {   // what a step needs when it starts
  const s = tutStepNow(); if (!s) return;
  if (s.id === 'punch') TUT.base = G.destroyed;
  if (s.id === 'sp') M.rage = 100;
  if (s.id === 'build') TUT.base = CITY.buildings.filter(b => b.done).length;
  if (s.id === 'ray') M.ray = 100;
}
// the building to go for: the nearest one standing, or for the whole building the one already most broken nearby
function tutTarget() {
  const s = tutStepNow(); if (!s || !s.arrow || TUT.ok > 0) return null;
  let best = null, bd = 1e9;
  for (const b of CITY.buildings) {
    if (b.done || !b.alive || b.mon) continue;
    let d = Math.hypot(b.cx - M.x, b.cz - M.z);
    if (s.id === 'build') d *= 0.4 + b.alive / b.total;   // a broken one is quicker to finish
    if (d < bd) { bd = d; best = b; }
  }
  return best && Math.hypot(best.cx - M.x, best.cz - M.z) > 7 ? best : null;   // right next to it, no arrow needed
}

// ---- the card, drawn in HTML over the picture -------------------------------------------------------------------------
const TUT_CSS = `
#tut { position: fixed; z-index: 5; pointer-events: none; display: flex; justify-content: center; font: 18px/1.2 "Patrick Hand", "Comic Sans MS", cursive; color: #33261c; }
#tut[hidden], #tutarw[hidden] { display: none; }
#tut .c { pointer-events: auto; max-width: min(440px, 94%); background: rgba(250,244,230,0.96); border: 2px solid #33261c; border-radius: 18px 14px 20px 13px; box-shadow: 0 4px 0 rgba(51,38,28,0.35); padding: 7px 14px 8px; text-align: center; transition: transform 0.2s; }
#tut .c.ok { transform: scale(1.06); }
#tut b { display: block; font: 22px/1.1 "Permanent Marker", "Patrick Hand", cursive; font-weight: 400; color: #c2411c; }
#tut .ok b { color: #3d8a2e; }
#tut small { display: block; font-size: 17px; margin-top: 2px; }
#tut .r { display: flex; align-items: center; justify-content: center; gap: 10px; margin-top: 4px; }
#tut .d { display: flex; gap: 5px; }
#tut .d i { width: 8px; height: 8px; border-radius: 50%; background: rgba(51,38,28,0.22); }
#tut .d i.on { background: #c2411c; } #tut .d i.ok { background: #3d8a2e; }
#tut button { border: 0; background: none; font: inherit; font-size: 15px; color: #7a6650; text-decoration: underline; padding: 4px 6px; cursor: pointer; }
#tutarw { position: fixed; z-index: 4; pointer-events: none; width: 34px; height: 44px; margin: -50px 0 0 -17px; animation: tutbob 0.9s ease-in-out infinite; filter: drop-shadow(0 2px 0 rgba(51,38,28,0.4)); }
@keyframes tutbob { 50% { transform: translateY(-9px); } }
body.short #tut b { font-size: 18px; } body.short #tut small { font-size: 15px; }
#touch button.tutglow, #touch #stick.tutglow { animation: tutglow 0.9s ease-in-out infinite; }
@keyframes tutglow { 50% { box-shadow: 0 0 0 5px rgba(194,65,28,0.75), 0 0 18px rgba(255,200,80,0.9); } }
@media (prefers-reduced-motion: reduce) { #tutarw, #touch .tutglow { animation: none; } }
html.night #tut .c { background: rgba(40,32,28,0.96); color: #efe4cf; border-color: #efe4cf; } html.night #tut button { color: #c9b89c; }
`;
function tutEl() {
  if (TUT.el) return TUT.el;
  const st = document.createElement('style'); st.textContent = TUT_CSS; document.head.appendChild(st);
  TUT.el = document.createElement('div'); TUT.el.id = 'tut'; TUT.el.hidden = true; TUT.el.setAttribute('role', 'status'); TUT.el.setAttribute('aria-live', 'polite');
  TUT.el.addEventListener('click', e => { if (e.target.closest('[data-skip]')) tutSkip(); });
  document.body.appendChild(TUT.el);
  TUT.arrow = document.createElement('div'); TUT.arrow.id = 'tutarw'; TUT.arrow.hidden = true;
  TUT.arrow.innerHTML = '<svg viewBox="0 0 34 44" width="34" height="44"><path d="M17 42 3 24h8V3h12v21h8z" fill="#ffd34a" stroke="#33261c" stroke-width="2.5" stroke-linejoin="round"/></svg>';
  document.body.appendChild(TUT.arrow);
  return TUT.el;
}
function tutHide() {
  if (TUT.el) TUT.el.hidden = true;
  if (TUT.arrow) TUT.arrow.hidden = true;
  tutGlow(null);
}
function tutGlow(code) {   // the touch button the step is about pulses
  if (TUT.glow === code) return;
  TUT.glow = code;
  for (const n of document.querySelectorAll('#touch .tutglow')) n.classList.remove('tutglow');
  if (!code) return;
  const n = code === 'KeyW' ? document.getElementById('stick') : document.querySelector('#touch button[data-k="' + code + '"]');
  if (n) n.classList.add('tutglow');
}
function tutFrame() {   // every frame: the card where the picture is, and the arrow over the building
  requestAnimationFrame(tutFrame);
  const show = TUT.on && typeof scene !== 'undefined' && scene === 'play' && state && !state.ending && state.t >= 2.7;
  if (!show) { if (TUT.el && !TUT.el.hidden) tutHide(); return; }
  const el = tutEl(), s = tutStepNow(); if (!s) return;
  const k = tutKeys(), ok = TUT.ok > 0;
  const html = '<div class="c' + (ok ? ' ok' : '') + '"><b>' + (ok ? '✓ ' + t('¡Bien!', 'Nice!') : dEsc(s.head())) + '</b>' + (ok ? '' : '<small>' + dEsc(s.line(k)) + '</small>') +
    '<div class="r"><span class="d">' + TUT_STEPS.slice(0, -1).map((x, j) => '<i class="' + (j < TUT.i || (j === TUT.i && ok) ? 'ok' : j === TUT.i ? 'on' : '') + '"></i>').join('') + '</span>' +
    (s.id === 'end' ? '' : '<button data-skip="1">' + t('Saltar', 'Skip') + (inputMode === 'kb' ? ' (Enter)' : '') + '</button>') + '</div></div>';
  if (html !== TUT.shown) { el.innerHTML = html; TUT.shown = html; }
  const r = stage.getBoundingClientRect();
  Object.assign(el.style, { left: r.left + 'px', width: r.width + 'px', top: '', bottom: '' });
  const h = el.offsetHeight, above = r.top - h - 8;
  if (document.body.classList.contains('tall') && above >= 64) el.style.top = above + 'px';   // an upright phone: above the picture, under the pause button and clear of the controls
  else el.style.top = (r.bottom - el.offsetHeight - Math.max(6, r.height * 0.03)) + 'px';   // at the foot of the picture, where the tips were, under the monster
  el.hidden = false;
  tutGlow(touchOn && !ok ? s.key || null : null);
  const b = tutTarget(), a = TUT.arrow;
  const p = b && renderer ? project(b.cx, Math.max(b.ny * BS, 6) + 3, b.cz) : null;
  if (p) {
    const x = r.left + (p[0] + SAFE_L) / VIEWW * r.width, y = r.top + p[1] / RH * r.height;
    a.style.left = clamp(x, r.left + 20, r.right - 20) + 'px'; a.style.top = clamp(y, r.top + 60, r.bottom - 30) + 'px'; a.hidden = false;
  } else a.hidden = true;
}
requestAnimationFrame(tutFrame);
addEventListener('DOMContentLoaded', () => { if (typeof TR_RULES !== 'undefined') { TR_RULES.unshift([/^SALTAR EL TUTORIAL$/, 'SKIP THE TUTORIAL']); TR_CACHE.clear(); } });
