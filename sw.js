'use strict';
// Keeps a copy of every file of the game, so it installs to the home screen and plays with no connection.
// Online it always asks the network first, past the browser's own cache (so a new version shows up at once, and
// never half old, half new), and keeps what it gets; with no connection it answers from the copy.
// What to keep comes from index.html itself (every script and file it names) plus the list below, so a new file
// in the game is kept without touching this one. CACHE only needs a new name to throw the old copy away.
const CACHE = 'aplasta-ciudad-v36';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'privacidad.html', 'c/', 'fonts/PatrickHand-Regular.ttf', 'fonts/PermanentMarker-Regular.ttf',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png'];

// the local files a page names: <script src>, <link href>, and the ones it loads by name
function named(html) {
  const out = new Set();
  for (const m of html.matchAll(/\b(?:src|href)\s*=\s*["']([^"'#?]+)["']/g)) {
    const u = m[1];
    if (/^(?:[a-z]+:|\/\/)/i.test(u)) continue;   // another site, data:, mailto:
    out.add(u.replace(/^\.\//, ''));
  }
  return [...out];
}
async function keepAll() {
  const c = await caches.open(CACHE);
  const want = new Set(FILES);
  for (const page of ['index.html', 'c/']) {
    try {
      const res = await fetch(page, { cache: 'reload' });
      if (!res.ok) continue;
      const html = await res.clone().text();
      await c.put(page, res);
      const dir = page.endsWith('/') ? page : '';
      for (const f of named(html)) want.add(dir + f);
    } catch (e) { /* offline while installing: the files are kept as they are used */ }
  }
  // one missing file must not leave the rest unkept
  await Promise.all([...want].map(f => fetch(f, { cache: 'reload' }).then(r => r.ok ? c.put(f, r) : null).catch(() => null)));
}
self.addEventListener('install', e => { e.waitUntil(keepAll().then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// one copy for each file: ?seed=, ?lang= and a room's link all open the same page
function keyOf(req) { const u = new URL(req.url); u.search = ''; u.hash = ''; return u.href; }
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const nav = req.mode === 'navigate';
  // 'no-cache': ask the server whether the file changed (a cheap answer when it has not), never an old copy the
  // browser held on to; a navigation can't be copied into a new request, so it goes by its address
  const ask = nav ? fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }) : fetch(new Request(req, { cache: 'no-cache' }));
  e.respondWith(
    ask.then(res => {
      if (res.ok && res.type === 'basic') { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(keyOf(req), copy))); }
      return res;
    }).catch(() => caches.match(keyOf(req)).then(hit => hit || caches.match(req, { ignoreSearch: true })).then(hit => hit || (nav ? caches.match('index.html') : Response.error())))
  );
});
