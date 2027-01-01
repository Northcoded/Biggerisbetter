// How people, dogs, umbrellas, carts and toilets go up. Nobody just sticks.
import * as THREE from 'three';
import { toy } from '../models.js';
import { surface } from '../look.js';
const NO = ['No no no no!', 'I’m not going!', 'Let GO of me!', 'I’ve just got here!'], HELD = ['Don’t let go!', 'Let go!!', 'Why are you holding me?', 'We’re a team!'], ESCAPE = ['Ha!', 'Not today!', 'Phew.'], ICE = ['ICE CREAM!', 'Free ice cream!', 'Mine!'];
export function createGags({ scene, ball, ents, grid, bodies, sand, L, world, sfx, say, take, knock, release, attach, live, treat = ICE }) {
  const acts = [], found = [], R = Math.random, pick = l => l[l.length * R() | 0], X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4(), q = new THREE.Quaternion(), eu = new THREE.Euler(), v = new THREE.Vector3();
  const mat = surface({ vertexColors: true, side: THREE.DoubleSide }), part = n => { const g = toy(n); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); const m = new THREE.Mesh(g, mat); m.visible = false; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m; }, door = part('s_door'), dark = part('s_dark');
  const cones = ents.filter(e => e.type === 'cone' && e.st === 'hidden'); let loo = null, sitter = null, canopy = null, nextLift = 0, time = 0;
  const aim = (e, x, y, z) => { Y.set(x, y, z).normalize(); Z.set(0, -1, 0).addScaledVector(Y, Y.y); if (Z.lengthSq() < 1e-3) Z.set(0, 0, 1); Z.normalize(); X.crossVectors(Y, Z); e.q.setFromRotationMatrix(M.makeBasis(X, Y, Z)); e.custom = true; e.dirty = true; }; // head along the line, face to the sand
  const loose = (e, st) => { e.custom = false; e.st = st; e.y = e.hy; e.yaw = Math.atan2(e.x - ball.x, e.z - ball.z); e.wob = 0; bodies.add(e, 'led'); grid.update(e); };
  function towNext(e, n) { // the nearest person makes the mistake of holding out a hand
    let best = null, bd = 6.5 + ball.r * 1.5; for (const o of grid.query(e.x, e.z, bd, found)) { if (!o.person || o === e || !/idle|flee|tumble/.test(o.st) || o.pose === 'sit' || !o.b || o.hut !== undefined || o.need > ball.r || o.guard) continue; const d = Math.hypot(o.x - e.x, o.z - e.z); if (d < bd) { bd = d; best = o; } }
    if (!best) return; const o = best; bodies.remove(o); o.gagged = true; o.st = 'towed'; o.pose = null; acts.push({ k: 'towed', e: o, by: e, t: 0, n, px: o.x, py: o.y - 0.05, pz: o.z }); if (n < 3) say(o, pick(HELD), 1.5); sfx.eek(o.pitch / 260);
  }
  const ACT = {
    cling(a, dt) { const { e, p } = a; if (e.st !== 'cling') { e.custom = false; return true; } const dx = p.x - ball.x, dz = p.z - ball.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d, gone = /stuck|hidden/.test(p.st);
      if (!gone && d > ball.r + e.h + 2.2) { loose(e, 'flee'); say(e, pick(ESCAPE), 1.2); return true; }
      if (gone || a.t > 0.95) { e.custom = false; e.st = 'idle'; if (!gone) knock(p, -ux * 3.2, 3, -uz * 3.2, 3); sfx.boing(1.4); take(e); return true; }
      const w = Math.sin(time * 38) * 0.05, reach = p.foot * 0.4 + 0.12 + e.hy * 1.15; aim(e, ux + uz * w, 0.22 + w, uz - ux * w); e.x = p.x - ux * reach; e.z = p.z - uz * reach; e.y = sand.height(p.x, p.z) + 0.85 + w; p.wob = 0.9; p.dirty = true; if (R() < dt * 14) world.puff(e.x, 0.1, e.z, 1, 0.05, 1, [0xf0d8b0]); },
    towed(a, dt) { const { e, by } = a; if (e.st !== 'towed') { e.custom = false; return true; } if (by.st !== 'stuck' && by.st !== 'towed') { loose(e, 'flee'); return true; } if (a.t > 0.3 && !a.asked) { a.asked = true; if (a.n < 6 && R() < 0.92) towNext(e, a.n + 1); }
      if (by.st === 'stuck' && a.t > 1.5) { e.custom = false; e.st = 'idle'; e.chain = a.n; take(e); return true; }
      const len = (by.hy * by.fit + e.hy) * 1.12, vx = (e.x - a.px) * 0.985, vy = (e.y - a.py) * 0.985 - 13 * dt * dt, vz = (e.z - a.pz) * 0.985; a.px = e.x; a.py = e.y; a.pz = e.z; e.x += vx; e.y += vy; e.z += vz; const floor = sand.height(e.x, e.z) + 0.3; if (e.y < floor) { e.y = floor; if (R() < dt * 16) world.puff(e.x, 0.1, e.z, 1, 0.05, 1.1, [0xf0d8b0]); }
      let dx = e.x - by.x, dy = e.y - by.y, dz = e.z - by.z, d = Math.hypot(dx, dy, dz) || 0.01; if (d > len) { const k = (d - len) / d * Math.min(1, dt * 26); e.x -= dx * k; e.y -= dy * k; e.z -= dz * k; } const bx = e.x - ball.x, by2 = e.y - ball.y, bz = e.z - ball.z, bd = Math.hypot(bx, by2, bz) || 0.01, min = ball.r + 0.22; if (bd < min) { const k = min / bd - 1; e.x += bx * k; e.y += by2 * k; e.z += bz * k; } aim(e, -dx, -dy, -dz); grid.update(e); },
  };
  return {
    acts, get canopy() { return canopy; },
    hold(e) { // true: they have got hold of something and are not coming quietly
      if (!e.person || e.gagged || !live() || ball.air || e.z > L.sea || acts.length > 4) return false; e.gagged = true; if (R() > 0.7) return false; const db = Math.hypot(e.x - ball.x, e.z - ball.z); let best = null, bd = 3.4;
      for (const p of grid.query(e.x, e.z, bd, found)) { if (!p.b || !p.solid || p.isGate || p.person || p.dog || p.T?.mover || p.long < 0.55 || /stuck|hidden|castle/.test(p.st + p.type) || Math.hypot(p.x - ball.x, p.z - ball.z) < Math.max(ball.r + 0.7, db - 0.4)) continue; const d = Math.hypot(p.x - e.x, p.z - e.z); if (d < bd) { bd = d; best = p; } }
      if (!best) return false; bodies.remove(e); e.st = 'cling'; e.pose = null; acts.push({ k: 'cling', e, p: best, t: 0 }); say(e, pick(e.lines && R() < 0.4 ? e.lines : NO), 1.4); sfx.eek(e.pitch / 240); return true;
    },
    taken(e) {
      if (e.person && live()) { e.slow = 0.5; if (!e.chain && !acts.some(a => a.k === 'towed') && R() < 0.8) towNext(e, 1); }
      if (e.dog) { // teeth in, legs out
        Z.copy(e.dir).negate(); X.set(0.3, 1, 0.2).cross(Z).normalize(); Y.crossVectors(Z, X); e.lq.setFromRotationMatrix(M.makeBasis(X, Y, Z)); e.hang = e.long * 1.15; }
      if (e.type === 'umbrella' && live() && ball.r < 1.9 && !ball.air && time > nextLift) { nextLift = time + 7; canopy = e; ball.glide = 1.7; ball.air = true; ball.vy = 6.2 + ball.r * 1.2; ball.squash = -0.14; sfx.whoosh(); sfx.boing(1.1); world.puff(ball.x, 0.1, ball.z, 14, 0.06 + ball.r * 0.05, 2 + ball.r, [0xf0d8b0, 0xffffff]); }
      if (e.type === 'cart') this.burst(e);
    },
    burst(e) { if (e.spilt) return; e.spilt = true; let n = 0; for (const c of cones) if (c.st === 'hidden' && n < 14) { const a = n++ * 2.4, s = 2 + R() * 4; release(c, e.x + Math.cos(a) * 0.6, 2.2, e.z + Math.sin(a) * 0.6, Math.cos(a) * s, 5 + R() * 4, Math.sin(a) * s); } for (const c of [0xffa6c9, 0xfff3d0, 0x9be8c8]) world.burst(e.x, 2.2, e.z, 0.09, 5, c); sfx.splat(); sfx.fanfare(); let k = 0;
      for (const o of ents) if (o.person && /idle|flee|lie/.test(o.st) && o.hut === undefined && Math.hypot(o.x - e.x, o.z - e.z) < 26) { if (o.st === 'lie' || o.pose === 'sit') { o.y = o.hy; if (!o.b) bodies.add(o, 'led'); } o.st = 'idle'; o.pose = null; o.afloat = undefined; o.treat = 6 + R() * 2; o.dirty = true; if (k++ < 2) say(o, pick(treat), 1.8); } },
    crave(e, dt) { // ice cream first, consequences later
      e.treat -= dt; const dx = ball.x - e.x, dz = ball.z - e.z, d = Math.hypot(dx, dz) || 1, t = Math.atan2(dx, dz) + Math.sin(time * 3 + e.phase) * 0.3 - e.yaw, s = 3.4 + ball.r * 0.9; e.yaw += Math.atan2(Math.sin(t), Math.cos(t)) * Math.min(1, dt * 8); if (d > ball.r * 0.8) { e.x += Math.sin(e.yaw) * s * dt; e.z += Math.cos(e.yaw) * s * dt; } e.stroll = true; e.gawk = 2; e.shock = 0; e.dirty = true; if (e.treat <= 0) e.stroll = false; },
    seat(man, box) { loo = box; sitter = man; bodies.remove(man); man.st = 'idle'; man.x = box.x; man.y = box.y; man.z = box.z; man.reading = true; man.gagged = true; man.mount = box; take(man); say(man, 'OCCUPIED!', 2.4); },
    mounted(e) { const b = e.mount; e.fit = b.fit; v.set(-0.08, -0.42, 0.98).multiplyScalar(b.fit * b.s).applyQuaternion(b.q); e.x = b.x + v.x; e.y = b.y + v.y; e.z = b.z + v.z; e.q.copy(b.q); },
    lifted(e) { if (e !== canopy) return false; if (!(ball.glide > 0) || !ball.air) { canopy = null; attach(e); return false; } const s = Math.sin(time * 5) * 0.16; e.fit = Math.min(1, ball.r * 1.5 / e.long); e.q.setFromEuler(eu.set(s * 0.6, time * 0.8, s)); e.x = ball.x; e.y = ball.y + ball.r * 0.9 + e.hy * e.fit * 0.85; e.z = ball.z; return true; },
    step(dt) { time += dt; for (const a of [...acts]) { if (!acts.includes(a)) continue; a.t += dt; if (ACT[a.k](a, dt) || a.t > 12) { const i = acts.indexOf(a); if (i >= 0) acts.splice(i, 1); if (/cling|towed/.test(a.e.st)) loose(a.e, 'flee'); } } }, // nobody hangs on for ever
    clear() { for (const a of acts.splice(0)) if (/cling|towed/.test(a.e.st)) loose(a.e, 'flee'); },
    draw(t) { if (!loo || loo.st !== 'stuck') return; const s = loo.fit * loo.s, set = (m, x, z, ry) => { m.visible = true; m.quaternion.copy(loo.q); v.set(x, -1.536, z).multiplyScalar(s).applyQuaternion(loo.q); m.position.set(loo.x + v.x, loo.y + v.y, loo.z + v.z); if (ry) m.quaternion.multiply(q.setFromEuler(eu.set(0, ry, 0))); m.scale.setScalar(s); }; set(dark, -0.08, 0.79); set(door, -0.52, 0.83, -1.5 - Math.sin(t * 7) * 0.55 - Math.sin(t * 17) * 0.12); },
  };
}
