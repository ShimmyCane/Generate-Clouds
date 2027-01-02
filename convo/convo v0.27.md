# Convo v0.27 — 2027-01-02

## Requests
1. "I have a fun website called generate clouds (see repo). It's to help me see beautiful atmospheric scenes. But I also see a lot of cool websites out there, some that are entirely generative (tiny code, no graphics, and only rendered in app). Can you do a search of the latest and greatest. My website seems to be a bit stuck in terms of the performance vs beauty tradeoff. Please take a look. Also, what can I incorporate from others that will make mine perform better."
2. "Build them" (fewer light taps behind thick cloud, and a smoother jitter).
3. "Build it" (the weather map).

## Found
- Timed in software rendering (llvmpipe, 640 x 360, medium quality) by turning parts off: light taps 13 to 45% of a frame, the sky and ground with no clouds 9%, the height-free cover lines (push of the shapes, tall or short cells, cover patterns, kind of cloud) 29 to 49%.
- Fewer light taps behind the first 30% of cloud: 8 to 10% on dense skies, under 1% on scattered cumulus, with slightly darker cloud bellies and a little speckle. Kept on the branch `claude/faster-clouds-light-jitter`, not here.
- Interleaved gradient noise in place of the white-noise jitter: no measurable change in a still frame (it pays only with frames added over time). Left out.

## Built (2.3.0)
- The weather map (`cloudCols`, `wmapRead`, `wmapBake` in `js/shader.js`; `wmapUse` in `js/renderer.js`; half float targets in `js/gl.js`). See the schematic, "The weather map".
- Check: with the map off, all 13 atlas skies tried are the same as 2.2.0 to the pixel. With it on: 4 to 39% less time a frame (cumulus 39%, congestus 31%, cumulonimbus 31%, sc-undulatus 30%, stratocumulus 29%, cu-fractus 26%, rainbow 26%, cells 25%, dusk 25%, sc-heaps 23%, cu-streets 5%, altocumulus 4%, ac-sunset-above 4%); cloud edges move a little (most skies under 2% of pixels off by more than 8 of 255; cumulonimbus 8%, rainbow 4%). Drawing the map: about 10 ms in software, against 80 to 220 ms a frame.

## Not known
Speed on the iPad or the phone (software rendering cannot settle it). Live skies with the cloud grid and the wind over the Earth were not in the check.
