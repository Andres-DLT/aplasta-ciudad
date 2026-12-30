'use strict';
// Each real city's own sky and fronts, drawn in code (no image needed):
// - the sky: how much of it the clouds cover, how big they are, how fast the wind takes them, high streaks of cirrus,
//   the colour of the clouds' body and a band of haze over the horizon (Mexico City's storm clouds, New York's flat
//   winter sky, the cirrus of a Paris sunset, Rio's small clouds in a deep blue, the dust of Giza, London's low grey);
// - the fronts: the kind of windows and what goes round them on some of the city's walls (Rome's green shutters, the
//   tall rounded windows and iron rails of Paris and Rome, London's white sash frames, the signs up Tokyo's buildings,
//   the deep openings of the town at Giza, the coloured shutters of Mexico).
// Optional images: herramientas/texturas-ia makes a painted sky and a painted front for each city on a computer with
// a graphics card; put them in tex/ with their tex/lista.json and the game lays them over the drawn ones.
// Looks only, like the weather: nothing here touches the round.

const TEX_CITY = {
  //            cloud start, size, wind, cirrus        cloud tint           haze rgb + thickness          front kind, share, colour
  cdmx: { cloud: [0.4, 1.1, 1.3, 0.0], tint: [0.92, 0.9, 0.98], haze: [0.86, 0.78, 0.74, 0.22], front: [1, 0.45], fcol: [0.22, 0.42, 0.62] },
  nyc: { cloud: [0.3, 0.9, 0.6, 0.0], tint: [0.98, 0.99, 1.04], haze: [0.86, 0.88, 0.92, 0.3], front: [2, 0.35], fcol: [0.9, 0.9, 0.88] },
  tokyo: { cloud: [0.58, 1.6, 0.8, 0.5], tint: [1.04, 0.86, 1.06], haze: [0.5, 0.22, 0.42, 0.35], front: [3, 0.55], fcol: [0.95, 0.3, 0.5] },
  paris: { cloud: [0.6, 1.5, 0.8, 0.9], tint: [1.05, 0.95, 0.96], haze: [1.0, 0.8, 0.66, 0.2], front: [4, 0.7], fcol: [0.3, 0.32, 0.36] },
  rio: { cloud: [0.62, 2.2, 1.0, 0.2], tint: [1.04, 1.04, 1.04], haze: [0.9, 0.96, 1.0, 0.18], front: [0, 0], fcol: [0.2, 0.5, 0.5] },
  cairo: { cloud: [0.8, 1.2, 1.6, 0.3], tint: [1.04, 0.96, 0.84], haze: [0.92, 0.76, 0.52, 0.5], front: [5, 0.8], fcol: [0.6, 0.45, 0.3] },
  gdl: { cloud: [0.56, 1.6, 0.9, 0.4], tint: [1.02, 0.95, 1.04], haze: [0.92, 0.8, 0.9, 0.2], front: [1, 0.4], fcol: [0.55, 0.32, 0.22] },
  london: { cloud: [0.22, 0.8, 1.2, 0.0], tint: [0.86, 0.88, 0.9], haze: [0.7, 0.73, 0.74, 0.45], front: [2, 0.6], fcol: [0.9, 0.9, 0.88] },
  rome: { cloud: [0.6, 1.8, 0.7, 0.6], tint: [1.06, 0.98, 0.9], haze: [1.0, 0.86, 0.62, 0.22], front: [1, 0.55], fcol: [0.26, 0.4, 0.26] },
};
// rome also has the tall rounded windows on its grander walls: those take the arched kind on top of the shutters
const TEX_ARCH = { rome: 0.3 };
const TEX = { key: '', list: null, imgs: {}, asked: false };

// once per frame from applyTimeOfDay (ps1.js): the city's own sky, eased in, and its fronts
function texSky(city) {
  const k = city && typeof climaKey === 'function' ? climaKey() : '', C = TEX_CITY[k];
  const U = SKY_U, e = TEX.key === k ? 0.04 : 1;   // a new city takes its sky at once; the same one only drifts
  const tc = C ? C.cloud : [0.5, 1.4, 1, 0], tt = C ? C.tint : [1, 1, 1], th = C ? C.haze : [0, 0, 0, 0];
  U.uCloud.value.x += (tc[0] - U.uCloud.value.x) * e; U.uCloud.value.y += (tc[1] - U.uCloud.value.y) * e;
  U.uCloud.value.z += (tc[2] - U.uCloud.value.z) * e; U.uCloud.value.w += (tc[3] - U.uCloud.value.w) * e;
  U.uCloudTint.value.set(U.uCloudTint.value.x + (tt[0] - U.uCloudTint.value.x) * e, U.uCloudTint.value.y + (tt[1] - U.uCloudTint.value.y) * e, U.uCloudTint.value.z + (tt[2] - U.uCloudTint.value.z) * e);
  U.uHaze.value.set(U.uHaze.value.x + (th[0] - U.uHaze.value.x) * e, U.uHaze.value.y + (th[1] - U.uHaze.value.y) * e, U.uHaze.value.z + (th[2] - U.uHaze.value.z) * e, U.uHaze.value.w + (th[3] - U.uHaze.value.w) * e);
  if (TEX.key === k) return;
  TEX.key = k;
  const F = SHARED.uFacade.value;
  if (C) { F.set(C.front[0], C.front[1], TEX_ARCH[k] || 0, 0); SHARED.uFacadeCol.value.fromArray(C.fcol); }
  else F.set(0, 0, 0, 0);
  texImages(k);
}
// the images made with IA, if tex/lista.json names any for this city: {"cdmx": {"cielo": "cdmx-cielo.jpg", "fachada": "cdmx-fachada.jpg"}}
function texImages(k) {
  U0();
  if (!TEX.asked) {
    TEX.asked = true;
    if (typeof MANUAL !== 'undefined' && MANUAL) return;   // tests: always the drawn ones
    fetch('tex/lista.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).then(j => { TEX.list = j || {}; if (TEX.key) texImages(TEX.key); }).catch(() => { TEX.list = {}; });
    return;
  }
  const L = TEX.list && TEX.list[k];
  if (!L) return;
  const load = (f, on) => {
    if (!f || !/^[\w.-]+\.(jpe?g|png|webp)$/.test(f)) return;   // only a plain file name in tex/
    const t = TEX.imgs[f];
    if (t) { on(t); return; }
    new THREE.TextureLoader().load('tex/' + f, tx => { tx.colorSpace = THREE.NoColorSpace; TEX.imgs[f] = tx; if (TEX.key === k) on(tx); });
  };
  load(L.cielo, tx => { SKY_U.uSkyTex.value = tx; SKY_U.uSkyTexOn.value = Math.max(0, Math.min(1, L.cieloK === undefined ? 0.75 : L.cieloK)); });
  load(L.fachada, tx => { tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.needsUpdate = true; SHARED.uFacadeTex.value = tx; SHARED.uFacadeOn.value = Math.max(0, Math.min(1, L.fachadaK === undefined ? 0.6 : L.fachadaK)); });
}
function U0() { SKY_U.uSkyTexOn.value = 0; SHARED.uFacadeOn.value = 0; }
