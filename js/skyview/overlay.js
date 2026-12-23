/* Generate Clouds, night sky page — what is drawn over the engine's picture: compass letters, constellation lines and
   names (dashed, as on the cloud page), star and planet names, deep-sky objects, meteor radiants, and the arrow to something
   being looked for. The projection is the engine's own (a flat picture, js/shader.js), so lines sit on their stars. */
(function () {
  'use strict';
  var GC = window.GC = window.GC || {};
  var A = GC.Astro, rad = GC.rad, deg = GC.deg;
  var V = GC.SkyOverlay = {};
  var FONT = 'px system-ui, -apple-system, "Segoe UI", sans-serif';

  // Screen place (CSS px) of an east-north-up direction, or null when it is behind or far off to the side.
  V.project = function (sc, v) {
    var b = sc.basis, z = A.dot(v, b.f);
    if (z < 0.12) return null;
    var k = sc.scale / z;
    return [sc.w / 2 + A.dot(v, b.r) * k, sc.h / 2 - A.dot(v, b.u) * k, z];
  };
  function onScreen(sc, p, m) { return p && p[0] > -m && p[0] < sc.w + m && p[1] > -m && p[1] < sc.h + m; }

  // A line through directions; parts below the horizon are fainter, or left out.
  function path(ctx, sc, pts, alpha) {
    for (var pass = 0; pass < (sc.opt.see ? 2 : 1); pass++) {
      var pen = null;
      ctx.globalAlpha = alpha * (pass ? 0.3 : 1); ctx.beginPath();
      for (var i = 0; i < pts.length; i++) {
        var v = pts[i], below = v[2] < -0.002, p = (pass ? below : !below) ? V.project(sc, v) : null;
        if (p && pen && (onScreen(sc, p, 200) || onScreen(sc, pen, 200))) ctx.lineTo(p[0], p[1]); else if (p) ctx.moveTo(p[0], p[1]);
        pen = p;
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  function circle(step, f) { var out = []; for (var a = 0; a <= 360; a += step) out.push(f(a)); return out; }

  // Labels: collected, then placed most important first, skipping any that would sit on another.
  var labels, boxes, widths = {};
  function label(x, y, text, size, colour, rank, opt) { labels.push({ x: x, y: y, text: text, size: size, colour: colour, rank: rank, opt: opt || {} }); }
  // The box a label would take at a point, or null if another label is there.
  function free(x, y, w, size) {
    var x0 = x - w / 2, y0 = y - size * 0.6;
    for (var j = 0; j < boxes.length; j++) { var b = boxes[j]; if (x0 < b[0] + b[2] + 4 && x0 + w + 4 > b[0] && y0 < b[1] + b[3] + 2 && y0 + size + 2 > b[1]) return null; }
    return [x0, y0, w, size];
  }
  function place(ctx, sc) {
    labels.sort(function (a, b) { return a.rank - b.rank; });
    var used = {};                                                // one label for each name
    for (var i = 0; i < labels.length; i++) {
      var L = labels[i], font = (L.opt.bold ? '700 ' : '600 ') + L.size + FONT, name = L.text.toUpperCase();
      if (used[name]) continue;
      ctx.font = font;
      var key = font + L.text, w = widths[key] || (widths[key] = ctx.measureText(L.text).width);
      var y = L.y, spot = free(L.x, y, w, L.size);
      if (!spot && L.opt.other != null) { y = L.opt.other; spot = free(L.x, y, w, L.size); }     // the other side of its point
      if (!spot || spot[0] > sc.w || spot[0] + w < 0 || spot[1] > sc.h || spot[1] + L.size < 0) continue;
      boxes.push(spot); used[name] = true;
      ctx.fillStyle = L.colour; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(0,0,0,0.85)'; ctx.shadowBlur = 4; ctx.fillText(L.text, L.x, y); ctx.shadowBlur = 0;
    }
  }

  function symbol(ctx, x, y, code, r) {
    ctx.beginPath();
    if (code === 's' || code === 'e' || code === 'i') ctx.ellipse(x, y, r * 1.35, r * 0.7, -0.6, 0, Math.PI * 2);
    else if (code === 'sfr' || code === 'rn' || code === 'snr' || code === 'pn') ctx.rect(x - r * 0.85, y - r * 0.85, r * 1.7, r * 1.7);
    else { ctx.setLineDash([2, 2.5]); ctx.arc(x, y, r, 0, Math.PI * 2); }
    ctx.stroke(); ctx.setLineDash([]);
  }
  // The Moon's face: the lit part turned toward the Sun on the screen.
  function moonDisc(ctx, x, y, r, illum, toward) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(toward);
    ctx.fillStyle = 'rgba(70,78,100,0.92)'; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f4f1e6'; ctx.beginPath(); ctx.arc(0, 0, r, -Math.PI / 2, Math.PI / 2, false);
    ctx.ellipse(0, 0, r * Math.abs(1 - 2 * illum), r, 0, Math.PI / 2, -Math.PI / 2, illum < 0.5);
    ctx.fill(); ctx.restore();
  }

  V.draw = function (ctx, sc) {
    var opt = sc.opt, K = sc.K, cat = A.catalog();
    function eq(v) { return A.mul(K, v); }
    function seen(v) { return v[2] > -0.005 || opt.see; }
    ctx.setTransform(sc.dpr, 0, 0, sc.dpr, 0, 0); ctx.clearRect(0, 0, sc.w, sc.h);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    labels = []; boxes = (sc.reserved || []).slice();             // no names under the page's own buttons and heading
    var dayDim = 1 - 0.35 * sc.day;
    if (opt.see) {                                               // the engine's ground hides what is under it: mark those stars here
      ctx.fillStyle = '#cfe0ff';
      for (var n = 0; n < cat.stars.length && cat.stars[n].mag <= 4.5; n++) {
        var under = eq(cat.stars[n].v), at = under[2] < 0 && V.project(sc, under);
        if (onScreen(sc, at, 5)) { ctx.globalAlpha = 0.55; ctx.beginPath(); ctx.arc(at[0], at[1], Math.max(0.8, 2.4 - 0.4 * cat.stars[n].mag), 0, Math.PI * 2); ctx.fill(); }
      }
      ctx.globalAlpha = 1;
    }

    // grid, the Sun's path and the celestial equator
    if (opt.grid) {
      ctx.lineWidth = 1; ctx.strokeStyle = 'rgb(130,150,190)';
      [30, 60].forEach(function (h) { path(ctx, sc, circle(5, function (a) { return A.enu(h, a); }), 0.3); });
      for (var az = 0; az < 360; az += 45) { var line = []; for (var h = 0; h <= 88; h += 4) line.push(A.enu(h, az)); path(ctx, sc, line, 0.25); }
      ctx.strokeStyle = 'rgb(255,190,90)';
      var e = rad(23.4393), ecl = circle(3, function (l) { var c = Math.cos(rad(l)), s = Math.sin(rad(l)); return eq([c, s * Math.cos(e), s * Math.sin(e)]); });
      path(ctx, sc, ecl, 0.55);
      ctx.strokeStyle = 'rgb(110,220,200)';
      path(ctx, sc, circle(3, function (a) { return eq(A.equ(a, 0)); }), 0.45);
    }
    if (opt.see) { ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgb(150,170,200)'; path(ctx, sc, circle(3, function (a) { return A.enu(0, a); }), 0.7); }
    [['N', 0], ['NE', 45], ['E', 90], ['SE', 135], ['S', 180], ['SW', 225], ['W', 270], ['NW', 315]].forEach(function (d) {
      var p = V.project(sc, A.enu(2.2, d[1]));
      if (p) label(p[0], p[1], d[0], d[0].length === 1 ? 17 : 13, d[0] === 'N' ? '#ff9d8a' : '#cfe0ff', 0, { bold: true });
    });

    // constellations
    cat.constellations.forEach(function (c) {
      if (opt.lines) {
        ctx.lineWidth = c.rank === 1 ? 1.4 : 1.1; ctx.strokeStyle = sc.day > 0.5 ? '#fff' : 'rgb(214,232,255)'; ctx.setLineDash([6, 5]);
        c.lines.forEach(function (ln) { path(ctx, sc, ln.map(eq), c.rank === 1 ? 0.55 : c.rank === 2 ? 0.45 : 0.34); });
        ctx.setLineDash([]);
      }
      if (opt.names) {
        var v = eq(c.v), p = seen(v) && V.project(sc, v);
        if (p) label(p[0], p[1], c.name, c.rank === 1 ? 15 : 13, 'rgba(230,240,255,' + (v[2] < 0 ? 0.4 : 0.85) + ')', 3 + c.rank);
      }
    });

    // star names: the famous ones, more of them when zoomed in
    if (opt.starNames) {
      var faint = sc.fov < 35 ? 4 : sc.fov < 55 ? 2.8 : 1.7;
      for (var i = 0; i < cat.stars.length && cat.stars[i].mag <= faint; i++) {
        var s = cat.stars[i];
        if (!s.name || s.mag > sc.lim) continue;
        var sv = eq(s.v), sp = seen(sv) && V.project(sc, sv);
        if (sp) label(sp[0], sp[1] + 13, s.name, 12, 'rgba(255,255,255,' + (sv[2] < 0 ? 0.35 : 0.8) + ')', 4.5 + s.mag * 0.2);
      }
    }

    // deep-sky objects (none can be seen in daylight)
    if (opt.deep && sc.day < 0.5) {
      ctx.lineWidth = 1.2;
      cat.messier.forEach(function (m) {
        if (sc.fov > 45 && m.mag > 5 && m.name !== 'M31' && m.name !== 'M42') return;
        var v = eq(m.v), p = seen(v) && V.project(sc, v);
        if (!onScreen(sc, p, 10)) return;
        ctx.strokeStyle = 'rgba(140,235,205,' + (v[2] < 0 ? 0.35 : 0.8) * dayDim + ')';
        symbol(ctx, p[0], p[1], m.code, 5.5);
        label(p[0], p[1] + 14, sc.fov < 45 && m.common ? m.name + ' ' + m.common : m.name, 11, 'rgba(160,240,215,0.85)', 8 + m.mag * 0.05);
      });
    }

    if (sc.day < 0.5) sc.showers.forEach(function (sh) {
      var v = eq(sh.v), p = seen(v) && V.project(sc, v);
      if (!onScreen(sc, p, 20)) return;
      ctx.strokeStyle = 'rgba(255,214,120,0.9)'; ctx.lineWidth = 1.3; ctx.beginPath();
      for (var k = 0; k < 8; k++) { var a = k * Math.PI / 4; ctx.moveTo(p[0] + Math.cos(a) * 5, p[1] + Math.sin(a) * 5); ctx.lineTo(p[0] + Math.cos(a) * 12, p[1] + Math.sin(a) * 12); }
      ctx.stroke();
      label(p[0], p[1] + 22, sh.name + ' meteors', 12, '#ffd678', 2.6);
    });

    // planets: the engine draws the point at night; otherwise (by day, below the ground, or before the full picture) a dot here
    if (opt.planets) sc.planets.forEach(function (pl) {
      var p = seen(pl.dir) && V.project(sc, pl.dir);
      if (!onScreen(sc, p, 20)) return;
      var r = GC.clamp(4.6 - pl.mag * 0.7, 3, 7.5), col = 'rgb(' + pl.colour.map(function (c) { return Math.round(c * 255); }).join(',') + ')';
      if (!(sc.engine && pl.alt > 0.5 && (!opt.daylight || sc.sunAlt < -8))) {
        ctx.globalAlpha = (pl.alt < 0 ? 0.45 : 1) * (sc.day > 0.6 && pl.mag > -3 ? 0.55 : 1);
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(p[0], p[1], r * 0.7, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      }
      label(p[0], p[1] + r + 10, pl.name, 13, col, 2.5, { bold: true, other: p[1] - r - 10 });
    });

    // the Sun: the engine draws it; here its name, or a ring where it is when it is below the ground or hidden
    var sun = sc.sun, su = seen(sun.dir) && V.project(sc, sun.dir);
    if (onScreen(sc, su, 60)) {
      var sr = Math.max(sc.scale * rad(0.267), 12);
      if (opt.daylight && sun.alt > -0.8) label(su[0], su[1] + sr + 11, 'Sun', 13, '#fff3c4', 2, { bold: true });
      else {
        ctx.strokeStyle = 'rgba(255,214,120,0.8)'; ctx.lineWidth = 1.4; ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.arc(su[0], su[1], sr, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
        label(su[0], su[1] + sr + 11, opt.daylight ? 'Sun (set)' : 'Sun (hidden)', 12, '#ffd678', 2);
      }
    }

    // the Moon: the engine draws it at its true size; below the ground, a small drawing of its phase marks the place
    var moon = sc.moon, mp = seen(moon.dir) && V.project(sc, moon.dir);
    if (onScreen(sc, mp, 40)) {
      var mr = Math.max(sc.scale * moon.radius, 7);
      if (moon.alt < -0.5) {
        var ms = moon.pos.sunDir, sd = [ms[0], -ms[2], ms[1]], d = A.dot(sd, moon.dir);
        var t = A.norm([sd[0] - moon.dir[0] * d, sd[1] - moon.dir[1] * d, sd[2] - moon.dir[2] * d]);
        var q = V.project(sc, A.norm([moon.dir[0] + t[0] * 0.02, moon.dir[1] + t[1] * 0.02, moon.dir[2] + t[2] * 0.02]));
        ctx.globalAlpha = 0.45; moonDisc(ctx, mp[0], mp[1], mr, moon.illum, q ? Math.atan2(q[1] - mp[1], q[0] - mp[0]) : 0); ctx.globalAlpha = 1;
      }
      boxes.push([mp[0] - mr, mp[1] - mr, mr * 2, mr * 2]);
      label(mp[0], mp[1] + mr + 11, 'Moon', 13, '#f4f1e6', 2, { bold: true });
    }

    // what was tapped, and the way to what is being looked for
    var mark = sc.target || sc.picked;
    if (mark) {
      var tv = sc.direction(mark), tp = V.project(sc, tv), c0 = sc.basis.f, off = deg(Math.acos(GC.clamp(A.dot(tv, c0), -1, 1)));
      if (onScreen(sc, tp, -24)) {
        ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(tp[0], tp[1], 17, 0, Math.PI * 2); ctx.stroke();
        label(tp[0], tp[1] - 28, mark.common || mark.name || mark.desig || 'A star', 13, '#ffe9a8', 1, { bold: true });
      } else if (sc.target) {
        var dx = A.dot(tv, sc.basis.r), dy = -A.dot(tv, sc.basis.u), L = Math.hypot(dx, dy);
        if (L < 1e-3) { dx = 1; dy = 0; L = 1; }
        dx /= L; dy /= L;
        var rr = Math.min(sc.w, sc.h) * 0.3, ax = sc.w / 2 + dx * rr, ay = sc.h / 2 + dy * rr;
        ctx.save(); ctx.translate(ax, ay); ctx.rotate(Math.atan2(dy, dx)); ctx.fillStyle = '#ffe9a8';
        ctx.beginPath(); ctx.moveTo(22, 0); ctx.lineTo(-8, -15); ctx.lineTo(-1, 0); ctx.lineTo(-8, 15); ctx.closePath(); ctx.fill(); ctx.restore();
        label(sc.w / 2, sc.h / 2 + 34, (mark.common || mark.name || mark.desig || 'A star') + ' · ' + Math.round(off) + '° away', 15, '#ffe9a8', 1, { bold: true });
      }
    }
    // the centre of the view, when the phone is the pointer
    if (sc.sensing) {
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(sc.w / 2, sc.h / 2, 13, 0, Math.PI * 2); ctx.stroke();
    }
    place(ctx, sc);
  };

  // What is under a tap: the nearest object, the brighter ones favoured. Returns null for empty sky.
  V.pick = function (sc, x, y) {
    var best = null, score = 30, cat = A.catalog(), opt = sc.opt;
    function offer(obj, v, bonus) {
      if (v[2] < -0.005 && !opt.see) return;
      var p = V.project(sc, v); if (!p) return;
      var d = Math.hypot(p[0] - x, p[1] - y) - bonus;
      if (d < score) { score = d; best = obj; }
    }
    offer(sc.sun, sc.sun.dir, 14); offer(sc.moon, sc.moon.dir, 14);
    if (opt.planets) sc.planets.forEach(function (p) { offer(p, p.dir, 12); });
    for (var i = 0; i < cat.stars.length && cat.stars[i].mag <= Math.max(sc.lim, 3); i++) offer(cat.stars[i], A.mul(sc.K, cat.stars[i].v), Math.max(0, 8 - cat.stars[i].mag * 2));
    if (sc.day < 0.5) {
      if (opt.deep) cat.messier.forEach(function (m) { offer(m, A.mul(sc.K, m.v), 4); });
      sc.showers.forEach(function (s) { offer(s, A.mul(sc.K, s.v), 4); });
    }
    if (opt.names) cat.constellations.forEach(function (c) { offer(c, A.mul(sc.K, c.v), 2); });
    return best;
  };
})();
