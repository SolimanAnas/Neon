// Mars at dusk. The sky, dunes and batched canyon scenery each use one
// draw call. Two optional particle meshes bring the wind to life.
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
      const vec3 HAZE = vec3(.78, .336, .205);
      const vec3 BLUE = vec3(.315, .65, .955);
      const vec2 SUN = vec2(-.113, .166);`;

    // One pass from the distant caldera up to the star field. Work in the
    // horizon's frame so the two moons bank with the terrain.
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(130, 20, 12),
      new THREE.ShaderMaterial({
        defines: lowMemory ? { COMPACT: 1 } : {},
        side: THREE.BackSide,
        depthWrite: false,
        vertexShader: `
          varying vec3 way;
          void main() {
            way = position - (cameraPosition - modelMatrix[3].xyz) * mat3(modelMatrix);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
            gl_Position.z = gl_Position.w;
          }`,
        fragmentShader: `
          varying vec3 way;
          ${noise}
          ${dusk}
          float stars(vec2 p, float size, float threshold) {
            vec2 cell = floor(p);
            float v = rand(cell);
            vec2 pt = fract(p) - .15 - .70 * vec2(rand(cell + 11.), rand(cell + 7.));
            return smoothstep(threshold, 1., v) * (1. - smoothstep(.0, size, length(pt)));
          }

          // Bowl, illuminated far wall and raised rim. The coordinates
          // stretch at the limb so the craters follow the moon's curvature.
          float crater(vec2 q) {
            float radius = length(q);
            float rim = radius - .9;
            return .48 * exp(-75. * rim * rim)
                + (1. - smoothstep(.52, .94, radius)) * (.62 * q.x + .42 * q.y - .33);
          }
          float pits(vec2 p) {
            vec2 cell = floor(p);
            float radius = .07 + .26 * rand(cell + 19.);
            vec2 center = .33 + .34 * vec2(rand(cell + 5.), rand(cell + 37.));
            return crater((fract(p) - center) / radius) * smoothstep(.12, .55, rand(cell + 25.));
          }
          vec3 moon(vec3 sky, vec2 p, float rough, float edge) {
            if (dot(p, p) > 1.24) return sky;
            float a = dot(p, p) > .000001 ? atan(p.y, p.x) : 0.;
            float shape = 1. + rough * (.50 * sin(3. * a + 1.3) + .31 * sin(5. * a) + .19 * sin(8. * a));
            float r = length(p) / shape;
            if (r > 1. + edge) return sky;
            vec3 n = vec3(p / shape, sqrt(max(0., 1. - r * r)));
            vec2 q = n.xy / (.56 + n.z);
            float ridge = soft(q * 5. + 7., 99.) * .55 + soft(q * 13., 99.) * .32 + soft(q * 36., 99.) * .13;
            float detail = crater((q - vec2(-.40, .15)) / .194)
                         + crater((q + vec2(.095, .44)) / .105) + pits(mat2(.8,.6,-.6,.8) * q * 3.4) * .67;
            #ifndef COMPACT
              detail += .48 * pits(q * 9.6) + .20 * (soft(q * 87., 99.) - .5);
            #endif
            float terrain = (ridge - .5) * .86 + detail;
            float incidence = dot(n, normalize(vec3(-.86, -.48, -.30))) + terrain * .37;
            float lit = smoothstep(-.038, .76, incidence);
            vec3 basalt = mix(vec3(.064, .089, .158), vec3(.22, .24, .347), .36 + .36 * n.y + .27 * terrain);
            vec3 light = mix(vec3(.76, .325, .167), vec3(1., .867, .615), lit);
            vec3 c = mix(basalt, light, sqrt(lit)) * clamp(.87 + terrain * .80, .33, 1.3);
            c += mix(vec3(.35, .54, .86), vec3(1., .74, .42), lit) * .56 * exp(-17. * (1. - min(1., r)));
            c += min(sky, vec3(.44)) * .17;
            return mix(c, sky, smoothstep(1. - edge, 1. + edge, r));
          }

          void main() {
            vec2 p = way.xy / max(.01, -way.z);
            float h = p.y;
            vec3 c = mix(vec3(1., .812, .488), vec3(1., .38, .176), smoothstep(.025, .204, h));
            c = mix(c, vec3(.333, .18, .26), smoothstep(.12, .345, h));
            c = mix(c, vec3(.028, .082, .17), smoothstep(.26, .482, h));
            c = mix(c, vec3(.012, .022, .066), smoothstep(.43, .72, h));

            // A band of interplanetary dust behind Phobos and Deimos.
            if (h > .22) {
              vec2 s = vec2(p.x, h - .508 - .48 * p.x);
              float cloud = soft(s * 8., 999.) * .65 + soft(s * 24., 999.) * .35;
              float band = exp(-abs(s.y + .105 * (cloud - .5)) * 14.);
              float deep = smoothstep(.22, .42, h);
              c += vec3(.145, .235, .35) * band * cloud * deep;
              float field = stars(p * 57., .115, .85);
              #ifndef COMPACT
                field += stars(p * 142., .162, .77) * (.22 + .44 * band);
              #endif
              c += vec3(.87, .945, 1.) * field * deep;
              float earth = length(p - vec2(-.048, .439));
              c += BLUE * (.94 * exp(-earth * earth * 142000.) + .28 * exp(-earth * 138.));
            }
            vec2 delta = p - SUN;
            float off = length(delta);
            c = mix(c, BLUE, .95 * exp(-off * off * 62.));
            c += vec3(.22, .128, .052) * exp(-6. * off);
            if (h > .18) {
              c = moon(c, (p - vec2(.147, .327)) / vec2(.106, .098), .046, .008);
              c = moon(c, (p + vec2(.206, -.378)) / vec2(-.024, .021), .14, .036);
            }

            // Sunlit sheets of windblown dust. Feather the edges into the
            // cool aureole rather than colouring the whole sky a flat red.
            if (h < .43) {
              vec2 q = vec2(p.x * 5.3, h * 34. + 1.6 * p.x);
              q.y += soft(q * .38 + 1., 999.) * 1.45;
              float veil = soft(q, 999.) * .63 + soft(q * 2.24, 999.) * .37;
              #ifndef COMPACT
                veil += (soft(q * 5., 999.) - .5) * .15;
              #endif
              float cloud = smoothstep(.49, .74, veil) * (1. - smoothstep(.17, .407, h));
              vec3 dust = mix(vec3(1., .723, .448), vec3(.48, .201, .203), smoothstep(.55, .82, veil));
              c = mix(c, dust, cloud * .47 * smoothstep(.03, .16, off));
            }
            c += vec3(.47, .53, .66) * exp(-off * 26.);
            c += BLUE * .18 * exp(-abs(delta.y) * 390. - abs(delta.x) * 7.);
            c = mix(c, vec3(1., 1., .94), 1. - smoothstep(.036, .039, off));

            // Sun-facing ridges catch a thin golden edge over three valleys.
            if (h < .17) {
              float a = p.x;
              float volcano = .11 * (1. - smoothstep(.016, .30, abs(a - .155)))
                - .012 * (1. - smoothstep(.012, .031, abs(a - .155)));
              for (int i = 0; i < 3; i++) {
                float layer = float(i);
                float x = a * (10. + 5. * layer) + 37. * layer;
                float ridge = .045 * soft(vec2(x, 3.), 99.) + .021 * soft(vec2(x * 3., 9.), 99.)
                  + .008 * soft(vec2(x * 13., 7.), 99.);
                float top = ridge + .041 - .043 * layer + (i == 0 ? .52 * volcano : .0);
                vec3 tone = mix(vec3(.88, .404, .232), vec3(.29, .12, .182), layer * .5);
                float slope = soft(vec2(5. * x + h * 35., h * 11.), 999.);
                tone *= .88 + .16 * slope;
                tone = mix(tone, vec3(.97, .485, .258), .45 * smoothstep(.0, .055, top - h));
                tone += vec3(.23, .23, .12) * exp(-9. * off) + vec3(.11, .035, 0.) * exp(-110. * abs(h - top));
                c = mix(c, tone, 1. - smoothstep(-.001, .001, h - top));
              }
              c = mix(HAZE, c, smoothstep(-.075, .015, h));
            }
            gl_FragColor = vec4(c + (rand(gl_FragCoord.xy) - .5) / 255., 1.);
          }`,
      }),
    );
    sky.renderOrder = 2;
    group.add(sky);

    // ---------- desert ----------
    // Advection follows the same 160-unit loop as the rock formations.
    // Integer cycles keep the crest pattern continuous across the seam.
    const desert = new THREE.Mesh(
      new THREE.PlaneGeometry(280, 280),
      new THREE.ShaderMaterial({
        uniforms: { travel },
        defines: lowMemory ? { COMPACT: 1 } : {},
        vertexShader: `
          varying vec2 at;
          varying vec3 eye;
          void main() {
            at = vec2(position.x, -position.y - 60.);
            vec4 p = modelViewMatrix * vec4(position, 1.);
            eye = p.xyz;
            gl_Position = projectionMatrix * p;
          }`,
        fragmentShader: `
          uniform float travel;
          varying vec2 at;
          varying vec3 eye;
          ${noise}
          ${dusk}
          float crater(vec2 p) {
            vec2 k = floor(p);
            k.y = mod(k.y, 4.);
            vec2 center = .31 + .38 * vec2(rand(k + 3.), rand(k + 5.));
            vec2 q = (fract(p) - center) / (.12 + .138 * rand(k));
            float r = length(q);
            float rim = 10. * (r - 1.);
            return (.26 * exp(-rim * rim) - .31 * (1. - smoothstep(.82, 1., r)))
              * (1. + q.y * .69) * step(.59, rand(k + 9.));
          }
          void main() {
            float far = length(eye);
            vec2 p = vec2(at.x, at.y - travel);
            float detail = 1. - smoothstep(22., 66., far);
            float warp = soft(p / 20., 8.);
            float sand = soft(p / 8. + warp * 1.8, 20.);
            float fan = p.y * .23561945 + p.x * .21 + warp * 13. + sand * 4.;
            float ridge = sin(fan);
            float lit = smoothstep(-.73, .81, ridge * .46 + (sand - .55) * 1.6);
            vec3 c = mix(vec3(.18, .068, .101), vec3(.80, .30, .136), lit * .85);
            c += vec3(.314, .22, .115) * exp(-abs(ridge - .31) * 4.) * (.24 + .7 * sand);
            c *= .75 + .47 * warp + crater(p * .025);
            #ifndef COMPACT
              float sandbars = sin(4. * fan + 6.283185 * .3125 * p.y + warp * 18.);
              float grain = soft(p * 3., 480.);
              c *= 1. + (.071 * sandbars + .55 * (grain - .5)) * detail;
            #endif
            c *= .75 + .25 * smoothstep(0., 7., abs(at.x));
            c = mix(c, HAZE, smoothstep(17., 119., far));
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
    // Stepped sandstone, with the same vertical fissures preserved through
    // each shelf. A few adjacent blocks split off at different heights.
    function bluff(x, z, w, d, h, spire, small) {
      const sides = small ? 6 : lowMemory ? 9 : 13;
      const tilt = (rnd() - .5) * .24;
      const lean = (rnd() - .5) * .18;
      const ledge = .46 + rnd() * .27;
      const top = spire ? .38 : .73;
      const levels = small
        ? [[-.1, 1.15], [.32, .85], [.94, .66], [1, .6]]
        : [[-.1, 1.25], [.14, 1.02], [.23, .94], [.245, .82],
           [ledge, .79], [ledge + .018, .69], [.93, top], [.95, top + .08], [1, top]];
      const edges = Array.from({ length: sides }, (_, i) => {
        const angle = 6.2831853 * (i + .3 * rnd()) / sides;
        const r = .79 + .28 * rnd();
        const flat = v => .5 * Math.sign(v) * Math.pow(Math.abs(v), .66) * r;
        return [flat(Math.cos(angle)), flat(Math.sin(angle)), (rnd() - .5) * .055];
      });
      let prev;
      for (const [t, s] of levels) {
        const size = t < .3 ? s : s * (spire ? 1.07 - .28 * t : 1);
        const ring = edges.map(([u, v, offset]) => [
          x + w * (u * size + lean * t),
          GROUND + h * (t + tilt * u + offset),
          z + d * v * size,
        ]);
        if (prev) join(prev, ring);
        prev = ring;
      }
      cap(prev);
    }
    function rock([x, z, w, d, h, kind]) {
      home = z;
      if (kind !== "arch") {
        const spire = kind === "spire";
        bluff(x, z, w, d, h, spire, false);
        for (const side of [-1, 1]) {
          if (lowMemory && side === 1) continue;
          const s = side * w * .35;
          bluff(x + s, z + d * .21, w * .47, d * .67, h * (.32 + .51 * rnd()), spire, true);
        }
      } else {
        // Wind-cut windows through a pair of buttresses. Keep the
        // opening off-axis so it never reads as a gate on the track.
        const count = lowMemory ? 10 : 15;
        let prev;
        for (let i = 0; i <= count; i++) {
          const a = Math.PI * (1 - i / count), t = Math.sin(a), side = Math.cos(a);
          const mx = x + side * w * .376, my = GROUND - 1 + Math.pow(t, .71) * h * .90;
          const thick = d * (.355 + .33 * Math.abs(side) ** 4) * (.87 + rnd() * .27);
          const ring = Array.from({ length: 8 }, (_, j) => {
            const b = Math.PI * j / 4;
            const out = Math.cos(b) * thick * (.84 + rnd() * .3);
            return [mx + side * out, my + t * out, z - Math.sin(b) * thick];
          });
          if (prev) join(prev, ring);
          prev = ring;
        }
        for (const side of [-1, 1])
          bluff(x + side * w * .41, z, w * .27, d, h * (.53 + rnd() * .31), false, true);
      }
    }
    // Shared solids for modular research stations. Even the illuminated
    // windows and the shadows below each station use the same land batch.
    const HULL = 4, WINDOWS = 5, SHADOW = 6, AMBER = 7, GLOW = 8;
    const beacons = [];
    function shade(x, z, w, d) {
      const y = GROUND + .032;
      const a = [x-w, y, z-d], b = [x+w, y, z-d];
      const c = [x+w, y, z+d], e = [x-w, y, z+d];
      triangle(a, e, b, SHADOW, [[-1,-1],[-1,1],[1,-1]]);
      triangle(b, e, c, SHADOW, [[1,-1],[-1,1],[1,1]]);
    }

    // Make a series of rings from [height, radius, surface from previous].
    function lathe(x, z, scale, sides, profile) {
      const angles = Array.from({ length: sides }, (_, i) => Math.PI * 2 * i / sides);
      let prev;
      for (const [y, radius, kind, v0, v1] of profile) {
        const row = angles.map(a => [x + Math.cos(a) * radius * scale,
          GROUND + y * scale, z + Math.sin(a) * radius * scale]);
        if (prev) join(prev, row, kind, v0, v1);
        prev = row;
      }
      cap(prev, profile[profile.length - 1][2]);
    }

    function habitat(x, z, s, secondary) {
      shade(x, z + .25 * s, 1.75 * s, 1.6 * s);
      const deck = [
        [-.12, .86], [.17, 1.08, HULL], [.22, 1.08, METAL],
        [.245, .994, HULL], [.41, .994, WINDOWS], [.44, 1.07, HULL],
        [.49, 1.07, METAL], [.51, 1.07, LAMP], [.54, .95, HULL],
      ];
      if (secondary) {
        deck.push([.65, .81, METAL], [.82, .81, HULL],
          [.86, .87, LAMP], [.99, .87, METAL], [1.13, .54, HULL]);
      } else {
        const steps = lowMemory ? 4 : 7;
        for (let i = 1; i <= steps; i++) {
          const turn = i * 1.36 / steps;
          deck.push([.54 + Math.sin(turn) * .84, .95 * Math.cos(turn), GLASS, (i - 1) / steps, i / steps]);
        }
        deck.push([1.39, .24, METAL], [1.43, .24, LAMP], [1.48, .18, HULL]);
      }
      lathe(x, z, s, lowMemory || secondary ? 10 : 18, deck);
    }

    function base([x, z, size], index) {
      home = z;
      const away = Math.sign(x), x2 = x + away * size * 1.9, z2 = z - size * .88;
      habitat(x, z, size, false);
      if (!lowMemory) {
        habitat(x2, z2, size * .74, true);
        const along = Math.atan2(z2 - z, x2 - x);
        const pipe = (a, b) => Array.from({ length: 8 }, (_, i) => {
          const roll = i * Math.PI / 4, side = Math.cos(roll) * .53;
          return [a - Math.sin(along) * side, GROUND + .79 + Math.sin(roll) * .53, b + Math.cos(along) * side];
        });
        join(pipe(x, z), pipe(x2, z2), METAL);
      }
      // A ribbed relay with an observation deck, then a narrow radio mast.
      const mx = x + away * size * .68, mz = z + size * 1.16;
      const s = size * (index % 2 ? .78 : 1);
      shade(mx, mz, s * .54, s * .69);
      lathe(mx, mz, s, lowMemory ? 6 : 9, [
        [-.1, .25], [.34, .25, HULL], [.38, .21, LAMP], [.81, .14, METAL],
        [2.26, .118, HULL], [2.4, .34, METAL], [2.46, .34, LAMP],
        [2.48, .305, HULL], [2.7, .305, WINDOWS], [2.72, .37, HULL],
        [2.8, .37, METAL], [2.83, .37, LAMP], [2.91, .18, HULL],
        [3.18, .11, METAL], [3.22, .11, AMBER], [3.28, .047, HULL],
        [4.1, .022, METAL], [4.18, .035, AMBER],
      ]);
      if (!lowMemory) {
        for (const side of [-1, 1]) {
          const bx = mx + side * .14 * s;
          lathe(bx, mz, s, 4, [[.39, .046], [2.43, .034, METAL]]);
          lathe(bx, mz, s, 4, [[2.85, .018], [3.42, .012, HULL], [3.45, .017, LAMP]]);
        }
      }
      beacons.push([mx, GROUND + s * 4.15, mz, z]);
    }
    for (const [x, z, w, d, h, kind] of rocks) {
      home = z;
      if (kind === "arch") {
        for (const side of [-1, 1]) shade(x + side * w * .39, z + 1, .33 * w, .96 * d);
      } else {
        shade(x + .1 * w, z + h * .14, .86 * w, .89 * d + .18 * h);
      }
    }
    rocks.forEach(rock);
    // Loose boulders on the sand, clear of the rail.
    const rubbleCount = lowMemory ? 22 : 54;
    for (let i = 0; i < rubbleCount; i++) {
      const size = 0.5 + rnd() * rnd() * 2.6, x = (i % 2 ? 1 : -1) * (9 + rnd() * 26);
      home = FAR + ((i + rnd()) / rubbleCount) * LOOP;
      // None inside a base.
      if (bases.some(([bx, bz, s]) => x * bx > 0 && Math.abs(x) < Math.abs(bx) + s * 3 + size && Math.abs(home - bz) < s * 2 + size)) continue;
      shade(x, home + .3 * size, 1.55 * size, 1.46 * size);
      stack(x, home, size * 2, size * 1.7, [[-0.4, 1.05, 0.12], [size * 0.5, 1, 0.14], [size * 0.95, 0.55, 0.14]], 6);
    }
    bases.forEach((row, i) => {
      if (!lowMemory || i < 3) base(row, i);
    });
    for (const [x, y, z, anchor] of beacons) {
      home = anchor;
      const a = [x-1,y-1,z], b = [x+1,y-1,z], c = [x-1,y+1,z], d = [x+1,y+1,z];
      triangle(a, b, c, GLOW, [[-1,-1],[1,-1],[-1,1]]);
      triangle(c, b, d, GLOW, [[-1,1],[1,-1],[1,1]]);
    }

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
        defines: lowMemory ? { COMPACT: 1 } : {},
        transparent: true,
        vertexShader: `
          attribute float kind;
          ${path}
          varying vec3 face, stone, eye;
          varying vec2 cells;
          varying float what;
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
          varying vec3 face, stone, eye;
          varying vec2 cells;
          varying float what, near;
          ${noise}
          ${dusk}

          vec3 sandstone(vec3 n, float height, float far) {
            vec2 p = vec2(stone.x + stone.z * .61, height);
            // Wind-scoured vertical seams and folded mineral deposits.
            float shelf = p.y + soft(stone.xz * .26, 99.) * .71 + p.x * .046;
            float strata = soft(vec2(2.1, shelf * 1.5), 999.);
            float layer = soft(vec2(6.8, shelf * .38), 999.);
            float gully = soft(p * vec2(1.7, .28), 999.);
            float vein = 1. - smoothstep(.018, .115, abs(gully - .48));
            // Warm bounce from the sunlit floor reaches the shadowed wall.
            float faceLight = dot(n, normalize(vec3(-.79, .44, -.39)));
            float bounce = max(0., n.x) * (1. - smoothstep(-15., 0., stone.x));
            float sun = smoothstep(-.19, .84, faceLight + .22 * (gully - .5));
            float uplight = clamp(n.y, 0., 1.);
            float edge = smoothstep(.73, .985, 1. - abs(dot(n, normalize(eye))));
            vec3 shade = mix(vec3(.104, .058, .126), vec3(.48, .137, .103), .25 + .42 * layer + .20 * n.y);
            vec3 red = mix(vec3(.77, .168, .065), vec3(1., .53, .212), .78 * layer + .42 * uplight);
            vec3 c = mix(shade, red, sun);
            c += vec3(.29, .164, .070) * (edge * .84 + uplight) * (.35 + .65 * sun);
            c += vec3(.56, .219, .094) * bounce * (.25 + .5 * edge + .27 * gully);
            float grit = .5;
            #ifndef COMPACT
              grit = soft(p * 7.2, 999.);
            #endif
            float relief = .76 + strata * .22 + .24 * (gully - .5) + .23 * (grit - .5);
            c *= mix(relief * (1. - .24 * vein), .93, smoothstep(34., 94., far));
            c += vec3(.21, .059, .02) * smoothstep(.77, .88, strata);
            return c * (.59 + .41 * smoothstep(.0, 5., height));
          }
          void main() {
            if (near <= 0.) discard;
            vec3 n = normalize(face), c;
            float far = length(eye);
            float height = stone.y - (${GROUND.toFixed(1)});
            float haze = smoothstep(21., 118., far);
            if (what < .5) {
              c = sandstone(n, height, far);
              // A low drifting veil at the foot of the escarpment.
              float veil = (1. - smoothstep(0., 6., height)) * smoothstep(6., 50., far);
              c = mix(c, vec3(.95, .345, .121), veil * .35);
            } else if (what < 1.5) {
              vec2 tile = cells * vec2(14., 4.);
              vec2 pane = abs(fract(vec2(tile.x + tile.y * .5, tile.x - tile.y * .5)) - .5);
              float frame = smoothstep(.38, .49, max(pane.x, pane.y));
              float room = rand(floor(tile));
              // The dome reflects a warm horizon and a cool strip of sky.
              float azimuth = cells.x * 6.283185;
              float elevation = cells.y * 1.36;
              vec3 dome = vec3(cos(azimuth) * cos(elevation), sin(elevation), sin(azimuth) * cos(elevation));
              vec3 ray = reflect(normalize(eye), dome);
              float rim = 1. - abs(dot(dome, normalize(eye)));
              c = mix(vec3(.023,.071,.17), vec3(.164,.75,.88), cells.y * .84 + rim * .49);
              c += vec3(.84, .33, .066) * smoothstep(.62, .82, room) * (1. - cells.y);
              c += vec3(1., .53, .23) * .68 * exp(-abs(ray.y - .08) * 13.);
              c += vec3(.44, .68, .93) * .68 * exp(-abs(ray.y - .84) * 21.);
              c = mix(c, vec3(.108,.152,.206), frame * .82);
              c += vec3(.16,.57,.88) * exp(-cells.y * 12.);
            } else if (what < 2.5) {
              float l = dot(n, normalize(vec3(-.77, .57, -.31)));
              c = mix(vec3(.255,.27,.372), vec3(1.,.78,.56), smoothstep(-.55, .95, l));
            } else if (what < 3.5) {
              c = vec3(.48, 1., 1.);
            } else if (what < 4.5) {
              c = vec3(.04,.06,.115) + vec3(.22,.145,.15) * max(.0, -n.x);
            } else if (what < 5.5) {
              float x = cells.x * 32.;
              float room = rand(vec2(floor(x), 5.));
              vec3 lamp = mix(vec3(.15, .86, 1.), vec3(1., .77, .38), step(.51, room));
              c = mix(vec3(.07,.082,.126), lamp, step(.22, room) * smoothstep(.08, .24, fract(x)));
            } else if (what < 6.5) {
              float shadow = 1. - smoothstep(.0, 1., dot(cells, cells));
              if (shadow <= 0.) discard;
              gl_FragColor = vec4(.054,.032,.072, .79 * shadow * near * (1. - haze));
              return;
            } else if (what < 7.5) {
              c = vec3(1., .45, .135);
            } else {
              float r = length(cells);
              if (r > 1.) discard;
              gl_FragColor = vec4(1., .37, .075, near * exp(-r * 4.3) * (1. - haze));
              return;
            }
            c = mix(c, HAZE, haze * .93);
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
