# Wind and gusts: why rain does not fall on a steady slant (research, 2026-12-04)

Why: the first slanted rain used one number, wind ÷ fall speed, held constant. Real wind comes in surges and lulls: the rain leans, straightens, leans the other way a little, and the streaks near you flick with each gust. This note collects what is known about gusts, runs a small simulation, and records the rules put in the page (0.8.3).

## What wind does (summary of standard boundary-layer knowledge)
- **Mean plus turbulence.** Near the ground the wind is a mean speed U plus fluctuations. The size of the fluctuations is the turbulence intensity I = σ ÷ U (σ is the standard deviation). Open flat country: about 0.15 to 0.20. Towns and hills: 0.25 to 0.35. Light winds are proportionally gustier (I rises as U falls, because the mean shrinks while mechanical mixing and convective eddies stay).
- **Gust factor.** The strongest short gust in an hour is the mean plus a "peak factor" of about 2.6 to 3.3 standard deviations. A forecast gust of 14 m/s over a mean of 8 m/s therefore means σ ≈ 2 m/s, I ≈ 0.25. The page uses `σ = (gust − mean) ÷ 3`.
- **Time scale.** Eddies of size L carried at speed U last about L ÷ U. With L of 100 to 300 m the integral time scale is 10 to 40 s, longer in light wind. A gust is felt as a surge of seconds, a lull the same, with slower swells over minutes.
- **Spectrum.** Energy sits in slow variations and falls off steeply for fast ones (von Kármán / Kaimal shape, slope −5/3 in the middle range). So the signal is smooth with a few sharp peaks, not white noise.
- **Direction swings.** The wind direction wobbles with the speed. The sideways component has a standard deviation about 0.8 × I radians (8 to 15 degrees for I from 0.15 to 0.30). Gusts usually come from slightly different directions to the lulls (veer in a gust is common over land).
- **Frozen turbulence (Taylor's hypothesis).** Gusts are patterns carried along by the mean wind. A gust seen at one place arrives downwind after distance ÷ U. Visible in a field of grass or on a lake as dark patches sweeping across.
- **Height.** Wind rises with height, roughly logarithmic over open ground (10 m wind about 1.3 × the 2 m wind); the turbulence fades with height. Rain falling through a deep layer sees the stronger upper wind, but also averages many gusts.
- **Squalls and gust fronts** (not in the weather data, so not drawn as real): cold outflow from a shower can push a sudden step of 10 to 20 m/s lasting minutes, with a sharp change of direction. Left as a future "Made-up" feature.
- **Snow and spray.** Light snow flakes follow gusts almost exactly (fall 1 m/s against gusts of several m/s, so streaks go nearly flat in a surge). Strong wind lifts settled snow (blowing and drifting) and lifts spray off water. Not drawn yet.

## Simulation (numbers computed, script not kept: project rule)
Python with numpy: three hours of wind at 4 Hz made by spectral synthesis (von Kármán-like shape), then measured.

| Mean U (m/s) | I | Integral time (s) | Gust factor 3 s (max in 1 h) | Peak factor | Time below 0.5 U | Time above 1.5 U | Direction sd (°) |
|---|---|---|---|---|---|---|---|
| 3 | 0.30 | 41 | 1.98 | 3.27 | 4.9% | 4.3% | 15 |
| 8 | 0.20 | 17 | 1.53 | 2.63 | 0.7% | 0.6% | 9.5 |
| 8 | 0.30 | 17 | 1.91 | 3.02 | 5.0% | 4.5% | 15 |
| 14 | 0.17 | 10 | 1.55 | 3.24 | 0.1% | 0.3% | 8 |
| 8 | 0.15 (long scale) | 32 | 1.48 | 3.18 | 0.1% | 0.0% | 7 |

Finding 1: a gusty hour (I of 0.3) spends about 5% of the time under half the mean and 5% over one and a half times it: a rain slant that is almost doubled or almost halved, now and then.

**Rain curtain sway.** A drop at height h left the cloud base some time ago and was blown by the wind it fell through: sideways shift = the wind added up over the fall time. The wobble of that shift, against the wind's own wobble (I = 0.22, U = 8 m/s):

| Fall speed (m/s) | Fallen | Fall time (s) | Mean slope | Slope sd | sd ÷ mean | Wind sd ÷ mean |
|---|---|---|---|---|---|---|
| 1 (snow) | 50 m | 50 | 8.0 | 1.06 | 0.13 | 0.22 |
| 1 | 1 km | 1000 | 8.0 | 0.31 | 0.04 | 0.22 |
| 4 (rain) | 50 m | 12 | 2.0 | 0.35 | 0.18 | 0.22 |
| 4 | 300 m | 75 | 2.0 | 0.24 | 0.12 | 0.22 |
| 4 | 1 km | 250 | 2.0 | 0.15 | 0.07 | 0.22 |
| 8 (big drops) | 50 m | 6 | 1.0 | 0.19 | 0.19 | 0.22 |

Finding 2: the whole curtain wobbles much less than the wind (a long fall averages many gusts), but the last tens of metres feel nearly the full gust. So distant rain shafts lean smoothly with a slow swell, while rain near the ground and near the lens flicks with every surge.

## What changed in the page (0.8.3)
- **Model (`js/skymodel.js`):** gust intensity `gustI = (gust − wind) ÷ 3 ÷ wind`, held between 0.06 and 0.4 (if no gust is reported, gust = 1.5 × wind). Direction swing `0.8 × gustI`. These and the rain fall speed go to the shader as `uGust`. The reading's Wind line now says the wind arrives in surges and lulls, with the gust speed.
- **Shader, rain veil (`js/shader.js`):** the slant at each height is multiplied by `1 + gustI × g`, where `g` is a smooth moving noise field (`gustF`) carried downwind at the wind speed, sampled at the time the drops left the cloud (averaged over three times down the fall, so tall curtains sway less) plus a direction swing from a second field. Gusts sweep across the ground as patterns.
- **Near-lens streaks:** their slant follows the gust at the camera now, with no averaging, so they flick.
- Everything runs with the time-lapse clock, so a still frame is one instant of the gusts and a playing sky shows them move.
- **Not caused by the data:** the pattern is a made-up but statistically right wobble. Only its size comes from the forecast gust.

## Check of the page's own gust field (0.8.4)
The shader's gust pattern (`gustF`) was ported to a script and sampled at one point for 20,000 s, then compared with the simulation above. Script not kept.

| Mean wind | sd, first version | sd, fixed | Integral time, first | fixed | Integral time, simulation |
|---|---|---|---|---|---|
| 3 m/s | 0.72 | 0.96 | 22 s | 36 s | 41 s |
| 8 m/s | 0.73 | 0.98 | 13 s | 18 s | 17 s |
| 14 m/s | 0.70 | 0.99 | 9 s | 10 s | 10 s |

The first version was a guess: its amplitude was 28% under the intended intensity (so the strongest gust was about 2.2 sd, not 3) and it decorrelated too fast in light wind because of an extra time term. Fixed by scaling the amplitude (5.5 to 7.6) and slowing the time terms. Remaining differences: the pattern is slightly flat-topped (kurtosis 2.5 to 2.7 against 3 for a normal curve) and it has no sharp spectral slope; both are small beside the forecast's own gust error.

## Not done
- Squall and gust-front pulses (step change, direction jump, shelf cloud and dust or spray ahead): Made-up, to label when built.
- Blowing snow, spray off water, trees and grass moving in the gusts, wave patches under gusts.
- Wind sound that rises and falls with gusts; rain sound.
- Height profile of turbulence (the model uses one intensity for the whole curtain).
