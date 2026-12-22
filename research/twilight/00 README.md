# Twilight colours: research folder (2026-12-04)

Why: after sunset the page already draws an Earth-shadow smoothstep, ozone and a blue fill, but a first measurement (file 03) shows the antisolar sky has no visible Earth shadow (shadow floor 2.8-5.7x too bright at sun -3 to -4.5 deg, and reddish where the real shadow is blue-grey), and low clouds lose their sunlight about 1 degree of sun depression too early. This folder works out the physics, what the weather data can say, and a small fitted correction.

| File | Content |
|---|---|
| `01 physics.md` | Earth-shadow geometry, Belt of Venus, Chappuis ozone, alpenglow, cloud lit limits by height, aerosol layers, colours and brightness by sun depression (+6 to -18 deg) |
| `02 conditions and what the data knows.md` | What must line up, what Open-Meteo gives (aerosol optical depth, humidity, latitude, cloud heights), what is Made-up |
| `03 simulation and fitted changes.md` | The reference calculation, where the page departs, the fit, exact proposed changes, reading-panel wording, 4 sample scenes |
| `04 built.md` | What was built in 0.9.4 and how it looked |
| `05 the red ozone number.md` | Why dusk skies were mauve, the full-spectrum check, and the corrected red absorption (0.9.15) |

Sources are standard references: Hulburt (1953, J. Opt. Soc. Am. 43) on twilight sky colour and ozone; Rozenberg, *Twilight* (1966); Minnaert, *Light and Colour in the Open Air*; Lynch and Livingston, *Color and Light in Nature*; Bohren and Clothiaux, *Fundamentals of Atmospheric Radiation*; Lee, applied-optics papers on twilight colours; the WMO Cloud Atlas for heights and names. Numbers marked "from the literature" are rounded recollections of these, not measurements made here. Numbers marked "computed" come from the reference run in file 03 (Monte Carlo of the page's own air, black ground, no refraction; and a refracted ray trace for clouds). The look stays physical: no film's or living artist's style.
