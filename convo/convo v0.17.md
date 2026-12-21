# Generate Clouds — convo v0.17 (2026-12-11)

## Request
The owner played a saved time lapse in VLC: the frame rate was wrong, each frame looked a second long. The clouds also did not seem to develop as they moved: things were not stagnant, clouds change shape over time. Asked: confirm; if true, redesign so the clouds develop according to atmospheric parameters (research first if needed).

## Confirmed
- **Video (true).** The recorder stamped each frame when it arrived. A slow render made frames arrive about a second apart. Headless test on the 0.9.10 build: a 1-second, 24-frame request gave a 20.6 s WebM with frames 0.7 to 1.0 s apart (`r_frame_rate` 1000/1).
- **Development (true).** Each layer drifted with its wind, and its shape changed only by one slow noise slide at one rate for every cloud type (0.04 of a lump a minute, whatever the weather). Clouds moved; they did not develop.

## Built (0.9.11)
- **Video** (`js/video.js`, new): each frame goes to the browser's video encoder at its own timestamp (i / fps), then into a WebM file with the frame duration in its header. No waiting in real time. Verified with ffprobe: 24 frames, `r_frame_rate` 24/1, 1.000 s, decodes cleanly. Where the browser has no video encoder the page says so, rather than falling back to the timing bug.
- **Development** (`js/skymodel.js`, `js/shader.js`, `js/renderer.js`): each layer has a churn rate from its air. Convective low cloud: updraught 0.2 × √(2 × CAPE), 1.5 to 25 m/s. Layered cloud: 0.12 to 0.3 m/s plus 0.03 per m/s of wind change with height. The shape clock is the churn over one lump, accumulated across hours. Slow eddies push the lumps sideways (a domain warp), so the shape turns over as it drifts. The reading panel gets a "Shape" line.
- **Research**: `research/clouds/02 how the shape develops.md` (the question, sources, the rule, the checks, what is not done). Lessons added to `research/lessons.md`.
- Version 0.9.11. Schematic, code map and todo updated.

## Checked (headless, made-up replies, software GL)
- Every atlas sample: the churn and clock values are finite and in the expected range (cumulus 4 min turnover, storm 6 min, stratocumulus 46 min, stratus 147 min). The first build had NaN in the sheets and the mid layer, because a rate read `shear` before it was set. Fixed and rechecked.
- The new build renders without shader errors; the WebM decodes.
- Render comparison at 0, 1 and 15 minutes, old against new. Cumulus: the old 15-minute frame is the first frame drifted by the wind; the new cumulus has reshaped (a large cloud's base and top changed, new heaps on the right). Stratocumulus sheet: the structure holds, with slight change, as it should.
- Video, 5 s at 24 fps, 160 × 90: 120 frames, every gap 41 to 42 ms, keyframes every 2 s (three clusters), decodes cleanly.

## Choices I made (to redirect if you want them different)
1. **0.2 in 0.2 × √(2 × CAPE)** is a fitted fraction of the parcel-theory bound. It gives 5 m/s at CAPE 300 (upper end of the few m/s usually quoted for fair-weather cumulus) and 14 m/s at CAPE 2600 (storm range). Not measured against cloud data.
2. **Stratiform churn** (0.12 to 0.3 m/s) is a guess from turbulence, not a measurement.
3. **Sideways push** (0.05 + 0.035 × speed, in cells) is a visual fit: large enough that shapes change within 15 minutes, small enough that the look stays physical.

## Not done
- Cell birth and death inside an hour; growth of tops from surface heating through the morning; a real-device frame cost check (two extra noise calls per march step); any comparison with a photograph or a simulation of a developing cumulus.

## Round: aerosol sunsets (0.9.12)
- Asked for the aerosol sunset (pink, red or orange from smoke, dust or haze) and for research. Built research notes in `research/aerosol-sunset/`, a reading-line file `js/phenomena/aerosol-sunset.js` with four low-sun scenes, and the codebase review.
- Findings: the page's aerosol is grey and about 4 to 7 percent of the optical depth its own mapping states. Changing it changes every sky, so the shared air model is unchanged and the fix is left for a decision.
- Prototype (scratch only, not committed): magnitude x20 plus a wavelength shape gave a strong red-orange sunset but a near-black horizon. Not acceptable yet.
- Purple after sunset is real (ozone plus the red glow); the four post-sunset scenes were a biased sample. Sun-height test frames were faulty (camera not facing the sun) and are not used.
- Codebase review: removed unused names only (app, renderer, weather, cloud, lightning). Clamp, lerp and helper consolidation are left as follow-ups.
- Version 0.9.12.

## Night sky: planets, Milky Way, Moon gains (0.9.13)

- **Done:** the planets (`js/planets.js`) are drawn as steady points at night at their true places; the Milky Way band is drawn from `js/milkyway.js`, dimmed by a light-from-towns setting (Rural / Suburb / Town, default Rural) and by moonlight; the Moon's light is split into a sky gain (100) and a cloud gain (40).
- **Checks:** the daytime scenes are bit-identical to HEAD (maximum difference 0). Mars is clamped to -2.0 as a labelled look choice; it does not engage in 2026-2029.
- **Open:** the warm tint of moonlit clouds is reported, not fixed. The Milky Way numbers are approximate. Planets clip to white at night exposure. Details in `research/night-sky/03 built.md`.
