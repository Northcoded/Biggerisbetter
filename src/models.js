// Unpacks the scanned objects and sculpted body parts into geometries.
import * as THREE from 'three';
import { bytes } from './look.js';
import packUrl from './models/pack.bin?inline';
import peopleUrl from './models/people.bin?inline';
import PACK from './models/pack.json';
import PEOPLE from './models/people.json';
import bigUrl from './models/big.bin?inline';
import BIG from './models/big.json';
const big = bytes(bigUrl).buffer, pack = bytes(packUrl).buffer, ppl = bytes(peopleUrl).buffer;
function read(m, buf) {
  const g = new THREE.BufferGeometry(), q = new Uint16Array(buf, m.p, m.n * 3), n8 = new Int8Array(buf, m.nr, m.n * 3), P = new Float32Array(m.n * 3), N = new Float32Array(m.n * 3);
  for (let i = 0; i < m.n * 3; i++) { P[i] = m.min[i % 3] + q[i] / 65535 * (m.max[i % 3] - m.min[i % 3]); N[i] = n8[i] / 127; }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, m.ix, m.i), 1)); return g;
}
const fill = (n, v) => new THREE.BufferAttribute(new Float32Array(n).fill(v), 1);
// size = longest side in metres. Sits on the ground, centred.
export function scan(name, size, rx = 0, ry = 0) {
  const m = PACK[name], g = read(m, pack), u = new Uint16Array(pack, m.uv, m.n * 2), U = new Float32Array(m.n * 2); for (let i = 0; i < u.length; i++) U[i] = u[i] / 65535;
  g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(m.n * 3).fill(1), 3)); g.setAttribute('surf', fill(m.n, 10 + m.layer));
  if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); g.computeBoundingBox(); const b = g.boundingBox, s = size / Math.max(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z); g.scale(s, s, s); g.translate(-(b.min.x + b.max.x) / 2 * s, -b.min.y * s, -(b.min.z + b.max.z) / 2 * s); g.computeBoundingBox(); return g;
}
export function sculpt(name, color = 0xffffff, surf = 0, warm = 0) {
  const m = PEOPLE[name], g = read(m, ppl), c8 = new Uint8Array(ppl, m.c, m.n), C = new Float32Array(m.n * 3), k = new THREE.Color(color);
  for (let i = 0; i < m.n; i++) { const a = c8[i] / 255; C[i * 3] = k.r * (warm ? 1 - (1 - a) * 0.62 : a); C[i * 3 + 1] = k.g * (warm ? 1 - (1 - a) * 0.95 : a); C[i * 3 + 2] = k.b * (warm ? 1 - (1 - a) * 1.0 : a); }
  g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('surf', fill(m.n, surf)); return g.toNonIndexed();
}
// Buildings and hero props: crease shading rides in the vertex colour. size = longest side, or height with byHeight.
export function hero(name, size, byHeight) {
  const m = BIG[name], g = read(m, big), u = new Uint16Array(big, m.uv, m.n * 2), a = new Uint8Array(big, m.ao, m.n), U = new Float32Array(m.n * 2), C = new Float32Array(m.n * 3); for (let i = 0; i < u.length; i++) U[i] = u[i] / 65535; for (let i = 0; i < C.length; i++) C[i] = a[i / 3 | 0] / 255;
  g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('surf', fill(m.n, 100 + m.layer)); const d = m.max.map((v, k) => v - m.min[k]), s = size / (byHeight ? d[1] : Math.max(...d));
  g.translate(-(m.min[0] + m.max[0]) / 2, -m.min[1], -(m.min[2] + m.max[2]) / 2); g.scale(s, s, s); g.computeBoundingBox(); return g;
}
