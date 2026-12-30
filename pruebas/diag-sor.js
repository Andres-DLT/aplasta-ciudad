'use strict';
// temporal: la prueba SOR-1 en cada ciudad
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), PORT = 8792;
const server = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; const p = path.join(ROOT, f); fs.readFile(p, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': p.endsWith('.js') ? 'text/javascript' : p.endsWith('.html') ? 'text/html' : 'application/octet-stream' }); r.end(e ? '' : d); }); });
(async () => {
  await new Promise(ok => server.listen(PORT, ok));
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const out = [];
  for (const seed of [1810, 1776, 1964, 1889, 1565, 2560, 1542, 1859, 753]) {
    const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, serviceWorkers: 'block' });
    await ctx.addInitScript(() => { localStorage.setItem('aplasta-ciudad-tutorial', '1'); localStorage.setItem('aplasta-ciudad-partidas', '9'); });
    const p = await ctx.newPage();
    await p.goto('http://localhost:' + PORT + '/index.html?render=cheap&mode=time&lang=es&seed=' + seed, { waitUntil: 'load' });
    await p.waitForFunction(() => window.game);
    await p.evaluate(() => { tick = () => {}; });
    const r = await p.evaluate(() => { const sale = [], why = []; mode = 'time'; for (let n = 0; n < 10; n++) { reset(); scene = 'play'; const id0 = HX.ev.id; HX.mis.at = 9999; for (let k = 0; k < 3600 && HX.ev.st === 0; k++) { M.hp = maxHp(); game.step(1, false); } sale.push(id0 + '>' + HX.ev.id + (HX.ev.st === 1 ? '' : '!')); } return themeOf(cityNum) + ' ' + cityNum + ': ' + sale.join(' '); });
    out.push(r); await ctx.close();
  }
  console.log(out.join('\n')); fs.writeFileSync(path.join(__dirname, 'diag.txt'), out.join('\n'));
  await b.close(); server.close();
})();
