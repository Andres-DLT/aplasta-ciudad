'use strict';
// No zoom on a phone, while playing or using it as the controller (index.html and c/index.html).
// Safari on iPhone ignores user-scalable=no and, in some versions, touch-action: none, so quick taps on a button
// (or two fingers at once, the stick and a button) could zoom the page and leave the controls out of reach.
// Here: a second tap that comes quickly is not a double tap, two fingers never pinch, and if the page got zoomed
// anyway it goes back to its size at once. The game's own buttons use pointer events, which none of this stops.
(() => {
  const free = t => t && t.closest && t.closest('input, textarea, select');   // typing a code still works as usual
  let lastEnd = 0;
  // a double tap: the second tap's end is cancelled, so it can't zoom (its button already got its press)
  document.addEventListener('touchend', e => {
    const now = e.timeStamp || performance.now();
    if (now - lastEnd < 400 && !free(e.target) && e.cancelable) e.preventDefault();
    lastEnd = now;
  }, { passive: false, capture: true });
  // two fingers or more: no pinch (each finger still moves its own control); one finger: no page scroll
  const list = t => t && t.closest && t.closest('#tlist');   // the menu's big buttons on an upright phone still scroll
  document.addEventListener('touchmove', e => {
    if (!e.cancelable || free(e.target) || (e.touches.length < 2 && list(e.target))) return;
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
