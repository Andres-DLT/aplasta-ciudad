'use strict';
// ?perf=1: a line in the corner with how fast the game draws, to measure each city on a phone. Players never see it.
// Each second: frames per second, the slowest frame, the milliseconds the drawing takes (the GPU included: a one-pixel
// read waits for it), draw calls and triangles of the last frame, and the size of the picture.
(function () {
  if (new URLSearchParams(location.search).get('perf') !== '1' || !renderer) return;
  const box = document.createElement('div');
  box.id = 'perfline';
  box.style.cssText = 'position:fixed;left:4px;top:4px;z-index:99;font:12px/1.3 monospace;color:#fff;background:rgba(0,0,0,0.7);padding:3px 6px;pointer-events:none;white-space:pre';
  document.body.appendChild(box);
  const gl = renderer.getContext(), px = new Uint8Array(4);   // WebGPU has no such wait: its line counts the CPU's part
  renderer.info.autoReset = false;
  const draw0 = drawFrame;
  let frames = 0, worst = 0, drawMs = 0, t0 = performance.now(), last = t0;
  drawFrame = function () {
    renderer.info.reset();
    const a = performance.now();
    draw0();
    if (gl) gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);   // wait for the GPU to finish this frame
    const b = performance.now();
    drawMs += b - a; frames++;
    worst = Math.max(worst, b - last); last = b;
    if (b - t0 >= 1000) {
      const R = renderer.info.render;
      box.textContent = (typeof CITY !== 'undefined' && CITY.theme ? CITY.theme : '') + ' ' + scene +
        '  fps ' + Math.round(frames * 1000 / (b - t0)) + '  peor ' + Math.round(worst) + 'ms  dibujo ' + (drawMs / frames).toFixed(1) + 'ms' +
        '\ncalls ' + R.calls + '  tris ' + Math.round(R.triangles / 1000) + 'k  ' + VW + 'x' + VH + ' q' + QUALITY.toFixed(2) + (typeof CAL !== 'undefined' ? ' nivel ' + CAL.level + '/' + CAL.top + (renderer.isWebGPU ? ' webgpu' : ' webgl') : '');
      window.PERF_LINE = box.textContent;
      frames = 0; worst = 0; drawMs = 0; t0 = b;
    }
  };
})();
