# 02 Conditions, and what the page's data knows

## What must be true for lightning
1. Deep convection with strong updrafts reaching well above the freezing level (about -10 to -40 C), so that ice, graupel and supercooled water collide and charge (non-inductive charging).
2. Enough ice mass and updraft: roughly cloud top above 7 to 8 km, CAPE above about 500 to 1000 J/kg, and a mixed-phase layer. Very warm, shallow clouds (warm rain) do not make lightning.
3. A charge structure that is big enough to break the air down (field about 100 to 200 kV/m for runaway discharge in the cloud).
Rarity: most clouds never make lightning; of rain-producing clouds only the deepest do. Winter storms and some hurricanes have low rates.

## What the weather feed gives
| Open-Meteo value | Used now? | Meaning for lightning |
|---|---|---|
| `weather_code` 95, 96, 99 | yes: `storm = code >= 95` | thunderstorm (slight or moderate), with slight hail, with heavy hail. The model's own forecast flag, not an observation |
| `cape` (J/kg) | yes (`cape` in `skymodel.js`, defaults to 2000 when code is 95 or more and no value) | energy available for the updraft; the best single input to the rate |
| `precipitation` (mm in the hour) | yes | rain rate in the model cell; correlates with ice flux; a 9 to 25 km grid mean under-reports the core |
| `lifted_index` | no | stability index; negative means unstable; redundant with CAPE |
| `lightning_potential` (J/kg) | no | hourly variable listed by Open-Meteo for some models (the DWD ICON family, check availability and the exact name before use) from the model's own convective scheme. If it can be fetched it would be the best gate, but it is model dependent and may be missing, so CAPE and precipitation stay the fallback |
| `freezing_level_height` | yes (`frz`) | mixed-phase depth; could lower the rate when the cloud top is below about -10 C |
Open-Meteo gives no flash positions, no strike counts, no flash type, no stroke information. Those are never in the feed.

## What is generated (labelled)
- Whether a given hour has lightning: from the data (code, CAPE, precipitation).
- How many flashes a minute: a fitted rule from CAPE and precipitation (`03`). This is "typical for a storm like this", not a forecast of the count.
- **Made-up**: where each flash strikes, whether it is cloud-to-ground or inside the cloud (a latitude statistic, chosen by chance), the branching shape of the channel, the number and spacing of strokes, the brightness of each stroke, and the sound (made in the page; real thunder sounds differ). Tornadoes, waterspouts and microbursts stay "Made-up" as before: no feed carries them.
- The reading panel must say "Made-up" for the flash positions and shapes. It must also keep the "What this is not" note.

## Variety
| Condition | Look and sound |
|---|---|
| Distant storm (over 20 km), dusk or night | No bolt, no thunder heard. Clouds flicker from inside; colour yellow-orange; mostly IC or channel hidden by cloud |
| Mid distance 5 to 15 km, night | Both: bolt (CG) with branches against the lit cloud; IC sheet glow; thunder 15 to 45 s later, deep rumble |
| Near under 2 km | Sharp crack, white-blue channel with branches, whole sky lit; thunder 3 to 6 s after, crack then long rumble |
| Daytime | Bolt is visible (it is far brighter than the sky); cloud glow invisible; thunder as usual |
| In rain | The veil hides the channel's lower half and softens it; sound masked by rain noise (not built) |
| Anvil crawler / cloud-to-cloud | Long horizontal channel under the anvil, bright branching in cloud |
| High cloud top above the camera (from an aeroplane, `cells` preset) | Glow inside towers; no ground channel visible; sprites and jets above (not built) |
