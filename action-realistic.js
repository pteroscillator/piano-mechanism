// The realistic look: wood, felt, leather and metal computed point by point inside the parts (no image files),
// a studio reflected in the metal, one main light with shadows. Lengths in mm.
(function (root) {
  const NOISE = `
    varying vec3 vP; varying vec3 vO; varying float vU; float gH, gR;
    float h31(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
    float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
      return mix(mix(mix(h31(i), h31(i + vec3(1, 0, 0)), f.x), mix(h31(i + vec3(0, 1, 0)), h31(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h31(i + vec3(0, 0, 1)), h31(i + vec3(1, 0, 1)), f.x), mix(h31(i + vec3(0, 1, 1)), h31(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
    // a detail of this size (mm) fades away when it gets smaller than a pixel
    float seen(float size) { return clamp(size / max(1e-4, length(fwidth(vP))) - .7, 0., 1.); }
    // wood is solid: growth rings around a heart outside the part, fibres along the grain, so the ends show rings by themselves
    vec3 wood(vec3 light, vec3 dark, float ring, float late, float fibre, float pore, float fleck) {
      float ax = floor(vU), seed = fract(vU) * 1.11; vec3 q = ax < .5 ? vP : ax < 1.5 ? vP.yzx : vP.zxy, no = abs(ax < .5 ? vO : ax < 1.5 ? vO.yzx : vO.zxy);
      // the rings cross the faces at an angle: straight lines on every side, as in wood chosen for a piano
      float a = 1.5708 * floor(seed * 12.) + .785 + (fract(seed * 17.) - .5) * .8; vec2 heart = vec2(cos(a), sin(a)) * (150. + 90. * fract(seed * 7.3)); vec3 s = q + vec3(seed * 911., seed * 373., seed * 577.);
      vec2 c = q.yz - heart + (vec2(n3(vec3(s.x * .011, s.y * .02, 3.)), n3(vec3(s.x * .011, 9., s.z * .02))) - .5) * 5. + (vec2(n3(vec3(s.x * .06, 1., 2.)), n3(vec3(s.x * .06, 5., 2.))) - .5) * .7;
      float r = length(c) / ring, k = floor(r), f = fract(r), own = h31(vec3(k, seed * 50., 1.)), w = fwidth(r);
      float line = smoothstep(.25, .93, f) * (1. - smoothstep(.95, 1., f)); line = mix(line, .36, clamp(w * 1.6 - .3, 0., 1.)) * (.55 + .7 * own);
      float end = smoothstep(.55, .9, no.x), fib = mix(n3(vec3(s.x * .11, s.yz * 3.2)), .5, 1. - seen(.35)) * .6 + n3(vec3(s.x * .035, s.yz * .9)) * .4;
      float por = smoothstep(.70, .86, n3(vec3(s.x * .22, s.yz * 5.5))) * seen(.2), fl = smoothstep(.70, .80, n3(vec3(s.x * .55, s.y * 1.1, s.z * 3.4))) * seen(.4) * (1. - end), cloud = n3(s * vec3(.02, .07, .07));
      vec3 col = mix(light, dark, clamp(line * late + (fib - .5) * fibre + por * pore + fl * fleck + (cloud - .5) * .22, 0., 1.));
      col *= mix(1., .74 + .12 * fib, end) * (.84 + .24 * fract(seed * 13.7)); gH = (fib * .05 - por * .05) * (1. - end * .4) + line * .006; gR = .56 + .1 * line + .2 * end + .08 * fib; return col;
    }
    // pressed wool: fine tangled fibres in soft clouds
    float hair(vec3 p) { float v = 1. - abs(2. * n3(p) - 1.); return v * v * v; }
    float wool(float size) { vec3 p = vP / size, w = vec3(n3(p * .35), n3(p * .35 + 17.), n3(p * .35 + 31.)) * 5.; float a = hair(p * vec3(.5, 1.9, 1.7) + w), b = hair(p * vec3(1.8, .5, 1.9) - w.yzx), c = hair(p * vec3(1.9, 1.8, .5) + w.zxy); return mix(.36, max(a, max(b, c)) * .75 + .12 * n3(p * .5), seen(size * .5)); }
  `;
  // colour in `c` (linear), height in gH (mm), roughness in gR
  const LOOK = {
    spruce: { fuzz: 0, code: 'c = wood(vec3(.76, .55, .32), vec3(.47, .245, .09), 1.05, .62, .22, 0., .03);' },
    maple: { code: 'c = wood(vec3(.66, .425, .235), vec3(.34, .165, .07), 1.9, .30, .30, .04, .10);' },
    beech: { code: 'c = wood(vec3(.36, .185, .085), vec3(.13, .055, .022), 2.3, .26, .40, .22, .42);' },
    mahogany: { code: 'c = wood(vec3(.215, .078, .038), vec3(.062, .019, .010), 3.4, .22, .55, .62, .0);' },
    ebony: { code: 'c = vec3(.012, .011, .010); gR = .20 + .05 * n3(vP * .6); gH = n3(vP * vec3(.05, .4, .4)) * .02;' },
    ivory: { code: 'c = vec3(.76, .725, .64); gR = .13 + .04 * n3(vP * .2); gH = 0.;' },
    hammerfelt: { fuzz: .30, code: `float f = wool(.42), g = n3(vP * .16) * .6 + n3(vP * .5) * .4; c = mix(vec3(.60, .54, .43), vec3(.80, .755, .655), f * .45 + g * .55); gH = f * .075 + g * .10; gR = 1.;
      // the strings have left their marks at the tip of a played hammer
      float tip = 1. - smoothstep(1.5, 7., distance(vP.xy, TIP)), m = 0.; for (int i = -1; i < 2; i++) m += 1. - smoothstep(.35, .95, abs(vP.z - float(i) * 4.2)); c *= 1. - .42 * m * tip; gH -= .35 * m * tip;` },
    wool: { fuzz: .32, code: 'float f = wool(.42), g = n3(vP * .4); c = mix(vec3(.62, .59, .51), vec3(.82, .79, .71), f * .5 + g * .5); gH = f * .08 + g * .08; gR = 1.;' },
    red: { fuzz: .22, code: 'float f = wool(.36), g = n3(vP * .6); c = mix(vec3(.115, .006, .009), vec3(.30, .017, .020), f * .6 + g * .4); gH = f * .045 + g * .05; gR = 1.;' },
    green: { fuzz: .20, code: 'float f = wool(.36), g = n3(vP * .6); c = mix(vec3(.010, .050, .022), vec3(.032, .125, .055), f * .6 + g * .4); gH = f * .045 + g * .05; gR = 1.;' },
    buckskin: { fuzz: .20, code: 'float a = n3(vP * 4.) * seen(.25), b = n3(vP * .55), k = wool(.3); c = mix(vec3(.30, .135, .050), vec3(.50, .265, .115), b * .55 + k * .45) * (.94 + .1 * a); gH = k * .05; gR = .96;' },
    steel: { metal: 1, code: 'float a = n3(vP * vec3(3., .5, 3.)); c = vec3(.62, .62, .625) * (.94 + .1 * a); gR = .19 + .09 * a; gH = 0.;' },
    brass: { metal: 1, code: 'float a = n3(vP * vec3(.8, 4., .8)), b = n3(vP * .35); c = mix(vec3(.80, .50, .17), vec3(.62, .36, .12), b * .5) * (.92 + .1 * a); gR = .17 + .09 * a + .10 * b; gH = 0.;' },
    lead: { metal: .55, code: 'float a = n3(vP * 1.3), b = n3(vP * 4.); c = mix(vec3(.13, .135, .145), vec3(.24, .245, .255), a); gR = .58 + .2 * b; gH = (a * .10 + b * .05);' }
  };
  function create(THREE, renderer) {
    const mats = {};
    // the studio, seen only as a reflection: a dark room, a large light above, two at the sides
    const room = new THREE.Scene(), lamp = (w, h, x, y, z, i, tint = [1, 1, 1]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(tint[0] * i, tint[1] * i, tint[2] * i), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); };
    room.add(new THREE.Mesh(new THREE.SphereGeometry(30, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.035, 0.034, 0.033), side: THREE.BackSide })));
    lamp(13, 7, 3, 13, 6, 11, [1, 0.96, 0.9]); lamp(2.6, 13, 14, 2, 8, 9, [1, 0.95, 0.88]); lamp(3, 12, -14, 4, 5, 6, [0.84, 0.92, 1]); lamp(12, 2, 0, 5, -15, 5); lamp(8, 1.6, -2, -3, 14, 1.6, [1, 0.92, 0.82]); lamp(26, 26, 0, -13, 0, 0.16, [1, 0.8, 0.62]);
    const gen = new THREE.PMREMGenerator(renderer), env = gen.fromScene(room, 0.015, 0.1, 100).texture; gen.dispose();
    function material(name, tip) {
      const id = name + (tip || ''); if (mats[id]) return mats[id]; const L = LOOK[name], m = mats[id] = new THREE.MeshStandardMaterial({ color: '#fff', metalness: L.metal || 0, roughness: 0.6, envMap: env, envMapIntensity: L.metal ? 1.0 : 0.55 }); m.name = id;
      m.onBeforeCompile = s => {
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP; varying vec3 vO; varying float vU;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position * 1e3; vO = normal; vU = uv.x;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + NOISE + (tip ? `\n#define TIP vec2(${tip})\n` : ''))
          .replace('#include <color_fragment>', `{ vec3 c; gH = 0.; gR = .6; ${L.code} diffuseColor.rgb = c; }`)
          .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(gR, .08, 1.);')
          .replace('#include <normal_fragment_maps>', L.metal === 1 || name === 'ivory' ? '' : `{ vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), a = cross(sy, normal), b = cross(normal, sx); float d = dot(sx, a); vec3 g = sign(d) * (dFdx(gH) * a + dFdy(gH) * b); normal = normalize(abs(d) * normal - g * .8); }`)
          .replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );', (L.fuzz ? `float rim = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.); outgoingLight += rim * ${L.fuzz.toFixed(2)} * diffuseColor.rgb * (.3 + reflectedLight.directDiffuse + reflectedLight.indirectDiffuse);` : '') + 'gl_FragColor = vec4( outgoingLight, diffuseColor.a );');
      };
      m.customProgramCacheKey = () => 'real-' + id; return m;
    }
    // light: the lamp above in front casts the shadows, a cool one from behind draws the edges
    const lights = new THREE.Group(), key = new THREE.DirectionalLight(0xffeed8, 2.3), back = new THREE.DirectionalLight(0xdce8ff, 0.7), sky = new THREE.HemisphereLight(0xf4f6ff, 0x3a2c20, 0.10);
    key.position.set(210, 620, 430); back.position.set(-420, 260, -380); lights.add(key, key.target, back, sky);
    key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.normalBias = 0.35; key.shadow.bias = -0.0006; key.shadow.radius = 2.5; const C = key.shadow.camera; C.near = 200; C.far = 1300;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const wire = name => { const id = 'wire-' + name; if (!mats[id]) mats[id] = new THREE.MeshStandardMaterial({ envMap: env, ...{ string: { color: '#b9bcc2', metalness: 1, roughness: 0.22 }, spring: { color: '#c98a4a', metalness: 1, roughness: 0.3 }, strap: { color: '#b9a684', metalness: 0, roughness: 0.95, envMapIntensity: 0.6 } }[name] }); return mats[id]; };
    // m: a piano, scene: its realistic model. Its parts are hung on the moving parts of the scheme
    function dress(m, scene) {
      m.real = []; m.flat = [];
      for (const k in m.body) {
        m.body[k].traverse(o => { if (o.isMesh) m.flat.push(o); }); const src = scene.getObjectByName(k), list = []; src.traverse(o => { if (o.isMesh) list.push(o); });
        for (const o of list) { const q = new THREE.Mesh(o.geometry, material(o.material.name, o.material.name === 'hammerfelt' ? m.tip : '')); q.castShadow = q.receiveShadow = true; m.body[k].add(q); m.real.push(q); }
      }
    }
    function show(m, on) {
      for (const o of m.real || []) o.visible = on; for (const o of m.flat || []) o.layers.set(on ? 1 : 0);      // another layer, not `visible`: the realistic parts hang on these ones
     
      for (const w of m.wires) { w.flat = w.flat || w.mesh.material; w.mesh.material = on ? wire(w.as) : w.flat; w.mesh.castShadow = w.mesh.receiveShadow = true; }
      const b = m.frame; Object.assign(C, { left: -b.r, right: b.r, top: b.r, bottom: -b.r }); C.updateProjectionMatrix(); key.target.position.set(...b.at); key.position.set(b.at[0] + 210, b.at[1] + 620, b.at[2] + 430);
      lights.visible = on; renderer.toneMapping = on ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping; renderer.toneMappingExposure = 0.56;
    }
    return { lights, dress, show };
  }
  root.ActionRealistic = { create };
})(window);
