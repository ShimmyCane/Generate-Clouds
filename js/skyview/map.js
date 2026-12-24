/* Generate Clouds, night sky page — the map underfoot: what you see when you look down. Two pictures made from
   OpenStreetMap tiles, both centred on the place: the streets round it (about 1 km across) and the district round them
   (about 8 km). Until the tiles come, or if they cannot be had, a plain grid. Map data © OpenStreetMap contributors.
   This is the only thing on the night page that uses the network, and only once someone looks down. */
(function () {
  'use strict';
  var GC = window.GC = window.GC || {};
  var M = GC.SkyMap = { ok: false };               // ok: the picture has map tiles in it (so the credit is due)
  var SIZE = 1024, ZOOM = [17, 14], GRID_KM = 0.1, PAPER = '#ccc7ba';
  var key = '';

  M.key = function (place) { return place.lat.toFixed(4) + ',' + place.lon.toFixed(4) + ',' + Math.round(place.acc || 0); };
  // km on the ground to one pixel of a level (Web Mercator)
  function kmPerPx(lat, z) { return 40075.017 * Math.cos(GC.rad(GC.clamp(lat, -85, 85))) / (GC.merc.TS * Math.pow(2, z)); }

  // Before the tiles, or without them: bare map paper, ruled in squares of 100 m near by (none through the middle: seen end on it makes a streak).
  function grid(cv, step) {
    var g = cv.getContext('2d');
    g.fillStyle = PAPER; g.fillRect(0, 0, SIZE, SIZE);
    if (!step) return;
    g.strokeStyle = '#aaa494'; g.lineWidth = 2; g.beginPath();
    for (var d = (SIZE / 2 + step / 2) % step; d < SIZE; d += step) { g.moveTo(d, 0); g.lineTo(d, SIZE); g.moveTo(0, d); g.lineTo(SIZE, d); }
    g.stroke();
  }
  // You are here, how sure the device is of it, and which way is which.
  function marks(cv, place) {
    var g = cv.getContext('2d'), m = kmPerPx(place.lat, ZOOM[0]) * 1000, c = SIZE / 2;
    g.save();
    if (place.acc > 25) {
      g.fillStyle = 'rgba(31,111,224,0.12)'; g.strokeStyle = 'rgba(31,111,224,0.55)'; g.lineWidth = 2;
      g.beginPath(); g.arc(c, c, Math.min(place.acc / m, c - 4), 0, Math.PI * 2); g.fill(); g.stroke();
    }
    g.fillStyle = '#1f6fe0'; g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.arc(c, c, 12, 0, Math.PI * 2); g.fill(); g.stroke();
    g.font = '700 30px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    ['N', 'E', 'S', 'W'].forEach(function (name, i) {                      // 80 m out, each the right way up to someone facing it
      g.save(); g.translate(c, c); g.rotate(i * Math.PI / 2); g.translate(0, -80 / m);
      g.fillStyle = i ? 'rgba(22,40,66,0.88)' : 'rgba(190,40,30,0.92)'; g.beginPath(); g.arc(0, 0, 24, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fff'; g.fillText(name, 0, 2); g.restore();
    });
    g.restore();
  }
  // Draws one level's tiles over its picture, the place in the middle. Resolves to how many arrived.
  function tiles(cv, place, z) {
    var g = cv.getContext('2d'), TS = GC.merc.TS, n = Math.pow(2, z);
    var left = GC.merc.x(place.lon, z) - SIZE / 2, top = GC.merc.y(place.lat, z) - SIZE / 2, jobs = [];
    function one(tx, ty) {
      return new Promise(function (resolve) {
        var im = new Image(); im.crossOrigin = 'anonymous';
        var t = setTimeout(function () { im.onload = im.onerror = null; resolve(0); }, 15000);
        im.onload = function () { clearTimeout(t); g.drawImage(im, Math.round(tx * TS - left), Math.round(ty * TS - top)); resolve(1); };
        im.onerror = function () { clearTimeout(t); resolve(0); };
        im.src = 'https://tile.openstreetmap.org/' + z + '/' + (((tx % n) + n) % n) + '/' + ty + '.png';
      });
    }
    for (var ty = Math.floor(top / TS); ty * TS < top + SIZE; ty++) if (ty >= 0 && ty < n) {
      for (var tx = Math.floor(left / TS); tx * TS < left + SIZE; tx++) jobs.push(one(tx, ty));
    }
    return Promise.all(jobs).then(function (got) { return got.reduce(function (a, b) { return a + b; }, 0); });
  }

  // Make the map for a place. ready(near, far, halfNearKm, halfFarKm) is called at once with the grid, and again as each level's tiles are in.
  M.load = function (place, ready) {
    var k = M.key(place);
    if (k === key) return;
    key = k; M.ok = false;
    var cvs = ZOOM.map(function (z, i) {
      var cv = document.createElement('canvas'); cv.width = cv.height = SIZE;
      grid(cv, i ? 0 : GRID_KM / kmPerPx(place.lat, z));
      return cv;
    });
    var halves = ZOOM.map(function (z) { return SIZE / 2 * kmPerPx(place.lat, z); });
    function send() { ready(cvs[0], cvs[1], halves[0], halves[1], k); }
    marks(cvs[0], place); send();
    ZOOM.forEach(function (z, i) {
      tiles(cvs[i], place, z).then(function (count) {
        if (k !== key) return;
        if (!count) { if (!i) GC.logError('Map: the tiles could not be loaded. A plain grid stands in.'); return; }
        M.ok = true;
        if (!i) marks(cvs[0], place);
        send();
      });
    });
  };
})();
