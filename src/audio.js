// Voices are recorded clips in src/sounds (see README there); everything else is synthesised.
// Clips are recorded clean. The muffling happens live, depending on where on the ball the person is.
const files = import.meta.glob('./sounds/*.mp3', { eager: true, query: '?inline', import: 'default' });
const clips = {}; // "m-yelp" -> [AudioBuffer]
function loadClips() {
  for (const [path, uri] of Object.entries(files)) {
    const key = path.split('/').pop().replace(/-?\d*\.mp3$/, ''), raw = atob(uri.slice(uri.indexOf(',') + 1)), bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    ctx.decodeAudioData(bytes.buffer, b => (clips[key] ||= []).push(b), () => {});
  }
}
let ctx, master, noise, muted = false, lastVoice = 0, lastPop = 0, lastCrunch = 0;

export function startAudio() {
  if (ctx) { ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ctx = new AC(); master = ctx.createGain(); master.gain.value = muted ? 0 : 0.8;
  const squeeze = ctx.createDynamicsCompressor(); master.connect(squeeze).connect(ctx.destination);
  noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  loadClips();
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
// A pluck that climbs a scale as the streak builds, with a wet little snap on the front and some weight under big things.
const SCALE = [0, 2, 4, 7, 9];
export function pop(r, streak = 0, weight = 0) {
  if (!ctx || ctx.currentTime - lastPop < 0.04) return;
  const t = lastPop = ctx.currentTime, n = Math.min(19, streak), f = 300 / Math.pow(1 + r, 0.35) * Math.pow(2, (SCALE[n % 5] + 12 * Math.floor(n / 5)) / 12);
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(f * 0.6, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.035); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.17, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2); o.connect(g).connect(master); o.start(t); o.stop(t + 0.22);
  const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), k = ctx.createGain(); s.buffer = noise; b.type = 'bandpass'; b.frequency.value = 1900; b.Q.value = 1.2; k.gain.setValueAtTime(0.12, t); k.gain.exponentialRampToValueAtTime(0.0001, t + 0.045); s.connect(b).connect(k).connect(master); s.start(t, Math.random()); s.stop(t + 0.05);
  if (weight > 0.02) tone('sine', 150, 48, 0.2, Math.min(0.32, 0.1 + weight * 2.5));
}
// Growth spurt: a rubbery inflate, then a chord that sits higher each time.
export function spurt(i) {
  hiss('bandpass', 260, 2600, 0.4, 0.2); tone('sine', 70, 230, 0.32, 0.3); tone('sine', 120, 36, 0.5, 0.42, 0.26);
  const root = 196 * Math.pow(2, i / 12); [1, 1.25, 1.5, 2].forEach((k, j) => tone('triangle', root * k, root * k, 0.75, 0.085, 0.24 + j * 0.035));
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
let talking = 0;
const VOWELS = [[800, 1200], [500, 900], [350, 2000], [450, 1000]];
// clarity 0 = face-down in the sand (hummed through a pillow), 1 = out in the open.
export function voice(pitch, clarity, long) {
  if (!ctx || ctx.currentTime - lastVoice < 0.13 || talking >= 3) return;
  const who = pitch > 330 ? 'f' : 'm', wheee = long && clarity > 0.75 && Math.random() < 0.2;
  const set = (wheee && clips.wheee) || clips[`${who}-${long ? 'scream' : 'yelp'}`];
  if (set) {
    const t = lastVoice = ctx.currentTime, s = ctx.createBufferSource(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = set[Math.random() * set.length | 0];
    // Each person keeps their own pitch, so a handful of clips sounds like a crowd.
    s.playbackRate.value = Math.min(1.35, Math.max(0.78, pitch / (who === 'f' ? 340 : 210))) * (0.95 + Math.random() * 0.1);
    lp.type = 'lowpass'; lp.Q.value = 1.5; lp.frequency.value = 300 * Math.pow(30, clarity);
    g.gain.value = 0.42 - clarity * 0.2;
    let stopAt = 0;
    if (long) { // start somewhere different and cut it short, so one clip never sounds the same twice
      const len = 0.8 + Math.random() * 0.9; g.gain.setValueAtTime(g.gain.value, t + len); g.gain.linearRampToValueAtTime(0, t + len + 0.2);
      stopAt = t + len + 0.22;
    }
    s.connect(lp).connect(g).connect(master); talking++; s.onended = () => talking--; s.start(t, long ? Math.random() * Math.max(0, s.buffer.duration - 2.4) : 0); if (stopAt) s.stop(stopAt); return;
  }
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
function tone(type, f0, f1, dur, vol, at = 0, filter) {
  if (!ctx) return; const t = ctx.currentTime + at, o = ctx.createOscillator(), g = env(vol, t, dur); o.type = type;
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  if (filter) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filter; o.connect(f).connect(g); } else o.connect(g);
  g.connect(master); o.start(t); o.stop(t + dur + 0.05);
}
function hiss(type, f0, f1, dur, vol, at = 0) {
  if (!ctx) return; const t = ctx.currentTime + at, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = env(vol, t, dur); s.buffer = noise; s.loop = true; f.type = type;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); s.connect(f).connect(g).connect(master); s.start(t, Math.random()); s.stop(t + dur + 0.05);
}
export const creak = () => { for (let i = 0; i < 9; i++) tone('sawtooth', 90 + i * 14 + Math.random() * 40, 60 + Math.random() * 60, 0.12, 0.09, i * 0.17, 900); };
export const whistle = () => { for (let i = 0; i < 6; i++) tone('sine', 2700 + (i % 2) * 220, 2650 + (i % 2) * 220, 0.13, 0.05, i * 0.1); };
export const crack = (k = 1) => { hiss("highpass", 5200, 900, 0.07, 0.22 * k); tone("sine", 1900 + Math.random() * 900, 240, 0.16, 0.16 * k); tone("triangle", 620, 90, 0.22, 0.2 * k, 0.02); if (Math.random() < 0.5) tone("sine", 2600, 700, 0.5, 0.05 * k, 0.08); };
export const trickle = () => { hiss('bandpass', 2300, 1700, 2.6, 0.07); hiss('highpass', 4200, 3600, 2.6, 0.025); };
export const splash = v => hiss('lowpass', 2600, 300, 0.7, 0.16 * v);
export const steam = () => hiss('highpass', 3000, 1500, 1.4, 0.14);
export const whoosh = () => hiss('bandpass', 300, 1400, 0.5, 0.12);
export const rocket = () => { hiss('bandpass', 700, 3200, 0.45, 0.06); tone('sine', 160, 40, 0.4, 0.3, 0.45); hiss('highpass', 2500, 5000, 0.7, 0.07, 0.5); };
export const crash = () => { hiss('lowpass', 1800, 120, 1.6, 0.4); tone('sine', 90, 28, 0.9, 0.5); };
// Rewards
const notes = (list, gap, vol, type = 'triangle', at = 0) => list.forEach((f, i) => tone(type, f, f, 0.32, vol, at + i * gap));
export const power = () => { hiss('bandpass', 500, 4200, 0.35, 0.12); notes([392, 523, 659, 784, 1047, 1319], 0.055, 0.11); tone('sine', 90, 180, 0.4, 0.25); };
export const fever = () => { hiss('highpass', 1200, 6000, 0.6, 0.08); notes([523, 659, 784, 1047, 784, 1047, 1319, 1568], 0.06, 0.12, 'square'); tone('sine', 60, 160, 0.5, 0.35); };
export const cool = () => notes([784, 587, 440, 330], 0.08, 0.07);
export const ding = () => { tone('sine', 1568, 1568, 0.5, 0.09); tone('sine', 2349, 2349, 0.7, 0.06, 0.07); };
export const squelch = () => { tone('sine', 520, 130, 0.13, 0.2); hiss('bandpass', 900, 300, 0.12, 0.16, 0.03); };
export function burp(n = 1) {
  if (!ctx) return; const t = ctx.currentTime, dur = 0.45 + n * 0.12, o = ctx.createOscillator(), w = ctx.createOscillator(), wg = ctx.createGain(), f = ctx.createBiquadFilter(), g = env(0.5, t, dur);
  o.type = 'sawtooth'; o.frequency.setValueAtTime(120, t); o.frequency.linearRampToValueAtTime(78 - n * 6, t + dur); w.type = 'square'; w.frequency.value = 27; wg.gain.value = 24; w.connect(wg).connect(o.frequency);
  f.type = 'lowpass'; f.Q.value = 6; f.frequency.setValueAtTime(260, t); f.frequency.linearRampToValueAtTime(780, t + dur * 0.35); f.frequency.linearRampToValueAtTime(240, t + dur);
  o.connect(f).connect(g).connect(master); o.start(t); w.start(t); o.stop(t + dur + 0.05); w.stop(t + dur + 0.05); tone('sine', 70, 38, 0.4, 0.35);
}
// Daft noises
function wob(type, f0, f1, dur, vol, rate, depth, cut, at = 0) { if (!ctx) return; const t = ctx.currentTime + at, o = ctx.createOscillator(), w = ctx.createOscillator(), wg = ctx.createGain(), f = ctx.createBiquadFilter(), g = env(vol, t, dur); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); w.frequency.value = rate; wg.gain.value = depth; w.connect(wg).connect(o.frequency); f.type = 'lowpass'; f.frequency.value = cut; f.Q.value = 3; o.connect(f).connect(g).connect(master); o.start(t); w.start(t); o.stop(t + dur + 0.05); w.stop(t + dur + 0.05); }
export const fart = () => { const p = 80 + Math.random() * 50, d = 0.5 + Math.random() * 0.5; wob('sawtooth', p * 1.5, p * 0.8, d, 0.5, 31, p * 0.5, 620); wob('square', p * 1.1, p * 1.7, d * 0.4, 0.22, 44, p * 0.4, 900, d * 0.8); };
export const boing = (k = 1) => { wob('triangle', 170 * k, 420 * k, 0.55, 0.3, 17, 70 * k, 3000); tone('sine', 300 * k, 620 * k, 0.18, 0.16); };
export const squeak = (k = 1) => { tone('triangle', 900 * k, 1900 * k, 0.09, 0.16); tone('triangle', 1800 * k, 850 * k, 0.15, 0.14, 0.09); };
export const quack = () => { for (let i = 0; i < 4; i++) wob('sawtooth', 520 + i * 40, 330, 0.13, 0.2, 60, 40, 1500, i * 0.17); };
export const squawk = () => { for (let i = 0; i < 3; i++) wob('sawtooth', 1150 - i * 90, 640, 0.24, 0.13, 48, 120, 3200, i * 0.3); };
export const splat = () => { hiss('lowpass', 2400, 180, 0.28, 0.4); wob('sine', 260, 60, 0.22, 0.4, 24, 30, 800); };
export const whistleDown = () => tone('sine', 1700, 420, 0.75, 0.09);
export const whale = () => { wob('sine', 130, 330, 1.1, 0.4, 5, 16, 900); wob('sine', 330, 95, 1.3, 0.35, 6, 14, 900, 0.9); };
export const rumble = () => { hiss('lowpass', 90, 260, 2.4, 0.6); wob('sine', 44, 60, 2.2, 0.4, 9, 9, 300); };
export const wind = () => { hiss('bandpass', 260, 900, 3.4, 0.24); hiss('bandpass', 900, 240, 3.6, 0.22, 3.2); };
export const snip = () => { hiss('highpass', 3200, 5200, 0.05, 0.18); tone('square', 1900, 1200, 0.04, 0.05); };
export const drum = n => { tone('sine', 150, 42, 0.26, 0.6); hiss('highpass', 4000, 7000, 0.06, 0.1, 0.31); tone('triangle', [262, 330, 392, 330, 392, 523][n % 6], [262, 330, 392, 330, 392, 523][n % 6], 0.2, 0.14); };
export const bark = () => { for (let i = 0; i < 2; i++) wob('sawtooth', 420, 210, 0.11, 0.28, 40, 40, 1300, i * 0.19); };
export const siren = () => { for (let i = 0; i < 3; i++) { wob('sawtooth', 330, 880, 0.55, 0.13, 4, 8, 2200, i * 1.0); wob('sawtooth', 880, 330, 0.5, 0.13, 4, 8, 2200, 0.5 + i * 1.0); } };
export const carAlarm = () => { for (let i = 0; i < 6; i++) { tone('square', 880, 880, 0.16, 0.028, i * 0.4); tone('square', 660, 660, 0.16, 0.028, i * 0.4 + 0.2); } };
export const flap = () => { for (let i = 0; i < 5; i++) hiss('bandpass', 700, 300, 0.07, 0.09, i * 0.1); };
export const baa = () => wob('sawtooth', 430 + Math.random() * 120, 360, 0.5, 0.16, 17, 60, 1500);
export const moo = () => wob('sawtooth', 130, 95, 0.9, 0.28, 5, 6, 520);
export const horn = () => { tone('square', 392, 392, 0.3, 0.05); tone('square', 494, 494, 0.3, 0.05); };
export const eek = k => tone('triangle', 760 * k, 1500 * k, 0.22, 0.12);
// The old-movie scream. Rare on purpose: never twice within 35 seconds.
let lastClassic = -20;
export function classicScream() {
  if (!ctx || !clips.wilhelm || ctx.currentTime - lastClassic < 35 || Math.random() > 0.3) return false;
  const s = ctx.createBufferSource(), g = ctx.createGain(); lastClassic = lastVoice = ctx.currentTime;
  s.buffer = clips.wilhelm[Math.random() * clips.wilhelm.length | 0]; g.gain.value = 0.55; s.connect(g).connect(master); s.start(); return true;
}
export function fanfare() {
  if (!ctx) return;
  [392, 494, 587, 784, 988].forEach((f, i) => {
    const t = ctx.currentTime + i * 0.11, o = ctx.createOscillator(), g = env(0.12, t, 0.5);
    o.type = 'triangle'; o.frequency.value = f; o.connect(g).connect(master); o.start(t); o.stop(t + 0.55);
  });
}
