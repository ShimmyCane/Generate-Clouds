/* Lightning and thunder (research/lightning/).
   What the data decides: whether the air can make lightning (thunderstorm code, or CAPE over 1800 with rain) and how busy it is: flashes a minute = 0.4 x CAPE (kJ/kg) x rain (mm/h, to 15),
   times 1.8 for hail (code 96) or 2.5 (code 99), between 0.4 and 40 (Romps et al. 2014 scaling, fitted). Everything else is made up and labelled so: where a flash strikes, whether it stays
   in the cloud (IC, about 4 in 5 at 20 degrees latitude: Prentice and Mackerras, Z = 4.16 + 2.16 cos(3 lat)) or reaches the ground (CG), the branching channel, the strokes, the sound.
   What this file holds (the core only has hook points, each a line or two):
   - the flash-rate rule and the flash object: a Poisson process on wall-clock time (not on frames), with bursts; strokes 60 ms apart, continuing current, IC K-changes;
   - a light curve integrated over each frame (flashMean), so a flash lasts 0.2 to 0.6 s at any frame rate and flickers;
   - the channel: a 3-D tree made by midpoint displacement (main strand, in-cloud strands, downward branches), the same tree for the picture (48 points go to the shader) and the sound (js/audio.js);
   - the light on cloud and rain as a RATIO to their own ambient light (flashGlow in the shader): invisible at noon, dramatic at night;
   - the bolt (boltCh in the shader): distance from each pixel's ray to the channel segments, only inside a cone around the bolt and only while a CG flash is on;
   - the reading lines (with "Made-up" and "What this is not"), the GC.flash debug hook and the four Atlas scenes.
   Core edits: js/app.js calls GC.Lightning.step() each frame and GC.Lightning.pill() for the status text; js/shader.js calls flashGlow() in the cloud march; js/phenomena.js allows 'vec4[N]' uniforms.
   FITTED LOOKS, NOT MEASUREMENTS: 40 lux (CG) and 15 lux (IC) of light inside the cloud for a first stroke, the cap of 30 on the ratio, the radii, LINE_GAIN. */
(function () {
  'use strict';
  var GC = window.GC = window.GC || {};
  var L = GC.Lightning = { fl: null, th: null, cell: null, cur: { g: 0, line: 0 }, hold: false, R: null };

  var NB = 48;                         // points sent to the shader (a uniform array of vec4; the page declares about 70 uniform vectors, so about 120 of the 224 that the smallest GPUs give)
  var EC_CG = 40, EC_IC = 15;          // lux inside the cloud at the peak of a first stroke / an IC burst (fitted)
  var RATIO_CAP = 15;                  // the flash light is at most this many times the cloud's own light
  var LINE_GAIN = 5;                  // peak brightness of the channel line (the per-frame mean of a 6 ms pulse is about a third of its peak)
  var TAU_CLOUD = 0.02, TAU_LINE = 0.006;

  var clamp = GC.clamp;                                       // clamp from js/core.js
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function gauss(r) { var u = 1 - r(), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  function poisson(r, lam) { var l = Math.exp(-lam), k = 0, p = 1; do { k++; p *= r(); } while (p > l); return k - 1; }
  function interp(x, xs, ys) { if (x <= xs[0]) return ys[0]; for (var i = 1; i < xs.length; i++) if (x <= xs[i]) return ys[i - 1] + (ys[i] - ys[i - 1]) * (x - xs[i - 1]) / (xs[i] - xs[i - 1]); return ys[ys.length - 1]; }

  // ---------- the rules ----------
  // flashes a minute in the storm (IC plus CG) from CAPE (J/kg), rain (mm in the hour) and the weather code
  L.rate = function (cape, precip, code) {
    var k = code >= 99 ? 2.5 : code === 96 ? 1.8 : 1;
    return clamp(0.4 * (cape / 1000) * Math.min(precip || 0, 15) * k, 0.4, 40);
  };
  L.rawRate = function (cape, precip, code) { var k = code >= 99 ? 2.5 : code === 96 ? 1.8 : 1; return 0.4 * (cape / 1000) * Math.min(precip || 0, 15) * k; };
  L.icRatio = function (lat) { return 4.16 + 2.16 * Math.cos(3 * lat * Math.PI / 180); };         // IC : CG
  L.cgFrac = function (lat) { return 1 / (1 + L.icRatio(lat)); };
  // ambient illuminance of a stormy sky (lux) by sun elevation: log10 table, linear between, flat beyond
  L.ambientLux = function (el) { return Math.pow(10, interp(el, [-18, -12, -6, 0, 10], [-3.0, -1.7, 0.3, 1.6, 4.0])); };
  // flash light on the cloud divided by the cloud's ambient light, for the peak of a first stroke
  L.ratio = function (el, cg) { return Math.min((cg ? EC_CG : EC_IC) / L.ambientLux(el), RATIO_CAP); };
  // chance a flash starts in a frame of dt seconds: Poisson on wall-clock time, with busy and quiet spells (mean factor 1)
  L.burst = function (c) { return 0.6 + 0.8 * (0.5 + 0.5 * Math.sin(c / 45 + 1.7 * Math.sin(c / 17))); };
  L.startChance = function (rate, dt, clock) { return 1 - Math.exp(-rate * L.burst(clock || 0) / 60 * dt); };
  // mean light over [a, b] seconds since the flash began, for pulses (exponential decay tau) and plateaus (continuing current): independent of the frame rate
  L.flashMean = function (f, a, b, tau, cScale) {
    var s = 0, i, p, c, lo, hi; if (b <= a) return 0;
    for (i = 0; i < f.P.length; i++) { p = f.P[i]; if (b > p.t) { lo = Math.max(a, p.t); s += p.a * tau * (Math.exp(-(lo - p.t) / tau) - Math.exp(-(b - p.t) / tau)); } }
    for (i = 0; i < f.C.length; i++) { c = f.C[i]; lo = Math.max(a, c.t0); hi = Math.min(b, c.t1); if (hi > lo) s += (cScale == null ? 1 : cScale) * c.a * (hi - lo); }
    return s / (b - a);
  };
  // the strokes of a flash: CG = 1 + Poisson(2.2) strokes 60 ms apart (log-normal), first brightest, 35 percent with continuing current; IC = 4 to 9 weak K-changes in 0.15 to 0.5 s
  L.makeStrokes = function (r, kind, fixed, dur) {
    var cg = kind === true || kind === 'cg' || kind === 'pcg', P = [], C = [], t = 0, k;
    if (kind === 'pcg') {                                                  // positive: one strong stroke, then a long continuing current
      var t1 = fixed ? 0.25 : 0.12 + 0.3 * r();
      return { P: [{ t: 0, a: 1.5 }], C: [{ t0: 0, t1: t1, a: 0.3 }], end: t1 + 0.6 };
    }
    if (cg) {
      var n = fixed ? 3 : 1 + poisson(r, 2.2);
      for (k = 0; k < Math.min(n, 8); k++) {
        P.push({ t: t, a: k ? 0.3 + 0.4 * r() : 1 });
        if (!fixed && r() < 0.35) C.push({ t0: t, t1: t + 0.04 + 0.16 * r(), a: 0.2 });
        t += fixed ? (k ? 0.065 : 0.06) : Math.exp(Math.log(0.06) + 0.5 * gauss(r));
      }
      if (fixed) C.push({ t0: 0.06, t1: 0.15, a: 0.2 });
      return { P: P, C: C, end: Math.max(t, fixed ? 0.13 : 0) + 0.6 };
    }
    var m = fixed ? 6 : 4 + Math.floor(r() * 6), T = Math.max(0.15 + 0.35 * r(), dur || 0);       // IC kinds: weak K-changes while the channel grows (dur seconds) or for 0.15 to 0.5 s
    for (k = 0; k < m; k++) P.push({ t: T * Math.pow(r(), 1.3), a: 0.15 + 0.45 * r() });
    C.push({ t0: 0, t1: T, a: 0.12 });
    return { P: P, C: C, end: T + 0.6 };
  };
  // Kinds (research/lightning/05): cg, pcg (positive ground flash), ic, crawler (horizontal, grows at 260 km/s), air (cloud to air). cgFrac = share that reach the ground.
  var KINDS = { cg: 1, pcg: 1, ic: 1, crawler: 1, air: 1 }, LEADER_KMS = 260;
  L.pickKind = function (r, cgFrac, forced) {
    if (forced && KINDS[forced]) return forced;
    if (r() < cgFrac) return r() < 0.1 ? 'pcg' : 'cg';
    var v = r(); return v < 0.18 ? 'crawler' : v < 0.26 ? 'air' : 'ic';
  };

  // ---------- the channel ----------
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function len3(a) { return Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]); }
  // midpoint displacement, sigma = c sqrt(L L0) (L the segment, L0 the whole strand), in a random direction perpendicular to the segment, until the step is about 90 m
  function strand(r, a, b, c) {
    var L0 = len3(sub(b, a)), levels = Math.max(1, Math.ceil(Math.log(L0 / 0.09) / Math.LN2)), pts = [a, b], lv, i;
    for (lv = 0; lv < levels; lv++) {
      var out = [pts[0]];
      for (i = 0; i < pts.length - 1; i++) {
        var p = pts[i], q = pts[i + 1], e = sub(q, p), Ls = len3(e), u = [e[0] / Ls, e[1] / Ls, e[2] / Ls];
        var v = [gauss(r), gauss(r), gauss(r)], d = v[0] * u[0] + v[1] * u[1] + v[2] * u[2];
        v = [v[0] - d * u[0], v[1] - d * u[1], v[2] - d * u[2]]; var vl = len3(v) || 1, sg = c * Math.sqrt(Ls * L0) * gauss(r);
        out.push([(p[0] + q[0]) / 2 + v[0] / vl * sg, (p[1] + q[1]) / 2 + v[1] / vl * sg, (p[2] + q[2]) / 2 + v[2] / vl * sg], q);
      }
      pts = out;
    }
    return pts;
  }
  function dirDown(r, spread0, spread1) {                  // a unit vector pointing down, tilted by spread0..spread1 degrees from straight down, in a random compass direction
    var phi = (spread0 + (spread1 - spread0) * r()) * Math.PI / 180, th = r() * 2 * Math.PI;
    return [Math.sin(phi) * Math.cos(th), -Math.cos(phi), Math.sin(phi) * Math.sin(th)];
  }
  function dirFlat(r, tilt) { var th = r() * 2 * Math.PI, y = (r() - 0.5) * tilt, h = Math.sqrt(1 - y * y); return [h * Math.cos(th), y, h * Math.sin(th)]; }
  function add(a, d, s) { return [a[0] + d[0] * s, a[1] + d[1] * s, a[2] + d[2] * s]; }
  // The tree: { strands: [{ pts, level }], segs: flat [x, y, z, length] (mid-points, km above and around the ground point), H }. level 1 main, 0.45 first branches, 0.2 second.
  // base: the cloud base (km above ground): the first three branches start under it so that the part you can see branches.
  function clampY(pts, lo, hi) { return pts.map(function (p) { return [p[0], Math.min(hi, Math.max(lo, p[1])), p[2]]; }); }
  function cumLen(pts) { var c = [0], i; for (i = 1; i < pts.length; i++) c.push(c[i - 1] + len3(sub(pts[i], pts[i - 1]))); return c; }
  L.makeTree = function (seed, kindIn, base) {
    var kind = kindIn === true ? 'cg' : kindIn === false ? 'ic' : kindIn, cg = kind === 'cg' || kind === 'pcg';
    var r = mulberry(seed | 0), H = 6.0 + 1.0 * r(), S = [], i, k;
    if (kind === 'crawler' || kind === 'air') {
      // A horizontal leader just under the cloud base. The first strand starts at the origin; a branch starts where it leaves the strand it grows from, so every point has an arrival time (path length from the origin).
      var yb = Math.max(0.15, base - 0.1), crawl = kind === 'crawler';
      var Lc = crawl ? 12 + 40 * r() : 2 + 5 * r(), o = [0, yb, 0], d0 = dirFlat(r, 0.04), e0 = add(o, d0, Lc);
      if (!crawl) e0[1] = Math.max(0.3, yb - (0.3 + 0.9 * r()));         // cloud to air: the channel sags out of the cloud into the clear air under it
      var mainP = clampY(strand(r, o, e0, crawl ? 0.012 : 0.03), 0.1, yb + 0.02);
      S.push({ pts: mainP, level: 0.9, t0: 0 });
      var mc = cumLen(mainP), nBr = crawl ? 6 + Math.floor(r() * 6) : 2 + Math.floor(r() * 3);
      for (i = 0; i < nBr; i++) {
        var j0 = Math.floor((crawl ? 0.05 + 0.9 * r() : 0.2 + 0.7 * r()) * (mainP.length - 1)), st0 = mainP[j0];
        var ang = (25 + 45 * r()) * Math.PI / 180 * (r() < 0.5 ? -1 : 1), cs = Math.cos(ang), sn = Math.sin(ang);
        var dd = [d0[0] * cs - d0[2] * sn, -0.02 - 0.12 * r(), d0[0] * sn + d0[2] * cs], dl = Math.hypot(dd[0], dd[1], dd[2]); dd = [dd[0] / dl, dd[1] / dl, dd[2] / dl];
        var Lb0 = crawl ? 2 + 7 * r() : 0.6 + 1.6 * r(), bp = clampY(strand(r, st0, add(st0, dd, Lb0), crawl ? 0.02 : 0.04), 0.1, yb + 0.02);
        S.push({ pts: bp, level: 0.55, branch: true, y0: st0[1], t0: mc[j0] });
      }
      var total = 0; S.forEach(function (sn2) { sn2.cum = cumLen(sn2.pts); total = Math.max(total, sn2.t0 + sn2.cum[sn2.cum.length - 1]); });
      var segsH = [];
      S.forEach(function (sn3) { for (var q = 0; q < sn3.pts.length - 1; q++) { var a1 = sn3.pts[q], b1 = sn3.pts[q + 1]; segsH.push((a1[0] + b1[0]) / 2, (a1[1] + b1[1]) / 2, (a1[2] + b1[2]) / 2, len3(sub(b1, a1))); } });
      return { strands: S, segs: segsH, H: H, cg: false, kind: kind, total: total, grow: total / LEADER_KMS, top: yb };
    }
    if (cg) {
      var top = [(r() - 0.5) * 2.4, H, (r() - 0.5) * 2.4], main = strand(r, top, [0, 0, 0], 0.035);
      S.push({ pts: main, level: 1 });
      var nIn = 3 + Math.floor(r() * 3);
      for (i = 0; i < nIn; i++) { var Li = 2 + 4 * r(); S.push({ pts: strand(r, top, add(top, dirFlat(r, 0.3), Li), 0.045), level: 0.35 }); }
      var nBr = 5;
      for (i = 0; i < nBr; i++) {
        var y0 = i < 3 ? (0.15 + 0.85 * r()) * base : base + (0.67 * H - base) * r(), idx = 0;
        while (idx < main.length - 1 && main[idx][1] > y0) idx++;
        var st = main[idx], Lb = clamp((0.3 + 0.6 * r()) * st[1], 0.3, 2.6), en = add(st, dirDown(r, 30, 70), Lb);
        if (en[1] < 0.02) en[1] = 0.02;
        var br = strand(r, st, en, 0.045); S.push({ pts: br, level: 0.45, branch: true, y0: st[1] });
        if (r() < 0.45) { var j = 1 + Math.floor(r() * (br.length - 2)); S.push({ pts: strand(r, br[j], add(br[j], dirDown(r, 30, 80), 0.6 * Lb * (0.5 + 0.5 * r())), 0.045), level: 0.2 }); }
      }
    } else {
      var Lh = 5 + 9 * r(), dir = dirFlat(r, 0.1), mid = [0, H, 0];
      var line = strand(r, add(mid, dir, -Lh / 2), add(mid, dir, Lh / 2), 0.045); S.push({ pts: line, level: 0.5 });
      for (i = 0; i < 8; i++) { var q = line[Math.floor(r() * line.length)]; S.push({ pts: strand(r, q, add(q, dirFlat(r, 1.2), 1 + 3 * r()), 0.045), level: 0.3 }); }
      var q2 = line[Math.floor(r() * line.length)]; S.push({ pts: strand(r, q2, add(q2, dirDown(r, 0, 25), 1.5 + 2 * r()), 0.045), level: 0.3 });
    }
    var segs = [];
    for (k = 0; k < S.length; k++) for (i = 0; i < S[k].pts.length - 1; i++) {
      var p = S[k].pts[i], q3 = S[k].pts[i + 1];
      segs.push((p[0] + q3[0]) / 2, (p[1] + q3[1]) / 2, (p[2] + q3[2]) / 2, len3(sub(q3, p)));
    }
    return { strands: S, segs: segs, H: H, cg: cg, kind: kind, total: 0, grow: 0, top: H };
  };
  // path length over straight length of the main strand (for the check in node)
  L.tortuosity = function (pts) { var s = 0; for (var i = 0; i < pts.length - 1; i++) s += len3(sub(pts[i + 1], pts[i])); return s / len3(sub(pts[pts.length - 1], pts[0])); };
  // The few points the shader draws: the main strand from 1.3 km above the cloud base to the ground, thinned to 26, and up to four branches that start below that, thinned to 5.
  // Output: array of { p: [x, y, z] (tree frame), w } where w < 0 on the first point of each strand.
  function thin(pts, n) { if (pts.length <= n) return pts.slice(); var o = [], k = (pts.length - 1) / (n - 1); for (var i = 0; i < n; i++) o.push(pts[Math.round(i * k)]); return o; }
  function visible(pts, ytop) {                             // the part of a strand that is under ytop, starting at the crossing
    var o = [], i;
    for (i = 0; i < pts.length; i++) {
      if (pts[i][1] <= ytop) { if (!o.length && i > 0) { var a = pts[i - 1], b = pts[i], f = (a[1] - ytop) / (a[1] - b[1]); o.push([a[0] + (b[0] - a[0]) * f, ytop, a[2] + (b[2] - a[2]) * f]); } o.push(pts[i]); }
    }
    return o;
  }
  function thinIdx(n, m) { if (n <= m) { var a = []; for (var i = 0; i < n; i++) a.push(i); return a; } var o = [], k = (n - 1) / (m - 1); for (var j = 0; j < m; j++) o.push(Math.round(j * k)); return o; }
  // Output: array of { p, w, tq }: w < 0 on the first point of a strand, |w| its brightness; tq 0..63 the point's arrival time as a share of the growth (0 for a CG channel, which appears at once).
  L.shaderPoints = function (tree, base) {
    var out = [], k;
    if (tree.kind === 'crawler' || tree.kind === 'air') {
      var mainS = tree.strands[0], brs0 = tree.strands.slice(1).sort(function (a, b) { return b.cum[b.cum.length - 1] - a.cum[a.cum.length - 1]; }).slice(0, 4), all = [mainS].concat(brs0);
      all.forEach(function (sn, si) {
        thinIdx(sn.pts.length, si ? 5 : 22).forEach(function (ix, j) {
          var w = si ? 0.55 : 0.9, tq = Math.round(63 * Math.min(1, (sn.t0 + sn.cum[ix]) / Math.max(tree.total, 1e-6)));
          out.push({ p: sn.pts[ix], w: j ? w : -w, tq: tq });
        });
      });
      return out;
    }
    var pos = tree.kind === 'pcg', ytop = pos ? 0.85 * tree.H : base + 1.3, main = visible(tree.strands[0].pts, ytop);
    // the main strand goes on up into the cloud as a dimmer line (cloud hides and scatters it): full brightness under the base, 0.2 at 1.3 km above it; a positive flash from a clear sky is lit all the way up
    thin(main, 26).forEach(function (p, j) { var f = pos ? 1 : 1 - 0.8 * Math.min(1, Math.max(0, (p[1] - base) / 1.3)); out.push({ p: p, w: j ? f : -f, tq: 0 }); });
    var yb = base + 0.35;
    var brs = tree.strands.filter(function (s) { return s.branch && s.y0 < yb - 0.05; }).sort(function (a, b) { return len3(sub(b.pts[b.pts.length - 1], b.pts[0])) - len3(sub(a.pts[a.pts.length - 1], a.pts[0])); }).slice(0, 4);
    for (k = 0; k < brs.length; k++) thin(visible(brs[k].pts, yb), 5).forEach(function (p, j) { out.push({ p: p, w: j ? 0.45 : -0.45, tq: 0 }); });
    return out;
  };

  // ---------- starting a flash ----------
  function groundAt(x, z) { try { var h = GC.Terrain.heightAt(x, z); return h > 0 ? h : 0; } catch (e) { return 0; } }
  function pickCell(fr, R, now) {
    var c = L.cell, ov = fr.ov || {};
    if (c && now < c.until) return c;
    var km, az, until, cx, cz;
    if (ov.stormKm != null) { km = +ov.stormKm; az = (ov.stormAz == null || ov.stormAz === 'view') ? R.cam.yaw : +ov.stormAz; until = Infinity; }
    else if (R.feature) { cx = R.feature.x; cz = R.feature.z; until = now + 240000; }
    else { km = 4 + 21 * Math.pow(Math.random(), 0.8); az = R.cam.yaw + (Math.random() - 0.5) * 140; until = now + 240000; }
    if (cx == null) { var a = az * Math.PI / 180; cx = R.cam.x + km * Math.sin(a); cz = R.cam.z - km * Math.cos(a); }
    L.cell = { x: cx, z: cz, until: until, fixed: ov.stormKm != null };
    return L.cell;
  }
  // o (optional, for GC.flash): { type, km, az, seed, t, hold, sound }
  L.start = function (fr, now, S, R, o) {
    var ov = fr.ov || {}, seed = o && o.seed != null ? o.seed : Math.floor(Math.random() * 1e9), r = mulberry(seed), x, z;
    var kind = L.pickKind(r, fr.cgFrac != null ? fr.cgFrac : 0.2, o && o.type ? o.type : ov.flashType), cg = kind === 'cg' || kind === 'pcg';
    if (o && o.km != null) { var a = (o.az == null || o.az === 'view' ? R.cam.yaw : +o.az) * Math.PI / 180; x = R.cam.x + o.km * Math.sin(a); z = R.cam.z - o.km * Math.cos(a); }
    else { var c = pickCell(fr, R, now), sg = c.fixed ? 1.2 : 2.5; x = c.x + gauss(r) * sg; z = c.z + gauss(r) * sg;
      if (kind === 'pcg') { var ap = r() * 2 * Math.PI, dp = 8 + 12 * r(); x += dp * Math.sin(ap); z -= dp * Math.cos(ap); }       // a positive flash can land far from the rain
      var d0 = Math.hypot(x - R.cam.x, z - R.cam.z); if (d0 < 0.4) { x = R.cam.x + (x - R.cam.x) / Math.max(d0, 1e-3) * 0.4; z = R.cam.z + (z - R.cam.z) / Math.max(d0, 1e-3) * 0.4; } }
    var gF = groundAt(x, z), alt = R.cam.alt, base = Math.max(0.3, (fr.base || 1.5) - gF);          // cloud base above the ground under the flash
    var tree = L.makeTree(seed + 17, kind, base), st = L.makeStrokes(r, kind, !!(o && o.fixedStrokes), tree.grow);
    var f = { cg: cg, kind: kind, pFix: o && o.progress != null ? 63 * o.progress : null, vis: kind !== 'ic', grow: tree.grow, lineA: kind === 'crawler' ? 0.2 : kind === 'air' ? 0.25 : 0, P: st.P, C: st.C, end: st.end, seed: seed, x: x, z: z, gF: gF, t: 0, hold: !!(o && o.hold), tree: tree, base: base, hd: Math.hypot(x - R.cam.x, z - R.cam.z) };
    // sound: the channel's segments as the listener sees them (the listener stands on ground at about the camera's height)
    var dx = x - R.cam.x, dz = z - R.cam.z, oy = Math.max(0, alt - groundAt(R.cam.x, R.cam.z)), segs = new Float32Array(tree.segs.length), i, rmin = 1e9;
    for (i = 0; i < segs.length; i += 4) { segs[i] = dx + tree.segs[i]; segs[i + 1] = tree.segs[i + 1] + gF - groundAt(R.cam.x, R.cam.z) - oy; segs[i + 2] = dz + tree.segs[i + 2]; segs[i + 3] = tree.segs[i + 3]; rmin = Math.min(rmin, Math.hypot(segs[i], segs[i + 1], segs[i + 2])); }
    f.km = rmin; f.segs = segs;
    var rain = S.frame && S.frame.precip && S.frame.precip[0] === 1 ? clamp(S.frame.precip[1], 0, 1) : 0;
    var res = GC.Audio.thunder(rmin, segs, { T: fr.T, rain: rain, yaw: R.cam.yaw, silent: !!(o && o.hold && !o.sound) });
    var topY = 0; for (i = 1; i < segs.length; i += 4) topY = Math.max(topY, segs[i] + groundAt(R.cam.x, R.cam.z) + oy);
    var east = x - R.cam.x, north = -(z - R.cam.z);
    L.th = { km: rmin, at: now + res.delay * 1000, t0: now, heard: res.heard, len: res.len, delay: res.delay, env: res.env, kind: kind, east: east, north: north, up: topY - gF, bearing: (Math.atan2(east, north) * 180 / Math.PI + 360) % 360, ph: [r() * 6.28, r() * 6.28] };
    S.bolts = (S.bolts || 0) + 1;
    L.fl = f; L.hold = f.hold;
    f.t = o && o.t ? o.t : 0;
    L.refresh(f.hold ? 1 / 60 : 0);
    return f;
  };
  // the light curve at this moment: for a held flash the mean over one 60 Hz frame starting at f.t; for a playing flash the mean over the frame just passed
  L.refresh = function (dt) {
    var f = L.fl; if (!f) { L.cur.g = 0; L.cur.line = 0; return; }
    var a = f.t, b = f.t + (dt || 1 / 60);
    L.cur.g = L.flashMean(f, a, b, TAU_CLOUD, 1);
    L.cur.line = L.lineMean(f, a, b);
  };
  // the channel's brightness over [a, b]: pulses (and the CG plateaus at half), plus for a horizontal kind a steady glow while it grows and a little after
  L.lineMean = function (f, a, b) {
    if (!f.vis) return 0;
    if (f.cg) return L.flashMean(f, a, b, TAU_LINE, 0.5);
    var hi = Math.min(b, f.grow + 0.08), lo = Math.max(a, 0);
    return L.flashMean(f, a, b, TAU_LINE, 0) + (hi > lo && b > a ? f.lineA * (hi - lo) / (b - a) : 0);
  };
  L.clear = function () { L.fl = null; L.hold = false; L.cur.g = 0; L.cur.line = 0; };

  // Called each frame by js/app.js: dt wall-clock seconds, playing: the time lapse is running. Returns true when the picture changed (a flash is on).
  L.step = function (dt, now, S, R, playing) {
    L.R = R; if (dt <= 0) return false;
    var fr = S.frame && S.frame.ph && S.frame.ph.lightning, dirty = false;
    if (!L.fl && playing && fr && fr.rate > 0 && Math.random() < L.startChance(fr.rate, Math.min(dt, 0.25), now / 1000)) L.start(fr, now, S, R, null);
    var f = L.fl;
    if (f && !f.hold) {
      var a = f.t; f.t += Math.min(dt, 0.25);
      if (f.t > f.end) L.clear(); else { L.cur.g = L.flashMean(f, a, f.t, TAU_CLOUD, 1); L.cur.line = L.lineMean(f, a, f.t); }
      dirty = true;
    }
    return dirty;
  };
  var KIND_LABEL = { cg: 'cloud to ground', pcg: 'positive, to the ground', ic: 'inside the cloud', crawler: 'crawling under the cloud', air: 'cloud to air' };
  L.where = function (th) { return KIND_LABEL[th.kind] + ', ' + th.km.toFixed(th.km < 10 ? 1 : 0) + ' km ' + (GC.compass ? GC.compass(th.bearing) : Math.round(th.bearing) + '°') + (th.up > 0.05 ? ', up to ' + th.up.toFixed(1) + ' km high' : ''); };
  L.pill = function (now) {
    var th = L.th; if (!th) return '';
    if (!th.heard) return now < th.t0 + 6000 ? ' · ⚡ ' + L.where(th) + ', too far to hear' : '';
    if (now > th.at + 1500) return '';
    return ' · ⚡ ' + L.where(th) + ', thunder ' + (now < th.at ? 'in ' + Math.ceil((th.at - now) / 1000) + ' s' : 'now');
  };
  // Screen shake when the thunder arrives (research/lightning/05): degrees to add to the camera's yaw and pitch. Made-up falloff: 0.9 degrees at 0.2 km, e-fold every 1.1 km, following the sound's own envelope.
  L.shakeAmp = function (km) { var a = 0.9 * Math.exp(-(km - 0.2) / 1.1); return km < 5 && a > 0.02 ? Math.min(a, 1.2) : 0; };
  L.shake = function (now) {
    var th = L.th, on = GC.settings && +GC.settings.shake !== 0 && !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (!th || !on || !th.heard || !th.env) return [0, 0];
    var tau = (now - th.at) / 1000, A = L.shakeAmp(th.km); if (A <= 0 || tau < 0 || tau > th.len) return [0, 0];
    var e = th.env[Math.min(th.env.length - 1, Math.floor(tau / 0.1))] || 0, k = A * e * Math.min(1, tau / 0.05);
    return [k * Math.sin(2 * Math.PI * 7 * tau + th.ph[0]), 0.8 * k * Math.sin(2 * Math.PI * 11 * tau + th.ph[1])];
  };
  L.info = function () {
    var f = L.fl, fr = L.R && GC.state && GC.state.frame && GC.state.frame.ph && GC.state.frame.ph.lightning;
    var th = L.th;
    return { on: !!f, cg: f ? f.cg : null, kind: f ? f.kind : null, grow: f ? +f.grow.toFixed(3) : null, where: th ? { east: +th.east.toFixed(2), north: +th.north.toFixed(2), up: +th.up.toFixed(2), bearing: +th.bearing.toFixed(0) } : null, km: f ? +f.km.toFixed(2) : null, hd: f ? +f.hd.toFixed(2) : null, seed: f ? f.seed : null, t: f ? +f.t.toFixed(3) : null, hold: L.hold,
      strokes: f ? f.P.length : 0, glow: +L.cur.g.toFixed(3), line: +L.cur.line.toFixed(3), rate: fr ? +fr.rate.toFixed(2) : null, cgFrac: fr ? +fr.cgFrac.toFixed(3) : null,
      ratio: fr ? +fr.ratio.toFixed(2) : null, thunder: L.th ? { km: +L.th.km.toFixed(2), delay: +L.th.delay.toFixed(1), heard: L.th.heard, len: +L.th.len.toFixed(1) } : null };
  };
  // Debug hook (not a button): GC.flash({ type: 'cg' | 'pcg' | 'ic' | 'crawler' | 'air', km, az: 'view' | degrees, seed, t, hold, sound, progress (0..1: freeze a growing channel part way) }). hold freezes the light curve at t seconds (default 0: the first stroke's peak), so the still view redraws sharp with the flash on.
  // Without hold it plays once at real speed. GC.flash.clear() removes it.
  GC.flash = function (o) {
    o = o || {}; var S = GC.state, R = GC.Renderer, fr = S.frame && S.frame.ph && S.frame.ph.lightning || { T: 20, cgFrac: 0.2, base: 1.5 };
    L.R = R; L.start(fr, performance.now(), S, R, { type: o.type || 'cg', km: o.km != null ? o.km : 5, az: o.az, seed: o.seed != null ? o.seed : 1, fixedStrokes: true, t: o.t || 0, hold: !!o.hold, sound: !!o.sound });
    S.dirty = true; return L.info();
  };
  GC.flash.clear = function () { L.clear(); if (GC.state) GC.state.dirty = true; };

  // ---------- the phenomenon ----------
  var NOTE = 'What this is not: not a count or a forecast of strikes, and not where lightning will really fall. The page draws a storm of the size and busyness the rule gives, in the direction it picks; the real flashes of that hour, if any, are elsewhere. Not drawn: sprites and jets above the cloud, upward lightning, ball lightning, the stepped leader, light on the ground, hail and wind noise, and sound bent by wind and temperature layers.';

  GC.Phenomena.register({
    id: 'lightning', name: 'Lightning and thunder',
    // uFlashG: cloud glow, times the cloud's ambient light. uFlashPos: the flash on the ground (km east, km south of the camera). uFlashB: (points in uBolt, line brightness, 0 CG / 1 IC, height of the glow's centre in km).
    // uFlashCone: direction of the bolt and cos of its half angle (the early out). uFlashT: the colour of the light. uBolt: the channel, (x, y, z) km from the camera, w < 0 starts a strand, |w| = brightness + 2 x (arrival step 0..63). uFlashP: the growth so far, in the same steps (63 = all of it).
    uniforms: { uFlashG: 'float', uFlashPos: 'vec2', uFlashB: 'vec4', uFlashCone: 'vec4', uFlashT: 'vec3', uFlashP: 'float', uBolt: 'vec4[' + NB + ']' },
    glsl: {
      funcs: `
// Light a flash adds to cloud or rain at (xz relative to the camera, height h above the sea): a ratio of the thing's own ambient light, widest for a cloud flash (1/e radius 5.5 km, IC 8 km).
vec3 flashGlow(vec2 xz, float h, float hn) {
  if (uFlashG < 0.001) return vec3(0.0);
  vec2 fd = xz - uFlashPos; float dy = (h - uFlashB.w) * 0.6; float r2 = dot(fd, fd) + dy * dy;
  float rr = mix(30.0, 64.0, uFlashB.z);
  float lamb = dot((uAmbBot + uAmbTop) * 0.5, vec3(0.2126, 0.7152, 0.0722));      // the flash is blue-white whatever the colour of the sky: scale by the ambient LIGHT, not its colour
  float shape = exp(-r2 / rr) + (1.0 - uFlashB.z) * 0.8 * exp(-r2 / 4.0);          // a CG flash is brightest around its channel
  return lamb * uFlashG * uFlashT * shape * (0.45 + 0.55 * hn);
}
// The channel under the cloud: for each segment the point nearest to the ray, a bright core one pixel wide and a faint wide glare. Reddened by the air between.
vec3 boltCh(vec3 rd, float tMax) {
  if (uFlashB.x < 2.0 || uFlashB.y < 0.002 || dot(rd, uFlashCone.xyz) < uFlashCone.w) return vec3(0.0);
  float g = 0.0; float tb = 1.0;
  for (int i = 0; i < ${NB - 1}; i++) {
    if (float(i) + 1.0 >= uFlashB.x) break;
    vec4 b = uBolt[i + 1]; if (b.w < 0.0) continue;
    float tq = floor(b.w * 0.5); float wgt = b.w - 2.0 * tq;                       // the leader has to have reached this point (CG channels have tq 0: all at once)
    if (tq > uFlashP) continue;
    vec3 A = uBolt[i].xyz; vec3 e = b.xyz - A;
    float ee = dot(e, e); float de = dot(rd, e); float dA = dot(rd, A);
    float s = clamp((de * dA - dot(e, A)) / max(ee - de * de, 1.0e-8), 0.0, 1.0);
    vec3 Pp = A + s * e; float t = dot(rd, Pp);
    if (t <= 0.0 || t > tMax) continue;
    vec3 q = Pp - t * rd; float d2 = dot(q, q); float w = 0.002 + t * uPix * 0.75;
    float v = wgt * (1.0 + 1.6 * smoothstep(uFlashP - 4.0, uFlashP, tq) * step(uFlashP, 62.5)) * (exp(-d2 / (w * w)) + 0.02 * exp(-d2 / (w * w * 25.0)));     // the head of a growing channel is brighter
    if (v > g) { g = v; tb = t; }
  }
  return uFlashT * g * uFlashB.y * 5.0 / max(uExposure, 0.3) * exp(-tb * uFogK);
}`,
      veil: `
  if (uFlashG > 0.001) extra += a * 0.8 * flashGlow(vec2(rd.x * tc, rd.z * tc), uAlt + rd.y * tc, 1.0) * fog;      // a flash lights the rain too`,
      under: `
  if (uFlashB.y > 0.002) ucol += mix(1.0, utr, 0.6) * boltCh(rd, tMax);                                              // the bolt, dimmed by the rain in front of it`
    },

    prepare: function (c) {
      var wx = c.wx, ov = c.ov || {}, code = c.code, storm = c.storm, flashy = c.flashy;
      var cape = wx.cape == null ? (code >= 95 ? 2000 : code >= 80 && code <= 82 ? 900 : 100) : wx.cape, P = wx.precip || 0;
      var raw = L.rawRate(cape, P, code), rate = flashy ? L.rate(cape, P, code) : 0, hand = !!ov.lightning && !storm;
      if (hand) rate = clamp(raw, 1.5, 40);                                // hand-set lightning with no storm in the data: a quiet storm
      if (ov.stormRate != null) rate = +ov.stormRate;                      // a scene may set its own busyness (flashes a minute): the rule uses the rain at the camera, and a storm 30 km away is not raining here
      L.cell = null; if (L.fl && !L.hold) L.clear();                       // a new model (new place, new adjust): a new cell
      var Z = L.icRatio(c.place.lat), cgF = 1 / (1 + Z), st = { rate: rate, cgFrac: cgF, T: wx.t != null ? wx.t : 20, cape: cape, P: P, ov: ov, base: c.lowBase, hand: hand };
      if (flashy) {
        var k = code >= 99 ? 2.5 : code === 96 ? 1.8 : 1;
        c.R.push({ icon: '⚡', head: 'Lightning', text: '✅ ' + (hand ? 'Set by hand in the Weather maker: the data has no thunderstorm, so this is drawn as a quiet storm (about ' + rate.toFixed(1) + ' flashes a minute). ' :
          'the data allows it: ' + (storm ? 'thunderstorm code ' + code : 'very unstable air with rain') + ', CAPE ' + Math.round(cape) + ' J/kg and ' + P.toFixed(1) + ' mm in the hour, so about ' + (rate < 10 ? rate.toFixed(1) : Math.round(rate)) + ' flashes a minute (rule: 0.4 × CAPE in kJ/kg × rain in mm/h, up to 40' + (k > 1 ? ', × ' + k + ' for hail' : '') + '). ') +
          'About 1 flash in ' + (1 + Z).toFixed(0) + ' reaches the ground at this latitude; the rest stay in the cloud: most light it from within, some run along its base (a crawler grows at about 260 km/s) and a few end in clear air; the page draws them all. About 1 ground flash in 10 is positive, one long stroke that can land far from the rain. ' +
          'Made-up: where each flash strikes, which kind it is (the shares of crawler and cloud-to-air flashes are guesses), the branching shape of the channel, the number of strokes, and the sound. No weather feed reports these. ' +
          'Thunder comes about 3 seconds per kilometre after the flash (a little faster in warm air) and is not heard beyond about ' + GC.Audio.phys.HEARD_KM + ' km: those flashes are seen only (so-called "heat lightning"). ' +
          'Flashes are hard to see in daylight: the glow is measured against the cloud\'s own light, so it shows at dusk and at night; the bolt itself stays visible. ' + NOTE });
      } else if (c.covLow > 0.3 || P > 0.3 || cape > 800) {
        c.R.push({ icon: '⚡', head: 'Lightning', text: '❌ no thunderstorm in the data: the air is not unstable enough for one (CAPE ' + Math.round(cape) + ' J/kg, weather code ' + code + '). Switch "Lightning and thunder" on in the Weather maker to see how one looks. ' + NOTE });
      }
      return st;
    },

    frame: function (st, c, simT) {
      var f = L.fl, R = L.R || { cam: { x: 0, z: 0, alt: 0.002 } }, cam = R.cam, out = { rate: st.rate, cgFrac: st.cgFrac, T: st.T, ov: st.ov, base: st.base, ratio: 0, uFlashG: 0, uFlashPos: [0, 0], uFlashB: [0, 0, 0, 3], uFlashP: 63, uFlashCone: [0, 1, 0, -1], uFlashT: [0.78, 0.84, 1.0] };
      if (!f) return out;
      var el = GC.Sun.pos(c.ms + simT * 1000, c.place.lat, c.place.lon).el, ratio = L.ratio(el, f.cg), dx = f.x - cam.x, dz = f.z - cam.z, km = Math.hypot(dx, dz);
      out.ratio = ratio;
      out.uFlashG = ratio * L.cur.g;
      out.uFlashPos = [dx, dz];
      var warm = clamp((km - 8) / 40, 0, 1);                                  // far flashes are warmer: the air has taken the blue (the page's haze adds more)
      out.uFlashT = [0.78 + 0.22 * warm, 0.84 - 0.06 * warm, 1.0 - 0.45 * warm];
      out.uFlashB = [0, 0, f.cg ? 0 : 1, f.cg ? 3.0 : f.vis ? f.base + 0.5 : 6.0]; out.uFlashP = 63;
      if (f.vis && L.cur.line > 0.002) {
        var pts = L.shaderPoints(f.tree, f.base), n = Math.min(pts.length, NB), arr = L.boltArr || (L.boltArr = new Float32Array(4 * NB)), i, sx = 0, sy = 0, sz = 0, dirs = [], mx = 0;
        for (i = 0; i < n; i++) {
          var p = pts[i].p, X = dx + p[0], Z = dz + p[2], Y = f.gF + p[1] - (X * X + Z * Z) / (2 * 6371) - cam.alt, l = Math.sqrt(X * X + Y * Y + Z * Z) || 1;
          arr[4 * i] = X; arr[4 * i + 1] = Y; arr[4 * i + 2] = Z; arr[4 * i + 3] = (pts[i].w < 0 ? -1 : 1) * (Math.abs(pts[i].w) + 2 * pts[i].tq); dirs.push([X / l, Y / l, Z / l]); sx += X / l; sy += Y / l; sz += Z / l;
        }
        var sl = Math.sqrt(sx * sx + sy * sy + sz * sz) || 1, cx = sx / sl, cy = sy / sl, cz = sz / sl, cmin = 1;
        for (i = 0; i < n; i++) cmin = Math.min(cmin, dirs[i][0] * cx + dirs[i][1] * cy + dirs[i][2] * cz);
        var half = Math.acos(clamp(cmin, -1, 1)) + 0.08;
        out.uFlashCone = [cx, cy, cz, half > 1.5 ? -1 : Math.cos(half)];
        out.uBolt = arr; out.uFlashB = [n, L.cur.line * LINE_GAIN, f.cg ? 0 : 1, f.cg ? 3.0 : f.base + 0.5];
        out.uFlashP = f.pFix != null ? f.pFix : f.grow > 0 && !f.hold ? clamp(63 * f.t / f.grow, 0, 63) : 63;
      }
      return out;
    },

    presets: [
      { id: 'lightning-distant', icon: '⚡', name: 'Distant storm flickering at dusk', level: 'Low, growing tall', sun: 'dusk', ov: { lightning: true, stormKm: 14, stormAz: 'view', stormRate: 3, precip: 'none', shuffle: 1 }, cam: { alt: 0.002, pitch: 7, toward: 'away' },
        text: 'A storm 14 km away. Flashes inside the cloud light it up for a moment from within: no bolt, no sharp thunder, only a flicker and, about 40 seconds later, a faint far rumble. Called sheet lightning. Beyond about 24 km the thunder is not heard at all (the old name "heat lightning" is just a storm too far to hear) and the status line says so. Play the time lapse and wait: flashes come about once every 20 seconds.',
        wx: GC.wx({ low: 0.5, high: 0.45, code: 95, cape: 2200, t: 24, td: 18, precip: 3, gust: 14 }) },
      { id: 'lightning-near', icon: '⚡', name: 'A near cloud-to-ground flash', level: 'Ground to the top of the weather', sun: 'dusk', ov: { lightning: true, stormKm: 2.5, stormAz: 'view', flashType: 'cg', precipShare: 0.8, shuffle: 5 }, cam: { alt: 0.002, pitch: 14, toward: 'away' },
        text: 'A flash 2.5 km away: a branching channel from the cloud base to the ground, three or four strokes 60 milliseconds apart (you see a flicker), and thunder 7 seconds later with a sharp crack before the rumble. The branches, the strokes and the sound are made up.',
        wx: GC.wx({ low: 0.7, high: 0.4, code: 96, cape: 3000, t: 26, td: 21, precip: 10, gust: 20 }) },
      { id: 'lightning-sheet', icon: '🌩️', name: 'Lightning inside the cloud', level: 'Low, growing tall', sun: 'el-20', ov: { lightning: true, stormKm: 12, stormAz: 'view', flashType: 'ic', shuffle: 9 }, cam: { alt: 0.002, pitch: 28, toward: 'away' },
        text: 'Most lightning never leaves the cloud. A flash inside lights the whole cloud from within for a few tenths of a second, with no bolt to see. Of ten flashes, six to eight look like this. At a place that never gets this dark (summer, high latitude) the scene falls back to noon: use a lower latitude.',
        wx: GC.wx({ low: 0.6, high: 0.5, code: 95, cape: 2000, t: 22, td: 17, precip: 2 }) },
      { id: 'lightning-anvil', icon: '⛈️', name: 'Anvil, rain and lightning at night', level: 'Ground to the top of the weather', sun: 'el-20', ov: { lightning: true, stormKm: 8, stormAz: 'view', precipShare: 0.8, shuffle: 11 }, cam: { alt: 0.002, pitch: 20, toward: 'away' },
        text: 'A thunderstorm 8 km away at night: the anvil spreads out in the lit sky, rain hangs under the base, flashes light up cloud and rain by turns, bolts reach down through the rain and thunder rolls in 23 seconds later.',
        wx: GC.wx({ low: 0.75, high: 0.6, code: 99, cape: 3400, t: 28, td: 22, precip: 9, gust: 24, w300: { s: 40, d: 250 } }) },
      { id: 'lightning-crawler', icon: '🕷️', name: 'Crawler: lightning along the cloud base', level: 'Low and high', sun: 'el-20', ov: { lightning: true, stormKm: 6, stormAz: 'view', flashType: 'crawler', precipShare: 0.3, shuffle: 11 }, cam: { alt: 0.002, pitch: 16, toward: 'away' },
        text: 'Spider lightning, or an anvil crawler: a branching channel that runs sideways under the cloud base for tens of kilometres and grows across the sky at about 260 km a second (a few hundredths of a second for each ten kilometres), with a flicker as it goes. It comes late in a big storm, from the wide layer of charge in the spreading anvil. The thunder is a long rolling rumble because the channel is long. The shape and the speed are modelled from measurements; where and when it forms is made up.',
        wx: GC.wx({ low: 0.7, high: 0.65, code: 95, cape: 2600, t: 26, td: 20, precip: 3, gust: 18, w300: { s: 40, d: 250 } }) },
      { id: 'lightning-cloud-air', icon: '〰️', name: 'A flash from the cloud into clear air', level: 'Low', sun: 'el-20', ov: { lightning: true, stormKm: 5, stormAz: 'view', flashType: 'air', precipShare: 0.3, shuffle: 11 }, cam: { alt: 0.002, pitch: 16, toward: 'away' },
        text: 'A cloud-to-air flash: a channel leaves the cloud base, bends through the air beside the storm and stops in mid-air without reaching the ground. They are common in the clear air at the edge of a storm and often taken for a bolt that missed.',
        wx: GC.wx({ low: 0.7, high: 0.65, code: 95, cape: 2600, t: 26, td: 20, precip: 3, gust: 18, w300: { s: 40, d: 250 } }) },
      { id: 'lightning-positive', icon: '➕', name: 'Positive flash far from the rain', level: 'Ground to the anvil', sun: 'dusk', ov: { lightning: true, stormKm: 8, stormAz: 'view', flashType: 'pcg', precipShare: 0.3, shuffle: 5 }, cam: { alt: 0.002, pitch: 14, toward: 'away' },
        text: 'About one ground flash in ten is positive: a single stroke with a long continuing current, from the top of the storm or its anvil. It can land more than 25 miles (40 km) from the rain, out of a sky that looks clear overhead: the "bolt from the blue". Here it lands 8 to 20 km from the storm.',
        wx: GC.wx({ low: 0.6, high: 0.5, code: 96, cape: 3000, t: 26, td: 21, precip: 6, gust: 20 }) }
    ]
  });
})();
