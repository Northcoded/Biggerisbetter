// The ski resort's own things: what every object turns into in the cold, who drops in, and how it ends.
import { makeRules } from './rules.js';
import { snow } from './snow.js';
import { createWorld } from './snow-world.js';
import { build } from '../props.js';
import { toy } from '../models.js';
import * as sfx from '../audio.js';
const W = [0xffffff], SUITS = [0xe2574c, 0x3f8fd2, 0xf2b73c, 0x57a773, 0xb47bd0], thing = (n, k) => () => build([toy(n, k)]), post = (x, z, h, r = 0.1) => ['cyl', h / 2, r, x, h / 2, z];
const props = { // same names as the beach, because the engine knows how those behave
  shell: { label: 'Snowball', tints: [0xffffff, 0xeaf3ff], geo: thing('n_ball') }, star: { label: 'Large snowflake', tints: [0xffffff, 0xd6ecff], geo: thing('n_flake') }, conch: { label: 'Pinecone', geo: thing('n_pinecone') }, flop: { label: 'Lonely mitten', tints: SUITS, geo: thing('n_mitten') },
  cone: { label: 'Hot chocolate', tints: [0xe2574c, 0x3f8fd2, 0xfff6e2], geo: thing('n_mug') }, banana: { label: 'Pinecone', geo: thing('n_pinecone') }, ducky: { label: 'Present', tints: SUITS, geo: thing('n_present'), shape: null },
  crab: { label: 'Penguin, lost', need: 0.42, tints: W, waddles: true, geo: thing('n_penguin'), shape: null }, gull: { label: 'Seagull, very lost' }, castle: { label: 'Somebody’s snowman', tints: SUITS, geo: thing('n_snowman'), shape: null }, board: { label: 'Snowboard', tints: SUITS, geo: thing('n_board'), shape: null },
  umbrella: { label: 'Optimistic parasol' }, towel: { label: 'Brave towel' }, boat: { label: 'Bobsleigh', need: 1.55, tints: SUITS, geo: thing('n_bob'), shape: null }, car: { label: 'Snowmobile', need: 1.5, gain: 0.4, foot: 1.1, tints: SUITS, geo: thing('n_mobile'), shape: null },
  palm: { label: 'Pine tree', tints: [0xffffff, 0xe3f2ff], geo: thing('n_pine'), shape: [['cyl', 0.9, 0.25, 0, 0.9, 0], ['cone', 2.3, 1.5, 0, 3.6, 0]] }, tub: { label: 'Hot tub, in use', need: 1.3, gain: 0.14, foot: 1.35, geo: thing('n_tub'), open: true }, roof: { label: 'An entire roof', geo: thing('n_roof') },
  tower: { label: 'THE SKI LIFT', geo: thing('n_lift') }, bbq: { label: 'Unattended fondue' }, bucket: { label: 'Snow bucket' }, arch: { label: 'Wedding arch, frosted' }, wet: { label: 'Wet floor sign (obviously)' },
  sled: { label: 'Runaway sledge', need: 0.72, gain: 0.035, foot: 0.5, tints: SUITS, mat: 'timber', geo: thing('n_sled') }, goal: { label: 'Ice hockey goal', need: 0.9, gain: 0.05, foot: 0.8, tints: W, geo: thing('n_goal') }, gate: { label: 'Slalom gate', need: 0.8, gain: 0.03, foot: 0.3, tints: [0xe2574c, 0x3f8fd2], geo: thing('n_gate') },
  cannon: { label: 'Snow cannon', need: 1.3, gain: 0.15, foot: 0.8, tints: W, geo: thing('n_cannon') }, fish: { label: 'One cold fish', need: 0.36, gain: 0.008, foot: 0.25, tints: [0x8fb7d6, 0xf0a05a], geo: thing('n_fish') }, goggles: { label: 'Ski goggles', need: 0.34, gain: 0.006, foot: 0.25, tints: SUITS, geo: thing('n_goggles') }, present: { label: 'Early present', need: 0.5, gain: 0.014, foot: 0.25, tints: SUITS, geo: thing('n_present') },
};
export const snowLevel = {
  id: 'snow', title: 'Snow', done: 'Village: flattened', loading: 'Shaking out the snow…', layout: snow, createWorld, gateType: 'tower', props,
  planted: ['umbrella', 'palm', 'line', 'net', 'arch', 'tent', 'stall', 'loo', 'tower', 'fence', 'phone', 'horse', 'gate', 'cannon', 'board'],
  lines: { tide: ['AVALANCHE!', 'Who shouted?', 'I said no yodelling!', 'My fondue!', 'Every single year.', 'Is that the red run?'], afloat: ['Mmm. Lovely.', 'Zzz', 'Five more minutes.', 'Is it snowing?'], treat: ['HOT CHOCOLATE!', 'Extra marshmallows!', 'Mine!'] },
  show: { visitor: { geo: () => toy('n_yeti'), yaw: 0, cry: () => { sfx.rumble(); sfx.voice(62, 1.2, false); } }, digger: () => toy('n_snowman', 0.7) },
  createRules: makeRules({
    smash: 'Smash the village!', climb: 'Up the mountain!', rest: [4, -108], time: 8.2, perch: 3.9, leap: 2.4,
    look: (k, b) => [4, 40 + Math.max(0, b.y - 66) * 0.85, -112], camera: (k, tall) => [16 + k * 2, 40, -52 + 14 * tall],
    tick(dt, api) { api.world.rink.step(dt, api); },
    entity(e, dt, { world, ball }) { if (e.type !== 'cannon' || e.st !== 'idle' || Math.abs(e.x - ball.x) > 24 || Math.random() > dt * 9) return; const s = Math.sin(e.yaw), c = Math.cos(e.yaw); world.spray(e.x + s * 0.9, 1.7, e.z + c * 0.9, s * 6 + Math.random(), 3.5 + Math.random() * 2, c * 6 + Math.random(), 0.06, 0xffffff); },
  }),
};
