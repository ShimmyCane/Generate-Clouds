# Twilight: conditions, and what the page's data knows

## What must line up for each effect
| Effect | Needs | Window |
|---|---|---|
| Earth-shadow band (blue-grey) low on the antisolar side | clear low antisolar sky, sun 1-5 deg below the horizon, flat or distant horizon | d 1-5; edge at 2.5 deg elevation (d 1.5), 6 deg (d 3), 13 deg (d 4.5) |
| Belt of Venus (pink above it) | the same, plus unclouded air above the shadow | brightest d 1.5-4; pink R/B 2-3.6 |
| Purple light | clear zenith (ozone blue) plus a red glow on the sun side, low haze | d 1-4 |
| Red/orange glow near the sunward horizon | clean slant path; haze strengthens and widens it | d -3 (sun up) to +8 |
| Red-lit cloud undersides after sunset | cloud exists at the right height, nothing between it and the sunward horizon | low cloud d < 2 (overhead), mid 3, high 4-4.5, sunward-horizon clouds 3-7 |
| Alpenglow | terrain or cloud high above a shadowed ground | d 0-4 |
| Second glow (volcanic) | stratospheric aerosol | d 3-6; not in data |

Rarity: the belt needs a clear antisolar sky and a clear horizon. A cloud deck on the east horizon hides the shadow; broken low cloud darkens the belt; cirrus lit red gives the best sunward colours. Low cloud overhead goes dark within 2 deg of the sun setting. At the equinox the sun sinks 15 deg x cos(lat) per hour, so 2 deg takes 8 minutes at the equator, 11 at 45 deg, 16 at 60 deg. The far sunward clouds last 15-30 minutes longer: the colour show is mostly in the gap between those times.

## Twilight length (latitude, season)
At the equinox the sun sinks 15 deg x cos(lat) per hour, so 6 deg (civil twilight) lasts 24 minutes at the equator, 34 at 45 deg, 48 at 60 deg (the literature quotes about 21-22, 31 and 46 minutes; the difference is mostly how the start is defined). Near midsummer at 45 deg it is about 40 minutes; where latitude plus declination exceeds 72 deg astronomical twilight never ends, and above about 60.5 deg there is no civil darkness near the solstice (white nights). The page already finds the sun's height from `Sun.pos`, so it knows the length for any place and day; the 24-hour timeline shows it.

## What the weather data gives (Open-Meteo values read by `js/skymodel.js`)
| Need | Data | How the model gets it | Verdict |
|---|---|---|---|
| Aerosol / haze | `aod` (aerosol optical depth), `pm25`, `vis`, `rh`, `dust` | `hz = 0.6 + aod x 6.5` (clamped 0.4-30), tint from pm2.5 and dust, humid air raises it | Good for the Mie term. Computed: twilight is nearly insensitive to haze 0.6-3 (belt R/B within 6%, luminance within 10%). Heavy dust and smoke dim and redden the low sun; hz above 10 should dim the belt |
| Ozone | none | fixed profile in `sun.js` / shader (triangle 10-40 km at 25 km peak, typical of 300 DU) | Assumed; ozone varies 220-450 DU with latitude and season (more at high latitude in spring), changing zenith blue slightly. Not from data |
| Cloud heights | LCL from t and td, freezing level `frz`, latitude for tropopause | `lowBase`, `midBase = frz + 0.5` (2.5-5.5 km), `highH = tropopause - 2.5` (about 6 km at the pole, 13 km at the equator) | Good enough: they set when each layer goes dark (table in 01 section 5) |
| Cloud cover by layer | `low`, `mid`, `high` | existing | Decides what is lit; an overcast layer hides the sunward colour |
| Humidity | `rh` | haze growth above 85% | Humid air gives a wider, softer horizon glow |
| Latitude / season | place and date | `Sun.pos` | Twilight length and the sun's angle to the horizon (steeper at the equator: shadow rises faster) |
| Stratospheric aerosol / volcanic layer | not in Open-Meteo | none | Made-up if shown; keep a hand-set option (Adjust) and the reading-panel label "Made-up" |
| Alpenglow on terrain | `terrain.js` height map | existing sun colour at the terrain's height | Needs the sun colour at the terrain height, the same table as for clouds (design in 03) |

## Where the page is blind
- The sun's light for a cloud is one number per layer (`uSun0`, `uSun1`, `uSunC` from `Atmo.sunAt` straight above the camera). A cloud at the sunward horizon is really lit up to 3-7 deg of depression longer than the same cloud overhead. The page darkens every cloud at once.
- There is no refraction: low clouds lose their sunlight about 1 deg of depression early.
- The Earth's shadow edge is smoothstep(RE-3, RE+9) on the distance from the axis, a 12 km wide ramp centred 3 km up. Low clouds are dimmed even at d 0.
