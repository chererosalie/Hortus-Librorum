/* The voices' large files are brought to the device in the quiet while the reader looks around the rooms,
   one after another. Nothing is opened here: this worker ends as soon as everything is at hand. Asked only
   to look, it says what each voice still lacks and brings nothing. */
import { list, bring, lacks } from './voicebox.js';
onmessage = async ({ data: { langs, look } }) => { try { let whole = true; const need = {}, seen = new Set(); for (const l of langs) { const C = await list(`voice/set-${l}.json`); need[l] = 0; for (const [n, f] of Object.entries(C.F)) if (look) { if (await lacks(f) && !seen.has(n + f.v)) { seen.add(n + f.v); need[l] += f.w; } } else whole = await bring(f) && whole; if (whole && !look) postMessage({ have: l }); } postMessage({ end: true, whole, need }); } catch (e) { postMessage({ end: true, whole: true, net: String(e?.message || e) }); } };
