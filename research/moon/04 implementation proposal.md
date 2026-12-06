# 04 Implementation proposal (not yet built)

Nothing here is in `js/` yet. The module in section 1 was run in Node against the Python reference and the checks of `03`. The GLSL in section 3 is **untested** (no shader was compiled): it must be built, rendered and tuned, as `incorporate-weather-phenomenon` step 5 says. One phenomenon at a time: this touches `js/shader.js`, `js/skymodel.js`, `js/renderer.js`, `js/app.js`, `js/presets.js`, `js/core.js` (version), `index.html` (script tag, after `sun.js`).

## 1. `js/moon.js` (new, tested)
API: `GC.Moon.pos(utcMs, lat, lon)` returns

| field | meaning |
|---|---|
| `el`, `az` | topocentric altitude (degrees, parallax applied, no refraction) and azimuth (from north through east) |
| `dir` | unit vector in the page frame (x east, y up, -z north), same as `GC.Sun.dir` |
| `up`, `right`, `sunDir` | unit vectors: the disc's up (towards the zenith) and right (the observer's right), and the Sun's direction |
| `phase` | age 0..1 (0 new, 0.25 first quarter, 0.5 full, 0.75 last quarter), by ecliptic longitude |
| `illum` | lit fraction 0..1 |
| `alpha` | phase angle in degrees (180 new, 0 full) |
| `limbAngle` | bright limb from the disc's top, clockwise towards the observer's right, degrees (0 top lit, 90 right lit); for the reading panel only |
| `axisAngle` | the Moon's spin axis (ecliptic pole) from the disc's up, towards the right, degrees; orients the dark plains |
| `distKm`, `distRel` | distance, and relative to 384 400 km |
| `radius` | angular radius in radians (0.00452 mean) |
| `bright` | per-pixel brightness factor of the lit disc (Allen's law over a Lommel-Seeliger sphere), 0.1 to 1 |
| `irr` | moonlight at the top of the air as a fraction of sunlight: 2.512e-6 * phaseFn / distRel^2 |

Also `GC.Moon.events(dayStartMs, lat, lon)` -> `{ rise, set }` (ms or null, within 24 h, ten-minute steps), `GC.Moon.starLoss(m)` -> magnitudes, `GC.Moon.phaseFn(alpha)`. Add `Moon.GAIN = 300` and `Moon.TINT = [1.14, 1.0, 0.80]`, `Moon.DISC = 0.26`, `Moon.EARTHSHINE = 0.004`, in one place so tuning is one line each.

```js
/* Generate Clouds — the Moon: where it is, how much of it is lit, how far, how bright.
   GC.Moon.pos(utcMs, lat, lon) -> { el, az, dir, phase, age, illum, alpha, limbAngle, axisAngle, distKm, distRel, radius, bright, irr,
                                     axisAngle, up, right, sunDir }
   Low-precision lunar series (Meeus, Astronomical Algorithms ch. 47, 27 longitude / 18 distance / 12 latitude terms plus
   the planetary corrections): about 2 arcminutes in position. The Moon's disc is 0.52 degrees, so that is a few
   hundredths of its width; the phase and the crescent's tilt come out of the same numbers. */
(function () {
  'use strict';
  var GC = window.GC = window.GC || {};
  var rad = GC.rad, deg = GC.deg, Moon = GC.Moon = {};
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
```
Checks (in `03`): JS equals the Python reference; eclipse alignments 1.1 to 1.4 arcmin; the shaded sphere's lit area equals `illum` to 0.5% and its lit centroid equals `limbAngle` to 0.1 degree (the crescent is oriented right by construction); `limbAngle` and `axisAngle` differ by 90 +/- 10 degrees as they should (the bright limb lies along the ecliptic, the axis across it). Cost 0.015 ms per call.

## 2. Model (`js/skymodel.js`, in `model.at`)
Compute once per call: `var mn = GC.Moon.pos(ms, place.lat, place.lon);`. Moon weight `wm = (1 - smoothstep(-8, -5, p.el)) * smoothstep(-1.5, 3, mn.el)` (a `smoothstep` helper is needed in JS).

Make the light set a function: `lightSet(dir, scale, col)` returns `{ sun0, sun1, sunC, amb }` by running the existing code with `s = dir`, then multiplying `GC.Atmo.sunAt(...)` and `GC.Atmo.ambient(...)` by `scale * col[i]` (`scale = 1, col = [1,1,1]` for the Sun: the same numbers as now; for the Moon `scale = mn.irr * Moon.GAIN`, `col = Moon.TINT`). The cloud-cover factors (`grey`, `cm`, `ch`, `overcast`) apply to both. Blend: `sun0 = sunSet.sun0 * (1 - wm) + moonSet.sun0 * wm`, likewise `sun1`, `sunC`, `amb` (only compute the Moon set when `wm > 0`: a few 100 microseconds). `up` stays the Sun's (`max(s[1], 0)`), `night` stays as it is, `exposure` formula unchanged (finding in `03`: it stays at its clamp 110 and the Moon adds 14% to `scene`).

New frame fields:
```
moon: { disc: wantDisc ? Moon.DISC * mn.bright : 0,         // 0 when mn.el < -1.5: no disc
        cosR: Math.cos(1.5 * mn.radius), rad: mn.radius, w: wm,
        dir: mn.dir, up: mn.up, right: mn.right,
        col: [22 * mn.irr * Moon.GAIN * Moon.TINT[0], ... [1], ... [2]],   // moon light colour in sun units, for sky()
        ms: GC.Atmo.ms(mn.dir),
        earth: Moon.EARTHSHINE * Moon.DISC * (1 - mn.illum),
        axis: mn.axisAngle * Math.PI / 180,
        starLoss: GC.Moon.starLoss(mn) * (night > 0 ? 1 : 0),         // only meaningful in a dark sky: scaled by night
        halo: haloGate },
keyDir: normalise( wS * sunDir + wM * mn.dir ),   // wS = (1 - wm) * lum(sunC_sun), wM = wm * lum(sunC_moon): luminance-weighted
```
`haloGate = (highKey === 'cirrostratus' ? 1 : highKey === 'cirrus' ? 0.5 : 0) * clamp((ch - 0.4) / 0.4, 0, 1) * (1 - Math.max(cl, cm)) * (keyElevation > 3 ? 1 : 0) * (wm > 0.5 ? 1 : 0)` (the Sun's halo is not enabled in the first build: `wm > 0.5` keeps it to Moon scenes). `ch` is the interpolated high cover. Reading panel states that this is a cover-only guess.

`skyZen` and `skyHor` (water reflections of the sky): blend in Moon-lit versions when `wm > 0` (5 calls of `Atmo.sky` with the Moon direction times `irr * GAIN * TINT`; about 0.5 ms; cache by whole minutes of simulated time because the Moon moves 0.25 degree a minute). The Moon then also shows in water (the glitter and body code already use `uSun0` and `uSunDir`; switch both to `uKeyDir`).

Reading-panel lines (`R.push`, before the closing "What this is not"):
1. `{ icon: phaseIcon, head: 'Moon', text: 'Waxing crescent, 13% lit, 24° up in the west (WSW). Sets 22:41. Distance 369,000 km, disc 0.54° across. Moonlight is about 1/90 000 of full sunlight tonight.' }`: icon one of 🌑🌒🌓🌔🌕🌖🌗🌘 by age; `Moon.events` gives rise/set (or "does not rise today"); "1/N of sunlight" = `1 / (mn.irr)` rounded (a full Moon: "about 1/400 000"). When the Moon is below the horizon: "Moon is below the horizon (rises 23:10)".
2. A halo line only when `ch > 0.3` and the Moon is up: `mk(...)` style as the rainbow lines: ✅ "high cloud 92% as cirrostratus, ice crystals: a 22° ring is drawn", ❌ "Moon below 5° / too thin a crescent / lower cloud in front"; then `❔ whether the crystals really are columns and how even the veil is: the data cannot say. The ring is a guess from cloud cover alone.`
3. Stars: "Moonlight hides faint stars: with this Moon the faintest stars seen are about N.N magnitudes brighter than in a dark sky." (only when `starLoss > 0.3`.)
4. **What this is not**: "The Moon's dark plains are a rough pattern, not a map of craters; the phase, tilt, size and brightness are computed. Moonlight is shown with a display gain of about 300 (the way a long exposure does), because a Moon at its real brightness is invisible next to the page's night. The moon illusion (a big Moon at the horizon) is not drawn: the Moon is its true size. Halo and glow are drawn from rules, not from measured ice." If a corona is ever added: "Made-up: corona droplet size".

## 3. Shader (`js/shader.js`)
### 3.1 Parametrise the air for a second light (mechanical, no change by day)
`planetShadow(p)` and `sunOD(p)` and `sky()` use `uSunDir`, `uSunI`, `uMS`. Add a light argument: `planetShadowL(p, L)`, `sunODL(p, L)`, `skyL(ro, rd, L, I, msv, out trans, tG)` with the bodies of today's functions with `uSunDir -> L`, `uSunI -> I`, `uMS -> msv`. Keep `sky(ro, rd, trans, tG)` as `skyL(ro, rd, uSunDir, uSunI, uMS, trans, tG)` so other callers do not change. (GLSL ES 1.0 wants helpers declared before use: put the L-versions where the originals are and define the old names after them.)

### 3.2 Uniforms
```
uniform vec4 uMoon;       // x disc radiance of a lit pixel (0: no disc), y cos(1.5 * radius), z radius (rad), w moon-sky weight wm
uniform vec4 uMoonE;      // x earthshine radiance, y axis angle (rad), z star loss (mag), w halo gate / veil (0..1)
uniform vec3 uMoonDir; uniform vec3 uMoonUp; uniform vec3 uMoonRight;
uniform vec3 uMoonCol;    // moon light colour in sun units (22 * irr * gain * tint)
uniform vec3 uMoonMS;     // Atmo.ms for the Moon's direction
uniform vec3 uKeyDir;     // direction that lights clouds, ground, water: the Sun by day, the Moon at night
```
`js/renderer.js`: add them to `U` (`uMoon: v4(), uMoonE: v4(), uMoonDir..., uKeyDir: v3()`) and in `R.apply`: `s4(U.uMoon, [F.moon.disc, F.moon.cosR, F.moon.rad, F.moon.w])` and the others from `F.moon` and `F.keyDir`. (`v4` and `s4` helpers like the `v3`, `s3` already there.)

### 3.3 Key light: rename where it lights something
Replace `uSunDir` by `uKeyDir` in: `marchVol` (the phase `mu` at line 251 and the light march at 270), `cirrus` (the `mu` at 313), the cloud shadow on the ground (435 to 438), `landColor` and its building lights (464, 470), `seaColor` (493 to 498), `sunReach` and `precipVeil` lighting (530, 531, 574 to 581). **Keep** `uSunDir` in the sky, the sun disc, planet shadow, the rainbow geometry (539, 550). By day `uKeyDir == uSunDir`, so no picture changes.

### 3.4 Sky, disc, stars (in `main()`, where `bg` is made)
```glsl
vec3 trans = vec3(1.0);
float wm = uMoon.w;
vec3 bg = vec3(0.0);
if (wm < 0.999) bg = skyL(ro, rd, uSunDir, uSunI, uMS, trans, tG) * (1.0 - wm);
if (wm > 0.001) { vec3 t2; bg += skyL(ro, rd, uMoonDir, 1.0, uMoonMS, t2, tG) * uMoonCol * wm; trans = t2; }
if (tG > 0.0) bg += gcol * trans;
else {
  bg += trans * uSunI * 60.0 * smoothstep(0.99996, 0.99999, mu);          // the Sun (unchanged)
  // the Moon's disc
  float cmn = dot(rd, uMoonDir);
  if (uMoon.x > 0.0 && cmn > uMoon.y) {
    float R = uMoon.z;
    vec3 dd = rd - uMoonDir * cmn;
    vec2 xy = vec2(dot(dd, uMoonRight), dot(dd, uMoonUp)) / sin(R);       // -1..1 across the disc
    float rr = length(xy);
    float soft = 1.0 + 8.0 * uMoonE.w;                                     // a veil of ice cloud blurs the edge
    float px = max(1.5 * uPix / R, 0.02) * soft;
    float edge = 1.0 - smoothstep(1.0 - px, 1.0 + px, rr);
    if (edge > 0.0) {
      float z = sqrt(max(1.0 - rr * rr, 0.0));
      vec3 n = xy.x * uMoonRight + xy.y * uMoonUp - z * uMoonDir;          // the surface turned towards us
      float mu0 = max(dot(n, uSunDir), 0.0);
      float shape = 2.0 * mu0 / (mu0 + z + 0.001);                          // Lommel-Seeliger: flat at full phase
      float ca = cos(uMoonE.y), sa = sin(uMoonE.y);
      vec2 pm = vec2(ca * xy.x - sa * xy.y, sa * xy.x + ca * xy.y);        // the Moon's own frame, north up
      float alb = moonAlbedo(pm);
      vec3 disc = uMoon.x * shape * alb * vec3(1.10, 1.0, 0.82)
                + uMoonE.x * alb * vec3(0.80, 0.92, 1.0) * (1.0 - smoothstep(0.0, 0.25, mu0));   // earthshine on the dark side
      disc /= soft * soft;                                                  // the veil spreads the light
      bg = mix(bg, trans * disc, edge * clamp(1.0 - 0.5 * uMoonE.w, 0.0, 1.0));
    }
  }
  // stars: the Moon hides the faint ones
  float tS = 0.13 * uMoonE.z;
  bg += trans * stars(rd) * uNight * 0.012 * exp(-0.9 * uMoonE.z);
  bg += trans * max(starMap(rd) - tS, 0.0) / (1.0 - tS) * uNight * 0.9 * uStarsOn;
  bg += uNight * vec3(0.00016, 0.00026, 0.00060) * (0.6 + 0.4 * (1.0 - max(rd.y, 0.0)));     // floor (unchanged)
}
```
`moonAlbedo(p)` (declare before `main`): 1 minus up to 35% over ten soft ellipses at the dark plains' places (Moon frame: x = sin(longitude east) cos(latitude), y = sin(latitude); x to the right when north is up), a little noise on the edges, plus a bright spot for Tycho:
```glsl
float mareBlob(vec2 p, vec2 c, vec2 r) { return 1.0 - smoothstep(0.35, 1.0, length((p - c) / r)); }
float moonAlbedo(vec2 p) {
  float m = 0.0;
  m = max(m, mareBlob(p, vec2( 0.82,  0.29), vec2(0.10, 0.15)));   // Crisium
  m = max(m, mareBlob(p, vec2( 0.27,  0.47), vec2(0.16, 0.15)));   // Serenitatis
  m = max(m, mareBlob(p, vec2( 0.51,  0.16), vec2(0.18, 0.16)));   // Tranquillitatis
  m = max(m, mareBlob(p, vec2( 0.77, -0.09), vec2(0.12, 0.15)));   // Fecunditatis
  m = max(m, mareBlob(p, vec2( 0.54, -0.26), vec2(0.08, 0.08)));   // Nectaris
  m = max(m, mareBlob(p, vec2(-0.25,  0.55), vec2(0.27, 0.22)));   // Imbrium
  m = max(m, mareBlob(p, vec2(-0.80,  0.31), vec2(0.20, 0.38)));   // Oceanus Procellarum
  m = max(m, mareBlob(p, vec2(-0.24, -0.36), vec2(0.14, 0.13)));   // Nubium
  m = max(m, mareBlob(p, vec2(-0.58, -0.41), vec2(0.09, 0.09)));   // Humorum
  m = max(m, mareBlob(p, vec2( 0.00,  0.83), vec2(0.28, 0.07)));   // Frigoris
  m *= 0.6 + 0.4 * noise(vec3(p * 7.0, 3.0));
  float ty = 1.0 - smoothstep(0.0, 1.0, length((p - vec2(-0.14, -0.68)) / vec2(0.05)));  // Tycho
  return 1.0 - 0.35 * m + 0.25 * ty;
}
```
(Rotation sign: `axisAngle` is the angle of the Moon's north from the disc's up towards the right; `pm = Rot(-axis)` of the disc coordinates puts the Moon's north up, verified algebraically: the point `(sin a, cos a)` maps to `(0, 1)`. Check in a render at a place of known orientation: from London a Moon in the south shows Crisium at the upper right and the dark plains' large "Procellarum" at the left; in Sydney the same Moon is upside down.)

### 3.5 Halo (in `cirrus()`, before `return`)
```glsl
if (uMoonE.w > 0.0) {
  float th = acos(clamp(dot(rd, uKeyDir), -1.0, 1.0));                    // radians from the light
  if (th > 0.36 && th < 0.46) {
    float ring = smoothstep(0.3795, 0.3815, th) * exp(-max(th - 0.3815, 0.0) / 0.016);   // 21.7 deg sharp inner edge, fades outwards
    vec3 hc = mix(vec3(1.0, 0.62, 0.52), vec3(0.62, 0.78, 1.0), clamp((th - 0.3795) / 0.04, 0.0, 1.0));  // red inside, blue outside, pale
    S += uSunC * 0.8 * uMoonE.w * ring * hc;
  }
}
```
It sits before `S * a`, so it scales with the veil's local opacity and breaks where the veil does; lower clouds in front dim it by compositing; the dark inside of the ring comes from the veil's glow being the only light there. (The "darker inside" is a secondary effect: leave it.)

### 3.6 Cost
- Disc: a dot and a compare on every sky pixel (about 3 instructions); the disc itself (about 0.5 degree: 7 to 26 px wide, 40 to 500 pixels) is shaded with ten blobs and one noise: nothing.
- Moon sky: replaces the Sun's `sky()` call when the Sun is below -8 degrees (the call returns black there), so a night frame costs the same as today. Both calls run only for Sun -8 to -5 degrees (about 12 minutes of an evening or a morning), when frame time rises by about one `sky()` (roughly the cost of today's sky pass again, +20 to 30% of a frame on a sky-only view). A daytime frame: no Moon sky call.
- Halo: one `acos` and a few operations per cirrus pixel, only when the gate is on.
- JS: `Moon.pos` 0.015 ms per frame; light sets 0.2 ms; water sky 0.5 ms (cached).

## 4. Presets
Add a field `moon` to presets and one option each to `cam`:
- `p.moon = { age, hoursAfter, minEl }`: the Moon depends on the real date. `usePreset` (`js/app.js`) searches the next 30 days from today for the day whose sun-moment (`p.sun`, plus `hoursAfter` hours) has a Moon of age closest to `age` (age is cyclic, so the distance is `abs(((a - age + 0.5) % 1 + 1) % 1 - 0.5)`), with the Moon at least `minEl` degrees up (omit `minEl` for the new Moon scene), then runs the existing code with that day. The 24-hour timeline then shows that night's real Moon from its rise to its set. Date moves with the preset, not the place; the cloud layout is seeded by place and day, so `ov.shuffle` fixes the arrangement and every scene is re-rendered after any change.
- `cam.toward: 'moon'`: yaw = Moon azimuth at the chosen moment. `cam.fov` (default 70): a narrow view makes the disc big enough to read (30 degrees across 1000 px: 17 px; 20 degrees: 26 px).
- Searching costs 30 x `Sun.find` (288 steps each): about 5 ms.

```js
{ id: 'moon-full', icon: '🌕', name: 'Full Moon over broken cloud', level: 'Low and mid', sun: 'el-8',
  moon: { age: 0.5, hoursAfter: 3, minEl: 25 }, ov: { shuffle: 5 }, cam: { alt: 0.002, pitch: 30, toward: 'moon', fov: 50 },
  text: 'A full Moon rises as the Sun sets and climbs all night. Its light is about 1/400,000 of sunlight, yet it throws a blue-grey glow on the sky and lights the cloud edges silver where they face it. The Moon is the same size here as at the horizon; the big Moon over the rooftops is an illusion of the eye.',
  wx: wx({ low: 0.42, mid: 0.18, code: 2, cape: 80, rh: 58, wind: { s: 5, d: 70 } }) },
{ id: 'moon-crescent', icon: '🌒', name: 'Crescent Moon after sunset', level: 'Mid', sun: 'el-3',
  moon: { age: 0.12, minEl: 12 }, ov: { shuffle: 3 }, cam: { alt: 0.002, pitch: 20, toward: 'moon', fov: 30 },
  text: 'Two days after the new Moon: a thin lit edge facing the Sun, which has just set, and a faint grey glow on the rest of the disc. That is earthshine, sunlight bounced off the Earth. In the tropics the crescent lies on its back like a bowl; at high latitudes it stands more upright.',
  wx: wx({ mid: 0.2, code: 1, rh: 50, cape: 20 }) },
{ id: 'moon-halo', icon: '🌕', name: 'Moon behind a thin veil, with a halo', level: 'High', sun: 'el-8',
  moon: { age: 0.5, hoursAfter: 3, minEl: 25 }, ov: { shuffle: 2 }, cam: { alt: 0.002, pitch: 36, toward: 'moon', fov: 80 },
  text: 'Cirrostratus: a thin sheet of ice crystals high up. Six-sided crystals bend moonlight by at least 22°, so a ring 44° across appears, sharp and darker inside, faintly red on the inner edge. It often comes before a warm front; the rain follows in a day or so, but not always.',
  wx: wx({ high: 0.92, code: 3, rh: 72, cape: 0, w300: { s: 22, d: 270 } }) },
{ id: 'moon-new-stars', icon: '🌑', name: 'New Moon and the stars', level: 'Clear', sun: 'el-18',
  moon: { age: 0.0 }, ov: { shuffle: 4 }, cam: { alt: 0.002, pitch: 50, fov: 90 },
  text: 'With the Moon near the Sun it is up only in daytime, so the sky is as dark as it gets and the faintest stars show (turn on Figures in ⚙️ for the constellations). A full Moon would hide all but the brightest.',
  wx: wx({ low: 0.08, code: 0, rh: 45, cape: 0 }) }
```
The sample place is Maui (20.7 N): the ocean should show a moon path in the first scene (the water code picks up the key light). The halo scene must have no lower cloud (`wx` low = mid = 0). Cirrostratus type is chosen by the model at 80% high cover.

## 5. Risks and what to check on a real render
1. **Gain tuning.** 300 is fitted by arithmetic, not by eye. If moonlit cloud looks like day, drop to 150 to 200; if the sky does not lift, raise to 500. Never above 800 (the exposure clamp then bites).
2. **Sun/Moon hand-over** at Sun -8 to -5: two sky calls and a blend. A mismatch of sky colour could show as a slow shift during dusk; check by dragging the time slider through it. Same for the key-light direction's weighted mean: tiny at the crossover, but a wrong luminance weight would make shadows swing.
3. **Cirrus S uses `uSunC` for glow:** with `uSunC` now the Moon's, the cirrus glow near the Moon is boosted by the `hg(mu, 0.6) * 5` forward lobe, correct, but a very bright 'veil' with a sharp white disc behind it is the obvious fail; the veil blur (`soft`) is the countermeasure.
4. **The disc is small** (7 px at default view): the crescent and earthshine are only legible when zoomed; scenes use a narrow `fov`. Zoom strips redraw sharp (the page's `fineStart`) but the disc is shaded per pixel so it is fine.
5. **Halo strength 0.8 is a look.** A halo without cirrostratus-like cover is not drawn; the ring is not limited by upper-air humidity (not in the feed).
6. **Page's day sky is 5 times too dim** (found here); the daytime moon uses 0.26 as a calibration; revisit if the sky is ever corrected.
7. `limbAngle` has no use in the picture; if the shader ever disagrees with it, trust the shader (3-D).
8. Presets search dates 30 days ahead: a preset's picture changes with the real date (cloud seed too). Each scene is re-rendered and checked after any change.
9. Moon on the horizon through the terrain: `tG > 0` skips the disc, so a Moon behind a hill is hidden by the ground; at sea level the sea horizon at `el` -0.2 is ok.
10. Not edited yet: `js/world.js` (generated, never), `convo/`, `todo.md` (the real-device check: iPad frame time at dusk with two sky calls; brightness on a phone screen).

## 6. Not covered
Libration; a real crater map; lunar eclipses; Sun halo, 46 degree halo, moon dogs, pillars; corona (hook: a second ring term in `marchVol` for thin mid cloud, ring angle `asin(0.61 lambda / a)` with `a` made up between 6 and 15 micrometres, labelled "Made-up"); moonbow; the moon illusion; airglow or light-pollution changes; zodiacal light and the Milky Way.
