// Light textures for the parts, drawn by the page itself: nothing to download. The colours stay the same,
// the textures only make them slightly lighter or darker and give a little relief.
(function (root) {
  const N = 512;
  // the same "random" numbers every time, so the parts always look alike
  function dice(seed) { return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  // periodic smooth noise in one direction
  function wave(rnd, size) { const p = [...Array(size)].map(rnd); return x => { x = ((x % size) + size) % size; const i = Math.floor(x), f = x - i, s = f * f * (3 - 2 * f); return p[i] * (1 - s) + p[(i + 1) % size] * s; }; }
  const canvas = () => { const c = document.createElement('canvas'); c.width = c.height = N; return c; };
  function pixels(fn) { const c = canvas(), g = c.getContext('2d'), d = g.createImageData(N, N); for (let y = 0, o = 0; y < N; y++) for (let x = 0; x < N; x++, o += 4) { d.data[o] = d.data[o + 1] = d.data[o + 2] = 255 * Math.min(1, Math.max(0, fn(x, y))); d.data[o + 3] = 255; } g.putImageData(d, 0, 0); return c; }
  // strokes that continue on the other side, so the picture can be repeated
  function strokes(c, rnd, count, draw) { const g = c.getContext('2d'); g.lineCap = 'round'; for (let i = 0; i < count; i++) { const x = rnd() * N, y = rnd() * N, s = [rnd(), rnd(), rnd(), rnd()]; for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) { if (x + dx < -80 || x + dx > N + 80 || y + dy < -80 || y + dy > N + 80) continue; draw(g, x + dx, y + dy, s); } } return c; }
  const MAKE = {
    wood() {                                          // grain along x: broad bands, fine lines, small pores
      const r = dice(7), a = wave(r, 9), b = wave(r, 40), c = wave(r, 150), T = 2 * Math.PI / N;
      const base = pixels((x, y) => { const v = y + 7 * Math.sin(T * x + 1) + 4 * Math.sin(2 * T * x + 4) + 1.5 * Math.sin(5 * T * x); return 0.72 + 0.12 * a(v * 9 / N) + 0.12 * b(v * 40 / N) + 0.08 * c(v * 150 / N); });
      return strokes(base, r, 900, (g, x, y, s) => { g.strokeStyle = `rgba(0,0,0,${0.05 + 0.13 * s[0]})`; g.lineWidth = 0.8 + s[1]; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 8 + 34 * s[2], y + 2 * s[3] - 1); g.stroke(); });
    },
    felt() {                                          // pressed wool: soft clouds and short crossed fibres
      const r = dice(21), a = wave(r, 11), b = wave(r, 13), base = pixels((x, y) => 0.84 + 0.05 * a((x + 40 * b(y * 13 / N)) * 11 / N) + 0.05 * b((y + 40 * a(x * 11 / N)) * 13 / N) + 0.05 * (r() - 0.5));
      return strokes(base, r, 5200, (g, x, y, s) => { const t = s[0] * 2 * Math.PI, l = 6 + 16 * s[1], k = (s[2] - 0.5) * 12; g.strokeStyle = s[3] > 0.5 ? 'rgba(255,255,255,0.13)' : 'rgba(0,0,0,0.10)'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(t) * l / 2 - Math.sin(t) * k, y + Math.sin(t) * l / 2 + Math.cos(t) * k, x + Math.cos(t) * l, y + Math.sin(t) * l); g.stroke(); });
    },
    leather() {                                       // small irregular cells
      const r = dice(33), K = 40, P = [...Array(K * K)].map(() => [r(), r(), r()]), S = N / K;
      return pixels((x, y) => {
        const cx = Math.floor(x / S), cy = Math.floor(y / S); let d1 = 9, d2 = 9, h = 0;
        for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const p = P[((cy + j + K) % K) * K + (cx + i + K) % K], d = Math.hypot(cx + i + p[0] - x / S, cy + j + p[1] - y / S); if (d < d1) { d2 = d1; d1 = d; h = p[2]; } else if (d < d2) d2 = d; }
        return 0.70 + 0.22 * Math.min(1, (d2 - d1) * 3) + 0.08 * h;
      });
    },
    metal() { const r = dice(45), a = wave(r, 256), b = wave(r, 60); return pixels((x, y) => 0.80 + 0.13 * a(y / 2) + 0.07 * b((y + 2 * Math.sin(2 * Math.PI * x / N)) * 60 / N)); }
  };
  // size: mm covered by one picture, along and across; bump: relief in mm
  const KIND = {
    wood: { size: [110, 30], bump: 0.10, rough: 0.72 }, dark: { from: 'wood', size: [140, 42], bump: 0.08, rough: 0.8 }, felt: { size: [22, 22], bump: 0.30, rough: 1 },
    leather: { size: [16, 16], bump: 0.16, rough: 0.85 }, metal: { size: [14, 7], bump: 0, rough: 0.36 }, smooth: { rough: 0.28 }
  };
  // what each colour is made of; in the fixed frame, the brown parts are wooden flanges
  const OF = { key: 'wood', wip: 'wood', jack: 'wood', lev: 'wood', ham: 'wood', damp: 'wood', rail: 'dark', felt: 'felt', redfelt: 'felt', leath: 'leather', metal: 'metal', top: 'smooth' };
  // direction of the grain: along the part (x), standing (y) or along the rails (z)
  const GRAIN = {
    grand: (b, m, x) => /frame|tray/.test(b) ? (m === 'leath' ? 0 : 2) : b === 'jack' ? 1 : b === 'hammer' && x < -0.1235 ? 1 : 0,
    upright: (b, m, x, y) => /frame|rail|muffler/.test(b) ? (m === 'leath' ? 1 : 2) : b === 'hammer' ? (y > 0.122 || x > 0.0185 ? 0 : 1) : b === 'jack' || b === 'damper' ? 1 : 0
  };
  const pic = {};                                     // drawn once for both pianos
  function apply(body, THREE, renderer, piano = 'grand') {
    const grain = GRAIN[piano], mats = {}, sharp = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const picture = k => { if (!pic[k]) { const t = pic[k] = new THREE.CanvasTexture(MAKE[k]()); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = sharp; } return pic[k]; };
    let part = 0;
    for (const b in body) body[b].traverse(o => {
      if (!o.isMesh) return; const m = o.material.name, k = /frame/.test(b) && m === 'leath' ? 'wood' : OF[m]; if (!k) return; const K = KIND[k]; part++;
      const id = m + k; if (!mats[id]) {
        const q = mats[id] = o.material.clone(); q.name = m; q.metalness = 0; q.roughness = K.rough;
        if (K.size) { q.map = picture(K.from || k); q.color.multiplyScalar(1.13); if (K.bump) { q.bumpMap = q.map; q.bumpScale = K.bump; } }
      }
      o.material = mats[id]; if (!K.size) return;
      // coordinates: every triangle is seen from the side it faces, with the grain in the right direction
      const g = o.geometry.toNonIndexed(), p = g.attributes.position.array, n = p.length / 3, uv = new Float32Array(n * 2), a = new THREE.Vector3(), e = new THREE.Vector3(), f = new THREE.Vector3(), shift = part * 0.37;
      for (let i = 0; i < n; i += 3) {
        const at = j => (i + j) * 3; a.fromArray(p, at(0)); e.fromArray(p, at(1)).sub(a); f.fromArray(p, at(2)).sub(a); e.cross(f); const s = [Math.abs(e.x), Math.abs(e.y), Math.abs(e.z)], N0 = s.indexOf(Math.max(...s));
        let U = k === 'wood' || k === 'dark' ? grain(b, m, (p[at(0)] + p[at(1)] + p[at(2)]) / 3, (p[at(0) + 1] + p[at(1) + 1] + p[at(2) + 1]) / 3) : 0; const end = U === N0; if (end) U = (N0 + 1) % 3; const V = 3 - N0 - U;
        for (let j = 0; j < 3; j++) { uv[(i + j) * 2] = p[at(j) + U] * 1e3 / (end ? K.size[1] : K.size[0]) + shift; uv[(i + j) * 2 + 1] = p[at(j) + V] * 1e3 / K.size[1] + shift * 1.7; }
      }
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex([...Array(n).keys()]); o.geometry.dispose(); o.geometry = g;
    });
  }
  root.ActionTextures = { apply };
})(window);
