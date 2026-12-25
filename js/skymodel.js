/* Generate Clouds — from weather numbers to a sky.
   GC.Sky.build(wx, place, utcMs, overrides) reads one hour of weather and decides:
   which cloud type sits in each of three layers, how high, how much, how it moves,
   how hazy the air is. model.at(simSeconds) gives the numbers for one frame.
   model.reading is the same decision in plain words. */
(function () {
  'use strict';
  var GC = window.GC = window.GC || {};
  var clamp = GC.clamp, lerp = GC.lerp;

  // thick km, cell km, soft bottom, top taper, anvil, density /km, detail
  var LOW = {
    cumulus:       { name: 'Cumulus',           thick: 0.9, cell: 1.3, soft: 0.05, taper: 0.75, anvil: 0,   dens: 22, detail: 0.85 },
    congestus:     { name: 'Cumulus congestus', thick: 3.5, cell: 2.3, soft: 0.06, taper: 0.60, anvil: 0,   dens: 11, detail: 0.80 },
    cumulonimbus:  { name: 'Cumulonimbus',      thick: 10,  cell: 5.0, soft: 0.04, taper: 0.45, anvil: 1.0, dens: 5, detail: 0.60 },
    stratocumulus: { name: 'Stratocumulus',     thick: 0.6, cell: 1.6, soft: 0.25, taper: 0.25, anvil: 0,   dens: 16, detail: 0.60 },
    stratus:       { name: 'Stratus',           thick: 0.4, cell: 3.5, soft: 0.30, taper: 0,    anvil: 0,   dens: 10, detail: 0.25 },
    nimbostratus:  { name: 'Nimbostratus',      thick: 3.0, cell: 5.0, soft: 0.30, taper: 0,    anvil: 0,   dens: 9, detail: 0.30 }
  };
  var MID = {
    altocumulus:   { name: 'Altocumulus', thick: 0.5, cell: 0.2, soft: 0.30, taper: 0.30, anvil: 0, dens: 9, detail: 0.50 },
    altostratus:   { name: 'Altostratus', thick: 1.2, cell: 5.0, soft: 0.12, taper: 0,    anvil: 0, dens: 5, detail: 0.20 }
  };
  var HIGH = {
    cirrus:        { name: 'Cirrus',       stretch: 0.16, scale: 2.4,  opacity: 0.45 },
    cirrostratus:  { name: 'Cirrostratus', stretch: 0.60, scale: 14.0, opacity: 0.45 },
    cirrocumulus:  { name: 'Cirrocumulus', stretch: 1.00, scale: 1.2,  opacity: 0.60 }
  };
  GC.LOW_TYPES = LOW;

  var sstep = GC.smooth;                                      // smoothstep from js/core.js
  function pct(x) { return Math.round(x * 100) + '%'; }
  function km(x) { return (x < 1 ? Math.round(x * 1000) + ' m' : x.toFixed(1) + ' km'); }
  function seedFrom(place, utcMs, shuffle) {
    var h = Math.floor(utcMs / 3600000) + (shuffle || 0) * 7919, a = Math.sin(place.lat * 12.9898 + place.lon * 78.233 + h * 0.618) * 43758.5453;
    var f = a - Math.floor(a), g = Math.sin(f * 91.7 + h) * 1000; g = g - Math.floor(g);
    return [f * 40, g * 40, (f + g) * 20];
  }
  // Wind blows FROM dir (degrees from north). Clouds move the other way. Returns km per second, east and south (+z).
  function vel(w) { var d = GC.rad(w.d); return [-Math.sin(d) * w.s / 1000, Math.cos(d) * w.s / 1000]; }
  function toward(w) { return GC.compass(w.d + 180); }

  GC.Sky = {};
  GC.Sky.build = function (wx, place, utcMs, ov) {
    ov = ov || {};
    var R = [];                                  // the reading, line by line
    var code = wx.code || 0;
    var cape = wx.cape == null ? (code >= 95 ? 2000 : code >= 80 && code <= 82 ? 900 : 100) : wx.cape;
    var td = wx.td == null ? wx.t - (100 - wx.rh) / 5 : wx.td;
    var spread = Math.max(wx.t - td, 0);
    var lcl = clamp(0.125 * spread, 0.25, 3.5);
    var covLow = ov.low != null ? ov.low : wx.low, covMid = ov.mid != null ? ov.mid : wx.mid, covHigh = ov.high != null ? ov.high : wx.high;
    var nxt = wx.next || { low: wx.low, mid: wx.mid, high: wx.high };
    var storm = code >= 95, steady = (code >= 51 && code <= 67) || (code >= 71 && code <= 77), showers = code >= 80 && code <= 86, fog = code === 45 || code === 48;

    // ----- low layer -----
    var lowKey, why;
    if (storm || (cape > 1800 && wx.precip > 1)) { lowKey = 'cumulonimbus'; why = 'a thunderstorm is reported and the air is very unstable (CAPE ' + Math.round(cape) + ' J/kg)'; }
    else if (steady && covLow > 0.6) { lowKey = 'nimbostratus'; why = 'steady rain or snow is falling from a full layer'; }
    else if (showers || cape > 800) { lowKey = 'congestus'; why = 'the air is unstable (CAPE ' + Math.round(cape) + ' J/kg), so heaps grow tall'; }
    else if (fog && covLow >= 0.6) { lowKey = 'stratus'; why = 'fog is reported under a full low layer: a stratus deck above the fog'; }      // fog itself is the ground layer of js/phenomena/fog.js; only a full low cover is drawn as a deck
    else if (covLow >= 0.85) {
      if (wx.wind.s < 3 || spread < 2) { lowKey = 'stratus'; why = 'the layer is full, the air is calm and nearly saturated'; }
      else { lowKey = 'stratocumulus'; why = 'the layer is nearly full and wind stirs it into lumps'; }
    }
    else if (covLow >= 0.6) { lowKey = 'stratocumulus'; why = 'more than half the low sky is covered, without strong lift'; }
    else { lowKey = 'cumulus'; why = 'the low sky is partly covered and the air is only mildly unstable'; }
    if (ov.lowType && LOW[ov.lowType]) { lowKey = ov.lowType; why = 'chosen by hand in Adjust'; }
    var lowT = LOW[lowKey];
    if ((lowKey === 'cumulonimbus' || lowKey === 'congestus') && ov.low == null) covLow = Math.max(covLow, lowKey === 'cumulonimbus' ? 0.6 : 0.35);
    var lowBase = lowKey === 'nimbostratus' ? Math.max(0.3, lcl * 0.6) : lowKey === 'stratus' ? Math.min(lcl, 0.6) : lcl;
    var tropo = 8.5 + 7 * Math.pow(Math.cos(GC.rad(place.lat)), 2);          // rough top of the weather, km
    var lowTop = lowKey === 'cumulonimbus' ? tropo - 2 : lowBase + lowT.thick + (lowKey === 'cumulus' ? clamp(cape / 1500, 0, 0.6) : 0);

    // ----- mid layer -----
    // Altostratus is a deep moist sheet (ahead of a front: humid air, thickening cirrostratus, or steady rain). A dry mid layer that
    // covers most of the sky is still altocumulus (stratiformis), with gaps between the clumps.
    var midKey = (covMid >= 0.7 && (wx.rh >= 75 || covHigh >= 0.6 || steady)) ? 'altostratus' : 'altocumulus', midT = MID[midKey];
    var midBase = clamp((wx.frz == null ? 3.2 : wx.frz) + 0.5, 2.5, 5.5);
    var midOn = covMid > 0.02;
    if (midOn && lowTop > midBase - 0.3) {
      if (lowKey === 'cumulonimbus' || lowKey === 'nimbostratus') midOn = false;      // the deep cloud already fills the mid levels
      else lowTop = Math.max(lowBase + 0.4, midBase - 0.3);
    }
    var midTop = midBase + midT.thick;

    // ----- high layer -----
    var w300 = wx.w300 || { s: wx.wind.s * 4, d: wx.wind.d + 30 };
    var highKey = covHigh >= 0.8 ? 'cirrostratus' : (covHigh >= 0.5 && w300.s < 15) ? 'cirrocumulus' : 'cirrus', highT = HIGH[highKey];
    var highH = Math.max(tropo - 2.5, (midOn ? midTop : lowTop) + 0.8);
    if (lowKey === 'cumulonimbus') highH = lowTop + 0.8;

    // ----- wind per layer -----
    var wLow = wx.w850 || wx.w100 || { s: wx.wind.s * 1.5, d: wx.wind.d + 15 };
    var wMid = wx.w500 || { s: wx.wind.s * 2.5, d: wx.wind.d + 25 };
    if (ov.windS != null) { var k = ov.windS / Math.max(wLow.s, 0.1); wLow = { s: ov.windS, d: wLow.d }; wMid = { s: wMid.s * k, d: wMid.d }; w300 = { s: w300.s * k, d: w300.d }; }
    if (ov.windD != null) { var turn = ov.windD - wLow.d; wLow = { s: wLow.s, d: ov.windD }; wMid = { s: wMid.s, d: wMid.d + turn }; w300 = { s: w300.s, d: w300.d + turn }; }
    var vLow = vel(wLow), vMid = vel(wMid), vHigh = vel(w300);


    // ----- cloud forms: species and variety (what the clumps look like) -----
    // Wind shear between 850 and 500 hPa lines clumps up into rows across the wind (undulatus); unstable air aloft (CAPE as the
    // stand-in, no mid-level reading is free) gives ragged tufts (floccus). The data cannot see these directly: the rules are
    // judged from photographs and the cloud atlas, and the reading says so.
    var shV = [vMid[0] - vLow[0], vMid[1] - vLow[1]], shear = Math.sqrt(shV[0] * shV[0] + shV[1] * shV[1]) * 1000;     // m/s
    // ----- how fast each layer's shape changes (research/clouds/02 how the shape develops) -----
    // Convective cloud churns at its updraught: w = 0.2 × √(2 × CAPE), at least 1.5 m/s. Parcel theory gives √(2 × CAPE) as an upper
    // bound and observed updraughts are about half of it; 0.2 is a fitted fraction that gives a few m/s for fair-weather cumulus and
    // 10 to 15 m/s for a storm (research/clouds/02). Layered cloud churns at a few tenths of a metre a second, more where the wind changes
    // with height. The clock runs at the churn over one lump (cells a second).
    var convW = clamp(0.2 * Math.sqrt(2 * cape), 1.5, 25), convective = lowKey === 'cumulus' || lowKey === 'congestus' || lowKey === 'cumulonimbus';
    var shearC = Math.min(shear, 20);
    var wChurnL = convective ? convW : (lowKey === 'stratocumulus' ? 0.3 : 0.12) + 0.03 * shearC;
    var wChurnM = (midKey === 'altocumulus' ? 0.3 + 0.25 * clamp(cape / 1000, 0, 1) : 0.1) + 0.03 * shearC;
    var wChurnH = 0.2 + 0.01 * w300.s;
    var churnRate = [wChurnL / (lowT.cell * 1000), wChurnM / (midT.cell * 1000), wChurnH / (highT.scale * 1000)];
    // How far slow eddies push the lumps sideways, in cells: more churn, more shape change (js/shader.js, cloudD).
    var churnDev = [clamp(0.05 + 0.035 * wChurnL, 0.05, 0.45), clamp(0.05 + 0.035 * wChurnM, 0.05, 0.3)];

    function unit(v) { var m = Math.sqrt(v[0] * v[0] + v[1] * v[1]); return m < 1e-9 ? [1, 0] : [v[0] / m, v[1] / m]; }
    var rag = 0, rowLow = [1, 0], rowMid = [1, 0], lowRows = 1, midRows = 1, lowForm = '', lowFormWhy = '', midForm = '', midFormWhy = '', midCap = 1;
    if (lowKey === 'cumulus') {
      var sp850 = Math.sqrt(vLow[0] * vLow[0] + vLow[1] * vLow[1]) * 1000;
      lowForm = cape >= 250 ? 'mediocris' : 'humilis'; lowFormWhy = cape >= 250 ? 'the air is unstable enough (CAPE ' + Math.round(cape) + ' J/kg) for heaps taller than they are wide' : 'the air is only mildly unstable, so the heaps stay flatter than they are tall';
      // Fractus: a gusty wind tears weak heaps into ragged shreds. The reported gust is the stand-in (no free feed gives the turbulence at cloud height);
      // strong lift rebuilds a heap faster than the wind tears it. A rule judged from one photograph and the cloud atlas, not measured.
      var gustNow = wx.gust != null ? wx.gust : wx.wind.s * 1.5;
      rag = sstep(9, 16, gustNow) * (1 - sstep(300, 700, cape));
      if (rag >= 0.5) { lowForm = 'fractus'; lowFormWhy = 'gusts of ' + Math.round(gustNow) + ' m/s tear the weak heaps into ragged shreds with no firm outline'; }
      // Torn heaps are not drawn out into streets: the 3× stretch smears them into streaks.
      if (sp850 >= 6 && shear < 8 && covLow < 0.7 && cape < 900 && rag < 0.5) { lowForm += ' in streets'; lowRows = -3; rowLow = unit(vLow); lowFormWhy += '. A steady wind of ' + Math.round(sp850) + ' m/s with little change in direction or speed aloft lines the heaps up along the wind (cloud streets)'; }
    }
    if (lowKey === 'stratocumulus') {
      if (shear >= 10 && spread < 6) { lowForm = 'stratiformis undulatus'; lowRows = clamp(1 + shear / 10, 1.6, 3); rowLow = unit(vLow); lowFormWhy = 'the wind changes ' + Math.round(shear) + ' m/s between 1.5 and 5.5 km while the air is moist, which lines the lumps into rows across the wind'; }
      else if (covLow < 0.85) { lowForm = 'stratiformis perlucidus'; lowFormWhy = 'the sheet is not quite full, so blue shows between the lumps'; }
      else { lowForm = 'stratiformis opacus'; lowFormWhy = 'the sheet is full, so no gaps show'; }
    }
    if (midOn && midKey === 'altocumulus') {
      if (covMid < 0.45 && cape > 300) { midForm = 'floccus'; midFormWhy = 'the air is unstable (CAPE ' + Math.round(cape) + ' J/kg) and the cover is light, so the clumps stay small and ragged'; }
      else if (shear >= 10) { midForm = 'stratiformis undulatus'; midRows = clamp(1 + shear / 10, 1.6, 3); rowMid = unit(vMid); midFormWhy = 'the wind changes ' + Math.round(shear) + ' m/s between 1.5 and 5.5 km, which lines the clumps into rows across the wind'; }
      else if (covMid < 0.5) { midForm = ''; }
      else if (covMid < 0.9) { midForm = 'stratiformis perlucidus'; midCap = 0.78; midFormWhy = 'a broad sheet of clumps with small gaps of blue between them'; }
      else { midForm = 'stratiformis opacus'; midFormWhy = 'the sheet is nearly full, so the gaps close up'; }
      if (midForm === 'stratiformis opacus') midT = { name: midT.name, thick: midT.thick, cell: midT.cell, soft: 0.06, taper: midT.taper, anvil: 0, dens: midT.dens, detail: midT.detail };   // a full sheet has a flat, sharp lower edge
      if (midForm === 'floccus') midT = { name: midT.name, thick: 0.4, cell: 0.13, soft: 0.12, taper: 0.45, anvil: 0, dens: 11, detail: 0.85 };
    }

    // ----- haze -----
    var hz = 1, hzWhy = 'no air-quality reading, a clean sky is assumed';
    if (wx.aod != null) { hz = 0.6 + wx.aod * 6.5; hzWhy = 'aerosol optical depth ' + wx.aod.toFixed(2); }
    else if (wx.pm25 != null) { hz = 0.7 + wx.pm25 / 12; hzWhy = 'PM2.5 ' + Math.round(wx.pm25) + ' µg/m³'; }
    else if (wx.vis != null) { hz = clamp(40 / Math.max(wx.vis, 1), 0.8, 12); hzWhy = 'visibility ' + Math.round(wx.vis) + ' km'; }
    if (wx.rh > 85) hz *= 1 + (wx.rh - 85) / 20;
    // (the old 'fog: haze at least 18' is gone: the fog layer of js/phenomena/fog.js does the extinction, so the aerosol haze stays as measured)
    if (ov.haze != null) { hz = ov.haze; hzWhy = 'set by hand in Adjust'; }
    hz = clamp(hz, 0.4, 30);
    var dirty = clamp((wx.pm25 == null ? 0 : wx.pm25) / 90, 0, 1), dusty = clamp((wx.dust == null ? 0 : wx.dust) / 150, 0, 1);
    var tint = [1, lerp(lerp(1, 0.92, dirty), 0.85, dusty), lerp(lerp(1, 0.80, dirty), 0.62, dusty)];
    var rain = (lowKey === 'nimbostratus' || lowKey === 'cumulonimbus') ? clamp(wx.precip / 4, 0.3, 1) : (wx.precip > 0.5 ? 0.25 : 0);

    var seed = seedFrom(place, ov.seedMs != null ? ov.seedMs : utcMs, ov.shuffle);     // one cloud shape for the whole 24 hours (seedMs = the start)
    function rnd(k) { var a = Math.sin(seed[0] * 12.9898 + seed[1] * 78.233 + k * 37.719) * 43758.5453; return a - Math.floor(a); }   // repeatable dice
    // ----- a mixed sky: some low cells taller than the rest, ripples among the high streaks -----
    var vary = [0, 1], mixNote = '';
    if (lowKey === 'cumulus' && cape > 250) {
      var tall = Math.min(lowT.thick * (1.6 + cape / 700), 3.2), share = clamp((cape - 150) / 2500, 0.06, 0.3) * (0.7 + 0.6 * rnd(1));
      vary = [share, (lowTop - lowBase) / tall]; lowTop = lowBase + tall; mixNote = ', with about ' + pct(share) + ' of the heaps growing taller';
    } else if (lowKey === 'stratocumulus' && cape >= 150) { vary = [0.3 + 0.2 * rnd(2), 0.45]; lowTop = lowBase + (lowTop - lowBase) / 0.45; mixNote = ', with heaps growing up out of the sheet (CAPE ' + Math.round(cape) + ' J/kg)'; }
    else if (lowKey === 'stratocumulus') { vary = [0.2 + 0.15 * rnd(2), 0.7]; lowTop = lowBase + (lowTop - lowBase) / 0.7; mixNote = ', thicker in places'; }
    else if (lowKey === 'congestus') { vary = [0.35 + 0.2 * rnd(3), 0.38]; mixNote = ', towers among smaller cumulus'; }
    else if (lowKey === 'cumulonimbus') { vary = [0.32 + 0.16 * rnd(4), 0.28]; mixNote = ', storm towers among lower cumulus'; }
    if (midOn && lowTop > midBase - 0.3 && lowKey !== 'cumulonimbus' && lowKey !== 'congestus') lowTop = Math.max(lowBase + 0.4, midBase - 0.3);
    if (midOn && lowTop > midBase - 0.3) midOn = false;
    highH = Math.max(highH, (midOn ? midTop : lowTop) + 0.8);
    var cmix = (highKey === 'cirrus' && covHigh > 0.3 && rnd(5) < 0.6) ? 0.5 + 0.4 * rnd(6) : 0;

    // ----- what falls: rain, snow or sleet -----
    var pKind = 0, pWhy = '';
    if (ov.precip === 'none') pKind = 0;
    else if (ov.precip === 'rain') { pKind = 1; pWhy = 'set by hand'; }
    else if (ov.precip === 'snow') { pKind = 2; pWhy = 'set by hand'; }
    else if (ov.precip === 'sleet') { pKind = 3; pWhy = 'set by hand'; }
    else if (wx.precip > 0.05 || steady || showers || storm) {
      if ((code >= 71 && code <= 77) || code === 85 || code === 86) { pKind = 2; pWhy = 'the report says snow'; }
      else if (code === 56 || code === 57 || code === 66 || code === 67) { pKind = 3; pWhy = 'the report says freezing rain'; }
      else if (wx.t <= 0.5) { pKind = 2; pWhy = 'the air at the ground is ' + wx.t.toFixed(0) + '°C'; }
      else if (wx.t < 2.5) { pKind = 3; pWhy = 'the air at the ground is just above freezing (' + wx.t.toFixed(0) + '°C)'; }
      else { pKind = 1; pWhy = 'the air at the ground is ' + wx.t.toFixed(0) + '°C'; }
    }
    var pStrength = ov.precipI != null ? ov.precipI : clamp(0.3 + wx.precip / 6, 0.3, 1);
    var pShare = ov.precipShare != null ? ov.precipShare : (lowKey === 'nimbostratus' || lowKey === 'stratus') ? 1 : (lowKey === 'cumulonimbus' || lowKey === 'congestus') ? 0.45 : 0.6;
    // Rain and snow from simulated drop-size mixes (research/rain): rate -> how much light is lost per km, how fast it falls, so how far the wind slants it.
    var Rr = ov.precipI != null ? 0.1 * Math.pow(300, ov.precipI) : Math.max(wx.precip, 0.1);            // water-equivalent mm per hour (the hand-set slider runs 0.1 to 30)
    var betaRain = clamp(0.364 * Math.pow(Rr, 0.63), 0.05, 6), betaSnow = clamp(3.33 * Math.pow(Rr, 0.56), 0.3, 9);          // extinction, per km
    var pBeta = pKind === 2 ? betaSnow : pKind === 3 ? 0.5 * (betaRain + betaSnow) : betaRain;
    var vFall = pKind === 2 ? (wx.t > -1 ? 1.6 : 1.0) : pKind === 3 ? 3.5 : 3.88 * Math.pow(Rr, 0.12) * ((showers || storm) ? 1.15 : 1);   // m/s: wet or dry snow; mass-weighted rain drop
    var fallWind = 0.5 * (wx.wind.s + (wx.w850 ? wx.w850.s : wx.wind.s * 1.5));                          // the wind the drops fall through: ground and about 1.5 km
    var pSlope = clamp(fallWind / vFall, 0, 4);
    // Gustiness from the reported gust: the strongest 3 s gust of an hour is about 3 standard deviations above the mean (research/rain/04).
    var gustI = clamp(((wx.gust != null && wx.gust > wx.wind.s ? wx.gust : wx.wind.s * 1.5) - wx.wind.s) / 3 / Math.max(wx.wind.s, 1), 0.06, 0.4);
    var gustSwing = 0.8 * gustI;                                                           // km sideways per km fallen
    if (pKind && covLow < 0.05) { covLow = 0.5; }                 // something has to carry the rain
    var snowLine = pKind === 2 ? -1 : (wx.frz != null ? wx.frz : Math.max(wx.t, 0) / 6.5) + 0.2;
    var arid = clamp((52 - wx.rh) / 40, 0, 1);
    // Sea state: the marine model when it has this spot (waves, period, direction, tide), otherwise the wind alone (0.022 x wind squared).
    var mar = (wx.marine && wx.marine.wave != null && !ov.noMarine) ? wx.marine : null;
    var waveM = mar ? clamp(mar.wave, 0.05, 14) : clamp(0.022 * wx.wind.s * wx.wind.s, 0.15, 5);    // significant wave height, metres
    var seaFrom = wx.wind.d;
    if (mar) { var sw = mar.swell && mar.swell.h != null ? mar.swell.h : 0, ww = mar.windwave && mar.windwave.h != null ? mar.windwave.h : 0;
      seaFrom = (sw >= ww && mar.swell && mar.swell.dir != null) ? mar.swell.dir : (mar.dir != null ? mar.dir : wx.wind.d); }
    var seaPeriod = mar && mar.period ? mar.period : (mar && mar.swell && mar.swell.period ? mar.swell.period : 0);
    var seaFreq = seaPeriod > 1 ? 2 * Math.PI / (1.56 * seaPeriod * seaPeriod) : 0;          // radians per metre: deep-water wavelength = 1.56 T squared
    var tideM = mar && mar.tide != null ? mar.tide : 0;
    var v10 = vel({ s: 1, d: seaFrom }), windHeading = Math.atan2(v10[1], v10[0]);

    var flashy = lowKey === 'cumulonimbus' || !!ov.lightning;

    // ----- the reading -----
    // ov.hideSun: the sky as it would be with no Sun (the night sky page, "Daylight" off). Everything else stays where it is.
    function sunPos(t) { var q = GC.Sun.pos(t, place.lat, place.lon); return ov.hideSun && q.el > -25 ? { el: -25, az: q.az } : q; }
    var sp = sunPos(utcMs);
    R.push({ icon: '☀️', head: 'Sun', text: (sp.el >= 0 ? Math.abs(sp.el).toFixed(0) + '° above' : Math.abs(sp.el).toFixed(0) + '° below') + ' the horizon, toward ' + GC.compass(sp.az) + ' (' + Math.round(sp.az) + '°). ' + GC.Sun.phase(sp.el) + '.' });
    if (covLow > 0.02) R.push({ icon: '☁️', head: 'Low: ' + lowT.name + (lowForm ? ' ' + lowForm : ''), text: pct(covLow) + ' of the sky' + mixNote + ', from ' + km(lowBase) + ' to ' + km(lowTop) + '. Why this type: ' + why + (lowForm ? '. Why this form: ' + lowFormWhy : '') + '. Base height: air ' + wx.t.toFixed(0) + '°C and dew point ' + td.toFixed(0) + '°C are ' + spread.toFixed(0) + '° apart, × 125 m ≈ ' + km(0.125 * spread) + '.' });
    else R.push({ icon: '☁️', head: 'Low', text: 'No low cloud in the data.' });
    if (midOn) R.push({ icon: '🌥️', head: 'Mid: ' + midT.name + (midForm ? ' ' + midForm : ''), text: pct(covMid) + ' at ' + km(midBase) + '. ' + (midKey === 'altostratus' ? 'Over 70% with humid air or thickening high cloud reads as one sheet.' : (midForm ? 'Form: ' + midFormWhy + '. ' : '') + 'Clumps, not a sheet: dry air keeps it altocumulus.') });
    else if (covMid > 0.02) R.push({ icon: '🌥️', head: 'Mid', text: pct(covMid) + ' in the data, already inside the deep ' + lowT.name.toLowerCase() + '.' });
    if (covHigh > 0.02) R.push({ icon: '🪶', head: 'High: ' + highT.name, text: pct(covHigh) + ' at ' + km(highH) + ', ice crystals. Wind up there ' + Math.round(w300.s) + ' m/s.' });
    R.push({ icon: '💨', head: 'Wind', text: 'Low clouds drift toward ' + toward(wLow) + ' at ' + wLow.s.toFixed(0) + ' m/s' + (wx.w850 ? ' (measured near 1.5 km)' : ' (estimated from the ground wind)') + '. In 15 minutes they move ' + (wLow.s * 0.9).toFixed(1) + ' km; the high layer moves ' + (w300.s * 0.9).toFixed(0) + ' km. At the ground the wind averages ' + wx.wind.s.toFixed(0) + ' m/s' + (wx.gust != null ? ' with gusts to ' + wx.gust.toFixed(0) + ' m/s' : '') + '; in the drawn sky it surges and lulls by about ±' + Math.round(gustI * 100) + '% over seconds and swings about ±' + Math.round(gustSwing * 57.3) + '°, which sways falling rain.' });
    R.push({ icon: '🌫️', head: 'Haze', text: hzWhy + (wx.pm25 != null && wx.aod != null ? ', PM2.5 ' + Math.round(wx.pm25) + ' µg/m³' : '') + '. Haze is ' + hz.toFixed(1) + '× a clean sky' + (dirty > 0.3 ? ', tinted brown by pollution.' : dusty > 0.3 ? ', tinted by dust.' : '.') });
    if (wx.precip > 0.1 || storm) R.push({ icon: storm ? '⛈️' : '🌧️', head: storm ? 'Storm' : 'Rain', text: wx.precip.toFixed(1) + ' mm in the hour' + (storm ? ', thunderstorm reported. Rotation inside a storm, wall clouds and tornado funnels are not in the data and are not drawn.' : '.') });
    if (pKind) R.push({ icon: pKind === 2 ? '🌨️' : '🌧️', head: ['', 'Rain', 'Snow', 'Sleet'][pKind] + ' is drawn', text: 'Why this kind: ' + pWhy + '. It falls under ' + (pShare >= 1 ? 'the whole layer' : 'the thicker parts of the cloud') + ', slanted by the wind.' });
    // Each natural phenomenon (rainbow, ...) is its own file in js/phenomena/. They add reading lines now and uniforms every frame.
    var phCtx = { ms: utcMs, highKey: highKey, R: R, wx: wx, place: place, ov: ov, sp: sp, code: code, Rr: Rr, pKind: pKind, showers: showers, storm: storm, covLow: covLow, covMid: covMid, covHigh: covHigh, hz: hz, lowBase: lowBase, flashy: flashy, rnd: rnd, clamp: clamp, pct: pct };
    var phState = GC.Phenomena.prepare(phCtx);
    var turnL = lowT.cell * 1000 / wChurnL / 60;     // minutes for one low lump to turn over
    R.push({ icon: '🌀', head: 'Shape', text: 'The low layer churns at about ' + wChurnL.toFixed(1) + ' m/s' + (convective ? ': the updraught from CAPE, 0.2 × √(2 × ' + Math.round(cape) + ' J/kg), at least 1.5 m/s' : ': slow turbulence, plus ' + Math.round(shear) + ' m/s of wind change with height') + '. A lump about ' + km(lowT.cell) + ' across turns over in about ' + (turnL < 2 ? Math.round(turnL * 60) + ' s' : Math.round(turnL) + ' min') + ', so the shape changes while it drifts. A cloud that only drifted would keep its shape.' });
    if (cmix > 0) R.push({ icon: '🪶', head: 'High mix', text: 'Patches of small ripples (cirrocumulus) sit among the cirrus streaks.' });
    if (ov.feature) R.push({ icon: '🌪️', head: 'Made-up: ' + ({ tornado: 'tornado', waterspout: 'waterspout', microburst: 'microburst' })[ov.feature.kind], text: 'Placed by hand from the Weather maker. No weather feed reports these, so this one is drawn from how they are described, not from data.' });
    function f1(x) { return x == null ? '?' : x.toFixed(1); }
    if (mar) R.push({ icon: '🌊', head: 'Sea (marine model)', text: 'Waves ' + f1(mar.wave) + ' m' + (mar.period ? ', one every ' + Math.round(mar.period) + ' s, about ' + Math.round(1.56 * mar.period * mar.period) + ' m apart' : '') +
      (mar.dir != null ? ', coming from ' + GC.compass(mar.dir) : '') + '. Swell ' + f1(mar.swell && mar.swell.h) + ' m' + (mar.swell && mar.swell.dir != null ? ' from ' + GC.compass(mar.swell.dir) : '') + ', wind waves ' + f1(mar.windwave && mar.windwave.h) + ' m. ' +
      (mar.tide != null ? 'Tide ' + (mar.tide >= 0 ? '+' : '') + mar.tide.toFixed(2) + ' m against mean sea level: the water is drawn that much higher or lower. ' : 'No tide value for this spot; the water stays at mean sea level. ') +
      'One wave train is drawn (' + (seaFrom === wx.wind.d ? 'from the wind' : (GC.compass(seaFrom) + ', the stronger of swell and wind waves')) + '). Model cells are a few km wide, so a small bay is not told apart from open water.' });
    else R.push({ icon: '🌊', head: 'Sea', text: 'Wind ' + wx.wind.s.toFixed(0) + ' m/s at the ground gives waves about ' + waveM.toFixed(1) + ' m high (0.022 × wind²). No marine-model data here (inland, or not loaded), so tide and swell are not drawn.' });
    R.push({ icon: '🌡️', head: 'Air', text: wx.t.toFixed(0) + '°C, humidity ' + Math.round(wx.rh) + '%' + (wx.frz != null ? ', freezing level ' + km(wx.frz) : '') + '.' });

    var model = {
      wx: wx, place: place, utcMs: utcMs, reading: R,
      types: { low: lowKey, mid: midKey, high: highKey, lowForm: lowForm, midForm: midForm }, precipKind: ['none', 'rain', 'snow', 'sleet'][pKind], vary: vary, cmix: cmix,
      summary: { low: covLow, mid: midOn ? covMid : 0, high: covHigh, lowBase: lowBase, lowTop: lowTop, midBase: midBase, highH: highH, haze: hz, windS: wLow.s, windD: ((wLow.d % 360) + 360) % 360 }
    };

    var moonSky = null;
    model.at = function (simT, camAlt) {
      var ms = utcMs + simT * 1000, p = sunPos(ms), s = GC.Sun.dir(p), f = simT / 3600;
      var cl = ov.low != null ? covLow : clamp(covLow + (nxt.low - wx.low) * f, 0, 1);
      var cm = !midOn ? 0 : ov.mid != null ? covMid : clamp(covMid + (nxt.mid - wx.mid) * f, 0, 1);
      cm = Math.min(cm, midCap);
      // A windy place has few clouds of the broken fair-weather kind: the strong, mixed air carries them off. Not in rain or storm, and not when the data says overcast (cover above 0.85); set by hand, left as set.
      var windy = sstep(10, 22, wx.wind.s) * (pKind || storm ? 0 : 1);
      if (ov.low == null && windy > 0 && cl < 0.85) cl *= 1 - 0.55 * windy;
      var ch = ov.high != null ? covHigh : clamp(covHigh + (nxt.high - wx.high) * f, 0, 1);
      var grey = function (c, k) { var l = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; return c.map(function (v) { return v + (l - v) * k; }); };
      // The light that reaches each layer comes from the Sun, or, once the Sun is well down, from the Moon (js/moon.js, js/phenomena/moon.js).
      // lights(dir, k) is the old Sun code with the light's direction and a colour/strength factor k ([1, 1, 1] for the Sun: the same numbers as before).
      var mn = GC.Moon.pos(ms, place.lat, place.lon), wm = (1 - sstep(-8, -5, p.el)) * sstep(-1.5, 3, mn.el);        // wm: the Moon's share of the light, 0 by day
      var lights = function (d, k) {
        return {
          sun0: grey(GC.Atmo.sunAt((lowBase + Math.min(lowTop, lowBase + 2)) / 2, d, hz), 0.6 * cl * cl).map(function (v, i) { return v * (1 - 0.45 * cm) * (1 - 0.25 * ch) * k[i]; }),
          sun1: GC.Atmo.sunAt(midBase, d, hz).map(function (v, i) { return v * (1 - 0.25 * ch) * k[i]; }),
          sunC: GC.Atmo.sunAt(highH, d, hz).map(function (v, i) { return v * k[i]; }),
          amb: GC.Atmo.ambient(1.0, d, hz, tint).map(function (v, i) { return v * k[i]; })
        };
      };
      var LS = wm < 0.999 ? lights(s, [1, 1, 1]) : { sun0: [0, 0, 0], sun1: [0, 0, 0], sunC: [0, 0, 0], amb: [0, 0, 0] }, keyDir = s, LM = null;
      if (wm > 0) {
        var mk = GC.Moon.GAIN_CLOUD * mn.irr; LM = lights(mn.dir, [mk * GC.Moon.TINT[0], mk * GC.Moon.TINT[1], mk * GC.Moon.TINT[2]]);
        var mix = function (a, b) { return a.map(function (v, i) { return v * (1 - wm) + b[i] * wm; }); };
        var lumK = function (c) { return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
        var wS = (1 - wm) * lumK(LS.sunC), wM = wm * lumK(LM.sunC), wT = wS + wM;     // the key light's direction: the two directions weighted by how much light each gives
        if (wT > 0) { var kx = (s[0] * wS + mn.dir[0] * wM) / wT, ky = (s[1] * wS + mn.dir[1] * wM) / wT, kz = (s[2] * wS + mn.dir[2] * wM) / wT, kl = Math.sqrt(kx * kx + ky * ky + kz * kz) || 1; keyDir = [kx / kl, ky / kl, kz / kl]; }
        LS = { sun0: mix(LS.sun0, LM.sun0), sun1: mix(LS.sun1, LM.sun1), sunC: mix(LS.sunC, LM.sunC), amb: mix(LS.amb, LM.amb) };
      }
      var sun0 = LS.sun0, sun1 = LS.sun1, sunC = LS.sunC, amb = LS.amb;
      var night = clamp((-4 - p.el) / 10, 0, 1);
      // sky colours for water reflections: the Sun's, and the Moon's (cached per minute: the Moon moves a quarter of a degree a minute)
      var horOf = function (d) { var h = [0, 0, 0]; for (var hk = 0; hk < 4; hk++) { var ha = hk * Math.PI / 2 + 0.6, hc = GC.Atmo.sky(0.002, [Math.sin(ha) * 0.9945, 0.1045, -Math.cos(ha) * 0.9945], d, hz, tint); h[0] += hc[0] / 4; h[1] += hc[1] / 4; h[2] += hc[2] / 4; } return h; };
      var hor = wm < 0.999 ? horOf(s) : [0, 0, 0], skyZen = wm < 0.999 ? GC.Atmo.sky(0.002, [0, 1, 0], s, hz, tint) : [0, 0, 0];
      if (wm > 0) {
        var mkey = Math.floor(ms / 60000) + '|' + GC.Moon.GAIN_SKY;
        if (!moonSky || moonSky.k !== mkey) { var kk = GC.Moon.GAIN_SKY * mn.irr; moonSky = { k: mkey, hor: horOf(mn.dir).map(function (v, i) { return v * kk * GC.Moon.TINT[i]; }), zen: GC.Atmo.sky(0.002, [0, 1, 0], mn.dir, hz, tint).map(function (v, i) { return v * kk * GC.Moon.TINT[i]; }) }; }
        hor = hor.map(function (v, i) { return v * (1 - wm) + moonSky.hor[i] * wm; }); skyZen = skyZen.map(function (v, i) { return v * (1 - wm) + moonSky.zen[i] * wm; });
      }
      var up = Math.max(s[1], 0);
      var overcast = 1 - 0.5 * Math.max(cl, cm * 0.7);
      var ambTop = amb.map(function (v, i) { return v * 1.15 * overcast + sun0[i] * 0.012 + [0.00022, 0.0004, 0.0008][i]; });
      var ambBot = amb.map(function (v, i) { return v * 0.5 * overcast + sun0[i] * up * 0.02 + night * dirty * dirty * [0.002, 0.0012, 0.0005][i] + [0.00015, 0.0002, 0.00035][i]; });
      var lum = function (c) { return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
      var scene = lum(amb) + 0.035 * lum(sun0) * (0.15 + up) + 0.0012;
      var fall = Math.exp(-(camAlt || 0) / 6);
      var exposure = clamp(0.26 / scene, 0.35, 110);
      phCtx.moon = { mn: mn, wm: wm, keyDir: keyDir, moonC: LM && LM.sunC, ch: ch, cl: cl, cm: cm, exposure: exposure, night: night,
        trueSun: ov.hideSun ? GC.Sun.dir(GC.Sun.pos(ms, place.lat, place.lon)) : s };   // for js/phenomena/moon.js (the phase comes from where the Sun really is)
      phCtx.frameMs = ms;                                                    // the moment of this frame (the planets and the Milky Way move with it)
      var ph = GC.Phenomena.frame(phState, phCtx, simT);
      // Rain uses the cloud up: through the hour, heavy rain thins the low cloud and the rain cells shrink; a strong wind carries the cell away sooner. New cells come back toward the next hour.
      // A fitted rule, not a measurement; hand-set rain (ov.precipI) is left as set.
      var dep = 0;
      if (pKind && ov.precipI == null) {
        var th = clamp(simT / 3600, 0, 1);
        dep = (1 - Math.exp(-Rr * th * (1 + clamp((wx.wind.s - 8) / 12, 0, 1)) / 3)) * (1 - sstep(0.8, 1, th)) * (lowKey === 'nimbostratus' || lowKey === 'stratus' ? 0.5 : 1);
      }
      var Fr = {
        sunEl: p.el, sunAz: p.az, sunDir: s, sunDirR: GC.Atmo.sunR(s), sun0: sun0, sun1: sun1, sunC: sunC, ambTop: ambTop, ambBot: ambBot,
        haze: hz, tint: tint, fogK: [(0.0040 + 0.0030 * hz) * fall, (0.0065 + 0.0031 * hz) * fall, (0.0110 + 0.0033 * hz) * fall], ms: GC.Atmo.ms(s),
        L0a: [lowBase, lowTop, cl > 0.02 ? Math.pow(cl * (1 - 0.3 * dep), 0.85) : 0, lowT.dens], L0b: [lowT.cell, lowT.soft, lowT.taper, lowT.anvil], L0w: [vLow[0] * simT, vLow[1] * simT, lowRows, lowT.detail * (1 + 0.3 * rag)], rag: rag,
        L1a: [midBase, midTop, cm > 0.02 ? Math.pow(cm, 0.85) : 0, midT.dens], L1b: [midT.cell, midT.soft, midT.taper, midT.anvil], L1w: [vMid[0] * simT, vMid[1] * simT, midRows, midT.detail], rows: [rowLow[0], rowLow[1], rowMid[0], rowMid[1]],
        C: [highH, ch > 0.02 ? ch : 0, highT.stretch, highT.opacity], Cw: [vHigh[0] * simT, vHigh[1] * simT, highT.scale, Math.atan2(vHigh[1], vHigh[0])],
        regionMix: (ov.low == null && ov.mid == null && ov.high == null && !ov.noRegion) ? 1 : 0, midOn: midOn,
        vary: vary, cmix: cmix, ph: ph,
        // the whole-Earth view follows a cover set by hand: none set to nothing leaves no cloud there either
        globeCloud: (ov.low == null && ov.mid == null && ov.high == null) ? 1 : Math.min(1, 1.6 * Math.max(cl, cm, ch)),
        // Heaps stand on a level base; torn ones (fractus) keep the old, ragged rule. Cloud thinner than the cut is left out.
        heap: (lowKey === 'cumulus' || lowKey === 'congestus') && rag < 0.5 ? 1 : 0,
        cut: [(lowKey === 'cumulus' || lowKey === 'congestus') ? (rag >= 0.5 ? 0.05 : 0.12) : (lowKey === 'stratus' || lowKey === 'nimbostratus') ? 0 : 0.06, midKey === 'altostratus' ? 0 : 0.05],
        precip: [pKind, pKind ? pStrength * (1 - 0.7 * dep) : 0, pShare * (1 - 0.5 * dep), pSlope], beta: pKind ? pBeta : 0, gust: [gustI, gustSwing, vFall, 0],
        terr: [snowLine, arid], sea: [waveM / 1000, windHeading, wx.wind.s, seaFreq, tideM / 1000],
        skyZen: skyZen, skyHor: hor,
        seed: seed, evolve: simT / 900 * 0.55, evol: [churnRate[0] * simT, churnRate[1] * simT, churnRate[2] * simT], dev: churnDev,
        exposure: exposure, night: night, rain: rain, flashy: flashy
      };
      GC.Phenomena.shape(phState, Fr);                  // a cloud of one particular shape takes over a layer (js/phenomena/forms.js)
      return Fr;
    };
    var shaped = phState.forms;
    if (shaped) {
      // the shape's heights count; the cover stays what the data says, unless it says none
      Object.keys(shaped.summary).forEach(function (k) { if (!((k === 'low' || k === 'mid') && model.summary[k] > 0.02)) model.summary[k] = shaped.summary[k]; });
      model.formKind = shaped.kind; model.formLine = shaped.line || null;
    }
    return model;
  };
  // A 24-hour sky: one model for each hour, joined at the hour. The winds carry each layer on across the
  // hours, the sea and the regional cover glide between hours, and the cloud shapes stay the same all day.
  // tl = { hours: [{ utcMs, wx }], startMs }. Returns an object with at(simT, camAlt) like one model.
  GC.Sky.timeline = function (tl, place, ov) {
    ov = ov || {};
    var o2 = {}; Object.keys(ov).forEach(function (k) { o2[k] = ov[k]; }); o2.seedMs = tl.startMs;
    var models = tl.hours.map(function (h) { return GC.Sky.build(h.wx, place, h.utcMs, o2); });
    var n = models.length, base = [], acc = [[0, 0], [0, 0], [0, 0]];
    var baseE = [], accE = [0, 0, 0];                          // the shape clock of each layer: where it had got to before this hour
    for (var k = 0; k < n; k++) {                              // where each layer has drifted before this hour
      base.push(acc.map(function (a) { return a.slice(); }));
      baseE.push(accE.slice());
      var e = models[k].at(3600, 0);
      acc = [[acc[0][0] + e.L0w[0], acc[0][1] + e.L0w[1]], [acc[1][0] + e.L1w[0], acc[1][1] + e.L1w[1]], [acc[2][0] + e.Cw[0], acc[2][1] + e.Cw[1]]];
      accE = [accE[0] + e.evol[0], accE[1] + e.evol[1], accE[2] + e.evol[2]];
    }
    var first = models[0], reading = first.reading;
    // the coastal wave may only arrive later in the time lapse: say so from the start
    var later = models.findIndex(function (m) { return m.formLine; });
    if (later > 0 && !first.formLine) reading = reading.concat({ icon: models[later].formLine.icon, head: 'Later: ' + models[later].formLine.head,
      text: 'From ' + later + ' h into this time lapse. ' + models[later].formLine.text });
    var tm = {
      models: models, n: n, startMs: tl.startMs, place: place, utcMs: first.utcMs, reading: reading, types: first.types,
      precipKind: first.precipKind, vary: first.vary, cmix: first.cmix, summary: first.summary, wx: first.wx,
      hourAt: function (simT) { return models[Math.min(n - 1, Math.max(0, Math.floor(simT / 3600)))]; },
      hourIndex: function (simT) { return Math.min(n - 1, Math.max(0, Math.floor(simT / 3600))); },
      at: function (simT, camAlt) {
        var h = Math.min(n - 1, Math.max(0, Math.floor(simT / 3600))), loc = simT - h * 3600;
        var f = models[h].at(loc, camAlt), b = base[h];
        f.L0w[0] += b[0][0]; f.L0w[1] += b[0][1]; f.L1w[0] += b[1][0]; f.L1w[1] += b[1][1]; f.Cw[0] += b[2][0]; f.Cw[1] += b[2][1];
        f.evolve = simT / 900 * 0.55;                        // the old clock: still drives the gusts of the wind (js/shader.js, gust)
        f.evol = f.evol.map(function (v, i) { return v + baseE[h][i]; });
        if (h + 1 < n && loc > 0) {                              // the sea glides between hours
          var g = models[h + 1].at(0, camAlt), t = loc / 3600;
          f.sea = f.sea.map(function (v, i) { return i === 1 ? v : GC.lerp(v, g.sea[i], t); });
          f.ph = GC.Phenomena.blend(f.ph, g.ph, t);                // effects that read the weather by the hour (fog) glide to the next hour's value
        }
        return f;
      }
    };
    return tm;
  };
})();
