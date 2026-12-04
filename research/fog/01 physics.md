# 01 Physics of fog

## What it is
Fog is cloud on the ground: water droplets of 2 to 30 µm radius (most 5 to 15 µm) in air at 100% humidity, thick enough to cut the visibility below 1 km. Mist is the same stuff thinner: visibility 1 to 5 km (the droplets or wet haze particles are fewer or smaller). Above 5 km it is haze or clear air. Because the page's own `hz` is a haze number, fog must be a separate, much denser thing.

## Types and what makes each
| Type | Mechanism | Needs | Depth | Looks like |
|---|---|---|---|---|
| **Radiation fog** | The ground loses heat to space on a clear night; the air touching it cools to its dew point | Clear (or thin high cloud), wind under about 2 to 3 m/s, moist air (dew-point depression under about 2 °C at dusk), a long night | 10 to 50 m ground fog; 100 to 300 m after a long winter night | Forms at dusk in hollows, deepens to dawn, thickest about sunrise |
| **Valley fog** (radiation fog plus drainage) | Cold dense air flows downhill after sunset and pools in basins; the pool is 2 to 6 °C colder than the slopes, so it saturates first | The same, plus relief. An inversion lid keeps it in | Fills the valley to a flat top at one altitude (the surface of the cold pool); ridges and peaks stand above | A level white sea in the valley, peaks as islands |
| **Advection (sea) fog** | Warm moist air blows over a colder surface (cold current, cold sea, snow) and cools to its dew point | Wind of 3 to 10 m/s (it does not need to be calm), air warmer than the surface by a few °C | 100 to 500 m, often topped by a sharp inversion | A wall of fog moving in over the water; the Golden Gate and the Grand Banks |
| **Steam fog / sea smoke** | Cold air over warm water: the water evaporates faster than the air can hold it and the vapour re-condenses in wisps | Water 5 to 10 °C or more warmer than the air; clear cold air, typically below 0 °C | 1 to 30 m, in curling columns | Smoke rising from lakes and rivers on frosty mornings; Arctic sea smoke |
| **Upslope fog** | Air forced up a slope cools adiabatically | Moist flow against terrain | Whatever the hill is | Cloud on the hill (this is just low cloud touching terrain) |
| Frontal / precipitation fog | Rain evaporates into cool air | Steady rain | Varies | Stratus that sinks to the ground (the model's stratus already covers it) |

Radiation and valley fog are the same physics at different scales; the page treats them as one with a terrain factor. Upslope and frontal fog are not separate here: they are the existing low stratus when its base reaches the ground.

## The conditions for radiation fog (what must all hold)
1. **Moist air at dusk:** the dew-point depression `t - td` under about 2 °C (a night can cool 3 to 8 °C in 8 hours, so a depression up to about 4 °C at sunset can fog by dawn in calm clear air; under 1 °C it fogs within hours).
2. **Calm:** 10 m wind under about 3 m/s (best under 2). More wind mixes the cooling through a deep layer so it never reaches saturation near the ground, or lifts the fog into a stratus deck. Dead calm (under 0.5 m/s) gives shallow ground fog, because dew deposition and no mixing keep it thin.
3. **Clear sky:** cloud above reflects the infrared back down and stops the cooling. Cloud cover over about 70% at mid and high levels ends the process.
4. **Long night:** it takes 3 to 5 hours of cooling after sunset to reach saturation. So fog is a night and dawn thing, most frequent in autumn and winter, at its peak in the hour after sunrise.
5. **Humid ground or a source of moisture** (river, wet soil, lake): speeds things up. The page cannot see it.

Frequency (rounded, from the reviews): about 20 to 40 fog days a year for typical lowland inland sites in mid-latitudes; 60 to 100 in the Po Valley, the Central Valley of California and the Swiss plateau in winter; a few per year in dry climates. On a fog-prone winter night with clear calm moist air, the chance of fog is about 50 to 80%, so the rule below is allowed to give "yes" under those conditions rather than rarely.

## Droplets, water content, extinction, visibility
- Droplet radius `r_eff` 5 to 12 µm in radiation fog (grows from about 5 µm early to 10 to 15 µm when mature); 5 to 20 µm in advection fog. Number 50 to 500 per cm³.
- Liquid water content (LWC): 0.01 to 0.4 g/m³. Thin shallow fog 0.01 to 0.05, mature 0.1 to 0.2, dense 0.3 to 0.4.
- Extinction from geometry (large droplets, extinction efficiency 2, so it is the same at all colours: fog is white):

  `beta = 3 LWC / (2 rho_w r_eff)`; in practical units `beta [per km] = 1500 * LWC [g/m³] / r_eff [µm]`.
- Visibility (Koschmieder, 2% contrast): `V = 3.912 / beta`. Check against Kunkel's fit `V [km] = 0.027 / LWC^0.88`: LWC 0.1 g/m³ gives 205 m, the formula with r = 10 µm gives 261 m (same order; a smaller r makes it closer).

| LWC g/m³ | r = 5 µm: beta/km, V | r = 10 µm | r = 20 µm | Kunkel V |
|---|---|---|---|---|
| 0.01 | 3.0, 1300 m | 1.5, 2600 m | 0.75, 5200 m | 1550 m |
| 0.02 | 6.0, 650 m | 3.0, 1300 m | 1.5, 2600 m | 840 m |
| 0.05 | 15, 260 m | 7.5, 520 m | 3.8, 1040 m | 380 m |
| 0.1 | 30, 130 m | 15, 260 m | 7.5, 520 m | 205 m |
| 0.2 | 60, 65 m | 30, 130 m | 15, 260 m | 110 m |
| 0.4 | 120, 33 m | 60, 65 m | 30, 130 m | 60 m |

Visibility to beta: 1 km = 3.9 per km; 500 m = 7.8; 200 m = 19.6; 100 m = 39; 50 m = 78. Mist (1 to 5 km) is 0.8 to 3.9 per km.

The droplets do not change colour with wavelength (they are much bigger than light), so unlike the page's haze (`fogK` rises toward blue) fog extinction is grey: one number for all three colours.

## Depth and structure
- Radiation fog starts as a shallow layer (under 20 m) and deepens by roughly 5 to 20 m an hour; after a long night it reaches 100 to 300 m. Its top is flat and sharp; above it the air is clear and dry and the sun is bright.
- Valley fog: the top is a nearly level surface (the cold pool), at a fixed altitude over a whole valley. The same fog is deep over the valley floor and thins to nothing up the slopes: "fills the terrain below altitude H".
- Inside, LWC grows with height in the fog (top is the wettest, about 2 times the bottom); the page treats it as uniform.

## Burn-off after sunrise
Sunlight warms the ground and the fog top absorbs a little; the fog has to evaporate and the air must warm about 1 K above the dew point. Observed: shallow fog (under 50 m) clears 1 to 3 hours after sunrise; 100 m fog 2 to 4 hours; deep winter fog under an inversion (200 m or more) can last all day at latitudes above about 45° ("anticyclonic gloom"). Fog clears from the edges (slopes get the sun first, and the layer lifts into stratus before it breaks). Energy to clear a layer of depth H with water LWC and 1 K of warming:

`E = H (L_v LWC + rho c_p dT)`; for H = 100 m, LWC 0.15 g/m³, dT 1 K that is about 100 m x (375 + 1206 J/m³) = 160 kJ/m². The sun gives the layer only a small share of its flux (fog top albedo 0.5 to 0.8): fitted 6% of the clear-sky flux times sin(sun height). Result in `03`.

## Fog seen from above (a sea of fog)
A thick fog top is a cloud top: bright white, lit by the sun and the sky, with a soft surface. Brightness depends on the layer's optical depth `tau = beta H` (Monte Carlo, `03`): `tau` 0.5 gives about 10% of a thick-cloud brightness and the ground shows through; 2 gives 28%; 8 gives 55%; 32 gives 81%. So a 100 m fog needs beta of about 40 per km (visibility 100 m) to look like a solid white sea; a 100 m layer with a visibility of 500 m (tau 0.2) looks like a pale veil. Peaks above the top are sharp and dark against it; a low sun lights the fog top with warm colour and lights the peak's side; shadows of the peaks lie on the fog top.

## Fog seen from inside
- Visibility is `3.9 / beta`; objects fade to the fog colour (grey-white) with distance: `exp(-beta d)`.
- The ground stays bright: a 100 m fog with tau 4 still passes about 40% of the light (not dark; it is a uniform white-grey glow, as measured: `T = (1 + 0.2 tau)^-0.8`).
- The sun is a pale disc if the slant optical depth `beta H / sin(el)` is under about 3 (you can look at it, no glare); between 3 and 6 it is a bright smear; above that only a lighter patch of sky. At 10 per km and H = 100 m: disc at 30° (transmission 13%), nothing at 8° (0.1%).
- Forward scatter: droplets scatter most light within a few degrees of the sun (Henyey-Greenstein g about 0.85: 80 times the average at 1°, 26 at 10°, 2 at 30°), so a thin fog has a large glowing halo round the sun and the sky near the sun is much brighter than away from it.
- Colour: grey-white; at sunrise warm-white from the sun's colour; shaded places blue-grey from the sky. Fog colour is the colour of its light, not of the droplets.

## Fogbow
Light scattered by 5 to 30 µm droplets makes a broad, almost white bow opposite the sun, radius about 38 to 41° from the antisolar point, 5 to 15° wide, with a faint red outer rim and blue inner rim for the larger drops (the colours wash out below about 10 µm). It needs fog thin enough for the sun to shine into it (slant tau under about 3) and the observer inside or over a thin layer. Over a sea of fog, with the sun behind you, a glory and the observer's shadow (Brocken spectre) can sit in the same place. Not built (the rainbow's table starts at 80 µm radius; a fog row needs a new Mie run); note only.
