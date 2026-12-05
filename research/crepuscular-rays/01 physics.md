# 01 Physics

## What a shaft is
A crepuscular ray ("twilight ray") is **a shadow seen in a hazy medium**. Sunlight is blocked by cloud, so the air behind the cloud is dark; air next to it, through a gap, is lit. The lit air scatters some sunlight to the eye, the shadowed air does not (or far less). The eye reads the alternation of lit and unlit columns as beams. Nothing travels along the beam: you see aerosol and air molecules lit from the side, and the dark "beams" are as real as the bright ones.

Required: (1) a medium that scatters, (2) a sharp-edged occluder with gaps, (3) sunlight arriving nearly parallel. It does: the sun is 0.53° (0.0093 rad) wide, so the penumbra of a shadow edge is 9.3 m wide per km of distance from the occluder. A 1 km gap keeps a sharp edge out to about 50 km (penumbra 5% of the gap).

## Parallel in reality, fanned in the picture
The sun is 150 million km away, so its rays are parallel to better than 0.01°. Shafts are parallel columns. Perspective makes parallel lines converge at their vanishing point, here the direction of the sun (or the opposite point, the antisolar point). A shaft running toward you looks wider near you and narrower far off. So:
- **Crepuscular rays** (sun side, vanishing point = sun): fan out from the sun's direction, even when the sun itself is hidden behind the cloud edge.
- **Anticrepuscular rays** (opposite side): the same columns seen going away from you, converging at the **antisolar point**, which is below the horizon when the sun is up (at elevation -h where h is the sun's height). They may span the whole sky from one horizon to the other, e.g. seen at sunset rising from the east, spread over the zenith, converging on the western horizon. They are fainter (see phase function below) and need long paths, 50 to 200 km, which is why they show best at low sun with clean, far-seeing air.
- **Rays beneath cloud edges / "Jacob's ladder"**: the same shadows seen from below with the sun beside the cloud; or light below a cloud base in rain-hazed air.
- **Reverse (rare):** when the sun is high behind a cloud edge, dark shafts of shadow under it.

Geometry numbers: a gap of width w seen at distance D subtends about w/D radians. A 1.5 km gap at 4 km is about 20°; at 20 km about 4°. A cloud base at 2 km height with the sun at 10° puts the shadow of its edge 11 km along the ground (2/tan 10°); at 4° it is 29 km. So low sun gives long shafts that stay in the haze for tens of kilometres.

## Brightness: single scattering along the ray
For a view ray, per unit solar irradiance (single scattering):
  L(view) = ∫ σ(s) · P(μ) · Tsun(s) · M(s) · Tcam(s) ds
σ = aerosol (+ air) extinction, P = phase function at the angle μ = cos(angle between view and sun direction), Tsun = sunlight not already lost in the haze to reach the point, M = 1 if sunlit through a gap, 0 if the cloud shades it, Tcam = transmission back to the eye. The shaft is the variation of M along the ray.

## Dependence on haze (aerosol optical depth, AOD)
Vertical AOD τ at 550 nm: clean marine or polar 0.03 to 0.1; continental mean 0.1 to 0.2; hazy or humid 0.3 to 0.6; heavy pollution 0.8 to 2; smoke or dust 1 to 3+. The aerosol sits in the boundary layer with scale height H about 1 to 2 km (taken 1.5 km). So surface extinction σ0 ≈ τ/H per km, and Koschmieder visibility V = 3.9/σ: τ 0.1 gives about 50 km; 0.3 about 19 km; 0.8 about 7 km (Rayleigh adds 0.013/km).
- Too clean (τ below about 0.05): there is little to scatter, shafts are invisible except in the molecular sky (weak, blue).
- Mid (τ 0.1 to 0.5): best. Enough scatterers, the beam still travels far.
- Too thick (τ above about 1): the haze scatters and extinguishes everything, shadow contrast drops (multiple scattering fills the shadows), the sun is dimmed. Shafts become short and faint, or the whole sky is milky.
- Humidity: aerosols swell with relative humidity; the hygroscopic growth factor of extinction is about 1.5 at 80% RH and 2 to 3 at 95%. That is why shafts are often seen in humid air, near water, and after rain.
- Dust, smoke and fog droplets all work; fog (τ above 3) kills the beam but makes a glowing column near the camera.

## Sun height
Strongest when the sun is low (about 2° to 25°): (a) long shadow paths, (b) the sun is within or near the field of view so the forward lobe is used, (c) the light is warm (the shaft is gold or orange; sunlight has crossed 10 to 30 air masses), (d) the low sun sees broken cloud from the side so gaps cut deep. Above about 40° the sun is overhead, shadows are short and mostly seen as columns directly under the cloud (the vertical streaks of "Jacob's ladder" under cumulus) and weak; above 60° rarely noticed.

## Phase function (Mie, forward scattering)
Aerosol scattering is strongly forward: Henyey-Greenstein with asymmetry g about 0.7 to 0.76 (the page's air uses 0.76). Values per steradian (isotropic is 0.080):
| angle from sun | HG(0.76) per sr | vs back-scatter |
|---|---|---|
| 10° | 1.47 | 236× |
| 30° | 0.25 | 41× |
| 60° | 0.046 | 7.3× |
| 90° | 0.017 | 2.7× |
| 180° | 0.0062 | 1 |
Real aerosol also has a Rayleigh part and a rear lobe, so real contrast is about 5× less steep than pure HG (30 to 80:1 forward versus back at low AOD). Either way the shafts toward the sun are 1 to 2 orders of magnitude brighter than anticrepuscular ones: the anticrepuscular rays are subtle.

## Contrast
Visible contrast = ΔL / L_background. The just-noticeable difference is about 2%; a shaft looks "clear" at 5 to 10%, striking above 20%. Against a dark cloud base the shaft is easily seen; against a bright sky glare near the sun it is washed out. Multiple scattering fills shadow volumes with 10 to 30% of the lit radiance at τ 0.3 to 1, so even ideal shadows are never fully black.

## Rarity: what must line up
1. Broken cloud with sharp-edged gaps, 20 to 80% cover. Overcast has no gaps, clear sky has no shadows.
2. A cloud base low enough (about 0.5 to 4 km) that a lot of haze lies beneath it; high cloud (cirrus above 6 km) casts shadows into thin air.
3. Sun low and not hidden: 2° to 30° above the horizon, and a gap or cloud edge along the line to the sun.
4. Haze in the middle band τ 0.1 to 0.8, or humid, or smoke, dust, rain veil.
5. The viewer looking toward the sun (best, within about 40°), or away from it for faint anticrepuscular rays.
6. Distance: for anticrepuscular, tens of km of clear path to the horizon.
Each is common; all together are a few % of hours, mostly near sunrise and sunset with broken cumulus or stratocumulus.
