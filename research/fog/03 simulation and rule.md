# 03 Simulation, fitted rule, and how to build it

Scripts are in the session scratchpad (`.../scratchpad/fog/sim.py`, `mc.py`), not in the repo. Numbers below are the reference run.

## A. Extinction against water content and visibility
The table is in `01 physics.md`. Formula `beta [per km] = 1500 LWC [g/m³] / r_eff [µm]`, `V = 3.912 / beta`. Against Kunkel's independent visibility fit the formula (r = 10 µm) is within a factor of 1.3 at LWC 0.1 to 0.4, and a smaller r matches at lower LWC, so it is good enough: one number `beta`, the same for all three colours.

## B. A fitted rule for radiation and valley fog
`smooth(a,b,x)` is the usual smoothstep. Inputs per hour: spread `t - td` (°C), 10 m wind `s` (m/s), `cmh = max(mid, high)` cloud fraction, `hss` = hours since the last sunset, `relief` = local relief in metres (90th minus 10th percentile of the ground within about 5 km).

```
rW    = 1 - smooth(1.5, 4.0, s)
rC    = 1 - smooth(0.3, 0.8, cmh)
night = smooth(0.5, 4.0, hss)                       // 3 to 5 h of cooling
cool  = 2.5 * clamp(relief/150, 0, 1) * rW * rC * night      // cold pool: the basin is up to 2.5 °C colder than the grid cell
rS    = 1 - smooth(0.8, 3.0, spread - cool)
P     = rS * rW * rC * night                        // 0..1
Fg    = smooth(0.15, 0.65, P)
LWC   = 0.02 + 0.20 * P * (1 - exp(-max(hss-1,0)/5))          // g/m3
reff  = 6 + 6 * (1 - exp(-max(hss-1,0)/5))                    // µm
beta_rule = Fg^2 * 1500 * LWC / reff                          // per km
depth = (25 + 175 * (1 - exp(-max(hss-1,0)/6))) * (0.5 + 0.5*P)    // m
```

Defended against typical climatology (the checks the simulation printed, clear calm night, 6 h after sunset unless stated):

| Check | Rule gives | Observed (rounded, from the reviews) |
|---|---|---|
| Spread, flat land, wind 1 m/s | P 0.98 at 1 °C, 0.76 at 1.5, 0.43 at 2, 0 at 3 | fog needs dew-point depression under about 2 °C at dusk |
| Spread with 150 m relief | P 1.0 up to 3 °C, 0.76 at 4, 0 at 5.5 | valley floors 2 to 6 °C colder than the grid mean, so valley fog from a 3 to 4 °C grid spread |
| Wind | 0.98 at 0.5 to 1 m/s, 0.88 at 2, 0.34 at 3, 0 at 4 | fog needs under 2 to 3 m/s; mixes out above 3 to 4 |
| Mid / high cloud | 0.98 at 30%, 0.63 at 50%, 0 at 80% | thick cloud cover stops radiation fog |
| Hours since sunset (spread 1, wind 1) | 0.05 at 1 h, 0.38 at 2, 0.78 at 3, 0.98 at 4 | onset 3 to 5 h after sunset |
| Evolution (P = 1) | 2 h: 52 m, beta 12, V 330 m. 4 h: 94 m, beta 19, V 206 m. 6 h: 124 m, beta 22, V 174 m. 12 h: 172 m, beta 26, V 149 m | shallow at first, 100 to 200 m after a long night; mature fog visibility 100 to 250 m; deepening 5 to 20 m an hour |
| Early hours | P 0.38 at 2 h gives beta 2.3 (V 1.7 km): mist, then fog at 3 h | mist forms first and thickens into fog |

### Advection (sea) fog
Over water or on a coast with the wind off the sea (the shader already knows "over water" in `uFeatB.w`; the model knows the land mask at the place):
```
Padv = (1 - smooth(0.8, 2.5, spread)) * smooth(2, 4, s) * (1 - smooth(9, 13, s)) * seaWind     // seaWind: 1 if the wind blows from water, else 0.3
beta_adv = Padv^2 * 25 ; depth_adv = 120 + 100 * smooth(3, 8, s)     // m ; no night needed
```
and `P = max(P, Padv)`, `beta = max(beta_rule, beta_adv)`. Steam fog (sea smoke) is **not** in the rule (needs a water temperature feed; `02`, item 8).

### Data first
```
if (code is 45 or 48) beta_data = (vis != null ? 3.912/max(vis,0.03) : 15);  P = max(P, 1)  // the model says fog
else if (vis != null && vis < 5) beta_data = 3.912 / vis                     // fog (vis < 1) or mist (1 to 5)
beta = max(beta_rule, beta_data);  depth = lerp(40, depth, smooth(0.8, 4, beta))   // mist is shallow (40 m)
```
The rule only makes fog where the data allows it; the data alone makes fog where the model says so.

### Valley and the top altitude
`floor` = 10th percentile of the ground height within about ±5 km of the place (fine map; the coarse map's lowest cell near the place otherwise; 0 over the sea). `top = floor + depth/1000` km above sea. With relief over 60 m and no model fog, cap `depth <= max(0.85 * relief, 20 m)` (a cold pool seldom overtops its valley). Over the sea `floor = 0`. The new field comes from `js/terrain.js` (a `Tn.localFloor` and `Tn.localRelief`, computed when a height map is built).

### Burn-off over the time lapse
Energy to clear: `Eneed = depth * (2.5e6 * LWC*1e-3 + 1.2*1005*1.0)` J/m² (1 K of warming). Energy in: `Ein(t) = 0.06 * 1000 * 0.75 * integral of sin(el) * (1 - 0.7*cmh) dt` from sunrise (only while sin(el) > 0.03, ramped in over 0.03 to 0.13). `x = clamp(Ein/Eneed, 0, 1)`; then
```
depth(t) = depth0 * (1-x)^0.6        // lowers slowly, then goes
beta(t)  = beta0  * (1-x)^1.3        // thins faster: visibility lifts first
```
`depth0`, `beta0` are the values at sunrise. The factors (1-x)^0.6: 1, 0.87, 0.74, 0.58, 0.38, 0 at x = 0, .2, .4, .6, .8, 1; beta: 1, 0.75, 0.51, 0.30, 0.12, 0. Reference run (clear sky, hours after sunrise to clear):

| Case | 50 m | 100 m | 200 m | 300 m |
|---|---|---|---|---|
| 45° N, October | 2.5 | 3.5 | 5.3 | 6.9 |
| 45° N, December | 2.8 | 4.2 | 7.3 | never |
| 52° N, December | 3.3 | 5.3 | never | never |
| 52° N, March | 2.6 | 3.7 | 5.4 | 7.0 |
| 35° N, January | 2.4 | 3.5 | 5.2 | 7.1 |
| 45° N, Oct, 80% cloud above | 3.8 | 5.7 | never | |

Observed: shallow fog clears in 1 to 3 hours, 100 m fog in 2 to 4 (the fit is 3.5, a little long, deliberately, because the page's ground heating is a guess), deep winter fog at 45° N and above can last all day (it does here). The rule is applied on top of the data's own change: after sunrise the model's `t - td` also widens, which thins the fog through `rS`, so the burn-off is partly counted twice; it errs toward earlier clearing. Adjust the 0.06 to move all times together.

### Time lapse
Compute `P`, `beta0`, `depth0` per hourly model in `GC.Sky.build` (needs `hss` and the terrain numbers there, so `build` gets `ctx = {relief, floor, land}`), store in the model as `fogRaw`. In `model.at(simT)` the timeline already blends between hours (as it does for the sea): blend `beta0`, `depth0` linearly between hours, then apply the burn-off `x(simT)`. Finally `uFog = [top, beta, depth, g]`. Fog fades in as `hss` crosses 2 to 4 (P rises), which is the real onset.

## C. Seen from above and from inside (Monte Carlo)
Monte Carlo of a slab, Henyey-Greenstein g = 0.85, no absorption in the droplets, 20 000 photons. Reflectance from above (ground albedo 0.05 to 0.2; sun at 30° or 60° high; the 0.5 column uses cos 0.5):

| tau = beta H | R sun 17° (cos 0.3) | R sun 53° (cos 0.8) | ground still seen through exp(-tau) | transmission to the ground, T = 1 - R (cos 0.5, black ground) |
|---|---|---|---|---|
| 0.5 | 0.35 | 0.21 | 61% | 0.91 |
| 1 | 0.43 | 0.23 | 37% | 0.84 |
| 2 | 0.53 | 0.28 | 14% | 0.72 |
| 4 | 0.60 | 0.36 | 2% | 0.54 |
| 8 | 0.69 | 0.50 | 0 | 0.45 |
| 16 | 0.78 | 0.64 | 0 | 0.31 |
| 32 | 0.86 | 0.78 | 0 | 0.19 |

The columns with ground albedo 0.2 are lifted by the bright ground; the T column uses a black ground (cleaner). Fit used in the shader: `T(tau) = (1 + 0.2 tau)^-0.8` (0.84, 0.72, 0.46, 0.20 at tau 1, 2, 8, 32 against 0.84, 0.72, 0.45, 0.19), and `R = 1 - T` for the brightness of a fog top. (A two-stream formula with g = 0.85 underestimates R by about 40% at tau 8 and was dropped.)

**Sea of fog above:** colour is the cloud-top colour (sun-lit diffuse white); a 100 m layer needs beta about 40 per km (tau 4) to hide the ground; with beta 10 it is a veil (tau 1, 37% of the ground contrast). A valley's fog is deepest in the middle (bright, tau 4 to 12) and thins to the edges (darker grey, ground showing) because `tau` follows the local depth `top - ground`.

**Inside:** transmission `exp(-beta d)`. Sun disc `exp(-beta H / sin(el))` at beta 10 per km, H = 100 m: 0.13 at 30°, 0.02 at 15°, 0.001 at 8°. At beta 20, H = 150 m the sun is invisible below 50° (T = 0.02 at 50°); at beta 5, H = 100 m a disc up to 15° (T = 0.15 at 15°, 0.03 at 8°). The ground light is 82% of the open-air value at tau 3 and about 45% at tau 8 (fog is bright, not dark). The glow round the sun: phase at 1°, 3°, 10°, 30°, 90° is 81, 71, 26, 2.2, 0.1 times isotropic; with the sun at slant tau 2 the glow is 5 times the diffuse radiance at 1°, 1.8 times at 10°, 0.15 at 30°.

## D. The shader: one analytic layer, no marching

### Why "fills terrain below altitude H" needs no terrain code in the fog
Fog is the region `hsOf(p) < top` above the ground. The ray already stops at the ground (`tG` from `groundTrace`). So the fog on a ray is the part of `[0, tG]` where the ray's altitude is below `top`. Where the terrain is above `top` (peaks) the ray hits ground before it ever enters the fog: the peak stands clear, with a sharp flat edge at `top`. Where the terrain is below `top` (valleys) the ray crosses the plane and runs to the ground inside fog: the valley is full. The fog depth under any point is `top - terrain height there`, so edges thin naturally. `terrainH`/`hsOf` are used only on the CPU side (to pick `floor`) and for the column depth at the hit point, which is just `top - (ga + rd.y * tG)`.

The ray altitude is `h(t) = ga + rd.y t + (1 - rd.y²) t² / (2 RE)` (the form `hsOf` uses with the ray's own `x`, `z`), a quadratic in `t`; the curvature matters (a 30 km ray drops 70 m).

### Pseudo-code (GLSL, declared before `main`, applied before `col *= uExposure`)
```glsl
uniform vec4 uFog;     // x top altitude km above the sea, y extinction per km (0 = no fog), z depth km (unused by the maths, for the reading), w phase asymmetry (0.85)

// the part of the ray (0 .. tG) that lies below the fog top: returns (t0, t1), t1 <= t0 when none
vec2 fogSpan(vec3 rd, float tG, float beta) {
  float ga = uAlt - uSea2.y, Ht = uFog.x - uSea2.y;
  float a = 0.5 * (1.0 - rd.y * rd.y) / RE, b = rd.y, c = ga - Ht;
  float disc = b * b - 4.0 * a * c, t0, t1;
  if (c < 0.0) {                                    // the camera is in the fog: leave it by the top
    t0 = 0.0; t1 = -2.0 * c / (b + sqrt(max(disc, 0.0)));   // the one positive root
  } else {                                          // above the top: only a descending ray enters
    if (b >= 0.0 || disc <= 0.0) return vec2(0.0, -1.0);
    t0 = 2.0 * c / (-b + sqrt(disc)); t1 = 1.0e9;
  }
  if (tG > 0.0) t1 = min(t1, tG);                   // the ground ends it (peaks above the top end it before it starts)
  t1 = min(t1, t0 + 14.0 / beta);                   // beyond 14 optical depths nothing more shows
  return vec2(t0, t1);
}

vec3 fogApply(vec3 col, vec3 rd, float tG, float mu) {
  float beta = uFog.y; if (beta <= 0.0) return col;
  vec2 sp = fogSpan(rd, tG, beta); if (sp.y <= sp.x) return col;
  float tau = beta * (sp.y - sp.x), T = exp(-tau);
  float ga = uAlt - uSea2.y, Ht = uFog.x - uSea2.y;
  float tm = 0.5 * (sp.x + sp.y), zm = ga + rd.y * tm;
  bool above = ga > Ht;
  float colTau = beta * max(Ht - (ga + rd.y * sp.y), 0.0);      // from above: the local depth at the ground it meets
  float up = beta * max(Ht - zm, 0.0);                          // inside: fog above the middle of the ray
  float w = above ? 1.0 - pow(1.0 + 0.2 * colTau, -0.8) : pow(1.0 + 0.2 * up, -0.8);   // MC fit: brightness of the top / light reaching the point
  float sinE = max(uSunDir.y, 0.03);
  vec3 Sd = (uSun0 * 0.55 * uGain + mix(uAmbBot, uAmbTop, 0.6)) * w;                 // same as the cloud-top light in marchVol
  float tauSun = beta * max(Ht - zm, 0.0) / sinE;               // slant path from the middle of the ray up to the sun
  float ph = hg(mu, uFog.w) * 4.0 * PI;                          // 1 = isotropic
  vec3 Sg = uSun0 * uGain * 0.35 * ph * exp(-tauSun) * (above ? 0.0 : 1.0);   // forward glow only from inside; from above the top's own light already has the forward lobe in Sd (add 0.5 * ph on Sd when above)
  return col * T + (Sd + Sg) * (1.0 - T);
}
```
Notes: (1) the sun disc inside the fog is not a special case: it is in `col` (the sky pass) and the ray toward it leaves the fog through the top, so `T = exp(-beta H / sin(el))` falls out. (2) Constants 0.55, 0.35, 0.5 are matched to the cloud-top formula `sunC * (beer*ph + soft)` and are the first things to tune after a look. (3) Fog on the ground colour: a lit ground in fog should be dimmed by `T(tau_above)` (sun cut off); not in the first version: it is hidden by the opacity when tau is above 2. (4) Panorama export uses the same `rd`, so it works unchanged.

### Uniforms, model fields
- Model: `fog: { top, beta, depth, g, P, kind: 'reported'|'allowed'|'advection'|'mist', why: [...] }` from `build`; `uFog: [top, beta, depth/1000, 0.85]` from `at`. Renderer: one `uFog: v4()` line and one `.set`.
- Skymodel changes: (1) when the fog module is on, the old `fog` branch (code 45/48 forces `lowKey = 'stratus'`, `lowBase 0.03`, `hz >= 18`) must be dropped for fog-only hours: haze goes back to the aerosol value, since the layer does the extinction. Keep the stratus branch only when `cl` (low cover) is high. (2) Over a fogged ground, the cloud `fogK` is unchanged. (3) Exposure: `scene` luminance is computed from sun and sky only; inside a thick fog the light on the ground is `T` times it, so the ambient and exposure are right for the light but the fog colour needs `w` as above (checked in the sim, not in the page).
- `js/terrain.js`: `Tn.localFloor` (km), `Tn.localRelief` (m).
- Preset fields proposed: `sun: 'rise+N'` (N hours after the first 1° crossing, robust in winter when `elN` may never be reached), `place: {name, region, lat, lon}` (the atlas place is Wailea; fog needs relief or sea), `ov.fog: {beta, depth}` (like `ov.haze`) to force the picture.

### Cost
GPU: one quadratic, 2 square roots, 1 `exp`, 2 `pow`, 1 `hg` per pixel, no loop, no texture, no ray marching: under about 1% of a frame, safe for the iPad. CPU: 12 `Sun.pos` calls per `at()` for the burn-off (or cache by minute); 144 per hourly `build` for `hss`; a percentile of the height map when it loads. Cloud march is not changed.

### Reading-panel wording (one line, 🌫️)
`Fog: [reported by the weather model | possible, the air allows it]. ✅ moist: air 3.8 °C, dew point 3.4 °C, 0.4° apart. ✅ calm: 0.8 m/s. ✅ clear above: 5% cloud. ✅ 9 h after sunset: cooling needs 3 to 5. ✅ valley: 540 m of relief lets cold air pool. The fog fills the valley to about 820 m (top), visibility about 200 m, and burns off about 3 h after sunrise. Made-up: the depth, the top, the droplet size and the burn-off are not in any forecast. What this is not: fog from a forecast model is not a measurement. The model sees squares about 10 km wide, so it misses fog in narrow valleys and invents fog over flat wet ground. Do not use it to decide whether to drive. Not drawn: freezing fog, sea smoke, a fogbow.` A ❌ line says which condition fails ("❌ windy: 5.1 m/s mixes the cooling away").

## E. Four sample scenes (format of `js/presets.js`)
Presets currently use `sun: 'day' | 'golden' | 'dusk' | 'elN'` (an evening moment) and the single atlas place. These need two small app changes: `sun: 'rise+N'` in `GC.Sun.find` (first ascending 1° crossing plus N hours; found for any latitude and date) and a `place` override. The fog numbers come from the weather values (the page would compute `hss` from the real sun on that date); `ov.fog` is the fallback to force the look.

```js
{ id: 'fog-valley-dawn', icon: '🏞️', name: 'Valley fog from a hill', level: 'Ground to 150 m, seen from 0.6 km above', sun: 'rise+0.7', place: { name: 'Innsbruck', region: 'Austria', lat: 47.2692, lon: 11.4041 },
  cam: { alt: 1.2, pitch: -5 },
  text: 'On a clear calm night cold air runs downhill and pools in the valley, and the damp air in it turns to fog. The top is flat, at one height, so peaks stand out like islands. The sun has just risen and lights the top of the fog from the side.',
  wx: wx({ t: 1, td: 0.4, rh: 98, cover: 0.04, code: 45, vis: 0.25, wind: { s: 0.6, d: 270 }, cape: 0, w850: { s: 3, d: 250 }, pm25: 8, aod: 0.06 }),
  ov: { fog: { beta: 30, depth: 160 } } },
{ id: 'fog-inside-sun', icon: '🌫️', name: 'Inside thick fog, the sun a pale disc', level: 'Ground', sun: 'rise+1.5', place: { name: 'Berlin', region: 'Germany', lat: 52.52, lon: 13.405 },
  cam: { alt: 0.04, pitch: 8, toward: 'sun' },
  text: 'Visibility is about 600 m. Everything beyond fades to white. The sun is a pale disc you can look at, with a wide glow of light scattered forward round it. The light is soft and white; there are no shadows.',
  wx: wx({ t: 2, td: 1.6, rh: 99, cover: 0.05, code: 45, vis: 0.6, wind: { s: 0.5, d: 90 }, cape: 0, w850: { s: 3, d: 90 } }),
  ov: { fog: { beta: 6.5, depth: 90 } } },
{ id: 'fog-bank-sea', icon: '🌁', name: 'Fog bank over the sea', level: 'Ground to 200 m, seen from 0.5 km up', sun: 'el10', place: { name: 'San Francisco', region: 'California, United States', lat: 37.7749, lon: -122.4194 },
  cam: { alt: 0.5, pitch: -4, toward: 'away' },
  text: 'Warm damp air blows over cold water and cools to its dew point: advection fog. It needs wind, not calm. It comes in as a wall at the shore with clear sky inland. Low sun lights its top; the hills above it stand out.',
  wx: wx({ t: 14, td: 13.4, rh: 96, cover: 0.08, code: 45, vis: 0.35, wind: { s: 6, d: 270 }, cape: 0, w850: { s: 8, d: 285 } }),
  ov: { fog: { beta: 28, depth: 220 } } },
{ id: 'mist-burns-off', icon: '🌅', name: 'Mist at sunrise, lifting', level: 'Ground to 50 m', sun: 'rise+0.2', place: { name: 'London', region: 'United Kingdom', lat: 51.5074, lon: -0.1278 },
  cam: { alt: 0.004, pitch: 5, toward: 'sun' },
  text: 'A thin mist (visibility 2 to 3 km, lighter than fog) at sunrise. As the sun gets up it warms the air; the mist thins and the visibility rises first, then the layer shrinks and goes. Play the time lapse to watch.',
  wx: wx({ t: 4, td: 3.1, rh: 94, cover: 0.12, code: 3, vis: 2.4, wind: { s: 1.2, d: 240 }, cape: 0, w850: { s: 5, d: 250 } }),
  ov: { fog: { beta: 1.7, depth: 45 } } },
```
`ov.fog` is the escape hatch to keep the examples dramatic while the rule is verified; the data alone (code 45, vis, wind, spread, clear sky) should reach the same picture. Camera heights are above the sea in km (`cam.alt` is `uAlt`), so the Innsbruck hill (valley floor about 0.57 km) is 1.2 and Berlin 0.04 (about 0.03 above ground).

## F. Risks and what is not covered
- **Not a measurement.** A forecast model's fog is a guess at a 10 km square; the page says so. Open-Meteo `visibility` is itself a model diagnostic.
- **Double counting** of burn-off with the data's own warming (above); fog timing may be a little early.
- **Ground reference** (`floor`) comes from a coarse map; in a narrow valley it may not see the floor, and the fog top is then too high (valley half-full) or the fog is missed. The fine map (about 11 km) is used when loaded.
- **Camera height scenes**: in preset scenes `cam.alt` is absolute, so each scene depends on the place's real ground height (Innsbruck 0.57 km).
- **Exposure**: the auto-exposure was tuned for sky and cloud light; dense fog may need a small correction (to look at after the build).
- **Steam fog, ice fog, fogbow, glory and Brocken spectre, upslope fog on the ridge, fog under a cloud deck (stratus lowering), the ground's own dimming in fog, fog drip, fog shadow of peaks on the fog top**: not covered. Fogbow needs a new Mie row for 5 to 30 µm radius (the rainbow table starts at 80 µm); the rainbow work's `uBowTex` could take a sixth row.
