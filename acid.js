// Acid refinery. The sky, channel and vapour share one repeating noise map.
// Each moving plant wraps as a unit, including its pipes and exhaust.
(function (root) {
  "use strict";
  const LOOP = 160,
    LEVEL = -5,
    HAZE = [-104, -76];

  function noiseMap(THREE) {
    let seed = 771;
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const data = new Uint8Array(256 * 256 * 4);
    for (let i = 0; i < data.length; i += 4) {
      data[i] = random() * 255;
      data[i + 1] = random() * 255;
      data[i + 2] = random() > 0.997 ? 255 : 0;
      data[i + 3] = 255;
    }
    const map = new THREE.DataTexture(data, 256, 256);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.magFilter = THREE.LinearFilter;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.generateMipmaps = true;
    map.needsUpdate = true;
    return map;
  }

  const common = `
    uniform sampler2D noiseMap;
    uniform float clock, travel;
    const vec3 lime = vec3(.74,1.,.09);
    const vec3 mist = vec3(.43,.28,.61);
    float valueNoise(vec2 p) {
      vec2 f = fract(p);
      return texture2D(noiseMap,(floor(p)+f*f*(3.-2.*f)+.5)/256.).r;
    }
    float clouds(vec2 p) {
      float n = valueNoise(p)*.52 + valueNoise(p*2.13)*.27 + valueNoise(p*4.4)*.14;
      #ifndef COMPACT
        n += valueNoise(p*9.)*.07;
      #endif
      return n;
    }`;

  const backdrop =
    common +
    `
    varying vec3 ray, eye;
    vec3 sky(vec3 d) {
      vec2 p = d.xy / max(.1,-d.z);
      float haze = exp(-max(0.,d.y)*6.);
      vec3 c = mix(vec3(.018,.02,.069),vec3(.23,.12,.4),haze);
      c += vec3(.46,.54,.15)*exp(-abs(d.y-.043)*11.);
      vec2 drift = p*vec2(4.3,8.) + vec2(clock*.025,0.);
      float vapour = .64*valueNoise(drift) + .36*valueNoise(drift*2.3);
      c += vec3(.22,.076,.31)*smoothstep(.32,.77,vapour);
      c += vec3(.83,.68,1.)*texture2D(noiseMap,p*1.7).b*(1.-haze);

      // An off-centre occultation, with a narrow crescent and a turbulent corona.
      vec2 q = (p - vec2(.067,.286)) / .108;
      float r = length(q);
      float disc = length(q-vec2(.044,-.026));
      float edge = abs(disc-1.);
      float flare = exp(-edge*4.6);
      float corona = valueNoise(q*5. - clock*.08)+.18;
      c += vec3(.47,1.,.025) * flare * (.36+.74*corona);
      c += vec3(.26,.44,.02)*exp(-edge*1.9);
      c = mix(c,vec3(.99,1.,.74),1.-smoothstep(1.,1.025,r));
      vec3 night = vec3(.044,.016,.108)+vec3(.14,.044,.24)*max(0.,-q.y);
      c = mix(c,night,1.-smoothstep(.97,1.,disc));
      c += lime * exp(-edge*58.) * 1.28;
      vec2 glint = q - vec2(-.802,.516);
      c += vec3(.86,1.,.42)*(exp(-length(glint)*13.) + .46*exp(-abs(glint.y)*112.-abs(glint.x)*2.8));
      c = mix(c,vec3(.54,.26,.78),.38*smoothstep(.63,.84,vapour));

      // Process stacks in the haze, behind the moving plant.
      // A second bank of cooling stacks in the yellow inversion layer.
      float plant = p.x*10.;
      float width = abs(fract(plant)-.5);
      float height = .06+.114*valueNoise(vec2(floor(plant),17.));
      float taper = .13+.13*abs(p.y/height-.72);
      if (width<taper && p.y<height) {
        vec3 stack = vec3(.154,.12,.205)+vec3(.22,.21,.084)*exp(-p.y*14.);
        c=mix(c,stack,.77);
      }
      float u = p.x*38.;
      float id = floor(u);
      float h = .025 + .083*valueNoise(vec2(id,7.));
      h += .068*step(.81,valueNoise(vec2(id,29.)))*step(.39,fract(u))*step(fract(u),.63);
      h *= .46+.54*smoothstep(.02,.25,abs(p.x));
      float windows = step(.66,fract(p.y*140.))*step(.4,fract(u*3.))*
        step(.64,valueNoise(vec2(floor(u*3.),floor(p.y*140.))));
      vec3 distant = vec3(.065,.045,.118) + vec3(.092,.082,.115)*exp(-p.y*20.);
      distant += vec3(.48,.22,.08)*windows;
      return mix(distant,c,smoothstep(h-.002,h+.002,p.y));
    }
    vec3 channel(vec3 d) {
      float h = max(.01,-d.y);
      vec2 hit = eye.xz + d.xz * ((eye.y-(${LEVEL.toFixed(1)}))/h);
      // The wave field tiles after 256 samples. The eight outlet centres
      // follow the same 20-unit spacing and alternating sides as the mesh.
      float z = hit.y-travel;
      vec2 p = vec2(hit.x*.49,z*256./${LOOP}.0);
      float t = clock*.24;
      vec2 warp = vec2(valueNoise(p+vec2(t,0.)),valueNoise(p*2.-t));
      float swirl = valueNoise(p+warp*1.3+t);
      float foam = 1.-smoothstep(.015,.15,abs(swirl-.52));
      float current = .35*warp.x+.65*warp.y;
      float nearWater = smoothstep(.042,.31,h);
      float bank = smoothstep(3.,13.,abs(hit.x)+warp.x);
      float outlet = length(vec2(abs(hit.x)-8.58, mod(z+22.-10.*sign(hit.x),40.)-20.));
      float spread = exp(-outlet*.43);
      float crest = .5+.5*sin(outlet*7.-clock*3.+warp.x*3.);
      vec3 c = mix(vec3(.028,.018,.092),vec3(.056,.096,.065),bank);
      c += vec3(.098,.059,.16)*(1.-nearWater);
      c += lime*(.12*warp.y+.49*foam*current+.08*swirl)*nearWater*(.43+.72*bank);
      // Broken foam rings and gas bubbles cling to the outfalls.
      vec2 cell = fract(p*8.+warp*.6)-.5;
      float bubble = 1.-smoothstep(.018,.07,abs(length(cell)-.27*current));
      c += lime*spread*(.47+.68*crest);
      c += vec3(.72,.93,.34)*nearWater*spread*(bubble+.83*foam+pow(crest,8.)*.64);
      float wake = abs(abs(hit.x)-8.58 + .53*(warp.y-.5));
      c += lime * exp(-wake*1.8)*spread*.35;
      float reflection = abs(mod(z+20.+10.*sign(hit.x),40.)-20.+warp.y*1.6);
      c += vec3(.15,.11,.34)*pow(warp.x,4.) + lime*bank*current*.11;
      c += vec3(.75,.48,.14)*exp(-reflection*.93)*bank*current;
      return mix(vec3(.15,.115,.216),c,smoothstep(.01,.095,h));
    }
    void main() {
      vec3 d = normalize(ray);
      gl_FragColor = vec4(d.y > 0. ? sky(d) : channel(d),1.);
    }`;

  // Local +y runs up a stack. The same ring builder follows a curved
  // pipe by turning its cross section from horizontal to vertical.
  function refinery(THREE, lowMemory) {
    const pos = [],
      uv = [],
      tint = [],
      params = [];
    let origin;
    const color = new THREE.Color();
    const steel = 0x25203f,
      black = 0x100e26,
      violet = 0x9060ff;
    const acid = 0xd4ff32,
      amber = 0xff964a;
    const RIBS = 1,
      STRIPES = 2,
      FLOW = 3,
      WINDOWS = 4,
      SHELL = 5,
      CORE = 6;
    const runs = [],
      vents = [],
      flares = [];
    function ring(x, y, z, r, n, turn = 0) {
      return Array.from({ length: n }, (_, i) => {
        const a = (i * 2 * Math.PI) / n;
        return [
          x + r * Math.cos(a) * Math.cos(turn),
          y - r * Math.cos(a) * Math.sin(turn),
          z + r * Math.sin(a),
        ];
      });
    }
    function join(a, b, hex, kind = 0) {
      for (let i = 0; i < a.length; i++) {
        const j = (i + 1) % a.length;
        const light =
          hex === steel || hex === black
            ? 0.91 + 0.48 * Math.cos((2 * Math.PI * i) / a.length)
            : 1;
        color.setHex(hex).multiplyScalar(light);
        for (const [point, u, v] of [
          [a[i], i, 0],
          [a[j], i + 1, 0],
          [b[j], i + 1, 1],
          [a[i], i, 0],
          [b[j], i + 1, 1],
          [b[i], i, 1],
        ]) {
          pos.push(...point);
          uv.push(u / a.length, v);
          tint.push(color.r, color.g, color.b);
          params.push(origin, kind);
        }
      }
    }
    function stack(x, z, profile, n, scale = 1, width = scale) {
      let previous;
      for (const [h, r, hex, kind] of profile) {
        const row = ring(x, h * scale, z, r * width, n);
        if (previous) join(previous, row, hex, kind);
        previous = row;
      }
    }

    const tower = [
      [1.4, 5.3],
      [3.1, 5.3, black],
      [3.35, 5.36, acid],
      [4.4, 5.1, steel, STRIPES],
      [4.7, 5.1, black],
      [5.6, 4.94, steel, WINDOWS],
      [8, 4.15, steel, SHELL],
      [11, 3.48, steel, SHELL],
      [14, 3.12, steel, SHELL],
      [16, 3.08, steel, SHELL],
      [18.7, 3.56, steel, SHELL],
      [19, 3.88, amber],
      [19.8, 3.78, black],
      [20.1, 3.62, acid],
      [20.5, 3.65, black],
      [20.5, 3.24, steel],
      [19.5, 3.14, acid],
    ];
    const tank = [
      [1.4, 4.9],
      [3.4, 4.9, black],
      [3.7, 4.9, violet],
      [4.25, 4.7, steel],
      [4.55, 4.7, acid],
      [4.8, 4.3, black],
      [10.1, 4.3, steel, CORE],
      [10.5, 4.85, black],
      [10.74, 4.85, acid],
      [11.8, 4.77, steel, STRIPES],
      [12.1, 4.55, black],
      [13.3, 3.22, steel, RIBS],
      [13.53, 3.24, violet],
      [13.8, 2.84, black],
      [14.6, 2.4, steel, WINDOWS],
      [15, 2.2, black],
      [15, 0.01, steel],
    ];
    const flue = [
      [1, 0.95],
      [5, 0.95, steel],
      [5.4, 0.95, violet],
      [5.6, 0.73, black],
      [12, 0.71, steel, RIBS],
      [12.4, 0.73, amber],
      [15.1, 0.7, steel],
      [15.5, 0.72, amber],
      [18, 0.7, black],
      [18.25, 0.71, acid],
    ];
    function pipe(side, z) {
      const n = lowMemory ? 5 : 8;
      let previous;
      // An outlet from the service deck with a flanged elbow and falling stream.
      function section(x, y, r, turn, hex, kind) {
        const next = ring(side * x, y, z, r, n, side * turn);
        if (previous) join(previous, next, hex, kind);
        previous = next;
      }
      const half = Math.PI / 2;
      section(15, 3.75, 0.83, half);
      section(11, 3.75, 0.83, half, steel);
      section(10.66, 3.75, 0.86, half, violet);
      section(9.85, 3.75, 0.82, half, black);
      for (let i = 1; i <= 4; i++) {
        const a = (i * half) / 4;
        section(
          9.85 - 1.27 * Math.sin(a),
          2.48 + 1.27 * Math.cos(a),
          0.82,
          half - a,
          steel,
        );
      }
      section(8.58, 2.16, 0.96, 0, black);
      section(8.58, 1.94, 0.96, 0, acid);
      section(8.58, 1.84, 0.74, 0, black);
      section(8.58, 0, 0.64, 0, acid, FLOW);
    }

    for (let i = 0; i < 8; i++) {
      const side = i % 2 ? 1 : -1;
      origin = -14 - i * 20;
      const start = pos.length / 3;
      const x = side * (i % 3 ? 16.2 : 17.5);
      const scale = [1, 0.87, 1.12, 0.76, 1.24, 1, 0.84, 1.11][i];
      const n = lowMemory ? 7 : 11;
      stack(
        x,
        origin,
        [
          [0, 7.3],
          [0.23, 7.3, acid],
          [1.55, 7.3, black],
          [1.84, 7.2, violet],
          [2, 7.1, steel],
          [2, 0.01, steel],
        ],
        n,
      );
      const condenser = i === 1 || i === 4 || i === 7;
      stack(x, origin, condenser ? tank : tower, n, scale, Math.min(scale, 1));
      stack(
        x + side * 5.15,
        origin - 3.5,
        flue,
        lowMemory ? 5 : 8,
        0.9 + (i % 3) * 0.31,
        0.78,
      );
      if (!lowMemory)
        stack(
          x + side * 5.25,
          origin + 3.1,
          flue,
          8,
          0.68 + (i % 4) * 0.18,
          0.76,
        );
      // Horizontal service conduits between stack and flue, plus pressure drums.
      for (const h of lowMemory ? [7] : [6, 8, 12]) {
        const flange = (dx) =>
          ring(
            x + side * dx,
            h * scale,
            origin - 0.6 * dx,
            0.33,
            6,
            Math.PI / 2,
          );
        join(flange(2), flange(5.2), h === 8 ? violet : steel, RIBS);
      }
      if (!lowMemory && !condenser) {
        const gx = x - side * 3.6,
          gz = origin + 4.3;
        for (const [dx, dz] of [
          [-1.25, 0],
          [0.62, 1.08],
          [0.62, -1.08],
        ])
          stack(
            gx + dx,
            gz + dz,
            [
              [2, 0.17],
              [5.6, 0.14, black],
            ],
            3,
          );
        stack(
          gx,
          gz,
          [
            [3.85, 0.05],
            [4.3, 1.15, black],
            [5.15, 1.72, steel, RIBS],
            [5.75, 1.84, steel, RIBS],
            [5.95, 1.86, acid],
            [6.75, 1.66, steel, SHELL],
            [7.55, 1.08, steel],
            [8, 0.05, black],
          ],
          8,
        );
      }
      // An exposed service lift stands against the cooling shell. Two
      // diagonals and the catwalk share the same wrap anchor as the tank.
      const front = origin + 3.15,
        top = (condenser ? 10 : 14) * scale;
      const post = (dx) => side * (Math.abs(x) - dx);
      const beam = (a, b, c, d, r, color) => {
        const bottom = ring(post(a), b, front, r, 4);
        const upper = ring(post(c), d, front, r, 4);
        join(bottom, upper, color);
      };
      beam(4.95, 2, 4.95, top, 0.29, steel);
      beam(3.45, 2, 4.95, top * 0.63, 0.18, amber);
      beam(4.95, top * 0.63, 2.8, top, 0.18, steel);
      join(
        ring(post(5.31), top, front, 0.39, 4, Math.PI / 2),
        ring(post(0.9), top, front, 0.39, 4, Math.PI / 2),
        steel,
        WINDOWS,
      );
      pipe(side, origin + 2);
      if (!condenser) vents.push([x, 20.5 * scale, origin, scale]);
      runs.push({ home: origin, start, count: pos.length / 3 - start });
    }
    const fixedStart = pos.length / 3;
    {
      const x = -16,
        z = -126,
        n = lowMemory ? 9 : 12;
      origin = z;
      const FIXED = 10,
        fixed = (rows) =>
          rows.map(([h, r, hex, kind = 0]) => [h, r, hex, kind + FIXED]);
      stack(
        x,
        z,
        fixed([
          [0, 7.7, black],
          [3, 7.4, black],
          [3.5, 7.7, acid],
          [4.1, 6.5, black],
          [18.4, 6.2, steel, SHELL],
          [20.4, 6.3, steel, WINDOWS],
          [21.2, 7.3, violet],
          [22.2, 6.9, black],
        ]),
        n,
      );
      stack(
        x,
        z,
        fixed([
          [22.2, 6.7, steel],
          [25.4, 6.1, steel, SHELL],
          [28, 4.7, steel, SHELL],
          [29.8, 2.7, steel, SHELL],
          [30.6, 1.4, violet],
          [31.8, 1.2, black],
          [32.3, 1.6, acid],
          [33, 0.05, acid],
        ]),
        n,
      );
      // Molten light through the cracked shell, facing the rail.
      const shell = (h, a) => {
        const r =
          h < 25.4
            ? 6.75 - (h - 22.2) * 0.19
            : h < 28
              ? 6.15 - (h - 25.4) * 0.54
              : 4.75 - (h - 28) * 1.1;
        return [x + (r + 0.16) * Math.sin(a), h, z + (r + 0.16) * Math.cos(a)];
      };
      // Jagged bolts: each sliver starts where the one below it ended.
      for (const [h, rise, at, to, wide] of [
        [22.3, 3.1, 0.14, 0.42, 0.15],
        [25.3, 2.7, 0.4, 0.14, 0.11],
        [27.9, 1.9, 0.15, 0.34, 0.07],
        [25.2, 1.7, 0.42, 0.72, 0.08],
        [22.3, 2.9, 0.9, 0.66, 0.1],
        [25.1, 2.3, 0.67, 0.86, 0.06],
        [22.3, 1.8, -0.34, -0.2, 0.08],
      ]) {
        color.setHex(acid);
        for (const [point, v] of [
          [shell(h, at - wide), 0],
          [shell(h, at + wide), 0],
          [shell(h + rise, to), 1],
        ]) {
          pos.push(...point);
          uv.push(point[0] * 0.11, v);
          tint.push(color.r, color.g, color.b);
          params.push(origin, FLOW + FIXED);
        }
      }
      for (const [dx, dz, top] of [
        [-11, 2, 29],
        [7.3, 3.8, 37],
      ]) {
        stack(
          x + dx,
          z + dz,
          fixed([
            [0, 1.2, black],
            [top * 0.3, 0.62, black],
            [top * 0.64, 0.56, steel, STRIPES],
            [top - 0.8, 0.5, black],
            [top - 0.4, 0.86, acid],
            [top, 0.8, black],
          ]),
          lowMemory ? 5 : 7,
        );
        flares.push([x + dx, top, z + dz, origin]);
      }
    }
    const end = pos.length / 3;
    runs.push({ fixed: true, start: fixedStart, count: end - fixedStart });
    for (const [x, y, z, s] of vents) {
      // The plume shader is zero outside this outline, so don't rasterise there.
      for (const [u, v] of [
        [-0.56, 0],
        [0.56, 0],
        [1, 0.55],
        [-0.56, 0],
        [1, 0.55],
        [1, 1],
        [-0.56, 0],
        [1, 1],
        [-0.86, 1],
      ]) {
        pos.push(x + u * 7 * s, y - 0.18 + 14 * s * v, z);
        tint.push(1, 1, 1);
        uv.push(u, v);
        params.push(z, 0);
      }
    }
    // Toxic flares: two short plumes stacked make each flame burn brighter.
    for (const [x, y, z, home] of flares) {
      for (const [wide, tall] of lowMemory
        ? [[2, 9]]
        : [
            [2, 9],
            [1.5, 6.2],
            [1.1, 4],
          ]) {
        for (const [u, v] of [
          [-1, 0],
          [1, 0],
          [1, 1],
          [-1, 0],
          [1, 1],
          [-1, 1],
        ]) {
          pos.push(x + u * wide * 0.75, y - 0.6 + tall * v, z);
          tint.push(1, 1, 1);
          uv.push(u * 0.72, v * 0.5);
          params.push(home, 10);
        }
      }
    }
    const mesh = new THREE.BufferGeometry();
    mesh.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    mesh.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    mesh.setAttribute("tint", new THREE.Float32BufferAttribute(tint, 3));
    mesh.setAttribute("plant", new THREE.Float32BufferAttribute(params, 2));
    const show = layers(mesh, runs, [end, pos.length / 3 - end, 3]);
    show(0);
    return { mesh, show };
  }

  // Each plant is one run of vertices. Send the GPU only those in view, and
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

  const vertex = `
    attribute vec3 tint;
    attribute vec2 plant;
    uniform float travel;
    varying vec2 v, tag;
    varying vec3 base, point;
    varying float haze;
    void main() {
      haze = 1.;
      v = uv;
      tag = plant;
      base = tint;
      point = position;
      if (plant.y > 9.5) {
        tag.y -= 10.;
        point.y += ${LEVEL.toFixed(1)};
        gl_Position = projectionMatrix * modelViewMatrix * vec4(point,1.);
        // Only the mist reads point.x and point.z: the far dome sits in less.
        point.xz *= .45;
        return;
      }
      // Structures keep their full size and clear the haze as they approach.
      float home = mod(plant.x + travel + 122.,${LOOP}.0) - 122.;
      haze = smoothstep(${HAZE.map((z) => z.toFixed(1))},home);
      point.z += home - plant.x;
      point.y += ${LEVEL.toFixed(1)};
      gl_Position = projectionMatrix * modelViewMatrix * vec4(point,1.);
      #ifdef VAPOUR
        if (haze == 0.) gl_Position = vec4(2.,2.,2.,1.);
      #endif
    }`;
  const fragment =
    common +
    `
    varying vec2 v, tag;
    varying vec3 base, point;
    varying float haze;
    void main(){
      float fog = smoothstep(39.,114.,length(point));
      #ifdef VAPOUR
        float h = v.y, t = clock*.16;
        vec2 p = vec2(v.x*2.,h*4.-t);
        float cloud = clouds(p + tag.x + valueNoise(p*1.4+tag.x));
        float drift = v.x - h*.26 + .19*(cloud-.5);
        float density = (1.-smoothstep(.28,.45+h*.55,abs(drift))) *
          (1.-smoothstep(.2,1.,h)) * smoothstep(.01,.74,cloud);
        vec3 fumes = mix(vec3(.66,.79,.32),vec3(.43,.22,.65),smoothstep(.04,.65,h));
        gl_FragColor = vec4(fumes,density*(1.-fog)*.95*haze);
      #else
        vec3 c = base;
        float a = v.x*6.283185;
        float aa = clamp(fwidth(v.x),.0004,.035);
        float seamWidth = clamp(fwidth(point.y)*.45,.012,.19);
        float rim = pow(.5+.5*sin(a*3.+.4),6.);
        if (tag.y > 5.5) {
          // Recessed reaction cells, with heavy ribs and violet bus bars.
          float rib = smoothstep(.25-6.*aa,.34+6.*aa,abs(fract(v.x*16.)-.5));
          float scan = pow(max(0.,cos(a*3.-clock*1.8)),12.);
          float level = .68 + .055*sin(a*8.+clock);
          float liquid = 1.-smoothstep(level-.03,level,v.y);
          float edge = smoothstep(.0,.2,v.y)*(1.-smoothstep(.7,1.,v.y));
          float gas = valueNoise(vec2(v.x*49.,v.y*8.-clock*.72));
          vec3 core = mix(vec3(.24,.08,.55),vec3(.49,.83,.035),liquid);
          core *= .42+edge*(.42+.55*gas+.4*scan);
          core += lime*.62*exp(-abs(v.y-level)*53.);
          c = mix(core,base*(.59+rim),rib);
          c += vec3(.24,.12,.66)*exp(-abs(v.y-.3)*36.);
        } else if (tag.y > 4.5) {
          float grime = valueNoise(vec2(v.x*61.,point.y*.62));
          c *= .54+.65*grime;
          c += vec3(.27,.106,.026)*smoothstep(.63,.91,grime);
          float part = fract(v.x*32.);
          float seam = 1.-smoothstep(.0,.05,min(v.y,1.-v.y));
          float rib = 1.-smoothstep(.04,.19+aa*13.,abs(part-.5));
          c += vec3(.16,.085,.35)*(.48+.48*sin(a*3.))*rib;
          c += vec3(.20,.09,.41)*pow(max(0.,sin(a+.76)),8.);
          c += vec3(.22,.35,.06)*rim*smoothstep(8.,16.,point.y);
          c *= 1.-seam*.44;
          // Repeated warning medallions on the narrow part of each shell.
          vec2 q = vec2((fract(v.x*4.+.5)-.5)*3.22,(point.y-(${LEVEL.toFixed(1)}))/1.82-6.48);
          float r = length(q);
          if (r < .85) {
            float arc = cos(3.*atan(q.y+.0001,q.x));
            float w = seamWidth*.57;
            float fan = smoothstep(.17-w,.17+w,r) * (1.-smoothstep(.44-w,.44+w,r));
            float ink = max(1.-smoothstep(.10-w,.10+w,r),fan*smoothstep(-3.*w,3.*w,arc));
            float border = 1.-smoothstep(.018,.038+w,abs(r-.55));
            vec3 badge = mix(vec3(.042,.024,.094),vec3(1.,.79,.11),max(ink,border));
            c = mix(c,badge,(1.-smoothstep(.64-w,.64+w,r))*(1.-smoothstep(.05,.19,seamWidth)));
          }
        } else if (tag.y > .5 && tag.y < 1.5) {
          float rib = abs(fract(v.x*32.)-.5);
          c += vec3(.17,.14,.21)*(.6+.4*sin(a*4.))*(1.-smoothstep(.05,.19,rib));
          c += vec3(.14,.065,.22)*smoothstep(4.,17.,point.y);
        } else if (tag.y > 1.5 && tag.y < 2.5) {
          float hazard = sin((v.x*28.-v.y*.54)*6.283185);
          c = mix(c,lime*.76,smoothstep(-aa*58.,aa*58.,hazard));
        } else if (tag.y > 2.5 && tag.y < 3.5) {
          float flow = valueNoise(vec2(v.x*21.,v.y*4.-clock*4.));
          c = mix(vec3(.22,.65,.025),vec3(.96,1.,.52),flow);
        } else if (tag.y > 3.5) {
          float pane = smoothstep(.0,.25,fract(v.x*34.))*step(.13,v.y)*step(v.y,.87);
          c = mix(c,vec3(1.,.57,.18),pane*(.59+.26*sin(a*13.)+.15*sin(clock*3.+tag.x)));
        }
        c += vec3(.43,.29,.18)*pow(max(0.,cos(a+.29)),12.)*.29;
        c += lime*.21*exp(-v.y*4.)*step(tag.y,.5);
        c += lime * .31 * exp(-max(0.,point.y-(${LEVEL.toFixed(1)}))*.86);
        gl_FragColor = vec4(mix(c,mist,fog*.9),haze);
      #endif
    }`;

  function make(THREE, { lowMemory }) {
    const group = new THREE.Group();
    const clock = { value: 0 },
      travel = { value: 0 };
    const uniforms = { clock, travel, noiseMap: { value: noiseMap(THREE) } };
    const defines = lowMemory ? { COMPACT: 1 } : {};
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(135, 20, 12),
      new THREE.ShaderMaterial({
        uniforms,
        defines,
        side: THREE.BackSide,
        depthWrite: false,
        vertexShader: `
          varying vec3 ray, eye;
          void main() {
            eye = (cameraPosition-modelMatrix[3].xyz)*mat3(modelMatrix);
            ray = position-eye;
            gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
            gl_Position.z = gl_Position.w;
          }`,
        fragmentShader: backdrop,
      }),
    );
    sky.renderOrder = 2;
    const shell = {
      uniforms,
      defines,
      extensions: { derivatives: true },
      vertexShader: vertex,
      fragmentShader: fragment,
      side: THREE.DoubleSide,
    };
    const hazy = {
      ...shell,
      transparent: true,
    };
    const { mesh, show } = refinery(THREE, lowMemory);
    // Depth first, so walls never show through a plant in the haze.
    const plant = new THREE.Mesh(mesh, [
      new THREE.ShaderMaterial(shell),
      new THREE.ShaderMaterial({ ...hazy, colorWrite: false }),
      new THREE.ShaderMaterial(hazy),
      new THREE.ShaderMaterial({
        ...shell,
        defines: { ...defines, VAPOUR: 1 },
        transparent: true,
        depthWrite: false,
      }),
    ]);
    plant.renderOrder = -1;
    plant.frustumCulled = false;
    group.add(sky, plant);
    return {
      group,
      update(dt, dz, calm) {
        travel.value = (travel.value + dz) % LOOP;
        if (dz) show(travel.value);
        if (!calm) clock.value += dt;
      },
    };
  }
  if (typeof module !== "undefined" && module.exports)
    module.exports = { make, LOOP };
  else root.NeonAcid = { make };
})(typeof window !== "undefined" ? window : globalThis);
