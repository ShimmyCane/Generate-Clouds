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

# Round 2: four more photographs (2026-12-03)

Photos are not in the repo; no places are named.

## 4. Packed heaps seen from above, grey layer higher up
- **Reading:** closely packed **cumulus mediocris / stratocumulus** tops (bumpy white deck, grey shaded hollows), with a smooth grey **altostratus or altocumulus stratiformis opacus** layer above and a clear blue gap between.
- **Model:** the lumpy deck is the existing "Sea of clouds" sample. The towering bumps are only partly there (stratocumulus "thicker in places"). The smooth upper layer is altostratus.

## 5. Fine ripples across a deck at sunset, from above
- **Reading:** **undulatus** (stratocumulus or altocumulus; the deck is below the aircraft, so not cirrocumulus). Rows of crests about 0.5 to 1 km apart, with one wider wave band running through them. Low sun lights the crests and leaves the troughs in shade; the pink is sunset light through a long path of air.
- **Model:** tighter rows with stronger shear (stretch 1.6 to 3), and a new sample, "Ripples from above at sunset".

## 6. Scattered heaps in lines, grey layer above
- **Reading:** cumulus **humilis / mediocris**, many lined up along the wind (**cloud streets**), with shadows on the ground; above, a flat-based grey sheet (altostratus or altocumulus opacus) with a sharp lower edge.
- **Model:** new rule and sample "Cumulus in streets". The flat-edged upper sheet is not drawn with a sharp base yet.

## 7. Heaps and flat patches at street level
- **Reading:** cumulus **mediocris** over stratocumulus **stratiformis perlucidus / opacus** patches, bright where lit, grey where the sheet is thick. The diagonal bright lines are reflections or light streaks in the glass, not clouds.
- **Model:** covered by the cumulus and stratocumulus forms.

## New rules
| Rule | Form |
|---|---|
| Cumulus, CAPE under 250 | humilis |
| Cumulus, CAPE 250 or more | mediocris |
| Cumulus, low wind 6 m/s or more, wind change under 8 m/s, cover under 70%, CAPE under 900 | in streets: pattern stretched along the wind (3×) |
| Undulatus rows | stretch = 1 + wind change / 10, held between 1.6 and 3 |

**Also built (2026-12-03):** a full altocumulus sheet (opacus) and altostratus now have a flat, sharp lower edge; stratocumulus with CAPE of 150 or more grows heaps up out of the sheet; sample "Lumpy deck from above".

**Not done:** real streets need the wind to be steady with height, which the data only approximates.

# Round 3: a windy evening (2026-12-22)

The photograph is not in the repo; no place is named.

## 8. Torn heaps lit pink, clear blue above, the Moon up
- **Reading:** **cumulus fractus** and small flattened cumulus, broken, seen low on one side (up to about 17° above the horizon), with a clear sky overhead. A nearly full Moon about 30° up. Sun at or just below the horizon.
- **Why:** ragged outlines with no firm edge, on a day the owner called windy. The pink faces are reddened sunlight from behind the camera; the grey-lavender parts are lit only by the sky.
- **How sure:** Moderately. A broken stratocumulus seen from the side would look much the same at that distance.
- **Model:** new form "fractus" and sample "Windy evening, torn cumulus". The colour of the sky led to `twilight/05 the red ozone number.md`.

| Rule | Form |
|---|---|
| Cumulus, gusts rising from 9 to 16 m/s, CAPE under 300 (fading out by 700) | fractus, named from about 12.5 m/s: outlines pulled into shreds, finer erosion, not drawn out into streets |

The gust is a stand-in for the turbulence at cloud height. The thresholds are judged from one photograph and the cloud atlas, not measured.

**Not matched:** the Moon is drawn at its true size and looks smaller and dimmer than in the photograph, where the lens spreads its light; the clouds come out a little more orange; where the heaps sit depends on the date.
