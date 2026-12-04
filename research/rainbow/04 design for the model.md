# 04 Design for the model

## What changed from the first version
First version: if rain falls and the sun is above the horizon, draw a bow, dimmed a little by cloud cover. Result: a bow every time it rained. Not rare, and not physical.

## Now (0.8.2)
1. **The bow exists only where sunlight reaches the rain.** For each view ray through rain, the shader finds the middle of the rain along the ray and follows light from there toward the sun through the low cloud layer (6 short steps, the same cloud function the sky uses), then applies mid and high cover factors. Light reaching the rain = exp(−0.5 × optical depth). A bow under a solid sheet cannot happen; one appears under a drawn gap. Rain farther than about 5 to 12 km fades out of the bow.
2. **Colour and shape from the simulation** (`06 simulations.md`): a 512 × 5 table of light against angle from the point opposite the sun, for five drop-size mixes. It holds the primary bow, the fainter secondary, the halo inside the primary and the dark band between the bows.
3. **Brightness** = table × the colour of the sunlight at height (a low sun gives an orange bow) × vividness × light reaching the rain × enough drops along the ray (1 − exp(−12 × rain depth)).
4. **Which row:** from the weather code and rain rate: drizzle codes (51 to 57) drizzle; steady rain (61 to 67) light to steady rain by rate; showers and thunderstorms (80 to 99) the big-drop shower; hand-set rain steady rain. Vividness 0.25, 0.5, 0.7, 0.85, 1.0 down the rows.
5. **Where it can be seen:** from below the cloud base, looking toward the point opposite the sun. Above the cloud base the veil is not drawn, so the full circle seen from an aircraft is not built.
6. **Reading panel:** a Rainbow line with a checklist. Each condition is marked met, not met, or "cannot be known from data".

## Parameters (single place to tune)
| Name | Where | Value |
|---|---|---|
| Profiles | `js/bowdata.js` | generated from the simulation; do not edit |
| Light steps to the sun | `sunReach()` in `js/shader.js` | 6; optical depth × 0.5 (leniency: a real bow needs only a thin gap) |
| Mid / high cover factors | same | 0.75 / 0.25 |
| Sun height limits | veil | above 0° and below 42° |
| Bow brightness | veil | 2.2 × sunlight colour × table |
| Enough drops | veil | 1 − exp(−12 × rain depth) |
| Fade with distance | veil | 5 to 12 km |
| Vividness per row | `js/skymodel.js` | 0.25 / 0.5 / 0.7 / 0.85 / 1.0 |

## Known simplifications
- Drop size changes the bow through the five table rows (not continuously).
- No supernumerary arcs (broad drop mixes wash them out anyway), no true fogbow, no reflected-light bows, no polarisation, no flattening of large drops.
- Rain patches are the shader's rain cells, so a "foot" (a stub of bow in a narrow shaft) happens naturally and a full arch needs a wide rain shaft.

## Result of the first render (2026-12-04, before the simulation)
- With the sunlight trace switched off the geometry was right: primary 42° with red outside, a fainter secondary at 51° with reversed colours, centred opposite the sun.
- With the trace on, a sun only 6° up shines through about 3.5 km of tall shower cloud, so almost no light reaches the rain and no bow appears. This matches the research (low-sun bows need a clear sun-side horizon) and is why the sample sky uses a sun about 22° up and 20% low cloud.
- In the sample the bow shows as coloured feet near the horizon and a paler arch overhead. Partial bows are expected: the gap decides which part lights up.
- Two bugs found on the way (shader helper order, and a snippet that landed in the wrong function) are fixed.
