// People: shared body parts, different builds, hats, faces that change when they panic, and poses.
import * as THREE from 'three';
import { part, build } from './props.js';
const W = 0xffffff, DARK = 0x3a2a28, box = (x, y, z) => new THREE.BoxGeometry(x, y, z), sph = (r, a = 10, b = 7) => new THREE.SphereGeometry(r, a, b), cyl = (a, b, h, n = 10) => new THREE.CylinderGeometry(a, b, h, n);
const HAIR = [0x3a2a28, 0x6b4226, 0xe8bf5a, 0xc9602c, 0xcfc6bd], BRIGHT = [0xff4438, 0x149fd8, 0xffc21f, 0xf0509b, 0x18ae86, 0x7d5cf0, 0xff7f2a];
export const SKINS = [0xffc9a3, 0xf0a878, 0xc47d4e, 0x8d5534, 0x5f3a26, 0xff7d66];
export const LABELS = ['Sunburnt man', 'Local surfer', 'Off-duty accountant', 'Man called Keith', 'Tourist', 'Retired wrestler', 'Influencer', 'Someone’s boss', 'Metal detector guy', 'Woman on a break', 'Man avoiding his emails', 'Regional sales manager', 'Amateur magician', 'Person who said “five more minutes”'];
const HATS = {
  sun: { t: BRIGHT, g: () => [part(cyl(0.36, 0.38, 0.03, 14), W, 0, 0.78, 0), part(cyl(0.17, 0.21, 0.16), W, 0, 0.86, 0)] },
  bob: { t: HAIR, g: () => [part(sph(0.235), W, 0, 0.7, -0.05), part(box(0.44, 0.24, 0.2), W, 0, 0.58, -0.11)] },
  short: { t: HAIR, g: () => [part(sph(0.215), W, 0, 0.73, -0.035, 0, 0, 0, 1, 0.8, 1)] },
  bun: { t: HAIR, g: () => [part(sph(0.215), W, 0, 0.73, -0.035, 0, 0, 0, 1, 0.85, 1), part(sph(0.12), W, 0, 0.97, -0.08)] },
  afro: { t: HAIR.slice(0, 2), g: () => [part(new THREE.IcosahedronGeometry(0.36, 1), W, 0, 0.84, -0.12)] },
  cap: { t: BRIGHT, g: () => [part(sph(0.22), W, 0, 0.74, -0.02, 0, 0, 0, 1, 0.75, 1), part(box(0.3, 0.03, 0.24), W, 0, 0.77, 0.26)] },
  tache: { t: HAIR, g: () => [part(box(0.24, 0.07, 0.06), W, 0, 0.62, 0.2), part(box(0.42, 0.12, 0.3), W, 0, 0.64, -0.07)] },
  snorkel: { t: BRIGHT, g: () => [part(box(0.32, 0.15, 0.08), W, 0, 0.7, 0.2), part(cyl(0.03, 0.03, 0.5, 6), W, 0.24, 0.86, 0.05), part(sph(0.215), DARK, 0, 0.74, -0.04, 0, 0, 0, 1, 0.8, 1)] },
  veil: { t: [0xffffff], g: () => [part(sph(0.23), 0x6b4226, 0, 0.72, -0.04), part(cyl(0.16, 0.42, 0.95, 10), W, 0, 0.35, -0.24, 0.12, 0, 0, 1, 1, 0.35), part(sph(0.07), 0xf0509b, 0.1, 0.92, 0)] },
  top: { t: [0x2c2430], g: () => [part(cyl(0.32, 0.32, 0.03, 14), W, 0, 0.82, 0), part(cyl(0.19, 0.18, 0.38, 12), W, 0, 1, 0), part(cyl(0.195, 0.19, 0.07, 12), 0xf0509b, 0, 0.88, 0)] },
  bucket: { t: [0xff4438], g: () => [part(cyl(0.19, 0.27, 0.5, 12), W, 0, 0.76, 0), part(cyl(0.29, 0.29, 0.04, 12), W, 0, 0.52, 0)] },
  crab: { t: [0xff5a30], g: () => [part(sph(0.215), DARK, 0, 0.74, -0.04, 0, 0, 0, 1, 0.8, 1), part(sph(0.13), W, 0, 0.66, 0.29, 0, 0, 0, 1.3, 0.8, 0.8), ...[-1, 1].flatMap(s => [part(sph(0.08), W, s * 0.23, 0.74, 0.28), part(sph(0.03), DARK, s * 0.05, 0.78, 0.36)])] },
  doctor: { t: [0xffffff], g: () => [part(sph(0.215), 0xcfc6bd, 0, 0.73, -0.035, 0, 0, 0, 1, 0.8, 1), part(cyl(0.09, 0.09, 0.03, 12), 0xc8d4dc, 0, 0.8, 0.2, 1.4), part(box(0.42, 0.8, 0.06), W, 0, 0, -0.19), ...[-1, 1].map(s => part(box(0.1, 0.8, 0.34), W, s * 0.23, 0, 0))] },
  whistle: { t: [0xff4438], g: () => [part(sph(0.22), W, 0, 0.74, -0.02, 0, 0, 0, 1, 0.75, 1), part(box(0.3, 0.03, 0.24), W, 0, 0.77, 0.26), part(box(0.07, 0.05, 0.12), 0xffc21f, 0, 0.58, 0.26)] },
};
const EVERYDAY = ['sun', 'bob', 'short', 'bun', 'afro', 'cap', 'tache', 'sun'];
const JOINTS = [[-0.26, 0.42], [0.26, 0.42], [-0.11, -0.12], [0.11, -0.12]];

export function createPeople(specs, inst, rng) {
  const n = specs.length, pick = a => a[Math.floor(rng() * a.length)], c = new THREE.Color();
  const skin = inst(build([part(cyl(0.25, 0.21, 0.54, 9), W, 0, 0.19, 0, 0, 0, 0, 1, 1, 0.68), part(sph(0.2), W, 0, 0.66, 0), part(sph(0.045, 6, 5), W, 0, 0.64, 0.2), part(sph(0.2, 9, 6), W, 0, 0.06, 0.05, 0, 0, 0, 1.05, 0.9, 0.85)], false), n);
  const suit = inst(build([part(cyl(0.235, 0.24, 0.24, 9), W, 0, -0.08, 0, 0, 0, 0, 1, 1, 0.82)], false), n);
  const arm = inst(build([part(cyl(0.06, 0.05, 0.54, 7), W, 0, -0.26, 0), part(sph(0.08, 7, 5), W, 0, -0.55, 0)], false), n * 2);
  const leg = inst(build([part(cyl(0.085, 0.065, 0.66, 7), W, 0, -0.33, 0), part(box(0.14, 0.08, 0.28), W, 0, -0.69, 0.05)], false), n * 2);
  const calm = inst(build([part(sph(0.03, 6, 5), DARK, -0.075, 0.69, 0.18), part(sph(0.03, 6, 5), DARK, 0.075, 0.69, 0.18), part(box(0.1, 0.025, 0.03), 0x8a2f2f, 0, 0.56, 0.175)], false), n);
  const panic = inst(build([...[-1, 1].flatMap(s => [part(sph(0.075, 8, 6), W, s * 0.085, 0.71, 0.165), part(sph(0.032, 6, 5), DARK, s * 0.085, 0.71, 0.235), part(box(0.12, 0.025, 0.03), DARK, s * 0.09, 0.82, 0.18, 0, 0, s * -0.5)]), part(sph(0.09, 9, 7), 0x6a1420, 0, 0.545, 0.15, 0, 0, 0, 1, 1.35, 0.6), part(sph(0.05, 7, 5), 0xff7a80, 0, 0.5, 0.185, 0, 0, 0, 1, 0.6, 0.6)], false), n);
  const count = {}, hats = {};
  const people = specs.map((p, i) => {
    const wide = p.w || pick([0.85, 0.95, 1, 1.1, 1.35, 1.55]), s = 0.92 + rng() * 0.14, tall = s * (p.h || pick([0.86, 0.96, 1, 1.06, 1.2])), hat = p.hat || pick(EVERYDAY), sk = c.set(p.skin || pick(SKINS)).clone(), hy = 0.85 * tall;
    skin.setColorAt(i, sk); suit.setColorAt(i, c.set(p.suit || pick(BRIGHT))); for (const k of [0, 1]) { arm.setColorAt(i * 2 + k, sk); leg.setColorAt(i * 2 + k, p.suit === 0x2c2430 ? c.set(p.suit) : sk); }
    const hi = count[hat] = (count[hat] ?? -1) + 1, st = p.st || 'idle';
    const y = st === 'lie' ? 0.2 + (p.up || 0) : st === 'buried' ? -0.44 * tall : st === 'swim' ? -0.3 : p.pose === 'sit' ? 0.5 * tall + (p.up || 0) : hy + (p.up || 0);
    return { person: true, i, hat, hi, tint: c.set(p.hatColor || pick(HATS[hat].t)).clone(), x: p.x, z: p.z, y, home: y, hy, h: hy * 2, long: hy, thin: 0.17 * wide, s, wx: s * wide, wy: tall, yaw: p.yaw, st, start: st, pose: p.pose, lines: p.lines, scene: p.scene, hut: p.hut, land: st !== 'swim',
      label: p.label || LABELS[i % LABELS.length], need: 1.02, gain: 0.11, foot: 0.3 * Math.max(1, wide), pitch: 150 + rng() * 240, phase: rng() * 9, next: rng() * 3, q: new THREE.Quaternion(), wob: 0, wt: 0, vx: 0, vy: 0, vz: 0, dirty: true, fit: 1, far: false };
  });
  for (const k in count) hats[k] = inst(build(HATS[k].g(), false), count[k] + 1);
  for (const e of people) hats[e.hat].setColorAt(e.hi, e.tint);
  const all = [skin, suit, arm, leg, calm, panic, ...Object.values(hats)];

  function limb(e, k, t) {
    const p = e.phase + k * 1.9, side = k % 2 ? 1 : -1, S = Math.sin;
    if (e.st === 'stuck') return k < 2 ? [S(t * 13 + p) * 1.1, side * (1.7 + S(t * 9 + p) * 0.9)] : [S(t * 12 + p) * 0.9, side * (0.35 + 0.25 * S(t * 7 + p))];
    if (e.st === 'swim') return k < 2 ? [S(t * 4 + p) * 0.4, side * (1.9 + S(t * 5 + k * 3 + e.phase) * 0.7)] : [0, 0];
    if (e.st === 'flee' || e.st === 'fall') return k < 2 ? [S(t * 15 + p) * 0.6, side * (2.7 + S(t * 11 + p) * 0.35)] : [S(t * 17 + (k - 2) * Math.PI), 0];
    if (e.st === 'lie') return k < 2 ? [0, side * (k ? 2.5 : 0.35)] : [0, side * 0.12];
    switch (e.pose) {
      case 'yoga': { const w = S(t * 0.6) * 0.12; return k < 2 ? [0, side * 2.95 + w] : k === 2 ? [0, 0] : [-0.5, 0.75 + w]; }
      case 'sit': return k < 2 ? [-0.8 + S(t * 2 + p) * 0.08, side * -0.12] : [-1.45, side * 0.14];
      case 'cheer': return k < 2 ? [0, side * (2.5 + S(t * 7 + p) * 0.4)] : [0, side * 0.12];
      case 'volley': return k < 2 ? [-0.6, side * (2.4 + S(t * 6 + e.phase) * 0.5)] : [S(t * 6 + k * 3) * 0.3, side * 0.2];
      case 'cook': return k === 1 ? [-1.3 + S(t * 5) * 0.25, 0.1] : k ? [0, side * 0.1] : [-0.3, -0.5];
      case 'dig': return k < 2 ? [-0.9 + S(t * 6 + k) * 0.5, 0] : [0, side * 0.15];
      case 'wait': return k < 2 ? [-1.1, side * -0.7] : [k === 3 ? -Math.max(0, S(t * 7 + p)) * 0.25 : 0, side * 0.08];
    }
    return k === 1 && S(t * 0.5 + e.phase) > 0.4 ? [0, 2.6 + S(t * 8) * 0.35] : [S(t * 1.5 + p) * 0.12, k < 2 ? side * 0.15 : 0];
  }
  const m = new THREE.Matrix4(), m2 = new THREE.Matrix4(), v = new THREE.Vector3(), s = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), q = new THREE.Quaternion(), eu = new THREE.Euler(), zero = new THREE.Matrix4().makeScale(0, 0, 0);
  function write(e, t) {
    const i = e.i, hide = e.st === 'hidden', scared = e.st === 'stuck' || e.st === 'flee' || e.st === 'fall' || e.scared;
    const hop = e.st === 'flee' ? Math.abs(Math.sin(t * 17)) * 0.12 : e.st === 'idle' && e.pose === 'volley' ? Math.abs(Math.sin(t * 3 + e.phase)) * 0.45 : e.st === 'swim' ? Math.sin(t * 2 + e.phase) * 0.08 : 0;
    if (hide) m.copy(zero); else m.compose(v.set(e.x, e.y + hop, e.z), e.q, s.set(e.wx, e.wy, e.wx).multiplyScalar(e.st === 'stuck' ? e.fit : 1));
    skin.setMatrixAt(i, m); suit.setMatrixAt(i, m); hats[e.hat].setMatrixAt(e.hi, m); calm.setMatrixAt(i, scared || e.hat === 'bucket' ? zero : m); panic.setMatrixAt(i, scared && e.hat !== 'bucket' ? m : zero);
    for (let k = 0; k < 4; k++) { const [a, b] = limb(e, k, t), j = JOINTS[k]; m2.compose(v.set(j[0], j[1], 0), q.setFromEuler(eu.set(a, 0, b, 'ZXY')), one).premultiply(m); (k < 2 ? arm : leg).setMatrixAt(i * 2 + k % 2, m2); }
  }
  return { people, write, flush() { for (const a of all) a.instanceMatrix.needsUpdate = true; } };
}
