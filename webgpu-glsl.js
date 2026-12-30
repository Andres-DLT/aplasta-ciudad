'use strict';
// The game's shaders are written once, in GLSL, for WebGL (ps1.js, style.js, clima.js). WebGPU reads only WGSL, so
// this file translates them as the page loads, for webgpu.js: the same sums, in the other language, so a WebGPU
// picture is the WebGL one. It reads the part of GLSL these shaders use (no structs, no out parameters) and says so
// with an error when a shader steps outside it; pruebas/espec.js (GPU-*) translates every material of every style.
//
// glslToWgsl({ vertex, fragment, defines, instancing, depth: { name: multisampled } }) gives
//   { code, uniforms: [{ name, type, count, offset }], size, textures: [{ name, depth, ms }], attributes: [{ name, type, loc }] }
// Bind groups: 0 = the material (its uniform block, then a texture and a sampler for each sampler2D),
//              1 = the camera (C) and the object (O), both with dynamic offsets.
(function () {
  // ---- types ------------------------------------------------------------------------------------------------
  const T = {
    float: { w: 'f32', n: 1, k: 'f' }, int: { w: 'i32', n: 1, k: 'i' }, bool: { w: 'bool', n: 1, k: 'b' },
    vec2: { w: 'vec2<f32>', n: 2, k: 'f' }, vec3: { w: 'vec3<f32>', n: 3, k: 'f' }, vec4: { w: 'vec4<f32>', n: 4, k: 'f' },
    ivec2: { w: 'vec2<i32>', n: 2, k: 'i' }, ivec3: { w: 'vec3<i32>', n: 3, k: 'i' }, ivec4: { w: 'vec4<i32>', n: 4, k: 'i' },
    bvec2: { w: 'vec2<bool>', n: 2, k: 'b' }, bvec3: { w: 'vec3<bool>', n: 3, k: 'b' }, bvec4: { w: 'vec4<bool>', n: 4, k: 'b' },
    mat2: { w: 'mat2x2<f32>', n: 2, k: 'f', mat: 2 }, mat3: { w: 'mat3x3<f32>', n: 3, k: 'f', mat: 3 }, mat4: { w: 'mat4x4<f32>', n: 4, k: 'f', mat: 4 },
    sampler2D: { w: 'sampler', n: 0, k: 's' }, void: { w: '', n: 0, k: 'v' },
  };
  const isVec = t => /^[ib]?vec[234]$/.test(t), isMat = t => /^mat[234]$/.test(t), isScalar = t => t === 'float' || t === 'int' || t === 'bool';
  const vecOf = (k, n) => n === 1 ? (k === 'i' ? 'int' : k === 'b' ? 'bool' : 'float') : (k === 'i' ? 'ivec' : k === 'b' ? 'bvec' : 'vec') + n;
  const wt = t => { if (!T[t]) throw new Error('glsl: unknown type ' + t); return T[t].w; };
  // a WGSL uniform block's layout: alignment and size of each type, an array's elements 16 bytes apart
  const LAY = { float: [4, 4], int: [4, 4], bool: [4, 4], vec2: [8, 8], vec3: [16, 12], vec4: [16, 16], ivec2: [8, 8], ivec3: [16, 12], ivec4: [16, 16], mat2: [8, 16], mat3: [16, 48], mat4: [16, 64] };

  // ---- the preprocessor: #if / #ifdef / #elif / #else / #endif and #define ------------------------------------
  function pre(src, defs) {
    const D = Object.assign({}, defs), out = [], stack = [];   // each: [this branch on, any branch taken, parent on]
    const on = () => stack.every(s => s[0]);
    const val = name => D[name] === undefined ? 0 : (D[name] === '' ? 1 : Number(D[name]) || 0);
    const evalIf = ex => {
      const tk = ex.match(/defined\s*\(\s*\w+\s*\)|\d+(\.\d+)?|\w+|&&|\|\||==|!=|<=|>=|[<>!()]/g) || [];
      let i = 0;
      const prim = () => {
        const t = tk[i++];
        if (t === '(') { const v = or(); i++; return v; }
        if (t === '!') return prim() ? 0 : 1;
        if (/^defined/.test(t)) return D[t.match(/\(\s*(\w+)/)[1]] !== undefined ? 1 : 0;
        if (/^\d/.test(t)) return Number(t);
        return val(t);
      };
      const cmp = () => {
        let a = prim();
        while (['==', '!=', '<', '>', '<=', '>='].includes(tk[i])) {
          const op = tk[i++], b = prim();
          a = op === '==' ? +(a === b) : op === '!=' ? +(a !== b) : op === '<' ? +(a < b) : op === '>' ? +(a > b) : op === '<=' ? +(a <= b) : +(a >= b);
        }
        return a;
      };
      const and = () => { let a = cmp(); while (tk[i] === '&&') { i++; const b = cmp(); a = +(a && b); } return a; };
      const or = () => { let a = and(); while (tk[i] === '||') { i++; const b = and(); a = +(a || b); } return a; };
      return !!or();
    };
    for (const line of src.split('\n')) {
      const m = line.match(/^\s*#\s*(\w+)\s*(.*)$/);
      if (!m) { out.push(on() ? line : ''); continue; }
      const d = m[1], rest = m[2].replace(/\/\/.*$/, '').trim();
      if (d === 'ifdef' || d === 'ifndef') { const has = D[rest.split(/\s/)[0]] !== undefined; const c = d === 'ifdef' ? has : !has; stack.push([c, c]); }
      else if (d === 'if') { const c = evalIf(rest); stack.push([c, c]); }
      else if (d === 'elif') { const s = stack[stack.length - 1]; if (s[1]) s[0] = false; else { s[0] = evalIf(rest); s[1] = s[0]; } }
      else if (d === 'else') { const s = stack[stack.length - 1]; s[0] = !s[1]; s[1] = true; }
      else if (d === 'endif') stack.pop();
      else if (d === 'define' && on()) { const p = rest.match(/^(\w+)\s*(.*)$/); if (p) D[p[1]] = p[2]; }
      out.push('');
    }
    return { src: out.join('\n'), defs: D };
  }

  // ---- tokens ----------------------------------------------------------------------------------------------
  const OPS = ['<<=', '>>=', '++', '--', '+=', '-=', '*=', '/=', '==', '!=', '<=', '>=', '&&', '||', '^^', '<<', '>>', '?', ':', ';', ',', '.', '(', ')', '[', ']', '{', '}', '+', '-', '*', '/', '<', '>', '=', '!', '%', '&', '|', '^', '~'];
  function lex(src, defs) {
    const tk = [];
    let i = 0;
    while (i < src.length) {
      const c = src[i];
      if (/\s/.test(c)) { i++; continue; }
      if (c === '/' && src[i + 1] === '/') { while (i < src.length && src[i] !== '\n') i++; continue; }
      if (c === '/' && src[i + 1] === '*') { i = src.indexOf('*/', i + 2); i = i < 0 ? src.length : i + 2; continue; }
      let m = /^(\d+\.\d*|\.\d+|\d+)([eE][+-]?\d+)?[fF]?/.exec(src.slice(i, i + 40));
      if (m && /[\d.]/.test(c)) {
        let s = m[0].replace(/[fF]$/, ''); const fl = /[.eE]/.test(s);
        if (s[0] === '.') s = '0' + s;
        if (/\.$/.test(s)) s += '0';
        if (/\.(?=[eE])/.test(s)) s = s.replace('.', '.0');
        tk.push({ t: 'num', v: s, f: fl }); i += m[0].length; continue;
      }
      m = /^[A-Za-z_]\w*/.exec(src.slice(i, i + 64));
      if (m) {
        const id = m[0]; i += id.length;
        if (defs[id] !== undefined && defs[id] !== '' && !/^[A-Za-z_]/.test(defs[id])) { const v = String(defs[id]); tk.push({ t: 'num', v: /[.eE]/.test(v) || !/^\d+$/.test(v) ? v : v, f: /[.eE]/.test(v) }); }
        else tk.push({ t: 'id', v: id });
        continue;
      }
      const op = OPS.find(o => src.startsWith(o, i));
      if (!op) throw new Error('glsl: bad character ' + c);
      tk.push({ t: 'op', v: op }); i += op.length;
    }
    tk.push({ t: 'eof', v: '' });
    return tk;
  }

  // ---- the parser: globals, functions, statements, expressions ----------------------------------------------------
  const QUAL = new Set(['highp', 'mediump', 'lowp', 'in', 'flat', 'smooth', 'invariant', 'centroid']);
  function parse(tk) {
    let p = 0;
    const peek = (o = 0) => tk[p + o], next = () => tk[p++];
    const is = v => tk[p].v === v && tk[p].t !== 'num';
    const eat = v => { if (!is(v)) throw new Error('glsl: expected ' + v + ' near ' + tk.slice(Math.max(0, p - 6), p + 4).map(t => t.v).join(' ')); return next(); };
    const isType = t => t && t.t === 'id' && T[t.v] !== undefined;
    const skipQual = () => { while (tk[p].t === 'id' && QUAL.has(tk[p].v)) p++; };
    const prog = { uniforms: [], attributes: [], varyings: [], consts: [], funcs: [] };
    // expressions
    const PREC = [['||'], ['^^'], ['&&'], ['==', '!='], ['<', '>', '<=', '>='], ['+', '-'], ['*', '/', '%']];
    function expr() { const e = assign(); if (is(',')) { const l = [e]; while (is(',')) { next(); l.push(assign()); } return { t: 'comma', l }; } return e; }
    function assign() {
      const l = ternary();
      if (['=', '+=', '-=', '*=', '/='].includes(tk[p].v) && tk[p].t === 'op') { const op = next().v; return { t: 'assign', op, l, r: assign() }; }
      return l;
    }
    function ternary() {
      const c = bin(0);
      if (is('?')) { next(); const a = assign(); eat(':'); const b = assign(); return { t: 'tern', c, a, b }; }
      return c;
    }
    function bin(lv) {
      if (lv >= PREC.length) return unary();
      let l = bin(lv + 1);
      while (tk[p].t === 'op' && PREC[lv].includes(tk[p].v)) { const op = next().v; l = { t: 'bin', op, l, r: bin(lv + 1) }; }
      return l;
    }
    function unary() {
      if (tk[p].t === 'op' && ['-', '+', '!', '~'].includes(tk[p].v)) { const op = next().v; return { t: 'un', op, e: unary() }; }
      if (tk[p].t === 'op' && (tk[p].v === '++' || tk[p].v === '--')) { const op = next().v; return { t: 'pre', op, e: unary() }; }
      return postfix(primary());
    }
    function postfix(e) {
      for (;;) {
        if (is('.')) { next(); e = { t: 'mem', o: e, n: next().v }; }
        else if (is('[')) { next(); const i = expr(); eat(']'); e = { t: 'idx', o: e, i }; }
        else if (tk[p].t === 'op' && (tk[p].v === '++' || tk[p].v === '--')) e = { t: 'post', op: next().v, e };
        else return e;
      }
    }
    function primary() {
      const t = next();
      if (t.t === 'num') return { t: 'num', v: t.v, f: t.f };
      if (t.v === '(' && t.t === 'op') { const e = expr(); eat(')'); return e; }
      if (t.t === 'id') {
        if (t.v === 'true' || t.v === 'false') return { t: 'bool', v: t.v };
        if (is('(')) {
          next(); const args = [];
          if (!is(')')) { args.push(assign()); while (is(',')) { next(); args.push(assign()); } }
          eat(')');
          if (args.length === 1 && args[0].t === 'id' && args[0].n === 'void') args.length = 0;
          return { t: 'call', f: t.v, args };
        }
        return { t: 'id', n: t.v };
      }
      throw new Error('glsl: unexpected ' + t.v);
    }
    // statements
    function decl(isConst) {
      const type = next().v, vars = [];
      for (;;) {
        const name = next().v; let arr = 0, init = null;
        if (is('[')) { next(); arr = Number(next().v); eat(']'); }
        if (is('=')) { next(); init = assign(); }
        vars.push({ name, arr, init });
        if (is(',')) { next(); continue; }
        break;
      }
      return { t: 'decl', type, vars, isConst };
    }
    function stmt() {
      if (is('{')) { next(); const b = []; while (!is('}')) b.push(stmt()); next(); return { t: 'block', b }; }
      if (is(';')) { next(); return { t: 'block', b: [] }; }
      if (is('if')) { next(); eat('('); const c = expr(); eat(')'); const a = stmt(); let b = null; if (is('else')) { next(); b = stmt(); } return { t: 'if', c, a, b }; }
      if (is('for')) {
        next(); eat('(');
        let init = null;
        skipQual();
        if (!is(';')) { if (is('const')) { next(); init = decl(true); } else if (isType(peek()) && peek(1).t === 'id') init = decl(false); else init = { t: 'expr', e: expr() }; }
        eat(';');
        const c = is(';') ? null : expr(); eat(';');
        const st = is(')') ? null : expr(); eat(')');
        return { t: 'for', init, c, st, body: stmt() };
      }
      if (is('while')) { next(); eat('('); const c = expr(); eat(')'); return { t: 'while', c, body: stmt() }; }
      if (is('return')) { next(); const e = is(';') ? null : expr(); eat(';'); return { t: 'ret', e }; }
      if (is('discard')) { next(); eat(';'); return { t: 'discard' }; }
      if (is('break')) { next(); eat(';'); return { t: 'break' }; }
      if (is('continue')) { next(); eat(';'); return { t: 'continue' }; }
      skipQual();
      if (is('const')) { next(); skipQual(); const d = decl(true); eat(';'); return d; }
      if (isType(peek()) && peek(1).t === 'id') { const d = decl(false); eat(';'); return d; }
      const e = expr(); eat(';');
      return { t: 'expr', e };
    }
    // globals
    while (tk[p].t !== 'eof') {
      if (is('precision')) { while (!is(';')) next(); next(); continue; }
      if (is(';')) { next(); continue; }
      let store = null;
      skipQual();
      if (is('uniform') || is('attribute') || is('varying') || is('out') || is('const')) store = next().v;
      skipQual();
      const type = next().v;
      if (!T[type]) throw new Error('glsl: unknown type ' + type);
      const name = next().v;
      if (!store && is('(')) {   // a function (or its prototype)
        next(); const params = [];
        while (!is(')')) {
          skipQual();
          if (is('out') || is('inout')) throw new Error('glsl: out parameters are not translated (' + name + ')');
          if (is('const')) next();
          skipQual();
          const pt = next().v;
          if (pt === 'void') break;
          params.push({ type: pt, name: next().v });
          if (is(',')) next();
        }
        eat(')');
        if (is(';')) { next(); continue; }
        prog.funcs.push({ ret: type, name, params, body: stmt() });
        continue;
      }
      const vars = [{ name, arr: 0, init: null }];
      for (;;) {
        const v = vars[vars.length - 1];
        if (is('[')) { next(); v.arr = Number(next().v); eat(']'); }
        if (is('=')) { next(); v.init = assign(); }
        if (is(',')) { next(); vars.push({ name: next().v, arr: 0, init: null }); continue; }
        break;
      }
      eat(';');
      for (const v of vars) {
        const g = { type, name: v.name, arr: v.arr, init: v.init };
        if (store === 'uniform') prog.uniforms.push(g);
        else if (store === 'attribute') prog.attributes.push(g);
        else if (store === 'varying' || store === 'out') prog.varyings.push(g);
        else prog.consts.push(g);
      }
    }
    return prog;
  }

  // ---- what three.js gives every ShaderMaterial: the camera's and the object's matrices -------------------------------
  const BUILTIN_U = { modelMatrix: ['O', 'mat4'], modelViewMatrix: ['O', 'mat4'], normalMatrix: ['O', 'mat3'],
    viewMatrix: ['C', 'mat4'], projectionMatrix: ['C', 'mat4'], cameraPosition: ['C', 'vec3'], isOrthographic: ['C', 'bool'] };
  const BUILTIN_A = { position: 'vec3', normal: 'vec3', uv: 'vec2' };

  // ---- emitting WGSL ---------------------------------------------------------------------------------------------
  function translate(opt) {
    const defs = Object.assign({}, opt.defines || {});
    if (opt.instancing) defs.USE_INSTANCING = '';
    const vp = pre(opt.vertex, defs), fp = pre(opt.fragment, defs);
    const V = parse(lex(vp.src, vp.defs)), F = parse(lex(fp.src, fp.defs));
    const vIds = new Set(lex(vp.src, vp.defs).filter(t => t.t === 'id').map(t => t.v));
    const fIds = new Set(lex(fp.src, fp.defs).filter(t => t.t === 'id').map(t => t.v));
    const helpers = new Set(), out = [];
    // uniforms: the union of both stages; samplers become a texture and a sampler each
    const U = new Map();
    for (const g of V.uniforms.concat(F.uniforms)) {
      if (BUILTIN_U[g.name]) continue;
      const o = U.get(g.name);
      if (o && (o.type !== g.type || o.arr !== g.arr)) throw new Error('glsl: uniform ' + g.name + ' differs between stages');
      if (!o) U.set(g.name, { name: g.name, type: g.type, arr: g.arr });
    }
    const uniforms = [], textures = [];
    let off = 0;
    for (const u of U.values()) {
      if (u.type === 'sampler2D') { if (vIds.has(u.name) || fIds.has(u.name)) textures.push({ name: u.name, depth: !!(opt.depth && u.name in opt.depth), ms: !!(opt.depth && opt.depth[u.name]) }); continue; }
      const L = LAY[u.type];
      if (!L) throw new Error('glsl: uniform type ' + u.type);
      const al = u.arr ? 16 : L[0], sz = u.arr ? 16 * u.arr : L[1];
      off = Math.ceil(off / al) * al;
      uniforms.push({ name: u.name, type: u.type, count: u.arr, offset: off });
      off += sz;
    }
    const size = Math.max(16, Math.ceil(off / 16) * 16);
    // varyings: what the vertex stage hands on, in order
    const VAR = new Map();
    for (const g of V.varyings.concat(F.varyings)) if (!VAR.has(g.name)) VAR.set(g.name, g.type);
    // attributes the vertex stage reads
    const attributes = [];
    let loc = 0;
    const attrType = {};
    for (const n in BUILTIN_A) if (vIds.has(n)) attrType[n] = BUILTIN_A[n];
    for (const g of V.attributes) if (vIds.has(g.name)) attrType[g.name] = g.type;
    if (opt.instancing && vIds.has('instanceMatrix')) attrType.instanceMatrix = 'mat4';
    for (const n in attrType) { attributes.push({ name: n, type: attrType[n], loc }); loc += attrType[n] === 'mat4' ? 4 : 1; }

    // ---- expressions
    function Scope(parent) { this.p = parent; this.v = new Map(); }
    Scope.prototype.get = function (n) { return this.v.has(n) ? this.v.get(n) : this.p ? this.p.get(n) : null; };
    let stage = 'v', funcs = null, curRet = null;
    const globalVar = n => {
      if (n === 'gl_Position') return { c: 'b_Position', t: 'vec4', lv: true };
      if (n === 'gl_FragColor') return { c: 'b_FragColor', t: 'vec4', lv: true };
      if (n === 'gl_FragCoord') return { c: 'b_FragCoord', t: 'vec4' };
      if (n === 'isOrthographic') return { c: '(C.isOrthographic != 0u)', t: 'bool' };
      if (BUILTIN_U[n]) return { c: BUILTIN_U[n][0] + '.' + n, t: BUILTIN_U[n][1] };
      if (U.has(n)) { const u = U.get(n); if (u.type === 'sampler2D') return { c: n, t: 'sampler2D', tex: n }; return { c: 'U.u_' + n, t: u.type, arr: u.arr }; }
      if (VAR.has(n)) return { c: 'p_' + n, t: VAR.get(n), lv: true };
      if (attrType[n]) return { c: 'a_' + n, t: attrType[n] };
      const K = (stage === 'v' ? V : F).consts.find(g => g.name === n);
      if (K) return { c: 'k_' + stage + '_' + n, t: K.type, arr: K.arr };
      return null;
    };
    const lookup = (sc, n) => sc.get(n) || globalVar(n) || (() => { throw new Error('glsl: unknown name ' + n); })();
    const splat = (a, t) => (isScalar(a.t) && (isVec(t))) ? T[t].w + '(' + a.c + ')' : a.c;
    const common = list => { let t = list[0].t; for (const a of list) if (isVec(a.t)) t = a.t; return t; };
    const GEN1 = { radians: 'radians', degrees: 'degrees', sin: 'sin', cos: 'cos', tan: 'tan', asin: 'asin', acos: 'acos', exp: 'exp', log: 'log', exp2: 'exp2', log2: 'log2', sqrt: 'sqrt', inversesqrt: 'inverseSqrt', abs: 'abs', sign: 'sign', floor: 'floor', ceil: 'ceil', fract: 'fract', round: 'round', trunc: 'trunc', dFdx: 'dpdx', dFdy: 'dpdy', fwidth: 'fwidth' };
    function texCall(sv, uv) {
      const tx = textures.find(t => t.name === sv.tex);
      if (tx && tx.depth) { helpers.add('depth:' + tx.name + ':' + (tx.ms ? 1 : 0)); return { c: 'td_' + tx.name + '(' + uv.c + ')', t: 'vec4' }; }
      return { c: (stage === 'f' && opt.derivatives !== false ? 'textureSample(' : 'textureSampleLevel(') + 't_' + sv.tex + ', s_' + sv.tex + ', ' + uv.c + (stage === 'f' && opt.derivatives !== false ? ')' : ', 0.0)'), t: 'vec4' };
    }
    function call(e, sc) {
      const f = e.f;
      if (T[f] && f !== 'void' && f !== 'sampler2D') {   // a constructor
        const args = e.args.map(a => ex(a, sc));
        if (isScalar(f)) { const a = args[0]; return { c: a.t === f ? a.c : T[f].w + '(' + (isScalar(a.t) ? a.c : a.c + '.x') + ')', t: f }; }
        if (isVec(f)) {
          const n = T[f].n, k = T[f].k;
          if (args.length === 1 && isScalar(args[0].t)) return { c: T[f].w + '(' + (T[args[0].t].k === k ? args[0].c : vecOf(k, 1) === 'float' ? 'f32(' + args[0].c + ')' : T[vecOf(k, 1)].w + '(' + args[0].c + ')') + ')', t: f };
          if (args.length === 1 && isVec(args[0].t) && T[args[0].t].n > n) return { c: T[f].w + '(' + args[0].c + '.' + 'xyzw'.slice(0, n) + ')', t: f };
          const cs = args.map(a => (T[a.t].k === k ? a.c : (isScalar(a.t) ? T[vecOf(k, 1)].w : T[vecOf(k, T[a.t].n)].w) + '(' + a.c + ')'));
          return { c: T[f].w + '(' + cs.join(', ') + ')', t: f };
        }
        if (isMat(f)) {
          const n = T[f].mat;
          if (args.length === 1 && isMat(args[0].t) && T[args[0].t].mat > n) { helpers.add('m' + T[args[0].t].mat + 'to' + n); return { c: 'gl_m' + T[args[0].t].mat + 'to' + n + '(' + args[0].c + ')', t: f }; }
          if (args.length === 1 && isScalar(args[0].t)) { const z = '0.0', s = args[0].c, cols = []; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) cols.push(i === j ? s : z); return { c: T[f].w + '(' + cols.join(', ') + ')', t: f }; }
          return { c: T[f].w + '(' + args.map(a => a.c).join(', ') + ')', t: f };
        }
      }
      if (f === 'texture2D' || f === 'texture') { const s = ex(e.args[0], sc), uv = ex(e.args[1], sc); return texCall(s, uv); }
      const args = e.args.map(a => ex(a, sc));
      if (GEN1[f]) return { c: GEN1[f] + '(' + args[0].c + ')', t: args[0].t };
      if (f === 'atan') return args.length === 2 ? { c: 'atan2(' + args[0].c + ', ' + args[1].c + ')', t: common(args) } : { c: 'atan(' + args[0].c + ')', t: args[0].t };
      if (f === 'pow' || f === 'min' || f === 'max' || f === 'step' || f === 'smoothstep' || f === 'mod') {
        const t = common(args), cs = args.map(a => splat(a, t));
        if (f === 'mod') { helpers.add('mod:' + t); return { c: 'gl_mod_' + t + '(' + cs.join(', ') + ')', t }; }
        return { c: f + '(' + cs.join(', ') + ')', t };
      }
      if (f === 'clamp') { const t = args[0].t; return { c: 'clamp(' + args.map(a => splat(a, t)).join(', ') + ')', t }; }
      if (f === 'mix') { const t = common(args.slice(0, 2)); return { c: 'mix(' + splat(args[0], t) + ', ' + splat(args[1], t) + ', ' + args[2].c + ')', t }; }
      if (f === 'length' || f === 'distance' || f === 'dot') return { c: f + '(' + args.map(a => a.c).join(', ') + ')', t: 'float' };
      if (f === 'normalize' || f === 'reflect' || f === 'cross' || f === 'faceforward') return { c: (f === 'faceForward' ? f : f === 'faceforward' ? 'faceForward' : f) + '(' + args.map(a => a.c).join(', ') + ')', t: args[0].t };
      if (f === 'any' || f === 'all') return { c: f + '(' + args[0].c + ')', t: 'bool' };
      const uf = funcs.get(f);
      if (uf) return { c: stage + 'f_' + f + '(' + args.map(a => a.c).join(', ') + ')', t: uf.ret };
      throw new Error('glsl: unknown function ' + f);
    }
    const SW = { x: 0, y: 1, z: 2, w: 3, r: 0, g: 1, b: 2, a: 3, s: 0, t: 1, p: 2, q: 3 };
    function ex(e, sc) {
      switch (e.t) {
        case 'num': return { c: e.v, t: e.f ? 'float' : 'int' };
        case 'bool': return { c: e.v, t: 'bool' };
        case 'id': { const v = lookup(sc, e.n); return v; }
        case 'call': return call(e, sc);
        case 'mem': {
          const o = ex(e.o, sc);
          if (!isVec(o.t)) throw new Error('glsl: member of ' + o.t);
          const s = e.n.split('').map(ch => 'xyzw'[SW[ch]]).join('');
          return { c: o.c + '.' + s, t: vecOf(T[o.t].k, s.length), lv: o.lv && s.length === 1, sw: s, base: o };
        }
        case 'idx': {
          const o = ex(e.o, sc), i = ex(e.i, sc);
          const t = o.arr ? o.t : isMat(o.t) ? 'vec' + T[o.t].mat : isVec(o.t) ? vecOf(T[o.t].k, 1) : null;
          if (!t) throw new Error('glsl: index of ' + o.t);
          return { c: o.c + '[' + i.c + ']', t, lv: o.lv };
        }
        case 'un': { const a = ex(e.e, sc); return { c: '(' + (e.op === '+' ? '' : e.op) + a.c + ')', t: a.t }; }
        case 'tern': {
          const c = ex(e.c, sc), a = ex(e.a, sc), b = ex(e.b, sc);
          const t = isVec(a.t) ? a.t : b.t;
          return { c: 'select(' + splat(b, t) + ', ' + splat(a, t) + ', ' + c.c + ')', t };
        }
        case 'bin': {
          const a = ex(e.l, sc), b = ex(e.r, sc), op = e.op;
          if (op === '&&' || op === '||') return { c: '(' + a.c + ' ' + op + ' ' + b.c + ')', t: 'bool' };
          if (op === '^^') return { c: '(' + a.c + ' != ' + b.c + ')', t: 'bool' };
          if (['<', '>', '<=', '>='].includes(op)) return { c: '(' + a.c + ' ' + op + ' ' + b.c + ')', t: 'bool' };
          if (op === '==' || op === '!=') {
            if (isVec(a.t)) return { c: (op === '==' ? 'all(' : 'any(') + a.c + ' ' + op + ' ' + b.c + ')', t: 'bool' };
            return { c: '(' + a.c + ' ' + op + ' ' + b.c + ')', t: 'bool' };
          }
          let t;
          if (isMat(a.t) && isVec(b.t)) t = b.t;
          else if (isVec(a.t) && isMat(b.t)) t = a.t;
          else if (isMat(a.t) || isMat(b.t)) t = isMat(a.t) ? a.t : b.t;
          else t = isVec(a.t) ? a.t : b.t;
          return { c: '(' + a.c + ' ' + op + ' ' + b.c + ')', t };
        }
        case 'comma': throw new Error('glsl: comma expressions are not translated');
        case 'assign': case 'pre': case 'post': throw new Error('glsl: an assignment inside an expression is not translated');
      }
      throw new Error('glsl: expression ' + e.t);
    }
    // ---- statements
    function assignStmt(e, sc, ind) {
      if (e.t === 'pre' || e.t === 'post') { const l = ex(e.e, sc); return ind + l.c + (e.op === '++' ? ' += ' : ' -= ') + (l.t === 'int' ? '1' : '1.0') + ';\n'; }
      if (e.t !== 'assign') {
        if (e.t === 'call') return ind + '_ = ' + ex(e, sc).c + ';\n';
        throw new Error('glsl: statement without effect');
      }
      const l = ex(e.l, sc), r = ex(e.r, sc);
      if (l.sw && l.sw.length > 1) {   // v.xy = ..., which WGSL has no way to write: build the whole vector again
        const base = l.base, n = T[base.t].n, op = e.op === '=' ? null : e.op[0];
        const val = op ? '(' + l.c + ' ' + op + ' ' + splat(r, l.t) + ')' : splat(r, l.t);
        const parts = [];
        for (let i = 0; i < n; i++) { const k = l.sw.indexOf('xyzw'[i]); parts.push(k >= 0 ? '_sw.' + 'xyzw'[k] : base.c + '.' + 'xyzw'[i]); }
        return ind + '{ let _sw = ' + val + '; ' + base.c + ' = ' + T[base.t].w + '(' + parts.join(', ') + '); }\n';
      }
      return ind + l.c + ' ' + e.op + ' ' + (e.op === '*=' || e.op === '/=' ? r.c : splat(r, l.t)) + ';\n';
    }
    function declStmt(d, sc, ind) {
      let s = '';
      for (const v of d.vars) {
        const nm = 'l_' + v.name + '_' + (++uid);
        const init = v.init ? ex(v.init, sc) : null;
        const ty = v.arr ? 'array<' + wt(d.type) + ', ' + v.arr + '>' : wt(d.type);
        s += ind + (d.isConst ? 'let ' : 'var ') + nm + ': ' + ty + (init ? ' = ' + splat(init, d.type) : '') + ';\n';
        sc.v.set(v.name, { c: nm, t: d.type, arr: v.arr, lv: !d.isConst });
      }
      return s;
    }
    let uid = 0;
    function st(s, sc, ind) {
      switch (s.t) {
        case 'block': { const n = new Scope(sc); return s.b.map(x => st(x, n, ind)).join(''); }
        case 'decl': return declStmt(s, sc, ind);
        case 'expr': return assignStmt(s.e, sc, ind);
        case 'if': {
          let o = ind + 'if (' + ex(s.c, sc).c + ') {\n' + st(s.a, new Scope(sc), ind + '  ') + ind + '}';
          if (s.b) { if (s.b.t === 'if') o += ' else ' + st(s.b, new Scope(sc), ind).trimStart(); else o += ' else {\n' + st(s.b, new Scope(sc), ind + '  ') + ind + '}\n'; }
          else o += '\n';
          return o;
        }
        case 'for': {
          const n = new Scope(sc);
          let init = '';
          if (s.init) init = s.init.t === 'decl' ? declStmt(s.init, n, '').trim().replace(/;$/, '') : assignStmt(s.init.e, n, '').trim().replace(/;$/, '');
          const c = s.c ? ex(s.c, n).c : 'true';
          const stp = s.st ? assignStmt(s.st, n, '').trim().replace(/;$/, '') : '';
          return ind + 'for (' + init + '; ' + c + '; ' + stp + ') {\n' + st(s.body, new Scope(n), ind + '  ') + ind + '}\n';
        }
        case 'while': return ind + 'while (' + ex(s.c, sc).c + ') {\n' + st(s.body, new Scope(sc), ind + '  ') + ind + '}\n';
        case 'ret': return ind + 'return' + (s.e ? ' ' + splat(ex(s.e, sc), curRet) : '') + ';\n';
        case 'discard': return ind + 'discard;\n';
        case 'break': return ind + 'break;\n';
        case 'continue': return ind + 'continue;\n';
      }
      throw new Error('glsl: statement ' + s.t);
    }
    function emitStage(P, stg) {
      stage = stg; funcs = new Map(P.funcs.map(f => [f.name, f]));
      let s = '';
      for (const g of P.consts) {
        const sc = new Scope(null), v = ex(g.init, sc);
        s += 'const k_' + stg + '_' + g.name + ': ' + wt(g.type) + ' = ' + splat(v, g.type) + ';\n';
      }
      for (const f of P.funcs) {
        const sc = new Scope(null);
        curRet = f.ret;
        let body = '';
        const ps = f.params.map((p, i) => {
          const nm = 'l_' + p.name + '_' + (++uid);
          body += '  var ' + nm + ': ' + wt(p.type) + ' = q' + i + ';\n';
          sc.v.set(p.name, { c: nm, t: p.type, lv: true });
          return 'q' + i + ': ' + wt(p.type);
        });
        body += st(f.body, sc, '  ');
        s += 'fn ' + stg + 'f_' + f.name + '(' + ps.join(', ') + ')' + (f.ret !== 'void' ? ' -> ' + wt(f.ret) : '') + ' {\n' + body + '}\n';
      }
      return s;
    }
    const vcode = emitStage(V, 'v'), fcode = emitStage(F, 'f');
    // ---- the module
    if (opt.derivatives !== false) out.push('diagnostic(off, derivative_uniformity);');
    out.push('struct MatU {' + (uniforms.length ? uniforms.map(u => ' u_' + u.name + ': ' + (u.count ? 'array<' + wt(u.type) + ', ' + u.count + '>' : wt(u.type))).join(',') : ' _pad: vec4<f32>') + ' };');
    out.push('struct CamU { viewMatrix: mat4x4<f32>, projectionMatrix: mat4x4<f32>, cameraPosition: vec3<f32>, isOrthographic: u32, flipY: f32, fbH: f32 };');
    out.push('struct ObjU { modelMatrix: mat4x4<f32>, modelViewMatrix: mat4x4<f32>, normalMatrix: mat3x3<f32> };');
    out.push('@group(0) @binding(0) var<uniform> U: MatU;');
    out.push('@group(1) @binding(0) var<uniform> C: CamU;');
    out.push('@group(1) @binding(1) var<uniform> O: ObjU;');
    textures.forEach((t, i) => {
      if (t.depth) out.push('@group(0) @binding(' + (1 + i * 2) + ') var t_' + t.name + ': ' + (t.ms ? 'texture_depth_multisampled_2d' : 'texture_depth_2d') + ';');
      else out.push('@group(0) @binding(' + (1 + i * 2) + ') var t_' + t.name + ': texture_2d<f32>;');
      out.push('@group(0) @binding(' + (2 + i * 2) + ') var s_' + t.name + ': sampler;');
    });
    for (const [n, ty] of VAR) out.push('var<private> p_' + n + ': ' + wt(ty) + ';');
    for (const a of attributes) out.push('var<private> a_' + a.name + ': ' + wt(a.type) + ';');
    out.push('var<private> b_Position: vec4<f32>;', 'var<private> b_FragColor: vec4<f32>;', 'var<private> b_FragCoord: vec4<f32>;');
    for (const h of helpers) {
      if (h.startsWith('mod:')) { const t = h.slice(4), w = wt(t); out.push('fn gl_mod_' + t + '(a: ' + w + ', b: ' + w + ') -> ' + w + ' { return a - b * floor(a / b); }'); }
      else if (h === 'm4to3') out.push('fn gl_m4to3(m: mat4x4<f32>) -> mat3x3<f32> { return mat3x3<f32>(m[0].xyz, m[1].xyz, m[2].xyz); }');
      else if (h === 'm4to2') out.push('fn gl_m4to2(m: mat4x4<f32>) -> mat2x2<f32> { return mat2x2<f32>(m[0].xy, m[1].xy); }');
      else if (h === 'm3to2') out.push('fn gl_m3to2(m: mat3x3<f32>) -> mat2x2<f32> { return mat2x2<f32>(m[0].xy, m[1].xy); }');
      else if (h.startsWith('depth:')) {   // a depth texture read as WebGL reads it with NEAREST: the texel under uv, clamped at the edges
        const [, n, ms] = h.split(':');
        out.push('fn td_' + n + '(uv: vec2<f32>) -> vec4<f32> { let sz = vec2<i32>(textureDimensions(t_' + n + ')); let c = clamp(vec2<i32>(floor(uv * vec2<f32>(sz))), vec2<i32>(0), sz - 1); return vec4<f32>(textureLoad(t_' + n + ', c, 0), 0.0, 0.0, 1.0); }');
      }
    }
    out.push(vcode, fcode);
    // the entry points: copy in, run main, copy out; GL's clip depth (-1..1) becomes WebGPU's (0..1), and a picture
    // drawn into a target is drawn upside down so its rows sit the way WebGL keeps them (row 0 at the bottom)
    const vars = [...VAR.entries()];
    const vOutSet = new Set(V.varyings.map(g => g.name));
    out.push('struct VOut { @builtin(position) pos: vec4<f32>' + vars.map(([n, ty], i) => ', @location(' + i + ') ' + 'o_' + n + ': ' + wt(ty)).join('') + ' };');
    const ins = [];
    for (const a of attributes) {
      if (a.type === 'mat4') for (let k = 0; k < 4; k++) ins.push('@location(' + (a.loc + k) + ') i_' + a.name + k + ': vec4<f32>');
      else ins.push('@location(' + a.loc + ') i_' + a.name + ': ' + wt(a.type));
    }
    let ve = '@vertex fn vs(' + ins.join(', ') + ') -> VOut {\n';
    for (const a of attributes) ve += a.type === 'mat4' ? '  a_' + a.name + ' = mat4x4<f32>(i_' + a.name + '0, i_' + a.name + '1, i_' + a.name + '2, i_' + a.name + '3);\n' : '  a_' + a.name + ' = i_' + a.name + ';\n';
    ve += '  vf_main();\n  var o: VOut;\n  var q = b_Position;\n  q.z = (q.z + q.w) * 0.5;\n  q.y = q.y * C.flipY;\n  o.pos = q;\n';
    for (const [n] of vars) ve += vOutSet.has(n) ? '  o.o_' + n + ' = p_' + n + ';\n' : '';
    ve += '  return o;\n}';
    let fe = '@fragment fn fs(i: VOut) -> @location(0) vec4<f32> {\n  b_FragCoord = vec4<f32>(i.pos.x, select(C.fbH - i.pos.y, i.pos.y, C.flipY < 0.0), i.pos.z, i.pos.w);\n';
    for (const [n] of vars) fe += '  p_' + n + ' = i.o_' + n + ';\n';
    fe += '  ff_main();\n  return b_FragColor;\n}';
    out.push(ve, fe);
    return { code: out.join('\n'), uniforms, size, textures, attributes };
  }
  window.glslToWgsl = translate;
})();
