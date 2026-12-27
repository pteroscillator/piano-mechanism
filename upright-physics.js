// Physics of one upright piano key: key, wippen, jack, hammer, damper; 13 felt contacts, 2 springs, 1 strap.
// Data: Leroy 2019 (upright-data.js, made from SRC-DATA/leroy-2019-upright.json). Same method as action-physics.js: linearly implicit steps.
(function (root) {
  const D = root.UPRIGHT_DATA || require('./SRC-DATA/leroy-2019-upright.json');
  const A0 = D.rest ? D.rest[0] : 0.0398, CA = Math.cos(A0), SA = Math.sin(A0), HEAD = 0.140;     // the key is drawn level at rest (see action-physics.js); hammer pivot to crown
  const NAMES = ['key', 'wippen', 'jack', 'hammer', 'damper'], N = 5, G = 9.81, H = 1e-5, VT = 2e-3, mm = p => [p[0] / 1e3, p[1] / 1e3];
  const M = NAMES.map(n => ({ m: D.mass[n].m, I: D.mass[n].I, cm: mm(D.mass[n].cm) })), PV = [mm(D.pivots.key), mm(D.pivots.wippen), null, mm(D.pivots.hammer), mm(D.pivots.damper)], JW = mm(D.pivots.jack_on_wippen), J = D.joints;
  const surf = n => { const p = D.surfaces[n], a = p.arc || [0, 0]; return { b: NAMES.indexOf(p.on), t: { circle: 0, line: 1, hybrid: 2, bowl: 3 }[p.type], px: p.p[0] / 1e3, py: p.p[1] / 1e3, nx: p.n ? p.n[0] : 0, ny: p.n ? p.n[1] : 0, r: (p.r || 0) / 1e3, a0: a[0], a1: a[1], half: (p.half || 0) / 1e3, x: 0, y: 0, wx: 0, wy: 0 }; };
  const CON = D.contacts.map((c, i) => ({ name: c[0], A: surf(c[1]), B: surf(c[2]), L: c.slice(3, 6), U: c.slice(6, 9), al: c[9], fA: c[10], f1: c[11], dx: i === 8 ? D.shift_contact_9.dx : 0, dF: i === 8 ? D.shift_contact_9.dF : 0 }));
  const law = (k, x) => (k[0] * Math.exp(Math.min(30, k[1] * x)) + k[2]) * x, slope = (k, x) => k[0] * Math.exp(Math.min(30, k[1] * x)) * (1 + k[1] * x) + k[2];
  // beyond 200 N the measured laws mean nothing: they continue as straight lines, so that a bad start cannot explode
  CON.forEach(o => { let a = 0, b = 0.02; for (let i = 0; i < 50; i++) { const m = (a + b) / 2; law(o.L, m) > 200 ? b = m : a = m; } o.max = a; o.kMax = slope(o.L, a); o.fMax = law(o.L, a); });
  const SP = D.jack_spring, ST = D.strap, sw = mm(SP.on_wippen), sj = mm(SP.on_jack), tw = mm(ST.on_wippen), th = mm(ST.on_hammer), STRING_X = D.surfaces.string.p[0] / 1e3, CR = D.surfaces.crown;
  // pedals. Left: the rest rail turns by `rail` rad around the hammer axis and brings the hammers closer. Middle: a felt of thickness `felt` comes down
  // by `fall` in front of the strings. Right: a rod hanging from `axle` swings by `swing` rad and pushes the damper tails. Sizes are estimates. m, s
  const PED = { time: 0.07, rail: 0.14, felt: 0.002, fall: 0.034, axle: [-0.2014, 0.137], rod: [-0.0015, -0.009], r: 0.0016, swing: -0.38 };
  const STR = CON[10].A, REST = CON[11].B, PX = STR.px, RX = REST.px - PV[3][0], RY = REST.py - PV[3][1], ROD = { ...CON[3].B, b: -1, px: 0, py: 0, r: PED.r };
  CON.push({ ...CON[3], name: 'damper rod - damper tail', A: { ...CON[3].A }, B: ROD });
  const inFront = m => PED.felt * Math.min(1, Math.max(0, (m - 0.7) / 0.2));      // the felt is in the way of the hammer once it is low enough
  function create(q0) {
    const q = Float64Array.from(q0 || D.rest || [0.0366, -0.07, 0.22, -0.40, 0]), v = new Float64Array(N), Q = new Float64Array(N), A = new Float64Array(N * N), c = new Float64Array(N), s = new Float64Array(N), ox = new Float64Array(N), oy = new Float64Array(N), Jn = new Float64Array(N), Jt = new Float64Array(N);
    const S = { pedal: { soft: 0, muffler: 0, sustain: 0 }, press: { soft: 0, muffler: 0, sustain: 0 }, q, v, t: 0, contacts: CON.map(() => 0), finger: { x: 0.225, y: 1, vy: 0, on: false, F: 0, k: 1000, s: 2.5e5, c: 25, max: 40 }, load: 0, mass: 0, drive: null, visc: 0, hit: null, onString: false, hammerV: 0, strap: 0, hammerW: 0 };
    const at = (b, p) => b < 0 ? p : [ox[b] + c[b] * p[0] - s[b] * p[1], oy[b] + s[b] * p[0] + c[b] * p[1]];
    function world(P) { if (P.b < 0) { P.x = P.px; P.y = P.py; P.wx = P.nx; P.wy = P.ny; return; } const b = P.b; P.x = ox[b] + c[b] * P.px - s[b] * P.py; P.y = oy[b] + s[b] * P.px + c[b] * P.py; if (P.t === 1) { P.wx = c[b] * P.nx - s[b] * P.ny; P.wy = s[b] * P.nx + c[b] * P.ny; } }
    function jac(K, b, x, y, nx, ny, sg) { if (b < 0) return; K[b] += sg * ((x - ox[b]) * ny - (y - oy[b]) * nx); if (b === 2) K[1] += sg * ((ox[2] - ox[1]) * ny - (oy[2] - oy[1]) * nx); }
    function add(K, w) { for (let i = 0; i < N; i++) if (K[i]) for (let j = 0; j < N; j++) A[i * 5 + j] += w * K[i] * K[j]; }
    // a straight link between two bodies: tension T(length), stiffness k
    function link(b1, p1, b2, p2, l0, k, pull) {
      const a = at(b1, p1), b = at(b2, p2), dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), T = k * (l - l0); if (pull && T <= 0) return 0;
      Jn.fill(0); jac(Jn, b2, b[0], b[1], dx / l, dy / l, 1); jac(Jn, b1, a[0], a[1], dx / l, dy / l, -1); let vn = 0; for (let i = 0; i < N; i++) vn += Jn[i] * v[i];
      for (let i = 0; i < N; i++) Q[i] -= Jn[i] * (T + H * k * vn); add(Jn, H * H * k); return T;
    }
    function place() { for (let i = 0; i < N; i++) { c[i] = Math.cos(q[i]); s[i] = Math.sin(q[i]); if (PV[i]) { ox[i] = PV[i][0]; oy[i] = PV[i][1]; } } ox[2] = ox[1] + c[1] * JW[0] - s[1] * JW[1]; oy[2] = oy[1] + s[1] * JW[0] + c[1] * JW[1]; }
    // `press` is what the foot asks for (0 to 1), `pedal` is where the pedal is
    const feet = h => {
      for (const k in S.pedal) { const d = S.press[k] - S.pedal[k]; if (d) S.pedal[k] += Math.sign(d) * Math.min(Math.abs(d), h / PED.time); }
      const a = S.pedal.soft * PED.rail, b = S.pedal.sustain * PED.swing; STR.px = PX + inFront(S.pedal.muffler);
      REST.px = PV[3][0] + Math.cos(a) * RX - Math.sin(a) * RY; REST.py = PV[3][1] + Math.sin(a) * RX + Math.cos(a) * RY;
      ROD.px = PED.axle[0] + Math.cos(b) * PED.rod[0] - Math.sin(b) * PED.rod[1]; ROD.py = PED.axle[1] + Math.sin(b) * PED.rod[0] + Math.cos(b) * PED.rod[1];
    };
    S.step = () => {
      const h = H; feet(h); place(); Q.fill(0); A.fill(0);
      for (let i = 0; i < N; i++) { const m = M[i].m, cx = c[i] * M[i].cm[0] - s[i] * M[i].cm[1], cy = s[i] * M[i].cm[0] + c[i] * M[i].cm[1]; Q[i] -= m * G * cx; A[i * 6] += M[i].I + m * (cx * cx + cy * cy);
        if (i === 2) { const rx = ox[2] - ox[1], ry = oy[2] - oy[1], k = m * (rx * cy - ry * cx), e = m * (rx * cx + ry * cy); Q[1] += -m * G * rx + k * v[2] * v[2]; Q[2] -= k * v[1] * v[1]; A[6] += m * (rx * rx + ry * ry); A[7] += e; A[11] += e; } }
      // joints
      const da = (i, d) => { Q[i] -= d * v[i]; A[i * 6] += h * d; }; da(0, J.key.D); da(1, J.wippen.D); da(4, J.damper.D);
      { const d = J.jack.D, r = v[2] - v[1]; Q[2] -= d * r; Q[1] += d * r; A[12] += h * d; A[6] += h * d; A[7] -= h * d; A[11] -= h * d; }
      { const w = Math.abs(v[3]) / J.hammer.ws, d = J.hammer.A * (Math.tanh(w) + J.hammer.B1 * w / (1 + J.hammer.B2 * w ** 4)); da(3, d); }
      Q[3] -= J.hammer.k * (q[3] - J.hammer.rest); Q[4] -= J.damper.k * (q[4] - J.damper.rest);
      if (S.visc) for (let i = 0; i < N; i++) da(i, S.visc * A[i * 6]);
      link(1, sw, 2, sj, SP.l0 / 1e3, SP.k, false); S.strap = link(1, tw, 3, th, ST.l0 / 1e3, ST.k, true);
      for (let k = 0; k < CON.length; k++) {
        const o = CON[k], P = o.A, B = o.B; world(P); world(B); const ex = B.x - P.x, ey = B.y - P.y; let nx, ny, d;
        if (P.t === 1) { nx = P.wx; ny = P.wy; d = B.r - ex * nx - ey * ny; if (P.half && (Math.abs(ex * ny - ey * nx) > P.half || d > 0.0025)) d = -1; }
        else if (P.t === 3) { const L = Math.hypot(ex, ey) || 1e-9; nx = -ex / L; ny = -ey / L; d = L + B.r - P.r; const g = Math.atan2(ey * c[P.b] - ex * s[P.b], ex * c[P.b] + ey * s[P.b]); if (g < P.a0 || g > P.a1) d = -1; }
        else { const b = P.b, lx = c[b] * ex + s[b] * ey, ly = -s[b] * ex + c[b] * ey; const mid = (P.a0 + P.a1) / 2; let g = Math.atan2(ly, lx) - mid; g -= 2 * Math.PI * Math.round(g / (2 * Math.PI)); g += mid; const e = Math.min(P.a1, Math.max(P.a0, g)), ce = Math.cos(e), se = Math.sin(e); if (e === g) { const L = Math.hypot(ex, ey); nx = ex / L; ny = ey / L; d = P.r + B.r - L; } else { nx = c[b] * ce - s[b] * se; ny = s[b] * ce + c[b] * se; d = P.r + B.r - ex * nx - ey * ny; } }
        if (d <= 0) { S.contacts[k] = 0; continue; }
        const x = B.x - nx * B.r, y = B.y - ny * B.r; Jn.fill(0); jac(Jn, B.b, x, y, nx, ny, 1); jac(Jn, P.b, x, y, nx, ny, -1);
        let vn = 0; for (let i = 0; i < N; i++) vn += Jn[i] * v[i];
        const e = d + o.dx, deep = e > o.max, fl = (deep ? o.fMax + o.kMax * (e - o.max) : law(o.L, e)) - o.dF; let f = fl, kx = deep ? o.kMax : Math.max(0, slope(o.L, e)), cx = 0;
        if (vn > 0 && o.al) { const g = Math.max(0, fl - (law(o.U, Math.min(e, o.max)) - o.dF)), th = Math.tanh(o.al * vn); f -= g * th; cx = g * o.al * (1 - th * th); }      // felt gives back less than it takes
        if (k === 11) { cx += 7.5; f = Math.max(0, f - 7.5 * vn); }                                                                                    // damping of the rest rail
        f = Math.max(0, f); S.contacts[k] = f; if (f === 0) continue;
        for (let i = 0; i < N; i++) Q[i] += Jn[i] * (f - h * kx * vn); add(Jn, h * cx + h * h * kx);
        if (o.fA) { Jt.fill(0); jac(Jt, B.b, x, y, -ny, nx, 1); jac(Jt, P.b, x, y, -ny, nx, -1); let vt = 0; for (let i = 0; i < N; i++) vt += Jt[i] * v[i]; const u = vt / VT, t = Math.tanh(u), u4 = u ** 4, den = 1 + u4, mu = o.fA * (t + o.f1 * u / den), dm = Math.max(0, o.fA * (1 - t * t + o.f1 * (1 - 3 * u4) / (den * den))); for (let i = 0; i < N; i++) Q[i] -= Jt[i] * mu * f; add(Jt, h * f * dm / VT); }
      }
      const F = S.finger; F.F = 0; if (F.on) { const C0 = c[0] * CA + s[0] * SA, S0 = s[0] * CA - c[0] * SA, kx = C0 * F.x - S0 * 0.02506, ky = oy[0] + S0 * F.x + C0 * 0.02506, d = ky - F.y; if (d > 0) { F.F = Math.max(0, Math.min(F.max, F.k * d * (1 + F.s * d * d) + F.c * (v[0] * kx - F.vy))); Q[0] -= F.F * kx; } }
      if (S.load) Q[0] -= S.load * 0.22; if (S.mass) A[0] += S.mass * 0.22 * 0.22;     // a weight on the key front: N, and the kg to move (tests)
      if (S.drive) { A[0] += 1e3; Q[0] = 1e3 * (S.drive(S.t) - v[0]) / h; }          // the key follows a given angular speed (tests)
      for (let i = 0; i < N; i++) Q[i] *= h;
      for (let i = 0; i < N; i++) { const p = 1 / A[i * 6]; for (let r = i + 1; r < N; r++) { const f = A[r * 5 + i] * p; if (f) { for (let j = i; j < N; j++) A[r * 5 + j] -= f * A[i * 5 + j]; Q[r] -= f * Q[i]; } } }
      for (let i = N - 1; i >= 0; i--) { for (let j = i + 1; j < N; j++) Q[i] -= A[i * 5 + j] * Q[j]; Q[i] /= A[i * 6]; }
      const on = S.contacts[10] > 0; if (on && !S.onString) S.hit = { t: S.t, w: S.hammerW, v: S.hammerW * HEAD }; S.onString = on; S.hammerW = v[3]; for (let i = 0; i < N; i++) { v[i] += Q[i]; q[i] += h * v[i]; } S.t += h;
    };
    S.gap = () => PV[3][0] + Math.cos(q[3]) * CR.p[0] / 1e3 - Math.sin(q[3]) * CR.p[1] / 1e3 - CR.r / 1e3 - STRING_X - inFront(S.pedal.muffler);
    S.keyY = (x = 0.2315, a = q[0]) => PV[0][1] + Math.sin(a - A0) * x + Math.cos(a - A0) * 0.02506; S.dip = () => S.keyY(0.2315, A0) - S.keyY(); S.damped = () => S.contacts[9] > 0.02; S.at = (b, p) => { place(); return at(b, p); };
    S.lift = () => { place(); const p = at(4, [-0.0275, 0.0815]); return p[0] - STRING_X; };
    return S;
  }
  const api = { create, H, NAMES, PEDALS: PED, HEAD, STRING_X, CONTACTS: CON.map(o => o.name), DATA: D }; root.UprightPhysics = api; if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
