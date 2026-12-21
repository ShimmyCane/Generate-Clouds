# Generate Clouds — convo v0.9 (2026-11-18)

Jimmy: "If the items are built, mark done. I will flag it if it's problematic and reopen it via the settings button."

## Done

- **Marked done in the database:** notes 1, 3, 5, 6, 7, 8 and 9 of `notes v1.md` (seven notes, each with the `Done- ` prefix). Read back afterwards: 7 done, 2 open. Notes 2 (stars and constellations) and 4 (the real ground near the camera, only partly built) are still open.
- **Reopening from the page:** the page had no way to do this, so 0.6.1 adds a Done / Reopen button on every note (settings panel, Notes for improvement) and a Done filter. Reopening changes that one note in the database and takes the `Done- ` off the text. A note marked done in the database shows as done on your device after the next sync.

## How to flag a problem

Settings panel, Notes for improvement, filter **Done** (or **All**), then **Reopen** on that note, and write a new note beside it saying what is wrong. Both go to the database when you are signed in.

## Still open from earlier

`convo v0.8.md` (stars and constellations, which ground-cover picture source, commercial use of saved backdrops, the Earth picture's licence).

## Night sky: planets, Milky Way, Moon gains (0.9.13)

- **Done:** the planets (`js/planets.js`) are drawn as steady points at night at their true places; the Milky Way band is drawn from `js/milkyway.js`, dimmed by a light-from-towns setting (Rural / Suburb / Town, default Rural) and by moonlight; the Moon's light is split into a sky gain (100) and a cloud gain (40).
- **Checks:** the daytime scenes are bit-identical to HEAD (maximum difference 0). Mars is clamped to -2.0 as a labelled look choice; it does not engage in 2026-2029.
- **Open:** the warm tint of moonlit clouds is reported, not fixed. The Milky Way numbers are approximate. Planets clip to white at night exposure. Details in `research/night-sky/03 built.md`.
