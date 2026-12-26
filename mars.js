// The Mars world: a dusk sky, a desert, rocks, small bases and blowing dust.
// Everything is drawn in shaders and needs no pictures or downloads.
(function (root) {
  "use strict";
  // Rocks repeat every LOOP units, from FAR ahead to behind the camera.
  const LOOP = 160, FAR = -126, GROUND = -8.6;
  // x, z, width, depth, height, kind
  const rocks = [
    [-16.4, -6, 7, 8, 15, "mesa"],
    [17, -19, 6, 6, 19, "spire"],
    [-15.4, -34, 5, 5, 21, "spire"],
    [21, -44, 17, 5, 17, "arch"],
    [-18, -58, 10, 9, 14, "mesa"],
    [16.2, -72, 6.4, 7, 13, "mesa"],
    [-21, -84, 17, 5, 20, "arch"],
    [17.4, -98, 7, 7, 22, "spire"],
    [-16.4, -110, 7, 8, 17, "mesa"],
    [18, 10, 9, 9, 16, "mesa"],
    [-17, 20, 6, 6, 18, "spire"],
    [-32, -24, 15, 13, 24, "mesa"],
    [33, -62, 16, 14, 27, "mesa"],
    [-34, -100, 13, 12, 29, "mesa"],
    [34, -8, 13, 12, 22, "mesa"],
    [31, -112, 9, 9, 30, "spire"],
    [-52, -56, 20, 16, 33, "mesa"],
    [54, -90, 22, 18, 36, "mesa"],
  ];
  // Bases stand in the gaps between the rocks: x, z, dome size
  const bases = [
    [14.2, -31, 3.4],
    [-13.8, -45, 3],
    [15, -84.5, 3.6],
    [-14, -97, 3.2],
    [-13.4, 8, 3],
  ];

  function make(THREE, { lowMemory }) {
    const group = new THREE.Group(); // turns with the horizon
    const weather = new THREE.Group();
    group.visible = weather.visible = false;
    const clock = { value: 0 }, travel = { value: 0 }, pace = { value: 0 }, moved = { value: 0 };
    const noise = `
      float rand(vec2 p) {
        vec3 q = fract(vec3(p.xyx) * .1031);
        q += dot(q, q.yzx + 33.33);
        return fract((q.x + q.y) * q.z);
      }
      // Smooth noise that repeats every "turn" cells along y.
      float soft(vec2 p, float turn) {
        vec2 i = floor(p), f = p - i;
        f *= f * (3. - 2. * f);
        float a = mod(i.y, turn), b = mod(i.y + 1., turn);
        return mix(mix(rand(vec2(i.x, a)), rand(vec2(i.x + 1., a)), f.x),
                   mix(rand(vec2(i.x, b)), rand(vec2(i.x + 1., b)), f.x), f.y);
      }`;
    const dusk = `
      const vec3 HAZE = vec3(.60, .30, .19);
      const vec3 BLUE = vec3(.42, .68, 1.);
      const vec3 SUN = vec3(-.128, .062, -.99);`;

    // ---------- sky ----------
    // Fine dust turns the sky red and leaves the light round the sun blue.
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(126, 32, 20),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        vertexShader: `
          varying vec3 way;
          void main() {
            way = position;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
          }`,
        fragmentShader: `
          varying vec3 way;
          ${noise}
          ${dusk}
          // A rough moon, lit from the sun's side.
          vec4 moon(vec3 d, vec3 at, float size, float rough) {
            if (dot(d, at) < 1. - size * size) return vec4(0.);
            vec3 right = normalize(cross(at, vec3(0., 1., 0.)));
            vec2 p = vec2(dot(d, right), dot(d, cross(right, at))) / size;
            float turn = atan(p.y, p.x);
            float edge = 1. - rough * (.5 + .5 * sin(turn * 2. + .6)) - rough * .4 * sin(turn * 5.);
            float r = length(p) / edge;
            float body = (1. - smoothstep(.94, 1.02, r)) * step(0., dot(d, at));
            vec3 n = vec3(p / edge, sqrt(max(0., 1. - r * r)));
            float light = max(0., dot(n, normalize(vec3(-.75, -.45, .5))));
            float pits = soft(p * 3.2 + 7., 99.) * .6 + soft(p * 7. + 3., 99.) * .4;
            return vec4(vec3(.72, .55, .46) * (.16 + light) * (.6 + .6 * pits), body);
          }
          void main() {
            vec3 d = normalize(way);
            float h = d.y, a = atan(d.x, -d.z);
            vec3 c = mix(vec3(.80, .43, .25), vec3(.43, .17, .13), smoothstep(-.02, .26, h));
            c = mix(c, vec3(.10, .035, .06), smoothstep(.18, .72, h));
            // Thin bands of dust along the horizon.
            float bands = soft(vec2(a * 3., h * 26.), 999.) * .6 + soft(vec2(a * 7., h * 60.), 999.) * .4;
            c *= 1. + (bands - .5) * .34 * (1. - smoothstep(.05, .5, h));
            float off = acos(clamp(dot(d, normalize(SUN)), -1., 1.));
            c = mix(c, BLUE * .92, .84 * exp(-off * off * 26.));
            c += BLUE * .30 * exp(-off * 5.5);
            c = mix(c, vec3(.96, .99, 1.), 1. - smoothstep(.021, .027, off));
            // Stars, and Earth with its Moon.
            vec2 grid = vec2(a, h) * 64., cell = floor(grid);
            float star = rand(cell);
            vec2 spot = vec2(rand(cell + 3.), rand(cell + 9.)) * .7 + .15;
            c += vec3(1., .9, .85) * step(.93, star) * (1. - smoothstep(.02, .10, length(grid - cell - spot)))
              * smoothstep(.22, .55, h) * (star - .9) * 9.;
            float earth = length(vec2(a + .165, h - .40)), luna = length(vec2(a + .148, h - .409));
            c += vec3(.45, .75, 1.) * (exp(-earth * earth * 90000.) * 1.6 + exp(-earth * 75.) * .22);
            c += vec3(.8) * exp(-luna * luna * 500000.);
            vec4 phobos = moon(d, normalize(vec3(.20, .345, -.92)), .046, .16);
            c = mix(c, phobos.rgb + c * .22, phobos.a);
            vec4 deimos = moon(d, normalize(vec3(.045, .49, -.87)), .012, .10);
            c = mix(c, deimos.rgb + c * .3, deimos.a);
            // A wide old volcano, then a nearer line of hills.
            float volcano = .115 * (1. - smoothstep(.02, .34, abs(a - .12)))
              - .010 * (1. - smoothstep(.015, .03, abs(a - .12)));
            float far = max(volcano, .018 + .022 * soft(vec2(a * 9. + 4., 0.), 999.));
            float hills = .004 + .040 * soft(vec2(a * 14., 5.), 999.) + .010 * soft(vec2(a * 47., 9.), 999.);
            c = mix(c, mix(vec3(.52, .25, .17), BLUE * .55, .35 * exp(-off * 5.)), 1. - smoothstep(-.0015, .0015, h - far));
            c = mix(c, vec3(.36, .15, .10), 1. - smoothstep(-.0015, .0015, h - hills));
            c = mix(c, HAZE, 1. - smoothstep(-.03, .012, h));
            gl_FragColor = vec4(c, 1.);
          }`,
      }),
    );
    // After the rail and the desert, so covered parts cost nothing.
    sky.renderOrder = 2;
    group.add(sky);

    // ---------- desert ----------
    const desert = new THREE.Mesh(
      new THREE.PlaneGeometry(280, 280),
      new THREE.ShaderMaterial({
        uniforms: { travel },
        vertexShader: `
          varying vec3 at, eye;
          void main() {
            vec4 p = modelMatrix * vec4(position, 1.);
            at = vec3(position.x, 0., -position.y - 60.);
            p = viewMatrix * p;
            eye = p.xyz;
            gl_Position = projectionMatrix * p;
          }`,
        fragmentShader: `
          uniform float travel;
          varying vec3 at, eye;
          ${noise}
          ${dusk}
          // One old crater in some of the 40-unit squares.
          float crater(vec2 q) {
            vec2 i = floor(q / 40.);
            i.y = mod(i.y, 4.);
            vec2 middle = 12. + 16. * vec2(rand(i + 2.), rand(i + 5.));
            float size = 4. + 6. * rand(i + 8.);
            float r = length(q - floor(q / 40.) * 40. - middle) / size, lip = (r - 1.) * 5.;
            return step(.42, rand(i + 11.)) *
              (.9 * exp(-lip * lip) - 1.1 * (1. - smoothstep(.55, .98, r)));
          }
          float ground(vec2 q, float detail) {
            float warp = soft(q / 20., 8.);
            float dunes = soft(q / vec2(16., 10.) + warp, 16.) * 2.2;
            // Wind ripples come and go in patches.
            float patches = smoothstep(.35, .8, soft(q / vec2(9., 8.) + 3., 20.));
            float ripples = sin(q.y * 6.2832 * .4 + warp * 16. + q.x * .35) * .085 * patches;
            return dunes * 1.5 + ripples * detail + crater(q) * 1.5;
          }
          void main() {
            // Measured per pixel: the corners of this square are all far away.
            float far = length(eye);
            vec2 q = vec2(at.x, at.z - travel);
            float detail = 1. - smoothstep(24., 80., far);
            // The low sun lights the slopes that face it.
            float slope = ground(q + vec2(-.12, -.5), detail) - ground(q, detail);
            float light = smoothstep(0., 1., .46 - slope * 2.);
            float grain = soft(q * 2., 320.) * detail;
            vec3 c = mix(vec3(.13, .050, .045), vec3(.74, .37, .22), light);
            c *= .86 + .22 * grain;
            c += BLUE * .09 * pow(light, 3.) * smoothstep(20., 90., far);
            c = mix(c, HAZE, smoothstep(34., 126., far));
            gl_FragColor = vec4(c, 1.);
          }`,
      }),
    );
    desert.rotation.x = -Math.PI / 2;
    desert.position.set(0, GROUND, -60);
    desert.renderOrder = 1;
    group.add(desert);

    // ---------- rocks and bases ----------
    const ROCK = 0, GLASS = 1, METAL = 2, LAMP = 3;
    const pos = [], normal = [], uv = [], kinds = [], origin = [];
    let seed = 11, home = 0;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    function triangle(a, b, c, kind, uvs) {
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const size = Math.hypot(...n);
      if (size < 1e-7) return;
      [a, b, c].forEach((p, i) => {
        pos.push(...p);
        normal.push(n[0] / size, n[1] / size, n[2] / size);
        uv.push(...(uvs ? uvs[i] : [0, 0]));
        kinds.push(kind);
        origin.push(home);
      });
    }
    // Joins two rings of points that run anticlockwise seen from their end.
    function join(low, high, kind = ROCK, v0 = 0, v1 = 1) {
      const n = low.length;
      for (let i = 0; i < n; i++) {
        const k = (i + 1) % n, a = i / n, b = (i + 1) / n;
        triangle(low[i], high[i], low[k], kind, [[a, v0], [a, v1], [b, v0]]);
        triangle(low[k], high[i], high[k], kind, [[b, v0], [a, v1], [b, v1]]);
      }
    }
    function cap(ring, kind = ROCK) {
      const middle = [0, 1, 2].map((i) => ring.reduce((sum, p) => sum + p[i], 0) / ring.length);
      ring.forEach((p, i) => triangle(p, middle, ring[(i + 1) % ring.length], kind));
    }
    function stack(x, z, w, d, levels, sides) {
      const shape = Array.from({ length: sides }, () => 0.82 + rnd() * 0.36);
      const rings = levels.map(([y, size, rough = 0.06]) =>
        shape.map((r, i) => {
          const turn = (i / sides) * Math.PI * 2, reach = r * size * (1 + (rnd() - 0.5) * rough * 2);
          return [x + (Math.cos(turn) * reach * w) / 2, GROUND + y, z + (Math.sin(turn) * reach * d) / 2];
        }),
      );
      for (let i = 1; i < rings.length; i++) join(rings[i - 1], rings[i]);
      cap(rings[rings.length - 1]);
    }
    function rock([x, z, w, d, h, kind]) {
      home = z;
      if (kind === "mesa")
        // Loose rubble at the foot, then cliffs with ledges.
        stack(x, z, w, d, [
          [-1, 1.24, 0.1], [h * 0.26, 0.98, 0.08], [h * 0.3, 0.86], [h * 0.58, 0.82],
          [h * 0.6, 0.76], [h * 0.93, 0.72], [h * 0.95, 0.77], [h, 0.71],
        ], 11);
      else if (kind === "spire") {
        const levels = [[-1, 1.3, 0.1], [h * 0.16, 0.92]];
        for (let i = 0; i < 5; i++) {
          const y = h * (0.2 + i * 0.145), size = 0.78 - i * 0.1;
          levels.push([y, size * 0.84], [y + h * 0.06, size], [y + h * 0.11, size * 0.94]);
        }
        levels.push([h * 0.93, 0.44, 0.1], [h, 0.24]);
        stack(x, z, w, d, levels, 9);
      } else {
        // A stone arch: one ring of rock carried along a half circle.
        const rings = [];
        for (let i = 0; i <= 14; i++) {
          const turn = Math.PI * (1 - i / 14), foot = Math.abs(Math.cos(turn));
          const middle = [x + Math.cos(turn) * w * 0.4, GROUND - 1 + Math.sin(turn) * h * 0.86];
          const thick = d * (0.34 + 0.34 * foot ** 3) * (0.9 + rnd() * 0.22);
          rings.push(Array.from({ length: 8 }, (_, k) => {
            const roll = (k / 8) * Math.PI * 2, out = Math.cos(roll) * thick * (0.88 + rnd() * 0.2);
            return [middle[0] + Math.cos(turn) * out, middle[1] + Math.sin(turn) * out, z + Math.sin(roll) * thick];
          }));
        }
        for (let i = 1; i < rings.length; i++) join(rings[i - 1], rings[i]);
      }
    }
    function tube(x1, z1, x2, z2, y, size) {
      const along = Math.atan2(z2 - z1, x2 - x1);
      const ring = (x, z) => Array.from({ length: 8 }, (_, i) => {
        const roll = (i / 8) * Math.PI * 2, side = Math.cos(roll) * size;
        return [x - Math.sin(along) * side, y + Math.sin(roll) * size, z + Math.cos(along) * side];
      });
      join(ring(x1, z1), ring(x2, z2), METAL);
    }
    function dome(x, z, size, sides = 16) {
      const ring = (turn, out = 1, lift = 0) => Array.from({ length: sides }, (_, i) => {
        const a = (i / sides) * Math.PI * 2;
        return [x + Math.cos(a) * Math.cos(turn) * size * out, GROUND + lift + Math.sin(turn) * size * 0.86, z + Math.sin(a) * Math.cos(turn) * size * out];
      });
      join(ring(0, 1.08, -0.6), ring(0, 1.08, 0.5), METAL);
      join(ring(0, 1.08, 0.5), ring(0, 1.0, 0.62), LAMP);
      for (let i = 0; i < 5; i++)
        join(ring((i / 5) * 1.42, 1, 0.6), ring(((i + 1) / 5) * 1.42, 1, 0.6), GLASS, i / 5, (i + 1) / 5);
      cap(ring(1.42, 1, 0.6), LAMP);
    }
    function base([x, z, size]) {
      home = z;
      const away = Math.sign(x), x2 = x + away * size * 1.9, z2 = z - size * 0.9;
      dome(x, z, size);
      dome(x2, z2, size * 0.62, 12);
      tube(x, z, x2, z2, GROUND + 0.7, 0.55);
      // A mast with a lamp on top.
      const mx = x + away * size * 0.6, mz = z + size * 1.2, tall = size * 1.9;
      const pole = (y, r) => [0, 1, 2, 3].map((i) => {
        const a = (i / 4) * Math.PI * 2;
        return [mx + Math.cos(a) * r, GROUND + y, mz + Math.sin(a) * r];
      });
      join(pole(-0.5, 0.09), pole(tall, 0.05), METAL);
      join(pole(tall, 0.16), pole(tall + 0.3, 0.16), LAMP);
      cap(pole(tall + 0.3, 0.16), LAMP);
    }
    rocks.forEach(rock);
    // Loose boulders on the sand, clear of the rail.
    for (let i = 0; i < (lowMemory ? 22 : 54); i++) {
      const size = 0.5 + rnd() * rnd() * 2.6, x = (i % 2 ? 1 : -1) * (9 + rnd() * 26);
      home = FAR + ((i + rnd()) / (lowMemory ? 22 : 54)) * LOOP;
      // None inside a base.
      if (bases.some(([bx, bz, s]) => x * bx > 0 && Math.abs(x) < Math.abs(bx) + s * 3 + size && Math.abs(home - bz) < s * 2 + size)) continue;
      stack(x, home, size * 2, size * 1.7, [[-0.4, 1.05, 0.12], [size * 0.5, 1, 0.14], [size * 0.95, 0.55, 0.14]], 6);
    }
    bases.forEach((row, i) => (lowMemory && i > 2) || base(row));

    const path = `
      attribute float origin;
      uniform float travel;
      varying float near;
      // The way everything beside the rail comes closer.
      vec3 carry(vec3 p) {
        float home = mod(origin + travel - (${FAR.toFixed(1)}), ${LOOP.toFixed(1)}) + (${FAR.toFixed(1)});
        near = smoothstep(${(FAR + 3).toFixed(1)}, ${(FAR + 46).toFixed(1)}, home);
        p.z += home - origin;
        return p;
      }`;
    const g = new THREE.BufferGeometry();
    const add = (name, list, size) => g.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
    add("position", pos, 3);
    add("normal", normal, 3);
    add("uv", uv, 2);
    add("kind", kinds, 1);
    add("origin", origin, 1);
    const land = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        uniforms: { travel },
        extensions: { derivatives: true },
        transparent: true,
        vertexShader: `
          attribute float kind;
          ${path}
          varying vec3 face, stone, eye; varying vec2 cells; varying float what;
          void main() {
            face = normal;
            stone = position;
            cells = uv;
            what = kind;
            vec4 p = modelViewMatrix * vec4(carry(position), 1.);
            eye = p.xyz;
            gl_Position = projectionMatrix * p;
          }`,
        fragmentShader: `
          varying vec3 face, stone, eye; varying vec2 cells; varying float what, near;
          ${noise}
          ${dusk}
          void main() {
            if (near <= 0.) discard;
            vec3 n = normalize(face), c;
            float far = length(eye);
            float height = stone.y - (${GROUND.toFixed(1)});
            // The sun is low ahead: sides catch it, fronts keep the sky's glow.
            float sun = max(0., dot(n, normalize(vec3(-.35, .30, -.55)))) + .55 * abs(n.x) * .6;
            vec3 glow = vec3(.36, .25, .23) * (.7 + .5 * max(n.y, 0.)) + vec3(1., .74, .56) * sun * .52;
            if (what < .5) {
              // Layers of old rock, a little uneven.
              float wave = soft(stone.xz * .5, 999.) * 1.1;
              float layer = soft(vec2(3., (height + wave) * 1.35), 999.);
              float thin = soft(vec2(8., (height + wave) * 5.), 999.);
              vec3 rock = mix(vec3(.50, .26, .18), vec3(.93, .66, .50), smoothstep(.2, .8, layer * .62 + thin * .38));
              vec2 skin = vec2(stone.x + stone.z, height * 1.4);
              float sharp = 1. - smoothstep(20., 60., far);
              float rough = soft(skin * 1.7, 999.) * .55 + mix(.5, soft(skin * 7.3, 9999.), sharp) * .45;
              // Cracks run down the cliffs.
              float crack = smoothstep(.0, .16, abs(soft(vec2(skin.x * 1.3, height * .22), 999.) - .5));
              c = rock * glow * (.55 + .8 * rough) * mix(.84, 1., crack) * 1.55;
              c *= .5 + .5 * smoothstep(0., 5., height);
            } else if (what < 1.5) {
              // Lit panes in a thin frame.
              vec2 pane = cells * vec2(16., 5.), f = abs(fract(pane) - .5);
              vec2 soften = clamp(fwidth(pane), .02, .5);
              float frame = max(smoothstep(.45 - soften.x, .47, f.x), smoothstep(.43 - soften.y, .46, f.y));
              float room = rand(floor(pane) + floor(stone.z * .02) * 7.);
              vec3 inside = mix(vec3(1., .72, .40), vec3(.36, 1., .78), step(.62, room)) * (.38 + .62 * room);
              c = mix(inside, vec3(.24, .15, .14), frame * .85);
              c += BLUE * .22 * pow(1. - abs(n.z), 3.);
            } else if (what < 2.5) c = vec3(.72, .60, .56) * glow * 1.6;
            else c = vec3(.42, 1., .92);
            c = mix(c, HAZE, smoothstep(24., 128., far) * (what > .5 && what < 1.5 ? .6 : .86));
            gl_FragColor = vec4(c, near);
          }`,
      }),
    );
    land.frustumCulled = false; // the shader moves it
    land.renderOrder = -0.5;
    group.add(land);

    // ---------- moving air ----------
    function quads(list, attributes, size) {
      const corner = [], index = [], data = attributes.map(() => []);
      list.forEach((item, i) => {
        for (const c of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) {
          corner.push(...c);
          attributes.forEach((name, k) => data[k].push(...[].concat(item[k])));
        }
        index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
      });
      const shape = new THREE.BufferGeometry();
      attributes.forEach((name, k) =>
        shape.setAttribute(name, new THREE.Float32BufferAttribute(data[k], size[k])));
      shape.setAttribute("corner", new THREE.Float32BufferAttribute(corner, 2));
      shape.setIndex(index);
      return shape;
    }
    const air = (shape, uniforms, vertexShader, fragmentShader) => {
      const mesh = new THREE.Mesh(shape, new THREE.ShaderMaterial({
        uniforms, vertexShader, fragmentShader,
        transparent: true, depthWrite: false, side: THREE.DoubleSide,
      }));
      mesh.frustumCulled = false;
      return mesh;
    };
    // Dust devils stand on the desert and come closer with it.
    const devils = air(
      quads([[[-25, GROUND, -70], -70], [[27, GROUND, -146], -146]], ["position", "origin"], [3, 1]),
      { clock, travel },
      `
      attribute vec2 corner;
      ${path}
      uniform float clock;
      varying vec2 at; varying float which;
      void main() {
        at = corner;
        which = origin;
        vec3 p = carry(position);
        p.x += corner.x * 6.5 + sin(clock * .23 + origin) * 3.;
        p.y += corner.y * 25. - .4;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
      }`,
      `
      uniform float clock;
      varying vec2 at; varying float near, which;
      ${noise}
      void main() {
        float up = at.y;
        float lean = .16 * sin(up * 4.2 + clock * .9 + which) * up;
        float wide = .13 + .42 * up * up + .20 * exp(-up * 16.);
        float across = (at.x - lean) / wide;
        if (abs(across) >= 1.) discard;
        // Dust runs round the column and climbs.
        float round = asin(across);
        float swirl = soft(vec2(round * 2.2 - clock * 4.2, up * 13. - clock * 1.6 - round * 1.4), 999.);
        float body = pow(1. - across * across, .8);
        float shown = body * (.35 + .75 * swirl) * (1. - smoothstep(.45, 1., up)) * smoothstep(0., .02, up);
        gl_FragColor = vec4(mix(vec3(.52, .25, .15), vec3(.95, .60, .40), swirl), shown * .62 * near);
      }`,
    );
    devils.renderOrder = -0.4;
    group.add(devils);
    // Grains on a side wind, drawn along the path they take past the camera.
    const grains = [];
    for (let i = 0; i < (lowMemory ? 110 : 240); i++) grains.push([[rnd(), rnd(), rnd()]]);
    weather.add(air(
      quads(grains, ["position"], [3]),
      { clock, pace, moved },
      `
      attribute vec2 corner;
      uniform float clock, pace, moved;
      varying float light, across;
      void main() {
        float wind = 5.5 + 4. * position.y;
        vec3 p = vec3(
          mod(position.x * 36. + clock * wind, 36.) - 18.,
          position.y * 13. - 6. + .35 * sin(clock * 1.7 + position.z * 40.),
          mod(position.z * 46. + moved, 46.) - 43.);
        vec3 path = vec3(wind, 0., pace) * .022;
        vec4 a = modelViewMatrix * vec4(p, 1.), b = modelViewMatrix * vec4(p - path, 1.);
        vec3 side = normalize(cross(b.xyz - a.xyz, a.xyz));
        vec4 at = mix(a, b, corner.y);
        at.xyz += side * corner.x * (.009 + .0007 * -a.z);
        across = corner.x;
        light = smoothstep(1., 4., -a.z) * (1. - smoothstep(20., 42., -a.z)) * (1. - corner.y * .8)
          / (1. + pace * .03);
        gl_Position = projectionMatrix * at;
      }`,
      `
      varying float light, across;
      void main() {
        gl_FragColor = vec4(1., .74, .52, light * (1. - across * across) * .55);
      }`,
    ));

    return {
      group,
      weather,
      devils,
      show(on, calm) {
        group.visible = on;
        weather.visible = devils.visible = on && !calm;
      },
      // The land always moves with the rail; only the air stops when calm.
      update(dt, dz, calm) {
        travel.value = (travel.value + dz) % LOOP;
        if (calm) return;
        clock.value = (clock.value + dt) % 3600;
        moved.value = (moved.value + dz) % 46;
        if (dt > 0) pace.value += (Math.min(60, dz / dt) - pace.value) * Math.min(1, dt * 8);
      },
      travel,
      triangles: pos.length / 9,
    };
  }

  const api = { rocks, bases, make };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.NeonMars = api;
})(typeof window !== "undefined" ? window : globalThis);
