/* Generate Clouds — clouds of one particular shape: a coastal wave cloud, a roll cloud, a shelf cloud, asperitas,
   mammatus, stacked lenticulars and billows (research/gherkin-rebuild/04). One of them at a time takes over a cloud
   layer: formD() below gives its shape, and everything else (light, air, drift of the camera, saving) is the same as
   for any other cloud.

   Only the coastal wave cloud is ever drawn by itself, by a rule on the weather and the ground (evening, the sea
   close by, humid, nearly still air, low cloud in the data). The others are placed by hand (Weather maker) or come
   from the Cloud atlas, and the reading panel says they are made up. No weather feed reports any of these shapes.
   All sizes are chosen from descriptions and judged by eye; none is measured from the place. */
(function () {
  'use strict';
  var GC = window.GC = window.GC || {};
  var P = GC.Phenomena;

  // n: the number the shader knows it by. base, top: km. dens: how thick, per km. dist: km from the place where it starts.
  // speed: m/s toward the place. near: km, where it stops. gloom 0..1: how much it darkens the light under it.
  var KINDS = {
    bank:       { n: 1, name: 'Coastal wave cloud', base: 0.2, top: 1.2, dens: 22, dist: 5, speed: 1.5, near: 1.0, gloom: 0 },
    roll:       { n: 2, name: 'Roll cloud', base: 0.2, top: 1.6, dens: 20, dist: 3.6, speed: 5, near: -6, gloom: 0 },
    shelf:      { n: 3, name: 'Shelf cloud', base: 0.2, top: 3.6, dens: 10, dist: 3.2, speed: 7, near: -3, gloom: 0.9 },
    asperitas:  { n: 4, name: 'Asperitas', base: 0.9, top: 2.2, dens: 7, dist: 0, speed: 0, near: 0, gloom: 0.55 },
    mammatus:   { n: 5, name: 'Mammatus', base: 1.6, top: 3.0, dens: 8, dist: 0, speed: 0, near: 0, gloom: 0.3 },
    lenticular: { n: 6, name: 'Stacked lenticulars', base: 3.0, top: 4.4, dens: 9, dist: 9, speed: 0, near: 9, gloom: 0 },
    billows:    { n: 7, name: 'Billows (Kelvin-Helmholtz)', base: 1.2, top: 1.9, dens: 30, dist: 6.0, speed: 1, near: 2, gloom: 0 }
  };
  var SAY = {
    bank: 'A low bank of sea cloud with a tall, curling front, like a wave about to break.',
    roll: 'A long low tube of cloud lying across the sky and turning as it comes: it forms where cooler air slides under warmer air.',
    shelf: 'The wedge at the front of a storm: cold air from the downpour lifts the warm air ahead of it.',
    asperitas: 'A dark base heaved into deep folds, like a rough sea seen from underneath.',
    mammatus: 'Pouches hanging under a cloud base, where heavy, cold air sinks into the clear air below.',
    lenticular: 'Smooth lenses that stand still while the wind blows through them, on the crest of a wave in the air.',
    billows: 'A row of small breaking waves, made where the wind changes sharply with height. They last a few minutes.'
  };

  var F = GC.Forms = { KINDS: KINDS, waiting: false };

  // ---- which shape, if any ----
  function groundReady(place) {
    var T = GC.Terrain;
    return !!(T && T.source === 'data' && T.key === place.lat.toFixed(2) + ',' + place.lon.toFixed(2));
  }
  // The one rule that draws a shape from the data: an evening by the sea with humid, nearly still air and low cloud.
  F.coastRule = function (c) {
    var wx = c.wx, ov = c.ov, sp = c.sp;
    if (ov.noForms || ov.lowType || ov.precip || ov.feature) return null;
    if (['low', 'mid', 'high', 'haze', 'windS', 'windD'].some(function (k) { return ov[k] != null; })) return null;    // weather set by hand: the rule reads data only
    var td = wx.td == null ? wx.t - (100 - wx.rh) / 5 : wx.td;
    var evening = sp.el > -5 && sp.el < 16 && sp.az > 180;
    var marine = wx.rh >= 72 && wx.t - td <= 7 && wx.wind.s <= 4.5 && c.covLow >= 0.35;
    var dry = !c.pKind && !c.storm && c.code !== 45 && c.code !== 48 && !(wx.cape >= 500);
    if (!evening || !marine || !dry) return null;
    if (!groundReady(c.place)) { F.waiting = true; return null; }
    var sea = GC.Terrain.bearing('water', 0, 0);
    if (!sea || sea.dist > 15) return null;
    return { kind: 'bank', az: sea.deg, sea: sea.dist };
  };
  // True when the ground has arrived since the rule had to wait for it, so the sky should be built again (js/app.js).
  F.needsRebuild = function () {
    if (!F.waiting || !GC.Terrain || GC.Terrain.source !== 'data') return false;
    F.waiting = false; return true;
  };

  // ---- the shader: the shape of each kind, in km ----
  var GLSL = [
    '#define HAS_FORMS 1',
    'float formD(vec3 p, float h, float top, int cheap) {',
    '  vec2 w = p.xz + uCamXZ;                         // km from the place',
    '  vec2 dir = uForm.yz; float kind = uForm.x, clk = uFormB.x, seed = uFormB.y;',
    '  float u = dot(w, dir) - uForm.w;                // km beyond the front, toward where it comes from',
    '  float v = dot(w, vec2(-dir.y, dir.x));          // km along the front',
    '  if (kind < 5.5) u += (noise(vec3(v * 0.22, seed, 0.5)) - 0.5) * 2.2 + (noise(vec3(v * 0.9, seed, 4.5)) - 0.5) * 0.5;   // no front is a ruled line',
    '  vec3 q = vec3(v, h * 1.6, u);',
    '  float n1 = noise(q * 2.3 + vec3(0.0, clk * 0.02, seed));',
    '  float n2 = cheap == 1 ? 0.5 : noise(q * 5.9 - vec3(clk * 0.03));',
    '  float n3 = cheap == 1 ? 0.5 : noise(q * 14.0 + vec3(seed));',
    '  float bil = abs(2.0 * n1 - 1.0) * 0.6 + abs(2.0 * n2 - 1.0) * 0.4;       // rounded bumps, 0..1',
    '  float d = 0.0;',
    '  if (kind < 1.5) {                               // coastal wave cloud: a sheet with a tall front that leans over',
    '    float cu = (u - 0.75) / 0.7, crest = exp(-cu * cu) * (0.7 + 0.6 * noise(vec3(v * 0.55, seed, 9.0)));',
    '    float lean = max(h - 0.55, 0.0) * 1.6 * min(crest, 1.0);',
    '    float roof = 0.52 + 0.42 * crest + 0.05 * sin(u * 2.4 + v * 0.3) + (bil - 0.4) * 0.34;',
    '    float floor0 = 0.24 + 0.05 * n1;',
    '    d = smoothstep(-0.02, 0.16, u + lean + (bil - 0.5) * 0.55) * smoothstep(floor0, floor0 + 0.04, h) * smoothstep(roof, roof - 0.07, h);',
    '  } else if (kind < 2.5) {                        // roll cloud: a tube that turns about its own length',
    '    float a = clk * 0.22; vec2 c = vec2(u, (h - 0.85) * 1.1);',
    '    vec2 cr = vec2(c.x * cos(a) - c.y * sin(a), c.x * sin(a) + c.y * cos(a));',
    '    float t1 = noise(vec3(v * 1.3, cr.x * 3.0, cr.y * 3.0 + seed));',
    '    float t2 = cheap == 1 ? 0.5 : noise(vec3(v * 3.8, cr.x * 8.0, cr.y * 8.0));',
    '    float rb = abs(2.0 * t1 - 1.0) * 0.65 + abs(2.0 * t2 - 1.0) * 0.35;',
    '    float r = 0.52 * (0.85 + 0.35 * noise(vec3(v * 0.35, seed, 3.0)));',
    '    d = smoothstep(r, r - 0.09, length(c) + (0.45 - rb) * 0.28);',
    '    if (cheap == 0) gShade = mix(0.55, 1.2, smoothstep(-r * 0.8, r * 0.8, c.y)) * (0.8 + 0.4 * t1);',
    '  } else if (kind < 3.5) {                        // shelf cloud: a long bowed wedge in ledges, lowest at its leading lip',
    '    float ub = u - min(v * v * 0.045, 4.0);       // the ends bend away: an arc across the sky',
    '    float floor0 = 0.42 + 0.7 * clamp(ub / 2.2, 0.0, 1.0) + (n1 - 0.5) * 0.22 + (n2 - 0.5) * 0.14;',
    '    float up = max(h - floor0, 0.0);',
    '    float tier = fract(up * 1.9 + noise(vec3(v * 0.35, ub * 0.6, seed)) * 0.8);',
    '    float ledge = smoothstep(0.15, 0.6, tier);',
    '    float nose = up * 1.0 + 0.55 * ledge * smoothstep(2.0, 0.6, up) - (bil - 0.5) * 0.35;      // the upper parts start further back',
    '    float roof = floor0 + 0.3 + (top - 0.8) * smoothstep(0.1, 3.0, ub);',
    '    d = smoothstep(-0.03, 0.14, ub - nose) * smoothstep(floor0, floor0 + 0.05, h) * smoothstep(roof, roof - 0.25, h);',
    '    d = max(d, 0.5 * smoothstep(0.6, 0.76, n1) * smoothstep(0.2, 0.0, abs(h - floor0 + 0.13)) * smoothstep(-0.3, 0.3, ub) * smoothstep(2.2, 0.8, ub));   // scraps under the lip',
    '    // dark underneath and in the grooves between the ledges, paler along each ledge',
    '    if (cheap == 0) gShade = mix(0.28, 1.0, smoothstep(0.05, 0.9, up)) * mix(1.25, 0.45, smoothstep(0.35, 0.8, tier)) * (0.85 + 0.3 * n1);',
    '  } else if (kind < 4.5) {                        // asperitas: a dark base heaved into folds',
    '    float wp = noise(vec3(w * 0.33, seed)), wp2 = noise(vec3(w * 0.7, seed + 5.0));',
    '    float wave = 0.65 * sin(dot(w, dir) * 4.0 + wp * 9.0 + wp2 * 2.0) + 0.35 * sin(dot(w, vec2(0.62, -0.78)) * 6.3 + wp * 13.0 + clk * 0.04);',
    '    float floor0 = 1.35 + 0.24 * wave + (bil - 0.5) * 0.10;',
    '    d = smoothstep(floor0, floor0 + 0.09, h) * smoothstep(2.15, 1.8, h);',
    '    if (cheap == 0) gShade = clamp(1.0 + 1.9 * (floor0 - 1.33) - 0.5 * (h - floor0), 0.45, 1.7);',
    '  } else if (kind < 5.5) {                        // mammatus: rounded pouches under a level base',
    '    vec2 g = w / 0.95 + (vec2(noise(vec3(w * 0.6, seed)), noise(vec3(w * 0.6, seed + 7.0))) - 0.5) * 0.9;',
    '    vec2 cell = floor(g), f = fract(g) - 0.5;',
    '    float k = hash12(cell + seed);',
    '    f += (vec2(k, fract(k * 7.3)) - 0.5) * 0.24;',
    '    float r = 0.36 + 0.14 * fract(k * 3.1);',
    '    float drop = (0.28 + 0.30 * fract(k * 5.7)) * sqrt(max(0.0, 1.0 - dot(f, f) / (r * r)));',
    '    float floor0 = 2.3 - drop;',
    '    d = smoothstep(floor0, floor0 + 0.06, h) * smoothstep(2.95, 2.55, h);',
    '    if (cheap == 0) gShade = clamp(1.0 + 0.7 * (2.3 - h) - 0.25 * step(drop, 0.02), 0.55, 1.5);',
    '  } else if (kind < 6.5) {                        // stacked lenticulars: three smooth lenses',
    '    for (int i = 0; i < 3; i++) {',
    '      float fi = float(i);',
    '      float a = (u + 0.35 * fi) / (2.3 - 0.5 * fi), b = v / (4.0 - 0.9 * fi);',
    '      float c = (h - (3.3 + 0.38 * fi) + 0.14 * a * a) / (0.17 - 0.02 * fi);',
    '      d = max(d, smoothstep(1.0, 0.55, a * a + b * b + c * c + (n1 - 0.5) * 0.10));',
    '    }',
    '  } else {                                        // billows: breaking waves side by side, each curled over the same way',
    '    float x = (fract(v / 1.3 + 0.5) - 0.5) * 2.0 + (bil - 0.5) * 0.14;      // across the row, in heights of the layer',
    '    float y = (h - 1.22) / 0.65 + (n3 - 0.5) * 0.10;',
    '    vec2 c = vec2(x - 0.18, y - 0.56); float r = length(c);',
    '    float turn = fract((atan(c.y, c.x) + 8.5 * r) / 6.2832);',
    '    float curl = smoothstep(0.64, 0.50, turn) * smoothstep(0.54, 0.42, r);',
    '    float xs = (x + 0.36) / 0.36;',
    '    float swell = 0.15 + 0.46 * exp(-xs * xs);                   // the wave the curl rises from',
    '    d = max(curl, smoothstep(swell, swell - 0.09, y)) * smoothstep(0.0, 0.06, y);',
    '    d *= smoothstep(4.9, 3.6, abs(v)) * smoothstep(0.34, 0.16, abs(u));      // thin front to back, so the curls show',
    '    d *= smoothstep(0.12, 0.4, noise(vec3(v * 0.9, seed, 2.0)) + 0.1);',
    '  }',
    '  d *= 0.72 + 0.56 * n1;',
    '  d -= (0.55 - n3) * 0.12 * (1.0 - d) * step(kind, 5.5);        // break up the edges a little',
    '  return clamp((d - 0.08) / 0.92, 0.0, 1.0);      // thinner than this is dropped, not drawn as haze',
    '}'
  ].join('\n');

  // Sample skies: one for each shape.
  function scene(id, kind, icon, name, level, sun, pitch, wx, text, more) {
    var cam = { alt: 0.002, pitch: pitch, toward: 'sun', turn: 65 };
    var ov = { form: { kind: kind }, noRegion: true };           // only the sample's own cloud, none from the climate table
    if (more) Object.keys(more).forEach(function (k) { if (k === 'cam') Object.assign(cam, more.cam); else if (k === 'ov') Object.assign(ov, more.ov); });
    return { id: id, icon: icon, name: name, level: level, sun: sun, ov: ov, cam: cam, text: text, wx: GC.wx(wx) };
  }
  var presets = [
    scene('wave-coast', 'bank', '🌊', 'Coastal wave cloud', 'Low, from the sea, evening', 'golden', 11,
      { low: 0.6, code: 2, t: 19, td: 16, rh: 82, cape: 40, wind: { s: 2, d: 260 }, gust: 4, w850: { s: 3, d: 270 }, pm25: 8, aod: 0.12 },
      'On a humid, still evening a low bank of sea cloud stands off the coast and creeps in, its front heaped up like a wave.'),
    scene('roll', 'roll', '🌀', 'Roll cloud', 'Low, rolling', 'day', 15,
      { low: 0.4, code: 2, t: 21, td: 15, rh: 68, cape: 100, wind: { s: 6, d: 250 } }, SAY.roll),
    scene('shelf', 'shelf', '🌩️', 'Shelf cloud', 'Ahead of a storm', 'day', 20,
      { low: 0.9, mid: 0.6, code: 95, t: 24, td: 19, rh: 74, cape: 1900, wind: { s: 9, d: 260 }, gust: 18, pm25: 8 }, SAY.shelf, { ov: { precip: 'none' } }),
    scene('asperitas', 'asperitas', '🌫️', 'Asperitas', 'Low, a dark rough base', 'golden', 24,
      { low: 0.95, mid: 0.7, code: 3, t: 14, td: 11, rh: 80, wind: { s: 5, d: 270 } }, SAY.asperitas),
    scene('mammatus', 'mammatus', '🫧', 'Mammatus', 'Under an overcast, after a storm', 'el6', 30,
      { low: 0.7, mid: 0.6, code: 3, t: 22, td: 16, rh: 70, cape: 900, wind: { s: 4, d: 260 } }, SAY.mammatus),
    scene('lenticular', 'lenticular', '🛸', 'Stacked lenticulars', 'Mid, standing still', 'golden', 22,
      { mid: 0.4, code: 2, t: 16, td: 6, rh: 52, wind: { s: 8, d: 270 }, w500: { s: 24, d: 270 } }, SAY.lenticular),
    scene('billows', 'billows', '〰️', 'Billows', 'Low, a row of breaking waves', 'golden', 13,
      { low: 0.3, code: 2, t: 15, td: 10, rh: 66, wind: { s: 5, d: 270 }, w850: { s: 14, d: 275 } }, SAY.billows, { cam: { turn: 80, fov: 55 } })
  ];

  P.register({
    id: 'forms', name: 'Clouds of one shape',
    uniforms: { uForm: 'vec4', uFormB: 'vec4' },
    glsl: { forms: GLSL },
    prepare: function (c) {
      var hand = c.ov.form && KINDS[c.ov.form.kind] ? c.ov.form : null;
      var got = hand || F.coastRule(c);
      if (!got) return null;
      var k = KINDS[got.kind];
      var st = { kind: got.kind, az: got.az != null ? got.az : 270, t0: hand && hand.t0 != null ? hand.t0 : c.ms, hand: !!hand,
        dist: hand && hand.dist != null ? hand.dist : k.dist, seed: 3 + (c.rnd ? c.rnd(9) : 0.5) * 40,
        summary: k.n === 6 ? { mid: 0.5, midBase: k.base } : { low: 0.8, lowBase: k.base, lowTop: k.top } };
      if (hand) c.R.push({ icon: '🖐️', head: 'Made-up: ' + k.name, text: SAY[got.kind] + ' Placed by hand (Weather maker or Cloud atlas). No weather feed reports this shape, so it is drawn from how it is described, not from data.' });
      else c.R.push(st.line = { icon: '🌊', head: k.name + ' (a rule, not an observation)', text: SAY.bank + ' Drawn because it is evening, the sea is ' + Math.max(1, Math.round(got.sea)) + ' km to the ' + GC.compass(got.az) +
        ', the air is humid (' + Math.round(c.wx.rh) + '%) and nearly still (' + c.wx.wind.s.toFixed(0) + ' m/s), and the data reports low cloud. The data says nothing about its shape or where its edge is.' });
      return st;
    },
    frame: function (st, c) {
      if (!st) return { uForm: [0, 1, 0, 0], uFormB: [0, 0, 0, 0] };
      var k = KINDS[st.kind], t = (c.frameMs - st.t0) / 1000, dist;
      // by the rule the bank stands further out in the afternoon and creeps in as the Sun goes down
      if (!st.hand) { var el = GC.Sun.pos(c.frameMs, c.place.lat, c.place.lon).el; dist = GC.lerp(1.6, 7, GC.smooth(-3, 15, el)); }
      else dist = Math.max(k.near, st.dist - k.speed * t / 1000);
      var a = GC.rad(st.az);
      return { uForm: [k.n, Math.sin(a), -Math.cos(a), dist], uFormB: [((t % 3600) + 3600) % 3600, st.seed, 0, 0] };
    },
    shape: function (st, Fr) {
      var k = KINDS[st.kind], mid = k.n === 6;
      var a = [k.base, k.top, 1, k.dens];
      if (mid) { Fr.L1a = a; Fr.midOn = true; }
      else {
        Fr.L0a = a; Fr.vary = [0, 1]; Fr.heap = 0; Fr.rag = 0;
        if (Fr.L1a[2] > 0 && Fr.L1a[0] < k.top + 0.3) Fr.L1a = [Fr.L1a[0], Fr.L1a[1], 0, Fr.L1a[3]];
      }
      if (k.gloom) {
        var dim = function (col, by) { return col.map(function (x) { return x * (1 - by * k.gloom); }); };
        Fr.sun0 = dim(Fr.sun0, 0.6); Fr.ambTop = dim(Fr.ambTop, 0.3); Fr.ambBot = dim(Fr.ambBot, 0.35); Fr.rain = Math.max(Fr.rain, k.gloom);
      }
    },
    presets: presets
  });
})();
