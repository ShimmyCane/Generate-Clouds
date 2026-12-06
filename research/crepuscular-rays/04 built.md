# 04 Built (0.9.3)

One file, `js/phenomena/crepuscular.js`, registered with `GC.Phenomena.register`. Uniform `uShaft` (vec4: strength, vertical haze optical depth, steps in a still frame, fill). Core changes: a new hook `under` (`//@PH_UNDER` in `js/shader.js` after the rain and bolt light, `assemble()` in `js/phenomena.js`, header documented) and `hz`, `lowBase` added to the `ctx` in `js/skymodel.js`.

## What it does
- **Model (prepare, per weather hour):** `tauV = clamp((hz - 0.3) / 6.5, 0.02, 1.2)`; strength = broken-low-cloud gate x low-base gate x haze gate x 0.7 in heavy rain. Reading line with four checks (sun, cloud, base, haze), the "cannot say where the gaps are" note and the "What this is not" note.
- **Sun gate in the shader**, so it follows the time lapse: `gSun = smoothstep(0.3, 3, el) * (1 - 0.85 * smoothstep(8, 32, el))` (the research had a gentler fall, 25 to 60 degrees; the blown-out glow at 28 degrees needed the faster fall).
- **Shader (`shafts`)**: march from the camera to the low cloud base (cap 40 km), 12 steps in motion and 24 in a still frame (`uFineK < 0.35`), jitter per pixel. Per step: haze density `exp(-h/1.5)`, Henyey-Greenstein g 0.76, sun transmission through the haze slant, camera transmission, and `fill + (1 - fill) * smoothstep(0.08, 0.85, sunReach2)` for the cloud shadow (two taps along the sun ray). Colour: hue of `uSun0` (sun low in the air), strength of `uSunC`. Added to `ucol`, so it sits in front of the clouds.

## Final constants
KSH 3.0 (research guess 0.35; a gain of 1.6 gave only a glow, 3.0 gives readable fans), FILL 0.08 (research 0.15), shadow edge smoothstep(0.08, 0.85), HS 1.5 km, g 0.76, TCAP 40 km, steps 12 / 24, own extinction (the page's thin built-in haze is untouched).

## Looked at (640x380 or 480x285 headless, swiftshader)
- `crepuscular-low`: a gold fan of light spreading from a gap under a grey deck, darker wedges between. Reads as light shafts in haze. The best of the scenes; its cloud layout needed a stratocumulus deck (code 3, cape 20) and `shuffle 5`. With scattered small cumulus (the research's wx) the shadows are too small to make shafts, only a glow.
- `crepuscular-afternoon`: a pale halo of lit haze around cumulus with the sun behind it; no distinct shafts (sun 28 degrees, by design weak).
- `anticrepuscular`: nothing visible. This is the physics (about 1/400 of the forward light); the scene text says so. Not a good picture.
- `rays-smoke`: dim red sun, soft glow, no shafts; the haze swallows the beams. As intended, but a weak sample.
- No GL or console errors in any run.

## Before and after (three unrelated scenes, HEAD against the new tree, same script, 640x380, max channel difference over 255)
| scene | mean | 99th percentile | pixels over 8 |
|---|---|---|---|
| cumulus | 4.7 | 18 | 19.5% |
| cumulonimbus | 0.5 | 5 | 0.03% |
| rainbow-high | 2.8 | 32 | 10% |
The cumulus and rainbow-high scenes change slightly, by a faint lit-haze glow near the sun (broken low cloud under a modest sun gives shafts there by the rule). Looking at both, the pictures read the same. Cumulonimbus is unchanged (cover too high). Not a bit-exact regression; it is the new effect appearing where the rule allows it.

## Not done
Mid and high layer gaps, cirrus shadows, rays from above the cloud, terrain shadows, penumbra, multiple scattering beyond the floor, the sun's glare in the cloud-lit background. Shaft contrast is soft because the drawn cloud edges are soft and the gaps are broad; sharper rays would need narrower gaps in the cloud model or a third tap in `sunReach2`. Jitter grain is visible in bright haze at 12 steps in motion (not checked at speed). Cost was not timed (swiftshader gave about 2 minutes a scene before and after, no measurable difference).
