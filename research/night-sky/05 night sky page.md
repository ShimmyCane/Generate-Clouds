# The night-sky page (0.10.0): data, frames, pointing

`sky.html` shows the sky of a place and moment on a cloudless night, and follows the phone as it is pointed. It is its own page, with no weather and no network but the map underfoot, and the picture is the cloud page's engine.

## Data

| What | From | Terms | Made by |
|---|---|---|---|
| Stars to magnitude 6 (5,044), names, 88 constellations with figure lines, 110 Messier objects | d3-celestial 0.7.35 (Olaf Frohn) | BSD 3-clause; text in the header of `js/skyview/catalog.js`, credit in the page's ⚙️ | `make_catalog.py` |
| Magnetic declination | World Magnetic Model 2025 (NOAA NCEI, British Geological Survey), 2025 to 2030 | public domain | `make_geomag.py` |

Sun, Moon and planets are the cloud page's own code (`js/sun.js`, `js/moon.js`, `js/planets.js`). Meteor showers are a short table in `js/skyview/astro.js` with usual dates and rates.

`GC.declination` was compared with pygeomag at 11 places: no difference at 0.001°.

## The picture

A first version had its own small renderer (a gradient and point stars). It looked like a different app. Now `js/skyview/scene.js` drives the cloud page's engine:

- Clear air (`GC.Sky.build` with a made clear-weather hour), clouds off.
- The camera: `Renderer.look` holds the right, up and forward axes, from the phone's sensors or the drag.
- Stars: a 4096 x 2048 picture in right ascension and declination (2048 on Light quality), dots widened by 1 / cos(dec) so they stay round in the sky. The shader turns each view direction into those coordinates.
- Brightness is a **fitted look**, not photometry: after exposure the brightest stars are near white and magnitude 6 is faint. It is stored as its square root (8-bit texture) and divided by the exposure in the shader, so bright stars stay bright when the exposure moves. Moonlight dims them by exp(-0.14 per magnitude lost).
- **One small build** (`GC.FRAG_NIGHT`, 0.10.1): the light build with `CLEAR` set (no cloud marching) plus the Moon, Milky Way and planets. The full build took 8 s to draw its first frame in software rendering, with the page held still; the small one under 1 s. Compared by screenshot (dark, moonlit, dusk, noon), the sky is pixel for pixel what the full build gave.
- Ground: flat and plain (the light build); the height map only gives the place's height for the air, and land or sea.
- **Map underfoot:** OpenStreetMap tiles at zoom 17 and 14 stitched into two 1024-pixel pictures centred on the place (`js/skyview/map.js`). The shader cuts each downward ray with a flat plane 300 m below and looks the point up, so it is in true perspective and faces the right way. 300 m is a choice, not the eye height: from 1.7 m a map would be a few metres of pavement.
- Still view: the engine's sharp pass runs, and again every 10 s as the sky turns.

## Frames

- Stars are J2000 vectors. One matrix per frame: precession (IAU 1976), then sidereal time and latitude, giving east, north, up. Precession is about 0.35° by 2026; checked against the hand figure (RA +0.346°, Dec +0.150° at the equinox point).
- The cloud page does not apply precession, so its stars sit 0.15° to 0.36° from these.
- Not applied: refraction (0.5° at the horizon), nutation, proper motion.
- The view is the engine's flat (perspective) picture, so it stretches a little at the edges when zoomed far out; zoom is held to 20° to 105° from bottom to top.

## Pointing

- Android gives the three angles measured from magnetic north ("absolute"). Declination turns them to true north.
- iPhone gives free-running angles and a compass heading. The difference between them is measured and kept.
  - Screen up and held upright or flat, the reading is unambiguous.
  - Screen down (that is, looking up at the sky) or in landscape, it is not known for certain whether the heading means the top of the phone or the camera. The reading nearest to what is already known is used.
  - The first reading, if taken already pointing up, can be wrong until the phone is held upright. The page says so.
- Dragging sideways while pointing turns the compass, to line the picture up with the Moon or a bright star.

Tested with made-up sensor readings from known directions, both meanings of the iPhone heading, portrait and landscape. **Not tested on a real phone.** How a real iPhone and a real Android compass behave is the main open question.

## How faint

Limit = the smallest of: twilight (by Sun height), the place (countryside 6.0, town 4.8, city 3.6), and moonlight (the cloud page's `starLoss`). The catalogue stops at 6.0.
