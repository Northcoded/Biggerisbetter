import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createQualityController,summarizeFrames} from '../src/engine/performance.js';
test('quality ignores isolated stalls, drops under sustained load and recovers with hysteresis',()=>{
 const q=createQualityController(2,1.5);
 assert.equal(q.sample(1),null);
 for(let i=0;i<50;i++)q.sample(.032);
 assert.equal(q.current.level,1);
 for(let i=0;i<500;i++)q.sample(.016);
 assert.equal(q.current.level,2);
});
test('frame summary reports tail latency and total cadence',()=>{
 const r=summarizeFrames([{ms:10,sim:2,draw:3},{ms:20,sim:4,draw:5},{ms:50,sim:6,draw:7}]);
 assert.equal(r.p95Ms,50);assert.equal(r.simulationMs,4);assert.equal(r.over33Ms,1);assert.equal(r.fps,37.5);
});
test('phones never drop below their sharpness floor',()=>{
 const q=createQualityController(1,2.25,1.4);
 for(let i=0;i<2000;i++)q.sample(.04);
 assert.equal(q.current.pixel,1.4);assert.equal(q.current.level,0);
});
