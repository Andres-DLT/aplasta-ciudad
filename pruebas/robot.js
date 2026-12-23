'use strict';
// Un robot que juega solo y mide cómo se siente una partida: qué tanto cuesta el combo, el ritmo de los derrumbes, cómo se
// gana y cómo se pierde. Sirve para comparar antes y después de un cambio con la misma vara.
//   node robot.js                          42 partidas de contrarreloj (7 monstruos, 6 ciudades)
//   node robot.js --cuida                  el mismo robot, pero esquiva lo que ve venir: se acerca más a una persona hábil
//   node robot.js --lento                  se queda quieto la mitad del tiempo: como quien apenas empieza
//   node robot.js --modo=campaign          los 6 niveles de la campaña con cada monstruo
//   node robot.js --a_la_vez=1 --monstruos=reptil   una sola persona: los niveles y récords de una partida siguen en la otra
//   node robot.js --vueltas=2 --salida=x.json --monstruos=reptil,pulpo --sorpresa=rival --regla=vidrio
// RAIZ=<carpeta> mide otra copia del juego. Ataca sin parar: una persona va más lento.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const opt = Object.fromEntries(process.argv.slice(2).filter(a => a.startsWith('--')).map(a => { const [k, v] = a.slice(2).split('='); return [k, v === undefined ? '1' : v]; }));
const ROOT = path.resolve(process.env.RAIZ || path.join(__dirname, '..')), PORT = Number(process.env.PUERTO) || 8700;
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', ttf: 'font/ttf', webmanifest: 'application/manifest+json', json: 'application/json' };

// ---- en la página: una partida entera, paso por paso
function partida(o) {
  let q = o.semilla * 7919 + 13; const R = () => { q = (Math.imul(q, 1103515245) + 12345) & 0x7fffffff; return q / 0x7fffffff; };   // sus propios dados: la misma semilla juega igual
  monKind = o.monstruo; mode = o.modo; nightStart = false; if (typeof OWN !== 'undefined') OWN.set = new Set(MON_ORDER);
  if (o.modo === 'campaign') { camp.lvl = o.nivel; camp.perks = PERKS.slice(0, o.nivel).map(p => p.id); camp.offer = []; } else cityNum = o.ciudad;
  if (o.regla) params.set('regla', o.regla); reset(); scene = 'play'; if (typeof TUT !== 'undefined') TUT.done = true;
  if (HX.ev && HX.ev.id) HX.ev.id = o.modo === 'campaign' && o.sorpresa === 'rival' ? 'tormenta' : o.sorpresa;   // todas las sorpresas, por turnos
  const cerca = () => { let b = null, bd = 1e9; for (const bl of CITY.blocks) { if (!bl.alive || bl.y > 14) continue; const dx = bl.x - M.x, dz = bl.z - M.z, d = dx * dx + dz * dz; if (d < bd) { bd = d; b = bl; } } return b && { b, d: Math.sqrt(bd) }; };
  const meta = () => { // la misión o la sorpresa, si dicen a dónde ir
    const c = HX.mis && HX.mis.cur, e = HX.ev && HX.ev.st === 1 ? HX.ev : null; let q = c && c.aim || null; if (e && e.id === 'pinata') q = e; else if (e && e.id === 'pipa' && e.live) q = e; else if (e && e.id === 'tren') q = e.cars.find(w => w.ok) || null;
    else if (c && c.id === 'coche' || e && e.id === 'trafico') { let bd = 1e9; for (const i of ST.items) if (i.kind === 'car' && i.st === 'ok') { const d = Math.hypot(i.x - M.x, i.z - M.z); if (d < bd) { bd = d; q = i; } } }
    if (!q || q.x === undefined) return null; const d = Math.hypot(q.x - M.x, q.z - M.z); return d < 80 ? { b: q, d: Math.max(0.1, d - 2), ir: true } : null; };
  const calle = yaw => { let n = 0; const ux = Math.sin(yaw), uz = Math.cos(yaw); for (const bl of CITY.blocks) { if (!bl.alive) continue; const vx = bl.x - M.x, vz = bl.z - M.z, t = vx * ux + vz * uz; if (t > 0 && t < tune.rayRange && Math.abs(vx * uz - vz * ux) < tune.rayWidth) n++; } return n; };
  const peligro = () => { // hacia dónde quitarse: lo que el juego ya pintó de rojo en el suelo
    let x = 0, z = 0; for (const s of ARMY.shells) { const dx = M.x - s.tx, dz = M.z - s.tz, d = Math.hypot(dx, dz); if (d < tune.tankSplash + 5) { x += dx / (d || 1) + (d < 1 ? 1 : 0); z += dz / (d || 1); } }
    const linea = l => { const lx = l.ex - l.sx, lz = l.ez - l.sz, L = Math.hypot(lx, lz) || 1, vx = M.x - l.sx, vz = M.z - l.sz, s = (vx * lz - vz * lx) / L; if (Math.abs(s) < 8 && (vx * lx + vz * lz) / L > -6 && (vx * lx + vz * lz) / L < L + 6) { const k = s >= 0 ? 1 : -1; x += lz / L * k; z -= lx / L * k; } };
    for (const h of ARMY.helis) if (h.mark) linea(h); for (const j of JETS.list) if (j.st === 'warn') linea(j); return x || z ? Math.atan2(x, z) : null; };
  const pasa = [], sb = showBanner; showBanner = (txt, s, c) => { if (!/RAYO|FURIA:|CÁMARA/.test(txt)) pasa.push([+state.t.toFixed(1), txt]); sb(txt, s, c); }, hayMis = typeof misStart === 'function', ms = hayMis && misStart, me = hayMis && misEnd;   // lo que el juego anuncia, y cada misión que sale o se cumple
  if (hayMis) { misStart = c => { ms(c); pasa.push([+state.t.toFixed(1), HX.mis.cur.text]); }; misEnd = ok => { me(ok); if (ok) pasa.push([+state.t.toFixed(1), 'misión cumplida']); }; }
  const cae = [], hechos = new Set(), r = { x8: 0, x4: 0, n: 0, tope: 1, titan: 0, furia: 0, vuelve: 0, golpes: 0 };
  let quieto = false, lx = 0, lz = 0, atorado = 0, lado = 0, ladoT = 0, sopla = false, hp0 = M.hp, enTitan = false, enFuria = false;
  for (let f = 0; f < 60 * 420; f++) {
    if (o.lento && f % 45 === 0) { quieto = R() < 0.5; if (quieto) down.clear(); }
    if (f % 6 === 0 && !state.ending && M.y > -3 && !quieto) {
      down.clear(); const jefe = BOSS.on && !BOSS.dead && BOSS.b && BOSS.b.st !== 'drop' ? BOSS.b : null, T = jefe ? { b: jefe, d: Math.max(0.1, Math.hypot(jefe.x - M.x, jefe.z - M.z) - 3) } : meta() || cerca(), huye = o.cuida ? peligro() : null;
      if (huye !== null && M.act === null) { cam.yaw = huye; down.add('KeyW'); }
      else if (T) {
        let a = Math.atan2(T.b.x - M.x, T.b.z - M.z); const K = MK(), P = K.punch, alcance = tune.punchReach * P.reach + 1.5;
        atorado = Math.hypot(M.x - lx, M.z - lz) < 0.6 && T.d > alcance ? atorado + 1 : 0; lx = M.x; lz = M.z;
        if (atorado > 6) { lado = R() < 0.5 ? 1.4 : -1.4; ladoT = 12; atorado = 0; } if (ladoT > 0) { ladoT--; a += lado; }
        const frente = Math.abs(angDiff(M.yaw, a)) < 0.5; cam.yaw = a; if (T.d > alcance * 0.75 || !frente || ladoT > 0) down.add('KeyW');
        if (M.ray >= 100 && !M.act) { let b = jefe ? a : -1, bn = 0; if (!jefe) for (let k = 0; k < 24; k++) { const y = k / 24 * 6.283, n = calle(y); if (n > bn) { bn = n; b = y; } } if (b >= 0 || jefe) { M.yaw = M.pyaw = b; hit.add('KeyL'); } }
        else {
          const rg = tune.breathRange * K.range; if (!sopla && M.rage > 40 && frente && T.d < rg * 0.8) sopla = true; if (sopla && (M.rage < 2 || T.d > rg)) sopla = false;
          if (sopla) { down.add('KeyK'); if (K.special === 'charge') down.add('KeyW'); } else {
            const px = M.x + Math.sin(M.yaw) * tune.punchReach * P.reach, pz = M.z + Math.cos(M.yaw) * tune.punchReach * P.reach, rr = tune.punchRadius * P.radius; let da = !!jefe && T.d < alcance;
            if (T.ir && T.d < alcance) da = true; if (!da) for (const bl of CITY.blocks) { if (!bl.alive || bl.y > 12) continue; const dx = bl.x - px, dz = bl.z - pz; if (dx * dx + dz * dz < rr * rr) { da = true; break; } }
            if (M.stompCd <= 0 && T.d < tune.stompRadius * K.stomp && f % 5 === 0) hit.add('Space'); else if (da) hit.add('KeyJ'); else if (T.d > 3.5) down.add('KeyW');
          }
        }
      }
    }
    game.step(1, false);
    if (M.hp < hp0 - 2) r.golpes++; hp0 = M.hp;
    const m = comboMult(), ti = !!(HX.titan > 0), fu = !!(HX.fury && HX.fury.t > 0); r.n++; if (m >= 4) r.x4++; r.tope = Math.max(r.tope, m);
    if (HX.fin > 0 && !r.recta) r.recta = { t: +state.t.toFixed(1), vida: Math.round(M.hp / maxHp() * 100), pct: Math.round(state.city) };
    if (ti && !enTitan) { r.titan++; r.titanT = +state.t.toFixed(1); } enTitan = ti; if (fu && !enFuria) r.furia++; if (!fu && enFuria && !state.ending) r.vuelve++; enFuria = fu;
    if (f % 6 === 0) for (const b of CITY.buildings) if (b.done && !hechos.has(b)) { hechos.add(b); cae.push(+state.t.toFixed(1)); }
    if (scene !== 'play' || state.ending) break;
  }
  down.clear(); hit.clear(); showBanner = sb; if (hayMis) { misStart = ms; misEnd = me; } const mi = HX.mis || {}, ng = typeof NIV !== 'undefined' && NIV.gain, mt = typeof metaCerca === 'function' && metaCerca();
  return Object.assign(r, { nivel_de: ng ? ng.to : 1, sube: ng ? ng.to - ng.from : 0, meta_k: mt ? +mt.k.toFixed(3) : 1, meta_t: mt ? mt.text : '', pasa, misiones: mi.tries | 0, cumplidas: mi.done | 0, sorpresa: HX.ev && HX.ev.st ? HX.ev.id : '', monstruo: o.monstruo, ciudad: cityNum, nivel: o.nivel, fin: state.ending || 'sigue', t: +state.t.toFixed(1), pct: Math.round(state.city), vida: Math.round(M.hp / maxHp() * 100), meta: goalPct(), puntos: state.score, cae });
}

// ---- las cuentas
const av = a => a.reduce((s, x) => s + x, 0) / (a.length || 1), pc = x => Math.round(100 * x) + ' %';
function resumen(R) {
  const ini = r => r.cae.filter(x => x < 30).length, fin = r => r.cae.filter(x => x > r.t - 30).length, L = R.filter(r => r.fin !== 'win'), W = R.filter(r => r.fin === 'win'), cerca = r => r.pct >= r.meta * 75 / 90;
  return { partidas: R.length, 'llegan a ×8': R.filter(r => r.tope >= 8).length, 'tiempo en ×4 o más': pc(av(R.map(r => r.x4 / r.n))), 'edificios, primeros 30 s': av(R.map(ini)).toFixed(0), 'edificios, últimos 30 s': av(R.map(fin)).toFixed(0),
    'últimos entre primeros': (av(R.map(fin)) / av(R.map(ini))).toFixed(2) + ' (al ganar ' + (av(W.map(fin)) / (av(W.map(ini)) || 1)).toFixed(2) + ')', ganadas: W.length, derrotas: L.length, 'derrotas por poco': L.filter(cerca).length, 'ciudad al perder': L.length ? Math.round(av(L.map(r => r.pct))) + ' %' : '-',
    'duración': Math.round(av(R.map(r => r.t))) + ' s', puntos: Math.round(av(R.map(r => r.puntos))), 'cosas nuevas por partida': av(R.map(r => r.pasa.length)).toFixed(1), 'rato más largo sin nada nuevo': Math.round(av(R.map(r => { const t = [0, ...r.pasa.map(p => p[0]), r.t]; return Math.max(...t.slice(1).map((x, i) => x - t[i])); }))) + ' s', misiones: av(R.map(r => r.misiones)).toFixed(1) + ' por partida, cumple ' + pc(R.reduce((s, r) => s + r.cumplidas, 0) / (R.reduce((s, r) => s + r.misiones, 0) || 1)), sorpresas: new Set(R.map(r => r.sorpresa).filter(Boolean)).size + ' distintas, en ' + pc(av(R.map(r => r.sorpresa ? 1 : 0))) + ' de las partidas', 'sube de nivel en': pc(av(R.map(r => r.sube > 0 ? 1 : 0))) + ' de las partidas', 'termina con una meta cerca': pc(av(R.map(r => r.meta_k < 0.35 ? 1 : 0))) + ' (a menos de un tercio)', 'última furia': R.reduce((s, r) => s + r.furia, 0) + ', vuelve ' + R.reduce((s, r) => s + r.vuelve, 0), 'golpes fuertes': av(R.map(r => r.golpes)).toFixed(1) };
}

async function main() {
  const server = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; const p = path.join(ROOT, f); if (!p.startsWith(ROOT)) { r.writeHead(403); r.end(); return; } fs.readFile(p, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPES[p.split('.').pop()] || 'application/octet-stream' }); r.end(e ? '' : d); }); });
  await new Promise(ok => server.listen(PORT, ok));
  const mons = (opt.monstruos || 'reptil,cangrejo,golem,pulpo,ala,escarabajo,gorila').split(','), modo = opt.modo || 'time', cola = [];
  for (let v = 0; v < Number(opt.vueltas || 1); v++) for (const monstruo of mons) for (let i = 0; i < 6; i++) cola.push({ monstruo, modo, nivel: i, ciudad: [1810, 1776, 1964, 1889, 1565, 2560][i], sorpresa: opt.sorpresa || ['tormenta', 'apagon', 'tren', 'pipa', 'meteoros', 'rival', 'trafico', 'pinata'][(cola.length + 3 * v) % 8], semilla: 100 * v + i + 7 * mons.indexOf(monstruo), cuida: !!opt.cuida, lento: !!opt.lento, regla: opt.regla || '' });
  const R = [], n = Number(opt.a_la_vez) || Math.max(1, Math.min(4, os.cpus().length));
  await Promise.all(Array.from({ length: n }, async () => {
    const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage'] });
    const p = await (await b.newContext({ viewport: { width: 640, height: 360 }, serviceWorkers: 'block', locale: 'es-MX' })).newPage(); p.on('pageerror', e => console.log('error en la página:', String(e).slice(0, 200)));
    await p.goto('http://localhost:' + PORT + '/index.html?manual=1&render=cheap&mode=time', { timeout: 120000 }); await p.waitForFunction(() => window.game && !document.body.classList.contains('booting'), null, { timeout: 120000 });
    while (cola.length) { const o = cola.shift(); R.push(await p.evaluate(partida, o)); if (opt.salida) fs.writeFileSync(opt.salida, JSON.stringify(R)); }
    await b.close();
  }));
  server.close(); console.log((opt.lento ? 'robot que apenas empieza' : opt.cuida ? 'robot que esquiva' : 'robot que ataca sin parar') + ' · ' + modo); for (const [k, v] of Object.entries(resumen(R))) console.log('  ' + k.padEnd(28) + v);
}
module.exports = { partida, resumen };
if (require.main === module) main().catch(e => { console.error(e); process.exit(1); });
