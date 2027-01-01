// The ski resort's own things: what every object turns into in the cold, who drops in, and how it ends.
import * as THREE from 'three';
import { snowRules } from './snow-rules.js';
import { snow } from './snow.js';
import { createWorld } from './snow-world.js';
import { build, part, box } from '../props.js';
import { toy } from '../models.js';
import * as sfx from '../audio.js';
const W = [0xffffff], thing = (n, k) => () => build([toy(n, k)]), post = (x, z, h, r = 0.1) => ['cyl', h / 2, r, x, h / 2, z];
const rockGeo = () => { const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position, c = new Float32Array(p.count * 3), a = new THREE.Color(0x7d8598), b = new THREE.Color(0xf3f8ff), k = new THREE.Color(); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), d = 1 + 0.16 * Math.sin(x * 3.1 + z * 2) + 0.1 * Math.sin(y * 5 + x * 4) + 0.07 * Math.sin(z * 9 + y * 6); p.setXYZ(i, x * d * 0.95, Math.max(-0.5, y * d * 0.72) + 0.4, z * d * 0.8); } for (let i = 0; i < p.count; i += 3) { const ux = p.getX(i + 1) - p.getX(i), uy = p.getY(i + 1) - p.getY(i), uz = p.getZ(i + 1) - p.getZ(i), vx = p.getX(i + 2) - p.getX(i), vy = p.getY(i + 2) - p.getY(i), vz = p.getZ(i + 2) - p.getZ(i), n = uz * vx - ux * vz, l = Math.hypot(uy * vz - uz * vy, n, ux * vy - uy * vx) || 1; k.copy(n / l > 0.55 ? b : a).multiplyScalar(n / l > 0.55 ? 1 : 0.85 + Math.sin(i) * 0.12); for (let q = 0; q < 3; q++) k.toArray(c, (i + q) * 3); } g.computeVertexNormals(); return [g, c]; };
const signGeo = () => build([part(new THREE.CylinderGeometry(0.05, 0.05, 1.7, 8), 0x6b4a34, 0, 0.85, 0), part(box(1.1, 0.5, 0.08), 0xf2b73c, 0, 1.45, 0.03), part(box(0.7, 0.09, 0.02), 0x2f3a55, 0, 1.53, 0.08), part(box(0.5, 0.09, 0.02), 0x2f3a55, -0.1, 1.36, 0.08)]);
const SUIT = [0xff5a48, 0x2f9bff, 0xffc22e, 0x35c98a, 0xc77dff];
const props = {
  shell: { label: 'Snowball', tints: [0xffffff, 0xeaf3ff], geo: thing('n_ball') }, star: { label: 'Large snowflake', tints: [0xffffff, 0xd6ecff], geo: thing('n_flake') }, conch: { label: 'Pinecone', geo: thing('n_pinecone') }, flop: { label: 'Lonely mitten', tints: SUIT, geo: thing('n_mitten') },
  goggles: { label: 'Ski goggles', need: 0.34, gain: 0.006, foot: 0.25, tints: SUIT, geo: thing('n_goggles') }, ducky: { label: 'Early present', need: 0.5, gain: 0.014, tints: SUIT, geo: thing('n_present'), shape: null }, crab: { label: 'Penguin, lost', need: 0.42, tints: W, waddles: true, geo: thing('n_penguin'), shape: null },
  castle: { label: 'Somebody’s snowman', need: 1, gain: 0.07, tints: SUIT, geo: thing('n_snowman'), shape: null }, board: { label: 'Snowboard', tints: SUIT, geo: thing('n_board'), shape: null }, sled: { label: 'Runaway sledge', need: 0.72, gain: 0.035, foot: 0.5, tints: SUIT, mat: 'timber', geo: thing('n_sled') },
  gate: { label: 'Slalom gate', need: 0.62, gain: 0.03, foot: 0.3, tints: [0xff5a48, 0x2f9bff], geo: thing('n_gate') }, cannon: { label: 'Snow cannon', need: 1.5, gain: 0.15, foot: 0.8, tints: W, geo: thing('n_cannon') }, boat: { label: 'Bobsleigh', need: 1.7, tints: SUIT, geo: thing('n_bob'), shape: null }, car: { label: 'Snowmobile', need: 1.6, gain: 0.3, foot: 1.1, tints: SUIT, geo: thing('n_mobile'), shape: null },
  palm: { label: 'Pine tree', need: 2.6, gain: 0.3, tints: [0xffffff, 0xe3f2ff], geo: thing('n_pine'), shape: [['cyl', 0.9, 0.25, 0, 0.9, 0], ['cone', 2.3, 1.2, 0, 3.6, 0]] }, rock: { label: 'Boulder', need: 1.25, gain: 0.12, foot: 0.9, tints: W, mat: null, geo: () => { const [g, c] = rockGeo(); return build([part(g, 0xffffff)], false, c); } }, chalet: { label: 'Entire chalet', need: 3, gain: 0.9, foot: 3.6, tints: SUIT, mat: 'timber', geo: thing('c_chalet', 0.6) },
  yeti: { label: 'Yeti, minding his own business', need: 1.9, gain: 0.5, foot: 1.1, tints: W, geo: thing('n_yeti') }, bench: { label: 'Park bench' }, sign: { label: 'Sign saying SLOW', need: 0.95, gain: 0.03, foot: 0.3, tints: W, mat: 'timber', geo: signGeo }, fish: { label: 'One cold fish', need: 0.36, gain: 0.008, foot: 0.25, tints: [0x8fd0ff, 0xffb05a], geo: thing('n_fish') }, goal: { label: 'Ice hockey goal', need: 0.9, gain: 0.05, foot: 0.8, tints: W, geo: thing('n_goal') },
};
export const snowLevel = {
  id: 'snow', title: 'Snow', done: 'Bigger than a mountain', loading: 'Shaking out the snow…', layout: snow, createWorld, gateType: 'none', sky: 'cold', props,
  planted: ['palm', 'gate', 'cannon', 'rock', 'chalet', 'yeti', 'sign', 'castle', 'goal'],
  lines: { tide: ['AVALANCHE!', 'Who shouted?', 'I said no yodelling!', 'My fondue!', 'Every single year.', 'Is that the red run?'], afloat: ['Mmm. Lovely.', 'Zzz', 'Five more minutes.', 'Is it snowing?'], treat: ['HOT CHOCOLATE!', 'Extra marshmallows!', 'Mine!'] },
  show: { order: ['ducks', 'whale', 'toot'], calm: 1.5, visitor: { geo: () => toy('n_yeti'), yaw: 0, cry: () => { sfx.rumble(); sfx.voice(62, 1.2, false); } } },
  createRules: snowRules,
};
