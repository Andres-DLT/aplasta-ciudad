'use strict';
// Photo mode: from the pause, the wreck holds still and the camera flies free over it. A filter, the monster in or
// out of the picture, a lens, and the photo goes to the phone's own sheet (save to photos, WhatsApp...) or downloads.
// It is the pause itself (scene stays 'pause': the music, the count of the round, the TV and the room see a pause);
// FOTO.on only swaps what the pause draws and reads. Not online: the other phone's game keeps going.
// Hands: a finger drags to turn round the point in the middle, two fingers pinch to come closer and drag to move;
// the mouse drags to turn (right button or Shift to move) and its wheel comes closer; keys WASD move, Q and E go down
// and up, the arrows turn, + and - come closer, F the next filter, Enter takes it; a controller's left stick moves,
// the right one turns, RB and LB come closer, Y the next filter, A takes it, B goes back.
// COMPARTIR at the end of a round (share.js) stays the card with the score; this is the picture alone, framed by hand.

const FOTO = {
  on: false, el: null, deco: null, T: [0, 9, 0], yaw: 0, pitch: 0.4, dist: 40, lens: 1, f: 0, mon: true, mark: true, dof: true, hide: false,
  ptr: new Map(), pin: null, tap: null, res: null, busy: false, toastT: 0, sig: '', pend: 0,
};
// A filter: CSS filter functions, applied the same way to the picture on screen (CSS) and to the saved photo (here,
// with the matrices of the CSS standard), a dark edge (vig), and cinema bars (bars).
const FOTO_FILT = [
  { es: 'Normal', en: 'Normal', ops: [] },
  { es: 'Vivo', en: 'Vivid', ops: [['saturate', 1.5], ['contrast', 1.12]] },
  { es: 'Cine', en: 'Cinema', ops: [['contrast', 1.16], ['saturate', 0.82], ['sepia', 0.18]], vig: 0.42, bars: true },
  { es: 'Blanco y negro', en: 'Black & white', ops: [['grayscale', 1], ['contrast', 1.35], ['brightness', 1.03]], vig: 0.35 },
  { es: 'Foto antigua', en: 'Old photo', ops: [['sepia', 0.88], ['contrast', 0.92], ['brightness', 1.06]], vig: 0.55 },
  { es: 'Atardecer', en: 'Sunset', ops: [['sepia', 0.4], ['saturate', 1.6], ['hue-rotate', -28], ['brightness', 1.03]], vig: 0.25 },
  { es: 'Noche fría', en: 'Cold night', ops: [['sepia', 0.4], ['hue-rotate', 168], ['saturate', 1.2], ['brightness', 0.84], ['contrast', 1.15]], vig: 0.35 },
];
const FOTO_LENS = [{ es: 'Gran angular', en: 'Wide lens', fov: 78 }, { es: 'Lente normal', en: 'Normal lens', fov: 0 }, { es: 'Teleobjetivo', en: 'Zoom lens', fov: 30 }];   // 0: the game's own
DICO.foto = '<path d="M4 8h3l1.6-2.5h6.8L17 8h3v11H4z"/><circle cx="12" cy="13.2" r="3.6"/><path d="M17.5 10.5h.5"/>';
DICO.eye = '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>';
DICO.mon = '<path d="M6 20v-6c0-4 2.5-8 6-8s6 4 6 8v6M9 20v-3M15 20v-3"/><path d="M9.5 11h.01M14.5 11h.01M7 7 5 4M17 7l2-3"/>';
DICO.lens = '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4"/><path d="M12 3.5v4.5M20.5 12H16"/>';
DICO.tag = '<path d="M4 12V4h8l8 8-8 8z"/><circle cx="8.3" cy="8.3" r="1.3"/>';

function fotoOk() { return !!renderer && !NET.on; }
function fotoOn() { return FOTO.on; }
const fotoFilt = () => FOTO_FILT[FOTO.f];
function fotoFov() { const l = FOTO_LENS[FOTO.lens]; return l.fov || tune.camFov; }

// ---- in and out -------------------------------------------------------------------------------------------------
function fotoOpen() {
  if (FOTO.on || !fotoOk() || scene !== 'pause') return;
  FOTO.on = true; FOTO.hide = false; FOTO.res = null; FOTO.ptr.clear(); FOTO.pin = null;
  // where the game's camera was: the same view to start from
  const p = cam.pos || [0, 40, -40], l = cam.look || [0, 8, 0], d = Math.hypot(p[0] - l[0], p[1] - l[1], p[2] - l[2]) || 40;
  FOTO.T = [l[0], l[1], l[2]]; FOTO.dist = d;
  FOTO.yaw = Math.atan2(l[0] - p[0], l[2] - p[2]); FOTO.pitch = Math.asin(Math.max(-1, Math.min(1, (p[1] - l[1]) / d)));
  FOTO.lens = 1;
  fotoBuild(); fotoRender(); fotoApply();
  fotoToast(fotoHint(), 5);
  down.clear(); hit.clear();
  if (typeof fit === 'function') fit();
  sfx('ui_open');
}
function fotoClose() {
  if (!FOTO.on) return;
  FOTO.on = false; FOTO.res = null;
  if (FOTO.el) FOTO.el.hidden = true;
  if (FOTO.deco) FOTO.deco.hidden = true;
  canvas.style.filter = '';
  for (const p of PL.list.length ? PL.list : []) if (p.R && p.R.root) p.R.root.visible = true;
  if (monster && monster.root) monster.root.visible = true;
  cam.fov = -1;   // placeCamera sets the game's own lens again
  down.clear(); hit.clear();
  if (typeof DUI !== 'undefined') DUI.focus = 'foto';
  if (typeof fit === 'function') fit();
  sfx('ui_back');
}

// ---- the camera: round a point that moves; never under the ground nor out of the map -----------------------------
function fotoEye() {
  const cp = Math.cos(FOTO.pitch), sp = Math.sin(FOTO.pitch), d = FOTO.dist, T = FOTO.T;
  return [T[0] - Math.sin(FOTO.yaw) * d * cp, Math.max(0.8, T[1] + d * sp), T[2] - Math.cos(FOTO.yaw) * d * cp];
}
function fotoClamp() {
  const T = FOTO.T;
  T[0] = clamp(T[0], -135, 135); T[2] = clamp(T[2], -135, 135); T[1] = clamp(T[1], 0, 90);
  FOTO.dist = clamp(FOTO.dist, 3, 170); FOTO.pitch = clamp(FOTO.pitch, -0.3, 1.52);
}
function fotoPan(right, fwd, up) {   // in world units, along the view's own right and forward on the ground
  const s = Math.sin(FOTO.yaw), c = Math.cos(FOTO.yaw), T = FOTO.T;
  T[0] += -c * right + s * fwd; T[2] += s * right + c * fwd; T[1] += up || 0;
  fotoClamp();
}
function fotoTurn(dy, dp) { FOTO.yaw -= dy; FOTO.pitch += dp; fotoClamp(); }
function fotoZoom(k) { FOTO.dist *= k; fotoClamp(); }
function fotoPlace() {   // game.js placeCamera, while the photo is framed
  const e = fotoEye(), T = FOTO.T, fv = fotoFov();
  camera.position.set(e[0], e[1], e[2]);
  camera.lookAt(T[0], T[1], T[2]);
  if (camera.fov !== fv) { camera.fov = fv; camera.updateProjectionMatrix(); }
  cam.fov = -1;
  camera.updateMatrixWorld(true);
}

// ---- each step: the keys and a controller (pads.js turns its sticks and buttons into keys) ------------------------
function fotoStep(dt) {
  if (FOTO.res) {   // the photo is taken: its card
    if (pressed('Escape') || pressed('Space') || pressed('KeyP') || pressed('Backspace')) { fotoAgain(); return; }
    if ((pressed('Enter') && !pressed('KeyP')) || pressed('KeyJ')) { const b = FOTO.el.querySelector('.res .go'); if (b && !b.disabled) b.click(); }
    return;
  }
  if (pressed('Escape') || pressed('Space') || pressed('KeyP') || pressed('Backspace')) { fotoClose(); return; }
  if ((pressed('Enter') && !pressed('KeyP')) || pressed('KeyJ')) { fotoShoot(); return; }   // a controller's Start is Enter and P at once: that one goes back
  if (pressed('KeyF') || pressed('KeyN')) fotoSetF((FOTO.f + 1) % FOTO_FILT.length);
  if (pressed('KeyR') || pressed('KeyH')) fotoSetMon(!FOTO.mon);
  if (pressed('KeyT')) fotoSetLens((FOTO.lens + 1) % FOTO_LENS.length);
  for (let i = 1; i <= FOTO_FILT.length; i++) if (pressed('Digit' + i)) fotoSetF(i - 1);
  const k = c => down.has(c) ? 1 : 0, fast = k('ShiftLeft') || k('ShiftRight') ? 2.6 : 1;
  const mv = (10 + FOTO.dist * 0.7) * dt * fast;
  const f = k('KeyW') - k('KeyS'), r = k('KeyD') - k('KeyA'), u = k('KeyE') - k('KeyQ');
  if (f || r || u) fotoPan(r * mv, f * mv, u * mv * 0.6);
  const ay = k('ArrowLeft') - k('ArrowRight'), ap = k('ArrowDown') - k('ArrowUp');
  if (ay || ap) fotoTurn(-ay * 1.8 * dt * fast, ap * 1.0 * dt * fast);
  const z = k('KeyK') + k('Equal') + k('NumpadAdd') - k('KeyL') - k('Minus') - k('NumpadSubtract');
  if (z) fotoZoom(Math.exp(-z * 1.4 * dt * fast));
}

// ---- drawing: the world from the photo's camera, no HUD; the filter on the picture, the edge and the mark over it --
function fotoRender() {
  if (!renderer) return;
  const L = cam.look;
  cam.look = FOTO.T;   // the sun's shadows round what the photo looks at
  try {
    for (const p of PL.list) if (p.R && p.R.root) p.R.root.visible = FOTO.mon;   // two players: the other one too, posed where the pause left it
    renderWorld(FOTO.mon);
  } finally { cam.look = L; }
}
function fotoDraw() {
  hudClear(true);
  if (!renderer) { drawNoGL(); return; }
  fotoRender();
  fotoDecoLayout();
  if (FOTO.toastT && uiT > FOTO.toastT) { FOTO.toastT = 0; const e = FOTO.el && FOTO.el.querySelector('.toast'); if (e) e.classList.remove('on'); }
}
function fotoCss(F) {
  return F.ops.map(([k, v]) => k === 'hue-rotate' ? k + '(' + v + 'deg)' : k + '(' + v + ')').join(' ');
}
function fotoApply() { canvas.style.filter = FOTO.on ? fotoCss(fotoFilt()) : ''; fotoDecoLayout(true); fotoRenderUi(); }
function fotoSetF(i) { FOTO.f = i; fotoApply(); sfx('ui_change'); fotoToast(desc2(fotoFilt()), 1.2); }
function fotoSetMon(on) { FOTO.mon = on; fotoRenderUi(); sfx('ui_change'); fotoToast(on ? t('Con el monstruo', 'Monster in') : t('Sin el monstruo', 'Monster out'), 1.2); }
function fotoSetLens(i) { FOTO.lens = i; fotoRenderUi(); sfx('ui_change'); fotoToast(t('Lente: ', 'Lens: ') + desc2(FOTO_LENS[i]), 1.2); }
function fotoSetMark(on) { FOTO.mark = on; fotoApply(); sfx('ui_change'); fotoToast(on ? t('Con el nombre del juego', "With the game's name") : t('Sin el nombre del juego', "Without the game's name"), 1.2); }
function fotoSetDof(on) { FOTO.dof = on; fotoRenderUi(); sfx('ui_change'); fotoToast(on ? t('Fondo desenfocado', 'Background out of focus') : t('Todo nítido', 'All in focus'), 1.2); }
// style.js asks this each frame: how far away to focus (the photo's target), or 0 for no lens blur
function fotoDof() { return FOTO.on && FOTO.dof && HIRES ? FOTO.dist : 0; }
const desc2 = o => LANG === 'en' ? o.en : o.es;

// the cinema bars, the dark edge and the mark: the same sizes on screen and on the saved photo (fotoDeco below)
function fotoBox(w, h) {
  const F = fotoFilt(), bar = F.bars ? Math.max(0, (h - w / 2.39) / 2) : 0, size = Math.max(10, h * 0.045);
  return { bar, size, right: w * 0.022, base: bar > size * 1.3 ? h - (bar - size * 0.7) / 2 : h - h * 0.035, vig: F.vig || 0 };
}
function fotoDecoLayout(force) {
  const d = FOTO.deco; if (!d || !FOTO.on) return;
  const r = stage.getBoundingClientRect(), sig = r.width + 'x' + r.height + '|' + FOTO.f + FOTO.mark;
  if (!force && sig === FOTO.sig) return;
  FOTO.sig = sig;
  const B = fotoBox(r.width, r.height);
  d.querySelector('.vig').style.background = B.vig ? 'radial-gradient(ellipse farthest-corner at center, rgba(0,0,0,0) 45%, rgba(0,0,0,' + B.vig + ') 100%)' : 'none';
  for (const b of d.querySelectorAll('.bar')) b.style.height = B.bar + 'px';
  const m = d.querySelector('.mk');
  m.hidden = !FOTO.mark; m.style.fontSize = B.size + 'px'; m.style.right = B.right + 'px'; m.style.top = (B.base - B.size) + 'px';
}
function fotoDeco(g, w, h) {   // on the saved photo
  const B = fotoBox(w, h);
  if (B.vig) {
    g.save(); g.translate(w / 2, h / 2); g.scale(1, h / w);
    const R = Math.SQRT1_2 * w, v = g.createRadialGradient(0, 0, 0, 0, 0, R);
    v.addColorStop(0.45, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,' + B.vig + ')');
    g.fillStyle = v; g.fillRect(-w / 2, -w / 2, w, w); g.restore();
  }
  if (B.bar) { g.fillStyle = '#000'; g.fillRect(0, 0, w, B.bar); g.fillRect(0, h - B.bar, w, B.bar); }
  if (FOTO.mark) {
    g.save(); g.font = B.size + 'px "Permanent Marker", "Patrick Hand", cursive'; g.textAlign = 'right'; g.textBaseline = 'alphabetic';
    g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = B.size * 0.25; g.shadowOffsetY = B.size * 0.06;
    g.fillStyle = 'rgba(255,255,255,0.88)'; g.fillText('Aplasta Ciudad', w - B.right, B.base - B.size * 0.22);
    g.restore();
  }
}

// ---- the filter on the saved pixels: each CSS function as its matrix (Filter Effects, W3C) -------------------------
function fotoMat(k, v) {
  const s = 1 - v;
  if (k === 'grayscale') return [0.2126 + 0.7874 * s, 0.7152 - 0.7152 * s, 0.0722 - 0.0722 * s, 0.2126 - 0.2126 * s, 0.7152 + 0.2848 * s, 0.0722 - 0.0722 * s, 0.2126 - 0.2126 * s, 0.7152 - 0.7152 * s, 0.0722 + 0.9278 * s, 0];
  if (k === 'sepia') return [0.393 + 0.607 * s, 0.769 - 0.769 * s, 0.189 - 0.189 * s, 0.349 - 0.349 * s, 0.686 + 0.314 * s, 0.168 - 0.168 * s, 0.272 - 0.272 * s, 0.534 - 0.534 * s, 0.131 + 0.869 * s, 0];
  if (k === 'saturate') return [0.213 + 0.787 * v, 0.715 - 0.715 * v, 0.072 - 0.072 * v, 0.213 - 0.213 * v, 0.715 + 0.285 * v, 0.072 - 0.072 * v, 0.213 - 0.213 * v, 0.715 - 0.715 * v, 0.072 + 0.928 * v, 0];
  if (k === 'hue-rotate') {
    const a = v * Math.PI / 180, c = Math.cos(a), n = Math.sin(a);
    return [0.213 + c * 0.787 - n * 0.213, 0.715 - c * 0.715 - n * 0.715, 0.072 - c * 0.072 + n * 0.928,
      0.213 - c * 0.213 + n * 0.143, 0.715 + c * 0.285 + n * 0.140, 0.072 - c * 0.072 - n * 0.283,
      0.213 - c * 0.213 - n * 0.787, 0.715 - c * 0.715 + n * 0.715, 0.072 + c * 0.928 + n * 0.072, 0];
  }
  if (k === 'brightness') return [v, 0, 0, 0, v, 0, 0, 0, v, 0];
  if (k === 'contrast') return [v, 0, 0, 0, v, 0, 0, 0, v, (0.5 - 0.5 * v) * 255];
  return null;
}
function fotoPixels(g, w, h, ops) {   // the functions joined into one matrix, as the browser itself joins them, then clamped once
  let A = null;
  for (const [k, v] of ops) {
    const m = fotoMat(k, v); if (!m) continue;
    const B = [m[0], m[1], m[2], m[9], m[3], m[4], m[5], m[9], m[6], m[7], m[8], m[9]];
    if (!A) { A = B; continue; }
    const C = [];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) C.push(B[r * 4] * A[c] + B[r * 4 + 1] * A[4 + c] + B[r * 4 + 2] * A[8 + c] + (c === 3 ? B[r * 4 + 3] : 0));
    A = C;
  }
  if (!A) return;
  const im = g.getImageData(0, 0, w, h), d = im.data, n = d.length;
  for (let i = 0; i < n; i += 4) {
    const r = d[i], gg = d[i + 1], b = d[i + 2];   // the array clamps and rounds on its own
    d[i] = A[0] * r + A[1] * gg + A[2] * b + A[3];
    d[i + 1] = A[4] * r + A[5] * gg + A[6] * b + A[7];
    d[i + 2] = A[8] * r + A[9] * gg + A[10] * b + A[11];
  }
  g.putImageData(im, 0, 0);
}

// ---- taking it ---------------------------------------------------------------------------------------------------
function fotoMake() {   // the picture as it stands on screen, at the screen's own pixels (the PS1 look: its big pixels, made bigger)
  fotoRender();
  const src = canvas, w0 = src.width, h0 = src.height, F = fotoFilt();
  const small = document.createElement('canvas'); small.width = w0; small.height = h0;
  const gs = small.getContext('2d', { willReadFrequently: true });
  if (renderer.present) renderer.present();   // webgpu.js: the frame onto the canvas before it is read
  gs.drawImage(src, 0, 0);
  fotoPixels(gs, w0, h0, F.ops);
  const up = h0 >= 1000 ? 1 : Math.min(5, Math.ceil(1080 / h0));
  let out = small;
  if (up > 1) {
    out = document.createElement('canvas'); out.width = w0 * up; out.height = h0 * up;
    const go = out.getContext('2d'); go.imageSmoothingEnabled = HIRES; go.drawImage(small, 0, 0, out.width, out.height);
  }
  fotoDeco(out.getContext('2d'), out.width, out.height);
  return out;
}
async function fotoShoot() {
  if (FOTO.busy || FOTO.res) return;
  FOTO.busy = true;
  sfx('foto');
  const fl = FOTO.el.querySelector('.flash'); fl.classList.remove('on'); void fl.offsetWidth; fl.classList.add('on');
  try {
    if (FOTO.mark && typeof shareFonts === 'function') await shareFonts();
    const c = fotoMake(), b = await toBlob(c, 'image/jpeg', 0.92);
    if (!b) { fotoToast(t('No se pudo tomar la foto.', "Couldn't take the photo."), 2.5); return; }
    FOTO.res = { blob: b, url: URL.createObjectURL(b), w: c.width, h: c.height, msg: '' };
    fotoRenderUi(true);
    if (typeof cuentaAdd === 'function') cuentaAdd('fotos');
  } catch (e) { fotoToast(t('No se pudo tomar la foto.', "Couldn't take the photo."), 2.5); }
  finally { FOTO.busy = false; }
}
function fotoName() { const d = new Date(), z = n => String(n).padStart(2, '0'); return 'aplasta-ciudad-' + d.getFullYear() + z(d.getMonth() + 1) + z(d.getDate()) + '-' + z(d.getHours()) + z(d.getMinutes()) + z(d.getSeconds()) + '.jpg'; }
function fotoText() { return t('Mi destrozo en ', 'My wreck in ') + shareCity() + ' · Aplasta Ciudad ' + SHARE_URL; }
function fotoShare() {   // share.js: the phone's sheet (save to photos is there), or a download
  const R = FOTO.res; if (!R) return;
  sendFile(R.blob, R.name || (R.name = fotoName()), fotoText(), m => { R.msg = m; fotoRenderUi(); });
}
function fotoSave() {
  const R = FOTO.res; if (!R) return;
  saveFile(R.blob, R.name || (R.name = fotoName()), m => { R.msg = m; fotoRenderUi(); });
}
function fotoAgain() {
  const R = FOTO.res; if (!R) return;
  setTimeout(() => URL.revokeObjectURL(R.url), 60000);   // a download may still be reading it
  FOTO.res = null; fotoRenderUi(); sfx('ui_back');
}

// ---- the page over the picture --------------------------------------------------------------------------------------
function fotoHint() {
  if (inputMode === 'touch') return t('Arrastra para girar, pellizca para acercar y mueve con dos dedos. Toca la imagen para ocultar los botones.', 'Drag to turn, pinch to come closer and move with two fingers. Tap the picture to hide the buttons.');
  if (inputMode === 'pad') return t('Stick izquierdo: mover · derecho: girar · RB y LB: acercar · Y: filtro · A: tomar la foto · B: volver', 'Left stick: move · right: turn · RB and LB: zoom · Y: filter · A: take the photo · B: back');
  return t('Arrastra para girar (clic derecho para mover) · rueda: acercar · WASD, Q y E: mover · F: filtro · Enter: tomar la foto · un clic oculta los botones', 'Drag to turn (right-click to move) · wheel: zoom · WASD, Q and E: move · F: filter · Enter: take the photo · a click hides the buttons');
}
function fotoToast(s, sec) {
  const e = FOTO.el && FOTO.el.querySelector('.toast'); if (!e) return;
  e.textContent = s; e.classList.add('on'); FOTO.toastT = uiT + (sec || 2);
}
function fotoBuild() {
  if (!document.getElementById('fotocss')) { const st = document.createElement('style'); st.id = 'fotocss'; st.textContent = FOTO_CSS; document.head.appendChild(st); }
  if (!FOTO.deco) {
    const d = FOTO.deco = document.createElement('div'); d.id = 'fotodeco';
    d.innerHTML = '<div class="vig"></div><div class="bar t"></div><div class="bar b"></div><div class="mk">Aplasta Ciudad</div>';
    stage.appendChild(d);
  }
  FOTO.deco.hidden = false;
  if (!FOTO.el) {
    const el = FOTO.el = document.createElement('div'); el.id = 'foto'; el.tabIndex = -1;
    el.setAttribute('role', 'dialog');
    el.innerHTML = '<div class="pad"></div><div class="flash"></div><p class="toast" aria-live="polite"></p><div class="ui"></div><div class="resbox"></div>';
    document.body.appendChild(el);
    for (const ev of ['keydown', 'keyup']) el.addEventListener(ev, e => {   // the keys still reach the game (moving, F, Enter), except on a button
      if (ev === 'keydown' && (e.key === 'Enter' || e.key === ' ') && e.target.closest('button')) e.stopPropagation();
    });
    el.addEventListener('pointerdown', fotoDown); el.addEventListener('pointermove', fotoMove);
    el.addEventListener('pointerup', fotoUp); el.addEventListener('pointercancel', fotoUp); el.addEventListener('lostpointercapture', fotoUp);
    el.addEventListener('wheel', e => { e.preventDefault(); e.stopPropagation(); if (!FOTO.res) fotoZoom(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.004)); }, { passive: false });
    el.addEventListener('contextmenu', e => e.preventDefault());
    el.addEventListener('mousemove', e => e.stopPropagation());   // index.html's drag turns the game's camera, not this one
    el.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b || b.disabled) return;
      if (typeof startAudio === 'function') startAudio();
      const k = b.dataset.k;
      if (k === 'back') fotoClose(); else if (k === 'shot') fotoShoot();
      else if (k === 'mon') fotoSetMon(!FOTO.mon); else if (k === 'mark') fotoSetMark(!FOTO.mark); else if (k === 'dof') fotoSetDof(!FOTO.dof);
      else if (k === 'lens') fotoSetLens((FOTO.lens + 1) % FOTO_LENS.length);
      else if (k === 'f') fotoSetF(Number(b.dataset.i));
      else if (k === 'share') fotoShare(); else if (k === 'save') fotoSave(); else if (k === 'again') fotoAgain();
    });
  }
  FOTO.el.hidden = false; FOTO.sig = '';
  fotoRenderUi();
  FOTO.el.focus({ preventScroll: true });
}
function fotoRenderUi(focus) {   // the bars over the picture: drawn once when the mode opens; after that only what changed
  const el = FOTO.el; if (!el || !FOTO.on) return;
  const ui = el.querySelector('.ui');
  if (!ui.firstChild) {
    let h = '<div class="top"><button class="pill back" data-k="back" aria-label="' + t('Volver a la pausa', 'Back to the pause') + '"><span aria-hidden="true">‹</span> ' + t('Volver', 'Back') + '</button>';
    h += '<b class="ttl">' + t('Modo foto', 'Photo mode') + '</b><span class="tgs">';
    h += '<button class="pill" data-k="mon" aria-label="' + t('Monstruo en la foto', 'Monster in the photo') + '">' + fotoIco('mon') + '<span>' + t('Monstruo', 'Monster') + '</span></button>';
    h += '<button class="pill on" data-k="lens" aria-label="' + t('Lente', 'Lens') + '">' + fotoIco('lens') + '<span class="ln"></span></button>';
    if (HIRES) h += '<button class="pill" data-k="dof" aria-label="' + t('Fondo desenfocado', 'Background out of focus') + '">' + fotoIco('lens') + '<span>' + t('Fondo', 'Depth') + '</span></button>';
    h += '<button class="pill" data-k="mark" aria-label="' + t('Nombre del juego en la foto', "The game's name on the photo") + '">' + fotoIco('tag') + '<span>' + t('Marca', 'Logo') + '</span></button>';
    h += '</span></div><div class="bot"><div class="filt" role="radiogroup" aria-label="' + t('Filtro', 'Filter') + '">';
    FOTO_FILT.forEach((F, i) => { h += '<button class="chip" role="radio" data-k="f" data-i="' + i + '"><i style="filter:' + (fotoCss(F) || 'none') + '"></i>' + desc2(F) + '</button>'; });
    h += '</div><button class="shot" data-k="shot" aria-label="' + t('Tomar la foto', 'Take the photo') + '">' + fotoIco('foto') + '</button></div>';
    ui.innerHTML = h;
  }
  const set = (sel, on) => { const b = ui.querySelector(sel); if (b) { b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); } };
  set('[data-k="mon"]', FOTO.mon); set('[data-k="mark"]', FOTO.mark); set('[data-k="dof"]', FOTO.dof);
  ui.querySelector('.ln').textContent = desc2(FOTO_LENS[FOTO.lens]);
  for (const b of ui.querySelectorAll('.chip')) { const on = Number(b.dataset.i) === FOTO.f; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); b.removeAttribute('aria-pressed'); }
  el.classList.toggle('hide', FOTO.hide && !FOTO.res);
  // the photo, once taken: its card
  const R = FOTO.res, box = el.querySelector('.resbox');
  if (!R) { if (box.firstChild) box.innerHTML = ''; return; }
  const sh = canShareFiles('image/jpeg');
  let h = '<div class="res"><div class="card" role="dialog" aria-label="' + t('Tu foto', 'Your photo') + '"><b>' + t('¡Foto lista!', 'Photo ready!') + '</b><img src="' + R.url + '" alt="' + t('La foto que tomaste', 'The photo you took') + '">';
  h += '<div class="row">' + (sh ? '<button class="go" data-k="share">' + (APP || inputMode === 'touch' ? t('Guardar o compartir', 'Save or share') : t('Compartir', 'Share')) + '</button><button data-k="save">' + fotoIco('dl') + t('Descargar', 'Download') + '</button>'
    : '<button class="go" data-k="save">' + fotoIco('dl') + t('Guardar imagen', 'Save picture') + '</button>') + '</div>';
  if (R.msg) h += '<p class="mine">' + R.msg + '</p>';
  h += '<button class="link" data-k="again">' + t('Tomar otra', 'Take another') + '</button></div></div>';
  const keep = document.activeElement && box.contains(document.activeElement) ? document.activeElement.dataset.k : '';
  box.innerHTML = h;
  const f = (keep && box.querySelector('[data-k="' + keep + '"]')) || (focus && box.querySelector('.go'));
  if (f) f.focus();
}
function fotoIco(n) { return '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">' + DICO[n] + '</svg>'; }

// ---- fingers and the mouse on the picture ------------------------------------------------------------------------
function fotoDown(e) {
  e.stopPropagation();   // the menus under it (menu.js) never see it
  if (!e.target.classList.contains('pad')) return;
  e.preventDefault();
  if (typeof startAudio === 'function') startAudio();
  try { e.target.setPointerCapture(e.pointerId); } catch (er) { /* fine */ }
  FOTO.ptr.set(e.pointerId, { x: e.clientX, y: e.clientY, b: e.button, sh: e.shiftKey });
  FOTO.pin = null;
  FOTO.tap = FOTO.ptr.size === 1 ? { id: e.pointerId, x: e.clientX, y: e.clientY, at: performance.now() } : null;
}
function fotoMove(e) {
  e.stopPropagation();
  const p = FOTO.ptr.get(e.pointerId); if (!p) return;
  e.preventDefault();
  const dx = e.clientX - p.x, dy = e.clientY - p.y;
  if (FOTO.tap && Math.hypot(e.clientX - FOTO.tap.x, e.clientY - FOTO.tap.y) > 8) FOTO.tap = null;
  const k = 200 / Math.max(200, stage.getBoundingClientRect().height);   // the same turn for the same share of the screen
  if (FOTO.ptr.size >= 2) {   // two fingers: the gap between them comes closer, their middle moves
    p.x = e.clientX; p.y = e.clientY;
    const [a, b] = [...FOTO.ptr.values()], gap = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    if (FOTO.pin) {
      if (gap > 10 && FOTO.pin.gap > 10) fotoZoom(FOTO.pin.gap / gap);
      const s = FOTO.dist * 0.0022 * k * (fotoFov() / 50);
      fotoPan(-(mx - FOTO.pin.mx) * s * 2, (my - FOTO.pin.my) * s * 2);
    }
    FOTO.pin = { gap, mx, my };
    return;
  }
  p.x = e.clientX; p.y = e.clientY;
  if (p.b === 2 || p.b === 1 || p.sh) { const s = FOTO.dist * 0.0022 * k * (fotoFov() / 50) * 2; fotoPan(-dx * s, dy * s); }
  else fotoTurn(dx * 0.008 * k * 1.6, dy * 0.006 * k * 1.6);
}
function fotoUp(e) {
  e.stopPropagation();
  if (!FOTO.ptr.has(e.pointerId)) return;
  FOTO.ptr.delete(e.pointerId); FOTO.pin = null;
  const tp = FOTO.tap; FOTO.tap = null;
  if (e.type === 'pointerup' && tp && tp.id === e.pointerId && performance.now() - tp.at < 350) {   // a tap: the buttons out of the way, and back
    FOTO.hide = !FOTO.hide; FOTO.el.classList.toggle('hide', FOTO.hide);
  }
}

const FOTO_CSS = `
#foto { position: fixed; inset: 0; z-index: 25; touch-action: none; -webkit-user-select: none; user-select: none; outline: none;
  font: 17px/1.2 "Patrick Hand", "Comic Sans MS", cursive; color: var(--ink, #33261c); }
#foto[hidden], #fotodeco[hidden] { display: none; }
#foto * { box-sizing: border-box; }
#foto .pad { position: absolute; inset: 0; cursor: grab; }
#foto .ui, #foto .resbox { position: absolute; inset: 0; pointer-events: none; } #foto .resbox > * { pointer-events: auto; }
#foto .pad:active { cursor: grabbing; }
#foto button { font: inherit; color: inherit; cursor: pointer; -webkit-tap-highlight-color: transparent; touch-action: manipulation; }
#foto button:focus-visible { outline: 3px solid var(--acc, #c4531c); outline-offset: 2px; }
#foto .ico { width: 22px; height: 22px; stroke: currentColor; fill: none; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; flex: none; }
#foto .top { position: absolute; left: 0; right: 0; top: 0; display: flex; align-items: center; gap: 8px; pointer-events: none;
  padding: max(8px, var(--st, env(safe-area-inset-top))) max(10px, var(--sr, env(safe-area-inset-right))) 0 max(10px, var(--sl, env(safe-area-inset-left))); }
#foto .top > * { pointer-events: auto; }
#foto .ttl { font: 22px/1 "Permanent Marker", "Patrick Hand", cursive; font-weight: 400; color: #fff; text-shadow: 0 1px 4px rgba(0,0,0,0.7); white-space: nowrap; pointer-events: none; }
#foto .tgs { margin-left: auto; display: flex; gap: 6px; }
#foto .pill { display: inline-flex; align-items: center; gap: 5px; min-height: 42px; padding: 4px 12px; border-radius: 22px; border: 2px solid rgba(var(--inkr, 51,38,28),0.7);
  background: rgba(var(--papr, 240,229,207),0.92); box-shadow: 0 2px 0 rgba(0,0,0,0.25); }
#foto .pill:not(.on) { opacity: 0.72; } #foto .pill:not(.on) .ico { opacity: 0.5; }
#foto .pill.back { font-size: 18px; } #foto .pill.back span { font-size: 26px; line-height: 0.6; }
#foto .bot { position: absolute; left: 0; right: 0; bottom: 0; display: flex; align-items: flex-end; gap: 10px; pointer-events: none;
  padding: 0 max(10px, var(--sr, env(safe-area-inset-right))) max(10px, var(--sb, env(safe-area-inset-bottom))) max(10px, var(--sl, env(safe-area-inset-left))); }
#foto .bot > * { pointer-events: auto; }
#foto .filt { flex: 1 1 auto; min-width: 0; display: flex; gap: 6px; overflow-x: auto; overscroll-behavior: contain; touch-action: pan-x; padding: 4px 2px; scrollbar-width: none; }
#foto .filt::-webkit-scrollbar { display: none; }
#foto .chip { flex: none; display: inline-flex; align-items: center; gap: 6px; min-height: 42px; padding: 4px 12px 4px 5px; border-radius: 22px;
  border: 2px solid rgba(var(--inkr, 51,38,28),0.55); background: rgba(var(--papr, 240,229,207),0.9); white-space: nowrap; }
#foto .chip i { width: 30px; height: 30px; border-radius: 50%; border: 1.5px solid rgba(0,0,0,0.35);
  background: linear-gradient(135deg, #f5b04a 0 30%, #e0553a 30% 55%, #4b7fb8 55% 80%, #5d9b48 80%); }
#foto .chip.on { border: 3px solid var(--acc, #c4531c); background: rgb(var(--papr, 240,229,207)); color: var(--acc, #c4531c); }
#foto .shot { flex: none; width: 70px; height: 70px; border-radius: 50%; border: 4px solid #fff; background: var(--acc, #c4531c); color: #fff; display: grid; place-items: center;
  box-shadow: 0 0 0 3px rgba(0,0,0,0.35), 0 4px 12px rgba(0,0,0,0.4); padding: 0; }
#foto .shot .ico { width: 34px; height: 34px; }
#foto .shot:active { transform: scale(0.94); }
#foto.hide .top, #foto.hide .bot { opacity: 0; pointer-events: none; } #foto.hide .top *, #foto.hide .bot * { pointer-events: none; }
#foto .top, #foto .bot { transition: opacity 0.2s; }
#foto .toast { position: absolute; left: 50%; top: calc(max(8px, var(--st, env(safe-area-inset-top))) + 52px); transform: translateX(-50%); margin: 0; max-width: min(560px, 92vw);
  background: rgba(20,12,8,0.72); color: #fff; border-radius: 14px; padding: 6px 14px; text-align: center; font-size: 16px; opacity: 0; transition: opacity 0.25s; pointer-events: none; }
#foto .toast.on { opacity: 1; }
#foto .flash { position: absolute; inset: 0; background: #fff; opacity: 0; pointer-events: none; }
#foto .flash.on { animation: fotoflash 0.45s ease-out; }
@keyframes fotoflash { 0% { opacity: 0.9; } 100% { opacity: 0; } }
#foto .res { position: absolute; inset: 0; display: grid; place-items: center; background: rgba(10,6,4,0.55); touch-action: auto;
  padding: max(10px, var(--st, env(safe-area-inset-top))) max(10px, var(--sr, env(safe-area-inset-right))) max(10px, var(--sb, env(safe-area-inset-bottom))) max(10px, var(--sl, env(safe-area-inset-left))); }
#foto .res .card { width: min(520px, 100%); max-height: 100%; overflow-y: auto; background: var(--card, #f0e5cf); border: 2px solid var(--ink, #33261c); border-radius: 24px 18px 26px 17px;
  box-shadow: 0 12px 30px rgba(0,0,0,0.35); padding: 14px; display: flex; flex-direction: column; align-items: center; gap: 10px; text-align: center; }
#foto .res b { font: 24px/1 "Permanent Marker", "Patrick Hand", cursive; font-weight: 400; color: var(--gold, #8a4e0c); }
#foto .res img { display: block; max-width: 100%; max-height: min(48vh, 300px); border-radius: 6px; border: 6px solid #fff; box-shadow: 0 4px 14px rgba(0,0,0,0.3); transform: rotate(-1.2deg); }
#foto .res .row { display: flex; gap: 8px; width: 100%; flex-wrap: wrap; }
#foto .res .row button { flex: 1 1 40%; display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 48px; border-radius: 18px 14px 20px 13px;
  border: 2px solid var(--ink, #33261c); background: var(--pap, #ece2ce); box-shadow: 0 3px 0 rgba(0,0,0,0.25); font-size: 18px; }
#foto .res .row button.go { background: linear-gradient(var(--b1, #e0743a), var(--b2, #c4531c)); border-color: var(--bl, #7a2c0c); color: var(--bi, #fff); font-family: "Permanent Marker", "Patrick Hand", cursive; }
#foto .res .link { border: 0; background: none; text-decoration: underline; color: var(--ink2, #6f604f); min-height: 38px; }
#foto .res .mine { margin: 0; color: var(--green, #3d7330); }
#fotodeco { position: absolute; inset: 0; pointer-events: none; overflow: hidden; z-index: 2; }
#fotodeco .vig { position: absolute; inset: 0; }
#fotodeco .bar { position: absolute; left: 0; right: 0; height: 0; background: #000; } #fotodeco .bar.t { top: 0; } #fotodeco .bar.b { bottom: 0; }
#fotodeco .mk { position: absolute; white-space: nowrap; line-height: 1; color: rgba(255,255,255,0.88); font-family: "Permanent Marker", "Patrick Hand", cursive; text-shadow: 0 1px 4px rgba(0,0,0,0.55); }
#fotodeco .mk[hidden] { display: none; }
@media (orientation: portrait) and (max-width: 640px) { #foto .bot { flex-direction: column; align-items: center; gap: 8px; } #foto .filt { width: 100%; flex: none; } }
@media (max-width: 560px) { #foto .ttl { display: none; } #foto .pill span { display: none; } #foto .pill.back span { display: inline; } #foto .pill { padding: 4px 10px; } }
@media (max-height: 430px) { #foto .shot { width: 60px; height: 60px; } #foto .chip { min-height: 38px; } #foto .chip i { width: 26px; height: 26px; } #foto .pill { min-height: 38px; } }
`;
