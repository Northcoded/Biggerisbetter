// Behind the snow wall: an alpine village that trusted the brochure, and a mountain nobody should wake.
import * as THREE from 'three';
import { PHONE } from '../look.js';
import { toy } from '../models.js';
import { createKit, R, S } from './town-kit.js';
import { createRange, plain } from './range.js';
const { smoothstep } = THREE.MathUtils;
const RUNS = [[-62, 6, 0.05], [34, 7, 0.055]], runX = ([a, w, f], z) => a + S(z * f) * w, hill = plain;

export function createTown(ctx) {
  const { scene, L, time, cloud, burst } = ctx, kit = createKit(ctx), { W0, mat, many, alive, fair, pick, col, o3, spots } = kit;
  const range = createRange(ctx, mat);
  const offRun = (x, z, m = 0) => RUNS.every(q => Math.abs(x - runX(q, z)) > 5.5 + m), clear = (x, z, m = 0) => offRun(x, z, m) && Math.abs(x + 42) > 4;
  { const a = [], b = []; for (let i = 0; i < 620 && a.length + b.length < (PHONE ? 150 : 210); i++) { const x = (R(i) * 2 - 1) * 130, z = -61 - R(i + 300) ** 1.3 * 78; if (!clear(x, z) || R(i + 9) > 0.55 + 0.45 * S(x * 0.09 + z * 0.06)) continue; const y = hill(x, z); if (y > 40) continue; (i % 2 ? a : b).push([x, y - 0.3, z, 0.95 + R(i + 50) * 0.85, i]); } const t = pick([0xffffff, 0xe3f2ff, 0xd2ecd8]); for (const l of [a, b]) fair(alive(many(toy('n_pine_far'), l, mat, t), 0.05, 0.05, 0.12), 3, 0.03, 'Christmas tree, off duty'); }
  // ---- The street: two ruts in the snow, and pavements somebody has gritted
  { const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d'), D = 20.2, Y = z => z / D * 1024, X = m => m / 20 * 1024, box = (k, a, b, w, h) => { x.fillStyle = k; x.fillRect(X(a), Y(b), X(w), Y(h)); }; let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
    box('#b9a99c', 0, 0, 20, 4.1); for (let j = 0; j < 6; j++) for (let i = 0; i < 28; i++) { const k = 176 + r() * 46; x.fillStyle = `rgb(${k},${k * 0.95},${k * 0.92})`; x.beginPath(); x.roundRect(X((i + (j % 2) * 0.5) * 20 / 28) + 2, Y(j * 0.66) + 2, X(20 / 28) - 4, Y(0.66) - 4, 12); x.fill(); }
    box('#e9f1fb', 0, 4.0, 20, 16.2); for (let i = 0; i < 900; i++) { const a = r() * 1024, b = Y(4.2 + r() * 16), q = 14 + r() * 50; x.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.35)' : 'rgba(176,202,236,.16)'; for (const o of [-1024, 0, 1024]) { x.beginPath(); x.ellipse(a + o, b, q * 1.8, q * 0.5, 0, 0, 7); x.fill(); } }
    for (const z of [6.0, 7.5, 9.7, 11.2]) { box('#b9cbe2', 0, z, 20, 0.62); box('#9fb4d0', 0, z + 0.08, 20, 0.1); for (let i = 0; i < 66; i++) box(i % 2 ? '#a9bdd8' : '#c6d6ea', i * 20 / 66, z + 0.2, 20 / 66 * 0.7, 0.3); } // tyre tracks
    for (let i = 0; i < 130; i++) { x.fillStyle = 'rgba(150,175,212,.55)'; const a = r() * 20, b = 13.4 + r() * 6; x.beginPath(); x.ellipse(X(a), Y(b), 7, 12, r() * 3, 0, 7); x.fill(); } // footprints, mostly in circles
    const g0 = x.createLinearGradient(0, 0, 0, Y(1.5)); g0.addColorStop(0, 'rgba(40,50,90,.5)'); g0.addColorStop(1, 'rgba(40,50,90,0)'); x.fillStyle = g0; x.fillRect(0, 0, 1024, Y(1.5));
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.repeat.set(13, 1); t.anisotropy = 8; const m = new THREE.Mesh(new THREE.PlaneGeometry(260, D), new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 })); m.rotation.x = -Math.PI / 2; m.position.set(0, 0.06, W0 - 1.2 - D / 2); m.receiveShadow = true; scene.add(m); }
  // ---- Chalets and worse
  const PAINT = [0xe2574c, 0x3f8fd2, 0xf2b73c, 0x57a773, 0xb47bd0, 0xf58fb0], fronts = kit.houses({ back: 20.6, ground: 0xa9b6c9,
    H: { c_chalet: [1.12], c_lodge: [1.05], c_hotel: [0.98], c_church: [1] }, order: ['c_chalet', 'c_lodge', 'c_chalet', 'c_hotel', 'c_chalet', 'c_church', 'c_chalet', 'c_lodge', 'c_hotel', 'c_chalet', 'c_chalet'],
    TINT: { c_chalet: PAINT, c_hotel: [0xf7c9b0, 0xbfe0d6, 0xf2b8c6, 0xf3dc9a], c_lodge: PAINT }, PREY: { c_chalet: [3, 0.24, 'Chalet'], c_lodge: [3.8, 0.36, 'The ski lodge'], c_hotel: [4.6, 0.5, 'The entire hotel'], c_church: [4, 0.3, 'The church'] },
    WIN: { c_chalet: [[-0.22, 0.47], [0.22, 0.47]], c_hotel: [[-0.2, 0.28], [0.07, 0.41], [0.2, 0.55]] },
    SIGNS: { c_chalet: [['SKI HIRE: LEFT ONES', 'FONDUE OR FONDON’T', 'WARM-ISH ROOMS', 'THE MELTING POT', 'LAST ONE DOWN', 'CHALET REGRET'], 0, 0.358, 5.2, 0.66, '#7a3b22', '#ffe9b0'], c_lodge: [['THE BROKEN LEG', 'APRÈS EVERYTHING'], 0, 0.475, 6.4, 0.8, '#2f5c3a', '#ffe08a'], c_hotel: [['HOTEL GRAND SLIPPE', 'THE AVALANCHE VIEW'], 0, 0.222, 6, 0.72, '#7a2f4d', '#ffe9b0'] } });
  { const l = []; for (let i = 0; i < 15; i++) { const x = -84 + i * 12 + R(i) * 5, z = -65 - R(i + 4) * 7; if (offRun(x, z, 1) && Math.abs(x + 42) > 7) l.push([x, hill(x, z) - 0.2, z, 0.72 + R(i + 8) * 0.2, (R(i + 2) - 0.5) * 0.7]); } fair(alive(many(toy('c_chalet'), l, mat, pick(PAINT)), 0.35, 0.07, 0.03), 3, 0.18, 'Holiday let', { big: true }); }
  // ---- Street furniture
  const lamps = []; for (let i = -7; i <= 7; i++) if (i) lamps.push([i * 9.2, 0.05, W0 - 6.2, 1.15], [i * 9.2 + 4.6, 0.05, W0 - 16.6, 1.15]); const lampL = fair(alive(many(toy('t_lamp'), lamps), 0.15, 0.03, 0.06), 2.5, 0.05, 'Lamp post');
  const solid = n => { const g = toy(n), b = g.boundingBox; g.translate(0, -b.min.y, 0); return g; };
  fair(alive(many(solid('n_pine_far'), spots(9, 15.5, W0 - 4.4).map(p => [p[0], 0, p[2], 0.62, p[0]]), mat), 0.1, 0.05, 0.1), 2.5, 0.05, 'Municipal pine'); fair(alive(many(toy('t_post'), spots(4, 33, W0 - 17.3)), 0.3, 0.1, 0.08), 2, 0.03, 'Postbox'); fair(alive(many(toy('t_bin'), [...spots(6, 23, W0 - 5.6), ...spots(5, 27, W0 - 17.2)]), 0.35, 0.12, 0.1), 2, 0.03, 'Litter bin');
  fair(alive(many(solid('n_snowman'), [...spots(7, 19, W0 - 4.9), ...spots(6, 24, W0 - 17.4)].map(p => [p[0], 0, p[2], 1.35, R(p[0]) * 6]), mat, pick(PAINT)), 0.5, 0.12, 0.1, { stares: true }), 2, 0.04, 'Snowman, watching'); fair(alive(many(solid('bench'), spots(6, 20.5, W0 - 3.6, Math.PI)), 0.2, 0.05, 0.05), 2, 0.03, 'Park bench');
  { const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + 0.1 * S(p.getX(i) * 5) * S(p.getZ(i) * 6 + 1); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } const a = []; for (let i = 0; i < 74; i++) { const s = 0.7 + R(i) * 0.9, x = (i - 37) * 2.35 + R(i + 5); for (const z of [W0 - 4.1 - R(i) * 0.6, W0 - 16.9 + R(i) * 0.4]) if (R(x + z) < 0.72 && Math.abs(x) > L.gap + 1) a.push([x, -0.15, z, s * 1.3, i, s * 0.62]); } const M = many(g, a, new THREE.MeshStandardMaterial({ color: 0xf0f6ff, roughness: 0.95 })); fair({ mesh: M, base: M.instanceMatrix.array.slice() }, 2, 0.02, 'Snowdrift'); }
  kit.string(lamps); kit.traffic(toy('n_plough'), [0xffa52e, 0xf2705a, 0x4aa8b8, 0xffc02e, 0xf58fb0], [13.4, 9.6], [2.8, 0.16, 'Snow plough'], 3); kit.wall(0xd3e3f5, 0xffffff, 'Wall of snow');
  // ---- The gondolas go up. What comes down is not their concern
  const PY = [-60, -81, -102, -124, -146], CX = -42, py = PY.map(z => hill(CX, z) + 9.2); many(toy('c_pylon'), PY.map((z, i) => [CX, py[i] - 9.2, z, 1]), mat); const rope = (u, o) => { const f = Math.max(0, Math.min(0.9999, u)) * (PY.length - 1), i = f | 0, t = f - i; return o.set(CX, py[i] * (1 - t) + py[i + 1] * t - 4 * t * (1 - t) * 1.3, PY[i] + (PY[i + 1] - PY[i]) * t); };
  { const v = new THREE.Vector3(); for (const s of [-2, 2]) { const c = new THREE.CatmullRomCurve3(Array.from({ length: 41 }, (_, i) => rope(i / 40, v).clone().setX(CX + s))); scene.add(new THREE.Mesh(new THREE.TubeGeometry(c, 90, 0.05, 4), new THREE.MeshBasicMaterial({ color: 0x3a4660 }))); } }
  const cabins = many(toy('c_gondola'), Array.from({ length: 12 }, () => [0, 0, 0]), mat, pick(PAINT)), SK = PHONE ? 26 : 40, skiers = many(toy('n_skier'), Array.from({ length: SK }, () => [0, 0, 0]), mat, pick(PAINT)); cabins.frustumCulled = skiers.frustumCulled = false; const v = new THREE.Vector3();
  const stacks = fronts.filter(f => f.n !== 'c_church'); let puff = 0;
  return kit.open({ lampL, hill, flood: 'snow', range,
    each(dt, T, x, z, r) {
      for (let i = 0; i < 12; i++) { const up = i % 2, u = (T * 0.016 + i / 12 * 2) % 2, f = u % 1, a = up ? f : 1 - f; rope(a, v); o3.position.set(CX + (up ? 2 : -2), v.y - 3.3, v.z); o3.rotation.set(0, 0, S(T * 1.1 + i) * 0.05); o3.scale.setScalar(1); o3.updateMatrix(); cabins.setMatrixAt(i, o3.matrix); } cabins.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < SK; i++) { const q = RUNS[i % 2], sp = 0.05 + R(i) * 0.04, f = (T * sp + R(i + 40)) % 1, Z = -132 + f * 70, sw = S(f * 46 + i), X = runX(q, Z) + sw * 3, tum = R(i + 3) < 0.25 && f > 0.55 && f < 0.72; o3.position.set(X, hill(X, Z) + (tum ? 0.6 : 0), Z); o3.rotation.set(tum ? T * 9 : 0.12, Math.cos(f * 46 + i) * 0.8, tum ? 0 : -sw * 0.25); o3.scale.setScalar(1.25); o3.updateMatrix(); skiers.setMatrixAt(i, o3.matrix); } skiers.instanceMatrix.needsUpdate = true; // one in four is having a worse day
      if ((puff -= dt) < 0 && stacks.length) { puff = 0.5; const f = stacks[(Math.random() * stacks.length) | 0]; if (Math.abs(f.x - x) < 45 && !f.item.st) cloud(f.x + f.w * (f.n === 'c_chalet' ? -0.24 : 0.26) * f.k, f.h * f.k + 0.3, f.z - 1, 1, 0.18, 0.2, [0xffffff, 0xe9edf2], 1.4); }
    } });
}
