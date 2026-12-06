# 03 Simulation and the fitted rule

## The reference calculation (scratchpad, not in the repo)
Python/numpy single-scattering ray march, 96 × 64 pixels, 80° field of view, camera on the ground.
- Haze: exponential, scale height 1.5 km, vertical optical depth τ; phase HG g 0.76; Tsun = exp(-τ·exp(-h/H)/sin(el)); Tcam exact.
- Cloud: a base plane at 2 km with a smooth-edged gap mask (28% gaps, cells of 4 to 10 km). A sample is lit if its sun ray reaches the plane in a gap.
- Reference: 160 to 400 uniform steps to 40 km (or to 6 km height). Rayleigh sky along the same ray (scale height 8 km) is the background for contrast.
- Swept: sun 4°, 10°, 20°, 40°; τ 0.03, 0.1, 0.3, 0.8, 1.5; view toward the sun and away.

### Result 1: shaft visibility ΔL / L_background (5th to 95th percentile spread of haze light over the mean sky light)
| sun | view | τ 0.03 | 0.1 | 0.3 | 0.8 | 1.5 |
|---|---|---|---|---|---|---|
| 4° | toward | 3.0 | 3.1 | 2.4 | 0.76 | 0.13 |
| 10° | toward | 2.2 | 2.3 | 2.3 | 1.2 | 0.36 |
| 20° | toward | 1.5 | 1.9 | 2.3 | 2.1 | 1.2 |
| 40° | toward | 1.5 | 2.4 | 3.0 | 3.3 | 3.0 |
| 4° | away | 0.054 | 0.058 | 0.043 | 0.019 | 0.006 |
| 10° | away | 0.046 | 0.043 | 0.038 | 0.026 | 0.010 |
| 40° | away | 0.070 | 0.065 | 0.080 | 0.085 | 0.046 |
Readings: (1) toward the sun the shafts are a large fraction of the sky's clear-air light (forward Mie dominates the Rayleigh sky); in a real picture the cloud and sun glare are the background, so the page should scale them down (real contrast 0.1 to 0.3). (2) The **dependence on τ is a bell that falls out of the integral**, no extra gate: at low sun the peak is τ about 0.05 to 0.3 and the shafts are 4× weaker at τ 0.8 and about 20× weaker at 1.5 (the sun's own light is lost in the haze); at higher sun the peak moves to thicker haze. (3) Away from the sun the shafts are about 50× fainter, 2 to 8% of the sky light: right at the visibility threshold, as in reality (anticrepuscular rays are subtle). (4) Ideal shadows give modulation depth (p95-p5)/(p95+p5) of 0.9 to 1; real shafts are shallower because multiple scattering fills the shadows.

### Result 2: how few steps the page can afford
Mean over 24 cases (sun 4 to 40°, τ 0.1, 0.3, 0.8, toward and away); correlation with the 400-step reference after removing the mean, jittered per pixel:
| steps N | correlation | worst case | relative RMS |
|---|---|---|---|
| 6 | 0.82 | 0.66 | 0.62 |
| 8 | 0.89 | 0.76 | 0.44 |
| 12 | 0.90 | 0.81 | 0.42 |
| 16 | 0.97 | 0.91 | 0.23 |
The mean level is within 1% at every N (jitter). Midpoint sampling (no jitter) gives the same correlation, so the error is mostly coarse sampling of the gap pattern, not noise. A quadratic step spacing (dense near the camera) and a shorter range cap were tried and were **worse** (corr 0.85 and 0.58 for caps 40 and 8 km): the distant haze carries shafts, so keep uniform spacing to a 40 km cap.

### Result 3: screen-space radial blur (option b), rejected
Blurring the "gap seen on screen" mask toward the sun's screen position: correlation with the reference 0.65 to 0.82 at sun 40° with the sun in view, 0 to 0.34 at 10 to 20°, **negative** (-0.2 to -0.5) at 4° with τ 0.3 and more; undefined for every view where the sun is off screen (all anticrepuscular views, half the others). It also cannot shade haze in front of a dark cloud with the sun beside it. Rejected as the method. It would need only 16 texture taps, but it is wrong in kind.

## The rule (build)
**Decision: option (a), a short march along the view ray under the cloud base, with one cheap sun-shadow lookup per step.** Cost is about N×2 cloud-density lookups per pixel against about 220 for `marchVol` (uSteps 44, 4 light steps each): roughly +10% at N 12, only for rays that pass under the low base. Use N = 12 in motion, 24 in the still "sharp" frame (same switch as `uFineK`), plus the existing per-pixel `jit`.

### Model (js/skymodel.js) outputs `shaft` = [strength, tauV, N-still, fill]
```
tauV     = clamp((hz - 0.3) / 6.5, 0.02, 1.2)          // inverse of hz = 0.6 + 6.5 AOD, RH growth already inside hz; fog (hz 18) saturates at 1.2
gCloud   = smoothstep(0.08, 0.30, covLow) * (1 - smoothstep(0.80, 0.97, covLow))     // broken low cloud
gCloud  *= 1 - smoothstep(3.5, 5.0, lowBase)            // km; high base: little haze beneath
gSun     = smoothstep(0.3, 3.0, sunEl) * (1 - 0.6 * smoothstep(25, 60, sunEl))       // degrees
gHaze    = smoothstep(0.02, 0.08, tauV)
strength = gCloud * gSun * gHaze * (precip heavy ? 0.7 : 1)
```
The sun-in-view and the bell in τ are not gated: the phase function and the integral produce them. Mid-layer gaps are not used in the first version (mid and high only dim uniformly via `sunReach`): see not covered.

### Shader (js/shader.js), after `sunReach`, before `precipVeil`
Constants: HS = 1.5 (km, haze scale height), KSH = 0.35 (brightness gain, to tune by eye: single scattering overshoots, see Result 1 note), FILL = 0.15 (floor from multiple scattering), TCAP = 40 (km).
```glsl
uniform vec4 uShaft;   // x strength, y tauV, z steps in a still frame, w fill

float sunReach2(vec3 pl) {                     // sunReach with 2 taps (35% and 85% through the slab along the sun ray), low layer only
  float sy = max(uSunDir.y, 0.05);
  float k0 = max((uL0a.x - pl.y) / sy, 0.0);
  float slab = (uL0a.y - uL0a.x) / sy;         // path length through the slab, km
  float od = 0.0; gLay = 0.0;
  for (int i = 0; i < 2; i++) { vec3 q = pl + uSunDir * (k0 + slab * (0.35 + 0.5 * float(i))); od += cloudD(toPlanet(q.xz, q.y), uL0a, uL0b, uL0w, 1) * slab * 0.5; }
  return exp(-od * uL0a.w * 0.5);
}
vec3 shafts(vec3 rd, float tMax, float jit) {  // light scattered by the haze under the low cloud; ray starts at the camera (uAlt)
  if (uShaft.x < 0.01 || uAlt >= uL0a.x) return vec3(0.0);
  float base = uL0a.x;
  float t1 = min(min(tMax, TCAP), rd.y > 0.001 ? (base - uAlt) / rd.y : TCAP);
  if (t1 <= 0.0) return vec3(0.0);
  float sig0 = uShaft.y / HS;                              // per km at the ground
  float mu = dot(rd, uSunDir);
  float g = 0.76;
  float P = (1.0 - g * g) / (4.0 * PI * pow(1.0 + g * g - 2.0 * g * mu, 1.5));
  float sy = max(uSunDir.y, 0.05);
  float dt = t1 / float(N); float L = 0.0;
  for (int i = 0; i < N_MAX; i++) {                        // N from uniform, break when i >= N
    float t = (float(i) + jit) * dt;
    vec3 p = vec3(rd.x * t, uAlt + rd.y * t, rd.z * t);
    float h = max(p.y, 0.0);
    float e = exp(-h / HS);
    float Tsun = exp(-sig0 * HS * e / sy);
    float Tcam = exp(-sig0 * HS * (exp(-uAlt / HS) - e) / max(rd.y, 0.05));   // rays near horizontal: use sig0 * t
    float m = FILL + (1.0 - FILL) * sunReach2(p);
    L += sig0 * e * P * Tsun * m * Tcam * dt;
  }
  return uSunC * (KSH * uShaft.x) * L;                      // sunlight colour at the ground: gold when low
}
```
Add the result to `ucol` (before the cloud march, `under` case: it is in front of the clouds) as `ucol += utr * shafts(rd, tMax, jit)`, and multiply `utr` by `exp(-sig0 * tEff)` of the haze (small, optional). For near-horizontal rays use `Tcam = exp(-sig0 * e * t)` (the formula in the code needs a guard on rd.y). Use the same GLSL declaration order care as the rainbow: `shafts` after `sunReach2` and `cloudD`.

Uniforms and plumbing: one `vec4 uShaft` in `js/renderer.js` from the model's `shaft`; nothing in `js/sun.js` changes (the air numbers stay equal). No new texture, no new data file.

### How it moves and varies
- **Time lapse:** `sunEl` falls, `Tsun` and the slant lengthen, gSun and warm colour (`uSunC`) follow; shafts lengthen toward sunset and vanish at 0.3° (the model's twilight sky takes over). Cloud drift moves the shadows, so shafts sweep.
- **Data:** more AOD or humidity raises τ: faint to strong to washed out (the bell above). Cover decides the gate; the drawn clouds decide where.
- **Strength:** with the sun low and τ 0.1 to 0.5 the shaft light is the dominant haze term toward the sun; at τ above 1 it drops 4 to 20×; away from the sun it is about 1/50 and appears only as a faint banding.

### Reading panel (js/skymodel.js, one line like the rainbow's)
Met: "Crepuscular rays ✅: sun {el}° up, {cov}% low cloud with gaps, haze {τ} thick enough to show the light. Look toward the sun for shafts that fan out from it; opposite the sun only faint parallel bands that meet at the point below the horizon (anticrepuscular)."
Not met, with the first failing reason: "❌ overcast / clear sky / sun too high or set / air too clean (no haze to catch the light) / cloud base too high".
Note: "What this is not: the forecast gives cloud cover, haze and humidity, not where the gaps are. The shafts are the shadows of the clouds drawn here in a haze layer computed from the aerosol reading; their places and widths are made up. Single scattering only (no glow filling the shadows beyond a fixed floor), no rays from thin high cloud or mid-level gaps, no true penumbra from the sun's disc."

## Sample scenes (js/presets.js format; `cam.toward` 'sun' or 'away'; `ov.shuffle` picks the cloud arrangement, search a few values and keep the best)
| id | name | conditions | sun | camera | wx fields |
|---|---|---|---|---|---|
| `crepuscular-low` | Rays at low sun | stratocumulus breaking, gold fan converging on the sun; classic | `el7` | alt 0.002, pitch 12, toward `sun` | `low 0.5, code 2, rh 70, vis 22, aod 0.25, pm25 12, cape 100` |
| `crepuscular-afternoon` | Rays in the afternoon | fair-weather cumulus, short pale shafts, weaker, sun high | `el28` | alt 0.002, pitch 22, toward `sun` | `low 0.38, code 1, rh 55, aod 0.15, cape 350` |
| `anticrepuscular` | Rays opposite the sun | faint parallel bands across the sky converging low; says honestly that they are subtle (about 4%); wide view | `el5` | alt 0.002, pitch 20, toward `away` | `low 0.5, code 2, rh 65, vis 30, aod 0.2, pm25 8` |
| `rays-smoke` | Rays in smoky air | red sun, thick haze (bell falling off): short soft rays, low contrast | `el4` | alt 0.002, pitch 8, toward `sun` | `low 0.45, code 2, rh 40, vis 5, aod 0.9, pm25 60, dust 0` |
Optional fifth: showers and rays, `el9`, `low 0.4, code 81, precip 2, rh 80, aod 0.1`, `ov: { precipShare: 0.8, shuffle: 7 }`, toward `sun` (shafts plus rain curtain). A physically correct scene can be a bad example; pick a layout where the gap is near the sun, and say so in the scene text.

## Costs and risks
- +10% at N 12 for under-base rays; N 24 in a still frame; skipped entirely when `uShaft.x` is 0 or the camera is above the low base (aircraft view unsupported).
- Jitter noise: N 12 gives relative RMS 0.4 against the reference; the still-frame 24 steps fixes it; if the motion frame looks grainy use a per-pixel blue-noise `jit` or 16 steps.
- `sunReach2` with 2 taps misses thin cloud edges at the lowest sun (long slants): expect over-soft shafts below 5°; raise to 3 taps there if needed.
- KSH and FILL are unfitted (the reference is single scattering with no cloud-lit background): tune by looking at the four scenes; target shaft/sky contrast 0.1 to 0.3 toward the sun. That is a tuning step, not a measured value.
- Seeds: scenes depend on place and day through the cloud seed; re-render after any change feeding the seed.
- The page's thin built-in haze (see 02) is left alone; the shaft pass carries its own extinction.

## What is not covered
Mid-layer or high-layer gaps (altocumulus, castellanus; needs a layered `sunReach` with shaped L1), cirrus shadows, rays seen from above the cloud, shadows cast by terrain, penumbra from the sun's disc, multiple scattering beyond a floor, the sun's own glare/aureole in the cloud-lit background, true horizon-to-horizon anticrepuscular arcs beyond 40 km, coloured shafts from smoke layers aloft, fog columns. Rain-curtain shafts rely on the existing veil.
