// Reproducible static broad-phase workload with periodic syncs, checked against brute force.
// Timings are machine-specific, not a claim about total renderer FPS.
import { performance } from 'node:perf_hooks';
import assert from 'node:assert/strict';
import { SpatialGrid } from '../src/engine/spatial.js';
import { beach } from '../src/levels/beach.js';
let seed=7; const rng=()=> (seed=seed*16807%2147483647)/2147483647;
const layout=beach(rng);
const items=[...layout.props,...layout.people].map((p,i)=>({id:i,x:p.x,z:p.z,foot:0.1+rng()*1.4}));
const queries=Array.from({length:6000},()=>({x:rng()*90-45,z:rng()*55-28,r:0.4+rng()*6}));
const grid=new SpatialGrid(4); const result=[];
const brute=q=>items.filter(e=>{const x=e.x-q.x,z=e.z-q.z,r=q.r+e.foot;return x*x+z*z<=r*r;});
grid.rebuild(items);
for(const q of queries) assert.deepEqual(grid.query(q.x,q.z,q.r,result).map(e=>e.id).sort((a,b)=>a-b),brute(q).map(e=>e.id).sort((a,b)=>a-b));
function run(indexed, sync=true) {
  let count=0; const t=performance.now();
  for(let i=0;i<queries.length;i++){
    const q=queries[i];
    if(indexed && sync && i%10===0) grid.sync(items);
    count+=(indexed?grid.query(q.x,q.z,q.r,result):brute(q)).length;
  }
  return {count,ms:performance.now()-t};
}
// Warm up both paths before taking median of five samples.
run(false); run(true);
const a=[],b=[];
for(let i=0;i<5;i++){a.push(run(false));b.push(run(true));}
const median=a=>+a.map(x=>x.ms).sort((a,b)=>a-b)[2].toFixed(2);
assert.equal(a[0].count,b[0].count);
console.log(JSON.stringify({seed:7,entities:items.length,queries:queries.length,syncEvery:10,matches:a[0].count,bruteMedianMs:median(a),gridMedianMs:median(b),gridLookupOnlyMs:median(Array.from({length:5},()=>run(true,false)))},null,2));
