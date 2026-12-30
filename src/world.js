// Scenery, light, water, sand trails and particles.
import * as THREE from 'three';
import { part, build } from './props.js';

export function createWorld(scene, L) {
  scene.fog = new THREE.Fog(0xffc79a, 45, 150);
  scene.add(new THREE.HemisphereLight(0xffe9d6, 0xd98f5c, 1.7));
  const sun = new THREE.DirectionalLight(0xffd9a0, 3.1);
  sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);

  const time = { value: 0 };
  // Sunset sky
  const sky = new THREE.Mesh(new THREE.SphereGeometry(230, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 p; void main(){ p=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 p; void main(){ float h=clamp(p.y,0.,1.);
      vec3 c=mix(vec3(1.,.72,.45),vec3(1.,.50,.44),smoothstep(0.,.16,h)); c=mix(c,vec3(.42,.36,.68),smoothstep(.12,.6,h));
      float d=distance(p,normalize(vec3(-.35,.13,-1.))); c=mix(c,vec3(1.,.94,.72),smoothstep(.085,.075,d)); c+=vec3(.35,.2,.05)*smoothstep(.6,0.,d);
      gl_FragColor=vec4(c,1.); }` }));
  scene.add(sky);

  // Sand, with a canvas laid over it that the ball draws its trail into.
  const SW = 100, SD = 52, cz = -6, PX = 10;
  const sand = new THREE.PlaneGeometry(300, 90, 110, 40), sp = sand.attributes.position, sc = new Float32Array(sp.count * 3), a = new THREE.Color(0xf6cf8d), b = new THREE.Color(0xe9b873), c = new THREE.Color();
  for (let i = 0; i < sp.count; i++) { c.lerpColors(a, b, 0.5 + 0.5 * Math.sin(i * 12.9898) * Math.cos(sp.getX(i) * 0.4 + sp.getY(i) * 0.7)); c.toArray(sc, i * 3); }
  sand.setAttribute('color', new THREE.BufferAttribute(sc, 3));
  const sandM = new THREE.Mesh(sand, new THREE.MeshLambertMaterial({ vertexColors: true })); sandM.rotation.x = -Math.PI / 2; sandM.position.set(0, -0.02, 11); sandM.receiveShadow = true; scene.add(sandM);
  const cv = document.createElement('canvas'); cv.width = SW * PX; cv.height = SD * PX; const cx = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter;
  const trail = new THREE.Mesh(new THREE.PlaneGeometry(SW, SD), new THREE.MeshLambertMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  trail.rotation.x = -Math.PI / 2; trail.position.set(0, -0.005, cz); trail.receiveShadow = true; scene.add(trail);
  let lx = null, lz = null, dirty = false, frame = 0;
  const draw = (x, z, r, on) => {
    if (!on || lx === null) { lx = x; lz = z; return; }
    if (Math.hypot(x - lx, z - lz) < 0.12) return;
    const u = v => (v + SW / 2) * PX, w = v => (v - cz + SD / 2) * PX;
    const ln = (o, col, wd) => { cx.strokeStyle = col; cx.lineWidth = wd; cx.beginPath(); cx.moveTo(u(lx) + o[0], w(lz) + o[1]); cx.lineTo(u(x) + o[0], w(z) + o[1]); cx.stroke(); };
    cx.lineCap = 'round'; const wd = Math.max(2.5, r * PX * 0.95);
    ln([-wd * 0.12, -wd * 0.12], 'rgba(255,232,180,.5)', wd * 1.12); ln([0, 0], 'rgba(205,143,82,.55)', wd);
    lx = x; lz = z; dirty = true;
  };

  // Sea with rolling foam
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(320, 110, 90, 50), new THREE.ShaderMaterial({ transparent: true, uniforms: { t: time },
    vertexShader: `uniform float t; varying vec3 w; void main(){ vec4 p=modelMatrix*vec4(position,1.); float d=smoothstep(0.,14.,p.z-${L.sea}.);
      p.y+=d*(sin(p.x*.35+t*1.2)*.16+sin(p.z*.6-t*1.6)*.2); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }`,
    fragmentShader: `uniform float t; varying vec3 w; void main(){ float edge=${L.sea}.+sin(w.x*.3)*.5+sin(w.x*.11+1.)*.8+sin(t*.75)*.9; float d=w.z-edge; if(d<0.) discard;
      vec3 c=mix(vec3(.35,.83,.78),vec3(.05,.45,.62),smoothstep(0.,16.,d));
      float s=sin(w.x*1.7+t+sin(w.z*2.1-t))*sin(w.z*2.6-t*1.3+sin(w.x*1.1)); c+=vec3(1.,.72,.45)*smoothstep(.72,.95,s)*.45;
      float f=smoothstep(.55+.2*sin(w.x*3.+t),.2,d)+smoothstep(.25,.05,abs(d-3.-sin(t*.6+w.x*.2)*.8+.25*sin(w.x*2.3)))*.7;
      gl_FragColor=vec4(mix(c,vec3(1.,.97,.9),clamp(f,0.,1.)),clamp(.55+d*.09+f,0.,.96)); }` }));
  sea.rotation.x = -Math.PI / 2; sea.position.set(0, 0.03, 65); scene.add(sea);

  // Sea wall, headlands, and the snowy mountain you're headed for
  const solid = [], W = 0xffffff, wx = 60 - L.gap;
  for (const s of [-1, 1]) {
    solid.push(part(new THREE.BoxGeometry(wx, 2.4, 1.6), 0xf2d3b0, s * (L.gap + wx / 2), 1.2, L.wall - 0.8), part(new THREE.BoxGeometry(wx, 0.3, 2.1), 0xfff1dc, s * (L.gap + wx / 2), 2.5, L.wall - 0.8), part(new THREE.CylinderGeometry(0.9, 1, 3.6, 8), 0xff7b61, s * (L.gap + 0.7), 1.8, L.wall - 0.8), part(new THREE.SphereGeometry(0.8, 10, 7), 0xfff1dc, s * (L.gap + 0.7), 4, L.wall - 0.8));
    for (let i = 0; i < 9; i++) solid.push(part(new THREE.IcosahedronGeometry(3.4 + (i * 7 % 4) * 0.7, 0), [0xd98a62, 0xc9785a, 0xe59f72][i % 3], s * (L.half + 4.6 + i % 2), 0.4 + i % 3, L.wall + 2 + i * 5.6, i, i * 2, 0));
    for (let i = 0; i < 12; i++) { const x = s * (L.gap + 2 + i * 4.2), z = L.wall - 7 - (i * 5 % 9); solid.push(part(new THREE.CylinderGeometry(0.2, 0.25, 1, 5), 0x6d4630, x, 0.5, z), part(new THREE.ConeGeometry(1.5, 2.4, 7), 0x2f7d68, x, 2, z), part(new THREE.ConeGeometry(1.1, 2, 7), W, x, 3.2, z)); }
  }
  solid.push(part(new THREE.BoxGeometry(200, 0.1, 60), 0xfdf6f5, 0, 0, L.wall - 32));
  [[-55, 34, 38], [-20, 52, 48], [22, 42, 42], [60, 56, 52], [100, 36, 44], [-98, 46, 50]].forEach(([x, h, r], i) => solid.push(part(new THREE.ConeGeometry(r, h, 6), 0xa777a0, x, h / 2 - 2, -125, 0, i, 0), part(new THREE.ConeGeometry(r * 0.52, h * 0.52, 6), 0xfff3ee, x, h * 0.75 - 1.6, -124.6, 0, i, 0)));
  const sm = new THREE.Mesh(build(solid, false), new THREE.MeshLambertMaterial({ vertexColors: true })); sm.castShadow = sm.receiveShadow = true; scene.add(sm);

  // Particles
  const N = 560, pts = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial({ emissive: 0x332211 }), N), ps = Array.from({ length: N }, () => ({ life: 0 }));
  pts.frustumCulled = false; scene.add(pts); let pi = 0; const m = new THREE.Matrix4(), col = new THREE.Color(), pq = new THREE.Quaternion(), pv = new THREE.Vector3(), psv = new THREE.Vector3();
  for (let i = 0; i < N; i++) { pts.setMatrixAt(i, m.makeScale(0, 0, 0)); pts.setColorAt(i, col.set(W)); }
  function puff(x, y, z, n, size, power, colors) {
    while (n-- > 0) { const p = ps[pi], t = Math.random() * 6.28, s = Math.random() * power; p.x = x; p.y = y; p.z = z; p.vx = Math.cos(t) * s; p.vz = Math.sin(t) * s; p.vy = power * (0.5 + Math.random()); p.g = 9; p.drag = 0; p.s = size * (0.5 + Math.random()); p.life = p.max = 0.5 + Math.random() * 0.5; pts.setColorAt(pi, col.set(colors[Math.random() * colors.length | 0])); pi = (pi + 1) % N; }
    pts.instanceColor.needsUpdate = true;
  }
  // Slow, hanging clouds (dust, smoke, steam) and firework bursts.
  function cloud(x, y, z, n, size, spread, colors, rise = 1) {
    while (n-- > 0) { const p = ps[pi], t = Math.random() * 6.28, s = Math.sqrt(Math.random()) * spread; p.x = x + Math.cos(t) * s * 0.4; p.y = y; p.z = z + Math.sin(t) * s * 0.4; p.vx = Math.cos(t) * s; p.vz = Math.sin(t) * s; p.vy = rise * (0.6 + Math.random()); p.g = -0.4; p.drag = 1.6; p.s = size * (0.5 + Math.random()); p.life = p.max = 0.9 + Math.random() * 1.1; pts.setColorAt(pi, col.set(colors[Math.random() * colors.length | 0])); pi = (pi + 1) % N; }
    pts.instanceColor.needsUpdate = true;
  }
  function burst(x, y, z, size, power, color) {
    for (let i = 0; i < 42; i++) { const p = ps[pi], a = i * 2.4, h = 1 - (i + 0.5) / 21, q = Math.sqrt(1 - h * h), s = power * (0.85 + Math.random() * 0.3); p.x = x; p.y = y; p.z = z; p.vx = Math.cos(a) * q * s; p.vy = h * s; p.vz = Math.sin(a) * q * s; p.g = 2.5; p.drag = 1.8; p.s = size; p.life = p.max = 1 + Math.random() * 0.6; pts.setColorAt(pi, col.set(i % 5 ? color : 0xffffff)); pi = (pi + 1) % N; }
    pts.instanceColor.needsUpdate = true;
  }
  function update(dt, x, z, r, cam) {
    time.value += dt; frame++;
    if (dirty && frame % 3 === 0) { tex.needsUpdate = true; dirty = false; }
    for (let i = 0; i < N; i++) { const p = ps[i]; if (p.life <= 0) continue; p.life -= dt; p.vy -= p.g * dt; if (p.drag) { const k = 1 - p.drag * dt; p.vx *= k; p.vy *= k; p.vz *= k; } p.x += p.vx * dt; p.y = Math.max(0.02, p.y + p.vy * dt); p.z += p.vz * dt; pts.setMatrixAt(i, m.compose(pv.set(p.x, p.y, p.z), pq, psv.setScalar(Math.max(0, p.s * p.life / p.max)))); }
    pts.instanceMatrix.needsUpdate = true;
    const e = 9 + r * 9, sh = sun.shadow.camera;
    if (Math.abs(sh.right - e) > e * 0.04) { sh.left = sh.bottom = -e; sh.right = sh.top = e; sh.near = 1; sh.far = 160; sh.updateProjectionMatrix(); }
    sun.target.position.set(x, 0, z - r * 2); sun.position.set(x - 34, 46, z - r * 2 + 20);
    sky.position.copy(cam);
  }
  return { update, draw, puff, cloud, burst };
}
