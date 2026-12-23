# Generate Clouds — convo v0.22 (2026-12-23)

## Request
"Wow, it looks like you made a whole different ok thinking that it would still use the engine from the generate clouds. Is there a way you can think of a method to combine the two so that they still feel graphically the same"

Read as: the night page looks like another app; it should be drawn by the Generate Clouds engine.

## Method
One engine, two ways of looking. The night page stays its own page behind ⚙️, and hands the cloud engine three things: clear air, the camera as the phone is held, and the full star catalogue.

## Built (still 0.10.0, draft pull request)
- The night page's own renderer is gone. Sky, ground, Sun, twilight, Moon, Milky Way and planets are the cloud page's.
- Same buttons, panels and ⚙️ as the cloud page.
- All 5,044 catalogued stars drawn by the engine; hills hide them.
- Cloud page: five sample skies render pixel for pixel as before.

## Choices made (to redirect if wanted)
1. Kept as a second page rather than a mode inside the cloud page: the cloud page's controls and saved state stay untouched. Cost: switching reloads.
2. The Moon is its true size, as on the cloud page (the first version drew it larger).
3. The cloud page keeps its own 288 stars and 15 constellations for now.

## Not checked
A real phone: sensors, smoothness, heat. Tests used software rendering and made-up sensor readings.
