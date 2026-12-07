/* Generate Clouds — the climate prior (baked by tools/bake_climate.py into js/climo_data.js, ERA5 via Open-Meteo, CC BY 4.0).
   A 10 degree world table of monthly cloud cover by layer and prevailing wind. It never replaces live weather data:
   it fills in the sky around the place where no regional data exists (an Atlas scene, offline, a saved sample), by how much the
   climate there differs from the climate at the place: "here is as cloudy as the data says; a cell over the Sahara is clearer, a cell over the
   Southern Ocean is cloudier". Cost: one decode at start (about 47 KB), then 25 or 81 table reads a minute of sky; nothing per pixel. */
(function () {
  'use strict';
  var GC = window.GC = window.GC || {};
  var NX = 36, NY = 18, NV = 6, tab = null;
  function load() {
    if (tab || !window.GC_CLIMO) return tab;
    var bin = atob(window.GC_CLIMO); tab = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) tab[i] = bin.charCodeAt(i);
    return tab;
  }
  // The table at a place in a month (0..11), bilinear on the 10 degree grid: { low, mid, high (0..1), u, v (m/s toward), ws (m/s, 10 m) }, or null without the table.
  function at(lat, lon, month) {
    var t = load(); if (!t) return null;
    var fy = GC.clamp((85 - lat) / 10, 0, NY - 1.001), y0 = Math.floor(fy), ty = fy - y0;
    var fx = ((((lon + 175) / 10) % NX) + NX) % NX, x0 = Math.floor(fx), tx = fx - x0, x1 = (x0 + 1) % NX;
    function v(k, x, y) { return t[(((month * NY + y) * NX) + x) * NV + k]; }
    function m(k) { return GC.lerp(GC.lerp(v(k, x0, y0), v(k, x1, y0), tx), GC.lerp(v(k, x0, y0 + 1), v(k, x1, y0 + 1), tx), ty); }
    return { low: m(0) / 255, mid: m(1) / 255, high: m(2) / 255, u: (m(3) - 128) / 4, v: (m(4) - 128) / 4, ws: m(5) / 8 };
  }
  // Synthesised regional cover for every hour of a timeline: cells[hour][point] = [low, mid, high], the same layout as W.gridSeries.
  // spec = { N, STEP } (km). Each cell = the place's own cover that hour + (climate there - climate at the place), a little compressed.
  function region(place, tl, spec) {
    var c0 = at(place.lat, place.lon, month(tl.startMs)); if (!c0) return null;
    var n = spec.N, half = (n - 1) / 2, kx = Math.max(111.2 * Math.cos(GC.rad(place.lat)), 5), d = [];
    for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) {
      var la = GC.clamp(place.lat - (r - half) * spec.STEP / 111.2, -89, 89), lo = ((place.lon + (c - half) * spec.STEP / kx + 540) % 360) - 180, a = at(la, lo, month(tl.startMs));
      d.push([a.low - c0.low, a.mid - c0.mid, a.high - c0.high]);
    }
    return tl.hours.map(function (h) {
      var w = h.wx;
      return d.map(function (e) { return [GC.clamp(w.low + 0.8 * e[0], 0, 1), GC.clamp(w.mid + 0.8 * e[1], 0, 1), GC.clamp(w.high + 0.8 * e[2], 0, 1)]; });
    });
  }
  function month(ms) { return new Date(ms).getUTCMonth(); }
  GC.Climo = { at: at, region: region, month: month, ready: function () { return !!load(); } };
})();
