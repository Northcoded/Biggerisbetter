// Lightweight game physics, in metres/seconds, with bounded masses for responsive play.
// Horizontal impulse resolution + vertical gravity/bounce for loose props.
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export function propMass(e) {
  const density = { timber: 1.5, plastic: 0.6, cloth: 0.25, leaves: 0.3, thatch: 0.5, powder: 1 }[e.T?.mat] || 1;
  return clamp((e.person ? 0.8 : (e.long || 0.2) ** 2 * (e.thin || 0.1)) * density, 0.015, 30);
}
export function ballMass(ball) { return Math.max(0.12, ball.r ** 3 * 2 + (ball.loadMass || 0)); }
export function addLoad(ball, e, weight = propMass(e)) {
  const before = ballMass(ball);
  ball.loadMass = (ball.loadMass || 0) + weight;
  const factor = before / ballMass(ball);
  ball.vx *= factor; ball.vz *= factor;
  // Local centre-of-mass moment; attachment direction rotates with the ball.
  const moment = ball.loadMoment ||= { x: 0, y: 0, z: 0 };
  const arm = Math.min(2, 1 + (e.long || 0.1) / Math.max(0.1, ball.r) * 0.3);
  moment.x += e.dir.x * weight * arm; moment.y += e.dir.y * weight * arm; moment.z += e.dir.z * weight * arm;
}
export function driveResponse(ball) {
  return clamp(1 / (1 + (ball.loadMass || 0) / Math.max(0.5, ball.r ** 3 * 5)), 0.48, 1);
}
export function loadOffset(ball, out) {
  const m = ball.loadMoment || { x: 0, y: 0, z: 0 }, mass = ballMass(ball);
  return out.set(m.x / mass, m.y / mass, m.z / mass).applyQuaternion(ball.q);
}
export function movable(e) {
  return !e.person && !e.dog && !e.fixed && !e.rally && !e.sea && !e.T?.sea && !e.T?.flat && !e.T?.open && !e.T?.mover &&
    !e.eternal && !e.towels && ['idle', 'fall', 'slide'].includes(e.st);
}
export function launch(e, vx, vz, vy) {
  e.base = 'idle'; e.st = 'fall'; e.vx = vx; e.vz = vz; e.vy = vy;
  e.tum = clamp(Math.hypot(vx, vz) / Math.max(0.12, e.long), 2, 14);
  e.spin = clamp((vx-vz) * 0.8, -9, 9); e.dirty = true;
}
export function collideBall(ball, e, nx, nz, penetration, canMove) {
  const m = ballMass(ball), p = propMass(e), invA = 1/m, invB = canMove ? 1/p : 0, total = invA + invB;
  const v = (ball.vx - (canMove ? e.vx || 0 : 0))*nx + (ball.vz - (canMove ? e.vz || 0 : 0))*nz;
  const correction = Math.max(0, penetration - 0.005);
  ball.x -= nx * correction * invA/total; ball.z -= nz * correction * invA/total;
  if (canMove) { e.x += nx * correction * invB/total; e.z += nz * correction * invB/total; e.dirty = true; }
  if (v <= 0) return 0;
  const j = (1 + (canMove ? 0.35 : 0.45 - 0.36*starterAssist(ball.r))) * v/total;
  ball.vx -= j*nx*invA; ball.vz -= j*nz*invA;
  if (canMove) launch(e, (e.vx || 0) + j*nx*invB, (e.vz || 0) + j*nz*invB, clamp(v*0.38, 0.35, 3.5));
  return v;
}
export function collideProps(a, b) {
  const dx = b.x-a.x, dz = b.z-a.z, d = Math.hypot(dx,dz), reach = (a.foot+b.foot)*0.85;
  if (d >= reach || Math.abs(a.y-b.y) > a.hy+b.hy ||
      !movable(a) || !movable(b)) return false;
  const nx = d > 1e-6 ? dx/d : 1, nz = d > 1e-6 ? dz/d : 0;
  const invA = 1/propMass(a), invB = 1/propMass(b), total = invA+invB;
  const approach = ((a.vx||0)-(b.vx||0))*nx+((a.vz||0)-(b.vz||0))*nz;
  if (approach < 0.25) return false;
  const correction = (reach-d)*0.7;
  a.x -= nx*correction*invA/total; a.z -= nz*correction*invA/total;
  b.x += nx*correction*invB/total; b.z += nz*correction*invB/total;
  const j = 1.28*approach/total;
  launch(a, (a.vx||0)-j*nx*invA, (a.vz||0)-j*nz*invA, Math.max(a.vy||0, 0.15));
  launch(b, (b.vx||0)+j*nx*invB, (b.vz||0)+j*nz*invB, clamp(approach*0.2, 0.25, 2.5));
  return true;
}
export function slide(e, dt) {
  const decay = Math.exp(-4.5*dt);
  e.x += e.vx*dt; e.z += e.vz*dt; e.vx *= decay; e.vz *= decay;
  e.tx = (e.tx||0) + (e.tum||0)*dt; e.tum *= decay;
  e.yaw += (e.spin||0)*dt; e.spin *= decay; e.dirty = true;
  if (Math.hypot(e.vx,e.vz)<0.12) { e.st='idle'; e.vx=e.vz=e.tum=e.spin=0; e.tx=0; }
}
// At speed, ordinary collectable props briefly ricochet before becoming magnetized.
// Deliberate slow pickups and authored set pieces remain instant.
export function pickupKick(ball, e, nx, nz) {
  if (ball.r < 0.55 || !movable(e) || e.pickupReady || Math.hypot(ball.vx,ball.vz)<2.4 || e.long > ball.r*0.9) return false;
  const speed = Math.hypot(ball.vx,ball.vz);
  launch(e, ball.vx*0.55+nx*0.65, ball.vz*0.55+nz*0.65, clamp(speed*0.22,0.45,2));
  e.pickupDelay = 0.13; e.pickupReady = true;
  return true;
}

// A forgiving opening that fades continuously before people-sized pickups.
export function starterAssist(radius) { return clamp((0.75-radius)/0.45,0,1); }
export function pickupRange(radius) { return radius*(1.45+0.65*starterAssist(radius))+0.12*starterAssist(radius); }
export function growthMultiplier(radius) { return 1+0.55*starterAssist(radius); }

// For a small ball pressing into a fixed obstacle, retain an escape direction instead
// of repeatedly bouncing straight back. No steering is applied without player input.
export function glanceObstacle(ball,nx,nz,ix,iz,dt) {
  const assist=starterAssist(ball.r), into=ix*nx+iz*nz;
  if(assist<=0||into<0.35||ball.air)return;
  const tangent=-ix*nz+iz*nx;
  const side=Math.abs(tangent)>0.08?Math.sign(tangent):(ball.glanceSide||1);
  ball.glanceSide=side;
  const speed=assist*into*dt*9;
  ball.vx-=nz*side*speed;ball.vz+=nx*side*speed;
}
