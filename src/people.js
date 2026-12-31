// People: shared body parts, different builds, hats, faces that change when they panic, and poses.
import * as THREE from 'three';
import { part, build, box, cyl, sph, setSurf } from './props.js';
import { sculpt } from './models.js';
import { createActors } from './actors.js';
const W = 0xffffff, DARK = 0x3a2a28;
const HAIR = [0x3a2a28, 0x6b4226, 0xe8bf5a, 0xc9602c, 0xcfc6bd], BRIGHT = [0xff4438, 0x149fd8, 0xffc21f, 0xf0509b, 0x18ae86, 0x7d5cf0, 0xff7f2a];
export const SKINS = [0xf2bd98, 0xe0a07a, 0xb87650, 0x85523a, 0x5a3829, 0xee8168];
export const LABELS = ['Sunburnt man', 'Local surfer', 'Off-duty accountant', 'Man called Keith', 'Tourist', 'Retired wrestler', 'Influencer', 'Someone’s boss', 'Metal detector guy', 'Woman on a break', 'Man avoiding his emails', 'Regional sales manager', 'Amateur magician', 'Person who said “five more minutes”'];
const jacket = c => [part(cyl(0.262, 0.248, 0.6, 16), c, 0, 0.16, 0.005, 0, 0, 0, 1, 1, 0.82), part(new THREE.SphereGeometry(0.262, 16, 6, 0, 6.3, 0, 1.5), c, 0, 0.44, 0.005, 0, 0, 0, 1, 0.3, 0.82), part(new THREE.BoxGeometry(0.12, 0.34, 0.03), 0xfbf7f0, 0, 0.3, 0.212), part(new THREE.BoxGeometry(0.1, 0.045, 0.03), 0xc22a3a, 0, 0.43, 0.23)];
const HATS = {
  registrar: { t: [0xffffff], g: () => [sculpt('tache', 0xcfc6bd, 6), ...jacket(0x39424f)] },
  sun: { t: BRIGHT, g: () => [sculpt('sun', 0xffffff, 6), part(cyl(0.214, 0.219, 0.05, 24), 0x3a2a28, 0, 0.845, -0.01), sculpt('short', 0x3a2a28, 6)] },
  bob: { t: HAIR, g: () => [sculpt('bob', 0xffffff, 6)] },
  short: { t: HAIR, g: () => [sculpt('short', 0xffffff, 6)] },
  bun: { t: HAIR, g: () => [sculpt('bun', 0xffffff, 6)] },
  afro: { t: HAIR.slice(0, 2), g: () => [sculpt('afro', 0xffffff, 6)] },
  cap: { t: BRIGHT, g: () => [sculpt('cap', 0xffffff, 2)] },
  tache: { t: HAIR, g: () => [sculpt('tache', 0xffffff, 6)] },
  snorkel: { t: BRIGHT, g: () => [part(box(0.32, 0.15, 0.08), W, 0, 0.7, 0.2), part(cyl(0.03, 0.03, 0.5, 6), W, 0.24, 0.86, 0.05), sculpt('short', DARK, 6)] },
  veil: { t: [0xffffff], g: () => [sculpt('bun', 0x6b4226, 6), part(cyl(0.235, 0.24, 0.36, 18), 0xfbf8f2, 0, 0.17, 0.01, 0, 0, 0, 1, 1, 0.84), part(cyl(0.24, 0.52, 0.8, 26), 0xfbf8f2, 0, -0.4, 0.01), part(cyl(0.16, 0.4, 0.95, 16), 0xffffff, 0, 0.42, -0.24, 0.12, 0, 0, 1, 1, 0.35), ...[0, 1, 2, 3, 4].map(i => part(sph(0.05), i % 2 ? 0xf0509b : 0xfff0f5, Math.cos(i * 0.7 + 0.2) * 0.17, 0.9, Math.sin(i * 0.7 + 0.2) * 0.1))] },
  top: { t: [0x2c2430], g: () => [...jacket(W), sculpt('short', 0x241a18, 6), part(cyl(0.33, 0.33, 0.025, 28), W, 0, 0.87, -0.01), part(cyl(0.21, 0.2, 0.36, 26), W, 0, 1.05, -0.01), part(cyl(0.213, 0.207, 0.06, 26), 0xf0509b, 0, 0.92, -0.01)] },
  bucket: { t: [0xff4438], g: () => [part(cyl(0.2, 0.27, 0.5, 24), W, 0, 0.78, 0), part(cyl(0.285, 0.285, 0.035, 24), W, 0, 0.54, 0)] },
  crab: { t: [0xff5a30], g: () => [sculpt('short', DARK, 6), part(sph(0.13), W, 0, 0.66, 0.29, 0, 0, 0, 1.3, 0.8, 0.8), ...[-1, 1].flatMap(s => [part(sph(0.08), W, s * 0.23, 0.74, 0.28), part(sph(0.03), DARK, s * 0.05, 0.78, 0.36)])] },
  doctor: { t: [0xffffff], g: () => [sculpt('short', 0xcfc6bd, 6), part(cyl(0.09, 0.09, 0.03, 12), 0xc8d4dc, 0, 0.8, 0.2, 1.4), part(box(0.42, 0.8, 0.06), W, 0, 0, -0.19), ...[-1, 1].map(s => part(box(0.1, 0.8, 0.34), W, s * 0.23, 0, 0))] },
  whistle: { t: [0xff4438], g: () => [sculpt('cap', 0xffffff, 2), part(box(0.06, 0.05, 0.1), 0xffc21f, 0, 0.585, 0.24)] },
};
const EVERYDAY = ['sun', 'bob', 'short', 'bun', 'afro', 'cap', 'tache', 'sun'];
const JOINTS = [[-0.26, 0.42], [0.26, 0.42], [-0.11, -0.12], [0.11, -0.12]];

// Everyone gets a proper character, except the few whose costume is the joke.
const COSTUME = new Set(['veil', 'top', 'registrar', 'doctor', 'whistle', 'bucket', 'crab', 'snorkel']);
const casting = (p, i, rng) => { const l = p.label || LABELS[i % LABELS.length]; return COSTUME.has(p.hat) || p.skin ? null : /mother|woman|instructor|influencer/i.test(l) ? 'woman' : /surfer|magician|vegan|emails|finger|cousin|friend/i.test(l) ? 'lanky' : /\bman\b|uncle|chef|captain|wrestler|keith|salesman/i.test(l) ? (rng() < 0.65 ? 'man' : 'lanky') : ['man', 'woman', 'lanky', 'woman'][Math.floor(rng() * 4)]; };

export function createPeople(specs, inst, rng, scene, dogs) {
  const cast = specs.map((p, i) => casting(p, i, rng)), counts = { man: 0, woman: 0, lanky: 0, dog: dogs }; for (const c of cast) if (c) counts[c]++;
  const actors = createActors(scene, counts), n = cast.filter(c => !c).length, pick = a => a[Math.floor(rng() * a.length)], c = new THREE.Color();
  const ball = r => new THREE.SphereGeometry(r, 9, 6), eye = (s, r, look) => [part(ball(r), 0xfbf7f0, s * 0.078, 0.725, 0.158, 0, 0, 0, 1, 1.12, 0.7), part(ball(r * 0.5), 0x2a1c18, s * 0.076, 0.725 + look, 0.158 + r * 0.62, 0, 0, 0, 1, 1.1, 0.5), part(new THREE.OctahedronGeometry(r * 0.16), 0xffffff, s * 0.076 + r * 0.2, 0.725 + look + r * 0.24, 0.158 + r * 0.86)];
  const brow = (s, y, tilt) => part(new THREE.CapsuleGeometry(0.012, 0.06, 1, 5), 0x3a2a24, s * 0.08, y, 0.178, 0, s * 0.35, Math.PI / 2 + s * tilt);
  const skin = inst(build([sculpt('skin', 0xffffff, 0, 1)], false), n), suit = inst(build([sculpt('suit', 0xffffff, 2)], false), n), arm = inst(build([sculpt('arm', 0xffffff, 0, 1)], false), n * 2), leg = inst(build([sculpt('leg', 0xffffff, 0, 1)], false), n * 2);
  const calm = inst(build([...[-1, 1].flatMap(s => [...eye(s, 0.04, 0), brow(s, 0.79, 0.08)]), part(new THREE.TorusGeometry(0.055, 0.009, 4, 8, Math.PI * 0.8), 0x8c3b34, 0, 0.592, 0.178, -0.25, 0, Math.PI * 1.1)], false), n);
  const panic = inst(build([...[-1, 1].flatMap(s => [...eye(s, 0.066, 0.008), brow(s, 0.835, -0.35)]), part(ball(0.075), 0x4a0d14, 0, 0.555, 0.148, 0, 0, 0, 0.95, 1.3, 0.65), part(ball(0.046), 0xe0606a, 0, 0.505, 0.176, 0, 0, 0, 1, 0.6, 0.6), part(new THREE.BoxGeometry(0.082, 0.022, 0.02), 0xfbf7f0, 0, 0.615, 0.182, -0.2)], false), n);
  const count = {}, hats = {};
  const people = specs.map((p, i) => {
    const actor = cast[i]; const wide = actor ? (p.w > 1.3 ? 1.18 : 0.94 + rng() * 0.14) : p.w || pick([0.85, 0.95, 1, 1.1, 1.35, 1.55]), s = 0.92 + rng() * 0.14, tall = actor ? 0.93 + rng() * 0.13 : s * (p.h || pick([0.86, 0.96, 1, 1.06, 1.2])), hat = p.hat || pick(EVERYDAY), sk = c.set(p.skin || pick(SKINS)).clone(), hy = actor ? actors.size(actor) / 2 * tall : 0.85 * tall;
const suitC = c.set(p.suit || pick(BRIGHT)).clone(), legC = p.suit === 0x2c2430 ? suitC : sk;
    const hi = actor ? 0 : (count[hat] = (count[hat] ?? -1) + 1), st = p.st || 'idle';
    const y = st === 'lie' ? 0.2 + (p.up || 0) : st === 'buried' ? -0.44 * tall : st === 'swim' ? -0.3 : p.pose === 'sit' ? (actor ? hy - 0.4 : 0.5 * tall) + (p.up || 0) : hy + (p.up || 0);
    return { person: true, actor, look: actor ? Math.floor(rng() * actors.looks(actor)) : 0, skinC: sk, suitC, legC, i, hat, hi, tint: c.set(p.hatColor || pick(HATS[hat].t)).clone(), x: p.x, z: p.z, y, home: y, hy, h: hy * 2, long: hy, thin: (actor ? 0.2 : 0.17) * wide, s, wx: actor ? tall * wide : s * wide, wy: tall, yaw: p.yaw, st, start: st, pose: p.pose, lines: p.lines, scene: p.scene, hut: p.hut, land: st !== 'swim',
      label: p.label || LABELS[i % LABELS.length], need: 0.78, gain: 0.12, foot: 0.3 * Math.max(1, wide), pitch: 150 + rng() * 240, phase: rng() * 9, next: rng() * 3, q: new THREE.Quaternion(), wob: 0, wt: 0, vx: 0, vy: 0, vz: 0, dirty: true, fit: 1, far: false };
  });
  setSurf(2); for (const k in count) hats[k] = inst(build(HATS[k].g(), false), count[k] + 1);
  setSurf(0); calm.castShadow = panic.castShadow = false;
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
  const m = new THREE.Matrix4(), m2 = new THREE.Matrix4(), v = new THREE.Vector3(), s = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), q = new THREE.Quaternion(), eu = new THREE.Euler();
  function write(e, t, size) {
    if (e.actor) { if (e.st !== 'hidden') actors.write(e, t, size); return; }
    const hide = e.st === 'hidden', scared = e.st === 'stuck' || e.st === 'flee' || e.st === 'fall' || e.scared;
    const hop = e.st === 'flee' ? Math.abs(Math.sin(t * 17)) * 0.12 : e.st === 'idle' && e.pose === 'volley' ? Math.abs(Math.sin(t * 3 + e.phase)) * 0.45 : e.st === 'swim' ? Math.sin(t * 2 + e.phase) * 0.08 : 0;
    if (hide) return;
    m.compose(v.set(e.x, e.y + hop + (e.st === 'stuck' ? 0 : e.gy || 0), e.z), e.q, s.set(e.wx, e.wy, e.wx).multiplyScalar(e.st === 'stuck' ? e.fit : 1));
    put(skin, m, e.skinC); put(suit, m, e.suitC); put(hats[e.hat], m, e.tint); if (e.hat !== 'bucket') put(scared ? panic : calm, m, white);
    for (let k = 0; k < 4; k++) { const [a, b] = limb(e, k, t), j = JOINTS[k]; m2.compose(v.set(j[0], j[1], 0), q.setFromEuler(eu.set(a, 0, b, 'ZXY')), one).premultiply(m); put(k < 2 ? arm : leg, m2, k < 2 ? e.skinC : e.legC); }
  }
  // Batches are refilled every frame with just the people on screen.
  const white = new THREE.Color(1, 1, 1), put = (mesh, mat, col) => { mesh.setColorAt(mesh.n, col); mesh.setMatrixAt(mesh.n++, mat); };
  for (const a of all) a.setColorAt(0, white);
  return { people, write, begin() { actors.begin(); for (const a of all) a.n = 0; }, flush() { actors.flush(); for (const a of all) { a.count = a.n; a.visible = a.n > 0; a.instanceMatrix.needsUpdate = a.instanceColor.needsUpdate = true; } } };
}
