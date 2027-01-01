// Level data only: what goes where. The engine knows nothing about beaches.
export function beach(rng) {
  const P = [], people = [], taken = [];
  const rnd = (a, b) => a + rng() * (b - a);
  const free = (x, z, r) => taken.every(t => Math.hypot(t[0] - x, t[1] - z) > t[2] + r);
  const put = (type, x, z, yaw = rnd(0, 6.28), extra) => P.push({ type, x, z, yaw, ...extra });
  const who = (x, z, yaw, extra) => people.push({ x, z, yaw, ...extra });
  const huts = [
    { x: -37, z: -20, w: 5, d: 4, rows: 9, color: 0xff9e80 }, { x: -20, z: -21, w: 7, d: 5, rows: 15, color: 0xffd180 },
    { x: 20, z: -21, w: 5, d: 4, rows: 9, color: 0x80d8d0 }, { x: 36, z: -20, w: 6, d: 5, rows: 13, color: 0xf48fb1 } ];
  huts.forEach((h, i) => { taken.push([h.x, h.z, 5]); for (let k = 0; k < 7; k++) put('shard', h.x, h.z, 0, { hidden: true, hutIndex: i }); });
  taken.push([0, 11, 2.2], [0, -28, 8], [0, 6, 4.2], [0, 1.5, 2.6]); // the stretch in front of the title screen stays clear

  // ---- Inside the huts, minding their own business
  put('bed', -37, -20, 0, { hutIndex: 0 }); who(-37, -20.2, Math.PI, { st: 'lie', up: 0.55, hut: 0, label: 'Man having a lie-in' }); put('fridge', -35.6, -20.6, 0, { hutIndex: 0 });
  put('tub', -20.5, -20.8, 0, { hutIndex: 1 }); who(-20.5, -21, 0, { pose: 'sit', up: 0.25, hut: 1, hat: 'bob', label: 'Man in the bath', scene: 'bath', lines: ['Occupied!', 'Do you mind?'] }); put('sofa', -18.2, -22, 0, { hutIndex: 1 }); put('tv', -18.2, -19.9, Math.PI, { hutIndex: 1 }); who(-18.2, -21.8, 0, { pose: 'sit', up: 0.1, hut: 1, label: 'Man watching the news' });
  put('sofa', 20, -21.4, 0, { hutIndex: 2 }); who(20, -21.2, 0, { pose: 'sit', up: 0.1, hut: 2 }); put('fridge', 21.4, -20.4, -0.5, { hutIndex: 2 });
  put('bed', 35.4, -20.2, 0, { hutIndex: 3 }); who(35.4, -20.4, Math.PI, { st: 'lie', up: 0.55, hut: 3, label: 'Night-shift worker' }); put('tub', 37.4, -20.4, 0, { hutIndex: 3 });

  // ---- Scenes. Wreck one and it goes down as a complaint.
  const scenes = {
    volley: { title: 'Volleyball abandoned', at: [24, 3, 5.5] }, wedding: { title: 'Wedding relocated', at: [-30, -5, 5.5], need: 2 },
    yoga: { title: 'Inner peace disturbed', at: [-14, 3, 4], need: 2 }, clinic: { title: 'Waiting list cleared', at: [10, -13, 5], need: 3 },
    loo: { title: 'Occupied toilet removed', at: [-8, -17, 4.2] }, bbq: { title: 'Barbecue got out of hand', at: [36, 5, 4] },
    buried: { title: 'Buried man unburied', at: [7, 4.5, 2.2] }, shark: { title: 'Shark was only Gary', at: [12, 23, 1] },
    laundry: { title: 'Laundry day cancelled', at: [-28, 6, 4.2], need: 3 }, fireworks: { title: 'Fireworks brought forward', at: [29, -12, 2.6] },
    bath: { title: 'Bath time interrupted' },
  };
  for (const k in scenes) if (scenes[k].at) taken.push(scenes[k].at);
  { const [x, z] = scenes.volley.at, s = { scene: 'volley', pose: 'volley' }; put('net', x, z, Math.PI / 2, { scene: 'volley' }); put('volley', x, z, 0, { rally: true });
    who(x - 2.6, z - 1.2, 1.57, { ...s, label: 'Volleyball captain' }); who(x - 3, z + 1.2, 1.57, s); who(x + 2.6, z - 1.1, -1.57, s); who(x + 3, z + 1.3, -1.57, { ...s, lines: ['Is that ball in?', 'Which ball?'] }); }
  { const [x, z] = scenes.wedding.at, s = { scene: 'wedding' }, L = ['She looked so happy.', 'Speak now, or…', 'I only came for the cake.', 'Is that the plus-one?', 'It’s a lovely round gift.'];
    put('arch', x, z - 2.4, 0, s); put('cake', x + 3.4, z - 1.8, 0, s); who(x - 0.5, z - 2, 0.9, { ...s, hat: 'veil', suit: 0xffffff, label: 'The bride', w: 1, lines: ['I do… not like that ball.'] }); who(x + 0.5, z - 2, -0.9, { ...s, hat: 'top', suit: 0x2c2430, label: 'The groom', lines: ['Should we run?'] });
    who(x, z - 3.1, 0, { ...s, hat: 'registrar', suit: 0x2c2430, label: 'The registrar', lines: ['Any objections? …Ball?'] });
    for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) { const cx = x + [-2.3, -1.2, 1.2, 2.3][c], cz = z + 0.4 + r * 1.5; put('mono', cx, cz, Math.PI, s); if (c !== 3 || r) who(cx, cz, Math.PI, { ...s, pose: 'sit', label: ['Mother of the bride', 'Uninvited uncle', 'Second cousin', 'Best man', 'The ex'][(r * 4 + c) % 5], lines: L }); } }
  { const [x, z] = scenes.yoga.at; who(x, z - 2.6, 0, { scene: 'yoga', pose: 'yoga', hat: 'bun', label: 'Yoga instructor', w: 0.85, h: 1.15, lines: ['Become the ball.', 'Breathe in… and roll.', 'Ignore the screaming.'] }); put('mat', x, z - 2.6, 0);
    for (let i = 0; i < 6; i++) { const cx = x - 2 + (i % 3) * 2, cz = z - 0.3 + (i / 3 | 0) * 2; put('mat', cx, cz, 0); who(cx, cz, Math.PI, { scene: 'yoga', pose: 'yoga', label: 'Very relaxed person' }); } }
  { const [x, z] = scenes.clinic.at, s = { scene: 'clinic', pose: 'wait' }; put('tent', x, z - 1.6, 0, s); put('desk', x, z - 0.6, 0, s); put('chalk', x - 2.6, z + 1.2, 0.35, s); put('wheelchair', x + 2.3, z + 1.5, -0.6, s); put('medbox', x + 1.2, z - 2, 0.4, s); who(x, z - 1.7, 0, { ...s, hat: 'doctor', suit: 0xffffff, label: 'A doctor of some kind', lines: ['Next!', 'Have you tried being less round?', 'It’s only a flesh ball.', 'Take two of these and roll away.'] });
    [['bucket', 'Patient with bucket head', ['mmff mm mfff', 'mmf?']], ['crab', 'Patient with crab nose', ['It’s been there since Tuesday.', 'Don’t make it angry.']], ['short', 'Patient with total sunburn', ['Does this look red?', 'It only hurts when I exist.']], ['cap', 'Patient who is fine', ['I just like the queue.', 'I’ve been here since March.']], ['bun', 'Patient with deckchair finger', ['It snapped shut.', 'I can still point.']]]
      .forEach(([hat, label, lines], i) => who(x + 0.2 + Math.sin(i) * 0.25, z + 0.8 + i * 1.05, Math.PI, { ...s, hat, label, lines, skin: i === 2 ? 0xff3b26 : undefined, w: i === 3 ? 1.5 : undefined })); }
  { const [x, z] = scenes.loo.at, s = { scene: 'loo', pose: 'wait', lines: ['He’s been in there an hour.', 'I can hear him reading.', 'Is it one in, one out?', 'I should have gone in the sea.'] }; put('loo', x, z - 2, 0, { scene: 'loo' }); who(x, z - 2, 0, { st: 'hidden', pose: 'sit', inLoo: true, label: 'Man mid-newspaper', hat: 'tache', lines: ['I was READING!'] }); for (let i = 0; i < 4; i++) who(x + 0.2, z - 0.4 + i * 1.05, Math.PI, { ...s, label: 'Person who really needs to go' }); }
  { const [x, z] = scenes.bbq.at, s = { scene: 'bbq', lines: ['Is it meant to do that?', 'I like mine well done.', 'Who brought the ball?'] }; put('bbq', x, z, 0, { scene: 'bbq', lit: true }); who(x, z - 0.95, 0, { ...s, pose: 'cook', label: 'Self-appointed chef', w: 1.5, lines: ['I know what I’m doing.', 'It’s supposed to be black.'] }); who(x - 1.7, z + 0.6, 1.9, s); who(x + 1.7, z + 0.5, -1.9, s); put('picnic', x - 3.4, z - 1.6, 0.5); put('boombox', x + 1.2, z - 1.6, -0.3); put('bun', x + 0.8, z + 0.9); put('cooler', x + 2.3, z - 0.9); put('umbrella', x + 3, z + 1.6); put('towel', x - 2.8, z + 1.5, 0.4); }
  { const [x, z] = scenes.buried.at; who(x, z, 0, { st: 'buried', scene: 'buried', label: 'Buried man', hat: 'sun', lines: ['Lads? Lads.', 'This was funny an hour ago.', 'I can’t feel my anything.', 'Is it rolling this way?'] }); who(x - 1, z - 0.4, 1.2, { pose: 'dig', label: 'So-called friend', lines: ['He said deeper.'] }); put('bucket', x + 0.7, z + 0.2); put('bucket', x - 0.5, z + 0.8); }
  { const [x, z] = scenes.laundry.at; for (const r of [-1, 1]) put('line', x, z + r * 1.3, 0, { scene: 'laundry', hangs: 4 }); who(x + 3.2, z, -1.4, { scene: 'laundry', label: 'Man with one sock', lines: ['Lovely drying weather.', 'Those are my good towels.'] }); }
  { const [x, z] = scenes.fireworks.at; put('stall', x, z, 0, { scene: 'fireworks' }); who(x, z - 0.9, 0, { scene: 'fireworks', hat: 'cap', label: 'Fireworks salesman', lines: ['Perfectly safe, these.', 'No refunds.', 'Do keep that ball away.'] }); }

  // ---- The sea
  who(12, 23, 0, { st: 'swim', scene: 'shark', hat: 'snorkel', label: 'Gary', skin: 0x7f93a5, gary: true, lines: ['Dun dun. Dun dun.', 'It’s me, Gary.'] }); put('fin', 12, 22.4, 0, { scene: 'shark' });
  for (let i = 0; i < 9; i++) { const x = -38 + i * 9 + rnd(-2, 2), z = rnd(20.5, 25); if (Math.abs(x - 12) < 4) continue; who(x, z, rnd(0, 6), { st: 'swim', label: 'Swimmer', lines: ['Come in, it’s freezing!', 'Something touched my leg.', 'Is that a buoy?'] }); }
  for (const [t, x, z] of [['duck', -14, 21.5], ['duck', 27, 23], ['pedalo', -30, 23], ['pedalo', 3, 25], ['ring', -6, 20], ['ring', 20, 20.5], ['ring', -22, 24], ['ring', 34, 21], ['ring', 8, 20], ['buoy', -36, 25], ['buoy', 17, 25.5]]) put(t, x, z);

  const scatter = (type, n, r, z0 = -26, z1 = 14, xr = 43) => { for (let i = 0, t = 0; i < n && t < n * 40; t++) { const x = rnd(-xr, xr), z = rnd(z0, z1); if (!free(x, z, r)) continue; taken.push([x, z, r]); put(type, x, z); i++; } };
  // A short, visible starter trail rewards the first forward movement; explicit yaw keeps the rest of the seeded layout unchanged.
  for (let i=0;i<8;i++) put(i%3===0?'star':'shell',Math.sin(i*1.7)*0.27,10.45-i*0.47,i*0.8);
  for (let i = 0; i < 26; i++) { const a = i * 2.4, d = 1.3 + i * 0.17; put(i % 3 ? 'shell' : 'star', Math.cos(a) * d, 11 + Math.sin(a) * d * 0.7); }
  for (const [k, x, z, r, y] of [['car', -28.5, -24.5, 3, 1.4], ['horse', 28.5, -25, 1.5, -0.3], ['phone', 11.5, -26, 1, 0], ['firepit', -39, 9, 2, 0], ['chest', -41.5, -12, 1, 0.8], ['bench', -5.5, -9.5, 1.2, 0.2], ['bench', 17, -3, 1.2, -0.4]]) { taken.push([x, z, r]); put(k, x, z, y, k === 'firepit' ? { lit: true } : undefined); }
  // ---- Things begging to be knocked over
  taken.push([-11, -25, 2.8], [14.5, 9.5, 4.2], [-9, 8, 2], [3, -9, 1.6], [-22, -10, 1.6]);
  [[-1.15, 0], [0, 0], [1.15, 0], [-0.575, 1.08], [0.575, 1.08], [0, 2.16]].forEach(([x, h]) => put('barrel', -11 + x, -25, 0, { stack: h }));
  for (let i = 0; i < 9; i++) put('board', 11 + i * 0.85, 9.5 + Math.sin(i * 0.35) * 0.9, Math.PI / 2 - Math.cos(i * 0.35) * 0.35);
  for (const [x, z] of [[-9, 8], [3, -9], [-22, -10]]) [[-0.62, 0], [0, 0], [0.62, 0], [-0.31, 1], [0.31, 1], [0, 2]].forEach(([dx, k]) => put('crate', x + dx, z, 0, { stack: k * 0.455, plain: true }));
  for (let i = 0; i < 12; i++) put('banana', 0, 0, 0, { hidden: true }); // up in the palms
  for (let i = 0; i < 28; i++) put('cone', 0, 0, 0, { hidden: true }); // in the carts
  for (let i = 0; i < 42; i++) put('ducky', 0, 0, 0, { hidden: true });
  scatter('boat', 4, 2, 4); scatter('palm', 7, 1.2, -17, -8); scatter('cart', 3, 1.7, -9, 4);
  for (let i = 0, t = 0; i < 17 && t < 1400; t++) { // camps
    const x = rnd(-41, 41), z = rnd(-15, 12); if (!free(x, z, 2.2)) continue; taken.push([x, z, 2.1]); i++;
    put('umbrella', x, z); put('towel', x - 1, z + 0.7, 0); who(x - 1, z + 0.7, 0, { st: 'lie' });
    if (rng() < 0.55) put(rng() < 0.5 ? 'chair' : 'mono', x + 1.1, z + 0.5, rnd(-0.4, 0.4)); else { put('towel', x + 1, z + 0.7, 0); who(x + 1, z + 0.7, 0, { st: 'lie' }); }
    put('cooler', x + 0.1, z - 0.8, rnd(-0.5, 0.5));
  }
  const chat = ['Lovely day for it.', 'Is it bigger than before?', 'I’m sure it’s fine.', 'Not my department.', 'Should someone say something?'];
  for (let i = 0, t = 0; i < 20 && t < 900; t++) { const x = rnd(-42, 42), z = rnd(-24, 14); if (!free(x, z, 0.7) || Math.hypot(x, z - 11) < 5) continue; taken.push([x, z, 0.6]); who(x, z, rnd(0, 6.28), { lines: chat }); i++; }
  scatter('castle', 16, 0.8); scatter('board', 12, 0.6); scatter('gull', 18, 0.4); scatter('chair', 6, 0.7); scatter('dog', 5, 0.8, -14, 13);
  scatter('crab', 20, 0.4); scatter('bucket', 18, 0.3); scatter('cone', 16, 0.3); scatter('flop', 22, 0.3); scatter('shell', 70, 0.2); scatter('conch', 26, 0.2); for (const [k, n] of [['banana', 9], ['croissant', 7], ['bun', 6], ['footy', 5], ['hat', 7], ['boots', 5], ['gnome', 9], ['boombox', 3], ['megaphone', 3], ['suitcase', 6], ['crate', 7], ['pail', 6], ['jacket', 6], ['wet', 6], ['trash', 7], ['detector', 3], ['uke', 4], ['cat', 4], ['bust', 3]]) scatter(k, n, 0.5); scatter('star', 42, 0.2);
  put('tower', 0, -28.4, 0); for (const x of [-4.6, 4.6]) put('fence', x, -28.4, 0); for (let i = 0; i < 18; i++) put('plank', 0, -28, 0, { hidden: true, tower: true });
  for (let i = 0; i < 12; i++) who(rnd(-26, 26), rnd(-20, 9), rnd(0, 6), {}); // people with nothing better to do than watch
  who(0, -26.8, 0, { st: 'perch', up: 3.5, hat: 'whistle', suit: 0xff4438, label: 'The lifeguard', guard: true, lines: ['No rolling!', 'No running!', 'No… whatever that is!'] });
  return { start: [0, 11], start_r: 0.3, half: 45, near: 27, sea: 16, wall: -30, gap: 7, far: -47, finish: -36, goal: 3.1, goalText: 'Flatten the lifeguard tower',
    stages: [[0.42, 'Bigger than a crab'], [0.6, 'People now stick'], [0.85, 'Taller than most adults'], [1.15, 'Walls are now optional'], [1.55, 'Boats are now a snack'], [2.0, 'Somebody’s car looks nervous'], [2.5, 'A matter for the council'], [3.1, 'The tower is ready for you'], [4, 'The town has concerns']], props: P, people, huts, scenes };
}
