'use strict';
// The menus in HTML, for the watercolour style ("Directo"): the title is your monster and one big JUGAR; the mode
// is a line you tap to change; friends, records and settings are three icons. The monster list, the settings,
// the pause and the end of a round follow the same paper and ink, in the colours of AJUSTES (theme.js) and in
// Spanish or English (i18n.js). The rarer screens (friends, online, the TV, the controls, the records, the powers)
// still draw on the picture (menu.js). Every way of playing works here: a finger or the mouse on the buttons, and
// the arrows, Enter and Escape or a controller's d-pad, A and B (the same keys the old menus read).

const DUI = { el: null, scr: null, html: '', acts: [], focus: null, monI: -1, det: false, hintOff: false, blob: null, lastScene: '',
  shown: null, depth: 0, mem: {}, restore: null };   // what the page holds now, and where each list was left (sliding, below)
try { DUI.hintOff = localStorage.getItem('aplasta-ciudad-pista-jugar') === '1'; } catch (e) { /* no storage */ }
const DUI_CSS = `
#dui { position: fixed; inset: 0; z-index: 6; pointer-events: none; color: var(--ink); font: 18px/1.25 "Patrick Hand", "Comic Sans MS", cursive; -webkit-user-select: none; user-select: none; }
#dui[hidden] { display: none; }
#dui * { box-sizing: border-box; }
#dui button { font: inherit; color: inherit; cursor: pointer; -webkit-tap-highlight-color: transparent; touch-action: manipulation; }
#dui .box { position: absolute; pointer-events: none; }
#dui .box > * { pointer-events: auto; }
#dui .mk { font-family: "Permanent Marker", "Patrick Hand", cursive; line-height: 1.05; font-weight: 400; }
#dui .logo { position: absolute; font: 34px/1 "Permanent Marker", "Patrick Hand", cursive; color: var(--acc); white-space: nowrap; text-shadow: 2px 2px 0 rgba(var(--papr),0.9), 3px 3px 0 rgba(var(--inkr),0.2); pointer-events: none; }
#dui .logo span { color: var(--gold); }
#dui .pb { border: 2px solid var(--ink); background: var(--pap); border-radius: 18px 14px 20px 13px; box-shadow: 0 3px 0 rgba(var(--inkr),0.4); padding: 8px 14px; min-height: 46px; }
#dui .pb:active { transform: translateY(2px); box-shadow: 0 1px 0 rgba(var(--inkr),0.4); }
#dui .pb.main { background: linear-gradient(var(--b1), var(--b2)); border-color: var(--bl); color: var(--bi); font-family: "Permanent Marker", "Patrick Hand", cursive; }
#dui .f { outline: 3px solid var(--acc); outline-offset: 3px; }
#dui .ico { width: 26px; height: 26px; stroke: currentColor; fill: none; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; vertical-align: middle; flex: none; }
#dui .dim { color: var(--ink2); }
#dui .card { background: var(--card); border: 2px solid var(--ink); border-radius: 26px 20px 28px 18px; box-shadow: 0 12px 30px rgba(var(--inkr),0.3); }
/* home */
#dui button.blob { background: transparent; padding: 0; appearance: none; }
#dui .blob { position: absolute; border: 3px solid var(--ink); border-radius: 24% 27% 25% 23% / 21% 23% 24% 21%; box-shadow: 0 0 0 30px rgb(var(--papr)), 0 0 0 33px rgba(var(--inkr),0.22); pointer-events: auto; cursor: pointer; }
#dui .arw { position: absolute; width: 46px; height: 46px; border-radius: 50%; border: 2px solid rgba(var(--inkr),0.6); background: rgba(var(--papr),0.92); font-size: 28px; line-height: 1; padding: 0; }
#dui .side { position: absolute; display: flex; flex-direction: column; align-items: center; gap: 10px; text-align: center; }
#dui .mname b { display: block; font: 25px/1.05 "Permanent Marker", "Patrick Hand", cursive; color: var(--gold); }
#dui .mname small { color: var(--ink2); font-size: 16px; }
#dui .play { width: 100%; max-width: 330px; font-size: 36px; padding: 10px 0; border-radius: 26px 20px 28px 18px; animation: duipulse 1.6s ease-in-out infinite; }
@keyframes duipulse { 50% { transform: scale(1.035); } }
#dui .chip { min-height: 40px; border: 1.5px dashed rgba(var(--inkr),0.6); background: rgba(var(--papr),0.85); border-radius: 14px; padding: 5px 14px; font-size: 18px; max-width: 100%; }
#dui .chip u { color: var(--acc); }
#dui .goal { font-size: 15px; color: var(--ink2); margin-top: -4px; max-width: 320px; }
#dui .icons { display: flex; gap: 22px; }
#dui .icons button { border: 0; background: none; display: flex; flex-direction: column; align-items: center; gap: 2px; font-size: 15px; color: var(--ink2); min-width: 60px; padding: 2px; }
#dui .icons span .dot { position: absolute; top: 2px; right: 2px; width: 11px; height: 11px; border-radius: 50%; background: var(--acc); border: 2px solid var(--pap); }
#dui .hint.inst::before { display: none; }
#dui .icons span { position: relative; width: 52px; height: 52px; border-radius: 50%; border: 2px solid rgba(var(--inkr),0.55); display: grid; place-items: center; background: rgba(var(--papr),0.92); color: var(--ink); }
#dui .p2 { display: flex; gap: 8px; flex-wrap: wrap; justify-content: center; }
#dui .hint { position: relative; margin-top: -2px; background: var(--card); border: 2px solid var(--ink); border-radius: 14px 10px 14px 12px; padding: 6px 10px; font-size: 16px; box-shadow: 0 3px 0 rgba(var(--inkr),0.3); max-width: 240px; pointer-events: auto; }
#dui .hint::before { content: ""; position: absolute; top: -8px; left: 50%; margin-left: -6px; width: 12px; height: 12px; background: var(--card); border: 2px solid var(--ink); border-width: 2px 0 0 2px; transform: rotate(45deg); }
#dui .hint b { color: var(--acc); }
#dui .hint.reto { max-width: 330px; }
#dui .chip.fl { border-style: solid; border-color: var(--acc); } #dui .chip.fl .ico { width: 20px; height: 20px; color: var(--acc); vertical-align: -4px; }
#dui .lockd { font-size: 17px; max-width: 320px; } #dui .lockd .ico { width: 22px; height: 22px; vertical-align: -5px; margin-right: 5px; color: var(--gold); }
#dui .dots i.lk { background: none; border: 1.5px solid rgba(var(--inkr),0.35); } #dui .dots i.lk.on { border-color: var(--acc); }
#dui .hint button { border: 0; background: none; color: var(--ink2); text-decoration: underline; font-size: 15px; padding: 0 0 0 6px; }
#dui .paper { position: absolute; background: rgba(var(--papr),0.94); border-left: 2px solid rgba(var(--inkr),0.5); pointer-events: none; }
/* sheets and lists */
#dui .shade { position: absolute; inset: 0; background: rgba(var(--inkr),0.28); pointer-events: auto; }
#dui .sheet { position: absolute; left: 0; right: 0; bottom: 0; background: var(--pap); border-top: 2px solid var(--ink); border-radius: 26px 22px 0 0; box-shadow: 0 -10px 30px rgba(var(--inkr),0.25); max-height: 86%; display: flex; flex-direction: column; overflow: hidden; pointer-events: auto; transition: transform 0.2s ease-out; }
#dui .sheet.right { left: auto; top: 0; width: min(440px, 62%); border-top: 0; border-left: 2px solid var(--ink); border-radius: 26px 0 0 26px; max-height: none; }
#dui .sheet.drag { transition: none; }
/* the sheet's top edge stays put and drags it away (down, or to the right beside the picture); the list under it scrolls */
#dui .sheet .hd { flex: none; padding: 10px 16px 0; cursor: grab; touch-action: none; }
#dui .sheet .scr { flex: 1 1 auto; min-height: 0; overflow-y: auto; padding: 2px 16px calc(16px + var(--sb, env(safe-area-inset-bottom))); touch-action: pan-y; }
#dui .sheet.right .hd, #dui .sheet.right .scr { padding-right: max(16px, var(--sr, env(safe-area-inset-right))); }
#dui .grab { width: 52px; height: 5px; border-radius: 3px; background: rgba(var(--inkr),0.35); margin: 0 auto 8px; }
#dui .sheet.right .grab { display: none; }
/* every list that scrolls: it never drags the page, the item in focus keeps clear of its edges, and a soft edge
   shows where it goes on */
#dui .sheet .scr, #dui .page .body, #dui .over .card { overscroll-behavior: contain; -webkit-overflow-scrolling: touch; scroll-padding: 30px 0; }
#dui .fd { -webkit-mask-image: linear-gradient(#000 calc(100% - 38px), transparent); mask-image: linear-gradient(#000 calc(100% - 38px), transparent); }
#dui .fu { -webkit-mask-image: linear-gradient(transparent, #000 28px); mask-image: linear-gradient(transparent, #000 28px); }
#dui .fu.fd { -webkit-mask-image: linear-gradient(transparent, #000 28px, #000 calc(100% - 38px), transparent); mask-image: linear-gradient(transparent, #000 28px, #000 calc(100% - 38px), transparent); }
#dui [data-blob] { touch-action: none; }
#dui h3 { font: 25px/1.1 "Permanent Marker", "Patrick Hand", cursive; color: var(--gold); margin: 2px 4px 8px; font-weight: 400; }
#dui .row { display: flex; align-items: center; gap: 12px; width: 100%; text-align: left; border: 1.5px solid rgba(var(--inkr),0.4); background: rgba(var(--papr),0.6); border-radius: 16px 12px 16px 11px; padding: 8px 12px; margin: 0 0 8px; min-height: 54px; }
#dui .row .ico { width: 32px; height: 32px; color: var(--acc); }
#dui .row b { display: block; font-size: 20px; line-height: 1.05; font-weight: 400; }
#dui .row small { display: block; color: var(--ink2); font-size: 15px; line-height: 1.15; }
#dui .row.off { opacity: 0.55; }
#dui .row.on { border-color: var(--gold); border-width: 2.5px; background: var(--sel); }
#dui .row .end { margin-left: auto; color: var(--gold); font-size: 20px; white-space: nowrap; }
#dui .sub { font-size: 15px; color: var(--ink2); margin: 10px 4px 6px; }
#dui .twin { display: flex; gap: 8px; }
#dui .twin > * { flex: 1; }
#dui .opt { border: 1.5px solid rgba(var(--inkr),0.45); background: rgba(var(--papr),0.85); border-radius: 14px 10px 14px 11px; padding: 6px 8px; min-height: 46px; font-size: 17px; }
#dui .opt.on { border: 2.5px solid var(--gold); background: var(--sel); }
#dui .sw { display: inline-flex; margin-right: 6px; vertical-align: -3px; border: 1.5px solid rgba(var(--inkr),0.5); border-radius: 6px; overflow: hidden; }
#dui .sw i { width: 11px; height: 16px; display: block; }
#dui .tog { display: inline-block; width: 46px; height: 26px; border-radius: 14px; border: 2px solid var(--ink); background: rgba(var(--inkr),0.12); position: relative; flex: none; }
#dui .tog i { position: absolute; left: 2px; top: 2px; width: 18px; height: 18px; border-radius: 50%; background: var(--pap); border: 1.5px solid var(--ink); }
#dui .tog.on { background: var(--acc); }
#dui .tog.on i { left: 22px; }
#dui .lvl { display: flex; align-items: center; gap: 6px; margin-left: auto; }
#dui .lvl button { width: 40px; height: 40px; border-radius: 50%; border: 1.5px solid rgba(var(--inkr),0.5); background: rgba(var(--papr),0.85); font-size: 22px; line-height: 1; padding: 0; }
#dui .lvl span { min-width: 74px; text-align: center; color: var(--gold); }
@media (max-width: 359px) { #dui .lvl { gap: 3px; } #dui .lvl .opt { min-width: 58px !important; padding: 0 4px; } #dui .lvl button { width: 36px; } #dui .row { gap: 8px; padding: 8px; } }
#dui .page { position: absolute; display: flex; flex-direction: column; background: var(--pap); pointer-events: auto; }
#dui .page header { display: flex; align-items: center; gap: 6px; padding: max(12px, var(--st, env(safe-area-inset-top))) 14px 0 max(10px, var(--sl, env(safe-area-inset-left))); }
#dui .page header b { font: 25px "Permanent Marker", "Patrick Hand", cursive; color: var(--gold); font-weight: 400; }
#dui .page .body { flex: 1; overflow: auto; padding: 4px 16px calc(16px + var(--sb, env(safe-area-inset-bottom))); touch-action: pan-y; width: 100%; max-width: 760px; margin: 0 auto; }
#dui .page.mon { background: none; pointer-events: none; }
#dui .page.mon header { pointer-events: auto; } #dui .page.mon header b { text-shadow: 2px 2px 0 rgba(var(--papr),0.9), 0 0 6px rgba(var(--papr),0.6); }
#dui .lvl .opt { width: auto; min-width: 84px; height: 40px; border-radius: 12px; font-size: 17px; color: var(--gold); }
#dui .short .goal { display: none; }
#dui .short .play { font-size: 28px; padding: 4px 0; min-height: 0; }
#dui .short .hint { font-size: 14px; padding: 3px 8px; }
#dui .short .icons span { width: 44px; height: 44px; }
#dui .short .mname b { font-size: 21px; }
#dui .back { border: 0; background: none; font-size: 32px; line-height: 1; width: 46px; height: 46px; border-radius: 50%; padding: 0; }
#dui .stats { display: grid; grid-template-columns: auto 1fr; gap: 4px 10px; align-items: center; width: 100%; max-width: 280px; font-size: 16px; text-align: left; }
#dui .bar { display: block; height: 10px; border: 1.5px solid var(--ink); border-radius: 6px; background: var(--pap); overflow: hidden; }
#dui .bar i { display: block; height: 100%; border-radius: 4px; }
#dui .dots { display: flex; gap: 7px; justify-content: center; }
#dui .dots i { width: 9px; height: 9px; border-radius: 50%; background: rgba(var(--inkr),0.25); }
#dui .dots i.on { background: var(--acc); }
/* the card over the round: pause and the end */
#dui .over { position: absolute; display: grid; place-items: center; pointer-events: none; }
#dui .over .card { pointer-events: auto; width: min(360px, 92%); padding: 16px 18px; text-align: center; max-height: 96%; overflow: auto; }
/* a phone held sideways: how it went on one side, what to do next on the other */
#dui .low .card.end { width: min(680px, 94%); display: grid; grid-template-columns: 1.1fr 1fr; gap: 0 22px; align-items: center; }
#dui .low .card.end .btns { flex-direction: column; flex-wrap: nowrap; } #dui .low .card.end .btns .pb { flex: none; width: 100%; }
#dui .low .card.end .stamp { font-size: 34px; } #dui .low .card.end .line:last-child { margin-bottom: 0; }
#dui .col { display: flex; flex-direction: column; gap: 9px; }
#dui .col .pb { font-size: 21px; }
#dui .col .pb.main { font-size: 25px; }
#dui .col .twin .pb { font-size: 18px; padding: 8px 6px; } #dui .col .twin .pb .ico { width: 22px; height: 22px; margin-top: -3px; }
#dui .tgs { display: flex; gap: 8px; justify-content: center; flex-wrap: wrap; margin-top: 12px; }
#dui .tg { border: 1.5px solid rgba(var(--inkr),0.5); background: rgba(var(--papr),0.9); border-radius: 12px; padding: 5px 9px; font-size: 15px; display: flex; align-items: center; gap: 5px; min-height: 42px; }
#dui .tg .ico { width: 20px; height: 20px; }
#dui .tg.off { opacity: 0.55; text-decoration: line-through; }
#dui .stamp { font: 38px/1 "Permanent Marker", "Patrick Hand", cursive; color: var(--red); transform: rotate(-5deg); margin: 4px 0 8px; }
#dui .stamp.win { color: var(--green); }
#dui .score { font: 44px/1 "Permanent Marker", "Patrick Hand", cursive; }
#dui .newrec { display: inline-block; background: var(--acc); color: #fff; border-radius: 10px; padding: 1px 10px; font-size: 15px; transform: rotate(3deg); margin-top: 4px; }
#dui .line { margin: 8px 0 12px; color: var(--ink2); }
#dui .line.wr { margin-top: -4px; color: var(--gold); } #dui .line.wr.hot { color: var(--acc); font-weight: 700; }
#dui .nivb { display: block; width: 100%; max-width: 200px; height: 6px; margin: 4px auto 0; border-radius: 4px; background: rgba(var(--inkr),0.18); overflow: hidden; } #dui .nivb i { display: block; height: 100%; background: var(--gold); border-radius: 4px; }
#dui .niv { display: grid; grid-template-columns: 1fr auto; gap: 0 10px; margin: 0 auto 10px; max-width: 260px; text-align: left; font-size: 16px; } #dui .niv b { font-weight: 400; } #dui .niv em { font-style: normal; color: var(--gold); } #dui .niv .nivb { grid-column: 1 / -1; max-width: none; height: 8px; } #dui .niv small { grid-column: 1 / -1; font-size: 15px; color: var(--acc); margin-top: 2px; } #dui .niv.up b { color: var(--acc); font-weight: 700; }
#dui .meta { display: flex; align-items: center; justify-content: center; gap: 8px; width: fit-content; max-width: 100%; margin: 2px auto 14px; padding: 4px 14px; border: 1.5px dashed var(--acc); border-radius: 12px; font-size: 19px; line-height: 1.15; } #dui .meta .ico { width: 20px; height: 20px; color: var(--acc); flex: none; } #dui .low .card.end .meta { margin-bottom: 0; }
#dui .btns { display: flex; gap: 10px; justify-content: center; flex-wrap: wrap; }
#dui .btns .pb { font-size: 20px; flex: 1 1 40%; }
#dui .btns .pb.main { flex-basis: 100%; font-size: 24px; }
#dui .btns .pb[disabled] { opacity: 0.5; }
#dui .btns .pb.shr { display: flex; align-items: center; justify-content: center; gap: 8px; }
#dui .more { font-size: 15px; color: var(--ink2); margin-top: 10px; text-decoration: underline; border: 0; background: none; padding: 6px; }
#dui .det { font-size: 15px; color: var(--ink2); margin-top: 6px; border-top: 1.5px dashed rgba(var(--inkr),0.35); padding-top: 6px; }
@media (prefers-reduced-motion: reduce) { #dui .play { animation: none; } }
html.night #dui .newrec { color: #1a1210; }
`;
const DICO = {
  friends: '<circle cx="8" cy="9" r="3.2"/><circle cx="16.5" cy="9.5" r="2.7"/><path d="M2.5 19c.8-3.4 3-5 5.5-5s4.7 1.6 5.5 5M13.5 15c.8-.7 1.8-1 3-1 2.2 0 3.9 1.4 4.6 4.5"/>',
  flag: '<path d="M6 21V4"/><path d="M6 5h11l-2.5 3.5L17 12H6"/>',
  trophy: '<path d="M7 4h10v4a5 5 0 0 1-10 0z"/><path d="M7 6H4c0 3 1.5 4.5 3.5 4.8M17 6h3c0 3-1.5 4.5-3.5 4.8M12 13v4M8 20h8M9.5 17h5"/>',
  gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v3M12 18.2v3M21.2 12h-3M5.8 12h-3M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1M18.5 18.5l-2.1-2.1M7.6 7.6 5.5 5.5"/>',
  clock: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4.5l3 2M9.5 2.5h5"/>',
  flag: '<path d="M5 21V3.5M5 4c4-2 7 2 13 0v9c-6 2-9-2-13 0"/>',
  free: '<path d="M3 17c3-4 5-4 7 0s4 4 7 0 4-3 4-3"/><circle cx="17" cy="6.5" r="2.6"/>',
  map: '<path d="M3 6l6-2.5 6 2.5 6-2.5v14.5l-6 2.5-6-2.5-6 2.5z"/><path d="M9 3.5v14.5M15 6v14.5"/>',
  two: '<circle cx="8" cy="8" r="3"/><circle cx="16" cy="8" r="3"/><path d="M3 20c.5-3.5 2.5-5.5 5-5.5s4.5 2 5 5.5M11 20c.5-3.5 2.5-5.5 5-5.5s4.5 2 5 5.5"/>',
  vs: '<path d="M4 5l4 10 4-10M20 6.5c-1-1.3-2.4-1.8-3.8-1.4-2.5.7-2.3 3.6.3 4.3 2.7.7 3 3.7.3 4.4-1.5.4-3-.1-4-1.4"/><path d="M4 19h16"/>',
  music: '<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
  fx: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>',
  cam: '<rect x="3" y="7" width="18" height="12" rx="2"/><circle cx="12" cy="13" r="3.5"/><path d="M8.5 7l1.5-3h4l1.5 3"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>',
  ctl: '<rect x="2.5" y="8" width="19" height="10" rx="5"/><path d="M7 11v4M5 13h4"/><circle cx="16" cy="12" r="1"/><circle cx="18" cy="14.5" r="1"/>',
  book: '<path d="M4 5c3-1 6-1 8 1 2-2 5-2 8-1v14c-3-1-6-1-8 1-2-2-5-2-8-1z"/><path d="M12 6v14"/>',
  full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  dl: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/>',
  city: '<path d="M3 21V10h5V4h7v7h6v10z"/><path d="M11 8h1M11 12h1M11 16h1M17 15h1"/>',
  lang: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
  card: '<rect x="3" y="5" width="18" height="14" rx="1.5"/><path d="M13 9h5M13 12h5M13 15h3"/><rect x="5.5" y="8" width="5" height="6" rx=".5"/>',
  slow: '<path d="M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9"/>',
  rain: '<path d="M7 15a4 4 0 0 1 0-8 5 5 0 0 1 9.6-1.4A3.5 3.5 0 1 1 17 15H7M8 18l-1 3M12 18l-1 3M16 18l-1 3"/>',
  home: '<path d="M3.5 11.5 12 4l8.5 7.5"/><path d="M6 10v10h12V10"/><path d="M10 20v-5h4v5"/>',
  lock: '<rect x="5" y="11" width="14" height="9.5" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3M12 15v2"/>',
  flame: '<path d="M12 3c.6 3.4 5.2 5.3 5.2 10.2A5.2 5.2 0 0 1 12 18.500a5.200 5.200 0 0 1-5.200-5.300c0-2.200 1.200-3.500 2.200-4.600.2 1.700.8 2.700 1.700 3.100C10.400 8.600 10.700 5.700 12 3z"/><path d="M8.500 21h7"/>',
  star: '<path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6-5.4-3-5.4 3 1.2-6-4.5-4.2 6.1-.7z"/>',
};
const dico = k => '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">' + DICO[k] + '</svg>';
const desc = s => { s = String(tr(s)).toLowerCase(); s = s.replace(/(^|[.:!?¡¿]\s+|^[¡¿])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()); s = typeof properNames === 'function' ? properNames(s) : s; return typeof modsProper === 'function' ? modsProper(s) : s; };   // cities.js: city and monument names keep their capitals   // the game's capitals, in sentence case
const descName = s => desc(s).replace(/\bmk-ii\b/i, 'MK-II');
const dEsc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const MODE_ICO = { campaign: 'map', time: 'clock', free: 'free', daily: 'flag', coop: 'two', vs: 'vs' };

function duiScreen() {
  if (STYLE.ui !== 'paint' || (typeof posterMode === 'function' && posterMode()) || !renderer) return null;
  if (scene === 'title') {
    if (UI.scr === 'main') return 'home';
    if (UI.scr === 'pick') return UI.pick && UI.pick.what === 'mode' ? 'mode' : 'mon';
    if (UI.scr === 'set') return 'set';
    if (UI.scr === 'postales' && typeof postHtml === 'function') return 'post';   // postales.js
    if (UI.scr === 'install' && typeof instHtml === 'function') return 'inst';   // instalar.js
    if (UI.scr === 'mods') return 'mods';   // mods.js
    if (UI.scr === 'evo' && typeof evoHtml === 'function') return 'evo';   // evolucion.js
    return null;
  }
  if (scene === 'pause' && !NET.lock) return FOTO.on ? null : 'pause';   // foto.js: its own buttons over the picture
  if ((scene === 'over' || scene === 'results') && PL.n <= 1 && !NET.on) return 'end';
  return null;
}
function duiActive() { return !!DUI.scr; }

// ---- what each screen holds ----------------------------------------------------------------------------------
function act(f) { DUI.acts.push(f); return DUI.acts.length - 1; }
function btn(cls, inner, f, more) { return '<button class="' + cls + '" data-a="' + act(f) + '"' + (more || '') + '>' + inner + '</button>'; }
function bars(K) { return '<div class="stats">' + [[t('Vida', 'Health'), 'var(--green)'], [t('Fuerza', 'Strength'), 'var(--acc)'], [t('Velocidad', 'Speed'), 'var(--gold)']].map((r, i) => '<span>' + r[0] + '</span><span class="bar"><i style="width:' + K.stats[i] * 20 + '%;background:' + r[1] + '"></i></span>').join('') + '</div>'; }
function tog(on) { return '<span class="tog' + (on ? ' on' : '') + '"><i></i></span>'; }
function modeLine(m) { // each mode in a few words
  const p = tune.winPercent + '%', min = Math.round(tune.roundTime / 60);
  if (m === 'campaign') { const c = m === mode ? camp : CAMPS.one; return t('Nivel ', 'Level ') + (c.lvl + 1) + ': ' + desc(CAMP_LEVELS[c.lvl].name); }
  if (m === 'time') return t('Derriba el ' + p + ' en ' + min + ' minutos', 'Smash ' + p + ' in ' + min + ' minutes');
  if (m === 'free') return t('Derriba el ' + p + ', sin reloj', 'Smash ' + p + ', no clock');
  if (m === 'daily') return reglaToday() + (rachaN() ? ' · ' + rachaText() : '');   // reglas.js, racha.js
  return desc(modeLines(m)[1].s);
}
function monSwap(d) { cycleMonster(d); }

function homeHtml(sheet) {
  const K = MK(), md = mode;
  let h = '<button type="button" class="blob" data-blob="1" data-a="' + act(() => openScr('pick', { what: twoP() ? 'p0' : 'mon' })) + '" data-lr="mon" aria-label="' + t('Cambiar monstruo', 'Change monster') + '"></button>';
  h += '<div class="logo t">Aplasta <span>Ciudad</span></div>';   // after the window, whose frame reaches it on a short phone, and before the sheet, which covers it
  h += btn('arw al', '‹', () => monSwap(-1), ' aria-label="' + t('Monstruo anterior', 'Previous monster') + '"') + btn('arw ar', '›', () => monSwap(1), ' aria-label="' + t('Monstruo siguiente', 'Next monster') + '"');
  h += '<div class="side">';
  h += '<div class="mname"><b>' + dEsc(descName(K.name)) + '</b><small>' + nivText(monKind) + ' · ' + t('Especial: ', 'Special: ') + dEsc(desc(K.spName)) + (K.parody ? ' · ' + t('Parodia', 'Parody') : '') + '</small>' + nivBar(monKind) + '</div>';   // nivel.js
  if (!twoP() && !RETO.on && !sheet && typeof evoCanBuy === 'function' && evoCanBuy(monKind)) h += evoChip(monKind);   // evolucion.js: only when there is something to get
  h += btn('pb main play', RETO.on ? t('ACEPTAR RETO', 'TAKE IT ON') : t('JUGAR', 'PLAY'), startPlay, ' data-lr="mon" data-first="1"');
  if (RETO.on && !sheet) h += '<div class="hint inst reto"><b>' + dEsc(retoHome()) + '</b><br>' + dEsc(desc(MODE_NAME[md]) + ' · ' + shareCity()) + btn('', t('Quitar', 'Remove'), retoOff) + '</div>';   // reto.js: a friend's challenge
  else if (!DUI.hintOff && !sheet) h += '<div class="hint">' + t('Toca <b>JUGAR</b> para empezar.', 'Tap <b>PLAY</b> to start.') + btn('', t('Entendido', 'Got it'), () => { DUI.hintOff = true; try { localStorage.setItem('aplasta-ciudad-pista-jugar', '1'); } catch (e) { /* no storage */ } }) + '</div>';
  if (!RETO.on || sheet) h += btn('chip', dEsc(desc(MODE_NAME[md]) + (md === 'daily' ? ': ' + reglaLow(reglaDe(today())) : '')) + ' · <u>' + t('cambiar', 'change') + '</u>', () => openScr('pick', { what: 'mode' }));
  if (twoP()) h += '<div class="p2">' + [0, 1].map(i => btn('chip', t('J', 'P') + (i + 1) + ': ' + dEsc(desc(MON[PL.kinds[i]].tag)), () => openScr('pick', { what: 'p' + i }))).join('') + '</div>';
  else if (!RETO.on) h += rachaNudge() && !sheet && DUI.hintOff ? btn('chip fl', dico('flame') + ' ' + rachaText() + ' · <u>' + t('jugar el reto de hoy', "play today's challenge") + '</u>', () => setMode('daily')) : '<div class="goal">' + dEsc(md === 'daily' ? t('La misma ciudad para todos hoy', 'The same city for everyone today') + (rachaN() ? ' · ' + rachaText() : '') : modeLine(md)) + '</div>';
  h += '<div class="icons">' + btn('', '<span>' + dico('friends') + '</span>' + t('Amigos', 'Friends'), () => openScr('friends')) +
    btn('', '<span>' + dico('trophy') + '</span>' + t('Récords', 'Records'), () => { if (typeof wrOn === 'function' && wrOn()) wrOpen('list'); else openScr('records'); }) +
    (typeof postCount === 'function' && postCount() ? btn('', '<span>' + dico('card') + (postUnseen() ? '<em class="dot"></em>' : '') + '</span>' + t('Postales', 'Postcards'), () => openScr('postales')) : '') +   // postales.js
    btn('', '<span>' + dico('gear') + '</span>' + t('Ajustes', 'Settings'), () => openScr('set')) + '</div>';
  if (!sheet && !RETO.on && typeof instNudge === 'function' && instNudge() && DUI.hintOff) h += '<div class="hint inst">' + t('<b>Instálalo</b> como app y juega sin internet.', '<b>Install it</b> as an app and play offline.') + btn('', t('Cómo', 'How'), instOpen) + btn('', t('Ahora no', 'Not now'), instNudgeOff) + '</div>';   // instalar.js, once
  if (!sheet && typeof isOffline === 'function' && isOffline()) h += '<div class="goal">' + t('Sin internet: se juega igual, menos en línea y en la tele.', 'Offline: it still plays, except online and on the TV.') + '</div>';
  h += '</div>';
  if (sheet) {
    const row = (m, name, line) => btn('row' + (m === mode ? ' on' : ''), dico(MODE_ICO[m]) + '<div><b>' + dEsc(name) + '</b><small>' + dEsc(line) + '</small></div>' + (m === mode ? '<span class="end">✓</span>' : ''), () => { setMode(m); goBack(); UI.want = 'play'; }, m === mode ? ' data-first="1"' : '');
    h += '<div class="shade" data-a="' + act(goBack) + '"></div><div class="sheet' + (duiTall() ? '' : ' right') + '"><div class="hd"><div class="grab"></div><h3>' + t('Modo', 'Mode') + '</h3></div><div class="scr">';
    for (const m of ['campaign', 'time', 'free', 'daily']) h += row(m, desc(MODE_NAME[m]), modeLine(m));
    h += btn('row', dico('friends') + '<div><b>' + t('Con amigos', 'With friends') + '</b><small>' + t('2 jugadores', '2 players') + '</small></div><span class="end">›</span>', () => { UI.from.pop(); openScr('friends'); });
    if (!inCamp()) {
      if (mode !== 'daily') {   // cities.js: only their names; the number behind each one never shows
        h += '<div class="sub">' + t('Ciudad', 'City') + '</div><div class="twin" style="flex-wrap:wrap">';
        for (const c of REAL_CITIES) { const L = THEMES[c.key].label; h += btn('opt' + (themeOf(cityNum) === c.key ? ' on' : ''), dEsc(t(L[0], L[1])), () => pickCity(c.key), ' style="flex:1 1 40%"'); }
        h += btn('opt', t('Al azar', 'Random') + ' ↻', otherCity, ' style="flex:1 1 100%"') + '</div>';
        if (climaOf(themeOf(cityNum))) h += '<div class="dim" style="font-size:14px;margin:-4px 0 8px">' + dEsc(climaLine(themeOf(cityNum))) + '</div>';   // clima.js: its weather and hour
      }
      h += '<div class="sub">' + t('Cielo', 'Sky') + '</div><div class="twin">' +
        btn('opt' + (nightStart ? '' : ' on'), dico('sun') + ' ' + t('El suyo', 'Its own'), () => { if (nightStart) toggleNight(); }) +
        btn('opt' + (nightStart ? ' on' : ''), dico('moon') + ' ' + t('Noche', 'Night'), () => { if (!nightStart) toggleNight(); }) + '</div>';
    }
    h += '</div></div>';   // the list, then the sheet
  }
  return h;
}
function monHtml() {
  const what = UI.pick ? UI.pick.what : 'mon', i = what[0] === 'p' ? Number(what[1]) : -1, now = i < 0 ? monKind : PL.kinds[i];
  if (DUI.monI < 0 || DUI.monFor !== what) { DUI.monI = MON_ORDER.indexOf(now); DUI.monFor = what; }
  const k = MON_ORDER[DUI.monI], K = MON[k];
  let h = '<div class="page full mon"><header>' + btn('back', '‹', goBack, ' aria-label="' + t('Volver', 'Back') + '"') + '<b>' + (i < 0 ? t('Tu monstruo', 'Your monster') : t('Monstruo del jugador ', 'Monster of player ') + (i + 1)) + '</b></header></div>';
  h += '<div class="blob" data-blob="1" data-lr="pick"></div>';
  h += btn('arw al', '‹', () => { DUI.monI = (DUI.monI + MON_ORDER.length - 1) % MON_ORDER.length; sfx('ui_change'); }, ' data-lr="pick"') + btn('arw ar', '›', () => { DUI.monI = (DUI.monI + 1) % MON_ORDER.length; sfx('ui_change'); }, ' data-lr="pick"');
  h += '<div class="side mon"><div class="mname"><b>' + dEsc(descName(K.name)) + '</b><small>' + nivText(k) + ' · ' + t('Especial: ', 'Special: ') + dEsc(desc(K.spName)) + '</small>' + nivBar(k) + '</div>';
  const open = i >= 0 || monOpen(k);   // ganar.js
  h += '<div class="dim" style="font-size:16px;max-width:320px">' + dEsc(desc(K.line)) + '</div>' + bars(K);
  if (open && typeof evoChip === 'function') h += evoChip(k);   // evolucion.js
  if (K.parody) h += '<div class="dim" style="font-size:14px;max-width:320px">' + PARODY_NOTE() + '</div>';   // mods.js
  h += '<div class="dots">' + MON_ORDER.map((x, j) => '<i class="' + (i >= 0 || monOpen(x) ? '' : 'lk ') + (j === DUI.monI ? 'on' : '') + '"></i>').join('') + '</div>';
  if (!open) h += '<div class="lockd">' + dico('lock') + ownHow(k) + '</div>' + btn('pb main', t('Ir a la campaña', 'Go to the campaign'), () => { setMode('campaign'); DUI.monI = -1; goBack(); UI.want = 'play'; }, ' data-first="1" data-lr="pick" style="font-size:22px;padding:6px 26px"') + '</div>';
  else h += btn('pb main', k === now ? t('Elegido', 'Picked') : t('Elegir este', 'Pick this one'), () => { if (i < 0) setMonster(k); else setPlayerKind(i, k); DUI.monI = -1; goBack(); }, ' data-first="1" data-lr="pick" style="font-size:24px;padding:6px 34px"') + '</div>';
  return h;
}
function setHtml() {
  const lvl = (label, icon, val, on, flip, step) => '<div class="row">' + dico(icon) + '<div><b>' + label + '</b></div><div class="lvl">' + btn('', '−', () => step(-1), ' aria-label="' + t('Bajar', 'Down') + '"') + btn('opt' + (on ? '' : ''), dEsc(val), flip) + btn('', '+', () => step(1), ' aria-label="' + t('Subir', 'Up') + '"') + '</div></div>';
  const pct = v => v <= 0 ? t('Apagada', 'Off') : Math.round(v * 100) + '%';
  let h = '<div class="page full"><header>' + btn('back', '‹', goBack, ' aria-label="' + t('Volver', 'Back') + '"') + '<b>' + t('Ajustes', 'Settings') + '</b></header><div class="body">';
  h += '<div class="sub">' + t('Idioma', 'Language') + '</div><div class="twin">' + btn('opt' + (LANG === 'es' ? ' on' : ''), 'Español', () => setLang('es'), LANG === 'es' ? ' data-first="1"' : '') + btn('opt' + (LANG === 'en' ? ' on' : ''), 'English', () => setLang('en'), LANG === 'en' ? ' data-first="1"' : '') + '</div>';
  h += '<div class="sub">' + t('Colores', 'Colors') + '</div><div class="twin" style="flex-wrap:wrap;margin-bottom:8px">' + PAL_ORDER.map(p => {
    const c = PALETTES[p].day;
    return btn('opt' + (THEME.pal === p ? ' on' : ''), '<span class="sw"><i style="background:rgb(' + c.paper.join(',') + ')"></i><i style="background:' + c.acc + '"></i><i style="background:' + c.sun + '"></i></span>' + PALETTES[p].name[LANG === 'en' ? 1 : 0].charAt(0) + PALETTES[p].name[LANG === 'en' ? 1 : 0].slice(1).toLowerCase(), () => setTheme(p), ' style="flex:1 1 40%"');
  }).join('') + '</div>';
  h += btn('row', dico('moon') + '<div><b>' + t('Modo noche', 'Night mode') + '</b><small>' + t('Menús oscuros', 'Dark menus') + '</small></div><span class="end">' + tog(THEME.night) + '</span>', () => setTheme(null, !THEME.night));
  h += '<div class="sub">' + t('Sonido', 'Sound') + '</div>';
  h += btn('row', dico('fx') + '<div><b>' + t('Todo el sonido', 'All sound') + '</b><small>' + t('Tecla M', 'M key') + '</small></div><span class="end">' + tog(!muted) + '</span>', () => setMuted(!muted));
  h += lvl(t('Música', 'Music'), 'music', pct(SND.music), SND.music > 0, toggleMusic, stepMusic);
  h += lvl(t('Efectos', 'Effects'), 'fx', pct(SND.sfx), SND.sfx > 0, toggleSfx, stepSfx);
  h += '<div class="sub">' + t('Juego', 'Game') + '</div>';
  h += btn('row', dico('cam') + '<div><b>' + t('Cámara tranquila', 'Calm camera') + '</b><small>' + t('Menos temblor', 'Less shake') + '</small></div><span class="end">' + tog(calm) + '</span>', () => { calm = !calm; });
  h += btn('row', dico('slow') + '<div><b>' + t('Cámara lenta', 'Slow motion') + '</b><small>' + t('En derrumbes grandes', 'On big collapses') + '</small></div><span class="end">' + tog(SLOW.on) + '</span>', () => setSlowOn(!SLOW.on));
  h += btn('row', dico('rain') + '<div><b>' + t('Clima', 'Weather') + '</b><small>' + t('Lluvia, nieve, arena y flores', 'Rain, snow, sand and blossom') + '</small></div><span class="end">' + tog(CLIMA_SET.on) + '</span>', climaToggle);   // clima.js
  h += btn('row', dico('sun') + '<div><b>' + t('Gráficos', 'Graphics') + '</b><small>' + (CAL.mode === 'auto' ? t('Automáticos: lo mejor que tu aparato mueve fluido', 'Automatic: the best your device runs smoothly') : CAL.mode === 'altos' ? t('Altos: todo al máximo', 'High: everything at the top') : t('Ligeros: sin sombras, menos humo', 'Light: no shadows, less smoke')) + '</small></div><span class="end gfx">' + t(CAL.mode === 'auto' ? 'Auto' : CAL.mode === 'altos' ? 'Altos' : 'Ligeros', CAL.mode === 'auto' ? 'Auto' : CAL.mode === 'altos' ? 'High' : 'Light') + '</span>', calCycle);   // calidad.js
  h += btn('row', dico('ctl') + '<div><b>' + t('Controles', 'Controls') + '</b></div><span class="end">›</span>', () => openScr('controls'));
  h += btn('row', dico('star') + '<div><b>' + t('Mods', 'Mods') + '</b><small>' + t('Personajes de parodia', 'Parody characters') + '</small></div><span class="end">›</span>', () => openScr('mods'));
  if (typeof isStandalone === 'function' && !isStandalone()) {
    if (canFullscreen()) h += btn('row', dico('full') + '<div><b>' + t('Pantalla completa', 'Full screen') + '</b></div><span class="end">' + tog(isFull()) + '</span>', toggleFullscreen);
    else if (isIOS()) h += btn('row', dico('full') + '<div><b>' + t('Pantalla completa', 'Full screen') + '</b><small>' + t('Cómo hacerlo en iPhone', 'How to on iPhone') + '</small></div><span class="end">›</span>', () => openScr('home'));
  }
  if (typeof instOpen === 'function' && !isStandalone()) h += btn('row', dico('dl') + '<div><b>' + t('Instalar el juego', 'Install the game') + '</b><small>' + t('Juega sin internet', 'Play offline') + '</small></div><span class="end">›</span>', instOpen);   // instalar.js
  else if (canInstall()) h += btn('row', dico('dl') + '<div><b>' + t('Instalar el juego', 'Install the game') + '</b><small>' + t('Juega sin internet', 'Play offline') + '</small></div>', installGame);
  if (typeof tutReplay === 'function') h += btn('row', dico('book') + '<div><b>' + t('Repetir el tutorial', 'Play the tutorial again') + '</b></div><span class="end">›</span>', () => {   // tutorial.js
    tutReplay();
    if (twoP()) setMode('time');
    UI.from = []; UI.scr = 'main'; UI.pick = null; startPlay();
  });
  h += btn('row', dico('lock') + '<div><b>' + t('Privacidad', 'Privacy') + '</b></div><span class="end">›</span>', privacyOpen);   // nativa.js
  if (campProgress()) {
    const asking = uiT - UI.askT < 3;
    h += btn('row', dico('book') + '<div><b>' + (asking ? t('¿Seguro? Toca otra vez', 'Sure? Tap again') : t('Campaña de cero', 'Restart campaign')) + '</b><small>' + t('Borra el avance: nivel ', 'Erases progress: level ') + (CAMPS.one.lvl + 1) + '</small></div>', () => {
      if (uiT - UI.askT < 3) { restartCampaign(); UI.askT = -9; if (mode === 'campaign') reset(); showBanner('CAMPAÑA DESDE EL NIVEL 1', 1.6, '#ffd34a'); }
      else { UI.askT = uiT; }
    });
  }
  return h + '</div></div>';
}
// MODS (mods.js): switch the six parody characters on or off, and see each one with its special
const PARODY_NOTE = () => t('Personajes de parodia, sin relación con las personas reales.', 'Parody characters, with no relation to the real people.');
function modsHtml() {
  let h = '<div class="page full"><header>' + btn('back', '‹', goBack, ' aria-label="' + t('Volver', 'Back') + '"') + '<b>' + t('Mods', 'Mods') + '</b></header><div class="body">';
  h += '<div class="dim" style="margin:6px 2px 10px">' + PARODY_NOTE() + '</div>';
  h += btn('row' + (MODS.on ? ' on' : ''), dico('star') + '<div><b>' + t('Personajes de parodia', 'Parody characters') + '</b><small>' + t('En todos los modos', 'In every mode') + '</small></div><span class="end">' + tog(MODS.on) + '</span>', () => setMods(!MODS.on), ' data-first="1"');
  h += '<div class="sub">' + t('Quiénes son', 'Who they are') + '</div>';
  for (const k of PARODY_ORDER) {
    const K = MON[k], on = MODS.on && (twoP() ? PL.kinds[0] === k : monKind === k);
    h += btn('row' + (on ? ' on' : '') + (MODS.on ? '' : ' off'), '<div><b>' + dEsc(descName(K.name)) + '</b><small>' + dEsc(desc(K.spLong)) + ' · ' + dEsc(desc(K.line.split(' · ')[1] || '')) + '</small></div>' + (MODS.on ? '<span class="end">' + (on ? '✓' : t('Jugar', 'Play')) + '</span>' : ''), () => {
      if (!MODS.on) { showBanner('ACTIVA LOS PERSONAJES DE PARODIA PRIMERO', 1.6, '#ffd34a'); return; }
      if (twoP()) setPlayerKind(0, k); else setMonster(k);
      UI.from.length = 0; UI.scr = 'main'; UI.pick = null;
    });
  }
  h += '<div class="dim" style="margin:10px 2px 0;font-size:15px">' + t('Con ellos tus partidas no entran a los récords mundiales.', 'Rounds with them do not go into the world records.') + '</div>';
  return h + '</div></div>';
}
function pauseHtml() {
  let h = '<div class="over"><div class="card"><h3 style="text-align:center">' + t('Pausa', 'Paused') + '</h3><div class="col">';
  h += btn('pb main', t('Seguir', 'Resume'), () => { scene = 'play'; }, ' data-first="1"');
  const again = btn('pb', inCamp() ? t('Reintentar nivel', 'Retry level') : t('Reiniciar ciudad', 'Restart city'), () => { reset(); scene = 'play'; });
  h += fotoOk() ? '<div class="twin">' + btn('pb', dico('foto') + ' ' + t('Modo foto', 'Photo mode'), fotoOpen, ' data-key="foto"') + again + '</div>' : again;   // foto.js: side by side, so the card keeps its height
  if (typeof tutOn === 'function' && tutOn()) h += btn('pb', t('Saltar el tutorial', 'Skip the tutorial'), () => { scene = 'play'; tutSkip(); });   // tutorial.js
  h += btn('pb', t('Menú principal', 'Main menu'), toTitle) + '</div><div class="tgs">';
  h += btn('tg' + (SND.music > 0 && !muted ? '' : ' off'), dico('music') + t('Música', 'Music'), () => { if (muted) setMuted(false); toggleMusic(); });
  h += btn('tg' + (SND.sfx > 0 && !muted ? '' : ' off'), dico('fx') + t('Efectos', 'Effects'), () => { if (muted) setMuted(false); toggleSfx(); });
  h += btn('tg' + (calm ? '' : ' off'), dico('cam') + t('Cámara tranquila', 'Calm camera'), () => { calm = !calm; });
  if (inputMode === 'touch' && typeof canFullscreen === 'function' && canFullscreen() && !isStandalone()) h += btn('tg' + (isFull() ? '' : ' off'), dico('full') + t('Pantalla completa', 'Full screen'), toggleFullscreen);
  h += '</div>';
  const gone = TV.on ? teleGone() : '';
  if (gone) h += '<div class="line">' + dEsc(desc(gone)) + '</div>';
  return h + '</div></div>';
}
function endHtml() {
  const st = state, win = scene === 'results';
  const head = win ? winTitle() : HX.why === 'time' ? 'SE ACABÓ EL TIEMPO' : '¡TE DERRIBARON!';
  let h = '<div class="over"><div class="card end"><div><div class="stamp' + (win ? ' win' : '') + '">' + dEsc(desc(head)) + '</div>';
  h += '<div class="score" data-live="1">' + countUp(st.score).toLocaleString(LANG === 'en' ? 'en-US' : 'es-MX') + '</div>';
  if (HX.place > 0) h += '<span class="newrec">' + t('Nuevo récord', 'New record') + (HX.place > 1 ? ' · ' + t('puesto ', 'place ') + HX.place : '') + '</span>';
  h += '<div class="line">' + dEsc(desc(st.gained || '')) + '</div>';
  h += nivEndLine();   // nivel.js: the monster grew
  // one piece of news, the most important; the others wait in the details. And one goal, the nearest (nivel.js)
  const rl = retoEndLine(), wl = typeof wrEndLine === 'function' ? wrEndLine() : null, pl = typeof postEndLine === 'function' ? postEndLine() : '', sl = rachaEndLine();
  const ask = WR.last && WR.last.s === 'need';   // there is a button for that: the line only goes in the details
  const news = [OWN.fresh && [t('¡Nuevo monstruo! ', 'New monster! ') + descName(MON[OWN.fresh].name), 1], rl && [rl[0], rl[1]], wl && wl[2] && !ask && [desc(wl[0]), 1], sl && [sl, 0], pl && [pl, 0], wl && !wl[2] && [desc(wl[0]), 0]].filter(Boolean);
  if (news.length) h += '<div class="line wr' + (news[0][1] ? ' hot' : '') + '">' + dEsc(news[0][0]) + '</div>';
  const goal = rl && !rl[1] ? null : metaCerca(); if (goal) h += '<div class="meta">' + dico('flag') + '<span>' + dEsc(goal.text) + '</span></div>';
  h += '</div><div><div class="btns">';
  const locked = uiT < UI.lockT;
  UI.items.filter(it => it.t === 'btn').forEach((it, j) => { h += btn('pb' + (j === 0 ? ' main' : '') + (it.id === 'share' ? ' shr' : ''), (it.id === 'share' && DICO.share ? dico('share') + ' ' : '') + dEsc(desc(it.label)), () => { if (uiT >= UI.lockT && it.act) it.act(); }, (j === 0 ? ' data-first="1"' : '') + (locked ? ' disabled' : '')); });
  h += '</div>' + btn('more', DUI.det ? t('Ocultar detalles', 'Hide details') : t('Ver detalles', 'See details'), () => { DUI.det = !DUI.det; });
  if (DUI.det) {
    const top = readTop(), best = Math.max(top[0] ? top[0].s : 0, st.score);
    h += '<div class="det">' + news.slice(1).map(x => dEsc(x[0]) + '<br>').join('') + dEsc(desc(downLine())) + '<br>' + dEsc(desc(inCamp() ? 'NIVEL ' + (HX.lvl + 1) + ': ' + CAMP_LEVELS[HX.lvl].name : MODE_NAME[mode])) + ' · ' + t('Mejor: ', 'Best: ') + best + '<br>' + dEsc(desc(MK().tag)) + ' · ' + dEsc(cityLine(cityNum)) + '</div>';
  }
  return h + '</div></div></div>';
}

// ---- layout: over the picture, or the whole screen on an upright phone ------------------------------------------
function duiTall() { return typeof tallTouch === 'function' && tallTouch(); }
function duiLayout() {
  const el = DUI.el, r = stage.getBoundingClientRect(), tall = duiTall(), W = innerWidth, H = innerHeight;
  const box = el.querySelector('.box'); if (!box) return;
  const scr = DUI.scr;
  // the box: the picture's own rectangle, or the whole screen on an upright phone
  const bx = tall ? { l: 0, t: 0, w: W, h: H } : { l: r.left, t: r.top, w: r.width, h: r.height };
  Object.assign(box.style, { left: bx.l + 'px', top: bx.t + 'px', width: bx.w + 'px', height: bx.h + 'px' });
  const q = s => box.querySelector(s), put = (n, o) => { if (n) Object.assign(n.style, o); };
  box.classList.toggle('low', !tall && bx.h < 470);
  const pg = q('.page.full'); if (pg) put(pg, { left: '0', top: '0', width: '100%', height: '100%' });
  const ov = q('.over'); if (ov) put(ov, { left: '0', top: '0', width: '100%', height: '100%' });
  const blob = q('[data-blob]'), side = q('.side'), logo = q('.logo'), al = q('.arw.al'), ar = q('.arw.ar'), hint = q('.hint');
  if (!blob) { DUI.blob = null; return; }
  if (pg && scr === 'mon') put(pg.querySelector('header'), { position: 'relative', zIndex: 1 });   // its title goes over the window's frame
  let b;   // the window of the monster, in the box's pixels
  const k = Math.min(r.width / 384, r.height / 216);
  if (tall) {
    const sh = r.height, top = r.top - bx.t;
    const bh = Math.min(sh * 0.86, 230), bw = bh * 0.82;
    b = { x: r.left + r.width / 2 - bw / 2, y: top + (sh - bh) / 2 + (scr === 'mon' ? 6 : 10), w: bw, h: bh };
    if (logo) put(logo, { left: '0', right: '0', textAlign: 'center', top: Math.max(8, top - 50) + 'px', fontSize: top > 56 ? '34px' : '28px' });
    if (side) put(side, { left: '16px', right: '16px', top: (r.bottom - bx.t + (scr === 'mon' ? 14 : 18)) + 'px', bottom: 'max(14px, var(--sb, env(safe-area-inset-bottom)))', justifyContent: scr === 'mon' ? 'flex-start' : 'space-evenly' });
  } else {
    const half = bx.w * 0.46, bh = Math.min(bx.h * 0.62, half * 1.05), bw = bh * 0.82;
    b = { x: bx.l + half / 2 - bw / 2 + 10, y: bx.t + (bx.h - bh) / 2 + 8, w: bw, h: bh };
    const paper = q('.paper');
    if (paper) put(paper, { left: half + 'px', right: '0', top: '0', bottom: '0' });
    if (logo) put(logo, { left: half + 'px', right: '0', textAlign: 'center', top: Math.max(10, bx.h * 0.05) + 'px', fontSize: Math.min(36, Math.max(24, bx.w * 0.035)) + 'px' });
    if (side) put(side, { left: (half + 16) + 'px', right: '16px', top: (scr === 'mon' ? Math.max(58, bx.h * 0.16) : Math.max(54, bx.h * 0.17)) + 'px', bottom: '10px', justifyContent: 'center', gap: Math.max(6, Math.min(12, bx.h * 0.025)) + 'px' });
    const big = bx.h > 600; box.style.fontSize = big ? '20px' : '';
    box.classList.toggle('big', big); box.classList.toggle('short', bx.h < 470);
  }
  put(blob, { left: (b.x - bx.l) + 'px', top: (b.y - bx.t) + 'px', width: b.w + 'px', height: b.h + 'px' });
  if (al) put(al, { left: (b.x - bx.l - 58) + 'px', top: (b.y - bx.t + b.h / 2 - 23) + 'px' });
  if (ar) put(ar, { left: (b.x - bx.l + b.w + 12) + 'px', top: (b.y - bx.t + b.h / 2 - 23) + 'px' });
  // the window in the HUD's units, where the game draws the turning monster (drawTitleHud)
  const u = x => (x - r.left) / r.width * VIEWW - SAFE_L, v = y => (y - r.top) / r.height * RH;
  DUI.blob = { x: u(b.x), y: v(b.y), w: b.w / r.width * VIEWW, h: b.h / r.height * RH };
  void k;
}

// ---- each step: show the right screen, and read the keys ---------------------------------------------------------
function duiSync() {
  const scr = duiScreen();
  if (!DUI.el) {
    const st = document.createElement('style'); st.textContent = DUI_CSS; document.head.appendChild(st);
    DUI.el = document.createElement('div'); DUI.el.id = 'dui'; DUI.el.hidden = true; document.body.appendChild(DUI.el);
    DUI.el.addEventListener('click', e => {
      if (performance.now() - SW.done < 350) return;   // the lift at the end of a swipe or a drag is not a tap
      const b = e.target.closest('[data-a]'); if (!b || b.disabled) return;
      if (typeof startAudio === 'function') startAudio();
      const f = DUI.acts[Number(b.dataset.a)]; if (!f) return;
      sfx('ui_ok'); DUI.focus = b.dataset.key || null; f(); duiRender(true);
    });
    DUI.el.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      const b = e.target.closest('[data-a]'); if (!b) return;
      for (const x of DUI.el.querySelectorAll('.f')) x.classList.remove('f');
      DUI.kb = false;
    });
    DUI.el.addEventListener('pointerdown', swDown);
    DUI.el.addEventListener('pointermove', swMove);
    DUI.el.addEventListener('pointerup', swUp);
    DUI.el.addEventListener('pointercancel', swUp);
    DUI.el.addEventListener('scroll', e => { if (e.target.nodeType === 1) duiFade(e.target); }, true);   // scroll doesn't bubble: caught on the way down
    addEventListener('resize', () => { if (DUI.scr) setTimeout(() => { duiLayout(); duiFades(); }, 60); });
  }
  if (scr !== DUI.scr) {
    // a list left for one opened on top of it (AJUSTES → MODS) is where it was on the way back; going back from it, it forgets
    const d = UI.from.length;
    if (DUI.scr) { if (d > DUI.depth) DUI.mem[DUI.scr] = { d: DUI.depth, tops: duiTops() }; else delete DUI.mem[DUI.scr]; }
    const m = scr && DUI.mem[scr];
    DUI.restore = m && m.d === d ? m.tops : null;
    if (scr) delete DUI.mem[scr];
    DUI.depth = d;
    DUI.scr = scr; DUI.back = true; DUI.det = false; DUI.fi = null; if (scr !== 'mon') DUI.monI = -1;
  }
  DUI.el.hidden = !scr;
  document.body.classList.toggle('dui', !!scr);
  if (scr) duiRender(false);
}
function duiRender(force) {
  DUI.acts = [];
  const s = DUI.scr;
  const inner = s === 'home' ? homeHtml(false) : s === 'mode' ? homeHtml(true) : s === 'mon' ? monHtml() : s === 'set' ? setHtml() : s === 'mods' ? modsHtml() : s === 'evo' ? evoHtml() : s === 'post' ? postHtml() : s === 'inst' ? instHtml() : s === 'pause' ? pauseHtml() : endHtml();
  const html = '<div class="box ' + s + (duiTall() ? ' tall' : ' wide') + '">' + (s === 'home' || s === 'mode' || s === 'mon' ? (duiTall() ? '' : '<div class="paper"></div>') : '') + inner + '</div>';
  // the same screen keeps its elements (and the focus): only redraw when what it says has changed; a number that
  // counts (data-live) changes in place, so the buttons under a finger stay the same buttons
  const key = html.replace(/data-a="\d+"/g, '').replace(/(data-live="1"[^>]*>)[^<]*/g, '$1');
  if (!force && key === DUI.html && DUI.el.firstChild && DUI.shown === s) { relink(html); if (DUI.back) { DUI.back = false; duiLayout(); duiFades(); } return; }   // shown again as it was: the picture may have moved meanwhile (a round, a turn of the phone)
  DUI.html = key;
  duiPaint(html);
}
function duiPaint(html) { // new elements, with every list where it was (or where it was left, coming back to it)
  const tops = DUI.shown === DUI.scr ? duiTops() : DUI.restore;
  DUI.el.innerHTML = html; DUI.shown = DUI.scr; DUI.restore = null; DUI.back = false;
  duiLayout();
  duiSetTops(tops);
  duiFades();
  duiFocusPaint();
}
function relink(html) { // the handlers changed but not the words: keep the elements, refresh their numbers
  const tmp = document.createElement('div'); tmp.innerHTML = html;
  const a = [...tmp.querySelectorAll('[data-a]')], b = [...DUI.el.querySelectorAll('[data-a]')];
  if (a.length !== b.length) { duiPaint(html); return; }
  a.forEach((n, i) => { b[i].dataset.a = n.dataset.a; });
  const la = tmp.querySelectorAll('[data-live]'), lb = DUI.el.querySelectorAll('[data-live]');
  la.forEach((n, i) => { if (lb[i] && lb[i].textContent !== n.textContent) lb[i].textContent = n.textContent; });
  if (DUI.restore) { duiSetTops(DUI.restore); DUI.restore = null; duiFades(); }   // shown again after a screen drawn on the picture
}

// ---- sliding: lists keep their place and show where they go on; the monster changes with a swipe; the sheet drags away
const DUI_SCROLL = '.sheet .scr, .page .body, .over .card';
function duiScrollers() { return DUI.el ? [...DUI.el.querySelectorAll(DUI_SCROLL)] : []; }
function duiTops() { return duiScrollers().map(n => n.scrollTop); }
function duiSetTops(tops) { if (tops) duiScrollers().forEach((n, i) => { if (tops[i]) n.scrollTop = tops[i]; }); }
function duiFade(n) { // a soft edge at the top or the bottom where the list goes on (the card keeps its own border)
  if (!n.matches || !n.matches('.scr, .page .body')) return;
  const more = n.scrollHeight - n.clientHeight;
  n.classList.toggle('fu', more > 1 && n.scrollTop > 2);
  n.classList.toggle('fd', more > 1 && n.scrollTop < more - 2);
}
function duiFades() { duiScrollers().forEach(duiFade); }
// one finger or the mouse at a time: sideways over the monster's window shows the next one (the arrows do the same);
// the sheet's top edge follows the finger, and far enough, or flicked, the sheet closes
const SW = { id: null, kind: '', el: null, x: 0, y: 0, dx: 0, dy: 0, t: 0, done: -1e9 };
function swDown(e) {
  if (SW.id !== null || (e.pointerType === 'mouse' && e.button !== 0)) return;
  const blob = e.target.closest('[data-blob]'), hd = e.target.closest('.sheet .hd');
  if (!blob && !hd) return;
  Object.assign(SW, { id: e.pointerId, kind: blob ? 'mon' : 'sheet', el: blob || hd.parentNode, x: e.clientX, y: e.clientY, dx: 0, dy: 0, t: performance.now() });
  try { SW.el.setPointerCapture(e.pointerId); } catch (er) { /* fine */ }
}
function swMove(e) {
  if (e.pointerId !== SW.id) return;
  SW.dx = e.clientX - SW.x; SW.dy = e.clientY - SW.y;
  if (SW.kind !== 'sheet') return;
  const right = SW.el.classList.contains('right'), d = Math.max(0, right ? SW.dx : SW.dy);
  SW.el.classList.add('drag');
  SW.el.style.transform = d ? (right ? 'translateX(' : 'translateY(') + d.toFixed(0) + 'px)' : '';
}
function swUp(e) {
  if (e.pointerId !== SW.id) return;
  if (e.type === 'pointerup') { SW.dx = e.clientX - SW.x; SW.dy = e.clientY - SW.y; }   // a slow phone may tell of a quick flick only at its two ends
  const { kind, el, dx, dy } = SW, dt = Math.max(1, performance.now() - SW.t);
  SW.id = null;
  if (kind === 'mon') {
    if (e.type === 'pointercancel' || Math.abs(dx) < 36 || Math.abs(dx) < Math.abs(dy) * 1.3) return;
    SW.done = performance.now();
    const d = dx < 0 ? 1 : -1;   // a finger going left brings the next one, as on a phone's photos
    if (DUI.scr === 'mon') { DUI.monI = (DUI.monI + d + MON_ORDER.length) % MON_ORDER.length; sfx('ui_change'); }
    else if (DUI.scr === 'home') monSwap(d);
    duiRender(true);
    return;
  }
  const right = el.classList.contains('right'), d = right ? dx : dy, size = right ? el.offsetWidth : el.offsetHeight;
  el.classList.remove('drag');
  if (e.type !== 'pointercancel' && (d > Math.min(120, size * 0.3) || (d > 30 && d / dt > 0.5))) {
    SW.done = performance.now();
    el.style.transform = right ? 'translateX(100%)' : 'translateY(100%)';
    setTimeout(() => { if (DUI.scr === 'mode' && UI.scr === 'pick') { goBack(); duiRender(true); } }, 170);
  } else el.style.transform = '';
}
// with a sheet open, only what is on the sheet: the buttons behind it are covered
function duiFocusables() { return [...(DUI.el.querySelector('.sheet') || DUI.el).querySelectorAll('button[data-a], [data-blob][data-a]')].filter(n => !n.disabled && n.offsetParent !== null && !n.closest('.shade')); }
function duiFocusPaint() {
  for (const x of DUI.el.querySelectorAll('.f')) x.classList.remove('f');
  if (!DUI.kb) return;
  const all = duiFocusables();
  let i = DUI.fi === null || DUI.fi === undefined ? all.findIndex(n => n.dataset.first) : DUI.fi;
  if (i < 0 || i >= all.length) i = 0;
  DUI.fi = i;
  if (all[i]) { all[i].classList.add('f'); all[i].scrollIntoView({ block: 'nearest' }); }
}
function duiMove(dx, dy) { // the nearest button that way
  const all = duiFocusables(); if (!all.length) return;
  const cur = all[DUI.fi] || all[0], c = cur.getBoundingClientRect(), cx = c.left + c.width / 2, cy = c.top + c.height / 2;
  let best = -1, bd = 1e9;
  all.forEach((n, i) => {
    if (n === cur) return;
    const r = n.getBoundingClientRect(), x = r.left + r.width / 2 - cx, y = r.top + r.height / 2 - cy;
    const along = dx ? x * dx : y * dy, across = dx ? Math.abs(y) : Math.abs(x);
    if (along <= 4) return;
    const d = along + across * 2.2;
    if (d < bd) { bd = d; best = i; }
  });
  if (best >= 0) { DUI.fi = best; sfx('ui_move'); }
}
// menu.js calls this in place of its own keys while an HTML screen shows
function duiKeys() {
  if (uiT < UI.lockT) return;
  const pad = inputMode === 'pad';
  const up = navRep(NAV_UP), dn = navRep(NAV_DN);   // menu.js: held, they go on down a long list
  const lt = pressed('ArrowLeft') || pressed('KeyA'), rt = pressed('ArrowRight') || pressed('KeyD');
  const ok = pressed('Enter') || pressed('KeyJ') || pressed('NumpadEnter') || (!pad && pressed('Space'));
  const back = pressed('Escape') || pressed('Backspace') || (pad && pressed('Space'));
  if (!(up || dn || lt || rt || ok || back)) return;
  if (!DUI.kb) { DUI.kb = true; duiFocusPaint(); if (!ok && !back) return; }
  const all = duiFocusables(), cur = all[DUI.fi];
  if ((lt || rt) && cur && cur.dataset.lr === 'mon') { monSwap(rt ? 1 : -1); sfx('ui_change'); duiRender(true); return; }
  if ((lt || rt) && cur && cur.dataset.lr === 'pick') { DUI.monI = (DUI.monI + (rt ? 1 : MON_ORDER.length - 1)) % MON_ORDER.length; sfx('ui_change'); duiRender(true); return; }
  if (up) duiMove(0, -1); else if (dn) duiMove(0, 1); else if (lt) duiMove(-1, 0); else if (rt) duiMove(1, 0);
  else if (ok && cur) { cur.click(); return; }
  else if (back) {
    if (scene === 'pause') { scene = 'play'; sfx('ui_back'); }
    else if (DUI.scr === 'post' && PCARD.view) PCARD.view = null;   // postales.js: a postcard in big first
    else if (scene === 'title' && DUI.scr !== 'home') { if (DUI.scr === 'post') postSeen(); goBack(); }
    duiRender(true); return;
  }
  duiFocusPaint();
}
// the title's picture under the HTML: the city, and the monster turning in the window the menu left for it
function duiDrawTitle(g) {
  const s = DUI.scr;
  if (s === 'set' || s === 'post' || s === 'inst' || s === 'mods') { dimAll(0.9); return; }
  g.fillStyle = veil(duiTall() ? 0.08 : 0.12); g.fillRect(-SAFE_L, 0, VIEWW, RH);
  const b = DUI.blob; if (!b) return;
  let kind = monKind;
  if (s === 'mon' && DUI.monI >= 0) kind = MON_ORDER[DUI.monI];
  else if (twoP()) kind = PL.kinds[0];
  g.clearRect(b.x, b.y, b.w, b.h);
  withMon(kind, () => drawMonsterPreview(b.x, b.y, b.w, b.h));
  if (s === 'mon' && !(UI.pick && UI.pick.what[0] === 'p') && !monOpen(kind)) { g.fillStyle = veil(0.62); g.fillRect(b.x, b.y, b.w, b.h); }   // ganar.js: one still to win, in the shade
}
