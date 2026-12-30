/* The front of the library at evening. Two finished pictures of it (doors shut, doors open) are laid
   over the shape of the building, so that it has true depth: the leaves swing on their hinges, the
   camera walks up the path and through, and the living room itself is what stands behind the doors. */
import { picture } from './base.js';
import * as THREE from './three.module.js';
import { clamp, ease, calm } from './base.js';

const W = 1.05, ZB = .028, ZT = 3.10, YB = .42, HINGE = .235;
const un = s => new Uint16Array(Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer);
export const kind = () => innerWidth / innerHeight > 1.12 ? 'l' : 'p';

const head = 'uniform sampler2D a,b,m; uniform float open,lamp,dim; varying vec2 vU; varying float vF; ';
const look = 'vec3 look(vec2 u){ vec3 A=texture2D(a,u).rgb,B=texture2D(b,u).rgb; float s=texture2D(m,u).r; A*=1.+(lamp-1.)*s; return mix(A,max(A,B),open)*dim; }';

export async function makeGate(gl) {
  const k = kind(), J = (await (await fetch('ent/ent.json')).json())[k], T = async f => { const t = new THREE.Texture(await picture(`ent/${k}${f}.webp`)); t.needsUpdate = true; t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.anisotropy = 4; return t; };
  const [a, b, m] = await Promise.all(['a', 'b', 'm'].map(T)); [a, b, m].forEach(t => gl.initTexture(t));
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 1, .05, 80), U = { a: { value: a }, b: { value: b }, m: { value: m }, open: { value: 0 }, lamp: { value: 1 }, dim: { value: 1 }, time: { value: 0 }, px: { value: 1 }, turn: { value: 0 }, hole: { value: new THREE.Vector4() }, res: { value: new THREE.Vector2(1, 1) }, veil: { value: 0 } };
  const { nx, ny, w, h, eye, dist, D } = J, up = J.zc - eye;
  /* picture position to a point in the garden, x right, y up, z towards the reader; the eye stands at (0, eye, dist) */
  const at = (u, v, d) => [(u - .5) * w * d / D, eye + ((v - .5) * h + up) * d / D, dist - d], uvOf = (x, y, z) => { const d = dist - z; return [x * D / d / w + .5, ((y - eye) * D / d - up) / h + .5]; };
  const lo = uvOf(-W, ZB, -YB), hi = uvOf(W, ZT, -YB); U.hole.value.set(lo[0], lo[1], hi[0], hi[1]);
  const own = [];
  const mesh = (z, u0, u1, v0, v1, x0, keep) => {
    const P = [], Q = [], I = [], id = new Map(), put = (i, j) => { const key = j * 4096 + i; if (id.has(key)) return id.get(key); let u = clamp(i / nx, u0, u1), v = clamp(1 - j / ny, v0, v1), d = z[clamp(j, 0, ny) * (nx + 1) + clamp(i, 0, nx)] / 1500; if (keep) d = keep(d, u, v); const p = at(u, v, d); P.push(p[0] - x0, p[1], p[2] - (x0 ? -HINGE : 0)); Q.push(u, v); id.set(key, P.length / 3 - 1); return P.length / 3 - 1; };
    for (let j = Math.floor((1 - v1) * ny); j < Math.ceil((1 - v0) * ny); j++) for (let i = Math.floor(u0 * nx); i < Math.ceil(u1 * nx); i++) { const A = put(i, j), B = put(i + 1, j), C = put(i, j + 1), E = put(i + 1, j + 1); I.push(A, C, B, B, C, E); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(Q, 2)); g.setIndex(I); own.push(g); return g;
  };
  const vs = 'varying vec2 vU; varying float vF; void main(){ vU=uv; vec4 p=modelViewMatrix*vec4(position,1.); vF=-p.z; gl_Position=projectionMatrix*p; }';
  const face = new THREE.ShaderMaterial({ uniforms: U, vertexShader: vs, fragmentShader: head + 'uniform vec4 hole; uniform vec2 res; uniform float veil; ' + look + 'void main(){ if(vU.x>hole.x&&vU.x<hole.z&&vU.y>hole.y&&vU.y<hole.w) discard; vec2 q=gl_FragCoord.xy/res-.5; float r=length(q*vec2(1.,.8)); gl_FragColor=vec4(look(vU)*mix(1.,smoothstep(.72,.16,r)*.92+.04,veil),1.); }' });
  const back = YB + dist; const front = new THREE.Mesh(mesh(un(J.o), 0, 1, 0, 1, 0, (d, u, v) => { const [x, y] = at(u, v, d); d = Math.min(d, dist + 2.4); if (Math.abs(x) > 2.45 && y > -.6) d = Math.max(d, dist - 1.4); if (Math.abs(x) < .3 && y > 3.3 && y < 4.3) d = Math.max(d, dist + .2); return u > lo[0] - .004 && u < hi[0] + .004 && v > lo[1] - .004 && v < hi[1] + .004 ? Math.min(d, back) : d; }), face); scene.add(front); front.frustumCulled = false;
  /* the leaves */
  const wood = new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide, vertexShader: vs, fragmentShader: head + 'uniform float turn; ' + look + 'void main(){ vec3 c=look(vU); float g=smoothstep(.0,.5,turn); c*=1.-.62*g; c+=vec3(.095,.045,.018)*g*(.35+.65*smoothstep(0.,1.,vU.y)); gl_FragColor=vec4(c,1.); }' });
  const edge = new THREE.ShaderMaterial({ uniforms: U, vertexShader: vs, fragmentShader: 'uniform float dim,turn; varying vec2 vU; void main(){ gl_FragColor=vec4(mix(vec3(.10,.035,.02),vec3(.27,.115,.055),smoothstep(0.,.25,turn))*dim,1.); }' });
  const zc = un(J.c), f0 = uvOf(-W, .045, -.20), f1 = uvOf(W, ZT - .02, -.20), leaves = [-1, 1].map(s => {
    const p = new THREE.Group(), g = mesh(zc, s < 0 ? f0[0] : .5, s < 0 ? .5 : f1[0], f0[1], f1[1], s * W, (d, u) => Math.abs(u - .5) * w < .05 ? dist + .20 : clamp(d, dist + .08, dist + .24)); p.position.set(s * W, 0, -HINGE); p.add(new THREE.Mesh(g, wood)); const bx = new THREE.BoxGeometry(W - .006, ZT - .036, .05); own.push(bx); const e = new THREE.Mesh(bx, edge); e.position.set(-s * W / 2, ZT / 2 + .012, .0); p.add(e); p.traverse(o => o.frustumCulled = false); scene.add(p); return p;
  });
  /* what hangs in the evening air: gnats of light over the hedges, and a few petals let go by the roses */
  const N = 90, P = new Float32Array(N * 3), R = new Float32Array(N * 4); for (let i = 0; i < N; i++) { const fly = i < 46, s = i % 2 ? 1 : -1; P.set(fly ? [s * (1.6 + Math.random() * 4.6), -.6 + Math.random() * 3.2, 1.2 + Math.random() * 5] : [s * (2.2 + Math.random() * 3.6), Math.random() * 7, .5 + Math.random() * 3.6], i * 3); R.set([Math.random(), Math.random(), Math.random(), fly ? 0 : 1], i * 4); }
  const ag = new THREE.BufferGeometry(); ag.setAttribute('position', new THREE.BufferAttribute(P, 3)); ag.setAttribute('r', new THREE.BufferAttribute(R, 4)); own.push(ag);
  const air = new THREE.Points(ag, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: 'attribute vec4 r; uniform float time,px,dim; varying vec4 vC; varying float vK,vA; void main(){ vec3 p=position; vK=r.w; float s; if(r.w<.5){ p+=.35*vec3(sin(time*(.21+r.x*.2)+r.y*40.),.6*sin(time*(.17+r.y*.2)+r.z*40.),sin(time*(.13+r.z*.2)+r.x*40.)); float b=pow(max(0.,sin(time*(.5+r.x*.7)+r.y*50.)),3.); vC=vec4(1.,.74,.30,b*dim*.9); s=.055; } else { float f=fract(r.x+time*(.028+r.y*.02)); p.y=5.4-6.6*f; p.x+=.5*sin(time*.5+r.z*30.)*(1.-.3*f); p.z+=.25*cos(time*.43+r.y*30.); vC=vec4(.86,.76,.64,smoothstep(0.,.06,f)*smoothstep(1.,.9,f)*.62*dim); s=.045+.02*r.z; } vA=time*(.8+r.x)+r.y*6.; vec4 q=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*q; gl_PointSize=s*px/-q.z; }',
    fragmentShader: 'varying vec4 vC; varying float vK,vA; void main(){ vec2 q=gl_PointCoord*2.-1.; float a; if(vK<.5){ float d=length(q); a=exp(-d*d*7.)+.8*exp(-d*d*60.); a*=smoothstep(1.,.7,d); gl_FragColor=vec4(vC.rgb*a*vC.a,0.); } else { q=mat2(cos(vA),sin(vA),-sin(vA),cos(vA))*q; q.y*=1.5+1.2*abs(sin(vA*1.7)); a=smoothstep(1.,.75,length(q))*vC.a; gl_FragColor=vec4(vC.rgb*(.55+.35*q.y+.2)*a,a); } }' })); air.frustumCulled = false; air.renderOrder = 3; scene.add(air);
  /* light that comes out to meet you while the doors part */
  const gg = new THREE.PlaneGeometry(1, 1); own.push(gg); const glow = new THREE.Mesh(gg, new THREE.ShaderMaterial({ uniforms: { k: { value: 0 }, gap: { value: 0 } }, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 v; void main(){ v=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform float k,gap; varying vec2 v; void main(){ float x=max(0.,abs(v.x)-gap*.24)/(1.-gap*.24),y=max(0.,abs(v.y)-.34)/.66; float a=(.15*exp(-x*x*(22.-10.*gap)-y*y*7.)+exp(-x*x*(900.-780.*gap)-y*y*9.)*(1.-.7*gap))*smoothstep(1.,.6,abs(v.x))*smoothstep(1.,.6,abs(v.y)); gl_FragColor=vec4(vec3(1.,.60,.27)*a*k,1.); }' })); glow.scale.set(8, 7.6, 1); glow.position.set(0, 1.6, .02); glow.renderOrder = 4; glow.visible = false; scene.add(glow);

  const G = { open: 0, walk: 0, sx: 0, sy: 0, tx: 0, ty: 0, t: 0, push: 1 };
  /* the frame of the picture always covers the window, whatever its shape */
  const place = () => {
    const as = innerWidth / innerHeight, wall = dist - .6 - .0, z = dist + (-.9 - dist) * G.walk, cover = Math.min(h, w / as) * G.push, e = ease(clamp(G.walk * 1.05, 0, 1));
    const f0 = cover / D, f1 = 2 * Math.tan((as > 1.2 ? 54 : as < .75 ? 66 : 60) * Math.PI / 360), th = f0 + (f1 - f0) * e, rise = Math.min(1, G.walk * 2.2), y0 = J.zc;
    cam.position.set(G.sx * .16 * (1 - e), eye + G.sy * .07 * (1 - e), z); cam.fov = 2 * Math.atan(th / 2) * 180 / Math.PI; cam.aspect = as; const sh = ((y0 - eye) / D) * (1 - e) * 1; cam.rotation.set(0, 0, 0); cam.updateProjectionMatrix(); cam.projectionMatrix.elements[9] = sh / (th / 2); if (G.sx || G.sy) { cam.projectionMatrix.elements[8] = -G.sx * .16 * (1 - e) / D / (th / 2 * as); cam.projectionMatrix.elements[9] -= G.sy * .07 * (1 - e) / D / (th / 2); } cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.updateMatrixWorld();
  };
  const q = new THREE.Vector3();
  return {
    G, U, kind: k,
    /* where the doorway stands on the screen, as a share of it: centre x, centre y, height */
    door() { place(); const a = q.set(-W, ZB, -YB).project(cam), x0 = a.x, y0 = a.y; const b = q.set(W, ZT, -YB).project(cam); return cam.position.z > -YB + .06 ? [(x0 + b.x) / 4 + .5, .5 - (y0 + b.y) / 4, (b.y - y0) / 2, (b.x - x0) / 2] : null; },
    step(dt) {
      G.t += dt; U.time.value = G.t; const t = G.t, d = 1 - Math.exp(-dt * 1.6); G.sx += ((calm ? 0 : G.tx + .30 * Math.sin(t * .21)) - G.sx) * d; G.sy += ((calm ? 0 : G.ty + .25 * Math.sin(t * .17 + 1)) - G.sy) * d;
      U.lamp.value = 1 + (calm ? 0 : .045 * Math.sin(t * 6.1) * Math.sin(t * 2.3) + .03 * Math.sin(t * 11.3 + 1) * Math.sin(t * 1.3)); U.open.value = Math.pow(clamp(G.open * 1.15, 0, 1), .8); U.turn.value = G.open; leaves.forEach((l, i) => l.rotation.y = (i ? -1 : 1) * G.open * 1.52);
      const m = glow.material.uniforms; glow.visible = G.open > .002 && G.walk < .9; m.gap.value = clamp(Math.sin(G.open * 1.57), 0, 1); m.k.value = .8 * Math.pow(Math.min(1, G.open * 5), .7) * (1 - .72 * G.open) * (1 - clamp(G.walk * 1.4, 0, 1));
    },
    draw(renderer, over) { place(); U.res.value.set(renderer.domElement.width, renderer.domElement.height); U.veil.value = clamp(G.walk * 3.2, 0, 1); U.px.value = renderer.domElement.height / (2 * Math.tan(cam.fov * Math.PI / 360)); const T = renderer.toneMapping, C = renderer.outputColorSpace, A = renderer.autoClear; renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.autoClear = !over; if (over) renderer.clearDepth(); renderer.render(scene, cam); renderer.toneMapping = T; renderer.outputColorSpace = C; renderer.autoClear = A; },
    free() { own.forEach(g => g.dispose()); [a, b, m].forEach(t => t.dispose()); scene.traverse(o => o.material?.dispose()); },
  };
}
