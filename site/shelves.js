import * as THREE from './three.module.js';
import { bake, foil, V3 } from './room.js';
import { grab, clamp } from './base.js';
import { byNo } from './library.js';
import { tools, spine, trace, flat, cover, plate, hash, leatherOf } from './spines.js';
/* The real bookcases. Every titled book has one fixed place: a room, a bookcase, a shelf, a spot on it.
   In the fireplace room they stand in the room itself; the rainy room and the observatory each have
   an aisle of their own, built from one bookcase whose light was traced beforehand. */
export let plan = null; const PLACE = {};
export const placeOf = n => PLACE[n];
export const ROOM = { fire: 'Phòng đọc bên lò sưởi', rain: 'Phòng mưa đêm', obs: 'Đài thiên văn', tree: 'Nhà trên cây giữa rừng', loggia: 'Hiên đá bên hồ', train: 'Toa tàu qua dãy Alps', tea: 'Trà thất trong núi' };
export async function loadPlan() { plan = await grab('kho.json'); for (const b of plan.books || []) byNo[b.n] = Object.assign(b, { k: 1 }); for (const n in plan.star) if (byNo[n]) byNo[n].star = plan.star[n]; for (const n in plan.col) if (byNo[n]) byNo[n].col = plan.col[n]; for (const n in plan.dr) if (byNo[n]) byNo[n].dr = plan.dr[n]; plan.bays.forEach(b => b.rows.forEach(r => r?.b.forEach(n => { if (byNo[n]) byNo[n].c = r.c || b.c; }))); plan.bays.forEach((b, i) => { b.i = i; b.no = plan.bays.filter((o, j) => o.r === b.r && j <= i).length; b.of = plan.bays.filter(o => o.r === b.r).length; b.n = b.rows.reduce((s, r) => s + (r ? r.b.length : 0), 0); b.rows.forEach((r, k) => r?.b.forEach((n, j) => { PLACE[n] = { bay: i, row: k, j, r: b.r }; })); }); return plan; }

/* ---------- where the bookcases stand ---------- */
const X = V3(1, 0, 0), Z = V3(0, 0, 1), PXM = 2048;
/* groups: one straight run of bookcases. o: left foot of the run at the spine plane, u: to the right, n: towards the reader */
const FIRE = [
  { o: V3(-3.2, 0, -2.715), u: X, n: Z, bays: 2, w: 1.1, k: 0 }, { o: V3(1.0, 0, -2.715), u: X, n: Z, bays: 2, w: 1.1, k: 2 }, { o: V3(2.915, 0, -2.31), u: Z, n: V3(-1, 0, 0), bays: 3, w: 1.12, k: 4 }];
const LEVEL = { tree: [.98, 1.36, 1.74], loggia: [.98, 1.36, 1.74], train: [.98, 1.36, 1.74], tea: [.98, 1.36, 1.74], fire: [1.22, 1.56, 1.90], rain: [.98, 1.36, 1.74], obs: [.98, 1.36, 1.74] }, HIGH = { tree: .312, loggia: .312, train: .312, tea: .312, fire: .287, rain: .312, obs: .312 };
const sets = {};
export const groupsOf = r => sets[r]?.groups || [];

/* ---------- light on the spines ---------- */
/* a small grid per shelf: 15 across, 10 up the spine, 3 along the tops */
const gridAt = (g, u, v) => { const W = g[0].length - 1, H = g.length - 1, x = clamp(u, 0, 1) * W, y = clamp(v, 0, 1) * H, i = Math.min(W - 1, x | 0), j = Math.min(H - 1, y | 0), a = x - i, b = y - j; return [0, 1, 2].map(c => (g[j][i][c] * (1 - a) + g[j][i + 1][c] * a) * (1 - b) + (g[j + 1][i][c] * (1 - a) + g[j + 1][i + 1][c] * a) * b); };

/* ---------- one shelf of books, drawn as one mesh ---------- */
const N = 6;
class Shelf {
  constructor(set, bay, row, list, frame) {
    Object.assign(this, { set, bay, row, list, ...frame }); this.off = new Float32Array(list.length); this.hid = new Set(); this.size = 0;
    /* thickness follows the title, then the whole row is stretched to fill the shelf, never beyond a handsome width */
    const raw = list.map(b => .050 + .010 * hash(b.n + 1) + Math.min(.016, b.t.length * .0005)), sum = raw.reduce((a, b) => a + b, 0), k = clamp((this.w - .004) / sum, .6, 1.42); let x = 0;
    this.b = list.map((b, i) => { const w = raw[i] * k, h = this.h * (.86 + .14 * hash(b.n + 2)), o = { b, x, w: w - .0016, h, d: .165 + .03 * hash(b.n + 4), in: .007 * hash(b.n + 6) }; x += w; return o; });
    /* a few old volumes lie flat where a row ends early */
    this.pile = []; { const gap = this.w - x; if (gap > .13 && list.length) { const s = list[0].n * 7 + row, W = Math.min(.25, gap - .035); let y = 0; for (let i = 0, m = 2 + Math.round(hash(s) * 2); i < m; i++) { const h = .030 + .018 * hash(s + i * 3), w = W * (1 - .05 * i - .06 * hash(s + i)); this.pile.push({ x: x + .02 + (W - w) * hash(s + i * 5), y, w, h, c: ['oxblood', 'green', 'navy', 'brown', 'black', 'ochre'][Math.floor(hash(s + i * 11) * 6)] }); y += h + .0008; } } }
    const P = [], Q = [], U = [], A = [], B = [], I = []; const push = (p, n, u, l) => { P.push(...p); Q.push(...n); U.push(...u); A.push(...l[0]); B.push(...l[1]); return P.length / 3 - 1; };
    const S = this.w, TH = this.h + .012; this.TH = TH; this.start = []; const lum = (x, y, top) => this.light(x / S, y, top);
    for (const q of this.b) {
      this.start.push(P.length / 3); const x0 = q.x, x1 = q.x + q.w, r = Math.min(.013, q.w * .2), z = -q.in; let last = -1;
      for (let i = 0; i <= N; i++) { const a = i / N * Math.PI, px = (x0 + x1) / 2 - Math.cos(a) * q.w / 2, pz = z + Math.sin(a) * r - r, nx = -Math.cos(a) * .85, nz = .35 + Math.sin(a), nl = Math.hypot(nx, nz), sh = .58 + .42 * Math.sin(a); const c = []; for (const y of [0, q.h * .5, q.h]) { const l = lum(px, y / HIGH[this.set.id], 0).map(t => t.map(v => Math.sqrt(v * sh))); c.push(push([px, y, pz], [nx / nl, 0, nz / nl], [(x0 + q.w * i / N) / S, y / TH], l)); } if (last >= 0) I.push(last, c[0], c[1], last, c[1], last + 1, last + 1, c[1], c[2], last + 1, c[2], last + 2); last = c[0]; }
      for (const s of [-1, 1]) { const px = s < 0 ? x0 : x1, e = ((s < 0 ? x0 + .001 : x1 - .001)) / S, v = q.h * .80 / TH, c = []; for (const [pz, k] of [[z - r, .5], [z - q.d, .12]]) for (const y of [0, q.h]) c.push(push([px, y, pz], [s, 0, 0], [e, v + (y ? .012 : 0)], lum(px, y / HIGH[this.set.id], 0).map(t => t.map(v => Math.sqrt(v * k))))); s < 0 ? I.push(c[2], c[0], c[1], c[2], c[1], c[3]) : I.push(c[0], c[2], c[3], c[0], c[3], c[1]); }
      { const c = [], t = q.h - .003; for (const [pz, k] of [[z - r, 1], [z - q.d, .45]]) for (const px of [x0 + .002, x1 - .002]) c.push(push([px, t, pz], [0, 1, 0], [px / S, .995], lum(px, 1, 1).map(t => t.map(v => Math.sqrt(v * k))))); I.push(c[0], c[1], c[3], c[0], c[3], c[2]); }
    }
    this.start.push(P.length / 3); for (const q of this.pile) { const F = -.012, B = -.17, a = [q.x, q.x + q.w], e = [q.y, q.y + q.h], put = (px, y, pz, n, k, u, v) => push([px, y, pz], n, [u, v], lum(px, y / HIGH[this.set.id], 0).map(t => t.map(z => Math.sqrt(z * k)))), quad = (...c) => I.push(c[0], c[1], c[2], c[0], c[2], c[3]), u = a.map(z => z / S), v = e.map(z => z / TH), m = (v[0] + v[1]) / 2; quad(put(a[0], e[0], F, [0, -.35, .94], .7, u[0], v[0]), put(a[1], e[0], F, [0, -.35, .94], .7, u[1], v[0]), put(a[1], e[1], F, [0, .5, .87], 1, u[1], v[1]), put(a[0], e[1], F, [0, .5, .87], 1, u[0], v[1])); quad(put(a[0], e[1], F, [0, 1, 0], 1, u[0] + .004, m), put(a[1], e[1], F, [0, 1, 0], 1, u[0] + .008, m), put(a[1], e[1], B, [0, 1, 0], .3, u[0] + .008, m), put(a[0], e[1], B, [0, 1, 0], .3, u[0] + .004, m)); quad(put(a[0], e[0], B, [-1, 0, 0], .15, .5, .995), put(a[0], e[0], F, [-1, 0, 0], .5, .5, .995), put(a[0], e[1], F, [-1, 0, 0], .5, .5, .995), put(a[0], e[1], B, [-1, 0, 0], .15, .5, .995)); quad(put(a[1], e[0], F, [1, 0, 0], .5, .5, .995), put(a[1], e[0], B, [1, 0, 0], .15, .5, .995), put(a[1], e[1], B, [1, 0, 0], .15, .5, .995), put(a[1], e[1], F, [1, 0, 0], .5, .5, .995)); }
    const g = new THREE.BufferGeometry(), F = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); F('position', P, 3); F('normal', Q, 3); F('uv', U, 2); F('la', A, 3); F('lb', B, 3); g.setIndex(I); this.base = Float32Array.from(P); this.I = I; this.g = g;
    this.mat = new THREE.MeshStandardMaterial({ roughness: .46, envMap: set.env, envMapIntensity: .9 }); bake(this.mat, 'V', { range: [1, 1] }); const b0 = this.mat.onBeforeCompile; this.mat.onBeforeCompile = s => { b0(s); foil(s, .42); }; this.mat.customProgramCacheKey = () => 'bakespine';
    const m = this.mesh = new THREE.Mesh(g, this.mat); m.position.copy(this.o); m.quaternion.setFromUnitVectors(Z, this.n); m.userData.shelf = this; set.scene.add(m); m.updateMatrixWorld(); g.computeBoundingSphere();
  }
  light(u, v, top) { const L = this.set.lights[this.bay * 3 + this.row] || this.set.lights[this.row], a = this.x0 + u * this.w, f = a / this.W; return L.map(g => !g ? [0, 0, 0] : top ? gridAt(g.top, f, .5).map(v => v * .8) : gridAt(g.front, f, v)); }
  /* the lettering, painted once for a distant look and again, finer, for reading */
  paint(px) {
    if (this.size === px || !this.list.length) return; this.size = px; this.traced = this.list.map(b => { const p = reach(b.n); return p >= .995 ? 'x' : p > 0 ? Math.ceil(p * 20) : ''; }).join(); const c = document.createElement('canvas'), k = px / this.w; c.width = px; c.height = Math.round(this.TH * k); const x = c.getContext('2d', { alpha: false }); x.fillStyle = '#d8c294'; x.fillRect(0, 0, c.width, c.height);
    for (const q of this.b) { const H = q.h * k, w = (q.w + .0016) * k; spine(x, q.b, q.x * k, c.height - H, w, H); trace(x, q.b, reach(q.b.n), q.x * k, c.height - H, w, H); } for (const q of this.pile) flat(x, q.c, q.x * k, c.height - (q.y + q.h) * k, q.w * k, q.h * k, q.x);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; this.mat.map?.dispose(); const fresh = !this.mat.map; this.mat.map = t; if (fresh) this.mat.needsUpdate = true;
    t.onUpdate = () => { c.width = c.height = 1; t.onUpdate = null; }; this.canvasGone = true;
  }
  drop() { this.mat.map?.dispose(); this.mat.map = null; this.size = 0; this.mat.needsUpdate = true; }
  write(i) { const a = this.g.attributes.position, z = this.off[i], hid = this.hid.has(i); for (let v = this.start[i]; v < this.start[i + 1]; v++) { a.array[v * 3] = hid ? this.base[this.start[i] * 3] : this.base[v * 3]; a.array[v * 3 + 1] = hid ? 0 : this.base[v * 3 + 1]; a.array[v * 3 + 2] = this.base[v * 3 + 2] + (hid ? -.1 : z); } a.needsUpdate = true; }
  pull(i, z) { this.off[i] = z; this.write(i); }
  show(i, on) { on ? this.hid.delete(i) : this.hid.add(i); this.write(i); }
  find(vertex) { if (vertex >= this.start[this.list.length]) return -1; let i = 0; while (i < this.list.length - 1 && this.start[i + 1] <= vertex) i++; return i; }
  slot(i) { const q = this.b[i], r = V3(1, 0, 0).applyQuaternion(this.mesh.quaternion), at = this.o.clone().addScaledVector(r, q.x + q.w / 2).addScaledVector(this.n, -q.in + this.off[i]); at.y += q.h / 2; return { n: q.b.n, shelf: this, i, w: q.w, h: q.h, at, out: this.n, q: this.mesh.quaternion }; }
}

/* ---------- the sets ---------- */
const label = (set, text, at, n, W) => { const c = document.createElement('canvas'); c.width = 512; c.height = 56; plate(c.getContext('2d'), text, 512, 56); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.Mesh(new THREE.PlaneGeometry(W, W * 56 / 512), new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(set.plate, set.plate, set.plate) })); m.position.copy(at); m.quaternion.setFromUnitVectors(Z, n); set.scene.add(m); return m; };
function fill(set) {
  set.shelves = []; for (const g of set.groups) for (let k = 0; k < g.bays; k++) {
    const bay = plan.bays.find(b => b.r === set.id && b.no === g.k + k + 1); if (!bay) continue;
    bay.rows.forEach((r, j) => { if (!r) return; const pad = set.id === 'fire' ? .056 : .037, free = set.id === 'fire' && g.k + k === 2 && j === 0 ? .64 : g.w - 2 * pad, o = g.o.clone().addScaledVector(g.u, k * g.w + pad); o.y = LEVEL[set.id][j] + .0005; const s = new Shelf(set, g.k + k, j, r.b.map(n => byNo[n]).filter(Boolean), { o, n: g.n, w: free, h: HIGH[set.id] - .012, x0: pad, W: g.w }); s.group = g; s.no = bay.i; set.shelves.push(s);
      if (r.t) label(set, r.t, g.o.clone().addScaledVector(g.u, (k + .5) * g.w).addScaledVector(g.n, set.lip).setY(LEVEL[set.id][j] - (set.id === 'fire' ? .0145 : .0165)), g.n, set.id === 'fire' ? .225 : .262); });
  }
}
/* the fireplace room: take the nameless volumes off three shelves and keep the light that fell on them */
function clearOld(scene, set) {
  const Y = LEVEL.fire, acc = {}; const at = V3(0, 0, 0), nn = V3(0, 0, 0); const which = p => { const j = Y.findIndex(y => p.y > y - .006 && p.y < y + .325); if (j < 0) return null; for (const g of FIRE) { const d = at.copy(p).sub(g.o), u = d.dot(g.u), out = d.dot(g.n); if (u > -.01 && u < g.bays * g.w + .01 && out < .12 && out > -.4) { const k = clamp(Math.floor(u / g.w), 0, g.bays - 1); if (!plan.bays.find(b => b.r === 'fire' && b.no === g.k + k + 1)?.rows[j]) return null; return [g.k + k, j, u - k * g.w, g]; } } return null; };
  for (const o of scene.children) { if (!/^books:/.test(o.name)) continue; const g = o.geometry, P = g.attributes.position, NN = g.attributes.normal, I = g.index, keep = [], v = V3(0, 0, 0), hit = new Array(P.count); o.updateMatrixWorld(); const la = g.attributes.la, lb = g.attributes.lb, R = o.material.userData.u?.uRange.value;
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); const w = which(v); hit[i] = !!w; if (w && R && la) { nn.fromBufferAttribute(NN, i); const front = nn.dot(w[3].n) > .8; if (front) { const x = clamp(Math.round(w[2] / w[3].w * 14), 0, 14), y = v.y - Y[w[1]] > .12 ? 1 : 0, c = (acc[w[0] * 3 + w[1]] ||= [...Array(30)].map(() => [0, 0, 0, 0, 0, 0, 0]))[y * 15 + x]; c[6]++; for (const [j, a, r] of [[0, la, R.x], [3, lb, R.y]]) { c[j] += a.getX(i) ** 2 * r; c[j + 1] += a.getY(i) ** 2 * r; c[j + 2] += a.getZ(i) ** 2 * r; } } } }
    for (let i = 0; i < I.count; i += 3) if (!hit[I.getX(i)]) keep.push(I.getX(i), I.getX(i + 1), I.getX(i + 2)); g.setIndex(new THREE.BufferAttribute(new (P.count > 65535 ? Uint32Array : Uint16Array)(keep), 1)); }
  set.lights = []; for (let s = 0; s < 21; s++) { const a = acc[s] || acc[s - 1] || acc[s + 1]; const pick = (off, y, x) => { for (let r = 0; r < 15; r++) for (const q of [x - r, x + r]) { const c = a?.[y * 15 + q]; if (q >= 0 && q < 15 && c?.[6]) return [c[off] / c[6], c[off + 1] / c[6], c[off + 2] / c[6]]; } return y ? pick(off, 0, x) : [.05, .04, .03]; };
    const smooth = r => r.map((_, i) => [0, 1, 2].map(c => { let t = 0, w = 0; for (let d = -2; d <= 2; d++) if (r[i + d]) { const k = 3 - Math.abs(d); t += r[i + d][c] * k; w += k; } return t / w; })); set.lights[s] = [0, 3].map(off => { const row = y => smooth([...Array(15)].map((_, x) => pick(off, y, x))), f = [row(0), row(1)]; return { front: f, top: [f[1], f[1]] }; }); }
}
export function dressFire(scene, R) { const set = sets.fire = { id: 'fire', scene, groups: FIRE, env: R.envMap, lip: .054, plate: .52, dist: 1.0 }; clearOld(scene, set); return tools.then(() => { fill(set); set.shelves.forEach(s => s.paint(768)); return set; }); }
/* an aisle: the same traced bookcase, repeated */
let bayP = null; const un = (s, T) => new T(Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer);
/* each room has its own bookcases: honey teak under a warm lamp by the rain, midnight blue lacquer and brass under the stars */
const WOOD = {
  tree: (m, k) => { if (k === 'brass') m.color.set(0x7a6a48); else m.color.setRGB(...(k === 'floor' ? [1.3, 1.05, .8] : [1.5, 2.25, 1.95])); if (k !== 'brass') m.roughness = .68; },
  loggia: (m, k) => { if (k === 'brass') m.color.set(0xa98a5a); else { m.color.setRGB(...(k === 'floor' ? [1.5, 1.35, 1.15] : [1.75, 2.35, 2.2])); m.roughness = .68; } },
  train: (m, k) => { if (k === 'brass') { m.color.set(0xd9a75a); m.roughness = .2; } else m.color.setRGB(...(k === 'floor' ? [.8, .5, .36] : [2.0, .86, .5])); if (k !== 'brass') m.roughness = .28; },
  tea: (m, k) => { if (k === 'brass') m.color.set(0x6b5a44); else m.color.setRGB(...(k === 'floor' ? [1.55, 1.35, 1.02] : [1.0, 1.62, 1.6])); if (k !== 'brass') m.roughness = .62; },
  rain: (m, k) => { if (k === 'brass') m.color.set(0x8a6a3c); else m.color.setRGB(...(k === 'floor' ? [1.15, .92, .74] : [2.5, 1.95, 1.35])); if (k !== 'brass') m.roughness = .5; },
  obs: (m, k) => { if (k === 'brass') { m.color.set(0xd9a75a); m.roughness = .2; } else if (k === 'floor') m.color.setRGB(.42, .46, .62); else { m.map = null; m.color.setRGB(.010, .024, .072); m.roughness = .42; m.envMapIntensity = .45; } },
};
export async function aisle(id, R) {
  if (sets[id]) return sets[id]; const J = await (bayP ||= grab('bay.json').catch(e => { bayP = null; throw e; })), n = plan.bays.filter(b => b.r === id).length, scene = new THREE.Scene(), L = 1.10, look = WOOD[id];
  const wait = []; const map = (f, srgb) => { const t = R.tex(f, srgb); return t; }; const lm = await new Promise((ok, no) => new THREE.TextureLoader().load('lm/bay.webp', ok, undefined, no)); lm.colorSpace = THREE.NoColorSpace; lm.generateMipmaps = false; lm.minFilter = THREE.LinearFilter; const none = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); none.needsUpdate = true;
  const kind = { walnut: () => ({ map: map('tex/walnut.webp', true), normalMap: map('tex/walnut_n.webp', false), roughness: .38 }), mahog: () => ({ map: map('tex/mahog.webp', true), roughness: .32 }), brass: () => ({ color: 0xc78a40, metalness: 1, roughness: .28 }), floor: () => ({ map: map('tex/floor.webp', true), roughness: .36 }) };
  for (const c of J.chunks) { const V = un(c.v, Float32Array), g = new THREE.BufferGeometry(), ib = new THREE.InterleavedBuffer(V, 10), A = (k, o, s) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(ib, s, o)); A('position', 0, 3); A('normal', 3, 3); A('uv', 6, 2); A('lmuv', 8, 2); g.setIndex(new THREE.BufferAttribute(un(c.i, Uint16Array), 1)); const m = new THREE.MeshStandardMaterial({ envMap: R.envMap, ...kind[c.m]() }); bake(m, 'L', { range: [1, J.range], lmA: none, lmB: lm, nook: [V3(-99, .96, -1), V3(99, 2.12, .28), V3(0, -9, 0), V3(0, -9, 0), V3(0, -9, 0), V3(0, -9, 0)] }); look(m, c.m); for (let k = -1; k <= n; k++) { const o = new THREE.Mesh(g, m); o.position.set((k + .5) * L, 0, 0); scene.add(o); } }
  const set = { id, scene, groups: [{ o: V3(0, 0, .285), u: X, n: Z, bays: n, w: L, k: 0 }], env: R.envMap, lip: .0605, plate: .60, dist: 1.09 }; const rows = [2, 3, 4]; set.lights = [...Array(n * 3)].map((_, i) => { const g = J.rows[rows[i % 3]]; return [null, { front: g.slice(0, 10), top: g.slice(10) }]; });
  /* nameless volumes fill the lowest and the highest shelves, and the bookcases beyond the last one */
  { const P = [], Q = [], U = [], B = [], I = [], ZS = [.12, .58, .98, 1.36, 1.74, 2.12, 2.50]; let s = 7; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; for (let k = -1; k <= n; k++) for (let j = 0; j < 7; j++) { if (k >= 0 && k < n && j > 1 && j < 5 && plan.bays.find(b => b.r === id && b.no === k + 1).rows[j - 2]) continue; let x = k * L + .036; const end = (k + 1) * L - .036, G = J.rows[j]; while (x < end - .03) { const run = 3 + (rnd() * 6 | 0), cell = rnd() * 32 | 0, h0 = .235 + rnd() * .06, w0 = .026 + rnd() * .026, same = rnd() < .6; for (let r = 0; r < run && x < end - .02; r++) { const w = Math.min(same ? w0 : .024 + rnd() * .03, end - x), h = same ? h0 : .22 + rnd() * .08, c = same ? cell : rnd() * 32 | 0, cu = (c % 16) / 16, cv = c < 16 ? .5 : 0, z = .285 - rnd() * .012; const add = (px, py, pz, nx, ny, nz, u, v, kk) => { const l = gridAt(py >= h && ny ? G.slice(10) : G.slice(0, 10), clamp((px - k * L) / L, 0, 1), py / .31).map(v => Math.sqrt(v * kk)); P.push(px, ZS[j] + py, pz); Q.push(nx, ny, nz); U.push(cu + (.03 + .94 * u) / 16, cv + v / 2); B.push(...l); return P.length / 3 - 1; };
    let last = -1; for (let i = 0; i <= 4; i++) { const a = i / 4 * Math.PI, px = x + w / 2 - Math.cos(a) * w / 2 * .98, pz = z + Math.sin(a) * w * .2 - .01, q = [0, h].map(y => add(px, y, pz, -Math.cos(a) * .8, 0, .4 + Math.sin(a) * .7, i / 4, y ? 1 : 0, .6 + .4 * Math.sin(a))); if (last >= 0) I.push(last, q[0], q[1], last, q[1], last + 1); last = q[0]; } const t = [[x, z - .01], [x + w, z - .01], [x + w, z - .17], [x, z - .17]].map(([a, b]) => add(a, h, b, 0, 1, 0, .5, .46, .8)); I.push(t[0], t[1], t[2], t[0], t[2], t[3]); x += w + .001; } if (rnd() < .3) x += .05 + rnd() * .06; } }
    const g = new THREE.BufferGeometry(); for (const [k, a, z] of [['position', P, 3], ['normal', Q, 3], ['uv', U, 2], ['lb', B, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, z)); g.setAttribute('la', new THREE.BufferAttribute(new Float32Array(P.length), 3)); g.setIndex(I); const m = new THREE.MeshStandardMaterial({ map: map('tex/spines.webp', true), roughness: .42, envMap: R.envMap }); bake(m, 'V', { range: [1, 1] }); const b0 = m.onBeforeCompile; m.onBeforeCompile = s => { b0(s); foil(s); }; m.customProgramCacheKey = () => 'bakefoil'; if (id === 'obs') m.color.setRGB(.8, .84, 1); scene.add(new THREE.Mesh(g, m)); }
  await tools; fill(set); return sets[id] = set;
}

/* ---------- walking along them ---------- */
export const at = { set: null, g: 0, s: 0, ts: 0, y: 1.5, ty: 1.5, d: 1, td: 1 };
const span = g => g.bays * g.w, half = () => Math.tan(at.fov / 114.592) * at.d;
export const eyes = r => (LEVEL[r][0] + LEVEL[r][1] + HIGH[r]) / 2 - .055;
export function stand(id, bay = 0, row = null) { const S = sets[id]; at.set = S; const gi = S.groups.findIndex(g => bay >= g.k && bay < g.k + g.bays), g = S.groups[gi]; const jump = at.g !== gi || at.on !== id; at.g = gi; at.on = id; at.td = S.dist; at.ts = hold((bay - g.k + .5) * g.w); at.ty = row === null ? eyes(id) : clamp(LEVEL[id][row] + .15, LEVEL[id][0] + .12, LEVEL[id][2] + .16); at.td = S.dist; at.pin = [at.ts, bay]; if (jump) { at.s = at.ts; at.y = at.ty; at.d = at.td; } return jump; }
export const bayNow = () => { const g = at.set.groups[at.g]; if (at.pin !== undefined && Math.abs(at.ts - at.pin[0]) < .001) return at.pin[1]; return g.k + clamp(Math.floor(at.ts / g.w), 0, g.bays - 1); };
export const bayInfo = (id, k) => plan.bays.find(b => b.r === id && b.no === k + 1);
/* the reader's eye for this moment, written into p and t */
export function eye(p, t, dt, fov) { at.fov = fov; const q = 1 - Math.exp(-dt * 7), g = at.set.groups[at.g]; at.s += (at.ts - at.s) * q; at.y += (at.ty - at.y) * q; at.d += (at.td - at.d) * q; t.copy(g.o).addScaledVector(g.u, at.s); t.y = at.y; p.copy(t).addScaledVector(g.n, at.d); }
/* the walk stops before the view leaves the last bookcase */
const edge = g => clamp(Math.tan((at.fov || 44) / 114.592) * at.td * innerWidth / innerHeight - .09, .16, span(g) / 2);
export const hold = s => { const g = at.set.groups[at.g], e = edge(g); return clamp(s, e, span(g) - e); };
export function drag(dx, dy, from) { const L = LEVEL[at.set.id]; at.ts = hold(from.s - dx); at.ty = clamp(from.y + dy, L[0] + .10, L[2] + .18); }
/* only the shelves in front of the reader carry fine lettering */
export function sharpen(fine = 2048) { const S = at.set; if (!S?.shelves) return; const k = bayNow(), job = S.shelves.map(s => [Math.abs(s.bay - k), s]).sort((a, b) => a[0] - b[0]); let done = 0; for (const [d, s] of job) { const want = d <= 1 ? fine : S.id === 'fire' ? 768 : d <= 2 ? 1024 : 0; if (!want) { if (d > 3 && s.size) s.drop(); continue; } if (s.size !== want && !(want === 1024 && s.size > want) && s.list.length) { if (done++ > 0) return true; s.paint(want); } } return false; }
export function shelfOf(n) { const p = PLACE[n]; return p && sets[p.r]?.shelves.find(s => s.no === p.bay && s.row === p.row); }
/* a book being read is out on a table: its place on the shelf stays empty until it comes home */
/* how far the reader has come in a book. A volume whose traces have changed is lettered afresh */
let reach = () => 0; export const know = f => { reach = f; }; 
export function retrace() { for (const id in sets) for (const s of sets[id].shelves || []) { const k = s.list.map(b => { const p = reach(b.n); return p >= .995 ? 'x' : p > 0 ? Math.ceil(p * 20) : ''; }).join(); if (s.traced !== undefined && s.traced !== k && s.size) { const px = s.size; s.size = 0; s.paint(px); } s.traced = k; } }
export function absent(out, inHand = 0) { for (const id in sets) for (const s of sets[id].shelves || []) s.list.forEach((b, i) => { if (b.n === inHand) return; const gone = !!out[b.n]; if (gone !== s.hid.has(i)) s.show(i, !gone); }); }
export const slotOf = n => { const s = shelfOf(n); return s?.slot(s.list.findIndex(b => b.n === n)); };
export function pick(ray, id) { const S = sets[id]; if (!S) return null; const h = ray.intersectObjects(S.shelves.map(s => s.mesh), false)[0]; if (!h) return null; const s = h.object.userData.shelf, i = s.find(h.face.a); return i < 0 ? null : s.slot(i); }
/* the cover for the hand: the drawn one when there is one, with the very spine that stood on the shelf */
export async function handCover(n, pic) { await tools; const b = byNo[n], c = document.createElement('canvas'); c.width = 1024; c.height = 1364; const x = c.getContext('2d'); if (pic) x.drawImage(pic, 0, 0, 1024, 1364); else { x.save(); cover(x, b, 920, 1364); x.restore(); } spine(x, b, 922, 0, 102, 1364); return c; }
