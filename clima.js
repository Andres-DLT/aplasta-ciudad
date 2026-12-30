'use strict';
// The weather and the hour of each real city: Tokyo by night, rain and fog in London, a sandstorm at Giza, snow in
// New York, the afternoon shower of Mexico City, the jacaranda petals of Guadalajara in spring, and a clear sky over
// Copacabana, Rome and Paris, each at its own hour.
// - The hour: a sky (sun, ambient light, the colours of the sky and its fog) that the start of the round leans
//   toward, and where the round starts on its way from that light to the night (start 0.9: night from the start).
//   The style's own sky (style.js) still shows through it; the styles that are always night keep theirs.
// - The weather: drawn on the picture, not as particles, so it costs the same on any phone, nothing in the game's
//   step changes, and two phones online see the same city whatever each one draws (style.js WX_GLSL). The PS1
//   style, which has no last pass, lays it over its picture (climaOverlay).
// Everything here is looks only: no rng(), no vrng(), nothing the round plays out with.

// the skies, in the units of TOD_A (ps1.js): sun, ambient, horizon, middle, top, light direction, fog near and far
const CLIMA_SKY = {
  mediodia: { sun: [1.18, 1.1, 0.96], amb: [0.6, 0.64, 0.74], hor: [0.84, 0.92, 1.0], mid: [0.52, 0.72, 0.96], top: [0.22, 0.45, 0.9], dir: [0.3, 0.92, -0.25], near: 120, far: 340 },
  dorado: { sun: [1.18, 0.94, 0.64], amb: [0.62, 0.54, 0.5], hor: [1.02, 0.8, 0.54], mid: [0.8, 0.7, 0.64], top: [0.4, 0.5, 0.74], dir: [0.62, 0.5, 0.42], near: 100, far: 310 },
  rosa: { sun: [1.12, 0.8, 0.6], amb: [0.6, 0.5, 0.6], hor: [1.02, 0.68, 0.52], mid: [0.8, 0.54, 0.68], top: [0.4, 0.34, 0.64], dir: [0.6, 0.42, 0.5], near: 95, far: 300 },
  gris: { sun: [0.7, 0.72, 0.76], amb: [0.64, 0.66, 0.7], hor: [0.72, 0.74, 0.76], mid: [0.6, 0.62, 0.66], top: [0.46, 0.49, 0.55], dir: [0.2, 0.9, 0.1], near: 62, far: 230 },
  arena: { sun: [1.2, 1.0, 0.74], amb: [0.68, 0.56, 0.44], hor: [0.98, 0.8, 0.56], mid: [0.88, 0.74, 0.56], top: [0.6, 0.58, 0.6], dir: [0.5, 0.7, 0.3], near: 36, far: 175 },
  invierno: { sun: [0.9, 0.9, 0.98], amb: [0.6, 0.63, 0.72], hor: [0.84, 0.86, 0.9], mid: [0.66, 0.7, 0.78], top: [0.44, 0.5, 0.64], dir: [0.4, 0.6, -0.5], near: 64, far: 240 },
  nublado: { sun: [0.9, 0.78, 0.68], amb: [0.58, 0.56, 0.6], hor: [0.86, 0.72, 0.62], mid: [0.62, 0.6, 0.66], top: [0.42, 0.44, 0.54], dir: [0.5, 0.5, 0.45], near: 80, far: 270 },
};
// each city: its sky and how far toward it (w), where the round starts on its way to the night, and its weather
// (rain, snow, sand, petals: 0 to 1). gust: 'shower' comes and goes, 'storm' blows in waves. hora: the menu's words
const CLIMA = {
  cdmx: { sky: 'nublado', w: 0.55, start: 0.1, wx: [0.6, 0, 0, 0], gust: 'shower', hora: ['Tarde de aguacero', 'Afternoon downpour'] },
  nyc: { sky: 'invierno', w: 0.65, start: 0, wx: [0, 0.75, 0, 0], hora: ['Nevada de invierno', 'Winter snowfall'] },
  tokyo: { sky: 'rosa', w: 0.3, start: 0.9, wx: [0, 0, 0, 0], hora: ['De noche', 'By night'] },
  paris: { sky: 'rosa', w: 0.6, start: 0.25, wx: [0, 0, 0, 0], hora: ['Atardecer despejado', 'Clear sunset'] },
  rio: { sky: 'mediodia', w: 0.7, start: 0, wx: [0, 0, 0, 0], hora: ['Mediodía de sol', 'Sunny noon'] },
  cairo: { sky: 'arena', w: 0.75, start: 0, wx: [0, 0, 0.8, 0], gust: 'storm', hora: ['Tormenta de arena', 'Sandstorm'] },
  gdl: { sky: 'rosa', w: 0.55, start: 0.12, wx: [0, 0, 0, 0.7], hora: ['Tarde de jacarandas', 'Jacaranda afternoon'] },
  london: { sky: 'gris', w: 0.8, start: 0.05, wx: [0.85, 0, 0, 0], hora: ['Lluvia y niebla', 'Rain and fog'] },
  rome: { sky: 'dorado', w: 0.65, start: 0, wx: [0, 0, 0, 0], hora: ['Tarde dorada', 'Golden afternoon'] },
};
function climaKey() { return typeof CITY !== 'undefined' && CITY.T && CITY.T.key || ''; }
function climaOf(k) { return CLIMA[k === undefined ? climaKey() : k] || null; }
function climaLine(k) { const C = climaOf(k); return C ? t(C.hora[0], C.hora[1]) : ''; }   // ui.js: under the cities
// AJUSTES › Clima: some would rather play without the rain, snow, sand and petals (the hour and the sky stay)
const CLIMA_SET = { key: 'aplasta-ciudad-clima', on: true };
try { CLIMA_SET.on = localStorage.getItem(CLIMA_SET.key) !== '0'; } catch (e) { /* no storage */ }
function climaToggle() { CLIMA_SET.on = !CLIMA_SET.on; try { localStorage.setItem(CLIMA_SET.key, CLIMA_SET.on ? '1' : '0'); } catch (e) { /* no storage */ } if (typeof sfx === 'function') sfx('ui_change'); }

// ---- the hour: called by applyTimeOfDay (ps1.js) ------------------------------------------------------------------
// the round's way from the city's light to the night: a city that starts later on it is darker sooner
function climaTod(tod) { const C = climaOf();   // the same on every phone whatever its settings: the night lights the lamps (city.js)
  return C && C.start ? C.start + (1 - C.start) * tod : tod; }
// after the style's sky is set for the hour s (0 day, 1 night): lean toward the city's sky, less as night falls
function climaSky(s) {
  const C = climaOf(); if (!C) return;
  const K = CLIMA_SKY[C.sky], w = STYLE.night ? 0 : C.w * (1 - s * 0.85), fogW = C.w * (1 - s * 0.5);
  const lean = (v, a) => { if (w > 0) v.set(v.x + (a[0] - v.x) * w, v.y + (a[1] - v.y) * w, v.z + (a[2] - v.z) * w); };
  lean(SHARED.uSun.value, K.sun); lean(SHARED.uAmbient.value, K.amb);
  lean(SKY_U.uSkyTop.value, K.top); lean(SKY_U.uSkyMid.value, K.mid); lean(SKY_U.uHorizon.value, K.hor);
  if (w > 0) { lean(SHARED.uLightDir.value, K.dir); SHARED.uLightDir.value.normalize(); }
  SHARED.uFogColor.value.copy(SKY_U.uHorizon.value);
  // the fog comes in closer in the rain, the snow and the sand, at any hour
  SHARED.uFogNear.value += (K.near - SHARED.uFogNear.value) * fogW;
  SHARED.uFogFar.value += (K.far - SHARED.uFogFar.value) * fogW;
}

// ---- the weather: how much of each, now -----------------------------------------------------------------------------
// rain, snow, sand, petals; the surprise's storm (sorpresas.js) brings rain to any city
const CLIMA_WX = new THREE.Vector4(), CLIMA_TINT = new THREE.Vector3(0.86, 0.68, 0.44);
function climaWx() {
  const C = CLIMA_SET.on && climaOf(), now = typeof uiT === 'number' ? uiT : 0;
  let r = 0, s = 0, a = 0, p = 0;
  if (C) {
    let k = 1;
    if (C.gust === 'shower') k = Math.max(0, Math.min(1, 0.5 + 0.9 * Math.sin(now * 0.11) + 0.25 * Math.sin(now * 0.37)));   // the shower comes and goes
    if (C.gust === 'storm') k = 0.62 + 0.3 * Math.sin(now * 0.23) + 0.08 * Math.sin(now * 1.7);   // the wind blows in waves
    r = C.wx[0] * k; s = C.wx[1]; a = C.wx[2] * k; p = C.wx[3];
  }
  if (typeof HX !== 'undefined' && (HX.ev && HX.ev.id === 'tormenta' && HX.ev.st === 1 || HX.rule === 'rayos')) { r = Math.max(r, 0.9); s *= 0.3; p *= 0.3; }
  if (typeof scene !== 'undefined' && scene !== 'play' && scene !== 'over') { r *= 0.6; s *= 0.6; a *= 0.7; p *= 0.6; }   // the menus: lighter, the words stay easy to read
  CLIMA_WX.set(r, s, a, p);
  return CLIMA_WX;
}

// ---- the PS1 style: it draws straight to the screen, so the weather goes over its picture -----------------------------
const CLIMA_OV = { scene: null, cam: null, mat: null };
function climaOverlay() {
  if (HIRES || !renderer) return;
  const w = climaWx(); if (w.x + w.y + w.z + w.w <= 0.001) return;
  if (!CLIMA_OV.scene) {
    CLIMA_OV.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); CLIMA_OV.scene = new THREE.Scene();
    CLIMA_OV.mat = new THREE.ShaderMaterial({ uniforms: { uTime: SHARED.uTime, uWx: { value: CLIMA_WX }, uWxTint: { value: CLIMA_TINT }, uTexel: { value: new THREE.Vector2() } },
      vertexShader: POST_VERT, fragmentShader: WX_OVERLAY_FRAG, depthTest: false, depthWrite: false, transparent: true });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), CLIMA_OV.mat); q.frustumCulled = false; CLIMA_OV.scene.add(q);
  }
  CLIMA_OV.mat.uniforms.uTexel.value.set(1 / VW, 1 / VH);
  const ac = renderer.autoClear; renderer.autoClear = false;
  renderer.render(CLIMA_OV.scene, CLIMA_OV.cam);
  renderer.autoClear = ac;
}
