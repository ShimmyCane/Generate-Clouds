# 06 Simulations (2026-12-04)

The first rainbow used hand-fitted Gaussian colours. These calculations replace them with the real light from water drops, and check the numbers in `01` to `04`.

## Method
- **Mie scattering** (exact theory of light scattering by a sphere), written from scratch in Python with numpy, not kept in the repo (project rule: no test scripts). Check: for 0.5 mm drops it gives blue at 40.6° and red at 42.0°, for 1 mm 40.8° and 42.2°, which matches the textbook bow.
- Water refractive index from 1.3435 (400 nm) to 1.3289 (700 nm), interpolated.
- 16 wavelengths from 400 to 700 nm, 36 drop sizes from 0.08 to 6 mm (log steps), angles 36° to 58° from the point opposite the sun, in 0.02° steps.
- The sun is a disc 0.53° wide: every profile is averaged over that width.
- Colours: wavelengths turned into linear sRGB with the CIE colour-matching functions (Wyman fit), white-balanced so that a flat spectrum is white (sunlight colour is applied later in the page).
- Drop-size mixes: Marshall–Palmer rain (the standard exponential mix, `N = 8000 exp(−4.1 R^−0.21 D)`), a narrow drizzle mix, a gamma mix with large drops for showers, and a single 0.08 mm size for mist.

## Results: single drop sizes (angles from the antisolar point)
| Drop mm | Blue peak | Red peak | Red − blue | Single-colour width | Purity | Supernumerary arcs |
|---|---|---|---|---|---|---|
| 0.08 | 39.6° | 40.5° | 0.9° | 3.0° | 0.24 | 0 |
| 0.17 | 40.1° | 41.4° | 1.3° | 3.2° | 0.29 | 2 |
| 0.35 | 40.3° | 41.7° | 1.4° | 2.1° | 0.40 | 3 |
| 0.51 | 40.5° | 41.9° | 1.4° | 0.9° | 0.62 | 6 |
| 1.07 | 40.7° | 42.1° | 1.4° | 0.6° | 0.69 | 10 |
| 2.24 | 40.6° | 42.3° | 1.6° | 0.9° | 0.65 | 9 |
| 4.69 | 40.7° | 42.2° | 1.5° | 0.9° | 0.64 | 12 |

Purity = colour separation ÷ (separation + width of one colour). Under about 0.35 mm the bow is wide and pale; from 0.5 mm up it is narrow and saturated. Small drops shift the bow inward (red as low as 40.5° for mist).

## Results: real rain (mixed drop sizes)
| Mix | Blue | Red | Brightness FWHM | Secondary ÷ primary | Dark band ÷ primary | Halo inside ÷ primary |
|---|---|---|---|---|---|---|
| Mist (0.08 mm) | 39.6° | 40.5° | 2.8° | 0.14 | 0.030 | 0.38 |
| Drizzle (narrow, 0.25 mm) | 40.4° | 41.7° | 1.2° | 0.14 | 0.017 | 0.26 |
| Light rain (0.5 mm/h) | 40.6° | 42.0° | 1.2° | 0.14 | 0.016 | 0.25 |
| Steady rain (4 mm/h) | 40.7° | 42.1° | 1.1° | 0.14 | 0.015 | 0.24 |
| Big-drop shower | 40.7° | 42.2° | 1.0° | 0.14 | 0.014 | 0.24 |

## What the simulations changed
1. **Angles:** red outside at 42.0 to 42.2° (not 42.4°) and blue at 40.6 to 40.7°. The secondary is red at 50.5 to 51° and blue at 53.1 to 53.7°. Used from the data directly.
2. **Brightness width:** the bow's brightness is only about 1° wide (not 1.9°), though the colours spread over about 1.6°. The bow is thinner and more delicate than the first version drew it.
3. **Secondary strength:** 0.14 of the primary, not 0.22.
4. **Halo and dark band (new):** the sky just inside the primary gets about a quarter of the primary's peak light from the same drops, while the band between the bows gets about 1.5%. The band is about **16 times darker than the sky inside the bow**, and about 0.4 times the level just outside the secondary. So the dark band (Alexander's band) is a large real effect, and the sky inside the bow brightens. Both come out of the same table in the page.
5. **Drop size effects:** mist and small-drop drizzle give wide pale bows; large-drop showers give the sharpest, most saturated. A broad mix of sizes (any natural rain) washes out the supernumerary arcs, which need a narrow size range: so those arcs are not drawn.
6. **Rain rate matters little for the bow's shape:** steady rain at 0.5 and 16 mm/h look almost the same. Drop-size mix (type of weather) matters far more than amount.

## How it is used
Five rows (mist, drizzle, light rain, steady rain, big-drop shower), 512 angle steps from 28° to 58°, stored as an 8-bit texture in `js/bowdata.js` (generated, 10 KB). The weather type chooses the row. See `04`.

## Limits
Scalar sun disc (no limb darkening), no polarisation, no cloud-edge contrast, drop shape assumed spherical (large drops flatten, which shifts and weakens the bow in drops over about 2 mm). The mist row is a single 0.08 mm size; real fog is smaller still, so the true fogbow is wider.

## Whole rings are rare (0.8.7)
Jimmy's observation: bows are seldom complete, doubles happen, and many seem to come from fine mist rather than rain. Both fit. Mist and spray (0.05–0.3 mm drops) do give a bow, pale and broad, and drops under 0.05 mm give a white fogbow; large drops give the bright narrow one (the model's five rows already follow this). A full ring needs rain filling the whole arc with the sun reaching all of it, which seldom happens: rain falls in shafts and clouds shade parts. 0.8.7 adds azimuth gaps (a noise window, a little wider when rain covers more of the sky) so the bow is usually an arc or fragment. A rule, not a calculation.

## Where bows sit, and why the first sample looked like a clear day (0.8.8)
Jimmy: the sample looked like a cloudless day, and real bows differ: sometimes high, with the sun behind the viewer, sometimes the sun is in front.
- A bow is a ring 42° around the point opposite the sun (the antisolar point). Its top is at 42° minus the sun's height: a 6° sun gives a tall arc topping at 36°; a 34° sun gives a low one topping at 8°; above 42° none shows from the ground. With the sun in front of you the bow is behind you; what you see then is rain lit from behind (the forward lobe, `05 sunlight on rain.md`).
- A bow is seen against dark rain cloud with sun reaching it from a gap behind. The earlier sample had thin rain under bright heaps, so the bow vanished into blue sky.
- 0.8.8: presets can now say `sun: 'el12'` (the evening moment the sun is 12° up). Four bow scenes: `rainbow` (14°), `rainbow-high` (6°, tall), `rainbow-low` (34°, short arc at the horizon), `shower-sunward` (camera toward the sun, no bow in view). They use a chosen cloud arrangement (`ov.shuffle: 7`, 40% low cover) that puts rain cloud in the bow's direction.
Not done: a full ring from an aeroplane or hilltop; bows on the sea or in waterfall spray; the arrangement is picked by seed, not generated from the sun's direction.

## From a hill (0.8.9)
`rainbow-hill`: camera 350 m up, below the cloud base, looking down a little. The ring continues below the horizon on the side where rain falls. It stays patchy there: the bow code asks for enough drops along the ray, and rain close to the camera is thin. Inside the cloud layer (900 m in this scene) the picture is only fog, which is also what a real hill in cloud looks like. Not done: the full circle with the plane's shadow at the middle (glory) from above the rain.

## Gaps that follow the rain, and a bow that fades (0.9.1)
Jimmy: the incompleteness should differ from time to time and move from side to side with the real rain density (if the cloud leaves the left side, that side's bow goes); brightness depends on drop size; it may fade in and out over minutes, or stay dim.
- The fixed azimuth mask of 0.8.7 is gone. The bow's brightness on each ray is now `1 - exp(-1.6·τ)`, with τ the rain's optical thickness along that ray (how many drops, of the size mix in use). Rain cells drift with the wind and evolve in time, so the ring thins and breaks where the rain is not, and the gaps move.
- Drop size sets the profile row (mist to big-drop shower, as before) and the overall vividness.
- Life: a shower cell grows and fades. The bow's strength follows a slow wave of 10–30 minutes (period from the seed) with the drop-size row shifting up when it is heaviest. About 3 seeds in 10 give a steady dim bow instead (strength 0.4, smaller drops).
A rule, not a cell-lifecycle model. The sample scenes now vary: `rainbow` rises and falls; `rainbow-high` is the steady dim kind.
