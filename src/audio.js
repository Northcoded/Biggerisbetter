// Everything is synthesised, so there are no sound files to load.
let ctx, master, noise, muted = false, lastVoice = 0, lastPop = 0, lastCrunch = 0;

export function startAudio() {
  if (ctx) { ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ctx = new AC(); master = ctx.createGain(); master.gain.value = muted ? 0 : 0.8;
  master.connect(ctx.destination);
  noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  // Surf
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), l = ctx.createOscillator(), lg = ctx.createGain();
  s.buffer = noise; s.loop = true; f.type = 'lowpass'; f.frequency.value = 500; g.gain.value = 0.035;
  l.frequency.value = 0.12; lg.gain.value = 0.022; l.connect(lg).connect(g.gain);
  s.connect(f).connect(g).connect(master); s.start(); l.start();
}
export function setMuted(m) { muted = m; if (master) master.gain.setTargetAtTime(m ? 0 : 0.8, ctx.currentTime, 0.03); }

function env(peak, t, dur) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.03);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur); return g;
}
export function pop(r) {
  if (!ctx || ctx.currentTime - lastPop < 0.035) return;
  const t = lastPop = ctx.currentTime, o = ctx.createOscillator(), g = env(0.09, t, 0.14), f = 720 / Math.sqrt(1 + r * 2) * (0.9 + Math.random() * 0.25);
  o.frequency.setValueAtTime(f * 0.7, t); o.frequency.exponentialRampToValueAtTime(f * 1.6, t + 0.09);
  o.connect(g).connect(master); o.start(t); o.stop(t + 0.16);
}
export function crunch(v = 1) {
  if (!ctx || ctx.currentTime - lastCrunch < 0.06) return;
  const t = lastCrunch = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = env(0.13 * v, t, 0.22);
  s.buffer = noise; f.type = 'bandpass'; f.frequency.value = 260 + Math.random() * 700; f.Q.value = 0.8;
  s.connect(f).connect(g).connect(master); s.start(t, Math.random()); s.stop(t + 0.25);
}
export function thud(v = 1) {
  if (!ctx) return;
  const t = ctx.currentTime, o = ctx.createOscillator(), g = env(0.35 * v, t, 0.3);
  o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.22);
  o.connect(g).connect(master); o.start(t); o.stop(t + 0.32);
}
const VOWELS = [[800, 1200], [500, 900], [350, 2000], [450, 1000]];
// clarity 0 = face-down in the sand (hummed through a pillow), 1 = out in the open.
export function voice(pitch, clarity, long) {
  if (!ctx || ctx.currentTime - lastVoice < 0.13) return;
  const t = lastVoice = ctx.currentTime, dur = long ? 0.55 + Math.random() * 0.3 : 0.22;
  const o = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = env(0.10 + clarity * 0.05, t, dur);
  const wob = ctx.createOscillator(), wg = ctx.createGain();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(pitch, t); o.frequency.linearRampToValueAtTime(pitch * 1.45, t + dur * 0.3);
  o.frequency.linearRampToValueAtTime(pitch * 0.8, t + dur);
  wob.frequency.value = 9; wg.gain.value = pitch * 0.05; wob.connect(wg).connect(o.frequency);
  lp.type = 'lowpass'; lp.frequency.value = 260 + clarity * clarity * 2600;
  const v = VOWELS[Math.random() * VOWELS.length | 0];
  for (const fq of v) { const b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = fq * (0.55 + clarity * 0.45); b.Q.value = 5; o.connect(b).connect(lp); }
  lp.connect(g).connect(master);
  o.start(t); wob.start(t); o.stop(t + dur + 0.05); wob.stop(t + dur + 0.05);
}
export function fanfare() {
  if (!ctx) return;
  [392, 494, 587, 784, 988].forEach((f, i) => {
    const t = ctx.currentTime + i * 0.11, o = ctx.createOscillator(), g = env(0.12, t, 0.5);
    o.type = 'triangle'; o.frequency.value = f; o.connect(g).connect(master); o.start(t); o.stop(t + 0.55);
  });
}
