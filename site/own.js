import { $, el, drawer, calm, store } from './base.js';
import { byNo, groups, own, editions, known, pictures } from './library.js';
import { openPdf, contentsOf, putAway } from './plates.js';
/* The owner's own files: read here in the page, matched to their place on the shelf, kept on this device. */
const box = $('#own'), list = $('#ownl'), pick = $('#ownf'); let want = 0, changed = () => {}, readNow = () => {};
export const wire = (a, b) => { changed = a; readNow = b; };
const dec = new TextDecoder(), VI = /[ăâđêôơưĂÂĐÊÔƠƯ\u1EA0-\u1EF9]/g, count = s => s.split(/\s+/).length;
const fail = m => Object.assign(new Error(m), { told: true });

/* a zip reader small enough to live in the page */
async function unzip(buf) {
  const v = new DataView(buf); let e = buf.byteLength - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw fail('File EPUB bị hỏng hoặc tải chưa xong.');
  const map = {}; let p = v.getUint32(e + 16, true); for (let n = v.getUint16(e + 10, true); n-- && v.getUint32(p, true) === 0x02014b50;) { const m = v.getUint16(p + 10, true), z = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), o = v.getUint32(p + 42, true); map[dec.decode(new Uint8Array(buf, p + 46, nl))] = [m, z, o]; p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true); }
  return { map, async text(k) { const f = map[k] || map[decodeURIComponent(k)]; if (!f) return ''; const [m, z, o] = f, d = new Uint8Array(buf, o + 30 + v.getUint16(o + 26, true) + v.getUint16(o + 28, true), z); return dec.decode(m ? await new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer() : d); } };
}
const xml = (s, t) => new DOMParser().parseFromString(s, t), join = (a, b) => { const o = a.split('/').slice(0, -1); for (const x of b.split('#')[0].split('/')) x === '..' ? o.pop() : x !== '.' && o.push(x); return o.join('/'); };
const all = (d, n) => [...d.getElementsByTagNameNS('*', n)], squeeze = s => s.replace(/[\u00ad\u200b]/g, '').replace(/[ \t\r\f\u00a0]+/g, ' ').replace(/ ?\n ?/g, '\n').trim();
const BLOCK = 'p,li,h1,h2,h3,h4,h5,blockquote,pre,dd,dt,div,td,figcaption';
function paras(body) {
  const o = []; body.querySelectorAll('script,style,svg,img,nav,sup a[href*="#"],a[epub\\:type=noteref]').forEach(e => e.remove()); body.querySelectorAll('br').forEach(b => b.replaceWith('\u2028'));
  for (const e of body.querySelectorAll(BLOCK)) { if (e.querySelector(BLOCK)) continue; const t = squeeze(e.textContent.replace(/\s*\n\s*/g, ' ').replace(/\s*\u2028\s*/g, '\n')); if (t) o.push([/^H[1-5]$/i.test(e.tagName) ? 1 : 0, t]); }
  if (!o.length) { const t = squeeze(body.textContent); if (t) o.push([0, t]); } return o;
}
async function epub(buf) {
  const z = await unzip(buf); if (z.map['META-INF/rights.xml'] || /EncryptedKey|adept|fairplay/i.test(await z.text('META-INF/encryption.xml'))) throw fail('File này có khoá chống sao chép của nơi bán, nên không ứng dụng đọc nào khác mở được. Bạn cần bản không khoá.');
  const root = all(xml(await z.text('META-INF/container.xml'), 'text/xml'), 'rootfile')[0]?.getAttribute('full-path'); if (!root) throw fail('File EPUB này thiếu phần chỉ dẫn, không mở được.');
  const opf = xml(await z.text(root), 'text/xml'), meta = n => all(opf, n)[0]?.textContent.trim() || '', items = Object.fromEntries(all(opf, 'item').map(i => [i.getAttribute('id'), i])), names = {};
  const toc = all(opf, 'item').find(i => /\bnav\b/.test(i.getAttribute('properties') || '')) || all(opf, 'item').find(i => /ncx/.test(i.getAttribute('media-type')));
  if (toc) { const f = join(root, toc.getAttribute('href')), d = xml(await z.text(f), /ncx/.test(toc.getAttribute('media-type')) ? 'text/xml' : 'text/html'); if (d.querySelector('nav')) d.querySelectorAll('nav a[href]').forEach(a => { const k = join(f, a.getAttribute('href')); names[k] ||= squeeze(a.textContent); }); else all(d, 'navPoint').forEach(n => { const s = all(n, 'content')[0]?.getAttribute('src'), k = s && join(f, s); if (k) names[k] ||= squeeze(all(n, 'text')[0]?.textContent || ''); }); }
  const ch = []; for (const r of all(opf, 'itemref')) { const it = items[r.getAttribute('idref')]; if (!it || !/html/.test(it.getAttribute('media-type')) || /\bnav\b/.test(it.getAttribute('properties') || '')) continue; const f = join(root, it.getAttribute('href')), ps = paras(xml(await z.text(f), 'text/html').body); if (!ps.length) continue; const name = names[f] || names[decodeURIComponent(f)]; if (name || !ch.length || ps[0][0]) ch.push([name || (ps[0][0] ? ps[0][1] : ''), '', []]); const c = ch[ch.length - 1]; ps.forEach(([h, t], i) => { if (i < 3 && h && t.toLowerCase() === c[0].toLowerCase()) return; c[2].push(t); }); }
  return { title: meta('title'), author: meta('creator'), ch };
}
async function pdf(f, tell, as = {}) {
  let d; try { d = await openPdf(f); } catch (e) { throw fail(e?.name === 'PasswordException' ? 'File PDF này có đặt mật khẩu nên chưa mở được.' : 'File PDF này bị hỏng hoặc tải chưa xong.'); }
  const mine = as.l ? null : known1(f, d.numPages), show = as.pics || mine?.f.scan || mine?.f.bad, plates = async info => { tell('Đang xếp các trang ảnh'); const o = { title: info.Title || '', author: info.Author || '', ch: [], scan: { pages: d.numPages, toc: await contentsOf(d) }, blob: f, l: as.l || mine?.f.l, n: mine?.n }; d.destroy(); return o; };
  const info = (await d.getMetadata().catch(() => null))?.info || {}, P = []; if (show) return plates(info);
  for (let n = 1; n <= d.numPages; n++) { if (n % 10 === 1) tell(`Đang đọc trang ${n} trên ${d.numPages}`); const pg = await d.getPage(n), c = await pg.getTextContent(), H = pg.view[3], rows = []; for (const i of c.items) { if (!i.str) continue; const y = i.transform[5], x = i.transform[4], h = Math.abs(i.transform[3]) || i.height || 10; let r = rows[rows.length - 1]; if (!r || Math.abs(r.y - y) > h * .5) rows.push(r = { y, x, h, t: '', e: x }); else if (i.str.trim() && x - r.e > h * .18 && !/\s$/.test(r.t)) r.t += ' '; r.t += i.str; r.e = x + i.width; r.h = Math.max(r.h, h); } P.push({ H, rows: rows.filter(r => r.t.trim()).map(r => ({ ...r, t: squeeze(r.t) })) }); pg.cleanup(); }
  const chars = P.reduce((n, p) => n + p.rows.reduce((a, r) => a + r.t.length, 0), 0); /* no letters, or letters that stand for nothing: the pages themselves are shown */
  const odd = P.reduce((n, p) => n + p.rows.reduce((a, r) => a + (r.t.match(/[\uE000-\uF8FF\uFFFD]/g) || []).length, 0), 0); if (chars < d.numPages * 60 || odd > chars * .03) return plates(info);
  /* running heads and page numbers repeat in the same place */
  const seen = {}, key = t => t.replace(/\d+/g, '#').toLowerCase(); const edge = (p, r) => { const ys = p.rows.map(x => x.y); return r.y >= Math.max(...ys) - 2 || r.y <= Math.min(...ys) + 2 || r.y > p.H * .93 || r.y < p.H * .07; }; P.forEach(p => p.rows.forEach(r => { if (r.edge = edge(p, r)) seen[key(r.t)] = (seen[key(r.t)] || 0) + 1; })); const bad = r => r.edge && (/^[\divxlc\s.–-]{1,8}$/i.test(r.t) || seen[key(r.t)] > Math.max(3, P.length * .06));
  const hs = P.flatMap(p => p.rows.map(r => Math.round(r.h * 2) / 2)).sort((a, b) => a - b), mid = hs[hs.length >> 1], gaps = []; P.forEach(p => p.rows.forEach((r, i) => { const n = p.rows[i + 1]; if (n && r.y > n.y) gaps.push(r.y - n.y); })); gaps.sort((a, b) => a - b); const lead = gaps[gaps.length >> 1] || mid * 1.3;
  const out = [], heads = []; let cur = '', last = null; const end = () => { if (cur.trim()) out.push([0, cur.trim()]); cur = ''; };
  for (const p of P) { const rs = p.rows.filter(r => !bad(r)); const lefts = rs.map(r => Math.round(r.x)).sort((a, b) => a - b), left = lefts[lefts.length >> 2] || 0, right = Math.max(...rs.map(r => r.e), 0); let py = null;
    for (const r of rs) { const big = (r.h > mid * 1.22 || /^(chương|phần|chapter|part|book)\s+([\divxlc]+|một|hai|ba|bốn|năm|sáu|bảy|tám|chín|mười|one|two|three|four|five)\b/i.test(r.t)) && r.t.length < 90; if (big) { end(); const o = out[out.length - 1]; if (o && o[0] && last === 'h') o[1] += ' ' + r.t; else out.push([1, r.t]); last = 'h'; py = r.y; continue; }
      const gap = py !== null && py - r.y > lead * 1.45, ind = r.x - left > mid * .9 && r.x - left < mid * 6, done = /[.?!…:”"»)]$/.test(cur); if (cur && (gap || (ind && done) || (done && last !== null && last < right - mid * 5))) end(); cur = /[a-zà-ỹ]-$/i.test(cur) && /^[a-zà-ỹ]/.test(r.t) ? cur.slice(0, -1) + r.t : cur + (cur ? ' ' : '') + r.t; last = r.e; py = r.y; } }
  end(); d.destroy(); return { title: info.Title || '', author: info.Author || '', ch: split(out), n: mine?.n, l: mine?.f.l };
}
/* headings make chapters; without them the text is cut into even parts */
function split(rows) {
  const ch = []; let c = null, w = 0; for (const [h, t] of rows) { if (h && (!c || w > 120)) { ch.push(c = [t, '', []]); w = 0; continue; } if (!c || (w > 4600 && !h)) { ch.push(c = ['', '', []]); w = 0; } c[2].push(t); w += count(t); }
  return ch;
}
const txt = buf => { let t; try { t = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { const b = new Uint8Array(buf); t = new TextDecoder(b[0] === 255 && b[1] === 254 ? 'utf-16le' : b[0] === 254 && b[1] === 255 ? 'utf-16be' : 'windows-1258').decode(buf); } t = t.replace(/^\ufeff/, '').replace(/\r\n?/g, '\n').normalize('NFC'); const wrap = /\n\s*\n/.test(t); return { title: '', author: '', ch: split((wrap ? t.split(/\n\s*\n+/) : t.split('\n')).map(p => squeeze(p.replace(/\s*\n\s*/g, ' '))).filter(Boolean).map(p => [/^(chương|phần|chapter|part)\s+\S+/i.test(p) && p.length < 90 ? 1 : 0, p])) }; };

/* a file from the owner's Drive is known by its weight and its number of pages */
function known1(f, pages) { const mb = (f.size / 1048576).toFixed(1), hit = Object.values(byNo).flatMap(b => (b.dr || []).filter(x => (+x.mb).toFixed(1) === mb && x.p === pages).map(x => ({ n: b.n, f: x }))); return hit.length === 1 ? hit[0] : null; }
/* which book of the house is it? */
const plain = s => (s || '').toLowerCase().replace(/đ/g, 'd').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim(), STOP = new Set('the a an of and in on to for la cua va nhung mot cac book sach ebook pdf epub full'.split(' ')), toks = s => plain(s).split(' ').filter(w => w && !STOP.has(w));
function guess(name, b) {
  const hay = ` ${plain(name.replace(/\.\w+$/, ''))} | ${plain(b.title)} | ${plain(b.author)} | ${plain(b.ch.slice(0, 3).map(c => c[0] + ' ' + c[2].slice(0, 12).join(' ')).join(' ').slice(0, 1500))} `, head = ` ${plain(name.replace(/\.\w+$/, ''))} | ${plain(b.title)} `; let best = [0, 0], second = 0;
  for (const m of Object.values(byNo)) { let s = 0; for (const t of [m.t, ...(m.v || '').split(/[,;/(]| hoặc /)]) { const w = toks(t); if (!w.length) continue; const p = w.join(' '), h = ` ${toks(head).join(' ')} `; let k = h.includes(` ${p} `) ? 4 + w.length : 0; if (!k && w.length > 1) { const f = w.filter(x => h.includes(` ${x} `)).length / w.length; if (f > .74) k = 3 * f + w.length * .3; } if (!k && w.length > 1 && ` ${toks(hay).join(' ')} `.includes(` ${p} `)) k = 2.5 + w.length * .4; if (w.length === 1 && k) k = 3.2; s = Math.max(s, k); } const a = toks(m.a).filter(w => w.length > 2); if (s && a.length) { const f = a.filter(x => hay.includes(` ${x} `)).length / a.length; s += f * 3; } if (s > best[0]) { second = best[0]; best = [s, m.n]; } else if (s > second) second = s; }
  return best[0] >= 4 && best[0] - second > .6 ? best[1] : 0;
}
function lang(ch) { const s = ch.slice(0, 12).map(c => c[2].slice(0, 30).join(' ')).join(' ').slice(0, 20000); return (s.match(VI) || []).length > s.length * .04 ? 'vi' : 'en'; }

/* file a parsed book under its number, on this device */
export async function shelve(n, b, tell) { const m = byNo[n]; const l = b.l && b.l !== 'fr' ? b.l : b.scan ? /[àáảãạăâđèéẻẽẹêìíỉĩịòóỏõọôơùúủũụưỳýỷỹỵ]/i.test(b.file + b.title) || m.l === 'vi' ? 'vi' : 'en' : lang(b.ch), had = editions(own.has(n) ? await drawer.get('own', n).catch(() => null) : null), eds = { ...had, [l]: b.scan ? { scan: { ...b.scan, file: await putAway(`${n}-${l}`, b.blob, tell) }, file: b.file } : { ch: b.ch, file: b.file } }; await drawer.put('own', n, { eds, t: Date.now() }); known(n, [...Object.keys(eds), ...(m.r ? [m.l === 'vi' ? 'vi' : 'en'] : [])]); pictures(n, Object.keys(eds).filter(k => eds[k].scan)); navigator.storage?.persist?.().catch(() => {}); await clearTr(n); own.add(n); return l; }
async function keep(n, b, row) { const m = byNo[n], l = await shelve(n, b, t => { row.lastChild.textContent = t; }); row.className = 'f ok'; row.lastChild.textContent = ''; row.lastChild.append(`Đã xếp bản tiếng ${l === 'vi' ? 'Việt' : 'Anh'}${b.scan ? ', dạng ảnh từng trang,' : ''} vào ${n > 150 ? 'cuốn' : `số ${n},`} ${m.t}. `); const r = el('button', '', 'Đọc ngay'); r.onclick = () => { shut(); readNow(n); }; row.lastChild.append(r); changed(n); }
async function clearTr(n) { for (const k of await drawer.keys('tr')) if (String(k).startsWith(n + ':')) await drawer.del('tr', k); }
function choose(b, row) { row.className = 'f ask'; const s = row.lastChild; s.textContent = 'Đây là cuốn nào trên kệ? '; const q = el('select'); q.append(new Option('Chọn cuốn sách', '')); groups.forEach(g => { const o = el('optgroup'); o.label = g.g; g.b.forEach(m => o.append(new Option(`${m.n}. ${m.t}`, m.n))); q.append(o); }); { const o = el('optgroup'); o.label = 'Kho sách của bạn'; Object.values(byNo).filter(m => m.n > 1000).sort((x, y) => x.t.localeCompare(y.t, 'vi')).forEach(m => o.append(new Option(m.t, m.n))); q.append(o); } q.setAttribute('aria-label', 'Chọn cuốn sách'); q.onchange = () => q.value && keep(+q.value, b, row).catch(e => tellErr(e, row)); s.append(q); }
const tellErr = (e, row) => { row.className = 'f bad'; row.lastChild.textContent = e?.told ? e.message : e?.name === 'QuotaExceededError' ? 'Máy đã hết chỗ lưu cho trang này.' : 'Chưa đọc được file này.'; if (!e?.told) console.error(e); };
export async function parse(f, tell = () => {}, as) {
  const h = new Uint8Array(await f.slice(0, 5).arrayBuffer()), sig = String.fromCharCode(...h); let b;
  if (sig.startsWith('PK')) b = await epub(await f.arrayBuffer()); else if (sig === '%PDF-') b = await pdf(f, tell, as); else if (/\.(mobi|azw3?|prc)$/i.test(f.name)) throw fail('File kiểu Kindle chưa mở được ở đây. Hãy dùng bản EPUB, PDF hoặc TXT của cuốn này.'); else if (/\.(txt|md)$/i.test(f.name) || f.type === 'text/plain') b = txt(await f.arrayBuffer()); else throw fail('Chỉ đọc được EPUB, PDF và TXT.');
  b.file = f.name; if (b.scan) return b; b.ch = b.ch.filter(c => c[2].length); b.ch.forEach((c, i) => { c[0] = c[0].slice(0, 140) || `Phần ${i + 1}`; }); if (b.ch.reduce((n, c) => n + c[2].length, 0) < 3) throw fail('File này gần như không có chữ để đọc.'); return b;
}
export async function take(files) {
  const n0 = files.length === 1 ? want : 0; want = 0; const rows = [...files].map(f => { const r = el('div', 'f'); r.append(el('b', '', f.name), el('span', '', 'Đang chờ')); list.prepend(r); return [f, r]; });
  for (const [f, row] of rows) { const tell = t => { row.lastChild.textContent = t; }; tell('Đang mở'); try { const b = await parse(f, tell), n = n0 || b.n || guess(f.name, b); if (n) await keep(n, b, row); else choose(b, row); } catch (e) { tellErr(e, row); } }
}
export function openOwn(n = 0) { want = n; box.hidden = false; $('#ownp').textContent = n ? `Chọn file cho “${byNo[n].t}”` : 'Chọn file'; waiting(n); $('#cat').classList.add('up'); void box.offsetWidth; box.classList.add('in'); }
export function shut() { box.classList.remove('in'); $('#cat').classList.remove('up'); setTimeout(() => { box.hidden = true; }, calm ? 0 : 400); }
$('#ownx').onclick = shut; $('#ownp').onclick = () => pick.click(); pick.onchange = () => { const f = [...pick.files]; pick.value = ''; if (f.length) take(f); };
/* heavy files that Drive does not hand over: they are fetched once by hand, as many at a time as wished */
let heavy = () => []; export const heavies = f => { heavy = f; };
function waiting(n) {
  const l = heavy(), d = $('#ownbig'); d.hidden = !l.length || (n && !l.some(b => b.n === n)); if (d.hidden) return; d.open = !!n; const one = l.find(b => b.n === n); $('#ownbig summary').textContent = n ? 'Cách lấy file này từ Drive' : `${l.length} cuốn trong Drive nặng trên 10 MB, cần chọn file một lần`;
  const u = $('#ownbig ul'); u.replaceChildren(...(one ? [one] : l.sort((a, b) => a.t.localeCompare(b.t, 'vi'))).map(b => { const i = el('li'), a = el('a', '', b.t); a.href = `https://drive.google.com/file/d/${encodeURIComponent(b.dr[0].id)}/view`; a.target = '_blank'; a.rel = 'noopener'; i.append(a, el('small', '', ` ${Math.round(b.dr[0].mb)} MB`)); return i; }));
}
