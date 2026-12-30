#!/usr/bin/env python3
"""Pairs the uploaded assets with their new ids.

  python3 tools/mkmap.py <assets-batches.json> <ids dir>   -> writes map.json

<ids dir> holds one text file a call of upload_asset, named 01.txt, 02.txt ... in the order of assets-batches.json;
each holds that call's opaque_id values, one a line, in the order the files were given. You may also paste the whole
JSON answer of the call into the file: then each asset is matched by its sha256, whatever the order."""
import sys, os, re, json
b = json.load(open(sys.argv[1])); d = sys.argv[2]; m = {}
for i, call in enumerate(b, 1):
    p = os.path.join(d, '%02d.txt' % i)
    if not os.path.exists(p): sys.exit('missing %s (call %d of %d)' % (p, i, len(b)))
    t = open(p).read()
    if '"sha256"' in t:
        by = {a['sha256']: a['id'] for a in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'manifest.json')))['assets']}
        got = re.findall(r'"opaque_id"\s*:\s*"([0-9a-f]{32})".*?"sha256"\s*:\s*"([0-9a-f]{64})"', t, re.S)
        if len(got) != len(call) or any(h not in by for _, h in got): sys.exit('%s: the pasted answer does not match call %d' % (p, i))
        for new, h in got: m[by[h]] = new
        continue
    ids = re.findall(r'(?<![0-9a-f])[0-9a-f]{32}(?![0-9a-f])', t)
    if len(ids) != len(call): sys.exit('%s holds %d ids, call %d had %d files' % (p, len(ids), i, len(call)))
    for f, new in zip(call, ids): m[f['name'].split('.')[0]] = new
if len(set(m.values())) != len(m): sys.exit('the same new id appears twice: an ids file was pasted twice')
json.dump(m, open('map.json', 'w'), indent=0); print('map.json: %d assets' % len(m))
