# Generate Clouds — convo v0.20 (2026-12-23)

## Request
"Merge. Something is a bit weird and buggy. Performance is horrid. Can you review the repo, break out the scripts (so that they don't all have to fire at once), and try to speed things up please."

Then: "How about this. If it will help, load the page with the following 1) show the location 2) show the sun 3) move the clouds in (as if they moved in timelapse from upwind) 4) load atmosphere (rain snow fog) 5) then pause for up to 30 seconds 6) if no action then slowly animate (1:1)"

## Found
- The page stood blank for about 8 s while the shader was built.
- All 36 scripts (1.4 MB) loaded before anything showed.
- Buttons and the joystick covered each other; the bottom bar covered the panels on a phone.
- Walking downhill left the camera in the air, and dragging stopped walking.

## Built (0.9.17)
- A light picture first, the full one swapped in behind it.
- 26 scripts (442 KB) for the first picture; the rest after it, or on first use. three.js replaced by `js/gl.js`.
- The sharp picture is drawn out of sight in small pieces and dissolved in.
- The opening in the order asked: place, sun, clouds from upwind, rain and other effects, rest, then real-time motion.
- Layout and walking faults fixed.

## Choices made (to redirect if wanted)
1. The opening runs when the page loads, and once more if live weather brings cloud to an empty sky. A place or time chosen by hand appears at once.
2. Any touch skips to the end.
3. After 30 s the motion is 1:1 whatever the time-lapse speed. This replaces "play twice, then pause"; ⚙️ can switch it off.
4. The clouds take about 6 s to arrive.
5. The Milky Way still shows over cities (asked in an earlier round, not yet answered).

## Not checked
A real device or graphics card, and the live weather service.

## Then: "Please continue. Then merge"
- Saved view and 360° panorama match the previous version pixel for pixel. A short video saves with the right frame count. Play, pause, resizing mid-draw and a lost 3-D view behave.
- One addition: the page no longer waits for good on a graphics driver that never reports a frame as finished.
- Merged as PR #17.
