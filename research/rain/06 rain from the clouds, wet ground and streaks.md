# Rain from the clouds, wet ground and streaks near the lens (2.5.0, 2027-01-02)

Why: rain was "still not convincing". Four causes were found in the code and in software-rendered pictures.

## 1. Showers did not fall from the clouds
`rainCell` drew its own pattern: the cluster noise the clouds use, but on the old clock (`uEvolve`, held at 0) and without the clouds' drift and push. So showers fell from clear sky and the heaviest clouds often had none. Its threshold was also set as if the noise spread evenly from 0 to 1; value noise does not, so a cumulonimbus sky asked for 45% of the ground under rain got 12%.

Now rain is read from the low layer itself (`rainBody`): the same cluster field at the same shape position (`cloudCols`), the cover there, and the cloud body a quarter of the way up the cell (short cells stop low, so a fixed height missed them), with the cheap shape. The share is mapped to a threshold by a cubic fitted to the noise's spread (measured: 10% → 0.647, 45% → 0.463, 90% → 0.341), aiming at 1.5 × the share because about a third of that area has no cloud body over it. Measured on the cumulonimbus scene: 44% of the ground under rain (asked 45%). Rain moves with the clouds.

Cost: the rain mask is drawn into the weather map (the b half's third channel) once a frame, so the veil reads it back. Without the map (no half-float drawing, saved pictures) it is worked out at each step. The veil takes 14 steps over at most 50 km (was 12 over 70): a step of 3.6 km does not step over a shower a few km across, and past 50 km a shower is a sliver on the horizon. Software rendering, 640 × 360, camera in a storm's rain: 246 ms before, 272 ms with the map, 338 ms without.

## 2. The ground never got wet
Wet soil, grass and pavement reflect less light of their own (water fills the pores and lowers the contrast at each grain), about 0.6 to 0.8 of dry, and the water film is a rough mirror. Drawn: albedo × 0.7 where it rains, a Fresnel reflection of the grey sky (Schlick, n = 1.33) cut to a quarter for the rough film and further off, and puddles on flat ground a few metres across, smooth mirrors with the sun in them. Where a puddle would be under a pixel, their average share (6%) is used instead, so far ground does not sparkle. Between showers the ground is damp (0.2 of wet), under one fully wet. Snow does not wet the ground here.

## 3. Streaks were a third of the screen long
A streak is the path of one drop while the shutter is open. At 1/30 s a drop falling 4 to 7 m/s moves 13 to 23 cm; at 1.5 m that is about a tenth of the view's height, at 24 m a pixel or two. 2.3.0 drew every streak about a third of the screen tall in four layers of wide cells, which read as scratches. Now five layers at 1.5, 3, 6, 12 and 24 m, lengths from the fall speed, a drop's blur 4 mm wide (never under a pixel, dimmed in proportion), fall speed on the screen from speed ÷ distance (0.6 of it, so frames at 30 per second do not strobe). A layer whose cells would be under three pixels wide is dropped: that rain is part of the veil.

## 4. The curtain was the sky's blue
Drops are large next to the wavelength of light, so they scatter all colours alike: a rain curtain is grey. The veil's light was the sky's ambient colour, which is blue. It is now 55% toward its own grey. The streaks near the lens too (50%).

## Not done
Splashes on the ground, ripples in puddles, drops on the lens, hail.
