import { handing } from './lexicon.js';
import * as again from './again.js';
import { $, $$, el, grab, store, calm, hint } from './base.js';
import { byNo, readable, loadBook } from './library.js';
import * as N from './notes.js';
import * as reader from './reader.js';
import { handCover } from './shelves.js';
/* The reading journal: one page for each book, written beforehand from its full text, and at its end
   one sheet that belongs to the reader alone. Nothing here ever writes on that sheet but the reader. */
const box = $('#jr'), page = $('#jrs'), left = $('#jrl'); let all = null, n = 0, from = null, go = () => {}, making = null; let seeMark = () => {}; export const wire = (f, v) => { go = f; seeMark = v; };
/* a book from the reader's own collection has no picture file: its cover is drawn, as on the shelf */
export const jacket = (i, k) => { i.alt = ''; if (!byNo[k].k) { i.src = `cov/${k}.webp`; return; } i.style.visibility = 'hidden'; handCover(k, null).then(c => { const s = document.createElement('canvas'); s.width = 480; s.height = Math.round(480 * c.height / c.width); s.getContext('2d').drawImage(c, 0, 0, s.width, s.height); i.src = s.toDataURL('image/jpeg', .88); i.style.visibility = ''; c.width = c.height = 1; }).catch(() => {}); };
const entries = async () => all ||= await grab('nk.json').catch(e => { all = null; throw e; }); export const model = async k => (await entries())[k];
const ref = t => el('span', 'ref', t.replace(/(Quyển|Chương|Hồi|Phần|đoạn|chương) (?=[IVXLC\d])/g, '$1\u00a0')), line = (tag, cls, t, r) => { const e = el(tag, cls, t); if (r) e.append(' ', ref(r)); return e; };
const section = (id, h, ...kids) => { const s = el('section'); s.id = 'jr-' + id; s.append(el('h3', '', h), ...kids.filter(Boolean)); return s; };
const idea = ([h, t, r]) => { const d = el('div', 'idea'); d.append(el('h4', '', h), line('p', '', t, r)); return d; };

/* ---------- the reader's own sheet ---------- */
const draft = k => 'nkme' + k; let timer = 0, open1 = null;
export const mine = j => j?.me?.t || '';
async function sheet(k, j) {
  const s = section('me', 'Suy ngẫm của bạn'), t = el('textarea'), say = el('p', 'say'); s.className = 'mine'; t.placeholder = 'Điều gì trong cuốn này sẽ ở lại với bạn?'; t.setAttribute('aria-label', 'Suy ngẫm của bạn'); t.spellcheck = false;
  /* a line typed just before the page was closed is still in the quick store */
  const d = store.get(draft(k)); if (d && d.u > (j.me?.u || 0) && d.t !== mine(j)) { j.me = { t: d.t, u: d.u, h: j.me?.h }; N.keep(k); } t.value = mine(j); say.textContent = j.me?.u && t.value ? `Đã lưu ${when(j.me.u)}` : ''; say.setAttribute('role', 'status');
  const fit = () => { const y = page.scrollTop; t.style.height = 'auto'; t.style.height = Math.max(228, Math.ceil(t.scrollHeight / 38) * 38) + 'px'; page.scrollTop = y; };
  const write = async () => { clearTimeout(timer); timer = 0; if (t.value === mine(j)) return; const u = Date.now(); keepOld(j); j.me = { ...j.me, t: t.value, u }; const ok = await N.keep(k); say.className = ok ? 'say' : 'say bad'; say.textContent = ok ? `Đã lưu ${when(u)}` : 'Máy này chưa lưu được. Đừng đóng trang, hãy chép lại đoạn này ra chỗ khác.'; };
  t.oninput = () => { fit(); store.set(draft(k), { t: t.value, u: Date.now() }, false); say.textContent = 'Đang lưu'; clearTimeout(timer); timer = setTimeout(write, 600); }; t.onblur = write; t.onfocus = () => { setTimeout(() => t.scrollIntoView({ block: 'nearest' }), 350); }; open1 = { write, fit }; s.append(t, say);
  return s;
}
/* ---------- the sentences the reader marked, word for word, kept apart from those chosen for the page ---------- */
const INKS = { y: 'Ý chính', b: 'Câu đẹp', r: 'Cãi lại', g: 'Áp dụng' }, FEW = 12;
async function marked(k) {
  const l = N.marks(k), s = section('ink', 'Những câu bạn đã tô'); if (!l.length) { if (!readable(k)) return null; s.append(el('p', 'ctx', 'Câu nào bạn tô khi đọc sẽ tự vào đây, đúng nguyên văn.')); return s; }
  const list = el('div', 'inks'), used = Object.keys(INKS).filter(c => l.some(h => h.k === c)); let only = '', full = l.length <= FEW + 3, b = null;
  const place = h => { const c = b?.[h.l || b.base]?.[h.c]; return k === 1 ? `Chương ${h.c + 1}` : c ? [c[1], c[0]].filter(Boolean).join(', ') : ''; };
  const fill = () => { const v = l.filter(h => !only || h.k === only), q = full ? v : v.slice(0, FEW); list.replaceChildren(...q.map(h => { const e = el('button', 'inkq'), t = el('span', 'q'), m = el('mark', h.k, h.t); if (h.l) m.lang = h.l; t.append(m); e.append(t, el('span', 'ref', [INKS[h.k] || 'Đã tô', place(h)].filter(Boolean).join('. '))); if (h.n) e.append(el('span', 'own', h.n)); e.onclick = async () => { await shut(); seeMark(k, h); }; return e; })); if (q.length < v.length) { const a = el('button', 'more', `Xem cả ${v.length} câu`); a.onclick = () => { full = true; fill(); }; list.append(a); } };
  s.append(el('p', 'lead', l.length > 1 ? `${l.length} câu, theo thứ tự trong sách. Chạm vào một câu để mở lại trang ấy.` : 'Chạm vào câu để mở lại trang ấy.')); if (used.length > 1 && l.length > 5) { const f = el('div', 'inkf'); f.append(...['', ...used].map(c => { const x = el('button', '', c ? INKS[c] : 'Tất cả'); x.setAttribute('aria-pressed', c === only); x.onclick = () => { only = c; [...f.children].forEach(y => y.setAttribute('aria-pressed', y === x)); fill(); }; return x; })); s.append(f); }
  fill(); s.append(list); if (k !== 1) (reader.B?.n === k ? Promise.resolve(reader.B) : loadBook(k)).then(x => { b = x; fill(); }).catch(() => {}); return s;
}
/* before a large part is wiped away, the earlier wording is set aside in the record */
function keepOld(j) { const o = j.me; if (!o?.t || o.t.length < 60) return; const h = o.h || [], last = h[h.length - 1]; if (!last || Date.now() - last.u > 36e5 || o.t.length > last.t.length + 200) j.me = { ...o, h: [...h, { t: o.t, u: o.u }].slice(-6) }; }
const when = u => { const d = new Date(u), t = d.toLocaleTimeString('vi', { hour: '2-digit', minute: '2-digit' }); return d.toDateString() === new Date().toDateString() ? `lúc ${t}` : `ngày ${d.getDate()} tháng ${d.getMonth() + 1} năm ${d.getFullYear()}`; };

/* ---------- one book ---------- */
const HEADS = e => ['Tóm tắt', 'Thông điệp trung tâm', e.ih, 'Bài học đáng nhớ suốt đời', 'Những câu trích hay nhất', 'Câu hỏi để chiêm nghiệm', 'Tự kiểm tra'];
function written(e, k) {
  const H = HEADS(e), o = [], hide = e.spoil && !store.get('nkend', {})[k], ps = l => [].concat(l || []).filter(Boolean).map(t => el('p', '', t)), ctx = [].concat(e.ctx || []).map(t => el('p', 'ctx', t));
  let cover = null; if (hide) { cover = el('button', 'veiled'); cover.append(el('b', '', 'Các phần còn lại kể cả đoạn kết'), el('span', '', 'Chạm để mở khi bạn đã sẵn lòng biết trước.')); cover.onclick = () => { store.set('nkend', { ...store.get('nkend', {}), [k]: 1 }, false); const y = page.scrollTop; show(k).then(() => { page.scrollTop = y; }); }; }
  o.push(section('sum', H[0], ...(hide ? [cover] : ps(e.sum)), ...ctx)); if (e.msg) o.push(section('msg', H[1], el('p', 'msg', e.msg))); if (hide) return o;
  if (e.ideas?.length) o.push(section('idea', H[2], ...e.ideas.map(idea))); if (e.diff?.length) o.push(section('diff', e.dh || 'Chỗ còn nhiều cách hiểu', ...e.diff.map(idea)));
  if (e.les?.length) { const u = el('ul', 'les'); u.append(...e.les.map(x => line('li', '', x[0], x[1]))); o.push(section('les', H[3], u)); }
  if (e.q?.length) o.push(section('q', H[4], ...e.q.map(x => { const f = el('figure'), b = el('blockquote', '', x[0]), c = el('figcaption'); b.lang = e.ql || 'en'; f.append(b); if (x[3]) { const z = el('p', 'zh', x[3]); z.lang = 'zh-Hant'; f.append(z, el('p', 'hv', x[4] || '')); } if (x[1]) c.append(ref(x[1])); c.append(el('span', 'no', x[2] || '')); f.append(c); return f; })));
  if (e.ask?.length) { const u = el('ol', 'ask'); u.append(...e.ask.map(t => el('li', '', t))); o.push(section('ask', H[5], u)); }
  if (e.chk?.length) o.push(section('chk', H[6], el('p', 'lead', 'Hãy tự trả lời trong đầu, rồi chạm vào câu hỏi để đối chiếu với sách.'), ...e.chk.map(x => { const d = el('details'), s = el('summary', '', x[0]); d.append(s, line('p', '', x[1], x[2])); return d; }))); if (e.auto) o.push(el('p', 'auto', 'Mục này được soạn tự động từ bản sách của bạn. Các câu trích đã được đối chiếu với văn bản.')); return o;
}
async function show(k) {
  n = k; const m = byNo[k], j = await N.note(k), e = await entries().then(a => a[k] || j.en, () => j.en); if (n !== k) return;
  left.textContent = inBook() ? 'Về trang sách' : 'Tất cả nhật ký'; left.hidden = false; const art = el('article', 'sheet'), side = el('aside'), img = new Image(), t = el('div'), toc = el('div', 'toc'), main = el('div', 'main'); jacket(img, k); const vn = e?.vn ?? (m.v !== m.t ? m.v : ''); t.append(el('h2', '', m.t)); if (vn) t.append(el('p', 'vn', vn)); t.append(el('p', 'au', e?.a || m.a)); if (e?.ed) t.append(el('p', '', e.ed));
  if (readable(k) && !(reader.B?.n === k && !$('#reader').hidden)) { const b = el('button', 'read', 'Đọc cuốn này'); b.onclick = async () => { await shut(); go(k); }; t.append(b); }
  { let text = ''; const b = handing(el('button', 'copyone', 'Chép ghi chép của tôi'), () => text); b.hidden = true; t.append(b); const again = () => copyOf(k).then(x => { text = x; b.hidden = !x; }).catch(() => {}); again(); main.addEventListener('focusout', () => setTimeout(again, 900)); } if (e) main.append(...written(e, k)); else main.append(await unwritten(k)); if (e?.auto && !e.v && readable(k)) main.append(await unwritten(k, true)); const ink = await marked(k); if (ink) main.append(ink); main.append(await sheet(k, j)); $$2(main, 'section').forEach(s => { const a = el('button', '', s.querySelector('h3').textContent); a.onclick = () => s.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' }); toc.append(a); }); side.append(img, t, toc); art.append(side, main); page.replaceChildren(art); page.scrollTop = 0; open1.fit();
}
const inBook = () => !$('#reader').hidden && !!reader.B; const $$2 = (e, s) => [...e.querySelectorAll(s)];
/* a book the reader brought: its page is written when they ask, from the whole text */
async function unwritten(k, again) {
  const s = section('new', 'Nhật ký của cuốn này'); if (!readable(k)) { s.append(el('p', '', 'Trang này được viết khi phòng đọc có toàn văn cuốn sách, để không phải viết theo trí nhớ. Bạn vẫn có thể ghi suy ngẫm của mình ở dưới.')); return s; }
  if (again) { s.id = 'jr-again'; s.firstChild.textContent = 'Viết lại trang này'; }
  const p = el('p', '', again ? 'Trang này viết theo cách cũ. Claude có thể đọc lại sách và viết lại tự nhiên hơn. Suy ngẫm và những câu bạn đã tô được giữ nguyên. Sách dài mất vài phút và dùng hạn mức Claude của bạn.' : 'Claude sẽ đọc hết bản sách của bạn rồi viết tóm tắt, tư tưởng chính, bài học, câu trích và câu hỏi. Sách dài mất vài phút và dùng hạn mức Claude của bạn.'), b = el('button', 'ink', again ? 'Viết lại' : 'Soạn nhật ký'), say = el('p', 'say'); say.setAttribute('role', 'status'); s.append(p, b, say); if (!N.can()) { b.disabled = true; say.textContent = 'Mở phòng đọc trong Claude khi đã đăng nhập để dùng phần này.'; }
  const watch = w => { b.disabled = true; b.textContent = 'Đang soạn'; say.textContent = w.at; w.tell = t => { say.textContent = t; }; w.done.then(() => { if (n === k && !box.hidden) show(k); else hint(`Nhật ký của “${byNo[k].t}” đã soạn xong.`); }, e => { b.disabled = false; b.textContent = 'Soạn tiếp'; say.className = 'say bad'; say.textContent = e.told || 'Chưa soạn xong. Phần đã đọc được giữ lại, bấm để làm tiếp.'; }); };
  if (making?.k === k) watch(making); b.onclick = async () => { if (making) { say.textContent = 'Claude đang soạn cho một cuốn khác. Xong cuốn ấy sẽ tới cuốn này.'; return; } say.className = 'say'; const w = making = { k, at: 'Đang mở sách' }; w.done = (async () => { try { const { compose } = await import('./scribe.js'); await compose(k, t => { w.at = t; w.tell?.(t); }, again); } finally { making = null; } })(); watch(w); }; return s;
}

/* ---------- the reader's own words and marks as plain text, theirs to keep anywhere ---------- */
async function copyOf(k) {
  const j = await N.note(k), me = mine(j).trim(), l = N.marks(k); if (!me && !l.length) return ''; const m = byNo[k]; let b = null; if (l.length && k !== 1) b = reader.B?.n === k ? reader.B : await loadBook(k).catch(() => null);
  const at = h => { const c = b?.[h.l || b.base]?.[h.c]; return c ? [c[1], c[0]].filter(Boolean).join(', ') : `Phần ${h.c + 1}`; };
  return [[m.t, m.v && m.v !== m.t ? m.v : '', m.a].filter(Boolean).join('\n'), me && `Suy ngẫm của tôi\n${me}`, l.length && `Những câu đã tô\n\n${l.map(h => `“${h.t.trim()}”\n${[INKS[h.k], at(h)].filter(Boolean).join('. ')}${h.n ? `\nGhi chú: ${h.n}` : ''}`).join('\n\n')}`].filter(Boolean).join('\n\n');
}
/* ---------- all of them ---------- */
async function index() {
  n = 0; left.hidden = true; const w = el('div', 'all'); w.append(el('h2', '', 'Nhật ký đọc'), el('p', '', 'Mỗi cuốn sách để lại một trang đủ ngắn để đọc trong một lần ngồi, và đủ sâu để nhiều năm sau vẫn đáng mở lại.')); let a = {}; try { a = await entries(); } catch { w.append(el('p', 'say bad', 'Chưa tải được nhật ký soạn sẵn. Kiểm tra mạng rồi mở lại.')); }
  const lib = store.get('lib', {}), have = new Set(Object.keys(a).map(Number).filter(k => byNo[k])); for (const k of await N.written()) if (byNo[k]) have.add(k); const read = k => lib[k]?.b && Object.keys(lib[k].b).length ? lib[k].t || 1 : 0, l = [...have].sort((x, y) => read(y) - read(x) || x - y), g = el('div', 'grid');
  for (const k of l) { const b = el('button'), i = new Image(), d = el('span'), j = await N.note(k); i.loading = 'lazy'; jacket(i, k); d.append(el('b', '', byNo[k].t), el('small', '', a[k]?.vn || byNo[k].a)); const me = mine(j).trim(); if (me) d.append(el('i', '', me.length > 90 ? me.slice(0, 88).trim() + '…' : me)); b.append(i, d); b.onclick = () => show(k); g.append(b); } if (n) return; w.append(g); { const own = await N.written(), got = {}; if (own.length) { const b = handing(el('button', 'copyall', 'Chép tất cả ghi chép của tôi'), () => `Nhật ký đọc của tôi, ${when(Date.now()).replace(/^lúc.*/, () => { const d = new Date(); return `ngày ${d.getDate()} tháng ${d.getMonth() + 1} năm ${d.getFullYear()}`; })}\n\n${l.map(k => got[k]).filter(Boolean).join('\n\n\n')}`); b.hidden = true; g.before(b); (async () => { for (const k of own) { if (n || box.hidden) return; got[k] = byNo[k] ? await copyOf(k).catch(() => '') : ''; } b.hidden = !Object.values(got).some(Boolean); })(); } } const back = await again.today().catch(() => []); if (n || box.hidden) return; const r = returned(back); if (r) g.before(r); again.met(back); $('#jrb').classList.remove('due'); page.replaceChildren(w); page.scrollTop = 0;
}
/* what the reader kept some time ago and meets again today */
function returned(l) {
  const s = el('section', 'again'), open = f => async () => { await shut(); f(); }; s.append(el('h3', '', 'Gặp lại')); if (!l.length) { const x = again.soonest(); if (!x) return null; s.append(el('p', 'lead', `${x.kind === 'cau' ? `Câu bạn tô ${again.day(x.d)} trong “${byNo[x.n].t}”` : x.kind === 'tu' ? `Từ “${x.x.w}” bạn tra ${again.day(x.d)}` : `Bài học từ “${byNo[x.n].t}”`} sẽ trở lại đây ${again.day(again.dueOf(x))}.`)); return s; }
  const d = el('div', 'back'); for (const x of l) { const b = el('button', x.kind), T = byNo[x.n].t; if (x.kind === 'cau') { const q = el('span', 'q'), m = el('mark', x.h.k, x.t); if (x.l) m.lang = x.l; q.append(m); b.append(q, el('small', '', `${T}, bạn tô ${again.day(x.d)}`)); if (x.h.n) b.append(el('i', '', x.h.n)); b.onclick = open(() => seeMark(x.n, x.h)); }
    else if (x.kind === 'tu') { const a = x.x.at[0], w = el('b', '', x.x.w); w.lang = x.x.l; b.append(w, el('span', '', x.x.m?.join('; ') || x.x.s.split('\n')[0])); if (a.q) { const q = el('em', '', a.q); q.lang = a.l; b.append(q); } b.append(el('small', '', `${T}, bạn tra ${again.day(x.d)}`)); b.onclick = open(() => seeMark(x.n, { id: '', c: a.c, p: a.p, f: a.f, l: a.l, a: a.a, b: a.b, t: a.t })); }
    else { b.append(el('span', 'q', x.t), el('small', '', [`Bài học từ ${T}`, x.ref].filter(Boolean).join(', '))); b.onclick = () => show(x.n); } d.append(b); } s.append(d); return s;
}
export async function open(k = 0) { if (inBook()) k = reader.B.n; if (!box.hidden) return; from = document.activeElement; if (!$('#reader').hidden) { reader.pause(); reader.panels(); reader.pick(null); reader.setHold(true); } box.hidden = false; page.replaceChildren(el('p', 'opening', 'Đang mở nhật ký')); void box.offsetWidth; box.classList.add('in'); document.body.classList.add('noting'); try { await (k ? show(k) : index()); } catch (e) { console.error(e); page.replaceChildren(el('p', 'opening', 'Chưa mở được nhật ký. Hãy thử lại.')); } }
export async function shut() { if (box.hidden) return false; if (timer) await open1?.write(); document.activeElement?.blur?.(); box.classList.remove('in'); document.body.classList.remove('noting'); reader.setHold(false); await new Promise(r => setTimeout(r, calm ? 0 : 320)); box.hidden = true; page.replaceChildren(); from?.focus?.({ preventScroll: true }); return true; }
/* opened from a page being read, the journal is that book's alone: the way back is the page, not the shelf of journals */
left.onclick = async () => { if (inBook()) return shut(); if (timer) await open1?.write(); index(); }; $('#jrx').onclick = shut;
const flush = () => { if (timer) open1?.write(); }; document.addEventListener('visibilitychange', () => document.hidden && flush()); addEventListener('pagehide', flush);
addEventListener('keydown', e => { if (e.key !== 'Escape' || box.hidden) return; e.preventDefault(); e.stopImmediatePropagation(); shut(); }, true);
/* the on-screen keyboard must not cover the line being written */
visualViewport?.addEventListener('resize', () => { box.style.setProperty('--kb', Math.max(0, innerHeight - visualViewport.height - visualViewport.offsetTop) + 'px'); });
