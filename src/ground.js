// Ground you can dent. A grid of heights, 10 cm apart: things press in, what they push out piles up at the
// rim, and anything too steep slides. The grid feeds both the picture (as a texture) and the physics.
import * as THREE from 'three';
import { sandTex, PHONE } from './look.js';
import { createWater, GLSL } from './water.js';
import { GL } from './hill.js';
const CELL = 0.1, TILE = 64; let Z0 = -31.6, NX = 1024, NZ = 512, X0, TX, TZ; // a beach is wide, a ski run is long
const REPOSE = 0.062; // steepest step between neighbouring cells: about 32 degrees, like dry sand

export function createGround(scene, renderer, L, time) {
  [NX, NZ] = L.cells || [1024, 512]; X0 = -NX * CELL / 2; TX = NX / TILE; TZ = NZ / TILE; Z0 = -31.6; const LONG = !!L.long, STEP = TILE * 8; if (LONG) Z0 = Math.ceil((L.start[1] - 128 + 31.6) / (STEP * CELL)) * STEP * CELL - 31.6; const uZ = { value: Z0 }; // on a long run the grid is a window that travels down with you
  const H = new Float32Array(NX * NZ), half = new Uint16Array(NX * NZ), dirty = new Set(), dug = new Set(), loose = new Map();
  const tex = new THREE.DataTexture(half, NX, NZ, THREE.RedFormat, THREE.HalfFloatType); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.unpackAlignment = 2; tex.needsUpdate = true;
  const tileData = new Uint16Array(TILE * TILE), tile = new THREE.DataTexture(tileData, TILE, TILE, THREE.RedFormat, THREE.HalfFloatType); tile.unpackAlignment = 2;
  const cx = x => (x - X0) / CELL - 0.5, cz = z => (z - Z0) / CELL - 0.5;
  const clampI = (v, n) => (v < 1 ? 1 : v > n - 2 ? n - 2 : v);
  const touch = (i0, j0, i1, j1) => { for (let b = Math.floor(j0 / TILE); b <= Math.floor(j1 / TILE); b++) for (let a = Math.floor(i0 / TILE); a <= Math.floor(i1 / TILE); a++) if (a >= 0 && b >= 0 && a < TX && b < TZ) { dirty.add(b * TX + a); dug.add(b * TX + a); } };
  const box = (x, z, R) => [clampI(Math.floor(cx(x - R)), NX), clampI(Math.floor(cz(z - R)), NZ), clampI(Math.ceil(cx(x + R)), NX), clampI(Math.ceil(cz(z + R)), NZ)];

  const lump = Float32Array.from({ length: 4096 }, () => 0.35 + Math.random() * 1.3); // spoil comes out in clods, not ribbons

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
  const iced = (x, z) => L.ice && L.ice(x, z) > 0;
  function press(x, z, r, y0, vx = 0, vz = 0) {
    if (iced(x, z)) return 0;
    const a = Math.sqrt(Math.max(0.0001, 2 * r * Math.max(0.01, 0.12 - y0))), rim = a * 1.7 + 0.15, [i0, j0, i1, j1] = box(x, z, rim); let moved = 0;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const dx = X0 + (i + 0.5) * CELL - x, dz = Z0 + (j + 0.5) * CELL - z, d2 = dx * dx + dz * dz; if (d2 >= r * r) continue; const y = y0 + r - Math.sqrt(r * r - d2), k = j * NX + i; if (H[k] > y) { moved += H[k] - y; H[k] = y; } }
    if (moved < 1e-5) return 0;
    const at = Math.sqrt(2 * r * Math.max(0.005, -y0)), sp = Math.hypot(vx, vz) || 1; let sum = 0; const w = (dx, dz) => { const d = Math.hypot(dx, dz); if (d < at * 0.92 || d > rim) return 0; const t = (d - at * 0.92) / (rim - at * 0.92), f = (dx * vx + dz * vz) / (d * sp); return (1 - t) * (1 - t) * (0.55 + 0.45 * Math.min(1, t * 8)) * (f < -0.3 ? 0.15 : 1 + 0.35 * f); };
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) sum += w(X0 + (i + 0.5) * CELL - x, Z0 + (j + 0.5) * CELL - z);
    if (sum > 0) { const each = moved * 1.0 / sum, cap = r * 0.34 + 0.08; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const q = w(X0 + (i + 0.5) * CELL - x, Z0 + (j + 0.5) * CELL - z); if (q) { const k = j * NX + i; H[k] = Math.min(cap, H[k] + each * q * lump[(i * 7 + j * 131) & 4095]); } } }
    slump(i0, j0, i1, j1); touch(i0, j0, i1 + 1, j1 + 1); stir(i0, j0, i1, j1); return moved;
  }
  // A quick bowl-shaped dent with a raised lip: footprints, landing bricks, a whole roof.
  function dent(x, z, R, depth) {
    if (iced(x, z)) return;
    const [i0, j0, i1, j1] = box(x, z, R * 1.6 + CELL); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = Math.hypot(X0 + (i + 0.5) * CELL - x, Z0 + (j + 0.5) * CELL - z) / R; if (d > 1.6) continue; const k = j * NX + i; H[k] = Math.max(-0.75, H[k] + (d < 1 ? -depth * (1 - d * d) : depth * 0.32 * Math.sin((d - 1) / 0.6 * Math.PI))); }
    slump(i0, j0, i1, j1); touch(i0, j0, i1 + 1, j1 + 1); stir(i0, j0, i1, j1);
  }
  // Tip a heap of sand onto the beach. It slumps to its own angle.
  function heap(x, z, R, h) { if (iced(x, z)) return; const [i0, j0, i1, j1] = box(x, z, R); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = Math.hypot(X0 + (i + 0.5) * CELL - x, Z0 + (j + 0.5) * CELL - z) / R; if (d < 1) H[j * NX + i] += h * (1 - d * d) * (0.8 + Math.random() * 0.4); } touch(i0, j0, i1 + 1, j1 + 1); stir(i0, j0, i1, j1); }

  // Ripples from heavy landings, travelling outwards.
  const waves = Array.from({ length: 3 }, () => new THREE.Vector4(0, 0, 0, 0)), info = Array.from({ length: 3 }, () => new THREE.Vector4(1, 1, 1, 0)); let wi = 0;
  function ripple(x, z, amp, speed, reach) { waves[wi].set(x, z, 0, amp); info[wi].set(speed, reach, 0.3 + amp * 1.0, 0); wi = (wi + 1) % 3; }

  // ---- The picture: a fine patch that travels with the ball, a coarser beach around it, and skirts beyond
  const bed = L.frozen ? () => 0 : z => -THREE.MathUtils.clamp((z - L.sea - 1.5) * 0.3, 0, 4), X1 = X0 + NX * CELL, Z1 = Z0 + NZ * CELL;
  // Move the window on: what is behind you is forgotten, what is ahead is fresh.
  function advance() { const n = (NZ - STEP) * NX; H.copyWithin(STEP * NX, 0, n); H.fill(0, 0, STEP * NX); half.copyWithin(STEP * NX, 0, n); half.fill(0, 0, STEP * NX); Z0 -= STEP * CELL; uZ.value = Z0; loose.clear();
    for (const s of [dirty, dug]) { const was = [...s]; s.clear(); for (const t of was) if (t + 8 * TX < TX * TZ) s.add(t + 8 * TX); } tex.needsUpdate = true; coarse.position.z = Z0; api.moved++; }
  const water = createWater({ scene, time, tex, H, NX, NZ, cell: CELL, x0: X0, z0: Z0, bed, seaZ: L.sea, touch, frozen: L.frozen }), tW = { value: water.texture }, hole = { value: new THREE.Vector4(0, 0, 0, 0) };
  const plane = (x0, z0, x1, z1, nx, nz) => { const q = new THREE.PlaneGeometry(1, 1, nx, nz), p = q.attributes.position, N = q.attributes.normal; for (let i = 0; i < p.count; i++) { p.setXYZ(i, x0 + (p.getX(i) + 0.5) * (x1 - x0), 0, z0 + (0.5 - p.getY(i)) * (z1 - z0)); N.setXYZ(i, 0, 1, 0); } return q; };
  const mat = material(L, time, tex, waves, info, tW, hole, uZ), fine = material(L, time, tex, waves, info, tW, null, uZ), far = LONG && material(L, time, tex, waves, info, tW, hole, uZ, true), add = (q, m) => { const o = new THREE.Mesh(q, m); o.receiveShadow = true; o.frustumCulled = false; scene.add(o); return o; };
  const fineness = PHONE ? 0.8 : 0.4, far1 = Math.max(56, Z1 + 30); let coarse;
  if (LONG) { coarse = add(plane(X0, 0, X1, NZ * CELL, NX * CELL / 0.8, NZ * CELL / 0.8), mat); coarse.position.z = Z0; const top = L.near + 60, rows = Math.round((top + 31.6) / 5); add(plane(X0, -31.6, X1, top, 12, rows), far); add(plane(-190, -31.6, X0, top, 20, rows), mat); add(plane(X1, -31.6, 190, top, 20, rows), mat); }
  else { add(plane(X0, Z0, X1, Z1, NX * CELL / fineness, NZ * CELL / fineness), mat); add(plane(-160, Z0, X0, far1, 10, 30), mat); add(plane(X1, Z0, 160, far1, 10, 30), mat); add(plane(X0, Z1, X1, far1, 40, 14), mat); }
  const PN = PHONE ? 150 : 230, patch = add(plane(-PN / 2, -PN / 2, PN / 2, PN / 2, PN, PN), fine);
  function follow(x, z, r) { const s = r < 0.6 ? 0.1 : r < 1.2 ? 0.15 : r < 2.2 ? 0.2 : r < 4 ? 0.3 : 0.45, half = PN / 2 * s, px = Math.round(x / s) * s, pz = Math.round((z - half * 0.22) / s) * s; patch.scale.set(s, 1, s); patch.position.set(px, 0, pz); hole.value.set(px, pz, half - 0.12, half - 0.12); }
  const waterAt = water.at;

  let sweep = 0;
  let swash = 3;
  function update(dt, x = 0, z = 0, r = 0.3) {
    crumble(dt); follow(x, Math.max(z, L.wall + 8), r); if ((swash -= dt) <= 0) { swash = 7 + Math.random() * 5; if (!L.frozen && !water.surging) water.surge(0.1 + Math.random() * 0.1, 1.6); }
    for (let i = 0; i < 3; i++) if (waves[i].w > 0) { waves[i].z += dt; if (waves[i].z * info[i].x > info[i].y) waves[i].w = 0; }
    // The tide slowly smooths what it reaches, one strip at a time: a few seconds in the surf, much longer up the beach.
    if (LONG && Z0 > -31 && z - Z0 < 118) advance(); if (L.frozen) return;
    const w = 32, i0 = sweep * w, jt = Math.floor(cz(L.sea - 4)); sweep = (sweep + 1) % (NX / w); let any = false; for (let j = jt; j < NZ; j++) { const z = Z0 + (j + 0.5) * CELL, k0 = 1 - 0.006 - 0.07 * THREE.MathUtils.smoothstep(z, L.sea - 1.5, L.sea + 3); for (let i = i0; i < i0 + w; i++) { const k = j * NX + i; if (H[k] > 0.002 || H[k] < -0.002) { H[k] *= k0; any = true; } else H[k] = 0; } }
    if (any) touch(i0, jt, i0 + w - 1, NZ - 1); if (height(x, z) < -0.05) water.dig(x, z); water.update(dt);
  }
  const src = new THREE.Box2(new THREE.Vector2(0, 0), new THREE.Vector2(TILE, TILE)), dst = new THREE.Vector2();
  function upload() { let n = 0; for (const t of dirty) { if (n++ > 6) break; dirty.delete(t); const a = t % TX * TILE, b = Math.floor(t / TX) * TILE; for (let j = 0; j < TILE; j++) for (let i = 0; i < TILE; i++) tileData[j * TILE + i] = half[(b + j) * NX + a + i] = THREE.DataUtils.toHalfFloat(H[(b + j) * NX + a + i]); tile.needsUpdate = true; renderer.copyTextureToTexture(tile, tex, src, dst.set(a, b)); } }
  renderer.initTexture(tex);
  const api = { moved: 0, x0: X0, get z0() { return Z0; }, tx: TX, tz: TZ, H, NX, cell: CELL, touch, dug, floor: (x, z) => height(x, z) + bed(z), heap, water, waterAt, height, press, dent, ripple, update, upload, waves, info }; return api;
}

// Snow: blue in the hollows and glitter on top. However deep you dig, it is snow all the way down.
const SNOW = () => `{ vec3 snow=mix(vec3(.72,.805,.945),vec3(.87,.91,.97),.5+.5*sin(P.x*.31+P.y*.17)*cos(P.y*.4-P.x*.12)); snow*=mix(1.,s2.r*2.,.06); snow*=mix(vec3(1.),vec3(.60,.76,.99),clamp(cave*5.,0.,.8)); snow=mix(snow,vec3(.56,.72,.95),packed_*.55); snow=mix(snow,vec3(.42,.62,.92),smoothstep(-.14,-.45,h0)*.5); snow*=1.+clamp(-cave*2.,0.,.08);
          float comb=.5+.5*sin(P.x*16.); comb=mix(comb,.5,smoothstep(.25,.7,fwidth(P.x)*2.6)); float groom=smoothstep(7.5,6.,abs(P.x))*(1.-smoothstep(-.004,-.03,h0))*(1.-smoothstep(.01,.05,h0)); snow*=1.-groom*(.05+.07*comb);
          diffuseColor.rgb=snow; float tw=fract(sin(dot(floor(P*26.),vec2(12.99,78.23)))*43758.5); glint=step(.985,tw)*smoothstep(.42,.12,length(fract(P*26.)-.5))*pow(.5+.5*sin(tw*900.+dot(cameraPosition.xz,vec2(5.3,7.1))+uT*1.5),8.)*smoothstep(26.,8.,distance(cameraPosition.xz,P)); }`;
function material(L, time, tex, waves, info, tW, hole, uZ, outside = false) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95, envMapIntensity: 0.7 }), head = `uniform sampler2D tH; uniform float uZ; uniform vec4 uW[3],uI[3];
    float gH(vec2 p){ vec2 q=(p-vec2(${X0.toFixed(3)},uZ))/vec2(${(NX * CELL).toFixed(3)},${(NZ * CELL).toFixed(3)}); if(q.x<=0.||q.y<=0.||q.x>=1.||q.y>=1.) return 0.; return texture2D(tH,q).r; }
    float gW(vec2 p){ float s=0.; for(int i=0;i<3;i++) if(uW[i].w>0.){ float d=distance(p,uW[i].xy),f=uW[i].z*uI[i].x,k=(d-f)/uI[i].z; s+=uW[i].w*exp(-k*k)*(1.-smoothstep(0.,uI[i].y,d)); } return s${L.rink ? `*smoothstep(1.,1.12,length((p-vec2(${L.rink.x.toFixed(1)},${L.rink.z.toFixed(1)}))/vec2(${L.rink.rx.toFixed(1)},${L.rink.rz.toFixed(1)})))` : ''}; }`;
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, { uZ, tSand: { value: sandTex }, uT: time, tH: { value: tex }, uW: { value: waves }, uI: { value: info }, tW, uHole: hole || { value: new THREE.Vector4() } });
    sh.vertexShader = (L.frozen ? '#define HILL_VERT\n' : '') + sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wP; varying vec2 hG;' + (L.frozen ? '' : GL()) + head).replace('#include <begin_vertex>', '#include <begin_vertex>\nvec2 vp=(modelMatrix*vec4(position,1.)).xz; transformed.y+=-FZ*clamp((vp.y-${(L.sea + 1.5).toFixed(1)})*.3,0.,4.)+(gH(vp)*2.+gH(vp+vec2(.16,.07))+gH(vp+vec2(-.07,.16))+gH(vp+vec2(-.16,-.07))+gH(vp+vec2(.07,-.16)))/6.+gW(vp); wP=vec3(vp.x,transformed.y,vp.y); { hG=vec2(HILL(vp+vec2(.4,0.))-HILL(vp-vec2(.4,0.)),HILL(vp+vec2(0.,.4))-HILL(vp-vec2(0.,.4)))/.8; }'.replace('${(L.sea + 1.5).toFixed(1)}', (L.sea + 1.5).toFixed(1)).replace('-FZ*', L.frozen ? '-0.*' : '-'));
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 wP; varying vec2 hG; uniform vec4 uHole; uniform sampler2D tSand,tW; uniform float uT; float wet,glint=0.,ice=0.; vec3 sN,gN;' + head + (L.frozen ? '' : GLSL(X0, Z0)))
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 P=wP.xz; ${outside ? `if(P.y>uZ&&P.y<uZ+${(NZ * CELL).toFixed(1)}) discard;` : ''} ${hole ? 'if(abs(P.x-uHole.x)<uHole.z&&abs(P.y-uHole.y)<uHole.w) discard;' : ''} diffuseColor.rgb*=mix(vec3(.888,.687,.423),vec3(.768,.571,.352),.5+.5*sin(P.x*.31+P.y*.17)*cos(P.y*.4-P.x*.12)); float e=.09,h0=gH(P); vec2 G=vec2(gH(P+vec2(e,0.))-gH(P-vec2(e,0.)),gH(P+vec2(0.,e))-gH(P-vec2(0.,e)))/(2.*e); vec4 q4=vec4(gH(P+vec2(.24,0.)),gH(P-vec2(.24,0.)),gH(P+vec2(0.,.24)),gH(P-vec2(0.,.24))); G=G*.75+vec2(q4.x-q4.y,q4.z-q4.w)/.48*.25; float cave=dot(q4,vec4(.25))-h0;
        G+=vec2(gW(P+vec2(.1,0.))-gW(P-vec2(.1,0.)),gW(P+vec2(0.,.1))-gW(P-vec2(0.,.1)))/.2; gN=vec3(-G.x,0.,-G.y)*1.15; float packed_=smoothstep(-.015,-.09,h0), loose=smoothstep(.01,.07,h0);
        vec3 s1=texture2D(tSand,P*.19).rgb,s2=texture2D(tSand,P.yx*.043+.37).rgb,s3=texture2D(tSand,P*.9).rgb; diffuseColor.rgb*=mix(1.,s1.r*2.,.12*(1.-packed_*.75))*mix(1.,s2.r*2.,.18)*mix(1.,s3.r*2.,.12+loose*.15);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.70,.63,.56),packed_)*mix(1.,1.05,loose);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.52,.44,.42),clamp(cave*7.,0.,.85))*(1.+clamp(-cave*3.2,0.,.16)); // creases darken, crests catch the light
        ${L.frozen ? SNOW() : ''}
        wet=${L.frozen ? '0.*' : ''}smoothstep(-4.2,-.4,P.y-(${L.sea}.+sin(P.x*.3)*.5+sin(P.x*.11+1.)*.8)); ${L.frozen ? '' : '{ vec4 A; levelA(P,A); wet=max(wet,A.b*.95); }'}
        diffuseColor.rgb*=mix(1.,${L.frozen ? '.95' : '.72'},wet)*(1.-.13*smoothstep(.55,.95,.5+.25*(sin(P.x*.09+uT*.16+sin(P.y*.07))+sin(P.y*.11-uT*.07+sin(P.x*.06+1.3))))); // cloud shadows, passing over
        sN=vec3((s1.gb*2.-1.)*.3*(1.-packed_*.85)*(1.-loose*.6)+(s2.gb*2.-1.)*.4*(1.-packed_*.6)+(s3.gb*2.-1.)*(.22+loose*.4),0.)*(1.-wet*.8);`)
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>' + (L.frozen ? '\n{ float warm=max(0.,gl_FragColor.r-gl_FragColor.b*.955); gl_FragColor.r-=warm; gl_FragColor.g-=max(0.,gl_FragColor.g-gl_FragColor.b*.985); gl_FragColor.rgb+=warm*.25; }' : '')) // whatever the sun says, snow never looks like sand
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(mix(.95,.32,wet),.07,ice);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(.9,.97,1.)*glint*1.6;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize((viewMatrix*vec4(normalize(vec3(-hG.x,1.,-hG.y)+gN+vec3(sN.x,0.,-sN.y)),0.)).xyz);'); };
  return m;
}
