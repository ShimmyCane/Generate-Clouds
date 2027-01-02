/* Generate Clouds — the ground colours near the place, from OpenStreetMap map tiles.
   The map's own colours tell the land cover: dark green woods, light green grass and parks, pale
   farmland, blue water, grey built-up areas. Five by five tiles (zoom 14, about 12 km) are read onto
   the same 128 x 128 grid as the fine ground map. A map colour is not a ground colour (the map's plain
   land is almost white, its roads are pink, orange and yellow, and it has names and symbols on it), so
   each grid cell reads 36 map pixels, sorts each into a kind of cover by the map style's own colours,
   leaves out roads, names and symbols (a cell that is all road takes its neighbours' cover), and stores the
   ground colour of that cover as it is seen from outside (an albedo), with the share of the cell that is
   mapped cover rather than the map's plain land (alpha). The shader mixes it in by that share. Light use: one set of 25 tiles per place. Map data © OpenStreetMap contributors. */
(function () {
  'use strict';
  var GC = window.GC = window.GC || {};
  var Osm = GC.Osm = { ok: false, key: '', data: null, T: 128 };
  var Z = 14, TS = GC.merc.TS, NT = 5, KEY_PREFIX = 'osm';
  var wx = GC.merc.x, wy = GC.merc.y;               // Web Mercator, shared with js/map.js (js/core.js)

  // The standard OpenStreetMap style's area colours and the ground each stands for. g: albedo, linear (what the land reflects).
  // A pixel further than NEAR from every colour here is a road, a name, a symbol, a border or the plain background: left out.
  var G_BUILT = [0.13, 0.125, 0.115], G_GRASS = [0.11, 0.17, 0.055], G_WOOD = [0.045, 0.085, 0.035], G_SCRUB = [0.08, 0.105, 0.045],
    G_FARM = [0.17, 0.165, 0.085], G_WATER = [0.02, 0.035, 0.045], G_SAND = [0.42, 0.37, 0.26], G_ROCK = [0.21, 0.2, 0.18], G_ICE = [0.66, 0.7, 0.74];
  var G_PLAIN = [0, 0, 0];                          // the map's plain land: nothing mapped there, so the made-up colour stays
  var COVER = [
    [242, 239, 233, G_PLAIN],
    [224, 223, 223, G_BUILT], [217, 208, 201, G_BUILT], [242, 218, 217, G_BUILT], [255, 214, 209, G_BUILT], [235, 219, 232, G_BUILT],
    [238, 238, 238, G_BUILT], [255, 255, 229, G_BUILT], [245, 220, 186, G_FARM],
    [205, 235, 176, G_GRASS], [200, 250, 204, G_GRASS], [223, 252, 226, G_GRASS], [222, 246, 192, G_GRASS], [170, 224, 203, G_GRASS],
    [170, 203, 175, G_GRASS], [201, 225, 191, G_GRASS], [174, 223, 163, G_GRASS],
    [173, 209, 158, G_WOOD], [157, 202, 138, G_WOOD], [174, 209, 160, G_WOOD],
    [200, 215, 171, G_SCRUB], [214, 217, 159, G_SCRUB],
    [238, 240, 213, G_FARM],
    [170, 211, 223, G_WATER], [181, 208, 208, G_WATER],
    [255, 241, 186, G_SAND], [238, 229, 220, G_ROCK], [221, 236, 236, G_ICE]
  ], NEAR = 9 * 9 * 3;
  function sortPixel(r, g, b) {                     // the ground colour for one map pixel, or null
    var best = null, bd = NEAR;
    for (var k = 0; k < COVER.length; k++) { var c = COVER[k], d = (r - c[0]) * (r - c[0]) + (g - c[1]) * (g - c[1]) + (b - c[2]) * (b - c[2]); if (d < bd) { bd = d; best = c[3]; } }
    return best;
  }
  var K = 6;                                        // map pixels read across and down one grid cell
  function enc(v) { return Math.round(255 * Math.pow(Math.max(v, 0), 1 / 2.2)); }

  function tileImg(x, y) {
    var n = Math.pow(2, Z);
    return new Promise(function (resolve, reject) {
      var im = new Image(); im.crossOrigin = 'anonymous';
      var t = setTimeout(function () { im.src = ''; reject(new Error('map tiles did not answer in time')); }, 15000);
      im.onload = function () { clearTimeout(t); resolve({ im: im, x: x, y: y }); };
      im.onerror = function () { clearTimeout(t); reject(new Error('map tiles could not be loaded')); };
      im.src = 'https://tile.openstreetmap.org/' + Z + '/' + (((x % n) + n) % n) + '/' + y + '.png';
    });
  }

  // Load the colours for a place over a square of half-width span (km). Calls back with the data or null.
  Osm.load = function (place, span) {
    var key = place.lat.toFixed(2) + ',' + place.lon.toFixed(2) + '@' + span.toFixed(1);
    if (Osm.ok && Osm.key === key) return Promise.resolve(Osm.data);
    var cx = wx(place.lon, Z), cy = wy(place.lat, Z), x0 = Math.floor(cx / TS) - 2, y0 = Math.floor(cy / TS) - 2, jobs = [];
    for (var ty = 0; ty < NT; ty++) for (var tx = 0; tx < NT; tx++) jobs.push(tileImg(x0 + tx, y0 + ty));
    return Promise.all(jobs).then(function (tiles) {
      var W = TS * NT, cv = document.createElement('canvas'); cv.width = W; cv.height = W;
      var g = cv.getContext('2d');
      tiles.forEach(function (t) { g.drawImage(t.im, (t.x - x0) * TS, (t.y - y0) * TS); });
      var px = g.getImageData(0, 0, W, W).data, T = Osm.T, out = new Uint8Array(T * T * 4);
      var cell = new Float32Array(T * T * 4), share = new Float32Array(T * T), seen = new Int16Array(T * T);
      for (var j = 0; j < T; j++) for (var i = 0; i < T; i++) {
        var dx = (i / (T - 1) * 2 - 1) * span, dz = (j / (T - 1) * 2 - 1) * span;      // east and south, km
        var lat = GC.clamp(place.lat - dz / 111.2, -85, 85), lon = place.lon + dx / (111.2 * Math.max(Math.cos(GC.rad(lat)), 0.05));
        var X = wx(lon, Z) - x0 * TS, Y = wy(lat, Z) - y0 * TS, cw = 2 * span / (T - 1) / (40075 * Math.cos(GC.rad(lat)) / Math.pow(2, Z) / TS);    // the cell, in map pixels
        var sr = 0, sg = 0, sb = 0, n = 0, plain = 0;
        for (var b = 0; b < K; b++) for (var a = 0; a < K; a++) {
          var XX = GC.clamp(Math.floor(X + ((a + 0.5) / K - 0.5) * cw), 0, W - 1), YY = GC.clamp(Math.floor(Y + ((b + 0.5) / K - 0.5) * cw), 0, W - 1), o = (YY * W + XX) * 4;
          var gc = sortPixel(px[o], px[o + 1], px[o + 2]);
          if (gc === G_PLAIN) plain++;
          else if (gc) { sr += gc[0]; sg += gc[1]; sb += gc[2]; n++; }
        }
        var q = (j * T + i) * 4;
        cell[q] = sr; cell[q + 1] = sg; cell[q + 2] = sb; cell[q + 3] = n; seen[j * T + i] = n + plain;
        if (n + plain) share[j * T + i] = n / (n + plain);
      }
      // cells that were all road or lettering take the cover and share of the cells around them
      for (var pass = 0; pass < 3; pass++) {
       for (var jj = 0; jj < T; jj++) for (var ii = 0; ii < T; ii++) {
        var k0 = jj * T + ii; if (seen[k0]) continue;
        var tr = 0, tg = 0, tb = 0, tn = 0, ts = 0, tc = 0;
        for (var dj = -1; dj <= 1; dj++) for (var di = -1; di <= 1; di++) {
          var i2 = ii + di, j2 = jj + dj; if (i2 < 0 || j2 < 0 || i2 >= T || j2 >= T) continue;
          var k2 = j2 * T + i2; if (!seen[k2] || seen[k2] < 0) continue;
          tr += cell[k2 * 4]; tg += cell[k2 * 4 + 1]; tb += cell[k2 * 4 + 2]; tn += cell[k2 * 4 + 3]; ts += share[k2]; tc++;
        }
        if (tc) { cell[k0 * 4] = tr; cell[k0 * 4 + 1] = tg; cell[k0 * 4 + 2] = tb; cell[k0 * 4 + 3] = tn; share[k0] = ts / tc; seen[k0] = -1; }
       }
       for (var k1 = 0; k1 < T * T; k1++) if (seen[k1] < 0) seen[k1] = 1;
      }
      for (var k = 0; k < T * T; k++) {
        var nn = cell[k * 4 + 3], d = k * 4;
        if (nn) { out[d] = enc(cell[k * 4] / nn); out[d + 1] = enc(cell[k * 4 + 1] / nn); out[d + 2] = enc(cell[k * 4 + 2] / nn); }
        out[d + 3] = nn ? Math.round(255 * GC.clamp(share[k], 0, 1)) : 0;
      }
      Osm.data = out; Osm.ok = true; Osm.key = key;
      return out;
    }).catch(function (e) {
      Osm.ok = false; Osm.data = null;
      GC.logError('Map colours: ' + ((e && e.message) || 'no connection') + '. The ground keeps its made-up colours.');
      return null;
    });
  };
  Osm.clear = function () { Osm.ok = false; Osm.data = null; Osm.key = ''; };
})();
