// One physical world for everything loose on the beach (Rapier). Props, people, bricks and the ball share contacts;
// the sand is solid ground made of tiles that are rebuilt wherever it has been dug, and water holds things up.
import { slope, bankSlope } from '../hill.js';
import RAPIER from '@dimforge/rapier3d-compat';
export const ready = () => RAPIER.init();

const G = { GROUND: 1, PROP: 2, BALL: 4, PERSON: 8, EDIBLE: 16, WALL: 32, LUMP: 64 }, mask = (is, hits) => (is << 16) | hits;
const SOLID = mask(G.PROP, 127), EDIBLE = mask(G.EDIBLE, 127 & ~G.BALL & ~G.LUMP), HUMAN = mask(G.PERSON, G.PROP | G.EDIBLE | G.BALL | G.GROUND | G.WALL | G.LUMP), SOFT = mask(G.PERSON, G.PROP | G.EDIBLE | G.GROUND | G.WALL);
// Things that are more than a lump: [kind, ...size, x, y, z] in metres from the middle of the base, before centring.
const post = (x, z, h, r = 0.1) => ['cyl', h / 2, r, x, h / 2, z];
export const SHAPES = {
  umbrella: [post(0, 0, 2.5, 0.06), ['cone', 0.36, 1.35, 0, 2.2, 0]], palm: [['cyl', 1.3, 0.3, 0.05, 1.3, 0], ['cyl', 1.3, 0.25, 0.6, 3.8, 0], ['ball', 0.8, 1.15, 5.1, 0]],
  tent: [post(-1.9, -1.5, 2.4), post(1.9, -1.5, 2.4), post(-1.9, 1.5, 2.4), post(1.9, 1.5, 2.4), ['box', 2.1, 0.2, 1.7, 0, 2.6, 0], ['cone', 0.4, 1.7, 0, 3.1, 0]],
  arch: [post(-1.3, 0, 1.6, 0.16), post(1.3, 0, 1.6, 0.16), ['box', 0.9, 0.25, 0.18, 0, 2.6, 0]], net: [post(-2.6, 0, 2.3), post(2.6, 0, 2.3), ['box', 2.6, 0.45, 0.05, 0, 1.74, 0]], line: [post(-2.4, 0, 2.1), post(2.4, 0, 2.1)],
  tower: [post(-1.7, -1.4, 3.4, 0.28), post(1.7, -1.4, 3.4, 0.28), post(-1.7, 1.4, 3.4, 0.28), post(1.7, 1.4, 3.4, 0.28), ['box', 1.7, 1, 0.1, 0, 1.8, -1.4], ['box', 1.7, 1, 0.1, 0, 1.8, 1.4], ['box', 2.1, 1.3, 1.8, 0, 4.6, 0]],
  picnic: [['box', 1.26, 0.07, 0.57, 0, 0.9, 0], ['box', 1.26, 0.06, 0.2, 0, 0.53, 0.97], ['box', 1.26, 0.06, 0.2, 0, 0.53, -0.97], ['box', 0.08, 0.45, 0.9, -0.88, 0.45, 0], ['box', 0.08, 0.45, 0.9, 0.88, 0.45, 0]],
  footy: [['ball', 0.175, 0, 0.17, 0]], volley: [['ball', 0.17, 0, 0.17, 0]],
};
// How hard a shove (mass x speed) it takes to pull something out of the ground.
export const ROOTS = { umbrella: 0.45, board: 0.12, fence: 2.6, arch: 1.1, net: 1.4, tent: 3, stall: 4, loo: 2.6, phone: 7, horse: 9, car: 14, palm: 16, line: Infinity, tower: Infinity, castle: Infinity };
const NONE = new Set(['shell', 'star', 'conch', 'towel', 'mat', 'roof', 'fin']), DENSITY = { timber: 1.2, plastic: 0.55, cloth: 0.4, leaves: 0.7, powder: 1 }, ROLLS = /footy|volley|barrel|bun|duck|ring/;
export const hasBody = (type, p) => !NONE.has(type) && !p.rally;

export function createBodies({ L, sand, huts, phone }) {
  const world = new RAPIER.World({ x: 0, y: -15, z: 0 }), queue = new RAPIER.EventQueue(true), owner = new Map(), live = new Set(), all = new Set(), people = new Set(), GROUND = { ground: true }, BALL = { ball: true }, WALL = { wall: true };
  world.timestep = 1 / 60; world.numSolverIterations = phone ? 2 : 4;
  const own = (c, o) => { owner.set(c.handle, o); return c; }, fixed = (d, o, g = mask(G.WALL, 127)) => own(world.createCollider(d.setCollisionGroups(g).setFriction(0.6)), o);

  // ---- Ground: 6.4 m tiles
  const S = 6.4, N = phone ? 24 : 32, X0 = sand.x0, TX = sand.tx || 16, TZ = sand.tz || 8, tiles = new Map(), age = new Map(); let tick = 0, Z0 = sand.z0, moved = sand.moved || 0;
  function tile(t) {
    const a = t % TX, b = Math.floor(t / TX), h = new Float32Array((N + 1) * (N + 1)), k = S / N; for (let c = 0; c <= N; c++) for (let r = 0; r <= N; r++) h[c * (N + 1) + r] = sand.floor(X0 + a * S + c * k, Z0 + b * S + r * k);
    const old = tiles.get(t); if (old) { owner.delete(old.handle); world.removeCollider(old, false); }
    tiles.set(t, own(world.createCollider(RAPIER.ColliderDesc.heightfield(N, N, h, { x: S, y: 1, z: S }, 1).setTranslation(X0 + (a + 0.5) * S, 0, Z0 + (b + 0.5) * S).setFriction(0.95).setRestitution(0).setCollisionGroups(mask(G.GROUND, 127))), GROUND)); age.set(t, tick);
  }
  for (let t = 0; t < TX * TZ; t++) tile(t);
  if (!L.long) { const n = 8, h = new Float32Array((n + 1) * 2), z0 = Z0 + TZ * S, d = 12; for (let r = 0; r <= n; r++) h[r] = h[n + 1 + r] = sand.floor(0, z0 + r / n * d); own(world.createCollider(RAPIER.ColliderDesc.heightfield(n, 1, h, { x: 120, y: 1, z: d }).setTranslation(0, 0, z0 + d / 2).setCollisionGroups(mask(G.GROUND, 127))), GROUND); }
  const wall = (x, z, hx, hz) => fixed(RAPIER.ColliderDesc.cuboid(hx, 6, hz).setTranslation(x, 5, z), WALL), Wx = (L.half - L.gap) / 2;
  wall(-L.gap - Wx, L.wall - 1, Wx + 1, 1); wall(L.gap + Wx, L.wall - 1, Wx + 1, 1); const mid = (L.near + L.wall) / 2, run = (L.near - L.wall) / 2 + 12; wall(-L.half - 1, mid, 1, run); wall(L.half + 1, mid, 1, run); wall(0, L.near + 0.8, 50, 1); let gate = wall(0, L.wall - 1, L.gap, 1);
  // Hut walls in columns, each gone once half its bricks are.
  const columns = huts.map(H => { const m = new Map(); for (const b of H.bricks) { const u = b.turn ? b.z - H.z : b.x - H.x, k = [b.turn, Math.sign(b.turn ? b.x - H.x : b.z - H.z), Math.floor(u / 1.24)].join(); (m.get(k) || m.set(k, []).get(k)).push(b); }
    return { H, left: H.left, list: [...m.values()].map(bs => { const lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9]; for (const b of bs) { const h = b.turn ? [0.155, 0.155, 0.31] : [0.31, 0.155, 0.155]; [b.x, b.y, b.z].forEach((v, i) => { lo[i] = Math.min(lo[i], v - h[i]); hi[i] = Math.max(hi[i], v + h[i]); }); }
      return { bs, c: fixed(RAPIER.ColliderDesc.cuboid(...lo.map((v, i) => (hi[i] - v) / 2)).setTranslation(...lo.map((v, i) => (hi[i] + v) / 2)).setActiveEvents(RAPIER.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(60), { bs }) }; }) }; });

  // ---- Shapes
  const hulls = new Map();
  function hull(geo) { // the outermost points in 50 directions
    if (hulls.has(geo)) return hulls.get(geo); const p = geo.attributes.position, pick = new Set(); for (let i = 0; i < 50; i++) { const y = 1 - (i + 0.5) / 25, r = Math.sqrt(1 - y * y), a = i * 2.39996, dx = Math.cos(a) * r, dz = Math.sin(a) * r; let best = -1e9, k = 0; for (let j = 0; j < p.count; j++) { const d = p.getX(j) * dx + p.getY(j) * y + p.getZ(j) * dz; if (d > best) { best = d; k = j; } } pick.add(k); }
    const out = [...pick].map(i => [p.getX(i), p.getY(i), p.getZ(i)]); hulls.set(geo, out); return out;
  }
  function shapes(e) {
    if (e.person) return [RAPIER.ColliderDesc.capsule(Math.max(0.05, e.hy - 0.24), 0.24)]; if (e.dog) return [RAPIER.ColliderDesc.cuboid(0.13, 0.26, 0.28)]; if (e.brick) return [RAPIER.ColliderDesc.cuboid(0.3, 0.147, 0.15)];
    const s = e.s, geo = e.mesh.geometry, spec = 'shape' in e.T ? e.T.shape : SHAPES[e.type], o = geo.userData.centre || { x: 0, y: e.half[1] / s, z: 0 };
    if (spec) return spec.map(([k, ...v]) => { const [x, y, z] = v.slice(-3), d = k === 'cyl' ? RAPIER.ColliderDesc.cylinder(v[0] * s, v[1] * s) : k === 'cone' ? RAPIER.ColliderDesc.cone(v[0] * s, v[1] * s) : k === 'ball' ? RAPIER.ColliderDesc.ball(v[0] * s) : RAPIER.ColliderDesc.cuboid(v[0] * s, v[1] * s, v[2] * s); return d.setTranslation((x - o.x) * s, (y - o.y) * s, (z - o.z) * s); });
    return [RAPIER.ColliderDesc.convexHull(Float32Array.from(hull(geo).flatMap(p => [p[0] * s, p[1] * s, p[2] * s]))) || RAPIER.ColliderDesc.cuboid(...e.half)];
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function weigh(e) { if (e.person) return 0.7; if (e.dog) return 0.12; if (e.brick) return 0.07; const h = e.half; return clamp(h[0] * h[1] * h[2] * 8 * (SHAPES[e.type] && !ROLLS.test(e.type) ? 0.1 : 0.32) * (DENSITY[e.T.mat] || 1), 0.012, 40); }
  const T = RAPIER.RigidBodyType;

  // mode: 'free' moves by itself, 'rooted' stands fast until something hits it hard enough, 'led' goes where the game says.
  function add(e, mode = 'free') {
    if (e.b) remove(e); e.m = weigh(e); const d = mode === 'free' ? RAPIER.RigidBodyDesc.dynamic() : mode === 'led' ? RAPIER.RigidBodyDesc.kinematicPositionBased() : RAPIER.RigidBodyDesc.fixed(), rolls = ROLLS.test(e.type || '');
    d.setTranslation(e.x, e.y + (e.gy || 0), e.z).setRotation(e.q).setLinearDamping(0.15).setAngularDamping(rolls ? 0.5 : 0.9).setCcdEnabled(!e.brick && e.m < 0.6); const b = world.createRigidBody(d); e.b = b; e.mode2 = mode; e.gy = e.gx = e.gz = 0;
    const list = shapes(e), root = ROOTS[e.type]; e.cols = list.map(c => own(world.createCollider(c.setMass(e.m / list.length).setFriction(rolls ? 0.7 : 0.55).setRestitution(rolls ? 0.35 : 0.12).setCollisionGroups(groups(e)).setActiveEvents(RAPIER.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(e.person || e.dog || e.type === 'castle' ? 10 : root ? Math.min(1e9, root * 50) : e.m * 170), b), e));
    all.add(e); if (mode === 'free') live.add(e); if (e.person || e.dog || e.T?.mover) people.add(e); e.was = { x: 0, y: 0, z: 0 }; return b;
  }
  const groups = e => (e.brick ? (br >= 1.12 ? EDIBLE : SOLID) : e.person || e.dog || e.T?.mover ? (radius >= e.need ? SOFT : HUMAN) : (e.isGate ? br : radius) >= e.need ? EDIBLE : SOLID); let radius = 0, br = 0;
  function remove(e) { if (!e.b) return; for (const c of e.cols) owner.delete(c.handle); world.removeRigidBody(e.b); e.b = null; e.cols = null; live.delete(e); all.delete(e); people.delete(e); }
  // Rooted or led things let go and obey physics from here on.
  function free(e, v, w) { if (!e.b) add(e, 'free'); else if (e.mode2 !== 'free') { e.b.setTranslation({ x: e.x, y: e.y + (e.gy || 0) + 0.02, z: e.z }, false); e.b.setRotation(e.q, false); e.gy = e.gx = e.gz = 0; e.b.setBodyType(T.Dynamic, true); e.mode2 = 'free'; live.add(e); } if (v) e.b.setLinvel(v, true); if (w) e.b.setAngvel(w, true); e.b.wakeUp(); e.dirty = true; }
  function lead(e) { if (!e.b) return add(e, 'led'); if (e.mode2 === 'led') return; e.b.setBodyType(T.KinematicPositionBased, false); e.mode2 = 'led'; live.delete(e); }
  function shove(e, x, y, z, spin = 1) { // a change in speed, whatever it weighs
    if (!e.b || e.mode2 !== 'free') return; const b = e.b, m = e.m; b.applyImpulse({ x: x * m, y: y * m, z: z * m }, true); if (spin) { const w = b.angvel(), k = spin / Math.max(0.35, e.long || 0.3); b.setAngvel({ x: w.x + z * k * 0.8, y: w.y + (x - z) * k * 0.2, z: w.z - x * k * 0.8 }, true); }
  }
  function wake(x, z, r, list) { for (const e of list) if (e.b && e.mode2 === 'free' && Math.hypot(e.x - x, e.z - z) < r + e.foot) e.b.wakeUp(); }

  // ---- The ball: moved by the game, pushed back by the world. The biggest things stuck to it stick out and catch on others.
  const bb = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().lockRotations().setGravityScale(0).setCanSleep(false).setCcdEnabled(true)), bc = own(world.createCollider(RAPIER.ColliderDesc.ball(0.3).setFriction(0.15).setRestitution(0.25).setCollisionGroups(mask(G.BALL, G.PROP | G.PERSON)), bb), BALL);
  const lumps = Array.from({ length: 10 }, () => own(world.createCollider(RAPIER.ColliderDesc.ball(0.1).setMass(0).setFriction(0.3).setCollisionGroups(0), bb), BALL));
  function step(dt, ball, from, mass, stuck, hit, reach = ball.r) {
    tick++; if (Math.abs(ball.r - br) > br * 0.004) { br = ball.r; bc.setRadius(br * 0.97); } bc.setMass(mass);
    if (Math.abs(reach - radius) > radius * 0.01) { radius = reach; for (const e of all) for (const c of e.cols) c.setCollisionGroups(groups(e)); }
    bb.setTranslation(from, true); bb.setLinvel({ x: (ball.x - from.x) / dt, y: (ball.y - from.y) / dt, z: (ball.z - from.z) / dt }, true);
    let n = 0; for (let i = stuck.length - 1; i >= 0 && n < lumps.length; i--) { const e = stuck[i], out = e.long * e.fit * 0.55; if (e.long * e.fit < br * 0.35) continue; const c = lumps[n++]; c.setRadius(Math.min(out, br * 0.4)); c.setTranslationWrtParent({ x: e.x - ball.x, y: Math.max(e.y - ball.y, -br * 0.4), z: e.z - ball.z }); c.setCollisionGroups(mask(G.LUMP, G.PROP | G.PERSON)); } for (; n < lumps.length; n++) lumps[n].setCollisionGroups(0);
    if (sand.moved && sand.moved !== moved) { moved = sand.moved; Z0 = sand.z0; const was = [...tiles]; tiles.clear(); age.clear(); for (const [t, c] of was) { const n = t + 8 * TX; if (n < TX * TZ) tiles.set(n, c); else { owner.delete(c.handle); world.removeCollider(c, false); } } for (let t = TX * 8 - 1; t >= 0; t--) sand.dug.add(t); } // the window has moved on
    // Freshly dug sand, a few tiles at a time
    let k = 0; for (const t of sand.dug) { if (k > 2) break; if (tick - (age.get(t) || 0) < 4) continue; sand.dug.delete(t); tile(t); k++; }
    if (tick % 6 === 0) for (const c of columns) if (c.left !== c.H.left) { c.left = c.H.left; c.list = c.list.filter(s => { if (s.bs.filter(b => b.st === 0).length > s.bs.length * 0.5) return true; owner.delete(s.c.handle); world.removeCollider(s.c, true); return false; }); }
    for (const e of people) if (e.mode2 === 'led' && (Math.abs(e.x - e.was.x) + Math.abs(e.z - e.was.z) + Math.abs(e.y - e.was.y) > 1e-3)) { e.was.x = e.x; e.was.y = e.y; e.was.z = e.z; e.b.setNextKinematicTranslation({ x: e.x, y: e.y + (e.gy || 0), z: e.z }); }
    if (L.frozen) world.gravity = { x: 0, y: -15, z: -15 * 0.8 * slope(ball.z) }; // downhill
    world.step(queue);
    const hits = []; queue.drainContactForceEvents(v => { hits.push([v.collider1(), v.collider2(), v.totalForceMagnitude() * dt]); });
    for (const [h1, h2, j] of hits) { const a = owner.get(h1), b = owner.get(h2); if (!a || !b) continue; if (!a.ground && !a.ball && !a.wall) hit(a, b, j); if (!b.ground && !b.ball && !b.wall) hit(b, a, j); }
    const p = bb.translation(), v = bb.linvel(); return { x: p.x, y: p.y, z: p.z, vx: v.x, vy: v.y, vz: v.z };
  }
  // Copy what moved back to the game. Sand drags at whatever is ploughing through it; water lifts and slows.
  const wide = phone && innerWidth < innerHeight ? 9 : 22, budget = phone ? 42 : 90; let lim = 60, busy = 0; // when there is too much going on, the far edge rests first
  const seen = (dx, dz) => dx * dx + dz * dz < lim * lim && Math.abs(dx) < wide + br * 6 && dz < 7 + br * 5 && dz > -34 - br * 9; // roughly what the camera can see
  function read(dt, time, moved) {
    const { x: bx, z: bz } = bb.translation(); lim = clamp(lim * (busy > budget ? 0.97 : 1.01), 4 + br * 2.6, 60); busy = 0;
    for (const e of live) {
      const b = e.b; if (b.isSleeping()) { e.awake = false; continue; } e.awake = true; busy++;
      const p = b.translation(), v = b.linvel(), q = b.rotation(); if (v.y > 17) { v.y = 17; b.setLinvel(v, true); } /* funny up to about ten metres; beyond that they just vanish */ let floor = sand.floor(p.x, p.z);
      if (!(p.y > -8) || Math.abs(p.x) > L.half + 1 || p.z > L.near + 1) { b.setTranslation({ x: clamp(e.x, -L.half + 1, L.half - 1), y: 1, z: clamp(e.z, L.wall + 1, L.near - 1) }, true); b.setLinvel({ x: 0, y: 0, z: 0 }, true); continue; }
      if (p.y < floor) { p.y = floor + 0.04; b.setTranslation(p, true); if (v.y < 0) b.setLinvel({ x: v.x, y: 0, z: v.z }, true); }
      e.x = p.x; e.y = p.y; e.z = p.z; e.q.set(q.x, q.y, q.z, q.w); e.vx = v.x; e.vy = v.y; e.vz = v.z; e.dirty = true;
      { const w0 = b.angvel(), slow = v.x * v.x + v.y * v.y + v.z * v.z < 0.02 && w0.x * w0.x + w0.y * w0.y + w0.z * w0.z < 0.12, away = !seen(p.x - bx, p.z - bz); // nothing to see: let it rest
if (away && slow || away && e.wet) { b.sleep(); continue; } if (slow && !e.wet) { b.setLinvel({ x: v.x * 0.6, y: v.y, z: v.z * 0.6 }, false); b.setAngvel({ x: w0.x * 0.6, y: w0.y * 0.6, z: w0.z * 0.6 }, false); } }
      const h = Math.max(0.08, e.thin || 0.15), pool = sand.waterAt(p.x, p.z), fl = pool > 0.02 && sand.water ? sand.water.flow(p.x, p.z) : null, deep = Math.max(!L.frozen && p.z > L.sea - 1 ? 0.02 + Math.sin(time * 1.6 + p.x * 0.4 + p.z * 0.3) * 0.07 : -9, pool > 0.04 ? floor + pool : -9), sub = clamp((deep - (p.y - h)) / (2 * h), 0, 1); e.wet = sub;
      if (fl && sub > 0.02) { const k = Math.min(1, dt * 5 * Math.min(1, sub * 1.6)); v.x += (fl.x - v.x) * k; v.z += (fl.z - v.z) * k; }
      if (sub > 0) { const f = Math.exp(-dt * (1.8 * sub)), up = e.floaty || (e.person ? 1.5 : 1.7); b.setLinvel({ x: v.x * f + Math.sin(time * 0.7 + p.z) * 0.1 * dt, y: v.y * Math.exp(-dt * 3 * sub) + 15 * up * sub * dt, z: v.z * f - 0.12 * dt }, true); const w = b.angvel(), g = Math.exp(-dt * 2.5 * sub);
        const ux = 2 * (q.x * q.y - q.w * q.z), uz = 2 * (q.y * q.z + q.w * q.x), right = e.T?.sea ? 9 * dt : 1.5 * dt; b.setAngvel({ x: w.x * g - uz * right, y: w.y * g, z: w.z * g + ux * right }, true); }
      else if (p.y - floor < (e.long || 0.3) * 1.05) { const sp = Math.hypot(v.x, v.z), f = Math.exp(-dt * (ROLLS.test(e.type || '') ? 0.35 : 1.1)); if (sp > 0.05) b.setLinvel({ x: v.x * f, y: v.y, z: v.z * f }, false); }
      moved(e, floor);
    }
  }
  return { seen, world, add, remove, free, lead, shove, step, read, wake, live, flatten() { for (const [h, o] of [...owner]) if (o === WALL && world.getCollider(h)) { world.removeCollider(world.getCollider(h), true); owner.delete(h); } gate = null; }, openGate() { if (gate) { owner.delete(gate.handle); world.removeCollider(gate, true); gate = null; } }, get awake() { let n = 0; for (const e of live) n += e.awake ? 1 : 0; return n; } };
}
