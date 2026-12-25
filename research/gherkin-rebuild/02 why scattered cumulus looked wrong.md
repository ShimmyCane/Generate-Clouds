# Why scattered cumulus looked wrong, and what changed

2026-12-24, after "the scattered clouds still do not look realistic ... when clouds become too wispy, drop it".

## What was seen (renders of the Cumulus sample)

Smooth potato-shaped bodies, hair-like streaks beside them, hooks and crescents, see-through lower halves, dark saucers with no lit side, bases at different heights.

## Which part caused what

One part of `cloudD` (js/shader.js) was switched off or changed at a time and the same view rendered.

| Trial | Result |
|---|---|
| no edge erosion | the bare shapes are smooth blobs floating at different heights: all the cloud-like detail came from chewing their edges |
| no sideways warp | hooks mostly stay: the warp is not the cause |
| short steps toward the sun | the dark saucers turn lighter: partly the cause |
| outline from a flat 2-D pattern | level bases, heaped tops, hooks and saucers gone |

The root cause: the cloud's outline came from 3-D noise, so where a cloud began and ended in height was left to chance.

## The change

- **Flat outline.** For cumulus and congestus, the noise that decides where a cloud is no longer changes with height. The threshold rises with height, which rounds each heap into a dome. Lumps are added higher up, and carve very little, so turrets have no holes.
- **Drop the wisps.** Cloud thinner than a cut is not drawn: 0.12 for heaps, 0.05 for torn (fractus) cloud, 0.06 for other low cloud, 0.05 for altocumulus, none for stratus sheets. A scrap with no cloud under it is left out.
- **Light.** One long step toward the sun no longer counts as kilometres of solid cloud.
- **Fractus keeps the old rule** (it is meant to be ragged), with the light cut.

## Cover, measured

The share of sky under cloud, seen from straight below, computed with the shader's own noise rebuilt in JavaScript (8000 to 12000 columns, before edge erosion):

| Cover in the data | 0.2 | 0.38 | 0.5 | 0.6 | 0.75 |
|---|---|---|---|---|---|
| old rule | 0.08 | 0.24 | 0.37 | 0.48 | |
| new rule | 0.17 | 0.38 | 0.52 | 0.64 | 0.76 |

So the old rule drew about a third less cloud than the weather reported. The two numbers in the new threshold (0.70 and 0.26) are fitted to this.

## Still not right

- Overhead, a heap's underside is smooth and can show faint bands.
- The far field still reads as repeated small puffs.
- Cirrus is unchanged: it is wispy by nature.
- Judged in software rendering only; no real device.
