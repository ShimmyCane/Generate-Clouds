/* The Moon and moonlight (research/moon/).
   Where the Moon is, how much of it is lit and how bright, come from js/moon.js (GC.Moon) and are computed from date, time and place alone: no weather feed is needed.
   What the weather decides is how it looks: clouds lit from the side, a 22 degree halo in a thin ice veil, a glow in haze, stars washed out.
   The core files only carry what a second light needs, each a few commented lines:
   - js/skymodel.js: the light that reaches each layer (sun0, sun1, sunC, ambient) is the Sun's, or the Moon's once the Sun is below -5 degrees (weight wm), and ctx.moon passes the Moon to this file;
   - js/shader.js: skyL() is sky() for any light; main() runs it with the Moon's light (and skips the Sun's call below -8 degrees); the stars are dimmed;
     clouds, ground, water and the rain veil are lit from uKeyDir (the Sun by day: the same picture; the Moon at night) instead of uSunDir; cirrus() adds moonHalo().
   This file: the disc (phase from the true Sun direction on a shaded sphere, rough dark plains, earthshine), the halo, the uniforms, the reading lines and the four Atlas scenes.
   Moonlight is drawn with two display gains (GC.Moon.GAIN_SKY for the sky, GAIN_CLOUD for the clouds and ground): FITTED LOOKS, NOT PHYSICS (see js/moon.js). */
(function () {
  'use strict';
  var GC = window.GC = window.GC || {};
  var Moon = GC.Moon;

  // After exposure the lit disc is held near this linear value: at night exposure (up to 110) the real disc radiance would burn out to a white blot with no dark plains.
  var DISC_SHOWN = 0.9;
  var ICONS = ['🌑', '🌒', '🌓', '🌔', '🌕', '🌖', '🌗', '🌘'];
  function phaseName(a) {
    return a < 0.03 || a > 0.97 ? 'New Moon' : a < 0.22 ? 'Waxing crescent' : a < 0.28 ? 'First quarter' : a < 0.47 ? 'Waxing gibbous' : a < 0.53 ? 'Full Moon' : a < 0.72 ? 'Waning gibbous' : a < 0.78 ? 'Last quarter' : 'Waning crescent';
  }
  var sstep = GC.smooth;                                      // smoothstep from js/core.js
  function fmtIn(ms) { var m = Math.round(ms / 60000); return m < 90 ? m + ' minutes' : (m / 60).toFixed(1) + ' hours'; }
  function sig2(x) { var e = Math.pow(10, Math.floor(Math.log(x) / Math.LN10) - 1); return Math.round(x / e) * e; }

  // Preset search: the Moon depends on the real date. p.moon = { age, hoursAfter, minEl }: from today on, the day (within 30) whose chosen sun-moment (plus hoursAfter hours)
  // has a Moon of the age nearest p.moon.age (cyclic) and at least minEl degrees up. Returns the moment (ms), or null.
  Moon.findPreset = function (p, kind, dayStart, lat, lon) {
    var best = null, bestD = 9, bestAny = null, bestAnyD = 9;
    for (var i = 0; i < 30; i++) {
      var d0 = dayStart + i * 86400000, t = GC.Sun.find(kind, d0, lat, lon);
      if (t == null) continue;
      t += (p.moon.hoursAfter || 0) * 3600000;
      var m = Moon.pos(t, lat, lon), dist = Math.abs(((m.phase - p.moon.age + 0.5) % 1 + 1) % 1 - 0.5);
      if (dist < bestAnyD) { bestAnyD = dist; bestAny = t; }
      if ((p.moon.minEl == null || m.el >= p.moon.minEl) && dist < bestD) { bestD = dist; best = t; }
    }
    return best != null ? best : bestAny;
  };

  GC.Phenomena.register({
    id: 'moon', name: 'The Moon and moonlight',
    uniforms: { uMoon: 'vec4', uMoonE: 'vec4', uMoonDir: 'vec3', uMoonUp: 'vec3', uMoonRight: 'vec3', uMoonCol: 'vec3', uMoonMS: 'vec3', uKeyDir: 'vec3', uMoonSun: 'vec3' },
    // uMoon: x disc radiance of a lit pixel (0: no disc), y cos(4 x radius) (the area the disc code looks at), z radius (rad), w the Moon's share of the sky light (0 by day)
    // uMoonE: x earthshine radiance, y the Moon's axis angle on the disc (rad), z star-light lost to moonlight (magnitudes), w halo / veil strength 0..1
    // uMoonDir, uMoonUp (towards the zenith), uMoonRight (the observer's right): the disc's frame. uMoonCol: the Moon's light in sun units (22 x irr x GAIN_SKY x tint). uMoonMS: Atmo.ms for the Moon's height.
    // uKeyDir: the direction that lights clouds, ground, water: the Sun by day, the Moon at night, a mean of the two between.
    glsl: {
      funcs: `
float mareBlob(vec2 p, vec2 c, vec2 r) { return 1.0 - smoothstep(0.15, 1.0, length((p - c) / (r * 1.2))); }
// The Moon's dark plains as soft ellipses (a rough pattern, not a map): p in the Moon's own frame, north up, east right, -1..1 across the disc.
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
  m *= 0.7 + 0.3 * noise(vec3(p * 6.0, 3.0));
  float hl = 0.06 * (noise(vec3(p * 3.0, 9.0)) - 0.5) + 0.04 * (noise(vec3(p * 14.0, 5.0)) - 0.5);    // mottling of the bright highlands
  float ty = 1.0 - smoothstep(0.0, 1.0, length((p - vec2(-0.14, -0.68)) / vec2(0.05)));    // Tycho, a bright spot
  return 1.0 - 0.45 * m + 0.25 * ty + hl;
}
// The 22 degree halo of the Moon in a thin veil of ice crystals. Returns (light to add, factor for the veil's own glare): cirrus() applies the veil's opacity afterwards,
// so a thin or broken veil gives a faint or broken ring. The crystals send no light inside 21.8 degrees, so the glare there is dimmed; the ring itself has a sharp inner edge
// (red) and fades outwards over about 2 degrees (blue). 0.8 and 0.5 are fitted looks. uMoonE.w is 0 unless the cover allows a halo (then this returns (0, 0, 0, 1)).
vec4 moonHalo(vec3 rd) {
  if (uMoonE.w <= 0.0) return vec4(0.0, 0.0, 0.0, 1.0);
  float th = acos(clamp(dot(rd, uMoonDir), -1.0, 1.0));
  float inside = smoothstep(0.05, 0.12, th) * (1.0 - smoothstep(0.372, 0.3815, th));
  float glare = 1.0 - 0.2 * uMoonE.w * inside;          // 0.2: at 0.5 the inside read as a hard grey disc (0.9.8 review)
  if (th < 0.36 || th > 0.47) return vec4(0.0, 0.0, 0.0, glare);
  float ring = smoothstep(0.3795, 0.3815, th) * exp(-max(th - 0.3815, 0.0) / 0.03);
  vec3 hc = mix(vec3(1.0, 0.62, 0.52), vec3(0.62, 0.78, 1.0), clamp((th - 0.3795) / 0.05, 0.0, 1.0));
  return vec4(uSunC * 0.8 * uMoonE.w * ring * hc, glare);
}`,
      sky: `
  if (tG <= 0.0 && uMoon.x > 0.0) {                                   // the Moon's disc (hidden by the ground; clouds drawn later cover it)
    float cmn = dot(rd, uMoonDir);
    if (cmn > uMoon.y) {
      float R = uMoon.z;
      vec3 dd = rd - uMoonDir * cmn;
      vec2 xy = vec2(dot(dd, uMoonRight), dot(dd, uMoonUp)) / sin(R);   // -1..1 across the disc
      float rr = length(xy);
      float soft = 1.0 + 8.0 * uMoonE.w;                                // a veil of ice cloud blurs the edge
      float px = max(1.5 * uPix / R, 0.02) * soft;
      float edge = 1.0 - smoothstep(1.0 - px, 1.0 + px, rr);
      if (edge > 0.0) {
        float z = sqrt(max(1.0 - rr * rr, 0.0));
        vec3 n = xy.x * uMoonRight + xy.y * uMoonUp - z * uMoonDir;      // the surface turned towards us
        float mu0 = max(dot(n, uMoonSun), 0.0);                           // lit by the true Sun: the phase and the crescent's tilt come out of this
        float shape = 2.0 * mu0 / (mu0 + z + 0.001);                     // Lommel-Seeliger: flat at full phase, no limb darkening
        float ca = cos(uMoonE.y); float sa = sin(uMoonE.y);
        vec2 pm = vec2(ca * xy.x - sa * xy.y, sa * xy.x + ca * xy.y);    // the Moon's own frame, north up
        float alb = moonAlbedo(pm);
        vec3 disc = uMoon.x * shape * alb * vec3(1.06, 1.0, 0.88)
                  + uMoonE.x * alb * vec3(0.80, 0.92, 1.0) * (1.0 - smoothstep(0.0, 0.25, mu0));      // earthshine on the dark side
        disc /= soft * soft;                                             // the veil spreads the light
        bg += trans * disc * edge * clamp(1.0 - 0.5 * uMoonE.w, 0.0, 1.0);        // added to the sky: the air in front still scatters its own light over the disc
      }
    }
  }`
    },

    prepare: function (c) {
      var mn = Moon.pos(c.ms, c.place.lat, c.place.lon), el = mn.el, sunDown = c.sp.el < -4;
      var up = el > -0.83;
      var note = 'What this is not: the Moon\'s dark plains are a rough pattern, not a map of craters; the phase, tilt, size, distance and brightness are computed. Moonlight is drawn with display gains (sky about ' + Moon.GAIN_SKY + ', clouds about ' + Moon.GAIN_CLOUD + '; the way a long exposure does), fitted looks and not physics, because a Moon at its real brightness is invisible next to the page\'s night. The clouds it lights come out warm, not silver. The moon illusion (a big Moon at the horizon) is not drawn: the Moon is its true size. Halo and glow are drawn from rules, not from measured ice. Eclipses, libration, a corona and moon dogs are not drawn.';
      if (!up && !sunDown) return { mn: mn };
      var ev = Moon.events(c.ms - 3 * 3600000, c.place.lat, c.place.lon), text, now = c.ms;
      var dist = Math.round(mn.distKm / 1000) * 1000, disc = (mn.radius * 2 * 180 / Math.PI).toFixed(2);
      var irr = '1/' + sig2(1 / mn.irr).toLocaleString('en-US');
      if (up) {
        text = phaseName(mn.phase) + ', ' + Math.round(mn.illum * 100) + '% lit, ' + Math.round(el) + '° up toward ' + GC.compass(mn.az) + '. ' +
          (ev.set != null && ev.set > now ? 'Sets in ' + fmtIn(ev.set - now) + '. ' : '') + 'Distance ' + dist.toLocaleString('en-US') + ' km, disc ' + disc + '° across. Moonlight is about ' + irr + ' of full sunlight at this phase and distance.';
      } else {
        text = phaseName(mn.phase) + ', ' + Math.round(mn.illum * 100) + '% lit, below the horizon' + (ev.rise != null && ev.rise > now ? ' (rises in ' + fmtIn(ev.rise - now) + ')' : '') + '. No moonlight now: the sky is as dark as the page draws it.';
      }
      c.R.push({ icon: ICONS[Math.round(mn.phase * 8) % 8], head: 'Moon', text: text });
      if (up && c.covHigh > 0.3) {
        var ok = c.highKey === 'cirrostratus' || c.highKey === 'cirrus', clear = Math.max(c.covLow, c.covMid) < 0.3;
        c.R.push({ icon: '⭕', head: 'Moon halo', text: (ok && el > 3 && clear ? '✅ ' : '❌ ') +
          (ok && el > 3 && clear ? 'high cloud ' + c.pct(c.covHigh) + ' as ' + c.highKey + ', ice crystals: a 22° ring is drawn (the ring is 44° across, darker inside, faint red on the inner edge).'
            : 'no ring: ' + (!ok ? 'the high cloud is not a thin ice veil' : el <= 3 ? 'the Moon is lower than 3°' : 'lower cloud is in front')) +
          ' ❔ Whether the crystals really are columns, and how even the veil is, the data cannot say: the ring is a guess from cloud cover alone.' });
      }
      var loss = up ? Moon.starLoss(mn) : 0;
      if (loss > 0.3) c.R.push({ icon: '✨', head: 'Stars', text: 'Moonlight hides faint stars: with this Moon the faintest stars seen are about ' + loss.toFixed(1) + ' magnitudes brighter than in a dark sky.' });
      c.R.push({ icon: '🌙', head: 'About the Moon', text: note });
      return { mn: mn };
    },

    frame: function (st, c) {
      var m = c.moon, mn = m.mn, k = Moon.GAIN_SKY * mn.irr, el = mn.el;
      // disc radiance of a lit pixel: the calibrated value, held below DISC_SHOWN after exposure so the dark plains stay readable at night exposure
      var d0 = Moon.DISC * mn.bright, d = el > -1.5 ? Math.min(d0, DISC_SHOWN / m.exposure) : 0, f = d0 > 0 ? d / d0 : 0;
      var ch = m.ch, gate = (c.highKey === 'cirrostratus' ? 1 : c.highKey === 'cirrus' ? 0.5 : 0) * Math.min(1, Math.max(0, (ch - 0.4) / 0.4)) * (1 - Math.max(m.cl, m.cm)) *
        sstep(3, 6, el) * sstep(0.5, 0.8, m.wm);                 // the Sun's halo is not drawn: the Moon's only, at night
      var loss = Moon.starLoss(mn);
      return {
        uMoon: [d, Math.cos(4 * mn.radius), mn.radius, m.wm],
        uMoonE: [Moon.EARTHSHINE * Moon.DISC * (1 - mn.illum) * f, mn.axisAngle * Math.PI / 180, loss, gate],
        uMoonDir: mn.dir, uMoonUp: mn.up, uMoonRight: mn.right,
        uMoonCol: [22 * k * Moon.TINT[0], 22 * k * Moon.TINT[1], 22 * k * Moon.TINT[2]],
        uMoonMS: GC.Atmo.ms(mn.dir),
        uKeyDir: m.keyDir,
        uMoonSun: m.trueSun
      };
    },

    presets: [
      { id: 'moon-full', icon: '🌕', name: 'Full Moon over broken cloud', level: 'Low and mid', sun: 'el-8',
        moon: { age: 0.5, hoursAfter: 3, minEl: 25 }, ov: { shuffle: 5 }, cam: { alt: 0.002, pitch: 30, toward: 'moon', below: 6, fov: 20 },
        text: 'A full Moon rises as the Sun sets and climbs all night. Its light is about 1/400,000 of sunlight, yet it throws a blue-grey glow on the sky and lights the cloud edges silver where they face it. The Moon is the same size here as at the horizon; the big Moon over the rooftops is an illusion of the eye. The Moon depends on the real date: this scene picks the next full Moon.',
        wx: GC.wx({ low: 0.42, mid: 0.18, code: 2, cape: 80, rh: 58, wind: { s: 5, d: 70 } }) },
      { id: 'moon-crescent', icon: '🌒', name: 'Crescent Moon after sunset', level: 'Mid', sun: 'el-6',
        moon: { age: 0.12, minEl: 12 }, ov: { shuffle: 3 }, cam: { alt: 0.002, pitch: 20, toward: 'moon', below: 5, fov: 16 },
        text: 'Two or three days after the new Moon, half an hour after sunset: a thin lit edge facing the Sun, which has just set, and a faint grey glow on the rest of the disc. That is earthshine, sunlight bounced off the Earth. In the tropics the crescent lies on its back like a bowl; at high latitudes it stands more upright. The Moon depends on the real date: this scene picks the next young Moon.',
        wx: GC.wx({ mid: 0.2, code: 1, rh: 50, cape: 20 }) },
      { id: 'moon-halo', icon: '⭕', name: 'Moon behind a thin veil, with a halo', level: 'High', sun: 'el-8',
        moon: { age: 0.5, hoursAfter: 3, minEl: 25 }, ov: { shuffle: 2 }, cam: { alt: 0.002, pitch: 36, toward: 'moon', below: 8, fov: 80 },
        text: 'Cirrostratus: a thin sheet of ice crystals high up. Six-sided crystals bend moonlight by at least 22°, so a ring 44° across appears, sharp and darker inside, faintly red on the inner edge. It often comes before a warm front; the rain follows in a day or so, but not always. The ring is drawn from cloud cover alone. The Moon depends on the real date: this scene picks the next full Moon.',
        wx: GC.wx({ high: 0.92, code: 3, rh: 72, cape: 0, w300: { s: 22, d: 270 } }) },
      { id: 'moon-new-stars', icon: '🌑', name: 'New Moon and the stars', level: 'Clear', sun: 'el-18',
        moon: { age: 0.0 }, ov: { shuffle: 4 }, cam: { alt: 0.002, pitch: 50, fov: 90 },
        text: 'With the Moon near the Sun it is up only in daytime, so the sky is as dark as it gets and the faintest stars show (turn on Figures in ⚙️ for the constellations). A full Moon would hide all but the brightest. The Moon depends on the real date: this scene picks the next new Moon.',
        wx: GC.wx({ low: 0.08, code: 0, rh: 45, cape: 0 }) }
    ]
  });
})();
