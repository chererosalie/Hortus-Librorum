/* Texts pressed harder than gzip can: block sorting, move-to-front, adaptive binary coding. Undoes what build/vt/bw.js does, byte for byte. */
const S1 = 4, S2 = 7;
export function loosen(b) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), n = v.getUint32(0), at = v.getUint32(4), D = b, z = new Uint16Array(2048).fill(32768), e = new Uint16Array(1024).fill(32768), m = new Uint16Array(4096).fill(32768), q = new Uint16Array(2048).fill(32768), L = new Uint8Array(n), A = new Uint8Array(256).map((_, i) => i);
  let o = 12, rg = 0xffffffff, code = v.getUint32(8), h = 0, prev = 0, i = 0;
  const bit = (T, k) => { const a = T[k], c = T[k + 1], p = (a + c) >>> 5, bd = Math.imul(p < 1 ? 1 : p > 4095 ? 4095 : p, rg >>> 12) >>> 0; let r; if (code < bd) { rg = bd; T[k] = a + ((65535 - a) >> S1); T[k + 1] = c + ((65535 - c) >> S2); r = 1; } else { code = (code - bd) >>> 0; rg = (rg - bd) >>> 0; T[k] = a - (a >> S1); T[k + 1] = c - (c >> S2); r = 0; } while (rg < 16777216) { rg = (rg << 8) >>> 0; code = ((code << 8) | (o < D.length ? D[o] : 0)) >>> 0; o++; } return r; };
  while (i < n) {
    const x = prev > 3 ? 3 : prev;
    if (bit(z, 2 * (h * 4 + x))) { let g = 0; while (bit(e, 2 * (x * 64 + g))) if (++g > 30) throw new Error('chữ hỏng'); let k = 1; for (let j = g - 1; j >= 0; j--) k = k * 2 + bit(q, 2 * (g * 32 + j)); if (i + k > n) throw new Error('chữ hỏng'); L.fill(A[0], i, i + k); i += k; h = (h * 2 + 1) & 255; prev = 0; }
    else { let g = 0; while (g < 7 && bit(e, 2 * ((4 + x) * 64 + g))) g++; let t = 1; for (let j = g - 1; j >= 0; j--) t = t * 2 + bit(m, 2 * (g * 256 + t)); const c = A[t]; A.copyWithin(1, 0, t); A[0] = c; L[i++] = c; h = (h * 2) & 255; prev = 1 + (g > 0) + (g > 2); }
  }
  /* back from the sorted order: row 0 is the end mark, whose own sign stands at row `at` */
  const C = new Int32Array(257), N = new Uint32Array(n + 1); for (let k = 0; k < n; k++) C[L[k] + 1]++; C[0] = 1; for (let k = 1; k < 257; k++) C[k] += C[k - 1];
  for (let k = 0; k < n; k++) N[k < at ? k : k + 1] = C[L[k]]++;
  const out = new Uint8Array(n); for (let k = n - 1, p = 0; k >= 0; k--) { out[k] = L[p < at ? p : p - 1]; p = N[p]; } return out;
}
