'use strict';
// Temporal: capturas de la evolución y de los récords por ciudad y semana, para enseñarlas antes de publicar.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), OUT = process.argv[2] || '/tmp/fotos', PORT = 8790;
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', ttf: 'font/ttf', webmanifest: 'application/manifest+json', json: 'application/json', svg: 'image/svg+xml' };
const wait = ms => new Promise(r => setTimeout(r, ms));
fs.mkdirSync(OUT, { recursive: true });
http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; const p = path.join(ROOT, f);
  fs.readFile(p, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPES[p.split('.').pop()] || 'application/octet-stream' }); r.end(e ? '' : d); }); }).listen(PORT);
const BOARD = () => { window.fetch = async (u, o) => { const f = u.split('/').pop(), b = JSON.parse(o.body), wk = f === 'ac_board_place' && b.p_week;
  const names = wk ? ['TITANA', 'KAIJU', 'ANDRES', 'LAVA22', 'ZILLA'] : b.p_place ? ['GODO', 'ANDRES', 'MEGA', 'NUBE'] : ['LEJOS', 'KAIJU', 'ANDRES', 'ROCA', 'PULPI', 'MAR'];
  return { ok: true, json: async () => f === 'ac_submit' ? { ok: true, rank: 3, total: 41, best: 182300, improved: false } : f === 'ac_submit_place' ? { ok: true, week: { rank: 1, total: 12, best: 182300, up: true }, city: { rank: 2, total: 19, best: 182300, up: true } }
    : { ok: true, signed: true, nick: 'ANDRES', total: names.length + 30, top: names.map((n, i) => ({ r: i + 1, n, s: 260000 - i * 21000, m: ['reptil', 'golem', 'pulpo', 'gorila', 'ala', 'cangrejo'][i], me: n === 'ANDRES' })), me: { r: 3, s: 218000, m: 'pulpo' }, ends: wk ? '2027-01-04T00:00:00Z' : null } }; }; };
async function main() {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage'] });
  const shot = (name, vp, q, steps, o = {}) => shot0(name, vp, q, steps, o).catch(e => console.log(name, 'FALLÓ: ' + String(e).split('\n')[0]));
  const shot0 = async (name, vp, q, steps, o = {}) => {
    const ctx = await browser.newContext({ viewport: vp, isMobile: !!o.touch, hasTouch: !!o.touch, deviceScaleFactor: 1, serviceWorkers: 'block', locale: o.lang === 'en' ? 'en-US' : 'es-MX' });
    await ctx.addInitScript(o => { if (localStorage.getItem('ya')) return; localStorage.setItem('ya', '1'); localStorage.setItem('aplasta-ciudad-tutorial', '1'); localStorage.setItem('aplasta-ciudad-partidas', '9'); localStorage.setItem('aplasta-ciudad-pista-jugar', '1');
      localStorage.setItem('aplasta-ciudad-monstruo', o.mon || 'reptil'); localStorage.setItem('aplasta-ciudad-niveles', JSON.stringify({ reptil: 2400, golem: 1500, pulpo: 3100, gorila: 900 }));
      if (o.evo) localStorage.setItem('aplasta-ciudad-evolucion', JSON.stringify(o.evo)); localStorage.setItem('aplasta-ciudad-mundial', '{"nick":"ANDRES","token":"t","pend":[]}'); }, o);
    if (o.board) await ctx.addInitScript(BOARD);
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
    await p.goto('http://localhost:' + PORT + '/index.html?' + (q || 'mode=time') + '&wrurl=' + encodeURIComponent('http://localhost:' + PORT) + '&wrkey=x' + (o.lang ? '&lang=' + o.lang : ''), { waitUntil: 'load', timeout: 120000 });
    await p.waitForFunction(() => window.game && !document.body.classList.contains('booting'), null, { timeout: 120000 }); await wait(1500);
    await p.evaluate(() => { const d = drawFrame; let k = 0; drawFrame = () => { if (++k % 4 === 0) d(); }; });   // sin tarjeta gráfica: menos cuadros
    if (steps) await steps(p); await wait(o.wait || 1200);
    await p.screenshot({ path: path.join(OUT, name + '.png'), timeout: 120000 }).catch(e => errs.push('captura: ' + String(e).split('\n')[0])); console.log(name, errs.length ? 'ERRORES: ' + errs.join(' | ') : 'ok'); await ctx.close();
  };
  const PH = { width: 390, height: 844 }, LS = { width: 844, height: 390 }, PC = { width: 1280, height: 800 };
  const evo = { sp: { reptil: 95 }, up: { reptil: [2, 1, 0] }, own: { reptil: ['sombra', 'magma'] }, sk: { reptil: 'magma' } };
  await shot('1-portada-celular-horizontal', LS, '', null, { touch: true });
  await shot('2-portada-computadora-con-magma', PC, '', null, { evo });
  await shot('3-monstruo-celular-vertical', PH, '', p => p.evaluate(() => openScr('pick', { what: 'mon' })), { touch: true, evo });
  await shot('4-evolucion-celular-vertical', PH, '', p => p.evaluate(() => evoOpen('reptil')), { touch: true, evo });
  await shot('5-evolucion-celular-horizontal', LS, '', p => p.evaluate(() => evoOpen('reptil')), { touch: true, evo });
  await shot('6-evolucion-computadora', PC, '', p => p.evaluate(() => evoOpen('reptil')), { evo });
  await shot('7-evolution-english', PH, '', p => p.evaluate(() => evoOpen('reptil')), { touch: true, evo, lang: 'en' });
  for (const [i, k, sk] of [[8, 'golem', 'glaciar'], [9, 'pulpo', 'espectro'], [10, 'gorila', 'sombra']]) await shot(i + '-jugando-' + k + '-' + sk, LS, 'mode=time', p => p.evaluate(() => { startPlay(); }), { touch: true, mon: k, evo: { own: { [k]: [sk] }, sk: { [k]: sk } }, wait: 9000 });
  await shot('11-aspectos-reptil', PC, '', async p => { for (const s of ['orig', 'sombra', 'arrecife', 'glaciar', 'magma', 'espectro']) { await p.evaluate(s => { NIV.pts.reptil = 9000; evoBuySkin('reptil', s); }, s); await wait(500); await p.screenshot({ path: path.join(OUT, '11-aspecto-reptil-' + s + '.png'), timeout: 120000 }); } });
  await shot('12-fin-de-partida-celular-horizontal', LS, 'mode=time', p => p.evaluate(() => { startPlay(); setTimeout(() => { G.destroyed = goalTotal() * 0.55; HX.fury = { t: 0 }; M.hp = 0; state.score = 182300; }, 15000); }), { touch: true, board: true, wait: 23000 });
  await shot('13-fin-de-partida-celular-vertical', PH, 'mode=time', p => p.evaluate(() => { startPlay(); setTimeout(() => { G.destroyed = goalTotal() * 0.55; HX.fury = { t: 0 }; M.hp = 0; state.score = 182300; }, 15000); }), { touch: true, board: true, wait: 23000 });
  await shot('14-records-semana-celular', PH, '', async p => { await p.evaluate(() => wrOpen('list')); await wait(400); await p.click('#wr [data-k="w-1"]'); }, { touch: true, board: true });
  await shot('15-records-ciudad-computadora', PC, '', async p => { await p.evaluate(() => wrOpen('list')); await wait(400); await p.selectOption('#wr select[data-k="place"]', 'cdmx'); }, { board: true });
  await shot('16-records-ciudad-celular-horizontal', LS, '', async p => { await p.evaluate(() => wrOpen('list')); await wait(400); await p.selectOption('#wr select[data-k="place"]', 'tokyo'); await p.click('#wr [data-k="w-1"]'); }, { touch: true, board: true });
  await browser.close(); process.exit(0);
}
main().catch(e => { console.error(e); process.exit(1); });
