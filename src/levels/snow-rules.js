// A different sort of level: no gate, no guard, no beach. Downhill until you hit the village, then the village, then the mountains.
import { createStock } from './snow.js';
import { plain, OLD } from './range.js';
import * as sfx from '../audio.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const snowRules = api => {
  const { L, ball, world, sand, toast, openGate } = api, town = world.town, range = town.range, stock = createStock(api), VILLAGE = 16, RANGE = 48; let phase = 'run', left = 0, ft = 0, over = false;
  const told = { ...api, tally: n => api.count(n) }, done = id => api.finishScene(id);
  return {
    start() {}, onPickup() {}, trailColors: () => [0xffffff, 0xe6f0ff], isGate: () => false, isWet: () => false, get wide() { return phase === 'range' || phase === 'end' || phase === 'free'; },
    get inTown() { return phase !== 'run'; }, get gateDown() { return phase !== 'run'; }, get active() { return phase === 'end'; }, get rush() { return phase === 'village' ? left / VILLAGE : phase === 'range' ? left / RANGE : 0; }, get clock() { return left; }, get cap() { return phase === 'run' ? 6 : phase === 'village' ? 11.5 : 190; },
    floorAt: b => (b.z < -52 ? plain(b.x, b.z) - b.r * 0.06 : 0), onGround: (b, m = 0, w = 0) => b.z > L.wall + w,
    boundBall(b) {
      const r = b.r; let bonk = false; const stop = (k, lo, hi, e = 0.4) => { const c = clamp(b[k], lo, hi); if (c !== b[k]) { const v = 'v' + k; bonk ||= Math.abs(b[v]) > 4; b[k] = c; b[v] *= -e; } };
      if (phase === 'run') { const m = L.half - r; stop('x', -m, m, 0.5); stop('z', -999, Math.min(L.near, sand.z0 + 198)); }
      else if (phase === 'village') { stop('x', -84 + r * 0.5, 84 - r * 0.5); stop('z', -74, L.wall - r * 0.5); }
      else { stop('x', -620, 620); stop('z', -1300, -60 - r * 0.6, 0.2); } return phase === 'range' || phase === 'free' ? false : bonk;
    },
    tick(dt) { // the very end
      ft += dt; ball.vx *= Math.exp(-dt * 2.5); ball.vz *= Math.exp(-dt * 2.5); range.finale(dt, ft, ball, api); if (ft > 7.5) { over = true; phase = 'free'; }
    },
    step(dt) {
      world.rink?.step(dt, api);
      if (phase === 'run') { stock.step(dt); if (world.rink.broken) done('rink');
        if (ball.z < L.wall + ball.r * 0.4) { phase = 'village'; left = VILLAGE; ball.grown = Math.max(ball.grown, 3.6 ** 3); openGate(); town.smash.breach(ball.x, 9 + ball.r * 3); api.banner('The village!'); sfx.siren(); sfx.crash(); api.shake(0.9); api.finale(); } return; }
      if (phase === 'free') { range.step(dt, ball, told); return; } if (phase === 'end') return; left = Math.max(0, left - dt);
      if (phase === 'village') { town.smash.step(dt, ball, { grab: api.uproot, bump: api.bump }); if (ball.r > 6) done('village'); if (left <= 0) { phase = 'range'; left = RANGE; ball.grown = Math.max(ball.grown, 11 ** 3); api.banner('Now the mountains!'); sfx.fever(); world.jolt(1, ball.x, ball.z); } return; }
      if (ball.r < 15) town.smash.step(dt, ball, { grab: api.uproot, bump: api.bump }, true);
      if (left <= 0) { if (ball.r < 122) ball.grown *= (123 / ball.r) ** (dt * 2.4); const dx = OLD.x - ball.x, dz = OLD.z - ball.z, d = Math.hypot(dx, dz) || 1, v = 120 + d * 0.5; ball.vx = dx / d * v; ball.vz = dz / d * v; } // time's up: you are going to meet him either way
      if (range.step(dt, ball, told)) { phase = 'end'; ft = 0; done('mountain'); ball.grown = Math.max(ball.grown, 128 ** 3); api.count('Old man, mountain'); }
    },
    updateEntity() {}, finished: () => over,
    goalText: (b, beaten) => (beaten ? 'Roll free' : phase === 'run' ? `${Math.max(0, Math.round((ball.z - L.wall) / 10) * 10)} m to go` : phase === 'village' ? 'Take the lot!' : ball.r >= OLD.h * 0.36 ? 'Wake the big one!' : 'Eat the mountains!'),
    get cinematicLook() { const r = ball.r; return [ball.x, ball.y + r * 0.95, ball.z]; },
    cinematicCamera(tall) { const r = ball.r, k = Math.min(1, ft / 6); return [ball.x + r * (0.5 - k * 0.9), ball.y + r * 1.1, ball.z + r * (4.5 + k * 1.2) * tall ** 3]; },
  };
};
