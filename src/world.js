// Scenery, light, water, sand trails and particles.
import * as THREE from 'three';
import { part, build, setSurf, box } from './props.js';
import { surface, sandTex } from './look.js';
import { scan } from './models.js';

// Sand with scanned ripples close up and long drifts further out, going dark and glossy where the sea reaches.
function sandMaterial(L, time) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, envMapIntensity: 0.7 });
  m.onBeforeCompile = sh => { sh.uniforms.tSand = { value: sandTex }; sh.uniforms.uT = time;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wP;').replace('#include <project_vertex>', '#include <project_vertex>\nwP=(modelMatrix*vec4(transformed,1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 wP; uniform sampler2D tSand; uniform float uT; float wet; vec3 sN;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 s1=texture2D(tSand,wP.xz*.19).rgb,s2=texture2D(tSand,wP.zx*.043+.37).rgb,s3=texture2D(tSand,wP.xz*.9).rgb; diffuseColor.rgb*=mix(1.,s1.r*2.,.55)*mix(1.,s2.r*2.,.45)*mix(1.,s3.r*2.,.3);
        wet=smoothstep(-4.2,-.4,wP.z-(${L.sea}.+sin(wP.x*.3)*.5+sin(wP.x*.11+1.)*.8)); diffuseColor.rgb*=mix(1.,.5,wet); sN=vec3((s1.gb*2.-1.)*1.5+(s2.gb*2.-1.)*1.2+(s3.gb*2.-1.)*.8,0.)*(1.-wet*.8);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(.95,.16,wet);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(normal+(viewMatrix*vec4(sN.x,0.,-sN.y,0.)).xyz);'); };
  return m;
}

export function createWorld(scene, L) {
  scene.fog = new THREE.Fog(0xb9cbdc, 90, 420);
  const sun = new THREE.DirectionalLight(0xffcf98, 4.6);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 2.5; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);

  const time = { value: 0 };
  // Sand, with a canvas laid over it that the ball draws its trail into.
  const SW = 100, SD = 52, cz = -6, PX = 10;
  const sand = new THREE.PlaneGeometry(300, 90, 110, 40), sp = sand.attributes.position, sc = new Float32Array(sp.count * 3), a = new THREE.Color(0xf0d2a0), b = new THREE.Color(0xe6c28c), c = new THREE.Color();
  for (let i = 0; i < sp.count; i++) { c.lerpColors(a, b, 0.5 + 0.5 * Math.sin(i * 12.9898) * Math.cos(sp.getX(i) * 0.4 + sp.getY(i) * 0.7)); c.toArray(sc, i * 3); }
  for (let i = 0; i < sp.count; i++) sp.setZ(i, -THREE.MathUtils.clamp((11 - sp.getY(i) - L.sea - 1.5) * 0.3, 0, 4)); sand.computeVertexNormals(); // the sea bed falls away
  sand.setAttribute('color', new THREE.BufferAttribute(sc, 3));
  const sandM = new THREE.Mesh(sand, sandMaterial(L, time)); sandM.rotation.x = -Math.PI / 2; sandM.position.set(0, -0.02, 11); sandM.receiveShadow = true; scene.add(sandM);
  const cv = document.createElement('canvas'); cv.width = SW * PX; cv.height = SD * PX; const cx = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter;
  const trail = new THREE.Mesh(new THREE.PlaneGeometry(SW, SD), new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, roughness: 1 }));
  trail.rotation.x = -Math.PI / 2; trail.position.set(0, -0.005, cz); trail.receiveShadow = true; scene.add(trail);
  let lx = null, lz = null, dirty = false, frame = 0;
  const draw = (x, z, r, on) => {
    if (!on || lx === null) { lx = x; lz = z; return; }
    if (Math.hypot(x - lx, z - lz) < 0.12) return;
    const u = v => (v + SW / 2) * PX, w = v => (v - cz + SD / 2) * PX;
    const ln = (o, col, wd) => { cx.strokeStyle = col; cx.lineWidth = wd; cx.beginPath(); cx.moveTo(u(lx) + o[0], w(lz) + o[1]); cx.lineTo(u(x) + o[0], w(z) + o[1]); cx.stroke(); };
    cx.lineCap = 'butt'; const wd = Math.max(2.5, r * PX * 0.95);
    ln([-wd * 0.12, -wd * 0.12], 'rgba(255,240,214,.10)', wd * 1.3); ln([0, 0], 'rgba(112,78,48,.17)', wd);
    lx = x; lz = z; dirty = true;
  };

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
      c+=vec3(.55,.70,.92)*F*.8+vec3(1.,.78,.5)*sp*5.; c=mix(c,vec3(.92,.94,.95),foam*.92); gl_FragColor=vec4(c,clamp(.42+d*.16+foam,0.,.985)); }` }));
  sea.rotation.x = -Math.PI / 2; sea.position.set(0, 0.03, 65); scene.add(sea);

  // ---- Sea wall, scanned rocks, pines and the mountains
  const fb = (x, y) => { let s = 0, a = 1, f = 1; for (let o = 0; o < 6; o++) { const n = Math.sin(x * f * 1.7 + Math.sin(y * f * 1.3 + o * 2.1) * 1.4 + o * 5.3) * Math.cos(y * f * 1.9 + Math.sin(x * f * 1.1 + o) * 1.2 + o * 3.7); s += a * (1 - Math.abs(n)); a *= 0.48; f *= 2.07; } return s / 1.9; };
  { const g = new THREE.PlaneGeometry(520, 150, 230, 70); g.rotateX(-Math.PI / 2); g.translate(0, 0, -150); const p = g.attributes.position, col = new Float32Array(p.count * 3), rockC = new THREE.Color(0x4f4d55), rock2 = new THREE.Color(0x776c68), snow = new THREE.Color(0xf7f6fa), k = new THREE.Color();
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), rise = THREE.MathUtils.smoothstep(-z, 78, 150), peak = 0.55 + 0.45 * Math.sin(x * 0.021 + 1.2) * Math.sin(x * 0.047 + 0.3); p.setY(i, rise * (Math.pow(fb(x * 0.017, z * 0.021), 1.7) * 62 * peak + (fb(x * 0.11, z * 0.12) - 0.5) * 9 + 6) - 1.5); }
    g.computeVertexNormals(); const nn = g.attributes.normal; for (let i = 0; i < p.count; i++) { const h = p.getY(i), up = nn.getY(i), s = THREE.MathUtils.smoothstep(up + h * 0.0035 + Math.sin(i * 7.7) * 0.03, 0.8, 0.92); k.lerpColors(rockC, rock2, 0.5 + 0.5 * Math.sin(h * 0.9 + p.getX(i) * 0.2)).lerp(snow, s).toArray(col, i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); const m = new THREE.Mesh(g, surface({ vertexColors: true, rough: 0.95 })); g.setAttribute('surf', new THREE.BufferAttribute(new Float32Array(p.count).fill(4), 1)); scene.add(m); }
  const solid = [], wx = 60 - L.gap; setSurf(4);
  const pine = (x, z, s) => { solid.push(part(new THREE.CylinderGeometry(0.12, 0.2, 1.2, 7), 0x6d4630, x, 0.5 * s, z, 0, 0, 0, s, s, s)); for (let t = 0; t < 6; t++) { const R = 1.45 * (1 - t / 6.6), g = new THREE.ConeGeometry(R, 1.15, 22, 2, true), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const e = (0.58 - p.getY(i)) / 1.15, j = i % 23; const f = 1 + e * 0.32 * (j % 2 ? 1 : -1) * (0.7 + 0.3 * Math.sin(j * 5 + t)); p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f); p.setY(i, p.getY(i) - e * (j % 2 ? 0.2 : 0)); } g.computeVertexNormals(); solid.push(part(g, (i => (i % 3 ? 0x24523f : 0xf3f5fa)), x, (1.35 + t * 0.62) * s, z, 0, t, 0, s, s, s)); } };
  for (const s of [-1, 1]) {
    solid.push(part(box(wx, 2.4, 1.6), 0xe6d2b8, s * (L.gap + wx / 2), 1.2, L.wall - 0.8), part(box(wx + 0.2, 0.28, 2.1), 0xf6ead6, s * (L.gap + wx / 2), 2.52, L.wall - 0.8), part(box(1.7, 4.1, 1.7), 0xe6d2b8, s * (L.gap + 0.85), 2.05, L.wall - 0.8), part(box(2.05, 0.26, 2.05), 0xf6ead6, s * (L.gap + 0.85), 4.2, L.wall - 0.8), part(new THREE.SphereGeometry(0.72, 24, 16), 0xf6ead6, s * (L.gap + 0.85), 4.95, L.wall - 0.8));
    for (let i = 0; i < 17; i++) pine(s * (L.gap + 3 + i * 3.1 + Math.sin(i * 7) * 0.8), L.wall - 6 - (i * 5 % 11), 0.85 + (i * 3 % 5) * 0.16);
  }
  solid.push(part(new THREE.PlaneGeometry(260, 70, 40, 12), 0xf7f6fa, 0, 0.04, L.wall - 37, -Math.PI / 2));
  const sm = new THREE.Mesh(build(solid, false), surface({ vertexColors: true, rough: 0.9, side: THREE.DoubleSide })); sm.castShadow = sm.receiveShadow = true; scene.add(sm); setSurf(0);
  // Scanned boulders pile up into headlands either side.
  const inst = (g, list, mat) => { const m = new THREE.InstancedMesh(g, mat, list.length), o = new THREE.Object3D(); list.forEach(([x, y, z, s, ry, rx = 0, sy = s], i) => { o.position.set(x, y, z); o.rotation.set(rx, ry, 0); o.scale.set(s, sy, s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m; };
  const rm = surface({ vertexColors: true }), A = [], B = [], C = [];
  for (const s of [-1, 1]) for (let i = 0; i < 16; i++) { const z = L.wall + 1 + i * 3.7, k = 1 + (i * 7 % 5) * 0.16; A.push([s * (L.half + 3.4 + (i % 3) * 1.1), -0.6, z, 1.25 * k, i * 1.9, 0, 2.1 * k]); B.push([s * (L.half + 7.5), 0.8, z + 1.6, 1.7 * k, i * 2.7, 0, 3.2 * k]); if (i % 2) C.push([s * (L.half + 1.2 + (i % 3) * 0.4), -0.15, z + 0.7, 0.42 + (i % 4) * 0.1, i * 3.1]); }
  inst(scan('namaqualand_boulder_02', 6.5), A, rm); inst(scan('namaqualand_boulder_05', 6), B, rm); inst(scan('namaqualand_boulder_05', 4), C, rm);
  // Dune grass along the edges
  { const pos = [], nor = [], col = [], k = new THREE.Color(); for (let b = 0; b < 26; b++) { const a = b * 2.4, r0 = 0.05 + (b % 5) * 0.035, h = 0.45 + (b * 7 % 9) * 0.06, lean = 0.12 + (b % 4) * 0.1, w = 0.013, cx = Math.cos(a), sz = Math.sin(a), at = t => [cx * (r0 + lean * t * t * 1.5), h * t - 0.12 * t * t * lean * 3, sz * (r0 + lean * t * t * 1.5)]; for (let s = 0; s < 4; s++) { const p0 = at(s / 4), p1 = at((s + 1) / 4), w0 = w * (1 - s / 4), w1 = w * (1 - (s + 1) / 4), q = (p, w) => [p[0] - sz * w, p[1], p[2] + cx * w]; for (const v of [q(p0, w0), q(p0, -w0), q(p1, w1), q(p1, w1), q(p0, -w0), q(p1, -w1)]) { pos.push(...v); nor.push(cx * 0.4, 0.9, sz * 0.4); k.set(b % 3 ? 0x8f9a4e : 0xc9b56a).multiplyScalar(0.45 + 0.55 * v[1] / h).toArray(col, col.length); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); const list = []; for (let i = 0; i < 210; i++) { const h1 = Math.abs(Math.sin(i * 12.9)), h2 = Math.abs(Math.sin(i * 78.2)), side = i % 3; if (side === 0) { const x = (h1 * 2 - 1) * L.half; if (Math.abs(x) < L.gap + 1.5) continue; list.push([x, 0, L.wall + 0.5 + h2 * h2 * 3, 1 + h1 * 0.9, i]); } else list.push([(side === 1 ? -1 : 1) * (L.half + 0.6 - h1 * h1 * 3), 0, L.wall + h2 * (L.sea - L.wall - 5), 0.9 + h1 * 0.9, i]); }
    inst(g, list, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 })); }

  // Particles
  const N = 560, pts = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ emissive: 0x332211 }), N), ps = Array.from({ length: N }, () => ({ life: 0 }));
  pts.frustumCulled = false; scene.add(pts); let pi = 0; const m = new THREE.Matrix4(), col = new THREE.Color(), pq = new THREE.Quaternion(), pv = new THREE.Vector3(), psv = new THREE.Vector3();
  for (let i = 0; i < N; i++) { pts.setMatrixAt(i, m.makeScale(0, 0, 0)); pts.setColorAt(i, col.set(0xffffff)); }
  function puff(x, y, z, n, size, power, colors) {
    if (n < 30) cloud(x, y, z, Math.max(1, Math.round(n / 5)), size * 1.6, power * 0.35, [colors[0]], 0.5); n *= 2; // haze plus flying grains
    while (n-- > 0) { const p = ps[pi], t = Math.random() * 6.28, s = Math.random() * power; p.x = x; p.y = y; p.z = z; p.vx = Math.cos(t) * s; p.vz = Math.sin(t) * s; p.vy = power * (0.5 + Math.random()); p.g = 9; p.drag = 0; p.s = size * 0.3 * (0.5 + Math.random()); p.life = p.max = 0.5 + Math.random() * 0.5; pts.setColorAt(pi, col.set(colors[Math.random() * colors.length | 0])); pi = (pi + 1) % N; }
    pts.instanceColor.needsUpdate = true;
  }
  // Slow, hanging clouds (dust, smoke, steam) and firework bursts.
  const SM = 170, sg = new THREE.InstancedBufferGeometry(), sq = new THREE.PlaneGeometry(1, 1); sg.index = sq.index; sg.setAttribute('position', sq.attributes.position); const sa = new THREE.InstancedBufferAttribute(new Float32Array(SM * 4), 4), sc2 = new THREE.InstancedBufferAttribute(new Float32Array(SM * 4), 4); sg.setAttribute('at', sa); sg.setAttribute('tint', sc2);
  const smoke = Array.from({ length: SM }, () => ({ life: 0 })); let si = 0;
  const soft = new THREE.Mesh(sg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: `attribute vec4 at,tint; varying vec2 u; varying vec4 c; varying float s; void main(){ u=position.xy; c=tint; s=float(gl_InstanceID)*1.7; vec4 p=viewMatrix*vec4(at.xyz,1.); float a=s+at.y*.4; p.xy+=mat2(cos(a),-sin(a),sin(a),cos(a))*position.xy*at.w; gl_Position=projectionMatrix*p; }`,
    fragmentShader: `varying vec2 u; varying vec4 c; varying float s; float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){ vec2 p=u*4.+s*7.; float f=n(p)*.5+n(p*2.2)*.3+n(p*4.7)*.2; float a=smoothstep(.5,.08,length(u)+(f-.5)*.34)*c.a; if(a<.01) discard; gl_FragColor=vec4(c.rgb*(.72+f*.5+u.y*.0),a); }` })); soft.frustumCulled = false; soft.renderOrder = 6; soft.userData.noInk = true; scene.add(soft);
  function cloud(x, y, z, n, size, spread, colors, rise = 1) {
    while (n-- > 0) { const p = smoke[si], t = Math.random() * 6.28, s = Math.sqrt(Math.random()) * spread; si = (si + 1) % SM; p.x = x + Math.cos(t) * s * 0.4; p.y = y; p.z = z + Math.sin(t) * s * 0.4; p.vx = Math.cos(t) * s * 0.7; p.vz = Math.sin(t) * s * 0.7; p.vy = rise * (0.5 + Math.random() * 0.8); p.s = size * (2.4 + Math.random() * 2.2); p.life = p.max = 1.3 + Math.random() * 1.6; col.set(colors[Math.random() * colors.length | 0]); p.r = col.r; p.g = col.g; p.b = col.b; }
  }
  function burst(x, y, z, size, power, color) {
    for (let i = 0; i < 42; i++) { const p = ps[pi], a = i * 2.4, h = 1 - (i + 0.5) / 21, q = Math.sqrt(1 - h * h), s = power * (0.85 + Math.random() * 0.3); p.x = x; p.y = y; p.z = z; p.vx = Math.cos(a) * q * s; p.vy = h * s; p.vz = Math.sin(a) * q * s; p.g = 2.5; p.drag = 1.8; p.s = size; p.life = p.max = 1 + Math.random() * 0.6; pts.setColorAt(pi, col.set(i % 5 ? color : 0xffffff).multiplyScalar(7)); pi = (pi + 1) % N; }
    pts.instanceColor.needsUpdate = true;
  }
  function update(dt, x, z, r, cam) {
    time.value += dt; frame++;
    if (dirty && frame % 3 === 0) { tex.needsUpdate = true; dirty = false; }
    for (let i = 0; i < N; i++) { const p = ps[i]; if (p.life <= 0) continue; p.life -= dt; p.vy -= p.g * dt; if (p.drag) { const k = 1 - p.drag * dt; p.vx *= k; p.vy *= k; p.vz *= k; } p.x += p.vx * dt; p.y = Math.max(0.02, p.y + p.vy * dt); p.z += p.vz * dt; pts.setMatrixAt(i, m.compose(pv.set(p.x, p.y, p.z), pq, psv.setScalar(Math.max(0, p.s * p.life / p.max)))); }
    pts.instanceMatrix.needsUpdate = true;
    { for (let i = 0; i < SM; i++) { const p = smoke[i]; if (p.life <= 0) { sa.setW(i, 0); continue; } p.life -= dt; const k = 1 - Math.max(0, p.life) / p.max, dr = 1 - 1.3 * dt; p.vx *= dr; p.vz *= dr; p.x += (p.vx + 0.5) * dt; p.y += p.vy * dt; p.z += p.vz * dt; sa.setXYZW(i, p.x, p.y, p.z, p.s * (0.45 + k * 1.3)); sc2.setXYZW(i, p.r, p.g, p.b, 0.42 * Math.min(1, k * 6) * (1 - k)); } sa.needsUpdate = sc2.needsUpdate = true; }
    const e = 9 + r * 9, sh = sun.shadow.camera;
    if (Math.abs(sh.right - e) > e * 0.04) { sh.left = sh.bottom = -e; sh.right = sh.top = e; sh.near = 1; sh.far = 160; sh.updateProjectionMatrix(); }
    sun.target.position.set(x, 0, z - r * 2); sun.position.set(x - 40, 34, z - r * 2 + 24);
  }
  return { update, draw, puff, cloud, burst };
}
