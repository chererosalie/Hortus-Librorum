import * as THREE from './three.module.js';
import { clamp, ease, pack } from './base.js';
/* The flowers of finished books: sixteen kinds in three colours, so that none comes twice before the forty-ninth book.
   A finished plant keeps its own shape; its flowers open round its foot, over the rim of the pot. */
const FILE = '/_blob/52e4b0ebbf60dbe9eb1212e9fb40388b'; let P = null; const files = () => P ||= pack(FILE).catch(e => { P = null; throw e; }), urls = {};
export const portrait = i => urls[i] ||= files().then(p => URL.createObjectURL(p.get(i + '.webp'))).catch(e => { delete urls[i]; throw e; });
let sheet = null; const atlas = () => sheet ||= files().then(p => createImageBitmap(p.get('all.webp'), { imageOrientation: 'flipY', premultiplyAlpha: 'premultiply' })).then(b => { const t = new THREE.Texture(b); Object.assign(t, { flipY: false, colorSpace: THREE.NoColorSpace, anisotropy: 2, needsUpdate: true }); return t; }).catch(e => { sheet = null; throw e; });
/* where the heads sit round the rim: across, above the rim, size, turn */
const HEADS = [[-.105, .030, .125, .30], [.112, .036, .120, -.34], [-.045, .072, .118, .12], [.058, .078, .124, -.14], [.004, .022, .150, 0], [-.150, -.018, .100, .55], [.150, -.022, .096, -.6]];
/* a posy for a plant: q = { hoa, n, S, m }, t = the room's clock */
export async function posy(q, t, calm) {
  const map = await atlas(), n = HEADS.length, pos = new Float32Array(n * 12), c = new Float32Array(n * 16), ix = []; let s = q.n * 7.13 % 1; const rnd = () => (s = (s * 9301 + .49297) % 1);
  HEADS.forEach(([x, y, z, r], i) => { const X = x + (rnd() - .5) * .022, Y = .288 + y + (rnd() - .5) * .014, Z = z * (.92 + rnd() * .18), R = r + (rnd() - .5) * .3, fl = rnd() < .5 ? -1 : 1; [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b], k) => { pos.set([X, Y, i], (i * 4 + k) * 3); c.set([a * fl, b, Z / 2 * 1.35, R], (i * 4 + k) * 4); }); const o = i * 4; ix.push(o, o + 1, o + 2, o, o + 2, o + 3); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('c', new THREE.BufferAttribute(c, 4)); g.setIndex(ix); const u = q.hoa % 8, w = Math.floor(q.hoa / 8);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, uniforms: { map: { value: map }, cell: { value: new THREE.Vector4(u / 8, 1 - (w + 1) / 6, 1 / 8, 1 / 6) }, open: { value: calm ? 1 : 0 }, sd: { value: q.n * .37 }, t },
    vertexShader: `attribute vec4 c; uniform vec4 cell; uniform float open,t,sd; varying vec2 u; varying float k; void main(){ vec3 o=(modelMatrix*vec4(0.,0.,0.,1.)).xyz; vec3 f=normalize(vec3(cameraPosition.x-o.x,0.,cameraPosition.z-o.z)),r=vec3(f.z,0.,-f.x); float i=position.z,g=clamp(open*2.2-i*.17,0.,1.); g=g*g*(3.-2.*g); vec2 q=c.xy*c.z*g; float a=c.w+sin(t*.8+i*1.7+sd*9.)*.035+(1.-g)*.9; q=vec2(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a)); vec3 p=o+r*(position.x*(.7+.3*g)+q.x+sin(t*.9+i+sd*5.)*.0016)+vec3(0.,position.y-.03-(1.-g)*.03+q.y,0.); u=cell.xy+(c.xy*.5+.5)*cell.zw; k=clamp(.78+.22*(position.y-.27)/.09,.7,1.)*(.86+.14*mod(i,2.)); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); gl_Position.z-=.0016*gl_Position.w; }`,
    fragmentShader: 'uniform sampler2D map; varying vec2 u; varying float k; void main(){ vec4 c=texture2D(map,u); if(c.a<.02) discard; gl_FragColor=vec4(c.rgb/c.a*k*.90,c.a); }' })); m.frustumCulled = false; m.position.copy(q.m.position); m.userData.open = m.material.uniforms.open; return m;
}
