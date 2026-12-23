/* Generate Clouds, night sky page — where everything is.
   Directions are unit vectors in the observer's frame: x east, y north, z up. Stars are stored once as J2000
   equatorial vectors; one 3 x 3 matrix (precession, then sidereal time and latitude) turns them for a place and moment.
   The Sun, Moon and planets come from the same code as the cloud page (js/sun.js, js/moon.js, js/planets.js). */
(function () {
  'use strict';
  var GC = window.GC = window.GC || {};
  var A = GC.Astro = {};
  var rad = GC.rad, deg = GC.deg;

  // ---------- vectors and frames ----------
  A.dot = function (a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; };
  A.cross = function (a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; };
  A.norm = function (v) { var L = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / L, v[1] / L, v[2] / L]; };
  A.equ = function (raDeg, decDeg) { var a = rad(raDeg), d = rad(decDeg), c = Math.cos(d); return [c * Math.cos(a), c * Math.sin(a), Math.sin(d)]; };
  A.enu = function (altDeg, azDeg) { var h = rad(altDeg), z = rad(azDeg), c = Math.cos(h); return [Math.sin(z) * c, Math.cos(z) * c, Math.sin(h)]; };
  A.altaz = function (v) { return { alt: deg(Math.asin(GC.clamp(v[2], -1, 1))), az: (deg(Math.atan2(v[0], v[1])) + 360) % 360 }; };
  // m is three rows.
  A.mul = function (m, v) { return [A.dot(m[0], v), A.dot(m[1], v), A.dot(m[2], v)]; };
  function matmul(a, b) {
    return a.map(function (row) { return [0, 1, 2].map(function (j) { return row[0] * b[0][j] + row[1] * b[1][j] + row[2] * b[2][j]; }); });
  }
  A.gmst = function (ms) {
    var d = ms / 86400000 + 2440587.5 - 2451545.0, t = d / 36525;
    return ((280.46061837 + 360.98564736629 * d + 0.000387933 * t * t) % 360 + 360) % 360;
  };
  // The turning of the Earth's axis since J2000 (IAU 1976 angles): about 0.37 degrees by 2026.
  A.precession = function (ms) {
    var T = (ms / 86400000 + 2440587.5 - 2451545.0) / 36525, s = Math.PI / 648000;       // arcseconds to radians
    var zeta = (2306.2181 * T + 0.30188 * T * T + 0.017998 * T * T * T) * s;
    var z = (2306.2181 * T + 1.09468 * T * T + 0.018203 * T * T * T) * s;
    var th = (2004.3109 * T - 0.42665 * T * T - 0.041833 * T * T * T) * s;
    function r3(a) { return [[Math.cos(a), Math.sin(a), 0], [-Math.sin(a), Math.cos(a), 0], [0, 0, 1]]; }
    function r2(a) { return [[Math.cos(a), 0, -Math.sin(a)], [0, 1, 0], [Math.sin(a), 0, Math.cos(a)]]; }
    return matmul(r3(-z), matmul(r2(th), r3(-zeta)));
  };
  // J2000 equatorial -> east, north, up for a place and moment (three rows).
  A.skyMatrix = function (lat, lon, ms) {
    var th = rad(A.gmst(ms) + lon), p = rad(lat), c = Math.cos(th), s = Math.sin(th);
    var local = [[-s, c, 0], [-Math.sin(p) * c, -Math.sin(p) * s, Math.cos(p)], [Math.cos(p) * c, Math.cos(p) * s, Math.sin(p)]];
    return matmul(local, A.precession(ms));
  };

  // ---------- the catalogue ----------
  // Colour of a star from its B-V index (Ballesteros' temperature, then a black-body colour, as js/stars.js).
  A.colour = function (bv) {
    var b = GC.clamp(bv, -0.4, 2.0), T = 4600 * (1 / (0.92 * b + 1.7) + 1 / (0.92 * b + 0.62)) / 100, r, g, bl;
    if (T <= 66) { r = 255; g = 99.47 * Math.log(T) - 161.12; bl = T <= 19 ? 0 : 138.52 * Math.log(T - 10) - 305.04; }
    else { r = 329.7 * Math.pow(T - 60, -0.1332); g = 288.12 * Math.pow(T - 60, -0.0755); bl = 255; }
    return [GC.clamp(r, 0, 255) / 255, GC.clamp(g, 0, 255) / 255, GC.clamp(bl, 0, 255) / 255];
  };
  A.colourWord = function (bv) { return bv < 0 ? 'blue-white' : bv < 0.3 ? 'white' : bv < 0.58 ? 'yellow-white' : bv < 0.81 ? 'yellow' : bv < 1.4 ? 'orange' : 'red'; };
  // A great-circle arc between two unit vectors, cut into steps of at most `step` degrees (both ends included).
  A.arc = function (a, b, step) {
    var w = Math.acos(GC.clamp(A.dot(a, b), -1, 1)), n = Math.max(1, Math.ceil(deg(w) / step)), out = [];
    for (var i = 0; i <= n; i++) {
      var t = i / n, s0 = Math.sin((1 - t) * w), s1 = Math.sin(t * w), s = Math.sin(w) || 1;
      out.push(w < 1e-6 ? a : [(a[0] * s0 + b[0] * s1) / s, (a[1] * s0 + b[1] * s1) / s, (a[2] * s0 + b[2] * s1) / s]);
    }
    return out;
  };
  var TYPES = { gc: 'Globular star cluster', oc: 'Open star cluster', pn: 'Planetary nebula', snr: 'Supernova remnant', sfr: 'Star-forming nebula', rn: 'Reflection nebula',
    s: 'Spiral galaxy', e: 'Elliptical galaxy', i: 'Irregular galaxy', pos: 'Star cloud or group' };
  var cat = null;
  A.catalog = function () {
    if (cat) return cat;
    var C = GC.CATALOG, n = C.stars.length / 4, stars = [];
    for (var i = 0; i < n; i++) {
      var ra = C.stars[i * 4] / 100, dec = C.stars[i * 4 + 1] / 100;
      stars.push({ kind: 'star', i: i, v: A.equ(ra, dec), mag: C.stars[i * 4 + 2] / 100, bv: C.stars[i * 4 + 3] / 100, name: C.names[i] || '', desig: C.desig[i] || '' });
    }
    var cons = C.constellations.map(function (c) {
      var lines = c[6].map(function (ln) {
        var pts = [];
        for (var k = 0; k + 3 < ln.length; k += 2) {
          var arc = A.arc(A.equ(ln[k] / 100, ln[k + 1] / 100), A.equ(ln[k + 2] / 100, ln[k + 3] / 100), 4);
          if (pts.length) arc.shift();
          pts.push.apply(pts, arc);
        }
        return pts;
      });
      return { kind: 'constellation', id: c[0], name: c[1], english: c[2], rank: c[3], v: A.equ(c[4] / 100, c[5] / 100), lines: lines };
    });
    var messier = C.messier.map(function (m) {
      return { kind: 'deep', name: 'M' + m[0], common: m[1], type: TYPES[m[2]] || 'Deep-sky object', code: m[2], mag: m[3], v: A.equ(m[4] / 100, m[5] / 100) };
    });
    cat = { stars: stars, constellations: cons, messier: messier };
    return cat;
  };
  // The constellation a direction is nearest to: the closest point of any figure (J2000 vector in).
  A.nearestConstellation = function (v) {
    var best = null, bd = -2;
    A.catalog().constellations.forEach(function (c) {
      c.lines.forEach(function (ln) { for (var i = 0; i < ln.length; i++) { var d = A.dot(v, ln[i]); if (d > bd) { bd = d; best = c; } } });
      var d0 = A.dot(v, c.v); if (d0 > bd) { bd = d0; best = c; }
    });
    return best;
  };

  // ---------- Sun, Moon, planets ----------
  var PLANETS = { mercury: ['Mercury', [0.82, 0.78, 0.72]], venus: ['Venus', [1.0, 0.97, 0.86]], mars: ['Mars', [1.0, 0.56, 0.36]], jupiter: ['Jupiter', [1.0, 0.91, 0.76]], saturn: ['Saturn', [0.96, 0.85, 0.56]] };
  A.sun = function (lat, lon, ms) { var p = GC.Sun.pos(ms, lat, lon); return { kind: 'sun', name: 'Sun', alt: p.el, az: p.az, dir: A.enu(p.el, p.az) }; };
  A.moon = function (lat, lon, ms) {
    var m = GC.Moon.pos(ms, lat, lon);
    return { kind: 'moon', name: 'Moon', alt: m.el, az: m.az, dir: A.enu(m.el, m.az), illum: m.illum, phase: m.phase, distKm: m.distKm, radius: m.radius, pos: m };
  };
  A.planets = function (lat, lon, ms) {
    return GC.Planets.list(ms, lat, lon).map(function (p) {
      return { kind: 'planet', id: p.name, name: PLANETS[p.name][0], colour: PLANETS[p.name][1], alt: p.alt, az: p.az, dir: A.enu(p.alt, p.az), mag: p.mag, distAU: p.dist };
    });
  };
  // phase: 0 new, 0.5 full. The four named moments last about a day either side.
  A.phaseName = function (phase) {
    var w = 0.033;
    if (phase < w || phase > 1 - w) return 'New moon';
    var q = Math.round(phase * 4);
    if (Math.abs(phase - q / 4) < w) return ['First quarter', 'Full moon', 'Last quarter'][q - 1];
    return ['Waxing crescent', 'Waxing gibbous', 'Waning gibbous', 'Waning crescent'][Math.floor(phase * 4)];
  };

  // ---------- times ----------
  // The first rise and set in the 24 hours after t0: when altAt(ms) crosses `level`. Ten-minute steps, straight lines between.
  A.events = function (altAt, t0, level) {
    var out = { rise: null, set: null, up: false }, step = 600000, prev = altAt(t0);
    out.up = prev > level;
    for (var t = t0 + step; t <= t0 + 86400000; t += step) {
      var a = altAt(t);
      if (prev < level && a >= level && out.rise == null) out.rise = t - step + step * (level - prev) / (a - prev);
      if (prev >= level && a < level && out.set == null) out.set = t - step + step * (prev - level) / (prev - a);
      prev = a;
    }
    return out;
  };

  // ---------- how faint a star can be seen ----------
  // By the Sun's height (twilight), then by the darkness of the place and by moonlight. Magnitudes: bigger is fainter.
  var TW = [[-90, 6.5], [-18, 6.5], [-15, 5.8], [-12, 4.9], [-9, 3.7], [-6, 2.1], [-3, 0.2], [0, -2], [5, -3.6], [90, -4]];
  A.limit = function (sunAlt, darkness, moon) {
    var k = 0; while (k < TW.length - 2 && sunAlt > TW[k + 1][0]) k++;
    var a = TW[k], b = TW[k + 1], lim = a[1] + (b[1] - a[1]) * GC.clamp((sunAlt - a[0]) / (b[0] - a[0]), 0, 1);
    var moonLim = moon ? 6.5 - 0.65 * GC.Moon.starLoss(moon.pos) : 6.5;
    return Math.min(lim, darkness, moonLim);
  };

  // ---------- meteor showers ----------
  // [name, from month, day, to month, day, peak month, day, radiant RA, Dec, meteors an hour at the peak under a dark sky]
  var SHOWERS = [
    ['Quadrantids', 12, 28, 1, 12, 1, 3, 230, 49, 80], ['Lyrids', 4, 14, 4, 30, 4, 22, 271, 34, 18], ['Eta Aquariids', 4, 19, 5, 28, 5, 6, 338, -1, 50],
    ['Delta Aquariids', 7, 12, 8, 23, 7, 30, 340, -16, 25], ['Perseids', 7, 17, 8, 24, 8, 12, 48, 58, 100], ['Orionids', 10, 2, 11, 7, 10, 21, 95, 16, 20],
    ['Leonids', 11, 6, 11, 30, 11, 17, 152, 22, 12], ['Geminids', 12, 4, 12, 20, 12, 14, 112, 33, 140], ['Ursids', 12, 17, 12, 26, 12, 22, 217, 76, 10]];
  A.showers = function (ms) {
    var d = new Date(ms), md = (d.getMonth() + 1) * 100 + d.getDate();
    return SHOWERS.filter(function (s) { var a = s[1] * 100 + s[2], b = s[3] * 100 + s[4]; return a <= b ? md >= a && md <= b : md >= a || md <= b; }).map(function (s) {
      var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      return { kind: 'shower', name: s[0], peak: s[6] + ' ' + months[s[5] - 1], rate: s[9], v: A.equ(s[7], s[8]) };
    });
  };
})();
