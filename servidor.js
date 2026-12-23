'use strict';
// The servers two phones meet through (net.js: a room for two; sala.js: a TV and its phones), before they talk directly.
//
// The game's own is its Supabase project, the same one that keeps the world records (records.js): a Realtime channel named
// after the room's code. It only passes messages along; nothing of a room is kept there.
// Two free public MQTT brokers (HiveMQ, EMQX) wait in reserve: they are meant for tests and anyone may listen on them, so
// they come in only when ours doesn't answer or nobody shows up on it, and stand by in a round that goes through ours. The
// addresses the two phones trade to connect stay off them when they met on ours.
//
// Any of them can go quiet without closing (a phone that changes networks): each connection asks for a sign of life and
// opens another one when there is none (pipeLife), and a round that stops hearing the other goes on by the reserve too.
//
// The free plan passes 100 messages a second for everyone, each counted twice (in and out): a round that has to go through
// the server keeps to about 10 a second for each phone (RELAY_GAP).

const SERVER = {
  url: 'https://obhrdmbonbiwzxbgkcnl.supabase.co',   // the project's address
  key: 'sb_publishable_j0md6mzswVXR72pOk1J4Qg_wEsofw4D',   // its publishable key (sb_publishable_…): made to be public
};
const NET_Q = new URLSearchParams(location.search);
// tests: ?rt=ws://… another Realtime server (?rt=0, none) · ?broker=ws://… another broker, on its own unless ?rt= comes too
const RT_URL = NET_Q.get('rt') ? (NET_Q.get('rt') === '0' ? '' : NET_Q.get('rt'))
  : NET_Q.get('broker') ? '' : SERVER.url.replace(/^http/, 'ws') + '/realtime/v1/websocket?vsn=1.0.0&apikey=' + SERVER.key;
const NET_BROKERS = (NET_Q.get('broker') || 'wss://broker.hivemq.com:8884/mqtt,wss://broker.emqx.io:8084/mqtt').split(',').filter(b => b && b !== '0');
function serverTest() { return ['rt', 'broker'].filter(k => NET_Q.get(k)).map(k => '&' + k + '=' + encodeURIComponent(NET_Q.get(k))).join(''); }   // the same servers, for a link to the other side
const RELAY_GAP = 0.095;   // seconds between two messages of a round that goes through the server

// ---- a room's way to the other side: ours, and the reserve when it is needed --------------------------------------------
// onMsg(text, pipe) · onState() when one comes up or goes down · kind: 'sala' or 'tele'
function roomPipes(kind, code, onMsg, onState) {
  const P = { list: [], spared: false, closed: false, t0: performance.now(), downT: performance.now(), heard: new Map() };
  const now = () => performance.now(), main = () => P.list.find(c => c.main);
  const add = (make, ...a) => { const c = make(...a, s => { if (!P.closed) onMsg(s, c); }, () => { if (c.main && !c.up) P.downT = now(); if (!P.closed) onState(); }); P.list.push(c); };
  P.spare = () => { if (P.spared || P.closed) return; P.spared = true; for (const u of NET_BROKERS) add(mqttConn, u, 'aplasta-ciudad/' + kind + '3/' + code); };
  P.up = () => P.list.some(c => c.up);
  P.hear = (id, c) => { if (c.main) P.heard.set(id, now()); };
  P.quiet = id => now() - (P.heard.get(id) || -1e9);   // ms since that phone was last heard on ours
  P.send = (s, to, all) => { // to: the phone it is for. Heard on ours lately, it goes there only; otherwise, or with all, everywhere
    const m = main();
    if (!all && m && m.up && to && P.quiet(to) < 9000) return m.send(s);
    let ok = false; for (const c of P.list) ok = c.send(s) || ok;
    return ok;
  };
  P.check = (alone, quiet) => { // now and then: is it time for the reserve? (ours is down for 4 s, 8 s went by with nobody here, or the other stopped being heard on it: net.js)
    const m = main(), t = now();
    if (quiet && m) m.ask();
    if (!m || quiet || !m.up && t - P.downT > 4000 || alone && t - P.t0 > 8000) P.spare();
  };
  P.kick = () => { for (const c of P.list) c.kick(); };   // back from another app, or the phone has a network again: connect at once
  addEventListener('online', P.kick);
  P.close = () => { P.closed = true; removeEventListener('online', P.kick); for (const c of P.list) c.close(); P.list = []; };
  if (RT_URL) add(rtConn, RT_URL, 'aplasta-' + kind + '-' + code); else P.spare();
  return P;
}
function pipeLater(c, open) { c.retry = Math.min(c.retry + 1, 4); setTimeout(() => { if (!c.closed && !c.ws) open(); }, 400 * c.retry * c.retry); }
// c.ask() wants a sign of life, by itself every 20 s: with none in 4 s, or if it never came up in 10, the connection counts as
// closed and another one opens. beat(): what makes the server answer · c.got(): something came in
function pipeLife(c, beat, gone) {
  let t0 = performance.now(), tick = t0, beatT = t0, askT = 0;
  c.got = () => { askT = 0; };
  c.ask = () => { const t = performance.now(); if (askT || !c.up || t - beatT < 3000) return; askT = beatT = t; try { beat(); } catch (e) { /* gone */ } };
  clearInterval(c.ping); c.ping = setInterval(() => {
    const t = performance.now(), slept = t - tick > 3000; tick = t;
    if (slept) { askT = 0; t0 = t; }   // this page was asleep: what came in meanwhile is still to be read
    if (askT ? t - askT > 4000 : !c.up && t - t0 > 10000) gone(); else if (slept || t - beatT > 20000) c.ask();
  }, 1000);
}

// ---- ours: one Supabase Realtime channel over a WebSocket (protocol 1.0.0, plain JSON) -------------------------------------
function rtConn(url, topic, onMsg, onState) {
  const c = { main: true, ws: null, up: false, closed: false, retry: 0, ping: 0, ask() {}, got() {} }, T = 'realtime:' + topic;
  let ref = 0;
  const put = (event, payload, top) => c.ws.send(JSON.stringify({ topic: top || T, event, payload, ref: String(++ref), join_ref: '1' }));
  function open() {
    let ws;
    try { ws = new WebSocket(url); } catch (e) { pipeLater(c, open); return; }
    c.ws = ws; ref = 0;
    ws.onopen = () => c.ws === ws && put('phx_join', { config: { broadcast: { ack: false, self: false }, presence: { enabled: false }, postgres_changes: [], private: false } });
    ws.onmessage = e => {
      if (c.ws !== ws) return;
      c.got();
      let m; try { m = JSON.parse(e.data); } catch (er) { return; }
      if (m.topic !== T) return;
      if (m.event === 'broadcast') { const p = m.payload; if (p && p.event === 'm' && p.payload && typeof p.payload.s === 'string') { try { onMsg(p.payload.s); } catch (er) { /* not ours */ } } }
      else if (m.event === 'phx_reply' && m.ref === '1') { if (m.payload && m.payload.status === 'ok') { c.up = true; c.retry = 0; onState(); } else ws.close(); }
      else if (m.event === 'phx_error' || m.event === 'phx_close') ws.close();
    };
    const down = () => {
      if (c.ws !== ws) return;
      c.ws = null; const was = c.up; c.up = false; clearInterval(c.ping);
      if (was && !c.closed) onState();
      if (!c.closed) pipeLater(c, open);
    };
    ws.onclose = down; ws.onerror = down;
    pipeLife(c, () => put('heartbeat', {}, 'phoenix'), () => { down(); try { ws.close(); } catch (e) { /* gone */ } });
  }
  c.send = s => { if (!c.up || !c.ws) return false; try { put('broadcast', { type: 'broadcast', event: 'm', payload: { s } }); return true; } catch (e) { return false; } };
  c.kick = () => { if (c.closed) return; if (c.ws) c.ask(); else open(); };
  c.close = () => { c.closed = true; c.up = false; clearInterval(c.ping); try { if (c.ws) c.ws.close(); } catch (e) { /* gone */ } c.ws = null; };
  open();
  return c;
}

// ---- the reserve: a small MQTT 3.1.1 client over a WebSocket: connect, subscribe to one topic, publish to it ----------------
function mqttConn(url, topic, onMsg, onState) {
  const enc = new TextEncoder(), dec = new TextDecoder();
  const c = { url, ws: null, up: false, closed: false, retry: 0, ping: 0, buf: new Uint8Array(0), ask() {}, got() {} };
  const str = s => { const b = enc.encode(s), o = new Uint8Array(2 + b.length); o[0] = b.length >> 8; o[1] = b.length & 255; o.set(b, 2); return o; };
  const cat = (...a) => { const n = a.reduce((s, x) => s + x.length, 0), o = new Uint8Array(n); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
  const pkt = (type, body) => {
    const lb = []; let len = body.length;
    do { let d = len % 128; len = Math.floor(len / 128); if (len > 0) d |= 128; lb.push(d); } while (len > 0);
    return cat(Uint8Array.of(type), Uint8Array.from(lb), body);
  };
  function open() {
    let ws;
    try { ws = new WebSocket(url, 'mqtt'); } catch (e) { pipeLater(c, open); return; }
    ws.binaryType = 'arraybuffer'; c.ws = ws; c.buf = new Uint8Array(0);
    ws.onopen = () => { ws.send(pkt(0x10, cat(str('MQTT'), Uint8Array.of(4, 2, 0, 30), str('aplasta-' + netRand(12))))); };
    ws.onmessage = e => { if (c.ws !== ws) return; c.got(); if (typeof e.data !== 'string') feed(new Uint8Array(e.data)); };
    const down = () => {
      if (c.ws !== ws) return;
      c.ws = null; const was = c.up; c.up = false; clearInterval(c.ping);
      if (was && !c.closed) onState();
      if (!c.closed) pipeLater(c, open);
    };
    ws.onclose = down; ws.onerror = down;
    pipeLife(c, () => ws.send(Uint8Array.of(0xC0, 0)), () => { down(); try { ws.close(); } catch (e) { /* gone */ } });
  }
  c.kick = () => { if (c.closed) return; if (c.ws) c.ask(); else open(); };
  function feed(data) {
    c.buf = cat(c.buf, data);
    for (;;) {
      const b = c.buf; if (b.length < 2) return;
      let len = 0, mul = 1, i = 1, d;
      do { if (i >= b.length) return; d = b[i++]; len += (d & 127) * mul; mul *= 128; } while (d & 128 && i < 5);
      if (b.length < i + len) return;
      handle(b[0], b.subarray(i, i + len));
      c.buf = b.slice(i + len);
    }
  }
  function handle(h, body) {
    const type = h >> 4;
    if (type === 2) {   // CONNACK: subscribe to the room
      if (body[1] !== 0) { try { c.ws.close(); } catch (e) { /* gone */ } return; }
      c.ws.send(pkt(0x82, cat(Uint8Array.of(0, 1), str(topic), Uint8Array.of(0))));
    } else if (type === 9) { c.up = true; c.retry = 0; onState(); }   // SUBACK: listening
    else if (type === 3) {   // PUBLISH
      const tl = (body[0] << 8) | body[1], qos = (h >> 1) & 3;
      const p = body.subarray(2 + tl + (qos ? 2 : 0));
      try { onMsg(dec.decode(p)); } catch (e) { /* not ours */ }
    }
  }
  c.send = s => { if (!c.up || !c.ws) return false; try { c.ws.send(pkt(0x30, cat(str(topic), enc.encode(s)))); return true; } catch (e) { return false; } };
  c.close = () => { c.closed = true; c.up = false; clearInterval(c.ping); try { if (c.ws) { c.ws.send(Uint8Array.of(0xE0, 0)); c.ws.close(); } } catch (e) { /* gone */ } c.ws = null; };
  open();
  return c;
}
