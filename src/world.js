// Scenery, light, water, sand trails and particles.
import * as THREE from 'three';
import { part, build, setSurf } from './props.js';
import { surface, sandTex, sky, SCAN, CLAY, INK } from './look.js';

// Sand with scanned ripples close up and long drifts further out, going dark and glossy where the sea reaches.
function sandMaterial(L, time) {
  if (!SCAN) return surface({ vertexColors: true, fixed: 4 });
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
  scene.fog = new THREE.Fog(INK ? 0xbfe9f5 : SCAN ? 0xe3d2c8 : 0xf2dccb, 60, 190);
  if (INK) scene.add(new THREE.HemisphereLight(0xffffff, 0xc4b2ea, 1.25));
  const sun = new THREE.DirectionalLight(SCAN ? 0xffd2a0 : CLAY ? 0xffe9cf : 0xffffff, SCAN ? 4.4 : CLAY ? 2.5 : 2.3);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = CLAY ? 7 : 2.5; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);

  const time = { value: 0 };
  // Sky: a real photographed one, or a drawn one for the comic
  if (INK) {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(230, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 p; void main(){ p=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 p; void main(){ float a=atan(p.x,-p.z); float ray=step(.5,fract(a*5.+.2)); vec3 c=mix(vec3(.12,.58,.88),vec3(.24,.70,.94),ray); c=mix(vec3(1.,.86,.42),c,smoothstep(.0,.22,p.y)); gl_FragColor=vec4(c,1.); }` })); dome.userData.noInk = true; scene.add(dome); createWorld.dome = dome;
  } else { scene.background = sky; scene.backgroundRotation.y = scene.environmentRotation.y = SCAN ? 4.6 : 2.2; scene.backgroundIntensity = SCAN ? 0.62 : 1; if (CLAY) scene.backgroundBlurriness = 0.35; }

  // Sand, with a canvas laid over it that the ball draws its trail into.
  const SW = 100, SD = 52, cz = -6, PX = 10;
  const sand = new THREE.PlaneGeometry(300, 90, 110, 40), sp = sand.attributes.position, sc = new Float32Array(sp.count * 3), a = new THREE.Color(SCAN ? 0xf0d2a0 : CLAY ? 0xf3cf94 : 0xf8cf7c), b = new THREE.Color(SCAN ? 0xe6c28c : CLAY ? 0xeec285 : 0xf8cf7c), c = new THREE.Color();
  for (let i = 0; i < sp.count; i++) { c.lerpColors(a, b, 0.5 + 0.5 * Math.sin(i * 12.9898) * Math.cos(sp.getX(i) * 0.4 + sp.getY(i) * 0.7)); c.toArray(sc, i * 3); }
  sand.setAttribute('color', new THREE.BufferAttribute(sc, 3));
  const sandM = new THREE.Mesh(sand, sandMaterial(L, time)); sandM.rotation.x = -Math.PI / 2; sandM.position.set(0, -0.02, 11); sandM.receiveShadow = true; scene.add(sandM);
  const cv = document.createElement('canvas'); cv.width = SW * PX; cv.height = SD * PX; const cx = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter;
  const trail = new THREE.Mesh(new THREE.PlaneGeometry(SW, SD), new (INK ? THREE.MeshToonMaterial : THREE.MeshStandardMaterial)({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, ...(INK ? {} : { roughness: 1 }) }));
  trail.rotation.x = -Math.PI / 2; trail.position.set(0, -0.005, cz); trail.receiveShadow = true; scene.add(trail);
  let lx = null, lz = null, dirty = false, frame = 0;
  const draw = (x, z, r, on) => {
    if (!on || lx === null) { lx = x; lz = z; return; }
    if (Math.hypot(x - lx, z - lz) < 0.12) return;
    const u = v => (v + SW / 2) * PX, w = v => (v - cz + SD / 2) * PX;
    const ln = (o, col, wd) => { cx.strokeStyle = col; cx.lineWidth = wd; cx.beginPath(); cx.moveTo(u(lx) + o[0], w(lz) + o[1]); cx.lineTo(u(x) + o[0], w(z) + o[1]); cx.stroke(); };
    cx.lineCap = 'round'; const wd = Math.max(2.5, r * PX * 0.95);
    ln([-wd * 0.12, -wd * 0.12], SCAN ? 'rgba(255,236,204,.4)' : 'rgba(255,232,180,.5)', wd * 1.12); ln([0, 0], SCAN ? 'rgba(150,100,58,.42)' : 'rgba(205,143,82,.55)', wd);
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
      vec3 N=normalize(vec3((H0-Hx)*${CLAY ? '2.2' : '3.2'},1.,(H0-Hz)*${CLAY ? '2.2' : '3.2'})); float F=.03+.97*pow(1.-max(dot(N,V),0.),5.);
      vec3 sun=normalize(vec3(-.55,.62,.38)); float sp=pow(max(dot(reflect(-sun,N),V),0.),${CLAY ? '40.' : '220.'});
      vec3 shallow=${INK ? 'vec3(.10,.68,.72)' : 'vec3(.10,.42,.40)'},deep=${INK ? 'vec3(.0,.30,.62)' : 'vec3(.005,.10,.17)'}; vec3 c=mix(shallow,deep,smoothstep(0.,15.,d));
      float lace=fb(q*1.5+vec2(t*.2,0.)); float band=smoothstep(.9,.0,abs(d-.35))+smoothstep(1.1,.0,abs(d-3.4-sin(t*.6+w.x*.2)*.9))*.75+smoothstep(1.,.0,abs(d-8.-sin(t*.5+w.x*.13)*1.2))*.45; float foam=smoothstep(.62,.86,band*.62+lace*.62);
      ${INK ? 'c=mix(c,vec3(.45,.92,.95),step(.62,H0*.62)); foam=step(.4,foam); gl_FragColor=vec4(mix(c,vec3(1.),foam),1.);' : `c+=vec3(.75,.82,.95)*F*.9+vec3(1.,.78,.5)*sp*${CLAY ? '.5' : '5.'}; c=mix(c,vec3(.92,.94,.95),foam*.92); gl_FragColor=vec4(c,clamp(.42+d*.16+foam,0.,.985));`} }` }));
  sea.rotation.x = -Math.PI / 2; sea.position.set(0, 0.03, 65); scene.add(sea);

  setSurf(4); const rock = (R, k) => { const g = new THREE.IcosahedronGeometry(R, 3), p = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const f = 1 + 0.16 * Math.sin(v.x * 1.3 + k) * Math.sin(v.y * 1.7 + k * 2) + 0.1 * Math.sin(v.z * 2.9 + v.x * 2); v.multiplyScalar(f); p.setXYZ(i, v.x, v.y, v.z); } g.userData.flat = SCAN || INK; return g; };
  // Sea wall, headlands, and the snowy mountain you're headed for
  const solid = [], W = 0xffffff, wx = 60 - L.gap;
  for (const s of [-1, 1]) {
    solid.push(part(new THREE.BoxGeometry(wx, 2.4, 1.6), 0xf2d3b0, s * (L.gap + wx / 2), 1.2, L.wall - 0.8), part(new THREE.BoxGeometry(wx, 0.3, 2.1), 0xfff1dc, s * (L.gap + wx / 2), 2.5, L.wall - 0.8), part(new THREE.CylinderGeometry(0.9, 1, 3.6, 8), 0xff7b61, s * (L.gap + 0.7), 1.8, L.wall - 0.8), part(new THREE.SphereGeometry(0.8, 10, 7), 0xfff1dc, s * (L.gap + 0.7), 4, L.wall - 0.8));
    for (let i = 0; i < 9; i++) solid.push(part(rock(3.4 + (i * 7 % 4) * 0.7, i), (SCAN ? [0xb09a86, 0x9c8776, 0xc0ab94] : [0xd98a62, 0xc9785a, 0xe59f72])[i % 3], s * (L.half + 4.6 + i % 2), 0.4 + i % 3, L.wall + 2 + i * 5.6, i, i * 2, 0));
    for (let i = 0; i < 12; i++) { const x = s * (L.gap + 2 + i * 4.2), z = L.wall - 7 - (i * 5 % 9); solid.push(part(new THREE.CylinderGeometry(0.2, 0.25, 1, 5), 0x6d4630, x, 0.5, z), part(new THREE.ConeGeometry(1.5, 2.4, 7), 0x2f7d68, x, 2, z), part(new THREE.ConeGeometry(1.1, 2, 7), W, x, 3.2, z)); }
  }
  solid.push(part(new THREE.BoxGeometry(200, 0.1, 60), 0xfdf6f5, 0, 0, L.wall - 32));
  [[-55, 34, 38], [-20, 52, 48], [22, 42, 42], [60, 56, 52], [100, 36, 44], [-98, 46, 50]].forEach(([x, h, r], i) => solid.push(part(new THREE.ConeGeometry(r, h, 6), 0xa777a0, x, h / 2 - 2, -125, 0, i, 0), part(new THREE.ConeGeometry(r * 0.52, h * 0.52, 6), 0xfff3ee, x, h * 0.75 - 1.6, -124.6, 0, i, 0)));
  const sm = new THREE.Mesh(build(solid, false), surface({ vertexColors: true, rough: 0.9 })); sm.castShadow = sm.receiveShadow = true; scene.add(sm); setSurf(0);

  // Particles
  const N = 560, pts = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new (INK ? THREE.MeshToonMaterial : THREE.MeshStandardMaterial)({ emissive: 0x332211 }), N), ps = Array.from({ length: N }, () => ({ life: 0 }));
  pts.frustumCulled = false; scene.add(pts); let pi = 0; const m = new THREE.Matrix4(), col = new THREE.Color(), pq = new THREE.Quaternion(), pv = new THREE.Vector3(), psv = new THREE.Vector3();
  for (let i = 0; i < N; i++) { pts.setMatrixAt(i, m.makeScale(0, 0, 0)); pts.setColorAt(i, col.set(W)); }
  function puff(x, y, z, n, size, power, colors) {
    while (n-- > 0) { const p = ps[pi], t = Math.random() * 6.28, s = Math.random() * power; p.x = x; p.y = y; p.z = z; p.vx = Math.cos(t) * s; p.vz = Math.sin(t) * s; p.vy = power * (0.5 + Math.random()); p.g = 9; p.drag = 0; p.s = size * (0.5 + Math.random()); p.life = p.max = 0.5 + Math.random() * 0.5; pts.setColorAt(pi, col.set(colors[Math.random() * colors.length | 0])); pi = (pi + 1) % N; }
    pts.instanceColor.needsUpdate = true;
  }
  // Slow, hanging clouds (dust, smoke, steam) and firework bursts. Soft for the real look, cotton-wool balls for clay and ink.
  const SM = 170, sg = new THREE.InstancedBufferGeometry(), sq = new THREE.PlaneGeometry(1, 1); sg.index = sq.index; sg.setAttribute('position', sq.attributes.position); const sa = new THREE.InstancedBufferAttribute(new Float32Array(SM * 4), 4), sc2 = new THREE.InstancedBufferAttribute(new Float32Array(SM * 4), 4); sg.setAttribute('at', sa); sg.setAttribute('tint', sc2);
  const smoke = Array.from({ length: SM }, () => ({ life: 0 })); let si = 0;
  const soft = new THREE.Mesh(sg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: `attribute vec4 at,tint; varying vec2 u; varying vec4 c; varying float s; void main(){ u=position.xy; c=tint; s=float(gl_InstanceID)*1.7; vec4 p=viewMatrix*vec4(at.xyz,1.); float a=s+at.y*.4; p.xy+=mat2(cos(a),-sin(a),sin(a),cos(a))*position.xy*at.w; gl_Position=projectionMatrix*p; }`,
    fragmentShader: `varying vec2 u; varying vec4 c; varying float s; float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){ vec2 p=u*4.+s*7.; float f=n(p)*.5+n(p*2.2)*.3+n(p*4.7)*.2; float a=smoothstep(.5,.08,length(u)+(f-.5)*.34)*c.a; if(a<.01) discard; gl_FragColor=vec4(c.rgb*(.72+f*.5+u.y*.0),a); }` })); soft.frustumCulled = false; soft.renderOrder = 6; soft.visible = SCAN; soft.userData.noInk = true; scene.add(soft);
  function cloud(x, y, z, n, size, spread, colors, rise = 1) {
    if (SCAN) { while (n-- > 0) { const p = smoke[si], t = Math.random() * 6.28, s = Math.sqrt(Math.random()) * spread; si = (si + 1) % SM; p.x = x + Math.cos(t) * s * 0.4; p.y = y; p.z = z + Math.sin(t) * s * 0.4; p.vx = Math.cos(t) * s * 0.7; p.vz = Math.sin(t) * s * 0.7; p.vy = rise * (0.5 + Math.random() * 0.8); p.s = size * (2.4 + Math.random() * 2.2); p.life = p.max = 1.3 + Math.random() * 1.6; col.set(colors[Math.random() * colors.length | 0]); p.r = col.r; p.g = col.g; p.b = col.b; } return; }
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
    if (SCAN) { for (let i = 0; i < SM; i++) { const p = smoke[i]; if (p.life <= 0) { sa.setW(i, 0); continue; } p.life -= dt; const k = 1 - Math.max(0, p.life) / p.max, dr = 1 - 1.3 * dt; p.vx *= dr; p.vz *= dr; p.x += (p.vx + 0.5) * dt; p.y += p.vy * dt; p.z += p.vz * dt; sa.setXYZW(i, p.x, p.y, p.z, p.s * (0.45 + k * 1.3)); sc2.setXYZW(i, p.r, p.g, p.b, 0.42 * Math.min(1, k * 6) * (1 - k)); } sa.needsUpdate = sc2.needsUpdate = true; }
    const e = 9 + r * 9, sh = sun.shadow.camera;
    if (Math.abs(sh.right - e) > e * 0.04) { sh.left = sh.bottom = -e; sh.right = sh.top = e; sh.near = 1; sh.far = 160; sh.updateProjectionMatrix(); }
    sun.target.position.set(x, 0, z - r * 2); sun.position.set(x - 40, SCAN ? 40 : 48, z - r * 2 + 24);
    createWorld.dome?.position.copy(cam);
  }
  return { update, draw, puff, cloud, burst };
}
