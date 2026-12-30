'use strict';
// Postcards: every monument of a real city that falls is kept as a postcard, with a picture of the moment it fell,
// the day, and the monster that did it. Each city has its achievements (the first postcard, half of them, all of
// them), and two more cover the whole world. What each city holds is learnt from the city itself when it is played,
// so a monument added to a map (map-*.js) shows up on its own. The list lives in localStorage; the pictures, small
// JPEGs, in IndexedDB (where there is none, the postcard is drawn without its picture).

const POST_KEY = 'aplasta-ciudad-postales';
const PCARD = { d: null, q: [], cityAt: null, thumbs: {}, view: null, fresh: [] };
function postLoad() {
  try { const o = JSON.parse(localStorage.getItem(POST_KEY) || 'null'); if (o && o.cities) return o; } catch (e) { /* no storage */ }
  return { v: 1, cities: {}, ach: {}, seen: 0 };
}
PCARD.d = postLoad();
function postSave() { try { localStorage.setItem(POST_KEY, JSON.stringify(PCARD.d)); } catch (e) { /* no storage */ } }
function postCity(k) { const c = PCARD.d.cities; return c[k] || (c[k] = { names: [], got: {} }); }
function postCount() { let n = 0; for (const k in PCARD.d.cities) n += Object.keys(PCARD.d.cities[k].got).length; return n; }
function postUnseen() { let n = 0; for (const k in PCARD.d.cities) for (const nm in PCARD.d.cities[k].got) if (PCARD.d.cities[k].got[nm].ts > (PCARD.d.seen || 0)) n++; return n; }
function postCityLabel(k) { const T = THEMES[k]; return T && T.label ? t(T.label[0], T.label[1]) : k; }
function postName(es) { const k = es.toUpperCase(), C = typeof CITY_EN_CASE !== 'undefined' ? CITY_EN_CASE : {}; return LANG === 'en' ? C[k] || (CITY_EN[k] ? CITY_EN[k].toLowerCase() : es) : es; }   // cities.js: its English
function postNameCap(s) { s = postName(s); return s.charAt(0).toUpperCase() + s.slice(1); }
// the monuments of the city in play, as the city itself has them
function postLearn() {
  const T = CITY.T; if (!T || !T.key || typeof PUBLIC_CITIES === 'undefined' || !PUBLIC_CITIES.includes(T.key)) return null;
  const c = postCity(T.key), seen = new Set(c.names);
  let grew = false;
  const add = n => { if (n && !seen.has(n)) { seen.add(n); c.names.push(n); grew = true; } };
  for (const b of CITY.buildings) if (b.mon && !b.main) add(b.name);
  if (typeof ST !== 'undefined') for (const it of ST.items) if (it.kind === 'mon') add(it.name);
  if (grew) postSave();
  return T.key;
}

// ---- a monument falls (game.js updateBuildings, street.js knock) -----------------------------------------------------
function postalDown(name) {
  const key = postLearn(); if (!key || !name) return;
  const c = postCity(key), g = c.got[name], now = Date.now();
  if (g) { g.n = (g.n || 1) + 1; postSave(); return; }
  c.got[name] = { ts: now, n: 1, m: monKind };
  postSave();
  PCARD.fresh.push({ key, name });
  setTimeout(() => postPhoto(key, name), 420);   // the moment it comes down, dust and all
  const have = Object.keys(c.got).length, all = c.names.length;
  PCARD.q.push(t('NUEVA POSTAL · ', 'NEW POSTCARD · ') + have + t(' DE ', ' OF ') + all + t(' EN ', ' IN ') + postCityLabel(key));
  for (const a of postAchCheck()) PCARD.q.push(t('LOGRO: ', 'ACHIEVEMENT: ') + a);
}
// ---- the achievements: three for each city, two for the world -----------------------------------------------------------
function postAchList() {
  const L = [];
  for (const k of PUBLIC_CITIES) {
    const c = PCARD.d.cities[k], have = c ? Object.keys(c.got).length : 0, all = c ? c.names.length : 0, nm = postCityLabel(k);
    L.push({ id: k + ':1', city: k, name: t('De visita en ', 'Visiting ') + nm, how: t('Tu primera postal de aquí', 'Your first postcard from here'), on: have >= 1 });
    if (all >= 3) L.push({ id: k + ':half', city: k, name: t('Guía de ', 'Guide to ') + nm, how: t('La mitad de sus postales', 'Half of its postcards'), on: have >= Math.ceil(all / 2) });
    L.push({ id: k + ':all', city: k, name: nm + t(' completa', ' complete'), how: all ? t('Las ' + all + ' postales', 'All ' + all + ' postcards') : t('Todas sus postales', 'All its postcards'), on: all > 0 && have >= all });
  }
  const cities = PUBLIC_CITIES.filter(k => PCARD.d.cities[k] && Object.keys(PCARD.d.cities[k].got).length).length;
  L.push({ id: 'w:trip', city: '', name: t('Trotamundos', 'Globetrotter'), how: t('Una postal de cada ciudad', 'A postcard from every city'), on: cities >= PUBLIC_CITIES.length });
  const known = PUBLIC_CITIES.every(k => PCARD.d.cities[k] && PCARD.d.cities[k].names.length);
  L.push({ id: 'w:all', city: '', name: t('Coleccionista', 'Collector'), how: t('Todas las postales del mundo', 'Every postcard in the world'), on: known && PUBLIC_CITIES.every(k => Object.keys(PCARD.d.cities[k].got).length >= PCARD.d.cities[k].names.length) });
  return L;
}
function postAchCheck() {   // the ones just earned; once earned they stay, even if a city later gains a monument
  const out = [];
  for (const a of postAchList()) if (a.on && !PCARD.d.ach[a.id]) { PCARD.d.ach[a.id] = Date.now(); out.push(a.name); }
  if (out.length) postSave();
  return out;
}
function postAchOn(a) { return a.on || !!PCARD.d.ach[a.id]; }

// ---- the picture ---------------------------------------------------------------------------------------------------------
function postDb() {
  if (PCARD.db !== undefined) return PCARD.db;
  PCARD.db = new Promise(res => {
    try {
      const r = indexedDB.open('aplasta-ciudad', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('postales');
      r.onsuccess = () => res(r.result); r.onerror = () => res(null); r.onblocked = () => res(null);
    } catch (e) { res(null); }
  });
  return PCARD.db;
}
function postPhoto(key, name) {
  if (!renderer || typeof canvas === 'undefined') return;
  try {
    const W = 320, H = 200, c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'), sw = canvas.width, sh = canvas.height;
    const k = Math.max(W / sw, H / sh), cw = W / k, ch = H / k;   // the middle of the picture, cut to the card
    if (renderer.present) renderer.present();   // webgpu.js: the last picture back on the canvas, to read it
    g.drawImage(canvas, (sw - cw) / 2, (sh - ch) / 2, cw, ch, 0, 0, W, H);
    c.toBlob(blob => {
      if (!blob) return;
      PCARD.thumbs[key + '|' + name] = URL.createObjectURL(blob);
      postDb().then(db => { if (!db) return; try { db.transaction('postales', 'readwrite').objectStore('postales').put(blob, key + '|' + name); } catch (e) { /* full, or private */ } });
    }, 'image/jpeg', 0.74);
  } catch (e) { /* the picture can't be read: the postcard keeps its drawing */ }
}
function postLoadThumbs() {   // the pictures for the postcards screen, once
  if (PCARD.loading) return; PCARD.loading = true;
  postDb().then(db => {
    if (!db) return;
    try {
      const st = db.transaction('postales').objectStore('postales'), r = st.openCursor();
      r.onsuccess = () => { const cu = r.result; if (!cu) { if (typeof duiRender === 'function' && DUI.scr === 'post') duiRender(true); return; } if (!PCARD.thumbs[cu.key]) PCARD.thumbs[cu.key] = URL.createObjectURL(cu.value); cu.continue(); };
    } catch (e) { /* nothing kept */ }
  });
}

// ---- every frame: learn the city in play, and say the news once the monument's own banner has gone ---------------------------
function postFrame() {
  requestAnimationFrame(postFrame);
  if (typeof scene === 'undefined' || !state) return;
  if (scene === 'play' && PCARD.cityAt !== state && state.t > 1) { PCARD.cityAt = state; PCARD.fresh = []; postLearn(); }
  if (!PCARD.q.length) return;
  if (scene !== 'play' || (typeof NET !== 'undefined' && NET.lock)) { PCARD.q.length = 0; return; }   // online the banner is part of what both phones run
  if (HX.banner && HX.banner.t > 0.25) return;
  const s = PCARD.q.shift().toUpperCase();
  if (typeof TR_DONE !== 'undefined') TR_DONE.add(s);   // already in the player's language: tr() leaves it
  showBanner(s, 2.4, '#8ae8ff');
  sfx('ready', 0.5);
}
requestAnimationFrame(postFrame);

// ---- the screen (ui.js: UI.scr 'postales') ----------------------------------------------------------------------------------
const POST_CSS = `
#dui .pcity { margin: 14px 2px 6px; display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; }
#dui .pcity b { font: 23px/1 "Permanent Marker", "Patrick Hand", cursive; color: var(--gold); font-weight: 400; }
#dui .pcity span { color: var(--ink2); font-size: 16px; }
#dui .pgrid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 12px; }
#dui .pc { position: relative; padding: 6px 6px 8px; background: #fbf7ee; color: #33261c; border: 1.5px solid rgba(var(--inkr),0.5); border-radius: 4px; box-shadow: 0 3px 8px rgba(var(--inkr),0.22); text-align: left; transform: rotate(var(--r, 0deg)); font-size: 15px; line-height: 1.15; min-height: 0; }
#dui .pc .ph { display: block; width: 100%; aspect-ratio: 8 / 5; border-radius: 2px; background: linear-gradient(160deg, #f3c28a, #e07a4f 55%, #7d4e6e); background-size: cover; background-position: center; position: relative; overflow: hidden; }
#dui .pc .ph i { position: absolute; right: 5px; top: 5px; width: 38px; height: 36px; border: 2px dashed rgba(51,38,28,0.6); border-radius: 3px; background: rgba(251,247,238,0.85); display: grid; place-items: center; font: 9px/1 "Permanent Marker", cursive; font-style: normal; color: #c2411c; transform: rotate(6deg); overflow: hidden; }
#dui .pc b { display: block; margin-top: 5px; font-weight: 400; font-size: 16px; }
#dui .pc small { color: #7a6650; font-size: 13px; }
#dui .pc.no { background: rgba(var(--papr),0.5); box-shadow: none; border-style: dashed; color: var(--ink2); }
#dui .pc.no .ph { background: repeating-linear-gradient(135deg, rgba(var(--inkr),0.06) 0 8px, rgba(var(--inkr),0.12) 8px 16px); display: grid; place-items: center; font: 30px "Permanent Marker", cursive; color: rgba(var(--inkr),0.35); }
#dui .pc .nw { position: absolute; left: -6px; top: -8px; background: var(--acc); color: #fff; font-size: 12px; padding: 1px 7px; border-radius: 8px; transform: rotate(-6deg); }
#dui .pach { display: flex; flex-wrap: wrap; gap: 6px; margin: 2px 0 10px; }
#dui .pach span { border: 1.5px solid rgba(var(--inkr),0.4); border-radius: 12px; padding: 3px 10px; font-size: 14px; color: var(--ink2); }
#dui .pach span.on { border-color: var(--gold); background: var(--sel); color: var(--ink); }
#dui .pnone { color: var(--ink2); font-size: 16px; margin: 0 2px 8px; }
#dui .ptot { margin: 4px 2px 6px; color: var(--ink2); }
#dui .pbig { position: absolute; inset: 0; display: grid; place-items: center; background: rgba(var(--inkr),0.45); pointer-events: auto; z-index: 2; }
#dui .pbig .pc { width: min(520px, 92%); transform: rotate(-1.5deg); padding: 10px 10px 14px; cursor: default; }
#dui .pbig .pc b { font: 26px/1.05 "Permanent Marker", "Patrick Hand", cursive; color: #c2411c; margin-top: 8px; }
#dui .pbig .pc .ph i { width: 52px; height: 62px; font-size: 14px; right: 10px; top: 10px; }
#dui .pbig .pc p { margin: 6px 0 0; font-size: 18px; }
#dui .pbig .pc .pb { margin-top: 10px; width: 100%; }
html.night #dui .pc:not(.no) { background: #f1e8d6; }
`;
function postHtml() {
  if (!document.getElementById('postcss')) { const st = document.createElement('style'); st.id = 'postcss'; st.textContent = POST_CSS; document.head.appendChild(st); }
  postLoadThumbs();
  const seen = PCARD.d.seen || 0, total = postCount();
  let h = '<div class="page full"><header>' + btn('back', '‹', () => { postSeen(); goBack(); }, ' aria-label="' + t('Volver', 'Back') + '"') + '<b>' + t('Postales', 'Postcards') + '</b></header><div class="body">';
  h += '<div class="ptot">' + (total ? t('Tienes ', 'You have ') + total + (total === 1 ? t(' postal', ' postcard') : t(' postales', ' postcards')) + '. ' : '') + t('Cada monumento que derribas se guarda aquí.', 'Every monument you bring down is kept here.') + '</div>';
  const ach = postAchList(), wa = ach.filter(a => !a.city);
  h += '<div class="pach">' + wa.map(a => '<span class="' + (postAchOn(a) ? 'on' : '') + '" title="' + dEsc(a.how) + '">' + (postAchOn(a) ? '★ ' : '☆ ') + dEsc(a.name) + ' · ' + dEsc(a.how) + '</span>').join('') + '</div>';
  let rot = 0;
  const order = PUBLIC_CITIES.slice().sort((a, b) => (PCARD.d.cities[b] && PCARD.d.cities[b].names.length ? 1 : 0) - (PCARD.d.cities[a] && PCARD.d.cities[a].names.length ? 1 : 0));   // the cities already visited first
  for (const k of order) {
    const c = PCARD.d.cities[k], names = c ? c.names : [], have = c ? Object.keys(c.got).length : 0;
    h += '<div class="pcity"><b>' + dEsc(postCityLabel(k)) + '</b><span>' + (names.length ? have + t(' de ', ' of ') + names.length : t('Aún sin visitar', 'Not visited yet')) + '</span></div>';
    h += '<div class="pach">' + ach.filter(a => a.city === k).map(a => '<span class="' + (postAchOn(a) ? 'on' : '') + '">' + (postAchOn(a) ? '★ ' : '☆ ') + dEsc(a.name) + (postAchOn(a) ? '' : ' · ' + dEsc(a.how)) + '</span>').join('') + '</div>';
    if (!names.length) { h += '<div class="pnone">' + t('Juega en ', 'Play in ') + dEsc(postCityLabel(k)) + t(' para descubrir sus monumentos.', ' to find its monuments.') + '</div>'; continue; }
    h += '<div class="pgrid">';
    for (const nm of names) {
      const g = c.got[nm], r = ((rot++ * 37) % 7 - 3) * 0.6;
      if (!g) { h += '<div class="pc no" style="--r:' + r + 'deg"><span class="ph">?</span><b>' + dEsc(postNameCap(nm)) + '</b><small>' + t('Sin derribar', 'Still standing') + '</small></div>'; continue; }
      const im = PCARD.thumbs[k + '|' + nm];
      h += btn('pc', (g.ts > seen ? '<span class="nw">' + t('Nueva', 'New') + '</span>' : '') + '<span class="ph"' + (im ? ' style="background-image:url(' + im + ')"' : '') + '><i>' + dEsc((THEMES[k] && THEMES[k].short ? tr(THEMES[k].short) : '').slice(0, 6)) + '</i></span><b>' + dEsc(postNameCap(nm)) + '</b><small>' + postDate(g.ts) + '</small>',
        () => { PCARD.view = { k, nm }; }, ' style="--r:' + r + 'deg"' + (PCARD.first ? '' : ' data-first="1"'));
      PCARD.first = true;
    }
    h += '</div>';
  }
  PCARD.first = false;
  h += '</div></div>';
  if (PCARD.view) {
    const { k, nm } = PCARD.view, g = PCARD.d.cities[k] && PCARD.d.cities[k].got[nm];
    if (g) {
      const im = PCARD.thumbs[k + '|' + nm], M0 = MON[g.m];
      h += '<div class="pbig" data-a="' + act(() => { PCARD.view = null; }) + '"><div class="pc"><span class="ph"' + (im ? ' style="background-image:url(' + im + ')"' : '') + '><i>' + dEsc((THEMES[k] && THEMES[k].short ? tr(THEMES[k].short) : '').slice(0, 6)) + '</i></span>';
      h += '<b>' + t('Saludos desde ', 'Greetings from ') + dEsc(postCityLabel(k)) + '</b><p><b style="font:inherit;color:inherit;margin:0;display:inline">' + dEsc(postNameCap(nm)) + '</b> · ' + t('Cayó el ', 'Fell on ') + postDate(g.ts) + '.' + (M0 ? ' ' + t('Monstruo: ', 'Monster: ') + dEsc(descName(M0.name)) + '.' : '') + (g.n > 1 ? ' ' + t('Ha caído ', 'It has fallen ') + g.n + t(' veces.', ' times.') : '') + '</p>';
      h += btn('pb main', t('Cerrar', 'Close'), () => { PCARD.view = null; }, ' data-first="1"') + '</div></div>';
    } else PCARD.view = null;
  }
  return h;
}
function postDate(ts) { try { return new Date(ts).toLocaleDateString(LANG === 'en' ? 'en-US' : 'es-MX', { day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return ''; } }
function postSeen() { PCARD.d.seen = Date.now(); postSave(); }
// the end of a round: what was new in it (ui.js endHtml)
function postEndLine() {
  const f = PCARD.fresh; if (!f.length) return '';
  return f.length === 1 ? t('Nueva postal: ', 'New postcard: ') + postNameCap(f[0].name) : t(f.length + ' postales nuevas', f.length + ' new postcards');
}
