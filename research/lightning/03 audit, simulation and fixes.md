# 03 Audit, simulation and fitted fixes

Scripts live in the session scratchpad (not in the repo): a port of the page's timing rules, a channel generator (midpoint displacement with branches, 3-D), a thunder arrival-time model (each channel segment sends sound from its distance r, arriving at r/c, energy proportional to its length over r squared) and the ISO 9613-1 absorption table. One reference run each. The value-noise port of the page's `bolt()` is approximate (the hash differs), so its shape numbers are about right, not exact.

## A. What the page does now
| Rule | Where | Value |
|---|---|---|
| When it flashes | `app.js` tick | only while playing; each frame, if `S.flash < 0.05`, chance 0.012 |
| Flash brightness and decay | `app.js` | `S.flash` = 1.6 to 3.6, times 0.8 each frame; one smooth decay |
| Where | `app.js` | uniform in a 44 km square around the view (14 km around a hand-placed feature), no link to cloud or rain |
| Shape | `shader.js bolt()` | a vertical line from the ground to cloud base + 0.3 km, two noise offsets (0.45 km at 7 cycles, 0.1 km at 31 cycles); no branches, no in-cloud channel, one stroke; colour (0.8, 0.86, 1.0), core width 4 m plus a pixel, halo 5 percent at 6 times the width; amplitude 5 x flash / exposure |
| Cloud glow | `shader.js` line 276 | `exp(-d^2/30)` (1/e at 5.5 km) x 0.2 x flash / exposure; the exposure division makes the glow a fixed fraction of the displayed picture at every time of day |
| Flash types | none | every flash is a CG bolt |
| Thunder delay | `audio.js` | `min(km / 0.343, 25)` s: speed fixed at 343 m/s, cap 25 s |
| Thunder length | `audio.js` | 2.5 + 0.25 min(km, 15) = 2.8 to 6.3 s |
| Thunder level | `audio.js` | 0.9 / (1 + km/4), one gain ramp |
| Thunder filter | `audio.js` | lowpass 900 Hz if under 3 km, else 260 Hz, sweeping to 60 Hz; brown noise |
| Pill text | `app.js updateUi` | "N km away, thunder in S s", S from the capped delay |
| Gate | `skymodel.js` | `flashy = lowKey === 'cumulonimbus' || ov.lightning` (a cumulonimbus is chosen for code 95 or more, or CAPE over 1800 with over 1 mm of rain) |

## B. Simulation results

### (a) Flash rate
| Page, by frame rate | flashes per minute | mean visible length |
|---|---|---|
| 10 fps | 5.7 | 1.9 s |
| 15 fps | 8.8 | 1.3 s |
| 30 fps | 17.2 | 0.64 s |
| 60 fps | 35.1 | 0.32 s |
Flash distances in the page: mean 16.8 km; within 5 km 4 percent, within 10 km 16 percent, beyond 20 km 35 percent, beyond 25 km 8 percent. The 25 s cap equals 8.6 km, so about 88 percent of flashes show a wrong delay.

Fitted rule (per storm cell, flashes a minute, IC plus CG):
`F = clamp(0.4 * CAPE_kJ * min(P, 15) * k, 0.4, 40)`, where P is precipitation in mm per hour, k = 1 for code 95, 1.8 for 96, 2.5 for 99 (hail: more ice).
Calibration points (typical storm 1 to 10 per minute, severe 20+, after Romps et al.'s CAPE x P scaling): 

| Case | CAPE | P | code | F |
|---|---|---|---|---|
| weak shower storm | 800 | 1 | 95 | 0.4 (floor) |
| `cumulonimbus` preset | 2600 | 6 | 95 | 6.2 |
| `cells` preset | 3200 | 8 | 95 | 10.2 |
| hail | 2500 | 6 | 96 | 10.8 |
| severe | 4000 | 12 | 99 | 40 (cap) |
Per-hour precipitation is a grid mean and under-reports the core of a cell, so the constant 0.4 is on the generous side; check against a real storm day on a device.

### (b) Channel shape (side view, box-counting)
| Generator | Tortuosity | D |
|---|---|---|
| page `bolt()` (approximate port) | 1.39 | 1.15 |
| midpoint displacement, one 5 km strand, 6 levels, H = 0.5, c = 0.05 (`sigma = c * L^H * L0^(1-H)`) | 1.25 to 1.30 | 1.10 |
| same with branches (below), CG tree | | 1.20 |
A single fractal curve cannot be both D = 1.35 and tortuosity 1.3 over several decades of scale: with tortuosity 1.3 the strand has D near 1.1. The literature's 1.3 to 1.4 comes from the branching of the whole flash, so the picture needs branches, not a rougher line. The page's single noise line has the right tortuosity and no branching, so it is the missing branches that make it look like a cartoon squiggle.
CG tree used: main strand from 6.5 km to the ground; 3 to 5 horizontal in-cloud strands 2 to 6 km long near the top; 5 first-order branches (lengths 12 percent of the main length times 0.4 to 1.2, pointing downward) off the lower two thirds, each with sub-branches. Total channel length 36 km (15 strands). IC tree: one 5 to 14 km horizontal strand at 6.5 km, 8 branches, one 1.5 to 3.5 km leg down; 23 km, 26 strands.

### (c) Thunder (geometry; mean of 20 to 30 flashes)
| Distance km | Nearest point km | Page length s | Time above -10 dB s (CG) | Time above -20 dB s (CG) | Level re 1 km: physics dB | page dB |
|---|---|---|---|---|---|---|
| 0.5 | 0.6 | 2.6 | 4.8 | 18.4 | +6 | +1 |
| 1 | 1.0 | 2.8 | 12.2 | 19.6 | 0 | 0 |
| 2 | 1.8 | 3.0 | 14.5 | 19.1 | -6 | -2 |
| 5 | 4.8 | 3.8 | 12.9 | 17.0 | -15 | -5 |
| 10 | 9.0 | 5.0 | 11.7 | 15.6 | -22 | -9 |
| 20 | 18.3 | 6.2 | 13.5 | 16.9 | -31 | -14 |
| 30 | 28.4 | 6.2 | | | -37 | -17 |
- Duration: geometry says 12 to 14 s above -10 dB for anything over 1 km (the channel is about 10 km across, 30 s of sound travel) and 4 to 5 s at 0.5 km (the nearest strand is loud and the rest is much quieter). The page's 2.8 to 6.3 s is 2 to 4 times too short and rises with distance where the geometry saturates at once. Fitted rule for the time above -10 dB: `T10 = 2.5 + 10.5 * (1 - exp(-d / 0.8))` seconds (d = horizontal distance in km; gives 7 s at 0.5 km, 10 at 1, 13 at 5 or more); the tail to silence is about 1.5 times T10. IC flashes: 11 to 14 s at every distance (their nearest point is the cloud, 6 km up), with the loudest part later (peak at 2.5 to 4 s) and no crack.
- Envelope: not a smooth decay. The near envelope (1 km) has the first strand at 0 dB, a dip to -11 to -20 dB, and bumps of +5 to +8 dB 10 s later from the horizontal branches, so thunder "rolls". At 10 km the envelope is flat for 8 s and then falls: a long steady rumble. The proposed audio builds the envelope from the same channel the picture draws, so picture and sound agree.
- Level: the page's gain falls 17 dB from 1 to 30 km; geometric spreading plus 0.25 dB/km (about 100 Hz air absorption) gives 37 dB. The page is 10 dB too loud at 10 km and 20 dB too loud at 30 km.
- Filter (cutoff where air absorption over the path equals 12 dB):

| r km | 0.3 | 1 | 2 | 5 | 10 | 15 | 20 | 30 |
|---|---|---|---|---|---|---|---|---|
| fc Hz (ISO 9613-1) | 4850 | 2440 | 1420 | 510 | 265 | 200 | 167 | 129 |
| page | 900 | 900 | 900 | 260 | 260 | 260 | 260 | 260 |
Fit: `fc = 60 + 2000 * r^-0.9` Hz (cap 5000), within 15 percent for 1 to 30 km. The page's 900 Hz is much too dull under 3 km (no crack) and its 260 Hz is too bright beyond 15 km.
- Speed of sound error of the fixed 343: +5.5 percent at -10 C, +3.5 percent at 0 C, +1.7 at 10, 0 at 20, -1.7 at 30, -3.3 at 40. With T from `wx.t`: `c = 0.3313 * sqrt(1 + T/273.15)` km/s.

## C. Fixes (in the order to build them)

### 1. Flash scheduler (`app.js`, with a model field `frame.flash`)
`skymodel.js`, beside `flashy`:
```js
var capeK = cape / 1000, Pm = Math.min(wx.precip || 0, 15);
var hailK = code >= 99 ? 2.5 : code === 96 ? 1.8 : 1;
var rate = flashy ? clamp(0.4 * capeK * Pm * hailK, 0.4, 40) : 0;       // flashes per minute in the storm
var Z = 4.16 + 2.16 * Math.cos(3 * place.lat * Math.PI / 180);             // IC : CG (Prentice and Mackerras 1977)
frame.flash = { rate: rate, cgFrac: 1 / (1 + Z), T: wx.t, why: ... };       // also copy into the returned frame
```
`ov.lightning` with no storm code: use `rate = 1.5` if CAPE x P gives under 0.4 (hand-set lightning is "a quiet storm").
`app.js tick` (wall-clock seconds `dt`, not simulated time), replacing the 0.012 per frame:
```js
var mod = 0.6 + 0.8 * noise1(S.clock / 45);                               // bursts: busy and quiet spells
if (fl && fl.rate > 0 && !S.fl && Math.random() < 1 - Math.exp(-fl.rate * mod / 60 * dt)) startFlash();
```
Runs while `S.playing` (as now) or while a debug hold is on. Flash placement: choose the storm cell first (`ov.stormKm`, `ov.stormAz` for presets; otherwise `R.feature`, otherwise a random cell 4 to 25 km away that stays for a few minutes), then each flash lands within 4 km of the cell centre; where the page has a CPU copy of the cloud density, reject positions under clear sky (not available now: the density is only in the shader; use the cell, and say so).

### 2. Flash object: type, strokes, light curve
```js
function startFlash() {
  var cg = Math.random() < fl.cgFrac, t = 0, P = [], C = [];             // pulses, continuing-current plateaus
  if (cg) {
    var n = 1 + poisson(2.2);                                             // mean 3.2 strokes, about 11 percent single
    for (var k = 0; k < Math.min(n, 8); k++) {
      P.push({ t: t, a: k ? 0.3 + 0.4 * Math.random() : 1 });            // first stroke brightest
      if (Math.random() < 0.35) C.push({ t0: t, t1: t + 0.04 + 0.16 * Math.random(), a: 0.2 });
      t += Math.exp(Math.log(0.06) + 0.5 * gauss());                     // 60 ms median, 40 to 100 ms
    }
  } else {
    var m = 4 + Math.floor(Math.random() * 6), T = 0.15 + 0.35 * Math.random();
    for (var j = 0; j < m; j++) P.push({ t: T * Math.pow(Math.random(), 1.3), a: 0.15 + 0.45 * Math.random() });   // K-changes: many weak pulses
    C.push({ t0: 0, t1: T, a: 0.12 });
  }
  S.fl = { cg: cg, P: P, C: C, t0: now, end: t + 0.6, seed: Math.random() * 90, x: bx, z: bz, km: dist3d };
}
// mean light over the frame [a, b] seconds since the start: independent of the frame rate
function flashMean(f, a, b, tauCloud) {       // tauCloud 0.02 s for the cloud, 0.006 s for the channel line
  var s = 0, i, p, c, lo, hi;
  for (i = 0; i < f.P.length; i++) { p = f.P[i]; if (b > p.t) { lo = Math.max(a, p.t); s += p.a * tauCloud * (Math.exp(-(lo - p.t) / tauCloud) - Math.exp(-(b - p.t) / tauCloud)); } }
  for (i = 0; i < f.C.length; i++) { c = f.C[i]; lo = Math.max(a, c.t0); hi = Math.min(b, c.t1); if (hi > lo) s += c.a * (hi - lo); }
  return s / (b - a);
}
```
Per frame: `glow = flashMean(f, t-dt, t, 0.02)`, `line = flashMean(f.cg ? f : null, t-dt, t, 0.006)` with the plateau counted at 0.5 for the line (a continuing current is a thin, dim channel). Stop when `t > f.end`. The flash then lasts 0.2 to 0.6 s at any frame rate and flickers (strokes 60 ms apart are 3 to 4 frames at 60 fps; at 15 fps the pulses are averaged into a long soft flash, which is what a slow camera does).

### 3. Illumination as a ratio to the ambient light
```js
// ambient illuminance, lux, stormy sky, by sun elevation (table, log10): -18:-3.0  -12:-1.7  -6:0.3  0:1.6  10:4.0, linear in between, flat beyond
var lamb = interp(sunEl, [-18, -12, -6, 0, 10], [-3.0, -1.7, 0.3, 1.6, 4.0]);     // add -0.6 floor when a moon is up (not built)
var Eflash = 100 * (cg ? 1 : 0.4) / (Math.max(km, 0.5) * Math.max(km, 0.5) + (cg ? 0 : 9));   // lux at the observer for a first-stroke-size flash; IC is higher up and behind cloud
var ratio = Math.min(Eflash / Math.pow(10, lamb), 30);                           // flash light / ambient light
uFlashR = ratio * glow;                                                          // times the stroke amplitude and the time curve
```
Shader (`shader.js` line 276): replace
`S += uFlash * vec3(0.75,0.85,1.0) * exp(-dot(fd,fd)/30.0) * 0.2 / max(uExposure,0.3);`
with
```glsl
float rr = uFlashType > 0.5 ? 64.0 : 30.0;                                       // CG: 1/e radius sqrt(30) = 5.5 km; IC: 8 km
S += (uAmbBot + uAmbTop) * 0.5 * uFlashR * uFlashTint * exp(-dot(fd, fd) / rr) * (0.45 + 0.55 * hn);
```
`uFlashTint` = (0.78, 0.84, 1.0) for the 30,000 K colour; the existing `fog` after the add already reddens flashes far away. Cloud brighter by `uFlashR` times its own ambient light: that is exactly "flash light divided by ambient light". Check: dusk (sun -4: the table gives 5 lux) with a storm 10 km away: Eflash 1 lux, ratio about 0.2: a soft flicker; the same storm at noon (4.0, 1e4): ratio 1e-4: nothing; night (-20): ratio over 30 (capped): the clouds light up white-blue. The cap 30 keeps the picture from clipping to white too hard. The value 100 lux at 1 km is a single fitted constant; tune on a device against a photograph if one is at hand. Skip the glow entirely when `uFlashR < 0.01`.

### 4. Channel with branches (`js/bolt.js`, new file, cheap CPU generator)
```js
GC.Bolt = { make: function (seed, cg, groundX, groundZ) { /* returns Float32Array of [x,y,z,w] points in km relative to the camera */ } };
// strand(a, b, c, depth): midpoint displacement, sigma = c * L^0.5 * L0^0.5, perpendicular random direction
//   main CG strand: top 6.5 km -> ground (km), c = 0.05, depth 6 (78 m steps): tortuosity about 1.27
//   in-cloud strands: 3 to 5, length 2 to 6 km, from the top of the main strand, c = 0.06
//   downward branches: 5 off the lower two thirds, length 0.12 * main * (0.4..1.2), c = 0.06, sub-branches level 2 (one third as many, 0.6 times as long)
//   IC: one horizontal strand 5 to 14 km at 6.5 km, 8 branches, one leg 1.5 to 3.5 km down
// w = -level on the first point of each strand (level 1 main, 0.45 first branches, 0.2 second), +level on the others
// total about 400 points for a CG tree on the CPU (used for the sound); a 48-point subset goes to the shader (below)
```
Shader budget: pack only the visible strands, at most 48 points, into `uniform vec4 uBolt[48]` (main strand 20 points of 250 m, 4 branches of 4 points each, enough to read as a branching channel at any pixel size below cloud base); `uBoltN`; plus `uBoltCone` (vec4: centre direction, cos half-angle) for an early out. If 48 vectors are too many on the iPad (check `MAX_FRAGMENT_UNIFORM_VECTORS`; the page already uses many), use a 64 x 1 float data texture like the terrain one. The full 400-point tree is kept on the CPU for the sound.
```glsl
vec3 bolt(vec3 rd, float tMax) {
  if (uBoltN < 2 || dot(rd, uBoltCone.xyz) < uBoltCone.w) return vec3(0.0);
  float g = 0.0;
  for (int i = 0; i < 47; i++) {
    if (i + 1 >= uBoltN) break;
    vec4 b = uBolt[i + 1]; if (b.w < 0.0) continue;                       // start of a new strand: no segment from the previous point
    vec3 A = uBolt[i].xyz, e = b.xyz - A;
    float ee = dot(e, e), de = dot(rd, e), dA = dot(rd, A);
    float s = clamp((de * dA - dot(e, A)) / max(ee - de * de, 1.0e-8), 0.0, 1.0);   // closest point on the segment to the ray
    vec3 Pp = A + s * e; float t = dot(rd, Pp);
    if (t <= 0.0 || t > tMax) continue;                                  // behind the camera or behind the ground or cloud
    float d = length(Pp - t * rd), w = 0.004 + t * uPix * 1.2;
    g = max(g, b.w * (exp(-d * d / (w * w)) + 0.05 * exp(-d * d / (w * w * 40.0))));
  }
  return vec3(0.78, 0.84, 1.0) * g * uBoltA * 5.0 / max(uExposure, 0.3);   // uBoltA = line amplitude from the time curve
}
```
Cost: one 47-iteration loop only for pixels inside the cone (a few percent of the screen) and only while a CG flash is on (0.2 to 0.6 s every 5 to 30 s). Channel visible only below the cloud (the call stays in `ucol`, composited under the cloud as now), so the in-cloud strands show only through glow, which is correct. The bolt is also hidden by the rain veil as now (rain is composited in the same pass).
IC flashes: no `bolt()` call; only the glow with the larger radius.

### 5. Thunder (`audio.js`)
```js
A.thunder = function (nearestKm, tree, T, cg) {     // tree: Float32Array of segment mid-points and lengths from GC.Bolt, relative to the observer
  var c = 0.3313 * Math.sqrt(1 + T / 273.15);       // km/s
  var delay = nearestKm / c;                        // no 25 s cap
  var g = (0.3 / Math.max(nearestKm, 0.3)) * Math.pow(10, -0.25 * (Math.max(nearestKm, 0.3) - 1) / 20) * smooth(26, 16, nearestKm);   // 1/r, 0.25 dB/km, out of range by 26 km
  if (g < 0.01) return { delay: delay, heard: false };
  // envelope: histogram of (r_i - rmin)/c over the segments, weight length / r^2, 0.1 s bins, sqrt for amplitude, smoothed over 0.25 s, then:
  //   Float32Array env -> gain.gain.setValueCurveAtTime(env * g * 0.9, t, env.length * 0.1)
  // low band: brown noise, lowpass fc(r) = 60 + 2000 * r^-0.9 Hz (cap 5000), r = rmin + c * time, drawn as an exponential ramp from fc(rmin) to fc(rmin + c * len)
  // crack (only if nearestKm < 4): bandpass 1500 to 4000 Hz noise, burst 0.03 to 0.12 s starting at t, gain = g * 10^(-8.75 * (nearestKm - 0.3) / 20) (air absorption at 2 kHz)
  // rain masking (optional): if raining, multiply g by 0.6
};
```
When no channel tree is available (hand presets, `GC.debug` hold), use the fitted envelope: length `T10 = 2.5 + 10.5 * (1 - exp(-d/0.8))` s, flat for the first 40 percent then falling 10 dB, tail to silence at 1.5 times T10. The pill: "N km away, thunder in S s" with S from the uncapped delay; beyond 24 km: "N km away, too far to hear".
Cost: one histogram of about 400 segments per flash, one `setValueCurveAtTime` array of up to 250 values: negligible.

### 6. Reading panel (replace the current Storm text; keep the tornado line)
When `flashy`:
`⚡ Lightning ✅ the data allows it: thunderstorm code 95, CAPE 2600 J/kg and 6 mm in the hour, so about 6 flashes a minute (rule: 0.4 x CAPE in kJ/kg x rain in mm/h, capped at 40). About 1 flash in 6 reaches the ground at this latitude (the rest stay inside the cloud and light it from within); the page draws them that way. Made-up: where each flash strikes, which kind it is, the branching shape of the channel, the number of strokes, and the sound. No weather feed reports these. Thunder comes 3 seconds per kilometre after the flash, and cannot be heard beyond about 20 km. What this is not: not a count or forecast of strikes, and not where lightning will really fall.`
When not allowed (no thunderstorm): `⚡ Lightning ❌ no thunderstorm in the data: the air is not unstable enough (CAPE X J/kg, code C). Switch "Lightning and thunder" on in Adjust to see how one looks.` Keep `Made-up` for the tornado, waterspout and microburst line unchanged.

### 7. Sample scenes (`js/presets.js` format; new `ov.stormKm` and `ov.stormAz` place the cell in front of the camera, `ov.flashHold` is for the screenshot hook below)
```js
{ id: 'lightning-distant', icon: '⚡', name: 'Distant storm flickering at dusk', level: 'Low, growing tall', sun: 'dusk', ov: { lightning: true, stormKm: 30, stormAz: 'view', shuffle: 3 }, cam: { alt: 0.002, pitch: 7, toward: 'away' },
  text: 'A storm 30 km away, too far to hear. Light from the flashes inside the cloud lights it up for a moment from within, in the warm colour of light that has crossed 30 km of air. Called sheet lightning; the old name "heat lightning" is just a storm too far to hear.',
  wx: wx({ low: 0.5, high: 0.45, code: 95, cape: 2200, t: 24, td: 18, precip: 3, gust: 14 }) },
{ id: 'lightning-near', icon: '⚡', name: 'A near cloud-to-ground flash', level: 'Ground to the top of the weather', sun: 'dusk', ov: { lightning: true, stormKm: 2.5, stormAz: 'view', flashType: 'cg', precipShare: 0.8, shuffle: 5 }, cam: { alt: 0.002, pitch: 14, toward: 'away' },
  text: 'A flash 2.5 km away: a branching channel from the cloud base to the ground, three or four strokes 60 milliseconds apart (you see a flicker), and thunder 7 seconds later with a sharp crack before the rumble.',
  wx: wx({ low: 0.7, high: 0.4, code: 96, cape: 3000, t: 26, td: 21, precip: 10, gust: 20 }) },
{ id: 'lightning-sheet', icon: '🌩️', name: 'Lightning inside the cloud', level: 'Low, growing tall', sun: 'el-20', ov: { lightning: true, stormKm: 12, stormAz: 'view', flashType: 'ic', shuffle: 9 }, cam: { alt: 0.002, pitch: 28, toward: 'away' },
  text: 'Most lightning never leaves the cloud. A flash inside lights the whole cloud from within for a few tenths of a second, with no bolt to see. Of ten flashes, six to eight look like this.',
  wx: wx({ low: 0.6, high: 0.5, code: 95, cape: 2000, t: 22, td: 17, precip: 2 }) },
{ id: 'lightning-anvil', icon: '⛈️', name: 'Anvil, rain and lightning at night', level: 'Ground to the top of the weather', sun: 'el-20', ov: { lightning: true, stormKm: 8, stormAz: 'view', precipShare: 0.8, shuffle: 11 }, cam: { alt: 0.002, pitch: 20, toward: 'away' },
  text: 'A thunderstorm 8 km away at night: the anvil spreads out in the lit sky, rain hangs under the base, flashes light up cloud and rain by turns, bolts reach down through the rain and thunder rolls in 23 seconds later.',
  wx: wx({ low: 0.75, high: 0.6, code: 99, cape: 3400, t: 28, td: 22, precip: 9, gust: 24, w300: { s: 40, d: 250 } }) }
```
`el-20` works for the atlas place (Maui, 20.7 N: the sun reaches -45 at midnight). If a place never gets that dark (mid-summer, above 50 degrees) `Sun.find` returns null and the page falls back to noon: for such places use `el-8` and say so.

### 8. Screenshots of a flash
Flash timing is by wall clock and random, so a screenshot cannot catch one. Add a debug hook (not a button) on `GC`:
```js
GC.flash = function (o) {      // o: { type: 'cg' | 'ic', km, az: 'view' | degrees, seed, t, hold }
  // builds the flash object exactly as startFlash() does, with a fixed seed and stroke list (3 strokes at 0, 60, 125 ms)
  // hold: true  -> the light curve is frozen at time t (default t = 0: the first stroke's peak) and no decay runs, so S.dirty stays false and the sharp redraw (GC.debug().sharp) completes with the flash on
  // hold: false -> plays once at real speed, with S.flashRand replaced by a seeded generator
};
GC.flash.clear = function () { S.fl = null; ... };
```
`GC.debug()` gets `flash: S.fl && { cg, km, seed, t, hold, rate: S.frame.flash.rate, strokes: S.fl.P.length }` and the existing `bolts` counter. A scene's `ov.flashHold: { type, km, az, seed, t }` makes the preset take its own picture on load, for the atlas card. A test script: load `index.html#atlas=lightning-near`, `GC.flash({type:'cg', km:2.5, az:'view', seed:7, hold:true})`, wait for `GC.debug().sharp`, screenshot, then `GC.flash({... t: 0.3 ...})` for the dim afterglow, and compare with and without. A deterministic mode (`?seed=` for `Math.random` in the flash loop) lets the whole sequence repeat.

## D. Costs and risks
- The new `bolt()` loop is the only per-pixel cost; early-out by cone; only on CG flash frames. If the iPad fails, fall back to the current plane line plus a 2-D canvas overlay of the branched tree (drawn like `Stars.draw`, ignoring occlusion by cloud in front).
- Uniform count: 48 vec4 extra; check `MAX_FRAGMENT_UNIFORM_VECTORS` on the target iPad.
- The ratio-to-ambient rule makes lightning invisible in the daytime cloud, which is right but will look like "no lightning" to someone who ran the old page at noon; the bolt itself stays visible. The reading panel must say so ("flashes are hard to see in daylight").
- Flash rate is tied to the `cumulonimbus` gate (`flashy`) and CAPE x P: a storm that the feed does not mark gets none. `lightning_potential` is not fetched; the exact name and availability are unchecked.
- The 100 lux at 1 km constant and the ambient table are fits to plausible numbers, not measurements.
- Sound is a model, not a recording; rain masking is a flat factor.
- Place the cell by `ov.stormKm`, `ov.stormAz`: needed for the scenes to put the storm in front of the camera, else a random cell may be behind it.
- Seeds: the cloud layout is seeded by place and day; the scenes use `shuffle`; re-render all four after any change that feeds the seed.

## E. Not covered
Ball lightning; positive lightning with long continuing current and sprites; upward (tower) lightning; St Elmo's fire; ground flash scars; lightning reflected in the sea; stepped-leader glow before the return stroke; moonlight in the ambient table; blur from rain on the lens; thunder from hail and wind; wind and temperature refraction (shadow zones); hand-set cell placement through the map; the sound of the rain; infrasound.
