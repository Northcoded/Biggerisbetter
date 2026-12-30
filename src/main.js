import * as THREE from 'three';
import { PROPS, PERSON, part, build } from './props.js';
import { createWorld } from './world.js';
import { createBricks, BRICK } from './bricks.js';
import { createInput } from './input.js';
import { beach } from './levels/beach.js';
import * as sfx from './audio.js';

const $ = id => document.getElementById(id), canvas = $('game');
let seed = 7; const rng = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const L = beach(rng), PEOPLE_N = L.people.length, MAX_BRICKS = 480;

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
let pixel = Math.min(devicePixelRatio, 2); renderer.setPixelRatio(pixel);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, 0.1, 400);
const world = createWorld(scene, L), bricks = createBricks(scene, L.huts, L), input = createInput(canvas);

// ---------- Ball
const COL = [0xff4438, 0xfff6e2, 0xffc21f, 0xfff6e2, 0x149fd8, 0xfff6e2], SEG = 36;
const ballMesh = new THREE.Mesh(build([part(new THREE.SphereGeometry(1, SEG, 24), 0xffffff)], false), new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 70, specular: 0x665544 }));
{ const g = ballMesh.geometry, p = g.attributes.position, c = g.attributes.color, k = new THREE.Color();
  for (let i = 0; i < p.count; i += 3) { const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3;
    k.set(Math.abs(y) > 0.965 ? 0xfff6e2 : COL[Math.floor((Math.atan2(z, x) + Math.PI) / (Math.PI * 2) * 6) % 6]); for (let j = 0; j < 3; j++) k.toArray(c.array, (i + j) * 3); }
  g.setAttribute('normal', p.clone()); }
ballMesh.castShadow = ballMesh.receiveShadow = true; scene.add(ballMesh);
const ball = { x: L.start[0], y: L.start_r, z: L.start[1], r: L.start_r, grown: L.start_r ** 3, vx: 0, vy: 0, vz: 0, q: new THREE.Quaternion(0.35, 0, 0.2, 0.9).normalize(), squash: 0, lift: 0, air: false };

// ---------- Objects
// Anything between the camera and the ball dissolves in a dither pattern, so palms never hide the action.
const seeThrough = { uBall: { value: new THREE.Vector3() }, uR: { value: 1 } };
function dissolve(m) {
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, seeThrough);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSee;').replace('#include <project_vertex>', '#include <project_vertex>\nvSee = mvPosition.xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSee; uniform vec3 uBall; uniform float uR;').replace('void main() {', `void main() {
      if (-vSee.z < -uBall.z - uR * 1.9) { float off = length(vSee.xy / -vSee.z - uBall.xy / -uBall.z) * -uBall.z / uR;
        vec2 g = mod(floor(gl_FragCoord.xy), 4.); float th = fract((g.x * 5. + g.y * 7.) / 16. + .03); if (th > smoothstep(1.6, 3.2, off) + .06) discard; }`);
  };
  return m;
}
const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), ents = [], meshes = {}, colour = new THREE.Color();
const inst = (geo, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m; };
const UP = new THREE.Vector3(0, 1, 0), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), eu = new THREE.Euler();
for (const h of bricks.huts) L.props.push({ type: 'roof', x: h.x, z: h.z, yaw: 0, up: h.top, hut: h });
for (const type in PROPS) {
  const T = PROPS[type], all = L.props.filter(p => p.type === type); if (!all.length) continue;
  const geo = T.geo(), b = geo.boundingBox, mesh = meshes[type] = inst(geo, all.length);
  const half = [b.max.x, b.max.y, b.max.z], thin = Math.min(...half);
  all.forEach((p, i) => { const s = type === 'roof' ? p.hut.w / 4.4 : type === 'tower' || type === 'fence' ? 1 : 0.88 + rng() * 0.28;
    const e = { T, mesh, i, x: p.x, z: p.z, y: half[1] * s + (p.up || 0), h: half[1] * 2 * s, hy: half[1] * s, long: Math.max(...half) * s, thin: thin * s, s, yaw: p.yaw, q: new THREE.Quaternion(), st: p.up ? 'roof' : 'idle', wob: 0, wt: 0, vy: 0, vx: 0, vz: 0, label: T.label, need: T.need, gain: T.gain, foot: T.foot * s, dirty: true, phase: rng() * 9 };
    if (p.hut) p.hut.roof = e; mesh.setColorAt(i, colour.set(T.tints[Math.floor(rng() * T.tints.length)])); ents.push(e); });
}
const pm = [inst(PERSON.skin(), PEOPLE_N), inst(PERSON.suit(), PEOPLE_N), inst(PERSON.arm(), PEOPLE_N * 2), inst(PERSON.leg(), PEOPLE_N * 2)];
L.people.forEach((p, i) => {
  const s = 0.92 + rng() * 0.2, skin = PERSON.skins[Math.floor(rng() * PERSON.skins.length)], suit = PERSON.suits[Math.floor(rng() * PERSON.suits.length)];
  pm[0].setColorAt(i, colour.set(skin)); pm[1].setColorAt(i, colour.set(suit)); for (const k of [0, 1]) { pm[2].setColorAt(i * 2 + k, colour.set(skin)); pm[3].setColorAt(i * 2 + k, colour.set(skin)); }
  ents.push({ person: true, i, x: p.x, z: p.z, y: p.lie ? 0.22 : 0.85 * s, hy: 0.85 * s, h: 1.7 * s, long: 0.85 * s, thin: 0.16, s, yaw: p.yaw, q: new THREE.Quaternion(), st: p.lie ? 'lie' : 'idle', wob: 0, wt: 0, vy: 0, vx: 0, vz: 0, label: PERSON.labels[i % PERSON.labels.length], need: PERSON.need, gain: PERSON.gain, foot: PERSON.foot, pitch: 150 + rng() * 240, phase: rng() * 9, next: rng() * 3, dirty: true });
});
const tower = ents.find(e => e.T === PROPS.tower);

// ---------- Speech bubbles
const says = Array.from({ length: 4 }, () => { const el = document.createElement('div'); el.className = 'say'; document.body.append(el); return { el, t: 0, e: null }; });
const MUFFLED = ['mmmph!', 'mmf mmf', 'hrrmmgh', 'mpphhh!', 'mmrrf?', 'hmmnnngh'], CLEAR = ['Not again!', 'My sunscreen!', 'I had a booking!', 'Is this the queue?', 'Tell Linda!', 'I can see my hut!', 'Wheee?', 'Which way is up?', 'I’m on holiday!', 'Sand. Everywhere.'], FLEE = ['Nope!', 'BALL!', 'Run, Keith!', 'Not the towel!', 'It’s eating people!', 'Leg it!'], SMALL = ['Aww.', 'Cute ball.', 'Oi!', 'Watch it, pal.'];
const pick = a => a[Math.random() * a.length | 0];
function say(e, text, t = 1.3) { const s = says.find(s => s.t <= 0); if (!s || says.some(o => o.t > 0 && o.e === e)) return; s.e = e; s.t = t; s.el.textContent = text; }

// ---------- Growing
const tally = {}; let toastT = 0, state = 'menu', beaten = false, clock = 0, shake = 0, towerDown = false;
function toast(t) { $('toast').textContent = t; $('toast').style.opacity = 1; toastT = 1.6; }
function attach(e) {
  // Store where it hit in the ball's own frame, so it rolls with the ball for good.
  v1.set(e.x - ball.x, e.y - ball.y, e.z - ball.z); e.d = v1.length() || 1; v1.divideScalar(e.d);
  q1.copy(ball.q).invert(); e.dir = v1.clone().applyQuaternion(q1); e.lq = q1.clone().multiply(e.q);
}
function grow(g) { ball.grown += g; ball.squash = Math.min(0.12, ball.squash + 0.02); }
function take(e) {
  attach(e); e.st = 'stuck'; e.fit = 1; grow(e.gain); sfx.pop(ball.r);
  const key = e.person ? 'Very upset people' : e.label; tally[key] = (tally[key] || 0) + 1; toast(e.label);
  world.puff(e.x, Math.min(e.y, ball.r), e.z, e.gain > 0.1 ? 10 : 4, 0.05 + ball.r * 0.05, 1.5 + ball.r, [0xffe9b8, 0xffffff, 0xffc21f]);
  if (e.person) { if (!sfx.classicScream()) sfx.voice(e.pitch * 1.3, 0.9, false); e.next = 0.5 + Math.random(); if (Math.random() < 0.5) say(e, pick(CLEAR)); }
  if (e.T && e.gain >= 0.3) { sfx.thud(); shake = 0.35; }
  if (e === tower) { towerDown = true; shake = 0.9; sfx.fanfare(); toast('THE LIFEGUARD TOWER'); world.puff(e.x, 3, e.z, 90, 0.25, 11, [0xff4438, 0xfff6e2, 0xffc21f, 0x149fd8]); }
}
const brickApi = {
  take(b) { attach(b); grow(BRICK.gain); sfx.crunch(0.8); tally.Bricks = (tally.Bricks || 0) + 1; if (Math.random() < 0.15) world.puff(b.x, b.y, b.z, 2, 0.14, 3, [b.H.color, 0xffe9cf]); if (bricks.stuck.length > MAX_BRICKS) bricks.hide(bricks.stuck.shift()); },
  land(b) { if (Math.random() < 0.1) { sfx.crunch(0.5); world.puff(b.x, 0.1, b.z, 2, 0.13, 2, [0xffe9cf]); } },
  crumble(H, n) { sfx.crunch(1); shake = Math.max(shake, Math.min(0.4, n * 0.02)); },
  roof(e) { e.st = 'fall'; e.vy = 0; e.spin = 0.25; },
};

dissolve(mat); dissolve(bricks.material);

// ---------- Ball movement
function moveBall(dt) {
  const i = input.read(), r = ball.r, top = 4.2 + r * 3.1, playing = state === 'play', ix = playing ? i.x : 0, iz = playing ? i.z : 0;
  const wet = ball.z > L.sea ? 0.55 : 1, k = 1 - Math.exp(-dt * (ix || iz ? 3 : 1.6) * (ball.air ? 0.3 : 1));
  ball.vx += (ix * top * wet - ball.vx) * k; ball.vz += (iz * top * wet - ball.vz) * k;
  if (i.hop && playing && !ball.air) { ball.vy = Math.sqrt(2 * 16 * (0.5 + r * 0.75)); ball.air = true; ball.squash = -0.16; sfx.pop(r * 2); }
  i.hop = false;
  const ox = ball.x, oz = ball.z; ball.x += ball.vx * dt; ball.z += ball.vz * dt;
  if (ball.air) { ball.vy -= 16 * dt; ball.y += ball.vy * dt; if (ball.y <= r) { const hit = -ball.vy; ball.y = r; ball.vy = 0; ball.air = false; slam(hit); } } else ball.y = r;

  let bonk = bricks.block(ball);
  const wall = (over, axis) => { if (over) { bonk = bonk || Math.abs(ball[axis]) > 2; ball[axis] *= -0.4; } };
  const beyond = oz < L.wall + r - 0.05 && towerDown && Math.abs(ox) <= L.gap - r + 0.1;
  if (beyond && ball.z < L.wall + r) { const m = Math.max(0.1, L.gap - r); const c = THREE.MathUtils.clamp(ball.x, -m, m); wall(c !== ball.x, 'vx'); ball.x = c; if (ball.z < L.far) { ball.z = L.far; wall(true, 'vz'); } }
  else {
    const m = L.half - r; let c = THREE.MathUtils.clamp(ball.x, -m, m); wall(c !== ball.x, 'vx'); ball.x = c;
    const inGap = towerDown && Math.abs(ball.x) <= L.gap - r, front = L.wall + r;
    c = Math.min(L.near, inGap ? ball.z : Math.max(front, ball.z)); wall(c !== ball.z, 'vz'); ball.z = c;
  }
  if (bonk) { ball.squash = 0.12; sfx.thud(0.5); }

  // Roll: axis is up x velocity, so the top of the ball moves the way you're going.
  const dx = ball.x - ox, dz = ball.z - oz, d = Math.hypot(dx, dz);
  if (d > 1e-6) { ball.q.premultiply(q1.setFromAxisAngle(v1.set(dz / d, 0, -dx / d), d / r)).normalize(); }
  const sp = Math.hypot(ball.vx, ball.vz);
  world.draw(ball.x, ball.z, r, !ball.air && ball.z < L.sea && ball.z > L.wall);
  if (!ball.air && sp > 2 && Math.random() < sp * dt * 2.2) world.puff(ball.x - ball.vx / sp * r * 0.5, 0.05, ball.z - ball.vz / sp * r * 0.5, 1, 0.05 + r * 0.07, 0.8 + r * 0.5, ball.z > L.sea ? [0xffffff, 0xbdf3ee] : ball.z < L.wall ? [0xffffff] : [0xf6d79c, 0xe9b873]);
}
function slam(v) {
  const r = ball.r; ball.squash = Math.min(0.3, v * 0.035); shake = Math.max(shake, Math.min(0.5, r * 0.13)); sfx.thud(Math.min(1, 0.3 + r * 0.3));
  world.puff(ball.x, 0.1, ball.z, 14, 0.06 + r * 0.08, 2 + r * 2, [0xf6d79c, 0xffe9b8]);
  for (const e of ents) { if (e.st === 'stuck' || e.st === 'roof' || e === tower) continue; const d = Math.hypot(e.x - ball.x, e.z - ball.z); if (d < r * 3.5 + 1 && e.long < r * 4) { e.wob = 1; e.wt = 0; if (e.st !== 'fall') { e.base = e.st; e.st = 'fall'; e.vy = 2 + r * 1.6 * (1 - d / (r * 3.5 + 1)); e.vx = e.vz = 0; } } }
}

// ---------- Objects each frame
function moveEnts(dt) {
  const r = ball.r, limit = L.half - 1.5;
  for (const e of ents) {
    if (e.st === 'stuck' || e.st === 'roof') continue;
    const dx = e.x - ball.x, dz = e.z - ball.z, d = Math.hypot(dx, dz) || 0.001;
    if (e.st === 'fall') { e.vy -= 14 * dt; e.y += e.vy * dt; if (e.spin) { e.yaw += e.spin * dt; e.wob = 0.6; } const f = e.base === 'lie' ? 0.22 : e.hy; if (e.y <= f) { e.y = f; e.st = e.base || 'idle'; e.base = null; if (e.spin) { sfx.thud(); shake = 0.4; world.puff(e.x, 0.2, e.z, 26, 0.25, 6, [0xffe9b8, 0xf0c066]); e.spin = 0; } } e.dirty = true; }
    if (d > r * 5 + 16) { if (e.person) e.far = true; continue; } e.far = false;
    // Reactions
    if (e.person && e.st !== 'fall') {
      const scary = r > 0.62 && d < r * 3 + 3.2;
      if (scary && e.st !== 'flee') { e.st = 'flee'; e.y = e.hy; e.wob = 1; e.wt = 0; e.dirty = true; if (Math.random() < 0.35) say(e, pick(FLEE), 1); if (Math.random() < 0.6) sfx.voice(e.pitch * 1.2, 0.8, false); }
      if (e.st === 'flee') { if (d > r * 3 + 9) e.st = 'idle'; else { const sp = 2.3 + r * 0.7, w = Math.sin(clock * 3 + e.phase) * 0.7, a = Math.atan2(dx, dz) + w; e.yaw = a; e.x += Math.sin(a) * sp * dt; e.z += Math.cos(a) * sp * dt; } }
    } else if (e.T?.mover && r > 0.36 && d < r * 3 + 1.2 && e.st === 'idle') { const a = Math.atan2(dx, dz) + Math.sin(clock * 5 + e.phase); e.yaw = a + 1.57; e.x += Math.sin(a) * 1.5 * dt; e.z += Math.cos(a) * 1.5 * dt; e.dirty = true; }
    e.x = THREE.MathUtils.clamp(e.x, -limit, limit); if (e.z < L.wall + 1 || e.z > L.near - 1) e.z = THREE.MathUtils.clamp(e.z, L.wall + 1, L.near - 1);
    // Contact
    const top = Math.min(r, e.y + e.hy), touch = Math.sqrt(Math.max(0, r * r - (r - top) ** 2)), reach = r >= e.need ? Math.max(touch, r * 0.72) : touch, gap = ball.y - r;
    if (d < reach + e.foot * (r >= e.need ? 0.8 : 1) && gap < e.y + e.hy && e.y - e.hy < ball.y + r) {
      if (r >= e.need) { take(e); continue; }
      if (!e.T?.flat && e.st !== 'lie') {
        const nx = -dx / d, nz = -dz / d, push = reach + e.foot - d; ball.x += nx * push; ball.z += nz * push;
        const v = ball.vx * nx + ball.vz * nz; if (v < 0) { ball.vx -= 1.5 * v * nx; ball.vz -= 1.5 * v * nz; if (v < -1) { e.wob = 1; e.wt = 0; ball.squash = 0.1; sfx.thud(0.3); if (e.person) { say(e, pick(SMALL)); sfx.voice(e.pitch, 0.8, false); } } }
      }
    }
    if (e.wob > 0) { e.wob = Math.max(0, e.wob - dt * 1.3); e.wt += dt; e.dirty = true; }
  }
}
const limb = (e, k) => { // [swing x, spread z]
  const t = clock, p = e.phase + k * 1.9, side = k % 2 ? 1 : -1;
  if (e.st === 'stuck') return k < 2 ? [Math.sin(t * 13 + p) * 1.1, side * (1.7 + Math.sin(t * 9 + p) * 0.9)] : [Math.sin(t * 12 + p) * 0.9, side * (0.35 + 0.25 * Math.sin(t * 7 + p))];
  if (e.st === 'flee' || e.st === 'fall') return k < 2 ? [Math.sin(t * 15 + p) * 0.6, side * (2.7 + Math.sin(t * 11 + p) * 0.35)] : [Math.sin(t * 17 + (k - 2) * Math.PI) * 1, 0];
  if (e.st === 'lie') return k < 2 ? [0, side * (k ? 2.5 : 0.35)] : [0, side * 0.12];
  return k === 1 && Math.sin(t * 0.5 + e.phase) > 0.4 ? [0, 2.6 + Math.sin(t * 8) * 0.35] : [Math.sin(t * 1.5 + p) * 0.12, k < 2 ? side * 0.15 : 0];
};
let bounce = 0;
function writeEnts(dt) {
  const r = ball.r, cy = ball.y + ball.lift; let low = 0;
  for (const e of ents) {
    if (e.st === 'stuck') {
      const fit = Math.min(1, r * 0.85 / e.long); e.fit += (fit - e.fit) * Math.min(1, dt * 5); // giant things squash to fit until you outgrow them
      const want = r + e.thin * e.fit * 0.55; e.d += (want - e.d) * Math.min(1, dt * 9);
      v1.copy(e.dir).applyQuaternion(ball.q).multiplyScalar(e.d); e.x = ball.x + v1.x; e.y = cy + v1.y; e.z = ball.z + v1.z; e.q.copy(ball.q).multiply(e.lq);
      if (e.long > r * 0.3) low = Math.max(low, -(e.y - e.thin));
      if (e.person && (e.next -= dt) <= 0 && state === 'play') { // Muffled underneath, clear on top.
        const up = THREE.MathUtils.clamp((e.y - cy) / r * 0.5 + 0.5, 0, 1); e.next = 1.6 + Math.random() * 3.5;
        sfx.voice(e.pitch * (1 + up * 0.3), up, true); if (Math.random() < 0.55) say(e, up < 0.55 ? pick(MUFFLED) : pick(CLEAR)); }
    } else {
      if (e.person ? e.far && !e.dirty : !e.dirty) continue;
      const w = e.wob * Math.sin(e.wt * 22) * 0.3; e.q.setFromEuler(eu.set(e.st === 'lie' ? -1.57 : e.st === 'flee' ? 0.18 : w, e.yaw, w * 0.8, 'YXZ')); e.dirty = false;
    }
    m1.compose(v2.set(e.x, e.y + (e.st === 'flee' ? Math.abs(Math.sin(clock * 17)) * 0.12 : 0), e.z), e.q, v1.setScalar(e.s * (e.st === 'stuck' ? e.fit : 1)));
    if (!e.person) { e.mesh.setMatrixAt(e.i, m1); e.mesh.instanceMatrix.needsUpdate = true; continue; }
    pm[0].setMatrixAt(e.i, m1); pm[1].setMatrixAt(e.i, m1);
    for (let k = 0; k < 4; k++) { const [a, b] = limb(e, k), j = PERSON.joints[k]; m2.compose(v2.set(j[0], j[1], 0), q2.setFromEuler(eu.set(a, 0, b, 'ZXY')), one).premultiply(m1); pm[k < 2 ? 2 : 3].setMatrixAt(e.i * 2 + k % 2, m2); }
  }
  for (const m of pm) m.instanceMatrix.needsUpdate = true;
  for (const b of bricks.stuck) { b.d += (r + 0.1 - b.d) * Math.min(1, dt * 9); v1.copy(b.dir).applyQuaternion(ball.q).multiplyScalar(b.d); bricks.setMatrix(b, m1.compose(v2.set(ball.x + v1.x, cy + v1.y, ball.z + v1.z), q1.copy(ball.q).multiply(b.lq), one)); }
  bricks.flush();
  // Lumpy ride: big things underneath lift the ball a little.
  bounce = Math.min(r * 0.14, low * 0.45); ball.lift += (bounce - ball.lift) * Math.min(1, dt * 12);
}

// ---------- Camera and HUD
const look = new THREE.Vector3(ball.x, ball.r, ball.z), camAt = new THREE.Vector3(); let zoom = 1.3;
function placeCam(dt) {
  const k = 1 - Math.exp(-dt * 5), tall = innerWidth < innerHeight ? 1.35 : 1, menu = state === 'menu'; zoom += (ball.r - zoom) * (1 - Math.exp(-dt * 2));
  const D = ((menu ? 3.4 : 2.6) + zoom * 5.2) * tall; look.lerp(v1.set(ball.x + ball.vx * 0.12, ball.r * 0.9, ball.z + ball.vz * 0.1 - zoom), k);
  camAt.set(look.x, look.y + D * (menu ? 0.28 : 0.52), look.z + D * 0.92); camera.position.copy(camAt);
  if (shake > 0) { shake = Math.max(0, shake - dt * 1.6); const s = shake * shake * (0.3 + zoom * 0.35); camera.position.x += Math.sin(clock * 61) * s; camera.position.y += Math.sin(clock * 73) * s; }
  camera.lookAt(look);
}
function hud(dt) {
  const cm = ball.r * 200; $('size').textContent = cm < 100 ? Math.round(cm) + ' cm' : (cm / 100).toFixed(2) + ' m';
  $('goaltext').textContent = !towerDown ? ball.r >= L.goal ? L.goalText + '. Now!' : `${L.goalText} at ${(L.goal * 2).toFixed(1)}\u00a0m` : beaten ? 'Roll free' : 'Tower down! Head for the snow';
  $('fill').style.transform = `scaleX(${Math.min(1, (ball.r - L.start_r) / (L.goal - L.start_r))})`;
  if (toastT > 0 && (toastT -= dt) <= 0) $('toast').style.opacity = 0;
  for (const s of says) { if (s.t <= 0) continue; s.t -= dt; v1.set(s.e.x, s.e.y + (s.e.st === 'lie' ? 0.6 : 1.2), s.e.z).project(camera); const x = (v1.x * 0.5 + 0.5) * innerWidth, y = (-v1.y * 0.5 + 0.5) * innerHeight; s.el.style.opacity = s.t > 0 && v1.z < 1 && y > 76 ? 1 : 0; s.el.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%) rotate(${Math.sin(clock * 14) * 3}deg)`; }
}
function step(dt) {
  clock += dt;
  if (state !== 'done') {
    moveBall(dt); moveEnts(dt); bricks.update(dt, ball, brickApi);
    ball.r += (Math.min(6, Math.cbrt(ball.grown)) - ball.r) * Math.min(1, dt * 5);
    if (!beaten && towerDown && ball.z < L.finish) finish();
  }
  ball.squash += -ball.squash * Math.min(1, dt * 7);
}
function draw(dt) {
  writeEnts(dt);
  const s = ball.squash * Math.cos(clock * 24), r = ball.r; ballMesh.position.set(ball.x, ball.y + ball.lift - s * r * 0.5, ball.z);
  // Squash along world up while keeping the roll.
  m1.makeScale(r * (1 + s * 0.5), r * (1 - s), r * (1 + s * 0.5)).multiply(m2.makeRotationFromQuaternion(ball.q)); m1.setPosition(ballMesh.position); ballMesh.matrixAutoUpdate = false; ballMesh.matrix.copy(m1);
  placeCam(dt); camera.updateMatrixWorld(); seeThrough.uBall.value.copy(ballMesh.position).applyMatrix4(camera.matrixWorldInverse); seeThrough.uR.value = r;
  world.update(dt, ball.x, ball.z, r, camera.position); hud(dt); renderer.render(scene, camera);
}
function finish() {
  beaten = true; state = 'done'; sfx.fanfare(); $('tally').replaceChildren(...Object.entries(tally).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, n]) => { const li = document.createElement('li'), a = document.createElement('span'), b = document.createElement('span'); a.textContent = k; b.textContent = n; li.append(a, b); return li; }));
  $('done').hidden = false; $('keep').focus();
}
$('go').onclick = () => { state = 'play'; $('start').hidden = true; $('go').blur(); sfx.startAudio(); };
$('keep').onclick = () => { state = 'play'; $('done').hidden = true; $('keep').blur(); };
$('mute').onclick = e => { const b = e.currentTarget, m = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', m); b.textContent = m ? 'Sound off' : 'Sound on'; sfx.setMuted(m); b.blur(); };
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

// Fixed physics step so it plays the same on every screen. Resolution drops if the phone struggles.
let last = performance.now(), acc = 0, slow = 0; const STEP = 1 / 60;
function loop(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now; acc += dt; while (acc >= STEP) { step(STEP); acc -= STEP; }
  draw(Math.max(dt, 0.001)); slow = slow * 0.97 + dt * 0.03;
  if (slow > 0.026 && pixel > 0.9) { pixel = Math.max(0.9, pixel * 0.85); renderer.setPixelRatio(pixel); resize(); slow = 0.016; }
  requestAnimationFrame(loop);
}
for (const e of ents) e.far = false;
window.game = { ball, ents, bricks, input, tally, step, draw, L, get state() { return state; }, get towerDown() { return towerDown; } };
requestAnimationFrame(loop);
