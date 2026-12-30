'use strict';
// Online play for two, each on their own phone: "EN LÍNEA". One creates a room and shares its link or its code;
// the other opens the link (or types the code) and both play together (one city, or the campaign) or against each other (VS).
//
// How two phones find each other:
// - Both connect to the game's server (servidor.js) and talk on a channel named after the room's code. That is only to meet.
// - Through it they set up a direct WebRTC data channel between the two phones (STUN finds each one's address).
// - If the direct channel can't open (some mobile networks block it), or goes quiet halfway (a phone that changes from
//   Wi-Fi to mobile data), the game's messages go through the server instead: a little slower, but it plays. The direct
//   channel is tried again now and then.
// - If one phone goes silent (a call, another app, no signal), the round waits for it and goes on where it was (netWait).
// - Both must run the same round (NET_V): with an older or newer game on the other side, each one is told who has to update.
//
// How the round stays the same on both phones: each phone runs the whole two-player game (players.js) itself, with
// both players' keys. Every step each phone sends its own keys for a step a few steps ahead (NET.L.D), and a step
// only runs once both players' keys for it are in. The game's random numbers come from the city's seed, and the
// browser's Math.sin and the like are swapped for exact ones while a step runs (detmath.js), so both copies stay
// bit for bit the same. Every two seconds each phone sends a fingerprint of its game to check.

const NET = {
  on: false, role: '', code: '', id: '', peerId: '', state: '', link: '', me: 0, lock: false,
  mode: 'coop', kind: 'reptil', other: '', city: 2, night: false, lvl: 0, pick: '', pickT: 0, g: 0, L: null,
  pipes: null, ver: 0, verT: -99, pc: null, dcR: null, dcU: null, seen: new Set(), seenQ: [], n: 0,
  lastHeard: 0, openT: 0, dirT: -99, deafT: -99, relT: 0, sinT: -99, tickT: 0, slept: 0, tries: 0, trips: [], rtt: 0,   // rtt: a quick one among the last trips there and back, so slow moments (the page still loading) don't count
  pingT: 0, joinT: 0, linkT: 0, lookT: 0, lobbyT: 0, away: 0, remotePause: false, stallT: 0, desync: 0, camAcc: [0, 0],
  prev: null, pump: 0, why: '', rs: [0, 0],
};
// The version of the round. Two phones only stay in step with the same one: raise it whenever anything that happens in a
// round changes (pruebas/espec.js LIN-8 keeps a fingerprint of the round, and fails until this goes up).
// The room's channel, and the messages 'join' and 'ver', stay as they are for good: they are how two versions tell each other.
const NET_V = 11;
const NET_ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }, { urls: 'stun:stun.cloudflare.com:3478' }];
const NET_P2P = NET_Q.get('p2p') !== '0';   // tests: ?p2p=0 plays through the server only
const CODE_ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const NET_MODES = ['coop', 'camp2', 'vs'], netModeOk = m => NET_MODES.includes(m) ? m : 'coop';
const NET_ROUND = ['play', 'pause', 'over', 'results', 'perk'];   // the scenes of a round, from its start to the choice of a power
function netRand(n, abc) { abc = abc || 'abcdefghijklmnopqrstuvwxyz0123456789'; const a = new Uint32Array(n); crypto.getRandomValues(a); let s = ''; for (const v of a) s += abc[v % abc.length]; return s; }
function netNow() { return performance.now() / 1000; }

// ---- sending: the meeting through the server, the rest on the direct channel when it is open ---------------------------
function serverUp() { return !!NET.pipes && NET.pipes.up(); }
function viaServer(o, n) { // n: the number it already went out with on the direct channel
  if (!NET.pipes) return false;
  const all = !!o.to && o.to === NET.peerId && bothWays();
  if (all && srvQuiet()) o.sin = 1;
  o.f = NET.id; o.n = n || ++NET.n;
  return NET.pipes.send(JSON.stringify(o), o.to || (o.t === 'sdp' || o.t === 'ice' ? NET.peerId : ''), all);
}
// Our server can say it is open and carry nothing too. With nothing from the other on it for a moment, what goes through it
// goes on the reserve as well, marked sin ("I can't hear you on ours") so the other side does the same; when ours carries
// again, the reserve rests. The addresses the phones trade (sdp, ice) never go this way: they carry no o.to
function srvQuiet() {
  return NET.state === 'ready' && NET.link !== 'p2p' && Math.min(NET.pipes.quiet(NET.peerId) / 1000, netNow() - NET.relT) > (NET.lock && scene === 'play' && !NET.remotePause ? 1.5 : 4);
}
function bothWays() { return srvQuiet() || netNow() - NET.sinT < 3; }
function dcOpen(dc) { return dc && dc.readyState === 'open'; }
// Nothing has come on the direct channel for a moment: it may say it is open and carry nothing. Then everything goes both
// ways, the direct channel and the server, marked deaf ("I can't hear you directly") so the other side does the same; when
// it carries again, the server rests.
function dirQuiet() { return netNow() - NET.dirT > (NET.lock ? 1.5 : 3); }
function linkNow() { return dcOpen(NET.dcR) && (!dirQuiet() && netNow() - NET.deafT > 3 || !serverUp()) ? 'p2p' : 'relay'; }
function netSend(o, kind) { // kind: 'sig' (always the server), 'ctl' (reliable), 'in' (keys, may be lost)
  if (!NET.on) return;
  let n = 0;
  if (kind !== 'sig') {
    const dc = kind === 'in' ? (dcOpen(NET.dcU) ? NET.dcU : NET.dcR) : NET.dcR, both = NET.link !== 'p2p';
    if (both && dirQuiet()) o.deaf = 1;
    if (dcOpen(dc)) { if (both) o.n = n = ++NET.n; try { o.f = NET.id; dc.send(JSON.stringify(o)); if (!both) return; } catch (e) { /* fall back */ } }
  }
  if (NET.peerId && kind !== 'sig') o.to = NET.peerId;
  viaServer(o, n);
}
function onServerMsg(s, pipe) {
  const o = JSON.parse(s);
  if (!o || o.f === NET.id) return;
  if (o.f && (!o.to || o.to === NET.id)) NET.pipes.hear(o.f, pipe);
  if (o.sin && o.to === NET.id && o.f === NET.peerId) NET.sinT = netNow();
  if (o.deaf && o.to === NET.id && o.f === NET.peerId && netNow() - NET.openT > 3) NET.deafT = netNow();   // (one sent just before the channel opened says nothing)
  if (seenBefore(o) || o.to && o.to !== NET.id) return;
  netRecv(o, 'server');
}
function seenBefore(o) { // a message can come more than one way: the first counts
  if (!o.n) return false;
  const k = o.f + ':' + o.n;
  if (NET.seen.has(k)) return true;
  NET.seen.add(k); NET.seenQ.push(k); if (NET.seenQ.length > 600) NET.seen.delete(NET.seenQ.shift());
  return false;
}
function onServerState() { if (NET.on && NET.role === 'guest' && serverUp() && !NET.peerId) netJoinPing(true); }

// ---- the room ---------------------------------------------------------------------------------------------------------
function netOpen(role, code) {
  clearTimeout(NET.closeT);   // the room just left closes now, not later on top of this one
  if (NET.on || NET.pipes) netClose();
  Object.assign(NET, { on: true, role, code, id: netRand(10), peerId: '', link: '', me: role === 'host' ? 0 : 1, lock: false, other: '', g: 0, L: null,
    state: role === 'host' ? 'waiting' : 'looking', lastHeard: 0, tickT: netNow(), slept: 0, trips: [], rtt: 0, remotePause: false, desync: 0, why: '', joinT: netNow(), lookT: netNow(), n: 0 });
  NET.seen.clear(); NET.seenQ.length = 0;
  if (!NET.prev) NET.prev = { mode, cityNum, nightStart, kinds: PL.kinds.slice(), monKind };
  NET.kind = monKind; NET.mode = netModeOk(NET.mode); NET.city = cityNum; NET.night = nightStart; CAMPS.two = loadCamp(CAMP2_KEY); NET.lvl = CAMPS.two.lvl; NET.pick = '';
  NET.ver = 0; NET.verT = -99;
  NET.pipes = roomPipes('sala', code, onServerMsg, onServerState);
  clearInterval(NET.pump); NET.pump = setInterval(netPump, 50);
}
function netHost() { netOpen('host', netRand(5, CODE_ABC)); sfx('ui_ok'); }
function netJoin(code) { netOpen('guest', code); }
function netClose() {
  clearInterval(NET.pump);
  dropPeer();
  if (NET.pipes) NET.pipes.close();
  NET.pipes = null; NET.on = false; NET.lock = false; NET.state = ''; NET.peerId = '';
}
function netLeave(quiet) { // out of the room: tell the other, then the game as it was before
  if (!NET.on) return;
  try { netSend({ t: 'bye' }, 'ctl'); if (!dcOpen(NET.dcR)) viaServer({ t: 'bye', to: NET.peerId }); } catch (e) { /* gone */ }
  clearTimeout(NET.closeT); NET.closeT = setTimeout(netClose, 150);
  NET.on = false; NET.lock = false;
  const p = NET.prev; NET.prev = null;
  if (p) { mode = p.mode; cityNum = p.cityNum; nightStart = p.nightStart; PL.kinds = p.kinds; monKind = p.monKind; }
  if (!quiet) { reset(); if (scene !== 'title') { scene = 'title'; } }
}
function dropPeer() {
  try { if (NET.dcR) NET.dcR.close(); if (NET.dcU) NET.dcU.close(); if (NET.pc) NET.pc.close(); } catch (e) { /* gone */ }
  NET.pc = NET.dcR = NET.dcU = null; NET.pendingIce = []; NET.dirT = NET.deafT = NET.sinT = -99; NET.trips = [];
}
function netJoinPing(now) {
  const t = netNow();
  if (!now && t - NET.joinT < 1.5) return;
  NET.joinT = t;
  viaServer({ t: 'join', kind: NET.kind, v: NET_V });
}
// the other one is gone: the round stops, the room stays (the host waits for someone, the guest keeps looking)
function peerLost(why) {
  const inGame = NET.lock || NET_ROUND.includes(scene);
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
    dc.onmessage = e => { try { const o = JSON.parse(e.data); if (o && o.f === NET.peerId) { NET.dirT = netNow(); if (!seenBefore(o)) netRecv(o, 'p2p'); } } catch (er) { /* not ours */ } };
    // the first channel of a link counts at once; one that J1 offers again later, when ours went quiet (netPump), only once
    // something comes on it (linkNow): opening says nothing, and a channel that opens and carries nothing must not take the round
    dc.onopen = () => { if (dcOpen(NET.dcR) && NET.state === 'linking') { NET.openT = NET.dirT = netNow(); NET.link = 'p2p'; NET.tries = 0; linkReady(); } };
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
  try { await pc.setLocalDescription(await pc.createOffer()); if (NET.pc === pc) netSend({ t: 'sdp', d: pc.localDescription.toJSON() }, 'sig'); } catch (e) { /* stays on the server */ }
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
  } catch (e) { /* stays on the server */ }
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
  NET.lobbyT = netNow();
  const o = { t: 'lobby', kind: NET.kind, lv: nivOf(NET.kind), sk: typeof evoSkin === 'function' ? evoSkin(NET.kind) : 'orig' };   // lv: nivel.js, sk: evolucion.js, only for how it looks
  if (NET.role === 'host') Object.assign(o, { mode: NET.mode, city: NET.city, night: NET.night, lvl: NET.lvl });
  netSend(o, 'ctl');
}

// ---- what comes in --------------------------------------------------------------------------------------------------------
function netRecv(o, via) {
  if (!NET.on) return;
  const t = o.t;
  if (t === 'join') {
    if (NET.role !== 'host') return;
    if (NET.peerId && NET.peerId !== o.f && netNow() - NET.lastHeard < 8) { viaServer({ t: 'full', to: o.f }); return; }
    if (o.v !== NET_V) { NET.ver = o.v | 0; NET.verT = netNow(); viaServer({ t: 'ver', to: o.f, v: NET_V }); return; }
    const fresh = NET.peerId !== o.f;
    NET.peerId = o.f; NET.lastHeard = netNow(); NET.slept = 0; NET.other = MON[o.kind] ? o.kind : 'reptil'; NET.verT = -99;
    viaServer({ t: 'welcome', to: o.f, kind: NET.kind, mode: NET.mode });
    // a join means the guest has no link (new, reloaded, or it lost us): set one up again, once a second at most
    if (fresh || netNow() - NET.linkT > 1) { NET.state = 'linking'; NET.link = ''; NET.linkT = netNow(); NET.tries = 0; if (NET.lock || NET_ROUND.includes(scene)) netToLobby(); startOffer(); }
    return;
  }
  if (t === 'welcome') {
    if (NET.role !== 'guest' || NET.state === 'ready' && NET.peerId === o.f) return;
    NET.peerId = o.f; NET.lastHeard = netNow(); NET.slept = 0; NET.other = MON[o.kind] ? o.kind : 'reptil'; NET.mode = netModeOk(o.mode);
    NET.state = 'linking'; NET.link = ''; NET.linkT = netNow();
    return;
  }
  if (t === 'ver') { if (NET.role === 'guest' && !NET.peerId) { NET.state = 'ver'; NET.ver = o.v | 0; } return; }
  if (t === 'full') { if (NET.role === 'guest' && !NET.peerId) NET.state = 'full'; return; }
  if (o.f !== NET.peerId) { if (t === 'ping' && NET.role === 'host' && !NET.peerId) viaServer({ t: 'ido', to: o.f }); return; }   // back after being given up for lost: it is told, and joins again
  NET.lastHeard = netNow(); NET.slept = 0;
  if (t === 'ido') { if (NET.role === 'guest') peerLost('lost'); return; }
  if (t === 'sdp') { onSdp(o.d); return; }
  if (t === 'ice') { onIce(o.c); return; }
  if (t === 'ping') { netSend({ t: 'pong', ts: o.ts }, 'ctl'); if (o.p !== undefined) NET.remotePause = !!o.p; otherRound(o.r); return; }
  if (t === 'pong') { const r = netNow() - o.ts; NET.trips.push(r); if (NET.trips.length > 7) NET.trips.shift(); NET.rtt = [...NET.trips].sort((a, b) => a - b)[(NET.trips.length - 1) >> 2]; tuneDelay(); return; }
  if (t === 'bye') { peerLost('bye'); return; }
  if (t === 'lobby') {
    if (NET.state === 'linking') linkReady();
    if (MON[o.kind]) NET.other = o.kind; NET.otherLv = o.lv | 0; NET.otherSk = typeof o.sk === 'string' ? o.sk : 'orig';
    if (NET.role === 'guest' && o.mode) { NET.mode = netModeOk(o.mode); NET.city = o.city | 0 || NET.city; NET.night = !!o.night; NET.lvl = netLvl(o.lvl); }
    return;
  }
  if (t === 'start') { if (NET.role === 'guest' && !(NET.L && NET.L.g === o.g)) { if (NET.state === 'linking') linkReady(); netBegin(o); } return; }
  if (t === 'again') { if (NET.role === 'host' && NET.state === 'ready' && !NET.lock) netStartGame(); return; }
  if (t === 'pause') { NET.remotePause = !!o.on; return; }
  if (t === 'perk') { netPerkGot(o); return; }
  if (t === 'bye_round') { if (NET.lock || NET_ROUND.includes(scene)) { netToLobby(); showBanner('TU AMIGO VOLVIÓ A LA SALA', 2.2, '#6ae8ff'); } return; }
  if (t === 'in') { lockRecv(o); return; }
  if (t === 'h') { hashRecv(o); return; }
}

// A message through the server can be lost when a phone changes networks. So each ping says which round its phone is in: the
// word to start goes out again until the other's keys come in (netPump), and when the other has left the round for the room,
// this one goes back to it too.
function otherRound(r) {
  const L = NET.L;
  if (!NET.lock || !L || r === undefined || r === L.g || L.have < L.D0) { NET.away = 0; return; }
  if (++NET.away >= 3) { NET.away = 0; netToLobby(); showBanner('TU AMIGO VOLVIÓ A LA SALA', 2.2, '#6ae8ff'); }
}

// ---- every 50 ms: keep the meeting going, check the other is there, resend keys that may have been lost --------------------
function netPump() {
  if (!NET.on) return;
  const t = netNow(), slept = t - NET.tickT; NET.tickT = t;
  if (slept > 1) NET.slept += slept;   // this page was the one asleep: that silence was not the other's, and what it said is still to be read
  if (slept > 1 || NET.link === 'p2p') NET.relT = t;
  NET.pipes.check(!NET.peerId, !!NET.peerId && bothWays());
  if (NET.lock && t - NET.relT > 5) NET.pipes.spare();   // a round through our server: the reserve stands by, connected and silent, to come in at once
  if (NET.role === 'guest' && !NET.peerId && NET.state !== 'closed' && NET.state !== 'ver' && serverUp()) {
    netJoinPing(false);
    if (NET.state === 'looking' && t - NET.lookT > 12) NET.state = 'nohost';
  }
  if (NET.peerId) {
    if (NET.state === 'linking' && t - NET.linkT > (NET_P2P ? 8 : 0.5)) { NET.link = dcOpen(NET.dcR) ? 'p2p' : 'relay'; linkReady(); }
    if (NET.state === 'ready') { const l = linkNow(); if (l !== NET.link) { NET.link = l; tuneDelay(); } if (l === 'p2p') NET.tries = 0; }   // only a channel that carries ends J1's offers again
    if (t - NET.pingT > (NET.lock && NET.link !== 'p2p' ? 2.5 : 1)) { NET.pingT = t; netSend({ t: 'ping', ts: t, r: NET.lock && NET.L ? NET.L.g : 0, p: scene === 'pause' ? 1 : 0 }, 'ctl'); }
    if (NET.state === 'ready' && !NET.lock && t - NET.lobbyT > 3) sendLobby();
    if (NET.lock && NET.L.start && NET.L.have < NET.L.D0 && t - NET.L.startT > 1) { NET.L.startT = t; netSend(Object.assign({}, NET.L.start), 'ctl'); }
    if (NET.pick && t - NET.pickT > 1) netPerkSend();   // the power this phone picked, until the next level starts
    // the direct channel is gone for good (a phone that changed networks, or slept): J1 offers another, by our server only
    if (NET_P2P && NET.role === 'host' && NET.state === 'ready' && NET.link !== 'p2p' && t - NET.dirT > 6 && t - NET.linkT > [20, 40, 60][Math.min(NET.tries, 2)] && NET.pipes.quiet(NET.peerId) < 2000) { NET.linkT = t; NET.tries++; startOffer(); }
    if (netSilence() > netWait()) peerLost('lost');
  }
  if (NET.lock) lockSend(false);
}

// how long the other can go without a word before it is given up for lost: longer if it said it paused (a call, another app)
function netWait() { return !NET.lock ? 14 : NET.remotePause ? 60 : 20; }
function netSilence() { return netNow() - NET.lastHeard - NET.slept; }
// the round is stopped waiting for the other: why, and once it has been silent for a while, how much longer it is waited for
function netWaitText() {
  const s = netSilence();
  return (NET.remotePause ? 'TU AMIGO PAUSÓ EL JUEGO' : 'ESPERANDO A TU AMIGO…') + (s > 4 ? (NET.remotePause ? ' · ' : ' ') + Math.max(1, Math.ceil(netWait() - s)) + ' S' : '');
}

// ---- the round in step with each other -------------------------------------------------------------------------------------
const NET_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyJ', 'Space', 'KeyK', 'KeyL', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];
const NO_KEYS = [0, 0, 0, 0];
function netDelay() { // how many steps ahead each phone sends its keys: enough to cover the trip between the phones
  if (NET_Q.get('delay')) return Math.max(1, Math.min(30, Number(NET_Q.get('delay')) || 6));   // tests
  const one = (NET.rtt || 0.08) / 2;
  let D = Math.ceil((one + 0.035) / STEP) + 1;
  if (NET.link !== 'p2p') D = Math.max(10, Math.ceil((one + RELAY_GAP + 0.03) / STEP) + 1);   // through the server the keys go in fewer, bigger messages
  return Math.max(3, Math.min(24, D));
}
// How far ahead this phone sends its keys follows the trip all through the round: farther at once, nearer little by little. The
// other phone needs no notice: a step runs when its keys are in. D0 stays: the steps before it have no keys, on both phones
function tuneDelay() { const L = NET.L; if (!NET.lock || !L) return; const D = netDelay(); L.D = D >= L.D ? D : L.D - Math.ceil((L.D - D) / 3); }
function netStartGame(won) { // won: the power just picked in the campaign for two, to name it on both phones
  if (NET.role !== 'host' || NET.state !== 'ready') return;
  const o = { t: 'start', g: NET.g + 1, mode: NET.mode, city: NET.city, night: NET.night, kinds: [NET.kind, NET.other || 'reptil'], D: netDelay(), card: deckDeal(NET.mode === 'camp2') };
  if (NET.mode === 'camp2') { const c = CAMPS.two; if (NET.lvl !== c.lvl) campZero(c); if (perkDue2()) { netShowPerks(true); return; } Object.assign(o, { lvl: c.lvl, perks: c.perks.slice(), total: c.total | 0, won: typeof won === 'string' ? won : '' }); }   // both play the host's campaign
  netSend(Object.assign({}, o), 'ctl');
  netBegin(o);
  NET.L.start = o; NET.L.startT = netNow();
}
function netBegin(o) {
  NET.g = o.g; NET.card = o.card || '';   // sorpresas.js: the surprise, the same for both
  mode = netModeOk(o.mode); cityNum = o.city | 0 || 2; nightStart = !!o.night; NET.pick = '';
  if (mode === 'camp2') { const c = CAMPS.two; c.lvl = NET.lvl = netLvl(o.lvl); c.perks = (Array.isArray(o.perks) ? o.perks : []).filter(p => PERKS.some(q => q.id === p)); c.offer = []; c.total = o.total | 0; if (NET.role === 'guest') saveCamp(); }
  PL.kinds = [MON[o.kinds[0]] ? o.kinds[0] : 'reptil', MON[o.kinds[1]] ? o.kinds[1] : 'reptil'];
  monKind = PL.kinds[0]; PL.round = null;
  const D = Math.max(1, Math.min(30, o.D | 0));
  NET.L = { g: o.g, f: 0, D, D0: D, DO: D, inp: [new Map(), new Map()], gen: D - 1, have: D - 1, acked: D - 1, taps: 0, cur: [NO_KEYS, NO_KEYS], hash: new Map(), sendT: 0, n: 0 };
  NET.camAcc[0] = NET.camAcc[1] = 0; NET.remotePause = false; NET.stallT = 0; NET.desync = 0; NET.checks = 0;
  detOn(); try { reset(); } finally { detOff(); }   // the city's layout uses sin and cos too
  NET.rs = [seed, vseed];   // the game's random numbers belong to the steps both phones run (index.html step)
  NET.okT = netNow();
  scene = 'play'; NET.lock = true; UI.scr = 'main';
  if (mode === 'camp2' && CAMPS.two.perks.includes(o.won)) showBanner('PODER PARA LOS DOS: ' + perkName(o.won), 2.6, '#ffd34a');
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
  const theirs = f < L.D0 ? NO_KEYS : L.inp[other].get(f);
  if (!theirs) return false;
  const mine = f < L.D0 ? NO_KEYS : L.inp[NET.me].get(f) || NO_KEYS;
  // this phone's keys now, for a step D ahead. Usually that is one new step; more when D grew (what was held stays held), none
  // when it got shorter: then this step's taps go with the next one. Once sent, a step's keys never change
  let m = 0, h = L.taps;
  NET_KEYS.forEach((c, i) => { if (down.has(c)) m |= 1 << i; if (hit.has(c)) h |= 1 << i; });
  L.taps = L.gen < f + L.D ? 0 : h;
  while (L.gen < f + L.D) {
    L.gen++;
    if (L.gen < f + L.D) { L.inp[NET.me].set(L.gen, [m, 0, 0, 0]); continue; }
    const y = Math.round(NET.camAcc[0] * 10000), p = Math.round(NET.camAcc[1] * 10000);
    NET.camAcc[0] -= y / 10000; NET.camAcc[1] -= p / 10000;
    L.inp[NET.me].set(L.gen, [m, h, y, p]);
  }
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
  lockSend(true);
}
function lockSend(force) { // the keys the other may not have yet, all in one message, so a lost one costs nothing
  const L = NET.L; if (!L || L.gen <= L.acked) return;
  const t = netNow();
  if (t - L.sendT < (NET.link !== 'p2p' ? netSilence() > 3 ? 0.5 : RELAY_GAP : force ? 0 : 0.045)) return;   // to one that went silent, only now and then
  L.sendT = t;
  const s = Math.max(L.acked + 1, L.gen - 90), d = [];
  for (let k = s; k <= L.gen; k++) d.push(L.inp[NET.me].get(k) || NO_KEYS);
  netSend({ t: 'in', g: L.g, s, d, a: L.have, D: L.D }, 'in');
}
function lockRecv(o) {
  const L = NET.L; if (!L || o.g !== L.g) return;
  const m = L.inp[1 - NET.me];
  for (let i = 0; i < o.d.length; i++) { const k = o.s + i; if (k > L.have && !m.has(k) && k >= L.f) m.set(k, o.d[i]); }
  while (m.has(L.have + 1) || L.have + 1 < L.f) L.have++;
  if (o.a > L.acked) L.acked = o.a;
  L.DO = o.D;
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
function netBehind() { const L = NET.L; return L ? L.have - L.f - L.DO : 0; }
// a fingerprint of the round: both monsters, the points, the city, the random numbers
function netHash() {
  let h = 2166136261 | 0;
  const add = v => { h ^= Math.round(v * 64) | 0; h = Math.imul(h, 16777619); };
  for (const p of PL.list) { add(p.M.x); add(p.M.z); add(p.M.yaw); add(p.M.hp); add(p.M.rage); add(p.M.ray); }
  if (BOSS.b) { add(BOSS.b.x); add(BOSS.b.z); add(BOSS.b.hp); }
  add(HX.combo.lv); add(HX.combo.fill); add(HX.titan); add(HX.fin); add(HX.mis.done * 8 + HX.ev.st); add(HX.ev.got); add(HX.extra); add(state.score); add(G.destroyed); add(state.t * 60); add(ARMY.soldiers.length); add(ARMY.tanks.length); add(ARMY.helis.length); add(burning.length); h ^= seed; h = Math.imul(h, 16777619); h ^= vseed; h = Math.imul(h, 16777619);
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
  NET.lock = false; NET.pick = ''; NET.lvl = CAMPS.two.lvl;
  scene = 'title';
  UI.from = [['main', null, 'net'], ['net', null, 'make']];
  UI.scr = 'lobby'; UI.pick = null; UI.key = '';
  hit.clear(); down.clear(); UI.scene = 'title'; UI.pdown = null; UI.lockT = uiT + 0.8;   // the punches still going when the round broke off must not press the room's buttons (menu.js)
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
function netModeStep(d) { if (NET.role !== 'host') return; NET.mode = NET_MODES[(NET_MODES.indexOf(NET.mode) + (d || 1) + NET_MODES.length) % NET_MODES.length]; sendLobby(); }
function netLvlStep() { if (NET.role !== 'host') return; NET.lvl = NET.lvl ? 0 : CAMPS.two.lvl; sendLobby(); }   // the level they were at, or the campaign from the start
function netCityStep(d) { if (NET.role !== 'host') return; NET.city = stepCityNum(NET.city, d); sendLobby(); }   // cities.js: by name, one after another
function netSkyStep() { if (NET.role !== 'host') return; NET.night = !NET.night; sendLobby(); }
// two versions met: who has to update, and how
function netVerText() {
  if (NET.ver > NET_V) return APP ? 'ACTUALIZA LA APP PARA JUGAR JUNTOS.' : 'VUELVE A CARGAR LA PÁGINA PARA ACTUALIZAR TU JUEGO.';
  return 'TU AMIGO TIENE QUE ACTUALIZAR SU JUEGO.';
}
const NET_MODE_NAME = { coop: 'JUNTOS', camp2: 'CAMPAÑA', vs: 'VS' };
function netLvl(v) { return Math.max(0, Math.min(CAMP_LEVELS.length - 1, v | 0)); }
function netStatus() {
  const s = NET.state;
  if (s === 'ver' || s === 'waiting' && netNow() - NET.verT < 12) return { t: 'VERSIONES DISTINTAS', c: COL.red, s: netVerText() };
  if (s === 'waiting') return { t: 'ESPERANDO A TU AMIGO', c: COL.yellow, s: 'MÁNDALE EL LINK.' };
  if (s === 'looking') return { t: serverUp() ? 'BUSCANDO LA SALA ' + NET.code : 'CONECTANDO…', c: COL.yellow, s: 'J1 TIENE QUE TENER LA SALA ABIERTA.' };
  if (s === 'nohost') return { t: 'NO ENCUENTRO LA SALA', c: COL.red, s: 'REVISA EL CÓDIGO ' + NET.code + ' O PÍDELE A J1 QUE LA ABRA. SIGO BUSCANDO.' };
  if (s === 'full') return { t: 'LA SALA ESTÁ LLENA', c: COL.red, s: 'YA HAY DOS JUGANDO EN ' + NET.code + '.' };
  if (s === 'closed') return { t: 'J1 CERRÓ LA SALA', c: COL.red, s: 'PÍDELE UN LINK NUEVO.' };
  if (s === 'linking') return { t: 'CONECTANDO CON TU AMIGO…', c: COL.yellow, s: '' };
  if (s === 'ready') return { t: '¡CONECTADOS!', c: COL.green, s: (NET.link === 'p2p' ? 'DIRECTO ENTRE LOS DOS' : 'POR EL SERVIDOR') + (NET.rtt ? ' · ' + Math.round(NET.rtt * 1000) + ' MS' : '') };
  return { t: '', c: COL.white, s: '' };
}
function netItems(L, row, y) { // the lobby's rows (menu.js titleItems, UI.scr === 'lobby')
  const host = NET.role === 'host', ready = NET.state === 'ready';
  L.push({ t: 'text', label: 'SALA ' + NET.code + (host ? ' · TÚ ERES J1' : ' · TÚ ERES J2'), x: LX, y, w: LW, h: 10 }); y += 12;
  if (host && ready) { L.push({ id: 'go', t: 'big', label: 'JUGAR', x: LX, y, w: LW, h: 26, act: netStartGame }); y += 31; }
  if (host) y = row(L, y, 'invite', 'INVITAR', 'COMPARTIR', netShare);
  y = row(L, y, 'nmode', 'MODO', NET_MODE_NAME[NET.mode], host ? () => netModeStep(1) : null, host ? netModeStep : null);
  y = row(L, y, 'nkind', 'TU MONSTRUO', MON[NET.kind].tag, () => netKindStep(1), netKindStep);
  if (host && NET.mode === 'camp2') y = row(L, y, 'nlvl', 'NIVEL', (NET.lvl + 1) + ' DE ' + CAMP_LEVELS.length, netLvlStep, CAMPS.two.lvl ? netLvlStep : null);
  else if (host) { y = row(L, y, 'ncity', 'CIUDAD', cityShort(NET.city), () => netCityStep(1), netCityStep); y = row(L, y, 'nsky', 'CIELO', NET.night ? 'NOCHE' : 'EL SUYO', netSkyStep, netSkyStep); }
  else if (ready) { L.push({ t: 'text', label: 'J1 ELIGE Y EMPIEZA', x: LX, y: y + 2, w: LW, h: 10 }); y += 14; }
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
  text5(g, NET.mode === 'vs' ? 'GANA QUIEN GANE 2 RONDAS' : NET.mode === 'camp2' ? 'NIVEL ' + (NET.lvl + 1) + ': ' + CAMP_LEVELS[NET.lvl].name : 'JUNTOS CONTRA LA CIUDAD', x + w / 2, y + h - 12, COL.gray, { align: 'center' });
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
  syncBlocks(); syncDebris(); syncArmy(); syncProps(); syncStreet(); syncGente(); syncFlood();
  collectSprites(); challengeSprites(); poseBoss();
  const given = [];
  for (const p of PL.list) {
    swapIn(p);
    monster.root.visible = true;
    poseMonster(); drawBeam();
    if (p.idx !== NET.me) { const c = p.idx ? [0.4, 0.9, 1.0] : [1.0, 0.85, 0.3], bob = Math.sin(uiT * 4) * 0.4; fxNow('glow', M.x, M.y + 21 + bob, M.z, 1.6, c[0], c[1], c[2], 1, 1.3); fxNow('glow', M.x, M.y + 19.6 + bob, M.z, 0.8, c[0], c[1], c[2], 1, 1.1); }
    if (M.breathing && !M.charging) { const q = M.mouth, c = spLight(MK()); given.push([q[0], q[1], q[2], 15, c[0], c[1], c[2]]); }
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
    const m = p.M, K = MON[p.kind], mh = tune.monsterHp * K.hp * PERK.hp, hf = m.hp / mh;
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
  rivalArrow(g, me, oth, 0, RW); drawAimTwo(g, me, 0, RW);
  if (me.M.dead && !vs) text5(g, 'VUELVES EN ' + Math.max(0, Math.ceil(6 - me.M.deadT)), RW / 2, 100, PCOL[me.idx], { align: 'center', scale: 1 });
  if (oth.M.dead && !vs) text5(g, 'TU AMIGO VUELVE EN ' + Math.max(0, Math.ceil(6 - oth.M.deadT)), RW / 2, 112, PCOL[oth.idx], { align: 'center' });
  genteHud(g);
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
    drawTogether(g, w);   // players.js
  }
  drawVsMsg(g);
  if (HX.banner) {
    const b = HX.banner, a = clamp(b.t / 0.4, 0, 1);
    g.globalAlpha = a; box5(g, 0, 60, RW, 16, veil(0.66)); text5(g, b.text, RW / 2, 65, b.color, { align: 'center' }); g.globalAlpha = 1;
  }
  if (NET.lock && scene === 'play' && netNow() - NET.okT > 0.35) {
    box5(g, 0, 138, RW, 18, veil(0.72));
    text5(g, netWaitText(), RW / 2, 144, COL.yellow, { align: 'center' });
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
  if (perkDue()) return btnRow([['perk', 'SEGUIR', netShowPerks], ['lobby', 'A LA SALA', netToLobby], ['leave', 'SALIR', () => { netLeave(); toTitle(); }]], 176);
  return btnRow([['again', inCamp() && scene === 'over' ? 'REINTENTAR NIVEL ' + (camp.lvl + 1) : 'OTRA VEZ', netAgain], ['lobby', 'A LA SALA', netToLobby], ['leave', 'SALIR', () => { netLeave(); toTitle(); }]], 176);
}

// ---- the campaign for two: after each level they take turns to pick the power, which is for both ------------------------------
// Both phones draw the same three (campaign.js perkOffer), and whoever's turn it is picks. The pick goes to the other phone
// until the next level starts; the level always starts from J1's phone, which keeps the campaign for both.
function perkDue2() { return CAMPS.two.offer.length > 0; }
function netPerkMine() { return NET.alone || CAMPS.two.perks.length % 2 === NET.me; }
function netShowPerks(alone) { mode = 'camp2'; NET.alone = alone === true; openPerks();   // alone: from the room, J1 picks the one that was left to pick
  scene = 'perk'; UI.key = ''; sfx('ui_open'); }
function netPerkSend() { NET.pickT = netNow(); netSend({ t: 'perk', id: NET.pick, lvl: CAMPS.two.lvl }, 'ctl'); }
function netPerkTake(id) { // this phone's turn
  if (NET.role === 'host') { choosePerk(id); netNextLevel(); return; }
  NET.pick = id; netPerkSend(); sfx('ui_ok');
}
function netPerkGot(o) { // the other one picked: only J1's phone acts on it, once
  if (NET.role !== 'host' || NET.lock || !NET_ROUND.includes(scene) || !perkDue2() || o.lvl !== CAMPS.two.lvl || !CAMPS.two.offer.includes(o.id)) return;
  choosePerk(o.id); netNextLevel();
}
function netNextLevel() { NET.mode = 'camp2'; NET.lvl = CAMPS.two.lvl; netStartGame(CAMPS.two.perks[CAMPS.two.perks.length - 1]); }
function netPerkItems() { // the cards (menu.js perkItems); on the other's turn they only show
  const mine = netPerkMine() && !NET.pick, offer = HX.offer || [], cw = 112, gap = 8, x0 = Math.floor((RW - (cw * 3 + gap * 2)) / 2);
  const L = offer.map((p, i) => ({ id: 'k' + i, t: 'card', x: x0 + i * (cw + gap), y: 55, w: cw, h: 102, tapTwice: true, act: () => { HX.psel = i; if (mine) netPerkTake(p.id); } }));
  return L.concat(btnRow(mine ? [['take', 'ELEGIR ESTE PODER', () => { const it = L[HX.psel]; if (it) it.act(); }]] : [['lobby', 'A LA SALA', () => { netSend({ t: 'bye_round' }, 'ctl'); netToLobby(); }]], 180));
}
function netPerkTitle() { return NET.pick || !netPerkMine() ? (NET.pick ? 'ESPERANDO A TU AMIGO…' : 'LE TOCA ELEGIR A TU AMIGO') : 'TE TOCA: ELIGE UN PODER PARA LOS DOS'; }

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
document.addEventListener('visibilitychange', () => { if (!document.hidden && NET.on) NET.pipes.kick(); });   // a phone back from sharing the link, or from a call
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
