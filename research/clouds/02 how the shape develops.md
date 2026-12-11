# How the shape of a cloud develops (built in 0.9.11)

## The question
The time lapse showed clouds that moved, but the same shapes. Two faults were found:

1. **Shape.** Each layer was carried by its wind (frozen drift), and its only other change was a slow slide of the noise up through the layer: `uEvolve = simT / 900 × 0.55`. That is 0.55 of a lump in 15 minutes and 0.04 of a lump in one minute, the same for every cloud type, and it did not depend on the weather at all. So a cumulus and a sheet of stratus changed at the same, slow rate, and both looked like rigid cloud sliding past.
2. **Video.** The export stamped each frame when the recorder received it, not with its index. A slow render then made each frame last about a second in a player. Measured (headless, software GL): a 1-second, 24-frame request gave a file 20.6 s long with frames at 0.77, 1.69, 2.45 s … (`r_frame_rate` 1000/1). The rewrite (`js/video.js`) gives 24 frames at 42 ms each, `r_frame_rate` 24/1, duration 1.000 s.

## What the atmosphere sets
- **Updraught from CAPE.** Parcel theory gives the top speed of a rising parcel as w_max = √(2 × CAPE). It is an upper bound: parcel theory ignores pressure forces and entrainment, and observed updraughts are usually about half of it (sources below). So the rule uses a fitted fraction, **0.2 × √(2 × CAPE)**, floor 1.5 m/s, cap 25 m/s. Checked against the numbers the research already holds: fair-weather cumulus (CAPE 100–300 J/kg) gives 2 to 5 m/s; a storm (CAPE 2000–2600 J/kg) gives 12 to 15 m/s, which is inside the usual range for a storm updraught.
- **Turnover.** A lump of size L in a flow of speed w turns over in L / w. For a 1.3 km cumulus at 4.9 m/s that is about 4 minutes, inside the 5 to 30 minute life of a fair-weather cumulus (`research/01`). A 5 km storm cell at 14 m/s turns over in about 6 minutes.
- **Layered cloud** (stratus, stratocumulus, altostratus) has no strong updraught. Its churn is a few tenths of a metre a second from turbulence, plus a term for the wind's change with height (shear), which stirs the layer. Stratocumulus and stratus turn over in tens of minutes to hours, which is why sheets look as if they sit still.

## The rule (in `js/skymodel.js`)
| Layer | Churn speed w (m/s) | Turnover (cells) | Sideways push (cells) |
|---|---|---|---|
| Low, convective (cumulus, congestus, cumulonimbus) | 0.2 × √(2 × CAPE), 1.5 to 25 | w / cell | 0.05 + 0.035 w, 0.05 to 0.45 |
| Low, layered (stratocumulus) | 0.3 + 0.03 × shear | w / cell | same form |
| Low, layered (stratus, nimbostratus) | 0.12 + 0.03 × shear | w / cell | same form |
| Mid, altocumulus | 0.3 + 0.25 × min(1, CAPE/1000) + 0.03 × shear | w / cell | 0.05 to 0.3 |
| Mid, altostratus | 0.1 + 0.03 × shear | w / cell | 0.05 to 0.3 |
| High (cirrus, cirrostratus, cirrocumulus) | 0.2 + 0.01 × jet speed | w / cell | none |

The clock is the integral of the churn over one lump, in cells: `evol = (w / cell) × t`. Each hour's rate is added on from the hour before, so a change of weather changes the speed, not the shape at the join.

In the shader (`js/shader.js`, `cloudD`):
- The lumps move up through the layer by the layer's own clock (it used to be one shared clock).
- Slow eddies push the lumps sideways: a 2-D noise displacement of ± `dev` cells that changes as the clock turns. This is a domain warp. The shape turns over as it drifts, instead of sliding rigidly.
- The cover patches and the fine erosion move with the same clock (erosion at 3× and 6×: small eddies turn faster).
- The cirrus uses its own clock. The gust field of the wind keeps the old clock, so rain sway is unchanged.

The reading panel gets a **Shape** line with the churn speed, the reason (CAPE or shear), and the turnover time, so the rule can be checked against a photograph.

## Checked (headless, atlas samples, `GC.state.model.at`, 0.9.11)
| Sample | Low churn | Lump turnover | Low clock per minute | Low clock per 15 min (before: 0.55) |
|---|---|---|---|---|
| Cumulus (CAPE 300) | 4.9 m/s | 4 min | 0.23 cells | 3.4 cells |
| Congestus (CAPE 1100) | 9.4 m/s | 4 min | 0.25 cells | 3.7 cells |
| Cumulonimbus (CAPE 2600) | 14.4 m/s | 6 min | 0.17 cells | 2.6 cells |
| Stratocumulus (shear 9 m/s) | 0.6 m/s | 46 min | 0.02 cells | 0.3 cells |
| Stratus (shear 9 m/s) | 0.4 m/s | 147 min | 0.01 cells | 0.1 cells |

Altocumulus runs at about 2.8 cells over 15 minutes and altostratus at about 0.1; cirrus at about 0.2. The sheets keep their shape over a time lapse, as the research says they should.

Render check (cumulus and stratocumulus samples, 800 × 450, 0 / 1 / 15 min, old and new): the old build's 15-minute frame is the 0-minute frame moved along by the wind, with the same silhouettes. The new build's cumulus has reshaped (a large cloud's flat base and top changed, new heaps formed on the right); the stratocumulus sheet keeps its overall structure with slight change.

The cumulus at CAPE 300 sits at the upper end of the few m/s usually quoted for fair-weather cumulus, so a weaker day gives a slower churn (not checked against measured updraughts).

## Not done
- Not checked against a photograph or a simulation of a real cumulus. The 0.2 and the sideways push are fits, not measurements.
- No growth or decay of cloud within the hour. Cover still glides between hours (as before). Tops do not grow from surface heating through the morning; the upward slide is a churn, not a rising top.
- The warp adds two noise calls per march step in the low and mid layers. The cost on an iPad is not yet measured (todo).
- Cell birth and death (a cumulus forming and dissipating inside one hour) is not modelled.

## Sources
- Parcel theory, w = √(2 CAPE) as the upper bound: https://twister.caps.ou.edu/METR4403/lectures/lecture02_parceltheory_skewT_2022.pdf and https://www.inscc.utah.edu/~krueger/5300/CAPE.pdf
- Observed updraughts are about half of the CAPE estimate: https://www.weather.gov/media/lmk/soo/svr_parameters.pdf
- Entrainment and the updraught limit: https://arxiv.org/abs/2301.04712 (JAS 2023 ECAPE)
- Life cycle of cumulus and sheets: `research/01 the sea above - clouds.md`
