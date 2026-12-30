/* What the reader once kept comes back by itself: a sentence they marked, a word they looked up, a lesson from
   a book they read. After a week, a month, a season, then each year. Three at most a day, never over a page,
   nothing to answer. It waits in the journal, and one sentence may stand at the front door. */
import { store } from './base.js';
import { byNo } from './library.js';
import * as N from './notes.js';
const DAY = 864e5, STEPS = [7, 30, 90, 365], MOST = 3, step = s => s < 4 ? STEPS[s] : 365 * (s - 2);
const now = () => window.__luc || Date.now(), key = (t = now()) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; }, dawn = t => new Date(new Date(t).toDateString()).getTime();
let words = async () => [], lessons = async () => null, all = []; export const wire = (w, l) => { words = w; lessons = l; };
/* when a thing is due: counted from the day it was kept, and never sooner after the last meeting than the steps allow */
const due = x => { const [s, u] = store.get('gap', {})[x.id] || [0, 0]; return dawn(Math.max(x.d + step(s) * DAY, s ? u + (step(s) - step(s - 1)) * DAY : 0)); };
export const day = t => { const d = new Date(t); return `ngày ${d.getDate()} tháng ${d.getMonth() + 1}${d.getFullYear() === new Date(now()).getFullYear() ? '' : ` năm ${d.getFullYear()}`}`; };
export async function gather() {
  const o = [], lib = store.get('lib', {});
  for (const n of await N.written()) { if (!byNo[n]) continue; await N.note(n); for (const h of N.marks(n)) { const t = h.t.trim().replace(/\s+/g, ' '); if (t.length > 15 && t.length < 420) o.push({ id: h.id, kind: 'cau', d: h.d, n, t, l: h.l, h }); } }
  for (const x of await words()) if ((x.m?.length || x.s) && byNo[x.at?.[0]?.n]) o.push({ id: 'w' + x.id, kind: 'tu', d: x.d, n: x.at[0].n, x });
  for (const k in lib) { const p = lib[k].p || 0; if (p < .25 || !byNo[k] || !lib[k].t) continue; const e = await lessons(+k).catch(() => null); if (!e?.les?.length || e.spoil && p < .995) continue; e.les.forEach((l, i) => o.push({ id: `b${k}.${i}`, kind: 'bai', d: lib[k].t, n: +k, t: l[0], ref: l[1] })); }
  all = o; const t = now(); store.set('cua', o.filter(x => x.kind === 'cau' && x.t.length <= 170).map(x => ({ id: x.id, t: x.t, l: x.l, d: x.d, ti: byNo[x.n].t, at: due(x) })).sort((a, b) => a.at - b.at).filter((x, i) => i < 14 && x.at < t + 45 * DAY), false); return o;
}
const saw = ids => { const g = { ...store.get('gap', {}) }, t = now(); let k = 0; for (const id of ids) { const [s, u] = g[id] || [0, 0]; if (u && key(u) === key(t)) continue; g[id] = [s + 1, t]; k = 1; } if (k) store.set('gap', g); };
/* what comes back today. Chosen once, so that it stays the same all day */
export async function today() {
  await gather(); const k = key(), at = id => all.find(x => x.id === id), g = store.get('gapday', {}), have = g.k === k ? g.ids.map(at).filter(Boolean) : []; if (g.k === k && g.full) return have;
  const l = all.filter(x => due(x) <= now() && !have.includes(x)).sort((a, b) => due(a) - due(b)), out = [...have]; for (const pass of [0, 1, 2]) for (const x of l) { if (out.length >= MOST) break; if (out.includes(x) || pass < 2 && out.some(y => y.n === x.n && (pass || y.kind === x.kind)) || !pass && out.some(y => y.kind === x.kind)) continue; out.push(x); }
  if (out.length > have.length) store.set('gapday', { k, ids: out.map(x => x.id), full: 1, seen: g.k === k && g.seen }, false); return out;
}
export const met = l => { if (!l.length) return; saw(l.map(x => x.id)); store.set('gapday', { ...store.get('gapday', {}), seen: 1 }, false); };
export const waiting = async () => { const l = await today(); return l.length && !store.get('gapday', {}).seen; };
export const soonest = () => all.length ? all.reduce((a, b) => due(b) < due(a) ? b : a) : null, dueOf = due;
/* at the front door, before anything has loaded: the sentence set aside for it on the last visit */
export function door() { const x = store.get('cua', []).find(x => x.at <= now()); if (!x) return null; const k = key(), g = store.get('gapday', {}); if (g.k !== k) store.set('gapday', { k, ids: [x.id] }, false); saw([x.id]); store.set('cua', store.get('cua', []).map(y => y === x ? { ...y, at: now() + 23 * DAY } : y), false); return { t: x.t, l: x.l, ti: x.ti, d: day(x.d) }; }
/* on the dark way between two rooms: every other time, one of the reader's own older sentences */
let odd = false; export function passing() { odd = !odd; const l = odd ? all.filter(x => x.kind === 'cau' && x.t.length <= 170 && x.d < now() - 7 * DAY) : []; if (!l.length) return null; const x = l[Math.floor(Math.random() * l.length)]; return [x.t, byNo[x.n].t, `bạn tô ${day(x.d)}`]; }
