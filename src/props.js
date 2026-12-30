// Low-poly props. Each is one merged, vertex-coloured geometry centred on its own middle,
// so thousands of objects draw in a couple of dozen calls.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CLAY } from './look.js';

export const box = (x, y, z) => { const m = Math.min(x, y, z); return m < 0.045 ? new THREE.BoxGeometry(x, y, z) : new RoundedBoxGeometry(x, y, z, 1, Math.min(CLAY ? 0.09 : 0.04, m * (CLAY ? 0.42 : 0.28))); };
export const cyl = (a, b, h, n = 8) => new THREE.CylinderGeometry(a, b, h, Math.max(n, a < 0.06 ? 7 : 16));
export const sph = (r, w = 8, h = 6) => new THREE.SphereGeometry(r, Math.max(w, r < 0.06 ? 8 : 16), Math.max(h, r < 0.06 ? 6 : 11));
const cone = (r, h, n = 8) => new THREE.ConeGeometry(r, h, n > 4 ? Math.max(n, 14) : n);
// Which scanned surface each part gets (see look.js). Default per prop, with a few colours that always mean the same thing.
let DEF = 0; export const setSurf = s => { DEF = s; };
const SURF = { timber: 1, cloth: 2, thatch: 3 }, BY_COLOR = { 0xb5794a: 1, 0x9a6238: 1, 0x9a6a30: 1, 0x8a5a38: 1, 0xa8713f: 5, 0x946035: 5, 0x6d4630: 5, 0xe2b368: 4, 0xe9bd74: 4, 0xd6a354: 4, 0xe8c078: 4, 0xfdf8ee: 0, 0x3a2a28: 0 };

export function part(g, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const flat = g.userData.flat; if (g.index) g = g.toNonIndexed(); g.userData.flat = flat;
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)));
  const n = g.attributes.position.count, a = new Float32Array(n * 3), c = new THREE.Color();
  for (let i = 0; i < n; i += 3) {
    c.set(typeof color === 'function' ? color(i / 3) : color);
    for (let j = 0; j < 3; j++) c.toArray(a, (i + j) * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv');
  if (g.userData.flat) g.computeVertexNormals();
  g.setAttribute('surf', new THREE.BufferAttribute(new Float32Array(n).fill(BY_COLOR[color] ?? DEF), 1));
  return g;
}
export function build(parts, centre = true) {
  const g = mergeGeometries(parts); g.computeBoundingBox();
  if (centre) { const c = g.boundingBox.getCenter(new THREE.Vector3()); g.translate(-c.x, -c.y, -c.z); g.computeBoundingBox(); }
  return g;
}
const W = 0xffffff, WOOD = 0xb5794a, DARK = 0x3a2a28;
const wedge = (a, b) => i => (Math.floor(i / 1) % 2 ? a : b);
const blades = (n, f) => Array.from({ length: n }, (_, i) => f(i, i / n * Math.PI * 2));

// need = ball radius (m) before it sticks. gain = how much it adds. foot = collision radius.
// White parts take the per-object tint.
export const PROPS = {
  shell: { label: 'Seashell', need: 0, gain: 0.0022, foot: 0.1, tints: [0xffb3a7, 0xfff0dc, 0xf7a1c4, 0xc9a2e8],
    geo: () => build([part(sph(0.12, 7, 4), W, 0, 0, 0, 0, 0, 0, 1, 0.5, 1), part(cone(0.05, 0.12, 5), W, 0, 0, 0.12, 1.57)]) },
  star: { label: 'Starfish', need: 0, gain: 0.0022, foot: 0.12, tints: [0xff7a45, 0xff4f6d, 0xffb52e],
    geo: () => build(blades(5, (i, a) => part(cone(0.06, 0.2, 4), W, Math.sin(a) * 0.1, 0, Math.cos(a) * 0.1, 1.57, 0, -a, 1, 1, 0.6)).concat(part(sph(0.07, 6, 4), W, 0, 0, 0, 0, 0, 0, 1, 0.6, 1))) },
  flop: { label: 'Lonely flip-flop', need: 0.33, gain: 0.006, foot: 0.15, tints: [0x20b8b0, 0xff4f8b, 0xffc21f],
    geo: () => build([part(box(0.15, 0.05, 0.36), W), part(box(0.13, 0.03, 0.03), DARK, 0, 0.06, -0.06), part(box(0.03, 0.03, 0.13), DARK, 0, 0.05, -0.12)]) },
  cone: { label: 'Dropped ice cream', need: 0.35, gain: 0.007, foot: 0.13, tints: [0xffa6c9, 0xfff3d0, 0x9be8c8],
    geo: () => build([part(cone(0.1, 0.28, 7), 0xd9953f, 0, 0.4, 0), part(sph(0.13, 8, 6), W, 0, 0.14, 0, 0, 0, 0, 1, 0.8, 1), part(cyl(0.2, 0.22, 0.03), W, 0, 0.02, 0)]) },
  bucket: { label: 'Sand bucket', need: 0.38, gain: 0.008, foot: 0.17, tints: [0xff4438, 0x2d8cff, 0xffc21f],
    geo: () => build([part(cyl(0.18, 0.13, 0.28, 10), W), part(cyl(0.15, 0.15, 0.05, 10), 0xe8c078, 0, 0.14, 0), part(box(0.04, 0.4, 0.04), 0x35c46a, 0.08, 0.26, 0, 0, 0, -0.4)]) },
  crab: { label: 'Furious crab', need: 0.42, gain: 0.011, foot: 0.22, mover: 'crab', tints: [0xff4a2e, 0xff6a3d],
    geo: () => build([part(sph(0.17, 8, 5), W, 0, 0.12, 0, 0, 0, 0, 1.3, 0.7, 1),
      ...[-1, 1].flatMap(s => [part(sph(0.09, 6, 5), W, s * 0.28, 0.2, 0.14), part(box(0.03, 0.12, 0.03), W, s * 0.07, 0.26, 0.1), part(sph(0.035, 6, 5), DARK, s * 0.07, 0.33, 0.1),
        ...[-0.1, 0, 0.1].map(z => part(box(0.2, 0.03, 0.03), W, s * 0.26, 0.06, z, 0, 0, s * -0.5))])]) },
  cooler: { label: 'Cooler', need: 0.55, gain: 0.02, foot: 0.32, tints: [0x2d8cff, 0xff4438, 0x20b8b0],
    geo: () => build([part(box(0.65, 0.36, 0.4), W, 0, 0.18, 0), part(box(0.69, 0.1, 0.44), 0xfdf8ee, 0, 0.41, 0), part(box(0.4, 0.04, 0.05), DARK, 0, 0.48, 0)]) },
  gull: { label: 'Chip thief', need: 0.5, gain: 0.018, foot: 0.24, mover: 'crab', tints: [0xffffff],
    geo: () => build([part(sph(0.18, 8, 6), W, 0, 0.32, 0, 0, 0, 0, 0.8, 0.8, 1.4), part(sph(0.11, 8, 6), W, 0, 0.55, 0.2), part(cone(0.04, 0.15, 5), 0xff9d1f, 0, 0.54, 0.36, 1.57),
      ...[-1, 1].flatMap(s => [part(box(0.05, 0.16, 0.42), 0x9aa7b3, s * 0.15, 0.36, -0.06), part(sph(0.025, 5, 4), DARK, s * 0.09, 0.58, 0.26), part(cyl(0.015, 0.015, 0.2, 4), 0xff9d1f, s * 0.07, 0.1, 0)])]) },
  castle: { label: 'Someone’s sandcastle', need: 0.62, gain: 0.028, foot: 0.5, tints: [0xffffff],
    geo: () => build([part(box(0.75, 0.36, 0.75), 0xe2b368, 0, 0.18, 0), ...[-1, 1].flatMap(a => [-1, 1].flatMap(b => [part(cyl(0.15, 0.17, 0.6, 8), 0xe9bd74, a * 0.38, 0.3, b * 0.38), part(cone(0.18, 0.25, 8), 0xd6a354, a * 0.38, 0.72, b * 0.38)])),
      part(cyl(0.17, 0.2, 0.5, 8), 0xe9bd74, 0, 0.55, 0), part(cyl(0.01, 0.01, 0.45, 4), DARK, 0, 1, 0), part(box(0.22, 0.14, 0.01), 0xff4438, 0.11, 1.14, 0)]) },
  chair: { mat: 'timber', label: 'Deck chair', need: 0.7, gain: 0.035, foot: 0.45, tints: [0xff4f6d, 0x2d8cff, 0xffb52e, 0x35c46a],
    geo: () => build([part(box(0.62, 0.05, 0.7), W, 0, 0.36, 0.1), part(box(0.62, 0.05, 0.9), W, 0, 0.72, -0.5, 1.1), ...[-1, 1].flatMap(s => [part(box(0.06, 0.06, 0.95), 0xfdf8ee, s * 0.34, 0.36, 0), part(box(0.05, 0.4, 0.05), 0xfdf8ee, s * 0.32, 0.18, 0.38), part(box(0.05, 0.4, 0.05), 0xfdf8ee, s * 0.32, 0.18, -0.3), part(box(0.05, 0.05, 0.95), 0xfdf8ee, s * 0.34, 0.74, -0.52, 1.1)])]) },
  towel: { mat: 'cloth', label: 'Reserved towel', need: 0.6, gain: 0.018, foot: 0.6, flat: true, tints: [0xff7a90, 0x38c3d6, 0xffcf4a, 0x9d7bf0],
    geo: () => build(Array.from({ length: 6 }, (_, i) => part(box(0.9, 0.04, 0.32), i % 2 ? W : 0xfff6e2, 0, 0.02, (i - 2.5) * 0.32))) },
  umbrella: { mat: 'cloth', label: 'Beach umbrella', need: 0.85, gain: 0.055, foot: 0.25, tints: [0xff4438, 0x149fd8, 0xffab1f, 0xf0509b, 0x18ae86],
    geo: () => build([part(cyl(0.035, 0.035, 2.3, 6), 0xfdf8ee, 0, 1.15, 0), part(new THREE.ConeGeometry(1.35, 0.6, 12, 1, true), wedge(W, 0xfff6e2), 0, 2.2, 0), part(sph(0.07, 6, 5), 0xfdf8ee, 0, 2.54, 0)]) },
  board: { mat: 'plastic', label: 'Surfboard', need: 0.9, gain: 0.055, foot: 0.3, tints: [0x20c0b4, 0xffb52e, 0xff5f7e],
    geo: () => build([part(sph(1, 12, 8), W, 0, 1, 0, 0, 0, 0, 0.3, 1.1, 0.06), part(sph(1, 10, 8), 0xfff6e2, 0, 1, 0.008, 0, 0, 0, 0.09, 1.05, 0.06)]) },
  cart: { mat: 'timber', label: 'Ice cream cart', need: 1.6, gain: 0.45, foot: 1, tints: [0xffa6c9, 0x9be8d8],
    geo: () => build([part(box(1.7, 0.9, 0.9), W, 0, 0.85, 0), part(box(1.8, 0.1, 1), 0xfff6e2, 0, 1.35, 0), ...[-1, 1].flatMap(s => [part(cyl(0.35, 0.35, 0.1, 12), DARK, s * 0.5, 0.35, 0.48, 1.57), part(cyl(0.03, 0.03, 1.3, 5), 0xfdf8ee, s * 0.8, 2, 0)]),
      ...Array.from({ length: 6 }, (_, i) => part(box(0.34, 0.1, 1.3), i % 2 ? W : 0xfff6e2, (i - 2.5) * 0.34, 2.65, 0)), part(cone(0.25, 0.6, 8), 0xd9953f, 0, 3, 0, 3.14), part(sph(0.3, 8, 6), W, 0, 3.4, 0)]) },
  boat: { mat: 'timber', label: 'Rowing boat', need: 1.8, gain: 0.5, foot: 1.3, tints: [0xff5a4e, 0x2d8cff, 0xfff0dc],
    geo: () => build([part(new THREE.CylinderGeometry(0.75, 0.75, 3, 10, 1, false, 0, Math.PI), W, 0, 0.75, 0, Math.PI / 2, 0, Math.PI / 2), part(box(2.7, 0.06, 1.2), 0x8a5a38, 0, 0.72, 0), ...[-0.7, 0.1, 0.9].map(x => part(box(0.3, 0.08, 1.45), WOOD, x, 0.82, 0))]) },
  palm: { mat: 'leaves', label: 'Palm tree', need: 2, gain: 0.7, foot: 0.4, tints: [0xffffff, 0xe6ffd0],
    geo: () => build([...Array.from({ length: 7 }, (_, i) => part(cyl(0.16, 0.23, 0.85, 7), i % 2 ? 0xa8713f : 0x946035, Math.pow(i / 6, 2) * 0.9, 0.4 + i * 0.78, 0, 0, 0, -i * 0.045)),
      ...blades(8, (i, a) => { const g = new THREE.BoxGeometry(0.55, 0.05, 2.5, 1, 1, 4), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const z = p.getZ(k) + 1.25; p.setX(k, p.getX(k) * (1.1 - z / 2.5)); p.setY(k, p.getY(k) + 0.45 * z - 0.32 * z * z); p.setZ(k, z); } g.userData.flat = true; return part(g, i % 2 ? 0x2fa35c : 0x47bd63, 0.95, 5.5, 0, 0, a, 0); }),
      ...[0, 2, 4].map(a => part(sph(0.17, 6, 5), 0x5b3620, 0.95 + Math.cos(a) * 0.25, 5.25, Math.sin(a) * 0.25))]) },
  roof: { mat: 'thatch', label: 'An entire roof', need: 1.6, gain: 0.5, foot: 1.6, tints: [0xffffff],
    geo: () => build([part(cone(3.4, 1.7, 4), 0xe0a94e, 0, 0.85, 0, 0, Math.PI / 4, 0), part(cone(2.1, 1.25, 4), 0xf0c066, 0, 1.45, 0, 0, Math.PI / 4, 0)]) },
  fence: { mat: 'timber', label: 'Useless barrier', need: 2.9, gain: 0.3, foot: 1.6, tints: [0xffffff],
    geo: () => build([...[-1.9, 0, 1.9].map(x => part(cyl(0.12, 0.12, 1.9, 6), 0xfdf8ee, x, 0.95, 0)), ...[0.6, 1.4].flatMap(y => Array.from({ length: 8 }, (_, i) => part(box(0.5, 0.4, 0.1), i % 2 ? 0xff4438 : 0xfdf8ee, (i - 3.5) * 0.5, y, 0.1)))]) },
  tower: { label: 'THE LIFEGUARD TOWER', need: 3.1, gain: 3, foot: 2, tints: [0xffffff],
    geo: () => build([...[-1, 1].flatMap(a => [-1, 1].map(b => part(cyl(0.14, 0.18, 3.4, 6), 0xfdf8ee, a * 1.6, 1.7, b * 1.3, b * -0.05, 0, a * 0.05))), part(box(4.2, 0.2, 3.6), WOOD, 0, 3.4, 0), part(box(3, 2, 2.2), 0xff4438, 0, 4.5, -0.3), part(box(2, 0.9, 0.05), 0x7fd8ee, 0, 4.7, 0.83), part(box(3.9, 0.22, 3.5), 0xfdf8ee, 0, 5.6, 0, 0.1),
      part(new THREE.TorusGeometry(0.42, 0.13, 7, 16), i => (Math.floor(i / 28) % 2 ? 0xfdf8ee : 0xff7a2f), 1, 3.95, 0.95), part(box(3, 0.1, 0.1), 0xff4438, 0, 1.9, 1.5, 0, 0, 0.7), part(box(3, 0.1, 0.1), 0xff4438, 0, 1.9, 1.5, 0, 0, -0.7), part(cyl(0.04, 0.04, 2, 5), DARK, 1.4, 6.6, 0), part(box(1, 0.55, 0.03), 0xffc21f, 1.9, 7.2, 0)]) },

  // ---- Little scenes
  shard: { mat: 'thatch', label: 'Bit of roof', need: 1.2, gain: 0.06, foot: 0.7, tints: [0xe0a94e, 0xf0c066, 0xc98f3c], geo: () => build([part(box(1.7, 0.16, 1.3), W), part(box(1.8, 0.1, 0.16), 0x9a6a30, 0, 0.1, 0.4), part(box(1.8, 0.1, 0.16), 0x9a6a30, 0, 0.1, -0.4)]) },
  plank: { mat: 'timber', label: 'Plank', need: 0.9, gain: 0.02, foot: 0.5, tints: [0xb5794a, 0x9a6238, 0xfdf8ee, 0xff5a4e], geo: () => build([part(box(1.7, 0.08, 0.2), W)]) },
  line: { label: 'Washing line', need: 1, gain: 0.05, foot: 0.3, tints: [0xffffff], geo: () => build([...[-2.4, 2.4].map(x => part(cyl(0.05, 0.06, 2.1, 6), 0xfdf8ee, x, 1.05, 0)), part(box(4.8, 0.03, 0.03), DARK, 0, 1.98, 0)]) },
  net: { mat: 'cloth', label: 'Volleyball net', need: 0.95, gain: 0.08, foot: 0.4, tints: [0xffffff], geo: () => build([...[-2.6, 2.6].map(x => part(cyl(0.06, 0.07, 2.3, 6), 0xff4438, x, 1.15, 0)), ...Array.from({ length: 5 }, (_, i) => part(box(5.2, 0.035, 0.03), 0xfdf8ee, 0, 1.3 + i * 0.22, 0)), ...Array.from({ length: 17 }, (_, i) => part(box(0.03, 0.92, 0.03), 0xfdf8ee, (i - 8) * 0.31, 1.74, 0))]) },
  volley: { label: 'Match ball', need: 0.35, gain: 0.008, foot: 0.16, tints: [0xffffff], geo: () => build([part(sph(0.17, 10, 8), i => [0xffffff, 0xffc21f, 0x149fd8][Math.floor(i / 7) % 3])]) },
  arch: { mat: 'leaves', label: 'Wedding arch', need: 1.1, gain: 0.12, foot: 0.7, tints: [0xffffff], geo: () => build([part(new THREE.TorusGeometry(1.25, 0.07, 6, 18, Math.PI), 0xfdf8ee, 0, 1.4, 0), ...[-1.25, 1.25].map(x => part(cyl(0.07, 0.07, 1.4, 6), 0xfdf8ee, x, 0.7, 0)), ...Array.from({ length: 15 }, (_, i) => { const a = i / 14 * Math.PI; return part(new THREE.IcosahedronGeometry(0.2, 0), [0xf0509b, 0xffa6c9, 0x47bd63][i % 3], Math.cos(a) * 1.25, 1.4 + Math.sin(a) * 1.25, 0.05, i, i); })]) },
  cake: { label: 'Untouched wedding cake', need: 0.8, gain: 0.04, foot: 0.4, tints: [0xffffff], geo: () => build([part(cyl(0.4, 0.4, 0.7, 10), 0xfdf8ee, 0, 0.35, 0), part(cyl(0.34, 0.34, 0.2, 12), 0xffd9e6, 0, 0.8, 0), part(cyl(0.24, 0.24, 0.2, 12), 0xfff6f0, 0, 1, 0), part(cyl(0.14, 0.14, 0.2, 12), 0xffd9e6, 0, 1.2, 0), part(sph(0.07), 0xff4438, 0, 1.35, 0)]) },
  mat: { mat: 'cloth', label: 'Yoga mat', need: 0.6, gain: 0.012, foot: 0.5, flat: true, tints: [0x7d5cf0, 0x18ae86, 0xf0509b], geo: () => build([part(box(0.7, 0.04, 1.7), W, 0, 0.02, 0)]) },
  tent: { mat: 'cloth', label: 'Beach clinic', need: 1.7, gain: 0.35, foot: 1.7, open: true, tints: [0xffffff], geo: () => build([...[-1, 1].flatMap(a => [-1, 1].map(b => part(cyl(0.05, 0.05, 2.4, 6), 0xfdf8ee, a * 1.9, 1.2, b * 1.5))), part(cone(3, 1.1, 4), 0xfdf8ee, 0, 2.95, 0, 0, Math.PI / 4, 0, 1, 1, 0.8), part(box(3.9, 0.35, 0.05), 0x18ae86, 0, 2.3, 1.55), part(box(0.6, 0.14, 0.07), 0xfdf8ee, 0, 2.3, 1.58), part(box(0.14, 0.32, 0.07), 0xfdf8ee, 0, 2.3, 1.58)]) },
  desk: { mat: 'timber', label: 'Reception desk', need: 0.95, gain: 0.05, foot: 0.7, tints: [0xffffff], geo: () => build([part(box(1.5, 0.75, 0.55), 0x8ad4c4, 0, 0.38, 0), part(box(1.6, 0.06, 0.65), 0xfdf8ee, 0, 0.78, 0), part(box(0.35, 0.28, 0.05), DARK, -0.4, 0.96, 0, -0.2), part(box(0.3, 0.12, 0.2), 0xffc21f, 0.35, 0.86, 0)]) },
  loo: { mat: 'plastic', label: 'Occupied toilet', need: 1.4, gain: 0.2, foot: 0.65, tints: [0x2d8cff], geo: () => build([part(box(1.15, 2.2, 1.15), W, 0, 1.1, 0), part(box(1.25, 0.14, 1.25), 0xfdf8ee, 0, 2.27, 0), part(box(0.85, 1.85, 0.05), 0x7fc0ff, 0, 1, 0.58), part(box(0.2, 0.09, 0.06), 0xff4438, 0.25, 1.05, 0.61), part(box(0.42, 0.24, 0.06), 0xfdf8ee, 0, 1.6, 0.61)]) },
  bbq: { label: 'Unattended barbecue', need: 0.85, gain: 0.05, foot: 0.45, hot: true, tints: [0xffffff], geo: () => build([part(cyl(0.42, 0.26, 0.32, 12), 0xd6352c, 0, 0.82, 0), part(cyl(0.4, 0.4, 0.03, 12), 0x3a2a28, 0, 0.99, 0), ...[0, 2.1, 4.2].map(a => part(cyl(0.03, 0.03, 0.8, 5), 0x3a2a28, Math.cos(a) * 0.25, 0.36, Math.sin(a) * 0.25, Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3)), ...[-0.15, 0, 0.15].map(x => part(cyl(0.045, 0.045, 0.34, 6), 0xb5502f, x, 1.03, 0, 1.57))]) },
  stall: { mat: 'powder', label: 'Fireworks stall', need: 1.3, gain: 0.25, foot: 1, boom: true, tints: [0xffffff], geo: () => build([part(box(2, 0.9, 0.8), 0x7d5cf0, 0, 0.45, 0), part(box(2.2, 0.12, 1.3), 0xffc21f, 0, 2.3, 0), part(box(1.9, 0.45, 0.06), 0xff4438, 0, 2.0, 0.6), ...[-0.95, 0.95].map(x => part(cyl(0.04, 0.04, 2.3, 5), 0xfdf8ee, x, 1.15, 0.5)), ...Array.from({ length: 7 }, (_, i) => part(cyl(0.07, 0.07, 0.42, 6), [0xff4438, 0x149fd8, 0xffc21f][i % 3], (i - 3) * 0.26, 1.1, 0)), ...Array.from({ length: 7 }, (_, i) => part(cone(0.1, 0.18, 6), 0xfdf8ee, (i - 3) * 0.26, 1.4, 0))]) },
  bed: { mat: 'timber', label: 'Somebody’s bed', need: 1.15, gain: 0.08, foot: 0.9, tints: [0x9be8d8, 0xffa6c9], geo: () => build([part(box(1.2, 0.35, 2.1), 0x9a6238, 0, 0.2, 0), part(box(1.15, 0.18, 2), 0xfdf8ee, 0, 0.45, 0), part(box(1.2, 0.2, 1.3), W, 0, 0.47, 0.36), part(box(0.7, 0.14, 0.4), 0xfdf8ee, 0, 0.6, -0.75), part(box(1.25, 0.9, 0.1), 0x9a6238, 0, 0.45, -1.05)]) },
  tub: { label: 'Bath, in use', need: 1.15, gain: 0.08, foot: 0.8, tints: [0xffffff], geo: () => build([part(cyl(0.6, 0.48, 0.62, 12), W, 0, 0.36, 0, 0, 0, 0, 1, 1, 1.6), part(cyl(0.52, 0.52, 0.05, 12), 0x8fdcf0, 0, 0.66, 0, 0, 0, 0, 1, 1, 1.6), ...[0, 1, 2, 3].map(i => part(sph(0.17, 7, 5), 0xffffff, Math.cos(i * 1.7) * 0.3, 0.7, Math.sin(i * 1.7) * 0.5))]) },
  sofa: { mat: 'cloth', label: 'Sofa', need: 1.15, gain: 0.08, foot: 0.9, tints: [0xff7a45, 0x7d5cf0], geo: () => build([part(box(1.9, 0.4, 0.8), W, 0, 0.3, 0), part(box(1.9, 0.7, 0.22), W, 0, 0.6, -0.36), ...[-0.95, 0.95].map(x => part(box(0.2, 0.62, 0.85), W, x, 0.36, 0))]) },
  fridge: { label: 'Fridge, still humming', need: 1.15, gain: 0.08, foot: 0.45, tints: [0xffe9b8, 0xffffff], geo: () => build([part(box(0.75, 1.75, 0.7), W, 0, 0.88, 0), part(box(0.77, 0.03, 0.72), DARK, 0, 1.15, 0), part(box(0.05, 0.4, 0.06), DARK, 0.28, 0.85, 0.37), part(box(0.16, 0.12, 0.03), 0xff4438, -0.1, 1.4, 0.36)]) },
  // ---- At sea
  ring: { label: 'Rubber ring', need: 0.5, gain: 0.02, foot: 0.4, sea: true, tints: [0xff4438, 0xffc21f, 0xf0509b], geo: () => build([part(new THREE.TorusGeometry(0.42, 0.15, 8, 16), i => (Math.floor(i / 32) % 2 ? 0xffffff : 0xfff6e2), 0, 0.15, 0, 1.57), part(new THREE.TorusGeometry(0.42, 0.152, 8, 5, 0.9), W, 0, 0.15, 0, 1.57)]) },
  duck: { label: 'Large duck', need: 1.1, gain: 0.12, foot: 0.8, sea: true, tints: [0xffd21f, 0xff9ac4], geo: () => build([part(sph(0.85, 12, 8), W, 0, 0.5, 0, 0, 0, 0, 1, 0.62, 1.25), part(sph(0.46, 10, 8), W, 0, 1.35, 0.62), part(cone(0.2, 0.42, 8), 0xff7f2a, 0, 1.28, 1.16, 1.57, 0, 0, 1.4, 1, 0.6), ...[-1, 1].map(s => part(sph(0.07, 6, 5), DARK, s * 0.27, 1.5, 0.95)), part(cone(0.35, 0.6, 6), W, 0, 0.85, -1.05, -0.8)]) },
  pedalo: { label: 'Pedal boat', need: 1.6, gain: 0.35, foot: 1.3, sea: true, tints: [0xff5a4e, 0x149fd8], geo: () => build([...[-0.65, 0.65].map(x => part(cyl(0.3, 0.3, 2.7, 9), 0xfdf8ee, x, 0.2, 0, 1.57)), part(box(1.7, 0.16, 2), W, 0, 0.5, 0), ...[-0.4, 0.4].map(x => part(box(0.6, 0.6, 0.14), W, x, 0.85, -0.5, -0.2)), ...[-0.8, 0.8].map(x => part(cyl(0.04, 0.04, 1.5, 5), 0xfdf8ee, x, 1.2, -0.8)), part(box(1.9, 0.08, 1.4), 0xffc21f, 0, 1.95, -0.4)]) },
  fin: { label: 'Shark (Gary)', need: 0.95, gain: 0.05, foot: 0.5, sea: true, swims: true, tints: [0x5d7488], geo: () => build([part(cone(0.5, 1.1, 4), W, 0, 0.45, 0, -0.35, 0, 0, 0.22, 1, 1)]) },
};

export const surfOf = T => SURF[T.mat] || 0;
