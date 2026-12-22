# 02 The Milky Way

## Why

On a dark night the Milky Way is the largest thing in the sky that the page does not yet draw. The star field (`js/stars.js`) puts points of light in the sky; the band is the faint, continuous glow of stars too many and too faint to see one by one. This note sets out the physics behind it, what data the page has to draw it, and the module `js/milkyway.js` that gives its brightness in each direction. The module is standalone: nothing else in the page calls it yet.

## Physics

**Where the light comes from.** The band is starlight from the Galaxy's disc. The Sun sits inside the disc, about 8 kpc from the centre, so looking along the plane we see many stars, and looking toward the centre (galactic longitude l = 0) we look through the most stars and the longest path. Most of them are too faint to resolve by eye, so their light blends into a glow. Perpendicular to the plane (galactic latitude b = 90 degrees) the line of sight leaves the disc quickly and passes through few stars: the poles are dim.

**The disc.** Seen from inside, the disc is a thick slab. Its stars spread a few hundred parsecs above and below the plane (a scale height of order 0.3 kpc, from literature). At distances of a few kpc that is a few degrees of latitude, which is the width the eye sees as the band. A scale of 0.3 to 0.5 degrees is much narrower than that, so the module uses it only for the bright inner core (see below), not for the whole band.

**Dust lanes.** Between us and the far stars lie clouds of interstellar dust. They absorb and redden starlight, so a dust cloud in front of the band looks like a dark gap, and the gap is clearest where the dust is thickest and the background is brightest. The Great Rift in Cygnus is the classic case: it splits the band into two streams. The dark clouds of the southern sky (the Coalsack, near galactic longitude 300 degrees, from literature) are the other. The module models dust as lanes, not as a 3-D cloud field.

**Why it is dim in towns.** The band is a very low surface brightness: on a dark site, the Galactic centre region is of the order of 21 magnitudes per square arcsecond (from literature, approximate), and the rest of the band is fainter. Artificial light scatters in the air and adds a glow to the whole dome, often brighter than 18 magnitudes per square arcsecond over cities (from literature, approximate). That glow adds a uniform background, which removes the contrast the eye needs to see the band. The stars brighter than the glow still show; the band does not.

## What the data knows

- The date and time (UTC) and the place (latitude, longitude), as for the star field and the Moon. Those give the sky's orientation, the Sun's and Moon's positions and the local sky darkness.
- Sky darkness: the Moon's phase and altitude (from `GC.Moon`), and a single 0 to 1 light-pollution input. The page does not have a measured light-pollution value; the input is a setting or a fixed choice by the user.
- No weather. Cloud cover and haze are not in the band term. A cloud in front of the band is the cloud layer's job in the scene (the cloud model draws over the sky), not this term's.
- Not in the data: real light-pollution maps, the Galaxy's real dust and star density, any survey image of the band. The shape is a fitted model, not a map.

## What the module does

`js/milkyway.js` exports `GC.MilkyWay`:

- `surface(raDeg, decDeg)`: relative brightness 0 to 1 for an equatorial J2000 direction. The brightest point (about l = 9 degrees, b = 0) is 1.
- `rgb(raDeg, decDeg)`: the warm white `[1.00, 0.95, 0.86]` times the surface.
- `GLSL`: the same arithmetic as GLSL ES 1.0 text, `float mwSurface(vec2 radec)` with RA and Dec in radians. It is generated from the same constants in `MW.P`, so the two cannot drift apart.

The model is one product, computed in galactic coordinates:

`surface = clip( L(l) * D(b) * prod_i (1 - depth_i * G_i(l) * G_b(b)) * NORM )`

- `L(l)` (longitude): `0.45 + 0.55 * (1 + cos(l - 10 deg)) / 2`, plus a Sagittarius-Scutum boost `0.25 * exp(-(l - 15 deg)^2 / (2 * 18 deg^2))`. Always above zero, brightest toward the centre.
- `D(b)` (latitude): a bright inner core `0.35 * exp(-b^2 / (2 * 2.0 deg^2))` and a broad disc `0.65 * exp(-b^2 / (2 * 4.0 deg^2))`. The core sigma was 0.45 degrees until 0.9.16; on screen that was a line about a degree wide which looked like a searchlight, so it was widened (the peak, and so NORM, is unchanged). The broad disc sets the naked-eye width of about plus or minus 8 degrees. Both are 1 at b = 0 together.
- Dust lanes `G_i`: Gaussian in l, thin in b (sigma 1.5 degrees). Three lanes: centre 76 degrees, sigma 5, depth 0.50 (Cygnus Rift); centre 30 degrees, sigma 8, depth 0.35 (Aquila-Scutum rift); centre 318 degrees, sigma 12, depth 0.50 (southern dark clouds, a stand-in for the Coalsack and the Norma-Ara lanes, placed where the gap was asked for).
- `NORM` = 0.81796, which is 1 over the raw peak (1.22257). The result is clipped to 0 to 1.

Coordinates: RA and Dec to galactic l and b with the J2000 north galactic pole (RA 192.85948, Dec 27.12825) and l of the NCP 122.93192. Checked: the galactic centre comes out at RA 266.405, Dec -28.936.

The numbers are in `MW.P`, at the top of the module, for tuning. They are fitted looks, not a radiative transfer result.

### How the band is drawn

The band is a term added to the sky dome, in the same pass as the star field:

- Each fragment has a view direction on the dome. A matrix `uEqFromView` (mat3) turns it into an equatorial unit vector, from which RA and Dec are taken with `atan` and `asin`; `mwSurface(radec)` then gives the surface.
- The term is `skyAdd += mwSurface(radec) * uMWGain * uMWTint * (1.0 - uLightPol * 0.9) * (1.0 - uMoonSky * 0.6)`.
- `uMWGain` is the band's strength in page units, set by eye against the star field. `uMWTint` is the colour (`[1.0, 0.95, 0.86]`).
- `uLightPol` is the single 0 to 1 light-pollution input: 0 for a dark site, 1 for a bright city. The 0.9 factor is fitted: at 1 the band is nearly gone, as it is in a city.
- `uMoonSky` is 0 to 1: the Moon's sky brightness from its phase and altitude (`GC.Moon.illum` and `el`), scaled to the page's units. The 0.6 factor is fitted. The Moon's own light still uses the Moon's terms.
- The band belongs to the night: the page's existing night factor multiplies it, as it does the stars (to be wired).

Uniforms the shader would need: `uEqFromView` (mat3), `uMWGain` (float), `uMWTint` (vec3), `uLightPol` (float, 0 to 1), `uMoonSky` (float, 0 to 1). The GLSL function is `mwSurface(vec2 radec)`. It needs `precision highp float;` in a fragment shader, because the Gaussian exponents are very small numbers.

## Checks

Checks run in a scratch folder with a `vm` stub (`window`), not in the repo. Marked "run" where the number came from the script, "from literature" where it is a quoted value.

- run: brightest point over a 0.5 degree RA/Dec grid: 0.9998 at l 9.2, b 0.01 (Sagittarius). The check requires l in 0 to 30 and |b| under 2: passes.
- run: Sagittarius l 9: 1.000; Scutum l 30: 0.617; Cygnus flank l 60: 0.744; Cygnus flank l 95: 0.612; Cassiopeia l 120: 0.516; anticentre l 180: 0.372; Carina l 290: 0.611.
- run: Cygnus and Cassiopeia brighter than the anticentre: passes. Note the check uses the Cygnus flanks (l 60 and 95). The point l 80 sits on the Cygnus Rift lane itself (0.427), so it was not used as the "bright Cygnus" test.
- run: galactic poles: NGP 3e-111, SGP 8e-111, i.e. zero for practical purposes (below 0.1 of peak: passes).
- run: faintest point on the grid: 0.0000 at b -89.8 (b = 90 is zero: passes).
- run: dark gap at l 318, b 0: 0.366, against 0.611 at l 290 and 0.814 at l 345; ratio to the mean neighbour 0.51 (below 0.7 of both: passes).
- run: the galactic centre (l 0, b 0) converts to RA 266.405, Dec -28.936. The literature value is about RA 266.4, Dec -28.9 (from literature).
- run: GLSL check. The GLSL text is translated to JS with a few text substitutions (`float` to `var`, `mod` and `clamp` supplied, `atan` to two-argument `atan2`) and run at five points against `surface()`. Maximum difference 3e-9 (points: RA 266.4 Dec -28.9; RA 310.4 Dec 45.3; RA 192.9 Dec 27.1; RA 190 Dec -63; RA 100 Dec 10). Braces balanced. This checks the arithmetic, not a GPU compile; no GLSL compiler was available here.
- run: the profile in b at l 80 is not monotonic (0.427, 0.314, 0.327, 0.262 at b 0, 1, 2, 4 degrees). That is the thin dust lane: at b 2 it is weaker than at b 1, so the band lifts a little. Physical in kind, but it is a feature of the lane model, not a measured dip.
- run: colour at the peak: [1.000, 0.950, 0.860].

## What is not done

- No GPU compile test and no screen check: the GLSL is not yet in a shader.
- Not wired into the page: no uniforms, no sky pass, no UI setting for light pollution.
- The lanes are placed by eye from the sky's known features, not fitted to a dust map. The southern lane at l 318 is a stand-in for the requested gap; its real dark clouds are at a different b and l detail.
- No star-count or extinction model: the surface is not the real star density of the Galaxy, only a shape with the right ordering.
- No colour variation along the band (the Galactic centre is redder than the anticentre in real images because of dust reddening). The tint is one warm white.
- No zodiacal light, no airglow, no Moon-dependent colour; the light-pollution and Moon factors are fitted, not measured.
- No check against a sky photograph or a sky-brightness survey.

## Sources

- Bennett, J., Donahue, M., Schneider, N., Voit, M., *The Cosmic Perspective*: the Milky Way's disc, the Sun's position about 8 kpc from the centre, dust lanes and the Coalsack, and light pollution's effect on the night sky.
- Binney, J. and Merrifield, M., *Galactic Astronomy* (1998): the disc's structure and scale height, the galactic coordinate system and the J2000 pole and node values used in the module.
