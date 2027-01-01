// Scenery, light, water, sand trails and particles.
import * as THREE from 'three';
import { part, build, setSurf, box } from '../props.js';
import { surface, PHONE } from '../look.js';
import { createGround } from '../ground.js';
import { toy } from '../models.js';
import { createEffects } from './effects.js';
import { createTown } from './beach-town.js';

export function createWorld(scene, L, renderer) {
  const time = { value: 0 };
  const ground = createGround(scene, renderer, L, time);
  const fx = createEffects(scene, L, ground, time), { spray, puff, cloud, burst } = fx;

  // Sea with rolling foam
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(320, 110, 90, 50), new THREE.ShaderMaterial({ transparent: true, uniforms: { t: time, up: { value: 0 } },
    vertexShader: `uniform float t,up; varying vec3 w; void main(){ vec4 p=modelMatrix*vec4(position,1.); float d=smoothstep(0.,14.,p.z-${L.sea}.);
      p.y+=up*smoothstep(-2.,3.,p.z-${L.sea}.)+d*(1.+up*2.)*(sin(p.x*.35+t*1.2)*.16+sin(p.z*.6-t*1.6)*.2); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }`,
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
  setSurf(0); const W0 = L.wall, town = createTown({ scene, L, time, cloud, spray, burst, puff });
  // Boulders pile up into headlands either side.
  const inst = (g, list, mat) => { const m = new THREE.InstancedMesh(g, mat, list.length), o = new THREE.Object3D(); list.forEach(([x, y, z, s, ry, rx = 0, sy = s], i) => { o.position.set(x, y, z); o.rotation.set(rx, ry, 0); o.scale.set(s, sy, s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.castShadow = !PHONE; m.receiveShadow = true; m.computeBoundingSphere(); scene.add(m); return m; };
  const rm = surface({ vertexColors: true }), A = [], B = [], C = [];
  for (const s of [-1, 1]) for (let i = 0; i < 16; i++) { const z = L.wall + 1 + i * 3.7, k = 1 + (i * 7 % 5) * 0.16; A.push([s * (L.half + 3.6 + (i % 3) * 1.1), -0.6, z, 1.05 * k, i * 1.9, 0, 0.62 * k]); { const low = THREE.MathUtils.smoothstep(z, -8, 12); B.push([s * (L.half + 10.5), 0.2 - low * 0.4, z + 1.6, 1.9 * k, i * 2.7, 0, 1.35 * k * (1 - low * 0.6)]); } if (i % 2) C.push([s * (L.half + 1.2 + (i % 3) * 0.4), -0.15, z + 0.7, 0.42 + (i % 4) * 0.1, i * 3.1]); }
  inst(toy('rock_far', 3.4), A, rm); inst(toy('rock2_far', 2.4), B, rm); inst(toy('rock', 2.1), C, rm);
  // Dune grass along the edges
  { const pos = [], nor = [], col = [], k = new THREE.Color(); for (let b = 0; b < 26; b++) { const a = b * 2.4, r0 = 0.05 + (b % 5) * 0.035, h = 0.45 + (b * 7 % 9) * 0.06, lean = 0.12 + (b % 4) * 0.1, w = 0.013, cx = Math.cos(a), sz = Math.sin(a), at = t => [cx * (r0 + lean * t * t * 1.5), h * t - 0.12 * t * t * lean * 3, sz * (r0 + lean * t * t * 1.5)]; for (let s = 0; s < 4; s++) { const p0 = at(s / 4), p1 = at((s + 1) / 4), w0 = w * (1 - s / 4), w1 = w * (1 - (s + 1) / 4), q = (p, w) => [p[0] - sz * w, p[1], p[2] + cx * w]; for (const v of [q(p0, w0), q(p0, -w0), q(p1, w1), q(p1, w1), q(p0, -w0), q(p1, -w1)]) { pos.push(...v); nor.push(cx * 0.4, 0.9, sz * 0.4); k.set(b % 3 ? 0x8f9a4e : 0xc9b56a).multiplyScalar(0.45 + 0.55 * v[1] / h).toArray(col, col.length); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); const list = []; for (let i = 0; i < 210; i++) { const h1 = Math.abs(Math.sin(i * 12.9)), h2 = Math.abs(Math.sin(i * 78.2)), side = i % 3; if (side === 0) { const x = (h1 * 2 - 1) * L.half; if (Math.abs(x) < L.gap + 1.5) continue; list.push([x, 0, L.wall + 0.5 + h2 * h2 * 3, 1 + h1 * 0.9, i]); } else list.push([(side === 1 ? -1 : 1) * (L.half + 0.6 - h1 * h1 * 3), 0, L.wall + h2 * (L.sea - L.wall - 5), 0.9 + h1 * 0.9, i]); }
    inst(g, list, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 })); }
  function update(dt, x, z, r, cam, ball) {
    time.value += dt; town.update(dt, x, z, r, ball, cam); ground.upload(); sea.material.uniforms.up.value += (Math.max(0, ground.water.level - 0.03) - sea.material.uniforms.up.value) * Math.min(1, dt * 5);
    fx.update(dt, x, z, r);
  }
  return { ...fx, town, jolt: town.jolt, update, ground };
}
