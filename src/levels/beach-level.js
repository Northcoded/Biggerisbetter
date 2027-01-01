import * as THREE from 'three';
import { PROPS } from '../props.js';
import * as sfx from '../audio.js';
import { beach } from './beach.js';
import { createWorld } from './beach-world.js';

// The seaside's authored set pieces, exit and camera are level-owned, not engine-owned.
export const beachLevel = {
  id: 'beach', layout: beach, createWorld, gateType: 'tower',
  planted: ['umbrella', 'palm', 'line', 'net', 'arch', 'tent', 'stall', 'loo', 'tower', 'fence', 'phone', 'horse', 'car', 'board'],
  createRules(api) {
    const { L, ents, world, sand, take, release, say, toast, blast, openGate, ball } = api, town = world.town, RUSH = 24; let rush = 0, inTown = false, phase = '', ft = 0, over = false, flew = false; const at = { x: 0, y: 0, z: 0 };
    const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), q1 = new THREE.Quaternion();
    let topple = 0, towerDown = false;
    const tower = ents.find(e => e.T === PROPS.tower), guard = ents.find((e, i) => e.person && L.people[e.i].guard), loo = ents.find(e => e.T === PROPS.loo), looMan = ents.find(e => e.person && L.people[e.i].inLoo);
const gary = ents.find(e => e.person && L.people[e.i].gary), fin = ents.find(e => e.T === PROPS.fin);
    function start() { topple = 0.001; tower.st = 'topple'; sfx.creak(); sfx.whistle(); say(guard, 'Oh no no no no', 3); guard.scared = true; tower.bz = tower.z; }
// Loose in the high street. Everything that isn't the ground is coming with you.
function step(dt) {
  if (!towerDown) return; if (!inTown && !topple && ball.z < L.wall - ball.r * 0.55) { inTown = true; rush = RUSH; town.smash.flood(); api.banner('Smash the town!'); sfx.siren(); sfx.rumble(); }
  if (!inTown) return; town.smash.step(dt, ball, { grab: api.uproot, bump: api.bump }, !!phase);
  if (rush > 0 && !phase && (rush -= dt) <= 0) { rush = 0; phase = 'climb'; ft = 0; flew = false; sfx.fever(); api.banner('Ice cream!'); }
}
// Then, up the hill. He has been holding that ice cream for three thousand years.
function finale(dt) {
  ft += dt; const [ix, iz] = town.iceCream, dx = ix - ball.x, dz = iz - ball.z, d = Math.hypot(dx, dz) || 1, r = ball.r;
  if (phase === 'climb') { const v = Math.min(30, 9 + d * 0.55); ball.vx += (dx / d * v - ball.vx) * Math.min(1, dt * 4); ball.vz += (dz / d * v - ball.vz) * Math.min(1, dt * 4); if (d < 17 || ft > 7) { phase = 'leap'; ft = 0; const t = 1.7; ball.air = true; ball.vy = 8 * t + (town.hill(ix, iz) - ball.gnd) / t; ball.leap = [dx / t, dz / t]; sfx.boing(0.6); sfx.whistleDown(); } }
  else if (phase === 'leap') { ball.vx = ball.leap[0]; ball.vz = ball.leap[1]; if (!ball.air && ft > 0.3) { phase = 'gaze'; ft = 0; ball.vx = ball.vz = 0; town.heartbreak(); town.jolt(1, ball.x, ball.z); api.shake(1.2); sfx.crash(); sfx.splat(); world.cloud(ix, ball.y, iz, 40, 1.4, 16, [0xffffff, 0xffe0ec, 0xfff6e2], 2); for (const [i, c] of [0xff4438, 0xffc21f, 0x35d0ff, 0xff6ad5, 0xffffff].entries()) world.burst(ix + (i - 2) * 6, ball.y + r + 3, iz + 4, 0.35, 13, c); } }
  else { const ex = 7 - ball.x, ez = -127 - ball.z, e = Math.hypot(ex, ez), v = ft < 0.7 ? 0 : Math.min(13, e * 1.4); ball.vx += ((e ? ex / e : 0) * v - ball.vx) * Math.min(1, dt * 5); ball.vz += ((e ? ez / e : 0) * v - ball.vz) * Math.min(1, dt * 5); if (ft > 0.9 && !flew) { flew = true; sfx.fanfare(); } if (Math.random() < dt * 2.2) world.burst(ball.x + (Math.random() - 0.5) * 50, ball.y + 14 + Math.random() * 12, ball.z + 10, 0.3, 11, [0xff4438, 0xffc21f, 0x35d0ff, 0xff6ad5, 0x7dff8a][Math.random() * 5 | 0]); if (ft > 7) { phase = ''; over = true; rush = 0; } }
}
function tick(dt) {
  if (phase) return finale(dt);
  topple += dt; const t = Math.min(1, topple / 1.9), a = 1.5 * t * t * t, wob = Math.sin(topple * 26) * 0.02 * (1 - t);
  tower.q.setFromAxisAngle(v1.set(1, 0, 0), -a); tower.q.multiply(q1.setFromAxisAngle(v2.set(0, 0, 1), wob)); v1.set(0, tower.hy, 0).applyQuaternion(tower.q); tower.y = v1.y; tower.z = tower.bz + v1.z; tower.custom = tower.dirty = true;
  if (!tower.down) { v1.set(0, 3.5 + guard.hy, 1.6).applyQuaternion(tower.q); guard.y = v1.y; guard.z = tower.bz + v1.z; guard.dirty = true; }
  if (Math.random() < 0.3) world.cloud(tower.x + (Math.random() - 0.5) * 4, 0.3, tower.bz, 1, 0.4, 2, [0xffe9cf]);
  if (t < 1) return;
  if (tower.down) { if (topple < 2.5) return; topple = 0; api.slow(0.5); for (let i = 0; i < 6; i++) sand.dent(tower.x + (i % 2 ? 0.8 : -0.8), L.wall + 1.4 - i * 0.1, 1.3, 0.12); take(tower); for (const e of ents) if (e.T === PROPS.fence && e.st !== 'stuck') take(e); return; }
  tower.down = true; blast(tower.x, tower.bz - 1, 9, 6); sfx.crash(); api.shake(1.1); world.cloud(0, 0.5, tower.z, 60, 1.1, 9, [0xffe9cf, 0xfdf6f5, 0xf3d3b0], 1.6);
  let k = 0; for (const e of ents) if (e.forTower) release(e, tower.x + (Math.random() - 0.5) * 4, 1.2, tower.bz - (k++ % 9), (Math.random() - 0.5) * 11, 4 + Math.random() * 6, (Math.random() - 0.3) * 9);
  release(guard, guard.x, 1.6, tower.bz + 1, 2.5, 7, 6); say(guard, 'I QUIT!', 2.4);
}

    function onPickup(e) {
      if (e === loo) { api.seat(looMan, e); }
  if (e === gary || e === fin) { const o = e === gary ? fin : gary; if (o.st !== 'stuck') take(o); }
  if (e === tower) { towerDown = true; openGate(); town.smash.breach(0, 17); api.shake(0.9); sfx.fanfare(); toast('THE LIFEGUARD TOWER'); world.puff(e.x, 3, e.z, 60, 0.25, 11, [0xff4438, 0xfff6e2, 0xffc21f, 0x149fd8]); }
    }
    function boundBall(ball, ox, oz) {
      let bonk = false; const r = ball.r;
  const wall = (over, axis) => { if (over) { bonk = bonk || Math.abs(ball[axis]) > 2; ball[axis] *= -0.4; } };
  if (inTown) { const m = 84 - r * 0.5, lo = rush > 0 ? -72 : -128, hi = L.wall - r * 0.5; let c = THREE.MathUtils.clamp(ball.x, -m, m); if (c !== ball.x) { ball.x = c; ball.vx *= -0.4; } c = THREE.MathUtils.clamp(ball.z, lo, hi); if (c !== ball.z) { ball.z = c; ball.vz *= -0.4; } return false; } // the town is the limit
  const GAP = towerDown ? 15 : L.gap, beyond = oz < L.wall + r - 0.05 && towerDown && Math.abs(ox) <= GAP - r + 0.1;
  if (beyond && ball.z < L.wall + r) { const m = Math.max(0.1, GAP - r); const c = THREE.MathUtils.clamp(ball.x, -m, m); wall(c !== ball.x, 'vx'); ball.x = c; if (ball.z < L.far) { ball.z = L.far; wall(true, 'vz'); } }
  else {
    const m = L.half - r; let c = THREE.MathUtils.clamp(ball.x, -m, m); wall(c !== ball.x, 'vx'); ball.x = c;
    const inGap = towerDown && Math.abs(ball.x) <= GAP - r, front = L.wall + r;
    c = Math.min(L.near, inGap ? ball.z : Math.max(front, ball.z)); wall(c !== ball.z, 'vz'); ball.z = c;
  }

      return bonk;
    }
    return {
      start, tick, step, onPickup, get rush() { return rush / RUSH; }, get inTown() { return inTown; }, get cap() { return inTown ? 11 : 6; },
      floorAt: b => (b.z < -58 ? town.hill(b.x, b.z) - b.r * 0.06 : 0), boundBall,
      isWet: (ball, margin = 0) => ball.z > L.sea + margin,
      onGround: (ball, shoreMargin = 0, wallMargin = 0) => ball.z < L.sea + shoreMargin && ball.z > L.wall + wallMargin,
      trailColors: ball => ball.z > L.sea ? [0xffffff, 0xbdf3ee] : ball.z < L.wall ? [0xffffff] : [0xf6d79c, 0xe9b873],
      isGate: e => e === tower,
      updateEntity(e) { if (e.T?.swims && gary) { e.x = gary.x; e.z = gary.z - 0.35; e.dirty = true; } },
      get active() { return topple > 0 || !!phase; },
      get gateDown() { return towerDown; },
      finished: () => over,
      goalText(ball, beaten) { return !towerDown ? ball.r >= L.goal - 0.06 ? 'Flatten the tower!' : `${(L.goal*2).toFixed(1)}\u00a0m` : beaten ? 'Roll free' : inTown ? 'Take the lot!' : 'Roll into town!'; },
      get cinematicLook() { return !phase ? [0, 2.8, L.wall - 2.5] : phase === 'gaze' ? [6, 13, -106 + Math.max(0, ft - 3) * 5] : [ball.x, ball.y + ball.r * 0.3, ball.z - 4]; },
      cinematicCamera(tall) { if (!phase) return [17 * tall, 10, L.wall + 4]; const r = ball.r; return phase === 'gaze' ? (k => [4, 40 + k * 7, -58 + 10 * tall + k * 16 * tall])(Math.max(0, ft - 3)) : [ball.x - 5, ball.y + r * 1.5 + 9, ball.z + (r * 3.2 + 15) * tall]; },
    };
  },
};
