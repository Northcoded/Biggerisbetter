// Chains, fever and the next thing on the menu.
export const FEVER = 32, FEVER_TIME = 8; // pickups in a row to start it, seconds it lasts
export const feverAt = done => FEVER + Math.min(28, done * 8); // each one has to be earned a little harder
export const chainWindow = fever => (fever ? 1.6 : 1.15);
export const chainWorth = (combo, fever) => (1 + Math.min(0.3, combo * 0.01)) * (fever ? 2 : 1);
// What you eat takes a moment to go down: growth per second is capped, so a feast makes you swell steadily instead of skipping half the beach.
export const appetite = r => (r < 0.6 ? 0.42 : r < 1.5 ? 0.42 - (r - 0.6) / 0.9 * 0.26 : 0.16 - Math.min(1, (r - 1.5) / 1.6) * 0.045);
export function digest(belly, grown, r, dt) { const bite = Math.min(belly, grown * appetite(r) * dt); return [Math.min(belly - bite, grown * 0.8), bite]; }
// Too big for you, but only just.
export const nearlyBig = (need, r) => need > r && need <= r * 1.2 + 0.03;
