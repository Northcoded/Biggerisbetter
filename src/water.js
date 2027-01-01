// Water with weight. Shallow-water flow over the whole beach on a 20 cm grid (40 cm on phones): it has momentum, so waves run up the sand,
// pour into ruts, race along them and drain back. Only tiles that hold water (and their neighbours) are worked on.
import * as THREE from 'three';
import { up, GL } from './hill.js';
const PHONE = !!globalThis.matchMedia?.('(pointer: coarse)')?.matches;
const M = PHONE ? 4 : 2, C = 0.1 * M, S = PHONE ? 8 : 16, O1 = PHONE ? 1 : 0, O2 = PHONE ? 2 : 1, G = 38, DRY = 0.004; let W = 1024 / M, R = 512 / M, TW = W / S, TR = R / S;

export function createFlow({ H, NX, NZ = 512, x0, z0, bed, seaZ, frozen = false, touch = () => {} }) { // the sums, without the picture
  W = NX / M; R = NZ / M; TW = W / S; TR = R / S;
  const B = new Float32Array(W * R), D = new Float32Array(W * R), U = new Float32Array(W * R), V = new Float32Array(W * R), K = new Float32Array(W * R).fill(1), damp = new Float32Array(W * R), foam = new Float32Array(W * R);
  const wet = new Uint8Array(TW * TR), act = new Uint8Array(TW * TR), shore = new Float32Array(W), waves = []; let list = [], clock = 0, level = 0, round = 0, slip = 0, slipD = 0, slipJ = 5, pool = null, snowy = false; // on a mountain it is either an avalanche or a flood, never both
  const bedAt = Float32Array.from({ length: R }, (_, j) => bed(z0 + (j + 0.5) * C)), tilt = Float32Array.from({ length: R }, (_, j) => frozen ? up(0, z0 + (j + 0.5) * C) : Math.max(0, seaZ - (z0 + (j + 0.5) * C)) * 0.0035), seaRow = Math.floor((seaZ - 1.5 - z0) / C);
  const each = f => { for (const t of list) { const i0 = (t % TW) * S, j0 = Math.floor(t / TW) * S; for (let j = j0; j < j0 + S; j++) for (let i = i0; i < i0 + S; i++) f(j * W + i, i, j); } };
  // One step of the flow: accelerate downhill, never pour out more than is there, then move it.
  const lie = extra => { for (let j = 0; j < R; j++) { const z = z0 + (j + 0.5) * C; tilt[j] = up(0, z) + extra * (z - z0); } };
  const TOP = frozen ? 13 : 7;
  function move(h) {
    const gx = G * h / C, c = h / C, rub = h * (snowy ? 0.014 : frozen ? 0.04 : 0.022), T = list.length;
    for (let n = 0; n < T; n++) { const t = list[n], i0 = (t % TW) * S, j0 = ((t / TW) | 0) * S, i1 = Math.min(W - 1, i0 + S), j1 = Math.min(R - 1, j0 + S);
      for (let j = j0; j < j1; j++) for (let i = i0, k = j * W + i0; i < i1; i++, k++) { const d = D[k], b = B[k], e = b + d; let m = k + 1, dm = D[m];
        if (d > DRY || dm > DRY) { const em = B[m] + dm, f = (e > em ? e : em) - (b > B[m] ? b : B[m]); if (f > 0.002) { const q = (U[k] + gx * f * (e - em)) / (1 + rub / f), top = f * TOP; U[k] = q > top ? top : q < -top ? -top : q; } else U[k] = 0; } else U[k] = 0;
        m = k + W; dm = D[m]; if (frozen && V[m] * 0.93 < V[k]) V[k] = V[m] * 0.93; /* down a mountain it keeps its run-up */ if (d > DRY || dm > DRY) { const em = B[m] + dm, f = (e > em ? e : em) - (b > B[m] ? b : B[m]); if (f > 0.002) { const q = (V[k] + gx * f * (e - em)) / (1 + rub / f), top = f * TOP; V[k] = q > top ? top : q < -top ? -top : q; } else V[k] = 0; } else V[k] = 0; } }
    for (let n = 0; n < T; n++) { const t = list[n], i0 = Math.max(1, (t % TW) * S), j0 = Math.max(1, ((t / TW) | 0) * S), i1 = (t % TW) * S + S, j1 = ((t / TW) | 0) * S + S;
      for (let j = j0; j < j1; j++) for (let i = i0, k = j * W + i0; i < i1; i++, k++) { const u = U[k], v = V[k], a = U[k - 1], b = V[k - W], o = (u > 0 ? u : 0) + (v > 0 ? v : 0) - (a < 0 ? a : 0) - (b < 0 ? b : 0); K[k] = o > 1e-6 ? Math.min(1, D[k] * 0.95 / (o * c)) : 1; } }
    for (let n = 0; n < T; n++) { const t = list[n], i0 = (t % TW) * S, j0 = ((t / TW) | 0) * S, i1 = Math.min(W - 1, i0 + S), j1 = Math.min(R - 1, j0 + S);
      for (let j = j0; j < j1; j++) for (let i = i0, k = j * W + i0; i < i1; i++, k++) { let q = U[k]; if (q) { q = U[k] = q * (q > 0 ? K[k] : K[k + 1]); D[k] -= q * c; D[k + 1] += q * c; } q = V[k]; if (q) { q = V[k] = q * (q > 0 ? K[k] : K[k + W]); D[k] -= q * c; D[k + W] += q * c; } } }
  }
  function surge(height, hold = 3) { waves.push({ h: height, hold, t: 0 }); }
  function step(dt) {
    clock += dt; let extra = 0, shove = 0; for (let n = waves.length - 1; n >= 0; n--) { const w = waves[n]; w.t += dt; const up = Math.min(1, w.t / 0.7), down = Math.max(0, (w.t - w.hold) / 2.5); if (down >= 1) { waves.splice(n, 1); continue; } const k = up * (1 - down) * w.h; if (k > extra) { extra = k; shove = w.t < w.hold ? Math.min(4.5, 1.2 + w.h * 6) : 0; } }
    level = 0.022 + 0.012 * Math.sin(clock * 0.75) + extra;
    for (let i = 0; i < W; i++) { const x = x0 + (i + 0.5) * C; shore[i] = seaZ + Math.sin(x * 0.3) * 0.5 + Math.sin(x * 0.11 + 1) * 0.8 + Math.sin(clock * 0.75) * 0.9 + 0.35; }
    // Which tiles matter
    if (slip > 0) slip -= dt; if (pool && (pool.t -= dt) <= 0) pool = null; const sb = (slipJ / S) | 0; act.fill(0); for (let b = 0; b < TR; b++) for (let a = 0; a < TW; a++) if (wet[b * TW + a] || (!frozen && (b + 1) * S > seaRow) || (slip > 0 && Math.abs(b - sb) < 2)) for (let q = Math.max(0, b - 1); q <= Math.min(TR - 1, b + 1); q++) for (let p = Math.max(0, a - 1); p <= Math.min(TW - 1, a + 1); p++) act[q * TW + p] = 1;
    list = []; for (let t = 0; t < act.length; t++) if (act[t]) list.push(t);
    each((k, i, j) => { const a = (j * M + O1) * NX + i * M + O1; B[k] = (H[a] + H[a + O2] + H[a + NX * O2] + H[a + NX * O2 + O2]) * 0.25 + bedAt[j] + tilt[j]; if (slip > 0 && j > slipJ - 3 && j < slipJ + 2) { D[k] = Math.max(D[k], slipD * (0.55 + 0.45 * Math.sin(i * 0.11 + clock * 2) * Math.sin(i * 0.037))); V[k] = Math.min(V[k], -11 * D[k]); } if (pool) { const a = (x0 + (i + 0.5) * C - pool.x) / pool.rx, b = (z0 + (j + 0.5) * C - pool.z) / pool.rz; if (a * a + b * b < 1) D[k] = Math.max(D[k], pool.level - (B[k] - tilt[j])); } if (frozen) return; if (z0 + (j + 0.5) * C > shore[i]) { const want = Math.max(0, level - B[k]); D[k] = want; if (shove && j > 0) V[k - W] = Math.min(V[k - W], -want * shove * (0.75 + 0.25 * Math.sin(i * 0.09 + clock))); } });
    const n = Math.max(1, Math.ceil(dt / (C * (frozen ? 0.066 : 0.13)))), h = dt / n; for (let it = 0; it < n; it++) move(h);
    // Soak away, foam up, dampen the sand
    wet.fill(0); each((k, i, j) => {
      let d = D[k]; const deep = frozen ? -9 : -0.05 - (B[k] - tilt[j]); if (d < deep) d = D[k] = d + (deep - d) * Math.min(1, dt * 1.1); // dig on a beach and the hole fills itself
      else if (d > 0) { d = D[k] = Math.max(0, d - dt * (snowy ? 0.11 : frozen ? (B[k] - tilt[j] < -0.3 ? 0 : 0.016) : deep > 0 ? 0.004 : 0.03)); if (!(d < 9)) d = D[k] = 0; }
      const on = d > DRY; if (on) wet[((j / S) | 0) * TW + ((i / S) | 0)] = 1; const sp = on ? Math.min(5, Math.sqrt(U[k] * U[k] + V[k] * V[k]) / Math.max(0.03, d)) : 0;
      foam[k] += ((on ? Math.min(1, Math.max(0, sp - 3) * 0.08 + (damp[k] < 0.75 ? 0.9 : 0) + (d < 0.04 && sp > 0.8 ? 0.3 : 0)) : 0) - foam[k]) * Math.min(1, dt * (damp[k] < 0.75 ? 14 : 1.5)); if (on && !snowy) damp[k] += (1 - damp[k]) * Math.min(1, dt * 6); });
    for (let q = 0; q < R / 16; q++) { round = (round + 1) % R; for (let k = round * W, e = k + W; k < e; k++) if (damp[k] > 0.004 && D[k] <= DRY) damp[k] *= Math.max(0, 1 - dt * 16 * 0.05); }
    if (!frozen) scour(dt);
  }
  // Fast water takes sand with it: banks soften, ruts silt up, footprints vanish.
  let at = 0; function scour(dt) {
    for (let n = 0; n < Math.min(PHONE ? 5 : 10, list.length); n++) { const t = list[at = (at + 1) % list.length]; if (!wet[t]) continue; const i0 = (t % TW) * S, j0 = Math.floor(t / TW) * S; let any = false;
      for (let j = Math.max(1, j0); j < Math.min(R - 1, j0 + S); j++) for (let i = Math.max(1, i0); i < Math.min(W - 1, i0 + S); i++) { const k = j * W + i, d = D[k]; if (d < 0.025) continue; const sp = Math.hypot(U[k], V[k]) / d; if (sp < 0.5) continue; const r = Math.min(0.3, sp * 0.07); for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) { const o = (j * M + y) * NX + i * M + x, h = H[o], m = ((H[o - 1] + H[o + 1] + H[o - NX] + H[o + NX]) * 0.25 - h) * r - h * r * 0.1; if (m > 1e-4 || m < -1e-4) { H[o] = h + m; any = true; } } }
      if (any) touch(i0 * M, j0 * M, (i0 + S) * M - 1, (j0 + S) * M - 1); }
  }
  const cell = (x, z) => { const i = Math.floor((x - x0) / C), j = Math.floor((z - z0) / C); return i < 1 || j < 1 || i >= W || j >= R ? -1 : j * W + i; };
  const flow = { x: 0, z: 0 };
  return { B, D, U, V, damp, foam, tilt, step, surge, slide(depth, secs, z) { snowy = true; lie(0.09); // an avalanche does not stop for a flat bit
      slip = secs; slipD = depth; slipJ = Math.max(4, Math.min(R - 4, Math.floor((z - z0) / C))); }, get snowy() { return snowy; },
    flood(x, z, rx, rz, level, t) { snowy = false; lie(0); pool = { x, z, rx, rz, level, t }; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const k = cell(x + a * rx * 0.6, z + b * rz * 0.6); if (k >= 0) wet[((k / W / S) | 0) * TW + (((k % W) / S) | 0)] = 1; } for (let q = Math.floor((z - rz - z0) / C / S); q <= (z + rz - z0) / C / S; q++) for (let p = Math.floor((x - rx - x0) / C / S); p <= (x + rx - x0) / C / S; p++) if (p >= 0 && q >= 0 && p < TW && q < TR) wet[q * TW + p] = 1; }, dig(x, z) { const k = cell(x, z); if (k >= 0) wet[((k / W / S) | 0) * TW + (((k % W) / S) | 0)] = 1; }, each, get list() { return list; }, get level() { return level; }, get surging() { return slip > 0 || waves.some(w => w.h > 0.3); },
    at(x, z) { const k = cell(x, z); return k < 0 ? 0 : D[k]; },
    flow(x, z) { const k = cell(x, z); if (k < 0 || D[k] < 0.015) { flow.x = flow.z = 0; return flow; } const d = Math.max(0.05, D[k]); flow.x = (U[k] + U[k - 1]) * 0.5 / d; flow.z = (V[k] + V[k - W]) * 0.5 / d; return flow; },
    push(x, z, r, vx, vz) { const i0 = Math.max(1, Math.floor((x - r - x0) / C)), i1 = Math.min(W - 2, Math.ceil((x + r - x0) / C)), j0 = Math.max(1, Math.floor((z - r - z0) / C)), j1 = Math.min(R - 2, Math.ceil((z + r - z0) / C)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * W + i, d = D[k]; if (d < 0.01 || Math.hypot(x0 + (i + 0.5) * C - x, z0 + (j + 0.5) * C - z) > r) continue; U[k] += (d * vx - U[k]) * 0.35; V[k] += (d * vz - V[k]) * 0.35; } },
    pour(x, z, r, depth) { for (let j = Math.max(1, Math.floor((z - r - z0) / C)); j < Math.min(R - 1, (z + r - z0) / C); j++) for (let i = Math.max(1, Math.floor((x - r - x0) / C)); i < Math.min(W - 1, (x + r - x0) / C); i++) { const q = Math.hypot(x0 + (i + 0.5) * C - x, z0 + (j + 0.5) * C - z) / r; if (q < 1) { D[j * W + i] += depth * (1 - q * q); wet[Math.floor(j / S) * TW + Math.floor(i / S)] = 1; } } } };
}

// Frozen solid: everyone who asks is told there is no water here.
const STILL = { x: 0, z: 0 }, no = () => {}, DRY_LAND = { texture: null, at: () => 0, flow: () => STILL, update: no, push: no, pour: no, dig: no, surge: no, surging: false };
export function createWater({ scene, time, tex, cell, ...ground }) {
  if (ground.frozen) return DRY_LAND;
  const f = createFlow(ground), { x0, z0, seaZ } = ground, out = new Uint8Array(W * R * 4), wt = new THREE.DataTexture(out, W, R); wt.minFilter = wt.magFilter = THREE.NearestFilter; wt.needsUpdate = true; let was = new Set(), acc = 0; const tick = PHONE ? 1 / 22 : 1 / 30;
  // Level packed into two bytes (0 = dry), dampness, foam. Dry cells beside water borrow its level so the edge meets the bank cleanly.
  function paint() {
    const { D, B, damp, foam, tilt } = f, now = new Set(f.list), done = t => { const i0 = (t % TW) * S, j0 = Math.floor(t / TW) * S; for (let j = j0; j < j0 + S; j++) for (let i = i0; i < i0 + S; i++) { const k = j * W + i, o = k * 4; let lv = -9; if (D[k] > 0.006) lv = B[k] + D[k] - tilt[j]; else { let s = 0, n = 0; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const p = i + a, q = j + b; if (p < 0 || q < 0 || p >= W || q >= R) continue; const m = q * W + p; if (D[m] > 0.006) { s += B[m] + D[m] - tilt[q]; n++; } } if (n) lv = s / n; }
      const v = lv < -8 ? 0 : Math.max(1, Math.min(65535, Math.round((lv + 1.5) / 3.5 * 65535))); out[o] = v >> 8; out[o + 1] = v & 255; out[o + 2] = damp[k] * 255; out[o + 3] = foam[k] * 255; } };
    for (const t of now) done(t); for (const t of was) if (!now.has(t)) done(t); was = now; wt.needsUpdate = true;
  }
  const N = PHONE ? [W / 2, R / 2] : [W / 2, R / 2], g = new THREE.PlaneGeometry(W * C, R * C, ...N); g.rotateX(-Math.PI / 2); g.translate(x0 + W * C / 2, 0, z0 + R * C / 2);
  const sn = { value: 0 }, frozen = ground.frozen, real = frozen ? 'vec3(w.x,w.y+HILL(w.xz),w.z)' : 'w'; const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: time, tW: { value: wt }, tH: { value: tex }, sn },
    vertexShader: `uniform float t,sn; ${GL()} uniform sampler2D tW,tH; varying vec3 w; ${GLSL(x0, z0)} void main(){ vec3 p=position; vec2 L=level(p.xz); float g=texture2D(tH,(p.xz-vec2(${x0.toFixed(3)},${z0.toFixed(3)}))/vec2(${(W * C).toFixed(3)},${(R * C).toFixed(3)})).r-max(0.,p.z-${(seaZ + 1.5).toFixed(1)})*.3; p.y=L.y>.02?L.x:g-.04; ${ground.frozen ? 'float D=max(0.,L.x-g); if(L.y>.02) p.y+=sn*min(D*1.6,1.2)*(.5+.5*sin(p.x*1.3+t*2.)*sin(p.z*1.6-t*7.)+.25*sin(p.x*3.1+p.z*2.7-t*9.));' : ''} w=p; ${frozen ? 'p.y+=HILL(p.xz);' : ''} gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: `uniform float t,sn; ${GL()} uniform sampler2D tW,tH; varying vec3 w; ${GLSL(x0, z0)}
      float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){ vec4 A; vec2 L=levelA(w.xz,A); if(L.y<.02) discard; float gr=texture2D(tH,(w.xz-vec2(${x0.toFixed(3)},${z0.toFixed(3)}))/vec2(${(W * C).toFixed(3)},${(R * C).toFixed(3)})).r-max(0.,w.z-${(seaZ + 1.5).toFixed(1)})*.3, d=L.x-gr; if(d<.003) discard;
        vec3 V=normalize(cameraPosition-${real}); vec2 q=w.xz*2.6; float e=.14,rough=(.22+A.a*.5)*(1.-smoothstep(.1,.45,fwidth(q.x)+fwidth(q.y))); vec2 s1=t*vec2(.55,-.9),s2=t*vec2(-.8,-.5); float a0=n(q+s1)+n(q*2.3+s2)*.5,ax=n(q+vec2(e,0.)+s1)+n((q+vec2(e,0.))*2.3+s2)*.5,az=n(q+vec2(0.,e)+s1)+n((q+vec2(0.,e))*2.3+s2)*.5;
        const float O=${C.toFixed(2)}; vec4 nb=vec4(near(w.xz+vec2(O,0.),L.x),near(w.xz-vec2(O,0.),L.x),near(w.xz+vec2(0.,O),L.x),near(w.xz-vec2(0.,O),L.x)); vec2 sl=vec2(nb.x-nb.y,nb.z-nb.w)/(2.*O); d=mix(d,max(.003,L.x*.5+dot(nb,vec4(.125))-gr),smoothstep(.05,.12,d)); // two cells apart, so the grid never shows
        sl=clamp(sl,-.8,.8)*.4*smoothstep(.03,.2,d);
        vec3 Nn=normalize(vec3((a0-ax)*rough-sl.x,1.,(a0-az)*rough-sl.y)); float F=.03+.97*pow(1.-max(dot(Nn,V),0.),5.); float sp=pow(max(dot(reflect(-normalize(vec3(-.55,.62,.38)),normalize(vec3((a0-ax)*rough,1.,(a0-az)*rough))),V),0.),140.)*.6;
        vec3 c=mix(vec3(.58,.76,.71),vec3(.22,.53,.57),smoothstep(.03,.5,d)); float ca=n(w.xz*5.+t*.7)*n(w.xz*5.7-t*.6); c+=vec3(.35,.5,.38)*smoothstep(.34,.62,ca)*smoothstep(.4,.05,d)*.2; c+=vec3(.62,.78,.95)*F*.9+vec3(1.,.88,.65)*sp*2.6;
        float lace=n(w.xz*1.7+s1*.6)*.75+n(w.xz*3.6+s2*.8)*.25, edge=smoothstep(.05,.03,d)*smoothstep(.008,.024,d)*smoothstep(.02,.12,A.a), foam=max(smoothstep(.8-A.a*.7,.92-A.a*.5,lace)*smoothstep(.15,.45,A.a),edge*smoothstep(.36,.6,lace)*.9); c=mix(c,vec3(.95,.97,.96),foam*.8);
        ${ground.frozen ? 'if(sn>.5){ float lump=n(w.xz*.9-t*vec2(.2,2.4))*.6+n(w.xz*2.3-t*vec2(-.3,3.1))*.4; vec2 b0=vec2(nb.x-nb.y,nb.z-nb.w)/(2.*O), o1=vec2(.35,0.); b0+=vec2(n((w.xz+o1)*1.5-t*vec2(.2,2.2))-n((w.xz-o1)*1.5-t*vec2(.2,2.2)),n((w.xz+o1.yx)*1.5-t*vec2(.2,2.2))-n((w.xz-o1.yx)*1.5-t*vec2(.2,2.2)))*.9+(vec2(n(w.xz*5.+.3-t*vec2(0.,6.)),n(w.zx*5.-t*vec2(6.,0.)))-.5)*.5; vec3 fN=normalize(vec3(-b0.x,1.,-b0.y)); float lit=clamp(dot(fN,normalize(vec3(-.55,.62,.38))),0.,1.)*.75+lump*.55; c=mix(vec3(.52,.74,1.25),vec3(1.75,1.8,1.9),smoothstep(.25,.95,lit)); if(d<.03+lump*.07) discard; gl_FragColor=vec4(c,1.); } else { c=mix(vec3(.55,.80,.88),vec3(.10,.42,.60),smoothstep(.02,.6,d))+vec3(.35,.5,.45)*smoothstep(.34,.62,ca)*.16+vec3(.62,.78,.95)*F*.9+vec3(1.,.95,.85)*sp*2.2; foam*=.25+.75*smoothstep(.45,.7,n(w.xz*3.1+s1*.8)*.6+n(w.xz*7.+s2)*.4); c=mix(c,vec3(1.05,1.15,1.22),foam*.85); gl_FragColor=vec4(c,clamp(smoothstep(.0,.04,d)*.55+d*1.4+foam*.5,0.,.95)); }' : ''}
        ${ground.frozen ? '' : `gl_FragColor=vec4(c,clamp((smoothstep(.0,.03,d)*.42+d*1.5)*smoothstep(${(z0 + R * C - 0.1).toFixed(1)},${(z0 + R * C - 1.6).toFixed(1)},w.z)+foam*.6,0.,.94));`}
#include <tonemapping_fragment>
#include <colorspace_fragment>
 }` }));
  m.frustumCulled = false; m.renderOrder = 1; scene.add(m);
  f.texture = wt; f.update = dt => { acc = Math.min(acc + dt, 0.12); if (acc < tick) return; f.step(acc); acc = 0; sn.value = f.snowy ? 1 : 0; paint(); }; return f;
}
// Level under a point (x: height, y: how much of it is wet), and the raw dampness and foam there.
export const GLSL = (x0, z0) => `vec2 levelA(vec2 p,out vec4 A){ vec2 g=(p-vec2(${x0.toFixed(3)},${z0.toFixed(3)}))/${C}-.5,i=floor(g),f=fract(g); float l=0.,k=0.; A=vec4(0.); for(int a=0;a<2;a++) for(int b=0;b<2;b++){ vec4 s=texture2D(tW,(i+vec2(a,b)+.5)/vec2(${W}.,${R}.)); float q=(a==0?1.-f.x:f.x)*(b==0?1.-f.y:f.y),v=(s.r*65280.+s.g*255.)/65535.; A.ba+=s.ba*q; if(v>0.){ l+=(v*3.5-1.5)*q; k+=q; } } return vec2(k>0.?l/k:0.,k); } vec2 level(vec2 p){ vec4 A; return levelA(p,A); } float near(vec2 p,float c){ vec2 l=level(p); return l.y>.02?l.x:c; }`;
