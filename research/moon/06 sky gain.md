# 06 Sky gain: a separate gain for the moonlit sky and for the moonlit clouds

Follows `05 built.md`, whose open item was: one `MOON_GAIN` (150) lights both the sky and the clouds, and the two cannot both be right with one number.

## Why
The Moon's light enters the page in two places, and both are multiplied by the same `GC.Moon.GAIN * irr * TINT`:
- **(a) sky light.** `js/phenomena/moon.js` `frame()` sets `uMoonCol = 22 * k * TINT`, with `k = Moon.GAIN * mn.irr`. `js/shader.js` `main()` adds `skyL(..., uMoonDir, ..., 1.0, ...) * uMoonCol * wmn` (line 755). The sky's own air model is unchanged; only the multiplier moves.
- **(b) cloud, ground and ambient light.** `js/skymodel.js` `model.at()` calls `lights(mn.dir, GAIN * irr * TINT)` (line 269), giving `sun0`, `sun1`, `sunC`, `amb`. These feed `uSun0`, `uSunC`, `uAmbTop`, `uAmbBot`, which the cloud, ground, water and rain shaders read. The Moon's halo (`moonHalo`) reads `uSunC`, so it follows (b).
- The sky colour for water reflections (`moonSky.hor`, `moonSky.zen`, skymodel line 283) uses the sky gain (a). Its cache key (line 282) is built from `GAIN`, so it must follow the sky gain too.

`js/shader.js` `skyL` and `sky` are the air model and take the light as an argument; they do not hold a gain. So no shader code needs to change for the split (see "What a shader edit would need").

## The two gains
- `G_sky`: multiplies the Moon's sky light (a).
- `G_cloud`: multiplies the Moon's cloud, ground, ambient and halo light (b).
- Physical ratio: both are linear in the same irradiance `irr`, so at equal gain the page's model gives a fixed sky-to-cloud ratio for a given geometry. The ratio `G_sky / G_cloud` is then the only free knob, and it is a fitted look (as the single gain already was).

## Method (run)
Scripts are in the scratch folder `/tmp/claude-0/s/809517890466/scratchpad/night/moongain/` (`run.js`, `table.js`, `pick.js`, `pick2.js`, `final.js`), not in the repo. They load the page's own `core.js`, `sun.js` and `moon.js` in `vm` with a `window` stub. Sky radiance is `GC.Atmo.sky(0.002, rd, moonDir, haze 1, tint [1,1,1])` times `G * irr * TINT`, which is what the shader's `skyL * uMoonCol` gives. Cloud light is `lights(moonDir, G * irr * TINT)` with a broken low layer (cover 0.5, base 2 km), and the cloud term is the shader's `1.2 * (uSun0 * 0.32 + uAmbTop * 0.75)` for a cloud face towards the Moon. Display = ACES then gamma 2.2 of radiance times exposure 110 (the page's night clamp, which holds for every gain below; exposure is 110 in every case run), with the night floor `(0.00016, 0.00026, 0.0006)` added to the sky. Moon test cases: a synthetic place at 40 N, 0 E; a full Moon (illum 1.00, altitude 40.1, irr 2.7e-6) and a quarter Moon (illum 0.50, altitude 40.2, irr 2.3e-7), both from `GC.Moon.pos`. These are computed numbers, not renders.

### Sky, display luminance (ACES/gamma, with floor). Run.
Floor alone: **0.162**. Day zenith sky, Sun 45 deg, for reference: **0.323**. Day sunlit cloud, Sun 45 deg: **0.976**.

Full Moon (40 deg up):

| direction (elev, sep from Moon) | G_sky 50 | 100 | 150 (now) | 300 | 460 |
|---|---|---|---|---|---|
| 10 deg, 90 deg | 0.200 | 0.235 | 0.267 | 0.353 | 0.428 |
| 30 deg, 30 deg | 0.190 | 0.217 | 0.243 | 0.312 | 0.375 |
| 30 deg, 90 deg | 0.179 | 0.195 | 0.211 | 0.256 | 0.299 |
| 60 deg, 30 deg | 0.179 | 0.196 | 0.213 | 0.259 | 0.303 |

Quarter Moon (40 deg up):

| direction | G_sky 50 | 100 | 150 | 300 | 460 |
|---|---|---|---|---|---|
| 10 deg, 90 deg | 0.165 | 0.169 | 0.172 | 0.182 | 0.192 |
| 30 deg, 30 deg | 0.164 | 0.167 | 0.169 | 0.177 | 0.185 |
| 30 deg, 90 deg | 0.163 | 0.165 | 0.166 | 0.171 | 0.176 |

(The "sep" is the angle from the Moon. "not reachable" cases were the 10 deg / 30 deg and 60 deg / 90 deg pairs, which do not exist for a Moon at 40 deg.)

### Clouds, 2 km base, display. Run.
| G_cloud | 20 | 30 | 40 | 50 | 150 (now) |
|---|---|---|---|---|---|
| full Moon | 0.233 | 0.310 | 0.376 | 0.432 | 0.727 |
| quarter Moon | 0.046 | 0.059 | 0.070 | 0.080 | 0.171 |

### Ratio sky : cloud. Run.
At equal gain (G = 1), the page's model gives sky(30 deg, 30 deg from Moon) : cloud = 0.062, and sky 90 deg from Moon : cloud = 0.037. Day, zenith sky : sunlit cloud (Sun 45 deg) = 0.028 (a different geometry, so not a like-for-like). The moonlit ratio is therefore `(G_sky / G_cloud) * 0.062` near the Moon.

Assumption: the sky and the cloud are both linear in the same moonlight, so the ratio at equal gain is the page's physics for that geometry. This relies on the page's own shader factors (1.2, 0.32, 0.75) and air model, which are not measured.

Colour (run): the cloud light with TINT is warm, R : G : B = 1.21 : 1.00 : 0.76 at G_cloud 40. That is cream, not silver-grey. The sky near the Moon is blue (0.61 : 1.00 : 2.08). See "Open".

## The pick
**G_sky = 100, G_cloud = 40, so G_sky / G_cloud = 2.5.**

Reasons:
- (a) Sky: a full Moon gives a near-Moon glow of 0.22 display against the floor 0.16 and the day sky 0.32: a dim moonlit sky, clearly lifted from black, clearly not day. The far sky stays close to the floor (0.195), so the glow is concentrated around the Moon, which is what a real moonlit sky does. G_sky 150 (today) is 0.24 near the Moon, which is 75% of the day display and reads closer to day; 300 and up read as day.
- (b) Clouds: 40 gives 0.38 display for a full-Moon cloud, which is silver-grey and visible against the 0.22 sky, and under half the day cloud (0.98). Today's 150 gives 0.73, which is near day (the problem the single gain caused). 20 is dim but still above the sky at full Moon (0.23 against 0.22) only barely.
- The quarter Moon: the sky barely changes (0.17, the floor plus a hint) and the cloud falls to 0.07, darker than the sky glow. That is the physics of a quarter Moon (about 1/12 of a full Moon's light), and it reads as a grey silhouette. Accepted, see Risks.

## What a shader edit would need
No change to `js/shader.js` code is needed for the split. The sky call (main, line 755) keeps `* uMoonCol`, and the cloud light arrives through the existing uniforms. Only the JS side changes, by name:

**js/moon.js**
- Replace `Moon.GAIN = 150` with `Moon.GAIN_SKY = 100` and `Moon.GAIN_CLOUD = 40` (and the comment block above them: fitted look, not physics, the two numbers and their ratio). Keep `Moon.GAIN` only if something outside the list below reads it; the list below is the full set.

**js/phenomena/moon.js**
- `frame()`: `k = Moon.GAIN * mn.irr` becomes `k = Moon.GAIN_SKY * mn.irr`, which sets `uMoonCol` (the sky call). The `uMoonE` and `uMoon` values are not gain-based and do not change.
- The `uMoonCol` comment (line 45) and the "What this is not" text (line 112, which prints `Moon.GAIN`) should name both gains.
- The halo (`moonHalo`) reads `uSunC`, so it moves with `GAIN_CLOUD` with no code change.

**js/skymodel.js**
- Line 269: `mk = GC.Moon.GAIN * mn.irr` becomes `GC.Moon.GAIN_CLOUD * mn.irr` (the cloud, ambient and key-light set `LM`).
- Line 282: the cache key `'|' + GC.Moon.GAIN` becomes `'|' + GC.Moon.GAIN_SKY`. Line 283: `kk = GC.Moon.GAIN * mn.irr` becomes `GC.Moon.GAIN_SKY * mn.irr` (the water's sky colours). Note that line 283's cache key uses the sky gain only; the cloud gain does not enter `moonSky`.
- Line 294 (`phCtx.moon.moonC`) is unchanged.

**Unchanged:** `js/shader.js` (`skyL`, `sky`, `main` at lines 750–760; the comments there remain true), `js/sun.js` and the air-model numbers in `js/shader.js`. Those must not change, and they do not.

## Risk to day images
The Sun's branch must not change. Check by code: every Moon line above is under `wm > 0` (skymodel) or multiplies `uMoonCol * wmn` (shader, `wmn` is 0 by day). The day `lights(s, [1,1,1])` and `sky()` calls are untouched.
- Check to run before and after the edit (headless, as in `05`): the day presets `cumulus`, `cu-streets` and `cirrus` (Sun up) must be bit-identical (max difference 0) against a clean worktree of HEAD. The disc is not gain-based, so a day Moon in view is covered by the same render.
- Expected differences only in Moon scenes (`moon-full`, `moon-crescent`, `moon-halo`, `moon-new-stars`) and in dusk / twilight frames (`dusk`, and Sun -8 to -5 deg, where `wm` is between 0 and 1).
- Exposure: at G_cloud 40 the page's `scene` is lower than at 150, so the exposure stays at the 110 clamp (run). Confirm in the render.

## Open
- Cloud tint: the cloud light is warm (1.21 : 1.00 : 0.76), not silver-grey. A separate neutral or slightly cool cloud TINT (for example `Moon.CLOUD_TINT`, applied in `lights()` only) would fix it. Test in renders before choosing; it does not change the sky.
- The pick is a look from numbers computed here, not from renders. Confirm the near-Moon glow and cloud brightness in the headless renders at the integration step, and on a real screen (`todo.md`).
- Quarter Moon: clouds fall below the sky glow (0.07 against 0.17). Accept, or raise G_cloud for quarter phases only (not done: that would break the physical ratio).
- A full Moon higher than 40 deg (as in `03`) would lift both; re-check with the same script.

## Files
- Scratch (not in the repo): `/tmp/claude-0/s/809517890466/scratchpad/night/moongain/` (`run.js`, `table.js`, `pick.js`, `pick2.js`, `final.js`).
- Not changed: `js/*`, `index.html`, `convo/`. This note is the only repo file added.
