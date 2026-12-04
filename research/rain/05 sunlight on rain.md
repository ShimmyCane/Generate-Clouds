# Sunlight on rain (0.8.6)

## Check
Mie sums (`research/rain` tools, 550 nm) for 0.5, 1 and 2 mm drops, phase function with the diffraction peak (first 3°, half the energy) set aside. The rest of the light, as a multiple of its sphere average:

| Angle from the sun | 5° | 10° | 20° | 40° | 60° | 90° | 120° | 150° | 175° |
|---|---|---|---|---|---|---|---|---|---|
| Drops (all three sizes agree) | 16 | 13 | 8.5 | 2.4 | 0.46 | 0.03 | 0.05 | 0.27 | 0.10 |
| Old rule (`0.03·(1+7·hg)`) | 8 | 6.5 | 3.7 | 1.5 | 1.1 | 0.9 | 0.8 | 0.8 | 0.8 |

So rain was too dim in the forward cone and 10–30× too bright side-on. The old term also ignored whether the sun reaches the rain.

## Change
Sun term = `uSun0 · 0.04 · lobe · reach`, with `lobe = 0.04 + 20·exp(-(θ/22°)^1.4)` for rain (fits the table within about 20% from 5° to 60°; 0.04 is the sideways floor) and a broad lobe for snow. `reach` is the same cloud-shadow trace the rainbow uses. The ambient term is unchanged.

## Not done
The 150° rise (the bow) stays in the separate bow code. Half of the extinction is forward diffraction that keeps the picture behind the rain; the page still dims the background by the full amount. Snow lobe is a guess (grains are not spheres).
