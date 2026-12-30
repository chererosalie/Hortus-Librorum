/* English words to sounds, for the English reading voices.
   Dictionary and stress rules follow misaki (hexgrad, Apache-2.0): us/gb gold and silver lists, trimmed to one map. */
const P1 = 'ˈ', P2 = 'ˌ', VOW = new Set('AIOQWYaiuæɑɒɔəɛɜɪʊʌᵻ'), TAUS = new Set('AIOWYiuæɑəɛɪɹʊʌ');
const has = (s, set) => [...s].some(c => set.has(c));
function restress(ps) { /* a mark belongs just before its vowel */
  const a = [...ps], o = a.map((c, i) => [i, c]);
  a.forEach((c, i) => { if (c === P1 || c === P2) { const j = a.findIndex((v, k) => k >= i && VOW.has(v)); if (j >= 0) o[i][0] = j - .5; } });
  return o.sort((x, y) => x[0] - y[0]).map(x => x[1]).join('');
}
function press(ps, s) {
  if (s == null || !ps) return ps;
  const p = ps.includes(P1), q = ps.includes(P2);
  if (s < -1) return ps.replaceAll(P1, '').replaceAll(P2, '');
  if (s === -1 || ((s === 0 || s === -.5) && p)) return ps.replaceAll(P2, '').replaceAll(P1, P2);
  if ((s === 0 || s === .5 || s === 1) && !p && !q) return has(ps, VOW) ? restress(P2 + ps) : ps;
  if (s >= 1 && !p && q) return ps.replaceAll(P2, P1);
  if (s > 1 && !p && !q) return has(ps, VOW) ? restress(P1 + ps) : ps;
  return ps;
}
const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' '), TENS = 'x x twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const ORD = { one: 'first', two: 'second', three: 'third', five: 'fifth', eight: 'eighth', nine: 'ninth', twelve: 'twelfth' };
export function number(n) {
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[n / 10 | 0] + (n % 10 ? ' ' + ONES[n % 10] : '');
  if (n < 1000) return ONES[n / 100 | 0] + ' hundred' + (n % 100 ? ' and ' + number(n % 100) : '');
  for (const [v, w] of [[1e9, 'billion'], [1e6, 'million'], [1e3, 'thousand']]) if (n >= v) return number(Math.floor(n / v)) + ' ' + w + (n % v ? (n % v < 100 ? ' and ' : ' ') + number(n % v) : '');
}
const year = n => n % 100 === 0 ? number(n / 100) + ' hundred' : number(n / 100 | 0) + ' ' + (n % 100 < 10 ? 'oh ' : '') + number(n % 100);
const nth = n => { const w = number(n).split(' '), l = w.pop(); w.push(ORD[l] || (l.endsWith('y') ? l.slice(0, -1) + 'ieth' : l + 'th')); return w.join(' '); };
const RV = { i: 1, v: 5, x: 10, l: 50, c: 100, d: 500, m: 1000 }, roman = s => { let t = 0; const a = [...s.toLowerCase()].map(c => RV[c]); a.forEach((v, i) => { t += v < (a[i + 1] || 0) ? -v : v; }); return t; };
const SHORT = { mr: 'mister', mrs: 'missus', dr: 'doctor', st: 'saint', prof: 'professor', messrs: 'messers', viz: 'namely', etc: 'et cetera', vol: 'volume', no: 'number', ch: 'chapter', cf: 'compare', fig: 'figure', pp: 'pages', 'b.c': 'B C', 'a.d': 'A D', 'i.e': 'that is', 'e.g': 'for example' };
/* what is written, in the words one would say */
export function spoken(s) {
  return s.normalize('NFC').replace(/[\u2018\u2019\u02BC]/g, "'").replace(/\[\d+\]/g, '').replace(/&c\./g, 'et cetera').replace(/&/g, ' and ').replace(/%/g, ' percent ')
    .replace(/\b(i\.e|e\.g|b\.c|a\.d|mrs?|dr|st|prof|messrs|viz|etc|vol|ch|cf|fig|pp)\.(?=[\s,;:)]|$)/gi, (m, a) => SHORT[a.toLowerCase()] || m).replace(/\bNo\.\s*(?=\d)/g, 'number ')
    .replace(/\b(chapter|book|part|section|volume|act|scene|canto|letter|century)\s+([IVXLC]+)\b/gi, (m, a, r) => a + ' ' + number(roman(r))).replace(/\b(King|Queen|Pope|Louis|Henry|Charles|James|George|Edward|William|Richard|Philip|Frederick|Napoleon|Francis)\s+([IVX]+)\b/g, (m, a, r) => a + ' the ' + nth(roman(r)))
    .replace(/\b(ii|iii|iv|vi|vii|viii|ix|xi|xii|xiii|xiv|xv|xvi|xvii|xviii|xix|xx|xxi|xxii|xxiii|xxiv)\b/g, m => number(roman(m))).replace(/\b(II|III|IV|VI|VII|VIII|IX|XI|XII|XIII|XIV|XV|XVI|XVII|XVIII|XIX|XX|XXI|XXII|XXIII|XXIV|XXV)\b/g, m => number(roman(m))).replace(/^([IVXLC]+)\.(?=\s|$)/, (m, r) => number(roman(r)) + '.').replace(/([£$€])\s?(\d[\d,]*)/g, (m, c, n) => n + ({ '£': ' pounds', $: ' dollars', '€': ' euros' })[c])
    .replace(/(\d),(?=\d{3})/g, '$1').replace(/\b(\d+)(st|nd|rd|th)\b/g, (m, n) => nth(+n)).replace(/\b(1[1-9]\d\d)s\b/g, (m, n) => { const w = year(+n); return w.endsWith('y') ? w.slice(0, -1) + 'ies' : w + 's'; }).replace(/\b(1[1-9]\d\d)\b/g, (m, n) => year(+n)).replace(/(\d+)\.(\d+)/g, (m, a, b) => number(+a) + ' point ' + [...b].map(d => ONES[+d]).join(' ')).replace(/\d+/g, n => n.length > 12 ? [...n].map(d => ONES[+d]).join(' ') : number(+n))
    .replace(/\s*(?:--+|–|—)\s*/g, ' — ').replace(/\.{2,}/g, '…').replace(/[*_#<>|~^=\\]/g, ' ').replace(/[\[(]/g, ', ').replace(/[\])](?=[.,;:!?])/g, '').replace(/[\])]/g, ', ').replace(/,\s*,/g, ',').replace(/\s+/g, ' ').trim();
}
/* names from far away: Chinese in the old Wade-Giles spelling, and vowels as on the Continent */
const WI = { p: 'b', "p'": 'p', t: 'd', "t'": 't', k: 'ɡ', "k'": 'k', ch: 'ʤ', "ch'": 'ʧ', hs: 'ʃ', sh: 'ʃ', ts: 'dz', tz: 'dz', "ts'": 'ts', "tz'": 'ts', s: 's', ss: 's', j: 'ʒ', m: 'm', n: 'n', l: 'l', f: 'f', h: 'h', w: 'w', y: 'j', '': '' };
const WF = { a: 'ˈɑ', ai: 'ˈI', an: 'ˈɑn', ang: 'ˈɑŋ', ao: 'ˈW', e: 'ˈʌ', eh: 'ˈɛ', ei: 'ˈA', en: 'ˈʌn', eng: 'ˈʌŋ', erh: 'ˈɑɹ', i: 'ˈi', ia: 'iˈɑ', iang: 'iˈɑŋ', iao: 'iˈW', ieh: 'iˈɛ', ien: 'iˈɛn', ih: 'ˈɜɹ', in: 'ˈɪn', ing: 'ˈɪŋ', iu: 'iˈu', iung: 'iˈʊŋ', o: 'ˈO', ou: 'ˈO', u: 'ˈu', ua: 'wˈɑ', uai: 'wˈI', uan: 'wˈɑn', uang: 'wˈɑŋ', uei: 'wˈA', ui: 'wˈA', un: 'ˈʊn', ung: 'ˈʊŋ', uo: 'wˈɔ', 'ü': 'ˈu', 'üan': 'uˈɑn', 'üeh': 'uˈɛ', 'ün': 'ˈun', 'ŭ': 'ˈʌ' };
const wade = w => { const m = /^(ch'|ts'|tz'|p'|t'|k'|ch|hs|sh|ts|tz|ss|[ptksjmnlfhwy])?(.+)$/.exec(w.replace(/[êĕ]/g, 'e').replace('ueeh', 'üeh').replace('uee', 'ü')); return m && WF[m[2]] ? WI[m[1] || ''] + WF[m[2]] : null; };
const FAR = [['shtch', 'ʃʧ'], ['tch', 'ʧ'], ['sch', 'ʃ'], ['ch', 'ʧ'], ['sh', 'ʃ'], ['zh', 'ʒ'], ['kh', 'k'], ['gh', 'ɡ'], ['bh', 'b'], ['dh', 'd'], ['th', 't'], ['ph', 'f'], ['ts', 'ts'], ['ck', 'k'], ['qu', 'kw'], ['ngt', 'ŋt'], ['ng', 'ŋɡ'], ['ai', 'I'], ['ay', 'I'], ['ei', 'A'], ['ey', 'A'], ['au', 'W'], ['ao', 'W'], ['ou', 'u'], ['oo', 'u'], ['ie', 'i'], ['ee', 'i'], ['oi', 'Y'], ['oy', 'Y'], ['ya', 'jɑ'], ['ye', 'jɛ'], ['yo', 'jO'], ['yu', 'ju'], ['a', 'ɑ'], ['b', 'b'], ['c', 'k'], ['d', 'd'], ['e', 'ɛ'], ['f', 'f'], ['g', 'ɡ'], ['h', 'h'], ['i', 'i'], ['j', 'ʤ'], ['k', 'k'], ['l', 'l'], ['m', 'm'], ['n', 'n'], ['o', 'O'], ['p', 'p'], ['q', 'k'], ['r', 'ɹ'], ['s', 's'], ['t', 't'], ['u', 'u'], ['v', 'v'], ['w', 'w'], ['x', 'ks'], ['y', 'i'], ['z', 'z']];
function afar(w) { /* an accent on a letter shows where the voice rises */
  const d = w.toLowerCase().normalize('NFD'); let up = -1, k = 0; for (const c of d) { if (c === '\u0301') up = k - 1; if (/[a-z]/.test(c)) k++; } const s = d.replace(/[^a-z]/g, ''); let i = 0; const o = [];
  while (i < s.length) { const f = FAR.find(([a]) => s.startsWith(a, i)); if (!f) return ''; let b = f[1]; if (f[0] === 'c' && /[eiy]/.test(s[i + 1] || '')) b = 's'; if (f[0] === s[i + 1]) { i++; continue; } if (i + f[0].length === s.length) { if (f[0] === 'a') b = 'ə'; if (f[0] === 'e') b = 'A'; if (f[0] === 'v') b = 'f'; } if (s.slice(i) === 'us' || s.slice(i) === 'as') { o.push([i, 'əs']); break; } if (f[0] === 'h' && /[aeiou]/.test(s[i - 1] || '') && !/[aeiou]/.test(s[i + 1] || '')) b = ''; o.push([i, b]); i += f[0].length; }
  const v = o.map((x, j) => has(x[1], VOW) ? j : -1).filter(j => j >= 0); if (!v.length) return o.map(x => x[1]).join(''); let at = up >= 0 ? v.find(j => o[j][0] <= up && (o[j + 1]?.[0] ?? 99) > up) : undefined; at ??= /(ovitch|evitch|ovna|evna)$/.test(s) ? v[Math.max(0, v.length - (/tch$/.test(s) ? 3 : 3))] : v[Math.max(0, v.length - 2)];
  return o.map((x, j) => j === at ? restress(P1 + x[1]) : x[1]).join('');
}
/* a last resort for words no list knows */
const LETTERS = [['tion', 'ʃən'], ['sion', 'ʒən'], ['ough', 'O'], ['augh', 'ɔ'], ['eigh', 'A'], ['igh', 'I'], ['tch', 'ʧ'], ['sch', 'sk'], ['chr', 'kɹ'], ['ph', 'f'], ['th', 'θ'], ['sh', 'ʃ'], ['ch', 'ʧ'], ['kh', 'k'], ['gh', 'ɡ'], ['bh', 'b'], ['dh', 'd'], ['ck', 'k'], ['ng', 'ŋ'], ['qu', 'kw'], ['wh', 'w'], ['wr', 'ɹ'], ['kn', 'n'], ['ps', 's'], ['ee', 'i'], ['ea', 'i'], ['oo', 'u'], ['ou', 'W'], ['ow', 'O'], ['oa', 'O'], ['oi', 'Y'], ['oy', 'Y'], ['ai', 'A'], ['ay', 'A'], ['ei', 'A'], ['ey', 'i'], ['au', 'ɔ'], ['aw', 'ɔ'], ['ie', 'i'], ['ae', 'i'], ['oe', 'i'], ['ue', 'u'], ['eu', 'ju'], ['ew', 'ju'], ['ar', 'ɑɹ'], ['er', 'əɹ'], ['ir', 'ɜɹ'], ['or', 'ɔɹ'], ['ur', 'ɜɹ'], ['a', 'æ'], ['b', 'b'], ['c', 'k'], ['d', 'd'], ['e', 'ɛ'], ['f', 'f'], ['g', 'ɡ'], ['h', 'h'], ['i', 'ɪ'], ['j', 'ʤ'], ['k', 'k'], ['l', 'l'], ['m', 'm'], ['n', 'n'], ['o', 'ɑ'], ['p', 'p'], ['q', 'k'], ['r', 'ɹ'], ['s', 's'], ['t', 't'], ['u', 'ʌ'], ['v', 'v'], ['w', 'w'], ['x', 'ks'], ['y', 'i'], ['z', 'z']];
function sound(w) {
  w = w.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/æ/g, 'ae').replace(/œ/g, 'oe').replace(/[^a-z]/g, '').replace(/([^aeiou])\1/g, '$1'); if (!w) return ''; const mute = /[^aeiou]e$/.test(w) && w.length > 3; if (mute) w = w.slice(0, -1); let o = '', i = 0;
  while (i < w.length) { const [a, b] = LETTERS.find(([a]) => w.startsWith(a, i)); let s = b; if (a === 'c' && /[eiy]/.test(w[i + 1] || '')) s = 's'; if (a === 'y' && i === 0) s = 'j'; if (i + a.length === w.length) { if (a === 'a') s = 'ə'; if (a === 'o') s = 'O'; if (a === 'e') s = 'i'; if (a === 'i') s = 'i'; } o += s; i += a.length; }
  const v = [...o].map((c, i) => VOW.has(c) ? i : -1).filter(i => i >= 0); if (!v.length) return o; const at = v[Math.max(0, v.length - 2)]; const c = [...o]; c.splice(at, 0, P1); return c.join('');
}
const DET = new Set("the a an this that these those my thy your his her its our their no some any each every one's of in with by for from at into upon without such what which".split(' ')), SUBJ = new Set("i you we they he she it who to will would shall should may might can could must do does did not don't let never cannot".split(' ')), HAD = new Set("have has had having was were been be is are being i've you've we've they've".split(' ')), LIGHT = new Set("the a an of and or but nor to in on at by for from with as if than that is are was were be been am it its he she his her him they them their we us our you your my me i do does did has have had will would shall should can could may must not so into upon thy thee thou ye".split(' '));
let D = null;
export async function learn(get) { D ||= await get(); return D; }
function find(w) { const v = D[w]; if (v !== undefined) return v; const l = w.toLowerCase(); if (l !== w && D[l] !== undefined) return D[l]; const c = l[0]?.toUpperCase() + l.slice(1); return D[c]; }
function choose(v, before, last) { /* one spelling, several sayings: let the neighbour decide */
  if (typeof v === 'string') return v; const [d, noun, verb, adj, end, past] = v; if (last && end) return end; if (past && HAD.has(before)) return past; if (verb && SUBJ.has(before)) return verb; if (noun && DET.has(before)) return noun; if (adj && HAD.has(before)) return adj; return d;
}
function word(w, before, vowelNext, last, dbg) {
  const l = w.toLowerCase(), g = (x, s) => { const v = find(x); return v === undefined ? null : press(choose(v, before, last), s); };
  if (l === 'a' && w !== 'A') return 'ɐ'; if (l === 'a') return last ? P1 + 'A' : 'ɐ'; if (l === 'an') return 'ɐn'; if (l === 'i') return P2 + 'I'; if (l === 'the') return vowelNext ? 'ði' : 'ðə'; if (l === 'to') return last ? 'tu' : vowelNext ? 'tʊ' : 'tə'; if (l === 'am' && !last) return 'ɐm';
  let s = g(w) || (/[æœ]/.test(l) ? g(l.replace(/[æœ]/g, 'e')) || g(l.replace(/æ/g, 'ae').replace(/œ/g, 'oe')) : null); if (s) return s;
  const try_ = (stem, f) => { const p = stem.length > 1 && g(stem); return p ? f(p) : null; };
  const S = p => p + ('ptkfθ'.includes(p.at(-1)) ? 's' : 'szʃʒʧʤ'.includes(p.at(-1)) ? 'ᵻz' : 'z'), T = p => { const z = p.at(-1); return 'pkfθʃsʧ'.includes(z) ? p + 't' : z === 'd' ? p + 'ᵻd' : z !== 't' ? p + 'd' : TAUS.has(p.at(-2)) ? p.slice(0, -1) + 'ɾᵻd' : p + 'ᵻd'; }, N = p => p.at(-1) === 't' && TAUS.has(p.at(-2)) ? p.slice(0, -1) + 'ɾɪŋ' : p + 'ɪŋ';
  if (l.endsWith("'s")) s = try_(w.slice(0, -2), S); if (!s && l.endsWith("'")) s = try_(w.slice(0, -1), p => p); if (!s && l.endsWith("'d")) s = try_(w.slice(0, -2), T) || try_(w.slice(0, -2) + 'e', T);
  if (!s && l.endsWith('s') && !l.endsWith('ss')) s = try_(w.slice(0, -1), S) || (l.endsWith('ies') ? try_(w.slice(0, -3) + 'y', S) : null) || (l.endsWith('es') ? try_(w.slice(0, -2), S) : null);
  if (!s && l.endsWith('ed')) s = try_(w.slice(0, -1), T) || try_(w.slice(0, -2), T) || (l.endsWith('ied') ? try_(w.slice(0, -3) + 'y', T) : null) || (w.at(-3) === w.at(-4) ? try_(w.slice(0, -3), T) : null);
  if (!s && l.endsWith('ing')) s = try_(w.slice(0, -3), N) || try_(w.slice(0, -3) + 'e', N) || (w.at(-4) === w.at(-5) ? try_(w.slice(0, -4), N) : null);
  if (!s && /(eth|est)$/.test(l)) { const e = l.endsWith('eth') ? 'ɪθ' : 'ɪst'; s = try_(w.slice(0, -3), p => p + e) || try_(w.slice(0, -3) + 'e', p => p + e) || (w.at(-4) === w.at(-5) ? try_(w.slice(0, -4), p => p + e) : null) || (l.at(-4) === 'i' ? try_(w.slice(0, -4) + 'y', p => p + e) : null); }
  if (!s && l.endsWith('ly')) s = try_(w.slice(0, -2), p => p + 'li'); if (!s && l.endsWith('ness')) s = try_(w.slice(0, -4), p => p + 'nəs') || (l.endsWith('iness') ? try_(w.slice(0, -5) + 'y', p => p + 'nəs') : null); if (!s && l.endsWith('less')) s = try_(w.slice(0, -4), p => p + 'ləs');
  if (!s) for (const [a, b] of [['un', 'ʌn'], ['non', 'nɑn'], ['re', 'ɹi'], ['mis', 'mɪs'], ['fore', 'fɔɹ'], ['over', P2 + 'OvəɹX'], ['out', P2 + 'Wt'], ['super', P2 + 'supəɹ']]) if (l.startsWith(a) && l.length > a.length + 3) { s = try_(w.slice(a.length), p => b.replace('X', '') + p); if (s) break; }
  if (!s && /[\u0300-\u036f]/.test(w.normalize('NFD'))) s = g(w.normalize('NFD').replace(/[\u0300-\u036f]/g, ''));
  if (!s && /our/.test(l)) s = g(l.replace(/our/, 'or')) || (/ours$/.test(l) ? try_(l.slice(0, -1).replace(/our/, 'or'), S) : null) || (/oured$/.test(l) ? try_(l.slice(0, -2).replace(/our/, 'or'), T) : null) || (/ouring$/.test(l) ? try_(l.slice(0, -3).replace(/our/, 'or'), N) : null);
  if (!s && /ll/.test(l)) s = g(l.replace(/ll(?=ed|ing|er|ers|ous|ously|or|ors|est)/, 'l')); if (!s && /re$/.test(l)) s = g(l.replace(/re$/, 'er')); if (!s && /ae|oe/.test(l)) s = g(l.replace(/ae|oe/, 'e')); if (!s && /is(e|ed|es|ing|ation)$/.test(l)) s = word(l.replace(/is(e|ed|es|ing|ation)$/, 'iz$1'), before, vowelNext, last, null);
  if (!s && l.length > 7) for (let i = l.length - 3; i > 2; i--) { const a = g(l.slice(0, i)), b = a && g(l.slice(i)); if (b) { s = a + b.replaceAll(P1, P2); break; } }
  if (!s && w.length < 5 && w === w.toUpperCase() && /^[A-Z]+$/.test(w)) s = [...w].map(c => g(c)).join('');
  if (!s && (w !== l || /['\u0300-\u036f]/.test(w.normalize('NFD')))) { if (l.endsWith("'s")) return S(word(w.slice(0, -2), before, false, false, dbg)); dbg?.push(w); s = wade(l.normalize('NFC')) || afar(w).replace(/([^ˈ])Oviʧ$/, '$1əvɪʧ').replace(/([^ˈ])Ovnə$/, '$1əvnə').replace(/([^ˈ])iʧ$/, '$1ɪʧ'); }
  if (!s) { dbg?.push(w); s = wade(l) || sound(w); } return s;
}
/* one sentence, as the voice wants it */
export function phonemes(text, dbg) {
  const t = spoken(text).match(/[\p{L}\p{M}]+(?:'[\p{L}]+)*'?|[;:,.!?—…"“”]/gu) || [], out = []; let nextV = false, end = true, res = new Array(t.length);
  for (let i = t.length - 1; i >= 0; i--) {
    const w = t[i]; if (/^[;:,.!?—…"“”]$/.test(w)) { res[i] = w; end = !/["“”]/.test(w) || end; if (!/["“”]/.test(w)) nextV = false; continue; }
    const b = (t[i - 1] || '').toLowerCase(), cap = w === w.toUpperCase() && w.length > 1; let p = word(w, b, nextV, end, dbg); if (cap && w.length > 4) p = press(p, 1); res[i] = p; const f = [...p].find(c => c !== P1 && c !== P2); nextV = VOW.has(f) || f === 'ɐ'; end = false;
  }
  t.forEach((w, i) => { const pun = /^[;:,.!?—…"“”]$/.test(w); if (i && !(pun && !/[“—]/.test(w)) && !(out.at(-1) === '“')) out.push(' '); out.push(res[i]); });
  return out.join('').replace(/"/g, '').replace(/\s+/g, ' ').trim();
}
export const ready = () => !!D;
