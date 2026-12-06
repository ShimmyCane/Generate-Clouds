# Generate Clouds — convo v0.16 (2026-12-02)

## Request
The project owner shared three cloud photographs and asked for help naming them and putting them into the weather model.

## Identification
See `research/06 cloud identification - three photographs.md`. In short: (1) stratocumulus stratiformis opacus with undulatus, (2) altocumulus stratiformis perlucidus in rows, (3) altocumulus stratiformis perlucidus with floccus.

## Built (0.8.0)
- Cloud forms in `js/skymodel.js`: stratocumulus (undulatus, perlucidus, opacus) and altocumulus (undulatus, perlucidus, opacus, floccus), named in the reading panel with the reason.
- Rows across the wind in `js/shader.js` (`uRow`, stretch in `uL0w.z` / `uL1w.z`).
- Altostratus now needs humid air, thickening high cloud or steady rain; dry mostly-covered mid layers stay altocumulus.
- Four atlas samples: Stratocumulus in rows (dusk), Altocumulus perlucidus, Altocumulus in rows, Altocumulus floccus.

## Open questions for the project owner
1. Are the genus calls right (especially photo 2: altocumulus or stratocumulus)? That changes the cell size.
2. Should the Adjust panel get a hand-set form (rows on or off)?
3. Not drawn: radiatus, castellanus, lenticularis, virga.

## Checked (headless, made-up replies)
Altocumulus perlucidus, rows and floccus render as small clumps with blue gaps, close to the photographs (clump size cut from 0.7 to 0.2 km). Known gap: the dusk stratocumulus sheet still leaves a clear patch overhead even at full cover and with rows off; this was already so before 0.8.0 and is not yet fixed. Also fixed: `#atlas=` links now accept ids with a hyphen.

## Round 2 (2026-12-03): four more photographs
Identified in `research/06` (round 2). Built: cumulus humilis / mediocris with streets (pattern stretched along the wind; negative stretch in `uL0w.z`), tighter undulatus rows by shear, samples "Cumulus in streets" and "Ripples from above at sunset". Rendered and checked headless. Not built: flat-based upper sheet, taller bumps on packed decks. Open: which of the photographed forms the owner likes most, to tune first.

## Built after round 2
Sharp lower edge for full mid sheets and altostratus; heaps growing out of stratocumulus when CAPE is 150 or more; sample "Lumpy deck from above". Checked with one headless render. PR #3 merged on the owner's "Build it and merge".

## Round 3 (2026-12-03/04): rainbows
Owner sent rainbow and shower-cloud photographs and asked for a `research/rainbow/` folder, the parameters understood, and the approach augmented because a rainbow's value is its rarity. Built: research folder (six notes); rainbow in the rain veil only where the drawn cloud lets sunlight reach the rain (traced toward the sun), primary and secondary bows, Alexander's dark band, drop-size vividness from the weather code; a checklist line in the reading panel (rain, sun under 42°, broken cloud, drop size, and the gap that the data cannot see); camera option `toward: 'away'`; atlas sample "Showers and a rainbow". Not built: crepuscular rays, iridescence, above-cloud bow with glory, fogbow, supernumerary arcs (see `research/rainbow/05`). Open: tune how often a bow appears in real data once checked on a device.

## Round 4 (2026-12-04): rain, snow and the rainbow geometry
Owner: spend effort on rain and snow, run simulations, and note a bow needs sun, rain and camera at the right angle. Done: Mie-scattering simulation of rainbows by drop size (`research/rainbow/06 simulations.md`), embedded as `js/bowdata.js` (replaces the hand-fitted colours; adds the halo inside the bow and the dark band between the bows from the same numbers); drop-size and flake-size simulations (`research/rain/`). Findings: old rain was too thin above 1 mm/h (5× at 16 mm/h), old snow 7 to 9× too thin and slanted like rain (10× too upright). Fixed: extinction from fits, slant from wind ÷ fall speed, snow flakes slant near the lens. Bow geometry check: the bow is centred on the point opposite the sun as seen from the camera, 42° radius, so it needs the sun low behind the camera, rain in front, and light reaching the rain. Open: sound, wet ground, convective drop mix, how often a bow shows in live data.

## Round 5 (2026-12-04): wind in gusts
Owner: think about how wind really works: it comes in gusts, blows a little, and the rain comes in with it; do more research and save under `research/rain`. Done: `research/rain/04 wind and gusts.md` (boundary-layer turbulence, gust factor, time scales, direction swing, a spectral simulation, curtain-sway result); model `gust` values; shader rain slant that surges, lulls and swings, with near-lens streaks flicking. Rendered headless (nimbostratus sample, three frames, no shader errors). Version 0.8.3. Not built: squalls and gust fronts (Made-up), blowing snow, spray, wind sound.

## Round 6 (2026-12-04): check the rules against the physics
Owner: the page uses rules in place of physics; review, change, test, show, repeat without being asked. First cycle: measured the gust field in the shader against the wind simulation. Found amplitude 28% low and light-wind time scale half too short; fixed (0.8.4) and re-measured to within a few percent; re-rendered with no shader errors. Next candidates to measure the same way: cloud lighting against a single-scattering calculation, the air model in `sun.js` against a reference, rain brightness in sunlight.

## Round 7 (second cycle: the air)
Jimmy said the sim does not need to be exact; a rule is fine. So: one check, one simple fix.
- Measured the sky's single-scattering sum against a fine reference (within 5–8%, left) and its second-order fill against a Monte Carlo of the whole air. The fill was too strong near the horizon and the wrong colour.
- Replaced the fixed tint and 0.28 with a per-colour table by sun height (0.8.5). Note: `research/air/01 second-order light.md`.

## Round 8 (third cycle: sunlight on rain)
Compared the rain veil's sunlit brightness with Mie phase sums. The old rule was too dim near the sun and far too bright side-on, and ignored cloud shadow. Replaced with a fitted forward lobe gated by the sun's reach (0.8.6). Note: `research/rain/05 sunlight on rain.md`.

## Round 9 (bows are rarely whole)
Jimmy: rainbows are rarely complete, some doubles, often from fine mist. Mist bows were already in (pale, broad). Added azimuth gaps so the arc is usually a fragment (0.8.7). Note appended to the last file in `research/rainbow/`.

## Round 10 (bows with different suns, and the sun in front)
Jimmy: the sample looked like a clear day; real bows vary, high or low depending on the sun, sun behind or in front. Added `sun: 'elN'` to presets and four scenes (bow at 14°, tall at 6°, low at 34°, shower lit from behind). Chose a cloud arrangement with dark rain behind the bow (0.8.8). Note in `research/rainbow/06 simulations.md`.

## Round 11 (cloud lighting: measured, rule kept)
Slab Monte Carlo shows the page's multiple-scattering stand-in is backwards (near zero at the lit surface, bright inside). Two replacements were rendered; both lost the dark bases and structure in some clouds, so the old rule stays. Note: `research/clouds/01 light inside clouds.md`, with what a proper fix needs (a downward light march).

## Round 12 (a bow from a hilltop)
Added `rainbow-hill` (0.8.9): the ring keeps curving below the horizon, patchy where rain is thin near the camera. Full circle and glory from an aeroplane are still not drawn.

## Round 13 (atlas samples drawn at Wailea, Maui)
Jimmy asked for the Atlas sample ground to be a tropical Hawaii map or satellite picture, Wailea. All atlas samples now move the place to Wailea (`GC.ATLAS_PLACE`, 20.689 N, 156.441 W) and load that place's real terrain and OpenStreetMap ground colours (0.9.0). Pressing Generate this sky afterwards reads the weather for Wailea, not the place that was open before. Not verified: the sandbox cannot reach the elevation or map tile services, so the real ground was not seen; the offline fallback is a flat dark ground. Cloud layouts are seeded by place, so the bow scenes were re-checked and the main one changed to a 10° sun (a fragment of bow, by design). Todo: confirm on a real device.

## Round 14 (the bow follows the rain and fades)
Jimmy: gaps should differ with time, follow actual rain density, depend on drop size, and fade in and out over minutes or stay dim. Removed the fixed gap mask; the bow now scales with the rain's thickness along each ray; added a slow rise and fall with drop size, or a steady dim kind (0.9.1). Note in `research/rainbow/06 simulations.md`.

## Round 15 (phenomena as separate files, 0.9.2)
Jimmy: give each weather phenomenon its own JS file, triggered on its own, and do the same with other scripts where it helps. Built a registry (`js/phenomena.js`): each effect in `js/phenomena/<name>.js` declares its uniforms, shader pieces for four hook points (`funcs`, `veil`, `sky`, `post`), a per-hour rule, a per-frame rule, reading lines and Atlas scenes. The core files now only have the hook points. The rainbow was moved first as the reference (`js/phenomena/rainbow.js`): the bow uniforms are identical to before and the picture differs only in the clock-driven rain streaks. Research for crepuscular rays, twilight, moon, fog and lightning was done by parallel agents (`research/<name>/`); building follows in that order.
Other scripts that could be split the same way: the reading panel lines (they all live in `skymodel.js`), the sample scenes (`presets.js`), and `app.js` (playback, timeline, camera modes).

## Round 16 (crepuscular rays, 0.9.3)
Built crepuscular rays as the second phenomenon file (`js/phenomena/crepuscular.js`). A short march under the low cloud base: each step asks whether sunlight reaches that bit of haze through the clouds drawn there, and the haze scatters it toward the eye with a strong forward lobe. So shafts glow toward the sun, are about 1/400 as bright away from it (the anticrepuscular bands are nearly invisible, as in life), and fade in thick smoke because the pass has its own extinction. One new shader hook point (`under`, with `//@PH_UNDER`) and two new `ctx` fields (`hz`, `lowBase`) were added to the core. Four Atlas scenes. The brightness gain (3.0) and the shadow floor (0.08) were tuned by eye in headless renders; the research's single-scattering gain overshot. Not verified on a real device: the sandbox renders slowly and without a GPU. Details in `research/crepuscular-rays/04 built.md`.

## Round 17 (twilight colours, 0.9.4)
Built the twilight corrections. Unlike the rainbow this changes the shared air model: the sun direction used for the sun-ray path and the Earth's shadow is lifted by refraction (`Atmo.sunR`, uniform `uSunR`; 0.5 degrees at the horizon, none from +8), the shadow edge is narrow (the sun disc's penumbra, not a 12 km ramp), and the second-order fill table is refitted below +8 degrees (it was far too bright inside the shadow). The numbers in `js/sun.js` and `js/shader.js` match; a node run of the page's own `Atmo.sky` against the Monte Carlo shows the error at sun -4.5 falling from 0.34 to 0.13. New file `js/phenomena/twilight.js`: reading lines (Earth's shadow height, Belt of Venus, lit limits by cloud height, the "What this is not" note) and four Atlas scenes. Renders show the shadow band and pink belt; daytime cumulus is unchanged, dusk glows more orange with mid cloud lit less. Per-cloud sun colour (step B) was not built. Details in `research/twilight/04 built.md`; device checks in `todo.md`.

## Round 18 (the Moon and moonlight, 0.9.5)
Built the Moon as the fourth phenomenon. The ephemeris is its own file (`js/moon.js`: a 27-term lunar series, about 2 arcminutes; phase, tilt, distance, brightness, rise and set); everything drawn is `js/phenomena/moon.js` (the disc shaded as a sphere lit by the true Sun so the phase and the crescent's tilt come out right, rough dark plains, earthshine, a 22 degree halo in thin ice cloud, star dimming, reading lines, four scenes). The core change is small and commented: `sky()` became `skyL()` for any light, the Moon lights the sky when the Sun is below -5 degrees (the Sun's call is skipped below -8), and clouds, ground and water are lit from a key-light direction that equals the Sun by day (day pictures unchanged). Moonlight uses a display gain of 150, stated in the code and the reading panel as a fitted look, not physics. Moon scenes search the next 30 days for the wanted phase, so they depend on the real date. Tried and changed: gain 300 (clouds lit like day), a disc mixed over the sky (black unlit side), a halo without dimmed glare (bright disc, hard edge). Notes: `research/moon/05 built.md`.

## Round 19 (fog, mist and burn-off, 0.9.6)
Built fog as the fifth phenomenon, `js/phenomena/fog.js`: one analytic layer with a flat top, no marching. Terrain peaks stand clear of it and valleys fill, because the ray already stops at the ground; from above it is a white sea whose brightness follows its depth over the ground it meets; from inside the sun is a pale disc in a forward glow. The model is data first (fog codes, visibility, humid mist), then the research's fitted rule (spread, wind, cloud, hours since sunset, cold-pool relief, advection over water), then a burn-off from the sun's energy since sunrise (applied to radiation fog only; reported and sea fog are left to the data and the wind). Shared edits are small: local floor and relief in `js/terrain.js`, `Sun.find('rise+N')`, preset `place`, a rebuild when the height map arrives, an optional `blend` hook so the layer glides between hours, and the old code-45 stratus deck and haze 18 are gone. Tried and changed: the research's light constants (top darker than the sky, tan), the ray's own optical depth for the top's brightness (dark at grazing views), the San Francisco camera facing inland. Cumulus and stratus renders are bit-identical to before. Notes: `research/fog/04 built.md`; device checks in `todo.md`.

## Round 20 (lightning and thunder, 0.9.7)
Built the fixes from `research/lightning/` as the sixth phenomenon, `js/phenomena/lightning.js`, and rewrote the thunder in `js/audio.js`. Flashes are now a Poisson process on wall-clock time (not 1.2 percent per frame: 6 to 35 a minute depending on the device), with the rate from CAPE x rain x hail (0.4 to 40 a minute), a latitude share of flashes that reach the ground (16 percent at the atlas place, the rest are inside the cloud and light it), strokes 60 ms apart and a light curve integrated over each frame so a flash lasts 0.13 to 0.27 s at any frame rate. The light on cloud and rain is a ratio to their own ambient light (nothing at noon, a strong flicker at dusk, a lit cloud at night). The bolt is a branching 3-D channel made by midpoint displacement (tortuosity 1.28), 46 points in a uniform array, going on into the cloud as a dim line. Thunder arrives after distance over the speed of sound with no cap (29 s at 10 km, 87 s at 30 km), falls as 1/r with air absorption and is not played beyond 24 km (the status line says "too far to hear"), the filter follows the path, a crack comes under 4 km, and the rumble's envelope comes from the same channel. `GC.flash({type, km, az, seed, t, hold})` freezes a flash for screenshots, and `GC.debug().flash` shows its state. Four scenes: `lightning-distant` (14 km, not the researched 30: the cloud layout has nothing at 30 km), `lightning-near`, `lightning-sheet`, `lightning-anvil`. Tried and changed: the research's observer-distance light ratio (now the light on the cloud near the channel), cap 30 (flat grey night, now 15), roughness 0.05 (tortuosity 1.54, now 0.035), a neon-tube bolt and a hard-edged glare disc. With no flash, cumulonimbus, cumulus and rainbow-high are bit-identical to before. Notes: `research/lightning/04 built.md`; device checks (sound, iPad frame time of the bolt loop) in `todo.md`.


## Round 21 (review of the 12 test renders, 0.9.8)
Jimmy asked for two headless renders of each phenomenon, then for a critique, improvements and the fixes. Looking at all twelve found: the UI chips were still in every frame (the harness hid the wrong elements); `rainbow-high` and `shower-sunward` showed no bow; `crepuscular-afternoon` was a blown-out sun; `fog-inside-sun` showed no fog; the moon halo's inside read as a hard grey disc. Jimmy then said the rain still did not look real and asked for a few seconds of comparison frames.
Fixes: (1) rainbow: the bow's top was missing because the "does sunlight reach the rain" factor is near zero with the sun 6 degrees up (its beam crosses ~10 km of the low layer); it now has a floor, `0.5 + 0.5 pow(reach, 0.4)`; the arc top is still faint in some layouts. (2) `fog-inside-sun`: on the made-up terrain the camera stood on a rise above a 90 m layer, so it was above the fog; the layer is 180 m. (3) crepuscular afternoon: sun 16 degrees, more low cloud. (4) shower-sunward: `cam.turn` (new) swings the view 40 degrees off the sun. (5) moon: the halo's inside dimming 0.5 to 0.2; the full Moon framed at 20 degrees. (6) rain: `nearDrops` drew a screen-space lattice of identical lines (dots in motion); now four depth layers, jittered, per-column phase, never narrower than a pixel.
Lesson: a scene that "should" show an effect has to be looked at, not trusted; and a test harness patch must set every copy of a value (`wx.next.low` as well as `wx.low`), or the test silently changes nothing.
