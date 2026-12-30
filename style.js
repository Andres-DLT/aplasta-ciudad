'use strict';
// The look of the game. Every mesh is drawn by the shaders in ps1.js; a style changes how they shade
// (light, shadows, texture detail), the sky, the size of the picture and a last full-screen pass
// (outlines, glow, colour, rain). ?style= picks one: ps1 (the original), toon, voxel, lowpoly, cine.

const STYLES = {
  // the original: a 384 x 216 picture, wobbling vertices, dithered colour
  ps1: { id: 0, name: 'PS1', hiRes: false },
  // cartoon: bright flat colour, two tones of light, black outlines, crisp shadows
  toon: {
    id: 1, name: 'CARICATURA', hiRes: true, detail: 0.15, pattern: 0.3, glowK: 0.55, shadow: 1, shadowSoft: 0,
    tod: {
      A: { sun: [1.05, 0.95, 0.80], amb: [0.62, 0.62, 0.72], hor: [0.78, 0.90, 1.00], mid: [0.45, 0.70, 0.98], top: [0.20, 0.45, 0.92], dir: [0.65, 0.70, -0.20], near: 110, far: 330 },
      B: { sun: [0.55, 0.50, 0.85], amb: [0.32, 0.30, 0.52], hor: [0.95, 0.55, 0.45], mid: [0.48, 0.32, 0.62], top: [0.12, 0.12, 0.35], dir: [-0.40, 0.62, -0.30], near: 90, far: 280 },
    },
    post: { outline: 1, outlineCol: [0.08, 0.05, 0.12], outlineThr: 0.035, bloom: 0.25, bloomThr: 0.85, sat: 1.35, contrast: 1.05, vignette: 0.12, grain: 0, rain: 0, lift: [0, 0, 0], gain: [1, 1, 1] },
  },
  // blocks: every surface is a grid of little cubes with bevelled edges, clear daylight, hard shadows
  voxel: {
    id: 2, name: 'BLOQUES', hiRes: true, detail: 1.0, pattern: 0.8, glowK: 0.35, shadow: 1, shadowSoft: 1,
    tod: {
      A: { sun: [1.10, 1.00, 0.86], amb: [0.50, 0.55, 0.68], hor: [0.74, 0.86, 0.98], mid: [0.50, 0.72, 0.96], top: [0.30, 0.52, 0.90], dir: [0.60, 0.72, -0.25], near: 120, far: 340 },
      B: { sun: [0.40, 0.45, 0.80], amb: [0.22, 0.24, 0.42], hor: [0.30, 0.22, 0.40], mid: [0.12, 0.14, 0.32], top: [0.04, 0.05, 0.16], dir: [-0.40, 0.62, -0.30], near: 80, far: 260 },
    },
    post: { outline: 0, bloom: 0.30, bloomThr: 0.80, sat: 1.15, contrast: 1.08, vignette: 0.18, grain: 0, rain: 0, lift: [0, 0, 0], gain: [1, 1, 1] },
  },
  // low poly: clean flat faces, soft light and soft shadows, a warm golden hour
  lowpoly: {
    id: 3, name: 'LOW POLY', hiRes: true, detail: 0.10, pattern: 0.2, glowK: 0.30, shadow: 1, shadowSoft: 2,
    tod: {
      A: { sun: [1.15, 0.86, 0.62], amb: [0.52, 0.50, 0.62], hor: [1.00, 0.76, 0.58], mid: [0.72, 0.68, 0.82], top: [0.36, 0.48, 0.78], dir: [0.80, 0.42, -0.30], near: 100, far: 360 },
      B: { sun: [0.40, 0.46, 0.78], amb: [0.22, 0.24, 0.40], hor: [0.42, 0.30, 0.46], mid: [0.16, 0.17, 0.36], top: [0.05, 0.07, 0.18], dir: [-0.40, 0.62, -0.30], near: 80, far: 280 },
    },
    post: { outline: 0, bloom: 0.35, bloomThr: 0.78, sat: 1.0, contrast: 1.02, vignette: 0.22, grain: 0, rain: 0, lift: [0.02, 0.01, 0.03], gain: [1.02, 1.0, 0.97] },
  },
  // cinematic: a wet city at night, rain, neon, strong glow and deep shadows
  cine: {
    id: 4, name: 'CINEMÁTICO', hiRes: true, detail: 0.6, pattern: 0.7, glowK: 0.25, shadow: 0, shadowSoft: 0, night: true,
    tod: {
      A: { sun: [0.32, 0.42, 0.62], amb: [0.14, 0.17, 0.26], hor: [0.12, 0.13, 0.20], mid: [0.06, 0.07, 0.12], top: [0.02, 0.025, 0.05], dir: [-0.40, 0.70, -0.30], near: 30, far: 210 },
      B: { sun: [0.22, 0.28, 0.48], amb: [0.09, 0.10, 0.18], hor: [0.10, 0.08, 0.14], mid: [0.04, 0.04, 0.09], top: [0.01, 0.015, 0.04], dir: [-0.40, 0.70, -0.30], near: 25, far: 190 },
    },
    post: { outline: 0, bloom: 0.95, bloomThr: 0.55, sat: 1.12, contrast: 1.18, vignette: 0.55, grain: 0.05, rain: 1.4, lift: [0.0, 0.02, 0.04], gain: [1.08, 1.0, 0.92] },
  },
  // toy model: shiny plastic in bright daylight, the top and bottom of the picture out of focus like a miniature
  toy: {
    id: 5, name: 'MAQUETA', hiRes: true, detail: 0.12, pattern: 0.25, glowK: 0.35, shadow: 1, shadowSoft: 1.5,
    tod: {
      A: { sun: [1.10, 1.02, 0.92], amb: [0.55, 0.58, 0.68], hor: [0.80, 0.90, 1.00], mid: [0.55, 0.75, 0.98], top: [0.32, 0.55, 0.95], dir: [0.55, 0.78, -0.30], near: 140, far: 380 },
      B: { sun: [0.50, 0.50, 0.85], amb: [0.28, 0.28, 0.46], hor: [0.80, 0.50, 0.45], mid: [0.40, 0.30, 0.60], top: [0.10, 0.10, 0.30], dir: [-0.40, 0.62, -0.30], near: 100, far: 300 },
    },
    post: { outline: 0, bloom: 0, bloomThr: -1, tilt: 1, sat: 1.35, contrast: 1.06, vignette: 0.15, grain: 0, rain: 0, lift: [0, 0, 0], gain: [1.02, 1.0, 0.98] },
  },
  // comic book: thick ink lines, flat colour, dots in the shade, on warm paper
  comic: {
    id: 6, name: 'CÓMIC', hiRes: true, detail: 0.08, pattern: 0.25, glowK: 0.5, shadow: 1, shadowSoft: 0,
    tod: {
      A: { sun: [1.05, 0.98, 0.85], amb: [0.62, 0.60, 0.66], hor: [0.98, 0.90, 0.70], mid: [0.55, 0.78, 0.95], top: [0.25, 0.55, 0.90], dir: [0.60, 0.72, -0.30], near: 120, far: 360 },
      B: { sun: [0.55, 0.50, 0.80], amb: [0.32, 0.30, 0.48], hor: [0.95, 0.55, 0.40], mid: [0.45, 0.30, 0.55], top: [0.12, 0.12, 0.32], dir: [-0.40, 0.62, -0.30], near: 100, far: 300 },
    },
    post: { outline: 1, outlineCol: [0.06, 0.04, 0.06], outlineThr: 0.025, outlineK: 1.8, bloom: 0, bloomThr: 1, poster: 7, paper: 1, sat: 1.30, contrast: 1.12, vignette: 0.0, grain: 0, rain: 0, lift: [0, 0, 0], gain: [1.0, 0.98, 0.92] },
  },
  // watercolour: soft painted washes that wobble and bleed, on paper, with a pencil-brown line
  paint: {
    id: 7, name: 'ACUARELA', hiRes: true, ui: 'paint', detail: 0.15, pattern: 0.35, glowK: 0.35, shadow: 1, shadowSoft: 2,
    tod: {
      A: { sun: [1.05, 0.92, 0.78], amb: [0.62, 0.60, 0.66], hor: [0.98, 0.88, 0.76], mid: [0.72, 0.80, 0.90], top: [0.48, 0.62, 0.84], dir: [0.65, 0.60, -0.30], near: 90, far: 320 },
      B: { sun: [0.50, 0.50, 0.80], amb: [0.30, 0.30, 0.46], hor: [0.75, 0.55, 0.55], mid: [0.40, 0.36, 0.55], top: [0.16, 0.16, 0.34], dir: [-0.40, 0.62, -0.30], near: 80, far: 280 },
    },
    post: { outline: 1, outlineCol: [0.32, 0.22, 0.15], outlineThr: 0.04, outlineK: 0.9, outlineA: 0.5, pencil: 1, bloom: 0, bloomThr: -1, wobble: 1, bleed: 0.28, paper: 2, poster: 8, posterMix: 0.35, pool: 1, mottle: 1, sat: 1.05, contrast: 0.98, vignette: 0.08, grain: 0, rain: 0, lift: [0.035, 0.03, 0.015], gain: [1.0, 0.99, 0.96] },
  },
  // neon retro: a violet night, a striped sun on the horizon, glowing grid streets and outlines
  synth: {
    id: 8, name: 'NEÓN RETRO', hiRes: true, detail: 0.3, pattern: 0.4, glowK: 0.3, shadow: 0, night: true,
    tod: {
      A: { sun: [0.55, 0.30, 0.70], amb: [0.30, 0.20, 0.42], hor: [0.95, 0.30, 0.55], mid: [0.40, 0.10, 0.45], top: [0.06, 0.02, 0.16], dir: [0.0, 0.25, -1.0], near: 70, far: 330 },
      B: { sun: [0.45, 0.25, 0.65], amb: [0.24, 0.16, 0.36], hor: [0.80, 0.22, 0.48], mid: [0.32, 0.08, 0.38], top: [0.04, 0.01, 0.12], dir: [0.0, 0.25, -1.0], near: 60, far: 300 },
    },
    post: { outline: 1, outlineCol: [0.25, 0.95, 1.0], outlineThr: 0.035, outlineK: 1.0, bloom: 1.1, bloomThr: 0.45, sat: 1.25, contrast: 1.10, vignette: 0.35, grain: 0, rain: 0, lift: [0.02, 0.0, 0.04], gain: [1.0, 0.95, 1.05] },
  },
  // old monster film: black and white, scratched and flickering, with black bars
  film: {
    id: 9, name: 'PELÍCULA CLÁSICA', hiRes: true, detail: 0.5, pattern: 0.6, glowK: 0.4, shadow: 1, shadowSoft: 1,
    tod: {
      A: { sun: [1.10, 1.05, 1.0], amb: [0.45, 0.45, 0.48], hor: [0.78, 0.78, 0.80], mid: [0.62, 0.64, 0.68], top: [0.42, 0.44, 0.48], dir: [0.55, 0.62, -0.45], near: 60, far: 260 },
      B: { sun: [0.55, 0.55, 0.62], amb: [0.22, 0.22, 0.26], hor: [0.35, 0.35, 0.38], mid: [0.20, 0.20, 0.24], top: [0.08, 0.08, 0.10], dir: [-0.40, 0.62, -0.30], near: 50, far: 220 },
    },
    post: { outline: 0, bloom: 0.25, bloomThr: 0.85, film: 1, sat: 0.0, contrast: 1.35, vignette: 0.55, grain: 0.10, rain: 0, lift: [0.0, 0.0, 0.0], gain: [1.05, 1.02, 0.96] },
  },
  // pastel: no texture at all, soft colours washed with white, lavender shadows
  pastel: {
    id: 10, name: 'PASTEL', hiRes: true, detail: 0.0, pattern: 0.0, glowK: 0.3, shadow: 1, shadowSoft: 2.5,
    tod: {
      A: { sun: [1.00, 0.95, 0.90], amb: [0.72, 0.70, 0.80], hor: [1.00, 0.86, 0.86], mid: [0.82, 0.84, 0.96], top: [0.62, 0.72, 0.95], dir: [0.60, 0.65, -0.35], near: 110, far: 380 },
      B: { sun: [0.50, 0.50, 0.80], amb: [0.36, 0.34, 0.52], hor: [0.80, 0.60, 0.70], mid: [0.48, 0.42, 0.66], top: [0.20, 0.20, 0.42], dir: [-0.40, 0.62, -0.30], near: 90, far: 300 },
    },
    post: { outline: 0, bloom: 0.15, bloomThr: 0.9, sat: 0.95, contrast: 0.95, vignette: 0.08, grain: 0, rain: 0, lift: [0.04, 0.03, 0.05], gain: [1.0, 1.0, 1.0] },
  },
};
const STYLE = STYLES[window.FORCE_STYLE] || STYLES[new URLSearchParams(location.search).get('style')] || STYLES.paint;   // FORCE_STYLE: a page that sets its own
const HIRES = !!STYLE.hiRes;

// ---- AJUSTES › Gráficos (calidad.js): AUTOMÁTICO, ALTOS or LIGEROS. GFX.hi stays for what only asks "high or not".
const GFX = { get hi() { return cal().shadow > 0; } };
function gfxToggle() { calCycle(); }

// ---- shadows: the scene's depth seen from the sun, read back by the world shader -------------------------
const SHADOW = { size: 2048, rt: null, cam: null, mat: null, radius: 95 };
function shadowSetup() {
  if (!STYLE.shadow || SHADOW.rt) return;
  const S = SHADOW.size;
  SHADOW.rt = new THREE.WebGLRenderTarget(S, S, { depthBuffer: true });
  SHADOW.rt.depthTexture = new THREE.DepthTexture(S, S);
  SHADOW.rt.depthTexture.type = THREE.UnsignedIntType;
  SHADOW.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 500);
  SHADOW.mat = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
}
const _shHide = [];
function renderShadows(scene, focus) {
  if (!STYLE.shadow || !renderer) return;
  const B = cal();
  if (!B.shadow) { SHARED.uShadowOn.value = 0; return; }   // light graphics: no shadow map at all
  shadowSetup();
  // a lower level, or a device that can't keep up (the picture already shrank), redraws the sun's map every other
  // frame: the city's shadows barely move, and the monster's lags a thirtieth of a second
  SHADOW.tick = (SHADOW.tick || 0) + 1;
  if ((B.shadowEvery > 1 || QUALITY < 0.9) && SHADOW.tick % 2 && SHARED.uShadowOn.value) return;
  const c = SHADOW.cam, R = SHADOW.radius, L = SHARED.uLightDir.value;
  // the camera stands up the light from the middle of the view; it snaps to whole texels so the edges don't crawl
  const texel = (2 * R) / SHADOW.size;
  const fx = Math.round(focus[0] / texel) * texel, fz = Math.round(focus[2] / texel) * texel;
  c.left = -R; c.right = R; c.top = R; c.bottom = -R; c.near = 1; c.far = 520;
  c.position.set(fx + L.x * 240, L.y * 240, fz + L.z * 240);
  c.up.set(0, 1, 0);
  c.lookAt(fx, 0, fz);
  c.updateProjectionMatrix(); c.updateMatrixWorld();
  // what never casts a shadow: the sky, the sprites, glows and beams (anything see-through)
  _shHide.length = 0;
  scene.traverse(o => {
    if (!o.visible || !o.material) return;
    const m = o.material;
    if (o.userData.noShadow || m.transparent || m.side === THREE.BackSide || (m.uniforms && (m.uniforms.uAtlas || m.uniforms.uBeam)) || (m.uniforms && m.uniforms.uAlpha && m.uniforms.uAlpha.value < 0.99)) { o.visible = false; _shHide.push(o); }
  });
  const prevT = renderer.getRenderTarget(), prevO = scene.overrideMaterial;
  scene.overrideMaterial = SHADOW.mat;
  renderer.setRenderTarget(SHADOW.rt);
  renderer.clear(false, true, false);
  renderer.render(scene, c);
  scene.overrideMaterial = prevO;
  renderer.setRenderTarget(prevT);
  for (const o of _shHide) o.visible = true;
  SHARED.uShadowMap.value = SHADOW.rt.depthTexture;
  SHARED.uShadowMat.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
  SHARED.uShadowOn.value = 1;
  SHARED.uShadowTexel.value = 1 / SHADOW.size;
}

// ---- the last pass: the picture is drawn into a target, then outlined, glowed, graded and rained on -------------
const POST_VERT = `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;
const BRIGHT_FRAG = `
uniform sampler2D uTex;
uniform vec2 uTexel;
uniform float uThr;
varying vec2 vUv;
void main() {
  vec3 c = vec3(0.0);
  c += texture2D(uTex, vUv + uTexel * vec2(-1.0, -1.0)).rgb;
  c += texture2D(uTex, vUv + uTexel * vec2( 1.0, -1.0)).rgb;
  c += texture2D(uTex, vUv + uTexel * vec2(-1.0,  1.0)).rgb;
  c += texture2D(uTex, vUv + uTexel * vec2( 1.0,  1.0)).rgb;
  c *= 0.25;
  float l = max(c.r, max(c.g, c.b));
  gl_FragColor = vec4(c * smoothstep(uThr, uThr + 0.25, l), 1.0);
}
`;
// what burns: bright and warm (fire, embers, explosions, the beam), never the white of the paper or of the sky
const HOT_FRAG = `
uniform sampler2D uTex;
uniform vec2 uTexel;
varying vec2 vUv;
void main() {
  vec3 c = vec3(0.0);
  c += texture2D(uTex, vUv + uTexel * vec2(-1.0, -1.0)).rgb;
  c += texture2D(uTex, vUv + uTexel * vec2( 1.0, -1.0)).rgb;
  c += texture2D(uTex, vUv + uTexel * vec2(-1.0,  1.0)).rgb;
  c += texture2D(uTex, vUv + uTexel * vec2( 1.0,  1.0)).rgb;
  c *= 0.25;
  float hi = max(c.r, max(c.g, c.b)), lo = min(c.r, min(c.g, c.b));
  float chroma = (hi - lo) / max(hi, 0.001);
  float k = smoothstep(0.6, 0.95, hi) * smoothstep(0.35, 0.7, chroma);
  gl_FragColor = vec4(c * k, 1.0);
}
`;
// ---- the weather over the picture (clima.js): uWx is rain, snow, sand and petals, each 0 to 1 -----------------------
// wxOver gives what lies over the picture, premultiplied: rgb already times its alpha. far: 0 near, 1 the sky
const WX_GLSL = `
uniform vec4 uWx;
uniform vec3 uWxTint;
float wxH(vec2 p) { p = fract(p * vec2(233.34, 851.73)); p += dot(p, p + 23.45); return fract(p.x * p.y); }
vec4 wxPut(vec4 o, vec3 col, float a) { a = clamp(a, 0.0, 1.0); return vec4(col * a, a) + o * (1.0 - a); }
vec4 wxOver(vec2 uv, vec2 texel, float t, float far) {
  vec2 P = uv / texel * (720.0 * texel.y);   // the same weather at any picture size, in pixels of a 720-high picture
  vec4 o = vec4(0.0);
  if (uWx.z > 0.0) {
    // sand: a warm haze, thicker in the distance, and streaks blown across from the desert
    o = wxPut(o, uWxTint, uWx.z * (0.16 + 0.5 * far) * (0.9 + 0.1 * sin(P.y * 0.01 + t * 0.7)));
    for (int k = 0; k < 2; k++) {
      float fk = float(k), row = floor(P.y / (3.0 + fk * 2.0)), r = wxH(vec2(row, 3.0 + fk));
      float x = fract(P.x / (260.0 + r * 220.0) + t * (1.4 + r * 1.2 + fk) + r * 7.0);
      float s = smoothstep(0.0, 0.04, x) * (1.0 - smoothstep(0.04, 0.32, x)) * step(0.8, r);
      o = wxPut(o, uWxTint * 1.1, s * 0.35 * uWx.z);
    }
  }
  if (uWx.x > 0.0) {
    // rain: two sheets of slanted streaks, the near one longer and faster
    for (int k = 0; k < 2; k++) {
      float fk = float(k);
      vec2 p = P / (1.0 + fk * 0.8);
      p.x += p.y * 0.16;
      float col = floor(p.x / 4.0), r = wxH(vec2(col, 7.0 + fk));
      float fy = fract(p.y / (140.0 - fk * 40.0) + t * (2.6 + fk * 1.1 + r) + r * 10.0);
      float s = smoothstep(0.0, 0.02, fy) * (1.0 - smoothstep(0.02, 0.22, fy));
      s *= step(1.0 - 0.5 * uWx.x, r) * (1.0 - smoothstep(0.0, 1.0, abs(fract(p.x / 4.0) - 0.5) * 4.0));
      o = wxPut(o, vec3(0.78, 0.84, 0.94), s * (0.5 - fk * 0.18));
    }
    o = wxPut(o, vec3(0.62, 0.66, 0.72), uWx.x * 0.12 * far);   // and the grey of the rain in the distance
  }
  if (uWx.y > 0.0) {
    // snow: three layers of flakes drifting down, the near ones bigger
    for (int k = 0; k < 3; k++) {
      float fk = float(k), sc = 22.0 + fk * 16.0;
      vec2 q = P / sc; q.y += t * (0.5 + fk * 0.28); q.x += sin(t * 0.6 + q.y * 0.5 + fk * 2.0) * 0.3;
      vec2 c = floor(q), f = fract(q) - 0.5, d0 = vec2(wxH(c + 3.1 + fk), wxH(c + 7.7 - fk)) - 0.5;
      float on = step(1.0 - 0.6 * uWx.y, wxH(c + fk * 17.0)), d = length(f - d0 * 0.6), sz = 0.07 + fk * 0.025;
      o = wxPut(o, vec3(1.0, 1.0, 1.02), on * (1.0 - smoothstep(sz * 0.5, sz, d)) * (0.75 + 0.1 * fk));
    }
  }
  if (uWx.w > 0.0) {
    // petals: the jacarandas' violet flowers, turning as they float down on the breeze
    for (int k = 0; k < 2; k++) {
      float fk = float(k), sc = 46.0 + fk * 34.0;
      vec2 q = P / sc; q.y += t * (0.16 + fk * 0.1); q.x -= t * (0.12 + fk * 0.06);
      vec2 c = floor(q), f = fract(q) - 0.5, d0 = vec2(wxH(c + 1.3), wxH(c + 5.9)) - 0.5;
      float r = wxH(c + 11.0 + fk), a = t * (1.2 + r * 2.0) + r * 6.28;
      vec2 e = f - d0 * 0.5; e = vec2(e.x * cos(a) - e.y * sin(a), e.x * sin(a) + e.y * cos(a));
      float d = length(e * vec2(1.0, 2.1 + 1.2 * sin(a * 0.7))), sz = 0.07 + fk * 0.03;
      vec3 pc = mix(vec3(0.56, 0.4, 0.84), vec3(0.74, 0.58, 0.94), r);
      o = wxPut(o, pc, step(1.0 - 0.45 * uWx.w, r) * (1.0 - smoothstep(sz * 0.55, sz, d)) * 0.92);
    }
  }
  return o;
}
`;
// the PS1 style has no last pass: its weather goes over the picture as a quad of its own (clima.js climaOverlay)
const WX_OVERLAY_FRAG = `
uniform float uTime;
uniform vec2 uTexel;
varying vec2 vUv;
` + WX_GLSL + `
void main() { vec4 o = wxOver(vUv, uTexel, uTime, 0.35 + 0.55 * smoothstep(0.3, 0.9, vUv.y)); gl_FragColor = vec4(o.rgb / max(o.a, 0.0001), o.a); }
`;
const POST_FRAG = `
uniform sampler2D uTex;
uniform sampler2D uDepth;
uniform sampler2D uBloom;
uniform vec2 uTexel;
uniform vec2 uBTexel;
uniform float uTime;
uniform float uOutline;
uniform vec3 uOutlineCol;
uniform float uOutlineThr;
uniform float uOutlineW;
uniform float uBloomK;
uniform float uSat;
uniform float uContrast;
uniform float uVignette;
uniform float uGrain;
uniform float uRain;
uniform vec3 uLift;
uniform vec3 uGain;
uniform float uNear;
uniform float uFar;
uniform float uOutlineA;
uniform float uTilt;
uniform float uWobble;
uniform float uBleed;
uniform float uPaper;
uniform float uPoster;
uniform float uFilm;
uniform float uPool;
uniform float uMottle;
uniform float uPencil;
uniform float uPosterMix;
uniform sampler2D uHot;
uniform float uHotK;
uniform float uAO;
uniform float uDof;
uniform float uFocus;
uniform vec3 uAOCol;
varying vec2 vUv;
` + WX_GLSL + `
float lin(float d) { return (uNear * uFar) / (uFar - d * (uFar - uNear)); }
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y);
}
vec3 blur9(vec2 uv) {
  vec3 b = texture2D(uBloom, uv).rgb * 0.24;
  b += texture2D(uBloom, uv + uBTexel * vec2( 1.2,  0.0)).rgb * 0.12;
  b += texture2D(uBloom, uv + uBTexel * vec2(-1.2,  0.0)).rgb * 0.12;
  b += texture2D(uBloom, uv + uBTexel * vec2( 0.0,  1.2)).rgb * 0.12;
  b += texture2D(uBloom, uv + uBTexel * vec2( 0.0, -1.2)).rgb * 0.12;
  b += texture2D(uBloom, uv + uBTexel * vec2( 1.5,  1.5)).rgb * 0.07;
  b += texture2D(uBloom, uv + uBTexel * vec2(-1.5,  1.5)).rgb * 0.07;
  b += texture2D(uBloom, uv + uBTexel * vec2( 1.5, -1.5)).rgb * 0.07;
  b += texture2D(uBloom, uv + uBTexel * vec2(-1.5, -1.5)).rgb * 0.07;
  return b;
}
void main() {
  vec2 uv = vUv;
  if (uWobble > 0.0) {   // a painted picture: the edges wander a little
    vec2 a = vUv * vec2(1.0, 0.5625);
    uv += ((vec2(vn(a * 14.0), vn(a * 14.0 + 17.3)) - 0.5) * 0.0032 + (vec2(vn(a * 48.0 + 5.1), vn(a * 48.0 + 9.7)) - 0.5) * 0.0012) * uWobble;
  }
  vec3 c = texture2D(uTex, uv).rgb;
  if (uBleed > 0.0) c = mix(c, blur9(uv), uBleed);
  float dz = lin(texture2D(uDepth, uv).r);
  if (uDof > 0.0) {      // the photo's lens (foto.js): sharp at the monster, softer before and behind, the sky softest
    float coc = smoothstep(0.08, 0.7, abs(dz - uFocus) / max(uFocus, 1.0)) * uDof;
    if (coc > 0.01) c = mix(c, blur9(uv), coc * 0.92);
  }
  if (uAO > 0.0 && dz < 260.0) {
    // soft shade in the corners: where nearby pixels stand closer to the eye than this one (a wall meeting the street,
    // a gap between buildings), a little of the painted violet shadow; it fades with distance, so the skyline stays clean
    float rad = clamp(28.0 / dz, 0.6, 9.0) * 3.0, occ = 0.0;
    int N = uAO > 1.5 ? 10 : 6;
    float ang = h21(gl_FragCoord.xy) * 6.2832;
    for (int i = 0; i < 10; i++) {
      if (i >= N) break;
      float fi = float(i), t = ang + fi * 2.39996, rr = rad * (0.35 + 0.65 * fract(fi * 0.618 + 0.3));
      float d1 = lin(texture2D(uDepth, uv + vec2(cos(t), sin(t)) * rr * uTexel).r);
      float dd = (dz - d1) / dz;
      occ += smoothstep(0.004, 0.05, dd) * (1.0 - smoothstep(0.08, 0.25, dd));   // closer, but not a whole other object in front
    }
    occ = occ / float(N) * (1.0 - smoothstep(90.0, 260.0, dz));
    c = mix(c, c * uAOCol, occ * 0.55 * uAO / (uAO + 0.4));
  }
  if (uPool > 0.0) {     // the pigment gathers at the edge of each wash, a darker rim
    vec2 o = uTexel * 1.6;
    float l0 = dot(c, vec3(0.33));
    float gx = dot(texture2D(uTex, uv + vec2(o.x, 0.0)).rgb - texture2D(uTex, uv - vec2(o.x, 0.0)).rgb, vec3(0.33));
    float gy = dot(texture2D(uTex, uv + vec2(0.0, o.y)).rgb - texture2D(uTex, uv - vec2(0.0, o.y)).rgb, vec3(0.33));
    float e = smoothstep(0.05, 0.25, length(vec2(gx, gy)));
    c *= 1.0 - e * 0.22 * uPool * (0.6 + 0.4 * l0);
  }
  if (uMottle > 0.0) {   // and settles unevenly into the paper
    vec2 a = vUv * vec2(1.0, 0.5625);
    c *= 0.93 + 0.10 * (vn(a * 9.0) * 0.6 + vn(a * 31.0 + 3.3) * 0.4) * uMottle;
  }
  if (uTilt > 0.0) {     // a miniature: sharp across the middle, blurred above and below
    float m = smoothstep(0.10, 0.36, abs(vUv.y - 0.46));
    c = mix(c, blur9(vUv), m * uTilt);
  }
  if (uOutline > 0.5) {
    vec2 o = uTexel * uOutlineW;
    float d0 = lin(texture2D(uDepth, uv).r);
    float dl = lin(texture2D(uDepth, uv - vec2(o.x, 0.0)).r);
    float dr = lin(texture2D(uDepth, uv + vec2(o.x, 0.0)).r);
    float du = lin(texture2D(uDepth, uv + vec2(0.0, o.y)).r);
    float dd = lin(texture2D(uDepth, uv - vec2(0.0, o.y)).r);
    float lap = abs(dl + dr + du + dd - 4.0 * d0) / d0;
    float gap = max(max(abs(dl - d0), abs(dr - d0)), max(abs(du - d0), abs(dd - d0))) / d0;
    float e = max(smoothstep(uOutlineThr, uOutlineThr * 2.0, lap), smoothstep(0.06, 0.12, gap));
    e *= 1.0 - smoothstep(150.0, 320.0, d0);
    if (uPencil > 0.0) e *= 0.35 + 0.65 * smoothstep(0.25, 0.65, vn(vUv / uTexel * 0.06));   // a pencil line, pressed harder in places
    c = mix(c, uOutlineCol, e * uOutlineA);
  }
  if (uBloomK > 0.0) {
    vec3 b = vec3(0.0);
    b += texture2D(uBloom, vUv).rgb * 0.20;
    b += texture2D(uBloom, vUv + uBTexel * vec2( 1.5,  0.0)).rgb * 0.10;
    b += texture2D(uBloom, vUv + uBTexel * vec2(-1.5,  0.0)).rgb * 0.10;
    b += texture2D(uBloom, vUv + uBTexel * vec2( 0.0,  1.5)).rgb * 0.10;
    b += texture2D(uBloom, vUv + uBTexel * vec2( 0.0, -1.5)).rgb * 0.10;
    b += texture2D(uBloom, vUv + uBTexel * vec2( 3.0,  3.0)).rgb * 0.05;
    b += texture2D(uBloom, vUv + uBTexel * vec2(-3.0,  3.0)).rgb * 0.05;
    b += texture2D(uBloom, vUv + uBTexel * vec2( 3.0, -3.0)).rgb * 0.05;
    b += texture2D(uBloom, vUv + uBTexel * vec2(-3.0, -3.0)).rgb * 0.05;
    b += texture2D(uBloom, vUv + uBTexel * vec2( 6.0,  0.0)).rgb * 0.05;
    b += texture2D(uBloom, vUv + uBTexel * vec2(-6.0,  0.0)).rgb * 0.05;
    b += texture2D(uBloom, vUv + uBTexel * vec2( 0.0,  6.0)).rgb * 0.05;
    b += texture2D(uBloom, vUv + uBTexel * vec2( 0.0, -6.0)).rgb * 0.05;
    c += b * uBloomK;
  }
  if (uHotK > 0.0) {     // the glow of what burns: fire, explosions and the beam bleed light into the paper around them
    vec3 h = vec3(0.0);
    h += texture2D(uHot, vUv).rgb * 0.16;
    for (int k = 0; k < 12; k++) {
      float t = float(k) * 0.5236 + (k < 6 ? 0.0 : 0.26), rr = (k < 6 ? 2.5 : 6.0) + mod(float(k), 2.0);
      h += texture2D(uHot, vUv + uBTexel * vec2(cos(t), sin(t)) * rr).rgb * (k < 6 ? 0.09 : 0.05);
    }
    c += h * uHotK * (1.0 - 0.35 * step(0.5, uPaper) * dot(c, vec3(0.33)));   // on paper, less over what is already light
  }
  if (uRain > 0.0) {
    // two sheets of rain streaks, slanted, falling at different speeds
    for (int k = 0; k < 2; k++) {
      float fk = float(k);
      vec2 p = vUv / uTexel * (720.0 * uTexel.y) / (1.0 + fk * 0.8);   // the same rain at any picture size
      p.x += p.y * 0.16;
      float col = floor(p.x / 4.0);
      float r = h21(vec2(col, 7.0 + fk));
      float y = p.y / (140.0 - fk * 40.0) + uTime * (2.6 + fk * 1.1 + r) + r * 10.0;
      float fy = fract(y);
      float s = smoothstep(0.0, 0.02, fy) * (1.0 - smoothstep(0.02, 0.22, fy));
      s *= step(0.62, r) * (1.0 - smoothstep(0.0, 1.0, abs(fract(p.x / 4.0) - 0.5) * 4.0));
      c += vec3(0.60, 0.68, 0.82) * s * (0.22 - fk * 0.08) * uRain;
    }
  }
  if (uWx.x + uWx.y + uWx.z + uWx.w > 0.0) { vec4 wo = wxOver(vUv, uTexel, uTime, smoothstep(14.0, 150.0, lin(texture2D(uDepth, vUv).r))); c = c * (1.0 - wo.a) + wo.rgb; }   // clima.js
  if (uPoster > 0.0) c = mix(c, floor(c * uPoster + 0.5) / uPoster, uPosterMix);
  if (uPaper > 0.0) {    // paper: a warm tint and a soft grain in the light parts
    float pg = vn(vUv / uTexel * 0.35) * 0.6 + vn(vUv / uTexel * 0.06) * 0.4;
    vec3 paper = vec3(0.99, 0.96, 0.88) * (0.94 + 0.06 * pg);
    float fine = vn(vUv / uTexel * 0.9);
    if (uPaper > 1.5) paper *= 0.95 + 0.05 * fine;   // the tooth of cold-pressed paper
    c = mix(c * paper, paper, uPaper > 1.5 ? 0.10 : 0.04);
    if (uPaper > 1.5) c = 1.0 - (1.0 - c) * 0.93;   // watercolour is see-through: the paper lifts every colour
  }
  c = c * uGain + uLift;
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(vec3(l), c, uSat);
  c = (c - 0.5) * uContrast + 0.5;
  vec2 v = vUv - 0.5;
  c *= 1.0 - uVignette * smoothstep(0.25, 0.75, length(v * vec2(1.0, 0.75)) * 1.2);
  if (uFilm > 0.0) {     // old film: flicker, scratches, dust and black bars
    float ft = floor(uTime * 18.0);
    c *= 0.93 + 0.07 * h21(vec2(ft, 3.0));
    for (int k = 0; k < 2; k++) {
      float xk = h21(vec2(ft, float(k) * 7.0 + 1.0));
      float on = step(0.55, h21(vec2(ft, float(k) + 11.0)));
      c = mix(c, vec3(0.9), on * (1.0 - smoothstep(0.0, 0.0015, abs(vUv.x - xk))) * 0.6);
    }
    float dust = step(0.9985, h21(floor(vUv / uTexel / 3.0) + ft));
    c = mix(c, vec3(0.05), dust);
    if (vUv.y < 0.075 || vUv.y > 0.925) c = vec3(0.0);
  }
  if (uGrain > 0.0) c += (h21(vUv * 913.0 + fract(uTime) * 71.0) - 0.5) * uGrain;
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}
`;
const POST = { rt: null, small: null, scene: null, cam: null, bright: null, final: null, w: 0, h: 0 };
function postSetup(w, h) {
  if (!POST.scene) {
    POST.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    POST.scene = new THREE.Scene();
    const P = STYLE.post;
    POST.bright = new THREE.ShaderMaterial({ uniforms: { uTex: { value: null }, uTexel: { value: new THREE.Vector2() }, uThr: { value: P.bloomThr } },
      vertexShader: POST_VERT, fragmentShader: BRIGHT_FRAG, depthTest: false, depthWrite: false });
    POST.hotMat = new THREE.ShaderMaterial({ uniforms: { uTex: { value: null }, uTexel: { value: new THREE.Vector2() } },
      vertexShader: POST_VERT, fragmentShader: HOT_FRAG, depthTest: false, depthWrite: false });
    POST.final = new THREE.ShaderMaterial({
      uniforms: {
        uTex: { value: null }, uDepth: { value: null }, uBloom: { value: null },
        uTexel: { value: new THREE.Vector2() }, uBTexel: { value: new THREE.Vector2() }, uTime: SHARED.uTime,
        uOutline: { value: P.outline }, uOutlineCol: { value: new THREE.Vector3().fromArray(P.outlineCol || [0, 0, 0]) },
        uOutlineThr: { value: P.outlineThr || 0.04 }, uOutlineW: { value: 1 },
        uBloomK: { value: P.bloom }, uSat: { value: P.sat }, uContrast: { value: P.contrast }, uVignette: { value: P.vignette },
        uGrain: { value: P.grain }, uRain: { value: P.rain }, uLift: { value: new THREE.Vector3().fromArray(P.lift) }, uGain: { value: new THREE.Vector3().fromArray(P.gain) },
        uNear: { value: 0.5 }, uFar: { value: 520 },
        uOutlineA: { value: P.outlineA === undefined ? 0.9 : P.outlineA }, uTilt: { value: P.tilt || 0 }, uWobble: { value: P.wobble || 0 },
        uBleed: { value: P.bleed || 0 }, uPaper: { value: P.paper || 0 }, uPoster: { value: P.poster || 0 }, uFilm: { value: P.film || 0 },
        uPool: { value: P.pool || 0 }, uMottle: { value: P.mottle || 0 }, uPencil: { value: P.pencil || 0 }, uPosterMix: { value: P.posterMix === undefined ? 1 : P.posterMix },
        uWx: { value: new THREE.Vector4() }, uWxTint: { value: new THREE.Vector3(0.86, 0.68, 0.44) },
        uHot: { value: null }, uHotK: { value: 0 }, uAO: { value: 0 }, uDof: { value: 0 }, uFocus: { value: 40 },
        uAOCol: { value: new THREE.Vector3().fromArray(P.aoCol || [0.72, 0.68, 0.86]) },
      },
      vertexShader: POST_VERT, fragmentShader: POST_FRAG, depthTest: false, depthWrite: false });
    POST.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), POST.final);
    POST.quad.frustumCulled = false;
    POST.scene.add(POST.quad);
  }
  if (POST.w === w && POST.h === h) return;
  if (POST.rt) { POST.rt.dispose(); POST.small.dispose(); POST.hot.dispose(); }
  POST.w = w; POST.h = h;
  POST.rt = new THREE.WebGLRenderTarget(w, h, { depthBuffer: true, samples: POST.samples || 4 });
  POST.rt.depthTexture = new THREE.DepthTexture(w, h);
  POST.rt.depthTexture.type = THREE.UnsignedIntType;
  const sw = Math.max(1, Math.floor(w / 4)), sh = Math.max(1, Math.floor(h / 4));
  POST.small = new THREE.WebGLRenderTarget(sw, sh, { depthBuffer: false });
  POST.hot = new THREE.WebGLRenderTarget(sw, sh, { depthBuffer: false });
  POST.final.uniforms.uTexel.value.set(1 / w, 1 / h);
  POST.final.uniforms.uBTexel.value.set(1 / sw, 1 / sh);
  POST.final.uniforms.uOutlineW.value = Math.max(1, h / 360) * (STYLE.post.outlineK || 1);
  SHARED.uPxK.value = h / 720;
  POST.bright.uniforms.uTexel.value.set(1 / w, 1 / h);
  POST.hotMat.uniforms.uTexel.value.set(1 / w, 1 / h);
}

// ---- the size of the picture ---------------------------------------------------------------------------
// The PS1 style draws 384 x 216 pixels and lets CSS scale them up; the others draw as many pixels as the
// screen shows (capped, so a phone stays fast), and the HUD canvas keeps its own size on top.
let VW = 384, VH = 216, VK = 1, HK = 1;   // the 3D picture in pixels; VK: its pixels per unit; HK: the HUD's pixels per unit
let QUALITY = 1, lastCss = [384, 216];   // QUALITY drops on its own when frames come slowly, and comes back (watchFrames)
// the most pixels the picture draws, by level (calidad.js): at the top, a phone's whole screen at its own sharpness (an iPhone
// Pro Max at 3x is 3.6 million)
function styleResize(cssW, cssH) {
  if (!renderer || !HIRES) return;
  lastCss = [cssW, cssH];
  const dev = Math.min(window.devicePixelRatio || 1, 3);
  // the HUD: always at the screen's own pixels, so the words and the score stay sharp whatever the picture does
  const hh = Math.round(cssH * dev), hw = Math.round(hh * VIEWW / RH);
  if (hudCanvas.width !== hw || hudCanvas.height !== hh) { hudCanvas.width = hw; hudCanvas.height = hh; hud.imageSmoothingEnabled = true; }
  HK = hh / RH;
  // the picture: the screen's own pixels too, fewer only when the device can't keep up (QUALITY) or past the level's top (calidad.js)
  let h = cssH * dev * QUALITY, w = h * VIEWW / RH;
  const cap = Math.min(1, Math.sqrt(cal().maxPix / (w * h)));
  h = Math.max(RH, Math.round(h * cap)); w = Math.round(h * VIEWW / RH);
  PERF.skip = 90;   // the frames right after a resize say nothing about speed
  if (w === VW && h === VH) return;
  VW = w; VH = h; VK = VH / RH;
  POST.samples = VH / cssH >= 2.4 ? 2 : 4;   // at 3x the pixels are too small to need more smoothing than that
  renderer.setSize(VW, VH, false);
}
if (STYLE.ui) document.body.classList.add(STYLE.ui);
// The 3D canvas is drawn into the post target (when the style has one), then finished on screen.
function styleBegin() {
  if (!HIRES || !renderer) return;
  postSetup(VW, VH);
  renderer.setRenderTarget(POST.rt);
  renderer.clear();
}
// Watch how long frames take. Under about 38 frames a second for about two seconds: draw fewer pixels (down to
// half; much slower, a bigger step). Steady again for eight seconds: draw more, but not back up to a level that was
// too slow; that level gets one more try after a minute, and is left alone once it has been too slow twice.
const PERF = { last: 0, avg: 16, n: 0, slow: 0, skip: 90, cap: 9, capT: 0, fails: 0 };
function watchFrames() {
  const now = performance.now(), dt = now - PERF.last;
  PERF.last = now;
  if (calWatch(now)) { PERF.skip = 120; return; }   // calidad.js: the level moves first; the picture's size waits to see
  if (dt > 200 || document.hidden) { PERF.skip = 60; return; }   // a pause or a hidden tab says nothing about speed
  if (PERF.skip > 0) { PERF.skip--; PERF.n = 0; PERF.avg = 16; return; }   // nor a resize or a scene being built
  PERF.avg += (dt - PERF.avg) * 0.05;
  PERF.n++;
  PERF.slow = PERF.avg > 26 ? PERF.slow + 1 : 0;   // slow frames in a row: a moment's hitch is not enough
  let q = QUALITY;
  if (PERF.n > 90 && PERF.slow > 50 && QUALITY > 0.5 && (calLevel() <= 1 || CAL.forced >= 0 || CAL.mode === 'ligeros' || PERF.avg > 40)) {   // the level (calidad.js) gives way first
    if (PERF.cap > 1.5 || QUALITY >= PERF.cap - 0.01) PERF.fails++;
    PERF.cap = QUALITY; PERF.capT = now;
    q = Math.max(0.5, QUALITY * (PERF.avg > 40 ? 0.7 : 0.85));
  } else if (PERF.n > 480 && PERF.avg < 18.5 && QUALITY < 1) {
    if (now - PERF.capT > 60000 && PERF.fails < 2) PERF.cap = 9;
    q = Math.min(1, QUALITY * 1.1, PERF.cap * 0.95);
    if (q <= QUALITY + 0.01) { PERF.n = 0; return; }
  }
  if (q !== QUALITY) { QUALITY = q; PERF.slow = 0; VW = 0; styleResize(lastCss[0], lastCss[1]); PERF.skip = 20; }
}
// ---- each city's own colour, over the style's: a warm or cool cast, how much colour, a lift in the shade ----------------
// sat multiplies the style's; gain tints the light, lift the dark. Eased in over a second when the city changes.
const GRADE = {
  cdmx: { gain: [1.03, 0.99, 0.96], lift: [0.012, 0.0, 0.01], sat: 1.06 },     // the warm stone of Reforma, a rose dusk
  nyc: { gain: [0.97, 0.99, 1.04], lift: [0.0, 0.006, 0.02], sat: 0.94 },      // steel and cold winter light
  tokyo: { gain: [1.0, 0.97, 1.04], lift: [0.015, 0.0, 0.03], sat: 1.12 },     // neon: magenta in the dark, blue at the edge
  paris: { gain: [1.04, 0.99, 0.95], lift: [0.02, 0.008, 0.0], sat: 1.02 },     // golden hour on zinc and limestone
  rio: { gain: [1.02, 1.01, 0.97], lift: [0.0, 0.012, 0.012], sat: 1.14 },      // full sun, turquoise sea
  cairo: { gain: [1.05, 0.99, 0.9], lift: [0.02, 0.012, 0.0], sat: 0.96 },      // ochre sand and dust
  gdl: { gain: [1.02, 0.98, 1.02], lift: [0.012, 0.0, 0.02], sat: 1.08 },       // jacaranda violet and quarry pink
  london: { gain: [0.97, 1.0, 1.0], lift: [0.008, 0.012, 0.014], sat: 0.86 },   // a grey-green damp afternoon
  rome: { gain: [1.05, 1.0, 0.93], lift: [0.02, 0.01, 0.0], sat: 1.04 },        // travertine in a golden afternoon
};
const GRADE_NOW = { gain: [1, 1, 1], lift: [0, 0, 0], sat: 1 };
function styleGrade(U, P) {
  const g = (STYLE === STYLES.paint || STYLE.grade) && typeof CITY !== 'undefined' && GRADE[CITY.theme] || null, k = 0.05;
  for (let i = 0; i < 3; i++) {
    GRADE_NOW.gain[i] += ((g ? g.gain[i] : 1) - GRADE_NOW.gain[i]) * k;
    GRADE_NOW.lift[i] += ((g ? g.lift[i] : 0) - GRADE_NOW.lift[i]) * k;
  }
  GRADE_NOW.sat += ((g ? g.sat : 1) - GRADE_NOW.sat) * k;
  U.uGain.value.set(P.gain[0] * GRADE_NOW.gain[0], P.gain[1] * GRADE_NOW.gain[1], P.gain[2] * GRADE_NOW.gain[2]);
  U.uLift.value.set(P.lift[0] + GRADE_NOW.lift[0], P.lift[1] + GRADE_NOW.lift[1], P.lift[2] + GRADE_NOW.lift[2]);
  U.uSat.value = P.sat * GRADE_NOW.sat;
}
function styleEnd(cam) {
  if (!HIRES) { if (typeof climaOverlay === 'function') climaOverlay(); return; }
  if (!renderer) return;
  if (typeof climaWx === 'function') POST.final.uniforms.uWx.value.copy(climaWx());
  if (!MANUAL) watchFrames();
  const P = STYLE.post;
  const U = POST.final.uniforms, B = cal();
  if (cam) { U.uNear.value = cam.near; U.uFar.value = cam.far; }
  // calidad.js: the glow of the fires and the soft corners, by level; the photo's lens whenever the photo asks for it
  const dof = typeof fotoDof === 'function' ? fotoDof() : 0;
  U.uHotK.value = B.bloom ? (P.hot === undefined ? 1.3 : P.hot) : 0;
  U.uAO.value = P.ao === 0 ? 0 : B.ao;
  U.uDof.value = dof > 0 ? 1 : 0;
  if (dof > 0) U.uFocus.value = dof;
  styleGrade(U, P);
  if (P.bloom > 0 || P.tilt || P.bleed || dof > 0) {
    POST.quad.material = POST.bright;
    POST.bright.uniforms.uTex.value = POST.rt.texture;
    POST.bright.uniforms.uThr.value = dof > 0 && !(P.bleed || P.tilt) ? -1 : P.bloomThr;   // the lens needs the whole picture, small
    renderer.setRenderTarget(POST.small);
    renderer.render(POST.scene, POST.cam);
  }
  if (U.uHotK.value > 0) {
    POST.quad.material = POST.hotMat;
    POST.hotMat.uniforms.uTex.value = POST.rt.texture;
    renderer.setRenderTarget(POST.hot);
    renderer.render(POST.scene, POST.cam);
  }
  U.uHot.value = POST.hot.texture;
  POST.quad.material = POST.final;
  POST.final.uniforms.uTex.value = POST.rt.texture;
  POST.final.uniforms.uDepth.value = POST.rt.depthTexture;
  POST.final.uniforms.uBloom.value = POST.small.texture;
  renderer.setRenderTarget(null);
  renderer.render(POST.scene, POST.cam);
}
// A part of the picture, in its units (VIEWW x 216, y from the bottom): the split screen and the menu's monster.
// Drawing into the post target uses the target's own viewport, so both are set.
function styleViewport(x, y, w, h) {
  const k = VK, t = renderer.getRenderTarget();
  if (t) { t.viewport.set(x * k, y * k, w * k, h * k); t.scissor.set(x * k, y * k, w * k, h * k); t.scissorTest = true; }
  renderer.setScissorTest(true);
  renderer.setScissor(x * k, y * k, w * k, h * k); renderer.setViewport(x * k, y * k, w * k, h * k);
}
function styleViewportReset() {
  const t = renderer.getRenderTarget();
  if (t) { t.viewport.set(0, 0, t.width, t.height); t.scissor.set(0, 0, t.width, t.height); t.scissorTest = false; }
  renderer.setScissorTest(false); renderer.setViewport(0, 0, VW, VH);
}

// The colour behind a menu or a banner: the PS1 style darkens the picture, the painted one lays paper over it.
function veil(a) { return STYLE.ui === 'paint' ? 'rgba(242,233,214,' + (a * 0.85).toFixed(3) + ')' : 'rgba(8,4,16,' + a + ')'; }
