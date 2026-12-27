// Names of the parts: a label for each, placed in free space around the mechanism, with a line to its part.
(function (root) {
  // name, body, point on the body (mm, in the frame of that part), last: z when seen from the other side, if not the opposite
  const LISTS = { grand: [
    ['Hammer felt', 'hammer', -141, 32, 5], ['Hammer moulding', 'hammer', -133, 10, 5], ['Hammer tail', 'hammer', -129, -17, 5], ['Hammer shank', 'hammer', -80, 0, 3], ['Knuckle', 'hammer', -17, -9, 5],
    ['Hammer flange', 'action_frame', -66, 118, 5], ['Drop screw', 'action_frame', -84.3, 126, 0], ['Hammer rail', 'action_frame', -50, 105, 22], ['Let-off rail', 'action_frame', -50, 88, 22], ['Let-off button', 'action_frame', -58, 74, 4],
    ['Repetition lever', 'lever', -20, 0, 5], ['Lever button', 'lever', -36, -9, 4], ['Jack', 'jack', 1, 18, 2], ['Jack button', 'jack', -9, 30, 4], ['Jack toe', 'jack', 24.5, -5, 2],
    ['Wippen', 'wippen', 26, -4, 5], ['Wippen heel', 'wippen', 60, -20, 5], ['Spoon', 'wippen', 74.6, 21, 2], ['Spring', 'wippen', 54, 15, 3.4], ['Wippen flange', 'action_frame', -170, 41.5, 5], ['Wippen rail', 'action_frame', -164, 33, 22],
    ['Capstan', 'key', -118.4, 29, 4], ['Backcheck', 'key', -227, 74, 5], ['Key', 'key', 70, 12, 6], ['Keytop', 'key', 150, 26, 0], ['Key button', 'key', 12, 30, 5], ['Lead weights', 'key', 150, 12.3, 6.3], ['Hammer rest', 'action_frame', -190, 78, 22],
    ['Balance rail', 'action_frame', 0, -18, 22], ['Back rail', 'action_frame', -206, -15, 22], ['Front rail', 'action_frame', 217, -18, 22], ['Strings', 'frame', -80, 171.1, 4.2],
    ['Damper', 'damper', -254, 184, 5], ['Damper felt', 'damper', -241, 173.5, 5], ['Damper wire', 'damper', -254, 105, 6.85], ['Damper guide', 'frame', -248, 152, 22], ['Damper lever', 'damper_lever', 45, 0, 4.5], ['Damper stop rail', 'frame', -313, 43, 22],
    ['Damper tray', 'damper_tray', -269, 17, 22], ['Sostenuto rod', 'sostenuto', 0, 0, 22], ['Damper tab', 'damper_tab', 5, 0, 4]
  ], upright: [
    ['Hammer felt', 'hammer', -38, 129, 5.2], ['Hammer moulding', 'hammer', 8, 129, 5.2], ['Hammer shank', 'hammer', 2.9, 75, 2.9], ['Butt', 'hammer', 6, 25, 5], ['Butt cushion', 'hammer', 18, 13, 5], ['Catcher', 'hammer', 43.5, 22, 5], ['Bridle strap', 'hammer', 45, 9, 3.4],
    ['Damper', 'damper', -15.8, 104, 6], ['Damper felt', 'damper', -24, 81, 5.9], ['Damper wire', 'damper', 0, 68, 0.9], ['Damper lever', 'damper', 1, 24, 4.2], ['Damper tail', 'damper', 0, -42, 4.2],
    ['Jack', 'jack', 0.5, 46, 4], ['Jack toe', 'jack', 15, 5, 4], ['Jack spring', 'wippen', 46, 9, 2.6], ['Wippen', 'wippen', 16, 0, 5], ['Wippen heel', 'wippen', 50, -12, 5], ['Spoon', 'wippen', -11.5, 30, 3.5], ['Backcheck', 'wippen', 77, 84, 5], ['Bridle wire', 'wippen', 65, 22, 4.1],
    ['Capstan', 'key', -149.8, 36, 5], ['Key', 'key', 60, 11, 6.2], ['Keytop', 'key', 140, 25.1, 0], ['Key button', 'key', 2, 29, 5.5],
    ['Action rail', 'frame', -192, 131, 22], ['Wippen flange', 'frame', -191.5, 104, 5], ['Hammer flange', 'frame', -186.5, 148, 5], ['Damper flange', 'frame', -205.2, 156, 4.5], ['Jack stop rail', 'frame', -154.5, 146, 22], ['Let-off rail', 'frame', -145, 129.5, 22], ['Let-off button', 'frame', -144.6, 114, 4],
    ['Hammer rest rail', 'rest_rail', 64.5, 76.2, 6, -22], ['Muffler felt', 'muffler', -235.6, 325, 14], ['Muffler rail', 'muffler', -229, 353, 22], ['Damper rod', 'damper_rod', -1.5, -9, 22], ['Strings', 'frame', -238.5, 186, 4.2], ['Balance rail', 'frame', 4, 12, 22], ['Back rail', 'frame', -160, 14, 22], ['Front rail', 'frame', 210, 11, 22]
  ] };
  const NS = 'http://www.w3.org/2000/svg', LH = 15, CELL = 18, DIRS = 20, RADII = [22, 38, 58, 82, 110, 145, 185, 230];
  function create(svg, body, THREE, piano = 'grand') {
    const items = LISTS[piano].map(([text, b, x, y, z, back]) => {
      const g = document.createElementNS(NS, 'g'), line = document.createElementNS(NS, 'path'), dot = document.createElementNS(NS, 'circle'), t = document.createElementNS(NS, 'text');
      dot.setAttribute('r', 1.8); t.textContent = text; g.append(line, dot, t); svg.append(g);
      return { g, line, dot, t, b: body[b], p: new THREE.Vector3(x / 1e3, y / 1e3, z / 1e3), w: 0, ax: 0, ay: 0, seen: false, clear: true, z: z / 1e3, back: back === undefined ? -z / 1e3 : back / 1e3, fixed: ['Damper wire', 'Spring', 'Bridle strap', 'Bridle wire'].includes(text), pick: -1, dx: 0, dy: 0, tx: 0, ty: 0, fresh: true };
    });
    // points spread over the surface of the parts, to know which places of the screen are taken
    const cloud = []; {
      const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
      for (const k in body) body[k].traverse(o => {
        if (!o.isMesh || !o.visible) return; const pos = o.geometry.attributes.position, ix = o.geometry.index;
        for (let i = 0; i < ix.count; i += 3) {
          a.fromBufferAttribute(pos, ix.getX(i)); b.fromBufferAttribute(pos, ix.getX(i + 1)).sub(a); c.fromBufferAttribute(pos, ix.getX(i + 2)).sub(a);
          const m = Math.min(60, Math.ceil(new THREE.Vector3().crossVectors(b, c).length() * 1e6 / 2 / 90));      // one point for 90 square mm
          for (let j = 0; j < m; j++) { let u = (j * 0.7548777 + 0.31) % 1, v = (j * 0.5698403 + 0.17) % 1; if (u + v > 1) { u = 1 - u; v = 1 - v; } cloud.push({ o: body[k], p: a.clone().addScaledVector(b, u).addScaledVector(c, v) }); }
        }
      });
    }
    const v = new THREE.Vector3(); let W = 1, H = 1;
    const cross = (a, b, c, d, e, f, g, h) => { const s = (x1, y1, x2, y2, x, y) => (x2 - x1) * (y - y1) - (y2 - y1) * (x - x1); return s(a, b, c, d, e, f) * s(a, b, c, d, g, h) < 0 && s(e, f, g, h, a, b) * s(e, f, g, h, c, d) < 0; };
    function anchors(camera) {
      for (const n of items) { v.copy(n.p); n.b.localToWorld(v).project(camera); n.ax = (v.x + 1) / 2 * W; n.ay = (1 - v.y) / 2 * H; n.seen = v.z < 1 && n.ax > 4 && n.ax < W - 4 && n.ay > 4 && n.ay < H - 4; }
    }
    // is the part in sight, or behind another one? A few labels at a time, the camera has usually moved again by then
    const ray = new THREE.Raycaster(); ray.layers.enable(1); const meshes = [], eye = new THREE.Vector3(), NEAR = 14; let next = items.length;
    for (const k in body) body[k].traverse(o => { if (o.isMesh && o.visible) meshes.push(o); });
    function face(camera) { const side = camera.position.z < 0 ? -1 : 1; for (const n of items) if (!n.fixed) n.p.z = side < 0 ? n.back : n.z; next = 0; }      // the names go to the side we look at
    function look(camera, count) {                      // returns true if a label must appear or disappear
      let change = false;
      for (; next < items.length && count > 0; next++, count--) {
        const n = items[next]; v.copy(n.p); n.b.localToWorld(v); eye.copy(camera.position); ray.set(eye, v.clone().sub(eye).normalize()); ray.far = eye.distanceTo(v) + 1;
        const hit = ray.intersectObjects(meshes, false)[0], clear = !hit || hit.point.distanceTo(v) < NEAR;
        if (clear !== n.clear) { n.clear = clear; change = true; }
      }
      return change;
    }
    // chooses a place for every label: free, near its part, without crossing lines, and stable while turning
    function arrange(camera, taken) {
      W = innerWidth; H = innerHeight; anchors(camera); for (const n of items) { n.sx = n.lx = n.ax; n.sy = n.ly = n.ay; }
      const cols = Math.ceil(W / CELL) + 1, grid = new Uint8Array(cols * (Math.ceil(H / CELL) + 1));
      for (const c of cloud) { v.copy(c.p); c.o.localToWorld(v).project(camera); const x = (v.x + 1) / 2 * W, y = (1 - v.y) / 2 * H; if (x >= 0 && x < W && y >= 0 && y < H) grid[Math.floor(y / CELL) * cols + Math.floor(x / CELL)] = 1; }
      const live = items.filter(n => n.seen && n.clear), put = [];
      for (const n of live) {
        if (!n.w) n.w = n.t.getComputedTextLength() + 6;
        let best = 1e9, bi = 0, bx = 0, by = 0;
        for (let i = 0; i < DIRS * RADII.length; i++) {
          const a = 2 * Math.PI * (i % DIRS) / DIRS, r = RADII[Math.floor(i / DIRS)], ca = Math.cos(a), x = n.ax + ca * (r + n.w / 2), y = n.ay + Math.sin(a) * r;
          const x0 = x - n.w / 2, x1 = x + n.w / 2, y0 = y - LH / 2, y1 = y + LH / 2; if (x0 < 6 || x1 > W - 6 || y0 < 6 || y1 > H - 6) continue;
          let cost = r * 0.45 - (i === n.pick ? 30 : 0); if (cost > best) continue;
          for (const t of taken) if (x0 < t.right + 6 && x1 > t.left - 6 && y0 < t.bottom + 6 && y1 > t.top - 6) cost += 600;
          for (let gy = Math.floor(y0 / CELL); gy <= Math.floor(y1 / CELL); gy++) for (let gx = Math.floor(x0 / CELL); gx <= Math.floor(x1 / CELL); gx++) if (grid[gy * cols + gx]) cost += 14;
          const ex = x - ca * n.w / 2; if (cost > best) continue;
          for (const m of live) if (m !== n && m.ax > x0 - 3 && m.ax < x1 + 3 && m.ay > y0 - 3 && m.ay < y1 + 3) cost += 40;
          for (const m of put) {
            if (x0 < m.x1 + 5 && x1 > m.x0 - 5 && y0 < m.y1 + 2 && y1 > m.y0 - 2) cost += 900;
            if (cross(n.ax, n.ay, ex, y, m.ax, m.ay, m.ex, m.y)) cost += 70;
            if (cross(n.ax, n.ay, ex, y, m.x0, m.y, m.x1, m.y) || cross(m.ax, m.ay, m.ex, m.y, x0, y, x1, y)) cost += 90;
          }
          if (cost < best) { best = cost; bi = i; bx = x; by = y; }
        }
        n.hidden = best > 550; n.pick = bi; n.tx = bx - n.ax; n.ty = by - n.ay; if (n.fresh) { n.dx = n.tx; n.dy = n.ty; n.fresh = false; }
        if (!n.hidden) put.push({ ax: n.ax, ay: n.ay, ex: bx - Math.cos(2 * Math.PI * (bi % DIRS) / DIRS) * n.w / 2, y: by, x0: bx - n.w / 2, x1: bx + n.w / 2, y0: by - LH / 2, y1: by + LH / 2 });
      }
    }
    // true when the parts have moved away from where the labels were arranged, and have slowed down
    function settled(camera) {
      let far = 0, step = 0; anchors(camera);
      for (const n of items) { if (!n.seen || !n.clear) continue; far = Math.max(far, Math.hypot(n.ax - n.sx, n.ay - n.sy)); step = Math.max(step, Math.hypot(n.ax - n.lx, n.ay - n.ly)); n.lx = n.ax; n.ly = n.ay; }
      return far > 8 && step < 0.6;
    }
    // draws; returns true while labels are still gliding to their place
    function draw(camera, quick) {
      anchors(camera); let moving = false;
      for (const n of items) {
        const off = !n.seen || !n.clear || n.hidden; n.g.style.display = off ? 'none' : ''; if (off) { n.fresh = true; continue; }
        const k = quick ? 1 : 0.22; n.dx += (n.tx - n.dx) * k; n.dy += (n.ty - n.dy) * k; if (Math.abs(n.tx - n.dx) + Math.abs(n.ty - n.dy) > 0.5) moving = true;
        const x = n.ax + n.dx, y = n.ay + n.dy, h = n.w / 2, ex = Math.abs(n.dx) < h ? n.ax + n.dx * 0.6 : x - Math.sign(n.dx) * h, ey = Math.abs(n.dx) < h ? y - Math.sign(n.dy) * LH / 2 : y;
        n.line.setAttribute('d', `M${n.ax.toFixed(1)} ${n.ay.toFixed(1)}L${ex.toFixed(1)} ${ey.toFixed(1)}`); n.dot.setAttribute('cx', n.ax.toFixed(1)); n.dot.setAttribute('cy', n.ay.toFixed(1)); n.t.setAttribute('x', x.toFixed(1)); n.t.setAttribute('y', (y + 4).toFixed(1));
      }
      return moving;
    }
    return { arrange, settled, draw, face, look, items, busy: () => next < items.length };
  }
  root.ActionNames = { create };
})(window);
