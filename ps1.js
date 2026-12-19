'use strict';
// The PlayStation 1 look, shared by every mesh in the game.
//  - the picture is RW x RH pixels, scaled up by whole numbers with no smoothing (index.html)
//  - vertices snap to that pixel grid, so edges shimmer and wobble as things move
//  - textures are warped (affine mapping) and read on a coarse texel grid, never smoothed
//  - colour is posterised to about 15 bits with an ordered dither
//  - linear fog is the draw distance; light is per vertex and flat on boxes
// Everything is drawn in code: no image files.

const RW = 384, RH = 216;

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
  uSnap: { value: 1 },
  uLevels: { value: 24 },
  uBlack: { value: new THREE.Vector3(0, 0, 40) },   // x, z, radius of the zone whose windows go dark
  uBlackAmt: { value: 0 },                          // 0 none .. 1 all dark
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
varying vec3 vUvW;
varying vec3 vLight;
varying float vDepth;
varying vec4 vTint;
varying float vBurn;
varying vec3 vWorld;
varying float vUp;
${GLSL_LIGHTS}
void main() {
  mat4 m = modelMatrix;
#ifdef USE_INSTANCING
  m = modelMatrix * instanceMatrix;
#endif
  vec4 wp = m * vec4(position, 1.0);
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
  vUvW = vec3(uv * clip.w, clip.w);
  vDepth = -mv.z;
  vWorld = wp.xyz;
#ifdef USE_TINT_ATTR
  vTint = aTint;
#else
  vTint = vec4(1.0, 1.0, 1.0, 0.5);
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
${GLSL_COMMON}
void main() {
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
    col *= 0.92 + 0.16 * hash21(q + seed * 17.0);
  } else if (m < 1.5) {
    // wooden planks, small windows
    if (side > 0.5) {
      float plank = floor(q.y * 0.5);
      col *= 0.84 + 0.26 * hash21(vec2(plank, seed * 41.0));
      if (mod(q.y, 2.0) < 1.0) col *= 0.82;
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
      col = vec3(0.34, 0.27, 0.25) * (0.9 + 0.2 * hash21(q + seed * 3.0)) * (0.8 + 0.4 * vTint.r);
    }
  } else if (m < 2.5) {
    // brick, with windows
    if (side > 0.5) {
      float row = floor(q.y * 0.5);
      float off = mod(row, 2.0) * 2.0;
      float bx = floor((q.x + off) * 0.25);
      col *= 0.80 + 0.32 * hash21(vec2(row + bx * 7.0, seed * 53.0));
      if (mod(q.y, 2.0) < 1.0 || mod(q.x + off, 4.0) < 1.0) col = mix(col, vec3(0.62, 0.58, 0.55), 0.5);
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
      col = vec3(0.30, 0.28, 0.30) * (0.9 + 0.2 * hash21(q + seed * 3.0)) * (0.8 + 0.4 * vTint.r);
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
      col = vec3(0.26, 0.28, 0.32) * (0.9 + 0.2 * hash21(q + seed * 3.0));
    }
  } else if (m < 5.5) {
    // the ground: roads, kerbs, plots, the quay
    vec2 w = vWorld.xz;
    vec2 l = mod(w + 12.0, 24.0) - 12.0;
    vec2 tw = floor(w);
    float n = hash21(tw);
    float ax = abs(l.x);
    float az = abs(l.y);
    bool inCity = w.y < 78.0;                       // the grid of streets runs on past the city, to the skyline
    vec2 pc = floor((w + 12.0) / 24.0) * 24.0;       // the centre of this plot
    bool park = abs(pc.x) <= 72.0 && pc.y >= -48.0 && (abs(pc.x) == 72.0 || pc.y == -48.0);
    if (w.y > 64.0 && abs(w.x) < 90.0) {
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
    float n = hash21(floor(w));
    col = mix(vec3(0.18, 0.40, 0.20), vec3(0.28, 0.52, 0.24), n);
    if (abs(l.x) < 1.6 || abs(l.y) < 1.6) col = vec3(0.58, 0.50, 0.38) * (0.92 + 0.14 * n);
  } else if (m < 7.5) {
    // the sea: a swell, the sun's (or the moon's) glitter, foam along the quay, the fires mirrored
    vec2 w = floor(vWorld.xz * 0.5);
    float wv = sin(w.x * 0.7 + uTime * 0.9) + sin(w.y * 0.6 - uTime * 0.7) + sin((w.x + w.y) * 0.4 + uTime * 0.5);
    col = mix(vec3(0.06, 0.12, 0.26), vec3(0.22, 0.34, 0.52), smoothstep(-1.5, 2.2, wv));
    if (hash21(w + floor(uTime * 2.0)) > 0.985) col = mix(vec3(0.62, 0.66, 0.80), uFogColor, 0.3);
    vec3 vv = normalize(vWorld - cameraPosition);
    vec3 nw = normalize(vec3(0.17 * sin(w.x * 1.3 + uTime * 1.7), 1.0, 0.17 * sin(w.y * 1.1 - uTime * 1.3)));
    float glit = pow(max(dot(reflect(vv, nw), uLightDir), 0.0), 40.0);
    addC += uSun * glit * (1.5 - uNight * 0.9);
    float fz = vWorld.z - 78.0;
    if (fz > 0.0 && fz < 3.2) {
      float fn = hash21(floor(vWorld.xz * 1.5) + vec2(floor(uTime * 4.0), 3.0));
      if (fn > 0.28 + fz * 0.22) col = mix(col, vec3(0.86, 0.90, 0.96), 0.7);
    }
    vec2 w2 = floor(vWorld.xz * 1.5);
    float shim = step(0.45, hash21(w2 + vec2(floor(uTime * 6.0), 1.0)));
    for (int i = 0; i < 8; i++) {
      float dd = distance(vWorld.xz, uPL[i].xz);
      addC += uPC[i] * (0.20 * clamp(1.0 - dd / (uPL[i].w * 1.5), 0.0, 1.0) * shim);
    }
  } else if (m < 8.5) {
    // monster skin: rows of scales
    float row = floor(q.y * 0.5);
    float sc = mod(q.x + mod(row, 2.0), 2.0);
    if (sc < 1.0) col *= 0.80;
    col *= 0.92 + 0.16 * hash21(vec2(floor(q.x * 0.5), row) + seed * 5.0);
    if (mod(q.y, 2.0) < 1.0) col *= 0.9;
  } else if (m < 9.5) {
    // army olive, patchy
    float b = hash21(floor(tx * 0.5) + 3.0);
    col *= 0.82 + 0.3 * step(0.55, b);
  } else if (m < 10.5) {
    // tank tread links
    if (mod(q.x, 2.0) < 1.0) col *= 0.55; else col *= 0.85;
  } else if (m < 12.5) {
    // fuel tank: white with two red bands
    float v = uv.y;
    if ((v > 0.12 && v < 0.30) || (v > 0.62 && v < 0.80)) col = vec3(0.78, 0.15, 0.12);
    else col = vec3(0.88, 0.88, 0.90);
    col *= 0.9 + 0.2 * hash21(q + 3.0);
  } else if (m < 13.5) {
    // a chunk of rubble
    col *= 0.78 + 0.4 * hash21(q + seed * 11.0);
  } else {
    // a warning mark on the ground: pulses
    col = uBase * (0.8 + 0.2 * sin(uTime * 14.0));
  }
  float bo = 1.0 - uBlackAmt * (1.0 - smoothstep(uBlack.z * 0.55, uBlack.z, distance(vWorld.xz, uBlack.xy)));
  winE *= bo;
  // a building losing its power: the windows flicker (-0.5), then stay dark (-1)
  if (vBurn < -0.25) winE *= vBurn < -0.75 ? 0.0 : step(0.45, hash21(vec2(floor(uTime * 16.0), seed * 13.0 + q.x)));
  vec3 lit = col * vLight;
  lit = mix(lit, col, uGlow);
  lit = mix(lit, winC, winE);
  lit += addC;
  if (vBurn > 0.01) {
    // burning wood: charred, with texels that glow and flicker like embers
    float fl = 0.5 + 0.5 * sin(uTime * 13.0 + seed * 40.0);
    float ember = step(0.55, hash21(q + vec2(floor(uTime * 7.0 + seed * 9.0), seed * 31.0)));
    vec3 fire = mix(vec3(0.85, 0.22, 0.05), vec3(1.0, 0.78, 0.22), fl);
    lit = mix(lit * 0.30, fire, clamp(vBurn, 0.0, 1.0) * (0.30 + 0.70 * ember));
  }
  float f = clamp((vDepth - uFogNear) / (uFogFar - uFogNear), 0.0, 1.0);
  lit = mix(lit, uFogColor, f);
  float d = bayer4(gl_FragCoord.xy);
  if (uAlpha < 0.999 && d >= uAlpha * 0.94) discard;
  lit = floor(clamp(lit, 0.0, 1.0) * uLevels + d) / uLevels;
  gl_FragColor = vec4(lit, 1.0);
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
uniform float uNight;
uniform float uLevels;
uniform float uTime;
varying vec3 vDir;
${GLSL_COMMON}
void main() {
  vec3 d = normalize(vDir);
  float h = clamp(d.y, 0.0, 1.0);
  float hb = floor(h * 10.0 + 0.5) / 10.0;
  vec3 c = mix(uHorizon, uSkyMid, smoothstep(0.0, 0.25, hb));
  c = mix(c, uSkyTop, smoothstep(0.2, 0.9, hb));
  // the sun: a halo in steps and a big flat disc, sinking with the light
  vec3 ld = normalize(uLightDir);
  float sd = max(dot(d, ld), 0.0);
  float halo = floor((pow(sd, 7.0) * 0.32 + pow(sd, 60.0) * 0.35) * 8.0) / 8.0;
  c += uSun * (halo + step(0.9972, sd) * 1.1) * (1.0 - uNight);
  // a pale moon at night, across the sky from where the sun went down
  float md = max(dot(d, normalize(vec3(-0.55, 0.42, -0.72))), 0.0);
  c += vec3(0.80, 0.84, 1.0) * (step(0.9988, md) * 0.9 + floor(pow(md, 90.0) * 4.0) / 4.0 * 0.18) * uNight;
  // stars that twinkle once night falls
  vec2 sp = floor(d.xz / (abs(d.y) + 0.35) * 60.0);
  float sh = hash21(sp);
  float star = step(0.992, sh) * step(0.15, d.y) * uNight * (0.55 + 0.45 * sin(uTime * 3.0 + sh * 90.0));
  c += star * 0.9;
  // clouds: one drifting layer, lit warm on the sun's side, dark and fire-lit from below at night
  if (d.y > 0.0) {
    vec2 cp = d.xz / (d.y + 0.10) * 1.4 + vec2(uTime * 0.010, uTime * 0.004);
    float n = vnoise(cp) * 0.55 + vnoise(cp * 2.3 + 7.1) * 0.30 + vnoise(cp * 5.1 + 3.7) * 0.15;
    float cov = smoothstep(0.50, 0.70, n) * smoothstep(0.01, 0.10, d.y) * (1.0 - smoothstep(0.50, 0.85, d.y));
    float side = 0.5 + 0.5 * dot(normalize(d.xz + vec2(0.0001)), normalize(ld.xz + vec2(0.0001)));
    float rim = smoothstep(0.50, 0.62, n) - smoothstep(0.62, 0.78, n);
    vec3 cc = mix(uSkyTop * 0.9 + vec3(0.06, 0.02, 0.06), uSun * 0.85 + uHorizon * 0.35, side * (1.0 - uNight));
    cc += uSun * rim * 0.35 * (1.0 - uNight);
    cc = mix(cc, mix(vec3(0.05, 0.04, 0.10), uHorizon * 0.8, 1.0 - smoothstep(0.0, 0.35, d.y)), uNight * 0.85);
    c = mix(c, cc, cov * 0.88);
  }
  float dd = bayer4(gl_FragCoord.xy);
  c = floor(clamp(c, 0.0, 1.0) * uLevels + dd) / uLevels;
  gl_FragColor = vec4(c, 1.0);
}
`;
const SKY_U = {
  uSkyTop: { value: new THREE.Vector3() },
  uSkyMid: { value: new THREE.Vector3() },
  uHorizon: { value: new THREE.Vector3() },
  uSun: SHARED.uSun,
  uLightDir: SHARED.uLightDir,
  uNight: SHARED.uNight,
  uLevels: SHARED.uLevels,
  uTime: SHARED.uTime,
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
  }, SHARED);
  const defines = {};
  if (o.tintAttr) defines.USE_TINT_ATTR = '';
  if (o.burnAttr) defines.USE_BURN_ATTR = '';
  const m = new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT_STD, fragmentShader: FRAG_STD, defines, side: o.side });
  if (o.offset) { m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2; }
  return m;
}
function beamMat() {
  const m = new THREE.ShaderMaterial({ uniforms: Object.assign({ uBeam: { value: 0 } }, SHARED), vertexShader: BEAM_VERT, fragmentShader: BEAM_FRAG,
    side: THREE.DoubleSide, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending });
  return m;
}
// add: the additive pool (fire, sparks, glows), drawn after the rest and never writing depth
function spriteMat(atlas, add) {
  const u = Object.assign({ uAtlas: { value: atlas }, uAdd: { value: add ? 1 : 0 } }, SHARED);
  const m = new THREE.ShaderMaterial({ uniforms: u, vertexShader: SPR_VERT, fragmentShader: SPR_FRAG, side: THREE.DoubleSide, depthWrite: !add, transparent: !!add });
  if (add) m.blending = THREE.AdditiveBlending;
  return m;
}
function makeSky() {
  const mat = new THREE.ShaderMaterial({ uniforms: SKY_U, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false });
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
const TOD_A = { sun: [1.0, 0.62, 0.36], amb: [0.46, 0.38, 0.52], hor: [0.88, 0.42, 0.26], mid: [0.62, 0.27, 0.40], top: [0.30, 0.17, 0.50], dir: [0.55, 0.38, 0.50], near: 80, far: 260 };
const TOD_B = { sun: [0.30, 0.37, 0.68], amb: [0.15, 0.17, 0.33], hor: [0.20, 0.09, 0.20], mid: [0.07, 0.07, 0.20], top: [0.02, 0.03, 0.10], dir: [-0.40, 0.62, -0.30], near: 60, far: 220 };
function applyTimeOfDay(tod, fireGlow) {
  const t = Math.min(1, Math.max(0, tod));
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
  SHARED.uNight.value = s;
}
