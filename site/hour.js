/* The hour outside and the season of the year, as the reader's own clock tells them. The rooms were painted
   in one light; this says how that light is turned. store 'gio' = 'sang' keeps every room as it was painted. */
import { store, clamp } from './base.js';
/* [hour, colour of the bright parts, colour of the shadows, how far the colours sink into the night] */
const N = [.40, .50, .72], M = [.27, .33, .50], D = [1, 1, 1];
const KEYS = [[0, N, M, .8], [4.6, N, M, .8], [5.7, [1, .84, .80], [.62, .62, .78], .3], [6.6, [1.05, .95, .86], [.92, .88, .92], .05], [8, D, D, 0], [15.8, D, D, 0], [17.1, [1.08, .93, .74], [.92, .82, .74], 0], [18.1, [1.02, .75, .66], [.46, .44, .62], .28], [19.3, N, M, .8], [24, N, M, .8]];
export const clock = () => { const t = window.__gio; if (t) return t; const d = new Date(); return { h: d.getHours() + d.getMinutes() / 60, m: d.getMonth() + 1 }; };
export const real = () => store.get('gio', 'that') === 'that';
/* seven numbers: the bright parts, the shadows, the depth of the night */
export function light() { if (!real()) return [1, 1, 1, 1, 1, 1, 0]; const { h } = clock(); let i = 0; while (KEYS[i + 1][0] < h) i++; const a = KEYS[i], b = KEYS[i + 1], k = clamp((h - a[0]) / (b[0] - a[0]), 0, 1), A = a.slice(1).flat(), B = b.slice(1).flat(); const L = A.map((v, j) => v + (B[j] - v) * k), q = L[6] > 0 ? 0 : clamp((lean - 5) / 55, 0, 1); return q ? L.map((v, j) => v + (LATE[j] - v) * q * (2 - q) * .9) : L; }
/* the light leans towards evening the longer one sits: minutes of this sitting, from the reading table */
let lean = 0; export const sit = m => { lean = m; }; const LATE = [1.10, .90, .68, .86, .74, .66, 0];
export const dark = () => light()[6] > .45;
export const season = () => { const { m } = clock(); return m === 12 || m === 1 ? 'dong' : m < 5 ? 'xuan' : m < 9 ? 'ha' : 'thu'; };
