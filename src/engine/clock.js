// Fixed simulation ticks, independent of render cadence. Discard excess backlog after
// a bounded catch-up budget (e.g. a suspended tab), rather than spiral indefinitely.
export function createClock({ hz = 60, maxSteps = 5 } = {}) {
  const dt = 1 / hz;
  let remainder = 0, ticks = 0, dropped = 0;
  return {
    dt,
    advance(seconds, scale, step) {
      const elapsed = Math.max(0, Number.isFinite(seconds) ? seconds : 0) * Math.max(0, scale);
      remainder += elapsed;
      let count = 0;
      while (remainder + 1e-10 >= dt && count < maxSteps) {
        step(dt); remainder -= dt; ticks++; count++;
      }
      if (remainder >= dt) {
        const excess = Math.floor(remainder / dt) * dt;
        dropped += excess; remainder -= excess;
      }
      remainder = Math.max(0, remainder);
      return count;
    },
    get alpha() { return remainder / dt; },
    get ticks() { return ticks; },
    get dropped() { return dropped; },
  };
}
