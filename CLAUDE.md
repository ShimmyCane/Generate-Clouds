# Generate Clouds — Claude Code pointer

Purpose: pick a place and a moment; the page reads the weather there and generates a 3-D volumetric sky (sun, three cloud layers, haze) with a 15-minute time lapse, a 360° look-around, and PNG exports (view and equirectangular panorama) for use as rendering backdrops. Also a way to learn about clouds.

Track: B. Studio design

- Design: `schematic.md` · Behaviour as examples and the user experience: `spec/` · Background reading: `research/` · Open work: `todo.md`
- Q&A history: `convo/` (never compact; start a new version instead)
- Lessons across the whole project: `lessons.md` (per feature: `research/lessons.md`)
- AI notes: `04 AI/Generate Clouds/brief.md` and `lessons.md`
- Shared conventions: root `CLAUDE.md` (public repo, privacy)

How to run: open `index.html` (no server or build). `index.html#atlas=cumulonimbus` opens a sample sky. "Use where I am" needs https or localhost.
Zoom: a still view is redrawn sharp in strips (`R.fineStart/fineStep` in `js/renderer.js`); wait for `GC.debug().sharp` before a screenshot.
Code map: `js/skymodel.js` (weather → sky; the rules), `js/phenomena.js` + `js/phenomena/*.js` (one file per natural effect: rainbow, ...; `forms.js` = clouds of one shape and the coastal wave rule; each brings its own model rule, shader pieces, uniforms, reading lines and Atlas scenes; the core only has hook points), `js/shader.js` (the picture; a light build first, the full one swapped in), `js/gl.js` (the little WebGL layer, no library), `js/renderer.js` (camera, the two builds, sharp pass, export), `js/weather.js` (Open-Meteo, saved copies, fallback), `js/weathermap.js` (the made-up weather map seen from high up; `globeView` in the shader draws the whole Earth), `js/sun.js` (sun position, air model), `js/presets.js` (atlas content), `js/surprise.js` (what the page opens on: a random city and sky), `js/terrain.js` (height map), `js/map.js` (map panel), `js/audio.js` (thunder), `js/video.js` (time-lapse video: exact frame timestamps, WebM), `js/stars.js` + `js/stars_data.js` (bright stars, constellation figures: the night sky), `js/osm.js` (ground colours from map tiles), `js/config.js` + `js/cloud.js` (studio database: owner sign-in, notes sync), `js/world.js` (the Earth picture, generated: do not edit), `js/app.js` (page: playback, the 24-hour timeline, pan / walk / look / orbit).
iOS app: `bash ios/build.sh` (needs a Mac) or the "iOS app" workflow. A merge that changes the app is tested, built and started in a simulator, and each new `GC.VERSION` is released as an `.ipa` for Sideloadly (`ios/README.md`). Its tests: `bash ios/tests/run.sh`. The app loads the page from `file://`, so a new file the page needs must sit under `css/` or `js/`, and browser features a web view lacks need a few lines in `ios/App.swift`.
Night sky page: `sky.html` + `css/sky.css` (on top of `css/style.css`) + `js/skyview/`, linked from ⚙️; no weather, and no network but the map tiles. The picture is the cloud page's own engine (`js/skymodel.js` with clear air, `js/shader.js`, `js/renderer.js`), driven by `js/skyview/scene.js`: change how the sky looks in the engine, never in a second renderer. It builds only `GC.FRAG_NIGHT` (no cloud code, set by `Renderer.only`): the full build froze a computer's browser. `map.js` is the OpenStreetMap map seen looking down (drawn in the shader under `#ifdef CLEAR`). `catalog.js` (stars, constellations, Messier: generated, do not edit), `geomag.js` (magnetic declination, generated), `astro.js` (frames, positions, rise and set), `orient.js` (phone angles and compass), `overlay.js` (lines and names, in the engine's projection), `page.js`. State as numbers: `GC.skyDebug()`. Notes: `research/night-sky/05 night sky page.md`.
Loading: `index.html` lists only what the first picture needs; the rest is fetched afterwards or on first use (`GC.need` in `js/core.js`). A new optional part goes in that list, and its callers must cope with it not being there yet.
Check: headless Chromium with the WebGL flags (`/smoke-test`). Route the `open-meteo.com` hosts to made-up replies with Playwright `page.route`: the forecast host refuses the sandbox's shared address (daily limit), and a session without those hosts allowed cannot reach them at all. Read state with `GC.debug()` (`full`: the full shader is in; before that the picture has no rain or effects). Keep test scripts out of the repo, except `ios/tests/`, which the workflow runs.

Project rules:
- Public repo. No home or family locations in code, notes or convo files; the place chips are well-known cities.
- Database: Architecture project (studio), table `gc_notes`, owner only through `public.platform_is_owner()`. Publishable key only. SQL in `supabase/` (`test_001_gc`, `001_gc_notes`, `verify_001_gc`), pasted by hand; nothing is applied until Jimmy confirms. Never put an email, password or user id in a file. Sign-ups are open on that project (checked 2026-11-18), so never relax the rule to "any signed-in user": keep it owner-only.
- Only latitude, longitude and a date go to Open-Meteo. No keys. Credit Open-Meteo (CC BY 4.0) in ⚙️.
- The look is physical (measured light and air), not a cartoon and not an imitation of any film's or living artist's style.
- Tornadoes, waterspouts and microbursts are never in the data: keep them labelled "Made-up" in the reading panel.
- Clouds of one shape placed by hand, and the weather patterns seen from high up, are made-up: keep them labelled. The coastal wave cloud is a rule, not an observation.
- The Earth picture (`js/world.js`) is NASA Blue Marble via Wikimedia Commons (CC BY-SA 3.0): keep the credit in ⚙️ and in the file header.
- The night sky catalogue (`js/skyview/catalog.js`) is from d3-celestial (BSD-3, Olaf Frohn): keep the licence text in its header and the credit in the night page's ⚙️.
- Map tiles come from OpenStreetMap: keep the credit line, and keep the plain-grid fallback.
- Say what the picture is not: the reading panel keeps its "What this is not" note.
- The numbers in `js/sun.js` (air model) and `js/shader.js` must stay the same; change both together.
