# Makes js/skyview/catalog.js. Get d3-celestial 0.7.35 (npm pack d3-celestial@0.7.35, unpack), then:
#   python3 -I make_catalog.py <unpacked package folder> ../../js/skyview/catalog.js
import json, sys, os
src, out = sys.argv[1], sys.argv[2]
def load(f): return json.load(open(os.path.join(src, 'data', f), encoding='utf-8'))
def ra(x): return round((x % 360) * 100)
def i(x): return round(x * 100)
stars = load('stars.6.json')['features']
names = load('starnames.json')
rows = []
for f in stars:
    p = f['properties']; lon, lat = f['geometry']['coordinates']
    try: bv = float(p.get('bv'))
    except: bv = 0.65
    rows.append((float(p['mag']), ra(lon), i(lat), i(bv), str(f['id'])))
rows.sort(key=lambda r: r[0])
flat, proper, desig = [], {}, {}
for n, (mag, a, d, bv, hip) in enumerate(rows):
    flat += [a, d, round(mag * 100), bv]
    m = names.get(hip, {})
    if m.get('name'): proper[n] = m['name']
    if mag <= 4.5 and (m.get('bayer') or m.get('flam')) and m.get('c'): desig[n] = (m.get('bayer') or m.get('flam')) + ' ' + m['c']
lines = {}
for f in load('constellations.lines.json')['features']: lines.setdefault(f['id'], []).extend(f['geometry']['coordinates'])
con = []
for f in load('constellations.json')['features']:           # Serpens is in two parts: two names, its lines with the first
    cid = f['id']; p = f['properties']; lon, lat = f['geometry']['coordinates']
    segs = []
    for ln in lines.pop(cid, []):
        flatln = []
        for x, y in ln: flatln += [ra(x), i(y)]
        segs.append(flatln)
    con.append([cid, p['name'], p.get('en', '') if p.get('en') != p['name'] else '', int(p.get('rank', 3)), ra(lon), i(lat), segs])
mess = []
for f in load('messier.json')['features']:
    p = f['properties']; lon, lat = f['geometry']['coordinates']
    mag = p.get('mag')
    mess.append([int(f['id'][1:]), p.get('alt', ''), p.get('type', ''), float(mag) if mag not in (None, '') else 9.0, ra(lon), i(lat)])
lic = open(os.path.join(src, 'LICENSE')).read().strip()
head = '/* Generate Clouds — the night-sky catalogue (generated, do not edit).\n   From d3-celestial 0.7.35 (https://github.com/ofrohn/d3-celestial), BSD 3-clause: stars to magnitude 6 (stars.6.json),\n   star names (starnames.json), the 88 constellations with their figure lines, and the 110 Messier objects.\n   Positions are J2000. Numbers are hundredths: RA and Dec in degrees x 100, magnitude x 100, B-V x 100. Stars are sorted brightest first.\n\n' + '\n'.join('   ' + l for l in lic.splitlines()) + ' */\n'
def j(o): return json.dumps(o, ensure_ascii=False, separators=(',', ':'))
open(out, 'w', encoding='utf-8').write(head + "(function () {\n  'use strict';\n  var GC = window.GC = window.GC || {};\n  GC.CATALOG = {\n    stars: " + j(flat) + ",\n    names: " + j(proper) + ",\n    desig: " + j(desig) + ",\n    constellations: " + j(con) + ",\n    messier: " + j(mess) + "\n  };\n})();\n")
print('stars', len(rows), 'named', len(proper), 'desig', len(desig), 'constellations', len(con), 'with lines', sum(1 for c in con if c[6]), 'messier', len(mess), 'bytes', os.path.getsize(out))
print('brightest', [proper.get(k) for k in range(12)])
print('types', sorted(set(m[2] for m in mess)))
