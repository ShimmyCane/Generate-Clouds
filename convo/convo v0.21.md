# Generate Clouds — convo v0.21 (2026-12-23)

## Request
"I want an option, secondary page linked by the settings button to just look at the night sky. It should obviously locate it should obviously have some settings like showing the sun during the day and letting me be able to hide the sun and issue show me all the matrix constellations. They're probably a lot of other things that you can show me, but I would like to be able to point my phone at a part of the sky and if you could know where it's pointing and show me what I would see on a cloudless night."

Read as: "locate" me; show the Sun and daylight, or hide them to see "all the major constellations".

## Built (0.10.0)
- `sky.html`, linked from ⚙️. Point the phone, or drag.
- All 88 constellations, stars to magnitude 6, planets, Moon with phase, Sun, Milky Way, Messier objects, meteor showers.
- Daylight on or off. Find with a guiding arrow, a Tonight list, tap to name.
- Time and place settings, darkness of the place, red night light.
- No network; works from disk.

## Choices made (to redirect if wanted)
1. A separate page, so it opens quickly and the cloud page is untouched apart from the link.
2. "Daylight" is one button on the bar: blue sky and Sun, or the stars behind them.
3. It starts on your location; if refused, on the last place used.
4. The darkness choice starts from the cloud page's light-pollution setting.
5. Red night light and see-through ground are off to begin with.

## Not checked
A real phone: sensors, compass, smoothness, permissions. Sensor readings in testing were made up.
