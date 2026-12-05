/* Crepuscular rays: shafts of sunlight and shadow in haze under broken low cloud (research/crepuscular-rays/).
   A short single-scattering march along each view ray under the low cloud base: at every step the sun ray is tested against the drawn low cloud
   (two taps), haze scatters sunlight toward the eye with a Henyey-Greenstein lobe (g 0.76, so shafts glow toward the sun and are about 1/400 as bright
   away from it: the anticrepuscular bands are faint, as in life). The shaft pass has its own extinction (tau from the aerosol reading), so the
   brightness is a bell in haze thickness that falls out of the integral: strong at tau 0.05 to 0.3, washed out in thick smoke.
   The model decides if and how much (broken low cloud, a low enough base, enough haze); the sun's height gate is applied in the shader so it follows the time lapse.
   Shadows are the clouds drawn here, so places and widths are made up; the forecast does not know where the gaps are. */
(function () {
  'use strict';
  var GC = window.GC = window.GC || {};

  function ss(a, b, x) { var t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); }

  GC.Phenomena.register({
    id: 'crepuscular', name: 'Crepuscular rays',
    uniforms: { uShaft: 'vec4' },                // x strength 0..1, y haze optical depth (vertical), z steps in a still frame, w fill (light in the shadows)
    glsl: {
      funcs: [
        'float sunReach2(vec3 pl) {                       // sunReach with 2 taps (35% and 85% through the slab along the sun ray): the low layer only',
        '  float sy = max(uSunDir.y, 0.05);',
        '  float k0 = max((uL0a.x - pl.y) / sy, 0.0);',
        '  float slab = (uL0a.y - uL0a.x) / sy;           // path length through the slab, km',
        '  float od = 0.0; gLay = 0.0;',
        '  for (int i = 0; i < 2; i++) { vec3 q = pl + uSunDir * (k0 + slab * (0.35 + 0.5 * float(i))); od += cloudD(toPlanet(q.xz, q.y), uL0a, uL0b, uL0w, 1) * slab * 0.5; }',
        '  return exp(-od * uL0a.w * 0.5);',
        '}',
        'vec3 shafts(vec3 rd, float tMax, float jit) {     // light scattered toward the eye by the haze under the low cloud; the ray starts at the camera',
        '  float elD = degrees(asin(clamp(uSunDir.y, -1.0, 1.0)));',
        '  float gSun = smoothstep(0.3, 3.0, elD) * (1.0 - 0.85 * smoothstep(8.0, 32.0, elD));',
        '  if (uShaft.x * gSun < 0.003 || uAlt >= uL0a.x || uL0a.z < 0.003) return vec3(0.0);',
        '  float t1 = min(min(tMax, 40.0), rd.y > 0.001 ? (uL0a.x - uAlt) / rd.y : 40.0);',
        '  if (t1 <= 0.0) return vec3(0.0);',
        '  const float HS = 1.5;                           // haze scale height, km',
        '  float sig0 = uShaft.y / HS;                     // extinction per km at the ground',
        '  float mu = dot(rd, uSunDir);',
        '  float P = 0.4222 / (4.0 * PI * pow(max(1.5778 - 1.52 * mu, 0.02), 1.5));    // Henyey-Greenstein, g 0.76',
        '  float sy = max(uSunDir.y, 0.05);',
        '  float eC = exp(-max(uAlt, 0.0) / HS);',
        '  int n = uFineK < 0.35 ? int(uShaft.z) : 12;',
        '  float dt = t1 / float(n); float L = 0.0;',
        '  for (int i = 0; i < 24; i++) {',
        '    if (i >= n) break;',
        '    float t = (float(i) + jit) * dt;',
        '    vec3 p = vec3(rd.x * t, uAlt + rd.y * t, rd.z * t);',
        '    float e = exp(-max(p.y, 0.0) / HS);',
        '    float Tsun = exp(-sig0 * HS * e / sy);',
        '    float dh = p.y - uAlt;',
        '    float tau = abs(dh) > 0.0002 ? sig0 * HS * (eC - e) * t / dh : sig0 * eC * t;',
        '    float m = uShaft.w + (1.0 - uShaft.w) * smoothstep(0.08, 0.85, sunReach2(p));    // a steeper edge: real shadows are sharper than the soft cloud density',
        '    L += sig0 * e * P * Tsun * m * exp(-tau) * dt;',
        '  }',
        '  vec3 sc = uSun0 / max(max(uSun0.r, max(uSun0.g, uSun0.b)), 1.0e-4) * max(uSunC.r, max(uSunC.g, uSunC.b));   // hue of the sun low in the air, strength of the unshaded sun',
        '  return sc * (KSH * uShaft.x * gSun * (1.0 - 0.75 * uL1a.z) * (1.0 - 0.25 * uC.y)) * L;',
        '}'].join('\n').replace('float sunReach2', 'const float KSH = 3.0;                            // brightness gain of the shaft pass (tuned by eye in renders)\nfloat sunReach2'),
      under: 'ucol += utr * shafts(rd, tMax, jit);'
    },
    prepare: function (c) {
      var sp = c.sp, pct = c.pct, tauV = Math.min(Math.max((c.hz - 0.3) / 6.5, 0.02), 1.2);
      var gCloud = ss(0.08, 0.30, c.covLow) * (1 - ss(0.80, 0.97, c.covLow)) * (1 - ss(3.5, 5.0, c.lowBase));
      var gHaze = ss(0.02, 0.08, tauV), heavy = (c.pKind && c.Rr > 4) ? 0.7 : 1;
      var strength = gCloud * gHaze * heavy;
      var okSun = sp.el > 0.3 && sp.el < 60, okCloud = c.covLow >= 0.08 && c.covLow <= 0.9, okBase = c.lowBase < 5, okHaze = tauV >= 0.05;
      if (sp.el > -2 && (c.covLow > 0.02 || okSun)) {
        var mk = function (ok, yes, no) { return (ok ? '✅ ' : '❌ ') + (ok ? yes : no); };
        var all = okSun && okCloud && okBase && okHaze && strength > 0.2;
        c.R.push({ icon: '🌤️', head: 'Crepuscular rays: ' + (all ? 'the data allows them' : 'not likely'),
          text: [mk(okSun, 'the sun is ' + Math.round(sp.el) + '° up' + (sp.el < 12 ? ', low, so its beams cross a long stretch of air' : ''), sp.el <= 0.3 ? 'the sun is at or below the horizon (the twilight sky takes over)' : 'the sun is high (' + Math.round(sp.el) + '°): shafts are short and pale'),
            mk(okCloud, pct(c.covLow) + ' low cloud, broken enough to leave gaps', c.covLow < 0.08 ? 'almost no low cloud, so nothing casts shadows' : 'low cloud is nearly overcast (' + pct(c.covLow) + '), so few gaps'),
            mk(okBase, 'cloud base near ' + c.lowBase.toFixed(1) + ' km, so there is air under it to light', 'cloud base ' + c.lowBase.toFixed(1) + ' km: little haze beneath it'),
            mk(okHaze, 'haze thick enough to catch the light (optical depth about ' + tauV.toFixed(2) + (tauV > 0.8 ? ', thick: the shafts wash out' : '') + ')', 'the air is too clean: no haze to show the beams'),
            '❔ where the gaps are: the data cannot say. The shafts are the shadows of the clouds drawn here in a haze layer computed from the aerosol reading; Shuffle moves them.',
            'Look toward the sun for shafts that fan out from it; opposite the sun only faint parallel bands that meet at the point below the horizon (anticrepuscular).',
            'What this is not: the forecast gives cloud cover, haze and humidity, not where the gaps are. Places and widths are made up. Single scattering only (a fixed floor stands in for the glow that fills the shadows), no rays from thin high cloud or mid-level gaps, no true penumbra from the sun\'s disc.'].join(' ') });
      }
      return { strength: strength, tauV: tauV };
    },
    frame: function (s) { return { uShaft: [s.strength, s.tauV, 24, 0.08] }; },
    presets: [
    { id: 'crepuscular-low', icon: '🌅', name: 'Rays at low sun', level: 'Low', sun: 'el7', ov: { shuffle: 5 }, cam: { alt: 0.002, pitch: 12, toward: 'sun' },
      text: 'Stratocumulus breaking up with the sun 7° up. Where a gap lets sunlight through, the haze below lights up as a bright shaft and the cloud beside it throws a dark one; seen in perspective they fan out from the sun. Chosen with a gap near the sun, which a real sky does not always give.',
      wx: GC.wx({ low: 0.6, code: 3, t: 16, td: 12, rh: 70, vis: 22, aod: 0.25, pm25: 12, cape: 20 }) },
    { id: 'crepuscular-afternoon', icon: '⛅', name: 'Rays in the afternoon', level: 'Low', sun: 'el28', ov: { shuffle: 3 }, cam: { alt: 0.002, pitch: 22, toward: 'sun' },
      text: 'Fair-weather cumulus with the sun 28° up: the shafts are shorter, paler and weaker because the sun\'s beam crosses less air and the haze is thinner.',
      wx: GC.wx({ low: 0.38, code: 1, rh: 55, aod: 0.15, cape: 350 }) },
    { id: 'anticrepuscular', icon: '↔️', name: 'Rays opposite the sun', level: 'Low', sun: 'el5', ov: { shuffle: 3 }, cam: { alt: 0.002, pitch: 20, toward: 'away' },
      text: 'Looking away from the sun: the same shadows seem to converge toward the point opposite it, but haze sends little light backward, so the bands are very faint (a few percent). They are real and easy to miss.',
      wx: GC.wx({ low: 0.6, code: 3, t: 16, td: 12, rh: 65, vis: 30, aod: 0.2, pm25: 8, cape: 20 }) },
    { id: 'rays-smoke', icon: '🔥', name: 'Rays in smoky air', level: 'Low', sun: 'el4', ov: { shuffle: 3 }, cam: { alt: 0.002, pitch: 8, toward: 'sun' },
      text: 'Thick smoke: the sun is red and dim and the rays are short, soft and low in contrast, because the haze swallows the sunlight before it can be scattered to you.',
      wx: GC.wx({ low: 0.6, code: 3, t: 16, td: 10, rh: 40, vis: 5, aod: 0.9, pm25: 60, dust: 0, cape: 20 }) }
    ]
  });
})();
