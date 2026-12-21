/* Generate Clouds — the planets: where Mercury, Venus, Mars, Jupiter and Saturn are, how far, how bright.
   GC.Planets.pos(utcMs) -> { mercury, venus, mars, jupiter, saturn } (each an object, see below), names: the five names in that order.
     ra, dec   degrees, geocentric, referred to the mean equinox and ecliptic OF DATE (obliquity of date, Meeus 22.2).
               A J2000 (ICRF) value differs by up to about 0.35 degree in RA in 2026 from precession; compare like with like.
     lon, lat  geocentric ecliptic longitude and latitude, degrees (of date).
     dist      geocentric distance from Earth, AU.      helio  heliocentric distance, AU.
     elong     Sun-Earth-planet angle in degrees, positive when the planet is east of the Sun (evening sky).
     phase     Sun-planet-Earth angle in degrees (0 fully lit, 180 unlit).
     mag       apparent visual magnitude (Meeus ch. 41 formulas; see magnitude() below).
   GC.Planets.list(utcMs, lat, lon) -> [{ name, ra, dec, alt, az, dist, mag }], altitude and azimuth for the given place
     (azimuth from north through east, as js/moon.js and js/stars.js). No refraction, no parallax (a planet's parallax is under 0.02 degree).
   The place is an argument only: nothing here knows where the page is.
   Orbits: Paul Schlyter's low-precision Keplerian elements (his "How to compute planetary positions" notes), Kepler's equation solved by
   Newton's method, the Earth's orbit from the Sun's Keplerian elements in the same notes. No perturbation terms: the Jupiter-Saturn
   terms and the planets' mutual pulls are left out, so the positions are a few arcminutes to a fraction of a degree off (see
   research/night-sky/01 planets.md, "Checks and numbers"). The Sun's position is the one used for elongation and phase. */
(function () {
  'use strict';
  var GC = window.GC = window.GC || {};
  var P = GC.Planets = {};
  var rad = GC.rad || function (d) { return d * Math.PI / 180; };
  var deg = GC.deg || function (r) { return r * 180 / Math.PI; };
  var clamp = GC.clamp || function (x, a, b) { return Math.min(b, Math.max(a, x)); };
  var LN10 = Math.LN10;

  P.names = ['mercury', 'venus', 'mars', 'jupiter', 'saturn'];
  // Elements: value at d = 0 (2000 Jan 0.0) plus rate per day. a in AU. Angles in degrees.
  var EL = {
    mercury: { N: [48.3313, 3.24587e-5], i: [7.0047, 5.00e-8], w: [29.1241, 1.01444e-5], a: 0.387098, e: [0.205635, 5.59e-10], M: [168.6562, 4.0923344368] },
    venus:   { N: [76.6799, 2.46590e-5], i: [3.3946, 2.75e-8], w: [54.8910, 1.38374e-5], a: 0.723330, e: [0.006773, -1.302e-9], M: [48.0052, 1.6021302244] },
    mars:    { N: [49.5574, 2.11081e-5], i: [1.8497, -1.78e-8], w: [286.5016, 2.92961e-5], a: 1.523688, e: [0.093405, 2.516e-9], M: [18.6021, 0.5240207766] },
    jupiter: { N: [100.4542, 2.76854e-5], i: [1.3030, -1.557e-7], w: [273.8777, 1.64505e-5], a: 5.20256, e: [0.048498, 4.469e-9], M: [19.8950, 0.0830853001] },
    saturn:  { N: [113.6634, 2.38980e-5], i: [2.4886, -1.081e-7], w: [339.3939, 2.97661e-5], a: 9.55475, e: [0.055546, -9.499e-9], M: [316.9670, 0.0334442282] }
  };

  function norm(x) { x = x % 360; return x < 0 ? x + 360 : x; }
  // Kepler's equation E - e sin E = M (M, E in radians), Newton's method.
  function kepler(M, e) {
    var E = M + e * Math.sin(M) * (1 + e * Math.cos(M));
    for (var k = 0; k < 10; k++) {
      var dE = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
      E -= dE;
      if (Math.abs(dE) < 1e-12) break;
    }
    return E;
  }
  // The Sun as seen from the Earth: ecliptic x, y (AU, ecliptic and equinox of date) and distance r. Earth's orbit, Schlyter's Sun elements.
  function sunVec(d) {
    var M = rad(norm(356.0470 + 0.9856002585 * d)), w = 282.9404 + 4.70935e-5 * d, e = 0.016709 - 1.151e-9 * d;
    var E = kepler(M, e), xv = Math.cos(E) - e, yv = Math.sqrt(1 - e * e) * Math.sin(E);
    var r = Math.sqrt(xv * xv + yv * yv), L = rad(norm(deg(Math.atan2(yv, xv)) + w));
    return { x: r * Math.cos(L), y: r * Math.sin(L), r: r };
  }
  // A planet's heliocentric ecliptic position (AU).
  function helio(name, d) {
    var q = EL[name], N = rad(norm(q.N[0] + q.N[1] * d)), i = rad(q.i[0] + q.i[1] * d), w = rad(norm(q.w[0] + q.w[1] * d));
    var e = q.e[0] + q.e[1] * d, M = rad(norm(q.M[0] + q.M[1] * d)), a = q.a;
    var E = kepler(M, e), xv = a * (Math.cos(E) - e), yv = a * Math.sqrt(1 - e * e) * Math.sin(E);
    var r = Math.sqrt(xv * xv + yv * yv), vw = Math.atan2(yv, xv) + w;
    return {
      x: r * (Math.cos(N) * Math.cos(vw) - Math.sin(N) * Math.sin(vw) * Math.cos(i)),
      y: r * (Math.sin(N) * Math.cos(vw) + Math.cos(N) * Math.sin(vw) * Math.cos(i)),
      z: r * Math.sin(vw) * Math.sin(i), r: r
    };
  }
  // Apparent visual magnitude, Meeus ch. 41 (after Harris et al.): r heliocentric AU, D geocentric AU, i phase angle in degrees.
  // Saturn: the ring-plane term uses B, the Earth's latitude relative to the ring plane; the 0.044 DeltaU term is taken as 0 (not reproduced here).
  // Mars: the Meeus form -1.52 + 0.016 (i - 50). Coefficients are from memory of the book's table and are NOT checked against the printed text.
  function magnitude(name, r, D, i, sinB) {
    var base = 5 * Math.log(r * D) / LN10;
    if (name === 'mercury') return -0.42 + base + 0.0380 * i - 0.000273 * i * i + 0.000002 * i * i * i;
    if (name === 'venus') return -4.40 + base + 0.0009 * i + 0.000239 * i * i - 0.00000065 * i * i * i;
    if (name === 'mars') return -1.52 + base + 0.016 * (i - 50);
    if (name === 'jupiter') return -9.40 + base + 0.005 * i;
    var sb = Math.abs(sinB);
    return -8.68 + base - 2.60 * sb + 1.25 * sb * sb;
  }
  P.magnitude = magnitude;

  P.pos = function (ms) {
    var d = ms / 86400000 - 10956.0;                       // days since 2000 Jan 0.0 (the element epoch)
    var JD = ms / 86400000 + 2440587.5, T = (JD - 2451545.0) / 36525;
    var eps = rad(23.439291 - 0.0130042 * T - 1.64e-7 * T * T);   // mean obliquity of date (Meeus 22.2)
    var S = sunVec(d), out = { names: P.names };
    // Saturn's north pole (IAU, Meeus ch. 41), used only for the ring term.
    var a0 = rad(40.589 - 0.036 * T), d0 = rad(83.537 - 0.004 * T);
    for (var k = 0; k < P.names.length; k++) {
      var name = P.names[k], h = helio(name, d);
      var x = h.x + S.x, y = h.y + S.y, z = h.z;            // geocentric, ecliptic
      var D = Math.sqrt(x * x + y * y + z * z);
      var lon = norm(deg(Math.atan2(y, x))), lat = deg(Math.asin(clamp(z / D, -1, 1)));
      var ex = x, ey = y * Math.cos(eps) - z * Math.sin(eps), ez = y * Math.sin(eps) + z * Math.cos(eps);
      var ra = norm(deg(Math.atan2(ey, ex))), dec = deg(Math.atan2(ez, Math.sqrt(ex * ex + ey * ey)));
      var elong = deg(Math.acos(clamp((x * S.x + y * S.y) / (D * S.r), -1, 1)));
      if (norm(lon - deg(Math.atan2(S.y, S.x))) > 180) elong = -elong;   // east of the Sun is positive
      var cosi = clamp((h.r * h.r + D * D - S.r * S.r) / (2 * h.r * D), -1, 1), phase = deg(Math.acos(cosi));
      var sinB = 0;
      if (name === 'saturn') {
        var al = rad(ra), de = rad(dec);
        sinB = Math.sin(d0) * Math.sin(de) + Math.cos(d0) * Math.cos(de) * Math.cos(a0 - al);
      }
      out[name] = { ra: ra, dec: dec, lon: lon, lat: lat, dist: D, helio: h.r, elong: elong, phase: phase, mag: magnitude(name, h.r, D, phase, sinB) };
    }
    return out;
  };

  P.list = function (ms, lat, lon) {
    var p = P.pos(ms), JD = ms / 86400000 + 2440587.5, dj = JD - 2451545.0, T = dj / 36525;
    var gmst = ((280.46061837 + 360.98564736629 * dj + 0.000387933 * T * T) % 360 + 360) % 360;   // Greenwich mean sidereal time, degrees
    var phi = rad(lat), res = [];
    for (var k = 0; k < P.names.length; k++) {
      var n = P.names[k], o = p[n];
      var H = rad(((gmst + lon - o.ra) % 360 + 360) % 360), de = rad(o.dec);
      var alt = Math.asin(clamp(Math.sin(phi) * Math.sin(de) + Math.cos(phi) * Math.cos(de) * Math.cos(H), -1, 1));
      var az = norm(deg(Math.atan2(-Math.sin(H), Math.tan(de) * Math.cos(phi) - Math.sin(phi) * Math.cos(H))));
      res.push({ name: n, ra: o.ra, dec: o.dec, alt: deg(alt), az: az, dist: o.dist, mag: o.mag });
    }
    return res;
  };
})();
