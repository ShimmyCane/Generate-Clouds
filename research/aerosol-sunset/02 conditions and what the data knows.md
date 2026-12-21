# Aerosol sunsets: conditions, and what the data knows

## Caveat on the source
The Open-Meteo documentation could not be read from this session (the host is not in the session's allowed network), so the field definitions below come from the project's own research notes (`research/03 weather data sources.md`, `research/crepuscular-rays/02`) and from how `js/weather.js` and `js/skymodel.js` read them. They need checking against the live documentation before any fit relies on them, especially the units of `dust` and whether `aerosol_optical_depth` is at 550 nm.

## What the page reads (from code)
`js/weather.js` line 21 requests `pm2_5`, `pm10`, `aerosol_optical_depth` and `dust` from the air-quality host; line 124 maps them to `pm25`, `pm10`, `aod`, `dust`. Humidity (`rh`), visibility and the three cloud covers come from the forecast. `js/skymodel.js` lines 142 to 152 use:

| Field | Use in the page | Notes |
|---|---|---|
| `aod` (aerosol optical depth) | `hz = 0.6 + 6.5 × aod` (haze multiplier) | the only term that sets the amount of aerosol; see `03` |
| `pm25`, `pm10` | fallback `hz = 0.7 + pm25/12` if no AOD; tint from `pm25/90` | the fine share `pm25/pm10` is the only type clue in the data (unused by the page so far) |
| `dust` (µg/m³, surface) | tint from `dust/150` | the page tints scattered light only |
| `rh` | haze × (1 + (rh − 85)/20) above 85% | see `03` on a possible double count |
| `vis` | fallback haze, 40/vis | only if no AOD or PM |
| cloud cover low, mid, high | which layers are lit and how much | existing |
| sun height | `Sun.pos` from place and time | exact, no data needed |

## What the data does not give
- Aerosol type. The fine share (`pm25/pm10`) and `dust` suggest it: fine-rich air (ratio 0.8 to 0.9) is smoke or urban; dust-rich air has a low fine share (about 0.1 to 0.3); sea salt is coarse (about 0.3 to 0.5). The rule is rough and has known misfits (sea salt).
- Particle size and the Ångström exponent. Inferred only from the fine share.
- Single-scattering albedo (how absorbing the smoke is). Not in the data.
- Altitude of the layer. Open-Meteo gives a surface concentration and a column optical depth, not a profile. A smoke plume at 3 to 5 km and a boundary-layer haze of the same optical depth give opposite sunsets (`01` section 3 and 5).
- Which fire, which plume, where it is going. The forecast is a model field, not a plume tracker.
- Stratospheric aerosol and volcanic layers. Not in the data at all.

## What Open-Meteo's aerosol is
The air-quality values come from a chemical transport model (CAMS, per the project notes), which is a forecast with some constraint from satellite and ground observations. It is a model field on a grid of tens of kilometres, not a measurement at the place, and its optical depth is an ambient quantity (humidity effects are meant to be in it, which bears on the page's humidity factor; not verified here). A sunset from the page is therefore a picture of the model's air, and the reading panel should say so.

## What must line up for a strong, coloured sunset
| Need | Data | Verdict |
|---|---|---|
| Aerosol on the sun's path, enough to colour the light (τ about 0.1 to 1 in the layer the sun's light crosses) | `aod`; the layer's height is not in the data | Partly. The amount is in the data; where it sits is not |
| Fine particles (smoke, urban) for a red sun; coarse (dust) for a yellow-tan one | `pm25/pm10`, `dust` | Rough. Enough for a type guess |
| Low sun (the path is long: sun 0 to -1 degree seen from the ground or from height) | `Sun.pos` | Yes |
| Clear line of sight to the sunward horizon (no low cloud there; cloud beside the sun is fine) | `low`, `mid` cover; horizon direction not in the data | Partly. Cover is in the data, the direction is not |
| Cloud to light (a cloud base at the height the light reaches) | cloud heights from LCL and freezing level (existing) | Existing rule; good enough |
| Not too much aerosol (above about τ 0.3 the disc goes out, `01` section 3) | `aod` | Yes, but the page never fades the disc (`03`) |
| Dry air (humidity growth is weak below 85%) | `rh` | Yes |

Rarity: the strongest colours need smoke or dust aloft, a low sun, a clean sunward horizon and cloud to light. Boundary-layer haze with a low sun gives a dim red disc, a grey-brown glow and little colour in the clouds.

## Made-up
- Volcanic and stratospheric layers (second glow, lit stratospheric clouds): label Made-up and keep the Adjust option, as `research/twilight/02` says.
- An elevated smoke layer and its height, the colour of a named fire's smoke, and any plume's place: Made-up.
- Brown or grey tint of the sky from absorbing smoke, where the fine share is missing: Made-up (a default type).
- Any colour reading for a sea-salt or dust type from the fine share alone: label as an inference.

The reading panel's "What this is not" note (project rule) should name the vertical layout, the model source, and the type inference.
