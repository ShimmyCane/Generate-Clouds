/* Generate Clouds — the Moon: where it is, how much of it is lit, how far, how bright.
   GC.Moon.pos(utcMs, lat, lon) -> { el, az, dir, up, right, sunDir, phase (age 0..1), illum, alpha, limbAngle, axisAngle, distKm, distRel, radius, bright, irr }
   GC.Moon.events(dayStartMs, lat, lon) -> { rise, set };  GC.Moon.starLoss(m) -> magnitudes;  GC.Moon.phaseFn(alpha).
   The display constants (GAIN_SKY, GAIN_CLOUD, TINT, DISC, EARTHSHINE) are at the top of the file, in one place, for tuning.
   Low-precision lunar series (Meeus, Astronomical Algorithms ch. 47, 27 longitude / 18 distance / 12 latitude terms plus
   the planetary corrections): about 2 arcminutes in position. The Moon's disc is 0.52 degrees, so that is a few
   hundredths of its width; the phase and the crescent's tilt come out of the same numbers. */
(function () {
  'use strict';
  var GC = window.GC = window.GC || {};
  var rad = GC.rad, deg = GC.deg, Moon = GC.Moon = {};
  // Display constants (js/phenomena/moon.js uses them). The gains are FITTED LOOKS, NOT PHYSICS: real moonlight is 1/398 000 of sunlight, about 460 times
  // fainter than the page's night floor, which already stands for a long camera exposure. Two gains (research/moon/06 sky gain.md):
  // GAIN_SKY lights the moonlit sky (the glow round the Moon), GAIN_CLOUD lights the clouds, ground, water and the halo. Each is multiplied by the
  // Moon's irradiance, so the physical ratios inside each group are kept. Sky 100 with cloud 40 (ratio 2.5) gives a dim moonlit sky and silver,
  // not day-bright, clouds. The cloud light is warm (TINT); that is a known issue, reported and not hidden (research/moon/06, "Open").
  Moon.GAIN_SKY = 100;
  Moon.GAIN_CLOUD = 40;
  Moon.TINT = [1.14, 1.0, 0.80];     // moonlight is redder than sunlight (the lunar surface reddens it)
  Moon.DISC = 0.26;                  // radiance of a lit pixel at full phase, page units (the page's day sky is dim, so this is a calibration, not a measurement)
  Moon.EARTHSHINE = 0.004;           // earthshine, as a share of DISC, times (1 - lit fraction): about 40 times physical so that it reads at night exposure
  // [D, M, M', F, coefficient] (longitude in 1e-6 degrees, sine; distance in 1e-3 km, cosine; latitude in 1e-6 degrees, sine)
  var LON = [[0,0,1,0,6288774],[2,0,-1,0,1274027],[2,0,0,0,658314],[0,0,2,0,213618],[0,1,0,0,-185116],[0,0,0,2,-114332],[2,0,-2,0,58793],[2,-1,-1,0,57066],[2,0,1,0,53322],[2,-1,0,0,45758],[0,1,-1,0,-40923],[1,0,0,0,-34720],[0,1,1,0,-30383],[2,0,0,-2,15327],[0,0,1,2,-12528],[0,0,1,-2,10980],[4,0,-1,0,10675],[0,0,3,0,10034],[4,0,-2,0,8548],[2,1,-1,0,-7888],[2,1,0,0,-6766],[1,0,-1,0,-5163],[1,1,0,0,4987],[2,-1,1,0,4036],[2,0,2,0,3994],[4,0,0,0,3861],[2,0,-3,0,3665]];
  var DST = [[0,0,1,0,-20905355],[2,0,-1,0,-3699111],[2,0,0,0,-2955968],[0,0,2,0,-569925],[0,1,0,0,48888],[2,0,-2,0,246158],[2,-1,-1,0,-152138],[2,0,1,0,-170733],[2,-1,0,0,-204586],[0,1,-1,0,-129620],[1,0,0,0,108743],[0,1,1,0,104755],[0,0,1,-2,79661],[4,0,-1,0,-34782],[0,0,3,0,-23210],[4,0,-2,0,-21636],[2,1,-1,0,24208],[2,1,0,0,30824]];
  var LAT = [[0,0,0,1,5128122],[0,0,1,1,280602],[0,0,1,-1,277693],[2,0,0,-1,173237],[2,0,-1,1,55413],[2,0,-1,-1,46271],[2,0,0,1,32573],[0,0,2,1,17198],[2,0,1,-1,9266],[0,0,2,-1,8822],[2,-1,0,-1,8216],[2,0,-2,-1,4324]];
  var MEAN_KM = 384400, R_MOON = 1737.4, R_EARTH = 6378.14;
  function series(tab, D, M, Mp, F, E, fn) {
    var s = 0;
    for (var i = 0; i < tab.length; i++) { var t = tab[i]; s += t[4] * (t[1] ? (t[1] === 1 || t[1] === -1 ? E : E * E) : 1) * fn(rad(t[0] * D + t[1] * M + t[2] * Mp + t[3] * F)); }
    return s;
  }
  // Phase angle (Sun-Moon-Earth, degrees) to disc brightness: Allen's magnitude law, 0.026 mag per degree plus a fourth-power term.
  Moon.phaseFn = function (alphaDeg) { var a = Math.abs(alphaDeg); return Math.pow(10, -0.4 * (0.026 * a + 4e-9 * a * a * a * a)); };
  // Whole-disc flux a smooth Lommel-Seeliger sphere would give at phase angle alpha (1 at alpha 0); used to turn Allen's law into a per-pixel factor.
  function lsFlux(a) { a = rad(Math.max(a, 0.5)); return 1 - Math.sin(a / 2) * Math.tan(a / 2) * Math.log(1 / Math.tan(a / 4)); }
  Moon.pos = function (ms, lat, lon) {
    var d = ms / 86400000 + 2440587.5 - 2451545.0, T = d / 36525;
    var L = 218.3164477 + 481267.88123421 * T, D = 297.8501921 + 445267.1114034 * T, M = 357.5291092 + 35999.0502909 * T;
    var Mp = 134.9633964 + 477198.8675055 * T, F = 93.2720950 + 483202.0175233 * T, E = 1 - 0.002516 * T;
    var A1 = 119.75 + 131.849 * T, A2 = 53.09 + 479264.290 * T, A3 = 313.45 + 481266.484 * T;
    var lam = L + (series(LON, D, M, Mp, F, E, Math.sin) + 3958 * Math.sin(rad(A1)) + 1962 * Math.sin(rad(L - F)) + 318 * Math.sin(rad(A2))) / 1e6;
    var bet = (series(LAT, D, M, Mp, F, E, Math.sin) - 2235 * Math.sin(rad(L)) + 382 * Math.sin(rad(A3)) + 175 * Math.sin(rad(A1 - F)) + 175 * Math.sin(rad(A1 + F)) + 127 * Math.sin(rad(L - Mp)) - 115 * Math.sin(rad(L + Mp))) / 1e6;
    var dist = 385000.56 + series(DST, D, M, Mp, F, E, Math.cos) / 1e3;
    var eps = rad(23.439 - 0.00000036 * d), lr = rad(lam), br = rad(bet);
    var ra = Math.atan2(Math.sin(lr) * Math.cos(eps) - Math.tan(br) * Math.sin(eps), Math.cos(lr));
    var dec = Math.asin(Math.sin(br) * Math.cos(eps) + Math.cos(br) * Math.sin(eps) * Math.sin(lr));
    // the Sun, the same low-precision formula as GC.Sun.pos
    var g = rad(357.529 + 0.98560028 * d), Ls = rad(280.459 + 0.98564736 * d + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g));
    var sra = Math.atan2(Math.cos(eps) * Math.sin(Ls), Math.cos(Ls)), sdec = Math.asin(Math.sin(eps) * Math.sin(Ls));
    var sunKm = 149597870.7 * (1 - 0.01671 * Math.cos(g));
    // where it is: hour angle, then altitude and azimuth (the Sun's own conversion), minus parallax (the Moon is close)
    var gmst = (18.697374558 + 24.06570982441908 * d) % 24, la = rad(lat), H = rad(gmst * 15 + lon) - ra;
    var el = Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(H));
    var az = Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(la) - Math.sin(la) * Math.cos(H));
    var elT = deg(el) - deg(Math.asin(R_EARTH / dist)) * Math.cos(el);
    var dir = [Math.sin(az) * Math.cos(rad(elT)), Math.sin(rad(elT)), -Math.cos(az) * Math.cos(rad(elT))];
    var sEl = Math.asin(Math.sin(la) * Math.sin(sdec) + Math.cos(la) * Math.cos(sdec) * Math.cos(rad(gmst * 15 + lon) - sra));
    var sAz = Math.atan2(-Math.sin(rad(gmst * 15 + lon) - sra), Math.tan(sdec) * Math.cos(la) - Math.sin(la) * Math.cos(rad(gmst * 15 + lon) - sra));
    var sdir = [Math.sin(sAz) * Math.cos(sEl), Math.sin(sEl), -Math.cos(sAz) * Math.cos(sEl)];
    // phase: geocentric elongation psi, phase angle alpha (Sun-Moon-Earth), lit fraction
    var cpsi = Math.sin(dec) * Math.sin(sdec) + Math.cos(dec) * Math.cos(sdec) * Math.cos(ra - sra), psi = Math.acos(Math.max(-1, Math.min(1, cpsi)));
    var alpha = Math.atan2(sunKm * Math.sin(psi), dist - sunKm * cpsi), illum = (1 + Math.cos(alpha)) / 2;
    var age = ((lam - deg(Ls)) % 360 + 360) % 360 / 360;      // 0 new, 0.25 first quarter, 0.5 full, 0.75 last quarter (by ecliptic longitude: the almanac's phase)
    // the disc's frame on the sky: up = towards the zenith as seen from the Moon (the ground's up), right = the observer's right
    var dp = dir[1], upv = [-dir[0] * dp, 1 - dir[1] * dp, -dir[2] * dp], ul = Math.hypot(upv[0], upv[1], upv[2]) || 1;
    upv = [upv[0] / ul, upv[1] / ul, upv[2] / ul];
    var right = [dir[1] * upv[2] - dir[2] * upv[1], dir[2] * upv[0] - dir[0] * upv[2], dir[0] * upv[1] - dir[1] * upv[0]];   // cross(dir, up)
    var sd = sdir[0] * dir[0] + sdir[1] * dir[1] + sdir[2] * dir[2], st = [sdir[0] - dir[0] * sd, sdir[1] - dir[1] * sd, sdir[2] - dir[2] * sd];
    var limb = deg(Math.atan2(st[0] * right[0] + st[1] * right[1] + st[2] * right[2], st[0] * upv[0] + st[1] * upv[1] + st[2] * upv[2]));   // 0 = top lit, 90 = right lit, 180 = bottom lit
    // the Moon's spin axis is the ecliptic pole (RA 270 deg, Dec 90 - obliquity): where it points on the disc, for the dark plains' orientation
    var pdec = Math.PI / 2 - eps, pH = rad(gmst * 15 + lon) - 3 * Math.PI / 2;
    var pel = Math.asin(Math.sin(la) * Math.sin(pdec) + Math.cos(la) * Math.cos(pdec) * Math.cos(pH));
    var paz = Math.atan2(-Math.sin(pH), Math.tan(pdec) * Math.cos(la) - Math.sin(la) * Math.cos(pH));
    var P = [Math.sin(paz) * Math.cos(pel), Math.sin(pel), -Math.cos(paz) * Math.cos(pel)], pd = P[0] * dir[0] + P[1] * dir[1] + P[2] * dir[2], pt = [P[0] - dir[0] * pd, P[1] - dir[1] * pd, P[2] - dir[2] * pd];
    var rot = deg(Math.atan2(pt[0] * right[0] + pt[1] * right[1] + pt[2] * right[2], pt[0] * upv[0] + pt[1] * upv[1] + pt[2] * upv[2]));   // angle of the Moon's north from the disc's up, towards the right
    var a = deg(alpha), distRel = dist / MEAN_KM;
    return {
      up: upv, right: right, el: elT, az: ((deg(az) + 360) % 360), dir: dir, sunDir: sdir, phase: age, illum: illum, alpha: a, limbAngle: limb, axisAngle: rot,
      distKm: dist, distRel: distRel, radius: Math.asin(R_MOON / dist),                       // angular radius, radians
      bright: Math.min(1, Moon.phaseFn(a) / lsFlux(a), a > 150 ? 0.1 : 1),                                                    // disc surface brightness factor relative to a full disc (per lit pixel, times Lommel-Seeliger shape 2*mu0/(mu0+mu))
      irr: 2.512e-6 * Moon.phaseFn(a) / (distRel * distRel)                                   // moonlight at the top of the air, as a fraction of sunlight at the top of the air
    };
  };
  // Rise and set within the 24 hours after dayStartMs: the Moon's centre crossing -0.83 degrees (refraction and radius). Ten-minute steps, linear in between.
  Moon.events = function (dayStartMs, lat, lon) {
    var out = { rise: null, set: null }, step = 600000, prev = Moon.pos(dayStartMs, lat, lon).el;
    for (var t = dayStartMs + step; t <= dayStartMs + 86400000; t += step) {
      var e = Moon.pos(t, lat, lon).el;
      if (prev < -0.83 && e >= -0.83 && out.rise == null) out.rise = t - step + step * (-0.83 - prev) / (e - prev);
      if (prev >= -0.83 && e < -0.83 && out.set == null) out.set = t - step + step * (prev + 0.83) / (prev - e);
      prev = e;
    }
    return out;
  };
  // How much the Moon dims the stars: the faintest star still seen is this many magnitudes brighter (0 with no Moon).
  Moon.starLoss = function (m) {
    if (m.el <= -2) return 0;
    var r = 30 * (m.irr / 2.512e-6) * Math.min(1.2, Math.max(0.05, Math.sin(rad(Math.max(m.el, 0))) / 0.766));   // moonlit sky / dark sky: 30 for a full Moon 50 degrees up
    return 2.5 * Math.log(1 + r) / Math.LN10;
  };
})();
