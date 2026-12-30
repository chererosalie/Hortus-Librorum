import { $, $$, el, calm, hint } from './base.js';
import { openOwn } from './own.js';
import { groups, readable as here, own } from './library.js';
import { drivable, status } from './drive.js';
/* The ledger of all 150 books, in the owner's own order: two tiers, fifteen groups. */
const readable = n => here(n) || drivable(n);
const box = $('#cat'), body = $('#catb');
let take = null, filter = 'all', opener = null;
const link = (t, u) => { const a = el('a', '', t); a.href = u; a.target = '_blank'; a.rel = 'noopener'; return a; };
function paint() {
  body.textContent = ''; let g0 = 0;
  groups.forEach((g, gi) => {
    const list = g.b.filter(b => filter === 'all' || (filter === 'free' ? readable(b.n) : !readable(b.n))); if (g.tier !== g0) { g0 = g.tier; const h = el('header', 'tier'); h.id = 'tier' + g0; h.append(el('b', '', g0 === 1 ? 'Tầng I' : 'Tầng II'), el('span', '', g0 === 1 ? 'Tác phẩm tinh hoa cốt lõi' : 'Tác phẩm bổ trợ và ứng dụng')); body.append(h); }
    if (!list.length) return; const s = el('section', 'grp'); s.append(el('h3', '', g.g)); s.firstChild.prepend(el('i', '', gi + 1 + '. '));
    list.forEach(b => { const d = el('details', ''), m = el('summary'); m.append(el('span', 'n', b.n)); const t = el('span', 't'); t.append(el('b', '', b.t), el('small', '', b.a)); m.append(t, el('span', 'st av ' + status(b.n)[0], status(b.n)[1])); d.append(m); const p = el('div', 'x');
      if (b.v) p.append(el('p', '', 'Tên bản Việt thường gặp: ' + b.v)); if (b.note) p.append(el('p', '', b.note)); if (!readable(b.n)) p.append(el('p', '', b.s === 'P' ? 'Sách còn bản quyền nên chưa có sẵn. Bạn thêm file mình có, sách sẽ về đúng chỗ này.' : 'Bạn cũng có thể thêm file mình có.')); else if (b.r && !own.has(b.n)) p.append(el('p', '', 'Đọc nguyên văn bản tiếng Anh đã xuất bản.')); if (b.d) p.prepend(el('p', '', b.d));
      const l = el('p', 'ln'); { const ok = readable(b.n), k = el('button', 'gold', ok ? 'Lấy sách' : 'Thêm file'); k.onclick = () => ok ? (shut(), take?.(b.n)) : openOwn(b.n); l.append(k); } if (b.vl) l.append(link('Bản tiếng Việt (PDF)', b.vl)); if (b.e) l.append(link(b.s === 'O' ? 'Trang chính thức' : 'Bản tiếng Anh', b.e)); if (b.z) l.append(link('Nguyên tác chữ Hán', b.z)); if (b.s === 'P') l.append(link('Tìm mua', 'https://tiki.vn/search?q=' + encodeURIComponent(b.v || b.t + ' ' + b.a))); if (l.childNodes.length) p.append(l); d.append(p); s.append(d); });
    body.append(s);
  });
}
export function openCatalogue(fn) { take = fn; hint(''); opener = document.activeElement; paint(); box.hidden = false; void box.offsetWidth; box.classList.add('in'); $('#catx').focus({ preventScroll: true }); }
export { shut as shutCatalogue };
function shut() { box.classList.remove('in'); setTimeout(() => box.hidden = true, calm ? 0 : 450); opener?.focus?.({ preventScroll: true }); }
$('#catx').onclick = shut; addEventListener('keydown', e => { if (e.key === 'Escape' && !box.hidden) { e.stopImmediatePropagation(); shut(); } }, true);
$$('[data-f]').forEach(b => b.onclick = () => { filter = b.dataset.f; $$('[data-f]').forEach(x => x.setAttribute('aria-pressed', x === b)); paint(); body.scrollTop = 0; });
$$('[data-tier]').forEach(b => b.onclick = () => $('#tier' + b.dataset.tier)?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }));
