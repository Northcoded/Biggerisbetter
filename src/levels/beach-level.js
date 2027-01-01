import { makeRules } from './rules.js';
import { beach } from './beach.js';
import { createWorld } from './beach-world.js';

// The seaside's authored set pieces, exit and camera are level-owned, not engine-owned.
export const beachLevel = {
  id: 'beach', layout: beach, createWorld, gateType: 'tower',
  planted: ['umbrella', 'palm', 'line', 'net', 'arch', 'tent', 'stall', 'loo', 'tower', 'fence', 'phone', 'horse', 'car', 'board'],
  title: 'Beach', done: 'Town: flattened',
  createRules: makeRules({
    smash: 'Smash the town!', climb: 'Ice cream!', rest: [7, -127], time: 7, // up the hill: he has been holding that ice cream for three thousand years
    look: k => [6, 13, -106 + k * 5], camera: (k, tall) => [4, 40 + k * 7, -58 + 10 * tall + k * 16 * tall],
  }),
};
