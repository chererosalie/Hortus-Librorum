import * as THREE from './three.module.js';
import { $, store, calm } from './base.js';
import { U, V3 } from './room.js';
import { discLine, onHall, awake, needle } from './sound.js';
/* The gramophone by the fire: walnut and brass, made here from curves, lit by the same fire and lamps as the room.
   It turns only when asked to. The recordings are people playing, in a hall, on a grand piano:
   the MAESTRO collection (Google Magenta and the International Piano-e-Competition), CC BY-NC-SA 4.0. */
export const DISCS = [
  ['54c90234418ebf4800a517e66e007598', 'Chopin', 'Dạ khúc Đô thăng thứ', 'Di cảo', 244, '#5c1e1a'],
  ['3b189dc8e874adaefc0ec2481c912690', 'Schubert', 'Khúc tuỳ hứng Sol giáng trưởng', 'Op. 90 số 3', 360, '#1f3a34'],
  ['493f701a865afacec859ab851741f941', 'Chopin', 'Dạ khúc Mi giáng trưởng', 'Op. 9 số 2', 225, '#5c1e1a'],
  ['34f7e04f64f7abc1b660b38e7adc8802', 'Bach', 'Prelude và Fugue Si giáng thứ', 'BWV 867', 315, '#27304f'],
  ['185abc9243f68c48322866b0a0643826', 'Chopin', 'Khúc hát ru Rê giáng trưởng', 'Op. 57', 268, '#5c1e1a'],
  ['27b1c5aee7170caacae52eb409ebce6e', 'Debussy', 'La terrasse des audiences du clair de lune', 'Préludes, quyển II', 298, '#3b2a4a'],
  ['43c1276f6e8a056728cf4d8c0389e5c9', 'Mozart', 'Adagio, Sonata Rê trưởng', 'K. 576', 286, '#6a4a18'],
  ['88c6b9c1f55067f36757ee0b85ee4823', 'Chopin', 'Dạ khúc Rê giáng trưởng', 'Op. 27 số 2', 344, '#5c1e1a'],
  ['4b842c0d070991c610e06bbeea4faf96', 'Rachmaninoff', 'Khoảnh khắc âm nhạc Rê giáng trưởng', 'Op. 16 số 5', 209, '#473020'],
  ['935d8eb16e4cbf37b6bef4c231dfa3de', 'Chopin', 'Dạ khúc Fa thăng trưởng', 'Op. 15 số 2', 232, '#5c1e1a'],
].map(([id, by, t, op, s, c]) => ({ id, by, t, op, s, c }));
export const HOME = V3(1.66, 0, -2.06), TURN = -.24;

/* ---------- the thing itself ---------- */
/* the room's light, worked out where it falls: fire low on the left, lamps above, the rest from the walls */
function lit(m, key, extra = '') {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float ao; varying float vAo; varying vec3 vWp;').replace('#include <project_vertex>', '#include <project_vertex>\nvAo=ao; vWp=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uFire,uLamp,uSpec; varying float vAo; varying vec3 vWp;')
      .replace('#include <lights_fragment_maps>', `
      vec3 wn=inverseTransformDirection(geometryNormal,viewMatrix), toF=vec3(.30,.42,-2.35)-vWp; float fd=length(toF); toF/=fd;
      vec3 fireL=vec3(1.,.40,.12)*uFire*(.62*max(0.,dot(wn,toF)*.85+.15)/(fd*fd)+.018);
      vec3 toL=normalize(vec3(-.1,2.45,-.4)-vWp); vec3 lampL=uLamp*(vec3(.62,.41,.235)*max(0.,dot(wn,toL)*.8+.2)+vec3(.125,.078,.046)*(.65+.35*wn.y));
      vec3 bk=(fireL+lampL)*vAo; irradiance+=bk*PI;
      radiance+=getIBLRadiance(geometryViewDir,geometryNormal,material.roughness)*clamp(dot(bk,vec3(.3,.55,.15))*uSpec*1.6+.05,0.,1.2)*(.35+.65*vAo);`);
    if (extra) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', extra + '\n#include <opaque_fragment>');
  }; m.customProgramCacheKey = () => 'disc' + key; return m;
}
const shade = (g, f) => { const p = g.attributes.position, a = new Float32Array(p.count); for (let i = 0; i < p.count; i++) a[i] = typeof f === 'function' ? f(p.getX(i), p.getY(i), p.getZ(i)) : f; g.setAttribute('ao', new THREE.BufferAttribute(a, 1)); return g; };
/* a board or box with its edges eased, grain along its longest side */
function slab(w, h, d, r = .004, lay = 0) {
  const x = w / 2 - r, z = d / 2 - r, s = new THREE.Shape(); s.moveTo(-x, -z); s.lineTo(x, -z); s.lineTo(x, z); s.lineTo(-x, z); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: h - 2 * r, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 3, steps: 1 }); g.rotateX(-Math.PI / 2); g.translate(0, r, 0);
  const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { const a = Math.abs(n.getX(i)), b = Math.abs(n.getY(i)), c = Math.abs(n.getZ(i)), P = [p.getX(i), p.getY(i), p.getZ(i)]; let q = b > a && b > c ? [P[2], P[0]] : a > c ? [P[2], P[1]] : [P[0], P[1]]; if (lay && b <= Math.max(a, c)) q = [q[1], q[0]]; u.setXY(i, q[0] / .34 + .13, q[1] / .34 + .31); }
  return g;
}
const place = (g, x, y, z) => g.translate(x, y, z);
/* a surface swept along a curve: its width and its scallops are functions of how far along it is */
function sweep(path, wide, petal, N, M) {
  const P = [], uv = [], I = [], up = V3(1, 0, 0); for (let i = 0; i <= N; i++) { const s = i / N, c = path.getPoint(s), t = path.getTangent(s), b = up, n = V3(0, 0, 0).crossVectors(b, t).normalize(); for (let j = 0; j <= M; j++) { const a = j / M * Math.PI * 2, r = wide(s) * petal(s, a), k = petal.lift?.(s, a) || 0; P.push(c.x + (b.x * Math.cos(a) + n.x * Math.sin(a)) * r + t.x * k, c.y + (b.y * Math.cos(a) + n.y * Math.sin(a)) * r + t.y * k, c.z + (b.z * Math.cos(a) + n.z * Math.sin(a)) * r + t.z * k); uv.push(j / M * 4, s * 3); if (i < N && j < M) { const q = i * (M + 1) + j; I.push(q, q + 1, q + M + 1, q + 1, q + M + 2, q + M + 1); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(I); g.computeVertexNormals();
  /* close the seam: first and last columns share their normals */
  const n = g.attributes.normal; for (let i = 0; i <= N; i++) { const a = i * (M + 1), b = a + M, v = V3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); } return g;
}
const curve = (...p) => new THREE.CatmullRomCurve3(p.map(q => V3(...q)), false, 'centripetal');
const M = {}; let arm, plate, tag, group, turn = 0, spin = 0, lift = 1, swing = 1.05, wantLift = 1, wantSwing = 1.05;
export function build(scene, R) {
  const env = { envMap: R.envMap, envMapIntensity: 1 }, wood = (c = 0xffffff, k = .34) => new THREE.MeshStandardMaterial({ ...env, map: R.tex('tex/walnut.webp', true), normalMap: R.tex('tex/walnut_n.webp', false), roughness: k, metalness: 0, color: c });
  M.wood = lit(wood(0xcf9f84), 'w'); M.dark = lit(wood(0x7a5644), 'w'); M.brass = lit(new THREE.MeshStandardMaterial({ ...env, color: new THREE.Color(.86, .58, .25), roughness: .24, metalness: 1, side: THREE.DoubleSide }), 'b');
  M.nickel = lit(new THREE.MeshStandardMaterial({ ...env, color: new THREE.Color(.78, .74, .68), roughness: .2, metalness: 1 }), 'b2'); M.felt = lit(new THREE.MeshStandardMaterial({ ...env, color: new THREE.Color(.035, .10, .06), roughness: .95, envMapIntensity: .2 }), 'f');
  M.black = lit(new THREE.MeshStandardMaterial({ ...env, color: new THREE.Color(.012, .011, .011), roughness: .32 }), 'k');
  group = new THREE.Group(); group.position.copy(HOME); group.rotation.y = TURN; const add = (g, m, a = 1, to = group) => { const o = new THREE.Mesh(shade(g, a), m); to.add(o); return o; };
  /* the cabinet: open at the front, full of records */
  const deep = (x, y, z) => (z > .165 ? 1 : .30 + .6 * Math.max(0, z / .165)) * (y < .1 ? .7 : 1);
  add(place(slab(.50, .045, .40, .006), 0, .022, 0), M.dark, (x, y) => .35 + 8 * y); for (const x of [-.21, .21]) for (const z of [-.16, .16]) add(place(slab(.07, .026, .07, .008), x, 0, z), M.dark, .4);
  for (const x of [-.222, .222]) add(place(slab(.028, .345, .36, .004, 1), x, .066, 0), M.wood, (a, y, z) => (x * a > x * x ? .55 + y : deep(a, y, z)) );
  add(place(slab(.42, .345, .014, .002), 0, .066, -.168), M.dark, .22); add(place(slab(.42, .018, .345, .003), 0, .066, 0), M.wood, deep); add(place(slab(.52, .026, .42, .009), 0, .410, 0), M.wood, (x, y, z) => { const r = Math.hypot(Math.max(0, Math.abs(x) - .17), Math.max(0, Math.abs(z) - .17)); return y < .42 ? .55 : Math.min(1, .45 + r * 9); });
  add(place(slab(.42, .018, .016, .003), 0, .388, .170), M.wood, .85);
  { const ink = [0x4a1b17, 0x1d2f2a, 0x7a6544, 0x2a2438, 0x5b3d1e, 0x5f5038, 0x23201e, 0x5a2a1c, 0x34402c, 0x6b5636]; let x = -.202, i = 0; const by = {}; while (x < .196) { const w = .0046 + (i * 37 % 5) * .0007, k = i * 7 % ink.length, h = .292 - (i * 13 % 4) * .003, lean = i % 9 === 5 ? .006 : 0, g = new THREE.BoxGeometry(w * .86, h, .30); g.translate(x + lean, .085 + h / 2, .008 - (i * 11 % 5) * .004); (by[k] ||= []).push(g); x += w; i++; } for (const k in by) { const m = lit(new THREE.MeshStandardMaterial({ ...env, color: ink[k], roughness: .72, envMapIntensity: .4 }), 's'); by[k].forEach(g => add(g, m, (x, y, z) => (z > .1 ? .85 : .25) * (.55 + .45 * Math.min(1, (.40 - y) / .1)))); } }
  /* the box of the gramophone */
  const Y = .436; add(place(slab(.360, .026, .360, .008), 0, Y, 0), M.wood, (x, y) => .5 + (y - Y) * 14); add(place(slab(.340, .012, .340, .005), 0, Y + .026, 0), M.dark, .8); add(place(slab(.316, .104, .316, .005), 0, Y + .036, 0), M.wood, (x, y) => .62 + (y - Y) * 2.4); add(place(slab(.346, .014, .346, .006), 0, Y + .138, 0), M.wood, (x, y) => y < Y + .142 ? .6 : 1); const T = Y + .152;
  for (const x of [-.150, .150]) for (const z of [-.150, .150]) { const g = new THREE.LatheGeometry([[0, 0], [.013, 0], [.013, .006], [.009, .011], [.0085, .05], [.0095, .056], [.0085, .062], [.009, .092], [.013, .097], [.013, .102], [0, .102]].map(p => new THREE.Vector2(...p)), 20); add(place(g, x * 1.045, Y + .037, z * 1.045), M.brass, .9); }
  { const s = new THREE.Shape(); s.absellipse(0, 0, .062, .024, 0, Math.PI * 2); const g = new THREE.ExtrudeGeometry(s, { depth: .002, bevelEnabled: true, bevelThickness: .002, bevelSize: .002, bevelSegments: 2, curveSegments: 40 }); add(place(g, 0, Y + .088, .158), M.brass, .9); add(place(new THREE.TorusGeometry(.05, .0009, 6, 60).scale(1.08, .36, 1), 0, Y + .088, .1625), M.dark, .8); }
  /* the crank */
  add(sweep(curve([.156, Y + .082, .02], [.19, Y + .082, .02], [.206, Y + .080, .02], [.212, Y + .066, .02], [.212, Y + .012, .02]), () => .0042, () => 1, 30, 10), M.nickel, .9); add(place(new THREE.LatheGeometry([[0, 0], [.007, 0], [.0095, .012], [.0085, .034], [.004, .040], [0, .040]].map(p => new THREE.Vector2(...p)), 18).rotateZ(-Math.PI / 2), .212, Y + .012, .02), M.dark, .9);
  /* turntable and record */
  plate = new THREE.Group(); plate.position.set(0, T, 0); group.add(plate); add(new THREE.LatheGeometry([[0, 0], [.136, 0], [.139, .003], [.139, .009], [.136, .012], [0, .012]].map(p => new THREE.Vector2(...p)), 72), M.nickel, .75, plate); add(new THREE.CylinderGeometry(.134, .134, .002, 64).translate(0, .0125, 0), M.felt, .8, plate);
  const disc = add(new THREE.LatheGeometry([[.0035, .0160], [.049, .0160], [.0500, .0165], [.120, .0165], [.1245, .0172], [.1262, .0160], [.1245, .0140], [0, .0140]].map(p => new THREE.Vector2(...p)).reverse(), 128), lit(new THREE.MeshStandardMaterial({ ...env, color: new THREE.Color(.010, .0095, .0095), roughness: .30, envMapIntensity: .8 }), 'v', `
      { vec3 ctr=vec3(${HOME.x.toFixed(3)},vWp.y,${HOME.z.toFixed(3)}), q=vWp-ctr; float r=length(q.xz); vec3 T=normalize(vec3(-q.z,0.,q.x)), V=normalize(cameraPosition-vWp); float g=step(.0505,r)*step(r,.1215), band=.72+.28*sin(r*5200.)*smoothstep(1.6,.5,length(cameraPosition-vWp)); band*=1.-.55*smoothstep(.0006,.0,abs(r-.083))-.55*smoothstep(.0006,.0,abs(r-.103));
        vec3 H1=normalize(V+normalize(vec3(.30,.42,-2.35)-vWp)), H2=normalize(V+normalize(vec3(-.1,2.45,-.4)-vWp)); float a=dot(T,H1), b=dot(T,H2);
        outgoingLight+=g*band*(vec3(1.,.45,.16)*uFire*.075*pow(max(0.,1.-a*a),90.)+vec3(1.,.78,.52)*uLamp*.15*pow(max(0.,1.-b*b),110.)); }`), .95, plate); disc.name = 'disc';
  const cv = document.createElement('canvas'); cv.width = cv.height = 512; tag = { cv, tx: new THREE.CanvasTexture(cv) }; tag.tx.colorSpace = THREE.SRGBColorSpace; tag.tx.anisotropy = 8; add(new THREE.CircleGeometry(.0485, 64).rotateX(-Math.PI / 2).translate(0, .0168, 0), lit(new THREE.MeshStandardMaterial({ ...env, map: tag.tx, roughness: .6, envMapIntensity: .4 }), 'l'), .95, plate); add(new THREE.SphereGeometry(.0036, 16, 10).scale(1, 1.6, 1).translate(0, .0175, 0), M.nickel, 1, plate);
  /* the bracket, the elbow and the horn: a morning glory of eight petals */
  add(place(slab(.052, .072, .020, .006), 0, T - .052, -.176), M.brass, .8); add(sweep(curve([0, T - .02, -.186], [0, T + .022, -.198], [0, T + .066, -.196], [0, T + .108, -.206]), s => .0165 + .002 * Math.sin(s * 9.4), () => 1, 30, 24), M.brass, .9); add(new THREE.TorusGeometry(.0185, .0035, 12, 32).rotateX(Math.PI / 2).translate(0, T + .070, -.196), M.brass, .95);
  const pt = (s, a) => { const k = Math.max(0, (s - .30) / .70); return 1 - .105 * k * k * (1 - Math.pow(Math.abs(Math.cos(4 * a)), .55)); }; pt.lift = (s, a) => s > .9 ? -.016 * ((s - .9) / .1) ** 2 * (1 - Math.abs(Math.cos(4 * a))) : 0;
  const horn = curve([0, T + .098, -.204], [0, T + .165, -.232], [0, T + .245, -.222], [0, T + .312, -.160], [0, T + .352, -.075], [0, T + .385, .020]), wide = s => .0125 + .046 * Math.pow(s, 1.25) + .150 * Math.pow(s, 5.2);
  const H = sweep(horn, wide, pt, 84, 160); add(H, M.brass, (x, y, z) => .62 + .38 * Math.min(1, Math.max(0, (z + .16) / .15))); { const e = [], c = horn.getPoint(1), t = horn.getTangent(1), n = V3(0, 0, 0).crossVectors(V3(1, 0, 0), t).normalize(); for (let j = 0; j < 160; j++) { const a = j / 160 * Math.PI * 2, r = wide(1) * pt(1, a), k = pt.lift(1, a); e.push(V3(Math.cos(a) * r, c.y + n.y * Math.sin(a) * r + t.y * k, c.z + n.z * Math.sin(a) * r + t.z * k)); } add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(e, true), 320, .0026, 8, true), M.brass, 1); }
  /* the arm, its sound box and needle; it swings about the elbow */
  arm = new THREE.Group(); arm.position.set(0, T + .044, -.165); group.add(arm); const bend = new THREE.Group(); arm.add(bend); arm.userData.bend = bend; add(new THREE.CylinderGeometry(.013, .015, .022, 28).translate(0, 0, 0), M.nickel, .95, arm);
  add(sweep(curve([0, .004, 0], [0, .016, .030], [0, .018, .080], [0, .010, .120], [0, .000, .143]), s => .0088 - .0022 * s, () => 1, 40, 18), M.nickel, 1, bend); add(new THREE.LatheGeometry([[0, -.007], [.020, -.007], [.0255, -.005], [.0262, 0], [.0255, .005], [.022, .0068], [.020, .005], [0, .005]].map(p => new THREE.Vector2(...p)), 48).rotateZ(Math.PI / 2).translate(.004, -.003, .150), M.nickel, 1, bend); add(new THREE.CylinderGeometry(.0185, .0185, .0008, 40).rotateZ(Math.PI / 2).translate(-.0012, -.003, .150), M.black, 1, bend); add(new THREE.CylinderGeometry(.0009, .0002, .016, 8).translate(0, -.035, .152), M.nickel, 1, bend); add(new THREE.CylinderGeometry(.0022, .0018, .009, 10).translate(0, -.0265, .151), M.nickel, 1, bend);
  /* where it stands, the floor is darker, and darker away from the fire */
  const s = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.3).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 v; void main(){ v=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 v; float b(vec2 p,vec2 h){ vec2 d=abs(p)-h; return length(max(d,0.))+min(max(d.x,d.y),0.); } void main(){ float a=.80*smoothstep(.085,-.03,b(v,vec2(.24,.19)))+.38*smoothstep(.36,-.02,b(v-vec2(.12,.05),vec2(.24,.19))); gl_FragColor=vec4(.012,.005,.002,min(.92,a)); }' })); s.position.y = .006; s.renderOrder = 1; group.add(s);
  scene.add(group); draw(DISCS[at]); step(0); return group;
}
/* the paper in the middle of a record */
function draw(d) {
  if (!tag) return; const c = tag.cv.getContext('2d'), F = '"EB Garamond","Cormorant Garamond",Georgia,serif'; c.fillStyle = d.c; c.fillRect(0, 0, 512, 512); c.strokeStyle = '#d9b06a'; c.lineWidth = 5; for (const r of [246, 236]) { c.beginPath(); c.arc(256, 256, r, 0, 7); c.stroke(); c.lineWidth = 1.5; } c.fillStyle = '#e9cf98'; c.textAlign = 'center';
  const fit = (t, y, s, w, st = '') => { do { c.font = `${st} ${s}px ${F}`; s -= 2; } while (c.measureText(t).width > w && s > 12); c.fillText(t, 256, y); }; fit('HORTUS LIBRORUM', 118, 34, 300); c.beginPath(); c.moveTo(176, 138); c.lineTo(336, 138); c.stroke(); fit(d.by, 196, 50, 380, 'italic'); const w = d.t.split(' '); if (d.t.length > 24) { const m = Math.ceil(w.length / 2); fit(w.slice(0, m).join(' '), 338, 32, 420); fit(w.slice(m).join(' '), 374, 32, 380); fit(d.op, 416, 27, 300, 'italic'); } else { fit(d.t, 342, 34, 420); fit(d.op, 386, 28, 330, 'italic'); } c.fillStyle = '#0a0808'; c.beginPath(); c.arc(256, 256, 17, 0, 7); c.fill(); tag.tx.needsUpdate = true;
}
/* where the needle is, for so much of the side played */
const sweepOf = k => { const r = .117 - .062 * k, p = .165, L = .152; return Math.acos((L * L + p * p - r * r) / (2 * L * p)); };
export function step(dt) {
  if (!group) return; const go = on ? 1 : 0; turn += (go - turn) * (1 - Math.exp(-dt * (go ? 1.6 : 1.1))); spin -= turn * dt * 3.49; plate.rotation.y = spin;   /* 33 turns a minute */
  if (on && down && el?.duration) wantSwing = sweepOf(Math.min(1, el.currentTime / el.duration)); const q = 1 - Math.exp(-dt * 3.2); if (lift > .55 || Math.abs(wantSwing - swing) < .05) swing += (wantSwing - swing) * q; lift += (wantLift - lift) * (1 - Math.exp(-dt * 4.5)); arm.rotation.y = swing; arm.userData.bend.rotation.x = -.115 * lift + .006 * Math.sin(spin) * turn * (1 - lift);
}

/* ---------- playing ---------- */
let at = Math.min(DISCS.length - 1, store.get('disc', 0) | 0), on = false, down = false, el = null, job = 0, away = false, tell = () => {}, bad = ''; const kept = new Map();
export const now = () => ({ at, on, wait: on && !down, disc: DISCS[at], bad }); export const watch = f => { tell = f; };
const wait = s => new Promise(k => setTimeout(k, calm ? 0 : s * 1000));
/* one element for every record: it is opened by the touch itself, for a tablet lets no sound begin later than that */
function opened() { awake(); if (el) return; el = document.createElement('video'); el.playsInline = true; el.setAttribute('playsinline', ''); el.preload = 'auto'; el.src = 'a/still.mp4'; el.muted = false; el.play().catch(() => {}); el.onended = () => { if (!down) return; down = false; raise(); wait(3.4).then(() => on && play(at + 1)); }; el.onerror = () => {}; }
async function fetched(d) { if (kept.has(d.id)) return kept.get(d.id); const r = await fetch('/_blob/' + d.id); if (!r.ok) throw new Error('disc ' + r.status); const u = URL.createObjectURL(new Blob([await r.arrayBuffer()], { type: 'video/mp4' })); kept.set(d.id, u); if (kept.size > 3) { const [k, v] = kept.entries().next().value; if (v !== el?.src) { URL.revokeObjectURL(v); kept.delete(k); } } return u; }
function raise() { wantLift = 1; needle(0); if (!on || !down) wantSwing = 1.05; tell(); }
export async function play(i = at) {
  const n = (i + DISCS.length) % DISCS.length, fresh = n !== at || !down || !el?.duration; opened(); const me = ++job; bad = ''; on = true;
  if (!fresh) { wantLift = 0; tell(); await wait(.5); if (me === job && on) { needle(1); el.play().catch(() => {}); } return; }
  const lifted = down; down = false; el.pause(); if (lifted) raise(); at = n; store.set('disc', at, false); tell(); const d = DISCS[at]; if (lifted) await wait(.9); if (me !== job) return; draw(d);
  try { const u = await fetched(d).catch(() => '/_blob/' + d.id); if (me !== job) return; el.src = u; el.load(); await new Promise((ok, no) => { el.oncanplay = ok; el.onerror = () => no(new Error('disc')); setTimeout(() => no(new Error('slow')), 45000); }); if (me !== job) return; discLine(el); wantSwing = sweepOf(0); await wait(1.5); if (me !== job) return; wantLift = 0; await wait(.6); if (me !== job) return; needle(1); down = true; await el.play(); tell(); fetched(DISCS[(at + 1) % DISCS.length]).catch(() => {}); }
  catch (e) { if (me !== job) return; console.warn('disc:', e.message); on = down = false; bad = e.name === 'NotAllowedError' ? 'Chạm lại một lần nữa để đĩa bắt đầu quay.' : 'Chưa lấy được đĩa này. Kiểm tra mạng rồi thử lại.'; raise(); }
}
export function rest() { job++; on = false; el?.pause(); wantLift = 1; needle(0); if (!down) wantSwing = 1.05; tell(); }
export const toggle = () => on ? rest() : play(at);
/* the music belongs to this room: it waits while the reader is elsewhere */
onHall(room => { if (room !== 'fire') { if (on) { rest(); away = true; } } else if (away) { away = false; setTimeout(() => play(at), 900); } });
let hid = false; document.addEventListener('visibilitychange', () => { if (document.hidden) { if (on) { rest(); hid = true; } } else if (hid) { hid = false; play(at); } });

/* ---------- the card beside it ---------- */
const mmss = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
export function panel() {
  const l = $('#discl'); if (!l.childElementCount) DISCS.forEach((d, i) => { const b = document.createElement('button'), n = document.createElement('b'), s = document.createElement('small'), t = document.createElement('i'); n.textContent = d.t; s.textContent = `${d.by}, ${d.op}`; t.textContent = mmss(d.s); b.style.setProperty('--c', d.c); b.append(n, s, t); b.onclick = () => i === at && on ? rest() : play(i); l.append(b); });
  const show = () => { const s = now(); [...l.children].forEach((b, i) => { b.toggleAttribute('aria-current', i === s.at); b.classList.toggle('on', i === s.at && s.on); }); $('#discgo').textContent = s.on ? 'Nhấc kim' : 'Đặt kim'; $('#discs').textContent = s.bad || (s.on ? s.wait ? 'Đang đặt đĩa lên mâm' : `Đang phát: ${s.disc.by}` : 'Chạm một đĩa để nghe'); }; watch(show); show(); $('#discgo').onclick = toggle; $('#discn').onclick = () => play(at + 1);
}
