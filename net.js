'use strict';
// Online play for two, each on their own phone: "EN LÍNEA". One creates a room and shares its link or its code;
// the other opens the link (or types the code) and both play together (2 JUGADORES) or against each other (VS).
//
// How two browsers find each other with no server of our own (the game is plain files on GitHub Pages):
// - Both connect to two free public MQTT brokers over a secure WebSocket (HiveMQ and EMQX, at the same time, so one
//   being down doesn't matter) and talk on a topic named after the room's code. That is only to meet.
// - Through it they set up a direct WebRTC data channel between the two phones (STUN finds each one's address).
// - If the direct channel can't open (some mobile networks block it), the game's messages keep going through the
//   brokers instead: a little slower, but it plays.
//
// How the round stays the same on both phones: each phone runs the whole two-player game (players.js) itself, with
// both players' keys. Every step each phone sends its own keys for a step a few steps ahead (NET.L.D), and a step
// only runs once both players' keys for it are in. The game's random numbers come from the city's seed, and the
// browser's Math.sin and the like are swapped for exact ones while a step runs (detmath.js), so both copies stay
// bit for bit the same. Every two seconds each phone sends a fingerprint of its game to check.

const NET = {
  on: false, role: '', code: '', id: '', peerId: '', state: '', link: '', me: 0, lock: false,
  mode: 'coop', kind: 'reptil', other: '', city: 2, night: false, g: 0, L: null,
  brokers: [], pc: null, dcR: null, dcU: null, seen: new Set(), seenQ: [], n: 0,
  lastHeard: 0, rtt: 0, pingT: 0, joinT: 0, linkT: 0, lookT: 0, remotePause: false, stallT: 0, desync: 0, camAcc: [0, 0],
  prev: null, pump: 0, why: '', rs: [0, 0],
};
const NET_Q = new URLSearchParams(location.search);
const NET_BROKERS = (NET_Q.get('broker') || 'wss://broker.hivemq.com:8884/mqtt,wss://broker.emqx.io:8084/mqtt').split(',').filter(Boolean);
const NET_ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }, { urls: 'stun:stun.cloudflare.com:3478' }];
const NET_P2P = NET_Q.get('p2p') !== '0';   // tests: ?p2p=0 plays through the brokers only
const CODE_ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
function netRand(n, abc) { abc = abc || 'abcdefghijklmnopqrstuvwxyz0123456789'; const a = new Uint32Array(n); crypto.getRandomValues(a); let s = ''; for (const v of a) s += abc[v % abc.length]; return s; }
function netNow() { return performance.now() / 1000; }

// ---- a small MQTT 3.1.1 client over a WebSocket: connect, subscribe to one topic, publish to it ------------------------
function mqttConn(url, topic, onMsg, onState) {
  const enc = new TextEncoder(), dec = new TextDecoder();
  const c = { url, ws: null, up: false, closed: false, retry: 0, ping: 0, buf: new Uint8Array(0) };
  const str = s => { const b = enc.encode(s), o = new Uint8Array(2 + b.length); o[0] = b.length >> 8; o[1] = b.length & 255; o.set(b, 2); return o; };
  const cat = (...a) => { const n = a.reduce((s, x) => s + x.length, 0), o = new Uint8Array(n); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
  const pkt = (type, body) => {
    const lb = []; let len = body.length;
    do { let d = len % 128; len = Math.floor(len / 128); if (len > 0) d |= 128; lb.push(d); } while (len > 0);
    return cat(Uint8Array.of(type), Uint8Array.from(lb), body);
  };
  function open() {
    let ws;
    try { ws = new WebSocket(url, 'mqtt'); } catch (e) { later(); return; }
    ws.binaryType = 'arraybuffer'; c.ws = ws; c.buf = new Uint8Array(0);
    ws.onopen = () => { ws.send(pkt(0x10, cat(str('MQTT'), Uint8Array.of(4, 2, 0, 30), str('aplasta-' + netRand(12))))); };
    ws.onmessage = e => { if (typeof e.data !== 'string') feed(new Uint8Array(e.data)); };
    const down = () => {
      if (c.ws !== ws) return;
      c.ws = null; const was = c.up; c.up = false; clearInterval(c.ping);
      if (was) onState(c);
      if (!c.closed) later();
    };
    ws.onclose = down; ws.onerror = down;
  }
  function later() { c.retry = Math.min(c.retry + 1, 4); setTimeout(() => { if (!c.closed && !c.ws) open(); }, 400 * c.retry * c.retry); }
  c.kick = () => { if (!c.closed && !c.ws) open(); };   // back from another app: try again at once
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
      clearInterval(c.ping); c.ping = setInterval(() => { try { c.ws && c.ws.send(Uint8Array.of(0xC0, 0)); } catch (e) { /* gone */ } }, 20000);
    } else if (type === 9) { c.up = true; c.retry = 0; onState(c); }   // SUBACK: listening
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

// ---- sending: the meeting through the brokers, the rest on the direct channel when it is open -------------------------
function brokersUp() { return NET.brokers.some(b => b.up); }
function viaBrokers(o) {
  o.f = NET.id; o.n = ++NET.n;
  const s = JSON.stringify(o);
  let ok = false; for (const b of NET.brokers) ok = b.send(s) || ok;
  return ok;
}
function dcOpen(dc) { return dc && dc.readyState === 'open'; }
function netSend(o, kind) { // kind: 'sig' (always the brokers), 'ctl' (reliable), 'in' (keys, may be lost)
  if (!NET.on) return;
  if (kind !== 'sig') {
    const dc = kind === 'in' ? (dcOpen(NET.dcU) ? NET.dcU : NET.dcR) : NET.dcR;
    if (dcOpen(dc)) { try { o.f = NET.id; dc.send(JSON.stringify(o)); return; } catch (e) { /* fall back */ } }
  }
  if (NET.peerId && kind !== 'sig') o.to = NET.peerId;
  viaBrokers(o);
}
function onBrokerMsg(s) {
  const o = JSON.parse(s);
  if (!o || o.f === NET.id) return;
  const k = o.f + ':' + o.n;
  if (NET.seen.has(k)) return;
  NET.seen.add(k); NET.seenQ.push(k); if (NET.seenQ.length > 600) NET.seen.delete(NET.seenQ.shift());
  if (o.to && o.to !== NET.id) return;
  netRecv(o, 'mqtt');
}
function onBrokerState() { if (NET.on && NET.role === 'guest' && brokersUp() && !NET.peerId) netJoinPing(true); }

// ---- the room ---------------------------------------------------------------------------------------------------------
function netOpen(role, code) {
  clearTimeout(NET.closeT);   // the room just left closes now, not later on top of this one
  if (NET.on || NET.brokers.length) netClose();
  Object.assign(NET, { on: true, role, code, id: netRand(10), peerId: '', link: '', me: role === 'host' ? 0 : 1, lock: false, other: '', g: 0, L: null,
    state: role === 'host' ? 'waiting' : 'looking', lastHeard: 0, rtt: 0, remotePause: false, desync: 0, why: '', joinT: netNow(), lookT: netNow(), n: 0 });
  NET.seen.clear(); NET.seenQ.length = 0;
  if (!NET.prev) NET.prev = { mode, cityNum, nightStart, kinds: PL.kinds.slice(), monKind };
  NET.kind = monKind; NET.mode = NET.mode === 'vs' ? 'vs' : 'coop'; NET.city = cityNum; NET.night = nightStart;
  const topic = 'aplasta-ciudad/v2/' + code;   // both phones run the same steps: a game from before the new fight (v1) would drift apart, so they don't meet
  NET.brokers = NET_BROKERS.map(u => mqttConn(u, topic, onBrokerMsg, onBrokerState));
  clearInterval(NET.pump); NET.pump = setInterval(netPump, 50);
}
function netHost() { netOpen('host', netRand(5, CODE_ABC)); sfx('ui_ok'); }
function netJoin(code) { netOpen('guest', code); }
function netClose() {
  clearInterval(NET.pump);
  dropPeer();
  for (const b of NET.brokers) b.close();
  NET.brokers = []; NET.on = false; NET.lock = false; NET.state = ''; NET.peerId = '';
}
function netLeave(quiet) { // out of the room: tell the other, then the game as it was before
  if (!NET.on) return;
  try { netSend({ t: 'bye' }, 'ctl'); if (!dcOpen(NET.dcR)) viaBrokers({ t: 'bye', to: NET.peerId }); } catch (e) { /* gone */ }
  clearTimeout(NET.closeT); NET.closeT = setTimeout(netClose, 150);
  NET.on = false; NET.lock = false;
  const p = NET.prev; NET.prev = null;
  if (p) { mode = p.mode; cityNum = p.cityNum; nightStart = p.nightStart; PL.kinds = p.kinds; monKind = p.monKind; }
  if (!quiet) { reset(); if (scene !== 'title') { scene = 'title'; } }
}
function dropPeer() {
  try { if (NET.dcR) NET.dcR.close(); if (NET.dcU) NET.dcU.close(); if (NET.pc) NET.pc.close(); } catch (e) { /* gone */ }
  NET.pc = NET.dcR = NET.dcU = null; NET.pendingIce = [];
}
function netJoinPing(now) {
  const t = netNow();
  if (!now && t - NET.joinT < 1.5) return;
  NET.joinT = t;
  viaBrokers({ t: 'join', kind: NET.kind });
}
// the other one is gone: the round stops, the room stays (the host waits for someone, the guest keeps looking)
function peerLost(why) {
  const inGame = NET.lock || ['play', 'pause', 'over', 'results'].includes(scene);
  dropPeer();
  NET.peerId = ''; NET.link = ''; NET.other = ''; NET.lock = false; NET.remotePause = false;
  NET.state = NET.role === 'host' ? 'waiting' : why === 'bye' ? 'closed' : 'looking';
  NET.lookT = NET.joinT = netNow();
  if (inGame) { netToLobby(); }
  showBanner(why === 'bye' ? (NET.role === 'host' ? 'TU AMIGO SALIÓ DE LA SALA' : 'J1 CERRÓ LA SALA') : 'SE PERDIÓ LA CONEXIÓN CON TU AMIGO', 2.6, '#ff8a1e');
  sfx('lose');
}

// ---- the direct channel (WebRTC) ----------------------------------------------------------------------------------------
function makePeer() {
  dropPeer();
  if (!NET_P2P || typeof RTCPeerConnection === 'undefined') return null;
  const pc = new RTCPeerConnection({ iceServers: NET_ICE });
  NET.pc = pc; NET.pendingIce = [];
  pc.onicecandidate = e => { if (e.candidate && NET.pc === pc) netSend({ t: 'ice', c: e.candidate.toJSON() }, 'sig'); };
  pc.onconnectionstatechange = () => {
    if (NET.pc !== pc) return;
    if (pc.connectionState === 'failed' || pc.connectionState === 'closed') { NET.link = 'relay'; }
  };
  const hook = dc => {
    dc.onmessage = e => { try { const o = JSON.parse(e.data); if (o && o.f === NET.peerId) netRecv(o, 'p2p'); } catch (er) { /* not ours */ } };
    dc.onopen = () => { if (dcOpen(NET.dcR)) { NET.link = 'p2p'; if (NET.state === 'linking') linkReady(); } };
    dc.onclose = () => { if (NET.pc === pc && !dcOpen(NET.dcR)) NET.link = NET.peerId ? 'relay' : ''; };
  };
  pc.ondatachannel = e => { if (e.channel.label === 'r') NET.dcR = e.channel; else NET.dcU = e.channel; hook(e.channel); };
  pc._hook = hook;
  return pc;
}
async function startOffer() {
  const pc = makePeer();
  if (!pc) return;
  NET.dcR = pc.createDataChannel('r', { ordered: true });
  NET.dcU = pc.createDataChannel('u', { ordered: false, maxRetransmits: 0 });
  pc._hook(NET.dcR); pc._hook(NET.dcU);
  try { await pc.setLocalDescription(await pc.createOffer()); if (NET.pc === pc) netSend({ t: 'sdp', d: pc.localDescription.toJSON() }, 'sig'); } catch (e) { /* stays on the brokers */ }
}
async function onSdp(d) {
  try {
    let pc = NET.pc;
    if (d.type === 'offer') pc = makePeer();
    if (!pc) return;
    await pc.setRemoteDescription(d);
    for (const c of NET.pendingIce || []) { try { await pc.addIceCandidate(c); } catch (e) { /* skip */ } }
    NET.pendingIce = [];
    if (d.type === 'offer') { await pc.setLocalDescription(await pc.createAnswer()); netSend({ t: 'sdp', d: pc.localDescription.toJSON() }, 'sig'); }
  } catch (e) { /* stays on the brokers */ }
}
async function onIce(c) {
  const pc = NET.pc; if (!pc) return;
  if (!pc.remoteDescription) { NET.pendingIce.push(c); return; }
  try { await pc.addIceCandidate(c); } catch (e) { /* skip */ }
}
function linkReady() {
  if (NET.state !== 'linking') return;
  NET.state = 'ready';
  if (!NET.link) NET.link = 'relay';
  sendLobby();
  showBanner('¡CONECTADOS!', 1.6, '#58e05a'); sfx('ready');
}
function sendLobby() {
  const o = { t: 'lobby', kind: NET.kind };
  if (NET.role === 'host') Object.assign(o, { mode: NET.mode, city: NET.city, night: NET.night });
  netSend(o, 'ctl');
}

// ---- what comes in --------------------------------------------------------------------------------------------------------
function netRecv(o, via) {
  if (!NET.on) return;
  const t = o.t;
  if (t === 'join') {
    if (NET.role !== 'host') return;
    if (NET.peerId && NET.peerId !== o.f && netNow() - NET.lastHeard < 8) { viaBrokers({ t: 'full', to: o.f }); return; }
    const fresh = NET.peerId !== o.f;
    NET.peerId = o.f; NET.lastHeard = netNow(); NET.other = MON[o.kind] ? o.kind : 'reptil';
    viaBrokers({ t: 'welcome', to: o.f, kind: NET.kind, mode: NET.mode });
    // a join means the guest has no link (new, reloaded, or it lost us): set one up again, once a second at most
    if (fresh || netNow() - NET.linkT > 1) { NET.state = 'linking'; NET.link = ''; NET.linkT = netNow(); if (NET.lock || ['play', 'pause', 'over', 'results'].includes(scene)) netToLobby(); startOffer(); }
    return;
  }
  if (t === 'welcome') {
    if (NET.role !== 'guest' || NET.state === 'ready' && NET.peerId === o.f) return;
    NET.peerId = o.f; NET.lastHeard = netNow(); NET.other = MON[o.kind] ? o.kind : 'reptil'; NET.mode = o.mode === 'vs' ? 'vs' : 'coop';
    NET.state = 'linking'; NET.link = ''; NET.linkT = netNow();
    return;
  }
  if (t === 'full') { if (NET.role === 'guest' && !NET.peerId) NET.state = 'full'; return; }
  if (o.f !== NET.peerId) return;
  NET.lastHeard = netNow();
  if (t === 'sdp') { onSdp(o.d); return; }
  if (t === 'ice') { onIce(o.c); return; }
  if (t === 'ping') { netSend({ t: 'pong', ts: o.ts }, 'ctl'); return; }
  if (t === 'pong') { const r = netNow() - o.ts; NET.rtt = NET.rtt ? NET.rtt * 0.7 + r * 0.3 : r; return; }
  if (t === 'bye') { peerLost('bye'); return; }
  if (t === 'lobby') {
    if (NET.state === 'linking') linkReady();
    if (MON[o.kind]) NET.other = o.kind;
    if (NET.role === 'guest' && o.mode) { NET.mode = o.mode === 'vs' ? 'vs' : 'coop'; NET.city = o.city | 0 || NET.city; NET.night = !!o.night; }
    return;
  }
  if (t === 'start') { if (NET.role === 'guest') { if (NET.state === 'linking') linkReady(); netBegin(o); } return; }
  if (t === 'again') { if (NET.role === 'host' && NET.state === 'ready' && !NET.lock) netStartGame(); return; }
  if (t === 'pause') { NET.remotePause = !!o.on; return; }
  if (t === 'bye_round') { if (NET.lock || ['play', 'pause', 'over', 'results'].includes(scene)) { netToLobby(); showBanner('TU AMIGO VOLVIÓ A LA SALA', 2.2, '#6ae8ff'); } return; }
  if (t === 'in') { lockRecv(o); return; }
  if (t === 'h') { hashRecv(o); return; }
}

// ---- every 50 ms: keep the meeting going, check the other is there, resend keys that may have been lost --------------------
function netPump() {
  if (!NET.on) return;
  const t = netNow();
  if (NET.role === 'guest' && !NET.peerId && NET.state !== 'closed' && brokersUp()) {
    netJoinPing(false);
    if (NET.state === 'looking' && t - NET.lookT > 12) NET.state = 'nohost';
  }
  if (NET.peerId) {
    if (NET.state === 'linking' && t - NET.linkT > (NET_P2P ? 8 : 0.5)) { NET.link = dcOpen(NET.dcR) ? 'p2p' : 'relay'; linkReady(); }
    if (t - NET.pingT > 1) { NET.pingT = t; netSend({ t: 'ping', ts: t }, 'ctl'); }
    if (t - NET.lastHeard > (NET.lock ? 10 : 14)) peerLost('lost');
  }
  if (NET.lock) lockSend(false);
}

// ---- the round in step with each other -------------------------------------------------------------------------------------
const NET_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyJ', 'Space', 'KeyK', 'KeyL', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];
const NO_KEYS = [0, 0, 0, 0];
function netDelay() { // how many steps ahead each phone sends its keys: enough to cover the trip between the phones
  if (NET_Q.get('delay')) return Math.max(1, Math.min(30, Number(NET_Q.get('delay')) || 6));   // tests
  const one = (NET.rtt || 0.08) / 2;
  let D = Math.ceil((one + 0.035) / STEP) + 1;
  if (NET.link !== 'p2p') D = Math.max(D, 9);
  return Math.max(3, Math.min(24, D));
}
function netStartGame() {
  if (NET.role !== 'host' || NET.state !== 'ready') return;
  const o = { t: 'start', g: NET.g + 1, mode: NET.mode, city: NET.city, night: NET.night, kinds: [NET.kind, NET.other || 'reptil'], D: netDelay() };
  netSend(o, 'ctl');
  netBegin(o);
}
function netBegin(o) {
  NET.g = o.g;
  mode = o.mode === 'vs' ? 'vs' : 'coop'; cityNum = o.city | 0 || 2; nightStart = !!o.night;
  PL.kinds = [MON[o.kinds[0]] ? o.kinds[0] : 'reptil', MON[o.kinds[1]] ? o.kinds[1] : 'reptil'];
  monKind = PL.kinds[0]; PL.round = null;
  const D = Math.max(1, Math.min(30, o.D | 0));
  NET.L = { g: o.g, f: 0, D, inp: [new Map(), new Map()], gen: D - 1, have: D - 1, acked: D - 1, cur: [NO_KEYS, NO_KEYS], hash: new Map(), sendT: 0, n: 0 };
  NET.camAcc[0] = NET.camAcc[1] = 0; NET.remotePause = false; NET.stallT = 0; NET.desync = 0; NET.checks = 0;
  detOn(); try { reset(); } finally { detOff(); }   // the city's layout uses sin and cos too
  NET.rs = [seed, vseed];   // the game's random numbers belong to the steps both phones run (index.html step)
  NET.okT = netNow();
  scene = 'play'; NET.lock = true; UI.scr = 'main';
  sfx('roar', 0.5);
}
// before a step: the local keys that only touch this phone (pause, the calm camera), then whether both players' keys are in
function netLocal() {
  if (pressed('KeyP') || pressed('Escape')) { scene = 'pause'; netSend({ t: 'pause', on: true }, 'ctl'); return true; }
  if (pressed('KeyV')) toggleCalm();
  return false;
}
function netBeforeStep() {
  const L = NET.L, f = L.f, other = 1 - NET.me;
  const theirs = f < L.D ? NO_KEYS : L.inp[other].get(f);
  if (!theirs) return false;
  const mine = f < L.D ? NO_KEYS : L.inp[NET.me].get(f) || NO_KEYS;
  // this phone's keys now, for a step D ahead
  let m = 0, h = 0;
  NET_KEYS.forEach((c, i) => { if (down.has(c)) m |= 1 << i; if (hit.has(c)) h |= 1 << i; });
  const y = Math.round(NET.camAcc[0] * 10000), p = Math.round(NET.camAcc[1] * 10000);
  NET.camAcc[0] -= y / 10000; NET.camAcc[1] -= p / 10000;
  if (!L.inp[NET.me].has(f + L.D)) { L.inp[NET.me].set(f + L.D, [m, h, y, p]); L.gen = f + L.D; }   // once sent, a step's keys never change
  L.cur = NET.me === 0 ? [mine, theirs] : [theirs, mine];
  return true;
}
function netAfterStep() {
  const L = NET.L;
  L.f++; NET.okT = netNow();
  if (scene !== 'play' && scene !== 'pause') NET.lock = false;   // the round ended here, on the same step on both phones
  if (NET_Q.get('debug') && L.f % 30 === 0) { NET.parts = NET.parts || {}; NET.parts[L.f] = netParts(); if (L.f > 600) delete NET.parts[L.f - 600]; }
  if (L.f % 120 === 0) { const v = netHash(); const e = L.hash.get(L.f) || {}; e.a = v; L.hash.set(L.f, e); netSend({ t: 'h', g: L.g, k: L.f, v }, 'ctl'); checkHash(L.f); }
  const old = L.f - 2;
  L.inp[1 - NET.me].delete(old);
  for (const k of L.inp[NET.me].keys()) { if (k <= L.acked && k < L.f) L.inp[NET.me].delete(k); else break; }
  if (++L.n % (NET.link === 'p2p' ? 1 : 2) === 0) lockSend(true);
}
function lockSend(force) { // the keys the other may not have yet, all in one message, so a lost one costs nothing
  const L = NET.L; if (!L || L.gen <= L.acked) return;
  const t = netNow();
  if (!force && t - L.sendT < 0.045) return;
  L.sendT = t;
  const s = Math.max(L.acked + 1, L.gen - 90), d = [];
  for (let k = s; k <= L.gen; k++) d.push(L.inp[NET.me].get(k) || NO_KEYS);
  netSend({ t: 'in', g: L.g, s, d, a: L.have }, 'in');
}
function lockRecv(o) {
  const L = NET.L; if (!L || o.g !== L.g) return;
  const m = L.inp[1 - NET.me];
  for (let i = 0; i < o.d.length; i++) { const k = o.s + i; if (k > L.have && !m.has(k) && k >= L.f) m.set(k, o.d[i]); }
  while (m.has(L.have + 1) || L.have + 1 < L.f) L.have++;
  if (o.a > L.acked) L.acked = o.a;
}
function netKeys(i) { // players.js: player i's keys for this step, as the sets the game reads
  const [m, h] = NET.L.cur[i], d = new Set(), hh = new Set();
  NET_KEYS.forEach((c, k) => { if (m & (1 << k)) d.add(c); if (h & (1 << k)) hh.add(c); });
  return { d, h: hh };
}
function netCam(i) { // the camera turns this player made with a finger or the mouse, sent with its keys
  const c = NET.L.cur[i];
  if (c[2] || c[3]) { M.camT = state.t + 1.5; cam.yaw -= c[2] / 10000; cam.pitch = clamp(cam.pitch + c[3] / 10000, 0.12, 1.25); }
}
function camNudge(dy, dp) { // index.html and pads.js: a drag turns the camera; online it goes out with the keys
  if (NET.lock) { NET.camAcc[0] += dy; NET.camAcc[1] += dp; return; }
  cam.yaw -= dy; cam.pitch = Math.max(0.12, Math.min(1.25, cam.pitch + dp));
}
function netBehind() { const L = NET.L; return L ? L.have - L.f - L.D : 0; }
// a fingerprint of the round: both monsters, the points, the city, the random numbers
function netHash() {
  let h = 2166136261 | 0;
  const add = v => { h ^= Math.round(v * 64) | 0; h = Math.imul(h, 16777619); };
  for (const p of PL.list) { add(p.M.x); add(p.M.z); add(p.M.yaw); add(p.M.hp); add(p.M.rage); add(p.M.ray); }
  add(state.score); add(G.destroyed); add(state.t * 60); add(ARMY.soldiers.length); add(ARMY.tanks.length); add(ARMY.helis.length); add(burning.length); h ^= seed; h = Math.imul(h, 16777619); h ^= vseed; h = Math.imul(h, 16777619);
  return h >>> 0;
}
function hashRecv(o) { const L = NET.L; if (!L || o.g !== L.g) return; const e = L.hash.get(o.k) || {}; e.b = o.v; L.hash.set(o.k, e); checkHash(o.k); }
function checkHash(f) {
  const L = NET.L, e = L.hash.get(f);
  if (!e || e.a === undefined || e.b === undefined) return;
  NET.checks = (NET.checks || 0) + 1;
  if (e.a !== e.b && !NET.desync) { NET.desync = f; console.warn('aplasta-ciudad: los dos juegos se separaron en el paso', f); }
  L.hash.delete(f);
}
function netEnded() { NET.lock = false; }

// ---- the lobby and the menus (menu.js draws them) ---------------------------------------------------------------------------
function netToLobby() {
  NET.lock = false;
  scene = 'title';
  UI.from = [['main', null, 'net'], ['net', null, 'make']];
  UI.scr = 'lobby'; UI.pick = null; UI.key = '';
}
function netResume() { scene = 'play'; netSend({ t: 'pause', on: false }, 'ctl'); }
function netAgain() { if (NET.role === 'host') netStartGame(); else { netSend({ t: 'again' }, 'ctl'); showBanner('ESPERANDO A J1', 1.6, '#6ae8ff'); } }
function netLink() { return siteHere() + '?sala=' + NET.code; }
function netShare() {
  const url = netLink(), text = 'Juega conmigo en Aplasta Ciudad. Sala ' + NET.code;
  if (APP) { appShare({ title: 'Aplasta Ciudad', text, url }); return; }
  if (navigator.share) { navigator.share({ title: 'Aplasta Ciudad', text, url }).catch(() => {}); return; }
  const done = () => showBanner('LINK COPIADO: MÁNDASELO A TU AMIGO', 2.2, '#58e05a');
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, () => showBanner('EL CÓDIGO ES ' + NET.code, 2.6, '#ffd34a'));
  else showBanner('EL CÓDIGO ES ' + NET.code, 2.6, '#ffd34a');
}
function netKindStep(d) {
  NET.kind = MON_ORDER[(MON_ORDER.indexOf(NET.kind) + d + MON_ORDER.length) % MON_ORDER.length];
  sendLobby(); sfx('roar', 0.3);
}
function netModeStep() { if (NET.role !== 'host') return; NET.mode = NET.mode === 'vs' ? 'coop' : 'vs'; sendLobby(); }
function netCityStep(d) { if (NET.role !== 'host') return; NET.city = stepCityNum(NET.city, d); sendLobby(); }   // cities.js: by name, one after another
function netSkyStep() { if (NET.role !== 'host') return; NET.night = !NET.night; sendLobby(); }
const NET_MODE_NAME = { coop: 'JUNTOS', vs: 'VS' };
function netStatus() {
  const s = NET.state;
  if (s === 'waiting') return { t: 'ESPERANDO A TU AMIGO', c: COL.yellow, s: 'MÁNDALE EL LINK.' };
  if (s === 'looking') return { t: brokersUp() ? 'BUSCANDO LA SALA ' + NET.code : 'CONECTANDO…', c: COL.yellow, s: 'J1 TIENE QUE TENER LA SALA ABIERTA.' };
  if (s === 'nohost') return { t: 'NO ENCUENTRO LA SALA', c: COL.red, s: 'REVISA EL CÓDIGO ' + NET.code + ' O PÍDELE A J1 QUE LA ABRA. SIGO BUSCANDO.' };
  if (s === 'full') return { t: 'LA SALA ESTÁ LLENA', c: COL.red, s: 'YA HAY DOS JUGANDO EN ' + NET.code + '.' };
  if (s === 'closed') return { t: 'J1 CERRÓ LA SALA', c: COL.red, s: 'PÍDELE UN LINK NUEVO.' };
  if (s === 'linking') return { t: 'CONECTANDO CON TU AMIGO…', c: COL.yellow, s: '' };
  if (s === 'ready') return { t: '¡CONECTADOS!', c: COL.green, s: (NET.link === 'p2p' ? 'DIRECTO ENTRE LOS DOS' : 'POR EL SERVIDOR PÚBLICO') + (NET.rtt ? ' · ' + Math.round(NET.rtt * 1000) + ' MS' : '') };
  return { t: '', c: COL.white, s: '' };
}
function netItems(L, row, y) { // the lobby's rows (menu.js titleItems, UI.scr === 'lobby')
  const host = NET.role === 'host', ready = NET.state === 'ready';
  L.push({ t: 'text', label: 'SALA ' + NET.code + (host ? ' · TÚ ERES J1' : ' · TÚ ERES J2'), x: LX, y, w: LW, h: 10 }); y += 12;
  if (host && ready) { L.push({ id: 'go', t: 'big', label: 'JUGAR', x: LX, y, w: LW, h: 26, act: netStartGame }); y += 31; }
  if (host) y = row(L, y, 'invite', 'INVITAR', 'COMPARTIR', netShare);
  y = row(L, y, 'nmode', 'MODO', NET_MODE_NAME[NET.mode], host ? netModeStep : null, host ? netModeStep : null);
  y = row(L, y, 'nkind', 'TU MONSTRUO', MON[NET.kind].tag, () => netKindStep(1), netKindStep);
  if (host) { y = row(L, y, 'ncity', 'CIUDAD', cityShort(NET.city), () => netCityStep(1), netCityStep); y = row(L, y, 'nsky', 'CIELO', NET.night ? 'NOCHE' : 'ATARDECER', netSkyStep, netSkyStep); }
  else if (ready) { L.push({ t: 'text', label: 'J1 ELIGE CIUDAD Y EMPIEZA', x: LX, y: y + 2, w: LW, h: 10 }); y += 14; }
  row(L, y + 2, 'leave', 'SALIR DE LA SALA', '', () => { goBack(); });
  return L;
}
function netIntroItems(L, row, y) { // the screen before a room (UI.scr === 'net')
  L.push({ t: 'text', label: '2 JUGADORES', x: LX, y, w: LW, h: 10 }); y += 12;
  L.push({ id: 'make', t: 'big', label: 'CREAR SALA', x: LX, y, w: LW, h: 26, act: () => { netHost(); openScr('lobby'); } }); y += 31;
  y = row(L, y, 'joincode', 'UNIRME CON CÓDIGO', '', netAskCode, null, { more: true });
  row(L, y + 2, 'back', 'VOLVER', '', goBack);
  return L;
}
function drawNetRight(g, x, y, w, h) {
  if (UI.scr === 'net') {
    textFx(g, 'SALA EN LÍNEA', x + 6, y + 4, FX.gold, { scale: 2 });
    let yy = y + 24;
    for (const s of ['CREA UNA SALA Y MANDA EL LINK.', 'O ENTRA CON EL CÓDIGO DE TU AMIGO.'])
      for (const l of wrap5(s, w - 12)) { text5(g, l, x + 6, yy, COL.white); yy += 9; }
    return;
  }
  const st = netStatus();
  text5(g, st.t, x + 6, y + 6, st.c);
  let yy = y + 16;
  for (const l of wrap5(st.s, w - 12)) { text5(g, l, x + 6, yy, COL.gray); yy += 9; }
  textFx(g, 'SALA ' + NET.code, x + w / 2, y + 36, FX.gold, { scale: 2, align: 'center' });
  g.fillStyle = 'rgba(255,170,90,0.25)'; g.fillRect(x + 6, y + 63, w - 12, 1);
  const kinds = NET.role === 'host' ? [NET.kind, NET.other] : [NET.other, NET.kind];
  const cw = Math.floor((w - 12) / 2), my = y + 67, ph = 58;
  for (let i = 0; i < 2; i++) {
    const cx = x + 4 + i * (cw + 4), k = kinds[i], mine = i === NET.me;
    g.clearRect(cx, my, cw, ph);
    g.strokeStyle = PCOL[i]; g.lineWidth = 1; g.strokeRect(cx - 0.5, my - 0.5, cw + 1, ph + 1);
    if (k && MON[k]) withMon(k, () => drawMonsterPreview(cx, my, cw, ph));
    else text5(g, '?', cx + cw / 2, my + ph / 2 - 3, COL.gray, { align: 'center' });
    text5(g, 'J' + (i + 1) + (mine ? ' · TÚ' : ' · TU AMIGO'), cx + 2, my + ph + 5, PCOL[i]);
    text5(g, k && MON[k] ? MON[k].tag : 'ESPERANDO…', cx + 2, my + ph + 15, k ? COL.white : COL.gray);
  }
  text5(g, NET.mode === 'vs' ? 'GANA QUIEN GANE 2 RONDAS' : 'JUNTOS CONTRA LA CIUDAD', x + w / 2, y + h - 12, COL.gray, { align: 'center' });
}
// typing a room's code (or pasting the whole link): a small form over the picture
function netAskCode() {
  if (document.getElementById('netask')) return;
  const box = document.createElement('div'); box.id = 'netask';
  box.innerHTML = '<form><label for="netcode">CÓDIGO DE LA SALA</label><input id="netcode" maxlength="80" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABCDE">' +
    '<div class="b"><button type="submit">ENTRAR</button><button type="button" class="no">CANCELAR</button></div></form>';
  document.body.appendChild(box);
  const inp = box.querySelector('input'), form = box.querySelector('form');
  const close = () => { box.remove(); down.clear(); hit.clear(); };
  for (const ev of ['keydown', 'keyup']) box.addEventListener(ev, e => { e.stopPropagation(); if (ev === 'keydown' && e.key === 'Escape') close(); });
  box.querySelector('.no').addEventListener('click', close);
  form.addEventListener('submit', e => {
    e.preventDefault();
    const code = codeFrom(inp.value);
    if (!code) { inp.value = ''; inp.placeholder = '5 LETRAS O NÚMEROS'; return; }
    close(); netJoin(code); openScr('lobby');
  });
  setTimeout(() => inp.focus(), 30);
}
function codeFrom(s) {
  s = String(s || '').toUpperCase();
  const m = s.match(/SALA=([A-Z0-9]{5})/);
  if (m) return m[1];
  const c = s.replace(/[^A-Z0-9]/g, '');
  return c.length === 5 ? c : '';
}
const NET_CSS = `
#netask { position: fixed; inset: 0; z-index: 20; display: flex; align-items: center; justify-content: center; background: rgba(10,4,16,0.55); }
#netask form { background: #1a0c28; border: 2px solid #05020a; box-shadow: inset 0 2px 0 rgba(255,170,90,0.5), 0 6px 30px rgba(0,0,0,0.5); border-radius: 12px; padding: 18px; width: min(320px, 86vw);
  font: 700 15px/1.2 ui-monospace, "SF Mono", Menlo, Consolas, monospace; color: #ffd34a; display: flex; flex-direction: column; gap: 12px; }
#netask input { font: 700 26px/1 ui-monospace, Menlo, monospace; letter-spacing: 0.25em; text-transform: uppercase; text-align: center; padding: 10px; border-radius: 8px; border: 2px solid #05020a; background: #f6efe0; color: #33261c; }
#netask .b { display: flex; gap: 8px; }
#netask button { flex: 1; min-height: 46px; font: inherit; border-radius: 10px; border: 2px solid #05020a; background: rgba(150,40,20,0.95); color: #ffd34a; }
#netask button.no { background: rgba(26,12,40,0.9); color: #fff; }
body.paint #netask { background: rgba(70,45,25,0.35); }
body.paint #netask form { background: #f6efe0; color: #6e3a08; border: 1.5px solid rgba(51,38,28,0.75); box-shadow: 0 2px 0 rgba(51,38,28,0.35), 0 10px 30px rgba(70,45,25,0.35); font-family: "Patrick Hand", "Comic Sans MS", cursive; font-size: 20px; }
body.paint #netask input { font-family: "Patrick Hand", "Comic Sans MS", cursive; border: 1.5px solid rgba(51,38,28,0.75); background: #fffaf0; }
body.paint #netask button { font-family: "Patrick Hand", "Comic Sans MS", cursive; background: rgba(236,206,160,0.96); color: #6e3a08; border: 1.5px solid rgba(51,38,28,0.75); }
body.paint #netask button.no { background: rgba(246,239,224,0.94); color: #33261c; }`;
(() => { const st = document.createElement('style'); st.textContent = NET_CSS; document.head.appendChild(st); })();

// ---- drawing a round online: only this phone's player, on the whole screen ------------------------------------------------
function ownP() { return PL.list[NET.me] || PL.list[0]; }
function renderNet() {
  if (!renderer) return;
  syncBlocks(); syncDebris(); syncArmy(); syncProps(); syncStreet();
  collectSprites(); challengeSprites();
  const given = [];
  for (const p of PL.list) {
    swapIn(p);
    monster.root.visible = true;
    poseMonster(); drawBeam();
    if (p.idx !== NET.me) { const c = p.idx ? [0.4, 0.9, 1.0] : [1.0, 0.85, 0.3], bob = Math.sin(uiT * 4) * 0.4; fxNow('glow', M.x, M.y + 21 + bob, M.z, 1.6, c[0], c[1], c[2], 1, 1.3); fxNow('glow', M.x, M.y + 19.6 + bob, M.z, 0.8, c[0], c[1], c[2], 1, 1.1); }
    if (M.breathing && !M.charging) { const q = M.mouth, c = modsLight(MK()); given.push([q[0], q[1], q[2], 15, c[0], c[1], c[2]]); }
    swapOut(p);
  }
  drawPuddles(); drawLamps();
  armyLights(given); bossLights(given); puddleLights(given);
  uploadLights(given);
  syncParticles();
  SHARED.uTime.value = uiT;
  const me = ownP();
  swapIn(me);
  placeCamera();
  renderShadows(worldScene, cam.look);
  styleBegin();
  if (typeof cityCut === 'function') cityCut(true, M);
  renderer.render(worldScene, camera);
  if (typeof cityCut === 'function') cityCut(false);
  styleEnd(camera);
  swapOut(me);
  swapIn(PL.list[0]); swapOut(PL.list[0]);
}
function drawHudNet() {
  const g = hud, st = state, vs = PL.mode === 'vs', me = ownP(), oth = PL.list[1 - NET.me];
  if (!me || !oth) return;
  const bars = (p, px, py, w, big) => {
    const m = p.M, K = MON[p.kind], mh = tune.monsterHp * K.hp, hf = m.hp / mh;
    panel5(g, px, py, w + 6, big ? 34 : 22);
    text5(g, (p.idx === NET.me ? 'TÚ · ' : 'TU AMIGO · ') + K.tag, px + 3, py + 3, PCOL[p.idx]);
    bar5(g, px + 3, py + 12, w, big ? 6 : 5, hf, hf > 0.5 ? COL.green : hf > 0.25 ? COL.yellow : COL.red);
    if (big) {
      bar5(g, px + 3, py + 20, w / 2 - 2, 4, m.rage / 100, COL.orange);
      bar5(g, px + w / 2 + 1, py + 20, w / 2 - 2, 4, m.ray / 100, m.ray >= 100 && Math.floor(uiT * 5) % 2 ? '#ffffff' : K.beamHex);
    }
  };
  bars(me, 3, 3, 104, true);
  bars(oth, RW - 3 - 86 - 6, 3, 86, false);
  if (vs) { const a = vsTag(me.M), b = vsTag(oth.M); if (a) text5(g, a, 112, 6, COL.yellow); if (b) text5(g, b, RW - 5, 28, COL.yellow, { align: 'right' }); }
  rivalArrow(g, me, oth, 0, RW);
  if (me.M.dead && !vs) text5(g, 'VUELVES EN ' + Math.max(0, Math.ceil(6 - me.M.deadT)), RW / 2, 100, PCOL[me.idx], { align: 'center', scale: 1 });
  if (oth.M.dead && !vs) text5(g, 'TU AMIGO VUELVE EN ' + Math.max(0, Math.ceil(6 - oth.M.deadT)), RW / 2, 112, PCOL[oth.idx], { align: 'center' });
  const hurt = me.M.hurtFx || 0;
  if (hurt > 0) { g.fillStyle = 'rgba(255,30,10,' + clamp(hurt * 1.6, 0, 0.5).toFixed(2) + ')'; g.fillRect(-SAFE_L, 0, VIEWW, 3); g.fillRect(-SAFE_L, RH - 3, VIEWW, 3); g.fillRect(-SAFE_L, 0, 3, RH); g.fillRect(VIEWW - SAFE_L - 3, 0, 3, RH); me.M.hurtFx = Math.max(0, hurt - STEP); }
  const w = RW / 2;
  if (vs) {
    const R = PL.round;
    panel5(g, w - 34, 2, 68, 30);
    textFx(g, R.endT ? 'K.O.' : fmtTime(Math.max(0, VS_ROUND - R.t)), w, 5, R.endT ? FX.red : FX.white, { scale: 2, align: 'center' });
    for (let i = 0; i < 2; i++) for (let k = 0; k < 2; k++) { g.fillStyle = k < R.wins[i] ? PCOL[i] : 'rgba(255,255,255,0.2)'; g.fillRect(w + (i ? 6 + k * 8 : -12 - k * 8), 23, 6, 5); }
    text5(g, 'RONDA ' + R.n, w, 36, COL.gray, { align: 'center' });
  } else {
    panel5(g, w - 46, 2, 92, 20);
    const left = Math.max(0, tune.roundTime - st.t);
    text5(g, fmtTime(left) + '  ' + Math.floor(st.city) + '%', w, 5, left < 30 && Math.floor(uiT * 4) % 2 ? COL.red : COL.white, { align: 'center' });
    bar5(g, w - 40, 13, 80, 5, st.city / 100, '#e0e0ff', '#222');
    text5(g, String(st.score), w, RH - 24, COL.yellow, { align: 'center' });
  }
  drawVsMsg(g);
  if (HX.banner) {
    const b = HX.banner, a = clamp(b.t / 0.4, 0, 1);
    g.globalAlpha = a; box5(g, 0, 60, RW, 16, veil(0.66)); text5(g, b.text, RW / 2, 65, b.color, { align: 'center' }); g.globalAlpha = 1;
  }
  if (NET.lock && scene === 'play' && netNow() - NET.okT > 0.35) {
    box5(g, 0, 138, RW, 18, veil(0.72));
    text5(g, NET.remotePause ? 'TU AMIGO PAUSÓ EL JUEGO' : 'ESPERANDO A TU AMIGO…', RW / 2, 144, COL.yellow, { align: 'center' });
  }
  if (NET_Q.get('debug')) text5(g, 'P' + NET.L.f + ' D' + NET.L.D + ' ' + NET.link + ' ' + Math.round(NET.rtt * 1000) + 'MS' + (NET.desync ? ' DESYNC ' + NET.desync : ''), 4, RH - 10, NET.desync ? COL.red : COL.gray);
}
// the pause and the end online: no restart of only this phone's copy (the two would drift apart)
function netPauseItems(L, row, y) {
  L.push({ id: 'go', t: 'big', label: 'SEGUIR', x: LX, y: PY + 2, w: LW, h: 26, act: netResume });
  y = PY + 33;
  y = soundRows(L, y);
  y = row(L, y, 'calm', 'CÁMARA', calm ? 'TRANQUILA' : 'CON TEMBLOR', () => { calm = !calm; }, () => { calm = !calm; });
  y = row(L, y, 'lobby', 'VOLVER A LA SALA', '', () => { netSend({ t: 'pause', on: false }, 'ctl'); netSend({ t: 'bye_round' }, 'ctl'); netToLobby(); });
  row(L, y, 'leave', 'SALIR DE LA SALA', '', () => { netLeave(); toTitle(); });
  return L;
}
function netEndItems() {
  return btnRow([['again', 'OTRA VEZ', netAgain], ['lobby', 'A LA SALA', netToLobby], ['leave', 'SALIR', () => { netLeave(); toTitle(); }]], 176);
}

// ---- opening the game from a room's link ----------------------------------------------------------------------------------------
function netBoot() {
  const code = codeFrom('SALA=' + (NET_Q.get('sala') || ''));
  if (!code) return;
  try { history.replaceState(null, '', location.pathname); } catch (e) { /* keep the address */ }
  scene = 'title';
  netJoin(code);
  UI.from = [['main', null, 'net'], ['net', null, 'joincode']];
  UI.scr = 'lobby'; UI.key = '';
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && NET.on) { for (const b of NET.brokers) b.kick(); NET.lastHeard = Math.max(NET.lastHeard, netNow() - 4); } });   // a phone back from sharing the link
addEventListener('pagehide', () => { if (NET.on) { try { netSend({ t: 'bye' }, 'ctl'); } catch (e) { /* gone */ } } });
// tests (?debug=1): the parts of the fingerprint, to find where two copies part ways
function netParts() {
  const r = v => Math.round(v * 1e6) / 1e6, sum = (a, f) => r(a.reduce((s, x) => s + f(x), 0));
  const o = { seed, vseed, t: r(state.t), score: state.score, destroyed: G.destroyed, freeze: G.freeze, shake: r(G.shake) };
  PL.list.forEach((p, i) => { const m = p.M; o['m' + i] = [m.x, m.z, m.y, m.yaw, m.hp, m.rage, m.ray, m.act, m.actT, m.speed, m.vx, m.vz].map(v => typeof v === 'number' ? r(v) : v); o['c' + i] = [p.cam.yaw, p.cam.pitch, p.cam.tx, p.cam.tz].map(r); });
  o.sold = [ARMY.soldiers.length, sum(ARMY.soldiers, s => s.x + s.z)]; o.tanks = [ARMY.tanks.length, sum(ARMY.tanks, s => s.x + s.z)]; o.helis = [ARMY.helis.length, sum(ARMY.helis, s => s.x + s.z)];
  o.shots = [ARMY.bullets.length, ARMY.shells.length, ARMY.rockets.length];
  o.street = [ST.items.length, sum(ST.items, s => (s.x || 0) + (s.z || 0)), ST.movers.length, sum(ST.movers, s => (s.x || 0) + (s.z || 0))];
  o.pud = PUD.length; o.lamps = LAMPS.list.filter(l => l.on !== false && !l.broken).length; o.burn = burning.length;
  o.blocks = CITY.buildings.reduce((s, b) => s + b.alive, 0);
  o.alert = [ALERT.lvl, JETS.list.length];
  return o;
}
// tests (?debug=2): which code took each random number of the last steps, to find a step that differs
if (NET_Q.get('debug') === '2') {
  const real = vrng;
  NET.trace = new Map();
  vrng = function () { // eslint-disable-line no-global-assign
    if (NET.lock && NET.tr) { const st = new Error().stack.split('\n').slice(2, 6).map(l => l.trim().split(' ')[1]).filter(n => n && !/^(vrand|vspread)$/.test(n)); NET.tr.push(st[0] + '<' + (st[1] || '')); }
    return real();
  };
}
