import { $, el, drawer, calm } from './base.js';
import { byNo } from './library.js';
import { kept } from './kept.js';
import * as reader from './reader.js';
/* The reader's own dictionary: every word looked up while reading goes in by itself, with its meaning, the
   sentence it stood in, and the way back to that page. */
let W = null, busy = null; const KEY = 'tudien', most = 6;
const all = () => W ? Promise.resolve(W) : busy ||= drawer.get('tr', KEY).catch(() => null).then(x => W = x || {});
const later = (a, b) => (a.u || 0) >= (b.u || 0) ? [b, a] : [a, b];
/* one word met on two devices: both places are kept */
const one = (a, b) => { if (!a || !b) return a || b; const [o, w] = later(a, b), seen = new Set(), at = [...(a.at || []), ...(b.at || [])].sort((x, y) => y.d - x.d).filter(x => !seen.has(x.d) && seen.add(x.d)).slice(0, most); return { ...o, ...w, s: w.s || o.s, at, d: Math.min(a.d, b.d), k: Math.max(a.k || 1, b.k || 1) }; };
const far = kept(KEY, { read: all, take: async j => { W = j; await drawer.put('tr', KEY, W).catch(() => {}); if (!box.hidden) fill(); }, join: (f, m) => { const o = { ...m }; for (const k in f) o[k] = one(f[k], m[k]); return o; } });
const keep = () => { drawer.put('tr', KEY, W).catch(() => {}); far.touch(); if (!box.hidden) fill(); };
export const words = () => all().then(() => Object.values(W).filter(x => !x.x));
export const connect = () => all().then(() => far.sync());
/* g: { t, at: { n, c, p, f, l, a, b, q } }. m: its senses. s: its sense in this very sentence. Gives back the word's key */
export async function add({ w, l, ip = '', pos = '', m = [], s = '', at }) {
  await all(); const id = l + ':' + w.toLowerCase(), o = W[id], d = Date.now(), old = o && !o.x ? o : null, same = old?.at?.find(x => x.n === at.n && x.c === at.c && x.p === at.p && x.a === at.a), here = { ...(same || {}), ...at, d: same?.d || d, ...(s ? { s } : {}) };
  W[id] = { id, w, l, ip: ip || old?.ip || '', pos: pos || old?.pos || '', m: m.length ? m : old?.m || [], s: s || old?.s || '', at: [here, ...(old?.at || []).filter(x => x !== same)].slice(0, most), d: old?.d || d, u: d, k: (old?.k || 0) + (same ? 0 : 1) }; keep(); return id;
}
export async function drop(id) { await all(); if (W[id]) { W[id] = { ...W[id], x: 1, u: Date.now() }; keep(); } }
export async function back(id) { await all(); if (W[id]) { const { x, ...r } = W[id]; W[id] = { ...r, u: Date.now() }; keep(); } }
export const has = id => !!W?.[id] && !W[id].x;

/* ---------- the book itself ---------- */
const box = document.body.insertBefore(el('section'), $('#own')); box.id = 'lx'; box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Từ điển của tôi');
const X = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17"/></svg>'; let sort = 'az', veil = false, ask = '', from = null, go = () => {}; export const wire = f => { go = f; };
const head = el('header'), shutB = el('button'), page = el('div', 'lxs'), book = el('article', 'lxb'), top = el('div', 'lxh'), idx = el('nav', 'lxi'), list = el('div', 'lxl'); shutB.innerHTML = X; shutB.setAttribute('aria-label', 'Đóng từ điển'); shutB.onclick = () => shut(); head.append(shutB); idx.setAttribute('aria-label', 'Tới chữ cái'); book.append(top, list); page.append(book); box.append(head, page, idx);
const title = el('h2', '', 'Từ điển của tôi'), count = el('p', 'n'), q = el('input'), tools = el('div', 't'), seg = el('div', 'o'), hide = el('button', 'v'), copy = el('button', 'v', 'Chép tất cả'); q.type = 'search'; q.placeholder = 'Tìm từ, nghĩa hoặc câu'; q.setAttribute('aria-label', 'Tìm trong từ điển'); q.autocomplete = 'off'; q.spellcheck = false; q.oninput = () => { ask = q.value.trim().toLowerCase(); fill(); };
for (const [k, t] of [['az', 'A đến Z'], ['new', 'Mới tra'], ['book', 'Theo sách']]) { const b = el('button', '', t); b.dataset.k = k; b.onclick = () => { sort = k; fill(); page.scrollTop = 0; }; seg.append(b); }
hide.onclick = () => { veil = !veil; fill(); }; tools.append(q, seg, hide, copy); top.append(title, count, tools);
const abc = new Intl.Collator('vi', { sensitivity: 'base' }), first = w => { const c = w.normalize('NFD').replace(/[\u0300-\u036f]/g, '')[0]?.toUpperCase() || '#'; return c === 'Đ' ? 'Đ' : /[A-Z]/.test(c) ? c : '#'; }, name = n => byNo[n]?.t || 'Sách đã rời kệ';
const day = d => { const x = new Date(d), n = new Date(), k = Math.round((new Date(n.toDateString()) - new Date(x.toDateString())) / 864e5); return k === 0 ? 'Hôm nay' : k === 1 ? 'Hôm qua' : `Ngày ${x.getDate()} tháng ${x.getMonth() + 1}${x.getFullYear() === n.getFullYear() ? '' : ` năm ${x.getFullYear()}`}`; };
/* the sentence, with the word itself set apart */
function quote(a) { const e = el('blockquote'); e.lang = a.l; const t = a.q || '', i = a.t ? t.toLowerCase().indexOf(a.t.toLowerCase()) : -1; if (i < 0) e.textContent = t; else e.append(t.slice(0, i), el('b', '', t.slice(i, i + a.t.length)), t.slice(i + a.t.length)); return e; }
function entry(x) {
  const e = el('div', 'e'), h = el('h4'), a = x.at?.[0]; h.append(el('b', '', x.w)); h.firstChild.lang = x.l; if (x.ip) h.append(el('span', '', `/${x.ip.split(',')[0].trim()}/`)); if (x.pos) h.append(el('i', '', x.pos)); e.append(h); const m = el('div', 'm'); if (x.m.length) m.append(el('p', '', x.m.join('; '))); const s = a?.s || x.s; if (s) { const [y, ...r] = s.split(/\n+/); const c = el('p', 's'); c.append(el('small', '', 'Trong câu này: '), el('b', '', y)); if (r.length) c.append(' ', r.join(' ')); m.append(c); }
  if (veil) { const b = el('button', 'veil', 'Nhớ lại rồi chạm để xem nghĩa'); b.onclick = () => b.replaceWith(m); e.append(b); } else e.append(m);
  for (const p of (x.at || []).slice(0, 1)) { if (p.q) e.append(quote(p)); } const f = el('div', 'f'); if (a && byNo[a.n]) { const b = el('button', 'src', name(a.n)); b.setAttribute('aria-label', `Mở lại trang này trong ${name(a.n)}`); b.onclick = async () => { await shut(); go(a.n, { id: '', c: a.c, p: a.p, f: a.f, l: a.l, a: a.a, b: a.b, t: a.t }); }; f.append(b); } if (x.k > 1) f.append(el('small', '', `đã tra ${x.k} lần`));
  const d = el('button', 'x', 'Bỏ từ này'); d.onclick = () => { const o = el('p', 'gone', `Đã bỏ “${x.w}”. `), r = el('button', '', 'Lấy lại'); r.onclick = () => back(x.id); o.append(r); W[x.id] = { ...x, x: 1, u: Date.now() }; drawer.put('tr', KEY, W).catch(() => {}); far.touch(); e.replaceChildren(o); }; f.append(d); e.append(f); return e;
}
function groups(l) {
  if (sort === 'az') { const g = {}; for (const x of [...l].sort((a, b) => abc.compare(a.w, b.w))) (g[first(x.w)] ||= []).push(x); return Object.entries(g).sort((a, b) => abc.compare(a[0], b[0])).map(([k, v]) => [k, v, 'big']); }
  if (sort === 'new') { const g = new Map(); for (const x of [...l].sort((a, b) => b.u - a.u)) { const k = day(x.u); g.has(k) ? g.get(k).push(x) : g.set(k, [x]); } return [...g].map(([k, v]) => [k, v, '']); }
  const g = new Map(); for (const x of [...l].sort((a, b) => abc.compare(a.w, b.w))) for (const n of new Set((x.at || []).map(a => a.n))) { const y = { ...x, at: [...x.at].sort((a, b) => (b.n === n) - (a.n === n)) }; g.has(n) ? g.get(n).push(y) : g.set(n, [y]); } return [...g].sort((a, b) => abc.compare(name(a[0]), name(b[0]))).map(([n, v]) => [name(n), v, '']);
}
function fill() {
  const live = Object.values(W || {}).filter(x => !x.x), l = live.filter(x => !ask || [x.w, ...x.m, x.s, ...(x.at || []).map(a => a.q)].some(t => t?.toLowerCase().includes(ask))), books = new Set(live.flatMap(x => (x.at || []).map(a => a.n))).size;
  count.textContent = live.length ? `${live.length} từ, ghi lại khi đọc ${books} cuốn sách.` : ''; tools.hidden = !live.length; hide.textContent = veil ? 'Hiện nghĩa' : 'Che nghĩa để ôn'; hide.setAttribute('aria-pressed', veil); [...seg.children].forEach(b => b.setAttribute('aria-pressed', b.dataset.k === sort)); list.replaceChildren(); idx.replaceChildren();
  if (!live.length) { const o = el('div', 'none'); o.append(el('p', '', 'Cuốn từ điển này còn trắng.'), el('p', '', 'Khi đọc, bạn nhấn giữ một từ rồi thả tay để tra. Từ ấy tự vào đây cùng nghĩa và câu văn chứa nó.')); list.append(o); return; } if (!l.length) { list.append(el('p', 'none', `Chưa có từ nào khớp với “${q.value.trim()}”.`)); return; }
  for (const [k, v, c] of groups(l)) { const s = el('section', c), h = el('h3', '', k), d = el('div', 'c'); d.append(...v.map(entry)); s.append(h, d); list.append(s); if (c) { const b = el('button', '', k); b.onclick = () => s.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' }); idx.append(b); } }
}
/* the whole dictionary as plain text, for the reader to keep elsewhere */
export const plain = () => Object.values(W || {}).filter(x => !x.x).sort((a, b) => abc.compare(a.w, b.w)).map(x => [`${x.w}${x.ip ? ` /${x.ip.split(',')[0].trim()}/` : ''}${x.pos ? ` (${x.pos})` : ''}: ${x.m.join('; ') || x.s.split('\n')[0]}`, ...(x.at || []).slice(0, 1).map(a => `  “${a.q}” (${name(a.n)})`)].join('\n')).join('\n\n');
export async function toClip(t) { try { await navigator.clipboard.writeText(t); return true; } catch { const a = el('textarea'); a.value = t; a.style.cssText = 'position:fixed;top:0;opacity:0'; document.body.append(a); a.select(); a.setSelectionRange(0, t.length); let ok = false; try { ok = document.execCommand('copy'); } catch { /* not allowed */ } a.remove(); return ok; } }
/* a button that hands the text over; where the browser will not copy by itself, the text is laid open to be taken by hand */
export function handing(b, text) { const was = b.textContent; let by = null; b.onclick = async () => { const t = text(); if (await toClip(t)) { by?.remove(); by = null; b.textContent = 'Đã chép, mở Ghi chú rồi dán'; } else { if (!by) { by = el('textarea', 'byhand'); by.readOnly = true; by.setAttribute('aria-label', 'Bản chữ để tự chép'); b.after(by); } by.value = t; by.focus(); by.setSelectionRange(0, t.length); b.textContent = 'Chọn Sao chép ở khung dưới'; } setTimeout(() => { b.textContent = was; }, 3500); }; return b; }
handing(copy, () => `Từ điển của tôi\n\n${plain()}`);
export async function open(id) {
  if (!box.hidden) return; from = document.activeElement; if (!$('#reader').hidden) { reader.pause(); reader.panels(); reader.pick(null); reader.setHold(true); } box.hidden = false; void box.offsetWidth; box.classList.add('in'); document.body.classList.add('noting'); await all(); ask = q.value = ''; if (id) sort = 'new'; fill(); page.scrollTop = 0; far.sync();
}
export async function shut() { if (box.hidden) return false; document.activeElement?.blur?.(); box.classList.remove('in'); document.body.classList.remove('noting'); reader.setHold(false); await new Promise(r => setTimeout(r, calm ? 0 : 320)); box.hidden = true; list.replaceChildren(); from?.focus?.({ preventScroll: true }); return true; }
addEventListener('keydown', e => { if (e.key !== 'Escape' || box.hidden) return; e.preventDefault(); e.stopImmediatePropagation(); shut(); }, true);
