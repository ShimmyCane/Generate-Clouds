# Twilight physics

Sun depression d = minus the sun's elevation. Stages (also in `Sun.phase`): civil d 0-6, nautical 6-12, astronomical 12-18. Below 18 deg the sky is dark apart from stars, airglow and the moon.

## 1. Earth's shadow
Treat Earth as a sphere of radius R = 6371 km and the sun's rays as parallel. A point at height h over an observer whose sun is d below the horizon lies in shadow when its distance from the sun-earth axis is below R: (R+h) cos d < R. So directly overhead the shadow top is at

  h_top(d) = R (sec d - 1) ≈ R d^2 / 2.

Computed: d 1 deg 1.0 km; 2 deg 3.9; 3 deg 8.7; 4 deg 15.6; 5 deg 24.3; 6 deg 35; 8 deg 63; 10 deg 98; 12 deg 142; 15 deg 225; 18 deg 328 km. Cloud at height H is lit overhead until d = acos(R/(R+H)): 2 km 1.44 deg, 5 km 2.27, 8 km 2.87, 12 km 3.51, 25 km 5.07, 80 km (noctilucent) 9.0.

Looking away from the sun, a line of sight at elevation e meets the shadow top where that top has risen to a height at which the air is too thin to matter (about 15-20 km, two to three scale heights). With that height, the dark segment's upper edge is at roughly e ≈ 2.8 deg for d = 2, 5.9 deg for d = 3, 18 deg for d = 4 (computed, h = 20 km). The Monte Carlo reference (file 03) gives the half-contrast edge at about 2.5 deg (d 1.5), 6 deg (d 3), 13 deg (d 4.5): the shadow climbs about 3 deg per degree of depression, then races up the sky and is gone by d ≈ 5-6 when the whole sky is shadowed and only the weak glow of high air remains.

Penumbra: the sun is 0.53 deg wide, so the shadow edge is blurred by 0.0093 x (distance to the grazing point). At 300 km that is 3 km of height. Near d = 0-3 the grazing point is under about 330 km away, so the edge is sharper than 3 km; the visible edge looks soft mainly because the air itself glows and because of extinction (below), not because of the sun's disc.

Refraction lifts the sun. A ray grazing the ground bends about 1.1 deg in total (n-1 = 2.9e-4 at the ground, scale 8.4 km: bending = (n-1) sqrt(2 pi R / H) = 1.17 deg at tangent height 0, 0.63 deg at 5 km). The sun at the horizon appears 0.57 deg higher; a cloud at height H is lit until d about 0.8 to 1.1 deg later than geometry says (computed with a ray trace: 2 km 2.26 vs 1.44, 5 km 3.18 vs 2.27, 8 km 3.84 vs 2.87, 12 km 4.53 vs 3.51, 25 km 6.16 vs 5.07). A cloud toward the sun at the horizon is lit still later: its own depression is d minus (distance / R). Horizon distances: 2 km cloud 160 km (+1.4 deg), 8 km 320 km (+2.9), 12 km 390 km (+3.5).

## 2. The red light that survives, and the Belt of Venus
Light from the low sun crosses a long slant path near the ground. Rayleigh extinction goes as wavelength^-4 and the slant air mass at the horizon is about 38 (more for a ray that grazes below the horizon), so green and blue are removed and orange-red remains. That reddened light then scatters again toward the observer from air high above, particularly on the side away from the sun. The result is a pink-orange band above the blue-grey shadow: the Belt of Venus (anti-twilight arch). It is brightest when the shadow's top edge is at 3-10 deg elevation (sun depression 1.5-4 deg).

Computed (Monte Carlo of the page's air, black ground, R/B ratio of the antisolar sky): sun -1.5 deg: shadow (2 deg elevation) R/B 0.8, belt peak 3.6 at 6 deg elevation; sun -3: shadow 0.6, belt peak 1.85 at 10 deg; sun -4.5: shadow 0.5-0.6, belt 1.1 at 17-22 deg, hardly visible. In relative luminance the belt is only 2.7x the shadow at sun -3 and 1.6x at -4.5; at -1.5 it is 3.7x. That is what real photographs show too: a gentle band, not a stripe. Belt colour in the photographs is salmon pink to dusty rose because the luminance is low (a few cd/m^2) and the eye and camera are in the mesopic/low range; the computed R/B of 2-3 is the right order.

## 3. Ozone (Chappuis band) gives the blue and the purple
Ozone absorbs weakly across 450-700 nm (Chappuis band, peak near 600 nm, cross-section about 5e-21 cm^2). A 300 DU column has zenith optical depth about 0.04 at 600 nm. The page's air has red 0.0098, green 0.028, blue 0.0013 (triangle profile 10-40 km), the right order. At twilight the sun's light reaches the ozone layer at a grazing angle and the path through it is 10-30 times longer, removing orange and yellow and leaving blue. Without ozone the twilight zenith would be a grey-white; with it it is blue, and with the red from the sun's side it reads purple.

Computed (single scattering, hard shadow, zenith, RGB normalised to G; ozone on vs off): sun 0 deg 1.16:1:1.37 vs 0.86:1:0.88; sun -3: 1.62:1:1.72 vs 0.99:1:0.86 (luminance 0.157 vs 0.272); sun -6: 1.75:1:2.0 vs 1.0:1:0.86. Ozone doubles the zenith's blue-to-green ratio at sun -3 and takes away 40% of the light. In the antisolar sky at 15 deg elevation ozone turns R/B from 1.5 to 2.9 at -3: the pink of the belt is partly made by ozone eating the blue.

Purple light: red-orange glow scattered from the sunward side plus the blue zenith, seen together in the sky above the glow, 1-3 deg of depression after sunset. The computed sun-side zenith sky at sun -3 is 1.4:1:2.0 (R:G:B) which is magenta-tinged blue: a purple light.

## 4. Alpenglow and the afterglow
Alpenglow is the pink-orange light on mountains and clouds high above a darkened ground, after sunset and before, seen on the side of the sun and often on the opposite side too (lit snow reflects it). It is not a different mechanism from sunset colour, only that the lit target is high enough to see the sun's reddened light after the observer's own ground is in shadow. The afterglow (second glow) is the slower brightening and fading of the sunward sky 3-6 deg below the horizon, from sunlight passing through the grazing upper air; after volcanic eruptions the second purple light is strengthened by stratospheric aerosol.

## 5. Which clouds are lit, and in what colour
Computed with a refracted ray trace and sun-disc average (relative to sun above the air; R, G, B):

| cloud height | geometric limit | d = 0 | d = 1 | d = 2 | d = 3 | d = 4 |
|---|---|---|---|---|---|---|
| 2 km | 1.4 | .28 .05 .002 | .14 .012 .0001 | .036 .001 0 | 0 | 0 |
| 5 km | 2.3 | .39 .11 .011 | .26 .041 .001 | .126 .009 0 | .023 .0004 0 | 0 |
| 8 km | 2.9 | .49 .18 .041 | .37 .089 .0075 | .22 .028 .0005 | .084 .0035 0 | .002 0 0 |
| 12 km | 3.5 | .59 .26 .136 | .49 .17 .045 | .35 .082 .007 | .19 .019 .0002 | .05 .001 0 |
| 25 km | 5.1 | .77 .49 .65 | .68 .35 .49 | .59 .24 .32 | .48 .15 .11 | .34 .068 .011 |

Reading: low cloud goes through yellow-orange, then deep red, then out between d = 1 and 2 (overhead); an 8 km cloud is still red-orange at d = 3 (about 8% of the sun's red, nothing in blue); cirrus at 10-12 km glows to d = 4-4.5; layers at 25 km (stratospheric aerosol, polar stratospheric clouds) stay lit until d = 6 and, because ozone is above and between, show pink-blue ("mother of pearl"). A cloud's colour is set by the colour of the light through the slant air (the table), and its brightness by the direct light times its density. The undersides facing the sun are lit red after the ground is dark; the ones facing away show only the sky's blue-grey. The lit limit is later toward the sun (the cloud's own depression is smaller) so the low sunward horizon keeps red clouds the longest: an 8 km cloud on the sunward horizon is lit until d about 5.7.

## 6. Aerosol and volcanic layers
Tropospheric haze (the page's Mie term, scale height 1.2 km) hardly changes the twilight sky: computed antisolar luminance changes by under 10% for haze 0.6 to 3 and the belt R/B by under 6%. It does dim and redden the low sun and widen the horizon glow. Stratospheric aerosol (18-30 km; Pinatubo 1991 had visible optical depth 0.15-0.3, Krakatau 1883 more) is lit to d about 5-6 and scatters strongly toward the sun (Mie, g near 0.7), giving the "second glow" and purple light 3-5 deg of depression after sunset, strongest 20-40 minutes later. Brown-red dust or smoke in the high troposphere reddens the sunlit region further. None of this is in forecast data (see file 02).

## 7. Colours and brightness by sun depression
Sky luminance falls by roughly a factor of 2.2 per degree through twilight (zenith: factor 10 per 3 deg). The page's units are relative; zenith luminance (computed, antisolar 85 deg) relative to sun 0 deg: +6 deg 3.1; +3 2.2; 0 1.0; -1.5 0.46; -3 0.15; -4.5 0.03; -6 0.004. From the literature, zenith luminance is about 3000 cd/m^2 at +6, 600 at sunset, 100 at -3, 3 at -6, 0.05 at -12, 0.001 at -18 (roughly; horizontal illuminance 400 lux at sunset, 3.4 lux at -6, 0.008 lux at -12, 0.0001 lux at -18).

| Sun | Look (computed R:G:B to green, zenith / antisolar 12 deg / sun side 3 deg elevation) |
|---|---|
| +6 | blue zenith (0.6:1:2.0), pale antisolar sky, sun side yellow-orange (1.6:1:0.45) |
| +3 | zenith 0.7:1:1.8, antisolar 0.9:1:1.1, sun side orange (2.1:1:0.31) |
| 0 | zenith 1.05:1:1.7, antisolar 1.5:1:0.9 (shadow forming, belt begins), sun side red-orange (3.4:1:0.28) |
| -1.5 | zenith 1.2:1:1.8, antisolar 2.0:1:1.0 (pink belt over a blue-grey base), sun side 2.6:1:0.35 |
| -3 | zenith purple-blue (1.4:1:2.0), antisolar 2.6:1:1.6 at 12 deg (belt) over grey-blue shadow at 2-4 deg, sun side 2.5:1:0.36, dark |
| -4.5 | whole sky deep blue (1.4:1:2.0), shadow at 13+ deg, belt gone, sun side a red band 3 deg high |
| -6 | civil twilight ends: zenith 1.25:1:2.5, 0.4% of sunset brightness, only a weak red glow low on the sun side (3.2:1:0.36) |
| -8 to -12 | nautical: sky darkens to blue-black, the sunward glow shrinks to a low orange-red arch, bright stars from -6 to -8, sea horizon fades by -9 |
| -12 to -18 | astronomical: a green-yellow-orange sunward glow, 10-20% of the zenith's brightness at -12, gone by -18 |

## What is not covered
Moonlight, airglow, zodiacal light, noctilucent clouds, aurora, ground albedo (the reference has a black ground; snow and lit ground add to the belt and glow), city light, the sun's flattened disc and green flash, crepuscular rays at dusk (shadow rays from clouds over the horizon: partly covered by the existing ray rules), and the colour response of the eye at low light (the page tone-maps).
