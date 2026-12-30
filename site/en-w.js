/* The English reading voice, made on this device: Kokoro-82M (hexgrad, Apache-2.0) on ONNX Runtime Web (MIT). */
import * as ort from './voice/ort.js';
import { learn, phonemes } from './saying.js';
import { bin, list, json, finish, serve, engine, rests } from './voicebox.js';
let C, V = {}, net;
const half = h => { const s = h >> 15 ? -1 : 1, e = (h >> 10) & 31, m = h & 1023; return s * (e ? 2 ** (e - 15) * (1 + m / 1024) : 2 ** -14 * (m / 1024)); };
serve(async () => {
  const l = await list('voice/set-en.json'), F = l.F; C = l.C; const w = await bin(F.w); await learn(() => json(F.s));
  const b = await bin(F.e), f = Float32Array.from(new Uint16Array(b.buffer, 0, b.byteLength >> 1), half), n = C.rows * 256; C.voices.forEach((k, i) => { V[k] = f.subarray(i * n, (i + 1) * n); });
  ort.env.wasm.numThreads = 1; ort.env.wasm.wasmBinary = engine(w, 330); ort.env.logLevel = 'error'; net = await ort.InferenceSession.create(await bin(F.k), { executionProviders: ['wasm'] });
}, async ({ t, voice, speed, mid }) => {
  const ph = phonemes(t); if (!/\p{L}/u.test(ph)) return null; const a = []; for (const c of ph) { const i = C.vocab[c]; if (i !== undefined) a.push(i); } if (a.length > C.rows - 2) a.length = C.rows - 2; const v = V[voice] || V[C.voices[0]], b = performance.now(), k = a.length * 256;
  const r = await net.run({ input_ids: new ort.Tensor('int64', BigInt64Array.from([0, ...a, 0], BigInt), [1, a.length + 2]), style: new ort.Tensor('float32', v.slice(k, k + 256), [1, 256]), speed: new ort.Tensor('float32', Float32Array.of(speed), [1]) }), y = finish(rests(Object.values(r)[0].data, ph), .006, mid ? 900 : 1900);
  return { y, took: (performance.now() - b) / 1000 / (y.length / 24000) };
});
