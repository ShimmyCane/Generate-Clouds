/* Generate Clouds — a surprise as the page opens: a random well-known city and a random sky.
   Most opens take one of the Cloud atlas scenes (made-up weather, labelled as such), moved to a random city on today's
   date, with its cloud shapes shuffled and its wind and view turned a little, so no two opens look the same.
   Some opens take a city where the saved "Skies right now" list shows a real storm, rain or a cloudy sunrise or sunset.
   Content and chance only: the page (js/app.js) draws what this returns. */
(function () {
  'use strict';
  var GC = window.GC = window.GC || {};

  // How often each kind of sky comes up. Sunrises, sunsets and storms come first, as asked for.
  var MOODS = { golden: 0.40, storm: 0.28, day: 0.14, fog: 0.08, night: 0.10 };
  var LIVE_SHARE = 0.25, LIVE_FRESH_MS = 90 * 60000;
  var KEY = 'gc.surprise', KEEP_SCENES = 8, KEEP_CITIES = 6;
  // Scenes drawn for a particular kind of ground: they keep the place they were made for.
  var OWN_GROUND = { 'wave-coast': 1 };

  function sunEl(kind) { var m = /^el(-?\d+)$/.exec(kind); return m ? +m[1] : null; }

  // Each scene's kind, read from what it is (so a new atlas scene joins by itself).
  function moodOf(p) {
    var ov = p.ov || {}, el = sunEl(p.sun);
    if (ov.lightning || (p.wx && (p.wx.code >= 51 || p.wx.precip > 0))) return 'storm';
    if (ov.fog || (p.wx && (p.wx.code === 45 || p.wx.code === 48))) return 'fog';
    if (el != null && el <= -8) return 'night';
    if (p.sun === 'golden' || p.sun === 'dusk' || /^rise\+/.test(p.sun) || (el != null && el <= 12)) return 'golden';
    return 'day';
  }

  // Scenes that face a point among the stars or a planet were set for the atlas place's sky; a Moon scene searches
  // the days ahead for its Moon, which the morning mirror would break.
  function canMove(p) { return !p.place && !OWN_GROUND[p.id] && p.cam.toward !== 'sky' && p.cam.toward !== 'planet'; }
  function canMirror(p) { return !p.moon && p.sun !== 'day' && !/^rise\+/.test(p.sun) && p.sun.indexOf('am:') !== 0; }

  function pickWeighted(list, weight, rnd) {
    var sum = 0, i; for (i = 0; i < list.length; i++) sum += weight(list[i]);
    var r = rnd() * sum;
    for (i = 0; i < list.length; i++) { r -= weight(list[i]); if (r <= 0) return list[i]; }
    return list[list.length - 1];
  }
  // An evening scene's words for the morning.
  function morning(s) {
    return s.replace(/after sunset/g, 'before sunrise').replace(/After sunset/g, 'Before sunrise').replace(/at sunset/g, 'at sunrise')
      .replace(/sunset/g, 'sunrise').replace(/Sunset/g, 'Sunrise').replace(/dusk/g, 'dawn').replace(/Dusk/g, 'Dawn')
      .replace(/evening/g, 'morning').replace(/Evening/g, 'Morning')
      .replace(/in the afternoon/g, 'in the morning').replace(/afternoon/g, 'morning');
  }
  function rotWind(w, d) { return w ? { s: w.s, d: ((w.d + d) % 360 + 360) % 360 } : w; }

  // Does this scene's sun happen at this place today? (polar night and midnight sun have no sunset, no dark night)
  function sunWorks(p, kind, place, now) {
    var off = GC.Weather.guessOffset(place.lon), day = GC.Weather.msToLocal(now + off * 1000).slice(0, 10);
    var dayStart = GC.Weather.localToMs(day + 'T00:00') - off * 1000;
    if (p.sun === 'day') { var noon = GC.Sun.find('noon', dayStart, place.lat, place.lon); return GC.Sun.pos(noon, place.lat, place.lon).el > 20; }
    return GC.Sun.find(kind, dayStart, place.lat, place.lon) != null;
  }

  var Sp = GC.Surprise = { MOODS: MOODS, moodOf: moodOf };

  // A made-up sky: a copy of an atlas scene, moved and varied. opts.rnd: a random number source (for tests), opts.now: ms.
  Sp.scene = function (opts) {
    opts = opts || {};
    var rnd = opts.rnd || Math.random, now = opts.now || Date.now(), seen = opts.seen || { scenes: [], cities: [] };
    var all = (GC.PRESETS || []).filter(function (p) { return !p.hidden; });
    var by = {}; all.forEach(function (p) { var m = moodOf(p); (by[m] = by[m] || []).push(p); });
    var moods = Object.keys(MOODS).filter(function (m) { return by[m] && by[m].length; });
    var mood = opts.mood || pickWeighted(moods, function (m) { return MOODS[m]; }, rnd);
    var pool = by[mood].filter(function (p) { return seen.scenes.indexOf(p.id) < 0; });
    if (!pool.length) pool = by[mood];
    var base = pool[Math.floor(rnd() * pool.length)];
    var p = JSON.parse(JSON.stringify(base));

    // sunrise or sunset: an evening scene is mirrored to the morning half the time (the sun rises where it would set)
    if (canMirror(p) && rnd() < 0.5) { p.sun = 'am:' + p.sun; p.name = morning(p.name); p.text = morning(p.text) + ' Here it is the same light in the morning, with the sun rising.'; }
    if (p.sun === 'day') p.shiftH = -1.5 + rnd() * 6.5;          // from early morning to late afternoon, not always mid-morning

    // the place: a random well-known city where this sun happens today, else the scene's own place
    if (canMove(p)) {
      var cities = GC.CITIES.concat([GC.ATLAS_PLACE]).filter(function (c) { return seen.cities.indexOf(c.name) < 0; });
      for (var tries = 0; tries < 24 && cities.length; tries++) {
        var i = Math.floor(rnd() * cities.length), c = cities[i];
        if (sunWorks(p, p.sun === 'day' ? 'noon' : p.sun, c, now)) { p.place = { name: c.name, region: c.region, lat: c.lat, lon: c.lon, city: c.city !== false }; break; }
        cities.splice(i, 1);
      }
      if (!p.place && p.sun.indexOf('am:') === 0) { p.sun = base.sun; p.name = base.name; p.text = base.text; }   // nowhere had the morning: the evening at the atlas place
    }

    // the same scene never looks the same twice: new cloud shapes, the wind and the view turned a little
    p.ov = p.ov || {};
    p.ov.shuffle = 1 + Math.floor(rnd() * 997);
    var dw = Math.round((rnd() * 2 - 1) * 50);
    if (p.wx) ['wind', 'w850', 'w500', 'w300', 'w100'].forEach(function (k) { if (p.wx[k]) p.wx[k] = rotWind(p.wx[k], dw); });
    ['low', 'mid', 'high'].forEach(function (k) {                // a little more or less of each layer that is partly there
      var v = p.wx && p.wx[k]; if (v > 0.15 && v < 0.9) p.wx[k] = p.wx.next[k] = GC.clamp(v * (0.9 + rnd() * 0.2), 0, 1);
    });
    if (!p.cam.orbit && !(p.cam.fov < 30)) p.cam.turn = (p.cam.turn || 0) + Math.round((rnd() * 2 - 1) * 12);
    p.surprise = { from: base.id, mood: mood, morning: p.sun.indexOf('am:') === 0 };
    return p;
  };

  // A real sky right now, from the saved "Skies right now" list: a storm or rain in daylight, or a cloudy sunrise or sunset.
  // Returns a city, or null when the list is old, missing, or has nothing of the kind.
  Sp.live = function (res, opts) {
    opts = opts || {};
    var rnd = opts.rnd || Math.random, now = opts.now || Date.now(), seen = opts.seen || { scenes: [], cities: [] };
    if (!res || !res.at || now - res.at > LIVE_FRESH_MS) return null;              // rows from the last 90 minutes only
    var g = {}; res.groups.forEach(function (x) { g[x.id] = x.cities; });
    var cloudy = {}; ['broken', 'wisps', 'overcast'].forEach(function (k) { (g[k] || []).forEach(function (c) { cloudy[c.place.name] = 1; }); });
    var list = [];
    ['storm', 'rain'].forEach(function (k) { (g[k] || []).forEach(function (c) { if (GC.Sun.pos(now, c.place.lat, c.place.lon).el > -4) list.push(c.place); }); });
    (g.golden || []).forEach(function (c) { if (cloudy[c.place.name]) list.push(c.place); });
    list = list.filter(function (c) { return seen.cities.indexOf(c.name) < 0; });
    return list.length ? list[Math.floor(rnd() * list.length)] : null;
  };

  // What the page opens on: { live: city } or { scene: atlas scene copy }. Remembers the last few, so they don't come back soon.
  Sp.pick = function (res, opts) {
    opts = opts || {};
    var rnd = opts.rnd || Math.random;
    var seen = GC.store.get(KEY, null) || {}; seen = { scenes: seen.scenes || [], cities: seen.cities || [] };
    opts.seen = seen;
    var city = rnd() < LIVE_SHARE ? Sp.live(res, opts) : null, out, name, id;
    if (city) { out = { live: city }; name = city.name; id = 'live'; }
    else { out = { scene: Sp.scene(opts) }; name = out.scene.place ? out.scene.place.name : GC.ATLAS_PLACE.name; id = out.scene.surprise.from; }
    seen.scenes = [id].concat(seen.scenes.filter(function (x) { return x !== id; })).slice(0, KEEP_SCENES);
    seen.cities = [name].concat(seen.cities.filter(function (x) { return x !== name; })).slice(0, KEEP_CITIES);
    GC.store.set(KEY, seen);
    return out;
  };
})();
