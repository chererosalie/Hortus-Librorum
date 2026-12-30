import { makePlant } from './plant.js';
import * as THREE from './three.module.js';
import { U, V3, loadRoom, sparks, lite } from './room.js';
import { makeBook } from './book3d.js';
import * as full from './full.js';
import { $, $$, calm, clamp, ease, soft, hint, store, connect, picture } from './base.js';
import { startSound, rustle, bell, thud, crackle, hallOf, footstep, plop, creak, sip, pour, shower, strike, scratch } from './sound.js';
import * as place from './place.js';
import * as reader from './reader.js';
import * as margin from './margin.js';
import { openCatalogue, shutCatalogue } from './catalogue.js';
import { groups, byNo, readable, own, loadList, loadBook, tongues, pictured } from './library.js';
import { wire, openOwn, heavies } from './own.js';
import * as notes from './notes.js';
import * as pick from './pick.js';
import * as journal from './journal.js';
import * as dict from './dict.js';
import * as lex from './lexicon.js';
import * as sh from './shelves.js';
import * as find from './find.js';
import { settle } from './tao.js';
import { bring, drivable, why, page, scanned, heavy } from './drive.js';
import { makeGate } from './gate.js';
import * as lay from './lay.js';
import { next } from './words.js';
import * as music from './music.js';
import * as hour from './hour.js';
import * as estate from './estate.js';
import * as again from './again.js';
import * as ban from './ban.js';
import * as sit from './sit.js';
import * as bloom from './bloom.js';

const still = location.hash === '#still';                 /* test mode: frames are drawn by hand */
/* which room's bookcases the reader is standing at, when not the fireplace room's own */
let aisle = null; const noAt = s => s?.n;

/* ---------- scene and camera ---------- */
const canvas = $('#gl'), scene = new THREE.Scene(), over = new THREE.Scene(), cam = new THREE.PerspectiveCamera(55, 1, .04, 30); let renderer, R, tree, bk, entered = false;
const ST = {
  seat:   { p: V3(.35, 1.42, 2.62), t: V3(.02, 1.22, -2.6), f: [54, 66], yaw: 1.05, pit: .32 },
  shelf:  { p: V3(1.33, 1.47, -1.36), t: V3(1.33, 1.385, -2.75), f: [44, 50], yaw: .30, pit: .35, ex: 1.45, slide: 1 },
  plant:  { p: V3(.36, 1.42, 1.86), t: V3(.76, .84, .50), f: [46, 54], yaw: .5, pit: .25 },
  music:  { p: V3(1.20, 1.36, -.72), t: V3(1.90, .83, -2.12), f: [46, 60], yaw: .5, pit: .3, ex: 1.75 },
  window: { p: V3(-1.05, 1.5, .55), t: V3(-3.2, 1.62, 1.05), f: [56, 66], yaw: .8, pit: .3, ex: 1.25 },
};
const view = { p: ST.seat.p.clone(), t: ST.seat.t.clone(), f: 60, from: null, k: 1, dur: 1, at: 'seat', yaw: 0, pit: 0, ty: 0, tp: 0 };
const light = { lamp: 0, dim: 1, exp: .5 }, HEART = V3(.1, 1.52, .9), tmp = V3(0, 0, 0), Y = V3(0, 1, 0);
const aspect = () => innerWidth / innerHeight, fovOf = s => { const a = aspect(); return a > 1.2 ? s.f[0] : a < .75 ? s.f[1] : (s.f[0] + s.f[1]) / 2; };
export function go(name, dur = 2.4) {
  if (name === 'music') { const tall = aspect() < 1; ST.music.p.set(...tall ? [1.12, 1.52, -.10] : [1.20, 1.36, -.72]); ST.music.t.set(...tall ? [1.68, .22, -2.10] : [1.90, .83, -2.12]); }
  view.from = { p: view.p.clone(), t: view.t.clone(), f: view.f }; view.mid = view.p.clone().lerp(ST[name].p, .5).lerp(HEART, .32); view.k = 0; view.dur = calm ? .01 : dur; view.at = name; view.ty = view.tp = 0;
  row(); card('#plant', name === 'plant'); card('#disc', name === 'music'); if (name === 'music') music.panel(); $('#rack').hidden = name !== 'shelf';
  if (name !== 'shelf') hint(''); else { if (!sh.at.set || !aisle && sh.at.on !== 'fire') sh.stand('fire', 2); ST.shelf.ex = aisle ? 1.75 : 1.8; sh.eye(ST.shelf.p, ST.shelf.t, 0, fovOf(ST.shelf)); rackTitle(); }
  if (name === 'plant') plantInfo(); else if (tree) { $('#peek').value = 0; grow.to = reader.progress(); } if (name === 'shelf' && !held) store.get('rackhint', 0) < 2 && (hint('Kéo để đi dọc kệ, chạm vào một cuốn để lấy xuống'), store.set('rackhint', store.get('rackhint', 0) + 1, false));
}
const SPOTS = [['seat', 'Ghế bên lò sưởi'], ['plant', 'Chậu cây của sách'], ['music', 'Máy hát đĩa than'], ['window', 'Bên cửa sổ']];
/* the same three things to do in every room; at the shelves, the way back */
function row() { const p = placed(), at = !!aisle || !p && view.at === 'shelf', id = p ? place.here()?.room : 'fire'; $('#outb').hidden = !at; $('#gospot').hidden = $('#goshelf').hidden = at; $('#goshelf').textContent = sh.ROOM[id] ? 'Kệ sách' : 'Tìm sách'; if (at) $('#seats').hidden = true; }
function card(s, on) { const e = $(s); clearTimeout(e._t); if (on) { e.hidden = false; void e.offsetWidth; e.classList.add('in'); } else { e.classList.remove('in'); e._t = setTimeout(() => e.hidden = true, 420); } }
let pr = Math.min(devicePixelRatio || 1, 2);
function size() { if (!renderer) return; renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight, false); cam.aspect = aspect(); if (view.k >= 1) view.f = fovOf(ST[view.at]); }
let rz; addEventListener('resize', () => { size(); clearTimeout(rz); rz = setTimeout(() => $('#reader').hidden || reader.layout(), 120); });
const tweens = []; const tween = (dur, fn, e = ease) => new Promise(ok => tweens.push({ t: 0, dur: calm ? .01 : dur, fn, e, ok }));

const grow = { v: 0, to: 0 }; let time = 0;
function step(dt) {
  gate?.step(dt); time += dt; U.uTime.value = time;
  for (let i = tweens.length; i--;) { const w = tweens[i]; w.t = Math.min(1, w.t + dt / w.dur); w.fn(w.e(w.t)); if (w.t >= 1) { tweens.splice(i, 1); w.ok(); } }
  ban.step(dt); if (placed()) { place.step(dt, pv, aspect() > 1.2 ? 56 : aspect() < .75 ? 70 : 62); const q = 1 - Math.exp(-dt * 6); pv.yaw += (pv.ty - pv.yaw) * q; pv.pit += (pv.tp - pv.pit) * q; pv.lx += ((calm ? 0 : mx) - pv.lx) * q * .4; pv.ly += ((calm ? 0 : my) - pv.ly) * q * .4; spots(); return; }
  const fl = (.93 + .09 * Math.sin(time * 7.3) * Math.sin(time * 3.1) + .06 * Math.sin(time * 13.7 + 1.3) * Math.sin(time * 1.7) + .04 * Math.sin(time * 23.1)) * (1 + sparks.burst * .35) * light.dim;
  U.uFire.value += (fl - U.uFire.value) * Math.min(1, dt * 14); U.uLamp.value = light.lamp * light.dim; if (renderer) { light.ex = (light.ex || 1) + ((ST[view.at].ex || 1) - (light.ex || 1)) * Math.min(1, dt * 1.1); renderer.toneMappingExposure = light.exp * light.ex; }
  sparks.burst = Math.max(0, sparks.burst - dt * .45); if (sparks.u) sparks.u.value = sparks.burst; U.glows?.forEach(([m, k, g]) => m.color.copy(m.userData.c).multiplyScalar(k * (g ? U.uFire.value : U.uLamp.value)));
  { const g = 1 - Math.pow(1 - clamp(grow.v, 0, 1), 1.6); ST.plant.p.set(.52 - .16 * g, 1.16 + .28 * g, 1.16 + .74 * g); ST.plant.t.set(.775 - .015 * g, .80 + .05 * g, .50); if (view.at === 'plant' && view.k >= 1) { view.p.copy(ST.plant.p); view.t.copy(ST.plant.t); } }
  if (view.at === 'shelf') { sh.eye(ST.shelf.p, ST.shelf.t, held === null ? dt : 0, fovOf(ST.shelf)); if (view.k >= 1) { view.p.copy(ST.shelf.p); view.t.copy(ST.shelf.t); view.f = fovOf(ST.shelf); } if (!busy && view.k > .6 && held === null && (sharp -= dt) < 0) sharp = sh.sharpen(lite ? 1024 : 2048) ? .06 : .4; }
  const s = ST[view.at];
  if (view.k < 1) { view.k = Math.min(1, view.k + dt / view.dur); const e = ease(view.k), a = view.from; view.p.copy(a.p).multiplyScalar((1 - e) * (1 - e)).addScaledVector(view.mid, 2 * e * (1 - e)).addScaledVector(s.p, e * e); view.t.lerpVectors(a.t, s.t, soft(view.k) * .35 + e * .65); view.f = a.f + (fovOf(s) - a.f) * e + Math.sin(e * Math.PI) * 2.5; }
  const q = 1 - Math.exp(-dt * 6); view.yaw += (view.ty - view.yaw) * q; view.pit += (view.tp - view.pit) * q;
  cam.position.copy(view.p); if (!calm) { cam.position.y += Math.sin(time * .9) * .0035; cam.position.x += Math.sin(time * .47) * .003; }
  tmp.copy(view.t); cam.up.set(0, 1, 0); cam.lookAt(tmp); cam.rotateOnWorldAxis(Y, view.yaw); cam.rotateX(view.pit); cam.fov = view.f; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  U.uFireV.value.set(0, .45, -2.55).applyMatrix4(cam.matrixWorldInverse); U.uKeyV.value.set(-.1, .9, .35).transformDirection(cam.matrixWorldInverse);
  if (tree) { const d = grow.to - grow.v; grow.v += clamp(d, -dt * .3, dt * .10 + Math.abs(d) * dt * .7); if (Math.abs(d) < .0006) grow.v = grow.to; tree.userData.grow.value = grow.v; }
  music.step(dt); if (bk && bk.group.visible) carry();
}
/* at the shelves whatever stands between the reader and the books is looked through; the book in hand is drawn after */
let sharp = 0; const carried = () => { const p = bk && hand.k > .015 && view.at === 'shelf' ? over : aisle ? sh.at.set.scene : scene; if (bk && bk.group.parent !== p) p.add(bk.group); return p === over; };
let gate = null;
function draw() {
  if (gate) {
    const o = gate.G.open > .002, d = o && gate.door(); if (!o) return gate.draw(renderer, false);
    if (d) { /* the room slides to its true place while the doorway grows past the window, so that nothing jumps when the gate is gone */ const k = 1 - ease(clamp((gate.G.walk - .5) / .36, 0, 1)); cam.zoom = Math.min(1, Math.max(d[2], d[3]) * 1.22); cam.setViewOffset(innerWidth, innerHeight, (.5 - d[0]) * innerWidth * k, (.5 - d[1]) * innerHeight * k, innerWidth, innerHeight); } else { cam.zoom = 1; cam.clearViewOffset(); }
    cam.updateProjectionMatrix(); if (placed()) { place.through(d); place.draw(renderer); } else renderer.render(scene, cam); if (d) gate.draw(renderer, true); return;
  }
  if (ban.on()) { if (ban.now().snap) { drawRoom(); ban.snap(renderer); } return ban.draw(renderer); } drawRoom();
}
function drawRoom() {
  if (placed()) return place.draw(renderer); const S = aisle ? sh.at.set.scene : scene, top = carried(), close = view.at === 'shelf' && view.k > .55 && !aisle; cam.near = close ? Math.max(.04, sh.at.d - .42) : .04; cam.updateProjectionMatrix(); renderer.render(S, cam);
  if (top && bk.group.visible) { cam.near = .04; cam.updateProjectionMatrix(); renderer.autoClear = false; renderer.clearDepth(); renderer.render(over, cam); renderer.autoClear = true; }
}
let last = 0, acc = 0, slow = .016, n = 0;
function loop(now) {
  requestAnimationFrame(loop); if (document.hidden) { last = now; return; } const dt = Math.min(.1, (now - last) / 1000); last = now; acc += dt; reader.tick(dt);
  const quiet = !$('#reader').hidden && view.k >= 1 && !bk.group.visible; if (quiet && acc < 1 / 24) return; step(acc); draw();
  if (!quiet && entered) { slow = slow * .95 + acc * .05; if (++n > 80 && slow > 1 / 40 && pr > .85) { pr *= .84; size(); n = 0; slow = .016; } } acc = 0;
}

/* ---------- looking and picking ---------- */
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(); let drag = null, mx = 0, my = 0, pinch = null; $('#door').addEventListener('pointermove', e => { if (gate) { gate.G.tx = e.clientX / innerWidth * 2 - 1; gate.G.ty = 1 - e.clientY / innerHeight * 2; } }); const fingers = new Map(), apart = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
const ZONES = [['plant', V3(.77, 1.05, .50), V3(.42, .62, .42)], ['fire', V3(0, .42, -2.7), V3(1.0, .82, .5)], ['music', V3(1.66, .62, -2.06), V3(.54, 1.12, .54)], ['window', V3(-3.2, 1.7, 1.4), V3(.4, 1.9, 1.3)], ['window', V3(-3.2, 1.7, -1.1), V3(.4, 1.9, 1.3)], ['shelf', V3(2.05, 1.6, -2.72), V3(2.2, 2.9, .5), 2], ['shelf', V3(-2.05, 1.6, -2.72), V3(2.2, 2.9, .5), 0], ['shelf', V3(3.0, 1.6, -.65), V3(.5, 2.9, 3.3), 4]].map(([n, c, s, b]) => [n, new THREE.Box3().setFromCenterAndSize(c, s), b]);
function hit(e) {
  ptr.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(ptr, cam);
  if (view.at === 'shelf' && !held) { const h = sh.pick(ray, sh.at.on); if (h) return ['book', h]; if (aisle) return null; }
  if (view.at === 'music' && ray.ray.intersectBox(ZONES.find(z => z[0] === 'music')[1], tmp)) return ['turn'];
  let best = null, d = 1e9; for (const [n, b, c] of ZONES) if (n !== view.at && ray.ray.intersectBox(b, tmp)) { const k = tmp.distanceTo(cam.position); if (k < d) { d = k; if (c !== undefined) { const g = sh.groupsOf('fire').find(g => g.k === c), u = tmp.clone().sub(g.o).dot(g.u); best = [n, c + clamp(Math.floor(u / g.w), 0, g.bays - 1)]; } else best = [n]; } } return best;
}
let near = null; const same = (a, b) => a?.shelf === b?.shelf && a?.i === b?.i;
function nudge(s, far = .024) { if (same(s, near)) return; const a = near; near = s; for (const [o, z1] of [[a, 0], [s, far]]) { if (!o) continue; const z0 = o.shelf.off[o.i]; tween(.35, k => { if (!same(held, o)) o.shelf.pull(o.i, z0 + (z1 - z0) * k); }, soft); } }
canvas.addEventListener('pointerdown', e => { if (!R || !entered) return; canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, [e.clientX, e.clientY]); if (fingers.size === 2) pinch = { d: apart(), k: sh.at.td }; drag = { s: sh.at.ts, sy: sh.at.ty, v: 0, lx: e.clientX, lt: performance.now(), x: e.clientX, y: e.clientY, ty: placed() ? pv.ty : view.ty, tp: placed() ? pv.tp : view.tp, m: 0 }; $('#snd').classList.contains('in') && $('#sndb').click(); });
canvas.addEventListener('pointermove', e => {
  mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1;
  if (fingers.has(e.pointerId)) fingers.set(e.pointerId, [e.clientX, e.clientY]);
  if (pinch && fingers.size === 2) { if (drag) drag.m = 99; if (!placed() && view.at === 'shelf' && held === null) sh.at.td = clamp(pinch.k * pinch.d / Math.max(40, apart()), .55, 1.5); return; }
  if (ban.on()) { if (drag) drag.m = Math.max(drag.m, Math.hypot(e.clientX - drag.x, e.clientY - drag.y)); return; }
  if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.m = Math.max(drag.m, Math.hypot(dx, dy)); if (placed()) { $('#mine').hidden = $('#seats').hidden = true; const k = place.cam.fov / 57.3 / innerHeight * 1.1; pv.ty = drag.ty + dx * k; pv.tp = clamp(drag.tp + dy * k, -1.1, 1.2); return; } if (held !== null) return; const s = ST[view.at], k = view.f / 57.3 / innerHeight * 1.15; if (s.slide) { const m = 2 * Math.tan(view.f / 114.592) * sh.at.d / innerHeight, now = performance.now(); if (now > drag.lt) drag.v = drag.v * .6 + (e.clientX - drag.lx) / (now - drag.lt) * .4; drag.lx = e.clientX; drag.lt = now; if (drag.m > 6) { nudge(null); sh.drag(dx * m, dy * m, { s: drag.s, y: drag.sy }); rackTitle(); } return; } view.ty = clamp(drag.ty + dx * k, -s.yaw, s.yaw); view.tp = clamp(drag.tp + dy * k, -s.pit, s.pit); }
  else if (R && entered && e.pointerType === 'mouse' && !placed()) { const h = hit(e); canvas.classList.toggle('on', !!h); nudge(h?.[0] === 'book' ? h[1] : null); }
});
const up = e => { if (ban.on()) { const d = drag; drag = pinch = null; fingers.clear(); if (d && d.m < 9 && e.type === 'pointerup') sit.tap(e.clientX, e.clientY); return; } fingers.delete(e.pointerId); if (pinch) { if (!fingers.size) pinch = drag = null; return; } const d = drag; drag = null; if (d && d.m > 9 && view.at === 'shelf' && !placed() && held === null) { if (performance.now() - d.lt < 60) { const m = 2 * Math.tan(view.f / 114.592) * sh.at.d / innerHeight; sh.drag(d.v * m * 260, 0, { s: sh.at.ts, y: sh.at.ty }); rackTitle(); } return; } if (!d || d.m > 9 || e.type === 'pointercancel' || busy) return; if (placed()) { const b = lay.touch(e.clientX, e.clientY, innerWidth, innerHeight, place.cam); if (b) return pickUp(b); const s = place.marks(innerWidth, innerHeight).filter(s => s.on).map(s => [Math.hypot(s.x - e.clientX, s.y - e.clientY), s.k]).sort((a, b) => a[0] - b[0])[0]; const q = place.plantsAt(e.clientX, e.clientY, innerWidth, innerHeight); if (s && s[0] < 40) visit(s[1]); else if (q) plantCard(q); else if (place.touchWater(e.clientX, e.clientY, innerWidth, innerHeight)) plop(); else { const c = place.caseAt(e.clientX, e.clientY, innerWidth, innerHeight); if (c !== null) toCases(c, e); else if (s && s[0] < 70) visit(s[1]); else plantCard(null); } return; } if (held !== null) return putBack(); if (!aisle && view.at !== 'shelf') { const b = lay.touch(e.clientX, e.clientY, innerWidth, innerHeight, cam); if (b) return pickUp(b); } const h = hit(e); if (!h) return; if (h[0] === 'book') take(h[1]); else if (h[0] === 'turn') music.toggle(); else if (h[0] === 'fire') { sparks.burst = 1; crackle(); if (view.at !== 'seat') go('seat'); } else { if (h[0] === 'shelf') sh.stand('fire', h[1]); go(h[0]); } };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
$('#outb').onclick = async () => { for (let i = 0; i < 40 && (busy || moving); i++) await new Promise(r => setTimeout(r, 80)); if (busy || moving || $('#outb').hidden) return; if (held !== null) await putBack(); if (aisle) toRoom(aisle); else go('seat'); };

/* ---------- the other rooms ---------- */
const pv = { yaw: 0, pit: 0, ty: 0, tp: 0, lx: 0, ly: 0 }, placed = () => place.active() && !aisle; let home = place.ROOMS[store.get('room')] ? store.get('room') : 'fire', moving = false;
const EARS = { amalfi: { swing: { sea: .35, wind: .5, birds: .5, leaves: .6 }, bench: { sea: .22, wind: .3, birds: .6, leaves: .6 }, edge: { sea: .5, wind: .7, birds: .4, leaves: .4 } }, fjord: { porch: { fall: .16, fire: .35, birds: .5, leaves: .6 }, fire: { fall: .16, fire: .9, birds: .4, leaves: .5 }, bench: { fall: .24, fire: .12, birds: .5, leaves: .6 } }, prov: { chair: { cicada: .8, birds: .5, leaves: .6 }, hammock: { cicada: .9, birds: .5, leaves: .8 }, terrace: { cicada: .5, birds: .5, leaves: .5 } }, alp: { lounge: { cow: .8, birds: .7, leaves: .7 }, swing: { cow: 1, birds: .7, leaves: .8 }, porch: { cow: .6, birds: .6, leaves: .45 } }, tree: { bridge: { fire: 0, fall: .75, birds: 1, leaves: 1.1 }, chair: { fire: .8, fall: .10, birds: .35, leaves: .28 }, nook: { fire: .28, fall: .22, birds: .55, leaves: .5 }, porch: { fire: 0, fall: .7, birds: 1, leaves: .9 }, shelf: { fire: .38, fall: .12, birds: .35, leaves: .3 } }, loggia: { seat: { sea: .28, birds: .5, bell: .6 }, terrace: { sea: .5, birds: .6, bell: .8 }, shelf: { sea: .2, birds: .4, bell: .5 } }, train: { window: { train: .9 }, seat: { train: 1 }, shelf: { train: 1 } }, tea: { mat: { drip: .55, leaves: .45, birds: .45 }, engawa: { drip: 1.1, leaves: .8, birds: .7 }, shelf: { drip: .4, leaves: .35, birds: .35 } }, bali: { lounge: { sea: .8, leaves: .75, birds: .32 }, shore: { sea: 1.35, leaves: .3, birds: .15 }, bale: { sea: .65, leaves: .95, birds: .45 } }, glass: { seat: { birds: 1, fall: .38, leaves: 1 }, path: { birds: .9, fall: .7, leaves: .9 }, tea: { birds: 1, fall: .4, leaves: 1 }, ham: { birds: .9, fall: .95, leaves: 1.1 }, koi: { birds: .7, fall: 1.35, leaves: .6 }, bank: { birds: .8, fall: 1.1, leaves: .7 }, far: { birds: .6, fall: 1.7, leaves: .5 } }, rain: { sofa: { rain: .6, frogs: .5 }, glass: { rain: .85, frogs: .7 }, porch: { rain: 1.45, frogs: 1.2 } }, obs: { chair: { night: .7, wind: .7 }, scope: { night: .7, wind: .8 }, balcony: { night: 1.1, wind: 1.3 } } };
const hear = () => { const h = aisle ? { room: aisle, node: place.ROOMS[aisle].nodes.shelf ? 'shelf' : place.ROOMS[aisle].start } : place.here(); document.body.dataset.room = h?.room || 'fire'; const e = h && EARS[h.room]?.[h.to || h.node]; h ? hallOf(h.room, !e || h.room === 'obs' ? e : hour.dark() && e.birds ? { ...e, birds: 0, night: e.birds * .55 } : { ...e, night: 0 }) : hallOf('fire'); };
/* what a place invites you to do */
const DO = { tea: ['Nhấp trà', 'Rót thêm trà'], ham: ['Đung đưa'], koi: ['Cho cá ăn'], scope: ['Nhìn qua kính', 'Vật thể kế tiếp'], rock: ['Đung đưa ghế'], stove: ['Thêm củi'] }, ICON = { rock: '<path d="M7 3v11h9V9M7 10h9M7 14l-2 5M16 14l2 5M3 17.500c5 4 13 4 18 0"/>', stove: '<path d="M12 3c1 3.500 5 5.500 5 10a5 5 0 0 1-10 0c0-2 1-3.200 2-4.200.300 1.500 1 2.200 1.800 2.500C10.500 8.500 11 5.500 12 3zM4 21.500h16"/>', scope: '<path d="M3 13.500 15 6l2.500 4.500L5.500 17.500zM15 6l3-1.700 3 5.200-3.500 1.200M10 15l-3 6.500M12 14l3.500 7.500"/>', tea: '<path d="M5 10h12v4a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5zM17 11h1.500a2 2 0 0 1 0 4.500H17M4 21.500h14M9 7c-1-1.200 1-2 0-3.500M13 7c-1-1.200 1-2 0-3.500"/>', ham: '<path d="M2 6c3 9 17 9 20 0M2 6l3 3.500M22 6l-3 3.500M6 11.500l2 3M18 11.500l-2 3M10.500 12.700l.5 3M13.500 12.700l-.5 3"/>', koi: '<path d="M3 12c4-6 10-6 14 0-4 6-10 6-14 0zM17 12l4-3.500v7zM7.500 11h.01"/>' };
function offerings() { place.useRenderer(renderer); const h = place.here(), r = h && place.ROOMS[h.room]; if (!r || r.wired) return; r.wired = 1; r.onSpot = doing; r.onBite = () => { if (Math.random() < .5) plop(.8); }; r.onSwing = a => creak(a); }
function doing() { const k = placed() ? place.spotKind() : null, b = $('#actb'), t = $('#restb'); b.hidden = t.hidden = !k; t.hidden ||= k === 'scope'; if (k !== 'scope') { $('#sky').hidden = true; document.body.classList.remove('peer'); } if (!k) return; const w = DO[k][DO[k][1] && place.cupEmpty() ? 1 : 0]; b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`; b.append(w); t.innerHTML = b.firstChild.outerHTML; t.setAttribute('aria-label', w); }
function eyepiece() { const s = place.skyNow(), e = $('#sky'); e.hidden = !s; document.body.classList.toggle('peer', !!s); if (s) { e.querySelector('b').textContent = s[0]; e.querySelector('span').textContent = s[1]; } }
$('#sky button').onclick = () => { place.shutSpot(); eyepiece(); doing(); };
function perform() { const k = place.act(); if (k === 'sip') sip(); else if (k === 'pour') pour(); else if (k === 'look' || k === 'turn') { creak(.8); eyepiece(); return doing(); } else if (k === 'swing') creak(2); else if (k === 'log') { thud(.5); crackle(); } else if (k === 'feed') [0, 90, 200, 330].forEach(d => setTimeout(() => plop(.7), d)); setTimeout(doing, 3200); }
$('#actb').onclick = $('#restb').onclick = e => { e.stopPropagation(); perform(); };
function seats(on) { const c = $('#seats'); if (!on || aisle) { c.hidden = true; return; } const p = placed(), h = p ? place.here() : { node: view.at }; c.replaceChildren(...(p ? Object.entries(place.ROOMS[h.room].nodes) : SPOTS).map(([k, n]) => { const b = document.createElement('button'); b.textContent = n; b.setAttribute('role', 'menuitem'); if (k === h.node) b.setAttribute('aria-current', 'true'); b.onclick = () => { seats(false); if (k !== h.node || k === 'shelf') p ? visit(k) : go(k); }; return b; })); { const b = document.createElement('button'); b.textContent = 'Bàn đọc'; b.setAttribute('role', 'menuitem'); b.onclick = async () => { if (busy || moving) return; seats(false); busy = true; hint(''); await sit.look(); busy = false; }; c.append(b); } c.hidden = false; }
$('#gospot').onclick = () => { if (busy || moving) return; plantCard(null); seats($('#seats').hidden); };
function dressed() { const p = placed(); document.body.classList.toggle('placed', p); row(); seats(false); plantCard(null); doing(); if (!busy || $('#reader').hidden) layOut(); if (p) { $('#rack').hidden = true; card('#plant', false); card('#disc', false); } hear(); spots(); }
const veil = async (on, name = '') => { const v = $('#veil'); if (on) { const [t, who, book] = again.passing() || next(); v.querySelector('q').textContent = t; v.classList.toggle('own', book.startsWith('bạn tô')); v.querySelector('footer').replaceChildren(who, Object.assign(document.createElement('i'), { textContent: book })); v.querySelector('p').textContent = name; v.style.setProperty('--k', 0); v.hidden = false; void v.offsetWidth; v.classList.add('in'); await new Promise(r => setTimeout(r, calm ? 0 : 620)); } else { v.classList.remove('in'); setTimeout(() => { if (!v.classList.contains('in')) v.hidden = true; }, 900); } };
/* pictures of a room nobody stands in are let go; three.js sends them again when they are next drawn */
function lighten() { scene.traverse(o => { for (const m of [].concat(o.material || [])) for (const k in m) if (m[k]?.isTexture && !m[k].isCanvasTexture) m[k].dispose(); }); renderer.renderLists.dispose(); }
async function toRoom(id, keep = true, dark = true) {
  if (moving || (!aisle && (id === 'fire' ? !placed() : place.here()?.room === id && placed()))) return true; moving = true; const r = place.ROOMS[id]; if (dark) await veil(true, r ? r.name : 'Phòng đọc bên lò sưởi');
  try { const from = aisle; if (from) { near = null; if (id === 'fire') { view.at = 'seat'; view.k = 1; view.p.copy(ST.seat.p); view.t.copy(ST.seat.t); } } if (r && from && place.active() && place.here()?.room === id) aisle = null; else if (r) { await place.enter(id, null, k => $('#veil').style.setProperty('--k', k)); pv.yaw = pv.ty = 0; pv.pit = pv.tp = -.03; lighten(); aisle = null; } else { place.leave(); aisle = null; } $('#rack').hidden = true; if (keep) { home = id; store.set('room', id, false); } offerings(); dressed(); step(.016); draw(); return true; }
  catch (e) { console.error(e); hint('Chưa mở được phòng này. Kiểm tra mạng rồi thử lại.'); return false; } finally { moving = false; if (dark) await veil(false); }
}
/* to the bookcases of a room: in the fireplace room a walk, elsewhere a step into its aisle */
async function toShelves(id, bay = 0, row = null) {
  if (moving) return false; if (id === 'fire') { if (placed() || aisle) { view.p.copy(ST.seat.p); view.t.copy(ST.seat.t); view.k = 1; view.at = 'seat'; if (!await toRoom('fire', false)) return false; } const far = sh.stand('fire', bay, row) || view.at !== 'shelf'; if (far) go('shelf', 1.9); else rackTitle(); await tween(calm ? .01 : far ? 1.6 : .8, () => {}); return true; }
  if (aisle === id) { sh.stand(id, bay, row); rackTitle(); await tween(calm ? .01 : .9, () => {}); return true; } moving = true; await veil(true, sh.ROOM[id]);
  try { await sh.aisle(id, R); aisle = id; sh.absent(out); sh.stand(id, bay, row); view.at = 'shelf'; view.k = 1; view.yaw = view.pit = view.ty = view.tp = 0; go('shelf', .01); const g = sh.at; g.d = g.td * 1.5; light.ex = 1.7; dressed(); $('#rack').hidden = false; for (let i = 0; i < 4 && sh.sharpen(lite ? 1024 : 2048); i++); step(.016); draw(); return true; } catch (e) { console.error(e); hint('Chưa mở được kệ sách. Kiểm tra mạng rồi thử lại.'); return false; } finally { moving = false; await veil(false); }
}
const FLOOR = { amalfi: 'stone', fjord: 'wood', prov: 'sand', alp: 'sand', tree: 'wood', loggia: 'stone', train: 'wood', tea: 'wood', fire: 'wood', rain: 'wood', obs: 'stone', glass: 'stone', bali: 'sand' }, underfoot = (room, node) => node === 'bale' ? 'wood' : FLOOR[room];
/* the books seen in a room are the way to the real ones: before a bookcase means before books that can be taken down */
function toCases(f, e) { const id = place.here()?.room; if (busy || moving || !sh.ROOM[id]) return; const n = sh.plan.bays.filter(b => b.r === id).length; plantCard(null); seats(false); if (e && !calm) { const y0 = pv.ty, y1 = y0 - (e.clientX / innerWidth - .5) * aspect() * place.cam.fov / 57.3 * .9, f0 = pv.tp; tween(.55, k => { pv.ty = y0 + (y1 - y0) * k; pv.tp = f0 * (1 - k); }, soft); } if (!calm) [0, 330].forEach(t => setTimeout(footstep, t, underfoot(id, place.here().node))); toShelves(id, clamp(Math.floor(f * n), 0, n - 1)); }
const visit = k => k === 'shelf' && sh.ROOM[place.here()?.room] ? toCases(.5) : stroll(k);
async function stroll(k) { if (moving) return; if (k[0] === '>') { const s = place.here().room; if (!calm) [0, 380].forEach(t => setTimeout(footstep, t, FLOOR[s])); return toRoom(k.slice(1)); } plantCard(null); moving = true; const was = place.here().node; $('#spots').classList.add('wait'); try { if (await place.walk(k)) { seats(false); let turned = false; tween(2.1, e => { if (e >= .5 && !turned) { turned = true; pv.ty = pv.yaw = 0; pv.tp = pv.pit = -.03; } }, t => t); const room = place.here().room, a = underfoot(room, was), b = underfoot(room, k); hear(); if (!calm) [180, 600, 1240, 1660].forEach((t, i) => setTimeout(footstep, t, i < 2 ? a : b)); } } catch { hint('Chưa đi tới đó được. Kiểm tra mạng rồi thử lại.'); } moving = false; $('#spots').classList.remove('wait'); }
/* a waymark's name never lies on the row of buttons below, nor on another name */
function apart_(l) {
  const out = new Map(), done = [], hud = $('#hud').getBoundingClientRect(), act = $('#actb').hidden ? null : $('#actb').getBoundingClientRect();
  for (const s of [...l].sort((a, b) => b.y - a.y)) { let y = lay.clear4(s.x, s.y, innerWidth, innerHeight, place.cam); const w = s.name.length * 4.6 + 14; if (s.on) { for (const b of [hud, act]) if (b?.width && s.x + w > b.left && s.x - w < b.right && y + 52 > b.top) y = b.top - 52; for (const q of done) if (Math.abs(q.x - s.x) < q.w + w && Math.abs(q.y - y) < 74) y = q.y - 74; done.push({ x: s.x, y, w }); } out.set(s.k, y); }
  return out;
}
function spots() { const b = $('#spots'), l = !gate && placed() && $('#reader').hidden ? place.marks(innerWidth, innerHeight) : []; const seen = new Set(), put = apart_(l); for (const s of l) { seen.add(s.k); let e = b.querySelector(`[data-k="${s.k}"]`); if (!e) { e = document.createElement('button'); e.dataset.k = s.k; e.append(document.createElement('i'), document.createElement('span')); e.lastChild.textContent = s.name; e.onclick = () => visit(s.k); b.append(e); } e.style.transform = `translate(${s.x.toFixed(1)}px,${put.get(s.k).toFixed(1)}px)`; e.classList.toggle('off', !s.on); } [...b.children].forEach(e => { if (!seen.has(e.dataset.k)) e.remove(); }); }
/* the book in progress that was read last, on whichever device */
const lately = () => { const l = store.get('lib', {}); return Object.keys(l).map(Number).filter(n => byNo[n] && l[n].t && openable(n) && plantOf(n) > 0 && plantOf(n) < .995).sort((a, b) => l[b].t - l[a].t)[0] || 0; };
/* pages read while sitting in a room */
const pagesIn = id => Object.values(store.get('lib', {})).reduce((a, o) => a + (o.rm?.[id] || 0), 0); place.readIn(pagesIn); sh.know(n => plantOf(n));
const whereAmI = () => { const h = placed() && place.here(); return h ? [h.room, h.to || h.node] : ['fire', 'seat']; };
/* the seat a book is read in is remembered with the book */
const seated = n => { if (!document.body.classList.contains('noroom')) jot(n, { st: whereAmI() }); };
const stay = pages => { if (!(pages > 0)) return; const n = reader.B.n, r = whereAmI()[0], o = store.get('lib', {})[n]?.rm || {}; jot(n, { rm: { ...o, [r]: Math.round(((o[r] || 0) + pages) * 100) / 100 } }); sh.retrace(); };
/* what the map says of a room */
function told(id) {
  const l = [], all = sh.plan.bays.filter(b => b.r === id).flatMap(b => b.rows.flatMap(r => r?.b || [])), done = all.filter(n => plantOf(n) >= .995).length, on = all.filter(n => plantOf(n) > 0).length - done, p = pagesIn(id);
  if (all.length) l.push(`Kệ sách ở đây có ${all.length} cuốn${done ? `, bạn đã đọc xong ${done}` : ''}${on ? `${done ? ' và' : ', bạn'} đang đọc ${on}` : ''}.`); if (id === 'glass') { const k = myPlants().filter(q => q.p > 0).length; if (k) l.push(`Có ${k} cây đang lớn cùng những cuốn bạn đọc.`); }
  if (p >= 1) l.push(`Bạn đã đọc ${Math.round(p)} trang khi ngồi ở đây.`); return l;
}
/* the rooms follow the hour outside, unless the reader wants them always as they were painted */
function hourLine() { const b = $('#roomsh'), on = hour.real(); b.textContent = on ? 'Ánh sáng các phòng theo giờ thật và theo mùa' : 'Ánh sáng các phòng luôn là ban ngày'; b.setAttribute('aria-pressed', on); b.onclick = () => { store.set('gio', on ? 'sang' : 'that', false); $('#rooms').classList.toggle('night', hour.dark()); hourLine(); hear(); place.newHour(); }; }
function chooser(on) {
  const s = $('#rooms'); if (!on) { s.classList.remove('in'); setTimeout(() => { if (!s.classList.contains('in')) s.hidden = true; }, 420); return; } s.hidden = false; s.classList.toggle('night', hour.dark());
  const at = placed() ? place.here().room : aisle || 'fire', n = lately(), q = n && out[n], p = n && sh.placeOf(n), room = q ? q.r : p?.r, said = q ? `Đang để trên ${lay.spotOf(q).on}, ${sh.ROOM[room] || place.ROOMS[room].name}.` : p ? `Đang ở trên kệ, ${find.spot(n).room}, tủ ${find.spot(n).no}.` : '';
  estate.lay($('#roomsl'), { rooms: [{ id: 'fire', name: 'Phòng đọc bên lò sưởi', line: 'Gỗ sồi, da thuộc, tuyết rơi ngoài cửa sổ và một ngọn lửa cháy suốt đêm.' }, ...Object.values(place.ROOMS)], at, book: room ? { n, room, on: said } : null, tell: told, shut: () => chooser(false),
    go(id) { toRoom(id); setTimeout(chooser, calm ? 0 : 660, false); }, read() { chooser(false); openHere(n); }, seek() { chooser(false); q ? leadOut(n) : leadTo(n); }, letters: sit.letters });
  hourLine(); void s.offsetWidth; s.classList.add('in');
}
$('#doorsb').onclick = async () => { if (busy || moving) return; if (held !== null) await putBack(); hint(''); chooser(true); if (!$('#roomsc').childElementCount) fetchCredits(); }; const fetchCredits = async () => { try { const l = await (await fetch('r/credits.json')).json(), d = document.createElement('details'), m = document.createElement('summary'); m.textContent = 'Nguồn hình ảnh và âm thanh'; const z = document.createElement('div'); z.className = 'src'; d.append(m, z); z.append('Cây cối, đồ gỗ, chất liệu và bầu trời: Poly Haven (CC0). Âm thanh thiên nhiên: AustralWaves, OpenGameArt, tiếng sóng của tec studios và hmilleo trên Freesound (CC0). Phong cảnh dãy Alps ngoài cửa sổ tàu núi và hồ trước hiên đá: Contains modified Copernicus Sentinel data 2023; độ cao: SRTM (NASA). Đồng oải hương Provence: dựng 3D; đất xa: Contains modified Copernicus Sentinel data 2023, độ cao SRTM (NASA); bầu trời HDRI Poly Haven (CC0). Vách đá Amalfi: ảnh Positano ban ngày của Letizia Agosta và ảnh Positano lúc lên đèn của Sebastian Leonhardt, Unsplash, đã mở rộng, ghép và chỉnh. Đồi cỏ Thụy Sĩ: ảnh toàn cảnh Bernese Oberland nhìn từ Männlichen của Ximonic (Simo Räsänen), Wikimedia Commons (commons.wikimedia.org/wiki/File:Landscape_of_Bernese_Oberland_from_Männlichen,_2012_August.JPG), giấy phép CC BY-SA 3.0, đã ghép và chỉnh. Vịnh hẹp Na Uy: ảnh toàn cảnh vịnh Geiranger nhìn từ Skageflå của Carsten Steger, Wikimedia Commons (commons.wikimedia.org/wiki/File:Panorama_of_Geirangerfjord_from_Skagefla.jpg), giấy phép CC BY-SA 4.0, đã ghép và chỉnh. Nhạc piano của máy hát: bộ thu MAESTRO v3.0.0 của Google Magenta và International Piano-e-Competition, giấy phép CC BY-NC-SA 4.0, có chỉnh âm lượng và nén. Mô hình trên Sketchfab, giấy phép CC BY 4.0, có chỉnh màu và kích thước: '); l.forEach(([n, by, li, u], i) => { const a = document.createElement('a'); a.href = u; a.target = '_blank'; a.rel = 'noopener'; a.textContent = `${n}, ${by}${li === 'cc0' ? ' (CC0)' : ''}`; z.append(a, i < l.length - 1 ? '; ' : '.'); }); $('#roomsc').replaceChildren(d); } catch {} };
$('#roomsx').onclick = () => chooser(false);
$('#goshelf').onclick = () => { if (busy || moving) return; const id = placed() ? place.here().room : 'fire'; seats(false); if (id === 'fire') go('shelf'); else if (sh.ROOM[id]) toShelves(id, (sh.plan.bays.filter(b => b.r === id).length - 1) >> 1); else find.open(); };
/* one book, one plant: each started book keeps its own place in the glass house */
const plantOf = n => { const o = store.get('lib', {})[n] || {}; return reader.B?.n === n ? reader.progress() : o.p ?? bookProgress(n); };
const settleAll = () => sit.settleOld(n => plantOf(n) >= .995 && !(n === reader.B?.n && document.body.classList.contains('reading'))); setTimeout(settleAll, 20000);
function myPlants() { settleAll(); const lib = store.get('lib', {}), plots = { ...store.get('plots', {}) }, on = Object.keys(lib).map(Number).filter(n => byNo[n] && plantOf(n) > 0).sort((a, b) => (plots[a] ?? 1e3 + (lib[a].t || 0) / 1e13) - (plots[b] ?? 1e3 + (lib[b].t || 0) / 1e13)); if (!on.length && reader.B) on.push(reader.B.n); let fresh = 0; for (const n of on) if (plots[n] === undefined) { const used = new Set(Object.values(plots)); let i = 0; while (used.has(i)) i++; plots[n] = i; fresh = 1; } if (fresh) store.set('plots', plots); return on.map(n => ({ n, name: byNo[n].t, p: plantOf(n), plot: plots[n], hoa: lib[n].hoa })); }
place.ownPlants(myPlants);
function plantCard(q) { const c = $('#mine'); if (!q) { c.hidden = true; return; } const k = plantOf(q.n), n = store.get('lib', {})[q.n]?.k || 0, all = Math.max(1, Math.round(n / 250)); c.querySelector('b').textContent = q.name; c.querySelector('span').textContent = k <= 0 ? 'Hạt vừa gieo. Đọc trang đầu để cây nảy mầm.' : k >= .995 ? 'Bạn đã đọc xong cuốn này. Cây đã trưởng thành.' : n ? `Đã đọc ${Math.max(1, Math.round(k * all))} trên ${all} trang. Cây lớn được ${Math.max(1, Math.round(k * 100))}%.` : 'Cây vừa nảy mầm.'; c.querySelector('[data-m=water]').onclick = () => { if (place.water(q.n)) { shower(); c.hidden = true; } }; c.querySelector('button').textContent = 'Mở cuốn này'; c.querySelector('button').onclick = () => { c.hidden = true; openHere(q.n); }; c.hidden = false; const w = c.offsetWidth, h = c.offsetHeight; c.style.transform = `translate(${clamp(q.x - w / 2, 12, innerWidth - w - 12)}px,${clamp(q.y - h - 14, 64, innerHeight - h - 80)}px)`; }

/* books the reader chose to leave on a table; their places on the shelf stay empty */
let out = {};
const jot = (n, x) => { const l = store.get('lib', {}); store.set('lib', { ...l, [n]: { ...l[n], ...x } }); };
function layOut(skip) { out = lay.settleBooks(store.get('lib', {}), skip); sh.absent(out, held !== null ? noAt(held) : 0); if (aisle) return Promise.resolve(); const id = placed() ? place.here().room : 'fire'; return lay.layOut(id === 'fire' ? scene : place.stage(), id, Object.values(out), plantOf).catch(e => console.warn(e)); }
let inHands = null;
async function pickUp(b) { if (busy || moving) return; busy = true; hint(''); seats(false); const n = b.n, got = await stock(n) && await ready(n).then(() => 1, () => { hint('Chưa tải được sách. Hãy thử lại.'); return 0; }); if (!got) { busy = false; return; } rustle(.45); inHands = b; const c = placed() ? place.cam : cam; if (sit.due()) { busy = false; await openHere(n); inHands = null; return; } await tween(calm ? .01 : .85, e => lay.lift(b, c, e)); busy = false; await openHere(n); b.g.visible = false; }
/* lead the reader to a book that lies out */
async function leadOut(n) { const q = out[n]; if (busy || moving || !q) return; if (held !== null) await putBack(); if (!await toRoom(q.r)) return; await layOut(); const at = lay.spotOf(q).at; if (q.r !== 'fire' && at && place.here().node !== at) await stroll(at).then(() => tween(calm ? .01 : 2.2, () => {})); if (q.r === 'fire' && view.at !== 'seat') { go('seat', 1.4); await tween(calm ? .01 : 1.4, () => {}); }
  const b = lay.lying().find(b => b.n === n); if (!b) return; const c = placed() ? place.cam : cam, d = b.at.clone().sub(c.position), yaw = Math.atan2(-d.x, -d.z), v = placed() ? pv : view, f = c.getWorldDirection(V3(0, 0, 0)), y0 = Math.atan2(-f.x, -f.z), dy = Math.atan2(Math.sin(yaw - y0), Math.cos(yaw - y0)); v.ty = v.yaw + dy; if (!placed()) v.ty = clamp(v.ty, -ST.seat.yaw, ST.seat.yaw); v.tp = clamp(v.pit + Math.atan2(d.y, Math.hypot(d.x, d.z)) - Math.asin(f.y) + .12, placed() ? -1.1 : -ST.seat.pit, .3); hint(`“${byNo[n].t}” đang để trên ${lay.spotOf(q).on}. Chạm vào sách để mở.`, 7000); }
/* reading where you are, without a walk to the shelf */
/* straight into the seat by the fire, without the walk */
const seatNow = (k = 'seat') => { view.at = k; view.k = 1; view.from = null; view.p.copy(ST[k].p); view.t.copy(ST[k].t); view.f = fovOf(ST[k]); view.yaw = view.pit = view.ty = view.tp = 0; row(); card('#plant', false); card('#disc', false); $('#rack').hidden = true; };
async function openHere(n, direct) { if (busy) return; busy = true; plantCard(null); if (!await stock(n)) { busy = false; return; } try { await ready(n); } catch { busy = false; return hint('Chưa tải được sách. Hãy thử lại.'); } hint(''); if (direct || document.body.classList.contains('noroom')) sit.plain(); else if (sit.due()) { if (!placed() && !['seat', 'window'].includes(view.at)) await sit.fade(async () => seatNow(), 500); if (!await sit.begin(n, plantOf(n))) { busy = false; dressed(); return; } setTimeout(() => sit.fade(async () => sit.clear(), 700), calm ? 0 : 900); } rustle(1); if (placed()) place.ROOMS[place.here().room].reading = true; document.body.classList.add('reading'); startAt = reader.readWords(); const lain = lay.lying().find(b => b.n === n); if (lain) lain.g.visible = false; reader.openPages(); reader.unfold(sit.cover()); sit.opened(); seated(n); if (lain) setTimeout(() => { if (!$('#reader').hidden) layOut(n); }, 700); $('#sndb').hidden = true; busy = false; spots(); }
heavies(heavy); 

/* ---------- a book in hand: carried in front of the eyes ---------- */
let held = null, busy = false; const hand = { k: 0, m: 0, x: 0, y: 0, d: .5, yaw: 0, pit: 0, home: V3(0, 0, 0), sway: 1 }, q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), eu = new THREE.Euler();
function carry() {
  const h = Math.tan(cam.fov / 114.592) * hand.d, w = h * cam.aspect, sx = hand.sway * (Math.sin(time * .8) * .02 + mx * .10), sy = hand.sway * (Math.sin(time * .63) * .012 + my * .06);
  tmp.set(hand.x * w + hand.m, hand.y * h + hand.sway * Math.sin(time * 1.1) * .0012, -hand.d).applyMatrix4(cam.matrixWorld); bk.group.position.lerpVectors(hand.home, tmp, hand.k);
  q1.identity(); q2.copy(cam.quaternion).multiply(q1.setFromEuler(eu.set(hand.pit + sy, -Math.PI / 2 + hand.yaw + sx, 0, 'XYZ'))); if (hand.q) q1.copy(hand.q); else q1.identity(); bk.group.quaternion.slerpQuaternions(q1, q2, hand.k); if (hand.s0) bk.group.scale.lerpVectors(hand.s0, hand.s1, clamp(hand.k * 1.4, 0, 1));
  bk.L.kDir.value.set(-.55, .62, .56).transformDirection(cam.matrixWorld).transformDirection(cam.matrixWorldInverse); const b = (.35 + .65 * hand.k) * 1.5 / Math.max(.8, light.ex || 1); bk.L.kCol.value.setRGB(1, .70, .42).multiplyScalar(.95 * b * (.9 + .1 * U.uFire.value)); bk.L.kAmb.value.setRGB(.62, .47, .33).multiplyScalar(b);
}
const pose = () => aspect() > 1.2 ? { x: -.36, y: .04, d: .215 / (2 * Math.tan(fovOf(ST.shelf) / 114.592) * .62) } : { x: 0, y: .30, d: Math.max(.215 / (2 * Math.tan(fovOf(ST.shelf) / 114.592) * .50), .16 / (2 * Math.tan(fovOf(ST.shelf) / 114.592) * aspect() * .62)) };
/* a book can be opened when its text is here, or when it can be brought from the reader's Drive */
const openable = n => readable(n) || drivable(n), needs = n => drivable(n);
/* what the card says about a book, and what can be done with it */
function describe(n) {
  const m = byNo[n], can = openable(n), far = !own.has(n) && m.dr?.length, W = far ? why(n) : '', k = reader.B?.n === n ? reader.progress() : bookProgress(n), o = $('#open'), x = $('#ext');
  $('#book h2').textContent = m.t; $('#book .by').textContent = m.a; $('#book .about').textContent = m.d || ''; $('#book .no').textContent = find.where(n); $('#book .stars').textContent = '★'.repeat(m.star || 0); $('#book .stars').setAttribute('aria-label', m.star ? `${m.star} sao` : '');
  const pic = own.has(n) ? pictured(n) : can && !m.r && scanned(n); o.hidden = !can; $('#hear').hidden = !can || pic; const PIC = ' Sách mở bằng ảnh từng trang nguyên bản, nên không có bút tô, từ điển và giọng đọc.'; o.textContent = k > 0 ? 'Đọc tiếp' : 'Mở sách'; { const L = tongues(n), a = $('#add'); a.hidden = can && L.includes('vi') && L.includes('en'); a.className = can ? 'plain' : 'gold'; a.textContent = !can ? 'Thêm file của bạn' : !L.length ? 'Thêm bản ngôn ngữ khác' : L.includes('vi') ? 'Thêm bản tiếng Anh' : 'Thêm bản tiếng Việt'; } x.hidden = can || !(m.s === 'O' && m.e) && !W; if (W && !can) { x.href = page(n); x.textContent = 'Mở trong Drive'; } else if (!x.hidden) { x.href = m.vl || m.e; x.textContent = m.vl ? 'Bản tiếng Việt miễn phí' : 'Đọc ở trang chính thức'; }
  $('#book .st').textContent = far && drivable(n) ? `Bản tiếng ${tongueOf(m.dr)} nằm trong Google Drive của bạn. Lần đầu mở, sách được lấy về máy này${m.r ? ', và bản tiếng Anh vẫn đọc được bằng nút đổi ngôn ngữ' : ''}.${pic ? PIC : ''}` : W && !can ? `File trong Drive nặng ${Math.round(m.dr[0].mb)} MB, quá mức phòng đọc tự lấy được. Bạn bấm Thêm file rồi chọn file này một lần, những lần sau sách mở ngay.${m.dr[0].scan || m.dr[0].bad ? PIC : ''}` : own.has(n) ? `Bản của bạn, lưu trên máy này.${tongues(n).length > 1 ? ' Có cả tiếng Việt và tiếng Anh, đổi ngay trên đầu trang sách.' : ''}${pic ? PIC : ''}` : can ? (n === 1 ? 'Bản tiếng Việt do Claude dịch từ nguyên tác chữ Hán. Có cả bản tiếng Anh của James Legge và nguyên tác, đổi ngay trên đầu trang sách.' : m.l === 'vi' ? 'Bản tiếng Việt nguyên văn.' : 'Bản tiếng Anh nguyên văn.') + (m.s === 'A' ? ' Bản tự do này còn thiếu phần hoặc là bản dịch cũ.' : '') : m.s === 'O' ? 'Tác giả hoặc nhà xuất bản cho đọc miễn phí ở trang của họ. Bạn tải về rồi thêm vào đây là đọc được trong phòng.' : m.s === 'P' ? 'Sách còn bản quyền nên chưa có sẵn. Bạn thêm file mình có, sách sẽ nằm đúng chỗ này.' : (m.s === 'N' ? 'Hiện chỉ có nguyên tác chữ Hán, chưa có bản tiếng Việt hay tiếng Anh nào được phép đưa vào.' : m.s === 'S' ? 'Nguyên tác đã tự do nhưng chưa có bản số hoá đáng tin.' : m.s === 'A' ? 'Bản tự do quá cổ, khó đọc nên chưa đưa vào phòng.' : 'Có bản tiếng Anh tự do nhưng chưa đưa được vào phòng.') + ' Bạn cũng có thể thêm file mình có.';
}
const tongueOf = dr => (dr.find(f => f.l === 'vi' && !f.big && !f.bad && !f.scan) ? 'Việt' : dr[0].l === 'fr' ? 'Pháp' : dr[0].l === 'vi' ? 'Việt' : 'Anh');
/* bring the pages from Drive if they are not here yet; false when the book cannot be opened now */
async function stock(n) {
  if (!needs(n)) return true; const e = $('#book .st'), on = !$('#book').hidden, tell = t => { if (on) e.textContent = t; else hint(t, 60000); };
  try { await bring(n, tell); delete fetched[n]; renew = n; find.again(); if (!on) hint(''); return true; } catch (x) { console.error(x); const t = x?.told ? x.message : 'Chưa đọc được file này từ Drive.'; if (readable(n)) { hint(t + (own.has(n) ? ' Tạm mở bản đang có trên máy.' : ' Tạm mở bản tiếng Anh.'), 9000); return true; } on ? e.textContent = t : hint(t, 9000); return false; }
}
const bookProgress = n => { const o = store.get('lib', {})[n]; if (!o?.b) return n === 1 && Object.keys(store.get('bins', {})).length ? .01 : 0; return Object.keys(o.b).length ? .01 : 0; };
const fetched = {}; const fetchBook = n => fetched[n] ||= loadBook(n).catch(e => { delete fetched[n]; throw e; });
let renew = 0; /* its text has just changed: the open copy is out of date */
async function ready(n) { if (reader.B?.n === n && renew !== n) return; renew = 0; const [b] = await Promise.all([fetchBook(n), notes.note(n)]); if (n === 1) await settle(b); await reader.setBook(b); for (const k in fetched) if (+k !== n) delete fetched[k]; store.set('last', n, false); $('#ptitle').textContent = `Cây của “${byNo[n].t}”`; grow.v = grow.to = reader.progress(); tree?.userData.set(n); }

/* the bookcase in front of the reader, and the next one along */
function rackTitle() { const k = sh.bayNow(), b = sh.bayInfo(sh.at.on, k); if (!b) return; const key = b.i + ''; if ($('#rackt').dataset.k === key) return; $('#rackt').dataset.k = key; $('#rackt b').textContent = b.t; $('#rackt span').textContent = `Tủ ${b.no} trên ${b.of}, ${b.n} cuốn`; }
const along = d => { if (busy || moving || held !== null) return; const of = sh.plan.bays.filter(b => b.r === sh.at.on).length, k = (sh.bayNow() + d + of) % of; nudge(null); if (sh.stand(sh.at.on, k)) go('shelf', aisle ? .9 : 1.7); rackTitle(); };
$('#rackp').onclick = () => along(-1); $('#rackn').onclick = () => along(1);
/* lead the reader to a book: into its room, up to its bookcase, and the book leans out a little */
async function leadTo(n) { if (busy || moving) return null; const p = sh.placeOf(n); if (!p) return null; if (held !== null) await putBack(); const bay = sh.plan.bays[p.bay]; if (!await toShelves(p.r, bay.no - 1, p.row)) return null; const s = sh.slotOf(n); if (!s) return null; sh.at.ts = sh.hold(sh.at.set.groups[sh.at.g].u.dot(s.at.clone().sub(sh.at.set.groups[sh.at.g].o))); sh.at.pin = [sh.at.ts, bay.no - 1]; near = null; nudge(s, .075); return s; }
/* bring any book to hand, from wherever we are */
async function fetchTo(n) {
  if (document.body.classList.contains('noroom') || !document.body.classList.contains('ready')) return openable(n) ? flat(n) : openOwn(n); if (busy || moving) return; if (openable(n) && (placed() || out[n])) { if (held !== null) await putBack(); if (aisle) await toRoom(aisle, false); return openHere(n); } const s = await leadTo(n); if (s) { await tween(calm ? .01 : .7, () => {}); take(s); } else if (openable(n)) openHere(n);
}
async function flat(n) { startSound(() => {}); if (!await stock(n)) return; try { await ready(n); } catch { return hint('Chưa tải được sách. Hãy thử lại.'); } $('#door').hidden = true; document.body.classList.add('reading', 'noroom'); reader.openPages(); }

async function take(s) {
  busy = true; hint(''); const n = s.n, off = s.shelf.off[s.i]; describe(n); if (readable(n)) fetchBook(n).then(b => held?.n === n && !b.scan && reader.wake(b.vi ? 'vi' : 'en', n)).catch(() => {}); await bk.cover(n); near = null; held = s; s.at.copy(s.shelf.slot(s.i).at);
  view.ty = view.tp = 0; const H = bk.size.H, sc = clamp(s.h / H, .8, 1.3); hand.s0 = V3(s.w / bk.size.T, s.h / H, s.h / H); hand.s1 = V3(sc * Math.min(1.25, s.w / bk.size.T / sc), sc, sc).multiplyScalar(1 / sc); hand.q = s.q; bk.group.scale.copy(hand.s0); bk.set(0); hand.home.copy(s.at); const from = s.at.clone().addScaledVector(s.out, -off); s.from = from; Object.assign(hand, pose(), { k: 0, m: aspect() > 1.2 ? 0 : -.09, yaw: .34, pit: .02, sway: 1 }); bk.group.visible = true; s.shelf.show(s.i, false); rustle(.45); $('#hud').classList.remove('in'); $('#rack').hidden = true;
  tween(1.5, e => light.dim = 1 - .58 * e); await tween(.5, e => hand.home.copy(from).addScaledVector(s.out, off + (.20 - off) * e), soft); tween(1.35, e => hand.k = e); await tween(.75, () => {}); card('#book', true); busy = false;
}
const restore = () => { if (held) { held.shelf.off[held.i] = 0; held.shelf.show(held.i, true); } held = null; };
async function putBack() {
  if (held === null || busy) return; busy = true; const s = held; card('#book', false); rustle(.35); const x0 = light.dim; tween(1.2, e => light.dim = x0 + (1 - x0) * e); $('#hud').classList.add('in'); $('#rack').hidden = view.at !== 'shelf';
  await tween(.95, e => hand.k = 1 - e); await tween(.4, e => hand.home.copy(s.from).addScaledVector(s.out, .20 * (1 - e)), soft); thud(.5); bk.group.visible = false; restore(); layOut(); busy = false;
}
$('#back').onclick = putBack;
const fit = () => { const st = innerHeight - 48 - 56 - 26; return .207 * bk.group.scale.y / (2 * Math.tan(cam.fov / 114.592)) * innerHeight / st; };
/* the open volume on the screen is a little broader than the one in the hands: they meet while one gives way to the other */
const broad = () => innerWidth < 1000 || aspect() < 1 ? 1 : Math.max(1, Math.min(innerWidth - 64, (innerHeight - 126) * 1.86, 1360) / (innerHeight - 130) / 1.52);
async function openHeld(aloud, direct) {
  const n = held === null ? 0 : noAt(held); if (!n || busy || !openable(n)) return; busy = true; $('#open').disabled = $('#hear').disabled = true; const got0 = await stock(n); $('#open').disabled = $('#hear').disabled = false; if (!got0) { busy = false; return; } const got = ready(n).then(() => 1, e => { console.error(e); return 0; }); card('#book', false); const a = { ...hand }, near = fit();
  tween(1.0, e => { hand.x = a.x * (1 - e); hand.y = a.y * (1 - e) - .01 * e; hand.yaw = a.yaw * (1 - e); hand.pit = a.pit * (1 - e); hand.sway = 1 - e; }); thud(.35);
  tween(1.5, e => bk.set(e)); setTimeout(() => rustle(1), calm ? 0 : 420); await tween(1.0, e => hand.d = a.d + (.46 - a.d) * Math.sin(e * Math.PI / 2) * .4); const d0 = hand.d;
  const x1 = bk.group.scale.x, x2 = x1 * broad(); await tween(.85, e => { hand.d = d0 + (near - d0) * e; bk.group.scale.x = x1 + (x2 - x1) * e; }); if (!await got) { busy = false; hand.d = a.d; Object.assign(hand, a); bk.set(0); card('#book', true); return hint('Chưa tải được sách. Kiểm tra mạng rồi thử lại.'); } document.body.classList.add('reading'); reader.openPages(); if (aloud) setTimeout(reader.listen, calm ? 0 : 500); $('#sndb').hidden = true; await tween(.5, () => {}); bk.group.visible = false; startAt = reader.readWords(); if (!aisle && home === 'fire') go('seat', 3.2); $('#rack').hidden = true; tween(2, e => light.dim = .42 + .43 * e); busy = false; seated(n); if (home !== 'fire' || aisle) { restore(); tweens.length = 0; light.dim = 1; canvas.classList.add('fade'); setTimeout(() => toRoom(home === 'fire' && aisle ? aisle : home, false, false).then(() => { canvas.classList.remove('fade'); seated(n); }), calm ? 0 : 400); }
}
$('#open').onclick = () => openHeld(false); $('#hear').onclick = () => openHeld(true); $('#add').onclick = () => openOwn(noAt(held));
/* a silent first word, so the browser lets the voice begin a moment later */
let startAt = 0;
/* closing a book: the reader says where it goes. A tap elsewhere keeps the book open */
let answer = null; function whereTo(n) {
  if (answer) { answer(null); return Promise.resolve(null); } reader.panels(); const f = $('#fold'), r = placed() ? place.here().room : 'fire', t = f.querySelector('[data-put=table]'), s = f.querySelector('[data-put=shelf]'), p = find.spot(n), full = !lay.roomFor(store.get('lib', {}), r, n);
  s.lastChild.textContent = p ? `${p.room}, tủ ${p.no}` : ''; t.firstChild.textContent = `Để trên ${lay.tableOf(r)}`; t.lastChild.textContent = full ? 'Bàn đã có năm cuốn, bạn cất bớt một cuốn trước' : 'Lần sau chạm vào là sách mở đúng trang'; t.disabled = full; f.hidden = false; $('#close').setAttribute('aria-expanded', 'true');
  return new Promise(ok => { const away = e => { if (!f.contains(e.target) && !$('#close').contains(e.target)) { e.stopPropagation(); e.preventDefault(); answer(null); } }; answer = v => { answer = null; f.hidden = true; $('#close').setAttribute('aria-expanded', 'false'); removeEventListener('pointerdown', away, true); ok(v); }; addEventListener('pointerdown', away, true); s.onclick = () => answer('shelf'); t.onclick = () => answer?.('table'); });
}
/* the page closes, the reader's seat comes back, and after real reading the table with the card of the day */
$('#close').onclick = async () => {
  if (document.body.classList.contains('noroom')) { margin.shut(); await reader.closePages(); document.body.classList.remove('reading', 'noroom'); $('#door').hidden = false; $('#door').classList.remove('gone'); return; }
  if (busy || moving) return; const n = reader.B.n, to = await whereTo(n); if (!to || busy || moving) return; const inRoom = placed(), room = inRoom ? place.here().room : 'fire'; jot(n, { lay: to === 'table' ? [room, Date.now()] : 0 }); const put = to === 'table' ? `Sách để trên ${lay.tableOf(room)}.` : 'Sách đã về kệ.';
  busy = true; margin.shut(); const read = (reader.readWords() - startAt) / 250, m = sit.closed(), k = Math.round(read * 10) / 10, first = reader.progress() >= .995 ? sit.award(n, room) : null, full = read >= .8 || m >= 3 || first; stay(read);
  if (inRoom || full) {
    thud(.7); if (inRoom) place.ROOMS[room].reading = false; else seatNow(); document.body.classList.remove('reading'); await reader.closePages(); if (full) await sit.farewell({ n, pages: read, table: to === 'table', first }); $('#sndb').hidden = false; $('#hud').classList.add('in');
    if (inRoom) { busy = false; grow.v = grow.to = reader.progress(); dressed(); const mine = myPlants().find(q => q.n === n); if (mine && room === 'glass') place.growPlant(mine, mine.p).catch(() => {}); hint(put + (first ? ' Cây của cuốn này nở hoa trong nhà kính.' : k <= 0 ? '' : room === 'glass' ? ` Bạn vừa đọc ${String(k).replace('.', ',')} trang. Cây của cuốn này đang lớn thêm.` : ` Bạn vừa đọc ${String(k).replace('.', ',')} trang. Cây trong nhà kính lớn thêm rồi.`)); return; }
    restore(); layOut(); const x0 = light.dim; tween(1.6, e => light.dim = x0 + (1 - x0) * e); const was = grow.v; go('plant', 2.8); grow.to = was; busy = false; setTimeout(() => { grow.to = reader.progress(); hint(put + (k > 0 ? ` Bạn vừa đọc ${String(k).replace('.', ',')} trang. Cây đang lớn thêm.` : '')); }, calm ? 0 : 1500); return;
  }
  hand.k = 1; hand.s0 = null; bk.group.scale.setScalar(1.1); bk.group.scale.x *= broad(); Object.assign(hand, { x: 0, y: -.01, d: fit(), m: aspect() > 1.2 ? 0 : -.076 * bk.group.scale.y, yaw: 0, pit: 0, sway: 0 }); bk.set(1); bk.group.visible = true; view.k = 1; view.p.copy(ST.seat.p); view.t.copy(ST.seat.t); view.from = null; view.yaw = view.pit = view.ty = view.tp = 0;
  document.body.classList.remove('reading'); await reader.closePages(); $('#sndb').hidden = false; const d0 = hand.d, x0_ = bk.group.scale.x; tween(1.1, e => bk.set(1 - e)); setTimeout(() => thud(.7), calm ? 0 : 950); await tween(1.15, e => { bk.group.scale.x = x0_ + (1.1 - x0_) * e; hand.d = d0 + (.52 - d0) * e; hand.yaw = .3 * e; });
  const x0 = light.dim; tween(1.6, e => light.dim = x0 + (1 - x0) * e); const was = grow.v; grow.to = was; go('plant', 2.8); grow.to = was; await tween(.9, e => { hand.y = -.01 - 1.9 * e; hand.pit = -.7 * e; }, t => t * t); bk.group.visible = false; restore(); layOut(); $('#hud').classList.add('in'); busy = false;
  setTimeout(() => { grow.to = reader.progress(); hint(put + (k > 0 ? ` Bạn vừa đọc ${String(k).replace('.', ',')} trang. Cây đang lớn thêm.` : '')); }, calm ? 0 : 1500);
};

/* ---------- plant ---------- */
function plantInfo() { const a = reader.pagesRead(), b = reader.pagesAll(), f = String(b).replace(/\B(?=(\d{3})+$)/g, '.'); $('#pinfo').textContent = a > 0 ? `Đã đọc ${a} trên ${f} trang. Cây này cũng đứng trong nhà kính, đọc trọn cuốn thì cây trưởng thành.` : `Sách dài ${f} trang. Mỗi trang đọc xong cây lớn thêm một chút, ở đây và cả trong nhà kính.`; }
$('#peek').oninput = e => { const p = reader.progress(); grow.to = p + (1 - p) * e.target.value / 100; };

/* ---------- ink, notes and the hour ---------- */
const on = reader.events; on.marks = () => notes.marks(reader.B.n); on.inked = g => notes.inked(reader.B.n, g); on.onReadFrom = i => reader.readFrom(i);
/* a tap on the colour a sentence already wears takes it off again */
on.onInk = (g, k, tap) => { const n = reader.B.n, h = tap && notes.inked(n, g[0]); if (h && h.k === k) { notes.drop(h); notes.keep(n); } else if (h) { h.k = k; h.u = Date.now(); notes.keep(n); } else { const l = notes.stroke(n, g, k); if (l.length) rustle(.35); if (k !== 'x' && !store.get('inktip', 0)) { store.set('inktip', 1, false); hint('Vết tô được giữ lại trên trang này. Chạm vào câu ấy để ghi chú hoặc đổi màu.', 7000); } } reader.ink(); };
on.onNote = g => margin.note(g[0]); on.onExplain = (g, near) => margin.explain(g[0], near); on.onWords = w => notes.today(w); notes.onArrive(() => reader.ink());
if (window.claude?.use) window.claude.use('sample').then(s => { notes.setAsk(s); dict.setAsk(s); }).catch(() => {});
/* a sitting of a chosen length ends with one stroke of a bell, never in the middle of a sentence's sound */
let due_ = 0, sitT = 0; const sits = () => $$('[data-sit]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.sit === due_)); $$('[data-sit]').forEach(b => b.onclick = () => { due_ = +b.dataset.sit; sits(); clearTimeout(sitT); if (!due_) return; hint(`Chuông sẽ điểm một tiếng sau ${due_} phút.`); const m = due_; sitT = setTimeout(() => { due_ = 0; sits(); if ($('#reader').hidden) return; bell(); hint(`Đã ${m} phút. Bạn đọc hết trang này rồi nghỉ cũng vừa.`, 9000); }, m * 6e4); }); sits();

/* a word held under the finger, and the journal */
on.onLook = (g, rect) => { dict.open(g, rect); if (!store.get('looktip', 0)) store.set('looktip', 1, false); }; on.shutLook = dict.shut;
/* from a marked sentence in the journal back to its page */
async function toMark(k, h) {
  if (!$('#reader').hidden) { if (reader.B?.n === k) return reader.visit(h); return; } if (busy || moving || !openable(k)) return; if (!document.body.classList.contains('ready') || document.body.classList.contains('noroom')) await flat(k);
  else if (held !== null && noAt(held) === k) await openHeld(false, true); else { if (held !== null) await putBack(); if (aisle) await toRoom(aisle, false); else if (!placed() && view.at !== 'seat') go('seat', 1.2); await openHere(k, true); } if (!$('#reader').hidden && reader.B?.n === k) reader.visit(h);
}
journal.wire(k => reader.B?.n === k && !$('#reader').hidden ? 0 : fetchTo(k), toMark); $('#jrr').onclick = () => journal.open(reader.B.n); $('#jrk').onclick = () => journal.open(noAt(held)); $('#jrb').onclick = () => { if (!busy && !moving) journal.open(); };

pick.wire({ read: n => fetchTo(n), lead: n => out[n] ? leadOut(n) : leadTo(n) }); $('#pickb').onclick = () => { if (!busy && !moving) pick.open(); }; lex.wire(toMark); for (const b of ['#lxb', '#lxr']) $(b).onclick = () => { if (!busy && !moving) { dict.shut(); lex.open(); } };

const REST = { shelf: 1, bridge: 1, scope: 1 }, roomName = r => place.ROOMS[r]?.name || 'Phòng đọc bên lò sưởi', chairs = () => placed() ? Object.entries(place.ROOMS[place.here().room].nodes).filter(([k]) => !REST[k]) : SPOTS.filter(([k]) => k === 'seat' || k === 'window');
sit.wire({ stage: reader.berth, settle: settleAll, canvas, draw, tween, jot, lift: lay.lift, newHour: place.newHour, progress: plantOf, where: () => placed() ? whereAmI() : ['fire', view.at === 'window' ? 'window' : 'seat'], seats: chairs, roomName, seatName: (r, k) => r === 'fire' ? (k === 'window' ? 'Bên cửa sổ' : 'Ghế bên lò sưởi') : place.ROOMS[r]?.nodes[k] || '',
  sitAt: async k => { if (!placed()) { seatNow(k); step(.016); return; } await place.enter(place.here().room, k); pv.yaw = pv.ty = 0; pv.pit = pv.tp = -.03; hear(); step(.016); }, flower: bloom.portrait, sound: { place: () => rustle(.4), lift: () => rustle(.45), strike, pour, write: scratch } });
notes.connect(); lex.connect(); sit.connect(); again.wire(lex.words, journal.model);
/* the hour moves on while the reader sits there */
setInterval(() => { if (!document.hidden && !document.body.classList.contains('gate')) hear(); }, 600000);

$('#fullb').hidden = !full.can; $('#fullb').onclick = () => { const o = !full.is(); store.set('full', o); o ? full.on() : full.off(); };
/* on a phone the five doors of the library wait behind one button */
const menu = o => { document.body.classList.toggle('menu', o); $('#menub').setAttribute('aria-expanded', o); }; $('#menub').onclick = e => { e.stopPropagation(); menu(!document.body.classList.contains('menu')); }; addEventListener('click', () => menu(false)); canvas.addEventListener('pointerdown', () => menu(false));
$('#sndb').onclick = () => { const o = !$('#snd').classList.contains('in'); card('#snd', o); $('#sndb').setAttribute('aria-expanded', o); };
$('#all').onclick = $('#findb').onclick = () => { if (!busy && !moving) find.open(); }; find.wire({ out: n => out[n] && { room: out[n].r === 'fire' ? 'Phòng đọc bên lò sưởi' : place.ROOMS[out[n].r].name, on: lay.spotOf(out[n]).on }, lead: n => out[n] ? leadOut(n) : leadTo(n), take: fetchTo, shelves: toShelves, list: () => openCatalogue(fetchTo) }); $('#ownb').onclick = () => openOwn();
wire(n => { delete fetched[n]; if (held !== null && noAt(held) === n) { describe(n); fetchBook(n); } }, n => { shutCatalogue(); if (held !== null && noAt(held) === n) openHeld(false); else fetchTo(n); });
addEventListener('keydown', e => { if (e.key !== 'Escape' || busy) return; if (!$('#rooms').hidden) return chooser(false); if (!$('#reader').hidden) $('#close').click(); else if (held !== null) putBack(); });

/* ---------- arriving ---------- */
/* the words at the door come one by one */
{ const mine = again.door(), [t, who, book] = mine ? [mine.t, mine.ti, `bạn tô ${mine.d}`] : next(), p = $('#word p'); if (mine) { $('#word').classList.add('own'); $('#word').lang = mine.l || 'vi'; } let i = 0; for (const line of t.split('\n')) { if (i) p.append('\n'); for (const w of line.split(' ')) { const s = document.createElement('span'); s.textContent = w; s.style.animationDelay = calm ? '0s' : `${.7 + i++ * .055}s`; p.append(s, ' '); } } $('#word footer').append(who, Object.assign(document.createElement('i'), { textContent: book })); }
/* two knocks, the leaves swing in, light falls down the steps, and the reader walks through them into the room */
let ahead = null; const seatOf = r => { const s = store.get('lib', {})[lately()]?.st; return s && s[0] === r && place.ROOMS[r]?.nodes[s[1]] ? s[1] : null; }, homeward = () => ahead ||= place.enter(home, seatOf(home)).catch(() => false);
/* one touch at the door leads back to the line where the reader stopped, in the seat they stopped in */
/* asked once on each device, in the room and never over a page */
async function arrive(on = 0) {
  if (entered || $('#enter').disabled) return; entered = true; setTimeout(reader.voices, 2500); if (store.get('full', true)) full.on(); startSound(() => hint('Không tải được tiếng lửa.')); $('#door').classList.add('gone'); const G = gate?.G, sp = on ? .6 : 1, wait = s => new Promise(r => setTimeout(r, calm ? 0 : s * 1000 * sp)), ui = () => { document.body.classList.remove('gate'); ['#hud', '#sndb', '#fullb', '#doorsb', '#jrb', '#findb', '#lxb', '#pickb'].forEach(k => $(k).classList.add('in')); row(); };
  view.p.set(0, 1.60, 3.36); view.t.set(0, 1.05, -2.6); view.k = 1; view.f = fovOf(ST.seat); if (on) { const s = store.get('lib', {})[on]?.st, r = s && (place.ROOMS[s[0]] || s[0] === 'fire') ? s[0] : home; if (r !== home) { home = r; ahead = null; store.set('room', r, false); if (r === 'fire') place.leave(); } } const away = home !== 'fire';
  if (G) { wait(.15).then(() => thud(.5)); wait(.42).then(() => thud(.55)); }
  const inside = away && await Promise.race([homeward(), new Promise(r => setTimeout(r, 15000))]); if (away && !inside) place.leave(); if (inside) { place.useRenderer(renderer); hear(); }
  if (G) {
    await wait(.75); creak(1.6); [.5, 1.1, 1.7].forEach((t, i) => wait(t).then(() => creak(1.3 - i * .3))); tween(1.6, e => light.exp = .5 + 1.05 * e); wait(.5).then(() => tween(3, e => light.lamp = e));
    tween(2.9 * sp, e => G.open = e, t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2); await wait(1.15); const on = underfoot(inside ? home : 'fire', place.here()?.node); [.35, .95, 1.5, 2.0].forEach((t, i) => wait(t).then(() => footstep(i < 2 ? 'stone' : on)));
    await tween(3.5 * sp, e => G.walk = e, t => { const s = t * t * (3 - 2 * t); return s * .55 + t * t * t * .45; }); wait(.3).then(() => thud(.8)); const g = gate; gate = null; cam.zoom = 1; cam.clearViewOffset(); if (inside) place.through(null); g.free();
  } else { tween(2.6, e => light.exp = .5 + 1.05 * e); wait(.9).then(() => tween(3, e => light.lamp = e)); document.body.classList.remove('live'); $('#front').style.opacity = 0; }
  $('#door').hidden = true; setTimeout(() => again.waiting().then(w => $('#jrb').classList.toggle('due', !!w)).catch(() => {}), 6000); if (inside) { lighten(); offerings(); dressed(); ui(); if (on) resumeAt(on); return; } if (on) { go('seat', 1.1); ui(); await tween(calm ? .01 : .9, () => {}); return resumeAt(on); }
  go('seat', 3.4); view.mid.set(.2, 1.5, 3.0); await wait(1.9); ui(); if (away) return hint('Chưa mở được phòng lần trước. Bạn đang ở bên lò sưởi.'); await wait(1.4); view.at === 'seat' && $('#reader').hidden && !placed() && hint('Kéo để nhìn quanh, chạm vào đồ vật để lại gần');
}
const resumeAt = async n => { await openHere(n); if (!$('#reader').hidden) reader.glow(); };
$('#door').addEventListener('click', e => { if (!e.target.closest('#flat,#again')) arrive(); });
/* at a desk the gate also opens to the keyboard */
addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && !entered && !$('#door').hidden && !/BUTTON|INPUT|TEXTAREA|A/.test(e.target.tagName)) { e.preventDefault(); arrive(); } });
/* reading never has to wait for the 3D room */
$('#again').onclick = () => location.reload();
$('#flat').onclick = () => { if (groups.length) openCatalogue(fetchTo); };
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); store.set('boot', 1, false); if (!$('#reader').hidden) return; $('#door').hidden = false; $('#door').classList.remove('gone'); document.body.classList.remove('live'); $('#word').hidden = $('#load').hidden = true; $('#doorline').hidden = false; $('#enter').hidden = true; $('#flat').hidden = $('#again').hidden = false; $('#doorline').textContent = 'Máy vừa hết bộ nhớ đồ hoạ. Tải lại để vào phòng với hình nhẹ hơn.'; });
setTimeout(() => { if (!document.body.classList.contains('ready')) $('#flat').hidden = false; }, 9000);
(async () => {
  const load = $('#load'); let shown = 0; const prog = k => { shown = Math.max(shown, k); load.setAttribute('aria-valuenow', Math.round(shown * 100)); load.style.setProperty('--k', shown); };
  store.set('boot', store.get('boot', 0) + 1, false); if (lite) pr = Math.min(pr, 1.75); let stage = 'đồ hoạ 3D';
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); renderer.toneMapping = THREE.AgXToneMapping; size();
    /* the front of the house stands there, alive, while the rooms behind it are made ready */
    let early = true, t0 = performance.now(); gate = await makeGate(renderer).catch(e => { console.warn(e); return null; }); if (gate) { gate.step(.016); gate.draw(renderer, false); document.body.classList.add('live'); const idle = n => { if (!early || !gate) return; gate.step(Math.min(.1, (n - t0) / 1000)); t0 = n; gate.draw(renderer, false); requestAnimationFrame(idle); }; if (!still) requestAnimationFrame(idle); }
    stage = 'sách'; await loadList(); let first = store.get('last', 1); if (!readable(first)) first = 1; await ready(first).catch(() => ready(1)); await sh.loadPlan(); stage = 'căn phòng'; R = await loadRoom(scene, renderer, k => prog(k * .94)); music.build(scene, R); bk = makeBook(R); scene.add(bk.group); R.heroes.forEach(h => h.removeFromParent()); await Promise.all([bk.cover(reader.B.n), sh.dressFire(scene, R)]); await layOut();
    stage = 'vẽ phòng'; tree = await makePlant(); tree.position.set(.77, .795, .50); await tree.userData.set(reader.B.n); scene.add(tree); grow.v = grow.to = reader.progress(); view.p.set(-.25, 1.62, 3.28); view.t.set(0, .95, -2.6); view.k = 1;
    bk.group.visible = true; step(.016); early = false; if (renderer.compileAsync) await renderer.compileAsync(scene, cam); renderer.render(scene, cam); bk.group.visible = false; renderer.render(scene, cam); draw(); prog(1); connect(() => { if ($('#reader').hidden) layOut(); reader.refresh(); grow.to = reader.progress(); sh.retrace(); });
    if (home !== 'fire') homeward().then(ok => { if (ok && !entered) { step(.016); place.draw(renderer); draw(); } }); store.set('boot', 0, false); document.body.classList.add('ready'); $('#enter').disabled = false; $('#flat').hidden = true;
    setTimeout(() => sit.ahead(home), still ? 0 : 9000); if (still) window.__tree = tree; if (still) window.__rr = { sit, ban, hour, music, lay, layOut, pickUp, leadOut, get out() { return out; }, get gate() { return gate; }, tweens, arrive, describe, step, draw, go, view, grow, take, ST, U, R, renderer, cam, light, hand, bk, reader, margin, notes, journal, dict, lex, store, openHere, toRoom, stroll, pv, place, chooser, sh, find, leadTo, toShelves, fetchTo, visit, get held() { return held; }, putBack, get busy() { return busy; }, enter() { gate = null; cam.zoom = 1; cam.clearViewOffset(); document.body.classList.remove('gate', 'live'); $('#door').hidden = true; entered = true; light.lamp = 1; light.exp = 1.55; $('#hud').classList.add('in'); row(); $('#sndb').classList.add('in'); $('#doorsb').classList.add('in'); $('#jrb').classList.add('in'); $('#findb').classList.add('in'); $('#lxb').classList.add('in'); $('#pickb').classList.add('in'); view.k = 1; view.at = 'seat'; view.p.copy(ST.seat.p); view.t.copy(ST.seat.t); } };
    else requestAnimationFrame(n => { last = n; loop(n); });
  } catch (e) {
    console.error(e); document.body.classList.remove('live'); $('#word').hidden = $('#load').hidden = true; $('#doorline').hidden = false; $('#enter').hidden = true; $('#flat').hidden = false;
    $('#doorline').textContent = renderer ? 'Phòng 3D chưa mở được. Bạn vẫn đọc được sách, hoặc thử tải lại phòng.' : 'Máy này chưa bật đồ hoạ 3D nên chưa vào phòng được. Bạn vẫn đọc được sách.';
    $('#why').textContent = `Lỗi ở bước ${stage}: ${e?.message || e}`; $('#why').hidden = $('#again').hidden = false;
  }
})();
