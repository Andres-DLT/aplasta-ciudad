'use strict';
// Pictures of the real cities, to look at with your own eyes: each city in the computer's window and on a phone held
// both ways, with its weather, and the numbers of each (its blocks, what a frame draws, how long it takes, errors).
// Uso: node fotos.js [ciudad ...]   (las fotos quedan en pruebas/fotos/)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), OUT = path.join(__dirname, 'fotos'), PORT = 8790;
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', ttf: 'font/ttf', webmanifest: 'application/manifest+json', json: 'application/json', svg: 'image/svg+xml' };
const ALL = { gdl: 1542, london: 1859, rome: 753, cdmx: 1810, nyc: 1776, tokyo: 1964, paris: 1889, rio: 1565, cairo: 2560 };
const MON = { gdl: ['GD_CATEDRAL', 30, -8], london: ['LO_BIGBEN', 26, -14], rome: ['RO_COLOSSEO', 36, -16], paris: ['PA_EIFFEL', 30, 0], cairo: ['CA_KHUFU', 40, 0] };   // [building, how far south, how far west]
const pick = process.argv.slice(2).filter(a => ALL[a]);
const CITIES = pick.length ? pick : Object.keys(ALL);
const VIEWS = [
  { name: 'compu', vp: { width: 1280, height: 720 }, touch: false },
  { name: 'cel-horizontal', vp: { width: 844, height: 390 }, touch: true },
  { name: 'cel-vertical', vp: { width: 390, height: 844 }, touch: true },
];
fs.mkdirSync(OUT, { recursive: true });
const server = http.createServer((q, r) => {
  let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html';
  const p = path.join(ROOT, f); if (!p.startsWith(ROOT)) { r.writeHead(403); r.end(); return; }
  fs.readFile(p, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPES[p.split('.').pop()] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(e ? '' : d); });
});
(async () => {
  await new Promise(ok => server.listen(PORT, ok));
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage'] });
  const lines = [];
  for (const city of CITIES) for (const V of VIEWS) {
    const ctx = await browser.newContext({ viewport: V.vp, isMobile: V.touch, hasTouch: V.touch, deviceScaleFactor: V.touch ? 2 : 1, serviceWorkers: 'block', locale: 'es-MX' });
    const p = await ctx.newPage(), errs = [];
    p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
    try {
      await p.goto('http://localhost:' + PORT + '/index.html?manual=1&mode=free&evento=no&lang=es&seed=' + ALL[city] + (V.touch ? '&touch=1' : ''), { waitUntil: 'load', timeout: 120000 });
      await p.waitForFunction(() => window.game, null, { timeout: 120000 });
      // the menu first, with the mode's sheet open on the city's row, then a round: a walk into the city, and a look
      const info = await p.evaluate(() => { scene = 'play'; reset(); scene = 'play'; game.step(30, true); return { blocks: CITY.total, wtotal: Math.round(CITY.wtotal || 0), goal: CITY.T && CITY.T.goalBlocks, theme: CITY.T && CITY.T.key }; });
      await p.evaluate(() => { game.hold('KeyW', true); for (let k = 0; k < 6; k++) game.step(30, false); game.hold('KeyW', false); game.step(60, true); });
      await p.screenshot({ path: path.join(OUT, city + '-' + V.name + '.jpg'), type: 'jpeg', quality: 82 });
      const perf = await p.evaluate(() => { renderer.info.autoReset = false; renderer.info.reset(); const t0 = performance.now(); for (let k = 0; k < 6; k++) game.step(1, true); const ms = (performance.now() - t0) / 6; const i = renderer.info.render; return { ms: Math.round(ms), tris: Math.round(i.triangles / 6), calls: Math.round(i.calls / 6) }; });
      if (V.name === 'compu') {   // and the same city at night, and later in the round when the round's light has moved on
        await p.evaluate(() => { nightStart = true; reset(); scene = 'play'; game.hold('KeyW', true); for (let k = 0; k < 6; k++) game.step(30, false); game.hold('KeyW', false); game.step(30, true); });
        await p.screenshot({ path: path.join(OUT, city + '-noche.jpg'), type: 'jpeg', quality: 82 });
        await p.evaluate(() => { nightStart = false; reset(); scene = 'title'; game.step(30, true); });
        await p.screenshot({ path: path.join(OUT, city + '-menu.jpg'), type: 'jpeg', quality: 82 });
      }
      if (V.name !== 'cel-vertical' && MON[city]) {   // its main monument, seen from in front, with the monster beside it and no HUD
        await p.evaluate(([key, dz, dx]) => { const b = CITY.buildings.find(q => q.key === key); if (!b) return; M.x = b.cx + dx; M.z = b.cz + dz; M.px = M.x; M.pz = M.z; M.yaw = M.pyaw = dz > 0 ? Math.PI : 0; M.y = 0; cam.yaw = M.yaw; cam.pitch = tune.camPitch; cam.tx = M.x + Math.sin(cam.yaw) * 9; cam.ty = 9; cam.tz = M.z + Math.cos(cam.yaw) * 9; computeCamera(); cam.prev = cam.pos.slice(); cam.lprev = cam.look.slice(); params.set('poster', '1'); for (let k = 0; k < 4; k++) { M.x = b.cx + dx; M.z = b.cz + dz; M.y = 0; game.step(1, true); } }, MON[city]);
        await p.screenshot({ path: path.join(OUT, city + '-monumento-' + V.name + '.jpg'), type: 'jpeg', quality: 82 });
      }
      lines.push([city, V.name, 'bloques ' + info.blocks, 'peso ' + info.wtotal, 'meta ' + info.goal, perf.ms + ' ms', perf.tris + ' triángulos', perf.calls + ' llamadas', errs.length ? 'ERRORES: ' + errs.join(' | ') : 'sin errores'].join(' · '));
    } catch (e) { lines.push(city + ' · ' + V.name + ' · NO TERMINÓ: ' + String(e).split('\n')[0] + (errs.length ? ' · ' + errs.join(' | ') : '')); }
    console.log(lines[lines.length - 1]);
    await ctx.close();
  }
  fs.writeFileSync(path.join(OUT, 'numeros.txt'), lines.join('\n') + '\n');
  await browser.close(); server.close();
})();
