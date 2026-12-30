import * as THREE from './three.module.js';
import { grab, picture, bytes, store } from './base.js';

/* The room. Light is precomputed in two layers, fire and lamps, and stored in
   lightmaps (walls, wood, furniture) or per vertex (books, small objects).
   Nothing here casts a realtime light, so it stays smooth on a phone. */

export const U = {
  uFire: { value: 1 }, uLamp: { value: 1 }, uTime: { value: 0 }, uSpec: { value: 1.5 },
  uFireV: { value: new THREE.Vector3() }, uKeyV: { value: new THREE.Vector3() },
};
const touch = matchMedia('(pointer:coarse)').matches;
/* small phones, and any device where the last visit died while loading, get lighter pictures */
export const lite = Math.min(screen.width, screen.height) < 600 || store.get('boot', 0) > 0;
export const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}`;

/* Gold tooling: wherever the leather print is gold, make it behave like metal leaf. */
export function foil(s, k = .78) {
  s.fragmentShader = s.fragmentShader.replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
    float gm=smoothstep(.17,.42,diffuseColor.r-diffuseColor.b*.55); metalnessFactor=gm*${k.toFixed(2)}; roughnessFactor=mix(.50,.27,gm); diffuseColor.rgb*=mix(1.,1.25,gm);`);
}

/* Standard material whose diffuse light comes from the bake, with reflections
   from a render of the room, dimmed where the bake says it is dark. */
/* The light was traced with every shelf full. Where a shelf now has room to spare, its back and floor keep a little of the lamp
   instead of a black patch in the shape of books that are gone: three boxes, corner to corner, in the fireplace room */
const NOOK = [[-3.2, 1.2, -3.1], [-1, 2.25, -2.72], [1, 1.2, -3.1], [3.2, 2.25, -2.72], [2.92, 1.2, -2.31], [3.3, 2.25, 1.05]].map(a => new THREE.Vector3(...a));
export function bake(mat, kind, opt) {
  const own = { uRange: { value: new THREE.Vector2(...opt.range) }, uBoost: { value: 1 } };
  if (kind === 'L') { own.lmA = { value: opt.lmA }; own.lmB = { value: opt.lmB }; own.uNook = { value: opt.nook || NOOK }; }
  mat.userData.u = own;
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, own);
    const at = kind === 'L' ? 'attribute vec2 lmuv; varying vec2 vLm; varying vec3 vWp;' : 'attribute vec3 la; attribute vec3 lb; varying vec3 vA; varying vec3 vB;';
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + at)
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n' + (kind === 'L' ? 'vLm=lmuv; vWp=(modelMatrix*vec4(position,1.)).xyz;' : 'vA=la; vB=lb;'));
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform float uFire,uLamp,uSpec,uBoost,uTime; uniform vec2 uRange; uniform vec3 uFireV,uKeyV;
      ${kind === 'L' ? 'uniform sampler2D lmA,lmB; varying vec2 vLm; varying vec3 vWp; uniform vec3 uNook[6]; float nook(){ float k=0.; for(int i=0;i<3;i++){ vec3 a=smoothstep(uNook[i*2]-.02,uNook[i*2]+.02,vWp)*(1.-smoothstep(uNook[i*2+1]-.02,uNook[i*2+1]+.02,vWp)); k=max(k,a.x*a.y*a.z); } return k; }' : 'varying vec3 vA; varying vec3 vB;'}`)
      .replace('#include <lights_fragment_maps>', `
      ${kind === 'L' ? 'vec3 bA=texture2D(lmA,vLm).rgb; vec3 bB=texture2D(lmB,vLm).rgb;' : 'vec3 bA=vA; vec3 bB=vB;'}
      bA=bA*bA*uRange.x*uFire; bB=bB*bB*uRange.y*uLamp;
      ${kind === 'L' ? 'bB=max(bB,vec3(.060,.040,.026)*uLamp*nook());' : ''}
      vec3 dn=geometryNormal-nonPerturbedNormal;
      bA*=max(.25,1.+.9*dot(dn,normalize(uFireV+vViewPosition)));
      bB*=max(.25,1.+.7*dot(dn,uKeyV));
      vec3 bk=(bA+bB)*uBoost;
      irradiance+=bk*PI;
      radiance+=getIBLRadiance(geometryViewDir,geometryNormal,material.roughness)*clamp(dot(bk,vec3(.3,.55,.15))*uSpec+.04,0.,1.35);`);
  };
  mat.customProgramCacheKey = () => 'bake' + kind;
  return mat;
}

export async function loadRoom(scene, renderer, progress) {
  let done = 0, total = 1; const tick = () => progress(++done / total);
  const J = await grab('room.json');
  const bufP = bytes(['room.png']).then(b => (tick(), b));
  bufP.catch(() => {}); const cache = {}, wait = [bufP];
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const tex = (f, srgb, rep = true) => {
    if (cache[f]) return cache[f]; total++;
    const t = cache[f] = new THREE.Texture(); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; } else { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; }
    const role = /_(arm|rough|nor_gl)_1k|_n\.webp/.test(f);
    wait.push(picture(f, lite && !f.startsWith('lm/') ? (role ? 512 : 1024) : 0).then(i => { t.image = i; t.needsUpdate = true; tick(); }, e => { if (f.startsWith('lm/')) throw e; console.warn(e.message); const c = document.createElement('canvas'); c.width = c.height = 1; const x = c.getContext('2d'); x.fillStyle = f.includes('nor') || f.includes('_n.') ? '#8080ff' : role ? '#ffb400' : '#5a3a22'; x.fillRect(0, 0, 1, 1); t.image = c; t.needsUpdate = true; tick(); }));
    return t;
  };
  /* reflections */
  const envBuf = await bytes(['env.png']);
  const env = new THREE.DataTexture(new Uint16Array(envBuf), 512, 256, THREE.RGBAFormat, THREE.HalfFloatType);
  env.mapping = THREE.EquirectangularReflectionMapping; env.magFilter = env.minFilter = THREE.LinearFilter; env.needsUpdate = true;
  const pm = new THREE.PMREMGenerator(renderer), envMap = pm.fromEquirectangular(env).texture; pm.dispose(); env.dispose();

  const R = { heroes: [], pick: [], mats: {} };
  const lm = (o, g) => tex(`lm/${o}_${g}${touch && o === 'furn' ? '_s' : ''}.webp`, false, false);
  R.envMap = envMap; R.tex = tex;
  const material = (c, hero) => {
    const d = J.mats[c.m], key = c.m + '|' + (c.L !== undefined ? c.o : c.A !== undefined ? (hero ? c.o : 'v' + c.o) : 'x');
    if (R.mats[key]) return R.mats[key];
    let m;
    if (c.m === 'night') m = nightMat(tex('tex/out.webp', true, false));
    else if (c.m.endsWith('_canvas')) m = oil(tex(c.m.includes('02') ? 'tex/pa.webp' : 'tex/pb.webp', true));
    else if (c.m === 'brass_candleholders_flame') {
      m = new THREE.MeshBasicMaterial({ map: tex('tex/' + d.col, true), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, color: new THREE.Color(5, 3.4, 1.9) });
    } else if (c.m === 'shade') m = linen(1.36, 1.66);
    else if (c.m === 'Chandelier_02_bulb') m = lamp([6, 4, 2.2]);
    else {
      const p = { envMap, envMapIntensity: 1, metalness: d.metal, roughness: d.rough ?? 1 };
      if (d.col) p.map = tex('tex/' + d.col, true); else p.color = new THREE.Color(...d.c);
      if (d.nor) p.normalMap = tex('tex/' + d.nor, false);
      if (d.arm) { p.roughnessMap = tex('tex/' + d.arm, false); if (d.metal) p.metalnessMap = p.roughnessMap; }
      if (c.m === 'velvet') p.side = THREE.DoubleSide;
      if (c.m.endsWith('_glass')) { p.transparent = true; p.opacity = .12; p.depthWrite = false; p.roughness = .05; delete p.roughnessMap; }
      if (c.m === 'ember' || c.m === 'log') { p.envMapIntensity = 0; p.roughness = 1; delete p.roughnessMap; }
      m = new THREE.MeshStandardMaterial(p);
      bake(m, c.L !== undefined ? 'L' : 'V', c.L !== undefined ? { range: J.lm[c.o], lmA: lm(c.o, 'A'), lmB: lm(c.o, 'B') } : { range: c.r || [1, 1] });
      const base = m.onBeforeCompile;
      /* coals and logs: charred crust, glowing only in the cracks; written straight to the output so they stay deep red */
      const glow = (body) => s => { base(s); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + NOISE).replace('#include <opaque_fragment>', body + '\n#include <opaque_fragment>'); };
      if (c.m === 'ember') m.onBeforeCompile = glow('vec2 eq=vViewPosition.xy; float e1=fbm(eq*34.), e2=fbm(eq*88.+7.); float ck=1.-smoothstep(.0,.05,abs(e1-.5)); float br=.65+.35*sin(uTime*1.3+e1*14.+eq.x*9.); outgoingLight=vec3(.006,.004,.003)*(.3+e2)+(vec3(1.5,.24,.010)*ck+vec3(.05,.003,.0)*e2)*br*uFire;');
      if (c.m === 'log') m.onBeforeCompile = glow('float l1=fbm(vMapUv*vec2(7.,30.)), l2=fbm(vMapUv*vec2(21.,60.)+3.); float ck=1.-smoothstep(.0,.05,abs(l1-.52)); float hot=smoothstep(.42,.72,fbm(vMapUv*vec2(3.,5.)+uTime*.02)); outgoingLight=min(outgoingLight*.06,vec3(.16,.09,.05))*(.35+l2)+vec3(1.7,.20,.010)*ck*hot*(.65+.35*sin(uTime*1.6+l2*20.))*uFire;');
      if (c.m === 'covers' || c.m === 'spines') { m.onBeforeCompile = s => { base(s); foil(s); }; m.customProgramCacheKey = () => 'bakefoil'; }
      if (c.m === 'ember' || c.m === 'log') m.customProgramCacheKey = () => 'bake' + c.m;
      if (c.m === 'Chandelier_02') { m.onBeforeCompile = s => { base(s); s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'float sh=smoothstep(.30,.55,diffuseColor.b)*smoothstep(.5,.75,diffuseColor.r); totalEmissiveRadiance+=vec3(1.5,.80,.34)*sh*uLamp;'); }; m.customProgramCacheKey = () => 'bakech'; }
    }
    return R.mats[key] = m;
  };
  const make = [];
  for (const c of J.chunks) if (c.m !== 'brass_candleholders_flame') make.push([c, material(c, c.o.startsWith('hero'))]);
  const buf = await bufP;
  for (const [c, m] of make) {
    if (c.m === 'brass_candleholders_flame') continue;
    if (c.m === 'night') { const o = new THREE.Mesh(new THREE.PlaneGeometry(16, 9), m); o.position.set(-3.9, 2, -.5); o.rotation.y = Math.PI / 2; scene.add(o); continue; }
    const g = new THREE.BufferGeometry(), A = (k, T, n, it, norm) => new THREE.BufferAttribute(new T(buf, c[k], c.n * n), it, norm);
    g.setAttribute('position', A('P', Uint16Array, 4, 4, true)); g.setAttribute('normal', A('N', Int8Array, 4, 4, true)); g.setAttribute('uv', A('U', Float32Array, 2, 2));
    if (c.L !== undefined) g.setAttribute('lmuv', A('L', Uint16Array, 2, 2, true));
    if (c.A !== undefined) { g.setAttribute('la', A('A', Uint8Array, 4, 4, true)); g.setAttribute('lb', A('B', Uint8Array, 4, 4, true)); }
    g.setIndex(new THREE.BufferAttribute(new (c.s ? Uint32Array : Uint16Array)(buf, c.I, c.i), 1));
    const o = new THREE.Mesh(g, m); o.name = c.o + ':' + c.m; o.scale.setScalar(c.sc); o.position.set(...c.lo);
    if (c.o.startsWith('hero')) {
      const i = +c.o.slice(4); let h = R.heroes[i];
      if (!h) { h = R.heroes[i] = new THREE.Group(); h.position.set(...c.at); h.userData = { i, home: h.position.clone(), mats: [] }; scene.add(h); }
      o.userData.hero = i; h.userData.mats.push(m); h.add(o);
    } else { scene.add(o); if (m.transparent) o.renderOrder = 2; else { o.updateMatrixWorld(); o.matrixAutoUpdate = false; } }
  }
  await Promise.all(wait);
  scene.add(fire(), embers(), glows(), dust(), sconce(envMap), candles());
  return R;
}

/* Windows: a real snowbound wood by moonlight, infinitely far, so it slides behind the panes as you move. */
function nightMat(map) {
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: map }, uTime: U.uTime, uLamp: U.uLamp },
    vertexShader: 'varying vec3 vW; void main(){vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: NOISE + `uniform sampler2D map; uniform float uTime,uLamp; varying vec3 vW;
    float flakes(vec2 p,float s,float v,float sz){ p*=s; p.x+=sin(uTime*.23+floor(p.x)*1.7)*.25+uTime*.05*s*.1; float col=floor(p.x); p.y+=uTime*v*(.8+.4*h21(vec2(col,3.)))+h21(vec2(col,9.))*20.; vec2 i=vec2(col,floor(p.y)),f=vec2(fract(p.x),fract(p.y))-.5; float r=h21(i); vec2 o=vec2(r-.5,fract(r*17.3)-.5)*.62; float d=length(f-o),q=sz*(.35+.65*fract(r*7.1)); return smoothstep(q,q*.15,d)*step(.52,r)*(.35+.65*fract(r*31.)); }
    void main(){ vec3 d=normalize(vW-cameraPosition); float az=atan(d.z,-d.x), el=asin(clamp(d.y,-1.,1.));
      vec2 u=vec2(.43-az/3.523,1.-(.5-el/3.14159-.161)/.532); vec3 c=texture2D(map,clamp(u,.002,.998)).rgb; vec2 p=vec2(-az,el);
      c=mix(c,vec3(.060,.095,.19),.18+.12*smoothstep(.25,-.1,el));
      float s=flakes(p,16.,.55,.075)*.75+flakes(p+3.1,30.,.62,.085)*.55+flakes(p+7.7,58.,.7,.11)*.32;
      gl_FragColor=vec4(c*1.15+vec3(.42,.55,.82)*s*.55,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
}
/* Oil on canvas: lit by the lamps, warmed from below by the fire, with a little varnish. */
function oil(map) {
  return new THREE.ShaderMaterial({ uniforms: { map: { value: map }, uFire: U.uFire, uLamp: U.uLamp }, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv; varying vec3 vW; void main(){vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: NOISE + `uniform sampler2D map; uniform float uFire,uLamp; varying vec2 vUv; varying vec3 vW;
    void main(){ vec3 c=texture2D(map,vUv).rgb; float weave=.965+.07*vn(vUv*vec2(420.,540.)); vec2 e=min(vUv,1.-vUv); float ao=smoothstep(-.02,.075,min(e.x,e.y)*1.);
      vec3 l=uLamp*vec3(1.,.80,.58)*(.62+.55*smoothstep(.0,1.,vUv.y))+uFire*vec3(1.,.46,.18)*.16; vec3 V=normalize(cameraPosition-vW);
      float sh=pow(max(0.,1.-length(vec2(V.x*.6,V.y+.32))),7.)*.05*uLamp; gl_FragColor=vec4(c*weave*l*(.35+.65*ao)+sh*vec3(1.,.8,.55),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
}

/* Things that glow follow the lamps, so the room can wake up gradually. */
function lamp(c) { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(...c), side: THREE.DoubleSide }); m.onBeforeCompile = s => { s.uniforms.uLamp = U.uLamp; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uLamp;').replace('#include <opaque_fragment>', 'outgoingLight*=.02+.98*uLamp;\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'lamp'; return m; }

/* six candle flames, each leaning and breathing on its own */
function candles() {
  const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
  const at = []; for (const s of [-.62, .62]) for (const [d, y] of [[-.0665, 1.357], [0, 1.367], [.0665, 1.356]]) at.push(s + d, y, -2.43); g.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(at), 3)); g.instanceCount = 6;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: U.uTime, uLamp: U.uLamp },
    vertexShader: `attribute vec3 at; uniform float uTime; varying vec2 vUv; varying float r; void main(){ vUv=uv; r=at.x*37.; vec3 d=cameraPosition-at; d.y=0.; d=normalize(d); vec3 x=normalize(cross(vec3(0,1,0),d)); float h=uv.y, sw=(sin(uTime*2.1+r)+.6*sin(uTime*5.3+r*2.))*.0022*h*h; float br=1.+.05*sin(uTime*3.7+r)+.03*sin(uTime*9.1+r*3.);
      vec3 p=at+x*(position.x*.026+sw)+vec3(0,uv.y*.048*br,0); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: `uniform float uLamp; varying vec2 vUv; void main(){ vec2 p=vec2((vUv.x-.5)*2.,vUv.y); float w=.52*sqrt(clamp(p.y*3.2,0.,1.))*pow(clamp(1.-p.y,0.,1.),.62); float e=1.-smoothstep(w*.35,w+.03,abs(p.x)); e*=smoothstep(0.,.05,p.y);
      vec3 c=mix(vec3(1.,.42,.08),vec3(1.,.86,.52),smoothstep(.25,.9,e)); c=mix(c,vec3(.12,.22,.75),smoothstep(.20,.03,p.y)*.7); float core=1.-.45*exp(-pow((p.y-.16)*9.,2.))*exp(-p.x*p.x*60.);
      gl_FragColor=vec4(c*e*core*4.2*uLamp,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 4; return o;
}
/* a linen shade: brightest at the bulb, warmer at the rims, faint pleats */
function linen(y0, y1) {
  return new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uLamp: U.uLamp, y0: { value: y0 }, y1: { value: y1 } },
    vertexShader: 'varying vec3 vW,vN; varying vec2 vUv; void main(){vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: NOISE + `uniform float uLamp,y0,y1; varying vec3 vW,vN; varying vec2 vUv;
    void main(){ float h=clamp((vW.y-y0)/(y1-y0),0.,1.); vec3 V=normalize(cameraPosition-vW); float f=abs(dot(normalize(vN),V));
      float hot=exp(-pow((h-.42)*2.1,2.))*(.35+.65*f*f); float a=atan(vN.z,vN.x); float pleat=.90+.10*sin(a*64.); float weave=.95+.10*vn(vec2(a*70.,h*90.));
      float rim=smoothstep(.0,.03,h)*smoothstep(1.,.97,h); vec3 c=mix(vec3(.80,.36,.10),vec3(1.45,.86,.36),hot)*(.45+.80*hot)*pleat*weave*mix(.34,1.,rim);
      gl_FragColor=vec4(c*(.03+.97*uLamp),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
}
/* double wall light between the windows */
function sconce(envMap) {
  const g = new THREE.Group(), br = new THREE.MeshStandardMaterial({ color: 0xffcc66, metalness: 1, roughness: .30, envMap, envMapIntensity: 1.1 }), v = (a) => a.map(([r, y]) => new THREE.Vector2(r, y));
  const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
  const X = -3.165, Y = 1.62, Z = .15; const plate = add(new THREE.SphereGeometry(1, 32, 16), br, X, Y, Z); plate.scale.set(.016, .115, .058); add(new THREE.SphereGeometry(.022, 20, 12), br, X + .03, Y - .02, Z);
  const sh = linen(1.70, 1.86);
  for (const s of [-1, 1]) {
    const c = new THREE.CatmullRomCurve3([V3(X + .02, Y - .02, Z), V3(X + .10, Y - .07, Z + s * .03), V3(X + .18, Y - .055, Z + s * .09), V3(X + .195, Y + .02, Z + s * .11)]); add(new THREE.TubeGeometry(c, 24, .0065, 8), br, 0, 0, 0);
    add(new THREE.LatheGeometry(v([[0, 0], [.012, .002], [.03, .012], [.033, .016], [.012, .02], [.0105, .10], [0, .10]]), 24), br, X + .195, Y + .015, Z + s * .11);
    add(new THREE.LatheGeometry(v([[.092, 0], [.058, .16]]), 40), sh, X + .195, 1.70, Z + s * .11);
  }
  return g;
}

function fire() {
  const g = new THREE.Group();
  const mk = (x, y, z, w, h, seed, gain) => {
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: U.uTime, uFire: U.uFire, s: { value: seed }, k: { value: gain } },
      vertexShader: `varying vec2 vUv; void main(){vUv=uv; vec4 c=modelMatrix*vec4(0,0,0,1); vec3 d=cameraPosition-c.xyz; d.y=0.; d=normalize(d); vec3 r=normalize(cross(vec3(0,1,0),d));
        vec3 p=c.xyz+r*position.x*${w.toFixed(2)}+vec3(0,1,0)*(position.y+.5)*${h.toFixed(2)}; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: NOISE + `uniform float uTime,uFire,s,k; varying vec2 vUv;
        void main(){ vec2 p=vUv; float t=uTime*1.05+s*13.; p.x-=.5;
          float lick=fbm(vec2(p.x*3.+s*7.,p.y*1.7-t*1.25)); p.x+=(lick-.47)*(.10+.62*p.y);
          float n=fbm(vec2(p.x*5.5+s*3.,p.y*2.6-t*1.9)), n2=fbm(vec2(p.x*11.-s,p.y*4.6-t*3.));
          float top=.50+.40*fbm(vec2(p.x*4.+s*5.,t*.55));
          float body=1.-smoothstep(0.,.46*(1.-pow(p.y,1.35)*.72),abs(p.x));
          float f=body*(1.05+n*.9-n2*.35)-p.y/top*(.62+.5*n);
          f=clamp(f*1.5,0.,1.)*smoothstep(0.,.07,vUv.y)*smoothstep(1.,.8,vUv.y);
          vec3 c=mix(vec3(1.,.13,.012),vec3(1.,.46,.07),smoothstep(.05,.6,f)); c=mix(c,vec3(1.,.83,.42),smoothstep(.55,1.,f));
          gl_FragColor=vec4(c*f*f*k*uFire,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m); q.position.set(x, y, z); q.frustumCulled = false; q.renderOrder = 3; g.add(q);
  };
  mk(0, .10, -2.80, .78, .62, 1.3, 1.25); mk(-.14, .09, -2.70, .46, .46, 2.9, 1.1); mk(.16, .08, -2.66, .44, .40, 4.7, 1.0);
  return g;
}

export const sparks = { burst: 0 };
function embers() {
  const N = 46, p = new Float32Array(N * 3), a = new Float32Array(N); for (let i = 0; i < N; i++) { p[i * 3] = Math.random(); p[i * 3 + 1] = Math.random(); p[i * 3 + 2] = Math.random(); a[i] = i / N; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('a', new THREE.BufferAttribute(a, 1));
  sparks.u = { value: 0 };
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: U.uTime, b: sparks.u, px: { value: innerHeight * Math.min(devicePixelRatio, 2) } },
    vertexShader: `uniform float uTime,b,px; attribute float a; varying float v; void main(){ float l=fract(uTime*(.22+.3*position.x)+position.y*7.); vec3 p=vec3((position.x-.5)*.5,.16+l*.75,-2.72+(position.z-.5)*.2);
      p.x+=sin(uTime*2.+a*40.)*.05*l; v=(1.-l)*step(a,.22+b); vec4 q=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*q; gl_PointSize=max(1.5,px*.006*(1.-.6*l)/-q.z); }`,
    fragmentShader: `varying float v; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(1.,.42,.09)*smoothstep(.5,.0,d)*v*2.4,1.); }` });
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 4; return o;
}

function glows() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), r = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (let i = 0; i <= 10; i++) { const t = i / 10; r.addColorStop(t, `rgba(255,255,255,${Math.pow(1 - t, 2.6)})`); } x.fillStyle = r; x.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c), g = new THREE.Group();
  U.glows = []; const S = (x, y, z, s, col, k, fireLit = false) => { const m = new THREE.SpriteMaterial({ map: t, color: new THREE.Color(...col).multiplyScalar(k), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }); const o = new THREE.Sprite(m); o.position.set(x, y, z); o.scale.setScalar(s); o.renderOrder = 5; g.add(o); m.userData.c = new THREE.Color(...col); U.glows.push([m, k, fireLit]); return m; };
  S(0, .42, -2.45, 2.3, [1, .36, .09], .20, true);
  for (let k = 0; k < 6; k++) { const a = Math.PI / 3 * k + .349; S(Math.cos(a) * .27, 2.62, -.35 - Math.sin(a) * .27, .62, [1, .62, .3], .17); }
  for (const z of [.04, .26]) S(-3.12, 1.78, z, .9, [1, .58, .26], .17);
  S(-2.0, 1.62, -1.95, 1.3, [1, .58, .26], .30);
  for (const s of [-1, 1]) S(.62 * s, 1.41, -2.38, .40, [1, .56, .2], .26);
  return g;
}

function dust() {
  const N = 90, p = new Float32Array(N * 3); for (let i = 0; i < N * 3; i++) p[i] = Math.random();
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: U.uTime, px: { value: innerHeight * Math.min(devicePixelRatio, 2) } },
    vertexShader: `uniform float uTime,px; varying float v; void main(){ vec3 p=position; float t=uTime*.012; p=vec3(fract(p.x+t*(p.y-.5)+.02*sin(uTime*.2+p.z*9.)),fract(p.y+t*(.3+p.x)),p.z); vec3 w=vec3(mix(-2.6,2.6,p.x),mix(.4,2.5,p.y),mix(-2.2,1.4,p.z));
      v=smoothstep(0.,.1,p.y)*smoothstep(1.,.9,p.y)*(.5+.5*sin(uTime*.7+position.x*50.)); vec4 q=viewMatrix*vec4(w,1.); gl_Position=projectionMatrix*q; gl_PointSize=max(1.,px*.0028/-q.z);}`,
    fragmentShader: `varying float v; void main(){ gl_FragColor=vec4(vec3(1.,.72,.42)*smoothstep(.5,.1,length(gl_PointCoord-.5))*v*.22,1.);}` });
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 6; return o;
}

