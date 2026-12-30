// Low-poly props. Each is one merged, vertex-coloured geometry centred on its own middle,
// so thousands of objects draw in a couple of dozen calls.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const cyl = (a, b, h, n = 8) => new THREE.CylinderGeometry(a, b, h, n);
const sph = (r, w = 8, h = 6) => new THREE.SphereGeometry(r, w, h);
const cone = (r, h, n = 8) => new THREE.ConeGeometry(r, h, n);

export function part(g, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  if (g.index) g = g.toNonIndexed();
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)));
  const n = g.attributes.position.count, a = new Float32Array(n * 3), c = new THREE.Color();
  for (let i = 0; i < n; i += 3) {
    c.set(typeof color === 'function' ? color(i / 3) : color);
    for (let j = 0; j < 3; j++) c.toArray(a, (i + j) * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv');
  g.computeVertexNormals();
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
  chair: { label: 'Deck chair', need: 0.7, gain: 0.035, foot: 0.45, tints: [0xff4f6d, 0x2d8cff, 0xffb52e, 0x35c46a],
    geo: () => build([part(box(0.62, 0.05, 0.7), W, 0, 0.36, 0.1), part(box(0.62, 0.05, 0.9), W, 0, 0.72, -0.5, 1.1), ...[-1, 1].flatMap(s => [part(box(0.06, 0.06, 0.95), 0xfdf8ee, s * 0.34, 0.36, 0), part(box(0.05, 0.4, 0.05), 0xfdf8ee, s * 0.32, 0.18, 0.38), part(box(0.05, 0.4, 0.05), 0xfdf8ee, s * 0.32, 0.18, -0.3), part(box(0.05, 0.05, 0.95), 0xfdf8ee, s * 0.34, 0.74, -0.52, 1.1)])]) },
  towel: { label: 'Reserved towel', need: 0.6, gain: 0.018, foot: 0.6, flat: true, tints: [0xff7a90, 0x38c3d6, 0xffcf4a, 0x9d7bf0],
    geo: () => build(Array.from({ length: 6 }, (_, i) => part(box(0.9, 0.04, 0.32), i % 2 ? W : 0xfff6e2, 0, 0.02, (i - 2.5) * 0.32))) },
  umbrella: { label: 'Beach umbrella', need: 0.85, gain: 0.055, foot: 0.25, tints: [0xff4438, 0x149fd8, 0xffab1f, 0xf0509b, 0x18ae86],
    geo: () => build([part(cyl(0.035, 0.035, 2.3, 6), 0xfdf8ee, 0, 1.15, 0), part(new THREE.ConeGeometry(1.35, 0.6, 12, 1, true), wedge(W, 0xfff6e2), 0, 2.2, 0), part(sph(0.07, 6, 5), 0xfdf8ee, 0, 2.54, 0)]) },
  board: { label: 'Surfboard', need: 0.9, gain: 0.055, foot: 0.3, tints: [0x20c0b4, 0xffb52e, 0xff5f7e],
    geo: () => build([part(sph(1, 12, 8), W, 0, 1, 0, 0, 0, 0, 0.3, 1.1, 0.06), part(sph(1, 10, 8), 0xfff6e2, 0, 1, 0.008, 0, 0, 0, 0.09, 1.05, 0.06)]) },
  cart: { label: 'Ice cream cart', need: 1.6, gain: 0.45, foot: 1, tints: [0xffa6c9, 0x9be8d8],
    geo: () => build([part(box(1.7, 0.9, 0.9), W, 0, 0.85, 0), part(box(1.8, 0.1, 1), 0xfff6e2, 0, 1.35, 0), ...[-1, 1].flatMap(s => [part(cyl(0.35, 0.35, 0.1, 12), DARK, s * 0.5, 0.35, 0.48, 1.57), part(cyl(0.03, 0.03, 1.3, 5), 0xfdf8ee, s * 0.8, 2, 0)]),
      ...Array.from({ length: 6 }, (_, i) => part(box(0.34, 0.1, 1.3), i % 2 ? W : 0xfff6e2, (i - 2.5) * 0.34, 2.65, 0)), part(cone(0.25, 0.6, 8), 0xd9953f, 0, 3, 0, 3.14), part(sph(0.3, 8, 6), W, 0, 3.4, 0)]) },
  boat: { label: 'Rowing boat', need: 1.8, gain: 0.5, foot: 1.3, tints: [0xff5a4e, 0x2d8cff, 0xfff0dc],
    geo: () => build([part(new THREE.CylinderGeometry(0.75, 0.75, 3, 10, 1, false, 0, Math.PI), W, 0, 0.75, 0, 1.57, 1.57, 0), part(box(2.7, 0.06, 1.2), 0x8a5a38, 0, 0.72, 0), ...[-0.7, 0.1, 0.9].map(x => part(box(0.3, 0.08, 1.45), WOOD, x, 0.82, 0))]) },
  palm: { label: 'Palm tree', need: 2, gain: 0.7, foot: 0.4, tints: [0xffffff, 0xe6ffd0],
    geo: () => build([...Array.from({ length: 7 }, (_, i) => part(cyl(0.16, 0.23, 0.85, 7), i % 2 ? 0xa8713f : 0x946035, Math.pow(i / 6, 2) * 0.9, 0.4 + i * 0.78, 0, 0, 0, -i * 0.045)),
      ...blades(8, (i, a) => { const g = new THREE.BoxGeometry(0.55, 0.05, 2.5, 1, 1, 4), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const z = p.getZ(k) + 1.25; p.setX(k, p.getX(k) * (1.1 - z / 2.5)); p.setY(k, p.getY(k) + 0.45 * z - 0.32 * z * z); p.setZ(k, z); } return part(g, i % 2 ? 0x2fa35c : 0x47bd63, 0.95, 5.5, 0, 0, a, 0); }),
      ...[0, 2, 4].map(a => part(sph(0.17, 6, 5), 0x5b3620, 0.95 + Math.cos(a) * 0.25, 5.25, Math.sin(a) * 0.25))]) },
  roof: { label: 'An entire roof', need: 1.6, gain: 0.5, foot: 1.6, tints: [0xffffff],
    geo: () => build([part(cone(3.4, 1.7, 4), 0xe0a94e, 0, 0.85, 0, 0, Math.PI / 4, 0), part(cone(2.1, 1.25, 4), 0xf0c066, 0, 1.45, 0, 0, Math.PI / 4, 0)]) },
  fence: { label: 'Useless barrier', need: 2.7, gain: 0.3, foot: 1.6, tints: [0xffffff],
    geo: () => build([...[-1.9, 0, 1.9].map(x => part(cyl(0.12, 0.12, 1.9, 6), 0xfdf8ee, x, 0.95, 0)), ...[0.6, 1.4].flatMap(y => Array.from({ length: 8 }, (_, i) => part(box(0.5, 0.4, 0.1), i % 2 ? 0xff4438 : 0xfdf8ee, (i - 3.5) * 0.5, y, 0.1)))]) },
  tower: { label: 'THE LIFEGUARD TOWER', need: 2.8, gain: 3, foot: 2, tints: [0xffffff],
    geo: () => build([...[-1, 1].flatMap(a => [-1, 1].map(b => part(cyl(0.14, 0.18, 3.4, 6), 0xfdf8ee, a * 1.6, 1.7, b * 1.3, b * -0.05, 0, a * 0.05))), part(box(4.2, 0.2, 3.6), WOOD, 0, 3.4, 0), part(box(3, 2, 2.2), 0xff4438, 0, 4.5, -0.3), part(box(2, 0.9, 0.05), 0x7fd8ee, 0, 4.7, 0.83), part(box(3.9, 0.22, 3.5), 0xfdf8ee, 0, 5.6, 0, 0.1),
      part(box(1.5, 0.5, 0.06), 0xfdf8ee, 0, 3.75, 0.84), part(box(0.1, 0.4, 0.08), 0xff4438, 0, 3.75, 0.87), part(box(0.4, 0.1, 0.08), 0xff4438, 0, 3.75, 0.87), part(box(3, 0.1, 0.1), 0xff4438, 0, 1.9, 1.5, 0, 0, 0.7), part(box(3, 0.1, 0.1), 0xff4438, 0, 1.9, 1.5, 0, 0, -0.7), part(cyl(0.04, 0.04, 2, 5), DARK, 1.4, 6.6, 0), part(box(1, 0.55, 0.03), 0xffc21f, 1.9, 7.2, 0)]) },
};

// People are assembled from instanced pieces so their limbs can flail. Origin is the body centre (0.85 m up).
export const PERSON = { h: 1.7, need: 1.05, gain: 0.13, foot: 0.32,
  labels: ['Sunburnt man', 'Local surfer', 'Off-duty accountant', 'Man called Keith', 'Yoga instructor', 'Tourist', 'Retired wrestler', 'Influencer', 'Best man', 'Volleyball captain', 'Someone’s boss', 'Metal detector guy'],
  skins: [0xffc9a3, 0xf0a878, 0xc47d4e, 0x8d5534, 0x5f3a26, 0xff8b73], suits: [0xff4438, 0x149fd8, 0xffc21f, 0xf0509b, 0x18ae86, 0x7d5cf0],
  skin: () => build([part(box(0.4, 0.52, 0.24), W, 0, 0.2, 0), part(sph(0.2, 10, 8), W, 0, 0.66, 0),
    part(sph(0.035, 6, 5), DARK, -0.075, 0.7, 0.175), part(sph(0.035, 6, 5), DARK, 0.075, 0.7, 0.175), part(sph(0.05, 7, 5), 0x7a1f28, 0, 0.58, 0.17, 0, 0, 0, 1, 1.25, 0.6), part(sph(0.21, 10, 6), DARK, 0, 0.73, -0.035, 0, 0, 0, 1, 0.8, 1)], false),
  suit: () => build([part(box(0.44, 0.26, 0.28), W, 0, -0.06, 0), part(cyl(0.3, 0.3, 0.03, 12), W, 0, 0.8, 0), part(cyl(0.17, 0.21, 0.14, 10), W, 0, 0.87, 0)], false),
  arm: () => build([part(box(0.11, 0.56, 0.12), W, 0, -0.26, 0), part(sph(0.085, 6, 5), W, 0, -0.56, 0)], false),
  leg: () => build([part(box(0.15, 0.7, 0.16), W, 0, -0.34, 0), part(box(0.16, 0.09, 0.28), W, 0, -0.7, 0.05)], false),
  joints: [[-0.27, 0.42], [0.27, 0.42], [-0.11, -0.11], [0.11, -0.11]] };
