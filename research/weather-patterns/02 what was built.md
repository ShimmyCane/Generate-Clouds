# Weather patterns and the whole-Earth view: what was built

2026-12-24, after "when I zoom out it feels like the clouds are just repeating, and there's no atmospheric patterns ... how the earth's swirls work when viewed from above". The owner saw the first Earth picture and said it is what they were looking for. Note 01 is the background.

## Why it repeated

- The cloud noise comes round again every 256 cells, about 300 km for cumulus.
- Nothing organised the clouds above the size of one cloud, so any wide view was an even speckle.
- The highest view was 400 km, too low to hold one storm.

## Four scales now

| Scale | What | Where in the code |
|---|---|---|
| one cloud | the flat outline and billows | `cloudD`, js/shader.js |
| 10 to 100 km | clumps and clear lanes, drawn out along the wind, from 7 km from the place; repeats broken up beyond 60 km | `cloudD` |
| 500 to 3,000 km | a weather map of the whole Earth: storms, belts, sheet cloud, tropical cyclones | `js/weathermap.js`, `wxMix` |
| the planet | a ball with day, night and a rim of air, from 500 to 900 km up | `globeView` |

## The weather map

- 720 × 360, made in the browser in about half a second, a few rows at a time, only once the camera is 2 km up.
- Made new for each day of the sky; the same day gives the same map.
- Six storms in each hemisphere, 41° to 58°, 1,300 to 2,200 km in radius. A log spiral gives the comma head, the cold front and the dry slot; noise along the spiral makes the bands. They turn against the clock in the north and with it in the south.
- A broken tropical rain band, clear belts near 24°, five low sheets off west coasts, two tropical cyclones in the summer hemisphere.
- All sizes and strengths are judged by eye. The mean cover of the map is about 0.4, below the real Earth's (about 0.67): a fuller map hid the storms.

## Keeping to the data

- Near the ground the map counts for nothing. It comes in from 2.5 to 14 km of height.
- Around the place the data's cover is kept and only shifted as the pattern goes; past 900 km the pattern takes over.
- A satellite picture, when one loads, replaces the map from 20 to 60 km up and on the globe.
- A cover set by hand switches the map off (not on the globe, which needs a map).
- The line at the top says "weather patterns made-up" or "satellite picture".

## Not done

- The storms do not turn or grow while time runs; they only travel.
- The mapped systems ignore the real wind and pressure.
- On the globe the cloud is one flat skin with no shadows.
- Untested on a real device; the satellite picture was not reachable here.
