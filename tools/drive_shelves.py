#!/usr/bin/env python3
"""Puts the reader's own Google Drive PDFs on the shelves of the room.

  python3 tools/drive_shelves.py <site dir> <books.json>

books.json is a list, one entry a PDF:
  {"id": "<Drive file id>", "title": "...", "author": "...", "lang": "vi" | "en" | ..., "bytes": 1234567,
   "pages": 320,                 (optional)
   "scan": true,                 (optional: the PDF is pictures of pages without a text layer)
   "bay": "Thiền và Phật học"}   (optional: the title of the bookcase it belongs in; see `--bays`)
  python3 tools/drive_shelves.py <site dir> --bays     lists the bookcases, their rooms and free places

Only the file id, title, author, language, size and page count go into the page. The PDF itself is never copied:
the page fetches it from the reader's own Drive, on their device, when they open the book. Files over 10 MB are
picked once from the device by the reader (the connector does not hand over files that large).
Run it on the site/ folder before publishing; running it again replaces the Drive books it added before."""
import sys, json, re, unicodedata
site = sys.argv[1].rstrip('/') + '/'; k = json.load(open(site + 'kho.json', encoding='utf-8')); ROW = 12
free = lambda bay: sum(ROW - len(r['b']) if r else ROW for r in bay['rows'])
if sys.argv[2] == '--bays':
    for b in k['bays']: print('%-8s %-45s free places: %d' % (b['r'], b['t'], free(b)))
    sys.exit()
src = json.load(open(sys.argv[2], encoding='utf-8'))
# take away what an earlier run added
old = {b['n'] for b in k['books'] if 1000 < b['n'] < 2000}; k['books'] = [b for b in k['books'] if b['n'] not in old]
for bay in k['bays']:
    for i, r in enumerate(bay['rows']):
        if r:
            r['b'] = [n for n in r['b'] if n not in old]
            if not r['b']: bay['rows'][i] = None
fold = lambda s: re.sub(r'[^a-z0-9]+', ' ', unicodedata.normalize('NFD', s.lower().replace('đ', 'd')).encode('ascii', 'ignore').decode()).strip()
bays = {fold(b['t']): b for b in k['bays']}; seen = set(); n = 1000; placed = 0
def put(bay, num):
    for i, r in enumerate(bay['rows']):
        if r is None: bay['rows'][i] = {'t': bay['t'], 'b': [num]}; return True
        if len(r['b']) < ROW: r['b'].append(num); return True
    return False
for e in src:
    fid = str(e.get('id', '')).strip(); title = str(e.get('title', '')).strip()
    if not re.fullmatch(r'[A-Za-z0-9_-]{20,}', fid) or not title or fid in seen: print('skipped:', title or fid); continue
    seen.add(fid); n += 1
    if n > 1999: print('only 999 Drive books fit; the rest is left out'); break
    mb = round(int(e.get('bytes') or 0) / 2**20, 1); l = e.get('lang') or 'vi'; d = {'id': fid, 'l': l, 'mb': mb}
    if mb > 10: d['big'] = 1
    if e.get('scan'): d['scan'] = 1
    if e.get('pages'): d['p'] = int(e['pages'])
    b = {'n': n, 't': title, 'a': str(e.get('author') or '').strip(), 'l': l, 'dr': [d]}
    if e.get('pages'): b['p'] = int(e['pages'])
    if len(title) > 46: b['sp'] = re.split(r'[:(\u2013\u2014-] ?', title)[0].strip()[:46] or title[:46]
    k['books'].append(b)
    want = bays.get(fold(str(e.get('bay') or ''))); order = ([want] if want else []) + sorted(k['bays'], key=lambda x: -free(x))
    if any(put(bay, n) for bay in order): placed += 1
    else: print('no place left on the shelves for:', title)
k['books'].sort(key=lambda b: b['n'])
json.dump(k, open(site + 'kho.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('Drive books on the shelves: %d of %d given' % (placed, len(src)))
