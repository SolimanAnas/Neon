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

  // Paired expressways below the rail, curving through the clouds. Draw
  // lane markings and streams of tail lights in one pass for both sides.
  function roads(THREE, clock, lowMemory) {
    const pos = [],
      uv = [],
      indices = [],
      deck = [];
    function pier(
      x,
      y,
      z,
      foot = -8,
      list = indices,
      drop = 0.82,
      stem = 0.33,
      cap = 1.17,
    ) {
      // The support cross-section flares out to meet the deck edges.
      const start = pos.length / 3;
      for (const [height, width] of [
        [foot, stem - 0.05],
        [y - drop, stem],
        [y, cap],
      ]) {
        pos.push(x - width, height, z, x + width, height, z);
        uv.push(2, height, 3, height);
      }
      for (const i of [start, start + 2])
        list.push(i, i + 1, i + 2, i + 2, i + 1, i + 3);
    }
    for (const side of [-1, 1]) {
      let prev;
      for (let i = 0; i <= 64; i++) {
        const z = 5 - 2 * i;
        const x = 9.15 + 1.16 * Math.sin(z * 0.103 + side);
        const y = -3.3 + 0.55 * Math.sin(z * 0.14 + side);
        if (i % 5 === 0 && i < 43) pier(side * x, y, z);
        const first = pos.length / 3;
        for (const u of [-1, 1]) {
          pos.push(side * (x + 1.48 * u), y + 0.09 * u, z);
          uv.push(u, z);
        }
        if (i) deck.push(prev, prev + 1, first, first, prev + 1, first + 1);
        prev = first;
      }
    }
    // Side-on elevated express lines. Keep the train and deck in the road batch.
    for (const side of [-1, 1]) {
      // Columns stand on the expressway, so they paint over it, far to near.
      for (let z = -82; z <= -10; z += lowMemory ? 18 : 12)
        pier(
          side * (8.3 - 0.036 * z),
          -0.85 - 0.04 * z,
          z,
          -3.3 + 0.55 * Math.sin(z * 0.14 + side),
          deck,
          0.4,
          0.17,
          0.5,
        );
      const start = pos.length / 3;
      for (const z of [-87, -8]) {
        for (const v of [0, 1]) {
          pos.push(side * (8.3 - 0.036 * z), -0.85 + 1.55 * v - 0.04 * z, z);
          uv.push(5 + v, side * z);
        }
      }
      deck.push(start, start + 1, start + 2, start + 2, start + 1, start + 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    // No depth writes on the transparent road. Paint all piers first so
    // a distant support cannot cover a nearer section of the deck.
    geo.setIndex(indices.concat(deck));
    const mesh = new THREE.Mesh(
      geo,
      new THREE.ShaderMaterial({
        extensions: { derivatives: true },
        uniforms: { clock },
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
        vertexShader: `
        varying vec2 lane;
        void main(){
          lane = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
        }`,
        fragmentShader: `
        varying vec2 lane;
        uniform float clock;
        void main(){
          if (lane.x > 4.) {
            float y = lane.x-5.;
            float run = mod(lane.y - clock*9.+36., 58.);
            float car = fract(run/6.);
            float fade = 1.-smoothstep(58.,87.,abs(lane.y));
            vec3 tint = lane.y < 0. ? vec3(.3,.86,1.) : vec3(.96,.56,.94);
            vec3 body = vec3(.06,.09,.22);
            if (y > .16) {
              if (run > 23.98 || car < .028 || y > .98-.32*smoothstep(.84,1.,car)) discard;
              body += tint*(.17 + .35*y);
              if (y > .42 && y < .8) body = fract(car*6.) < .72 ?
                mix(vec3(.37,.58,.82),vec3(1.,.78,.48),step(.38,fract(floor(run)*.43))) : body*.28;
            }
            if (abs(y-.18)<.044 || abs(y-.33)<.026) body = tint;
            gl_FragColor = vec4(body, fade);
            return;
          }
          if (lane.x > 1.5) {
            float rim = 1. - smoothstep(.0, .12, abs(lane.x - 2.1));
            gl_FragColor = vec4(vec3(.06,.045,.17) + vec3(.10,.14,.47)*rim, smoothstep(-7.,-3.8,lane.y));
            return;
          }
          float d = abs(lane.x);
          float stripe = abs(d - .82);
          vec3 light = lane.x > 0. ? vec3(1.,.22,.59) : vec3(.16,.8,1.);
          float row = floor(d * 4.);
          float t = fract((lane.y + sign(lane.x)*clock*(5.+row)) / (10.+4.*row));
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
      clock = { value: 0 };
    const moon = moonDisc(THREE, lowMemory, clock);
    group.add(moon, skyline(THREE, lowMemory), roads(THREE, clock, lowMemory));
    if (!lowMemory) group.add(beacon(THREE));
    function update(dt, rise, calm) {
      if (!calm) clock.value += dt;
      moon.position.set(11 - 5 * rise, 20 + 12 * rise, -99);
      moon.scale.setScalar(0.64 + 0.36 * rise);
    }
    update(0, 0, true);
    return { group, update };
  }
  if (typeof module !== "undefined" && module.exports)
    module.exports = { make };
  else root.NeonMidnight = { make };
})(typeof window !== "undefined" ? window : globalThis);
