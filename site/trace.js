/* What the voice did on this device, step by step: forty short lines, no words of any book. They lie in the
   reader's own private store, so that a voice that keeps silent on one device can be understood. */
import { cloud } from './kept.js';
const lines = [], ua = navigator.userAgent, kind = /iPhone/.test(ua) ? 'iphone' : /iPad/.test(ua) || /Mac/.test(ua) && navigator.maxTouchPoints > 1 ? 'ipad' : /Mac/.test(ua) ? 'mac' : 'khac'; let due = 0;
const send = async () => { due = 0; try { const c = await cloud(); await c?.doc('may-' + kind).set({ t: Date.now(), ua, w: innerWidth, h: innerHeight, j: JSON.stringify(lines) }); } catch { /* not today */ } };
export function trace(...a) { lines.push(new Date().toISOString().slice(5, 19) + ' ' + a.map(x => String(x).slice(0, 120)).join(' ')); if (lines.length > 40) lines.shift(); if (!due) due = setTimeout(send, 2500); }
/* does this device still know the page from the last visit? */
try { const was = localStorage.getItem('moc'); trace('mở trang', was ? 'còn nhớ từ ' + was : 'máy không nhớ gì'); localStorage.setItem('moc', new Date().toISOString().slice(0, 16)); } catch { trace('mở trang', 'không có chỗ nhớ'); }
addEventListener('pagehide', () => { if (due) { clearTimeout(due); send(); } });
