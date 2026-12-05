# 05 Built (0.9.5)

What is in the page now, as proposed in `04` with the changes the renders asked for.

## Files
- `js/moon.js` (new): `GC.Moon.pos`, `events`, `starLoss`, `phaseFn`, and the display constants. Loaded after `sun.js`.
- `js/phenomena/moon.js` (new): uniforms `uMoon uMoonE uMoonDir uMoonUp uMoonRight uMoonCol uMoonMS uKeyDir`; GLSL `funcs` (maria, `moonHalo`) and `sky` (the disc); `prepare` (reading lines, with the "What this is not" note); `frame`; `GC.Moon.findPreset`; four scenes (`moon-full`, `moon-crescent`, `moon-halo`, `moon-new-stars`).
- `js/skymodel.js`: `lights(dir, k)` (the old Sun code with a direction and a strength factor; the Sun uses k = 1, so day numbers are unchanged), Moon weight `wm`, blended light sets, the key-light direction, Moon-lit water sky (cached per minute and per gain), `ctx.moon`/`ctx.ms`/`ctx.highKey` for the phenomenon file. The Sun's light set is skipped when `wm >= 0.999`.
- `js/shader.js`: `skyL()` is `sky()` for any light (`sky()` calls it with the Sun: same numbers); `main()` blends the Sun's and the Moon's sky and skips the Sun's call when `uMoon.w` is 1 (Sun below -8 degrees); the stars are dimmed; clouds, ground, water, rain veil are lit from `uKeyDir`; `cirrus()` calls `moonHalo()`. The air-model numbers in `sun.js` and `shader.js` are untouched.
- `js/app.js`: `p.moon` (search up to 30 days from today for the wanted age, via `GC.Moon.findPreset`), `cam.toward:'moon'` (yaw to the Moon, pitch = its height minus `cam.below`), `cam.fov`. A Moon scene always searches from today's date, not from the previous scene's date.

## Final constants
`MOON_GAIN` (`Moon.GAIN`) = 150. It is a **fitted look, not physics** (comment in `js/moon.js`): 300 as proposed lifted the sky but lit the clouds like day; 100 left the sky with no moonlight at all; 150 is the compromise. The single gain is the weakness: the page's sky floor is about 460 times too bright for physical moonlight while cloud light follows the Moon's own scale, so a wide sky glow and silver clouds cannot both be right with one number. A separate sky gain is the proper next step.
`TINT` (1.14, 1.0, 0.80) for the light; disc colour (1.06, 1.0, 0.88); `DISC` 0.26; `EARTHSHINE` 0.004; the lit disc is held at 0.9 after exposure (`DISC_SHOWN`) so that the dark plains show at night exposure; halo ring 0.8, glare inside the ring x0.5, fade 0.03 rad (fitted looks).

## Changes from the proposal
- The disc is **added** to the sky (not mixed in): the air in front still scatters light over it, so the unlit side of a crescent is the sky colour, not a black hole.
- The halo returns light and a glare factor (`vec4`): the ice sends no light inside 21.8 degrees, so the glare there is dimmed; without that the ring read as a bright disc with a hard edge.
- Larger, softer dark plains and a faint highland mottling (the first blobs looked like spots).
- Scenes: fovs 34, 16, 80; crescent at sun -6 (earthshine is invisible against a -3 degree sky); the crescent and full-Moon scene are looked at from the Moon's height less 5 to 8 degrees.

## Checks
Ephemeris from `js/moon.js` itself in node: solar eclipse separations 1.38, 1.27, 1.05, 1.28 arcmin (2024, 2017, 2026, 2023); new Moon 2024-04-08 lit 0.0000; full Moon 2025-03-14 lit 1.0000; perigee distances 357 346 and 356 996 km (almanac 357 364 and 356 980); London 2025-01-13 rise 15:21, set 08:20 UTC; 0.007 ms per call.
Renders (headless, swiftshader): the four scenes, the hand-over through dusk (`moon-crescent` at 0, 5, 10, 15, 20, 30 minutes: Sun -6.9 to -13.5 degrees, no jump in sky or cloud), no GL or console errors. Regression against a clean worktree of HEAD: cumulus, belt-of-venus bit-exact (max 0); dusk max 1 level; `sc-undulatus` at night (Moon below the horizon) max 24 on 180 pixels (star twinkle); `rainbow-high` differs in the rain streaks only (random per run). Day scenes can now show a daytime Moon if it is up in view (`cumulus` has it 50 degrees up, out of view).

## Not done
Libration and a real crater map; eclipses; Sun halo, 46 degree halo, moon dogs, pillars; corona (hook: a ring term in `marchVol`, droplet size would be "Made-up"); moonbow; the moon illusion; light pollution; a separate sky gain; a check of the iPad frame time at Sun -8 to -5 degrees (two sky calls) and of brightness on a real screen (`todo.md`). Moon scenes depend on the real date (and the cloud seed with it).
