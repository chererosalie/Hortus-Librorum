import * as THREE from './three.module.js';
import { clamp, grab, picture } from './base.js';
/* One real sheet of paper. It is held at the spine, lifts from its outer edge, bends as it
   crosses, and settles with the edge trailing. The text on it is the page you were reading. */
const NX = 40, NY = 7, host = document.querySelector('#leaf'); let R = null, dead = false, scene, cam, A, B, geo, shade = [], tile = null, W = 0, H = 0, X0 = 0, Y0 = 0, two = true, last = '';
const V = `varying vec2 vu; varying vec3 vn; attribute float lit; varying float vl; void main(){ vu=uv; vl=lit; vn=normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
const F = `uniform sampler2D a,b; uniform float back; varying vec2 vu; varying vec3 vn; void main(){ vec3 n=normalize(vn); vec4 c; if(gl_FrontFacing) c=texture2D(a,vu); else { c=texture2D(b,vec2(1.-vu.x,vu.y)); n=-n; }
  vec3 L=normalize(vec3(-.42,.30,1.)); float k=dot(n,L)/L.z; float d=clamp(1.+(k-1.)*.62,.40,1.10); float thru=(1.-abs(n.z))*.10; vec3 h=normalize(L+vec3(0.,0.,1.)); float s=pow(max(dot(n,h),0.),26.)-pow(h.z,26.); gl_FragColor=vec4(c.rgb*(d+thru)+vec3(.05,.045,.03)*max(s,0.),1.); }`;
function start() {
  if (R || dead) return !!R; try { R = new THREE.WebGLRenderer({ canvas: host, alpha: true, antialias: true, premultipliedAlpha: true }); } catch { dead = true; return false; }
  R.setClearColor(0, 0); R.outputColorSpace = THREE.LinearSRGBColorSpace; scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(30, 1, 10, 9000);
  const mk = () => { const c = document.createElement('canvas'), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.anisotropy = 4; return { c, t, x: c.getContext('2d') }; }; A = mk(); B = mk();
  const make = () => { const g = new THREE.BufferGeometry(), n = (NX + 1) * (NY + 1); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); const uv = new Float32Array(n * 2), I = []; for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { const k = j * (NX + 1) + i; uv[k * 2] = i / NX; uv[k * 2 + 1] = 1 - j / NY; if (i < NX && j < NY) I.push(k, k + NX + 1, k + 1, k + 1, k + NX + 1, k + NX + 2); } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(I); return g; };
  geo = make(); const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { a: { value: A.t }, b: { value: B.t }, back: { value: 0 } }, vertexShader: V, fragmentShader: F, side: THREE.DoubleSide, transparent: true, blending: THREE.NoBlending })); m.frustumCulled = false; m.renderOrder = 99; scene.add(m);
  for (let i = 0; i < 22; i++) { const g = make(), s = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, vertexShader: 'varying vec2 vu; void main(){ vu=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 vu; void main(){ float a=.031*smoothstep(0.,.30,1.-vu.x)*smoothstep(0.,.10,vu.y)*smoothstep(0.,.10,1.-vu.y); gl_FragColor=vec4(vec3(.10,.05,.01)*a,a); }', blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); s.frustumCulled = false; s.renderOrder = i; shade.push(s); scene.add(s); }
  host.addEventListener('webglcontextlost', e => { e.preventDefault(); dead = true; R = null; host.style.visibility = 'hidden'; }); return true;
}
picture('paper.jpg').then(p => { tile = p; }).catch(() => {});

/* paint what the page shows, word for word, at the place where the page shows it */
function paint(o, leaf, side, blank) {
  const box = leaf.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2), x = o.x, dark = !!leaf.closest('.dem'), w = two ? box.width / 2 : box.width, ox = box.left + (two && side ? w : 0), cs = getComputedStyle(leaf.closest('#reader')), css = k => cs.getPropertyValue(k).trim();
  const cw = Math.round(w * dpr), ch = Math.round(box.height * dpr); if (o.c.width !== cw || o.c.height !== ch) { o.c.width = cw; o.c.height = ch; o.t.dispose(); } x.setTransform(dpr, 0, 0, dpr, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.fillStyle = css('--paper'); x.fillRect(0, 0, w, box.height); x.globalCompositeOperation = 'multiply';
  if (!dark && tile) for (let i = (two && side ? -(w % 512) : 0); i < w; i += 512) for (let j = 0; j < box.height; j += 512) x.drawImage(tile, i, j, 512, 512);
  const g = two ? x.createLinearGradient(side ? 0 : w, 0, side ? w : 0, 0) : x.createLinearGradient(0, 0, w, 0), st = dark ? [[0, 'rgba(0,0,0,.5)'], [.2, 'rgba(0,0,0,0)']] : two ? [[0, 'rgba(60,34,12,.42)'], [.035, 'rgba(60,34,12,.20)'], [.12, 'rgba(70,40,15,.07)'], [.26, 'rgba(70,40,15,0)']] : [[0, 'rgba(70,40,15,.30)'], [.04, 'rgba(70,40,15,.06)'], [.09, 'rgba(70,40,15,0)']]; st.forEach(s => g.addColorStop(...s)); x.fillStyle = g; x.fillRect(0, 0, w, box.height); x.globalCompositeOperation = 'source-over'; o.t.needsUpdate = true;
  if (blank) return; const clip = leaf.querySelector('.clip').getBoundingClientRect(), L = Math.max(ox, clip.left - 6), Rr = Math.min(ox + w, clip.right + 6), T = clip.top - 2, Bt = clip.bottom + 2, inn = r => r.width && r.right > L && r.left < Rr && r.bottom > T && r.top < Bt, mark = css('--mark'), rg = document.createRange();
  for (const e of leaf.querySelector('.flow').children) {
    if (![...e.getClientRects()].some(inn)) continue; const pic = e.classList.contains('plate') && e.querySelector('canvas'); if (pic) { const r = pic.getBoundingClientRect(); if (pic.width) x.drawImage(pic, r.left - ox, r.top - box.top, r.width, r.height); if (dark) { x.fillStyle = 'rgba(16,9,4,.34)'; x.fillRect(r.left - ox, r.top - box.top, r.width, r.height); } else { x.globalCompositeOperation = 'multiply'; x.fillStyle = g; x.fillRect(0, 0, w, box.height); x.globalCompositeOperation = 'source-over'; } continue; } const al = e.classList.contains('pend') ? .62 : 1;
    e.querySelectorAll('mark').forEach(s => { x.fillStyle = getComputedStyle(s).backgroundColor; for (const r of s.getClientRects()) if (inn(r)) x.fillRect(r.left - ox, r.top - box.top, r.width, r.height); });
    e.querySelectorAll('.on').forEach(s => { x.fillStyle = mark; for (const r of s.getClientRects()) if (inn(r)) x.fillRect(r.left - ox - 3, r.top - box.top - 3, r.width + 6, r.height + 6); });
    type(e, al, inn);
    const h = e.tagName === 'H2' && e.querySelector('i')?.getBoundingClientRect(); if (h && inn(h)) { const cx = (h.left + h.right) / 2 - ox, y = h.bottom - box.top - 4.5; x.globalAlpha = al * .75; x.strokeStyle = x.fillStyle = css('--lo'); x.lineWidth = 1; x.beginPath(); x.moveTo(cx - 23, y); x.lineTo(cx + 23, y); x.stroke(); x.beginPath(); x.arc(cx, y, 2.6, 0, 7); x.fill(); } x.globalAlpha = 1;
  }
  for (const e of leaf.querySelectorAll('.rh')) type(e, 1, r => r.width && r.left >= ox - 1 && r.right <= ox + w + 1); x.globalAlpha = 1;
  function type(e, al, inn) {
    const tw = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); for (let n; n = tw.nextNode();) {
      const s = getComputedStyle(n.parentElement), f = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`; x.font = f; x.fillStyle = s.color; x.globalAlpha = al; let m = x.measureText('x'), asc = m.fontBoundingBoxAscent, des = m.fontBoundingBoxDescent; const put = (a, b, up) => { rg.setStart(n, a); rg.setEnd(n, b); const R = rg.getClientRects(), r = R[0], lay = (t, r) => inn(r) && x.fillText(t, r.left - ox, r.top - box.top + (r.height + asc - des) / 2 + (up || 0)); if (!r) return; const z = R[R.length - 1]; if (R.length < 2 || Math.abs(z.top - r.top) < 3 && z.left >= r.left) return lay(n.data.slice(a, b), r);
        /* a word parted at the end of a line */ let k = b - 1; while (k > a + 1) { rg.setStart(n, k - 1); rg.setEnd(n, k); const c = rg.getClientRects()[0]; if (c && Math.abs(c.top - r.top) < 3 && Math.abs(c.left - r.left) < r.width + 2) break; k--; } lay(n.data.slice(a, k) + (/[-–—]$/.test(n.data.slice(a, k)) ? '' : '-'), r); lay(n.data.slice(k, b), z); };
      const re = n.parentElement.closest('[lang^=zh]') ? /\S/gu : /\S+/g; for (let q; q = re.exec(n.data);) put(q.index, q.index + q[0].length);
    }
  }
}
/* over: the earlier page, under: the later one. The sheet between them carries both. */
export function ready(over, under, wide) {
  if (!start()) return false; two = wide; const b = over.getBoundingClientRect(), iw = innerWidth, ih = innerHeight, key = iw + 'x' + ih; if (!b.width) return false;
  if (key !== last) { last = key; R.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); R.setSize(iw, ih, false); cam.aspect = iw / ih; const d = Math.max(1500, ih * 2.2); cam.fov = 2 * Math.atan(ih / 2 / d) * 57.29578; cam.position.set(0, 0, d); cam.updateProjectionMatrix(); }
  W = two ? b.width / 2 : b.width; H = b.height; X0 = b.left + (two ? W : 0) - iw / 2; Y0 = ih / 2 - b.top; paint(A, over, 1, false); paint(B, under, 0, !two); return true;
}
const P = new Float32Array((NX + 1) * 3);
export function show(t) {
  if (!R) return; const p = geo.attributes.position, n = geo.attributes.normal, ds = W / NX;
  for (let j = 0; j <= NY; j++) {
    const v = j / NY, e = clamp(t + .055 * Math.sin(Math.PI * t) * (v * 2 - 1), 0, 1), bend = 2.15 * Math.sin(2 * Math.PI * e) * (e < .5 ? 1 : .72); let x = 0, z = 0;
    for (let i = 0; i <= NX; i++) {
      const s = i / NX, phi = clamp(Math.PI * e + bend * (s - .42) * (e < .5 ? .55 + .9 * s : 1), 0, Math.PI), k = j * (NX + 1) + i; if (i) { x += Math.cos(phi) * ds; z += Math.sin(phi) * ds; }
      p.setXYZ(k, X0 + x, Y0 - v * H, z + .6); n.setXYZ(k, -Math.sin(phi), 0, Math.cos(phi));
      for (let q = 0; q < shade.length; q++) { const o = .03 + q * .0195; shade[q].geometry.attributes.position.setXYZ(k, X0 + x + z * o * 1.1, Y0 - v * H - z * o * .5, .1); }
    }
  }
  p.needsUpdate = n.needsUpdate = true; shade.forEach(s => { s.geometry.attributes.position.needsUpdate = true; }); host.style.visibility = 'visible'; R.render(scene, cam);
}
export function hide() { host.style.visibility = 'hidden'; }
