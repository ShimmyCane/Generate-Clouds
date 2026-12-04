# 01 Physics of lightning and thunder

Numbers are typical values from the references named in `00 README.md` (quoted from memory; "check" marks the ones to verify).

## Flash types
| Type | What | Share |
|---|---|---|
| Cloud-to-ground (CG) | Channel from the cloud to the ground; mostly negative (about 90 percent of CG), positive ones are fewer but stronger and last longer | 15 to 35 percent of all flashes at mid-latitudes |
| Intracloud (IC) | Stays inside the cloud (between the upper positive and lower negative charge); lights the whole cloud, no ground channel visible | 65 to 85 percent |
| Cloud-to-cloud / cloud-to-air | Leaves one cloud, enters another or the clear air ("anvil crawlers" run under the anvil) | a few percent; counted with IC |

Latitude: the IC:CG ratio Z follows Prentice and Mackerras 1977 as Z = 4.16 + 2.16 cos(3 lat) (check): 6.3 at the equator, 5.2 at 20 degrees, 4.2 at 30, 2.6 at 45, 2.0 at 60. Observed values vary a lot by storm and region (1:1 to 10:1), and the ratio can fall in severe storms. CG fraction = 1 / (1 + Z).

## A CG flash, step by step
- **Stepped leader**: a faint, branching channel feels its way down in steps of about 50 m, a pause of about 50 microseconds between steps, average speed about 2e5 m/s, lasting 10 to 30 ms. Faint, usually seen only as a slight swell of the cloud glow.
- **Return stroke**: when the leader nears the ground a wave of current runs up the channel at about 1e8 m/s (a third of the speed of light). Peak current about 30 kA for the first stroke (median), about 12 kA for later strokes. This is the bright flash, about 50 to 100 microseconds long at peak.
- **Multiple strokes**: 3 to 4 strokes per CG flash on average (range 1 to 20 or more), about 15 percent single. Gap between strokes 40 to 80 ms (geometric mean about 60 ms). First stroke brightest; later strokes about 40 percent as bright (current ratio).
- **Continuing current**: in about 30 to 50 percent of flashes a steady current of 100 to 1000 A flows for 40 ms to a few hundred ms after a stroke: a dimmer, steady glow between the pulses.
- **Whole flash**: 0.2 to 0.5 s (can reach 1 s or more). To the eye this is flicker, because 15 to 20 Hz repeats are the most visible rate. IC flashes last 0.2 to 0.5 s as many weaker pulses (K-changes, about every 10 to 30 ms) with no big return stroke.

## Channel shape
- Diameter of the hot core about 1 to 2 cm; the bright "bolt" you see is glare 10 to 100 m wide; an exposed photograph spreads it wider.
- Length: cloud base to ground 1 to 5 km; the in-cloud part of a CG flash is 5 to 10 km or more, often horizontal at 5 to 8 km height (charge layers). IC flashes: horizontal extent 5 to 15 km typical, "megaflashes" over 100 km.
- Tortuosity (path length divided by straight-line length): about 1.2 to 1.5 for a single strand (check); kinks on 10 to 100 m scales, bends on km scales.
- Branching: the leader branches downward (many small branches, tens to hundreds of metres to km long), mostly in the lower third of the channel; in-cloud channels branch in all directions.
- Fractal dimension: box-counting of photographs gives about 1.2 to 1.5 in the literature (check); about 1.3 to 1.4 is the commonly quoted value for a whole branched flash seen on a photograph. A single strand with small kinks has a lower value (about 1.1). The simulation in `03` shows this: a strand with tortuosity 1.25 has D = 1.1; a branched tree seen from the side has D = 1.2; both are below the literature range because the sampling range is short.
- Colour: the channel reaches 30,000 K at peak (about 5 times the sun's surface). A blackbody that hot is blue-white; photographs show white to blue-white with pink or red fringes (hydrogen-alpha at 656 nm) at the edges. Distant flashes turn yellow-orange because blue is scattered out (Rayleigh optical depth at 450 nm is 2.2 times that at 550 nm); rain and haze add more.

## Light on the cloud
- The cloud is lit from inside: the channel is surrounded by cloud, light diffuses outward, and the lit region is a glow several km across (the page uses a Gaussian with 1/e radius 5.5 km). Sheet lightning is an IC or distant CG flash whose channel is hidden: you see only a broad glow on the cloud.
- Time structure: the glow follows the channel current within about a millisecond; the cloud smears pulses to about 10 to 30 ms.
- How bright: a nearby CG flash gives of the order of tens of lux at 1 km (estimate; no reliable source in this session; check). Light from a point source falls as 1/r^2. The page needs only the ratio to ambient light: flash illuminance at 1 km of about 100 lux (peak, for a bright stroke) is used as the fitted constant in `03`. Ambient light: clear noon 1e5 lux, storm noon about 1e4, sunset about 400 (storm about 40), civil twilight end (sun 6 degrees down) about 3, nautical twilight end (12 down) 0.02, night without moon 0.001. So by day a flash is invisible except for the bolt itself; at dusk a flash 10 km away adds about 1 lux, a third of the ambient light; at night it is overwhelming.

## Flash rate
- A typical thunderstorm cell: 1 to 10 flashes a minute (total, IC plus CG). Severe or supercell storms: 20 to 60 a minute; extreme up to 200 or more, with a "lightning jump" before severe weather.
- Scalings: Price and Rind 1992 found flash rate rising as about the 5th power of cloud-top height (continental); Deierling and Petersen 2008 found it rising with the volume of strong updraft and the ice mass; Romps et al. 2014 found the flash count scales with CAPE times precipitation rate, which is the most easily available proxy here. Hail (codes 96 and 99) means large ice flux, so more flashes.
- Flashes cluster in time (bursts of activity), not an even tick.

## Distance and sound
- Speed of sound c = 331.3 sqrt(1 + T/273.15) m/s, about 331 + 0.6 T. At 20 C, 343 m/s (2.9 s per km); at 0 C, 331 m/s (3.0 s per km); at 35 C, 352 m/s. The rule "3 s per km" is good to 3 percent at normal temperatures. Wind and temperature layers change it by a percent or two more. Light takes 3 microseconds per km: ignore.
- Flash-to-bang counts the time to the first sound, which comes from the nearest point of the channel, so it gives the distance to the nearest part of the flash.
- Thunder duration: sound from different points of the channel arrives at different times: the span of path lengths divided by c. A long, tortuous, branched channel several km high and 5 to 15 km wide gives 5 to 30 s. Near (under 1 km) there is a sharp crack (a few ms, from the nearest tortuous segment), then rumble. Far, the crack is gone and a long rumble remains.
- Frequency content: near flash is broadband with energy from 20 Hz to several kHz; the heating shock wave begins as an N-wave of about 5 to 20 ms. Far thunder is mostly 20 to 120 Hz. Air absorption (ISO 9613-1, 20 C, 70 percent humidity) in dB per km: 63 Hz 0.1, 125 Hz 0.38, 250 Hz 1.1, 500 Hz 2.4, 1 kHz 4.1, 2 kHz 8.8, 4 kHz 26, 8 kHz 117. Over 10 km the 2 kHz crack loses 88 dB; the 100 Hz rumble loses 3 to 4 dB.
- Level: pressure falls as 1/r from spreading (-6 dB per doubling) plus absorption. Ground effect and refraction (sound bends up in a normal atmosphere; shadow zone) and terrain shorten the range.
- Audible range: typically 15 to 25 km; seldom beyond 30 km. Flashes beyond that are seen but not heard ("heat lightning"; the storm is real, just too far). Wind noise and rain mask thunder.
