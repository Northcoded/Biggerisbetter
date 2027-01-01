// Buildings made of individual bricks. Each brick is held up by the ones under it; take those and it falls.
import * as THREE from 'three';
import { surface, PHONE } from './look.js';
const BW = 0.62, BH = 0.31, BD = 0.31;
const REST = 0, WAIT = 1, FALL = 2, LOOSE = 3, STUCK = 4, GONE = 5;
export const BRICK = { need: 1.12, gain: 0.0075, h: BH };

// A brick with cut corners in 44 triangles. Shading rolls over the cuts, so it still reads as rounded.
function chamfer(x, y, z, c) {
  const h = [x / 2, y / 2, z / 2], P = [], N = [], S = [-1, 1], at = (s, a) => s.map((v, i) => v * (h[i] - (i === a ? 0 : c))), ax = a => s => [0, 1, 2].map(i => i === a ? s[a] : 0);
  const tri = (...v) => { const [A, B, C] = v.map(q => q[0]), u = B.map((k, i) => k - A[i]), w = C.map((k, i) => k - A[i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; if (n[0] * (A[0] + B[0] + C[0]) + n[1] * (A[1] + B[1] + C[1]) + n[2] * (A[2] + B[2] + C[2]) < 0) v = [v[0], v[2], v[1]]; for (const q of v) { P.push(...q[0]); N.push(...q[1]); } };
  const pt = (s, a) => [at(s, a), ax(a)(s)], quad = (a, b, d, e) => { tri(a, b, d); tri(a, d, e); };
  for (let a = 0; a < 3; a++) { const b = (a + 1) % 3, d = (a + 2) % 3, mk = (i, j, k) => { const s = []; s[a] = i; s[b] = j; s[d] = k; return s; };
    for (const i of S) quad(pt(mk(i, -1, -1), a), pt(mk(i, 1, -1), a), pt(mk(i, 1, 1), a), pt(mk(i, -1, 1), a));
    for (const i of S) for (const j of S) quad(pt(mk(i, j, -1), a), pt(mk(i, j, -1), b), pt(mk(i, j, 1), b), pt(mk(i, j, 1), a)); }
  for (const i of S) for (const j of S) for (const k of S) { const s = [i, j, k]; tri(pt(s, 0), pt(s, 1), pt(s, 2)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); return g;
}
// Up the mountain they build with logs.
function log() { const g = new THREE.CylinderGeometry(0.17, 0.17, BW * 1.01, PHONE ? 8 : 10, 1).rotateZ(Math.PI / 2).toNonIndexed(); return g; }
export function createBricks(scene, huts, L) {
  const list = [], hutsOut = [];
  for (const h of huts) {
    const H = { ...h, bricks: [], dirty: false, top: h.rows * BH, left: 0 };
    const nx = Math.round(h.w / BW), nz = Math.round((h.d - BD * 2) / BW), hw = nx * BW / 2, hd = nz * BW / 2 + BD / 2, base = new THREE.Color(h.color);
    for (let row = 0; row < h.rows; row++) {
      const off = row % 2 ? BW / 2 : 0;
      const add = (x, z, turn) => {
        if (z > 0 && !turn && Math.abs(x) < 0.7 && row < 6) return; // doorway
        list.push(null); const b = { H, row, x: h.x + x, y: BH / 2 + row * BH, z: h.z + z, q: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn ? Math.PI / 2 : 0), st: REST, i: list.length - 1, vx: 0, vy: 0, vz: 0, turn };
        b.color = base.clone().offsetHSL(0, 0, (Math.random() - 0.5) * 0.12); if (!L.frozen && (row === h.rows - 1 || row === 0)) b.color.lerp(new THREE.Color(0xfff6e2), 0.75);
        list[b.i] = b; H.bricks.push(b);
      };
      for (let k = 0; k < nx + (off ? 1 : 0); k++) { const x = -hw + BW / 2 + k * BW - off; for (const s of [-1, 1]) add(x, s * hd, false); }
      for (let k = 0; k < nz + (off ? 1 : 0); k++) { const z = -hd + BD / 2 + BW / 2 + k * BW - off; for (const s of [-1, 1]) add(s * (hw - BD / 2), z, true); }
    }
    H.total = H.left = H.bricks.length;
    for (const b of H.bricks) b.sup = b.row ? H.bricks.filter(o => o.row === b.row - 1 && Math.abs(o.x - b.x) < BW * 0.95 && Math.abs(o.z - b.z) < BW * 0.95) : null;
    for (const b of H.bricks) if (b.sup && !b.sup.length) b.sup = null; // lintels over the door hold themselves
    H.hw = hw; H.hd = hd + BD / 2; hutsOut.push(H);
  }
  const mesh = new THREE.InstancedMesh(L.frozen ? log() : chamfer(BW * 0.97, BH * 0.95, BD * 0.97, 0.03), surface({ fixed: 4 }), Math.max(1, list.length)); mesh.count = list.length; mesh.setColorAt(0, new THREE.Color(1, 1, 1));
  mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; scene.add(mesh);
  const m = new THREE.Matrix4(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), dq = new THREE.Quaternion(), ax = new THREE.Vector3(), zero = new THREE.Matrix4().makeScale(0, 0, 0);
  const put = b => mesh.setMatrixAt(b.i, m.compose(p.set(b.x, b.y, b.z), b.q, one));
  for (const b of list) { put(b); mesh.setColorAt(b.i, b.color); }
  const stuck = [], fallen = [], MAX = PHONE ? 60 : 130;

  // A heavy enough knock punches a hole.
  function punch(x, y, z, r, vx, vz) { for (const H of hutsOut) if (Math.abs(x - H.x) < H.hw + 2 && Math.abs(z - H.z) < H.hd + 2) for (const b of H.bricks) if (b.st === REST && Math.hypot(b.x - x, b.y - y, b.z - z) < r) { leave(b); b.st = FALL; b.vx = vx * 0.6 + (Math.random() - 0.5); b.vz = vz * 0.6 + (Math.random() - 0.5); b.vy = 1 + Math.random() * 2; H.busy = true; } }
  function leave(b) { if (b.st === REST || b.st === WAIT) { b.H.left--; b.H.dirty = true; } }
  // ball: {x,y,z,r,vx,vz}; api: {take(b), knock()}
  function update(dt, ball, api) {
    let any = false;
    const can = ball.r >= BRICK.need;
    for (const H of hutsOut) {
      const near = Math.abs(ball.x - H.x) < H.hw + ball.r + 14 && Math.abs(ball.z - H.z) < H.hd + ball.r + 14;
      if (!near && !H.busy && !H.dirty) continue;
      H.busy = false;
      for (const b of H.bricks) {
        if (b.st >= STUCK) continue;
        if (b.st === WAIT) { H.busy = true; if ((b.t -= dt) <= 0) { leave(b); b.st = FALL; b.vx = (Math.random() - 0.5) * 1.6; b.vz = (Math.random() - 0.5) * 1.6; b.vy = 0; } }
        else if (b.st === FALL) { // a solid block in the shared world, until it has settled and others need the room
          H.busy = true; if (!b.b) { api.loose(b, 2.2); fallen.push(b); if (fallen.length > MAX) { let k = fallen.findIndex(o => !o.awake); const o = fallen.splice(Math.max(0, k), 1)[0]; api.drop(o); if (o.st === FALL) { o.st = LOOSE; o.y = Math.min(o.y, api.ground(o.x, o.z) + BH / 2 + (k < 0 ? 0 : 9)); put(o); } } }
          if (b.awake) { any = true; put(b); if (b.y < 0.5 && !b.landed) { b.landed = true; b.hit = 5; api.land(b); } }
        }
        if (!can) continue;
        const dx = b.x - ball.x, dy = b.y - ball.y, dz = b.z - ball.z, d2 = dx * dx + dy * dy + dz * dz, R = ball.r + 0.2;
        const low = b.y < ball.r && dx * dx + dz * dz < Math.max(ball.r * 0.86, Math.sqrt(Math.max(0, ball.r ** 2 - (ball.r - Math.min(ball.r, b.y + BH / 2)) ** 2)) + 0.15) ** 2;
        if (d2 < R * R || (low && ball.y < ball.r * 1.4)) { leave(b); if (b.b) { api.drop(b); const k = fallen.indexOf(b); if (k >= 0) fallen.splice(k, 1); } b.st = STUCK; stuck.push(b); api.take(b); }
        else if (b.st === REST && d2 < (R + 0.45) ** 2 && Math.hypot(ball.vx, ball.vz) > 2 && Math.random() < 0.25) { // knocked flying
          leave(b); b.st = FALL; const k = 0.7 + Math.random() * 0.8; b.vx = ball.vx * k; b.vz = ball.vz * k; b.vy = 2 + Math.random() * 4; any = true;
        }
      }
      if (H.dirty) {
        H.dirty = false; let fell = 0;
        for (const b of H.bricks) if (b.st === REST && b.sup && !b.sup.some(o => o.st === REST)) { b.st = WAIT; b.t = 0.03 + Math.random() * 0.1; fell++; }
        if (fell) { H.busy = true; H.dirty = true; if (fell > 3) api.crumble(H, fell); }
      }
      if (H.roof && !H.roofDown && H.left < H.total * 0.72) { H.roofDown = true; api.roof(H.roof); }
    }
    return any;
  }
  // Push a too-small ball out of the walls.
  function block(ball) {
    if (ball.r >= BRICK.need) return false; let hit = false;
    for (const H of hutsOut) {
      if (H.left < H.total * 0.5) continue;
      const nx = Math.max(H.x - H.hw, Math.min(ball.x, H.x + H.hw)), nz = Math.max(H.z - H.hd, Math.min(ball.z, H.z + H.hd));
      let dx = ball.x - nx, dz = ball.z - nz; const d = Math.hypot(dx, dz);
      if (d >= ball.r) continue; hit = true;
      if (d < 1e-4) { ball.z = H.z + H.hd + ball.r; ball.vz = Math.abs(ball.vz) * 0.4; continue; }
      dx /= d; dz /= d; ball.x = nx + dx * ball.r; ball.z = nz + dz * ball.r;
      const v = ball.vx * dx + ball.vz * dz; if (v < 0) { ball.vx -= 1.45 * v * dx; ball.vz -= 1.45 * v * dz; }
    }
    return hit;
  }
  return { material: mesh.material, huts: hutsOut, stuck, list, update, block, punch, fallen, BD,
    setMatrix: (b, mat) => mesh.setMatrixAt(b.i, mat), hide(b) { b.st = GONE; mesh.setMatrixAt(b.i, zero); }, flush() { mesh.instanceMatrix.needsUpdate = true; } };
}
