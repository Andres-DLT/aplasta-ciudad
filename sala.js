'use strict';
// A room for one TV and several phones: the TV is the hub, each phone talks only to the TV.
// Used by tele.js (the game on the TV) and c/index.html (a phone as the controller).
//
// Like the online mode (net.js, whose small MQTT client this reuses): both sides meet on two free public MQTT brokers,
// on a topic named after the room's code, and set up a direct WebRTC data channel between the TV and each phone. If the
// direct channel can't open, the messages keep going through the brokers. No server of our own, no account.

const SALA_TOPIC = 'aplasta-ciudad/tele1/';
// the keys a phone holds and presses, one bit each in its messages to the TV (c/index.html sends them, tele.js reads them)
const TELE_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyJ', 'Space', 'KeyK', 'KeyL', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter', 'Escape', 'KeyP'];
function salaNow() { return performance.now() / 1000; }

function salaOpen(opt) {
  const S = {
    role: opt.role, code: opt.code, id: opt.id || netRand(10), brokers: [], peers: new Map(), seen: new Set(), seenQ: [], n: 0,
    tv: '', tvHeard: 0, holaT: -9, closed: false, pump: 0,
  };
  const tv = S.role === 'tv';
  const sig = o => { o.f = S.id; o.n = ++S.n; const s = JSON.stringify(o); let ok = false; for (const b of S.brokers) ok = b.send(s) || ok; return ok; };
  S.up = () => S.brokers.some(b => b.up);
  const open = dc => dc && dc.readyState === 'open';
  function peer(id) {
    let p = S.peers.get(id);
    if (!p) { p = { id, pc: null, dc: null, link: '', heard: salaNow(), linkT: 0, ice: [] }; S.peers.set(id, p); }
    return p;
  }
  S.link = id => { const p = S.peers.get(id || S.tv); return p ? (open(p.dc) ? 'p2p' : p.link) : ''; };
  S.send = (to, o) => { // the direct channel when it is open, the brokers otherwise
    if (S.closed || !to) return;
    const p = S.peers.get(to);
    if (p && open(p.dc)) { try { o.f = S.id; p.dc.send(JSON.stringify(o)); return; } catch (e) { /* fall back */ } }
    o.to = to; sig(o);
  };
  S.all = o => { for (const id of S.peers.keys()) S.send(id, Object.assign({}, o)); };
  function drop(p) { try { if (p.dc) p.dc.close(); if (p.pc) p.pc.close(); } catch (e) { /* gone */ } p.pc = p.dc = null; p.ice = []; }
  function makePc(p) {
    drop(p);
    if (typeof RTCPeerConnection === 'undefined' || NET_Q.get('p2p') === '0') return null;
    const pc = new RTCPeerConnection({ iceServers: NET_ICE });
    p.pc = pc;
    pc.onicecandidate = e => { if (e.candidate && p.pc === pc) sig({ t: 'ice', to: p.id, c: e.candidate.toJSON() }); };
    pc.onconnectionstatechange = () => { if (p.pc === pc && (pc.connectionState === 'failed' || pc.connectionState === 'closed')) p.link = 'relay'; };
    const hook = dc => {
      p.dc = dc;
      dc.onmessage = e => { try { const o = JSON.parse(e.data); if (o && o.f === p.id) recv(o); } catch (er) { /* not ours */ } };
      dc.onopen = () => { p.link = 'p2p'; };
      dc.onclose = () => { if (p.pc === pc) p.link = 'relay'; };
    };
    pc.ondatachannel = e => hook(e.channel);
    pc._hook = hook;
    return pc;
  }
  async function offer(p) {
    const pc = makePc(p); if (!pc) return;
    pc._hook(pc.createDataChannel('r', { ordered: true }));
    try { await pc.setLocalDescription(await pc.createOffer()); if (p.pc === pc) sig({ t: 'sdp', to: p.id, d: pc.localDescription.toJSON() }); } catch (e) { /* stays on the brokers */ }
  }
  async function onSdp(p, d) {
    try {
      let pc = p.pc;
      if (d.type === 'offer') pc = makePc(p);
      if (!pc) return;
      await pc.setRemoteDescription(d);
      for (const c of p.ice) { try { await pc.addIceCandidate(c); } catch (e) { /* skip */ } }
      p.ice = [];
      if (d.type === 'offer') { await pc.setLocalDescription(await pc.createAnswer()); sig({ t: 'sdp', to: p.id, d: pc.localDescription.toJSON() }); }
    } catch (e) { /* stays on the brokers */ }
  }
  async function onIce(p, c) {
    if (!p.pc) return;
    if (!p.pc.remoteDescription) { p.ice.push(c); return; }
    try { await p.pc.addIceCandidate(c); } catch (e) { /* skip */ }
  }
  function onBroker(s) {
    const o = JSON.parse(s);
    if (!o || !o.f || o.f === S.id) return;
    const k = o.f + ':' + o.n;
    if (S.seen.has(k)) return;
    S.seen.add(k); S.seenQ.push(k); if (S.seenQ.length > 900) S.seen.delete(S.seenQ.shift());
    if (o.to && o.to !== S.id) return;
    recv(o);
  }
  function recv(o) {
    if (S.closed) return;
    const t = o.t, f = o.f;
    if (tv) {
      if (t === 'hola') { // a phone with no link to us (new, reloaded, or it lost us): set one up, once a second at most
        const known = S.peers.has(f), p = peer(f);
        p.heard = salaNow();
        sig({ t: 'hey', to: f });
        if (!known || salaNow() - p.linkT > 1) { p.linkT = salaNow(); p.link = ''; offer(p); }
        opt.onMsg(f, o);
        return;
      }
      const p = S.peers.get(f); if (!p) return;
      p.heard = salaNow();
      if (t === 'sdp') { onSdp(p, o.d); return; }
      if (t === 'ice') { onIce(p, o.c); return; }
      if (t === 'ka') return;
      if (t === 'bye') { drop(p); S.peers.delete(f); opt.onPeer && opt.onPeer(f, 'gone'); return; }
      opt.onMsg(f, o);
      return;
    }
    // a phone: only the TV it found
    if (!S.tv && o.to === S.id) { // the TV answered us (its hello, or its offer if that came in first)
      S.tv = f; const p = peer(f); p.linkT = salaNow(); p.link = ''; S.tvHeard = salaNow();
      opt.onPeer && opt.onPeer(f, 'found');
    }
    if (t === 'hey') { if (f === S.tv) S.tvHeard = salaNow(); return; }
    if (!S.tv || f !== S.tv) return;
    const p = peer(f); S.tvHeard = salaNow();
    if (t === 'sdp') { if (o.d && o.d.type === 'offer') { p.linkT = salaNow(); p.link = ''; } onSdp(p, o.d); return; }
    if (t === 'ice') { onIce(p, o.c); return; }
    if (t === 'ka') return;
    opt.onMsg(f, o);
  }
  function tick() { // every 100 ms: say hello until the TV answers, keep the links alive, notice who is gone
    if (S.closed) return;
    const t = salaNow();
    if (tv) {
      for (const p of [...S.peers.values()]) {
        if (t - p.heard > 8) { drop(p); S.peers.delete(p.id); opt.onPeer && opt.onPeer(p.id, 'gone'); continue; }
        if (!p.link && p.linkT && t - p.linkT > 7) p.link = 'relay';   // the direct channel never opened: the brokers carry it
        if (t - (p.kaT || 0) > 1) { p.kaT = t; S.send(p.id, { t: 'ka' }); }
      }
      return;
    }
    if (S.tv && t - S.tvHeard > 6) { const p = S.peers.get(S.tv); if (p) drop(p); S.peers.delete(S.tv); S.tv = ''; opt.onPeer && opt.onPeer('', 'lost'); }
    if (!S.tv) { if (S.up() && t - S.holaT > 1.5) { S.holaT = t; sig(Object.assign({ t: 'hola' }, opt.hello ? opt.hello() : {})); } return; }
    const p = S.peers.get(S.tv);
    if (p && !open(p.dc) && p.linkT && t - p.linkT > 7) p.link = 'relay';
    if (t - (S.kaT || 0) > 1) { S.kaT = t; S.send(S.tv, { t: 'ka' }); }
  }
  S.close = () => {
    if (S.closed) return;
    if (tv) { for (const id of S.peers.keys()) S.send(id, { t: 'cerrada' }); sig({ t: 'cerrada' }); }
    else if (S.tv) S.send(S.tv, { t: 'bye' });
    S.closed = true; clearInterval(S.pump);
    setTimeout(() => { for (const p of S.peers.values()) drop(p); for (const b of S.brokers) b.close(); S.brokers = []; }, 200);
  };
  S.kick = () => { for (const b of S.brokers) b.kick(); };   // back from another app: reconnect at once
  S.brokers = NET_BROKERS.map(u => mqttConn(u, SALA_TOPIC + S.code, onBroker, () => { if (!tv && S.up() && !S.tv) S.holaT = -9; }));
  S.pump = setInterval(tick, 100);
  return S;
}
