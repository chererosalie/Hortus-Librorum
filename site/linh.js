import { speaker, setTalk, onAwake } from './sound.js';
import { pack, grab } from './base.js';
import { taped, tape, near, listed } from './tape.js';
import { trace } from './trace.js';
import * as ahead_ from './ahead.js';
import { pace as pace_ } from './voicebox.js';
export { taped, near, listed };
/* One voice for the book. Breaths come from the page as they are needed, are made well ahead of the ear and
   laid end to end on the audio clock. The voice stops for one reason only: that it was asked to. A breath
   that fails is made again; a worker that dies is replaced and goes on with the breath it died on. */
let w = null, two = null, up = 0, broke = '', seq = 0, rate = 1, state = () => {}, Q = [], next = 0, live = [], timer = 0, voice = 'heart', tongue = 'en', here = '', hold = () => {}, held = false, src = null, line = () => {}, over = null, cold = false, falls = [], stuck = { t: 0, at: 0, n: 0 }, wait = { n: 0, t: 0 }; const pace = { vi: 0, en: 0 }; try { Object.assign(pace, JSON.parse(localStorage.getItem('giong-nhip') || '{}')); } catch { /* first time */ }
/* opening a voice takes the most memory of anything here. If the page went down in that moment, the next visit knows which voice it was */
const DOOR = 'giong-dang-mo', door = l => { try { l ? localStorage.setItem(DOOR, l) : localStorage.removeItem(DOOR); } catch { /* not kept */ } }; export let fell = '';
/* a page closed by hand while a voice was opening looks the same as one that went down. Only twice in a row counts */
const FALLS = 'giong-nga'; try { const was = localStorage.getItem(DOOR) || ''; if (was) { const n = +(localStorage.getItem(FALLS) || 0) + 1; localStorage.setItem(FALLS, n); if (n > 1) fell = was; trace('mở dở', was, n); } } catch { /* not kept */ } door(''); addEventListener('pagehide', () => door('')); document.addEventListener('visibilitychange', () => document.hidden && door(''));
export const VOICES = { en: [['heart', 'Heart', 'Ấm và tự nhiên'], ['khe', 'Heart khẽ', 'Pha chút thì thầm, chậm hơn'], ['emma', 'Emma', 'Kiểu Anh, điềm đạm']], vi: [['linh', 'Ngọc Linh', 'Trầm ấm, kể chuyện'], ['ly', 'Trúc Ly', 'Tự nhiên, gần gũi'], ['duyen', 'Mỹ Duyên', 'Chậm rãi, đọc truyện'], ['trang', 'Đoan Trang', 'Cao, trong']] };
/* the files come to the device beforehand, while nobody is waiting for them; where the device keeps nothing, not again and again */
const AT = 'giong-san', mem = (k, v) => { try { return v === undefined ? localStorage.getItem(k) || '' : localStorage.setItem(k, v); } catch { return ''; } }; let bringer = null;
const HAVE = 'giong-du', has = l => mem(HAVE).split(',').includes(l), gained = l => { if (!has(l)) mem(HAVE, [mem(HAVE), l].filter(Boolean).join()); };
const errand = (msg, on) => { let k; try { k = new Worker(new URL('voice-keep.js', import.meta.url), { type: 'module' }); } catch { return null; } k.onerror = () => { k.terminate(); on({ end: true, net: 'worker' }); }; k.onmessage = ({ data }) => { if (data.end) k.terminate(); on(data); }; k.postMessage(msg); return k; };
export function bring(langs) { if (bringer || mem(AT) === 'khong' || navigator.connection?.saveData) return; bringer = errand({ langs }, d => { if (d.have) gained(d.have); if (!d.end) return; if (d.whole === false) mem(AT, 'khong'); if (d.net) { console.warn('voice files:', d.net); bringer = null; } }); }
export const lacking = langs => new Promise(ok => { if (mem(AT) === 'khong') return ok(0); errand({ langs, look: true }, d => { if (!d.end) return; if (!d.need) return ok(0); mem(HAVE, langs.filter(l => !d.need[l]).join()); ok(Object.values(d.need).reduce((a, b) => a + b, 0)); }) || ok(0); });
export const free = () => ['wifi', 'ethernet'].includes(navigator.connection?.type);
/* opening a voice before it is asked for is a kindness, not a need: a device that once went down over it is spared */
if (fell) mem('giong-tu-mo2', 'khong'); export const willing = l => mem('giong-tu-mo2') !== 'khong' && (has(l) || free());
/* the opening of every book was read beforehand by these same two voices and lies ready beside the page: a book opened for the first time speaks at once too */
let list = null, boxes = new Map(); const HOUSE = { vi: 'linh', en: 'heart' };
export async function opening(b, l) {
  if (typeof b !== 'number') return; const L = await (list ||= grab('openings.json').catch(() => { list = null; return {}; })), at = L[`${b}.${l}`]; if (at === undefined) return; if (!boxes.has(at)) { const p = pack('/_blob/' + L.at[at]); boxes.set(at, p); p.catch(() => boxes.delete(at)); if (boxes.size > 3) boxes.delete(boxes.keys().next().value); } return boxes.get(at).catch(() => null);
}
async function premade(b) { if (Q[0] && onTape(Q[0])) return;
  const l = tongue, v = HOUSE[l]; if (voice !== v || rate !== 1) return; const P = await opening(b, l), T = P?.T[`${b}.${l}`]; if (!T) return; const C = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  await Promise.all(T.map(async ([t, mid, n], i) => { const key = `${l} ${v} ${l === 'vi' ? .93 : .9} ${mid ? '~' : ''}${t}`; if (recent.has(key)) return; try { const a = (await new C(1, 1, 24000).decodeAudioData(await P.get(`${b}.${l}.${i}`).arrayBuffer())).getChannelData(0); let s = 0; while (s < a.length && Math.abs(a[s]) < .002) s++; s = Math.max(0, s - 240); keep({ key, y: a.slice(s, s + n) }); } catch { /* it will be made here instead */ } }));
}
/* what lies ready for this place is taken from the device first, then from the page */
const ready = async (b, k) => { await recall(b); if (k && !recent.has(k)) await premade(b); };
/* the first breaths at the place where each book was left stay on the device, so that the next visit begins at once */
let shelf = null; const box = () => shelf ||= new Promise(ok => { try { const r = indexedDB.open('phongdoc-loi', 1); r.onupgradeneeded = () => r.result.createObjectStore('b'); r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => ok(null); setTimeout(ok, 3000, null); } catch { ok(null); } });
const FRONT = 12; let front = null;
async function recall(b) { const d = await box(); if (b === undefined) return; if (!d) return far(b); await new Promise(ok => { const q = d.transaction('b').objectStore('b').get(b); q.onerror = ok; q.onsuccess = () => { for (const [k, y] of q.result?.l || []) if (!recent.has(k)) keep({ key: k, y: Float32Array.from(y, v => v / 32767) }); ok(q.result); }; }).then(r => r || far(b)); }
async function far(b) { for (const [k, y] of await ahead_.get(b, tongue)) if (!recent.has(k)) keep({ key: k, y }); }
let laying = 0; function store() { clearTimeout(laying); laying = setTimeout(async () => { const f = front; if (!f || f.b === undefined) return; const l = []; for (const k of f.k) { const y = recent.get(k); if (!y) break; l.push([k, Int16Array.from(y, v => Math.max(-1, Math.min(1, v)) * 32767)]); } if (!l.length || l.length <= f.n) return; f.n = l.length; if (f.mine && l.length === f.k.length) ahead_.put(f.b, tongue, l); const d = await box(); if (!d) return; try { const s = d.transaction('b', 'readwrite').objectStore('b'); s.put({ l, t: Date.now() }, f.b); const q = s.getAllKeys(); q.onsuccess = () => { if (q.result.length > 40) s.delete(q.result.find(k => k !== f.b)); }; } catch { /* not kept */ } }, 400); }
export const loading = f => { state = f; f(up, broke); }; export const loaded = (l = tongue) => l === here ? up : 0;
/* a second pair of lungs. When one worker alone cannot keep well ahead of the ear, another makes every other
   breath. It costs memory, so it is tried with care: a page that went down while opening it never tries again. */
const PAIR = 'giong-doi', pairs = v => { try { return v === undefined ? localStorage.getItem(PAIR) || '' : localStorage.setItem(PAIR, v); } catch { return 'no'; } }; if (pairs() === 'thu') pairs('no'); addEventListener('pagehide', () => pairs() === 'thu' && pairs(''));
const alone = (say = '') => { if (!two) return; two.terminate(); two = null; if (say) { console.warn('second voice:', say); pairs('no'); } for (const j of Q) if (!j.y && j.by) { j.by = 0; j.sent = 0; j.n = ++seq; } }, quick = () => (pace[tongue] || .7) * (two?.up ? .55 : 1);
let idle = 0; function pair() {
  if (two || tongue !== 'vi' || up < 1 || !over || pace.vi < .5 || (navigator.hardwareConcurrency || 4) < 4 || pairs() === 'no') return; pairs('thu'); let me; try { me = two = new Worker(new URL('linh-w.js', import.meta.url), { type: 'module' }); } catch { return; }
  me.onerror = e => two === me && (alone(e.message || 'fell'), feed()); me.onmessage = ({ data: d }) => { if (two !== me) return; if (d.fail) { alone(d.fail); return feed(); } if (d.load !== undefined) { if (d.load === 1) { me.up = true; setTimeout(() => two === me && pairs('co'), 15000); } return; } if (d.oops) return console.warn('voice:', d.oops); if (d.n === undefined) return; const j = Q.find(j => j.n === d.n); if (j && !d.y && !d.none) { alone(); return feed(); } got(d); };
}
/* a breath is given to whichever has less to do */
const owe = k => Q.reduce((n, j) => n + (j.sent && !j.y && (j.by || 0) === k ? cost(j) : 0), 0), post = (j, m) => { const b = two?.up && owe(1) < owe(0); j.by = b ? 1 : 0; (b ? two : w)?.postMessage(m); }, drop = () => { for (const x of [w, two]) x?.postMessage({ drop: seq }); };
const early = new Map(); function got(d) { const j = Q.find(j => j.n === d.n); if (!j) { const k = early.get(d.n); if (k && d.y) { keep({ key: k, y: d.y }); if (front?.k.includes(k)) store(); } early.delete(d.n); return; } j.y = d.y || new Float32Array(0); keep(j); if (front?.k.includes(j.key)) store(); lay(); }
/* one language at a time: the other voice steps out, so the tablet never holds two */
let moved = 0; export function warm(l = tongue) {
  if (w && here === l) return; if (w) { alone(); w.terminate(); w = null; up = 0; door(''); } tongue = here = l; broke = ''; moved = performance.now(); trace('mở giọng', l); let me = null;
  try { me = w = new Worker(new URL(l === 'vi' ? 'linh-w.js' : 'en-w.js', import.meta.url), { type: 'module' }); } catch (e) { broke = e.message; state(up, broke); return; }
  me.onerror = e => w === me && lost(e.message); me.onmessage = ({ data: d }) => {
    if (w !== me) return; if (d.fail) return lost(d.fail); if (d.load !== undefined) { if (Math.floor(d.load * 5) !== Math.floor(up * 5)) trace('tải', l, d.load.toFixed(2)); up = d.load; moved = performance.now(); door(up > .985 && up < 1 ? l : ''); if (up === 1) mem(FALLS, 0); state(up, broke); if (up === 1 && wish && !over) order(wish); return; } if (d.oops) return console.warn('voice:', d.oops);
    if (d.y?.length > 24000) { pace[l] = pace[l] ? pace[l] * .6 + d.took * .4 : d.took; try { localStorage.setItem('giong-nhip', JSON.stringify(pace)); } catch { /* not kept */ } pair(); }
    if (d.n === undefined) return; if (!d.y && !d.none && Q.some(j => j.n === d.n)) return lost('breath');   /* three tries in the worker came to nothing: a fresh one takes over */
    got(d); };
}
/* the worker is gone. What it still owed is asked of the next one, unless this happens again and again */
function lost(m) {
  door(''); alone(); w?.terminate(); w = null; up = 0; early.clear(); const now = Date.now(); falls = falls.filter(t => now - t < 180000); falls.push(now); console.warn('voice lost:', m); trace('hỏng', m, falls.length);
  if (falls.length > 3 || !over) { broke = m || 'worker'; falls = []; state(up, broke); const o = over; over = null; stop(); o?.no(Object.assign(new Error(broke), { code: 'broken' })); return; }
  for (const j of Q) if (!j.y) { j.sent = 0; j.n = ++seq; } setTimeout(() => { if (over) { warm(); feed(); } }, 300);
}
/* the last breaths made stay at hand, so that a page turned back costs no waiting */
const recent = new Map(), speed = () => (tongue === 'vi' ? .93 : .9) * rate, mark = j => `${tongue} ${voice} ${speed()} ${j.mid ? '~' : ''}${j.t}`, keep = j => { if (!j.y.length) return; recent.set(j.key, j.y); if (recent.size > 70) recent.delete(recent.keys().next().value); };
/* a good way ahead of the ear: a slow spell of the tablet must not reach the listener */
const AHEAD = 200, cost = j => j.y ? j.y.length / 24000 : Math.max(1.5, j.t.length / 15);
/* what was read beforehand knows at which second each of its sentences begins; a reader who starts in the middle hears it from there */
const cuts = new Map(), onTape = j => !j.no && j.c !== undefined && taped(j.b, tongue, j.c, voice);
function whole(j) { if (!j.from) return; const at = j.parts[j.from][1]; j.t = j.t.slice(at); j.parts = j.parts.slice(j.from).map(([k, x]) => [k, x - at]); j.from = 0; j.all = null; }
function fit(j, y) {
  const s = cuts.get(j.key), A = j.all ||= { p: j.parts, from: j.from || 0 }; if (!s || s.length !== A.p.length) { if (A.from) { const at = A.p[A.from][1], a = still(y, Math.min(y.length / 24000, at / j.t.length * y.length / 24000 + .15)); y = y.subarray(Math.round(a * 24000)); whole(j); } j.y = y; return; }
  const a = A.from ? s[A.from] : 0, long = y.length / 24000 - a; j.y = a ? y.subarray(Math.round(a * 24000)) : y; j.parts = A.p.slice(A.from).map(([k], i) => [k, i ? (s[i + A.from] - a) / long * j.t.length : 0]);
}
async function play(j) { const n = j.n, r = rate, key = j.key, T = await tape(j.b, tongue, j); if (T) { cuts.set(key, T.s.map(x => x / r)); if (cuts.size > 90) cuts.delete(cuts.keys().next().value); keep({ key, y: pace_(T.y, r) }); } if (j.n !== n || !Q.includes(j)) return; if (T) fit(j, recent.get(key)); else { trace('không có bản thu', j.b, j.c); j.no = 1; j.sent = 0; whole(j); feed(); } lay(); }
function send(j) { j.sent = 1; const h = recent.get(j.key = mark(j)); if (h) { fit(j, h); return true; } if (onTape(j)) { play(j); return false; } whole(j); j.key = mark(j); if (bringer) { bringer.terminate(); bringer = null; } warm(); for (const [n, k] of early) if (k === j.key) { early.delete(n); j.n = n; j.by = 0; return false; } post(j, { n: j.n, t: j.t, mid: j.mid, voice, speed: speed() }); return false; }
function feed() {
  let secs = 0, old = false; for (const j of Q) { if (!j.on) secs += cost(j); if (!j.sent) old = send(j) || old; }
  while (src && secs < AHEAD) { const u = src(); if (!u) { src = null; break; } const j = { ...u, n: ++seq }; Q.push(j); old = send(j) || old; secs += cost(j); } if (old) lay();
}
let told = false; function start(j, t, from) {
  const { ac, node } = speaker(), long = j.y.length / 24000; j.on = t - from; j.off = j.on + long; next = j.off + (long ? j.gap / Math.sqrt(rate) : 0); if (long - from < .01) return;
  const b = ac.createBuffer(1, j.y.length, 24000); b.getChannelData(0).set(j.y); const s = ac.createBufferSource(); s.buffer = b; s.connect(node); s.start(t, from); live.push(s); if (!told) { told = true; trace('phát', ac.state, long.toFixed(1)); } j.s = s; s.onended = () => { live = live.filter(x => x !== s); };
}
/* the quietest hundredth of a second in the last third of one */
function still(y, at) { const e = Math.min(y.length, Math.floor(at * 24000)), W = 240; let low = Infinity, best = e; for (let i = e; i > Math.max(0, e - 8400); i -= 120) { let s = 0; for (let k = i; k < i + W && k < y.length; k += 2) s += y[k] * y[k]; if (s < low * .7) { low = s; best = i; } } return best / 24000; }
function lay() {
  const S = speaker(); if (!S || cold) return; const { ac } = S;
  /* a slower tablet: when the voice has run dry, gather a few breaths first, so that it never breaks off again at once */
  if (next <= ac.currentTime + .02 && Q.some(j => !j.on)) { let s = 0, open = !!src; for (const j of Q) { if (j.on) continue; if (!j.y) { open = true; break; } s += j.y.length / 24000; } const p = quick(), dry = open && s < (next ? Math.min(18, 5 + 14 * Math.max(0, p - .75)) : p > .9 ? Math.min(14, 20 * (p - .75)) : 2.6); if (dry !== held && next) hold(held = dry); if (dry) return; }
  for (const j of Q) { if (j.on) continue; if (!j.y) break; start(j, Math.max(next, ac.currentTime + .06), 0); }
}
/* when each sentence of a breath begins, by its share of the letters: near enough for the eye */
function look() {
  const S = speaker(); if (!S || cold) return; const { ac } = S, t = ac.currentTime, now = performance.now();
  /* a system that has put the sound to sleep, or a clock that says it runs and does not */
  if (now - stuck.t > 1000) {
    const still = t === stuck.at && Q.some(j => j.on); stuck = { t: now, at: t, n: still ? stuck.n + 1 : 0 }; if (still && !document.hidden) { if (ac.state !== 'running') ac.resume().catch(() => {}); else if (stuck.n === 3) trace('đồng hồ đứng'), ac.suspend().then(() => ac.resume()).catch(() => {}); if (stuck.n === 5) hold('tap'); }
    if (w && up < 1 && !document.hidden && now - moved > 90000 && Q.some(j => !j.y)) { moved = now; lost('stuck'); }
    const j = Q.find(j => !j.y); if (!j || up < 1 || document.hidden || wait.n !== j.n) wait = { n: j?.n, t: now }; else if (now - wait.t > 90000) { wait.t = now; lost('silent'); }
  }
  while (Q.length && Q[0].on && t >= Q[0].on) { const j = Q[0], d = (j.off - j.on) || 1; while (j.parts?.length && t >= j.on + d * j.parts[0][1] / j.t.length) { const [k] = j.parts.shift(); line(k); if (Q[0] !== j) return; } if (t < j.off) break; Q.shift(); feed(); }
  if (!Q.length && !src) { clearInterval(timer); timer = 0; const o = over; over = null; setTalk(false); o?.ok(); }
}
onAwake(() => { if (over && !cold) { lay(); look(); } });
const quiet = () => { live.forEach(s => { try { s.onended = null; s.stop(); } catch { /* done */ } }); live = []; };
/* breaths for the page in front of the reader, wanted before anyone has pressed anything */
let wish = null, asked = 0; function order(l) { wish = null; drop(); early.clear(); for (const u of l) { const k = mark(u); if (recent.has(k)) continue; early.set(++seq, k); w.postMessage({ n: seq, t: u.t, mid: u.mid, voice, speed: speed() }); } }
function stop(soft) { asked++; wish = null; if (soft !== true) { drop(); early.clear(); } clearTimeout(idle); idle = setTimeout(() => !over && alone(), 60000); src = null; Q = []; next = 0; held = false; cold = false; quiet(); clearInterval(timer); timer = 0; setTalk(false); const o = over; over = null; o?.no(Object.assign(new Error('stopped'), { code: 'stopped' })); }
export const tts = {
  /* from: gives the next breath { t, parts, gap, mid } each time it is called, and nothing at the end. The promise ends when the last word has been heard */
  read(from, o, f = () => {}) { const one = from(), all = from; from = () => one && !from.on ? (from.on = 1, one) : all();
    /* what is being made for this very place goes on being made; anything else gives way */
    const k = one && voice === o.voice && rate === (o.rate || 1) && here === o.language && mark(one); stop(!!k && (recent.has(k) || [...early.values()].includes(k))); voice = o.voice; rate = o.rate || 1; tongue = o.language; line = f; stuck = { t: performance.now(), at: -1, n: 0 }; told = false; const T = onTape(one || {}); trace('bấm nghe', o.book, o.language, o.voice, T ? 'bản thu' : 'tự đọc', speaker()?.ac.state); if (!T) warm(); if (!T && !w) return Promise.reject(Object.assign(new Error(broke), { code: 'broken' })); src = from; setTalk(true); timer = setInterval(look, 60); return new Promise((ok, no) => { over = { ok, no }; feed(); const me = over; if (Q[0] && !Q[0].y && !T) ready(o.book, Q[0].key).then(() => { if (over !== me) return; let hit = false; for (const j of Q) if (!j.y && recent.has(j.key)) { j.y = recent.get(j.key); hit = true; } if (hit) lay(); }); }); },
  speak(t, o) { const l = [{ t, parts: [], gap: 0 }]; return tts.read(() => l.shift(), o); },
  /* the first breaths of the page in front of the reader, made while it is still being read in silence, so that the voice begins at once */
  async ahead(from, o, secs = 24) { if (over) return; const me = ++asked, l = []; voice = o.voice; rate = o.rate || 1; tongue = o.language; for (let s = 0; s < secs;) { const u = from(); if (!u) break; s += cost(u); l.push(u); }
    if (l[0] && onTape(l[0])) { for (const u of l.slice(0, 2)) { const key = mark(u), r = rate; if (recent.has(key) || !onTape(u)) continue; const T = await tape(u.b, tongue, u); if (!T) return; cuts.set(key, T.s.map(x => x / r)); keep({ key, y: pace_(T.y, r) }); } return; }
    front = { b: o.book, k: l.slice(0, FRONT).map(mark), n: 0, mine: secs > 40 }; await ready(o.book, front.k[0]); if (me !== asked || over) return; if (front.k.every(k => recent.has(k))) front.n = FRONT; if (secs && w && here === o.language) up === 1 ? order(l) : wish = l; },
  /* a rest, even in the middle of a word, and on again from that very place */
  freeze() { const S = speaker(); if (!S || cold || !over) return false; const t = S.ac.currentTime; cold = true; for (const j of Q) if (j.on) j.at = Math.max(0, Math.min(t - j.on, j.off - j.on)); quiet(); setTalk(false); return true; },
  /* a breath cut short is taken up at the still point before the word it was in, so that nothing is lost and nothing said twice */
  thaw() { const S = speaker(); if (!S || !cold) return false; const { ac } = S; cold = false; setTalk(true); if (ac.state !== 'running') ac.resume().catch(() => {}); next = 0; const t = ac.currentTime + .08; for (const j of Q) if (j.on) { const long = j.off - j.on; start(j, Math.max(next, t), j.at > long - .02 ? long : j.at ? still(j.y, j.at) : 0); } feed(); lay(); return true; },
  onHold(f) { hold = f; }, stop,
  /* a book of pictures needs no voice: give its memory back */
  rest() { stop(); alone(); door(''); w?.terminate(); w = null; up = 0; },
  /* the speed changes with the next breath that has not been heard yet */
  setRate(r) { rate = r; drop(); const ac = speaker()?.ac, now = ac ? ac.currentTime + .1 : 0; next = 0; for (const j of Q) if (j.on && j.on <= now) next = j.off + j.gap; else { if (j.s) { j.s.onended = null; try { j.s.stop(); } catch { /* gone */ } } j.on = 0; j.s = null; j.y = null; j.sent = 0; j.n = ++seq; } feed(); }
};
