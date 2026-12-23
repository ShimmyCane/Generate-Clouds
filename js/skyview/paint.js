/* Generate Clouds, night sky page — the sky and the stars, on the graphics card (WebGL 1).
   The view is stereographic: the centre of the screen is where you look, and wide views stay natural.
   One full-screen pass colours the sky (night, the Milky Way, town glow, moonlight, day and twilight from the
   cloud page's air model, the ground); the stars are then added as points. Names and lines: js/skyview/overlay.js. */
(function () {
  'use strict';
  var GC = window.GC = window.GC || {};
  var A = GC.Astro;
  var P = GC.SkyPaint = {};
  var gl, back, pts, quad, starBuf, nStars, dome, domeKey = '';
  var DW = 24, DH = 32, HAZE = 1.2;

  var BACK_V = 'attribute vec2 p; varying vec2 v; void main() { v = p; gl_Position = vec4(p, 0.0, 1.0); }';
  function backF() {
    return ['precision highp float; varying vec2 v;',
      'uniform vec2 uHalf; uniform mat3 uCam; uniform mat3 uEq; uniform sampler2D uDome; uniform vec2 uSunXY;',
      'uniform float uDay; uniform float uMilky; uniform float uTown; uniform vec3 uMoon; uniform float uMoonLight; uniform float uSee;',
      GC.MilkyWay.GLSL,
      'void main() {',
      '  vec2 s = v * uHalf; float r2 = dot(s, s);',
      '  vec3 d = uCam * (vec3(2.0 * s, 1.0 - r2) / (1.0 + r2));',          // the direction: east, north, up
      '  float alt = asin(clamp(d.z, -1.0, 1.0)); float h = clamp(d.z, 0.0, 1.0);',
      '  vec3 night = mix(vec3(0.030, 0.042, 0.075), vec3(0.007, 0.011, 0.028), sqrt(h));',
      '  night += uTown * (vec3(0.150, 0.110, 0.078) * exp(-h * 4.5) + vec3(0.022, 0.020, 0.022));',
      '  night += uMoonLight * (vec3(0.040, 0.055, 0.095) + vec3(0.32, 0.36, 0.46) * pow(clamp(dot(d, uMoon), 0.0, 1.0), 60.0));',
      '  if (uMilky > 0.0 && d.z > -0.05) {',
      '    vec3 e = uEq * d; float m = mwSurface(vec2(atan(e.y, e.x), asin(clamp(e.z, -1.0, 1.0))));',
      '    night += uMilky * vec3(1.0, 0.95, 0.86) * m * 0.17 * smoothstep(0.0, 0.3, d.z);',
      '  }',
      '  vec3 col = night;',
      '  if (uDay > 0.0) {',
      '    vec2 dxy = d.xy; float l = length(dxy); float az = l < 0.0001 ? 0.0 : acos(clamp(dot(dxy / l, uSunXY), -1.0, 1.0)) / 3.14159265;',
      '    float y = sqrt(clamp(alt / 1.5707963, 0.0, 1.0));',
      '    vec3 sky = texture2D(uDome, vec2((az * ' + (DW - 1) + '.0 + 0.5) / ' + DW + '.0, (y * ' + (DH - 1) + '.0 + 0.5) / ' + DH + '.0)).rgb * uDay;',
      '    col = sky + night * (1.0 - sky);',
      '  }',
      '  float lum = dot(col, vec3(0.3, 0.6, 0.1));',
      '  vec3 ground = vec3(0.016, 0.019, 0.022) + vec3(0.75, 0.82, 0.60) * uDay * 0.16 + uTown * vec3(0.02, 0.016, 0.012);',
      '  vec3 under = uSee > 0.5 ? mix(col, ground, 0.55) : ground;',
      '  col = mix(under, col, smoothstep(-0.0025, 0.0025, d.z));',
      '  col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;',   // no banding in the dark
      '  gl_FragColor = vec4(col, 1.0);',
      '}'].join('\n');
  }
  var STAR_V = ['attribute vec3 dir; attribute vec4 look;',               // look: colour, then magnitude
    'uniform mat3 uK; uniform mat3 uCamT; uniform vec2 uHalf; uniform float uLim; uniform float uDpr; uniform float uSee; uniform float uZoom;',
    'varying vec4 vC;',
    'void main() {',
    '  vec3 w = uK * dir; vec3 c = uCamT * w; float h = max(w.z, 0.0);',
    '  float air = min(1.0 / (h + 0.025 * exp(-11.0 * h)), 12.0);',       // air masses toward the horizon
    '  float m = look.w + 0.2 * (air - 1.0);',
    '  if (w.z < 0.0) m = look.w + 1.2;',                                  // seen through the ground: dimmer, no air
    '  float a = clamp((uLim - m) * 0.75 + 0.3, 0.0, 1.0);',
    '  if (w.z < 0.0 && uSee < 0.5) a = 0.0;',
    '  if (a <= 0.0 || c.z < -0.5) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; vC = vec4(0.0); return; }',
    '  gl_Position = vec4(c.xy / (1.0 + c.z) / uHalf, 0.0, 1.0);',
    '  float size = clamp(1.7 + (max(min(uLim, 5.5), 4.6) - m) * 0.95, 1.4, 9.5) * uZoom;',
    '  gl_PointSize = size * uDpr * 1.9;',
    '  vC = vec4(mix(look.rgb, vec3(1.0), 0.25), a);',
    '}'].join('\n');
  var STAR_F = ['precision mediump float; varying vec4 vC;',
    'void main() {',
    '  float r = length(gl_PointCoord * 2.0 - 1.0);',
    '  float a = clamp(smoothstep(0.78, 0.36, r) + exp(-r * r * 3.0) * 0.35, 0.0, 1.0) * vC.a * step(r, 1.0);',
    '  gl_FragColor = vec4(vC.rgb * a, a);',
    '}'].join('\n');

  function program(vs, fs, attrs) {
    var p = gl.createProgram();
    [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(function (s) {
      var sh = gl.createShader(s[0]); gl.shaderSource(sh, s[1]); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
      gl.attachShader(p, sh);
    });
    attrs.forEach(function (a, i) { gl.bindAttribLocation(p, i, a); });
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (var i = 0; i < n; i++) { var name = gl.getActiveUniform(p, i).name; u[name] = gl.getUniformLocation(p, name); }
    return { p: p, u: u };
  }
  function build() {
    back = program(BACK_V, backF(), ['p']);
    pts = program(STAR_V, STAR_F, ['dir', 'look']);
    quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    var stars = A.catalog().stars; nStars = stars.length;
    var data = new Float32Array(nStars * 7);
    stars.forEach(function (s, i) { var c = A.colour(s.bv); data.set([s.v[0], s.v[1], s.v[2], c[0], c[1], c[2], s.mag], i * 7); });
    starBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, starBuf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    dome = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, dome);
    [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(function (q) { gl.texParameteri(gl.TEXTURE_2D, q[0], q[1]); });
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, DW, DH, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(DW * DH * 4));
    domeKey = '';
  }

  // The day and twilight sky for a Sun height, from the same air model as the cloud page: by angle from the Sun's bearing and height.
  function makeDome(sunAlt) {
    var key = (Math.round(sunAlt * 4) / 4).toFixed(2);
    if (key === domeKey) return;
    domeKey = key;
    var el = GC.rad(+key), s = [0, Math.sin(el), -Math.cos(el)], tint = [1, 1, 1];          // the Sun due north in the model's frame (x east, y up, z south)
    function lum(c) { return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }
    var scene = lum(GC.Atmo.ambient(1.0, s, HAZE, tint)) + 0.035 * lum(GC.Atmo.sunAt(1.5, s, HAZE)) * (0.15 + Math.max(s[1], 0)) + 0.0012;
    var exposure = GC.clamp(0.26 / scene, 0.35, 28);                                          // held down in deep twilight: the eye does not see a long exposure
    var data = new Uint8Array(DW * DH * 4);
    for (var j = 0; j < DH; j++) {
      var t = j / (DH - 1), a = Math.max(GC.rad(0.4), t * t * Math.PI / 2);
      for (var i = 0; i < DW; i++) {
        var az = i / (DW - 1) * Math.PI, c = GC.Atmo.sky(0.002, [Math.sin(az) * Math.cos(a), Math.sin(a), -Math.cos(az) * Math.cos(a)], s, HAZE, tint), o = (j * DW + i) * 4;
        for (var k = 0; k < 3; k++) { var x = c[k] * exposure; x = GC.clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0, 1); data[o + k] = Math.round(Math.pow(x, 1 / 2.2) * 255); }
        data[o + 3] = 255;
      }
    }
    gl.bindTexture(gl.TEXTURE_2D, dome); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, DW, DH, gl.RGBA, gl.UNSIGNED_BYTE, data);
  }

  var canvas, lost = false;
  P.init = function (cv) {
    canvas = cv;
    gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false });
    if (!gl) return false;
    try { build(); } catch (e) { GC.logError('The sky could not be drawn: ' + e.message); return false; }
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); lost = true; });
    canvas.addEventListener('webglcontextrestored', function () { lost = false; build(); if (P.onRestore) P.onRestore(); });
    return true;
  };

  // scene: { basis, half:[x, y], K (rows, J2000 to east-north-up), dpr, lim, see, zoom, day, sunAlt, sunDir, milky, town, moonDir, moonLight }
  P.draw = function (sc) {
    if (lost) return;
    var b = sc.basis, K = sc.K, cam = [b.r[0], b.r[1], b.r[2], b.u[0], b.u[1], b.u[2], b.f[0], b.f[1], b.f[2]];
    var camT = [b.r[0], b.u[0], b.f[0], b.r[1], b.u[1], b.f[1], b.r[2], b.u[2], b.f[2]];
    var kCol = [K[0][0], K[1][0], K[2][0], K[0][1], K[1][1], K[2][1], K[0][2], K[1][2], K[2][2]];
    var kT = [K[0][0], K[0][1], K[0][2], K[1][0], K[1][1], K[1][2], K[2][0], K[2][1], K[2][2]];
    if (sc.day > 0) makeDome(sc.sunAlt);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.disable(gl.BLEND);
    gl.useProgram(back.p);
    var u = back.u, h = Math.hypot(sc.sunDir[0], sc.sunDir[1]) || 1;
    gl.uniform2f(u.uHalf, sc.half[0], sc.half[1]); gl.uniformMatrix3fv(u.uCam, false, cam); if (u.uEq) gl.uniformMatrix3fv(u.uEq, false, kT);
    gl.uniform2f(u.uSunXY, sc.sunDir[0] / h, sc.sunDir[1] / h);
    gl.uniform1f(u.uDay, sc.day); gl.uniform1f(u.uMilky, sc.milky); gl.uniform1f(u.uTown, sc.town);
    gl.uniform3f(u.uMoon, sc.moonDir[0], sc.moonDir[1], sc.moonDir[2]); gl.uniform1f(u.uMoonLight, sc.moonLight); gl.uniform1f(u.uSee, sc.see ? 1 : 0);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, dome); gl.uniform1i(u.uDome, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.disableVertexAttribArray(1);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    gl.useProgram(pts.p); u = pts.u;
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniformMatrix3fv(u.uK, false, kCol); gl.uniformMatrix3fv(u.uCamT, false, camT);
    gl.uniform2f(u.uHalf, sc.half[0], sc.half[1]); gl.uniform1f(u.uLim, sc.lim); gl.uniform1f(u.uDpr, sc.dpr); gl.uniform1f(u.uSee, sc.see ? 1 : 0); gl.uniform1f(u.uZoom, sc.zoom);
    gl.bindBuffer(gl.ARRAY_BUFFER, starBuf);
    gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 12);
    gl.drawArrays(gl.POINTS, 0, nStars);
  };
})();
