# 01 Physics of the Moon and moonlight

## 1. Where it is (low-precision ephemeris)
The Moon's ecliptic longitude is the mean longitude L' plus a sum of sines of multiples of four arguments (Meeus ch. 47):
- Mean longitude L' = 218.3164477 + 481267.88123421 T
- Mean elongation D = 297.8501921 + 445267.1114034 T
- Sun's mean anomaly M = 357.5291092 + 35999.0502909 T
- Moon's mean anomaly M' = 134.9633964 + 477198.8675055 T
- Argument of latitude F = 93.2720950 + 483202.0175233 T
(T in Julian centuries from J2000; degrees.)

Longitude = L' + (sum of coef * E^|M| * sin(aD + bM + cM' + dF)) / 1e6 degrees, with the 27 largest terms (largest: 6288774 sin M', 1274027 sin(2D - M'), 658314 sin 2D, 213618 sin 2M', -185116 sin M ...), plus three planetary terms (3958 sin A1, 1962 sin(L' - F), 318 sin A2). Latitude: 12 terms (5128122 sin F, 280602 sin(M'+F), 277693 sin(M'-F), 173237 sin(2D-F) ...) plus six more. Distance: 385000.56 km + 18 cosine terms (-20905355 cos M' ...) / 1000. E = 1 - 0.002516 T. Truncating to 8 terms leaves 0.04 degree in longitude and 1000 km in distance; 27 terms is converged to better than the arcminute (the full 60-term series differs by under 0.5 arcmin from there). Nutation (up to 17 arcsec) is dropped.

Then ecliptic to equatorial with obliquity 23.439 degrees, hour angle from Greenwich sidereal time (the same formula `js/sun.js` uses), altitude and azimuth.

**Parallax matters for the Moon**: it is 60 Earth radii away, so the horizontal parallax is 0.95 degrees (57 arcmin, about two Moon widths). The altitude seen from the ground is the geocentric one minus 0.95 deg * cos(altitude). Leaving it out shifts a rising Moon by two diameters and makes eclipse alignments fail (the four solar-eclipse checks in `03` pass only with it). Refraction (34 arcmin at the horizon) is not applied to position; rise and set use the standard -0.83 degree (refraction plus the semi-diameter).

Rise and set: the Moon rises about 50 minutes later each day (it moves 13.2 degrees a day east against the stars while the sky turns 15 degrees an hour relative to the Sun's 0.99 degree). Some days have no rise or no set.

## 2. Phase and the tilt of the crescent
- Elongation psi: the angle Sun-Earth-Moon from the two right ascensions and declinations.
- Phase angle alpha (Sun-Moon-Earth): tan alpha = R_sun sin psi / (d_moon - R_sun cos psi). It is 180 degrees at new Moon, 0 at full.
- Illuminated fraction k = (1 + cos alpha) / 2. Age or "phase" (0 new, 0.25 first quarter, 0.5 full, 0.75 last quarter) from the ecliptic longitude difference (the almanac's definition).
- The bright limb points at the Sun. Meeus gives its position angle chi from celestial north: tan chi = cos(dec_sun) sin(ra_sun - ra) / (sin(dec_sun) cos(dec) - cos(dec_sun) sin(dec) cos(ra_sun - ra)). To see the crescent relative to the horizon subtract the parallactic angle q. In 3-D none of this is needed: the lit side of the disc is the side that faces the Sun's direction, which the shader gets by shading a unit sphere with the Sun direction (`04`). The tilt, the "cup" of an evening crescent (which lies on its back in the tropics and stands upright at high latitude), and the southern-hemisphere mirror image all follow.
- Maria (dark plains) are fixed on the disc; the disc as a whole rotates with the observer's latitude and the Moon's place in the sky (the parallactic angle), which is why the "man in the Moon" is upside down in Australia. Libration (up to 7 degrees) is ignored.

## 3. Apparent size
Mean radius 1737.4 km. Angular radius = asin(1737.4 / distance): mean 0.259 deg (diameter 0.518 deg), perigee 356 400 km: 0.559 deg, apogee 406 700 km: 0.490 deg. That is +/-7% around the mean: a "supermoon" is 14% wider than a "micromoon". The Sun is 0.533 deg across, so eclipses are possible. On a 70 degree view across 1000 pixels the disc is 7.4 pixels wide, so phase detail only shows when zoomed or with a narrow field (a 20 degree view gives 26 pixels). The page's zoom already redraws a still view sharp.

The Moon looks larger near the horizon to the eye: the **moon illusion**, a perceptual effect (the measured angle does not change; the Moon is in fact 1.7% farther away from a point on the ground when it is on the horizon than when overhead). **Not simulated, on purpose.**

## 4. Brightness
- Apparent magnitude at full phase (phase angle 0), mean distance: V = -12.74. Sun -26.74. Ratio 10^(-0.4 * 14) = 2.51e-6, which is 1 / 398 000.
- Illuminance at the top of the air: 1 lux at magnitude -14.18, so the full Moon is 0.27 lux; the Sun 105 700 lux.
- Phase law (Allen): V(alpha) = -12.74 + 0.026 |alpha| + 4e-9 alpha^4 (alpha in degrees). Quarter Moon (alpha 90): -10.1, or **1/11 of full**, not 1/2: the lunar surface is rough and shadows itself, and there is an opposition surge near zero phase. A crescent of 10% area carries about 1/100 of full-Moon light. A "full" Moon is seldom at alpha 0; at the page's median alpha of a few degrees it is 0.9 of the maximum.
- Distance: illuminance goes as 1/d^2: perigee +16%, apogee -11%. Surface brightness does not change (the disc area changes the same way).
- Surface brightness of the lit disc at full: about 4300 cd/m2 (Sun 1.6e9 cd/m2): the ratio of surface brightness is 2.7e-6, slightly more than the irradiance ratio because the Moon subtends 6% less solid angle than the Sun. The Moon's albedo is about 0.12 (a charcoal-grey object), its brightness is entirely a matter of the full-Sun light on it and the dark dust.
- Lighting of the disc across its face: a lunar surface follows the Lommel-Seeliger law (radiance proportional to mu0 / (mu0 + mu), mu0 and mu the cosines of the sun and view angles to the surface normal) far better than Lambert's. At full phase mu0 = mu everywhere, so the disc is flat, uniformly bright to the limb (a Lambert ball would darken at the edge; the Moon does not). That is the look to reproduce.
- Daytime: the disc (4300 cd/m2) is about the same luminance as a clear blue sky (3000 to 8000) and is seen by its colour, a pale grey-white against blue, and by its edge. Near new moon it is not seen at all in daytime.

## 5. Colour
- Moonlight is sunlight reflected off the Moon, and the Moon is redder than the Sun: albedo about 0.09 at 450 nm, 0.11 at 550, 0.125 at 650. B-V = 0.92 against the Sun's 0.65; colour temperature about 4100 K against 5800 K. Relative to a daylight colour balance, the blue channel is about 0.78 of the green, the red 1.14.
- Moon-high colour is therefore a pale cream. Near the horizon the same air that reddens the Sun reddens the Moon. With the page's air model (`GC.Atmo`), vertical transmission in the blue is 0.69 and in the red 0.92 at 45 deg, 0.36 and 0.80 at 15 deg, 0.001 and 0.23 at 1 deg: a Moon at 1 deg is a dim deep orange-red, at 3 deg orange (green fraction 0.14), at 6 deg amber, above 15 deg yellow-white. No extra rule is needed for reddening: the sky function already returns the view-ray transmittance, and the disc is multiplied by it, exactly as the Sun is.
- A phenomenon that is not in the pixels: night vision (rods, no colour above about 0.01 cd/m2) makes a moonlit landscape look grey-blue (Purkinje shift) while a camera records it as dull daylight. The page follows a camera, which keeps the sky blue from Rayleigh scattering and makes clouds a pale cream-grey.

## 6. Earthshine on the dark part
The dark part of a crescent glows faintly: sunlight reflected from the Earth. Seen from the Moon the Earth is 13.4 times the area and 2.5 times the albedo, so the full Earth lights the Moon about 40 to 50 times as brightly as the full Moon lights the Earth, about 10 lux against 128 000 lux of sunlight. Earthshine on the dark lunar surface is therefore about 1e-4 of the full-Moon surface brightness (0.3 to 0.5 cd/m2) and is proportional to the Earth's phase seen from the Moon, which is the complement of the Moon's: strongest at a thin crescent (the "old Moon in the new Moon's arms"), gone at quarter, hidden by the sunlit part at all later phases. Bluer than moonlight (the Earth is blue-white). Visible to the eye from about 1 to 5 days after new (and before it). The sky near a thin crescent is bright with twilight, so earthshine is best seen when the sky is dark (an hour after sunset or before dawn).

## 7. The sky lit by the Moon
- Dark night sky (airglow plus starlight, no Moon, no city) is 21.8 mag per square arcsecond, 1.7e-4 cd/m2.
- Full Moon 50 degrees up: the sky 90 degrees from it is about 18 mag per square arcsecond (Krisciunas and Schaefer 1991), 7e-3 cd/m2, 30 to 40 times the dark sky (a rise of 3.5 mag). Quarter Moon rises it by about 1.5 mag; a 3-day crescent by 0.4. It also rises with moon altitude (a Moon at 5 degrees adds little) and gets much brighter within 10 degrees of the Moon, where scattering by haze (Mie, forward lobe) makes a bright aureole.
- The colour is Rayleigh blue for the same reason as day: the same air, 1 / 400 000 as bright. The page's `sky()` with the light direction and intensity changed gives it exactly. In the page's units a full Moon 45 degrees up gives a zenith sky of 5.7e-7, against 0.225 for the Sun at 45 degrees: a ratio of 2.5e-6, as it must be.
- Low moon: its own air path reddens its light and the sky near it; the planet shadow cuts the part of the air that is in the Earth's shadow; with the Moon below the horizon the sky is dark again at once. The moonlit sky has a "second-order" light like the Sun's (the page's table by light height: `Atmo.ms`), reused unchanged.

## 8. Moonlit cloud
A cloud is lit by the Moon the way it is by the Sun, at 1 / 400 000 the strength (a bright full Moon gives a thick cloud about 0.03 to 0.1 cd/m2). Its radiance is albedo (0.8 to 0.9 for dense cloud, so cloud shows better than the 0.12 Moon) times illuminance over pi, multiplied by phase function and in-cloud scattering (the page's existing machinery). Cloud against dark sky is a contrast of 10 to 20, as by day, so clouds show clearly: pale grey with a bright silver edge toward the Moon (forward scattering, `hg(mu, 0.75)`), a dark body away from it. Thin cloud passing over the Moon lights up, thick cloud is a dark mass with a glowing edge. The colour is the Moon's cream tint, and the camera gives it a faint warm cast against the blue sky.

## 9. Stars
The faintest star seen by the eye drops with sky brightness. Dark sky: magnitude 6.5 (about 9000 stars). A full Moon 50 degrees up takes the limit to about 3.5 to 4 (a few hundred stars; the page's catalogue stops at 3.5, so what the Moon removes is the faint end and the figures' faintest points); a quarter Moon to 5; a thin crescent to 6. Close to the Moon the loss is complete. Rule fitted in `03`: loss in magnitudes dm = 2.5 log10(1 + 30 * (irr / irr_full) * altitude factor).

## 10. Lunar halo (22 degrees) and other ice-crystal rings
- Hexagonal ice columns in thin cirrostratus (or thin cirrus) bend light by a minimum of 21.84 degrees (red) to 22.37 (blue) through two faces at 60 degrees apart (n = 1.31). Light cannot be bent less than that, so the inside of the ring is dark and the inner edge is sharp, reddish; outside it fades over one or two degrees, bluish. The 22-degree ring is 44 degrees across: three fists at arm's length to each side.
- Brightness: a few percent of the cloud's scattered light goes into the ring; the ring is faint but clear. By night the eye sees it white (low-light vision). The sky inside the ring is darker than outside.
- Needs: crystals of random orientation (cirrostratus: thin, uniform veil, optical depth 0.1 to 1; thicker cloud turns the Moon to a smear, thin streaks make only arcs), the Moon above about 5 degrees and bright (a crescent gives a halo too faint to see; the glow of the Moon itself must outshine its surroundings), and no lower cloud over it.
- Rare relatives: the 46 degree halo (90 degree prisms, fainter), paraselenae (moon dogs; plate crystals, need the Moon below 60 degrees; faint, almost never seen), pillars. Not in this work; the halo code is general enough to take a second radius later.

## 11. Corona
A small ring of rainbow colours (blue inside, red outside) close to the Moon, from diffraction (not refraction) around cloud droplets of nearly equal size: thin altocumulus or a thin patch of altostratus, lenticular or just-formed cloud. First dark ring at sin(theta) = 0.61 lambda / a, which for droplet radius a gives a ring (blue / red): a = 4 micrometres 3.9 / 5.7 degrees; 6 µm 2.6 / 3.8; 10 µm 1.6 / 2.3; 15 µm 1.0 / 1.5; 25 µm 0.6 / 0.9. Smaller drops, bigger ring. The disc is surrounded by a bright aureole out to about 0.6 of that angle. Not to be confused with the halo: a corona is 1 to 5 degrees, hugging the Moon, from water; a halo is 22 degrees, from ice. A corona needs a cloud of uniform drops thin enough that the Moon is seen, and Open-Meteo has no drop sizes: it can only be **made up**, drawn when the page's mid cloud is thin and patchy. Left for a second phase (`04`).

## 12. What this does not cover
Libration; the real map of craters and rays (only a plate-pattern of maria); lunar eclipses (the Earth's shadow, the red Moon) although the same ephemeris gives them; the 46 degree halo, moon dogs, pillars; the moonbow (a bow from rain by moonlight, 1/400 000 as bright, colourless to the eye; the page's bow code could take the Moon as the light later); the moon illusion; the airglow's moon-dependent colour; light pollution from cities; the Moon's influence on the sea (tide is read from the marine feed, not the ephemeris); zodiacal light and the Milky Way (not in the page either).
