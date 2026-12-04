# 03 Simulation (checks) and the fitted rules

Scripts are in the session scratchpad, not the repo. A Python port (numpy only) of the Meeus abridged series and a JavaScript port (`moon_proposed.js`, the code in `04`) were written; JS and Python agree to 0.001 deg in altitude and azimuth, 0.0001 in illuminated fraction and 1 km in distance (six random places and times).

## 1. Is the ephemeris right?
**Solar eclipses** are a sharp test: at greatest eclipse (time and place from the published eclipse tables) the Moon sits on the Sun to about 0.1 degree, for a ground observer, after parallax. Model, topocentric Moon-Sun separation:
| Eclipse | Place | Separation |
|---|---|---|
| 2024-04-08 18:17:16 UTC | 25.29 N, 104.14 W | 1.4 arcmin |
| 2017-08-21 18:25:32 UTC | 37.57 N, 89.15 W | 1.3 arcmin |
| 2026-08-12 17:46:06 UTC | 65.22 N, 25.20 W | 1.1 arcmin |
| 2023-04-20 04:16:44 UTC | 9.6 S, 125.8 E | 1.3 arcmin |

(The Moon's disc is 31 arcmin across. The 1.1 to 1.4 arcmin residual is nearly the same in all four, so it is probably the low-precision Sun formula (the same as `js/sun.js`) and dropped nutation, not the Moon series; harmless.) **Lunar eclipses**: at the maxima of 2025-03-14, 2025-09-07, 2022-11-08, 2022-05-16 the Moon's longitude minus the Sun's plus 180 deg is within 0.03 degree and its latitude is +/-0.2 to 0.3 degree (within the Earth's shadow), illuminated fraction 1.0000. **New and full Moons** (almanac times 2024-04-08 18:21, 2025-03-14 06:55, 2025-01-13 22:27, 2025-03-29 10:58, 2024-12-01 06:21, 2025-12-04 23:14): lit fraction 0.0000 / 1.0000 / 0.998 / 0.0001 / 0.0016 / 0.998 (the 0.998 and 0.0016 cases are because the Moon is a few degrees off the Sun-Earth line, as at a real non-eclipse syzygy). **Distance** at perigee full Moons: 2024-10-17 11:26: 357 346 km (almanac perigee 357 364); 2025-11-05 13:19: 356 996 km (almanac 356 980). Range 2024 to 2026: 356 670 to 406 717 km (real: about 356 400 to 406 700). **Rise**: London 2025-01-13: rise 15:21, set 08:20 UTC (full Moon rises roughly at sunset, 16:10; not checked against an almanac). Cost: 0.015 ms per `Moon.pos` call on this machine, so once per frame is nothing.

## 2. The crescent and the lit fraction
A unit sphere shaded with the true Sun direction (the shader's method), 200 x 200 samples:
| Case | Illuminated fraction (formula) | Lit area of the shaded sphere | Bright-limb angle (formula) | Centroid of lit pixels |
|---|---|---|---|---|
| London 2025-03-31 19:00 (waxing, 8%) | 0.082 | 0.078 | 154.4 | 154.3 |
| London 2025-04-05 19:00 | 0.575 | 0.575 | 80.9 | 80.9 |
| London 2025-04-22 04:00 (waning) | 0.385 | 0.383 | -99.6 | -99.6 |
| Sydney 2025-03-31 09:00 UTC | 0.179 | 0.174 | -128.7 | -128.7 |

Angle from the disc's top (zenith direction), clockwise toward the observer's right; 90 deg is a lit right side. A waxing crescent in a northern evening leans with its lit side to the right and below. The test shows that no extra "limb angle" rule is needed for the shader: the 3-D normal does it.

## 3. Page-ready photometry
Constants: moon irradiance relative to the Sun at the top of the air, `irr = 2.512e-6 * f(alpha) / distRel^2`, with `f(alpha) = 10^(-0.4 (0.026 alpha + 4e-9 alpha^4))`. A lunation (London, from the new Moon of 2025-03-29):
| day | lit | phase angle | irr / full (alpha 0, mean) | disc factor | star limit loss at 50 deg (mag) |
|---|---|---|---|---|---|
| 3 | 0.13 | 138 | 0.011 | 0.11 | 0.31 |
| 6 | 0.43 | 98 | 0.071 | 0.22 | 1.24 |
| 9 | 0.74 | 62 | 0.21 | 0.36 | 2.15 |
| 12 | 0.94 | 28 | 0.47 | 0.59 | 2.94 |
| 15 (full) | 1.00 | 5 | 0.79 | 0.89 | 3.48 |
| 21 | 0.66 | 71 | 0.16 | 0.32 | 1.90 |
| 24 | 0.36 | 107 | 0.049 | 0.19 | 0.99 |
| 27 | 0.08 | 147 | 0.006 | 0.10 | 0.18 |

"Disc factor" is the Allen law divided by the whole-disc flux of a Lommel-Seeliger sphere, so that the per-pixel radiance times the shape factor `2 mu0 / (mu0 + mu)` reproduces the whole-Moon magnitude. (At a thin crescent the lit pixels are dim: 0.1 of the full disc. Observed: yes, a crescent is much dimmer per area than a full Moon.)

**Units against the page.** The page's `SUN_I = 22` is irradiance in units of 4800 lux (22 units is the 105 700 lux Sun); `sky()` returns radiance in the same units per steradian. Daylight zenith sky (haze 1, Sun 45 deg) is 0.225 (about 1080 cd/m2; real clear sky is 4000 to 6000: the page's day sky is about 5 times too dim, a known property of its air model). The Moon:
- Moon light at the top of the air: `22 * irr` = 5.5e-5 at full (alpha 0, mean).
- Moon disc radiance: surface brightness 4300 cd/m2 is 0.86 page units at full. Because the page's day sky is 5 times dim, use 0.26 (day calibration 0.3) so the daytime Moon is a pale disc a little brighter than the sky as in life and not a glaring lamp. At night exposure the disc is blown white either way.
- Full-Moon zenith sky (Moon 45 deg): 5.7e-7 (`lum`), the night floor in the page (`uNight * (0.00016, 0.00026, 0.0006)`) is 2.6e-4: **the page's floor is 460 times a physically scaled moonlit sky** (a real dark night is 17 to 30 times darker than a moonlit one, so the floor is about 8000 times brighter than physical). Taken at face value the Moon would add 0.2% to the page's night. It is a camera-exposure matter: the page already shows the night at "long exposure" by clamping exposure at 110 and keeping a floor. The Moon has to be raised by the same logic. Fitted: **moon display gain `MOON_GAIN = 300`**, applied to the Moon's light only (sky, cloud and ground lighting, glow), not to the disc, stars or floor. At gain 300 (display value after exposure 110, ACES and gamma 2.2; the floor alone shows 0.164):
| Gain | Moon el 45 sky zenith (page units) | display (floor + moon) | cloud lit by it, `lum(sun0)` | note |
|---|---|---|---|---|
| 100 | 5.7e-5 | 0.19 | 4.8e-3 | barely a change |
| **300** | 1.7e-4 | **0.23** | 1.4e-2 | sky visibly lifted; clouds about 0.3 linear |
| 600 | 3.4e-4 | 0.30 | 2.9e-2 | clouds near 0.7 linear: looks like day |
| 1000 | 5.7e-4 | 0.37 | 4.8e-2 | too bright |
Glow (gain 300, Moon 40 deg up, haze 1): 2 degrees from the Moon display 0.37; 10 degrees 0.32; 22 degrees 0.27; 45 degrees 0.23. Haze 3 doubles the glow at 5 degrees (9.3e-4 against 5.0e-4); haze 0.3 reduces it to 3.5e-4. So a hazy night gets a stronger aureole, a clean sky less, as it should.
The tuning range is 150 to 500; the build should compare with renders (`04`, risks).

**Twilight hand-over.** Sun-lit zenith sky in the page's air model: -4 deg 2.1e-3, -6 deg 1.0e-4, -8 deg 3.0e-6, -10 deg 0. Moon-lit (gain 300, full, 45 deg): 1.7e-4. So the Moon takes over the sky from about -6 deg; below -8 deg the Sun's `sky()` call returns black and can be dropped. Both calls are needed only for Sun between -8 and -5 degrees (a 12-minute window in mid-latitudes, longer at high latitude).

**Existing night exposure** (`exposure: clamp(0.26 / scene, 0.35, 110)`, `scene = lum(amb) + 0.035 lum(sun0)(0.15 + up) + 0.0012`): at night `scene` is about 0.0012 plus the ambient; moon ambient adds lum(amb) about 3.5e-4 at gain 300, so `scene` rises from 0.0012 to 0.0016, and the unclamped exposure falls from 0.26/0.0012 = 216 to 0.26/0.0016 = 162, both above the clamp, so the exposure stays 110. **No change to the exposure rule is needed**, and a full Moon does not make the stars blow out or the new-Moon night go dark. This matters: the first idea (auto-expose to the moonlit scene) would have darkened the whole moonlit sky back to the new-moon look and wiped the effect. If the gain is set above about 800 the clamp would start to bite (exposure 0.26/0.0035 = 74 below 110, the sky would begin to be held back); another reason for 300.

**Earthshine.** Physical: 1e-4 of the full-disc radiance times the Earth's phase `(1 - k)` seen from the Moon. At exposure 110 that would be 0.003 of display: invisible. Use `ES = 0.004` of the nominal 0.26 (40 times physical, reads as a faint grey-blue disc on a thin crescent, display about 0.2 at night exposure, below 0.02 at day exposure where it is not seen, as in life); colour (0.80, 0.92, 1.0) (the Earth's blue-white).

**Star dimming.** Rule: `dm = 2.5 log10(1 + 30 * (irr / 2.512e-6) * clamp(sin(el) / sin(50 deg), 0.05, 1.2))`. Full Moon 50 deg up: 3.5 mag (matches Krisciunas-Schaefer's 3.5 to 4); quarter: 1.2; crescent day 3: 0.3. Star texture intensity is `I = 0.9 - 0.15 * mag` (`js/stars.js`, clamped 0.2 to 0.7). The page's catalogue ends at mag 3.5 and a real full Moon limits a town eye to about 3.5 to 4, so the real loss is compressed and applied as a subtraction: `t = 0.13 * dm`, `starRGB = max(starRGB - t, 0) / (1 - t)`. A star survives while `I > t`, i.e. page limit `(0.9 - t) / 0.15`: full Moon (dm 3.5) 3.0, day 9 (dm 2.2) 4.1, quarter 4.7, crescent unchanged; a faded star also shrinks (its soft edge is cut), which looks like dimming. A full Moon keeps stars brighter than about mag 3 (roughly 50 of the 288), a quarter Moon keeps all of them but dimmer, a crescent all.

**Halo ring.** Geometry: 21.84 deg inner edge (red) to 22.37 (blue), the inner edge sharp, an outer fade over about 1.5 deg. Strength: about 5% of the light scattered by the veil goes into the ring, and the ring peak of a real moon halo is a few tens of percent above the veil's glow around it (observers call it faint, but it is clear). In the cirrus shader (`S = uSunC * (0.22 + hg(mu, 0.6) * 5.0) * uGain + ...`) the glow at 22 deg from the light is `uSunC * 2.3`; a ring peak 30% above it is `0.7 * uSunC`. So `S += uSunC * 0.8 * ring * colour` before the opacity `a` is applied, so a thicker veil gives a brighter ring and patchy cloud a broken one. 0.8 is a fitted look, not a derivation; tune 0.4 to 1.2 in renders (`04`). The same code works for the Sun (a bright halo by day, left disabled at first: Sun halo is another step).

## 4. The fitted rules in one list
1. `irr = 2.512e-6 * 10^(-0.4 (0.026 a + 4e-9 a^4)) / distRel^2`, `a` phase angle in degrees.
2. Moon "sun intensity" for the air: `uMoonI = 22 * irr * 300`; colour `(1.14, 1.0, 0.80)`; light height table `Atmo.ms` reused.
3. Sun/moon sky weight by Sun height: moon weight `wm = (1 - smoothstep(-8, -5, sunEl)) * smoothstep(-1.5, 3, moonEl)`.
4. Disc: radiance `0.26 * bright(a)` (per lit pixel), shape `2 mu0 / (mu0 + mu)` (Lommel-Seeliger), mare pattern darkens up to 35%, earthshine 0.004 * (1 - k) * 0.26 on the dark side, edge anti-aliased by pixel size.
5. Star limit loss `dm` as above; star colour `max(c - t, 0) / (1 - t)` with `t = 0.13 dm`.
6. Key-light direction for lighting clouds and ground: luminance-weighted mean of the unit Sun and Moon directions.
7. Halo ring at 22 deg, added in the cirrus shader as `uSunC * 0.8 * ring` before the opacity, gated by `haloGate` (cirrostratus-like cover, no daylight).
