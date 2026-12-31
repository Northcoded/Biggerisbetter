// Chains, fever and the next thing on the menu.
export const FEVER = 32, FEVER_TIME = 8; // pickups in a row to start it, seconds it lasts
export const feverAt = done => FEVER + Math.min(28, done * 8); // each one has to be earned a little harder
export const chainWindow = fever => (fever ? 1.6 : 1.15);
export const chainWorth = (combo, fever) => (1 + Math.min(0.3, combo * 0.01)) * (fever ? 2 : 1);
// Too big for you, but only just.
export const nearlyBig = (need, r) => need > r && need <= r * 1.2 + 0.03;
