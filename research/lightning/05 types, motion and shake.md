# Lightning, round 2: kinds, how a flash moves across the sky, and the shake of thunder (0.9.9)

Why: Jimmy's review of 0.9.8. Cloud-to-ground bolts are rare in life; what one mostly sees are many kinds of flash that move across the sky. Thunder should come from a place (x, y, z), arrive after the real delay, and when it is near it should shake you.

## 1. What the first version got wrong
- The IC share was right (about 4 in 5 flashes at the page's latitude never reach the ground), but an intracloud flash was drawn only as a glow, so every visible channel was a bolt to the ground. To the eye it looked like all strikes.
- No channel moved. Real flashes grow: a negative leader steps forward, a flash is not drawn all at once.
- Hand-set scenes forced `cg`.

## 2. Kinds (what the page now draws)
| Kind | Share | What it looks like | Source |
|---|---|---|---|
| IC (in-cloud) | most of the non-ground flashes | the cloud lights from within, no channel to see | cloud flashes are about 75 percent of global lightning (Cambridge, *Lightning*, excerpt); 5 to 10 cloud flashes per ground flash (RMetS) |
| Crawler (spider, anvil crawler) | about 18 percent of the non-ground flashes (assumed: no source gives a share) | a long horizontal branching channel under the cloud base or anvil, tens of km | horizontal leaders in the stratiform region of large storms (Mazur, Shao, Krehbiel 1998) |
| Cloud-to-air | about 8 percent of the non-ground flashes (assumed) | a short channel leaves the cloud and ends in clear air | named by NRCan and the Cambridge excerpt, no share given |
| CG, negative | the ground share (1 in 5.2 at the page's latitude, from the old rule) | branching bolt to the ground, 1 to 8 strokes | the old rule |
| CG, positive | 10 percent of ground flashes | one stroke, long continuing current, often well away from the rain ("bolt from the blue", over 25 miles from precipitation) | NRCan 90/10 split; NOAA: positive strikes can come from the anvil more than 25 miles from the rain |

## 3. How a flash moves
- Spider lightning and megaflash leaders travel at about 2 to 4 x 10^5 m/s horizontally (Mazur et al. 1998); a FORTE satellite study of a megaflash gives about 2.6 x 10^5 m/s. The page uses 2.6 x 10^5 m/s = 260 km/s.
- A flash with a horizontal path of 100 km or more is a megaflash, usually over 5 seconds; ordinary flashes are under 10 km long. A crawler of 15 to 55 km therefore grows in 0.06 to 0.21 seconds and a recoil flicker (K-change) rides on it.
- The page draws the channel from its start outwards: each point carries its arrival time (path length from the start over 260 km/s), and the shader shows only the points the leader has reached, with a brighter head.
- The negative CG leader is faster than it can be shown at 60 frames a second (it steps in about a millisecond each); CG channels appear at once, as before.

## 4. Where the thunder comes from (x, y, z)
- Every flash has a ground point (east, north) and a channel with heights. The nearest 3-D distance from the listener to any part of the channel sets the delay (distance over 0.3313 sqrt(1 + T/273.15) km/s), so a high in-cloud flash overhead is 3 to 6 km away, not 0.
- Thunder is the shock of the heated channel, degraded to sound. Its useful spectrum runs from a few hertz to a few kilohertz; seismic and infrasound recordings of thunder show peaks at 4 to 40 Hz (New Mexico deployment, 2025). Within about 1 km of the flash the spectrum depends strongly on the channel's crookedness (a 2019 study of 27 flashes at 0.3 to 20 km).
- The page already makes the envelope from the channel's segments (each sends energy length / r^2 at (r - r_nearest)/c). New: the sound pans between where the nearest and the farthest parts of the channel are (stereo, from the bearing), and near thunder gets a 30 to 45 Hz thump.

## 5. The shake
- The shock wave of a flash within a few hundred metres shakes buildings and the ground; windows and doors rattle when it is within about a kilometre or two. No source in the search gave pressure thresholds in pascals, so the amplitude is a made-up falloff, not a measurement.
- Rule: peak camera shake of 0.9 degrees at 0.2 km, falling by e every 1.1 km (0.43 degrees at 1 km, 0.17 at 2 km, 0.07 at 3 km, nothing you can see beyond 5 km). The shake follows the sound's own envelope (the same 0.1 s bins that drive the rumble), starts when the sound arrives, and is made of two low sines (7 and 11 Hz) with random phase.
- A switch in the settings (default on) and `prefers-reduced-motion` turn it off.

## 6. Not done
- Sprites, elves, jets above the storm; ball lightning; positive flashes ahead of a front drawn with their long horizontal run (the run is invisible at anvil height); ground echoes of thunder; recoil leaders drawn as a second growth. Thunder and shake are not tested on a device.
- Shares of crawler and cloud-to-air are guesses; shown as such in the reading.

Sources: [spider lightning and megaflash speeds, durations](https://physicstoday.aip.org/quick-study/megaflashes-the-worlds-longest-lightning-discharges), [Lightning phenomena (Wikipedia)](https://en.wikipedia.org/wiki/List_of_lightning_phenomena), [Lightning records](https://en.wikipedia.org/wiki/Lightning_records), [NOAA on lightning](https://noaa.gov/node/10807), [NRCan lightning](https://natural-resources.canada.ca/forests/fire-insects-disturbances/fire/13147), [RMetS types of lightning](https://rmets.org/metmatters/types-lightning), [thunder spectra at 0.3 to 20 km (EGU 2019)](https://meetingorganizer.copernicus.org/EGU2019/EGU2019-18393.pdf?pdf).
