# 04 Built (0.9.4)

Mostly a correction of the shared air model; the new, separable part is `js/phenomena/twilight.js` (reading lines with checks and the "What this is not" note, four Atlas scenes; no shader piece, no uniforms).

## Changes (the numbers match in `js/sun.js` and `js/shader.js`)
1. **Lifted sun** for the sun-ray path and the shadow: `Atmo.sunR(s)` in `js/sun.js`, uniform `uSunR` in `js/shader.js` (filled from `sunDirR` in the model frame, `js/skymodel.js`, `js/renderer.js`). Lift 0.5 deg x clamp(1 - el/8, 0, 1). `sunOD` and `planetShadow` use it; phase functions keep the true sun. `Atmo.sunAt` and `Atmo.sky` use it on the CPU.
2. **Narrow shadow edge:** `w = max(0.3, 0.0047 x (-b))` km, `smoothstep(RE-w, RE+w, d)` (was `RE-3 .. RE+9`).
3. **Fill table `Atmo.ms`** rows -6 to +3 refitted (-4.5: 0.0013 0.0006 0.0011; -3: 0.0037 0.0021 0.0041; -1.5: 0.002 0.0055 0.0116; 0: 0.005 0.010 0.030; +3: 0.04 0.04 0.07); rows from +8 unchanged. `uMS` comes from the same function, so the shader follows.
4. Reading lines: sun height, Earth-shadow height from a log table of the Monte Carlo half-contrast edge, Belt of Venus, lit-limit heights of low/mid/high cloud, nautical twilight; ❌ when low cloud hides the antisolar horizon; the "What this is not" note.

## Port check (page's own `Atmo.sky` run in node against the Monte Carlo rows, mean |log10 error| / bias)
| sun el | before | after |
|---|---|---|
| +6 | 0.02 / +0.01 | 0.01 / +0.01 |
| +3 | 0.02 / +0.02 | 0.01 / 0.00 |
| 0 | 0.06 / 0.00 | 0.06 / +0.06 |
| -1.5 | 0.12 / +0.11 | 0.13 / +0.05 |
| -3 | 0.14 / +0.13 | 0.12 / +0.08 |
| -4.5 | 0.34 / +0.34 | 0.13 / +0.06 |
| -6 | 0.55 / -0.55 | 0.46 / -0.38 |
These equal the research's Python port, so the JS functions agree with it (the shader repeats the same formulas; checked by reading and by the renders).

## Looked at (640x380 headless, swiftshader; no GL or console errors)
- `belt-of-venus`: dark blue band hugging the horizon, a pink belt above it, violet overhead, faint cirrus. The textbook look.
- `twilight-red-undersides`: broken mid and high cloud glowing pink and orange against violet, low horizon gold. Good.
- `afterglow-cirrus` (sun -4.2): cirrus dull pink-violet, gold horizon; weak but right. Note the find step puts it at -4.2, not exactly -4.
- `purple-light-haze`: modest change from clean air, as the research warned; dark low clouds against the gold glow.
- Regression, HEAD against new tree, same script, max channel difference: dusk 0: mean 7.4, 14% of pixels over 8 (horizon glow stronger and more orange, mid cloud darker); dusk +10 min: 8.0 / 16%; sc-heaps 1.4 (0%); cirrus 0.8 (0%); cumulus 0.0 (identical); rainbow-high 3.4 (10% over 8, rain streaks move with the clock; sky unchanged).

## Not done
- Step B (per-layer sun colour from each cloud's own sun height): the design is a 3 x 11 log table of `sunAt` against local sun elevation, read in `marchVol` with constant-index tent weights (no dynamic uniform indexing). Not built: it touches `marchVol` and the cover multipliers, and was not judged against renders. It is the largest remaining gain (clouds toward the sun stay lit longer).
- The lift is constant (not matched to the ray-traced lit limits, which want 0.8-1.1 deg), no flattened sun disc, no stratospheric aerosol, no moon or airglow, no true second purple light. Fill below -6 deg is zero.
- The dawn side (same physics, mirrored) was not rendered separately. Device checks are in `todo.md`.
