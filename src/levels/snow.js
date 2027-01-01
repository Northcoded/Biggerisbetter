// The ski resort: what goes where. Same rules as any other level, considerably worse weather.
export const PONDS = [[25, 1, 11.5, 7.5]], LAKE = 17.5; // [x, z, half width, half depth]
export const iceAt = (x, z) => { let k = (z + Math.sin(x * 0.3) * 0.5 - LAKE) * 0.25; for (const [a, b, c, d] of PONDS) k = Math.max(k, 1 - Math.hypot((x - a) / c, (z - b) / d) + Math.sin(x * 1.1) * 0.02); return k; }; // above zero: skates recommended
export function snow(rng) {
  const P = [], people = [], taken = [];
  const rnd = (a, b) => a + rng() * (b - a), free = (x, z, r) => iceAt(x, z) < 0 && taken.every(t => Math.hypot(t[0] - x, t[1] - z) > t[2] + r);
  const put = (type, x, z, yaw = rnd(0, 6.28), extra) => P.push({ type, x, z, yaw, ...extra }), who = (x, z, yaw, extra) => people.push({ x, z, yaw, ...extra });
  const huts = [
    { x: -37, z: -20, w: 5, d: 4, rows: 9, color: 0xbfdcf2 }, { x: -20, z: -21, w: 7, d: 5, rows: 15, color: 0xcfe6f6 },
    { x: 20, z: -21, w: 5, d: 4, rows: 9, color: 0xb3d6ee }, { x: 36, z: -20, w: 6, d: 5, rows: 13, color: 0xc6e2f4 } ];
  huts.forEach((h, i) => { taken.push([h.x, h.z, 5]); for (let k = 0; k < 7; k++) put('shard', h.x, h.z, 0, { hidden: true, hutIndex: i }); });
  taken.push([0, 11, 2.2], [0, -28, 8], [0, 6, 4.2], [0, 1.5, 2.6]);

  // ---- Inside the igloos, being cosy about it
  put('bed', -37, -20, 0, { hutIndex: 0 }); who(-37, -20.2, Math.PI, { st: 'lie', up: 0.55, hut: 0, label: 'Man regretting the ice hotel' }); put('fridge', -35.6, -20.6, 0, { hutIndex: 0 });
  put('tub', -20.5, -20.8, 0, { hutIndex: 1 }); who(-20.5, -21, 0, { pose: 'sit', up: 0.25, hut: 1, hat: 'bob', label: 'Man in the bath', scene: 'bath', lines: ['Occupied!', 'Shut the door!'] }); put('sofa', -18, -22.2, 0, { hutIndex: 1 }); put('tv', -18, -19.9, Math.PI, { hutIndex: 1 }); who(-18, -22, 0, { pose: 'sit', up: 0.1, hut: 1, label: 'Man watching the skiing' });
  put('sofa', 20, -21.4, 0, { hutIndex: 2 }); who(20, -21.2, 0, { pose: 'sit', up: 0.1, hut: 2 }); put('fridge', 21.4, -20.4, -0.5, { hutIndex: 2 });
  put('bed', 35.4, -20.2, 0, { hutIndex: 3 }); who(35.4, -20.4, Math.PI, { st: 'lie', up: 0.55, hut: 3, label: 'Night-shift ski instructor' });

  const scenes = {
    volley: { title: 'Ice volleyball called off', at: [25, 1, 8] }, wedding: { title: 'White wedding relocated', at: [-30, -5, 5.5], need: 2 },
    yoga: { title: 'Cold yoga disturbed', at: [-14, 3, 4], need: 2 }, clinic: { title: 'Ski injuries discharged', at: [8.5, -13, 5], need: 3 },
    loo: { title: 'Occupied toilet removed', at: [-8, -17, 4.2] }, bbq: { title: 'Fondue got out of hand', at: [38, 11, 3.4] },
    buried: { title: 'Avalanche victim rescued', at: [7, 5, 2.2] }, fish: { title: 'Ice fishing disappointed', at: [12, 22, 1] },
    laundry: { title: 'Long johns liberated', at: [-28, 6, 4.2], need: 3 }, fireworks: { title: 'Fireworks brought forward', at: [30, -12.5, 2.6] },
    bath: { title: 'Bath time interrupted' }, spa: { title: 'Hot tub decommissioned', at: [-40, 3, 3], need: 2 },
  };
  for (const k in scenes) if (scenes[k].at) taken.push(scenes[k].at);
  { const [x, z] = scenes.volley.at, s = { scene: 'volley', pose: 'volley' }; put('net', x, z, Math.PI / 2, { scene: 'volley' }); put('volley', x, z, 0, { rally: true });
    who(x - 2.6, z - 1.2, 1.57, { ...s, label: 'Ice volleyball captain' }); who(x - 3, z + 1.2, 1.57, s); who(x + 2.6, z - 1.1, -1.57, s); who(x + 3, z + 1.3, -1.57, { ...s, lines: ['Is that ball in?', 'Which ball?'] });
    for (const [a, b] of [[-7, -3], [-6, 3.6], [6.5, -3.4], [7, 3]]) who(x + a, z + b, rnd(0, 6), { lines: ['I can’t stop!', 'Is this the learner end?'] }); put('goal', x + 8.6, z, -Math.PI / 2); put('goal', x - 8.6, z, Math.PI / 2); }
  { const [x, z] = scenes.wedding.at, s = { scene: 'wedding' }, L = ['She looked so cold.', 'Speak now, or… brrr.', 'I only came for the cake.', 'Is that the plus-one?', 'It’s a lovely round gift.'];
    put('arch', x, z - 2.4, 0, s); put('cake', x + 3.4, z - 1.8, 0, s); who(x - 0.5, z - 2, 0.9, { ...s, hat: 'veil', label: 'The bride', w: 1, lines: ['I do… not like that ball.'] }); who(x + 0.5, z - 2, -0.9, { ...s, hat: 'top', label: 'The groom', lines: ['Cold feet? Literally.'] }); who(x, z - 3.1, 0, { ...s, hat: 'registrar', label: 'The registrar', lines: ['Any objections? …Ball?'] });
    for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) { const cx = x + [-2.3, -1.2, 1.2, 2.3][c], cz = z + 0.4 + r * 1.5; put('mono', cx, cz, Math.PI, s); if (c !== 3 || r) who(cx, cz, Math.PI, { ...s, pose: 'sit', label: ['Mother of the bride', 'Uninvited uncle', 'Second cousin', 'Best man', 'The ex'][(r * 4 + c) % 5], lines: L }); } }
  { const [x, z] = scenes.yoga.at; who(x, z - 2.6, 0, { scene: 'yoga', pose: 'yoga', label: 'Yoga instructor', bare: true, lines: ['Become the ball.', 'You are not cold.', 'Ignore the screaming.'] }); put('mat', x, z - 2.6, 0); for (let i = 0; i < 6; i++) { const cx = x - 2 + (i % 3) * 2, cz = z - 0.3 + (i / 3 | 0) * 2; put('mat', cx, cz, 0); who(cx, cz, Math.PI, { scene: 'yoga', pose: 'yoga', bare: i % 2, label: 'Very numb person' }); } }
  { const [x, z] = scenes.clinic.at, s = { scene: 'clinic', pose: 'wait' }; put('tent', x, z - 1.6, 0, s); put('desk', x, z - 0.6, 0, s); put('chalk', x - 2.6, z + 1.2, 0.35, s); put('wheelchair', x + 2.3, z + 1.5, -0.6, s); put('medbox', x + 1.2, z - 2, 0.4, s); who(x, z - 1.7, 0, { ...s, hat: 'doctor', label: 'A doctor of some kind', lines: ['Next!', 'Which leg was it?', 'Have you tried not falling?', 'It’s only a flesh ball.'] });
    [['bucket', 'Patient with bucket head', ['mmff mm mfff', 'mmf?']], [null, 'Man who found a tree', ['It came out of nowhere.']], ['short', 'Patient with total sunburn', ['I skied in my pants.']], [null, 'Patient who is fine', ['I just like the queue.']], ['bun', 'Patient with ski lift finger', ['I can still point.']]].forEach(([hat, label, lines], i) => who(x + 0.2 + Math.sin(i) * 0.25, z + 0.8 + i * 1.05, Math.PI, { ...s, hat: hat || undefined, label, lines, skin: i === 2 ? 0xff3b26 : undefined })); }
  { const [x, z] = scenes.loo.at, s = { scene: 'loo', pose: 'wait', lines: ['He’s been in there an hour.', 'It takes ages in salopettes.', 'I think he’s frozen to it.'] }; put('loo', x, z - 2, 0, { scene: 'loo' }); who(x, z - 2, 0, { st: 'hidden', pose: 'sit', inLoo: true, label: 'Man mid-newspaper', hat: 'tache', lines: ['I was READING!'] }); for (let i = 0; i < 4; i++) who(x + 0.2, z - 0.4 + i * 1.05, Math.PI, { ...s, label: 'Person who really needs to go' }); }
  { const [x, z] = scenes.bbq.at, s = { scene: 'bbq', lines: ['Is it meant to do that?', 'I dropped my bread in.'] }; put('bbq', x, z, 0, { scene: 'bbq', lit: true }); who(x, z - 0.95, 0, { ...s, pose: 'cook', label: 'Self-appointed fondue chef', lines: ['More cheese!', 'It’s supposed to be black.'] }); who(x - 1.7, z + 0.6, 1.9, s); who(x + 1.7, z + 0.5, -1.9, s); put('picnic', x - 3.4, z - 1.6, 0.5); put('bun', x + 0.8, z + 0.9); put('cooler', x + 2.3, z - 0.9); }
  { const [x, z] = scenes.buried.at; who(x, z, 0, { st: 'buried', scene: 'buried', label: 'Buried man', lines: ['Lads? Lads.', 'I went for a wee.', 'I can’t feel my anything.', 'Is it rolling this way?'] }); who(x - 1, z - 0.4, 1.2, { pose: 'dig', label: 'So-called friend', lines: ['He said deeper.'] }); put('bucket', x + 0.7, z + 0.2); }
  { const [x, z] = scenes.fish.at; who(x, z, Math.PI, { pose: 'cook', scene: 'fish', label: 'Gary, ice fishing', lines: ['Shh. They can hear you.', 'Nine hours. One boot.'] }); put('chair', x + 0.2, z + 1.1, Math.PI); for (let i = 0; i < 5; i++) put('boots', x + 1.4 + (i % 2) * 0.5, z - 0.6 + i * 0.35); put('pail', x - 0.9, z); for (let i = 0; i < 3; i++) put('fish', x - 1.3, z + 0.4 + i * 0.4); }
  { const [x, z] = scenes.laundry.at; for (const r of [-1, 1]) put('line', x, z + r * 1.3, 0, { scene: 'laundry', hangs: 4 }); who(x + 3.2, z, -1.4, { scene: 'laundry', label: 'Man with one sock', lines: ['They’ve gone crunchy.', 'Lovely drying weather.'] }); }
  { const [x, z] = scenes.fireworks.at; put('stall', x, z, 0, { scene: 'fireworks' }); who(x, z - 0.9, 0, { scene: 'fireworks', label: 'Fireworks salesman', lines: ['Loud noises? Up here? Why?', 'No refunds.'] }); }
  { const [x, z] = scenes.spa.at; put('tub', x, z, 0, { scene: 'spa' }); for (let i = 0; i < 3; i++) { const a = i * 2.1 + 0.4; who(x + Math.sin(a) * 0.55, z + Math.cos(a) * 0.55, a + Math.PI, { pose: 'sit', up: 0.35, bare: true, scene: 'spa', label: 'Person in the hot tub', lines: ['Somebody get the lid.', 'I’m not getting out.', 'Is it me or is it bubbling?'] }); } put('towel', x + 2.2, z + 0.5, 0.3); }

  const scatter = (type, n, r, z0 = -26, z1 = 14, xr = 43) => { for (let i = 0, t = 0; i < n && t < n * 40; t++) { const x = rnd(-xr, xr), z = rnd(z0, z1); if (!free(x, z, r)) continue; taken.push([x, z, r]); put(type, x, z); i++; } };
  for (let i = 0; i < 8; i++) put(i % 3 === 0 ? 'star' : 'shell', Math.sin(i * 1.7) * 0.27, 10.45 - i * 0.47, i * 0.8);
  for (let i = 0; i < 26; i++) { const a = i * 2.4, d = 1.3 + i * 0.17; put(i % 3 ? 'shell' : 'star', Math.cos(a) * d, 11 + Math.sin(a) * d * 0.7); }
  for (const [k, x, z, r, y] of [['car', -28.5, -24.5, 2.4, 1.4], ['car', 13, -7, 2, 0.6], ['car', -35, 11, 2, -0.8], ['horse', 28.5, -25, 1.5, -0.3], ['phone', 11.5, -26, 1, 0], ['firepit', -39, 10, 2, 0], ['chest', -41.5, -12, 1, 0.8], ['bench', -5.5, -9.5, 1.2, 0.2], ['bench', 16, -4, 1.2, -0.4], ['cannon', -17, -11, 1.6, 0.9], ['cannon', 38, -8, 1.6, -0.9], ['cannon', -6, 13, 1.6, 2.4]]) { taken.push([x, z, r]); put(k, x, z, y, k === 'firepit' ? { lit: true } : undefined); }
  // ---- Things begging to be knocked over
  taken.push([-11, -25, 2.8], [13.5, 12, 4.4], [-9, 8, 2], [3, -9, 1.6], [-22, -10, 1.6]);
  [[-1.15, 0], [0, 0], [1.15, 0], [-0.575, 1.08], [0.575, 1.08], [0, 2.16]].forEach(([x, h]) => put('barrel', -11 + x, -25, 0, { stack: h }));
  for (let i = 0; i < 9; i++) put('board', 10 + i * 0.85, 12 + Math.sin(i * 0.35) * 0.9, Math.PI / 2 - Math.cos(i * 0.35) * 0.35);
  for (const [x, z] of [[-9, 8], [3, -9], [-22, -10]]) [[-0.62, 0], [0, 0], [0.62, 0], [-0.31, 1], [0.31, 1], [0, 2]].forEach(([dx, k]) => put('crate', x + dx, z, 0, { stack: k * 0.455, plain: true }));
  for (let i = 0; i < 9; i++) { const x = -24 + Math.sin(i * 0.8) * 2, z = 12 - i * 3.1; if (free(x, z, 0.4)) { taken.push([x, z, 0.5]); put('gate', x, z, 0); } } // the slalom
  for (let i = 0; i < 12; i++) put('banana', 0, 0, 0, { hidden: true }); for (let i = 0; i < 28; i++) put('cone', 0, 0, 0, { hidden: true }); for (let i = 0; i < 42; i++) put('ducky', 0, 0, 0, { hidden: true });
  scatter('boat', 5, 2, -8, 12); scatter('palm', 15, 1.3, -23, 12); scatter('cart', 3, 1.7, -9, 4);
  for (let i = 0, t = 0; i < 7 && t < 900; t++) { // sunbathers. It is minus nine
    const x = rnd(-41, 41), z = rnd(-15, 12); if (!free(x, z, 2.2)) continue; taken.push([x, z, 2.1]); i++; put('umbrella', x, z); put('towel', x - 1, z + 0.7, 0); who(x - 1, z + 0.7, 0, { st: 'lie', bare: true, label: 'Determined sunbather', lines: ['Nearly warm.', 'You’re in my sun.'] }); put(rng() < 0.5 ? 'chair' : 'mono', x + 1.1, z + 0.5, rnd(-0.4, 0.4)); put('cooler', x + 0.1, z - 0.8, rnd(-0.5, 0.5)); }
  const chat = ['Lovely snow.', 'Is it bigger than before?', 'I’m sure it’s fine.', 'Not my department.', 'Is that a red run?', 'Should someone say something?'];
  for (let i = 0, t = 0; i < 34 && t < 1400; t++) { const x = rnd(-42, 42), z = rnd(-24, 14); if (!free(x, z, 0.7) || Math.hypot(x, z - 11) < 5) continue; taken.push([x, z, 0.6]); who(x, z, rnd(0, 6.28), { lines: chat }); i++; }
  scatter('castle', 22, 0.9); scatter('board', 10, 0.6); scatter('gull', 8, 0.4); scatter('sled', 9, 0.8); scatter('dog', 4, 0.8, -14, 13); scatter('present', 10, 0.4);
  scatter('crab', 26, 0.4); scatter('bucket', 12, 0.3); scatter('cone', 18, 0.3); scatter('flop', 26, 0.3); scatter('shell', 84, 0.2); scatter('conch', 30, 0.2); for (const [k, n] of [['banana', 12], ['goggles', 14], ['croissant', 7], ['bun', 6], ['hat', 7], ['boots', 6], ['gnome', 9], ['boombox', 3], ['megaphone', 3], ['suitcase', 8], ['crate', 6], ['pail', 6], ['wet', 6], ['trash', 5], ['detector', 2], ['uke', 3], ['cat', 4], ['bust', 3], ['fish', 8]]) scatter(k, n, 0.5); scatter('star', 46, 0.2);
  put('tower', 0, -28.4, 0); for (const x of [-4.6, 4.6]) put('fence', x, -28.4, 0); for (let i = 0; i < 18; i++) put('plank', 0, -28, 0, { hidden: true, tower: true });
  who(0, -26.8, 0, { st: 'perch', up: 3.9, hat: 'whistle', label: 'The lift operator', guard: true, lines: ['No rolling!', 'Lift pass?', 'One at a time!'] });
  return { start: [0, 11], start_r: 0.3, half: 45, near: 27, sea: 29, wall: -30, gap: 7, far: -47, finish: -36, goal: 3.1, frozen: true, ice: iceAt, goalText: 'Flatten the ski lift',
    stages: [[0.42, 'Bigger than a penguin'], [0.6, 'People now stick'], [0.85, 'Taller than most adults'], [1.15, 'Walls are now optional'], [1.55, 'Bobsleighs are now a snack'], [2.0, 'Officially an avalanche'], [2.5, 'Visible from the next valley'], [3.1, 'The ski lift is ready for you'], [4, 'The village has concerns']], props: P, people, huts, scenes };
}
