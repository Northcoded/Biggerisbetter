// Winter: the light, the drifts at the edges, and whatever is falling out of the sky.
import * as THREE from 'three';
import { PHONE, surface } from '../look.js';
import { createGround } from '../ground.js';
import { toy } from '../models.js';
import { createEffects } from './effects.js';
import { createTown } from './snow-town.js';
import { createRink } from '../rink.js';
import { raise, up, veer } from '../hill.js';
import { SLOPES, START } from './snow.js';
const R = i => Math.abs(Math.sin(i * 91.7) * 43758.5) % 1;
export function createWorld(scene, L, renderer) {
  const time = { value: 0 }; raise(SLOPES, { edge: 19, top: START + 80, wind: [34, 0.0125, 15, 0.029], straight: [30, 170, START - 60, START + 30] });
  const ground = createGround(scene, renderer, L, time), fx = createEffects(scene, L, ground, time, { light: 0xfff3e2, power: 3.0, fog: 0xcfe2f5 }), town = createTown({ scene, L, time, ...fx }), mat = surface({ vertexColors: true }), o = new THREE.Object3D(), c = new THREE.Color();
  // Drifts and pines down both sides
  const put = (g, m, list, tint) => { const I = new THREE.InstancedMesh(g, m, list.length); list.forEach(([x, y, z, s, sy = s, ry = 0], i) => { o.position.set(x, y, z); o.rotation.set(0, ry, 0); o.scale.set(s, sy, s); o.updateMatrix(); I.setMatrixAt(i, o.matrix); if (tint) I.setColorAt(i, c.set(tint[i % tint.length])); }); I.receiveShadow = true; I.castShadow = !PHONE; I.frustumCulled = false; scene.add(I); };
  // Forest up both banks the whole way, in lengths, so only what you can see is drawn
  const woods = [], TREE = toy('n_pine_far'), LONG = L.near + 40; for (let z0 = L.wall; z0 < LONG; z0 += 80) for (const s of [-1, 1]) { const list = [], n = PHONE ? 26 : 44; for (let i = 0; i < n; i++) { const q = z0 * 7 + i * 13 + s * 3, x = 45 + R(q) ** 1.5 * 80, z = z0 + R(q + 1) * 80, k = (0.8 + R(q + 2) * 1.1) * (1 + Math.max(0, 1 - z / 500) * 0.9); list.push([s * x, -0.3, z, k, undefined, i]); } put(TREE, mat, list, [0xffffff, 0xe3f2ff, 0xd2ecd8]); const I = scene.children.at(-1); I.castShadow = false; woods.push([I, z0]); }
  // Two chalets at the summit, where this was all somebody's nice idea
  for (const [n, x, z, k, ry] of [['c_lodge', -29, START - 30, 1, 0.75], ['c_chalet', 29, START - 24, 0.95, -0.75]]) { const m = new THREE.Mesh(toy(n), mat); m.position.set(x, -1.6, z); m.scale.setScalar(k); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; scene.add(m); }
  const g = new THREE.IcosahedronGeometry(1, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + 0.07 * Math.sin(p.getX(i) * 5) * Math.sin(p.getZ(i) * 6 + 1); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } 
  // The chair lift runs the whole way up the right-hand side, and nobody on it can do anything to help
  const X = 52, GAP = 32, tops = []; for (let z = L.wall - 4; z <= L.near + 14; z += GAP) tops.push(z); { const I = new THREE.InstancedMesh(toy('c_pylon'), mat, tops.length); tops.forEach((z, i) => I.setMatrixAt(i, o.matrix.makeTranslation(X, -0.3, z))); I.frustumCulled = false; I.receiveShadow = true; scene.add(I); }
  const rope = z => { const u = (z - tops[0]) / GAP, i = Math.max(0, Math.min(tops.length - 2, Math.floor(u))), f = Math.max(0, Math.min(1, u - i)); return (up(X, tops[i]) * (1 - f) + up(X, tops[i + 1]) * f) + 8.9 - 4 * f * (1 - f) * 1.1; };
  const wire = (z, o) => o.set(X, rope(z), z); // straight between pylons, whatever the hill underneath is doing
  for (const s of [-2, 2]) { const G = new THREE.BufferGeometry(), a = []; for (let z = tops[0]; z < tops.at(-1); z += 2) for (const q of [z, z + 2]) a.push(X + s, rope(q) - up(X + s, q), q); G.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); const M = new THREE.LineSegments(G, new THREE.LineBasicMaterial({ color: 0x3a4660 })); M.frustumCulled = false; scene.add(M); }
  const CAB = 44, cabs = new THREE.InstancedMesh(toy('c_gondola'), mat, CAB); cabs.frustumCulled = false; cabs.castShadow = !PHONE; for (let i = 0; i < CAB; i++) cabs.setColorAt(i, c.set([0xff6a5a, 0x4aa8ff, 0xffc83c, 0x8fe08a][i % 4])); scene.add(cabs);
  const rink = createRink(scene, L, { ground, ...fx }, time); L.ice = (x, z) => rink.holds(x, z);
  // Falling snow, which wraps round whoever is looking at it
  const N = PHONE ? 420 : 900, q = new THREE.BufferGeometry(), a = new Float32Array(N * 3); for (let i = 0; i < N * 3; i++) a[i] = Math.random(); q.setAttribute('position', new THREE.BufferAttribute(a, 3));
  const flakes = new THREE.Points(q, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: time, c: { value: new THREE.Vector3() }, px: { value: 1 } },
    vertexShader: 'uniform float t,px; uniform vec3 c; varying float a; void main(){ vec3 B=vec3(34.,22.,34.); vec3 p=position*B; p.y-=t*(1.1+position.x*.9); p.x+=sin(t*.7+position.z*40.)*.8+t*.5; p.z+=cos(t*.5+position.x*40.)*.6; p=mod(p-c+B*.5,B)-B*.5+c; vec4 q=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*q; float d=-q.z; gl_PointSize=min(px*(.055+.05*position.y)/max(d,.5),26.); a=smoothstep(1.2,4.,d)*smoothstep(17.,11.,d)*.85; }',
    fragmentShader: 'varying float a; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(1.),a*smoothstep(.5,.2,d)); }' })); flakes.frustumCulled = false; flakes.renderOrder = 8; scene.add(flakes); const size = new THREE.Vector2();
  function update(dt, x, z, r, cam, ball) { time.value += dt; town.update(dt, x, z, r, ball, cam); scene.fog.near = 260 + r * 14; scene.fog.far = 2900 + r * 16; for (let i = 0; i < CAB; i++) { const s = i % 2 ? 2 : -2, span = tops.at(-1) - tops[0], f = ((time.value * 0.0045 + i / CAB * 2) % 1 + 1) % 1, z = s > 0 ? tops[0] + f * span : tops.at(-1) - f * span; o.position.set(X + s, rope(z) - up(X + s, z) - 3.3, z); o.rotation.set(0, 0, Math.sin(time.value * 1.2 + i) * 0.06); o.scale.setScalar(1); o.updateMatrix(); cabs.setMatrixAt(i, o.matrix); } cabs.instanceMatrix.needsUpdate = true; for (const [I, z0] of woods) I.visible = z < L.wall - 20 ? z0 < 130 : z0 < z + 30 && z0 > z - (PHONE ? 330 : 460); ground.upload(); fx.update(dt, x, z, r); town.range.draw(dt, ball); flakes.material.uniforms.c.value.copy(cam); flakes.material.uniforms.px.value = renderer.getDrawingBufferSize(size).y * 1.07; }
  return { ...fx, rink, town, jolt: town.jolt, update, ground };
}
