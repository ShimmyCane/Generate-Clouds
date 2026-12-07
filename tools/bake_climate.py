#!/usr/bin/env python3
"""Bake a small climate table for Generate Clouds (run by hand, needs a network; the page itself never runs this).
Open-Meteo historical archive (ERA5 reanalysis, CC BY 4.0). Only latitudes, longitudes and dates are sent.
A 10 degree grid (36 x 18), for each month the first full week (days 3 to 9) of 2023, hourly, averaged:
low, mid, high cloud cover; the 100 m wind as east and north (m/s, the mean vector: prevailing wind); the mean 10 m wind speed.
Writes js/climo_data.js: one byte per value, [month][row north to south][column west to east][6].
"""
import json, sys, time, base64, urllib.request, urllib.error, math, os
NX, NY, YEAR = 36, 18, 2023
OUT = os.path.join(os.path.dirname(__file__), '..', 'js', 'climo_data.js')
VARS = 'cloud_cover_low,cloud_cover_mid,cloud_cover_high,wind_speed_100m,wind_direction_100m,wind_speed_10m'
def get(url):
    for k in range(8):
        try:
            with urllib.request.urlopen(url, timeout=60) as r: return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code == 429: time.sleep(30 + 30 * k); continue
            raise
        except Exception: time.sleep(5 + 5 * k)
    raise RuntimeError('no answer: ' + url[:80])
data = bytearray(12 * NY * NX * 6)
lats = [85 - 10 * j for j in range(NY)]; lons = [-175 + 10 * i for i in range(NX)]
for m in range(12):
    d0, d1 = '%d-%02d-03' % (YEAR, m + 1), '%d-%02d-09' % (YEAR, m + 1)
    for j, la in enumerate(lats):
      for i0 in range(0, NX, 6):                      # 6 places a call: larger calls are reset by the network
        sub = lons[i0:i0 + 6]
        url = ('https://archive-api.open-meteo.com/v1/archive?latitude=' + ','.join([str(min(la, 89.5))] * len(sub)) + '&longitude=' + ','.join(str(x) for x in sub) +
               '&start_date=' + d0 + '&end_date=' + d1 + '&hourly=' + VARS + '&wind_speed_unit=ms&timezone=GMT')
        res = get(url); res = res if isinstance(res, list) else [res]
        for k, c in enumerate(res):
            i = i0 + k
            h = c['hourly']
            def mean(a): v = [x for x in a if x is not None]; return sum(v) / len(v) if v else 0.0
            u = v = 0.0; cnt = 0
            for s, dr in zip(h['wind_speed_100m'], h['wind_direction_100m']):
                if s is None or dr is None: continue
                a = math.radians(dr); u += -s * math.sin(a); v += -s * math.cos(a); cnt += 1     # blows toward: east = -s sin(from), north = -s cos(from)
            u /= max(cnt, 1); v /= max(cnt, 1)
            o = (((m * NY + j) * NX) + i) * 6
            data[o:o + 6] = bytes([min(255, round(mean(h['cloud_cover_low']) * 2.55)), min(255, round(mean(h['cloud_cover_mid']) * 2.55)), min(255, round(mean(h['cloud_cover_high']) * 2.55)),
                                   max(0, min(255, round(u * 4 + 128))), max(0, min(255, round(v * 4 + 128))), min(255, round(mean(h['wind_speed_10m']) * 8))])
        time.sleep(0.5); print('row', m, j, i0, flush=True)
    print('month', m + 1, 'done', flush=True)
with open(OUT, 'w') as f:
    f.write('/* Generate Clouds: climate prior, baked by tools/bake_climate.py from the Open-Meteo historical archive (ERA5 reanalysis, CC BY 4.0).\n'
            '   36 x 18 cells of 10 degrees, 12 months, 6 bytes: low, mid, high cloud (0..255 = 0..1), east and north wind at 100 m ((b - 128) / 4 m/s, toward), 10 m wind speed (b / 8 m/s). */\n')
    f.write("window.GC_CLIMO = '" + base64.b64encode(bytes(data)).decode() + "';\n")
print('written', os.path.getsize(OUT))
