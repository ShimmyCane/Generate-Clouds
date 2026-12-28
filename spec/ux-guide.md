# Generate Clouds: user experience guide

How the page should feel and behave, for whoever changes or rebuilds it. The exact behaviour, as examples that can be checked, is in `generate-clouds.feature`. This guide says why.

## The promise

Pick a place and a moment and see its sky. Learn why it looks that way. Take the picture with you.

## Principles

1. **The picture is the page.** Controls float over it and get out of the way.
2. **Show something before asking for anything.** A first sky comes from what the device already has. The network waits for a quiet moment. Permissions are asked only after a tap that needs them.
3. **Never pass off a made-up sky as the real one.** Every sky says where it came from. Anything added by hand says "Made-up". Anything drawn by a rule says so. The reading keeps "What this is not".
4. **Change gently.** Clouds move in, pictures dissolve, a failed request leaves the sky alone.
5. **Offer only what works from here.** The buttons change with the height of the camera.
6. **Plain words.** "Use where I am", "Keep", "Back to the data". A number comes with its unit.
7. **Physical, not decorative.** Light and air follow measurement. No cartoon styling.

## Who uses it, and for what

| Person | Wants | Path |
|---|---|---|
| Curious | "What is my sky doing?" | open, or 📍 Use where I am |
| Traveller in thought | a sky somewhere else, at golden hour | 📍 search, then a moment |
| Learner | to name a cloud and know why | 🗂️ Cloud atlas, then 📖 How to read this sky |
| Designer | a backdrop for a rendering | choose the sky, then 📷 view, panorama or video |
| Storm builder | something dramatic | 🌩️ Weather maker |
| Night watcher | what that bright point is | ⚙️ → Night sky |

## The screen

| Where | What | Notes |
|---|---|---|
| top left | ☰, title, weather label | the label says where the numbers came from; tapping it opens ⚙️ |
| top right | compass line | direction, tilt, sun, zoom, and whether the picture is sharp yet |
| left | panels: 🗺️ Map, 📍 Place and time, 📖 How to read, 🗂️ Atlas, 🌩️ Weather maker, 🎚️ Adjust, 📷 Save | each folds; the choice is remembered; narrow screens start closed |
| bottom | restart, play, speed, time; height, Ground / Inside / Above / Space / Earth, movement modes | two rows |
| lower left | joystick | only on the ground |
| bottom right | ⚙️ | night sky link, settings, database, notes, errors |
| night sky, above ⚙️ | 👁️ | hides the controls and read-outs, keeping star names and constellation lines; press again to bring them back |

Left alone for 10 seconds, the controls and read-outs on both pages fade out. A touch brings them back and presses nothing. They stay while a sheet or ⚙️ is open.

Touch targets are at least 48 points high. Controls keep clear of the notch and rounded edges.

## The first half minute

| Time | What happens |
|---|---|
| 0 s | the place's name, large |
| about 1 s | sky and sun |
| next 6 s | clouds slide in from upwind |
| then | rain, snow, fog and effects dissolve in; the picture sharpens |
| a few quiet seconds later | live weather is fetched and brought in gently |
| 30 s untouched | the sky starts to move at real speed |

Any touch during the way in skips to the finished sky. With reduced motion, there is no way in.

## Moving around

| Where the camera is | One finger | Two fingers | Tap |
|---|---|---|---|
| on the ground | Look, or Walk | look; pinch zooms | |
| in the air | Look, or Orbit a cloud | look; pinch zooms (in orbit, comes closer) | in orbit mode, picks a cloud |
| high above, and at Earth | Pan (the place follows), or Look | look; pinch zooms | |

Rising past 900 km tips the view down to the Earth, north up; coming back restores it.

## What each height is for

| Height | Shows |
|---|---|
| Ground, Inside | the sky at the place: single clouds, from the data |
| Above, 2 to 15 km | the field: clumps and clear lanes |
| Space, 250 km | the region: streets and edges of systems |
| Earth, 9,000 km | the planet: storm spirals, fronts, belts, day and night |

High up and far from the place the weather is made-up, and the line at the top says so.

A mouse drags as one finger; Shift or the right button looks; the wheel zooms.

## What each state looks like

| State | What the person sees |
|---|---|
| fetching | a thin bar at the top, label "⏳ Fetching"; the old sky stays |
| live | "🛰️ Live data" |
| saved | "💾 Saved copy", with when it was fetched in the panel |
| borrowed | "📍 Nearby weather" after a drag, or from the city list |
| nothing | "❔ No weather yet": a clear sky, never invented cloud |
| failed | the sky stays, the label says "no forecast", the tooltip says why |
| sample | "🗂️ Atlas sample" |

## Words

- **Made-up:** placed by hand; no feed reports it.
- **A rule, not an observation:** drawn because the numbers fit, such as the coastal wave cloud.
- **✎:** a value changed by hand.
- **What this is not:** a photograph. Amounts, heights, wind, sun and haze follow the data; each cloud's shape is generated.

## For anyone, on any device

- Reduced motion turns off the way in and the thunder shake.
- The night page has a red light setting, and arrow keys, + and − work there.
- Settings, kept spots and notes stay on the device. Only a latitude, a longitude and a date go to the weather service.

## Rough edges, found while writing this

Worth deciding on before a rebuild:

1. **The play button vanishes.** After 10 seconds the bottom bar hides with the panels, so play and the time slider go too. Only ☰ brings them back. Since 2.2 everything fades, but the bar and panels still need ☰ to come back.
2. **⚙️ is a drawer for everything:** another page, time lapse, database sign-in, notes and errors.
3. **The weather label is secretly a button** to ⚙️.
4. **Live data waits for stillness.** Someone who keeps exploring can go on looking at a saved sky.
5. **No keyboard control of the view** on the cloud page.
6. **No way to send someone a sky.** A link with place, time and view would do it.
7. **The height row is getting long:** five heights and up to four movement buttons, swiped sideways on a phone.
