// Physics of one grand piano key: 5 rigid bodies in a plane, 13 felt contacts, 2 springs, friction.
// Model: Hirschkorn 2004 (see action-data.js). The damper is an estimate and does not push back on the key.
// Linearly implicit steps of 0.01 ms: a longer step can lose a loud note.
(function (root) {
  const D = root.ACTION_DATA || require('./action-data.js');
  const NAMES = ['key', 'wippen', 'jack', 'lever', 'hammer'], G = 9.81, H = 1e-5, N = 5;
  const VT = 2e-3, WT = 0.05;                      // friction thresholds (estimate)
  const TJ = 0.0042, KR = 0.073, R0 = 0.832;       // jack spring, lever spring (measured)
  const HEAD = Math.hypot(0.1321, 0.0356);         // hammer pivot to crown
  const M = NAMES.map(n => D.mass[n]), JF = NAMES.map(n => D.jointFriction[n]);
  const g1 = D.points.Pg2.p, g2 = D.points.Pg3.p, w2 = D.points.Pw2.p, w3 = D.points.Pw3.p;
  const STRING_Y = D.points.Pg9.p[1], C4 = D.points.Ph4;
  const surf = n => {
    const p = D.points[n], a = p.arc || [0, 0];
    return { b: NAMES.indexOf(p.on), t: { circle: 0, line: 1, hybrid: 2 }[p.type], px: p.p[0], py: p.p[1], nx: p.n ? p.n[0] : 0, ny: p.n ? p.n[1] : 0, r: p.r || 0, a0: a[0], a1: a[1], x: 0, y: 0, wx: 0, wy: 0 };
  };
  // every contact is ordered so that the second surface is a circle
  const CON = D.contacts.map(c => {
    let A = surf(c[1]), B = surf(c[2]); if (B.t !== 0) [A, B] = [B, A];
    return { name: c[0], A, B, a: c[3], b: c[4], c: c[5], D: c[6], fA: c[7], f1: c[8], f2: c[9], pen: 0, fn: 0 };
  });
  // damper (estimate): lever turning on DP, lifted by the key end, falling by its weight on the string.
  // A felted stop rail (max, radians) sits just above the highest normal position. Felt and guide friction absorb the
  // energy: the contacts are damped enough that the damper never bounces.
  const DP = { x: -0.330, y: 0.0295, tip: 0.104, tipY: -0.005, wire: 0.076, I: 2.4e-4, W: 0.040 * G * 0.076, max: 0.057, kx: -0.226, ky: 0.020 };
  // Pedals (estimate): a tray under the damper lever (sustain), a turning blade that holds a tab of the damper if it is
  // already up (sostenuto), and the sideways slide of the whole action (soft). Lengths in m, time of a full stroke in s.
  const PED = { time: 0.07, x: 0.062, top: 0.0233, travel: 0.0044, hold: 0.0032, shift: 0.0025 };
  // The key stick is level at rest. The measured key frame is tilted by A0 there, so everything that belongs to
  // the stick's own shape (keytop, key end) is turned back by A0. Pivots, contacts and motion are unchanged.
  const A0 = D.rest[0], CA = Math.cos(A0), SA = Math.sin(A0);

  function create() {
    const q = Float64Array.from(D.rest), v = new Float64Array(N), Q = new Float64Array(N), A = new Float64Array(N * N);
    const c = new Float64Array(N), s = new Float64Array(N), ox = new Float64Array(N), oy = new Float64Array(N), Jn = new Float64Array(N), Jt = new Float64Array(N);
    const S = {
      q, v, t: 0, damper: 0, damperV: 0, contacts: CON.map(() => 0),
      finger: { x: 0.2278, y: 1, vy: 0, on: false, F: 0, k: 1000, s: 2.5e5, c: 25, max: 40 },
      pedal: { sustain: 0, sostenuto: 0, soft: 0 }, press: { sustain: 0, sostenuto: 0, soft: 0 }, held: false, onSostenuto: null,
      load: 0, hit: null, onString: false, hammerV: 0
    };
    function world(P) {
      const b = P.b;
      if (b < 0) { P.x = P.px; P.y = P.py; P.wx = P.nx; P.wy = P.ny; return; }
      P.x = ox[b] + c[b] * P.px - s[b] * P.py; P.y = oy[b] + s[b] * P.px + c[b] * P.py;
      if (P.t === 1) { P.wx = c[b] * P.nx - s[b] * P.ny; P.wy = s[b] * P.nx + c[b] * P.ny; }
    }
    function jac(J, b, x, y, nx, ny, sg) {
      if (b < 0) return;
      J[b] += sg * ((x - ox[b]) * ny - (y - oy[b]) * nx);
      if (b === 2 || b === 3) J[1] += sg * ((ox[b] - ox[1]) * ny - (oy[b] - oy[1]) * nx);
    }
    function poses() {
      for (let i = 0; i < N; i++) { c[i] = Math.cos(q[i]); s[i] = Math.sin(q[i]); }
      ox[1] = g1[0]; oy[1] = g1[1]; ox[4] = g2[0]; oy[4] = g2[1];
      ox[2] = g1[0] + c[1] * w2[0] - s[1] * w2[1]; oy[2] = g1[1] + s[1] * w2[0] + c[1] * w2[1];
      ox[3] = g1[0] + c[1] * w3[0] - s[1] * w3[1]; oy[3] = g1[1] + s[1] * w3[0] + c[1] * w3[1];
    }
    function step() {
      const h = H; poses(); Q.fill(0); A.fill(0);
      for (let i = 0; i < N; i++) {
        const m = M[i].m, cx = c[i] * M[i].cm[0] - s[i] * M[i].cm[1], cy = s[i] * M[i].cm[0] + c[i] * M[i].cm[1];
        Q[i] -= m * G * cx; A[i * 6] += M[i].I + m * (cx * cx + cy * cy);
        if (i === 2 || i === 3) {                    // carried by the wippen
          const rx = ox[i] - ox[1], ry = oy[i] - oy[1], k = m * (rx * cy - ry * cx), mm = m * (rx * cx + ry * cy);
          Q[1] -= m * G * rx; Q[1] += k * v[i] * v[i]; Q[i] -= k * v[1] * v[1];
          A[6] += m * (rx * rx + ry * ry); A[5 + i] += mm; A[i * 5 + 1] += mm;
        }
      }
      const tr = -KR * (q[3] - q[1] - R0);
      Q[2] += TJ; Q[1] -= TJ + tr; Q[3] += tr;
      for (let i = 0; i < N; i++) {                  // friction in the joints
        const rel = i === 2 || i === 3, th = Math.tanh((rel ? v[i] - v[1] : v[i]) / WT), T = JF[i] * th, C = h * JF[i] * (1 - th * th) / WT;
        Q[i] -= T; A[i * 6] += C;
        if (rel) { Q[1] += T; A[6] += C; A[5 + i] -= C; A[i * 5 + 1] -= C; }
      }
      for (let k = 0; k < 13; k++) {
        const o = CON[k], P = o.A, B = o.B; world(P); world(B);
        let nx, ny, d; const ex = B.x - P.x, ey = B.y - P.y;
        if (P.t === 1) { nx = P.wx; ny = P.wy; d = B.r - ex * nx - ey * ny; }
        else {
          let flat = false;
          if (P.t === 2) {
            const b = P.b, lx = c[b] * ex + s[b] * ey, ly = -s[b] * ex + c[b] * ey; let g = Math.atan2(ly, lx); if (g < -Math.PI / 2) g += 2 * Math.PI;
            const e = g < P.a0 ? P.a0 : g > P.a1 ? P.a1 : g;
            if (e !== g) { const ce = Math.cos(e), se = Math.sin(e); nx = c[b] * ce - s[b] * se; ny = s[b] * ce + c[b] * se; d = P.r + B.r - ex * nx - ey * ny; flat = true; }
          }
          if (!flat) { const L = Math.sqrt(ex * ex + ey * ey); nx = ex / L; ny = ey / L; d = P.r + B.r - L; }
        }
        if (d <= 0) { S.contacts[k] = 0; continue; }
        const x = B.x - nx * B.r, y = B.y - ny * B.r;
        Jn.fill(0); jac(Jn, B.b, x, y, nx, ny, 1); jac(Jn, P.b, x, y, nx, ny, -1);
        let vn = 0; for (let i = 0; i < N; i++) vn += Jn[i] * v[i];
        const f = ((o.a * d + o.b) * d + o.c) * d, fac = 1 - o.D * vn, fn = Math.max(0, f * fac);
        S.contacts[k] = fn; if (fn === 0) continue;
        const kx = Math.max(0, (3 * o.a * d + 2 * o.b) * d + o.c) * fac, w = h * f * o.D + h * h * kx;
        for (let i = 0; i < N; i++) {
          if (Jn[i] === 0) continue;
          Q[i] += Jn[i] * (fn - h * kx * vn);
          for (let j = 0; j < N; j++) A[i * 5 + j] += w * Jn[i] * Jn[j];
        }
        if (o.fA) {
          Jt.fill(0); jac(Jt, B.b, x, y, -ny, nx, 1); jac(Jt, P.b, x, y, -ny, nx, -1);
          let vt = 0; for (let i = 0; i < N; i++) vt += Jt[i] * v[i];
          const u = vt / VT, th = Math.tanh(u), u4 = u * u * u * u, den = 1 + o.f2 * u4, mu = o.fA * th + o.f1 * u / den;
          const dm = Math.max(0, o.fA * (1 - th * th) + o.f1 * (1 - 3 * o.f2 * u4) / (den * den)), z = h * fn * dm / VT;
          for (let i = 0; i < N; i++) {
            if (Jt[i] === 0) continue;
            Q[i] -= Jt[i] * mu * fn;
            for (let j = 0; j < N; j++) A[i * 5 + j] += z * Jt[i] * Jt[j];
          }
        }
      }
      // finger: a stiff, damped tip on the keytop, with a limited force
      const F = S.finger; F.F = 0;
      if (F.on) {
        const C0 = c[0] * CA + s[0] * SA, S0 = s[0] * CA - c[0] * SA, kx = C0 * F.x - S0 * 0.0261, ky = S0 * F.x + C0 * 0.0261, d = ky - F.y;
        if (d > 0) { F.F = Math.max(0, Math.min(F.max, F.k * d * (1 + F.s * d * d) + F.c * (v[0] * kx - F.vy))); Q[0] -= F.F * kx; }
      }
      if (S.load) Q[0] -= S.load * 0.2278;            // a weight laid on the key front, N (tests)
      // solve A dv = h Q (symmetric, positive)
      for (let i = 0; i < N; i++) Q[i] *= h;
      for (let i = 0; i < N; i++) { const p = 1 / A[i * 6]; for (let r = i + 1; r < N; r++) { const f = A[r * 5 + i] * p; if (f !== 0) { for (let j = i; j < N; j++) A[r * 5 + j] -= f * A[i * 5 + j]; Q[r] -= f * Q[i]; } } }
      for (let i = N - 1; i >= 0; i--) { for (let j = i + 1; j < N; j++) Q[i] -= A[i * 5 + j] * Q[j]; Q[i] /= A[i * 6]; }
      const on = S.contacts[11] > 0;
      if (on && !S.onString) S.hit = { t: S.t, v: S.hammerV };      // read and cleared by the page
      S.onString = on; S.hammerV = -v[4] * HEAD;
      for (let i = 0; i < N; i++) { v[i] += Q[i]; q[i] += h * v[i]; }
      // pedals: `press` is what the foot asks for (0 to 1), `pedal` is where the pedal is
      let trayV = 0;
      for (const k in S.pedal) {
        const d = S.press[k] - S.pedal[k]; if (d === 0) continue;
        const m = Math.sign(d) * Math.min(Math.abs(d), h / PED.time), was = S.pedal[k]; S.pedal[k] += m;
        if (k === 'sustain') trayV = m / h * PED.travel;
        if (k === 'sostenuto') { if (was < 0.8 && S.pedal[k] >= 0.8) { S.held = S.damper * DP.wire > PED.hold - 1e-4; S.onSostenuto = S.held; } if (S.pedal[k] < 0.7) S.held = false; }
      }
      // damper
      const ke = (s[0] * CA - c[0] * SA) * DP.kx + (c[0] * CA + s[0] * SA) * DP.ky, tip = DP.y + DP.tipY + S.damper * DP.tip, pen = ke - tip, vk = v[0] * DP.kx;
      let T = -DP.W; if (pen > 0) T += DP.tip * Math.max(0, 9000 * pen + 30 * (vk - S.damperV * DP.tip));
      const lift = PED.top + S.pedal.sustain * PED.travel - (DP.y + DP.tipY + S.damper * PED.x);
      if (lift > 0) T += PED.x * Math.max(0, 9000 * lift + 30 * (trayV - S.damperV * PED.x));
      if (S.held && S.damper * DP.wire < PED.hold) T += DP.wire * Math.max(0, 9000 * (PED.hold - S.damper * DP.wire) - 45 * S.damperV * DP.wire);
      if (S.damper < 0) T += DP.wire * Math.max(0, -9000 * S.damper * DP.wire - 45 * S.damperV * DP.wire);
      if (S.damper > DP.max) T -= DP.wire * Math.max(0, 40000 * (S.damper - DP.max) * DP.wire + 90 * S.damperV * DP.wire);
      S.damperV += h * T / DP.I; S.damper += h * S.damperV;
      S.t += h;
    }
    S.step = step;
    S.gap = () => STRING_Y - (g2[1] + Math.sin(q[4]) * C4.p[0] + Math.cos(q[4]) * C4.p[1] + C4.r);   // hammer to string, m
    S.keyY = (x = 0.2278, a = q[0]) => Math.sin(a - A0) * x + Math.cos(a - A0) * 0.0261;                        // height of the keytop at x
    S.dip = () => S.keyY(0.2278, D.rest[0]) - S.keyY();
    S.damped = () => S.damper < 0.002;
    return S;
  }
  const api = { create, H, CONTACTS: CON.map(o => o.name), DAMPER: DP, PEDALS: PED, STRING_Y };
  root.ActionPhysics = api; if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
