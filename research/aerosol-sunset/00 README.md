# Aerosol sunsets: research folder (2026-12-20)

This folder asks how smoke, dust, sea salt and sulphate haze make a sunset pink, red or orange, what the forecast data can say about it, and what the page's aerosol term does today. Smoke and dust are the main cases; sea salt and sulphate are used for contrast. It covers the physics (extinction by particles 0.1 to 1 micron, the Ångström exponent by type, how optical depth reddens and dims the sun, the glow and the sky 10 to 30 degrees from the sun), the data (what Open-Meteo gives and does not give), a read-through of the page's current air model with its candidate faults, and a plan for a short fitted rule. It changes no code and no page file. Volcanic and stratospheric layers, and the plume of any one fire, are not in the data and are labelled Made-up wherever they come up.

| File | Content |
|---|---|
| `01 physics.md` | Mie extinction and the Ångström exponent by type; typical optical depths; the reddening and dimming of the sun, the glow and the sky; the physical limit of a truly pink sunset |
| `02 conditions and what the data knows.md` | The fields the page reads, the fields it lacks, what must line up, what is Made-up |
| `03 what the page does now.md` | The page's aerosol term read from `js/sun.js`, `js/shader.js` and `js/skymodel.js`; what it does to the sun and glow; candidate faults |
| `04 plan for the fit.md` | The fitted rule (parameter, reference value), the reference run, and how the headless renders will be judged |

Labels used in the notes:
- **From the literature**: rounded values from standard aerosol optics (AERONET-based climatologies of optical depth, Ångström exponent and single-scattering albedo; Henyey-Greenstein and Cornette-Shanks phase functions). Not measured here.
- **Computed**: from the Beer-Lambert and single-scattering integrals in this folder, run with the page's own Rayleigh and ozone constants (copied from `js/sun.js`, not edited). Scratch scripts live outside the repo.
- **From code**: read from the page's files, with the line number. Checked by running `js/sun.js` under Node in a sandbox.

Related: `research/twilight/` (sun-depression and twilight colours, whose haze result is revisited in `03`), `research/crepuscular-rays/` (AOD ranges, used here too), `research/lessons.md`.
