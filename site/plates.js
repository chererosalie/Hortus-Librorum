import { $, el, clamp, picture, drawer } from './base.js';
/* Books that are pictures: scans, and files whose letters are broken. Each page is shown exactly as the owner's
   own file prints it, drawn only when it is near the open spread, so that a heavy scan rests lightly on the tablet. */
let lib = null; const engine = () => lib ||= import('./pdf/pdf.js').then(L => { L.GlobalWorkerOptions.workerSrc = new URL('./pdf/worker.js', import.meta.url).href; return L; }).catch(e => { lib = null; throw e; });
/* open a file without bringing it whole into memory: the reader of PDFs asks for the stretches it needs */
export async function openPdf(blob) {
  const L = await engine(); let broke; const lost = new Promise((_, no) => { broke = no; }); lost.catch(() => {});
  class Shelf extends L.PDFDataRangeTransport { requestDataRange(a, z) { blob.slice(a, z).arrayBuffer().then(b => this.onDataRange(a, new Uint8Array(b)), broke); } }
  const task = L.getDocument({ range: new Shelf(blob.size, null), rangeChunkSize: 1 << 18, disableAutoFetch: true, disableStream: true, isEvalSupported: false }); try { return await Promise.race([task.promise, lost]); } catch (e) { task.destroy().catch(() => {}); throw e; }
}
/* a file is kept in the drawer as stretches of one mebibyte: some tablets refuse to keep it whole, and a page needs only a few */
const CUT = 1 << 20, at = (key, i) => `pdf:${key}:${String(i).padStart(5, '0')}`;
export async function putAway(key, f, tell = () => {}) {
  const n = Math.ceil(f.size / CUT); let i = 0; try { for (; i < n; i++) { await drawer.put('tr', at(key, i), await f.slice(i * CUT, (i + 1) * CUT).arrayBuffer()); if (i % 8 === 0) tell(`Đang cất sách vào kệ, ${Math.round(i / n * 100)}%`); } } catch (e) { for (; i >= 0; i--) await drawer.del('tr', at(key, i)).catch(() => {}); throw e; }
  return { key, size: f.size };
}
const taken = ({ key, size }) => ({ size, slice: (a, z) => ({ arrayBuffer: async () => { z = Math.min(z, size); const i = Math.floor(a / CUT), l = await drawer.range('tr', at(key, i), at(key, Math.floor((z - 1) / CUT))), o = new Uint8Array(z - a); let p = i * CUT; for (const b of l) { const s = Math.max(a, p), e = Math.min(z, p + b.byteLength); if (e > s) o.set(new Uint8Array(b, s - p, e - s), s - a); p += b.byteLength; } if (p < z) throw new Error('missing'); return o.buffer; } }) });
/* the book's own contents, when the file carries them: [[title, page]] */
export async function contentsOf(doc) {
  const o = []; const walk = async (l, deep) => { for (const x of l || []) { if (o.length > 400) return; try { const d = typeof x.dest === 'string' ? await doc.getDestination(x.dest) : x.dest, r = d?.[0], p = typeof r === 'number' ? r + 1 : r ? await doc.getPageIndex(r) + 1 : 0; if (p && x.title?.trim()) o.push([x.title.trim().slice(0, 140), p]); } catch { /* a dead entry */ } if (deep < 1) await walk(x.items, deep + 1); } };
  try { await walk(await doc.getOutline(), 0); } catch { /* none */ } return o.sort((a, b) => a[1] - b[1]);
}
/* the leaves are set twenty at a time; a name page stands before the first, so that odd pages lie on the right as in print */
export const STEP = 20; export const chapters = n => { const c = []; for (let a = 1; a <= n;) { const z = Math.min(n, a + STEP - (a === 1 ? 2 : 1)); c.push([a === z ? `Trang ${a}` : `Trang ${a} đến ${z}`, '', Array.from({ length: z - a + 1 }, (_, i) => a + i)]); a = z + 1; } return c; };

let now = null, doc = null, shots = new Map(), jobs = [], busy = false, box = [0, 0], tint = '#efe3c8';
export const active = () => !!now;
export function use(s) { if (s === now) return; now = s; free(); jobs = []; doc?.then(d => d.destroy()).catch(() => {}); doc = null; }
const free = () => { for (const c of shots.values()) c.width = c.height = 0; shots.clear(); };
const ask = () => doc ||= openPdf(taken(now.file)).catch(e => { doc = null; throw e; });
export function size(w, h) { const k = Math.round(w) + 'x' + Math.round(h); if (box.k === k) return; box = [w, h]; box.k = k; free(); }
async function draw(pg, w, h, most) {
  drawn++; const d = await ask(), p = await d.getPage(pg), v0 = p.getViewport({ scale: 1 }), fit = Math.min(w / v0.width, h / v0.height), k = Math.min(fit * Math.min(devicePixelRatio || 1, 2), Math.sqrt(most / v0.width / v0.height)), v = p.getViewport({ scale: k }), c = el('canvas'); c.width = Math.max(1, Math.round(v.width)); c.height = Math.max(1, Math.round(v.height)); const x = c.getContext('2d', { alpha: false });
  await p.render({ canvasContext: x, viewport: v }).promise; x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'multiply'; x.fillStyle = tint; x.fillRect(0, 0, c.width, c.height); if (grain) { const t = x.createPattern(grain, 'repeat'); t.setTransform?.(new DOMMatrix().scale(k / fit)); x.fillStyle = t; x.fillRect(0, 0, c.width, c.height); } p.cleanup(); c.css = [v0.width * fit, v0.height * fit]; return c;
}
const wanted = pg => document.querySelectorAll(`#stage .plate[data-pg="${pg}"][data-near]`);
function lay(f, c) { let k = f.querySelector('canvas'); if (k && k.shot === c) return; if (!k) f.replaceChildren(k = el('canvas')); k.width = c.width; k.height = c.height; k.style.width = c.css[0] + 'px'; k.style.height = c.css[1] + 'px'; k.getContext('2d', { alpha: false }).drawImage(c, 0, 0); k.shot = c; }
async function work() {
  if (busy) return; busy = true;
  while (jobs.length) { const pg = jobs.shift(), s = now, k = box.k; if (!s) break; if (shots.has(pg)) continue;
    try { const c = await draw(pg, box[0], box[1], 1.7e6); if (s !== now || k !== box.k) { c.width = 0; if (s === now) jobs.push(pg); continue; } shots.set(pg, c); wanted(pg).forEach(f => lay(f, c)); while (shots.size > 7) { const far = [...shots.keys()].reduce((a, b) => Math.abs(b - mid) > Math.abs(a - mid) ? b : a), o = shots.get(far); if (far === pg) { shots.delete(far); break; } shots.delete(far); o.width = 0; } }
    catch (e) { console.warn('page', pg, e?.message); wanted(pg).forEach(f => { f.replaceChildren(el('p', 'note', 'Trang này chưa hiện được.')); }); } }
  /* what has been read of a heavy file is let go now and then */
  if (drawn > 36 && doc && now) { drawn = 0; const d = doc; doc = null; d.then(q => q.destroy()).catch(() => {}); }
  busy = false; if (jobs.length) work();
}
let drawn = 0, mid = 1, grain = null; picture('paper.jpg').then(p => { grain = p; }).catch(() => {});
/* the spread that a layer shows now: fill it, and empty the leaves it has left */
export function show(flow, p, two) {
  if (!now) return; const k = two ? 2 : 1, l = [...flow.children], near = l.slice(p * k, p * k + k); if (!box[0]) return;
  for (const f of l) { const on = near.includes(f); if (!on && f.dataset.near !== undefined) { delete f.dataset.near; const c = f.querySelector('canvas'); if (c) { c.width = c.height = 0; c.remove(); } } if (on && f.dataset.pg) { f.dataset.near = ''; const c = shots.get(+f.dataset.pg); if (c) lay(f, c); } }
}
/* what to draw next: this spread, the one after, the one before */
export function around(pages, last, n) { if (!now || !pages.length) return; const a = pages[0], z = pages[pages.length - 1], l = [...pages]; for (let i = 1; i <= n; i++) l.push(z + i); for (let i = 1; i <= n; i++) l.push(a - i); mid = (a + z) / 2; jobs = l.filter(p => p >= 1 && p <= last && !shots.has(p)); work(); }
export function leaf(pg) { const f = el('figure', 'plate'); f.dataset.pg = pg; f.setAttribute('role', 'img'); f.setAttribute('aria-label', `Trang ${pg}`); return f; }
export function rest() { free(); jobs = []; doc?.then(d => d.destroy()).catch(() => {}); doc = null; }

/* a closer look at one page. Two fingers bring it nearer, one moves it, two quick taps go in and out; when the
   hand rests, the part in view is drawn afresh from the file at the full fineness of the screen. */
const zoom = $('#zoom'), pane = el('div', 'pane'), fine = el('canvas', 'fine'), zbar = el('div', 'bar'), zno = el('span'), arrow = (d, t) => { const b = el('button'); b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`; b.setAttribute('aria-label', t); return b; };
const zp = arrow('M14.500 6 8.500 12l6 6', 'Trang trước'), zn = arrow('m9.500 6 6 6-6 6', 'Trang sau'), zx = arrow('m7 7 10 10M17 7 7 17', 'Đóng trang phóng to'); zno.setAttribute('role', 'status'); zbar.append(zp, zno, zn, zx); zoom.append(pane, fine, zbar);
let zpg = 0, zs = 1, zx0 = 0, zy0 = 0, zw = 1, zh = 1, zrun = 0, zt = 0, zanim = 0, last = 0, moved = () => {}; export const onLeft = f => { moved = f; };
const fingers = new Map(), most = () => Math.max(5, 2400 / zw); let pinch = null, tap = null, vel = [0, 0], vt = 0;
/* the page never leaves the screen: smaller than it, it stands in the middle */
function hold(soft) { const W = innerWidth, H = innerHeight, w = zw * zs, h = zh * zs, k = soft ? .35 : 1, x = w <= W ? (W - w) / 2 : clamp(zx0, W - w, 0), y = h <= H ? (H - h) / 2 : clamp(zy0, H - h, 0); zx0 += (x - zx0) * k; zy0 += (y - zy0) * k; }
const pose = () => { pane.style.transform = `translate3d(${zx0}px,${zy0}px,0) scale(${zs})`; };
const stir = () => { clearTimeout(zt); fine.style.opacity = 0; zrun++; }, settle = () => { clearTimeout(zt); zt = setTimeout(sharpen, 140); };
const dye = (x, c, k) => { x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'multiply'; x.fillStyle = tint; x.fillRect(0, 0, c.width, c.height); };
async function sharpen() {
  const run = ++zrun, pg = zpg; if (zoom.hidden || !now) return; const r = Math.min(devicePixelRatio || 1, 2), x0 = Math.max(0, zx0), y0 = Math.max(0, zy0), x1 = Math.min(innerWidth, zx0 + zw * zs), y1 = Math.min(innerHeight, zy0 + zh * zs); if (x1 - x0 < 8 || y1 - y0 < 8) return;
  try { const d = await ask(), p = await d.getPage(pg), v0 = p.getViewport({ scale: 1 }), k = zw * zs / v0.width * r, c = el('canvas'); c.width = Math.round((x1 - x0) * r); c.height = Math.round((y1 - y0) * r); await p.render({ canvasContext: c.getContext('2d', { alpha: false }), viewport: p.getViewport({ scale: k, offsetX: (zx0 - x0) * r, offsetY: (zy0 - y0) * r }) }).promise; if (run !== zrun || pg !== zpg) { c.width = 0; return; }
    dye(c.getContext('2d'), c); fine.width = c.width; fine.height = c.height; fine.style.cssText = `left:${x0}px;top:${y0}px;width:${x1 - x0}px;height:${y1 - y0}px;opacity:1`; fine.getContext('2d', { alpha: false }).drawImage(c, 0, 0); c.width = 0; } catch { /* the first drawing stays */ }
}
function glide(s, x, y, ms = 300) { stir(); cancelAnimationFrame(zanim); const a = [zs, zx0, zy0], t0 = performance.now(), keep = [zs, zx0, zy0]; [zs, zx0, zy0] = [s, x, y]; hold(); const b = [zs, zx0, zy0]; [zs, zx0, zy0] = keep; (function f(n) { const t = clamp((n - t0) / ms, 0, 1), e = 1 - Math.pow(1 - t, 3); zs = a[0] * Math.pow(b[0] / a[0], e); zx0 = a[1] + (b[1] - a[1]) * e; zy0 = a[2] + (b[2] - a[2]) * e; pose(); if (t < 1) zanim = requestAnimationFrame(f); else settle(); })(t0); }
/* keep the point under the finger where it is */
const about = (s, px, py) => [s, px - (px - zx0) * s / zs, py - (py - zy0) * s / zs];
async function bringUp(pg, fx, fy, near) {
  zpg = pg; stir(); zno.textContent = `Trang ${pg}`; zp.disabled = pg <= 1; zn.disabled = pg >= now.pages; const seen = shots.get(pg), H = innerHeight - 8, W = innerWidth - 8;
  const fit = (w, h) => { const k = Math.min(W / w, H / h); zw = w * k; zh = h * k; pane.style.width = zw + 'px'; pane.style.height = zh + 'px'; }; if (seen) { const c = el('canvas'); c.width = seen.width; c.height = seen.height; c.getContext('2d', { alpha: false }).drawImage(seen, 0, 0); fit(seen.css[0], seen.css[1]); pane.replaceChildren(c); } else pane.replaceChildren(el('p', '', 'Đang mở trang'));
  const go = () => { zs = 1; zx0 = zy0 = 0; hold(); pose(); if (near) glide(...about(clamp(innerWidth * .94 / zw, 1.35, 2.6), zx0 + fx * zw, zy0 + fy * zh), 420); else settle(); }; if (seen) go();
  try { const c = await draw(pg, W, H, 3.6e6); if (zoom.hidden || zpg !== pg) { c.width = 0; return; } c.removeAttribute('style'); if (!seen) fit(c.css[0], c.css[1]); const o = pane.firstChild; pane.replaceChildren(c); if (o?.width) o.width = 0; if (!seen) go(); } catch { if (zpg === pg && !seen) pane.replaceChildren(el('p', '', 'Trang này chưa mở được.')); }
}
export function look(pg, fx = .5, fy = .3) { if (!now) return; zoom.hidden = false; zoom.classList.toggle('dem', $('#reader').classList.contains('dem')); void zoom.offsetWidth; zoom.classList.add('in'); last = pg; bringUp(pg, fx, fy, true); }
export function away() { if (zoom.hidden) return; stir(); cancelAnimationFrame(zanim); fingers.clear(); pinch = null; zoom.classList.remove('in'); if (zpg !== last) moved(zpg); setTimeout(() => { if (zoom.classList.contains('in')) return; zoom.hidden = true; const c = pane.querySelector('canvas'); if (c) c.width = 0; fine.width = 0; pane.replaceChildren(); }, 260); }
const leafOver = d => { const p = zpg + d; if (now && p >= 1 && p <= now.pages) bringUp(p, .5, 0, false); }; zp.onclick = () => leafOver(-1); zn.onclick = () => leafOver(1); zx.onclick = away;
zoom.onpointerdown = e => { if (zbar.contains(e.target)) return; e.preventDefault(); zoom.setPointerCapture(e.pointerId); cancelAnimationFrame(zanim); stir(); fingers.set(e.pointerId, [e.clientX, e.clientY]); vel = [0, 0]; vt = performance.now(); if (fingers.size === 2) { const [a, b] = [...fingers.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, s: zs, m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; tap = null; } else if (fingers.size === 1) tap = { x: e.clientX, y: e.clientY, t: performance.now(), dx: 0, two: tap && performance.now() - tap.up < 320 && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 34 }; };
zoom.onpointermove = e => { const q = fingers.get(e.pointerId); if (!q) return; const dx = e.clientX - q[0], dy = e.clientY - q[1]; fingers.set(e.pointerId, [e.clientX, e.clientY]);
  if (pinch && fingers.size >= 2) { const [a, b] = [...fingers.values()], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], s = clamp(pinch.s * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch.d, .8, most()); zx0 += m[0] - pinch.m[0]; zy0 += m[1] - pinch.m[1]; [zs, zx0, zy0] = about(s, ...m); pinch.m = m; }
  else if (fingers.size === 1) { const n = performance.now(), k = Math.max(4, n - vt); vt = n; vel = [vel[0] * .6 + dx / k * .4, vel[1] * .6 + dy / k * .4]; if (tap) { tap.dx = e.clientX - tap.x; if (Math.hypot(tap.dx, e.clientY - tap.y) > 9) tap.far = true; } zx0 += dx; if (zh * zs > innerHeight) zy0 += dy; } pose(); };
const lift = e => { if (!fingers.delete(e.pointerId)) return; if (pinch) { if (fingers.size < 2) { pinch = null; tap = null; if (zs < 1) glide(1, 0, 0, 260); else glide(zs, zx0, zy0, 200); } return; } if (!tap) return settle();
  if (!tap.far && performance.now() - tap.t < 350) { if (tap.two) { tap = null; zs > 1.15 ? glide(1, 0, 0) : glide(...about(2.4, e.clientX, e.clientY)); return; } tap.up = performance.now(); return settle(); }
  if (zs < 1.05 && Math.abs(tap.dx) > 70) { const d = tap.dx < 0 ? 1 : -1; tap = null; zx0 = 0; hold(); pose(); return leafOver(d); } tap = null; const quiet = performance.now() - vt > 90, k = quiet ? 0 : 190; glide(zs, zx0 + vel[0] * k, zy0 + vel[1] * k, quiet ? 180 : 520); }; zoom.onpointerup = zoom.onpointercancel = lift;
zoom.addEventListener('wheel', e => { e.preventDefault(); stir(); cancelAnimationFrame(zanim); if (e.ctrlKey || !e.shiftKey && zs <= 1.02) [zs, zx0, zy0] = about(clamp(zs * Math.exp(-e.deltaY * .0022), 1, most()), e.clientX, e.clientY); else { zx0 -= e.deltaX; zy0 -= e.deltaY; } hold(); pose(); settle(); }, { passive: false }); addEventListener('resize', () => { if (!zoom.hidden) bringUp(zpg, .5, .3, false); });
export const looking = () => !zoom.hidden;
/* the words of the pages, when the file carries them. tell(page, text) for each */
export async function wordsOf(tell, alive) { const s = now, d = await ask(); for (let p = 1; p <= d.numPages && alive() && s === now; p++) { try { const g = await d.getPage(p), t = await g.getTextContent(); tell(p, t.items.map(i => i.str + (i.hasEOL ? ' ' : '')).join('').replace(/\s+/g, ' ')); g.cleanup(); } catch { tell(p, ''); } } }
export const place = (r, e) => [clamp((e.clientX - r.left) / r.width, 0, 1), clamp((e.clientY - r.top) / r.height, 0, 1)];
