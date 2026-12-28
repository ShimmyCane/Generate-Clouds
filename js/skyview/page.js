/* Generate Clouds, night sky page — the page: settings, time and place, the loop, touch, Find, Tonight, and what was tapped.
   GC.skyDebug() gives the state as numbers, for testing. */
(function () {
  'use strict';
  var GC = window.GC = window.GC || {};
  var A = GC.Astro, O = GC.Orient, V = GC.SkyOverlay, $ = GC.$, rad = GC.rad, deg = GC.deg;

  // ---------- what is kept on the device ----------
  var saved = GC.store.get('gc.sky', {}) || {};
  var opt = { daylight: true, lines: true, names: true, starNames: true, planets: true, milky: true, deep: true, map: true, grid: false, see: false, red: false };
  Object.keys(opt).forEach(function (k) { if (typeof saved[k] === 'boolean') opt[k] = saved[k]; });
  var DARK = { country: 6.0, town: 4.8, city: 3.6 };      // the faintest star named or picked (the picture's own limits: js/skyview/scene.js)
  opt.dark = DARK[saved.dark] ? saved.dark : GC.settings.lightPol <= 0.3 ? 'country' : GC.settings.lightPol <= 0.65 ? 'town' : 'city';
  function valid(p) { return p && isFinite(p.lat) && isFinite(p.lon) && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180; }
  var last = GC.store.get('gc.last', null);
  var place = valid(saved.place) ? saved.place : last && valid(last.place) ? { name: last.place.name, lat: last.place.lat, lon: last.place.lon } : { name: 'Los Angeles', lat: 34.05, lon: -118.24 };
  function save() {
    var o = { place: place };
    Object.keys(opt).forEach(function (k) { o[k] = opt[k]; });
    GC.store.set('gc.sky', o);
  }

  // ---------- time and place ----------
  var time = { base: null, hours: 0 };                 // base: a chosen moment, or null for the clock
  function nowMs() { return (time.base == null ? Date.now() : time.base) + time.hours * 3600000; }
  function setPlace(p) {
    place = p; O.declination = GC.declination(p.lat, p.lon, nowMs()); tonightKey = ''; save(); dirty = true; syncSettings();
  }
  function placeText() {
    return (place.name || 'Chosen place') + ' · ' + Math.abs(place.lat).toFixed(1) + '°' + (place.lat >= 0 ? 'N' : 'S') + ' ' + Math.abs(place.lon).toFixed(1) + '°' + (place.lon >= 0 ? 'E' : 'W');
  }
  function clock(ms) { return new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); }
  function dayClock(ms) { return new Date(ms).toLocaleDateString([], { day: 'numeric', month: 'short' }) + ', ' + clock(ms); }
  function locate(quiet) {
    if (!navigator.geolocation) { if (!quiet) note('This browser does not share a location.', 5000); return; }
    navigator.geolocation.getCurrentPosition(function (pos) {
      setPlace({ name: 'Where you are', lat: Math.round(pos.coords.latitude * 1e4) / 1e4, lon: Math.round(pos.coords.longitude * 1e4) / 1e4, acc: Math.round(pos.coords.accuracy || 0), here: true });
      if (!quiet) note('Found you.', 2000);
    }, function () {
      note('Could not find where you are. Showing ' + (place.name || 'the last place') + '; change it in ⚙️.', 7000);
    }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 300000 });
  }

  var noteTimer = 0;
  function note(text, ms, action) {
    var n = $('note'); n.textContent = text; n.hidden = !text; clearTimeout(noteTimer);
    if (action) { var b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.textContent = action.label; b.addEventListener('click', function () { n.hidden = true; action.run(); }); n.appendChild(b); }
    if (ms) noteTimer = setTimeout(function () { n.hidden = true; }, ms);
  }

  // ---------- the scene ----------
  var sky = $('sky'), over = $('over'), ctx = over.getContext('2d');
  var clean = false;                                   // everything off the sky but the button that brings it back
  var W = 0, H = 0, dpr = 1, dirty = true, scene = null, target = null, picked = null, glide = null;
  var fov = window.innerHeight > window.innerWidth ? 80 : 62;      // degrees from the bottom of the screen to the top
  function resize() {
    W = over.clientWidth; H = over.clientHeight; dpr = Math.min(window.devicePixelRatio || 1, 2);
    over.width = Math.round(W * dpr); over.height = Math.round(H * dpr); GC.SkyScene.resize();
    reserve(); dirty = true;
  }
  // The parts of the screen the buttons and the heading cover, for the labels to keep out of.
  var reserved = [];
  function reserve() {
    reserved = [document.querySelector('.top'), $('gear'), document.querySelector('.bar'), $('hud'), $('mapCredit'), $('clean')].map(function (el) {
      var b = el.getBoundingClientRect(); return [b.left, b.top, b.width, b.height];
    }).filter(function (b) { return b[2] > 0; });
  }
  function direction(sc, obj) {
    if (obj.kind === 'sun') return sc.sun.dir;
    if (obj.kind === 'moon') return sc.moon.dir;
    if (obj.kind === 'planet') return sc.planets.filter(function (p) { return p.id === obj.id; })[0].dir;
    return A.mul(sc.K, obj.v);
  }
  function build() {
    var ms = nowMs(), lat = place.lat, lon = place.lon, sun = A.sun(lat, lon, ms), moon = A.moon(lat, lon, ms);
    var day = opt.daylight ? GC.smooth(-12, -4, sun.alt) : 0;
    var sc = {
      place: place, ms: ms, w: W, h: H, dpr: dpr, scale: H / 2 / Math.tan(rad(fov) / 2), fov: fov, basis: O.basis(), K: A.skyMatrix(lat, lon, ms),
      sun: sun, moon: moon, planets: A.planets(lat, lon, ms), showers: A.showers(ms), sunAlt: sun.alt, day: day,
      lim: A.limit(opt.daylight ? sun.alt : -90, DARK[opt.dark], moon.alt > -1 ? moon : null), engine: GC.SkyScene.full(),
      opt: opt, target: target, picked: picked, sensing: O.sensing, reserved: reserved
    };
    sc.direction = function (obj) { return direction(sc, obj); };
    return sc;
  }
  function draw() {
    scene = build();
    if (clean) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, over.width, over.height); }
    else V.draw(ctx, scene);
    return scene;
  }
  var hudAt = 0, noCompassTold = false, unsettledTold = false, elsewhereTold = false;
  function hud(now) {
    if (now - hudAt < 250 || !scene) return;
    hudAt = now;
    var f = scene.basis.f, at = A.altaz(f), K = scene.K, j = [0, 1, 2].map(function (i) { return K[0][i] * f[0] + K[1][i] * f[1] + K[2][i] * f[2]; });
    var con = A.nearestConstellation(j), live = time.base == null && !time.hours;
    var ground = at.alt < -10 && !opt.see;                  // looking at the ground: no constellation to name
    var el = $('hud'); el.textContent = 'Looking ' + GC.compass(at.az) + ' · ' + Math.abs(Math.round(at.alt)) + '° ' + (at.alt >= 0 ? 'up' : 'down') + (con && !ground ? ' · ' + con.name : '');
    var small = document.createElement('small');
    small.textContent = (live ? clock(scene.ms) : dayClock(scene.ms)) + ' · ' + (place.name || 'Chosen place') + (scene.sunAlt > -0.8 && opt.daylight ? ' · daytime' : scene.sunAlt > -12 && opt.daylight ? ' · twilight' : '');
    el.appendChild(small);
    $('mapCredit').hidden = !GC.SkyScene.mapSeen(scene);
    if (ground && opt.map && !place.here && !elsewhereTold) { elsewhereTold = true; note('This map is of ' + (place.name || 'the chosen place') + ', not where you are.', 9000, { label: 'Use where I am', run: function () { locate(false); } }); }
    var was = String(reserved); reserve(); if (String(reserved) !== was) dirty = true;
    if (O.sensing && O.compass !== 'ok' && !noCompassTold) { noCompassTold = true; note('No compass reading: drag sideways to line the sky up with the Moon or a bright star.', 9000); }
    else if (O.sensing && O.compass === 'ok' && !O.settled && !unsettledTold) { unsettledTold = true; note('Hold the phone upright at eye level for a moment so the compass can settle.', 7000); }
  }

  var lastT = 0;
  function tick(t) {
    requestAnimationFrame(tick);
    var dt = lastT ? (t - lastT) / 1000 : 0.016; lastT = t;
    if (document.hidden) return;
    if (O.step(dt)) dirty = true;
    if (glide && !O.sensing) {                          // turning toward something found
      var k = 1 - Math.pow(0.86, dt * 60), at = A.altaz(direction(scene, glide)), dAz = ((at.az - O.az + 540) % 360) - 180, dAlt = GC.clamp(at.alt, -89, 89) - O.alt;
      O.az = (O.az + dAz * k + 360) % 360; O.alt += dAlt * k; dirty = true;
      if (Math.abs(dAz) < 0.3 && Math.abs(dAlt) < 0.3) glide = null;
    }
    var moved = dirty; dirty = false;
    GC.SkyScene.tick(t, moved, draw);                   // it also keeps up with the turning sky
    hud(t);
  }

  // ---------- touch ----------
  var pts = {}, moved = 0, downAt = 0, pinch = 0;
  function count() { return Object.keys(pts).length; }
  function spread() { var k = Object.keys(pts); return Math.hypot(pts[k[0]].x - pts[k[1]].x, pts[k[0]].y - pts[k[1]].y); }
  function zoom(f) { fov = GC.clamp(fov * f, 20, 105); dirty = true; }
  over.addEventListener('pointerdown', function (e) {
    pts[e.pointerId] = { x: e.clientX, y: e.clientY }; try { over.setPointerCapture(e.pointerId); } catch (x) { /* synthetic pointer */ }
    if (count() === 1) { moved = 0; downAt = Date.now(); }
    if (count() === 2) pinch = spread();
    glide = null;
  });
  over.addEventListener('pointermove', function (e) {
    var p = pts[e.pointerId]; if (!p || !scene) return;
    var dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
    if (count() === 2) { var s = spread(); if (pinch > 10 && s > 10) zoom(pinch / s); pinch = s; return; }
    if (moved < 6) return;
    O.drag(dx, dy, deg(1 / scene.scale)); dirty = true;
    if (O.sensing && Math.abs(O.manual) > 2) note('Compass turned ' + (O.manual > 0 ? '+' : '−') + Math.abs(Math.round(O.manual)) + '° to line up.', 3500, { label: 'Reset', run: function () { O.manual = 0; } });
  });
  function up(e) {
    if (!pts[e.pointerId]) return;
    delete pts[e.pointerId];
    if (e.type === 'pointerup' && !count() && moved < 8 && Date.now() - downAt < 500 && scene && !clean) show(V.pick(scene, e.clientX, e.clientY));
  }
  over.addEventListener('pointerup', up);
  over.addEventListener('pointercancel', up);
  over.addEventListener('wheel', function (e) { e.preventDefault(); zoom(Math.exp(e.deltaY * 0.001)); }, { passive: false });
  document.addEventListener('keydown', function (e) {
    if (/INPUT|TEXTAREA/.test(e.target.tagName)) return;
    var step = fov / 12, k = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }[e.key];
    if (k && !O.sensing) { O.az = (O.az + k[0] + 360) % 360; O.alt = GC.clamp(O.alt + k[1], -89, 89); glide = null; dirty = true; e.preventDefault(); }
    else if (e.key === '+' || e.key === '=') zoom(0.85); else if (e.key === '-') zoom(1.18);
    else if (e.key === 'Escape') { closeSheets(); hideInfo(); }
  });

  // ---------- what something is ----------
  function title(o) { return o.kind === 'deep' ? o.name + (o.common ? ' · ' + o.common : '') : o.name || o.desig || 'A star'; }
  function altOf(o, ms) {
    if (o.kind === 'sun') return A.sun(place.lat, place.lon, ms).alt;
    if (o.kind === 'moon') return A.moon(place.lat, place.lon, ms).alt;
    if (o.kind === 'planet') return A.planets(place.lat, place.lon, ms).filter(function (p) { return p.id === o.id; })[0].alt;
    return A.altaz(A.mul(A.skyMatrix(place.lat, place.lon, ms), o.v)).alt;
  }
  function whereText(o, sc) {
    var at = A.altaz(direction(sc, o)), level = o.kind === 'sun' || o.kind === 'moon' ? -0.83 : -0.3, ev = A.events(function (ms) { return altOf(o, ms); }, sc.ms, level);
    var s = at.alt >= 0 ? Math.round(at.alt) + '° up in the ' + GC.compass(at.az) : 'Below the horizon';
    if (at.alt >= 0) s += ev.set ? ' · sets ' + clock(ev.set) : ' · does not set today';
    else s += ev.rise ? ' · rises ' + clock(ev.rise) : ' · does not rise here today';
    return s;
  }
  function facts(o, sc) {
    var out = [];
    if (o.kind === 'star') {
      out.push('Star, ' + A.colourWord(o.bv) + (o.name && o.desig ? ' · ' + o.desig : ''));
      var c = A.nearestConstellation(o.v); if (c) out.push('In or beside ' + c.name);
      out.push('Brightness ' + o.mag.toFixed(1) + (o.mag <= sc.lim ? '' : ' (too faint to see now)'));
    } else if (o.kind === 'planet') {
      var p = sc.planets.filter(function (q) { return q.id === o.id; })[0];
      out.push('Planet · brightness ' + p.mag.toFixed(1));
      out.push((p.distAU * 149.6).toFixed(0) + ' million km away; its light takes ' + Math.round(p.distAU * 8.317) + ' minutes');
    } else if (o.kind === 'moon') {
      var m = sc.moon;
      out.push(A.phaseName(m.phase) + ' · ' + Math.round(m.illum * 100) + '% lit');
      out.push(Math.round(m.distKm / 1000) * 1000 + ' km away');
    } else if (o.kind === 'sun') out.push('Our star. Never look straight at it.');
    else if (o.kind === 'deep') out.push(o.type + ' · brightness ' + o.mag.toFixed(1) + (o.mag > 6 ? ' (needs binoculars)' : ''));
    else if (o.kind === 'constellation') out.push('Constellation' + (o.english ? ' · “' + o.english + '”' : ''));
    else if (o.kind === 'shower') { out.push('Meteor shower, peaking about ' + o.peak); out.push('Up to ' + o.rate + ' an hour at the peak under a dark sky; meteors appear all over, streaking away from this point'); }
    return out;
  }
  function hideInfo() { $('info').hidden = true; if (picked) { picked = null; dirty = true; } }
  function show(o) {
    if (!o) { hideInfo(); if (target) { target = null; glide = null; dirty = true; } return; }
    picked = o; dirty = true;
    var card = $('info'), sc = scene; card.textContent = ''; card.hidden = false;
    function el(tag, text, cls) { var n = document.createElement(tag); n.textContent = text; if (cls) n.className = cls; card.appendChild(n); return n; }
    el('h2', title(o));
    el('button', '✖', 'btn square x').addEventListener('click', function () { target = null; glide = null; hideInfo(); });
    facts(o, sc).forEach(function (f) { el('p', f); });
    el('p', whereText(o, sc));
    if (target !== o) el('button', 'Point me to it', 'btn find').addEventListener('click', function () { find(o); });
  }
  function find(o) {
    closeSheets(); target = o; picked = null; dirty = true; $('info').hidden = true;
    if (!O.sensing) glide = o;
    var up = A.altaz(direction(scene, o)).alt >= 0;
    if (!up && !opt.see) note(title(o) + ' is below the horizon now. ' + whereText(o, scene).replace('Below the horizon · ', 'It ') + '.', 8000, { label: 'See through the ground', run: function () { opt.see = true; save(); syncSettings(); dirty = true; } });
    else if (O.sensing) note('Follow the arrow to ' + title(o) + '.', 3000);
  }

  // ---------- Find ----------
  function everything() {
    var cat = A.catalog(), list = [scene.moon].concat(scene.planets, [scene.sun]).concat(scene.showers);
    var cons = cat.constellations.slice().sort(function (a, b) { return a.rank - b.rank || a.name.localeCompare(b.name); });
    var stars = cat.stars.filter(function (s) { return s.name; });
    var deep = cat.messier.slice().sort(function (a, b) { return a.mag - b.mag; });
    return list.concat(cons, stars, deep);
  }
  var KIND = { sun: 'Sun', moon: 'Moon', planet: 'planet', star: 'star', constellation: 'constellation', deep: 'deep sky', shower: 'meteor shower' };
  function fill(ul, items) {
    ul.textContent = '';
    items.forEach(function (o) {
      var li = document.createElement('li'), b = document.createElement('button'), s = document.createElement('span'), m = document.createElement('small');
      var up = A.altaz(direction(scene, o)).alt >= 0;
      b.type = 'button'; s.textContent = title(o); m.textContent = (KIND[o.kind] || '') + (up ? ' · up now' : ' · not up');
      b.appendChild(s); b.appendChild(m); b.addEventListener('click', function () { find(o); }); li.appendChild(b); ul.appendChild(li);
    });
  }
  function search() {
    var q = $('findText').value.trim().toLowerCase(), all = everything(), out;
    if (!q) out = all.filter(function (o) { return o.kind !== 'star' && o.kind !== 'deep' ? o.kind !== 'constellation' || o.rank === 1 : o.kind === 'star' ? o.mag < 1.5 : o.mag < 6; });
    else out = all.filter(function (o) { return (title(o) + ' ' + (o.english || '') + ' ' + (o.desig || '') + ' ' + (o.type || '')).toLowerCase().indexOf(q) >= 0; }).sort(function (a, b) {
      return (title(b).toLowerCase().indexOf(q) === 0) - (title(a).toLowerCase().indexOf(q) === 0);
    });
    fill($('findList'), out.slice(0, 80));
  }

  // ---------- Tonight ----------
  var tonightKey = '';
  function tonight() {
    var body = $('tonightBody'), ms = nowMs(), d = new Date(ms);
    var noon = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12).getTime(); if (d.getHours() < 6) noon -= 86400000;
    var key = noon + '|' + place.lat + '|' + place.lon;
    if (key === tonightKey) return;
    tonightKey = key; body.textContent = '';
    function el(tag, text, cls) { var n = document.createElement(tag); n.textContent = text; if (cls) n.className = cls; body.appendChild(n); return n; }
    function sunAlt(t) { return A.sun(place.lat, place.lon, t).alt; }
    var day = A.events(sunAlt, noon, -0.83), dark = A.events(sunAlt, noon, -18);
    el('p', (day.set ? 'Sunset ' + clock(day.set) : 'The Sun does not set') + (day.rise ? ' · sunrise ' + clock(day.rise) : ''), 'line');
    el('p', dark.set && dark.rise ? 'Fully dark from ' + clock(dark.set) + ' to ' + clock(dark.rise) : sunAlt(noon + 43200000) < -18 ? 'Dark all night' : 'Never fully dark tonight', 'small');
    var from = day.set || noon + 6 * 3600000, to = day.rise && day.rise > from ? day.rise : from + 12 * 3600000, items = [];
    var m = A.moon(place.lat, place.lon, from + (to - from) / 2), mev = A.events(function (t) { return A.moon(place.lat, place.lon, t).alt; }, noon, -0.83);
    items.push([scene.moon, 'Moon', A.phaseName(m.phase) + ', ' + Math.round(m.illum * 100) + '% lit' + (mev.rise ? ' · rises ' + clock(mev.rise) : '') + (mev.set ? ' · sets ' + clock(mev.set) : '')]);
    scene.planets.forEach(function (p) {
      var best = -90, at = 0, first = 0, lastUp = 0, az = 0;
      for (var t = from + 1800000; t <= to - 1800000; t += 900000) {
        var q = A.planets(place.lat, place.lon, t).filter(function (x) { return x.id === p.id; })[0];
        if (q.alt > 7) { first = first || t; lastUp = t; }
        if (q.alt > best) { best = q.alt; at = t; az = q.az; }
      }
      if (first) items.push([p, p.name, 'up ' + clock(first) + ' to ' + clock(lastUp) + ' · highest ' + Math.round(best) + '° ' + GC.compass(az) + ' at ' + clock(at)]);
    });
    A.showers(from).forEach(function (s) { items.push([s, s.name + ' meteors', 'peak about ' + s.peak + ' · up to ' + s.rate + ' an hour under a dark sky']); });
    var ul = document.createElement('ul'); ul.className = 'list'; body.appendChild(ul);
    items.forEach(function (it) {
      var li = document.createElement('li'), b = document.createElement('button'), s = document.createElement('span'), sm = document.createElement('small');
      b.type = 'button'; s.textContent = it[1]; sm.textContent = it[2]; b.appendChild(s); b.appendChild(sm); b.addEventListener('click', function () { find(it[0]); }); li.appendChild(b); ul.appendChild(li);
    });
    if (items.length === 1) el('p', 'No planets well placed in the dark hours tonight.', 'small');
  }

  // ---------- sheets, buttons, settings ----------
  var SHEETS = ['findSheet', 'tonightSheet', 'setSheet'];
  function closeSheets() { SHEETS.forEach(function (id) { $(id).hidden = true; }); }
  function open(id) {
    var was = !$(id).hidden; closeSheets(); hideInfo();
    if (was || !scene) return;
    $(id).hidden = false;
    if (id === 'findSheet') { $('findText').value = ''; search(); }
    if (id === 'tonightSheet') { tonightKey = ''; tonight(); }
    if (id === 'setSheet') syncSettings();
  }
  function syncSettings() {
    document.querySelectorAll('[data-opt]').forEach(function (b) { b.classList.toggle('on', !!opt[b.dataset.opt]); });
    document.querySelectorAll('[data-dark]').forEach(function (b) { b.classList.toggle('on', b.dataset.dark === opt.dark); });
    $('daylight').classList.toggle('on', opt.daylight);
    $('figBtn').classList.toggle('on', opt.lines || opt.names);
    $('point').classList.toggle('on', O.sensing);
    document.body.classList.toggle('red', opt.red);
    $('placeNow').textContent = placeText();
    $('timeNow').textContent = dayClock(nowMs()) + (time.base == null && !time.hours ? ' (now)' : '');
    $('hours').value = time.hours;
  }
  function change() { save(); syncSettings(); dirty = true; }
  document.querySelectorAll('[data-opt]').forEach(function (b) { b.addEventListener('click', function () { opt[b.dataset.opt] = !opt[b.dataset.opt]; change(); }); });
  document.querySelectorAll('[data-dark]').forEach(function (b) { b.addEventListener('click', function () { opt.dark = b.dataset.dark; change(); }); });
  document.querySelectorAll('[data-close]').forEach(function (b) { b.addEventListener('click', closeSheets); });
  $('gear').addEventListener('click', function () { open('setSheet'); });
  $('clean').addEventListener('click', function () {
    clean = !clean; closeSheets(); hideInfo();
    document.body.classList.toggle('clean', clean);
    $('clean').setAttribute('aria-pressed', String(clean)); $('clean').setAttribute('aria-label', clean ? 'Show everything' : 'Hide everything');
    reserve(); dirty = true;
  });
  $('find').addEventListener('click', function () { open('findSheet'); });
  $('tonight').addEventListener('click', function () { open('tonightSheet'); });
  $('findText').addEventListener('input', search);
  $('daylight').addEventListener('click', function () {
    opt.daylight = !opt.daylight; change();
    if (scene && scene.sunAlt > -6) note(opt.daylight ? 'Sun and daylight back.' : 'Sun and daylight hidden: these are the stars behind the blue.', 3500);
    else note(opt.daylight ? 'Sun and daylight on (it is night now, so nothing changes).' : 'Sun and daylight hidden.', 3000);
  });
  $('figBtn').addEventListener('click', function () { var on = !(opt.lines || opt.names); opt.lines = opt.names = on; change(); });
  $('hours').addEventListener('input', function () { time.hours = +$('hours').value; tonightKey = ''; syncSettings(); dirty = true; });
  $('when').addEventListener('change', function () {
    var t = new Date($('when').value).getTime();
    if (isFinite(t)) { time.base = t; time.hours = 0; O.declination = GC.declination(place.lat, place.lon, t); syncSettings(); dirty = true; }
  });
  $('nowBtn').addEventListener('click', function () { time.base = null; time.hours = 0; $('when').value = ''; syncSettings(); dirty = true; });
  $('locate').addEventListener('click', function () { locate(false); });
  (GC.PLACES || []).forEach(function (p) {
    var b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.textContent = p.name;
    b.addEventListener('click', function () { setPlace({ name: p.name, lat: p.lat, lon: p.lon }); }); $('cities').appendChild(b);
  });
  $('setPlace').addEventListener('click', function () {
    var a = $('lat').value, o = $('lon').value, p = { name: 'Chosen place', lat: +a, lon: +o };
    if (a === '' || o === '' || !valid(p)) { note('Latitude is −90 to 90, longitude −180 to 180.', 4000); return; }
    setPlace(p);
  });

  // ---------- pointing the phone ----------
  var wake = null;
  function keepAwake(on) {
    if (!on) { if (wake) wake.release().catch(function () {}); wake = null; return; }
    if (navigator.wakeLock && !wake) navigator.wakeLock.request('screen').then(function (w) { wake = w; w.addEventListener('release', function () { wake = null; }); }).catch(function () {});
  }
  function point() {
    return O.start().then(function (result) {
      if (result !== 'ok') { note(result === 'denied' ? 'Motion sensors were not allowed. Drag to look around.' : 'No motion sensors here. Drag to look around.', 6000); }
      else { noCompassTold = unsettledTold = false; keepAwake(true); glide = null; }
      syncSettings(); dirty = true;
    });
  }
  $('point').addEventListener('click', function () {
    if (O.sensing) { O.stop(); keepAwake(false); syncSettings(); dirty = true; note('Drag to look around.', 2500); }
    else point();
  });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { dirty = true; if (O.sensing) keepAwake(true); } });
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', function () { setTimeout(resize, 250); });
  $('goPoint').addEventListener('click', function () { $('start').hidden = true; point(); locate(true); });      // the motion question must come straight from the tap
  $('goDrag').addEventListener('click', function () { $('start').hidden = true; locate(true); });

  GC.skyDebug = function () {
    var at = scene && A.altaz(scene.basis.f);
    return scene && { az: at.az, alt: at.alt, fov: fov, lim: scene.lim, sunAlt: scene.sunAlt, day: scene.day, sensing: O.sensing, compass: O.compass, declination: O.declination,
      place: place, opt: opt, target: target && title(target), picked: picked && title(picked), errors: GC.errors, picture: GC.SkyScene.debug() };
  };

  // ---------- start ----------
  O.declination = GC.declination(place.lat, place.lon, nowMs());
  if (!GC.SkyScene.init(sky)) { note('This browser cannot draw the sky (WebGL is off).', 0); return; }
  resize();
  // the first view faces south (north below the equator), or the Moon when it is up
  (function () {
    var m = A.moon(place.lat, place.lon, nowMs());
    O.az = m.alt > 10 ? m.az : place.lat >= 0 ? 180 : 0;
    O.alt = m.alt > 10 ? Math.min(m.alt, 55) : 35;
  })();
  syncSettings();
  GC.autoFade(function () { return !$('start').hidden || SHEETS.some(function (id) { return !$(id).hidden; }); });
  GC.Renderer.onLost = function () { if (!GC.guard.reload()) note('The picture was lost (graphics memory). Reload the page.', 0); };
  requestAnimationFrame(tick);
})();
