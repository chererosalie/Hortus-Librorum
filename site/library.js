import { grab, drawer, store, pack, words } from './base.js';
import { chapters } from './plates.js';
/* The 150 books in the owner's order. A book can be read when its text ships with the room
   or when the owner has added a file of their own for it. */
export let groups = [], byNo = {}; export const own = new Set();
let told; export const listed = new Promise(r => told = r);
export async function loadList() {
  groups = await grab('lib150.json'); byNo = {}; groups.forEach((g, gi) => g.b.forEach((b, i) => byNo[b.n] = Object.assign(b, { gi, i })));
  try { (await drawer.keys('own')).forEach(k => own.add(+k)); } catch { /* no drawer in a private window */ } told();
}
export const readable = n => own.has(n) || !!byNo[n]?.r;
/* for the owner's own files, whose paragraphs are often lost: none longer than a screen or two */
const count = s => s.split(/\s+/).length;
export function tidy(ch) { return ch.map(([t, g, ps, cmt, part]) => { const at = [], long = p => { if (count(p) < 260) return [p]; const o = []; let a = '', n = 0; for (const x of p.match(p.includes('\n') ? /[^\n]*\n?/g : /[\s\S]*?[.?!…:;][”’"')\]]*(?:\s+|$)|[\s\S]+$/g) || [p]) { if (!x) continue; const w = count(x); if (n > 90 && n + w > 170) { o.push(a.trim()); a = ''; n = 0; } a += x; n += w; } if (a.trim()) { if (n < 25 && o.length) o[o.length - 1] += ' ' + a.trim(); else o.push(a.trim()); } return o; }; const out = ps.flatMap((p, i) => { const o = long(p); o.forEach(() => at.push(i)); return o; }), c = [t, g, out]; if (cmt) c[3] = at.flatMap((i, k) => cmt.includes(i) ? [k] : []); if (part) c[4] = part; return c; }); }
/* the owner's record of a book: one file for each language they have */
export const editions = o => o?.eds || (o?.lang ? { [o.lang]: { ch: o.ch, file: o.file } } : {});
/* which languages a book can be read in, as far as is known without opening it */
export const known = (n, ls) => store.set('eds', { ...store.get('eds', {}), [n]: [...new Set(ls)].join() }, false);
/* which of them are page pictures, and whether the one that opens first is */
export const pictures = (n, ls) => { const o = { ...store.get('pics', {}) }; if (ls.length) o[n] = ls.join(); else delete o[n]; store.set('pics', o, false); };
export const pictured = n => { const p = store.get('pics', {})[n]?.split(',') || [], t = tongues(n); return p.includes(t.includes('vi') ? 'vi' : t[0]); };
export const tongues = n => (store.get('eds', {})[n] || (own.has(n) ? '' : n === 1 ? 'vi,en' : byNo[n]?.r ? native(n) : '')).split(',').filter(Boolean);
/* long chapters are stored in parts, "Book I · 1", "Book I · 2"; the reader sees one chapter under its own name.
   The parts stay where they are, so every page read, note and mark keeps its place. c[4]: which part this is */
/* typewriter quotes become the printer's, sign for sign, so that no place in the text moves */
const round = p => /["'`]/.test(p) ? p.replace(/"/g, (_, i) => !i || /[\s(\[{—–\-‘“/]/.test(p[i - 1]) ? '“' : '”').replace(/['`]/g, (c, i) => (!i || /[\s(\[{—–“/]/.test(p[i - 1])) && !/^['`](?:tis|twas|twere|twill|twould|em|til|d|ll|s|t|cause|bout|neath|gainst|\d)\b/i.test(p.slice(i, i + 9)) ? '‘' : '’') : p;
const PART = / · (\d+)$/; export function whole(b) { for (const l of ['vi', 'en']) for (const c of b[l] || []) if (Array.isArray(c[2])) { c[2] = c[2].map(p => typeof p === 'string' ? round(p) : p); if (typeof c[0] === 'string') c[0] = round(c[0]); } for (const l of ['vi', 'en', 'zh']) { let stem = null, k = 0; for (const c of b[l] || []) { if (!Array.isArray(c[2])) continue; const m = String(c[0]).match(PART); if (!m) { stem = null; continue; } const t = c[0].slice(0, m.index); if (+m[1] === 1) { stem = t; k = 1; } else if (stem === t && +m[1] === k + 1) k++; else { stem = null; continue; } c[0] = t; c[3] ||= []; c[4] = k; } } return b; }
/* the text of the Tao Te Ching that came from Drive before is laid aside; a file the reader added stays */
async function laid(o) { const { vi, ...rest } = editions(o); if (!vi || !vi.v && vi.file !== byNo[1].t + '.pdf') return o; if (Object.keys(rest).length) { const q = { ...o, eds: rest }; await drawer.put('own', 1, q); return q; } await drawer.del('own', 1); own.delete(1); known(1, ['vi', 'en']); return null; }
/* -> { n, t, s, a, by, src, mine, base, vi|en|zh: [[title, group, [paragraph], [which of them are the translator's remarks]]] } */
/* the texts travel several to a file, each packed on its own: which file holds which book */
const PACK = { 1:10,2:9,3:9,4:10,6:9,7:8,9:1,10:2,11:10,12:0,13:10,14:10,16:7,24:10,26:8,29:9,41:10,42:10,51:10,52:7,71:10,76:10,77:8,89:7,93:4,94:1,95:4,96:3,98:7,99:10,149:6,2001:10,2002:9,2003:10,2004:10,2020:5,2021:6,2022:0,2023:7,2024:9,2025:7,2026:8,2040:8,2041:1,2042:1,2043:8,2044:10,2045:9,2046:9,2047:8,2048:10,2049:10,2051:9,2060:7,2061:5,2062:9,2063:9,2064:9,2065:9,2066:10,2067:10,2080:9,2081:6,2082:0,2083:2,2084:7,2085:9,2086:3,2087:5,2088:8,2089:8,2090:7,2091:9,2092:10,2094:4,2110:8,2111:6,2112:8,2113:4,2114:6,2115:9,2116:6,2130:5,2131:3,2132:4 };
/* files from 100 up lie in the page's own store, outside its size limit */
const FAR = { 2160:103,2161:107,2162:106,2163:106,2164:107,2166:105,2167:104,2168:106,2169:107,2170:101,2171:105,2180:101,2182:103,2184:105,2185:106,2188:106,2189:102,2190:103,2201:104,2202:106,2203:106,2204:106,2205:104,2206:105,2207:106,2208:101,2209:106,2210:100,2211:107,2212:105,2213:105,2220:106,2221:100,2222:104,2223:106,2224:106,2225:103,2227:106,2228:106,2229:104,2231:107,2232:105,2233:104,2234:103,2235:106,2240:105,2242:106,2243:101,2244:101,2245:101,2246:100,2247:102,2248:104,2250:104,2251:103,2253:101,2260:105,2262:103,2263:105,2264:100,2266:100,2267:103,2268:105,2269:104,2270:102,2271:101,2272:102,2273:103,2280:104,2281:102,2282:102,2284:105,2285:105,2287:107,2288:107,2289:106,2291:106,2292:105,2293:103,2294:106,2295:103,2296:106,2297:106,2298:105,2299:102,2310:106,2311:106,2312:102,2313:103,2314:104,2315:106,2316:102,2322:105,2324:107,2325:107,2326:100,2329:106,2330:107 }, STORE = 'bb0c8d37d1446c65bd95e6224096dd47 4e4695b6ea48c321f4117bbe4e419b9a e68279e774ba85fd49e7a717e6f58942 d5e28644b7a7d6cad6984fee00f3e371 1f62eb9bef4d32b3a0e198657da6ae17 893be628438f78b191c82ccde3a8ed21 34b568ea899b0a4f0321f86ce8784083 2ca7bd33cb6d4178eb6af689ce226824'.split(' ');
const where = k => k < 100 ? `b/p${k}.png` : '/_blob/' + STORE[k - 100]; let hand = null;
async function text(n) {
  const k = PACK[n] ?? FAR[n]; if (k === undefined) return grab(`b/${n}.json`, 'json', 90000); if (hand?.k !== k) hand = { k, p: pack(where(k)) }; const me = hand;
  try { const P = await me.p; return words(new Uint8Array(await P.get(String(n)).arrayBuffer())); } catch (e) { if (hand === me) hand = null; throw e; }
}
export const native = n => byNo[n]?.l === 'vi' ? 'vi' : 'en';
export async function loadBook(n) {
  const m = byNo[n], o0 = own.has(n) ? await drawer.get('own', n).catch(() => null) : null;
  const ship = async () => { const b = await text(n); b.base = b.en ? 'en' : 'vi'; return whole(b); };
  const o = n === 1 && o0 ? await laid(o0) : o0; if (o) { const eds = editions(o), ls = Object.keys(eds), b = m.r ? await ship().catch(() => ({})) : {}; Object.assign(b, { n, t: m.t, s: m.v || m.t, a: m.a, mine: true, loose: true, own: ls, base: eds.vi || b.vi ? 'vi' : b.base || ls[0] }); for (const l of ls) if (eds[l].scan) { (b.scan ||= {})[l] = eds[l].scan; b[l] = chapters(eds[l].scan.pages); } else b[l] = tidy(eds[l].ch); pictures(n, Object.keys(b.scan || {})); known(n, [...ls, ...['vi', 'en'].filter(l => b[l])]); return b; }
  return ship();   /* set exactly as its edition prints it */
}
