# Generate Clouds — convo v0.23 (2026-12-23)

## Requests
"it froze" (with a screenshot of the night page in a computer browser)
"when I look down, I should see a map of my location"

## The freeze
The night page was building the whole cloud shader. Now it builds a small one with no cloud code. In software rendering the longest stall went from 8 s to under 1 s.

## The map
Looking down shows the OpenStreetMap map round the place, in perspective, facing the right way, with a dot for where you are.

## Choices made (to redirect if wanted)
1. Drawn as it would look from 300 m up, so a few streets show.
2. It is the night page's only use of the network: tiles are asked for only after looking down, and "Map underfoot" in ⚙️ turns it off.
3. The ground away from the map is now flat.
4. The saved location keeps four decimals (about 10 m), so the dot is in the right place.

## Not checked
The computer that froze, and a real phone.
