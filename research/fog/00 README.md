# Fog: research folder (2026-12-04)

Why: the page draws "fog" today as a haze multiplier (`hz = max(hz, 18)` when the weather code is 45 or 48) and a low stratus deck at 30 m. At hz 18 the extinction is about 0.06 per km (a visibility of about 65 km), while real fog is 4 to 40 per km (visibility 1 km to 100 m). So the page has no fog that you can see. This folder works out what fog is, which parts the weather data can say, a small fitted rule, and a way to draw it: a flat-topped layer at one altitude that fills the valleys first, burns off in the time lapse, and looks right from inside and from above.

| File | Content |
|---|---|
| `01 physics.md` | Fog types, the conditions, droplet size, water content, extinction and visibility, depth, burn-off, light from above and from inside, fogbow |
| `02 conditions and the data.md` | Which conditions the page's data knows, which are guessed, which are made up |
| `03 simulation and rule.md` | The simulation results, the fitted rule, GLSL pseudo-code, uniforms, cost, reading-panel wording, four sample scenes |

Sources are standard references, quoted from memory and rounded; none is a measurement made by this project: Roach, Brown, Caughey, Garland and Readings (1976, the Cardington radiation-fog study); Gultepe, Tardif, Michaelides and others (2007, "Fog research: a review of past achievements and future perspectives", Pure and Applied Geophysics); Tardif and Rasmussen (2007, fog types at New York City); Kunkel (1984, visibility from liquid water content); Koschmieder (1924, visibility from extinction); Wallace and Hobbs, *Atmospheric Science*; the WMO definitions of fog (visibility below 1 km) and mist (1 to 5 km); Lynch and Livingston, *Color and Light in Nature* (fogbow). The Monte Carlo and the fits are in the session scratchpad, not in the repo (project rule).
