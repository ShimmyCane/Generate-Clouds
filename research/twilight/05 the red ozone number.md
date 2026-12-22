# The red ozone number (0.9.15, 2026-12-22)

## What was wrong
After sunset the page drew the whole sky mauve. A photograph from the project owner, taken about sunset, has a pale blue sky with pink only on the clouds. Sampled away from the clouds, red to blue (screen values) was 0.74 to 0.80 in the photograph and 0.90 to 0.96 on the page with the sun just below the horizon.

The air model uses three colours. Its ozone absorption for red was 0.65 (per 1000 km at the densest height), which is about right for light of exactly 680 nm. The screen's red covers roughly 560 to 700 nm, and ozone absorbs most near 600 nm, so the single wavelength misses most of the absorption.

## The check
Single scattering of sunlight through the page's own air (same Rayleigh, aerosol, ozone layer and planet), once with the three channels and once with 41 wavelengths (380 to 780 nm) turned into screen colour with a fit of the CIE matching curves (Wyman, Sloan and Shirley, 2013). Ozone cross-sections and the matching-curve fit are typed from memory of the literature. Sunlight above the air is taken as flat, which is the page's white sun.

Looking away from the sun, linear light, red / blue (green / blue agreed to 0.01 in every case):

| View up | Sun | Three channels, old | Full spectrum |
|---|---|---|---|
| 30° | +3° | 0.67 | 0.51 |
| 30° | 0° | 1.12 | 0.69 |
| 30° | −2° | 1.37 | 0.68 |
| 50° | 0° | 0.93 | 0.59 |

## The fit
Red ozone was varied against the full spectrum: sky red/blue for views 5 to 85° with the sun +6 to −3°, and direct sunlight's red at 1, 4 and 9 km.

| Red ozone | Sky error (mean \|log10\|) | Direct-sun red error |
|---|---|---|
| 0.65 (old) | 0.208 | 0.188 |
| 1.9 | 0.093 | 0.112 |
| **2.7 (now)** | **0.050** | 0.063 |
| 3.1 | 0.062 | 0.040 |

2.7 is used (`BO` in `js/sun.js` and `js/shader.js`). Green (1.881) and blue (0.085) are unchanged.

The Belt of Venus was checked separately (sun −1 to −3°, views 8 to 20°): the old value made it 1.8 to 3 times too red; with 2.7 it is within 7 to 31% of the full spectrum.

## What changes on the page
- Day: hardly any change.
- Sunset horizons: still yellow, orange and red.
- Upper sky from sunset into twilight: blue where it was mauve.
- Belt of Venus: paler.
- `01 physics.md` §3 (the old 0.0098 zenith red) and `04 built.md` (violet skies) describe the page before this change.

## Not done
- The fill table `Atmo.ms` (second-order light) was fitted against a reference that used the old number. It is not refitted.
- The reference is single scattering without refraction.
- Stratospheric aerosol (which can give a real purple light) is not in the weather data.
- One photograph, from a phone that sets its own white balance. The calculation is the evidence; the photograph prompted it.
