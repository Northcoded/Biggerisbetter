// Ground you can dent. A grid of heights, 10 cm apart: things press in, what they push out piles up at the
// rim, and anything too steep slides. The grid feeds both the picture (as a texture) and the physics.
import * as THREE from 'three';
import { sandTex, PHONE } from './look.js';
const CELL = 0.1, NX = 1024, NZ = 512, TILE = 64, X0 = -NX * CELL / 2, Z0 = -31.6, TX = NX / TILE, TZ = NZ / TILE;
const REPOSE = 0.062; // steepest step between neighbouring cells: about 32 degrees, like dry sand

export function createGround(scene, renderer, L, time) {
  const H = new Float32Array(NX * NZ), half = new Uint16Array(NX * NZ), dirty = new Set(), dug = new Set(), loose = new Map();
  const tex = new THREE.DataTexture(half, NX, NZ, THREE.RedFormat, THREE.HalfFloatType); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.unpackAlignment = 2; tex.needsUpdate = true;
  const tileData = new Uint16Array(TILE * TILE), tile = new THREE.DataTexture(tileData, TILE, TILE, THREE.RedFormat, THREE.HalfFloatType); tile.unpackAlignment = 2;
  const cx = x => (x - X0) / CELL - 0.5, cz = z => (z - Z0) / CELL - 0.5;
  const clampI = (v, n) => (v < 1 ? 1 : v > n - 2 ? n - 2 : v);
  const touch = (i0, j0, i1, j1) => { for (let b = Math.floor(j0 / TILE); b <= Math.floor(j1 / TILE); b++) for (let a = Math.floor(i0 / TILE); a <= Math.floor(i1 / TILE); a++) if (a >= 0 && b >= 0 && a < TX && b < TZ) { dirty.add(b * TX + a); dug.add(b * TX + a); } };
  const box = (x, z, R) => [clampI(Math.floor(cx(x - R)), NX), clampI(Math.floor(cz(z - R)), NZ), clampI(Math.ceil(cx(x + R)), NX), clampI(Math.ceil(cz(z + R)), NZ)];

  function height(x, z) {
    const u = cx(x), w = cz(z); if (u < 0 || w < 0 || u >= NX - 1 || w >= NZ - 1) return 0;
    const i = u | 0, j = w | 0, f = u - i, g = w - j, k = j * NX + i; return (H[k] * (1 - f) + H[k + 1] * f) * (1 - g) + (H[k + NX] * (1 - f) + H[k + NX + 1] * f) * g;
  }
  // Steep edges crumble. Swept over a small window, a little each step, so banks visibly slump.
  function slump(i0, j0, i1, j1) {
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * NX + i; for (const o of [1, NX]) { const d = H[k] - H[k + o]; if (d > REPOSE) { const m = (d - REPOSE) * 0.3; H[k] -= m; H[k + o] += m; } else if (d < -REPOSE) { const m = (-d - REPOSE) * 0.3; H[k] += m; H[k + o] -= m; } } }
  }
  // Banks go on crumbling for a while after whatever disturbed them has gone.
  const stir = (i0, j0, i1, j1) => { for (let b = j0 >> 5; b <= j1 >> 5; b++) for (let a = i0 >> 5; a <= i1 >> 5; a++) loose.set(b * (NX >> 5) + a, 1.6); };
  function crumble(dt) {
    let n = 0; for (const [t, left] of loose) { if (n++ > (PHONE ? 10 : 24)) break; const a = (t % (NX >> 5)) << 5, b = Math.floor(t / (NX >> 5)) << 5, i0 = Math.max(1, a), j0 = Math.max(1, b), i1 = Math.min(NX - 2, a + 31), j1 = Math.min(NZ - 2, b + 31); let moved = 0;
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * NX + i, h = H[k]; if (h === 0 && H[k + 1] === 0 && H[k + NX] === 0) continue; for (const o of [1, NX, NX + 1, NX - 1]) { const d = h - H[k + o], lim = (o === 1 || o === NX ? 0.052 : 0.074); if (d > lim) { const m = (d - lim) * 0.13; H[k] -= m; H[k + o] += m; moved += m; } else if (d < -lim) { const m = (-d - lim) * 0.13; H[k] += m; H[k + o] -= m; moved += m; } } }
      loose.delete(t); if (moved > 0.0015) { touch(i0 - 1, j0, i1 + 1, j1 + 1); if (left > dt) loose.set(t, left - dt); } }
  }
  // Press a sphere of radius r, with its lowest point at height y0, into the ground. (vx, vz) throws more of the spoil forwards.
  function press(x, z, r, y0, vx = 0, vz = 0) {
    const a = Math.sqrt(Math.max(0.0001, 2 * r * Math.max(0.01, 0.12 - y0))), rim = a * 1.7 + 0.15, [i0, j0, i1, j1] = box(x, z, rim); let moved = 0;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const dx = X0 + (i + 0.5) * CELL - x, dz = Z0 + (j + 0.5) * CELL - z, d2 = dx * dx + dz * dz; if (d2 >= r * r) continue; const y = y0 + r - Math.sqrt(r * r - d2), k = j * NX + i; if (H[k] > y) { moved += H[k] - y; H[k] = y; } }
    if (moved < 1e-5) return 0;
    const at = Math.sqrt(2 * r * Math.max(0.005, -y0)), sp = Math.hypot(vx, vz) || 1; let sum = 0; const w = (dx, dz) => { const d = Math.hypot(dx, dz); if (d < at * 0.92 || d > rim) return 0; const t = (d - at * 0.92) / (rim - at * 0.92), f = (dx * vx + dz * vz) / (d * sp); return (1 - t) * (1 - t) * (0.55 + 0.45 * Math.min(1, t * 8)) * (f < -0.3 ? 0.15 : 1 + 0.35 * f); };
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) sum += w(X0 + (i + 0.5) * CELL - x, Z0 + (j + 0.5) * CELL - z);
    if (sum > 0) { const each = moved * 1.0 / sum, cap = r * 0.34 + 0.08; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const q = w(X0 + (i + 0.5) * CELL - x, Z0 + (j + 0.5) * CELL - z); if (q) { const k = j * NX + i; H[k] = Math.min(cap, H[k] + each * q); } } }
    slump(i0, j0, i1, j1); touch(i0, j0, i1 + 1, j1 + 1); stir(i0, j0, i1, j1); return moved;
  }
  // A quick bowl-shaped dent with a raised lip: footprints, landing bricks, a whole roof.
  function dent(x, z, R, depth) {
    const [i0, j0, i1, j1] = box(x, z, R * 1.6 + CELL); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = Math.hypot(X0 + (i + 0.5) * CELL - x, Z0 + (j + 0.5) * CELL - z) / R; if (d > 1.6) continue; const k = j * NX + i; H[k] = Math.max(-0.75, H[k] + (d < 1 ? -depth * (1 - d * d) : depth * 0.32 * Math.sin((d - 1) / 0.6 * Math.PI))); }
    slump(i0, j0, i1, j1); touch(i0, j0, i1 + 1, j1 + 1); stir(i0, j0, i1, j1);
  }
  // Tip a heap of sand onto the beach. It slumps to its own angle.
  function heap(x, z, R, h) { const [i0, j0, i1, j1] = box(x, z, R); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = Math.hypot(X0 + (i + 0.5) * CELL - x, Z0 + (j + 0.5) * CELL - z) / R; if (d < 1) H[j * NX + i] += h * (1 - d * d) * (0.8 + Math.random() * 0.4); } touch(i0, j0, i1 + 1, j1 + 1); stir(i0, j0, i1, j1); }

  // Ripples from heavy landings, travelling outwards.
  const waves = Array.from({ length: 3 }, () => new THREE.Vector4(0, 0, 0, 0)), info = Array.from({ length: 3 }, () => new THREE.Vector4(1, 1, 1, 0)); let wi = 0;
  function ripple(x, z, amp, speed, reach) { waves[wi].set(x, z, 0, amp); info[wi].set(speed, reach, 0.3 + amp * 1.0, 0); wi = (wi + 1) % 3; }

  // ---- The picture: a fine mesh where you play, coarse skirts beyond
  const col = new THREE.Color(), c1 = new THREE.Color(0xf2d8ae), c2 = new THREE.Color(0xe3c7a0), bed = z => -THREE.MathUtils.clamp((z - L.sea - 1.5) * 0.3, 0, 4);
  const plane = (x0, z0, x1, z1, nx, nz) => { const g = new THREE.PlaneGeometry(1, 1, nx, nz), p = g.attributes.position, C = new Float32Array(p.count * 3), N = g.attributes.normal; for (let i = 0; i < p.count; i++) { const x = x0 + (p.getX(i) + 0.5) * (x1 - x0), z = z0 + (0.5 - p.getY(i)) * (z1 - z0); p.setXYZ(i, x, bed(z), z); N.setXYZ(i, 0, 1, 0); col.lerpColors(c1, c2, 0.5 + 0.5 * Math.sin(x * 0.31 + z * 0.17) * Math.cos(z * 0.4 - x * 0.12)).toArray(C, i * 3); } g.setAttribute('color', new THREE.BufferAttribute(C, 3)); return g; };
  const tW = { value: null }, X1 = X0 + NX * CELL, Z1 = Z0 + NZ * CELL, mat = material(L, time, tex, waves, info, tW), add = g => { const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.frustumCulled = false; scene.add(m); };
  add(plane(X0, Z0, X1, Z1, PHONE ? 240 : 400, PHONE ? 120 : 200)); add(plane(-160, Z0, X0, 56, 10, 30)); add(plane(X1, Z0, 160, 56, 10, 30)); add(plane(X0, Z1, X1, 56, 40, 14));

  // ---- Water. The sea finds its way into anything you dig below its level, runs along it, and soaks away.
  const WC = 0.2, WX = 512, WZ = 58, WZ0 = Z0 + NZ * CELL - WZ * WC, bedH = new Float32Array(WX * WZ), D = new Float32Array(WX * WZ), damp = new Float32Array(WX * WZ), out = new Float32Array(WX * WZ * 4), seaAt = new Float32Array(WX);
  const wt = new THREE.DataTexture(out, WX, WZ, THREE.RGBAFormat, THREE.FloatType); wt.minFilter = wt.magFilter = THREE.NearestFilter; wt.needsUpdate = true; tW.value = wt; const jo = NZ - WZ * 2; let ft = 0, live = 0, flooded = false;
  function flood(dt) {
    ft += dt; if (ft < (PHONE ? 1 / 15 : 1 / 24)) return; const T = Math.min(ft, 0.1), first = !flooded; flooded = true; const i0 = first ? 0 : Math.max(0, Math.floor((bx - 13 - X0) / WC)), i1 = first ? WX : Math.min(WX, i0 + 130); if (i1 - i0 < 2 || (bz < L.sea - 22 && !first)) return; ft = 0; const S = 0.022 + 0.012 * Math.sin(time.value * 0.75); live = 0;
    for (let i = i0; i < i1; i++) { const x = X0 + (i + 0.5) * WC; seaAt[i] = L.sea + Math.sin(x * 0.3) * 0.5 + Math.sin(x * 0.11 + 1) * 0.8 + Math.sin(time.value * 0.75) * 0.9 + 0.35; }
    for (let j = 0; j < WZ; j++) { const z = WZ0 + (j + 0.5) * WC, b = bed(z); for (let i = i0; i < i1; i++) { const k = j * WX + i, a = (jo + j * 2) * NX + i * 2, h = bedH[k] = (H[a] + H[a + 1] + H[a + NX] + H[a + NX + 1]) * 0.25 + b;
      if (z > seaAt[i]) D[k] = Math.max(0, S - h); else if (D[k] > 0) { D[k] = Math.max(0, D[k] - T * (h > -0.02 ? 0.12 : 0.004 + 0.0035 * (L.sea - z))); } } }
    for (let it = 0; it < 3; it++) for (let j = 0; j < WZ; j++) for (let i = i0; i < i1; i++) { const k = j * WX + i, dk = D[k]; 
      if (i < i1 - 1) { const n = k + 1, dn = D[n]; if (dk > 0.004 || dn > 0.004) { let q = (bedH[k] + D[k] - bedH[n] - dn) * 0.23; q = q > 0 ? Math.min(q, D[k] * 0.24) : Math.max(q, -dn * 0.24); D[k] -= q; D[n] += q; } }
      if (j < WZ - 1) { const n = k + WX, dn = D[n]; if (D[k] > 0.004 || dn > 0.004) { let q = (bedH[k] + D[k] - bedH[n] - dn) * 0.23; q = q > 0 ? Math.min(q, D[k] * 0.24) : Math.max(q, -dn * 0.24); D[k] -= q; D[n] += q; } } }
    // For the picture: surface level, depth, dampness left behind. Dry cells beside water borrow its level so the edge meets the bank cleanly.
    for (let j = 0; j < WZ; j++) for (let i = i0; i < i1; i++) { const k = j * WX + i, wet = D[k] > 0.006; if (wet) live++; damp[k] += ((wet ? 1 : 0) - damp[k]) * Math.min(1, T * (wet ? 5 : 0.12)); let lv = bedH[k] + D[k], on = wet ? 1 : 0;
      if (!wet) { let s = 0, n = 0; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const ii = i + a, jj = j + b; if (ii < 0 || jj < 0 || ii >= WX || jj >= WZ) continue; const m = jj * WX + ii; if (D[m] > 0.006) { s += bedH[m] + D[m]; n++; } } if (n) { lv = s / n; on = 1; } else lv = -1; }
      const o = k * 4; out[o] = lv; out[o + 1] = on; out[o + 2] = damp[k]; }
    wt.needsUpdate = true; pool.visible = true;
  }
  const waterAt = (x, z) => { const i = Math.floor((x - X0) / WC), j = Math.floor((z - WZ0) / WC); return i < 0 || j < 0 || i >= WX || j >= WZ ? 0 : D[j * WX + i]; };
  const pg = new THREE.PlaneGeometry(WX * WC, WZ * WC, 1, 1); pg.rotateX(-Math.PI / 2); const pool = new THREE.Mesh(pg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: time, tW, tH: { value: tex } }, vertexShader: 'varying vec3 w; void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
    fragmentShader: `uniform float t; uniform sampler2D tW,tH; varying vec3 w; const vec2 O=vec2(${X0.toFixed(3)},${(WZ0).toFixed(3)}),N=vec2(${WX}.,${WZ}.);
      float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      float gH(vec2 p){ return texture2D(tH,(p-vec2(${X0.toFixed(3)},${Z0.toFixed(3)}))/vec2(${(NX * CELL).toFixed(3)},${(NZ * CELL).toFixed(3)})).r-max(0.,p.y-${(L.sea + 1.5).toFixed(1)})*.3; }
      void main(){ vec2 g=(w.xz-O)/${WC}-.5,i=floor(g),f=fract(g); float lv=0.,k=0.; for(int a=0;a<2;a++) for(int b=0;b<2;b++){ vec4 s=texture2D(tW,(i+vec2(a,b)+.5)/N); float q=(a==0?1.-f.x:f.x)*(b==0?1.-f.y:f.y)*step(.5,s.g); lv+=s.r*q; k+=q; } if(k<.02) discard; lv/=k;
        float gr=gH(w.xz),d=lv-gr; if(d<.002||gr>-.016) discard; vec3 V=normalize(cameraPosition-w); vec2 q=w.xz*5.; float e=.12,a0=n(q+t*vec2(.9,-1.3))+n(q*2.1-t*1.1)*.5,ax=n(q+vec2(e,0.)+t*vec2(.9,-1.3))+n((q+vec2(e,0.))*2.1-t*1.1)*.5,az=n(q+vec2(0.,e)+t*vec2(.9,-1.3))+n((q+vec2(0.,e))*2.1-t*1.1)*.5;
        vec3 Nn=normalize(vec3((a0-ax)*.55,1.,(a0-az)*.55)); float F=.03+.97*pow(1.-max(dot(Nn,V),0.),5.); float sp=pow(max(dot(reflect(-normalize(vec3(-.55,.62,.38)),Nn),V),0.),160.);
        vec3 c=mix(vec3(.30,.50,.44),vec3(.07,.36,.36),smoothstep(0.,.25,d))+vec3(.55,.70,.92)*F*.9+vec3(1.,.85,.6)*sp*3.; float foam=smoothstep(.028,.004,d)*smoothstep(.35,.6,n(w.xz*9.+t*.4)); c=mix(c,vec3(.93,.95,.95),foam*.45); gl_FragColor=vec4(c,clamp(smoothstep(.0,.02,d)*.45+d*2.2+foam*.5,0.,.9));
#include <tonemapping_fragment>
#include <colorspace_fragment>
 }` }));
  pool.position.set(X0 + WX * WC / 2, 0.012, WZ0 + WZ * WC / 2); pool.renderOrder = 1; pool.visible = false; scene.add(pool);

  let sweep = 0;
  let bx = 0, bz = 0;
  function update(dt, x = 0, z = 0) {
    bx = x; bz = z; crumble(dt);
    for (let i = 0; i < 3; i++) if (waves[i].w > 0) { waves[i].z += dt; if (waves[i].z * info[i].x > info[i].y) waves[i].w = 0; }
    // The tide slowly smooths what it reaches, one strip at a time: a few seconds in the surf, much longer up the beach.
    const w = 32, i0 = sweep * w, jt = Math.floor(cz(L.sea - 4)); sweep = (sweep + 1) % (NX / w); let any = false; for (let j = jt; j < NZ; j++) { const z = Z0 + (j + 0.5) * CELL, k0 = 1 - 0.006 - 0.07 * THREE.MathUtils.smoothstep(z, L.sea - 1.5, L.sea + 3); for (let i = i0; i < i0 + w; i++) { const k = j * NX + i; if (H[k] > 0.002 || H[k] < -0.002) { H[k] *= k0; any = true; } else H[k] = 0; } }
    if (any) touch(i0, jt, i0 + w - 1, NZ - 1); flood(dt);
  }
  const src = new THREE.Box2(new THREE.Vector2(0, 0), new THREE.Vector2(TILE, TILE)), dst = new THREE.Vector2();
  function upload() { let n = 0; for (const t of dirty) { if (n++ > 6) break; dirty.delete(t); const a = t % TX * TILE, b = Math.floor(t / TX) * TILE; for (let j = 0; j < TILE; j++) for (let i = 0; i < TILE; i++) tileData[j * TILE + i] = THREE.DataUtils.toHalfFloat(H[(b + j) * NX + a + i]); tile.needsUpdate = true; renderer.copyTextureToTexture(tile, tex, src, dst.set(a, b)); } }
  renderer.initTexture(tex);
  return { x0: X0, z0: Z0, dug, floor: (x, z) => height(x, z) + bed(z), heap, waterAt, height, press, dent, ripple, update, upload, waves, info };
}

function material(L, time, tex, waves, info, tW) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, envMapIntensity: 0.7 }), head = `uniform sampler2D tH; uniform vec4 uW[3],uI[3];
    float gH(vec2 p){ vec2 q=(p-vec2(${X0.toFixed(3)},${Z0.toFixed(3)}))/vec2(${(NX * CELL).toFixed(3)},${(NZ * CELL).toFixed(3)}); if(q.x<=0.||q.y<=0.||q.x>=1.||q.y>=1.) return 0.; return texture2D(tH,q).r; }
    float gW(vec2 p){ float s=0.; for(int i=0;i<3;i++) if(uW[i].w>0.){ float d=distance(p,uW[i].xy),f=uW[i].z*uI[i].x,k=(d-f)/uI[i].z; s+=uW[i].w*exp(-k*k)*(1.-smoothstep(0.,uI[i].y,d)); } return s; }`;
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, { tSand: { value: sandTex }, uT: time, tH: { value: tex }, uW: { value: waves }, uI: { value: info }, tW });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wP;' + head).replace('#include <begin_vertex>', '#include <begin_vertex>\nvec2 vp=position.xz; transformed.y+=(gH(vp)*2.+gH(vp+vec2(.16,.07))+gH(vp+vec2(-.07,.16))+gH(vp+vec2(-.16,-.07))+gH(vp+vec2(.07,-.16)))/6.+gW(vp); wP=transformed;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 wP; uniform sampler2D tSand,tW; uniform float uT; float wet; vec3 sN,gN;' + head)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 P=wP.xz; float e=.09,h0=gH(P); vec2 G=vec2(gH(P+vec2(e,0.))-gH(P-vec2(e,0.)),gH(P+vec2(0.,e))-gH(P-vec2(0.,e)))/(2.*e); G=G*.7+vec2(gH(P+vec2(.24,0.))-gH(P-vec2(.24,0.)),gH(P+vec2(0.,.24))-gH(P-vec2(0.,.24)))/.48*.3;
        G+=vec2(gW(P+vec2(.1,0.))-gW(P-vec2(.1,0.)),gW(P+vec2(0.,.1))-gW(P-vec2(0.,.1)))/.2; gN=vec3(-G.x,0.,-G.y)*1.15; float packed_=smoothstep(-.015,-.09,h0), loose=smoothstep(.01,.07,h0);
        vec3 s1=texture2D(tSand,P*.19).rgb,s2=texture2D(tSand,P.yx*.043+.37).rgb,s3=texture2D(tSand,P*.9).rgb; diffuseColor.rgb*=mix(1.,s1.r*2.,.2*(1.-packed_*.75))*mix(1.,s2.r*2.,.3)*mix(1.,s3.r*2.,.12+loose*.15);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.70,.63,.56),packed_)*mix(1.,1.05,loose);
        wet=smoothstep(-4.2,-.4,P.y-(${L.sea}.+sin(P.x*.3)*.5+sin(P.x*.11+1.)*.8)); { vec2 g=(P-vec2(${X0.toFixed(3)},${(Z0 + NZ * CELL - 58 * 0.2).toFixed(3)}))/.2-.5,i=floor(g),f=fract(g); if(i.y>=0.&&i.y<57.&&i.x>=0.&&i.x<511.){ vec2 N=vec2(512.,58.); float m=mix(mix(texture2D(tW,(i+.5)/N).b,texture2D(tW,(i+vec2(1.5,.5))/N).b,f.x),mix(texture2D(tW,(i+vec2(.5,1.5))/N).b,texture2D(tW,(i+1.5)/N).b,f.x),f.y); wet=max(wet,m*.95); } }
        diffuseColor.rgb*=mix(1.,.5,wet);
        sN=vec3((s1.gb*2.-1.)*.5*(1.-packed_*.85)*(1.-loose*.6)+(s2.gb*2.-1.)*.7*(1.-packed_*.6)+(s3.gb*2.-1.)*(.22+loose*.4),0.)*(1.-wet*.8);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(.95,.16,wet);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize((viewMatrix*vec4(normalize(vec3(0.,1.,0.)+gN+vec3(sN.x,0.,-sN.y)),0.)).xyz);'); };
  return m;
}
