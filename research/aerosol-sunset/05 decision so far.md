# Aerosol sunsets: decision so far (step 1 gate, scratch fit)

Status: **no change to the page.** `js/sun.js`, `js/shader.js`, `js/skymodel.js`, `js/core.js`, `index.html` and `convo/` are unchanged. The shared air model is not changed until the look is agreed. This note records what was tried, what was measured, and the decision the look needs before any edit.

## 1. Reference evidence: not obtained

- **Wikimedia Commons** (open-licence sunset photographs): four API requests returned HTTP 429 (too many requests), with waits of 90 s and 200 s between them. The last one returned a 200 with `cirrussearch-too-busy-error`. No image was downloaded.
- **Openverse** (open-licence image index): the sandbox proxy refused the host (403). Not retried; the host is not on this environment's allowlist and was not added.
- **User photographs:** none supplied.

So the fit below is checked against the physics of the page's own air model only. It is **not** checked against a photograph. The look gate in `04` section 4 (the six scenes compared with real skies) is still open.

## 2. Daytime control (before any change)

The page's `js/sun.js` was loaded unchanged in node (a scratch harness outside the repo) and its air functions recorded for three haze values (1, 2, 4; the page's default is 1) at sun heights 60, 20, 8, 0, -1 and -4 degrees. Recorded: the sun colour at ground, the sky 10, 20, 30 and 60 degrees from the sun, and the average sky light at 2 km.

Baseline file (scratch, not in the repo): `/tmp/claude-0/s/809517890466/scratchpad/aer/baseline_before.json`. Reproduce with `node baseline.js <path to sun.js> <out.json>` in the same folder.

Example, clear haze 1, sun 60 (sun colour at ground, R G B): 20.55, 18.75, 16.17. The shader side (`js/shader.js`) has no node port; its daytime control needs a headless render before and after, which is not done (see section 5).

## 3. What the physical magnitude does (scratch variant, page's own file with one line patched)

The scratch variant changes only the aerosol extinction in `trans()`: per-channel scaling `(λ/0.55)^(-α)` at 0.68, 0.55 and 0.44 µm, with α = 1.8 (smoke), and the magnitude set so that τ(550) equals the reported AOD (haze = AOD / 5.5e-3). Sun colour at ground, sun 0 degrees, clear air R G B = 4.146, 0.541, 0.0075:

| AOD | page now (haze 0.6+6.5·AOD) | grey, physical magnitude | spectral α 1.8, physical magnitude |
|---|---|---|---|
| 0.1 | 3.37, 0.44, 0.0061 (R/B 553) | 0.0150, 0.0020, 2.7e-5 | 0.095, 0.0020, 1.5e-6 (R/B 6e4) |
| 0.3 | 2.22, 0.29, 0.0040 | 1.3e-7, 1.7e-8, 2.4e-10 | 3.4e-5, 1.7e-8, 4.3e-14 |
| 1.0 | 0.52, 0.067, 0.00093 | 2.8e-25, 3.6e-26, 5.0e-28 | 2.9e-17, 3.6e-26, 1.6e-40 |

Sky 10 degrees from the sun (ground observer, sun 0), R G B:

| AOD | page now | grey, physical | spectral α 1.8, physical |
|---|---|---|---|
| 0.1 | 0.56, 0.27, 0.20 | 1.02, 0.31, 0.13 | 1.55, 0.31, 0.10 |
| 1.0 | 1.08, 0.34, 0.17 | 0.011, 0.0039, 0.0033 | 0.082, 0.0039, 0.0014 |

Reading:
- **The reddening works** once the magnitude is physical: at AOD 0.1 the sun's red-to-blue ratio goes from 553 (page now, which is grey, so the ratio never changes) to about 6 × 10⁴. At AOD 1 the blue and green are gone and only red is left.
- **The horizon goes dark at sun 0 from the ground for any physical AOD ≥ 0.3.** This is the single-scattering answer for this geometry. Because the page's air is only sun-lit by its own direct path, the sky near a horizon sun is lit by almost no light. The near-black horizon in the earlier prototype (`00`/`lessons` 0.9.12: "20x gave strong colour but a near-black horizon") is this physics, not a bug in the scale.
- **The page as it is now has the opposite fault:** its disc stays visible at AOD 1 (red 0.52 of 4.15 clear), because the aerosol is 4% of its stated value. So the page's current horizon is the physically wrong one.

## 4. Decision (for the look gate)

No fit is applied. Three choices for Jimmy or a reviewer to pick from, with the trade-off:

1. **Keep the page as it is.** Grey, about 4 to 7% of stated AOD. Smoke sunsets stay grey-brown and too bright. Lowest risk; wrong.
2. **Spectral reddening at the page's present magnitude.** Changes nothing visible at the page's haze (the reddening is in the 4% term). Does not solve the problem.
3. **Physical magnitude, spectral (α), plus a labelled diffuse fill for the low sky.** Matches the stated AOD. The disc fades at about AOD 0.2 to 0.3 (as `01` section 3 says) and the horizon is lit only by a diffuse term. That fill is **not in the page's model** (the page's second-order fill is Rayleigh only, `Atmo.ms`). It must be added as a new, labelled term in both `js/sun.js` and `js/shader.js`, tested in scratch first, and it touches the shared air model. Not done here.

My recommendation is option 3, gated on two things first: (a) reference photographs, so the fill's brightness is checked against real skies rather than the physics alone (Commons was unavailable here; the user may be able to supply a few open-licence sunset photos with smoke); (b) an agreed look for the horizon (how dark, how much red). Without (a) and (b) the fill's gain is a guess, which the project's lessons say to avoid.

## 5. Not done, and why

- **No repo change**, no version bump, no `convo/` round (these come only after the look is agreed, per `04` section 6).
- **Shader daytime control:** the pixel-identity test (clear and cumulus scenes, before and after, in headless Chromium) needs a change to compare. Nothing has changed, so the baseline is not yet taken.
- **Scene renders** (the six scenes in `04` section 4): not done.
- **Multiple scattering from smoke** (the fill) is not modelled; single scattering overstates the dark horizon and the fill is what would lift it.
- Sea salt and the humidity factor (`03` faults 7 and sea-salt in `04` section 5): unchanged.
