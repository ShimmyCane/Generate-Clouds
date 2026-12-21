/* Generate Clouds — the Milky Way (research/night-sky/02 milky way.md).
   The band of the night sky: js/milkyway.js (GC.MilkyWay) gives its brightness in each direction from RA and Dec; this file puts it on the sky.
   The view direction is turned into equatorial coordinates per frame (GC.MilkyWay.localToEq, for the place and the moment), so the band turns with the sky.
   Dimmed by light pollution (GC.settings.lightPol: 0 for a dark site, 1 for a bright city; default 0.2, rural) and by moonlight
   (the share of the sky's brightness that the Moon gives, from GC.Moon.starLoss). Drawn at night only (uNight), behind the clouds.
   FITTED LOOK: the surface-brightness numbers are from memory and approximate (research note 02); MW_GAIN is set by eye against the stars. */
(function () {
  'use strict';
  var GC = window.GC = window.GC || {};
  var clamp = GC.clamp;
  var MW_GAIN = 0.0025;        // the band's peak (page units, before exposure) at a dark site with no Moon: a clear glow, not a second Moon
  var COLOUR = [1.0, 0.95, 0.86];

  GC.Phenomena.register({
    id: 'milkyway', name: 'The Milky Way',
    uniforms: { uMWEq: 'vec3[3]', uMWK: 'float', uMWTint: 'vec3' },
    // uMWEq: the page's east, up and south axes as equatorial vectors (columns of the view-to-sky matrix); uMWK: the band's strength after light
    // pollution and moonlight; uMWTint: the colour.
    glsl: {
      funcs: GC.MilkyWay.GLSL,      // float mwSurface(vec2 radec): the band's brightness, 0..1
      sky: `
  if (tG <= 0.0 && uNight > 0.0) {                                    // the band: on the sky only; the clouds drawn after it cover it
    vec3 eq = uMWEq[0] * rd.x + uMWEq[1] * rd.y + uMWEq[2] * rd.z;    // the view direction, equatorial
    bg += trans * uMWTint * (uMWK * uNight * mwSurface(vec2(atan(eq.y, eq.x), asin(clamp(eq.z, -1.0, 1.0)))));
  }`
    },

    prepare: function (c) {
      if (c.sp.el >= -4) return { any: false };
      c.R.push({ icon: '🌌', head: 'Milky Way', text: 'The band of stars in the galaxy\'s plane, drawn from a fitted model of its shape and brightness. ' +
        'Dimmed by light from towns (set in ⚙️ Settings: rural, suburb or town) and by moonlight; hidden by cloud. ' +
        'What this is not: a photograph of the band. Its brightness numbers are approximate, from memory of the galaxy\'s structure, and the dust lanes are placed by eye.' });
      return { any: true };
    },

    frame: function (st, c) {
      var basis = GC.MilkyWay.localToEq(c.place.lat, c.place.lon, c.frameMs);
      var lp = +GC.settings.lightPol;
      if (!(lp >= 0 && lp <= 1)) lp = 0.2;
      var m = c.moon, moonFrac = m ? 1 - Math.pow(10, -0.4 * GC.Moon.starLoss(m.mn)) : 0;   // the share of the sky's light that is moonlight, 0..1
      var k = MW_GAIN * (1 - 0.9 * clamp(lp, 0, 1)) * (1 - 0.6 * moonFrac);     // 0.9 and 0.6: fitted (research note 02)
      return { uMWEq: basis[0].concat(basis[1], basis[2]), uMWK: k, uMWTint: COLOUR };
    },

    presets: [
      { id: 'milkyway-dark', icon: '🌌', name: 'The Milky Way over a dark sky', level: 'Clear', sun: 'el-18',
        ov: { shuffle: 3 }, cam: { alt: 0.002, pitch: 45, toward: 'sky', ra: 10.0, dec: 55, fov: 90 },
        text: 'The band of the galaxy runs across the sky: a soft, even glow with a darker lane through it. Its brightness is a fitted look, not a photograph; the Setting "Light from towns" dims it toward a town sky. Cloud hides it, and the Moon washes it out if it is up.',
        wx: GC.wx({ low: 0.03, code: 0, rh: 35, cape: 0 }) }
    ]
  });
})();
