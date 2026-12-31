// Keyboard, plus drag-anywhere virtual stick. A short tap is a hop.
export function createInput(canvas) {
  const keys = new Set(), out = { x: 0, z: 0, hop: false, pokes: [] };
  const stick = document.getElementById('stick'), knob = document.getElementById('knob');
  let id = null, sx = 0, sy = 0, tx = 0, ty = 0, t0 = 0, far = 0;
  const R = 50;
  addEventListener('keydown', e => {
    if (e.target.tagName === 'BUTTON' && (e.code === 'Space' || e.code === 'Enter')) return;
    if (/^Arrow|^Space$/.test(e.code)) e.preventDefault();
    if (e.code === 'Space' && !e.repeat) out.hop = true;
    keys.add(e.code);
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => { keys.clear(); end(); });
  canvas.addEventListener('pointerdown', e => {
    if (id !== null) { out.pokes.push({ x: e.clientX, y: e.clientY }); return; } // a second finger: somebody is helping
    id = e.pointerId; sx = e.clientX; sy = e.clientY; tx = ty = far = 0; t0 = performance.now();
    canvas.setPointerCapture(id);
    stick.style.cssText = `display:block;left:${sx}px;top:${sy}px`;
    knob.style.transform = '';
  });
  canvas.addEventListener('pointermove', e => {
    if (e.pointerId !== id) return;
    let dx = e.clientX - sx, dy = e.clientY - sy;
    const d = Math.hypot(dx, dy); far = Math.max(far, d);
    if (d > R) { dx *= R / d; dy *= R / d; }
    tx = dx / R; ty = dy / R;
    knob.style.transform = `translate(${dx}px,${dy}px)`;
  });
  function end(e) {
    if (e && e.pointerId !== id) return;
    if (e && e.type === 'pointerup' && far < 12 && performance.now() - t0 < 260) out.pokes.push({ x: e.clientX, y: e.clientY, tap: true }); // on something: poke it. On nothing: hop
    id = null; tx = ty = 0; stick.style.display = 'none';
  }
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  const k = (...c) => c.some(x => keys.has(x)) ? 1 : 0;
  out.read = () => {
    let x = k('ArrowRight', 'KeyD') - k('ArrowLeft', 'KeyA') + tx;
    let z = k('ArrowDown', 'KeyS') - k('ArrowUp', 'KeyW') + ty;
    const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; }
    out.x = x; out.z = z; return out;
  };
  return out;
}
