# Light scattered more than once inside a cloud (checked in 0.8.8, rule kept)

## Check
Monte Carlo of a homogeneous slab, droplet scattering (Henyey-Greenstein g 0.85, no absorption), sun 53° up (cos 0.6), ground albedo 0.3. Diffuse light (scattered at least once) as a multiple of the sun's own strength, by optical depth from the lit surface:

| Depth from top (τ) | 0.2 | 1 | 2 | 4 | 10 | 20 | 34 |
|---|---|---|---|---|---|---|---|
| Slab Monte Carlo | 0.22 | 1.06 | 1.18 | ~1.0 | ~1.1 | ~1.0 | ~1.1 |
| Page rule `0.55·exp(-0.22·od)` | 0.51 | 0.38 | 0.28 | 0.14 | 0.01 | 0.00 | 0.00 |

The rule is backwards in kind: real cloud interior is lit about as strongly as the sun and stays level with depth, while the lit surface has almost none. (The slab's own base and its darkness are the other half of the story: only 1/(1+0.75·(1-g)·τ) of the light gets out of the bottom, 0.37 at τ 15, 0.18 at τ 40.)

## Tried
1. `0.7·(1-exp(-0.7·od))` weighted by height in the layer: every cloud went flat white.
2. `0.4·(1-exp(-0.7·od))·(0.08+0.92·smoothstep(0.1,0.75,hn))`: cumulus got grey bases and bright tops (good), but cumulonimbus lost its dark underside bands and its sunlit sheet went flat.

## Kept
The old rule, because it matches the cloud photographs better at present. The rule has the right answer by accident: the shader adds its ambient term separately, and the cloud's shape reads through the dark bases.

## What a fix needs
Depth to the cloud's own base (or the diffuse light leaving it), not height in the layer: one more light march, down instead of toward the sun. Then use the table above for the interior and the leakage formula for the base. Not done.
