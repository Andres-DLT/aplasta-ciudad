'use strict';
// Graphics quality by device. Four levels: 0 light, 1 medium, 2 high, 3 max. The game starts at a guess from what the
// device says about itself (screen, cores, memory, the GPU's name, whether it has WebGPU), then watches the frames:
// a level that keeps the game under about 45 frames a second for a few seconds steps down, and a level that runs at
// full speed for a good while tries the next one up (a level that was too slow twice is left alone). Each level sets
// a budget: the sun's shadow map (size, softness, how often), smoke and extra sparks, pieces with physics and the last
// pass's effects. The picture's own size keeps its finer control (QUALITY, style.js), which only moves once the level
// can't go lower.
// AJUSTES › Gráficos: AUTOMÁTICO (this), ALTOS (the top level this device can take, still lowering the picture's size
// if it must) or LIGEROS (level 0). Looks only: the round plays out the same at every level, online too.
// ?calidad=0..3 fixes the level (tests and screenshots); ?webgpu=0 leaves WebGPU out of the guess.

const CAL_P = new URLSearchParams(location.search);
const CAL = {
  key: 'aplasta-ciudad-graficos',
  mode: 'auto',          // 'auto' | 'altos' | 'ligeros'
  level: 2, guess: 2, top: 3, forced: CAL_P.has('calidad') ? Math.max(0, Math.min(3, Number(CAL_P.get('calidad')) | 0)) : -1,
  phone: false, ios: false, gpu: '', webgpu: false, adapter: '',
  // what each level allows
  B: [
    { shadow: 0, shadowSize: 1024, shadowQ: 0, shadowEvery: 2, smoke: 0.35, sparks: 0, phys: 0, bloom: 0, ao: 0, maxPix: 1.4e6 },
    { shadow: 1, shadowSize: 1024, shadowQ: 1, shadowEvery: 2, smoke: 0.7, sparks: 0.5, phys: 0.5, bloom: 1, ao: 0, maxPix: 2.2e6 },
    { shadow: 1, shadowSize: 2048, shadowQ: 1, shadowEvery: 1, smoke: 1, sparks: 1, phys: 1, bloom: 1, ao: 1, maxPix: 3.2e6 },
    { shadow: 1, shadowSize: 2048, shadowQ: 2, shadowEvery: 1, smoke: 1.3, sparks: 1.6, phys: 1, bloom: 1, ao: 2, maxPix: 3.7e6 },
  ],
  // the frame watch
  W: { last: 0, avg: 16.7, n: 0, slow: 0, skip: 120, fails: [0, 0, 0, 0], upAt: 0 },
  ready: false,
};
try { const s = localStorage.getItem(CAL.key); CAL.mode = s === 'ligeros' ? 'ligeros' : s === 'altos' ? 'altos' : 'auto'; } catch (e) { /* no storage */ }

// the device's guess: a phone or tablet starts in the middle, a computer high; better or weaker parts move it
function calGuess() {
  const ua = navigator.userAgent || '', cores = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 0;
  CAL.ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  CAL.phone = CAL.ios || /Android|Mobile/.test(ua) || (matchMedia && matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 900);
  CAL.webgpu = CAL_P.get('webgpu') !== '0' && !!navigator.gpu;
  try {
    const gl = renderer && renderer.getContext(), ext = gl && gl.getExtension('WEBGL_debug_renderer_info');
    CAL.gpu = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : (gl ? gl.getParameter(gl.RENDERER) : renderer && renderer.gpuName) || '');
  } catch (e) { CAL.gpu = ''; }
  const g = CAL.gpu.toLowerCase();
  let lv, top = 3;
  if (/swiftshader|llvmpipe|software|basic render/.test(g)) { lv = 0; top = 1; }   // no graphics card at all
  else if (CAL.ios) {
    // every iPhone says "Apple GPU": the screen and WebGPU tell the newer, bigger ones apart (a Pro Max is 440 x 956)
    const big = Math.min(screen.width, screen.height) >= 428, small = Math.min(screen.width, screen.height) < 390;
    lv = CAL.webgpu && big ? 2 : small ? 1 : CAL.webgpu ? 2 : 1;
    top = CAL.webgpu ? 3 : 2;
  } else if (CAL.phone) {
    // Android: the GPU's name says most; few cores or little memory, a modest phone
    const strong = /adreno \(tm\) (7[3-9]\d|8\d\d)|adreno.*\b(7[3-9]\d|8\d\d)\b|immortalis|mali-g7[1-9]\d|mali-g9\d\d|xclipse/.test(g);
    const weak = /adreno.*\b([1-5]\d\d|6[0-3]\d)\b|mali-(4|t|g5[0-2]|g3)|powervr|sgx/.test(g) || cores <= 4 || (mem && mem <= 3);
    lv = weak ? 0 : strong ? 2 : 1;
    top = weak ? 1 : strong ? 3 : 2;
  } else {
    // a computer: a graphics card of its own goes to the top; a laptop's built-in one starts high
    const card = /nvidia|geforce|rtx|radeon|amd|apple m\d|apple gpu/.test(g);
    lv = card ? 3 : 2;
    if (cores <= 4) lv = Math.min(lv, 1);
  }
  CAL.guess = lv; CAL.top = top;
}
// webgpu.js: once WebGPU has started it knows the GPU's name, which the first guess (made before it) didn't have
function calGpu() {
  if (!CAL.ready) return;
  const g0 = CAL.guess, t0 = CAL.top;
  calGuess();
  if (CAL.guess === g0 && CAL.top === t0) return;
  if (CAL.forced < 0 && CAL.mode === 'auto') calSet(CAL.guess); else calSet(CAL.level);
}
// WebGPU's own adapter, where there is one, says more than WebGL's name (a fallback adapter is a software one)
function calAdapter() {
  if (!CAL.webgpu || !navigator.gpu.requestAdapter) return;
  navigator.gpu.requestAdapter({ powerPreference: 'high-performance' }).then(a => {
    if (!a) { CAL.webgpu = false; return; }
    const i = a.info || {};
    CAL.adapter = [i.vendor, i.architecture, i.device].filter(Boolean).join(' ');
    if (a.isFallbackAdapter || (i.isFallbackAdapter)) { CAL.webgpu = false; CAL.top = Math.min(CAL.top, 1); calSet(Math.min(CAL.level, 1)); return; }
    // a computer with a real card, seen by WebGPU: the top is open from the start
    if (!CAL.phone && /nvidia|amd|apple|intel-gen-1[2-9]|xe/.test(CAL.adapter.toLowerCase()) && CAL.mode === 'auto' && CAL.forced < 0) calSet(Math.max(CAL.level, /nvidia|amd|apple/.test(CAL.adapter.toLowerCase()) ? 3 : 2));
  }).catch(() => { CAL.webgpu = false; });
}
function calInit() {
  if (CAL.ready) return;
  CAL.ready = true;
  calGuess();
  CAL.level = calStart();
  calAdapter();
  calApply();
}
function calStart() {
  if (CAL.forced >= 0) return CAL.forced;
  if (CAL.mode === 'ligeros') return 0;
  if (CAL.mode === 'altos') return CAL.top;
  return CAL.guess;
}
// what the level asks for right now
function cal() { if (!CAL.ready) calInit(); return CAL.B[CAL.level]; }
function calLevel() { if (!CAL.ready) calInit(); return CAL.level; }
// a level for everything that must play out the same on every phone (online, the phones as controllers, tests by hand):
// the physics of the pieces uses this one, so both phones' random numbers stay in step
function calShared() { return (typeof NET !== 'undefined' && NET.lock) || (typeof MANUAL !== 'undefined' && MANUAL); }
function calSet(lv) {
  lv = Math.max(0, Math.min(CAL.top, lv));
  if (lv === CAL.level) return;
  CAL.level = lv;
  CAL.W.skip = 120; CAL.W.n = 0; CAL.W.slow = 0;
  calApply();
}
// the parts that need telling: the shadow map's size, the picture's top size
function calApply() {
  const B = CAL.B[CAL.level];
  if (typeof SHADOW !== 'undefined' && SHADOW.size !== B.shadowSize) { SHADOW.size = B.shadowSize; if (SHADOW.rt) { SHADOW.rt.dispose(); SHADOW.rt = null; } }
  if (typeof SHARED !== 'undefined' && SHARED.uShadowQ) SHARED.uShadowQ.value = B.shadowQ;
  if (typeof styleResize === 'function' && typeof lastCss !== 'undefined' && typeof VW !== 'undefined') { VW = 0; styleResize(lastCss[0], lastCss[1]); }
}
// Ajustes › Gráficos: automático → altos → ligeros → automático
function calCycle() {
  CAL.mode = CAL.mode === 'auto' ? 'altos' : CAL.mode === 'altos' ? 'ligeros' : 'auto';
  try { localStorage.setItem(CAL.key, CAL.mode); } catch (e) { /* no storage */ }
  if (CAL.forced < 0) calSet(CAL.mode === 'auto' ? CAL.guess : calStart());
  if (typeof sfx === 'function') sfx('ui_change');
}
function calName() { return CAL.mode === 'auto' ? 'AUTOMÁTICO' : CAL.mode === 'altos' ? 'ALTOS' : 'LIGEROS'; }

// Each frame (style.js watchFrames calls this first): true when the level moved, so the picture's size waits.
// Under about 45 frames a second for three seconds: a level down. At full speed for 20 seconds: a level up, if that
// level hasn't been too slow twice already. ALTOS only comes down; LIGEROS and ?calidad= never move.
function calWatch(now) {
  if (!CAL.ready) calInit();
  const W = CAL.W, dt = now - W.last;
  W.last = now;
  if (CAL.forced >= 0 || CAL.mode === 'ligeros') return false;
  if (dt > 200 || document.hidden) { W.skip = 60; return false; }
  if (W.skip > 0) { W.skip--; W.n = 0; W.avg = 16.7; return false; }
  W.avg += (dt - W.avg) * 0.04;
  W.n++;
  W.slow = W.avg > 22 ? W.slow + 1 : 0;
  if (W.n > 120 && W.slow > 150 && CAL.level > 0) {
    W.fails[CAL.level]++;
    calSet(CAL.level - 1);
    W.upAt = now + 30000;
    return true;
  }
  if (CAL.mode === 'auto' && W.n > 1200 && W.avg < 17.6 && CAL.level < CAL.top && now > W.upAt && W.fails[CAL.level + 1] < 2 && (typeof QUALITY !== 'number' || QUALITY >= 0.99)) {
    calSet(CAL.level + 1);
    W.upAt = now + 20000;
    return true;
  }
  return false;
}
// the old switch of the fire's smoke (fx.js): how much smoke to draw
function gfxSmoke() { return cal().smoke * (typeof QUALITY === 'number' && QUALITY < 0.75 ? 0.6 : 1); }
