import { store } from './base.js';
import * as N from './notes.js';
/* The Tao Te Ching has changed its Vietnamese text. In the edition before this one the first chapter
   stood after 32 parts of foreword. The place, the pages read and the ink find their chapters again, once. */
const FORE = 32, inside = c => c >= FORE && c < FORE + 81;
const shift = (o = {}) => Object.fromEntries(Object.entries(o).filter(([c]) => inside(+c)).map(([c, m]) => [c - FORE, m])), both = (a, b) => { const o = { ...a }; for (const c in b) o[c] = (o[c] || 0) | b[c]; return o; };
export async function settle(B) {
  const lib = store.get('lib', {}), r = lib[1]; if (!r || r.tv) return; const { bl, bv, bx, ...q } = r, late = bv === 2;
  if (late && bl === 'vi') { q.b = both(shift(r.b), bx?.en); q.at = r.at && inside(r.at.c) ? { c: r.at.c - FORE, f: r.at.f } : { c: 0, f: 0 }; }
  else if (late) q.b = both(r.b, shift(bx?.vi)); else if (bl === 'vi') { q.b0 = r.b; q.b = {}; q.at = null; }
  const has = (c, t) => B.vi[c]?.[2].findIndex(p => p.includes(t)); let moved = 0;
  for (const h of N.marks(1)) { if (h.l !== 'vi' || has(h.c, h.t) >= 0 && has(h.c, h.t) !== undefined) continue; if (bl && inside(h.c)) h.c -= FORE; else if (h.c > 80 || bl) h.c = 0; const p = has(h.c, h.t); if (p >= 0) { h.p = p; h.a = B.vi[h.c][2][p].indexOf(h.t); h.b = h.a + h.t.length; } else h.l = 'cu'; h.u = Date.now(); moved++; }
  if (moved) await N.keep(1); store.set('lib', { ...store.get('lib', {}), 1: { ...q, l: 'vi', tv: 1 } });
}
