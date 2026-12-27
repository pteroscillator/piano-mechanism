// What differs from one piano to the other: files, key, views, moving wires, position of every part. Lengths in mm.
(function (root) {
  const turn = (a, x, y) => [Math.cos(a) * x - Math.sin(a) * y, Math.sin(a) * x + Math.cos(a) * y], WIRE_R = 1.125 / 2;   // C3: three strings of 1.125 mm
  const put = (b, x, y, a, z = 0) => { b.position.set(x / 1e3, y / 1e3, z); b.rotation.set(0, 0, a); };
  // a tube whose centre line can be moved without rebuilding it
  function tube(THREE, rows, r, sides, material) {
      const g = new THREE.BufferGeometry(), pos = new Float32Array(rows * sides * 3), nor = new Float32Array(rows * sides * 3), idx = [];
      for (let i = 0; i < rows - 1; i++) for (let k = 0; k < sides; k++) { const a = i * sides + k, b = i * sides + (k + 1) % sides; idx.push(a, b, a + sides, b, b + sides, a + sides); }
      g.setIndex(idx); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      const mesh = new THREE.Mesh(g, material); mesh.frustumCulled = false; const t = new THREE.Vector3(), u = new THREE.Vector3(), w = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
      mesh.follow = pts => {
          for (let i = 0; i < rows; i++) {
              t.subVectors(pts[Math.min(rows - 1, i + 1)], pts[Math.max(0, i - 1)]).normalize(); u.crossVectors(Z, t).normalize(); w.crossVectors(t, u);
              for (let k = 0; k < sides; k++) { const c = Math.cos(2 * Math.PI * k / sides), s = Math.sin(2 * Math.PI * k / sides), o = (i * sides + k) * 3; for (const [j, ax] of [[0, 'x'], [1, 'y'], [2, 'z']]) { nor[o + j] = u[ax] * c + w[ax] * s; pos[o + j] = pts[i][ax] + r * nor[o + j]; } }
          }
          g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
      };
      return mesh;
  }
  const wires = THREE => {
    const steel = new THREE.MeshStandardMaterial({ color: '#c8ccd4', roughness: 0.4 }), GOLD = new THREE.Color('#ffee66'), STEEL = new THREE.Color('#c8ccd4');
    return { steel, glow: ringing => steel.color.copy(STEEL).lerp(GOLD, Math.min(1, ringing / 1.5)), swing: (ringing, now) => ringing > 0.03 ? ringing * 0.5 * Math.sin(now * 0.09) : 0 };
  };
  const SN = 41;                                      // points along a string

  const grand = {
    title: 'grand', label: 'One key of a grand piano and its mechanism in 3D. Move the pointer down onto the white key to strike it.',
    files: ['action-model.js', 'ACTION_MODEL'], realFiles: ['action-model-real.js', 'ACTION_MODEL_REAL'], tip: '-132.1, 50.2', frame: { at: [-50, 75, 0], r: 330 }, sounds: ['SOUNDS/MP3', 'SOUNDS/local-sounds.js', 'grand'], physics: () => root.ActionPhysics,
    x0: 86, x1: 238, press: 215, head: 190, top: 26.1, quietest: 0, second: 'sostenuto', muted: S => S.pedal.soft > 0.5 ? 'soft' : '',
    // pedal, name, key held down for it, sign on the button, what it does
    pedals: [
      ['soft', 'Soft', 'ArrowLeft', '\u2190', 'Soft pedal: the action slides sideways, the hammer strikes two strings of three.'],
      ['sostenuto', 'Sostenuto', 'ArrowDown', '\u2193', ''],
      ['sustain', 'Sustain', 'ArrowRight', '\u2192', 'Sustain pedal: the tray lifts the damper, the note rings after you let go.']
    ],
    parts: ['key', 'wippen', 'jack', 'lever', 'hammer', 'damper', 'damper_lever', 'action_frame', 'damper_tray', 'sostenuto', 'damper_tab', 'frame'], bends: ['strings', 'spring'],
    // what to look at, from where, and how much must fit
    views: {
      Whole: { at: [-46, 78, 0], from: [0.42, 0.34, 0.84], w: 600, h: 330 },
      Action: { at: [-140, 98, 0], from: [0.34, 0.24, 0.91], w: 270, h: 215 },
      Side: { at: [-46, 80, 0], from: [0, 0.02, 1], w: 640, h: 300 }
    },
    scene(THREE, group) {
      const P = {}, DP = root.ActionPhysics.DAMPER, PED = root.ActionPhysics.PEDALS, D = root.ACTION_DATA, REST = D.rest[0], CN = 60, V = (x, y, z) => new THREE.Vector3(x, y, z);
      for (const k in D.points) P[k] = D.points[k].p.map(v => v * 1e3);
      const STRING_Y = P.Pg9[1] + WIRE_R, crown = q => P.Pg3[1] + turn(q[4], ...P.Ph4)[1] + D.points.Ph4.r * 1e3, line = [...Array(SN)].map(() => new THREE.Vector3()), w3 = wires(THREE);
      const strings = [0, 1, 2].map(() => tube(THREE, SN, WIRE_R, 8, w3.steel)), spring = tube(THREE, CN, 0.45, 8, new THREE.MeshStandardMaterial({ color: '#ffe08a', roughness: 0.5 })); group.add(...strings, spring); this.wires = [...strings.map(mesh => ({ mesh, as: 'string' })), { mesh: spring, as: 'spring' }];
      // struck: 1 when the hammer is under all three strings, 0 when the soft pedal has moved it away from the first one
      function drawStrings(ringing, push, now, struck) {
        const a = w3.swing(ringing, now);
        strings.forEach((m, k) => {
          const own = k === 2 ? 0.2 + 0.8 * struck : 1, lift = k === 2 ? push * struck : push;
          line.forEach((p, i) => { const u = i / (SN - 1), x = -352 + 312 * u, h = x < -218 ? (x + 352) / 134 : (-40 - x) / 178; p.set(x, STRING_Y + a * own * Math.sin(Math.PI * u) + lift * h, (k - 1) * 4.2); });
          m.follow(line);
        });
        w3.glow(ringing);
      }
      // returns how far the key is moved sideways
      return (body, q, da, ringing, now, sustain = 0, sostenuto = 0, soft = 0, held = false) => {
        const w = P.Pg2, j = turn(q[1], ...P.Pw2), l = turn(q[1], ...P.Pw3), J = [w[0] + j[0], w[1] + j[1]], L = [w[0] + l[0], w[1] + l[1]];
        const side = -PED.shift * soft;               // the soft pedal slides the whole action towards the treble
        put(body.key, 0, 0, q[0] - REST, side); put(body.wippen, ...w, q[1], side); put(body.jack, ...J, q[2], side); put(body.lever, ...L, q[3], side); put(body.hammer, ...P.Pg3, q[4], side);
        put(body.damper_lever, DP.x * 1e3, DP.y * 1e3, da); put(body.damper, 0, da * DP.wire * 1e3, 0);
        put(body.action_frame, 0, 0, 0, side); put(body.damper_tray, 0, sustain * PED.travel * 1e3, 0); put(body.sostenuto, -235, 41.1, sostenuto * Math.PI / 2);
        // the tab folds under the blade when the damper comes up after the pedal
        const up = da * DP.wire * 1e3, folds = sostenuto > 0.8 && !held && up > 0.4;
        put(body.damper_tab, -250, 39.3 + up, folds ? -Math.asin(Math.min(1, (up - 0.4) / 5)) : 0);
        const r = turn(q[1], 52, 16), s = [w[0] + r[0], w[1] + r[1]], b0 = turn(q[3], 22, -4), c0 = turn(q[2], -2.5, 12), b = [L[0] + b0[0], L[1] + b0[1]], c = [J[0] + c0[0], J[1] + c0[1]];
        const pts = [V(c[0], c[1], 2.6), V((c[0] + s[0]) / 2, Math.min(c[1], s[1]) - 3.5, 3.4)];
        for (let a = -90; a > -361; a -= 45) pts.push(V(s[0] + 2.6 * Math.cos(a * Math.PI / 180), s[1] + 2.6 * Math.sin(a * Math.PI / 180), 3.4));
        pts.push(V((b[0] + s[0] + 6) / 2, (b[1] + s[1]) / 2 - 1, 3.4), V(b[0], b[1], 3.4));
        spring.follow(new THREE.CatmullRomCurve3(pts).getPoints(CN - 1)); spring.position.z = side * 1e3;
        drawStrings(ringing, Math.max(0, crown(q) - P.Pg9[1]), now, 1 - Math.min(1, soft * 1.5));
        return side * 1e3;
      };
    }
  };

  const upright = {
    title: 'upright', label: 'One key of an upright piano and its mechanism in 3D. Move the pointer down onto the white key to strike it.',
    files: ['upright-model.js', 'UPRIGHT_MODEL'], realFiles: ['upright-model-real.js', 'UPRIGHT_MODEL_REAL'], tip: '-54.2, 129.3', frame: { at: [-10, 180, 0], r: 320 }, sounds: ['SOUNDS/MP3-UPRIGHT', 'SOUNDS/local-sounds-upright.js', 'upright'], physics: () => root.UprightPhysics,
    x0: 80, x1: 230, press: 208, head: 181, top: 50.56, quietest: 0.15, second: 'muffler', muted: S => S.pedal.muffler > 0.8 ? 'muffler' : '',
    pedals: [
      ['soft', 'Soft', 'ArrowLeft', '\u2190', 'Soft: the hammer starts closer, so it is slower.'],
      ['muffler', 'Muffler', 'ArrowDown', '\u2193', 'Muffler: a felt comes down over the strings.'],
      ['sustain', 'Sustain', 'ArrowRight', '\u2192', 'Sustain: a rod holds the damper off the strings.']
    ],
    parts: ['key', 'wippen', 'jack', 'hammer', 'damper', 'frame', 'rest_rail', 'muffler', 'damper_rod'], bends: ['strings', 'spring', 'strap'],
    views: {
      Whole: { at: [-32, 178, 0], from: [0.42, 0.3, 0.86], w: 600, h: 405 },
      Action: { at: [-160, 208, 0], from: [0.36, 0.2, 0.91], w: 250, h: 330 },
      Side: { at: [-52, 163, 0], from: [0, 0.02, 1], w: 620, h: 411 }
    },
    scene(THREE, group) {
      const D = root.UPRIGHT_DATA, PV = D.pivots, SP = D.jack_spring, ST = D.strap, A0 = D.rest[0], CR = D.surfaces.crown, X = root.UprightPhysics.STRING_X * 1e3, COILS = 6, CN = COILS * 12 + 1, RN = 17, HIT = 291, LOW = 150, TALL = 372, PED = root.UprightPhysics.PEDALS;
      const line = n => [...Array(n)].map(() => new THREE.Vector3()), str = line(SN), coil = line(CN), w3 = wires(THREE), mat = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5 });
      const strings = [0, 1, 2].map(() => tube(THREE, SN, WIRE_R, 8, w3.steel)), spring = tube(THREE, CN, 0.35, 6, mat('#ffe08a')), strap = tube(THREE, RN, 0.7, 6, mat('#e8a33d')); group.add(...strings, spring, strap); this.wires = [...strings.map(mesh => ({ mesh, as: 'string' })), { mesh: spring, as: 'spring' }, { mesh: strap, as: 'strap' }];
      const strapLine = [0, 1, 2].map(() => new THREE.Vector3()), curve = new THREE.CatmullRomCurve3(strapLine);
      return (body, q, da, ringing, now, sustain = 0, muffler = 0, soft = 0) => {
        const W = PV.wippen, H = PV.hammer, at = (o, a, p) => { const r = turn(a, ...p); return [o[0] + r[0], o[1] + r[1]]; }, J = at(W, q[1], PV.jack_on_wippen);
        put(body.key, ...PV.key, q[0] - A0); put(body.wippen, ...W, q[1]); put(body.jack, ...J, q[2]); put(body.hammer, ...H, q[3]); put(body.damper, ...PV.damper, q[4]);
        put(body.rest_rail, ...H, soft * PED.rail); put(body.damper_rod, PED.axle[0] * 1e3, PED.axle[1] * 1e3, sustain * PED.swing);
        // jack spring: a coil between the wippen and the toe of the jack
        const a = at(W, q[1], SP.on_wippen), b = at(J, q[2], SP.on_jack); coil.forEach((p, i) => { const u = i / (CN - 1), g = 2 * Math.PI * COILS * u; p.set(a[0] + (b[0] - a[0]) * u + 2.6 * Math.cos(g), a[1] + (b[1] - a[1]) * u, 2.6 * Math.sin(g)); }); spring.follow(coil);
        // bridle strap: hangs loose, or pulled straight
        const c = at(W, q[1], ST.on_wippen), d = at(H, q[3], ST.on_hammer), sag = Math.sqrt(Math.max(0, ST.l0 ** 2 - (d[0] - c[0]) ** 2 - (d[1] - c[1]) ** 2)) * 0.6;
        strapLine[0].set(c[0], c[1], 3.4); strapLine[1].set((c[0] + d[0]) / 2 + sag * 0.25, (c[1] + d[1]) / 2 - sag * 0.3, 3.4); strapLine[2].set(d[0], d[1], 3.4); strap.follow(curve.getPoints(RN - 1));
        // strings: pushed back by the hammer, through the felt if it is down, then swinging
        const push = Math.max(0, X + (muffler > 0.8 ? PED.felt * 1e3 : 0) - (H[0] + turn(q[3], ...CR.p)[0] - CR.r)), s = w3.swing(ringing, now); put(body.muffler, -push, -muffler * PED.fall * 1e3, 0);
        strings.forEach((m, k) => { str.forEach((p, i) => { const u = i / (SN - 1), y = LOW + (TALL - LOW) * u, h = y < HIT ? (y - LOW) / (HIT - LOW) : (TALL - y) / (TALL - HIT); p.set(X - WIRE_R - push * h - s * Math.sin(Math.PI * u), y, (k - 1) * 4.2); }); m.follow(str); });
        w3.glow(ringing); return 0;
      };
    }
  };
  root.ActionPianos = { grand, upright };
})(window);
