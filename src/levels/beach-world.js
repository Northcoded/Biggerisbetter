// Scenery, light, water, sand trails and particles.
import * as THREE from 'three';
import { part, build, setSurf, box, cyl } from '../props.js';
import { surface , PHONE } from '../look.js';
import { createGround } from '../ground.js';
import { toy, hero } from '../models.js';

export function createWorld(scene, L, renderer) {
  scene.fog = new THREE.Fog(0xd5e6e6, 80, 420);
  const sun = new THREE.DirectionalLight(0xfff0dc, 3.1);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 3; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);

  const time = { value: 0 };
  const ground = createGround(scene, renderer, L, time);

  // Sea with rolling foam
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(320, 110, 90, 50), new THREE.ShaderMaterial({ transparent: true, uniforms: { t: time },
    vertexShader: `uniform float t; varying vec3 w; void main(){ vec4 p=modelMatrix*vec4(position,1.); float d=smoothstep(0.,14.,p.z-${L.sea}.);
      p.y+=d*(sin(p.x*.35+t*1.2)*.16+sin(p.z*.6-t*1.6)*.2); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }`,
    fragmentShader: `uniform float t; varying vec3 w;
      float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      float fb(vec2 p){ return n(p)*.5+n(p*2.1+3.)*.28+n(p*4.3+7.)*.15+n(p*8.7)*.07; }
      void main(){ float edge=${L.sea}.+sin(w.x*.3)*.5+sin(w.x*.11+1.)*.8+sin(t*.75)*.9+(fb(w.xz*.8)-.5)*.9; float d=w.z-edge; if(d<0.) discard;
      vec3 V=normalize(cameraPosition-w); vec2 q=w.xz; float H0=fb(q*.9+vec2(t*.35,-t*.5))+fb(q*2.3-vec2(t*.5,t*.3))*.5; vec2 e=vec2(.06,0.);
      float Hx=fb((q+e.xy)*.9+vec2(t*.35,-t*.5))+fb((q+e.xy)*2.3-vec2(t*.5,t*.3))*.5,Hz=fb((q+e.yx)*.9+vec2(t*.35,-t*.5))+fb((q+e.yx)*2.3-vec2(t*.5,t*.3))*.5;
      vec3 N=normalize(vec3((H0-Hx)*3.2,1.,(H0-Hz)*3.2)); float F=.03+.97*pow(1.-max(dot(N,V),0.),5.);
      vec3 sun=normalize(vec3(-.55,.62,.38)); float sp=pow(max(dot(reflect(-sun,N),V),0.),220.);
      vec3 shallow=vec3(.10,.44,.41),deep=vec3(.005,.11,.18); vec3 c=mix(shallow,deep,smoothstep(0.,15.,d));
      float lace=fb(q*1.5+vec2(t*.2,0.)); float band=smoothstep(.9,.0,abs(d-.35))+smoothstep(1.1,.0,abs(d-3.4-sin(t*.6+w.x*.2)*.9))*.75+smoothstep(1.,.0,abs(d-8.-sin(t*.5+w.x*.13)*1.2))*.45; float foam=smoothstep(.62,.86,band*.62+lace*.62);
      c+=vec3(.55,.70,.92)*F*.8+vec3(1.,.78,.5)*sp*5.; c=mix(c,vec3(.92,.94,.95),foam*.92); gl_FragColor=vec4(c,clamp(.42+d*.16+foam,0.,.985));
#include <tonemapping_fragment>
#include <colorspace_fragment>
 }` }));
  sea.rotation.x = -Math.PI / 2; sea.position.set(0, 0.03, 65); scene.add(sea);

  // ---- Sea wall, and the seaside town behind it
  const solid = [], wx = 60 - L.gap, bx = (x, y, z) => new THREE.BoxGeometry(x, y, z), put = (g, c, x, y, z, rx, ry, rz) => solid.push(part(g, c, x, y, z, rx, ry, rz));
  { const g = new THREE.PlaneGeometry(420, 120, 90, 26); g.rotateX(-Math.PI / 2); g.translate(0, 0, L.wall - 88); const p = g.attributes.position, C = new Float32Array(p.count * 3), a = new THREE.Color(0x7f9a55), b = new THREE.Color(0xa9b06c), k = new THREE.Color(); // green hills
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), h = THREE.MathUtils.smoothstep(-z, 62, 130) * (13 + 9 * Math.sin(x * 0.021 + 1) + 5 * Math.sin(x * 0.053 + z * 0.03) + 2 * Math.sin(x * 0.13 + z * 0.09)); p.setY(i, h - 0.05); k.lerpColors(a, b, 0.5 + 0.5 * Math.sin(x * 0.17 + z * 0.23) * Math.sin(z * 0.11)).toArray(C, i * 3); }
    g.computeVertexNormals(); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })); m.receiveShadow = true; scene.add(m); }
  setSurf(4); const W0 = L.wall;
  put(bx(260, 0.1, 7), 0xe3d3bd, 0, 0.0, W0 - 5); put(bx(260, 0.16, 0.4), 0xf3eadb, 0, 0.03, W0 - 8.6); put(bx(260, 0.06, 8), 0x6d6a6c, 0, -0.02, W0 - 12.6); put(bx(260, 0.12, 3.4), 0xd9c8b2, 0, 0.0, W0 - 18.3);
  setSurf(0); for (let i = -20; i <= 20; i++) put(bx(2.2, 0.02, 0.18), 0xf4efe2, i * 5, 0.03, W0 - 12.6);
  // The street: four characters, repainted so no two neighbours match.
  { const H = { h_pink: [11.5, 0.965, [0, 0.62, 0.42, 0.12]], h_chippy: [8.4, 0.33, [0, 0.72, 0.5]], h_hotel: [14.5, 0.125, [0, 0.84]], h_blue: [13, 0.58, [0, 0.36, 0.55, 0.78]] }, row = ['h_blue', 'h_pink', 'h_chippy', 'h_pink', 'h_blue', 'h_hotel', 'h_pink', 'h_chippy', 'h_blue', 'h_pink'], at = {}, seen = {}; let x = -76;
    for (let i = 0; x < 76; i++) { const n = row[i % row.length], [h, wall, looks] = H[n], g = at[n]?.g || hero(n, h, true), w = g.boundingBox.max.x * 2, k = 0.94 + Math.abs(Math.sin(i * 7.3)) * 0.12, l = at[n] ||= { g, list: [], paint: [] }; seen[n] = (seen[n] ?? -1) + 1; l.list.push([x + w * k / 2, 0, W0 - 20 - g.boundingBox.max.z * k, k]); l.paint.push(wall, looks[seen[n] % looks.length]); x += w * k + (i % 5 === 4 ? 1.6 : 0.05); }
    const mat = surface({ vertexColors: true, repaint: true }); for (const n in at) { const { g, list, paint } = at[n]; g.setAttribute('paint', new THREE.InstancedBufferAttribute(new Float32Array(paint), 2)); const m = new THREE.InstancedMesh(g, mat, list.length), M = new THREE.Matrix4(); list.forEach(([a, b, c, k], i) => m.setMatrixAt(i, M.makeScale(k, k, k).setPosition(a, b, c))); m.receiveShadow = true; m.computeBoundingSphere(); scene.add(m); } }
  setSurf(0); for (let i = -7; i <= 7; i++) { if (!i) continue; const x = i * 8.5; put(cyl(0.05, 0.08, 4.4, 8), 0x3d5a58, x, 2.2, W0 - 8); put(cyl(0.16, 0.24, 0.35, 8), 0x3d5a58, x, 0.18, W0 - 8); put(new THREE.SphereGeometry(0.24, 12, 8), 0xfff3d6, x, 4.55, W0 - 8); }
  setSurf(4);
  for (const s of [-1, 1]) {
    solid.push(part(box(wx, 2.4, 1.6), 0xe6d2b8, s * (L.gap + wx / 2), 1.2, L.wall - 0.8), part(box(wx + 0.2, 0.28, 2.1), 0xf6ead6, s * (L.gap + wx / 2), 2.52, L.wall - 0.8), part(box(1.7, 4.1, 1.7), 0xe6d2b8, s * (L.gap + 0.85), 2.05, L.wall - 0.8), part(box(2.05, 0.26, 2.05), 0xf6ead6, s * (L.gap + 0.85), 4.2, L.wall - 0.8), part(new THREE.SphereGeometry(0.72, 24, 16), 0xf6ead6, s * (L.gap + 0.85), 4.95, L.wall - 0.8));
  }
  const sm = new THREE.Mesh(build(solid, false), surface({ vertexColors: true, rough: 0.9, side: THREE.DoubleSide })); sm.castShadow = sm.receiveShadow = true; scene.add(sm); setSurf(0);
  // Boulders pile up into headlands either side.
  const inst = (g, list, mat) => { const m = new THREE.InstancedMesh(g, mat, list.length), o = new THREE.Object3D(); list.forEach(([x, y, z, s, ry, rx = 0, sy = s], i) => { o.position.set(x, y, z); o.rotation.set(rx, ry, 0); o.scale.set(s, sy, s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.castShadow = !PHONE; m.receiveShadow = true; m.computeBoundingSphere(); scene.add(m); return m; };
  const rm = surface({ vertexColors: true }), A = [], B = [], C = [];
  inst(build([toy('palm_far')]), Array.from({ length: 12 }, (_, i) => [(i - 5.5) * 11 + Math.sin(i * 5) * 2, 0, W0 - 6.6, 1 + (i % 3) * 0.12, i * 1.9]).filter(p => Math.abs(p[0]) > L.gap + 2).map(p => [p[0], p[4] > 0 ? 3 * p[3] : 3, p[2], p[3], p[4]]), surface({ vertexColors: true, side: THREE.DoubleSide }));
  { const cars = inst(toy('car_far'), [-34, -21, 16, 29, 44].map((x, i) => [x, 0, W0 - 15.2, 1, Math.PI / 2 + (i % 2) * Math.PI]), rm); for (let i = 0; i < 5; i++) cars.setColorAt(i, new THREE.Color([0x4aa8b8, 0xf2705a, 0xffc02e, 0xa6dcc2, 0xf58fb0][i])); }
  for (const s of [-1, 1]) for (let i = 0; i < 16; i++) { const z = L.wall + 1 + i * 3.7, k = 1 + (i * 7 % 5) * 0.16; A.push([s * (L.half + 3.4 + (i % 3) * 1.1), -0.6, z, 1.25 * k, i * 1.9, 0, 2.1 * k]); B.push([s * (L.half + 7.5), 0.8, z + 1.6, 1.7 * k, i * 2.7, 0, 3.2 * k]); if (i % 2) C.push([s * (L.half + 1.2 + (i % 3) * 0.4), -0.15, z + 0.7, 0.42 + (i % 4) * 0.1, i * 3.1]); }
  inst(toy('rock_far', 3.4), A, rm); inst(toy('rock2_far', 2.4), B, rm); inst(toy('rock', 2.1), C, rm);
  // Dune grass along the edges
  { const pos = [], nor = [], col = [], k = new THREE.Color(); for (let b = 0; b < 26; b++) { const a = b * 2.4, r0 = 0.05 + (b % 5) * 0.035, h = 0.45 + (b * 7 % 9) * 0.06, lean = 0.12 + (b % 4) * 0.1, w = 0.013, cx = Math.cos(a), sz = Math.sin(a), at = t => [cx * (r0 + lean * t * t * 1.5), h * t - 0.12 * t * t * lean * 3, sz * (r0 + lean * t * t * 1.5)]; for (let s = 0; s < 4; s++) { const p0 = at(s / 4), p1 = at((s + 1) / 4), w0 = w * (1 - s / 4), w1 = w * (1 - (s + 1) / 4), q = (p, w) => [p[0] - sz * w, p[1], p[2] + cx * w]; for (const v of [q(p0, w0), q(p0, -w0), q(p1, w1), q(p1, w1), q(p0, -w0), q(p1, -w1)]) { pos.push(...v); nor.push(cx * 0.4, 0.9, sz * 0.4); k.set(b % 3 ? 0x8f9a4e : 0xc9b56a).multiplyScalar(0.45 + 0.55 * v[1] / h).toArray(col, col.length); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); const list = []; for (let i = 0; i < 210; i++) { const h1 = Math.abs(Math.sin(i * 12.9)), h2 = Math.abs(Math.sin(i * 78.2)), side = i % 3; if (side === 0) { const x = (h1 * 2 - 1) * L.half; if (Math.abs(x) < L.gap + 1.5) continue; list.push([x, 0, L.wall + 0.5 + h2 * h2 * 3, 1 + h1 * 0.9, i]); } else list.push([(side === 1 ? -1 : 1) * (L.half + 0.6 - h1 * h1 * 3), 0, L.wall + h2 * (L.sea - L.wall - 5), 0.9 + h1 * 0.9, i]); }
    inst(g, list, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 })); }

  // Particles
  const N = PHONE ? 700 : 1100, pts = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ emissive: 0x332211 }), N), ps = Array.from({ length: N }, () => ({ life: 0 }));
  pts.frustumCulled = false; scene.add(pts); let pi = 0; const m = new THREE.Matrix4(), col = new THREE.Color(), pq = new THREE.Quaternion(), pv = new THREE.Vector3(), psv = new THREE.Vector3();
  for (let i = 0; i < N; i++) { pts.setMatrixAt(i, m.makeScale(0, 0, 0)); pts.setColorAt(i, col.set(0xffffff)); }
  function puff(x, y, z, n, size, power, colors) {
    if (n < 30) cloud(x, y, z, Math.max(1, Math.round(n / 5)), size * 1.6, power * 0.35, [colors[0]], 0.5); n *= 2; // haze plus flying grains
    while (n-- > 0) { const p = ps[pi], t = Math.random() * 6.28, s = Math.random() * power; p.x = x; p.y = y; p.z = z; p.vx = Math.cos(t) * s; p.vz = Math.sin(t) * s; p.vy = power * (0.5 + Math.random()); p.g = 9; p.drag = 0; p.s = size * 0.3 * (0.5 + Math.random()); p.life = p.max = 0.5 + Math.random() * 0.5; pts.setColorAt(pi, col.set(colors[Math.random() * colors.length | 0])); pi = (pi + 1) % N; }
    pts.instanceColor.needsUpdate = true;
  }
  // One clod of sand with somewhere to be.
  const GRAIN = [0xf0d8b0, 0xe3c7a0, 0xf6e3bd].map(c => new THREE.Color(c));
  function spray(x, y, z, vx, vy, vz, size, color) { const p = ps[pi]; p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.g = 13; p.drag = 0; p.s = size * (0.6 + Math.random() * 0.9); p.life = p.max = 0.7 + Math.random() * 0.5; pts.setColorAt(pi, color ? col.set(color).multiplyScalar(2.2) : GRAIN[Math.random() * 3 | 0]); pi = (pi + 1) % N; pts.instanceColor.needsUpdate = true; }
  // Slow, hanging clouds (dust, smoke, steam) and firework bursts.
  const SM = 170, sg = new THREE.InstancedBufferGeometry(), sq = new THREE.PlaneGeometry(1, 1); sg.index = sq.index; sg.setAttribute('position', sq.attributes.position); const sa = new THREE.InstancedBufferAttribute(new Float32Array(SM * 4), 4), sc2 = new THREE.InstancedBufferAttribute(new Float32Array(SM * 4), 4); sg.setAttribute('at', sa); sg.setAttribute('tint', sc2);
  const smoke = Array.from({ length: SM }, () => ({ life: 0 })); let si = 0;
  const soft = new THREE.Mesh(sg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: `attribute vec4 at,tint; varying vec2 u; varying vec4 c; varying float s; void main(){ u=position.xy; c=tint; s=float(gl_InstanceID)*1.7; vec4 p=viewMatrix*vec4(at.xyz,1.); float a=s+at.y*.4; p.xy+=mat2(cos(a),-sin(a),sin(a),cos(a))*position.xy*at.w; gl_Position=projectionMatrix*p; }`,
    fragmentShader: `varying vec2 u; varying vec4 c; varying float s; float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){ vec2 p=u*4.+s*7.; float f=n(p)*.5+n(p*2.2)*.3+n(p*4.7)*.2; float a=smoothstep(.5,.08,length(u)+(f-.5)*.34)*c.a; if(a<.01) discard; gl_FragColor=vec4(c.rgb*(.72+f*.5+u.y*.0),a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
 }` })); soft.frustumCulled = false; soft.renderOrder = 6; soft.userData.noInk = true; scene.add(soft);
  function cloud(x, y, z, n, size, spread, colors, rise = 1) {
    while (n-- > 0) { const p = smoke[si], t = Math.random() * 6.28, s = Math.sqrt(Math.random()) * spread; si = (si + 1) % SM; p.x = x + Math.cos(t) * s * 0.4; p.y = y; p.z = z + Math.sin(t) * s * 0.4; p.vx = Math.cos(t) * s * 0.7; p.vz = Math.sin(t) * s * 0.7; p.vy = rise * (0.5 + Math.random() * 0.8); p.s = size * (2.4 + Math.random() * 2.2); p.life = p.max = 1.3 + Math.random() * 1.6; col.set(colors[Math.random() * colors.length | 0]); p.r = col.r; p.g = col.g; p.b = col.b; }
  }
  function burst(x, y, z, size, power, color) {
    for (let i = 0; i < 42; i++) { const p = ps[pi], a = i * 2.4, h = 1 - (i + 0.5) / 21, q = Math.sqrt(1 - h * h), s = power * (0.85 + Math.random() * 0.3); p.x = x; p.y = y; p.z = z; p.vx = Math.cos(a) * q * s; p.vy = h * s; p.vz = Math.sin(a) * q * s; p.g = 2.5; p.drag = 1.8; p.s = size; p.life = p.max = 1 + Math.random() * 0.6; pts.setColorAt(pi, col.set(i % 5 ? color : 0xffffff).multiplyScalar(7)); pi = (pi + 1) % N; }
    pts.instanceColor.needsUpdate = true;
  }
  function update(dt, x, z, r, cam) {
    time.value += dt; ground.upload();
    let activeParticles=false;
    for (let i = 0; i < N; i++) { const p = ps[i]; if (p.life <= 0) continue; activeParticles=true; p.life -= dt; p.vy -= p.g * dt; if (p.drag) { const k = 1 - p.drag * dt; p.vx *= k; p.vy *= k; p.vz *= k; } p.x += p.vx * dt; p.z += p.vz * dt; p.y += p.vy * dt; { const f = p.z < L.sea + 2 ? ground.height(p.x, p.z) + p.s * 0.3 : 0.02; if (p.y < f) { p.y = f; p.vx *= 0.7; p.vz *= 0.7; p.vy = 0; } } pts.setMatrixAt(i, m.compose(pv.set(p.x, p.y, p.z), pq, psv.setScalar(Math.max(0, p.s * p.life / p.max)))); }
    pts.visible=activeParticles; if(activeParticles)pts.instanceMatrix.needsUpdate = true;
    { let activeSmoke=false; for (let i = 0; i < SM; i++) { const p = smoke[i]; if (p.life <= 0) { sa.setW(i, 0); continue; } activeSmoke=true; p.life -= dt; const k = 1 - Math.max(0, p.life) / p.max, dr = 1 - 1.3 * dt; p.vx *= dr; p.vz *= dr; p.x += (p.vx + 0.5) * dt; p.y += p.vy * dt; p.z += p.vz * dt; sa.setXYZW(i, p.x, p.y, p.z, p.s * (0.45 + k * 1.3)); sc2.setXYZW(i, p.r, p.g, p.b, 0.42 * Math.min(1, k * 6) * (1 - k)); } soft.visible=activeSmoke; if(activeSmoke)sa.needsUpdate = sc2.needsUpdate = true; }
    const e = 9 + r * 13, sh = sun.shadow.camera;
    if (Math.abs(sh.right - e) > e * 0.04) { sh.left = sh.bottom = -e; sh.right = sh.top = e; sh.near = 1; sh.far = 160; sun.shadow.normalBias = 2 * e / sun.shadow.mapSize.x * 3.2; sun.shadow.bias = -0.0009; sh.updateProjectionMatrix(); }
    sun.target.position.set(x, 0, z - r * 2); sun.position.set(x - 40, 34, z - r * 2 + 24);
  }
  function setQuality(level) {
    const size=[512,1024,2048][level];
    if(sun.shadow.mapSize.x===size)return;
    sun.shadow.mapSize.set(size,size);
    sun.shadow.map?.dispose();sun.shadow.map=null;
    sun.shadow.mapPass?.dispose();sun.shadow.mapPass=null;
    sun.shadow.needsUpdate=true;
  }
  return { spray, update, ground, puff, cloud, burst, setQuality };
}
