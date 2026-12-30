// Fire, three ways: a glowing volume of cards (scan), solid plasticine tongues (clay), flat drawn flames (ink).
import * as THREE from 'three';
import { CLAY, INK } from './look.js';
export function createFire(scene) {
  const MAX = 130, t = { value: 0 }; let n = 0;
  const light = new THREE.PointLight(0xff7a2a, 0, 26, 1.6); scene.add(light); let lx = 0, ly = 0, lz = 0, lw = 0;
  const glow = dt => { t.value += dt; n = lx = ly = lz = lw = 0; }, sum = (x, y, z, s) => { lx += x * s; ly += y * s; lz += z * s; lw += s; };
  const shine = () => { if (lw) light.position.set(lx / lw, ly / lw + 1, lz / lw); light.intensity = INK ? 0 : Math.min(CLAY ? 14 : 34, lw * (CLAY ? 2 : 5)) * (0.85 + Math.sin(t.value * 23) * 0.08 + Math.sin(t.value * 37) * 0.07); };
  if (CLAY) {
    const pts = []; for (let i = 0; i <= 10; i++) { const y = i / 10; pts.push(new THREE.Vector2(Math.sin(Math.pow(1 - y, 0.75) * Math.PI * 0.93) * 0.34 * (1 - y * 0.35) + 0.005, y * 1.5 - 0.1)); }
    const g = new THREE.LatheGeometry(pts, 10), mk = c => { const m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.32, roughness: 0.5 }), MAX); m.frustumCulled = false; scene.add(m); return m; };
    const outer = mk(0xf0400c), inner = mk(0xffb81c), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3();
    return { begin: glow, flame(x, y, z, size, seed) { if (n >= MAX || size < 0.02) return; const k = Math.floor(t.value * 9 + seed * 7); /* stop-motion: 9 poses a second */ const w = Math.sin(k * 2.1), h = 0.95 + Math.sin(k * 3.7) * 0.18; q.setFromEuler(e.set(w * 0.14, k, Math.cos(k * 1.3) * 0.16)); outer.setMatrixAt(n, m.compose(p.set(x, y, z), q, s.set(size, size * h, size))); inner.setMatrixAt(n++, m.compose(p.set(x + 0.05 * size, y - 0.03, z + size * 0.22), q, s.set(size * 0.6, size * h * 0.62, size * 0.6))); sum(x, y, z, size); }, end() { for (const o of [outer, inner]) { o.count = n; o.instanceMatrix.needsUpdate = true; } shine(); } };
  }
  const g = new THREE.InstancedBufferGeometry(), quad = new THREE.PlaneGeometry(1, 1); g.index = quad.index; g.setAttribute('position', quad.attributes.position);
  const at = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4), sd = new THREE.InstancedBufferAttribute(new Float32Array(MAX), 1); g.setAttribute('at', at); g.setAttribute('sd', sd); g.instanceCount = 0;
  const noise = `float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); } float fb(vec2 p){ float a=.5,r=0.; for(int i=0;i<4;i++){ r+=a*n(p); p=p*2.03+vec2(1.7,9.2); a*=.5; } return r; }`;
  const real = `${noise} void main(){ vec2 q=vec2((u.x-.5)*2.,u.y); float T=t*1.15+s*31.; vec2 p=vec2(q.x*1.35+s*9.,q.y*1.7-T*1.5);
      vec2 wv=vec2(fb(p*1.1+vec2(0.,T*.2)),fb(p*1.1+5.2)); float f=fb(p*1.5+wv*1.7);
      float x=q.x+(wv.x-.5)*1.05*q.y; float body=(1.-smoothstep(.0,.62*(1.-q.y*.72)+.02,abs(x)))*smoothstep(0.,.1,q.y);
      float d=body*1.45-pow(q.y,.8)*1.12+(f-.5)*2.1*(.3+q.y); d=clamp(d,0.,1.); float edge=smoothstep(1.,.86,abs(q.x))*smoothstep(1.,.88,q.y); d*=edge;
      vec3 c=mix(vec3(.55,.045,.004),vec3(1.5,.34,.02),smoothstep(.05,.38,d)); c=mix(c,vec3(1.75,.68,.05),smoothstep(.42,.8,d)); c=mix(c,vec3(2.,1.25,.28),smoothstep(.86,1.,d)*(1.-u.y)); float a=smoothstep(.02,.36,d)*.93; gl_FragColor=vec4(c*a,a); }`;
  const drawn = `${noise} void main(){ float y=u.y; vec2 p=vec2(u.x*3.,y*3.-t*2.6)+s*17.; float w=n(p)*.65+n(p*2.1)*.35; float x=(u.x-.5)+(w-.5)*.55*y; float shape=(1.-y)*.44*smoothstep(-.02,.16,y)+.03; float d=1.-abs(x)/shape-(w*.75)*y;
      if(d<.0) discard; vec3 c=d<.1?vec3(.035,.02,.05):d<.36?vec3(.86,.07,.02):d<.62?vec3(1.,.36,.0):vec3(1.,.86,.18); gl_FragColor=vec4(c,0.); }`;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: INK, blending: INK ? THREE.NoBlending : THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { t },
    vertexShader: `attribute vec4 at; attribute float sd; uniform float t; varying vec2 u; varying float s; void main(){ u=position.xy+.5; s=sd; vec4 c=viewMatrix*vec4(at.xyz,1.); vec3 up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz+vec3(0.,.35,0.));
      c.xyz+=vec3(1.,0.,0.)*position.x*at.w*${INK ? '1.' : '1.75'}+up*(u.y-.12)*at.w*${INK ? '1.7' : '2.15'}; c.z+=at.w*.3; gl_Position=projectionMatrix*c; }`, fragmentShader: 'uniform float t; varying vec2 u; varying float s; ' + (INK ? drawn : real) }));
  m.frustumCulled = false; m.renderOrder = 5; m.userData.noInk = true; scene.add(m);
  return { begin: glow, flame(x, y, z, size, seed) { if (n >= MAX || size < 0.02) return; at.setXYZW(n, x, y, z, size); sd.setX(n++, seed); sum(x, y, z, size); }, end() { g.instanceCount = n; at.needsUpdate = sd.needsUpdate = true; m.visible = n > 0; shine(); } };
}
