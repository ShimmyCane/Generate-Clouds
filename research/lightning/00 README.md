# Lightning and thunder: research folder (2026-12-04)

Why: the page already flashes and rumbles (`flashy` in `js/skymodel.js`, `bolt()` and the cloud glow in `js/shader.js`, the flash loop in `js/app.js`, `A.thunder` in `js/audio.js`). Every number in it was chosen by eye. This folder measures those rules against the physics, fits simple replacements, and writes the fixes down so they can be built one at a time. Nothing in `js/` was changed in this phase (the build is in `04 built.md`).

| File | Content |
|---|---|
| `01 physics.md` | Flash types, leader and strokes, channel shape, light, flash rate, sound: numbers |
| `02 conditions and data.md` | What decides lightning, what Open-Meteo gives, what is generated (and so labelled "Made-up") |
| `03 audit, simulation and fixes.md` | What the page does now, the simulation results, the fitted rules, GLSL/JS pseudo-code, reading-panel text, four sample scenes, how to take a screenshot of a flash |

## Headline findings
1. The flash rate is tied to the frame rate (probability 0.012 per frame): 6 to 35 flashes a minute depending on the device, and never tied to CAPE or rain. The storm is as busy on a 10 fps iPad as it is quiet.
2. A flash has one smooth decay (x0.8 per frame), no strokes, no flicker; its length is 0.3 s at 60 fps and 1.9 s at 10 fps.
3. Every flash is a cloud-to-ground bolt drawn as a single wiggle (no branches, no in-cloud channel). In nature 70 to 85 percent of flashes at mid-latitudes never reach the ground.
4. Flashes land anywhere in a 44 km square: mean distance 17 km, only 4 percent within 5 km, 35 percent beyond 20 km. They are not tied to where the cloud or rain is.
5. Thunder: the delay is capped at 25 s (8.6 km; the true delay at 25 km is 73 s), the speed of sound is fixed at 343 m/s (up to 5 percent off), the rumble is 2.8 to 6.3 s (geometry says 12 to 17 s above the -10 to -20 dB line), the level falls 17 dB from 1 to 30 km (physics: 37 dB), the filter keeps highs too long at 20 km and loses them too early at 1 km.
6. The glow added to cloud is a fixed amount, so a flash is as bright by day as by night. Physically it should be a ratio to the ambient light: invisible at noon, dramatic at night.

Sources are standard references quoted from memory in this session (the sandbox could not check them online): Uman, *The Lightning Discharge*; Rakov and Uman, *Lightning: Physics and Effects*; Prentice and Mackerras 1977 (IC:CG by latitude); Price and Rind 1992 (flash rate against cloud-top height); Zipser and Lutz 1994; Deierling and Petersen 2008; Romps et al. 2014 (CAPE times precipitation); Few 1970 (thunder acoustics); ISO 9613-1 (air absorption of sound); Minnaert, *Light and Colour in the Open Air*. Numbers are rounded, none is a measurement made by this project, and each one marked "check" should be verified before it is quoted outside this repo.

## Built (0.9.7)
The fixes were built in `js/phenomena/lightning.js` and `js/audio.js`: see `04 built.md` for what was built, the final constants, old against new numbers, the changes from this research (cell-local light ratio, cap 15, `lightning-distant` at 14 km) and what is not done.
