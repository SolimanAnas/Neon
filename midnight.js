// Midnight landmarks sit beyond the streaming towers. The moon's relief
// is baked once so the shader only samples a small, filtered texture.
(function (root) {
  "use strict";

  function lunarMap(THREE, size) {
    let seed = 331;
    const random = () => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const relief = new Float32Array(size * size);
    const pixels = new Uint8Array(size * size * 4);
    const smooth = THREE.MathUtils.smoothstep;
    const lerp = THREE.MathUtils.lerp;
    // Coarse volcanic plains, then progressively finer rock grain.
    for (let cells = 4; cells <= size; cells *= 2) {
      const stride = cells + 1;
      const field = Float32Array.from({ length: stride * stride }, random);
      for (let y = 0; y < size; y++) {
        const v = (y * cells) / size,
          ty = smooth(v % 1, 0, 1);
        for (let x = 0; x < size; x++) {
          const u = (x * cells) / size,
            tx = smooth(u % 1, 0, 1);
          const i = Math.floor(v) * stride + Math.floor(u);
          const h = lerp(
            lerp(field[i], field[i + 1], tx),
            lerp(field[i + stride], field[i + stride + 1], tx),
            ty,
          );
          relief[y * size + x] += (h - 0.5) / Math.sqrt(cells);
        }
      }
    }
    // Foreshorten bowls towards the limb. Each impact alters the floor,
    // deposits a raised rim and shades the surrounding ejecta.
    for (let i = 0; i < 380; i++) {
      const a = random() * Math.PI * 2,
        r = Math.sqrt(random());
      const c = Math.cos(a),
        s = Math.sin(a);
      const radius = size * (0.005 + 0.055 * Math.pow(random(), 9));
      const width = radius * Math.sqrt(1 - r * r);
      const cx = size * (0.5 + 0.5 * r * c),
        cy = size * (0.5 + 0.5 * r * s);
      const extent = 1.4 * radius;
      for (
        let y = Math.max(0, Math.floor(cy - extent));
        y < Math.min(size, cy + extent);
        y++
      ) {
        for (
          let x = Math.max(0, Math.floor(cx - extent));
          x < Math.min(size, cx + extent);
          x++
        ) {
          const u = x - cx,
            v = y - cy;
          const d = Math.hypot(
            (u * c + v * s) / width,
            (v * c - u * s) / radius,
          );
          const rim = 1 - smooth(Math.abs(d - 1), 0, 0.28);
          relief[y * size + x] +=
            0.046 * rim - 0.084 * (1 - smooth(d, 0.51, 0.94));
        }
      }
    }
    for (let y = 1; y < size - 1; y++) {
      for (let x = 1; x < size - 1; x++) {
        const i = y * size + x,
          u = (x * 2) / size - 1,
          v = (y * 2) / size - 1;
        const z = Math.sqrt(Math.max(0, 1 - u * u - v * v));
        const slope =
          relief[i + 1] - relief[i - 1] + relief[i - size] - relief[i + size];
        const sun = -0.78 * u + 0.4 * v + 0.32 * z + slope * 0.66;
        const maria = smooth(relief[i], -0.26, 0.18);
        const day = smooth(sun, -0.14, 0.61) * (0.52 + 0.48 * maria);
        pixels[4 * i] = Math.round(255 * day);
        pixels[4 * i + 1] = Math.round(255 * maria);
        pixels[4 * i + 3] = 255;
      }
    }
    const texture = new THREE.DataTexture(pixels, size, size);
    texture.generateMipmaps = true;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.needsUpdate = true;
    return texture;
  }

  function moonDisc(THREE, lowMemory, clock) {
    const moon = new THREE.Mesh(
      new THREE.PlaneGeometry(52, 52),
      new THREE.ShaderMaterial({
        uniforms: {
          surface: { value: lunarMap(THREE, lowMemory ? 128 : 256) },
          clock,
        },
        transparent: true,
        depthWrite: false,
        vertexShader: `
          varying vec2 p;
          void main() {
            p = position.xy / 12.;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
          }`,
        fragmentShader: `
          varying vec2 p;
          uniform sampler2D surface;
          uniform float clock;
          void main() {
            float r = length(p);
            float mask = 1. - smoothstep(.986, 1.006, r);
            float glow = exp(-4.5 * abs(1. - r));
            vec2 rock = texture2D(surface, .5 + .488 * p).rg;
            vec3 dark = mix(vec3(.10,.09,.32),vec3(.27,.22,.55),rock.g);
            vec3 lit = mix(vec3(.42,.69,1.),vec3(1.,.98,1.),rock.r);
            vec3 limb = mix(vec3(.68,.36,1.),vec3(.28,.87,1.),.5 + .5*p.y);
            vec3 disc = mix(dark,lit,rock.r) + limb * glow * glow * .54;
            vec3 c = mix(limb,disc,mask);
            float a = mask + (1.-mask)*glow*.50;
            // One slow crossing a minute: hull, tail fins, cabin and strobe.
            float pass = mod(clock*.07 + 1.75, 4.8);
            vec2 q = p - vec2(pass - 2.35, -.5 + .045*sin(clock*.31));
            if (abs(q.x) < .7 && abs(q.y) < .34) {
              float hull = (length(q / vec2(.42,.115)) - 1.) * .115;
              float fin = max(abs(q.y) - (-.27-q.x)*.8, max(q.x+.3, -.47-q.x));
              vec2 bay = abs(q - vec2(.04,-.128)) - vec2(.095,.024);
              float ship = 1. - smoothstep(-.012,.012, min(min(hull, fin), max(bay.x,bay.y)));
              // Moonlight along the back, a lit stripe and a row of cabin windows.
              vec3 skin = vec3(.06,.05,.2) + vec3(.4,.56,.98)*smoothstep(-.01,.11,q.y - q.x*.05);
              skin += vec3(1.,.32,.68)*(1.-smoothstep(.006,.016,abs(q.y+.018)))*step(abs(q.x),.28);
              skin += vec3(1.,.82,.5)*step(q.y,-.116)*step(abs(q.x-.04),.085)*step(.4,fract(q.x*28.));
              c = mix(c, skin, ship);
              float lamp = exp(-60.*length(q - vec2(-.48,.0))) * step(.55,fract(clock*.8));
              c += vec3(1.,.2,.3)*lamp*2.4;
              a = max(a, max(ship, lamp));
              a *= 1. - smoothstep(1.7,2.1,abs(pass-2.35));
              a = max(a, mask);
            }
            gl_FragColor = vec4(c, a);
          }`,
      }),
    );
    moon.renderOrder = -3;
    return moon;
  }

  // A tapered broadcast mast, lantern rooms and cantilevered viewing decks.
  // Adjacent pairs share a height and radius at each profile transition.
  function skyline(THREE, lowMemory) {
    const positions = [],
      colors = [];
    const fine = lowMemory ? 12 : 24;
    function tower(x, z, scale, accent, sides = fine) {
      const steel = 0x151241,
        glass = 0x4039a0,
        trim = 0x92faff;
      const profile = [
        [-8, 3.4],
        [9, 2.5, steel],
        [11, 1.7, glass],
        [20, 1.18, steel],
        [21.6, 4.3, glass],
        [22, 4.4, accent],
        [22.7, 4.2, steel],
        [23.55, 3.8, glass],
        [24, 4.4, trim],
        [24.45, 4.3, steel],
        [24.7, 3.75, accent],
        [25.4, 1.05, glass],
        [28.8, 0.74, steel],
        [29.4, 2.1, glass],
        [29.65, 2.1, accent],
        [30.6, 1.8, glass],
        [30.88, 1.9, trim],
        [31.6, 0.54, steel],
        [34, 0.37, glass],
        [34.75, 0.33, accent],
        [39, 0.13, trim],
        [39.55, 0.15, 0xff9ed9],
      ];
      const tint = new THREE.Color();
      function vertex(i, row) {
        const angle = (i * 2 * Math.PI) / sides;
        const [h, radius] = profile[row];
        positions.push(
          x + scale * radius * Math.cos(angle),
          h * scale,
          z + scale * radius * Math.sin(angle),
        );
        colors.push(tint.r, tint.g, tint.b);
      }
      for (let j = 1; j < profile.length; j++) {
        for (let i = 0; i < sides; i++) {
          const material = profile[j][2];
          tint.setHex(material);
          if (material === steel || material === glass) {
            tint.multiplyScalar(
              0.8 + 0.32 * Math.cos((i * 2 * Math.PI) / sides),
            );
            if ((j === 7 || j === 15) && i % 3)
              tint.setHex(i % 2 ? 0xffb78a : 0x6cbeff);
            if (j === 3 && i % (sides / 4) === 0) tint.setHex(accent);
          }
          vertex(i, j - 1);
          vertex(i, j);
          vertex(i + 1, j);
          vertex(i, j - 1);
          vertex(i + 1, j);
          vertex(i + 1, j - 1);
        }
      }
    }
    // Flat facets in the plane facing the rail.
    function quad(a, b, c, d, hex) {
      const tint = new THREE.Color(hex);
      for (const p of [a, b, c, a, c, d]) {
        positions.push(...p);
        colors.push(tint.r, tint.g, tint.b);
      }
    }
    function halo(x, z, y, radius) {
      const steps = lowMemory ? 12 : 28;
      const at = (r, i) => {
        const a = (i * 2 * Math.PI) / steps;
        return [x + r * Math.cos(a), y + r * Math.sin(a), z];
      };
      for (let i = 0; i < steps; i++) {
        const lit = Math.sin(((i + 0.5) * 2 * Math.PI) / steps);
        quad(
          at(radius, i),
          at(radius, i + 1),
          at(radius - 0.9, i + 1),
          at(radius - 0.9, i),
          lit > 0.35 ? 0x9aa6ff : lit > -0.45 ? 0x4b45a8 : 0x231f62,
        );
        quad(
          at(radius - 0.9, i),
          at(radius - 0.9, i + 1),
          at(radius - 1.25, i + 1),
          at(radius - 1.25, i),
          0x6ff6ff,
        );
      }
      // Twin pylons, a crown deck and a mast carry the ring.
      for (const side of [-1, 1]) {
        const out = x + side * (radius + 1.3),
          in_ = x + side * (radius - 0.35);
        quad(
          [out, -8, z],
          [out + side * -2.1, -8, z],
          [in_, y + 1.4, z],
          [in_ + side * 0.7, y + 1.4, z],
          side < 0 ? 0x332c86 : 0x1c1954,
        );
        quad(
          [in_, y + 1.4, z],
          [in_ + side * 0.7, y + 1.4, z],
          [in_ + side * 0.45, y + 2, z],
          [in_ + side * 0.25, y + 2, z],
          0xff62cb,
        );
        for (let h = 2; h < y; h += lowMemory ? 7 : 3.5) {
          const t = (h + 8) / (y + 9.4),
            cx = out + (in_ - out) * t - side * 0.45;
          quad(
            [cx - 0.28, h, z + 0.1],
            [cx + 0.28, h, z + 0.1],
            [cx + 0.28, h + 0.4, z + 0.1],
            [cx - 0.28, h + 0.4, z + 0.1],
            h % 7 < 3.5 ? 0xffd08f : 0x78caff,
          );
        }
      }
      quad(
        [x - 0.22, y + radius - 0.2, z],
        [x + 0.22, y + radius - 0.2, z],
        [x + 0.07, y + radius + 5, z],
        [x - 0.07, y + radius + 5, z],
        0x8f86ff,
      );
      quad(
        [x - 0.3, y + radius + 5, z],
        [x + 0.3, y + radius + 5, z],
        [x + 0.3, y + radius + 5.6, z],
        [x - 0.3, y + radius + 5.6, z],
        0xff9ed9,
      );
    }
    halo(24.5, -108, 17.5, 7.6);
    tower(-15.5, -101, 1, 0xff62cb);
    tower(40, -111, 0.74, 0x5ff6ff);
    if (!lowMemory) {
      tower(-60, -106, 0.79, 0x78caff, 24);
      tower(72, -100, 0.68, 0xde79ff, 24);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(positions, 3),
    );
    geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    const mesh = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        fog: false,
        transparent: true,
      }),
    );
    mesh.renderOrder = -0.8;
    return mesh;
  }

  // A soft optical glow for the main transmission beacon and deck lights.
  // Depth testing lets foreground towers occult the beacon while banking.
  function beacon(THREE) {
    const glow = new THREE.Mesh(
      new THREE.PlaneGeometry(20, 30),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader: `
          varying vec2 p;
          void main(){
            p = position.xy;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
          }`,
        fragmentShader: `
          varying vec2 p;
          void main(){
            vec2 lamp = p - vec2(0.,8.15);
            float star = exp(-1.55*length(lamp));
            star += exp(-.62*abs(lamp.x) - 10.*abs(lamp.y));
            star += exp(-.76*abs(lamp.y) - 13.*abs(lamp.x));
            vec2 deck = vec2(max(abs(p.x)-3.6,0.), p.y + 7.);
            vec3 c = vec3(1.,.42,.65)*star;
            c += vec3(.12,.36,.72)*exp(-.87*length(deck));
            c += vec3(.50,.08,.49)*exp(-.88*length(vec2(p.x*.58,p.y)));
            gl_FragColor = vec4(c,1.);
          }`,
      }),
    );
    glow.position.set(-14.6, 29, -95);
    glow.renderOrder = -0.7;
    return glow;
  }

  // Elevated monorails on both sides. The guideway is straight, so only its
  // columns and seams travel past. Trains follow the same line in any gear.
  const LINE = `
    vec3 onLine(vec3 p, float side) {
      return vec3(side*(8.3-.036*p.z+p.x), -.85-.04*p.z+p.y, p.z);
    }`;
  const CAR = 6,
    PITCH = 6.3,
    CARS = 6,
    TRAIN = CARS * PITCH - (PITCH - CAR);

  function railway(THREE, uniforms, lowMemory) {
    const pos = [],
      normal = [],
      part = [];
    function loft(rows, kind, side, walls) {
      for (let k = 1; k < rows.length; k++) {
        const a = rows[k - 1],
          b = rows[k];
        for (let i = 0; i < a.length; i++) {
          const j = (i + 1) % a.length;
          const dx = a[j][0] - a[i][0],
            dy = a[j][1] - a[i][1];
          const size = Math.hypot(dx, dy) || 1;
          for (const p of [a[i], a[j], b[j], a[i], b[j], b[i]]) {
            pos.push(...p);
            normal.push(...(walls ? walls[i] : [dy / size, -dx / size, 0]));
            part.push(kind, side);
          }
        }
      }
    }
    const box = (w, low, high, z) => [
      [w, low, z],
      [w, high, z],
      [-w, high, z],
      [-w, low, z],
    ];
    // Car section, anticlockwise from the lower outer edge.
    const half = lowMemory
      ? [
          [0.4, 0.13],
          [0.58, 0.3],
          [0.53, 1.06],
          [0.16, 1.3],
        ]
      : [
          [0.4, 0.13],
          [0.56, 0.3],
          [0.58, 0.72],
          [0.53, 1.06],
          [0.38, 1.24],
          [0.16, 1.3],
        ];
    const shell = [
      ...half,
      ...half
        .slice()
        .reverse()
        .map(([x, y]) => [-x, y]),
    ];
    const slice = (z, w = 1, h = 1) =>
      shell.map(([x, y]) => [x * w, 0.13 + (y - 0.13) * h, z]);
    // A long wedge nose at both ends: distance from the tip, width, height.
    const nose = lowMemory
      ? [
          [0, 0.02, 0.2],
          [0.8, 0.9, 0.74],
          [2, 1, 1],
        ]
      : [
          [0, 0.02, 0.2],
          [0.02, 0.56, 0.36],
          [0.3, 0.76, 0.52],
          [0.8, 0.9, 0.74],
          [1.4, 0.98, 0.92],
          [2, 1, 1],
        ];
    const train = nose.map(([z, w, h]) => slice(z, w, h));
    for (let i = 1; i < CARS; i++) {
      const z = i * PITCH;
      // Recessed bellows join the cars.
      if (lowMemory) {
        // The fragment shader retains the bellows markings on the simpler shell.
        train.push(slice(z - PITCH + CAR), slice(z));
      } else {
        train.push(slice(z - PITCH + CAR), slice(z - PITCH + CAR, 0.84, 0.9));
        train.push(slice(z, 0.84, 0.9), slice(z));
      }
    }
    train.push(
      ...nose
        .slice()
        .reverse()
        .map(([z, w, h]) => slice(TRAIN - z, w, h)),
    );
    const gap = lowMemory ? 24 : 12;
    const faces = [
      [1, 0, 0],
      [0, 0, -1],
      [-1, 0, 0],
      [0, 0, 1],
    ];
    for (const side of [-1, 1]) {
      for (let z = -108; z <= 0; z += gap) {
        // A slim column with a hammerhead under the guideway.
        const column = (w, y, d = 0.24) => [
          [w, y, z + d],
          [w, y, z - d],
          [-w, y, z - d],
          [-w, y, z + d],
        ];
        loft(
          [
            column(0.26, -9),
            column(0.2, -1.15),
            column(0.62, -0.5, 0.32),
            column(0.62, -0.32, 0.32),
          ],
          1,
          side,
          faces,
        );
      }
      loft([box(0.44, -0.34, 0.08, -108), box(0.44, -0.34, 0.08, 8)], 0, side);
      loft([box(0.13, 0.08, 0.2, -108), box(0.13, 0.08, 0.2, 8)], 0, side);
      loft(train, 2, side);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
    geo.setAttribute("part", new THREE.Float32BufferAttribute(part, 2));
    const mesh = new THREE.Mesh(
      geo,
      new THREE.ShaderMaterial({
        extensions: { derivatives: true },
        uniforms,
        transparent: true,
        side: THREE.DoubleSide,
        vertexShader:
          LINE +
          `
        attribute vec2 part;
        uniform vec2 trains;
        uniform vec4 flow;
        varying vec3 q, n;
        varying vec2 tag;
        varying float z;
        void main(){
          q = position;
          n = normal;
          tag = part;
          vec3 p = position;
          if (part.x > 1.5) p.z += part.y < 0. ? trains.x : trains.y;
          else if (part.x > .5) p.z += flow.y;
          z = p.z;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(onLine(p,part.y),1.);
        }`,
        fragmentShader: `
        varying vec3 q, n;
        varying vec2 tag;
        varying float z;
        uniform vec2 trains;
        uniform vec4 flow;
        const float TRAIN = ${TRAIN.toFixed(1)};
        // Soft-edged band that widens with the pixel footprint.
        float band(float x, float a, float b, float w) {
          return smoothstep(a-w,a+w,x)*(1.-smoothstep(b-w,b+w,x));
        }
        void main(){
          vec3 tint = tag.y < 0. ? vec3(1.,.36,.80) : vec3(.20,.86,1.);
          vec3 night = vec3(.19,.13,.42);
          vec3 c;
          float sky = .5+.5*n.y;
          float wy = clamp(fwidth(q.y),.004,.12);
          if (tag.x > 1.5) {
            float along = q.z;
            float at = mod(along,${PITCH.toFixed(1)});
            float wz = clamp(fwidth(along),.004,1.);
            float detail = 1.-smoothstep(.16,.62,wz);
            float flank = smoothstep(.45,.9,abs(n.x));
            float tip = min(along,TRAIN-along);
            // Pearl shell under a cool sky, with city light along the flank.
            c = mix(vec3(.13,.12,.31),vec3(.56,.63,.92),sky*sky);
            c += vec3(.20,.17,.36)*flank*smoothstep(.2,1.1,q.y);
            // Roof seams and recessed air-conditioning units.
            float roof = smoothstep(.8,.97,n.y);
            float unit = band(at,1.3,2.5,wz)+band(at,3.6,4.8,wz);
            c *= 1.-.55*roof*unit*(1.-smoothstep(.10,.15+wy,abs(q.x)))*step(2.,tip);
            // Dark skirt, then a lit livery line that dips along the nose.
            c = mix(c,vec3(.045,.04,.13),1.-smoothstep(.29-wy,.29+wy,q.y));
            float drop = 1.-smoothstep(0.,2.,tip);
            float stripe = band(q.y,.40-.12*drop,.46-.11*drop,wy);
            c = mix(c,tint*1.12,stripe*min(1.,.075/wy));
            c += tint*.20*exp(-abs(q.y-.43)*13.)*flank;
            // Continuous glazing with slim posts, two doors and riders.
            float glazed = band(q.y,.62,.99,wy)*flank*smoothstep(1.5,1.6,tip);
            float slot = fract(at/.75);
            float posts = mix(.84,band(slot,.07,.93,wz/.75),detail);
            float seat = floor(along/.375);
            float rider = step(.52,fract(sin(seat*12.99)*437.58));
            float body = length(vec2((fract(along/.375)-.5)*.375,(q.y-.70)*.72));
            vec3 cabin = mix(vec3(.93,.62,.36),vec3(1.,.93,.76),smoothstep(.62,.97,q.y));
            cabin *= .86+.14*sin(floor(along/${PITCH.toFixed(1)})*2.4+1.);
            cabin *= 1.-.62*rider*detail*(1.-smoothstep(.07,.11,body));
            c = mix(c,vec3(.05,.05,.15),glazed);
            c = mix(c,cabin,glazed*posts);
            float door = max(band(at,1.62,2.13,wz),band(at,3.87,4.38,wz));
            float leaf = band(q.y,.32,1.03,wy)*flank*detail*step(2.,tip);
            float jamb = max(band(at,1.58,1.65,wz),max(band(at,2.10,2.17,wz),
              max(band(at,3.83,3.90,wz),band(at,4.35,4.42,wz))));
            c = mix(c,c*.72+tint*.07,door*leaf*(1.-glazed));
            c = mix(c,vec3(.07,.06,.19),jamb*leaf);
            // Bellows between the cars.
            float fold = smoothstep(${CAR.toFixed(1)}-wz,${CAR.toFixed(1)}+wz,at);
            c = mix(c,vec3(.05,.045,.13)*(.8+.3*sin(at*60.)*detail),fold);
            // Wraparound windscreen and lamps on the wedge.
            float cap = 1.-smoothstep(1.35,1.45,tip);
            float screen = cap*smoothstep(.32,.42,tip)*smoothstep(.16,.42,n.y+abs(n.x)*.45)*
              smoothstep(.46-wy,.46+wy,q.y);
            c = mix(c,vec3(.035,.05,.15)+vec3(.13,.24,.46)*smoothstep(.55,1.1,q.y),screen);
            bool lead = tag.y < 0. ? along > TRAIN*.5 : along < TRAIN*.5;
            float lamp = (1.-smoothstep(.10,.34,tip))*band(q.y,.17,.33,wy);
            c = mix(c,lead ? vec3(1.,.97,.88) : vec3(1.,.16,.24),lamp);
          } else {
            c = mix(vec3(.07,.055,.20),vec3(.19,.17,.44),sky);
            c += vec3(.05,.05,.15)*max(0.,n.z);
            if (tag.x < .5) {
              // Neon coping, panel seams and light spilling from the train.
              float wz = clamp(fwidth(z),.004,2.);
              float seam = abs(fract((z-flow.y)/3.)-.5)*3.;
              c *= 1.-.5*(1.-smoothstep(.03,.06+wz,abs(seam-1.44)))*(1.-smoothstep(.2,.8,wz));
              float edge = band(q.y,.0,.07,wy)*step(.3,abs(q.x))*step(.5,abs(n.x));
              c = mix(c,tint*1.05,edge*min(1.,.07/wy));
              c += tint*.12*exp(-abs(q.y-.03)*11.);
              float start = tag.y < 0. ? trains.x : trains.y;
              float under = smoothstep(start-3.,start+1.,z)*(1.-smoothstep(start+TRAIN-1.,start+TRAIN+3.,z));
              c += (tint*.22+vec3(.18,.12,.06))*under*smoothstep(-.3,.1,q.y);
            } else c += tint*.16*exp(-abs(q.y+.35)*5.);
          }
          float away = -z;
          c = mix(c,night,.62*smoothstep(26.,100.,away));
          float fade = 1.-smoothstep(76.,104.,away);
          if (tag.x > .5 && tag.x < 1.5) fade *= smoothstep(-6.4,-3.,q.y-.04*z);
          if (fade < .01) discard;
          gl_FragColor = vec4(c,fade);
        }`,
      }),
    );
    mesh.frustumCulled = false;
    mesh.renderOrder = -0.5;

    // Lamp bloom: white on the oncoming train, red behind the departing one.
    const bloom = new THREE.BufferGeometry(),
      quad = [],
      lamp = [];
    for (const side of [-1, 1])
      for (const [u, v] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        quad.push(u, v, side);
        lamp.push(u, v);
      }
    bloom.setAttribute("position", new THREE.Float32BufferAttribute(quad, 3));
    bloom.setAttribute("uv", new THREE.Float32BufferAttribute(lamp, 2));
    const lights = new THREE.Mesh(
      bloom,
      new THREE.ShaderMaterial({
        uniforms,
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader:
          LINE +
          `
        uniform vec2 trains;
        varying vec2 v;
        varying vec4 hue;
        void main(){
          v = uv;
          bool front = position.z < 0.;
          float z = (front ? trains.x : trains.y) + ${(TRAIN + 0.1).toFixed(1)};
          float size = front ? 2.3 : 1.25;
          hue = front ? vec4(1.,.90,.78,.95) : vec4(1.,.14,.26,.7);
          hue.a *= 1.-smoothstep(76.,104.,-z);
          vec3 p = onLine(vec3(position.x*size,.25+position.y*size,z),position.z);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
        }`,
        fragmentShader: `
        varying vec2 v;
        varying vec4 hue;
        void main(){
          float r = length(v);
          float glow = exp(-6.5*r) + .4*exp(-3.6*abs(v.x)-34.*abs(v.y));
          gl_FragColor = vec4(hue.rgb,hue.a*glow*(1.-smoothstep(.6,1.,r)));
        }`,
      }),
    );
    lights.frustumCulled = false;
    lights.renderOrder = -0.4;
    return [mesh, lights];
  }

  // Paired expressways below the rail, curving through the clouds. Draw
  // lane markings and streams of tail lights in one pass for both sides.
  function roads(THREE, uniforms) {
    const pos = [],
      uv = [],
      sides = [],
      indices = [],
      deck = [];
    // Heights and offsets are measured from the curve, which the shader bends
    // so the road, its supports and the city all travel at one speed.
    function pier(z, side) {
      // The support cross-section flares out to meet the deck edges.
      const start = pos.length / 3;
      for (const [height, width] of [
        [-4.7, 0.28],
        [-0.82, 0.33],
        [0, 1.17],
      ]) {
        pos.push(-width, height, z, width, height, z);
        uv.push(2, height, 3, height);
        sides.push(side, side);
      }
      for (const i of [start, start + 2])
        indices.push(i, i + 1, i + 2, i + 2, i + 1, i + 3);
    }
    for (const side of [-1, 1]) {
      let prev;
      for (let z = -85; z <= 0; z += 10) pier(z, side);
      for (let i = 0; i <= 64; i++) {
        const z = 5 - 2 * i;
        const first = pos.length / 3;
        for (const u of [-1, 1]) {
          pos.push(1.48 * u, 0.09 * u, z);
          uv.push(u, z);
          sides.push(side);
        }
        if (i) deck.push(prev, prev + 1, first, first, prev + 1, first + 1);
        prev = first;
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    geo.setAttribute("side", new THREE.Float32BufferAttribute(sides, 1));
    // No depth writes on the transparent road. Paint all piers first so
    // a distant support cannot cover a nearer section of the deck.
    geo.setIndex(indices.concat(deck));
    const mesh = new THREE.Mesh(
      geo,
      new THREE.ShaderMaterial({
        extensions: { derivatives: true },
        uniforms,
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
        vertexShader: `
        attribute float side;
        uniform vec4 flow;
        varying vec2 lane;
        varying float z;
        void main(){
          lane = uv;
          z = position.z + (uv.x > 1.5 ? mod(flow.x,10.) : 0.);
          float x = 9.15 + 1.16*sin(z*.103-flow.z+side) + position.x;
          float y = -3.3 + .55*sin(z*.14-flow.w+side) + position.y;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(side*x,y,z,1.);
        }`,
        fragmentShader: `
        varying vec2 lane;
        varying float z;
        uniform float clock;
        uniform vec4 flow;
        void main(){
          if (lane.x > 1.5) {
            float rim = 1. - smoothstep(.0, .12, abs(lane.x - 2.1));
            gl_FragColor = vec4(vec3(.06,.045,.17) + vec3(.10,.14,.47)*rim, 
              smoothstep(-3.7,-.5,lane.y)*smoothstep(-85.,-62.,z));
            return;
          }
          float d = abs(lane.x);
          float stripe = abs(d - .82);
          vec3 light = lane.x > 0. ? vec3(1.,.22,.59) : vec3(.16,.8,1.);
          float row = floor(d * 4.);
          float t = fract((lane.y - flow.x + sign(lane.x)*clock*(5.+row)) / (10.+4.*row));
          float detail = 1. - smoothstep(.055, .21, fwidth(lane.x));
          float beam = mix(.29, exp(-abs(fract(d*4.)-.5)*6.), detail);
          float car = smoothstep(.35,.96,t)*(1.-smoothstep(.96,1.,t));
          vec3 c = vec3(.039,.047,.16) + light * (.22*exp(-stripe*6.) + .75*exp(-stripe*48.));
          c += light * beam * (.18 + 1.4*car*detail) + vec3(.5)*beam*smoothstep(.82,.95,t)*car*detail;
          c += light * (.05 + .16*exp(-stripe*9.));
          float fade = smoothstep(-103.,-32.,lane.y)*(1.-smoothstep(.82,1.,d));
          gl_FragColor = vec4(c, fade);
        }`,
      }),
    );
    mesh.renderOrder = -0.25;
    return mesh;
  }

  function make(THREE, { lowMemory }) {
    const group = new THREE.Group(),
      clock = { value: 0 },
      trains = { value: new THREE.Vector2() },
      flow = { value: new THREE.Vector4() };
    const uniforms = { clock, trains, flow };
    const moon = moonDisc(THREE, lowMemory, clock);
    group.add(
      moon,
      skyline(THREE, lowMemory),
      ...railway(THREE, uniforms, lowMemory),
      roads(THREE, uniforms),
    );
    if (!lowMemory) group.add(beacon(THREE));
    const wrap = THREE.MathUtils.euclideanModulo;
    let distance = 0;
    function update(dt, dz, rise, calm) {
      if (!calm) clock.value += dt;
      distance += dz;
      // Each pattern wraps on its own period: lane traffic, columns, bends.
      flow.value.set(
        wrap(distance, 6930),
        wrap(distance, lowMemory ? 24 : 12),
        wrap(distance * 0.103, 2 * Math.PI),
        wrap(distance * 0.14, 2 * Math.PI),
      );
      // One train meets the ship and one runs alongside it. Each turns round
      // out of sight, behind the camera or beyond the haze.
      trains.value.set(
        wrap(distance + clock.value * 16 + 86, 160) - 150,
        wrap(distance - clock.value * 24 + 98, 160) - 150,
      );
      moon.position.set(11 - 5 * rise, 20 + 12 * rise, -99);
      moon.scale.setScalar(0.64 + 0.36 * rise);
    }
    update(0, 0, 0, true);
    return { group, update };
  }
  if (typeof module !== "undefined" && module.exports)
    module.exports = { make };
  else root.NeonMidnight = { make };
})(typeof window !== "undefined" ? window : globalThis);
