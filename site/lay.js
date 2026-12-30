import * as THREE from './three.module.js';
import { picture, clamp } from './base.js';
import { byNo } from './library.js';
import { handCover } from './shelves.js';
import { hash } from './spines.js';
import { U } from './room.js';
/* The books being read. They wait where the reader put them down: closed, on a table or a seat,
   with a ribbon at the page. Whoever closes a book chooses: back to its shelf, or on the table. */
const D = .158, H = .222, T = .032, C = .0026, LIP = .0032;

/* where a book can lie. p: the point, r: which way it faces, tilt: how a cushion leans, k: light from above and around, key: where the light comes from */
const SPOT = {
  amalfi: [{ on: 'bàn đá trước ghế dài', at: 'bench', p: [-3.62, .714, 1.73], r: .15, sun: [-.604, .643, -.472], key: [.28, .26, .22], amb: [.42, .43, .45] }],
  fjord: [{ on: 'ghế đẩu gỗ cạnh ghế bành', p: [-3.97, .922, -1.68], r: .15, sun: [-.788, .559, -.256], key: [.26, .24, .20], amb: [.40, .43, .47] }],
  prov: [{ on: 'bàn sắt nhỏ cạnh ghế mây', p: [1.51, .562, -.41], r: .15, sun: [-.631, .191, -.752], key: [.30, .21, .12], amb: [.42, .40, .38] }],
  alp: [{ on: 'ghế đẩu cạnh ghế nằm', p: [.955, .412, -2.955], r: .12, sun: [.743, .669, .026], key: [.34, .30, .23], amb: [.34, .36, .36] }],
  tree: [{ on: 'bàn cạnh ghế bành', p: [-1.97, .60, .08], r: .55, sun: [-.924, .259, .282], key: [.42, .28, .15], amb: [.36, .28, .19] }, { on: 'khay gỗ trên giường', p: [4.49, .606, -.17], r: .20, sun: [-.924, .259, .282], key: [.10, .08, .05], amb: [.38, .31, .22] }, { on: 'bàn đọc bên tủ thấp', p: [2.42, .70, 1.45], r: -.30, sun: [-.924, .259, .282], key: [.40, .28, .15], amb: [.36, .28, .19] }, { on: 'bàn ngoài ban công', p: [1.50, .52, -4.79], r: .35, sun: [-.924, .259, .282], key: [.30, .20, .11], amb: [.34, .32, .28] }],
  loggia: [{ on: 'bàn đá', p: [.13, .556, 1.78], r: -.30, sun: [-.834, .545, -.088], key: [.34, .28, .20], amb: [.34, .32, .28] }],
  train: [{ on: 'bàn bên cửa sổ', p: [.143, .727, -.925], r: -.07, sun: [-.756, .454, .472], key: [.50, .40, .28], amb: [.24, .21, .18] }],
  tea: [{ on: 'bàn trà', p: [.10, .336, 1.50], r: -.12, sun: [-.142, .423, -.895], key: [.60, .47, .28], amb: [.24, .19, .13] }],
  fire: [{ on: 'bàn trà', p: [.83, .637, .775], r: -.16, sun: [-.2, .75, -.6], key: [.62, .36, .17], amb: [.17, .10, .06] }],
  rain: [{ on: 'bàn trà', p: [1.10, .592, -.36], r: -.42, sun: [.5, .8, .1], key: [.55, .33, .18], amb: [.30, .20, .13] }],
  obs: [{ on: 'đôn da', p: [1.12, .642, -1.13], r: -.22, sun: [-.3, .85, .4], key: [.44, .31, .21], amb: [.17, .15, .15] }],
  bali: [{ on: 'bàn gỗ cạnh ghế', p: [.952, 1.0325, -.294], r: .49, sun: [-.60, .73, -.32], key: [.30, .28, .23], amb: [.36, .37, .35] }],
  glass: [{ on: 'bàn trà', p: [.50, .650, 5.12], r: -.10, sun: [-.32, .73, -.60], key: [.66, .60, .46], amb: [.34, .35, .30] }],
};
const DEEP = 5, places = r => SPOT[r] || SPOT.fire;

/* only the books the reader chose to leave out, in the order they were put down: one tidy stack on the table of that room. `skip` is the one in hand */
/* a room that is no longer there gave its table to another */
const GONE = { cloister: 'loggia' };
export function settleBooks(lib, skip) {
  for (const o of Object.values(lib)) if (GONE[o.lay?.[0]]) o.lay = [GONE[o.lay[0]], o.lay[1]];
  const out = {}, high = {}; for (const [n, o] of Object.entries(lib).filter(([n, o]) => o.lay && byNo[n] && +n !== skip && SPOT[o.lay[0]]).sort((a, b) => a[1].lay[1] - b[1].lay[1])) { const r = o.lay[0], d = high[r] || 0; if (d >= DEEP) continue; high[r] = d + 1; out[n] = { n: +n, r, i: 0, d }; }
  return out;
}
export const tableOf = r => places(r)[0].on, roomFor = (lib, r, n) => Object.entries(lib).filter(([k, o]) => +k !== n && o.lay?.[0] === r && byNo[k]).length < DEEP;
const wide = d => .985 - .014 * d, rise = d => { let y = 0; for (let i = 0; i < d; i++) y += T * wide(i) + .0004; return y; };
export const spotOf = q => places(q.r)[q.i];

/* ---------- one closed book, lying on its back cover ---------- */
let shape = null;
function build() {
  const P = [], N = [], Q = [], M = [], I = []; const v = (p, n, u, m) => { P.push(...p); N.push(...n); Q.push(...u); M.push(m); return P.length / 3 - 1; };
  const quad = (a, b, c, d, n, ua, uc, m) => { const i = v(a, n, [ua[0], ua[1]], m), j = v(b, n, [uc[0], ua[1]], m), k = v(c, n, [uc[0], uc[1]], m), l = v(d, n, [ua[0], uc[1]], m); I.push(i, j, k, i, k, l); };
  const x0 = -D / 2, x1 = D / 2, z0 = -H / 2, z1 = H / 2, cu = 920 / 1024, S0 = 923 / 1024, S1 = 1021 / 1024;
  /* the two boards. A narrow bevel catches the light along every edge */
  for (const [y0, y1, up] of [[T - C, T, 1], [0, C, 0]]) {
    const b = .0011, a = x0 + .003, B = [[a, z1], [x1, z1], [x1, z0], [a, z0]], e = [[0, 1], [1, 0], [0, -1], [-1, 0]];
    if (up) { quad([a + b, y1, z1 - b], [x1 - b, y1, z1 - b], [x1 - b, y1, z0 + b], [a + b, y1, z0 + b], [0, 1, 0], [.02, .008], [cu - .008, .992], 0); }
    for (let i = 0; i < 4; i++) { const [p, q] = [B[i], B[(i + 1) % 4]], [nx, nz] = e[i], s = up ? b : 0; quad([p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1 - s, q[1]], [p[0], y1 - s, p[1]], [nx, 0, nz], [.05, .012], [.09, .016], 1);
      if (up) { const c = z => [clamp(z[0], a + b, x1 - b), y1, clamp(z[1], z0 + b, z1 - b)]; quad([p[0], y1 - b, p[1]], [q[0], y1 - b, q[1]], c(q), c(p), [nx * .7, .7, nz * .7], [.05, .012], [.09, .016], 1); } }
  }
  /* the spine, rounded, with the very lettering it shows on the shelf */
  { const n = 12; let last = -1; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI, y = T / 2 - Math.cos(a) * T / 2, x = x0 + .004 - Math.sin(a) * .0085, nn = [-Math.sin(a) - .15, -Math.cos(a) * .9, 0], l = Math.hypot(...nn), u = S0 + (S1 - S0) * i / n; const k = v([x, y, z1], nn.map(t => t / l), [u, .004], 0), m = v([x, y, z0], nn.map(t => t / l), [u, .996], 0); if (last >= 0) I.push(last, k, m, last, m, last + 1); last = k; }
    /* head and foot of the spine */
    for (const [z, s] of [[z1, 1], [z0, -1]]) { const c = v([x0 + .004, T / 2, z], [0, 0, s], [.05, .012], 1); let q = -1; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI, k = v([x0 + .004 - Math.sin(a) * .0085, T / 2 - Math.cos(a) * T / 2, z], [0, 0, s], [.05, .012], 1); if (q >= 0) I.push(...(s > 0 ? [c, k, q] : [c, q, k])); q = k; } } }
  /* the page block, a little inside the covers, hollow along the fore-edge */
  { const a = x0 + .004, b = x1 - LIP, f = z1 - LIP, k = z0 + LIP, y0 = C, y1 = T - C; quad([a, y0, f], [b, y0, f], [b, y1, f], [a, y1, f], [0, 0, 1], [0, 0], [1, 1], 2); quad([b, y0, k], [a, y0, k], [a, y1, k], [b, y1, k], [0, 0, -1], [0, 0], [1, 1], 2);
    const n = 6; let last = -1; for (let i = 0; i <= n; i++) { const t = i / n, y = y0 + (y1 - y0) * t, x = b - .0022 * Math.sin(t * Math.PI), nn = [1, .5 * (t - .5), 0]; const p = v([x, y, f], nn, [0, t], 2), q = v([x, y, k], nn, [1, t], 2); if (last >= 0) I.push(last, last + 1, q, last, q, p); last = p; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(Q, 2)); g.setAttribute('m', new THREE.Float32BufferAttribute(M, 1)); g.setIndex(I); return g;
}
/* the ribbon leaves the pages at the place reached, falls over the edge and rests on whatever is below */
function ribbon(p, low, seed) {
  const n = 22, W = .0034, P = [], N = [], I = [], y0 = C + (T - 2 * C) * (1 - clamp(p, .03, .97)), x = .012 + .02 * seed, drop = y0 - low - .0012, out = .012 + .010 * seed, pts = []; for (let i = 0; i <= n; i++) { const t = i / n; let y, z, s = 0; if (t < .16) { z = H / 2 - LIP - .004 + (LIP + .008) * t / .16; y = y0; } else if (t < .58) { const q = (t - .16) / .42; z = H / 2 + .004 + out * (1 - Math.cos(q * Math.PI / 2)) * .9; y = y0 - drop * Math.sin(q * Math.PI / 2) ** 1.3; } else { const q = (t - .58) / .42; z = H / 2 + .004 + out * .9 + .034 * q; y = low + .0012 + .0024 * Math.sin(q * Math.PI) * (1 - q); s = q; } pts.push([x + (.010 * s * s + .006 * Math.sin(s * 3)) * (seed > .5 ? 1 : -1), y, z]); }
  pts.forEach((q, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n, i + 1)], ty = b[1] - a[1], tz = b[2] - a[2], l = Math.hypot(ty, tz) || 1, cut = i === n ? W : 0; for (const s of [-1, 1]) { P.push(q[0] + s * W, q[1], q[2] - (s < 0 ? cut : 0)); N.push(0, tz / l, -ty / l); } if (i) { const k = i * 2; I.push(k - 2, k - 1, k + 1, k - 2, k + 1, k); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setAttribute('m', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3).fill(3), 1)); g.setIndex(I); return g;
}
const VS = 'attribute float m; varying float vm; varying vec2 vu; varying vec3 vn,vp,vl; void main(){ vm=m; vu=uv; vl=position; vn=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.); vp=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }';
const FS = `uniform sampler2D map; uniform vec3 sun,key,amb,silk; uniform float fire,below,real; varying float vm; varying vec2 vu; varying vec3 vn,vp,vl;
float h(float n){ return fract(sin(n*91.7)*4375.5); }
void main(){ vec3 n=normalize(vn),v=normalize(cameraPosition-vp); if(vm>2.5&&dot(n,v)<0.) n=-n; vec3 c;
  if(vm<1.5) c=texture2D(map,vu).rgb; else if(vm<2.5){ float y=vu.y*58.,k=h(floor(y)),aa=clamp(1.6-fwidth(y)*1.4,0.,1.); c=vec3(.86,.77,.58)*(1.-aa*(.26*k+.20*smoothstep(.7,1.,fract(y)))); c*=.80+.20*smoothstep(0.,.10,vu.y)*smoothstep(1.,.86,vu.y); } else c=silk;
  float gold=vm<1.5?smoothstep(.16,.42,c.r-c.b)*smoothstep(.35,.7,c.r):0.; float nl=max(dot(n,sun),0.); vec3 hv=normalize(sun+v); float s=pow(max(dot(n,hv),0.),gold>.3?26.:16.);
  float ao=mix(.62,1.,smoothstep(0.,.02,vl.y+below)); vec3 l=(amb*(.72+.28*n.y)+key*nl*1.05)*ao*1.18*fire; c=c*l*1.35+(gold*1.1+(vm<1.5?.05:vm>2.5?.10:0.))*s*key*fire; 
  if(real>.5){ gl_FragColor=vec4(pow(max(c,0.),vec3(2.0))*1.25,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  } else gl_FragColor=vec4(c,1.); }`;
/* the soft dark under it: tight where it touches, and longer away from the light */
const SV = 'varying vec2 v; void main(){ v=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position.z-=.0016*gl_Position.w; }';
const SF = 'uniform vec2 away; uniform float k; varying vec2 v; float box(vec2 p){ vec2 q=abs(p)-vec2(.079,.111); return length(max(q,0.))+min(max(q.x,q.y),0.); } void main(){ float a=.62*smoothstep(.012,-.004,box(v)),b=.46*k*smoothstep(.034,-.030,box(v-away)),c=.20*smoothstep(.09,-.02,box(v)); gl_FragColor=vec4(.02,.012,.006,1.-(1.-a)*(1.-b)*(1.-c)); }';
const SILK = [[.62, .08, .09], [.10, .28, .20], [.13, .20, .42], [.60, .42, .14]], pics = {};
async function face(n) { if (pics[n]) return pics[n]; const c = await handCover(n, byNo[n]?.k ? null : await picture(`cov/${n}.webp`).catch(() => null)), s = document.createElement('canvas'); s.width = 768; s.height = 1024; const x = s.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, 768, 1024); c.width = c.height = 1; const t = new THREE.CanvasTexture(s); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; t.onUpdate = () => { s.width = s.height = 1; t.onUpdate = null; }; return pics[n] = t; }

/* ---------- the books of one room ---------- */
const UP = new THREE.Vector3(0, 1, 0), v3 = new THREE.Vector3(), q0 = new THREE.Quaternion(); let here = [], root = null, job = 0;
export const lying = () => here;
export async function layOut(scene, room, list, progress) {
  const me = ++job, real = room === 'fire' ? 1 : 0; if (root && root.parent !== scene) clear(); root ||= new THREE.Group(); if (root.parent !== scene) scene.add(root); root.visible = true;
  const want = list.filter(q => q.r === room), key = q => `${q.n} ${q.i} ${q.d} ${Math.round(progress(q.n) * 60)}`; for (const b of [...here]) if (!want.some(q => key(q) === b.key)) remove(b);
  for (const q of want.sort((a, b) => a.d - b.d)) {
    if (here.some(b => b.key === key(q))) continue; const map = await face(q.n).catch(() => null); if (!map) continue; if (me !== job) return; shape ||= build();
    const s = spotOf(q), g = new THREE.Group(), turn = s.r + (hash(q.n + 3) - .5) * (q.d ? .13 : .05), k = wide(q.d), low = q.d ? -(T * wide(q.d - 1) + .0004) / k : 0;
    const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, uniforms: { map: { value: map }, sun: { value: new THREE.Vector3(...s.sun).normalize() }, key: { value: new THREE.Vector3(...s.key) }, amb: { value: new THREE.Vector3(...s.amb) }, silk: { value: new THREE.Vector3(...SILK[Math.floor(hash(q.n + 21) * 4)]) }, fire: real ? U.uFire : { value: 1 }, below: { value: q.d ? T : 0 }, real: { value: real } }, vertexShader: VS, fragmentShader: FS });
    const book = new THREE.Mesh(shape, mat), rib = new THREE.Mesh(ribbon(progress(q.n), low, hash(q.n + 5)), mat); g.add(book, rib); g.scale.setScalar(k); g.quaternion.setFromAxisAngle(UP, turn); g.position.set(...s.p); g.position.y += rise(q.d); let shade = null;
    if (!q.d) { const L = v3.set(...s.sun).normalize().applyQuaternion(q0.copy(g.quaternion).invert()), h = T * .8 / Math.max(.35, L.y); shade = new THREE.Mesh(SHADE, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, uniforms: { away: { value: new THREE.Vector2(-L.x * h, -L.z * h) }, k: { value: Math.min(1, (s.key[0] / s.amb[0]) * .6) } }, vertexShader: SV, fragmentShader: SF })); shade.position.y = .0008; shade.renderOrder = 7; g.add(shade); }
    book.renderOrder = rib.renderOrder = 8 + q.d; root.add(g); here.push({ ...q, key: key(q), g, mat, rib, shade, at: g.position.clone(), rot: g.quaternion.clone(), k });
  }
}
/* one book by itself, for the reading table: the caller sets its light */
export async function lone(n, p) {
  const map = await face(n); shape ||= build(); const g = new THREE.Group(), V = () => ({ value: new THREE.Vector3(.3, .3, .3) }), mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, uniforms: { map: { value: map }, sun: { value: new THREE.Vector3(-.45, .72, -.53) }, key: V(), amb: V(), silk: { value: new THREE.Vector3(...SILK[Math.floor(hash(n + 21) * 4)]) }, fire: { value: 1 }, below: { value: 0 }, real: { value: 0 } }, vertexShader: VS, fragmentShader: FS });
  const book = new THREE.Mesh(shape, mat), rib = new THREE.Mesh(ribbon(p, 0, hash(n + 5)), mat), shade = new THREE.Mesh(SHADE, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, uniforms: { away: { value: new THREE.Vector2(.013, .016) }, k: { value: .8 } }, vertexShader: SV, fragmentShader: SF })); shade.position.y = .0006; shade.renderOrder = 2; book.renderOrder = rib.renderOrder = 3; rib.visible = p > .002; g.add(shade, book, rib); g.quaternion.setFromAxisAngle(UP, .035);
  return { n, g, mat, rib, shade, at: g.position.clone(), rot: g.quaternion.clone(), drop() { g.removeFromParent(); rib.geometry.dispose(); mat.dispose(); shade.material.dispose(); if (!here.some(x => x.n === n)) { pics[n]?.dispose(); delete pics[n]; } } };
}
const SHADE = new THREE.PlaneGeometry(.42, .48).rotateX(-Math.PI / 2);
function remove(b) { b.g.removeFromParent(); b.rib.geometry.dispose(); b.mat.dispose(); b.shade?.material.dispose(); here = here.filter(x => x !== b); if (!here.some(x => x.n === b.n)) { pics[b.n]?.dispose(); delete pics[b.n]; } }
function clear() { [...here].forEach(remove); root?.removeFromParent(); }
/* the least a waymark must rise so as not to stand on a book */
export function clear4(x, y, w, h, cam) {
  let up = y; for (const b of here) { if (!b.g.visible) continue; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; b.g.updateMatrixWorld(); for (let i = 0; i < 8; i++) { v3.set(i & 1 ? D / 2 : -D / 2, i & 2 ? T : 0, i & 4 ? H / 2 : -H / 2).applyMatrix4(b.g.matrixWorld).project(cam); if (v3.z > 1) return up; const a = (v3.x + 1) / 2 * w, c = (1 - v3.y) / 2 * h; x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, c); y1 = Math.max(y1, c); }
    if (x + 44 > x0 && x - 44 < x1 && y + 50 > y0 && y - 22 < y1) up = Math.min(up, y0 - 54); } return up;
}
/* which book is under the finger. A small book far away still takes a whole fingertip */
export function touch(x, y, w, h, cam) {
  let best = null; for (const b of here) { if (!b.g.visible) continue; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, behind = false; b.g.updateMatrixWorld(); for (let i = 0; i < 8; i++) { v3.set(i & 1 ? D / 2 : -D / 2, i & 2 ? T : 0, i & 4 ? H / 2 : -H / 2).applyMatrix4(b.g.matrixWorld).project(cam); if (v3.z > 1) behind = true; const a = (v3.x + 1) / 2 * w, c = (1 - v3.y) / 2 * h; x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, c); y1 = Math.max(y1, c); }
    if (behind) continue; const px = Math.max(8, 24 - (x1 - x0) / 2), py = Math.max(8, 24 - (y1 - y0) / 2); if (x < x0 - px || x > x1 + px || y < y0 - py || y > y1 + py) continue; const d = Math.hypot(x - (x0 + x1) / 2, y - (y0 + y1) / 2) - b.d * 6; if (!best || d < best.s) best = { b, s: d }; } return best?.b || null;
}
/* lifted from the table towards the eyes; at 1 it is in the hands and the pages take over */
export function lift(b, cam, e) {
  cam.getWorldDirection(v3); const to = v3.multiplyScalar(.36).add(cam.position), up = Math.sin(e * Math.PI) * .05; b.g.position.lerpVectors(b.at, to, e); b.g.position.y += up;
  q0.copy(cam.quaternion).multiply(FACE); b.g.quaternion.slerpQuaternions(b.rot, q0, e); if (b.shade) b.shade.visible = e < .02; b.rib.visible = e < .35; b.g.renderOrder = 0;
}
const FACE = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2);
export function down(b) { b.g.position.copy(b.at); b.g.quaternion.copy(b.rot); b.g.visible = true; b.rib.visible = true; if (b.shade) b.shade.visible = true; }
