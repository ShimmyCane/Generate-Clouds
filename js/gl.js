/* Generate Clouds — the little WebGL layer: one full-screen shader, textures, a tile target and a few vectors.
   It does only what js/renderer.js needs (it replaces three.js, 600 KB). Two things it adds: a program can be built
   without stopping the page (KHR_parallel_shader_compile), and the page can tell whether the graphics card has finished
   the last frame, so frames never queue up. */
(function () {
  'use strict';
  var GC = window.GC = window.GC || {};
  var G = GC.GL = {};

  // ---- vectors (uniform values) ----
  function V2(x, y) { this.x = x || 0; this.y = y || 0; }
  V2.prototype.set = function (x, y) { this.x = x; this.y = y; return this; };
  function V3(x, y, z) { this.x = x || 0; this.y = y || 0; this.z = z || 0; }
  V3.prototype.set = function (x, y, z) { this.x = x; this.y = y; this.z = z; return this; };
  V3.prototype.copy = function (v) { return this.set(v.x, v.y, v.z); };
  V3.prototype.crossVectors = function (a, b) { return this.set(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x); };
  function V4(x, y, z, w) { this.x = x || 0; this.y = y || 0; this.z = z || 0; this.w = w == null ? 1 : w; }
  V4.prototype.set = function (x, y, z, w) { this.x = x; this.y = y; this.z = z; this.w = w; return this; };
  G.Vector2 = V2; G.Vector3 = V3; G.Vector4 = V4;

  // ---- textures: a description now, uploaded the first time it is drawn with ----
  var texN = 0;
  function Tex(o) { this.n = ++texN; this.data = o.data || null; this.image = o.image || null; this.w = o.w || 0; this.h = o.h || 0;
    this.half = !!o.half; this.linear = !!o.linear; this.repeatS = !!o.repeatS; this.repeatT = !!o.repeatT; this.mip = !!o.mip; this.gl = null; this.id = null; }
  Tex.prototype.dispose = function () { if (this.id) this.gl.deleteTexture(this.id); this.id = null; };
  // Numbers: RGBA bytes, or half floats (opt.half). Row 0 is at texture coordinate 0.
  G.data = function (data, w, h, opt) { opt = opt || {}; return new Tex({ data: data, w: w, h: h, half: opt.half, linear: opt.linear, repeatS: opt.repeat, repeatT: opt.repeat }); };
  // A picture or a canvas: its top row is at texture coordinate 1. Smooth; opt.wrap repeats it left to right;
  // opt.mip: smaller copies for where it is seen far off or at a slant (sides must be powers of two).
  G.image = function (img, opt) { opt = opt || {}; return new Tex({ image: img, linear: true, repeatS: opt.wrap, mip: opt.mip }); };

  // ---- the context ----
  G.create = function (canvas) {
    var attrs = { alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' };
    var gl = canvas.getContext('webgl2', attrs), two = !!gl;
    if (!gl) gl = canvas.getContext('webgl', attrs);
    if (!gl) return null;
    var half = two ? null : gl.getExtension('OES_texture_half_float');
    if (!two) { gl.getExtension('OES_texture_half_float_linear'); }
    var parallel = gl.getExtension('KHR_parallel_shader_compile');
    var aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    var halfTarget = two && !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));     // can draw into half floats (the weather map)

    var quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 0, 0, 1, -1, 1, 0, -1, 1, 0, 1, 1, 1, 1, 1]), gl.STATIC_DRAW);     // x, y, u, v
    var none = G.data(new Uint8Array([0, 0, 0, 255]), 1, 1);

    function upload(t) {
      t.gl = gl; t.id = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t.id);
      var f = t.linear ? gl.LINEAR : gl.NEAREST;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, t.repeatS ? gl.REPEAT : gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, t.repeatT ? gl.REPEAT : gl.CLAMP_TO_EDGE);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, !!t.image);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, t.image ? 4 : 1);
      if (t.image) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, t.image);
      else if (t.half) gl.texImage2D(gl.TEXTURE_2D, 0, two ? gl.RGBA16F : gl.RGBA, t.w, t.h, 0, gl.RGBA, two ? gl.HALF_FLOAT : half.HALF_FLOAT_OES, t.data);
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, t.w, t.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, t.data);
      if (t.mip) {
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
      }
    }

    // The shaders are written in GLSL ES 1.0; on WebGL 2 these lines let them build as GLSL ES 3.0.
    var VS = two ? '#version 300 es\n#define attribute in\n#define varying out\nprecision highp float;\n' : 'precision highp float;\n';
    var FS = two ? '#version 300 es\n#define varying in\n#define texture2D texture\nprecision highp float;\nprecision highp int;\nprecision highp sampler2D;\n' +
      'layout(location = 0) out highp vec4 gc_colour;\n#define gl_FragColor gc_colour\n' : '';

    var api = { gl: gl, two: two, parallel: !!parallel };

    // Starts building a program and returns at once. ready() says whether finish() would have to wait.
    api.program = function (vert, frag) {
      function shader(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); return s; }
      var p = gl.createProgram();
      var v = shader(gl.VERTEX_SHADER, VS + 'attribute vec2 position;\nattribute vec2 uv;\n' + vert), f = shader(gl.FRAGMENT_SHADER, FS + frag);
      gl.bindAttribLocation(p, 0, 'position'); gl.bindAttribLocation(p, 1, 'uv');
      gl.linkProgram(p);
      var P = { handle: p, uniforms: null, failed: null };
      P.ready = function () { return !parallel || gl.isContextLost() || !!gl.getProgramParameter(p, parallel.COMPLETION_STATUS_KHR); };
      // Waits if it has to. Returns true when the program can be drawn with.
      P.finish = function () {
        if (P.uniforms) return true;
        if (P.failed) return false;
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
          P.failed = gl.getProgramInfoLog(p) || gl.getShaderInfoLog(f) || gl.getShaderInfoLog(v) || 'the graphics card would not build it';
          return false;
        }
        var n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS), list = [], unit = 0;
        for (var i = 0; i < n; i++) {
          var u = gl.getActiveUniform(p, i), name = u.name.replace(/\[0\]$/, '');
          var item = { name: name, type: u.type, array: name !== u.name, loc: gl.getUniformLocation(p, u.name) };
          if (u.type === gl.SAMPLER_2D) item.unit = unit++;
          list.push(item);
        }
        P.uniforms = list;
        return true;
      };
      return P;
    };

    // Draws the whole target with a finished program. U: { name: { value } }.
    api.draw = function (P, U) {
      gl.useProgram(P.handle);
      for (var i = 0; i < P.uniforms.length; i++) {
        var u = P.uniforms[i], v = U[u.name] ? U[u.name].value : null;
        if (u.type === gl.SAMPLER_2D) {
          var t = v || none;
          gl.activeTexture(gl.TEXTURE0 + u.unit);
          if (!t.id) upload(t); else gl.bindTexture(gl.TEXTURE_2D, t.id);
          gl.uniform1i(u.loc, u.unit);
          continue;
        }
        if (v == null) continue;
        if (u.type === gl.FLOAT) { if (u.array) gl.uniform1fv(u.loc, v); else gl.uniform1f(u.loc, v); }
        else if (u.type === gl.FLOAT_VEC2) { if (u.array) gl.uniform2fv(u.loc, v); else gl.uniform2f(u.loc, v.x, v.y); }
        else if (u.type === gl.FLOAT_VEC3) { if (u.array) gl.uniform3fv(u.loc, v); else gl.uniform3f(u.loc, v.x, v.y, v.z); }
        else if (u.type === gl.FLOAT_VEC4) { if (u.array) gl.uniform4fv(u.loc, v); else gl.uniform4f(u.loc, v.x, v.y, v.z, v.w); }
        else if (u.type === gl.INT) gl.uniform1i(u.loc, v);
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, quad);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 16, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 16, 8);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };

    // Draw on the canvas (null) or on a tile target.
    api.bind = function (target) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fbo : null);
      gl.viewport(0, 0, target ? target.w : gl.drawingBufferWidth, target ? target.h : gl.drawingBufferHeight);
    };
    // half: numbers, not colours, read back smoothly (null when the card cannot draw into them).
    api.target = function (w, h, half) {
      if (half && !halfTarget) return null;
      var t = G.data(null, w, h, half ? { half: true, linear: true } : null); gl.activeTexture(gl.TEXTURE0); upload(t);
      var fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.id, 0);
      var ok = !half || gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      if (!ok) { gl.deleteFramebuffer(fbo); t.dispose(); return null; }
      return { fbo: fbo, w: w, h: h, tex: t, dispose: function () { gl.deleteFramebuffer(fbo); t.dispose(); } };
    };
    api.read = function (w, h, buf) { gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf); };
    // The picture on the canvas now, as a texture.
    api.grab = function () {
      var t = new Tex({ linear: true }); t.gl = gl; t.id = gl.createTexture(); t.w = gl.drawingBufferWidth; t.h = gl.drawingBufferHeight;
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t.id);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.copyTexImage2D(gl.TEXTURE_2D, 0, gl.RGB, 0, 0, t.w, t.h, 0);
      return t;
    };

    // A marker after a draw: done() turns true once the graphics card has finished it.
    api.fence = function () {
      if (!two) return null;
      var s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
      return {
        done: function () {
          if (s && !gl.isContextLost() && gl.getSyncParameter(s, gl.SYNC_STATUS) !== gl.SIGNALED) return false;
          if (s) gl.deleteSync(s);
          s = null; return true;
        }
      };
    };
    return api;
  };
})();
