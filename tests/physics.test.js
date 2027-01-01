import test from 'node:test';
import assert from 'node:assert/strict';
import { createClock } from '../src/engine/clock.js';
import { SpatialGrid } from '../src/engine/spatial.js';
import { addLoad, driveResponse, ballMass, starterAssist, pickupRange, growthMultiplier } from '../src/engine/physics.js';
import { createBodies, ready } from '../src/engine/bodies.js';

const prop = (x=0,z=0,long=0.5) => ({ x,z,y:0.25,hy:0.25,foot:0.4,long,thin:0.2,st:'idle',vx:0,vz:0,vy:0 });
test('fixed clock produces the same tick count at 30, 60, 144 Hz', () => {
  for (const hz of [30,60,144]) {
    const c=createClock(); let x=0;
    for (let i=0;i<hz*4;i++) c.advance(1/hz,1,dt=>x+=dt*3);
    assert.equal(c.ticks,240); assert.ok(Math.abs(x-12)<1e-8);
  }
});
test('slow motion and suspended tab catch-up are bounded', () => {
  const c=createClock();
  for (let i=0;i<60;i++) c.advance(1/60,0.5,()=>{});
  assert.equal(c.ticks,30); assert.equal(c.advance(20,1,()=>{}),5); assert.ok(c.dropped>19);
  assert.ok(c.alpha>=0 && c.alpha<1);
});
test('grid handles negative coordinates, big objects, deduplication and relocation', () => {
  const g=new SpatialGrid(2), a=prop(-5,-3), b={...prop(4,-3),foot:7}, c=prop(9,9);
  g.rebuild([a,b,c]); assert.deepEqual(new Set(g.query(-3,-3,2)),new Set([a,b]));
  a.x=100; g.rebuild([a,b,c]); assert.equal(g.query(-3,-3,2).length,1);
});
test('attached mass slows ball, and symmetric loads cancel centre-of-mass moment', () => {
  const b={r:0.5,vx:5,vz:0}; const e={...prop(),dir:{x:1,y:0,z:0}};
  addLoad(b,e,0.5); assert.ok(b.vx<5 && driveResponse(b)<1 && b.loadMoment.x>0);
  addLoad(b,{...e,dir:{x:-1,y:0,z:0}},0.5);
  assert.equal(b.loadMoment.x,0); assert.ok(b.loadMass===1);
});
test('incremental grid removes hidden objects and tracks moving bounds', () => {
  const g=new SpatialGrid(4), e=prop(0,0);
  g.rebuild([e]); e.x=80; g.update(e);
  assert.equal(g.query(0,0,2).length,0); assert.deepEqual(g.query(80,0,2),[e]);
  g.update(e,false); assert.equal(g.query(80,0,2).length,0);
});

test('starter help tapers out without changing later progression',()=>{
  assert.ok(pickupRange(0.3)>0.3*1.45);
  assert.equal(starterAssist(0.8),0);assert.equal(growthMultiplier(0.8),1);
  assert.ok(growthMultiplier(0.3)>growthMultiplier(0.6));
});
test('dense buckets and overflow buckets both track movement and removal',()=>{
  const g=new SpatialGrid(4),e={...prop(127,0),foot:8};
  g.rebuild([e]);assert.deepEqual(g.query(131,0,2),[e]);e.x=200;g.update(e);
  assert.equal(g.query(131,0,2).length,0);assert.deepEqual(g.query(200,0,0),[e]);
  g.remove(e);assert.equal(g.query(200,0,2).length,0);
});

test('cached full sync handles replaced entries, motion, and explicit removal', () => {
  const grid=new SpatialGrid(4), a={x:0,z:0,foot:.2}, b={x:3,z:3,foot:.2}, list=[a,b];
  grid.rebuild(list);grid.sync(list);
  a.x=10;grid.sync(list);assert.deepEqual(grid.query(10,0,.5),[a]);
  grid.remove(a);grid.sync(list);assert.deepEqual(grid.query(10,0,.5),[a]);
  const c={x:-3,z:0,foot:.2};list[0]=c;grid.remove(a);grid.sync(list);
  assert.deepEqual(grid.query(-3,0,.5),[c]);assert.deepEqual(grid.query(10,0,.5),[]);
});

// ---- The shared world
const flat = () => ({ x0: -51.2, z0: -31.6, dug: new Set(), floor: () => 0, waterAt: () => 0 }), level = { half: 45, gap: 7, wall: -30, near: 27, sea: 16 };
const person = (x, z) => ({ person: true, x, z, y: 0.8, hy: 0.8, foot: 0.3, long: 0.8, thin: 0.2, need: 0.6, q: { x: 0, y: 0, z: 0, w: 1, set(x, y, z, w) { Object.assign(this, { x, y, z, w }); } } });
const brick = (x, y, z) => ({ brick: true, x, z, y, foot: 0.3, long: 0.31, thin: 0.15, need: 9, q: { x: 0, y: 0, z: 0, w: 1, set(x, y, z, w) { Object.assign(this, { x, y, z, w }); } } });
const run = (w, ball, n, hit = () => {}) => { for (let i = 0; i < n; i++) { const from = { x: ball.x, y: ball.y, z: ball.z }; ball.x += ball.vx / 60; ball.z += ball.vz / 60; const o = w.step(1 / 60, ball, from, 1, [], hit); ball.x = o.x; ball.z = o.z; w.read(1 / 60, i / 60, () => {}); } };
await ready();
test('bricks stack, and the pile stays up', () => {
  const w = createBodies({ L: level, sand: flat(), huts: [] }), bs = [0, 1, 2, 3].map(i => brick(0, 0.16 + i * 0.31, 0)); bs.forEach(b => w.add(b)); run(w, { x: 20, y: 0.3, z: 0, r: 0.3, vx: 0, vz: 0 }, 180);
  assert.ok(bs[3].y > 1 && bs[3].y < 1.15, 'top brick at ' + bs[3].y);
});
test('the ball knocks a pile over and is slowed by it', () => {
  const w = createBodies({ L: level, sand: flat(), huts: [] }), bs = [0, 1, 2, 3].map(i => brick(0, 0.16 + i * 0.31, 0)); bs.forEach(b => w.add(b)); let hits = 0; run(w, { x: -2, y: 0.5, z: 0, r: 0.5, vx: 5, vz: 0 }, 90, () => hits++);
  assert.ok(bs[3].y < 0.8 && hits > 0); assert.ok(bs.some(b => b.x > 0.5));
});
test('a person can be bowled over and led again', () => {
  const w = createBodies({ L: level, sand: flat(), huts: [] }), e = person(0, 0); w.add(e, 'led'); w.free(e, { x: 4, y: 2, z: 0 }, { x: 0, y: 0, z: -4 }); run(w, { x: 20, y: 0.3, z: 0, r: 0.3, vx: 0, vz: 0 }, 120);
  assert.ok(e.x > 0.8 && e.y < 0.6, `${e.x} ${e.y}`); w.lead(e); assert.equal(e.mode2, 'led');
});

// ---- Rewards
import { FEVER, feverAt, chainWorth, nearlyBig } from '../src/engine/rewards.js';
test('fever doubles a chain, and near misses are only just out of reach', () => {
  assert.equal(chainWorth(FEVER, true), chainWorth(FEVER, false) * 2); assert.ok(chainWorth(500, false) <= 1.3);
  assert.ok(feverAt(3) > feverAt(0) && feverAt(99) <= 60); assert.ok(nearlyBig(1.1, 1) && !nearlyBig(1, 1) && !nearlyBig(1.4, 1));
});

import { digest } from '../src/engine/rewards.js';
test('a feast goes down steadily and none of a snack is wasted', () => {
  const [left, bite] = digest(5, 1, 1, 1 / 60); assert.ok(bite < 0.01 && left <= 0.8); let b = 0.05, g = 1; for (let i = 0; i < 120; i++) { const [l, x] = digest(b, g, 1, 1 / 60); b = l; g += x; } assert.ok(Math.abs(g - 1.05) < 1e-9 && b === 0);
});

const { createFlow } = await import('../src/water.js');
test('a tidal wave crosses the beach, fills a rut and drains away again', () => {
  const NX = 1024, H = new Float32Array(NX * 512); for (let j = 200; j < 512; j++) for (let i = 506; i < 518; i++) H[j * NX + i] = -0.3;
  const f = createFlow({ H, NX, x0: -51.2, z0: -31.6, bed: z => -Math.min(4, Math.max(0, (z - 17.5) * 0.3)), seaZ: 16 }); f.surge(0.42, 5); let far = 0, deep = 0;
  for (let n = 0; n < 900; n++) { f.step(1 / 30); far = Math.max(far, f.at(20, -10)); for (let k = 0; k < 40; k++) deep = Math.max(deep, f.D[(n * 7919 + k * 104729) % f.D.length]); }
  assert.ok(far > 0.05, 'reached the towels: ' + far); assert.ok(f.at(0, 0) > 0.05, 'rut still holds water'); assert.ok(f.at(20, 0) < 0.03, 'flat sand drained'); assert.ok(deep < 3, 'stays sane');
});
test('animation and physics never share a field on a character', async () => {
  const { readFileSync } = await import('node:fs'); const read = f => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');
  assert.ok(/e\.was = \{/.test(read('engine/bodies.js'))); assert.ok(!/\be\.was\b/.test(read('actors.js')), 'physics owns e.was; people vanish if the animation uses it as a time');
});
test('every building in town can be grabbed by a ball that got past the tower', async () => {
  const { readFileSync } = await import('node:fs'), src = readFileSync(new URL('../src/levels/beach-town.js', import.meta.url), 'utf8'), needs = [...src.matchAll(/[hb]_\w+: \[([\d.]+), 0\.\d+, '/g)].map(m => +m[1]);
  assert.ok(needs.length >= 6); assert.ok(Math.min(...needs) <= 3.1, 'something must be edible straight away'); assert.ok(Math.max(...needs) <= 5);
});

test('the beach has everything its rules need, and nobody standing on the start', async () => {
  const { beach } = await import('../src/levels/beach.js'); let s = 7; const L = beach(() => (s = s * 16807 % 2147483647) / 2147483647), has = t => L.props.filter(p => p.type === t).length;
  assert.equal(has('tower'), 1); assert.equal(has('loo'), 1); assert.ok(has('castle') > 8 && has('cart') > 0 && has('ducky') > 20); assert.equal(L.people.filter(p => p.guard).length, 1);
  for (const p of [...L.props, ...L.people]) { assert.ok(Number.isFinite(p.x + p.z)); if (!p.hidden && !['star', 'shell'].includes(p.type)) assert.ok(Math.hypot(p.x - L.start[0], p.z - L.start[1]) > 1.5, 'clear start: ' + (p.type || p.label)); }
  for (const p of L.people) if (p.scene) assert.ok(L.scenes[p.scene], p.scene);
});
test('the hill is long, goes down all the way, and has a level shelf for the rink', async () => {
  const { raise, up } = await import('../src/hill.js'), { SLOPES, RINK, START, WALL, expect, iceAt } = await import('../src/levels/snow.js'); raise(SLOPES, { edge: 19, top: START + 80 });
  assert.ok(up(0, START) > 150, 'a proper mountain: ' + up(0, START)); assert.equal(up(0, -40), 0); for (let z = WALL + 60; z <= START; z += 50) assert.ok(up(0, z) > up(0, z - 50) - 0.01, 'downhill at ' + z);
  assert.ok(Math.abs(up(0, RINK.z + 10) - up(0, RINK.z - 14)) < 1, 'level ice'); assert.ok(iceAt(0, RINK.z) > 0 && iceAt(0, RINK.z - 30) < 0);
  assert.ok(expect(START) < 0.31 && expect(0) > 3); for (let z = START; z > 0; z -= 20) assert.ok(expect(z - 20) >= expect(z));
});
test('the run stocks itself ahead of you, tidies up behind, and never runs out', async () => {
  const { snow, createStock, START } = await import('../src/levels/snow.js'), L = snow(), ball = { x: 0, z: START, r: 0.3 };
  const ents = [...L.props.map((p, i) => ({ type: p.type, i, st: 'hidden' })), ...L.people.map((p, i) => ({ person: true, i, st: 'hidden', lines: p.lines, phase: i }))];
  const api = { ents, ball, L, stuck: [], world: { spray() {} }, say() {}, retire: e => { e.st = 'hidden'; }, respawn: (e, x, z, yaw, o) => Object.assign(e, { x, z, st: 'idle', pose: o.pose, pace: o.pace, scene: o.scene }) }, stock = createStock(api);
  for (let z = START; z > 40; z -= 0.4) { ball.z = z; ball.r = L.expect(z); stock.step(1 / 60); if (Math.round(z * 10) % 200 < 4) { const near = ents.filter(e => e.st === 'idle' && e.z < z && e.z > z - 50).length; assert.ok(near > 8, near + ' things ahead at ' + z); } }
  for (const e of ents) if (e.scene) assert.ok(L.scenes[e.scene], e.scene);
});
