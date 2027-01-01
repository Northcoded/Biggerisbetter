import { ready } from './engine/bodies.js';
import { createGame } from './engine/game.js';
import { PROPS } from './props.js';
import { beachLevel } from './levels/beach-level.js';
import { snowLevel } from './levels/snow-level.js';

const LEVELS = [beachLevel, snowLevel], $ = id => document.getElementById(id), KEY = 'bigger-is-better.level';
// Which level: remembered in storage, or in the window's own name where storage is not allowed.
const asked = new URLSearchParams(location.search).get('level') || (() => { try { return localStorage.getItem(KEY); } catch { return null; } })() || /^level:(\w+)/.exec(window.name)?.[1];
const level = LEVELS.find(l => l.id === asked) || LEVELS[0], next = LEVELS[(LEVELS.indexOf(level) + 1) % LEVELS.length];
function travel(l, button) { button.textContent = 'Off we go…'; for (const b of document.querySelectorAll('button')) b.disabled = true; try { localStorage.setItem(KEY, l.id); } catch { /* the name will do */ } window.name = 'level:' + l.id; setTimeout(() => location.reload(), 60); }
document.body.dataset.level = level.id; $('go').textContent = level.loading || $('go').textContent;
for (const l of LEVELS) { const b = document.createElement('button'); b.textContent = l.title; b.setAttribute('aria-pressed', l === level); b.onclick = () => l !== level && travel(l, b); $('levels').append(b); }
$('next').textContent = 'Next: ' + next.title; $('next').onclick = e => travel(next, e.currentTarget);

try {
  for (const k in level.props) PROPS[k] = { ...PROPS[k], ...level.props[k] };
  await ready(); createGame(level);
} catch (e) { $('go').textContent = 'This browser can’t run the game'; throw e; }
