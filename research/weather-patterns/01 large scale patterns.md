# Large-scale cloud patterns, and how to draw them

Research note, 2026-12-24. The owner's request: zoomed out, the clouds seem to repeat, and there are no weather patterns. No code was changed.

**Marks.** S = from a source below (a Wikipedia page, or a search summary of the source, not the full paper). E = my estimate. U = general knowledge, not checked this time. Many primary sites were blocked.

## Why it looks repeated now

Read from `js/shader.js` and `js/app.js` on this date. The shader was being changed at the time, so check before relying on it.

- `noise()` wraps every 256 units. The base cloud noise uses one unit per cell. So the cloud pattern repeats every 256 × cell km.
- That is 333 km for cumulus, 410 km for stratocumulus, 896 km for stratus, 51 km for altocumulus and 33 km for floccus.
- The zoom stops at 400 km up. Straight down you then see about 560 km. The horizon is about 2200 km away. So repeats show, and a whole storm does not fit.
- Far off, each layer turns into a flat average (`dC`). From high up, only the cover value (`cov`) makes structure. **Large patterns must go into `cov`.**
- From 20 to 60 km up, a satellite picture fades in and sets the cover (if it loaded). It is yesterday's or the day before, about 55 km a pixel. It already holds real weather systems.
- Cloud positions use `p.xz`, a flat projection. It stretches toward the edge of the globe. Use the 3-D direction from the Earth's centre for planet-sized patterns.

## The patterns

"Depth" means the depth of the boundary layer (the stirred air under the lid), often 1 to 2 km.

| Pattern | Size | Where, and which way | What to draw | Mark |
|---|---|---|---|---|
| Cloud streets | spacing 2 to 6 × depth, at times 10. Cold-season sea: 10 to 20 ×, up to 30 km | along the mean wind, usually within 10°, at most about 30°. Unstable air under a lid, moderate wind | wavy rows with breaks | S |
| Closed cells | 10 to 40 km (some say 100). Width 30 to 40 × depth | cool sea, west coasts. Cover about 90% | filled polygons, thin clear lanes | S |
| Open cells | about the same | warmer sea, cold air flowing over it. Cover about 50% | cloudy rings, clear middles | S |
| Actinoform | up to 300 km | off Peru, Namibia, West Australia, California | leaf or spoke shapes (optional) | S |
| Trade-wind clusters ("sugar, gravel, flowers, fish") | 20 to 2000 km | trade-wind seas | sugar: fine dots. Gravel: arcs 20 to 100 km. Flowers: clumps 50 to 200 km in clear moats. Fish: branched bands 200 to 1000 km | names and range S, each size E |
| Stratocumulus decks | 1000 to 3000 km | off California, Peru and Chile, Namibia and Angola, West Australia, north-west Africa. Westward they break up into small cumulus | sheet of closed cells, then open, then scattered | places S and U, size E |
| Equatorial cloud band (ITCZ) | a few hundred km wide, round the globe | centre about 6° N on average. About 3° N in February, 10° N in August | a broken chain of clusters 100 to 500 km, not a solid belt | latitudes S, sizes E |
| Subtropical clear belts | around 30° N and S. Least cloud near 20° | move poleward in summer | low cover, small cumulus, clear gaps | S |
| Storm tracks | 30° to 60° N, 30° to 70° S. Most cloud near 60° S | systems travel west to east | about 5 comma storms round each hemisphere | latitudes S, count E |
| Mid-latitude cyclone | 1000 to 2500 km across (some say up to 5000) | **North: turns counter-clockwise. South: clockwise** | comma head, cold-front tail, warm-front shield, dry slot | size and turn S, shape numbers E |
| Warm front | high cloud up to 1000 km ahead. Slope 1:200 to 1:300 | east of the low | wide, smooth shield, thin at the far edge | S |
| Cold front | band 100 to 400 km wide, 1000 to 3000 km long | trails toward the equator and west | narrow lumpy band, sharp rear edge | E |
| Moisture streak (atmospheric river) | a few hundred km wide, thousands long | from the tropics, poleward and east | long streak feeding the cold front | size S, direction U |
| Tropical cyclone | 100 to 2000 km, often about 500. Eye 30 to 65 km | hardly ever within 5° of the equator. Turns as above. The high outflow turns the other way | dense disc, eye, 2 to 3 spiral bands, thin fringe | S |

Cloud cover over the whole Earth averages about 67% (sea 72%, land 55%) (S).

## Recipe

Constants below are estimates unless marked. Tune them by looking.

### 0. Measured data comes first

- Keep the place's own data near the place. Fade invented patterns in from 1000 km to 2000 km away, where the wide grid ends.
- When the satellite picture is loaded, add no invented storms. Add only fine texture inside its cover.
- Invented storms need a "Made-up" line in the reading panel.

### 1. One weather map

- Bake a 2048 × 1024 map of the globe (about 20 km a pixel): low cover, mid cover, high cover, cell kind (0 open, 1 closed).
- Redraw it only when the sky time has moved 10 to 30 minutes. `cloudD` then does one lookup.
- Without a bake pass: work it out once per march sample. Do not redo it in the steps toward the Sun.

### 2. Cover by latitude (total of all layers)

| Latitude | 0 | 10 | 20 | 30 | 40 | 50 | 60 N | 60 S | 70 | 90 |
|---|---|---|---|---|---|---|---|---|---|---|
| Cover | .70 | .65 | .52 | .58 | .70 | .78 | .74 | .84 | .75 | .65 |

- The area-weighted mean is about 0.66. The shape follows the S facts above. The values are fitted by me.
- Move the tropical part with the season: centre latitude = 6 + 4·cos(2π(day − 225)/365) degrees. Fade the shift out by 40°.
- Split into layers so that 1 − (1−low)(1−mid)(1−high) equals the total.

### 3. Warp, then octaves (on the unit sphere)

`d` is the unit direction. `n3` is three value noises minus 0.5.

```glsl
d = normalize(d + 0.25 * n3(d * 3.2) + 0.08 * n3(d * 9.0));   // about ±800 km and ±250 km
```

- Multiply the pole-axis part of the noise input by 2. Features then run east to west.
- Octave spacings 2000, 700, 250, 90, 30 km, which are frequencies 3.2, 9, 25, 71, 212.
- Amplitude × 0.7 per step (derived from the usual −5/3 spectrum of the air, U). The common 0.5 is too smooth for cloud.
- `cover = clamp(base + 0.9 * sum, 0, 1)`, where `sum` is the weighted mean of (noise − 0.5).
- Then push toward clear or solid: `mix(cover, smoothstep(0.15, 0.85, cover), 0.6)`.
- Cloud sizes follow a power law, with fewer very large clouds than the law predicts (S). So do not use one noise scale.

### 4. Mid-latitude storms

- 5 per hemisphere, 72° of longitude apart, ±20° jitter. Centre latitude 50 ± 7°.
- Length unit `R` = 700 to 1300 km. Move east 10° of longitude a day. Grow and fade over 4 to 6 days.
- Local frame at centre `c`: `x = 6371·dot(d, east)/R`, `y = h·6371·dot(d, north)/R`. `h` is +1 in the north, −1 in the south. Skip if `dot(d, c) < 0.8`.
- **Draw every storm as a northern one. The flipped `y` mirrors it, so the south turns clockwise.**

```glsl
// (x, y) after a warp of 0.30 at frequency 2.5 and 0.10 at frequency 8
float r = max(length(vec2(x, y)), 0.05), s = -y;               // s: toward the equator
float xc = 0.20 + 0.10*s - 0.45*s*s;                           // cold front line
float cold = exp(-sq((x - xc) / max(0.24 - 0.09*s, 0.08))) * smoothstep(-0.35, 0.0, s) * (1.0 - smoothstep(1.2, 1.6, s));
float yw = 0.10 - 0.20*x*x;                                    // warm front line
float warm = exp(-sq((y - yw - 0.18) / 0.32)) * smoothstep(-0.1, 0.2, x) * (1.0 - smoothstep(0.8, 1.3, x));
float head = exp(-sq((r - 0.42) / 0.28)) * smoothstep(-0.4, 0.3, dot(vec2(x, y), vec2(-0.5, 0.87)) / r);
float core = exp(-(sq(x - 0.12) + sq(y - 0.30)) / sq(0.42));
float dry = exp(-sq((x - xc + 0.36) / 0.15)) * smoothstep(-0.15, 0.15, s) * (1.0 - smoothstep(0.6, 1.0, s));
float c = max(max(cold, warm), max(head, core)) * (1.0 - 0.85*dry);
float a = 1.2 * log(max(r, 0.15)) - spin;                      // trailing spiral streaks
c = clamp(c * (0.75 + 0.8 * fbm(rot(a) * vec2(x, y) * 5.0)), 0.0, 1.0);   // rot(a): counter-clockwise by a
```

- `sq(v)` is `v*v`. Layers: high = max(warm, 0.8·head, 0.4·cold). Mid = max(warm, head, core, 0.7·cold). Low = max(cold, core).
- West of `xc − 0.45`, use open cells (cover 0.5). East of the front and south of the warm front, use broken low cloud (0.45).
- I rendered this in a small flat test outside the page. It reads as a comma. It has not been run in the shader.

### 5. Tropical storms

- 0 to 3 on the globe, latitude 8° to 25°, summer half only. Same frame and mirror. Unit `R` = 250 km (dense disc radius).

```glsl
float th = atan(y, x), a = 3.3 * log(max(r, 0.2)) - spin;      // 3.3 = 1 / tan(17 degrees inflow angle)
float t = fbm(rot(a) * vec2(x, y) * 4.0);
float disc = 1.0 - smoothstep(0.7, 1.25, r + 0.5*(t - 0.5));
float arms = smoothstep(0.45, 0.85, 0.5 + 0.5*cos(2.0*(th + 3.3*log(r) - spin)) + 0.8*(t - 0.5)) * (1.0 - smoothstep(1.5, 3.0, r));
float c = max(disc, arms * (0.6 + 0.8*t)) * smoothstep(0.07, 0.12, r);   // the last term cuts the eye
```

- Add a thin high-only fringe out to `r` = 3, twisted the other way (−1.5·log r).
- Spiral pitch of 10° to 25° is quoted, by a weak source. The same flat test gave a convincing storm.

### 6. Cells and streets (in the shader, when near enough to see)

**Cells.** Size `D` = 30 × depth, so 20 to 50 km. Take jittered points (0.15 + 0.7·hash in each square) and `e` = second-nearest distance minus nearest, over 3 × 3 squares.

- Closed: `m = smoothstep(0.0, 0.10, e)`. Mean 0.89 (measured in a script).
- Open: `m = 1.0 - smoothstep(0.12, 0.44, e)`. Mean 0.53 (same).
- Wobble the input by ±0.25 cell with noise. Keep the data's average: `cov = clamp(cov * m / mean, 0, 1)`.
- Closed where there is a deck (cover over 0.7, cool sea). Open behind cold fronts (0.3 to 0.6, sea). Neither over land in calm summer air.
- It costs 9 squares of 2 hashes each. Once per march sample only. Fade out when a pixel is wider than `D`/3.

**Streets.** Spacing `L` = 3 × depth (over a cold-air sea, 10 to 20 km).

- `phase = 2π·dot(pos_km, across_wind)/L + 2.5·(noise(pos_km/(8L)) − 0.5)`
- `cov *= 1.0 + A*cos(phase)`, with `A` up to 0.5 when wind is over about 6 m/s and the surface is warmer than the air.
- Break the rows with noise about 10 `L` long. Fade `A` out as a pixel grows from 0.2 `L` to 0.5 `L`.
- The page already stretches the noise along the wind. A periodic term adds the even spacing.

### 7. Stop the repeating

- Rule: a noise octave shows its repeat if 256 × its spacing is less than about twice the view width.
- Break the fine layer's grid with a slow push, in cells: `q.xz += 10.0 * (vec2(noise(w/150), noise(w/150 + 7.3)) - 0.5)` (`w` in km). Copies 333 km apart then differ.
- Let the weather map set cover and threshold, so no two areas fill the same way.
- Rotate between octaves: `q.xz = mat2(0.8, 0.6, -0.6, 0.8) * q.xz * 2.03`.
- Planet noise in 3-D on the sphere has no seam and no pinch at the poles. Up to frequency 128 it cannot wrap.
- For a baked bitmap that must tile, blend two differently turned reads, or use histogram-preserving blending (S).

### 8. Motion

- Turn each storm with `spin`: about one turn in 2 to 3 days (mid-latitude), 12 hours (tropical).
- Do not slide noise by the wind grid for ever. A 20 m/s difference is 1700 km of shear in a day. It smears.
- For long flows, blend two copies reset half a period apart (flow map) (S).
- Curl noise gives eddies with no sources or sinks: `v = (dψ/dy, −dψ/dx)`. Use 2 or 3 backward steps at bake time only.

### 9. Zoom range

- To see whole swirls, the zoom must reach about 5000 to 10000 km. The full disc fills a 70° view at about 4700 km.
- Above about 200 km, draw each layer as a thin shell with one map read and no march. It is cheaper and does not shimmer.

## Sources

- [Horizontal convective rolls, Wikipedia](https://en.wikipedia.org/wiki/Horizontal_convective_rolls)
- [Narrow and wide rolls (NSF repository)](https://par.nsf.gov/servlets/purl/10167646)
- [Open and closed cells in cold-air outbreaks, McCoy and Wood manuscript](https://atmos.washington.edu/~robwood/papers/MCAO_MCC_Paper_Final_Submission.pdf)
- [Closed-cell aspect ratios (NOAA repository)](https://repository.library.noaa.gov/view/noaa/22220/noaa_22220_DS1.pdf)
- [Muhlbauer and others 2014, stratocumulus cell types](https://acp.copernicus.org/articles/14/6695/2014/acp-14-6695-2014.pdf)
- [Stevens and others, sugar, gravel, fish and flowers](https://arxiv.org/pdf/1906.01906.pdf)
- [Actinoform cloud, Wikipedia](https://en.wikipedia.org/wiki/Actinoform_cloud)
- [Cloud cover, Wikipedia](https://en.wikipedia.org/wiki/Cloud_cover)
- [Schneider and others 2014, the ITCZ](https://authors.library.caltech.edu/49323)
- [Intertropical Convergence Zone, Wikipedia](https://en.wikipedia.org/wiki/Intertropical_Convergence_Zone)
- [Horse latitudes, Wikipedia](https://en.wikipedia.org/wiki/Horse_latitudes)
- [Extratropical cyclone, Wikipedia](https://en.wikipedia.org/wiki/Extratropical_cyclone)
- [Cyclone sizes, Lumen Learning](https://courses.lumenlearning.com/suny-geophysical/chapter/cyclones/)
- [Mid-latitude cyclone, University of Illinois notes](https://www.atmos.illinois.edu/~snodgrss/Midlatitude_cyclone.html)
- [Comma cloud pattern, Embry-Riddle](https://wx.erau.edu/faculty/mullerb/Wx365/Comma_cloud/comma_cloud.html)
- [Fronts, Oklahoma Climatological Survey](https://okfirst.mesonet.org/train/meteorology/Fronts.html)
- [Atmospheric rivers, Physics Today](https://physicstoday.aip.org/quick-study/rivers-in-the-sky)
- [Tropical cyclone, Wikipedia](https://en.wikipedia.org/wiki/Tropical_cyclone)
- [Hurricane eye sizes, NOAA AOML](https://www.aoml.noaa.gov/hrd/tcfaq/A11.html)
- [Hurricane spiral angles (weak source)](https://satyori.com/sacred-geometry/hurricane-spiral/)
- [Wood and Field 2011, cloud size distribution](https://atmos.washington.edu/~robwood/papers/cloudsize/cloudsize_submit_single.pdf)
- [Domain warping, Inigo Quilez](https://iquilezles.org/articles/warp) (blocked here)
- [Curl noise, Bridson and others 2007](https://history.siggraph.org/?p=115355)
- [Advected textures, Neyret 2003](https://diglib.eg.org/items/c4bf80cc-23f0-4107-958d-e03c0b9c8ac4/full)
- [Flow maps, Vlachos 2010](https://www.advances.realtimerendering.com/s2010/Vlachos-Waterflow%28SIGGRAPH%202010%20Advanced%20RealTime%20Rendering%20Course%29.pdf)
- [Histogram-preserving blending, Burley 2019](https://www.jcgt.org/published/0008/04/02/paper.pdf)
