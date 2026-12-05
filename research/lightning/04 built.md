# 04 Built (0.9.7)

## What was built
- `js/phenomena/lightning.js` (one file, registered with `GC.Phenomena.register`): the flash-rate rule, the flash object (IC or CG, strokes, continuing current), the frame-rate-independent light curve, the 3-D channel tree, the ratio-to-ambient light on cloud and rain, the bolt, the reading lines, `GC.flash`, and the four scenes. Uniforms: `uFlashG` (cloud glow), `uFlashPos`, `uFlashB` (points, line brightness, IC flag, glow height), `uFlashCone`, `uFlashT` (light colour), `uBolt` (vec4 x 48).
- `js/audio.js` rewritten: pure rules in `GC.Audio.phys` (speed, delay, level, gain, fc, crack, t10, envelope from segments, fitted envelope), and `A.thunder(nearestKm, segs, {T, rain, silent})` returning `{delay, heard, len, t10}`.
- Core edits (small, commented): `js/shader.js` (the old `bolt()`, `uFlash`, `uFlashPos`, `uBoltSeed` and the fixed glow line are gone; one prototype `flashGlow()` and one call in the cloud march; the bolt call moved to the `under` hook), `js/renderer.js` (`R.flash` and its uniforms removed), `js/app.js` (the 0.012-per-frame block replaced by `GC.Lightning.step(dt, now, S, R, S.playing)`, the pill by `GC.Lightning.pill()`, `flash` added to `GC.debug()`), `js/phenomena.js` (`'vec4[N]'` uniform arrays: declared as an array, created as a flat Float32Array), `js/skymodel.js` (`flashy` into the ctx; the old "Lightning flickers" sentence dropped from the Storm line), `index.html` (script line before `shader.js`).
- Weather data: nothing new is read. Code, CAPE, rain and temperature were already read. Only latitude, longitude and a date go out.

## Final constants
- Rate (flashes a minute, IC + CG) = clamp(0.4 x CAPE kJ/kg x min(rain, 15) x k, 0.4, 40), k = 1 (code 95), 1.8 (96), 2.5 (99). Hand-set lightning with no storm code: at least 1.5. `ov.stormRate` overrides it for a scene. Start chance per frame = 1 - exp(-rate x burst / 60 x dt), wall-clock dt (capped 0.25 s), burst = 0.6 + 0.8 x (0.5 + 0.5 sin(c/45 + 1.7 sin(c/17))), mean 1.00.
- IC:CG Z = 4.16 + 2.16 cos(3 lat) (5.2 at the atlas place: 16 percent of flashes reach the ground).
- Strokes (CG): 1 + Poisson(2.2) (at most 8), gap log-normal median 60 ms, later strokes 0.3 to 0.7 of the first, 35 percent with a 0.2 continuing current of 40 to 200 ms. IC: 4 to 9 pulses of 0.15 to 0.6 in 0.15 to 0.5 s plus a 0.12 plateau. Flash ends 0.6 s after the last pulse.
- Light curve: per-frame mean of exponential pulses, tau 0.02 s for the cloud and 0.006 s for the channel, plateau at 0.5 for the line. The integral over a flash is 0.0469 at 10, 15, 30, 60 and 120 fps; the time above 0.05 is 0.13 to 0.27 s.
- Light on the cloud = (its own ambient light, as luminance) x ratio x time curve x colour x shape; ratio = min(Ec / ambient lux, 15), Ec = 40 lux (CG) or 15 lux (IC) at the peak of a first stroke, ambient lux from the research table by sun height (1e-3 at -18, 2 at -6, 40 at 0, 1e4 at +10). The research used the observer's distance (100 lux / r^2); this build uses the light on the cloud near the channel instead, because the surface brightness of a lit cloud does not depend on how far away the observer stands (the air does the dimming and the reddening, through the page's own haze and a warmer light colour beyond 8 km). Shape: exp(-r^2/30) (CG) or exp(-r^2/64) (IC) in km^2, vertical distance counted at 0.6, plus a 2 km core around a CG channel. Cap lowered from the research's 30 to 15: at 30 the whole night sky turned into one grey wash.
- Rain: `a x 0.8 x` the same glow, so rain and cloud brighten together.
- Channel: midpoint displacement, sigma = c sqrt(L L0), c = 0.035 for the main strand (tortuosity 1.28, range 1.24 to 1.34; c = 0.05 as in the research gave 1.54), 0.045 for the others; steps about 90 m; top at 6 to 7 km; 3 to 5 in-cloud strands 2 to 6 km; 5 downward branches (3 start under the cloud base), 45 percent with a sub-branch; about 470 points and 35 km for a CG tree, 41 km for IC. The shader gets at most 46 points: the main strand from 1.3 km above the base to the ground (26 points, brightness falling from 1 at the base to 0.2 at +1.3 km, so the channel goes on up into the cloud as a dim line) and the four longest branches under the base (5 points each).
- Bolt: core width 2 m + 0.75 pixel, glare 25 times wider at 0.02, `LINE_GAIN` 5 (the research's 5 x 14 saturated into a neon tube), colour from the air path (`exp(-t fogK)`), dimmed by 0.6 of the rain in front. Cone early out: the bolt's own cone plus 0.08 rad.
- Thunder (js/audio.js): speed 0.3313 sqrt(1 + T/273.15) km/s; level 0.3/max(r, 0.3) x 10^(-0.25 (r - 1) / 20) x (1 - smoothstep(16, 26, r)); played gain = min(0.95, 3 x level); heard if the nearest part is under 24 km; fc = 60 + 2000 r^-0.9 Hz (cap 5000), falling over the arrival of later, farther parts; crack (1.5 to 4 kHz band, 30 to 120 ms) under 4 km at -8.75 dB per km; rain takes up to 40 percent off; envelope from the channel (0.1 s bins, length / r^2, sqrt, two 3-bin smoothings, peak 1, 0.3 s attack); no channel: the fitted T10 = 2.5 + 10.5 (1 - exp(-d/0.8)).
- Uniform budget: the page declares 119 vec4 slots counted naively (every float as a slot, so an upper bound), with the 48-point array. The headless GPU reports MAX_FRAGMENT_UNIFORM_VECTORS = 4096; phones and iPads give 224 or more, so there is room and no texture fallback was needed.

## Old against new
| Rule | Old | New |
|---|---|---|
| Flashes a minute at 10, 15, 30, 60 fps (rate 6 asked) | 5.7, 8.8, 17.2, 35.1 (research table) | 5.4, 6.1, 6.8, 6.6 (600 s node run; the page's busy and quiet spells average 1.00) |
| Rate from the data | none | 0.4 (weak), 6.2 (cumulonimbus preset), 10.2 (cells), 10.8 (hail), 40 (severe) |
| Visible flash length | 0.3 s at 60 fps, 1.9 s at 10 fps | 0.13 to 0.27 s of light at any frame rate, with 3 strokes of 60 ms |
| Thunder delay at 10, 20, 30 km | 25, 25, 25 s (cap) | 29.1, 58.3, 87.4 s (20 C); 30.8 s at 10 km in -10 C |
| Level re 1 km at 2, 5, 10, 20 km | -1.6, -5.1, -8.9, -13.6 dB | -6.3, -15.0, -22.3, -34.5 dB (24 km: -53 dB, not played) |
| Filter at 1, 5, 10, 20 km | 900, 260, 260, 260 Hz | 2060, 530, 312, 195 Hz |
| Length (above -10 dB) at 1, 5, 20 km | 2.8, 3.8, 6.3 s | fitted rule 10.0, 13.0, 13.0 s; from the page's own channel (CG, mean of 20) 3.4, 10.0, 8.5 s with 20 to 27 s audible in all |
| Crack | none | under 4 km, 6 dB below the rumble at 1 km, 15 dB at 2 km |
| Where it flashes | anywhere in 44 km, 4 percent within 5 km | one cell for a few minutes (or the scene's `stormKm` / `stormAz`), flashes within 1 to 2.5 km of it |
| Flash kind | always a CG line | CG 16 percent at 20 degrees latitude, otherwise IC (glow only) |
| Glow | fixed fraction of the picture at every hour | ratio to the cloud's ambient light: 0.00 at noon, 1.0 at sun 0 degrees, 7.4 at -4, 15 (cap) from -6 on |
| Bolt | one noise-wobbled line | branching channel, 26 + 20 points, going into the cloud |
Thunder level differs from the research table at 10 and 20 km (-22 and -35 against -22 and -31) only through the fade-out from 16 to 26 km.
The tree-made envelope is shorter above -10 dB than the research's geometry run near the strike (3.4 s at 1 km against 12): its channel puts more energy in the near main strand. It still rolls for 20 to 27 s and the fitted rule is what the page uses when there is no channel. Not tuned further.

## Checks
- Node (the page's own `audio.js` and `lightning.js`): the rate table above; IC:CG by latitude; integral of the light curve identical at five frame rates; ratio by sun height; tortuosity 1.28; shader points mean 41.7, max 46.
- Headless Chromium, swiftshader: four scenes with the flash frozen by `GC.flash({... hold: true})`; flash-curve montage (t = 0, 0.065, 0.14, 0.30 s) shows the first stroke bright, the second at about half, the glow gone by 0.3 s. No GL or console errors (the only messages are the driver's "GPU stall due to ReadPixels"). A live 60 s run of `lightning-anvil` (rate 30.6 a minute, 2 to 4 frames a second under swiftshader): 17 flashes, thunder played 17 times, the status line counts down ("8 km away, thunder in 24 s"), no errors.
- Regression, baseline from a clean worktree of HEAD (same script, time lapse paused at the start): `cumulonimbus`, `cumulus` and `rainbow-high` with no flash are bit-identical (0 pixels differ). With a flash on, the cumulonimbus preset in daylight shows the bolt and no glow (physical: ratio 0.00).
- Scenes looked at: `lightning-near` (branching channel from the base into the cloud, white-lit cloud, glow gone in 0.3 s), `lightning-anvil` (bolt through lit rain, grey-blue night wash), `lightning-sheet` (cloud mass lit from within, no bolt), `lightning-distant` (a flicker on the lower face of the mass).

## Scene changes from the research
- `lightning-distant` is 14 km, not 30: the cloud field has no cell at the chosen place, so a 30 km flash lit only a small patch (checked at 9, 13, 18, 23, 30 km: the dark mass in this layout is at 10 to 15 km). Its thunder is heard 40 s later. The "too far to hear" path (beyond 24 km) is in the code and the status line, tested with `GC.flash({km: 30})` (heard false) but no scene shows it. The scene sets `precip: 'none'` and `stormRate: 3`: the rule uses the rain at the camera and a storm 14 km away is not raining here.
- The scenes' `ov.flashHold` (a held flash on load) was not built; the scene tests call `GC.flash`.

## Not done
- A real device: sound (levels, crack, rolling), the frame time of the bolt loop on an iPad (todo.md).
- Light on the ground and on water from a near flash; moonlight in the ambient table (a flash on a moonlit night is a little too strong); haze lit by a flash in clear air.
- Cloud-aware placement: the cell is a point, the cloud field does not know it (a flash can sit over a gap; the dim upper part of the channel can then show against clear sky, as in the daylight cumulonimbus test).
- Anvil crawlers, positive flashes with long continuing current, upward lightning, sprites, hail and wind noise, refraction (shadow zones), the sound of the rain itself.
- Thunder from the tree is shorter near the strike than the research's geometry run; no recording was compared.
