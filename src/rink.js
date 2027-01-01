// A frozen pond with opinions about your weight. One sheet of plates: cracks run out from under you, the sheet lets go in a
// ring, and everything underneath comes up, over the edge and down the hill, taking the plates with it.
import * as THREE from 'three';
import * as sfx from './audio.js';
import { GL } from './hill.js';

export function createRink(scene, L, { ground, spray, cloud, puff }, time) {
  const { x: CX, z: CZ, rx: RX, rz: RZ } = L.rink, R = i => Math.abs(Math.sin(i * 127.1) * 43758.5) % 1, THICK = 0.2;
  const rim = a => { const k = 1 + 0.035 * Math.sin(a * 3 + 1) + 0.02 * Math.sin(a * 7); return [CX + Math.cos(a) * RX * k, CZ + Math.sin(a) * RZ * k]; };
  const inside = (x, z) => 1 - Math.hypot((x - CX) / RX, (z - CZ) / RZ);
  // ---- Cut the sheet: each plate is the part of the pond nearer to its own middle than to any other
  const sites = []; for (let i = 0; sites.length < 150 && i < 6000; i++) { const a = R(i) * 6.283, d = Math.sqrt(R(i + 999)) * 0.97, x = CX + Math.cos(a) * d * RX, z = CZ + Math.sin(a) * d * RZ; if (sites.every(s => Math.hypot(s[0] - x, s[1] - z) > 1.25)) sites.push([x, z]); }
  const edge = Array.from({ length: 56 }, (_, i) => rim(i / 56 * 6.2832));
  const plates = sites.map(([x, z], n) => { let poly = edge; sites.forEach(([a, b], m) => { if (m === n || Math.hypot(a - x, b - z) > 11) return; const nx = a - x, nz = b - z, k = (a * a + b * b - x * x - z * z) / 2, side = p => p[0] * nx + p[1] * nz - k, out = []; poly.forEach((p, i) => { const q = poly[(i + 1) % poly.length], s = side(p), t = side(q); if (s <= 0) out.push(p); if ((s < 0) !== (t < 0)) { const u = s / (s - t); out.push([p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u]); } }); poly = out; });
    const c = poly.reduce((o, p) => [o[0] + p[0] / poly.length, o[1] + p[1] / poly.length], [0, 0]), size = Math.max(...poly.map(p => Math.hypot(p[0] - c[0], p[1] - c[1]))); return { c, size, p: poly.map(p => [p[0] - c[0], p[1] - c[1]]), x: c[0], z: c[1], y: 0, vx: 0, vz: 0, vy: 0, yaw: 0, spin: 0, tx: 0, tz: 0, hurt: 0, free: false, k: 1, n }; });
  const tris = []; for (const P of plates) { P.start = tris.length; const m = P.p.length; for (let i = 0; i < m; i++) { const a = P.p[i], b = P.p[(i + 1) % m]; tris.push([P, 0, 0, 0, 1], [P, b[0], 0, b[1], 0], [P, a[0], 0, a[1], 0]); // top
    tris.push([P, a[0], 0, a[1], 0], [P, b[0], 0, b[1], 0], [P, b[0] * 0.95, -THICK, b[1] * 0.95, 0], [P, a[0], 0, a[1], 0], [P, b[0] * 0.95, -THICK, b[1] * 0.95, 0], [P, a[0] * 0.95, -THICK, a[1] * 0.95, 0]); } P.end = tris.length; }
  const pos = new Float32Array(tris.length * 3), rest = new Float32Array(tris.length * 2), info = new Float32Array(tris.length * 2), g = new THREE.BufferGeometry(); // info: how far from the plate's edge, how damaged
  tris.forEach(([P, x, , z, e], i) => { rest[i * 2] = P.c[0] + x; rest[i * 2 + 1] = P.c[1] + z; info[i * 2] = e * P.size; });
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('rest', new THREE.BufferAttribute(rest, 2)); g.setAttribute('info', new THREE.BufferAttribute(info, 2).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(tris.length * 3).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  const ballU = { value: new THREE.Vector4(0, 0, 0, 0) }, mat = new THREE.MeshStandardMaterial({ roughness: 0.1, metalness: 0, envMapIntensity: 1.1, flatShading: true });
  mat.onBeforeCompile = sh => { sh.uniforms.uT = time; sh.uniforms.uB = ballU;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 rest,info; varying vec2 vR,vI; varying float vTop;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvR=rest; vI=info; vTop=position.y;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vR,vI; varying float vTop; uniform float uT; uniform vec4 uB; float h1(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); } float n1(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
      float shard(vec2 p,float w){ vec2 c=floor(p); float a=9.,b=9.; for(int i=-1;i<2;i++) for(int j=-1;j<2;j++){ vec2 g=c+vec2(float(i),float(j)); vec2 o=g+vec2(h1(g),h1(g+7.3))-p; float d=dot(o,o); if(d<a){ b=a; a=d; } else b=min(b,d); } return 1.-smoothstep(0.,w,sqrt(b)-sqrt(a)); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { vec2 P=vR; float big=n1(P*.22),mid=n1(P*.9+4.),hurt=vI.y; vec3 ice=mix(vec3(.20,.50,.66),vec3(.48,.76,.86),smoothstep(.2,.8,big*.65+mid*.35)); // deep, then milky
        float milk=smoothstep(.55,.85,n1(P*.5+9.)*.7+n1(P*2.1)*.3); ice=mix(ice,vec3(.80,.92,.97),milk*.55); float old=shard(P*.42,.018)*step(.45,n1(P*.3)); ice=mix(ice,vec3(.9,.97,1.),old*.55);
        float skate=0.; for(int i=0;i<4;i++){ float a=float(i)*1.7+.4; vec2 q=mat2(cos(a),-sin(a),sin(a),cos(a))*P; float w=q.y+sin(q.x*.55+a*3.)*1.3+float(i)*1.9; skate=max(skate,(1.-smoothstep(.0,.035,abs(fract(w*.28)-.5)/.28))*smoothstep(.35,.6,n1(q*.6+a))); } ice=mix(ice,vec3(.88,.96,1.),skate*.5);
        float edgeD=1.-length((P-vec2(${CX.toFixed(1)},${CZ.toFixed(1)}))/vec2(${RX.toFixed(1)},${RZ.toFixed(1)})); ice=mix(ice,vec3(.86,.93,1.),smoothstep(.10,-.01,edgeD+(mid-.5)*.05));
        float fw=fwidth(vI.x)*1.2, line=(1.-smoothstep(.0,.05+fw+hurt*.05,vI.x))*smoothstep(.02,.25,hurt), web=max(shard(P*1.1,.03+hurt*.05),shard(P*2.7+3.,.05)*smoothstep(.5,1.,hurt))*smoothstep(.15,.6,hurt); ice=mix(ice,vec3(.97,.99,1.),clamp(line+web*.85+smoothstep(.6,1.,hurt)*.22,0.,1.)); diffuseColor.rgb=ice; }`);
  };
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.castShadow = false; scene.add(mesh);
  // What was underneath: still, dark and very cold. And three thin trickles that find their own way down the hill.
  const LEVEL = -0.1, STILL = { x: 0, z: 0 }, wet = { value: 0 }, pond = { value: 0 }, NOISE = 'float h1(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); } float n1(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }';
  const wm = (frag, extra = {}) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: time, k: wet, a: pond, ...extra }, vertexShader: GL() + ' varying vec2 u; varying vec3 w; void main(){ u=uv; vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; p.xyz+=BEND(p.xz); gl_Position=projectionMatrix*viewMatrix*p; }', fragmentShader: `uniform float t,k,a; varying vec2 u; varying vec3 w; ${NOISE} void main(){ ${frag}\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }` });
  const disc = new THREE.Shape(edge.map(p => new THREE.Vector2(p[0], -p[1]))), water = new THREE.Mesh(new THREE.ShapeGeometry(disc).rotateX(-Math.PI / 2), wm('float q=n1(w.xz*.9+t*vec2(.25,-.3))*.6+n1(w.xz*2.1-t*vec2(.3,.2))*.4; vec3 c=mix(vec3(.05,.27,.42),vec3(.16,.50,.64),q); c+=vec3(.7,.85,1.)*smoothstep(.66,.74,q)*.35; gl_FragColor=vec4(c,a*.95);')); water.position.y = LEVEL; water.visible = false; water.frustumCulled = false; water.renderOrder = 1; scene.add(water);
  for (const [n, x1, a0] of [[0, -6.5, 1.0], [1, 1.5, 2.2], [2, 8, 0.4]]) { const P = [], U = [], I = [], z1 = CZ - RZ * Math.sqrt(Math.max(0, 1 - ((x1 - CX) / RX) ** 2)), LEN = 46 + n * 9; for (let i = 0; i <= 90; i++) { const s = i / 90, x = x1 + Math.sin(s * 9 + a0) * 1.5 * s + Math.sin(s * 23 + a0) * 0.35, wd = 0.34 * (1 - s * 0.55) + 0.1 * Math.sin(s * 31 + n); for (const e of [-1, 1]) { P.push(x + e * wd, 0.03, z1 + 0.8 - s * LEN); U.push(e, s); } if (i < 90) { const b = i * 2; I.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); G.setIndex(I); const m = new THREE.Mesh(G, wm('float e=1.-abs(u.x)-(n1(w.xz*2.3)-.5)*.5; float go=smoothstep(k*1.05,k*1.05-.05,u.y+(n1(w.xz*3.)-.5)*.02); float f=n1(vec2(u.x*2.,u.y*60.+t*3.2)); vec3 c=mix(vec3(.34,.66,.80),vec3(.80,.95,1.),smoothstep(.5,.8,f)); gl_FragColor=vec4(c,smoothstep(0.,.35,e)*go*(1.-u.y*.5)*.9);')); m.material.side = THREE.DoubleSide; m.material.polygonOffset = true; m.material.polygonOffsetFactor = -4; m.frustumCulled = false; m.renderOrder = 1; scene.add(m); }
  const v = new THREE.Vector3(), e = new THREE.Euler();
  function write(P) { e.set(P.tx, P.yaw, P.tz); for (let i = P.start; i < P.end; i++) { const t = tris[i]; v.set(t[1] * P.k, t[2] * Math.min(1, P.k * 1.5), t[3] * P.k).applyEuler(e); pos[i * 3] = P.x + v.x; pos[i * 3 + 1] = P.y + 0.035 + v.y; pos[i * 3 + 2] = P.z + v.z; info[i * 2 + 1] = P.hurt; } }
  plates.forEach(write);

  let strain = 0, broken = 0, bowl = 0, front = 0, from = [CX, CZ], ticking = 0, wasAir = false, dirty = false, warned = 0; const H = ground.H, NX = ground.NX, x0 = ground.x0, cell = ground.cell, orig = new Map();
  // The bed drops out from under the ice, which is what was holding the water in.
  function dig(k) { const z0 = ground.z0, j0 = Math.floor((CZ - RZ - z0) / cell), j1 = Math.ceil((CZ + RZ - z0) / cell), i0 = Math.floor((CX - RX - x0) / cell), i1 = Math.ceil((CX + RX - x0) / cell); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = inside(x0 + (i + 0.5) * cell, z0 + (j + 0.5) * cell); if (d <= 0) continue; const o = j * NX + i, want = -0.34 * Math.min(1, d * 7) * k; if (H[o] > want) H[o] = want; } ground.touch(i0, j0, i1, j1); }
  function collapse(api, x, z) {
    broken = 0.001; from = [x, z]; front = 0; sfx.crack(1); sfx.splash(0.8); api.shake(0.45); api.blast(x, z, 6 + api.ball.r * 2, 2.4, 1); const who = api.ents.filter(o => o.person && /idle|flee/.test(o.st) && inside(o.x, o.z) > 0); if (who[0]) api.say(who[0], 'It said SIX people!', 2.2);
    water.visible = true;
  }
  return {
    plates, get broken() { return broken > 0; }, collapse, holds: (x, z) => (broken ? -1 : inside(x, z)),
    step(dt, api) {
      const { ball } = api, r = ball.r, k = inside(ball.x, ball.z), sp = Math.hypot(ball.vx, ball.vz); ballU.value.set(ball.x, ball.z, r, 0);
      if (!broken) {
        if (k > 0 && !ball.air) {
          const thump = wasAir ? 0.7 + r * 0.6 : 0; strain += dt * (0.75 + r * 0.4) + thump * 0.5; ticking -= dt * (1 + strain * 4 + sp * 0.1);
          for (const P of plates) { const d = Math.hypot(P.x - ball.x, P.z - ball.z), reach = 1.1 + r * 1.6 + strain * 6.5; if (d < reach) { const h = Math.min(1, P.hurt + (dt * (1.6 + r) + thump) * (1 - d / reach) * 1.9); if (h - P.hurt > 0.002) { P.hurt = h; dirty = true; P.soft = true; } } }
          if (ticking < 0) { ticking = 0.35 + Math.random() * 0.3; sfx.crack(0.4 + strain * 0.6); const a = Math.random() * 6.28, d = r + Math.random() * 2; for (let i = 0; i < 5; i++) spray(ball.x + Math.cos(a) * d, 0.08, ball.z + Math.sin(a) * d, Math.random() * 2 - 1, 1.5 + Math.random() * 1.5, Math.random() * 2 - 1, 0.03, 0xffffff); api.shake(0.16 + strain * 0.1); }
          if (strain > 0.35 && !warned++) { const w = api.ents.find(o => o.person && o.st === 'idle' && inside(o.x, o.z) > 0); if (w) api.say(w, 'Did anyone hear that?', 1.8); }
          if (strain > 1) collapse(api, ball.x, ball.z);
        } else strain = Math.max(0, strain - dt * 0.05);
        wasAir = ball.air; if (dirty) { dirty = false; for (const P of plates) if (P.soft) { P.soft = false; P.y = -P.hurt * 0.03; write(P); } g.attributes.position.needsUpdate = g.attributes.info.needsUpdate = true; } return;
      }
      broken += dt; if (broken > 60) return; if (bowl < 1) { bowl = Math.min(1, bowl + dt * 1.6); dig(bowl); } wet.value = Math.min(1, broken / 9); pond.value = Math.min(1, broken * 1.5);
      if (front < 50) { const was = front; front += dt * 17; for (const P of plates) { const d = Math.hypot(P.c[0] - from[0], P.c[1] - from[1]); if (P.free || d > front) continue; P.free = true; P.hurt = Math.max(P.hurt, 0.55); P.vy = 1.1 + Math.random() * 1.1; P.spin = (Math.random() - 0.5) * 1.2; P.wx = (Math.random() - 0.5) * 5; P.wz = (Math.random() - 0.5) * 5; P.vx = (P.c[0] - from[0]) / (d + 1) * 1.6; P.vz = (P.c[1] - from[1]) / (d + 1) * 1.6; if (Math.random() < 0.5) sfx.crack(1); for (let i = 0; i < 3; i++) spray(P.x + Math.random() - 0.5, 0.1, P.z + Math.random() - 0.5, (Math.random() - 0.5) * 1.6, 1.6 + Math.random() * 2, (Math.random() - 0.5) * 1.6, 0.05 + Math.random() * 0.03, Math.random() < 0.5 ? 0xffffff : 0xbfe9ff);}  }
      for (const P of plates) { if (!P.free) continue; if (P.k <= 0.02) continue;
        const d = inside(P.x, P.z) > 0.02 ? 0.2 : 0, f = STILL, float = (d ? LEVEL : ground.height(P.x, P.z)) + (d ? Math.sin(time.value * 2.1 + P.n) * 0.03 : 0), c = Math.min(1, dt * (d > 0.05 ? 1.7 : 3.5)), air = P.y > float + 0.05;
        if (!air) { P.vx += ((d > 0.03 ? f.x : 0) - P.vx) * c; P.vz += ((d > 0.03 ? f.z : 0) - P.vz) * c; }
        { const dx = P.x - ball.x, dz = P.z - ball.z, q = Math.hypot(dx, dz) || 1, m = r * 0.8 + P.size * 0.6; if (q < m && ball.y - r < 1) { const u = (m - q) * 7 * dt * (1 + sp * 0.3); P.vx += dx / q * u * 6; P.vz += dz / q * u * 6; P.wx = (P.wx || 0) + dz / q * u * 2.2; P.wz = (P.wz || 0) - dx / q * u * 2.2; } }
        P.vy -= 14 * dt; P.y += P.vy * dt; if (P.y < float) { if (P.vy < -2.5) for (let i = 0; i < 4; i++) spray(P.x, 0.1, P.z, (Math.random() - 0.5) * 3, 2 + Math.random() * 2, (Math.random() - 0.5) * 3, 0.06, 0xd6f0ff); P.y += (float - P.y) * Math.min(1, dt * 9); P.vy = Math.max(P.vy * 0.2, -0.5); }
        P.x += P.vx * dt; P.z = Math.max(L.wall + 2, P.z + P.vz * dt); P.x = Math.max(-L.half, Math.min(L.half, P.x)); P.yaw += P.spin * dt; P.spin *= 1 - dt * 0.6; for (const a of ['x', 'z']) { const w = 'w' + a, t = 't' + a; P[w] = (P[w] || 0) + (-P[t] * 26 - (P[w] || 0) * 2.2) * dt; P[t] = Math.max(-0.7, Math.min(0.7, P[t] + P[w] * dt)); }
        P.k += (0.93 - P.k) * Math.min(1, dt * 3); write(P); }
      g.attributes.position.needsUpdate = g.attributes.info.needsUpdate = true;
    },
  };
}
