/* The estate: one hand-drawn map in place of a list of rooms. The picture is drawn beforehand (r/map.webp);
   the names, the reader's pennant, the open book and the way between two places are laid over it. */
import { $, el, calm, clamp } from './base.js';
import { byNo } from './library.js';
const W = 2400, H = 1680, NS = 'http://www.w3.org/2000/svg';
/* box: where a touch counts. at: the name. flag: where the pennant stands. The way of each place starts at the door of the house */
const D = [1168, 948], S1 = [1128, 988], S2 = [1090, 1016], W1 = [1088, 936], W2 = [1050, 872], W3 = [1012, 802], E1 = [1300, 1006], E2 = [1384, 978], N1 = [1392, 868], N2 = [1400, 780], N3 = [1450, 690];
const SITE = {
  amalfi: { nm: 'Amalfi', box: [2042, 966, 268, 246], at: [2176, 1203], flag: [2126, 1118], way: [D, E1, E2, [1500, 1000], [1620, 1100], [1740, 1190], [1890, 1236], [2036, 1200], [2080, 1130], [2116, 1126]] },
  fjord: { nm: 'Na Uy', box: [1762, 966, 268, 246], at: [1896, 1203], flag: [1846, 1112], way: [D, E1, E2, [1500, 950], [1620, 980], [1720, 1050], [1800, 1100], [1838, 1126]] },
  prov: { nm: 'Provence', box: [2042, 704, 268, 246], at: [2176, 941], flag: [2122, 852], way: [D, E1, E2, [1500, 940], [1620, 860], [1720, 740], [1800, 682], [1960, 676], [2036, 700], [2100, 790], [2090, 872]] },
  alp: { nm: 'Thụy Sĩ', box: [1762, 704, 268, 246], at: [1896, 941], flag: [1950, 836], way: [D, E1, E2, [1500, 940], [1620, 880], [1720, 850], [1800, 868], [1905, 862]] },
  fire: { box: [1050, 740, 330, 250], at: [1250, 1012], flag: [1192, 786], way: [D] },
  glass: { box: [850, 760, 195, 170], at: [892, 948], flag: [957, 792], way: [D, W1, [1010, 928]] },
  tree: { box: [560, 480, 270, 270], at: [748, 760], flag: [682, 590], way: [D, W1, W2, W3, [930, 775], [860, 770], [800, 775], [735, 757], [694, 742]] },
  tea: { box: [890, 350, 260, 150], at: [1010, 484], flag: [1010, 384], way: [D, W1, W2, W3, [930, 775], [860, 770], [880, 700], [950, 635], [1000, 590], [1012, 550], [1020, 470]] },
  obs: { box: [1480, 90, 190, 170], at: [1572, 252], flag: [1520, 224], way: [D, E1, E2, N1, N2, N3, [1520, 600], [1480, 530], [1510, 468], [1560, 420], [1530, 372], [1565, 325], [1556, 262]] },
  train: { box: [1770, 480, 510, 160], at: [2010, 650], flag: [2010, 530], way: [D, E1, E2, N1, N2, N3, [1580, 660], [1700, 640], [1770, 624], [1826, 598]] },
  loggia: { box: [1500, 1120, 250, 190], at: [1596, 1322], flag: [1650, 1142], way: [D, S1, S2, [1108, 1056], [1160, 1090], [1290, 1150], [1430, 1200], [1530, 1220]] },
  rain: { box: [200, 900, 340, 200], at: [395, 1106], flag: [395, 914], way: [D, S1, S2, [1082, 1056], [1046, 1108], [980, 1150], [860, 1130], [700, 1100], [580, 1060], [500, 1045]] },
  bali: { box: [92, 1212, 560, 372], at: [372, 1532], flag: [452, 1452], way: [D, S1, S2, [1082, 1056], [1046, 1108], [980, 1150], [860, 1130], [700, 1100], [720, 1160], [700, 1200], [655, 1232], [560, 1300], [420, 1330], [300, 1400], [338, 1476]] },
};
const pc = (v, of) => (v / of * 100).toFixed(3) + '%', svg = (n, a = {}) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); return e; };
const smooth = p => { let d = `M${p[0]}`; for (let i = 0; i < p.length - 1; i++) { const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], e = p[i + 2] || c; d += `C${(b[0] + (c[0] - a[0]) / 6).toFixed(1)},${(b[1] + (c[1] - a[1]) / 6).toFixed(1)} ${(c[0] - (e[0] - b[0]) / 6).toFixed(1)},${(c[1] - (e[1] - b[1]) / 6).toFixed(1)} ${c}`; } return d; };
/* back along the one way until both meet, then on along the other */
const between = (a, b) => { const p = SITE[a].way, q = SITE[b].way; let k = 0; while (k + 1 < p.length && k + 1 < q.length && p[k + 1] === q[k + 1]) k++; const l = [...p.slice(k).reverse(), ...q.slice(k + 1)]; return l.length > 1 ? l : null; };
const PENNANT = '<svg viewBox="0 0 40 64" aria-hidden="true"><ellipse cx="9" cy="61" rx="7" ry="2.300" fill="rgba(50,28,12,.35)"/><path class="f" d="M9 6c8-4 13 4 28 1-5 3-6 6-6 8s2 5 6 7c-14 3-20-4-28 0z" fill="#8f2417" stroke="#3a1d10" stroke-width="1.600" stroke-linejoin="round"/><path d="M9 61V4" stroke="#3a1d10" stroke-width="2.400" stroke-linecap="round"/><circle cx="9" cy="3.500" r="2.400" fill="#d2a04a" stroke="#3a1d10" stroke-width="1"/></svg>';
const BOOK = '<svg viewBox="0 0 54 40" aria-hidden="true"><path d="M27 9C20 3 11 3 3 6v26c8-3 17-3 24 3 7-6 16-6 24-3V6c-8-3-17-3-24 3z" fill="#f8edd0" stroke="#3a1d10" stroke-width="2" stroke-linejoin="round"/><path d="M27 9v26M8 12c5-1.500 10-1 14 1.500M8 18c5-1.500 10-1 14 1.500M8 24c5-1.500 10-1 14 1.500M46 12c-5-1.500-10-1-14 1.500M46 18c-3-1-6-1-9-.300" fill="none" stroke="#6b4a30" stroke-width="1.300" stroke-linecap="round"/><path d="M39 4.500v19l3.500-3 3.500 3v-19z" fill="#8f2417" stroke="#3a1d10" stroke-width="1.200" stroke-linejoin="round"/></svg>';

const POST = '<svg viewBox="0 0 44 66" aria-hidden="true"><ellipse cx="22" cy="63" rx="13" ry="2.600" fill="rgba(50,28,12,.32)"/><path d="M19 34h6v28h-6z" fill="#7a5434" stroke="#3a1d10" stroke-width="1.600"/><path d="M6 35V18c0-7 5-12 11-12h13c5 0 9 5 9 12v17z" fill="#8f2417" stroke="#3a1d10" stroke-width="2" stroke-linejoin="round"/><path d="M6 35V18c0-7 4-12 9.500-12S25 11 25 18v17z" fill="#a83524" stroke="#3a1d10" stroke-width="1.800" stroke-linejoin="round"/><path d="M10 19h10.500" stroke="#2a120a" stroke-width="2.600" stroke-linecap="round"/><path d="M15.500 24.500c1.600 0 2.600 1 2.600 2.300 0 1.700-2.600 3.700-2.600 3.700s-2.600-2-2.600-3.700c0-1.300 1-2.300 2.600-2.300z" fill="#d9ab55" stroke="#3a1d10" stroke-width=".8"/><path d="M33 20V9h6v4h-3.500" fill="#d9ab55" stroke="#3a1d10" stroke-width="1.200" stroke-linejoin="round"/></svg>';
/* o: { rooms: [{id, name, line}], at, book: {n, room, on, page} or null, tell(id): [lines], go(id), read(), seek(), credits } */
export function lay(box, o) {
  const sheet = el('div', 'sheetm'), img = new Image(), way = svg('svg', { viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' }), card = el('div', 'placec'), flag = el('i', 'flag'); let open = '', off = false;
  img.src = 'r/map.webp'; img.alt = 'Bản đồ dinh thự: nhà chính và nhà kính ở giữa, rừng phía tây, núi phía bắc, hồ phía nam'; img.draggable = false; flag.innerHTML = PENNANT; sheet.append(img, way);
  const stand = p => { flag.style.left = pc(p[0], W); flag.style.top = pc(p[1], H); };
  for (const r of o.rooms) {
    const s = SITE[r.id], b = el('button', 'spot'), n = el('span', 'nm', s.nm || r.name); if (s.nm) b.setAttribute('aria-label', r.name); b.dataset.id = r.id; b.style.cssText = `left:${pc(s.box[0], W)};top:${pc(s.box[1], H)};width:${pc(s.box[2], W)};height:${pc(s.box[3], H)}`; n.style.cssText = `left:${pc(s.at[0] - s.box[0], s.box[2])};top:${pc(s.at[1] - s.box[1], s.box[3])}`; b.append(n);
    if (r.id === o.at) { b.setAttribute('aria-current', 'true'); n.append(el('small', '', 'bạn đang ở đây')); } b.onclick = e => { e.stopPropagation(); show(r); }; sheet.append(b);
  }
  stand(SITE[o.at].flag); sheet.append(flag);
  if (o.book && SITE[o.book.room]) { const s = SITE[o.book.room], b = el('button', 'bookm'); b.innerHTML = BOOK; b.setAttribute('aria-label', `Sách đang đọc: ${byNo[o.book.n].t}`); b.style.left = pc(s.at[0] + (s.at[0] > 2100 ? -1 : 1) * 150, W); b.style.top = pc(s.at[1] - 34, H); b.onclick = e => { e.stopPropagation(); show(null); }; sheet.append(b); }
  { const b = el('button', 'postm'); b.innerHTML = POST; b.append(el('span', 'nm', 'Hộp thư')); b.style.left = pc(1160, W); b.style.top = pc(1246, H); b.onclick = e => { e.stopPropagation(); o.letters(); }; sheet.append(b); }
  card.hidden = true; card.setAttribute('role', 'dialog'); card.onclick = e => e.stopPropagation(); box.replaceChildren(sheet, card); box.onclick = () => hide();
  /* on a narrow screen the sheet is wider than the glass: begin where the reader stands */
  const centre = () => { box.scrollLeft = SITE[o.at].at[0] / W * sheet.offsetWidth - box.clientWidth / 2; }; img.complete ? centre() : img.addEventListener('load', centre, { once: true }); requestAnimationFrame(centre);
  const hide = () => { open = ''; card.classList.remove('in'); card.hidden = true; sheet.querySelectorAll('.on').forEach(x => x.classList.remove('on')); };
  const put = p => { const r = sheet.getBoundingClientRect(), q = box.getBoundingClientRect(), x = r.left - q.left + box.scrollLeft + p[0] / W * r.width, y = r.top - q.top + p[1] / H * r.height, w = card.offsetWidth, h = card.offsetHeight, gap = 26; if (innerWidth < 700) { card.style.transform = ''; return; }
    const lo = box.scrollLeft + 14, hi = box.scrollLeft + box.clientWidth - w - 14, wide = 190 / W * r.width; let X = x + wide + gap; if (X > hi) X = x - wide - gap - w; card.style.transform = `translate(${clamp(X, lo, hi)}px,${clamp(y - h / 2, 14, box.clientHeight - h - 14)}px)`; };
  const act = (t, f, c) => { const b = el('button', c, t); b.onclick = f; return b; };
  function show(r) {
    if (off) return; const k = r ? r.id : 'book'; if (open === k && r && r.id !== o.at) return travel(r.id); hide(); open = k; card.replaceChildren(); const row = el('div', 'r');
    if (r) { const i = new Image(); i.src = `r/${r.id}.jpg`; i.alt = ''; card.append(i, el('b', '', r.name), el('p', '', r.line)); for (const t of o.tell(r.id)) card.append(el('p', 's', t)); row.append(r.id === o.at ? act('Ở lại đây', () => o.shut(), 'plain') : act('Đến đây', () => travel(r.id), 'gold')); sheet.querySelector(`[data-id="${r.id}"]`).classList.add('on'); }
    else { const m = byNo[o.book.n]; card.append(el('small', '', 'Cuốn bạn đang đọc'), el('b', '', m.t), el('p', '', m.a), el('p', 's', o.book.on)); row.append(act('Tới chỗ cuốn sách', () => o.seek(), 'gold')); }
    card.append(row); card.setAttribute('aria-label', r ? r.name : 'Cuốn bạn đang đọc'); card.hidden = false; put(r ? [SITE[k].box[0] + SITE[k].box[2] / 2, SITE[k].box[1] + SITE[k].box[3] / 2] : SITE[o.book.room].at); void card.offsetWidth; card.classList.add('in');
  }
  /* the way is drawn in red ink, the pennant walks along it, and only then the room itself comes */
  async function travel(id) {
    if (off) return; off = true; hide(); const l = between(o.at, id); if (l && !calm) {
      const d = smooth(l), p = svg('path', { d, class: 'way' }), m = svg('mask', { id: 'wayk', maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: W, height: H }), q = svg('path', { d, class: 'wayk' }), g = svg('g', { mask: 'url(#wayk)' }); m.append(q); g.append(p); way.replaceChildren(m, g);
      const L = q.getTotalLength(), T = clamp(700 + L * .85, 1000, 2100), end = SITE[id].flag, from = SITE[o.at].flag; q.style.strokeDasharray = `${L} ${L}`; const t0 = performance.now(), x0 = box.scrollLeft, a = q.getPointAtLength(0), z = q.getPointAtLength(L);
      await new Promise(done => { const f = now => { const t = clamp((now - t0) / T, 0, 1), k = t * t * (3 - 2 * t), at = q.getPointAtLength(L * k), i = clamp(1 - k * 7, 0, 1), j = clamp((k - .86) / .14, 0, 1); q.style.strokeDashoffset = L * (1 - k); stand([at.x + (from[0] - a.x) * i + (end[0] - z.x) * j, at.y + (from[1] - a.y) * i + (end[1] - z.y) * j - Math.abs(Math.sin(k * L / 46)) * 7]); if (sheet.offsetWidth > box.clientWidth + 4) box.scrollLeft += (at.x / W * sheet.offsetWidth - box.clientWidth / 2 - box.scrollLeft) * .08; t < 1 ? requestAnimationFrame(f) : done(); }; requestAnimationFrame(f); });
      await new Promise(r => setTimeout(r, 180));
    } o.go(id);
  }
  return { travel, show: id => show(o.rooms.find(r => r.id === id)), book: () => show(null), hide };
}
