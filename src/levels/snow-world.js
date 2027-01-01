// Winter: the light, the drifts at the edges, and whatever is falling out of the sky.
import * as THREE from 'three';
import { PHONE, surface } from '../look.js';
import { createGround } from '../ground.js';
import { toy } from '../models.js';
import { createEffects } from './effects.js';
import { createTown } from './snow-town.js';
import { createRink } from '../rink.js';
import { raise, up } from '../hill.js';
import { SLOPES } from './snow.js';
const R = i => Math.abs(Math.sin(i * 91.7) * 43758.5) % 1;
export function createWorld(scene, L, renderer) {
  const time = { value: 0 }; raise(SLOPES, 25);
  const ground = createGround(scene, renderer, L, time), fx = createEffects(scene, L, ground, time, { light: 0xfff3e2, power: 3.0, fog: 0xcfe2f5 }), town = createTown({ scene, L, time, ...fx }), mat = surface({ vertexColors: true }), o = new THREE.Object3D(), c = new THREE.Color();
  // Drifts and pines down both sides
  const put = (g, m, list, tint) => { const I = new THREE.InstancedMesh(g, m, list.length); list.forEach(([x, y, z, s, sy = s, ry = 0], i) => { o.position.set(x, y, z); o.rotation.set(0, ry, 0); o.scale.set(s, sy, s); o.updateMatrix(); I.setMatrixAt(i, o.matrix); if (tint) I.setColorAt(i, c.set(tint[i % tint.length])); }); I.receiveShadow = true; I.castShadow = !PHONE; I.frustumCulled = false; scene.add(I); };
  const drifts = [], pines = [], netting = [], LEN = L.near - L.wall; for (const s of [-1, 1]) { for (let i = 0; i < LEN / 2; i++) { const z = L.wall + 1 + i * 2, k = 1.1 + R(i + s) * 1.1; drifts.push([s * (L.half + 1.7 + R(i * 3) * 1.4), -0.25, z, k, k * 0.5, i]); if (i % 4 === 0) drifts.push([s * (L.half + 7 + R(i) * 12), -0.4, z, k * 2.4, k * 0.9, i]); } for (let i = 0; i < (PHONE ? 74 : 110); i++) { const z = L.wall + 2 + R(i * 7 + s * 3) * (LEN + 6), x = L.half + 4.5 + R(i * 13 + s) ** 1.4 * 42; if (Math.abs(x - 31) > 2 || s < 0) pines.push([s * x, -0.2, z, 0.85 + R(i + 11) * 0.95, undefined, i * 2]); } for (let z = L.wall + 2; z < L.near; z += 3) netting.push([s * (L.half + 0.55), 0, z, 1]); }
  { const pole = new THREE.CylinderGeometry(0.06, 0.06, 1.25, 6).translate(0, 0.5, 0); put(pole, new THREE.MeshStandardMaterial({ color: 0xff6a2c, roughness: 0.6 }), netting); // orange netting down both sides, for what good it does
    const c = document.createElement('canvas'); c.width = c.height = 64; const q = c.getContext('2d'); q.strokeStyle = '#ff6a2c'; q.lineWidth = 7; for (const [a, b] of [[0, 0], [64, 0], [-64, 0]]) { q.beginPath(); q.moveTo(a, b); q.lineTo(a + 64, 64); q.moveTo(a + 64, 0); q.lineTo(a, 64); q.stroke(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(LEN / 0.36, 2);
    for (const s of [-1, 1]) { const G = new THREE.PlaneGeometry(LEN, 0.75, LEN, 1).rotateY(Math.PI / 2).translate(s * (L.half + 0.55), 0.62, (L.near + L.wall) / 2), M = new THREE.Mesh(G, new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.7 })); M.frustumCulled = false; scene.add(M); } }
  const g = new THREE.IcosahedronGeometry(1, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + 0.07 * Math.sin(p.getX(i) * 5) * Math.sin(p.getZ(i) * 6 + 1); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } put(g, new THREE.MeshStandardMaterial({ color: 0xeef5ff, roughness: 0.95 }), drifts); put(toy('n_pine_far'), mat, pines, [0xffffff, 0xe3f2ff, 0xd2ecd8]);
  // The chair lift runs the whole way up the right-hand side, and nobody on it can do anything to help
  const X = 31, tops = []; for (let z = L.wall - 4; z <= L.near + 14; z += 20) tops.push(z); { const I = new THREE.InstancedMesh(toy('c_pylon'), mat, tops.length); tops.forEach((z, i) => I.setMatrixAt(i, o.matrix.makeTranslation(X, -0.3, z))); I.frustumCulled = false; I.receiveShadow = true; scene.add(I); }
  const rope = z => { const u = (z - tops[0]) / 20, i = Math.max(0, Math.min(tops.length - 2, Math.floor(u))), f = Math.max(0, Math.min(1, u - i)); return (up(X, tops[i]) * (1 - f) + up(X, tops[i + 1]) * f) + 8.9 - 4 * f * (1 - f) * 1.1; };
  for (const s of [-2, 2]) { const G = new THREE.BufferGeometry(), a = []; for (let z = tops[0]; z < tops.at(-1); z += 1) for (const q of [z, z + 1]) a.push(X + s, rope(q) - up(X + s, q), q); G.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); const M = new THREE.LineSegments(G, new THREE.LineBasicMaterial({ color: 0x3a4660 })); M.frustumCulled = false; scene.add(M); }
  const CAB = 16, cabs = new THREE.InstancedMesh(toy('c_gondola'), mat, CAB); cabs.frustumCulled = false; cabs.castShadow = !PHONE; for (let i = 0; i < CAB; i++) cabs.setColorAt(i, c.set([0xff6a5a, 0x4aa8ff, 0xffc83c, 0x8fe08a][i % 4])); scene.add(cabs);
  const rink = createRink(scene, L, { ground, ...fx }, time); L.ice = (x, z) => rink.holds(x, z);
  // Falling snow, which wraps round whoever is looking at it
  const N = PHONE ? 420 : 900, q = new THREE.BufferGeometry(), a = new Float32Array(N * 3); for (let i = 0; i < N * 3; i++) a[i] = Math.random(); q.setAttribute('position', new THREE.BufferAttribute(a, 3));
  const flakes = new THREE.Points(q, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: time, c: { value: new THREE.Vector3() }, px: { value: 1 } },
    vertexShader: 'uniform float t,px; uniform vec3 c; varying float a; void main(){ vec3 B=vec3(34.,22.,34.); vec3 p=position*B; p.y-=t*(1.1+position.x*.9); p.x+=sin(t*.7+position.z*40.)*.8+t*.5; p.z+=cos(t*.5+position.x*40.)*.6; p=mod(p-c+B*.5,B)-B*.5+c; vec4 q=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*q; float d=-q.z; gl_PointSize=min(px*(.055+.05*position.y)/max(d,.5),26.); a=smoothstep(1.2,4.,d)*smoothstep(17.,11.,d)*.85; }',
    fragmentShader: 'varying float a; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(1.),a*smoothstep(.5,.2,d)); }' })); flakes.frustumCulled = false; flakes.renderOrder = 8; scene.add(flakes); const size = new THREE.Vector2();
  function update(dt, x, z, r, cam, ball) { time.value += dt; town.update(dt, x, z, r, ball, cam); for (let i = 0; i < CAB; i++) { const s = i % 2 ? 2 : -2, span = tops.at(-1) - tops[0], f = ((time.value * 0.028 + i / CAB * 2) % 1 + 1) % 1, z = s > 0 ? tops[0] + f * span : tops.at(-1) - f * span; o.position.set(X + s, rope(z) - up(X + s, z) - 3.3, z); o.rotation.set(0, 0, Math.sin(time.value * 1.2 + i) * 0.06); o.scale.setScalar(1); o.updateMatrix(); cabs.setMatrixAt(i, o.matrix); } cabs.instanceMatrix.needsUpdate = true; ground.upload(); fx.update(dt, x, z, r); flakes.material.uniforms.c.value.copy(cam); flakes.material.uniforms.px.value = renderer.getDrawingBufferSize(size).y * 1.07; }
  return { ...fx, rink, town, jolt: town.jolt, update, ground };
}
