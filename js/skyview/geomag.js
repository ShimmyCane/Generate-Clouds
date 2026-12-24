/* Generate Clouds — magnetic declination: the angle from true north to the north a compass shows.
   World Magnetic Model 2025 (NOAA NCEI and the British Geological Survey, public domain), good for 2025 to 2030,
   spherical harmonics to degree 12. GC.declination(lat, lon, utcMs) -> degrees, east positive. */
(function () {
  'use strict';
  var GC = window.GC = window.GC || {};
  var EPOCH = 2025.0, N = 12;
  // for n = 1..12, m = 0..n: g, h (nT), then their change per year
  var C = [-29351.8,0,12,0,-1410.8,4545.4,9.7,-21.5,-2556.6,0,-11.6,0,2951.1,-3133.6,-5.2,-27.7,1649.3,-815.1,-8,-12.1,1361,0,-1.3,0,-2404.1,-56.6,-4.2,4,1243.8,237.5,0.4,-0.3,453.6,-549.5,-15.6,-4.1,895,0,-1.6,0,799.5,278.6,-2.4,-1.1,55.7,-133.9,-6,4.1,-281.1,212,5.6,1.6,12.1,-375.6,-7,-4.4,-233.2,0,0.6,0,368.9,45.4,1.4,-0.5,187.2,220.2,0,2.2,-138.7,-122.9,0.6,0.4,-142,43,2.2,1.7,20.9,106.1,0.9,1.9,64.4,0,-0.2,0,63.8,-18.4,-0.4,0.3,76.9,16.8,0.9,-1.6,-115.7,48.8,1.2,-0.4,-40.9,-59.8,-0.9,0.9,14.9,10.9,0.3,0.7,-60.7,72.7,0.9,0.9,79.5,0,-0,0,-77,-48.9,-0.1,0.6,-8.8,-14.4,-0.1,0.5,59.3,-1,0.5,-0.8,15.8,23.4,-0.1,0,2.5,-7.4,-0.8,-1,-11.1,-25.1,-0.8,0.6,14.2,-2.3,0.8,-0.2,23.2,0,-0.1,0,10.8,7.1,0.2,-0.2,-17.5,-12.6,0,0.5,2,11.4,0.5,-0.4,-21.7,-9.7,-0.1,0.4,16.9,12.7,0.3,-0.5,15,0.7,0.2,-0.6,-16.8,-5.2,-0,0.3,0.9,3.9,0.2,0.2,4.6,0,-0,0,7.8,-24.8,-0.1,-0.3,3,12.2,0.1,0.3,-0.2,8.3,0.3,-0.3,-2.5,-3.3,-0.3,0.3,-13.1,-5.2,0,0.2,2.4,7.2,0.3,-0.1,8.6,-0.6,-0.1,-0.2,-8.7,0.8,0.1,0.4,-12.9,10,-0.1,0.1,-1.3,0,0.1,0,-6.4,3.3,0,0,0.2,0,0.1,-0,2,2.4,0.1,-0.2,-1,5.3,-0,0.1,-0.6,-9.1,-0.3,-0.1,-0.9,0.4,0,0.1,1.5,-4.2,-0.1,0,0.9,-3.8,-0.1,-0.1,-2.7,0.9,-0,0.2,-3.9,-9.1,-0,-0,2.9,0,0,0,-1.5,0,-0,-0,-2.5,2.9,0,0.1,2.4,-0.6,0,-0,-0.6,0.2,0,0.1,-0.1,0.5,-0.1,-0,-0.6,-0.3,0,-0,-0.1,-1.2,-0,0.1,1.1,-1.7,-0.1,-0,-1,-2.9,-0.1,0,-0.2,-1.8,-0.1,0,2.6,-2.3,-0.1,0,-2,0,0,0,-0.2,-1.3,0,-0,0.3,0.7,-0,0,1.2,1,-0,-0.1,-1.3,-1.4,-0,0.1,0.6,-0,-0,-0,0.6,0.6,0.1,-0,0.5,-0.1,-0,-0,-0.1,0.8,0,0,-0.4,0.1,0,-0,-0.2,-1,-0.1,-0,-1.3,0.1,-0,0,-0.7,0.2,-0.1,-0.1];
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
