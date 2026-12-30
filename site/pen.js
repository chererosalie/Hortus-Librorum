import { $, $$, calm, el, store, onTuned } from './base.js';
/* The highlighter. Drag over words and they take the ink, snapping to whole words and following
   the text from line to line and page to page. An Apple Pencil writes at once; a finger or a mouse
   writes while the pen is taken up. The ink itself is kept in the journal. */
export const INKS = { y: 'Ý chính', b: 'Câu đẹp', r: 'Cãi lại', g: 'Áp dụng' };
const wet = $('#wet'), tray = $('#tray'), btn = $('#penb'); let up = false, ink = store.get('ink', 'y'), W = [], d = null;
onTuned(() => { if (!up) ink = store.get('ink', 'y'); }); export const held = () => up;
export function hold(v) { up = v; tray.hidden = !v; btn.setAttribute('aria-pressed', v); $('#stage').classList.toggle('pen', v); show(); }
const show = () => $$('#tray [data-pen]').forEach(b => b.setAttribute('aria-pressed', b.dataset.pen === ink));
$$('#tray [data-pen]').forEach(b => b.onclick = () => { ink = b.dataset.pen; if (ink !== 'x') store.set('ink', ink, false); show(); });
btn.onclick = () => { if (!up && ink === 'x') ink = 'y'; hold(!up); };

/* every word now in sight, with its place */
function words(stage) {
  const top = stage.classList.contains('gone') ? $('#under') : $('#over'), clip = top.querySelector('.clip').getBoundingClientRect(), r = document.createRange(), han = $('#reader').lang.startsWith('zh'), out = [];
  for (const p of top.querySelectorAll('p[data-p]')) {
    if (![...p.getClientRects()].some(q => q.right > clip.left && q.left < clip.right)) continue; let at = 0; const w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
    for (let n; n = w.nextNode();) { const re = han ? /\S/gu : /[^\s—–]+/g; for (let m; m = re.exec(n.data);) { r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length); const a = at + m.index, b = a + m[0].length, z = out[out.length - 1]; for (const q of r.getClientRects()) if (q.width && q.left >= clip.left - 4 && q.right <= clip.right + 4 && q.top >= clip.top - 4 && q.bottom <= clip.bottom + 14) { if (z && z.key === p.dataset.p && z.b === a && !han) { z.b = b; z.r.push(q); } else out.push({ key: p.dataset.p, a, b, r: [q] }); break; } } at += n.data.length; }
  }
  return out;
}
function near(x, y, max = 1e9) { let k = -1, best = max; W.forEach((w, i) => { for (const q of w.r) { const dx = Math.max(q.left - x, 0, x - q.right), dy = Math.max(q.top - y, 0, y - q.bottom), v = dx + dy * 4; if (v < best) { best = v; k = i; } } }); return k; }
export function start(e, stage) {
  if (!up && e.pointerType !== 'pen') return false; W = words(stage); const i = near(e.clientX, e.clientY, 26); if (i < 0) { W = []; return false; }
  d = { i, k: i, x: e.clientX, y: e.clientY, on: false, id: e.pointerId, s: e.target.closest?.('span[data-i]') }; return true;
}
/* a finger held on a word takes it up, to be looked at rather than inked */
export function take(e, stage) { W = words(stage); const i = near(e.clientX, e.clientY, 18); if (i < 0) { W = []; return false; } d = { i, k: i, x: e.clientX, y: e.clientY, on: true, id: e.pointerId, look: true }; draw(); return true; }
export const dry = () => { if (!d) wet.textContent = ''; };
export function move(e) { if (!d) return false; if (e.pointerId !== d.id) return true; if (!d.on) { if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) return true; d.on = true; } const k = near(e.clientX, e.clientY); if (k >= 0 && (k !== d.k || !wet.childElementCount)) { d.k = k; draw(); } return true; }
const span = () => W.slice(Math.min(d.i, d.k), Math.max(d.i, d.k) + 1);
/* wet ink: one stroke for each line touched */
function draw() {
  const L = []; for (const w of span()) for (const q of w.r) { const z = L[L.length - 1]; if (z && Math.abs(z.b - q.bottom) < 7 && q.left >= z.l - 2 && q.left - z.r < 60) { z.r = Math.max(z.r, q.right); z.t = Math.min(z.t, q.top); } else L.push({ l: q.left, r: q.right, t: q.top, b: q.bottom }); }
  wet.dataset.ink = d.look ? 'l' : ink; wet.classList.toggle('dem', $('#reader').classList.contains('dem')); while (wet.childElementCount > L.length) wet.lastChild.remove(); L.forEach((q, i) => { const e = wet.children[i] || wet.appendChild(el('i')); e.style.cssText = `left:${q.l - 3}px;top:${q.t}px;width:${q.r - q.l + 6}px;height:${q.b - q.t}px`; });
}
/* -> what was written over, or a plain tap */
export function end(e) {
  if (!d) return null; const t = d; if (e.pointerId !== t.id) return {}; const seg = []; if (t.on && e.type === 'pointerup') for (const w of span()) { const z = seg[seg.length - 1]; if (z && z.key === w.key) z.b = w.b; else seg.push({ key: w.key, a: w.a, b: w.b }); }
  const top = $('#stage').classList.contains('gone') ? $('#under') : $('#over'); seg.forEach(g => { g.t = top.querySelector(`p[data-p="${g.key}"]`).textContent.slice(g.a, g.b); }); const q = t.look && seg.length ? [...wet.children].map(x => x.getBoundingClientRect()) : null; d = null; W = []; if (q) return { look: seg, rect: { l: Math.min(...q.map(x => x.left)), r: Math.max(...q.map(x => x.right)), t: Math.min(...q.map(x => x.top)), b: Math.max(...q.map(x => x.bottom)) }, near: top.querySelector(`p[data-p="${seg[0].key}"]`).textContent.slice(Math.max(0, seg[0].a - 280), seg[0].b + 220) }; if (t.look) { wet.textContent = ''; return {}; } setTimeout(() => { wet.textContent = ''; }, calm ? 0 : 60); return seg.length ? { seg, ink } : { tap: !t.on && e.type === 'pointerup', s: t.s };
}

/* dry ink: the marks set into the words themselves */
export function lay(f, marks, lang) {
  const touched = new Set(); f.querySelectorAll('mark').forEach(m => { const o = m.parentNode; touched.add(o); m.replaceWith(...m.childNodes); }); touched.forEach(o => o.normalize());
  const flat = s => s.replace(/[“”]/g, '"').replace(/[‘’`]/g, "'");
  for (const h of marks) { if (h.x || h.l !== lang || h.p < 0) continue; const p = f.querySelector(`p[data-p="${h.c}.${h.p}"]`), all = flat(p?.textContent || ''), ht = flat(h.t); let a = h.a; if (all.slice(a, h.b) !== ht) { a = all.indexOf(ht); } if (a >= 0) { wrap(p, a, a + h.t.length, h); continue; }
    /* the edition may be set in other paragraphs than when the ink was laid: look through its chapter */
    for (const q of f.querySelectorAll(`p[data-p^="${h.c}."]`)) { const i = flat(q.textContent).indexOf(ht); if (i >= 0) { wrap(q, i, i + h.t.length, h); break; } } }
}
function wrap(p, a, b, h) {
  const w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT), todo = []; let at = 0; for (let n; n = w.nextNode();) { const l = n.data.length, x = Math.max(a, at) - at, y = Math.min(b, at + l) - at; if (y > x) todo.push([n, x, y]); at += l; if (at >= b) break; }
  for (const [n, x, y] of todo) { let t = n; if (y < t.data.length) t.splitText(y); if (x) t = t.splitText(x); const m = el('mark', h.k + (h.n ? ' noted' : '')); m.dataset.h = h.id; t.replaceWith(m); m.append(t); }
}
