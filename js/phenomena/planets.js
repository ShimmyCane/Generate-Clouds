/* Generate Clouds — the planets (research/night-sky/01 planets.md).
   Mercury, Venus, Mars, Jupiter and Saturn as points of light in the night sky, at their true places for the page's date and place
   (js/planets.js, GC.Planets). Brightness from each magnitude (flux 10^(-0.4 m), on the same scale as the stars' peak), one colour per planet,
   no twinkle: a planet is a steady point. Drawn only at night (uNight) and above the horizon; the clouds are drawn in front of them, as for stars.
   FITTED LOOKS, NOT MEASUREMENTS: the colours (by eye), the flux constant PLANET_K (calibrated to the star picture's peak), the point's size,
   and Mars, clamped to MARS_MIN_MAG because its computed magnitude is unverified (about 0.8 too bright near opposition, research note 01). */
(function () {
  'use strict';
  var GC = window.GC = window.GC || {};
  var clamp = GC.clamp;
  var PLANET_K = 1.58;        // flux of a magnitude 0 planet, page units: a magnitude 1 planet peaks where a magnitude 1 star does (0.7 x 0.9 in js/shader.js)
  var MARS_MIN_MAG = -2.0;    // look choice: Mars is drawn no brighter than this. Its computed magnitude is about 0.8 too bright near opposition (unverified).
  var INFO = {
    mercury: { name: 'Mercury', tint: [0.86, 0.82, 0.74] },   // grey-buff
    venus:   { name: 'Venus',   tint: [1.00, 0.98, 0.88] },   // white, a little yellow
    mars:    { name: 'Mars',    tint: [1.00, 0.60, 0.40] },   // orange-red (dust)
    jupiter: { name: 'Jupiter', tint: [1.00, 0.94, 0.82] },   // cream
    saturn:  { name: 'Saturn',  tint: [1.00, 0.91, 0.68] }    // pale gold
  };

  function sstep(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  // A unit direction in the shader's frame: x east, y up, z south (as js/stars.js).
  function dirOf(alt, az) { var a = GC.rad(alt), z = GC.rad(az); return [Math.sin(z) * Math.cos(a), Math.sin(a), -Math.cos(z) * Math.cos(a)]; }
  // The magnitude used for the picture (Mars clamped).
  function shownMag(name, mag) { return name === 'mars' ? Math.max(mag, MARS_MIN_MAG) : mag; }

  GC.Phenomena.register({
    id: 'planets', name: 'The planets',
    uniforms: { uPlanetDir: 'vec3[5]', uPlanetFlux: 'float[5]', uPlanetTint: 'vec3[5]' },
    // uPlanetDir: the planet's direction (shader frame); uPlanetFlux: its peak brightness (0 when below the horizon); uPlanetTint: its colour.
    glsl: {
      sky: `
  if (tG <= 0.0 && uNight > 0.0) {                                    // the planets: steady points, no twinkle, drawn behind the clouds
    float sg = max(0.9 * uPix, 0.0007);                               // the blur of a point: about a pixel, never sharper than 0.04 degree
    for (int i = 0; i < 5; i++) {
      float th = length(rd - uPlanetDir[i]);
      if (th < 4.0 * sg) bg += trans * uPlanetTint[i] * (uPlanetFlux[i] * uNight * exp(-th * th / (2.0 * sg * sg)));
    }
  }`
    },

    prepare: function (c) {
      var sunDown = c.sp.el < -4, out = [];
      if (!sunDown) return { any: false };
      var list = GC.Planets.list(c.ms, c.place.lat, c.place.lon);
      list.forEach(function (p) {
        if (p.alt <= 0) return;
        var info = INFO[p.name], mag = shownMag(p.name, p.mag), clamped = mag !== p.mag;
        var line = info.name + ', magnitude ' + mag.toFixed(1) + (clamped ? ' (shown no brighter than ' + MARS_MIN_MAG.toFixed(1) + ')' : '') +
          ', ' + Math.round(p.alt) + '° up toward ' + GC.compass(p.az) + '. A steady point, no twinkle; cloud in front hides it.';
        c.R.push({ icon: '🪐', head: info.name, text: line });
        out.push(p.name);
      });
      var below = list.filter(function (p) { return p.alt <= 0; }).map(function (p) { return INFO[p.name].name; });
      if (out.length) c.R.push({ icon: '🔭', head: 'About the planets', text: 'What this is not: the planets are points, not discs; no phases, rings or moons are drawn. ' +
        'Their places come from simple orbits without the large perturbation terms (estimated: arcminutes for the inner planets, a fraction of a degree for Jupiter and Saturn; not checked against JPL here). ' +
        'Brightness follows the standard magnitude formulas on the stars\' scale; at night exposure the brightest planets go to white, as the brightest stars do. Colours are chosen by eye. ' +
        'Mars is drawn no brighter than magnitude ' + MARS_MIN_MAG.toFixed(1) + ': its computed magnitude is about 0.8 too bright near opposition, a look choice until it is checked. ' +
        (below.length ? 'Below the horizon now: ' + below.join(', ') + '.' : '') });
      return { any: out.length > 0 };
    },

    frame: function (st, c) {
      var list = GC.Planets.list(c.frameMs, c.place.lat, c.place.lon);
      var dirs = [], flux = [], tint = [];
      list.forEach(function (p) {
        var d = dirOf(p.alt, p.az), mag = shownMag(p.name, p.mag);
        var f = p.alt > 0 ? PLANET_K * Math.pow(10, -0.4 * mag) * sstep(0, 3, p.alt) : 0;   // soft rise over the first 3 degrees
        dirs.push(d[0], d[1], d[2]); flux.push(f); tint.push(INFO[p.name].tint[0], INFO[p.name].tint[1], INFO[p.name].tint[2]);
      });
      return { uPlanetDir: dirs, uPlanetFlux: flux, uPlanetTint: tint };
    },

    presets: [
      { id: 'planets-night', icon: '🪐', name: 'Planets over a dark sky', level: 'Clear', sun: 'el-18',
        ov: { shuffle: 2 }, cam: { alt: 0.002, pitch: 40, toward: 'planet', planet: 'saturn', below: 15, fov: 80 },
        text: 'Saturn, a steady pale-gold point high in the south, with the stars around it. Here the Moon is new and below the horizon, so the sky is as dark as the page draws it. Venus, Jupiter and Mars are below the horizon for this place and date; the planets are computed for the real date and place, and a planet is drawn only when it is above the horizon. Cloud would hide them.',
        wx: GC.wx({ low: 0.04, code: 0, rh: 40, cape: 0 }) },
      { id: 'planets-pair', icon: '🔭', name: 'Mars and Jupiter close together', level: 'Clear, low in the sky', sun: 'el-18',
        ov: { shuffle: 2 }, cam: { alt: 0.002, pitch: 10, toward: 'planet', planet: 'jupiter', fov: 80 },
        text: 'Two planets seen close together: Mars, orange, and Jupiter, cream, a few degrees apart and low in the sky. Such close pairs come a few times a decade; the picture shows the pair on the date the page is set to. Low planets are dimmed by the air and hidden by a lower cloud.',
        wx: GC.wx({ low: 0.04, code: 0, rh: 40, cape: 0 }) }
    ]
  });
})();
