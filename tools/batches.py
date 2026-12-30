#!/usr/bin/env python3
"""Prints the calls to make, as JSON, within the limits of one call.

  python3 tools/batches.py site <site dir>      -> lists for publish_files (at most 200 files and 56 MiB a call); index.html is in the first
  python3 tools/batches.py assets <assets dir> [--no-recordings]   -> lists for upload_asset (at most 25 files and 56 MiB a call)"""
import sys, os, json
kind, root = sys.argv[1], os.path.abspath(sys.argv[2]); here = os.path.dirname(os.path.abspath(__file__)); cap = 56 * 2**20
if kind == 'site':
    fs = sorted((os.path.relpath(os.path.join(d, f), root) for d, _, F in os.walk(root) for f in F), key=lambda p: (p != 'index.html', p)); n = 200
    item = lambda p: {'as': p.replace(os.sep, '/'), 'path': os.path.join(root, p)}
else:
    man = json.load(open(os.path.join(here, '..', 'manifest.json')))['assets']; skip = '--no-recordings' in sys.argv
    fs = [a['file'] for a in man if not (skip and a['group'] == 'recordings')]; n = 25
    item = lambda p: {'name': p, 'path': os.path.join(root, p)}
out, cur, size = [], [], 0
for p in fs:
    s = os.path.getsize(os.path.join(root, p))
    if cur and (len(cur) >= n or size + s > cap): out.append(cur); cur, size = [], 0
    cur.append(item(p)); size += s
if cur: out.append(cur)
json.dump(out, open('%s-batches.json' % kind, 'w'), indent=0); print('%d calls for %d files, written to %s-batches.json' % (len(out), len(fs), kind))
