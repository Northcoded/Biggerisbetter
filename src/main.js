import { ready } from './engine/bodies.js';
import { createGame } from './engine/game.js';
import { beachLevel } from './levels/beach-level.js';

try { await ready(); createGame(beachLevel); }
catch (e) { document.getElementById('go').textContent = 'This browser can’t run the game'; throw e; }
