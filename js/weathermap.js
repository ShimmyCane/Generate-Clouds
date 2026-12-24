/* Generate Clouds — weather patterns at the scale seen from high up (research/weather-patterns/): the turning storm systems
   of the middle latitudes with their fronts, the band of showers near the equator, the clear belts either side of it, the low
   sheet clouds off west coasts and, in season, a tropical cyclone or two.

   It is MADE-UP: the systems are placed by chance from the date, not from any forecast. It shows only high above the ground,
   where the weather data does not reach, and the satellite picture takes over from it in space when there is one.

   GC.WxMap.make(day, done) builds a W x H cover picture of the whole Earth (row 0 = north, 0..255), a few rows at a time.
*/
(function () {
  'use strict';
  var GC = window.GC = window.GC || {};
  var W = 720, H = 360, D2R = Math.PI / 180, KM = 111.19;

  // value noise in three dimensions, sampled on the unit sphere: no seam at the date line, no pinching at the poles
  function hash(x, y, z) {
    var h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177) | 0;
    h = Math.imul(h ^ (h >>> 13), 1103515245);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  }
  function noise(x, y, z) {
    var ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), fx = x - ix, fy = y - iy, fz = z - iz;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
    var a = hash(ix, iy, iz), b = hash(ix + 1, iy, iz), c = hash(ix, iy + 1, iz), d = hash(ix + 1, iy + 1, iz);
    var e = hash(ix, iy, iz + 1), f = hash(ix + 1, iy, iz + 1), g = hash(ix, iy + 1, iz + 1), k = hash(ix + 1, iy + 1, iz + 1);
    var lo = a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
    var hi = e + (f - e) * fx + (g - e) * fy + (e - f - g + k) * fx * fy;
    return lo + (hi - lo) * fz;
  }
  function fbm(x, y, z, oct) {
    var s = 0, a = 0.5, n = 0;
    for (var i = 0; i < oct; i++) { s += a * noise(x, y, z); n += a; a *= 0.55; x = x * 2.03 + 11.1; y = y * 2.03 + 5.3; z = z * 2.03 + 7.7; }
    return s / n;
  }
  function smooth(a, b, x) { var t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
  function gauss(x) { return Math.exp(-x * x); }
  function angle(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }
  function wrapLon(d) { return ((d + 540) % 360) - 180; }

  // The systems of one day. day = days since 1970 (UT). Each travels and is replaced by another after a while.
  function systems(day) {
    var list = [], month = new Date(day * 86400000).getUTCMonth();
    [1, -1].forEach(function (hem) {
      for (var i = 0; i < 6; i++) {
        var gen = Math.floor((day + i * 1.7) / 6);                       // a storm lasts about six days
        var r1 = hash(i, gen, hem + 3), r2 = hash(i, gen, hem + 17), r3 = hash(i, gen, hem + 29);
        list.push({ hem: hem, lat: hem * (41 + 17 * r1), lon: wrapLon(i * 60 + r2 * 34 + day * 8 + (hem > 0 ? 0 : 23)), R: 1300 + 900 * r3, arms: 1, b: 1.8 + 0.6 * r2, k: 1 });
      }
    });
    var summer = month >= 5 && month <= 10 ? 1 : -1;
    for (var j = 0; j < 2; j++) {
      var g2 = Math.floor((day + j * 4) / 9), s1 = hash(j, g2, 41), s2 = hash(j, g2, 43);
      list.push({ hem: summer, lat: summer * (13 + 10 * s1), lon: wrapLon(j * 170 + s2 * 120 - day * 4), R: 260 + 220 * s1, arms: 2, b: 2.6, k: 0 });
    }
    return list;
  }
  // Low, sheet-like cloud over cold sea off west coasts: [latitude, longitude, half height, half width, degrees].
  var DECKS = [[28, -130, 9, 15], [-20, -88, 12, 15], [-19, 4, 9, 12], [24, -27, 7, 10], [-31, 98, 8, 11]];

  // Cover 0..1 at a point, degrees. season = degrees the climate belts have shifted north.
  function coverAt(lat, lon, day, sys, season) {
    var cl = Math.cos(lat * D2R), x = cl * Math.cos(lon * D2R), y = cl * Math.sin(lon * D2R), z = Math.sin(lat * D2R);
    // everything is pushed about by slow eddies, so no belt is a straight stripe and no storm is a perfect spiral
    var wLat = lat + (fbm(x * 4, y * 4, z * 4, 3) - 0.5) * 16;
    var wLon = lon + (fbm(x * 4 + 31, y * 4 + 17, z * 4, 3) - 0.5) * 22;
    var drift = -(day % 45) * 8 * D2R;                                    // detail travels with the storms (all one way: a shear would streak it)
    var xd = cl * Math.cos(lon * D2R + drift), yd = cl * Math.sin(lon * D2R + drift);
    var fine = fbm(xd * 14, yd * 14, z * 22, 5);                         // drawn out east to west, as the winds draw cloud out
    var itcz = gauss((wLat - 5 - season) / 7), dry = gauss((Math.abs(wLat - season) - 24) / 9), track = gauss((Math.abs(wLat) - 52) / 13);
    var c = 0.46 - 0.30 * dry + 0.03 * track + 0.10 * smooth(60, 75, Math.abs(lat)) + (fine - 0.5) * 1.5;
    var clump = fbm(x * 17 + 3, y * 17, z * 17, 4);
    c = c * (1 - 0.6 * itcz) + itcz * (0.10 + 0.95 * smooth(0.47, 0.68, clump));     // the tropics: clusters of showers, clear between

    for (var d = 0; d < DECKS.length; d++) {
      var dk = DECKS[d], u = (wLat - dk[0]) / dk[2], v = wrapLon(wLon - dk[1]) / dk[3], in0 = smooth(1.7, 0.1, u * u + v * v + (fine - 0.5) * 2.2);
      if (in0 > 0) c = c * (1 - in0) + in0 * (0.42 + 0.62 * fbm(x * 55, y * 55, z * 55, 3) + 0.35 * (clump - 0.5));
    }
    for (var i = 0; i < sys.length; i++) {
      var s = sys[i];
      if (Math.abs(wLat - s.lat) * KM > s.R * 2) continue;
      var dx = wrapLon(wLon - s.lon) * KM * Math.cos((wLat + s.lat) / 2 * D2R), dy = (wLat - s.lat) * KM;
      var r = Math.sqrt(dx * dx + dy * dy) / s.R;
      if (r > 2) continue;
      // th is measured so that the storm turns the right way: against the clock in the north, with it in the south
      var th = s.hem * Math.atan2(dy, dx), twist = s.b * Math.log(Math.max(r, 0.04)), cloud, clear = 0;
      if (s.k === 1) {
        var main = gauss(angle(th + twist + 2.2) / (0.34 + 1.0 * gauss(r / 0.5))) * smooth(2.0, 1.0, r);    // cold front into the comma head
        var warm = gauss(angle(th - 0.25 + 0.3 * twist) / 0.7) * smooth(0.05, 0.25, r) * smooth(1.15, 0.45, r);
        var head = gauss((r - 0.26) / 0.34) * smooth(-0.8, 0.5, Math.sin(th));
        cloud = Math.max(main, 0.92 * warm, head);
        clear = gauss(angle(th + twist + 3.7) / 0.55) * smooth(0.04, 0.15, r) * smooth(1.4, 0.7, r);        // the dry slot behind the front
        var w = th + twist, streak = noise(Math.cos(w) * 5.5 + i * 7, Math.sin(w) * 5.5, r * 2.2);         // bands that follow the spiral in
        cloud *= 0.45 + 1.15 * streak;
      } else {
        var arm = Math.pow(0.5 + 0.5 * Math.cos(s.arms * (th + twist)), 1.5);
        cloud = Math.max(gauss(r / 0.55), arm * smooth(1.7, 0.5, r)) * smooth(0.05, 0.11, r);                // and an eye
        clear = gauss((r - 1.35) / 0.35) * 0.6 + (r < 0.08 ? 1 : 0);
      }
      if (s.k === 1) clear = Math.min(1, clear + 0.6 * gauss((r - 1.15) / 0.45));                       // a clearer ring, so the system stands out
      c *= 1 - 0.85 * Math.min(1, clear);
      cloud = Math.min(1, cloud * 1.3) * (0.7 + 0.7 * fine + 0.4 * (clump - 0.5));
      if (cloud > c) c = c + (cloud - c) * smooth(0, 0.3, cloud);
    }
    return Math.min(1, Math.max(0, c));
  }

  function seasonOf(day) { var d = new Date(day * 86400000); return 6 * Math.sin((d.getUTCMonth() * 30.4 + d.getUTCDate() - 80) / 365 * 2 * Math.PI); }
  // Build the picture a few rows at a time, so the page keeps moving. done({ data, day }).
  function make(day, done) {
    var data = new Uint8Array(W * H), sys = systems(day), season = seasonOf(day), row = 0;
    (function chunk() {
      var t0 = Date.now();
      while (row < H && Date.now() - t0 < 12) {
        var lat = 90 - (row + 0.5) * 180 / H;
        for (var i = 0; i < W; i++) data[row * W + i] = Math.round(255 * coverAt(lat, -180 + (i + 0.5) * 360 / W, day, sys, season));
        row++;
      }
      if (row < H) setTimeout(chunk, 0); else done({ data: data, day: day });
    })();
  }
  // The cover the picture holds under a place, 0..1.
  function at(map, lat, lon) {
    var i = Math.floor((wrapLon(lon) + 180) / 360 * W) % W, j = Math.min(H - 1, Math.max(0, Math.floor((90 - lat) / 180 * H)));
    return map.data[j * W + i] / 255;
  }
  GC.WxMap = { W: W, H: H, make: make, at: at, coverAt: coverAt, systems: systems };
})();
