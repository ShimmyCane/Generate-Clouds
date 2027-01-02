# Generate Clouds — todo

## Added in 2.5.0: ground colours, town patch, rain from the clouds, wet ground, streaks (checked in software rendering, made-up coast and map)
- [ ] Look at the ground near a real city with map colours on: woods, parks and fields where the map has them, no road lines or lettering. The check used a made-up map in the OpenStreetMap style, not real tiles.
- [ ] A rainstorm at ground level on the phone: do the streaks, the grey curtain and the wet ground read as rain? Watch them move, not only a still.
- [ ] Frame time in rain on the iPad (measured 11% slower with the weather map in a storm's rain, 23% without).
- [ ] Showers seen from a distance: under which clouds do they fall, and is the share right?

## Added in 2.4.0: a surprise on opening (checked in software rendering, offline ground)
- [ ] Open the page ten times on your phone: enough sunrises, sunsets and rainstorms? Any scene that looks wrong at its city?
- [ ] Is night (10%) or fog (8%) too often, or the live-weather share (one in four) too high or low?
- [ ] 🎲 in Place and time, and ⚙️ "When the page opens" → The last place.
## Added in 2.3.0: the weather map (speed measured in software rendering only)
- [ ] Frame time on the iPad and the phone against 2.2.0, still and with the time lapse playing (the map is drawn again each frame then).
- [ ] The map needs a card that can draw into half floats (WebGL 2 with EXT_color_buffer_float or EXT_color_buffer_half_float). Check `GC.Renderer.wmapBakes` climbs above 0 on the iPad; if it stays 0 the page draws as before.
- [ ] Look at a live sky with the cloud grid and the wind over the Earth on: the atlas scenes used for the check have neither.

## Added in 2.1.0: cloud shapes and the view from above (software rendering only)
- [ ] Phone and computer: speed of the Earth view and of the view from 5 to 250 km; does the step from volumetric cloud to the globe (500 to 900 km) look smooth while dragging the height slider?
- [ ] Does the satellite picture load and look right on the globe? (It could not be fetched here.)
- [ ] Your evening wave cloud: a photograph would settle whether the coastal wave should be a bank, a lens or breaking waves, and whether the rule's limits fit.
- [ ] Are the scattered cumulus now real enough? Overhead the undersides are still smooth.
- [ ] Should storms turn and grow while time runs, and follow the real wind?
- [ ] The `.ipa` built by the merge: install it and open the Earth view.

## Added in 2.0.0: the iOS app, to confirm on a real iPhone (tried only in the simulator)
- [ ] Sideloadly installs the `.ipa` from the release with your Apple ID, and it opens.
- [ ] Night page, "Point my phone": no extra motion alert, the sky follows, and a known star or the Moon sits where it should (compass).
- [ ] "Where I am": the location question comes once.
- [ ] Save a picture and a time lapse: the sheet offers Save Image / Save to Files and the file is there.
- [ ] Speed to the sharp picture and heat on your phone; iPad layout in both directions.
- [ ] Thunder with the silent switch on and off; whether the screen dims while you hold it up to the sky.

## Added in 0.10.1: freeze fix and map underfoot (tested in software rendering)

- [ ] Does the night page open without freezing on the computer that froze, and on the phone? Does the cloud page (which still builds the full shader) pause there too?
- [ ] Pointing down: does the map turn and tilt with the phone, and do its streets line up with the real ones?
- [ ] Is 300 m up the right height for the map, and is it dim enough at night?

## Added in 0.10.0: the night-sky page, to confirm on a real phone (tested with made-up sensor readings only)

- [ ] The night page now runs the full sky engine: is it smooth and steady while pointing (no jitter or lag), and does the phone stay cool? ("Light" picture quality in ⚙️ on the cloud page also lightens its star picture.)
- [ ] Are the stars the right brightness, moonlit and moonless?
- [ ] iPhone: the permission question appears on "Point my phone"; the sky follows; a known star or the Moon sits where it should. Try starting with the phone already pointing up, and turning to landscape.
- [ ] Android: the same. Note how far off the compass is before lining it up by dragging.
- [ ] Readable outdoors at night; is the red light dim enough?
- [ ] "City" hides the Milky Way almost entirely; do the three darkness choices match what you see?

## Added in 0.9.17, to confirm on a real device (speed was measured in software rendering only)
- [ ] Time to the first picture and to the full picture, on the phone and on a computer. On Windows the full shader can take much longer to build; watch whether the page stops while it does.
- [ ] The opening: place name, sun, clouds moving in, effects, pause. Are 6 s for the clouds and 30 s of rest right?
- [ ] The jump from the light picture to the full one: is it gentle enough?
- [ ] Turning and walking are smooth; the still picture sharpens and dissolves in without a flash.
- [ ] Older devices without WebGL2, and coming back to the tab after a long time away.

## Checked against the live service on 2026-11-15
- [x] Air quality, place search and the archive service answer with the value names the page uses.
- [ ] The forecast service refused every call from the build sandbox ("Daily API request limit exceeded": the limit is per network address, and the sandbox shares one). So the forecast call, its upper-wind names and the 72-city call are still unconfirmed.

## Added in 0.9.11, to confirm on a real device
- [ ] Save a time lapse and open it in VLC (or any player): the length is frames ÷ fps (8 s at 24 fps gives 8 s, 192 frames), and motion runs at the chosen rate, not one frame a second. Checked headless with ffprobe only.
- [ ] Watch 15 minutes of a cumulus and of a stratus sheet on a device: the cumulus should turn over (about every 4 to 6 minutes), the sheet should stay put. Compare with a photograph if one is at hand; the constants are in `js/skymodel.js` (churn, push) and `research/clouds/02`.
- [ ] Frame time on iPad at Medium quality with the sideways push (two extra noise calls per march step in the low and mid layers) against 0.9.10.
- [ ] Safari and Firefox: the video is made only where the browser has a video encoder; the page says so otherwise.

## To confirm on a real device
- [ ] Live Open-Meteo call returns data (pill says 🛰️ Live data; ⚙️ → Check the data link shows three ✅).
- [ ] The upper-wind values arrive (the Wind line in the reading says "measured near 1.5 km").
- [ ] Speed on iPad at Medium quality; pinch and drag with real fingers.
- [ ] Saving a 4096 panorama on iPad (Files / Photos).
- [ ] Lightning (0.9.7): thunder sound on a phone and an iPad after pressing play (level against distance, the crack under 4 km, the roll, nothing beyond 24 km, the status line); frame time on iPad while a near flash is on (the 47-iteration bolt loop inside the bolt's cone) and on a 10 fps device (flash length); the four `lightning-*` scenes with the time lapse playing; `LINE_GAIN` 5, the 40 and 15 lux and the cap 15 in `js/phenomena/lightning.js` against a photograph if one is at hand.
- [ ] Moon (0.9.5): frame time on iPad at Sun -8 to -5 degrees (two sky calls); moonlight brightness (`GC.Moon.GAIN`, 150) and the halo on a phone screen; the four Moon scenes at the real date.

## Added in 0.2.0, to confirm on a real device
- [ ] The multi-city call for "Skies right now" returns 72 rows (one request, comma-separated coordinates).
- [ ] Sharpening time on iPad when zoomed in; no lost 3-D view.

## Added in 0.3.0, to confirm on a real device
- [ ] Orbit with real fingers: drag around, pinch closer; speed while turning.

## Database link (0.5.0): DONE on 2026-11-18 (table pasted by Jimmy; owner row added by Claude after Jimmy's go-ahead). Kept for reference
(Remaining: sign in on the page once so the notes on the device are sent; then read them.)
(Owner row first or last, either works, but the page shows no rows until it exists. `supabase/000_owner_row.sql` has the ready-to-paste steps; the id you copy is never committed.)
1. Architecture project → SQL Editor: paste `supabase/test_001_gc.sql` → Run. Expect an **error** starting `RESULT: tables=1 rls=1 policies=1 index=1 owner_sees=1 stranger_sees=0 stranger_insert=blocked anon=blocked done_check=blocked` (that error is the pass).
2. Paste `supabase/001_gc_notes.sql` → Run. Expect "Success".
3. Paste `supabase/verify_001_gc.sql` → Run; paste the result back. `owner_rows` of 0 means no sign-in sees data yet.
4. If `owner_rows` is 0: paste `supabase/000_owner_row.sql`. Step A lists the newest accounts (copy yours), step B inserts it (uncomment the line and put the id in), step C should say `owner_rows = 1`. Never commit the id.
5. Open the page → ⚙️ → Studio database → Sign in. Your notes on the device are sent and the status line says how many are in the database.
6. Then ask me to read the notes (`/review-notes-and-update`): archive them as V1, review, update.

## Notes status (2026-11-18)
- Notes 1, 3, 5, 6, 7, 8, 9 of `convo/notes v1.md` are marked done in the database (with Jimmy's go-ahead: "if the items are built, mark done; I will flag it if it's problematic and reopen it via settings"). Notes 2 (stars) and 4 (real ground cover, partly built) stay open.
- 0.6.1 adds the Done / Reopen buttons in the Notes box in the settings panel, so a note can be reopened from the page.

## Round 6 (0.6.0): to confirm on a real device
- [ ] The marine call returns waves and tide (the variable names were confirmed from documentation for waves; the tide name `sea_level_height_msl` was not).
- [ ] The elevation service returns the fine map (4 more calls per place); the 81-place wide weather call works; neither was reachable from the build sandbox, so only mocked replies were tested.
- [ ] The Earth picture looks right from space on the iPad, and the far ground is not too slow.
- [ ] Mark notes done in the database after Jimmy confirms which (see `convo/notes v1.md`).

## Round 8 (2026-11-19, `notes v3.md`, built in 0.7.3, see `convo v0.14.md`)
- [x] Stars smaller, dimmer and twinkling (note 8).
- [x] Loading bar for weather requests (note 9); terrain and map tiles not yet.
- [x] Panels fade after 10 s, back on hover or tap (note 10).
- [ ] Ground square following the camera; continents from space; pinned place losing land (notes 1, 4, 5).
- [ ] Top 100 cities and landmarks as high-resolution ground (note 2): list and source to confirm.
- [ ] Live cloud model for space, with dated fallback and synthetic set (note 3).
- [ ] Alternate weather sources (note 6): research.
- [ ] Profile and speed up the frame rate (note 7).
- [ ] Confirm the "above 5x" removal (notes v2 item 3): database says done, convo v0.13 withdrew it.

## Round 7 (2026-11-18, convo v0.10 answers, built in 0.7.0, see convo v0.11)
- [x] 24-hour time lapse from now, forecast-driven; tide along the bar.
- [x] Waves clip with 15/30/60 s length and a 0.5× / 1× / 2× snapping speed slider.
- [x] Hide-clouds chip in the bottom bar (the Clouds setting already existed).
- [x] Pan, walk, look, orbit, tap a cloud to orbit it, with a label.
- [x] Space clouds from the NASA GIBS picture of the day (cover only).
- [x] Worldwide wind grid (9 x 7, three heights) so the space clouds drift with the local wind (0.7.1, convo v0.12).
- [x] Stars and constellation figures (⚙️, off by default); constellations and ground from convo v0.8 defaults.
- [x] Ground colours from OpenStreetMap tiles near the place.
- [ ] Verify live: forecast, marine tide per hour, elevation, GIBS picture, OSM tiles on a phone (all tested with made-up replies only).
- [ ] Mark notes 1–4 of `notes v2.md` done in the database only after Jimmy confirms.

## Next: stars and ground cover (waiting on `convo v0.8`)
- [ ] Stars and constellations in the night sky (note 2).
- [ ] Real ground cover near the camera (note 4).

## Next round (agreed 2026-11-17)
- [ ] Read the saved notes (`/review-notes-and-update` style, table `gc_notes` in the Architecture project), copy them into `convo/notes v1.md` summarised as the V1 set, review them, and update. Mark notes done only after Jimmy confirms which.
- [ ] `gc_spots`: kept map spots saved to the database (new SQL file `002_gc_spots.sql` with its test and verify; the page sends and merges them the way it does notes).

## Added in 0.4.0, to confirm on a real device
- [ ] The elevation service returns 576 heights (6 calls) and a real coast looks right at a known beach.
- [ ] The 25-point regional call works; the view from Space shows different cover in different parts.
- [ ] Map tiles load from the Pages site; tap-to-pin with a finger.
- [ ] Speed on iPad with terrain and waves; thunder sound after pressing play.

## Next candidates
- [ ] Other cloud forms from above (cloud streets, lenticular, mammatus, wave clouds, roll cloud, cloud holes, valley fog). Stubs in `research/05 cloud forms seen from above - stubs.md`; not designed yet.
- [ ] Finer ground near the camera (a second, closer height grid), rivers and lakes, buildings for a city view.
- [ ] Rain and surf sound; rainbow; wet ground.
- [ ] Storm structure: a rotating updraught, wall cloud and funnel as a drawn sample (made-up, labelled as such); radar as the map of real cells. (waiting on convo v0.1)
- [ ] Rounder cumulus: baked Perlin-Worley 3-D noise.
- [ ] HDR panorama (.hdr) for lighting a render.
- [ ] Flight path / fly-through camera.
- [ ] Whole-day time lapse; frame sequence export.
- [ ] Satellite image as the cloud map.
- [ ] Moon and moonlight; cloud shadows on the ground; terrain.
- [ ] Saved skies as recipes with links.
- [ ] `index_summary.html` (`/summarize-code`).

## Added in 0.9.0, to confirm on a real device
- [ ] Atlas samples now sit at Wailea, Maui: the real terrain and map colours (sea, beach, lava, hills) load under the clouds; the pill and the reading name the place; sample bow scenes still show a bow (the cloud layout depends on the place).

## Added in 0.9.3, to confirm on a real device
- [ ] Crepuscular rays: check the shaft pass cost (12 steps in motion, 24 when still) on an iPad, the jitter grain in bright haze, and the look of the four scenes (`crepuscular-low` is the good one; `anticrepuscular` and `rays-smoke` are faint by design). Sharper shafts may need narrower cloud gaps.

## Added in 0.9.4, to confirm on a real device
- [ ] Twilight colours: the shadow edge is now narrow (0.3 km minimum half-width) and the sun-ray path uses the refraction-lifted sun (`uSunR`). Check on an iPad that the Earth-shadow band and the Belt of Venus (`belt-of-venus`, `twilight-red-undersides`, `afterglow-cirrus`, `purple-light-haze`) look right, that the shadow edge does not band or flicker (float precision in `planetShadow`), and that dusk presets did not get too dark. Per-layer sun colour by each cloud's own sun height (research step B) is not built.

## Added in 0.9.6, to confirm on a real device
- [ ] Fog: check on an iPad the cost of the layer (one quadratic per pixel), the four scenes (`fog-valley-dawn` and `fog-bank-sea` with real elevation data; the sandbox used made-up heights), and the real forecast path: a morning with weather code 45 or a visibility under 1 km should draw fog, a calm clear night with a small dew-point spread in a valley should draw a rule fog that thins over the time lapse. The sandbox could not reach Open-Meteo. Check the exposure of fog at night and in twilight, and that the sky rebuilds once when the height map arrives.

## 0.9.8 (review of the test renders): to confirm
- Rain motion on a real GPU (the streak speed, density of steady rain; headless runs at 2 to 4 frames a second).
- `rainbow-high`: the top of the bow is still faint with some cloud layouts; the sun-reach floor is a fitted look.
- `belt-of-venus` ground is brown on the made-up terrain; moon cloud brightness (one gain for sky and cloud).

## 0.9.9 (lightning round 2): to confirm
- Crawler: make branches visible; soften line colour.
- Check shake feel and stereo thunder on a real device.

## Notes review (open notes from the studio database)
- Done: loading bar 3 px -> 8 px; walking joystick (lower left, only on the ground; shows, no errors; movement by drag not yet checked on a device).
- Not done: panels incl. bottom bar minimise after 10 s; initial-view priority and 2 s deferred build (0.9.16 does the data half: show saved first, fetch when quiet); ground square from above; beach shoreline; rain direction vs wind and rain-cloud dissipation; high-resolution video export (no video export exists yet).

## 0.9.10 (studio notes): to confirm on a device
- Joystick drag, shoreline with real height data, rain lean when turning, rain-cell thinning, 4K video memory use.

## Climate prior (0.9.10, in progress)
- js/climo.js and tools/bake_climate.py are in; js/climo_data.js is an empty placeholder. The bake stalled: the archive resets larger requests from this sandbox (6 places a call, ~40 s a call). Run `python3 tools/bake_climate.py` from a normal network, or change the grid to 10 x 10 degrees with fewer days.
- Check frame time against main when the table is baked (cost should be one decode, nothing per pixel).
- Video: 1080p tested (10 frames in 223 s in software rendering); 4K untested.

## 0.9.15 (windy dusk): to confirm
- [ ] Look at the dusk samples on the iPad: skies after sunset are now blue where they were mauve, and the pink belt is paler. Keep, or go back (`BO` in `js/sun.js` and `js/shader.js`).
- [ ] On a real windy evening, compare "Right now" with the sky: does the gust rule give fractus when the clouds look torn?
- [ ] Frame time on iPad with fractus (two extra noise calls per march step in the low layer, only when gusty).
- [ ] Refit the second-order fill table (`Atmo.ms`) with the new red ozone number.
- [ ] The "Stratocumulus in rows" sample now has only a faint pink strip on the horizon.

## 0.9.16 (show first, fetch when quiet): to confirm on a device
- How long the first picture takes on a real computer. Headless software rendering took 8 to 12 s, mostly drawing; if it is slow on a real GPU too, the next thing to look at is building the shader.
- Whether 4 s of quiet is the right wait.
- City places: the Milky Way is still drawn at the Settings strength (rural by default), though a city would hide it.

## 2.2 (iPad): to confirm on the device
- [ ] Does it still crash? If so, what does ⚙️ say it was doing?
- [ ] Is 10 seconds the right wait before the controls fade?

