'use strict';
// Math that gives the same bits on every phone and browser, for the game played online (net.js).
// Two devices online run the same simulation side by side, so every number in it has to come out identical.
// + - * / and Math.sqrt are exact everywhere, but Math.sin, Math.exp and the like are left to each browser and differ
// in the last bit between an iPhone (WebKit) and an Android phone (Chrome); a bit is enough for the cities to drift
// apart. These are the classic fdlibm methods (Sun, 1993), written with only exact operations. detOn() puts them in
// place of the browser's own while a step of an online round runs; detOff() puts the browser's back.

const DETM = (() => {
  const f64 = new Float64Array(1), u32 = new Uint32Array(f64.buffer);
  const HI = new Uint8Array(new Uint16Array([1]).buffer)[0] === 1 ? 1 : 0, LO = 1 - HI;   // which word holds the exponent
  const PI = 3.14159265358979311600e+00, PI_LO = 1.2246467991473531772e-16, PIO2 = 1.57079632679489655800e+00, PIO4 = 7.85398163397448278999e-01;

  // ---- sin and cos: the argument brought into [-pi/4, pi/4], then a polynomial --------------------------------
  const INVPIO2 = 6.36619772367581382433e-01,
    PIO2_1 = 1.57079632673412561417e+00, PIO2_2 = 6.07710050630396597660e-11, PIO2_2T = 2.02226624879595063154e-21,
    PIO2_3 = 2.02226624871116645580e-21, PIO2_3T = 8.47842766036889956997e-32;
  let y0 = 0, y1 = 0;
  function remPio2(x) {
    const ax = Math.abs(x);
    let fn = Math.floor(ax * INVPIO2 + 0.5);
    if (fn > 1048575) fn = Math.floor(ax / PIO2 + 0.5);   // far outside the game's angles: still the same everywhere
    let r = ax - fn * PIO2_1, t = r, w = fn * PIO2_2;
    r = t - w; w = fn * PIO2_2T - ((t - r) - w);
    t = r; w = fn * PIO2_3; r = t - w; w = fn * PIO2_3T - ((t - r) - w);
    y0 = r - w; y1 = (r - y0) - w;
    if (x < 0) { y0 = -y0; y1 = -y1; return -fn; }
    return fn;
  }
  const S1 = -1.66666666666666324348e-01, S2 = 8.33333333332248946124e-03, S3 = -1.98412698298579493134e-04,
    S4 = 2.75573137070700676789e-06, S5 = -2.50507602534068634195e-08, S6 = 1.58969099521155010221e-10;
  function ksin(x, y, iy) {
    const z = x * x, v = z * x, r = S2 + z * (S3 + z * (S4 + z * (S5 + z * S6)));
    return iy === 0 ? x + v * (S1 + z * r) : x - ((z * (0.5 * y - v * r) - y) - v * S1);
  }
  const C1 = 4.16666666666666019037e-02, C2 = -1.38888888888741095749e-03, C3 = 2.48015872894767294178e-05,
    C4 = -2.75573143513906633035e-07, C5 = 2.08757232129817482790e-09, C6 = -1.13596475577881948265e-11;
  function kcos(x, y) {
    const z = x * x, w = z * z, r = z * (C1 + z * (C2 + z * C3)) + w * w * (C4 + z * (C5 + z * C6));
    const hz = 0.5 * z, ww = 1 - hz;
    return ww + (((1 - ww) - hz) + (z * r - x * y));
  }
  function sin(x) {
    x = +x;
    if (x !== x || x === Infinity || x === -Infinity) return NaN;
    if (Math.abs(x) <= PIO4) return Math.abs(x) < 7.450580596923828e-9 ? x : ksin(x, 0, 0);
    const n = remPio2(x) & 3;
    return n === 0 ? ksin(y0, y1, 1) : n === 1 ? kcos(y0, y1) : n === 2 ? -ksin(y0, y1, 1) : -kcos(y0, y1);
  }
  function cos(x) {
    x = +x;
    if (x !== x || x === Infinity || x === -Infinity) return NaN;
    if (Math.abs(x) <= PIO4) return Math.abs(x) < 7.450580596923828e-9 ? 1 : kcos(x, 0);
    const n = remPio2(x) & 3;
    return n === 0 ? kcos(y0, y1) : n === 1 ? -ksin(y0, y1, 1) : n === 2 ? -kcos(y0, y1) : ksin(y0, y1, 1);
  }
  function tan(x) { return sin(x) / cos(x); }

  // ---- atan and atan2 ---------------------------------------------------------------------------------------
  const ATHI = [4.63647609000806093515e-01, 7.85398163397448278999e-01, 9.82793723247329054082e-01, 1.57079632679489655800e+00];
  const ATLO = [2.26987774529616870924e-17, 3.06161699786838301793e-17, 1.39033110312309984516e-17, 6.12323399573676603587e-17];
  const AT = [3.33333333333329318027e-01, -1.99999999998764832476e-01, 1.42857142725034663711e-01, -1.11111104054623557880e-01,
    9.09088713343650656196e-02, -7.69187620504482999495e-02, 6.66107313738753120669e-02, -5.83357013379057348645e-02,
    4.97687799461593236017e-02, -3.65315727442169155270e-02, 1.62858201153657823623e-02];
  function atan(x) {
    x = +x;
    if (x !== x) return NaN;
    const neg = x < 0 || Object.is(x, -0);
    let ax = Math.abs(x), id;
    if (ax >= 7.378697629483821e19) return neg ? -(ATHI[3] + ATLO[3]) : ATHI[3] + ATLO[3];
    if (ax < 0.4375) { if (ax < 3.725290298461914e-9) return x; id = -1; }
    else if (ax < 1.1875) { if (ax < 0.6875) { id = 0; ax = (2 * ax - 1) / (2 + ax); } else { id = 1; ax = (ax - 1) / (ax + 1); } }
    else if (ax < 2.4375) { id = 2; ax = (ax - 1.5) / (1 + 1.5 * ax); }
    else { id = 3; ax = -1 / ax; }
    const z = ax * ax, w = z * z;
    const s1 = z * (AT[0] + w * (AT[2] + w * (AT[4] + w * (AT[6] + w * (AT[8] + w * AT[10])))));
    const s2 = w * (AT[1] + w * (AT[3] + w * (AT[5] + w * (AT[7] + w * AT[9]))));
    if (id < 0) return neg ? -(ax - ax * (s1 + s2)) : ax - ax * (s1 + s2);
    const r = ATHI[id] - ((ax * (s1 + s2) - ATLO[id]) - ax);
    return neg ? -r : r;
  }
  function atan2(y, x) {
    y = +y; x = +x;
    if (y !== y || x !== x) return NaN;
    if (y === 0) { if (x > 0 || (x === 0 && !Object.is(x, -0))) return y; return Object.is(y, -0) ? -PI : PI; }
    if (x === 0) return y > 0 ? PIO2 : -PIO2;
    if (x === Infinity) { if (y === Infinity) return PIO4; if (y === -Infinity) return -PIO4; return y > 0 ? 0 : -0; }
    if (x === -Infinity) { if (y === Infinity) return 3 * PIO4; if (y === -Infinity) return -3 * PIO4; return y > 0 ? PI : -PI; }
    if (y === Infinity) return PIO2;
    if (y === -Infinity) return -PIO2;
    const z = atan(Math.abs(y / x));
    if (x > 0) return y > 0 ? z : -z;
    const r = PI - (z - PI_LO);
    return y > 0 ? r : -r;
  }
  function asin(x) { x = +x; if (!(x >= -1 && x <= 1)) return NaN; return atan2(x, Math.sqrt((1 - x) * (1 + x))); }
  function acos(x) { x = +x; if (!(x >= -1 && x <= 1)) return NaN; return atan2(Math.sqrt((1 - x) * (1 + x)), x); }

  // ---- exp and log --------------------------------------------------------------------------------------------
  function pow2(k) { // 2^k, exact, for k from -1022 to 1023
    u32[LO] = 0; u32[HI] = (k + 1023) << 20; return f64[0];
  }
  function scale(y, k) {
    if (k > 1023) return y * pow2(1023) * pow2(k - 1023);
    if (k < -1021) return y * pow2(k + 1000) * pow2(-1000);
    return y * pow2(k);
  }
  const LN2HI = 6.93147180369123816490e-01, LN2LO = 1.90821492927058770002e-10, INVLN2 = 1.44269504088896338700e+00;
  const P1 = 1.66666666666666019037e-01, P2 = -2.77777777770155933842e-03, P3 = 6.61375632143793436117e-05,
    P4 = -1.65339022054652515390e-06, P5 = 4.13813679705723846039e-08;
  function exp(x) {
    x = +x;
    if (x !== x) return NaN;
    if (x > 709.782712893383973096) return Infinity;
    if (x < -745.13321910194110842) return 0;
    const ax = Math.abs(x);
    let k = 0, hi = x, lo = 0;
    if (ax > 0.34657359027997264) {
      k = ax < 1.0397207708399179 ? (x > 0 ? 1 : -1) : Math.trunc(INVLN2 * x + (x < 0 ? -0.5 : 0.5));
      hi = x - k * LN2HI; lo = k * LN2LO; x = hi - lo;
    } else if (ax < 3.725290298461914e-9) return 1 + x;
    const t = x * x, c = x - t * (P1 + t * (P2 + t * (P3 + t * (P4 + t * P5))));
    if (k === 0) return 1 - ((x * c) / (c - 2) - x);
    return scale(1 - ((lo - (x * c) / (2 - c)) - hi), k);
  }
  const LG1 = 6.666666666666735130e-01, LG2 = 3.999999999940941908e-01, LG3 = 2.857142874366239149e-01, LG4 = 2.222219843214978396e-01,
    LG5 = 1.818357216161805012e-01, LG6 = 1.531383769920937332e-01, LG7 = 1.479819860511658591e-01;
  function log(x) {
    x = +x;
    if (x !== x || x < 0) return NaN;
    if (x === 0) return -Infinity;
    if (x === Infinity) return Infinity;
    let k = 0;
    f64[0] = x;
    let hx = u32[HI];
    if (hx < 0x00100000) { k -= 54; f64[0] = x * 18014398509481984; hx = u32[HI]; }
    k += (hx >>> 20) - 1023; hx &= 0x000fffff;
    const i0 = (hx + 0x95f64) & 0x100000;
    u32[HI] = hx | (i0 ^ 0x3ff00000);
    k += i0 >>> 20;
    const f = f64[0] - 1;
    if ((0x000fffff & (2 + hx)) < 3) {
      if (f === 0) return k === 0 ? 0 : k * LN2HI + k * LN2LO;
      const R = f * f * (0.5 - 0.33333333333333333 * f);
      return k === 0 ? f - R : k * LN2HI - ((R - k * LN2LO) - f);
    }
    const s = f / (2 + f), z = s * s, w = z * z;
    let i = hx - 0x6147a; const j = 0x6b851 - hx;
    const t1 = w * (LG2 + w * (LG4 + w * LG6)), t2 = z * (LG1 + w * (LG3 + w * (LG5 + w * LG7)));
    i |= j;
    const R = t2 + t1;
    if (i > 0) {
      const hfsq = 0.5 * f * f;
      return k === 0 ? f - (hfsq - s * (hfsq + R)) : k * LN2HI - ((hfsq - (s * (hfsq + R) + k * LN2LO)) - f);
    }
    return k === 0 ? f - s * (f - R) : k * LN2HI - ((s * (f - R) - k * LN2LO) - f);
  }
  function pow(x, y) {
    x = +x; y = +y;
    if (y === 0) return 1;
    if (x !== x || y !== y) return NaN;
    if (Number.isInteger(y) && Math.abs(y) <= 64) { // whole powers by squaring: exact steps, the same everywhere
      let n = Math.abs(y), b = x, r = 1;
      while (n > 0) { if (n & 1) r *= b; b *= b; n = Math.floor(n / 2); }
      return y < 0 ? 1 / r : r;
    }
    if (x === 0) return y > 0 ? 0 : Infinity;
    if (x < 0) { if (!Number.isInteger(y)) return NaN; const r = exp(y * log(-x)); return Math.abs(y) % 2 === 1 ? -r : r; }
    if (y === 0.5) return Math.sqrt(x);
    return exp(y * log(x));
  }
  function tanh(x) { x = +x; if (x > 22) return 1; if (x < -22) return -1; const ax = Math.abs(x); if (ax < 0.02) { const x2 = x * x; return x * (1 - x2 / 3 + x2 * x2 * 2 / 15); } const e = exp(2 * x); return (e - 1) / (e + 1); }
  function sinh(x) { const e = exp(x); return (e - 1 / e) / 2; }
  function cosh(x) { const e = exp(x); return (e + 1 / e) / 2; }
  function hypot() {
    let s = 0;
    for (let i = 0; i < arguments.length; i++) { const v = +arguments[i]; if (v === Infinity || v === -Infinity) return Infinity; s += v * v; }
    return Math.sqrt(s);
  }
  function cbrt(x) { x = +x; if (x === 0 || x !== x) return x; const r = exp(log(Math.abs(x)) / 3); return x < 0 ? -r : r; }
  return { sin, cos, tan, atan, atan2, asin, acos, exp, log, pow, tanh, sinh, cosh, hypot, cbrt,
    log2: x => log(x) / 0.6931471805599453, log10: x => log(x) / 2.302585092994046, expm1: x => exp(x) - 1, log1p: x => log(1 + x) };
})();
const NATIVE_MATH = {};
for (const k in DETM) NATIVE_MATH[k] = Math[k];
let detDepth = 0;
function detOn() { if (detDepth++ === 0) for (const k in DETM) Math[k] = DETM[k]; }
function detOff() { if (--detDepth === 0) for (const k in DETM) Math[k] = NATIVE_MATH[k]; if (detDepth < 0) detDepth = 0; }
