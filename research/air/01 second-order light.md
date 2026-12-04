# Second-order sky light (0.8.5)

The air model sums light scattered once. Light scattered twice or more makes up a real share of the sky, mostly in blue, so the model adds a "fill" term. Until 0.8.4 the fill was one number (0.28, fading below 3° sun) times a fixed tint.

## Check
A Monte Carlo of the full air (Rayleigh, Mie g 0.76, ozone, black ground, camera on the ground) was run for sun heights 60° to -12° and seven view directions. Single scattering through the page's 16-step quadrature agrees within about 5% by day, 8% in blue at low sun, so it was left alone.

Multiple scattering is 5–60% of single scattering (red lowest, blue highest). The old fill overshot:

| Sun height | needed R / G / B | old R / G / B |
|---|---|---|
| 60° | 0.18 / 0.23 / 0.35 | 0.15 / 0.22 / 0.28 |
| 15° | 0.18 / 0.20 / 0.25 | 0.15 / 0.22 / 0.28 |
| 3° | 0.10 / 0.09 / 0.10 | 0.15 / 0.22 / 0.28 |
| -3° | 0.03 / 0.006 / 0.007 | 0.01 / 0.02 / 0.02 |

At 3° the sky was 1.5–1.7× too bright in green and blue; in twilight 2–5×.

## Change
`Atmo.ms` (`js/sun.js`) is now a small table by sun height giving a strength per colour, passed as `uMS` (vec3) in place of the scalar and fixed tint. Blue-heavy by day, grey near the horizon, zero below -6°.

## Not done
Haze dependence of the fill (a haze run was started, not finished); ground albedo (the reference had a black ground); the table is a rule fitted to a calculation, not a calculation. Accuracy of a few tens of percent is enough here.
