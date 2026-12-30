import * as THREE from './three.module.js';
import { grab } from './base.js';
import { U } from './room.js';
import { KIND, stageOf } from './place.js';
/* The pot by the fire holds the same plant that the book has in the glass house, as tall as the pages read,
   drawn a second time in lamplight: eight ages on one sheet, each passing into the next. */
const DIR = 'r/pots/fire/', cell = k => [(k % 4) / 4, k < 4 ? .5 : 0], GROW = [.24, .24, .36, .49, .62, .76, .90, 1];
export async function makePlant() {
  const size = await grab(DIR + 'size.json'), quad = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), u = { map: { value: null }, size: { value: new THREE.Vector2(1, 1) }, fa: { value: new THREE.Vector2() }, fb: { value: new THREE.Vector2() }, up: { value: new THREE.Vector2(1, 1) }, mixk: { value: 0 }, low: { value: .03 }, t: U.uTime, fire: U.uFire, lamp: U.uLamp };
  const m = new THREE.Mesh(quad, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, uniforms: u,
    vertexShader: `uniform vec2 size; uniform float t,low; varying vec2 v; void main(){ vec3 o=(modelMatrix*vec4(0.,0.,0.,1.)).xyz; vec2 f=normalize(cameraPosition.xz-o.xz); vec3 r=vec3(f.y,0.,-f.x); v=uv; float s=position.y; vec3 p=o+r*(position.x*size.x+s*s*.012*sin(t*.9))+vec3(0.,(position.y-low)*size.y,0.); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: `uniform sampler2D map; uniform vec2 fa,fb,up; uniform float mixk,low,fire,lamp; varying vec2 v; vec4 pick(vec2 f,float s){ vec2 q=vec2(.5+(v.x-.5)/s,low+(v.y-low)/s); if(q.x<.004||q.x>.996||q.y<.004||q.y>.996) return vec4(0.); return texture2D(map,f+q*vec2(.25,.5)); } void main(){ vec4 c=mix(pick(fa,up.x),pick(fb,up.y),mixk); if(c.a<.01) discard; c.rgb/=c.a; c.rgb*=.12+.58*lamp+.30*fire; gl_FragColor=c; }` }));
  m.frustumCulled = false; m.renderOrder = 2; m.visible = false; const grow = { value: 0 }; m.userData.grow = grow; let want = null;
  m.onBeforeRender = () => { const k = stageOf(grow.value), a = Math.min(7, Math.floor(k)), b = Math.min(7, a + 1), f = k - a, r = a < 1 || a > 6 ? 1 : GROW[b] / GROW[a], e = a < 1 ? .5 : .82, s = 1 + (r - 1) * f; u.fa.value.set(...cell(a)); u.fb.value.set(...cell(b)); u.up.value.set(s, s / r); const x = Math.max(0, Math.min(1, (f - e) / (1 - e))); u.mixk.value = x * x * (3 - 2 * x); };
  m.userData.set = async n => { const kind = KIND[(n * 7 + 3) % KIND.length]; if (want === kind) return; want = kind; try { const t = await new THREE.TextureLoader().loadAsync(`${DIR}${kind}.webp`); if (want !== kind) return t.dispose(); t.colorSpace = THREE.NoColorSpace; t.premultiplyAlpha = true; t.anisotropy = 4; const [w, h, tall, low] = size[kind], s = Math.min(.78, .64 / tall); u.low.value = low; u.map.value?.dispose(); u.map.value = t; u.size.value.set(w * s, h * s); m.visible = true; } catch { want = null; } };
  /* dark earth in the pot */
  const earth = new THREE.Mesh(new THREE.CircleGeometry(.086, 40).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ toneMapped: false, uniforms: { fire: U.uFire, lamp: U.uLamp }, vertexShader: 'varying vec2 v; void main(){ v=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform float fire,lamp; varying vec2 v; float h(vec2 p){ return fract(sin(dot(floor(p),vec2(12.99,78.23)))*43758.5); } void main(){ float n=.6*h(v*420.)+.4*h(v*900.+7.); gl_FragColor=vec4(vec3(.17,.095,.055)*(.55+.75*n)*(.25+.5*lamp+.25*fire)*(1.-.45*smoothstep(.05,.086,length(v))),1.); }' })); earth.position.y = .002; m.add(earth);
  return m;
}
