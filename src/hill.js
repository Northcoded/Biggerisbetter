// A real mountainside, without the rest of the game having to know. Everything is simulated on a straight, flat strip; this bends
// the picture (each object is lifted and shifted to where the run really goes) and hands back slopes and corners, so gravity
// pulls things down it and speed throws them up the banks.
import * as THREE from 'three';
const Z0 = -38, DZ = 10, BANK = 15; let K = null, N = 4, half = 20, WIND = [0, 1, 0, 1], calm = [20, 90, 1e9, 1e9];
// slopes: [[from z, metres of climb per metre], ...] going uphill. wind: two sine bends [metres, per metre, metres, per metre], straight outside calm.
export function raise(slopes, { edge = 20, top = 200, wind = WIND, straight = calm } = {}) {
  half = edge; WIND = wind; calm = straight; N = Math.ceil((top - Z0) / DZ) + 6; K = new Float32Array(N); let h = 0; for (let i = 1; i < N; i++) { const z = Z0 + (i - 0.5) * DZ; let s = 0; for (const [a, k] of slopes) if (z > a) s = k; h += s * DZ; K[i] = h; }
  if (typeof document === 'undefined' || raise.done) return; raise.done = true; const C = THREE.ShaderChunk, own = w => `\n#ifdef HILLY\n{ vec4 hO=modelMatrix*vec4(0.,0.,0.,1.);
    #ifdef USE_INSTANCING
      hO=modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
    #else
      #ifndef HILL_VERT
      if(dot(hO.xz,hO.xz)<1e-6)
      #endif
      hO.xz=(modelMatrix*vec4(transformed,1.)).xz;
    #endif
    vec3 hU=BEND(hO.xz); ${w} }\n#endif\n`;
  C.project_vertex += own('mvPosition.xyz+=(viewMatrix*vec4(hU,0.)).xyz; gl_Position=projectionMatrix*mvPosition;');
  C.worldpos_vertex += '\n#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0\n' + own('worldPosition.xyz+=hU;') + '#endif\n';
  const ball = new THREE.Sphere(); THREE.Frustum.prototype.intersectsObject = function (o) { // what is in view is decided where it is drawn, not where it is simulated
    if (o.boundingSphere !== undefined) { if (o.boundingSphere === null) o.computeBoundingSphere(); ball.copy(o.boundingSphere); } else { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); ball.copy(o.geometry.boundingSphere); }
    ball.applyMatrix4(o.matrixWorld); bend(ball.center); return this.intersectsSphere(ball); };
  for (const k in THREE.ShaderLib) { if (/background|equirect|cube/i.test(k)) continue; const s = THREE.ShaderLib[k]; if (s.vertexShader?.includes('#include <project_vertex>') && s.vertexShader.includes('#include <common>')) s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n#define HILLY\n' + GL()); }
}
const spline = (z, d) => { const u = Math.max(0, Math.min(N - 4.001, (z - Z0) / DZ - 1)), i = u | 0, t = u - i, a = K[i], b = K[i + 1], c = K[i + 2], e = K[i + 3]; // uniform cubic B-spline
  return d ? (-3 * a * (1 - t) ** 2 + b * (9 * t * t - 12 * t) + c * (-9 * t * t + 6 * t + 3) + e * 3 * t * t) / 6 / DZ : (a * (1 - t) ** 3 + b * (3 * t ** 3 - 6 * t * t + 4) + c * (-3 * t ** 3 + 3 * t * t + 3 * t + 1) + e * t ** 3) / 6; };
const ss = (z, a, b) => { const t = Math.max(0, Math.min(1, (z - a) / (b - a))); return t * t * (3 - 2 * t); };
const over = x => Math.max(0, Math.abs(x) - half);
export const up = (x, z) => { if (!K) return 0; const b = over(x); return spline(z) + b * b / (b + BANK) * 0.55 * ss(z, -34, -12); }; // how high the hill is here
export const slope = z => (K ? spline(z, true) : 0); // metres of climb per metre towards +z
export const bankSlope = x => { const b = over(x); return b ? Math.sign(x) * 0.55 * (b * b + 2 * b * BANK) / (b + BANK) ** 2 : 0; }; // and sideways, up the walls of the gully
export const veer = z => (K ? (WIND[0] * Math.sin(z * WIND[1]) + WIND[2] * Math.sin(z * WIND[3])) * ss(z, calm[0], calm[1]) * (1 - ss(z, calm[2], calm[3])) : 0); // how far the run has wandered sideways
export const curve = z => (K ? (veer(z + 4) - 2 * veer(z) + veer(z - 4)) / 16 : 0);
export const bend = v => { if (K) { const z = v.z, x = v.x; v.y += up(x, z); v.x += veer(z); } return v; };
const f = v => (Number.isInteger(v) ? v.toFixed(1) : String(v));
export const GL = () => (K ? `float HILL(vec2 p){ const float K[${N}]=float[${N}](${[...K].map(v => v.toFixed(3)).join(',')}); float u=clamp((p.y-(${f(Z0)}))/${f(DZ)}-1.,0.,${(N - 4.001).toFixed(3)}); int i=int(u); float t=u-float(i),s=1.-t; float h=(K[i]*s*s*s+K[i+1]*(3.*t*t*t-6.*t*t+4.)+K[i+2]*(-3.*t*t*t+3.*t*t+3.*t+1.)+K[i+3]*t*t*t)/6.; float b=max(0.,abs(p.x)-${f(half)}); return h+b*b/(b+${f(BANK)})*.55*smoothstep(-34.,-12.,p.y); }
  vec3 BEND(vec2 p){ return vec3((${f(WIND[0])}*sin(p.y*${f(WIND[1])})+${f(WIND[2])}*sin(p.y*${f(WIND[3])}))*smoothstep(${f(calm[0])},${f(calm[1])},p.y)*(1.-smoothstep(${f(calm[2])},${f(calm[3])},p.y)),HILL(p),0.); }` : 'float HILL(vec2 p){ return 0.; } vec3 BEND(vec2 p){ return vec3(0.); }');
