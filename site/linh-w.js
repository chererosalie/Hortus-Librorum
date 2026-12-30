/* The reading voice, made on this device: VieNeu-TTS v3 Nano (Apache-2.0) on ONNX Runtime Web (MIT).
   Everything heavy happens here, away from the page, so turning a leaf never stutters. */
import * as ort from './voice/ort.js';
import { tables, phones } from './say.js';
import { bin, list, json, finish, serve, engine, pace, rests } from './voicebox.js';
let C, V, te, du, ve, de, nctx, nmask, nspk, nsty, S, steps = 12; const F = (a, d) => new ort.Tensor('float32', a, d);
async function start() {
  const l = await list('voice/set-vi.json'), f = l.F; C = l.C; const w = await bin(f.w); tables(await json(f.x), await json(f.y));
  ort.env.wasm.numThreads = 1; ort.env.wasm.wasmBinary = engine(w, 160); ort.env.logLevel = 'error';
  const O = async i => ort.InferenceSession.create(await bin(f[i]), { executionProviders: ['wasm'] }); te = await O('t'); du = await O('d'); ve = await O('v'); de = await O('c');
  V = Object.fromEntries(Object.entries(C.voices).map(([k, v]) => [k, { spk: F(Float32Array.from(v.spk), [1, 192]), sty: F(Float32Array.from(v.style), [1, 50, 256]) }])); nspk = F(Float32Array.from(C.nspk), [1, 192]); nsty = F(Float32Array.from(C.nsty), [1, 50, 256]);
  nctx = (await te.run({ ids: ids([C.bos, C.eos]), style: nsty })).ctx; nmask = mask(2);
}
const ids = a => new ort.Tensor('int64', BigInt64Array.from(a, BigInt), [1, a.length]), mask = n => new ort.Tensor('bool', new Uint8Array(n).fill(1), [1, n]);
/* the same sentence always sounds the same */
function rng(s) { return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const ch = new MessageChannel(); let wake = null; ch.port1.onmessage = () => wake?.(); const breathe = () => new Promise(r => { wake = r; ch.port2.postMessage(0); });
async function make({ n, t, en, mid, voice, speed, k: go = 0, st = steps, gd = st }) {
  const ph = phones(t, en, mid); if (!ph) return null; const b = performance.now(), a = [C.bos]; for (const c of ph) { const i = C.vocab[c]; if (i !== undefined) a.push(i); } a.push(C.eos); const v = V[voice] || V.linh, m = mask(a.length);
  const ctx = (await te.run({ ids: ids(a), style: v.sty })).ctx, sec = Math.min(15.5, Math.exp((await du.run({ ctx, ctx_mask: m, spk: v.spk })).log_seconds.data[0])), T = Math.max(2, Math.round(sec * C.fps)), r = rng(7 + go), x = new Float32Array(144 * T); for (let i = 0; i < x.length; i++) x[i] = Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.2831853 * r());
  for (let i = 0; i < st; i++) {
    const X = F(x.slice(), [1, 144, T]), k = F(Float32Array.of(i / st), [1]), p = (await ve.run({ x: X, t: k, ctx, ctx_mask: m, spk: v.spk, style: v.sty })).v.data, q = i < gd ? (await ve.run({ x: X, t: k, ctx: nctx, ctx_mask: nmask, spk: nspk, style: nsty })).v.data : p;
    for (let j = 0; j < x.length; j++) x[j] += (q[j] + 3 * (p[j] - q[j])) / st; await breathe(); if (n <= S.dead) return null;
  }
  const w = (await de.run({ x: F(x, [1, 144, T]) })).wav.data; const y = finish(pace(rests(w, ph), speed), .008, mid ? 900 : 1900);
  const took = (performance.now() - b) / 1000 / (y.length / 24000); if (y.length > 30000) steps = took > .85 ? 8 : took > .6 ? Math.min(steps, 10) : steps; return { y, took };
}
S = serve(start, make);
