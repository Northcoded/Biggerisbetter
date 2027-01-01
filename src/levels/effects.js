// Light and everything that flies about: grains, puffs, smoke and fireworks. Shared by every level.
import * as THREE from 'three';
import { PHONE } from '../look.js';
import { up, veer, GL } from '../hill.js';

export function createEffects(scene, L, ground, time, { light = 0xfff0dc, power = 3.1, fog = 0xd5e6e6 } = {}) {
  scene.fog = new THREE.Fog(fog, L.long ? 260 : 80, L.long ? 2900 : 420);
  const sun = new THREE.DirectionalLight(light, power);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 3; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);
  // The engine talks about sand. On snow, anything sandy comes out as snow.
  const coldCol = c => { const r = c >> 16, g = (c >> 8) & 255, b = c & 255; return r > g && g > b && r - b < 150 && b > 90 && r > 190 ? (c & 1 ? 0xe6f0ff : 0xffffff) : c; }, dress = L.frozen ? c => coldCol(c) : c => c;
  // Particles
  const N = PHONE ? 700 : 1100, pts = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ emissive: 0x332211 }), N), ps = Array.from({ length: N }, () => ({ life: 0 }));
  pts.frustumCulled = false; scene.add(pts); let pi = 0; const m = new THREE.Matrix4(), col = new THREE.Color(), pq = new THREE.Quaternion(), pv = new THREE.Vector3(), psv = new THREE.Vector3();
  for (let i = 0; i < N; i++) { pts.setMatrixAt(i, m.makeScale(0, 0, 0)); pts.setColorAt(i, col.set(0xffffff)); }
  function puff(x, y, z, n, size, power, colors) {
    if (n < 30) cloud(x, y, z, Math.max(1, Math.round(n / 5)), size * 1.6, power * 0.35, [colors[0]], 0.5); n *= 2; // haze plus flying grains
    while (n-- > 0) { const p = ps[pi], t = Math.random() * 6.28, s = Math.random() * power; p.x = x; p.y = y; p.z = z; p.vx = Math.cos(t) * s; p.vz = Math.sin(t) * s; p.vy = power * (0.5 + Math.random()); p.g = 9; p.drag = 0; p.s = size * 0.3 * (0.5 + Math.random()); p.life = p.max = 0.5 + Math.random() * 0.5; pts.setColorAt(pi, col.set(dress(colors[Math.random() * colors.length | 0]))); pi = (pi + 1) % N; }
    pts.instanceColor.needsUpdate = true;
  }
  // One clod of sand with somewhere to be.
  const GRAIN = [0xf0d8b0, 0xe3c7a0, 0xf6e3bd].map(c => new THREE.Color(dress(c)));
  function spray(x, y, z, vx, vy, vz, size, color) { const p = ps[pi]; p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.g = 13; p.drag = 0; p.s = size * (0.6 + Math.random() * 0.9); p.life = p.max = 0.7 + Math.random() * 0.5; pts.setColorAt(pi, color ? col.set(color).multiplyScalar(1.25) : GRAIN[Math.random() * 3 | 0]); pi = (pi + 1) % N; pts.instanceColor.needsUpdate = true; }
  // Slow, hanging clouds (dust, smoke, steam) and firework bursts.
  const SM = 170, sg = new THREE.InstancedBufferGeometry(), sq = new THREE.PlaneGeometry(1, 1); sg.index = sq.index; sg.setAttribute('position', sq.attributes.position); const sa = new THREE.InstancedBufferAttribute(new Float32Array(SM * 4), 4), sc2 = new THREE.InstancedBufferAttribute(new Float32Array(SM * 4), 4); sg.setAttribute('at', sa); sg.setAttribute('tint', sc2);
  const smoke = Array.from({ length: SM }, () => ({ life: 0 })); let si = 0;
  const soft = new THREE.Mesh(sg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: `${GL()} attribute vec4 at,tint; varying vec2 u; varying vec4 c; varying float s; void main(){ u=position.xy; c=tint; s=float(gl_InstanceID)*1.7; vec4 p=viewMatrix*vec4(at.xyz+BEND(at.xz),1.); float a=s+at.y*.4; p.xy+=mat2(cos(a),-sin(a),sin(a),cos(a))*position.xy*at.w; gl_Position=projectionMatrix*p; }`,
    fragmentShader: `varying vec2 u; varying vec4 c; varying float s; float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){ vec2 p=u*4.+s*7.; float f=n(p)*.5+n(p*2.2)*.3+n(p*4.7)*.2; float a=smoothstep(.5,.08,length(u)+(f-.5)*.34)*c.a; if(a<.01) discard; gl_FragColor=vec4(c.rgb*(.72+f*.5+u.y*.0),a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
 }` })); soft.frustumCulled = false; soft.renderOrder = 6; soft.userData.noInk = true; scene.add(soft);
  function cloud(x, y, z, n, size, spread, colors, rise = 1) {
    while (n-- > 0) { const p = smoke[si], t = Math.random() * 6.28, s = Math.sqrt(Math.random()) * spread; si = (si + 1) % SM; p.x = x + Math.cos(t) * s * 0.4; p.y = y; p.z = z + Math.sin(t) * s * 0.4; p.vx = Math.cos(t) * s * 0.7; p.vz = Math.sin(t) * s * 0.7; p.vy = rise * (0.5 + Math.random() * 0.8); p.s = size * (2.4 + Math.random() * 2.2); p.life = p.max = 1.3 + Math.random() * 1.6; col.set(dress(colors[Math.random() * colors.length | 0])); p.r = col.r; p.g = col.g; p.b = col.b; if (L.frozen && col.b > 0.4) { p.r *= 0.9; p.b *= 1.12; } }
  }
  function burst(x, y, z, size, power, color) {
    for (let i = 0; i < 42; i++) { const p = ps[pi], a = i * 2.4, h = 1 - (i + 0.5) / 21, q = Math.sqrt(1 - h * h), s = power * (0.85 + Math.random() * 0.3); p.x = x; p.y = y; p.z = z; p.vx = Math.cos(a) * q * s; p.vy = h * s; p.vz = Math.sin(a) * q * s; p.g = 2.5; p.drag = 1.8; p.s = size; p.life = p.max = 1 + Math.random() * 0.6; pts.setColorAt(pi, col.set(i % 5 ? color : 0xffffff).multiplyScalar(PHONE ? 1.5 : 3.5)); pi = (pi + 1) % N; }
    pts.instanceColor.needsUpdate = true;
  }
  function update(dt, x, z, r) {
    let activeParticles=false;
    for (let i = 0; i < N; i++) { const p = ps[i]; if (p.life <= 0) continue; activeParticles=true; p.life -= dt; p.vy -= p.g * dt; if (p.drag) { const k = 1 - p.drag * dt; p.vx *= k; p.vy *= k; p.vz *= k; } p.x += p.vx * dt; p.z += p.vz * dt; p.y += p.vy * dt; { const f = p.z < L.sea + 2 ? ground.height(p.x, p.z) + p.s * 0.3 : 0.02; if (p.y < f) { p.y = f; p.vx *= 0.7; p.vz *= 0.7; p.vy = 0; } } pts.setMatrixAt(i, m.compose(pv.set(p.x, p.y, p.z), pq, psv.setScalar(Math.max(0, p.s * p.life / p.max)))); }
    pts.visible=activeParticles; if(activeParticles)pts.instanceMatrix.needsUpdate = true;
    { let activeSmoke=false; for (let i = 0; i < SM; i++) { const p = smoke[i]; if (p.life <= 0) { sa.setW(i, 0); continue; } activeSmoke=true; p.life -= dt; const k = 1 - Math.max(0, p.life) / p.max, dr = 1 - 1.3 * dt; p.vx *= dr; p.vz *= dr; p.x += (p.vx + 0.5) * dt; p.y += p.vy * dt; p.z += p.vz * dt; sa.setXYZW(i, p.x, p.y, p.z, p.s * (0.45 + k * 1.3)); sc2.setXYZW(i, p.r, p.g, p.b, 0.42 * Math.min(1, k * 6) * (1 - k)); } soft.visible=activeSmoke; if(activeSmoke)sa.needsUpdate = sc2.needsUpdate = true; }
    const e = 9 + r * 13, sh = sun.shadow.camera;
    if (Math.abs(sh.right - e) > e * 0.04) { sh.left = sh.bottom = -e; sh.right = sh.top = e; sh.near = 1; sh.far = Math.max(160, e * 5); sun.shadow.normalBias = 2 * e / sun.shadow.mapSize.x * 3.2; sun.shadow.bias = -0.0009; sh.updateProjectionMatrix(); }
    const y = up(x, z - r * 2), q = Math.max(1, e / 45); x += veer(z - r * 2); sun.target.position.set(x, y, z - r * 2); sun.position.set(x - 40 * q, y + 34 * q, z - r * 2 + 24 * q);
  }
  function setQuality(level) {
    const size=[512,1024,2048][level];
    if(sun.shadow.mapSize.x===size)return;
    sun.shadow.mapSize.set(size,size);
    sun.shadow.map?.dispose();sun.shadow.map=null;
    sun.shadow.mapPass?.dispose();sun.shadow.mapPass=null;
    sun.shadow.needsUpdate=true;
  }
  return { spray, puff, cloud, burst, update, setQuality };
}
