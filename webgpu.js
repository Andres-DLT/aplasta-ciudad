'use strict';
// Drawing with WebGPU, where the browser has it. A renderer with the part of THREE.WebGLRenderer's API the game uses
// (render, render targets, clear, viewport and scissor, info), so the rest of the game doesn't know which one draws.
// Every material is a ShaderMaterial in GLSL (ps1.js, style.js, clima.js): webgpu-glsl.js translates each one to WGSL
// once, so the picture is the same sums on either side. What it copies from WebGLRenderer, on purpose:
//  - the order things are drawn in (opaque by material then near to far, see-through far to near), frustum culling,
//    blending, depth, culling of faces (and of mirrored objects), polygon offset, autoClear and clears that keep to the scissor
//  - rows of a render target kept bottom first, as WebGL keeps them, so every shader reads textures the same way
//    (a target is drawn upside down, and gl_FragCoord counts from the bottom on both)
//  - the drawing buffer kept between frames (WebGL's preserveDrawingBuffer): the picture is drawn into a texture of our
//    own and copied to the canvas; present() puts it there again for anything that reads the canvas later (postales.js)
// Nothing here touches the round: it only draws.
const WEBGPU_REV = 1;   // up one with every change here: a device where WebGPU failed tries it again
class WebGPUDraw {
  constructor(canvas, o) {
    o = o || {};
    this.domElement = canvas; this.isWebGPU = true; this.ready = false; this.failed = false;
    this.powerPreference = o.powerPreference || 'high-performance';
    this.autoClear = true; this.autoClearColor = true; this.autoClearDepth = true; this.autoClearStencil = true;
    this.sortObjects = true;
    this.info = { autoReset: true, render: { calls: 0, triangles: 0, frame: 0 }, memory: {}, reset() { this.render.calls = 0; this.render.triangles = 0; } };
    this._pr = 1; this._w = canvas.width; this._h = canvas.height;
    this._cc = new THREE.Color(0, 0, 0); this._ca = 1; this._crgb = { r: 0, g: 0, b: 0 };
    this._vp = new THREE.Vector4(0, 0, this._w, this._h); this._sc = new THREE.Vector4(0, 0, this._w, this._h); this._scOn = false;
    this._cur = { vp: new THREE.Vector4(0, 0, this._w, this._h), sc: new THREE.Vector4(0, 0, this._w, this._h), scOn: false };
    this._rt = null;
    this._pending = new Map();   // explicit clears not yet drawn, per target (null: the screen)
    this.gpuName = '';
    this._frustum = new THREE.Frustum(); this._proj = new THREE.Matrix4(); this._v4 = new THREE.Vector3(); this._m4 = new THREE.Matrix4(); this._n3 = new THREE.Matrix3(); this._cp = new THREE.Vector3();
    this._opaque = []; this._transp = []; this._pool = []; this._np = 0;
    this._ver = 0;
  }
  // ---- start -------------------------------------------------------------------------------------------------
  async init() {
    if (!navigator.gpu) throw new Error('no WebGPU');
    const ad = await navigator.gpu.requestAdapter({ powerPreference: this.powerPreference });
    if (!ad) throw new Error('no WebGPU adapter');
    const i = ad.info || {};
    if (ad.isFallbackAdapter || i.isFallbackAdapter) this.software = true;
    this.gpuName = [i.vendor, i.architecture, i.device, i.description].filter(Boolean).join(' ');
    this.adapter = ad;
    await this._device();
    return this;
  }
  async _device() {
    const dev = await this.adapter.requestDevice();
    this.device = dev;
    dev.lost.then(info => {
      if (this.device !== dev) return;
      this.ready = false;
      if (info.reason === 'destroyed') return;
      // a lost device (the phone put the page away, a driver restart): start again with a new one, everything rebuilt
      navigator.gpu.requestAdapter({ powerPreference: this.powerPreference }).then(a => { if (!a) throw new Error('no adapter'); this.adapter = a; return this._device(); })
        .catch(e => this._fail('device lost: ' + (info.message || info.reason) + ' / ' + e.message));
    });
    dev.addEventListener('uncapturederror', ev => this._fail('WebGPU: ' + (ev.error && ev.error.message)));
    this.format = navigator.gpu.getPreferredCanvasFormat();
    this.ctx = this.ctx || this.domElement.getContext('webgpu');
    this.ctx.configure({ device: dev, format: this.format, alphaMode: 'opaque', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_DST });
    // a browser whose WGSL can't turn off the derivative check (it isn't in every one yet) reads textures at their top level
    if (this.derivOK === undefined) {
      const m = dev.createShaderModule({ code: 'diagnostic(off, derivative_uniformity);\n@fragment fn fs() -> @location(0) vec4<f32> { return vec4<f32>(1.0); }' });
      const info = await m.getCompilationInfo();
      this.derivOK = !info.messages.some(x => x.type === 'error');
    }
    this._gen = (this._gen || 0) + 1;
    this.C = { prog: new Map(), pipe: new Map(), tex: new WeakMap(), buf: new WeakMap(), rt: new WeakMap(), samp: new Map(), bg: new WeakMap() };
    this._screen = null;
    this._ring = null; this._ringSize = 0;
    this._setupFixed();
    this.ready = true;
  }
  _fail(msg) {
    if (this.failed) return;
    this.failed = true; this.ready = false;
    console.error(msg);
    if (typeof this.onfail === 'function') this.onfail(msg);
  }
  // ---- three's API ------------------------------------------------------------------------------------------------
  getContext() { return null; }
  getPixelRatio() { return this._pr; }
  setPixelRatio(r) { this._pr = r; this.setSize(this._w, this._h, false); }
  getSize(v) { return v.set(this._w, this._h); }
  getDrawingBufferSize(v) { return v.set(this._w * this._pr, this._h * this._pr).floor(); }
  setSize(w, h, style) {
    this._w = w; this._h = h;
    this.domElement.width = Math.floor(w * this._pr); this.domElement.height = Math.floor(h * this._pr);
    if (style !== false) { this.domElement.style.width = w + 'px'; this.domElement.style.height = h + 'px'; }
    this.setViewport(0, 0, w, h);
  }
  // the colour is kept as three keeps it (linear) and written as WebGL writes it: sRGB on the screen, linear in a target
  setClearColor(c, a) { this._cc.set(c); this._ca = a === undefined ? 1 : a; }
  getClearColor(t) { return t.copy(this._cc); }
  getClearAlpha() { return this._ca; }
  _clearRGBA() { const o = this._cc.getRGB(this._crgb, this._rt ? THREE.ColorManagement.workingColorSpace : THREE.SRGBColorSpace); return [o.r, o.g, o.b, this._ca]; }
  setViewport(x, y, w, h) {
    if (x.isVector4) this._vp.copy(x); else this._vp.set(x, y, w, h);
    this._cur.vp.copy(this._vp).multiplyScalar(this._pr).round();
  }
  getViewport(v) { return v.copy(this._vp); }
  setScissor(x, y, w, h) {
    if (x.isVector4) this._sc.copy(x); else this._sc.set(x, y, w, h);
    this._cur.sc.copy(this._sc).multiplyScalar(this._pr).round();
  }
  getScissor(v) { return v.copy(this._sc); }
  setScissorTest(b) { this._scOn = !!b; this._cur.scOn = !!b; }
  getScissorTest() { return this._scOn; }
  getRenderTarget() { return this._rt; }
  setRenderTarget(rt) {
    if (rt !== this._rt) this._flushClears(this._rt);
    this._rt = rt || null;
    if (rt) { this._cur.vp.copy(rt.viewport); this._cur.sc.copy(rt.scissor); this._cur.scOn = rt.scissorTest; }
    else { this._cur.vp.copy(this._vp).multiplyScalar(this._pr).round(); this._cur.sc.copy(this._sc).multiplyScalar(this._pr).round(); this._cur.scOn = this._scOn; }
  }
  clear(color = true, depth = true) {
    if (!this.ready) return;
    const k = this._rt, l = this._pending.get(k) || [];
    l.push({ color, depth, rgba: this._clearRGBA(), sc: this._cur.scOn ? this._cur.sc.clone() : null });
    this._pending.set(k, l);
  }
  clearColor() { this.clear(true, false); }
  clearDepth() { this.clear(false, true); }
  dispose() { if (this.device) this.device.destroy(); }
  compile() { }
  // the picture of our own, onto the canvas: by itself after each frame, and on demand before reading the canvas
  present(onlyNew) {
    if (!this.ready || !this._screen) return;
    this._flushClears(null);
    if (onlyNew && !this._dirty) return;
    this._dirty = false;
    const tex = this.ctx.getCurrentTexture(), S = this._screen;
    if (tex.width !== S.w || tex.height !== S.h) return;
    const e = this.device.createCommandEncoder();
    e.copyTextureToTexture({ texture: S.color }, { texture: tex }, [S.w, S.h]);
    this.device.queue.submit([e.finish()]);
  }
  // ---- targets: the screen (our texture of the canvas's size) or a render target ------------------------------------
  _screenTarget() {
    const w = this.domElement.width, h = this.domElement.height;
    let S = this._screen;
    if (!S || S.w !== w || S.h !== h) {
      if (S) { S.color.destroy(); S.depth.destroy(); }
      const d = this.device;
      S = this._screen = { w, h, flip: false, samples: 1, format: this.format, depthFormat: 'depth24plus',
        color: d.createTexture({ size: [w, h], format: this.format, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC | GPUTextureUsage.TEXTURE_BINDING }),
        depth: d.createTexture({ size: [w, h], format: 'depth24plus', usage: GPUTextureUsage.RENDER_ATTACHMENT }) };
      S.colorView = S.color.createView(); S.depthView = S.depth.createView();
    }
    return S;
  }
  _rtTarget(rt) {
    let R = this.C.rt.get(rt);
    const ms = rt.samples > 0 ? 4 : 1, dt = rt.depthTexture || null;
    if (R && (R.w !== rt.width || R.h !== rt.height || R.samples !== ms || R.dt !== dt)) { this._rtFree(R); R = null; }
    if (!R) {
      const d = this.device, w = rt.width, h = rt.height;
      R = { w, h, flip: true, samples: ms, format: 'rgba8unorm', depthFormat: rt.depthBuffer || dt ? 'depth24plus' : null, dt, gen: this._gen };
      R.color = d.createTexture({ size: [w, h], format: 'rgba8unorm', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_SRC });
      R.colorView = R.color.createView();
      if (ms > 1) { R.msColor = d.createTexture({ size: [w, h], format: 'rgba8unorm', sampleCount: ms, usage: GPUTextureUsage.RENDER_ATTACHMENT }); R.msView = R.msColor.createView(); }
      if (R.depthFormat) {
        R.depth = d.createTexture({ size: [w, h], format: 'depth24plus', sampleCount: ms, usage: GPUTextureUsage.RENDER_ATTACHMENT | (dt ? GPUTextureUsage.TEXTURE_BINDING : 0) });
        R.depthView = R.depth.createView();
      }
      this.C.rt.set(rt, R);
      this.C.tex.set(rt.texture, { view: R.colorView, rt: R, id: ++this._ver, gen: this._gen });
      if (dt) this.C.tex.set(dt, { view: R.depthView, depth: true, ms: ms > 1, rt: R, id: ++this._ver, gen: this._gen });
      if (!rt._gpuHooked) { rt._gpuHooked = true; rt.addEventListener('dispose', () => { const X = this.C.rt.get(rt); if (X) { this._rtFree(X); this.C.rt.delete(rt); } }); }
    }
    return R;
  }
  _rtFree(R) { R.color.destroy(); if (R.msColor) R.msColor.destroy(); if (R.depth) R.depth.destroy(); }
  _target() { return this._rt ? this._rtTarget(this._rt) : this._screenTarget(); }
  // ---- fixed programs: clearing a scissored part, the depth-only pass (scene.overrideMaterial), making mipmaps -------
  _setupFixed() {
    const d = this.device;
    this._clearMod = d.createShaderModule({ code: `
struct CU { c: vec4<f32> };
@group(0) @binding(0) var<uniform> u: CU;
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4<f32> {
  let p = array<vec2<f32>, 3>(vec2<f32>(-1.0, -1.0), vec2<f32>(3.0, -1.0), vec2<f32>(-1.0, 3.0));
  return vec4<f32>(p[i], 1.0, 1.0);
}
@fragment fn fs() -> @location(0) vec4<f32> { return u.c; }` });
    this._clearBGL = d.createBindGroupLayout({ entries: [{ binding: 0, visibility: GPUShaderStage.FRAGMENT, buffer: { type: 'uniform', hasDynamicOffset: true } }] });
    this._camBGL = d.createBindGroupLayout({ entries: [
      { binding: 0, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: { type: 'uniform', hasDynamicOffset: true } },
      { binding: 1, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: { type: 'uniform', hasDynamicOffset: true } }] });
    this._depthMods = {};
    this._mipMod = d.createShaderModule({ code: `
@group(0) @binding(0) var t: texture_2d<f32>;
@group(0) @binding(1) var s: sampler;
struct VO { @builtin(position) p: vec4<f32>, @location(0) uv: vec2<f32> };
@vertex fn vs(@builtin(vertex_index) i: u32) -> VO {
  let p = array<vec2<f32>, 3>(vec2<f32>(-1.0, -1.0), vec2<f32>(3.0, -1.0), vec2<f32>(-1.0, 3.0));
  var o: VO; o.p = vec4<f32>(p[i], 0.0, 1.0); o.uv = vec2<f32>(p[i].x * 0.5 + 0.5, 0.5 - p[i].y * 0.5); return o;
}
@fragment fn fs(i: VO) -> @location(0) vec4<f32> { return textureSampleLevel(t, s, i.uv, 0.0); }` });
    this._mipPipes = {};
    this._mipSamp = d.createSampler({ minFilter: 'linear', magFilter: 'linear' });
    this._dummy = {};
    const z = d.createBuffer({ size: 16, usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST });
    d.queue.writeBuffer(z, 0, new Float32Array([0, 0, 0, 1]));
    this._zeroBuf = z;
  }
  _dummyTex(kind) {   // what an empty sampler2D reads: WebGL's unbound texture, black
    if (this._dummy[kind]) return this._dummy[kind];
    const d = this.device;
    let t;
    if (kind === 'color') { t = d.createTexture({ size: [1, 1], format: 'rgba8unorm', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST }); d.queue.writeTexture({ texture: t }, new Uint8Array([0, 0, 0, 255]), { bytesPerRow: 4 }, [1, 1]); }
    else t = d.createTexture({ size: [1, 1], format: 'depth24plus', sampleCount: kind === 'depthms' ? 4 : 1, usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.RENDER_ATTACHMENT });
    return (this._dummy[kind] = { view: t.createView(), id: ++this._ver });
  }
  _depthProgram(inst) {   // scene.overrideMaterial (the sun's shadow map): positions only, the plain transform, no fragment
    const k = inst ? 1 : 0;
    if (this._depthMods[k]) return this._depthMods[k];
    const code = `
struct CamU { viewMatrix: mat4x4<f32>, projectionMatrix: mat4x4<f32>, cameraPosition: vec3<f32>, isOrthographic: u32, flipY: f32, fbH: f32 };
struct ObjU { modelMatrix: mat4x4<f32>, modelViewMatrix: mat4x4<f32>, normalMatrix: mat3x3<f32> };
@group(0) @binding(0) var<uniform> C: CamU;
@group(0) @binding(1) var<uniform> O: ObjU;
@vertex fn vs(@location(0) p: vec3<f32>${inst ? ', @location(1) m0: vec4<f32>, @location(2) m1: vec4<f32>, @location(3) m2: vec4<f32>, @location(4) m3: vec4<f32>' : ''}) -> @builtin(position) vec4<f32> {
  var q = C.projectionMatrix * O.modelViewMatrix * ${inst ? 'mat4x4<f32>(m0, m1, m2, m3) * ' : ''}vec4<f32>(p, 1.0);
  q.z = (q.z + q.w) * 0.5; q.y = q.y * C.flipY; return q;
}`;
    const mod = this.device.createShaderModule({ code });
    const P = { id: 'depth' + k, depthOnly: true, mod, attributes: [{ name: 'position', type: 'vec3', loc: 0 }].concat(inst ? [{ name: 'instanceMatrix', type: 'mat4', loc: 1 }] : []), textures: [], uniforms: [], size: 16,
      layout: this.device.createPipelineLayout({ bindGroupLayouts: [this._camBGL] }), useNormal: false };
    return (this._depthMods[k] = P);
  }
  // ---- a material's program: translated once per shader, defines and kind of object ---------------------------------
  _program(mat, inst) {
    // per material: its sampler uniforms (the only ones that can hold a depth texture) and its programs, until it changes
    let G = mat._gpu;
    if (!G || G.v !== mat.version || G.gen !== this._gen) {
      const U = mat.uniforms || {}, tx = [];
      for (const n in U) { const v = U[n].value; if (v === null || (v && v.isTexture)) tx.push(n); }
      G = mat._gpu = { v: mat.version, gen: this._gen, tx, progs: {}, key: mat.vertexShader + '\u0001' + mat.fragmentShader + '\u0001' + JSON.stringify(mat.defines || {}) };
    }
    const U = mat.uniforms || {};
    let dkey = inst ? '1' : '0';
    for (const n of G.tx) { const v = U[n].value; if (v && v.isDepthTexture) { const T = this.C.tex.get(v); dkey += n + (T && T.ms ? 'M' : 'D'); } }
    let P = G.progs[dkey];
    if (P) return P;
    const depth = {};
    for (const n of G.tx) { const v = U[n].value; if (v && v.isDepthTexture) { const T = this.C.tex.get(v); depth[n] = !!(T && T.ms); } }
    const key = G.key + '\u0001' + dkey;
    P = this.C.prog.get(key);
    if (P) return (G.progs[dkey] = P);
    let t;
    try { t = glslToWgsl({ vertex: mat.vertexShader, fragment: mat.fragmentShader, defines: mat.defines, instancing: inst, depth, derivatives: this.derivOK }); }
    catch (e) { this._fail('translate: ' + e.message); throw e; }
    const d = this.device;
    const entries = [{ binding: 0, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: { type: 'uniform', hasDynamicOffset: true } }];
    t.textures.forEach((x, i) => {
      entries.push({ binding: 1 + i * 2, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, texture: x.depth ? { sampleType: 'depth', multisampled: x.ms } : { sampleType: 'float' } });
      entries.push({ binding: 2 + i * 2, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } });
    });
    const bgl = d.createBindGroupLayout({ entries });
    P = { id: this.C.prog.size + 1, mod: d.createShaderModule({ code: t.code }), code: t.code, uniforms: t.uniforms, size: t.size, textures: t.textures, attributes: t.attributes,
      bgl, layout: d.createPipelineLayout({ bindGroupLayouts: [bgl, this._camBGL] }), useNormal: /O\.normalMatrix/.test(t.code) };
    P.mod.getCompilationInfo().then(info => { const e = info.messages.filter(m => m.type === 'error'); if (e.length) this._fail('wgsl: ' + e[0].message + ' @' + e[0].lineNum); });
    this.C.prog.set(key, P);
    G.progs[dkey] = P;
    return P;
  }
  // ---- buffers -------------------------------------------------------------------------------------------------------
  _attrBuf(a, usage) {
    let B = this.C.buf.get(a);
    const arr = a.array;
    if (!B || B.size < arr.byteLength) {
      if (B) B.buf.destroy();
      const size = Math.max(16, Math.ceil(arr.byteLength / 4) * 4);
      B = { buf: this.device.createBuffer({ size, usage: usage | GPUBufferUsage.COPY_DST }), size, ver: -1, arr: null };
      this.C.buf.set(a, B);
    }
    if (B.ver !== a.version || B.arr !== arr) {
      B.ver = a.version; B.arr = arr;
      const n = arr.byteLength, pad = n % 4;
      if (pad) { const c = new Uint8Array(n + 4 - pad); c.set(new Uint8Array(arr.buffer, arr.byteOffset, n)); this.device.queue.writeBuffer(B.buf, 0, c); }
      else this.device.queue.writeBuffer(B.buf, 0, arr.buffer, arr.byteOffset, n);
    }
    return B.buf;
  }
  // ---- textures --------------------------------------------------------------------------------------------------------
  _texView(tex, kind) {
    if (!tex) return this._dummyTex(kind);
    let T = this.C.tex.get(tex);
    if (T && T.rt) {
      if (T.gen !== this._gen || T.rt.gen !== this._gen) return this._dummyTex(kind);
      if (kind === 'color' && T.depth) return this._dummyTex(kind);
      return T;
    }
    if (tex.isRenderTargetTexture || tex.isDepthTexture) return this._dummyTex(kind);
    const img = tex.image;
    const okImg = img && (img.width > 0 || img.videoWidth > 0) && (!(img instanceof HTMLImageElement) || img.complete);
    if (!okImg || tex.version === 0) return this._dummyTex(kind);
    if (!T || T.ver !== tex.version || T.gen !== this._gen) {
      const w = img.width || img.videoWidth, h = img.height || img.videoHeight;
      const mips = tex.generateMipmaps && tex.minFilter !== THREE.NearestFilter && tex.minFilter !== THREE.LinearFilter ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1;
      if (!T || T.w !== w || T.h !== h || T.mips !== mips || T.gen !== this._gen) {
        if (T && T.tex) T.tex.destroy();
        T = { tex: this.device.createTexture({ size: [w, h], format: 'rgba8unorm', mipLevelCount: mips, usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT }), w, h, mips, gen: this._gen };
        T.view = T.tex.createView();
        if (!tex._gpuHooked) { tex._gpuHooked = true; tex.addEventListener('dispose', () => { const X = this.C.tex.get(tex); if (X && X.tex) X.tex.destroy(); this.C.tex.delete(tex); }); }
      }
      T.id = ++this._ver; T.ver = tex.version;
      this.device.queue.copyExternalImageToTexture({ source: img, flipY: !!tex.flipY }, { texture: T.tex, premultipliedAlpha: !!tex.premultiplyAlpha }, [w, h]);
      if (mips > 1) this._mipmaps(T);
      this.C.tex.set(tex, T);
    }
    return T;
  }
  _mipmaps(T) {
    const d = this.device;
    const pipe = this._mipPipes.rgba8unorm || (this._mipPipes.rgba8unorm = d.createRenderPipeline({ layout: 'auto', vertex: { module: this._mipMod, entryPoint: 'vs' },
      fragment: { module: this._mipMod, entryPoint: 'fs', targets: [{ format: 'rgba8unorm' }] }, primitive: { topology: 'triangle-list' } }));
    const e = d.createCommandEncoder();
    for (let l = 1; l < T.mips; l++) {
      const bg = d.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: T.tex.createView({ baseMipLevel: l - 1, mipLevelCount: 1 }) }, { binding: 1, resource: this._mipSamp }] });
      const p = e.beginRenderPass({ colorAttachments: [{ view: T.tex.createView({ baseMipLevel: l, mipLevelCount: 1 }), loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 0] }] });
      p.setPipeline(pipe); p.setBindGroup(0, bg); p.draw(3); p.end();
    }
    d.queue.submit([e.finish()]);
  }
  _sampler(tex) {
    const F = f => (f === THREE.NearestFilter || f === THREE.NearestMipmapNearestFilter || f === THREE.NearestMipmapLinearFilter) ? 'nearest' : 'linear';
    const W = w => w === THREE.RepeatWrapping ? 'repeat' : w === THREE.MirroredRepeatWrapping ? 'mirror-repeat' : 'clamp-to-edge';
    const mm = tex ? (tex.minFilter === THREE.NearestMipmapNearestFilter || tex.minFilter === THREE.LinearMipmapNearestFilter ? 'nearest' : 'linear') : 'nearest';
    const mag = tex ? F(tex.magFilter) : 'nearest', min = tex ? F(tex.minFilter) : 'nearest';
    const an = tex && mag === 'linear' && min === 'linear' && mm === 'linear' ? Math.max(1, Math.min(16, tex.anisotropy || 1)) : 1;
    const key = [mag, min, mm, tex ? W(tex.wrapS) : 'c', tex ? W(tex.wrapT) : 'c', an].join();
    let s = this.C.samp.get(key);
    if (!s) {
      s = this.device.createSampler({ magFilter: mag, minFilter: min, mipmapFilter: mm, addressModeU: tex ? W(tex.wrapS) : 'clamp-to-edge', addressModeV: tex ? W(tex.wrapT) : 'clamp-to-edge', maxAnisotropy: an });
      s._id = ++this._ver;
      this.C.samp.set(key, s);
    }
    return s;
  }
  // ---- the uniform ring: every block a draw reads this call, written once before the call is sent --------------------
  _alloc(bytes) {
    const o = this._off;
    this._off = o + Math.ceil(bytes / 256) * 256;
    if (this._off > this._stage.byteLength) {
      const n = new ArrayBuffer(Math.max(this._off * 2, 65536));
      new Uint8Array(n).set(new Uint8Array(this._stage));
      this._stage = n; this._f32 = new Float32Array(n); this._i32 = new Int32Array(n);
    }
    return o;
  }
  _ringFor(bytes) {
    if (this._ring && this._ringSize >= bytes) return;
    if (this._ring) this._ring.destroy();
    this._ringSize = Math.max(bytes, (this._ringSize || 0) * 2, 262144);
    this._ring = this.device.createBuffer({ size: this._ringSize, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    this._ringGen = (this._ringGen || 0) + 1;
    this._camBG = this.device.createBindGroup({ layout: this._camBGL, entries: [{ binding: 0, resource: { buffer: this._ring, size: 256 } }, { binding: 1, resource: { buffer: this._ring, size: 256 } }] });
    this._depthBG = null; this._clearBG = null;
  }
  _put(off, type, v) {   // one uniform's value into the block, as WGSL lays it out
    const f = this._f32, b = off >> 2;
    if (v === null || v === undefined) return;
    switch (type) {
      case 'float': f[b] = +v; return;
      case 'int': this._i32[b] = v | 0; return;
      case 'bool': this._i32[b] = v ? 1 : 0; return;
      case 'vec2': if (v.isVector2) { f[b] = v.x; f[b + 1] = v.y; } else { f[b] = v[0]; f[b + 1] = v[1]; } return;
      case 'vec3': if (v.isColor) { f[b] = v.r; f[b + 1] = v.g; f[b + 2] = v.b; } else if (v.isVector3) { f[b] = v.x; f[b + 1] = v.y; f[b + 2] = v.z; } else { f[b] = v[0]; f[b + 1] = v[1]; f[b + 2] = v[2]; } return;
      case 'vec4': if (v.isVector4 || v.isQuaternion) { f[b] = v.x; f[b + 1] = v.y; f[b + 2] = v.z; f[b + 3] = v.w; } else { f[b] = v[0]; f[b + 1] = v[1]; f[b + 2] = v[2]; f[b + 3] = v[3]; } return;
      case 'mat3': { const e = v.elements; f[b] = e[0]; f[b + 1] = e[1]; f[b + 2] = e[2]; f[b + 4] = e[3]; f[b + 5] = e[4]; f[b + 6] = e[5]; f[b + 8] = e[6]; f[b + 9] = e[7]; f[b + 10] = e[8]; return; }
      case 'mat4': f.set(v.elements, b); return;
    }
  }
  _matBlock(mat, P) {
    if (mat._gpuCall === this._call && mat._gpuCallP === P) return mat._gpuOff;
    const off = this._alloc(P.size), U = mat.uniforms || {};
    for (const u of P.uniforms) {
      const e = U[u.name];
      if (!e) continue;
      if (u.count) { const a = e.value || []; for (let i = 0; i < u.count && i < a.length; i++) this._put(off + u.offset + i * 16, u.type, a[i]); }
      else this._put(off + u.offset, u.type, e.value);
    }
    mat._gpuCall = this._call; mat._gpuCallP = P; mat._gpuOff = off;
    return off;
  }
  _matBG(mat, P) {
    if (mat._gpuBGCall === this._call && mat._gpuBGP === P) return mat._gpuBG;
    const U = mat.uniforms || {};
    let key = this._ringGen + '|' + P.id;
    const res = [];
    for (const t of P.textures) {
      const v = U[t.name] && U[t.name].value;
      const V = this._texView(v, t.depth ? (t.ms ? 'depthms' : 'depth') : 'color'), s = this._sampler(v && !t.depth ? v : null);
      key += '|' + V.id + ':' + s._id;
      res.push(V.view, s);
    }
    let E = this.C.bg.get(mat);
    if (!E || E.key !== key) {
      const entries = [{ binding: 0, resource: { buffer: this._ring, size: P.size } }];
      res.forEach((r, i) => entries.push({ binding: 1 + i, resource: r }));
      E = { key, bg: this.device.createBindGroup({ layout: P.bgl, entries }) };
      this.C.bg.set(mat, E);
    }
    mat._gpuBGCall = this._call; mat._gpuBGP = P; mat._gpuBG = E.bg;
    return E.bg;
  }
  // ---- pipelines -----------------------------------------------------------------------------------------------------
  _pipeline(P, mat, geo, obj, tgt, cull, vbl) {
    const blend = mat.blending === THREE.NormalBlending && !mat.transparent ? 0 : mat.blending;
    const dt = !!tgt.depthFormat && mat.depthTest, dw = !!tgt.depthFormat && mat.depthWrite && mat.depthTest;
    const key = P.id + '|' + vbl.key + '|' + blend + '|' + (dt ? mat.depthFunc : 'x') + (dw ? 'w' : '') + '|' + cull + '|' + (mat.colorWrite ? 1 : 0) + '|' + (mat.polygonOffset ? mat.polygonOffsetFactor + ',' + mat.polygonOffsetUnits : '') + '|' + tgt.format + '|' + tgt.depthFormat + '|' + tgt.samples;
    let pipe = this.C.pipe.get(key);
    if (pipe) return pipe;
    const BL = { 0: undefined,
      1: { color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha', operation: 'add' }, alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' } },
      2: { color: { srcFactor: 'src-alpha', dstFactor: 'one', operation: 'add' }, alpha: { srcFactor: 'src-alpha', dstFactor: 'one', operation: 'add' } },
      3: { color: { srcFactor: 'zero', dstFactor: 'one-minus-src', operation: 'add' }, alpha: { srcFactor: 'zero', dstFactor: 'one', operation: 'add' } },
      4: { color: { srcFactor: 'zero', dstFactor: 'src', operation: 'add' }, alpha: { srcFactor: 'zero', dstFactor: 'src-alpha', operation: 'add' } } };
    const DF = ['never', 'always', 'less', 'less-equal', 'equal', 'greater-equal', 'greater', 'not-equal'];
    const desc = {
      layout: P.layout,
      vertex: { module: P.mod, entryPoint: 'vs', buffers: vbl.layouts },
      primitive: { topology: 'triangle-list', cullMode: cull === 'n' ? 'none' : cull === 'b' ? 'back' : 'front', frontFace: 'ccw' },
      multisample: { count: tgt.samples },
    };
    if (!P.depthOnly || tgt.format) desc.fragment = { module: P.mod, entryPoint: 'fs', targets: [{ format: tgt.format, blend: P.depthOnly ? undefined : BL[blend], writeMask: mat.colorWrite && !P.depthOnly ? GPUColorWrite.ALL : 0 }] };
    if (P.depthOnly) {   // positions only: a fragment stage that writes nothing, where the target has a colour
      if (desc.fragment) { desc.fragment.module = this._nullFrag(); desc.fragment.entryPoint = 'fs'; }
    }
    if (tgt.depthFormat) {
      desc.depthStencil = { format: tgt.depthFormat, depthWriteEnabled: dw, depthCompare: dt ? DF[mat.depthFunc] || 'less-equal' : 'always' };
      if (mat.polygonOffset) { desc.depthStencil.depthBias = Math.round(mat.polygonOffsetUnits); desc.depthStencil.depthBiasSlopeScale = mat.polygonOffsetFactor; }
    }
    pipe = this.device.createRenderPipeline(desc);
    this.C.pipe.set(key, pipe);
    return pipe;
  }
  _nullFrag() { return this._nullMod || (this._nullMod = this.device.createShaderModule({ code: '@fragment fn fs() -> @location(0) vec4<f32> { return vec4<f32>(0.0); }' })); }
  _vertexLayout(P, geo, obj) {   // which buffers feed which attributes; a missing one reads (0, 0, 0, 1), as in WebGL
    const cache = geo._gpuVL || (geo._gpuVL = {});
    let V = cache[P.id];
    if (V) {   // the same attributes as last time: only their buffers are brought up to date
      let same = V.gen === this._gen;
      for (let i = 0; same && i < V.src.length; i++) { const a = P.attributes[i]; if (V.src[i] !== (a.name === 'instanceMatrix' ? obj.instanceMatrix : geo.attributes[a.name]) || (V.src[i] && V.src[i].array !== V.arr[i])) same = false; }
      if (same) { for (let i = 0; i < V.src.length; i++) V.bufs[i] = V.src[i] ? this._attrBuf(V.src[i], GPUBufferUsage.VERTEX) : this._zeroBuf; return V; }
    }
    const L = [], bufs = [], src = [], arr = [];
    let key = '';
    for (const a of P.attributes) {
      const attr = a.name === 'instanceMatrix' ? obj.instanceMatrix : geo.attributes[a.name];
      const ok = attr && !attr.isInterleavedBufferAttribute;
      src.push(ok ? attr : null); arr.push(ok ? attr.array : null);
      if (a.type === 'mat4') {
        L.push({ arrayStride: 64, stepMode: 'instance', attributes: [0, 1, 2, 3].map(k => ({ shaderLocation: a.loc + k, offset: k * 16, format: 'float32x4' })) });
        bufs.push(ok ? this._attrBuf(attr, GPUBufferUsage.VERTEX) : this._zeroBuf); key += 'M';
        continue;
      }
      if (!ok) { L.push({ arrayStride: 0, stepMode: 'vertex', attributes: [{ shaderLocation: a.loc, offset: 0, format: 'float32x4' }] }); bufs.push(this._zeroBuf); key += 'z'; continue; }
      const n = attr.itemSize, inst = !!attr.isInstancedBufferAttribute;
      if (!(attr.array instanceof Float32Array)) throw new Error('webgpu: attribute ' + a.name + ' is not Float32');
      L.push({ arrayStride: n * 4, stepMode: inst ? 'instance' : 'vertex', attributes: [{ shaderLocation: a.loc, offset: 0, format: n === 1 ? 'float32' : 'float32x' + n }] });
      bufs.push(this._attrBuf(attr, GPUBufferUsage.VERTEX));
      key += (inst ? 'i' : 'v') + n;
    }
    return (cache[P.id] = { layouts: L, bufs, key, src, arr, gen: this._gen });
  }
  // ---- one draw call's list, as WebGLRenderer makes it ---------------------------------------------------------------
  _item(o, g, m, go, z) {
    const it = this._pool[this._np] || (this._pool[this._np] = {});
    this._np++;
    it.o = o; it.g = g; it.m = m; it.go = go; it.z = z; it.ro = o.renderOrder; it.id = o.id;
    (m.transparent ? this._transp : this._opaque).push(it);
  }
  _project(o, cam, go) {
    if (o.visible === false) return;
    if (o.layers.test(cam.layers)) {
      if (o.isGroup) go = o.renderOrder;
      else if (o.isMesh && (!o.frustumCulled || (o.intersectsFrustum ? o.intersectsFrustum(this._frustum) : this._frustum.intersectsObject(o)))) {
        const g = o.geometry, m = o.material;
        let z = 0;
        if (this.sortObjects) {
          if (o.boundingSphere !== undefined) { if (o.boundingSphere === null) o.computeBoundingSphere(); this._v4.copy(o.boundingSphere.center); }
          else { if (g.boundingSphere === null) g.computeBoundingSphere(); this._v4.copy(g.boundingSphere.center); }
          z = this._v4.applyMatrix4(o.matrixWorld).applyMatrix4(this._proj).z;
        }
        if (Array.isArray(m)) { for (const gr of g.groups) { const mm = m[gr.materialIndex]; if (mm && mm.visible) this._item(o, g, mm, go, z, gr); } }
        else if (m.visible) this._item(o, g, m, go, z);
      }
    }
    const ch = o.children;
    for (let i = 0; i < ch.length; i++) this._project(ch[i], cam, go);
  }
  // ---- render ------------------------------------------------------------------------------------------------------
  render(scene, cam) {
    if (!this.ready) return;
    if (scene.matrixWorldAutoUpdate === true) scene.updateMatrixWorld();
    if (cam.parent === null && cam.matrixWorldAutoUpdate === true) cam.updateMatrixWorld();
    if (scene.onBeforeRender) scene.onBeforeRender(this, scene, cam, this._rt);
    this._proj.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    this._frustum.setFromProjectionMatrix(this._proj);
    this._opaque.length = 0; this._transp.length = 0; this._np = 0;
    this._project(scene, cam, 0);
    if (this.sortObjects) {
      this._opaque.sort((a, b) => a.go !== b.go ? a.go - b.go : a.ro !== b.ro ? a.ro - b.ro : a.m.id !== b.m.id ? a.m.id - b.m.id : a.z !== b.z ? a.z - b.z : a.id - b.id);
      this._transp.sort((a, b) => a.go !== b.go ? a.go - b.go : a.ro !== b.ro ? a.ro - b.ro : a.z !== b.z ? b.z - a.z : a.id - b.id);
    }
    this.info.render.frame++;
    if (this.info.autoReset) this.info.reset();
    const over = scene.isScene ? scene.overrideMaterial : null;
    this._submit(tgt => {
      const out = [];
      if (this.autoClear) out.push({ color: this.autoClearColor, depth: this.autoClearDepth, rgba: this._clearRGBA(), sc: this._cur.scOn ? this._cur.sc.clone() : null });
      return out;
    }, (pass, tgt) => {
      const camOff = this._camBlock(cam, tgt);
      for (const list of [this._opaque, this._transp]) for (const it of list) this._draw(pass, tgt, it, over, cam, camOff);
    });
  }
  // one pass on the current target: the clears it owes, then what draw() puts in it; sent at once
  _submit(clears, draw) {
    const tgt = this._target();
    this._call = (this._call || 0) + 1;
    this._off = 0;
    if (!this._stage) { this._stage = new ArrayBuffer(65536); this._f32 = new Float32Array(this._stage); this._i32 = new Int32Array(this._stage); }
    const all = (this._pending.get(this._rt) || []).concat(clears(tgt));
    this._pending.delete(this._rt);
    // a clear of the whole target becomes the pass's load op; a clear of a part (scissor) is a quad drawn first
    let lc = null, ld = false;
    const quads = [];
    for (const c of all) {
      const full = !c.sc || (c.sc.x <= 0 && c.sc.y <= 0 && c.sc.x + c.sc.z >= tgt.w && c.sc.y + c.sc.w >= tgt.h);
      if (full && !quads.length) { if (c.color) lc = c.rgba; if (c.depth) ld = true; }
      else quads.push(c);
    }
    const enc = this.device.createCommandEncoder();
    const ca = { view: tgt.samples > 1 ? tgt.msView : tgt.colorView, resolveTarget: tgt.samples > 1 ? tgt.colorView : undefined, loadOp: lc ? 'clear' : 'load', storeOp: 'store', clearValue: lc || [0, 0, 0, 1] };
    const desc = { colorAttachments: [ca] };
    if (tgt.depthFormat) desc.depthStencilAttachment = { view: tgt.depthView, depthLoadOp: ld ? 'clear' : 'load', depthStoreOp: 'store', depthClearValue: 1 };
    // the pass needs its uniforms first: reserve the clears' and the draws' blocks while encoding, then write and send
    const pass = enc.beginRenderPass(desc);
    this._passVP(pass, tgt);
    this._ringFor(1);   // a ring and its bind groups exist before anything binds them
    const ring0 = this._ringGen;
    const pending = [];
    this._encoding = { pending };
    for (const q of quads) this._clearQuad(pass, tgt, q);
    draw(pass, tgt);
    pass.end();
    this._encoding = null;
    if (this._off > this._ringSize || this._ringGen !== ring0) {
      // the ring grew while encoding: this pass's bind groups point at the old one, so it is encoded again
      this._ringFor(this._off);
      this._pending.set(this._rt, all);
      this._submitAgain = (this._submitAgain || 0) + 1;
      if (this._submitAgain < 3) return this._submit(() => [], draw);
    }
    this._submitAgain = 0;
    if (this._off) this.device.queue.writeBuffer(this._ring, 0, this._stage, 0, this._off);
    this.device.queue.submit([enc.finish()]);
    if (!this._rt) this._markScreen();
  }
  _markScreen() {
    this._dirty = true;
    if (!this._queued) { this._queued = true; queueMicrotask(() => { this._queued = false; this.present(true); }); }
  }
  _flushClears(k) {
    if (!this.ready || !(this._pending.get(k) || []).length) return;
    const keep = this._rt;
    this._rt = k;
    this._submit(() => [], () => {});
    this._rt = keep;
  }
  _passVP(pass, tgt) {
    const v = this._cur.vp, s = this._cur.sc;
    const vy = tgt.flip ? v.y : tgt.h - v.y - v.w;
    pass.setViewport(v.x, vy, Math.max(0, v.z), Math.max(0, v.w), 0, 1);
    if (this._cur.scOn) {
      let x0 = Math.max(0, Math.min(tgt.w, s.x)), x1 = Math.max(0, Math.min(tgt.w, s.x + s.z));
      let y0 = tgt.flip ? s.y : tgt.h - s.y - s.w, y1 = y0 + s.w;
      y0 = Math.max(0, Math.min(tgt.h, y0)); y1 = Math.max(0, Math.min(tgt.h, y1));
      pass.setScissorRect(x0, y0, x1 - x0, y1 - y0);
    } else pass.setScissorRect(0, 0, tgt.w, tgt.h);
  }
  _clearQuad(pass, tgt, c) {
    if (!c.color && !(c.depth && tgt.depthFormat)) return;
    const key = 'clear|' + tgt.format + '|' + tgt.depthFormat + '|' + tgt.samples + '|' + (c.color ? 1 : 0) + (c.depth ? 1 : 0);
    let pipe = this.C.pipe.get(key);
    if (!pipe) {
      const desc = { layout: this.device.createPipelineLayout({ bindGroupLayouts: [this._clearBGL] }), vertex: { module: this._clearMod, entryPoint: 'vs' },
        fragment: { module: this._clearMod, entryPoint: 'fs', targets: [{ format: tgt.format, writeMask: c.color ? GPUColorWrite.ALL : 0 }] }, primitive: { topology: 'triangle-list' }, multisample: { count: tgt.samples } };
      if (tgt.depthFormat) desc.depthStencil = { format: tgt.depthFormat, depthWriteEnabled: !!c.depth, depthCompare: 'always' };
      pipe = this.device.createRenderPipeline(desc);
      this.C.pipe.set(key, pipe);
    }
    const off = this._alloc(16);
    this._f32.set(c.rgba, off >> 2);
    if (!this._clearBG) this._clearBG = this.device.createBindGroup({ layout: this._clearBGL, entries: [{ binding: 0, resource: { buffer: this._ring, size: 16 } }] });
    pass.setViewport(0, 0, tgt.w, tgt.h, 0, 1);   // a clear keeps to the scissor, never to the viewport
    if (c.sc) {
      const s = c.sc;
      const y0 = tgt.flip ? s.y : tgt.h - s.y - s.w;
      const x0 = Math.max(0, Math.min(tgt.w, s.x)), x1 = Math.max(0, Math.min(tgt.w, s.x + s.z)), ya = Math.max(0, Math.min(tgt.h, y0)), yb = Math.max(0, Math.min(tgt.h, y0 + s.w));
      pass.setScissorRect(x0, ya, x1 - x0, yb - ya);
    } else pass.setScissorRect(0, 0, tgt.w, tgt.h);
    pass.setPipeline(pipe);
    pass.setBindGroup(0, this._clearBG, [off]);
    pass.draw(3);
    this._passVP(pass, tgt);
  }
  _camBlock(cam, tgt) {
    const off = this._alloc(160), f = this._f32, b = off >> 2;
    f.set(cam.matrixWorldInverse.elements, b);
    f.set(cam.projectionMatrix.elements, b + 16);
    this._cp.setFromMatrixPosition(cam.matrixWorld);
    f[b + 32] = this._cp.x; f[b + 33] = this._cp.y; f[b + 34] = this._cp.z; this._i32[b + 35] = cam.isOrthographicCamera ? 1 : 0;
    f[b + 36] = tgt.flip ? -1 : 1; f[b + 37] = tgt.h;
    return off;
  }
  _draw(pass, tgt, it, over, cam, camOff) {
    const o = it.o, g = it.g, mat0 = it.m, mat = over || mat0;
    let count, start = 0, inst = 1;
    const idx = g.index, pos = g.attributes.position;
    if (!pos) return;
    const dr = g.drawRange, n = idx ? idx.count : pos.count;
    start = Math.max(0, dr.start); count = Math.min(n, dr.start + dr.count) - start;
    if (count <= 0) return;
    const isInst = !!o.isInstancedMesh;
    if (isInst) inst = o.count;
    else if (g.isInstancedBufferGeometry) { inst = g.instanceCount; for (const k in g.attributes) { const a = g.attributes[k]; if (a.isInstancedBufferAttribute) inst = Math.min(inst, Math.floor(a.count * (a.meshPerAttribute || 1))); } }
    if (!(inst > 0)) return;
    if (o.onBeforeRender) o.onBeforeRender(this, null, cam, g, mat0, null);
    const P = over ? this._depthProgram(isInst) : (mat.isShaderMaterial ? this._program(mat, isInst) : null);
    if (!P) return;
    const vbl = this._vertexLayout(P, g, o);
    const mirror = o.matrixWorld.determinant() < 0;
    let cull = mat.side === THREE.DoubleSide ? 'n' : mat.side === THREE.BackSide ? 'f' : 'b';
    if (cull !== 'n' && (mirror !== !!tgt.flip)) cull = cull === 'b' ? 'f' : 'b';
    const pipe = this._pipeline(P, over ? { blending: 0, transparent: false, depthTest: true, depthWrite: true, depthFunc: 3, colorWrite: false, side: THREE.DoubleSide, polygonOffset: false } : mat, g, o, tgt, cull, vbl);
    // the object's block
    const oo = this._alloc(176), f = this._f32, b = oo >> 2;
    f.set(o.matrixWorld.elements, b);
    this._m4.multiplyMatrices(cam.matrixWorldInverse, o.matrixWorld);
    f.set(this._m4.elements, b + 16);
    if (P.useNormal) { const e = this._n3.getNormalMatrix(this._m4).elements; f[b + 32] = e[0]; f[b + 33] = e[1]; f[b + 34] = e[2]; f[b + 36] = e[3]; f[b + 37] = e[4]; f[b + 38] = e[5]; f[b + 40] = e[6]; f[b + 41] = e[7]; f[b + 42] = e[8]; }
    pass.setPipeline(pipe);
    if (P.depthOnly) {
      if (!this._depthBG) this._depthBG = this.device.createBindGroup({ layout: this._camBGL, entries: [{ binding: 0, resource: { buffer: this._ring, size: 256 } }, { binding: 1, resource: { buffer: this._ring, size: 256 } }] });
      pass.setBindGroup(0, this._depthBG, [camOff, oo]);
    } else {
      const mo = this._matBlock(mat, P);
      pass.setBindGroup(0, this._matBG(mat, P), [mo]);
      pass.setBindGroup(1, this._camBG, [camOff, oo]);
    }
    vbl.bufs.forEach((bf, i) => pass.setVertexBuffer(i, bf));
    if (idx) {
      pass.setIndexBuffer(this._attrBuf(idx, GPUBufferUsage.INDEX), idx.array instanceof Uint32Array ? 'uint32' : 'uint16');
      pass.drawIndexed(count, inst, start, 0, 0);
    } else pass.draw(count, inst, start, 0);
    this.info.render.calls++;
    this.info.render.triangles += (count / 3) * inst;
  }
}
window.WebGPUDraw = WebGPUDraw; window.WEBGPU_REV = WEBGPU_REV;
