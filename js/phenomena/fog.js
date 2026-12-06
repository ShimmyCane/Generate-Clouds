/* Fog: radiation, valley, sea (advection) fog, mist, and the burn-off after sunrise (research/fog/).
   One analytic layer with a flat top: extinction beta (per km) from the ground up to an altitude `top` (km above the sea), no marching, one uniform, uFog.
   The ray already stops at the ground (tG), so the part of it below `top` is a quadratic in the ray's own height: where terrain stands above `top` the ray hits
   rock before it enters the fog (a peak clear of the fog, with a sharp flat edge), and where terrain is below it the ray runs to the ground inside fog (a valley full).
   The fog's depth over any point is `top` minus the ground there, so the edges thin by themselves. Inside, the sun is a pale disc (T = exp(-beta H / sin el)) in a wide
   forward glow; from above, the top is a bright white sea whose brightness follows its optical depth (Monte Carlo fit in research/fog/03).
   The model decides if and how thick (data first, then a fitted rule), all in this file:
   - data: a fog weather code (45, 48) or a reported visibility under 1 km is fog (extinction 3.9 / visibility), a visibility of 1 to 5 km in damp air is mist;
   - rule (radiation fog): dew-point spread, wind, mid and high cloud, hours since sunset, and the cold-pool effect of local relief give a probability P, and from it the
     water content, droplet size, extinction and depth; advection fog over water or a coast with the wind off the sea needs wind, not calm, and no night;
   - burn-off over the time lapse: the sun's energy since sunrise against the energy needed to warm and evaporate the layer thins it, visibility first.
   Ground height comes from js/terrain.js (Tn.localFloor, Tn.localRelief). A scene may force the look with ov.fog = { beta, depth (m), burn: 0 for no burn-off }.
   Fog from a forecast model is not a measurement and the depth, top, droplet size and burn-off are made up: the reading line says so. */
(function () {
  'use strict';
  var GC = window.GC = window.GC || {};
  var Fog = GC.Fog = { built: { key: '', uses: false } };

  function ss(a, b, x) { var t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); }
  function clamp(x, a, b) { return Math.min(b, Math.max(a, x)); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  // ---- the sun's history: hours since the last sunset, and the sunshine since the last sunrise ----
  // Walks back 36 hours in 10-minute steps (cached by minute). I is the integral of sin(elevation), ramped in over 0.03 to 0.13, from the sun's last climb through 1 degree (seconds).
  var cache = { key: '', val: null };
  Fog.sunHistory = function (ms, lat, lon) {
    var key = Math.floor(ms / 60000) + '|' + lat.toFixed(2) + '|' + lon.toFixed(2);
    if (cache.key === key) return cache.val;
    var STEP = 600000, N = 216, prev = GC.Sun.pos(ms - N * STEP, lat, lon).el, lastSet = null, riseT = null, I = 0, el = prev;
    for (var i = 1; i <= N; i++) {
      var t = ms - (N - i) * STEP; el = GC.Sun.pos(t, lat, lon).el;
      if (prev > 0 && el <= 0) { lastSet = t; riseT = null; I = 0; }
      else if (prev < 1 && el >= 1) { riseT = t; I = 0; }
      if (riseT != null) { var se = Math.sin(GC.rad(el)); if (se > 0.03) I += ss(0.03, 0.13, se) * se * STEP / 1000; }
      prev = el;
    }
    var up = el > 0, hss = lastSet == null ? (up ? 0 : 36) : ((riseT != null ? riseT : ms) - lastSet) / 3600000;   // hours since sunset, frozen at sunrise once the sun is up
    var val = { hss: hss, I: I, hra: riseT != null ? (ms - riseT) / 3600000 : 0, up: up };
    cache = { key: key, val: val };
    return val;
  };

  // ---- the rule (pure: tested in node against the research table) ----
  // a: spread (t - td, C), wind (10 m, m/s), cmh (max of mid and high cover 0..1), covLow, relief (m), hss (hours since sunset), hra (hours after sunrise, 0 before), seaWind (0.3 to 1)
  Fog.rule = function (a) {
    var rW = 1 - ss(1.5, 4.0, a.wind), rC = 1 - ss(0.3, 0.8, a.cmh), rL = 1 - ss(0.45, 0.85, a.covLow);     // rL: under a full low deck the layer is the cloud, not fog
    var night = ss(0.5, 4.0, a.hss);                                                                          // 3 to 5 h of cooling
    var cool = 2.5 * clamp(a.relief / 150, 0, 1) * rW * rC * night;                                           // cold pool: the basin is up to 2.5 C colder than the grid cell
    // After sunrise the data's own spread widens as the sun warms the air, which the burn-off counts as well: take 70% of a typical 1 C morning widening back out (half-double-counting).
    var spread = Math.max(a.spread - 0.7 * ss(0, 3, a.hra || 0), 0);
    var rS = 1 - ss(0.8, 3.0, spread - cool);
    var P = rS * rW * rC * rL * night, Fg = ss(0.15, 0.65, P);
    var gr = 1 - Math.exp(-Math.max(a.hss - 1, 0) / 5);
    var LWC = 0.02 + 0.20 * P * gr, reff = 6 + 6 * gr;                                                        // g/m3, um
    var out = { P: P, Fg: Fg, LWC: LWC, reff: reff };
    out.beta = Fg * Fg * 1500 * LWC / reff;                                                                    // per km
    out.depth = (25 + 175 * (1 - Math.exp(-Math.max(a.hss - 1, 0) / 6))) * (0.5 + 0.5 * P);                    // m
    // advection fog: wind, not calm; no night needed; not under a deck
    var Padv = (1 - ss(0.8, 2.5, a.spread)) * ss(2, 4, a.wind) * (1 - ss(9, 13, a.wind)) * (a.seaWind == null ? 0.3 : a.seaWind) * rL;
    out.Padv = Padv; out.betaAdv = Padv * Padv * 25; out.depthAdv = 120 + 100 * ss(3, 8, a.wind);
    return out;
  };
  // burn-off: share x of the layer the sun has cleared, from the energy in (I seconds of sin(el)) against the energy to warm 1 K and evaporate
  Fog.burn = function (beta, depth, I, cmh, LWC) {
    if (LWC == null) LWC = beta * 9 / 1500;
    var need = depth * (2.5e6 * LWC * 1e-3 + 1.2 * 1005), ein = 0.06 * 1000 * 0.75 * I * (1 - 0.7 * cmh);
    return need > 0 ? clamp(ein / need, 0, 1) : 1;
  };

  // static: the inputs that belong to the hour (not the moment); returns { beta, depth (m), kind, P, x } for the time ms
  Fog.eval = function (st, ms) {
    var h = Fog.sunHistory(ms, st.lat, st.lon), beta = 0, depth = 0, kind = 'none', x = 0, P = 0;
    if (st.ov) {                                                          // a scene forces the layer: the values at sunrise
      x = st.ov.burn === 0 ? 0 : Fog.burn(st.ov.beta, st.ov.depth, h.I, st.cmh);
      beta = st.ov.beta * Math.pow(1 - x, 1.3); depth = st.ov.depth * Math.pow(1 - x, 0.6); kind = 'set'; P = 1;
    } else {
      var r = Fog.rule({ spread: st.spread, wind: st.wind, cmh: st.cmh, covLow: st.covLow, relief: st.relief, hss: h.hss, hra: h.hra, seaWind: st.seaWind });
      var bR = r.beta, dR = r.depth, LW = r.LWC;
      if (st.relief > 60) dR = Math.min(dR, Math.max(0.85 * st.relief, 20));       // a cold pool seldom overtops its valley
      x = Fog.burn(bR, dR, h.I, st.cmh, LW);                                  // the sun clears the radiation fog; the sea fog is replenished by the wind and is not cleared here
      var bRb = bR * Math.pow(1 - x, 1.3), dRb = dR * Math.pow(1 - x, 0.6);
      P = Math.max(r.P, r.Padv);
      var bA = r.betaAdv, dA = r.depthAdv;
      if (bA > bRb) { beta = bA; depth = dA; kind = 'advection'; } else { beta = bRb; depth = dRb; kind = r.Fg > 0 ? 'allowed' : 'none'; }
      var bD = 0;                                                         // data first: the model's own fog or visibility
      if (st.fogCode) bD = st.vis != null ? 3.912 / Math.max(st.vis, 0.03) : 15;
      else if (st.vis != null && st.vis < 5 && (st.rh >= 90 || st.spread < 1.5)) bD = 3.912 / st.vis;
      if (bD > beta) {
        var gr = 1 - Math.exp(-Math.max(h.hss - 1, 0) / 6), d1 = 25 + 175 * gr;
        beta = bD; depth = lerp(40, d1, ss(0.8, 4, bD)); kind = (st.fogCode || bD >= 3.9 / 1.0) ? 'reported' : 'mist'; x = 0;
      }
    }
    if (beta * depth / 1000 < 0.01) { beta = 0; kind = 'none'; }
    return { beta: beta, depth: depth, kind: kind, P: P, x: x, hss: h.hss, hra: h.hra, up: h.up };
  };

  // sea wind: 1 where the wind blows off water (open water here, or water upwind within about 40 km), 0.3 otherwise (and when the ground is not data)
  function seaWindFactor(wx) {
    var Tn = GC.Terrain; if (!Tn || Tn.source !== 'data') return 0.3;
    if (Tn.localSea > 0.6) return 1;
    var d = GC.rad(wx.wind.d), ks = [3, 8, 20, 40];
    for (var i = 0; i < ks.length; i++) if (Tn.isSea(Math.sin(d) * ks[i], -Math.cos(d) * ks[i])) return 1;
    return 0.3;
  }
  function terrainKey() { var Tn = GC.Terrain; return Tn ? (Tn.key || '') + '|' + (Tn.fineKey || '') + '|' + Tn.source : ''; }
  // The sky is built before the ground arrives: the page builds it again when a better height map is in and the fog used the ground.
  Fog.needsRebuild = function () { return Fog.built.uses && Fog.built.key !== terrainKey(); };

  function fmtH(h) { return h < 1.5 ? Math.round(h * 60) + ' minutes' : h.toFixed(h < 10 ? 1 : 0) + ' hours'; }
  function visText(beta) { var v = 3.912 / Math.max(beta, 1e-3); return v < 1 ? Math.round(v * 20) * 50 + ' m' : v.toFixed(v < 10 ? 1 : 0) + ' km'; }

  GC.Phenomena.register({
    id: 'fog', name: 'Fog and mist',
    uniforms: { uFog: 'vec4' },        // x top altitude (km above the sea), y extinction per km (0 = no fog), z depth (km, for the reading), w phase asymmetry g
    glsl: {
      funcs: `
// The part of the ray (0 .. tG) that lies below the fog top: (t0, t1), t1 <= t0 when none. The ray's height is ga + rd.y t + (1 - rd.y^2) t^2 / (2 RE).
const float KFS = 1.1; const float KFA = 2.0;                                                    // fog light gains (tuned by eye in renders: the research's 0.55 made the top darker than the sky)
vec2 fogSpan(vec3 rd, float tG, float beta) {
  float ga = uAlt - uSea2.y; float Ht = uFog.x - uSea2.y;
  float qa = 0.5 * (1.0 - rd.y * rd.y) / RE; float qb = rd.y; float qc = ga - Ht;
  float disc = qb * qb - 4.0 * qa * qc; float t0; float t1;
  if (qc < 0.0) { t0 = 0.0; t1 = -2.0 * qc / (qb + sqrt(max(disc, 0.0)) + 1.0e-9); }          // the camera is in the fog: it leaves by the top
  else {
    if (qb >= 0.0 || disc <= 0.0) return vec2(0.0, -1.0);                                       // above the top only a descending ray enters
    t0 = 2.0 * qc / (-qb + sqrt(disc)); t1 = 1.0e9;
  }
  if (tG > 0.0) t1 = min(t1, tG);                                                               // the ground ends it: a peak above the top ends it before it starts
  t1 = min(t1, t0 + 14.0 / beta);                                                               // beyond 14 optical depths nothing more shows
  return vec2(t0, t1);
}
// Fog over everything the ray sees: the colour is dimmed by exp(-tau) and replaced by the fog's own light (sun and sky, scaled by how much of it gets down to the point / out of the top).
vec3 fogApply(vec3 col, vec3 rd, float tG) {
  float beta = uFog.y; if (beta <= 0.0) return col;
  vec2 fs = fogSpan(rd, tG, beta); if (fs.y <= fs.x) return col;
  float tau = beta * (fs.y - fs.x); float T = exp(-tau);
  float ga = uAlt - uSea2.y; float Ht = uFog.x - uSea2.y;
  bool above = ga > Ht;
  float tm = 0.5 * (fs.x + fs.y); float zm = ga + rd.y * tm;
  float zEnd = ga + rd.y * tG + (1.0 - rd.y * rd.y) * tG * tG / (2.0 * RE);                     // the height of the ground the ray ends on (not cut by the 14-optical-depth limit)
  float colTau = tG > 0.0 ? beta * max(Ht - zEnd, 0.0) : 4.0;                                   // from above: the fog's depth over that ground, which sets how bright the top is (thin at the edges)
  float up = beta * max(Ht - zm, 0.0);                                                          // inside: fog above the middle of the ray
  float w = above ? 1.0 - pow(1.0 + 0.2 * colTau, -0.8) : pow(1.0 + 0.2 * up, -0.8);          // Monte Carlo fit: brightness of the top / light reaching the point
  float sinE = max(uKeyDir.y, 0.03);
  float ph = hg(dot(rd, uKeyDir), uFog.w) * 4.0 * PI;                                           // 1 = isotropic
  float sunK = 0.3 + 0.7 * min(sinE, 1.0);                                                      // a flat top (or the air above it) gets the beam times sin(elevation); the floor stands for light scattered sideways inside the fog
  vec3 Sd = (uSun0 * uGain * (KFS * sunK + (above ? 0.02 * min(ph, 20.0) : 0.0)) + mix(uAmbBot, uAmbTop, 0.6) * KFA) * w;     // the cloud-top light of marchVol, raised: fog is a thick white volume lit from all sides
  Sd = mix(vec3(dot(Sd, vec3(0.2126, 0.7152, 0.0722))), Sd, 0.55);                              // many scatterings wash the sun's colour out of the fog's own light  float tauSun = beta * max(Ht - zm, 0.0) / sinE;                                               // slant path from the middle of the ray up to the light
  float tauSun = beta * max(Ht - zm, 0.0) / sinE;                                               // slant path from the middle of the ray up to the light
  vec3 Sg = above ? vec3(0.0) : uSun0 * uGain * 0.35 * ph * exp(-tauSun);                       // the forward glow round the sun, seen from inside
  return col * T + (Sd + Sg) * (1.0 - T);
}`,
      post: 'col = fogApply(col, rd, tG);'
    },

    prepare: function (c) {
      var wx = c.wx, Tn = GC.Terrain, ov = c.ov && c.ov.fog;
      var td = wx.td == null ? wx.t - (100 - wx.rh) / 5 : wx.td, spread = Math.max(wx.t - td, 0);
      var st = { lat: c.place.lat, lon: c.place.lon, spread: spread, wind: wx.wind.s, cmh: Math.max(c.covMid, c.covHigh), covLow: c.covLow, vis: wx.vis == null ? null : wx.vis,
        rh: wx.rh, fogCode: c.code === 45 || c.code === 48, relief: Tn ? Tn.localRelief : 0, floor: Tn ? Tn.localFloor : 0, seaWind: seaWindFactor(wx), ov: ov || null };
      var key = terrainKey();
      if (Fog.built.key !== key) Fog.built = { key: key, uses: false };
      var e0 = Fog.eval(st, c.ms);
      var potential = ov || e0.kind !== 'none' || st.fogCode || (spread < 3.5 && st.wind < 4.5) || (st.vis != null && st.vis < 5);
      if (potential) Fog.built.uses = true;
      // reading line: when fog is drawn, reported, or the air came close
      var near = spread < 2.5 && st.wind < 3.5;
      if (e0.kind !== 'none' || st.fogCode || near || ov) {
        var mk = function (ok, yes, no) { return (ok ? '✅ ' : '❌ ') + (ok ? yes : no); };
        var h = Fog.sunHistory(c.ms, st.lat, st.lon), cm = Math.round(st.cmh * 100) + '%';
        var rep = st.fogCode || e0.kind === 'reported', mist = e0.kind === 'mist' || (e0.kind !== 'none' && e0.beta < 1.4 && e0.kind !== 'advection');
        var head = (mist && !rep ? 'Mist' : 'Fog') + ': ' + (ov ? 'set by this sample' : rep ? 'reported by the weather model' : e0.kind === 'advection' ? 'possible, wind over cool water' : e0.kind === 'none' ? 'not likely' : 'possible, the air allows it');
        var lines = [
          mk(spread <= 2, 'moist: air ' + wx.t.toFixed(1) + ' °C, dew point ' + td.toFixed(1) + ' °C, ' + spread.toFixed(1) + '° apart', 'dry: air and dew point are ' + spread.toFixed(1) + '° apart (fog needs under about 2°, or 3 to 4° in a valley, whose floor is colder than the model\'s square)'),
          mk(st.wind <= 2.5, 'calm: ' + st.wind.toFixed(1) + ' m/s at the ground', 'windy: ' + st.wind.toFixed(1) + ' m/s mixes the cooling away' + (e0.kind === 'advection' ? ' (but wind off cool water brings sea fog in)' : '')),
          mk(st.cmh < 0.5, 'clear above: ' + cm + ' mid and high cloud', 'cloud above (' + cm + ') keeps the ground warm'),
          mk(h.hss >= 3 || e0.kind === 'advection' || ov, h.hss >= 3 ? (h.up ? 'a long night behind it: about ' + Math.round(h.hss) + ' h of cooling from sunset to sunrise' : Math.round(h.hss) + ' h after sunset: cooling needs 3 to 5') : 'only ' + fmtH(h.hss) + ' after sunset: radiation fog needs 3 to 5 hours of cooling', 'sunset was only ' + fmtH(h.hss) + ' ago: radiation fog needs 3 to 5 hours')
        ];
        if (Tn && Tn.source === 'data' && st.relief >= 60) lines.push('✅ valley: ' + Math.round(st.relief) + ' m of relief lets cold air pool, so the fog fills the low ground (the valley floor is near ' + Math.round(st.floor * 1000) + ' m)');
        else if (Tn && Tn.source === 'data' && !ov) lines.push('❔ flat ground here (' + Math.round(st.relief) + ' m of relief): no valley pooling');
        var out = e0.beta > 0 ? 'The layer reaches about ' + Math.round(st.floor * 1000 + e0.depth) + ' m above the sea (the top is flat, so peaks above it stand clear and valleys below it fill), visibility inside about ' + visText(e0.beta) + (ov && ov.burn === 0 || e0.kind === 'advection' ? ', held by the wind' : ', and the sun clears it over the time lapse (about 3 to 5 hours for 100 m at mid latitudes, slower in winter)') + '.' : 'No fog is drawn at this hour.';
        lines.push(out);
        lines.push('Made-up: the depth, the top, the droplet size and the burn-off are not in any forecast (only the weather code, the visibility, humidity, wind and cloud are).');
        lines.push('What this is not: fog from a forecast model is not a measurement. The model sees squares about 10 km wide, so it misses fog in narrow valleys and invents fog over flat wet ground; the reported visibility is itself a model guess. Do not use it to decide whether to drive. Not drawn: freezing fog, sea smoke (steam fog), fog drip, the shadows of peaks on the fog, a fogbow or glory.');
        c.R.push({ icon: '🌫️', head: head, text: lines.join(' ') });
      }
      return st;
    },

    frame: function (st, c, simT) {
      var e = Fog.eval(st, c.ms + simT * 1000);
      return { uFog: [e.beta > 0 ? st.floor + e.depth / 1000 : 0, e.beta, e.depth / 1000, 0.85] };
    },
    // the weather changes by the hour: glide to the next hour's layer (a layer that comes or goes grows or thins in place)
    blend: function (a, b, t) {
      var A = a.uFog, B = b.uFog;
      return { uFog: [A[1] <= 0 ? B[0] : B[1] <= 0 ? A[0] : lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t), A[3]] };
    },

    presets: [
    { id: 'fog-valley-dawn', icon: '🏞️', name: 'Valley fog from a hill', level: 'Ground to 150 m, seen from 1.2 km up', sun: 'rise+0.7', place: { name: 'Innsbruck', region: 'Austria', lat: 47.2692, lon: 11.4041, city: true },
      cam: { alt: 1.2, pitch: -5, toward: 'sun' },
      text: 'On a clear calm night cold air runs downhill and pools in the valley, and the damp air in it turns to fog. The top is flat, at one height, so peaks stand out like islands and the valley floor is a white lake that thins toward its edges. The sun has just risen and lights the top of the fog from the side. The ground heights come from the elevation service; offline the land is made up and the fog shows in whatever hollows it has.',
      wx: GC.wx({ t: 1, td: 0.4, rh: 98, cover: 0.04, code: 45, vis: 0.25, wind: { s: 0.6, d: 270 }, cape: 0, w850: { s: 3, d: 250 }, pm25: 8, aod: 0.06 }),
      ov: { fog: { beta: 30, depth: 160 } } },
    { id: 'fog-inside-sun', icon: '🌫️', name: 'Inside thick fog, the sun a pale disc', level: 'Ground', sun: 'rise+1', place: { name: 'Berlin', region: 'Germany', lat: 52.52, lon: 13.405, city: true },
      cam: { alt: 0.02, pitch: 8, toward: 'sun' },
      text: 'Visibility is a few hundred metres. Everything beyond fades to white. The sun is a pale disc you can look at, with a wide glow of light scattered forward round it, and the light is soft with no shadows. How pale the disc is depends on the sun\'s height: low in winter it hardly shows, in summer it is brighter. Play the time lapse.',
      wx: GC.wx({ t: 2, td: 1.6, rh: 99, cover: 0.05, code: 45, vis: 0.6, wind: { s: 0.5, d: 90 }, cape: 0, w850: { s: 3, d: 90 } }),
      ov: { fog: { beta: 6.5, depth: 180 } } },       // 180 m: on the made-up terrain the camera stands on a rise (+0.17 km) over the local floor, a 90 m layer lay below it

    { id: 'fog-bank-sea', icon: '🌁', name: 'Fog bank over the sea', level: 'Ground to 200 m, seen from 0.5 km up', sun: 'el10', place: { name: 'San Francisco', region: 'California, United States', lat: 37.7749, lon: -122.4194, city: true },
      cam: { alt: 0.5, pitch: -3, toward: 'sun' },
      text: 'Warm damp air blows over cold water and cools to its dew point: advection fog. It needs wind, not calm. It comes in as a wall at the shore with clear sky inland. Looking toward the low sun over the water, its light fills the top of the bank and the hills above it stand out. The wind keeps it supplied, so it does not burn off the way a calm-night fog does.',
      wx: GC.wx({ t: 14, td: 13.4, rh: 96, cover: 0.08, code: 45, vis: 0.35, wind: { s: 6, d: 270 }, cape: 0, w850: { s: 8, d: 285 } }),
      ov: { fog: { beta: 28, depth: 220, burn: 0 } } },
    { id: 'mist-burns-off', icon: '🌅', name: 'Mist at sunrise, lifting', level: 'Ground to 60 m', sun: 'rise+0.2', place: { name: 'London', region: 'United Kingdom', lat: 51.5074, lon: -0.1278, city: true },
      cam: { alt: 0.004, pitch: 5, toward: 'sun' },
      text: 'A thin mist (visibility about 1 km, lighter than a dense fog) at sunrise. As the sun gets up it warms the air; the mist thins and the visibility rises first, then the layer shrinks and goes. Play the time lapse (set the span to 8 or 24 hours in ⚙️ to see it all).',
      wx: GC.wx({ t: 4, td: 3.1, rh: 94, cover: 0.12, code: 3, vis: 2.4, wind: { s: 1.2, d: 240 }, cape: 0, w850: { s: 5, d: 250 } }),
      ov: { fog: { beta: 3.5, depth: 60 } } }
    ]
  });
})();
