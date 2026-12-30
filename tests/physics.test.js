import test from 'node:test';
import assert from 'node:assert/strict';
import { createClock } from '../src/engine/clock.js';
import { SpatialGrid } from '../src/engine/spatial.js';
import { addLoad, driveResponse, ballMass, collideBall, collideProps, slide, pickupKick } from '../src/engine/physics.js';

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
test('impulse conserves horizontal momentum for a movable prop and creates tumble', () => {
  const ball={x:0,z:0,r:0.7,vx:5,vz:0}, e=prop(1,0);
  const m=ballMass(ball), mass=e.long**2*e.thin;
  collideBall(ball,e,1,0,0.1,true);
  assert.ok(Math.abs(m*ball.vx+mass*e.vx-m*5)<1e-8);
  assert.equal(e.st,'fall'); assert.ok(e.vy>0 && e.tum>0);
});
test('fixed obstacles bounce the ball without moving', () => {
  const b={x:0,z:0,r:1,vx:4,vz:0}, e=prop(1);
  collideBall(b,e,1,0,0.4,false); assert.ok(b.vx<0); assert.equal(e.x,1);
});
test('collision transfers momentum through a chain of props', () => {
  const a=prop(),b=prop(0.55),c=prop(1.1);
  a.vx=6; a.st='slide'; assert.ok(collideProps(a,b)); assert.ok(b.vx>0);
  assert.ok(collideProps(b,c)); assert.equal(c.st,'fall'); assert.ok(c.vx>0);
});
test('slide decays and goes to rest', () => {
  const e=prop(); e.st='slide'; e.vx=4; e.tum=5; e.spin=2;
  for(let i=0;i<180 && e.st==='slide';i++) slide(e,1/60);
  assert.equal(e.st,'idle'); assert.ok(e.x>0.5 && e.x<2);
});
test('fast collection has one kick and short delay; slow collection remains immediate', () => {
  const ball={r:1,vx:4,vz:0}, e=prop();
  assert.equal(pickupKick(ball,e,1,0),true); assert.ok(e.pickupDelay>0);
  assert.equal(pickupKick(ball,e,1,0),false);
  ball.vx=0; assert.equal(pickupKick(ball,prop(),1,0),false);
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

import { starterAssist, pickupRange, growthMultiplier, glanceObstacle } from '../src/engine/physics.js';
test('starter help tapers out without changing later progression',()=>{
  assert.ok(pickupRange(0.3)>0.3*1.45);
  assert.equal(starterAssist(0.8),0);assert.equal(growthMultiplier(0.8),1);
  assert.ok(growthMultiplier(0.3)>growthMultiplier(0.6));
  assert.equal(pickupKick({r:0.3,vx:6,vz:0},prop(0,0,0.1),1,0),false);
});
test('early head-on contact gives a lateral escape only while steering',()=>{
  const b={r:.3,vx:0,vz:0}; glanceObstacle(b,1,0,0,0,1/60);assert.equal(b.vz,0);
  glanceObstacle(b,1,0,1,0,1/60);assert.ok(b.vz>0);assert.equal(b.vx,0);
  const big={r:1,vx:0,vz:0};glanceObstacle(big,1,0,1,0,1/60);assert.equal(big.vz,0);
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
