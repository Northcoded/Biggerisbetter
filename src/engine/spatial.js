// Persistent horizontal spatial hash. Bucket arrays contain shared membership records;
// per-query stamps deduplicate large objects without allocating a Set or hashing each hit.
export class SpatialGrid {
  constructor(size = 4) { this.size = size; this.cells = new Map(); this.members = new Map(); this.stamp = 0; this.fast = new Array(4096); this.revision=0; this.cachedSync=null; }
  key(i,j) { return i*1048576+j; }
  fastIndex(i,j) { return i>=-32 && i<32 && j>=-32 && j<32 ? (i+32)*64+j+32 : -1; }
  getCell(i,j) {
    const f=this.fastIndex(i,j);
    return f<0?this.cells.get(this.key(i,j)):this.fast[f];
  }
  setCell(i,j,cell) {
    const f=this.fastIndex(i,j);
    if(f>=0)this.fast[f]=cell;
    else if(cell)this.cells.set(this.key(i,j),cell);
    else this.cells.delete(this.key(i,j));
  }
  unlink(b) {
    for(let i=b.x0;i<=b.x1;i++) for(let j=b.z0;j<=b.z1;j++){
      const cell=this.getCell(i,j);
      const n=cell.indexOf(b);
      if(n>=0) cell.splice(n,1); // preserve order within a bucket
      if(!cell.length) this.setCell(i,j,undefined);
    }
  }
  remove(e) {
    const b=this.members.get(e);
    if(!b) return;
    this.unlink(b); this.members.delete(e); this.revision++;
  }
  update(e, include = true) {
    if(!include){this.remove(e);return;}
    const x=e.x,z=e.z,r=Math.max(0,e.foot||0), b=this.members.get(e);
    if(b && b.x===x && b.z===z && b.r===r) return;
    const s=this.size;
    const x0=Math.floor((x-r)/s),x1=Math.floor((x+r)/s),z0=Math.floor((z-r)/s),z1=Math.floor((z+r)/s);
    if(b){
      b.x=x;b.z=z;b.r=r;
      if(b.x0===x0 && b.x1===x1 && b.z0===z0 && b.z1===z1) return;
      this.unlink(b);
    }
    const entry=b||{e,x,z,r,stamp:0};
    entry.x0=x0;entry.x1=x1;entry.z0=z0;entry.z1=z1;
    for(let i=x0;i<=x1;i++) for(let j=z0;j<=z1;j++){
      let cell=this.getCell(i,j);
      if(!cell) this.setCell(i,j,cell=[]);
      cell.push(entry);
    }
    if(!b) {this.members.set(e,entry);this.revision++;}
  }
  // Sync persistent entity arrays; callers removing array entries should use rebuild.
  sync(items, include) {
    if(include) { for(const e of items) this.update(e,include(e)); }
    else {
      let cache=this.cachedSync;
      if(!cache || cache.items!==items || cache.revision!==this.revision || cache.records.length!==items.length){
        for(const e of items)this.update(e);
        this.cachedSync={items,revision:this.revision,records:items.map(e=>this.members.get(e))};
        return;
      }
      for(let i=0;i<items.length;i++){
        const e=items[i], b=cache.records[i];
        if(b.e!==e){this.update(e);cache.records[i]=this.members.get(e);}
        else if(b.x!==e.x||b.z!==e.z||b.r!==Math.max(0,e.foot||0))this.update(e);
      }
      cache.revision=this.revision;
    }
  }
  rebuild(items, include) { this.cells.clear(); this.fast.fill(undefined); this.members.clear(); this.stamp=0; this.revision++; this.cachedSync=null; this.sync(items,include); }
  query(x,z,r,out=[]) {
    out.length=0;
    const s=this.size,stamp=++this.stamp;
    for(let i=Math.floor((x-r)/s),xEnd=Math.floor((x+r)/s);i<=xEnd;i++){
      for(let j=Math.floor((z-r)/s),zEnd=Math.floor((z+r)/s);j<=zEnd;j++){
        const cell=this.getCell(i,j);
        if(!cell)continue;
        for(let k=0;k<cell.length;k++){
          const b=cell[k];
          if(b.stamp===stamp)continue;
          b.stamp=stamp;
          const e=b.e,dx=e.x-x,dz=e.z-z,reach=r+(e.foot||0);
          if(dx*dx+dz*dz<=reach*reach)out.push(e);
        }
      }
    }
    return out;
  }
}
