/* Generate Clouds — thunder, made in the page with the Web Audio API (no sound files).
   Sound travels about 0.34 km each second (0.3313 sqrt(1 + T/273.15) km/s, T in degrees C), so the rumble arrives after the flash:
   count the seconds and divide by three for the distance in kilometres. How the sound is made (research/lightning/03, section C5):
   - the delay is distance over the speed of sound, with no cap (25 km is 73 s);
   - the level falls as 1/r with air absorption (0.25 dB/km for the rumble) and fades out between 16 and 26 km: beyond that it is not heard;
   - the envelope comes from the channel the picture draws: every segment of the channel sends sound from its own distance r and it arrives at (r - r_nearest)/c with energy length/r^2;
     so near thunder cracks and rolls, far thunder is a long steady rumble;
   - the low-pass cutoff follows the path (fc = 60 + 2000 r^-0.9 Hz, the distance where air absorption over the path equals 12 dB), sweeping down as later, farther parts arrive;
   - closer than 4 km a crack (band-passed noise, 1.5 to 4 kHz, 30 to 120 ms) comes first, losing 8.75 dB per km (air absorption near 2 kHz).
   The sound is a made-up model, not a recording. A.phys holds the rules as plain functions (checked in node against the research numbers). */
(function () {
  'use strict';
  var GC = window.GC = window.GC || {};
  var ctx = null, noise = null, white = null;
  var A = GC.Audio = { played: 0 };

  function sstep(a, b, x) { var t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
  var P = A.phys = {
    HEARD_KM: 24,                                                     // beyond this the page says "too far to hear"
    speed: function (T) { return 0.3313 * Math.sqrt(1 + (T == null ? 20 : T) / 273.15); },          // km/s
    delay: function (km, T) { return km / P.speed(T); },              // seconds, uncapped
    // pressure of the loudest part relative to a flash at 1 km = 0.3 (1/r, 0.25 dB/km absorption, gone by 26 km)
    level: function (km) { var r = Math.max(km, 0.3); return (0.3 / r) * Math.pow(10, -0.25 * (r - 1) / 20) * (1 - sstep(16, 26, km)); },
    gain: function (km) { return Math.min(0.95, 3 * P.level(km)); },   // what the page plays (full scale is 1)
    heard: function (km) { return km < P.HEARD_KM; },
    fc: function (r) { return Math.min(5000, 60 + 2000 * Math.pow(Math.max(r, 0.2), -0.9)); },          // low-pass cutoff (Hz) for sound that travelled r km
    crack: function (km) { return Math.pow(10, -8.75 * (Math.max(km, 0.3) - 0.3) / 20); },             // crack level relative to the rumble's loudest part
    t10: function (d) { return 2.5 + 10.5 * (1 - Math.exp(-d / 0.8)); },                               // seconds above -10 dB for a flash d km away (fitted, no channel)
    // Envelope from channel segments: segs = flat [x, y, z, length] (km, relative to the listener). Returns { env: Float32Array (amplitude, peak 1, 0.1 s bins), rmin, rmax, t10 }.
    envelope: function (segs, T) {
      var c = P.speed(T), n = segs.length / 4, i, rmin = 1e9, rmax = 0, r = [];
      for (i = 0; i < n; i++) { var x = segs[4 * i], y = segs[4 * i + 1], z = segs[4 * i + 2]; var d = Math.max(Math.sqrt(x * x + y * y + z * z), 0.05); r.push(d); if (d < rmin) rmin = d; if (d > rmax) rmax = d; }
      var N = Math.min(600, Math.ceil((rmax - rmin) / c / 0.1) + 25), e = new Float32Array(N);
      for (i = 0; i < n; i++) e[Math.min(N - 1, Math.floor((r[i] - rmin) / c / 0.1))] += segs[4 * i + 3] / (r[i] * r[i]);   // energy: length / r^2
      for (i = 0; i < N; i++) e[i] = Math.sqrt(e[i]);
      for (var pass = 0; pass < 2; pass++) { var s = new Float32Array(N); for (i = 0; i < N; i++) s[i] = (e[Math.max(0, i - 1)] + e[i] + e[Math.min(N - 1, i + 1)]) / 3; e = s; }   // about 0.25 s of smoothing
      var mx = 0; for (i = 0; i < N; i++) mx = Math.max(mx, e[i]);
      for (i = 0; i < N; i++) e[i] = mx > 0 ? e[i] / mx : 0;
      var t10 = 0; for (i = 0; i < N; i++) if (e[i] > 0.316) t10 += 0.1;              // time above -10 dB
      return { env: e, rmin: rmin, rmax: rmax, t10: t10 };
    },
    // The fitted envelope when there is no channel: flat for 40 percent of T10, then 10 dB down at T10, silent at 1.5 T10.
    fitEnvelope: function (d) {
      var T10 = P.t10(d), N = Math.ceil(1.5 * T10 / 0.1) + 1, e = new Float32Array(N);
      for (var i = 0; i < N; i++) { var t = i * 0.1; e[i] = t < 0.4 * T10 ? 1 : t < T10 ? Math.pow(10, -0.5 * (t - 0.4 * T10) / (0.6 * T10)) : 0.316 * Math.exp(-4.0 * (t - T10) / (0.5 * T10)); }
      return { env: e, rmin: d, rmax: d + P.speed(20) * 1.5 * T10, t10: T10 };
    }
  };

  // Browsers only allow sound after a touch or a click, so this is called from the play button.
  A.unlock = function () {
    if (ctx || !+GC.settings.sound) return;
    try {
      var C = window.AudioContext || window.webkitAudioContext; if (!C) return;
      ctx = new C();
      noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
      var d = noise.getChannelData(0), last = 0, i;
      for (i = 0; i < d.length; i++) { last = (last + (Math.random() * 2 - 1) * 0.06) * 0.985; d[i] = last * 6; }     // brown noise
      white = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      d = white.getChannelData(0); for (i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { ctx = null; }
  };
  // Play one clap. nearestKm: distance to the nearest part of the channel; segs: the channel's segments for the envelope (optional); opts: { T: air temperature, rain: 0..1 }.
  // Returns { delay: seconds (uncapped), heard: false when too far, len: seconds of sound, t10 }.
  A.thunder = function (nearestKm, segs, opts) {
    opts = opts || {};
    var T = opts.T, delay = P.delay(nearestKm, T), heard = P.heard(nearestKm);
    var e = segs && segs.length >= 8 ? P.envelope(segs, T) : P.fitEnvelope(nearestKm);
    var out = { delay: delay, heard: heard, len: e.env.length * 0.1, t10: e.t10, env: e.env, rmin: e.rmin };
    if (!heard || !ctx || !+GC.settings.sound || opts.silent) return out;
    try {
      if (ctx.state === 'suspended') ctx.resume();
      var t = ctx.currentTime + delay, c = P.speed(T), len = e.env.length * 0.1;
      var vol = P.gain(nearestKm) * (opts.rain ? 1 - 0.4 * opts.rain : 1);
      if (vol < 0.002) return out;
      var curve = new Float32Array(e.env.length);
      for (var i = 0; i < curve.length; i++) curve[i] = Math.max(1e-4, e.env[i] * vol * Math.min(1, (i + 1) / 3));       // 0.3 s attack: the first arrival is not a click
      var src = ctx.createBufferSource(); src.buffer = noise; src.loop = true;
      var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.5;
      lp.frequency.setValueAtTime(P.fc(e.rmin), t); lp.frequency.exponentialRampToValueAtTime(P.fc(e.rmin + c * len), t + len);
      var g = ctx.createGain(); g.gain.setValueAtTime(1e-4, 0); g.gain.setValueCurveAtTime(curve, t, len);
      var tail = g;                                                                  // direction: the sound comes from where the channel is, near end first and far end last (stereo pan from the bearing)
      if (segs && segs.length >= 8 && ctx.createStereoPanner && opts.yaw != null) {
        var iN = 0, iF = 0, dN = 1e9, dF = 0, k4, rr;
        for (k4 = 0; k4 < segs.length; k4 += 4) { rr = Math.hypot(segs[k4], segs[k4 + 1], segs[k4 + 2]); if (rr < dN) { dN = rr; iN = k4; } if (rr > dF) { dF = rr; iF = k4; } }
        var pn = ctx.createStereoPanner(), pr = function (i) { return 0.85 * Math.sin((Math.atan2(segs[i], -segs[i + 2]) * 180 / Math.PI - opts.yaw) * Math.PI / 180); };
        pn.pan.setValueAtTime(pr(iN), t); pn.pan.linearRampToValueAtTime(pr(iF), t + len); g.connect(pn); tail = pn;
      }
      src.connect(lp); lp.connect(g); tail.connect(ctx.destination);
      src.start(t, Math.random() * 2); src.stop(t + len + 0.1);
      if (nearestKm < 3) {                                                           // near thunder is felt: a 30 to 45 Hz thump that dies away in about 0.4 s
        var os = ctx.createOscillator(), og = ctx.createGain(), tv = Math.min(0.6, vol * 0.8) * Math.exp(-(Math.max(nearestKm, 0.3) - 0.3) / 1.2);
        os.type = 'sine'; os.frequency.setValueAtTime(45, t); os.frequency.exponentialRampToValueAtTime(30, t + 0.4);
        og.gain.setValueAtTime(1e-4, t); og.gain.linearRampToValueAtTime(tv, t + 0.03); og.gain.exponentialRampToValueAtTime(1e-4, t + 0.5);
        os.connect(og); og.connect(ctx.destination); os.start(t); os.stop(t + 0.55);
      }
      if (nearestKm < 4) {                                                           // the crack: a 30 to 120 ms burst of high frequencies, only from a near channel
        var cs = ctx.createBufferSource(); cs.buffer = white; cs.loop = true;
        var bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2500; bp.Q.value = 0.6;
        var cg = ctx.createGain(), cl = 0.03 + 0.09 * Math.random(), cv = Math.min(0.9, vol * 0.9) * P.crack(nearestKm);
        cg.gain.setValueAtTime(1e-4, t); cg.gain.linearRampToValueAtTime(cv, t + 0.004); cg.gain.exponentialRampToValueAtTime(1e-4, t + cl);
        cs.connect(bp); bp.connect(cg); cg.connect(ctx.destination); cs.start(t); cs.stop(t + cl + 0.05);
      }
      A.played++;
    } catch (e2) { GC.logError('Sound: ' + e2.message); }
    return out;
  };
  A.ready = function () { return !!ctx; };
})();
