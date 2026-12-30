'use strict';
// The PlayStation 1 look, shared by every mesh in the game.
//  - the picture is RW x RH pixels, scaled up by whole numbers with no smoothing (index.html)
//  - vertices snap to that pixel grid, so edges shimmer and wobble as things move
//  - textures are warped (affine mapping) and read on a coarse texel grid, never smoothed
//  - colour is posterised to about 15 bits with an ordered dither
//  - linear fog is the draw distance; light is per vertex and flat on boxes
// Everything is drawn in code: no image files.

let RW = 384; const RH = 216;   // RW: the width of the HUD's box, in units (it grows in play on a phone held sideways: index.html fit)
let VIEWW = 384, SAFE_L = 0;      // the 3D picture's width in units (wider than 384 edge to edge on a sideways phone), and where the HUD's box starts in it

const SHARED = {
  uRes: { value: new THREE.Vector2(RW, RH) },
  uLightDir: { value: new THREE.Vector3(0.55, 0.38, 0.5).normalize() },
  uSun: { value: new THREE.Vector3(1.0, 0.62, 0.36) },
  uAmbient: { value: new THREE.Vector3(0.46, 0.38, 0.52) },
  uFogColor: { value: new THREE.Vector3(0.88, 0.42, 0.26) },
  uFogNear: { value: 80 },
  uFogFar: { value: 260 },
  uNight: { value: 0 },
  uTime: { value: 0 },
  uSnap: { value: HIRES ? 0 : 1 },
  uLevels: { value: 24 },
  uBlack: { value: new THREE.Vector3(0, 0, 40) },   // x, z, radius of the zone whose windows go dark
  uBlackAmt: { value: 0 },                          // 0 none .. 1 all dark
  uCutA: { value: new THREE.Vector3() }, uCutB: { value: new THREE.Vector3() }, uCutR: { value: 0 },   // the cutaway (city.js cityCut)
  uMapTex: { value: null },                         // a real city's streets (cities.js), painted on the ground
  uMapOn: { value: 0 },
  uFacade: { value: new THREE.Vector4(0, 0, 0, 0) },  // texturas.js: kind of front (0 plain, 1 shutters, 2 white sash, 3 signs, 4 arched, 5 deep), how many, -, -
  uFacadeCol: { value: new THREE.Vector3(0.3, 0.45, 0.32) },
  uFacadeTex: { value: null },
  uFacadeOn: { value: 0 },
  uMapZ: { value: 64 },
  // the style (style.js): how much texture noise, how much of a glow survives real light, the sun's shadow
  uDetail: { value: STYLE.detail === undefined ? 1 : STYLE.detail },
  uPattern: { value: STYLE.pattern === undefined ? 1 : STYLE.pattern },
  uGlowK: { value: STYLE.glowK === undefined ? 1 : STYLE.glowK },
  uShadowMap: { value: null },
  uShadowMat: { value: new THREE.Matrix4() },
  uShadowOn: { value: 0 },
  uShadowK: { value: 1 },                           // how dark the shadows fall: 0 at dusk, softer under the moon and the clouds (clima.js)
  uShadowTexel: { value: 1 / 2048 },
  uSoft: { value: STYLE.shadowSoft || 0 },
  uShadowQ: { value: 1 },                           // calidad.js: 0 one hard tap, 1 a 3 x 3 grid, 2 a turned disc of 16 (the softest edge)
  uPxK: { value: 1 },                               // picture pixels per 720p pixel, for patterns drawn on screen
  // up to eight point lights (fires, the breath, explosions), lighting each vertex: x, y, z, radius
  uPL: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, -999, 0, 1)) },
  uPC: { value: Array.from({ length: 8 }, () => new THREE.Vector3(0, 0, 0)) },        // colour times strength
};

const GLSL_COMMON = `
float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float bayer2(vec2 a) { a = floor(a); return fract(a.x / 2.0 + a.y * a.y * 0.75); }
float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i), b = hash21(i + vec2(1.0, 0.0)), c = hash21(i + vec2(0.0, 1.0)), d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
`;
// the point lights, summed at a vertex; flat faces still catch a little from behind (wrap)
const GLSL_LIGHTS = `
uniform vec4 uPL[8];
uniform vec3 uPC[8];
vec3 pointLights(vec3 p, vec3 n, float wrap) {
  vec3 s = vec3(0.0);
  for (int i = 0; i < 8; i++) {
    vec3 L = uPL[i].xyz - p;
    float d = length(L);
    float att = clamp(1.0 - d / max(uPL[i].w, 0.001), 0.0, 1.0);
    float ndl = max(dot(n, L / max(d, 0.001)), 0.0) * (1.0 - wrap) + wrap;
    s += uPC[i] * (att * att * ndl);
  }
  return s;
}
`;

// ---- the standard material: world blocks, figures, ground ------------------------------------
const VERT_STD = `
uniform vec2 uRes;
uniform vec3 uLightDir;
uniform vec3 uSun;
uniform vec3 uAmbient;
uniform float uSnap;
#ifdef USE_TINT_ATTR
attribute vec4 aTint;
#endif
#ifdef USE_BURN_ATTR
attribute float aBurn;
#endif
#ifdef USE_FLOOD
// agua.js: the flood's grid. Each corner: when the wave reaches it, the still water's depth, its crest, and 1 out at sea
attribute vec4 aFlood;
uniform vec4 uFl;   // the wave's clock, when the coast starts to drain, how long a drain takes
#endif
varying vec3 vUvW;
varying vec3 vLight;
varying float vDepth;
varying vec4 vTint;
varying float vBurn;
varying vec3 vWorld;
varying float vUp;
varying vec3 vN;
varying vec3 vPt;
${GLSL_LIGHTS}
void main() {
  mat4 m = modelMatrix;
#ifdef USE_INSTANCING
  m = modelMatrix * instanceMatrix;
#endif
  vec3 pos = position;
  float flFoam = 0.0;
#ifdef USE_FLOOD
  {   // the same sums as agua.js flDepthCell: it rises as the wave reaches it, holds, and drains (the far streets first)
    float L = uFl.x - aFlood.x, sea = aFlood.w;
    float ds = max(aFlood.x + 2.5, uFl.y - aFlood.x * 0.35);
    float dr = 1.0 - smoothstep(ds, ds + uFl.z, uFl.x);
    float dep = sea > 0.5 ? 0.0 : aFlood.y * smoothstep(0.0, 0.9, L) * dr;
    float cr = L >= 0.0 ? exp(-L * 1.8) : (sea > 0.5 ? exp(-L * L * 5.0) : 0.0);   // out at sea the swell rises before it passes
    cr *= aFlood.z * dr;
    float h = dep + cr;
    pos.y = h > 0.03 ? (sea > 0.5 ? -1.0 : 0.0) + h + 0.05 : -1.6;   // dry: under the ground (or the sea), out of sight
    flFoam = clamp(cr * 0.7 - 0.05, 0.0, 1.0) + (L > 0.0 && L < 1.4 ? (1.4 - L) * 0.35 : 0.0) * step(0.5, aFlood.y + sea);
  }
#endif
  vec4 wp = m * vec4(pos, 1.0);
  vec4 mv = viewMatrix * wp;
  vec4 clip = projectionMatrix * mv;
  if (uSnap > 0.5 && clip.w > 0.2) {
    vec2 grid = uRes * 0.5;
    clip.xy = floor(clip.xy / clip.w * grid + 0.5) / grid * clip.w;
  }
  gl_Position = clip;
  vec3 n = normalize(mat3(m) * normal);
  float nl = max(dot(n, uLightDir), 0.0);
  vLight = min(uAmbient + uSun * nl + pointLights(wp.xyz, n, 0.3), vec3(1.7));
  vUp = n.y;
  vN = n;
#if STYLE == 0
  vPt = vec3(0.0);
  vUvW = vec3(uv * clip.w, clip.w);   // affine: the texture warps across a face, as on the PS1
#else
  vPt = pointLights(wp.xyz, n, 0.3);
  vUvW = vec3(uv, 1.0);
#endif
  vDepth = -mv.z;
  vWorld = wp.xyz;
#ifdef USE_TINT_ATTR
  vTint = aTint;
#else
  vTint = vec4(1.0, 1.0, 1.0, 0.5);
#endif
#ifdef USE_FLOOD
  vTint = vec4(1.0, 1.0, 1.0, clamp(flFoam, 0.0, 1.0));   // the foam, for the fragment (mat 15)
#endif
#ifdef USE_BURN_ATTR
  vBurn = aBurn;
#else
  vBurn = 0.0;
#endif
}
`;

const FRAG_STD = `
uniform vec3 uFogColor;
uniform float uFogNear;
uniform float uFogFar;
uniform float uNight;
uniform float uTime;
uniform float uLevels;
uniform float uMat;
uniform float uGlow;
uniform float uTexel;
uniform float uAlpha;
uniform vec3 uBase;
uniform vec3 uBlack;
uniform float uBlackAmt;
uniform vec3 uSun;
uniform vec3 uLightDir;
uniform vec4 uPL[8];
uniform vec3 uPC[8];
varying vec3 vUvW;
varying vec3 vLight;
varying float vDepth;
varying vec4 vTint;
varying float vBurn;
varying vec3 vWorld;
varying float vUp;
varying vec3 vN;
varying vec3 vPt;
uniform float uDetail;
uniform float uPxK;
uniform float uPattern;
uniform float uGlowK;
uniform float uFogMax;
uniform sampler2D uMapTex;
uniform float uMapOn;
uniform float uMapZ;
uniform vec4 uFacade;
uniform vec3 uFacadeCol;
uniform sampler2D uFacadeTex;
uniform float uFacadeOn;
uniform vec3 uAmbient;
uniform vec3 uCutA;
uniform vec3 uCutB;
uniform float uCutR;
${GLSL_COMMON}
float nh(vec2 p) { return mix(0.5, hash21(p), uDetail); }   // texture noise, softened by the style
#if STYLE != 0
uniform sampler2D uShadowMap;
uniform mat4 uShadowMat;
uniform float uShadowOn;
uniform float uShadowK;
uniform float uShadowTexel;
uniform float uSoft;
uniform float uShadowQ;
float shadowAt(vec3 wp, vec3 n) {
  if (uShadowOn < 0.5) return 1.0;
  vec4 sp = uShadowMat * vec4(wp + n * 0.12, 1.0);
  vec3 s = sp.xyz / sp.w * 0.5 + 0.5;
  if (s.x < 0.0 || s.x > 1.0 || s.y < 0.0 || s.y > 1.0 || s.z > 1.0) return 1.0;
  float b = 0.0009;
  if (uSoft < 0.5 || uShadowQ < 0.5) return mix(1.0, step(s.z - b, texture2D(uShadowMap, s.xy).r), uShadowK);
  float r = uSoft * uShadowTexel;
  float a = 0.0;
  if (uShadowQ > 1.5) {
    // a disc of 16 taps, turned a different way at each pixel: the edge is a soft gradient, never a staircase
    float ang = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) * 6.2832, ca = cos(ang), sa = sin(ang);
    mat2 rot = mat2(ca, sa, -sa, ca);
    for (int i = 0; i < 16; i++) {
      float fi = float(i), d = sqrt((fi + 0.5) / 16.0) * 1.7, t = fi * 2.39996;
      a += step(s.z - b, texture2D(uShadowMap, s.xy + rot * vec2(cos(t), sin(t)) * d * r).r);
    }
    return mix(1.0, a / 16.0, uShadowK);
  }
  for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) a += step(s.z - b, texture2D(uShadowMap, s.xy + vec2(float(i), float(j)) * r).r);
  return mix(1.0, a / 9.0, uShadowK);
}
#endif
void main() {
#ifdef CUTAWAY
  // a wall between the camera and the monster is not drawn: a cone from the camera, widening towards the monster
  if (uCutR > 0.0) {
    vec3 ab = uCutB - uCutA;
    float t = clamp(dot(vWorld - uCutA, ab) / max(dot(ab, ab), 1.0), 0.0, 1.0);
    if (t < 0.84 && length(vWorld - uCutA - ab * t) < mix(2.5, uCutR, t / 0.84)) discard;
  }
#endif
  vec2 uv = vUvW.xy / vUvW.z;
  vec2 tx = uv * uTexel;
  vec2 q = floor(tx);
  float seed = vTint.a;
  vec3 col = uBase * vTint.rgb;
  vec3 addC = vec3(0.0);   // light added after shading: the sea's glitter and the fires it mirrors
  float side = 1.0 - step(0.6, abs(vUp));
  float winE = 0.0;
  vec3 winC = vec3(1.0, 0.82, 0.42);
  float m = uMat;
  if (m < 0.5) {
    col *= 0.92 + 0.16 * nh(q + seed * 17.0);
  } else if (m < 1.5) {
    // wooden planks, small windows
    if (side > 0.5) {
      float plank = floor(q.y * 0.5);
      col *= 0.84 + 0.26 * nh(vec2(plank, seed * 41.0));
      if (mod(q.y, 2.0) < 1.0) col *= mix(1.0, 0.82, uPattern);
      float hasWin = step(0.3, hash21(vec2(seed * 7.0, 1.7)));
      if (hasWin > 0.5 && q.x >= 2.0 && q.x <= 5.0 && q.y >= 2.0 && q.y <= 5.0) {
        if (q.x < 2.5 || q.x > 4.5 || q.y < 2.5 || q.y > 4.5) {
          col = vec3(0.86, 0.82, 0.72);
        } else {
          winE = step(hash21(vec2(seed * 91.0, 3.1)), 0.24 + 0.7 * uNight);
          col = mix(vec3(0.10, 0.13, 0.22), uFogColor * 0.6, step(3.5, q.y) * 0.5);
        }
      }
    } else {
      col = vec3(0.34, 0.27, 0.25) * (0.9 + 0.2 * nh(q + seed * 3.0)) * (0.8 + 0.4 * vTint.r);
    }
  } else if (m < 2.5 && seed < 0.0) {
    // painted wall or smooth stone (cities.js): the tint is the colour; from -0.5 up it has windows
    float sd = -seed;
    col = vTint.rgb * (0.93 + 0.1 * nh(q * 0.5 + sd * 31.0));
    if (uFacadeOn > 0.0 && side > 0.5) col = mix(col, col * 1.6 * texture2D(uFacadeTex, fract(tx / 8.0)).rgb, 0.55 * uFacadeOn);   // the city's own painted front (tex/)
    if (side > 0.5) {
      if (mod(q.y, 8.0) < 0.6) col *= mix(1.0, 0.9, uPattern);
      float hasWin = step(sd, 0.5) * step(0.2, hash21(vec2(sd * 7.0, 2.7)));
      float fk = uFacade.x, own = step(hash21(vec2(sd * 13.0, 9.1)), uFacade.y);   // texturas.js: this city's kind of front, on some of its walls
      if (hasWin > 0.5 && fk > 3.5 && fk < 4.5 && own > 0.5) {
        // tall windows with a rounded top and an iron rail under them (Paris, Rome)
        vec2 w = tx - vec2(3.5, 2.6);
        float inWin = step(abs(w.x), 1.05) * step(0.0, w.y) * step(w.y, 2.4) * step(length(vec2(w.x, max(w.y - 1.4, 0.0))), 1.05);
        float rail = step(abs(w.x), 1.4) * step(abs(w.y + 0.15), 0.18);
        if (inWin > 0.5) { winE = step(hash21(vec2(sd * 91.0, 5.3)), 0.24 + 0.7 * uNight); col = vec3(0.09, 0.11, 0.19); }
        else if (rail > 0.5) col = vec3(0.12, 0.12, 0.14);
        else if (step(abs(w.x), 1.35) * step(-0.1, w.y) * step(w.y, 2.75) > 0.5) col *= 1.1;   // the stone frame
      } else if (hasWin > 0.5 && q.x >= 2.0 && q.x <= 5.0 && q.y >= 3.0 && q.y <= 5.0) {
        if (q.x < 2.5 || q.x > 4.5 || q.y < 3.5) {
          col *= 1.08;
          if (own > 0.5 && fk > 1.5 && fk < 2.5) col = vec3(0.93, 0.92, 0.88);   // white sash frames (London)
        } else {
          winE = step(hash21(vec2(sd * 91.0, 5.3)), 0.24 + 0.7 * uNight);
          col = fk > 4.5 && own > 0.5 ? vec3(0.05, 0.04, 0.04) : vec3(0.09, 0.11, 0.19);   // a deep opening, no glass (Cairo)
          if (own > 0.5 && fk > 1.5 && fk < 2.5 && abs(tx.y - 4.25) < 0.12) col = vec3(0.93, 0.92, 0.88);   // the sash bar
        }
      }
      // shutters beside the window, in the city's colour (Rome's green, Mexico's blues and ochres)
      if (hasWin > 0.5 && own > 0.5 && fk > 0.5 && fk < 1.5 && (q.x == 1.0 || q.x == 6.0) && q.y >= 3.0 && q.y <= 5.0) {
        col = uFacadeCol * (0.85 + 0.25 * hash21(vec2(sd * 5.0, q.y))) * (mod(tx.y * 3.0, 1.0) < 0.5 ? 1.0 : 0.82);
      }
      // signs up the side of a building, lit at night (Tokyo)
      if (fk > 2.5 && fk < 3.5 && own > 0.5 && q.x <= 0.0) {
        float sh = hash21(vec2(sd * 3.0, floor(tx.y / 4.0)));
        vec3 sc = sh < 0.33 ? vec3(0.95, 0.25, 0.45) : sh < 0.66 ? vec3(0.25, 0.75, 0.95) : vec3(0.98, 0.82, 0.25);
        col = sc * 0.8; winE = 0.4 + 0.6 * uNight; winC = sc;
      }
    } else col *= 0.86;
  } else if (m < 2.5) {
    // brick, with windows
    if (side > 0.5) {
      float row = floor(q.y * 0.5);
      float off = mod(row, 2.0) * 2.0;
      float bx = floor((q.x + off) * 0.25);
      col *= 0.80 + 0.32 * nh(vec2(row + bx * 7.0, seed * 53.0));
      if (mod(q.y, 2.0) < 1.0 || mod(q.x + off, 4.0) < 1.0) col = mix(col, vec3(0.62, 0.58, 0.55), 0.5 * uPattern);
      float hasWin = step(0.25, hash21(vec2(seed * 7.0, 2.7)));
      if (hasWin > 0.5 && q.x >= 2.0 && q.x <= 5.0 && q.y >= 3.0 && q.y <= 5.0) {
        if (q.x < 2.5 || q.x > 4.5 || q.y < 3.5) {
          col = vec3(0.78, 0.74, 0.68);
        } else {
          winE = step(hash21(vec2(seed * 91.0, 5.3)), 0.24 + 0.7 * uNight);
          col = vec3(0.09, 0.11, 0.19);
        }
      }
    } else {
      col = vec3(0.30, 0.28, 0.30) * (0.9 + 0.2 * nh(q + seed * 3.0)) * (0.8 + 0.4 * vTint.r);
    }
  } else if (m < 3.5) {
    // glass curtain wall: four panes a face, lit ones at night
    if (side > 0.5) {
      vec2 pq = mod(q, 4.0);
      vec2 pc = floor(q / 4.0);
      float pr = hash21(pc + seed * 17.0);
      if (pq.x < 1.0 || pq.y < 1.0) {
        col = vec3(0.14, 0.18, 0.22) * vTint.rgb;
      } else {
        vec3 glass = mix(vec3(0.20, 0.42, 0.56), uFogColor * 0.85, 0.25 + 0.35 * (pq.y / 4.0));
        col = glass * (0.85 + 0.3 * pr) * vTint.rgb;
        winE = step(hash21(pc + seed * 29.0 + 5.0), 0.20 + 0.7 * uNight);
        winC = vec3(1.0, 0.88, 0.55);
      }
    } else {
      col = vec3(0.26, 0.28, 0.32) * (0.9 + 0.2 * nh(q + seed * 3.0));
    }
  } else if (m < 5.5) {
    // the ground: roads, kerbs, plots, the quay
    vec2 w = vWorld.xz;
    vec2 l = mod(w + 12.0, 24.0) - 12.0;
    vec2 tw = floor(w);
    float n = mix(0.5, hash21(tw), uDetail);
    float ax = abs(l.x);
    float az = abs(l.y);
    bool inCity = w.y < 78.0;                       // the grid of streets runs on past the city, to the skyline
    vec2 pc = floor((w + 12.0) / 24.0) * 24.0;       // the centre of this plot
    bool park = abs(pc.x) <= 72.0 && pc.y >= -48.0 && (abs(pc.x) == 72.0 || pc.y == -48.0);
    if (uMapOn > 0.5 && w.y <= uMapZ) {
      // a real city: its own streets, painted on a map that covers the whole ground (cities.js)
      col = texture2D(uMapTex, vec2((w.x + 200.0) / 400.0, 1.0 - (w.y + 202.0) / 280.0)).rgb * (0.95 + 0.1 * n);
    } else if (w.y > 64.0 && abs(w.x) < 90.0) {
      col = vec3(0.50, 0.50, 0.55) * (0.92 + 0.14 * n);
      if (mod(tw.x, 8.0) < 1.0) col *= 0.88;
      if (w.y > 76.0) {
        if (mod(tw.x + tw.y, 4.0) < 2.0) col = vec3(0.90, 0.75, 0.20); else col = vec3(0.15, 0.15, 0.17);
      }
    } else if (inCity) {
      bool roadX = az > 8.0;
      bool roadZ = ax > 8.0;
      if (roadX || roadZ) {
        col = vec3(0.20, 0.20, 0.26) * (0.92 + 0.16 * n);
        if (!(roadX && roadZ)) {
          if ((roadX && az < 9.0) || (roadZ && ax < 9.0)) col = vec3(0.50, 0.50, 0.55);
          else if (roadX && az > 11.4 && mod(w.x, 4.0) < 2.0) col = vec3(0.85, 0.70, 0.20);
          else if (roadZ && ax > 11.4 && mod(w.y, 4.0) < 2.0) col = vec3(0.85, 0.70, 0.20);
          // zebra crossings just before each crossing
          else if (roadX && ax > 5.6 && ax < 7.6 && mod(w.y, 1.2) < 0.6) col = vec3(0.80, 0.80, 0.84);
          else if (roadZ && az > 5.6 && az < 7.6 && mod(w.x, 1.2) < 0.6) col = vec3(0.80, 0.80, 0.84);
        }
      } else if (park) { // the ring of parks round the city: grass and a gravel path
        col = mix(vec3(0.18, 0.40, 0.20), vec3(0.28, 0.52, 0.24), n);
        if (abs(ax - 4.5) < 0.8 || abs(az - 4.5) < 0.8) col = vec3(0.58, 0.50, 0.38) * (0.92 + 0.14 * n);
      } else {
        col = vec3(0.40, 0.40, 0.45) * (0.92 + 0.14 * n);
        if (mod(tw.x, 4.0) < 1.0 || mod(tw.y, 4.0) < 1.0) col *= 0.9;
        if (ax > 7.0 || az > 7.0) col = vec3(0.52, 0.52, 0.57) * (0.94 + 0.1 * n);   // the pavement along the plot's edge
      }
    } else {
      col = mix(vec3(0.22, 0.28, 0.20), vec3(0.32, 0.30, 0.22), n);
    }
  } else if (m < 6.5) {
    // grass of the plaza, with a cross of paths
    vec2 w = vWorld.xz;
    vec2 l = mod(w + 12.0, 24.0) - 12.0;
    float n = mix(0.5, hash21(floor(w)), uDetail);
    col = mix(vec3(0.18, 0.40, 0.20), vec3(0.28, 0.52, 0.24), n);
    if (abs(l.x) < 1.6 || abs(l.y) < 1.6) col = vec3(0.58, 0.50, 0.38) * (0.92 + 0.14 * n);
  } else if (m < 7.5 || (m > 14.5 && m < 15.5)) {
    // the sea: a swell, the sun's (or the moon's) glitter, foam along the quay, the fires mirrored
    // (15: the flood in the streets, agua.js: the same water, churned brown, with the wave's foam in vTint.a)
#if STYLE == 0
    vec2 w = floor(vWorld.xz * 0.5);
#else
    vec2 w = vWorld.xz * 0.5;
#endif
    float wv = sin(w.x * 0.7 + uTime * 0.9) + sin(w.y * 0.6 - uTime * 0.7) + sin((w.x + w.y) * 0.4 + uTime * 0.5);
    col = mix(vec3(0.06, 0.12, 0.26), vec3(0.22, 0.34, 0.52), smoothstep(-1.5, 2.2, wv));
#if STYLE == 0
    if (hash21(w + floor(uTime * 2.0)) > 0.985) col = mix(vec3(0.62, 0.66, 0.80), uFogColor, 0.3);
#else
    col = mix(col, mix(vec3(0.62, 0.70, 0.86), uFogColor, 0.3), smoothstep(2.1, 2.6, wv) * 0.6);
#endif
    if (m > 14.5) {
      col = mix(col, vec3(0.40, 0.38, 0.28), 0.5);   // churned up: mud and sand in it
#if STYLE == 0
      float fo = hash21(floor(vWorld.xz * 1.5) + vec2(floor(uTime * 5.0), 7.0));
#else
      float fo = vnoise(vWorld.xz * 1.1 + vec2(uTime * 1.3, -uTime * 0.7));
#endif
      col = mix(col, vec3(0.88, 0.92, 0.96), smoothstep(0.15, 0.55, vTint.a * (0.55 + 0.7 * fo)));
    }
    vec3 vv = normalize(vWorld - cameraPosition);
    vec3 nw = normalize(vec3(0.17 * sin(w.x * 1.3 + uTime * 1.7), 1.0, 0.17 * sin(w.y * 1.1 - uTime * 1.3)));
    float glit = pow(max(dot(reflect(vv, nw), uLightDir), 0.0), 40.0);
    addC += uSun * glit * (1.5 - uNight * 0.9);
    float fz = vWorld.z - 78.0;
    if (fz > 0.0 && fz < 3.2) {
#if STYLE == 0
      float fn = hash21(floor(vWorld.xz * 1.5) + vec2(floor(uTime * 4.0), 3.0));
#else
      float fn = vnoise(vWorld.xz * 1.3 + vec2(uTime * 0.8, 0.0));
#endif
      if (fn > 0.28 + fz * 0.22) col = mix(col, vec3(0.86, 0.90, 0.96), 0.7);
    }
    vec2 w2 = floor(vWorld.xz * 1.5);
#if STYLE == 0
    float shim = step(0.45, hash21(w2 + vec2(floor(uTime * 6.0), 1.0)));
#else
    float shim = 0.55 + 0.45 * sin(vWorld.x * 2.1 + vWorld.z * 0.7 + uTime * 5.0);
#endif
    for (int i = 0; i < 8; i++) {
      float dd = distance(vWorld.xz, uPL[i].xz);
      addC += uPC[i] * (0.20 * clamp(1.0 - dd / (uPL[i].w * 1.5), 0.0, 1.0) * shim);
    }
  } else if (m < 8.5) {
    // monster skin: rows of scales
    float row = floor(q.y * 0.5);
    float sc = mod(q.x + mod(row, 2.0), 2.0);
    if (sc < 1.0) col *= mix(1.0, 0.80, uPattern);
    col *= 0.92 + 0.16 * nh(vec2(floor(q.x * 0.5), row) + seed * 5.0);
    if (mod(q.y, 2.0) < 1.0) col *= mix(1.0, 0.9, uPattern);
  } else if (m < 9.5) {
    // army olive, patchy
    float b = hash21(floor(tx * 0.5) + 3.0);
    col *= mix(1.0, 0.82 + 0.3 * step(0.55, b), uPattern);
  } else if (m < 10.5) {
    // tank tread links
    if (mod(q.x, 2.0) < 1.0) col *= 0.55; else col *= 0.85;
  } else if (m < 12.5) {
    // fuel tank: white with two red bands
    float v = uv.y;
    if ((v > 0.12 && v < 0.30) || (v > 0.62 && v < 0.80)) col = vec3(0.78, 0.15, 0.12);
    else col = vec3(0.88, 0.88, 0.90);
    col *= 0.9 + 0.2 * nh(q + 3.0);
  } else if (m < 13.5) {
    // a chunk of rubble
    col *= 0.78 + 0.4 * nh(q + seed * 11.0);
  } else {
    // a warning mark on the ground: pulses
    col = uBase * (0.8 + 0.2 * sin(uTime * 14.0));
  }
#if STYLE == 2
  // blocks: every face is a grid of small cubes, each its own shade, with a dark seam and a lit top edge
  if (m < 4.5 || (m > 7.5 && m < 13.5)) {
    vec2 vc = tx * 0.5;
    vec2 fc = fract(vc);
    float e = min(min(fc.x, 1.0 - fc.x), min(fc.y, 1.0 - fc.y));
    col *= 0.90 + 0.20 * hash21(floor(vc) + seed * 7.0 + 3.1);
    col *= mix(0.70, 1.0, smoothstep(0.03, 0.13, e));
    col *= 1.0 + 0.12 * step(0.86, fc.y);
  } else if (m > 4.5 && m < 6.5) {
    vec2 fc = fract(vWorld.xz);
    float e = min(min(fc.x, 1.0 - fc.x), min(fc.y, 1.0 - fc.y));
    col *= 0.93 + 0.12 * hash21(floor(vWorld.xz) + 5.7);
    col *= mix(0.78, 1.0, smoothstep(0.02, 0.10, e));
  }
#endif
#if STYLE == 4
  // night and rain: windows in neon colours, the street dark and wet
  if (winE > 0.0) {
    float hw = hash21(vec2(floor(seed * 9.0), 4.7));
    winC = hw < 0.62 ? vec3(1.0, 0.80, 0.50) : hw < 0.80 ? vec3(0.40, 0.92, 1.0) : hw < 0.93 ? vec3(1.0, 0.35, 0.72) : vec3(0.70, 0.50, 1.0);
    winE *= step(0.35, hash21(q + seed * 3.3));
  }
  if (m > 4.5 && m < 5.5) col *= 0.55;
#endif
#if STYLE == 8
  // neon retro: every surface dark violet, the streets a glowing grid, windows in pink and cyan
  if (m > 7.5 && m < 8.5) col *= 0.55;   // the monster keeps its colour, a little dimmed
  else col = mix(col * 0.20, vec3(dot(col, vec3(0.33))) * vec3(0.35, 0.22, 0.55), 0.55);
  if (m > 4.5 && m < 6.5) {
    vec2 gw = abs(fract(vWorld.xz / 4.0 + 0.5) - 0.5) * 4.0;
    vec2 fw = fwidth(vWorld.xz) * 1.2;
    float gl = 1.0 - smoothstep(0.0, 0.10 + max(fw.x, fw.y), min(gw.x, gw.y));
    addC += mix(vec3(1.0, 0.20, 0.75), vec3(0.20, 0.85, 1.0), step(0.0, sin(vWorld.x * 0.02 + vWorld.z * 0.03))) * gl * 0.85;
  }
  if (winE > 0.0) {
    winC = hash21(vec2(floor(seed * 9.0), 2.2)) < 0.5 ? vec3(0.25, 0.95, 1.0) : vec3(1.0, 0.30, 0.85);
    winE *= step(0.55, hash21(q + seed * 3.3));
  }
#endif
#if STYLE == 7
  // watercolour: the pigment pools unevenly, so every wash varies a little across the world
  if (m < 6.5 || (m > 7.5 && m < 8.5)) col *= 0.88 + 0.24 * vnoise(vWorld.xz * 0.16 + vec2(vWorld.y * 0.21, seed * 7.0));
  if (m > 7.5 && m < 8.5) col = mix(vec3(dot(col, vec3(0.3, 0.55, 0.15))), col, 0.78);   // the monster in a softer pigment
#endif
#if STYLE == 10
  col = mix(col, vec3(1.0, 0.98, 0.97), 0.30);   // pastel: every colour washed with white
  winE *= 0.25;
#endif
  float bo = 1.0 - uBlackAmt * (1.0 - smoothstep(uBlack.z * 0.55, uBlack.z, distance(vWorld.xz, uBlack.xy)));
  winE *= bo;
  // a building losing its power: the windows flicker (-0.5), then stay dark (-1)
  if (vBurn < -0.25) winE *= vBurn < -0.75 ? 0.0 : step(0.45, hash21(vec2(floor(uTime * 16.0), seed * 13.0 + q.x)));
#if STYLE == 0
  vec3 lit = col * vLight;
  lit = mix(lit, col, uGlow);
#else
  // real light per pixel: a sky and a ground half to the ambient, the sun with its shadow, and the fires
  vec3 nn = normalize(vN);
  float ndl = max(dot(nn, uLightDir), 0.0);
  float sh = shadowAt(vWorld, nn);
  float hemi = 0.5 + 0.5 * nn.y;
  float ao = abs(nn.y) < 0.6 ? mix(0.58, 1.0, smoothstep(0.0, 4.5, vWorld.y)) : 1.0;   // darker where a wall meets the street
  vec3 L;
#if STYLE == 1
  float band = smoothstep(0.08, 0.14, ndl * sh);      // cartoon: lit or in shade, nothing between
  L = uAmbient * (0.85 + 0.3 * hemi) + uSun * band * 0.8;
  ao = mix(1.0, ao, 0.45);
  L = L * ao + vPt;
#elif STYLE == 4
  L = uAmbient * (0.7 + 0.5 * hemi) + uSun * ndl * 0.55;
  L = L * ao + vPt * 1.7;
#elif STYLE == 6
  float band = smoothstep(0.08, 0.12, ndl * sh);      // comic: lit or in shade, the shade filled with dots
  L = uAmbient * (0.95 + 0.2 * hemi) + uSun * band * 0.7;
  L = L * mix(1.0, ao, 0.4) + vPt;
#elif STYLE == 8
  L = uAmbient * (0.8 + 0.4 * hemi) + uSun * ndl * 0.45;
  L = L * ao + vPt * 1.5;
#elif STYLE == 10
  L = uAmbient * (0.85 + 0.35 * hemi) + uSun * ndl * mix(0.35, 1.0, sh) * 0.75;
  L = L * mix(0.75, 1.0, ao) + vPt;
#else
  L = uAmbient * (0.62 + 0.5 * hemi) + uSun * ndl * sh;
  L = L * ao + vPt;
#endif
  vec3 lit = col * min(L, vec3(2.0));
  lit = mix(lit, col, uGlow >= 0.9 ? uGlow : uGlow * uGlowK);
#if STYLE == 5
  {   // toy plastic: a sharp highlight and a pale rim
    vec3 V = normalize(cameraPosition - vWorld);
    vec3 Hh = normalize(uLightDir + V);
    lit += uSun * pow(max(dot(nn, Hh), 0.0), 48.0) * 0.6 * sh;
    lit += vec3(0.9, 0.95, 1.0) * pow(1.0 - max(dot(nn, V), 0.0), 3.0) * 0.10;
  }
#endif
#if STYLE == 6
  {   // halftone dots, bigger in the shade
    vec2 sp = gl_FragCoord.xy / (4.5 * uPxK);
    sp = vec2(sp.x + sp.y, sp.y - sp.x) * 0.7071;
    float r = length(fract(sp) - 0.5);
    float dotR = 0.52 * clamp((1.0 - band) * 0.85 + (1.0 - hemi) * 0.15, 0.0, 0.8);
    lit *= mix(1.0, 0.45, (1.0 - smoothstep(dotR - 0.05, dotR + 0.05, r)) * step(0.02, dotR));
  }
#endif
#if STYLE == 10
  lit = mix(lit, lit * vec3(0.86, 0.84, 1.08), (1.0 - sh) * step(0.0, ndl - 0.01));   // lavender shadows
#endif
#if STYLE == 7
  // watercolour shadows are painted in blue and violet, never grey
  lit = mix(lit, lit * vec3(0.80, 0.86, 1.14), clamp((1.0 - sh) * step(0.0, ndl - 0.01) + (1.0 - ndl) * 0.45, 0.0, 1.0));
#endif
#endif
  lit = mix(lit, winC, winE);
#if STYLE == 4
  if (m > 4.5 && m < 5.5) {   // the wet street mirrors the fires and lights, stretched towards the camera
    vec3 vv = normalize(vWorld - cameraPosition);
    vec3 rv = reflect(vv, vec3(0.0, 1.0, 0.0));
    float wet = 0.45 + 0.55 * vnoise(vWorld.xz * 0.3);
    for (int i = 0; i < 8; i++) {
      vec3 Lp = uPL[i].xyz - vWorld;
      float dl = length(Lp);
      float att = clamp(1.0 - dl / (uPL[i].w * 3.0), 0.0, 1.0);
      lit += uPC[i] * pow(max(dot(rv, Lp / max(dl, 0.001)), 0.0), 12.0) * att * wet * 1.2;
    }
    lit += uFogColor * 0.6 * pow(1.0 - max(-vv.y, 0.0), 6.0) * wet;
  }
#endif
  lit += addC;
  if (vBurn > 0.01) {
    // burning wood: charred, with texels that glow and flicker like embers
    float fl = 0.5 + 0.5 * sin(uTime * 13.0 + seed * 40.0);
#if STYLE == 0
    float ember = step(0.55, hash21(q + vec2(floor(uTime * 7.0 + seed * 9.0), seed * 31.0)));
#else
    float ember = smoothstep(0.42, 0.72, vnoise(tx * 0.6 + vec2(uTime * 2.3, seed * 31.0 - uTime * 1.7)));   // glowing patches that drift
#endif
    vec3 fire = mix(vec3(0.85, 0.22, 0.05), vec3(1.0, 0.78, 0.22), fl);
    lit = mix(lit * 0.30, fire, clamp(vBurn, 0.0, 1.0) * (0.30 + 0.70 * ember));
  }
  float f = min(clamp((vDepth - uFogNear) / (uFogFar - uFogNear), 0.0, 1.0), uFogMax);   // uFogMax: far mountains stay seen through the haze
  lit = mix(lit, uFogColor, f);
  float d = bayer4(gl_FragCoord.xy);
  if (uAlpha < 0.999 && d >= uAlpha * 0.94) discard;
#if STYLE == 0
  lit = floor(clamp(lit, 0.0, 1.0) * uLevels + d) / uLevels;
#endif
  gl_FragColor = vec4(clamp(lit, 0.0, 1.0), 1.0);
}
`;

// ---- sky ---------------------------------------------------------------------------------------
const SKY_VERT = `
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
  gl_Position.z = gl_Position.w * 0.99999;
}
`;
const SKY_FRAG = `
uniform vec3 uSkyTop;
uniform vec3 uSkyMid;
uniform vec3 uHorizon;
uniform vec3 uSun;
uniform vec3 uLightDir;
uniform vec3 uSunSky;
uniform vec3 uMoonSky;
uniform float uNight;
uniform float uLevels;
uniform float uTime;
uniform vec4 uCloud;      // texturas.js: x where clouds start (lower: more sky covered), y their size, z wind, w high streaks
uniform vec3 uCloudTint;
uniform vec4 uHaze;       // rgb: a band of haze over the horizon, a: how thick
uniform sampler2D uSkyTex;
uniform float uSkyTexOn;  // a painted sky of the city's own (tex/, made with herramientas/texturas-ia), over the drawn one
varying vec3 vDir;
${GLSL_COMMON}
void main() {
  vec3 d = normalize(vDir);
  float h = clamp(d.y, 0.0, 1.0);
#if STYLE == 0
  float hb = floor(h * 10.0 + 0.5) / 10.0;
#else
  float hb = h;
#endif
  vec3 c = mix(uHorizon, uSkyMid, smoothstep(0.0, 0.25, hb));
  c = mix(c, uSkyTop, smoothstep(0.2, 0.9, hb));
  // the sun: a halo in steps and a big flat disc, sinking with the light
  vec3 ld = normalize(uSunSky);
  float sd = max(dot(d, ld), 0.0) * step(-0.02, ld.y);
#if STYLE == 0
  float halo = floor((pow(sd, 7.0) * 0.32 + pow(sd, 60.0) * 0.35) * 8.0) / 8.0;
  c += uSun * (halo + step(0.9972, sd) * 1.1) * (1.0 - uNight);
#elif STYLE == 8
  {   // a big striped sun sinking behind the city
    vec3 sdir = normalize(vec3(0.0, 0.10, -1.0));
    float a = acos(clamp(dot(d, sdir), -1.0, 1.0));
    float rel = (d.y - sdir.y) / 0.26;
    float disk = 1.0 - smoothstep(0.255, 0.265, a);
    float stripes = rel < 0.15 ? step(0.38 + rel * 0.9, fract(rel * 9.0 + 0.3)) : 1.0;
    c = mix(c, mix(vec3(1.0, 0.25, 0.60), vec3(1.0, 0.88, 0.30), smoothstep(-0.9, 0.9, rel)), disk * stripes * step(0.0, d.y));
    c += vec3(1.0, 0.3, 0.6) * pow(max(dot(d, sdir), 0.0), 8.0) * 0.35;
  }
#elif STYLE != 4
  float halo = pow(sd, 6.0) * 0.30 + pow(sd, 50.0) * 0.35;
  c += uSun * (halo + smoothstep(0.9955, 0.9972, sd) * 1.1) * (1.0 - uNight);
#endif
  // a pale moon at night, across the sky from where the sun went down
  float md = max(dot(d, normalize(uMoonSky)), 0.0);
  c += vec3(0.80, 0.84, 1.0) * (step(0.9988, md) * 0.9 + floor(pow(md, 90.0) * 4.0) / 4.0 * 0.18) * uNight;
  // stars that twinkle once night falls
  vec2 sp = floor(d.xz / (abs(d.y) + 0.35) * 60.0);
  float sh = hash21(sp);
  float star = step(0.992, sh) * step(0.15, d.y) * uNight * (0.55 + 0.45 * sin(uTime * 3.0 + sh * 90.0));
#if STYLE != 4
  c += star * 0.9;
#endif
  // clouds: one drifting layer, lit warm on the sun's side, dark and fire-lit from below at night
#if STYLE == 8
  if (false) {
#else
  if (d.y > 0.0) {
#endif
    vec2 cp = d.xz / (d.y + 0.10) * uCloud.y + vec2(uTime * 0.010, uTime * 0.004) * uCloud.z;
#if STYLE == 2
    cp = floor(cp * 7.0) / 7.0;          // blocks: square clouds
#endif
    float n = vnoise(cp) * 0.55 + vnoise(cp * 2.3 + 7.1) * 0.30 + vnoise(cp * 5.1 + 3.7) * 0.15;
#if STYLE == 1 || STYLE == 2
    float cov = step(0.58, n) * smoothstep(0.01, 0.10, d.y) * (1.0 - smoothstep(0.50, 0.85, d.y));   // clean-edged clouds
#elif STYLE == 4
    float cov = smoothstep(0.30, 0.62, n) * smoothstep(0.0, 0.06, d.y);    // a low, heavy overcast
#else
    float cov = smoothstep(uCloud.x, uCloud.x + 0.2, n) * smoothstep(0.01, 0.10, d.y) * (1.0 - smoothstep(0.50, 0.85, d.y));
#endif
    float side = 0.5 + 0.5 * dot(normalize(d.xz + vec2(0.0001)), normalize(ld.xz + vec2(0.0001)));
    float rim = smoothstep(0.50, 0.62, n) - smoothstep(0.62, 0.78, n);
    vec3 cc = mix(uSkyTop * 0.9 + vec3(0.06, 0.02, 0.06), uSun * 0.85 + uHorizon * 0.35, side * (1.0 - uNight));
    cc += uSun * rim * 0.35 * (1.0 - uNight);
    cc = mix(cc, mix(vec3(0.05, 0.04, 0.10), uHorizon * 0.8, 1.0 - smoothstep(0.0, 0.35, d.y)), uNight * 0.85);
#if STYLE == 1
    cc = mix(cc, vec3(1.0, 0.98, 0.95), 0.65 * (1.0 - uNight));
#elif STYLE == 2
    cc = mix(cc, vec3(0.96, 0.97, 1.0), 0.75 * (1.0 - uNight * 0.8));
#elif STYLE == 10 || STYLE == 5
    cc = mix(cc, vec3(1.0, 0.99, 0.98), 0.7 * (1.0 - uNight));
#elif STYLE == 9
    cc = mix(cc, vec3(0.75), 0.5);
#elif STYLE == 4
    cc = mix(vec3(0.05, 0.05, 0.08), uHorizon * 1.6, 1.0 - smoothstep(0.0, 0.30, d.y)) * (0.75 + 0.5 * n);
#endif
    cc *= uCloudTint;
    c = mix(c, cc, cov * 0.88);
#if STYLE != 0 && STYLE != 4 && STYLE != 8
    if (uCloud.w > 0.0) {   // high streaks of cirrus, combed by the wind, that catch the low sun
      vec2 hp = d.xz / (d.y + 0.25) * vec2(0.5, 3.2) + vec2(uTime * 0.004 * uCloud.z, 0.0);
      float hs = smoothstep(0.55, 0.85, vnoise(hp) * 0.7 + vnoise(hp * 3.1 + 2.0) * 0.3) * smoothstep(0.05, 0.25, d.y) * uCloud.w;
      vec3 hc = mix(vec3(1.0, 0.97, 0.94), uSun * 0.9 + vec3(0.1, 0.05, 0.08), 0.5 + 0.5 * side * (1.0 - uNight));
      c = mix(c, mix(hc, vec3(0.12, 0.1, 0.18), uNight * 0.8), hs * 0.55);
    }
#endif
  }
#if STYLE != 0
  c = mix(c, uHaze.rgb, uHaze.a * (1.0 - smoothstep(0.0, 0.22, d.y)));
  if (uSkyTexOn > 0.0) {
    vec2 st = vec2(atan(d.x, -d.z) / 6.2832 + 0.5, 0.5 + asin(clamp(d.y, -1.0, 1.0)) / 3.1416);
    vec3 sk = texture2D(uSkyTex, st).rgb;
    c = mix(c, sk * mix(vec3(1.0), uSkyTop * 0.6 + 0.2, uNight), uSkyTexOn * smoothstep(-0.02, 0.06, d.y));
  }
#endif
#if STYLE == 0
  float dd = bayer4(gl_FragCoord.xy);
  c = floor(clamp(c, 0.0, 1.0) * uLevels + dd) / uLevels;
#endif
  gl_FragColor = vec4(c, 1.0);
}
`;
const SKY_U = {
  uSkyTop: { value: new THREE.Vector3() },
  uSkyMid: { value: new THREE.Vector3() },
  uHorizon: { value: new THREE.Vector3() },
  uSun: SHARED.uSun,
  uLightDir: SHARED.uLightDir,
  uSunSky: { value: new THREE.Vector3(0.55, 0.38, 0.5).normalize() },   // where the sun is drawn: it can set (clima.js climaSun)
  uMoonSky: { value: new THREE.Vector3(-0.55, 0.42, -0.72).normalize() },
  uNight: SHARED.uNight,
  uLevels: SHARED.uLevels,
  uTime: SHARED.uTime,
  uCloud: { value: new THREE.Vector4(0.5, 1.4, 1, 0) },
  uCloudTint: { value: new THREE.Vector3(1, 1, 1) },
  uHaze: { value: new THREE.Vector4(0, 0, 0, 0) },
  uSkyTex: { value: null },
  uSkyTexOn: { value: 0 },
};

// ---- sprites: quads cut from the effects atlas (fx.js), facing the camera or lying on the ground ------------
// aPS: x, y, z, half size · aCR: atlas cell, rotation, mode, brightness · aCol: rgb, alpha
// mode 0 dithered and shaded (smoke, dust) · 1 fire colours, added · 2 tint, added · 3 dithered, flat · 4 added, flat
const SPR_VERT = `
uniform vec2 uRes;
uniform float uSnap;
uniform vec3 uAmbient;
uniform vec3 uSun;
attribute vec4 aPS;
attribute vec4 aCR;
attribute vec4 aCol;
varying vec2 vQ;
varying vec4 vCol;
varying vec3 vInfo;
varying float vDepth;
varying vec3 vLit;
${GLSL_LIGHTS}
void main() {
  float c = cos(aCR.y), s = sin(aCR.y);
  vec2 p = vec2(position.x * c - position.y * s, position.x * s + position.y * c) * aPS.w;
  vec4 mv;
  if (aCR.z > 2.5) mv = viewMatrix * vec4(aPS.x + p.x, aPS.y, aPS.z + p.y, 1.0);
  else { mv = viewMatrix * vec4(aPS.xyz, 1.0); mv.xy += p; }
  vec4 clip = projectionMatrix * mv;
  if (uSnap > 0.5 && clip.w > 0.2) {
    vec2 grid = uRes * 0.5;
    clip.xy = floor(clip.xy / clip.w * grid + 0.5) / grid * clip.w;
  }
  gl_Position = clip;
  vQ = clamp(position.xy * 0.5 + 0.5, 0.03, 0.97);
  vCol = aCol;
  vInfo = vec3(aCR.x, aCR.z, aCR.w);
  vDepth = -mv.z;
  vLit = min(uAmbient * 1.15 + uSun * 0.35 + pointLights(aPS.xyz, vec3(0.0, 1.0, 0.0), 1.0) * 1.25, vec3(1.6));
}
`;
const SPR_FRAG = `
uniform sampler2D uAtlas;
uniform float uAdd;
uniform vec3 uFogColor;
uniform float uFogNear;
uniform float uFogFar;
uniform float uLevels;
varying vec2 vQ;
varying vec4 vCol;
varying vec3 vInfo;
varying float vDepth;
varying vec3 vLit;
${GLSL_COMMON}
vec3 fireRamp(float h) {
  vec3 c = mix(vec3(0.30, 0.02, 0.02), vec3(0.92, 0.22, 0.04), smoothstep(0.02, 0.32, h));
  c = mix(c, vec3(1.0, 0.58, 0.10), smoothstep(0.30, 0.62, h));
  c = mix(c, vec3(1.0, 0.90, 0.50), smoothstep(0.60, 0.92, h));
  return mix(c, vec3(1.0, 1.0, 0.92), smoothstep(0.92, 1.25, h));
}
void main() {
  float cell = vInfo.x;
  float cx = mod(cell, 8.0), cy = floor(cell / 8.0 + 0.01);
  vec4 t = texture2D(uAtlas, vec2((cx + vQ.x) / 8.0, (7.0 - cy + vQ.y) / 8.0));
  float a = t.a * vCol.a;
  float d = bayer4(gl_FragCoord.xy);
  float f = clamp((vDepth - uFogNear) / (uFogFar - uFogNear), 0.0, 1.0);
  vec3 col;
#if STYLE != 0
  if (uAdd > 0.5) {
    if (a < 0.01) discard;
    if (vInfo.y < 1.5) col = fireRamp(t.r * vInfo.z);
    else col = vCol.rgb * t.r * vInfo.z;
    col *= a * (1.0 - 0.55 * f) * 0.75;
    gl_FragColor = vec4(col, 1.0);
  } else {
    if (a < 0.02) discard;
    col = vCol.rgb * t.r * vLit;
    col = mix(col, uFogColor, f * 0.85);
    gl_FragColor = vec4(col, clamp(a * 1.3, 0.0, 1.0));
  }
  return;
#endif
  if (uAdd > 0.5) {
    if (a < 0.03 + d * 0.30) discard;
    if (vInfo.y < 1.5) col = fireRamp(t.r * vInfo.z);
    else col = vCol.rgb * t.r * vInfo.z;
    col *= a * (1.0 - 0.55 * f);
  } else {
    if (a <= d * 0.94 + 0.02) discard;
    col = vCol.rgb * t.r * vLit;
    col = mix(col, uFogColor, f * 0.85);
  }
  col = floor(clamp(col, 0.0, 1.0) * uLevels + d) / uLevels;
  gl_FragColor = vec4(col, 1.0);
}
`;

// ---- a searchlight's beam: a cone added on top, fading down its length, cut by the dither -------------------
const BEAM_VERT = `
uniform vec2 uRes;
uniform float uSnap;
varying float vH;
void main() {
  vH = -position.y;
  vec4 clip = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  if (uSnap > 0.5 && clip.w > 0.2) {
    vec2 grid = uRes * 0.5;
    clip.xy = floor(clip.xy / clip.w * grid + 0.5) / grid * clip.w;
  }
  gl_Position = clip;
}
`;
const BEAM_FRAG = `
uniform float uBeam;
uniform float uLevels;
varying float vH;
${GLSL_COMMON}
void main() {
  float d = bayer4(gl_FragCoord.xy);
  float a = uBeam * (1.0 - vH * 0.75);
#if STYLE != 0
  gl_FragColor = vec4(vec3(0.95, 0.92, 0.78) * a * 0.30, 1.0);
  return;
#endif
  if (a < d * 0.7 + 0.03) discard;
  vec3 col = floor(vec3(0.95, 0.92, 0.78) * a * 0.30 * uLevels + d) / uLevels;
  gl_FragColor = vec4(col, 1.0);
}
`;

// ---- materials ----------------------------------------------------------------------------------
// mat: 0 flat · 1 wood · 2 brick · 3 glass · 5 ground · 6 grass · 7 sea · 8 monster skin · 9 olive ·
// 10 tread · 12 fuel tank · 13 rubble chunk · 20 ground mark
function ps1Mat(o) {
  o = Object.assign({ mat: 0, base: [1, 1, 1], glow: 0, texel: 8, alpha: 1, tintAttr: false, burnAttr: false, side: THREE.FrontSide, offset: false }, o || {});
  const u = Object.assign({
    uMat: { value: o.mat },
    uBase: { value: new THREE.Vector3(o.base[0], o.base[1], o.base[2]) },
    uGlow: { value: o.glow },
    uTexel: { value: o.texel },
    uAlpha: { value: o.alpha },
    uFogMax: { value: o.fogMax === undefined ? 1 : o.fogMax },
  }, SHARED);
  const defines = { STYLE: STYLE.id };
  if (o.tintAttr) defines.USE_TINT_ATTR = '';
  if (o.burnAttr) defines.USE_BURN_ATTR = '';
  if (o.cut) defines.CUTAWAY = '';
  if (o.flood) { defines.USE_FLOOD = ''; u.uFl = { value: new THREE.Vector4(0, 0, 1, 0) }; }   // agua.js
  const m = new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT_STD, fragmentShader: FRAG_STD, defines, side: o.side });
  if (o.offset) { m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2; }
  return m;
}
function beamMat() {
  const m = new THREE.ShaderMaterial({ uniforms: Object.assign({ uBeam: { value: 0 } }, SHARED), vertexShader: BEAM_VERT, fragmentShader: BEAM_FRAG, defines: { STYLE: STYLE.id },
    side: THREE.DoubleSide, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending });
  return m;
}
// add: the additive pool (fire, sparks, glows), drawn after the rest and never writing depth
function spriteMat(atlas, add) {
  const u = Object.assign({ uAtlas: { value: atlas }, uAdd: { value: add ? 1 : 0 } }, SHARED);
  const m = new THREE.ShaderMaterial({ uniforms: u, vertexShader: SPR_VERT, fragmentShader: SPR_FRAG, defines: { STYLE: STYLE.id }, side: THREE.DoubleSide, depthWrite: !add && !HIRES, transparent: !!add || HIRES });
  if (add) m.blending = THREE.AdditiveBlending;
  return m;
}
function makeSky() {
  const mat = new THREE.ShaderMaterial({ uniforms: SKY_U, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, defines: { STYLE: STYLE.id }, side: THREE.BackSide, depthWrite: false });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), mat);
  mesh.scale.setScalar(420);
  mesh.renderOrder = -100;
  mesh.frustumCulled = false;
  return mesh;
}

// ---- geometry: boxes with texels of constant size, fins and pyramids with flat faces -------------------
function makeBox(w, h, d, uvUnit) {
  const u = uvUnit || 2;
  const hw = w / 2, hh = h / 2, hd = d / 2;
  const faces = [
    [[hw, -hh, hd], [hw, -hh, -hd], [hw, hh, -hd], [hw, hh, hd], [1, 0, 0], d, h],
    [[-hw, -hh, -hd], [-hw, -hh, hd], [-hw, hh, hd], [-hw, hh, -hd], [-1, 0, 0], d, h],
    [[-hw, hh, hd], [hw, hh, hd], [hw, hh, -hd], [-hw, hh, -hd], [0, 1, 0], w, d],
    [[-hw, -hh, -hd], [hw, -hh, -hd], [hw, -hh, hd], [-hw, -hh, hd], [0, -1, 0], w, d],
    [[-hw, -hh, hd], [hw, -hh, hd], [hw, hh, hd], [-hw, hh, hd], [0, 0, 1], w, h],
    [[hw, -hh, -hd], [-hw, -hh, -hd], [-hw, hh, -hd], [hw, hh, -hd], [0, 0, -1], w, h],
  ];
  const P = [], N = [], U = [];
  for (const f of faces) {
    const uw = f[5] / u, uh = f[6] / u;
    const uvs = [[0, 0], [uw, 0], [uw, uh], [0, uh]];
    for (const k of [0, 1, 2, 0, 2, 3]) {
      P.push(f[k][0], f[k][1], f[k][2]);
      N.push(f[4][0], f[4][1], f[4][2]);
      U.push(uvs[k][0], uvs[k][1]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  return g;
}
// the same box with shared corners: 24 corners and 36 indices, so a GPU shades each corner once, not 36 times
function makeBoxIdx(w, h, d, uvUnit) { return boxToIdx(makeBox(w, h, d, uvUnit)); }
// a box made by makeBox (moved or not) with its corners shared; anything else comes back as it was
function boxToIdx(src) {
  if (src.index || !src.attributes.position || src.attributes.position.count !== 36 || !src.attributes.uv) return src;
  const P = src.attributes.position.array, N = src.attributes.normal.array, U = src.attributes.uv.array;
  const p = [], n = [], u = [], idx = [];
  for (let f = 0; f < 6; f++) {
    for (const k of [0, 1, 2, 5]) { const v = f * 6 + k; p.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); n.push(N[v * 3], N[v * 3 + 1], N[v * 3 + 2]); u.push(U[v * 2], U[v * 2 + 1]); }
    const o = f * 4; idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
  g.setIndex(idx);
  return g;
}
// triangles [[x,y,z],[x,y,z],[x,y,z]]; normals point away from `center`, whatever the order given
function geoFromTris(tris, center) {
  const P = [], N = [], U = [];
  for (const t of tris) {
    let a = t[0], b = t[1], c = t[2];
    let e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
    const dot = nx * (a[0] - center[0]) + ny * (a[1] - center[1]) + nz * (a[2] - center[2]);
    if (dot < 0) { const s = b; b = c; c = s; nx = -nx; ny = -ny; nz = -nz; }
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    const uvs = [[0, 0], [1, 0], [0, 1]];
    [a, b, c].forEach((v, k) => { P.push(v[0], v[1], v[2]); N.push(nx, ny, nz); U.push(uvs[k][0], uvs[k][1]); });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  return g;
}
// a four-sided spike standing on y = 0
function makePyramid(w, h, d) {
  const x = w / 2, z = d / 2;
  const A = [-x, 0, -z], B = [x, 0, -z], C = [x, 0, z], D = [-x, 0, z], T = [0, h, 0];
  return geoFromTris([[A, B, T], [B, C, T], [C, D, T], [D, A, T], [A, D, C], [A, C, B]], [0, h * 0.3, 0]);
}
// a fin: a wedge with a short ridge along z, standing on y = 0
function makeFin(w, h, d) {
  const x = w / 2, z = d / 2, rz = d * 0.2;
  const A = [-x, 0, -z], B = [x, 0, -z], C = [x, 0, z], D = [-x, 0, z], R1 = [0, h, -rz], R2 = [0, h, rz];
  return geoFromTris([[A, D, R2], [A, R2, R1], [B, R1, R2], [B, R2, C], [A, R1, B], [D, C, R2], [A, D, C], [A, C, B]], [0, h * 0.3, 0]);
}

function makeInstanced(geo, mat, count, opts) {
  opts = opts || {};
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  if (opts.tint) {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4);
    a.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aTint', a);
  }
  if (opts.burn) {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(count), 1);
    a.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aBurn', a);
  }
  return mesh;
}

// ---- time of day: sunset at 0, night lit by fires at 1 ---------------------------------------------------
const TOD_A = (STYLE.tod && STYLE.tod.A) || { sun: [1.0, 0.62, 0.36], amb: [0.46, 0.38, 0.52], hor: [0.88, 0.42, 0.26], mid: [0.62, 0.27, 0.40], top: [0.30, 0.17, 0.50], dir: [0.55, 0.38, 0.50], near: 80, far: 260 };
const TOD_B = (STYLE.tod && STYLE.tod.B) || { sun: [0.30, 0.37, 0.68], amb: [0.15, 0.17, 0.33], hor: [0.20, 0.09, 0.20], mid: [0.07, 0.07, 0.20], top: [0.02, 0.03, 0.10], dir: [-0.40, 0.62, -0.30], near: 60, far: 220 };
function applyTimeOfDay(tod, fireGlow, noCity) {   // noCity: a picture that is not of the city (the figures of the title)
  const city = !noCity && typeof climaTod === 'function';
  const t = Math.min(1, Math.max(0, city ? climaTod(tod) : tod));
  const s = t * t * (3 - 2 * t);
  const mx = (a, b) => a + (b - a) * s;
  const set3 = (v, A, B) => v.set(mx(A[0], B[0]), mx(A[1], B[1]), mx(A[2], B[2]));
  set3(SHARED.uSun.value, TOD_A.sun, TOD_B.sun);
  set3(SHARED.uAmbient.value, TOD_A.amb, TOD_B.amb);
  set3(SHARED.uLightDir.value, TOD_A.dir, TOD_B.dir).normalize();
  set3(SKY_U.uSkyTop.value, TOD_A.top, TOD_B.top);
  set3(SKY_U.uSkyMid.value, TOD_A.mid, TOD_B.mid);
  set3(SKY_U.uHorizon.value, TOD_A.hor, TOD_B.hor);
  const g = Math.min(1, fireGlow || 0) * s;
  SKY_U.uHorizon.value.x += 0.34 * g; SKY_U.uHorizon.value.y += 0.10 * g;
  SKY_U.uSkyMid.value.x += 0.10 * g;
  SHARED.uFogColor.value.copy(SKY_U.uHorizon.value);
  SHARED.uFogNear.value = mx(TOD_A.near, TOD_B.near);
  SHARED.uFogFar.value = mx(TOD_A.far, TOD_B.far);
  SKY_U.uSunSky.value.copy(SHARED.uLightDir.value); SKY_U.uMoonSky.value.set(-0.55, 0.42, -0.72).normalize(); SHARED.uShadowK.value = 1;
  if (city) climaSky(s, t);   // clima.js: the city's own light and fog, and its sun and moon where they really are
  if (typeof texSky === 'function') texSky(city);   // texturas.js: the city's own clouds, haze and fronts
  SHARED.uNight.value = STYLE.night ? Math.max(0.85, s) : s;
}
