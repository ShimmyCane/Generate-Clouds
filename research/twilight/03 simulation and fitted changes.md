# Simulation, the page's gaps, the fit and the proposed changes

Scripts live in the session scratchpad (not in the repo). Method only is kept here.

## What the page draws now (read from the code, 0.9.x)
- `sky()` in `js/shader.js`: single scattering, 16 steps along the view ray, 6 uniform steps along the sun ray (`sunOD`, to the top of the air), Rayleigh, Mie g 0.76 x haze, ozone triangle at 25 km; times `planetShadow(p) = smoothstep(RE-3, RE+9, d)` where d is the point's distance from the sun-earth axis (1 below the terminator plane). Plus a fill `sumS x BR x uMS / 4pi` with no shadow and no sun path (`Atmo.ms` table in `js/sun.js`, zero below -6 deg).
- `Atmo.sunAt(altKm, s, haze)` in `js/sun.js`: sunlight at a height straight above the camera = exp(-sunOD, 24 steps) x the same smoothstep. `skymodel.js` calls it for the low layer (middle of its depth, then greyed by cloud), mid layer base, and high layer: `uSun0`, `uSun1`, `uSunC`. Every cloud in a layer gets that one colour.
- Sun-ray density is clamped at h = 0, so a ray through the Earth is not opaque by itself (200 km chord of ground-density air gives T red about 0.3); only the smoothstep shadows it.
- No refraction anywhere.

## Reference runs (computed)
1. Sky: Monte Carlo of the full air (the page's own coefficients: Rayleigh, Mie g 0.76 albedo 0.87, ozone, black ground; hard Earth shadow; no refraction), 40 000 photons, per colour, sun +6 to -12 deg, antisolar views at 0.5-85 deg elevation and sun-side views. Compared with a Python port of `sky()` (old shadow, old fill table).
2. Clouds: refracted ray trace (Bouguer invariant n r sin psi = const, n-1 = 2.93e-4 exp(-h/8.4)), extinction along the curved path with the page's coefficients, sun disc averaged over its 0.267 deg radius, for cloud heights 2, 5, 8, 12, 25 km directly above the observer, compared with the page's `sunAt` x smoothstep.

## Findings
**Sunlight on clouds** (red channel transmitted, relative to the sun above the air; lit limit = last depression where red is 2% or more):

| Cloud height | Reference limit | Page now | Page fixed (below) |
|---|---|---|---|
| 2 km | 2.00 deg | 1.00 | 1.75 |
| 5 km | 3.00 | 1.75 | 2.50 |
| 8 km | 3.50 | 2.50 | 3.25 |
| 12 km | 4.25 | 3.00 | 3.75 |
| 25 km | 5.75 | 4.75 | 5.25 |

Red at d = 1 for a 2 km cloud: reference 0.14, page 0.022 (6x too dark); 5 km at d = 2: 0.126 vs 0.015 (8x); 8 km at d = 3: 0.084 vs 0.001; 12 km at d = 3: 0.19 vs 0.057. The old smoothstep centre sits 3 km up, which is about right for 8-12 km clouds once refraction is ignored, and wrong for 2-5 km clouds (at d = 0 a 2 km cloud already gets 0.084 where 0.28 is right, and 0.39 of the light at d = 0 is a ramp that was not meant to be there). High clouds (12-25 km) agree within 5% at small d.

**Sky: Earth's shadow and belt.** The old model has almost no visible Earth shadow. Antisolar luminance (x1e3, relative; MC | page now):

| Sun | 0.5-2 deg el: MC / page | 10 deg: MC / page | 30 deg: MC / page |
|---|---|---|---|
| -1.5 | 0.62 / 1.75 | 2.32 / 2.63 | 1.50 / 1.63 |
| -3 | 0.18 / 0.49 | 0.38 / 0.46 | 0.42 / 0.44 |
| -4.5 | 0.05 / 0.25 | 0.05 / 0.13 | 0.07 / 0.10 |

(shadow floor 0.18 vs 0.49 at -3, 0.05 vs 0.25 at -4.5: 2.7x and 5x too bright). The page's shadow contrast (peak / floor) is 1.07 at -3 where the MC gives 2.7: the band is invisible. The page's shadow colour is reddish (R/B 1.6-1.9) where the MC gives blue-grey (R/B 0.5-0.8). The cause is the unshadowed fill table, which is much too large for shadowed air near the horizon (the table was fitted to an average over views), plus the soft smoothstep letting sunlit air in. The Belt of Venus R/B peak: MC 3.6, 1.85 at -1.5 and -3; page 2.2, 1.7 (weak at -1.5). Above d = 0 and in the sunward sky the page is within 3-15% of the MC (mean |log10| 0.02 at +3 and +6, 0.06 at 0). Single scattering shows no ozone problem. At -6 and below the page is dark (fill zero), the MC floor is 0.1-0.5% of sunset brightness, a few times what the page draws; it matters only for faint glow and is left alone.

Where the page is right: sun-side colours and brightness above d = 0 (within 10%), the zenith blue by ozone, the sunward red band, the `sunAt` colours for clouds above 12 km at d < 3.

## The fit
Three small changes, constants fitted to the runs above.
1. **Refraction lift of the sun's direction used for shadows and sun path (eps).** Used in `sunOD` and `planetShadow` only; the phase functions keep the true sun. eps(el) = 0.5 deg x clamp(1 - el / 8, 0, 1), el in degrees (0.5 deg for sun at or below the horizon, falling to 0 at +8 deg). Value chosen by scanning 0.4-0.9 against the refracted reference for clouds at 2-25 km, d 0-7: mean |log10 error| in red 0.16 (eps 0.5; 0.54 with eps 0 and the old smoothstep), green 0.10, blue 0.18 (blue is the weak channel and small in absolute terms). The ray trace's lit limits want 0.8-1.1 deg; 0.5 is the compromise that keeps the colours right. A constant lift is accurate to a factor of 1.5.
2. **A narrow, physical shadow edge:** w = max(0.3, 0.0047 x (-b)) km, `smoothstep(RE-w, RE+w, d)`, b = dot(p, sunR) (negative; -b is the distance to the terminator plane). 0.0047 is the sun's angular radius in radians (tan 0.267 deg). Replaces `smoothstep(RE-3, RE+9)`. The width grows with distance from the grazing point (sun-disc penumbra), minimum 0.6 km total.
3. **A new fill table `Atmo.ms` below +8 deg**, refitted by least squares (weights 1/MC^2, all antisolar and sun-side views) after changes 1 and 2, because the old table was fitted against single scattering that was too bright in the shadow. Unweighted fill (no shadow term) was as good as shadow-weighted variants (mean |log10| 0.088-0.09), so no shader change is needed for it.

  | Sun el (deg) | R | G | B |
  |---|---|---|---|
  | -6 | 0 | 0 | 0 |
  | -4.5 | 0.0013 | 0.0006 | 0.0011 |
  | -3 | 0.0037 | 0.0021 | 0.0041 |
  | -1.5 | 0.002 | 0.0055 | 0.0116 |
  | 0 | 0.005 | 0.010 | 0.030 |
  | +3 | 0.04 | 0.04 | 0.07 |
  | +8 and above | unchanged: 0.133 0.14 0.17; 15: 0.18 0.196 0.25; 25: 0.2 0.233 0.315; 40: 0.205 0.24 0.35; 60: 0.18 0.23 0.35 | | |

Check against the MC (mean |log10| error, all views with signal; old table + old shadow vs new): sun +6 0.02 / 0.01; +3 0.02 / 0.01; 0 0.06 / 0.06 (bias +0.06); -1.5 0.12 / 0.13 (bias +0.11 to +0.05); -3 0.14 / 0.12; -4.5 0.34 / 0.13; -6 0.55 / 0.46. Shadow floor after the fix: 0.14-0.15 at -3 (MC 0.18) and 0.04 (MC 0.045) at -4.5, shadow R/B 0.5-0.6 (MC 0.5-0.8). The lit band is 1.3-1.5x brighter than the MC at -3 because the lift (refraction) is in the fix and not in the MC: this is the intended physical effect, and it makes the belt R/B 2.7-3.3 at 10 deg (MC 1.85). Expect the sky to hold its brightness about 0.3 deg of depression longer.

## Exact proposed changes
Files and where:

**`js/sun.js`** (constants must match the shader):
```js
// refraction: lift of the sun used for the sun-ray path and the Earth's shadow, degrees (sun at or below the horizon 0.5, none from +8)
Atmo.sunR = function (s) {
  var el = deg(Math.asin(GC.clamp(s[1], -1, 1))), e = 0.5 * GC.clamp(1 - el / 8, 0, 1);
  if (e <= 0) return s;
  var h = Math.sqrt(s[0] * s[0] + s[2] * s[2]) || 1e-6, ne = rad(el + e), c = Math.cos(ne) / h;
  return [s[0] * c, Math.sin(ne), s[2] * c];
};
function shadow(p, s) {                                  // s is the lifted direction
  var b = dot(p, s); if (b > 0) return 1;
  var d = Math.sqrt(Math.max(dot(p, p) - b * b, 0)), w = Math.max(0.3, 0.0047 * -b);
  var x = GC.clamp((d - (RE - w)) / (2 * w), 0, 1); return x * x * (3 - 2 * x);
}
```
`Atmo.sunAt` and `Atmo.sky`: compute `var sr = Atmo.sunR(s)` and use `sr` in `sunOD` and `shadow`; keep `s` for the phase functions (`mu`). `MST` becomes the table above (rows -6, -4.5, -3, -1.5, 0, 3, then the existing 8-60 rows).

**`js/shader.js`**:
```glsl
uniform vec3 uSunR;                                  // sun direction lifted by refraction, from Atmo.sunR
float planetShadow(vec3 p) {
  float b = dot(p, uSunR); if (b > 0.0) return 1.0;
  float d = sqrt(max(dot(p, p) - b * b, 0.0));
  float w = max(0.3, 0.0047 * (-b));
  return smoothstep(RE - w, RE + w, d);
}
vec3 sunOD(vec3 p) {  // as now but with uSunR in place of uSunDir (both the sph() call and the march)
  vec2 ta = sph(p, uSunR, RA); float dt = ta.y / 6.0; vec3 od = vec3(0.0);
  for (int i = 0; i < 6; i++) { vec3 q = p + uSunR * ((float(i) + 0.5) * dt); od += airDens(length(q) - RE) * dt; }
  return od;
}
```
`pR`, `pM` still use `uSunDir`. No change to the 16-step view march. Cost: one extra uniform; no extra loops.

**`js/skymodel.js`**: add `sunDirR: GC.Atmo.sunR(s)` to the frame; the three `sunAt` calls already go through `Atmo` and pick it up. **`js/renderer.js`**: `uSunR: v3()` in the uniforms (line 44) and `s3(U.uSunR, F.sunDirR)` with the other `s3` lines. The 24-hour timeline and the exposure estimate use `Atmo.sky`, so they follow.

**Optional step B (cloud lit by its own position, the biggest visual gain)**: every cloud in a layer now shares one colour. Add per layer a small log table of the transmitted sunlight at its height against the cloud's own sun elevation, and look it up per sample point:
```js
// skymodel.js: for layer height H in km, el samples (deg) [3, 0, -1, -2, -3, -4.5, -6, -8] -> 8 x vec3 of exp(-OD) x shadow x SUN_I (use Atmo.sunAt at the sun lifted to that elevation, same azimuth)
```
```glsl
uniform vec3 uSunLut[33];                              // 3 layers x 11 steps, el +3 down to -8 deg in 1.1 deg steps (log of the colour)
vec3 sunHere(vec3 q, int lay) {                        // the planet centre is the origin, so the sun's height at q is
  float el = degrees(asin(clamp(dot(normalize(q), uSunDir), -1.0, 1.0)));
  float f = clamp((3.0 - el) / 1.1, 0.0, 9.999);       // index 0..10
  int i = int(f); float t = f - float(i);
  return exp(mix(uSunLut[lay * 11 + i], uSunLut[lay * 11 + i + 1], t));   // replaces uSun0 / uSun1 / uSunC at the sample
}
```
(GLSL ES 1.0 needs a constant index for uniform arrays inside loops on some drivers; unroll the two reads or pass a 1-D texture.) Cost: one `normalize`, `asin`, and 2 uniform reads per cloud sample: on the iPad, only evaluated once per march step with the light march already costly; measure.

**Reading panel** (new row, from sun height; wording):
- Sun above 0: "Daylight: no Earth shadow yet."
- 0 to -1: "Sunset: the sky is brightest and reddest near the sun. The Earth's shadow begins to rise on the opposite horizon."
- -1 to -5 (clear east/antisolar sky): "Civil twilight ✅ Earth's shadow: the grey-blue band low on the side away from the sun is the shadow of the Earth on the air, X deg high now (rises about 3 deg for every degree the sun sinks). ✅ Belt of Venus: the pink band above it is sunlight reddened by its long path through the air, scattered back. Purple light: the blue sky overhead (ozone) mixed with the red glow."
- Clouds (from base heights): "Low cloud (1.5 km) loses direct sun when the sun is 2 deg down, mid cloud (4 km) at 3, high cloud (9 km) at 4; the clouds nearest the sun's horizon stay lit longest. Lit clouds are red because only the red light survives the slant path."
- -6 to -12: "Nautical twilight: only a faint glow low on the sun's side; the shadow fills the sky."
- Always: "What this is not: no volcanic or stratospheric aerosol (not in the weather data, so no second purple light), no moonlight, no ground light or city glow, no airglow. The reference uses a black ground and a standard ozone layer; colours are a physical estimate, not a photograph."
- ❌ lines: "Belt of Venus ❌ cloud hides the antisolar horizon" when cover (low) over 0.6, or when the sun is below -6 or above 0.5.

Sun-side `X deg high` uses e_s = 2.8 / 5.9 / 18 deg for d = 2 / 3 / 4 (interpolate a table in log d; the MC half-contrast edge 2.5, 6, 13 for 1.5, 3, 4.5).

## Four sample scenes (format of `js/presets.js`)
```js
{ id: 'belt-of-venus', icon: '🌆', name: 'Earth\'s shadow and the pink belt', level: 'Clear air, thin cirrus', sun: 'el-2', ov: { shuffle: 3 }, cam: { alt: 0.002, pitch: 9, toward: 'away' },
  text: 'Twenty minutes after sunset, looking east. The grey-blue band on the horizon is the shadow of the Earth; the pink band above it is the sun\'s reddened light scattered back. The edge climbs about 3 degrees for each degree the sun sinks.',
  wx: wx({ low: 0, mid: 0, high: 0.2, code: 1, rh: 40, cape: 0, aod: 0.1 }) },
{ id: 'twilight-red-undersides', icon: '🌇', name: 'Clouds lit red after sunset', level: 'Mid and high', sun: 'el-2', ov: { shuffle: 5 }, cam: { alt: 0.002, pitch: 12, toward: 'sun' },
  text: 'The ground is in shadow but the cloud bases at 4 and 9 km still see the sun through the grazing air: they glow red and orange underneath while the low horizon fades to violet. Lower cloud has gone dark already.',
  wx: wx({ low: 0.15, mid: 0.5, high: 0.4, code: 2, rh: 55, frz: 3.4, cape: 0, aod: 0.08 }) },
{ id: 'afterglow-cirrus', icon: '🌌', name: 'Afterglow on high cirrus', level: 'High', sun: 'el-4', ov: { shuffle: 9 }, cam: { alt: 0.002, pitch: 24, toward: 'sun' },
  text: 'Four degrees below the horizon only cloud above about 10 km is still lit. Cirrus glows dull red against a deep blue sky. Anything lower is a dark silhouette.',
  wx: wx({ low: 0.2, mid: 0, high: 0.6, code: 1, rh: 45, cape: 0, aod: 0.08 }) },
{ id: 'purple-light-haze', icon: '🌆', name: 'Purple light over a hazy horizon', level: 'Haze, broken low cloud', sun: 'el-1', ov: { shuffle: 2, haze: 2.4 }, cam: { alt: 0.002, pitch: 6, toward: 'sun' },
  text: 'Haze (smoke or dust) widens and reddens the glow on the sun\'s side and dims it; the blue overhead from the ozone layer and the red glow together read purple. Low broken cloud is already in shade.',
  wx: wx({ low: 0.3, mid: 0, high: 0.25, code: 2, rh: 70, cape: 0, aod: 0.35, pm25: 28 }) },
```
Scene notes: `belt-of-venus` is the textbook case (clear, antisolar, d about 2-3). `twilight-red-undersides` and `afterglow-cirrus` face the sun (the red cloud undersides are on that side). `purple-light-haze` is the awkward one: haze barely changes the antisolar twilight (computed), so the picture is a modest change from the clean case; it shows the purple only if the fix to `Atmo.ms` and the shadow edge go in.

## Risks and costs
- Visual regression: every dusk preset and the timeline change (lift moves the dusk about 0.3 deg later; shadow band becomes visible). Look at several scene types before and after. The seeds are not touched.
- The fill table is fitted against a black ground and no refraction; sun-side +/-20% remains. Re-render `dusk`, `sc-undulatus` and sunrise presets.
- `sunOD` still has 6 uniform steps: fine for the sky (checked against 120 steps and a table: within 8%), coarse at grazing paths. Not changed.
- eps = 0.5 under-lifts for the lit-limit table (reference wants 0.8-1.1) and over-brightens the sky's lit band by 30-50% compared with the no-refraction MC; both are intended trade-offs.
- Step B adds shader cost; try on an iPad.
- Not covered: stratospheric aerosol layer, moon, airglow, ground albedo, the flattened sun disc and green flash, a drawn sun at the refracted position, terrain-height sun colour for alpenglow beyond step B.
