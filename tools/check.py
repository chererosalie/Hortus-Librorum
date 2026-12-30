#!/usr/bin/env python3
"""Checks that the unpacked package is whole.   python3 tools/check.py <site dir> <assets dir> [--no-recordings]"""
import sys, os, json, hashlib
site, assets = sys.argv[1].rstrip('/') + '/', sys.argv[2].rstrip('/') + '/'; here = os.path.dirname(os.path.abspath(__file__)); skip = '--no-recordings' in sys.argv
man = json.load(open(os.path.join(here, '..', 'manifest.json'))); bad = 0
sha = lambda p: hashlib.sha256(open(p, 'rb').read()).hexdigest()
for a in man['assets']:
    if skip and a['group'] == 'recordings': continue
    p = assets + a['file']
    if not os.path.exists(p): print('missing asset', a['file']); bad += 1
    elif sha(p) != a['sha256']: print('changed asset', a['file']); bad += 1
for f, h in man['site'].items():
    p = site + f
    if not os.path.exists(p): print('missing site file', f); bad += 1
    elif sha(p) != h: print('changed site file', f); bad += 1
extra = [os.path.relpath(os.path.join(d, f), site) for d, _, F in os.walk(site) for f in F if os.path.relpath(os.path.join(d, f), site).replace(os.sep, '/') not in man['site']]
if extra: print('files that do not belong in site/:', extra[:5]); bad += 1
sys.exit('%d faults' % bad) if bad else print('package whole: %d site files, %d assets' % (len(man['site']), sum(1 for a in man['assets'] if not (skip and a['group'] == 'recordings'))))
