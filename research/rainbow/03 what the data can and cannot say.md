# 03 What the data can and cannot say

| Condition | From the weather feed (Open-Meteo) | In the page today |
|---|---|---|
| 1 Rain present | Yes: precipitation, showers, weather code | Yes: the rain veil (`precipVeil`) |
| 2 Sun height | Yes, from place and time | Yes (`js/sun.js`) |
| 3 Gap toward the sun | **No.** Cloud cover is a percentage per height, not a map | **Made up by the generated cloud shapes.** The shader can trace sunlight through the cloud it has drawn, so a gap exists exactly where the drawn clouds have one |
| 4 Rain on the far side from the sun | No | The drawn rain cells are patches; whether one stands opposite the sun depends on the shapes and where you look |
| 5 Shaft width | No (grid cells are km wide) | The rain patch size comes from the shapes |
| 6 Drop size | Not given directly; the weather code tells showers (large drops) from drizzle (small) and steady rain (medium) | Used: a "vividness" number from the code and rain rate |
| 7 Air clarity | Aerosol and visibility, yes | The haze setting already dims colour with distance |
| 8 Rain around you | Yes, as rain at the place | Reduced bow when rain stands over the camera (it is then a rain scene) |

## The honest limit
The data can say "rain, low sun, broken cloud, showers" (the favourable regime). It cannot say whether a particular direction has a gap. So the page does two things:

1. **Regime check from data** (reading panel): states which conditions the data supports and which it cannot see.
2. **Gap from the drawn sky:** the bow appears only where the page's own clouds let the sun reach the rain. Pressing Shuffle deals different cloud shapes, so the same place and hour sometimes shows a bow and sometimes not. That is the correct kind of rarity, and the reading says that the exact gap is made up.

## What is NOT claimed
- No claim that a bow is visible at the real place and time. Only that the data allows one, and what the drawn sky does with it.
- The reading panel keeps its "What this is not" note.
