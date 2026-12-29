'use strict';
// The game inside its own iPhone or Android app (app/, made with Capacitor). In a browser APP is false and nothing here
// runs. What changes inside the app: a link for a friend points to the public site (the app's own address opens
// nowhere else), pictures and clips go through the phone's share sheet, and Android's back button goes back.
const APP = !!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform());
const SITE = 'https://andres-dlt.github.io/aplasta-ciudad/';
// the page others can open: this same one in a browser, the public site from the app
function siteHere() { return APP ? SITE : location.origin + location.pathname; }
function siteDir() { return APP ? SITE : location.origin + location.pathname.replace(/[^/]*$/, ''); }

// what the game keeps and how to delete it: a page of its own (the stores ask for its address too)
function privacyOpen() { location.href = 'privacidad.html'; }

function appShare(o) { return Capacitor.Plugins.Share.share(o).catch(() => { /* closed without sharing */ }); }
// a picture or a clip: it goes to the app's temporary folder first, because the share sheet takes files, not data
async function appShareFile(blob, name, text) {
  const data = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = no; r.readAsDataURL(blob); });
  const f = await Capacitor.Plugins.Filesystem.writeFile({ path: name, data, directory: 'CACHE' });
  await appShare(text ? { text, files: [f.uri] } : { files: [f.uri] });
}

// Android's back button: closes what is open, goes back a screen, pauses the round; on the home screen it leaves the app
function appBack() {
  const sheet = document.getElementById('netask') || (typeof SHARE !== 'undefined' && SHARE.el) || (typeof WR !== 'undefined' && WR.el);
  if (sheet) { sheet.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape' })); return; }
  if (scene === 'title' && !UI.from.length) { Capacitor.Plugins.App.minimizeApp(); return; }
  hit.add('Escape');
}
if (APP) addEventListener('load', () => {
  const control = typeof scene === 'undefined';   // c/ (the phone as a controller) and privacidad.html
  Capacitor.Plugins.App.addListener('backButton', control ? () => location.replace('../index.html') : appBack);
});
