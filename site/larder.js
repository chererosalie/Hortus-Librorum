/* What a visit has brought to this device stays here: pictures of the rooms, the door, the books. The next visit
   reads them from the device. Each file is known by the print of its contents (do.json), so a changed file is
   fetched anew; when there is too much, what has not been used for longest makes room. */
const ROOM = 180e6; let base = null, prints = null;
const open = () => base ||= new Promise(ok => { try { const q = indexedDB.open('phongdoc-do', 1); q.onupgradeneeded = () => { q.result.createObjectStore('f'); q.result.createObjectStore('m'); }; q.onsuccess = () => ok(q.result); q.onerror = q.onblocked = () => ok(null); } catch { ok(null); } setTimeout(() => ok(null), 3000); });
const print = async url => { if (url.startsWith('/_blob/')) return '1'; prints ||= fetch('do.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : {}).catch(() => ({})); return (await prints)[url]; };
const one = (s, f) => new Promise(ok => { try { const q = f(s); q.onsuccess = () => ok(q.result); q.onerror = () => ok(null); } catch { ok(null); } });
export async function kept(url) {
  const v = await print(url), d = v && await open(); if (!d) return null;
  try { const x = await one(d.transaction('m').objectStore('m'), s => s.get(url)); if (!x || x.v !== v) return null; const b = await one(d.transaction('f').objectStore('f'), s => s.get(url)); if (!b || b.byteLength !== x.n) return null; if (Date.now() - x.t > 864e5) d.transaction('m', 'readwrite').objectStore('m').put({ ...x, t: Date.now() }, url); return b; } catch { return null; }
}
export async function keep(url, b) {
  const v = await print(url), d = v && b.byteLength > 6000 && await open(); if (!d) return;
  try {
    const t = d.transaction(['f', 'm'], 'readwrite'), f = t.objectStore('f'), m = t.objectStore('m'); f.put(b, url); m.put({ v, n: b.byteLength, t: Date.now() }, url);
    const ks = await one(m, s => s.getAllKeys()), xs = await one(m, s => s.getAll()); if (!ks || !xs) return; let sum = xs.reduce((n, x) => n + x.n, 0); if (sum > ROOM) for (const [k, x] of ks.map((k, i) => [k, xs[i]]).sort((a, b) => a[1].t - b[1].t)) { if (sum < ROOM * .85) break; if (k === url) continue; f.delete(k); m.delete(k); sum -= x.n; }
  } catch { /* the device keeps nothing: the file comes over the net each time */ }
}
export async function drop(url) { const d = await open(); try { const t = d.transaction(['f', 'm'], 'readwrite'); t.objectStore('f').delete(url); t.objectStore('m').delete(url); } catch { /* nothing kept */ } }
