// The beach tannoy. Uses recorded lines from src/sounds/tannoy-<key>.mp3 when they exist, otherwise the device's own voice.
import { bingBong, playClip, isMuted } from './audio.js';
export const LINES = {
  start: 'Welcome to Sandy Bottom Beach. Please do not feed the ball.',
  person: 'Would the gentleman attached to the ball please report to lost property.',
  fire: 'The beach is now slightly on fire. Sun cream is available at reception.',
  hut: 'Your beach hut is now open plan.',
  wedding: 'The three o’clock wedding has been moved. Quite a long way.',
  loo: 'The toilet is out of order. And out of position.',
  clinic: 'The doctor will see you now. And now. And now.',
  sea: 'Swimmers are reminded that the sea is for decoration only.',
  shark: 'The shark has been downgraded to a man called Gary.',
  yoga: 'Yoga will continue. On the ball.',
  big: 'The ball is now larger than advised.',
  gate: 'The lifeguard tower is perfectly safe. The lifeguard tower asked me to say that.',
  tower: 'There is no longer a lifeguard on duty. Or a tower.',
  fireworks: 'This evening’s fireworks are now.',
  idle: 'Whoever ordered the quiet day may collect their refund.',
  bath: 'Would the man in the bath please stop waving.',
};
const el = document.getElementById('tannoy'), said = new Set(), queue = []; let left = 0, best;
const voiceOf = () => best ||= (() => { const v = speechSynthesis.getVoices().filter(v => /^en/i.test(v.lang)); return v.find(v => /en.GB/i.test(v.lang) && /female|kate|serena|martha|libby|sonia/i.test(v.name)) || v.find(v => /en.GB/i.test(v.lang)) || v[0]; })();
function talk(key, text) {
  bingBong(); if (isMuted()) return;
  setTimeout(() => { if (isMuted() || playClip('tannoy-' + key)) return; try { const u = new SpeechSynthesisUtterance(text); const v = voiceOf(); if (v) u.voice = v; u.lang = v?.lang || 'en-GB'; u.rate = 0.92; u.pitch = 0.85; u.volume = 0.9; speechSynthesis.speak(u); } catch { /* no voice here: the caption still shows */ } }, 650);
}
const URGENT = new Set(['tower', 'fireworks', 'fire', 'gate']);
export function announce(key) { if (said.has(key)) return; if (URGENT.has(key)) queue.unshift(key); else if (queue.length > 1) return; else queue.push(key); said.add(key); queue.length = Math.min(queue.length, 2); }
export const speaking = () => left > 1;
export function hush() { try { speechSynthesis.cancel(); } catch { /* fine */ } }
export function tickTannoy(dt) {
  if (left > 0) { left -= dt; if (left <= 1) el.classList.remove('on'); return; }
  const key = queue.shift(); if (!key) return;
  el.lastElementChild.textContent = LINES[key]; el.classList.add('on'); left = 2.6 + LINES[key].length * 0.065; talk(key, LINES[key]);
}
