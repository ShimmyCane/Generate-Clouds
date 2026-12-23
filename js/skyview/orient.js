/* Generate Clouds, night sky page — which way the phone is looking.
   The camera looks out of the back of the phone. Its axes come from the browser's device orientation angles
   (W3C: rotation = Z(alpha) X(beta) Y(gamma), from the phone to east-north-up), turned for the way the screen is held.
   North: Android gives angles measured from magnetic north ("absolute"). iPhones give a compass heading beside
   free-running angles, so the difference between the two is measured (best while the screen faces up) and kept.
   Both are then turned by the local magnetic declination, and by whatever the person drags to line the sky up.
   Without sensors the view is dragged: GC.Orient.az and .alt. */
(function () {
  'use strict';
  var GC = window.GC = window.GC || {};
  var A = GC.Astro, rad = GC.rad, deg = GC.deg;
  var O = GC.Orient = { sensing: false, az: 180, alt: 30, manual: 0, declination: 0, compass: 'none', settled: true };

  var target = null, now = null, sawAbsolute = false, got = false;
  var fix = null, fixSure = false;                  // iPhone: compass minus angles, as a unit vector [cos, sin]

  // The camera's frame for a heading and height: right, up, forward.
  O.look = function (az, alt) {
    var z = rad(az), h = rad(alt);
    var f = [Math.sin(z) * Math.cos(h), Math.cos(z) * Math.cos(h), Math.sin(h)], r = [Math.cos(z), -Math.sin(z), 0];
    return { r: r, u: A.cross(r, f), f: f };
  };
  O.basis = function () { return O.sensing && now ? now : O.look(O.az, O.alt); };

  function screenAngle() {
    var a = window.screen && screen.orientation && screen.orientation.angle;
    return rad(a != null ? a : window.orientation || 0);
  }
  // Turn a direction clockwise (seen from above) by t radians.
  function turn(v, t) { var c = Math.cos(t), s = Math.sin(t); return [v[0] * c + v[1] * s, v[1] * c - v[0] * s, v[2]]; }

  // The camera's frame from the three angles (degrees) and the screen's turn (radians), before any heading correction.
  O.frameOf = function (alpha, beta, gamma, screenTurn) {
    var a = rad(alpha), b = rad(beta), g = rad(gamma);
    var cz = Math.cos(a), sz = Math.sin(a), cx = Math.cos(b), sx = Math.sin(b), cy = Math.cos(g), sy = Math.sin(g);
    var xd = [cz * cy - sz * sx * sy, cy * sz + cz * sx * sy, -cx * sy];     // the phone's right,
    var yd = [-cx * sz, cz * cx, sx];                                        // top,
    var zd = [cy * sz * sx + cz * sy, sz * sy - cz * cy * sx, cx * cy];      // and out of the screen
    var c = Math.cos(screenTurn), s = Math.sin(screenTurn);
    return {
      r: [xd[0] * c - yd[0] * s, xd[1] * c - yd[1] * s, xd[2] * c - yd[2] * s],
      u: [xd[0] * s + yd[0] * c, xd[1] * s + yd[1] * c, xd[2] * s + yd[2] * c],
      f: [-zd[0], -zd[1], -zd[2]], top: yd, face: zd
    };
  };

  // iPhone: one reading of how far the compass is from the angles' own north. Held upright with the screen up, the top of
  // the phone and the camera face the same way, so the reading is unambiguous; held flat, it means the top. Screen down
  // (looking up) or on its side the two differ and which one is meant is not certain: take the one that agrees with what
  // is already known.
  function compassSample(m, heading) {
    var c = [m.top, m.f].filter(function (v) { return Math.hypot(v[0], v[1]) > 0.35; }).map(function (v) { return heading - Math.atan2(v[0], v[1]); });
    if (!c.length) return;
    var up = m.face[2] > 0.15, sure = up && (m.face[2] > 0.7 || c.every(function (x) { return Math.cos(x - c[0]) > 0.94; }));
    function near(x) { return Math.cos(x) * fix[0] + Math.sin(x) * fix[1]; }
    var d = up ? c[0] : c[c.length - 1];                          // the top of the phone, or else the camera
    if (fix && !(sure && !fixSure)) c.forEach(function (x) { if (near(x) > near(d)) d = x; });
    var k = !fix || (sure && !fixSure) ? 1 : sure ? 0.08 : near(d) > 0.87 ? 0.01 : 0;
    if (!k) return;
    var x = k === 1 ? Math.cos(d) : fix[0] + (Math.cos(d) - fix[0]) * k, y = k === 1 ? Math.sin(d) : fix[1] + (Math.sin(d) - fix[1]) * k, L = Math.hypot(x, y) || 1;
    fix = [x / L, y / L]; fixSure = fixSure || sure;
  }

  function onTurn(e) {
    if (e.alpha == null || e.beta == null) return;
    var ios = typeof e.webkitCompassHeading === 'number';
    if (e.type === 'deviceorientationabsolute') sawAbsolute = true;
    else if (sawAbsolute && !ios) return;
    got = true;
    var m = O.frameOf(e.alpha, e.beta, e.gamma || 0, screenAngle()), t = 0;
    if (ios) {
      if (!(e.webkitCompassAccuracy < 0)) compassSample(m, rad(e.webkitCompassHeading));
      if (fix) t = Math.atan2(fix[1], fix[0]);
      O.compass = fix ? 'ok' : 'none';
      O.settled = fixSure;                       // false: the compass has not yet been read with the screen up
    } else O.compass = sawAbsolute || e.absolute ? 'ok' : 'none';
    t += rad((O.compass === 'ok' ? O.declination : 0) + O.manual);
    target = { r: turn(m.r, t), u: turn(m.u, t), f: turn(m.f, t) };
  }

  // Ease the view toward the sensors: firmly when the phone is moved, gently when it only trembles. true when it moved.
  O.step = function (dt) {
    if (!O.sensing || !target) return false;
    if (!now) { now = target; return true; }
    var w = Math.max(Math.acos(GC.clamp(A.dot(now.f, target.f), -1, 1)), Math.acos(GC.clamp(A.dot(now.u, target.u), -1, 1)));
    if (w < 0.0012) return false;
    var k = 1 - Math.pow(1 - GC.clamp(0.05 + w * 5, 0.05, 0.6), Math.min(dt, 0.1) * 60);
    function mix(a, b) { return A.norm([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]); }
    var f = mix(now.f, target.f), u = mix(now.u, target.u), r = A.norm(A.cross(f, u));
    now = { r: r, u: A.cross(r, f), f: f };
    var at = A.altaz(f); O.az = at.az; O.alt = at.alt;                  // so that stopping leaves the view where it is
    return true;
  };

  var EVENTS = ['deviceorientationabsolute', 'deviceorientation'];
  function listen(on) { EVENTS.forEach(function (n) { window[on ? 'addEventListener' : 'removeEventListener'](n, onTurn, true); }); }
  // Must be called from a tap (iPhones ask permission). Resolves 'ok', 'denied' or 'none' (no sensors).
  O.start = function () {
    var D = window.DeviceOrientationEvent;
    if (!D) return Promise.resolve('none');
    var ask = typeof D.requestPermission === 'function' ? D.requestPermission().catch(function () { return 'denied'; }) : Promise.resolve('granted');
    return ask.then(function (answer) {
      // listen even after a "no": some browsers say that and send the readings all the same
      got = false; target = now = null; sawAbsolute = false; fix = null; fixSure = false; O.settled = true; listen(true); O.sensing = true;
      return new Promise(function (resolve) {
        var tries = 0;
        (function wait() {
          if (got) return resolve('ok');
          if (++tries > (answer === 'granted' ? 20 : 8)) { O.stop(); return resolve(answer === 'granted' ? 'none' : 'denied'); }
          setTimeout(wait, 100);
        })();
      });
    });
  };
  O.stop = function () { listen(false); O.sensing = false; target = now = null; };
  // A drag of dx, dy pixels, perPx degrees each. Pointing: it lines the compass up. Looking: it turns the view.
  O.drag = function (dx, dy, perPx) {
    if (O.sensing) { O.manual = ((O.manual - dx * perPx + 540) % 360) - 180; return; }
    O.az = (O.az - dx * perPx / Math.max(Math.cos(rad(O.alt)), 0.25) + 360) % 360;
    O.alt = GC.clamp(O.alt + dy * perPx, -89, 89);
  };
  // Where the view is centred.
  O.centre = function () { return A.altaz(O.basis().f); };
})();
