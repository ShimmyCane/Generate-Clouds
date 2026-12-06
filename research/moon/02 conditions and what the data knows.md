# 02 Conditions, and what the page's data knows

The page reads date, time, latitude and longitude, and from Open-Meteo per hour: cloud cover (total, low, mid, high), 2 m temperature, dew point, humidity (`relative_humidity_2m`), precipitation and weather code, wind at several levels, visibility, aerosol optical depth. It does not read humidity at upper levels, ice content, drop or crystal size.

## 1. What is certain (no weather needed)
| Quantity | From | Note |
|---|---|---|
| Moon altitude and azimuth | `Moon.pos(ms, lat, lon)` | 2 arcmin; parallax included |
| Phase age, illuminated fraction, phase angle | same | by ecliptic longitude (almanac's definition) |
| Tilt of the crescent | same (3-D sphere shading) | northern and southern skies come out mirrored |
| Distance, angular size | same | +/-7% around 0.518 deg |
| Light strength | phase law and distance | 1/398 000 of sunlight at full, mean distance |
| Rise and set | `Moon.events` | 10-minute steps; some days have none |
| Moon up with the Sun down | both positions | the only condition that matters for night effects |

How often is a moonlit night available? Moon above the horizon about half the time; **bright** (more than 60% lit) and **high** (above 20 deg) while the Sun is below -10: the nights from three days before to three days after full, for the middle hours (a full Moon rises at sunset and sets at sunrise; in midwinter it climbs high, in midsummer it stays low and red). A crescent is only in the sky near twilight: a waxing one low in the west after sunset, a waning one low in the east before dawn. A new Moon is up in the day and never at night.

## 2. Effects and their conditions
| Effect | Must line up | Data that the page has | Made up by drawn clouds? |
|---|---|---|---|
| Disc and phase | Moon above about -1 deg, ray not blocked by ground | position, time | no |
| Reddening near the horizon | low Moon | air model, haze, aerosol | no |
| Moonlit sky and glow | Moon above -1 deg, Sun below about -5 | position, haze (the Mie glow grows with haze and aerosol) | no |
| Moonlit cloud (silver edges, dark bodies) | Moon up, Sun below about -6 for low cloud (about -8 for the high layer), cloud | cloud covers per layer | cloud shapes are generated; the lighting is traced through them |
| Earthshine | thin crescent (phase angle above 110 deg), dark sky | phase | no |
| Stars dimmed | Moon up, bright | phase, altitude | no |
| 22 degree halo | high cloud as thin uniform ice veil; Moon above about 5 deg and 40%+ lit; no lower cloud in the way | `cloud_cover_high` (the model calls 80%+ cirrostratus, 50% to 80% cirrocumulus or cirrus) | which part of the sky the veil covers: the ring is drawn on the generated high layer, so gaps in it break the ring |
| Corona | thin patchy mid-level water cloud, near-uniform droplets, Moon close behind it | `cloud_cover_mid` thin (under 0.6), type altocumulus | **drop size and uniformity are not in any feed: made up** |
| Moon dogs, 46 deg halo, pillars | rare crystal shapes | none | not drawn |

## 3. Why a halo is the rare and important case
Real statistics: a halo of some kind is seen on 100 or more days a year in mid-latitudes, a lunar one needs the right night. Conditions in the order the page can test them:
1. Moon bright enough, above 5 degrees: from date and place. This alone removes about two thirds of nights.
2. A high ice veil: `cloud_cover_high` 0.6 and above and the model's type is cirrostratus or thin cirrus; the page already sets the high layer's opacity (cirrostratus 0.45; cirrus less). Data can say cover and little else.
3. Veil uniform and thin enough: cirrostratus (smooth sheet) gives a ring, streaky cirrus gives pieces. The page's cirrus noise gives patchiness, and the halo is multiplied by the local high-layer opacity, so patchy cloud gives a broken ring for free.
4. No dense cloud in front: handled by compositing order (the halo sits on the topmost layer, behind everything below it).
5. Upper-air humidity and temperature (ice crystals form below -20 deg and in air near saturation with respect to ice): not in the feed. The page uses cover as the proxy: **the ring is "predicted" from cover alone and labelled so**. Where cover is large but real air is dry (rare), the picture would show a ring that an observer would not see; the reading panel says "cloud cover only; crystals and their shape cannot be known".

## 4. What each shade of condition looks like
- **Clear, full Moon, high:** a white disc in a blue-grey sky (display about 0.23 against 0.16 for a new Moon, 0.37 within 2 degrees of the Moon), few stars (only the brightest, limit around 3.5), long shadows (ground lit by the Moon's directed light).
- **Full Moon low at moonrise:** large pale orange disc, the whole horizon band dull amber, the sky above it blue-grey; looks bigger than it is (illusion, not simulated).
- **Thin crescent after sunset:** a sliver with its dark side faintly lit (earthshine), low in the west, in a sky still lit by the twilight; the crescent leans toward where the Sun went (towards the lower right in the northern autumn evening); no moonlight on the landscape.
- **Quarter Moon, half the sky:** a hemisphere lit; moonlight 1/11 as strong; stars brighter than around a full Moon.
- **Moon among broken clouds:** clouds near the Moon glow with silver edges (forward-scattered light), the disc appears and vanishes; the sky is a blue-grey around it; the clouds away from it are dark.
- **Moon behind cirrostratus:** the disc becomes a blur (light diffuses through the veil), with a halo, dark inside, in a pale glow.
- **Overcast:** the sky is a dim, even, grey-blue and the Moon is a bright smear if the layer is thin, absent if it is nimbostratus. Rain at night under a Moon: nothing drawn (a moonbow is not built).
- **New Moon:** the darkest sky, the stars at their best, the Milky Way would show (not drawn).

## 5. What the data cannot say, and how the page deals with it
- Whether crystals are plates or columns, their size or uniformity: halo is drawn for the column case only; the 22 degree ring is only a statement about ice and light.
- Droplet size for a corona: made up.
- Exact cloud edges (cover is a percentage): clouds are generated, lit by the Moon through the drawn shapes.
- Light pollution: the city lights already in the page's ground are unchanged.
