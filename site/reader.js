import { tts, taped, near, listed, opening, VOICES, loading, loaded, warm, fell, willing, bring, lacking, free } from './linh.js';
import { $, $$, calm, clamp, el, hint, store, onTuned } from './base.js';
import { breaths } from './breath.js';
import { byNo } from './library.js';
import { drawer } from './base.js';
import { rustle, setDuck } from './sound.js';
import * as sheet from './leaf.js';
import { ambience, awake } from './sound.js';
import * as pen from './pen.js';
import * as plates from './plates.js';

/* The page: text set in columns, turned as a leaf. Progress is kept per chapter in 24 marks,
   so it means the same in every language and at every type size. */
const reader = $('#reader'), stage = $('#stage'), over = $('#over'), under = $('#under'), fO = over.querySelector('.flow'), fU = under.querySelector('.flow');
const SENT = /.+?[.?!…]+[”’)]*(?=\s|$)|.+$/gm, HAN = /.+?[。？！；]+」?|.+$/gm, BINS = 24, FULL = (1 << BINS) - 1;
export let B = null; let S = [], base = [], chW = [], total = 1, lang = 'en', cur = 0, pages = 1, stride = 1, pageOf = [], turning = false, dwell = 0, fs = store.get('fs2', 0), at = { c: 0, f: 0 }, hold = false, wins = [], win = 0;
const on = {}; export const events = on;               /* onWords, onInk, onNote, onExplain, onReadFrom, marks, inked */
const len = (s, l) => l === 'zh' ? s.length * .7 : s.split(/\s+/).length, idx = k => { let i = S.findIndex(s => s.k === k); if (i < 0) { const [c, p] = k.split('.').map(Number); for (let j = S.length; i < 0 && j--;) if (S[j].c === c && S[j].p === p) i = j; } return i; };   /* another language may cut a paragraph into fewer sentences */

/* A long book is set a few chapters at a time; a short one is set whole. */
/* a language whose edition is a set of page pictures */
const pics = (l = lang) => B?.scan?.[l]; export const pictured = () => !!pics();
export async function setBook(b) {
  stop(); B = b; stage.style.setProperty('--cover', byNo[b.n]?.k ? 'none' : `url(${new URL(`cov/${b.n}.webp`, document.baseURI)})`); const r = saved(), l = b[r.l] ? r.l : b.vi ? 'vi' : b.base; if (b.loose && (r.at || Object.keys(r.b || {}).length)) { const s = r.bl || l; if (s !== l && b[s]) carry(s, l); } frame(b.loose ? l : b.base); if (b.loose) save({ bl: l });
  at = saved().at || { c: 0, f: 0 }; if (at.c >= base.length) at = { c: 0, f: 0 }; build(l, winOf(at.c));
}
/* what a voice says of a sentence: no Chinese signs in a Vietnamese or English one, and no note numbers */
const spoken = t => { if (lang === 'zh') return t; const s = t.replace(/[\u3400-\u9fff\uf900-\ufaff]+/g, '').replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, '').replace(/ +([,.;:?!])/g, '$1'); return /[\p{L}\d]/u.test(s) ? s : ''; };
/* how a text is cut into chapters and stretches */
const weigh = l => B.scan?.[l] ? B[l].map(c => c[2].length * 250) : B[l].map(c => Math.max(1, Math.round(c[2].reduce((n, p) => n + len(p, l), 0))));
function frame(l) {
  base = B[l]; chW = weigh(l); total = chW.reduce((x, y) => x + y, 0);
  if (pics(l)) { wins = base.map((_, c) => [c, c]); return; }
  wins = []; const lim = total < 14000 ? 1e9 : 5200; let o = null, w = 0; chW.forEach((x, c) => { if (!o || w + x > (base[c][4] > 1 ? lim * 1.6 : lim)) { wins.push(o = [c, c]); w = 0; } o[1] = c; w += x; });
}
/* two editions of one book, a Vietnamese and an English one, rarely divide their chapters alike: the
   place and the pages read go across chapter by chapter where the count agrees, by length where not */
const spans = w => { const t = w.reduce((x, y) => x + y, 0); let n = 0; return w.map(x => { const o = [n / t, (n + x) / t]; n += x; return o; }); };
const across = (p, q, c, f) => { if (p.length === q.length && p.length > 2) return [c, f]; const g = p[c][0] + f * (p[c][1] - p[c][0]); let i = q.findIndex(x => x[1] > g + 1e-9); if (i < 0) i = q.length - 1; return [i, clamp((g - q[i][0]) / (q[i][1] - q[i][0]), 0, .999)]; };
function carry(a, z) {
  const r = saved(), p = spans(typeof a === 'string' ? weigh(a) : a), q = spans(weigh(z)), old = r.b || {}, b = {}, t = r.at && p[r.at.c] ? across(p, q, r.at.c, r.at.f || 0) : [0, 0];
  q.forEach((_, c) => { let m = 0; for (let k = 0; k < BINS; k++) { const [i, f] = across(q, p, c, (k + .5) / BINS); if ((old[i] || 0) >> Math.min(BINS - 1, Math.floor(f * BINS)) & 1) m |= 1 << k; } if (m) b[c] = m; }); save({ b, at: { c: t[0], f: t[1] }, bl: z });
}
/* the chapter a stored part belongs to: its first and last part, and its number among the chapters */
const span = c => { let a = c, z = c; while (a > 0 && base[a][4] > 1) a--; while (z + 1 < base.length && base[z + 1][4] > 1) z++; return [a, z]; }, nth = c => [base.slice(0, c + 1).filter(x => !(x[4] > 1)).length, base.filter(x => !(x[4] > 1)).length];
const winOf = c => Math.max(0, wins.findIndex(w => c >= w[0] && c <= w[1]));
/* the commentary printed among the text of some editions may be shown or folded away */
const remarks = () => store.get('remarks', 0) === 1;
/* with the commentary folded away, a sentence it had broken into runs on as one */
const mends = (ps, notes) => { const o = new Set(); let q = -1; ps.forEach((p, j) => { if (notes.includes(j)) return; if (q >= 0 && j > q + 1 && (/^[^\p{L}]*\p{Ll}/u.test(p) || !/[.?!…:][”’"')\]]*$/.test(ps[q].trim()))) o.add(j); q = j; }); return o; };
/* sentences, none longer than a voice can take in one breath */
function sents(p) {
  const o = []; for (const m of p.match(lang === 'zh' ? HAN : SENT) || []) { let t = m.trim(); const q = o[o.length - 1]; if (q && /(?:^|\s)(?:Mr|Mrs|Ms|Dr|St|Mme|Prof|[A-Z])\.$/.test(q) && p.includes(q + ' ' + t)) t = o.pop() + ' ' + t; while (t.length > 700) { let k = t.lastIndexOf('\n', 600); if (k < 200) k = t.lastIndexOf('; ', 600) + 1; if (k < 200) k = t.lastIndexOf(', ', 600) + 1; if (k < 200) k = t.lastIndexOf(' ', 600); if (k < 1) k = 600; o.push(t.slice(0, k).trim()); t = t.slice(k).trim(); } if (t) o.push(t); } return o;
}
const manner = new WeakMap(), prose = l => { if (l === 'zh') return false; const b = B[l]; if (manner.has(b)) return manner.get(b); const ps = b.flatMap(c => c[2]), n = ps.map(p => p.length).sort((a, b) => a - b), v = ps.filter(p => p.includes('\n') || /^\W{0,2}\d+[.)]\s/.test(p)).length, mid = n[n.length >> 1], y = !!ps.length && (v < ps.length * .3 && mid > 130 || v < ps.length * .35 && mid > 300 || v < ps.length * .1 && n.reduce((x, y) => x + y, 0) / n.length > 100); manner.set(b, y); return y; };
const NUM = /^\W{0,2}(?=[IVXLC\d])(?:[IVXLC]+|\d{1,4})\W{0,2}$/;
function fill(f, w, out) {
  f.textContent = ''; let id = 0; if (pics()) { const c = w, ps = B[lang][c][2], n = ps.length; if (!c) { const t = el('figure', 'plate name'); t.append(el('b', '', lang === 'vi' ? B.s : B.t), el('span', '', B.a || ''), el('small', '', `${pics().pages} trang nguyên bản`)); f.append(t); } ps.forEach((pg, j) => { const e = plates.leaf(pg); f.append(e); if (out) { if (f === fO) S.push({ t: '', c, p: j, k: `${c}.${j}.0`, a: j / n, b: (j + 1) / n, w: 250, pg, e: [] }); S[id].e.push(e); } id++; }); return; }
  for (let c = wins[w][0]; c <= wins[w][1]; c++) {
    const [title, group, ps, notes = []] = B[lang][c], quiet = notes.length && !remarks(), W = ps.map((p, j) => quiet && notes.includes(j) ? 0 : len(p, lang)), lead = ps.findIndex((_, j) => !notes.includes(j)), all = W.reduce((x, y) => x + y, 0) || 1; let run = 0;
    const more = B[lang][c][4] > 1, h = el('h2', c ? '' : 'top'); if (!c) h.append(el('b', '', lang === 'vi' ? B.s : lang === 'zh' ? B.z || B.t : B.t)); if (group && (!c || base[c - 1][1] !== base[c][1])) h.append(el('small', '', group)); if (c || title !== (lang === 'vi' ? B.s : B.t)) h.append(el('i', title.length > 34 ? 'long' : '', title)); if (!more) f.append(h);
    const set = !B.law && prose(lang), mend = quiet ? mends(ps, notes) : new Set(); let last = null; h.classList.toggle('prose', set); ps.forEach((p, j) => { if (quiet && notes.includes(j)) return;
      const e = el('p', (j !== lead || more ? '' : !B.law && /^[\p{L}“"‘]/u.test(p) && !/^.{0,70}\n/.test(p) && !NUM.test(p) ? 'first' : 'first bare') + (set ? ' prose' + (p.includes('\n') ? ' vs' : /^\p{Ll}/u.test(p) ? ' cont' : '') : p.includes('\n') ? ' ln' : !B.law && p.length > 160 ? ' long' : '') + (!B.law && NUM.test(p) ? ' num' : '') + (notes.includes(j) ? ' cmt' : '') + (B.law?.[`${c}.${j}`] ? ' ' + B.law[`${c}.${j}`] : '') + (lang !== 'zh' && (p.match(/[\u3400-\u9fff]/g) || []).length > p.length * .4 ? ' han' : '')), ss = sents(p); e.dataset.p = `${c}.${j}`; const sw = ss.reduce((n, s) => n + len(s, lang), 0) || 1; let r = 0, z = 0;
      ss.forEach((s, n) => { const q = p.indexOf(s, z); if (n && lang !== 'zh') e.append(p.slice(z, q).includes('\n') ? '\n' : ' '); z = q + s.length; const x = el('span', '', s); if (!n && j === lead && !more && lang !== 'zh' && e.className.startsWith('first') && !e.classList.contains('bare')) { const k = /^[“"‘]/.test(s) ? 2 : 1; x.textContent = ''; e.classList.add('open'); x.append(el('span', 'dc', s.slice(0, k)), s.slice(k)); } x.dataset.i = id; e.append(x); if (out) { const q = len(s, lang) / sw * W[j]; if (f === fO) S.push({ t: s, c, p: j, k: `${c}.${j}.${n}`, a: (run + r) / all, b: (run + r + q) / all, w: len(s, lang), e: [] }); r += q; S[id].e.push(x); } id++; }); f.append(e); if (mend.has(j) && last) { last.classList.add('run'); e.classList.add('run', 'on2'); f.insertBefore(document.createTextNode(' '), e); } else if (last?.classList.contains('run')) e.classList.add('aft'); last = e; run += W[j];
    });
  }
  if (w === wins.length - 1) { f.append(el('p', 'end', lang === 'vi' ? 'Hết' : lang === 'en' ? 'The end' : '終')); if (lang === 'vi' && B.byvi) f.append(el('p', 'note', `${B.byvi} dịch từ nguyên tác chữ Hán.`)); if (lang === 'vi' && /wikisource/.test(B.src || '') && !B.own?.includes('vi')) f.append(el('p', 'note', 'Văn bản từ Wikisource tiếng Việt.')); else if (B.by && !B.own?.includes(lang)) f.append(el('p', 'note', lang === 'zh' ? '王弼本' : `Bản của ${B.by}. Thuộc phạm vi công cộng tại Mỹ.`)); }
  pen.lay(f, on.marks?.() || [], lang);
}
/* the reader's own ink, laid again after it changes */
export const ink = () => { if (B && S.length && !pics()) for (const f of [fO, fU]) pen.lay(f, on.marks?.() || [], lang); };
/* where a sentence stands in its paragraph, and how far into the chapter */
function seg(i) { const s = S[i], e = s.e[1], p = e.closest('p'), r = document.createRange(); r.setStart(p, 0); r.setEndBefore(e); const a = r.toString().length; return { key: p.dataset.p, a, b: a + e.textContent.length, t: e.textContent }; }
const dress = g => g.map(x => { const [c, p] = x.key.split('.').map(Number); let f = 0; for (const s of S) if (s.c === c && s.p === p) { f = f || s.a + 1e-4; const q = seg(s.e[0].dataset.i); if (q.a <= x.a) f = s.a; else break; } return { c, p, l: lang, a: x.a, b: x.b, t: x.t, f: +f.toFixed(4) }; });
function build(l, w) {
  lang = l; win = w; S = []; plates.use(pics() || null); if (pics()) tts.rest(); stage.classList.toggle('pics', !!pics()); reader.classList.toggle('pics', !!pics()); reader.lang = l === 'zh' ? 'zh-Hant' : l; fill(fO, w, true); fill(fU, w, true); for (const v of [voice, paused]) if (v) { v.i = Math.max(0, idx(v.k)); const c = +v.k.split('.')[0]; if (v === voice && c >= wins[w][0] && c <= wins[w][1]) inks(v.i); }
  $$('#lang [data-lang]').forEach(b => { const k = b.dataset.lang; b.setAttribute('aria-pressed', k === l); b.hidden = !B[k]; }); $('#lang').hidden = $$('#lang button').filter(b => !b.hidden).length < 2; reader.classList.toggle('duo2', !$('#lang').hidden);
  $('#rmk').hidden = !B[l].some(c => c[3]?.length); $$('[data-rmk]').forEach(b => { b.setAttribute('aria-pressed', !!+b.dataset.rmk === remarks()); b.textContent = +b.dataset.rmk ? 'Hiện chú giải' : 'Ẩn chú giải'; });
}
const idxAt = (c, f) => { let i = S.findIndex(s => s.c === c && s.b > f + .001); return i < 0 ? Math.max(0, S.findIndex(s => s.c === c)) : i; };
/* Go to any place in the book. */
export function seek(c, f = 0) { at = { c, f }; save({ at }); const w = winOf(c); if (w !== win) build(lang, w); layout(); }

/* progress, one record per book */
const shelf = () => store.get('lib', {}), saved = () => { const o = shelf()[B?.n]; return o || (B?.n === 1 ? { b: store.get('bins', {}), at: store.get('at', null) } : { b: {} }); };
const save = x => store.set('lib', { ...shelf(), [B.n]: { ...saved(), ...x, t: Date.now() } });
const bits = n => { let k = 0; for (; n; n &= n - 1) k++; return k; };
export const readWords = () => { const b = saved().b || {}; return chW.reduce((n, w, c) => n + w * bits(b[c] || 0) / BINS, 0); };
/* the last page of the last chapter lies open */
export const ended = () => !!B && win === wins.length - 1 && cur >= pages - 1; export const progress = () => B ? clamp(readWords() / total, 0, 1) : 0;
export const pagesRead = () => Math.round(readWords() / 250), pagesAll = () => Math.max(1, Math.round(total / 250));
function mark(list) { const b = { ...(saved().b || {}) }; for (const s of list) { let m = b[s.c] || 0; for (let k = Math.floor(s.a * BINS + .001); k < Math.min(BINS, Math.ceil(s.b * BINS - .001)); k++) m |= 1 << k; if (s.b > .985) m |= 1 << (BINS - 1); b[s.c] = m & FULL; } save({ b, k: total }); save({ p: progress() }); ring(true); on.onProgress?.(); }
const isRead = s => { const m = (saved().b || {})[s.c] || 0; return m >> Math.min(BINS - 1, Math.floor((s.a + s.b) / 2 * BINS)) & 1; };
const onPage = (p = cur) => { const o = []; for (let i = pageOf.indexOf(p); i >= 0 && i < S.length && pageOf[i] === p; i++) o.push(S[i]); return o; };
const topOf = p => onPage(p)[0] || S[Math.max(0, pageOf.filter(q => q <= p).length - 1)];   /* a page may hold only the tail of a sentence */
/* A page counts only after enough time to have really read it. */
export function tick(dt) { if (reader.hidden || turning || hold || !S.length || !pageOf.length) return; if (dwell < 1.2 && dwell + dt >= 1.2) ready(); dwell += dt; const l = onPage(); if (!l.length) return; if (dwell > (pics() ? 5 * l.length : Math.max(3, l.reduce((n, s) => n + s.w, 0) / 9)) && l.some(s => !isRead(s))) mark(l); }
/* a note, the journal: the voice rests meanwhile, and goes on when they are closed */
let nap = false; export const setHold = v => { hold = v; if (v) nap = !!paused && performance.now() - paused.t < 400; else if (nap) { nap = false; resume(); } };

/* layout */
let gap = 48; const wideGap = () => pics() ? 20 : 92, slimGap = () => pics() ? 20 : 52;
/* a line of verse is one line: where the longest falls a little short of room, the verse is set a shade smaller, all of it alike */
function whole(cw) {
  stage.style.removeProperty('--vs'); if (pics()) return; const L = [...fU.querySelectorAll('p.ln,p.vs')].filter(e => e.textContent.length < 6000); if (!L.length) return; const s = getComputedStyle(L[0]), x = (whole.x ||= document.createElement('canvas').getContext('2d')); x.font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`; const room = cw - 2; let k = 1;
  for (const e of L) { const pad = e.classList.contains('vs') ? parseFloat(s.fontSize) * 1.5 : 0, m = Math.max(...e.textContent.split('\n').map(t => x.measureText(t).width)) + pad, r = room / (m * 1.006); if (r < k && r > .8) k = r; }
  if (k < 1) stage.style.setProperty('--vs', Math.floor(k * 100) / 100);
}
/* a chapter that spills only a line or three onto a new page is set a touch tighter instead */
function tighten(f) {
  const kids = [...f.children]; kids.forEach(e => e.classList.remove('tight')); const one = f.querySelector('p'); if (!one) return; const lh = parseFloat(getComputedStyle(one).lineHeight), top = f.getBoundingClientRect().top, spill = []; let h0 = 0;
  kids.forEach((e, i) => { const nx = kids[i + 1]; if (e.tagName === 'H2') h0 = i; if (e.tagName === 'P' && (!nx || nx.tagName === 'H2')) { const q = e.getClientRects(), z = q[q.length - 1], a = kids[h0].getClientRects()[0]; if (z && a && z.left - a.left > 10 && z.bottom - top < lh * 3.6) spill.push([h0, i]); } });
  for (const [a, z] of spill) if (z - a < 40) for (let i = a; i <= z; i++) kids[i].classList.add('tight');
}
/* a heading takes a whole number of lines, so that the lines of facing pages stand level */
function grid(f) { const lh = parseFloat(getComputedStyle(reader).getPropertyValue('--lh')), H = [...f.querySelectorAll('h2')]; H.forEach(h => { h.style.marginBottom = ''; }); const n = H.map(h => h.offsetHeight); H.forEach((h, i) => { const d = Math.ceil(n[i] / lh - .02) * lh - n[i]; if (d > .5) h.style.marginBottom = d + 'px'; }); }
/* the line above the page: the book on the left, the chapter on the right, and nothing over the opening of a chapter */
let tops = []; function heads() {
  const b = fU.getBoundingClientRect(), sc = b.width / fU.offsetWidth || 1, two = stage.classList.contains('two'), step = two ? stride / 2 : stride, n = pages * (two ? 2 : 1), first = base[wins[win][0]]; tops = Array.from({ length: n }, () => null); let t = first[4] > 1 ? B[lang][span(wins[win][0])[0]]?.[0] || '' : '', k = 0; const H = [...fU.querySelectorAll('h2')].map(h => { const r = h.getClientRects()[0]; return [r ? Math.floor((r.left - b.left) / sc / step + .05) : 1e9, h.querySelector('i')?.textContent || '']; });
  for (let i = 0; i < n; i++) { let open = false; while (k < H.length && H[k][0] <= i) { open = H[k][0] === i; t = H[k++][1]; } tops[i] = open ? null : t; }
}
function above(f, p) {
  const L = f.closest('.leaf'), two = stage.classList.contains('two'), end = f.lastElementChild; let [a, b] = L.querySelectorAll('.rh'); if (!a) { a = el('div', 'rh l'); b = el('div', 'rh r'); L.append(a, b); } if (pics()) { a.textContent = b.textContent = ''; return; }
  const name = lang === 'vi' ? B.s : lang === 'zh' ? B.z || B.t : B.t; if (two) { a.textContent = tops[p * 2] ? name : ''; const filled = end && p * 2 + 1 < tops.length; b.textContent = filled && tops[p * 2 + 1] && !blank(f, p * 2 + 1) ? tops[p * 2 + 1] : ''; } else { a.textContent = tops[p] || ''; b.textContent = ''; }
}
/* the last page of a chapter may face an empty one: nothing is printed there */
const blank = (f, c) => { const k = [...f.children], b = f.getBoundingClientRect(), sc = b.width / f.offsetWidth || 1, step = stride / 2, x = b.left + (c * step + 4) * sc, z = x + (step - 8) * sc; return !k.some(e => [...e.getClientRects()].some(r => r.width && r.left < z && r.right > x)); };
export function layout() {
  if (!S.length || reader.hidden) return; stage.classList.toggle('two', reader.clientWidth >= 1000); gap = reader.clientWidth >= 1000 ? wideGap() : slimGap(); stage.style.setProperty('--half', stage.clientWidth / 2 + 'px'); const c = under.querySelector('.clip'), W = c.clientWidth, H = c.clientHeight, wide = innerWidth >= 900, two = reader.clientWidth >= 1000, cw = two ? (W - gap) / 2 : W;
  reader.style.setProperty('--fs', size0() + 'px'); reader.style.setProperty('--lh', Math.round(size0() * (lang === 'vi' ? 1.66 : 1.6)) + 'px'); stage.classList.toggle('wide', cw / size0() > (lang === 'vi' ? 15.5 : 18.5)); whole(cw); stride = W + gap; stage.classList.toggle('two', two);
  for (const f of [fO, fU]) { f.style.height = H + 'px'; f.style.width = W + 'px'; f.style.columnWidth = Math.floor(cw) + 'px'; f.style.columnGap = gap + 'px'; f.style.transform = 'none'; }
  if (pics()) plates.size(Math.floor(cw), H); else if (size0() < 25) { tighten(fO); tighten(fU); }
  if (!pics()) for (const f of [fO, fU]) grid(f);
  const b = fU.getBoundingClientRect(), sc = b.width / fU.offsetWidth || 1; pages = Math.max(1, Math.round((fU.scrollWidth + gap) / stride));
  pageOf = S.map(s => { const r = s.e[1].getClientRects()[0]; return r ? clamp(Math.floor((r.left - b.left) / sc / stride + .01), 0, pages - 1) : 0; }); if (!pics()) heads(); set(pageOf[idxAt(at.c, at.f)] || 0);
}
/* close to the end of a chapter the outer margin says how many pages are left, in small letters, and nothing else */
function near_(s) {
  const e = $('#gan'); let t = ''; if (s && !pics() && S.length) { const z = span(s.c)[1], a = span(s.c)[0], two = stage.classList.contains('two'), per = two ? 2 : 1; if (z <= wins[win][1]) { let i = S.length - 1; while (i > 0 && S[i].c > z) i--; const r = S[i].e[1].getClientRects(), q = r[r.length - 1], b = fU.getBoundingClientRect(), sc = b.width / fU.offsetWidth || 1; if (q) { const step = two ? stride / 2 : stride, end = Math.floor((q.left - b.left) / sc / step + .01), start = S.findIndex(x => x.c >= a), long = end - (pageOf[start] || 0) * per >= 4 || a < wins[win][0], left = end - cur * per - (per - 1); if (long && left >= 1 && left <= 4) t = `còn ${['', 'một', 'hai', 'ba', 'bốn'][left]} trang nữa là hết ${B.n === 1 ? 'chương' : 'phần này'}`; else if (long && left <= 0 && !ended()) t = `trang cuối của ${B.n === 1 ? 'chương' : 'phần này'}`; } } } e.textContent = t; e.classList.toggle('on', !!t);
}
const place = () => { const s = topOf(cur); if (!s) return 0; let w = 0; for (let i = 0; i < s.c; i++) w += chW[i]; return clamp((w + s.a * chW[s.c]) / total, 0, 1); };
const put = (f, p) => { above(f, p); f.style.transform = `translate3d(${-p * stride}px,0,0)`; if (pics()) plates.show(f, p, stage.classList.contains('two')); };
function set(p) { cur = clamp(p, 0, pages - 1); put(fO, cur); put(fU, Math.min(cur + 1, pages - 1)); turn(0); dwell = 0; $('#prev').disabled = !win && cur === 0; $('#next').disabled = win === wins.length - 1 && cur === pages - 1; const s = topOf(cur), pg = place(); stage.style.setProperty('--wl', 4 + 15 * pg + 'px'); stage.style.setProperty('--wr', 19 - 15 * pg + 'px'); where(s); near_(s); ring(); pick(null); if (pics()) plates.around(onPage().map(s => s.pg), pics().pages, stage.classList.contains('two') ? 2 : 1); }
/* minutes to the end of the chapter, at the pace this reader really keeps */
function where(s) { const b = $('#pos'); b.textContent = ''; if (!s) return; if (pics()) { const l = onPage(); return b.append(l.length > 1 ? `Trang ${l[0].pg} và ${l[l.length - 1].pg}` : `Trang ${s.pg}`, el('small', '', `trên ${pics().pages}`)); } const [i, of] = nth(s.c), [a, z] = span(s.c), all = chW.slice(a, z + 1).reduce((x, y) => x + y, 0), gone = chW.slice(a, s.c).reduce((x, y) => x + y, 0) + s.a * chW[s.c]; b.append(`${B.n === 1 ? 'Chương' : 'Phần'} ${i} / ${of}`); const m = Math.round((all - gone) / store.get('wpm', 210)); if (all > 260) b.append(el('small', '', m > 1 ? `còn ${m} phút` : 'sắp hết phần này')); }
function pace(w) { if (voice || pics() || w < 60 || dwell < 8) return; const v = w / dwell * 60; if (v > 70 && v < 520) store.set('wpm', Math.round(store.get('wpm', 210) * .85 + v * .15), false); }
let angle = 0, paper = false;
/* 0: the earlier page lies open. -180: the later one. Between them, a sheet turns about the spine. */
function turn(a) { angle = a; const mid = a < 0 && a > -180; stage.classList.toggle('gone', a <= -180); stage.classList.toggle('halfway', mid && paper); over.style.opacity = mid && !paper ? 1 + a / 180 : ''; if (mid && paper) sheet.show(-a / 180); else sheet.hide(); }
const grip = () => { paper = !calm && sheet.ready(over, under, stage.classList.contains('two')); };
function anim(to, done, flick) { const a = angle, d = calm ? 1 : (paper ? 420 + 780 * Math.abs(to - a) / 180 : 300), t0 = performance.now(); turning = true; (function f(n) { const t = clamp((n - t0) / d, 0, 1), e = t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; turn(a + (to - a) * (flick ? 1 - Math.pow(1 - t, 2.2) : e)); if (t < 1) requestAnimationFrame(f); else { turning = false; done(); } })(t0); }
const soft = t => 1 - Math.pow(1 - t, 3);
function remember() { if (away && ++away.k > 2) settled(); const s = topOf(cur); if (s) { at = { c: s.c, f: s.a }; save({ at }); } }
const pageWords = () => dwell > 4 ? onPage().reduce((n, s) => n + s.w, 0) : 0;
export function land(p, dir = 1) { const w = pageWords(); if (dir > 0) pace(w); set(p); remember(); if (dir > 0 && !voice && w) on.onWords?.(w); }
function prep(d) { pick(null); if (d > 0) { put(fO, cur); put(fU, cur + 1); } else { put(fO, cur - 1); put(fU, cur); turn(-180); } grip(); }
/* turning past the last set page brings in the next stretch of the book, still as one leaf */
function cross(d, then) {
  const w = win + d; if (turning || !wins[w]) return; pick(null); const left = pageWords(), f = d > 0 ? fU : fO; fill(f, w, false); tighten(f);
  if (d > 0) { put(fO, cur); put(fU, 0); } else { put(fU, cur); put(fO, Math.max(0, Math.round((fO.scrollWidth + gap) / stride) - 1)); turn(-180); } grip(); rustle(1);
  anim(d > 0 ? -180 : 0, () => { at = d > 0 ? { c: wins[w][0], f: 0 } : { c: wins[w][1], f: .9999 }; build(lang, w); layout(); if (d < 0) set(pages - 1); remember(); if (then) then(); else if (d > 0 && !voice) on.onWords?.(left); });
}
export function flip(d) { if (turning) return; if (cur + d < 0 || cur + d >= pages) return cross(d); prep(d); rustle(1); const p = cur + d; anim(d > 0 ? -180 : 0, () => land(p, d)); }
$('#next').onclick = () => { loose(); flip(1); }; $('#prev').onclick = () => { loose(); flip(-1); };

/* touch: edges turn, a tap on a sentence picks it, a swipe drags the leaf */
let sw = null, held = 0;
stage.addEventListener('pointerdown', e => { if (turning || e.button || hold) return; if (on.shutLook?.() || panels()) return; clearTimeout(held); if (pen.start(e, stage)) { pick(null); stage.setPointerCapture(e.pointerId); return; } sw = { x: e.clientX, y: e.clientY, d: 0, t: performance.now(), s: e.target.closest?.('span[data-i]') }; stage.setPointerCapture(e.pointerId); const o = sw, at = { clientX: e.clientX, clientY: e.clientY, pointerId: e.pointerId }; held = setTimeout(() => { if (sw !== o || o.d || turning) return; if (picked !== null) pick(null); if (pen.take(at, stage)) { sw = null; navigator.vibrate?.(8); } }, 380); });
stage.addEventListener('contextmenu', e => e.preventDefault());
stage.addEventListener('pointermove', e => { if (pen.move(e)) return; if (!sw) return; if (Math.hypot(e.clientX - sw.x, e.clientY - sw.y) > 9) clearTimeout(held); const dx = e.clientX - sw.x, w = stage.clientWidth * (stage.classList.contains('two') ? .92 : 1); if (!sw.d) { if (Math.abs(dx) < 10) return; const d = dx < 0 ? 1 : -1; if (cur + d < 0 || cur + d >= pages) { if (Math.abs(dx) > 34) { sw = null; loose(); cross(d); } return; } loose(); sw.d = d; prep(d); rustle(.5); } turn(clamp(sw.d > 0 ? Math.min(dx, 0) / w * 176 - .5 : -179.5 + Math.max(dx, 0) / w * 176, -179.5, -.5)); });
const up = e => {
  clearTimeout(held); const d = pen.end(e); if (d) { if (d.look) { const t = d.look.map(g => g.t).join(' '), g = dress(d.look.slice(0, 1))[0], s = g && S.find(s => s.c === g.c && s.p === g.p && Math.abs(s.a - g.f) < 2e-4); return on.onLook?.({ t, near: d.near, at: g && { n: B.n, c: g.c, p: g.p, f: g.f, l: lang, a: g.a, b: g.b, t, q: (s?.t || '').replace(/\s*\n\s*/g, ' ').slice(0, 420) } }, d.rect); } if (d.seg) { on.onInk?.(dress(d.seg), d.ink); return; } if (!d.tap) return; const i = d.s ? +d.s.dataset.i : null; return pick(i === picked ? null : i); }
  const s = sw; if (!s) return; if (!s.d) { sw = null; if (e.type !== 'pointerup' || performance.now() - s.t > 700) return; const r = stage.getBoundingClientRect(), x = (e.clientX - r.left) / r.width; const fig = pics() && document.elementsFromPoint(e.clientX, e.clientY).find(q => q.classList?.contains('plate') && q.dataset.pg); if (fig && x > .1 && x < .9) { const c = fig.querySelector('canvas'); return c ? plates.look(+fig.dataset.pg, ...plates.place(c.getBoundingClientRect(), e)) : 0; } if (s.s && x > .1 && x < .9) return pick(+s.s.dataset.i === picked ? null : +s.s.dataset.i); if (picked !== null) return pick(null); if (x < .28) { loose(); flip(-1); } else if (x > .72) { loose(); flip(1); } return; }
  const dx = e.clientX - s.x, v = Math.abs(dx) / (performance.now() - s.t), go = e.type === 'pointerup' && s.d * -dx > (v > .5 ? 30 : Math.min(90, stage.clientWidth * .22)), p = cur + s.d; if (go) rustle(1); anim((s.d > 0) === go ? -180 : 0, () => go ? land(p, s.d) : set(cur), true); sw = null;
};
stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);

/* a picked sentence */
let picked = null; const chip = $('#chip');
export function pick(i) { if (i === null) on.shutLook?.(); if (picked !== null) S[picked]?.e.forEach(e => e.classList.remove('pick')); picked = i; chip.hidden = i === null; if (i === null) return; S[i].e.forEach(e => e.classList.add('pick')); const g = dress([seg(i)])[0], h = on.inked?.(g); $$('#chip [data-ink]').forEach(b => b.setAttribute('aria-pressed', h?.k === b.dataset.ink)); $('#chipnote').textContent = h?.n ? 'Xem ghi chú' : 'Ghi chú'; const r = S[i].e[0].getBoundingClientRect(), H = innerHeight; chip.style.top = clamp(r.top > chip.offsetHeight + 100 ? r.top - chip.offsetHeight - 10 : r.bottom + 10, 56, H - chip.offsetHeight - 64) + 'px'; }
const chosen = () => { const g = dress([seg(picked)]), i = picked, near = S.slice(Math.max(0, i - 6), i + 5).map(s => s.t).join(' '); pick(null); return [g, near]; };
$$('#chip [data-ink]').forEach(b => b.onclick = () => on.onInk?.(chosen()[0], b.dataset.ink, true)); $('#chipnote').onclick = () => on.onNote?.(chosen()[0]); $('#chipwhy').onclick = () => on.onExplain?.(...chosen()); $('#chipread').onclick = () => { const i = picked; pick(null); on.onReadFrom?.(i); };

function ring(pulse) { const k = progress(); $('#arc').style.strokeDasharray = `${Math.max(.01, k * 100)} 100`; $('#ring').setAttribute('aria-label', `Cây đã lớn ${Math.round(k * 100)}%, ${pagesRead()} trên ${pagesAll()} trang chuẩn`); if (pulse) { const r = $('#ring'); r.classList.remove('tick'); void r.offsetWidth; r.classList.add('tick'); } }

/* what Claude may see: the chapter so far and a few before it, never ahead */
export function context() {
  if (pics()) return { c: 1, name: '', text: '' }; const l = onPage(), last = voice ? S[voice.i] : l[l.length - 1] || topOf(cur), c = last ? last.c : 0, out = []; let w = 0;
  for (let k = c; k >= 0 && w < 4200 && c - k < 8; k--) { const [t, g, ps] = B[lang][k], q = k === c ? ps.slice(0, last.p + 1) : ps, o = []; for (let i = q.length; i-- && w < 4200;) { o.unshift(q[i]); w += len(q[i], lang); } out.unshift(`${B.n === 1 ? 'Chương ' + (k + 1) : [g, t].filter(Boolean).join(', ')}\n${o.join('\n')}`); }
  return { c: c + 1, name: B.n === 1 ? `chương ${c + 1}` : B[lang][c][0], text: out.join('\n\n') };
}
/* the place reached, and the last stretch before it */
export const spot = () => { const l = onPage(), s = l[l.length - 1] || topOf(cur); return s ? [s.c, +s.a.toFixed(3)] : [0, 0]; };
export const isLong = () => total > 14000;

/* panels */
export function panels() { const o = !$('#aap').hidden || !$('#voices').hidden || !$('#toc').hidden; if (!$('#voices').hidden) hush(); $('#aap').hidden = $('#voices').hidden = $('#toc').hidden = true; $('#aa').setAttribute('aria-expanded', 'false'); $('#voiceb').setAttribute('aria-expanded', 'false'); return o; }
$$('[data-fs]').forEach(b => b.onclick = () => font(+b.dataset.fs));
$('#fz').oninput = e => font(0, +e.target.value); $('#amb').oninput = e => ambience(+e.target.value);
$('#aa').onclick = () => { const o = $('#aap').hidden; panels(); $('#aap').hidden = !o; $('#fz').value = size0(); $('#fzv').textContent = size0(); $('#amb').value = ambience(); $('#aa').setAttribute('aria-expanded', o); };
const base0 = () => innerWidth >= 900 ? 20 : clamp(innerWidth / 390 * 19, 18, 22), size0 = () => Math.round(clamp(base0() + fs, 14, 36));
function font(d, px) { const z = clamp(px || size0() + d * 2, 14, 36); fs = z - base0(); store.set('fs2', fs, false); $('#fz').value = z; $('#fzv').textContent = z; layout(); }
const skin = () => { const p = store.get('paper', 'nga'); reader.classList.toggle('dem', p === 'dem'); reader.classList.toggle('nau', p === 'nau'); $$('[data-paper]').forEach(b => b.setAttribute('aria-pressed', b.dataset.paper === p)); };
$$('[data-paper]').forEach(b => b.onclick = () => { store.set('paper', b.dataset.paper, false); skin(); });
$$('#lang [data-lang]').forEach(b => b.onclick = () => { if (b.dataset.lang === lang) return; stop(); panels(); pick(null); const l = b.dataset.lang, n = B.n; stage.classList.add('swap'); setTimeout(() => { if (B.n === n && B[l]) into(l); stage.classList.remove('swap'); }, calm ? 0 : 260); }); skin(); onTuned(() => { skin(); const f = store.get('fs2', fs); if (f !== fs) { fs = f; if (!reader.hidden) layout(); } });

$$('[data-rmk]').forEach(b => b.onclick = () => { if (!!+b.dataset.rmk === remarks()) return; stop(); store.set('remarks', +b.dataset.rmk, false); build(lang, win); layout(); });

/* narration: one soft voice, made on this device, reads whatever is open from the first word */
let voice = null, lit = [], paused = null, trying = null; const mute = fell ? { [fell]: 1 } : {}; let told1 = !fell;
const whyNot = (e, l) => /^net /.test(e?.message || '') ? 'Mạng bị ngắt khi đang tải giọng đọc. Bạn bấm Nghe lần nữa để tải tiếp.' : (mute[l] = 1, `Máy này chưa mở được giọng ${VOICES[l].find(v => v[0] === kind(l))[1]} (${String(e?.message || e).slice(0, 90)}). Bấm Nghe lần nữa để nghe tạm bằng giọng có sẵn của máy.`);
tts.onHold(h => { if (h === 'tap') return hint('Máy đang tắt tiếng của trang. Chạm một lần vào màn hình để giọng đọc cất lên.', 8000); if (voice && !voice.wait) label(h ? 'Đang chuẩn bị' : ''); });
export const talking = () => !!voice, tongue = () => lang; export const speaking = () => !!voice || !!paused; const rate = () => store.get('rate', 1), kind = (l = lang) => { const L = VOICES[l] || VOICES.en, k = store.get('voice-' + l); return L.some(v => v[0] === k) ? k : L[0][0]; };
loading((p, broke) => { const b = $('#listen span'); if (voice && voice.wait) b.textContent = p < .99 ? `Đang tải giọng ${Math.round(p * 100)}%` : 'Đang mở giọng'; if (broke) console.warn('voice', broke); if (!$('#voices').hidden) voiceMenu(); });
const inks = i => { lit.forEach(e => e.classList.remove('on')); lit = i !== null && S[i] ? [...S[i].e] : []; lit.forEach(e => e.classList.add('on')); };
/* the page goes along with the voice, until the reader turns elsewhere; there it waits to be met again */
function follow() {
  const v = voice; if (!v || v.wait) return; const c = +v.k.split('.')[0], [a, z] = wins[win]; if (c < a || c > z) { inks(null); if (!v.fol) return; if (turning || sw) return later(); if (c === z + 1) return cross(1, follow); at = { c, f: 0 }; build(lang, winOf(c)); layout(); return follow(); }
  const i = v.i = Math.max(0, idx(v.k)), p = pageOf[i]; inks(i); if (p === undefined) return; if (p === cur) { v.fol = true; return; } if (!v.fol) return; if (turning || sw) return later(); if (p === cur + 1) { prep(1); rustle(.6); anim(-180, () => land(p)); } else land(p);
}
let soon = 0; const later = () => { clearTimeout(soon); soon = setTimeout(follow, 180); };
const label = t => { const b = $('#listen'); b.classList.toggle('live', !!voice && !t); b.querySelector('span').textContent = t || (voice ? 'Tạm dừng' : paused ? 'Nghe tiếp' : 'Nghe'); };
export function stop() { const v = voice || paused; voice = paused = null; hush(); if (v) { tell(v); v.end(); } inks(null); setDuck(1); label(); }
/* a rest keeps the very place, in the middle of a word if need be */
export function pause() { hush(); const v = voice; if (!v) return; voice = null; if (v.wait || !v.rest?.()) { v.end(); v.cut = true; } v.t = performance.now(); paused = v; setDuck(1); label(); }
export function resume() { const v = paused; if (!v) return; paused = null; if (v.cut || !v.wake?.()) return read(v.k, v.name); voice = v; v.fol = true; setDuck(.7); label(); follow(); }
function hush() { if (!trying) return; trying = null; tts.stop(); $$('#vlist .try').forEach(b => b.textContent = 'Nghe thử'); }
/* the reader turns the page by hand: the voice reads on */
const loose = () => { if (voice) voice.fol = false; else if (paused) stop(); };
/* the sentences of a chapter as they are set on the page, whether or not that page is laid out now */
function cells(c) {
  const [title, , ps, notes = [], part] = B[lang][c], quiet = notes.length && !remarks(), W = ps.map((p, j) => quiet && notes.includes(j) ? 0 : len(p, lang)), all = W.reduce((x, y) => x + y, 0) || 1, L = []; let run = 0;
  ps.forEach((p, j) => { if (quiet && notes.includes(j)) return; const ss = sents(p), sw = ss.reduce((n, s) => n + len(s, lang), 0) || 1; let r = 0; ss.forEach((t, n) => { const q = len(t, lang) / sw * W[j]; L.push({ k: `${c}.${j}.${n}`, t, c, p: j, a: (run + r) / all, b: (run + r + q) / all, w: len(t, lang) }); r += q; }); run += W[j]; }); return { title: part > 1 ? '' : title, L };
}
/* what the voice is given of a chapter, from its i-th sentence on */
function script(c, i, quick, slow) {
  const { title, L } = cells(c), o = L.slice(i).map(s => ({ k: s.k, j: s.p, t: spoken(s.t), n: +s.k.split('.')[2] })).filter((s, n, a) => s.t && !(!B.law && !s.n && a[n + 1]?.j === s.j && /^\W*\d+\W*$/.test(s.t)));  /* a verse's number is for the eye; a clause's number in a law is read */
  o.forEach((s, n) => { s.p = !n || o[n - 1].j !== s.j; }); const h = !i && title ? spoken(title.replace(/\.$/, '')) || (/\d/.test(title) ? title : '') : ''; if (h) o.unshift({ k: `${c}.h`, t: h + (/[?!…]$/.test(h) ? '' : '.'), h: true, p: true });
  return breaths(o, lang === 'vi' ? 'vi' : 'en', quick, slow).map(u => { u.c = c; u.b = B.n; return u; });
}
export const canon = () => B[lang].map((_, c) => script(c, 0, false, 1));
/* the whole book from one sentence on, breath by breath, chapter after chapter without a seam */
function book(k, slow) {
  let c = +k.split('.')[0], U = null, first = true;
  const load = () => {
    /* a chapter read beforehand is taken breath by breath as it was read, from the one that holds this sentence */
    if (taped(B.n, lang, c, kind())) { U = script(c, 0, false, 1); if (first) { let n = 0, i = U.findIndex(u => (n = u.parts.findIndex(p => p[0] === k)) >= 0); if (i === 1 && !n && U[0].parts[0][0].endsWith('.h')) i = 0; if (i > 0) U.splice(0, i); if (i >= 0 && n > 0) U[0].from = n; if (i < 0) U = script(c, Math.max(0, cells(c).L.findIndex(s => s.k === k)), true, slow); } else if (!U.length) U = null; }
    else U = script(c, first ? Math.max(0, cells(c).L.findIndex(s => s.k === k)) : 0, first, slow);
    first = false;
  };
  return () => { for (;;) { if (!U) { if (c >= B[lang].length) return null; load(); c++; } if (U.length) return U.shift(); U = null; } };
}
/* a sentence has been heard to its end: it counts as read */
const tell = v => { if (v.words) on.onWords?.(v.words); v.words = 0; };
function heard(v, k) {
  if (v.cell) { mark([v.cell]); v.words += v.cell.w; if (v.words > 120) tell(v); v.cell = null; } if (k === null) return tell(v); if (v.wait) { v.wait = false; label(); }
  const c = +k.split('.')[0]; if (voice === v && sleepy(c)) { v.k = k.endsWith('.h') ? `${c}.0.0` : k; return doze(); } if (v.c !== c) { v.c = c; v.L = cells(c).L; } if (k.endsWith('.h')) { v.k = v.L[0]?.k || k; follow(); inks(null); return; } v.k = k; save({ hk: k }); v.cell = v.L.find(s => s.k === k) || null; follow();
}
function begin(k, name) { const o = voice || paused; voice = paused = null; hush(); if (o) { tell(o); o.end(); } const v = { k, name, i: Math.max(0, idx(k)), fol: true, wait: true, words: 0, cell: null, c: -1, L: [], end() {} }; voice = v; setDuck(.7); label(); return v; }
async function claudeVoice(k) {
  store.set('nghe', B.n, false); const v = begin(k); v.end = () => tts.stop(); v.rest = () => tts.freeze(); v.wake = () => tts.thaw(); const T = onTape(+k.split('.')[0]); label(T ? 'Đang mở' : loaded(lang) < 1 ? `Đang tải giọng ${Math.round(loaded(lang) * 100)}%` : 'Đang mở giọng'); silent = 0; if (!T) setTimeout(() => voice === v && v.wait && loaded(lang) < .9 && hint('Đoạn này chưa được thu sẵn, nên giọng đọc cần chừng nửa phút để mở. Bạn cứ đọc tiếp, có tiếng là máy tự đọc.', 9000), 3000);
  try { await tts.read(book(k, rate()), { voice: kind(), rate: rate(), language: lang, book: B.n }, k => { if (voice === v) heard(v, k); }); if (voice !== v) return; heard(v, null); stop(); }
  catch (e) { if (voice !== v) return; v.end = () => {}; stop(); hint(whyNot(e, lang), 9000); }
}
const local = () => { try { return speechSynthesis.getVoices().filter(v => v.lang.toLowerCase().startsWith(lang)); } catch { return []; } };
function device(name, k) {
  const vo = local().find(v => v.name === name) || local()[0]; if (!vo) return hint('Giọng đọc ở đây dành cho tiếng Anh và tiếng Việt, còn máy này chưa có sẵn giọng cho ngôn ngữ của cuốn này.'); const v = begin(k, name), next = book(k, 1); let T = []; v.end = () => { T.forEach(clearTimeout); speechSynthesis.cancel(); }; setTimeout(() => { if (voice === v && v.wait) { mute[lang] = 0; claudeVoice(k); } }, 5000);  /* a system voice that never begins */
  (function go() { if (voice !== v) return; const q = next(); if (!q) { heard(v, null); return stop(); } const u = new SpeechSynthesisUtterance(q.t); u.voice = vo; u.lang = vo.lang; u.rate = rate(); u.onstart = () => { T = q.parts.map(([k, n]) => setTimeout(() => voice === v && heard(v, k), n / 14 / rate() * 1000)); }; u.onend = () => { T.forEach(clearTimeout); setTimeout(go, q.gap * 600); }; u.onerror = () => voice === v && stop(); speechSynthesis.speak(u); })();
}
function read(k, name) { if (onTape(+k.split('.')[0])) return claudeVoice(k); const spare = mute[lang] && local().length; if (spare && !told1 && lang === fell) { told1 = true; hint(`Lần trước máy hết bộ nhớ khi mở giọng ${VOICES[lang].find(v => v[0] === kind(lang))[1]}, nên giờ đọc tạm bằng giọng có sẵn của máy. Muốn thử lại, bạn chọn giọng đó trong bảng giọng đọc.`, 9000); } return !VOICES[lang] || spare ? device(name || '', k) : claudeVoice(k); }
export const readFrom = i => S[i] && read(S[i].k);
/* the very sentence where the voice last stopped, if it is on the page in front of the reader */
const lastSaid = () => { const k = saved().hk, i = k ? S.findIndex(s => s.k === k) : -1; return i >= 0 && pageOf[i] === cur ? i : here(); };
export const listen = () => { if (pics()) return; if (!voice) paused ? resume() : readFrom(lastSaid()); };
/* the voice opens with the book and makes the first breaths of the page in front of the reader, so that a press is answered at once.
   A listener's book is prepared further ahead; whoever reads page after page in silence is left in peace, and so is the battery */
let silent = 0, bed = 0; const may = () => !voice && !paused && !trying && !pics() && VOICES[lang] && (onTape(at.c) || !mute[lang]) && (onTape(at.c) || willing(lang) || store.get('nghe', 0) === B?.n);
const onTape = c => taped(B.n, lang, c, kind()); function ready() { clearTimeout(bed); if (!may()) return; const s = S[lastSaid()], mine = store.get('nghe', 0) === B.n; if (!s) return; if (!onTape(s.c)) warm(lang); tts.ahead(book(s.k, rate()), { voice: kind(), rate: rate(), language: lang, book: B.n }, mine ? 45 : silent++ < 8 ? 10 : 0); }
/* a book in the hands may soon be read aloud: its voice wakes while the cover is being looked at */
export const wake = async (l, n) => { clearTimeout(bed); await listed(); const m = n || B?.n; if (taped(m, l, undefined, kind(l))) { near(m, l, m === B?.n ? at.c : undefined); return; } if (n) opening(n, l); if (!voice && !paused && VOICES[l] && !mute[l] && willing(l)) warm(l); };
const both = () => [...new Set([VOICES[lang] ? lang : 'vi', 'vi', 'en'])];
/* on a line known to be wifi or a cable the voices come by themselves. Elsewhere nothing is fetched and nothing is asked until a book that has no recording is to be read aloud */
export async function voices() { if (free() && !navigator.connection?.saveData && await lacking(both())) bring(both()); }
/* and sleeps again some time after the book is closed, to give its memory back to the rooms */
const sleep = () => { clearTimeout(bed); bed = setTimeout(() => { if (!voice && !paused && reader.hidden) tts.rest(); }, 90000); };
/* the voice falls silent at the end of a sentence, or of the chapter, and keeps the place */
let nod = 0, nodC = -1; const nods = () => $$('[data-nod]').forEach(b => b.setAttribute('aria-pressed', b.dataset.nod === (nod === 'c' ? 'c' : nod ? String(nod.m) : '0')));
$$('[data-nod]').forEach(b => b.onclick = () => { const n = b.dataset.nod; nod = n === 'c' ? 'c' : +n ? { m: +n, t: Date.now() + n * 6e4 } : 0; nodC = voice ? +voice.k.split('.')[0] : -1; nods(); }); nods();
const sleepy = c => { if (!nod) return false; if (nod === 'c' ? nodC >= 0 && c !== nodC : Date.now() > nod.t) return true; if (nod === 'c') nodC = c; return false; };
function doze() { nod = 0; nodC = -1; nods(); pause(); setDuck(.12); hint('Giọng đọc đã nghỉ theo giờ hẹn. Bấm Nghe tiếp để đọc tiếp từ đúng câu này.', 9000); addEventListener('pointerdown', () => { if (!voice) setDuck(1); }, { once: true }); }
const here = () => { const i = pageOf.indexOf(cur); return i >= 0 ? i : Math.max(0, pageOf.filter(p => p < cur).length - 1); };
function choose(k, l) { awake(); store.set('voice-' + l, k, false); mute[l] = 0; if (l !== lang) return voiceMenu(); hush(); const k0 = (voice || paused)?.k; voiceMenu(); if (k0) read(k0); }
/* hear a voice on the very sentence in front of you, without losing your place */
async function sampleOf(k, btn, l) {
  awake();
  if (trying === k) return hush(); pause(); if (paused) paused.cut = true; const me = trying = k, s = onPage()[0] || S[0], t = ((lang === l && s?.t) || (l === 'vi' ? 'Ngoài hiên, nắng chiều vừa ngả xuống khu vườn yên tĩnh.' : 'The highest excellence is like that of water.')).slice(0, 260), end = () => { if (trying === me) hush(); }; $$('#vlist .try').forEach(b => b.textContent = 'Nghe thử'); btn.textContent = 'Dừng'; setDuck(.7);
  if (loaded(l) < 1) btn.textContent = 'Đang tải'; try { await tts.speak(t, { voice: k, rate: rate(), language: l }); end(); }
  catch (e) { if (trying === me) { hush(); hint(whyNot(e, l), 9000); } } if (!voice) setDuck(1);
}
function voiceMenu() {
  const box = $('#vlist'); box.textContent = ''; const add = (k, t, d, l) => { const r = el('div', 'v'), a = el('button', 'who'), b = el('button', 'try', 'Nghe thử'); a.append(el('b', '', t), el('small', '', d)); a.setAttribute('aria-pressed', k === kind(l)); a.onclick = () => choose(k, l); b.onclick = () => sampleOf(k, b, l); r.append(a, b); box.append(r); };
  for (const l of lang === 'vi' ? ['vi', 'en'] : ['en', 'vi']) { box.append(el('h4', '', l === 'vi' ? 'Đọc tiếng Việt' : 'Đọc tiếng Anh')); for (const [k, t, d] of VOICES[l]) add(k, t, d, l); } if (loaded() < 1) box.append(el('p', '', loaded() ? `Đang tải giọng về máy, ${Math.round(loaded() * 100)}%` : 'Sách đã thu sẵn thì nghe được ngay. Sách chưa thu cần chừng nửa phút để mở giọng.')); $$('[data-rate]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.rate === rate()));
}
$('#listen').onclick = () => { awake(); panels(); if (voice) pause(); else listen(); };
$('#voiceb').onclick = () => { const o = $('#voices').hidden; panels(); if (o) { voiceMenu(); $('#voices').hidden = false; $('#voiceb').setAttribute('aria-expanded', 'true'); } };
$$('[data-rate]').forEach(b => b.onclick = () => { store.set('rate', +b.dataset.rate, false); if (voice) tts.setRate(+b.dataset.rate); voiceMenu(); });
try { speechSynthesis.getVoices(); } catch { /* none */ }

/* contents */
$('#pos').onclick = () => { const o = $('#toc').hidden; panels(); if (!o) return; contents(); $('#tocq').value = ''; hunt(''); $('#toc').hidden = false; $('#tocl [aria-current]')?.scrollIntoView({ block: 'center' }); };
/* any words of the book, found with or without the Vietnamese accents */
const strip = s => s.replace(/[\u00c0-\u1ef9]/g, c => c === 'đ' || c === 'Đ' ? 'd' : c.normalize('NFD')[0]), even = s => s.normalize('NFC').toLowerCase().replace(/[‘’]/g, "'").replace(/[“”]/g, '"'); let chase = 0, sheets = null;
const goPage = pg => { const c = base.findIndex(q => q[2].includes(pg)); if (c < 0) return; stop(); panels(); stage.classList.add('swap'); setTimeout(() => { seek(c, base[c][2].indexOf(pg) / base[c][2].length); stage.classList.remove('swap'); }, calm ? 0 : 220); }; plates.onLeft(pg => pics() && goPage(pg));
/* -> where a match lies, as a place the page can be opened at */
const spotAt = (c, j, i, n) => { const p = B[lang][c][2][j]; let z = 0, f = 0; for (const s of cells(c).L) if (s.p === j) { f = f || s.a + 1e-4; const q = p.indexOf(s.t, z); if (q > i) break; f = s.a + 1e-4; z = Math.max(z, q); } return { id: '', c, p: j, f, l: lang, a: i, b: i + n, t: p.slice(i, i + n) }; };
async function hunt(raw) {
  const me = ++chase, out = $('#tocf'), w = even(raw.trim()).replace(/\s+/g, ' '), plain = strip(w) === w, fold = s => plain ? strip(even(s)) : even(s), on = w.length > 1; out.hidden = !on; $('#tocl').hidden = on; if (!on) return; const tellN = el('p', 'n', 'Đang tìm'), l = el('div'); out.replaceChildren(tellN, l); let n = 0; const MOST = 150, alive = () => me === chase && !$('#toc').hidden;
  const hit = (text, i, where, go) => { if (++n > MOST) return; const b = el('button'), a = Math.max(0, i - 46), t = el('span'); t.append((a ? '…' : '') + text.slice(a, i).replace(/^\S*\s/, a ? '' : '$&').replace(/\n/g, ' '), el('b', '', text.slice(i, i + w.length)), text.slice(i + w.length, i + w.length + 60).replace(/\n/g, ' ')); b.append(t, el('small', '', where)); b.onclick = go; l.append(b); };
  const sum = more => { tellN.textContent = n ? `${n > MOST ? `Hơn ${MOST}` : n} chỗ có “${raw.trim()}”${more || ''}` : more ? more.replace(/^, /, '').replace(/^đ/, 'Đ') : `Không thấy “${raw.trim()}” trong cuốn này.`; };
  if (pics()) {
    const key = `txt:${B.n}:${lang}`, from = sheets?.key === key ? sheets : sheets = { key, t: await drawer.get('tr', key).catch(() => null) || [], done: false }; const P = pics().pages; if (from.t.length >= P) from.done = true; if (!alive()) return; const look = p => { const s = from.t[p - 1] || '', f = fold(s); for (let i = f.indexOf(w); i >= 0; i = f.indexOf(w, i + w.length)) hit(s, i, `Trang ${p}`, () => goPage(p)); };
    if (from.done) { for (let p = 1; p <= P; p++) look(p); } else { from.t = []; await plates.wordsOf((p, t) => { from.t[p - 1] = t; look(p); if (p % 5 === 0) sum(`, đã tìm ${p} trên ${P} trang`); }, () => alive() && !(from.t.length >= 12 && from.t.join('').length < 60)); if (from.t.length >= P) { from.done = true; drawer.put('tr', key, from.t).catch(() => {}); } } if (!alive()) return;
    if (from.t.join('').length < from.t.length * 12) { tellN.textContent = ''; l.replaceChildren(el('p', 'n', 'Bản quét này chỉ có ảnh, không có chữ ẩn bên dưới, nên chưa tìm được.')); return; } return sum();
  }
  const b = B[lang]; let t0 = performance.now(); for (let c = 0; c < b.length; c++) { const no = b[c][3] || []; for (let j = 0; j < b[c][2].length; j++) { if (no.includes(j) && !remarks()) continue; const s = b[c][2][j], f = fold(s); for (let i = f.indexOf(w); i >= 0; i = f.indexOf(w, i + w.length)) { const at = i, c1 = c, j1 = j; hit(s, i, [b[c][1], b[c][0]].filter(Boolean).join(', '), () => visit(spotAt(c1, j1, at, w.length))); } } if (n > MOST) break; if (performance.now() - t0 > 24) { await new Promise(r => setTimeout(r)); if (!alive()) return; t0 = performance.now(); } } sum();
}
let slow = 0; $('#tocq').oninput = e => { clearTimeout(slow); slow = setTimeout(hunt, 260, e.target.value); };
function plan(l) {
  const P = pics(), here = onPage()[0]?.pg || 1, T = P.toc?.length > 1 ? P.toc : base.map(c => [c[0], c[2][0]]); let on = null; $('#toct').textContent = lang === 'vi' ? B.s : B.t;
  const go = pg => { stop(); panels(); const c = base.findIndex(q => q[2].includes(pg)); if (c < 0) return; stage.classList.add('swap'); setTimeout(() => { seek(c, base[c][2].indexOf(pg) / base[c][2].length); stage.classList.remove('swap'); }, calm ? 0 : 220); };
  const j = el('label', 'jump'), r = el('input'), o = el('b', '', `Trang ${here}`); r.type = 'range'; r.min = 1; r.max = P.pages; r.value = here; r.oninput = () => { o.textContent = `Trang ${r.value}`; }; r.onchange = () => go(+r.value); r.setAttribute('aria-label', 'Tới trang'); j.append(o, r); l.append(j);
  for (const [t, pg] of T) { const b = el('button'); b.append(el('span', '', t), el('small', '', `trang ${pg}`)); if (pg <= here) on = b; b.onclick = () => go(pg); l.append(b); } on?.setAttribute('aria-current', 'true');
}
function contents() { const l = $('#tocl'), c0 = topOf(cur)?.c; l.textContent = ''; if (pics()) return plan(l); let g = ''; const b0 = saved().b || {}; base.forEach((c, i) => { if (c[4] > 1) return; const [, z] = span(i), w = chW.slice(i, z + 1).reduce((x, y) => x + y, 0); let full = true; for (let k = i; k <= z; k++) full &&= b0[k] === FULL; if (c[1] && c[1] !== g) l.append(el('h3', '', (g = c[1]))); const b = el('button', full ? 'done' : ''), t = B[lang]?.[i]?.[0]; b.append(el('span', '', t || c[0] || `Phần ${i + 1}`), el('small', '', `${Math.max(1, Math.round(w / 250))} trang`)); if (c0 >= i && c0 <= z) b.setAttribute('aria-current', 'true'); b.onclick = () => { stop(); panels(); stage.classList.add('swap'); setTimeout(() => { seek(i); stage.classList.remove('swap'); }, calm ? 0 : 220); }; l.append(b); }); $('#toct').textContent = lang === 'vi' ? B.s : B.t; }

function into(l) { if (B.loose) { carry(lang, l); frame(l); at = saved().at; } save({ l }); build(l, winOf(at.c)); layout(); ring(); if (VOICES[l] && !pics()) wake(l); }
/* a marked sentence looked at again. The place being read waits: the button leads back to it, closing the
   book leaves it as it was, and reading on from here makes this the new place */
let away = null; const back = $('#goback'), settled = () => { away = null; back.hidden = true; };
export function visit(h) { if (!B) return; stop(); panels(); pick(null); away ||= { at: { ...at }, l: lang, k: 0 }; if (h.l && h.l !== lang && B[h.l]) into(h.l); seek(h.c, h.f); away.k = 0; back.hidden = false; const m = $$('#stage mark').filter(x => x.dataset.h === h.id), e = m.length ? m : S[idxAt(h.c, h.f)]?.e || []; e.forEach(x => x.classList.add('found')); setTimeout(() => e.forEach(x => x.classList.remove('found')), 2600); }
back.onclick = () => { const w = away; settled(); if (!w) return; stop(); stage.classList.add('swap'); setTimeout(() => { if (w.l !== lang) into(w.l); seek(w.at.c, w.at.f); stage.classList.remove('swap'); }, calm ? 0 : 220); };
/* where the open volume will lie, known before it is shown */
export function berth() { reader.hidden = false; layout(); const r = stage.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, two: stage.classList.contains('two') }; }
/* the cover that was held up opens on its spine and the pages lie where it was */
export function unfold(o) {
  if (!o || calm) return; const W = stage.clientWidth, cw = Math.min(o.w, o.two ? W / 2 : W), kids = [...stage.children], f = el('div'), cv = o.c, pp = el('i'); f.id = 'flap'; f.classList.toggle('two', o.two); cv.style.width = cw + 'px'; f.append(pp, cv); stage.append(f);
  const clip = (l, r) => { const s = `inset(-70px ${r}px -70px ${l}px)`; for (const k of kids) k.style.clipPath = s; }, io = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, t0 = performance.now() + 280, done = () => { for (const k of kids) k.style.clipPath = ''; f.remove(); };
  if (!o.two) { cv.style.left = (W - cw) / 2 + 'px'; pp.remove(); clip((W - cw) / 2, (W - cw) / 2); const go = n => { if (!f.isConnected) return; const t = clamp((n - t0) / 760, 0, 1), e = io(t), s = (W - cw) / 2 * (1 - e) - 70 * e; clip(s, s); cv.style.opacity = 1 - clamp(t / .6, 0, 1); t < 1 ? requestAnimationFrame(go) : done(); }; requestAnimationFrame(go); setTimeout(done, 2500); return; }
  clip(W / 2, W / 2 - cw); const go = n => {
    if (!f.isConnected) return; const t = clamp((n - t0) / 1150, 0, 1), a = io(clamp(t / .86, 0, 1)) * Math.PI, c = Math.cos(a), s = Math.sin(a), r = ease3(clamp((t - .1) / .45, 0, 1)), z = clamp((t - .86) / .14, 0, 1);
    cv.style.visibility = c > 0 ? 'visible' : 'hidden'; pp.style.visibility = c > 0 ? 'hidden' : 'visible'; if (c > 0) { cv.style.transform = `perspective(2400px) rotateY(${-a}rad)`; cv.style.filter = `brightness(${1 - .4 * s})`; } else { pp.style.transform = `perspective(2400px) rotateY(${Math.PI - a}rad)`; pp.style.filter = `brightness(${1 - .3 * s})`; pp.style.opacity = 1 - z; }
    clip(c > 0 ? W / 2 : W / 2 * (1 + c) * (1 - z) - 70 * z, (W / 2 - cw) * (1 - r) - 70 * r); t < 1 ? requestAnimationFrame(go) : done();
  }; requestAnimationFrame(go); setTimeout(done, 3000);
}
const ease3 = t => 1 - Math.pow(1 - t, 3);
export function openPages() { reader.hidden = false; if (!pics()) wake(lang); if (pics() && !store.get('zoomtip', 0)) { store.set('zoomtip', 1, false); setTimeout(() => hint('Sách này mở bằng ảnh từng trang nguyên bản. Chạm giữa trang để phóng to, chạm mép để lật.', 8000), 900); } layout(); label(); requestAnimationFrame(() => reader.classList.add('in')); }
export function closePages() { if (away) { at = away.at; save({ at, l: away.l }); settled(); } pen.hold(false); const heardHere = !!voice || !!paused; stop(); if (heardHere) ready(); sleep(); panels(); pick(null); reader.classList.remove('in'); return new Promise(ok => setTimeout(() => { reader.hidden = true; if (pics()) { [fO, fU].forEach(f => plates.show(f, -9, false)); plates.rest(); } ok(); }, calm ? 0 : 420)); }
/* the line where the reader stopped, shown for a moment on the way back to it */
export function glow() { if (!B || reader.hidden || pics()) return; const e = []; for (let i = idxAt(at.c, at.f), n = 0; S[i] && n < 40; i++) for (const x of S[i].e || []) { e.push(x); n += x.textContent.length; } e.forEach(x => x.classList.add('found')); setTimeout(() => e.forEach(x => x.classList.remove('found')), 2600); }
export const refresh = () => { if (!B) return; if (!reader.hidden) return ring(); const a = saved().at; if (a) seek(a.c, a.f); };
addEventListener('keydown', e => { if (plates.looking()) { if (e.key === 'Escape') plates.away(); return; } if (reader.hidden || hold || /INPUT|TEXTAREA/.test(e.target.tagName)) return; const sp = e.key === ' ' && !/BUTTON|SELECT|A/.test(e.target.tagName); if (sp) e.preventDefault(); if (e.key === 'ArrowRight' || e.key === 'PageDown' || sp && !e.shiftKey) { stop(); flip(1); } else if (e.key === 'ArrowLeft' || e.key === 'PageUp' || sp && e.shiftKey) { stop(); flip(-1); } });
