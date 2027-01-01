// People: who gets which body, what they wear, and how they stand. The drawing is in actors.js.
import * as THREE from 'three';
import { createActors } from './actors.js';
export const LABELS = ['Sunburnt man', 'Local surfer', 'Off-duty accountant', 'Man called Keith', 'Tourist', 'Retired wrestler', 'Influencer', 'Someone’s boss', 'Metal detector guy', 'Woman on a break', 'Man avoiding his emails', 'Regional sales manager', 'Amateur magician', 'Person who said “five more minutes”'];
// Costumes: [body, dye, things worn].
const COSTUMES = {
  veil: ['woman', 'white', ['veil']], top: ['lanky', 'black', ['top', 'bow']], registrar: ['woman', 'black', ['specs', 'book']], doctor: ['lanky', 'white', ['mirror', 'steth']],
  whistle: ['man', null, ['guard', 'whistle']], bucket: ['man', null, ['bucket']], crab: ['lanky', null, ['crab']], snorkel: ['lanky', null, ['snork']], sun: [null, null, ['straw']], tache: ['man', null, ['paper']],
};
const body = (label, rng) => (/mother|woman|instructor|influencer/i.test(label) ? 'woman' : /surfer|magician|vegan|emails|finger|cousin|friend/i.test(label) ? 'lanky' : /\bman\b|uncle|chef|captain|wrestler|keith|salesman/i.test(label) ? (rng() < 0.65 ? 'man' : 'lanky') : ['man', 'woman', 'lanky', 'woman'][Math.floor(rng() * 4)]);

export function createPeople(specs, rng, scene, dogs, cold) { // cold: everyone sensible gets a padded suit and a bobble hat
  const cast = specs.map((p, i) => { const label = p.label || LABELS[i % LABELS.length], c = COSTUMES[p.hat]; return { label, actor: c?.[0] || (p.skin ? 'man' : body(label, rng)), dye: c?.[1] || (p.skin && !c ? 'burnt' : null), wear: c?.[2] || (!p.hat && rng() < 0.3 ? ['straw'] : null) }; });
  if (cold) cast.forEach((c, i) => { const p = specs[i], k = Math.abs(Math.sin(i * 12.9) * 43758.5) % 1; if (c.wear?.[0] === 'straw') c.wear = null; if (p.bare || c.dye || /veil|top|registrar|doctor/.test(p.hat || '')) return; c.suit = 1 + i % 6; c.wear = [...(c.wear || ['bobble']), ...(p.pose === 'ski' || (!p.pose && !p.st && !p.scene && k < 0.45) ? ['ski'] : [])]; });
  const counts = { man: 0, woman: 0, lanky: 0, dog: dogs }; for (const c of cast) counts[c.actor]++;
  const actors = createActors(scene, counts);
  const people = specs.map((p, i) => {
    const { label, actor, dye, wear, suit } = cast[i], wide = p.w > 1.3 ? 1.18 : 0.94 + rng() * 0.14, tall = 0.93 + rng() * 0.13, hy = actors.size(actor) / 2 * tall, st = p.st || 'idle';
    const y = st === 'lie' ? 0.2 + (p.up || 0) : st === 'buried' ? -0.44 * tall : st === 'swim' ? -0.3 : p.pose === 'sit' ? hy - 0.4 + (p.up || 0) : hy + (p.up || 0);
    return { person: true, actor, wear, suit, look: dye ? actors.dyed(actor, dye) : Math.floor(rng() * actors.looks(actor)), i, x: p.x, z: p.z, y, home: y, hy, h: hy * 2, long: hy, thin: 0.2 * wide, wx: tall * wide, wy: tall, yaw: p.yaw, st, start: st, pose: p.pose, lines: p.lines, scene: p.scene, hut: p.hut, land: st !== 'swim',
      label, need: 0.78, gain: 0.12, foot: 0.3 * Math.max(1, wide), pitch: 150 + rng() * 240, phase: rng() * 9, next: rng() * 3, q: new THREE.Quaternion(), wob: 0, wt: 0, vx: 0, vy: 0, vz: 0, dirty: true, fit: 1, far: false };
  });
  return { people, write(e, t, size) { if (e.st !== 'hidden') actors.write(e, t, size); }, begin: () => actors.begin(), flush: () => actors.flush() };
}
