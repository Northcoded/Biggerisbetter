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

test('the ski resort has everything the rules need, and nobody standing on the start', async () => {
  const { snow, iceAt } = await import('../src/levels/snow.js'), { beach } = await import('../src/levels/beach.js');
  for (const make of [beach, snow]) { let s = 7; const L = make(() => (s = s * 16807 % 2147483647) / 2147483647), has = t => L.props.filter(p => p.type === t).length;
    assert.equal(has('tower'), 1); assert.equal(has('loo'), 1); assert.ok(has('castle') > 8 && has('cart') > 0 && has('ducky') > 20); assert.equal(L.people.filter(p => p.guard).length, 1);
    for (const p of [...L.props, ...L.people]) { assert.ok(Number.isFinite(p.x + p.z)); if (!p.hidden && !['star', 'shell'].includes(p.type)) assert.ok(Math.hypot(p.x - L.start[0], p.z - L.start[1]) > 1.5, 'clear start: ' + (p.type || p.label)); }
    for (const p of L.people) if (p.scene) assert.ok(L.scenes[p.scene], p.scene); }
  assert.ok(iceAt(0, 57) > 0 && iceAt(0, 30) < 0);
});
test('an avalanche comes down the hill after you, and a broken rink floods what is below it', async () => {
  const { raise, up } = await import('../src/hill.js'), { SLOPES, RINK } = await import('../src/levels/snow.js'); raise(SLOPES); assert.ok(up(0, 112) > 22 && up(0, 112) < 45 && up(0, -40) === 0 && Math.abs(up(0, 53) - up(0, 61)) < 0.1);
  const make = () => createFlow({ H: new Float32Array(512 * 1536), NX: 512, NZ: 1536, x0: -25.6, z0: -31.6, bed: () => 0, seaZ: 123, frozen: true }), low = f => { let m = 999; for (let z = 120; z > -30; z--) for (const x of [-8, 0, 8]) if (f.at(x, z) > 0.03) m = z; return m; };
  const f = make(); f.slide(1.1, 3.6, 100); let far = 999; for (let i = 0; i < 30 * 7; i++) { f.step(1 / 30); far = Math.min(far, low(f)); } assert.ok(far < 60, 'avalanche reached ' + far); for (let i = 0; i < 30 * 25; i++) f.step(1 / 30); assert.equal(low(f), 999);
  const w = make(); w.flood(RINK.x, RINK.z, RINK.rx, RINK.rz, 0.35, 5); far = 999; for (let i = 0; i < 30 * 9; i++) { w.step(1 / 30); far = Math.min(far, low(w)); } assert.ok(far < 20, 'flood reached ' + far); assert.ok(w.at(0, 75) < 0.03, 'not uphill');
});
