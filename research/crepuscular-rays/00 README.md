# Crepuscular rays: research folder (2026-12-04)

Why: shafts of light and shadow from gaps in cloud are among the most recognisable sky effects, and the page has none (`research/02 light and colour of the sky.md`: "no crepuscular rays"; `research/rainbow/05`: "Not built"). Like the rainbow they are rare because several things must line up: a gap, a low-ish cloud base, enough haze, a view near the sun's line. This folder works out the physics, what the weather data can say, and a rule cheap enough for an iPad.

| File | Content |
|---|---|
| `01 physics.md` | Why shafts appear, why they seem to fan out, anticrepuscular rays, haze, sun height, phase function, contrast, rarity |
| `02 conditions and what the data knows.md` | The checklist; what Open-Meteo gives; what the drawn clouds must supply; a finding about the page's haze strength |
| `03 simulation and rule.md` | The reference calculation, the numbers, the fitted rule (formulas, GLSL pseudo-code, uniforms, gating), reading-panel text, four sample scenes, costs, what is not covered |

Sources: textbook atmospheric optics (Minnaert, *Light and Colour in the Open Air*; Lynch and Livingston, *Color and Light in Nature*; Bohren and Huffman for scattering; Koschmieder's visibility law; standard aerosol climatologies for optical depth and scale height). Numbers are rounded; the only measurements made by this project are in `03`.
