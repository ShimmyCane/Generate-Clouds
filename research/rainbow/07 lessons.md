# Lessons from building the rainbow (0.8.1 to 0.9.1)

## About rainbows
1. **A bow is a light-from-drops effect, so build it from the drops.** The bow is where drops of a given size send light back at 42° (primary) and 51° (secondary) from the point opposite the sun. Mie sums gave the profiles; the page reads them from `js/bowdata.js`. Drop size sets how wide, how bright and how colourful it is: mist is pale and broad, a fine fog gives a white bow, big drops a narrow vivid one.
2. **Many things must line up, which is why it is rare.** Sun under 42° and in front of the rain, sunlight reaching the rain through a gap, rain on the ray in front of the viewer, and a dark background to show it against. The page checks these in its reading panel (✅/❌) and in the picture.
3. **Where it sits follows the sun.** The top is at 42° minus the sun's height: a 6° sun gives a tall arc, a 34° sun a low one, above 42° none from the ground. Sun in front of you means the bow is behind you and what you see is rain lit from behind.
4. **Completeness comes from the rain, not from a mask.** A fixed gap pattern (0.8.7) looked fake. Tying the bow to the rain actually on each ray (0.9.1) makes it break, move and vanish as the cloud moves. Rarely a whole ring, because rain falls in shafts and cloud shades some of it.
5. **It changes over minutes.** A shower grows and fades, and its drops grow with its strength. Some bows stay dim and steady. This is a rule (a slow wave from the seed), not a shower-lifecycle model.
6. **The background decides whether you believe it.** The same bow on blue sky looked like a clear day. It needs dark rain cloud behind and sunlit cloud beside.
7. **What is still missing:** a full ring with the aeroplane's shadow and a glory at the middle, bows in sea and waterfall spray, supernumerary bands, and a cloud layout that follows the sun instead of being picked by seed.

## About building it
- The layouts of the sample scenes are seeded by place and day. Moving the samples to Wailea reshuffled them, so every bow scene had to be looked at again. Re-render the scenes whenever anything feeds the seed.
- A scene that is physically right can be a bad sample (thick cloud overhead blocks the sun from the rain, so no bow). Pick layouts that show the phenomenon, and say that is what was done.
- Test pictures through the page's own controls (the time slider), not by setting state: the page resets the clock and the numbers on screen were not the ones being drawn.
