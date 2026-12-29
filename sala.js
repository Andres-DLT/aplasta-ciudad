'use strict';
// A room for one TV and several phones: the TV is the hub, each phone talks only to the TV.
// Used by tele.js (the game on the TV) and c/index.html (a phone as the controller).
//
// Like the online mode (net.js): both sides meet on the game's server (servidor.js), on a channel named after the room's
// code, and set up a direct WebRTC data channel between the TV and each phone. If the direct channel can't open, or goes
// quiet, the messages go through the server. No account.

const SALA_V = 1;   // the version of these messages: a phone and a TV with different ones say so instead of misreading each other
// the keys a phone holds and presses, one bit each in its messages to the TV (c/index.html sends them, tele.js reads them)
const TELE_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyJ', 'Space', 'KeyK', 'KeyL', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter', 'Escape', 'KeyP'];
function salaNow() { return performance.now() / 1000; }

function salaOpen(opt) {
  const S = {
    role: opt.role, code: opt.code, id: opt.id || netRand(10), pipes: null, peers: new Map(), seen: new Set(), seenQ: [], n: 0,
    tv: '', tvHeard: 0, holaT: -9, closed: false, pump: 0,
  };
  const tv = S.role === 'tv';
  const sig = (o, n) => {
    if (!S.pipes) return false;
    const p = o.t !== 'sdp' && o.t !== 'ice' && S.peers.get(o.to), all = !!p && both(p);
    if (all && lost(p)) o.sin = 1;
    o.f = S.id; o.n = n || ++S.n;
    return S.pipes.send(JSON.stringify(o), o.to, all);
  };
  S.up = () => !!S.pipes && S.pipes.up();
  const open = dc => dc && dc.readyState === 'open';
  function peer(id) {
    let p = S.peers.get(id);
    if (!p) { p = { id, pc: null, dc: null, link: '', heard: salaNow(), openT: 0, dirT: -99, deafT: -99, relT: 0, sinT: -99, linkT: 0, ice: [] }; S.peers.set(id, p); }
    return p;
  }
  // the direct channel can say it is open and carry nothing: quiet for a moment, everything goes both ways, marked deaf ("I
  // can't hear you directly") so the other side does the same (net.js does it too)
  const quiet = p => salaNow() - p.dirT > 2.5, direct = p => open(p.dc) && (!quiet(p) && salaNow() - p.deafT > 3 || !S.up());
  // our server can go quiet as well: with nothing from the other on it for a moment, what goes through it goes on the reserve
  // too, marked sin, and the other side does the same. Never the addresses (net.js does it too)
  const lost = p => !direct(p) && Math.min(S.pipes.quiet(p.id) / 1000, salaNow() - p.relT) > 2.5, both = p => lost(p) || salaNow() - p.sinT < 3;
  S.link = id => { const p = S.peers.get(id || S.tv); return p ? (direct(p) ? 'p2p' : open(p.dc) ? 'relay' : p.link) : ''; };
  S.send = (to, o) => { // the direct channel when it is open, the server otherwise
    if (S.closed || !to) return;
    const p = S.peers.get(to), only = p && direct(p); let n = 0;
    if (p && !only && quiet(p)) o.deaf = 1;
    if (p && open(p.dc)) { if (!only) o.n = n = ++S.n; try { o.f = S.id; p.dc.send(JSON.stringify(o)); if (only) return; } catch (e) { /* fall back */ } }
    o.to = to; sig(o, n);
  };
  S.all = o => { for (const id of S.peers.keys()) S.send(id, Object.assign({}, o)); };
  function drop(p) { try { if (p.dc) p.dc.close(); if (p.pc) p.pc.close(); } catch (e) { /* gone */ } p.pc = p.dc = null; p.ice = []; p.dirT = p.deafT = p.sinT = -99; }
  function makePc(p) {
    drop(p);
    if (typeof RTCPeerConnection === 'undefined' || NET_Q.get('p2p') === '0') return null;
    const pc = new RTCPeerConnection({ iceServers: NET_ICE });
    p.pc = pc;
    pc.onicecandidate = e => { if (e.candidate && p.pc === pc) sig({ t: 'ice', to: p.id, c: e.candidate.toJSON() }); };
    pc.onconnectionstatechange = () => { if (p.pc === pc && (pc.connectionState === 'failed' || pc.connectionState === 'closed')) p.link = 'relay'; };
    const hook = dc => {
      p.dc = dc;
      dc.onmessage = e => { try { const o = JSON.parse(e.data); if (o && o.f === p.id) { p.dirT = salaNow(); if (!seenBefore(o)) recv(o); } } catch (er) { /* not ours */ } };
      dc.onopen = () => { p.openT = p.dirT = salaNow(); p.link = 'p2p'; };
      dc.onclose = () => { if (p.pc === pc) p.link = 'relay'; };
    };
    pc.ondatachannel = e => hook(e.channel);
    pc._hook = hook;
    return pc;
  }
  async function offer(p) {
    const pc = makePc(p); if (!pc) return;
    pc._hook(pc.createDataChannel('r', { ordered: true }));
    try { await pc.setLocalDescription(await pc.createOffer()); if (p.pc === pc) sig({ t: 'sdp', to: p.id, d: pc.localDescription.toJSON() }); } catch (e) { /* stays on the server */ }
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
    } catch (e) { /* stays on the server */ }
  }
  async function onIce(p, c) {
    if (!p.pc) return;
    if (!p.pc.remoteDescription) { p.ice.push(c); return; }
    try { await p.pc.addIceCandidate(c); } catch (e) { /* skip */ }
  }
  function onServer(s, pipe) {
    const o = JSON.parse(s);
    if (!o || !o.f || o.f === S.id) return;
    if (!o.to || o.to === S.id) S.pipes.hear(o.f, pipe);
    const p = o.to === S.id && S.peers.get(o.f);
    if (p && o.sin) p.sinT = salaNow();
    if (p && o.deaf && salaNow() - p.openT > 3) p.deafT = salaNow();
    if (seenBefore(o) || o.to && o.to !== S.id) return;
    recv(o);
  }
  function seenBefore(o) { // a message can come more than one way: the first counts
    if (!o.n) return false;
    const k = o.f + ':' + o.n;
    if (S.seen.has(k)) return true;
    S.seen.add(k); S.seenQ.push(k); if (S.seenQ.length > 900) S.seen.delete(S.seenQ.shift());
    return false;
  }
  function recv(o) {
    if (S.closed) return;
    const t = o.t, f = o.f;
    if (tv) {
      if (t === 'hola') { // a phone with no link to us (new, reloaded, or it lost us): set one up, once a second at most
        if ((o.v || 1) !== SALA_V) { sig({ t: 'hey', to: f, v: SALA_V }); return; }
        const known = S.peers.has(f), p = peer(f);
        p.heard = salaNow();
        sig({ t: 'hey', to: f, v: SALA_V });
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
    if (t === 'hey' && (o.v || 1) !== SALA_V) { if (o.to === S.id && !S.tv) opt.onPeer && opt.onPeer(f, (o.v || 1) > SALA_V ? 'old' : 'new'); return; }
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
    let quietOne = false; for (const p of S.peers.values()) { if (direct(p)) p.relT = t; else if (both(p)) quietOne = true; }
    S.pipes.check(tv ? !S.peers.size : !S.tv, quietOne);
    if (tv) {
      for (const p of [...S.peers.values()]) {
        if (t - p.heard > 8) { drop(p); S.peers.delete(p.id); opt.onPeer && opt.onPeer(p.id, 'gone'); continue; }
        if (!p.link && p.linkT && t - p.linkT > 7) p.link = 'relay';   // the direct channel never opened: the server carries it
        if (t - (p.kaT || 0) > 1) { p.kaT = t; S.send(p.id, { t: 'ka' }); }
      }
      return;
    }
    if (S.tv && t - S.tvHeard > 6) { const p = S.peers.get(S.tv); if (p) drop(p); S.peers.delete(S.tv); S.tv = ''; opt.onPeer && opt.onPeer('', 'lost'); }
    if (!S.tv) { if (S.up() && t - S.holaT > 1.5) { S.holaT = t; sig(Object.assign({ t: 'hola', v: SALA_V }, opt.hello ? opt.hello() : {})); } return; }
    const p = S.peers.get(S.tv);
    if (p && !open(p.dc) && p.linkT && t - p.linkT > 7) p.link = 'relay';
    if (t - (S.kaT || 0) > 1) { S.kaT = t; S.send(S.tv, { t: 'ka' }); }
  }
  S.close = () => {
    if (S.closed) return;
    if (tv) { for (const id of S.peers.keys()) S.send(id, { t: 'cerrada' }); sig({ t: 'cerrada' }); }
    else if (S.tv) S.send(S.tv, { t: 'bye' });
    S.closed = true; clearInterval(S.pump);
    setTimeout(() => { for (const p of S.peers.values()) drop(p); S.pipes.close(); }, 200);
  };
  S.kick = () => S.pipes.kick();   // back from another app: reconnect at once
  S.pipes = roomPipes('tele', S.code, onServer, () => { if (!tv && S.up() && !S.tv) S.holaT = -9; });
  S.pump = setInterval(tick, 100);
  return S;
}
