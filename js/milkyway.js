/* Generate Clouds — the Milky Way: how bright the band is in one direction of the night sky.
   GC.MilkyWay.surface(raDeg, decDeg) -> relative surface brightness 0..1 (1 at the band's brightest point, near the Sagittarius bulge).
   GC.MilkyWay.rgb(raDeg, decDeg)     -> [r, g, b], the warm white (MW.COLOUR) times surface.
   GC.MilkyWay.GLSL                   -> GLSL ES 1.0 text: one function, float mwSurface(vec2 radec), RA and Dec in radians.
                                         It is generated from the same constants as surface(), so the two cannot drift apart.
   Coordinates: equatorial J2000 converted to galactic l, b with the north galactic pole at RA 192.85948, Dec 27.12825 and l of the NCP 122.93192 (degrees).
   The model is a fitted look, not a radiative-transfer result: a longitude profile (bright toward the centre), a Sagittarius-Scutum boost,
   a bright core plus a broad disc in latitude, and dust lanes multiplied in. Every number is in MW.P; the reasons are in research/night-sky/02 milky way.md.
   The band is one term of the night sky. Moon, light pollution and the sky's own glow are applied by the page (see the note), not here. */
(function () {
  'use strict';
  var GC = window.GC = window.GC || {};
  var MW = GC.MilkyWay = {};
  var D2R = Math.PI / 180;

  // Pole and node of the galactic frame (J2000), degrees.
  var RA_NGP = 192.85948, DEC_NGP = 27.12825, L_NCP = 122.93192;

  // All model numbers. Angles in degrees, except where a name ends in _RAD.
  MW.P = {
    lonBase: 0.45,        // longitude profile = lonBase + lonAmp * (1 + cos(l - lonPeak)) / 2: never dark, brightest toward l = lonPeak
    lonAmp: 0.55,
    lonPeak: 10,          // degrees
    sagAmp: 0.25,         // Sagittarius-Scutum boost, a Gaussian in l
    sagCentre: 15,
    sagSigma: 18,
    coreAmp: 0.35,        // bright inner band: Gaussian in b with the sigma below
    coreSigma: 2.0,       // 0.45 drew a one-degree bright line that looked like a searchlight; the real band has no such line
    discAmp: 0.65,        // broad disc: Gaussian in b, sets the naked-eye width of about plus or minus 8 degrees
    discSigma: 4.0,
    laneSigmaB: 1.5,      // dust lanes: thin in b
    // dust lanes [centre l, sigma l, depth 0..1]: Great Rift in Cygnus, Aquila-Scutum rift, a southern lane (Coalsack, Norma-Ara; stands in for those dark clouds)
    lanes: [[76, 5, 0.50], [30, 8, 0.35], [318, 12, 0.50]],
    NORM: 0.81796,        // 1 / raw peak (raw peak 1.22257 at l 9, b 0, found by a scan of the plane); surface is clipped to 0..1
    COLOUR: [1.0, 0.95, 0.86]  // slightly warm white (a sum of older, redder stars and young, bluer ones, seen in one band)
  };

  var P = MW.P;
  function wrap(x) { return x - 2 * Math.PI * Math.round(x / (2 * Math.PI)); }   // to -pi..pi
  function gauss(x, s) { return Math.exp(-x * x / (2 * s * s)); }

  // Galactic longitude and latitude (radians) from equatorial RA, Dec (radians).
  function galactic(ra, dec) {
    var a = ra - RA_NGP * D2R, d0 = DEC_NGP * D2R;
    var sb = Math.sin(d0) * Math.sin(dec) + Math.cos(d0) * Math.cos(dec) * Math.cos(a);
    var b = Math.asin(Math.max(-1, Math.min(1, sb)));
    var l = L_NCP * D2R - Math.atan2(Math.cos(dec) * Math.sin(a), Math.sin(dec) * Math.cos(d0) - Math.cos(dec) * Math.sin(d0) * Math.cos(a));
    return { l: wrap(l), b: b };
  }
  MW.galactic = galactic;

  // The raw product before normalising (radians in, unitless out). Same arithmetic as the GLSL below.
  function raw(l, b) {
    var lon = P.lonBase + P.lonAmp * (1 + Math.cos(l - P.lonPeak * D2R)) / 2
            + P.sagAmp * gauss(wrap(l - P.sagCentre * D2R), P.sagSigma * D2R);
    var disc = P.coreAmp * gauss(b, P.coreSigma * D2R) + P.discAmp * gauss(b, P.discSigma * D2R);
    var lanes = 1;
    for (var i = 0; i < P.lanes.length; i++) {
      var L = P.lanes[i];
      lanes *= 1 - L[2] * gauss(wrap(l - L[0] * D2R), L[1] * D2R) * gauss(b, P.laneSigmaB * D2R);
    }
    return lon * disc * lanes;
  }

  // Relative surface brightness, 0..1. Inputs in degrees (J2000).
  MW.surface = function (raDeg, decDeg) {
    var g = galactic(raDeg * D2R, decDeg * D2R);
    var s = raw(g.l, g.b) * P.NORM;
    return s < 0 ? 0 : (s > 1 ? 1 : s);
  };
  MW.rgb = function (raDeg, decDeg) {
    var s = MW.surface(raDeg, decDeg), c = P.COLOUR;
    return [c[0] * s, c[1] * s, c[2] * s];
  };

  // The page's local axes (x east, y up, z south, as js/stars.js) as equatorial unit vectors at a place and moment, so the shader can turn a
  // view direction into RA and Dec. Returns [east, up, south], each [x, y, z] with x to the equinox and z to the pole. Same sidereal time as js/stars.js.
  // Inverse of stars.js altaz(): checked by a round trip in node (research/night-sky/03 built.md).
  MW.localToEq = function (latDeg, lonDeg, ms) {
    var d = ms / 86400000 + 2440587.5 - 2451545.0, t = d / 36525;
    var gmst = ((280.46061837 + 360.98564736629 * d + 0.000387933 * t * t) % 360 + 360) % 360;
    var lst = (gmst + lonDeg) * D2R, phi = latDeg * D2R;
    function toEq(altDeg, azDeg) {                                  // azimuth from north through east
      var h = altDeg * D2R, A = azDeg * D2R;
      var sd = Math.sin(phi) * Math.sin(h) + Math.cos(phi) * Math.cos(h) * Math.cos(A);
      var dec = Math.asin(Math.max(-1, Math.min(1, sd)));
      var H = Math.atan2(-Math.sin(A) * Math.cos(h) * Math.cos(phi), Math.sin(h) - Math.sin(phi) * sd);
      var ra = lst - H, cd = Math.cos(dec);
      return [cd * Math.cos(ra), cd * Math.sin(ra), Math.sin(dec)];
    }
    return [toEq(0, 90), toEq(90, 0), toEq(0, 180)];
  };

  // GLSL ES 1.0 text. Numbers are written as floats (with a decimal point); the only built-ins used are
  // sin, cos, asin, atan (two arguments), exp, mod, clamp, min, max, all valid in GLSL ES 1.0.
  function f(x) { var s = Number(x.toPrecision(9)).toString(); return s.indexOf('.') < 0 && s.indexOf('e') < 0 ? s + '.0' : s; }
  function lanesGLSL() {
    var out = [];
    for (var i = 0; i < P.lanes.length; i++) {
      var L = P.lanes[i];
      out.push('  {');
      out.push('    float dl = mod(l - ' + f(L[0] * D2R) + ' + 3.14159265, 6.28318531) - 3.14159265;');
      out.push('    lanes *= 1.0 - ' + f(L[2]) + ' * exp(-dl * dl / (2.0 * ' + f(L[1] * D2R * L[1] * D2R) + ')) * exp(-b * b / (2.0 * ' + f(P.laneSigmaB * D2R * P.laneSigmaB * D2R) + '));');
      out.push('  }');
    }
    return out.join('\n');
  }
  MW.buildGLSL = function () {
    var ds = [
      'float mwSurface(vec2 radec) {',
      '  float ra = radec.x;',
      '  float dec = radec.y;',
      '  float a = ra - ' + f(RA_NGP * D2R) + ';',
      '  float sb = sin(' + f(DEC_NGP * D2R) + ') * sin(dec) + cos(' + f(DEC_NGP * D2R) + ') * cos(dec) * cos(a);',
      '  float b = asin(clamp(sb, -1.0, 1.0));',
      '  float l = ' + f(L_NCP * D2R) + ' - atan(cos(dec) * sin(a), sin(dec) * cos(' + f(DEC_NGP * D2R) + ') - cos(dec) * sin(' + f(DEC_NGP * D2R) + ') * cos(a));',
      '  float lm = mod(l + 3.14159265, 6.28318531) - 3.14159265;',
      '  float dsag = mod(lm - ' + f(P.sagCentre * D2R) + ' + 3.14159265, 6.28318531) - 3.14159265;',
      '  float lon = ' + f(P.lonBase) + ' + ' + f(P.lonAmp) + ' * (1.0 + cos(lm - ' + f(P.lonPeak * D2R) + ')) / 2.0',
      '    + ' + f(P.sagAmp) + ' * exp(-dsag * dsag / (2.0 * ' + f(P.sagSigma * D2R * P.sagSigma * D2R) + '));',
      '  float disc = ' + f(P.coreAmp) + ' * exp(-b * b / (2.0 * ' + f(P.coreSigma * D2R * P.coreSigma * D2R) + '))',
      '    + ' + f(P.discAmp) + ' * exp(-b * b / (2.0 * ' + f(P.discSigma * D2R * P.discSigma * D2R) + '));',
      '  float lanes = 1.0;',
      lanesGLSL(),
      '  return clamp(lon * disc * lanes * ' + f(P.NORM) + ', 0.0, 1.0);',
      '}'
    ];
    return ds.join('\n');
  };
  MW.GLSL = MW.buildGLSL();
})();
