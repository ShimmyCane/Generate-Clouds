/* Generate Clouds, night sky page — the picture, made by the cloud page's own engine (js/skymodel.js, js/shader.js,
   js/renderer.js). It is given clear, dry air (the cloudless night the page is about), a camera held the way the phone is,
   and every catalogued star. So the sky, ground, Sun, twilight, Moon, Milky Way and planets are the same ones, drawn by
   the same code, in a build with no clouds in it (GC.FRAG_NIGHT), so the page is not held up while it is made. The one thing
   asked for over the network is the map seen looking down (js/skyview/map.js). */
(function () {
  'use strict';
  var GC = window.GC = window.GC || {};
  var R = GC.Renderer, T = GC.Terrain, S = GC.SkyScene = {};

  var CLEAR = { t: 14, td: 4, rh: 50, code: 0, low: 0, mid: 0, high: 0, precip: 0, cape: 0, vis: 60, aod: 0.05, pm25: 4, pm10: 6, wind: { s: 2, d: 250 }, gust: 3 };
  var DARK = { country: { stars: 6.5, lightPol: 0.05 }, town: { stars: 4.8, lightPol: 0.5 }, city: { stars: 3.6, lightPol: 0.9 } };
  var STILL_MS = 450, AGAIN_MS = 10000, FADE_MS = 600;      // sharpen once still; bring the sharp picture up to date (the sky turns)

  var model = null, modelKey = '', groundKey = '', starsKey = '', frame = null, map = null;
  var dirty = true, movedAt = 0, drawnAt = 0, fadeAt = 0, sharpAt = 0, times = [], canvas = null, retried = false;

  S.sharp = false;
  S.init = function (cv) {
    canvas = cv;
    R.saveScale = false;                                    // this page finds its own size; the cloud page's is left alone
    R.only = GC.FRAG_NIGHT;
    if (!R.init(cv)) return false;
    R.setQuality('high');                                   // no clouds to work through: there is time for a finer picture
    R.cloudsOn = 0;
    R.onWorld = function () { dirty = true; };              // the full shader has arrived
    return true;
  };
  S.resize = function () { R.fineStop(); R.resize(); dirty = true; };
  S.full = function () { return R.full; };

  // ---------- the stars ----------
  // A soft round dot in the star's colour (square roots, as the shader squares what it reads).
  function dot(bv) {
    var c = GC.Astro.colour(bv).map(function (v) { return Math.round(255 * Math.sqrt(v)); }).join(',');
    var cv = document.createElement('canvas'); cv.width = cv.height = 32;
    var g = cv.getContext('2d'), grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    grad.addColorStop(0, 'rgba(' + c + ',1)'); grad.addColorStop(0.45, 'rgba(' + c + ',0.85)'); grad.addColorStop(1, 'rgba(' + c + ',0)');
    g.fillStyle = grad; g.fillRect(0, 0, 32, 32);
    return cv;
  }
  // Every star down to the limit, right ascension across and declination up: one picture for any place and moment.
  function picture(limit) {
    var W = GC.settings.quality === 'low' || GC.guard.level ? 2048 : 4096, H = W / 2, perDeg = W / 360, dots = {};
    var cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    var g = cv.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'lighter';
    GC.Astro.catalog().stars.forEach(function (s) {
      if (s.mag > limit) return;
      var bv = Math.round(GC.clamp(s.bv, -0.4, 2) * 5) / 5, d = dots[bv] || (dots[bv] = dot(bv));
      var dec = Math.asin(GC.clamp(s.v[2], -1, 1)), ra = Math.atan2(s.v[1], s.v[0]);
      var x = (ra / (2 * Math.PI) + 1) % 1 * W, y = (0.5 - dec / Math.PI) * H;
      var ry = GC.clamp(0.46 - 0.05 * s.mag, 0.17, 0.56) * perDeg, rx = Math.min(ry / Math.max(Math.cos(dec), 0.005), W / 4);   // wider toward the poles, so it stays round in the sky
      g.globalAlpha = Math.min(1, Math.sqrt(1.8 * Math.pow(10, -0.23 * s.mag) / 3.96));          // fitted look: after exposure near white for the brightest, faint at magnitude 6
      [0, -W, W].forEach(function (off) { if (x + off + rx > 0 && x + off - rx < W) g.drawImage(d, x + off - rx, y - ry, 2 * rx, 2 * ry); });
    });
    return cv;
  }

  // ---------- the ground ----------
  function ground(place) {
    var key = place.lat.toFixed(2) + ',' + place.lon.toFixed(2);
    if (key === groundKey) return;
    groundKey = key; T.clearFine(); R.setTerrainFine(null);
    T.load(place, true).then(function () {
      if (key !== groundKey) return;
      R.setTerrain(T); dirty = true;
      return T.loadFine(place, true).then(function (fine) { if (fine && key === groundKey) { R.setTerrainFine(T); dirty = true; } });
    }).catch(function (e) { GC.logError('Ground: ' + e.message); });
  }

  // ---------- the map underfoot ----------
  // How far below the horizon the bottom of the view reaches, in degrees (negative: not at all).
  function down(sc) { return sc.fov / 2 - GC.deg(Math.asin(GC.clamp(sc.basis.f[2], -1, 1))); }
  function underfoot(sc) {
    if (sc.opt.map && down(sc) > 10) GC.SkyMap.load(sc.place, function (near, far, a, b, key) { R.setMap(near, far); map = { key: key, near: a, far: b }; dirty = true; });
    R.mapLook = sc.opt.map && map && map.key === GC.SkyMap.key(sc.place)
      ? [map.near, map.far, GC.lerp(0.45, 0.95, sc.day), sc.opt.see ? 0.35 : 1] : [0, 0, 0, 0];     // dimmed at night, to spare the eyes
  }
  // Is the map on screen? (The page then owes OpenStreetMap its credit line.)
  S.mapSeen = function (sc) { return R.mapLook[3] > 0 && GC.SkyMap.ok && down(sc) > 2; };

  // ---------- one picture ----------
  function toShader(v) { return [v[0], v[2], -v[1]]; }      // east, north, up -> east, up, south
  // sc: the page's scene (js/skyview/page.js): place, ms, K (J2000 -> east, north, up), basis, fov (up and down), opt.
  function compose(sc) {
    var dark = DARK[sc.opt.dark], K = sc.K;
    ground(sc.place);
    if (starsKey !== sc.opt.dark) { starsKey = sc.opt.dark; R.setStarsEq(picture(dark.stars)); }
    GC.settings.lightPol = dark.lightPol;                   // dims the Milky Way; never saved from this page
    var key = sc.place.lat + ',' + sc.place.lon + '|' + Math.floor(sc.ms / 600000) + '|' + sc.opt.daylight;
    if (key !== modelKey) { model = GC.Sky.build(GC.wx(CLEAR), sc.place, sc.ms, { hideSun: !sc.opt.daylight, noRegion: true }); modelKey = key; }
    R.place = sc.place;
    R.cam.x = 0; R.cam.z = 0; R.cam.fov = sc.fov;
    R.cam.alt = T.ceilAt(0, 0) + 0.002 + (T.isSea(0, 0) && frame ? (frame.sea[4] || 0) + frame.sea[0] * 0.75 : 0);    // the air is that of the place's own height
    R.look = { r: toShader(sc.basis.r), u: toShader(sc.basis.u), f: toShader(sc.basis.f) };
    R.setStarFrame(K[0], K[2], [-K[1][0], -K[1][1], -K[1][2]]);
    underfoot(sc);
    R.clock = performance.now() / 1000;                     // the waves
    frame = model.at((sc.ms - model.utcMs) / 1000, R.cam.alt);
    if (!sc.opt.milky && frame.ph.milkyway) frame.ph.milkyway.uMWK = 0;                        // the page's own Show settings
    if (!sc.opt.planets && frame.ph.planets) frame.ph.planets.uPlanetFlux = [0, 0, 0, 0, 0];
    R.apply(frame);
  }

  // Once per animation frame. moved: the view has changed (a finger, the phone, a setting). make(): the scene as it is now,
  // which also draws the lines and names over the picture, so the two stay together.
  S.tick = function (now, moved, make) {
    if (moved) dirty = true;
    if (!R.ok) return;
    R.poll(now - movedAt > 1500);                           // the sharp pass waits on this
    if (R.gpuBusy()) return;
    if (dirty) {
      if (now - movedAt < 500 && R.frameMs) { times.push(R.frameMs); if (times.length >= 8) { R.adapt(times.reduce(function (a, b) { return a + b; }) / times.length); times = []; } }
      dirty = false; movedAt = drawnAt = now; R.fineStop(); fadeAt = 0; S.sharp = false;
      R.resize(); retried = false;                          // back from the sharp picture's size to the moving one
      compose(make());
      if (!R.render()) dirty = true;                        // the shader is still being built
      return;
    }
    if (fadeAt) {
      var k = Math.min(1, (now - fadeAt) / FADE_MS); R.fade(k);
      if (k >= 1) {
        fadeAt = 0; sharpAt = now; S.sharp = true;
        // one slow frame (the first with a new shader) makes the renderer pick a coarse size: try once more straight away
        if (!retried && canvas.width < canvas.clientWidth) { retried = true; sharpAt = now - AGAIN_MS; }
      }
      return;
    }
    if (R.fineOn) { if (R.fineStep()) fadeAt = now; return; }
    if (!R.full) { if (now - drawnAt > AGAIN_MS) dirty = true; return; }
    if (S.sharp ? now - sharpAt > AGAIN_MS : now - movedAt > STILL_MS) { compose(make()); R.fineStart(); }
  };

  S.debug = function () {
    return { full: R.full, sharp: S.sharp, scale: R.scale, alt: R.cam.alt, map: R.mapLook[3] > 0, mapTiles: GC.SkyMap.ok,
      exposure: frame && frame.exposure, night: frame && frame.night, moonLoss: frame && frame.ph.moon && frame.ph.moon.uMoonE[2] };
  };
})();
