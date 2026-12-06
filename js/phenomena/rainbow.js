/* Rainbow: sunlight bent and reflected inside raindrops (research/rainbow/).
   The primary bow is a ring 40.5 to 42.4 degrees around the point opposite the sun (red outside), the fainter secondary 50.3 to 53.7 degrees
   (red inside). Mie-simulated profiles for five drop-size mixes are in js/bowdata.js (rows: mist, drizzle, light rain, steady rain, big-drop shower).
   Shown only where rain hangs along the ray and sunlight reaches it; brightness follows the rain's thickness; strength and drop size rise and fall over minutes. */
(function () {
  'use strict';
  var GC = window.GC = window.GC || {};

  GC.Phenomena.register({
    id: 'rainbow', name: 'Rainbow',
    uniforms: { uBow: 'float', uBowV: 'float', uBowTex: 'sampler2D' },       // bow vividness; which drop-size row (0..1); the simulated profiles
    init: function (U, THREE) {
      var B = GC.BOW, t;
      if (!B) { t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1, THREE.RGBAFormat); t.needsUpdate = true; U.uBowTex.value = t; U.uBowV.value = 0.5; return; }
      var raw = atob(B.b64), data = new Uint8Array(B.w * B.h * 4);
      for (var i = 0; i < B.w * B.h; i++) { data[i * 4] = raw.charCodeAt(i * 3); data[i * 4 + 1] = raw.charCodeAt(i * 3 + 1); data[i * 4 + 2] = raw.charCodeAt(i * 3 + 2); data[i * 4 + 3] = 255; }
      t = new THREE.DataTexture(data, B.w, B.h, THREE.RGBAFormat);
      t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.wrapS = THREE.ClampToEdgeWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true;
      U.uBowTex.value = t; U.uBowV.value = 0.5;
    },
    glsl: {
      funcs: [
        'vec3 rainbow(vec3 rd) {                                   // simulated light from drops, by angle from the point opposite the sun (js/bowdata.js)',
        '  float th = acos(clamp(dot(rd, -uSunDir), -1.0, 1.0)) * 180.0 / PI;',
        '  vec3 c = texture2D(uBowTex, vec2(clamp((th - 28.0) / 30.0, 0.0, 1.0), uBowV)).rgb;',
        '  return c * c;',
        '}'].join('\n'),
      veil: [
        'if (uBow > 0.0 && uPrecip.x > 0.5 && uPrecip.x < 1.5 && uSunDir.y > 0.0 && uSunDir.y < 0.7) {       // rain only, sun above the horizon',
        '  // light from the drops: the bow, the halo inside it, the dark band between the bows. Brightness follows the rain actually on the ray',
        '  // (its thickness: how many drops, of what size), so the bow thins and goes where the rain does.',
        '  // 0.5 + 0.5 pow(reach, 0.4): with the sun 6 degrees up its beam crosses ~10 km of the low layer and full-strength reach is near zero, yet low-sun bows are the best ones (thin cloud edges pass light forward; 0.9.8 review).',
        '  extra += rainbow(rd) * uSunC * 2.2 * uBow * (0.5 + 0.5 * pow(reach, 0.4)) * (1.0 - fog) * (1.0 - exp(-od * uBeta * 1.6)) * (1.0 - smoothstep(5.0, 12.0, tc));',
        '}'].join('\n')
    },
    // once per weather hour: how vivid a bow the weather could give, and the reading lines
    prepare: function (c) {
      var clamp = c.clamp, pct = c.pct, sp = c.sp, bow = 0, bowRow = 3;
      if (c.pKind === 1 || c.pKind === 3) {
        // which drop-size mix: 0 mist, 1 drizzle, 2 light rain, 3 steady rain, 4 big-drop shower (research/rainbow/06)
        bowRow = (c.code >= 80 && c.code <= 99) ? 3.5 + 0.5 * clamp(c.Rr / 6, 0, 1) : (c.code >= 51 && c.code <= 57) ? 1 : (c.code >= 61 && c.code <= 67) ? 2 + clamp(c.Rr / 6, 0, 1) : c.ov.precip === 'rain' ? 3 : 2 + clamp(c.Rr / 4, 0, 1);
        var vivid = [0.25, 0.5, 0.7, 0.85, 1.0], rf = Math.floor(bowRow), rg = bowRow - rf;
        bow = vivid[rf] + (vivid[Math.min(rf + 1, 4)] - vivid[rf]) * rg;
      }
      if (c.pKind === 3) bow *= 0.5;
      if (c.pKind === 1 || sp.el > 0 && sp.el < 42 && (c.showers || c.storm)) {
        var okSun = sp.el > 0 && sp.el < 42, okRain = c.pKind === 1, okBroken = c.covLow >= 0.15 && c.covLow <= 0.85 && c.covMid < 0.7 && c.covHigh < 0.85, okDrops = bow >= 0.7;
        var mk = function (ok, yes, no) { return (ok ? '✅ ' : '❌ ') + (ok ? yes : no); };
        c.R.push({ icon: '🌈', head: 'Rainbow: ' + (okSun && okRain && okBroken && okDrops ? 'the data allows one' : 'not likely'),
          text: [mk(okRain, 'rain is falling', 'no rain is falling'),
            mk(okSun, 'the sun is ' + Math.round(sp.el) + '° up, so a bow can rise ' + Math.round(42 - sp.el) + '° above the horizon opposite it (toward ' + GC.compass(sp.az + 180) + ')', 'the sun is ' + (sp.el <= 0 ? 'below the horizon' : Math.round(sp.el) + '° up, too high: the bow would be under the horizon (it needs under 42°)')),
            mk(okBroken, 'cloud is broken enough for the sun to get through somewhere (' + pct(c.covLow) + ' low, ' + pct(c.covMid) + ' mid, ' + pct(c.covHigh) + ' high)', 'cloud is too thick or too thin: ' + pct(c.covLow) + ' low, ' + pct(c.covMid) + ' mid, ' + pct(c.covHigh) + ' high'),
            mk(okDrops, 'the weather type means large drops, which give a bright narrow bow', 'small or mixed drops give a pale, wide bow'),
            '❔ whether there is a gap toward the sun over the rain: the data cannot say. The page draws the bow only where its own clouds let sunlight reach the rain, so Shuffle can show or hide it.'].join(' ') });
      }
      return { bow: bow, row: bowRow };
    },
    // every frame: a shower cell grows and fades over minutes, and its drops with it (bigger drops when it is heaviest). Some bows are steady and dim instead.
    frame: function (s, c, simT) {
      var k = 1, row = 0;
      if (s.bow > 0) {
        if (c.rnd(77) < 0.3) { k = 0.4; row = -0.6; }
        else { var per = 600 + 1200 * c.rnd(78), lf = Math.pow(0.5 + 0.5 * Math.sin(6.2832 * (simT / per + c.rnd(79))), 1.5); k = 0.15 + 0.85 * lf; row = 1.4 * (lf - 0.5); }
      }
      return { uBow: s.bow * k, uBowV: (c.clamp(s.row + row, 0, 4) + 0.5) / 5 };
    },
    presets: [
    { id: 'rainbow', icon: '🌈', name: 'Showers and a rainbow', level: 'Low, growing tall', sun: 'el10', ov: { precipShare: 0.8, shuffle: 7 }, cam: { alt: 0.002, pitch: 26, toward: 'away' },
      text: 'Shower clouds after a front: dark towering heaps with ragged tops and rain curtains, and the sun behind you shining through a gap. Raindrops bend the light into a ring 42° around the point opposite the sun, red on the outside; a fainter second ring sits at 51° with the colours reversed. The dark rain cloud behind is what makes it show.',
      wx: GC.wx({ low: 0.4, code: 81, cape: 900, t: 12, td: 8, rh: 78, precip: 3, wind: { s: 7, d: 260 }, w850: { s: 12, d: 255 } }) },
    { id: 'rainbow-high', icon: '🌈', name: 'A tall rainbow, low sun', level: 'Low, growing tall', sun: 'el6', ov: { precipShare: 0.8, shuffle: 7 }, cam: { alt: 0.002, pitch: 24, toward: 'away' },
      text: 'Sun only 6° up, so the ring rises almost to its full height: its top stands 36° above the horizon opposite the sun, and nearly a half circle shows. This is why the best bows come in the early morning or the last hour of daylight.',
      wx: GC.wx({ low: 0.4, code: 81, cape: 900, t: 12, td: 8, rh: 78, precip: 3, wind: { s: 7, d: 260 }, w850: { s: 12, d: 255 } }) },
    { id: 'rainbow-low', icon: '🌈', name: 'A low rainbow, high sun', level: 'Low, growing tall', sun: 'el34', ov: { precipShare: 0.8, shuffle: 7 }, cam: { alt: 0.002, pitch: 6, toward: 'away' },
      text: 'Sun 34° up: the top of the ring is only 8° above the horizon, a short, low arc that is easy to miss. Above 42° the bow is entirely below the horizon (you can only see it from a hill or an aeroplane).',
      wx: GC.wx({ low: 0.4, code: 81, cape: 900, t: 12, td: 8, rh: 78, precip: 3, wind: { s: 7, d: 260 }, w850: { s: 12, d: 255 } }) },
    { id: 'rainbow-hill', icon: '⛰️', name: 'A rainbow from a hilltop', level: 'Low, growing tall', sun: 'el10', ov: { precipShare: 0.8, shuffle: 7 }, cam: { alt: 0.35, pitch: -4, toward: 'away' },
      text: 'From a hill the ground no longer cuts the ring at the horizon: the bow keeps curving down below it, over the land where the rain falls. (From an aeroplane the whole circle closes around the plane\'s shadow; that is not drawn yet.)',
      wx: GC.wx({ low: 0.4, code: 81, cape: 900, t: 12, td: 8, rh: 78, precip: 3, wind: { s: 7, d: 260 }, w850: { s: 12, d: 255 } }) },
    { id: 'shower-sunward', icon: '🌦️', name: 'Shower lit from behind', level: 'Low, growing tall', sun: 'el12', ov: { precipShare: 0.8 }, cam: { alt: 0.002, pitch: 10, toward: 'sun', turn: 40 },
      text: 'Looking toward the sun, the bow is behind you and out of sight. Rain lit from behind glows: drops send most of their light forward, so the shafts near the sun are bright against the dark cloud. The view is turned 40° from the sun so the glare does not wash it out.',
      wx: GC.wx({ low: 0.4, code: 81, cape: 900, t: 12, td: 8, rh: 78, precip: 3, wind: { s: 7, d: 260 }, w850: { s: 12, d: 255 } }) }
    ]
  });
})();
