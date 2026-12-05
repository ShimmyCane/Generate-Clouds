---
name: incorporate-weather-phenomenon
description: Add a natural sky phenomenon (rainbow, crepuscular rays, halo, twilight colours, moon, fog, lightning, ...) to the Generate Clouds weather model the way the rainbow was done: research folder, parameters, a small simulation, a simple fitted rule gated by the weather data, sample scenes at different conditions, headless renders, notes, lessons, version bump, push. Use when asked to "incorporate a weather phenomenon" or to add one of the phenomena listed in research/lessons.md.
---

# Incorporate a weather phenomenon

Method taken from the rainbow work (`research/rainbow/`, `research/lessons.md`). The page is a three.js r128 plus GLSL sky with no build step. The look is physical, not cartoon, not any film's or living artist's style. Follow `CLAUDE.md`: public repo, no home or family places, keep test scripts out of the repo, keep the "What this is not" note, keep credits, `js/sun.js` and `js/shader.js` air numbers must match, never edit `js/world.js`, do not edit `convo/` by compaction.

## 0. Before anything
- Branch: develop on the session's designated branch, restarted from `main` if its PR has merged. Never push elsewhere.
- Read `research/lessons.md` and the phenomenon's older notes in `research/`. Search code and notes for what already exists.
- Scratch scripts, renders and Monte Carlo go in the session scratchpad, never in the repo.

## 1. Understand it (research folder)
Make `research/<phenomenon>/` with numbered notes (`00 README.md` index, `01 physics.md`, `02 conditions.md`, ...). Write down:
- What it is physically, with numbers and sources (angles, sizes, intensities).
- **Every parameter that must line up** (sun height, particle size, cloud type, viewing direction, humidity, time of day...). Rarity is the point: say why it is rare and what the page can know from its data (Open-Meteo values the model already reads) versus what the drawn clouds must supply.
- What it looks like with different conditions (variety: high or low, sun in front or behind, faint or vivid, whole or fragmentary).
- What is not covered. Label anything not in the data "Made-up" if it is the kind of thing never in forecasts (see tornadoes, microbursts).

## 2. Measure with a small simulation
Write a short script in the scratchpad (Mie, Monte Carlo, a port of the shader function, a geometry check). One reference run, not a research programme. Goal: numbers to fit a simple rule. Stop when there is enough.

## 3. Fit a simple rule and build it (as one file in `js/phenomena/`)
Each phenomenon is its own file, `js/phenomena/<name>.js`, registered with `GC.Phenomena.register({...})` (see the header of `js/phenomena.js`, and `js/phenomena/rainbow.js` as the reference). The file declares its uniforms (the shader declarations and renderer uniforms are generated), GLSL pieces for the hook points `funcs`, `veil`, `sky`, `post`, a `prepare(ctx)` rule (once per weather hour: decide if and how strong, push reading lines) and a `frame(state, ctx, simT)` rule (per frame values), and its Atlas `presets`. Add the `<script>` line to `index.html` before `shader.js`. Only touch the core files for a new hook point or a new `ctx` field, and keep that to a line or two. Everything below goes in that file.

- Prefer a short table or formula fitted to the reference over hand-tuning by eye. Bake large tables into a js data file only if needed (like `js/bowdata.js`).
- **Tie the feature to what it depends on**, not to a fixed mask or number: the quantity along each ray (rain, haze, cloud edge), the sun, the time, the particle size. That gives variety for free (gaps that move, fading over minutes).
- Gate it physically: the model's `js/skymodel.js` decides if and how strongly (from data); `js/shader.js` draws it; pass values as uniforms through `js/renderer.js`. Add a line to the reading panel saying whether the data allows it (✅/❌ with reasons) and what it is not.
- Keep it cheap in the shader (the page runs on an iPad). Declare helpers before use in GLSL (a bad order gave a black frame once).

## 4. Sample scenes
Add Atlas presets in `js/presets.js` for several conditions, including the awkward ones (sun in front, low and high sun, faint steady, strong). Presets can set `sun: 'elN'` (the evening moment the sun is N degrees up) and `ov.shuffle` (cloud arrangement). A physically correct scene can be a bad example: pick layouts that show the phenomenon and say so. Cloud layout is seeded by place and day, so re-render every scene after any change that feeds the seed.

## 5. Look at it
Headless Chromium with the WebGL flags (`/smoke-test`). Route `open-meteo.com` hosts to made-up replies or abort them; read state with `GC.debug()`; wait for `GC.debug().sharp` before a screenshot; hide panels with `document.body.dataset.panels='off'`. Drive timed shots through the page's controls (the time slider, `input` event), not by setting state. Check GL errors. Render **several scene types**, before and after, and look: a physically better rule can make the picture worse. If a replacement loses structure, keep the old rule and write down "tried, kept, why, what a proper fix needs".

## 6. Write it down
- Numbers, the change, what was not done: under `research/<phenomenon>/`.
- A round appended to the newest `convo/convo v*.md` (never compact; start a new version file instead).
- Lessons: add a short section to `research/lessons.md` (what worked, what did not) and, if the phenomenon is substantial, `research/<phenomenon>/NN lessons.md`.
- `schematic.md` paragraph if it changes the design; `todo.md` for anything to confirm on a real device (the sandbox cannot reach live services).
- Bump `GC.VERSION` in `js/core.js`.

## 7. Ship
Commit with the trailers the session reminder gives, push the designated branch, open a **draft** PR if none is open, subscribe to PR activity. Report: what changed, what the check found, what was not done, what needs a device. Do not merge or mark ready unless the user says so.

## Working with agents
Research and simulation for several phenomena can run in parallel (they write only their own `research/<name>/` folder and scratchpad). Each phenomenon is its own file, so building is mostly separate, but some need a change to shared code (the air model, the sky function, the terrain, audio) and the version number and convo file are shared: integrate those one at a time, in the order the user gave, each starting from the previous one's committed work.
