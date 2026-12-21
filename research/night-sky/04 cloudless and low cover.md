# Night sky: cloudless tests and low cover (0.9.13 follow-up)

## What the tests were

Still renders of the night scenes at 2x device pixels, with the header, gear, HUD and walk joystick hidden. Every shot was checked in the page state (`GC.debug().summary` and the cover sliders) before it was kept. Open-Meteo hosts were routed to refused requests, so the page used its built-in fallback data. Time was fixed in the browser. Scripts are scratch only and are not in the repo.

Cover was set through the page's own Low, Mid and High sliders. Each shot reads `cover low/mid/high` in the state.

| Scene | Preset | Cover (low/mid/high) | Light pollution | Sun | Moon (from the reading panel) |
|---|---|---|---|---|---|
| a. Clear night, Milky Way, rural | milkyway-dark | 0 / 0 / 0 | 0.2 | -18.2° | New, 0% lit, below the horizon |
| b. Clear full Moon | moon-full | 0 / 0 / 0 | default | -49.7° | Full, 100% lit, 52° up toward E |
| c. Crescent after sunset | moon-crescent | 0 / 0 / 0 | default | -6.7° | Waxing crescent, 16% lit, 39° up toward WSW |
| d. Milky Way, town | milkyway-dark | 0 / 0 / 0 | 0.8 | -18.2° | New, below the horizon |
| e. Low cover 5% | milkyway-dark | 5 / 0 / 0 | 0.2 | -18.2° | New, below the horizon |
| f. Low cover 15% | milkyway-dark | 15 / 0 / 0 | 0.2 | -18.2° | New, below the horizon |
| g. Full Moon, low cover 15% | moon-full | 15 / 0 / 0 | default | -49.7 to -50° | Full, 44° up toward ENE |

The full-Moon presets pick their own date (the next full Moon), so scenes b and g are on different dates from a, c, d, e and f.

Frames are at `/tmp/claude-0/s/809517890466/scratchpad/night/shots2/`:
- `a-milkyway-rural-0.2-cover0.png`
- `b-fullmoon-clear-cover0.png`
- `c-crescent-sun-minus6-cover0.png`
- `d-milkyway-town-0.8-cover0.png`
- `e-lowcover-5.png`
- `f-lowcover-15.png`
- `g-fullmoon-lowcover-15.png`

## Measurements

- Cover read back from the state was exactly the value set (0, 0.05, 0.15).
- Against scene a (cover 0), the 5% frame differs in 0.12% of pixels (max channel difference 20 of 255, mean 0.01). The 15% frame differs in 0.46% (max 29, mean 0.05).
- Neither low-cover frame shows a field of small puffs. At 15%, faint dark patches sit low in the bottom-left and bottom-right corners. The camera looks up at this preset, so most of the low layer is probably out of view. The full-Moon 15% frame (g) shows no visible cloud at all, so no moonlit cloud was in view to judge.
- The moonlit cloud colour was not checked, because no moonlit cloud was in frame.

## Cause

Not found. The user's dot-like puffs at about 5% cover did not reproduce in these views.

Ruled out in this check: a per-cell or regional-grid artefact at low cover. Frames e and f differ from frame a only in a few hundred pixels, and those are in the low corners. The shader's threshold (`thr = mix(0.78, 0.28, cover)` in `js/shader.js`) is not visibly firing across the sky at 5%.

Not ruled out: the earlier "5%" render may have used another place, date, camera angle or cloud type, such as the cumulus day scene. That render is not in these files and has not been re-run.

## Fix

None. No code was changed, so the day bit-identity check does not apply. A fix would be a guess without the frame that showed the dots.

## Not done

- No check of the user's earlier 5% render, which is not in the scratchpad.
- No measurement of cloud count or coverage fraction over the whole sky. Only the pixel difference from cover 0 was measured.
- No check of the moonlit cloud colour. The Moon gains in `js/phenomena/moon.js` were not changed.
- The day scenes were not rendered, so there is no day image to compare.
- `research/night-sky/03 built.md` is unchanged.
- Next step: re-run the 5% case on the exact day or night scene that showed the dots, with a headless frame and a pixel count of cloud pixels per frame.
