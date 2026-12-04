# 03 Simulations and changes

## What was computed
Python with numpy, scripts not kept (project rule). Drop-size mixes of Marshall–Palmer rain and Gunn–Marshall snow were integrated over size to give extinction, the mean sizes and the fall speeds in `01` and `02`. Fall speed uses `9.65 − 10.3 exp(−0.6 D)` for drops over 0.9 mm and `4.0 D^0.67` below (rate check: the mix reproduces its own rain rate to within 25%, as the fits are only approximate).

## The shader's old values beside the physics
| Item | Old | Physics | Verdict |
|---|---|---|---|
| Rain extinction at 0.25 mm/h | 0.14 per km | 0.15 | fine |
| Rain extinction at 1 mm/h | 0.20 | 0.36 | too thin |
| Rain extinction at 4 mm/h | 0.41 | 0.87 | too thin by 2× |
| Rain extinction at 16 mm/h | 0.42 (capped) | 2.1 | too thin by 5×: heavy rain was a veil, not a wall |
| Snow extinction at 0.5 mm/h | 0.33 | 2.2 | too thin by 7× |
| Snow extinction at 2 mm/h | 0.54 | 4.9 | too thin by 9×: snow looked like thin rain |
| Slant, rain, wind 5 m/s | 0.42 | 0.6 to 1.3 | too upright |
| Slant, snow, wind 5 m/s | 0.42 (same as rain) | 3 to 5 | too upright by 10× |
| Snow fall speed near the lens | about 2 × slower than rain | about 5 × slower | speed ratio too small (kept; flakes also drift sideways) |

## What changed in the page (0.8.2)
- **Extinction** now comes from the fits: rain `0.364 × R^0.63`, snow `3.33 × R^0.56`, sleet the mean of the two, in km⁻¹ (rain capped at 6, snow at 9). The hand-set "How hard" slider maps to 0.1 to 30 mm/h. Heavy rain is now a solid curtain; snow is a whiteout at moderate rates.
- **Slant** is wind ÷ fall speed: rain `3.9 × R^0.12` m/s (×1.15 for showers), wet snow 1.6, dry snow 1.0, sleet 3.5; wind is the mean of the ground wind and the wind near 1.5 km; capped at 4. Snow now streams sideways.
- **Near-lens flakes** now slant with the wind; rain slant near the lens is capped at 1.5.
- **Rain type** chooses the rainbow's drop-size row (`../rainbow/06 simulations.md`).

## Seen in the renders
- 3 mm/h steady rain: dense slanted streaks under a dark sky, shafts merging into a grey wall at distance.
- 3 mm/h snow (the same sky at −3 °C): near whiteout, flakes slanting with the wind.

## Added in 0.8.3
Wind is no longer a constant slant: gusts, lulls and direction swings, from `04 wind and gusts.md`.

## Not done
- Rain and snow sound; wet ground (darkening, puddle reflection); splashes; snow settling on the ground.
- A convective rain mix with its own larger drops (only the fall speed is raised).
- Rain intensity varying inside a shaft (cores and edges); hail.
- The extinction numbers describe loss of light, not the brightness of rain lit by a bright sun, which brightens the shaft.
