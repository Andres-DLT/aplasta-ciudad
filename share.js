'use strict';
// Share the wreck: at the end of a round, MANDAR RETO opens a sheet that sends that round as a challenge (reto.js: a link
// to the same city with this score to beat). With two players, or the picture alone, it is COMPARTIR: a card (the round's biggest moment, kept by
// slowmo.js, the score, the city and the monster) and, where the browser can record one, a short clip of that moment
// in slow motion that ends on the card. On a phone each one goes out through the phone's own share sheet (WhatsApp,
// Messages, and the rest); where the browser can't share files, they download. The card is drawn here, in the
// colours of AJUSTES (theme.js) and in Spanish or English (i18n.js); nothing leaves the device unless the player
// sends it.

const SHARE = { el: null, st: null, card: null, img: null, clip: null, clipType: '', prog: -1, err: '', urls: [], vurl: '', iurl: '' };
const SHARE_URL = 'https://andres-dlt.github.io/aplasta-ciudad/';
const SHARE_W = 1080, SHARE_H = 1350, CLIP_W = 720, CLIP_H = 900;
DICO.share = '<path d="M12 15V3.5M7.5 8 12 3.5 16.5 8"/><path d="M5 12v7.5h14V12"/>';

// menu.js: the button on the end screens
function shareItem() {
  if (!renderer || NET.on) return null;
  return ['share', retoLink() ? t('MANDAR RETO', 'SEND CHALLENGE') : t('COMPARTIR', 'SHARE'), shareOpen];
}
function shareBusy() { if (SHARE.el && !document.body.contains(SHARE.el)) SHARE.el = null; return !!SHARE.el; }

// ---- the words ---------------------------------------------------------------------------------------------------
function shareCity() { const T = THEMES[themeOf(cityNum)]; return T && T.label ? t(T.label[0], T.label[1]) : t('la bahía', 'the bay'); }
function shareMon(k) { return desc(MON[k].name); }
function shareNum(n) { return Math.round(n).toLocaleString(LANG === 'en' ? 'en-US' : 'es-MX'); }
function shareFacts() {
  const st = state, win = scene === 'results', pct = Math.floor(st.city || 0), two = PL.n > 1, vs = two && PL.mode === 'vs';
  let head, line, big = shareNum(st.score), small = t('puntos', 'points');
  if (vs) {
    const w = PL.round && PL.round.winner >= 0 ? PL.round.winner : 0;
    head = t('¡Gana el jugador ' + (w + 1) + '!', 'Player ' + (w + 1) + ' wins!');
    line = shareMon(PL.kinds[0]) + ' ' + PL.round.wins[0] + ' – ' + PL.round.wins[1] + ' ' + shareMon(PL.kinds[1]);
    big = PL.round.wins[0] + ' – ' + PL.round.wins[1]; small = shareMon(PL.kinds[0]) + t(' contra ', ' vs ') + shareMon(PL.kinds[1]);
  } else {
    head = win ? (inCamp() ? (HX.campDone ? t('¡Campaña completa!', 'Campaign complete!') : t('¡Nivel ' + (HX.lvl + 1) + ' superado!', 'Level ' + (HX.lvl + 1) + ' cleared!')) : t('¡Ciudad arrasada!', 'City flattened!'))
      : HX.why === 'time' ? t('Se acabó el tiempo', "Time's up") : two ? t('¡Nos derribaron!', 'Knocked down!') : t('¡Me derribaron!', 'Knocked down!');
    line = two ? t('Arrasamos el ' + pct + '% de ' + shareCity() + ' con ' + shareMon(PL.kinds[0]) + ' y ' + shareMon(PL.kinds[1]), 'We flattened ' + pct + '% of ' + shareCity() + ' as ' + shareMon(PL.kinds[0]) + ' and ' + shareMon(PL.kinds[1]))
      : t('Arrasé el ' + pct + '% de ' + shareCity() + ' con ' + shareMon(monKind), 'I flattened ' + pct + '% of ' + shareCity() + ' as ' + shareMon(monKind));
  }
  const dare = vs ? t('¿Quién sigue?', "Who's next?") : two ? t('¿Nos superas?', 'Can you beat us?') : t('¿Me superas?', 'Can you beat me?');
  return { head, line, dare, big, small, score: vs ? null : st.score, win: win || vs, pct };
}
function shareText() {
  const f = shareFacts();
  if (f.score === null) return f.head + ' ' + f.line + '. ' + t('Juega Aplasta Ciudad: ', 'Play Aplasta Ciudad: ') + SHARE_URL;
  return f.line + ': ' + shareNum(f.score) + t(' puntos en Aplasta Ciudad. ', ' points in Aplasta Ciudad. ') + f.dare + ' ' + (retoLink() || SHARE_URL);
}

// ---- the card ----------------------------------------------------------------------------------------------------
function shareInk() {
  const cs = getComputedStyle(document.documentElement), v = (k, d) => (cs.getPropertyValue(k) || '').trim() || d;
  const paint = STYLE.ui === 'paint';
  return paint ? { pap: v('--pap', '#ece2ce'), card: v('--card', '#f0e5cf'), ink: v('--ink', '#33261c'), ink2: v('--ink2', '#6f604f'), acc: v('--acc', '#c4531c'), gold: v('--gold', '#8a4e0c'), red: v('--red', '#a82a22'), green: v('--green', '#3d7330') }
    : { pap: '#1a0c28', card: '#26123a', ink: '#ffffff', ink2: '#a8aec0', acc: '#ff8a1e', gold: '#ffd34a', red: '#ff4a3a', green: '#58e05a' };
}
const MARK = '"Permanent Marker", "Patrick Hand", cursive', HAND = '"Patrick Hand", "Comic Sans MS", cursive';
function fitFont(g, s, font, size, maxW) { let z = size; do { g.font = font.replace('#', z); z -= 2; } while (g.measureText(s).width > maxW && z > 12); }
function sharePaper(g, w, h, C) {
  g.fillStyle = C.pap; g.fillRect(0, 0, w, h);
  let s = 12345;   // a few soft blots, the same every time
  const rnd = () => { s = (s * 1664525 + 1013904223) | 0; return (s >>> 8) / 16777216; };
  g.save(); g.globalAlpha = 0.025; g.fillStyle = C.ink;
  for (let i = 0; i < 26; i++) { g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 60 + rnd() * 160, 40 + rnd() * 110, rnd() * 3, 0, Math.PI * 2); g.fill(); }
  g.restore();
}
function sharePhoto(g, src, x, y, w, h, rot, C, zoom) {   // a photo with a paper edge, a little crooked
  g.save(); g.translate(x + w / 2, y + h / 2); g.rotate(rot);
  const m = Math.round(w * 0.025);
  g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(-w / 2 - m + 8, -h / 2 - m + 10, w + 2 * m, h + 2 * m);
  g.fillStyle = C.card; g.fillRect(-w / 2 - m, -h / 2 - m, w + 2 * m, h + 2 * m);
  g.strokeStyle = C.ink; g.lineWidth = 3; g.strokeRect(-w / 2 - m, -h / 2 - m, w + 2 * m, h + 2 * m);
  if (src) {
    const z = zoom || 1, sa = src.width / src.height, da = w / h;
    let sw = src.width, sh = src.height;
    if (sa > da) sw = sh * da; else sh = sw / da;
    sw /= z; sh /= z;
    g.drawImage(src, (src.width - sw) / 2, (src.height - sh) / 2, sw, sh, -w / 2, -h / 2, w, h);
  } else { g.fillStyle = C.ink2; g.fillRect(-w / 2, -h / 2, w, h); }
  g.lineWidth = 2; g.strokeRect(-w / 2, -h / 2, w, h);
  g.restore();
}
function shareMomentPic() {
  const mo = slowMoment(), f = mo.frames;
  return { pic: f.length ? f[Math.min(f.length - 1, Math.round(f.length * 0.3))] : mo.end, label: mo.label, frames: f, end: mo.end };
}
function drawShareCard(g, W, H, pic, label) {
  const C = shareInk(), F = shareFacts(), u = W / 1080;
  sharePaper(g, W, H, C);
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  g.fillStyle = C.acc; g.font = Math.round(92 * u) + 'px ' + MARK; g.fillText('Aplasta Ciudad', W / 2, 132 * u);
  const pw = 940 * u, ph = pw * 9 / 16;
  sharePhoto(g, pic, (W - pw) / 2, 190 * u, pw, ph, -0.022, C);
  let y = 190 * u + ph + 36 * u;
  if (label) {
    g.save(); g.translate(W / 2 + 250 * u, y + 16 * u); g.rotate(0.05);
    g.fillStyle = C.gold; g.font = Math.round(48 * u) + 'px ' + MARK; g.fillText(desc(label), 0, 0);
    g.restore(); y += 40 * u;
  }
  g.fillStyle = F.win ? C.green : C.red;
  g.save(); g.translate(W / 2, y + 74 * u); g.rotate(-0.05);
  fitFont(g, F.head, '#px ' + MARK, Math.round(76 * u), W - 120 * u); g.fillText(F.head, 0, 0); g.restore();
  y += 120 * u;
  g.fillStyle = C.ink;
  fitFont(g, F.big, '#px ' + MARK, Math.round(150 * u), W - 160 * u); g.fillText(F.big, W / 2, y + 130 * u);
  g.fillStyle = C.ink2; fitFont(g, F.small, '#px ' + HAND, Math.round(40 * u), W - 160 * u); g.fillText(F.small, W / 2, y + 178 * u);
  y += 220 * u;
  if (F.score === null) { g.fillStyle = C.acc; g.font = Math.round(40 * u) + 'px ' + HAND; g.fillText(t('Gana quien gane 2 rondas', 'First to win 2 rounds'), W / 2, y + 30 * u); }
  else { g.fillStyle = C.ink; fitFont(g, F.line, '#px ' + HAND, Math.round(46 * u), W - 120 * u); g.fillText(F.line, W / 2, y + 30 * u); }
  g.fillStyle = C.acc; g.font = Math.round(44 * u) + 'px ' + MARK; g.fillText(F.dare, W / 2, H - 92 * u);
  g.fillStyle = C.ink2; g.font = Math.round(36 * u) + 'px ' + HAND; g.fillText(SHARE_URL.replace(/^https:\/\//, '').replace(/\/$/, ''), W / 2, H - 44 * u);
}
function shareFonts() {
  if (!document.fonts || !document.fonts.load) return Promise.resolve();
  return Promise.all([document.fonts.load('40px "Permanent Marker"'), document.fonts.load('40px "Patrick Hand"')]).catch(() => null);
}
function toBlob(c, type, q) { return new Promise(res => { try { c.toBlob(b => res(b), type, q); } catch (e) { res(null); } }); }
async function shareMakeCard() {
  await shareFonts();
  const m = shareMomentPic(), c = document.createElement('canvas');
  c.width = SHARE_W; c.height = SHARE_H;
  drawShareCard(c.getContext('2d'), SHARE_W, SHARE_H, m.pic, m.label);
  SHARE.card = c;
  return toBlob(c, 'image/jpeg', 0.9);
}

// ---- the clip: the moment in slow motion, then the card (recorded from a canvas, as long as it plays) ------------
function clipType() {
  if (typeof MediaRecorder === 'undefined' || !HTMLCanvasElement.prototype.captureStream) return '';
  for (const ty of ['video/mp4;codecs=avc1.42E01E', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']) {
    try { if (MediaRecorder.isTypeSupported(ty)) return ty; } catch (e) { /* next */ }
  }
  return '';
}
function shareMakeClip() {
  return new Promise(resolve => {
    const ty = clipType(); if (!ty || !SHARE.card) { resolve(null); return; }
    const m = shareMomentPic(), C = shareInk(), c = document.createElement('canvas');
    c.width = CLIP_W; c.height = CLIP_H;
    const g = c.getContext('2d');
    const frames = m.frames.length ? m.frames : [], FPS = 30, moment = frames.length ? frames.length / 12 : 2.2, cardT = 2.2, fade = 0.35, total = moment + fade + cardT;
    const draw = tt => {
      if (tt < moment + fade) {
        sharePaper(g, CLIP_W, CLIP_H, C);
        g.textAlign = 'center'; g.fillStyle = C.acc; g.font = '62px ' + MARK; g.fillText('Aplasta Ciudad', CLIP_W / 2, 110);
        const pw = 660, ph = pw * 9 / 16, py = 190;
        const src = frames.length ? frames[Math.min(frames.length - 1, Math.floor(Math.min(tt, moment - 0.01) * 12))] : m.end;
        sharePhoto(g, src, (CLIP_W - pw) / 2, py, pw, ph, -0.02, C, 1 + 0.08 * Math.min(1, tt / moment));
        g.fillStyle = C.ink2; g.font = '34px ' + HAND; g.fillText(t('cámara lenta', 'slow motion'), CLIP_W / 2, py + ph + 70);
        if (m.label) { g.fillStyle = C.gold; g.save(); g.translate(CLIP_W / 2, py + ph + 150); g.rotate(-0.04); fitFont(g, desc(m.label), '#px ' + MARK, 58, CLIP_W - 80); g.fillText(desc(m.label), 0, 0); g.restore(); }
        if (tt > moment) { g.globalAlpha = (tt - moment) / fade; g.drawImage(SHARE.card, 0, 0, CLIP_W, CLIP_H); g.globalAlpha = 1; }
      } else g.drawImage(SHARE.card, 0, 0, CLIP_W, CLIP_H);
    };
    let rec, chunks = [];
    try {
      draw(0);
      const stream = c.captureStream(FPS);
      rec = new MediaRecorder(stream, { mimeType: ty, videoBitsPerSecond: 3000000 });
    } catch (e) { resolve(null); return; }
    rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    rec.onstop = () => { const b = chunks.length ? new Blob(chunks, { type: ty.split(';')[0] }) : null; SHARE.clipType = ty; resolve(b && b.size > 1000 ? b : null); };
    rec.onerror = () => resolve(null);
    const t0 = performance.now();
    rec.start(500);
    const iv = setInterval(() => {
      if (!SHARE.el) { clearInterval(iv); try { rec.stop(); } catch (e) { /* gone */ } chunks = []; return; }   // closed: drop it
      const tt = (performance.now() - t0) / 1000;
      SHARE.prog = Math.min(0.99, tt / total); shareProg();
      draw(Math.min(tt, total));
      if (tt >= total + 0.15) { clearInterval(iv); try { rec.stop(); } catch (e) { resolve(null); } }
    }, 1000 / FPS);
  });
}

// ---- sending: the phone's share sheet, or a download -----------------------------------------------------------
function shareFile(kind) {
  const blob = kind === 'clip' ? SHARE.clip : SHARE.img; if (!blob) return;
  const ext = kind === 'clip' ? (SHARE.clipType.indexOf('mp4') >= 0 ? 'mp4' : 'webm') : 'jpg';
  sendFile(blob, 'aplasta-ciudad.' + ext, shareText(), shareSaid);
}
function shareSave(blob, name) { saveFile(blob, name, shareSaid); }
function shareSaid(m, err) { if (err) SHARE.err = m; else SHARE.msg = m; shareRender(); }
// a file out of the game, from here and from the photo mode (foto.js): the phone's own sheet where it takes files,
// or a download. said(words, isError) tells how it went
function sendFile(blob, name, text, said) {
  if (APP) { appShareFile(blob, name, text).catch(() => said(t('No se pudo compartir.', "Couldn't share it."), true)); return; }
  const ext = name.split('.').pop();
  let file = null;
  try { file = new File([blob], name, { type: blob.type || (ext === 'jpg' ? 'image/jpeg' : 'video/' + ext) }); } catch (e) { file = null; }
  if (file && navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
    navigator.share({ files: [file], text }).catch(e => { if (!e || e.name !== 'AbortError') saveFile(blob, name, said); });
  } else saveFile(blob, name, said);
}
function saveFile(blob, name, said) {
  if (APP) { appShareFile(blob, name).catch(() => said(t('No se pudo guardar.', "Couldn't save it."), true)); return; }   // the phone's own sheet has «save»
  const u = URL.createObjectURL(blob); SHARE.urls.push(u);
  const a = document.createElement('a'); a.href = u; a.download = name; a.rel = 'noopener';
  document.body.appendChild(a); a.click(); a.remove();
  said(t('Listo: se guardó en tus descargas.', 'Done: saved to your downloads.'));
}
function canShareFiles(type) {
  if (APP) return true;
  try { return !!(navigator.share && navigator.canShare && navigator.canShare({ files: [new File(['x'], 'a.' + (type === 'image/jpeg' ? 'jpg' : 'mp4'), { type })] })); } catch (e) { return false; }
}

// ---- the sheet ---------------------------------------------------------------------------------------------------
function shareOpen() {
  if (SHARE.el) return;
  if (SHARE.st !== state) {   // a new round: a new card and clip
    SHARE.st = state; SHARE.img = SHARE.clip = SHARE.card = null; SHARE.prog = -1; SHARE.err = '';
    SHARE.urls.forEach(u => URL.revokeObjectURL(u)); SHARE.urls = []; SHARE.vurl = SHARE.iurl = '';
  }
  SHARE.msg = '';
  if (!document.getElementById('shcss')) { const st = document.createElement('style'); st.id = 'shcss'; st.textContent = SH_CSS; document.head.appendChild(st); }
  const el = SHARE.el = document.createElement('div'); el.id = 'sh'; el.tabIndex = -1;
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', t('Compartir', 'Share'));
  document.body.appendChild(el);
  for (const ev of ['keydown', 'keyup']) el.addEventListener(ev, e => { e.stopPropagation(); if (ev === 'keydown' && e.key === 'Escape') shareClose(); });
  for (const ev of ['pointerdown', 'pointerup', 'pointermove']) el.addEventListener(ev, e => e.stopPropagation());
  el.addEventListener('click', e => {
    if (e.target === el) { shareClose(); return; }
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    const k = b.dataset.k;
    if (k === 'x') shareClose(); else if (k === 'dare') retoSend().then(m => { if (m && SHARE.el) { SHARE.msg = m; shareRender(); } });
    else if (k === 'img') shareFile('img'); else if (k === 'clip') shareFile('clip');
    else if (k === 'dimg') shareSave(SHARE.img, 'aplasta-ciudad.jpg');
    else if (k === 'dclip') shareSave(SHARE.clip, 'aplasta-ciudad.' + (SHARE.clipType.indexOf('mp4') >= 0 ? 'mp4' : 'webm'));
  });
  down.clear(); hit.clear();
  shareRender(true);
  if (!SHARE.img) {
    shareMakeCard().then(b => {
      if (!b) { SHARE.err = t('No se pudo hacer la imagen.', "Couldn't make the picture."); shareRender(); return; }
      SHARE.img = b; SHARE.iurl = URL.createObjectURL(b); SHARE.urls.push(SHARE.iurl); shareRender();
      if (clipType() && !SHARE.clip) shareClip();
    });
  } else if (clipType() && !SHARE.clip && SHARE.prog < 0) shareClip();
}
function shareClip() {
  SHARE.prog = 0; shareRender();
  shareMakeClip().then(b => {
    if (!SHARE.el) { SHARE.prog = -1; return; }   // closed while it recorded: made again next time
    SHARE.prog = 1;
    if (b) { SHARE.clip = b; SHARE.vurl = URL.createObjectURL(b); SHARE.urls.push(SHARE.vurl); } else SHARE.err = t('Este navegador no pudo grabar el clip; la imagen sí está lista.', "This browser couldn't record the clip; the picture is ready.");
    shareRender(true);
  });
}
function shareClose() { if (SHARE.el) { SHARE.el.remove(); SHARE.el = null; } down.clear(); hit.clear(); sfx('ui_back'); }
function shareProg() { const p = SHARE.el && SHARE.el.querySelector('[data-k="clip"] small'); if (p) p.textContent = Math.round(SHARE.prog * 100) + '%'; }
function shareRender(focus) {
  const el = SHARE.el; if (!el) return;
  const act = document.activeElement, keep = act && el.contains(act) ? act.dataset.k : null;
  const sImg = canShareFiles('image/jpeg'), canClip = !!clipType();
  const sClip = SHARE.clip ? canShareFiles(SHARE.clip.type) : canShareFiles('video/mp4');
  const dare = !!retoLink();
  let h = '<div class="card"><div class="top"><b>' + (dare ? t('Reta a un amigo', 'Challenge a friend') : t('Comparte tu destrozo', 'Share your wreck')) + '</b><button class="x" data-k="x" aria-label="' + t('Cerrar', 'Close') + '">✕</button></div>';
  h += '<div class="pv">' + (SHARE.vurl ? '<video src="' + SHARE.vurl + '" autoplay muted loop playsinline></video>' : SHARE.iurl ? '<img src="' + SHARE.iurl + '" alt="">' : '<p class="note">' + t('Preparando la imagen…', 'Making the picture…') + '</p>') + '</div>';
  if (dare) h += '<div class="row"><button class="go" data-k="dare">' + (APP || navigator.share ? t('Mandar el reto', 'Send the challenge') : t('Copiar el reto', 'Copy the challenge')) + '</button></div>';
  h += '<div class="row">';
  h += '<button' + (dare ? '' : ' class="go"') + ' data-k="img"' + (SHARE.img ? '' : ' disabled') + '>' + (sImg ? t('Compartir imagen', 'Share picture') : t('Descargar imagen', 'Download picture')) + '</button>';
  if (canClip && !(SHARE.prog >= 1 && !SHARE.clip)) {
    const ready = !!SHARE.clip;
    h += '<button data-k="clip"' + (ready ? '' : ' disabled') + '>' + (ready ? (sClip ? t('Compartir clip', 'Share clip') : t('Descargar clip', 'Download clip')) : t('Grabando clip ', 'Recording clip ') + '<small>' + Math.max(0, Math.round(SHARE.prog * 100)) + '%</small>') + '</button>';
  }
  h += '</div>';
  if (sImg && SHARE.img) h += '<div class="dl"><button class="link" data-k="dimg">' + t('Descargar imagen', 'Download picture') + '</button>' + (SHARE.clip && sClip ? '<button class="link" data-k="dclip">' + t('Descargar clip', 'Download clip') + '</button>' : '') + '</div>';
  if (SHARE.err) h += '<p class="note">' + SHARE.err + '</p>';
  if (SHARE.msg) h += '<p class="mine">' + SHARE.msg + '</p>';
  h += '</div>';
  el.innerHTML = h;
  const f = keep && el.querySelector('[data-k="' + keep + '"]:not([disabled])');
  if (f) f.focus(); else if (focus || keep) { const b = el.querySelector('button.go:not([disabled])') || el.querySelector('button:not([disabled])'); if (b) b.focus(); }
}
// menu.js, while the sheet is open: a controller moves through it (the keyboard reaches it directly)
function shareKeys() {
  if (!SHARE.el) return;
  const pad = inputMode === 'pad';
  if (pressed('Escape') || (pad && pressed('Space'))) { shareClose(); return; }
  const f = [...SHARE.el.querySelectorAll('button')].filter(e => !e.disabled && e.offsetParent !== null);
  const i = f.indexOf(document.activeElement);
  if (pressed('ArrowDown') || pressed('ArrowRight')) { (f[(i + 1) % f.length] || f[0]).focus(); return; }
  if (pressed('ArrowUp') || pressed('ArrowLeft')) { (f[(i - 1 + f.length) % f.length] || f[0]).focus(); return; }
  if ((pressed('Enter') || pressed('KeyJ')) && document.activeElement && SHARE.el.contains(document.activeElement)) document.activeElement.click();
}
const SH_CSS = `
#sh { position: fixed; inset: 0; z-index: 30; display: flex; align-items: center; justify-content: center; background: rgba(10,4,16,0.6);
  padding: max(10px, var(--st, env(safe-area-inset-top))) max(10px, var(--sr, env(safe-area-inset-right))) max(10px, var(--sb, env(safe-area-inset-bottom))) max(10px, var(--sl, env(safe-area-inset-left)));
  font: 700 14px/1.25 ui-monospace, "SF Mono", Menlo, Consolas, monospace; letter-spacing: 0.03em; color: #fff; outline: none; }
#sh .card { width: min(420px, 100%); max-height: 100%; overflow-y: auto; overscroll-behavior: contain; background: #1a0c28; border: 2px solid #05020a; border-radius: 12px;
  box-shadow: inset 0 2px 0 rgba(255,170,90,0.5), 0 6px 30px rgba(0,0,0,0.5); padding: 14px; display: flex; flex-direction: column; gap: 10px; }
#sh .top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
#sh .top b { color: #ffd34a; font-size: 17px; }
#sh button { font: inherit; min-height: 44px; border-radius: 10px; border: 2px solid #05020a; background: rgba(26,12,40,0.9); color: #fff; padding: 0 12px; cursor: pointer;
  box-shadow: inset 0 2px 0 rgba(255,170,90,0.45), 0 2px 0 #05020a; -webkit-tap-highlight-color: transparent; touch-action: manipulation; }
#sh button:focus-visible { outline: 2px solid #ffd34a; outline-offset: 1px; }
#sh button:disabled { opacity: 0.6; cursor: default; }
#sh button.go { background: rgba(150,40,20,0.95); color: #ffd34a; box-shadow: inset 0 2px 0 #ffd34a, 0 2px 0 #05020a; }
#sh .x { min-width: 44px; padding: 0; }
#sh .pv { display: flex; justify-content: center; }
#sh .pv img, #sh .pv video { display: block; width: auto; max-width: 100%; max-height: min(52vh, 420px); aspect-ratio: 4 / 5; border-radius: 8px; box-shadow: 0 4px 18px rgba(0,0,0,0.35); background: #000; }
#sh .row { display: flex; gap: 8px; flex-wrap: wrap; } #sh .row button { flex: 1 1 40%; }
#sh .row button small { font-size: 0.85em; opacity: 0.8; }
#sh .dl { display: flex; justify-content: center; gap: 14px; flex-wrap: wrap; }
#sh button.link { background: none; border: none; box-shadow: none; color: #ffb070; text-decoration: underline; min-height: 36px; padding: 0 4px; }
#sh .note { color: #a8aec0; font-weight: 400; margin: 0; text-align: center; } #sh .mine { color: #ffd34a; margin: 0; text-align: center; }
@media (max-height: 520px) { #sh .card { padding: 10px; gap: 6px; } #sh .pv img, #sh .pv video { max-height: 46vh; } #sh button { min-height: 38px; } }
@media (max-height: 520px) and (min-width: 600px) { #sh .card { width: min(640px, 100%); display: grid; grid-template-columns: auto 1fr; align-items: center; }
  #sh .top, #sh .note, #sh .mine { grid-column: 1 / -1; } #sh .pv { grid-row: 2 / span 3; } #sh .pv img, #sh .pv video { max-height: 62vh; } #sh .row { flex-direction: column; } }
body.paint #sh { background: rgba(var(--inkr, 51,38,28),0.3); font: 19px/1.25 "Patrick Hand", "Comic Sans MS", cursive; letter-spacing: 0; color: var(--ink, #33261c); }
body.paint #sh .card { background: var(--card, #f6efe0); border: 2px solid var(--ink, #33261c); border-radius: 26px 20px 28px 18px; box-shadow: 0 12px 30px rgba(var(--inkr, 51,38,28),0.3); }
body.paint #sh .top b { font: 25px/1.1 "Permanent Marker", "Patrick Hand", cursive; color: var(--gold, #8a4e0c); }
body.paint #sh button { background: rgba(var(--papr, 246,239,224),0.9); color: var(--ink, #33261c); border: 1.5px solid rgba(var(--inkr, 51,38,28),0.55); border-radius: 16px 12px 16px 11px; box-shadow: 0 2px 0 rgba(var(--inkr, 51,38,28),0.3); font-size: 19px; }
body.paint #sh button.go { background: linear-gradient(var(--b1, #ecb35e), var(--b2, #dc9536)); color: var(--bi, #3b1a04); border-color: var(--bl, #6e3a08); box-shadow: 0 2px 0 rgba(var(--inkr, 51,38,28),0.4); }
body.paint #sh button:focus-visible { outline: 3px solid var(--acc, #c4531c); outline-offset: 3px; }
body.paint #sh button.link { background: none; border: none; box-shadow: none; color: var(--acc, #c4531c); font-size: 17px; }
body.paint #sh .note { color: var(--ink2, #6f604f); } body.paint #sh .mine { color: var(--gold, #8a4e0c); }`;
