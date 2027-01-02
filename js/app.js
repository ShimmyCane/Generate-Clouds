/* Generate Clouds — the page: place and time, panels, the 24-hour time lapse or the waves clip, camera
   (pan, walk, look, orbit), saving pictures, ⚙️. */
(function () {
  'use strict';
  var GC = window.GC, $ = GC.$, R = GC.Renderer, W = GC.Weather;
  var S = {
    place: GC.PLACES[0], when: { now: true }, data: null, preset: null, ov: {}, model: null, frame: null,
    simT: 0, playing: false, drift: false, arrive: null, soft: false, restAt: 0, loops: 0, dirty: true, flash: 0, clock: 0, spot: null, pendingCam: null,
    drawnAt: 0, seq: 0, shownFor: -1, wantFetch: false, wantNow: true, ready: null, loadingKey: '', loadingJob: null, lastAct: 0,
    thunder: null, wideKey: '', nav: 'look', zone: '', regKey: '', starKey: '', satDone: false, satBusy: false, satRetry: 0, moveTimer: 0, pick: null
  };
  GC.state = S;

  // ---------- small UI helpers ----------
  function setPill(src, text) { var p = $('statusPill'); p.dataset.src = src; p.textContent = text; }
  function setSourcePill(src, why) {                          // why: the reason a forecast could not be had
    var text = { live: '🛰️ Live data', cache: '💾 Saved copy', near: '📍 Nearby weather', sample: '❔ No weather yet', atlas: '🗂️ Atlas sample' }[src] || src;
    setPill(src, why ? (src === 'sample' ? '⚠️ No weather data' : text + ' · ⚠️ no forecast') : text);
    $('statusPill').title = why || 'Where the weather numbers came from';
  }
  function placeLabel() { return S.place.name + (S.place.region ? ', ' + S.place.region : ''); }
  function fmtDur(sec) { sec = Math.max(0, Math.round(sec)); return Math.floor(sec / 60) + ':' + GC.pad(sec % 60); }
  function localAt(simT) { return S.data ? W.msToLocal(S.data.utcMs + S.data.offsetSec * 1000 + simT * 1000) : ''; }
  function fileStem() { return 'clouds_' + S.place.name.replace(/[^A-Za-z0-9]+/g, '-').toLowerCase() + '_' + localAt(S.simT).replace(/[:T]/g, '-'); }

  // ---------- playback: how much sky the time lapse covers, and how long one run takes ----------
  // The sky span is what the time lapse shows (15 s to 24 h); the playback is how long one run takes in real
  // time (15 s to 5 min). Speed = sky span / playback: 1 is real time, 0.5 is half time.
  var SPANS = [15, 60, 900, 3600, 7200, 28800, 86400], PLAYS = [15, 60, 120, 180, 240, 300];   // seconds
  var SPAN_LABELS = ['15 s', '1 min', '15 min', '1 h', '2 h', '8 h', '24 h'], PLAY_LABELS = ['15 s', '1 min', '2 min', '3 min', '4 min', '5 min'];
  function spanSec() { return +GC.settings.span || 60; }
  function playSec() { return +GC.settings.play || 60; }
  function rate() { return S.drift ? 1 : spanSec() / playSec(); }           // sky seconds per real second (left alone, the sky moves at real speed)
  function rateText(r) {
    if (Math.abs(r - 1) < 1e-6) return '1× · real time';
    if (r < 1) return (Math.round(r * 100) / 100) + '× · ' + (Math.abs(r - 0.5) < 1e-6 ? 'half time' : (1 / r).toFixed(1) + ' times slower');
    return Math.round(r) + '× · faster than real time';
  }

  // ---------- panels (collapsible, remembered per device) ----------
  function initPanels() {
    var KEY = 'gc.panels', saved = GC.store.get(KEY, {}) || {}, small = window.innerWidth < 700;
    document.querySelectorAll('.panel').forEach(function (sec) {
      var id = sec.dataset.panel, head = sec.querySelector('.panelHead');
      var open = (id in saved) ? saved[id] : (sec.dataset.open !== 'false' && !small);
      function apply(o) { sec.dataset.collapsed = String(!o); head.setAttribute('aria-expanded', String(o)); }
      apply(open);
      head.addEventListener('click', function () { open = sec.dataset.collapsed === 'true'; apply(open); saved[id] = open; GC.store.set(KEY, saved); });
    });
    var on = GC.store.get('gc.panelsOn', !small);
    function show(v) { document.body.dataset.panels = v ? 'on' : 'off'; $('panelsToggle').setAttribute('aria-expanded', String(v)); }
    show(on);
    var arm = function () {};
    $('panelsToggle').addEventListener('click', function () { on = document.body.dataset.panels !== 'on'; show(on); GC.store.set('gc.panelsOn', on); arm(); });

    // Panels minimise (the same as ☰) after 10 seconds with the pointer off them and no touch. ☰ opens them again. The saved choice is not changed.
    var idleT = 0, inside = false, panelsEl = $('panels');
    arm = function () {
      clearTimeout(idleT);
      if (!inside && document.body.dataset.panels === 'on') idleT = setTimeout(function () { show(false); }, 10000);
    };
    [panelsEl, $('bar')].forEach(function (el) {          // the bottom bar minimises with the panels
      el.addEventListener('pointerenter', function () { inside = true; arm(); });
      el.addEventListener('pointerleave', function () { inside = false; arm(); });
      el.addEventListener('pointerdown', arm);
      el.addEventListener('focusin', arm);
    });
    arm();
  }

  // ---------- the model: the 24 hours of sky, from the weather and the overrides by hand ----------
  function rebuild() {
    if (!S.data || !S.data.tl) return;
    S.model = GC.Sky.timeline(S.data.tl, S.place, S.ov);
    var ul = $('reading'); ul.textContent = '';
    S.model.reading.forEach(function (r) {
      var li = document.createElement('li'), b = document.createElement('b');
      b.textContent = r.icon + ' ' + r.head; li.appendChild(b); li.appendChild(document.createTextNode(r.text)); ul.appendChild(li);
    });
    syncAdjust();
    var label = (S.preset ? 'Atlas: ' + S.preset.name + ' · ' : '') + placeLabel() + ' · ' + S.data.localStr.replace('T', ' ');
    S.noteCtx = { item: (S.preset ? S.preset.id + '@' : '') + S.place.lat.toFixed(2) + ',' + S.place.lon.toFixed(2) + '@' + S.data.localStr, label: label };
    if (GC.Notes) GC.Notes.setContext(S.noteCtx);
    S.regKey = ''; S.starKey = ''; S.dirty = true;
  }
  function restart(autoplay) {
    endArrive(true);
    S.simT = 0; S.loops = 0;
    setPlaying(false);
    S.playWait = !!(autoplay && +GC.settings.autoplay);  // left alone for IDLE_MS, the sky starts to move
    S.lastAct = S.restAt = performance.now();
    S.dirty = true;
  }
  function setPlaying(on) {
    if (on) { GC.Audio.unlock(); if (S.simT >= spanSec()) S.simT %= spanSec(); }
    S.drift = false; S.playing = on; $('play').classList.toggle('playing', on); S.dirty = true;
  }
  function startDrift() { S.drift = S.playing = true; $('play').classList.add('playing'); passEnd = performance.now(); }     // on from here at real speed
  // Stop the clock while something is saved; returns what starts it again.
  function hold() {
    var was = S.playing, drifting = S.drift;
    setPlaying(false);
    return function () { if (!was) return; if (drifting) { startDrift(); S.dirty = true; } else setPlaying(true); };
  }

  // ---------- how the page opens ----------
  // The place's name; the sun; the clouds moving in from upwind; then rain, snow, fog and the other effects (the full
  // shader, dissolved in). Then the picture rests, and if nothing is done for IDLE_MS the sky moves on at real speed.
  var IDLE_MS = 30000, SUN_MS = 900, ARRIVE_MS = 6000, FADE_MS = 1400;
  function startArrive(wait, fromStart) {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var w = S.model.hourAt(S.simT).summary, to = GC.rad((w.windD || 270) + 180);      // the way the low clouds drift: x east, z south
    S.arrive = { t0: 0, k: 0, wait: wait, fromStart: fromStart, x: Math.sin(to), z: -Math.cos(to) };
    R.holdQuick = fromStart;                             // as the page opens: the light shader, so it is smooth and has no effects yet
  }
  // One moment of the way in: the clouds start upwind and slide to where they are, behind an edge that sweeps the sky.
  function arriveFrame(F) {
    var a = S.arrive, e = 1 - (1 - a.k) * (1 - a.k), D = 12 * (1 - e);
    F.L0w[0] -= a.x * D; F.L0w[1] -= a.z * D; F.L1w[0] -= a.x * D; F.L1w[1] -= a.z * D; F.Cw[0] -= a.x * D; F.Cw[1] -= a.z * D;
    if (!a.fromStart) F.precip[1] *= a.k;                // a later arrival uses the full shader: the rain thickens with the clouds
    R.front = [a.x, a.z, -50 + 190 * Math.pow(a.k, 1.5)];
  }
  function arriveStep(now) {
    var a = S.arrive;
    a.k = a.t0 ? GC.clamp((now - a.t0 - a.wait) / ARRIVE_MS, 0, 1) : 0;
    if (now - S.drawnAt >= 30) {
      if (a.t0) pace();                                  // before drawing: a change of size clears the picture
      compose();
      if (R.render()) { if (!a.t0) a.t0 = now; S.drawnAt = now; S.dirty = false; drawFigures(); firstPicture(); }
      if (now - uiT > 120) { uiT = now; updateUi(); }
    }
    if (a.t0 && a.k >= 1) endArrive(false);
  }
  // skipped: by a touch or a new sky; otherwise the clouds have arrived and the rest dissolves in.
  function endArrive(skipped) {
    if (!S.arrive) return;
    S.arrive = null; R.front = null; R.holdQuick = false;
    S.restAt = S.still = performance.now(); S.sharp = false;
    if (skipped || !R.full) S.dirty = !!skipped; else S.soft = true;
    hideCard(skipped ? 0 : 1500);
  }
  // Something behind the picture changed (new data, a picture loaded, the full shader): bring it in gently where the card is quick enough.
  function changed() {
    if (S.arrive) return;                                // each frame of the way in is composed afresh
    S.sharp = false;
    if (R.full && !S.playing && passMs < 2500) S.soft = true; else S.dirty = true;
  }
  // The place's name, large, while the sky is being drawn.
  function showCard() {
    $('cardPlace').textContent = '📍 ' + placeLabel();
    $('cardWhen').textContent = (S.data ? localAt(0).slice(11, 16) + ' local time' : '') + (S.preset && S.preset.surprise ? ' · ' + S.preset.name + ' (made-up weather)' : '');
  }
  var cardGone = false;
  function hideCard(after) {
    if (cardGone) return;
    cardGone = true;
    setTimeout(function () { $('card').classList.add('gone'); setTimeout(function () { $('card').hidden = true; }, 900); }, after);
  }
  // The first view faces the Sun (or a bright Moon), a little to one side.
  function faceSun() {
    var ms = S.data.utcMs, sp = GC.Sun.pos(ms, S.place.lat, S.place.lon), at = sp;
    if (sp.el < -4) { at = GC.Moon.pos(ms, S.place.lat, S.place.lon); if (!at || at.el < 5) return; }
    var halfWide = GC.deg(Math.atan(Math.tan(GC.rad(R.cam.fov / 2)) * window.innerWidth / Math.max(window.innerHeight, 1)));
    R.cam.yaw = (at.az - Math.min(22, halfWide / 2) + 360) % 360;
    R.cam.pitch = GC.clamp(at.el - 18, 12, 42);
  }

  // A loaded timeline (live, saved, sample or atlas) becomes the sky on the page.
  function showData(tl) {
    S.data = { tl: tl, source: tl.source, note: tl.note || '', archive: !!tl.archive, offsetSec: tl.offsetSec, utcMs: tl.startMs, localStr: tl.hours[0].localStr };
    $('when').value = S.data.localStr;
    showSpot();
    $('lat').value = S.place.lat.toFixed(2); $('lon').value = S.place.lon.toFixed(2);
    setSourcePill(S.preset ? 'atlas' : tl.source, S.preset ? '' : tl.why);
    $('loadNote').textContent = S.preset ? 'Made-up weather for "' + S.preset.name + '". Press Generate this sky for the real data.' : (tl.note || (tl.archive ? 'From the long-term archive: no pressure-level wind, storm energy or air quality that far back.' : ''));
    $('dataLine').textContent = (S.preset ? 'Atlas sample (made-up weather). ' : { live: 'Live from Open-Meteo: 24 hours from the start time. ', cache: 'Saved copy on this device. ', sample: 'No weather data: a plain clear sky. ', near: 'Weather from a nearby point. ' }[tl.source]) + (tl.note || '');
    document.querySelectorAll('#atlas button').forEach(function (b) { b.classList.toggle('on', !!S.preset && b.dataset.id === S.preset.id); });
    R.feature = null;
    if (S.pendingCam && !S.preset) { var c = S.pendingCam; S.pendingCam = null; R.cam.yaw = c.yaw; R.cam.pitch = c.pitch; R.cam.fov = c.fov; R.cam.alt = c.alt; R.cam.x = c.x || 0; R.cam.z = c.z || 0; setAltSlider(R.cam.alt); }
    rebuild(); syncMaker();
  }

  // The cloud grids (near the place, and wide) glide from hour to hour; the picture is redrawn only when it changes.
  function setGlide(set, cellsByHour, h, f) {
    var a = cellsByHour[h], b = cellsByHour[Math.min(h + 1, cellsByHour.length - 1)];
    if (!a) { set(null); return; }
    set(a.map(function (c, i) { var d = (b && b[i]) || c; return [GC.lerp(c[0], d[0], f), GC.lerp(c[1], d[1], f), GC.lerp(c[2], d[2], f)]; }));
  }
  // The wind over the Earth for the hour on screen, gliding between hours (three layers, each its own picture).
  function lerpWind(a, b, f) {
    var out = {};
    ['L', 'M', 'H'].forEach(function (k) {
      var x = a[k], y = (b && b[k]) || x, z = new Float32Array(x.length);
      for (var i = 0; i < x.length; i++) z[i] = GC.lerp(x[i], y[i], f);
      out[k] = z;
    });
    return out;
  }
  function applyRegional(force) {
    var tl = S.data && S.data.tl; if (!tl) return;
    var last = tl.hours.length - 1, h = GC.clamp(Math.floor(S.simT / 3600), 0, last), f = GC.clamp(S.simT / 3600 - h, 0, 1);
    // Where there is no regional data (an Atlas scene, offline, a saved sample), the climate table fills in the sky around the place (js/climo.js); live data wins whenever it is there.
    var reg = tl.series && tl.series.region, wide = tl.wide;
    if (!reg && !S.ov.noRegion && GC.Climo && GC.Climo.ready()) reg = tl.climoReg || (tl.climoReg = GC.Climo.region(S.place, tl, W.REGION));
    if (!wide && !S.ov.noRegion && GC.Climo && GC.Climo.ready()) wide = tl.climoWide || (tl.climoWide = GC.Climo.region(S.place, tl, W.REGION_WIDE));
    var key = h + ':' + Math.round(f * 20) + ':' + (wide ? (tl.wide ? 1 : 2) : 0) + ':' + (tl.series && tl.series.region ? 1 : reg ? 2 : 0) + ':' + (tl.series && tl.series.wind ? 1 : 0);
    if (key === S.regKey && !force) return;
    S.regKey = key;
    if (reg) setGlide(R.setRegion, reg, h, f); else if (R.regionOn) R.setRegion(null);
    if (wide) setGlide(R.setRegion2, wide, h, f); else if (R.region2On) R.setRegion2(null);
    if (tl.series && tl.series.wind && tl.series.wind[h]) R.setWind(lerpWind(tl.series.wind[h], tl.series.wind[Math.min(h + 1, last)], f), S.place);
    else if (R.windOn) R.setWind(null, null);
  }
  // The Earth's wind and the wide region (2000 km) are fetched only when the camera is high enough to see them.
  function maybeWide() {
    var tl = S.data && S.data.tl;
    if (!tl || S.preset || tl.source !== 'live' || R.cam.alt < 8) return;
    var place = S.place;
    function mine(got) { return got && S.place === place && S.data && S.data.tl === tl; }
    // the wind over the whole Earth: it moves the clouds from 10 km up, so it is only asked for near that height
    if (!tl.windAsked) { tl.windAsked = true; W.windSeries(tl.startMs).then(function (w) { if (mine(w)) { tl.series = tl.series || {}; tl.series.wind = w; S.regKey = ''; S.dirty = true; } }); }
    if (R.cam.alt >= 15 && !tl.wideAsked) { tl.wideAsked = true; W.gridSeries(place, tl.startMs, W.REGION_WIDE).then(function (cells) { if (mine(cells)) { tl.wide = cells; S.regKey = ''; S.dirty = true; } }); }
  }

  // The night sky: the bright stars for the hour on screen (redrawn at each hour, as the sky turns).
  function applyStars() {
    if (!S.data) return;
    if (!GC.Stars) { GC.need('stars').then(function () { S.dirty = true; }, lost); return; }
    var hour = S.data.utcMs + Math.floor(S.simT / 3600) * 3600000, key = S.place.lat.toFixed(2) + ',' + S.place.lon.toFixed(2) + '@' + Math.floor(hour / 3600000);
    if (key === S.starKey) return;
    S.starKey = key; R.setStars(GC.Stars.setSky(S.place, hour));
  }
  // The satellite cloud picture, once the camera is high enough to see the whole Earth (yesterday's picture, then the day before).
  function maybeSat() {
    if (R.cam.alt < 20 || S.satDone || S.satBusy || Date.now() < S.satRetry) return;
    S.satBusy = true;
    var days = [1, 2], tries = [];
    days.forEach(function (d) { tries.push(new Date(Date.now() - d * 86400000).toISOString().slice(0, 10)); });
    (function next(i) {
      if (i >= tries.length) { S.satBusy = false; S.satRetry = Date.now() + 10 * 60000; GC.logError('Satellite picture: no picture for the last two days'); return; }
      W.satellite(tries[i]).then(function (cv) { R.setSat(cv); S.satDone = true; S.satBusy = false; S.dirty = true; }, function (e) {
        if (i === tries.length - 1) { S.satBusy = false; S.satRetry = Date.now() + 10 * 60000; GC.logError('Satellite picture: ' + e.message + '. Using the model\'s own cover.'); }
        else next(i + 1);
      });
    })(0);
  }

  // The weather patterns seen from high up (js/weathermap.js): made once a day of sky, only when the camera is up there.
  function maybeWx() {
    R.wxW = R.wxOn && R.cloudsOn !== 0 ? GC.smooth(2.5, 14, R.cam.alt) : 0;
    if (R.cam.alt < 2 || !S.data) return;
    var now = S.data.utcMs + S.simT * 1000, day = Math.floor(now / 86400000);
    if (S.wx) { R.wxHours = (now / 86400000 - S.wx.day - 0.5) * 24;
      // read at the place with the same drift the shader uses (wxAt), so the pattern adds nothing right there
      var drift = GC.lerp(-0.0035, 0.0058, GC.smooth(0.35, 0.75, Math.abs(GC.rad(S.place.lat)))) * R.wxHours;
      R.wxP0 = GC.WxMap.at(S.wx, S.place.lat, S.place.lon - GC.deg(drift)); }
    if (S.wxBusy || Date.now() < S.wxRetry || (S.wx && S.wx.day === day)) return;
    S.wxBusy = true;
    GC.need('weathermap').then(function () {
      GC.WxMap.make(day, function (map) { S.wx = map; S.wxBusy = false; R.setWx(map); S.dirty = true; });
    }, function (e) { S.wxBusy = false; S.wxRetry = Date.now() + 60000; lost(e); });
  }

  // ---------- the ground and the map colours around the place ----------
  function loadMapColours(place) {
    if (!GC.Terrain.fineSpan) { R.clearOsm(); return; }
    var span = GC.Terrain.fineSpan;
    GC.need('osm').then(function () { return GC.Osm.load(place, span); }).then(function (data) {
      if (S.place !== place) return;
      if (data) R.setOsm(data, GC.Osm.T); else R.clearOsm();
      S.dirty = true;
    });
  }

  // ---------- loading the sky ----------
  // The page asks nothing of the weather service as it opens, or after a drag across the land: it draws what is on the device
  // (GC.Weather.quick) and fetches once it has been left alone for QUIET_MS. A sky chosen by hand (a place, a time, Generate) is fetched at once.
  var QUIET_MS = 4000;
  function dropFetches() { S.seq++; S.wantFetch = false; S.ready = null; S.loadingKey = ''; }
  function ground(savedOnly) { S.groundJob = loadGround(savedOnly).then(function () { if (!savedOnly) loadMapColours(S.place); }); }
  // A new sky, from the start of its 24 hours, on the ground the device already has.
  function freshSky(tl) { showData(tl); restart(true); R.place = S.place; S.onGround = false; }

  // Put a fetched sky on the page. If one of the same place and time is there, the view, the slider and the hand settings stay.
  function arrive(tl) {
    var now = S.data && S.data.tl;
    if (tl === now) { rebuild(); return; }                  // the sea and the cloud grids have been added to the sky on the page
    if (tl.source !== 'live' && tl.note) GC.logError('Weather: ' + tl.note);
    if (now && S.shownFor === S.seq) {
      // a failed fetch never replaces a sky with weather in it by an empty one
      if (tl.source === 'live' || (now.source === 'sample' && tl.source !== 'sample')) {
        var was = S.model && S.model.hourAt(S.simT).summary, empty = now.source !== 'live' && was && was.low + was.mid + was.high < 0.1;
        showData(tl); ground(false);
        if (empty && R.full && !S.playing) startArrive(0, false); else { S.dirty = false; changed(); }     // live clouds onto an empty sky move in
      }
      else { setSourcePill(S.data.source, tl.why); $('loadNote').textContent = tl.why + '. ' + S.data.note; }
    } else { freshSky(tl); S.shownFor = S.seq; ground(false); }
  }

  function loadSky() {
    var place = S.place, when = S.when, key = JSON.stringify([place.lat, place.lon, when]);
    if (S.loadingKey === key) return S.loadingJob;                        // already on its way
    dropFetches(); var seq = S.seq;
    S.preset = null; S.ov = {}; orbitOff(); R.cam.x = 0; R.cam.z = 0;
    GC.store.set('gc.last', { place: place, when: when });
    var saved = W.quick(place, when);
    if (saved.source !== 'sample') { freshSky(saved); S.shownFor = seq; ground(true); }      // something to look at while it loads
    setPill('loading', '⏳ Loading');
    function got(tl) { if (seq === S.seq) arrive(tl); }
    S.loadingKey = key;
    S.loadingJob = W.timeline(place, when, got).then(function (tl) { got(tl); if (seq === S.seq) S.loadingKey = ''; }, function (e) {
      if (seq !== S.seq) return;
      S.loadingKey = ''; GC.logError('Weather: ' + e.message); setPlaying(false); setPill('sample', '⚠️ Check');
    });
    return S.loadingJob;
  }
  GC.loadSky = loadSky;

  // The first picture: what the device has, no request. The fetch waits for a quiet moment (tick).
  function showSaved() {
    dropFetches(); S.preset = null; S.ov = {};
    freshSky(W.quick(S.place, S.when)); S.shownFor = S.seq; ground(true);
    S.wantFetch = true;
    $('loadNote').textContent = S.data.note + ' Live data is fetched when the page is left alone for a few seconds.';
  }
  // Called from tick once the page is quiet: fetch, and hold what arrives until it is quiet again.
  function fetchWhenQuiet() {
    var seq = ++S.seq; S.shownFor = seq; S.wantFetch = false; S.wantNow = false;
    function hold(tl) { if (seq === S.seq) S.ready = tl; }
    setPill('loading', '⏳ Fetching');
    W.timeline(S.place, S.when, hold).then(function (tl) { hold(tl); loadNow(false); }, function (e) { GC.logError('Weather: ' + e.message); });
  }

  // After a drag across the land the weather on the page is from close by: keep it, and fetch for the new point when the page is left alone.
  function movePlace(p) {
    var tl = S.data && S.data.tl; if (!tl) { setPlace(p); return; }
    dropFetches(); S.shownFor = S.seq;
    S.place = { name: p.name, region: '', lat: p.lat, lon: p.lon, city: false }; R.place = S.place; GC.Map.setPlace(S.place);
    if (!S.preset) {
      var kept = {}; Object.keys(tl).forEach(function (k) { kept[k] = tl[k]; }); kept.why = '';
      if (kept.source === 'live') { kept.source = 'near'; kept.note = 'The weather of the point you came from. This point\'s own is fetched when the page is left alone.'; }
      kept.series = null; kept.wide = null; kept.wideAsked = false; kept.windAsked = false; kept.climoReg = null; kept.climoWide = null;       // the grids were centred on the old point
      GC.store.set('gc.last', { place: S.place, when: S.when });
      showData(kept); S.wantFetch = true;
    }
    ground(true);
  }

  function setPlace(p) {
    var place = { name: p.name || 'Chosen point', region: p.region || '', lat: GC.clamp(+p.lat, -89.9, 89.9), lon: ((+p.lon + 540) % 360) - 180, city: !!p.city };
    S.place = place; R.place = place;
    $('searchResults').textContent = ''; $('mapGo').hidden = true; GC.Map.setPlace(S.place);
    return loadSky();
  }

  // Start the 24 hours at the atlas sample's sun time, with the same made-up weather each hour.
  function usePreset(p) {
    if (p.cam.toward === 'sky' && !GC.Stars) { GC.need('stars').then(function () { usePreset(p); }, lost); return; }    // it faces a point among the stars
    dropFetches();
    var ap = p.place || GC.ATLAS_PLACE, moved = !!ap && (S.place.lat !== ap.lat || S.place.lon !== ap.lon);          // p.place: a scene that needs its own ground (fog: a valley, a coast), a well-known city
    if (moved) { S.place = { name: ap.name, region: ap.region, lat: ap.lat, lon: ap.lon, city: !!ap.city }; R.place = S.place; S.data = null; GC.Map.setPlace(S.place); }
    var off = S.data ? S.data.offsetSec : W.guessOffset(S.place.lon);
    var day = (S.data && !p.moon ? S.data.localStr : W.msToLocal(Date.now() + off * 1000)).slice(0, 10);          // a Moon scene always searches from today, not from the last scene's date
    var dayStart = W.localToMs(day + 'T00:00') - off * 1000;
    var kind = p.sun === 'day' ? 'noon' : p.sun, ms = GC.Sun.find(kind, dayStart, S.place.lat, S.place.lon) || GC.Sun.find('noon', dayStart, S.place.lat, S.place.lon);
    if (p.sun === 'day') ms -= 2.5 * 3600000;        // mid-morning light shows the shapes better than high noon
    if (p.shiftH) ms += p.shiftH * 3600000;          // a surprise (js/surprise.js): another hour of the day
    if (p.moon) { var mm = GC.Moon.findPreset(p, kind, dayStart, S.place.lat, S.place.lon); if (mm != null) { ms = mm; } }   // a Moon scene: the next day (within 30) with the wanted Moon (js/phenomena/moon.js)
    S.preset = p; S.ov = JSON.parse(JSON.stringify(p.ov || {})); R.setRegion(null); R.setRegion2(null); R.regionOn = 0; R.region2On = 0;
    orbitOff(); R.cam.x = 0; R.cam.z = 0;
    R.cam.alt = p.cam.alt; R.cam.pitch = p.cam.pitch; R.cam.fov = p.cam.fov || 70;
    var sp = GC.Sun.pos(ms, S.place.lat, S.place.lon);
    var mp = p.cam.toward === 'moon' ? GC.Moon.pos(ms, S.place.lat, S.place.lon) : null;       // toward 'moon': face it, and look at its height less cam.below degrees
    if (mp) R.cam.pitch = GC.clamp(mp.el - (p.cam.below || 0), 0, 85);
    // toward 'planet' (cam.planet: a planet's name) or 'sky' (cam.ra, cam.dec in degrees): face that point of the sky at this moment (js/planets.js, js/stars.js)
    var sk = null;
    if (p.cam.toward === 'planet') { GC.Planets.list(ms, S.place.lat, S.place.lon).forEach(function (q) { if (q.name === p.cam.planet) sk = { alt: q.alt, az: q.az }; }); }
    if (p.cam.toward === 'sky') sk = GC.Stars.altaz(p.cam.ra, p.cam.dec, S.place.lat, S.place.lon, ms);
    if (sk) R.cam.pitch = GC.clamp(sk.alt - (p.cam.below || 0), 0, 85);
    R.cam.yaw = mp ? mp.az : sk ? sk.az : p.cam.toward === 'sun' ? sp.az : p.cam.toward === 'away' ? (sp.az + 180) % 360 : (sp.az + 110) % 360;
    R.cam.yaw = (R.cam.yaw + (p.cam.turn || 0) + 360) % 360;                 // cam.turn: degrees to the right of that direction (a scene that wants the sun just out of frame)
    setAltSlider(R.cam.alt);
    if (S.ov.form) { if (S.ov.form.az == null) S.ov.form.az = R.cam.yaw; S.ov.form.t0 = ms; } else S.ov.noForms = true;
    showData(W.sampleTimeline(p.wx, ms, off));
    restart(true);
    if (moved) { S.onGround = false; S.groundJob = loadGround().then(function () { loadMapColours(S.place); }); }
    if (p.cam.orbit) { orbitOn(p.cam.orbit); if (+GC.settings.autoplay) setTurning(true); }
  }
  GC.usePreset = function (id) { var p = GC.PRESETS.filter(function (x) { return x.id === id; })[0]; if (p) usePreset(p); };

  // ---------- the ground and the region around the place ----------
  function showSpot() {
    var sp = S.spot, T = GC.Terrain;
    $('placeNow').textContent = placeLabel();
    $('spotKind').textContent = !sp ? '' : sp.kind + (sp.kind === 'Open water' ? '' : ' · ground ' + Math.round(sp.height * 1000) + ' m') + (T.source === 'made-up' ? ' · made-up land (no ground data)' : '');
    var w = T.source === 'data' ? T.bearing('water', R.cam.x, R.cam.z) : null, h = T.source === 'data' ? T.bearing('high', R.cam.x, R.cam.z) : null;
    $('faceWater').hidden = !w; $('faceHigh').hidden = !h || !sp || sp.kind === 'Open water';
    if (w) $('faceWater').textContent = 'Face the water (' + (w.dist < 1 ? 'here' : Math.round(w.dist) + ' km ' + GC.compass(w.deg)) + ')';
  }
  function loadGround(savedOnly) {
    var place = S.place, key = place.lat.toFixed(2) + ',' + place.lon.toFixed(2);
    if (GC.Terrain.key === key && GC.Terrain.source === 'data') { S.spot = GC.Terrain.classify(); showSpot(); return GC.Terrain.fineTex ? Promise.resolve() : GC.Terrain.loadFine(place, savedOnly).then(function (f) { if (f && S.place === place) { R.setTerrainFine(f); S.spot = f.classify(); showSpot(); S.dirty = true; } }); }
    var stand = S.onGround;                              // a camera standing on the ground follows the ground when it changes
    if (GC.Terrain.key !== key) {                          // another place: flat land until its own arrives
      GC.Terrain.clearFine(); R.setTerrainFine(null);
      GC.Terrain.flat(place); R.setTerrain(GC.Terrain); S.spot = null; showSpot(); if (stand) R.cam.alt = 0;
    }
    return GC.Terrain.load(place, savedOnly).then(function (T) {
      if (S.place !== place) return;
      if (S.onGround) R.cam.alt = 0;
      R.setTerrain(T); S.spot = T.classify(); showSpot(); S.dirty = true; refogIfGround();
      return GC.Terrain.loadFine(place, savedOnly);
    }).then(function (f) {
      if (!f || S.place !== place) return;
      R.setTerrainFine(f); S.spot = f.classify(); showSpot(); S.dirty = true; refogIfGround();
    });
  }
  // Fog reads the valley floor and relief of the ground (js/phenomena/fog.js): when a better height map arrives, build the sky again once.
  function refogIfGround() { if ((GC.Fog && GC.Fog.needsRebuild()) || (GC.Forms && GC.Forms.needsRebuild())) rebuild(); }
  // ---------- orbit: circle a point in the clouds ----------
  // The camera sits D km from a centre point, phi degrees above it, on bearing th from it, and looks at it.
  // Look (two fingers) turns the view while it orbits: yawOff and pitchOff.
  var O = { on: false, fx: 0, fz: 0, hF: 2, D: 20, phi: 20, th: 180, turning: false, turned: 0, yawOff: 0, pitchOff: 0 };
  GC.orbit = O;
  function orbitApply() {
    var ph = GC.rad(O.phi), th = GC.rad(O.th), r = O.D * Math.cos(ph);
    R.cam.alt = Math.max(0.01, O.hF + O.D * Math.sin(ph));
    R.cam.x = O.fx + r * Math.sin(th); R.cam.z = O.fz - r * Math.cos(th);
    R.cam.yaw = (O.th + 180 + O.yawOff + 360) % 360; R.cam.pitch = GC.clamp(-O.phi + O.pitchOff, -89, 89);
    setAltSlider(R.cam.alt); S.dirty = true;
  }
  function orbitButtons() {
    $('orbitBtn').classList.toggle('on', O.on); $('orbitBtn').setAttribute('aria-pressed', String(O.on));
    $('turnBtn').hidden = !O.on; $('turnBtn').classList.toggle('on', O.turning); $('turnBtn').setAttribute('aria-pressed', String(O.turning));
    $('turnBtn').textContent = O.turning ? 'Stop' : 'Turn';
  }
  function setTurning(on) { O.turning = on && O.on; O.turned = 0; orbitButtons(); S.dirty = true; }
  function orbitOn(fixed) {
    var m = S.model && S.model.hourAt(S.simT).summary;
    O.hF = fixed ? fixed.hF : m ? m.lowBase + Math.min(m.lowTop - m.lowBase, 3) / 2 : 2;
    if (fixed) { O.fx = fixed.fx; O.fz = fixed.fz; O.D = fixed.D; O.phi = fixed.phi; O.th = (R.cam.yaw + 180) % 360; }
    else {
      var top = m ? Math.min(m.lowTop, m.lowBase + 4) : 3;
      if (R.cam.alt < top + 1) R.cam.alt = top + 4;                       // orbiting is for the air: start above the low cloud
      var up = R.cam.alt - O.hF, r0 = R.cam.pitch < -3 ? up / Math.tan(GC.rad(-R.cam.pitch)) : 2.5 * up;
      r0 = GC.clamp(r0, 6, 220);
      var y = GC.rad(R.cam.yaw);
      O.fx = R.cam.x + r0 * Math.sin(y); O.fz = R.cam.z - r0 * Math.cos(y);
      O.th = (R.cam.yaw + 180) % 360; O.D = Math.hypot(r0, up); O.phi = GC.clamp(GC.deg(Math.atan2(up, r0)), 2, 88);
    }
    O.yawOff = 0; O.pitchOff = 0;
    O.on = true; O.turning = false; orbitApply(); orbitButtons();
  }
  function orbitOff() { O.on = false; O.turning = false; O.yawOff = 0; O.pitchOff = 0; orbitButtons(); }
  // Orbit a point that is already known (a tapped cloud): fx, fz in km from the place, hF its height in km.
  function orbitTo(fx, fz, hF) {
    var dx = fx - R.cam.x, dz = fz - R.cam.z, dh = R.cam.alt - hF, r = Math.hypot(dx, dz);
    O.fx = fx; O.fz = fz; O.hF = hF; O.D = GC.clamp(Math.hypot(r, dh), 0.5, 600);
    O.phi = GC.clamp(GC.deg(Math.atan2(dh, Math.max(r, 1e-6))), 2, 88);
    O.th = (GC.deg(Math.atan2(dx, -dz)) + 360) % 360;
    O.yawOff = 0; O.pitchOff = 0; O.on = true; O.turning = false;
    orbitApply(); orbitButtons(); S.dirty = true;
  }

  // In the clouds: the air between a cloud layer's base and top (with a little margin).
  function inCloudBand() {
    var m = S.model && S.model.hourAt(S.simT).summary; if (!m) return false;
    var a = R.cam.alt, bands = [];
    if (m.low > 0.02) bands.push([m.lowBase - 0.3, m.lowTop + 0.3]);
    if (m.mid > 0.02) bands.push([m.midBase - 0.3, m.midBase + 1.8]);
    if (m.high > 0.02) bands.push([m.highH - 0.5, m.highH + 0.5]);
    return bands.some(function (b) { return a >= b[0] && a <= b[1]; });
  }
  // What one finger does here: orbit in the clouds, walk on the ground, pan across the Earth high up.
  // The mode is chosen with the buttons in the bar: look (the default), walk (on the ground), orbit (a cloud) or pan (high up).
  // Which buttons show depends on the height: ground, air (in the atmosphere) or space.
  function zoneOf() { return S.onGround ? 'ground' : R.cam.alt >= 40 ? 'space' : 'air'; }
  function gestureMode() { return S.nav; }
  function setNav(m) {
    if (m !== 'orbit' && O.on) orbitOff();
    S.nav = m; syncNav(); S.dirty = true;
  }
  // The buttons for the current height: look everywhere; walk on the ground; orbit in the air; pan and clouds in space.
  function syncNav() {
    var z = zoneOf();
    if (z !== S.zone) { S.zone = z; S.nav = z === 'space' ? 'pan' : 'look'; if (S.nav !== 'orbit' && O.on) orbitOff(); }
    document.querySelectorAll('[data-zones]').forEach(function (b) {
      b.hidden = b.dataset.zones.split(' ').indexOf(z) < 0;
      if (b.dataset.nav) { b.classList.toggle('on', b.dataset.nav === S.nav); b.setAttribute('aria-pressed', String(b.dataset.nav === S.nav)); }
    });
    $('orbitBtn').classList.toggle('on', O.on || S.nav === 'orbit');
    $('cloudChip').classList.toggle('on', !!+GC.settings.clouds);
    $('cloudChip').textContent = +GC.settings.clouds ? '☁️ Clouds on' : '☁️ Clouds off';
  }

  // Tap a cloud: the point where the tap's direction meets the cloud layer. Orbit around it and say what it is.
  var TYPE_NAMES = { altocumulus: 'Altocumulus', altostratus: 'Altostratus', cirrus: 'Cirrus', cirrostratus: 'Cirrostratus', cirrocumulus: 'Cirrocumulus' };
  function pickAt(px, py) {
    var m = S.model && S.model.hourAt(S.simT); if (!m) return;
    var s = m.summary, t = m.types, layer = null, shape = m.formKind && GC.Forms.KINDS[m.formKind];
    if (s.low > 0.02) layer = { H: (s.lowBase + s.lowTop) / 2, base: s.lowBase, top: s.lowTop, name: GC.LOW_TYPES[t.low].name };
    else if (s.mid > 0.02) layer = { H: s.midBase + 0.6, base: s.midBase, top: s.midBase + 1.2, name: TYPE_NAMES[t.mid] || 'Mid cloud' };
    else if (s.high > 0.02) layer = { H: s.highH, base: s.highH - 0.2, top: s.highH + 0.2, name: TYPE_NAMES[t.high] || 'High cloud' };
    if (layer && shape && (m.formKind === 'lenticular') === (s.low <= 0.02)) layer.name = shape.name;
    if (!layer) { S.pick = 'No cloud in the data at this hour. Turn on the clouds, or move to where there is some.'; setPickText(); return; }
    // Where the tap's direction meets the layer; when it misses (the tap is above or below a layer the camera is in),
    // a point 4 km along the direction, held inside the layer.
    var d = R.ray(px, py), k = (layer.H - R.cam.alt) / d[1], H = layer.H;
    if (!(k > 0.05 && k < 400)) {
      k = 4; H = GC.clamp(R.cam.alt + d[1] * k, layer.base, layer.top);
      if (H === layer.base || H === layer.top) H = (layer.base + layer.top) / 2;
    }
    var fx = R.cam.x + d[0] * k, fz = R.cam.z + d[2] * k;
    orbitTo(fx, fz, H);
    layer = Object.assign({}, layer, { H: H });
    S.pick = layer.name + ' · base ' + km(layer.base) + ', top ' + km(layer.top) + ' · ' + km(k) + ' away. Drag to go around it.';
    setPickText();
  }
  function km(x) { return x < 1 ? Math.round(x * 1000) + ' m' : x.toFixed(1) + ' km'; }
  function setPickText() { var el = $('pick'); el.hidden = !S.pick; el.textContent = S.pick || ''; }

  // ---------- walk and pan: drag the world, as in a map ----------
  // Walking on the ground moves the camera across the ground (metres a pixel, scaled by the zoom).
  // High up, the drag moves the view across the Earth; when the drag ends, the new centre becomes the place.
  function moveBy(dx, dy, perPx) {
    var y = GC.rad(R.cam.yaw), fx = Math.sin(y), fz = -Math.cos(y), rx = Math.cos(y), rz = Math.sin(y);
    R.cam.x += (fx * dy - rx * dx) * perPx; R.cam.z += (fz * dy - rz * dx) * perPx;
  }
  // The height of a camera standing at a point: never under the ground or the waves (over water, 2 m above the highest crest and above the tide).
  function floorAt(x, z) {
    var sea = GC.Terrain.isSea(x, z) && S.frame;
    return GC.Terrain.ceilAt(x, z) + 0.002 + (sea ? (S.frame.sea[4] || 0) + S.frame.sea[0] * 0.75 : 0);
  }
  function walk(dx, dy, perPx) { moveBy(dx, dy, perPx); R.cam.alt = floorAt(R.cam.x, R.cam.z); }     // feet stay on the ground, downhill too
  function walkBy(dx, dy) { walk(dx, dy, 0.003 * (R.cam.fov / 70)); }
  function panBy(dx, dy) {
    var h = Math.max(document.getElementById('sky').clientHeight, 1);
    moveBy(dx, dy, Math.max(R.cam.alt, 0.3) * 2 * Math.tan(GC.rad(R.cam.fov) / 2) / h);
  }
  // The place follows the view: the centre becomes the new place, and the view stays where it is.
  function commitMove() {
    clearTimeout(S.moveTimer); S.moveTimer = 0;
    var dx = R.cam.x, dz = R.cam.z; if (Math.hypot(dx, dz) < 0.3) return;
    var lat = GC.clamp(S.place.lat - dz / 111.19, -89.9, 89.9), east = S.place.lon + dx / (111.19 * Math.max(Math.cos(GC.rad(S.place.lat)), 0.05));   // as the renderer drew it
    var lon = (((east + 180) % 360) + 360) % 360 - 180;
    R.cam.x = 0; R.cam.z = 0;
    movePlace({ name: 'Point ' + lat.toFixed(2) + ', ' + lon.toFixed(2), lat: lat, lon: lon });
  }
  function scheduleCommit(ms) { clearTimeout(S.moveTimer); S.moveTimer = setTimeout(commitMove, ms); }

  // ---------- time bar and camera height ----------
  function altText(a) { return '✈️ ' + (a < 1 ? Math.round(a * 1000) + ' m' : a < 20 ? a.toFixed(1) + ' km' : Math.round(a) + ' km'); }
  // The height slider runs 0..1. The first four fifths map to 0..400 km on a cube curve, so the first third covers the weather;
  // the rest climbs to 12,000 km, where the whole Earth and its weather systems are in view.
  var ALT_MID = 400, ALT_MAX = 12000, KNEE = 0.8;
  function altFromSlider(s) { return s <= KNEE ? Math.max(0.002, ALT_MID * Math.pow(s / KNEE, 3)) : ALT_MID * Math.pow(ALT_MAX / ALT_MID, (s - KNEE) / (1 - KNEE)); }
  function setAltSlider(a) { $('alt').value = a <= ALT_MID ? KNEE * Math.cbrt(Math.max(a, 0) / ALT_MID) : KNEE + (1 - KNEE) * Math.log(Math.min(a, ALT_MAX) / ALT_MID) / Math.log(ALT_MAX / ALT_MID); }
  // Far out, the Earth is below: from 400 to 900 km the view tips down to it and turns north up, and back again on the way down.
  var TIP_ALT = 400, FAR_ALT = 900, nearView = null;
  function tipForHeight(was, now) {
    if (was <= TIP_ALT && now <= TIP_ALT) return;
    if (was >= FAR_ALT && now >= FAR_ALT) return;                        // out there, look where you like
    if (was <= TIP_ALT) nearView = { yaw: R.cam.yaw, pitch: R.cam.pitch };
    var v = nearView || { yaw: R.cam.yaw, pitch: -38 }, w = GC.smooth(TIP_ALT, FAR_ALT, now);
    R.cam.yaw = (v.yaw - (((v.yaw + 180) % 360) - 180) * w + 360) % 360;      // the short way round to north
    R.cam.pitch = v.pitch + (-90 - v.pitch) * w;
  }
  function syncPlayback() {
    var tm = $('time'); tm.max = spanSec(); tm.step = Math.max(0.1, spanSec() / 600);
    if (S.simT > spanSec()) S.simT = 0;
    $('speedLabel').textContent = rateText(rate());
  }
  function initBar() {
    $('play').addEventListener('click', function () { setPlaying(!S.playing); });
    $('rewind').addEventListener('click', function () { S.simT = 0; S.loops = 0; S.dirty = true; });   // Restart: back to the start of the sky
    $('time').addEventListener('input', function () { S.simT = +$('time').value; if (S.playing) setPlaying(false); S.dirty = true; });
    document.querySelectorAll('[data-nav]').forEach(function (b) {
      b.addEventListener('click', function () {
        var m = b.dataset.nav;
        if (m === 'orbit') { if (!O.on) orbitOn(null); setNav('orbit'); }
        else setNav(m);
        S.dirty = true;
      });
    });
    $('alt').addEventListener('input', function () {
      var was = R.cam.alt;
      R.cam.alt = altFromSlider(+$('alt').value);
      tipForHeight(was, R.cam.alt);
      if (O.on) { var r = O.D * Math.cos(GC.rad(O.phi)), up = Math.max(R.cam.alt - O.hF, r * 0.035); O.phi = GC.clamp(GC.deg(Math.atan2(up, r)), 2, 88); O.D = Math.hypot(r, up); R.cam.pitch = -O.phi + O.pitchOff; }
      S.dirty = true;
    });
    document.querySelectorAll('[data-alt]').forEach(function (b) {
      b.addEventListener('click', function () {
        var m = S.model && S.model.hourAt(S.simT).summary, k = b.dataset.alt;
        orbitOff();
        var was = R.cam.alt, a = k === 'ground' ? 0.002 : k === 'space' ? 250 : k === 'earth' ? 9000 : !m ? 2 : k === 'inside' ? (m.lowBase + Math.min(m.lowTop, m.lowBase + 1.2)) / 2 : Math.min(12.5, Math.min(m.lowTop, m.lowBase + 3) + 1.2);
        R.cam.alt = a; setAltSlider(a);
        tipForHeight(was, a);
        if (k === 'space') { R.cam.pitch = -38; R.cam.fov = 75; syncAdjust(); }
        else if (k === 'earth') { R.cam.pitch = -90; R.cam.fov = 70; syncAdjust(); }
        else if (k === 'above') R.cam.pitch = Math.min(R.cam.pitch, -6); else if (k === 'ground' && R.cam.pitch < 5) R.cam.pitch = 15;
        S.dirty = true;
      });
    });
    $('cloudChip').addEventListener('click', function () { GC.settings.clouds = +GC.settings.clouds ? 0 : 1; GC.saveSettings(); R.cloudsOn = +GC.settings.clouds; renderSettings(); S.dirty = true; });
    syncPlayback();
  }

  // ---------- look: one finger moves (pan, walk, orbit), two fingers turn the view, pinch zooms ----------
  function initLook() {
    var cv = $('sky'), pts = {}, pinch = 0, moved = 0, tapStart = 0, mouseLook = false;
    function n() { return Object.keys(pts).length; }
    function dist() { var k = Object.keys(pts), a = pts[k[0]], b = pts[k[1]]; return Math.hypot(a.x - b.x, a.y - b.y); }
    function local(e) { var r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    cv.addEventListener('pointerdown', function (e) {
      pts[e.pointerId] = { x: e.clientX, y: e.clientY }; try { cv.setPointerCapture(e.pointerId); } catch (x) { /* synthetic pointer */ }
      cv.classList.add('drag');
      if (n() === 1) { moved = 0; tapStart = Date.now(); mouseLook = e.shiftKey || e.button === 2; }
      if (n() === 2) { pinch = dist(); }
    });
    cv.addEventListener('pointermove', function (e) {
      var p = pts[e.pointerId]; if (!p) return;
      var dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
      var k = R.cam.fov / Math.max(cv.clientHeight, 1);
      var mode = (n() === 2 || mouseLook) ? 'look' : gestureMode();
      if (mode === 'orbit') { if (!O.on) orbitOn(null); O.th = (O.th - dx * 0.3 + 360) % 360; O.phi = GC.clamp(O.phi + dy * 0.2, 2, 88); orbitApply(); }
      else if (mode === 'walk' && S.onGround) { walkBy(dx, dy); scheduleCommit(900); }
      else if (mode === 'pan') { panBy(dx, dy); scheduleCommit(500); }
      else {                                                    // look: turn the view
        if (O.on) { O.yawOff = (O.yawOff - dx * k + 360) % 360; O.pitchOff = GC.clamp(O.pitchOff + dy * k, -60, 60); orbitApply(); }
        else { R.cam.yaw = (R.cam.yaw - dx * k + 360) % 360; R.cam.pitch = GC.clamp(R.cam.pitch + dy * k, -89, 89); }
      }
      if (n() === 2) {
        var d = dist();
        if (pinch > 0 && d > 0) {
          if (O.on) { O.D = GC.clamp(O.D * pinch / d, 0.5, 600); orbitApply(); }      // pinch comes closer
          else { R.cam.fov = GC.clamp(R.cam.fov * pinch / d, 2, 110); syncAdjust(); }
        }
        pinch = d;
      }
      S.dirty = true;
    });
    function up(e) {
      var was = n(), p = pts[e.pointerId]; delete pts[e.pointerId]; pinch = 0;
      if (was === 1 && e.type === 'pointerup' && moved < 8 && Date.now() - tapStart < 450 && p) {
        var q = local(e); if (S.nav === 'orbit') pickAt(q.x, q.y);
      }
      if (!n()) { cv.classList.remove('drag'); if (S.moveTimer) commitMove(); }
    }
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    cv.addEventListener('wheel', function (e) {
      e.preventDefault(); var f = e.deltaY > 0 ? 1.06 : 0.94;
      if (O.on) { O.D = GC.clamp(O.D * f, 0.5, 600); orbitApply(); } else { R.cam.fov = GC.clamp(R.cam.fov * f, 2, 110); syncAdjust(); }
      S.dirty = true;
    }, { passive: false });
    cv.addEventListener('gesturestart', function (e) { e.preventDefault(); });
    window.addEventListener('resize', function () { R.resize(); S.dirty = true; });
    $('turnBtn').addEventListener('click', function () { setTurning(!O.turning); });
    orbitButtons();
  }

  // ---------- skies right now: cities grouped by their current weather ----------
  function loadNow(force, savedOnly) {
    if (!savedOnly) $('nowNote').textContent = 'Looking at ' + GC.CITIES.length + ' cities…';
    return W.conditions(force, savedOnly).then(function (res) {
      var box = $('nowSkies'); box.textContent = '';
      S.now = res;
      res.groups.forEach(function (g) {
        if ((res.source === 'none' || res.source === 'waiting') && g.id !== 'golden') return;
        var d = document.createElement('div'); d.className = 'grp'; d.dataset.group = g.id;
        var h = document.createElement('div'); h.className = 'grpName'; h.textContent = g.icon + ' ' + g.name; d.appendChild(h);
        if (!g.cities.length) { var n = document.createElement('div'); n.className = 'none'; n.textContent = 'None of the ' + res.count + ' cities right now.'; d.appendChild(n); }
        else {
          var row = document.createElement('div'); row.className = 'chips';
          g.cities.forEach(function (c) {
            var b = document.createElement('button'); b.className = 'chip'; b.type = 'button'; b.textContent = c.place.name;
            var sm = document.createElement('small'); sm.textContent = c.info; b.appendChild(sm);
            b.addEventListener('click', function () { S.when = { now: true }; c.place.city = true; setPlace(c.place); }); row.appendChild(b);
          });
          d.appendChild(row);
        }
        box.appendChild(d);
      });
      if (res.source === 'none' || res.source === 'waiting') {
        var d2 = document.createElement('div'); d2.className = 'grp'; var h2 = document.createElement('div'); h2.className = 'grpName'; h2.textContent = '📍 Cities'; d2.appendChild(h2);
        var row2 = document.createElement('div'); row2.className = 'chips';
        GC.PLACES.forEach(function (p) { var b = document.createElement('button'); b.className = 'chip'; b.type = 'button'; b.textContent = p.name; b.addEventListener('click', function () { p.city = true; setPlace(p); }); row2.appendChild(b); });
        d2.appendChild(row2); box.appendChild(d2);
      }
      $('nowNote').textContent = res.source === 'live' ? 'The strongest of each kind among ' + res.count + ' cities, as of ' + new Date(res.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + '. Tap one to generate its sky now.'
        : res.source === 'saved' ? 'Saved list from ' + new Date(res.at).toLocaleString() + '. It is brought up to date when the page is left alone, or press Refresh.'
        : res.source === 'waiting' ? 'Cities are sorted by weather once the page is left alone, or press Refresh.'
        : res.source === 'cache' ? 'The weather service is not reachable. This list is from ' + new Date(res.at).toLocaleString() + '.'
        : 'The weather service is not reachable, so cities cannot be sorted by weather. The sun group needs no connection.';
    });
  }
  GC.loadNow = loadNow;

  // ---------- place and time panel ----------
  function initPlace() {
    $('nowRefresh').addEventListener('click', function () { loadNow(true); });
    // 🎲: another surprise, as the page gives on opening (a live city is fetched at once: it was asked for)
    $('surpriseBtn').addEventListener('click', function () {
      var sur = GC.Surprise.pick(S.now);
      if (sur.live) { S.when = { now: true }; setPlace({ name: sur.live.name, region: sur.live.region, lat: sur.live.lat, lon: sur.live.lon, city: true }); }
      else usePreset(sur.scene);
      $('placeNow').textContent = placeLabel();
    });
    loadNow(false, true);
    $('searchForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var q = $('searchText').value.trim(), ul = $('searchResults'); if (!q) return;
      ul.textContent = 'Searching…';
      W.search(q).then(function (list) {
        ul.textContent = '';
        if (!list.length) { ul.textContent = 'No place found with that name.'; return; }
        list.forEach(function (p) {
          var li = document.createElement('li'), b = document.createElement('button'); b.type = 'button';
          b.textContent = p.name + (p.region ? ' · ' + p.region : '') + '  (' + p.lat.toFixed(2) + ', ' + p.lon.toFixed(2) + ')';
          b.addEventListener('click', function () { p.city = true; setPlace(p); }); li.appendChild(b); ul.appendChild(li);
        });
      }, function (e2) { ul.textContent = 'Place search is not reachable. Type a latitude and longitude below.'; GC.logError('Place search: ' + e2.message); });
    });
    $('goLatLon').addEventListener('click', function () {
      var la = parseFloat($('lat').value), lo = parseFloat($('lon').value);
      if (isNaN(la) || isNaN(lo) || Math.abs(la) > 90 || Math.abs(lo) > 180) { $('loadNote').textContent = 'Latitude is −90 to 90, longitude −180 to 180.'; return; }
      setPlace({ name: 'Point ' + la.toFixed(2) + ', ' + lo.toFixed(2), lat: la, lon: lo });
    });
    $('myLocation').addEventListener('click', function () {
      if (!navigator.geolocation) { $('loadNote').textContent = 'This browser does not share a location.'; return; }
      $('loadNote').textContent = 'Asking the device where it is…';
      navigator.geolocation.getCurrentPosition(function (pos) {
        setPlace({ name: 'Where I am', lat: pos.coords.latitude, lon: pos.coords.longitude });
      }, function () { $('loadNote').textContent = 'The location was not shared. Search for a place or type a latitude and longitude.'; }, { timeout: 10000, maximumAge: 600000 });
    });
    $('when').addEventListener('change', function () { if ($('when').value) S.when = { local: $('when').value.slice(0, 16) }; });
    $('loadSky').addEventListener('click', function () { if ($('when').value && !S.when.now) S.when = { local: $('when').value.slice(0, 16) }; loadSky(); });
    document.querySelectorAll('[data-time]').forEach(function (b) {
      b.addEventListener('click', function () {
        var kind = b.dataset.time;
        if (kind === 'now') { S.when = { now: true }; loadSky(); return; }
        var off = S.data ? S.data.offsetSec : W.guessOffset(S.place.lon);
        var day = ($('when').value || W.msToLocal(Date.now() + off * 1000)).slice(0, 10);
        var ms = GC.Sun.find(kind, W.localToMs(day + 'T00:00') - off * 1000, S.place.lat, S.place.lon);
        if (ms == null) { $('loadNote').textContent = 'The sun does not reach that point on this day at this latitude.'; return; }
        S.when = { local: W.msToLocal(ms + off * 1000) }; $('when').value = S.when.local; loadSky();
      });
    });
    var at = $('atlas');
    GC.PRESETS.forEach(function (p) {
      var b = document.createElement('button'); b.type = 'button'; b.dataset.id = p.id;
      var t = document.createElement('b'); t.textContent = p.icon + ' ' + p.name;
      var s = document.createElement('small'); s.textContent = p.level;
      b.appendChild(t); b.appendChild(s); b.appendChild(document.createElement('br')); b.appendChild(document.createTextNode(p.text));
      b.addEventListener('click', function () { usePreset(p); }); at.appendChild(b);
    });
  }

  // ---------- adjust panel ----------
  var ADJ = [
    ['ovLow', 'low', function (v) { return v / 100; }, function (m) { return m.summary.low * 100; }, function (v) { return Math.round(v) + '%'; }],
    ['ovMid', 'mid', function (v) { return v / 100; }, function (m) { return (S.ov.mid != null ? S.ov.mid : m.wx.mid) * 100; }, function (v) { return Math.round(v) + '%'; }],
    ['ovHigh', 'high', function (v) { return v / 100; }, function (m) { return m.summary.high * 100; }, function (v) { return Math.round(v) + '%'; }],
    ['ovWindS', 'windS', function (v) { return v; }, function (m) { return m.summary.windS; }, function (v) { return Math.round(v) + ' m/s'; }],
    ['ovWindD', 'windD', function (v) { return v; }, function (m) { return m.summary.windD; }, function (v) { return GC.compass(v) + ' ' + Math.round(v) + '°'; }],
    ['ovHaze', 'haze', function (v) { return v; }, function (m) { return m.summary.haze; }, function (v) { return (+v).toFixed(1) + '×'; }]
  ];
  function syncAdjust() {
    if (!S.model) return;
    ADJ.forEach(function (a) {
      var v = a[3](S.model); if (document.activeElement !== $(a[0])) $(a[0]).value = v;
      $(a[0] + 'V').textContent = a[4](v) + (S.ov[a[1]] != null ? ' ✎' : '');
    });
    $('ovType').value = S.ov.lowType || '';
    $('fov').value = R.cam.fov; $('fovV').textContent = (70 / R.cam.fov).toFixed(1) + '× · ' + Math.round(R.cam.fov) + '°';
  }
  function initAdjust() {
    ADJ.forEach(function (a) { $(a[0]).addEventListener('input', function () { S.ov[a[1]] = a[2](parseFloat($(a[0]).value)); rebuild(); }); });
    $('ovType').addEventListener('change', function () { S.ov.lowType = $('ovType').value || null; rebuild(); });
    $('fov').addEventListener('input', function () { R.cam.fov = +$('fov').value; $('fovV').textContent = (70 / R.cam.fov).toFixed(1) + '× · ' + Math.round(R.cam.fov) + '°'; S.dirty = true; });
    $('ovReset').addEventListener('click', function () { S.ov = {}; rebuild(); syncMaker(); });
  }

  // What a note is about, taken at the moment it is saved: place, time, and the elevation marker.
  function noteContext() {
    if (!S.data) return null;
    var T = GC.Terrain, over = T.isSea(R.cam.x, R.cam.z), gm = T.source === 'data' ? T.heightAt(R.cam.x, R.cam.z) * 1000 : null;
    var altM = Math.round(R.cam.alt * 1000), up = gm == null ? null : altM - Math.round(gm);
    var elev = 'camera ' + (altM < 1000 ? altM + ' m' : (altM / 1000).toFixed(1) + ' km') + ' above sea level' +
      (over ? ', over water' : gm != null ? ', ground ' + Math.round(gm) + ' m' + (up != null && up > 3 ? ' (' + (up < 1000 ? up + ' m' : (up / 1000).toFixed(1) + ' km') + ' above it)' : '') : '');
    return { page: 'index.html', item: S.place.lat.toFixed(2) + ',' + S.place.lon.toFixed(2) + '@' + S.data.localStr + ';alt_m=' + altM + (gm != null ? ';ground_m=' + Math.round(gm) : ''),
      label: (S.preset ? 'Atlas: ' + S.preset.name + ' · ' : '') + placeLabel() + ' · ' + S.data.localStr.replace('T', ' ') + ' · ' + elev };
  }

  // ---------- the map: pick the exact spot, keep the ones you like ----------
  var favs = GC.store.get('gc.favs', []); if (!Array.isArray(favs)) favs = [];
  function renderFavs() {
    var ul = $('favList'); ul.textContent = '';
    favs.forEach(function (f, i) {
      var li = document.createElement('li'), go = document.createElement('button'), del = document.createElement('button');
      go.type = 'button'; go.className = 'go'; go.textContent = '★ ' + f.name;
      var sm = document.createElement('small'); sm.textContent = (f.kind || 'Spot') + ' · ' + f.lat.toFixed(2) + ', ' + f.lon.toFixed(2); go.appendChild(sm);
      go.addEventListener('click', function () { S.pendingCam = f.cam || null; setPlace({ name: f.name, region: '', lat: f.lat, lon: f.lon, city: f.city }); });
      del.type = 'button'; del.className = 'btn square'; del.textContent = '✖'; del.setAttribute('aria-label', 'Remove ' + f.name);
      del.addEventListener('click', function () { favs.splice(i, 1); GC.store.set('gc.favs', favs); renderFavs(); });
      li.appendChild(go); li.appendChild(del); ul.appendChild(li);
    });
    GC.Map.setFavs(favs);
  }
  function initMap() {
    GC.Map.init($('map'));
    GC.Map.onPick = function (pin) {
      $('mapGo').hidden = false;
      $('mapNote').textContent = 'Pin at ' + pin.lat.toFixed(3) + ', ' + pin.lon.toFixed(3) + '. Zoom in and tap again to be more exact.';
    };
    $('mapIn').addEventListener('click', function () { GC.Map.zoomBy(1); });
    $('mapOut').addEventListener('click', function () { GC.Map.zoomBy(-1); });
    $('mapWorld').addEventListener('click', function () { GC.Map.setView(20, S.place.lon, 1); });
    $('mapHere').addEventListener('click', function () { GC.Map.setView(S.place.lat, S.place.lon, 11); });
    $('mapGo').addEventListener('click', function () {
      var p = GC.Map.pin; if (!p) return;
      setPlace({ name: 'Point ' + p.lat.toFixed(2) + ', ' + p.lon.toFixed(2), lat: p.lat, lon: p.lon });
    });
    $('faceWater').addEventListener('click', function () { var b = GC.Terrain.bearing('water', R.cam.x, R.cam.z); if (!b) return; orbitOff(); R.cam.yaw = b.deg; R.cam.pitch = b.dist < 1 ? 4 : 2; S.dirty = true; });
    $('faceHigh').addEventListener('click', function () { var b = GC.Terrain.bearing('high', R.cam.x, R.cam.z); if (!b) return; orbitOff(); R.cam.yaw = b.deg; R.cam.pitch = 4; S.dirty = true; });
    $('favSave').addEventListener('click', function () {
      var name = $('favName').value.trim() || (S.place.name + (S.spot ? ' · ' + S.spot.kind.toLowerCase() : ''));
      favs.unshift({ name: name.slice(0, 40), lat: S.place.lat, lon: S.place.lon, city: !!S.place.city, kind: S.spot ? S.spot.kind : '',
        cam: { yaw: R.cam.yaw, pitch: R.cam.pitch, fov: R.cam.fov, alt: R.cam.alt, x: R.cam.x, z: R.cam.z } });
      if (favs.length > 30) favs.pop();
      GC.store.set('gc.favs', favs); $('favName').value = ''; renderFavs();
    });
    renderFavs();
  }

  // ---------- weather maker: add weather by hand ----------
  function syncMaker() {
    $('mkPrecip').value = S.ov.precip || '';
    $('mkStrength').value = S.ov.precipI != null ? S.ov.precipI : 0.6; $('mkStrengthV').textContent = Math.round(+$('mkStrength').value * 100) + '%' + (S.ov.precipI != null ? ' ✎' : '');
    $('mkLightning').checked = !!S.ov.lightning;
    document.querySelectorAll('[data-feature]').forEach(function (b) { b.classList.toggle('on', !!b.dataset.feature && !!S.ov.feature && S.ov.feature.kind === b.dataset.feature); });
    var form = S.ov.form ? S.ov.form.kind || S.ov.form : '';
    document.querySelectorAll('[data-form]').forEach(function (b) { b.classList.toggle('on', b.dataset.form === (form || (S.ov.formNone ? 'none' : ''))); });
    if (!form && !S.ov.formNone) $('mkFormNote').textContent = '';
  }
  function placeFeature(kind) {
    var T = GC.Terrain, y = GC.rad(R.cam.yaw), dist = kind === 'microburst' ? 9 : 5, x, z, found = false;
    if (kind === 'waterspout') {
      for (var d = 3; d <= 26 && !found; d += 1.5) for (var k = 0; k < 9 && !found; k++) {
        var a = y + GC.rad([0, -12, 12, -25, 25, -40, 40, -60, 60][k]); x = R.cam.x + Math.sin(a) * d; z = R.cam.z - Math.cos(a) * d;
        if (T.isSea(x, z) && T.maskAt(x, z) < 0.2) found = true;
      }
      if (!found) { $('mkNote').textContent = 'No open water within 26 km of this view. Pick a coast or a spot at sea on the map, face the water, and try again.'; return false; }
    } else { x = R.cam.x + Math.sin(y) * dist; z = R.cam.z - Math.cos(y) * dist; }
    var sea = T.isSea(x, z);
    if (kind === 'tornado' && sea) kind = 'waterspout';
    S.ov.feature = { kind: kind, x: x, z: z, strength: kind === 'waterspout' ? 0.8 : 1, seed: 1 + Math.random() * 50, ground: T.heightAt(x, z), sea: sea };
    var lt = S.model && S.model.types.low;
    if (lt !== 'cumulonimbus' && !(kind === 'waterspout' && lt === 'congestus')) { S.ov.lowType = kind === 'waterspout' ? 'congestus' : 'cumulonimbus'; S.ov.forcedType = true; }
    if (kind === 'microburst' && !S.ov.precip && S.model && S.model.precipKind === 'none') { S.ov.precip = 'rain'; S.ov.forcedRain = true; }
    $('mkNote').textContent = { tornado: 'A tornado', waterspout: 'A waterspout', microburst: 'A microburst' }[kind] + ' stands ' + Math.round(Math.hypot(x - R.cam.x, z - R.cam.z)) + ' km away' + (sea ? ', over water' : '') +
      '. Press play to see it turn. Made-up: no weather feed reports these.';
    return true;
  }
  // A cloud of one shape (js/phenomena/forms.js), placed where the camera is looking; 'none' also stops the coast rule.
  function setForm(kind) {
    if (!GC.Forms || !S.data) return;
    var k = GC.Forms.KINDS[kind];
    if (S.ov.forcedType) { S.ov.lowType = null; S.ov.forcedType = false; }
    if (S.ov.forcedRain) { S.ov.precip = null; S.ov.forcedRain = false; }
    S.ov.formNone = !k;
    if (k) {
      S.ov.form = { kind: kind, az: R.cam.yaw, t0: S.data.utcMs + S.simT * 1000 }; S.ov.noForms = false;
      if (S.ov.feature) S.ov.feature = null;
      orbitOff(); if (R.cam.alt > 0.3 && !S.onGround) R.cam.alt = 0.002;
      R.cam.pitch = GC.clamp(GC.deg(Math.atan2((k.base + Math.min(k.top, k.base + 1.2)) / 2, Math.max(k.dist, 3))) + 4, 10, 32);
      setAltSlider(R.cam.alt);
      $('mkFormNote').textContent = k.name + (k.dist ? ', about ' + k.dist + ' km ahead' : ' overhead') + '. ' + (k.speed ? 'Press play to see it move. ' : '') + 'Made-up: no weather feed reports it.';
    } else {
      S.ov.form = null; S.ov.noForms = true; $('mkFormNote').textContent = 'No special cloud.';
    }
    rebuild(); syncMaker();
  }
  GC.setForm = setForm;
  function initMaker() {
    $('mkPrecip').addEventListener('change', function () { S.ov.precip = $('mkPrecip').value || null; S.ov.forcedRain = false; rebuild(); syncMaker(); });
    $('mkStrength').addEventListener('input', function () { S.ov.precipI = +$('mkStrength').value; rebuild(); syncMaker(); });
    $('mkLightning').addEventListener('change', function () { S.ov.lightning = $('mkLightning').checked; rebuild(); });
    document.querySelectorAll('[data-feature]').forEach(function (b) {
      b.addEventListener('click', function () {
        if (S.ov.forcedType) { S.ov.lowType = null; S.ov.forcedType = false; }
        if (S.ov.forcedRain) { S.ov.precip = null; S.ov.forcedRain = false; }
        S.ov.feature = null;
        if (b.dataset.feature) { rebuild(); placeFeature(b.dataset.feature); }
        else $('mkNote').textContent = 'Cleared.';
        rebuild(); syncMaker();
      });
    });
    document.querySelectorAll('[data-form]').forEach(function (b) {
      b.addEventListener('click', function () { setForm(b.dataset.form); });
    });
    $('shuffle').addEventListener('click', function () { S.ov.shuffle = (S.ov.shuffle || 0) + 1; rebuild(); });
    syncMaker();
  }
  GC.placeFeature = function (k) { var ok = placeFeature(k); rebuild(); syncMaker(); return ok; };

  // ---------- saving pictures ----------
  ['pointerdown', 'pointerup', 'wheel', 'keydown', 'input', 'touchmove'].forEach(function (t) { document.addEventListener(t, function () { S.lastAct = performance.now(); }, { passive: true }); });
  document.addEventListener('pointermove', function (e) { if (e.buttons) S.lastAct = performance.now(); }, { passive: true });     // a long drag is not a quiet page
  function initExport() {
    if (GC.touch) $('panoSize').querySelector('[value="8192"]').remove();     // too much memory for a tablet or phone
    function run(btn, job) {
      if (R.busy || !S.model) return;
      var resume = hold();
      R.fineStop(); S.still = 0;
      S.frame = S.model.at(S.simT, R.cam.alt); R.apply(S.frame);
      btn.disabled = true; $('exportNote').textContent = 'Drawing… 0%';
      job(function (f) { $('exportNote').textContent = 'Drawing… ' + Math.round(f * 100) + '%'; }).then(function (info) {
        $('exportNote').textContent = 'Saved ' + info.name + ' (' + info.width + ' × ' + info.height + ', ' + (info.bytes / 1048576).toFixed(1) + ' MB). ' + GC.savedWhere;
        GC.lastExport = info;
      }, function (e) { $('exportNote').textContent = 'Could not save: ' + e.message; GC.logError('Save picture: ' + e.message); })
        .then(function () { btn.disabled = false; S.dirty = true; resume(); });
    }
    $('saveView').addEventListener('click', function () {
      var wh = $('viewSize').value.split('x'); run($('saveView'), function (p) { return R.exportView(+wh[0], +wh[1], fileStem() + '_view.png', p); });
    });
    // A time-lapse video at a high size: each frame is drawn in tiles like the pictures above (slow, sharp) and encoded at its own timestamp (js/video.js).
    $('saveVideo').addEventListener('click', function () { if (!R.busy && S.model) GC.need('video').then(saveVideo, lost); });
    function saveVideo() {
      if (R.busy || !S.model) return;
      if (!GC.Video.ok()) { $('exportNote').textContent = 'This browser cannot encode video. Try Chrome, Edge or Firefox on a computer.'; return; }
      var wh = String(GC.settings.vidSize).split('x').map(Number), W = wh[0], H = wh[1], secs = +GC.settings.vidLen, FPS = +GC.settings.vidFps || 24, N = secs * FPS, cancel = false;
      $('cancelVideo').hidden = false; $('cancelVideo').onclick = function () { cancel = true; };
      var btn = $('saveVideo'), simT0 = S.simT, clock0 = S.clock, note = $('exportNote');
      var resume = hold(); R.fineStop(); S.still = 0; btn.disabled = true;
      // Frame i is drawn, then handed to the encoder with its own timestamp (js/video.js): no waiting in real time, so the
      // speed of the device changes only how long the save takes, never how fast the video plays.
      var vid = GC.Video.begin({ width: W, height: H, fps: FPS });
      function frame(i) {
        if (cancel) return Promise.reject(new Error('stopped'));
        if (i >= N) return Promise.resolve();
        S.simT = i / N * spanSec() * 0.999; R.clock = clock0 + i / FPS * 2;
        S.frame = S.model.at(S.simT, R.cam.alt); R.apply(S.frame);
        note.textContent = 'Drawing video frame ' + (i + 1) + ' of ' + N + '…';
        return R._tiles(W, H, 0, null).then(function (cv) { return vid.add(cv, i); }).then(function () { return frame(i + 1); });
      }
      frame(0).then(function () { note.textContent = 'Encoding the video…'; return vid.finish(); }).then(function (blob) {
        var name = fileStem() + '_timelapse_' + W + 'x' + H + '.webm';
        GC.saveBlob(blob, name);
        note.textContent = 'Saved ' + name + ' (' + W + ' × ' + H + ', ' + secs + ' s, ' + (blob.size / 1048576).toFixed(1) + ' MB). ' + GC.savedWhere;
      }).catch(function (e) { vid.abort(); note.textContent = 'Could not save the video: ' + e.message; GC.logError('Save video: ' + e.message); })
        .then(function () { $('cancelVideo').hidden = true; btn.disabled = false; S.simT = simT0; R.clock = S.clock = clock0; S.dirty = true; resume(); });
    }
    $('savePano').addEventListener('click', function () {
      var w = +$('panoSize').value; run($('savePano'), function (p) { return R.exportPano(w, fileStem() + '_360.png', p); });
    });
  }

  // ---------- ⚙️ ----------
  function renderErrors() {
    var box = $('errorsPanel'); box.hidden = !GC.settings.showErrors;
    box.textContent = GC.errors.length ? GC.errors.join('\n') : 'No problems so far.';
  }
  function renderSettings() {
    document.querySelectorAll('.seg').forEach(function (seg) {
      var v = String(GC.settings[seg.dataset.key]);
      seg.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b.dataset.v === v); });
    });
    var si = SPANS.indexOf(spanSec()), pi = PLAYS.indexOf(playSec());
    $('spanSlider').value = si < 0 ? 1 : si; $('playSlider').value = pi < 0 ? 1 : pi;
    $('spanV').textContent = SPAN_LABELS[si < 0 ? 1 : si]; $('playV').textContent = PLAY_LABELS[pi < 0 ? 1 : pi];
    $('timeLapseNote').textContent = 'Sky covered: ' + SPAN_LABELS[si < 0 ? 1 : si] + ', playback ' + PLAY_LABELS[pi < 0 ? 1 : pi] + ' → ' + rateText(rate()) + '.';
    syncNav();
    $('showErrors').checked = !!GC.settings.showErrors;
    $('hud').hidden = !+GC.settings.compass;
    $('bar').hidden = !+GC.settings.bar; document.body.dataset.bar = +GC.settings.bar ? 'on' : 'off';
    syncPlayback();
    renderErrors();
  }
  // Relief exaggeration: heights of the ground (not of the sea) times 1, 2 or 4.
  function applyRelief() {
    GC.Terrain.exag = R.exag = +GC.settings.relief || 1;
    R.setTerrain(GC.Terrain); if (GC.Terrain.fineTex) R.setTerrainFine(GC.Terrain); S.dirty = true;
  }
  function initGear() {
    var gear = $('gear'), drawer = $('drawer');
    function setOpen(o) { drawer.hidden = !o; gear.setAttribute('aria-expanded', String(o)); }
    gear.addEventListener('click', function () { setOpen(drawer.hidden); });
    $('closeDrawer').addEventListener('click', function () { setOpen(false); });
    $('statusPill').addEventListener('click', function () { setOpen(true); });
    document.querySelectorAll('.seg button').forEach(function (b) {
      b.addEventListener('click', function () {
        var k = b.parentElement.dataset.key, v = b.dataset.v;
        GC.settings[k] = /^\d+$/.test(v) ? +v : v; GC.saveSettings();
        if (k === 'quality') R.setQuality(v);
        if (k === 'relief') applyRelief();
        if (k === 'clouds') R.cloudsOn = +GC.settings.clouds;
        renderSettings(); S.dirty = true;
      });
    });
    $('spanSlider').addEventListener('input', function () {
      S.drift = false; GC.settings.span = SPANS[+$('spanSlider').value] || 60; GC.saveSettings(); syncPlayback(); renderSettings(); S.dirty = true;
    });
    $('playSlider').addEventListener('input', function () {
      S.drift = false; GC.settings.play = PLAYS[+$('playSlider').value] || 60; GC.saveSettings(); syncPlayback(); renderSettings(); S.dirty = true;
    });
    $('showErrors').addEventListener('change', function (e) { GC.settings.showErrors = e.target.checked; GC.saveSettings(); renderErrors(); });
    $('checkData').addEventListener('click', function () {
      var ul = $('checkList'); ul.textContent = 'Checking…';
      W.check().then(function (list) {
        ul.textContent = '';
        list.forEach(function (c) { var li = document.createElement('li'); li.textContent = (c.ok ? '✅ ' : '❌ ') + c.name + ': ' + c.msg; ul.appendChild(li); });
        if (list.some(function (c) { return !c.ok; })) { var li = document.createElement('li'); li.textContent = 'Without the link the page shows the saved copy, the city list\'s cloud cover, or a plain clear sky.'; ul.appendChild(li); }
      });
    });
    $('info').textContent = 'Generate Clouds ' + GC.VERSION + ' · Weather and air quality: Open-Meteo.com (CC BY 4.0), no key. Only a latitude, a longitude and a date are sent. · Earth picture: NASA Visible Earth (Blue Marble), via Wikimedia Commons, CC BY-SA 3.0 · Cloud picture from space: NASA GIBS (public domain), one a day · Map colours: © OpenStreetMap contributors (ODbL), a few tiles per place · Stars and figures: d3-celestial data (BSD) · Ground heights: Open-Meteo elevation (Copernicus DEM) · Sea: Open-Meteo marine.';
    GC.onError = renderErrors;
    var g = GC.guard, guardNote = function () {
      $('guardBox').hidden = !g.crashes;
      $('guardNote').textContent = 'The app stopped unexpectedly ' + g.crashes + (g.crashes === 1 ? ' time' : ' times') + ', last while ' + g.lastCrash + '.' +
        (g.level ? ' Drawing is lighter for now.' : '') + (g.skipFull ? ' The full picture is switched off.' : '');
    };
    guardNote();
    $('guardReset').addEventListener('click', function () { g.reset(); location.reload(); });
    renderSettings();
  }

  // ---------- the frame loop ----------
  var last = 0, uiT = 0, figCv = null, figCtx = null;
  // While the view moves, size the picture to the card's speed, from the time its last few frames took.
  var paceMs = 0, paceN = 0;
  function pace() {
    if (!R.frameMs) return;
    paceMs += Math.min(R.frameMs, 200); if (++paceN < 4) return;          // one long hitch must not count as the card's speed
    R.adapt(paceMs / paceN); paceMs = paceN = 0;
  }

  // ---------- walking joystick (lower left, only on the ground): forward, back, left, right ----------
  var JOY = { x: 0, y: 0, on: false };
  function initJoy() {
    var el = $('joy'), kn = $('joyKnob'), R0 = 38;
    function set(e) {
      var b = el.getBoundingClientRect(), dx = e.clientX - (b.left + b.width / 2), dy = e.clientY - (b.top + b.height / 2), d = Math.hypot(dx, dy);
      if (d > R0) { dx *= R0 / d; dy *= R0 / d; }
      JOY.x = dx / R0; JOY.y = -dy / R0; kn.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
    }
    function end() { JOY.on = false; JOY.x = JOY.y = 0; kn.style.transform = ''; scheduleCommit(300); }
    el.addEventListener('pointerdown', function (e) { JOY.on = true; el.setPointerCapture(e.pointerId); set(e); e.preventDefault(); });
    el.addEventListener('pointermove', function (e) { if (JOY.on) set(e); });
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  }
  function joyStep(dt) {                                  // up to 12 m/s at full tilt, scaled by the zoom
    var show = !!S.onGround; if ($('joy').hidden === show) $('joy').hidden = !show;
    if (!JOY.on || !show || (!JOY.x && !JOY.y)) return;
    walk(-JOY.x, JOY.y, 0.012 * dt * (R.cam.fov / 70)); S.dirty = true; scheduleCommit(900);
  }
  function tick(now) {
    requestAnimationFrame(tick);
    var real = last ? (now - last) / 1000 : 0, dt = Math.min(real, 0.25); last = now;
    if (!S.model || R.busy) return;
    if (!S.arrive || R.parallel) R.poll(now - S.lastAct > 1500);    // swap in the full shader when it is ready (a blocking build waits for the way in to end)
    var gpuBusy = R.gpuBusy();                            // the card is still on the last frame: ask for no new one yet
    // the weather is only asked for, and only swapped in, while the page is left alone
    // quiet is counted from the last touch or from the first sharp picture, whichever is later: the page's own first drawing is not quiet time
    if (!S.settledAt && (S.sharp || S.playing || now > 20000)) S.settledAt = now;
    var quiet = S.settledAt && !S.arrive && now - Math.max(S.lastAct, S.settledAt) > QUIET_MS && !document.hidden;
    if (quiet && S.wantFetch && !S.preset) fetchWhenQuiet();
    else if (quiet && S.wantNow && !S.loadingKey) { S.wantNow = false; loadNow(false); }
    if (S.ready && !S.arrive && now - S.lastAct > 1500) { var got = S.ready; S.ready = null; arrive(got); }
    if (S.playing) {
      var r = rate();                                   // the sky moves at the chosen rate: 1 is real time
      S.simT += S.drift ? Math.min(real, 60) : dt * r;   // at real speed it keeps the true time, however few frames a slow card manages
      S.clock += dt * Math.min(r, 2);                    // waves, rain and funnels move at the rate, up to twice real speed
      var end = S.drift ? 86400 : spanSec();             // at real speed it runs on through the 24 hours, not round the clip
      if (S.simT >= end) { S.simT -= end; if (S.simT >= end) S.simT = 0; S.loops++; }
      // at real speed the sky hardly moves: it is redrawn sharp now and then, except where rain or a funnel needs every frame
      if (!S.drift || S.ov.feature || (S.frame && S.frame.precip[0] > 0.5)) S.dirty = true;
    }
    if (O.on && O.turning) {
      var step = dt * 360 / (+GC.settings.turn);
      O.th = (O.th + step) % 360; O.turned += step; orbitApply();
      if (O.turned >= 720) setTurning(false);            // twice around, then wait
    }
    joyStep(dt);
    // left alone, the sky starts to move on its own, at real speed
    if (S.playWait) {
      if (S.playing) S.playWait = false;
      // (on a slow card the sharp picture may still be on its way: it gets to finish first, within reason)
      else if (!S.arrive && !document.hidden && now - Math.max(S.lastAct, S.restAt) > IDLE_MS && (S.sharp || now - Math.max(S.lastAct, S.restAt) > 3 * IDLE_MS)) { S.playWait = false; startDrift(); }
    }
    if (GC.Lightning.step(dt, now, S, R, S.playing)) S.dirty = true;       // flashes: rate rule, light curve, thunder (js/phenomena/lightning.js)
    var shk = GC.Lightning.shake(now); if (shk[0] || shk[1] || R.shakeYaw || R.shakePitch) { R.shakeYaw = shk[0]; R.shakePitch = shk[1]; S.dirty = true; }        // thunder shakes the view when it is near
    if (gpuBusy) return;
    if (S.arrive) { arriveStep(now); return; }
    if (!S.dirty) { sharpTick(now); return; }
    // a view that moves by itself (time lapse, turning orbit) is drawn at most 30 times a second; a hand on it, every frame
    var byItself = (S.playing || (O.on && O.turning)) && now - S.lastAct > 500;
    if (byItself && now - S.drawnAt < 30) return;
    if (byItself || now - S.lastAct < 500) pace(); else paceN = paceMs = 0;
    S.dirty = false; S.soft = false; S.still = now; S.sharp = false; S.drawnAt = now;
    R.fineStop(); fadeAt = 0;
    compose();
    if (!R.render()) { S.dirty = true; return; }           // the shader is still being built
    drawFigures(); firstPicture();
    if (!cardGone) hideCard(600);
    if (now - uiT > 120) { uiT = now; updateUi(); }
  }
  // Everything that the next picture is drawn from.
  function compose() {
    var floor = floorAt(R.cam.x, R.cam.z);               // never under the ground or the waves
    S.onGround = R.cam.alt <= floor + 1e-6;
    if (R.cam.alt < floor) R.cam.alt = floor;
    if (zoneOf() !== S.zone) syncNav();                 // the buttons follow the height
    R.clock = S.clock; R.city = S.place.city ? 1 : 0;
    maybeWide(); maybeSat(); maybeWx(); R.satW = R.satOn ? GC.clamp((R.cam.alt - 20) / 40, 0, 1) : 0;
    applyRegional();
    R.windW = GC.clamp((R.cam.alt - 10) / 20, 0, 1); R.windT = S.simT;     // the wind grid counts from 10 km up, fully from 30 km
    var ftr = S.ov.feature; R.feature = ftr || null;
    S.frame = S.model.at(S.simT, R.cam.alt);
    if (S.arrive) arriveFrame(S.frame);
    if (S.frame.night > 0 || +GC.settings.figures) applyStars();           // no stars to draw by day
    R.apply(S.frame);
  }
  // Nothing has been touched: make the picture sharp out of sight and dissolve it in; at real speed, again and again.
  var fadeAt = 0, passAt = 0, passMs = 0, passEnd = 0;
  function sharpTick(now) {
    if (fadeAt) {
      var k = Math.min(1, (now - fadeAt) / FADE_MS); R.fade(k);
      if (k >= 1) { fadeAt = 0; passEnd = now; passMs = now - FADE_MS - passAt; S.sharp = true; updateUi(); }
      return;
    }
    if (R.fineOn) { if (R.fineStep()) fadeAt = now; if (!S.drift) updateUi(); return; }
    if (S.drift && now - uiT > 500) { uiT = now; updateUi(); }
    if (!R.full || (S.playing && !S.drift)) return;
    var still = !S.sharp && now - S.still > 450;
    var moveOn = S.drift && S.sharp && now - passEnd > (GC.touch ? Math.max(10000, 3 * passMs) : Math.max(600, passMs));   // rest at least as long as the last picture took; a tablet much longer (heat, memory)
    if (!(S.soft || still || moveOn)) return;
    S.soft = false; compose(); drawFigures();
    if (R.fineStart()) passAt = now;
  }
  // The first picture is up: fetch what it did not need.
  function firstPicture() { if (!laterDone) setTimeout(later, 50); }
  function drawFigures() {
    if (!figCv) { figCv = $('figures'); figCtx = figCv.getContext('2d'); }
    var size = R.canvasSize(), w = size.w, h = size.h;
    if (figCv.width !== w || figCv.height !== h) { figCv.width = w; figCv.height = h; }
    if (!+GC.settings.figures) { if (S.figOn) { figCtx.clearRect(0, 0, w, h); S.figOn = false; } return; }
    S.figOn = true;
    if (GC.Stars) GC.Stars.draw(figCtx, w, h, R.basis(), S.frame ? S.frame.night : 0);
  }
  function updateUi() {
    if (document.activeElement !== $('time')) $('time').value = S.simT;
    $('clock').textContent = S.drift ? localAt(S.simT).slice(11, 16) + ' local' : fmtDur(S.simT) + ' of ' + fmtDur(spanSec()) + ' · ' + localAt(S.simT).slice(11, 16);
    $('speedLabel').textContent = rateText(rate());
    $('altLabel').textContent = altText(R.cam.alt);
    var th = GC.Lightning.pill(performance.now());
    var f = S.frame; if (!f) return;
    var where = O.on ? 'Orbiting · ' + Math.round(O.D) + ' km out · ' : S.onGround ? 'On the ground · ' : '';
    $('hud').textContent = where + 'Looking ' + GC.compass(R.cam.yaw) + ', ' + Math.abs(Math.round(R.cam.pitch)) + '° ' + (R.cam.pitch >= 0 ? 'up' : 'down') +
      ' · Sun ' + GC.compass(f.sunAz) + ' ' + Math.round(f.sunEl) + '°' + (R.cam.fov < 60 ? ' · zoom ' + (70 / R.cam.fov).toFixed(1) + '×' : '') +
      (!R.cloudsOn ? '' : R.satW > 0.5 ? ' · satellite picture' : (R.wxOn && R.cam.alt > 500) || R.wxUsed > 0.02 ? ' · weather patterns made-up' : '') +
      (S.arrive ? '' : !R.full ? ' · quick picture, full one coming' : S.sharp ? ' · sharp' : R.fineOn ? ' · sharpening ' + Math.round(R.fineProgress() * 100) + '%' : '') + th;
  }
  GC.debug = function () {
    var tl = S.data && S.data.tl;
    return { version: GC.VERSION, light: GC.guard.level, crashes: GC.guard.crashes, arriving: S.arrive ? S.arrive.k : null, drift: S.drift, full: R.full, frameMs: Math.round(R.frameMs), pending: S.wantFetch, simT: S.simT, playing: S.playing, span: spanSec(), play: playSec(), rate: rate(), nav: S.nav, zone: zoneOf(), loops: S.loops, autoLeft: S.autoLeft,
      source: tl && (S.preset ? 'atlas' : tl.source), hours: tl && tl.hours.length, hour: S.model && S.model.hourIndex(S.simT), place: S.place, local: S.data && S.data.localStr,
      types: S.model && S.model.types, summary: S.model && S.model.hourAt(S.simT).summary,
      cam: { yaw: R.cam.yaw, pitch: R.cam.pitch, fov: R.cam.fov, alt: R.cam.alt }, orbit: { on: O.on, turning: O.turning, turned: O.turned, D: O.D, phi: O.phi, th: O.th, fx: O.fx, fz: O.fz, hF: O.hF, yawOff: O.yawOff, pitchOff: O.pitchOff },
      camXZ: [R.cam.x, R.cam.z], world: R.worldOn, fineMap: R.fineSpan, region2: R.region2On, region: R.regionOn, marine: !!(tl && tl.hours[0].wx.marine), sea: S.frame && S.frame.sea,
      relief: R.exag, bar: !+GC.settings.bar ? 'hidden' : 'shown', spot: S.spot, terrain: { source: GC.Terrain.source, max: GC.Terrain.max },
      precip: S.model && S.model.precipKind, vary: S.model && S.model.vary, feature: S.ov.feature || null, bolts: S.bolts || 0, flash: GC.Lightning.info(), favs: favs.length, mapPin: GC.Map.pin, mapTiles: GC.Map.tilesOk,
      onGround: !!S.onGround, gesture: S.model ? gestureMode() : null, inCloud: S.model ? inCloudBand() : null, pick: S.pick,
      mapColours: !!R.osmOn, sat: !!R.satOn, satW: R.satW, wx: !!R.wxOn, wxW: R.wxW, wind: !!R.windOn, windW: R.windW, stars: !!R.starsOn, figures: +GC.settings.figures, clouds: R.cloudsOn, clock: S.clock, sound: GC.Audio.ready(),
      frames: R.frames, scale: R.scale, ok: R.ok, sharp: !!S.sharp, fine: R.fineProgress(), now: S.now && { source: S.now.source, groups: S.now.groups.map(function (g) { return [g.id, g.cities.length]; }) },
      sunEl: S.frame && S.frame.sunEl, exposure: S.frame && S.frame.exposure, ov: S.ov, notes: GC.Notes ? GC.Notes.all().length : 0 };
  };

  // Fetched once the first picture is up: what it did not need.
  var laterDone = false;
  function lost(e) { GC.logError(e.message); }
  function later() {
    if (laterDone) return;
    laterDone = true;
    if (R.ok) GC.need('world').then(function () { R.setWorld(window.GC_WORLD); }, lost);
    GC.need('notes').then(function () {
      GC.Notes.contextNow = noteContext; GC.Notes.init(); GC.Cloud.init();
      if (S.noteCtx) GC.Notes.setContext(S.noteCtx);
    }, lost);
    GC.need('climo').then(function () { S.regKey = ''; S.dirty = true; }, lost);
  }

  // The panels and the joystick stop above the bar, however tall its buttons make it.
  function fitBar() {
    if (window.ResizeObserver) new ResizeObserver(function () { var h = $('bar').offsetHeight; if (h) document.body.style.setProperty('--barH', h + 'px'); }).observe($('bar'));
  }

  function start() {
    fitBar(); initPanels(); initGear(); initPlace(); initMap(); initMaker(); initAdjust(); initBar(); initExport(); initJoy();
    if (!R.init($('sky'))) { $('noGl').hidden = false; hideCard(0); setPill('sample', '⚠️ No 3-D'); later(); return; }
    R.onLost = function () { if (GC.guard.reload()) return; $('noGl').textContent = 'The 3-D view was lost (the graphics card ran out of memory or restarted). Reload the page.'; $('noGl').hidden = false; };
    initLook(); applyRelief();
    GC.autoFade(function () { return !$('drawer').hidden || R.busy || !$('cancelVideo').hidden; }); R.cloudsOn = +GC.settings.clouds; R.onWorld = changed;    // a new picture to draw from, or the full shader
    ['pointerdown', 'wheel', 'keydown'].forEach(function (t) { window.addEventListener(t, function () { endArrive(true); hideCard(0); }, { capture: true, passive: true }); });
    var lastUsed = GC.store.get('gc.last', null);
    if (lastUsed && lastUsed.place && typeof lastUsed.place.lat === 'number') { S.place = lastUsed.place; if (lastUsed.when && (lastUsed.when.now || lastUsed.when.local)) S.when = lastUsed.when; }
    var m = /[#&]atlas=([a-z-]+)/.exec(location.hash);
    // a surprise (js/surprise.js), unless a link names an atlas scene or ⚙️ says to open on the last place
    var sur = !m && GC.settings.open !== 'last' && GC.Surprise ? GC.Surprise.pick(W.conditionsSaved()) : null;
    if (sur && sur.live) { S.place = { name: sur.live.name, region: sur.live.region, lat: sur.live.lat, lon: sur.live.lon, city: true }; S.when = { now: true }; }
    GC.Map.setPlace(S.place, 3);
    showSaved();
    if (m) GC.usePreset(m[1]); else if (sur && sur.scene) usePreset(sur.scene); else faceSun();
    showCard();
    startArrive(SUN_MS, true);
    requestAnimationFrame(function () { requestAnimationFrame(tick); });     // the card is shown once before the shader is built
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
