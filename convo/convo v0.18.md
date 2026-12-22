# Generate Clouds — convo v0.18 (2026-12-22)

## Request
The owner sent a photograph: "It's a windy day but gosh look at these clouds and moon. Continue." The photograph is not stored here.

## Taken to mean
Do what was done with earlier photographs: identify the sky, see what the page draws for it, and close the gaps.

## Found
- The clouds: cumulus fractus and small flattened cumulus, pink on the faces the sun still reaches. A nearly full Moon.
- The page had no fractus, and after sunset it drew the whole sky mauve. The cause of the second was the red ozone number in the air model.

## Built (0.9.15)
- Cumulus fractus from gusts and CAPE (`js/skymodel.js`, `js/shader.js`, `js/renderer.js`).
- Red ozone 0.65 → 2.7 (`js/sun.js`, `js/shader.js`), checked against a full-spectrum calculation (`research/twilight/05`).
- Atlas: Windy evening, torn cumulus. Texts that promised purple skies corrected; the sample "Purple light over a hazy horizon" is now "Twilight through haze".

## Choices made (to redirect if wanted)
1. The ozone change applies to every sky, and is most visible at dusk. It is its own commit, so it can be dropped alone.
2. Torn heaps are not drawn in streets.

## Checked (headless, software GL, network blocked)
- Before and after on twelve sample skies; no page errors. Not checked on a device or with live weather.
