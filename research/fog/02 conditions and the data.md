# 02 Conditions and what the page's data knows

## What the page already reads (js/weather.js, checked 2026-12-04)
Hourly from Open-Meteo: `temperature_2m` (t), `relative_humidity_2m` (rh), `dew_point_2m` (td), `precipitation`, `weather_code` (code), `cloud_cover` and low / mid / high, `wind_speed_10m` and direction, `wind_gusts_10m`, and (extra) `visibility` (vis, metres in the feed, kilometres in `wx`), `cape`, `freezing_level_height`, winds aloft, wind at 100 m (archive). Not read: boundary-layer height, soil temperature, surface sensible heat flux, `shortwave_radiation`, `cloud_cover` of the fog itself. `skymodel.js` already uses: `fog = code 45 or 48` (stratus with its base at 30 m, haze at least 18), `td` for the cloud base (`spread * 125 m`), `vis` for haze (`40 / vis`, 0.8 to 12), `rh > 85` for extra haze. The terrain map (`js/terrain.js`) gives heights on a coarse grid, plus a fine map about 11 km across (`Tn.fineHi`) when loaded; the shader reads it through `terrainH(xz)`.

## The checklist
| # | Condition | Source on the page | Quality |
|---|---|---|---|
| 1 | Moist: `t - td` small (rh high) | `t`, `td`, `rh` per hour | Good for the grid cell. A model cell (about 10 km) averages valley floors and hills, so it under-forecasts valley saturation by 2 to 4 °C |
| 2 | Calm | `wind_speed_10m` (a grid mean) | Fair. Real valley floors are calmer than the grid mean |
| 3 | Clear above | `cloud_cover_mid`, `cloud_cover_high` (not low: the model's low cloud may be the fog itself) | Fair |
| 4 | A long night (hours since sunset) | Computed from `GC.Sun.pos` | Exact |
| 5 | The model already says fog | `weather_code` 45 or 48; `visibility` under 1 km (fog) or 1 to 5 km (mist) | Real, but the model fog is also grid-mean, so it is often missed in narrow valleys and over-predicted over flat wet land |
| 6 | Valley shape (cold pool depth) | Local relief and the valley-floor altitude from the terrain map | Fair (coarse map; fine map when loaded) |
| 7 | Sea, cold sea (advection) | Terrain `land` mask, wind, t vs sea (not read) | Sea temperature is not read: advection fog is inferred from "wind off water, humid, `t - td` under 1.5" only |
| 8 | Water warmer than air (sea smoke) | Not read | Made up: needs a water temperature feed. The marine host (`marine-api`) is already called for waves and could add `sea_surface_temperature` (hourly) in the same request |
| 9 | Fog top altitude, depth, droplet size, LWC | None | Rule-made (fitted in `03`). "Made-up" detail |
| 10 | Burn-off time | Sun height, cloud cover | Rule-made |
| 11 | Inversion lid and where fog ends in the valley | Not in the data | Rule-made: the top is a flat altitude |

## What must be made up (and labelled)
The depth, the top altitude, the droplet size and the exact thickness inside are never in a forecast. The reading panel says so. Two ways in:
- **Reported:** the model says fog (code 45/48 or visibility under 5 km). The data decides that fog exists and often how thick (visibility gives beta directly: beta = 3.9 / V). Only the depth and the top altitude are made up.
- **Allowed:** the model does not say fog but the air could (spread small or the valley cold pool would make it so, calm, clear, long night). The page may show a modest fog in the low ground and says it "could" form; it is labelled a possibility, not a forecast.

## Rarity and variety
Fog is not rare in the right season; it is the combination of a calm clear moist night and the right hour that is. The rule below gives it on about the nights the climatology gives it and gives a different look each hour: thin and shallow at 2 hours after sunset, deep and dense near dawn, mist then lifting after sunrise.

Variety available from the same rule: a valley-floor fog under a high-pressure sky; a fog with only the peaks out; a fog bank at the coast with clear sky inland; mist that thins to haze; a fog so shallow it only rises to knee height (ground fog, depth under 10 m); a lifting fog that turns into low stratus (the old stratus layer takes over as `x` rises).

## Not covered
Ice fog and freezing fog (rime: below about -10 °C the droplets freeze; the page's fog would look the same but sparkle; not drawn); smoke and smog (the haze model does it); dust; mountain cloud on a ridge (upslope fog); fog drip on the ground; the sound of fog; the cold, wet feeling of fog; the "fog horizon" effect over the sea at very low observer height (the planetary curvature is included in the layer intersection but not the optical horizon of a layer under 5 m).
