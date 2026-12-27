// Turns pointer moves into a finger path. All heights in mm above the keytop at rest, times in ms.
// Above the key the finger follows the pointer. On the key it moves `gain` times slower, and
// lifting starts at once when the pointer goes back up, wherever it is. Once pressed, only moving up
// releases the key: drifting sideways or leaving the window below keeps it down.
(function (root) {
  const DEEP = -11.5, HOVER = 3, IDLE = 40;
  function create(gain = 0.4) {
    const g = { gain, f: 60, speed: 0, over: false, queue: [], hold: 0 };
    let pp = 0, last = 0;
    const seg = (y, dt) => { dt = Math.max(0.2, dt); g.speed = (g.f - y) / dt; g.queue.push({ y, dt }); g.f = y; };   // speed: downwards, mm/ms
    // p: pointer height above the keytop, inside: pointer is over the playable part of the key
    g.move = (p, inside, t) => {
      const gapT = t - last; last = t;
      if (!inside && !(g.over && p < 0)) { if (g.over) g.leave(); pp = p; return; }
      if (!g.over) { g.over = true; g.queue.length = 0; seg(Math.max(p, HOVER), 0.2); pp = p; return; }
      const a = Math.max(p, 0) - Math.max(pp, 0), b = Math.min(p, 0) - Math.min(pp, 0), dy = Math.abs(a) + Math.abs(b); pp = p;
      if (dy === 0) return;
      let dt = gapT;
      if (gapT > IDLE) { if (g.queue.length) g.queue.push({ y: g.f, dt: Math.min(gapT, 250) }); dt = 16; }
      dt = Math.max(1, dt);
      const part = (d, k) => {                       // d: pointer travel in this zone, k: finger mm per pointer mm
        if (!d) return;
        const T = dt * Math.abs(d) / dy, want = g.f + d * k, y = Math.min(Math.max(p, HOVER), Math.max(DEEP, want));
        if (y !== g.f) seg(y, T * Math.min(1, Math.abs((y - g.f) / (d * k))));
      };
      if (a + b < 0) { part(a, 1); part(b, g.gain); } else { part(b, g.gain); part(a, 1); }
    };
    // the pointer left the window: below the keytop, finish the press at the same speed and hold; above it, let go
    g.exit = () => { if (!g.over) return; if (pp >= 0) g.leave(); else if (g.speed > 0 && g.f > DEEP) seg(DEEP, (g.f - DEEP) / Math.max(0.02, g.speed)); };
    // the camera turned while the key was held: take the new pointer height without moving the finger
    g.sync = p => { pp = p; };
    g.leave = () => { if (g.f < 15) seg(15, (15 - g.f) / 0.4); g.over = false; };
    // scripted strokes, speeds in mm/s
    g.stroke = (speed, hold, up = 6, upSpeed = 300) => { seg(DEEP, (g.f - DEEP) / speed * 1e3); g.queue.push({ y: DEEP, dt: hold }); seg(up, (up - DEEP) / upSpeed * 1e3); };
    return g;
  }
  root.ActionGesture = { create, DEEP }; if (typeof module !== 'undefined') module.exports = root.ActionGesture;
})(typeof window !== 'undefined' ? window : globalThis);
