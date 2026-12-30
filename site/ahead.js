/* The next minute at the place where a listener left a book, already spoken. A tablet may forget everything a page
   has kept as soon as it is closed, so that minute lies in the reader's own private store: the next visit speaks at
   once, and the voice has time to open behind it. One book at a time, four bits a sample, no words but the breaths' marks. */
import { side } from './kept.js';
const STEP = [7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66, 73, 80, 88, 97, 107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449, 494, 544, 598, 658, 724, 796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899, 15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794, 32767], TURN = [-1, -1, -1, -1, 2, 4, 6, 8];
const next = (s, c) => { const q = STEP[s.i]; let d = q >> 3; if (c & 4) d += q; if (c & 2) d += q >> 1; if (c & 1) d += q >> 2; s.p = Math.max(-32768, Math.min(32767, s.p + (c & 8 ? -d : d))); s.i = Math.max(0, Math.min(88, s.i + TURN[c & 7])); return s.p; };
export function press(y) { const out = new Uint8Array(y.length + 1 >> 1), s = { p: 0, i: 20 }; for (let n = 0; n < y.length; n++) { let q = STEP[s.i], d = y[n] - s.p, c = 0; if (d < 0) { c = 8; d = -d; } if (d >= q) { c |= 4; d -= q; } if (d >= q >> 1) { c |= 2; d -= q >> 1; } if (d >= q >> 2) c |= 1; next(s, c); out[n >> 1] |= n & 1 ? c << 4 : c; } return out; }
export function open(b, len) { const y = new Float32Array(len), s = { p: 0, i: 20 }; for (let n = 0; n < len; n++) y[n] = next(s, b[n >> 1] >> (n & 1 ? 4 : 0) & 15) / 32767; return y; }
const PIECE = 45000; let last = '', here = null, busy = false; const within = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('slow')), ms))]);
const text = b => { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); };
/* l: [[mark, sixteen-bit sound], ...] */
export async function put(b, lang, l) {
  const k = b + lang + l[0][0]; if (k === last || busy || typeof b !== 'number') return; busy = true;
  try { const c = await side('loi'); if (!c) return; const P = l.map(([k, y]) => [k, y.length, press(y)]), all = new Uint8Array(P.reduce((n, p) => n + p[2].length, 0)); let o = 0; for (const p of P) { all.set(p[2], o); o += p[2].length; } const t = Date.now(), n = Math.ceil(all.length / PIECE);
    for (let i = 0; i < n; i++) await c.doc('m-' + i).set({ t, j: text(all.subarray(i * PIECE, (i + 1) * PIECE)) }); await c.doc('dau').set({ t, b, l: lang, n, w: all.length, m: JSON.stringify(P.map(p => [p[0], p[1]])) }); last = k; } catch { /* the next visit opens the voice first */ } finally { busy = false; }
}
/* the minute left for this book, or nothing */
export async function get(b, lang) {
  try { here ||= within((async () => { const c = await side('loi'), h = c && await c.doc('dau').get(); return h?.exists ? { c, h: h.data() } : null; })(), 6000); const H = await here; if (!H || H.h.b !== b || H.h.l !== lang) return []; const { c, h } = H;
    return await (H.y ||= within((async () => { const D = await Promise.all([...Array(h.n)].map((_, i) => c.doc('m-' + i).get())), all = new Uint8Array(h.w); D.forEach((d, i) => { const v = d.exists && d.data(); if (v?.t !== h.t) throw new Error('torn'); all.set(Uint8Array.from(atob(v.j), x => x.charCodeAt(0)), i * PIECE); }); let o = 0; return JSON.parse(h.m).map(([k, n]) => { const z = n + 1 >> 1, y = open(all.subarray(o, o + z), n); o += z; return [k, y]; }); })(), 9000)); } catch { return []; }
}
