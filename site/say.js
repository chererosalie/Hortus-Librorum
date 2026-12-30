/* From written words to sounds. Vietnamese syllables and the English words of the library are
   looked up in two tables; numbers, Roman numerals and foreign names are worked out here. */
let VI = {}, EN = {}; export const tables = (v, e) => { VI = v; EN = e; };
const D = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];
function three(n, full) { const h = Math.floor(n / 100), t = Math.floor(n / 10) % 10, u = n % 10, o = []; if (h || full) o.push(D[h], 'trăm'); if (t > 1) o.push(D[t], 'mươi'); else if (t === 1) o.push('mười'); else if (u && (h || full)) o.push('lẻ'); if (u) o.push(t > 1 && u === 1 ? 'mốt' : t && u === 5 ? 'lăm' : D[u]); return o.join(' '); }
export function viNum(n) { if (n === 0) return 'không'; if (n >= 1e12) return String(n).split('').map(d => D[+d]).join(' '); const o = [], U = ['', 'nghìn', 'triệu', 'tỷ']; let first = true; for (let i = 3; i >= 0; i--) { const g = Math.floor(n / 1000 ** i) % 1000; if (!g) continue; o.push(three(g, !first)); if (U[i]) o.push(U[i]); first = false; } return o.join(' '); }
const E1 = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' '), E2 = ' ten twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
export function enNum(n) { if (n < 20) return E1[n]; if (n < 100) return E2[Math.floor(n / 10)] + (n % 10 ? ' ' + E1[n % 10] : ''); if (n < 1000) return E1[Math.floor(n / 100)] + ' hundred' + (n % 100 ? ' and ' + enNum(n % 100) : ''); for (const [v, w] of [[1e9, 'billion'], [1e6, 'million'], [1e3, 'thousand']]) if (n >= v) return enNum(Math.floor(n / v)) + ' ' + w + (n % v ? ' ' + enNum(n % v) : ''); }
const year = n => n % 100 === 0 ? enNum(n / 100) + ' hundred' : enNum(Math.floor(n / 100)) + (n % 100 < 10 ? ' oh ' : ' ') + enNum(n % 100);
const R = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 }, roman = s => { let n = 0; for (let i = 0; i < s.length; i++) n += R[s[i]] < (R[s[i + 1]] || 0) ? -R[s[i]] : R[s[i]]; return n; };
const LV = { a: 'a', b: 'bê', c: 'xê', d: 'đê', đ: 'đê', e: 'e', f: 'ép', g: 'gờ', h: 'hát', i: 'i', j: 'gi', k: 'ca', l: 'lờ', m: 'mờ', n: 'nờ', o: 'o', p: 'pê', q: 'quy', r: 'rờ', s: 'ét', t: 'tê', u: 'u', v: 'vê', w: 'vê kép', x: 'ích', y: 'i', z: 'dét' };
/* spell out what is not a word */
export function plain(t, en) {
  const N = en ? enNum : viNum; t = t.normalize('NFC').replace(/[’‘ʼ]/g, "'").replace(/\u00ad/g, '');
  t = t.replace(/\[\d+\]/g, ' ');
  if (!en) t = t.replace(/(?:ngày\s+)?\b(\d{1,2})[/-](\d{1,2})[/-](\d{3,4})\b/gi, (_, a, b, c) => `ngày ${viNum(+a)} tháng ${viNum(+b)} năm ${viNum(+c)}`).replace(/(\d)\s?(km|kg|cm|mm|m)\b/g, (_, a, u) => `${a} ${({ km: 'ki lô mét', kg: 'ki lô gam', cm: 'xen ti mét', mm: 'mi li mét', m: 'mét' })[u]}`).replace(/\bTCN\b/g, 'trước công nguyên').replace(/\bSCN\b/g, 'sau công nguyên').replace(/\bv\.\s?v\.*/g, 'vân vân').replace(/\bTP\.\s?/g, 'thành phố ').replace(/\b(TS|GS|PGS)\.\s?/g, (_, a) => ({ TS: 'tiến sĩ ', GS: 'giáo sư ', PGS: 'phó giáo sư ' })[a]);
  else t = t.replace(/\b(Mr|Mrs|Dr|St)\.\s?/g, (_, a) => ({ Mr: 'mister ', Mrs: 'missis ', Dr: 'doctor ', St: 'saint ' })[a]).replace(/\betc\./g, 'et cetera').replace(/\bi\.\s?e\./g, 'that is').replace(/\be\.\s?g\./g, 'for example');
  if (!en) t = t.replace(/(\d)\/(?=\d{4}\/\p{Lu}|\p{Lu}{2})/gu, '$1, trên ');
  t = t.replace(/(\d)\s?%/g, en ? '$1 percent' : '$1 phần trăm').replace(/&/g, en ? ' and ' : ' và ');
  t = t.replace(/\b[IVXLC]{2,8}\b|(?<=\b(?:Chương|Phần|Quyển|Tập|Hồi|Chapter|Book|Part|Louis|Henry|thứ) )[IVX]\b/g, s => /^(M*)(C[MD]|D?C{0,3})(X[CL]|L?X{0,3})(I[XV]|V?I{0,3})$/.test(s) ? N(roman(s)) : s);
  t = t.replace(en ? /\d{1,3}(?:,\d{3})+/g : /\d{1,3}(?:\.\d{3})+(?!\d)/g, s => ` ${N(+s.replace(/[.,]/g, ''))} `);
  t = t.replace(/(\d+)[.,](\d+)/g, (_, a, b) => `${N(+a)} ${en ? 'point' : 'phẩy'} ${[...b].map(d => N(+d)).join(' ')}`).replace(/(\d+)(st|nd|rd|th)\b/g, '$1');
  t = t.replace(/(\d+)\s?[-–]\s?(\d+)/g, en ? '$1 to $2' : '$1 đến $2').replace(/\d+/g, s => en && s.length === 4 && s[0] === '1' ? ` ${year(+s)} ` : ` ${N(+s)} `);
  return t;
}
const bare = w => w.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/œ/g, 'oe').replace(/æ/g, 'ae'), seen = new Map();
/* a name nobody listed: cut it into syllables a Vietnamese reader would hear in it */
function guess(w) {
  if (seen.has(w)) return seen.get(w); const b = bare(w).replace(/[^a-z]/g, '').replace(/([bcdfgklmnprstz])\1/g, '$1'); let r = '';
  const best = [[0, []]]; for (let i = 1; i <= b.length; i++) for (let j = Math.max(0, i - 6); j < i; j++) { const s = b.slice(j, i), p = VI[s], q = best[j]; if (!q || !p) continue; const c = q[0] + 1 + (s.length < 2 ? .8 : 0); if (!best[i] || c < best[i][0]) best[i] = [c, [...q[1], p]]; }
  r = best[b.length]?.[1].join(' ') || [...b].map(c => VI[LV[c]] || '').join(' '); seen.set(w, r); return r;
}
const look = w => EN[w] || EN[bare(w)] || (/'s$/.test(w) && EN[w.slice(0, -2)] && EN[w.slice(0, -2)] + 'z');
export function phones(text, en, mid) {
  const T = plain(text, en).match(/[\p{L}\p{M}]+(?:'[\p{L}]+)*|[.!?…]+|[,;:()—–\n]|\s-\s|["“”«»]/gu) || [], isW = t => /\p{L}/u.test(t || ''), foreign = t => isW(t) && !VI[t.toLowerCase()] && !!look(t.toLowerCase()); let o = '';
  const mark = c => { if (!o) return; o = o.replace(/[\s,]+$/, ''); if (!/[.!?]$/.test(o)) o += c; o += ' '; };
  T.forEach((t, i) => {
    if (!isW(t)) { if (/[.!?…]/.test(t)) mark(t.includes('?') ? '?' : t.includes('!') ? '!' : '.'); else if (!/["“”«»]/.test(t)) mark(','); return; }
    const w = t.toLowerCase(); let p;
    if (t.length > 1 && t.length < 6 && t === t.toUpperCase() && !VI[w] && !look(w)) p = [...w].map(c => VI[LV[c]] || '').join(' ');
    else if (en) p = look(w) || VI[w] || guess(w); else p = VI[w] && !(EN[w] && /^[a-z]+$/.test(w) && (foreign(T[i - 1]) || foreign(T[i + 1]))) ? VI[w] : look(w) || guess(w);
    if (p) o += p + ' ';
  });
  o = o.trim().replace(/,$/, ''); return o && !/[.!?]$/.test(o) ? o + (mid ? ',' : '.') : o;
}
