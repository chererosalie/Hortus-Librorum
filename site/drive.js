import { byNo, own, editions } from './library.js';
import { drawer } from './base.js';
import { parse, shelve } from './own.js';
/* Books that stand on the shelf but whose pages rest in the owner's own Drive. A book is brought down the
   first time it is opened, through the owner's own connection, and kept on this device from then on. */
const SERVER = 'Google Drive', TOOL = 'download_file_content'; let mcp = null, asked = null;
const link = () => asked ||= Promise.race([window.claude?.use ? window.claude.use('mcp').catch(() => null) : null, new Promise(r => setTimeout(() => r(null), 20000))]).then(m => { if (!m) asked = null; return mcp = m; });
const light = f => f.small || (!f.big ? f : null);
/* the file to bring for this book now, if there is one that can be read as text */
export const files = n => (byNo[n]?.dr || []).map(f => ({ l: f.l, ...light(f), ok: !!light(f), src: f })).filter(f => f.ok && f.id);
export const drivable = n => !own.has(n) && files(n).length > 0;
export const page = n => { const f = byNo[n]?.dr?.[0]; return f ? `https://drive.google.com/file/d/${encodeURIComponent(f.id)}/view` : ''; };
export const why = n => { const f = byNo[n]?.dr?.[0]; return !f || light(f) ? '' : 'big'; };
/* one word for every list: can this book be opened now, and if not, what is missing */
export const status = n => own.has(n) || byNo[n]?.r ? ['now', own.has(n) ? 'Bản của bạn, mở được ngay' : 'Mở được ngay'] : drivable(n) ? ['now', 'Mở được, lấy từ Drive của bạn'] : why(n) ? ['pick', 'File nặng, bạn chọn file một lần'] : ['none', 'Chưa có file'];
/* will it open as page pictures? */
export const scanned = n => { const l = files(n), f = l.find(f => f.l === 'vi') || l[0]; return !!f && !!(f.src.scan || f.src.bad) && !f.src.small; };
export const heavy = () => Object.values(byNo).filter(b => !own.has(b.n) && why(b.n) === 'big');
const say = m => Object.assign(new Error(m), { told: true });
function told(e) {
  const c = e?.code || '', t = String(e?.message || ''); if (e?.told) return e;
  if (/not_connected|needs_auth|unauth/.test(c)) return say('Google Drive chưa được nối với tài khoản này. Bạn nối Google Drive trong phần kết nối của Claude rồi mở lại sách.');
  if (/denied|declined|consent|forbidden|policy/.test(c)) return say('Bạn chưa cho phép phòng đọc lấy sách từ Drive. Bấm Mở sách lần nữa để cho phép.');
  if (/10 MB|limit|too large/i.test(t)) return say('File này nặng hơn mức Drive cho lấy. Bạn tải file về máy rồi chọn file ở đây.');
  if (/not found|404/i.test(t)) return say('Không còn thấy file này trong Drive của bạn.'); return say('Chưa lấy được sách từ Drive. Kiểm tra mạng rồi thử lại.');
}
const bin = s => { s = s.replace(/-/g, '+').replace(/_/g, '/'); const t = atob(s), o = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) o[i] = t.charCodeAt(i); return o; };
function body(r) {
  for (const c of r?.content || []) if (c?.resource?.blob) return bin(c.resource.blob); let p = r?.payload; for (const c of [p, ...(r?.content || []).map(c => c?.text)]) { let q = c; if (typeof q === 'string') { try { q = JSON.parse(q); } catch { continue; } } if (typeof q?.content === 'string' && q.content.length > 400) return bin(q.content); if (typeof q?.blob === 'string') return bin(q.blob); } return null;
}
const busy = {};
/* -> true when the book now rests on this device */
export function bring(n, tell = () => {}) { return busy[n] ||= go(n, tell).finally(() => { delete busy[n]; }); }
async function go(n, tell) {
  const have = own.has(n) ? Object.keys(editions(await drawer.get('own', n).catch(() => null))) : []; const all = files(n), f = all.find(f => f.l === 'vi') || all[0]; if (!f || have.length) return have.length > 0;
  tell('Đang nối với Google Drive của bạn'); const m = mcp || await link(); if (!m) throw say('Phòng đọc chưa nối được với Google Drive của bạn. Mở phòng trong ứng dụng Claude rồi thử lại.');
  tell(`Đang lấy sách từ Drive${f.mb ? `, ${String(f.mb).replace('.', ',')} MB` : ''}`); let r; try { r = await m.callTool(SERVER, TOOL, { fileId: f.id }); } catch (e) { console.error(e); throw told(e); }
  const b = body(r); if (!b) throw say('Drive trả lời nhưng không kèm nội dung sách. Bạn tải file về máy rồi chọn file ở đây.'); tell('Đang mở sách'); const k = await parse(new File([b], byNo[n].t + '.' + (f.f || 'pdf')), tell, { pics: (f.src.scan || f.src.bad) && !f.src.small, l: f.l, n }); await shelve(n, k, tell); return true;
}
