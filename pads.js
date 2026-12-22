'use strict';
// Other ways to play: a game controller (any standard pad: Xbox, PlayStation, Switch Pro) and touch
// controls for phones and tablets. Both only hold and press the same keys the keyboard does, so the
// game itself never needs to know which one is in use.

let inputMode = 'kb';               // 'kb' | 'pad' | 'touch': what the HUD shows hints for
const padWant = new Set(), touchWant = new Set();

function applyVirt() { // the keys a controller or a finger holds now: press the new ones, lift the old
  const want = new Set([...padWant, ...touchWant]);
  for (const c of want) if (!virtDown.has(c)) { virtDown.add(c); if (!down.has(c)) hit.add(c); down.add(c); }
  for (const c of [...virtDown]) if (!want.has(c)) { virtDown.delete(c); if (!kbDown.has(c)) down.delete(c); }
}
addEventListener('keydown', () => { if (inputMode !== 'kb') inputMode = 'kb'; });

// ---- a game controller ----------------------------------------------------------------------------------
// left stick or d-pad: walk · right stick: camera · A: punch · B: stomp · X, RB or RT: fire (hold)
// LB or LT: the beam · Start: play / pause · Select: restart this city · Y: a new city (in the menu)
// in the menus (menu.js): d-pad or stick to move, A to accept, B to go back · a stick pressed in: night or sunset
const PAD_BTN = [[0, 'KeyJ'], [1, 'Space'], [2, 'KeyK'], [5, 'KeyK'], [7, 'KeyK'], [4, 'KeyL'], [6, 'KeyL'], [8, 'KeyR'], [9, 'Enter'], [9, 'KeyP'], [3, 'KeyN'], [10, 'KeyT'], [11, 'KeyT'],
  [12, 'KeyW'], [13, 'KeyS'], [14, 'KeyA'], [15, 'KeyD']];
let padSeen = false, lastPad = null;
let TV_PADS = [null, null];
const PADS = [];   // every controller connected: what it holds and what it pressed this step, as keys (for two players)
function padKeys(p) {
  const s = new Set();
  const ax = i => (p.axes && Math.abs(p.axes[i] || 0) > 0.35 ? p.axes[i] : 0);
  if (ax(0) > 0) s.add('KeyD'); if (ax(0) < 0) s.add('KeyA'); if (ax(1) < 0) s.add('KeyW'); if (ax(1) > 0) s.add('KeyS');
  if (ax(2) > 0) s.add('ArrowRight'); if (ax(2) < 0) s.add('ArrowLeft'); if (ax(3) < 0) s.add('ArrowUp'); if (ax(3) > 0) s.add('ArrowDown');
  for (const [i, code] of PAD_BTN) { const b = p.buttons && p.buttons[i]; if (b && (b.pressed || b.value > 0.5)) s.add(code); }
  return s;
}
function pollPads() {
  if (document.body.dataset.scene !== scene || document.body.dataset.mode !== mode) {
    const was = document.body.dataset.scene;
    document.body.dataset.scene = scene; document.body.dataset.mode = mode; showForScene();
    if (touchOn && (was === 'play') !== (scene === 'play') && typeof fit === 'function') fit();   // an upright phone: room for the stick in play, for the menu buttons outside it
  }
  if (touchOn) {
    const own = NET.on && PL.n > 1 && PL.list.length ? ownP() : null, om = own ? own.M : M;
    const r = document.getElementById('raybtn'); if (r) { r.classList.toggle('ready', !!(om && om.ray >= 100)); if (om) r.style.setProperty('--p', Math.min(1, om.ray / 100).toFixed(3)); }
    const k = document.getElementById('spbtn'), nm = tr(own ? MON[own.kind].spName : MK().spName);
    if (k && om) k.style.setProperty('--p', Math.min(1, om.rage / 100).toFixed(3)); if (k && k.textContent !== nm) { k.textContent = nm; k.setAttribute('aria-label', nm); }
  }
  if (typeof duiSync === 'function') duiSync();   // ui.js: the menus drawn in HTML
  if (typeof syncTouchList === 'function') syncTouchList();   // menu.js: big buttons under the picture on an upright phone
  padWant.clear();
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  let p = null, n = 0;
  for (const q of pads || []) if (q && q.connected) {
    const prev = PADS[n] ? PADS[n].down : new Set(), now = padKeys(q);
    PADS[n] = { down: now, hit: new Set([...now].filter(c => !prev.has(c))), pad: q };
    n++;
    if (!p) p = q;
  }
  PADS.length = n;
  const tp = TV_PADS = typeof telePads === 'function' ? telePads() : [null, null];   // tele.js: the phones used as controllers
  if ((p || tp[0] || tp[1]) && typeof twoP === 'function' && twoP() && scene === 'play' && !NET.on) {   // two players: each controller moves its own monster
    for (const pd of PADS.concat(tp)) if (pd) for (const c of pd.down) if (c === 'KeyP' || c === 'Enter') padWant.add(c);
    if (padWant.size && p) inputMode = 'pad';
    if (p) lastPad = p;
    applyVirt();
    return;
  }
  for (const pd of tp) if (pd && (pd.tele === 0 || scene !== 'play')) for (const c of pd.down) padWant.add(c);   // one player: J1's phone plays; in the menus any phone moves through them
  if (p) {
    const ax = i => (p.axes && Math.abs(p.axes[i] || 0) > 0.35 ? p.axes[i] : 0);
    const lx = ax(0), ly = ax(1), rx = ax(2), ry = ax(3);
    if (lx > 0) padWant.add('KeyD'); if (lx < 0) padWant.add('KeyA');
    if (ly < 0) padWant.add('KeyW'); if (ly > 0) padWant.add('KeyS');
    if (rx > 0) padWant.add('ArrowRight'); if (rx < 0) padWant.add('ArrowLeft');
    if (ry < 0) padWant.add('ArrowUp'); if (ry > 0) padWant.add('ArrowDown');
    lastPad = p;
    for (const [i, code] of PAD_BTN) { const b = p.buttons && p.buttons[i]; if (b && (b.pressed || b.value > 0.5)) padWant.add(code); }
    if (padWant.size) inputMode = 'pad';
    if (!padSeen) { padSeen = true; if (typeof showBanner === 'function') showBanner('CONTROL CONECTADO', 1.6, '#58e05a'); }
  }
  applyVirt();
}
addEventListener('gamepadconnected', () => { inputMode = 'pad'; });

// ---- vibration: the controller rumbles, or the phone buzzes, with the heavy hits ----------------------------------
// Off with the calm camera (V), like the shake. Phones that can't vibrate (iPhone) just skip it.
let lastRumble = 0;
function rumble(power, ms) {
  if (typeof TV !== 'undefined' && TV.on) { teleBuzz(power, ms); return; }   // tele.js: the phone in the player's hand buzzes
  if (calm || typeof uiT !== 'number' || uiT - lastRumble < 0.06) return;
  lastRumble = uiT;
  try {
    if (inputMode === 'pad' && lastPad && lastPad.vibrationActuator && lastPad.vibrationActuator.playEffect) {
      lastPad.vibrationActuator.playEffect('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, power), weakMagnitude: Math.min(1, power * 0.7) }).catch(() => {});
    } else if (inputMode === 'touch' && navigator.vibrate) navigator.vibrate(Math.round(ms * Math.min(1, 0.4 + power * 0.6)));
  } catch (e) { /* no vibration here */ }
}
// a pattern of buzzes (on, off, on...): a building's fall rattles, a boss's landing pounds
function rumblePattern(pat, power) {
  if (typeof TV !== 'undefined' && TV.on) { teleBuzz(power, pat.reduce((a, b) => a + b, 0)); return; }
  if (calm || typeof uiT !== 'number') return;
  lastRumble = uiT;
  try {
    if (inputMode === 'pad' && lastPad && lastPad.vibrationActuator && lastPad.vibrationActuator.playEffect) {
      let t = 0;
      pat.forEach((ms, i) => { if (i % 2 === 0) setTimeout(() => lastPad.vibrationActuator.playEffect('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, power), weakMagnitude: Math.min(1, power * 0.6) }).catch(() => {}), t); t += ms; });
    } else if (inputMode === 'touch' && navigator.vibrate) navigator.vibrate(pat.map((ms, i) => i % 2 ? ms : Math.round(ms * Math.min(1, 0.4 + power * 0.6))));
  } catch (e) { /* no vibration here */ }
}

// ---- install: the browser's own "add to home screen", where it offers one ------------------------------------
let installAsk = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installAsk = e; });
addEventListener('appinstalled', () => { installAsk = null; if (typeof showBanner === 'function') showBanner('JUEGO INSTALADO', 1.6, '#58e05a'); });
function canInstall() { return !!installAsk; }
function installGame() {
  if (!installAsk) return;
  const a = installAsk; installAsk = null;
  a.prompt();
}

// ---- full screen: the browser's own where it has one; on an iPhone, the game opened from the home screen ----------------
function isStandalone() { return APP || navigator.standalone === true || (window.matchMedia && (matchMedia('(display-mode: fullscreen)').matches || matchMedia('(display-mode: standalone)').matches)); }
function canFullscreen() { const d = document.documentElement; return !!(document.fullscreenEnabled || document.webkitFullscreenEnabled) && !!(d.requestFullscreen || d.webkitRequestFullscreen); }
function isFull() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }
function isIOS() { return /iP(hone|od|ad)/.test(navigator.platform || '') || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
function toggleFullscreen() {
  try {
    if (isFull()) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
    const d = document.documentElement, ask = d.requestFullscreen || d.webkitRequestFullscreen;
    const lock = () => { try { if (touchOn && screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {}); } catch (e) { /* this phone can't hold it sideways */ } };
    const p = ask.call(d, { navigationUI: 'hide' });
    if (p && p.then) p.then(lock).catch(() => {}); else lock();
  } catch (e) { /* the browser said no */ }
}
// the row in AJUSTES and the pause: none once the game runs from the home screen (it already has the whole screen)
function fullRow(L, y, row, inPause) {
  if (isStandalone()) return y;
  if (canFullscreen()) return row(L, y, 'full', 'PANTALLA COMPLETA', isFull() ? 'SÍ' : 'NO', toggleFullscreen, toggleFullscreen);
  if (isIOS() && !inPause) return row(L, y, 'home', 'PANTALLA COMPLETA', 'CÓMO', () => openScr('home'), null, { more: true });
  return y;
}

// ---- touch controls ------------------------------------------------------------------------------------
// A stick on the left, action buttons on the right, pause and sound at the top. The menus are tapped on the
// picture itself (menu.js). Dragging anywhere else turns the camera.
const TOUCH_CSS = `
#touch { position: fixed; inset: 0; pointer-events: none; z-index: 5; font: 700 13px/1 ui-monospace, "SF Mono", Menlo, Consolas, monospace; letter-spacing: 0.04em; }
#touch button, #stick { pointer-events: auto; touch-action: none; -webkit-user-select: none; user-select: none; -webkit-tap-highlight-color: transparent; }
#touch button { font: inherit; color: #ffd34a; background: rgba(26,12,40,0.82); border: 2px solid #05020a; box-shadow: inset 0 2px 0 rgba(255,170,90,0.55), 0 3px 0 #05020a; border-radius: 10px; min-height: 44px; padding: 0 14px; }
#touch button:active, #touch button.on { background: rgba(150,40,20,0.92); color: #fff; transform: translateY(2px); box-shadow: inset 0 2px 0 #ffd34a, 0 1px 0 #05020a; }
#touch button:focus-visible { outline: 2px solid #ffd34a; outline-offset: 2px; }
#stick { position: absolute; left: max(18px, var(--sl, env(safe-area-inset-left))); bottom: max(18px, var(--sb, env(safe-area-inset-bottom))); width: 132px; height: 132px; border-radius: 50%;
  background: radial-gradient(circle, rgba(26,12,40,0.55) 0 55%, rgba(26,12,40,0.8) 56% 100%); border: 2px solid #05020a; box-shadow: inset 0 0 0 2px rgba(255,170,90,0.35); }
#knob { position: absolute; left: 50%; top: 50%; width: 58px; height: 58px; margin: -29px 0 0 -29px; border-radius: 50%; background: #3a2650; border: 2px solid #05020a; box-shadow: inset 0 3px 0 #5e4580, inset 0 -3px 0 #1c1028; }
#acts { position: absolute; right: max(18px, var(--sr, env(safe-area-inset-right))); bottom: max(18px, var(--sb, env(safe-area-inset-bottom))); width: 176px; height: 210px; }
#acts button { position: absolute; width: 76px; height: 76px; border-radius: 50%; padding: 0; font-size: 11px; }
#acts [data-k=KeyJ] { right: 0; bottom: 46px; width: 84px; height: 84px; font-size: 13px; }
#acts [data-k=Space] { right: 92px; bottom: 0; }
#acts [data-k=KeyK] { right: 92px; bottom: 82px; color: #ff8a1e; font-size: 10px; }
#acts [data-k=KeyL] { right: 4px; bottom: 140px; width: 70px; height: 70px; color: #8ae8ff; opacity: 0.5; }
#acts [data-k=KeyL].ready { opacity: 1; color: #fff; background: rgba(40,110,160,0.9); box-shadow: inset 0 2px 0 #c8f4ff, 0 3px 0 #05020a, 0 0 18px rgba(138,232,255,0.7); }
#tbar { position: absolute; right: max(12px, var(--sr, env(safe-area-inset-right))); top: max(12px, var(--st, env(safe-area-inset-top))); display: flex; gap: 8px; }
#tbar button { min-height: 40px; font-size: 11px; color: #e6e8ff; }
#touch [hidden] { display: none !important; }
@media (orientation: landscape) and (max-height: 520px) { #tbar { right: auto; left: max(10px, var(--sl, env(safe-area-inset-left))); flex-direction: column; } #tbar button { min-height: 36px; padding-left: 8px; padding-right: 8px; } }
/* the narrowest phones, upright: a smaller stick, so it doesn't reach the buttons */
@media (max-width: 359px) and (orientation: portrait) { #stick { width: 104px; height: 104px; left: 10px; } #knob { width: 46px; height: 46px; margin: -23px 0 0 -23px; } #acts { right: 10px; } }
@media (prefers-reduced-motion: reduce) { #touch button:active, #touch button.on { transform: none; } }
/* a phone held sideways, the picture edge to edge: smaller buttons hugging the corners, so the monster stays in view */
body.wide #stick { left: max(14px, var(--sl, 0px)); bottom: max(10px, var(--sb, 0px)); width: 112px; height: 112px; }
body.wide #knob { width: 48px; height: 48px; margin: -24px 0 0 -24px; }
body.wide #acts { right: max(12px, var(--sr, 0px)); bottom: max(8px, var(--sb, 0px)); width: 148px; height: 170px; }
body.wide #acts button { width: 60px; height: 60px; font-size: 10px; }
body.wide #acts [data-k=KeyJ] { right: 0; bottom: 38px; width: 68px; height: 68px; font-size: 12px; }
body.wide #acts [data-k=Space] { right: 76px; bottom: 0; }
body.wide #acts [data-k=KeyK] { right: 76px; bottom: 66px; font-size: 9px; }
body.wide #acts [data-k=KeyL] { right: 4px; bottom: 114px; width: 54px; height: 54px; font-size: 10px; }
/* pause and sound: small, on the left under the health, far from the attacks (on the right a low screen put it over the beam) */
body.wide #tbar { right: auto; left: calc(var(--sl, 0px) + var(--u, 2px) * 3); top: calc(var(--stop, 0px) + var(--u, 2px) * 40); flex-direction: row; gap: 6px; }
body.wide #tbar button { min-height: 30px; padding: 0 9px; font-size: 10px; }
body.wide.paint #touch button { background: rgba(var(--papr),0.74); }
body.wide.paint #touch button.on, body.wide.paint #touch button:active { background: var(--sel); }
body.wide.paint #stick { background: radial-gradient(circle, rgba(var(--papr),0.35) 0 55%, rgba(var(--papr),0.6) 56% 100%); }
/* an upright phone in play: a note to turn it, under the picture */
#rot { position: absolute; left: 50%; top: calc(var(--sbot, 50vh) + 14px); transform: translateX(-50%); display: none; align-items: center; gap: 10px;
  padding: 8px 10px 8px 12px; border-radius: 12px; pointer-events: auto; background: rgba(26,12,40,0.85); color: #e6e8ff; border: 2px solid #05020a; font-size: 12px; letter-spacing: 0.02em; white-space: nowrap; }
body.tall #rot:not([hidden]) { display: flex; }
#rot.gone { display: none !important; }
#rot i { display: inline-block; width: 14px; height: 22px; border: 2px solid currentColor; border-radius: 4px; animation: rotp 2.4s ease-in-out infinite; }
#rot button { min-height: 32px; padding: 0 10px; font-size: 11px; }
@keyframes rotp { 0%, 30% { transform: rotate(0deg); } 55%, 100% { transform: rotate(-90deg); } }
@media (prefers-reduced-motion: reduce) { #rot i { animation: none; transform: rotate(-90deg); } }
body.paint #rot { background: rgba(var(--papr),0.96); color: var(--ink); border: 1.5px solid rgba(var(--inkr),0.75); font: 17px/1 "Patrick Hand", "Comic Sans MS", cursive; }

`;
const TOUCH_HTML = `
<div id="stick" data-scenes="play"><div id="knob"></div></div>
<div id="acts" data-scenes="play">
  <button data-k="KeyJ" aria-label="Golpe">GOLPE</button>
  <button data-k="Space" aria-label="Pisotón">PISOTÓN</button>
  <button data-k="KeyK" id="spbtn" aria-label="Fuego">FUEGO</button>
  <button data-k="KeyL" id="raybtn" aria-label="Rayo">RAYO</button>
</div>
<div id="tbar" data-scenes="play">
  <button data-k="KeyP" id="pausebtn" aria-label="Pausa">PAUSA</button><button data-k="KeyM" id="soundbtn">SONIDO</button>
</div>
<div id="rot" data-scenes="play" role="note"><i aria-hidden="true"></i><span>GIRA EL TELÉFONO PARA JUGAR EN GRANDE</span><button type="button" id="rotx" aria-label="Cerrar aviso">OK</button></div>`;

let touchOn = false;
function langTouch() { // the touch buttons' words, in the language of AJUSTES (i18n.js)
  const set = (sel, w) => { const b = document.querySelector(sel); if (b) { b.textContent = tr(w); b.setAttribute('aria-label', tr(w)); } };
  set('#acts [data-k="KeyJ"]', 'GOLPE'); set('#acts [data-k="Space"]', 'PISOTÓN'); set('#raybtn', 'RAYO'); set('#soundbtn', 'SONIDO');
  const p = document.getElementById('pausebtn'); if (p) { p.textContent = STYLE.ui === 'paint' ? 'II' : tr('PAUSA'); p.setAttribute('aria-label', tr('PAUSA')); }
  const s = document.querySelector('#rot span'); if (s) s.textContent = tr('GIRA EL TELÉFONO PARA JUGAR EN GRANDE');
}
function showForScene() { // each touch control shows only in the scenes it lists
  if (!touchOn) return;
  for (const el of document.querySelectorAll('#touch [data-scenes]')) {
    el.hidden = !el.dataset.scenes.split(' ').includes(scene);
  }
  // a scene change lets go of the menu keys (the button that caused it may have just been hidden), and of
  // everything when the game stops
  for (const c of ['KeyP', 'KeyM']) touchWant.delete(c);
  if (scene !== 'play') touchWant.clear();
  for (const b of document.querySelectorAll('#touch .on')) b.classList.remove('on');
  applyVirt();
}
function enableTouch() {
  if (touchOn) return;
  touchOn = true; inputMode = 'touch';
  const st = document.createElement('style'); st.textContent = TOUCH_CSS; document.head.appendChild(st);
  const root = document.createElement('div'); root.id = 'touch'; root.innerHTML = TOUCH_HTML; document.body.appendChild(root);
  document.body.classList.add('touch');
  document.body.dataset.scene = scene; showForScene(); langTouch();
  // the buttons: held while the finger is down, pressed once when it lands
  for (const b of root.querySelectorAll('button[data-k]')) {
    const code = b.dataset.k;
    const on = e => { e.preventDefault(); startAudio(); try { b.setPointerCapture(e.pointerId); } catch (er) { /* fine */ } b.classList.add('on'); touchWant.add(code); applyVirt(); };
    const off = () => { b.classList.remove('on'); touchWant.delete(code); applyVirt(); };
    b.addEventListener('pointerdown', on);
    b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('lostpointercapture', off);
    b.addEventListener('contextmenu', e => e.preventDefault());
  }
  // the note to turn the phone: OK hides it until the game is opened again
  const rot = root.querySelector('#rot');
  try { if (sessionStorage.getItem('aplasta-ciudad-girar') === '1') rot.classList.add('gone'); } catch (e) { /* no storage */ }
  root.querySelector('#rotx').addEventListener('click', () => { rot.classList.add('gone'); try { sessionStorage.setItem('aplasta-ciudad-girar', '1'); } catch (e) { /* no storage */ } });
  // the stick: eight directions, from how far the knob is pushed
  const stick = root.querySelector('#stick'), knob = root.querySelector('#knob');
  let sid = null;
  const move = e => {
    const r = stick.getBoundingClientRect(), R = r.width / 2;
    let dx = e.clientX - (r.left + R), dy = e.clientY - (r.top + R);
    const d = Math.hypot(dx, dy), lim = R - 20;
    if (d > lim) { dx *= lim / d; dy *= lim / d; }
    knob.style.transform = 'translate(' + dx.toFixed(0) + 'px,' + dy.toFixed(0) + 'px)';
    const nx = dx / lim, ny = dy / lim;
    for (const c of ['KeyW', 'KeyA', 'KeyS', 'KeyD']) touchWant.delete(c);
    if (nx > 0.38) touchWant.add('KeyD'); if (nx < -0.38) touchWant.add('KeyA');
    if (ny < -0.38) touchWant.add('KeyW'); if (ny > 0.38) touchWant.add('KeyS');
    applyVirt();
  };
  const end = () => { sid = null; knob.style.transform = ''; for (const c of ['KeyW', 'KeyA', 'KeyS', 'KeyD']) touchWant.delete(c); applyVirt(); };
  stick.addEventListener('pointerdown', e => { e.preventDefault(); startAudio(); sid = e.pointerId; try { stick.setPointerCapture(sid); } catch (er) { /* fine */ } move(e); });
  stick.addEventListener('pointermove', e => { if (e.pointerId === sid) move(e); });
  stick.addEventListener('pointerup', end); stick.addEventListener('pointercancel', end); stick.addEventListener('lostpointercapture', end);
  // a drag anywhere else turns the camera
  let cid = null, lx = 0, ly = 0;
  addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' || cid !== null || (e.target.closest && e.target.closest('#touch button, #stick'))) return; cid = e.pointerId; lx = e.clientX; ly = e.clientY; });
  addEventListener('pointermove', e => {
    if (e.pointerId !== cid) return;
    const dx = e.clientX - lx, dy = e.clientY - ly; lx = e.clientX; ly = e.clientY;
    if (scene === 'play') camNudge(dx * 0.008, dy * 0.006);
  });
  const cend = e => { if (e.pointerId === cid) cid = null; };
  addEventListener('pointerup', cend); addEventListener('pointercancel', cend);
  if (typeof fit === 'function') fit();
}
document.documentElement.style.touchAction = 'none';
addEventListener('pointerdown', e => { if (e.pointerType === 'touch') enableTouch(); else if (touchOn && e.pointerType === 'mouse') { /* keep the buttons: a tablet with a mouse can use both */ } }, true);
addEventListener('touchstart', () => enableTouch(), { passive: true, capture: true });
// a phone or tablet shows the controls from the start (once the page's own script has set up the game)
if (APP || matchMedia('(pointer: coarse)').matches && !matchMedia('(pointer: fine)').matches) addEventListener('DOMContentLoaded', enableTouch);
