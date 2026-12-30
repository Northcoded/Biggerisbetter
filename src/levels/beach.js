// Level data only: what goes where. The engine in world.js knows nothing about beaches.
export function beach(rng) {
  const P = [], people = [], taken = [];
  const rnd = (a, b) => a + rng() * (b - a);
  const free = (x, z, r) => taken.every(t => Math.hypot(t[0] - x, t[1] - z) > t[2] + r);
  const put = (type, x, z, yaw = rnd(0, 6.28), extra) => P.push({ type, x, z, yaw, ...extra });
  const huts = [
    { x: -37, z: -20, w: 5, d: 4, rows: 9, color: 0xff9e80 }, { x: -20, z: -21, w: 7, d: 5, rows: 15, color: 0xffd180 },
    { x: 20, z: -21, w: 5, d: 4, rows: 9, color: 0x80d8d0 }, { x: 36, z: -20, w: 6, d: 5, rows: 13, color: 0xf48fb1 } ];
  huts.forEach(h => taken.push([h.x, h.z, 5]));
  taken.push([0, 11, 2.2], [0, -28, 8]);
  const scatter = (type, n, r, z0 = -26, z1 = 15, xr = 44) => {
    for (let i = 0, t = 0; i < n && t < n * 30; t++) {
      const x = rnd(-xr, xr), z = rnd(z0, z1);
      if (!free(x, z, r)) continue; taken.push([x, z, r]); put(type, x, z); i++;
    }
  };
  // Shells to eat right away.
  for (let i = 0; i < 26; i++) { const a = i * 2.4, d = 1.3 + i * 0.17; put(i % 3 ? 'shell' : 'star', Math.cos(a) * d, 11 + Math.sin(a) * d * 0.75); }
  for (const x of [-42, -30, -10, 10, 29, 43]) { const z = rnd(-16, -11); taken.push([x, z, 1]); put('palm', x, z); }
  for (const [x, z] of [[-27, 13], [16, 14], [38, 13], [-41, 5]]) { taken.push([x, z, 2]); put('boat', x, z); }
  for (const [x, z] of [[-11, -5], [12, -4], [33, -6]]) { taken.push([x, z, 1.5]); put('cart', x, z, 0); }
  // Camps: umbrella, towels, and sunbathers who have no idea.
  for (let i = 0, t = 0; i < 24 && t < 900; t++) {
    const x = rnd(-41, 41), z = rnd(-14, 10); if (!free(x, z, 2.5)) continue;
    taken.push([x, z, 2.3]); i++;
    put('umbrella', x, z); put('towel', x - 1, z + 0.7, 0); people.push({ x: x - 1, z: z + 0.7, lie: true, yaw: 0 });
    if (rng() < 0.6) put('chair', x + 1.1, z + 0.5, rnd(-0.4, 0.4)); else { put('towel', x + 1, z + 0.7, 0); people.push({ x: x + 1, z: z + 0.7, lie: true, yaw: 0 }); }
    put('cooler', x + 0.1, z - 0.8, rnd(-0.5, 0.5));
  }
  for (let i = 0, t = 0; i < 26 && t < 900; t++) { const x = rnd(-42, 42), z = rnd(-24, 14); if (!free(x, z, 0.8) || Math.hypot(x, z - 11) < 5) continue; taken.push([x, z, 0.6]); people.push({ x, z, yaw: rnd(0, 6.28) }); i++; }
  scatter('castle', 18, 0.8); scatter('board', 16, 0.6); scatter('gull', 20, 0.4); scatter('chair', 10, 0.7);
  scatter('crab', 22, 0.4); scatter('bucket', 34, 0.3); scatter('cone', 26, 0.3); scatter('flop', 34, 0.3);
  scatter('shell', 90, 0.2); scatter('star', 45, 0.2);
  put('tower', 0, -28.4, 0); for (const x of [-4.6, 4.6]) put('fence', x, -28.4, 0);
  return { start: [0, 11], start_r: 0.3, half: 45, near: 19, sea: 16, wall: -30, gap: 7, far: -47, finish: -36, goal: 2.8,
    goalText: 'Flatten the lifeguard tower', props: P, people, huts };
}
