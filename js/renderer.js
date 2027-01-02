/* Generate Clouds — the renderer.
   A full-screen quad runs the sky shader (js/shader.js). The same shader draws the
   live view, a still at any size, and a 360° panorama (in tiles, so a big picture
   never needs one big draw).
   Two builds of the shader: a light one (GC.FRAG_QUICK), ready almost at once, and the full one, built in the background
   and swapped in when ready. Frames are never queued: while the graphics card is busy, no new one is asked for.
   A sharp picture is made out of sight, a band at a time, and then dissolved in over the one on screen. */
(function () {
  'use strict';
  var GC = window.GC = window.GC || {};
  var R = GC.Renderer = {};
  var QUALITY = {
    low:  { steps: 40, lsteps: 3, maxScale: 0.5, tsteps: 48, tgrow: 0.10 },
    med:  { steps: 64, lsteps: 4, maxScale: 0.75, tsteps: 64, tgrow: 0.085 },
    high: { steps: 96, lsteps: 6, maxScale: 1.0, tsteps: 90, tgrow: 0.07 }
  };
  var EXPORT_Q = { steps: 200, lsteps: 7, tsteps: 150, tgrow: 0.05 };
  var STRIPS = 12;
  // The sharp picture: a computer's, a tablet's or phone's, and lighter still after a crash (GC.guard).
  var FINE = [{ steps: 320, lsteps: 8, tsteps: 170, tgrow: 0.045, pixels: 2600000 }, { steps: 240, lsteps: 6, tsteps: 150, tgrow: 0.05, pixels: 1600000 },
    { steps: 180, lsteps: 5, tsteps: 120, tgrow: 0.06, pixels: 1000000 }, { steps: 120, lsteps: 4, tsteps: 90, tgrow: 0.07, pixels: 600000 }];
  function fineQ() { var l = GC.guard.level; return FINE[l ? l + 1 : GC.touch ? 1 : 0]; }
  var G = GC.GL, gpu, canvas, U, quick, full, mixer, sharp = null, under = null, fence = null, drawnAt = 0, lost = false;
  var MIN_SCALE = 0.2, SCALE_KEY = 'gc.scale';
  R.cam = { yaw: 0, pitch: 15, fov: 70, alt: 0.002, x: 0, z: 0 };     // x east, z south, km from the chosen place
  R.scale = GC.clamp(+GC.store.get(SCALE_KEY, 0.5) || 0.5, MIN_SCALE, 1); R.ok = false; R.frames = 0; R.busy = false;
  R.look = null;                                     // {r, u, f} in the shader's frame: the camera held as a phone is (js/skyview/scene.js); null: cam.yaw and cam.pitch
  R.saveScale = true;                               // remember the size found for this device (the cloud page's; other pages leave it alone)
  R.only = null;                                    // set before init: the one shader this page uses (the night sky page), in place of the light and full pair
  R.mapLook = [0, 0, 0, 0];                         // the map underfoot (night build): near and far half-widths (km), brightness, opacity
  R.front = null; R.holdQuick = false;            // the clouds' moving edge [x, z, km], and drawing with the light shader while they move in
  R.full = false; R.frameMs = 0;                    // the full shader is in use; how long the last frame took the graphics card (0 = not known)

  function noiseTexture() {
    var n = 256, g = new Uint8Array(n * n), data = new Uint8Array(n * n * 4), s = 1234567;
    for (var i = 0; i < n * n; i++) { s = (s * 1664525 + 1013904223) >>> 0; g[i] = s >>> 24; }
    for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) {
      var o = (y * n + x) * 4;
      data[o] = g[((y + 17) & 255) * n + ((x + 37) & 255)];    // red = green shifted by (37,17)
      data[o + 1] = g[y * n + x]; data[o + 2] = 0; data[o + 3] = 255;
    }
    return G.data(data, n, n, { linear: true, repeat: true });
  }

  R.init = function (cv) {
    canvas = cv;
    try { gpu = G.create(canvas); } catch (e) { gpu = null; GC.logError('3-D could not start: ' + e.message); }
    if (!gpu) return false;
    R.parallel = gpu.parallel;                                    // this card can build a shader without stopping the page
    function v3() { return { value: new G.Vector3() }; } function v4() { return { value: new G.Vector4() }; }
    U = {
      uNoise: { value: noiseTexture() }, uProj: { value: 0 }, uTile: { value: new G.Vector4(0, 0, 1, 1) },
      uCamR: v3(), uCamU: v3(), uCamF: v3(), uTanFov: { value: 0.7 }, uAspect: { value: 1 }, uAlt: { value: 0.002 },
      uSunDir: v3(), uSunR: v3(), uSunI: { value: GC.Atmo.SUN_I }, uSun0: v3(), uSun1: v3(), uSunC: v3(), uAmbTop: v3(), uAmbBot: v3(),
      uHaze: { value: 1 }, uHazeTint: v3(), uFogK: v3(),
      uFront: v4(), uL0a: v4(), uL0b: v4(), uL0w: v4(), uL1a: v4(), uL1b: v4(), uL1w: v4(), uC: v4(), uCw: v4(),
      uSeed: v3(), uEvolve: { value: 0 }, uEvol: v3(), uDev: { value: new G.Vector2() }, uExposure: { value: 1 }, uNight: { value: 0 }, uRain: { value: 0 },
      uGain: { value: 0.32 },
      uSteps: { value: 44 }, uLSteps: { value: 4 }, uMS: v3(), uPix: { value: 0.002 }, uFar: { value: 260 }, uFineK: { value: 0.5 },
      uTerrain: { value: null }, uLean: { value: 1 }, uRegion: { value: null }, uCamXZ: { value: new G.Vector2() }, uSkyZen: v3(), uSkyHor: v3(),
      uTerr: v4(), uCity: { value: new G.Vector2() }, uTSteps: { value: 64 }, uTGrow: { value: 0.085 }, uSea: v4(), uReg: v4(), uVar: { value: new G.Vector2(0, 1) },
      uCmix: { value: 0 }, uRag: { value: 0 }, uHeapBase: { value: 0 }, uCut: { value: new G.Vector2() }, uGust: v4(), uBeta: { value: 0 }, uRow: v4(), uPrecip: v4(), uFeat: v4(), uFeatB: v4(),
      uMapNear: { value: null }, uMapFar: { value: null }, uMap: { value: new G.Vector4(0, 0, 0, 0) },
      uTerrainF: { value: null }, uWorld: { value: null }, uRegion2: { value: null }, uFine: v4(), uReg2: v4(), uSea2: v4(), uWorldP: v3(),
      uStars: { value: null }, uStarsOn: { value: 0 }, uStarEq: { value: 0 }, uStarAx: { value: new Float32Array(9) }, uSat: { value: null }, uSatW: { value: 0 }, uWx: v4(), uGlobe: { value: 0 }, uSunG: v3(), uOsm: { value: null }, uOsmOn: { value: 0 },
      uWindL: { value: null }, uWindM: { value: null }, uWindH: { value: null }, uWindOn: { value: 0 }, uWindT: { value: 0 }, uClock: { value: 0 },
      uWindRefL: { value: new G.Vector2() }, uWindRefM: { value: new G.Vector2() }, uWindRefH: { value: new G.Vector2() },
      uWmap: { value: null }, uWmapR: v4(), uBake: { value: 0 }
    };
    GC.Phenomena.makeUniforms(U, G);           // each phenomenon's own uniforms and textures (js/phenomena/*.js)
    U.uMapNear.value = blank(); U.uMapFar.value = blank(); U.uStars.value = blank(); U.uSat.value = blank(); U.uOsm.value = blank(); U.uWindL.value = blank(); U.uWindM.value = blank(); U.uWindH.value = blank(); U.uWmap.value = blank(); U.uWmapR.value.set(0, 0, 0, 0);
    quick = gpu.program(GC.VERT, R.only || GC.FRAG_QUICK);
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); lost = true; R.ok = false; GC.logError('The 3-D view was lost (graphics memory). Reload the page.'); if (R.onLost) R.onLost(); });
    R.setTerrain(GC.Terrain); R.setTerrainFine(null); R.setRegion(null); R.setRegion2(null); R.setWorld(null);      // the Earth picture follows (js/app.js)
    R.ok = true;
    R.setQuality(GC.settings.quality);
    return true;
  };

  // The ground: a 128 x 128 half-float picture of height (red) and land or sea (green).
  var terrTex = null, regTex = null;
  R.terrMax = 0.3; R.clock = 0; R.city = 0; R.regionOn = 0; R.feature = null;
  R.setTerrain = function (Tn) {
    if (terrTex) terrTex.dispose();
    terrTex = G.data(Tn.tex, Tn.T, Tn.T, { half: true, linear: true });
    U.uTerrain.value = terrTex; R.terrMax = Tn.max * R.exag; R.terrSpan = Tn.SPAN;
  };
  // The fine ground map around the place (about 11 km across), or null for none.
  R.cloudsOn = 1; R.fineSpan = 0; R.exag = 1; R.worldOn = 0; R.region2On = 0; R.place = { lat: 0, lon: 0 };
  var black = null;                                  // one black dot stands in for every picture not there yet (never disposed)
  function blank() { return black || (black = G.data(new Uint8Array([0, 0, 0, 255]), 1, 1)); }
  var fineTex = null;
  R.setTerrainFine = function (Tn) {
    if (fineTex) { fineTex.dispose(); fineTex = null; }
    if (!Tn || !Tn.fineTex) { U.uTerrainF.value = blank(); R.fineSpan = 0; return; }
    fineTex = G.data(Tn.fineTex, Tn.T, Tn.T, { half: true, linear: true });
    U.uTerrainF.value = fineTex; R.fineSpan = Tn.fineSpan; R.terrMax = Math.max(R.terrMax, Tn.fineMax * R.exag);
  };
  // The whole Earth picture (a data address, so it also works from a file).
  var worldTex = null;
  R.setWorld = function (uri) {
    U.uWorld.value = blank();
    if (!uri) return;
    var img = new Image();
    img.onload = function () {
      worldTex = G.image(img, { wrap: true });
      U.uWorld.value = worldTex; R.worldOn = 1; if (R.onWorld) R.onWorld();
    };
    img.onerror = function () { GC.logError('The world map picture could not be decoded. The far ground is plain.'); };
    img.src = uri;
  };
  // The region: 5 x 5 cloud cover (low, mid, high) around the place, or null for none.
  function coverTex(cells, n) {
    var data = new Uint8Array(n * n * 4);
    for (var i = 0; i < n * n; i++) { var c = cells ? cells[i] : [0, 0, 0]; data[i * 4] = Math.round(c[0] * 255); data[i * 4 + 1] = Math.round(c[1] * 255); data[i * 4 + 2] = Math.round(c[2] * 255); data[i * 4 + 3] = 255; }
    return G.data(data, n, n, { linear: true });
  }
  R.setRegion = function (cells) {
    if (regTex) regTex.dispose();
    regTex = coverTex(cells, 5);
    U.uRegion.value = regTex; R.regionOn = cells ? 1 : 0;
  };

  // The wide region: 9 x 9 cloud cover, 250 km apart (2000 km across), or null.
  var reg2Tex = null;
  R.setRegion2 = function (cells) {
    if (reg2Tex) reg2Tex.dispose();
    reg2Tex = coverTex(cells, 9);
    U.uRegion2.value = reg2Tex; R.region2On = cells ? 1 : 0;
  };

  // The bright stars (js/stars.js): a 2048 x 1024 picture, north at the left and right edges, zenith at the top.
  var starsTex = null;
  R.setStars = function (cv) {
    if (starsTex) starsTex.dispose();
    starsTex = G.image(cv, { wrap: true });
    U.uStars.value = starsTex; R.starsOn = 1; R.starsEq = 0;
  };
  // The same, but drawn in right ascension (across) and declination (up): then setStarFrame says where the sky is now.
  R.setStarsEq = function (cv) { R.setStars(cv); R.starsEq = 1; };
  R.setStarFrame = function (x, y, z) { U.uStarAx.value.set([x[0], x[1], x[2], y[0], y[1], y[2], z[0], z[1], z[2]]); };
  // The map underfoot (js/skyview/map.js): two square pictures centred on the place, north at the top.
  var mapTex = [];
  R.setMap = function (near, far) {
    mapTex.forEach(function (t) { t.dispose(); });
    mapTex = [G.image(near, { mip: true }), G.image(far, { mip: true })];
    U.uMapNear.value = mapTex[0]; U.uMapFar.value = mapTex[1];
  };
  // The satellite cloud cover of the whole Earth (js/weather.js): 720 x 360, north at the top, red = cover.
  var satTex = null;
  // One picture of the whole Earth holds both cloud maps: red = the satellite's cover, green = the made-up weather patterns.
  var satCanvas = null, wxMap = null;
  function packSky() {
    var w = GC.WxMap ? GC.WxMap.W : 720, h = GC.WxMap ? GC.WxMap.H : 360, c = document.createElement('canvas'); c.width = w; c.height = h;
    var g = c.getContext('2d');
    if (satCanvas) g.drawImage(satCanvas, 0, 0, w, h);
    var img = g.getImageData(0, 0, w, h), d = img.data;
    for (var i = 0; i < w * h; i++) { d[i * 4 + 1] = wxMap ? wxMap.data[i] : 0; d[i * 4 + 2] = 0; d[i * 4 + 3] = 255; }
    g.putImageData(img, 0, 0);
    if (satTex) satTex.dispose();
    satTex = G.image(c, { wrap: true });
    U.uSat.value = satTex;
    if (R.onWorld) R.onWorld();
  }
  R.setSat = function (cv) { satCanvas = cv; R.satOn = 1; packSky(); };
  R.setWx = function (map) { wxMap = map; R.wxOn = 1; packSky(); };
  // Ground colours from map tiles on the fine map's grid (js/osm.js): 128 x 128 RGBA bytes, row 0 = north.
  var osmTex = null;
  R.setOsm = function (data, T) {
    if (osmTex) osmTex.dispose();
    osmTex = G.data(data, T, T, { linear: true });
    U.uOsm.value = osmTex; R.osmOn = 1;
    if (R.onWorld) R.onWorld();
  };
  R.clearOsm = function () { R.osmOn = 0; if (osmTex) { osmTex.dispose(); osmTex = null; } U.uOsm.value = blank(); };
  // The camera's frame, for drawing on top of the picture and for picking what is under a tap.
  R.basis = function () {
    var y = GC.rad(R.cam.yaw), p = GC.rad(R.cam.pitch);
    var f = [Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p)], r = [Math.cos(y), 0, Math.sin(y)];
    var u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
    if (R.look) { f = R.look.f; r = R.look.r; u = R.look.u; }
    return { f: f, r: r, u: u, tan: Math.tan(GC.rad(R.cam.fov) / 2), aspect: canvas.clientWidth / Math.max(canvas.clientHeight, 1) };
  };
  // The direction (x east, y up, z south) through a point on the canvas, given in CSS pixels from its top left.
  R.ray = function (px, py) {
    var b = R.basis(), w = Math.max(canvas.clientWidth, 1), h = Math.max(canvas.clientHeight, 1);
    var nx = px / w * 2 - 1, ny = 1 - py / h * 2, d = [0, 0, 0];
    for (var i = 0; i < 3; i++) d[i] = b.f[i] + b.r[i] * nx * b.tan * b.aspect + b.u[i] * ny * b.tan;
    var L = Math.hypot(d[0], d[1], d[2]) || 1;
    return [d[0] / L, d[1] / L, d[2] / L];
  };
  R.canvasSize = function () { return { w: canvas.clientWidth, h: canvas.clientHeight }; };
  R.satW = 0; R.satOn = 0; R.wxOn = 0; R.wxW = 0; R.starsOn = 0; R.osmOn = 0; R.windOn = 0; R.windW = 0; R.windT = 0;
  // The wind over the Earth (js/weather.js, windSeries) for one hour: three 9 x 7 pictures, one per layer.
  // The clouds are moved by how much the wind here differs from the wind at the place (so the place is unchanged).
  function toHalfWord(v) {
    if (v === 0 || isNaN(v)) return 0;
    var sgn = v < 0 ? 0x8000 : 0; v = Math.abs(v);
    var e = Math.floor(Math.log(v) / Math.LN2);
    if (e < -14) return sgn;
    if (e > 15) return sgn | 0x7bff;
    return sgn | ((e + 15) << 10) | (Math.round((v / Math.pow(2, e) - 1) * 1024) & 0x3ff);
  }
  function sampleNodes(arr, lat, lon) {
    var NX = GC.Weather.WIND_NX, NY = GC.Weather.WIND_NY;
    var fx = GC.clamp((lon + 180) / 45, 0, NX - 1.001), fy = GC.clamp((lat + 90) / 30, 0, NY - 1.001);
    var i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j;
    function at(ii, jj, c) { return arr[2 * (jj * NX + ii) + c]; }
    var out = [0, 0];
    for (var c = 0; c < 2; c++) out[c] = GC.lerp(GC.lerp(at(i, j, c), at(i + 1, j, c), u), GC.lerp(at(i, j + 1, c), at(i + 1, j + 1, c), u), v);
    return out;
  }
  var windTex = [null, null, null];
  R.setWind = function (f, place) {
    var keys = ['uWindL', 'uWindM', 'uWindH'], lv = ['L', 'M', 'H'], refs = ['uWindRefL', 'uWindRefM', 'uWindRefH'];
    for (var k = 0; k < 3; k++) {
      if (windTex[k]) { windTex[k].dispose(); windTex[k] = null; }
      if (!f) { U[keys[k]].value = blank(); continue; }
      var NX = GC.Weather.WIND_NX, NY = GC.Weather.WIND_NY, arr = f[lv[k]], data = new Uint16Array(NX * NY * 4);
      for (var n = 0; n < NX * NY; n++) { data[n * 4] = toHalfWord(arr[2 * n]); data[n * 4 + 1] = toHalfWord(arr[2 * n + 1]); data[n * 4 + 2] = 0; data[n * 4 + 3] = toHalfWord(1); }
      var t = G.data(data, NX, NY, { half: true, linear: true });
      windTex[k] = t; U[keys[k]].value = t;
      var r = place ? sampleNodes(arr, place.lat, place.lon) : [0, 0];
      U[refs[k]].value.set(r[0], r[1]);
    }
    R.windOn = f ? 1 : 0;
  };

  R.setQuality = function (q) {
    R.q = GC.guard.level > 1 ? QUALITY.low : QUALITY[q] || QUALITY.med;
    R.scale = Math.min(R.scale, R.q.maxScale);
    if (R.scale < MIN_SCALE) R.scale = MIN_SCALE;
    R.resize();
  };
  function size(w, h) { w = Math.max(2, Math.round(w)); h = Math.max(2, Math.round(h)); if (canvas.width !== w) canvas.width = w; if (canvas.height !== h) canvas.height = h; }
  R.resize = function () {
    if (!gpu) return;
    size(canvas.clientWidth * R.scale, canvas.clientHeight * R.scale);
  };
  // Fewer pixels when frames are slow, more when there is room. ms: how long a frame takes the graphics card.
  // Aims at about 30 frames a second; a slow device keeps the size it found for the next visit.
  R.adapt = function (ms) {
    var s = R.scale;
    if (ms > 45 && s > MIN_SCALE) s = Math.max(MIN_SCALE, s * Math.max(0.6, Math.sqrt(33 / ms)));
    else if (ms < 24 && s < R.q.maxScale) s = Math.min(R.q.maxScale, s * 1.1);
    if (s !== R.scale) { R.scale = s; R.resize(); if (R.saveScale) GC.store.set(SCALE_KEY, Math.round(s * 100) / 100); }
  };

  // ---------- the two shaders, and the card's pace ----------
  function startFull() {
    if (full || !gpu || lost) return;
    GC.guard.stage('building the full picture');
    full = R.only ? quick : gpu.program(GC.VERT, GC.FRAG);
  }
  function useFull(wait) {                          // true once the full shader can be drawn with
    if (R.full) return true;
    startFull();
    if (!full || (!wait && !full.ready())) return false;
    if (!full.finish()) { if (!full.told) { full.told = true; GC.logError('The full sky picture could not be built; the simple one stays. ' + full.failed); } return false; }
    R.full = true; GC.guard.stage('showing the full picture'); if (R.onWorld) R.onWorld();
    return true;
  }
  // Called once a frame. The full shader is started after the first simple picture, so that one is not held up.
  // quiet: the page has been left alone. A device that cannot build in the background stops while it builds, so it waits for that.
  R.poll = function (quiet) {
    if (R.full || !gpu || R.busy || lost || GC.guard.skipFull) return;
    if (!full) { if (R.frames > 0 && ++R.after > 2) startFull(); return; }
    if (gpu.parallel || quiet) useFull(false);
  };
  R.after = 0;
  // Is the card still drawing the last frame? When it has finished, the time it took is noted.
  R.gpuBusy = function () {
    if (!fence) return false;
    var took = performance.now() - drawnAt;
    if (!fence.done() && took < 8000) return true;             // a driver that never says "done" must not freeze the page
    fence = null; R.frameMs = took;
    return false;
  };
  function mark() { fence = gpu.fence(); drawnAt = performance.now(); }

  function setCam() {
    var y = GC.rad(R.cam.yaw + (R.shakeYaw || 0)), p = GC.rad(R.cam.pitch + (R.shakePitch || 0));         // the shake of near thunder (js/phenomena/lightning.js), degrees
    var f = new G.Vector3(Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p));
    var r = new G.Vector3(Math.cos(y), 0, Math.sin(y));
    U.uCamF.value.copy(f); U.uCamR.value.copy(r); U.uCamU.value.crossVectors(r, f);
    if (R.look) { var L = R.look; U.uCamF.value.set(L.f[0], L.f[1], L.f[2]); U.uCamR.value.set(L.r[0], L.r[1], L.r[2]); U.uCamU.value.set(L.u[0], L.u[1], L.u[2]); }
    U.uTanFov.value = Math.tan(GC.rad(R.cam.fov) / 2); U.uAlt.value = R.cam.alt;
    U.uFar.value = 260 + 14 * R.cam.alt;
  }
  R.apply = function (F) {
    function s3(u, a) { u.value.set(a[0], a[1], a[2]); } function s4(u, a) { u.value.set(a[0], a[1], a[2], a[3]); }
    s3(U.uSunDir, F.sunDir); s3(U.uSunR, F.sunDirR); s3(U.uSun0, F.sun0); s3(U.uSun1, F.sun1); s3(U.uSunC, F.sunC); s3(U.uAmbTop, F.ambTop); s3(U.uAmbBot, F.ambBot);
    U.uHaze.value = F.haze; s3(U.uHazeTint, F.tint); s3(U.uFogK, F.fogK);
    s4(U.uL0a, F.L0a); s4(U.uL0b, F.L0b); s4(U.uL0w, F.L0w); U.uL0w.value.x -= R.cam.x; U.uL0w.value.y -= R.cam.z; s4(U.uL1a, F.L1a); s4(U.uL1b, F.L1b); s4(U.uL1w, F.L1w); U.uL1w.value.x -= R.cam.x; U.uL1w.value.y -= R.cam.z; s4(U.uC, F.C); s4(U.uCw, F.Cw); U.uCw.value.x -= R.cam.x; U.uCw.value.y -= R.cam.z;
    s3(U.uSeed, F.seed); U.uEvolve.value = F.evolve; s3(U.uEvol, F.evol); U.uDev.value.set(F.dev[0], F.dev[1]); U.uExposure.value = F.exposure; U.uNight.value = F.night; U.uRain.value = F.rain; s3(U.uMS, F.ms); GC.Phenomena.apply(U, F);
    U.uCamXZ.value.set(R.cam.x, R.cam.z); s3(U.uSkyZen, F.skyZen); s3(U.uSkyHor, F.skyHor);
    U.uTerr.value.set(R.terrSpan, R.terrMax, F.terr[0], F.terr[1]); U.uCity.value.set(R.city, 0);
    U.uFine.value.set(R.fineSpan, R.exag, 0, 0); U.uSea2.value.set(F.sea[3] || 0, F.sea[4] || 0, 0, 0);
    U.uReg2.value.set(F.regionMix * R.region2On, 1125, 0, 0);
    var lat0 = GC.clamp(R.place.lat - R.cam.z / 111.19, -89.9, 89.9), lon0 = R.place.lon + R.cam.x / (111.19 * Math.max(Math.cos(GC.rad(R.place.lat)), 0.05));
    U.uWorldP.value.set(GC.rad(lat0), GC.rad(lon0), R.worldOn);
    var wx = (R.wxOn ? R.wxW || 0 : 0) * F.regionMix;          // not over a cover set by hand
    R.wxUsed = wx;
    U.uWx.value.set(wx, R.wxP0 || 0, R.wxHours || 0, R.cloudsOn === 0 ? 0 : F.globeCloud);
    // the Sun as seen from under the camera: from the place's east-up-south frame, through the Earth's, into the camera's
    var fr = function (la, lo) { var a = GC.rad(la), o = GC.rad(lo), sa = Math.sin(a), ca = Math.cos(a), so = Math.sin(o), co = Math.cos(o);
      return [[-so, co, 0], [ca * co, ca * so, sa], [sa * co, sa * so, -ca]]; };        // east, up, south
    var from = fr(R.place.lat, R.place.lon), to = fr(lat0, lon0), sd = F.sunDir;
    var sw = [0, 1, 2].map(function (i) { return sd[0] * from[0][i] + sd[1] * from[1][i] + sd[2] * from[2][i]; });
    s3(U.uSunG, to.map(function (ax) { return ax[0] * sw[0] + ax[1] * sw[1] + ax[2] * sw[2]; }));
    U.uGlobe.value = GC.smooth(500, 900, R.cam.alt);
    U.uSatW.value = R.satW || 0; U.uStarsOn.value = R.starsOn ? 1 : 0; U.uStarEq.value = R.starsOn && R.starsEq ? 1 : 0; U.uOsmOn.value = R.osmOn ? 1 : 0;
    U.uWindOn.value = R.windOn ? (R.windW || 0) : 0; U.uWindT.value = R.windT || 0;
    U.uClock.value = performance.now() / 1000;      // wall-clock seconds: the stars twinkle in any view
    U.uMap.value.set(R.mapLook[0], R.mapLook[1], R.mapLook[2], R.mapLook[3]);
    U.uSea.value.set(F.sea[0], R.clock, F.sea[1], F.sea[2]);
    if (R.front) U.uFront.value.set(R.front[0], R.front[1], R.front[2], 1); else U.uFront.value.set(0, 0, 0, 0);
    U.uLean.value = Math.cos(F.sea[1] - GC.rad(R.cam.yaw));          // rain leans to the side the wind blows toward, as seen from where you look
    // regional data is used unless the cover was set by hand; far-away variety always
    U.uReg.value.set(F.regionMix * R.regionOn, 250, 1, 0);
    if (F.regionMix * R.regionOn > 0 || wx > 0) { U.uL0a.value.z = Math.max(U.uL0a.value.z, 0.004); U.uL1a.value.z = Math.max(U.uL1a.value.z, F.L1a[2] > 0 || F.midOn ? 0.004 : 0); U.uC.value.y = Math.max(U.uC.value.y, 0.004); }
    if (R.cloudsOn === 0) { U.uL0a.value.z = 0; U.uL1a.value.z = 0; U.uC.value.y = 0; U.uReg.value.x = 0; U.uReg2.value.x = 0; }      // clouds hidden by the setting (last, so nothing turns them back on)
    U.uVar.value.set(F.vary[0], F.vary[1]); U.uCmix.value = F.cmix; U.uRag.value = F.rag || 0; U.uHeapBase.value = F.heap || 0; U.uCut.value.set(F.cut ? F.cut[0] : 0, F.cut ? F.cut[1] : 0); U.uBeta.value = F.beta || 0; s4(U.uGust, F.gust || [0, 0, 5, 0]); s4(U.uRow, F.rows || [1, 0, 1, 0]);
    U.uPrecip.value.set(F.precip[0], F.precip[1], F.precip[2], F.precip[3]);
    var ft = R.feature;
    if (ft) { U.uFeat.value.set(ft.x - R.cam.x, ft.z - R.cam.z, ft.kind === 'microburst' ? 2 : 1, ft.strength || 1); U.uFeatB.value.set(F.L0a[0], ft.seed || 1, ft.ground || 0, ft.sea ? 1 : 0); }
    else U.uFeat.value.set(0, 0, 0, 0);
  };

  // The settings of one ordinary frame, for whichever shader is in use.
  function frameUniforms() {
    setCam();
    U.uProj.value = 0; U.uTile.value.set(0, 0, 1, 1);
    U.uAspect.value = canvas.clientWidth / Math.max(canvas.clientHeight, 1);
    var f = R.full && !R.holdQuick;
    U.uSteps.value = f ? R.q.steps : 48; U.uLSteps.value = f ? R.q.lsteps : 2;
    U.uPix.value = 2 * U.uTanFov.value / Math.max(canvas.height, 1); U.uFineK.value = f ? 0.5 : 1;
    U.uTSteps.value = R.q.tsteps; U.uTGrow.value = R.q.tgrow;
  }
  // ---------- the weather map (js/shader.js, cloudCols) ----------
  // What the clouds do across the ground (the push of the shapes, the cover from the data and the patterns, the kind of cloud, tall or short
  // cells, the arriving edge) does not change with height, so it is drawn once into a map around the camera, a quarter of a cell to a texel,
  // and each step reads it back instead of working it out. It is drawn again only when something it depends on changes (the clocks, the
  // wind, the data, where the camera stands), so looking around costs nothing. Further off than 64 cells the shader works it out as before.
  // Left out on a card that cannot draw half floats, by the light shader, on the night sky page and in saved pictures (exact, as before).
  var WMAP_N = 512, WMAP_CELLS = 64, wmap = null, wmapKey = '';           // WMAP_N: texels across one layer's map (js/shader.js: WMAP_N)
  var WMAP_DEPS = ['uL0a', 'uL0b', 'uL0w', 'uL1a', 'uL1b', 'uL1w', 'uFront', 'uEvol', 'uDev', 'uSeed', 'uVar', 'uCamXZ', 'uReg', 'uReg2', 'uRegion', 'uRegion2',
    'uWx', 'uSatW', 'uSat', 'uWorldP', 'uRow', 'uFeat', 'uHeapBase', 'uWindOn', 'uWindT', 'uWindL', 'uWindM', 'uWindH', 'uWindRefL', 'uWindRefM', 'uWmapR', 'uPrecip'];
  R.wmapBakes = 0; R.noWmap = false;              // how many times the map was drawn; true: never use it (to compare)
  function wmapKeyNow() {
    var k = '';
    for (var i = 0; i < WMAP_DEPS.length; i++) {
      var v = U[WMAP_DEPS[i]].value;
      k += (v == null ? '-' : typeof v === 'number' ? v : v.n != null ? 't' + v.n : v.x + ',' + v.y + ',' + v.z + ',' + v.w) + ';';
    }
    return k;
  }
  // Before a draw with the full shader, once its settings are made. on: false leaves the map out for this draw.
  function wmapUse(on) {
    var M = U.uWmapR.value;
    if (!on || R.only || R.noWmap || wmap === false || lost) { M.x = 0; return; }
    if (!wmap) { wmap = gpu.target(2 * WMAP_N, 2 * WMAP_N, true) || false; if (!wmap) { M.x = 0; return; } }
    M.set(0, Math.max(0.01, Math.min(WMAP_CELLS * U.uL0b.value.x, U.uFar.value)), Math.max(0.01, Math.min(WMAP_CELLS * U.uL1b.value.x, U.uFar.value)),
      U.uVar.value.x > 0 || U.uFront.value.w > 0 || U.uHeapBase.value > 0.5 || (U.uPrecip.value.x > 0.5 && U.uPrecip.value.z < 0.99) ? 1 : 0);     // b also holds where it rains
    var key = wmapKeyNow();
    if (key !== wmapKey) {
      U.uWmap.value = blank();                     // the map cannot be read while it is drawn into
      var gl = gpu.gl, parts = [[0, 0]];            // only the quarters in use: a (left) and b (right), low layer (below) and mid layer (above)
      if (M.w) parts.push([1, 0]);
      if (U.uL1a.value.z > 0.003) { parts.push([0, 1]); if (M.w) parts.push([1, 1]); }
      U.uBake.value = 1; gpu.bind(wmap); gl.enable(gl.SCISSOR_TEST);
      for (var i = 0; i < parts.length; i++) { gl.scissor(parts[i][0] * WMAP_N, parts[i][1] * WMAP_N, WMAP_N, WMAP_N); gpu.draw(full, U); }
      gl.disable(gl.SCISSOR_TEST); U.uBake.value = 0;
      wmapKey = key; R.wmapBakes++;
    }
    U.uWmap.value = wmap.tex; M.x = 1;
  }
  // Returns false when the shader is still being built, so that the caller asks again.
  R.render = function () {
    if (!R.ok || R.busy) return true;
    var prog = R.full && !R.holdQuick ? full : quick;
    if (!prog.ready()) return false;
    if (!prog.finish()) { if (!prog.told) { prog.told = true; GC.logError('The sky could not be drawn: ' + prog.failed); } return true; }
    frameUniforms(); wmapUse(prog === full);
    gpu.bind(null); gpu.draw(prog, U);
    mark(); R.frames++;
    return true;
  };

  // Sharpen the view: full sharpness and many more steps. It is drawn out of sight a band at a time, so the page stays
  // responsive, and then dissolved in over the picture on screen. Any change to the view stops it. The bands get thinner
  // when the card takes long over one, thicker when it is quick, and a slow card is given fewer pixels to begin with.
  var row = 0, rows = 0;
  function mixed(from, to, k) {
    gpu.bind(null);
    if (mixer.finish()) gpu.draw(mixer, { uFrom: { value: from }, uTo: { value: to }, uK: { value: k } });
  }
  R.fineStart = function () {
    if (!R.ok || R.busy || !R.full || lost) return false;
    var dpr = Math.min(window.devicePixelRatio || 1, 2), w = canvas.clientWidth * dpr, h = canvas.clientHeight * dpr;
    var k = Math.min(1, Math.sqrt(fineQ().pixels / (w * h)));
    var est = (R.frameMs || 30) * (w * k * h * k) / Math.max(canvas.width * canvas.height, 1) * 2.5;     // ms for the whole sharp picture, roughly
    if (est > 6000) { k *= Math.sqrt(6000 / est); est = 6000; }
    if (!mixer) mixer = gpu.program('varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position, 0.0, 1.0); }',
      'precision highp float; varying vec2 vUv; uniform sampler2D uFrom; uniform sampler2D uTo; uniform float uK; void main() { gl_FragColor = mix(texture2D(uFrom, vUv), texture2D(uTo, vUv), uK); }');
    GC.guard.stage('sharpening');
    R.fineStop(true);
    under = gpu.grab();                            // the picture on screen now
    size(w * k, h * k);
    mixed(under, under, 0);                        // stretched to the new size, so nothing flashes while the bands are drawn
    if (!sharp || sharp.w !== canvas.width || sharp.h !== canvas.height) { if (sharp) sharp.dispose(); sharp = gpu.target(canvas.width, canvas.height); }
    row = 0; rows = canvas.height / GC.clamp(est / 40, STRIPS, 96); R.fineOn = true;
    return true;
  };
  // Draws the next band. Returns true when the sharp picture is complete (R.fade then brings it in).
  R.fineStep = function () {
    if (!R.fineOn) return false;
    var H = canvas.height, gl = gpu.gl;
    if (row >= H) return true;
    if (row > 0 && R.frameMs) rows *= GC.clamp(40 / R.frameMs, 0.4, 1.6);     // aim at about 40 ms a band
    rows = GC.clamp(rows, 1, H / STRIPS);
    var n = Math.min(Math.max(1, Math.round(rows)), H - row);
    frameUniforms();
    var q = fineQ();
    U.uSteps.value = q.steps; U.uLSteps.value = q.lsteps; U.uFineK.value = 0.2;
    U.uTSteps.value = q.tsteps; U.uTGrow.value = q.tgrow;
    wmapUse(true);
    gpu.bind(sharp);
    gl.enable(gl.SCISSOR_TEST); gl.scissor(0, H - row - n, canvas.width, n);
    gpu.draw(full, U);
    gl.disable(gl.SCISSOR_TEST);
    gpu.bind(null);
    mark(); row += n;
    return row >= H;
  };
  // k from 0 to 1: how far the new picture has come in over the old one.
  R.fade = function (k) {
    if (!R.fineOn) return;
    mixed(under, sharp.tex, k);
    if (k >= 1) { R.fineOn = false; row = 0; under.dispose(); under = null; GC.guard.stage('resting'); }
  };
  // Give the sharp pass up (keep: the canvas stays at its size).
  R.fineStop = function (keep) {
    if (!R.fineOn) return;
    R.fineOn = false; row = 0;
    if (under) { under.dispose(); under = null; }
    if (!keep) R.resize();
  };
  R.fineProgress = function () { return R.fineOn ? Math.min(1, row / canvas.height) : 0; };

  // Draw the picture in tiles into a 2-D canvas. proj 0 = current view, 1 = 360° panorama.
  function renderTiles(W, H, proj, onProgress) {
    var TILE = 512, out = document.createElement('canvas'); out.width = W; out.height = H;
    var ctx = out.getContext('2d');
    if (!ctx) return Promise.reject(new Error('This device cannot make a picture that large.'));
    if (!useFull(true)) return Promise.reject(new Error('The full sky picture could not be built on this device.'));
    var rt = gpu.target(TILE, TILE);
    var buf = new Uint8Array(TILE * TILE * 4), tiles = [];
    for (var ty = 0; ty < H; ty += TILE) for (var tx = 0; tx < W; tx += TILE) tiles.push([tx, ty]);
    setCam();
    U.uProj.value = proj; U.uAspect.value = W / H; U.uSteps.value = EXPORT_Q.steps; U.uLSteps.value = EXPORT_Q.lsteps;
    U.uPix.value = proj ? Math.PI / H : 2 * U.uTanFov.value / H; U.uFineK.value = 0.3;
    U.uTSteps.value = EXPORT_Q.tsteps; U.uTGrow.value = EXPORT_Q.tgrow;
    wmapUse(false);                                // a saved picture is worked out in full, as before
    R.busy = true;
    GC.guard.stage('saving a picture');
    var i = 0;
    function done() { R.busy = false; rt.dispose(); gpu.bind(null); GC.guard.stage('resting'); }
    return new Promise(function (resolve, reject) {
      function next() {
        try {
          if (i >= tiles.length) { done(); resolve(out); return; }
          var tx = tiles[i][0], ty = tiles[i][1], tw = Math.min(TILE, W - tx), th = Math.min(TILE, H - ty);
          // ty counts from the bottom of the picture (WebGL rows run upward).
          U.uTile.value.set(tx / W, ty / H, TILE / W, TILE / H);
          gpu.bind(rt); gpu.draw(full, U);
          gpu.read(TILE, TILE, buf);
          var img = ctx.createImageData(tw, th);
          for (var y = 0; y < th; y++) {
            var src = y * TILE * 4, dst = (th - 1 - y) * tw * 4;
            img.data.set(buf.subarray(src, src + tw * 4), dst);
          }
          ctx.putImageData(img, tx, H - ty - th);
          i++;
          if (onProgress) onProgress(i / tiles.length);
          setTimeout(next, 0);
        } catch (e) { done(); reject(e); }
      }
      next();
    });
  }
  function download(cv, name) {
    return new Promise(function (resolve, reject) {
      cv.toBlob(function (blob) {
        if (!blob) { reject(new Error('The picture could not be saved (too large for this device).')); return; }
        GC.saveBlob(blob, name);
        resolve({ name: name, width: cv.width, height: cv.height, bytes: blob.size });
      }, 'image/png');
    });
  }
  R.exportView = function (W, H, name, onProgress) { return renderTiles(W, H, 0, onProgress).then(function (cv) { return download(cv, name); }); };
  R.exportPano = function (W, name, onProgress) { return renderTiles(W, W / 2, 1, onProgress).then(function (cv) { return download(cv, name); }); };
  R._tiles = renderTiles;
})();
