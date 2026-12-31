// Frame cadence measures presented RAF intervals; CPU timings are submission, not GPU execution.
export function summarizeFrames(samples) {
  const a=samples.map(s=>s.ms).sort((a,b)=>a-b), n=a.length;
  if(!n)return {frames:0};
  const mean=k=>+(samples.reduce((v,s)=>v+(s[k]||0),0)/n).toFixed(2);
  const pct=p=>+a[Math.ceil(p*n)-1].toFixed(2);
  return {frames:n,fps:+(1000/mean('ms')).toFixed(1),p50Ms:pct(.5),p95Ms:pct(.95),p99Ms:pct(.99),over33Ms:a.filter(v=>v>33.34).length,simulationMs:mean('sim'),submissionMs:mean('draw'),calls:mean('calls'),triangles:mean('triangles')};
}
export function createQualityController(ceiling, dpr, floor = .65) {
  const tiers=[];
  for(let l=ceiling;l>=0;l--)tiers.push({level:l,pixel:dpr});
  for(let p=dpr*.85;p>floor;p*=.85)tiers.push({level:0,pixel:p});
  if(dpr>floor)tiers.push({level:0,pixel:floor});
  let index=0, bad=0, good=0;
  return {get current(){return tiers[index];}, reset(){bad=good=0;},
    sample(seconds){
      if(!(seconds>0 && Number.isFinite(seconds))){bad=good=0;return null;}
      // A sequence of very slow frames still needs adaptation; one stall counts for at most 100ms.
      seconds=Math.min(seconds,.1);
      bad=seconds>.024?bad+seconds:Math.max(0,bad-seconds*2);
      good=seconds<.018?good+seconds:0;
      if(bad>=1.5 && index<tiers.length-1){index++;bad=good=0;return tiers[index];}
      if(good>=8 && index>0){index--;bad=good=0;return tiers[index];}
      return null;
    }
  };
}
