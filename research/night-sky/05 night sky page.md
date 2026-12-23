# The night-sky page (0.10.0): data, frames, pointing

`sky.html` shows the sky of a place and moment on a cloudless night, and follows the phone as it is pointed. It is separate from the cloud page: no weather, no network, its own drawing.

## Data

| What | From | Terms | Made by |
|---|---|---|---|
| Stars to magnitude 6 (5,044), names, 88 constellations with figure lines, 110 Messier objects | d3-celestial 0.7.35 (Olaf Frohn) | BSD 3-clause; text in the header of `js/skyview/catalog.js`, credit in the page's ⚙️ | `make_catalog.py` |
| Magnetic declination | World Magnetic Model 2025 (NOAA NCEI, British Geological Survey), 2025 to 2030 | public domain | `make_geomag.py` |

Sun, Moon and planets are the cloud page's own code (`js/sun.js`, `js/moon.js`, `js/planets.js`). Meteor showers are a short table in `js/skyview/astro.js` with usual dates and rates.

`GC.declination` was compared with pygeomag at 11 places: no difference at 0.001°.

## Frames

- Stars are J2000 vectors. One matrix per frame: precession (IAU 1976), then sidereal time and latitude, giving east, north, up. Precession is about 0.35° by 2026; checked against the hand figure (RA +0.346°, Dec +0.150° at the equinox point).
- The cloud page does not apply precession, so its stars sit 0.15° to 0.36° from these.
- Not applied: refraction (0.5° at the horizon), nutation, proper motion.
- The view is stereographic, so a wide view does not stretch at the edges.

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
