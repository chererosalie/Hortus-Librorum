import { kept } from './kept.js';
import { loosen } from './tight.js';
import * as larder from './larder.js';
const SORT = u => u.endsWith('.webp') ? 'image/webp' : u.endsWith('.png') ? 'image/png' : 'image/jpeg';
/* Small shared helpers: elements, easing, hints, and saved state.
   State lives in this browser at once, and in the page's private store when signed in,
   so progress follows the reader to another device. */
export const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
export const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const ease = t => t * t * t * (t * (t * 6 - 15) + 10);
export const soft = t => 1 - Math.pow(1 - t, 3);
export const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

let hintT; export function hint(t, ms = 5200) { const h = $('#hint'); clearTimeout(hintT); if (!t) return h.classList.remove('on'); h.textContent = t; h.classList.add('on'); hintT = setTimeout(() => h.classList.remove('on'), ms); }

/* the reader's own settings. Some tablets forget everything a page has kept as soon as it is closed, so these lie in the reader's private store too */
const SET = new Set(['fs2', 'paper', 'remarks', 'rate', 'voice-vi', 'voice-en', 'vol', 'gio', 'ink', 'full', 'nghe', 'zoomtip', 'inktip', 'looktip', 'gapday']), tuners = []; export const onTuned = f => { tuners.push(f); };
const KEY = 'pd2.'; const mem = {};
const local = k => { try { return JSON.parse(localStorage.getItem(KEY + k)); } catch { return null; } };
export const store = {
  get(k, d) { if (!(k in mem)) mem[k] = local(k); return mem[k] ?? d; },
  set(k, v, sync = true) { mem[k] = v; try { localStorage.setItem(KEY + k, JSON.stringify(v)); } catch { /* private window */ } if (SET.has(k)) { mem.tuned = Date.now(); try { localStorage.setItem(KEY + 'tuned', mem.tuned); } catch { /* private window */ } tune.touch(); } if (sync) { mem.t = Date.now(); try { localStorage.setItem(KEY + 't', mem.t); } catch { /* private window */ } shelf.touch(); } },
};
/* where each book stands, the days of reading: joined with what another device saved. Read marks are united, the rest follows the newer copy */
const SYNC = ['at', 'bins', 'talk', 'talks', 'lib', 'asked', 'days', 'gapsach', 'gap']; let changed = () => {};
function union(v, m) {
  const o = { ...m }, newer = (v.t || 0) > (m.t || 0), a = { ...(m.bins || {}) }, L = { ...(m.lib || {}) }, Y = { ...(m.days || {}) }; for (const k in v.bins || {}) a[k] = (a[k] || 0) | v.bins[k]; for (const k in v.days || {}) Y[k] = Math.max(Y[k] || 0, v.days[k]);
  for (const n in v.lib || {}) { const x = L[n], y = v.lib[n]; if (!x) { L[n] = y; continue; } const b = { ...x.b }; for (const c in y.b) b[c] = (b[c] || 0) | y.b[c]; const w = (y.t || 0) > (x.t || 0) ? y : x; L[n] = { ...w, b, ...(x.p || y.p ? { p: Math.max(x.p || 0, y.p || 0) } : {}) }; }
  if (newer) for (const k of ['at', 'talk', 'talks', 'asked', 'gapsach']) if (v[k]) o[k] = v[k]; const G = { ...(m.gap || {}) }; for (const k in v.gap || {}) if (!G[k] || v.gap[k][1] > G[k][1]) G[k] = v.gap[k]; return { ...o, bins: a, lib: L, days: Y, ...(Object.keys(G).length ? { gap: G } : {}), t: Math.max(v.t || 0, m.t || 0) };
}
const shelf = kept('ke', { read: () => Object.fromEntries([...SYNC.map(k => [k, store.get(k, null)]).filter(x => x[1] !== null), ['t', store.get('t', 0)]]), join: union, take: j => { for (const k of SYNC) if (j[k] !== undefined && JSON.stringify(j[k]) !== JSON.stringify(store.get(k, null))) store.set(k, j[k], false); store.set('t', j.t, false); changed(); },
  old: async c => { const s = await c.doc('shelf').get(); if (!s.exists) return null; const v = s.data(), o = { t: v.t || 0 }; for (const k of SYNC) try { const x = JSON.parse(v[k]); if (x !== null) o[k] = x; } catch { /* not there */ } return o; } });
const tune = kept('caidat', { read: () => ({ t: store.get('tuned', 0), v: Object.fromEntries([...SET].map(k => [k, store.get(k, null)]).filter(x => x[1] !== null)) }), join: (v, m) => { const [a, b] = (v.t || 0) >= (m.t || 0) ? [m, v] : [v, m]; return { t: b.t || 0, v: { ...a.v, ...b.v } }; },
  take: j => { for (const k of SET) if (j.v[k] !== undefined) { mem[k] = j.v[k]; try { localStorage.setItem(KEY + k, JSON.stringify(j.v[k])); } catch { /* private window */ } } mem.tuned = j.t; try { localStorage.setItem(KEY + 'tuned', j.t); } catch { /* private window */ } for (const f of tuners) f(); } });
export function connect(onChange) { changed = onChange; shelf.sync(); tune.sync(); }

/* Larger files travel packed. */
/* binary travels as text: plain base64, or '~length~' and two signs for every thirteen bits */
const ABC = [...Array(94)].map((_, i) => i + 33).filter(c => ![34, 92, 60].includes(c)), NO = new Uint8Array(128); ABC.forEach((c, i) => { NO[c] = i; });
export function un91(at, from, to, out, o, end) { let a = 0, n = 0; for (let i = from; i < to; i += 2) { a = (a << 13) | (NO[at(i)] * 91 + NO[at(i + 1)]); n += 13; while (n >= 8) { n -= 8; if (o < end) out[o++] = a >>> n; } a &= 255; } return o; }
export const raw = s => { if (s[0] !== '~') return Uint8Array.from(atob(s), c => c.charCodeAt(0)); const k = s.indexOf('~', 1), out = new Uint8Array(+s.slice(1, k)); un91(i => s.charCodeAt(i), k + 1, s.length, out, 0, out.length); return out; };
const ungz = s => new Response(new Blob([raw(s)]).stream().pipeThrough(new DecompressionStream('gzip')));
/* Every file goes through here: two retries, a time limit, and an error that names the file. */
export async function grab(url, as = 'json', ms = 45000) {
  const heavy = as === 'blob' || as === 'arrayBuffer', shape = b => as === 'blob' ? new Blob([b], { type: SORT(url) }) : b; if (heavy) { const b = await larder.kept(url); if (b) return shape(b); }
  for (let n = 0; ; n++) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
    try { const r = await fetch(url, { signal: c.signal }); if (!r.ok) throw new Error('mã ' + r.status); if (heavy) { const b = await r.arrayBuffer(); larder.keep(url, b.slice(0)); return shape(b); } const o = await r[as](); return as === 'json' && o?.gz ? JSON.parse(await (await ungz(o.gz)).text()) : o; }
    catch (e) { if (n > 1) throw new Error(url + ': ' + (c.signal.aborted ? 'quá thời gian' : e.message)); await new Promise(k => setTimeout(k, 500 + 900 * n)); }
    finally { clearTimeout(t); }
  }
}
/* Pictures arrive as blobs, so the 3D view may use them wherever the page is hosted. */
export async function picture(url, max = 0) {
  const u = URL.createObjectURL(url instanceof Blob ? url : await grab(url, 'blob')), i = new Image(); i.src = u;
  try { await new Promise((ok, no) => { i.onload = ok; i.onerror = () => { if (typeof url === 'string') larder.drop(url); no(new Error(url + ': ảnh hỏng')); }; }); } finally { setTimeout(() => URL.revokeObjectURL(u), 1000); }
  if (!max || Math.max(i.width, i.height) <= max) return i;
  const c = document.createElement('canvas'), k = max / Math.max(i.width, i.height); c.width = Math.round(i.width * k); c.height = Math.round(i.height * k); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); return c;
}
/* A whole viewpoint arrives as one file; get(name) hands back a blob of one of its pictures. */
export async function pack(url, onPart, size = 5e6) {
  for (let n = 0; ; n++) {
    const c = new AbortController(); let t = setTimeout(() => c.abort(), 30000);
    try {
      const own = n ? null : await larder.kept(url), r = own ? { ok: true, arrayBuffer: () => own } : await fetch(url, { signal: c.signal }); if (!r.ok) throw new Error('mã ' + r.status); const parts = []; let got = 0;
      if (r.body?.getReader) for (const rd = r.body.getReader(); ;) { const { done, value } = await rd.read(); if (done) break; clearTimeout(t); t = setTimeout(() => c.abort(), 30000); parts.push(value); got += value.length; onPart?.(Math.min(.96, got / size)); } else parts.push(await r.arrayBuffer());
      /* the pictures lie bare, one after another, behind a short list of what is where: a picture file whose own chunk starts at byte 41 */
      const all = new Blob(parts), h = new DataView(await all.slice(33, 45).arrayBuffer()), end = 41 + h.getUint32(0), body = 45 + h.getUint32(8); if (all.size < end) throw new Error('thiếu'); const o = JSON.parse(await all.slice(45, body).text());
      if (!own) all.arrayBuffer().then(b => larder.keep(url, b)); const bits = new Uint8Array(await all.slice(body, end).arrayBuffer()); return { ...o, get(f) { const [a, n] = o.files[f], b = bits.subarray(a, a + n); return new Blob([b], { type: b[0] === 82 ? 'image/webp' : b[0] === 137 ? 'image/png' : 'image/jpeg' }); } };
    } catch (e) { if (n > 1) throw new Error(url + ': ' + (c.signal.aborted ? 'quá thời gian' : e.message)); await new Promise(k => setTimeout(k, 500 + 900 * n)); } finally { clearTimeout(t); }
  }
}
/* The bare contents of a picture file whose own chunk starts at byte 41. */
export async function bare(url, ms = 90000) { const a = new Uint8Array(await grab(url, 'arrayBuffer', ms)), n = new DataView(a.buffer).getUint32(33); if (a.length < 41 + n) throw new Error(url + ': thiếu'); return a.subarray(41, 41 + n); }
/* Texts travel pressed tighter than gzip. */
export const words = b => JSON.parse(new TextDecoder().decode(loosen(b)));
/* Binary data travels bare and gzipped; base64 inside JSON still works. */
export async function bytes(names) {
  const p = await Promise.all(names.map(async n => { if (n.endsWith('.png')) return new Uint8Array(await new Response(new Blob([await bare(n)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); const x = await grab(n); if (x.gb) return new Uint8Array(await (await ungz(x.gb)).arrayBuffer()); return raw(x[0]); })), out = new Uint8Array(p.reduce((n, s) => n + s.length, 0)); let o = 0;
  for (const s of p) { out.set(s, o); o += s.length; } return out.buffer;
}
/* A small drawer on this device for large things: the owner's books and finished translations. */
let dbp = null; const box = () => dbp ||= new Promise((ok, no) => { const r = indexedDB.open('phongdoc', 1); r.onupgradeneeded = () => { r.result.createObjectStore('own'); r.result.createObjectStore('tr'); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const tx = async (s, mode, f) => { const d = await box(); return new Promise((ok, no) => { const t = d.transaction(s, mode), q = f(t.objectStore(s)); t.oncomplete = () => ok(q?.result); t.onabort = t.onerror = () => no(t.error || q?.error || new Error('drawer')); }); };
export const drawer = { get: (s, k) => tx(s, 'readonly', o => o.get(k)), put: (s, k, v) => tx(s, 'readwrite', o => o.put(v, k)), del: (s, k) => tx(s, 'readwrite', o => o.delete(k)), keys: s => tx(s, 'readonly', o => o.getAllKeys()), range: (s, a, b) => tx(s, 'readonly', o => o.getAll(IDBKeyRange.bound(a, b))) };
