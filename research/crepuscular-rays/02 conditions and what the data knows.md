# 02 Conditions and what the page's data knows

| Condition | Needed | Open-Meteo / model field | Verdict |
|---|---|---|---|
| Broken cloud, gaps | low-layer cover about 15 to 90% | `cloud_cover_low` (hourly %, model grid, not gaps); `wx.low`, `covLow` in `js/skymodel.js` | Cover is known; **where the gaps are is not**. The drawn clouds (seeded by place and day, `ov.shuffle`) supply every gap and edge |
| Cloud base height | 0.5 to 4 km | `lowBase`, derived from temperature minus dew point and model levels (`js/skymodel.js`) | Known roughly |
| Sun low, not blocked | 2° to 30°; line to the sun open through a gap | `js/sun.js` (exact); sun blocked or open is decided by the drawn clouds at each point (`sunReach`) | Elevation exact; openness drawn |
| Haze | vertical AOD 0.1 to 0.8 | `aerosol_optical_depth` (CAMS, 0 to about 3), `pm2_5`, `dust`; `visibility` (m, capped about 24 km in the feed); `relative_humidity_2m` | Known: this is the best-informed input. Model already turns it into `hz` (`0.6 + 6.5 AOD`, ×(1+(RH-85)/20) above 85% RH, ≥18 in fog) |
| View direction | within 40° of the sun (crepuscular), or opposite (faint) | camera heading, chosen by the user | Not data; the user chooses |
| Long clear path | tens of km | `visibility` | Weakly known; cap at 40 km in the shader |
| Wind | shafts drift and swirl as clouds move | wind aloft per layer | Gives motion for free with the existing cloud drift |
| Rain veil | rain shafts count as haze | `precip`, `code` | Existing veil already uses `sunReach` |

## What the drawn clouds must supply
Everything that gives shape: the position and width of each gap, the sharpness of the cloud edge, the thickness of the cloud (a thick cloud at a low sun has a long slanted shadow cut by its own sides). The page cannot know whether a real gap exists at an exact place; it can only say whether the conditions (cover, haze, sun) make shafts plausible, then let the drawn layer cast them. That is the same split as the rainbow: the model gates, the shader's cloud function shapes.

## What the data cannot say (label "Made-up" where it matters)
Gap positions and widths, cloud edge sharpness, whether a particular sunset has rays. The reading panel should say so. Nothing here is "Made-up" in the tornado sense (rays are real and forecastable in kind), but their placement is invented.

## A finding about the page's haze
The page's air haze is physically thin for horizontal rays. In `js/shader.js` the Mie extinction at the ground is `BM × uHaze × 1.15` = 4.6e-3 × hz per km. With AOD 0.2 (hz 1.9) that is 0.0087 per km, giving a visibility of about 450 km, against about 20 to 25 km in reality (surface extinction τ/H = 0.13 per km). The sky colour is tuned for the vertical view (the cumulative column is small either way), and the ground fog uses `uFogK` (also about 0.01 per km). So the existing haze would draw shafts about 15 times too faint. **The shaft pass must use its own extinction** from the optical depth (τ/1.5 km), not `airExt`. Changing `BM` itself is out of scope: it would change `js/sun.js` and the shader together (CLAUDE.md rule) and recolour the whole sky.

## Variety
- Sun in front, low: strong gold fans converging on the sun (the classic picture).
- Sun hidden behind a cloud edge: fan still points at the sun's direction.
- Sun high (30 to 50°): short vertical streaks under cumulus, weak.
- Looking away from the sun: faint parallel bands converging low on the opposite horizon.
- Dense haze or smoke: red sun, short soft shafts, low contrast.
- Clean air: faint blue shadows only.
- Broken cumulus over water in the afternoon: bright, short, pointed "sun drawing water" shafts.
