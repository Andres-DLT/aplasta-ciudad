'use strict';
// No zoom on a phone, while playing or using it as the controller (index.html and c/index.html).
// Safari on iPhone ignores user-scalable=no and, in some versions, touch-action: none, so quick taps on a button
// (or two fingers at once, the stick and a button) could zoom the page and leave the controls out of reach.
// Here: a second tap that comes quickly is not a double tap, two fingers never pinch, and if the page got zoomed
// anyway it goes back to its size at once. The game's own buttons use pointer events, which none of this stops.
// One finger in a list that really scrolls (the menus' pages and sheets, the records, the share card) moves it as usual.
(() => {
  const free = t => t && t.closest && t.closest('input, textarea, select');   // typing a code still works as usual
  const menuBtn = t => t && t.closest && t.closest('#dui [data-a], #tlist button, #foto button');   // the menus answer a click, not a press
  // the list under the finger, if it has more to show than fits: then a drag scrolls it
  const OVER = /(auto|scroll)/;
  const scrolls = t => {
    for (let n = t && t.nodeType === 1 ? t : t && t.parentElement; n && n !== document.body && n !== document.documentElement; n = n.parentElement) {
      if (n.scrollHeight <= n.clientHeight + 1 && n.scrollWidth <= n.clientWidth + 1) continue;
      const s = getComputedStyle(n);
      if ((OVER.test(s.overflowY) && n.scrollHeight > n.clientHeight + 1) || (OVER.test(s.overflowX) && n.scrollWidth > n.clientWidth + 1)) return true;
    }
    return false;
  };
  let lastEnd = 0, sx = 0, sy = 0, moved = false, scrollOk = false;
  document.addEventListener('touchstart', e => {
    const p = e.touches[0];
    if (e.touches.length === 1 && p) { sx = p.clientX; sy = p.clientY; moved = false; }
    scrollOk = e.touches.length === 1 && scrolls(e.target);   // decided once, as the finger lands
  }, { passive: true, capture: true });
  // a double tap: the second tap's end is cancelled, so it can't zoom (a game button already got its press, a menu
  // button gets its click here). A drag or a scroll is not a tap, so a tap right after one counts as a first tap.
  document.addEventListener('touchend', e => {
    if (moved) return;
    const now = e.timeStamp || performance.now();
    if (now - lastEnd < 400 && !free(e.target) && e.cancelable) {
      e.preventDefault();
      const b = menuBtn(e.target);
      if (b && !b.disabled) b.click();
    }
    lastEnd = now;
  }, { passive: false, capture: true });
  // two fingers or more: no pinch (each finger still moves its own control); one finger: no page scroll, unless the
  // list under it scrolls
  document.addEventListener('touchmove', e => {
    const p = e.touches[0];
    if (p && !moved && Math.hypot(p.clientX - sx, p.clientY - sy) > 10) moved = true;
    if (!e.cancelable || free(e.target) || (e.touches.length < 2 && scrollOk)) return;
    e.preventDefault();
  }, { passive: false, capture: true });
  for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, e => e.preventDefault(), { passive: false, capture: true });
  document.addEventListener('dblclick', e => { if (!free(e.target)) e.preventDefault(); }, { passive: false, capture: true });
  // zoomed anyway (an older iPhone, an accessibility zoom): back to the page's own size
  const vv = window.visualViewport, meta = document.querySelector('meta[name=viewport]');
  if (vv && meta) {
    const base = meta.getAttribute('content');
    let fixing = false;
    const unzoom = () => {
      if (fixing || vv.scale <= 1.02 || document.activeElement && free(document.activeElement)) return;
      fixing = true;
      meta.setAttribute('content', base.replace(/maximum-scale=[^,]*/, 'maximum-scale=1.0001'));   // a change makes Safari read it again
      setTimeout(() => { meta.setAttribute('content', base); fixing = false; window.scrollTo(0, 0); }, 60);
    };
    vv.addEventListener('resize', unzoom);
    setInterval(unzoom, 500);
  }
})();
