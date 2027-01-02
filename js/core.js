/* Generate Clouds — shared basics: version, settings, error list, small helpers. */
(function () {
  'use strict';
  var GC = window.GC = window.GC || {};
  GC.VERSION = '2.5.0';

  var KEY = 'gc.settings';
  GC.DEFAULTS = { quality: 'med', span: 60, play: 60, figures: 0, autoplay: 1, compass: 1, turn: 60, sound: 1, shake: 1, vidSize: '1920x1080', vidLen: 8, vidFps: 24, bar: 1, relief: 1, clouds: 1, lightPol: 0.2, open: 'surprise', showErrors: false };
  GC.settings = {};
  (function load() {
    var saved = {};
    try { saved = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { saved = {}; }
    Object.keys(GC.DEFAULTS).forEach(function (k) { GC.settings[k] = (k in saved) ? saved[k] : GC.DEFAULTS[k]; });
    if (!{ low: 1, med: 1, high: 1 }[GC.settings.quality]) GC.settings.quality = 'med';
    if ([15, 60, 900, 3600, 7200, 28800, 86400].indexOf(+GC.settings.span) < 0) GC.settings.span = 60;
    if ([15, 60, 120, 180, 240, 300].indexOf(+GC.settings.play) < 0) GC.settings.play = 60;
    if (+GC.settings.figures !== 1) GC.settings.figures = 0;
    if ([30, 60, 120].indexOf(+GC.settings.turn) < 0) GC.settings.turn = 60;
    if ([1, 2, 4].indexOf(+GC.settings.relief) < 0) GC.settings.relief = 1;
    if (+GC.settings.bar !== 0) GC.settings.bar = 1;
    if (+GC.settings.clouds !== 0) GC.settings.clouds = 1;
    // Light from towns, 0 (dark site) to 1 (bright city): dims the Milky Way (js/phenomena/milkyway.js). Default 0.2, rural.
    if (!(+GC.settings.lightPol >= 0 && +GC.settings.lightPol <= 1)) GC.settings.lightPol = 0.2;
    GC.settings.lightPol = +GC.settings.lightPol;
    if (GC.settings.open !== 'last') GC.settings.open = 'surprise';      // what the page opens on: a surprise (js/surprise.js) or the last place
  })();
  GC.saveSettings = function () { try { localStorage.setItem(KEY, JSON.stringify(GC.settings)); } catch (e) { /* storage blocked */ } };

  GC.store = {
    get: function (k, fallback) { try { var v = localStorage.getItem(k); return v == null ? fallback : JSON.parse(v); } catch (e) { return fallback; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  };

  GC.errors = [];
  GC.onError = null;
  GC.logError = function (msg) {
    GC.errors.push(new Date().toLocaleTimeString() + '  ' + msg);
    if (GC.errors.length > 60) GC.errors.shift();
    if (GC.onError) GC.onError();
  };
  window.addEventListener('error', function (e) { GC.logError(e.message || 'Script error'); });
  window.addEventListener('unhandledrejection', function (e) { GC.logError('Promise: ' + (e.reason && e.reason.message ? e.reason.message : e.reason)); });

  GC.clamp = function (x, a, b) { return Math.min(b, Math.max(a, x)); };
  GC.lerp = function (a, b, t) { return a + (b - a) * t; };
  // Smoothstep: 0 below a, 1 above b, eased in between (the same curve as GLSL smoothstep).
  GC.smooth = function (a, b, x) { var t = GC.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  GC.rad = function (d) { return d * Math.PI / 180; };
  GC.deg = function (r) { return r * 180 / Math.PI; };
  GC.pad = function (n) { return (n < 10 ? '0' : '') + n; };
  var POINTS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  GC.compass = function (degFromNorth) { return POINTS[Math.round((((degFromNorth % 360) + 360) % 360) / 22.5) % 16]; };
  // Web Mercator on the map-tile grid (256-pixel tiles at zoom z). Shared by the map panel and the OSM ground colours.
  var MERC_TS = 256;
  GC.merc = {
    TS: MERC_TS,
    x: function (lon, z) { return (lon + 180) / 360 * MERC_TS * Math.pow(2, z); },
    y: function (lat, z) { var s = Math.sin(GC.rad(GC.clamp(lat, -85.05, 85.05))); return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * MERC_TS * Math.pow(2, z); },
    lon: function (x, z) { return x / (MERC_TS * Math.pow(2, z)) * 360 - 180; },
    lat: function (y, z) { var n = Math.PI - 2 * Math.PI * y / (MERC_TS * Math.pow(2, z)); return GC.deg(Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)))); }
  };
  // Save a file to the device: a link is clicked, and the object URL is freed a little later.
  // In the iOS app (ios/App.swift sets gcApp) a sheet comes up and asks where to keep the file.
  GC.savedWhere = window.gcApp ? 'Choose where to keep it.' : 'Look in Downloads or Files.';
  GC.saveBlob = function (blob, name) {
    var a = document.createElement('a'), url = URL.createObjectURL(blob);
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  };
  GC.$ = function (id) { return document.getElementById(id); };

  GC.touch = (navigator.maxTouchPoints || 0) > 1;                            // an iPad says it is a Mac: ask for fingers

  // Controls and read-outs fade out when the page is left alone, and come back at a touch. The touch that brings them back
  // presses nothing: they take no taps for a moment. busy(): true while they must stay (a sheet open, a file being made).
  GC.FADE_AFTER = 10000;
  GC.autoFade = function (busy) {
    var held = {}, timer = 0, wakeTimer = 0;
    function arm() { clearTimeout(timer); timer = setTimeout(fade, GC.FADE_AFTER); }
    function typing() { var a = document.activeElement; return !!a && (a.tagName === 'SELECT' || a.tagName === 'TEXTAREA' || (a.tagName === 'INPUT' && !/range|checkbox|button/.test(a.type))); }
    function fade() { if (Object.keys(held).length || typing() || (busy && busy())) return arm(); document.body.classList.add('faded'); }
    function wake() {
      var c = document.body.classList;
      if (c.contains('faded')) { c.remove('faded'); c.add('waking'); clearTimeout(wakeTimer); wakeTimer = setTimeout(function () { c.remove('waking'); }, 450); }
      arm();
    }
    function on(type, fn) { window.addEventListener(type, fn, { capture: true, passive: true }); }
    on('pointerdown', function (e) { held[e.pointerId] = 1; wake(); });
    ['pointerup', 'pointercancel'].forEach(function (t) { on(t, function (e) { delete held[e.pointerId]; arm(); }); });
    on('blur', function (e) { if (e.target === window) held = {}; });
    ['pointermove', 'wheel', 'keydown', 'input'].forEach(function (t) { on(t, wake); });
    arm();
  };

  // A crash shows as a page that was never closed: the next one draws lighter (GC.guard.level 1 or 2) and keeps what the
  // last one was doing. Five quiet minutes give a level back.
  GC.guard = (function () {
    var KEY = 'gc.run', was = GC.store.get(KEY, null) || {}, crashed = was.open === true;
    var run = { open: true, level: GC.clamp(+was.level || 0, 0, 2), stage: 'opening', crashes: +was.crashes || 0, lastCrash: was.lastCrash || '', buildCrashes: +was.buildCrashes || 0, reloadAt: +was.reloadAt || 0 };
    function save() { GC.store.set(KEY, run); }
    function count(stage) {
      run.level = Math.min(2, run.level + 1); run.crashes++; run.lastCrash = stage;
      run.buildCrashes = stage === 'building the full picture' ? run.buildCrashes + 1 : 0;
    }
    if (crashed) count(was.stage || 'opening');
    save();
    window.addEventListener('pagehide', function () { run.open = false; save(); });
    window.addEventListener('pageshow', function () { run.open = true; save(); });
    document.addEventListener('visibilitychange', function () { run.open = !document.hidden; save(); });
    setTimeout(function () { if (run.level) { run.level--; save(); } run.buildCrashes = 0; save(); }, 5 * 60000);
    return {
      get level() { return run.level; }, get crashes() { return run.crashes; }, get lastCrash() { return run.lastCrash; },
      // twice in a row while the full shader was built: stay with the simple picture, so the app does not crash for ever
      get skipFull() { return run.buildCrashes >= 2; },
      stage: function (name) { if (run.stage !== name) { run.stage = name; save(); } },
      reset: function () { run.level = 0; run.buildCrashes = 0; run.crashes = 0; run.lastCrash = ''; save(); },
      // The 3-D view was lost: start the page again, at most once a minute. False: the caller says so instead.
      reload: function () {
        if (Date.now() - run.reloadAt < 60000) return false;
        var go = function () { run.reloadAt = Date.now(); run.open = false; save(); location.reload(); };
        if (document.hidden) document.addEventListener('visibilitychange', function () { if (!document.hidden) go(); });   // iOS takes the card away from a hidden app: not a crash
        else { count(run.stage); go(); }
        return true;
      }
    };
  })();
  // Parts not needed for the first picture: fetched after it, or when first wanted. GC.need(name) resolves when the part has run.
  var PARTS = {
    world: ['js/world.js'],                                  // the Earth picture (the biggest file)
    stars: ['js/stars_data.js', 'js/stars.js'],              // night skies and constellation figures
    osm: ['js/osm.js'],                                      // ground colours from map tiles
    weathermap: ['js/weathermap.js'],                        // weather patterns seen from high up
    climo: ['js/climo_data.js', 'js/climo.js'],              // the climate table
    notes: ['js/config.js', 'js/notes.js', 'js/cloud.js'],   // notes and the studio database
    video: ['js/video.js']                                   // time-lapse video
  };
  var needed = {};
  GC.need = function (name) {
    return needed[name] || (needed[name] = Promise.all(PARTS[name].map(function (src) {
      return new Promise(function (resolve, reject) {
        var s = document.createElement('script'); s.src = src + '?v=' + GC.VERSION; s.async = false;    // async false: run in the order listed
        s.onload = resolve; s.onerror = function () { s.remove(); delete needed[name]; reject(new Error('Could not load ' + src)); };
        document.head.appendChild(s);
      });
    })));
  };
  // How many network loads are running: a thin bar at the top of the page shows while any is.
  GC.busy = {
    n: 0,
    add: function (d) { this.n = Math.max(0, this.n + d); var el = document.getElementById('loadBar'); if (el) el.hidden = this.n === 0; }
  };
})();
