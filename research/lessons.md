# Lessons learned: checking hand-made rules against physics

The model draws a sky with many rules written by hand. From 0.8.4 to 0.9.1 each cycle took one rule, measured it against physics or a simulation, fixed it, looked at it, and wrote it down. What worked, and what did not.

## The loop
1. Pick one rule. 2. Write a small script outside the repo (Monte Carlo, Mie sums, a port of the shader function) and compare. 3. Fit the simplest replacement that matches: a short table or formula. 4. Render in the headless browser and look. 5. Write the numbers, the change and what was not done under `research/`, add a round to the convo file, bump the version, commit, push.

## What the measurements found
| Rule | Finding | Outcome |
|---|---|---|
| Gust field (0.8.4) | 28% too weak, too fast | fixed (amplitude, time scale) |
| Sky second-order light (0.8.5) | too bright 1.5–5× near the horizon, wrong colour | replaced by a table by sun height |
| Sunlight on rain (0.8.6) | 2× too dim near the sun, 10–30× too bright sideways, ignored cloud shade | replaced by a Mie-fitted lobe |
| Light inside clouds (0.8.8) | rule is backwards in kind | two replacements looked worse, old rule kept, note says what a fix needs |
| Single scattering in the air | within 5–8% | left alone |

## Lessons
- **Measure before trusting.** Tuned-by-eye numbers were off by a third to an order of magnitude, invisible by looking.
- **Good enough is the goal.** The page does not need to be exact: one reference run, a simple fitted rule, then stop. Dropping a long run once there was enough data saved time.
- **Looking is part of the test.** A physically better rule can make the picture worse (cloud light flattened every cloud). Look at several scene types, not one, and keep the old rule when the new one loses structure. Writing down "tried, kept the old one, here is why" is a result.
- **Your observations beat my reading of the physics.** Rare whole bows, mist bows, the sun in front, the clear-sky look of the sample: each was right and each changed the build.
- **Make the model follow its inputs.** A fixed mask or fixed number looks fake; tying a feature to the quantity it really depends on (rain on the ray, time, drop size) gave variety for free.
- **Seeds hide coupling.** Anything seeded by place or day changes when the place changes; re-check all samples.
- **Small process slips to avoid:** a shell redirect with spaces in a filename silently dropped a note (check `git status` before committing); a render timeout cut off the last frame (give batches longer timeouts); drive the page through its controls when taking timed shots; stop a long background job once the answer is clear.
- **Keep test scripts out of the repo** (they live in the session scratchpad). The notes keep the method and the numbers, not the scripts.

## Crepuscular rays (0.9.3)
- **Worked:** the march under the cloud base with a sun-shadow lookup gave the bell in haze thickness and the sun-direction dependence for free; the phenomenon fits in one file plus one new hook point (`under`) and two ctx fields.
- **Did not work as researched:** the gain (0.35) and fill (0.15) from the single-scattering reference gave only a glow; they had to be retuned by eye (3.0 and 0.08) and the sun fall-off made faster. The research's scattered-cumulus scene gives no shafts: gaps must be broad and the deck deep. The scene needed a stratocumulus layout, which the research had not said.
- **Lesson:** the reference compares haze light with clear sky, but the picture is judged against cloud and glare; tune gains by looking. A render check of a scene with no visible effect is a result: the anticrepuscular and smoke scenes are weak examples and say so.
- **Process:** a hide-the-panels selector that does not match leaves the HUD in the baseline images and makes a regression diff meaningless; retake the baseline with the same script. A single quote inside a GLSL string in a JS array broke the file.

## Twilight colours (0.9.4)
- **Worked:** the Monte Carlo found real faults (shadow floor 3-5x too bright, wrong colour, clouds lit about 1 degree too early) and three small edits fixed them: a lifted sun for shadow and path, a narrow penumbra-width edge, a refitted fill table. The error at -4.5 degrees fell from 0.34 to 0.13 (mean |log10|). The Earth's shadow and the Belt of Venus now show in the render, with no new shader code.
- **Process:** a node port check that runs `js/sun.js` itself against the Monte Carlo rows is cheap and proves the page's own function, not a copy, improved. Fill-table error that was hidden by a wide shadow ramp appeared once the edge was narrowed: change them together and refit.
- **Not done:** per-cloud sun colour (step B). Daytime scenes stay identical (cumulus bit-exact), which is the right test for a change to a shared air model.

## The Moon and moonlight (0.9.5)
- **Worked:** the tested ephemeris module went in unchanged (eclipse separations 1.1 to 1.4 arcmin from the page's own file); shading a sphere with the true Sun direction gives the phase and tilt with no angle code; blending the Sun's and the Moon's light sets with the Sun's factor at exactly 1 left day pictures bit-exact; making `sky()` a light-argument function kept the core edit small.
- **Did not work as researched:** the proposed gain 300 (arithmetic, not looks) lit clouds like daylight; 150 is a compromise because one gain cannot serve a sky floor that is 460 times too bright and cloud light on the Moon's own scale. The disc mixed over the sky left a black unlit side (air in front still scatters light: add, do not replace). A halo that only adds a ring reads as a bright disc: the interior glare has to be dimmed. At night exposure (110) a physical disc is a white blot: hold it at a fixed value after exposure.
- **Process:** a preset that searches dates must start from today, not from the previous preset's date (a 24-hour timeline moves the page's date). The 24-hour slider needs the span setting at 24 h before times above 60 s mean anything. A Moon out of the field of view looks like a bug: aim the camera at its height. Hide the HUD too when comparing renders.
- **Not done:** separate sky gain, Sun halo, corona, a crater map.

## Fog (0.9.6)
- **Worked:** a flat-topped analytic layer needs no terrain code in the shader: the ray already stops at the ground, so peaks stand clear and valleys fill by themselves, and the edges thin because the depth is `top - ground`. The research rule reproduced its own table in node using the page's `sun.js` (spread, wind, cloud, hours since sunset, burn-off hours within 0.3 h). Daytime pictures stayed bit-identical (cumulus, stratus).
- **Did not work as researched:** the light constants gave a tan layer darker than the sky (raised by eye, sun colour half washed out); brightness from the ray's optical depth darkened grazing views (it must be the fog's depth over the ground the ray ends on); a camera looking inland was a poor sea-fog scene.
- **Design:** data-reported fog gets no burn-off and sea fog none (the wind feeds it); only the rule's radiation fog and a scene's forced fog are cleared, and the spread input is corrected after sunrise so the burn-off is not counted twice. A fog scene must work offline: `ov.fog` forces beta and depth, the floor comes from whatever ground there is.
- **Process:** the sky is built before the ground arrives, so a phenomenon that reads the ground needs a rebuild when the height map lands. A test that mocks the elevation reply is needed to see a valley. Hide the page header and gear in headless shots or the baseline diff is meaningless. A string replace in a GLSL block silently dropped a line (the shader failed to compile: check the console after each edit).
- **Not done:** steam fog, fogbow, ice fog, peak shadows on the fog, night exposure with fog, the live-forecast path.

## Lightning and thunder (0.9.7)
- **Worked:** the research's rules went in nearly as written and the node checks reproduce them with the page's own files (rate table, IC:CG by latitude, the same light integral at 10 to 120 fps, thunder delay, level and filter). Integrating the light curve over each frame makes a flash last 0.13 to 0.27 s at any frame rate. One channel tree feeds both picture (46 points in a uniform array) and sound (segment envelope), so they agree. Making the light a ratio to the cloud's own light gave day, dusk and night for free (nothing at noon, a strong flicker at dusk, a lit cloud at night). With no flash, `cumulonimbus`, `cumulus` and `rainbow-high` are bit-identical to the baseline.
- **Did not work as researched:** the glow ratio used the observer's distance (100 lux / r^2); the brightness of a lit cloud does not depend on how far you stand, so the ratio now uses the light on the cloud near the channel. The cap of 30 turned a night storm into one flat grey wash (15 keeps structure). The research's roughness c = 0.05 gave tortuosity 1.54, not 1.27 (0.035 fits). The first bolt was a neon tube: gain 14 plus a wide glare saturated 5 px; gain 5, a narrower glare and a dim continuation into the cloud read as a channel. A glare term wider than the early-out cone showed up as a hard-edged white disc on the first render.
- **Design:** the old `bolt()` went out of `shader.js` into the phenomenon's own functions (the `under` hook); the cloud march needed one forward-declared function (`flashGlow`) because GLSL wants a declaration before use and the cloud march comes before the `funcs` slot. Uniform arrays needed a few lines in the registry (`'vec4[N]'`).
- **Process:** the cloud field does not know where the storm cell is, so a scene must find a layout that has cloud there (a flash at 30 km lit a patch; the mass was at 10 to 15 km). Pause the time lapse and zero the clock before taking baseline and new pictures or the rain moves. A held flash (`GC.flash(... hold: true)`) is what makes a sharp screenshot possible. Check the scene that would show the effect against one with no flash (a diff image) before judging a faint glow.
- **Not done:** light on the ground, moonlit ambient, cloud-aware placement, positive flashes, sprites; sound not heard on a device.


## Review of the first test renders (0.9.8)
- **Look at every render before saying it is fine.** Of twelve first renders, five failed to show their effect (no bow, no fog, blown-out sun, a hard grey halo disc, UI chips in the frame). Four of those were scene or camera choices, not model errors.
- **A weak term hides in a product.** The bow's top vanished because one factor in a product (`reach`, sunlight reaching the rain) was near zero at a low sun. Remove one term at a time in a throwaway render to find which one limits; then give it a floor, not a new rule.
- **Patch tests must change every copy.** `wx.low` is copied into `wx.next.low`; patching one left the sky unchanged and three renders proved nothing.
- **Judge motion with frames over time.** The rain looked fine in a still and was a dotted lattice in motion. Eight live frames 0.7 s apart showed it at once.
- **Screen-space overlays need a minimum width of about a pixel**, with the light scaled down to match, or thin lines break into dots at the reduced resolution used in motion.

## Lightning round 2 (0.9.9)
- Ground strikes are rare (about 16% at the Atlas place); most flashes are in-cloud, crawlers and cloud-to-air. Shares of crawler and air are guesses.
- Each flash has an east/north/up position (`GC.Lightning.info().where`); thunder delay = nearest 3-D distance / speed of sound.
- Screen shake follows the thunder envelope (0.9 deg at 0.2 km, 0 beyond 5 km); setting "Shake on thunder", off for reduced motion.
- Seen in renders: crawler branches are too faint, lines too hard-white. Shake and stereo thunder not yet checked on a real GPU/speakers.

## Studio notes round (0.9.10)
- Panels and the bottom bar now minimise together after 10 s; the time lapse starts after the first sharp picture and 2 s without a touch.
- Made-up land (no height data) now follows the Earth picture's land, so no square shows from above.
- Shoreline: wet sand, a swash that runs up and back, lacy foam edge, only on low sand. Checked offline only (coarse Earth picture); needs a look with real height data.
- Rain leans to the side the wind blows toward as seen from the view (`uLean`); drop speeds vary per column; heavy rain thins the low cloud and shrinks the rain cells through the hour (a fitted rule).
- Video: time-lapse WebM at up to 4K, frames drawn in tiles then recorded at 24 fps (Save pictures panel). Tested at 320x180 only.

## Squares and true ground (0.9.10)
- Cause of the squares: the regional cloud grids (5x5, 9x9) and the height maps faded by the square distance and were read with plain bilinear. Now the fades are radial and the cloud grids are read with smooth corners (`regTex`).
- Without height data the made-up land keeps the real coast from the Earth picture (sea where it is water), on the CPU, so the camera floor and the shader agree. With data the ground is exact.
- Windy places: broken fair-weather low cloud is thinned (up to 55% at 22 m/s), but never in rain, storm or overcast, and not when set by hand. A fitted rule.
- Not checked: the cloud squares with live regional data (the test is offline); a desert place.

## Cloud kinds across the view (0.9.10)
- The kind of cloud now changes across the region: high cover (from the weather data near the place, a slow imagined pattern elsewhere) gives thin, soft, layered cloud; broken cover gives heaped cloud with sharper edges (`fm` in `cloudD`).
- Checked offline at an open-ocean place (30N 140W) at 10 m, 3 km, 12 km: sea only, and more cloud in view with height. Not checked with live regional data.

## Cloud development and the video timing (0.9.11)
- **Confirmed by measurement, not by eye.** The time lapse drifted each layer with its wind and changed its shape only by one slow noise slide (`uEvolve = simT / 900 × 0.55`): the same rate for every cloud, and 0.04 of a lump in a minute. A cumulus and a stratus sheet changed at the same slow rate. The export stamped each frame when it arrived, so a 1-second, 24-frame request gave a 20.6 s file (frames 0.8 to 1.0 s apart in a player).
- **Worked:** a rate tied to the air, not to the clock. Convective churn from CAPE (0.2 × √(2 × CAPE), floor 1.5 m/s, checked against the sample values: 4 to 6 minute turnover for cumulus, about 6 minutes for a storm cell) and layered churn from shear (stratocumulus about 46 minutes, stratus about 2½ hours) give the right contrast with no per-type tuning. A clock that is the integral of the churn joins hours without a jump. The export rewrite (`js/video.js`) gives 24 frames at exactly 42 ms with `r_frame_rate` 24/1, decoding cleanly.
- **Did not work as first written:** the churn block sat above the line that defined `shear`, so the sheets and the mid layer came out NaN. The headless check of every atlas sample (`GC.state.model.at`, reading lines) caught it at once; a NaN in a rate is silent in the picture. Another mistake: 0.3 × √(2 × CAPE) gave 7 m/s for weak fair-weather cumulus (CAPE 300); 0.2 gives 5 m/s, and it is still a fit, not a measurement.
- **Process:** a background Playwright job that waits on a download can look like a hang, since software GL takes seconds a frame; poll the status line instead. A copy of the test script that still pointed at the baseline folder silently tested the old build: check the folder path in a copied script before reading its numbers. Keep a `git archive HEAD` copy for the "before" run.
- **Not done:** cell birth and death inside an hour, growth of tops from surface heating, real-device frame cost of the two extra noise calls per march step, and any check against a simulation or a photograph of a developing cumulus.

## Aerosol sunsets (0.9.12)
- **Worked:** the page loads and the reading lines show without new shader code; the sun-height and camera checks caught faults in the test scenes (a camera set to the sun did not apply, so frames looked like midday). Measurement against a reference (node, the page's own `sun.js`) gave the real finding: the aerosol is grey and about 4 to 7 percent of its stated optical depth.
- **Did not work:** a 20x aerosol prototype gave a strong colour but a near-black horizon. The reference photographs could not be downloaded (rate limits), so the look was not checked against real skies.
- **Process:** a reading line that always shows a tick is wrong when the sun is below the horizon; check each claim against the sun height. Test scenes need the camera and sun confirmed in the frame before comparing.
- **Not done:** the physical fix, a reference photograph check, geography-driven cloud (ocean, valley, mountain), and the check-needed simplifications.

## Windy dusk and the red ozone number (0.9.15)
- **Worked:** comparing the render with a photograph by sampling the same patches of sky. A full-spectrum calculation of about 40 lines named the fault (one wavelength standing for the screen's red), and green/blue agreeing exactly showed that only one number was wrong. Fitting it took minutes. The twilight round's own reference had used the page's three numbers, so it could not see this: check a reference does not share the thing under test.
- **Did not work as first written:** fractus on top of cloud streets (a 3× stretch) smeared the heaps into long streaks, and a warp of 0.55 of a cell folded close clouds into swirls. Streets are off for torn heaps and the warp is 0.3. Render several layouts (`ov.shuffle`), including clouds near overhead.
- **Process:** a `//` comment put in the middle of a one-line `if` block commented out its closing brace; run a syntax check after scripted edits.
- **Not done:** refit of `Atmo.ms`, a device frame-time check, a real windy-day forecast.

## Show first, fetch when quiet (0.9.16)
- **Fault:** nothing appeared until the forecast, the sea and two grids had all answered. With a mock service at 4 s a reply that was 20 s.
- **Fault:** "now" was read on the UTC clock, so Los Angeles at 1 pm drew 9 pm: night. Check the hour shown against the place's own clock.
- **Fault:** a failed fetch drew a made-up cumulus sky for a place the city list said was clear. A fallback must not invent the thing the page is about.
- **Testing:** in software rendering one frame can take seconds, so "wait 2.5 s then read" reads much later. Log times inside the page (wrap `fetch`, watch the pill) to check the order of events.

## Night sky page: it froze (0.10.1)
- **Fault:** the night page built the whole cloud shader, though it draws no cloud. The first frame with it held the page still (8 s in software rendering; on a computer long enough to look dead). It passed every check, because they waited for the picture and then looked at it.
- **Worked:** a page that needs less builds less. Measure how long the page is held (`PerformanceObserver`, long tasks), not only what it ends up showing.

## Night sky page (0.10.0)
- **Did not work:** a separate renderer for the night page. It was quicker to write and looked like a different app; the owner expected the cloud engine. A new view of the sky starts from the engine.
- **Worked:** feeding the engine rather than copying it: a camera override, one star picture in sky coordinates, a `hideSun` switch. Rendering sample skies before and after, pixel by pixel, showed the cloud page unchanged.
- **Fault:** stars stored as linear brightness in 8 bits were all white or all invisible under a night exposure of 110. Store the square root and divide the exposure out.
- **Fault:** a button with `id="figures"` took the cloud page's full-screen `#figures` style and covered the whole bar. Sharing a style sheet shares its id names.
- **Worked:** testing the compass and tilt code with sensor readings made from known true directions, for every screen turn and both meanings the iPhone heading might have. It found two faults that looked fine on screen: the compass trusted only when the phone lay flat (never, while pointing at the sky), and the wrong reference taken on a first reading in landscape.
- **Not known:** what a real iPhone reports when the screen faces down. The code takes the reading that agrees with what it already knows; only a real phone can settle it.
- **Testing:** headless Chromium says "denied" to the motion permission unless the context is given accelerometer, gyroscope and magnetometer.
- **Testing:** filtering a log to hide stack traces also hid the list of errors. Read the whole list before calling a run clean.

## Speed and the opening (0.9.17)
- **Found:** about 8 s of a blank page was the shader being built while the page waited; drawing cost was all on the graphics card; every script, including a 600 KB library used for one full-screen triangle, was loaded before the first picture.
- **Worked:** a light shader first, the full one behind it; the sharp pass drawn out of sight in time-sized bands, then dissolved in; our own small WebGL layer; loading parts on first use. Comparing all 57 sample skies pixel by pixel before and after caught any change in the picture.
- **Did not work as first written:** cutting noise detail and the far-distance averaging from the light shader. The clouds came out twice the size, smooth and speckled, so the swap looked like a different sky. A light build may cut lighting and ground detail, but not the cloud shapes.
- **Did not work as first written:** resizing the canvas after drawing it (a black frame), and a sun disc one pixel wide (a square).
- **Testing:** software rendering builds the shader again at its first draw and has no background building, so its times say little about a real card. Background building was tested by faking the extension. Look at the pictures: three of these faults passed every automatic check.
- **Older fault found on the way:** walking downhill left the camera in the air, so dragging turned into looking around.


## iOS app for Sideloadly (2.0.0)
- **Worked:** `swiftc` and `actool` in a 90-line script build an installable `.ipa` with no Xcode project. A temporary launch check in the GitHub job ran the app in the iPhone simulator and printed results and screenshots into the log, the only thing readable from a session that cannot download build files.
- **Fault:** the motion permission delegate written as `async` compiled and would never have been called (found by a reviewing agent from Apple's documentation).
- **Fault:** the drawer and the left and right edges ignored the safe areas; no desktop or headless render showed it until the insets were emulated.
- **Design:** `file://` as in the browser (no local server); the location is answered by the app, so iOS asks once; the newest SDK needs the scene life cycle.
- **Seen once:** one of eight simulator launches lost both the location answer and the share sheet; four logged launches after it passed. A slow runner is the guess, not proven.
- **Not done:** a real iPhone or iPad, Sideloadly itself, the compass, heat, the silent switch.

## Cloud shapes, weather patterns and the Earth view (2.1.0)
- **Worked:** testing one part of the cloud function at a time (no erosion, no warp, short light steps) before changing anything. It named the cause; guessing would have tuned the wrong part.
- **Worked:** one rule for all shapes: each takes over a cloud layer, everything else (light, air, export) is shared.
- **Fault:** a cloud with its base near the ground made the march take tiny steps and stop short of 5 km. A shaped cloud now sets its own least step.
- **Fault:** a drift that varied with latitude, multiplied by the day number, sheared the weather map into stripes. Keep large clocks small, and never let a speed times a long time vary across a picture.
- **Did not work:** storms as thin spiral lines; they read as scratches. A comma needs a filled head, a clear ring around it and bands that follow the spiral.
- **Did not work:** billows drawn as long rows seen face on (they read as stripes). A curl shows only side on, so make the row thin front to back.
- **Agents:** research, the workflow and the testing ran beside the drawing work, each with its own files. Their findings were checked before use.
- **Not done:** a real device, a real graphics card, the primary papers (blocked here), the satellite picture.
- **A new threshold needs the zero case.** The flat outline drew heaps under a sky reported clear; the renders all had cloud, so only a tester asking for none found it.
- **Sample a moving map the same way everywhere.** The pattern's value at the place was read without its drift and put cloud over a clear city.

