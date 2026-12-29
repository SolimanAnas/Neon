// The fjord uses one sky/water shader and two views of one shoreline mesh.
(function (root) {
  "use strict";
  const WATER = -3.6,
    LOOP = 160,
    HAZE = [-94, -68];
  const waves = `
    uniform sampler2D field;
    uniform float clock;
    // Two crossing trains of short waves. Filter the ripples at grazing angles.
    float ripple(vec2 p, float h) {
      float t = clock * .045;
      vec2 uv = p * vec2(.003, .021);
      float n = texture2D(field, uv + vec2(t*.24,t)).r - .5;
      n += .48 * (texture2D(field, uv * vec2(2.1,1.67) - vec2(t,.7*t)).r - .5);
      return n * smoothstep(.025,.25,h);
    }`;

  const backdrop =
    waves +
    `
    varying vec3 ray, eye;
    // The bright green lower rim fans into blue and violet at altitude.
    vec3 veil(float a, float h, float phase) {
      float t = clock*.10 + phase;
      float bend = sin(a*4.8+t) + .32*sin(a*11.2-t*.7) + .11*sin(a*23.+t);
      float base = .255 + .076*bend + .054*phase;
      float y = h - base;
      float strand = a + .041*bend - (.17+.18*a)*y + t*.042;
      float rays = texture2D(field,vec2(strand*.37, .31+t*.009)).r;
      rays += .56*texture2D(field,vec2(strand*1.44,.63-t*.012)).r;
      float sheet = smoothstep(-.024,.012,y) * exp(-max(0.,y)*7.3);
      float edge = exp(-abs(y)*68.);
      float energy = (.56 + .36*sin(a*6.4+t*1.5+.83)) * (.63+.5*rays);
      vec3 lower = mix(vec3(.035,.99,.53),vec3(.04,.78,.97),smoothstep(.0,1.8,phase));
      vec3 hue = mix(lower,vec3(.82,.24,1.),smoothstep(.025,.21,y+.039*phase));
      return energy * (hue*sheet*(.34+.53*rays) + lower*(.20*edge + .16*exp(-abs(y)*13.)));
    }
    vec3 sky(float a, float h) {
      vec3 c = mix(vec3(.025,.025,.113), vec3(.052,.138,.35), exp(-h*5.));
      c += vec3(.13,.62,.62)*exp(-abs(h-.048)*12.);
      c += veil(a,h,.0) + .84*veil(a,h,1.95);
      #ifndef COMPACT
        c += .47*veil(a,h,3.6);
      #endif
      return c;
    }
    void main(){
      vec3 d = normalize(ray);
      float a = atan(d.x, -d.z);
      float h = abs(d.y);
      vec3 color;
      if (d.y >= 0.) {
        color = sky(a,h);
        vec2 uv = vec2(a,h);
        float stars = texture2D(field,uv*1.43).g + .47*texture2D(field,uv*2.19).b;
        color += vec3(.84,.95,1.) * stars * .94;
      } else {
        vec2 at = eye.xz + d.xz * ((eye.y - (${WATER})) / max(h,.015));
        float wave = ripple(at,h);
        float fresnel = .31 + .56 * pow(1.-h,3.);
        vec3 reflected = sky(a + .046*wave, max(.0,h+.085*wave));
        color = mix(vec3(.006,.048,.13),reflected,fresnel);
        color += vec3(.09,.56,.61)*smoothstep(.29,.64,wave)*.39;
      }
      gl_FragColor = vec4(color,1.);
    }`;

  // Each island is one run of vertices. Send the GPU only those in view, and
  // give the extra depth and blend passes only to the few still in the haze.
  function layers(geometry, runs, tail) {
    const spans = [[], []];
    return (travel) => {
      for (const span of spans) span.length = 0;
      for (const { home, start, count, fixed } of runs) {
        const z = fixed
          ? 0
          : ((((home + travel + 122) % LOOP) + LOOP) % LOOP) - 122;
        if (z <= HAZE[0] || z > 20) continue;
        const span = spans[z < HAZE[1] ? 1 : 0];
        const last = span[span.length - 1];
        if (last && last[0] + last[1] === start) last[1] += count;
        else span.push([start, count]);
      }
      geometry.clearGroups();
      for (const [start, count] of spans[0]) geometry.addGroup(start, count, 0);
      for (const layer of [1, 2])
        for (const [start, count] of spans[1])
          geometry.addGroup(start, count, layer);
      if (tail) geometry.addGroup(...tail);
    };
  }

  function make(THREE, { lowMemory }) {
    const group = new THREE.Group();
    let seed = 392;
    function random() {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    const samples = new Uint8Array(256 * 256 * 4);
    for (let i = 0; i < samples.length; i += 4) {
      samples[i] = 255 * random();
      samples[i + 1] = random() > 0.997 ? 255 : 0;
      samples[i + 2] = random() > 0.995 ? 255 : 0;
      samples[i + 3] = 255;
    }
    const field = new THREE.DataTexture(samples, 256, 256);
    field.wrapS = field.wrapT = THREE.RepeatWrapping;
    field.magFilter = THREE.LinearFilter;
    field.minFilter = THREE.LinearMipmapLinearFilter;
    field.generateMipmaps = true;
    field.needsUpdate = true;
    const clock = { value: 0 },
      travel = { value: 0 };
    const uniforms = { clock, travel, field: { value: field } };
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(135, 20, 12),
      new THREE.ShaderMaterial({
        uniforms,
        defines: lowMemory ? { COMPACT: 1 } : {},
        side: THREE.BackSide,
        depthWrite: false,
        vertexShader: `
          varying vec3 ray, eye;
          void main() {
            eye = (cameraPosition - modelMatrix[3].xyz) * mat3(modelMatrix);
            ray = position - eye;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
            gl_Position.z = gl_Position.w;
          }`,
        fragmentShader: backdrop,
      }),
    );
    sky.renderOrder = 2;
    group.add(sky);

    // All heights are relative to the waterline. A whole island shares one
    // origin so its cabins, trees and shore cross the loop seam together.
    const positions = [],
      colors = [],
      origins = [];
    const lamps = [],
      lampUV = [],
      lampHome = [];
    function glow(x, y, z, size) {
      for (const [u, v] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        lamps.push(x + u * size, y + v * size, z);
        lampUV.push(u + (size === 6 ? 4 : 0), v);
        lampHome.push(home);
      }
    }
    const tint = new THREE.Color();
    let home = 0;
    function tri(a, b, c, hex, light = 1) {
      tint.setHex(hex).multiplyScalar(light);
      for (const p of [a, b, c]) {
        positions.push(...p);
        colors.push(tint.r, tint.g, tint.b);
        origins.push(home);
      }
    }
    function quad(a, b, c, d, hex, k) {
      tri(a, b, c, hex, k);
      tri(a, c, d, hex, k);
    }

    // Two ridgelines enclose a lower pass behind the flight corridor.
    // They stand behind the point where the islands emerge from the mist.
    function range(depth, scale, peaks, dark, bright) {
      let last;
      for (let i = 1; i < peaks.length; i++) {
        const [ax, ay] = peaks[i - 1].map((n) => n * scale),
          [bx, by] = peaks[i].map((n) => n * scale);
        const n = Math.ceil((bx - ax) / (scale * (lowMemory ? 4 : 2)));
        for (let j = i === 1 ? 0 : 1; j <= n; j++) {
          const t = j / n,
            x = ax + (bx - ax) * t;
          const y = ay + (by - ay) * t + random() * 1.3;
          const z = depth + random() * 3;
          const crest = [x, y, z];
          const shoulder = [
            x * 0.96 + 2.6 * Math.sin(x * 0.23),
            y * (0.5 + 0.39 * random()),
            z + 4,
          ];
          const foot = [
            x * 0.88,
            0,
            depth + 6 + random() * 4 + 3 * Math.sin(0.17 * x),
          ];
          if (last) {
            const [a, b, c] = last;
            const sun = x < 0 ? a[1] > y : a[1] < y;
            tri(a, crest, shoulder, bright, sun ? 1.32 : 0.53);
            tri(a, shoulder, b, bright, sun ? 0.81 : 0.31);
            tri(b, shoulder, foot, dark, 0.7 + 0.72 * random());
            tri(b, foot, c, dark, 0.54 + 0.47 * random());
          }
          last = [crest, shoulder, foot];
        }
      }
    }
    range(
      -134,
      1.126,
      [
        [-160, 22],
        [-75, 35],
        [-52, 20],
        [-32, 31],
        [-23, 16],
        [-14, 22],
        [-3, 9],
        [6, 13],
        [10, 10],
        [20, 21],
        [26, 18],
        [35, 29],
        [54, 16],
        [90, 33],
        [160, 24],
      ],
      0x253665,
      0x87cbe6,
    );
    range(
      -116,
      1.196,
      [
        [-155, 22],
        [-52, 19],
        [-34, 12],
        [-26, 15],
        [-8, 5],
        [1, 4],
        [18, 10],
        [22, 8],
        [45, 19],
        [78, 13],
        [145, 24],
      ],
      0x091c39,
      0x215179,
    );

    function ring(x, y, z, r, n) {
      return Array.from({ length: n }, (_, i) => {
        const a = (i * Math.PI * 2) / n;
        return [x + r * Math.cos(a), y, z + r * Math.sin(a)];
      });
    }
    function band(base, top, hex) {
      for (let i = 0; i < base.length; i++) {
        const j = (i + 1) % base.length;
        quad(
          base[i],
          base[j],
          top[j],
          top[i],
          hex,
          0.72 + 0.28 * Math.sin((i * 2 * Math.PI) / base.length),
        );
      }
    }
    // Overlapping whorls taper towards a single leader. Sink the lowest
    // branch skirt into the turf, and keep the tips uneven around the rim.
    function fir(x, y, z, h) {
      const tiers = lowMemory ? 3 : 5;
      for (let k = 0; k < tiers; k++) {
        const r = h * (0.24 - (0.17 * k) / tiers);
        const needles = ring(
          x,
          y + (h * 0.76 * k) / tiers,
          z,
          r,
          lowMemory ? 5 : 8,
        );
        const tip = [x, y + h * (0.28 + (0.72 * (k + 1)) / tiers), z];
        for (let i = 0; i < needles.length; i++) {
          const p = needles[i];
          p[1] += h * (0.064 * (random() - 0.6) + 0.061 * (i % 2));
          p[0] += 0.24 * r * (random() - 0.5);
          p[2] += 0.26 * r * (random() - 0.5);
        }
        for (let i = 0; i < needles.length; i++)
          tri(
            needles[i],
            needles[(i + 1) % needles.length],
            tip,
            [0x081631, 0x09283d, 0x094140, 0x10605c, 0x207975][k],
            0.43 + 0.74 * random(),
          );
      }
    }

    // Timber A-frames face diagonally inwards, with a glazed gable and
    // recessed warm panes under the eaves.
    function cabin(x, y, z, scale) {
      const side = Math.sign(x);
      function p(a, b, c) {
        return [
          x + scale * (0.8 * a - 0.6 * side * c),
          y + b * scale,
          z + scale * (0.6 * side * a + 0.8 * c),
        ];
      }
      for (const s of [-1, 1]) {
        quad(
          p(0, 3, -1.2),
          p(0, 3, 1.6),
          p(s * 1.7, 0, 1.6),
          p(s * 1.7, 0, -1.2),
          0x214053,
        );
        quad(
          p(0, 3, 1.6),
          p(0, 2.87, 1.6),
          p(s * 1.58, 0, 1.6),
          p(s * 1.7, 0, 1.6),
          0xffac54,
        );
      }
      tri(p(-1.66, 0, 1.3), p(1.66, 0, 1.3), p(0, 3, 1.3), 0x391d32);
      tri(
        p(-0.74, 1.31, 1.32),
        p(0.74, 1.31, 1.32),
        p(0, 2.63, 1.32),
        0xffdf92,
      );
      // Door, vertical mullions and a timber porch.
      quad(
        p(-0.05, 1.3, 1.34),
        p(0.05, 1.3, 1.34),
        p(0.05, 2.6, 1.34),
        p(-0.05, 2.6, 1.34),
        0x662e2f,
      );
      for (let i = -2; i < 2; i++) {
        const a = i * 0.56;
        quad(
          p(a, 0.08, 1.32),
          p(a + 0.49, 0.08, 1.32),
          p(a + 0.49, 1.16, 1.32),
          p(a, 1.16, 1.32),
          i === 0 ? 0x803831 : 0xff9e4c,
        );
      }
      quad(
        p(0.13, 0.51, 1.34),
        p(0.43, 0.51, 1.34),
        p(0.43, 1, 1.34),
        p(0.13, 1, 1.34),
        0xffde90,
      );
      quad(
        p(-1.8, 0.06, 1.29),
        p(1.8, 0.06, 1.29),
        p(1.8, 0.06, 2.1),
        p(-1.8, 0.06, 2.1),
        0xb46141,
      );
      quad(
        p(-1.8, 0.06, 2.1),
        p(1.8, 0.06, 2.1),
        p(1.8, -0.12, 2.1),
        p(-1.8, -0.12, 2.1),
        0x552636,
      );
      glow(...p(0, 1.12, 1.88), 3.4 * scale);
    }

    function island(x, z, r, y, station) {
      home = z;
      const n = lowMemory ? 10 : 16;
      const base = ring(x, 0, z, r, n),
        ledge = ring(x, 0.24, z, r * 0.96, n);
      const top = ring(x, y, z, r * 0.76, n);
      for (let i = 0; i < n; i++) {
        const offset = 0.78 * (random() - 0.43);
        base[i][0] += offset;
        base[i][2] += (random() - 0.5) * 1.6;
        ledge[i][0] += offset;
        ledge[i][1] *= 0.22 + random() * 0.74;
        top[i][0] += offset * 0.6;
      }
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        tri(top[i], top[j], [x, y, z], 0x0b4141, 0.7 + 0.3 * random());
      }
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        quad(
          base[i],
          base[j],
          ledge[j],
          ledge[i],
          0x60ffdf,
          0.39 + 0.56 * random(),
        );
        tri(ledge[i], ledge[j], top[j], 0x12233c, 0.45 + random());
        tri(ledge[i], top[j], top[i], 0x19405a, 0.53 + random());
        if (!lowMemory || i % 2 === 0) {
          const rock = [
            (base[i][0] + top[i][0]) * 0.5,
            0.27 + random() * 0.5,
            (base[i][2] + top[i][2]) * 0.5,
          ];
          const boulder = ring(rock[0], 0, rock[2], 0.5 + random() * 0.63, 5);
          for (let k = 0; k < 5; k++)
            tri(
              boulder[k],
              boulder[(k + 1) % 5],
              rock,
              0x306178,
              0.22 + random(),
            );
        }
      }
      const count = lowMemory ? 7 : 12;
      for (let i = 0; i < count; i++) {
        const angle = 0.44 + (i / count) * 5.12;
        const px = x + Math.sign(x) * r * 0.58 * Math.sin(angle);
        const pz = z - r * 0.56 * Math.cos(angle);
        if (pz > z && Math.abs(px) < Math.abs(x) + 1.2) continue;
        const height = 1.85 + 5.5 * random();
        // Leave a clearing for the smaller cabin on the outer bank.
        const clear =
          !station && !lowMemory && pz > z && Math.abs(px - x) < 3.3;
        fir(
          clear ? x + Math.sign(x) * r * 0.63 : px,
          y,
          clear ? z + 0.42 : pz,
          height,
        );
      }
      if (station) {
        const levels = [
          [0, 1.77],
          [0.54, 1.75],
          [0.72, 1.48],
          [2.1, 1.4],
          [3.7, 1.26],
          [5.3, 1.16],
          [6.9, 1.03],
          [8, 1],
          [8.4, 1.76],
          [8.55, 1.76],
          [8.8, 1.12],
          [10.3, 1.12],
          [10.5, 1.51],
          [11.65, 0.12],
          [12.62, 0.06],
        ];
        const paint = [
          0x1b2446, 0x36c8bd, 0x273366, 0x8cb7d1, 0x293a69, 0x8abfd4, 0x283569,
          0x172944, 0x54ffe2, 0x0d2442, 0xffe897, 0xff9054, 0x23435d, 0x91d2e4,
        ];
        let prev;
        for (const [i, [h, w]] of levels.entries()) {
          const next = ring(x, y + h, z, w, lowMemory ? 8 : 12);
          if (prev) band(prev, next, paint[i - 1]);
          prev = next;
        }
        for (const dx of [-0.8, 0, 0.8])
          quad(
            [x + dx - 0.06, y + 8.8, z + 1.14],
            [x + dx + 0.06, y + 8.8, z + 1.14],
            [x + dx + 0.06, y + 10.3, z + 1.14],
            [x + dx - 0.06, y + 10.3, z + 1.14],
            0x192c4c,
          );
        for (const level of [1.4, 4.55, 7.41]) {
          const front = z + 1.58 - level * 0.067;
          quad(
            [x - 0.16, y + level - 0.35, front],
            [x + 0.16, y + level - 0.35, front],
            [x + 0.16, y + level + 0.35, front],
            [x - 0.16, y + level + 0.35, front],
            0xffb962,
          );
        }
        glow(x, y + 9.52, z + 1.43, 6);
      } else {
        // A stepped timber landing follows the cabin down to the water.
        const side = Math.sign(x),
          end = x - side * (r - 0.5);
        for (let j = 0; j < 6; j++) {
          const x0 = end + side * j * 0.65,
            x1 = x0 + side * 0.62,
            dy = 0.33 + (j * (y - 0.33)) / 5;
          quad(
            [x0, dy, z + 0.23],
            [x1, dy, z + 0.23],
            [x1, dy, z + 1.3],
            [x0, dy, z + 1.3],
            j % 2 ? 0x975f42 : 0xc18354,
            1,
          );
        }
        cabin(x - side * 1.8, y, z + 0.7, 1.18);
        if (!lowMemory) cabin(x + Math.sign(x) * 1.45, y, z + 1.83, 0.72);
      }
    }
    const runs = [{ fixed: true, start: 0, count: positions.length / 3 }];
    for (const [x, z, r, h, station] of [
      [-16, -21, 7, 1.7],
      [17, -36, 8, 1.8],
      [-14, -57, 6, 2.5, true],
      [18, -76, 8, 1.3],
      [-18, -96, 8, 2.2],
      [15, -116, 6, 2.6, true],
      [-16, -135, 7, 1.8],
      [14, -152, 6, 1.9],
    ]) {
      const start = positions.length / 3;
      island(x, z, r, h, station);
      runs.push({ home: z, start, count: positions.length / 3 - start });
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(positions, 3),
    );
    geo.setAttribute("tint", new THREE.Float32BufferAttribute(colors, 3));
    geo.setAttribute("home", new THREE.Float32BufferAttribute(origins, 1));
    const show = layers(geo, runs);
    show(0);
    for (const reflected of [false, true]) {
      const solid = {
        uniforms,
        side: THREE.DoubleSide,
        defines: reflected ? { MIRROR: 1 } : {},
        vertexShader: `
          attribute vec3 tint;
          attribute float home;
          uniform float travel;
          varying vec3 color, point, eye;
          varying float haze;
          void main() {
            point = position;
            haze = 1.;
            if (home != 0.) {
              float z = mod(home+travel+122.,${LOOP}.0)-122.;
              point.z += z-home;
              haze = smoothstep(${HAZE.map((z) => z.toFixed(1))},z);
            }
            color = tint;
            eye = (cameraPosition - modelMatrix[3].xyz) * mat3(modelMatrix);
            #ifdef MIRROR
              point.y *= -1.;
            #endif
            point.y += ${WATER};
            gl_Position = projectionMatrix * modelViewMatrix * vec4(point,1.);
          }`,
        fragmentShader:
          waves +
          `
          varying vec3 color, point, eye;
          varying float haze;
          void main() {
            float distanceFade = smoothstep(24.,145.,length(point-eye));
            vec3 c = mix(color,vec3(.14,.35,.56),.49*distanceFade);
            float mist = distanceFade * exp(-abs(point.y-(${WATER}))*.23);
            float drift=texture2D(field,point.xz*.008+clock*.009).r;
            c += vec3(.07,.29,.33)*mist*(.68+.73*drift);
            float snow=smoothstep(14.,24.,abs(point.y)+drift*6.);
            c=mix(c,vec3(.68,.85,.96),snow*.52);
            #ifdef MIRROR
              vec3 d = normalize(point-eye);
              vec2 p = eye.xz + d.xz * ((eye.y-(${WATER}))/max(-d.y,.015));
              float n = ripple(p,-d.y);
              float chop = smoothstep(.05,.23,-d.y);
              float broken = smoothstep(.03,.49,n+.09*chop);
              vec3 trough = vec3(.012,.067,.16);
              // Fade long reflections towards the open water. Keep a
              // softer line close to shore and glints on the wave crests.
              c = mix(trough,c,(.84-.33*chop+.29*n)*(1.-.92*broken));
              c += vec3(.015,.072,.079)*chop + vec3(.07,.30,.34)*smoothstep(.34,.66,n);
            #endif
            gl_FragColor = vec4(c,haze);
          }`,
      };
      // Depth first, so nothing shows through an island in the mist.
      const hazy = {
        ...solid,
        transparent: true,
      };
      const shore = new THREE.Mesh(geo, [
        new THREE.ShaderMaterial(solid),
        new THREE.ShaderMaterial({ ...hazy, colorWrite: false }),
        new THREE.ShaderMaterial(hazy),
      ]);
      shore.renderOrder = -1;
      shore.frustumCulled = false;
      group.add(shore);
    }
    // Pool all lantern halos into one additive draw. Test depth against
    // the trees and gables so hills on the near shore occlude the lights.
    const halo = new THREE.BufferGeometry();
    halo.setAttribute("position", new THREE.Float32BufferAttribute(lamps, 3));
    halo.setAttribute("uv", new THREE.Float32BufferAttribute(lampUV, 2));
    halo.setAttribute("home", new THREE.Float32BufferAttribute(lampHome, 1));
    const lights = new THREE.Mesh(
      halo,
      new THREE.ShaderMaterial({
        uniforms,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader: `
        attribute float home;
        uniform float travel;
        varying vec2 v;
        varying float gain;
        void main(){
          float z = mod(home+travel+122.,${LOOP}.0)-122.;
          v = uv;
          gain = smoothstep(${HAZE.map((z) => z.toFixed(1))},z);
          vec3 p = position + vec3(0.,${WATER},z-home);
          if (uv.x>2.) p.x += (uv.x-4.)*7.;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
        }`,
        fragmentShader: `
        uniform float clock;
        varying vec2 v;
        varying float gain;
        void main(){
          bool beacon=v.x>2.;
          vec2 local=beacon ? vec2((v.x-4.)*2.17,v.y) : v;
          float bloom = exp(-4.9*length(local));
          float streak = exp(-3.6*abs(local.x)-46.*abs(local.y));
          if (beacon) {
            float sweep=sin(clock*.74);
            float reach=local.x*sweep;
            float beam=exp(-abs(local.y-.06*local.x)/(.024+.12*abs(local.x)));
            streak+=.56*beam*smoothstep(0.,.36,reach)*(1.-smoothstep(.1,2.1,abs(local.x)));
          }
          gl_FragColor = vec4(1.,.52,.16,gain*(.76*bloom+.48*streak));
        }`,
      }),
    );
    lights.frustumCulled = false;
    group.add(lights);
    return {
      group,
      update(dt, dz, calm) {
        if (!calm) clock.value += dt;
        travel.value = (travel.value + dz) % LOOP;
        if (dz) show(travel.value);
      },
    };
  }
  if (typeof module !== "undefined" && module.exports)
    module.exports = { make, LOOP };
  else root.NeonAurora = { make };
})(typeof window !== "undefined" ? window : globalThis);
