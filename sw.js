'use strict';
// Keeps a copy of every file of the game, so it installs to the home screen and plays with no connection.
// Online it always asks the network first (so a new version shows up at once) and falls back to the copy.
const CACHE = 'aplasta-ciudad-v25';
const FILES = ['./', 'index.html', 'army.js', 'campaign.js', 'props.js', 'street.js', 'abilities.js', 'players.js', 'menu.js', 'city.js', 'cities.js', 'map-cdmx.js', 'map-nyc.js', 'map-tokyo.js', 'map-paris.js', 'map-rio.js', 'map-cairo.js', 'config.js', 'font.js', 'fx.js', 'game.js', 'style.js', 'paint-ui.js', 'theme.js', 'i18n.js', 'ui.js', 'fonts/PatrickHand-Regular.ttf', 'fonts/PermanentMarker-Regular.ttf', 'models.js', 'monsters.js', 'music.js', 'pads.js', 'ps1.js',
  'audio.js', 'detmath.js', 'net.js', 'records.js', 'sala.js', 'tele.js', 'nozoom.js', 'vendor/qrcode.js', 'c/', 'vendor/three.js', 'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then(hit => hit || (req.mode === 'navigate' ? caches.match('index.html') : Response.error())))
  );
});
