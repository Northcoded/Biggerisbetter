// Winter: the light, the drifts at the edges, and whatever is falling out of the sky.
import * as THREE from 'three';
import { PHONE, surface } from '../look.js';
import { createGround } from '../ground.js';
import { toy } from '../models.js';
import { createEffects } from './effects.js';
import { createTown } from './snow-town.js';
import { PONDS, LAKE } from './snow.js';
const R = i => Math.abs(Math.sin(i * 91.7) * 43758.5) % 1;
export function createWorld(scene, L, renderer) {
  const time = { value: 0 }; L.iceGLSL = `\nfloat ICE(vec2 P){ float k=(P.y+sin(P.x*.3)*.5-${LAKE.toFixed(1)})*.25; ${PONDS.map(([a, b, c, d]) => `k=max(k,1.-length((P-vec2(${a.toFixed(1)},${b.toFixed(1)}))/vec2(${c.toFixed(1)},${d.toFixed(1)}))+sin(P.x*1.1)*.02);`).join(' ')} return k; }`;
  const ground = createGround(scene, renderer, L, time), fx = createEffects(scene, L, ground, time, { light: 0xfff3e2, power: 3.0, fog: 0xcfe2f5 }), town = createTown({ scene, L, time, ...fx }), mat = surface({ vertexColors: true }), o = new THREE.Object3D(), c = new THREE.Color();
  // Drifts and pines down both sides
  const put = (g, m, list, tint) => { const I = new THREE.InstancedMesh(g, m, list.length); list.forEach(([x, y, z, s, sy = s, ry = 0], i) => { o.position.set(x, y, z); o.rotation.set(0, ry, 0); o.scale.set(s, sy, s); o.updateMatrix(); I.setMatrixAt(i, o.matrix); if (tint) I.setColorAt(i, c.set(tint[i % tint.length])); }); I.receiveShadow = true; I.castShadow = !PHONE; I.computeBoundingSphere(); scene.add(I); };
  const drifts = [], pines = []; for (const s of [-1, 1]) for (let i = 0; i < 30; i++) { const z = L.wall - 1 + i * 2, k = 1.6 + R(i + s) * 1.5; drifts.push([s * (L.half + 1.6 + R(i * 3) * 1.6), -0.3, z, k, k * 0.55, i]); if (i % 2) drifts.push([s * (L.half + 6 + R(i) * 4), 0, z, k * 2, k * 1.1, i]); if (i < 24) pines.push([s * (L.half + 3.5 + R(i * 7 + s) * 11), 0.5, z, 0.8 + R(i + 11) * 0.7, undefined, i * 2]); }
  const g = new THREE.IcosahedronGeometry(1, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + 0.07 * Math.sin(p.getX(i) * 5) * Math.sin(p.getZ(i) * 6 + 1); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } put(g, new THREE.MeshStandardMaterial({ color: 0xeef5ff, roughness: 0.95 }), drifts); put(toy('n_pine_far'), mat, pines, [0xffffff, 0xe3f2ff, 0xd2ecd8]);
  // Falling snow, which wraps round whoever is looking at it
  const N = PHONE ? 420 : 900, q = new THREE.BufferGeometry(), a = new Float32Array(N * 3); for (let i = 0; i < N * 3; i++) a[i] = Math.random(); q.setAttribute('position', new THREE.BufferAttribute(a, 3));
  const flakes = new THREE.Points(q, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: time, c: { value: new THREE.Vector3() }, px: { value: 1 } },
    vertexShader: 'uniform float t,px; uniform vec3 c; varying float a; void main(){ vec3 B=vec3(34.,22.,34.); vec3 p=position*B; p.y-=t*(1.1+position.x*.9); p.x+=sin(t*.7+position.z*40.)*.8+t*.5; p.z+=cos(t*.5+position.x*40.)*.6; p=mod(p-c+B*.5,B)-B*.5+c; vec4 q=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*q; float d=-q.z; gl_PointSize=min(px*(.055+.05*position.y)/max(d,.5),26.); a=smoothstep(1.2,4.,d)*smoothstep(17.,11.,d)*.85; }',
    fragmentShader: 'varying float a; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(1.),a*smoothstep(.5,.2,d)); }' })); flakes.frustumCulled = false; flakes.renderOrder = 8; scene.add(flakes); const size = new THREE.Vector2();
  function update(dt, x, z, r, cam, ball) { time.value += dt; town.update(dt, x, z, r, ball, cam); ground.upload(); fx.update(dt, x, z, r); flakes.material.uniforms.c.value.copy(cam); flakes.material.uniforms.px.value = renderer.getDrawingBufferSize(size).y * 1.07; }
  return { ...fx, town, jolt: town.jolt, update, ground };
}
