import { $, el, calm, store, hint } from './base.js';
import { byNo, readable } from './library.js';
import { plan, placeOf, ROOM } from './shelves.js';
import { leatherOf } from './spines.js';
import { status } from './drive.js';
/* The card index of the house: any book, and the very shelf it stands on. */
const box = $('#find'), q = $('#findq'), list = $('#findl'), note = $('#findn'); let go = {}, opener = null, rows = null, timer = 0, only = false; const can = n => status(n)[0] === 'now', count = l => l.reduce((n, b) => n + can(b.n), 0);
export const wire = o => { go = o; };
const plain = s => (s || '').toLowerCase().replace(/đ/g, 'd').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const SHELF = ['Kệ trên', 'Kệ giữa', 'Kệ dưới'];
export const spot = n => { const p = placeOf(n); if (!p) return null; const b = plan.bays[p.bay]; return { room: ROOM[p.r], bay: b, no: b.no, shelf: SHELF[2 - p.row], j: p.j + 1, sub: b.rows[p.row].t }; };
export const where = n => { const s = spot(n), e = $('#book .no'); e.textContent = s ? `${s.room}, tủ ${s.no}, ${s.shelf.toLowerCase()}${n <= 150 ? `, cuốn số ${n}` : ''}` : n <= 150 ? `Cuốn số ${n}` : ''; };
const all = () => rows ||= Object.values(byNo).filter(b => placeOf(b.n)).map(b => { const s = spot(b.n); return { b, s, t: ` ${plain(b.t)} `, v: ` ${plain(b.v)} `, a: ` ${plain(b.a)} `, g: ` ${plain(s.sub)} ${plain(s.bay.t)} ` }; });
export const again = () => { rows = null; };
function score(r, ws, whole) { let k = 0; for (const w of ws) { const f = (s, a, b) => s.includes(' ' + w) ? a : w.length > 2 && s.includes(w) ? b : 0, m = Math.max(f(r.t, 5, 2), f(r.v, 5, 2), f(r.a, 4, 1.5), f(r.g, 2, 0)); if (!m) return 0; k += m; } if (r.t.startsWith(' ' + whole) || r.v.startsWith(' ' + whole)) k += 4; return k + (r.b.star || 0) * .2; }
function row({ b, s }) {
  const e = el('div', 'fr'), i = el('i'); i.style.background = leatherOf(b); const t = el('span', 't'); t.append(el('b', '', b.t), el('small', '', [b.v && plain(b.v) !== plain(b.t) ? b.v : '', b.a].filter(Boolean).join(', '))); if (b.star) { const st = el('em', '', '★'.repeat(b.star)); st.setAttribute('aria-label', b.star + ' sao'); t.firstChild.append(' ', st); } { const [k, s] = status(b.n); t.append(el('small', 'av ' + k, s)); }
  const w = el('button', 'w'), o = go.out?.(b.n); w.append(el('b', '', o ? o.room : s.room), el('small', '', o ? `Đang đọc, để trên ${o.on}` : `Tủ ${s.no}, ${s.shelf.toLowerCase()}`)); w.setAttribute('aria-label', o ? `Đi tới cuốn ${b.t} đang đọc dở` : `Đi tới kệ của cuốn ${b.t}`); w.onclick = () => { shut(); go.lead(b.n); }; e.append(i, t, w); return e;
}
function subjects() {
  note.textContent = `${all().length} cuốn đang ở trên kệ, ${count(all().map(r => r.b))} cuốn mở được ngay. Gõ tên sách, hoặc chọn một chủ đề để đi tới tủ của nó.`; const in_ = new Map(); for (const r of all()) if (can(r.b.n)) in_.set(r.s.bay, (in_.get(r.s.bay) || 0) + 1); const d = document.createDocumentFragment();
  for (const r of Object.keys(ROOM)) { const bs = plan.bays.filter(b => b.r === r); if (!bs.length) continue; const s = el('section', 'fg'); s.append(el('h3', '', ROOM[r])); const g = el('div', 'fs'); for (const b of bs) { const k = el('button'); k.append(el('b', '', b.t), el('small', '', `Tủ ${b.no}, mở được ${in_.get(b) || 0} trên ${b.n} cuốn`)); k.onclick = () => { shut(); go.shelves(r, b.no - 1); }; g.append(k); } s.append(g); d.append(s); }
  const l = el('button', 'plain', 'Mở mục lục tinh tuyển'); l.onclick = () => { shut(); go.list(); }; d.append(l); list.replaceChildren(d);
}
function paint() {
  const w = plain(q.value); chips.hidden = !w; if (!w) return subjects(); const ws = w.split(' '), hit0 = all().map(r => [score(r, ws, w), r]).filter(x => x[0]).sort((a, b) => b[0] - a[0] || a[1].b.t.localeCompare(b[1].b.t, 'vi')), hit = only ? hit0.filter(x => can(x[1].b.n)) : hit0; { const k = hit0.filter(x => can(x[1].b.n)).length; chips.children[0].textContent = `Tất cả ${hit0.length}`; chips.children[1].textContent = `Mở được ngay ${k}`; [...chips.children].forEach((c, i) => c.setAttribute('aria-pressed', !!i === only)); }
  note.textContent = hit.length ? `${hit.length} cuốn. Chạm vào vị trí để được dẫn tới kệ.` : hit0.length ? 'Chưa cuốn nào trong số này mở được ngay. Chọn Tất cả để xem hết.' : 'Không có cuốn nào khớp. Thử một từ ngắn hơn trong tên sách hoặc họ của tác giả.'; list.replaceChildren(...hit.slice(0, 60).map(x => row(x[1])));
}
const chips = el('div', 'chips'); for (const i of [0, 1]) { const c = el('button'); c.onclick = () => { only = !!i; paint(); $('#findb2').scrollTop = 0; }; chips.append(c); } chips.hidden = true; note.after(chips);
q.oninput = () => { clearTimeout(timer); timer = setTimeout(paint, 90); }; q.onkeydown = e => { if (e.key === 'Enter') { q.blur(); paint(); } };
export function open(t = '') { hint(''); opener = document.activeElement; q.value = t; box.hidden = false; paint(); void box.offsetWidth; box.classList.add('in'); $('#findb2').scrollTop = 0; if (matchMedia('(pointer:fine)').matches) q.focus({ preventScroll: true }); }
export function shut() { box.classList.remove('in'); q.blur(); setTimeout(() => { box.hidden = true; }, calm ? 0 : 380); opener?.focus?.({ preventScroll: true }); }
$('#findx').onclick = shut; addEventListener('keydown', e => { if (e.key === 'Escape' && !box.hidden) { e.stopImmediatePropagation(); shut(); } }, true);
