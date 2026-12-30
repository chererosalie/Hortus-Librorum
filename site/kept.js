/* Records that follow the reader from one device to another. Each is kept on the device first; its copy lies
   in the reader's own private store, in pieces small enough for it. A copy is never written blindly: what
   another device left there is joined with what is here, so that neither can wipe out the other. */
const PIECE = 60000; let opening = null; const all = [];
/* a list of its own, for what is heavy and seldom wanted */
export const side = async name => { const [db, user] = await Promise.all([window.claude?.use('db'), window.claude?.use('user')]), id = db && user && await user.id(); return id ? db.collection(`data/users/${id}/lists/${name}`) : null; };
export const cloud = () => opening ||= (async () => { if (!window.claude?.use) return null; const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]), id = db && user && await user.id(); return id ? db.collection('data/users/' + id) : null; })().catch(() => { opening = null; return null; });
/* read: what is here. take: puts the joined record here. join(far, here). old: an earlier form of the record, if there was one */
export function kept(name, { read, take, join, old }) {
  let due = 0, busy = false, again = false, wait = 0, seen = 0, met = false, cur = null, mend = false, torn = 0; const nm = i => i ? `${name}-${i}` : name, pc = (s, i) => `${name}-${s}${i}`;
  /* A long record lies in pieces, in one of two rows, a and b. A new copy is written into the row that is not being read,
     and only when all of it is there does the head point to it: a write cut short leaves the earlier copy whole. The
     head also remembers the copy before, in case two devices wrote into the same row at once. */
  const row = async (c, g) => { let s = ''; for (let i = 0; i < g.k; i++) { const q = await c.doc(pc(g.s, i)).get(), v = q.exists && q.data(); if (!v || v.t !== g.t) return null; s += v.j; } return s; };
  async function pull(c) {
    const h = await c.doc(nm(0)).get(); if (!h.exists) return old && !met ? old(c) : null; const d = h.data(); if (d.t === seen) return null; let s = d.j || '', g = null;
    if (d.s) { s = await row(c, g = { s: d.s, k: d.k, t: d.t }); if (s === null && d.p) { s = await row(c, g = d.p); mend = s !== null; } if (s === null) throw new Error('torn'); }
    else for (let i = 1; i < (d.k || 1); i++) { const q = await c.doc(nm(i)).get(), v = q.exists && q.data(); if (!v || v.t !== d.t) throw new Error('torn'); s += v.j; }   /* the earlier way of keeping pieces */
    let o; try { o = JSON.parse(s); } catch { throw new Error('torn'); } seen = d.t; cur = g; return o;
  }
  /* a copy that no device can read any more is given up after three tries: what this device holds takes its place */
  async function fetched(c) { try { const far = await pull(c); torn = 0; return far; } catch (e) { if (e.message !== 'torn' || ++torn < 3) throw e; torn = 0; mend = true; cur = null; return null; } }
  async function sync(write) {
    if (busy) { again ||= write; return; } busy = true;
    try {
      const c = await cloud(); if (!c) return; const was = JSON.stringify(await read()), far = await fetched(c); if (mend) { mend = false; write = true; } if (far) { const j = join(far, JSON.parse(was)); if (JSON.stringify(j) !== was) await take(j); if (!met && JSON.stringify(j) !== JSON.stringify(far)) write = true; } else if (!met && !seen) write = true; met = true;
      if (write) { const s = JSON.stringify(await read()), k = Math.max(1, Math.ceil(s.length / PIECE)), t = Date.now(); if (k === 1) { await c.doc(nm(0)).set({ j: s, k, t }); cur = null; } else { const g = { s: cur?.s === 'a' ? 'b' : 'a', k, t }; for (let i = 0; i < k; i++) await c.doc(pc(g.s, i)).set({ j: s.slice(i * PIECE, (i + 1) * PIECE), t }); await c.doc(nm(0)).set(cur ? { ...g, p: cur } : g); cur = g; } seen = t; } wait = 0;
    } catch { wait = Math.min(120000, (wait || 2000) * 2); if (write) again = true; } finally { busy = false; if (again) { again = false; touch(wait || 3000); } }
  }
  const touch = (ms = 3000) => { clearTimeout(due); due = setTimeout(() => { due = 0; sync(true); }, ms); };
  const me = { touch, sync: () => sync(false), flush() { if (due) { clearTimeout(due); due = 0; sync(true); } } }; all.push(me); return me;
}
document.addEventListener('visibilitychange', () => { for (const k of all) document.hidden ? k.flush() : k.sync(); }); addEventListener('pagehide', () => all.forEach(k => k.flush()));
