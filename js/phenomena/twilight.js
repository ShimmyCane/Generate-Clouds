/* Twilight colours: the Earth's shadow, the Belt of Venus, clouds lit late (research/twilight/).
   Most of this is a correction to the shared air model, so it lives in the core files, kept small and commented:
   - js/sun.js Atmo.sunR and js/shader.js uSunR: the sun's direction lifted by refraction (0.5 degrees at the horizon, none from +8), used for the sun-ray path and the shadow;
   - the shadow edge is narrow (the sun disc's penumbra, w = max(0.3, 0.0047 x distance to the terminator plane) km) instead of a 12 km ramp;
   - Atmo.ms: the second-order fill table refitted below +8 degrees (it was far too bright inside the Earth's shadow).
   This file holds what is new and separable: the reading lines (what is visible now, with the checks and the 'What this is not' note) and the four Atlas scenes.
   It has no shader piece: the picture comes out of the corrected sky(). */
(function () {
  'use strict';
  var GC = window.GC = window.GC || {};

  // Height of the Earth's shadow edge above the antisolar horizon (degrees) by sun depression (degrees): half-contrast edge of the Monte Carlo (research/twilight/03), log-interpolated.
  var EDGE = [[0.5, 0.8], [1.5, 2.5], [3, 6], [4.5, 13]];
  function shadowTop(dep) {
    if (dep <= EDGE[0][0]) return EDGE[0][1] * dep / EDGE[0][0];
    for (var i = 1; i < EDGE.length; i++) if (dep <= EDGE[i][0]) {
      var a = EDGE[i - 1], b = EDGE[i], f = (dep - a[0]) / (b[0] - a[0]); return Math.exp(Math.log(a[1]) + (Math.log(b[1]) - Math.log(a[1])) * f);
    }
    return 25;
  }

  GC.Phenomena.register({
    id: 'twilight', name: 'Twilight colours',
    prepare: function (c) {
      var el = c.sp.el, dep = -el, mk = function (ok, yes, no) { return (ok ? '✅ ' : '❌ ') + (ok ? yes : no); };
      var note = 'What this is not: no volcanic or stratospheric aerosol (it is not in the weather data, so no second purple light), no moonlight, no ground light or city glow, no airglow. The reference uses a black ground and a standard ozone layer, so the colours are a physical estimate, not a photograph. Refraction is a constant lift of the sun for the shadow and the light path; the sun disc is not flattened.';
      var head, text;
      if (el > 8) return { dep: dep };
      if (el > 0) {
        head = 'Low sun: no Earth shadow yet';
        text = 'The sun is ' + Math.round(el * 10) / 10 + '° up. The sky is brightest and reddest near the sun, bluest overhead; the Earth\'s shadow has not started to rise on the opposite horizon. ' + note;
      } else if (el > -6) {
        var clear = c.covLow < 0.6, belt = el < -0.3;
        head = el > -1 ? 'Sunset: the shadow begins to rise' : 'Civil twilight: Earth\'s shadow and the Belt of Venus';
        text = [mk(belt && clear, 'Earth\'s shadow: the grey-blue band low on the side away from the sun is the shadow of the Earth on the air, about ' + Math.round(shadowTop(Math.max(dep, 0.5))) + '° high with the sun ' + (Math.round(dep * 10) / 10) + '° down (it rises about 3° for every degree the sun sinks)',
              !belt ? 'the sun is still at the horizon, the shadow is only starting' : 'low cloud (' + c.pct(c.covLow) + ') hides the horizon opposite the sun'),
          mk(belt && clear, 'Belt of Venus: the pink band above the shadow is sunlight reddened by its long path through the air and scattered back', 'no clear antisolar horizon, so no pink belt to see'),
          'Purple light: the blue overhead (ozone) mixed with the red glow near the sun.',
          'Cloud still in direct sun: low cloud (about 1.5 km) goes dark when the sun is 2° down, mid cloud (4 km) at 3°, high cloud (9 km) at 4°; the clouds nearest the sun\'s horizon stay lit longest, and they glow red because only the red light survives the slant path.',
          note].join(' ');
      } else if (el > -12) {
        head = 'Nautical twilight: the shadow fills the sky';
        text = 'Only a faint glow remains low on the sun\'s side; only the highest cloud (above about 12 km) can still be lit. ' + note;
      } else return { dep: dep };
      c.R.push({ icon: '🌆', head: head, text: text });
      return { dep: dep };
    },
    presets: [
    { id: 'belt-of-venus', icon: '🌆', name: 'Earth\'s shadow and the pink belt', level: 'Clear air, thin cirrus', sun: 'el-2', ov: { shuffle: 3 }, cam: { alt: 0.002, pitch: 9, toward: 'away' },
      text: 'Twenty minutes after sunset, looking away from the sun. The grey-blue band on the horizon is the shadow of the Earth; the pink band above it is the sun\'s reddened light scattered back. The edge climbs about 3 degrees for each degree the sun sinks.',
      wx: GC.wx({ low: 0, mid: 0, high: 0.2, code: 1, rh: 40, cape: 0, aod: 0.1 }) },
    { id: 'twilight-red-undersides', icon: '🌇', name: 'Clouds lit red after sunset', level: 'Mid and high', sun: 'el-2', ov: { shuffle: 5 }, cam: { alt: 0.002, pitch: 12, toward: 'sun' },
      text: 'The ground is in shadow but the cloud bases at 4 and 9 km still see the sun through the grazing air: they glow red and orange while the low horizon fades to violet. Lower cloud has gone dark already.',
      wx: GC.wx({ low: 0.15, mid: 0.5, high: 0.4, code: 2, rh: 55, frz: 3.4, cape: 0, aod: 0.08 }) },
    { id: 'afterglow-cirrus', icon: '🌌', name: 'Afterglow on high cirrus', level: 'High', sun: 'el-4', ov: { shuffle: 9 }, cam: { alt: 0.002, pitch: 24, toward: 'sun' },
      text: 'Four degrees below the horizon only cloud above about 10 km is still lit. Cirrus glows dull red against a deep blue sky. Anything lower is a dark silhouette.',
      wx: GC.wx({ low: 0.2, mid: 0, high: 0.6, code: 1, rh: 45, cape: 0, aod: 0.08 }) },
    { id: 'purple-light-haze', icon: '🌆', name: 'Purple light over a hazy horizon', level: 'Haze, broken low cloud', sun: 'el-1', ov: { shuffle: 2, haze: 2.4 }, cam: { alt: 0.002, pitch: 6, toward: 'sun' },
      text: 'Haze (smoke or dust) widens and reddens the glow on the sun\'s side and dims it; the blue overhead from the ozone layer and the red glow together read purple. Low broken cloud is already in shade. A modest change from the clean case: haze barely changes the twilight opposite the sun.',
      wx: GC.wx({ low: 0.3, mid: 0, high: 0.25, code: 2, rh: 70, cape: 0, aod: 0.35, pm25: 28 }) }
    ]
  });
})();
