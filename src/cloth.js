// Real cloth: a grid of points held together by springs, blown by wind, pulled by the ball.
import * as THREE from 'three';
const W = 6, H = 9, N = W * H, MAX = 22, DX = 0.95 / (W - 1), DY = 1.75 / (H - 1);

export function createCloth(scene, material) {
  const pos = new Float32Array(MAX * N * 3), col = new Float32Array(MAX * N * 3), row = new Float32Array(MAX * N), idx = [];
  for (let i = 0; i < MAX * N; i++) row[i] = (i % N / W | 0) / (H - 1);
  for (let c = 0; c < MAX; c++) for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) { const i = c * N + y * W + x; idx.push(i, i + W, i + 1, i + 1, i + W, i + W + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('row', new THREE.BufferAttribute(row, 1)); g.setIndex(idx);
  const base = material.onBeforeCompile; // crisp stripes, drawn per pixel
  material.onBeforeCompile = sh => {
    base(sh); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float row; varying float vRow;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRow = row;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vRow;').replace('#include <color_fragment>', 'float lum = max(vColor.r, max(vColor.g, vColor.b)); diffuseColor.rgb = diffuse * mix(vColor.rgb, vec3(1., .92, .76) * smoothstep(.05, .75, lum), step(.5, fract(vRow * 4.5)));');
  };
   g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, material); mesh.visible = false; mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh);
  const list = [], free = Array.from({ length: MAX }, (_, i) => MAX - 1 - i), springs = [], v = new THREE.Vector3(), a = new THREE.Color(), char = new THREE.Color(0x4d423e);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (x < W - 1) springs.push([i, i + 1, DX]); if (y < H - 1) springs.push([i, i + W, DY]); if (x < W - 1 && y < H - 1) springs.push([i, i + W + 1, Math.hypot(DX, DY)]); if (y < H - 2) springs.push([i, i + W * 2, DY * 2]); }

  const SA = Int16Array.from(springs, k => k[0] * 3), SB = Int16Array.from(springs, k => k[1] * 3), SL = Float32Array.from(springs, k => k[2]), SN = SA.length;

  function paint(c, burnt = 0) {
    a.copy(c.color).lerp(char, burnt);
    for (let i = 0; i < N; i++) a.toArray(col, (c.slot * N + i) * 3);
    g.attributes.color.needsUpdate = true;
  }
  // place(x01, y01, out) gives the starting world position of a point.
  function add(color, place) {
    if (!free.length) { const old = list.find(c => c.dir); if (!old) return null; remove(old); old.gone?.(); }
    const c = { slot: free.pop(), color: new THREE.Color(color), p: new Float32Array(N * 3), o: new Float32Array(N * 3), pin: 1, dir: null, seed: Math.random() * 9 };
    for (let i = 0; i < N; i++) { place(i % W / (W - 1) - 0.5, (i / W | 0) / (H - 1), v); v.toArray(c.p, i * 3); v.toArray(c.o, i * 3); }
    c.top = c.p.slice(0, W * 3); list.push(c); paint(c); return c;
  }
  function remove(c) { const i = list.indexOf(c); if (i < 0) return; list.splice(i, 1); free.push(c.slot); pos.fill(0, c.slot * N * 3, (c.slot + 1) * N * 3); }
  const t1 = new THREE.Vector3(), t2 = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  // From now on the top edge is stuck to the ball, in the ball's own frame.
  function stick(c, dir) { c.dir = dir.clone(); c.side = t1.crossVectors(dir, Math.abs(dir.y) > 0.9 ? t2.set(1, 0, 0) : up).normalize().clone(); c.top = c.p.slice(0, W * 3); c.pin = 0; }

  function step(dt, ball, time) {
    const R = ball.r + 0.05, cy = ball.y + ball.lift;
    for (let q = 0; q < list.length; q++) {
      const c = list[q], p = c.p, o = c.o; if (!c.dir && Math.hypot(p[0] - ball.x, p[2] - ball.z) > ball.r * 9 + 14) continue;
      const wx = 2.2 + Math.sin(time * 1.3 + c.seed) * 1.8, wz = Math.sin(time * 2.1 + c.seed * 2) * 2.4;
      for (let i = 0; i < N * 3; i += 3) {
        const flap = Math.sin(time * 6 + i * 0.35 + c.seed);
        const ax = wx * (0.6 + flap * 0.5), az = wz + flap * 1.6;
        for (let k = 0; k < 3; k++) { const n = p[i + k] + (p[i + k] - o[i + k]) * 0.975 + (k === 1 ? -8 : k ? az : ax) * dt * dt; o[i + k] = p[i + k]; p[i + k] = n; }
      }
      c.pin = Math.min(1, c.pin + dt * 5);
      for (let it = 0; it < 3; it++) {
        for (let n = 0; n < SN; n++) {
          const a = SA[n], b = SB[n], dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-4, f = (d - SL[n]) / d * 0.5, x = dx * f, y = dy * f, z = dz * f;
          p[a] += x; p[a + 1] += y; p[a + 2] += z; p[b] -= x; p[b + 1] -= y; p[b + 2] -= z;
        }
        for (let x = 0; x < W; x++) {
          const i = x * 3;
          if (!c.dir) { p[i] = c.top[i]; p[i + 1] = c.top[i + 1]; p[i + 2] = c.top[i + 2]; continue; }
          v.copy(c.dir).multiplyScalar(ball.r).addScaledVector(c.side, (x / (W - 1) - 0.5) * 0.95).setLength(R).applyQuaternion(ball.q);
          const s = c.pin; p[i] = c.top[i] * (1 - s) + (ball.x + v.x) * s; p[i + 1] = c.top[i + 1] * (1 - s) + (cy + v.y) * s; p[i + 2] = c.top[i + 2] * (1 - s) + (ball.z + v.z) * s;
        }
        for (let i = 0; i < N * 3; i += 3) {
          const dx = p[i] - ball.x, dy = p[i + 1] - cy, dz = p[i + 2] - ball.z, d2 = dx * dx + dy * dy + dz * dz;
          if (d2 < R * R) { const f = R / (Math.sqrt(d2) || 1); p[i] = ball.x + dx * f; p[i + 1] = cy + dy * f; p[i + 2] = ball.z + dz * f; }
          if (p[i + 1] < 0.03) { p[i + 1] = 0.03; o[i] += (p[i] - o[i]) * 0.5; o[i + 2] += (p[i + 2] - o[i + 2]) * 0.5; }
        }
      }
    }
  }
  function draw() { mesh.visible = list.length > 0; for (const c of list) pos.set(c.p, c.slot * N * 3); g.attributes.position.needsUpdate = true; g.computeVertexNormals(); }
  return { add, stick, remove, paint, step, draw, list };
}
