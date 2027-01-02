/* Generate Clouds — the sky shader.
   One fragment shader draws the whole picture for one pixel:
   1. the ground: land from a height map, or sea with waves,
   2. the air (Rayleigh + haze + ozone, single scattering),
   3. weather under the clouds: rain or snow, a funnel or microburst, lightning,
   4. two cloud volumes (low and mid) marched through spherical shells, and a thin high layer,
   5. sun disc, stars, tone mapping.
   Units are kilometres. The planet centre is the origin for the air and the clouds;
   the ground works in km from the camera's own column, which keeps metres exact. */
(function () {
  'use strict';
  var GC = window.GC = window.GC || {};

  GC.VERT = [
    'varying vec2 vUv;',
    'void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }'
  ].join('\n');

  var SOURCE = `precision highp float;
varying vec2 vUv;
uniform sampler2D uNoise;
uniform sampler2D uTerrain;      // red = height km, green = land (1) or sea (0), smoothed
uniform sampler2D uRegion;       // 5 x 5 cloud cover around the place: red low, green mid, blue high
uniform int uProj;               // 0 = camera view, 1 = 360 panorama (equirectangular)
uniform vec4 uTile;              // offset.xy, scale.zw of this tile inside the full picture
uniform vec3 uCamR; uniform vec3 uCamU; uniform vec3 uCamF;
uniform float uTanFov; uniform float uAspect; uniform float uAlt;
uniform vec2 uCamXZ;             // camera, km east and south of the chosen place
uniform vec3 uSunDir; uniform float uSunI;
uniform vec3 uSunR;                                              // the sun direction lifted by refraction (Atmo.sunR in js/sun.js): used for the sun-ray path and the Earth's shadow only
uniform vec3 uSun0; uniform vec3 uSun1; uniform vec3 uSunC;      // sunlight reaching each layer
uniform vec3 uAmbTop; uniform vec3 uAmbBot;
uniform vec3 uSkyZen; uniform vec3 uSkyHor;                      // sky colours for water reflections
uniform float uHaze; uniform vec3 uHazeTint; uniform vec3 uFogK;
uniform vec4 uL0a; uniform vec4 uL0b; uniform vec4 uL0w;         // low layer
uniform vec4 uFront;               // clouds moving in as the page opens: the wind's direction (x, z), the edge (km downwind of the camera), 1 while it moves
uniform vec4 uL1a; uniform vec4 uL1b; uniform vec4 uL1w;         // mid layer
uniform vec4 uC; uniform vec4 uCw;                               // high layer
uniform vec3 uSeed; uniform float uEvolve;      // uEvolve: the old clock, still used by the wind's gusts
uniform vec3 uEvol;                              // the shape clock of the low, mid and high layers, in cells (js/skymodel.js: churn rate × time)
uniform vec2 uDev;                               // how far the low and mid lumps are pushed sideways, in cells
uniform float uExposure; uniform float uNight; uniform float uRain;
uniform float uGain;                                             // (lightning's uniforms are declared by js/phenomena/lightning.js)
uniform float uPix; uniform float uFar; uniform float uFineK;    // size of one pixel (radians); how far clouds are drawn (km)
uniform int uSteps; uniform int uLSteps; uniform vec3 uMS;
uniform vec4 uTerr;              // half-width of the terrain map km, highest point km, snow line km, dryness 0..1
uniform vec2 uCity;              // how built-up the place is 0..1, (unused)
uniform int uTSteps; uniform float uTGrow;                       // terrain: steps, growth of the step with distance
uniform float uLean;             // 1 if the wind blows toward the right of the view, -1 toward the left, 0 along it
uniform vec4 uSea;               // wave height km, clock s, wind heading (radians), wind m/s
uniform vec4 uReg;               // weight of the regional data, half-width km, far-away variety, (unused)
uniform vec2 uVar;               // low layer: share of tall cells, short / tall height
uniform vec4 uRow;               // rows across the wind: low layer direction (x, z), mid layer direction (x, z); the stretch is in uL0w.z / uL1w.z
uniform float uCmix;             // high layer: share of rippled patches
uniform float uRag;              // low layer: how torn the heaps are by the wind, 0..1 (cumulus fractus, js/skymodel.js)
uniform float uHeapBase;         // 1: the low heaps stand on a flat outline, so their bases are level (cumulus, congestus)
uniform vec2 uCut;               // low and mid layer: thinner cloud than this is not drawn, so no faint wisps are left over
uniform vec4 uGust;             // wind gustiness (sd / mean), direction swing (radians), rain fall speed (m/s), unused
//@PH_DECL
uniform float uBeta;   // bow vividness; which drop-size row; rain extinction per km; the simulated bow profiles
             // how vivid a bow would be: big drops 1, steady rain 0.7, drizzle 0.3
uniform vec4 uPrecip;            // 0 none 1 rain 2 snow 3 sleet, strength 0..1, share of sky raining, slant
uniform sampler2D uWmap; uniform vec4 uWmapR; uniform float uBake;   // the weather map (cloudCols): the map, whether it is there and its sizes, 1 while it is drawn
const float WMAP_N = 512.0;      // texels across one layer's map (js/renderer.js: WMAP_N)
uniform vec4 uFeat;              // x, z km from the camera, 0 none 1 funnel 2 microburst, strength
uniform vec4 uFeatB;             // cloud base km, seed, ground km, over water 0/1
uniform sampler2D uTerrainF;     // the same kind of map, finer, around the place (about 11 km across)
uniform sampler2D uWorld;        // the whole Earth, 2048 x 1024 (NASA Blue Marble)
uniform sampler2D uRegion2;      // 9 x 9 cloud cover, 250 km apart
uniform vec4 uFine;              // half-width of the fine map km (0 = none), relief exaggeration
uniform vec4 uReg2;              // weight, half-width km
uniform vec4 uSea2;              // wave frequency rad/m (0 = from the wind), tide km
uniform vec3 uWorldP;            // camera column: latitude, longitude (radians), world map ready 0 or 1
uniform sampler2D uStars;        // the bright stars now: north at the left and right edges, zenith at the top, 2048 x 1024
uniform float uStarsOn;          // 1 when the star picture is loaded
#ifdef CLEAR
uniform sampler2D uMapNear;      // the night sky page's map underfoot: the streets around the place, north at the top
uniform sampler2D uMapFar;       // the same, several kilometres across
uniform vec4 uMap;               // half-width of the near and far map (km), brightness, opacity (0: no map)
#endif
uniform float uStarEq;           // 1: the star picture is in RA and Dec (the night sky page), and uStarAx turns a view direction into it
uniform vec3 uStarAx[3];         // the x, y and z axes of the view, as equatorial (J2000) vectors
uniform sampler2D uSat;          // cloud cover of the whole Earth from a satellite picture, 720 x 360, north at the top, red = cover
uniform float uSatW;             // how much the satellite cover counts: 0 near the ground, 1 from space
uniform vec4 uWx;                // made-up weather patterns (js/weathermap.js): how much they count, their cover at the place, hours of drift, clouds shown
uniform vec3 uSunG;              // the Sun from under the camera, not from the place (they differ after a pan at Earth)
uniform float uGlobe;            // how much of the picture is the whole-Earth view: 0 below 500 km, 1 above 900 km
uniform sampler2D uOsm;          // ground colours from map tiles, on the fine map's grid (row 0 = north)
uniform float uOsmOn;            // 1 when the map colours are loaded
uniform sampler2D uWindL; uniform sampler2D uWindM; uniform sampler2D uWindH;   // wind over the Earth at 850, 500, 300 hPa: 9 x 7 points, (east, south) km a second
uniform float uWindOn;           // how much the wind grid counts (0 near the ground, 1 from space)
uniform float uWindT;            // seconds of sky since the start, for the wind to carry the clouds
uniform float uClock;            // wall-clock seconds, for the stars to twinkle
uniform vec2 uWindRefL; uniform vec2 uWindRefM; uniform vec2 uWindRefH;   // the wind at the place: the clouds' own drift is measured from it

const float PI = 3.14159265;
const float RE = 6371.0;
const float RA = 6471.0;
const vec3 BR = vec3(5.802e-3, 13.558e-3, 33.1e-3);
const vec3 BO = vec3(2.700e-3, 1.881e-3, 0.085e-3);   // red is the effective value for the screen's red, not 680 nm (research/twilight/05); same as js/sun.js
const float BM = 3.996e-3;
float gHn; float gT; float gLay; float gMask; float gRaw; float gShade = 1.0;

// A cloud-cover grid read with smooth corners, so the 100 km and 250 km cells do not show as blocks or squares.
vec4 regTex(sampler2D t, vec2 uv, float n) {
  vec2 p = uv * n - 0.5; vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return texture2D(t, (i + 0.5 + f) / n);
}
float hash12(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float hash13(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }

// 3-D value noise from one 2-D texture: the red channel is the green one shifted by (37,17).
float noise(vec3 x) {
  x = mod(x, 256.0);                 // the texture repeats every 256, and small numbers keep fine detail exact
  vec3 p = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  vec2 uv = (p.xy + vec2(37.0, 17.0) * p.z) + f.xy;
  vec2 rg = texture2D(uNoise, (uv + 0.5) / 256.0).yx;
  return mix(rg.x, rg.y, f.z);
}
float fbm4(vec3 q) {
  float s = 0.5 * noise(q); q = q * 2.02 + 7.1;
  s += 0.25 * noise(q); q = q * 2.03 + 3.3;
  s += 0.125 * noise(q); q = q * 2.01 + 5.7;
  s += 0.0625 * noise(q);
  return s / 0.9375;
}
float fbm2(vec3 q) { float s = 0.5 * noise(q); q = q * 2.02 + 7.1; s += 0.25 * noise(q); return s / 0.75; }

vec2 sph(vec3 ro, vec3 rd, float r) {
  float b = dot(ro, rd); float c = dot(ro, ro) - r * r; float h = b * b - c;
  if (h < 0.0) return vec2(1.0e9, -1.0e9);
  h = sqrt(h); return vec2(-b - h, -b + h);
}

// ---------- the air ----------
vec3 airDens(float h) { return vec3(exp(-max(h, 0.0) / 8.0), exp(-max(h, 0.0) / 1.2), max(0.0, 1.0 - abs(h - 25.0) / 15.0)); }
vec3 airExt(vec3 od) { return BR * od.x + vec3(BM * uHaze * 1.15) * od.y + BO * od.z; }
// The air functions take the light's direction (the Sun, or the Moon when it is the light: js/phenomena/moon.js); sky() below keeps the Sun's old call.
float planetShadowL(vec3 p, vec3 LR) {          // narrow edge (the sun disc's penumbra), same numbers as shadow() in js/sun.js
  float b = dot(p, LR); if (b > 0.0) return 1.0;
  float d = sqrt(max(dot(p, p) - b * b, 0.0));
  float w = max(0.3, 0.0047 * (-b));
  return smoothstep(RE - w, RE + w, d);
}
vec3 sunODL(vec3 p, vec3 LR) {
  vec2 ta = sph(p, LR, RA); float dt = ta.y / 6.0; vec3 od = vec3(0.0);
  for (int i = 0; i < 6; i++) { vec3 q = p + LR * ((float(i) + 0.5) * dt); od += airDens(length(q) - RE) * dt; }
  return od;
}

// The air between the camera and tHit (or to the top of the air when tHit < 0).
vec3 skyL(vec3 ro, vec3 rd, vec3 L, vec3 LR, float I, vec3 msv, out vec3 trans, float tHit) {     // L: the light's direction, LR: the same lifted by refraction, I: its strength, msv: its second-order fill
  vec2 ta = sph(ro, rd, RA);
  float t0 = max(ta.x, 0.0); float t1 = ta.y;
  if (tHit > 0.0) t1 = min(t1, tHit);
  trans = vec3(1.0);
  if (t1 <= t0) return vec3(0.0);
  float mu = dot(rd, L);
  float pR = 3.0 / (16.0 * PI) * (1.0 + mu * mu);
  float g = 0.76;
  float pM = 3.0 / (8.0 * PI) * ((1.0 - g * g) * (1.0 + mu * mu)) / ((2.0 + g * g) * pow(1.0 + g * g - 2.0 * g * mu, 1.5));
  vec3 od = vec3(0.0); vec3 sumR = vec3(0.0); vec3 sumM = vec3(0.0); vec3 sumS = vec3(0.0); float prev = 0.0;
  for (int i = 0; i < 16; i++) {
    float f = (float(i) + 1.0) / 16.0; float tn = f * f * (t1 - t0); float dt = tn - prev;
    vec3 p = ro + rd * (t0 + prev + dt * 0.5); prev = tn;
    vec3 d = airDens(length(p) - RE) * dt;
    vec3 T = exp(-airExt(od + 0.5 * d + sunODL(p, LR))) * planetShadowL(p, LR);
    sumR += T * d.x; sumM += T * d.y; sumS += exp(-airExt(od + 0.5 * d)) * d.x; od += d;
  }
  trans = exp(-airExt(od));
  // second-order light: a soft blue fill that keeps the zenith blue at twilight
  return I * (sumR * BR * pR + sumM * BM * uHaze * pM * uHazeTint + sumS * BR * msv / (4.0 * PI));
}
vec3 sky(vec3 ro, vec3 rd, out vec3 trans, float tHit) { return skyL(ro, rd, uSunDir, uSunR, uSunI, uMS, trans, tHit); }

vec4 moonHalo(vec3 rd);                       // the Moon's 22 degree ring in thin ice cloud: (light to add, factor for the glare), (0, 0, 0, 1) when off (js/phenomena/moon.js)
float satCover(vec2 xz);                       // defined with the world lookups below
float wxMix(float az, vec2 xz, vec2 w, float lay);   // defined with the world lookups below
vec2 windAt(vec2 xz, sampler2D tex);           // defined with the world lookups below

//@PH_FORMS

// ---------- the weather map: the part of the cloud that depends only on where a point is across the ground ----------
// cloudCols runs the lines that do not depend on height: the push of the shapes, the tall or short cells, the cover from the data and the
// patterns, the kind of cloud and the arriving edge. Near the camera they are drawn once a frame into a map (uWmap, js/renderer.js) and read
// back with one or two lookups; further off, and when the map is not there, they are worked out here, as before.
// a: the shape position across the ground (cells), the cover before height is counted, the kind of cloud (0 heaped, 1 layered);
// b: the tall or short cell factor, and what the arriving edge and a zero cover leave of the cloud (0..1).
vec2 layerDrift(vec2 pxz, vec4 W) {             // the drift of this layer: the place's wind, plus the wind grid's own drift where it is used (measured from the place)
  vec2 Wv = W.xy;
  if (uWindOn > 0.0) {
    vec2 wd;
    if (gLay < 0.5) wd = windAt(pxz, uWindL) - uWindRefL; else wd = windAt(pxz, uWindM) - uWindRefM;
    Wv += wd * (uWindOn * uWindT);
  }
  return Wv;
}
void cloudCols(vec2 pxz, vec2 q0, vec4 A, vec4 B, vec4 W, out vec4 ca, out vec4 cb) {
  float in0 = 1.0;                              // 1 behind the arriving edge, 0 ahead of it (the whole sky once it has arrived)
  if (uFront.w > 0.0) in0 = 1.0 - smoothstep(-5.0, 5.0, dot(pxz, uFront.xy) + (noise(vec3(pxz * 0.07, 2.0)) - 0.5) * 16.0 - uFront.z);
  // The shape clock of this layer, and how far its lumps are pushed sideways. The clock moves the lumps up through the layer,
  // and slow eddies push them sideways, so the shape turns over as it drifts (a domain warp; research/clouds/02).
  float ev = gLay < 0.5 ? uEvol.x : uEvol.y, dv = gLay < 0.5 ? uDev.x : uDev.y;
  vec2 qxz = q0;
  qxz += (vec2(noise(vec3(qxz.x * 0.6 + 3.1, ev * 0.7, qxz.y * 0.6)), noise(vec3(qxz.x * 0.6 + 9.7, ev * 0.7, qxz.y * 0.6 + 4.3))) - 0.5) * 2.0 * dv;
  vec2 w = pxz + uCamXZ;                        // km from the chosen place
  // A mixed sky: some cells of the low layer are tall, the rest stop lower.
  float lt = 1.0;
  if (gLay < 0.5 && uVar.x > 0.0) {
    float tw = noise(vec3(qxz.x * 0.19 + 5.0, uSeed.z, qxz.y * 0.19));
    lt = mix(uVar.y, 1.0, smoothstep(1.0 - uVar.x - 0.07, 1.0 - uVar.x + 0.07, tw));
  }
  // Cover changes across the region (weather data around the place), and with distance beyond it.
  // Far off, the shapes are pushed about over hundreds of km, so the same clouds do not come round again.
  float farW = smoothstep(60.0, 200.0, length(w));
  if (farW > 0.0) qxz += (vec2(noise(vec3(w * 0.004, 2.0)), noise(vec3(w * 0.004, 6.0))) - 0.5) * 9.0 * farW;
  float az = A.z;
  if (uReg2.x > 0.0) {                         // the wide data (2000 km, 250 km apart); beyond it, back to the place's own cover
    vec4 rg2 = regTex(uRegion2, w / (2.0 * uReg2.y) + 0.5, 9.0);
    az = mix(az, pow(gLay < 0.5 ? rg2.r : rg2.g, 0.85), uReg2.x * (1.0 - smoothstep(uReg2.y * 0.8, uReg2.y * 1.7, length(w))));
  }
  if (uReg.x > 0.0) {                          // the close data covers 500 km; beyond it, fade back
    vec4 rg = regTex(uRegion, w / (2.0 * uReg.y) + 0.5, 5.0);
    az = mix(az, pow(gLay < 0.5 ? rg.r : rg.g, 0.85), uReg.x * (1.0 - smoothstep(uReg.y * 0.8, uReg.y * 1.7, length(w))));
  }
  if (uWx.x > 0.0) az = wxMix(az, pxz, w, gLay);                        // from high up: storm systems, fronts and clear belts
  if (uSatW > 0.0) az = mix(az, pow(satCover(pxz), 0.85), uSatW);       // from space, the satellite picture sets the cover
  // Clusters and clear lanes 10 to 100 km across, drawn out along the wind, so a wide view is not one even speckle.
  // Clear stays clear, overcast stays overcast, the average is kept, and near the place the data's own cover is untouched.
  float clumpW = smoothstep(7.0, 35.0, length(w));
  if (clumpW > 0.0) {
    vec2 wdir = gLay < 0.5 ? uRow.xy : uRow.zw;
    vec2 m = vec2(dot(w, wdir) * 0.45, dot(w, vec2(-wdir.y, wdir.x))) * 0.04;
    m += (vec2(noise(vec3(m * 0.35, 1.0)), noise(vec3(m * 0.35, 9.0))) - 0.5) * 1.8;
    float cl = smoothstep(0.28, 0.72, 0.7 * noise(vec3(m, 3.0)) + 0.3 * noise(vec3(m * 3.1, 5.0)));
    az += (cl - 0.5) * 2.0 * min(az, 1.0 - az) * clumpW;
  }
  if (uFeat.z > 0.5 && gLay < 0.5) { vec2 fd = pxz - uFeat.xy; az = max(az, 0.95 * smoothstep(64.0, 9.0, dot(fd, fd))); }   // a storm stands over a funnel
  float wxm = noise(vec3(qxz.x * 0.11, ev * 0.25 + uSeed.z, qxz.y * 0.11));
  float cov0 = mix(az * mix(0.45, 1.55, wxm), 1.0, smoothstep(0.82, 1.0, az));
  // The kind of cloud changes across the region: where the cover is high (or the imagined pattern says so) the cloud is layered, thin and soft;
  // where it is broken, it is heaped, with sharper edges. Real cover from the weather data sets it near the place; a slow pattern fills in the rest.
  float fm = clamp(smoothstep(0.5, 0.95, az) + (noise(vec3(w * 0.011 + uSeed.xy, 5.0)) - 0.5) * 0.9, 0.0, 1.0);
  bool flat0 = uHeapBase > 0.5 && gLay < 0.5;
  ca = vec4(qxz, cov0, fm);
  cb = vec4(lt, in0 * (flat0 ? smoothstep(0.0, 0.15, az) : 1.0), 0.0, 0.0);      // no cover reported, no heaps
}
// The map: 2N x 2N texels, half floats. Left half a, right half b; the low layer below, the mid layer above. Each layer's map is a square
// of side 2 * uWmapR.y (low) or uWmapR.z (mid) km around the camera, a quarter of a cell to a texel. a holds the shape position less q0.
// uWmapR.x: 1 while the map is there for this frame; uWmapR.w: 1 when b is needed (tall and short cells, an arriving edge, flat bases).
bool wmapRead(vec2 pxz, vec2 q0, out vec4 ca, out vec4 cb) {
  ca = vec4(0.0); cb = vec4(1.0, 1.0, 0.0, 0.0);
  if (uWmapR.x < 0.5) return false;
  vec2 uv = pxz / (2.0 * (gLay < 0.5 ? uWmapR.y : uWmapR.z)) + 0.5;
  if (uv.x < 0.002 || uv.y < 0.002 || uv.x > 0.998 || uv.y > 0.998) return false;
  vec2 at = vec2(0.0, gLay < 0.5 ? 0.0 : 0.5) + uv * 0.5;
  ca = texture2D(uWmap, at); ca.xy += q0;
  if (uWmapR.w > 0.5) cb = texture2D(uWmap, at + vec2(0.5, 0.0));
  return true;
}
float cloudD(vec3 p, vec4 A, vec4 B, vec4 W, int cheap);
vec3 toPlanet(vec2 xz, float hs);
float rainBody(vec2 xz, vec4 ca, vec4 cb);
vec4 wmapBake(vec2 fc) {                         // one texel of the map, fc in texels of the whole map
  vec2 tl = floor(fc / WMAP_N); vec2 uv = (fc - tl * WMAP_N) / WMAP_N;
  gLay = tl.y;
  vec4 A = tl.y < 0.5 ? uL0a : uL1a; vec4 B = tl.y < 0.5 ? uL0b : uL1b; vec4 W = tl.y < 0.5 ? uL0w : uL1w;
  vec2 pxz = (uv * 2.0 - 1.0) * (tl.y < 0.5 ? uWmapR.y : uWmapR.z);
  vec2 q0 = (pxz - layerDrift(pxz, W)) / B.x + uSeed.xz;
  vec4 ca; vec4 cb; cloudCols(pxz, q0, A, B, W, ca, cb);
  if (tl.x > 0.5 && tl.y < 0.5 && uPrecip.x > 0.5 && uPrecip.z < 0.99) cb.z = rainBody(pxz, ca, cb);     // where it rains (rainCell)
  ca.xy -= q0;
  return tl.x < 0.5 ? ca : cb;
}

// ---------- cloud volumes ----------
// A = base km, top km, cover 0..1, density per km
// B = cell size km, soft bottom, top taper, anvil
// W = wind offset x, wind offset z, (unused), detail erosion
float cloudD(vec3 p, vec4 A, vec4 B, vec4 W, int cheap) {
  float h = length(p) - RE;
  float hn = (h - A.x) / (A.y - A.x); gHn = hn;
  if (cheap == 0) gShade = 1.0;
  if (hn < 0.0 || hn > 1.0) return 0.0;
#ifdef HAS_FORMS
  if (uForm.x > 0.5 && (abs(uForm.x - 6.0) < 0.5) == (gLay > 0.5)) {              // a cloud of one particular shape (js/phenomena/forms.js)
    float in0 = 1.0;
    if (uFront.w > 0.0) { in0 = 1.0 - smoothstep(-5.0, 5.0, dot(p.xz, uFront.xy) + (noise(vec3(p.xz * 0.07, 2.0)) - 0.5) * 16.0 - uFront.z); if (in0 <= 0.0) return 0.0; }
    return formD(p, h, A.y, cheap) * in0;
  }
#endif
  vec2 q0 = (p.xz - layerDrift(p.xz, W)) / B.x + uSeed.xz;
  vec4 ca; vec4 cb;
  if (!wmapRead(p.xz, q0, ca, cb)) cloudCols(p.xz, q0, A, B, W, ca, cb);
  if (cb.y <= 0.0) return 0.0;
  float ev = gLay < 0.5 ? uEvol.x : uEvol.y;
  vec3 q = vec3(ca.x, (h + ev * B.x) / B.x + uSeed.y, ca.y);
  float lt = cb.x;
  if (gLay < 0.5 && uVar.x > 0.0) { hn /= lt; gHn = hn; if (hn > 1.0) return 0.0; }
  float cov = clamp(ca.z * (1.0 - B.z * hn) + B.w * ca.z * smoothstep(0.55, 0.9, hn), 0.0, 1.0);
  if (abs(W.z) > 1.0) {                              // undulatus (after the cover patches are set): stretch the pattern across the wind, so the clumps line up in rows
    vec2 wdir = gLay < 0.5 ? uRow.xy : uRow.zw; vec2 qx = q.xz - uSeed.xz;
    float al = dot(qx, wdir); float cr = dot(qx, vec2(-wdir.y, wdir.x));
    qx = W.z > 0.0 ? wdir * al + vec2(-wdir.y, wdir.x) * (cr / W.z) : wdir * (al / -W.z) + vec2(-wdir.y, wdir.x) * cr;   // negative: stretched along the wind (streets)
    q.xz = qx + uSeed.xz;
  }
  float fm = ca.w;
  float strat = clamp((fm - 0.5) * 2.0, 0.0, 1.0), heap = clamp((0.5 - fm) * 2.0, 0.0, 1.0);
  float topEnd = 1.0 - 0.35 * strat;
  float prof = smoothstep(0.0, B.y, hn) * smoothstep(topEnd, topEnd - 0.18, hn);
  if (gLay < 0.5 && uRag > 0.0)                      // fractus: small eddies pull the outline of each heap into shreds
    q.xz += (vec2(noise(q * 2.7 + 11.0), noise(q * 2.7 + 29.0)) - 0.5) * 0.3 * uRag;      // more than about 0.3 folds the pattern into swirls close up
  float n; float thr; float d;
  bool flat0 = uHeapBase > 0.5 && gLay < 0.5;
  if (flat0) {
    // A heap stands on a flat outline: the noise that says where it is does not change with height, so every base is level,
    // and the threshold that rises with height (cov, above) rounds it into a dome. Billows are added higher up only.
    // The numbers 0.70 and 0.26 are fitted so the share of sky covered matches the cover in the data (research/gherkin-rebuild/02).
    vec3 qf = vec3(q.x, uSeed.y * 7.0 + ev * 0.3, q.z);
    n = (cheap == 1) ? fbm2(qf) : fbm4(qf);
    float bump = abs(2.0 * noise(q * 3.0) - 1.0) - 0.45;
    n += (bump > 0.0 ? bump * 0.13 : bump * 0.05) * smoothstep(0.05, 0.45, hn);    // adds lumps, carves little: no holes or loose balls
    thr = mix(0.70, 0.26, cov);
    d = clamp((n - thr) * 7.5, 0.0, 1.0) * prof * (0.45 + 1.1 * n);
    d *= smoothstep(thr - 0.16, thr - 0.04, noise(qf));        // a small scrap with no cloud under it is left out
  } else {
    n = (cheap == 1) ? fbm2(q) : fbm4(q);
    thr = mix(0.80, 0.30, cov);
    d = clamp((n - thr) * (5.0 + 2.5 * heap - 2.0 * strat), 0.0, 1.0) * prof * (0.45 + 1.1 * n);
  }
  if (cheap == 0 && d > 0.0) {
    float e = abs(2.0 * fbm2(q * 4.3 + vec3(0.0, ev * 3.0, 0.0)) - 1.0);
    d = clamp(d - W.w * (1.0 - e) * (1.0 - d) * 0.55, 0.0, 1.0);
#ifndef QUICK
    // Close-up detail: finer and finer erosion, added only when one pixel is small enough to show it.
    float fp = gT * uPix / B.x;
    float w1 = 1.0 - smoothstep(0.3, 1.2, fp * 13.0);
    if (w1 > 0.0 && d > 0.0) {
      vec3 qw = q + (vec3(noise(q * 3.1 + 3.0), noise(q * 3.1 + 17.0), noise(q * 3.1 + 31.0)) - 0.5) * (flat0 ? 0.08 : 0.24);   // bend the detail into wisps (heaps keep crisp edges)
      d -= W.w * w1 * 0.55 * smoothstep(0.32, 0.68, noise(qw * 13.0 + vec3(0.0, ev * 6.0, 0.0))) * (1.0 - d * 0.7);
      float w2 = 1.0 - smoothstep(0.3, 1.2, fp * 41.0);
      if (w2 > 0.0) {
        d -= W.w * w2 * 0.40 * smoothstep(0.32, 0.68, noise(qw * 41.0)) * (1.0 - d * 0.7);
        float w3 = 1.0 - smoothstep(0.3, 1.2, fp * 127.0);
        if (w3 > 0.0) d -= W.w * w3 * 0.28 * smoothstep(0.32, 0.68, noise(qw * 127.0)) * (1.0 - d * 0.7);
      }
      d = clamp(d, 0.0, 1.0);
    }
#endif
  }
  float cut = gLay < 0.5 ? uCut.x : uCut.y;
  d = max(d - cut, 0.0) / (1.0 - cut);             // thinner than this is dropped, not drawn as haze
  if (cheap == 0) {                              // far away a pixel is wider than a cell: use bigger and bigger cloud shapes, then the average
    float fp = gT * uPix / B.x;
    if (fp > 0.35) {
      float l1 = smoothstep(0.35, 1.5, fp); float l2 = smoothstep(2.5, 9.0, fp); float l3 = smoothstep(14.0, 40.0, fp);
      float nA = fbm2(q * 0.2 + 40.0);                                   // cells five times wider
      float nB = 0.6 * noise(q * 0.04 + 80.0) + 0.4 * noise(q * 0.08 + 12.0);   // systems tens of km wide
      float dA = clamp((nA - thr) * 5.0, 0.0, 1.0) * prof * (0.45 + 1.1 * nA);
      float dB = clamp((nB - thr) * 5.0, 0.0, 1.0) * prof * (0.45 + 1.1 * nB);
      float tau = -log(max(1.0 - 0.85 * cov, 0.05));                      // the average transparency of this cover, spread evenly through the layer
      float dC = tau / (A.w * (A.y - A.x) * 0.6) * prof;
      d = mix(d, dA, l1); d = mix(d, dB, l2); d = mix(d, dC, l3);
    }
  }
  return d * mix(1.0, 1.0 / lt, 0.6) * cb.y;     // short cells are denser, so they stay solid; the arriving edge and a zero cover (cloudCols)
}
float hg(float mu, float g) { float g2 = g * g; return (1.0 - g2) / (4.0 * PI * pow(1.0 + g2 - 2.0 * g * mu, 1.5)); }

// The first stretch of the ray that lies inside the shell [base, top].
vec2 shellSpan(vec3 ro, vec3 rd, float base, float top, float tMax) {
  float r = length(ro); vec2 o = sph(ro, rd, RE + top); vec2 n = sph(ro, rd, RE + base);
  bool hitN = n.y > n.x && n.x > 0.0;
  float t0; float t1;
  if (r < RE + base) { t0 = n.y; t1 = o.y; }
  else if (r <= RE + top) { t0 = 0.0; t1 = hitN ? n.x : o.y; }
  else { if (!(o.y > o.x) || o.x < 0.0) return vec2(1.0e9, -1.0e9); t0 = o.x; t1 = hitN ? n.x : o.y; }
  t1 = min(min(t1, tMax), uFar);
  if (t1 <= t0) return vec2(1.0e9, -1.0e9);
  return vec2(t0, t1);
}

#ifdef QUICK
vec3 flashGlow(vec2 xz, float h, float hn) { return vec3(0.0); }
#else
vec3 flashGlow(vec2 xz, float h, float hn);      // light a lightning flash adds to cloud (defined in js/phenomena/lightning.js)
#endif
#ifndef CLEAR
vec4 marchVol(vec3 ro, vec3 rd, vec2 span, vec4 A, vec4 B, vec4 W, vec3 sunC, vec3 bg, float jit, float lay) {
  gLay = lay;
  float thick = A.y - A.x; float mu = dot(rd, uKeyDir);
  float ph = mix(hg(mu, 0.75), hg(mu, -0.25), 0.3) * 4.0 * PI;
  float dtBase = thick / float(uSteps) * 2.5;
#ifdef HAS_FORMS
  // a shaped cloud stands far off across clear air, often with its base close to the ground: the steps must reach it
  if (uForm.x > 0.5 && (abs(uForm.x - 6.0) < 0.5) == (lay > 0.5)) dtBase = max(dtBase, min(span.y - span.x, 30.0) / float(uSteps) * 1.3);
#endif
  float dtCap = max((span.y - span.x) / float(uSteps) * 4.0, dtBase * 0.25);
  float t = span.x + min(max(dtBase, span.x * 0.014 * (uFineK < 0.25 ? 0.4 : 1.0)), dtCap) * jit; float T = 1.0; vec3 L = vec3(0.0);
  // Long steps through clear air; on touching cloud, step back and cross it in short steps.
  int fineLeft = 0; int fineN = int(1.0 / uFineK) + 1;
#ifdef QUICK
  for (int i = 0; i < 48; i++) {
#else
  for (int i = 0; i < 320; i++) {
#endif
    if (i >= uSteps || t > span.y || T < 0.02) break;
    float dtC = min(max(dtBase, t * 0.014 * (uFineK < 0.25 ? 0.4 : 1.0)), dtCap);
    float dt = fineLeft > 0 ? dtC * uFineK : dtC;
    vec3 p = ro + rd * t;
    gT = t;
    float d = cloudD(p, A, B, W, 0) * (1.0 - smoothstep(0.65 * uFar, 0.96 * uFar, t));
    float hn = clamp(gHn, 0.0, 1.0);
    if (fineLeft == 0 && d > 0.002 && uFineK < 0.99) { fineLeft = fineN; t = max(t - dtC * (1.0 - uFineK * jit), span.x); continue; }
    if (fineLeft > 0) { if (d > 0.002) fineLeft = fineN; else fineLeft -= 1; }
    if (d > 0.002) {
      float od = 0.0; float ls = thick * 0.07; vec3 lp = p;
      float lsMax = max(0.35, thick * 0.12);        // one long step toward the Sun must not count as kilometres of solid cloud (dark saucers)
      float shade = gShade;                         // taken before the steps toward the Sun
#ifdef QUICK
      for (int j = 0; j < 2; j++) { lp += uKeyDir * ls * 2.0; od += cloudD(lp, A, B, W, 1) * min(ls * 3.0, lsMax * 3.0); ls *= 2.6; }
#else
      for (int j = 0; j < 8; j++) { if (j >= uLSteps) break; lp += uKeyDir * ls; od += cloudD(lp, A, B, W, 1) * min(ls, lsMax); ls *= 1.7; }
#endif
      od *= A.w;
      float beer = exp(-od); float soft = exp(-od * 0.22) * 0.55;
      vec3 S = sunC * (beer * ph + soft) * uGain;
      S += mix(uAmbBot, uAmbTop, hn) * (0.45 + 0.55 * hn);
      S *= shade;                                   // folds and pouches under a cloud (js/phenomena/forms.js); 1 otherwise
      S *= mix(1.0, 0.55 + 0.45 * hn, uRain);
      S += flashGlow(p.xz, length(p) - RE, hn);                   // a lightning flash lights the cloud from inside, as a ratio of its own ambient light
      vec3 fog = exp(-t * uFogK);
      S = S * fog + bg * (1.0 - fog);
      float sT = exp(-d * A.w * dt);
      L += T * (1.0 - sT) * S; T *= sT;
    }
    t += dt;
  }
  return vec4(L, T);
}
#endif


// ---------- thin high layer ----------
#ifndef CLEAR
vec4 cirrus(vec3 ro, vec3 rd, float t, vec3 bg) {
  vec3 p = ro + rd * t; vec2 u0 = p.xz - uCw.xy; vec2 w = p.xz + uCamXZ;
  if (uWindOn > 0.0) u0 += (windAt(p.xz, uWindH) - uWindRefH) * (uWindOn * uWindT);
  float cs = cos(uCw.w); float sn = sin(uCw.w);
  vec2 u = vec2(cs * u0.x + sn * u0.y, -sn * u0.x + cs * u0.y) / uCw.z;
  u.x *= uC.z;
  vec3 q = vec3(u, uEvol.z * 0.6) + uSeed.zxy;
  float warp = noise(q * 0.5 + 11.0);
  float n = fbm4(q + vec3(warp * 1.6, warp * 0.4, 0.0));
  // A mixed sky: patches of small ripples among the streaks.
  if (uCmix > 0.0) {
    float pm = smoothstep(0.52, 0.68, noise(vec3(u0 * 0.035, uSeed.y))) * uCmix;
    if (pm > 0.0) n = mix(n, 0.35 + 0.5 * fbm2(vec3(u0 * 0.9, uEvol.z) + uSeed), pm);
  }
  float cover = uC.y;
  if (uReg2.x > 0.0) cover = mix(cover, regTex(uRegion2, w / (2.0 * uReg2.y) + 0.5, 9.0).b, uReg2.x * (1.0 - smoothstep(uReg2.y * 0.8, uReg2.y * 1.7, length(w))));
  if (uReg.x > 0.0) cover = mix(cover, regTex(uRegion, w / (2.0 * uReg.y) + 0.5, 5.0).b, uReg.x * (1.0 - smoothstep(uReg.y * 0.8, uReg.y * 1.7, length(w))));
  if (uWx.x > 0.0) cover = wxMix(cover, p.xz, w, 2.0);
  if (uReg.z > 0.0 && uWx.x < 1.0) cover = clamp(cover * mix(1.0, 0.15 + 1.9 * noise(vec3(w * 0.0019 + uSeed.yx, 4.0)), (1.0 - uWx.x) * smoothstep(60.0, 420.0, length(w))), 0.0, 1.0);
  if (uSatW > 0.0) cover = mix(cover, satCover(p.xz), uSatW);
  float thr = mix(0.78, 0.28, cover);
  float a = smoothstep(thr, thr + 0.32, n) * uC.w;
  float wf = 1.0 - smoothstep(0.02, 0.2, t * uPix / uCw.z);
  if (wf > 0.0) a *= 1.0 - wf * 0.55 * abs(2.0 * fbm2(q * 9.0 + warp) - 1.0) * (1.0 - a * 0.5);
  a *= 1.0 - smoothstep(0.7 * uFar, 1.6 * uFar, t);
  if (uFront.w > 0.0) a *= 1.0 - smoothstep(-8.0, 8.0, dot(p.xz, uFront.xy) - uFront.z * 2.0);     // higher up, seen farther off: the edge starts farther out
  float mu = dot(rd, uKeyDir);
  vec3 S = uSunC * (0.22 + hg(mu, 0.6) * 5.0) * uGain + uAmbTop * 0.7;
  vec4 mh = moonHalo(rd); S = S * mh.w + mh.rgb;
  vec3 fog = exp(-t * uFogK * 0.35);
  S = S * fog + bg * (1.0 - fog);
  return vec4(S * a, 1.0 - a);
}
#endif

// the bright stars from the star picture (see js/stars.js): the ray's azimuth across, its altitude up.
// With uStarEq (js/skyview/scene.js): right ascension across and declination up, so one picture serves every place and moment.
// There each star's brightness is stored as its square root, so faint stars keep their steps in 8 bits.
vec3 starMap(vec3 rd) {
  if (uStarEq > 0.5) {
    vec3 q = uStarAx[0] * rd.x + uStarAx[1] * rd.y + uStarAx[2] * rd.z;
    vec3 c = texture2D(uStars, vec2(fract(atan(q.y, q.x) / (2.0 * PI) + 1.0), asin(clamp(q.z, -1.0, 1.0)) / PI + 0.5)).rgb;
    return c * c * 3.96;      // as it should look after exposure: main() divides that out
  }
  float az = atan(rd.x, -rd.z); float alt = asin(clamp(rd.y, -1.0, 1.0));
  // each star flickers at its own rate and phase (the phase comes from its direction), 70% to 100% brightness
  float tw = 0.85 + 0.15 * sin(uClock * (1.6 + 0.8 * fract(sin(dot(rd, vec3(12.9, 78.2, 37.7))) * 43758.5)) + 60.0 * dot(rd, vec3(0.37, 0.61, 0.71)));
  return texture2D(uStars, vec2(fract(az / (2.0 * PI) + 1.0), alt / PI + 0.5)).rgb * tw;
}
vec3 stars(vec3 rd) {
  vec3 d = rd * 190.0; vec3 c = floor(d); float h = hash13(c);
  if (h < 0.9975) return vec3(0.0);
  vec3 f = fract(d) - 0.5; float b = (h - 0.9975) / 0.0025;
  return vec3(1.0, 0.95, 0.85 + 0.15 * b) * b * smoothstep(0.45, 0.05, length(f));
}


// ---------- the ground: land from a height map, sea with waves ----------
// Positions here are km from the camera's own column: x east, y up from sea level, z south.
float hsOf(vec3 pl) { return pl.y + (pl.x * pl.x + pl.z * pl.z) / (2.0 * RE); }       // height above the round sea
vec3 toPlanet(vec2 xz, float hs) { return vec3(xz.x, sqrt(max((RE + hs) * (RE + hs) - dot(xz, xz), 0.0)), xz.y); }
// ---- the whole Earth, for the ground far from the place and for the view from space ----
vec2 dirLL(vec3 u) {                                              // longitude, latitude under a direction from the Earth's centre (x east, y up, z south)
  float sp = sin(uWorldP.x); float cp = cos(uWorldP.x); float sl = sin(uWorldP.y); float cl = cos(uWorldP.y);
  vec3 east = vec3(-sl, cl, 0.0); vec3 north = vec3(-sp * cl, -sp * sl, cp); vec3 up = vec3(cp * cl, cp * sl, sp);
  vec3 wv = u.x * east + u.y * up - u.z * north;                  // local z points south
  return vec2(atan(wv.y, wv.x), asin(clamp(wv.z, -1.0, 1.0)));
}
vec2 worldLL(vec2 xz) {                                           // the same, of a ground point (km from the camera's column)
  float y = sqrt(max(RE * RE - dot(xz, xz), 1.0)); return dirLL(normalize(vec3(xz.x, y, xz.y)));
}
vec3 worldTex(vec2 xz) { vec2 ll = worldLL(xz); return texture2D(uWorld, vec2(ll.x / (2.0 * PI) + 0.5, ll.y / PI + 0.5)).rgb; }
float satCover(vec2 xz) { vec2 ll = worldLL(xz); return texture2D(uSat, vec2(ll.x / (2.0 * PI) + 0.5, ll.y / PI + 0.5)).r; }   // satellite cloud cover under a point
// The made-up weather map is the green of the same picture; it travels east in the middle latitudes and west in the tropics.
// A storm thickens every layer: the middle and high layers only where the map is well covered.
float wxAt(vec2 ll) {
  float drift = mix(-0.0035, 0.0058, smoothstep(0.35, 0.75, abs(ll.y))) * uWx.z;      // radians an hour
  return texture2D(uSat, vec2((ll.x - drift) / (2.0 * PI) + 0.5, ll.y / PI + 0.5)).g;
}
float wxMix(float az, vec2 xz, vec2 w, float lay) {
  vec2 t = vec2(wxAt(worldLL(xz)), uWx.y);                              // here, and at the place
  if (lay > 1.5) t = clamp((t - 0.35) * 1.3, 0.0, 1.0); else if (lay > 0.5) t = clamp((t - 0.45) * 1.7, 0.0, 1.0);
  float near = clamp(az + t.x - t.y, 0.0, 1.0);                        // around the place: the data's cover, shifted as the pattern goes
  return mix(az, mix(near, t.x, smoothstep(150.0, 900.0, length(w))), uWx.x);
}
// the wind at a ground point from the 9 x 7 grid (node centres at every 45 deg of longitude and 30 deg of latitude)
vec2 windAt(vec2 xz, sampler2D tex) {
  vec2 ll = worldLL(xz) * (180.0 / PI);
  return texture2D(tex, vec2((ll.x + 180.0) / 360.0 * (8.0 / 9.0) + 0.5 / 9.0, (clamp(ll.y, -90.0, 90.0) + 90.0) / 180.0 * (6.0 / 7.0) + 0.5 / 7.0)).xy;
}
float worldWater(vec2 xz) {                                       // 1 for ocean and lakes in the picture, 0 for land and ice
  vec3 c = worldTex(xz);
  return smoothstep(0.0, 0.07, c.b - max(c.r, c.g * 0.9)) * (1.0 - smoothstep(0.55, 0.8, min(c.r, min(c.g, c.b))));
}
// Ground texture at a point: x = height km above the sea, y = land (1) or water (0). Coarse map, fine map near the place, the world beyond.
vec2 groundTex(vec2 xz) {
  vec2 w = xz + uCamXZ; vec4 tx = texture2D(uTerrain, w / (2.0 * uTerr.x) + 0.5);
  float edge = length(w);
  if (uFine.x > 0.0) {
    float wf = 1.0 - smoothstep(0.7 * uFine.x, uFine.x, edge);
    if (wf > 0.0) { vec4 tf = texture2D(uTerrainF, w / (2.0 * uFine.x) + 0.5); tx.r = mix(tx.r, tf.r, wf); tx.g = mix(tx.g, tf.g, wf); }
  }
  if (uWorldP.z > 0.5) {
    float far = smoothstep(0.85 * uTerr.x, uTerr.x * 1.02, edge);
    if (far > 0.0) { tx.g = mix(tx.g, 1.0 - worldWater(xz), far); tx.r *= 1.0 - far; }
  }
  return tx.rg;
}
float terrainH(vec2 xz) {
  vec2 w = xz + uCamXZ; vec2 g = groundTex(xz);
  gMask = g.y; gRaw = g.x;
  float m = smoothstep(0.5, 0.64, g.y);
  if (m <= 0.0) return 0.0;
  float A = 0.02 + 0.2 * g.x;                                     // rougher where it is higher
  float dn = fbm2(vec3(w * 0.33, 3.7)) - 0.5 + 0.3 * (noise(vec3(w * 1.7, 9.1)) - 0.5);
  return (max(g.x * uFine.y + A * dn, 0.004) - uSea2.y) * m;
}
float seaOct(vec2 uv, float ch) {
  uv += noise(vec3(uv, 0.0)) * 2.0 - 1.0;
  vec2 wv = 1.0 - abs(sin(uv)); vec2 sw = abs(cos(uv)); wv = mix(wv, sw, wv);
  return pow(1.0 - pow(wv.x * wv.y, 0.65), ch);
}
// Wave height 0..1 at a point (metres from the chosen place). More octaves give finer chop.
float waveH(vec2 m, int it) {
  float c = cos(uSea.z); float s = sin(uSea.z);
  vec2 uv = vec2(c * m.x + s * m.y, -s * m.x + c * m.y); uv.x *= 0.75;
  float freq = uSea2.x > 0.0 ? uSea2.x : 0.05 / (1.0 + uSea.w * 0.1); float amp = 0.6; float ch = 4.0; float T = uSea.y * 5.0; float h = 0.0;
  for (int i = 0; i < 5; i++) {
    if (i >= it) break;
    float d = seaOct((uv + T) * freq, ch) + seaOct((uv - T) * freq, ch);
    h += d * amp;
    uv = mat2(1.6, 1.2, -1.2, 1.6) * uv; freq *= 1.9; amp *= 0.22; ch = mix(ch, 1.0, 0.2);
  }
  return h;
}
float seaH(vec2 xz, int it) {                                     // km; waves flatten toward the shore
  float m = groundTex(xz).y;
  return (waveH((xz + uCamXZ) * 1000.0, it) - 0.55) * uSea.x * clamp(1.0 - m * 1.5, 0.35, 1.0);
}
// Where the ray meets the ground. Returns the distance (or -1) and whether it is water.
float groundTrace(vec3 rd, float jit, out float isSea) {
  isSea = 0.0;
  float ga = uAlt - uSea2.y;                                     // the sea sits at the tide; the ground works in a frame where it is at 0
  float Hm = uTerr.y + 0.02 - uSea2.y;
  float dH = rd.y * rd.y + 2.0 * (Hm - ga) / RE;
  float tS = 0.0;
  if (ga > Hm) { if (rd.y >= 0.0 || dH < 0.0) return -1.0; tS = 2.0 * (ga - Hm) / (-rd.y + sqrt(dH)); }
  float d0 = rd.y * rd.y - 2.0 * ga / RE;
  float tSea = (rd.y < 0.0 && d0 >= 0.0) ? 2.0 * ga / (-rd.y + sqrt(d0)) : -1.0;
  float tEnd = tSea > 0.0 ? tSea : RE * (-rd.y + sqrt(max(dH, 0.0)));
  tEnd = min(tEnd, tS + 420.0);
#ifndef QUICK
  if (uTerr.y > 0.006 && uAlt < 40.0) {                           // from very high up the relief is flat to the eye: go straight to the sea level hit
    float t = tS + 0.03 * jit; float prev = tS;
    for (int i = 0; i < 200; i++) {
      if (i >= uTSteps || t > tEnd) break;
      vec3 pl = vec3(rd.x * t, ga + rd.y * t, rd.z * t);
      float f = hsOf(pl) - terrainH(pl.xz);
      if (f < 0.0) {
        float a = prev; float b = t;
        for (int k = 0; k < 6; k++) { float m = 0.5 * (a + b); vec3 pm = vec3(rd.x * m, ga + rd.y * m, rd.z * m); if (hsOf(pm) - terrainH(pm.xz) < 0.0) b = m; else a = m; }
        return 0.5 * (a + b);
      }
      prev = t; t += max(max(0.03, 0.45 * f), uTGrow * t);
    }
  }
#endif
  if (tSea < 0.0) return -1.0;
  vec3 ps = vec3(rd.x * tSea, 0.0, rd.z * tSea); terrainH(ps.xz);
  isSea = gMask < 0.5 ? 1.0 : 0.0;
  return tSea;
}
#ifdef QUICK
// The light build: flat ground in one colour from the same map, still water, no cloud shadows.
vec3 landColor(vec3 pl, float t) {
  // one colour for grass and woods, or dry ground: matched by eye and by sampling to the full build, so the swap does not change the land
  vec3 c = mix(vec3(0.042, 0.088, 0.028), vec3(0.24, 0.19, 0.11), uTerr.w);
  float outside = smoothstep(0.7 * uTerr.x, uTerr.x, length(pl.xz + uCamXZ));
  if (outside > 0.0 && uWorldP.z > 0.5) c = mix(c, pow(worldTex(pl.xz), vec3(2.2)), outside);
  return c * 1.2 * (uSun0 * max(uKeyDir.y, 0.0) * 0.32 + uAmbTop);
}
vec3 seaColor(vec3 pl, vec3 rd, float t) {
  float fr = 0.02 + 0.98 * pow(1.0 - clamp(-rd.y, 0.0, 1.0), 5.0);
  return mix(vec3(0.004, 0.016, 0.028) * (uAmbTop + uSun0 * max(uKeyDir.y, 0.0)) * 4.0, mix(uSkyHor, uSkyZen, clamp(-rd.y * 3.0, 0.0, 1.0)), min(fr, 0.6));
}
#else
float rainCell(vec2 xz);
float cloudShadow(vec3 pl) {
  if (uL0a.z < 0.003 || uKeyDir.y < 0.03) return 1.0;
  float hm = mix(uL0a.x, uL0a.y, 0.3); float k = (hm - pl.y) / uKeyDir.y;
  if (k < 0.0) return 1.0;
  vec3 q = pl + uKeyDir * k; gLay = 0.0;
  float d = cloudD(toPlanet(q.xz, hm), uL0a, uL0b, uL0w, 1);
  return mix(1.0, exp(-d * uL0a.w * (uL0a.y - uL0a.x) * 0.3), 0.85);
}
vec3 landColor(vec3 pl, float t) {
  float e = max(0.02, t * 0.004);
  float h = terrainH(pl.xz); float mask = gMask;
  vec3 n = normalize(vec3(terrainH(pl.xz - vec2(e, 0.0)) - terrainH(pl.xz + vec2(e, 0.0)), 2.0 * e, terrainH(pl.xz - vec2(0.0, e)) - terrainH(pl.xz + vec2(0.0, e))));
  float slope = 1.0 - n.y; vec2 w = pl.xz + uCamXZ;
  float v = noise(vec3(w * 0.8, 1.3)); float v2 = noise(vec3(w * 7.0, 4.4));
  vec3 c = mix(vec3(0.10, 0.17, 0.05), vec3(0.22, 0.24, 0.09), v);                               // grass
  c = mix(c, vec3(0.04, 0.09, 0.035), smoothstep(0.45, 0.7, noise(vec3(w * 0.25, 7.0))) * (1.0 - uTerr.w));   // woods
  c = mix(c, vec3(0.32, 0.26, 0.16), uTerr.w * (0.6 + 0.4 * v));                                 // dry ground
  c = mix(c, mix(vec3(0.22, 0.21, 0.20), vec3(0.34, 0.31, 0.27), v2), smoothstep(0.16, 0.42, slope + (h - (uTerr.z - 1.5)) * 0.15));   // rock
  c = mix(c, vec3(0.82, 0.85, 0.90), smoothstep(-0.25, 0.25, h - uTerr.z + (v - 0.5) * 0.5) * (1.0 - smoothstep(0.45, 0.7, slope)));    // snow
  c = mix(c, vec3(0.62, 0.55, 0.38), (1.0 - smoothstep(0.008, 0.04, h)) * (1.0 - smoothstep(0.64, 0.86, mask)));                        // beach
  // the water line is not a straight cut: wet sand, and a wave that runs up the beach and slides back (the swash) with a lacy foam edge
  float swPh = 0.5 + 0.5 * sin(uSea.y * 0.9 - mask * 14.0 + noise(vec3(w * 3.0, 2.0)) * 5.0);        // runs in, then back
  float swEdge = 0.5 + (0.03 + 0.1 * swPh) * (0.5 + uSea.x * 3.0);                                    // how far up the sand the water reaches (mask units)
  float sandy = (1.0 - smoothstep(0.64, 0.86, mask)) * (1.0 - smoothstep(0.006, 0.03, h));          // only on the low sand, not on the grass behind it
  float wet = (1.0 - smoothstep(swEdge, swEdge + 0.12, mask)) * sandy;
  c = mix(c, c * vec3(0.42, 0.40, 0.38), wet);                                                         // wet sand is darker
  float lace = smoothstep(0.55, 0.85, noise(vec3(w * 28.0, uSea.y * 0.2)));
  float swFoam = smoothstep(swEdge - 0.02, swEdge, mask) * smoothstep(swEdge + 0.006, swEdge, mask) * lace * sandy;
  c = mix(c, vec3(0.8, 0.82, 0.84), clamp(swFoam * 0.9, 0.0, 0.7));
  float mapped = 0.0;
  if (uOsmOn > 0.5 && uFine.x > 0.0) {                              // the land cover read from the map near the place (js/osm.js): woods, grass, fields, built-up, water
    float wf = 1.0 - smoothstep(0.7 * uFine.x, uFine.x, length(w));
    if (wf > 0.0) { vec4 om = texture2D(uOsm, w / (2.0 * uFine.x) + 0.5); mapped = wf * om.a; c = mix(c, pow(om.rgb, vec3(2.2)), mapped); }    // an albedo; alpha: how much of the cell the map sorted
  }
  // a built-up patch around a city, with lights at night. Soft patches of roofs, streets and trees, not square tiles: from the ground a tile 110 m across
  // filled half the view with one flat grey (2.3.0). Where the map has sorted the cover, it shows the town itself.
  float urban = uCity.x * smoothstep(8.0, 2.5, length(w)) * smoothstep(0.6, 0.8, mask) * (1.0 - smoothstep(0.1, 0.3, slope));
  float bv = noise(vec3(w * 9.0, 11.0)); float bv2 = noise(vec3(w * 26.0, 5.0));
  vec3 town = mix(vec3(0.11, 0.105, 0.10), vec3(0.17, 0.16, 0.15), bv) * (0.8 + 0.4 * bv2);
  town = mix(town, vec3(0.05, 0.085, 0.035), smoothstep(0.55, 0.8, noise(vec3(w * 4.0, 3.0))) * 0.7);      // street trees and gardens
  c = mix(c, town, urban * 0.75 * (1.0 - mapped));
  c *= (0.72 + 0.56 * noise(vec3(w * 2.6, 2.0))) * (0.86 + 0.28 * noise(vec3(w * 31.0, 8.0)));      // fields and scrub, so the land is not one flat colour
  float sh = cloudShadow(pl);
  // Wet ground where it rains (research/rain/06): wet soil, grass and pavement reflect less light of their own (a film of water fills the pores), so
  // they darken to about 0.6, and the film is a rough mirror that catches the grey sky toward the horizon. Flat low spots hold puddles, smoother mirrors.
  float rainWet = 0.0;
  if ((uPrecip.x > 0.5 && uPrecip.x < 1.5) || uPrecip.x > 2.5) rainWet = clamp(uPrecip.y * 1.6, 0.0, 1.0) * mix(0.2, 1.0, smoothstep(0.0, 0.6, rainCell(pl.xz)));     // damp between showers, wet under one
  rainWet *= 1.0 - smoothstep(0.7 * uTerr.x, uTerr.x, length(w));
  c *= 1.0 - 0.3 * rainWet;
  vec3 col = c * 1.2 * (uSun0 * max(dot(n, uKeyDir), 0.0) * sh * 0.32 + uAmbTop * (0.55 + 0.45 * n.y));
  if (rainWet > 0.0) {
    vec3 rd = (pl - vec3(0.0, uAlt, 0.0)) / max(t, 1.0e-4);
    // puddles a few metres across on flat ground; where one is smaller than a pixel, their average share (about a tenth of the ground) instead
    float fp = t * uPix * 160.0;
    float pudN = smoothstep(0.66, 0.84, noise(vec3(w * 160.0, 6.0)) * 0.65 + noise(vec3(w * 21.0, 2.0)) * 0.35);
    float pud = mix(pudN, 0.06, smoothstep(0.3, 1.0, fp)) * smoothstep(0.985, 0.998, n.y) * smoothstep(0.6, 0.95, rainWet) * (1.0 - smoothstep(0.25, 1.2, t)) * 0.8;
    vec3 nf = normalize(mix(n, vec3(0.0, 1.0, 0.0), pud));
    float cosv = max(dot(nf, -rd), 0.0);
    float fr = 0.02 + 0.98 * pow(1.0 - cosv, 5.0);
    fr *= mix(0.25, 1.0, pud) * mix(1.0, 0.6, smoothstep(0.2, 2.0, t) * (1.0 - pud));     // a rough film loses the grazing mirror; far off it averages out
    vec3 r = reflect(rd, nf); r.y = abs(r.y);
    float over = clamp(max(uL0a.z, uL1a.z * 0.7), 0.0, 1.0);
    vec3 skyR = mix(mix(uSkyHor, uSkyZen, pow(r.y, 0.45)), (uAmbTop + uAmbBot) * 0.7, over * 0.75);
    col = mix(col, skyR, fr * rainWet);
    col += uSun0 * pow(max(dot(r, uKeyDir), 0.0), 900.0) * 3.0 * pud * sh * step(0.0, uKeyDir.y);                  // the sun in a puddle
  }
  if (urban * uNight > 0.0) {                      // lights: small soft dots; where one is under a pixel across, their average (no tiles, no sparkle)
    vec2 lc = floor(w * 46.0); vec2 at = fract(w * 46.0) - 0.5 - (vec2(hash12(lc + 3.0), hash12(lc + 9.0)) - 0.5) * 0.5;
    float lamp = step(0.82, hash12(lc)) * (1.0 - smoothstep(0.08, 0.2, length(at)));
    float px = length(vec3(w - uCamXZ, uAlt)) * uPix * 46.0;
    col += vec3(1.0, 0.72, 0.38) * 0.0035 * urban * uNight * mix(3.0 * lamp, 0.03, smoothstep(0.15, 0.6, px));
  }
  float outside = smoothstep(0.7 * uTerr.x, uTerr.x, length(w));
  if (outside > 0.0 && uWorldP.z > 0.5) {                          // far from the place: the real Earth, lit by the sun
    vec3 wc = pow(worldTex(pl.xz), vec3(2.2)) * (0.86 + 0.28 * noise(vec3(w * 0.45, 5.0)));
    float yy = sqrt(max(RE * RE - dot(pl.xz, pl.xz), 1.0)); vec3 uu = normalize(vec3(pl.x, yy, pl.z));
    vec3 wl = wc * 1.2 * (uSun0 * max(dot(uu, uKeyDir), 0.0) * sh * 0.32 + uAmbTop * 0.7);
    col = mix(col, wl, outside);
  }
  return col;
}
vec3 seaColor(vec3 pl, vec3 rd, float t) {
  float m = groundTex(pl.xz).y;
  vec3 n = vec3(0.0, 1.0, 0.0);
  float near = 1.0 - smoothstep(3.0, 40.0, t);
  if (near > 0.0 && uSea.x > 0.0) {
    float e = max(0.0002, t * 0.0012);
    vec3 nw = normalize(vec3(seaH(pl.xz - vec2(e, 0.0), 5) - seaH(pl.xz + vec2(e, 0.0), 5), 2.0 * e, seaH(pl.xz - vec2(0.0, e), 5) - seaH(pl.xz + vec2(0.0, e), 5)));
    n = normalize(mix(n, nw, near));
  }
  vec2 w = pl.xz + uCamXZ;
  float rough = clamp(0.08 + uSea.w * 0.03 + smoothstep(3.0, 60.0, t) * 0.35, 0.0, 1.0);        // far water averages many wave faces
  float fres = 0.02 + 0.98 * pow(1.0 - max(dot(n, -rd), 0.0), 5.0);
  fres = mix(fres, 0.35, smoothstep(10.0, 120.0, t) * 0.5);
  vec3 r = reflect(rd, n); r.y = abs(r.y);
  float over = clamp(max(uL0a.z, uL1a.z * 0.7), 0.0, 1.0);
  vec3 skyR = mix(uSkyHor, uSkyZen, pow(r.y, 0.45));
  skyR = mix(skyR, (uAmbTop + uAmbBot) * 0.7, over * 0.75);
  float sh = cloudShadow(pl);
  float up = max(uKeyDir.y, 0.0);
  vec3 deep = mix(vec3(0.004, 0.035, 0.07), vec3(0.03, 0.13, 0.12), smoothstep(0.2, 0.5, m));  // turquoise in the shallows
  vec3 body = deep * (uSun0 * up * sh * 0.5 + uAmbTop * 1.2);
  vec3 col = mix(body, skyR, fres);
  float sp = pow(max(dot(r, uKeyDir), 0.0), mix(900.0, 28.0, rough));
  col += uSun0 * sp * mix(9.0, 0.5, rough) * sh * step(0.0, uKeyDir.y);
  // foam: breakers running in to the shore, and whitecaps in strong wind
  float surf = smoothstep(0.30, 0.47, m) * smoothstep(0.52, 0.47, m);
  float band = smoothstep(0.86, 0.99, sin(m * 190.0 - uSea.y * 0.9 + noise(vec3(w * 2.2, 0.0)) * 9.0) * 0.5 + 0.5);
  float foam = surf * band * (0.4 + 0.6 * noise(vec3(w * 40.0, uSea.y * 0.3)));
  foam += smoothstep(7.0, 16.0, uSea.w) * smoothstep(0.62, 0.8, noise(vec3(w * 25.0 + uSea.y * 0.02, uSea.y * 0.15))) * near * (1.0 - smoothstep(0.2, 0.45, m)) * 0.8;
  col = mix(col, vec3(0.85) * (uSun0 * up * sh * 0.3 + uAmbTop), clamp(foam, 0.0, 1.0));
  return col;
}
#endif

// ---------- weather under the clouds ----------
// Gusty wind (research/rain/04): fluctuation of the wind, about 1 standard deviation, at a place xz (km) and time t (s).
// Gusts are carried along by the mean wind (frozen turbulence), last about 10 to 40 s, with slower surges and lulls over minutes.
float gustF(vec2 xz, float t, float k) {
  vec2 wd = vec2(cos(uSea.z), sin(uSea.z));
  vec2 p = xz - wd * (uSea.w * 0.001 * t);
  float f = 0.7 * noise(vec3(p / 0.15 + k * 17.0, t * 0.005 + 3.0 * k)) + 0.3 * noise(vec3(p / 0.6 + 5.0 + k * 3.0, t * 0.0025 + 9.0));
  return (f - 0.5) * 7.6;
}
// Rain falls out of the low cloud drawn above the spot, so this reads the same fields the clouds are drawn from (2.3.0 used a pattern of its own, on
// the old clock and without the clouds' drift and push, so showers fell from clear sky and the heaviest clouds often had none): the cluster pattern
// that thickens the cover (where it is high enough for this share of the sky), the cover there, and the cloud body itself, a quarter of the way up
// the cell (short cells stop low), with the cheap shape. ca and cb: the low layer's columns here (cloudCols). Drawn into the weather map once a frame.
float rainBody(vec2 xz, vec4 ca, vec4 cb) {
  float g0 = gLay; float t0 = gT; gLay = 0.0; gT = length(xz);
  float wxm = noise(vec3(ca.x * 0.11, uEvol.x * 0.25 + uSeed.z, ca.y * 0.11));
  // the level the pattern passes over that share of the ground (fitted to this noise: it spreads less than evenly), aiming wide because only about
  // two thirds of that area has a cloud body over it
  float ps = min(0.95, 1.5 * uPrecip.z); float thr = ((-1.278 * ps + 2.177) * ps - 1.39) * ps + 0.7625;
  float c = smoothstep(thr - 0.03, thr + 0.05, wxm) * cb.y * smoothstep(0.04, 0.25, ca.z);
  if (c > 0.0) c *= smoothstep(0.003, 0.08, cloudD(toPlanet(xz, uL0a.x + min((uL0a.y - uL0a.x) * cb.x * 0.25, 1.5)), uL0a, uL0b, uL0w, 1));
  gLay = g0; gT = t0;
  return c;
}
float rainCell(vec2 xz) {                                         // 0..1: is precipitation falling on this spot?
  if (uPrecip.z >= 0.99) return 1.0;
  float g0 = gLay; gLay = 0.0;
  vec2 q0 = (xz - layerDrift(xz, uL0w)) / uL0b.x + uSeed.xz;
  vec4 ca; vec4 cb; float c;
  bool got = wmapRead(xz, q0, ca, cb);
  if (got && uWmapR.w > 0.5) c = cb.z;                             // from the weather map
  else { if (!got) cloudCols(xz, q0, uL0a, uL0b, uL0w, ca, cb); c = rainBody(xz, ca, cb); }
  gLay = g0;
  if (uFeat.z > 1.5) { vec2 fd = xz - uFeat.xy; c = max(c, smoothstep(9.0, 2.0, dot(fd, fd))); }
  return c;
}
// How much sunlight reaches a point in the air (0..1): through the low cloud drawn there (6 steps toward the sun), then the mid and high covers.
float sunReach(vec3 pl) {
  float r = 1.0;
  if (uL0a.z > 0.003) {
    float sy = max(uKeyDir.y, 0.05); float k0 = max((uL0a.x - pl.y) / sy, 0.0); float ds = (uL0a.y - uL0a.x) / sy / 6.0; float od = 0.0; gLay = 0.0;
    for (int i = 0; i < 6; i++) { vec3 q = pl + uKeyDir * (k0 + (float(i) + 0.5) * ds); od += cloudD(toPlanet(q.xz, q.y), uL0a, uL0b, uL0w, 1) * ds; }
    r *= exp(-od * uL0a.w * 0.5);
  }
  return r * (1.0 - 0.75 * uL1a.z) * (1.0 - 0.25 * uC.y);
}
//@PH_FUNCS
#ifdef QUICK
vec4 precipVeil(vec3 rd, float tMax, vec3 bg, float jit) { return vec4(0.0, 0.0, 0.0, 1.0); }
#else
vec4 precipVeil(vec3 rd, float tMax, vec3 bg, float jit) {
  float base = uL0a.x + 0.12; float t0 = 0.0; float t1 = tMax;
  if (uAlt < base) { if (rd.y > 0.0) t1 = min(t1, (base - uAlt) / rd.y); }
  else { if (rd.y >= -0.001) return vec4(0.0, 0.0, 0.0, 1.0); t0 = (uAlt - base) / (-rd.y); }
  t1 = min(t1, t0 + 50.0);                                           // past 50 km a shower is a sliver on the horizon
  if (t1 <= t0) return vec4(0.0, 0.0, 0.0, 1.0);
  float dt = (t1 - t0) / 14.0; float od = 0.0; float tw = 0.0;      // steps of 3.6 km at most: a shower a few km across is not stepped over
  vec2 wdir = vec2(cos(uSea.z), sin(uSea.z));
  for (int i = 0; i < 14; i++) {
    float t = t0 + (float(i) + jit) * dt;
    vec3 pl = vec3(rd.x * t, uAlt + rd.y * t, rd.z * t);
    float h = hsOf(pl);
    // The drop left the cloud upwind of here, by the wind it fell through. A long fall averages many gusts (the curtain sways a little);
    // the last metres feel each gust (streaks near the ground flick).
    vec2 gp = pl.xz + uCamXZ; float tau = max(base - h, 0.0) * 1000.0 / max(uGust.z, 0.5); float Ti = 150.0 / max(uSea.w, 1.0);
    float gA = (gustF(gp, uSea.y, 0.0) + gustF(gp, uSea.y - 0.5 * tau, 0.0) + gustF(gp, uSea.y - tau, 0.0)) / 3.0;
    gA *= mix(1.0, min(1.5, sqrt(min(1.0, 2.0 * Ti / max(tau, 1.0))) / 0.58), smoothstep(Ti, 3.0 * Ti, tau));
    float sw = uGust.y * gustF(gp, uSea.y - 0.5 * tau, 1.0);
    vec2 wdg = vec2(cos(uSea.z + sw), sin(uSea.z + sw));
    vec2 s = pl.xz - wdg * (uPrecip.w * clamp(1.0 + uGust.x * gA, 0.05, 3.0)) * max(base - h, 0.0);
    float c = rainCell(s);
    if (c > 0.0) {
      float streak = (0.35 + 1.3 * noise(vec3(s * 2.3, 3.0))) * (0.6 + 0.8 * noise(vec3(s * 8.0, 5.0)));
      float d = c * streak * smoothstep(base, base - 0.35, h) * dt;
      od += d; tw += d * t;
    }
  }
  if (od <= 0.0) return vec4(0.0, 0.0, 0.0, 1.0);
  float snowy = uPrecip.x > 1.5 ? (uPrecip.x > 2.5 ? 0.5 : 1.0) : 0.0;
  float a = 1.0 - exp(-od * uBeta);                                  // uBeta: extinction per km from the drop-size mix (research/rain)
  float mu = dot(rd, uKeyDir);
  // Sunlight on the drops: Mie sums for 0.5-2 mm drops (research/rain/05) put half the light in the first 3 degrees and then a lobe that falls
  // from 16x the average at 5 degrees to 2.4x at 40 and almost nothing sideways (0.03x at 90). Snow keeps a broad lobe (grains scatter more evenly).
  float thd = acos(clamp(mu, -1.0, 1.0)) * 180.0 / PI;
  float lobeRain = 0.04 + 20.0 * exp(-pow(thd / 22.0, 1.4));
  float lobe = mix(lobeRain, 1.0 + 3.0 * exp(-thd / 40.0), snowy);
  float tc = tw / od; float reach = uKeyDir.y > 0.0 ? sunReach(vec3(rd.x * tc, uAlt + rd.y * tc, rd.z * tc)) : 0.0;    // does sunlight reach the middle of the rain along this ray?
  vec3 S = (uAmbBot * 0.9 + uAmbTop * 0.55) * mix(1.0, 1.3, snowy);
  S = mix(vec3(dot(S, vec3(0.2126, 0.7152, 0.0722))), S, 0.45);        // drops scatter every colour alike: a curtain is grey, not the sky's blue
  S += uSun0 * 0.04 * lobe * reach;
  vec3 fog = exp(-(tw / od) * uFogK);
  S = S * fog + bg * (1.0 - fog);
  vec3 extra = vec3(0.0);
  //@PH_VEIL
  return vec4(S * a + extra, 1.0 - a);
}
#endif
// A funnel (tornado over land, waterspout over water) or a microburst, as a small volume under the cloud base.
#ifdef QUICK
vec4 feature(vec3 rd, float tMax, vec3 bg, float jit) { return vec4(0.0, 0.0, 0.0, 1.0); }
#else
vec4 feature(vec3 rd, float tMax, vec3 bg, float jit) {
  vec4 none = vec4(0.0, 0.0, 0.0, 1.0);
  float kind = uFeat.z; float base = uFeatB.x; float g = uFeatB.z; float clk = uSea.y; float seed = uFeatB.y;
  float Rb = kind < 1.5 ? 2.6 : 4.4;
  vec2 o = -uFeat.xy; vec2 d2 = rd.xz; float a = dot(d2, d2);
  if (a < 1.0e-6) return none;
  float b = dot(o, d2); float c = dot(o, o) - Rb * Rb; float disc = b * b - a * c;
  if (disc < 0.0) return none;
  float sq = sqrt(disc); float t0 = max((-b - sq) / a, 0.0); float t1 = min((-b + sq) / a, tMax);
  if (t1 <= t0) return none;
  float dt = (t1 - t0) / 28.0; float T = 1.0; vec3 L = vec3(0.0);
  vec3 lit = uSun0 * 0.028 + uAmbTop * 0.17 + uAmbBot * 0.6;      // a funnel hangs in the storm's shade
  for (int i = 0; i < 28; i++) {
    float t = t0 + (float(i) + jit) * dt;
    vec3 pl = vec3(rd.x * t, uAlt + rd.y * t, rd.z * t);
    float h = hsOf(pl); float u = (h - g) / (base - g);
    if (u > 0.0 && u < 1.12 && T > 0.02) {
      vec2 rel = pl.xz - uFeat.xy; float dens = 0.0; vec3 tint = vec3(1.0); float uu = clamp(u, 0.0, 1.0);
      if (kind < 1.5) {
        vec2 ax = (vec2(noise(vec3(uu * 2.2 + clk * 0.07, seed, 1.0)), noise(vec3(uu * 2.2 + clk * 0.07, seed, 7.0))) - 0.5) * 1.3 * (1.0 - uu) * uFeat.w;
        vec2 rr = rel - ax; float r = length(rr); float ang = atan(rr.y, rr.x);
        float rf = (0.07 + 0.75 * pow(uu, 2.4)) * uFeat.w * (uFeatB.w > 0.5 ? 0.55 : 1.0);         // waterspouts are thinner
        float sw = noise(vec3(sin(ang) * 2.0 + clk * 1.6 - uu * 7.0, uu * 9.0, cos(ang) * 2.0 + r * 5.0 + seed));
        dens = smoothstep(rf, rf * 0.45, r) * (0.55 + 0.9 * sw) * 22.0;
        dens += smoothstep(0.86, 1.0, u) * smoothstep(1.7, 0.8, r) * (0.3 + 0.9 * noise(vec3(rr * 1.3, clk * 0.05 + seed))) * 6.0;     // wall cloud
        float deb = smoothstep(0.16, 0.0, uu) * smoothstep(1.1 * uFeat.w, 0.15, r) * (0.3 + 1.2 * noise(vec3(sin(ang) * 3.0 - clk * 2.2, uu * 20.0, cos(ang) * 3.0 + r * 4.0)));
        dens += deb * 5.0;
        tint = mix(vec3(1.0), uFeatB.w > 0.5 ? vec3(1.3) : vec3(0.62, 0.5, 0.38), clamp(deb * 2.0, 0.0, 1.0));                         // spray or dust
      } else {
        float r = length(rel);
        float rs = 1.0 + 2.2 * pow(1.0 - uu, 3.0);                                                // the shaft spreads at the ground
        dens = smoothstep(rs, rs * 0.5, r) * (0.5 + 0.8 * noise(vec3(rel * 2.5, h * 0.6 + clk * 0.8))) * 1.4 * uFeat.w;
        float dh = h - g - 0.22;
        dens += exp(-((r - 2.9) * (r - 2.9) + dh * dh * 6.0) / 0.25) * (0.5 + noise(vec3(rel * 3.0, clk * 0.5))) * 2.2 * uFeat.w;   // the curl at the outflow edge
        tint = vec3(0.8, 0.82, 0.86);
      }
      if (dens > 0.001) {
        float sT = exp(-dens * dt); vec3 fog = exp(-t * uFogK);
        vec3 S = lit * tint; S = S * fog + bg * (1.0 - fog);
        L += T * (1.0 - sT) * S; T *= sT;
      }
    }
  }
  return vec4(L, T);
}
#endif
// Drops and flakes close to the lens.
#ifdef QUICK
float nearDrops(vec2 sp) { return 0.0; }
#else
float nearDrops(vec2 sp) {
  float gw = min(uPrecip.w * clamp(1.0 + uGust.x * gustF(uCamXZ, uSea.y, 0.0), 0.05, 3.0), 1.5) * uLean;       // slant at the lens follows each gust
  float a = 0.0; float snowy = uPrecip.x > 1.5 ? 1.0 : 0.0;
  if (snowy < 0.5) {
    // Rain: five depth layers, 1.5 to 24 m from the lens. A streak is the path of one drop while the shutter is open (about 1/30 s), so its length on the
    // screen is the fall speed over the distance: about a tenth of the view's height close by, a pixel or two far off (2.3.0 drew every streak a third of
    // the screen long, which read as scratches). Far layers are many fine dashes, near ones few long soft lines. Cells never get under about three pixels
    // across; a layer that would is dropped (it is part of the veil by then). Every streak has its own place, length and phase, so no grid shows.
    float v = max(uGust.z, 2.0); float pxs = uPix / uTanFov;           // fall speed m/s; one pixel in screen units
    for (int L = 0; L < 5; L++) {
      float fl = float(L); float dist = 1.5 * pow(2.0, fl);
      float len = max(v / 30.0 / (dist * uTanFov), 2.5 * pxs);          // streak length, screen units
      float sc = 9.0 * dist;                                             // cells across one screen unit
      if (1.0 / sc < 3.0 * pxs) break;
      float hc = len / 0.45;                                             // cell height
      vec2 g = vec2(sp.x * sc + sp.y * sc * gw * 0.5, sp.y / hc);
      float colId = floor(g.x);
      g.y += uSea.y * 0.6 * v / (dist * uTanFov) / hc * (0.85 + 0.3 * fract(sin(colId * 12.9 + fl * 4.1) * 437.5)) + fract(sin(colId * 127.1 + fl * 31.7) * 43758.5453) * 9.0;
      vec2 id = floor(g); vec2 f = fract(g);
      float h1 = hash12(id + fl * 17.0); float h2 = hash12(id + fl * 31.0 + 7.1); float h3 = hash12(id + fl * 5.0 + 3.3);
      float present = step(1.0 - (0.25 + 0.55 * uPrecip.y) * (1.0 - 0.1 * fl), h1);
      float cx = 0.15 + 0.7 * h2;
      float w = max(0.004 / (dist * uTanFov) * sc, 1.1 * pxs * sc);    // a drop's blur across, at least about a pixel (cell units)
      float thin = min(1.0, 0.004 / (dist * uTanFov) / (1.1 * pxs));    // a line thinner than a pixel is dimmer in proportion
      float y0 = 0.05 + 0.35 * h3; float ln = 0.3 + 0.3 * h2;           // where in the cell it starts and how much of the cell it fills
      float prof = smoothstep(y0, y0 + 0.08, f.y) * smoothstep(y0 + ln, y0 + ln * 0.5, f.y);
      a += present * smoothstep(w, 0.0, abs(f.x - cx)) * prof * mix(0.35, 1.0, thin) * (0.42 - 0.06 * fl) * (0.6 + 0.8 * h1);
    }
    return a;
  }
  for (int L = 0; L < 2; L++) {
    float fl = float(L);
    if (snowy < 0.5 || (uPrecip.x > 2.5 && L == 0)) {
      float sc = 34.0 + 36.0 * fl;
      vec2 g = vec2(sp.x * sc + sp.y * sc * gw * 0.5, sp.y * sc * 0.07 + uSea.y * (5.0 + 3.0 * fl));
      vec2 id = floor(g); vec2 f = fract(g);
      a += step(0.80 - 0.4 * uPrecip.y, hash12(id + fl * 17.0)) * smoothstep(0.09, 0.0, abs(f.x - 0.5)) * smoothstep(0.0, 0.3, f.y) * smoothstep(1.0, 0.5, f.y) * 0.5;
    } else {
      float sc = 16.0 + 18.0 * fl;
      vec2 g = vec2(sp.x * sc + sin(uSea.y * 0.7 + sp.y * 6.0 + fl) * 0.35 + sp.y * sc * gw * 0.5, sp.y * sc + uSea.y * (1.1 + 0.8 * fl));
      vec2 id = floor(g); vec2 f = fract(g); float hh = hash12(id + fl * 31.0);
      a += step(0.72 - 0.4 * uPrecip.y, hh) * smoothstep(0.13, 0.03, length(f - 0.5 - (vec2(hh, fract(hh * 7.3)) - 0.5) * 0.5)) * 0.8;
    }
  }
  return a;
}
#endif

#ifndef CLEAR
// The whole Earth from far out: a ball with its map, the weather as a skin of cloud, day and night, and a rim of air.
// No marching: at this distance a cloud layer is thinner than a pixel. Returns the colour as it goes on the screen.
vec3 globeView(vec3 rd, float jit) {
  vec3 ro = vec3(0.0, RE + uAlt, 0.0);
  float b = dot(ro, rd); float disc = b * b - dot(ro, ro) + RE * RE;
  vec3 col = vec3(0.0);
  if (disc > 0.0 && b < 0.0) {
    vec3 n = normalize(ro + rd * (-b - sqrt(disc))); vec2 ll = dirLL(n);
    vec2 uv = vec2(ll.x / (2.0 * PI) + 0.5, ll.y / PI + 0.5);
    vec3 ground = uWorldP.z > 0.5 ? pow(texture2D(uWorld, uv).rgb, vec3(2.2)) : vec3(0.015, 0.05, 0.11);
    float cover = wxAt(ll);
    if (uSatW > 0.0) cover = mix(cover, texture2D(uSat, uv).r, uSatW);       // the satellite's picture, when there is one
    // grain finer than either map holds: clumps about 150, 60 and 25 km across, fixed to the Earth
    vec3 q = vec3(cos(ll.y) * cos(ll.x), cos(ll.y) * sin(ll.x), sin(ll.y));
    q += (vec3(noise(q * 9.0), noise(q * 9.0 + 11.0), noise(q * 9.0 + 23.0)) - 0.5) * 0.09;
    float grain = 0.5 * noise(q * 42.0) + 0.3 * noise(q * 110.0 + 7.0) + 0.2 * noise(q * 260.0 + 3.0) - 0.5;
    float cv = clamp(cover + grain * 3.2 * min(cover, 1.0 - cover), 0.0, 1.0);
    float a = smoothstep(0.25, 0.92, cv) * uWx.w;
    float sun = dot(n, uSunG); float day = smoothstep(-0.09, 0.2, sun);
    vec3 light = mix(vec3(1.0, 0.56, 0.34), vec3(1.0), smoothstep(0.0, 0.35, sun));
    vec3 surf = mix(ground * 1.25, vec3(0.62 + 0.3 * smoothstep(0.55, 1.0, cv)), a);
    col = surf * light * (0.08 * day + 1.05 * max(sun, 0.0)) + surf * vec3(0.0025, 0.004, 0.008);    // the night side is dim, not black
    float edge = pow(1.0 - clamp(dot(n, -rd), 0.0, 1.0), 2.5);                // more air is looked through toward the rim
    col = mix(col, vec3(0.24, 0.46, 0.92) * day, edge * 0.7) + vec3(0.008, 0.018, 0.045) * day;
  } else {
    col = stars(rd) * 0.35 * (1.0 - smoothstep(0.9999, 0.99999, dot(rd, uSunG)));
    col += vec3(1.0, 0.96, 0.9) * 8.0 * smoothstep(cos(max(0.0075, 2.0 * uPix)), cos(max(0.0045, 0.8 * uPix)), dot(rd, uSunG));
    float above = sqrt(max(dot(ro, ro) - b * b, 0.0)) - RE;                    // how high the line of sight passes
    if (b < 0.0 && above > 0.0) col += vec3(0.22, 0.45, 1.0) * exp(-above / 75.0) * smoothstep(-0.12, 0.2, dot(normalize(ro - rd * b), uSunG));
  }
  col = 1.0 - exp(-col * 1.7);                                                  // no exposure from the place: lit by the sun as it stands
  return pow(col, vec3(1.0 / 2.2)) + (jit - 0.5) / 255.0;
}
#endif

void main() {
#ifndef CLEAR
#ifndef QUICK
  if (uBake > 0.5) { gl_FragColor = wmapBake(gl_FragCoord.xy); return; }      // drawing the weather map, not the picture
#endif
#endif
  vec2 s = vUv * uTile.zw + uTile.xy;
  vec3 rd;
  if (uProj == 0) {
    vec2 ndc = s * 2.0 - 1.0;
    rd = normalize(uCamR * (ndc.x * uTanFov * uAspect) + uCamU * (ndc.y * uTanFov) + uCamF);
  } else {
    float lon = (s.x * 2.0 - 1.0) * PI; float lat = (s.y - 0.5) * PI;
    rd = vec3(sin(lon) * cos(lat), sin(lat), -cos(lon) * cos(lat));
  }
  vec3 ro = vec3(0.0, RE + uAlt, 0.0);
  vec2 fc = gl_FragCoord.xy + uTile.xy * 4096.0;
  float jit = hash12(fc);
#ifndef CLEAR
  if (uGlobe > 0.999) { gl_FragColor = vec4(globeView(rd, jit), 1.0); return; }
#endif
  float mu = dot(rd, uSunDir);

  // the ground first: it ends the view and the air in front of it
  float isSea; float tG = groundTrace(rd, jit, isSea);
  vec3 gcol = vec3(0.0);
  if (tG > 0.0) {
    if (isSea > 0.5) {
      // close water: find the wave surface itself
#ifndef QUICK
      if (tG < 6.0 && uSea.x > 0.0) {
        float amp = uSea.x * 1.3; float gA = uAlt - uSea2.y;
        float ta = gA > amp ? 2.0 * (gA - amp) / (-rd.y + sqrt(max(rd.y * rd.y - 2.0 * (gA - amp) / RE, 0.0))) : 0.0;
        float tb = tG * 1.6 + 0.02;
        vec3 pa = vec3(rd.x * ta, gA + rd.y * ta, rd.z * ta); float hm = hsOf(pa) - seaH(pa.xz, 4);
        vec3 pb = vec3(rd.x * tb, gA + rd.y * tb, rd.z * tb); float hx = hsOf(pb) - seaH(pb.xz, 4);
        if (hm > 0.0 && hx < 0.0) {
          float tm = ta;
          for (int i = 0; i < 8; i++) {
            tm = mix(ta, tb, hm / (hm - hx));
            vec3 pm = vec3(rd.x * tm, gA + rd.y * tm, rd.z * tm); float hmid = hsOf(pm) - seaH(pm.xz, 4);
            if (hmid < 0.0) { tb = tm; hx = hmid; } else { ta = tm; hm = hmid; }
          }
          tG = tm;
        }
      }
#endif
      vec3 pl = vec3(rd.x * tG, 0.0, rd.z * tG);
      gcol = seaColor(pl, rd, tG);
    } else {
      vec3 pl = vec3(rd.x * tG, uAlt + rd.y * tG, rd.z * tG);
      gcol = landColor(pl, tG);
    }
  }
  vec3 trans = vec3(1.0);
  // The Moon lights the sky when the Sun is down: uMoon.w is its share (0 by day: then the line below is the old single call, unchanged).
  // With the Sun below -8 degrees uMoon.w is 1 and the Sun's call, which would return black, is skipped.
  float wmn = uMoon.w;
  vec3 bg = vec3(0.0);
  if (wmn < 0.999) bg = sky(ro, rd, trans, tG) * (1.0 - wmn);
  if (wmn > 0.001) { vec3 t2; bg += skyL(ro, rd, uMoonDir, uMoonDir, 1.0, uMoonMS, t2, tG) * uMoonCol * wmn; trans = t2; }
  if (tG > 0.0) bg += gcol * trans;
  else {
    // the disc, never much under two pixels wide: half a degree is about one pixel while the picture is coarse, and showed as a square
    bg += trans * uSunI * 60.0 * smoothstep(cos(max(0.009, 2.2 * uPix)), cos(max(0.0045, 0.8 * uPix)), mu);
    float tSt = 0.13 * uMoonE.z;                                       // the Moon hides the faint stars (uMoonE.z: magnitudes lost; 0 without a Moon)
    bg += trans * stars(rd) * uNight * 0.012 * exp(-0.9 * uMoonE.z) * (1.0 - uStarEq);      // the made-up faint stars; not among catalogued ones
    if (uStarEq > 0.5) bg += trans * starMap(rd) * uNight * exp(-0.14 * uMoonE.z) * uStarsOn / max(uExposure, 1.0);     // bright stars stay bright however the exposure sits
    else bg += trans * max(starMap(rd) - tSt, 0.0) / (1.0 - tSt) * uNight * 0.9 * uStarsOn;
    bg += uNight * vec3(0.00016, 0.00026, 0.00060) * (0.6 + 0.4 * (1.0 - max(rd.y, 0.0)));
  }
  float tMax = tG > 0.0 ? tG : 1.0e9;
  //@PH_SKY

  // weather under the cloud base: rain or snow, a funnel or microburst (the lightning bolt is added at the hook below)
  vec3 ucol = vec3(0.0); float utr = 1.0;
  if (uFeat.z > 0.5) { vec4 f = feature(rd, tMax, bg, jit); ucol += utr * f.rgb; utr *= f.a; }
  if (uPrecip.x > 0.5 && uPrecip.y > 0.0) { vec4 pv = precipVeil(rd, tMax, bg, jit); ucol += utr * pv.rgb; utr *= pv.a; }
  //@PH_UNDER

#ifdef CLEAR
  vec3 col = vec3(0.0); float tr = 1.0; bool under = false;
#else
  vec2 s0 = uL0a.z > 0.003 ? shellSpan(ro, rd, uL0a.x, uL0a.y, tMax) : vec2(1.0e9, -1.0e9);
  vec2 s1 = uL1a.z > 0.003 ? shellSpan(ro, rd, uL1a.x, uL1a.y, tMax) : vec2(1.0e9, -1.0e9);
  float tc = 1.0e9;
  if (uC.y > 0.003) {
    vec2 hc = sph(ro, rd, RE + uC.x);
    if (hc.y > hc.x) { float tt = (length(ro) < RE + uC.x) ? hc.y : hc.x; if (tt > 0.0 && tt < tMax) tc = tt; }
  }
  vec3 col = vec3(0.0); float tr = 1.0;
  bool under = uAlt < uL0a.x;                     // below the cloud base the weather is in front of the clouds
  if (under) { col = ucol; tr = utr; }
  bool d0 = false; bool d1 = false; bool d2 = false;
  for (int k = 0; k < 3; k++) {
    float a0 = d0 ? 2.0e9 : s0.x; float a1 = d1 ? 2.0e9 : s1.x; float a2 = d2 ? 2.0e9 : tc;
    vec4 r = vec4(0.0, 0.0, 0.0, 1.0);
    if (a0 <= a1 && a0 <= a2) { d0 = true; if (a0 < 1.0e8 && tr > 0.02) r = marchVol(ro, rd, s0, uL0a, uL0b, uL0w, uSun0, bg, jit, 0.0); }
    else if (a1 <= a2) { d1 = true; if (a1 < 1.0e8 && tr > 0.02) r = marchVol(ro, rd, s1, uL1a, uL1b, uL1w, uSun1, bg, jit, 1.0); }
    else { d2 = true; if (a2 < 1.0e8 && tr > 0.02) r = cirrus(ro, rd, tc, bg); }
    col += tr * r.rgb; tr *= r.a;
  }
  if (!under) { col += tr * ucol; tr *= utr; }
#endif
  col += tr * bg;

  // drops and flakes on the way past the lens, when the camera stands in the rain or snow
  if (uProj == 0 && uPrecip.x > 0.5 && under && uPrecip.y > 0.0) {
    float here = rainCell(vec2(0.0));
    if (here > 0.05) { vec3 dl = (uAmbTop + uAmbBot) * 0.55; dl = mix(vec3(dot(dl, vec3(0.2126, 0.7152, 0.0722))), dl, 0.5); col += dl * nearDrops(vec2(s.x * uAspect, s.y)) * here * uPrecip.y; }
  }

  //@PH_POST
  col *= uExposure;
  col = clamp((col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14), 0.0, 1.0);
  col = pow(col, vec3(1.0 / 2.2));
  col += (jit - 0.5) / 255.0;
#ifdef CLEAR
  // the night sky page: a map of the place underfoot, laid out as it would look from 300 m up; beyond its pictures, bare map paper to the horizon
  if (uMap.w > 0.0 && rd.y < -0.004) {
    vec2 m = vec2(rd.x, -rd.z) * (0.3 / -rd.y);                        // km east and north of the place
    float r = max(abs(m.x), abs(m.y));
    vec3 map = mix(texture2D(uMapNear, m / (2.0 * uMap.x) + 0.5).rgb, texture2D(uMapFar, m / (2.0 * uMap.y) + 0.5).rgb, smoothstep(0.8 * uMap.x, uMap.x, r));
    map = mix(map, vec3(0.80, 0.78, 0.73), smoothstep(0.7 * uMap.y, uMap.y, r));
    col = mix(col, map * uMap.z, uMap.w * smoothstep(0.004, 0.03, -rd.y));
  }
#endif
#ifndef CLEAR
  if (uGlobe > 0.0) col = mix(col, globeView(rd, jit), uGlobe);              // rising past 500 km: the whole Earth comes in
#endif
  gl_FragColor = vec4(col, 1.0);
}
`;
  GC.FRAG = GC.Phenomena.assemble(SOURCE);
  // The light build, drawn while the full one is being made: no rain, funnels, lightning or other effects, simple ground.
  // It needs only the Moon's pieces, which the core shader calls by name.
  GC.FRAG_QUICK = '#define QUICK 1\n' + GC.Phenomena.assemble(SOURCE, ['moon', 'forms']);
  // The night sky page's only build (js/skyview/scene.js): the light build with no clouds at all and the effects a cloudless night has.
  // The same sky(), Moon, Milky Way and planets as the full build; small enough not to hold the page up while it is made.
  GC.FRAG_NIGHT = '#define QUICK 1\n#define CLEAR 1\n' + GC.Phenomena.assemble(SOURCE, ['moon', 'twilight', 'planets', 'milkyway']);
})();
