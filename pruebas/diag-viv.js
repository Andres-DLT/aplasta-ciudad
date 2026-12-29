'use strict';
// Diagnóstico (temporal): dónde se separa la partida con gente y sin ella en una ciudad (VIV-1)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), PORT = 8791, CITY = process.argv[2] || 'tokyo';
const server = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; const p = path.join(ROOT, f); fs.readFile(p, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': p.endsWith('.js') ? 'text/javascript' : p.endsWith('.html') ? 'text/html' : 'application/octet-stream' }); r.end(e ? '' : d); }); });
(async () => {
  await new Promise(ok => server.listen(PORT, ok));
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 844, height: 390 } })).newPage();
  await p.goto('http://localhost:' + PORT + '/index.html?manual=1&render=cheap&mode=time', { waitUntil: 'load' });
  await p.waitForFunction(() => window.game);
  const out = await p.evaluate(c => {
    const runs = [];
    const v0 = vrng; let log = null, frame = 0;
    vrng = function () { if (log && log.length < 400000) log.push(frame + ' ' + (new Error().stack.split('\n')[2] || '').trim().replace(/https?:\/\/[^/]+\//, '')); return v0(); };
    for (const con of [true, false]) {
      cityNum = REAL_CITIES.find(x => x.key === c).num; mode = 'time'; monKind = 'reptil'; reset(); scene = 'play'; if (!con) GE.on = false; else GE.on = true;
      let q = 7; const R = () => { q = (q * 1103515245 + 12345) & 0x7fffffff; return q / 0x7fffffff; };
      log = []; const st = [];
      for (let f = 0; f < 1800; f++) { frame = f; if (f % 15 === 0) { for (const z of ['KeyW', 'KeyA', 'KeyD', 'KeyK']) R() < (z === 'KeyW' ? 0.8 : 0.3) ? down.add(z) : down.delete(z); hit.add(R() < 0.6 ? 'KeyJ' : 'Space'); } M.hp = maxHp(); game.step(1, false); st.push([M.x.toFixed(3), M.z.toFixed(3), state.score, G.destroyed, seed, vseed].join()); }
      down.clear(); runs.push({ log, st }); log = null;
    }
    const [A, B] = runs; let fs = -1; for (let i = 0; i < A.st.length; i++) if (A.st[i] !== B.st[i]) { fs = i; break; }
    let fl = -1; for (let i = 0; i < Math.min(A.log.length, B.log.length); i++) if (A.log[i] !== B.log[i]) { fl = i; break; }
    return ['primer paso distinto ' + fs + ': ' + (fs >= 0 ? A.st[fs] + ' | ' + B.st[fs] : ''), 'primer vrng distinto ' + fl + ': con ' + (A.log[fl] || 'nada') + ' | sin ' + (B.log[fl] || 'nada'), 'antes: ' + A.log.slice(Math.max(0, fl - 3), fl).join(' ; '), 'noche ' + SHARED.uNight.value.toFixed(2)].join('\n');
  }, CITY);
  console.log(out); fs.writeFileSync(path.join(__dirname, 'diag.txt'), out);
  await b.close(); server.close();
})();
