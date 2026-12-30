/* Where a reader draws breath. Sentences come in with their keys; breaths go out, each a stretch the voice
   can say in one go. Short sentences are said together, lines of verse run on where the sense runs on, and
   a long sentence is parted only where its own punctuation allows, or failing that before a joining word.
   Nothing is ever left out: the breaths put end to end are the sentences put end to end. */
const SHORT = { vi: /(?:^|[\s(\[“"])(?:tr|v\.\s?v|tp|ts|gs|pgs|ths|st|mr|mrs|dr|vol|ch|q|t|xb|nxb|[A-Z])\.$/i, en: /(?:^|[\s(\[“"])(?:mr|mrs|ms|messrs|dr|st|prof|vol|ch|pp?|cf|viz|no|fig|i\.\s?e|e\.\s?g|[A-Z])\.$/i };
const JOIN = { vi: /\s(?=(?:và|mà|nhưng|thì|để|vì|nên|hay|hoặc|rằng|khi|nếu|như|với|cho|của|là|trong|từ)\s)/g, en: /\s(?=(?:and|but|or|nor|which|who|whom|that|because|when|where|while|if|as|for|so|than|with|by|from|of|to|in)\s)/gi };
/* figures are short to write and long to say, and a voice given too much to say at once begins to repeat itself */
const W = t => t.length + 5 * (t.match(/\d/g) || []).length;
const MOST = { vi: 138, en: 235 }, REST = { vi: 90, en: 130 }, GAP = { 3: .32, 2: .18, 1: .10, 0: .06, '-1': 0 };
export const level = (t, l) => { const e = t.replace(/[”’"')\]»\s]+$/, ''); return /[.?!…]$/.test(e) ? SHORT[l].test(e) ? 0 : 3 : /[;:]$/.test(e) ? 2 : /[,—–]$/.test(e) ? 1 : 0; };
/* a clause is as small as punctuation makes it; one without any is parted before a joining word, else at a space */
function clauses(t, l) {
  const o = []; let a = 0; for (const m of t.matchAll(/[;:,—–]["”’)\]]*\s+|[.?!…]+["”’)\]]*\s+|\s*\n\s*/g)) { const z = m.index + m[0].length; if (/\p{L}|\d/u.test(t.slice(a, z)) && /\S/.test(t.slice(z))) { o.push(t.slice(a, z)); a = z; } } o.push(t.slice(a));
  return o.flatMap(s => { const r = []; while (W(s) > MOST[l]) { const mid = W(s) > MOST[l] * 2 ? MOST[l] * .8 : s.length / 2, near = re => { let b = 0; for (const m of s.matchAll(re)) { const i = m.index + 1; if (i > 24 && i < MOST[l] && s.length - i > 16 && (!b || Math.abs(i - mid) < Math.abs(b - mid))) b = i; } return b; }, k = near(JOIN[l]) || near(/\s/g) || MOST[l]; r.push([s.slice(0, k), -1]); s = s.slice(k); } r.push([s, level(s, l)]); return r; });
}
/* L: [{ k, t, p: a paragraph begins, h: a heading }] of one chapter -> [{ t, parts: [[key, where it starts]], gap, mid }] */
export function breaths(L, l, quick, slow = 1) {
  const TOP = Math.round(MOST[l] * Math.min(1, slow)), o = []; let u = null; const shut = (g, m) => { if (!u) return; u.gap = g; u.mid = m; o.push(u); u = null; };
  L.forEach((s, i) => {
    const last = !L[i + 1] || L[i + 1].p || L[i + 1].h || s.h, C = clauses(s.t.trim(), l);
    C.forEach(([t, v], j) => {
      const body = t.trim(); if (!body) return; const end = j === C.length - 1, most = quick && !o.length ? 90 : TOP, rest = quick && !o.length ? 30 : REST[l];
      if (u && W(u.t) + W(body) + 1 > most) { /* part where the pause is deepest, not simply where room ran out */ const q = u.cuts.filter(c => c[0] > u.t.length * .4).sort((a, b) => b[1] - a[1] || b[0] - a[0])[0], full = u; if (q && q[0] < full.t.length && q[1] > full.v) { const tail = full.t.slice(q[0]).trim(), at = full.t.length - tail.length; u = { ...full, t: full.t.slice(0, q[0]).trim(), parts: full.parts.filter(x => x[1] < at) }; shut(GAP[q[1]], q[1] < 3); const run = full.parts.filter(x => x[1] <= at).pop(); u = { t: tail, parts: [[run[0], 0], ...full.parts.filter(x => x[1] > at).map(x => [x[0], x[1] - at])], cuts: full.cuts.filter(c => c[0] > at).map(c => [c[0] - at, c[1]]), v: full.v }; if (W(u.t) + W(body) + 1 > most) shut(GAP[u.v], u.v < 3); } else shut(GAP[full.v], full.v < 3); }
      if (!u) u = { t: '', parts: [], cuts: [], v: 0 }; const at = u.t ? u.t.length + 1 : 0; u.t = u.t ? u.t + ' ' + body : body; if (!j) u.parts.push([s.k, at]); else if (!u.parts.length) u.parts.push([s.k, 0, 1]); u.v = v; u.cuts.push([u.t.length, v]);
      if (end && last) { const w = level(body, l); shut(s.h ? .80 : w === 3 ? .62 : w ? .42 : .36, !s.h && w < 3 && w > 0); } else if (v === 3 && u.t.length >= rest) shut(GAP[3], false);
    });
  });
  shut(.72, false);
  /* a few words left over from a long sentence go with what came before, or take some of it along */
  for (let i = 1; i < o.length; i++) { const a = o[i - 1], b = o[i]; if (!a.mid || b.t.length > 44) continue; if (W(a.t) + W(b.t) < TOP * 1.12) { b.parts.forEach(([k, at], j) => { if (j || a.parts[a.parts.length - 1][0] !== k) a.parts.push([k, a.t.length + 1 + at]); }); a.t += ' ' + b.t; a.gap = b.gap; a.mid = b.mid; o.splice(i--, 1); continue; }
    const c = a.cuts.filter(c => c[0] > a.t.length * .35 && c[0] < a.t.length * .8).sort((x, y) => y[1] - x[1] || y[0] - x[0])[0]; if (!c) continue; const tail = a.t.slice(c[0]).trim(), at = a.t.length - tail.length, run = a.parts.filter(x => x[1] <= at).pop(), more = a.parts.filter(x => x[1] > at).map(x => [x[0], x[1] - at]), d = tail.length + 1, first = more.length ? more[more.length - 1][0] : run[0]; b.parts = [[run[0], 0], ...more, ...b.parts.filter((x, j) => j || x[0] !== first).map(x => [x[0], x[1] + d])]; b.t = tail + ' ' + b.t; a.parts = a.parts.filter(x => x[1] < at); a.t = a.t.slice(0, c[0]).trim(); a.gap = GAP[c[1]]; }
  return o.map(({ t, parts, gap, mid }) => ({ t, parts, gap, mid }));
}
