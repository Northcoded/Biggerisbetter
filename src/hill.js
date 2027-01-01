// A real hill, without the rest of the game having to know. Everything is simulated on the flat; the hill bends the picture
// (every object is lifted by the height of the slope under it) and hands back the slope, so gravity can pull things down it.
import * as THREE from 'three';
const Z0 = -38, DZ = 4, N = 52; let K = null, half = 26.5;
// Knots of a smooth curve, 4 m apart. slopes: [[from z, metres of climb per metre], ...] going uphill.
export function raise(slopes, edge = 26.5) {
  half = edge; K = new Float32Array(N); let h = 0; for (let i = 1; i < N; i++) { const z = Z0 + (i - 0.5) * DZ; let s = 0; for (const [a, k] of slopes) if (z > a) s = k; h += s * DZ; K[i] = h; }
  if (typeof document === 'undefined' || raise.done) return; raise.done = true; const C = THREE.ShaderChunk, own = w => `\n#ifdef HILLY\n{ vec4 hO=modelMatrix*vec4(0.,0.,0.,1.); vec3 hV=(modelMatrix*vec4(transformed,1.)).xyz;
    #ifdef USE_INSTANCING
      hO=modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
    #else
      if(dot(hO.xz,hO.xz)<1e-6) hO.xz=hV.xz;
    #endif
    float hU=HILL(hO.xz); ${w} }\n#endif\n`;
  C.project_vertex += own('mvPosition.xyz+=(viewMatrix*vec4(0.,hU,0.,0.)).xyz; gl_Position=projectionMatrix*mvPosition;');
  C.worldpos_vertex += '\n#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0\n' + own('worldPosition.y+=hU;') + '#endif\n';
  const ball = new THREE.Sphere(); THREE.Frustum.prototype.intersectsObject = function (o) { // what is in view is decided where it is drawn, not where it is simulated
    if (o.boundingSphere !== undefined) { if (o.boundingSphere === null) o.computeBoundingSphere(); ball.copy(o.boundingSphere); } else { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); ball.copy(o.geometry.boundingSphere); }
    ball.applyMatrix4(o.matrixWorld); ball.center.y += up(ball.center.x, ball.center.z); return this.intersectsSphere(ball); };
  for (const k in THREE.ShaderLib) { const s = THREE.ShaderLib[k]; if (s.vertexShader?.includes('#include <project_vertex>') && s.vertexShader.includes('#include <common>')) s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n#define HILLY\n' + GL()); }
}
const spline = (z, d) => { const u = Math.max(0, Math.min(N - 4.001, (z - Z0) / DZ - 1)), i = u | 0, t = u - i, a = K[i], b = K[i + 1], c = K[i + 2], e = K[i + 3]; // uniform cubic B-spline
  return d ? (-3 * a * (1 - t) ** 2 + b * (9 * t * t - 12 * t) + c * (-9 * t * t + 6 * t + 3) + e * 3 * t * t) / 6 / DZ : (a * (1 - t) ** 3 + b * (3 * t ** 3 - 6 * t * t + 4) + c * (-3 * t ** 3 + 3 * t * t + 3 * t + 1) + e * t ** 3) / 6; };
const bank = (x, z) => { const b = Math.max(0, Math.abs(x) - half); if (!b) return 0; const k = Math.max(0, Math.min(1, (z + 34) / 22)); return b * b / (b + 7) * 0.6 * k * k * (3 - 2 * k); };
export const up = (x, z) => (K ? spline(z) + bank(x, z) : 0); // how high the hill is here
export const slope = z => (K ? spline(z, true) : 0); // metres of climb per metre towards +z
export const GL = () => (K ? `float HILL(vec2 p){ const float K[${N}]=float[${N}](${[...K].map(v => v.toFixed(3)).join(',')}); float u=clamp((p.y-(${Z0.toFixed(1)}))/${DZ.toFixed(1)}-1.,0.,${(N - 4.001).toFixed(3)}); int i=int(u); float t=u-float(i),s=1.-t; float h=(K[i]*s*s*s+K[i+1]*(3.*t*t*t-6.*t*t+4.)+K[i+2]*(-3.*t*t*t+3.*t*t+3.*t+1.)+K[i+3]*t*t*t)/6.; float b=max(0.,abs(p.x)-${half.toFixed(2)}); return h+b*b/(b+7.)*.6*smoothstep(-34.,-12.,p.y); }` : 'float HILL(vec2 p){ return 0.; }');
