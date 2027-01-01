import * as THREE from 'three';
import { PROPS, part, build, setSurf, surfOf } from '../props.js';
import { surface, createPost, shimmer } from '../look.js';
import { MATERIALS } from '../materials.js';
import { createPeople } from '../people.js';
import { createCloth } from '../cloth.js';
import { createFire } from '../fire.js';
import { createBricks, BRICK } from '../bricks.js';
import { createInput } from '../input.js';
import { createQualityController, summarizeFrames } from './performance.js';
import { createClock } from './clock.js';
import { SpatialGrid } from './spatial.js';
import { addLoad, ballMass, driveResponse, loadOffset, starterAssist, pickupRange, growthMultiplier } from './physics.js';
import { createBodies, hasBody, ROOTS } from './bodies.js';
import { createGags } from './gags.js';
import { createShow, CHAOS } from './show.js';
import { createPowers, mouthful, POWERS } from './powers.js';
import { FEVER_TIME, feverAt, digest, chainWindow, chainWorth, nearlyBig } from './rewards.js';
import { up, slope, bankSlope, veer, curve, bend } from '../hill.js';
import { createVinyl, vinyl } from '../vinyl.js';
import { createSnowball, roll } from '../snowball.js';
import * as sfx from '../audio.js';

export function createGame(level) {
const $ = id => document.getElementById(id), canvas = $('game');
let seed = 7; const rng = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const L = level.layout(rng), MAX_BRICKS = 420;

const PHONE = matchMedia('(pointer: coarse)').matches;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: PHONE, powerPreference: 'high-performance' });
let pixel = Math.min(devicePixelRatio, PHONE ? 2.25 : 1.75); renderer.setPixelRatio(pixel);
renderer.info.autoReset = false;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, 0.1, L.long ? 4200 : 400);
const world = level.createWorld(scene, L, renderer), sand = world.ground, bricks = createBricks(scene, L.huts, L), input = createInput(canvas);

// ---------- Ball
const SEG = 36;
const ballMesh = new THREE.Mesh(build([part(new THREE.SphereGeometry(1, SEG * 2, 48), 0xffffff)], false), L.frozen ? createSnowball() : createVinyl());
{ const g = ballMesh.geometry, p = g.attributes.position, c = g.attributes.color, k = new THREE.Color();
  for (let i = 0; i < p.count; i += 3) { const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3;
    k.set(0xffffff); for (let j = 0; j < 3; j++) k.toArray(c.array, (i + j) * 3); }
  // Inflated panels with a welded seam between them, and a valve.
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), s = Math.abs(Math.sin((Math.atan2(z, x) + Math.PI) * 3)), k = Math.abs(y) > 0.965 ? 0.985 : 0.965 + 0.035 * Math.pow(Math.min(1, s * Math.sqrt(1 - y * y) * 2.2), 0.45); p.setXYZ(i, x * k, y * k, z * k); const f = 0.62 + 0.38 * Math.min(1, s * 9 * Math.sqrt(1 - y * y) + (Math.abs(y) > 0.965 ? 1 : 0)); for (let j = 0; j < 3; j++) c.array[i * 3 + j] *= f; }
  const soft = new Map(), key = i => [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 2000)).join(), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) { A.fromBufferAttribute(p, i); B.fromBufferAttribute(p, i + 1).sub(A); C.fromBufferAttribute(p, i + 2).sub(A); B.cross(C); for (let j = 0; j < 3; j++) { const k = key(i + j); (soft.get(k) || soft.set(k, new THREE.Vector3()).get(k)).add(B); } }
  const n = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) A.copy(soft.get(key(i))).normalize().toArray(n, i * 3); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); }
ballMesh.castShadow = ballMesh.receiveShadow = true; scene.add(ballMesh);
const ball = { x: L.start[0], y: L.start_r, z: L.start[1], r: L.start_r, grown: L.start_r ** 3, vx: 0, vy: 0, vz: 0, q: new THREE.Quaternion(0.35, 0, 0.2, 0.9).normalize(), squash: 0, lift: 0, pulse: 0, pulseV: 0, rush: 0, air: false, gnd: 0, punch: 0 };

// ---------- Objects
const post = createPost(renderer, scene, camera, level.sky);
world.setQuality?.(post.level);
// Anything between the camera and the ball gets a clean round window cut in it, so palms never hide the action.
const seeThrough = { uBall: { value: new THREE.Vector3() }, uR: { value: 1 } };
dissolve.n = 0;
function dissolve(m) {
  const base = m.onBeforeCompile, key = 'see' + dissolve.n++; m.customProgramCacheKey = () => key;
  m.onBeforeCompile = sh => {
    base?.call(m, sh); Object.assign(sh.uniforms, seeThrough);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSee;').replace('#include <project_vertex>', '#include <project_vertex>\nvSee = mvPosition.xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSee; uniform vec3 uBall; uniform float uR;').replace('void main() {', `void main() {
      float cutAt = 9.; if (-vSee.z < -uBall.z - uR * 2.7) { cutAt = length(vSee.xy / -vSee.z - uBall.xy / -uBall.z) * -uBall.z / uR; if (cutAt < 2.) discard; }`)
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1., .96, .86), smoothstep(2.09, 2.06, cutAt) * .85);');
  };
  return m;
}
// Pacing: the shells-and-buckets stage should be over in seconds, so small things count for more and people-sized things unlock early.
const sooner = n => (n < 0.31 ? n : n < 1.2 ? Math.max(0.3, n * 0.76) : n * 0.93), boost = (n, g) => g * (n < 0.45 ? 1.45 : n < 0.65 ? 1.0 : n < 0.96 ? 0.62 : 0.5);
const mat = surface({ vertexColors: true, side: THREE.DoubleSide }), ents = [], meshes = {}, colour = new THREE.Color();
const inst = (geo, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.castShadow = geo.boundingBox ? geo.boundingBox.max.y - geo.boundingBox.min.y > 0.16 : true; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m; };
const UP = new THREE.Vector3(0, 1, 0), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), eu = new THREE.Euler();
for (const h of bricks.huts) L.props.push({ type: 'roof', x: h.x, z: h.z, yaw: 0, up: h.top, hut: h });
for (const type in PROPS) {
  const T = PROPS[type], all = L.props.filter(p => p.type === type); if (!all.length || T.actor) continue;
  setSurf(surfOf(T)); const geo = T.geo(); setSurf(0); const b = geo.boundingBox, mesh = meshes[type] = inst(geo, all.length), fixed = /roof|tower|fence|line|net|arch|tent|stall|tub|bed|car$|phone|horse|picnic|mono|barrel|crate/.test(type);
  const half = [b.max.x, b.max.y, b.max.z], thin = Math.min(...half);
  all.forEach((p, i) => {
    const s = type === 'roof' ? p.hut.w / 4.4 : fixed ? 1 : 0.88 + rng() * 0.28, tint = new THREE.Color(T.tints[Math.floor(rng() * T.tints.length)]);
    const e = { T, type, mesh, i, tint, x: p.x, z: p.z, y: half[1] * s + (p.up || p.stack || 0), h: half[1] * 2 * s, hy: half[1] * s, half: half.map(h => h * s), long: Math.max(...half) * s, thin: thin * s, s, yaw: p.yaw, solid: hasBody(type, p), isGate: type === level.gateType, q: new THREE.Quaternion(), st: p.hidden ? 'hidden' : p.up ? 'roof' : 'idle', wob: 0, wt: 0, vy: 0, vx: 0, vz: 0, tum: 0, label: T.label, need: type === level.gateType ? L.goal - 0.06 : sooner(T.need), gain: boost(T.need, T.gain), foot: T.foot * s, dirty: true, phase: rng() * 9, scene: p.scene, rally: p.rally, hut: p.hutIndex, forTower: p.tower, sea: T.sea, heat: 0, burn: 0, char: 0, fit: 1 };
    if (T.sea) { e.y = e.hy - 0.12; e.floaty = 2.4; }
    if (p.rally) { e.ox = p.x; e.oz = p.z; }
    if (p.hut) { p.hut.roof = e; e.hutRef = p.hut; }
    e.col = tint.clone(); e.M = new Float32Array(16); mesh.setColorAt(i, tint); (mesh.owners ||= []).push(e); ents.push(e); if (p.lit) e.eternal = true;
    if (p.hangs) { e.towels = []; for (let k = 0; k < p.hangs; k++) e.towels.push({ k, x: p.x - 1.8 + k * 1.2, z: p.z }); }
  });
}
const crowd = createPeople(L.people, rng, scene, L.props.filter(p => p.type === 'dog').length, L.frozen); ents.push(...crowd.people);
for (const p of L.props) if (p.type === 'dog') { const T = PROPS.dog, s = 0.92 + rng() * 0.2; ents.push({ T, mesh: null, actor: 'dog', look: 0, dog: true, x: p.x, z: p.z, ox: p.x, oz: p.z, y: 0.31 * s, h: 0.62 * s, hy: 0.31 * s, half: [0.15, 0.31, 0.33], long: 0.36 * s, thin: 0.14, s, wx: s, wy: s, yaw: p.yaw, q: new THREE.Quaternion(), st: 'idle', wob: 0, wt: 0, vx: 0, vy: 0, vz: 0, tum: 0, label: T.label, need: sooner(T.need), gain: boost(T.need, T.gain), foot: T.foot, dirty: true, phase: rng() * 9, heat: 0, burn: 0, char: 0, fit: 1, run: 0, tint: new THREE.Color() }); }
for (const e of ents) if (e.T && !e.person && e.st !== 'hidden' && e.st !== 'roof' && !e.isGate) { e.T.count = (e.T.count || 0) + 1; e.T.eats = e.need; }
const benchmarkMode = new URLSearchParams(location.search).has('benchmark');
const stuck = [], bodies = createBodies({ L, sand, huts: bricks.huts, phone: PHONE });
const rules = level.createRules({ count: n => { tally[n] = (tally[n] || 0) + 1; toast(n); }, finishScene, respawn, retire, stuck, powers: () => powers, finale: () => { show.stop(); gags.clear(); powers.clear(); }, ball, banner: t => banner(t), uproot, bump, L, ents, world, sand, take, release, say, toast, blast, seat: (m, b) => gags.seat(m, b), openGate: () => bodies.flatten(), slow: t => { slowmo = t; }, shake: t => { shake = Math.max(shake, t); } });

// ---------- Cloth and fire
const cloth = createCloth(scene, dissolve(surface({ vertexColors: true, side: THREE.DoubleSide, fixed: 2 }))), fire = createFire(scene);
for (const line of ents.filter(e => e.towels)) line.towels = line.towels.map(t => { // washing on the line
  const tint = PROPS.towel.tints[(t.k + line.i * 2) % 4], e = { T: PROPS.towel, mesh: null, tint: new THREE.Color(tint), x: t.x, z: t.z, y: 1.1, hy: 0.85, h: 1.7, half: [0.45, 0.85, 0.05], long: 0.85, thin: 0.03, s: 1, yaw: 0, q: new THREE.Quaternion(), st: 'hang', wob: 0, wt: 0, vx: 0, vy: 0, vz: 0, tum: 0, label: 'Somebody’s good towel', need: 0.48, gain: 0.035, foot: 0.4, phase: rng() * 9, scene: 'laundry', heat: 0, burn: 0, char: 0, fit: 1 };
  e.cloth = cloth.add(tint, (x, y, v) => v.set(t.x + x * 0.95, 1.98 - y * 1.7, t.z + 0.02)); ents.push(e); return e; });
const grid = new SpatialGrid(4), fireGrid = new SpatialGrid(4), nearby = [], fireNearby = [], physicsStats = { candidates: 0, chainHits: 0, impacts: 0 };
const FLAMMABLE = ents.filter(e => e.T?.mat), burning = new Set(), CHAR = new THREE.Color(0x4d423e); let fireT = 0, ballHot = 0, smokeT = 0;
function ignite(e) {
  const M = MATERIALS[e.T?.mat]; if (!M || e.burn > 0 || e.char >= 1 || e.st === 'hidden' || burning.size > 60) return;
  e.burn = e.fuel = M.fuel * (0.8 + Math.random() * 0.4) * Math.min(1.6, 0.6 + e.long * 0.3); burning.add(e); sfx.whoosh();
  if (e.T.boom) fireworks(e);
}
function douse(e) { e.burn = 0; e.heat = 0; burning.delete(e); }
function tickFire(dt) {
  ballHot = 0; fireT -= dt; smokeT -= dt; const spread = fireT <= 0; if (spread) { fireT = 0.2; fireGrid.sync(FLAMMABLE, e => e.st !== 'hidden'); }
  const wet = rules.isWet(ball, 1); let hissed = false;
  for (const e of burning) {
    if (e.st === 'stuck') { if (wet) { douse(e); hissed = true; world.cloud(e.x, e.y, e.z, 2, 0.3, 1, [0xffffff], 2); continue; } ballHot++; }
    e.burn -= dt; const k = 1 - Math.max(0, e.burn) / e.fuel; if (k - e.char > 0.05 || e.burn <= 0) { e.char = Math.min(1, k); recolour(e); }
    if (e.burn <= 0) { burning.delete(e); continue; }
    if (smokeT <= 0 && Math.random() < 0.35) world.cloud(e.x, e.y + e.hy, e.z, 1, 0.12 + e.long * 0.12, 0.4, [0x8f8088, 0xa9989c, 0x75686f], 2);
    if (!spread) continue;
    const reach = 1.5 + e.long * 0.7;
    for (const o of fireGrid.query(e.x, e.z, reach, fireNearby)) { // heat its neighbours until they catch
      if (o.burn > 0 || o.char >= 1 || o.st === 'hidden') continue; const d = Math.hypot(o.x - e.x, o.z - e.z) - o.foot * 0.6; if (d > reach || Math.abs(o.y - e.y) > reach + 1.5) continue;
      const M = MATERIALS[o.T.mat]; o.heat += 330 * 0.2 * M.burn * (1 - Math.max(0, d) / reach) * (0.5 + Math.random()); if (o.heat > M.ignite) ignite(o);
    }
  }
  if (spread) for (const e of ents) if (e.eternal && e.st === 'stuck' && !wet) for (const o of stuck) if (o.T?.mat && o.char < 1 && !o.burn && Math.hypot(o.x - e.x, o.y - e.y, o.z - e.z) < 1.1 + ball.r * 0.3) { o.heat += 40; if (o.heat > MATERIALS[o.T.mat].ignite) ignite(o); }
  if (smokeT <= 0) smokeT = 0.12; if (hissed) { sfx.steam(); if (ballHot === 0) for (const e of stuck) if (e.eternal) e.eternal = false; }
}
function recolour(e) { if (e.cloth) cloth.paint(e.cloth, e.char); if (e.mesh) { e.col.copy(e.tint).lerp(CHAR, e.char * 0.9); } }
function drawFire(dt) {
  fire.begin(dt);
  for (const e of ents) if (e.eternal && e.st !== 'hidden') fire.flame(e.x, e.y + e.hy * 0.9, e.z, 0.5, e.phase);
  for (const e of burning) {
    const k = Math.min(1, e.burn / e.fuel * 2.5) * Math.min(1, (e.fuel - e.burn) * 1.5), n = Math.min(4, 1 + Math.floor(e.long * 1.3)), size = Math.min(2.6, 0.55 + e.long * 0.65) * (e.st === 'stuck' ? e.fit : 1) * k;
    for (let i = 0; i < n; i++) { const a = Math.sin(e.phase * 9 + i * 2.4), b = Math.cos(e.phase * 5 + i * 1.7); v1.set(a * e.half[0] * 0.75, b * e.half[1] * 0.5 + e.half[1] * 0.3, Math.sin(i * 4 + e.phase) * e.half[2] * 0.7).multiplyScalar(e.st === 'stuck' ? e.fit : 1).applyQuaternion(e.q); fire.flame(e.x + v1.x, e.y + v1.y, e.z + v1.z, size, e.phase + i); }
  }
  fire.end();
}
const rockets = [];
function fireworks(e) { if (e.boomed) return; e.boomed = true; for (let i = 0; i < 16; i++) rockets.push({ t: 0.2 + i * 0.32 + Math.random() * 0.2, e }); finishScene('fireworks'); }
function tickRockets(dt) {
  for (let i = rockets.length - 1; i >= 0; i--) { const k = rockets[i]; if ((k.t -= dt) > 0) continue; rockets.splice(i, 1);
    const c = [0xff4438, 0xffc21f, 0x35d0ff, 0xff6ad5, 0x7dff8a][Math.random() * 5 | 0]; world.burst(ball.x + (Math.random() - 0.5) * (6 + ball.r * 5), 2.5 + ball.r + Math.random() * (2 + ball.r * 1.5), ball.z - 2 - Math.random() * (4 + ball.r * 3), 0.035 + ball.r * 0.016, 6 + ball.r * 2.2, c); sfx.rocket(); shake = Math.max(shake, 0.25); }
}

// ---------- Speech bubbles
const says = Array.from({ length: 2 }, () => { const el = document.createElement('div'); el.className = 'say'; document.body.append(el); return { el, t: 0, e: null }; });
const MUFFLED = ['mmmph!', 'mmf mmf', 'hrrmmgh', 'mpphhh!', 'mmrrf?', 'hmmnnngh'];
const pick = a => a[Math.random() * a.length | 0];
function say(e, text, t = 1.3) { const s = says.find(s => s.t <= 0), on = e.st === 'stuck' || e.st === 'burp'; if (!s || says.some(o => o.t > 0 && (o.e === e || (on && o.on)))) return; s.e = e; s.t = s.max = t; s.on = on; s.el.textContent = text; s.w = s.el.offsetWidth; }

// ---------- Growing
const tally = {}; let toastT = 0, state = 'menu', beaten = false, clock = 0, shake = 0;
function toast(t) { if ($('toast').classList.contains('big')) return; $('toast').textContent = t; $('toast').style.opacity = 1; toastT = 1.6; }
function attach(e) {
  // Store where it hit in the ball's own frame, so it rolls with the ball for good.
  v1.set(e.x - ball.x, e.y - ball.y, e.z - ball.z); e.d = v1.length(); if (e.d < 1e-6) { v1.set(0,1,0); e.d=ball.r; } else v1.divideScalar(e.d);
  q1.copy(ball.q).invert(); e.dir = v1.clone().applyQuaternion(q1); e.lq = q1.clone().multiply(e.q);
}
// Every pickup kicks the whole ball outward like jelly; quick ones in a row climb a scale and count for more.
let combo = 0, comboT = 0, stage = 0;
let playT = 0, fever = 0, best = 0, fevers = 0, chain = 0;
function grow(g, small) {
  g *= (small ? 1 : growthMultiplier(ball.r)) * (ball.r > 0.75 ? 0.88 : 1) * chainWorth(combo, fever > 0); ball.pulseV += Math.min(1.5, (small ? 0.12 : 0.55) + g / ball.grown * 5); ball.belly = (ball.belly || 0) + g;
  if (small) { if (fever) comboT = Math.max(comboT, 0.5); return; }
  combo++; chain++; comboT = chainWindow(fever > 0); best = Math.max(best, combo); if (!fever && chain >= feverAt(fevers) && state === 'play' && !rules.active) startFever();
}
// Fever: a long enough chain earns eight seconds of everything counting double. Let it go quiet and it ends early.
function startFever() { fever = FEVER_TIME; fevers++; sfx.fever(); banner('FEVER'); document.body.classList.add('fever'); ball.pulseV += 2; world.burst(ball.x, ball.y + ball.r, ball.z, 0.03 + ball.r * 0.02, 3 + ball.r * 2.4, 0xffc21f); }
function endFever() { fever = 0; chain = 0; document.body.classList.remove('fever'); sfx.cool(); if (combo) toast(`${combo} in a row`); toastT = 2.4; }
function banner(text) { const s = $('stage'); s.textContent = text; s.classList.remove('on'); void s.offsetWidth; s.classList.add('on'); }

// ---------- Power-ups
const powers = createPowers({ scene, L, free: (x, z) => !bricks.huts.some(H => Math.abs(x - H.x) < H.w / 2 + 2 && Math.abs(z - H.z) < H.d / 2 + 2) && !grid.query(x, z, 1 + ball.r, nearList).some(e => e.need > 0.3 && e.st !== 'stuck' && Math.hypot(e.x - x, e.z - z) < e.foot + 0.9 + ball.r),
  onGet(k, p) {
    sfx.power(); banner(p.name); toastT = 2.4; tally['Power-ups'] = (tally['Power-ups'] || 0) + 1; ball.pulseV += 3; world.burst(ball.x, ball.y + ball.r, ball.z, 0.03 + ball.r * 0.018, 3 + ball.r * 2, p.color);
    if (k === 'rocket') { ball.vy = Math.sqrt(2 * 16 * (3.4 + ball.r * 2.6)); ball.air = true; ball.meteor = true; ball.squash = -0.25; sfx.rocket(); world.cloud(ball.x, 0.3, ball.z, 10, 0.25 + ball.r * 0.3, 2 + ball.r * 2, [0xffffff, 0xffe9b8], 0.8); if (rules.onGround(ball)) blast(ball.x, ball.z, ball.r * 3 + 2, 3); }
  },
  onEnd() { sfx.cool(); },
  burp(n) { const r = ball.r; sfx.burp(n); ball.pulseV += 3.5; shake = Math.max(shake, 0.25); say({ x: ball.x, y: ball.y + r * 0.6, z: ball.z, st: 'burp' }, ['BURP', 'Buuurp', 'Pardon', 'BRAAAP'][n - 1], 0.9); world.cloud(ball.x, r, ball.z, 12, 0.22 + r * 0.25, 3 + r * 3, [0xc9e88a, 0xe4f5b5], 0.5); if (rules.onGround(ball)) sand.ripple(ball.x, ball.z, Math.min(0.9, 0.12 + r * 0.2), 9 + r * 3, r * 6 + 3); blast(ball.x, ball.z, r * 5 + 3, 4.6 + r * 0.6, 0.75); },
});
// ---------- Surprises
const swirlList = [];
const show = createShow({ acts: level.show, scene, world, sand, L, ball, camera, blast, knock, release, sfx, shake: v => { shake = Math.max(shake, v); }, ducks: ents.filter(e => e.type === 'ducky'),
  alarm() { let n = 0; for (const e of grid.query(ball.x, ball.z, 14 + ball.r * 6, swirlList)) if (e.person && /idle|lie/.test(e.st) && n < 2) { n++; say(e, pick(TIDE), 2.2); } },
  swirl(x, z, R, power, top, dt) { for (const e of grid.query(x, z, R, swirlList)) { if (!e.b || e.isGate || e.st === 'stuck') continue; const dx = e.x - x, dz = e.z - z, d = Math.hypot(dx, dz) || 0.1, k = Math.max(0, 1 - d / (R + 0.5)); if (k <= 0) continue; if (e.mode2 !== 'free') { const root = ROOTS[e.type]; if (root === Infinity || (root && root > power * k * 0.6)) { e.wob = 1; e.wt = 0; e.dirty = true; continue; } if (k > 0.25) knock(e, -dz / d * 3, 3, dx / d * 3, 2); continue; } const f = 1 / Math.max(1, Math.sqrt(e.m)), a = power * dt * f * (0.5 + k); bodies.shove(e, (-dz / d * 1.5 - dx / d * 0.9) * a, (e.y < top ? 2.1 : 0.4) * a, (dx / d * 1.5 - dz / d * 0.9) * a, 0.6); } },
  onChaos(on) { document.body.classList.toggle('chaos', on); banner(on ? 'Chaos!' : 'Phew'); if (!on) { sfx.fanfare(); for (let i = 0; i < 4; i++) world.burst(ball.x + (i - 1.5) * (2 + ball.r), 3 + ball.r * 2, ball.z - 2, 0.05 + ball.r * 0.02, 5 + ball.r * 2, [0xff4438, 0xffc21f, 0x35d0ff, 0xff6ad5][i]); } } });
const TIDE = level.lines?.tide || ['Is it meant to do that?', 'Every single year.', 'My sandwiches!', 'I left my phone down there.', 'It’s only a paddle.', 'Save the crisps!'], AFLOAT = level.lines?.afloat || ['Mmm. Lovely.', 'Zzz', 'Five more minutes.', 'Best holiday yet.'];
// ---------- What the water does to everyone it reaches
let tideT = 0; const tideOut = [];
function tide(dt) {
  if (L.frozen) return; if ((tideT -= dt) > 0) return; const T = 0.1; tideT = T; const w = sand.water;
  for (const e of ents) {
    if (/stuck|hidden|roof|perch|topple|swim|hang|cling|towed/.test(e.st) || e.z > L.sea + 1 || e.hutted) { if (e.afloat && e.st === 'stuck') e.afloat = 0; continue; } const d = w.at(e.x, e.z); if (d < 0.03 && !e.afloat && !(e.soak > 0) && !(e.wet > 0)) continue; const f = w.flow(e.x, e.z), sp = Math.hypot(f.x, f.z); e.soak = d > 0.09 ? 1.2 : (e.soak || 0) - T;
    if (e.burn > 0 && d > 0.1) { douse(e); sfx.steam(); world.cloud(e.x, 0.5, e.z, 4, 0.3, 1.5, [0xffffff, 0xe8eef0]); }
    if (e.type === 'castle') { if (d > 0.07 && e.st === 'idle') crumbled.add(e); continue; }
    if (e.person) {
      if (e.st === 'buried') { if (d > 0.05 && Math.random() < 0.04) say(e, 'Glub.', 1.2); continue; }
      if (e.st === 'lie' || e.afloat) { if (e.afloat === undefined) { e.afloat = Math.random() < 0.65 ? 1 : 0; if (e.afloat) { if (Math.random() < 0.4) say(e, pick(AFLOAT), 2.4); } else { e.st = 'flee'; e.pose = null; e.y = e.hy; if (!e.b) bodies.add(e, 'led'); sfx.eek(e.pitch / 300); } } continue; }
      if (d > 0.24 && sp > 1.1 && e.st !== 'tumble' && Math.random() < 0.35) { knock(e, f.x * 1.1, 1.4 + sp * 0.3, f.z * 1.1, 1.6); continue; }
      if (d > 0.09 && sp > 0.35 && e.st === 'idle' && e.hut === undefined) { e.st = 'flee'; e.pose = null; e.y = e.hy; e.wob = 1; e.wt = 0; if (!e.b) bodies.add(e, 'led'); if (Math.random() < 0.5) sfx.eek(e.pitch / 300); if (Math.random() < 0.12) say(e, pick(TIDE), 1.8); }
      continue;
    }
    const root = ROOTS[e.type]; if (e.b && e.mode2 === 'rooted') { if (d > 0.1) { e.wob = Math.max(e.wob, 0.35); e.dirty = true; } if (root < 1.5 && d > 0.16 && sp > 1 && Math.random() < 0.12 * sp / root * 0.3) knock(e, f.x, 0.8, f.z, 0.8); }
    else if (e.b && e.mode2 === 'free') { if (e.b.isSleeping() && (sp > 0.25 && d > 0.04 || e.wet > 0) && bodies.seen(e.x - ball.x, e.z - ball.z)) { e.wet = 0; e.b.wakeUp(); } }
    else if (e.dog) { if (d > 0.08 && ball.r < e.need) { e.bolt = 0.6; e.mode = null; if (Math.random() < 0.1) sfx.bark(); } }
  }
}
// Whatever has no body of its own (towels, shells, people asleep) simply drifts.
function drift(e, dt) {
  const d = sand.water.at(e.x, e.z); if (d > 0.03) { const f = sand.water.flow(e.x, e.z), k = Math.min(1, d * 6); e.x += f.x * k * dt * 0.85; e.z += f.z * k * dt * 0.85; e.yaw += (f.x * 0.5 - f.z * 0.3) * k * dt * 0.5; e.dirty = true; } e.up = (e.up || 0) + ((d > 0.03 ? d + Math.sin(clock * 2.6 + e.phase) * 0.03 : 0) - (e.up || 0)) * Math.min(1, dt * 5);
}
// ---------- Poking: anyone with a finger can fling things at the ball
const pokeV = new THREE.Vector3(), pokeRay = new THREE.Raycaster(), flat = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
function poke(p) {
  let hit = null, bd = 1e9; const px = innerHeight / (2 * Math.tan(camera.fov * Math.PI / 360));
  for (const e of grid.query(ball.x, ball.z, 18 + ball.r * 12, swirlList)) { if (/stuck|hidden|perch|topple|hang|cling|towed/.test(e.st) || e.isGate || (!e.mesh && !e.person && !e.dog)) continue; bend(pokeV.set(e.x, e.y + (e.gy || 0), e.z)); const D = camera.position.distanceTo(pokeV); pokeV.project(camera); if (pokeV.z > 1) continue; const d = Math.hypot((pokeV.x * 0.5 + 0.5) * innerWidth - p.x, (-pokeV.y * 0.5 + 0.5) * innerHeight - p.y) - Math.min(70, e.long * 0.7 * px / D); if (d < 24 && d < bd) { bd = d; hit = e; } }
  if (!hit && p.tap) return false; const dot = document.createElement('i'); dot.className = 'poke'; dot.style.left = p.x + 'px'; dot.style.top = p.y + 'px'; document.body.append(dot); setTimeout(() => dot.remove(), 500);
  pokeRay.setFromCamera(pokeV.set(p.x / innerWidth * 2 - 1, 1 - p.y / innerHeight * 2, 0), camera); flat.constant = -up(ball.x, ball.z); const g = pokeRay.ray.intersectPlane(flat, new THREE.Vector3()); if (g) g.x -= veer(g.z);
  if (!hit) { if (g && g.z > L.wall && Math.hypot(g.x - ball.x, g.z - ball.z) < 60) { const r = 0.4 + ball.r * 0.25; if (sand.waterAt(g.x, g.z) > 0.03 || g.z > L.sea) { sfx.splash(0.4); world.puff(g.x, 0.1, g.z, 10, 0.06 + r * 0.05, 3, [0xffffff, 0xbdf3ee]); } else { sfx.crunch(0.5); sand.dent(g.x, g.z, r, r * 0.22); world.puff(g.x, 0.1, g.z, 6, 0.05 + r * 0.05, 2.4, [0xf0d8b0, 0xe3c7a0]); } blast(g.x, g.z, r * 2.5 + 0.8, 3); for (const H of bricks.huts) if (Math.abs(g.x - H.x) < H.w / 2 + 0.6 && Math.abs(g.z - H.z) < H.d / 2 + 0.8) bricks.punch(g.x, 0.8, g.z, 1, 0, -2); } return true; }
  tally['Things poked'] = (tally['Things poked'] || 0) + 1; world.burst(hit.x, hit.y + hit.hy + 0.1, hit.z, 0.03 + hit.long * 0.03, 2.4 + hit.long, pick([0xffc21f, 0xff6ad5, 0x35d0ff])); if (hit.dog) sfx.bark(); else if (hit.T?.mover === 'gull') sfx.squawk(); else if (/duck/.test(hit.type)) sfx.squeak(); else sfx.boing(1.5 / (0.7 + hit.long));
  if (hit.type === 'cart') gags.burst(hit); if (hit.type === 'castle') { crumbled.add(hit); return true; } if (hit.T?.boom) { ignite(hit); return true; }
  const dx = ball.x + ball.vx * 0.7 - hit.x, dz = ball.z + ball.vz * 0.7 - hit.z, d = Math.hypot(dx, dz) || 1, heavy = 1 / Math.max(1, Math.sqrt((hit.m || 0.2) * 0.7)), t = 0.55 + d * 0.035, k = Math.min(1, 16 / d) * heavy / t; if (hit.type === 'palm') shakeTree(hit); if (ROOTS[hit.type] > 5) { hit.wob = 1; hit.wt = 0; hit.dirty = true; return true; }
  if (hit.st === 'buried') { hit.scared = true; say(hit, 'Oi!', 1); return true; } if (hit.st === 'swim') { sfx.splash(0.5); hit.wob = 1; hit.wt = 0; return true; } if (hit.person) sfx.voice(hit.pitch * 1.3, 0.95, false);
  if (hit.solid || hit.person || hit.dog || hit.T?.mover) knock(hit, dx * k, (7.5 * t + 0.6) * Math.sqrt(heavy), dz * k, 4, true); else if (hit.st === 'idle') { hit.base = 'idle'; hit.st = 'fall'; hit.vy = 6; hit.vx = dx * k; hit.vz = dz * k; hit.tum = 8; hit.dirty = true; } return true;
}
// ---------- Nearly big enough: the next things on the menu shimmer and fidget, so there is always one more to go for.
let near = [], nearT = 0, target = null;
function unlight(e) { e.near = 0; e.dirty = true; if (e.st !== 'hidden') recolour(e); }
function tickNear(dt) {
  if ((nearT -= dt) > 0) return; nearT = 0.3; const on = state === 'play' && !rules.active, r = ball.r, R = 9 + r * 9, was = near; near = [];
  if (on) for (const e of grid.query(ball.x, ball.z, R, nearList)) if (e.mesh && !e.isGate && nearlyBig(e.need, r) && e.hut === undefined && !/stuck|hidden|roof|hang/.test(e.st) && !e.burn) { e.nd = Math.hypot(e.x - ball.x, e.z - ball.z); if (e.nd < R) near.push(e); }
  near.sort((a, b) => a.nd - b.nd).length = Math.min(near.length, 12); for (const e of near) if (!e.near) e.near = 1e-3;
  let rang = 0; for (const e of was) if (!near.includes(e) || !on) { const got = e.need <= r && e.st !== 'stuck' && e.st !== 'hidden' && e.nd < R; unlight(e); if (got && rang++ < 6) { world.burst(e.x, e.y + e.hy, e.z, 0.025 + r * 0.012, 1.6 + r, 0xffe14a); if (e.b && e.mode2 === 'free') knock(e, 0, 2.6, 0, 1.2); else { e.wob = 1; e.wt = 0; } } } if (rang) sfx.ding();
  target = null; if (on) for (const T of Object.values(PROPS)) if (T.count > 1 && !T.sea && T.eats > r && (!target || T.eats < target.eats)) target = T;
}
const nearList = [];
// The camera holds still while you swell, then a growth spurt throws it back and a new size of thing is on the menu.
function spurt(text) {
  const was = ball.r; ball.grown = Math.max(ball.grown, (was * 1.06) ** 3); ball.pulseV += 3.4; ball.rush = 1; shake = Math.max(shake, 0.16); sfx.spurt(stage);
  $('stage').textContent = text; $('stage').classList.remove('on'); void $('stage').offsetWidth; $('stage').classList.add('on'); $('size').classList.remove('jump'); void $('size').offsetWidth; $('size').classList.add('jump');
  world.puff(ball.x, ball.r * 0.4, ball.z, 34, 0.07 + was * 0.07, 4 + was * 4, [0xffffff, 0xffe9b8, 0xffc21f]); if (rules.onGround(ball)) sand.ripple(ball.x, ball.z, Math.min(0.8, 0.08 + was * 0.18), 8 + was * 3, was * 7 + 2);
  for (const e of ents) { // whatever just became edible jumps out of its skin
    if (!/idle|flee|lie/.test(e.st) || e.rally || e.sea || e.T?.sea || e.need > ball.r * 1.12 || e.need < (L.stages[stage - 2]?.[0] || 0) || PLANTED.has(e.T) || e.hut !== undefined) continue; const d = Math.hypot(e.x - ball.x, e.z - ball.z); if (d > was * 9 + 5) continue;
    if (e.b) { if (e.person || e.mode2 === 'free') knock(e, (Math.random() - 0.5) * 1.5, 3.2 + Math.random() * 1.6, (Math.random() - 0.5) * 1.5, 2.5); continue; } e.base = e.st; e.st = 'fall'; e.vy = 3 + Math.random() * 1.8; e.wob = 1; e.wt = 0; }
}
// Scenes: enough of one gets rolled up and it is logged as a complaint.
let complaints = 0; const SCENES = L.scenes, SCENE_N = Object.keys(SCENES).length;
function finishScene(id) { const s = SCENES[id]; if (!s || s.done) return; s.done = true; complaints++; toast(s.title); toastT = 3; $('toast').classList.add('big'); sfx.fanfare(); }
function wreck(e) { const s = SCENES[e.scene]; if (!s || s.done) return; s.n = (s.n || 0) + 1; if (s.n >= (s.need || 1) && !(e.scene === 'fireworks' && !e.T?.boom) && !(e.scene === 'volley' && e.rally)) finishScene(e.scene); }
// Throw something that was hidden (planks, roof pieces, a man on a toilet) into the world.
function release(e, x, y, z, vx, vy, vz) { e.x = x; e.y = y; e.z = z; e.vx = vx; e.vy = vy; e.vz = vz; e.st = 'fall'; e.tum = e.person ? 0 : 4 + Math.random() * 6; e.dirty = true; e.yaw = Math.random() * 6; e.hut = undefined; grid.update(e); if (e.person || e.solid) { orient(e); e.st = 'idle'; knock(e, vx, vy, vz, 3, true); } }
function clothOn(e) { // a towel stops being a board and becomes a towel
  if (!e.cloth) { q2.setFromEuler(eu.set(0, e.yaw, 0)); e.cloth = cloth.add(e.tint, (x, y, v) => v.set(x * 0.95, 0, (y - 0.5) * 1.75).applyQuaternion(q2).add(v2.set(e.x, 0.05, e.z))); if (e.cloth && e.char) cloth.paint(e.cloth, e.char); }
  if (e.cloth) { cloth.stick(e.cloth, e.dir); e.cloth.gone = () => { e.cloth = null; }; }
}
function orient(e) {
  if (!e.custom) { const w = e.wob * Math.sin(e.wt * 22) * 0.3; e.q.setFromEuler(eu.set(e.st === 'lie' ? -1.57 : e.st === 'flee' ? 0.18 : w + (e.tx || 0), e.yaw, w * 0.8, 'YXZ')); if (e.gx || e.gz) { const f = PLANTED.has(e.T) ? 1.3 : e.person ? 0.5 : 1; e.q.premultiply(q2.setFromUnitVectors(UP, v1.set(-e.gx * f, 1, -e.gz * f).normalize())); } }
}
// Everything that gets knocked about goes through here. People tumble, rooted things tear out of the sand.
const wakeList = [], blastList = [];
function knock(e, vx, vy, vz, spin = 2, set = false) {
  if (e.st === 'stuck' || e.st === 'hidden' || e.st === 'roof' || e.towels || /cling|towed/.test(e.st)) return;
  if (e.type === 'castle') { crumbled.add(e); return; }
  if (e.person || e.dog || e.T?.mover) { if (e.st === 'swim' || e.st === 'buried' || e.st === 'perch') return; if (e.st !== 'tumble') { if (e.person && e.st === 'lie') { e.y = Math.max(e.y, 0.3); } e.st = 'tumble'; e.mode = null; e.down = 0; if (e.person && Math.random() < 0.5) sfx.voice(e.pitch * 1.25, 0.9, false); } e.down = 0; }
  else if (ROOTS[e.type] === Infinity) { e.wob = 1; e.wt = 0; return; }
  const was = e.mode2 === 'free'; bodies.free(e); if (set) e.b.setLinvel({ x: vx, y: vy, z: vz }, true); else bodies.shove(e, vx, vy, vz, 0);
  const k = Math.min(9, spin * 1.4 / Math.max(0.4, Math.min(1.6, e.long))), l = Math.hypot(vx, vz) || 1; e.b.setAngvel({ x: vz / l * k + (Math.random() - 0.5) * k * 0.6, y: (Math.random() - 0.5) * k, z: -vx / l * k + (Math.random() - 0.5) * k * 0.6 }, true);
  if (!was && ROOTS[e.type]) { sand.dent(e.x, e.z, 0.35 + e.foot * 0.3, 0.12); world.puff(e.x, 0.1, e.z, 10, 0.08 + e.long * 0.03, 2.5, [0xf6d79c, 0xe3c7a0]); sfx.crunch(0.5); }
  }
function blast(x, z, R, power, up = 0.7) {
  for (const e of grid.query(x, z, R, blastList)) { if (!e.b || e.isGate || e.y - e.hy > 2.5) continue; /* already flying */ const dx = e.x - x, dz = e.z - z, d = Math.hypot(dx, dz) || 0.1, k = Math.max(0, 1 - d / R) * power, root = ROOTS[e.type]; if (k < 0.4 || (root && e.mode2 === 'rooted' && k * 0.9 < root)) { if (k > 0.2) { e.wob = 1; e.wt = 0; e.dirty = true; } continue; } const f = 1 / Math.max(1, Math.sqrt(e.m * 0.8)); knock(e, dx / d * k * f, k * up * f * (0.8 + Math.random() * 0.5), dz / d * k * f, 2 + k * 0.4); }
}
function crumbleCastle(e) { sfx.crunch(0.8); world.cloud(e.x, 0.4, e.z, 10, 0.4, 2.4, [0xf0d8b0, 0xe3c7a0, 0xf6e3bd], 0.6); world.puff(e.x, 0.4, e.z, 26, 0.09, 3.2, [0xf0d8b0, 0xe3c7a0]); sand.heap(e.x, e.z, 0.75 * e.s, 0.34 * e.s); bodies.remove(e); grid.remove(e); e.st = 'hidden'; e.dirty = true; }
// Something touched something, hard enough to matter. j = the shove between them (mass x speed).
let thudT = 0;
function hit(e, by, j) {
  physicsStats.impacts++;
  if (e.brick) return; const v = j / Math.max(0.02, e.m || 1), hx = by.ball ? ball.vx : by.vx || 0, hz = by.ball ? ball.vz : by.vz || 0;
  if (by.ground) { // landing: a crater to match
    if (e.mode2 !== 'free') return; if (v > 2.2 && e.z < L.sea + 1) { sand.dent(e.x, e.z, Math.min(2.4, Math.max(0.2, e.foot * 0.9)), Math.min(0.34, 0.02 + v * 0.011 * (0.5 + Math.min(1.8, e.long)))); world.puff(e.x, 0.08, e.z, Math.min(9, 2 + v * e.long | 0), 0.04 + e.long * 0.04, 1.2 + v * 0.25, [0xf0d8b0, 0xe3c7a0]); } if (v > 3 && thudT <= 0) { sfx.thud(Math.min(0.6, 0.12 + e.m * 0.2)); thudT = 0.07; } return; }
  if (thudT <= 0 && j > 0.12) { sfx.thud(Math.min(0.5, 0.12 + j * 0.12)); thudT = 0.06; }
  if (by.ball) { ball.squash = Math.max(ball.squash, Math.min(0.14, j * 0.05)); if (e.eternal && !ballHot && ball.r > 0.7) shake = Math.max(shake, 0.1); }
  if (by.bs && j > 1.6 && e.mode2 === 'free') bricks.punch(e.x, e.y, e.z, Math.min(1.1, 0.25 + j * 0.12 + e.long * 0.3), e.vx, e.vz);
  if (e.type === 'castle' && j > 0.1) { crumbled.add(e); return; }
  if (e.T?.boom && j > 3) ignite(e);
  if ((e.person || e.dog || e.T?.mover) && e.mode2 === 'led' && j > (by.ball ? 0.55 : 0.3)) { const k = Math.min(6.5, 1.2 + j * 1.6), l = Math.hypot(hx, hz) || 1; knocked.push([e, hx / l * k, 1.6 + k * 0.35, hz / l * k, 3]); return; }
  if (e.type === 'palm' && j > 0.5) shakeTree(e);
  const root = ROOTS[e.type]; if (root && e.mode2 === 'rooted') { e.wob = 1; e.wt = 0; e.dirty = true; if (j > root) { const l = Math.hypot(hx, hz) || 1, k = Math.min(5, j / Math.max(0.2, e.m) * 0.7); knocked.push([e, hx / l * k, 0.6 + k * 0.2, hz / l * k, 1.6]); } }
  if ((by.burn > 0 || by.eternal) && e.T?.mat && !e.burn && e.char < 1) { e.heat += 60; if (e.heat > MATERIALS[e.T.mat].ignite) ignite(e); }
}
const knocked = [], crumbled = new Set();
// Loose things flatten, plough and pile up sand as they go.
function traces(e, floor) {
  if (e.brick || !e.awake || e.wet > 0.2 || e.z > L.sea + 1 || e.y - floor > e.long * 1.05) return; const sp = Math.hypot(e.vx, e.vz); if (sp < 0.7) return;
  if ((e.trail = (e.trail || 0) + sp / 60) < Math.max(0.12, e.foot * 0.3)) return; e.trail = 0; const w = Math.max(0.14, Math.min(0.9, e.foot * 0.55)); sand.dent(e.x, e.z, w, Math.min(0.09, 0.018 + e.m * 0.02 + e.long * 0.012));
  if (sp > 2.5 && Math.random() < 0.5) world.puff(e.x, floor + 0.05, e.z, 1, 0.04 + e.long * 0.03, 0.8 + sp * 0.15, [0xf0d8b0, 0xe3c7a0]);
}
// One tick of the shared world, with the ball as part of it.
function physics(dt, from) {
  thudT -= dt; const out = bodies.step(dt, ball, from, ballMass(ball) * powers.fx.clout, stuck, hit, ball.r * powers.fx.reach * rush()), dx = out.x - ball.x, dz = out.z - ball.z;
  if (Math.abs(dx) + Math.abs(dz) > 1e-4) { const wx = (ball.x - from.x) / dt, wz = (ball.z - from.z) / dt; ball.vx += out.vx - wx; ball.vz += out.vz - wz; ball.x = out.x; ball.z = out.z; }
  if (out.y > ball.y + 0.015) { ball.y = Math.min(out.y, ball.y + 6 * dt); if (ball.air) ball.vy = Math.max(ball.vy, 0); ball.perched = true; }
  for (const k of knocked) knock(...k); knocked.length = 0; for (const e of crumbled) if (e.b) crumbleCastle(e); crumbled.clear();
  // Wedged? Lean on it for a moment and something gives: the wall behind, or whatever is in the way.
  if (Math.hypot(ball.ix || 0, ball.iz || 0) > 0.5 && !ball.air && Math.hypot(out.x - from.x, out.z - from.z) < dt * 0.5) ball.jam = (ball.jam || 0) + dt; else ball.jam = Math.max(0, (ball.jam || 0) - dt * 2);
  if (ball.jam > 0.7) { ball.jam = 0; const r = ball.r, x = ball.ix, z = ball.iz; ball.squash = 0.16; shake = Math.max(shake, 0.2); sfx.thud(0.6); if (r >= BRICK.need) for (const d of [1.1, 1.8]) bricks.punch(ball.x + x * r * d, r, ball.z + z * r * d, r * 0.9, x * 4, z * 4);
    for (const e of grid.query(ball.x, ball.z, r * 1.5 + 1, wakeList)) if (e.b && !e.isGate && e.m < ballMass(ball) * 1.5 && ((e.x - ball.x) * x + (e.z - ball.z) * z) > -0.2) { const side = Math.sign((e.x - ball.x) * -z + (e.z - ball.z) * x) || 1; knock(e, x * 2.5 - z * side * 2.5, 3.2, z * 2.5 + x * side * 2.5, 2); } }
  bodies.read(dt, clock, traces);
  // The bank of sand in front of the ball carries whatever is lying in it.
  const sp = Math.hypot(ball.vx, ball.vz); if (!ball.air && sp > 0.6 && rules.onGround(ball)) { const r = ball.r, R = r * 1.75 + 0.3; for (const e of grid.query(ball.x, ball.z, R, wakeList)) { if (!e.b || e.mode2 !== 'free' || (e.person && e.st !== 'tumble')) continue; const ex = e.x - ball.x, ez = e.z - ball.z, d = Math.hypot(ex, ez) || 0.1, ahead = (ex * ball.vx + ez * ball.vz) / (d * sp); if (d > R || ahead < -0.2 || e.y - e.thin > r) { if (d < r * 1.3 + e.foot) e.b.wakeUp(); continue; } e.b.wakeUp(); const k = (1 - d / (R + e.foot)) * (0.4 + 0.6 * ahead) * Math.min(1, r / Math.max(0.2, e.long)) * dt * (r >= e.need ? 7 : 11); bodies.shove(e, (ball.vx * 0.8 + ex / d * sp * 0.5) * k, sp * 0.3 * k, (ball.vz * 0.8 + ez / d * sp * 0.5) * k, 0.8); } }
}
// Whole buildings. They bring their occupants.
function uproot(it) {
  ball.grown = (Math.cbrt(ball.grown) + it.gain * 0.85) ** 3; ball.pulseV += it.big ? 2.2 : 0.4; ball.squash = Math.max(ball.squash, it.big ? 0.12 : 0.03); combo++; comboT = 1.4; best = Math.max(best, combo); tally[it.label] = (tally[it.label] || 0) + 1; toast(it.label);
  if (it.wall) { sfx.crunch(1); return; } if (it.big) { sfx.boing(0.45); sfx.crash(); shake = Math.max(shake, 0.5); if (it.folk?.length) for (let i = 0; i < Math.min(3, it.folk.length); i++) setTimeout(() => sfx.eek(0.8 + Math.random() * 0.7), i * 130); } else { sfx.pop(ball.r, combo, 0.1); if (it.cry === 'baa') sfx.baa(); else if (it.cry === 'moo') sfx.moo(); else if (it.cry === 'horn') sfx.horn(); }
}
function bump() { sfx.thud(1); sfx.boing(0.7); shake = Math.max(shake, 0.35); ball.squash = 0.14; }
function take(e) {
  if (e.st === 'stuck' || /cling|towed/.test(e.st) || gags.hold(e)) return;
  { const sp = Math.hypot(ball.vx, ball.vz), k = Math.min(1, e.long / ball.r) * Math.min(1, sp / 4); if (k > 0.25 && state === 'play') for (const o of grid.query(e.x, e.z, e.foot + 0.5 + ball.r * 0.4, blastList)) { // whatever it was touching gets the rest of the bump
    if (o === e || !o.b || o.isGate || o.m > ballMass(ball) * 2) continue; const root = ROOTS[o.type]; if (root && o.mode2 === 'rooted' && root > ballMass(ball) * sp * 0.5) continue; const dx = o.x - e.x, dz = o.z - e.z, d = Math.hypot(dx, dz) || 0.1; if (o.mode2 === 'free' && o.st !== 'tumble' && Math.hypot(o.vx || 0, o.vz || 0) > sp * 0.7) continue; knock(o, ball.vx * 0.75 * k + dx / d * sp * 0.35 * k, (1 + sp * 0.3) * k * (0.7 + Math.random() * 0.6), ball.vz * 0.75 * k + dz / d * sp * 0.35 * k, 2.5); } }
  grid.remove(e);
  if (e.mode2 !== 'free' || !e.b) { orient(e); if (e.gy) e.y += e.gy; } if (e.b) bodies.wake(e.x, e.z, e.foot + 1.2, grid.query(e.x, e.z, e.foot + 1.2, wakeList)); bodies.remove(e);
  attach(e); addLoad(ball, e); stuck.push(e); e.st = 'stuck'; e.fit = Math.min(1.5, ball.r * 1.15 / e.long); if (e.near) { near = near.filter(o => o !== e); unlight(e); } if (e.need > ball.r && !e.isGate) { sfx.squelch(); shake = Math.max(shake, 0.2); } grow(e.isGate || rules.active ? e.gain : mouthful(e.gain, e.need, ball.r, ball.grown) * (powers.fx.pull ? 0.55 : 1)); sfx.pop(ball.r, combo, e.gain / ball.grown);
  const key = e.person ? 'Very upset people' : e.T === PROPS.towel ? 'Towels' : e.label; tally[key] = (tally[key] || 0) + 1; toast(e.label); wreck(e);
  world.puff(e.x, Math.min(e.y, ball.r), e.z, e.gain > 0.1 ? 10 : 4, 0.05 + ball.r * 0.05, 1.5 + ball.r, [0xffe9b8, 0xffffff, 0xffc21f]);
  if (e.T === PROPS.towel) clothOn(e);
  if (/duck/.test(e.type || '')) sfx.squeak(0.8 + Math.random() * 0.6); else if (e.dog) sfx.bark(); else if (e.T?.mover === 'gull') sfx.squawk(); else if (e.type === 'boots' || e.type === 'loo') sfx.fart();
  if (e.towels) for (const t of e.towels) if (t.st === 'hang') take(t);
  if (e.eternal) toast('Now it’s on fire'); else if (ballHot && e.T?.mat && Math.random() < 0.3) ignite(e);
  if (e.T?.boom) ignite(e);
  rules.onPickup(e); gags.taken(e);
  if (e.person) { if (!sfx.classicScream()) sfx.voice(e.pitch * 1.3, 0.9, false); e.next = 0.5 + Math.random(); if (e.lines && Math.random() < 0.3) say(e, pick(e.lines), 1.8); }
  if (e.T && e.gain >= 0.3) { sfx.thud(); shake = 0.35; }

}
// A long run is stocked as you go: whatever you have left behind turns up again further down, wearing a different size.
function retire(e) { if (e.st === 'stuck') { const i = stuck.indexOf(e); if (i >= 0) stuck.splice(i, 1); } if (e.near) { near = near.filter(o => o !== e); unlight(e); } if (e.burn > 0) douse(e); bodies.remove(e); grid.remove(e); e.st = 'hidden'; e.dirty = true; }
function respawn(e, x, z, yaw, { k = 1, pose = null, scene, pop = true, pace } = {}) {
  retire(e); const b = e.b0 ||= { s: e.s, hy: e.hy, h: e.h, long: e.long, thin: e.thin, foot: e.foot, need: e.need, gain: e.gain, half: [...(e.half || [])] };
  if (!e.person) { Object.assign(e, { s: b.s * k, hy: b.hy * k, h: b.h * k, long: b.long * k, thin: b.thin * k, foot: b.foot * k, need: k === 1 ? b.need : b.need * k ** 0.85, gain: b.gain * k ** 2, half: b.half.map(v => v * k) }); }
  Object.assign(e, { x, z, yaw, y: e.hy, vx: 0, vy: 0, vz: 0, wob: 0, wt: 0, tum: 0, tx: 0, gx: 0, gy: 0, gz: 0, rise: 0, y0: undefined, soak: 0, shock: 0, gagged: false, custom: false, burn: 0, char: 0, heat: 0, slow: 0, mount: undefined, hang: undefined, chain: undefined, gaze: 0, gawk: 0, stroll: false, down: 0, mode: null, pose, scene, pace, st: 'idle', fit: 1, up: 0, treat: 0, shed: 0, reading: false, shy: pop ? 1 : 0, dirty: true, far: false, hut: undefined });
  recolour(e); orient(e); if (e.person || e.solid) { bodies.add(e, e.person || e.T?.mover ? 'led' : ROOTS[e.type] ? 'rooted' : 'free'); if (e.mode2 === 'free') e.b.sleep(); } grid.update(e); return e;
}
const brickApi = {
  loose(b, spin) { b.brick = true; b.long = 0.31; b.thin = 0.15; b.foot = 0.3; b.need = BRICK.need; bodies.add(b, 'free'); b.b.setLinvel({ x: b.vx, y: b.vy, z: b.vz }, true); b.b.setAngvel({ x: b.vz * spin, y: (Math.random() - 0.5) * 2, z: -b.vx * spin }, true); }, drop(b) { bodies.remove(b); },
  take(b) { attach(b); addLoad(ball, b, 0.025); grow(BRICK.gain, true); sfx.crunch(0.8); tally.Bricks = (tally.Bricks || 0) + 1; if (Math.random() < 0.15) world.puff(b.x, b.y, b.z, 2, 0.14, 3, [b.H.color, 0xffe9cf]); if (bricks.stuck.length > MAX_BRICKS) bricks.hide(bricks.stuck.shift()); },
  ground: (x, z) => sand.height(x, z),
  land(b) { if (b.hit > 3) sand.dent(b.x, b.z, 0.3, Math.min(0.09, b.hit * 0.009)); if (Math.random() < 0.1) { sfx.crunch(0.5); world.puff(b.x, 0.1, b.z, 2, 0.13, 2, [0xffe9cf]); } },
  crumble(H, n) { world.cloud(H.x + (Math.random() - 0.5) * H.w, 0.4, H.z + (Math.random() - 0.5) * H.d, Math.min(14, 3 + n / 3), 0.55, 4, [0xffe9cf, H.color, 0xf3d3b0], 0.8); sfx.crunch(1); shake = Math.max(shake, Math.min(0.4, n * 0.02)); },
  roof(e) { e.st = 'fall'; e.vy = 0; e.spin = 0.25; },
};

dissolve(mat); dissolve(bricks.material);

// ---------- Ball movement
// The big finish: it creaks, it leans, it goes. In slow motion.
let slowmo = 0, hopNext = false;

function moveBall(dt) {
  const from = { x: ball.x, y: ball.y, z: ball.z };
  const i = input.read(), r = ball.r, fx = powers.fx, top = (rules.wide ? 18 + r * 1.6 : 5.4 + r * 3.1) * (1 + ball.rush * 0.15) * fx.speed * (fever ? 1.1 : 1), playing = state === 'play' && !rules.active, ix = playing ? i.x : 0, iz = playing ? i.z : 0;
  ball.ix=ix; ball.iz=iz;
  const ice = L.ice && !ball.air && ball.z > L.wall ? Math.min(1, Math.max(0, L.ice(ball.x, ball.z) * 6)) : 0, wet = rules.isWet(ball) ? 0.55 : 1 + ice * 0.3, response = driveResponse(ball) * (1 - ice * 0.74), k = 1 - Math.exp(-dt * (ix || iz ? 3 : 1.6) * response * fx.speed * (ball.air ? ball.meteor ? 0.7 : 0.3 : 1));
  if (!ball.air) { const offset = loadOffset(ball, v1); const rate = Math.min(1, Math.hypot(ball.vx, ball.vz)); ball.vx += offset.x * dt * 1.6 * rate; ball.vz += offset.z * dt * 1.6 * rate; }
  ball.ice = ice; if (ice > 0.5 && !ball.onIce) { sfx.whoosh(); if (Math.random() < 0.5) sfx.boing(1.6); } ball.onIce = ice > 0.5;
  if (L.expect && playing && !ball.air && !rules.inTown) { const ds = Math.hypot(ball.vx, ball.vz) * dt, want = L.expect(ball.z); ball.grown *= Math.exp(ds * (ball.r < want ? 0.0075 + 0.05 * Math.min(1, want / ball.r - 1) : 0.0022)); } // a snowball gathers snow, and never arrives at the bottom small
  if (rules.isWet(ball) && !ball.wasWet) { sfx.splash(Math.min(1, 0.4 + r * 0.3)); world.puff(ball.x, 0.1, ball.z, 24, 0.07 + r * 0.06, 3 + r * 2, [0xffffff, 0xbdf3ee]); } ball.wasWet = rules.isWet(ball);
  const tip = L.frozen && ball.z > L.wall ? slope(ball.z) : 0, pull = -tip * (15 + r * 7), coast = L.frozen && !ix && !iz && !ball.air ? 0.35 : 1; // the hill has its own ideas about how fast you should go
  if (L.long && playing && !rules.inTown) { // Downhill: gravity does the driving, you do the steering. Speed builds, banks turn it, and nothing stops it quickly.
    const v = Math.hypot(ball.vx, ball.vz), vt = (12 + r * 8) * fx.speed * (fever ? 1.12 : 1), grip = ball.air ? 0.25 : 1, s = slope(ball.z), A = vt * 0.42; ball.vt = vt; ball.jam = v < vt * 0.2 && iz <= 0 && ball.z < L.near - 30 ? (ball.jam || 0) + dt : 0;
    if (!ball.air) { ball.vz -= s / 0.22 * A * dt; ball.vx -= (bankSlope(ball.x) * 22 + curve(ball.z) * ball.vz * ball.vz) * dt; }
    ball.vx += ix * (11 + r * 6 + v * 0.55) * grip * dt; ball.vx *= Math.exp(-dt * (ix ? 1.1 : 1.7) * grip); ball.vz += iz * (iz < 0 ? A * 0.75 + 3 : A * 1.6 + v * 0.5 + 3) * grip * dt; const drag = A * (v / vt) ** 2 * dt * grip; if (v > 0.1) { ball.vx -= ball.vx / v * drag; ball.vz -= ball.vz / v * drag; }
    if (ball.vz > 6 + r) ball.vz = 6 + r; }
  else { ball.vx += (ix * top * wet - ball.vx) * k * coast; ball.vz += (iz * top * wet + (ball.air ? 0 : pull) * (coast < 1 ? 2 : 1) - ball.vz) * k * coast; }
  if ((i.hop || hopNext) && playing && !ball.air) { hopNext = false; ball.vy = Math.sqrt(2 * 16 * (0.5 + r * 0.75)) * (0.8 + 0.2 * response); ball.air = true; ball.squash = -0.16; sfx.pop(r * 2); }
  i.hop = false; if (i.pokes?.length) { for (const p of i.pokes) if (state === 'play' && !poke(p) && playing && !ball.air) hopNext = true; i.pokes.length = 0; }
  const ox = ball.x, oz = ball.z; ball.x += ball.vx * dt; ball.z += ball.vz * dt;
  if (L.frozen && playing && !rules.inTown) { const drop = up(ball.x, ball.z) - up(ox, oz); if (ball.air) ball.y -= drop; else { // in the air the ground falls away beneath you; over a lip, fast enough, you leave it
      const rise = drop / dt, was = ball.climb ?? rise; if (was - rise > 16 * dt * 1.15 && was - rise < 60 && Math.hypot(ball.vx, ball.vz) > 5) { ball.fly = (ball.fly || 0) + (was - rise); if (ball.fly > 1.1) { ball.air = true; ball.vy = Math.max(was, rise + 1.5) + 1 + r * 0.8; ball.fly = 0; ball.squash = -0.14; ball.leapt = true; sfx.whoosh(); } } else ball.fly = Math.max(0, (ball.fly || 0) - dt * 4); ball.climb = was + (rise - was) * Math.min(1, dt * 14); } }
  if (ball.air) { const g = ball.glide > 0 && ball.vy < 1.2; if (ball.glide > 0) ball.glide -= dt; ball.vy -= (g ? 2.2 : 16) * dt; if (g) ball.vy = Math.max(ball.vy, -1.4); ball.y += ball.vy * dt; if (ball.y <= r + ball.gnd) { const hit = -ball.vy + (L.frozen ? (up(ball.x, ball.z) - up(ox, oz)) / dt : 0); ball.climb = undefined; ball.y = r + ball.gnd; ball.vy = 0; ball.air = false; slam(hit); } } else if (ball.y > r + ball.gnd + 0.03) { ball.vy -= 16 * dt; ball.y = Math.max(r + ball.gnd, ball.y + ball.vy * dt); } else { ball.y = r + ball.gnd; ball.vy = 0; }
  sinkIn(dt);

  const brickHit = bricks.block(ball), boundaryHit = rules.boundBall(ball, ox, oz);
  const bonk = brickHit || boundaryHit;
  if (bonk) { ball.squash = 0.12; sfx.thud(0.5); }

  physics(dt, from); rules.boundBall(ball, ball.x, Math.max(ball.z, oz)); if (state === 'menu') { ball.x = L.start[0]; ball.z = L.start[1]; ball.vx = ball.vz = 0; } // no eating before the whistle
  // Roll: axis is up x velocity, so the top of the ball moves the way you're going.
  const dx = ball.x - ox, dz = ball.z - oz, d = Math.hypot(dx, dz);
  if (d > 1e-6) { ball.q.premultiply(q1.setFromAxisAngle(v1.set(dz / d, 0, -dx / d), d / r)).normalize(); }
  const sp = Math.hypot(ball.vx, ball.vz);
  if (!ball.air && sp > 2 && Math.random() < sp * dt * 2.2) world.puff(ball.x - ball.vx / sp * r * 0.5, 0.05, ball.z - ball.vz / sp * r * 0.5, 1, 0.05 + r * 0.07, 0.8 + r * 0.5, rules.trailColors(ball));
}
// How deep the ball sits, what it ploughs up, and how the lie of the sand pushes back.
function sinkIn(dt) {
  const r = ball.r, sp = Math.hypot(ball.vx, ball.vz), dry = rules.onGround(ball, 2.4, 0.3); ball.punch = Math.max(0, ball.punch - dt * r * 1.5);
  if (!dry) { ball.gnd += ((rules.floorAt?.(ball) || 0) - ball.gnd) * Math.min(1, dt * (ball.z < L.wall ? 14 : 6)); return; }
  const pool = sand.waterAt(ball.x, ball.z); if (pool > 0.02) { const f = sand.water.flow(ball.x, ball.z), k = pool < r * 0.5 && Math.hypot(f.x, f.z) < 0.7 ? 0 : Math.min(1, pool / (r * 0.7)) * Math.min(1, dt * 3.2); ball.vx += (f.x - ball.vx) * k; ball.vz += (f.z - ball.vz) * k; if (sp > 0.8) sand.water.push(ball.x, ball.z, r * 0.9 + 0.2, ball.vx, ball.vz); } if (pool > 0.03 && sp > 1.2 && !ball.air && Math.random() < 0.45) { const a = Math.atan2(ball.vx, ball.vz) + (Math.random() < 0.5 ? 1 : -1) * (0.5 + Math.random() * 0.7); world.puff(ball.x + Math.sin(a) * r * 0.5, 0.05, ball.z + Math.cos(a) * r * 0.5, 2, 0.04 + r * 0.03, 1.4 + r * 0.8, [0xffffff, 0xcdeeea]); if (Math.random() < 0.12) sfx.splash(0.25); }
  const h = sand.height(ball.x, ball.z), s = r * 0.5, gx = (sand.height(ball.x + s, ball.z) - sand.height(ball.x - s, ball.z)) / (2 * s), gz = (sand.height(ball.x, ball.z + s) - sand.height(ball.x, ball.z - s)) / (2 * s);
  const want = Math.max(h - r * 0.19 - 0.012, -r * 0.27 - 0.03) - ball.punch; ball.gnd += (want - ball.gnd) * Math.min(1, dt * (want < ball.gnd ? 14 : 7));
  if (ball.air) return;
  ball.vx -= gx * 5 * dt; ball.vz -= gz * 5 * dt;
  const moved = sand.press(ball.x, ball.z, r, ball.gnd, ball.vx, ball.vz); ball.dug = moved;
  ball.spray = (ball.spray || 0) + moved * sp * 0.05 + sp * r * dt * 5; const turn = Math.abs(ball.vx * (ball.iz || 0) - ball.vz * (ball.ix || 0)) / (sp + 0.1); while (ball.spray > 1 && sp > 1.6 && pool < 0.02) { ball.spray -= 1; const s = Math.random() < 0.5 ? 1 : -1, a = Math.atan2(ball.vx, ball.vz) + s * (0.6 + Math.random() * 1.1); world.spray(ball.x + Math.sin(a) * r * 0.62, ball.gnd + 0.08, ball.z + Math.cos(a) * r * 0.62, Math.sin(a) * sp * (0.35 + turn) + ball.vx * 0.25, 1.1 + Math.random() * (0.9 + r * 0.9 + turn * 2), Math.cos(a) * sp * (0.35 + turn) + ball.vz * 0.25, 0.022 + r * 0.02); } ball.spray = Math.min(ball.spray, 3);
  if (moved > 0.4 && sp > 2 && pool < 0.02 && Math.random() < 0.3) { const a = Math.atan2(ball.vx, ball.vz) + (Math.random() < 0.5 ? 1 : -1) * (0.7 + Math.random() * 0.6); world.puff(ball.x + Math.sin(a) * r * 0.55, 0.08, ball.z + Math.cos(a) * r * 0.55, 1, 0.05 + r * 0.045, 1 + r * 0.7, [0xf0d8b0, 0xe3c7a0]); }
}
// Objects ride the sand: they rise and drop with it, lean on slopes, and slide off the steep ones.
function settle(e, dt, d) {
  const f = Math.max(0.12, Math.min(1.1, e.foot * 0.7)), a = sand.height(e.x + f, e.z), b = sand.height(e.x - f, e.z), c = sand.height(e.x, e.z + f), g = sand.height(e.x, e.z - f), k = Math.min(1, dt * 9);
  let wave = 0, wx = 0, wz = 0; for (let i = 0; i < 3; i++) { const w = sand.waves[i], n = sand.info[i]; if (w.w <= 0) continue; const dx = e.x - w.x, dz = e.z - w.y, D = Math.hypot(dx, dz) || 1, q = (D - w.z * n.x) / n.z, y = w.w * Math.exp(-q * q) * Math.max(0, 1 - D / n.y); wave += y; wx += -2 * q / n.z * y * dx / D; wz += -2 * q / n.z * y * dz / D; }
  const y = (a + b + c + g) / 4 + (e.up || 0), sx = (a - b) / (2 * f) + wx, sz = (c - g) / (2 * f) + wz, ty = y + wave, was = e.gy; e.gy += (ty - e.gy) * (wave > 0.01 ? Math.min(1, dt * 25) : k); e.gx += (sx - e.gx) * k; e.gz += (sz - e.gz) * k;
  const steep = Math.hypot(e.gx, e.gz); if (steep > 0.2 && !e.person && !PLANTED.has(e.T) && e.long < 2.2) { e.x -= e.gx * dt * 3.2; e.z -= e.gz * dt * 3.2; e.yaw += dt * steep * 0.8; }
  if (Math.abs(e.gy - was) > 1e-4 || steep > 0.004) e.dirty = true;
}
const PLANTED = new Set(level.planted.map(k => PROPS[k])), shocks = [];
function toss(dt) { // the ripple reaches people a moment after you land
  for (let i = shocks.length - 1; i >= 0; i--) { const s = shocks[i]; s.t += dt; const front = s.t * s.v; for (const e of s.list) { if (e.tossed === s || Math.hypot(e.x - s.x, e.z - s.z) > front) continue; e.tossed = s; if (/stuck|fall|hidden/.test(e.st)) continue; const k = 1 - e.sd / s.R; if (e.b) { const w = k * (1 + s.r * 1.5), root = ROOTS[e.type], f = 1 / Math.max(1, Math.sqrt(e.m)); if (root && e.mode2 === 'rooted' && w * s.r < root) { e.wob = 1; e.wt = 0; continue; } if (e.person && w < 1.3) { e.wob = 1; e.wt = 0; continue; } const d = e.sd + 0.1; knock(e, (e.x - s.x) / d * w * 1.1 * f, (1.4 + w * 1.5) * f, (e.z - s.z) / d * w * 1.1 * f, 2.5); continue; } e.wob = 1; e.wt = 0; e.base = e.st; e.st = 'fall'; e.vy = (1.2 + s.r * 1.9) * k + 0.8; e.vx = (e.x - s.x) / (e.sd + 0.1) * k * s.r * 1.3; e.vz = (e.z - s.z) / (e.sd + 0.1) * k * s.r * 1.3; if (PLANTED.has(e.T)) e.vx = e.vz = 0; } if (front > s.R) shocks.splice(i, 1); }
}
function slam(v) {
  if (ball.meteor) { ball.meteor = false; const r = ball.r; sfx.crash(); shake = Math.max(shake, 0.7); if (rules.onGround(ball)) { blast(ball.x, ball.z, r * 6 + 4, 6.5 + r, 0.9); world.cloud(ball.x, 0.4, ball.z, 22, 0.3 + r * 0.35, 4 + r * 4, [0xf0d8b0, 0xf6e3bd, 0xe3c7a0], 1); } world.burst(ball.x, r, ball.z, 0.04 + r * 0.02, 5 + r * 3, 0xffc21f); }
  const r = ball.r; ball.squash = Math.min(0.3, v * 0.035); shake = Math.max(shake, Math.min(0.5, r * 0.13)); sfx.thud(Math.min(1, 0.3 + r * 0.3));
  world.puff(ball.x, 0.1, ball.z, 14, 0.06 + r * 0.08, 2 + r * 2, [0xf6d79c, 0xffe9b8]);
if (!rules.onGround(ball)) return;
  const R = r * 5 + 1, s = { x: ball.x, z: ball.z, r, R, t: 0, v: 7 + r * 3, list: [] }; ball.punch = Math.min(r * 0.32, v * r * 0.035); sand.dent(ball.x, ball.z, r * 1.25, Math.min(r * 0.4, 0.03 + v * r * 0.03)); for (let i = 0; i < 26 + r * 10; i++) { const a = Math.random() * 6.28, q = 0.7 + Math.random(); world.spray(ball.x + Math.sin(a) * r * 0.7, 0.1, ball.z + Math.cos(a) * r * 0.7, Math.sin(a) * v * 0.35 * q, (1.5 + v * 0.3) * q, Math.cos(a) * v * 0.35 * q, 0.03 + r * 0.025); } sand.ripple(ball.x, ball.z, Math.min(0.95, 0.06 + r * 0.22), s.v, R * 1.25);
  for (const e of grid.query(ball.x, ball.z, R, nearby)) { if (/stuck|roof|hidden|perch|topple|hang|buried|swim/.test(e.st) || rules.isGate(e) || e.rally) continue; const d = Math.hypot(e.x - ball.x, e.z - ball.z); if (d < R && e.long < r * 4) { e.sd = d; s.list.push(e); } } shocks.push(s);
}

// ---------- Dogs. They have their own things going on, until you stop moving.
let stillT = 0, peeWait = 4; const DROPS = 60, drops = Array.from({ length: DROPS }, () => ({ t: 0 })), dropMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 5), new THREE.MeshStandardMaterial({ color: 0xf2cf2e, roughness: 0.15, emissive: 0x6a5200, emissiveIntensity: 0.5 }), DROPS); let dropI = 0; dropMesh.frustumCulled = false; scene.add(dropMesh);
function dogWatch(dt) {
  stillT = state === 'play' && !ball.air && !rules.active && ball.z < L.sea && Math.hypot(ball.vx, ball.vz) < 0.45 ? stillT + dt : 0; peeWait -= dt;
  if (stillT > 0.9 && peeWait <= 0) { let best = null, bd = ball.r * 3 + 11; for (const e of ents) if (e.dog && e.st === 'idle' && !e.mode) { const d = Math.hypot(e.x - ball.x, e.z - ball.z); if (d < bd) { bd = d; best = e; } } if (best) { best.mode = 'go'; best.t = 0; peeWait = 14; } }
  for (const k of drops) if (k.t > 0) { k.t -= dt; k.vy -= 9 * dt; k.x += k.vx * dt; k.y += k.vy * dt; k.z += k.vz * dt; if (k.y < 0.02 || Math.hypot(k.x - ball.x, k.y - ball.y, k.z - ball.z) < ball.r * 0.99) { if (k.y < 0.02 && Math.random() < 0.2) sand.dent(k.x, k.z, 0.11, 0.012); k.t = 0; } }
}
function drawDrops() { drops.forEach((k, i) => dropMesh.setMatrixAt(i, m1.compose(v1.set(k.x || 0, k.y || 0, k.z || 0), q1.identity(), v2.setScalar(k.t > 0 ? k.s : 0)))); dropMesh.visible = drops.some(k => k.t > 0); dropMesh.instanceMatrix.needsUpdate = true; }
function dogLife(e, dt, d, dx, dz) {
  const r = ball.r, moving = Math.hypot(ball.vx, ball.vz) > 0.9; let tx = e.x, tz = e.z, top = 0, face = null; e.dirty = true;
  if (e.mode && moving) { e.mode = null; e.lift = 0; e.bolt = 1.3; }
  const game = r >= e.need && moving && !e.mode && !(e.bolt > 0) && d < r * 4 + 9 && ball.z < L.sea; // big enough to be worth biting
  if (game) { tx = ball.x; tz = ball.z; top = Math.min(8.5, Math.hypot(ball.vx, ball.vz) + 1.8); e.pause = 0; if (Math.random() < dt * 1.2) sfx.bark(); }
  else if (!e.mode && moving && d < r * 1.5 + 1.1) e.bolt = 0.9;
  if (game) { /* after it */ } else if (e.bolt > 0) { e.bolt -= dt; tx = e.x + dx / d * 4; tz = e.z + dz / d * 4; top = 4.2; e.pause = 0; }
  else if (e.mode === 'go') { const R = r + 0.44; tx = ball.x + dx / d * R; tz = ball.z + dz / d * R; top = 2.6; if (Math.abs(d - R) < 0.13) { e.mode = 'pee'; e.t = 0; e.lift = 0; } }
  else if (e.mode === 'pee') {
    e.t += dt; face = Math.atan2(dz, -dx); const on = e.t > 0.75 && e.t < 3.5; e.lift += ((e.t > 0.3 && e.t < 3.8 ? 1 : 0) - e.lift) * Math.min(1, dt * 7);
    if (on && !e.peed) { e.peed = true; sfx.trickle(); toast('Claimed by a dog'); toastT = 3; tally['Times weed on'] = (tally['Times weed on'] || 0) + 1; }
    if (on && (e.drip = (e.drip || 0) + dt * 26) > 1) { e.drip -= 1; const k = drops[dropI = (dropI + 1) % DROPS], a = -dx / d, b = -dz / d, v = 1.15 + Math.sin(e.t * 9) * 0.12; Object.assign(k, { t: 1.2, s: 0.016 + Math.random() * 0.012, x: e.x + a * 0.13 - Math.sin(e.yaw) * 0.1, y: 0.2 * e.s + (e.gy || 0), z: e.z + b * 0.13 - Math.cos(e.yaw) * 0.1, vx: a * v + (Math.random() - 0.5) * 0.14, vy: 1.25 + Math.random() * 0.15, vz: b * v + (Math.random() - 0.5) * 0.14 }); }
    if (e.t > 4.1) { e.mode = null; e.peed = false; e.lift = 0; e.ox = e.x + dx / d * 6; e.oz = Math.max(L.wall + 4, Math.min(L.sea - 3, e.z + dz / d * 6)); e.gx1 = e.ox; e.gz1 = e.oz; e.pause = 0; }
  } else { // potter about: pick a spot, trot there, have a sniff
    if ((e.pause = (e.pause || 0) - dt) <= 0) { if (e.gx1 === undefined || Math.hypot(e.gx1 - e.x, e.gz1 - e.z) < 0.3) { e.gx1 = e.ox + (Math.random() - 0.5) * 8; e.gz1 = e.oz + (Math.random() - 0.5) * 6; e.pause = 1.5 + Math.random() * 3.5; } else { tx = e.gx1; tz = e.gz1; top = 1.5; } }
  }
  const gx = tx - e.x, gz = tz - e.z, g = Math.hypot(gx, gz), want = g < 0.06 ? 0 : Math.min(top, g * 3.5); e.run += (want - e.run) * Math.min(1, dt * 7);
  if (face === null && want > 0.05) face = Math.atan2(gx, gz); if (face !== null) { let t = face - e.yaw; t = Math.atan2(Math.sin(t), Math.cos(t)); e.yaw += t * Math.min(1, dt * 7); }
  if (e.mode === 'pee') e.run = 0; e.x += Math.sin(e.yaw) * e.run * dt; e.z += Math.cos(e.yaw) * e.run * dt;
}

// Up they get, wishing they had stayed at home.
function getUp(e) {
  const yaw = Math.random() * 6.28, sea = e.z > L.sea + 2; bodies.lead(e); e.q1 = e.q.clone(); e.rise = 0.45; e.y0 = e.y; e.yaw = yaw; e.wob = 0; e.gy = e.gx = e.gz = 0; e.pose = null; e.hut = undefined;
  if (e.person) { e.wasSea = false; if (sea) { e.st = 'swim'; e.home = -0.3; e.y = -0.3; bodies.remove(e); } else { e.st = 'flee'; e.y = e.hy; } } else { e.st = 'idle'; e.y = e.hy; } e.dirty = true;
}
// ---------- Objects each frame
// ---------- Going up: see gags.js
const gags = createGags({ scene, ball, ents, grid, bodies, sand, L, world, sfx, say, take, knock, release, attach, treat: level.lines?.treat, live: () => state === 'play' && !rules.active && !powers.fx.pull && !benchmarkMode });

// ---------- Everybody notices
let shook = 0;
function startle(x, z, R) { for (const e of grid.query(x, z, R, swirlList)) if (e.person && e.st === 'idle' && e.hut === undefined) e.shock = 0.7 + Math.random() * 0.7; for (const e of guards) if (Math.hypot(e.x - x, e.z - z) < R * 1.5) e.shock = 1.2; }
let fans = 0, bored = 0; const guards = ents.filter(e => e.st === 'perch');
function gawp(e, dt, d, dx, dz) { if (e.treat > 0 && e.st === 'idle') { gags.crave(e, dt); return; } // heads follow the ball; anyone with nothing better to do turns round, points or films it
  const r = ball.r, menu = state === 'menu', keen = e.phase * 5 % 1 < 0.8 && (r > 0.42 || menu) && !e.scene && e.st === 'idle' && !e.pose && e.hut === undefined, on = (r > 0.38 || menu) && d < r * 5 + (keen ? 24 : 13), t = Math.atan2(-dx, -dz) - e.yaw, rel = Math.atan2(Math.sin(t), Math.cos(t)); if (e.shock > 0) e.shock -= dt;
  e.gaze = (e.gaze || 0) + ((on && e.st !== 'lie' ? THREE.MathUtils.clamp(rel, -1.15, 1.15) : 0) - (e.gaze || 0)) * Math.min(1, dt * 6); if (e.pose || (e.st !== 'idle' && e.st !== 'perch')) { e.gawk = 0; return; }
  e.gawk = on && Math.abs(rel) < 1 ? 1 + Math.floor(e.phase * 7) % 4 : 0; if (on && Math.abs(rel) > 0.1) { e.yaw += rel * Math.min(1, dt * 3.5); e.dirty = true; }
  // The keen ones wander over for a better look, and stop just short of regretting it.
  const spot = (e.phase * 3.7 % 1 - 0.5) * (innerWidth < innerHeight ? 1.5 : 2.6), far = r * 3 + 4.2 + e.phase * 0.22, sx = ball.x + Math.sin(spot) * far - e.x, sz = Math.max(L.wall + 2, ball.z - Math.cos(spot) * far) - e.z, S = Math.hypot(sx, sz), was = e.stroll;
  e.stroll = keen && on && !(e.shock > 0) && !(e.soak > 0) && (was ? S > 0.5 : S > 2.2) && fans < 12;
  if (e.stroll) { fans++; const s = Math.min(S * 2 + 0.5, 2.6 + r * 0.8), t = Math.atan2(sx, sz) - e.yaw; e.yaw += Math.atan2(Math.sin(t), Math.cos(t)) * Math.min(1, dt * 7); e.gaze = THREE.MathUtils.clamp(rel, -1.15, 1.15); e.gawk = 2; e.x += sx / S * s * dt; e.z += sz / S * s * dt; e.dirty = true; return; }
  if (e.gawk && bored > 7 && Math.floor(bored / 7) % 2) e.gawk = 5; // nothing is happening, so they make their own fun
  if (e.st === 'perch') { e.gawk = on ? d < r * 3 + 9 ? 4 : 1 : 0; if (on && (e.tweet = (e.tweet ?? 1) - dt) < 0) { e.tweet = 9 + Math.random() * 6; sfx.whistle(); say(e, pick(e.lines), 1.6); } }
}
function takeOff(e, dx, dz) { // gulls leave, loudly, and land somewhere they think is safer
  const a = Math.atan2(dx, dz) + (Math.random() - 0.5) * 1.8, D = 7 + ball.r * 6 + Math.random() * 6; bodies.remove(e); Object.assign(e, { st: 'fly', ft: 0, fd: 1.5 + D * 0.06, fx: e.x, fz: e.z, tx: 0, wob: 0 }); e.gox = THREE.MathUtils.clamp(e.x + Math.sin(a) * D, -L.half + 3, L.half - 3); e.goz = THREE.MathUtils.clamp(e.z + Math.cos(a) * D, L.wall + 3, L.sea - 2); e.yaw = Math.atan2(e.gox - e.x, e.goz - e.z); sfx.flap(); if (Math.random() < 0.3) sfx.squawk(); for (let i = 0; i < 4; i++) world.spray(e.x, e.y, e.z, Math.random() * 2 - 1, 2 + Math.random(), Math.random() * 2 - 1, 0.035, 0xffffff);
}
function fly(e, dt) {
  e.ft += dt; const u = Math.min(1, e.ft / e.fd), s = u * u * (3 - 2 * u); e.x = e.fx + (e.gox - e.fx) * s; e.z = e.fz + (e.goz - e.fz) * s; e.y = e.hy + 4 * u * (1 - u) * (2.4 + ball.r * 1.6) + Math.abs(Math.sin(clock * 17 + e.phase)) * 0.12; e.tx = -0.5 * Math.cos(u * 3.14); e.wob = 0.55 * Math.min(1, (1 - u) * 5); e.wt = clock; e.gy *= 0.9; e.dirty = true; grid.update(e); if (u >= 1) { e.st = 'idle'; e.y = e.hy; e.tx = 0; bodies.add(e, 'led'); }
}
const larder = ents.filter(e => e.type === 'banana' && e.st === 'hidden');
function shakeTree(e) { // palms are not just for decoration
  if (e.shed > clock) return; e.shed = clock + 4; for (let i = 0; i < 3; i++) { const b = larder.find(o => o.st === 'hidden'); if (!b) return; const a = Math.random() * 6.28; release(b, e.x + Math.cos(a) * 0.7, e.hy * 1.8, e.z + Math.sin(a) * 0.7, Math.cos(a) * 1.4, 1 + Math.random(), Math.sin(a) * 1.4); }
}
function moveEnts(dt) {
  const r = ball.r, limit = L.half - 1.5, rushing = Math.hypot(ball.vx, ball.vz) > 2;
  if (shake > 0.22 && shake > shook + 0.08) { startle(ball.x, ball.z, 6 + r * 7); if (world.jolt(shake, ball.x, ball.z)) sfx.carAlarm(); } shook = shake;
  bored = Math.hypot(ball.vx, ball.vz) < 0.4 && !ball.air ? bored + dt : 0; fans = 0; for (const e of guards) if (e.st === 'perch') gawp(e, dt, Math.hypot(e.x - ball.x, e.z - ball.z), e.x - ball.x, e.z - ball.z);
  for (const e of ents) {
    if (e.st === 'stuck' || e.st === 'roof' || e.st === 'hidden' || e.st === 'topple' || e.st === 'perch') { grid.remove(e); continue; }
    if (e.b && e.mode2 === 'free') { // the shared world is in charge of it
      if (e.awake) { grid.update(e); e.wob = 0; }
      if (e.st === 'tumble') { const calm = Math.hypot(e.vx, e.vy, e.vz) < 0.9; e.down += calm ? dt * 1.5 : dt * 0.35; if (e.down > 1 && e.z < L.sea + 1.5 && sand.waterAt(e.x, e.z) < 0.14) getUp(e); else if (e.z < L.sea + 1.5 && e.down > 2.2 && e.down < 9) e.st = 'tumble'; else if (e.down > 2.2) getUp(e); }
      continue;
    }
    if (e.rise > 0) { e.rise -= dt; }
    if (e.st === 'fly') { fly(e, dt); continue; } if (e.st === 'cling' || e.st === 'towed') continue;
    const oldX=e.x, oldZ=e.z;
    if (e.rally) { const t = clock * 0.75, k = t % 1, side = Math.floor(t) % 2 ? 1 : -1; e.x = e.ox + side * (2.6 - 5.2 * k); e.y = 1.7 + 5.5 * k * (1 - k); e.z = e.oz + Math.sin(Math.floor(t) * 2.3) * (0.8 - k); e.yaw = clock * 5; e.dirty = true; }
    rules.updateEntity(e);
    let dx = e.x - ball.x, dz = e.z - ball.z, d = Math.hypot(dx, dz) || 0.001;
    if (e.pickupDelay > 0) e.pickupDelay = Math.max(0, e.pickupDelay - dt);
    if (e.st === 'fall') {
      e.vy -= 14 * dt; e.y += e.vy * dt; e.x += e.vx * dt; e.z += e.vz * dt; if (e.spin) { e.yaw += e.spin * dt; e.wob = 0.6; } if (e.tum) e.tx = (e.tx || 0) + e.tum * dt;
      const f = e.person ? (e.base === 'lie' ? 0.22 : e.hy) : e.hy;
      if (e.y <= f) { if (e.vy < -3 && !e.sea && e.z < L.sea + 2) sand.dent(e.x, e.z, Math.min(2.6, Math.max(0.18, e.foot)), Math.min(0.32, -e.vy * 0.007 * (0.6 + e.long))); e.y = f;
        if (e.tum && e.vy < -4) { e.vy *= -0.35; e.vx *= 0.6; e.vz *= 0.6; e.tum *= 0.6; }
        else { e.spin = 0; e.st = e.person && !e.base ? 'flee' : e.base || 'idle'; e.base = null; e.vx = e.vz = e.tum = e.tx = 0; if (e.st === 'swim') e.y = e.home; }
        if (e.T === PROPS.roof) { // the roof goes to pieces
          sfx.crash(); shake = 0.55; blast(e.x, e.z, 5.5, 4.5); world.cloud(e.x, 0.4, e.z, 34, 0.7, 7, [0xffe9b8, 0xf0c066, 0xffe9cf]); const H = bricks.huts.indexOf(e.hutRef); e.st = 'hidden'; e.dirty = true;
          for (const s of ents) if (s.T === PROPS.shard && s.hut === H && s.st === 'hidden') { const a = Math.random() * 6.28, v = 2 + Math.random() * 4; s.char = e.char; if (s.char) recolour(s); release(s, e.x + Math.cos(a), 0.9, e.z + Math.sin(a), Math.cos(a) * v, 3 + Math.random() * 4, Math.sin(a) * v); if (e.burn > 0) ignite(s); }
          douse(e); grid.remove(e); continue;
        } }
      e.dirty = true;
    }
    if (e.T === PROPS.roof) continue;
    if (e.y < e.hy * 1.6 + 0.4 && !e.sea && !e.rally && e.st !== 'swim' && e.st !== 'hang' && e.st !== 'buried' && !(e.hut !== undefined && e.T !== PROPS.shard && !e.person && bricks.huts[e.hut].left > 60)) { if (d < r * 6 + 8 || e.st === 'flee') settle(e, dt, d); }
    if (d > r * 9 + 24) { if (e.person) e.far = true; if(e.x!==oldX || e.z!==oldZ) grid.update(e); continue; } e.far = false;
    if (e.st === 'lie' || (!e.b && !e.person && !e.dog && !e.sea && !e.rally && e.st === 'idle')) drift(e, dt); else if (e.up) e.up = 0;
    // Reactions
    if (e.person) gawp(e, dt, d, dx, dz);
    if (rushing && e.mode2 === 'rooted' && e.wob < 0.2 && d < r * 2 + 1.6 + e.foot && !e.isGate) { e.wob = 0.38; e.dirty = true; } // the draught as you go past
    const indoors = e.hut !== undefined && e.person && bricks.huts[e.hut].left > bricks.huts[e.hut].total * 0.7;
    if (e.person && e.st !== 'fall' && !indoors) {
      const scary = !(e.treat > 0) && e.pose !== 'ski' && (r > 0.5 && d < r * 3 + 3) || (ballHot && d < r * 3 + 6);
      if (e.st === 'buried') e.scared = scary;
      else if (scary && e.st !== 'flee') { e.wasSea = e.st === 'swim'; e.st = 'flee'; if (!e.b && !e.wasSea) bodies.add(e, 'led'); e.y = e.wasSea ? e.home + 0.25 : e.hy; e.wob = 1; e.wt = 0; e.dirty = true; if (Math.random() < 0.6) sfx.voice(e.pitch * 1.2, 0.8, false); }
      if (e.st === 'flee') { if (d > r * 3 + 9 && !(e.soak > 0)) { e.st = e.wasSea ? 'swim' : 'idle'; e.pose = null; if (e.wasSea) e.y = e.home; } else { const sp = (2.2 + r * 0.6) * (e.wasSea ? 0.6 : 1), w = Math.sin(clock * 3 + e.phase) * 0.7, a = (e.soak > 0 && d > r * 2 + 2 ? Math.PI : Math.atan2(dx, dz)) + w; e.yaw = a; e.x += Math.sin(a) * sp * dt; e.z += Math.cos(a) * sp * dt; if (!e.wasSea && (e.step = (e.step || 0) + sp * dt) > 0.62) { e.step = 0; e.lr = -(e.lr || 1); sand.dent(e.x + Math.cos(a) * 0.13 * e.lr, e.z - Math.sin(a) * 0.13 * e.lr, 0.13, 0.045); } } }
    } else if (e.T?.mover && r > 0.36 && d < r * 3 + 1.2 && e.st === 'idle') { if (e.T.mover === 'gull' && !e.burn) { takeOff(e, dx, dz); continue; } const a = Math.atan2(dx, dz) + Math.sin(clock * 5 + e.phase) * (e.T.mover === 'gull' ? 0.5 : 1); e.yaw = e.T.mover === 'gull' || e.T.waddles ? a : a + 1.57; if (e.T.waddles) { e.wob = 0.5; e.wt = clock + e.phase; } if (e.T.mover === 'gull') { e.y = e.hy + Math.abs(Math.sin(clock * 11 + e.phase)) * 0.16; e.wob = 0.35; e.wt = clock; } e.x += Math.sin(a) * 1.5 * dt; e.z += Math.cos(a) * 1.5 * dt; e.dirty = true; }
    if (e.dog && e.st === 'idle') dogLife(e, dt, d, dx, dz);
    e.x = THREE.MathUtils.clamp(e.x, -limit, limit);
    const lo = e.wasSea || e.st === 'swim' || e.sea ? L.sea + 2.5 : L.wall + 1, hi = lo > 0 ? L.near - 1 : L.sea + 0.5; if (!e.forTower && (e.z < lo || e.z > hi)) e.z = THREE.MathUtils.clamp(e.z, lo, hi);
    if (e.sea && !e.b) { e.y = e.hy - 0.12 + Math.sin(clock * 1.6 + e.phase) * 0.07; e.yaw += dt * 0.1; e.dirty = true; }
    if (e.wob > 0) { e.wob = Math.max(0, e.wob - dt * 1.3); e.wt += dt; e.dirty = true; }
    if(e.x!==oldX || e.z!==oldZ) grid.update(e);
  }
}
const rush = () => (L.long && !rules.inTown ? 1 + 0.4 * Math.min(1, Math.hypot(ball.vx, ball.vz) / (ball.vt || 20)) + Math.min(2, Math.max(0, (ball.jam || 0) - 0.35) * 3) : 1); // flat out, you can take on things bigger than you; and nothing holds a snowball back for long
// Resolve contacts after movement; candidates include full prop extents.
function ballContacts(dt) {
  const r = ball.r;
  const fx = powers.fx, big = r * fx.reach * rush(), magnet = fx.pull, attraction=magnet ? powers.r0 * 3 + 3.2 + r : pickupRange(r), assist=starterAssist(r);
  const candidates = grid.query(ball.x, ball.z, attraction + 0.25, nearby);
  physicsStats.ballCandidates = candidates.length;
  for (const e of candidates) {
    if (['stuck','roof','hidden','topple','perch','cling','towed'].includes(e.st)) continue;
    let dx = e.x - ball.x, dz = e.z - ball.z, d = Math.hypot(dx, dz) || 0.001;
    if (e.eternal && d < r + e.foot + 0.3 && r < e.need) { /* too hot to touch */ }
    // Close enough and small enough: it gets sucked in.
    const edible = (e.isGate ? r : big) >= e.need, body = e.b && e.mode2 === 'free';
    if (edible && !e.T?.flat && !rules.isGate(e) && !e.mode && !e.rally && e.mode2 !== 'rooted' && e.hut === undefined && /idle|flee|fall|tumble/.test(e.st) && d < (!magnet && e.long > r * 0.45 ? r * 1.12 : attraction) + e.foot && (magnet || !ball.air) && (magnet || e.y - e.hy < ball.y + r * 2 + 0.5)) {
      const pace = (2.5 + r * 3.2 + assist * 3.5) * (magnet ? 1.5 : 1); if (magnet && body && d > r * 1.6 && e.y - e.hy < r * 0.5) bodies.shove(e, 0, dt * 17, 0, 0.05); if (body) { const k = Math.min(1, dt * 9), v = e.b.linvel(); e.b.setLinvel({ x: v.x + (-dx / d * pace + ball.vx * 0.5 - v.x) * k, y: v.y, z: v.z + (-dz / d * pace + ball.vz * 0.5 - v.z) * k }, true); }
      else { const pull = Math.min(d, pace * dt); e.x -= dx / d * pull; e.z -= dz / d * pull; if (!e.person) e.wob = Math.max(e.wob, 0.6); e.dirty = true; grid.update(e); dx = e.x - ball.x; dz = e.z - ball.z; d = Math.hypot(dx, dz) || 0.001; }
    }
    const top = Math.min(r, e.y + e.hy), touch = Math.sqrt(Math.max(0, r * r - (r - top) ** 2)), reach = Math.max(touch, r * 0.86), gap = ball.y - r;
    if (!edible && e.person && !e.b && e.pose === 'sit' && e.hut === undefined && e.st === 'idle' && d < touch + 0.3) { const sp = Math.hypot(ball.vx, ball.vz); if (sp > 1.2) knock(e, ball.vx * 0.8, 1.8 + sp * 0.3, ball.vz * 0.8, 3); }
    if (edible && d < reach + e.foot * 0.8 && gap < e.y + e.hy + Math.max(0, e.gy || 0) + (ball.air ? 0 : r * 0.3) && e.y - e.hy < ball.y + r * 1.45 + 0.3) { // the last bit: landing on top of whatever is already stuck there counts as landing on you
      if (rules.isGate(e)) { bodies.remove(e); grid.remove(e); rules.start(); } else take(e);
    }
  }
}
let bounce = 0;
const fwd = new THREE.Vector3(), frustum = new THREE.Frustum(), ballV = new THREE.Sphere();
// On screen, or close enough to throw a shadow onto it, and big enough to notice.
function inView(e) {
  if (e.st === 'hidden') return false; const pad = e.long + 3.5; bend(ballV.center.set(e.x, e.y, e.z)); ballV.radius = pad;
  return frustum.intersectsSphere(ballV) && e.long / camera.position.distanceTo(ballV.center) > 0.0045;
}
function updateAttachments(dt) {
  const r = ball.r * (1 + ball.pulse), cy = ball.y + ball.lift; let low = 0, prints = 0;
  for (const e of stuck) {
      if (e.mount) { gags.mounted(e); continue; } if (gags.canopy === e && gags.lifted(e)) continue;
      const fit = Math.min(1, r * 0.85 / e.long); e.fit += (fit - e.fit) * Math.min(1, dt * 7); // giant things squash to fit until you outgrow them
      if (e.slow > 0) e.slow -= dt; const want = r + (e.hang || e.thin * 0.55) * e.fit; e.d += (want - e.d) * Math.min(1, dt * (e.slow > 0 ? 8 : 22));
      v1.copy(e.dir).applyQuaternion(ball.q).multiplyScalar(e.d); e.x = ball.x + v1.x; e.y = cy + v1.y; e.z = ball.z + v1.z; e.q.copy(ball.q).multiply(e.lq); if (e.hang) e.q.multiply(q2.setFromEuler(eu.set(Math.sin(clock * 9 + e.phase) * 0.28, Math.sin(clock * 7 + e.phase * 2) * 0.32, 0)));
      if (e.long > r * 0.3) low = Math.max(low, -(e.y - e.thin)); if (e.y < r * 0.3 && !ball.air && e.long > r * 0.22 && prints < 3 && (e.printed = (e.printed || 0) - dt) <= 0 && Math.hypot(ball.vx, ball.vz) > 0.6 && rules.onGround(ball)) { e.printed = 0.13; prints++; sand.dent(e.x, e.z, Math.max(0.13, Math.min(r * 0.5, e.long * e.fit * 0.4)), 0.025 + r * 0.035); }
      if (e.person && (e.next -= dt) <= 0 && state === 'play') { // Muffled underneath, clear on top.
        const up = THREE.MathUtils.clamp((e.y - cy) / r * 0.5 + 0.5, 0, 1); e.next = 4 + Math.random() * 7;
        sfx.voice(e.pitch * (1 + up * 0.3), up, true); if (up < 0.45 && Math.random() < 0.12) say(e, pick(MUFFLED)); }
  }
  // Lumpy ride: big things underneath lift the ball a little.
  bounce = Math.min(r * 0.14, low * 0.45); ball.lift += (bounce - ball.lift) * Math.min(1, dt * 12);
  for (const b of bricks.stuck) b.d += (r + 0.1 - b.d) * Math.min(1, dt * 22);
}
// Flat things lie along the slope; trees, signs and snowmen stand up straight.
const UPRIGHT = /palm|umbrella|castle|gate|tower|fence|loo|phone|arch|net|line|tent|stall|gnome|chalk|roof|crab|gull|horse|bust|cart|volley/, q3 = new THREE.Quaternion(), qL = new THREE.Quaternion(), vL = new THREE.Vector3(), lean = z => qL.setFromUnitVectors(UP, vL.set(0, 1, -slope(z)).normalize());
function writeEnts(dt) {
  shimmer.value = 0.5 + 0.5 * Math.sin(clock * 5.5);
  for (const e of near) { e.near = Math.min(1, e.near + dt * 2.5); e.col.copy(e.tint).addScalar(2); e.dirty = true; if (Math.random() < dt * 0.9) world.spray(e.x + (Math.random() - 0.5) * e.foot, e.y + e.hy, e.z + (Math.random() - 0.5) * e.foot, 0, 2 + Math.random(), 0, 0.02 + e.long * 0.02, 0xffe14a); }
  crowd.begin(); frustum.setFromProjectionMatrix(m1.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  const r = ball.r * (1 + ball.pulse), cy = ball.y + ball.lift;
  // Anything big that wanders between the lens and the action ducks out of sight, and pops back up once it is out of the way.
  camera.getWorldDirection(fwd); const cam = camera.position, reach = (fwd.x * (ball.x + veer(ball.z) - cam.x) + fwd.y * (ball.y + up(ball.x, ball.z) - cam.y) + fwd.z * (ball.z - cam.z)) * 0.56, film = rules.active;
  for (const e of ents) {
    if (e.st === 'hidden' && !e.dirty) continue;
    if (e.st !== 'stuck' && e.long > 0.16) { const dx = e.x + veer(e.z) - cam.x, dy = e.y + up(e.x, e.z) - cam.y, dz = e.z - cam.z, near2 = dx * dx + dy * dy + dz * dz < (reach + e.long) ** 2; if (near2 || e.shy) { const deep = fwd.x * dx + fwd.y * dy + fwd.z * dz, want = !film && near2 && deep < reach + e.long * 0.5 && e.long > reach * 0.05 && !/towed|cling/.test(e.st) ? 1 : 0, was = e.shy || 0; e.shy = Math.abs(want - was) < 0.02 ? want : was + (want - was) * Math.min(1, dt * 11); if (e.shy !== was) e.dirty = true; } } else if (e.shy) { e.shy = 0; e.dirty = true; }
    if (e.st !== 'stuck') {
      if (!e.person && !e.dog && !e.dirty) continue;
       e.dirty = false;
    }
    if (e.person || e.dog) { if (!(e.shy > 0.98) && inView(e)) { const dx = e.x + veer(e.z) - camera.position.x, dy = e.y + up(e.x, e.z) - camera.position.y, dz = e.z - camera.position.z, y0 = e.y, x0 = e.x, on = e.st === 'stuck'; if (L.frozen) { if (on) { e.y += up(ball.x, ball.z) - up(e.x, e.z); e.x += veer(ball.z) - veer(e.z); } else if (/lie|tumble/.test(e.st)) { q3.copy(e.q); e.q.premultiply(lean(e.z)); } } crowd.write(e, clock, e.hy * (e.st === 'stuck' ? e.fit : 1) / (Math.hypot(dx, dy, dz) * Math.tan(camera.fov * Math.PI / 360))); e.y = y0; e.x = x0; if (L.frozen && !on && /lie|tumble/.test(e.st)) e.q.copy(q3); } continue; }
    if (!e.mesh) continue; const k = (e.st === 'hidden' || e.cloth ? 0 : e.s * (e.st === 'stuck' ? e.fit : 1 - (e.shy || 0))) * (e.near ? 1 + 0.035 * e.near * Math.sin(clock * 11 + e.phase * 7) : 1);
    m1.compose(v2.set(e.x + (L.frozen && e.st === 'stuck' ? veer(ball.z) - veer(e.z) : 0), e.y + (e.st === 'stuck' ? L.frozen ? up(ball.x, ball.z) - up(e.x, e.z) : 0 : e.gy), e.z), !L.frozen || e.st === 'stuck' || UPRIGHT.test(e.type) ? e.q : q3.copy(e.q).premultiply(lean(e.z)), v1.setScalar(k)); m1.toArray(e.M); e.renderVersion=(e.renderVersion||0)+1; e.gone = k === 0;
  }
  crowd.flush(); if (!L.frozen) cloth.draw();
  for (const k in meshes) { // pack the visible ones at the front of each batch and draw only those
    const mesh = meshes[k], M = mesh.instanceMatrix, C = mesh.instanceColor; let n = 0, matrixDirty=false, colorDirty=false;
    const slots=mesh.slots ||= [], versions=mesh.versions ||= [];
    for (const e of mesh.owners) {
      if (e.gone || !inView(e)) continue;
      const changed=slots[n]!==e || versions[n]!==e.renderVersion;
      if(changed){ M.array.set(e.M,n*16); matrixDirty=true; }
      const j=n*3;
      if(slots[n]!==e || Math.abs(C.array[j]-e.col.r)>1e-6 || Math.abs(C.array[j+1]-e.col.g)>1e-6 || Math.abs(C.array[j+2]-e.col.b)>1e-6){ e.col.toArray(C.array,j); colorDirty=true; }
      slots[n]=e; versions[n]=e.renderVersion; n++;
    }
    mesh.count = n; mesh.visible = n > 0;
    if(matrixDirty)M.needsUpdate=true; if(colorDirty)C.needsUpdate=true;
  }
  for (const b of bricks.stuck) { v1.copy(b.dir).applyQuaternion(ball.q).multiplyScalar(b.d); bricks.setMatrix(b, m1.compose(v2.set(ball.x + v1.x, cy + v1.y + (L.frozen ? up(ball.x, ball.z) - up(ball.x + v1.x, ball.z + v1.z) : 0), ball.z + v1.z), q1.copy(ball.q).multiply(b.lq), one)); }
  bricks.flush();

}

// ---------- Camera and HUD
const look = new THREE.Vector3(ball.x, ball.r, ball.z), camAt = new THREE.Vector3(); let zoom = 1.3, zoomV = 0, cine = 0;
function placeCam(dt) {
  const k = 1 - Math.exp(-dt * 5), tall = innerWidth < innerHeight ? 1.08 : 1, menu = state === 'menu', from = stage ? L.stages[stage - 1][0] * 1.16 : L.start_r * 1.15, hold = from + Math.max(0, ball.r - from * 1.3) * 0.8;
  // A heavy, damped pull-back: it eases in, drifts out over a couple of seconds and eases to a stop.
  for (let n = 0; n < 3; n++) { zoomV += ((hold - zoom) * 3.6 - zoomV * 3.8) * dt / 3; zoom += zoomV * dt / 3; }
  const D = (menu ? 5.2 : 2.4 + zoom * 13 - Math.max(0, zoom - 2.2) * 2.6 - Math.max(0, zoom - 3.3) * (rules.wide ? 0.2 : 4.6)) * tall; const film = rules.active; cine += ((film ? 1 : 0) - cine) * (1 - Math.exp(-dt * 3.5));
  look.lerp(film ? v1.set(...rules.cinematicLook) : v1.set(ball.x + ball.vx * 0.12, ball.r * 0.9 + Math.max(0, ball.gnd) + Math.max(0, ball.y - ball.gnd - ball.r * 2) * 0.55, ball.z + ball.vz * (L.long && !rules.inTown ? 0.16 : 0.1) - 0.4 - zoom * (L.long && !rules.inTown ? 3.4 : 2.1)), k);
  const quick = L.long && state === 'play' && !rules.inTown && !film ? Math.min(1, Math.hypot(ball.vx, ball.vz) / (ball.vt || 20)) : 0, side = rules.wide ? 1e9 : L.long && !rules.inTown ? 42 : rules.inTown ? 52 : L.half - 5 - D * 0.16; // clear of the rocks at either end
  camAt.set(THREE.MathUtils.clamp(look.x, -side, side), look.y + D * (menu ? 0.28 : rules.wide ? 0.33 : L.long && !rules.inTown ? 0.38 : 0.44 + Math.min(0.1, zoom * 0.035)), look.z + D * 1.0); camera.position.copy(camAt).lerp(v1.set(...rules.cinematicCamera(tall)), cine); // swing round to the side to watch the tower go
  const here = L.frozen ? up(look.x, look.z) : 0, film2 = cine; if (L.frozen) { const c = camera.position, there = Math.max(up(c.x, c.z) * (1 - film2) + here * film2, 0); c.y += here + Math.max(0, there - here) * (menu ? 0.5 : 0.36); c.x += veer(c.z) * (1 - film2) + veer(look.z) * film2; const f = 50 + quick * 15, near = Math.max(0.1, D * 0.02); if (Math.abs(f - camera.fov) > 0.05 || near > camera.near * 1.3) { camera.fov += (f - camera.fov) * Math.min(1, dt * 2.5); camera.near = near; camera.updateProjectionMatrix(); } }
  if (shake > 0) { shake = Math.max(0, shake - dt * 1.6); const s = shake * shake * (0.3 + zoom * 0.35); camera.position.x += Math.sin(clock * 61) * s; camera.position.y += Math.sin(clock * 73) * s; }
  if (menu) camera.lookAt(v1.set(look.x + (L.frozen ? veer(look.z) : 0), here + look.y + (tall > 1 ? 0.34 : 0.3), look.z)); else camera.lookAt(v1.set(look.x + (L.frozen ? veer(look.z) : 0), look.y + here, look.z)); // on the title, tip up: sky behind the logo, crowd below it, ball below them
}
function hud(dt) {
  const cm = ball.r * (1 + Math.max(0, ball.pulse) * 0.5) * 200, c = $('combo'); c.style.opacity = combo > 9 ? Math.min(1, comboT * 2) : 0; if (combo > 9 && c.n !== combo + (fever ? 1e4 : 0)) { c.n = combo + (fever ? 1e4 : 0); c.textContent = fever ? '×2' : '×' + combo; c.style.setProperty('--k', Math.min(1.7, 1 + combo * 0.012)); c.classList.remove('hit'); void c.offsetWidth; c.classList.add('hit'); } $('size').textContent = cm < 100 ? Math.round(cm) + ' cm' : (cm / 100).toFixed(cm < 1e4 ? 2 : 0) + ' m';
  $('goaltext').textContent = rules.goalText(ball, beaten);
  { const k = powers.kind, el = $('power'); el.hidden = !k; if (k) { if (el.k !== k) { el.k = k; $('powername').textContent = POWERS[k].name; el.style.setProperty('--c', '#' + POWERS[k].color.toString(16).padStart(6, '0')); } $('powerfill').style.transform = `scaleX(${powers.part})`; } else el.k = null; }
  { const on = rules.rush > 0; if (on !== hud.rush) { hud.rush = on; if (on) show.stop(); document.body.classList.toggle('chaos', on); } if (on) { const s = Math.ceil(rules.clock ?? rules.rush * 24); if ($('clock').n !== s) { $('clock').n = s; $('clock').textContent = s; } $('chaosfill').style.transform = `scaleX(${rules.rush})`; } }
  if (show.chaos > 0) { const s = Math.ceil(show.chaos); if ($('clock').n !== s) { $('clock').n = s; $('clock').textContent = s; } $('chaosfill').style.transform = `scaleX(${show.chaos / CHAOS})`; }
  $('fill').style.transform = `scaleX(${Math.min(1, (ball.r - L.start_r) / (L.goal - L.start_r))})`;
  if (toastT > 0 && (toastT -= dt) <= 0) { $('toast').style.opacity = 0; $('toast').classList.remove('big'); }
  const placed = []; for (const s of says) { // bubbles sit above whoever is talking, never on the ball or each other
    if (s.t <= 0) continue; s.t -= dt; const on = s.on || s.e.st === 'stuck'; if (on) v1.set(ball.x, ball.y + ball.r * 1.35, ball.z); else v1.set(s.e.x, s.e.y + (s.e.st === 'lie' ? 0.6 : 1.25), s.e.z); bend(v1).project(camera);
    const w = s.w / 2, x = THREE.MathUtils.clamp((v1.x * 0.5 + 0.5) * innerWidth, w + 10, innerWidth - w - 10); let y = (-v1.y * 0.5 + 0.5) * innerHeight - 12; const seen = v1.z < 1 && Math.abs(v1.x) < 1.05; for (const o of placed) if (Math.abs(o.x - x) < o.w + w + 6 && Math.abs(o.y - y) < 40) y = o.y - 40; if (seen) placed.push({ x, y, w });
    const pop = Math.min(1, (s.max - s.t) * 9); s.el.style.opacity = s.t > 0 && seen && y > 130 ? 1 : 0; s.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%) scale(${(pop * (1 + 0.25 * Math.sin(pop * Math.PI))).toFixed(3)}) rotate(${(Math.sin(clock * 9) * 1.6).toFixed(2)}deg)`; }
}
function step(dt) {
  clock += dt;
  if (state !== 'done') {
    if (rules.active) rules.tick(dt); rules.step?.(dt); moveBall(dt); toss(dt); sand.update(dt, ball.x, ball.z, ball.r); tide(dt); if (!benchmarkMode) show.step(dt, state === 'play' && !rules.active && !beaten && !rules.inTown); dogWatch(dt); moveEnts(dt); gags.step(dt); if (state !== 'menu') ballContacts(dt); if (!benchmarkMode) powers.step(dt, ball, state === 'play' && !rules.active); if (rules.active) { show.stop(); gags.clear(); powers.clear(); if (fever) endFever(); } tickNear(dt);
    for (const e of ents) if (e.st !== 'stuck' && !(e.b && e.mode2 === 'free') && (e.dirty || e.person || e.dog)) { orient(e); if (e.rise > 0) { const k = Math.max(0, e.rise / 0.45); e.q.slerp(e.q1, k * k); e.y = e.hy + (Math.min(e.y0, e.hy) - e.hy) * k * k; } else if (e.y0 !== undefined) { e.y0 = undefined; if (e.st === 'flee' || e.st === 'idle') e.y = e.hy; } }
    updateAttachments(dt); tickFire(dt); tickRockets(dt); cloth.step(dt, ball, clock); bricks.update(dt, ball, brickApi);
    if (ball.belly > 0) { const [left, bite] = digest(ball.belly, ball.grown, ball.r, dt); ball.belly = left; ball.grown += bite; } if (state === 'play' && !beaten && (L.long ? !rules.active : !rules.inTown)) playT += dt;
    ball.r += (Math.min(rules.cap || 6, Math.cbrt(ball.grown)) - ball.r) * Math.min(1, dt * 6);
    while (stage < L.stages.length && ball.r >= L.stages[stage][0] && !rules.active) { const text = L.stages[stage++][1]; if (!(L.stages[stage]?.[0] <= ball.r)) spurt(text); }
    if (ball.r > 1.12 && !L.long && state === 'play' && !benchmarkMode && !rules.active && !rules.gateDown) show.startChaos();
    if ((comboT -= dt) <= 0) { if (fever) endFever(); combo = chain = 0; } if (fever && (fever -= dt) <= 0) endFever(); if (fever && Math.random() < dt * 22) { const a = Math.random() * 6.28, r = ball.r * 1.15; world.spray(ball.x + Math.cos(a) * r, ball.y + ball.r * (Math.random() * 1.4 - 0.3), ball.z + Math.sin(a) * r, ball.vx * 0.2, 1.5 + Math.random() * 2, ball.vz * 0.2, 0.03 + ball.r * 0.025, [0xff5a4e, 0xffc21f, 0x2fe0d0, 0xff6ad5][Math.random() * 4 | 0]); } ball.rush = Math.max(0, ball.rush - dt * 0.7);
    ball.pulseV += (-ball.pulse * 420 - ball.pulseV * 15) * dt; ball.pulse = Math.min(0.2, ball.pulse + ball.pulseV * dt);
    if (!beaten && rules.finished(ball)) finish();
  }
  ball.squash += -ball.squash * Math.min(1, dt * 7);
  (L.frozen ? roll : vinyl)(dt, ball, Math.hypot(ball.vx, ball.vz), L.sea);
}
function draw(dt) {
  const s = ball.squash * Math.cos(clock * 24), r = ball.r * (1 + ball.pulse); ballMesh.position.set(ball.x, ball.y + ball.lift - s * r * 0.5, ball.z);
  // Squash along world up while keeping the roll.
  m1.makeScale(r * (1 + s * 0.5), r * (1 - s), r * (1 + s * 0.5)).multiply(m2.makeRotationFromQuaternion(ball.q)); m1.setPosition(ballMesh.position); ballMesh.matrixAutoUpdate = false; ballMesh.matrix.copy(m1);
  placeCam(dt); camera.updateMatrixWorld(); bend(seeThrough.uBall.value.copy(ballMesh.position)).applyMatrix4(camera.matrixWorldInverse); seeThrough.uR.value = cine > 0.05 ? 0.01 : r;
  writeEnts(dt); gags.draw(clock); drawFire(dt); drawDrops(); powers.draw(dt, clock, ball, r, (x, z) => sand.height(x, z));
  world.update(dt, ball.x, ball.z, r, camera.position, ball); hud(dt); post.render();
}
const mmss = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
function finish() {
  beaten = true; state = 'done'; for (const s of says) { s.t = 0; s.el.style.opacity = 0; } sfx.fanfare(); powers.clear(); if (fever) endFever(); const key = 'bigger-is-better.' + level.id; $('downed').textContent = level.done; let old = null; try { old = JSON.parse(localStorage.getItem(key)); } catch { /* no storage, no record */ }
  const all = Object.values(SCENES), done = all.filter(s => s.done), text = (tag, t, cls) => { const el = document.createElement(tag); el.textContent = t; if (cls) el.className = cls; return el; };
  $('verdict').textContent = complaints === SCENE_N ? 'Nothing and nobody was spared.' : complaints > SCENE_N * 0.6 ? 'The council has asked you to stop.' : complaints > 2 ? 'A strongly worded letter is on its way.' : 'Quick, tidy and almost polite.';
  $('stats').replaceChildren(...[[mmss(playT), 'time'], [(ball.r * 2).toFixed(ball.r < 50 ? 1 : 0) + ' m', 'across'], [best, 'in a row']].map(([n, l]) => { const d = text('div', l); d.prepend(text('strong', n)); return d; }));
  const fast = !old?.time || playT < old.time, more = !(old?.complaints >= complaints); $('record').textContent = !old ? 'First time down. That’s the one to beat.' : fast ? `New best time! It was ${mmss(old.time)}.` : more ? 'Most complaints yet!' : `Best time ${mmss(old.time)}, most complaints ${old.complaints}.`;
  try { localStorage.setItem(key, JSON.stringify({ time: fast ? playT : old.time, complaints: Math.max(complaints, old?.complaints || 0) })); } catch { /* fine */ }
  $('heard').textContent = `Complaints received: ${complaints} of ${SCENE_N}`; $('tally').replaceChildren(...done.map(s => text('li', s.title)), ...(done.length < all.length ? [text('li', `${all.length - done.length} still to cause`, 'todo')] : []));
  const top = Object.entries(tally).filter(([k]) => k !== 'Power-ups' && k !== 'Hedge').sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, n]) => `${n} × ${k.toLowerCase()}`); $('made').textContent = top.length ? `Mostly made of ${top.join(', ')}.` : ''; $('done').hidden = false; $('again').focus({ preventScroll: true }); $('card').scrollTop = 0;
}
$('again').onclick = () => { $('again').disabled = $('keep').disabled = true; $('again').textContent = 'Putting it all back…'; setTimeout(() => location.reload(), 60); };
$('go').onclick = () => { state = 'play'; $('start').hidden = true; document.body.classList.remove('menu'); $('go').blur(); sfx.startAudio(); if (benchmarkMode) startBenchmark(); };
$('keep').onclick = () => { state = 'play'; $('done').hidden = true; $('keep').blur(); };
$('mute').onclick = e => { const b = e.currentTarget, m = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', m); sfx.setMuted(m); b.blur(); };
function resize() { renderer.setSize(innerWidth, innerHeight, false); post.size(innerWidth, innerHeight, pixel); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

// Sustained load changes quality; isolated long frames and hidden tabs do not.
let last = performance.now(), shadowTurn = false, meter = null;
// Tap the size readout for a small speed meter.
$('size').addEventListener('click', () => { if (meter) { meter.el.remove(); meter = null; return; } const el = document.createElement('div'); el.style.cssText = 'position:fixed;left:14px;top:calc(8px + env(safe-area-inset-top));font:700 13px ui-monospace,monospace;color:#fff;background:#0009;padding:4px 8px;border-radius:6px;z-index:50;pointer-events:none'; document.body.append(el); meter = { el, n: 0, t: 0, c: 0 }; });
const simClock = createClock(), quality = createQualityController(post.level, pixel, PHONE ? Math.min(pixel, 1.4) : .65);
let benchmark = null;
function startBenchmark() {
  const read=input.read;
  benchmark={begin:performance.now(),tick:simClock.ticks,drop:simClock.dropped,samples:[],tiers:new Set(),read,viewport:[innerWidth,innerHeight],invalid:false};
  input.read=()=>{const t=(simClock.ticks-benchmark.tick)/60; const a=t<5?Math.PI:t<11?2.15:t<17?3.8:Math.PI;input.x=Math.sin(a);input.z=Math.cos(a);return input;};
}
function finishBenchmark() {
  const b=benchmark; input.read=b.read; benchmark=null;
  const gl=renderer.getContext(), ext=gl.getExtension('WEBGL_debug_renderer_info');
  const gpu=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'Not reported';
  const report={...summarizeFrames(b.samples),gpu,software:/swiftshader|llvmpipe|software|lavapipe/i.test(gpu),valid:!b.invalid,viewport:b.viewport,devicePixelRatio,qualityTiers:[...b.tiers],simulationTicks:simClock.ticks-b.tick,droppedSeconds:+(simClock.dropped-b.drop).toFixed(2),radius:+ball.r.toFixed(3),userAgent:navigator.userAgent};
  window.game.benchmarkResult=report;
  const panel=document.createElement('section'); panel.style.cssText='position:fixed;inset:8% 5% auto;max-width:600px;margin:auto;padding:20px;background:#14232a;color:white;z-index:10000;border-radius:12px;font:14px system-ui;max-height:80vh;overflow:auto';
  const title=document.createElement('h2');title.textContent='20-second benchmark';const pre=document.createElement('pre');pre.style.whiteSpace='pre-wrap';pre.textContent=JSON.stringify(report,null,2);
  const save=document.createElement('button');save.textContent='Save results';save.onclick=()=>{const url=URL.createObjectURL(new Blob([pre.textContent],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='beach-benchmark.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
  const close=document.createElement('button');close.textContent='Continue playing';close.onclick=()=>panel.remove();panel.append(title,pre,save,close);document.body.append(panel);
}
addEventListener('visibilitychange',()=>{quality.reset();if(benchmark)benchmark.invalid=true;last=performance.now();});
addEventListener('resize',()=>{if(benchmark)benchmark.invalid=true;});
function loop(now) {
  const raw = Math.max(0, (now - last) / 1000); last = now;
  const q = document.hidden ? null : quality.sample(raw);
  if(q){post.set(q.level);world.setQuality?.(q.level);if(pixel!==q.pixel){pixel=q.pixel;renderer.setPixelRatio(pixel);resize();}}
  const dt = Math.min(raw, 0.1); slowmo = Math.max(0, slowmo - dt);
  const t0=performance.now();
  simClock.advance(raw, rules.active ? 0.62 : slowmo > 0 ? 0.35 : 1, step);
  const t1=performance.now();renderer.info.reset();
  if (PHONE) { renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = shadowTurn = !shadowTurn; } // shadows at half rate
  draw(dt);
  if (meter) { meter.n++; meter.t += raw; meter.c += performance.now() - t0; if (meter.t > 0.5) { meter.el.textContent = Math.round(meter.n / meter.t) + ' fps  ' + (meter.c / meter.n).toFixed(1) + ' ms  ' + pixel.toFixed(2) + 'x  q' + post.level + '  ' + Math.round(renderer.info.render.triangles / 1000) + 'k'; meter.n = meter.t = meter.c = 0; } }
  if(benchmark){
    const elapsed=now-benchmark.begin;
    if(elapsed>=3000 && raw>0){benchmark.samples.push({ms:raw*1000,sim:t1-t0,draw:performance.now()-t1,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles});benchmark.tiers.add(post.level+' @ '+pixel.toFixed(2));}
    if(elapsed>=23000)finishBenchmark();
  }
  requestAnimationFrame(loop);
}
for (const [i, e] of ents.entries()) { e.bodyId = i; e.far = false; e.gy = e.gx = e.gz = 0; orient(e); }
for (const e of ents) { if (/hidden|roof|perch|swim|buried|lie|hang/.test(e.st) || (e.person && (e.pose === 'sit' || e.hut !== undefined)) || (!e.person && !e.dog && !e.solid)) continue; bodies.add(e, e.person || e.dog || e.T?.mover ? 'led' : ROOTS[e.type] ? 'rooted' : 'free'); if (e.mode2 === 'free' && !e.sea) e.b.sleep(); }
grid.rebuild(ents, e => !['stuck','roof','hidden','topple','perch'].includes(e.st));
window.game = { bodies, knock, blast, powers, show, gags, rules, poke, tide, get near() { return near; }, get fever() { return fever; }, get combo() { return combo; }, get best() { return best; }, physicsStats, simClock, grid, sand, slam, camera, renderer, post, THREE, world, cloth, burning, ignite, SCENES, take, get complaints() { return complaints; }, ball, ents, bricks, input, tally, step, draw, L, get state() { return state; }, get towerDown() { return rules.gateDown; } };
requestAnimationFrame(loop);
$('go').textContent = benchmarkMode ? 'Run benchmark' : 'Roll'; $('go').disabled = false;

return window.game;
}
