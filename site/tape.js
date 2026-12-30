/* Chapters read beforehand by the two house voices. They are played as they are, so the device has nothing to
   open and nothing to make. A chapter that has not been read beforehand is made on the device, as before. */
import { pack, grab } from './base.js';
let L = null; const boxes = new Map(), fails = new Map(), list = grab('tapes.json').then(j => { L = j; }).catch(() => {});
const find = (n, l, c) => { const b = L?.[`${n}.${l}`]; if (!b) return null; const p = c === undefined ? b.p[0] : b.p.find(p => c >= p[1] && c <= p[2]); return p ? { v: b.v, at: p[0], b, p } : null; };
export const taped = (n, l, c, v) => { const f = find(n, l, c); return !!f && f.v === v && (fails.get(f.at) || 0) < 2; };
export const listed = () => list;
function box(at) {
  if (!boxes.has(at)) { const p = Promise.race([pack('/_blob/' + L.at[at]), new Promise((_, no) => setTimeout(() => no(new Error('slow')), 45000))]); boxes.set(at, p); p.catch(() => { boxes.delete(at); fails.set(at, (fails.get(at) || 0) + 1); }); while (boxes.size > 4) boxes.delete(boxes.keys().next().value); } return boxes.get(at);
}
/* brings the chapter near, before anyone asks to hear it */
export const near = (n, l, c) => { const f = find(n, l, c); if (f && !boxes.has(f.at)) box(f.at).catch(() => {}); return !!f; };
let line = Promise.resolve();
/* one breath: its sound, and the second at which each of its sentences begins. Nothing, if it was not read beforehand */
export function tape(n, l, u) {
  const f = find(n, l, u.c); if (!f) return Promise.resolve(null);
  return line = line.catch(() => {}).then(async () => {
    const P = await box(f.at), i = (P.T[u.c] || []).findIndex(x => x[0] === u.t && !!x[1] === !!u.mid); if (i < 0) return null; const [, , len, s] = P.T[u.c][i], C = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const a = (await new C(1, 1, 24000).decodeAudioData(await P.get(`${u.c}.${i}`).arrayBuffer())).getChannelData(0); let k = 0; while (k < a.length && Math.abs(a[k]) < .002) k++; k = Math.max(0, k - 240);
    const next = f.b.p.find(p => p[1] === f.p[2] + 1); if (next && u.c >= f.p[2] - 1 && !boxes.has(next[0])) box(next[0]).catch(() => {});
    return { y: a.slice(k, k + len), s };
  }).catch(() => null);
}
