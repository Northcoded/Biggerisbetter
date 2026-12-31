// Weights, drive and growth for the ball. Contacts between things live in bodies.js.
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
// A forgiving opening that fades continuously before people-sized pickups.
export function starterAssist(radius) { return clamp((0.75-radius)/0.45,0,1); }
export function pickupRange(radius) { return radius*(1.45+0.65*starterAssist(radius))+0.12*starterAssist(radius); }
export function growthMultiplier(radius) { return 1+0.55*starterAssist(radius); }

