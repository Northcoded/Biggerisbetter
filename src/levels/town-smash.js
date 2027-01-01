// The end of the level: the town comes up by the roots and rides away on the ball.
import * as THREE from 'three';
const UP = new THREE.Vector3(0, 1, 0), R = Math.random;
export function createSmash({ scene, W0, prey, folk, signs, bunting, spans, lampL, time, cloud, spray, burst, puff, hill, flood: wave = 'sea', thumpAt }) {
  const riding = [], flung = [], leaks = [], M = new THREE.Matrix4(), I = new THREE.Matrix4(), N = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), p = new THREE.Vector3(), d = new THREE.Vector3(), s = new THREE.Vector3(), eu = new THREE.Euler(), v = new THREE.Vector3(); let wet = 0, pouring = false, T = 0;
  // The sea, arriving.
  const flood = new THREE.Mesh(new THREE.PlaneGeometry(150, 27, 60, 12).rotateX(-Math.PI / 2).translate(0, 0, W0 - 12.8), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: time, k: { value: 0 } }, vertexShader: 'uniform float t,k; varying vec3 w; void main(){ vec3 p=position; p.y=.1+min(k,1.)*.32+.05*sin(p.x*.7+t*2.)+.04*sin(p.z*1.1-t*2.6); w=p; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }',
    fragmentShader: `uniform float t,k; varying vec3 w; float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){ float far=length(vec2(w.x,(w.z-(${W0.toFixed(1)}))*1.4)),f=k*34.-far+(n(w.xz*.5)-.5)*5.; if(f<0.) discard; float l=n(w.xz*.9+vec2(t*.5,-t*.7))*.7+n(w.xz*2.3-t*.4)*.3; float foam=max(smoothstep(3.,.0,f),smoothstep(.66,.8,l)*.5); float e=smoothstep(${(W0 - 26.2).toFixed(1)},${(W0 - 22).toFixed(1)},w.z); gl_FragColor=${wave === 'snow' ? 'vec4(mix(vec3(.66,.86,1.3),vec3(1.6,1.68,1.8),smoothstep(.25,.6,l)),e*smoothstep(0.,.5,f))' : 'vec4(mix(mix(vec3(.30,.58,.58),vec3(.20,.49,.54),l),vec3(.95,.97,.96),foam),(.66+foam*.3)*e*smoothstep(0.,.6,f))'};
#include <tonemapping_fragment>
#include <colorspace_fragment>
 }` })); flood.visible = false; flood.frustumCulled = false; flood.renderOrder = 1; scene.add(flood);
  const write = (it, m) => { m.toArray(it.l.mesh.instanceMatrix.array, it.i * 16); it.l.mesh.instanceMatrix.needsUpdate = true; }, base = it => M.fromArray(it.l.base, it.i * 16);
  function free(it) { it.l.gone[it.i] = true; it.l.mesh.frustumCulled = false; if (it.l === lampL) { const P = bunting.geometry.attributes.position; for (const [a, b, i, j] of spans) if (a === it.i || b === it.i) { for (let k = i; k < j; k++) P.setXYZ(k, 0, -50, 0); P.needsUpdate = true; } } }
  function toss(it, x, z, power) { free(it); it.st = 3; const a = Math.atan2(it.x - x, it.z - z); Object.assign(it, { px: it.x, py: it.y, pz: it.z, vx: Math.sin(a) * power * (0.5 + R()), vy: 5 + R() * power, vz: -Math.abs(Math.cos(a)) * power * (0.4 + R()) - 2, rx: 0, rz: 0, wx: (R() - 0.5) * 9, wz: (R() - 0.5) * 9 }); flung.push(it); cloud(it.x, 1.5, it.z, 3, 0.5, 4, [0xf3e3cc, 0xe3c7a0]); }
  function grab(it, ball, cb) {
    free(it); it.st = 1; it.t = 0; base(it).decompose(it.p0 = new THREE.Vector3(), it.q0 = new THREE.Quaternion(), s); q.copy(ball.q).invert();
    it.dir = new THREE.Vector3(it.x - ball.x, it.y + Math.min(it.h * 0.3, ball.r) - ball.y, it.z - ball.z).normalize().applyQuaternion(q);
    if (it.big) { let best = -9, keep = it.dir.clone(); for (let n = 0; n < 9; n++) { v.copy(it.dir); if (n) v.add(d.set(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(0.4 + n * 0.25)).normalize(); let c = 0; for (const o of riding) if (o.big) c = Math.max(c, o.dir.dot(v)); const score = -Math.max(0, c - 0.62) - n * 0.02; if (score > best) { best = score; keep.copy(v); } } it.dir.copy(keep); leaks.push({ x: it.x, z: it.z, y: it.y, t: 5 }); } // room for everybody
    it.lq = new THREE.Quaternion().setFromUnitVectors(UP, it.dir).multiply(q2.setFromAxisAngle(UP, R() * 6.28)); if (it.folk || it.sign !== undefined) I.copy(base(it)).invert(); if (it.folk) it.rel = it.folk.map(i => { folk.gone[i] = true; folk.mesh.frustumCulled = false; const m = new THREE.Matrix4().fromArray(folk.base, i * 16).premultiply(I); m.elements[14] += 0.1; return m; });
    if (it.sign !== undefined) { const P = signs.geometry.attributes.position; it.corners = [0, 1, 2, 3].map(k => new THREE.Vector3().fromBufferAttribute(P, it.sign + k).applyMatrix4(I)); }
    riding.push(it); cb.grab(it); if (it.big) { thumpAt(0.45, it.x, it.z); cloud(it.x, 0.8, it.z, 14, 0.9, 7, [0xf3e3cc, 0xd9c0a0, 0xffffff]); puff(it.x, 0.6, it.z, 30, 0.22, 9, [0x9c6a4a, 0xe3c7a0, 0xf6ead6]); } else puff(it.x, it.y + 0.4, it.z, 8, 0.12, 5, [0xf3e3cc, 0xffc21f]);
  }
  return {
    riding, prey, flood: () => { pouring = flood.visible = true; },
    breach(x, half) { for (const it of prey) if (it.wall && !it.st && Math.abs(it.x - x) < half) toss(it, x, W0 + 6, 9); },
    step(dt, ball, cb, force) {
      const r = ball.r, rr = r * 0.82;
      for (const it of prey) { if (it.st || !(Math.abs(it.x - ball.x) < it.hw * 0.72 + rr && Math.abs(it.z - ball.z) < it.hd * 0.72 + rr) || ball.y - r > it.y + it.h) continue;
        if (force || r >= it.need || !it.big) { if (it.wall) { toss(it, ball.x, ball.z + 4, 8); cb.grab(it); } else grab(it, ball, cb); continue; }
        const px = it.hw * 0.72 + rr - Math.abs(it.x - ball.x), pz = it.hd * 0.72 + rr - Math.abs(it.z - ball.z), sx = Math.sign(ball.x - it.x) || 1, sz = Math.sign(ball.z - it.z) || 1, hard = Math.hypot(ball.vx, ball.vz); if (px < pz) { ball.x += sx * px; ball.vx = sx * Math.max(4, Math.abs(ball.vx) * 0.6); } else { ball.z += sz * pz; ball.vz = sz * Math.max(4, Math.abs(ball.vz) * 0.6); } it.need *= hard > 4 ? 0.9 : 0.995; if (hard > 3) { thumpAt(0.8, it.x, it.z); cb.bump(it); } } // not yet, but it felt that
      for (let i = leaks.length - 1; i >= 0; i--) { const l = leaks[i]; if ((l.t -= dt) < 0) { leaks.splice(i, 1); continue; } if (R() < dt * 50) spray(l.x, l.y + 0.2, l.z, (R() - 0.5) * 2.5, 9 + R() * 4, (R() - 0.5) * 2.5, 0.14, 0xcdf3f5); } // the plumbing
    },
    draw(dt, ball, t, cam) {
      T = t; if (pouring && wet < 2.4) { wet += dt * 0.3; flood.material.uniforms.k.value = wet; }
      for (const it of flung) { if (it.still) continue; it.vy -= 15 * dt; it.px += it.vx * dt; it.py += it.vy * dt; it.pz += it.vz * dt; it.rx += it.wx * dt; it.rz += it.wz * dt; if (it.py < 0.5 && it.vy < 0) { it.py = 0.5; it.vy *= -0.3; it.vx *= 0.5; it.vz *= 0.5; it.wx *= 0.4; it.wz *= 0.4; if (Math.abs(it.vy) < 0.6) it.still = true; } write(it, M.compose(p.set(it.px, it.py, it.pz), q.setFromEuler(eu.set(it.rx, 0, it.rz)), s.set(it.s, it.sy, it.s))); }
      if (!riding.length) return; const k = ball.r * (1 + (ball.pulse || 0)), cy = ball.y + (ball.lift || 0), floor = ball.y - ball.r;
      for (const it of riding) { const fit = Math.min(1, k * (it.big ? 1.02 : 1.2) / it.h); d.copy(it.dir).applyQuaternion(ball.q); let flat = 1; const tip = cy + d.y * (k + it.h * fit); if (tip < floor) flat = Math.max(0.05, Math.min(1, ((cy - floor) / -d.y - k * 0.93) / (it.h * fit))); // underneath, briefly, everything is a bungalow
        p.set(ball.x, cy, ball.z).addScaledVector(d, k * 0.93); q.copy(ball.q).multiply(it.lq); if (it.big && cam) { v.copy(cam).sub(p).applyQuaternion(q2.copy(q).invert()); const w = Math.atan2(v.x, v.z) - (it.turn || 0); it.turn = (it.turn || 0) + Math.atan2(Math.sin(w), Math.cos(w)) * Math.min(1, dt * 3); q.multiply(q2.setFromAxisAngle(UP, it.turn)); } // everyone wants to be in the picture
        const qx = it.qx ||= new THREE.Quaternion(); qx.copy(q); let a = 1, pop = 1; if (it.st === 1) { it.t += dt; const u = Math.min(1, it.t / (it.big ? 0.62 : 0.4)), e = u * u * (3 - 2 * u); p.lerpVectors(it.p0, v.copy(p), e); p.y += Math.sin(u * Math.PI) * (it.big ? 3 + k * 0.5 : 1.5); q.copy(it.q0).slerp(qx, e); a = e; flat = 1 + (flat - 1) * e; pop = 1 + Math.sin(u * 9.4) * 0.16 * (1 - u); if (u >= 1) it.st = 2; }
        const f = (1 + (fit - 1) * a); M.compose(p, q, s.set(it.s * f * pop, it.sy * f * flat / pop, it.s * f * pop)); write(it, M);
        if (it.rel) it.folk.forEach((i, n) => { N.copy(M).multiply(it.rel[n]).multiply(I.makeRotationZ(Math.sin(T * 11 + i) * 0.28)); N.toArray(folk.mesh.instanceMatrix.array, i * 16); folk.mesh.instanceMatrix.needsUpdate = true; }); // still waving
        if (it.corners) { const P = signs.geometry.attributes.position; it.corners.forEach((c, n) => { v.copy(c).applyMatrix4(M); P.setXYZ(it.sign + n, v.x, v.y, v.z); }); P.needsUpdate = true; } }
    },
  };
}
