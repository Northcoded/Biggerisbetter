// Low-poly props. Each is one merged, vertex-coloured geometry centred on its own middle,
// so thousands of objects draw in a couple of dozen calls.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { scan, hero, toy } from './models.js';

export const box = (x, y, z) => { const m = Math.min(x, y, z); return m < 0.045 ? new THREE.BoxGeometry(x, y, z) : new RoundedBoxGeometry(x, y, z, 1, Math.min(0.045, m * 0.3)); };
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
  if (parts.some(p => p.attributes.uv)) parts = parts.map(p => { if (p.index) p = p.toNonIndexed(); if (!p.attributes.uv) p.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(p.attributes.position.count * 2), 2)); return p; });
  const g = parts.length > 1 ? mergeGeometries(parts) : parts[0]; g.computeBoundingBox();
  if (centre) { const c = g.boundingBox.getCenter(new THREE.Vector3()); g.translate(-c.x, -c.y, -c.z); g.computeBoundingBox(); g.userData.centre = new THREE.Vector3(c.x, -g.boundingBox.min.y, c.z); }
  return g;
}
const W = 0xffffff, WOOD = 0xb5794a, DARK = 0x3a2a28;
// A surface from a formula: f(u, v, target) over a grid, smooth, optionally tinted by (u, v).
const sheet = (nu, nv, f, color) => { const P = [], C = [], I = [], v = new THREE.Vector3(), c = new THREE.Color(); for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { f(i / nu, j / nv, v); P.push(v.x, v.y, v.z); c.set(color ? color(i / nu, j / nv, c) : W).toArray(C, C.length); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i; I.push(a, a + nu + 1, a + 1, a + 1, a + nu + 1, a + nu + 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); const n = g.toNonIndexed(); n.setAttribute('surf', new THREE.BufferAttribute(new Float32Array(n.attributes.position.count).fill(DEF), 1)); return n; };
const TAU = Math.PI * 2, shade = (c, k) => new THREE.Color(c).multiplyScalar(k);
const wedge = (a, b) => i => (Math.floor(i / 1) % 2 ? a : b);
const blades = (n, f) => Array.from({ length: n }, (_, i) => f(i, i / n * Math.PI * 2));

// need = ball radius (m) before it sticks. gain = how much it adds. foot = collision radius.
// White parts take the per-object tint.
export const PROPS = {
  shell: { label: 'Seashell', need: 0, gain: 0.0022, foot: 0.1, tints: [0xffb3a7, 0xfff0dc, 0xf7a1c4, 0xc9a2e8],
    geo: () => build([sheet(26, 7, (u, v, o) => { const a = (u - 0.5) * 2.5, R = 0.15 * (0.12 + 0.88 * v) * (1 - 0.12 * Math.abs(u - 0.5) * 2), rib = Math.abs(Math.sin(u * Math.PI * 9)); o.set(Math.sin(a) * R, 0.055 * Math.sin(v * Math.PI * 0.82) * (0.75 + 0.3 * rib) + 0.004, Math.cos(a) * R - 0.06); }, (u, v) => shade(0xffffff, 0.5 + 0.35 * v + 0.2 * Math.abs(Math.sin(u * Math.PI * 9)) * (0.6 + 0.4 * Math.sin(v * 22))))]) },
  star: { label: 'Starfish', need: 0, gain: 0.0022, foot: 0.12, tints: [0xff7a45, 0xff4f6d, 0xffb52e],
    geo: () => build([sheet(50, 5, (u, v, o) => { const a = u * TAU, c = Math.pow(0.5 + 0.5 * Math.cos(a * 5), 1.6), R = (0.055 + 0.135 * c) * v; o.set(Math.sin(a) * R, 0.045 * (1 - v * v) * (0.45 + 0.55 * (1 - v)) + 0.022 * (1 - v ** 4), Math.cos(a) * R); }, (u, v) => shade(0xffffff, 0.62 + 0.38 * Math.abs(Math.sin(v * 16 + Math.cos(u * TAU * 5) * 2))))]) },
  flop: { label: 'Lonely flip-flop', need: 0.33, gain: 0.006, foot: 0.15, tints: [0x20b8b0, 0xff4f8b, 0xffc21f], geo: () => build([toy('flop')]) },
  cone: { label: 'Dropped ice cream', need: 0.35, gain: 0.007, foot: 0.13, tints: [0xffa6c9, 0xfff3d0, 0x9be8c8], geo: () => build([toy('cone')]) },
  bucket: { label: 'Sand bucket', need: 0.38, gain: 0.008, foot: 0.17, tints: [0xff4438, 0x2d8cff, 0xffc21f], geo: () => build([toy('bucket')]) },
  crab: { label: 'Furious crab', need: 0.42, gain: 0.011, foot: 0.22, mover: 'crab', tints: [0xffffff, 0xffe2d2],
    geo: () => build([scan('crab', 0.52, 0, -Math.PI / 2)]) },
  dog: { label: 'A very good boy', need: 0.62, gain: 0.02, foot: 0.26, actor: true, tints: [0xffffff] },
  cooler: { label: 'Cooler', need: 0.55, gain: 0.02, foot: 0.32, tints: [0x2d8cff, 0xff4438, 0x20b8b0], geo: () => build([toy('cooler')]) },
  ducky: { mat: 'plastic', label: 'Rubber duck', need: 0.2, gain: 0.005, foot: 0.2, tints: [0xffffff], geo: () => build([toy('s_duck')]) },
  gull: { label: 'Chip thief', need: 0.5, gain: 0.018, foot: 0.24, mover: 'gull', tints: [0xffffff],
    geo: () => build([scan('gull', 0.62, 0, -Math.PI / 2)]) },
  castle: { label: 'Someone’s sandcastle', need: 0.62, gain: 0.028, foot: 0.5, tints: [0xffffff], geo: () => build([toy('castle')]) },
  chair: { mat: 'timber', label: 'Deck chair', need: 0.7, gain: 0.035, foot: 0.45, tints: [0xff4f6d, 0x2d8cff, 0xffb52e, 0x35c46a], geo: () => build([toy('chair')]) },
  towel: { mat: 'cloth', label: 'Reserved towel', need: 0.6, gain: 0.018, foot: 0.6, flat: true, tints: [0xff7a90, 0x38c3d6, 0xffcf4a, 0x9d7bf0],
    geo: () => build(Array.from({ length: 9 }, (_, i) => { if (i % 2) setSurf(7); const g = part(new THREE.BoxGeometry(0.95, 0.035, 1.75 / 9), W, 0, 0.018, (i - 4) * 1.75 / 9); setSurf(2); return g; })) },
  umbrella: { mat: 'cloth', label: 'Beach umbrella', need: 0.85, gain: 0.055, foot: 0.25, tints: [0xff4438, 0x149fd8, 0xffab1f, 0xf0509b, 0x18ae86], geo: () => build([toy('umbrella')]) },
  board: { mat: 'plastic', label: 'Surfboard', need: 0.9, gain: 0.055, foot: 0.3, tints: [0x20c0b4, 0xffb52e, 0xff5f7e], geo: () => build([toy('board')]) },
  cart: { mat: 'timber', label: 'Ice cream cart', need: 1.6, gain: 0.45, foot: 1, tints: [0xffffff], geo: () => build([toy('cart')]) },
  boat: { mat: 'timber', label: 'Rowing boat', need: 1.8, gain: 0.5, foot: 1.3, tints: [0xff5a4e, 0x2d8cff, 0xfff0dc], geo: () => build([toy('boat')]) },
  palm: { label: 'Palm tree', need: 2, gain: 0.7, foot: 0.4, tints: [0xffffff, 0xe6ffd0], geo: () => build([toy('palm')]) },
  roof: { mat: 'timber', label: 'An entire roof', need: 1.6, gain: 0.5, foot: 1.6, tints: [0xffffff], geo: () => build([hero('hut_roof', 5.7)]) },
  fence: { mat: 'timber', label: 'Useless barrier', need: 2.9, gain: 0.3, foot: 1.6, tints: [0xffffff], geo: () => build([toy('fence')]) },
  tower: { label: 'THE LIFEGUARD TOWER', need: 3.1, gain: 3, foot: 2, tints: [0xffffff], geo: () => build([toy('tower')]) },
  // ---- Little scenes
  shard: { mat: 'timber', label: 'Bit of roof', need: 1.2, gain: 0.06, foot: 0.7, tints: [0xf0705a, 0xfff1dc, 0xf0705a, 0x4d9fd6], geo: () => { const g = new THREE.BoxGeometry(1.5, 0.07, 1.3, 20, 1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + 0.1 + Math.sin((p.getX(i) + 0.75) / 1.5 * Math.PI * 8) * 0.055); g.computeVertexNormals(); return build([part(g, W)]); } },
  plank: { mat: 'timber', label: 'Plank', need: 0.9, gain: 0.02, foot: 0.5, tints: [0xb5794a, 0x9a6238, 0xfdf8ee, 0xff5a4e], geo: () => build([part(box(1.7, 0.08, 0.2), W)]) },
  line: { label: 'Washing line', need: 1, gain: 0.05, foot: 0.3, tints: [0xffffff], geo: () => build([...[-2.4, 2.4].map(x => part(cyl(0.05, 0.06, 2.1, 6), 0xfdf8ee, x, 1.05, 0)), part(box(4.8, 0.03, 0.03), DARK, 0, 1.98, 0)]) },
  net: { mat: 'cloth', label: 'Volleyball net', need: 0.95, gain: 0.08, foot: 0.4, tints: [0xffffff], geo: () => build([...[-2.6, 2.6].map(x => part(cyl(0.06, 0.07, 2.3, 6), 0xff4438, x, 1.15, 0)), ...Array.from({ length: 5 }, (_, i) => part(box(5.2, 0.035, 0.03), 0xfdf8ee, 0, 1.3 + i * 0.22, 0)), ...Array.from({ length: 17 }, (_, i) => part(box(0.03, 0.92, 0.03), 0xfdf8ee, (i - 8) * 0.31, 1.74, 0))]) },
  volley: { label: 'Match ball', need: 0.35, gain: 0.008, foot: 0.16, tints: [0xffffff], geo: () => build([part(sph(0.17, 10, 8), i => [0xffffff, 0xffc21f, 0x149fd8][Math.floor(i / 7) % 3])]) },
  arch: { label: 'Wedding arch', need: 1.1, gain: 0.12, foot: 0.7, tints: [0xffffff], geo: () => build([toy('arch')]) },
  cake: { label: 'Untouched wedding cake', need: 0.8, gain: 0.04, foot: 0.4, tints: [0xffffff], geo: () => build([toy('cake')]) },
  mat: { mat: 'cloth', label: 'Yoga mat', need: 0.6, gain: 0.012, foot: 0.5, flat: true, tints: [0x7d5cf0, 0x18ae86, 0xf0509b], geo: () => build([part(box(0.7, 0.04, 1.7), W, 0, 0.02, 0)]) },
  tent: { mat: 'cloth', label: 'Beach clinic', need: 1.7, gain: 0.35, foot: 1.7, open: true, tints: [0xffffff], geo: () => build([toy('tent')]) },
  desk: { mat: 'timber', label: 'Reception desk', need: 0.95, gain: 0.05, foot: 0.7, tints: [0xffffff], geo: () => build([toy('desk')]) },
  loo: { mat: 'plastic', label: 'Occupied toilet', need: 1.4, gain: 0.2, foot: 0.65, tints: [0x3f8fd2], geo: () => build([toy('loo')]) },
  bbq: { label: 'Unattended barbecue', need: 0.85, gain: 0.05, foot: 0.45, hot: true, tints: [0xffffff], geo: () => build([toy('bbq')]) },
  stall: { mat: 'powder', label: 'Fireworks stall', need: 1.3, gain: 0.25, foot: 1, boom: true, tints: [0xffffff], geo: () => build([hero('hut_front', 3), ...Array.from({ length: 6 }, (_, i) => part(cyl(0.09, 0.09, 0.42, 8), [0xe8382c, 0x1b9bd0, 0xffc21f][i % 3], (i - 2.5) * 0.3, 1.12, 0.1)), ...Array.from({ length: 6 }, (_, i) => part(cone(0.13, 0.2, 10), 0xfff6e2, (i - 2.5) * 0.3, 1.43, 0.1))]) },
  bed: { mat: 'timber', label: 'Somebody’s bed', need: 1.15, gain: 0.08, foot: 0.9, tints: [0xffffff], geo: () => build([toy('bed')]) },
  tub: { label: 'Bath, in use', need: 1.15, gain: 0.08, foot: 0.8, tints: [0xffffff], geo: () => build([toy('tub')]) },
  sofa: { mat: 'cloth', label: 'Sofa', need: 1.15, gain: 0.08, foot: 0.9, tints: [0xffffff], geo: () => build([toy('sofa')]) },
  fridge: { label: 'Fridge, still humming', need: 1.15, gain: 0.08, foot: 0.45, tints: [0xffe9b8, 0xffffff], geo: () => build([toy('fridge')]) },
  // ---- At sea
  ring: { label: 'Rubber ring', need: 0.5, gain: 0.02, foot: 0.4, sea: true, tints: [0xffffff], geo: () => build([toy('ring')]) },
  duck: { label: 'Large duck', need: 1.1, gain: 0.12, foot: 0.8, sea: true, tints: [0xffffff], geo: () => build([toy('duck')]) },
  pedalo: { label: 'Pedal boat', need: 1.6, gain: 0.35, foot: 1.3, sea: true, tints: [0xff5a4e, 0x149fd8], geo: () => build([toy('pedalo')]) },
  fin: { label: 'Shark (Gary)', need: 0.95, gain: 0.05, foot: 0.5, sea: true, swims: true, tints: [0x5d7488], geo: () => build([toy('fin')]) },
  // ---- Things people brought with them
  conch: { label: 'Fancy seashell', need: 0, gain: 0.003, foot: 0.12, tints: [0xffffff], geo: () => build([toy('conch')]) },
  banana: { label: 'Bananas', need: 0.32, gain: 0.006, foot: 0.18, tints: [0xffffff], geo: () => build([toy('banana')]) },
  croissant: { label: 'Beach croissant', need: 0.31, gain: 0.005, foot: 0.12, tints: [0xffffff], geo: () => build([toy('croissant')]) },
  bun: { label: 'Lost burger bun', need: 0.33, gain: 0.005, foot: 0.15, tints: [0xffffff], geo: () => build([toy('bun')]) },
  footy: { label: 'Football', need: 0.4, gain: 0.008, foot: 0.16, tints: [0xffffff], geo: () => build([toy('footy')]) },
  hat: { mat: 'cloth', label: 'Fishing hat', need: 0.35, gain: 0.006, foot: 0.18, tints: [0xffffff], geo: () => build([toy('hatf')]) },
  boots: { label: 'Rubber boots', need: 0.5, gain: 0.014, foot: 0.32, tints: [0xffffff], geo: () => build([toy('boots', 1.25)]) },
  gnome: { label: 'Garden gnome, lost', need: 0.55, gain: 0.018, foot: 0.2, tints: [0xffffff], geo: () => build([toy('gnome')]) },
  boombox: { mat: 'plastic', label: 'Boombox', need: 0.55, gain: 0.02, foot: 0.32, tints: [0xffffff], geo: () => build([toy('boombox')]) },
  megaphone: { label: 'Megaphone', need: 0.48, gain: 0.012, foot: 0.22, tints: [0xffffff], geo: () => build([toy('megaphone')]) },
  suitcase: { label: 'Someone’s luggage', need: 0.68, gain: 0.03, foot: 0.5, tints: [0xffffff], geo: () => build([toy('suitcase', 1.08)]) },
  crate: { mat: 'plastic', label: 'Plastic crate', need: 0.5, gain: 0.014, foot: 0.28, tints: [0xffffff], geo: () => build([toy('crate')]) },
  pail: { mat: 'timber', label: 'Wooden bucket', need: 0.5, gain: 0.014, foot: 0.22, tints: [0xffffff], geo: () => build([toy('pail')]) },
  jacket: { mat: 'cloth', label: 'Life jacket', need: 0.55, gain: 0.016, foot: 0.35, tints: [0xffffff], geo: () => build([toy('jacket', 1.2)]) },
  wet: { label: 'Wet floor sign (at the sea)', need: 0.58, gain: 0.018, foot: 0.24, tints: [0xffffff], geo: () => build([toy('wet')]) },
  trash: { mat: 'plastic', label: 'Bin bag', need: 0.6, gain: 0.02, foot: 0.3, tints: [0xffffff], geo: () => build([toy('trash')]) },
  detector: { label: 'Metal detector', need: 0.72, gain: 0.024, foot: 0.3, tints: [0xffffff], geo: () => build([toy('detector')]) },
  medbox: { label: 'First aid kit', need: 0.5, gain: 0.014, foot: 0.28, tints: [0xffffff], geo: () => build([toy('medbox')]) },
  tv: { label: 'The big telly', need: 0.75, gain: 0.03, foot: 0.4, tints: [0xffffff], geo: () => build([toy('tv')]) },
  uke: { mat: 'timber', label: 'Unwanted ukulele', need: 0.55, gain: 0.016, foot: 0.2, tints: [0xffffff], geo: () => build([toy('uke')]) },
  cat: { label: 'Concrete cat', need: 0.58, gain: 0.02, foot: 0.2, tints: [0xffffff], geo: () => build([toy('cat')]) },
  bust: { label: 'Somebody important', need: 0.85, gain: 0.04, foot: 0.3, tints: [0xffffff], geo: () => build([toy('bust')]) },
  chest: { mat: 'timber', label: 'Actual treasure', need: 0.95, gain: 0.06, foot: 0.45, tints: [0xffffff], geo: () => build([toy('chest')]) },
  mono: { label: 'Plastic chair', need: 0.7, gain: 0.032, foot: 0.34, tints: [0xffffff, 0x8fd6c4, 0xffc02e], geo: () => build([toy('mono')]) },
  chalk: { mat: 'timber', label: 'Waiting time: yes', need: 0.95, gain: 0.045, foot: 0.4, tints: [0xffffff], geo: () => build([toy('chalk')]) },
  wheelchair: { label: 'Runaway wheelchair', need: 1, gain: 0.05, foot: 0.45, tints: [0xffffff], geo: () => build([toy('wheelchair')]) },
  bench: { mat: 'timber', label: 'Park bench, no park', need: 1, gain: 0.06, foot: 0.6, tints: [0xffffff], geo: () => build([toy('bench')]) },
  picnic: { mat: 'timber', label: 'Picnic table', need: 1.3, gain: 0.16, foot: 1.05, tints: [0xffffff], geo: () => build([toy('picnic', 1.1)]) },
  phone: { label: 'Phone box, ringing', need: 1.35, gain: 0.16, foot: 0.6, tints: [0xffffff], geo: () => build([toy('phone')]) },
  barrel: { mat: 'timber', label: 'Barrel of something', need: 1.05, gain: 0.05, foot: 0.52, tints: [0xffffff], geo: () => build([toy('barrel')]) },
  firepit: { hot: true, label: 'Fire pit', need: 1.25, gain: 0.12, foot: 0.75, tints: [0xffffff], geo: () => build([toy('firepit')]) },
  horse: { label: 'Statue of a horse', need: 1.75, gain: 0.4, foot: 0.7, tints: [0xffffff], geo: () => build([toy('horse')]) },
  car: { label: 'Family car, overpacked', need: 2.1, gain: 0.9, foot: 1.5, tints: [0x4aa8b8, 0xffc02e, 0xf2705a], geo: () => build([toy('car')]) },
  buoy: { sea: true, label: 'Buoy', need: 1.3, gain: 0.2, foot: 0.6, tints: [0xffffff], geo: () => build([toy('buoy')]) },
};

export const surfOf = T => SURF[T.mat] || 0;