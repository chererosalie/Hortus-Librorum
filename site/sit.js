import { $, el, calm, clamp, ease, store, hint } from './base.js';
import { byNo } from './library.js';
import { kept } from './kept.js';
import * as ban from './ban.js';
import * as notes from './notes.js';
import * as hour from './hour.js';
/* A sitting: the reader takes a seat, lights the candle, pours the tea, and the book opens. While they read, the
   candle burns down, the tea goes and the light in the room leans towards evening. When the book is closed a card
   written by hand keeps the day. Nothing here ever comes between the reader and an open page. */
const HOURLY = 60, FRESH = 45 * 6e4; let A = null; export const wire = a => { A = a; };
let ses = null, since = 0; const mins = () => ses ? ses.min + (since ? (Date.now() - since) / 6e4 : 0) : 0, left = () => clamp(1 - mins() / HOURLY, 0, 1), cup = () => ses?.tea ? clamp(1 - mins() / 45, 0, 1) : 0;
export const due = () => !ses || !since && Date.now() - ses.last > FRESH;
export const opened = () => { document.body.classList.remove('sitting'); if (ses) { since ||= Date.now(); lean(); } }, closed = () => { if (!ses || !since) return 0; const m = (Date.now() - since) / 6e4; ses.min += m; since = 0; ses.last = Date.now(); lean(); return m; };
const lean = () => hour.sit(ses ? mins() : 0); setInterval(() => { if (since && !document.hidden) lean(); }, 20000);
if (location.hash === '#still') window.__sit = { age(m) { if (since) since -= m * 6e4; else if (ses) ses.min += m; lean(); }, get ses() { return ses; } };

/* ---------- what a finished book leaves behind: a flower of its own, and a small thing on the table of the room it was read in ---------- */
export const FLOWERS = ['mộc lan', 'trà mi', 'sen', 'mẫu đơn', 'hồng', 'sứ', 'dâm bụt', 'loa kèn', 'anh túc', 'thược dược', 'sao nhái', 'dành dành', 'phong quỳ', 'đào', 'cúc', 'thủy tiên'];
const HUE = [['trắng', 'hồng', 'tím'], ['đỏ', 'trắng', 'hồng'], ['hồng', 'trắng', 'vàng'], ['hồng', 'trắng', 'đỏ'], ['đỏ', 'vàng', 'trắng'], ['trắng', 'hồng', 'vàng'], ['đỏ', 'vàng', 'hồng'], ['trắng', 'cam', 'hồng'], ['đỏ', 'cam', 'trắng'], ['đỏ thẫm', 'cam', 'hồng'], ['hồng', 'trắng', 'tím'], ['trắng', 'kem', 'vàng nhạt'], ['tím', 'đỏ', 'trắng'], ['hồng', 'trắng', 'đỏ'], ['trắng', 'vàng', 'tím'], ['vàng', 'trắng', 'cam']];
/* sixteen kinds first, then the same kinds in other colours: no two books share a flower until forty-eight are read */
export const flowerName = i => `${FLOWERS[i % 16]} ${HUE[i % 16][Math.floor(i / 16) % 3]}`;
const ROUND = ['b', 'a', 'c', 'd'], seed = r => [...r].reduce((a, c) => a * 31 + c.charCodeAt(0) >>> 0, 7);
export function award(n, room, t = Date.now()) {
  const lib = store.get('lib', {}), o = lib[n] || {}; if (o.hoa !== undefined && o.vat) return null; const used = new Set(Object.values(lib).map(x => x.hoa).filter(x => x !== undefined)); let i = 0; while (used.has(i) && i < 47) i++;
  const here = Object.values(lib).filter(x => x.vat?.[0] === room), c = here.length, slot = ROUND[c % 4], L = Object.keys(ban.THINGS).filter(k => ban.THINGS[k][0] === slot), k = L[(seed(room) + Math.floor(c / 4)) % L.length]; A.jot(n, { hoa: o.hoa ?? i, vat: o.vat || [room, k, t] }); return { hoa: o.hoa ?? i, vat: k };
}
/* books finished before there were flowers get theirs too */
export function settleOld(done) { const lib = store.get('lib', {}); for (const n of Object.keys(lib).map(Number).filter(n => byNo[n] && lib[n].vat === undefined && done(n)).sort((a, b) => (lib[a].t || 0) - (lib[b].t || 0))) { const rm = Object.entries(lib[n].rm || {}).sort((a, b) => b[1] - a[1])[0]?.[0] || lib[n].st?.[0] || 'fire'; award(n, rm === 'cloister' ? 'loggia' : rm, lib[n].t || Date.now()); } }
const onTable = room => { const lib = store.get('lib', {}), o = {}; for (const n of Object.keys(lib).filter(n => lib[n].vat?.[0] === room && byNo[n]).sort((a, b) => lib[b].vat[2] - lib[a].vat[2])) { const k = lib[n].vat[1], s = ban.THINGS[k]?.[0]; if (s && !Object.keys(o).some(x => ban.THINGS[x][0] === s)) o[k] = +n; } return o; };

/* ---------- the table ---------- */
const box = $('#sit'), say = box.querySelector('.say'), ttl = box.querySelector('b'), seats = box.querySelector('.seats'), tag = $('#sitn'), card = $('#thiep'), stow = $('#thiepk'), xf = $('#xf'); let things = {}, answer = null, tagT = 0, mode = '';
/* one picture gives way to the next */
export async function fade(f, ms = 1000) {
  const g = A.canvas; A.draw(); const k = Math.min(1, 1600 / Math.max(g.width, g.height)); xf.width = Math.round(g.width * k); xf.height = Math.round(g.height * k); xf.getContext('2d').drawImage(g, 0, 0, xf.width, xf.height); xf.style.transition = 'none'; xf.style.opacity = 1; xf.hidden = false; const r = await f(); A.draw(); void xf.offsetWidth; xf.style.transition = `opacity ${calm ? 0 : ms}ms cubic-bezier(.4,0,.3,1)`; xf.style.opacity = 0; clearTimeout(xf._t); xf._t = setTimeout(() => { xf.hidden = true; xf.width = xf.height = 1; }, ms + 60); return r;
}
const tell = t => { if (say.textContent === t) return; say.classList.remove('in'); setTimeout(() => { say.textContent = t; say.classList.add('in'); }, calm || !say.textContent ? 0 : 320); };
async function set(o) { things = onTable(o.room); await ban.lay({ things: Object.keys(things), ...o }); }
const show = m => { mode = m; box.className = 'm-' + m; box.hidden = false; void box.offsetWidth; box.classList.add('in'); document.body.classList.add('sitting'); };
const hide = keep => { mode = ''; box.classList.remove('in'); tag.hidden = true; setTimeout(() => { if (!mode) { box.hidden = true; card.hidden = stow.hidden = true; } }, 420); if (!keep) document.body.classList.remove('sitting'); say.textContent = ''; };
/* the cover as it was held up, for the page to open out of: taken once */
let held = null; export const cover = () => { const h = held; held = null; return h; };
export const busy = () => !!mode;
/* the pictures of the table come to the device while the reader still looks round the room */
export const ahead = room => ban.fetchFor(room).catch(() => {});
function chairs() {
  const L = A.seats(), at = A.where()[1]; seats.replaceChildren(...L.map(([k, n]) => { const b = el('button', '', n); if (k === at) b.setAttribute('aria-current', 'true'); b.onclick = async () => { if (moving || k === A.where()[1]) return; moving = true; [...seats.children].forEach(x => x.toggleAttribute('aria-current', x === b)); try { await A.sitAt(k); await fade(async () => { ban.now() && (ban.now().snap = true); }, 900); } finally { moving = false; chairs(); } }; return b; })); seats.hidden = L.length < 2;
}
let moving = false;
/* straight to a page, from a sentence in the journal: no table first, but the sitting has begun */
export const plain = () => { if (due()) ses = { min: 0, last: Date.now(), tea: false }; };
/* before the first page of a sitting. Resolves true when the book is to be opened */
export async function begin(n, p) {
  A.settle?.();
  ses = null; hour.sit(0); A.newHour(); const room = A.where()[0]; try { await fade(() => set({ room, book: n, left: 1, lit: false, tea: 0, rib: p })); } catch (e) { console.warn(e); ses = { min: 0, last: Date.now(), tea: false }; return true; }
  ttl.textContent = byNo[n].t; chairs(); show('start'); tell('Chạm vào nến để thắp lên'); A.sound.place();
  const ok = await new Promise(r => { answer = r; }); answer = null; if (!ok) { await leave(); return false; }
  ses = { min: 0, last: Date.now(), tea: ban.now()?.tea > .5 }; ban.light(); hide(true); const b = ban.now()?.b; held = null; if (b) { A.sound.lift(); const st = calm ? null : A.stage?.(), H = st && ban.hold(st.two ? { left: st.x + st.w / 2, top: st.y, h: st.h } : { mid: st.x + st.w / 2, top: st.y, h: st.h });
    if (H) { await A.tween(1.05, e => ban.raise(H, e)); try { A.draw(); const g = A.canvas, k = g.width / innerWidth, [x0, y0, x1, y1] = H.rect, c = document.createElement('canvas'); c.width = Math.max(1, Math.round((x1 - x0) * k)); c.height = Math.max(1, Math.round((y1 - y0) * k)); c.getContext('2d').drawImage(g, x0 * k, y0 * k, c.width, c.height, 0, 0, c.width, c.height); held = { c, w: x1 - x0, two: st.two }; } catch (e) { console.warn(e); } } else await A.tween(calm ? .01 : 1.0, e => A.lift(b, ban.eye, e)); } return true;
}
/* the page has covered the table: the room comes back behind it */
export const clear = () => { ban.clear(); };
export async function leave() { hide(); await fade(async () => { ban.clear(); }, 800); }
const after = (s, f) => { const m = ban.now(); setTimeout(() => { if (ban.now() === m && mode === 'start') f(); }, calm ? 0 : s * 1000); };
function next() { const s = ban.now(); if (!s || mode !== 'start') return; if (ban.pouring()) return after(.4, next); if (!s.lit) tell('Chạm vào nến để thắp lên'); else if (s.tea < .5 && !ban.pouring()) tell('Chạm vào tách để rót trà'); else if (!ban.pouring()) { tell('Mời bạn đọc'); after(1.5, () => answer?.(true)); } }
export function tap(x, y) {
  const s = ban.now(), h = ban.touch(x, y); tag.hidden = true; if (!s || !h) return;
  if (h[0] === 'thing') { const n = things[h[1]], o = store.get('lib', {})[n], [X, Y] = ban.above(h[1]); tag.replaceChildren(el('b', '', byNo[n].t), el('span', '', `Bạn đọc xong ${day(o.vat[2])}${o.hoa !== undefined ? `, nở hoa ${flowerName(o.hoa)}` : ''}`)); tag.hidden = false; const w = tag.offsetWidth; tag.style.transform = `translate(${clamp(X - w / 2, 12, innerWidth - w - 12)}px,${Math.max(10, Y - tag.offsetHeight - 10)}px)`; clearTimeout(tagT); tagT = setTimeout(() => { tag.hidden = true; }, 5200); return; }
  if (mode === 'look') { if (h[0] === 'candle') { s.lit = !s.lit; if (s.lit) A.sound.strike(); } if (h[0] === 'cup' && s.tea < .5 && !ban.pouring()) { ban.pour(); A.sound.pour(); } return; } if (mode !== 'start') return;
  if (h[0] === 'book') return answer?.(true); if (h[0] === 'candle' && !s.lit) { ban.light(); A.sound.strike(); after(1.3, next); } if (h[0] === 'cup' && s.tea < .5 && !ban.pouring()) { ban.pour(); setTimeout(A.sound.pour, 1900); after(5.4, next); }
}
/* the table by itself, whenever the reader wants to see it */
export async function look() { A.settle?.(); const room = A.where()[0]; try { await fade(() => set({ room, book: null, left: ses ? left() : 1, lit: !!ses, tea: cup() })); } catch { return hint('Chưa tải được bàn đọc. Kiểm tra mạng rồi thử lại.'); } ttl.textContent = 'Bàn đọc'; seats.hidden = true; show('look'); const k = Object.keys(things).length; say.textContent = k ? 'Chạm vào một món để nhớ lại cuốn sách của nó' : 'Mỗi cuốn đọc xong ở phòng này sẽ để lại một món nhỏ trên bàn'; say.classList.add('in'); return new Promise(r => { answer = async () => { answer = null; await leave(); r(); }; }); }
$('#sitx').onclick = () => { if (!ban.pouring() || mode !== 'start') answer?.(false); else answer?.(false); };
addEventListener('keydown', e => { if (e.key === 'Escape' && mode) { e.stopImmediatePropagation(); answer?.(mode === 'card'); } }, true);

/* ---------- the card at the end of a sitting, and the letter box where all of them stay ---------- */
let L = store.get('thu', {}); const far = kept('thu', { read: () => L, join: (a, b) => { const o = { ...a, ...b }; for (const k in a) if (a[k].x) o[k] = a[k]; return o; }, take: j => { L = j; store.set('thu', L, false); if (!$('#hop').hidden) fill(); } }); export const connect = () => far.sync();
const DAYS = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'], day = t => { const d = new Date(t); return `ngày ${d.getDate()} tháng ${d.getMonth() + 1}${d.getFullYear() === new Date().getFullYear() ? '' : ` năm ${d.getFullYear()}`}`; }, dated = t => { const d = new Date(t); return `${DAYS[d.getDay()]}, ${d.getDate()} tháng ${d.getMonth() + 1}, ${d.getFullYear()}`; };
const NUM = ['', 'Một', 'Hai', 'Ba', 'Bốn', 'Năm', 'Sáu', 'Bảy', 'Tám', 'Chín', 'Mười'];
/* the sentence of the day: the last one marked as beautiful, or else the last one marked. Never cut, never invented */
const chosen = n => { const t0 = new Date().setHours(0, 0, 0, 0), l = notes.marks(n).filter(h => h.d >= t0 && h.t.trim().length > 7 && h.t.length <= 360).sort((a, b) => b.d - a.d); return l.find(h => h.k === 'b') || l[0] || null; };
function write(e, x, slow) {
  const m = byNo[x.n]; e.replaceChildren(); e.className = 'thiep' + (x.q ? '' : ' few'); const h = el('header'); h.append(el('time', '', dated(x.d)), el('span', '', x.r)); const b = el('blockquote'), s = x.q ? x.q.replace(/\s*\n\s*/g, '\n').trim() : `${x.p > 0 && x.p <= 10 ? NUM[x.p] : x.p || 'Vài'} trang sách, đọc ${x.s ? 'ở ' + x.s.charAt(0).toLowerCase() + x.s.slice(1) : 'trong một buổi yên'}.`; if (x.q && x.l) b.lang = x.l; if (s.length > 190) b.classList.add('long'); let t = 0;
  for (const w of s.split(/(\s+)/)) { if (!w.trim()) { b.append(w.includes('\n') ? '\n' : ' '); continue; } const i = el('i', '', w); if (slow && !calm) { i.style.animationDelay = `${(.9 + t).toFixed(2)}s`; i.style.animationDuration = `${(.12 + w.length * .035).toFixed(2)}s`; t += .05 + w.length * .034; } b.append(i); }
  const f = el('footer'); f.append(el('b', '', m?.t || ''), el('span', '', m?.a || '')); e.append(h, b, f); if (x.f !== undefined) { const p = el('p', 'done', `Bạn đã đọc xong cuốn này. Cây của nó nở hoa ${flowerName(x.f)}, và ${ban.THINGS[x.v]?.[1] || 'một món nhỏ'} ở lại trên bàn.`); e.append(p); const i = new Image(); i.className = 'hoa'; i.alt = `Hoa ${flowerName(x.f)}`; A.flower(x.f).then(u => { i.src = u; e.append(i); }).catch(() => {}); } if (slow && !calm) { e.classList.add('slow'); e.style.setProperty('--t', `${(1.1 + t).toFixed(2)}s`); } return e;
}
/* the book has just been closed after real reading: the table as the hour has left it, and the card */
export async function farewell({ n, pages, table, first }) {
  const [room, seat] = A.where(), t = Date.now(), h = chosen(n), x = { d: t, n, r: A.roomName(room), s: A.seatName(room, seat), p: Math.round(pages), ...(h ? { q: h.t, l: h.l } : {}), ...(first ? { f: first.hoa, v: first.vat } : {}) }; L = { ...L, [t]: x }; store.set('thu', L, false); far.touch();
  try { await fade(() => set({ room, book: table ? n : null, left: left(), lit: true, tea: cup(), rib: A.progress(n) }), 1100); } catch (e) { console.warn(e); return; } write(card, x, true); card.hidden = stow.hidden = false; show('card'); A.sound.write(); await new Promise(r => { answer = r; }); answer = null; card.classList.add('go'); A.sound.place(); await new Promise(r => setTimeout(r, calm ? 0 : 620)); await leave();
}
stow.onclick = () => answer?.(true); card.onclick = () => { card.classList.remove('slow'); card.querySelectorAll('i').forEach(i => { i.style.animation = 'none'; }); };
const hop = $('#hop'), pile = $('#hopl');
function fill() { const l = Object.values(L).filter(x => !x.x && byNo[x.n]).sort((a, b) => b.d - a.d); pile.replaceChildren(); if (!l.length) { pile.append(el('p', 'none', 'Hộp thư còn trống. Mỗi khi bạn gấp sách sau một buổi đọc, một tấm thiệp ghi lại câu bạn đã tô hôm ấy sẽ được cất vào đây.')); return; } let m = '', g = null; for (const x of l) { const d = new Date(x.d), k = `Tháng ${d.getMonth() + 1}, ${d.getFullYear()}`; if (k !== m) { m = k; g = el('div', 'pile'); pile.append(el('h3', '', k), g); } g.append(write(el('article'), x)); } }
export function letters() { fill(); hop.hidden = false; void hop.offsetWidth; hop.classList.add('in'); pile.scrollTop = 0; } const shut = () => { hop.classList.remove('in'); setTimeout(() => { hop.hidden = true; }, 380); }; $('#hopx').onclick = shut; addEventListener('keydown', e => { if (e.key === 'Escape' && !hop.hidden) { e.stopImmediatePropagation(); shut(); } }, true);
