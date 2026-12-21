'use strict';
// Installing the game, and playing it with no connection. The service worker (sw.js) keeps a copy of every file;
// this screen says how to put the game on the home screen in the browser the player has (the browser's own
// button where it offers one), whether the copy for playing offline is ready, and which modes need the internet.
// With no connection, the modes that do (online, the TV with phones, the world records) say so instead of waiting.

const INST = { ready: null, nudgeKey: 'aplasta-ciudad-instalar-visto', nudgeOff: false };
try { INST.nudgeOff = localStorage.getItem(INST.nudgeKey) === '1'; } catch (e) { /* no storage */ }
function isOffline() { return typeof navigator !== 'undefined' && navigator.onLine === false; }
// a mode that needs the internet, with none: one line, and it does not open
function needsNet() {
  if (!isOffline()) return false;
  showBanner(t('SIN INTERNET: ESTE MODO NECESITA CONEXIÓN', 'NO INTERNET: THIS MODE NEEDS A CONNECTION'), 2.2, '#ff8a3a');
  if (typeof TR_DONE !== 'undefined') TR_DONE.add(HX.banner.text);
  sfx('empty');
  return true;
}
// is everything kept for playing offline? (the page answers to the copy the service worker made)
function instCheck() {
  if (!('caches' in window) || !navigator.serviceWorker || !navigator.serviceWorker.controller) { INST.ready = false; return; }
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('aplasta-ciudad')).map(k => caches.open(k).then(c => c.match('index.html', { ignoreSearch: true })))))
    .then(hits => { INST.ready = hits.some(Boolean); if (typeof DUI !== 'undefined' && DUI.scr === 'inst') duiRender(true); }).catch(() => { INST.ready = false; });
}
function instWhere() {   // which browser this is, as far as installing goes
  const ua = navigator.userAgent || '';
  if (typeof isIOS === 'function' && isIOS()) return 'ios';
  if (/Android/i.test(ua)) return /Firefox/i.test(ua) ? 'android-ff' : 'android';
  if (/Firefox/i.test(ua)) return 'firefox';
  if (/Safari/i.test(ua) && !/Chrome|Chromium|Edg/i.test(ua)) return 'mac-safari';
  return 'desktop';
}
function instOpen() { INST.nudgeOff = true; try { localStorage.setItem(INST.nudgeKey, '1'); } catch (e) { /* no storage */ } openScr('install'); }
// the home screen offers it once, after a few rounds, where it is not installed yet
function instNudge() { return !INST.nudgeOff && typeof isStandalone === 'function' && !isStandalone() && tipRounds >= 3 && !isOffline(); }
function instNudgeOff() { INST.nudgeOff = true; try { localStorage.setItem(INST.nudgeKey, '1'); } catch (e) { /* no storage */ } }

function instHtml() {
  if (INST.ready === null) instCheck();
  const w = instWhere(), steps = [];
  const share = '<svg class="ico" viewBox="0 0 24 24" style="width:22px;height:22px"><path d="M12 15V3M8 7l4-4 4 4M6 11H5v10h14V11h-1"/></svg>';
  if (w === 'ios') steps.push(t('En Safari, toca Compartir ', 'In Safari, tap Share ') + share + t(' (abajo, o arriba en el iPad).', ' (at the bottom, or the top on an iPad).'), t('Elige «Agregar a inicio» y luego «Agregar».', 'Pick "Add to Home Screen", then "Add".'), t('Abre Aplasta Ciudad desde su ícono: se ve de orilla a orilla.', 'Open Aplasta Ciudad from its icon: it fills the whole screen.'));
  else if (w === 'android' || w === 'android-ff') steps.push(t('Abre el menú del navegador (⋮ arriba a la derecha).', 'Open the browser menu (⋮ at the top right).'), t('Toca «Instalar app» o «Agregar a la pantalla principal».', 'Tap "Install app" or "Add to Home screen".'), t('Ábrelo desde su ícono, como cualquier app.', 'Open it from its icon, like any app.'));
  else if (w === 'mac-safari') steps.push(t('En el menú Archivo, elige «Agregar al Dock».', 'In the File menu, pick "Add to Dock".'), t('Ábrelo desde el Dock: abre en su propia ventana.', 'Open it from the Dock: it opens in its own window.'));
  else if (w === 'firefox') steps.push(t('Firefox en computadora no instala páginas como app. En Chrome o Edge sí se puede.', "Firefox on a computer doesn't install pages as apps. Chrome and Edge do."), t('Aquí mismo también se juega sin internet, si ya lo abriste antes.', 'It also plays offline right here, once you have opened it before.'));
  else steps.push(t('En la barra de direcciones, haz clic en el ícono de instalar (una pantalla con una flecha).', 'In the address bar, click the install icon (a screen with an arrow).'), t('O abre el menú ⋮ › «Instalar Aplasta Ciudad».', 'Or open the ⋮ menu › "Install Aplasta Ciudad".'));
  let h = '<div class="page full"><header>' + btn('back', '‹', goBack, ' aria-label="' + t('Volver', 'Back') + '"') + '<b>' + t('Instalar el juego', 'Install the game') + '</b></header><div class="body">';
  if (isStandalone()) h += '<div class="row on">' + dico('dl') + '<div><b>' + t('Ya está instalado', 'It is installed') + '</b><small>' + t('Lo abriste desde su ícono.', 'You opened it from its icon.') + '</small></div></div>';
  else if (canInstall()) h += btn('pb main', t('Instalar', 'Install'), () => { installGame(); setTimeout(() => { if (DUI.scr === 'inst') duiRender(true); }, 400); }, ' data-first="1" style="width:100%;font-size:26px;margin:6px 0 10px"');
  else h += '<div class="sub">' + t('Cómo hacerlo aquí', 'How to do it here') + '</div>' + steps.map((s, i) => '<div class="row"><span class="end" style="margin:0 4px 0 0">' + (i + 1) + '</span><div><b style="font-size:18px">' + s + '</b></div></div>').join('');
  h += '<div class="sub">' + t('Sin internet', 'Offline') + '</div>';
  const ok = INST.ready, line = ok ? t('Listo: ya se juega sin internet en este aparato.', 'Ready: it already plays offline on this device.') : ok === false ? t('Se prepara al abrirlo con internet; la próxima vez ya funciona sin conexión.', 'It gets ready while you play online; next time it works with no connection.') : t('Revisando…', 'Checking…');
  h += '<div class="row' + (ok ? ' on' : '') + '">' + dico(ok ? 'dl' : 'clock') + '<div><b>' + line + '</b><small>' + t('La campaña, los modos de un jugador y 2 jugadores en esta pantalla no necesitan internet. En línea, Tele + celulares y los récords mundiales sí.', 'The campaign, the one-player modes and 2 players on this screen need no internet. Online, TV + phones and the world records do.') + '</small></div></div>';
  h += '<div class="sub">' + t('Al publicar una versión nueva, se carga sola la próxima vez que abras el juego con internet.', 'When a new version comes out, it loads by itself the next time you open the game online.') + '</div>';
  return h + '</div></div>';
}
addEventListener('online', () => { if (typeof DUI !== 'undefined' && DUI.scr) duiRender(true); });
addEventListener('offline', () => { if (typeof DUI !== 'undefined' && DUI.scr) duiRender(true); });
if (navigator.serviceWorker) navigator.serviceWorker.addEventListener('controllerchange', () => { INST.ready = null; });
