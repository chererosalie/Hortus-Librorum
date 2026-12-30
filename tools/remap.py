#!/usr/bin/env python3
"""After the assets are uploaded: write the new asset ids into the site and renew do.json.

  python3 tools/remap.py <site dir> <map.json> [--no-recordings]

map.json: {"<old id>": "<new opaque_id>", ...}; the old id is the asset's file name without its extension.
--no-recordings: the optional recordings were not uploaded; the page then makes every voice on the device.
Run it once, on a fresh copy of site/. It refuses to leave an asset id that nothing was uploaded for."""
import sys, os, re, json, hashlib
site, mapf = sys.argv[1].rstrip('/') + '/', sys.argv[2]; norec = '--no-recordings' in sys.argv
here = os.path.dirname(os.path.abspath(__file__)); man = json.load(open(os.path.join(here, '..', 'manifest.json')))['assets']
m = json.load(open(mapf)); bad = [k for k, v in m.items() if not re.fullmatch(r'[0-9a-f]{32}', k) or not re.fullmatch(r'[0-9a-f]{32}', v)]
if bad: sys.exit('map.json: not asset ids: %s' % bad[:5])
need = [a for a in man if not (norec and a['group'] == 'recordings')]; missing = [a['id'] for a in need if a['id'] not in m]
if missing: sys.exit('%d assets have no new id in map.json, first: %s' % (len(missing), missing[:5]))
if norec: json.dump({'at': []}, open(site + 'tapes.json', 'w'))
ids = {a['id'] for a in need}; changed = 0
for d, _, fs in os.walk(site):
    for f in fs:
        if not f.endswith(('.js', '.json', '.css', '.html')) or f.startswith('three.') or f == 'do.json': continue
        p = os.path.join(d, f); s = open(p, encoding='utf-8').read(); t = re.sub(r'(?<![0-9a-f])[0-9a-f]{32}(?![0-9a-f])', lambda x: m[x.group(0)] if x.group(0) in ids else x.group(0), s)
        if t != s: open(p, 'w', encoding='utf-8').write(t); changed += 1
left = set()
for d, _, fs in os.walk(site):
    for f in fs:
        if f.endswith(('.js', '.json', '.css', '.html')) and not f.startswith('three.') and os.path.relpath(os.path.join(d, f), site) != 'r/credits.json':
            left |= set(re.findall(r'(?<![0-9a-f])[0-9a-f]{32}(?![0-9a-f])', open(os.path.join(d, f), encoding='utf-8').read()))
new = {m[a['id']] for a in need}; stray = left - new
if stray: sys.exit('ids left in the site that are not uploaded assets: %s' % sorted(stray)[:5])
# do.json tells the page which pictures changed; it must match the files
o = {}
for d, _, fs in os.walk(site):
    for f in fs:
        p = os.path.join(d, f); r = p[len(site):]
        if r.split('/')[0] in ('voice', 'a', 'f', 'pdf') or not f.endswith(('.png', '.webp', '.jpg')) or os.path.getsize(p) < 6000: continue
        o[r] = hashlib.sha256(open(p, 'rb').read()).hexdigest()[:8]
json.dump(o, open(site + 'do.json', 'w'), separators=(',', ':'), sort_keys=True)
print('files rewritten: %d, assets named: %d, do.json entries: %d%s' % (changed, len(need), len(o), ', recordings left out' if norec else ''))
