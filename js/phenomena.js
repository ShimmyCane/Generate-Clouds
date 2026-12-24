/* Generate Clouds — the phenomena registry.
   Each natural sky effect (rainbow, crepuscular rays, moon, fog, ...) lives in its own file in js/phenomena/ and registers here.
   The core files (skymodel.js, shader.js, renderer.js) only know the hook points below, not the effects themselves.
   Load order in index.html: this file, then js/phenomena/*.js, then shader.js (which assembles the shader from the pieces).

   A phenomenon is an object:
   {
     id: 'rainbow', name: 'Rainbow',
     uniforms: { uBow: 'float', uBowTex: 'sampler2D', uSomething: 'vec3' },      // declared in the shader and created in the renderer for you ('vec4[48]' = an array; frame() gives a flat Float32Array)
     init: function (U, G) {},                                                  // once, when the renderer starts: textures (G = GC.GL, js/gl.js), initial values
     glsl: {                                                                    // pieces of the fragment shader, put at fixed hook points
       funcs: '...',   // functions: after the cloud and rain helpers, before precipVeil() and main()
       veil:  '...',   // inside precipVeil(), before it returns: add light to `extra` (vec3). Has rd, od, tw, tc, fog, reach, S, a
       sky:   '...',   // in main(), after the ground and air are drawn: may change `bg`. Has rd, ro, tG, tMax, mu, jit, bg
       under: '...',   // in main(), after rain/snow/bolt are added to the light under the cloud base, before the clouds are marched: may add light to `ucol` (vec3, in front of the clouds) and dim `utr`. Has rd, ro, tG, tMax, mu, jit, bg
       post:  '...',   // in main(), after clouds are composed, before exposure: may change `col`. Has rd, ro, tG, mu, jit, col (fog works here)
       forms: '...'    // before the cloud density function: may define HAS_FORMS and formD() (js/phenomena/forms.js)
     },
     prepare: function (ctx) { return state; },                                  // once per weather hour (model build): push reading lines to ctx.R, decide if/how strong
     frame: function (state, ctx, simT) { return { uBow: 0.5 }; },               // every frame: values for this effect's uniforms (names as in `uniforms`)
     blend: function (a, b, t) { return a; },                                    // optional: glide from this hour's frame values to the next hour's (js/phenomena/fog.js)
     shape: function (state, F) {},                                             // optional: change the frame's cloud layers
     presets: [ { id: 'rainbow', ... } ]                                         // Atlas scenes, appended to GC.PRESETS
   }
   ctx (from skymodel.js): R (reading lines), wx, place, ov, sp (sun position), code, Rr, pKind, showers, storm, covLow, covMid, covHigh, hz (haze, times a clean sky), lowBase (km),
   rnd (repeatable dice for the seed), clamp, pct. A new effect that needs another value adds it to ctx in skymodel.js (one line). */
(function () {
  'use strict';
  var GC = window.GC = window.GC || {};
  var P = GC.Phenomena = { list: [] };

  P.register = function (p) {
    P.list.push(p);
    if (p.presets && p.presets.length) { GC.PRESETS = GC.PRESETS || []; Array.prototype.push.apply(GC.PRESETS, p.presets); }
    return p;
  };

  // A reading line for a check: a tick or a cross, then the words for the case that holds (yes) or not (no).
  P.check = function (ok, yes, no) { return (ok ? '✅ ' : '❌ ') + (ok ? yes : no); };

  // ---- shader assembly ----
  function slot(name, only) { return P.list.filter(function (p) { return !only || only.indexOf(p.id) >= 0; }).map(function (p) { return p.glsl && p.glsl[name] ? '// --- ' + p.id + ' (' + name + ') ---\n' + p.glsl[name] : ''; }).join('\n'); }
  function decls(only) {
    var out = [];
    P.list.forEach(function (p) { if (only && only.indexOf(p.id) < 0) return; Object.keys(p.uniforms || {}).forEach(function (n) {
      var a = /^(\w+)\[(\d+)\]$/.exec(p.uniforms[n]);                 // 'vec4[48]': an array, declared as  uniform vec4 name[48];  (lightning.js)
      out.push('uniform ' + (a ? a[1] + ' ' + n + '[' + a[2] + ']' : p.uniforms[n] + ' ' + n) + ';   // ' + p.id); }); });
    return out.join('\n');
  }
  // only: the ids to put in (the light build takes just what the core shader itself calls); all of them when left out.
  P.assemble = function (src, only) {
    return src.replace('//@PH_DECL', function () { return decls(only); }).replace('//@PH_FUNCS', function () { return slot('funcs', only); })
      .replace('//@PH_VEIL', function () { return slot('veil', only); }).replace('//@PH_SKY', function () { return slot('sky', only); })
      .replace('//@PH_UNDER', function () { return slot('under', only); }).replace('//@PH_POST', function () { return slot('post', only); })
      .replace('//@PH_FORMS', function () { return slot('forms', only); });
  };

  // ---- renderer ----
  P.makeUniforms = function (U, G) {
    P.list.forEach(function (p) {
      var u = p.uniforms || {};
      Object.keys(u).forEach(function (n) {
        var t = u[n], arr = /^(vec4|vec3|float)\[(\d+)\]$/.exec(t);
        if (arr) { U[n] = { value: new Float32Array((arr[1] === 'vec4' ? 4 : arr[1] === 'vec3' ? 3 : 1) * +arr[2]) }; return; }   // array: a flat Float32Array (4 numbers a point, 3 a vector, 1 a float)
        var v = t === 'float' || t === 'int' ? 0 : t === 'vec2' ? new G.Vector2() : t === 'vec3' ? new G.Vector3() : t === 'vec4' ? new G.Vector4() : null;
        U[n] = { value: v };
      });
      if (p.init) p.init(U, G);
    });
  };
  P.apply = function (U, F) {
    var ph = F.ph || {};
    P.list.forEach(function (p) {
      var f = ph[p.id]; if (!f) return;
      Object.keys(p.uniforms || {}).forEach(function (n) {
        var t = p.uniforms[n], v = f[n]; if (v == null || t === 'sampler2D') return;
        if (/\[/.test(t)) { U[n].value.set(v); return; }
        if (t === 'float' || t === 'int') U[n].value = v; else U[n].value.set.apply(U[n].value, v);
      });
    });
  };

  // ---- model ----
  P.prepare = function (ctx) {
    var st = {};
    P.list.forEach(function (p) { if (p.prepare) st[p.id] = p.prepare(ctx); });
    return st;
  };
  // Optional p.blend(a, b, t): glide this effect's uniform values from this hour's (a) to the next hour's (b) over the hour (t 0..1).
  P.blend = function (a, b, t) {
    var out = {};
    P.list.forEach(function (p) { out[p.id] = (p.blend && a[p.id] && b[p.id]) ? p.blend(a[p.id], b[p.id], t) : a[p.id]; });
    return out;
  };
  // Optional p.shape(state, F): change the cloud layers of a frame (js/phenomena/forms.js gives a layer a shape of its own).
  P.shape = function (st, F) { P.list.forEach(function (p) { if (p.shape && st[p.id]) p.shape(st[p.id], F); }); };
  P.frame = function (st, ctx, simT) {
    var out = {};
    P.list.forEach(function (p) { if (p.frame) out[p.id] = p.frame(st[p.id], ctx, simT); });
    return out;
  };
})();
