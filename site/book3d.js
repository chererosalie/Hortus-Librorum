import * as THREE from './three.module.js';
import { U, V3, foil } from './room.js';
import { picture } from './base.js';
import { handCover } from './shelves.js';
import { byNo } from './library.js';

/* The book in your hand: a real cover on a hinge, marbled endpaper, a page block.
   Same axes as the shelf books: spine towards +z, front cover towards +x. */
const T = .036, H = .215, D = .160, Z = .006;

function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
const paper = () => canvasTex(512, 700, (x, w, h) => {
  x.fillStyle = '#f4dfae'; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 5200; i++) { x.fillStyle = `rgba(${Math.random() > .5 ? '120,86,44' : '255,250,235'},${Math.random() * .05})`; x.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1); }
  let g = x.createLinearGradient(0, 0, w * .16, 0); g.addColorStop(0, 'rgba(70,40,15,.42)'); g.addColorStop(1, 'rgba(70,40,15,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  g = x.createRadialGradient(w / 2, h / 2, h * .3, w / 2, h / 2, h * .75); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(120,80,35,.22)'); x.fillStyle = g; x.fillRect(0, 0, w, h);
});
const edges = () => canvasTex(64, 256, (x, w, h) => { x.fillStyle = '#c9a662'; x.fillRect(0, 0, w, h); for (let i = 0; i < w; i++) { x.fillStyle = `rgba(${i % 3 ? '92,60,22' : '255,232,170'},${.08 + Math.random() * .3})`; x.fillRect(i, 0, 1, h); } });
/* Combed marbling: bands of colour pulled into feathers. */
const marbled = () => canvasTex(512, 700, (x, w, h) => {
  const col = ['#3b0f12', '#16302b', '#b98f4e', '#0f1c33', '#6d1f1c', '#e2cfa3', '#1d120c']; const im = x.createImageData(w, h), pal = col.map(c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)));
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let u = i / 46, v = j / 58; v += .42 * Math.sin(u * 2.2 + Math.sin(v * 1.1) * 1.3) + .16 * Math.sin(u * 7.1 + v * .7); u += .30 * Math.sin(v * 2.6) + .5 * Math.abs(((u * .5) % 1) - .5); const q = v * 1.55 + .34 * Math.sin(u * 3.1 + v * 1.9) + .13 * Math.sin(u * 11 + v * 5); const k = Math.floor(q * 1.7), f = q * 1.7 - k, c = pal[((k * 5 + 7000) % 7)], e = Math.min(1, Math.min(f, 1 - f) * 9), o = (j * w + i) * 4; for (let n = 0; n < 3; n++) im.data[o + n] = c[n] * (.62 + .38 * e); im.data[o + 3] = 255; }
  x.putImageData(im, 0, 0);
});

/* Lit by a warm key from the fire side and a soft fill, so the gold catches as it turns. */
function lit(m, gold) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, L); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 kDir,kCol,kAmb;').replace('#include <lights_fragment_maps>', `
      float nl=max(dot(geometryNormal,kDir),0.); irradiance+=(kAmb*(.62+.38*geometryNormal.y)+kCol*nl)*PI;
      vec3 hv=normalize(kDir+geometryViewDir); float r2=material.roughness*material.roughness; float dd=max(dot(geometryNormal,hv),0.); float ds=dd*dd*(r2*r2-1.)+1.;
      radiance+=getIBLRadiance(geometryViewDir,geometryNormal,material.roughness)*1.3*(kAmb+kCol*.3)+kCol*min(9.,r2*r2/(3.14*ds*ds))*1.6;`);
    if (gold) foil(s);
  }; m.customProgramCacheKey = () => 'lit' + gold; return m;
}
const L = { kDir: { value: V3(0, 0, 1) }, kCol: { value: new THREE.Color(1, .72, .44) }, kAmb: { value: new THREE.Color(.5, .4, .3) } };

export function makeBook(R) {
  const g = new THREE.Group(); g.visible = false; const env = { envMap: R.envMap };
  const cov = lit(new THREE.MeshStandardMaterial({ ...env, roughness: .5, bumpScale: 1.1 }), true), lea = lit(new THREE.MeshStandardMaterial({ ...env, roughness: .55, color: 0x140f0b }), false), end = lit(new THREE.MeshStandardMaterial({ ...env, roughness: .62, map: marbled() }), false), pag = lit(new THREE.MeshStandardMaterial({ roughness: 1, ...env, map: paper() }), false), edg = lit(new THREE.MeshStandardMaterial({ ...env, roughness: .42, metalness: .55, map: edges() }), false);
  const quad = (a, b, c, d, uv, m, par) => { /* a bottom-left, b bottom-right, c top-right, d top-left as seen from outside */
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...d], 3)); const [u0, v0, u1, v1] = uv; q.setAttribute('uv', new THREE.Float32BufferAttribute([u0, v0, u1, v0, u1, v1, u0, v1], 2)); q.setIndex([0, 1, 2, 0, 2, 3]); q.computeVertexNormals(); const o = new THREE.Mesh(q, m); par.add(o); return o; };
  const box = (x0, x1, y0, y1, z0, z1, m, par) => { const o = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m); o.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); par.add(o); return o; };
  const h = H / 2, t = T / 2, c = .0026, e = .0003, cu = 920 / 1024, s0 = 922 / 1024, s1 = 1022 / 1024;
  const front = new THREE.Group(); front.position.set(t - c, 0, Z - .002); g.add(front);
  box(0, c, -h, h, -D, 0, lea, front);
  quad([c + e, -h, 0], [c + e, -h, -D], [c + e, h, -D], [c + e, h, 0], [0, .003, cu, 1], cov, front);
  quad([-e, -h + .003, -D + .003], [-e, -h + .003, 0], [-e, h - .003, 0], [-e, h - .003, -D + .003], [0, 0, 1, 1], end, front);
  box(-t, -t + c, -h, h, Z - .002 - D, Z - .002, lea, g);
  quad([-t - e, -h, Z - .002 - D], [-t - e, -h, Z - .002], [-t - e, h, Z - .002], [-t - e, h, Z - .002 - D], [cu, .003, 0, 1], cov, g);
  /* rounded spine */
  const n = 10, P = [], N = [], uv = [], I = []; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI, x = -Math.cos(a) * t, z = Z - .002 + Math.sin(a) * .0062; for (const y of [-h, h]) { P.push(x, y, z); N.push(-Math.cos(a) * .8, 0, .35 + Math.sin(a)); uv.push(s0 + (s1 - s0) * i / n, y < 0 ? .003 : 1); } if (i) { const k = i * 2; I.push(k - 2, k, k + 1, k - 2, k + 1, k - 1); } }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); sg.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); sg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); sg.setIndex(I); g.add(new THREE.Mesh(sg, cov));
  const px = t - c - .0006, py = h - .004, z1 = Z - .004, z0 = Z - D + .003;
  const pb = new THREE.Mesh(new THREE.BoxGeometry(px * 2, py * 2, z1 - z0), [edg, edg, edg, edg, edg, edg]); pb.position.set(0, 0, (z0 + z1) / 2); g.add(pb);
  quad([px + e, -py, z1], [px + e, -py, z0], [px + e, py, z0], [px + e, py, z1], [0, 0, 1, 1], pag, g);
  let got = {}; const o = { group: g, front, L, open: 0,
    async cover(i) { if (!got[i]) got[i] = (byNo[i]?.k ? Promise.resolve(null) : picture(`cov/${i}.webp`).catch(() => null)).then(p => handCover(i, p)).then(m => { const x = new THREE.Texture(m); x.needsUpdate = true; x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 8; return x; }); const x = await got[i]; for (const k in got) if (+k !== i) { got[k].then(t => t !== cov.map && t.dispose()).catch(() => {}); delete got[k]; } const old = cov.map; if (old && old !== x) old.dispose(); const fresh = !cov.map; cov.map = x; cov.bumpMap = x; if (fresh) cov.needsUpdate = true; },
    set(k) { o.open = k; front.rotation.y = -Math.PI * .93 * k; }, size: { T, H, D, py, pz: (z0 + z1) / 2 } };
  return o;
}
