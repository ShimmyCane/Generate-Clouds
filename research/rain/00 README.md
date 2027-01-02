# Precipitation: rain and snow (research, 2026-12-04)

Why: the first rain and snow in the page were tuned by eye and treated rain, sleet and snow almost alike. This folder works out what the physics says, runs numbers from standard drop-size and flake-size models, compares them with what the shader did, and records what was changed.

| File | Content |
|---|---|
| `01 rain.md` | Drop sizes, fall speed, extinction (how much light a rain shaft stops), slant |
| `02 snow and sleet.md` | Flake size and fall speed, extinction, slant, wet and dry snow, sleet, freezing rain |
| `03 simulations and changes.md` | The numbers computed, the shader's old values beside them, and the new rules |
| `04 wind and gusts.md` | How wind comes in surges and lulls, the gust simulation, how the rain leans and flicks with them |
| `05 sunlight on rain.md` | How bright rain looks in sun: the Mie phase lobe against the old rule, and the fix |
| `06 rain from the clouds, wet ground and streaks.md` | Rain read from the clouds themselves, wet ground and puddles, streak length from fall speed, a grey curtain (2.5.0) |

Standard models used: Marshall and Palmer 1948 (rain drop sizes), Gunn and Kinzer 1949 and Atlas and Ulbrich 1977 (drop fall speed), Gunn and Marshall 1958 (snow size mix), Rasmussen et al. 1999 (visibility in snow), Koschmieder's visibility law (visibility ≈ 3.9 ÷ extinction). Numbers are rounded; none is a measurement made by this project.
