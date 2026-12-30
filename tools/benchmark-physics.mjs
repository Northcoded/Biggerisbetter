// Seeded identical static and moving workloads. Reuse output arrays on both paths.
import { performance } from 'node:perf_hooks';
import assert from 'node:assert/strict';
import { SpatialGrid } from '../src/engine/spatial.js';
import { beach } from '../src/levels/beach.js';
let seed=7; const rng=()=> (seed=seed*16807%2147483647)/2147483647;
const layout=beach(rng);
const items=[...layout.props,...layout.people].map((p,i)=>({id:i,x:p.x,z:p.z,foot:0.1+rng()*1.4}));
const origins=items.map(e=>e.x);
const queries=Array.from({length:6000},()=>({x:rng()*90-45,z:rng()*55-28,r:0.4+rng()*6}));
const grid=new SpatialGrid(4), result=[], reference=[];
function brute(q) {
  reference.length=0;
  for(const e of items){const x=e.x-q.x,z=e.z-q.z,r=q.r+e.foot;if(x*x+z*z<=r*r)reference.push(e);}
  return reference;
}
const modes=['brute','sync','incremental'];
function run(mode, moving, verify=false) {
  items.forEach((e,i)=>e.x=origins[i]);grid.rebuild(items);
  let count=0;const t=performance.now();
  for(let i=0;i<queries.length;i++){
    const q=queries[i];
    if(i%10===0){
      const n=(i/10)%items.length,e=items[n];
      if(moving)e.x=origins[n]+Math.sin(i)*3;
      if(mode==='sync')grid.sync(items);
      if(mode==='incremental'&&moving)grid.update(e);
    }
    const hits=mode==='brute'?brute(q):grid.query(q.x,q.z,q.r,result);
    if(verify)assert.deepEqual(hits.map(e=>e.id).sort((a,b)=>a-b),brute(q).map(e=>e.id).sort((a,b)=>a-b));
    count+=hits.length;
  }
  return {count,ms:performance.now()-t};
}
function benchmark(moving){
  for(const m of modes)run(m,moving,true);
  const times=Object.fromEntries(modes.map(m=>[m,[]]));
  for(let i=0;i<9;i++)for(let k=0;k<modes.length;k++){
    const m=modes[(k+i)%modes.length];times[m].push(run(m,moving));
  }
  assert.equal(new Set(Object.values(times).flat().map(x=>x.count)).size,1);
  return Object.fromEntries(modes.map(m=>[m,+times[m].map(x=>x.ms).sort((a,b)=>a-b)[4].toFixed(2)]));
}
console.log(JSON.stringify({seed:7,entities:items.length,queries:queries.length,updateEvery:10,staticMedianMs:benchmark(false),movingMedianMs:benchmark(true)},null,2));
