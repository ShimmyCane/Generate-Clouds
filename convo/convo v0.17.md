# Generate Clouds — convo v0.17 (2026-12-11)

## Request
The owner played a saved time lapse in VLC: the frame rate was wrong, each frame looked a second long. The clouds also did not seem to develop as they moved: things were not stagnant, clouds change shape over time. Asked: confirm; if true, redesign so the clouds develop according to atmospheric parameters (research first if needed).

## Confirmed
- **Video (true).** The recorder stamped each frame when it arrived. A slow render made frames arrive about a second apart. Headless test on the 0.9.10 build: a 1-second, 24-frame request gave a 20.6 s WebM with frames 0.7 to 1.0 s apart (`r_frame_rate` 1000/1).
- **Development (true).** Each layer drifted with its wind, and its shape changed only by one slow noise slide at one rate for every cloud type (0.04 of a lump a minute, whatever the weather). Clouds moved; they did not develop.

## Built (0.9.11)
- **Video** (`js/video.js`, new): each frame goes to the browser's video encoder at its own timestamp (i / fps), then into a WebM file with the frame duration in its header. No waiting in real time. Verified with ffprobe: 24 frames, `r_frame_rate` 24/1, 1.000 s, decodes cleanly. Where the browser has no video encoder the page says so, rather than falling back to the timing bug.
- **Development** (`js/skymodel.js`, `js/shader.js`, `js/renderer.js`): each layer has a churn rate from its air. Convective low cloud: updraught 0.2 × √(2 × CAPE), 1.5 to 25 m/s. Layered cloud: 0.12 to 0.3 m/s plus 0.03 per m/s of wind change with height. The shape clock is the churn over one lump, accumulated across hours. Slow eddies push the lumps sideways (a domain warp), so the shape turns over as it drifts. The reading panel gets a "Shape" line.
- **Research**: `research/clouds/02 how the shape develops.md` (the question, sources, the rule, the checks, what is not done). Lessons added to `research/lessons.md`.
- Version 0.9.11. Schematic, code map and todo updated.

## Checked (headless, made-up replies, software GL)
- Every atlas sample: the churn and clock values are finite and in the expected range (cumulus 4 min turnover, storm 6 min, stratocumulus 46 min, stratus 147 min). The first build had NaN in the sheets and the mid layer, because a rate read `shear` before it was set. Fixed and rechecked.
- The new build renders without shader errors; the WebM decodes.
- Render comparison at 0, 1 and 15 minutes, old against new. Cumulus: the old 15-minute frame is the first frame drifted by the wind; the new cumulus has reshaped (a large cloud's base and top changed, new heaps on the right). Stratocumulus sheet: the structure holds, with slight change, as it should.
- Video, 5 s at 24 fps, 160 × 90: 120 frames, every gap 41 to 42 ms, keyframes every 2 s (three clusters), decodes cleanly.

## Choices I made (to redirect if you want them different)
1. **0.2 in 0.2 × √(2 × CAPE)** is a fitted fraction of the parcel-theory bound. It gives 5 m/s at CAPE 300 (upper end of the few m/s usually quoted for fair-weather cumulus) and 14 m/s at CAPE 2600 (storm range). Not measured against cloud data.
2. **Stratiform churn** (0.12 to 0.3 m/s) is a guess from turbulence, not a measurement.
3. **Sideways push** (0.05 + 0.035 × speed, in cells) is a visual fit: large enough that shapes change within 15 minutes, small enough that the look stays physical.

## Not done
- Cell birth and death inside an hour; growth of tops from surface heating through the morning; a real-device frame cost check (two extra noise calls per march step); any comparison with a photograph or a simulation of a developing cumulus.

## Round: shared helpers (0.9.12, refactor, no picture change)
- **Request.** Remove duplicated helper code (smoothstep, clamp and lerp, Web Mercator, the terrain sampler, the reading-line helper, day offsets, save-to-file) without changing any picture or behaviour.
- **Done.** `GC.smooth`, `GC.merc` (Web Mercator, 256-pixel tiles), `GC.saveBlob` and `GC.Phenomena.check` added to the shared files (`js/core.js`, `js/phenomena.js`). The copies in fog, crepuscular, moon, audio, skymodel, lightning, map, osm, terrain, weather, renderer, app, rainbow and twilight now point at them. The terrain bilinear sampler is one function with the span as an argument. The weather day maths uses one `daysAgo` helper with named limits (15, 7 for sea, 85). `js/sun.js` line ~78 is left alone (air-model pair with `js/shader.js`). Nothing in `js/sun.js`, `js/shader.js` or `js/world.js` changed.
- **Brief corrections.** `aerosol-sunset.js` does not exist: the four `mk` copies are in crepuscular, fog, rainbow and twilight. The version on disk was 0.9.11, not 0.9.12, so this round is 0.9.12 (index `?v=` strings updated to match).
- **Checks (node).** Old and new arithmetic compared bit for bit on 2.2 million inputs (smoothstep, Mercator forward and inverse, the terrain sampler at both spans, day offsets): zero differences. `node --check` passes on all 16 changed JS files.
- **Checks (headless, below).** Atlas scenes rendered at HEAD and at this round, compared pixel for pixel; a still PNG exported at HEAD and here, compared by hash; terrain height, mask and sea at 400 fixed points, compared between the two trees; the map panel on the plain-grid fallback.
- **Result.** Headless, software GL, made-up replies (open-meteo and OSM blocked), autoplay off. Ten atlas scenes (cumulus, smoke-sunset, fog-valley-dawn, fog-bank-sea, lightning-near, moon-crescent, crepuscular-low, rainbow, twilight-red-undersides, sea) rendered at HEAD and here: all ten PNGs identical, debug state identical apart from the version. No page errors. The saved view PNG (1920 × 1080 still) hashes the same. Terrain height, mask and sea at 400 fixed points: identical. Map panel on the plain-grid fallback: identical.
- **One difference was noise, not code.** The first moon-crescent pair differed in 327 pixels (stars). Two runs of HEAD differ from each other the same way: the renderer sets `uClock` from `performance.now()` so the stars twinkle. With the clock frozen, HEAD and this round are identical.
- **Not verified in a browser:** real OpenStreetMap tiles and the Open-Meteo paths (both hosts blocked here; their arithmetic is checked bit for bit in node), the thunder sound (needs a user gesture), and a phone or iPad.
## Round: aerosol sunsets (0.9.12)
- Asked for the aerosol sunset (pink, red or orange from smoke, dust or haze) and for research. Built research notes in `research/aerosol-sunset/`, a reading-line file `js/phenomena/aerosol-sunset.js` with four low-sun scenes, and the codebase review.
- Findings: the page's aerosol is grey and about 4 to 7 percent of the optical depth its own mapping states. Changing it changes every sky, so the shared air model is unchanged and the fix is left for a decision.
- Prototype (scratch only, not committed): magnitude x20 plus a wavelength shape gave a strong red-orange sunset but a near-black horizon. Not acceptable yet.
- Purple after sunset is real (ozone plus the red glow); the four post-sunset scenes were a biased sample. Sun-height test frames were faulty (camera not facing the sun) and are not used.
- Codebase review: removed unused names only (app, renderer, weather, cloud, lightning). Clamp, lerp and helper consolidation are left as follow-ups.
- Version 0.9.12.

## Night sky: planets, Milky Way, Moon gains (0.9.13)

- **Done:** the planets (`js/planets.js`) are drawn as steady points at night at their true places; the Milky Way band is drawn from `js/milkyway.js`, dimmed by a light-from-towns setting (Rural / Suburb / Town, default Rural) and by moonlight; the Moon's light is split into a sky gain (100) and a cloud gain (40).
- **Checks:** the daytime scenes are bit-identical to HEAD (maximum difference 0). Mars is clamped to -2.0 as a labelled look choice; it does not engage in 2026-2029.
- **Open:** the warm tint of moonlit clouds is reported, not fixed. The Milky Way numbers are approximate. Planets clip to white at night exposure. Details in `research/night-sky/03 built.md`.
- **Merge with main (later the same day).** Main had landed the aerosol-sunset round as 0.9.12 (PR #10), so this round is 0.9.13 (`GC.VERSION` and the `?v=` strings). Merged `origin/main` into the branch; the conflicts were the script list in `index.html` and this file (both kept). `js/phenomena/aerosol-sunset.js` has its own `mk(ok, text)` with a different signature, so it is not shared. Re-checked against main, six scenes (cumulus, smoke-sunset, aerosol-sunset, lightning-near, moon-crescent with the clock frozen, fog-valley-dawn): all identical, no page errors.
