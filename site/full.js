/* The whole screen for the room, where the browser grants it. It can only be asked for by a touch. */
const root = document.documentElement, d = document;
export const can = !!(d.fullscreenEnabled || d.webkitFullscreenEnabled) && !!(root.requestFullscreen || root.webkitRequestFullscreen);
export const is = () => !!(d.fullscreenElement || d.webkitFullscreenElement);
const quiet = p => p?.catch?.(() => {});
export function on() { if (!can || is()) return; try { quiet(root.requestFullscreen ? root.requestFullscreen({ navigationUI: 'hide' }) : root.webkitRequestFullscreen()); } catch { /* the room is shown in the page instead */ } }
export function off() { if (!is()) return; try { quiet((d.exitFullscreen || d.webkitExitFullscreen).call(d)); } catch { /* already left */ } }
const mark = () => { const f = is(), b = d.getElementById('fullb'); root.classList.toggle('full', f); b?.setAttribute('aria-label', f ? 'Thu nhỏ lại' : 'Toàn màn hình'); dispatchEvent(new Event('resize')); };
['fullscreenchange', 'webkitfullscreenchange'].forEach(k => d.addEventListener(k, mark));
