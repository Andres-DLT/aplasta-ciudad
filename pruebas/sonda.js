'use strict';
// Una sonda del servidor del juego (Supabase Realtime), sin el juego: dos conexiones en un canal se mandan 10 mensajes por
// segundo cada una, como una partida que va por el servidor, y otras dos en otro canal, uno por segundo. Dice, segundo por
// segundo, cuántos llegan y cuánto tardan, y si una conexión nueva funciona cuando las otras se quedan calladas.
// Uso: node sonda.js [segundos] [ms entre mensajes]. Necesita internet abierto. JUNTOS=1 espera a los siguientes 5 minutos en
// punto, para empezar a la vez que otras máquinas.
const WebSocket = require('ws'), fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'servidor.js'), 'utf8'), url = src.match(/url: '([^']+)'/)[1].replace(/^http/, 'ws') + '/realtime/v1/websocket?vsn=1.0.0&apikey=' + src.match(/key: '([^']+)'/)[1];
const T = Number(process.argv[2]) || 160, CADA = Number(process.argv[3]) || 95; let t0 = Date.now(); const seg = () => Math.round((Date.now() - t0) / 100) / 10, sala = Math.random().toString(36).slice(2, 8), hora = () => new Date().toISOString().slice(11, 23);
function conexion(nombre, canal, cada) {
  const c = { nombre, llega: new Map(), n: 0, visto: 0, faltan: 0, latidos: [], up: false, oye: 0, huecos: [] }, topic = 'realtime:aplasta-sonda-' + sala + '-' + canal; let ref = 0;
  const ws = c.ws = new WebSocket(url), put = (event, payload, tp) => { ws.send(JSON.stringify({ topic: tp || topic, event, payload, ref: String(++ref), join_ref: '1' })); return ref; }, espera = new Map();
  ws.on('open', () => put('phx_join', { config: { broadcast: { ack: false, self: false }, presence: { enabled: false }, postgres_changes: [], private: false } }));
  ws.on('message', b => {
    const m = JSON.parse(b), now = Date.now();
    if (m.event === 'broadcast') { const p = m.payload.payload, s = Math.floor((now - t0) / 1000), e = c.llega.get(s) || [0, 0]; e[0]++; e[1] = Math.max(e[1], now - p.at); c.llega.set(s, e); if (c.visto && p.n > c.visto + 1) { c.faltan += p.n - c.visto - 1; console.log(seg() + ' s  ' + nombre + ' no recibió ' + (p.n - c.visto - 1) + ' mensajes (del ' + (c.visto + 1) + ' al ' + (p.n - 1) + ')'); } c.visto = Math.max(c.visto, p.n); if (c.oye && now - c.oye > cada + 1000) { c.huecos.push([Math.round((c.oye - t0) / 100) / 10, now - c.oye]); console.log(seg() + ' s  ' + nombre + ' volvió a oír después de ' + (now - c.oye) + ' ms; el mensaje tardó ' + (now - p.at) + ' ms'); } c.oye = now; return; }
    if (m.event === 'phx_reply' && espera.has(m.ref)) { const d = now - espera.get(m.ref); espera.delete(m.ref); c.latidos.push(d); if (d > 1000) console.log(seg() + ' s  latido de ' + nombre + ': ' + d + ' ms'); return; }
    if (m.event === 'phx_reply' && m.ref === '1') { c.up = m.payload.status === 'ok'; console.log(seg() + ' s  ' + nombre + ' entra: ' + m.payload.status); return; }
    console.log(seg() + ' s  ' + nombre + ' recibe ' + m.event + ' ' + JSON.stringify(m.payload).slice(0, 200));
  });
  ws.on('close', (code, why) => { c.up = false; console.log(seg() + ' s  ' + nombre + ' se cerró: ' + code + ' ' + why); }); ws.on('error', e => console.log(seg() + ' s  ' + nombre + ': ' + e.message));
  c.timers = [setInterval(() => { if (c.up) put('broadcast', { type: 'broadcast', event: 'm', payload: { n: ++c.n, at: Date.now(), x: 'x'.repeat(90) } }); }, cada), setInterval(() => { if (c.up) espera.set(String(put('heartbeat', {}, 'phoenix')), Date.now()); }, 2000)];
  c.fin = () => { c.timers.forEach(clearInterval); ws.close(); }; return c;
}
(async () => {
  if (process.env.JUNTOS) await new Promise(ok => setTimeout(ok, 300000 - Date.now() % 300000)); t0 = Date.now(); console.log('empieza a las ' + hora() + ' UTC'); const a = conexion('A', 1, CADA), b = conexion('B', 1, CADA), c = conexion('C', 2, 1000), d = conexion('D', 2, 1000), nuevas = []; let probada = 0;
  const mira = setInterval(() => { for (const x of [a, b]) if (x.oye && Date.now() - x.oye > CADA + 1300 && Date.now() - probada > 20000) { probada = Date.now(); console.log(seg() + ' s (' + hora() + ')  ' + x.nombre + ' deja de oír: se abren dos conexiones nuevas en el mismo canal y dos en otro'); nuevas.push(conexion('E', 1, 500), conexion('F', 3, 500), conexion('G', 3, 500)); } }, 100);
  await new Promise(ok => setTimeout(ok, T * 1000)); clearInterval(mira); for (const x of [a, b, c, d, ...nuevas]) x.fin();
  console.log('\nsegundo: mensajes que llegan a A y a B, y lo que más tardó uno (ms)'); let l = ''; for (let s = 0; s < T; s++) { const x = a.llega.get(s) || [0, 0], y = b.llega.get(s) || [0, 0]; if (x[0] < 700 / CADA - 1 || y[0] < 700 / CADA - 1 || x[1] > 400 || y[1] > 400 || s % 20 === 0) l += s + ': ' + x[0] + '/' + y[0] + ' · ' + x[1] + '/' + y[1] + '\n'; } console.log(l);
  for (const x of [a, b, c, d, ...nuevas]) console.log(x.nombre + ': mandó ' + x.n + ', perdió ' + x.faltan + ', callada ' + (x.huecos.map(h => 'a los ' + h[0] + ' s por ' + h[1] + ' ms').join(' · ') || 'nunca') + ', latido más lento ' + Math.max(0, ...x.latidos) + ' ms'); process.exit(0);
})();
