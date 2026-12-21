/* Aerosol sunsets: smoke, dust and haze around the sun at the horizon (research/aerosol-sunset/).
   The picture comes out of the existing air model (js/sun.js and js/shader.js, the haze term uHaze): this file adds no shader piece and changes no shared constant, so daytime skies stay as they were.
   What it adds: a reading line that says what the weather data allows and what this model does not do, and four Atlas scenes at low sun with different aerosol.
   The model's aerosol is grey apart from a rough haze tint keyed to PM2.5 and dust, and its magnitude is a few percent of the stated optical depth; the reading says so. */
(function () {
  'use strict';
  var GC = window.GC = window.GC || {};

  function mk(ok, text) { return (ok ? '✅ ' : '❌ ') + text; }

  GC.Phenomena.register({
    id: 'aerosol-sunset', name: 'Aerosol sunsets',
    prepare: function (c) {
      var el = c.sp.el, er = Math.round(el * 10) / 10, aod = c.wx.aod, pm = c.wx.pm25, dust = c.wx.dust;
      if (el > 8 || el < -6 || c.hz < 2) return {};
      var what = aod != null ? 'aerosol optical depth ' + aod.toFixed(2)
        : pm != null ? 'PM2.5 ' + Math.round(pm) + ' µg/m³'
        : 'no aerosol or PM2.5 reading, haze from visibility';
      if (dust != null && dust > 20) what += ', dust ' + Math.round(dust) + ' µg/m³';
      var sun = er >= 0 ? 'up' : 'down';
      var text = [
        'Data: ' + what + ', haze ' + c.hz.toFixed(1) + '× a clean sky. The sun is ' + Math.abs(er) + '° ' + sun + '.',
        mk(true, er >= 0 ? 'The sun\'s side glows wider and brighter, and the haze dims the sun.' : 'The glow on the sun\'s side is wider and brighter, and the haze dims the last sunlight.'),
        mk(false, 'The haze is grey in this model: it does not redden the sun or the glow more at long wavelengths (smoke reddens far more than dust or sea salt), so a smoke sunset comes out warm grey, not deep red.'),
        mk(false, 'The haze magnitude is only 4 to 7 percent of the stated optical depth (research/aerosol-sunset/03), so the effect is weaker than a real smoke event.'),
        'What this is not: no fire or plume location, no volcanic or stratospheric layer (not in the data, so Made-up), no altitude of the aerosol layer (the data does not give it), and no aerosol colour beyond a rough haze tint keyed to PM2.5 and dust. The aerosol type is only guessed from the data.'
      ].join(' ');
      c.R.push({ icon: '🌇', head: er < 0 ? 'Aerosol sunset: sun below the horizon' : 'Aerosol sunset: low sun in haze', text: text });
      return {};
    },
    presets: [
    { id: 'smoke-sunset', icon: '🌇', name: 'Smoke sunset', level: 'Smoke haze, sun on the horizon', sun: 'el1', ov: { shuffle: 4, haze: 6 }, cam: { alt: 0.002, pitch: 4, toward: 'sun' },
      text: 'A smoke-laden sky at sunset: the sun is dimmed near the horizon and the glow spreads wide. The model does not redden the sun itself, and its tint is faint, so the glow is warm grey, not the deep red of a real smoke sunset.',
      wx: GC.wx({ low: 0.2, mid: 0, high: 0.2, code: 2, rh: 60, cape: 0, aod: 0.5, pm25: 40 }) },
    { id: 'clean-sunset-control', icon: '🌇', name: 'Clean sunset (control)', level: 'Clear air, sun on the horizon', sun: 'el1', ov: { shuffle: 4 }, cam: { alt: 0.002, pitch: 4, toward: 'sun' },
      text: 'The same low sun in clean air, for comparison with the smoke scene: a small glow, a clear disc, no haze tint.',
      wx: GC.wx({ low: 0.2, mid: 0, high: 0.2, code: 1, rh: 40, cape: 0, aod: 0.06, pm25: 5 }) },
    { id: 'dust-sun-in-front', icon: '🌅', name: 'Dust sun in front', level: 'Dust haze, sun ahead', sun: 'el0', ov: { shuffle: 6, haze: 4 }, cam: { alt: 0.002, pitch: 2, toward: 'sun' },
      text: 'Dust widens the glow and dims the sun, looking straight at it. Dust haze has less reddening than smoke in the real air; this model shows the same grey haze with a warmer tint.',
      wx: GC.wx({ low: 0.1, mid: 0.1, high: 0.3, code: 2, rh: 30, cape: 0, aod: 0.4, pm25: 35, dust: 120 }) },
    { id: 'smoke-antisolar', icon: '🌌', name: 'Smoke glow away from the sun', level: 'Smoke haze, after sunset', sun: 'el-2', ov: { shuffle: 8, haze: 6 }, cam: { alt: 0.002, pitch: 10, toward: 'away' },
      text: 'Two to three degrees after sunset, looking away from the sun: the smoke scatters the last sunlight back into the sky above the shadow of the Earth. The band is brighter and greyer than the clean case.',
      wx: GC.wx({ low: 0.2, mid: 0, high: 0.2, code: 2, rh: 60, cape: 0, aod: 0.5, pm25: 40 }) }
    ]
  });
})();
