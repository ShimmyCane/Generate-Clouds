# Aerosol sunsets: plan for the fit

This is a plan, not a change. Nothing in `js/`, `index.html`, the presets or `convo/` is edited by it. The aim, as in `research/lessons.md`: one reference run, one short fitted rule, a look at several scenes, then stop. Good enough is the goal.

## 1. What the rule must do
1. The sun and the glow redden with the aerosol type (smoke red-orange, dust yellow-tan, sulphate near white-gold).
2. The sun dims with the reported optical depth over the real path, not a 4% fraction of it (`03` fault 1).
3. The disc fades out at strong boundary-layer haze instead of staying a dim disc (about AOD 0.2 to 0.3 for smoke, `01` section 3).
4. Daytime pictures and clean air do not change (the lesson from 0.9.4 and 0.9.7: the clean samples are the control).

## 2. Parameters, with the reference value for each

| # | Parameter | Rule | Reference value (source) | Fault it fixes |
|---|---|---|---|---|
| P1 | Vertical optical depth τ(550) | `τ = AOD`, passed to `sunAt`, `Atmo.sky` and the shader's `airExt`; `hz` stays for the other phenomena (crepuscular, fog, Moon) | sun 0 from ground: T_G/T_clear = exp(−58.6 τ); sun −1 from 2 km: exp(−31.2 τ) (computed, `01` section 3); literature τ bands (`01` section 2) | 1 |
| P2 | Ångström exponent α | `α = clamp(2 × pm25/pm10, 0, 2)`; fallback 1.3 when PM is missing | smoke 1.5–2.0; urban 1.2–1.6; dust 0–0.5; sulphate 1.5–2.2 (literature, `01` section 2) | 2 |
| P3 | Spectral extinction | `τ(λ) = τ × (λ/0.55)^(−α)` with λ = 0.68, 0.55, 0.44 µm (the channel wavelengths implied by the page's Rayleigh constants) | reddening ln R/B = S τ (f_B − f_R): smoke τ 0.1 → 112; dust τ 0.1 → 1.7 (computed, `01` table) | 2 |
| P4 | Single-scattering albedo | `ω = 0.87 + 0.06 × (1 − fine share)` (fine share = pm25/pm10), used in the in-scatter | smoke 0.85 to 0.95; dust 0.90 to 0.97; sulphate about 1 (literature) | 6 |
| P5 | Phase asymmetry | keep g = 0.76 as the first test; then try g = 0.70 for smoke and dust | glow ratio at 10°/30° for g 0.76: 880/150; g 0.65: 550/180 (computed, `01` section 4) | 5 |
| P6 | Sun-path quadrature | replace the 6 (shader) and 24 (`sun.js`) uniform steps with 12 steps spaced like the camera march (the square of the fraction) | exact aerosol column at the zenith 1.198 km; sun 0 from ground S = 58.6 (computed); target ≥ 95% of exact in node | 3 |
| P7 | Humidity | apply `(1 + (rh − 85)/20)` only when AOD is missing, as the fallback | check the Open-Meteo / CAMS note on ambient AOD first (not readable here) | 7 |
| P8 | Tint | decide after the looks: either drop the ad-hoc tint (colour from P3) or apply it to the transmitted sun as well | disc and glow must agree in colour (`03` fault 4) | 4 |

Two rules for the change itself:
- The numbers in `js/sun.js` (air model) and `js/shader.js` (the picture) must change together (project rule). P3, P4 and P6 each exist in both files; patch every copy (lesson from 0.9.8: a patch that changed one copy proved nothing).
- No mixing of the physics with a look: if a picture needs a floor on the disc, it is a labelled look choice, not physics, and the reading panel says so.

## 3. What the reference run measures
A single-scattering integrator in numpy (scratch, outside the repo), with the page's Rayleigh and ozone constants, the aerosol set by τ, α, ω and g, spherical geometry and the page's refraction lift. Black ground; the sky is what the air scatters.

Points and outputs (R, G, B; relative to the sun above the air):
1. **Direct sun**: observer at 0 km with sun 0 and +3, +8; observer at 2 km with sun −1 and −2.
2. **Sky radiance** at 10, 20, 30 and 60 degrees from the sun, for observers at 0 km (sun 0) and 2 km (sun −1). Gives the glow's colour and fall-off.
3. **Lit cloud base** at 2 and 4 km (a Lambertian patch with the direct light only) at sun 0, −1, −2: the colour and brightness of a lit cloud.

Cases: τ = 0 (control), 0.05, 0.3, 1.0 × {smoke α 1.8, ω 0.88, g 0.70; dust α 0.2, ω 0.93, g 0.72; sulphate α 2.0, ω 1.0, g 0.70}. That is 10 cases. The page's current mapping (`hz = 0.6 + 6.5 τ`) is run as "before".

Judging the numbers:
- Direct sun and sky glow: mean |log10(page / reference)| over the points. Target ≤ 0.3 (a factor of 2) for the direct sun at sun 0 and sun −1; ≤ 0.5 for the glow. Log errors, because the values run over 50 orders of magnitude.
- Control: τ = 0 must give the old numbers (exactly, or to the last bit of rounding).
- Stop when the targets are met. Do not add a parameter to pass a point that does not matter to the picture.

## 4. How the headless renders are judged
Setup (per `CLAUDE.md`): headless Chromium with the WebGL flags; route the Open-Meteo hosts to made-up replies with Playwright `page.route`; read state with `GC.debug()`; wait for `GC.debug().sharp` before a still; hide the header, gear and HUD (or the baseline diff is meaningless); pause the time lapse and zero the clock so the rain and cloud do not move between before and after (lesson 0.9.9). Before-pictures come from a `git archive HEAD` copy; after-pictures from the working tree. Test scripts live in the session scratch, not the repo.

Scenes, each shot before and after, sun-side and antisolar view:
1. **Clean control** (τ 0, sun 0 and day sun 60): identical to the baseline (a diff image of zero).
2. **Hazy horizon** (boundary-layer smoke τ 0.3, sun 0 from the ground): a dim red-orange disc, a red-orange glow near the sun. Judge: the disc is visible and red, not white.
3. **Heavy smoke** (τ 1.0, sun 0): no disc or a faint spot; the glow orange-brown; lit cloud undersides pink-orange. Judge: reads as a sunset with the sun hidden, not as a black or flat sky. If it is black, say so and keep it.
4. **Dust** (τ 0.6, α 0.2, dust 150, sun 0): yellow-tan, not red. Judge: no red-orange cast.
5. **Lit cloud through smoke** (altocumulus or cumulus at 4 km, smoke τ 0.3, sun −1): a pink-orange base. Judge: the cloud is lit and coloured, not grey.
6. **Sun 8 degrees with smoke τ 0.3**: a yellow-orange disc. Judge: the disc is not gone at a high sun.

Looks, in addition to the numbers:
- Compare against the old rule, shot by shot. If the new rule loses the structure of a scene (as cloud light did in 0.8.8), keep the old one for that case and write down why.
- Frames over time for any motion (the rain lesson): eight live frames about 0.7 s apart for one scene.
- Check the reading panel: the haze line must say the aerosol type inferred from the fine share, the optical depth, and "boundary layer assumed"; the "What this is not" note must say the layer height and the model source are not in the data. Elevated smoke stays Made-up.

## 5. What is left open
- The layer height. The data cannot tell a boundary-layer haze from an elevated plume; the page must say so or draw the layer as Made-up.
- Whether CAMS AOD already includes humidity growth (P7 depends on it).
- Sea salt: the fine-share rule misfits it (a ratio of 0.3 to 0.5 gives α 0.6 to 1.0 where the literature is 0 to 0.3).
- The visibility of the sun's disc to the eye at a given brightness is not measured here; the threshold (around AOD 0.2 to 0.3 for smoke, `01` section 3) is computed from the page's disc scale (1320), not from a viewer's test.
- Multiple scattering in thick smoke: single scattering overstates the glow there; the reference should say so.

## 6. Order of work
1. Run the reference (section 3) in scratch. Record the table in a note (a new numbered file, not an edit to the ones here).
2. Port P6 and test in node against the exact column (section 2 target).
3. Make the change in `js/sun.js` and `js/shader.js` together, and the input wiring in `js/skymodel.js`.
4. Render the six scenes before and after, plus the control, with the procedure above.
5. Judge; fix one thing at a time; write the result (including what was not done) in `research/aerosol-sunset/` and in `research/lessons.md`.
