'use strict';
// Las salas por los servidores de verdad (el del juego, en Supabase, y los de reserva), entre navegadores de esta máquina:
// dice si contestan, qué tan rápido, y si la partida aguanta. Necesita internet abierto: node salas.js
// (EXTRA='rt=ws://…' usa otro servidor, para probar esto mismo sin internet)
const { wait, req, none, navegador, congelada, callado, fin } = require('./app-comun');
const ya = (p, fn, ms, a) => p.waitForFunction(fn, a, { timeout: ms }).then(() => true, () => false);
const estado = p => p.evaluate(() => ({ st: NET.state, link: NET.link, ms: Math.round(NET.rtt * 1000), nuestro: !!NET.pipes.list.find(c => c.main && c.up), reserva: NET.pipes.spared }));
async function sala(q = '', conSafari = false) {
  const a = await navegador(q, undefined, undefined, conSafari), t0 = Date.now(), code = await a.evaluate(() => { DUI.hintOff = true; openScr('net'); netHost(); openScr('lobby'); return NET.code; }); await ya(a, () => NET.pipes.up(), 30000); const abre = Date.now() - t0;
  const b = await navegador('sala=' + code + (q ? '&' + q : '')), t1 = Date.now(), ok = (await Promise.all([a, b].map(p => ya(p, () => NET.state === 'ready', 45000)))).every(Boolean), junta = Date.now() - t1; if (ok && !/p2p=0/.test(q)) await Promise.all([a, b].map(p => ya(p, () => NET.link === 'p2p', 15000))); await wait(3500);
  const s = [await estado(a), await estado(b)]; console.log('        el servidor contesta en ' + abre + ' ms, los dos se encuentran en ' + junta + ' ms: ' + s[0].link + ', ' + s[0].ms + ' ms ida y vuelta' + (s[0].reserva ? ', con la reserva abierta' : ''));
  return { a, b, code, ok, s, end: async () => { for (const [n, p] of [['J1', a], ['J2', b]]) { const c = await congelada(p).catch(() => '?'), q = callado(p); if (c !== 'nunca' || / por /.test(q)) console.log('        ' + n + ' se congeló: ' + c + ' · no oyó al servidor: ' + q); } await a.shut(); await b.shut(); } };
}
async function jugar(r, m, ka, kb, seg) {
  await r.b.evaluate(k => { NET.kind = k; sendLobby(); }, kb); await wait(500); await r.a.evaluate(([k, m]) => { NET.kind = k; NET.mode = m; sendLobby(); netStartGame(); }, [ka, m]);
  if (!(await Promise.all([r.a, r.b].map(p => ya(p, () => scene === 'play' && NET.lock && NET.L.f > 60, 60000)))).every(Boolean)) return [m + ': no arranca'];
  for (const p of [r.a, r.b]) await p.evaluate(() => { window.__b = setInterval(() => { for (const k of ['KeyW', 'KeyK', 'KeyA']) Math.random() < 0.5 ? down.add(k) : down.delete(k); if (Math.random() < 0.4) hit.add(['KeyJ', 'Space', 'KeyL'][Math.floor(Math.random() * 3)]); }, 90); });
  const lee = p => p.evaluate(() => ({ f: NET.L.f, D: NET.L.D, ms: Math.round(NET.rtt * 1000), link: NET.link, desync: NET.desync, checks: NET.checks, sc: scene })), x0 = await lee(r.a), n0 = r.a.salen, m0 = r.a.reserva, t0 = Date.now(); await wait(seg * 1000);
  const s = (Date.now() - t0) / 1000, x = [await lee(r.a), await lee(r.b)], n = (r.a.salen - n0) / s, mq = (r.a.reserva - m0) / s; for (const p of [r.a, r.b]) await p.evaluate(() => { clearInterval(window.__b); down.clear(); });
  console.log('        ' + m + ' (' + x[0].link + '): ' + Math.round((x[0].f - x0.f) / s) + ' pasos por segundo, ' + x[0].ms + ' ms, espera de ' + x[0].D + ' pasos, ' + Math.round(n * 10) / 10 + ' mensajes por segundo al servidor y ' + Math.round(mq * 10) / 10 + ' a la reserva, ' + x[0].checks + ' comprobaciones');
  // si el servidor de verdad se quedó callado o una página se congeló, a la reserva le toca trabajar: eso no es una falla
  const hipo = (await Promise.all([r.a, r.b].map(async p => (p.hilos || []).some(s => s.huecos.some(h => s.t0 + h[0] * 1000 > t0 && h[1] > 1300)) || (await p.evaluate(() => window.__pulso)).some(([u, ms]) => u + ms > t0 && ms > 1300)))).some(Boolean); if (hipo) console.log('        ' + m + ': hubo un silencio, y la partida siguió');
  const bad = []; if (x[0].desync || x[1].desync) bad.push(m + ': se separaron en ' + (x[0].desync || x[1].desync)); if (x[0].f - x0.f < 25 * s) bad.push(m + ': va a ' + Math.round((x[0].f - x0.f) / s) + ' pasos por segundo'); if (n > 14) bad.push(m + ': ' + Math.round(n) + ' mensajes por segundo'); if (r.s[0].nuestro && mq > 1 && !hipo) bad.push(m + ': la partida pasa por la reserva');
  await Promise.all([r.a, r.b].map(p => p.evaluate(() => netToLobby()))); await wait(1200); return bad;
}
(async () => {
  if (process.env.JUNTOS) await wait(300000 - Date.now() % 300000);   // con las sondas (sonda.js), a la vez
  await req('SAL-1', 'Dos teléfonos se encuentran por el servidor del juego y juegan con conexión directa', async () => {
    const r = await sala(); if (!r.ok) { await r.end(); return 'no se conectan: ' + JSON.stringify(r.s); } const bad = []; if (!r.s[0].nuestro || !r.s[1].nuestro) bad.push('no fue por el servidor del juego'); if (r.s[0].link !== 'p2p') bad.push('no hubo conexión directa: ' + r.s[0].link);
    bad.push(...await jugar(r, 'coop', 'reptil', 'golem', 20), ...r.a.errs, ...r.b.errs); await r.end(); return none(bad);
  });
  await req('SAL-2', 'Sin conexión directa, la partida sigue por el servidor del juego', async () => {
    const r = await sala('p2p=0'); if (!r.ok) { await r.end(); return 'no se conectan: ' + JSON.stringify(r.s); } const bad = []; if (!r.s[0].nuestro || r.s[0].link !== 'relay') bad.push('no va por el servidor del juego: ' + JSON.stringify(r.s[0]));
    bad.push(...await jugar(r, 'coop', 'pulpo', 'ala', 25), ...await jugar(r, 'vs', 'gorila', 'reptil', 25), ...r.a.errs, ...r.b.errs); await r.end(); return none(bad);
  });
  await req('SAL-6', 'Una partida de más de dos minutos por el servidor del juego no se queda callada ni se corta', async () => {
    const r = await sala('p2p=0'); if (!r.ok) { await r.end(); return 'no se conectan: ' + JSON.stringify(r.s); } const bad = []; for (const m of ['coop', 'vs']) { if (m === 'coop') await Promise.all([r.a, r.b].map(p => p.evaluate(() => { const u = updatePlay2; updatePlay2 = dt => { if (NET.L && NET.L.f % 30 === 0) for (const q of PL.list) q.M.hp = 100; u(dt); }; }))); bad.push(...await jugar(r, m, 'pulpo', 'reptil', 70)); }
    bad.push(...r.a.errs, ...r.b.errs); await r.end(); return none(bad);
  });
  await req('SAL-7', 'El motor de Safari y el de Chrome juegan la misma partida por el servidor del juego, y si uno se congela sigue donde iba', async () => {
    const r = await sala('', true); if (!r.ok) { await r.end(); return 'no se conectan: ' + JSON.stringify(r.s); } const bad = [...await jugar(r, 'coop', 'reptil', 'golem', 25), ...await jugar(r, 'vs', 'putin', 'pulpo', 25)];
    await r.a.evaluate(() => { NET.mode = 'coop'; netStartGame(); }); if (!(await Promise.all([r.a, r.b].map(p => ya(p, () => scene === 'play' && NET.lock && NET.L.f > 60, 60000)))).every(Boolean)) bad.push('no arranca otra vez');
    else for (const [n, p] of [['Safari', r.a], ['Chrome', r.b]]) { const g = await r.a.evaluate(() => NET.L.g), f = await p.evaluate(() => { const t = performance.now(); while (performance.now() - t < 12000); return NET.L.f; }); const ok = await Promise.all([r.a, r.b].map(p => ya(p, ([g, f]) => scene === 'play' && NET.L.g === g && NET.L.f > f + 150 && !NET.desync, 20000, [g, f]))); console.log('        ' + n + ' se congela 12 s: ' + (ok.every(Boolean) ? 'la partida sigue' : 'se pierde')); if (!ok.every(Boolean)) { bad.push(n + ' se congela 12 s y la partida se pierde: ' + JSON.stringify(await Promise.all([r.a, r.b].map(p => p.evaluate(() => [scene, NET.state, NET.link, NET.L && NET.L.f, NET.desync]))))); break; } }
    bad.push(...r.a.errs, ...r.b.errs); await r.end(); return none(bad);
  });
  await req('SAL-3', 'Si el servidor del juego se cae, la sala se abre por los de reserva', async () => {
    const r = await sala('rt=' + encodeURIComponent('ws://127.0.0.1:9')); const bad = []; if (!r.ok) bad.push('no se conectan: ' + JSON.stringify(r.s)); else if (r.s[0].nuestro || !r.s[0].reserva) bad.push(JSON.stringify(r.s[0])); await r.end(); return none(bad);
  });
  await req('SAL-4', 'Dos celulares controlan la tele por el servidor del juego, con conexión directa y sin ella', async () => {
    const bad = []; for (const q of ['', '&p2p=0']) {
      const tv = await navegador('tele=1' + q), code = await tv.evaluate(() => TV.code), t0 = Date.now(), c = []; for (let i = 0; i < 2; i++) c.push(await navegador('s=' + code + q, { width: 700, height: 340 }, 'c/index.html'));
      if (!(await ya(tv, () => teleN() === 2 && twoP(), 45000))) { bad.push((q ? 'por el servidor' : 'directo') + ': la tele ve ' + await tv.evaluate(() => teleN()) + ' celulares'); } else {
        await tv.evaluate(() => { TUT.done = true; tipRounds = 3; startPlay(); window.__h = [{}, {}]; const o = telePads; telePads = () => { const r = o(); r.forEach((p, i) => { if (p) for (const k of p.hit) window.__h[i][k] = performance.timeOrigin + performance.now(); }); return r; }; }); const ms = [];
        for (let i = 0; i < 2; i++) { if (!(await ya(c[i], () => !document.getElementById('s-play').hidden, 20000))) { bad.push('no sale el control'); break; } await wait(600); const b = await c[i].evaluate(() => { const r = document.querySelector('#s-play [data-k=KeyJ]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }), t = Date.now(); await c[i].touchscreen.tap(b[0], b[1]); if (!(await ya(tv, () => window.__h.some(h => h.KeyJ), 8000))) { bad.push('el golpe no llega'); break; } ms.push(Math.round(await tv.evaluate(() => { const t = Math.max(...window.__h.map(h => h.KeyJ || 0)); window.__h.forEach(h => { delete h.KeyJ; }); return t; }) - t)); }
        console.log('        ' + (q ? 'por el servidor' : 'directo') + ': dos celulares en ' + (Date.now() - t0) + ' ms en total, del toque a la tele ' + ms.join(' y ') + ' ms, conexión ' + await c[0].evaluate(() => C.S.link()));
      } for (const p of [...c, tv]) { bad.push(...p.errs); await p.shut(); } }
    return none(bad);
  });
  await req('SAL-5', 'La tabla mundial y el conteo contestan en el servidor de verdad', async () => {
    const p = await navegador(''), r = await p.evaluate(async () => { const o = {}; for (const [f, b] of [['ac_board', { p_mode: 'time2', p_monster: null, p_day: 0, p_token: null }], ['ac_count', { p_events: { prueba: 1 } }]]) { const x = await fetch(SERVER.url + '/rest/v1/rpc/' + f, { method: 'POST', headers: { apikey: SERVER.key, 'Content-Type': 'application/json' }, body: JSON.stringify(b) }); o[f] = x.status + ' ' + (await x.text()).slice(0, 90); } return o; }); await p.shut(); console.log('        ' + JSON.stringify(r)); return /^200 .*"ok"\s*:\s*true/.test(r.ac_board) && /^200 .*"ok"\s*:\s*true/.test(r.ac_count) || JSON.stringify(r);
  });
  await fin();
})().catch(e => { console.error(e); process.exit(2); });
