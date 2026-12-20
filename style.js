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
};
const STYLE = STYLES[new URLSearchParams(location.search).get('style')] || STYLES.ps1;
const HIRES = !!STYLE.hiRes;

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
  shadowSetup();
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
    if (m.transparent || m.side === THREE.BackSide || (m.uniforms && (m.uniforms.uAtlas || m.uniforms.uBeam)) || (m.uniforms && m.uniforms.uAlpha && m.uniforms.uAlpha.value < 0.99)) { o.visible = false; _shHide.push(o); }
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
varying vec2 vUv;
float lin(float d) { return (uNear * uFar) / (uFar - d * (uFar - uNear)); }
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
void main() {
  vec3 c = texture2D(uTex, vUv).rgb;
  if (uOutline > 0.5) {
    vec2 o = uTexel * uOutlineW;
    float d0 = lin(texture2D(uDepth, vUv).r);
    float dl = lin(texture2D(uDepth, vUv - vec2(o.x, 0.0)).r);
    float dr = lin(texture2D(uDepth, vUv + vec2(o.x, 0.0)).r);
    float du = lin(texture2D(uDepth, vUv + vec2(0.0, o.y)).r);
    float dd = lin(texture2D(uDepth, vUv - vec2(0.0, o.y)).r);
    float lap = abs(dl + dr + du + dd - 4.0 * d0) / d0;
    float gap = max(max(abs(dl - d0), abs(dr - d0)), max(abs(du - d0), abs(dd - d0))) / d0;
    float e = max(smoothstep(uOutlineThr, uOutlineThr * 2.0, lap), smoothstep(0.06, 0.12, gap));
    e *= 1.0 - smoothstep(150.0, 320.0, d0);
    c = mix(c, uOutlineCol, e * 0.9);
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
  c = c * uGain + uLift;
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(vec3(l), c, uSat);
  c = (c - 0.5) * uContrast + 0.5;
  vec2 v = vUv - 0.5;
  c *= 1.0 - uVignette * smoothstep(0.25, 0.75, length(v * vec2(1.0, 0.75)) * 1.2);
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
    POST.final = new THREE.ShaderMaterial({
      uniforms: {
        uTex: { value: null }, uDepth: { value: null }, uBloom: { value: null },
        uTexel: { value: new THREE.Vector2() }, uBTexel: { value: new THREE.Vector2() }, uTime: SHARED.uTime,
        uOutline: { value: P.outline }, uOutlineCol: { value: new THREE.Vector3().fromArray(P.outlineCol || [0, 0, 0]) },
        uOutlineThr: { value: P.outlineThr || 0.04 }, uOutlineW: { value: 1 },
        uBloomK: { value: P.bloom }, uSat: { value: P.sat }, uContrast: { value: P.contrast }, uVignette: { value: P.vignette },
        uGrain: { value: P.grain }, uRain: { value: P.rain }, uLift: { value: new THREE.Vector3().fromArray(P.lift) }, uGain: { value: new THREE.Vector3().fromArray(P.gain) },
        uNear: { value: 0.5 }, uFar: { value: 520 },
      },
      vertexShader: POST_VERT, fragmentShader: POST_FRAG, depthTest: false, depthWrite: false });
    POST.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), POST.final);
    POST.quad.frustumCulled = false;
    POST.scene.add(POST.quad);
  }
  if (POST.w === w && POST.h === h) return;
  if (POST.rt) { POST.rt.dispose(); POST.small.dispose(); }
  POST.w = w; POST.h = h;
  POST.rt = new THREE.WebGLRenderTarget(w, h, { depthBuffer: true, samples: 4 });
  POST.rt.depthTexture = new THREE.DepthTexture(w, h);
  POST.rt.depthTexture.type = THREE.UnsignedIntType;
  const sw = Math.max(1, Math.floor(w / 4)), sh = Math.max(1, Math.floor(h / 4));
  POST.small = new THREE.WebGLRenderTarget(sw, sh, { depthBuffer: false });
  POST.final.uniforms.uTexel.value.set(1 / w, 1 / h);
  POST.final.uniforms.uBTexel.value.set(1 / sw, 1 / sh);
  POST.final.uniforms.uOutlineW.value = Math.max(1, h / 360);
  POST.bright.uniforms.uTexel.value.set(1 / w, 1 / h);
}

// ---- the size of the picture ---------------------------------------------------------------------------
// The PS1 style draws 384 x 216 pixels and lets CSS scale them up; the others draw as many pixels as the
// screen shows (capped, so a phone stays fast), and the HUD canvas keeps its own size on top.
let VW = 384, VH = 216, VK = 1;   // the size of the 3D picture, and how many of its pixels make one HUD pixel
function styleResize(cssW, cssH) {
  if (!renderer || !HIRES) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  let w = Math.round(cssW * dpr), h = Math.round(cssH * dpr);
  const cap = Math.min(1, 1920 / w, 1080 / h);
  w = Math.max(RW, Math.round(w * cap)); h = Math.max(RH, Math.round(w * RH / RW));
  if (w === VW && h === VH) return;
  VW = w; VH = h; VK = VW / RW;
  renderer.setSize(VW, VH, false);
}
// The 3D canvas is drawn into the post target (when the style has one), then finished on screen.
function styleBegin() {
  if (!HIRES || !renderer) return;
  postSetup(VW, VH);
  renderer.setRenderTarget(POST.rt);
  renderer.clear();
}
function styleEnd(cam) {
  if (!HIRES || !renderer) return;
  const P = STYLE.post;
  if (cam) { POST.final.uniforms.uNear.value = cam.near; POST.final.uniforms.uFar.value = cam.far; }
  if (P.bloom > 0) {
    POST.quad.material = POST.bright;
    POST.bright.uniforms.uTex.value = POST.rt.texture;
    renderer.setRenderTarget(POST.small);
    renderer.render(POST.scene, POST.cam);
  }
  POST.quad.material = POST.final;
  POST.final.uniforms.uTex.value = POST.rt.texture;
  POST.final.uniforms.uDepth.value = POST.rt.depthTexture;
  POST.final.uniforms.uBloom.value = POST.small.texture;
  renderer.setRenderTarget(null);
  renderer.render(POST.scene, POST.cam);
}
