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
    const { L, ents, world, sand, take, release, say, toast, blast, openGate } = api;
    const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), q1 = new THREE.Quaternion();
    let topple = 0, towerDown = false;
    const tower = ents.find(e => e.T === PROPS.tower), guard = ents.find((e, i) => e.person && L.people[e.i].guard), loo = ents.find(e => e.T === PROPS.loo), looMan = ents.find(e => e.person && L.people[e.i].inLoo);
const gary = ents.find(e => e.person && L.people[e.i].gary), fin = ents.find(e => e.T === PROPS.fin);
    function start() { topple = 0.001; tower.st = 'topple'; sfx.creak(); sfx.whistle(); say(guard, 'Oh no no no no', 3); guard.scared = true; tower.bz = tower.z; }
function tick(dt) {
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
      if (e === loo) { release(looMan, e.x, 1.5, e.z + 1, 1.5, 6.5, 3); say(looMan, 'I was READING!', 2.4); }
  if (e === gary || e === fin) { const o = e === gary ? fin : gary; if (o.st !== 'stuck') take(o); }
  if (e === tower) { towerDown = true; openGate(); api.shake(0.9); sfx.fanfare(); toast('THE LIFEGUARD TOWER'); world.puff(e.x, 3, e.z, 60, 0.25, 11, [0xff4438, 0xfff6e2, 0xffc21f, 0x149fd8]); }
    }
    function boundBall(ball, ox, oz) {
      let bonk = false; const r = ball.r;
  const wall = (over, axis) => { if (over) { bonk = bonk || Math.abs(ball[axis]) > 2; ball[axis] *= -0.4; } };
  const beyond = oz < L.wall + r - 0.05 && towerDown && Math.abs(ox) <= L.gap - r + 0.1;
  if (beyond && ball.z < L.wall + r) { const m = Math.max(0.1, L.gap - r); const c = THREE.MathUtils.clamp(ball.x, -m, m); wall(c !== ball.x, 'vx'); ball.x = c; if (ball.z < L.far) { ball.z = L.far; wall(true, 'vz'); } }
  else {
    const m = L.half - r; let c = THREE.MathUtils.clamp(ball.x, -m, m); wall(c !== ball.x, 'vx'); ball.x = c;
    const inGap = towerDown && Math.abs(ball.x) <= L.gap - r, front = L.wall + r;
    c = Math.min(L.near, inGap ? ball.z : Math.max(front, ball.z)); wall(c !== ball.z, 'vz'); ball.z = c;
  }

      return bonk;
    }
    return {
      start, tick, onPickup, boundBall,
      isWet: (ball, margin = 0) => ball.z > L.sea + margin,
      onGround: (ball, shoreMargin = 0, wallMargin = 0) => ball.z < L.sea + shoreMargin && ball.z > L.wall + wallMargin,
      trailColors: ball => ball.z > L.sea ? [0xffffff, 0xbdf3ee] : ball.z < L.wall ? [0xffffff] : [0xf6d79c, 0xe9b873],
      isGate: e => e === tower,
      updateEntity(e) { if (e.T?.swims && gary) { e.x = gary.x; e.z = gary.z - 0.35; e.dirty = true; } },
      get active() { return topple > 0; },
      get gateDown() { return towerDown; },
      finished: ball => towerDown && ball.z < L.finish,
      goalText(ball, beaten) { return !towerDown ? ball.r >= L.goal - 0.06 ? L.goalText + '. Now!' : `${L.goalText} at ${(L.goal*2).toFixed(1)}\u00a0m` : beaten ? 'Roll free' : 'Tower down! Roll into town'; },
      cinematicLook: [0, 2.8, L.wall - 2.5],
      cinematicCamera: tall => [17*tall, 10, L.wall+4],
    };
  },
};
