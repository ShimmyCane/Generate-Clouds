# Cloud identification: three photographs (2026-12-02)

Three photographs from the project owner's own collection were used to add cloud *forms* (species and varieties) to the weather model. The photographs are not in the repo. Terms follow the WMO International Cloud Atlas: **genus** (the main type), **species** (the shape), **variety** (how the pieces are arranged or how thick they are).

## 1. Dark blue sheet over a clear strip of dusk sky
- **Reading:** Stratocumulus stratiformis, probably opacus (too thick to see the sun through), with undulatus (wave-like bands) in the lower part.
- **Why:** The cloud is a layered sheet of rolls and slabs with soft lumpy undersides, and a long clear strip lies along the horizon. The base looks low (a few hundred metres to 2 km).
- **How sure:** Fairly. Altostratus or nimbostratus would be smooth and rainy; this one has structure.
- **Why it is dark:** after sunset the sheet is lit only by the sky above, and the thick bases shade themselves. The pink strip is the low sun under the sheet's edge.

## 2. Large white clumps with blue gaps, in rows
- **Reading:** Altocumulus stratiformis perlucidus (gaps let light through), with the clumps in rows (undulatus).
- **Why:** Clumps about 1 to 5° wide (a thumb to three fingers at arm's length) with shaded undersides, covering most of the sky, with blue between them.
- **How sure:** Moderately. Clumps wider than about 5° would make it stratocumulus perlucidus; the photo sits close to that line, and the clumps near the zenith look bigger than near the horizon because of perspective.

## 3. Small tufts that thin toward the horizon
- **Reading:** Altocumulus stratiformis perlucidus, partly floccus (small ragged tufts), with radiatus (rows that seem to meet at a point, a perspective effect) on the left.
- **Why:** Clumps 1 to 3° wide, many of them ragged, with a clear gap on the horizon.
- **How sure:** Moderately. If the clumps were under 1° (a fingertip at arm's length) it would be cirrocumulus.

## How the model uses this
The weather feed gives amounts, not shapes, so the forms are chosen by rules (`js/skymodel.js`):

| Rule | Form |
|---|---|
| Stratocumulus, wind changes 10 m/s or more between 1.5 and 5.5 km, air moist (spread under 6 °C) | stratiformis undulatus: clumps stretched into rows across the wind |
| Stratocumulus, cover under 85% | stratiformis perlucidus |
| Stratocumulus, cover 85% or more | stratiformis opacus |
| Altocumulus, cover under 45%, CAPE over 300 | floccus: small ragged tufts |
| Altocumulus, wind change 10 m/s or more | stratiformis undulatus |
| Altocumulus, cover 50 to 90% | stratiformis perlucidus: cover held at 78% so gaps stay |
| Altocumulus, cover 90% or more | stratiformis opacus |

**Mid layer change:** cover of 70% or more used to be called altostratus. Now it is altostratus only when the air is humid (humidity 75% or more), the high layer is thickening (60% or more), or steady rain is reported. A dry, mostly covered mid layer stays altocumulus, as in photographs 2 and 3.

**Not in the data:** no free feed gives mid-level instability or the true wind shear at cloud height, so CAPE and the 850 / 500 hPa wind difference stand in. The reading panel names the form and the reason.

**Not done:** radiatus (rows that converge) is only perspective in the model; castellanus (turrets), lenticularis and virga are not drawn. See `05 cloud forms seen from above - stubs.md`.
