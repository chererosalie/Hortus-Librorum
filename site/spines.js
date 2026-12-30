import { picture } from './base.js';
/* The binder. Every spine and every plain cover is tooled here, on the device: leather, raised bands,
   gold rules, a title large enough to read from the floor, and the stars of the hundred core books. */
const LEATHER = { oxblood: '#5a1a17', green: '#1d3f30', navy: '#1c2d4d', tan: '#643a1a', black: '#241f1e', plum: '#43223f', teal: '#17444a', ochre: '#5f4215', wine: '#651c30', slate: '#36424e', moss: '#465021', brown: '#4b2c1a', rust: '#74331a', ink: '#2b2a4c' };
export const GOLD = '#e6bd6c';
let grain = null; export const tools = Promise.all([picture('tex/leather.webp').then(i => { grain = i; }).catch(() => {}), ...['600 40px CG', '40px Lora'].map(f => document.fonts.load(f, 'Aạ ế').catch(() => {}))]);
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), mix = (c, k) => `rgb(${rgb(c).map(v => Math.round(Math.max(0, Math.min(255, v * k)))).join()})`;
export const hash = n => { let h = (n * 2654435761) >>> 0; h ^= h >>> 15; h = (h * 2246822519) >>> 0; h ^= h >>> 13; return (h >>> 0) / 4294967296; };
/* one leather for a subject, with a calmer one among them now and then */
export const leatherOf = b => { if (b.col) return b.col; const h = hash(b.n + 13); return LEATHER[h < .16 ? 'brown' : h < .27 ? 'black' : b.c] || LEATHER.brown; };
function hide(x, X, Y, W, H, c, seed) {
  x.save(); x.beginPath(); x.rect(X, Y, W, H); x.clip(); x.fillStyle = c; x.fillRect(X, Y, W, H);
  if (grain) { x.globalCompositeOperation = 'overlay'; x.globalAlpha = .75; const s = 420, ox = -Math.floor(seed * 380), oy = -Math.floor(hash(seed * 1e6 | 0) * 380); for (let j = oy; j < H; j += s) for (let i = ox; i < W; i += s) x.drawImage(grain, X + i, Y + j, s, s); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; }
  x.restore();
}
/* words set in lines, as large as the space allows */
/* the back of a book names the author alone; who translated or edited it stands on the card */
const plain = a => a.replace(/\s*\([^)]*\)\s*$/, '') || a;
function fit(x, t, len, wide, face, big, small, most, lead = 1.06) {
  const ws = t.split(/\s+/); let best = null;
  for (let s = big; s >= small; s -= 1) {
    x.font = face.replace('#', s); const L = []; let cur = ''; for (const w of ws) { const q = cur ? cur + ' ' + w : w; if (x.measureText(q).width > len && cur) { L.push(cur); cur = w; } else cur = q; } L.push(cur);
    if (L.length <= most && L.length * s * lead <= wide && L.every(l => x.measureText(l).width <= len)) { /* even the lines out */ if (L.length > 1) { let lo = Math.max(...ws.map(w => x.measureText(w).width)), hi = len; for (let k = 0; k < 9; k++) { const m = (lo + hi) / 2, M = []; let c = ''; for (const w of ws) { const q = c ? c + ' ' + w : w; if (x.measureText(q).width > m && c) { M.push(c); c = w; } else c = q; } M.push(c); if (M.length <= L.length) { hi = m; best = M; } else lo = m; } } return { s, L: best || L }; }
  }
  /* too long at any size: the last line ends with an ellipsis */
  x.font = face.replace('#', small); const L = []; let cur = ''; for (const w of ws) { const q = cur ? cur + ' ' + w : w; if (x.measureText(q).width > len && cur) { L.push(cur); cur = w; } else cur = q; } L.push(cur); const n = Math.max(1, Math.min(most, Math.floor(wide / (small * lead)))); if (L.length > n) { L.length = n; let l = L[n - 1]; while (l && x.measureText(l + '…').width > len) l = l.slice(0, -1); L[n - 1] = l.trim() + '…'; } return { s: small, L };
}
function star(x, cx, cy, r) { x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .42 : r; x[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * q, cy + Math.sin(a) * q); } x.closePath(); x.fill(); }
function sprig(x, cx, cy, r) { x.beginPath(); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4, dx = Math.cos(a) * r, dy = Math.sin(a) * r; x.moveTo(cx, cy); x.quadraticCurveTo(cx + dx * .3 - dy * .45, cy + dy * .3 + dx * .45, cx + dx, cy + dy); x.quadraticCurveTo(cx + dx * .3 + dy * .45, cy + dy * .3 - dx * .45, cx, cy); } x.fill(); }
/* b: { n, t, a, c, star } drawn upright into x, spine rectangle X,Y,W,H */
/* what reading leaves on a volume. Begun: a silk ribbon hangs over the head, longer with every part read. Finished: the edges are gilded */
export function trace(x, b, p, X, Y, W, H) {
  if (!(p > 0)) return; x.save(); x.beginPath(); x.rect(X, Y, W, H); x.clip();
  if (p >= .995) {
    const g = x.createLinearGradient(0, Y, 0, Y + H); [[0, '#d2a24a'], [.07, '#a87328'], [.12, '#c08c38'], [.34, '#cfa04c'], [.55, '#8f6322'], [.78, '#c8994a'], [1, '#85591c']].forEach(([k, c]) => g.addColorStop(k, c)); x.fillStyle = g; const a = Math.max(2, W * .036), h = Math.max(3, H * .0135), i = W * .125;
    x.fillRect(X, Y, W, h); x.fillRect(X, Y + H - h, W, h); x.fillRect(X, Y + H * .026, W, H * .088); { const ink = mix(leatherOf(b), .55), cx = X + W / 2, y = Y + H * .071; x.save(); x.fillStyle = ink; if (b.star) { const r = Math.min(W * .115, H * .026); for (let k = 0; k < b.star; k++) star(x, cx + (k - (b.star - 1) / 2) * r * 2.35, y, r); } else sprig(x, cx, y, Math.min(W * .15, H * .03)); x.restore(); } for (const u of [X + i, X + W - i - a]) x.fillRect(u, Y, a, H); const f = Math.max(1, W * .012); for (const u of [X + i + a + f * 1.5, X + W - i - a - f * 2.5]) x.fillRect(u, Y + h * 1.6, f, H - h * 3.2);
    x.fillStyle = 'rgba(0,0,0,.35)'; for (const u of [X + i + a, X + W - i]) x.fillRect(u, Y, f, H);
  } else {
    const w = Math.max(4, W * .10), u = X + W * .785, L = H * (.10 + .60 * p), cut = w * .55, g = x.createLinearGradient(u, 0, u + w, 0); g.addColorStop(0, '#6d1016'); g.addColorStop(.28, '#c22a2c'); g.addColorStop(.5, '#e0564c'); g.addColorStop(.75, '#a81c22'); g.addColorStop(1, '#5a0c12');
    x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = w * .35; x.shadowOffsetX = w * .14; x.shadowOffsetY = w * .1; x.fillStyle = g; x.beginPath(); x.moveTo(u, Y - 4); x.lineTo(u + w, Y - 4); x.lineTo(u + w, Y + L); x.lineTo(u + w / 2, Y + L - cut); x.lineTo(u, Y + L); x.closePath(); x.fill(); x.shadowColor = 'transparent';
    const t = x.createLinearGradient(0, Y, 0, Y + H * .05); t.addColorStop(0, 'rgba(255,235,220,.45)'); t.addColorStop(1, 'rgba(255,235,220,0)'); x.fillStyle = t; x.fillRect(u, Y, w, H * .05);
  } x.restore();
}
export function spine(x, b, X, Y, W, H) {
  const c = mix(leatherOf(b), .86 + .34 * hash(b.n + 7)), sd = hash(b.n); hide(x, X, Y, W, H, c, sd); x.save(); x.beginPath(); x.rect(X, Y, W, H); x.clip();
  const st = Math.floor(sd * 3), B = [.018, .125, .765, .955], px = Math.max(1, W / 90);
  /* the title sits on its own panel, one shade away from the leather */
  x.fillStyle = st === 1 ? 'rgba(0,0,0,.34)' : st === 2 ? mix(leatherOf(b), .42) : 'rgba(0,0,0,.20)'; x.fillRect(X, Y + H * .135, W, H * .62);
  for (const [i, f] of B.entries()) { const y = Y + H * f, h = Math.max(3, H * .014); if (i && i < 3) { const g = x.createLinearGradient(0, y - h * 1.6, 0, y + h * 1.8); g.addColorStop(0, 'rgba(0,0,0,.45)'); g.addColorStop(.3, 'rgba(255,220,170,.30)'); g.addColorStop(.6, 'rgba(255,220,170,.05)'); g.addColorStop(1, 'rgba(0,0,0,.5)'); x.fillStyle = g; x.fillRect(X, y - h * 1.6, W, h * 3.4); } x.fillStyle = GOLD; x.fillRect(X, y - h * 1.6 - px, W, px * 1.3); x.fillRect(X, y + h * 1.8, W, px * 1.3); }
  x.fillStyle = GOLD; x.textBaseline = 'middle'; x.textAlign = 'center'; const cx = X + W / 2;
  if (b.star) { const r = Math.min(W * .115, H * .026), n = b.star, y = Y + H * .073; for (let i = 0; i < n; i++) star(x, cx + (i - (n - 1) / 2) * r * 2.35, y, r); } else sprig(x, cx, Y + H * .073, Math.min(W * .15, H * .03));
  { const f = fit(x, b.sp || b.t, H * .568, W * .76, '600 #px CG,Lora,serif', Math.min(W * .56, H * .105), Math.max(12, W * .17), 4, .92); x.font = `600 ${f.s}px CG,Lora,serif`; x.save(); x.translate(cx, Y + H * .4455); x.rotate(Math.PI / 2); f.L.forEach((l, i) => { const y = (i - (f.L.length - 1) / 2) * f.s * .92 - f.s * .02; x.fillStyle = 'rgba(0,0,0,.5)'; x.fillText(l, 1.2, y + 1.6); x.fillStyle = GOLD; x.fillText(l, 0, y); }); x.restore(); }
  if (b.a) { const f = fit(x, plain(b.a), W * .66, H * .15, '600 #px CG,Lora,serif', Math.min(W * .22, H * .05), Math.max(9, W * .105), 4, 1); x.font = `600 ${f.s}px CG,Lora,serif`; x.fillStyle = GOLD; f.L.forEach((l, i) => x.fillText(l, cx, Y + H * .861 + (i - (f.L.length - 1) / 2) * f.s)); } else sprig(x, cx, Y + H * .861, W * .18);
  const g = x.createLinearGradient(X, 0, X + W, 0); g.addColorStop(0, 'rgba(0,0,0,.42)'); g.addColorStop(.12, 'rgba(0,0,0,.05)'); g.addColorStop(.42, 'rgba(255,235,205,.07)'); g.addColorStop(.88, 'rgba(0,0,0,.06)'); g.addColorStop(1, 'rgba(0,0,0,.45)'); x.fillStyle = g; x.fillRect(X, Y, W, H); x.restore();
}
/* a nameless volume lying on its side */
export function flat(x, c, X, Y, W, H, s) { hide(x, X, Y, W, H, mix(LEATHER[c], .9), hash(Math.round(s * 1e4))); x.fillStyle = GOLD; for (const f of [.05, .20, .24, .76, .80, .95]) x.fillRect(X + W * f, Y, Math.max(1.5, W * .006), H); sprig(x, X + W * .125, Y + H / 2, H * .24); sprig(x, X + W * .875, Y + H / 2, H * .24); const g = x.createLinearGradient(0, Y, 0, Y + H); g.addColorStop(0, 'rgba(0,0,0,.3)'); g.addColorStop(.3, 'rgba(255,235,205,.08)'); g.addColorStop(1, 'rgba(0,0,0,.55)'); x.fillStyle = g; x.fillRect(X, Y, W, H); }
/* a cover for a book that has no drawn one */
export function cover(x, b, W, H) {
  hide(x, 0, 0, W, H, mix(leatherOf(b), .86 + .34 * hash(b.n + 7)), hash(b.n)); x.strokeStyle = x.fillStyle = GOLD; const R = (m, w) => { x.lineWidth = w; x.strokeRect(m, m, W - 2 * m, H - 2 * m); }; R(W * .05, 7); R(W * .068, 2); R(W * .122, 2);
  for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const m = W * .095, X = i ? W - m : m, Y = j ? H - m : m; sprig(x, X, Y, W * .038); }
  x.textAlign = 'center'; x.textBaseline = 'middle'; const f = fit(x, b.t, W * .68, H * .34, '600 #px CG,Lora,serif', W * .15, W * .055, 6, .98); x.font = `600 ${f.s}px CG,Lora,serif`; f.L.forEach((l, i) => { const y = H * .30 + (i - (f.L.length - 1) / 2) * f.s * .98; x.fillStyle = 'rgba(0,0,0,.45)'; x.fillText(l, W / 2 + 2, y + 3); x.fillStyle = GOLD; x.fillText(l, W / 2, y); });
  /* a rosette of fine engraved lines, different for every book */
  { const s = hash(b.n + 3), n = [8, 10, 12, 14, 16, 18][Math.floor(s * 6)], r = W * .15, cx = W / 2, cy = H * .60, m = n * (s > .5 ? 3 : 2), a = .05 + .05 * hash(b.n + 5), q = .02 + .035 * hash(b.n + 9); x.lineWidth = 1.7; for (let k = 0; k < 4; k++) { x.beginPath(); for (let i = 0; i <= 720; i++) { const t = i / 720 * Math.PI * 2, p = k / 4 * Math.PI * 2 / n, z = r * (1 + a * Math.cos(n * (t + p)) + q * Math.cos(m * (t - p))); x[i ? 'lineTo' : 'moveTo'](cx + z * Math.cos(t), cy + z * Math.sin(t)); } x.stroke(); } for (const [z, w] of [[1.18, 3], [1.23, 1.3], [.80, 3], [.76, 1.2]]) { x.lineWidth = w; x.beginPath(); x.arc(cx, cy, r * z, 0, 7); x.stroke(); } if (b.star) for (let i = 0; i < b.star; i++) star(x, cx + (i - (b.star - 1) / 2) * r * .42, cy, r * .17); else sprig(x, cx, cy, r * .42); }
  if (b.a) { const g = fit(x, plain(b.a), W * .66, H * .12, '600 #px CG,Lora,serif', W * .062, W * .036, 3, 1.05); x.font = `600 ${g.s}px CG,Lora,serif`; x.fillStyle = GOLD; g.L.forEach((l, i) => x.fillText(l, W / 2, H * .83 + (i - (g.L.length - 1) / 2) * g.s * 1.05)); }
}
/* the small brass plate on the edge of a shelf */
export function plate(x, t, W, H) {
  const g = x.createLinearGradient(0, 0, W * .3, H); g.addColorStop(0, '#c79a50'); g.addColorStop(.45, '#e9c784'); g.addColorStop(1, '#a87a35'); x.fillStyle = g; x.fillRect(0, 0, W, H); x.strokeStyle = 'rgba(60,34,8,.65)'; x.lineWidth = 2; x.strokeRect(5, 5, W - 10, H - 10);
  x.fillStyle = 'rgba(60,34,8,.8)'; for (const i of [13, W - 13]) { x.beginPath(); x.arc(i, H / 2, 3.2, 0, 7); x.fill(); }
  x.textAlign = 'center'; x.textBaseline = 'middle'; let s = H * .72; do { x.font = `600 ${s}px CG,Lora,serif`; s -= 1; } while (x.measureText(t).width > W - 44 && s > 9); x.fillStyle = '#2a1605'; x.strokeStyle = '#2a1605'; x.lineWidth = .9; x.strokeText(t, W / 2, H * .53); x.fillText(t, W / 2, H * .53);
}
