# 03 Built (0.9.13): planets, Milky Way, and the two Moon gains

What changed in the page, the checks, the renders, and what is not done. Follows `01 planets.md`, `02 milky way.md` and `research/moon/06 sky gain.md`.

## What changed

**Planets** (`js/planets.js` was already written; now wired in)
- `js/phenomena/planets.js` (new): uniforms `uPlanetDir vec3[5]`, `uPlanetFlux float[5]`, `uPlanetTint vec3[5]`; a `sky` term (night only, behind the clouds); reading lines per planet above the horizon and a "What this is not" note; one Atlas scene `planets-night` (Saturn) and one `planets-pair` (Mars and Jupiter).
- Each planet is a point with a Gaussian blur of about one pixel (never sharper than 0.04 degree), no twinkle term, brightness `1.58 * 10^(-0.4 m)` times the night factor. The constant is calibrated so a magnitude 1 planet peaks where a magnitude 1 star does in `js/stars.js` (0.7 times the 0.9 factor).
- Mars is clamped: `MARS_MIN_MAG = -2.0`, labelled in the reading panel when it applies.

**Milky Way** (`js/milkyway.js` plus `js/phenomena/milkyway.js`)
- `GC.MilkyWay.localToEq(lat, lon, ms)` added to `js/milkyway.js`: the page's east, up and south axes as equatorial unit vectors. The shader turns each view direction into RA and Dec with it and calls the existing `mwSurface()`.
- Term: `bg += trans * tint * (K * uNight * mwSurface(radec))` on the sky only, behind clouds. `K = 0.0025 * (1 - 0.9 * lightPol) * (1 - 0.6 * moonFrac)`. `moonFrac = 1 - 10^(-0.4 * starLoss)`, the share of sky brightness that is moonlight.
- Setting `GC.settings.lightPol` (default 0.2), with a Rural / Suburb / Town control in the settings panel (0.2, 0.5, 0.8).
- Atlas scene `milkyway-dark`, aimed at RA 10 deg, Dec +55 deg (Cassiopeia to Perseus band) with the new `cam.toward: 'sky'`.

**Moon gains** (`js/moon.js`, `js/skymodel.js`, `js/phenomena/moon.js`)
- `Moon.GAIN = 150` replaced by `GAIN_SKY = 100` (sky light, the `uMoonCol` call and the water's moonlit sky colours and their cache key) and `GAIN_CLOUD = 40` (cloud, ground, ambient and halo light through `lights()`).
- The reading note prints both gains.

**Shared plumbing**
- `js/phenomena.js`: uniform arrays of `float[N]` and `vec3[N]` (the existing `vec4[N]` path is unchanged).
- `js/skymodel.js`: `phCtx.frameMs` set before each frame, so the planets and the band move with the time of the frame.
- `js/app.js`: preset camera targets `cam.toward: 'planet'` (with `cam.planet`) and `cam.toward: 'sky'` (with `cam.ra`, `cam.dec`); the existing targets are unchanged.
- `index.html`: four new script tags, the settings control, `?v=0.9.13`. `js/core.js`: `GC.VERSION = '0.9.13'`, the `lightPol` default and its validation.
- `js/shader.js`, `js/sun.js` and `js/world.js` are unchanged. The air-model numbers are untouched.

## Checks and numbers

| Check | Result | Status |
|---|---|---|
| Day, cumulus preset, HEAD copy vs working tree (1280x800, dpr 1) | max difference 0 on every channel | run (headless, SwiftShader) |
| Day, same scene with clouds hidden (clear day) | max difference 0 | run |
| Sky-frame conversion: `localToEq` against the `altaz()` formula of `js/stars.js`, 2000 random cases | max component error 5.9e-15 | run in node |
| Shader compile of the new terms (planets, band, Moon split) | no console or GL errors in any scene | run in SwiftShader only, not on a GPU |
| Mars magnitude 2026-12 to 2029-02 (daily, noon UTC) | brightest -2.01 at 2027-02-19; the -2.0 clamp changes it by 0.01 in this window | run; the clamp matters only near the 2018 and 2020 oppositions (computed -3.4 to -3.6) |
| Closest visible pair, Atlas place, Sun 8 deg or more down, to 2027-12 | Mars and Jupiter 4.27 deg (2027-04-01 05:55 UTC, both 68 to 72 deg up); Mercury and Venus 9.4 deg (2027-03-19) | run |
| Moon gains, full Moon scene, display vs HEAD (sRGB patch means) | moonlit sky 46/59/88 to 39/50/79 (about 15 percent darker); cloud near the Moon 237 to 189 (about 20 percent); cloud at the edge 99 to 65 (about 35 percent) | run |
| Cloud colour, the same patch | R:G:B about 1.11 : 1.06 : 1.00 (warm, as predicted by 06 "Open") | run |
| Milky Way at lightPol 0.2 vs 0.8, same frame (sRGB luminance) | 50th percentile 36 and 36; 90th 68 and 47; 99th 94 and 59 | run |
| Planet positions against JPL Horizons | not done (the sandbox proxy refuses the host, as in 01) | not reached |

## Scenes (final renders at device scale 2)

Scenes are at the new-Moon date 2027-01-08 05:20 UTC (local 2027-01-07 19:20 at the Atlas place) unless noted. Files:

- (a) clear night, no Moon, planets and band: `/tmp/claude-0/s/809517890466/scratchpad/night/shots/F-a-pair-mars-jupiter.png`. The Moon is below the horizon (waning crescent, rises in 7 h). Mars and Jupiter are visible as two white points near the centre; the band runs across the upper right. The planets do not show their colours: at night exposure (110) they clip to white, as the bright stars do.
- (a2) planets only, Saturn 61 deg up with the camera 15 deg above it, band not in frame: `.../shots/F-a2-planets-saturn.png`.
- (b) clear full Moon, the Moon 52 deg up (not 40 deg: the preset's time sets the altitude): `.../shots/F-b-fullmoon-clear-40deg.png`. Clouds hidden with the Clouds setting. The sky is a dim blue-grey glow around the Moon; the Moon disc is white with a faint cream cast.
- (b) crescent, sun -6.7 deg, Moon 16 percent lit, 39 deg up: `.../shots/F-b-crescent-sun-minus6.png`. The lit edge and earthshine read correctly; the sky is the dusk purple of the page's twilight.
- (c) Milky Way, rural 0.2: `.../shots/F-c-milkyway-rural-0.2.png`. A clear band with a dark lane; the core is a thin bright ridge.
- (c) Milky Way, town 0.8: `.../shots/F-c-milkyway-town-0.8.png`. The band is much fainter (see the statistics) but still visible. The research's linear factor leaves 28 percent at 0.8.
- (d) cloudy night with the Moon, broken cumulus (low 0.42, mid 0.18): `.../shots/F-d-fullmoon-cloudy.png`. Clouds are cream-white against the blue sky. They read as lit, but warm rather than silver.
- (e) planets close together: the (a) frame above. Mars and Jupiter 4.3 deg apart, both high in the east.
- Day control: `shots/final-day-cumulus.png` and `shots/final-day-clear.png` at dpr 1, bit-identical to the HEAD renders.
- Baseline (HEAD) renders for comparison: `shots/base-*.png`, `shots/base-moon-full.png`.

## Open issues

- **Mars.** Its computed magnitude is about 0.8 too bright near the 2018 and 2020 oppositions (research 01). The -2.0 clamp is a look choice and does not engage in 2026-2029 (brightest -2.01). It is not verified. Its colour is orange in the code but reads white at this exposure.
- **Milky Way numbers.** The surface-brightness numbers are from memory and approximate (research 02); the gain 0.0025 is set by eye. The core (sigma 0.45 deg) reads as a thin bright ridge in a 90 deg view; a broader core would look more like the naked-eye band, but that changes the research's fit. The town setting (0.8) still shows a faint band; the 0.9 factor is the research's linear fit, not measured.
- **Cloud tint.** The moonlit clouds are warm (R:G:B about 1.11 : 1.06 : 1.00 in the display). Not hidden and not fixed in this round; the neutral cloud tint proposed in 06 "Open" is not applied.
- **Planet colour.** At night exposure every planet brighter than about magnitude 2 clips to white, so the per-planet colours show only at the faint edge. Fixing this needs a different exposure or a separate colour path; not done.
- **Moon altitude.** The scene brief asked for a full Moon 40 deg up; the preset gives 52 deg.
- **Not tested on a GPU.** SwiftShader compiled and ran every scene; no real GPU or phone screen was used.
- **Not done:** JPL comparison of the planets; perturbation terms; planets and Milky Way toggles in the settings (they are always on at night); Moon-dependent colour of the band; the quarter-Moon cloud problem from 06 (accepted as before).

## Files

- New: `js/phenomena/planets.js`, `js/phenomena/milkyway.js`, `research/night-sky/03 built.md`.
- Changed: `js/moon.js`, `js/skymodel.js`, `js/phenomena/moon.js`, `js/phenomena.js`, `js/milkyway.js`, `js/core.js`, `js/app.js`, `index.html`, `convo/convo v0.9.md`.
- Scratch (not in the repo): `/tmp/claude-0/s/809517890466/scratchpad/night/` (`shot.js`, `final.sh`, `checks/`, `shots/`).
