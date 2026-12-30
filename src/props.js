// Low-poly props. Each is one merged, vertex-coloured geometry centred on its own middle,
// so thousands of objects draw in a couple of dozen calls.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { scan, sculpt } from './models.js';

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
  if (centre) { const c = g.boundingBox.getCenter(new THREE.Vector3()); g.translate(-c.x, -c.y, -c.z); g.computeBoundingBox(); }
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
  flop: { label: 'Lonely flip-flop', need: 0.33, gain: 0.006, foot: 0.15, tints: [0x20b8b0, 0xff4f8b, 0xffc21f],
    geo: () => build([part(box(0.15, 0.05, 0.36), W), part(box(0.13, 0.03, 0.03), DARK, 0, 0.06, -0.06), part(box(0.03, 0.03, 0.13), DARK, 0, 0.05, -0.12)]) },
  cone: { label: 'Dropped ice cream', need: 0.35, gain: 0.007, foot: 0.13, tints: [0xffa6c9, 0xfff3d0, 0x9be8c8],
    geo: () => build([part(cone(0.1, 0.28, 7), 0xd9953f, 0, 0.4, 0), part(sph(0.13, 8, 6), W, 0, 0.14, 0, 0, 0, 0, 1, 0.8, 1), part(cyl(0.2, 0.22, 0.03), W, 0, 0.02, 0)]) },
  bucket: { label: 'Sand bucket', need: 0.38, gain: 0.008, foot: 0.17, tints: [0xff4438, 0x2d8cff, 0xffc21f],
    geo: () => build([part(new THREE.CylinderGeometry(0.18, 0.13, 0.28, 24, 1, true), W, 0, 0.14, 0), part(cyl(0.13, 0.13, 0.02, 20), W, 0, 0.01, 0), part(new THREE.TorusGeometry(0.182, 0.014, 8, 26), W, 0, 0.28, 0, 1.57), part(new THREE.SphereGeometry(0.17, 18, 8, 0, 6.3, 0, 1.5), 0xd9b483, 0, 0.24, 0, 0, 0, 0, 1, 0.45, 1), part(new THREE.TorusGeometry(0.18, 0.009, 6, 20, Math.PI), 0xf4efe4, 0, 0.28, 0, 0.9), part(cyl(0.013, 0.013, 0.3, 8), 0x2fae62, 0.06, 0.4, 0, 0, 0, -0.35), part(box(0.1, 0.13, 0.02), 0x2fae62, 0.0, 0.25, 0, 0, 0, -0.35), part(new THREE.TorusGeometry(0.035, 0.012, 6, 12), 0x2fae62, 0.12, 0.56, 0)]) },
  crab: { label: 'Furious crab', need: 0.42, gain: 0.011, foot: 0.22, mover: 'crab', tints: [0xff4a2e, 0xff6a3d],
    geo: () => build([sculpt('crab'), ...[-1, 1].flatMap(s => [part(sph(0.021), 0x1c1414, s * 0.066, 0.262, 0.14), part(new THREE.OctahedronGeometry(0.006), 0xffffff, s * 0.066 + 0.006, 0.271, 0.158)])]) },
  cooler: { label: 'Cooler', need: 0.55, gain: 0.02, foot: 0.32, tints: [0x2d8cff, 0xff4438, 0x20b8b0],
    geo: () => build([part(box(0.66, 0.34, 0.4), W, 0, 0.18, 0), ...[-0.22, 0, 0.22].map(x => part(box(0.15, 0.2, 0.03), W, x, 0.18, 0.2)), part(box(0.7, 0.05, 0.44), 0xf4efe4, 0, 0.365, 0), part(box(0.68, 0.09, 0.42), 0xf4efe4, 0, 0.42, 0), part(box(0.44, 0.02, 0.24), 0xe2dccd, 0, 0.47, 0), part(box(0.09, 0.09, 0.03), 0xc9ced2, 0, 0.36, 0.225), part(new THREE.TorusGeometry(0.3, 0.017, 8, 20, Math.PI), 0xe9e3d5, 0, 0.36, 0, 0.5, 0, 0, 1.18, 0.75, 1), ...[-1, 1].map(s => part(cyl(0.035, 0.035, 0.03, 12), 0xc9ced2, s * 0.355, 0.36, 0, 0, 0, 1.57))]) },
  gull: { label: 'Chip thief', need: 0.5, gain: 0.018, foot: 0.24, mover: 'crab', tints: [0xffffff],
    geo: () => build([sculpt('gull'), sculpt('gullwing', 0x8f9aa6, 2), part(new THREE.CapsuleGeometry(0.017, 0.075, 3, 8), 0xe8a02c, 0, 0.545, 0.29, 1.5), part(new THREE.CapsuleGeometry(0.012, 0.03, 2, 6), 0xc7472a, 0, 0.535, 0.315, 1.5), ...[-1, 1].flatMap(s => [part(sph(0.012), 0x181414, s * 0.053, 0.57, 0.215), part(cyl(0.009, 0.011, 0.24, 7), 0xe8a02c, s * 0.045, 0.12, 0.02), part(new THREE.ConeGeometry(0.045, 0.1, 3), 0xe8a02c, s * 0.045, 0.012, 0.055, 1.57, 0, 0, 1, 1, 0.2)])]) },
  castle: { label: 'Someone’s sandcastle', need: 0.62, gain: 0.028, foot: 0.5, tints: [0xffffff],
    geo: () => build([sculpt('castle', 0xd9b483, 4), part(cyl(0.008, 0.008, 0.42, 6), 0x8a5a38, 0, 1.04, 0), sheet(8, 3, (u, v, o) => o.set(0.01 + u * 0.24, 1.22 - v * 0.14 - u * 0.02, Math.sin(u * 5) * 0.025), () => 0xe2453a)]) },
  chair: { mat: 'timber', label: 'Deck chair', need: 0.7, gain: 0.035, foot: 0.45, tints: [0xff4f6d, 0x2d8cff, 0xffb52e, 0x35c46a],
    geo: () => build([part(box(0.62, 0.05, 0.7), W, 0, 0.36, 0.1), part(box(0.62, 0.05, 0.9), W, 0, 0.72, -0.5, 1.1), ...[-1, 1].flatMap(s => [part(box(0.06, 0.06, 0.95), 0xfdf8ee, s * 0.34, 0.36, 0), part(box(0.05, 0.4, 0.05), 0xfdf8ee, s * 0.32, 0.18, 0.38), part(box(0.05, 0.4, 0.05), 0xfdf8ee, s * 0.32, 0.18, -0.3), part(box(0.05, 0.05, 0.95), 0xfdf8ee, s * 0.34, 0.74, -0.52, 1.1)])]) },
  towel: { mat: 'cloth', label: 'Reserved towel', need: 0.6, gain: 0.018, foot: 0.6, flat: true, tints: [0xff7a90, 0x38c3d6, 0xffcf4a, 0x9d7bf0],
    geo: () => build(Array.from({ length: 6 }, (_, i) => part(box(0.9, 0.04, 0.32), i % 2 ? W : 0xfff6e2, 0, 0.02, (i - 2.5) * 0.32))) },
  umbrella: { mat: 'cloth', label: 'Beach umbrella', need: 0.85, gain: 0.055, foot: 0.25, tints: [0xff4438, 0x149fd8, 0xffab1f, 0xf0509b, 0x18ae86],
    geo: () => build([part(cyl(0.032, 0.032, 2.45, 8), 0xf2ead8, 0, 1.22, 0), part(sph(0.055), 0xf2ead8, 0, 2.56, 0), sheet(64, 6, (u, v, o) => { const a = u * TAU, rib = Math.pow(Math.abs(Math.sin(a * 4)), 0.8), R = 1.42 * v * (1 - 0.075 * rib * v); o.set(Math.cos(a) * R, 2.5 - 0.62 * Math.pow(v, 1.75) - 0.075 * rib * v * v, Math.sin(a) * R); }, u => (Math.floor(u * 8 - 1e-6) % 2 ? 0xffffff : 0xfff3dd)), sheet(64, 1, (u, v, o) => { const a = u * TAU, rib = Math.pow(Math.abs(Math.sin(a * 4)), 0.8), R = 1.42 * (1 - 0.075 * rib) + v * 0.015; o.set(Math.cos(a) * R, 1.88 - 0.075 * rib - v * (0.07 + 0.09 * Math.abs(Math.sin(a * 16))), Math.sin(a) * R); }, u => (Math.floor(u * 8 - 1e-6) % 2 ? 0xe8e8e8 : 0xece0ca)), ...Array.from({ length: 8 }, (_, i) => { const a = i / 8 * TAU; return part(cyl(0.009, 0.009, 1.5, 5), 0xd8d0c0, Math.cos(a) * 0.7, 2.17, Math.sin(a) * 0.7, 0, -a, 1.17); })]) },
  board: { mat: 'plastic', label: 'Surfboard', need: 0.9, gain: 0.055, foot: 0.3, tints: [0x20c0b4, 0xffb52e, 0xff5f7e],
    geo: () => build([part(sph(1, 12, 8), W, 0, 1, 0, 0, 0, 0, 0.3, 1.1, 0.06), part(sph(1, 10, 8), 0xfff6e2, 0, 1, 0.008, 0, 0, 0, 0.09, 1.05, 0.06)]) },
  cart: { mat: 'timber', label: 'Ice cream cart', need: 1.6, gain: 0.45, foot: 1, tints: [0xffffff],
    geo: () => build([scan('CoffeeCart_01', 2.4)]) },
  boat: { mat: 'timber', label: 'Rowing boat', need: 1.8, gain: 0.5, foot: 1.3, tints: [0xff5a4e, 0x2d8cff, 0xfff0dc],
    geo: () => { const hull = k => (u, v, o) => { const t = u * 2 - 1, a = (v - 0.5) * Math.PI, w = 0.78 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), 2.6)), 0.6) * k + 0.01; o.set(t * 1.75 * k, 0.62 + 0.2 * t * t - Math.cos(a) * 0.6 * k * (1 - 0.45 * Math.pow(Math.abs(t), 3)), Math.sin(a) * w); }; return build([sheet(28, 12, hull(1), (u, v) => (v < 0.09 || v > 0.91 ? 0xf4ecdc : Math.abs(v - 0.5) < 0.2 ? shade(0xffffff, 0.75) : 0xffffff)), sheet(28, 10, hull(0.93), () => shade(0xb98a5c, 0.8)), ...[-0.8, 0.05, 0.9].map(x => part(box(0.26, 0.05, 1.3 - Math.abs(x) * 0.35), 0xb5794a, x, 0.52, 0)), ...[-1, 1].map(s => part(cyl(0.025, 0.025, 2, 6), 0xb5794a, 0.1, 0.66, s * 0.3, 0, 0, 1.52)), ...[-1, 1].map(s => part(box(0.4, 0.03, 0.16), 0xb5794a, 1.2, 0.7, s * 0.3))]); } },
  palm: { mat: 'leaves', label: 'Palm tree', need: 2, gain: 0.7, foot: 0.4, tints: [0xffffff, 0xe6ffd0],
    geo: () => { const at = t => [Math.pow(t, 2) * 1.1, t * 5.5], P = [], bark = sheet(16, 60, (u, v, o) => { const [x, y] = at(v), a = u * TAU, R = (0.21 - 0.085 * v + 0.14 * Math.exp(-v * 14)) * (1 + 0.09 * (1 - (v * 30 % 1))); o.set(x + Math.cos(a) * R, y, Math.sin(a) * R); }, (u, v) => shade(0xa98a68, 0.62 + 0.45 * (v * 30 % 1))); bark.attributes.surf.array.fill(5); P.push(bark);
      for (let f = 0; f < 13; f++) { const az = f * 2.39996, up = 0.95 - f * 0.105, len = 2.7 + (f % 3) * 0.25, rib = t => { const h = len * t * Math.cos(up * 0.6) * (1 - 0.12 * t), y = len * (Math.sin(up) * t - 0.85 * t * t); return [h, y]; }, pos = [], col = [], c = new THREE.Color(), ca = Math.cos(az), sa = Math.sin(az), put = (h, y, w, k) => { pos.push(1.1 + ca * h - sa * w, 5.55 + y, sa * h + ca * w); c.set(f > 10 ? 0x9a8a48 : f % 2 ? 0x4f7f35 : 0x5f9440).multiplyScalar(k).toArray(col, col.length); };
        for (let l = 0; l < 26; l++) { const t = 0.1 + l / 26 * 0.9, [h, y] = rib(t), L = 0.62 * Math.sin(Math.pow(t, 0.7) * Math.PI * 0.92) + 0.1; for (const s of [-1, 1]) { const b = 0.045, tip = [h + L * 0.55, y - L * 0.42, s * L * 0.85]; put(h - b, y, 0, 0.55); put(h + b, y, 0, 0.55); put(tip[0] * 0.5 + h * 0.5 + 0.04, tip[1] * 0.35 + y * 0.65, tip[2] * 0.55, 0.95); put(h - b, y, 0, 0.55); put(tip[0] * 0.5 + h * 0.5 + 0.04, tip[1] * 0.35 + y * 0.65, tip[2] * 0.55, 0.95); put(...tip, 1.15); } }
        for (let l = 0; l < 7; l++) { const [h0, y0] = rib(l / 7), [h1, y1] = rib((l + 1) / 7), w = 0.035 * (1 - l / 8); put(h0, y0, -w, 0.8); put(h0, y0, w, 0.8); put(h1, y1, w, 0.9); put(h0, y0, -w, 0.8); put(h1, y1, w, 0.9); put(h1, y1, -w, 0.9); }
        const g = new THREE.BufferGeometry(), n = pos.length / 3; g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); const N = g.attributes.normal; for (let i = 0; i < n; i++) { const x = N.getX(i) * 0.5, y = Math.abs(N.getY(i)) * 0.5 + 0.7, z = N.getZ(i) * 0.5, l = Math.hypot(x, y, z); N.setXYZ(i, x / l, y / l, z / l); } g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('surf', new THREE.BufferAttribute(new Float32Array(n), 1)); P.push(g); }
      for (const a of [0, 1.6, 3.1, 4.5]) P.push(part(sph(0.15), 0x5f4a2c, 1.1 + Math.cos(a) * 0.24, 5.32, Math.sin(a) * 0.24)); return build(P); } },
  roof: { mat: 'thatch', label: 'An entire roof', need: 1.6, gain: 0.5, foot: 1.6, tints: [0xffffff],
    geo: () => build(Array.from({ length: 5 }, (_, t) => sheet(96, 5, (u, v, o) => { const a = u * TAU + Math.PI / 4, sq = 1 / Math.max(Math.abs(Math.cos(a - Math.PI / 4)), Math.abs(Math.sin(a - Math.PI / 4))) * 0.86 + 0.14, j = v > 0.9 ? Math.sin(u * 640 + t * 9) * 0.09 + Math.sin(u * 251) * 0.05 : 0, top = 0.42 * (4 - t), R = top + v * (0.95 - t * 0.03) + 0.05; o.set(Math.cos(a) * R * sq, 0.42 + t * 0.36 + 0.62 * (1 - v) - (v > 0.9 ? 0.09 + j * 0.6 : 0) + 0.05 * Math.sin(u * 60 + t), Math.sin(a) * R * sq); }, (u, v) => shade(0xe2bd7a, 0.58 + 0.5 * v + 0.12 * Math.sin(u * 300))))) },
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
  arch: { mat: 'leaves', label: 'Wedding arch', need: 1.1, gain: 0.12, foot: 0.7, tints: [0xffffff], geo: () => build([part(new THREE.TorusGeometry(1.25, 0.07, 6, 18, Math.PI), 0xfdf8ee, 0, 1.4, 0), ...[-1.25, 1.25].map(x => part(cyl(0.07, 0.07, 1.4, 6), 0xfdf8ee, x, 0.7, 0)), ...Array.from({ length: 70 }, (_, i) => { const a = i / 69 * Math.PI, j = 0.13 * Math.sin(i * 12.9), k = 0.13 * Math.cos(i * 7.3), leaf = i % 3 === 0; return part(leaf ? new THREE.ConeGeometry(0.06, 0.24, 4) : new THREE.IcosahedronGeometry(0.075 + (i % 4) * 0.012, 1), leaf ? 0x4f7f35 : [0xe8447f, 0xf7a8c4, 0xfdf3f0][i % 3 === 1 ? i % 2 : 2], Math.cos(a) * (1.25 + j), 1.4 + Math.sin(a) * (1.25 + j), 0.05 + k, i, i); })]) },
  cake: { label: 'Untouched wedding cake', need: 0.8, gain: 0.04, foot: 0.4, tints: [0xffffff], geo: () => build([part(cyl(0.42, 0.36, 0.72, 20), 0xf6f1e6, 0, 0.36, 0), part(cyl(0.45, 0.45, 0.04, 24), 0xf6f1e6, 0, 0.74, 0), scan('strawberry_chocolate_cake', 0.68).translate(0, 0.76, 0)]) },
  mat: { mat: 'cloth', label: 'Yoga mat', need: 0.6, gain: 0.012, foot: 0.5, flat: true, tints: [0x7d5cf0, 0x18ae86, 0xf0509b], geo: () => build([part(box(0.7, 0.04, 1.7), W, 0, 0.02, 0)]) },
  tent: { mat: 'cloth', label: 'Beach clinic', need: 1.7, gain: 0.35, foot: 1.7, open: true, tints: [0xffffff], geo: () => build([...[-1, 1].flatMap(a => [-1, 1].map(b => part(cyl(0.05, 0.05, 2.4, 6), 0xfdf8ee, a * 1.9, 1.2, b * 1.5))), part(cone(3, 1.1, 4), 0xfdf8ee, 0, 2.95, 0, 0, Math.PI / 4, 0, 1, 1, 0.8), part(box(3.9, 0.35, 0.05), 0x18ae86, 0, 2.3, 1.55), part(box(0.6, 0.14, 0.07), 0xfdf8ee, 0, 2.3, 1.58), part(box(0.14, 0.32, 0.07), 0xfdf8ee, 0, 2.3, 1.58)]) },
  desk: { mat: 'timber', label: 'Reception desk', need: 0.95, gain: 0.05, foot: 0.7, tints: [0xffffff], geo: () => build([part(box(1.5, 0.75, 0.55), 0x8ad4c4, 0, 0.38, 0), part(box(1.6, 0.06, 0.65), 0xfdf8ee, 0, 0.78, 0), part(box(0.35, 0.28, 0.05), DARK, -0.4, 0.96, 0, -0.2), part(box(0.3, 0.12, 0.2), 0xffc21f, 0.35, 0.86, 0)]) },
  loo: { mat: 'plastic', label: 'Occupied toilet', need: 1.4, gain: 0.2, foot: 0.65, tints: [0x2d8cff], geo: () => build([part(box(1.15, 2.2, 1.15), W, 0, 1.1, 0), part(box(1.25, 0.14, 1.25), 0xfdf8ee, 0, 2.27, 0), part(box(0.85, 1.85, 0.05), 0x7fc0ff, 0, 1, 0.58), part(box(0.2, 0.09, 0.06), 0xff4438, 0.25, 1.05, 0.61), part(box(0.42, 0.24, 0.06), 0xfdf8ee, 0, 1.6, 0.61)]) },
  bbq: { label: 'Unattended barbecue', need: 0.85, gain: 0.05, foot: 0.45, hot: true, tints: [0xffffff], geo: () => build([part(cyl(0.42, 0.26, 0.32, 12), 0xd6352c, 0, 0.82, 0), part(cyl(0.4, 0.4, 0.03, 12), 0x3a2a28, 0, 0.99, 0), ...[0, 2.1, 4.2].map(a => part(cyl(0.03, 0.03, 0.8, 5), 0x3a2a28, Math.cos(a) * 0.25, 0.36, Math.sin(a) * 0.25, Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3)), ...[-0.15, 0, 0.15].map(x => part(cyl(0.045, 0.045, 0.34, 6), 0xb5502f, x, 1.03, 0, 1.57))]) },
  stall: { mat: 'powder', label: 'Fireworks stall', need: 1.3, gain: 0.25, foot: 1, boom: true, tints: [0xffffff], geo: () => build([part(box(2, 0.9, 0.8), 0x7d5cf0, 0, 0.45, 0), part(box(2.2, 0.12, 1.3), 0xffc21f, 0, 2.3, 0), part(box(1.9, 0.45, 0.06), 0xff4438, 0, 2.0, 0.6), ...[-0.95, 0.95].map(x => part(cyl(0.04, 0.04, 2.3, 5), 0xfdf8ee, x, 1.15, 0.5)), ...Array.from({ length: 7 }, (_, i) => part(cyl(0.07, 0.07, 0.42, 6), [0xff4438, 0x149fd8, 0xffc21f][i % 3], (i - 3) * 0.26, 1.1, 0)), ...Array.from({ length: 7 }, (_, i) => part(cone(0.1, 0.18, 6), 0xfdf8ee, (i - 3) * 0.26, 1.4, 0))]) },
  bed: { mat: 'timber', label: 'Somebody’s bed', need: 1.15, gain: 0.08, foot: 0.9, tints: [0xffffff], geo: () => build([scan('GothicBed_01', 2.15)]) },
  tub: { label: 'Bath, in use', need: 1.15, gain: 0.08, foot: 0.8, tints: [0xffffff], geo: () => build([part(cyl(0.6, 0.48, 0.62, 12), W, 0, 0.36, 0, 0, 0, 0, 1, 1, 1.6), part(cyl(0.52, 0.52, 0.05, 12), 0x8fdcf0, 0, 0.66, 0, 0, 0, 0, 1, 1, 1.6), ...[0, 1, 2, 3].map(i => part(sph(0.17, 7, 5), 0xffffff, Math.cos(i * 1.7) * 0.3, 0.7, Math.sin(i * 1.7) * 0.5))]) },
  sofa: { mat: 'cloth', label: 'Sofa', need: 1.15, gain: 0.08, foot: 0.9, tints: [0xffffff], geo: () => build([scan('sofa_02', 1.9)]) },
  fridge: { label: 'Fridge, still humming', need: 1.15, gain: 0.08, foot: 0.45, tints: [0xffe9b8, 0xffffff], geo: () => build([part(box(0.75, 1.75, 0.7), W, 0, 0.88, 0), part(box(0.77, 0.03, 0.72), DARK, 0, 1.15, 0), part(box(0.05, 0.4, 0.06), DARK, 0.28, 0.85, 0.37), part(box(0.16, 0.12, 0.03), 0xff4438, -0.1, 1.4, 0.36)]) },
  // ---- At sea
  ring: { label: 'Rubber ring', need: 0.5, gain: 0.02, foot: 0.4, sea: true, tints: [0xffffff], geo: () => build([scan('lifebuoy', 0.95, -Math.PI / 2)]) },
  duck: { label: 'Large duck', need: 1.1, gain: 0.12, foot: 0.8, sea: true, tints: [0xffffff], geo: () => build([scan('rubber_duck_toy', 2)]) },
  pedalo: { label: 'Pedal boat', need: 1.6, gain: 0.35, foot: 1.3, sea: true, tints: [0xff5a4e, 0x149fd8], geo: () => build([...[-0.65, 0.65].map(x => part(cyl(0.3, 0.3, 2.7, 9), 0xfdf8ee, x, 0.2, 0, 1.57)), part(box(1.7, 0.16, 2), W, 0, 0.5, 0), ...[-0.4, 0.4].map(x => part(box(0.6, 0.6, 0.14), W, x, 0.85, -0.5, -0.2)), ...[-0.8, 0.8].map(x => part(cyl(0.04, 0.04, 1.5, 5), 0xfdf8ee, x, 1.2, -0.8)), part(box(1.9, 0.08, 1.4), 0xffc21f, 0, 1.95, -0.4)]) },
  fin: { label: 'Shark (Gary)', need: 0.95, gain: 0.05, foot: 0.5, sea: true, swims: true, tints: [0x5d7488], geo: () => build([part(cone(0.5, 1.1, 4), W, 0, 0.45, 0, -0.35, 0, 0, 0.22, 1, 1)]) },
  // ---- Scanned objects (Poly Haven, CC0)
  conch: { label: 'Fancy seashell', need: 0, gain: 0.003, foot: 0.12, scanned: true, tints: [0xffffff], geo: () => build([scan('lambis_shell', 0.24)]) },
  banana: { label: 'Bananas', need: 0.32, gain: 0.006, foot: 0.18, scanned: true, tints: [0xffffff], geo: () => build([scan('bananas', 0.42)]) },
  croissant: { label: 'Beach croissant', need: 0.31, gain: 0.005, foot: 0.12, scanned: true, tints: [0xffffff], geo: () => build([scan('croissant', 0.26)]) },
  bun: { label: 'Lost burger bun', need: 0.33, gain: 0.005, foot: 0.15, scanned: true, tints: [0xffffff], geo: () => build([scan('hamburger_buns', 0.34)]) },
  footy: { label: 'Football', need: 0.4, gain: 0.008, foot: 0.16, scanned: true, tints: [0xffffff], geo: () => build([scan('football', 0.34)]) },
  hat: { mat: 'cloth', label: 'Fishing hat', need: 0.35, gain: 0.006, foot: 0.18, scanned: true, tints: [0xffffff], geo: () => build([scan('fishermans_hat', 0.38)]) },
  boots: { label: 'Rubber boots', need: 0.5, gain: 0.014, foot: 0.32, scanned: true, tints: [0xffffff], geo: () => build([scan('rubber_boots', 0.8)]) },
  gnome: { label: 'Garden gnome, lost', need: 0.55, gain: 0.018, foot: 0.2, scanned: true, tints: [0xffffff], geo: () => build([scan('garden_gnome', 0.72)]) },
  boombox: { mat: 'plastic', label: 'Boombox', need: 0.55, gain: 0.02, foot: 0.32, scanned: true, tints: [0xffffff], geo: () => build([scan('boombox', 0.78)]) },
  megaphone: { label: 'Megaphone', need: 0.48, gain: 0.012, foot: 0.22, scanned: true, tints: [0xffffff], geo: () => build([scan('Megaphone_01', 0.5)]) },
  suitcase: { label: 'Someone’s luggage', need: 0.68, gain: 0.03, foot: 0.5, scanned: true, tints: [0xffffff], geo: () => build([scan('vintage_suitcase', 1.25)]) },
  crate: { mat: 'plastic', label: 'Plastic crate', need: 0.5, gain: 0.014, foot: 0.28, scanned: true, tints: [0xffffff], geo: () => build([scan('plastic_crate_01', 0.55)]) },
  pail: { mat: 'timber', label: 'Wooden bucket', need: 0.5, gain: 0.014, foot: 0.22, scanned: true, tints: [0xffffff], geo: () => build([scan('wooden_bucket_01', 0.58)]) },
  jacket: { mat: 'cloth', label: 'Life jacket', need: 0.55, gain: 0.016, foot: 0.35, scanned: true, tints: [0xffffff], geo: () => build([scan('life_jacket', 0.85, -1.5708)]) },
  wet: { label: 'Wet floor sign (at the sea)', need: 0.58, gain: 0.018, foot: 0.24, scanned: true, tints: [0xffffff], geo: () => build([scan('WetFloorSign_01', 0.8)]) },
  trash: { mat: 'plastic', label: 'Bin bag', need: 0.6, gain: 0.02, foot: 0.3, scanned: true, tints: [0xffffff], geo: () => build([scan('trashbag', 0.75)]) },
  detector: { label: 'Metal detector', need: 0.72, gain: 0.024, foot: 0.3, scanned: true, tints: [0xffffff], geo: () => build([scan('metal_detector', 1.15)]) },
  medbox: { label: 'First aid kit', need: 0.5, gain: 0.014, foot: 0.28, scanned: true, tints: [0xffffff], geo: () => build([scan('medical_box', 0.55)]) },
  tv: { label: 'The big telly', need: 0.75, gain: 0.03, foot: 0.4, scanned: true, tints: [0xffffff], geo: () => build([scan('Television_01', 0.75)]) },
  uke: { mat: 'timber', label: 'Unwanted ukulele', need: 0.55, gain: 0.016, foot: 0.2, scanned: true, tints: [0xffffff], geo: () => build([scan('Ukulele_01', 0.75, -1.5708)]) },
  cat: { label: 'Concrete cat', need: 0.58, gain: 0.02, foot: 0.2, scanned: true, tints: [0xffffff], geo: () => build([scan('concrete_cat_statue', 0.6)]) },
  bust: { label: 'Somebody important', need: 0.85, gain: 0.04, foot: 0.3, scanned: true, tints: [0xffffff], geo: () => build([scan('marble_bust_01', 0.95)]) },
  chest: { mat: 'timber', label: 'Actual treasure', need: 0.95, gain: 0.06, foot: 0.45, scanned: true, tints: [0xffffff], geo: () => build([scan('treasure_chest', 1.05)]) },
  mono: { label: 'Plastic chair', need: 0.7, gain: 0.032, foot: 0.34, scanned: true, tints: [0xffffff], geo: () => build([scan('plastic_monobloc_chair_01', 0.95)]) },
  chalk: { mat: 'timber', label: 'Waiting time: yes', need: 0.95, gain: 0.045, foot: 0.4, scanned: true, tints: [0xffffff], geo: () => build([scan('standing_chalkboard_01', 1.5)]) },
  wheelchair: { label: 'Runaway wheelchair', need: 1, gain: 0.05, foot: 0.45, scanned: true, tints: [0xffffff], geo: () => build([scan('wheelchair_01', 1.15)]) },
  bench: { mat: 'timber', label: 'Park bench, no park', need: 1, gain: 0.06, foot: 0.6, scanned: true, tints: [0xffffff], geo: () => build([scan('painted_wooden_bench', 1.5)]) },
  picnic: { mat: 'timber', label: 'Picnic table', need: 1.3, gain: 0.16, foot: 1.05, scanned: true, tints: [0xffffff], geo: () => build([scan('wooden_picnic_table', 2.6)]) },
  phone: { label: 'Payphone, ringing', need: 1.1, gain: 0.09, foot: 0.45, scanned: true, tints: [0xffffff], geo: () => build([scan('korean_public_payphone_01', 1.5)]) },
  barrels: { mat: 'timber', label: 'Barrels of something', need: 1.5, gain: 0.25, foot: 1.2, scanned: true, tints: [0xffffff], geo: () => build([scan('wooden_barrels_01', 3.4)]) },
  firepit: { hot: true, label: 'Fire pit', need: 1.25, gain: 0.12, foot: 0.75, scanned: true, tints: [0xffffff], geo: () => build([scan('stone_fire_pit', 1.5)]) },
  horse: { label: 'Statue of a horse', need: 1.75, gain: 0.4, foot: 0.7, scanned: true, tints: [0xffffff], geo: () => build([scan('horse_statue_01', 2.7)]) },
  car: { label: 'Somebody’s car', need: 2.1, gain: 0.9, foot: 1.5, scanned: true, tints: [0xffffff], geo: () => build([scan('covered_car', 4.4)]) },
  buoy: { sea: true, label: 'Buoy', need: 1.3, gain: 0.2, foot: 0.6, scanned: true, tints: [0xffffff], geo: () => build([scan('ocean_buoy', 2.6)]) },
};

export const surfOf = T => SURF[T.mat] || 0;