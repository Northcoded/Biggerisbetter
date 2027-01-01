// Power-ups: what they do lives here as plain numbers the game reads each tick; where they float and how they look is drawn here too.
import * as THREE from 'three';
import { GL } from '../hill.js';
import { toy } from '../models.js';
import { surface } from '../look.js';

export const POWERS = {
  magnet: { name: 'Magnet', line: 'Come here, everyone', color: 0xff4438, time: 8 },
  can: { name: 'Energy drink', line: 'Now with more of it', color: 0x2fe0d0, time: 8 },
  toffee: { name: 'Sticky toffee', line: 'Anything sticks', color: 0xffa52e, time: 8 },
  rocket: { name: 'Firework', line: 'Up you go', color: 0xffe14a, time: 0 },
  prawn: { name: 'Dodgy prawn', line: 'Oh dear', color: 0x9be05a, time: 5.2 },
};
// The effects themselves. Everything is 1 or 0 when nothing is active.
export const STICKY = 1.6;
export const effects = kind => ({ pull: kind === 'magnet' ? 1 : 0, speed: kind === 'can' ? 1.75 : 1, clout: kind === 'can' ? 3 : 1, reach: kind === 'toffee' ? STICKY : 1 });
// Something far too big still only feeds you a sensible mouthful.
export const mouthful = (gain, need, r, grown) => (need > r ? Math.min(gain, grown * 0.14) : gain);
// Every kind comes round once before any repeats.
export function bag(kinds, rng, left = []) { return () => { if (!left.length) left = [...kinds]; return left.splice(Math.floor(rng() * left.length), 1)[0]; }; }

const glow = (color, power) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { c: { value: new THREE.Color(color) }, a: { value: 1 }, t: { value: 0 } },
  vertexShader: GL() + 'varying vec3 n,v,p; void main(){ vec4 W=modelMatrix*vec4(position,1.); W.xyz+=BEND(modelMatrix[3].xz); vec4 q=viewMatrix*W; n=normalize(normalMatrix*normal); v=normalize(-q.xyz); p=position; gl_Position=projectionMatrix*q; }',
  fragmentShader: `varying vec3 n,v,p; uniform vec3 c; uniform float a,t; void main(){ float f=pow(1.-abs(dot(normalize(n),normalize(v))),${power.toFixed(1)}), s=pow(max(0.,dot(normalize(n),normalize(vec3(-.5,.75,.45)))),40.), w=.85+.15*sin(p.y*9.+t*5.); gl_FragColor=vec4(mix(c,vec3(1.),f*.35+s)*1.15,(f*w*.9+s*.9+.16)*a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });

export function createPowers({ scene, L, free, onGet, onEnd, burp, rng = Math.random }) {
  const kinds = Object.keys(POWERS), next = bag(kinds, rng, kinds.filter(k => k !== 'magnet')), sphere = new THREE.SphereGeometry(1, 28, 18), shaft = new THREE.CylinderGeometry(0.55, 0.95, 6, 24, 1, true).translate(0, 1.9, 0), mat = surface({ vertexColors: true });
  const geos = Object.fromEntries(kinds.map(k => { const g = toy('p_' + k), c = g.boundingBox.getCenter(new THREE.Vector3()); g.translate(-c.x, -c.y, -c.z); g.setAttribute('uv', g.attributes.uv || new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); return [k, g]; }));
  const spots = Array.from({ length: 3 }, (_, i) => { const root = new THREE.Group(), item = new THREE.Mesh(geos.magnet, mat), bubble = new THREE.Mesh(sphere, glow(0xffffff, 1.7)); item.castShadow = true; bubble.renderOrder = 7; const beam = new THREE.Mesh(shaft, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { c: bubble.material.uniforms.c, t: bubble.material.uniforms.t }, vertexShader: GL() + 'varying vec2 u; void main(){ u=uv; vec4 W=modelMatrix*vec4(position,1.); W.xyz+=BEND(modelMatrix[3].xz); gl_Position=projectionMatrix*viewMatrix*W; }', fragmentShader: 'varying vec2 u; uniform vec3 c; uniform float t; void main(){ float a=pow(1.-u.y,1.7)*(.42+.1*sin(t*4.)+.12*sin(u.x*50.+t)); gl_FragColor=vec4(mix(c,vec3(1.),.25),min(1.,a*1.7));\n#include <colorspace_fragment>\n }' })); beam.renderOrder = 6; root.add(item, bubble, beam); root.visible = false; scene.add(root); return { root, item, bubble, kind: null, wait: i * 5, x: 0, z: 0, age: 0 }; });
  const aura = new THREE.Mesh(sphere, glow(0xffffff, 2.4)); aura.renderOrder = 7; aura.visible = false; scene.add(aura);
  let kind = null, left = 0, total = 1, first = true, burps = 0, now = 0.3, r0 = 0.3; const api = {
    get kind() { return kind; }, get left() { return left; }, get r0() { return r0; }, get part() { return left / total; }, get fx() { return effects(kind); }, spots,
    give(k) { if (kind && kind !== k) onEnd(kind); const p = POWERS[k]; if (p.time) { kind = k; left = total = p.time; burps = 0; r0 = now; } else if (kind) { kind = null; left = 0; } onGet(k, p); },
    clear() { if (kind) { const k = kind; kind = null; left = 0; onEnd(k); } },
    step(dt, ball, on) {
      now = ball.r;
      if (kind) { left -= dt; if (kind === 'prawn' && left < 4.9 - burps * 1.25 && burps < 4) { burps++; burp(burps); } if (left <= 0) api.clear(); }
      for (const s of spots) {
        if (!s.kind) { if (!on || (s.wait -= dt) > 0) continue; // somewhere ahead, near enough to be tempting
          for (let t = 0; t < 24; t++) { const a = rng() * 6.283, d = 5 + ball.r * (6 + rng() * 8), run = L.long && !first, x = run ? (rng() - 0.5) * 24 : first ? [0, 1.3, -1.3, 2.6, -2.6, 0][t % 6] : ball.x + Math.cos(a) * d, z = run ? ball.z - 22 - ball.r * 9 + ball.vz * (1.5 + rng()) : first ? L.start[1] - (L.long ? 9 : 3.8) - (t / 6 | 0) * 0.8 : ball.z + Math.sin(a) * d; if (Math.abs(x) > L.half - 3 - ball.r || z < L.wall + 3 + ball.r || z > L.sea - 2 || !free(x, z) || spots.some(o => o !== s && o.kind && Math.hypot(o.x - x, o.z - z) < 6 + ball.r * 3)) continue; Object.assign(s, { kind: first ? 'magnet' : next(), x, z, age: 0 }); first = false; break; }
          if (!s.kind) { s.wait = 0.5; continue; } s.item.geometry = geos[s.kind]; s.bubble.material.uniforms.c.value.set(POWERS[s.kind].color); }
        s.age += dt; const far = Math.hypot(s.x - ball.x, s.z - ball.z); if (on && far < ball.r + s.size) { const k = s.kind; s.kind = null; s.root.visible = false; s.wait = 9 + rng() * 5; api.give(k); } else if (s.age > 25 && far > 12 + ball.r * 12) { s.kind = null; s.root.visible = false; s.wait = 1; }
      }
    },
    draw(dt, time, ball, r, groundAt) {
      for (const s of spots) { const size = s.size = Math.min(1.9, 0.7 + ball.r * 0.42); if (!s.kind) continue; const pop = Math.min(1, s.age * 3), k = size * (1 + 0.6 * Math.sin(Math.min(1, pop) * Math.PI) * (1 - pop)) * pop; s.root.visible = true; s.root.position.set(s.x, groundAt(s.x, s.z) + size * 1.25 + Math.sin(time * 2.2 + s.x) * size * 0.16, s.z); s.root.scale.setScalar(Math.max(0.001, k)); s.item.rotation.set(0.15, time * 1.7 + s.z, 0.12); s.item.scale.setScalar(1.18); s.bubble.scale.set(1 + 0.03 * Math.sin(time * 5), 1 - 0.03 * Math.sin(time * 5), 1); s.bubble.material.uniforms.t.value = time; }
      aura.visible = !!kind; if (kind) { const u = aura.material.uniforms; u.c.value.set(POWERS[kind].color); u.t.value = time * 2; u.a.value = left < 2 ? 0.45 + 0.55 * Math.sin(left * 14) ** 2 : 1; aura.position.set(ball.x, ball.y + ball.lift, ball.z); aura.scale.setScalar(r * (kind === 'magnet' ? 1.45 + 0.12 * Math.sin(time * 9) : 1.32)); }
    },
  }; for (const s of spots) s.size = 0.5; return api;
}
