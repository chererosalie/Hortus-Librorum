/* What both reading voices share: fetching their large files once, keeping them on the device, and finishing the sound. */
const NO = new Uint8Array(128); [...Array(94)].map((_, i) => i + 33).filter(c => ![34, 92, 60].includes(c)).forEach((c, i) => { NO[c] = i; });
let db = null; const open = () => db ||= new Promise(ok => { try { const r = indexedDB.open('phongdoc-giong', 1); r.onupgradeneeded = () => r.result.createObjectStore('f'); r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => ok(null); setTimeout(ok, 4000, null); } catch { ok(null); } });
const kept = async k => { const d = await open(); return d && new Promise(ok => { const q = d.transaction('f').objectStore('f').get(k); q.onsuccess = () => ok(q.result); q.onerror = () => ok(null); }); };
const keep = async (k, v) => { const d = await open(); if (d) await new Promise(ok => { try { const t = d.transaction('f', 'readwrite'); t.objectStore('f').put(v, k); t.oncomplete = t.onerror = t.onabort = ok; } catch { ok(); } }); };
/* files of earlier voices make room */
const tidy = async names => { const d = await open(); if (d && names.length) await new Promise(ok => { try { const t = d.transaction('f', 'readwrite'), s = t.objectStore('f'), q = s.getAllKeys(); q.onsuccess = () => { for (const k of q.result) if (!names.includes(k)) s.delete(k); }; t.oncomplete = t.onerror = t.onabort = ok; } catch { ok(); } }); };
let got = 0, all = 1; const tell = n => { got += n; postMessage({ load: Math.min(.99, got / all) }); };
const again = async (n, e) => { if (n > 2) throw new Error('net ' + (e?.message || e)); await new Promise(k => setTimeout(k, 800 * (n + 1))); };
async function fetched(url) { for (let n = 0; ; n++) try { const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); return new Uint8Array(await r.arrayBuffer()); } catch (e) { await again(n, e); } }
/* two signs carry thirteen bits; the text sits between [" and "], and is turned back into bytes while it is still arriving */
function unpacker(out, o) {
  let a = 0, n = 0, first = -1, skip = 2, tail = [];
  const sign = c => { if (skip) { skip--; return; } if (first < 0) { first = c; return; } a = (a << 13) | (NO[first] * 91 + NO[c]); first = -1; n += 13; while (n >= 8) { n -= 8; if (o < out.length) out[o++] = a >>> n; } a &= 255; };
  return { eat(p) { if (p.length < 2) { tail.push(...p); while (tail.length > 2) sign(tail.shift()); return; } for (const c of tail) sign(c); const e = p.length - 2; for (let i = 0; i < e; i++) sign(p[i]); tail = [p[e], p[e + 1]]; }, get end() { return o; } };
}
/* or the bytes lie bare inside a picture file, in a chunk of their own that starts at byte 41 */
function bare(out, o) { let skip = 41, n = 0; return { eat(p) { let i = 0; for (; skip && i < p.length; i++, skip--) if (skip <= 8 && skip > 4) n = n * 256 + p[i]; const q = p.subarray(i, i + n); out.set(q, o); o += q.length; n -= q.length; }, get end() { if (n || skip) throw new Error('short'); return o; } }; }
async function part(url, out, o) { for (let n = 0; ; n++) { let mine = 0; try { const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); const u = (url.endsWith('.png') ? bare : unpacker)(out, o); if (!r.body) { const b = new Uint8Array(await r.arrayBuffer()); tell(mine = b.length); u.eat(b); } else for (const rd = r.body.getReader(); ;) { const { done, value } = await rd.read(); if (done) break; mine += value.length; tell(value.length); u.eat(value); } return u.end; } catch (e) { tell(-mine); await again(n, e); } } }
const named = f => f.n + '@' + f.v, has = async k => { const d = await open(); return !!d && new Promise(ok => { const q = d.transaction('f').objectStore('f').count(k); q.onsuccess = () => ok(q.result > 0); q.onerror = () => ok(false); }); };
/* never fetch the same file twice at once: whoever comes second waits, and finds it kept,
   but not for long: another window put to sleep may hold the door for ever, and some places refuse the asking itself */
const alone = async (k, f) => { if (!navigator.locks) return f(); let mine = false; const c = new AbortController(), t = setTimeout(() => c.abort(), 8000); try { return await navigator.locks.request('giong ' + k, { signal: c.signal }, () => { mine = true; clearTimeout(t); return f(); }); } catch (e) { clearTimeout(t); if (mine) throw e; return f(); } };
export const bring = async f => { const k = named(f); if (!await has(k)) await bin(f); return has(k); };
export const lacks = async f => !await has(named(f));
export const bin = async f => await has(named(f)) ? take(f) : alone(named(f), () => take(f));
async function take(f) {
  const k = named(f), h = await kept(k); if (h) { tell(f.w); return new Uint8Array(h); }
  let gz = new Uint8Array(f.g), o = 0; for (let i = 0; i < f.p; i++) o = await part(`voice/${f.n}${i}.${f.x ? 'png' : 'json'}`, gz, o);
  const out = new Uint8Array(f.s), ds = new DecompressionStream('gzip'), wr = ds.writable.getWriter(), rd = ds.readable.getReader(); let at = 0; (async () => { for (let i = 0; i < gz.length; i += 1 << 20) await wr.write(gz.subarray(i, i + (1 << 20))); await wr.close(); })().catch(() => {});
  for (;;) { const { done, value } = await rd.read(); if (done) break; if (at + value.length > out.length) throw new Error(k + ' long'); out.set(value, at); at += value.length; } gz = null; if (at !== f.s) throw new Error(k + ' ' + at); await keep(k, out.buffer); return out;
}
export const list = async url => { const C = JSON.parse(new TextDecoder().decode(await fetched(url))); all = C.files.reduce((n, f) => n + f.w, 7e5); await tidy(C.keep || []); return { C, F: Object.fromEntries(C.files.map(f => [f.n, f])) }; };
export const json = async f => JSON.parse(new TextDecoder().decode(await bin(f)));
/* cut the silence at both ends, bring every sentence to one loudness, soften the edges */
export function finish(w, quiet, tail = 1900) { let s = 0, e = w.length - 1; while (s < e && Math.abs(w[s]) < quiet) s++; while (e > s && Math.abs(w[e]) < quiet) e--; s = Math.max(0, s - 480); e = Math.min(w.length, e + tail); const y = w.slice(s, e); let p2 = 0, pk = .01, top = 0; for (const q of w) if (!(Math.abs(q) < 50)) throw new Error('not a number'); else top = Math.max(top, Math.abs(q)); if (top < .012) throw new Error('silence'); for (const q of y) { p2 += q * q; pk = Math.max(pk, Math.abs(q)); } const g = Math.min(2.5, .085 / Math.sqrt(p2 / y.length + 1e-9), .92 / pk); for (let i = 0; i < y.length; i++) y[i] *= g * Math.min(1, i / 240, (y.length - i) / 900); return y; }
/* The engine asks for a shared memory of up to four gigabytes, which an iPad or iPhone refuses ("Out of memory", and no voice at all).
   One thread needs nothing shared, so the request in its import table becomes an ordinary memory, with room set aside from the start. */
export function engine(w, mb) {
  globalThis.voicePages = mb * 16; const sign = [2, 3, 128, 2, 128, 128, 4], at = []; for (let i = 8; i < Math.min(w.length, 20000); i++) if (sign.every((b, k) => w[i + k] === b)) at.push(i); if (at.length !== 1) throw new Error('engine ' + at.length); w[at[0] + 1] = 1; return w.buffer;
}
/* the same voice, slower or quicker, its pitch untouched: short waves are laid nearer together or further apart, each
   moved by a few milliseconds to where it runs on from the one before (WSOLA). The engine itself is always left at its
   own pace: asked to fill more time than the words need, it fills it with words said twice */
export function pace(x, r) {
  if (Math.abs(r - 1) < .015 || x.length < 4000) return x;
  const N = 720, H = N / 2, R = 240, n = Math.round(x.length / r), y = new Float32Array(n + N), win = Float32Array.from({ length: N }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / N)); let at = 0;
  for (let i = 0; i < H; i++) y[i] = x[i] * (1 - win[i]);   /* the first half wave has no neighbour before it */
  for (let o = 0; o < n; o += H) {
    const want = Math.round(o * r); let best = want;
    if (o) { const g = at + H; let top = -Infinity; const lo = Math.max(0, want - R), hi = Math.min(x.length - N, want + R), score = (k, d) => { let c = 0, e = 1e-6; for (let i = 0; i < N; i += d) { const v = x[k + i] || 0; c += v * (x[g + i] || 0); e += v * v; } return c / Math.sqrt(e); };
      for (let k = lo; k <= hi; k += 4) { const s = score(k, 6); if (s > top) { top = s; best = k; } } top = -Infinity; const b = best; for (let k = Math.max(lo, b - 4); k <= Math.min(hi, b + 4); k++) { const s = score(k, 2); if (s > top) { top = s; best = k; } } if (hi < lo) best = Math.max(0, x.length - N); }
    for (let i = 0; i < N; i++) y[o + i] += (x[best + i] || 0) * win[i]; at = best;
  }
  return y.subarray(0, n);
}
/* The engine now and then draws breath in the middle of a phrase, where the writer put no mark, and lingers at the
   marks. ph is what was said, marks included. Each silence is matched with the mark it belongs to, by how much has been
   spoken before it; a silence that belongs to none closes up, the others keep a measured length. Only silence is touched */
const REST = { ',': .19, ';': .26, ':': .26, '—': .22, '.': .36, '!': .36, '?': .38, '…': .40 };
export function rests(x, ph, r = 1) {
  const H = 240, n = Math.floor(x.length / H), e = new Float32Array(n); let top = 0; for (let i = 0; i < n; i++) { let s = 0; for (let k = i * H; k < (i + 1) * H; k++) s += x[k] * x[k]; e[i] = Math.sqrt(s / H); top += e[i] * e[i]; } const low = Math.min(.012, Math.sqrt(top / n) * .085);
  let a = 0, b = n - 1; while (a < b && e[a] < low) a++; while (b > a && e[b] < low) b--; const S = []; let said = 0; for (let i = a; i <= b; i++) { if (e[i] >= low) { said++; continue; } const s = i; while (e[i] < low) i++; if (i - s > 8) S.push({ s, l: i - s, at: said }); else said += i - s; i--; } if (!S.length || said < 20) return x;
  const text = ph.trim(), M = []; let q = 0; for (let i = 0; i < text.length; i++) { const c = text[i]; if (REST[c] && i < text.length - 1) { if (/\s|["”’)]/.test(text[i + 1] || '')) M.push({ c, at: q }); } else if (/[\p{L}\p{M}]/u.test(c)) q++; }
  for (const m of M) m.at = m.at / Math.max(1, q) * said;
  /* the cheapest way to pair silences and marks, both in order. An unpaired mark costs a little, an unpaired silence by its length */
  const I = S.length, J = M.length, C = Array.from({ length: I + 1 }, () => new Float64Array(J + 1)), W = Array.from({ length: I + 1 }, () => new Uint8Array(J + 1)), reach = Math.max(38, said * .13);
  for (let i = 0; i <= I; i++) for (let j = 0; j <= J; j++) { if (!i && !j) continue; let c = Infinity, w = 0; if (i) { c = C[i - 1][j] + .25 + Math.min(1, S[i - 1].l / 40) * .75; w = 1; } if (j) { const k = C[i][j - 1] + .55; if (k < c) { c = k; w = 2; } } if (i && j) { const d = Math.abs(S[i - 1].at - M[j - 1].at) / reach; if (d < 1) { const k = C[i - 1][j - 1] + d; if (k < c) { c = k; w = 3; } } } C[i][j] = c; W[i][j] = w; }
  for (let i = I, j = J; i || j;) { const w = W[i][j]; if (w === 3) { S[i - 1].c = M[j - 1].c; i--; j--; } else if (w === 1) i--; else j--; }
  const cut = []; for (const g of S) { const keep = g.c ? Math.round(REST[g.c] * 100 * r) : 7; if (g.l > (g.c ? keep + 2 : 14)) cut.push([(g.s + Math.ceil(keep / 2)) * H, (g.s + g.l - Math.floor(keep / 2)) * H]); } if (!cut.length) return x;
  const F = 120, y = new Float32Array(x.length); let o = 0, from = 0; for (const [u, v] of cut) { y.set(x.subarray(from, u), o); o += u - from; for (let i = 0; i < F; i++) { const k = (i + 1) / F; y[o - F + i] = y[o - F + i] * (1 - k) + x[v - F + i] * k; } from = v; } y.set(x.subarray(from), o); return y.subarray(0, o + x.length - from);
}
/* one line at a time; a line nobody waits for any more is let go */
export function serve(start, make) {
  const jobs = [], S = { dead: -1 }; let busy = false; const up = start(); up.then(() => postMessage({ load: 1 }), e => postMessage({ fail: String(e?.message || e) }));
  async function halves(j, k) { const m = j.t.length / 2, a = [...j.t.matchAll(k > 3 ? /\s/g : /[,;:.!?]\s/g)].map(x => x.index + 1).sort((x, y) => Math.abs(x - m) - Math.abs(y - m))[0]; if (!a) return make({ ...j, speed: j.speed * .9 }); const A = await make({ ...j, t: j.t.slice(0, a), mid: true }), B = await make({ ...j, t: j.t.slice(a) }); if (!A || !B) return A || B; const y = new Float32Array(A.y.length + B.y.length); y.set(A.y); y.set(B.y, A.y.length); return { y, took: (A.took + B.took) / 2 }; }
  async function work() { if (busy) return; busy = true; try { await up; while (jobs.length) { const j = jobs.shift(); if (j.n <= S.dead) continue; let r = null; let ok = false; /* a sentence that comes out as noise or as silence is made again a hair slower, then in two halves: it is never passed over */
      for (let k = 0; k < 5 && !ok; k++) try { r = k < 3 ? await make({ ...j, speed: j.speed * (1 - .03 * k), k }) : await halves(j, k); ok = true; } catch (e) { postMessage({ oops: String(e?.message || e) }); await new Promise(f => setTimeout(f, 60)); } await new Promise(k => setTimeout(k)); if (j.n > S.dead) postMessage({ n: j.n, y: r?.y, took: r?.took, none: ok && !r }, r ? [r.y.buffer] : []); } } catch { /* told already */ } busy = false; }
  onmessage = ({ data }) => { if (data.drop !== undefined) { S.dead = data.drop; return; } jobs.push(data); work(); }; return S;
}
