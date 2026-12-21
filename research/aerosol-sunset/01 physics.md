# Aerosol sunsets: physics

## 1. Extinction by fine particles
Smoke, dust, sea salt and sulphate particles of 0.1 to 1 micron radius are in the Mie regime at visible light (size parameter 2πr/λ about 1 to 11 at 0.55 micron). They extinguish light by scattering and absorption, and the extinction depends on wavelength through the Ångström exponent α:

  τ(λ) = τ(0.55 µm) × (λ / 0.55 µm)^(−α)

Molecules have α = 4 (Rayleigh). Fine-mode particles of about 0.1 to 0.3 micron radius give α of roughly 1.5 to 2; coarse particles (dust, sea salt, radius above about 1 micron) give α near 0 to 0.5, so their extinction is nearly grey. The colour of a smoke sunset comes from the blue being removed faster than the red; a dust sunset is yellow-tan because the aerosol itself barely changes colour, only the Rayleigh part does.

## 2. Typical values
From the literature (rounded; the optical depths agree with `research/crepuscular-rays/01`):

| Type | α (440 to 870 nm) | single-scattering albedo at 550 nm | asymmetry g | Notes |
|---|---|---|---|---|
| Sulphate (background, stratospheric after eruptions) | 1.5 to 2.2 (after large eruptions, lower) | about 1 | 0.7 | Pinatubo 1991 visible optical depth 0.15 to 0.3 at peak |
| Smoke (biomass burning) | 1.5 to 2.0 | 0.85 to 0.95 (brown-absorbing) | 0.6 to 0.7 | fresh smoke is the most absorbing |
| Urban and industrial | 1.2 to 1.6 | 0.9 to 0.95 | about 0.65 | |
| Desert dust | 0 to 0.5 (typically 0.1 to 0.3) | 0.90 to 0.97 | 0.70 to 0.75 | yellow-tan |
| Sea salt | 0 to 0.3 | about 1 | 0.7 to 0.8 | coarse; nearly grey |

Optical depth at 550 nm (vertical, through the whole air), from the literature: clean marine or polar 0.03 to 0.1; continental 0.1 to 0.2; hazy 0.3 to 0.6; heavy pollution 0.8 to 2; smoke or dust events 1 to 3 and more near a source; volcanic background 0.01 to 0.03.

Scale height: the boundary-layer aerosol is taken as an exponential with H about 1.2 to 2 km (the page uses 1.2 km; `research/crepuscular-rays` uses 1.5 km). Smoke from big fires often sits higher, 2 to 5 km, which changes the picture (section 5).

## 3. Reddening and dimming of the sun (computed)
For a sun at apparent elevation e seen from an observer at height z, the sunlight is attenuated by the Rayleigh, ozone and aerosol paths. The aerosol path is the aerosol's slant factor S (per unit vertical optical depth) times τ(550). Computed with the exact spherical path, the page's refraction lift (0.5 degrees at the horizon, from `Atmo.sunR`), and H = 1.2 km:

- Sun at 0 degrees, observer on the ground: S = 58.6 (50 at H = 2 km, 55 at H = 1.5 km; 91 with no refraction lift). The sun at 10 degrees: S = 5.7.
- Sun at -1 degree (geometric), observer at 2 km: S = 31.2 (36 at H = 1.5 km). The ground is below the horizon for this sun; the observer must be elevated or the light must reach a cloud above about 0.25 km.

For a grey aerosol the green transmission falls as exp(−S τ). For a particle with Ångström α, the red-to-blue ratio of the transmitted light is multiplied by exp(S τ (f_B − f_R)), with f = (λ/0.55)^(−α), λ_R = 0.68 µm, λ_B = 0.44 µm (the channel wavelengths implied by the page's Rayleigh constants). For smoke α = 1.8, f_B − f_R = 0.81; for dust α = 0.2 it is 0.087.

| τ(550) | Green transmission vs clear, sun 0 (grey, any type) | Reddening of R/B, smoke α 1.8 | Reddening, dust α 0.2 | Green transmission vs clear, sun −1 from 2 km |
|---|---|---|---|---|
| 0.1 | 2.9e-3 | 112 | 1.7 | 0.044 |
| 0.5 | 1.9e-13 | 1.8e10 | 13 | 1.7e-7 |
| 1.0 | 3.6e-26 | 3e20 | 160 | 2.9e-14 |
| 2.0 | 1.3e-51 | 1e41 | 2.6e4 | 8.7e-28 |

Read this table as a range, not a value: the huge figures are exponentials of the path, and the reddening of a sun that is already gone means nothing to the eye. The next table gives what the eye might see.

Absolute transmitted light for a sun at 0 degrees seen from the ground (sun above the air = 1), with the page's disc scale of 1320 (`uSunI` × 60 in `js/shader.js` line 758, so a disc value near 1 is a dim visible disc):

| τ(550) | Smoke: red | Smoke: green | Smoke: blue | Disc value (red, smoke) |
|---|---|---|---|---|
| 0.05 | 3.1e-2 | 1.6e-3 | 5.3e-6 | 41 |
| 0.1 | 4.2e-3 | 8.5e-5 | 6.8e-8 | 5.5 |
| 0.2 | 7.7e-5 | 2.4e-7 | 1.1e-11 | 0.10 |
| 0.3 | 1.4e-6 | 7.0e-10 | 1.8e-15 | 0.002 |

So, with a boundary-layer aerosol, a smoke sun at the horizon is a bright red disc near τ 0.05, a dim red disc near 0.1, a near-black spot by 0.2 to 0.3. This is the physical reason the sun does not look "pink" in a heavy smoke event. Visible smoke sunsets are usually ones where the smoke is elevated, above the observer's line of sight to the sun, or the air is thin.

## 4. The glow and the sky 10 to 30 degrees from the sun (computed)
Aerosol forward scattering is strong and sets the glow's width. Ratio of aerosol to Rayleigh single scattering per unit optical depth at the ground (green), the aerosol's scattering coefficient being τ/H and the Rayleigh one 0.0136 per km at the ground:

| Angle from the sun | g = 0.76 (the page) | g = 0.65 (smoke or dust-like) |
|---|---|---|
| 10° | 880 | 550 |
| 20° | 350 | 325 |
| 30° | 150 | 180 |

At τ 0.1 the aerosol glow at 20° is about 35 times the Rayleigh sky there; at τ 1, about 350 times. A lower g spreads the glow: the 10-degree value falls and the 30-degree value rises. The colour of the glow follows the sunlight that reaches the scattering point. Near the sun that light is reddened (section 3), so the glow is orange-red close to the sun and fades to a pale orange-grey at 20 to 30 degrees for smoke. Dust gives a yellow-tan glow. Sulphate gives a white-gold glow.

Direct transmission at low sun is the disc (section 3), and the glow is the scattered light that comes from the sun's side. At 90 degrees from the sun (overhead at sunset) the aerosol's share is smaller and the sky shows mostly the Rayleigh blue and the ozone purple. The orange light that does reach the sky overhead comes from high air, which is why a pink or orange sky overhead needs sunlit air above the aerosol, not the aerosol itself.

## 5. The physical limit: what a truly pink sunset looks like
From the literature (qualitative, consistent with section 3):
- The sun can be no redder than the light that gets through. Strong reddening needs a long aerosol path, which also dims the sun. Past about τ 0.2 to 0.3 at the horizon the disc is gone, so the colour a viewer sees comes from the glow and from lit clouds.
- The usual pink or orange smoke sunset has three parts: a red-orange glow near the sun, lit cloud undersides in the reddened light (cloud above the smoke, or cloud lit through it), and a grey-brown sky from the absorbing smoke. The sky is rarely pink overhead.
- A pink sky overhead (the Belt of Venus, `research/twilight/01` section 2) is produced by reddened light scattered back from high air. Aerosol in that high air adds to it, but aerosol in the boundary layer mostly dims it.
- Clouds are the main way a sunset is pink. A cloud base is lit by the reddened light: the colour is that of the sun's light through the path below the cloud (computed in `research/twilight/01` section 5), and the brightness is the direct light times the cloud's density.

So the target for a rule is: the sun and glow redden with the aerosol type; the sun dims with the reported optical depth over the real path; a cloud lit through the aerosol is pink-orange; the sun disappears at strong haze rather than staying a dim disc.

## What is not covered
Aerosol humidity growth in detail (the page's humidity factor is a placeholder, see `03`), the angular shape of the aerosol phase function beyond Henyey-Greenstein, multiple scattering inside a thick smoke layer (single scattering overstates the glow there), and the eye's response at low light. None of these is measured here.
