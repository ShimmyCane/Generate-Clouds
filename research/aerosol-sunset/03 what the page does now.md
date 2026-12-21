# Aerosol sunsets: what the page does now

No code was changed. Line numbers are as of this folder's date. The page's aerosol term was checked by running `js/sun.js` itself under Node in a sandbox (the CPU copy of the air model), and by porting the shader's sun-path loop (`sunODL`) line for line. Numbers marked "run" come from those checks; "computed" from the integrals in `01`.

## 1. How the aerosol enters the page

**Haze amount** (`js/skymodel.js` 142 to 152):
- `hz = 0.6 + 6.5 × aod` when the AOD is present; else `0.7 + pm25/12`; else `40 / vis` (clamped 0.8 to 12).
- Multiplied by `1 + (rh − 85)/20` above 85% humidity.
- Clamped to 0.4 to 30. A hand-set value (Adjust) replaces it.
- Tint: `G = lerp(lerp(1, 0.92, dirty), 0.85, dusty)`, `B = lerp(lerp(1, 0.80, dirty), 0.62, dusty)`, with `dirty = pm25/90` and `dusty = dust/150`, both clamped to 0 to 1. Passed on as `uHaze` and `uHazeTint` (`js/renderer.js` 238).

**The air** (`js/sun.js` 58 to 66; `js/shader.js` 119 to 121):
- Rayleigh `BR = [5.8, 13.6, 33.1] × 1e-3` per km of density, scale height 8 km; ozone `BO`, a triangle 10 to 40 km; aerosol `BM = 3.996e-3` with an exponential of scale height 1.2 km.
- `trans(od, haze)` (sun.js 63 to 66): `m = BM × haze × 1.15`, the same for all three colours.
- `airExt` (shader 121): `BR × od.x + BM × uHaze × 1.15 × od.y + BO × od.z`. The 1.15 multiplies the aerosol term only, not Rayleigh or ozone. (The brief's wording suggested otherwise; the code says aerosol.) It sets an implied single-scattering albedo of 1/1.15 = 0.87, since the in-scatter uses `BM × haze` without the 1.15.
- In-scatter aerosol: `sumM × BM × uHaze × pM × uHazeTint` (shader 156; sun.js 124), with Cornette-Shanks `g = 0.76` (both copies).

**The sun** (sun.js 102 to 105, `Atmo.sunAt`): the colour of direct sunlight at a height, `trans(sunOD(p, sr, 24), haze) × shadow × SUN_I`, where `sr` is the refraction-lifted sun (`Atmo.sunR`, 0.5 degrees at the horizon). The shader's own sun path is `sunODL` (shader 129 to 133): **6 uniform steps** over the whole path to the top of the air.

**The disc** (shader 758): `trans × uSunI × 60 × smoothstep(...)`, with `trans` from the camera march (16 steps, quadratic spacing, shader 147 to 154). `uSunI = Atmo.SUN_I = 22`.

## 2. What it does to the sun colour and glow today

**Sun colour: no aerosol reddening, ever.** Because `trans` uses one `m` for all colours, the aerosol dims the sun by the same factor in red, green and blue. Run: the page's horizon sun (ground, sun 0 degrees) has R/B = 552.3 at haze 0, 1, 1.25, 3.85, 7.1 and 13.6 alike. The tint changes only the in-scattered light, so the glow and the disc disagree in colour.

**Sun dimming: far too weak.** Run, green transmission relative to clear air:

| τ(550) (stated) | page haze | page, sun 0 from ground | Literature, grey, sun 0 from ground (`01`) | page, sun −1 from 2 km | literature, sun −1 from 2 km |
|---|---|---|---|---|---|
| 0.1 | 1.25 | 0.67 | 2.9e-3 | 0.81 | 0.044 |
| 0.5 | 3.85 | 0.29 | 1.9e-13 | 0.52 | 1.7e-7 |
| 1.0 | 7.1 | 0.10 | 3.6e-26 | 0.29 | 2.9e-14 |
| 2.0 | 13.6 | 0.013 | 1.3e-51 | 0.096 | 8.7e-28 |

At AOD 1 the page's horizon sun keeps 10% of its clear-air green; the physics keeps about 1e-26 of it. The page's sun disc never goes out at any AOD the data can give.

**Sky glow: about 15 to 30 times too weak.** The aerosol-to-Rayleigh single-scatter ratio at 20 degrees from the sun, ground, green: the page gives `1.67 × hz` (the coefficient ratio `BM × hz / BR_G` times the phase ratio 5.7 at g 0.76). At AOD 0.1 that is 2.1; the physics gives about 35 (`01` section 4). At AOD 1 the page gives 12, the physics about 350. The glow's colour comes from the tint alone, so it is not tied to the reddened sun.

**Clouds:** cloud light comes from `sunAt` (grey) and `Atmo.ambient`, so aerosol dims clouds but never reddens them.

## 3. Candidate faults (ranked by effect on the picture)

1. **Magnitude of the aerosol column.** The vertical optical depth per haze unit is `BM × 1.15 × 1.2 km = 5.5e-3`. With `hz = 0.6 + 6.5 AOD`, the effective optical depth is `τ = 0.0033 + 0.036 × AOD`: 7% of the stated value at AOD 0.1, 4% at AOD 1, 3.8% at AOD 2 (computed from code). The haze is 15 to 30 times too thin for the data. The `0.6` offset also gives a faint aerosol (τ 0.0033) even in clean air.
   - Consequence for the earlier twilight note: `research/twilight/01` section 6 found that haze "hardly changes the twilight sky". That holds for the page's thin haze (hz 0.6 to 3, which is an AOD of 0 to 0.37), not for real AOD. At AOD 0.3 and up the boundary-layer sun is gone by sun 0 (`01` section 3). The twilight result should carry that limit; this folder does not edit it.

2. **Grey extinction, no Ångström exponent.** Nothing spectral in the aerosol, so the sun, the disc and the clouds never redden by aerosol (run, above). This is the main missing physics; the other faults matter once it is fixed.

3. **Sun-path quadrature under-resolves the aerosol layer.** Run, with a port of the page's loops against an exact integral of the 1.2 km exponential:
   - shader `sunODL` (6 uniform steps): keeps 1.3% of the zenith aerosol column (exact 1.20 km), 79% at sun 0 from the ground, 111% at sun −1 from 2 km (over-counted there, because the step covers a different chord).
   - `sun.js` `sunOD` (24 steps): keeps 63% at the zenith, 99% at sun 0.
   - Rayleigh keeps 84% at the zenith with 6 steps (99% at the horizon, 100% with 24). The aerosol error is harmless at the present tiny aerosol; a large error once the magnitude is fixed: sunlight reaching the air would be too bright under haze, so the sky and glow in the day would be too bright. This is the copy most likely to be missed (two copies: shader and `sun.js`).

4. **Tint on the in-scatter only.** The disc and the transmitted sun are not tinted, so the disc is grey where the glow is tinted. The tint keys (`pm25/90`, `dust/150`) are ad hoc and do not depend on type.

5. **Aerosol phase function fixed at g = 0.76.** Smoke and dust are about 0.6 to 0.75 (`01` section 2). The glow's width depends on g: the page's 10-degree-to-30-degree ratio (880 to 150) is peakier than g 0.65 (550 to 180). Candidate, to test with the reference.

6. **Single-scattering albedo fixed at 0.87 for every type.** Smoke fits (0.85 to 0.95); dust is about 0.9 to 0.97 and sulphate about 1, so the page absorbs too much for dust and sulphate. Candidate.

7. **Humidity factor possibly double-counted.** `hz × (1 + (rh − 85)/20)` multiplies an AOD that the model already gives at ambient humidity. The effect is at most ×1.75 at 100% RH. Candidate; not verified here because the Open-Meteo documentation could not be read.

8. **Single 1.2 km layer, no elevated smoke.** The page cannot draw a smoke layer at 3 to 5 km, which is how most large fire plumes sit. The project's own research uses 1.5 km; the effect of 1.2 vs 1.5 km on the horizon sun is small (slant 58.6 vs 54.6, run), so this is a gap rather than a fault.

9. **Clamp and defaults.** The 0.4 floor and the default `hz = 1` (no data) are fine; the cap of 30 is reached only at AOD about 4.5. Not a fault.

## 4. What is right
- Rayleigh and ozone are on the right scale: the page's Rayleigh vertical optical depth at green is 0.108 (physical at 550 nm is about 0.10).
- The Cornette-Shanks form and its normalisation are correct (run: 1.68 at 10 degrees with g 0.76).
- The refraction lift for the sun and the shadow edge are as in `research/twilight/03`.
- The sun-path quadrature is close for Rayleigh at sun 0 (99%) and loose at the zenith (84%, shader); the aerosol term suffers far more.

## 5. What a reference run must settle
Before any change: the magnitude (fault 1), the reddening (fault 2) and the quadrature (fault 3) are the three that decide whether the page can show a smoke or dust sunset at all. Items 4 to 7 are refinements; item 8 is a data gap to label Made-up.
