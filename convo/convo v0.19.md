# Generate Clouds — convo v0.19 (2026-12-22)

## Request
"It shouldn't automatically fetch live data. It should show something nearby first, then, with inactivity, prepare and fetch new data." Then: it seemed stuck; it was just too slow. Then, with a screenshot of Los Angeles drawn as a dark cloudy night with a "Sample sky" label: "I picked LA, which is bright, and has no clouds... then why do I get this?"

## Found
- Nothing was drawn until every request had answered.
- "Now" used the UTC hour: daytime places could be drawn at night.
- The forecast had not arrived, so a made-up cumulus sky was drawn. The reason it had not arrived is not known.
- City lights were drawn as large tiles. The Milky Way had a one-degree bright line that read as a searchlight.

## Built (0.9.16)
- What the device has is drawn first; the fetch waits for 4 s of quiet. The forecast is shown before the sea and grids are in.
- With no forecast: saved copy, the city list's cloud cover, or a plain clear sky. Never invented cloud.
- "Now" is the place's own hour. City lights are dots. The Milky Way's core is wider.

## Choices made (to redirect if wanted)
1. A sky chosen by hand is still fetched at once.
2. The wind over the Earth is fetched only when the camera is high (it only moves clouds from 10 km up).
3. The Milky Way still shows over cities at the Settings strength.
