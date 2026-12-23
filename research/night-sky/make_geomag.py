# Makes js/skyview/geomag.js. Get WMM.COF for 2025 (in the PyPI package pygeomag 1.1.0, or from NOAA NCEI), then:
#   python3 -I make_geomag.py <path to WMM.COF> ../../js/skyview/geomag.js
import sys, json
cof, out = sys.argv[1], sys.argv[2]
lines = open(cof).read().split('\n')
epoch = float(lines[0].split()[0])
rows = []
for l in lines[1:]:
    p = l.split()
    if len(p) != 6 or p[0].startswith('9999'): continue
    n, m = int(p[0]), int(p[1])
    rows.append([float(p[2]), float(p[3]), float(p[4]), float(p[5])])
assert len(rows) == 90, len(rows)
def num(v): return ('%.1f' % v).rstrip('0').rstrip('.')
body = ','.join(','.join(num(v) for v in r) for r in rows)
open(out, 'w').write("""/* Generate Clouds — magnetic declination: the angle from true north to the north a compass shows.
   World Magnetic Model 2025 (NOAA NCEI and the British Geological Survey, public domain), good for 2025 to 2030,
   spherical harmonics to degree 12. GC.declination(lat, lon, utcMs) -> degrees, east positive. */
(function () {
  'use strict';
  var GC = window.GC = window.GC || {};
  var EPOCH = %s, N = 12;
  // for n = 1..12, m = 0..n: g, h (nT), then their change per year
  var C = [%s];
  GC.declination = function (lat, lon, ms) {
    var year = 1970 + ms / 31556952000, dt = Math.min(Math.max(year - EPOCH, -1), 6), D = Math.PI / 180;
    var a = 6378.137, f = 1 / 298.257223563, e2 = f * (2 - f), ref = 6371.2;
    var phi = Math.max(-89.99, Math.min(89.99, lat)) * D, lam = lon * D;
    var Rc = a / Math.sqrt(1 - e2 * Math.sin(phi) * Math.sin(phi)), p = Rc * Math.cos(phi), z = Rc * (1 - e2) * Math.sin(phi);
    var r = Math.sqrt(p * p + z * z), gc = Math.asin(z / r), ct = Math.sin(gc), st = Math.cos(gc);   // cos and sin of the geocentric colatitude
    var P = [[1]], dP = [[0]], X = 0, Y = 0, Z = 0, k = 0;
    for (var n = 1; n <= N; n++) {
      P[n] = []; dP[n] = [];
      var scale = Math.pow(ref / r, n + 2);
      for (var m = 0; m <= n; m++) {
        if (m === n) {                                  // Schmidt semi-normalised Legendre functions and their slopes
          var s = n === 1 ? 1 : Math.sqrt((2 * n - 1) / (2 * n));
          P[n][n] = s * st * P[n - 1][n - 1]; dP[n][n] = s * (st * dP[n - 1][n - 1] + ct * P[n - 1][n - 1]);
        } else {
          var den = Math.sqrt(n * n - m * m), back = n - 1 > m ? Math.sqrt((n - 1) * (n - 1) - m * m) : 0;
          P[n][m] = ((2 * n - 1) * ct * P[n - 1][m] - (back ? back * P[n - 2][m] : 0)) / den;
          dP[n][m] = ((2 * n - 1) * (ct * dP[n - 1][m] - st * P[n - 1][m]) - (back ? back * dP[n - 2][m] : 0)) / den;
        }
        var g = C[k] + C[k + 2] * dt, h = C[k + 1] + C[k + 3] * dt; k += 4;
        var cm = Math.cos(m * lam), sm = Math.sin(m * lam), v = g * cm + h * sm;
        X += scale * v * dP[n][m];
        Y += scale * m * (g * sm - h * cm) * P[n][m] / st;
        Z -= (n + 1) * scale * v * P[n][m];
      }
    }
    var psi = gc - phi;                                 // turn from the geocentric frame back to the ground's
    return Math.atan2(Y, X * Math.cos(psi) - Z * Math.sin(psi)) / D;
  };
})();
""" % (epoch, body))
