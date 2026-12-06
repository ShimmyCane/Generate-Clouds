# The Moon and moonlight: research folder (2026-12-04)

Why: the page draws a night today (a dim blue floor, 288 stars, constellation figures) but no Moon. `research/02 light and colour of the sky.md` lists "No moon, no moonlight" as a gap. The Moon is the one object that is certain to be in the data: its position, phase and distance follow from date, time and place alone, and no weather feed is needed. What the weather does is decide what it looks like: clouds lit from the side, a halo in thin ice cloud, a glow in haze, stars washed out.

| File | Content |
|---|---|
| `01 physics.md` | Position (series to about 2 arcminutes), phase and the tilt of the crescent, size, brightness against phase, colour, earthshine, moonlit sky and cloud, stars, halo and corona, the moon illusion (left out) |
| `02 conditions and what the data knows.md` | What must line up for each effect, what the page's weather values say about it, what is made up |
| `03 simulation and fitted rule.md` | The checks (eclipse alignments, phase, distance), the page-ready numbers, the night-exposure finding, the fitted rules |
| `04 implementation proposal.md` | `js/moon.js` (tested code), shader changes, uniforms, model fields, reading panel, cost, four sample scenes, risks |

Headline findings:
1. Position and phase from a 27-term lunar series: eclipse alignments (Moon-Sun separation at greatest eclipse of four solar eclipses) all within 1.1 to 1.4 arcminutes; perigee distances within 20 km. It costs 0.015 ms per call.
2. Moonlight is 1/398 000 of sunlight at full phase and mean distance (2.5e-6), down to 1/11 at quarter. In the page's units the page's night floor is already about 460 times brighter than a physically scaled moonlit sky, so the Moon must be given a stated display gain (about 300, "a long exposure") or it would be invisible. Everything about the Moon then keeps its physical ratios (cloud against sky, glow against sky, phase against phase).
3. The existing exposure rule needs no change at night: it is already clamped at 110 and the Moon adds only about 14% to its `scene` term.
4. The same sky machinery can draw the moonlit sky by running `sky()` with the Moon as the light; the Sun's call can be dropped once the Sun is below -8 degrees, so the steady cost is zero extra.
5. The crescent needs no angle: shading a sphere with the true Sun direction gives the right shape and tilt (checked: lit area matches the illuminated fraction to 0.5%, the lit centroid matches the bright-limb angle to 0.1 degree). `limbAngle` is for the reading panel only.

Sources: Meeus, *Astronomical Algorithms* ch. 47 (lunar position) and ch. 48 (phase); Allen, *Astrophysical Quantities* (lunar magnitude vs phase angle); Krisciunas and Schaefer 1991 (moonlit sky brightness); Minnaert, *Light and Colour in the Open Air*; Lynch and Livingston, *Color and Light in Nature* (halo, corona); Walker, *The Flying Circus of Physics*. Numbers are rounded; none is a measurement made by this project.
