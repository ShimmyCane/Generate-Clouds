# 04 Design for the model

## What changed from the first version
First version: if rain falls and the sun is above the horizon, draw a bow, dimmed a little by cloud cover. Result: a bow every time it rained. Not rare, and not physical.

## Now
1. **The bow exists only where sunlight reaches the rain.** For each rain sample along a view ray that lies near the bow (within about 3° of the 42° or 51° ring), the shader follows the ray from the drop toward the sun through the low cloud layer (6 short steps, the same cloud function the sky uses), then applies a mid and high cover factor. Light reaching the drop = exp(−optical depth). A bow drawn under a solid sheet cannot happen, and one appears under a drawn gap.
2. **Colour** from a spectrum along the 1.9° width of the primary, red outside; the secondary at 22% brightness with reversed order; Alexander's dark band darkens the rain between the bows.
3. **Brightness** = spectrum × the colour of the sunlight at height (so a low sun gives an orange bow) × vividness × light reaching the drops × how much rain lies along the ray (the veil's own opacity).
4. **Vividness** (`bow`, 0 to 1) from the weather code and rate: showers and thunderstorms 1.0; steady rain 0.7; drizzle 0.3; hand-set rain 0.8.
5. **Where it can be seen:** from below the cloud base, looking toward the antisolar side. Above the cloud base the veil is not drawn, so the full circle seen from an aircraft is not built.
6. **Reading panel:** a Rainbow line with a checklist. Each condition is marked as met, not met, or "cannot be known from data".

## Parameters (single place to tune)
| Name | Where | Value |
|---|---|---|
| Primary ring, red / violet | `rainbow()` in `js/shader.js` | 42.4° / 40.5° |
| Secondary ring, red / violet | same | 50.3° / 53.7° |
| Secondary strength | same | 0.22 |
| Sun height limits | veil | above 0° and below 42° |
| Light steps to the sun | `sunReach()` | 6, optical depth × 0.5 (leniency: a real bow needs only a thin gap) |
| Mid / high cover factors | same | 0.75 / 0.25 |
| Vividness | `js/skymodel.js` | 1.0 / 0.7 / 0.3 |
| Bow brightness | veil | 1.0 × sunlight colour × vividness × light reaching the rain |
| Drops enough along the ray | veil | 1 − exp(−12 × rain depth), so a modest rain depth is enough; the bow does not depend on how opaque the veil is |

## Known simplifications
- Drop size does not narrow or widen the bow; only brightness changes.
- No supernumerary arcs, no fogbow, no reflected-light bows, no polarisation.
- Rain patches are the shader's rain cells, so a "foot" (a stub of bow in a narrow shaft) happens naturally and a full arch needs a wide rain shaft.

## Result of the first render (2026-12-04)
- With the sunlight trace switched off the geometry was right: primary 42° with red outside, a fainter secondary at 51° with reversed colours, centred opposite the sun.
- With the trace on, a sun only 6° up shines through about 3.5 km of tall shower cloud, so almost no light reaches the rain and no bow appears. This matches the research (low-sun bows need a clear sun-side horizon) and is why the sample sky uses a sun about 22° up and 20% low cloud.
- In the sample the bow shows as coloured feet near the horizon and a paler arch overhead. Partial bows are expected: the gap decides which part lights up.
- Two bugs found on the way (shader helper order, and a snippet that landed in the wrong function) are fixed.
