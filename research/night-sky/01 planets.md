# 01 The planets: where they are, how bright, how they would look

## Why
The night sky on the page has stars (288 bright ones), constellation figures and, from the Moon folder, the Moon. The five naked-eye planets are the bright points that do not sit in the star pattern: they move against it, they are often the brightest thing after the Moon, and their places follow from date and place alone, as the Moon's do. Like the Moon, they need no weather feed; the weather only decides whether cloud hides them.

## What the physics is
**Magnitudes.** The scale is logarithmic: five magnitudes is a factor of 100 in light, so one magnitude is about 2.5 times. Lower is brighter. The Sun is -26.7, the full Moon -12.7, Venus at its brightest about -4.7, Jupiter at opposition about -2.8, Mars at a close opposition between -2 and -3, Saturn near 0 to +1, Mercury between about -2 and +5.

A planet's magnitude is its distance-and-phase law: m = m0 + 5 log10(r * D) + f(phase angle), where r is the distance from the Sun, D the distance from Earth (both in AU) and the phase angle is the Sun-planet-Earth angle. The 5 log10(r D) term is the geometry: a planet at half the distance is four times brighter in flux. The phase term is the lit fraction (Venus and Mercury lose most of their light as they go to a crescent). Saturn adds the rings: their tilt towards Earth changes its brightness by up to about a magnitude over the cycle.

**Phase of Venus and Mercury.** The inner planets show a full cycle of phases like the Moon. Seen from Earth they are near-new at inferior conjunction (between Earth and the Sun), when they are closest and thin, and near-full at superior conjunction (behind the Sun), when they are farthest and small. Between, they are at their greatest elongation and at their brightest for Venus: a crescent at a phase angle of about 120 degrees, at roughly 40 degrees from the Sun, a few weeks before or after inferior conjunction. Mercury is never far from the Sun (at most about 28 degrees) and so is seen low, in twilight.

**Phase of the outer planets.** Mars, Jupiter and Saturn never show more than a very small phase angle from Earth (Mars at most about 47 degrees in phase at extremes of its orbit; Jupiter and Saturn under about 12), so they look full.

**Colour.** Each planet is reflected sunlight. Venus is covered in bright sulphuric-acid cloud (white to yellow-white to the eye). Mars is dust, reddish-orange. Jupiter's bands are cream and buff. Saturn is pale gold, dimmer than its rings suggest. Mercury is grey-buff. The page's colours are chosen by eye for the naked-eye look, not measured here.

**Twinkling.** A planet's angular size is small (Venus at most about a minute of arc, Jupiter about 50 seconds, Mars under 25 seconds at a close opposition), so at the page's scale each is a point source, like a star. Scintillation from the air is the same kind as a star's: the eye sees the same flicker, and it is stronger low down. The page should therefore give planets the same twinkle as stars and no more; a planet does not twinkle more than a star of the same brightness.

**What the eye sees.** A naked-eye planet is a steady, bright, unflickering point in the sky (a star twinkles, a planet less so at high altitude) that moves a degree or more a week against the stars. Venus and Jupiter are easy to pick out; Mars is recognised by colour; Saturn is a yellowish steady point; Mercury is hard, low in twilight. None of the planets' discs or phases is visible without a telescope (Venus's crescent needs one) and the page does not claim to show them.

## What the data knows
Only the date, time and place. The planets' positions depend on the date and time (UTC) and the latitude and longitude to convert them to altitude and azimuth; nothing else. The place is an argument to the module and nothing in the module knows where the page is. Cloud cover, haze and the Moon's glow are the weather and sky parts of the picture, not part of the planets' data.

## What the module does
`js/planets.js` (no edits to other files), exported as `GC.Planets`:
- `GC.Planets.pos(utcMs)`: for Mercury, Venus, Mars, Jupiter and Saturn, the geocentric right ascension and declination (degrees, of date), ecliptic longitude and latitude, geocentric distance, heliocentric distance, elongation (signed, east positive), phase angle and apparent magnitude.
- `GC.Planets.list(utcMs, lat, lon)`: the same five with altitude and azimuth (azimuth from north through east, as `js/moon.js` and `js/stars.js`); no refraction, no parallax.
- `GC.Planets.magnitude(...)` exposed for tests.

Method: Paul Schlyter's low-precision Keplerian elements (for each planet, node, inclination, argument of perihelion, semi-major axis, eccentricity and mean anomaly, each linear in days since 2000 Jan 0.0), Kepler's equation solved by Newton's method, the Earth's orbit from the Sun's elements, then the vector sum to geocentric ecliptic coordinates and a rotation by the obliquity of date (Meeus 22.2). Magnitudes: Meeus ch. 41 formulas (Mercury, Venus, Mars, Jupiter; Saturn with the ring term from the Earth's latitude relative to the ring plane). No perturbation terms.

Frame: RA and Dec are of date (mean equinox of date). A J2000 value differs by about 0.35 degree in RA in 2026 from precession, so any comparison with JPL must use the same frame.

## Rendering plan (not built)
1. Position: each planet is a point at the RA/Dec from `list()`, placed into the sky picture the way `js/stars.js` places stars (same altitude-azimuth mapping, same north-east-south-west layout). Only planets above the horizon are drawn.
2. Brightness: flux relative to a magnitude-0 reference: F = 10^(-0.4 m), in the same units the stars use, so a magnitude 1 planet is exactly as bright as a magnitude 1 star in the same sky. Planets are not given extra brightness.
3. Colour: one fixed colour per planet (Mercury grey-buff, Venus white-yellow, Mars orange-red, Jupiter cream, Saturn pale gold), applied as a tint on the point.
4. Position on the ecliptic: planets lie within about 8 degrees of it (see checks). The sky picture needs no special handling; the ecliptic is only a reading aid.
5. Twinkle: the same as stars; no extra scintillation term.
6. Daylight: a planet fades with the sky's brightness as stars do; below the same sun-elevation threshold as the stars it is not drawn.
7. Reading panel: one line per visible planet (name, magnitude, altitude, azimuth) with "not visible through clouds" as the only weather caveat.

Shader uniforms (names only): `uPlanetCount` (int), `uPlanetDir` (vec3 array, 5), `uPlanetFlux` (float array, 5), `uPlanetTint` (vec3 array, 5), `uPlanetVisible` (float, the same sun-elevation factor the stars use). If the planets are written into the star picture instead (point 1), no new uniforms are needed and only `uPlanetVisible` is dropped.

## Checks and numbers
"run" = measured with the module in Node (scratch scripts outside the repo). "literature" = a value I recall from published tables; not checked here.

| Check | Result | Status |
|---|---|---|
| Venus greatest eastern elongation, 2020-2035 (10 maxima) | 45.39 to 47.19 degrees | run; literature about 45.4 to 47.3 (memory) |
| Venus greatest western elongation, 2020-2035 | 45.78 to 46.95 degrees | run |
| Venus successive eastern maxima spacing | 582 to 586 days, mean 583.8 | run; synodic period 583.9 days |
| Venus nearest the Sun (inferior conjunction) 2020 | at 2020-06-03 19:00 UTC, elongation -0.48 | run; date from memory (June 3, 2020), agreement within about a day |
| Venus brightest, 2020-2035 | -4.67 at 2021-12-07 (distance 0.386 AU, phase 123 degrees) | run; literature about -4.6 to -4.9 (memory) |
| Mercury greatest elongation, 2020-2035 | 17.85 to 27.82 degrees | run; literature about 18 to 28 (memory) |
| Mercury distance range | 0.549 to 1.452 AU | run |
| Jupiter oppositions (phase near 0, distance about 4 AU) | 2020-07-14 -2.75; 2021-08-19 -2.88; 2022-09-26 -2.94; 2023-11-03 -2.92; 2024-12-07 -2.82; 2026-01-10 -2.68 | run; dates match published oppositions (memory); magnitudes -2.68 to -2.94, inside the stated -2.5 to -2.9 range apart from 2022 at -2.94 |
| Mars opposition 2020 | 2020-10-14 02:00 UTC, distance 0.419 AU, magnitude -3.42 | run; date within a day of the published Oct 13 (memory); magnitude about 0.8 too bright against the -2.6 I recall: OPEN (see below) |
| Mars magnitude 2018-07-31 | -3.57 | run; about 0.7 too bright against the -2.8 to -2.9 I recall: OPEN |
| Saturn oppositions | 2020-07-21, 2021-08-02, 2022-08-14, 2023-08-27, 2024-09-08, 2025-09-21 (0.80 mag), 2026-10-04 | run; dates match memory |
| Max geocentric |ecliptic latitude| 2020-2035 | Mercury 4.97; Venus 8.63 (2033-03-17, at close approach); Mars 6.05; Jupiter 1.63; Saturn 2.78 degrees | run; Venus exceeds 8 only near close approach (geometry: its distance then is 0.265 AU) |
| Distance ranges | Venus 0.265 to 1.735 AU; Mars 0.380 to 2.675; Jupiter 3.950 to 6.454; Saturn 8.042 to 11.034 AU | run; closest Venus and Mercury distances agree with the known minima (about 0.26 and 0.55 AU) |
| Ra and Dec ranges | all within 0 to 360 and -90 to 90 over 2020-2035 | run |
| Position against JPL Horizons, 0.1 degree target | not measured | not reached: the sandbox proxy refused the Horizons host, so no reference table was pulled |

**Maximum error I can honestly claim:** none against JPL. The internal checks (elongation extremes, synodic spacing, opposition dates, distance minima) are consistent with the literature values I recall, to within the uncertainty of my memory of those values (about a day in dates, a few tenths of a degree in elongation). The orbital method omits perturbations; I expect errors of arcminutes for the inner planets and possibly a few tenths of a degree for Jupiter and Saturn over 2020-2035, but that is an estimate, not a measurement.

**Open issues**
- Mars magnitude: the Meeus form as I recall it, -1.52 + 5 log10(r D) + 0.016 (i - 50), adds about -0.8 magnitude at zero phase (brighter), which makes Mars too bright near opposition against what I recall of published values. Either my recall of the coefficient is wrong or the form is. Needs the book's text before the page uses Mars's magnitude.
- Saturn: the 0.044 DeltaU term is left at zero; the ring term uses the Earth's latitude relative to the ring plane (Saturn pole from the IAU values in Meeus). Effect up to about 0.1 magnitude, not measured.
- Venus's brightest value (-4.67) is within the commonly quoted range, but its phase term is from the same recalled formula.

## What is not done
- No comparison with JPL Horizons (blocked by the proxy in this session). This is the first thing to do when the host is allowed: pull a table for each planet for a dozen dates (2020, 2025, 2030, 2035) and fill the "run against Horizons" column.
- No perturbation terms (Jupiter-Saturn great inequality, planetary mutual pulls), no VSOP87 series.
- No refraction or parallax in the altitude and azimuth (a planet's parallax is under 0.02 degree).
- No planetary discs, rings, moons, phases through a telescope, or the rise and set times (the Moon folder's `events()` pattern can be copied later).
- No rendering: the picture and the uniforms are a plan only. `js/shader.js`, `js/stars.js` and the other files are unchanged.

## Sources
- Meeus, Jean, *Astronomical Algorithms* (2nd ed.), ch. 22 (obliquity), ch. 33 (planetary positions, as the planning brief names it), ch. 41 (planetary magnitudes).
- Schlyter, Paul, *How to compute planetary positions* (his Keplerian elements for the major planets and the Sun; the element values are from memory of his table and are not checked against the printed page here).
- Mallama, Anthony and Hilton, James, "Computing apparent planetary magnitudes for The Astronomical Almanac" (2018): not used, noted as the newer alternative for the magnitudes.
- JPL Horizons (the reference the planet positions are to be checked against; not reached in this session).
- The published dates and magnitudes quoted above (oppositions, Venus and Mercury extremes, Venus inferior conjunction) are from memory and are marked as such in the checks table.
