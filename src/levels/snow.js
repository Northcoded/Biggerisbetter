// The run. A kilometre of mountain, stocked as you come down it: fist-sized things at the top, things the size of houses at the bottom.
export const START = 1000, WALL = -30, RINK = { x: 0, z: 560, rx: 16.5, rz: 19 };
const smooth = (z, a, b) => { const t = Math.max(0, Math.min(1, (z - a) / (b - a))); return t * t * (3 - 2 * t); };
// Steep, with long swells, a flat shelf for the rink, and every so often a lip worth leaving the ground for.
export const SLOPES = (() => { const out = [[-38, 0], [-20, 0.06], [0, 0.16]]; const lips = [90, 190, 300, 410, 500, 680, 780, 880]; for (let z = 20; z < START - 10; z += 10) { let s = 0.225 + 0.06 * Math.sin(z * 0.021) + 0.03 * Math.sin(z * 0.057); for (const l of lips) { if (z >= l && z < l + 10) s = -0.03; else if (z >= l - 30 && z < l) s = 0.42; else if (z >= l + 10 && z < l + 20) s = 0.16; } s *= 1 - smooth(z, RINK.z - 36, RINK.z - 24) * (1 - smooth(z, RINK.z + 14, RINK.z + 26)); out.push([z, s]); } out.push([START - 10, 0.26], [START - 2, 0.05], [START, 0.01]); return out; })();
// How big you ought to be by now.
export const expect = z => 0.3 * Math.exp(2.45 * Math.max(0, Math.min(1, (START - z) / (START - 20))) ** 1.05);
export const iceAt = (x, z) => 1 - Math.hypot((x - RINK.x) / RINK.rx, (z - RINK.z) / RINK.rz);

// What the cupboard holds. Everything is used again and again.
const POOL = { shell: 46, star: 22, conch: 26, goggles: 14, flop: 16, crab: 30, castle: 24, board: 14, sled: 12, gate: 26, ducky: 24, cannon: 5, boat: 7, car: 8, palm: 54, rock: 30, chalet: 7, yeti: 4, bench: 5, barrel: 10, fish: 7, goal: 2, sign: 8, crate: 10 };
export function snow() {
  const props = [], people = []; for (const type in POOL) for (let i = 0; i < POOL[type]; i++) props.push({ type, x: 0, z: 0, yaw: 0, hidden: true });
  const names = ['Skier, overconfident', 'Woman with the right of way', 'Man on his first red run', 'Off-duty instructor', 'Man called Keith', 'Skier, mostly sideways', 'Someone’s boss', 'Lanky cousin on skis'], lines = ['Coming through!', 'How do you stop?', 'On your left!', 'Is that… following us?', 'Pizza! PIZZA!', 'Not again.', 'I paid for lessons!'];
  for (let i = 0; i < 40; i++) people.push({ x: 0, z: 0, yaw: 0, st: 'hidden', pose: 'ski', label: names[i % names.length], lines }); for (let i = 0; i < 16; i++) people.push({ x: 0, z: 0, yaw: 0, st: 'hidden', label: i % 3 ? 'Person enjoying the view' : 'Woman with a hot chocolate', lines: ['Is it meant to be that big?', 'I’m sure it’s fine.', 'Should someone say something?', 'Lovely snow.'] });
  return { start: [0, START], start_r: 0.3, half: 44, run: 22, near: START + 9, sea: START + 40, wall: WALL, gap: 7, far: -47, goal: 3, cells: [512, 2048], long: true, frozen: true, rink: RINK, ice: iceAt, expect, goalText: '',
    stages: [[0.42, 'Bigger than a penguin'], [0.65, 'Skiers now stick'], [1, 'Taller than most adults'], [1.5, 'Snowmobiles are now a snack'], [2.1, 'Officially a hazard'], [2.9, 'Bigger than a chalet'], [5, 'Bigger than a hotel'], [9, 'Visible from space, probably'], [18, 'Bigger than a hill'], [45, 'Bigger than a mountain'], [105, 'Bigger than the biggest mountain']],
    props, people, huts: [], scenes: { race: { title: 'Slalom abandoned', need: 6 }, school: { title: 'Ski school dismissed', need: 4 }, rink: { title: 'Rink closed until further notice', need: 1 }, snowmen: { title: 'Snowman convention cancelled', need: 4 }, yeti: { title: 'Yeti disturbed' }, chalets: { title: 'Holiday lets let go', need: 2 }, village: { title: 'Village relocated' }, mountain: { title: 'Mountain woken' } } };
}

// ---- Stocking the run, one twelve-metre stretch at a time
const R = Math.random, rnd = (a, b) => a + R() * (b - a), pick = a => a[R() * a.length | 0];
const SECTIONS = ['open', 'trees', 'slalom', 'open', 'snowmen', 'rocks', 'school', 'trees', 'open', 'slalom', 'yeti', 'chalets', 'open', 'trees', 'snowmen', 'rocks', 'slalom', 'school', 'chalets', 'yeti'];
export function createStock(api) {
  const { ents, ball, L, respawn, retire } = api, pools = {}, riders = ents.filter(e => e.person && L.people[e.i].pose === 'ski'), walkers = ents.filter(e => e.person && L.people[e.i].pose !== 'ski'); for (const e of ents) if (!e.person && e.type) (pools[e.type] ||= []).push(e);
  let next = START - 4, first = true; const taken = [];
  const take = list => { const e = list?.find(o => o.st === 'hidden'); return e; };
  const clear = (x, z, r) => taken.every(t => Math.hypot(t[0] - x, t[1] - z) > t[2] + r);
  const put = (type, x, z, k = 1, yaw = rnd(0, 6.28), o = {}) => { const e = take(type === 'skier' ? riders : type === 'walker' ? walkers : pools[type]); if (!e) return; taken.push([x, z, 0.5 * k]); return respawn(e, x, z, yaw, { k, pop: !first, ...o }); };
  const room = (r, z0, xr = 21) => { for (let n = 0; n < 12; n++) { const x = rnd(-xr, xr), z = z0 - rnd(0, 12); if (clear(x, z, r)) return [x, z]; } };
  // Something to eat, about your size: smaller things for sure, and one or two you will have to grow into.
  function snack(z0, s) { const c = R(); let t, k = 1;
    if (s < 0.5) { t = pick(['shell', 'shell', 'shell', 'star', 'conch', 'conch', 'flop', 'goggles', 'shell', 'crab', 'ducky']); if (t === 'shell') k = rnd(0.8, 1.7); }
    else if (s < 0.85) { t = pick(['crab', 'crab', 'shell', 'ducky', 'conch', 'castle', 'board', 'sled', 'goggles', 'rock']); k = { shell: rnd(1.6, 3), conch: rnd(1.3, 2), castle: rnd(0.45, 0.8), rock: rnd(0.3, 0.6), ducky: rnd(0.9, 1.5) }[t] || 1; }
    else if (s < 1.5) { t = pick(['sled', 'board', 'castle', 'castle', 'barrel', 'crab', 'shell', 'ducky', 'bench', 'sign', 'rock', 'crate']); k = { shell: rnd(3, 5), castle: rnd(0.9, 1.5), rock: rnd(0.6, 1), crab: rnd(1, 2.2), ducky: rnd(1.3, 2.2) }[t] || 1; }
    else { t = pick(['castle', 'boat', 'car', 'rock', 'shell', 'crab', 'cannon', 'ducky', 'barrel', 'sled']); k = { shell: rnd(5, 9), castle: rnd(1.4, 2.6) * (s > 2.4 ? 1.4 : 1), rock: rnd(1, 2), crab: rnd(2.4, 4), ducky: rnd(2.4, 4), barrel: 1.5, sled: 1.4, car: s > 2.3 ? 1.5 : 1, boat: s > 2.3 ? 1.5 : 1 }[t] || 1; }
    const p = room(0.5 * k + 0.3, z0); if (p) put(t, ...p, k, t === 'castle' ? rnd(-0.6, 0.6) : undefined); return c; }
  function stretch(z0) {
    const i = Math.floor((START - z0) / 48), kind = z0 > START - 36 ? 'open' : SECTIONS[i % SECTIONS.length], s = Math.max(expect(z0), ball.r * 0.85), onRink = Math.abs(z0 - 6 - RINK.z) < RINK.rz + 9, big = Math.max(0.55, s);
    if (onRink) { if (Math.abs(z0 - 6 - RINK.z) < 6.1) { for (let n = 0; n < 12; n++) { const a = n / 12 * 6.28, d = 0.3 + (n % 3) * 0.24; put('walker', Math.cos(a) * RINK.rx * d, RINK.z + Math.sin(a) * RINK.rz * d, 1, rnd(0, 6), { scene: 'rink' }); } for (let n = 0; n < 9; n++) { const a = n * 2.4, d = 0.25 + n * 0.07; put('crab', Math.cos(a) * RINK.rx * d, RINK.z + Math.sin(a) * RINK.rz * d, rnd(0.9, 1.5)); } for (const q of [-1, 1]) put('goal', q * 12, RINK.z, 1.3, -q * Math.PI / 2); for (let n = 0; n < 4; n++) put('fish', 5 + n * 0.5, RINK.z + 9 + (n % 2), 1.2); } return; }
    const n = z0 > START - 60 ? 15 : s < 0.85 ? 10 : s < 1.5 ? 8 : 6; for (let q = 0; q < n; q++) snack(z0, s * rnd(0.72, 1.12));
    // Trees: along the sides always, across the middle when it says so, and bigger the further down you get
    for (let q = 0; q < (kind === 'trees' ? 5 : 2); q++) { const k = (kind === 'trees' ? rnd(0.3, 0.62) : rnd(0.45, 0.8)) * (0.5 + big * 0.62), x = kind === 'trees' && q < 3 ? rnd(-18, 18) : pick([-1, 1]) * rnd(15, 23), z = z0 - rnd(0, 12); if (clear(x, z, 1.3 * k) && z < START - 14) put('palm', x, z, k); }
    if (kind === 'slalom') for (const q of [0, 6]) { const z = z0 - q, x = Math.sin(z * 0.11) * 8, w = 1.5 + s * 1.6, k = Math.max(1, s * 0.9); for (const e of [-1, 1]) put('gate', x + e * w, z, k, 0, { scene: 'race' }); }
    if (kind === 'snowmen' && R() < 0.8) { const x = rnd(-12, 12), k = rnd(0.8, 1.2) * big * 1.1; for (let q = 0; q < 3; q++) put('castle', x + (q - 1) * 1.7 * k, z0 - 5 - Math.abs(q - 1) * k, k, 0, { scene: 'snowmen' }); }
    if (kind === 'rocks') for (let q = 0; q < 2; q++) { const k = rnd(0.7, 1.5) * big, p = room(k, z0, 18); if (p) put('rock', ...p, k); }
    if (kind === 'school' && i !== stretch.school) { stretch.school = i; const x = rnd(-9, 9); for (let q = 0; q < 6; q++) put('skier', x + Math.sin(q) * 0.4, z0 - 4 + q * 1.7, 1, Math.PI, { pose: 'ski', scene: 'school', pace: 2.2 + big * 0.9 }); }
    if (kind === 'yeti' && i !== stretch.yeti) { stretch.yeti = i; put('yeti', rnd(-8, 8), z0 - 8, Math.max(0.6, big * 0.75), 0, { scene: 'yeti' }); }
    if (kind === 'chalets' && s > 1.5 && R() < 0.7) put('chalet', rnd(-15, 15), z0 - 6, 0.5 + big * 0.14, rnd(-0.4, 0.4), { scene: 'chalets' });
    const skiers = z0 > START - 30 ? 2 : s < 0.5 ? 1 : 2; for (let q = 0; q < skiers; q++) put('skier', rnd(-14, 14), z0 - rnd(0, 12), 1, Math.PI, { pose: 'ski', pace: rnd(0.45, 0.8) }); if (R() < 0.35) put('walker', pick([-1, 1]) * rnd(8, 19), z0 - 5, 1, pick([1.2, -1.2]));
  }
  return { step(dt) {
    const ahead = Math.min(112, 62 + ball.r * 26), floor = Math.max(WALL + 8, ball.z - ahead); while (next > floor + 12) { if (taken.length > 160) taken.splice(0, 60); stretch(next); next -= 12; } first = false;
    const behind = ball.z + 9 + ball.r * 9; for (const e of ents) { if (e.st === 'hidden' || e.st === 'stuck') continue; if (e.z > behind && !/cling|towed/.test(e.st)) { retire(e); continue; }
      if (e.person && e.pose === 'ski' && e.st === 'idle') ride(e, dt); }
    const stuck = api.stuck, MAX = 110; while (stuck.length > MAX) { const e = stuck.find(o => !o.mount && !/loo/.test(o.type)) || stuck[0]; retire(e); } // the oldest are under the snow by now
  } };
  function ride(e, dt) { const d = Math.hypot(e.x - ball.x, e.z - ball.z), close = d < 5 + ball.r * 6 && ball.r > 0.45; e.panic = close && e.z < ball.z; const v = e.pace > 1 && e.scene ? e.pace : (e.pace || 0.6) * (7 + Math.max(ball.r, 0.4) * 5.5) * (e.panic ? 1.12 : 1), w = Math.sin(e.z * 0.16 + e.phase * 3); e.yaw = Math.PI - w * 0.7; e.wob = 0; e.x += -w * v * 0.45 * dt * (Math.abs(e.x) > 18 ? -Math.sign(e.x * -w) : 1); e.z -= v * dt; e.dirty = true;
    if (e.panic && !e.yelped) { e.yelped = true; if (R() < 0.25) api.say(e, pick(e.lines), 1.4); } if (d < 30 && R() < dt * 14) api.world.spray(e.x, 0.08, e.z + 0.4, (R() - 0.5) * 2, 0.8 + R(), 2 + R(), 0.035, 0xffffff); if (e.z < WALL + 4 || e.z < ball.z - 118) retire(e); }
}
