// Persistent horizontal spatial hash. Each body occupies every cell touched by
// its bounding disc; an unchanged cell range costs no bucket edits.
export class SpatialGrid {
  constructor(size = 4) { this.size = size; this.cells = new Map(); this.members = new Map(); this.seen = new Set(); }
  key(i,j) { return i*1048576+j; } // bounded signed game-world grid
  remove(e) {
    const b=this.members.get(e);
    if (!b) return;
    for(let i=b.x0;i<=b.x1;i++) for(let j=b.z0;j<=b.z1;j++){
      const key=this.key(i,j), cell=this.cells.get(key);
      cell.delete(e); if(!cell.size) this.cells.delete(key);
    }
    this.members.delete(e);
  }
  update(e, include = true) {
    if(!include){this.remove(e);return;}
    const s=this.size,r=Math.max(0,e.foot||0);
    const x0=Math.floor((e.x-r)/s),x1=Math.floor((e.x+r)/s),z0=Math.floor((e.z-r)/s),z1=Math.floor((e.z+r)/s);
    const b=this.members.get(e);
    if(b && b.x0===x0 && b.x1===x1 && b.z0===z0 && b.z1===z1) return;
    this.remove(e);
    for(let i=x0;i<=x1;i++) for(let j=z0;j<=z1;j++){
      const key=this.key(i,j);
      let cell=this.cells.get(key);
      if(!cell) this.cells.set(key,cell=new Set());
      cell.add(e);
    }
    this.members.set(e,{x0,x1,z0,z1});
  }
  // Sync persistent entity arrays; callers removing array entries should use rebuild.
  sync(items, include = () => true) { for(const e of items) this.update(e,include(e)); }
  rebuild(items, include = () => true) { this.cells.clear(); this.members.clear(); this.sync(items,include); }
  query(x,z,r,out=[]) {
    out.length=0;this.seen.clear();
    const s=this.size;
    for(let i=Math.floor((x-r)/s),xEnd=Math.floor((x+r)/s);i<=xEnd;i++){
      for(let j=Math.floor((z-r)/s),zEnd=Math.floor((z+r)/s);j<=zEnd;j++){
        const cell=this.cells.get(this.key(i,j));
        if(!cell)continue;
        for(const e of cell)if(!this.seen.has(e)){
          this.seen.add(e);
          const dx=e.x-x,dz=e.z-z,reach=r+(e.foot||0);
          if(dx*dx+dz*dz<=reach*reach)out.push(e);
        }
      }
    }
    return out;
  }
}
