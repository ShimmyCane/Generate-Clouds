# Generate Clouds — schematic

**Track: B. Studio design** (a 3-D sky study and backdrop maker for renderings). Palette: sky-blue ink on cloud-white paper, because the subject is the sky. Panels collapsible, open on a large screen, closed on a phone.

Status: 0.10.0 (2026-12-23). New: a night-sky page that follows the phone (see below); tested headless with made-up sensor readings, not yet on a real phone. 0.9.17: faster loading and drawing, and a new opening (see below). Headless-tested with made-up weather replies and software rendering. Speed not yet measured on a real device.

## Purpose

Pick any point on Earth and any moment. The page reads the weather for that point (cloud amounts by height, wind, storm activity, temperature, humidity, air pollution), and generates a 3-D sky with volume: the sun where it really is, clouds lit by it, drifting and changing over a 15-minute time lapse. Look around in 360°, rise through the clouds, and save a view or a whole-sky panorama as a backdrop for renderings. The second purpose is to learn about the sky: the page explains each decision in plain words, and `research/` holds the background.

## Track defaults

| Setting | This project |
|---|---|
| Words on screen | Full labels and units, in panels; the sky fills the screen |
| Panels | Map · Place and time · How to read this sky · Cloud atlas · Weather maker · Adjust · Save pictures. ☰ hides all of them |
| Under the scene | Play, back to start, time slider; camera height slider; Ground, Inside, Above, Space, Orbit, Turn |
| ⚙️ holds | Picture quality, time-lapse speed, autoplay, compass line, data check, notes, Show errors, version |
| Database | Architecture project, owner only: notes (`gc_notes`) after sign-in. Everything else on the device |
| Private data | None in the repo. A chosen location stays on the device |

## Files

| File | What it does |
|---|---|
| `index.html`, `css/style.css` | The page |
| `js/core.js` | Version, settings, error list, helpers, loading a part on first use (`GC.need`) |
| `js/sun.js` | Sun position from place and time; the air model on the CPU (sunlight colour per height, sky light for exposure) |
| `js/presets.js` | Cloud atlas (13 sample skies) and the eight place chips. Content only |
| `js/weather.js` | Open-Meteo calls, saved copies, fallback, place search, data check |
| `js/skymodel.js` | Weather numbers → cloud types, heights, amounts, wind, haze, and the plain-words reading |
| `js/shader.js` | The sky shader (air, two cloud volumes, cirrus, sun, stars) |
| `js/gl.js` | The little WebGL layer: one full-screen shader, textures, tile target, frame fences. No library |
| `js/renderer.js` | Camera, quality, the two shader builds, sharp pass, tiled picture export |
| `js/terrain.js` | The height maps (coarse and fine): loading, smoothing, what kind of spot it is, where the water is |
| `js/world.js` | The Earth picture (data address, about 360 KB). Generated: do not edit |
| `js/map.js` | The map panel (tiles, pin, markers), no library |
| `js/audio.js` | Thunder, made with Web Audio |
| `js/config.js` | The database address and the publishable key (nothing else) |
| `js/cloud.js` | Sign-in, notes sync, database check |
| `js/notes.js` | Notes for improvement (device first, merged with the database) |
| `js/surprise.js` | What the page opens on: a random city and a random sky (2.4.0). Chance and content only |
| `js/app.js` | Panels, time lapse, camera, saving, ⚙️ |
| `js/video.js` | Time-lapse video: encoder frames at exact timestamps, WebM writer |
| `sky.html`, `css/sky.css`, `js/skyview/` | The night-sky page: the same engine, held the way the phone is (see below) |
| `js/phenomena/forms.js` | Clouds of one shape and the coastal wave rule |
| `js/weathermap.js` | The made-up weather map seen from high up |
| `spec/` | The behaviour as Gherkin examples, and the user experience guide |
| `ios/`, `.github/workflows/ios.yml` | The iOS app: build script, native shell, the workflow that tests, builds and releases it (see below) |
| `research/` | Background notes: clouds, light and colour, data sources, 3-D methods, one folder per natural effect, the night sky |

## From numbers to a sky (`js/skymodel.js`)

Three layers. Low and mid are volumes; high is a thin sheet.

**Low layer type**, first rule that matches:

| Rule | Type |
|---|---|
| Thunderstorm code (95–99), or CAPE > 1800 with rain > 1 mm | Cumulonimbus, base to about 2 km under the tropopause, anvil |
| Steady rain or snow code and low cover > 60% | Nimbostratus, 3 km thick |
| Shower code (80–86) or CAPE > 800 | Cumulus congestus, 3.5 km thick |
| Fog code (45, 48) | Stratus on the ground, heavy haze |
| Low cover ≥ 85%: wind < 3 m/s or spread < 2 °C | Stratus; otherwise Stratocumulus |
| Low cover ≥ 60% | Stratocumulus |
| Otherwise | Cumulus, 0.9 to 1.5 km thick by CAPE |

- **Low base** = 125 m × (temperature − dew point), kept between 250 m and 3.5 km.
- **Mid layer**: Altostratus at 70% or more, else Altocumulus; base = freezing level + 0.5 km (2.5 to 5.5 km). Dropped when a deep low cloud already fills that height.
- **High layer**: Cirrostratus at 80% or more; Cirrocumulus at 50–80% with wind under 15 m/s; else Cirrus. Height = tropopause − 2.5 km, where tropopause = 8.5 + 7·cos²(latitude) km.
- **Wind**: low layer from the 850 hPa wind, mid from 500 hPa, high from 300 hPa; if missing, estimated from the ground wind (× 1.5, × 2.5, × 4).
- **Haze** = 0.6 + 6.5 × aerosol optical depth (or 0.7 + PM2.5 / 12, or 40 / visibility km), raised above 85% humidity; tinted brown by PM2.5, tan by dust.
- **Time lapse**: 900 s of sky. Each layer drifts with its wind. Its shape develops at a rate set by the air: convective cloud churns at an updraught from CAPE, 0.2 × √(2 × CAPE) (1.5 to 25 m/s), and layered cloud at a few tenths of a metre a second plus the wind's change with height; slow eddies push the lumps sideways, so a cumulus turns over in about 4 to 6 minutes and a sheet of stratus in about 2½ hours (`research/clouds/02`). Cover moves toward the next hour's value, and the sun moves.
- **Video**: each frame is encoded at its own timestamp (frame i at i / fps) through the browser's video encoder and written as WebM with the frame duration in its header (`js/video.js`), so a player shows it at the chosen frame rate whatever the device's speed.
- **Same place and hour → same sky** (the noise seed comes from latitude, longitude and the hour).

## Cloud forms (0.8.0)

Species and varieties on top of the genus, judged from photographs (`research/06 cloud identification - three photographs.md`). The data cannot see shape, so rules decide, and the reading panel names the form and why.

- **Stratocumulus:** undulatus (wind change ≥ 10 m/s between 850 and 500 hPa and moist air: lumps stretched into rows across the wind), perlucidus (cover under 85%), opacus (85% or more).
- **Altocumulus:** floccus (cover under 45% and CAPE over 300: small ragged tufts), undulatus (wind change ≥ 10 m/s), perlucidus (cover 50–90%, held at 78% so gaps stay), opacus (90% or more).
- **Cumulus (round 2):** humilis (CAPE under 250) or mediocris; "in streets" (low wind ≥ 6 m/s, wind change < 8 m/s, cover < 70%) stretches the pattern along the wind. Rows for undulatus tighten with shear (1.6 to 3).
- **Mid layer change:** altostratus now needs humidity ≥ 75%, high cover ≥ 60% or steady rain; otherwise a mostly covered mid layer is altocumulus.
- **Cumulus fractus (0.9.15):** gusts from 9 to 16 m/s with little lift (CAPE under 300, fading out by 700) tear the heaps: outlines pulled into shreds (`uRag`), finer erosion, no streets. Atlas: Windy evening, torn cumulus.
- **Red ozone (0.9.15):** the air model's red absorption is the value for the screen's red (2.7, was 0.65), so the sky stays blue after sunset (`research/twilight/05`).
- **Drawing:** rows are the cloud pattern squeezed across the wind direction (`uRow`, stretch in `uL0w.z` / `uL1w.z`).
- **Atlas:** Stratocumulus in rows, Altocumulus perlucidus, Altocumulus in rows, Altocumulus floccus, Cumulus in streets, Ripples from above at sunset, Lumpy deck from above. Full mid sheets and altostratus have a flat sharp base; stratocumulus with CAPE ≥ 150 grows heaps out of the sheet.

## Rain and snow (0.8.2)

From simulated drop and flake sizes (`research/rain/`): light lost per km is `0.364 × R^0.63` for rain and `3.33 × R^0.56` for snow (R in mm/h of water), so heavy rain is a wall and snow cuts visibility to about 1 km at moderate rates. Slant is wind ÷ fall speed (rain 3 to 7 m/s, wet snow 1.6, dry snow 1.0), so snow streams sideways. Not done: sound, splashes, hail.

**From the clouds, wet ground, real streaks (2.5.0).** Rain falls where the low layer's own clusters, cover and cloud body say (`rainBody`, drawn into the weather map once a frame), at the share the data asks for; it used to be a separate pattern that did not move with the clouds. Where it rains the ground darkens to 0.7 and becomes a rough mirror of the grey sky, with puddles on flat ground. Streaks near the lens are as long as a drop falls in 1/30 s at 1.5 to 24 m, and the curtain is grey, not blue. Details: `research/rain/06 rain from the clouds, wet ground and streaks.md`.

**Gusts (0.8.3).** Wind is a mean plus surges and lulls (`research/rain/04 wind and gusts.md`). Gust intensity is `(gust − wind) ÷ 3 ÷ wind` (0.06 to 0.4) and the direction swing `0.8 ×` that. The rain veil multiplies its slant by a moving noise field carried downwind at the wind speed, averaged down the fall so tall curtains sway little; streaks near the lens follow each gust unaveraged. Only the size of the wobble comes from the data.

## Rainbows (0.8.1, shape from simulation in 0.8.2)

Drawn only where sunlight can reach the rain: the shader traces light from the raindrops toward the sun through the cloud it has drawn. Light from drops comes from a Mie-scattering simulation (`js/bowdata.js`, generated; `research/rainbow/06 simulations.md`): primary bow 40.7° to 42.2° (red outside), secondary 50.5° to 53.5° (reversed, 0.14 as bright), a bright halo inside and a dark band between, for five drop-size mixes chosen by weather type. The reading panel lists the conditions (rain, sun under 42°, broken cloud, drop size) and says the gap toward the sun is made up by the cloud shapes, so Shuffle can show or hide a bow. Not drawn: bows seen from above the cloud, fogbow, supernumerary arcs. Research in `research/rainbow/`.

## Zoom and sharpness (0.2.0)

- **Zoom** from 110° down to 2° (35×) by pinch, wheel, or the Zoom slider in Adjust.
- **Moving view**: reduced sharpness, sized to the card's speed (about 30 pictures a second), never under a fifth of the screen.
- **Still view**: 0.45 s after the last change the view is redrawn at full sharpness, 320 steps per ray, out of sight, in bands sized to about 40 ms each, then dissolved over the picture. The compass line says "sharpening 40%" and then "sharp". Any touch stops it.
- **Close-up detail**: three finer layers of erosion (13×, 41× and 127× the cloud's cell size, bent into wisps) fade in when one pixel is small enough to show them. From far away they are skipped.
- **Stepping**: long steps through clear air; on touching cloud the ray steps back and crosses it in short steps.

## Height and the curve of the Earth (0.2.0)

The planet has always been a sphere of 6371 km in the model. From the ground the horizon is flat, as in life. The height slider now runs to 400 km on a cube curve (the first third covers 0 to 13 km), and a **Space** chip jumps to 250 km looking down, where the limb, the thin blue line of air and the cloud deck wrapping the globe are visible. Clouds are drawn out to 260 km + 14 × height.

## The ground, the sea and the map (0.4.0)

- **Ground.** A height map of 24 × 24 points, 5 km apart (120 km across), from Open-Meteo's elevation service (6 calls, saved per place). 0 m means sea. It is smoothed for the shader, which adds small made-up relief. Colours by height and slope: beach, grass, woods, dry ground, rock, snow above the freezing level; a built-up patch with night lights around a named city (soft patches of roofs, streets and trees; 110 m square tiles of grey until 2.4.0). Near the place (about 11 km across) the land cover comes from OpenStreetMap tiles (`js/osm.js`): each cell reads 36 map pixels, sorts them by the map style's area colours into woods, grass, fields, built-up, water, sand, rock or ice, leaves out roads, names, symbols and plain background, and stores the ground colour of that cover (an albedo) with the share mapped. Until 2.4.0 the map's own colours were used, so the land near the place was almost white with pink and orange road smears. Cloud shadows fall on it. The camera cannot go under it. This is the general shape of land and coast, not a survey.
- **Sea.** Where the height is 0. Near the camera the waves are a real surface (five layers of moving swell and chop, height 0.022 × wind² metres, running with the wind); farther away they become a rougher mirror. The water reflects the sky colours, shows the sun's glitter path, goes paler in the shallows, breaks in lines near the shore and shows whitecaps above about 8 m/s. Waves, rain and funnels move in real seconds while the time lapse plays.
- **Without ground data** the land is made-up rolling hills with no sea, and the map panel says so.
- **Map panel** (top of the left column). OpenStreetMap tiles; drag, + and −, World, This spot. Tap to drop a pin, then "Generate the sky at the pin". If tiles cannot load, a plain grid with city dots. The panel names the spot (Open water, Coast, Lowland, Hills, Mountains) with its height, and offers "Face the water" and "Face the high ground".
- **Kept spots.** ⭐ Keep saves the place with the way you were looking (heading, tilt, zoom, height, position). Up to 30, on this device (`gc.favs`).

## Weather across the region, and mixed skies (0.4.0)

- **Region.** One call fetches low, mid and high cover for 25 points (5 × 5, 100 km apart) at the same hour. Cover varies across the view accordingly; beyond 500 km it fades back to the place's own value with slow made-up variation, so a view from high up is not one repeated pattern. Not used for atlas samples or when cover is set by hand.
- **Mixed low layer.** A share of the cells grows taller than the rest: cumulus with some taller heaps (share from CAPE), stratocumulus thicker in places, congestus towers among small cumulus, storm towers among lower cumulus.
- **Mixed high layer.** Patches of small ripples among the cirrus streaks, on some skies.
- **Shuffle** (Weather maker) keeps the weather and deals new shapes and a new mix. The same place, hour and shuffle count always give the same sky.

## Weather maker (0.4.0)

| Weather | From the data | By hand |
|---|---|---|
| Rain, snow, sleet | Yes: when the hour has precipitation. Kind from the weather code, else the ground temperature (snow at 0.5 °C or less, sleet under 2.5 °C) | "What falls" and "How hard" |
| Lightning and thunder | With a thunderstorm code | Tick box |
| Tornado, waterspout, microburst | Never: no feed reports them | Chips; placed 5 to 9 km ahead of the view |

- Rain and snow are a veil under the thicker cloud, slanted by the wind, plus drops or flakes close to the lens when the camera stands in it.
- A bolt is drawn from the cloud base to the ground; the cloud lights up; the top line counts down to the thunder (distance ÷ 0.343 km/s), which is made in the page.
- A funnel hangs from a lowered wall cloud, leans and turns, with dust at the ground or spray over water (a tornado placed over water becomes a waterspout). A microburst is a rain shaft that flares at the ground with a curl at its edge. Placing one puts a storm cloud above it.
- These three are **drawn from descriptions, not simulated**: no wind field, no damage, no size taken from data. The reading panel labels them "Made-up".

## Round 6 (0.6.0): the real Earth, finer ground, the sea from data (from notes v1)

- **The whole Earth** (`js/world.js`): NASA Blue Marble, 2048 × 1024, embedded as a data address (a plain picture file would be blocked from the 3-D view when the page is opened from a file). The ground beyond the 120 km local map is this picture, lit by the sun at its true angle, with land and water told apart by colour; the local map fades into it between 85% and 100% of its edge. From space and from high up the continents and oceans are where they really are. Credit: NASA Visible Earth, via Wikimedia Commons (**CC BY-SA 3.0**; the NASA original is public domain). The credit is in ⚙️.
- **Finer ground:** a second height map, 20 × 20 points 0.6 km apart (about 11 km across, shown at about 90 m), on top of the coarse one near the place. 4 more elevation calls per place, saved on the device. **Land relief** in ⚙️ (True, 2×, 4×) multiplies land heights; the sea is not changed; the camera floor follows it.
- **The sea from data:** for coast and open-water spots, a call to the Open-Meteo marine service gives wave height, period, direction, swell and wind-wave parts, and (in a separate call, so a refusal costs only the tide) sea level against the mean. Wave period sets the spacing of the waves (1.56 × T² metres, deep water); direction sets which way they run; the tide raises or lowers the water. One wave train is drawn: the stronger of swell and wind waves. Without data the wind-only rule is used and the reading says so. Not simulated: breaking waves shaped by the seabed, currents, a small bay told apart from open water (model cells are a few km wide).
- **Camera:** over water it stays at least 2 m above the highest crest plus the tide.
- **Wide weather:** above 15 km, one more call gives low, mid and high cover for 81 places 250 km apart (2000 km across). It joins the close 5 × 5 grid and fades back to the place's own value beyond 2000 km. Far clouds use bigger and bigger shapes (and finally the average transparency) so a pixel wider than a cloud cell does not show grain.
- **⚙️:** Bottom bar (Show / Hide), Clouds (Show / Hide, to look at the land and sea underneath), Land relief.
- **Notes:** each note carries the camera height above sea level, the ground height under the camera, and "over water" when it is.
- **Not done (needs decisions, see `convo v0.8`):** stars and constellations; real ground cover near the camera (forest, water, sand, city).

## Orbit (0.3.0)

- **Orbit** chip (beside the height chips): the camera circles a centre point in the clouds and always faces it. The centre is where the view was pointing, at the middle height of the low cloud. From the ground it first lifts the camera above the low cloud.
- Drag sideways to go around, drag up or down to go over or lower, pinch or wheel to come closer or back away. The height slider changes the angle.
- **Turn** goes around twice by itself, then waits (30, 60 or 120 s per turn, in ⚙️). A height chip or a new sky leaves orbit.
- The camera now has a position (km east and south of the place), so the clouds are passed, not just looked at.
- Atlas sample **Storm cells from the air**: separate thunderstorm towers (30% cover, CAPE 3200), opened in orbit at about 14 km and turning.
- **Not drawn:** rotation inside a storm, wall clouds and tornado funnels. No free feed gives them, and the model has no cell-scale wind. The reading panel says so on every storm.

## Skies right now (0.2.0)

One call asks Open-Meteo for the current weather of 72 well-known cities (`GC.CITIES` in `js/presets.js`). They are sorted into Thunderstorm, Rain, Snow, Fog, Overcast, Broken cloud, High wisps, Clear, and "Sunrise or sunset now" (from the sun's height, no network). Each group shows its three strongest; an empty group says so. As the page opens, only the saved list is shown; a new one is asked for once the page is left alone. Saved for 30 minutes; Refresh asks again. Without a connection, the last list is shown with its time, or the eight plain cities.

## A surprise on opening (2.4.0)

Asked for in `convo v0.28`: each open goes somewhere new, with a beautiful sky, sunrises, sunsets and rainstorms first, and as much variety as possible.

- **Which sky.** Every Cloud atlas scene (64 now) is sorted by what it is, read from its own settings: storm (rain, showers, lightning), fog, night (sun 8° or more below the horizon), sunrise or sunset (low sun, golden, dusk, twilight), day. A new scene joins by itself. The kind is drawn first, with these chances: sunrise or sunset 40%, storm 28%, day 14%, night 10%, fog 8%; then a scene of that kind. The last 8 scenes and 6 places are not drawn again (`gc.surprise`).
- **Where.** A random city from `GC.CITIES` (or the atlas place), where the scene's sun happens today: no sunset scene in a polar night, no daylight scene where the sun stays under 20°. Scenes made for their own ground keep it: the fog scenes, the coastal wave cloud, and the scenes that face a planet or a point among the stars.
- **Never the same twice.** New cloud shapes (`ov.shuffle`), the wind at every height turned by up to 50°, partly cloudy layers 10% thinner or thicker, the view turned by up to 12°. Half the evening scenes (not the Moon ones) are moved to the same sun height in the morning (`Sun.find('am:el6')`), and their names and words say sunrise, dawn and morning. Daylight scenes take an hour from early morning to late afternoon (`shiftH`).
- **Real weather too.** One open in four, when the saved "Skies right now" list is under 90 minutes old, goes to a city with a storm or rain in daylight, or a cloudy sunrise or sunset, and opens it as any place: what the device has, then live data once the page is left alone. Without such a city it is an atlas scene.
- **Honest.** An atlas scene keeps its label ("Atlas sample", made-up weather), and the card adds the scene's name with "(made-up weather)".
- **Control.** 🎲 in Place and time draws another (a live city is fetched at once, as any place chosen by hand). ⚙️ → "When the page opens": A surprise (default) or The last place. A link with `#atlas=` opens that scene.

## Opening and speed (0.9.17)

**How the page opens** (Jimmy's order, `convo v0.20`):

1. The place's name and local time.
2. The sun: the first view faces it, or a bright moon.
3. The clouds move in from upwind over about 6 s.
4. Rain, snow, fog and the other effects dissolve in with the full picture.
5. It rests. Left alone for 30 s, it moves on at real speed (1:1), redrawn sharp now and then.

Any touch, key or wheel skips to the end. "Reduce motion" on the device skips steps 1 to 4. ⚙️ → "When a sky is left alone" turns step 5 off.

**Two builds of the shader.** A light one (same cloud shapes and colours; no effects but the moon, plain ground and sea, fewer steps) is built first and drawn while things open. The full one is built behind it and swapped in. On cards that cannot build in the background, the swap waits for the clouds to arrive.

**What loads when.** `index.html` lists only what the first picture needs. The Earth picture, stars, map colours, city climate, notes and video are fetched after the first picture or on first use (`GC.need` in `js/core.js`). No library is loaded: `js/gl.js` replaces three.js.

**The weather map (2.3.0).** What the clouds do across the ground does not change with height: the sideways push of the shapes, tall or short cells, the cover from the data and the made-up patterns, the kind of cloud (heaped or layered), the arriving edge. `cloudCols` in `js/shader.js` works these out; near the camera they are drawn once into a map, a quarter of a cell to a texel (512 x 512 half floats for each of the low and mid layers, 64 cells each way), and each step reads it back in one or two lookups instead of about eight. The map is drawn again only when something it depends on changes (the clocks, the wind, the data, where the camera stands; the list is `WMAP_DEPS` in `js/renderer.js`), so looking around costs nothing and a playing time lapse pays for one map a frame. Further off, on a card that cannot draw half floats, with the light shader, on the night page and in saved pictures, the shader works the same lines out as before, and the picture is the same to the pixel. Measured in software rendering on 13 atlas skies: 4 to 39% less time a frame (most 23 to 31%); the map moves cloud edges by a little (under 2% of pixels change by more than 8 of 255 in most skies; storms and the rainbow scene about 4 to 8%).

## Night sky page (0.10.0)

`sky.html`, opened from ⚙️ on the cloud page. It shows what a cloudless night would show from a place, and follows the phone as it is pointed at the sky.

**One engine.** The picture is drawn by the cloud page's code: the sky model is given clear, dry air, and `js/shader.js` draws the sky, ground, Sun, twilight, Moon, Milky Way and planets as it does on the cloud page, with the same buttons and panels around it.

**Its own small build (0.10.1).** The night page compiles one shader, `GC.FRAG_NIGHT`: the light build with no cloud code at all, plus the Moon, Milky Way and planets. Building the full cloud shader held the page still for seconds (a computer's browser looked frozen). The sky above the horizon is the same; the ground away from the map is flat and plain.

What the night page adds:

- `js/skyview/scene.js`: gives the renderer the camera the phone is held at (`Renderer.look`, roll included) and a picture of every catalogued star in right ascension and declination, which the shader turns into place each frame (`uStarEq`, `uStarAx`). So one picture serves every place and moment, and hills hide stars.
- `js/skyview/overlay.js`: the lines and names, in the same flat projection as the shader, so they sit on their stars (measured within about 2 px).
- `js/skyview/map.js`: **the map underfoot.** Look down and the ground is the OpenStreetMap map round the place, laid out as it would look from 300 m up and turned to the true compass directions, with a dot for where you are, a circle for how sure the device is, and N, E, S, W. Two pictures (about 1 km and 8 km across); bare map paper beyond, to the horizon. Dimmed at night. A plain grid stands in without a connection. "Map underfoot" in ⚙️ turns it off.
- "Daylight" off is the engine's `hideSun`: the light of a Sun well below the horizon, with the Moon's phase still from the true Sun.

None of this changes the cloud page: five sample skies rendered the same, pixel for pixel, before and after.

- **Pointing:** "Point my phone" uses the motion sensors and compass; "Just look around" is drag and pinch. Dragging sideways while pointing lines the compass up.
- **Shown:** stars to magnitude 6 in their colours, the 88 constellations (lines and names), bright star names, planets, the Moon with its phase, the Sun, the Milky Way, Messier galaxies, nebulae and clusters, meteor shower radiants, and as options a grid with the Sun's path and the equator, a see-through ground, and a red night light.
- **Daylight:** on, the sky is blue by day and coloured at dusk, from the cloud page's air model. Off, the Sun and daylight go and the stars behind them show.
- **Find** (anything, with an arrow that leads the phone to it), **Tonight** (sunset, dark hours, Moon, planets, showers), and a tap on anything names it, with rise or set time.
- **Settings:** what is shown, how dark the place is (countryside, town, city), time (now, ±12 hours, any date), place (where you are, the eight cities, latitude and longitude).
- **One thing from the network:** the sky is computed on the device from files in the repo, and works opened straight from disk. Only the map underfoot asks OpenStreetMap for tiles (at most about 50 for a place), and only once someone looks down; that tells their servers roughly where the place is.
- Data, frames and the compass method: `research/night-sky/05 night sky page.md`.

## Clouds of one shape and the view from above (2.1.0)

**Heaps.** Scattered cumulus stands on an outline that does not change with height, so bases are level and tops are domed; cloud thinner than a cut is dropped (`research/gherkin-rebuild/02`).

**Shapes.** `js/phenomena/forms.js` takes over one cloud layer: coastal wave, roll, shelf, asperitas, mammatus, lenticulars, billows. Placed by hand they are labelled made-up; only the coastal wave is drawn from the data, by a rule (`research/gherkin-rebuild/04`).

**Scales.** A cloud (about 1 km), clumps and lanes (10 to 100 km, in the shader), storm systems and belts (a weather map of the whole Earth made once a day of sky), and the planet. The map counts from 2.5 km of height up; above 500 to 900 km the shader draws the Earth as a ball (`research/weather-patterns/02`).

```mermaid
flowchart LR
  data[Weather data near the place] --> cover[Cover at a point]
  map[Made-up weather map] -->|high up, far off| cover
  sat[Satellite picture] -->|from space| cover
  cover --> clouds[Volumetric clouds, below 900 km]
  map --> globe[Whole-Earth view, above 500 km]
  sat --> globe
```

## The iOS app (2.0.0)

The same page files, copied into a native shell and installed with Sideloadly. The page is the same; it knows it is in the app only to word the "saved" message. Its controls keep clear of a phone's notch and rounded edges, held either way.

- `ios/build.sh` copies `index.html`, `sky.html`, `css/`, `js/`, checks that every file the pages name is there, compiles `ios/App.swift` with `swiftc` (no Xcode project), and packs an `.ipa` signed for nobody.
- `ios/App.swift` is a full-screen web view on `file://` and supplies what a web view lacks: the share sheet for saved pictures and video, the location, the motion sensors, links that open in Safari.
- `.github/workflows/ios.yml` (2.1.0): a merge to `main` that changes the app runs the tests on Linux, builds the `.ipa` on a Mac at GitHub, starts the app in a simulator and keeps a screenshot, and publishes a release when the version has none. A pull request does all but publish. A merge of notes alone does nothing.
- The gate, the release step and the simulator check are scripts (`ios/decide.sh`, `publish.sh`, `smoke.sh`) with tests in `ios/tests/` that run without GitHub or a Mac.
- The app holds its own copy of the page, so a change reaches a phone only with a new build.

## Data and fallback

**Show first, fetch when quiet (0.9.16).** The page asks nothing of the weather service as it opens. It draws what is on the device, then fetches after 4 s with no touch, counted from the first sharp picture, and swaps the new sky in without moving the view. A drag or a walk across the land keeps the weather and fetches for the new point the same way. A sky chosen by hand (place, time, Generate) is fetched at once, with any saved copy shown meanwhile. The sea and the cloud grid round the place arrive after the forecast; the wind over the Earth and the wide grid are asked for only when the camera is high.

The order of what is shown:

1. Live Open-Meteo (15 s limit; a daily-limit refusal is said in plain words). If the full list of values is refused, it asks again with the core list.
2. Before that, and when it fails: the copy saved for this spot (last 10 place-days); else the cloud cover from the city list, if under 3 hours old and within 50 km; else a saved copy from within 300 km; else, for "now", an older saved day moved to today.
3. Else a plain clear sky. No cloud is invented for a real place. The pill says which one is showing: 🛰️ Live data · 💾 Saved copy · 📍 Nearby weather · ❔ No weather yet · ⚠️ No weather data · 🗂️ Atlas sample.

"Now" is the hour on the place's own clock.

Dates more than 85 days back use the archive service (no upper winds, CAPE or air quality). Forecasts reach about 15 days ahead.

## Pictures

- **This view**: PNG at 1920 × 1080, 2560 × 1440, 3840 × 2160 or 2048 square.
- **360° panorama**: equirectangular PNG at 2048, 4096 or 8192 wide, north in the middle. Drawn in 512-pixel tiles at a higher quality than the live view. 8192 needs a computer (iPad limits canvas size).

## Database (0.5.0): notes go to the studio database

- **Which database:** the Architecture project (studio, Track B; `xabgankckrcuhcgdolrg`), owner only, the same one Critique Detail uses. Table `gc_notes` (same columns as `dc_notes`: `id`, `text`, `page`, `item`, `label`, `version`, `status` open or done, `noted_at`). Registered in `table_index` under project "Generate Clouds".
- **Security:** row-level security on, anon has no access, one policy that calls `public.platform_is_owner()`: only accounts listed in `platform_owners` can read or write notes from the page. No email or user id in the repo. **Why not "any signed-in account":** sign-ups are open on this project (`disable_signup` is false, email provider on, confirmation required) and the publishable key is public, so anyone with an email address could create an account. Open sign-ups plus an any-account rule would let a stranger read the notes (each carries a place) and write to them. The project also holds a second, older account. Claude reads the notes through the database tool, which does not depend on this policy.
- **Live state (read-only check 2026-11-18):** `gc_notes` exists (columns as designed, RLS on, one owner policy, anon has no grants, registered in `table_index`), 0 notes; `platform_owners` had 0 rows until the owner's account was added the same day (the sign-in account, matched by its address prefix and checked to be the only match).
- **In the app (⚙️ → Studio database):** email and password, Sign in, Sync notes now, Sign out, Check the database. The password is never stored; a renewal token is kept on the device so you stay signed in (Sign out removes it). Publishable key only (`js/config.js`).
- **Done and Reopen (0.6.1):** every note has a button, Done or Reopen, and the filter has Open, Done and All. Done sets the status to done and puts "Done- " in front of the text (the owner's convention); Reopen undoes both. Signed in, the change goes to the database at once (an update of that one note's status and text); signed out, it waits and goes at the next sync. On sync the database's version wins, except for a change this device has not sent yet, which is sent first. A note marked done by Claude in the database shows as done on the device after the next sync.
- **Flow:** a note is saved on the device first. Signed in, it is also sent with its own id and time; later notes are sent at once. Sync sends what the database has not seen, then takes back done marks and notes from other devices. A ☁️ on a note means the database has it. Signed out or offline: "This device only", no error on load.
- **What is sent:** only the notes, each with the place and moment it was about (so a note can say which sky). Not the weather, not the pictures.
- **Not synced yet:** kept map spots stay on the device (a `gc_spots` table is a small addition if wanted).
- **SQL** in `supabase/`: `test_001_gc.sql` (rolled back; expect an error starting `RESULT:`), `001_gc_notes.sql`, `verify_001_gc.sql`. Pasted by hand.

## Feedback notes

"Notes for improvement" in ⚙️. Each note is saved with the place, the local time and the atlas sample if one is showing. Device storage only (`gc.notes`); read back in the same panel; Copy notes puts them on the clipboard.

## Test hooks

`GC.debug()` (state as numbers), `GC.usePreset(id)`, `GC.loadSky()`, `index.html#atlas=<id>`. Night sky page: `GC.skyDebug()`; sensors are faked by sending `deviceorientationabsolute` events.

## What it is not (known limits)

- Not a photo of the real sky: amounts, heights, wind, sun and haze follow the data; each cloud's shape is generated.
- The far ground is a 20 km-per-pixel picture: from 400 km up the continents are right, a city or a lake is not. Heights beyond the local map are flat. At night the far ground shows no city lights.
- Three layers only. No moon. The ground is a coarse height map: no buildings, trees, roads, rivers or lakes, and coasts are only right to a few kilometres. Below-sea-level land reads as sea.
- Tornadoes, waterspouts and microbursts are drawn from descriptions and placed by hand.
- Close-up detail is generated noise, not a simulation of real turbulence; at the deepest zoom, edges show some grain.
- "Skies right now" covers 72 cities, not the whole world; a storm elsewhere is not listed.
- Night sky page: no satellites, comets or asteroids; no hills or buildings on the horizon; no refraction; the compass is only as good as the phone's (10° or more off near metal).
- Pictures are 8-bit PNG backdrops, not HDR light sources.
- The live weather link has not been exercised yet (see `convo/convo v0.1.md`).
