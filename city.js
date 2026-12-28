/* Batched sci-fi city beside the rail. The mesh is scenery only. */
(function (root) {
  "use strict";
  // wall, sky reflection, neon trim, warm rooms, distance haze, sign light
  const palette = {
    mid: [0x060e28, 0x3961b1, 0x59c8ea, 0xffca89, 0x534997, 0x886ae2],
    frost: [0x0c1d39, 0x75b9ec, 0x84eeff, 0xffda99, 0x5279ac, 0xb499ff],
    aurora: [0x051a24, 0x37c79c, 0x46ffb4, 0xe8f2bd, 0x1d6660, 0x9a78ff],
    acid: [0x170d2c, 0xb9d94a, 0xc6ff3d, 0xd9b4ff, 0x40305c, 0x8d5cff],
    tokyo: [0x150b22, 0xff6fb0, 0xff5fae, 0xffc27a, 0x4a2450, 0x3fe0ff],
    saturn: [0x1b144d, 0xaa6a40, 0xffca70, 0x91caff, 0x242354, 0xaf85ff],
    atlantis: [0x071941, 0x268eaf, 0x40ffdd, 0xffcc76, 0x063964, 0xbd92ff],
    vice: [0x252041, 0xfda695, 0x79fff1, 0xffda97, 0xa15c72, 0xff74ac],
    mars: [0x2a120e, 0xd88a5c, 0x4fe6d6, 0xffc27a, 0x99503a, 0x4fe6d6],
    sun: [0x1d1326, 0xff8a5c, 0xffb14a, 0xffd59a, 0x73384a, 0x39d8c4],
  };
  // Buildings repeat every LOOP units, from FAR ahead to behind the camera.
  const LOOP = 160,
    FAR = -126,
    GROUND = -9;
  const GLASS = 0,
    METAL = 1,
    LIGHT = 2,
    SIGN = 3,
    TRIMMED = 4;

  function make(THREE, lowMemory) {
    const pos = [],
      uv = [],
      normal = [],
      facade = [],
      span = [],
      origin = [],
      index = [];
    let seed = 0,
      home = 0;
    function vertex(p, n, u, v, kind, w, h) {
      pos.push(...p);
      normal.push(...n);
      uv.push(u, v);
      facade.push(kind, seed);
      span.push(w, h); // Face width and distance below the roof.
      origin.push(home);
      return pos.length / 3 - 1;
    }
    const box = (w, d) => [
      [-w / 2, -d / 2],
      [w / 2, -d / 2],
      [w / 2, d / 2],
      [-w / 2, d / 2],
    ];
    const cut = (w, d, k = 0.24) => {
      const a = w / 2,
        b = d / 2,
        c = Math.min(w, d) * k;
      return [
        [c - a, -b],
        [a - c, -b],
        [a, c - b],
        [a, b - c],
        [a - c, b],
        [c - a, b],
        [-a, b - c],
        [-a, c - b],
      ];
    };
    // One storey block. `slant` tilts its roof along x, `scale` tapers it.
    function block(x, z, y, h, shape, kind, scale = 1, slant = 0, cap = METAL, baseSlope = 0) {
      const top = shape.map(([a, b]) => [
        x + a * scale,
        y + h + a * scale * slant,
        z + b * scale,
      ]);
      const n = shape.length;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n,
          [ax, az] = shape[i],
          [bx, bz] = shape[j],
          w = Math.hypot(bx - ax, bz - az),
          out = [(bz - az) / w, 0, (ax - bx) / w],
          ya = y + ax * baseSlope, yb = y + bx * baseSlope;
        const a = vertex([x + bx, yb, z + bz], out, 0, yb - GROUND, kind, w, top[j][1] - yb);
        vertex([x + ax, ya, z + az], out, w, ya - GROUND, kind, w, top[i][1] - ya);
        vertex(top[i], out, w, top[i][1] - GROUND, kind, w, 0);
        vertex(top[j], out, 0, top[j][1] - GROUND, kind, w, 0);
        index.push(a, a + 1, a + 2, a, a + 2, a + 3);
      }
      const first = pos.length / 3;
      for (const p of top) vertex(p, [0, 1, 0], 0, p[1] - GROUND, cap, 1, 0);
      for (let i = 1; i < n - 1; i++) index.push(first, first + i + 1, first + i);
    }
    const band = (x, z, y, shape, scale) =>
      block(x, z, y, 0.16, shape, LIGHT, scale);
    const mast = (x, z, y, h) => {
      block(x, z, y, h, box(0.2, 0.2), METAL, 0.3);
      block(x, z, y + h, 0.22, box(0.2, 0.2), LIGHT);
    };
    // A lit sign standing off the wall that faces the rail.
    function sign(x, z, y, w, d, h) {
      const side = x > 0 ? -1 : 1,
        face = x + side * (w / 2 + 0.22);
      block(face, z + d * 0.16, y, h, box(0.16, 1.5), SIGN);
    }

    function tower(x, z, w, d, h, style) {
      seed++;
      home = z;
      const y = GROUND;
      if (style === 5) {
        // A terraced observatory with a cantilevered viewing deck. The
        // staggered volumes leave a dark recess under each occupied storey.
        const base=cut(w,d,.18);
        block(x,z,y,h*.52,base,GLASS,.96);
        const tilt=Math.sign(x);
        for (let k=0; k<3; k++) {
          const cx=x+tilt*k*.13*w, level=y+h*(.52+.14*k);
          const terrace=box(w*(.96-.21*k),d*(.88-.12*k));
          block(cx,z,level,h*.14,terrace,GLASS,.97);
          band(cx,z,level+h*.133,terrace,1.09);
        }
        block(x+tilt*w*.27,z,y+h*.94,h*.06,box(w*.24,d*.39),METAL,.7);
        mast(x+tilt*w*.27,z,y+h,h*.14);
      } else if (style === 4) {
        // Offset oval terraces taper into a split antenna crown.
        const oval = Array.from({ length: 8 }, (_, i) => {
          const a = i * Math.PI / 4;
          return [w * .49 * Math.cos(a), d * .5 * Math.sin(a)];
        });
        for (let i = 0; i < 3; i++) {
          const deck = oval.map(([u, v]) => [u * (1 - .16*i), v * (1 - .16*i)]);
          const cx = x + Math.sign(x) * w * i * .07;
          const floor = y + h * i / 3;
          block(cx, z, floor, h / 3, deck, GLASS, .94);
          band(cx, z, floor + h / 3, deck, 1.04);
        }
        mast(x, z, y+h, h*.17);
        mast(x + Math.sign(x)*w*.28, z, y+h, h*.09);
      } else if (style === 0) {
        // Chamfered spire: three narrowing stages and a tall mast.
        const s = cut(w, d);
        block(x, z, y, h * 0.6, s, TRIMMED, 0.94);
        band(x, z, y + h * 0.6, s, 0.97);
        const t = cut(w * 0.76, d * 0.76);
        block(x, z, y + h * 0.6, h * 0.27, t, GLASS, 0.9);
        const u = cut(w * 0.5, d * 0.5);
        block(x, z, y + h * 0.87, h * 0.13, u, GLASS, 0.5);
        mast(x, z, y + h, h * 0.2);
      } else if (style === 1) {
        // Setback tower: a broad base, slim shaft and lit terraces.
        block(x, z, y, h * 0.34, box(w, d), GLASS);
        band(x, z, y + h * 0.34, box(w, d), 1);
        block(x, z, y, h * 0.7, box(w * 0.74, d * 0.78), TRIMMED);
        block(x, z, y, h * 0.93, box(w * 0.5, d * 0.54), GLASS);
        band(x, z, y + h * 0.93, box(w * 0.5, d * 0.54), 1);
        block(x, z, y + h * 0.93, h * 0.07, box(w * 0.3, d * 0.3), METAL, 0.7);
        // Paired structural piers frame the sign on the track side.
        for (const side of [-1, 1]) {
          const px = x - Math.sign(x) * w * 0.37, pz = z + side * d * 0.35;
          block(px, pz, y + h * 0.34, h * 0.39, box(0.36, 0.38), METAL, 0.72);
          band(px, pz, y + h * 0.73, box(0.26, 0.28), 1);
        }
        sign(x, z, y + h * 0.42, w * 0.76, d, h * 0.24);
      } else if (style === 2) {
        // Twin blades with sloping roofs, joined by a lit sky bridge.
        const a = w * 0.27,
          s = box(w * 0.42, d);
        block(x - a, z, y, h, s, TRIMMED, 1, 0.9);
        block(x + a, z + 0.7, y, h * 0.8, s, TRIMMED, 1, -0.9);
        // Follow each pitched roof with a luminous fascia.
        for (const side of [-1, 1]) {
          const roof = y + (side < 0 ? h : h * 0.8);
          block(x + side * a, z + (side < 0 ? 0 : 0.7), roof, 0.18,
            box(w * 0.42, d), LIGHT, 1, -side * 0.9, METAL, -side * 0.9);
        }
        block(x, z + 0.3, y + h * 0.52, 0.8, box(w * 0.3, d * 0.4), GLASS);
        band(x, z + 0.3, y + h * 0.52 - 0.16, box(w * 0.3, d * 0.42), 1);
      } else {
        // Drum tower: a round shaft with a wider crown deck.
        const s = cut(w * 0.8, d * 0.8, 0.29);
        block(x, z, y, h * 0.84, s, GLASS, 0.96);
        band(x, z, y + h * 0.84, s, 1.12);
        block(x, z, y + h * 0.85, h * 0.07, s, METAL, 1.14);
        band(x, z, y + h * 0.92, s, 1.14);
        block(x, z, y + h * 0.92, h * 0.08, s, GLASS, 0.62);
        mast(x + w * 0.1, z, y + h, h * 0.12);
      }
    }
    // Rows on both sides: x, z, width, depth, height, style.
    const buildings = [
      [-14.6, -8, 5.4, 5.6, 19, 1],
      [15.6, -17, 5.6, 5.4, 17, 0],
      [-14.7, -27, 6.4, 5.8, 26, 4],
      [15.9, -37, 6.4, 5, 16, 2],
      [-16.2, -46, 6.6, 6.1, 22, 5],
      [13.8, -56, 6.2, 5.2, 29, 4],
      [-14.2, -66, 5.6, 5, 21, 3],
      [14.2, -76, 5.5, 5, 17, 5],
      [-17.2, -87, 6.4, 5.4, 32, 4],
      [15.4, -97, 5, 5, 23, 0],
      [-14.2, -107, 5.2, 5, 20, 0],
      [14.8, -117, 5.6, 5.4, 19, 2],
      [-15.6, 6, 5.6, 5.4, 22, 2],
      [15.2, 16, 5.2, 5, 21, 3],
      [-24, -18, 6.6, 6.4, 28, 3],
      [25, -28, 6.8, 6.2, 30, 4],
      [-26, -52, 7, 6.4, 30, 5],
      [26.5, -66, 7, 6.4, 33, 2],
      [-24.5, -80, 6.8, 6.4, 30, 2],
      [26, -92, 6.6, 6.6, 35, 0],
      [-26, -112, 6.6, 6.6, 34, 1],
      [25, 4, 6.6, 6.4, 29, 3],
      [-41, -36, 9, 8, 36, 1],
      [42, -48, 8.6, 8, 38, 0],
      [-43, -96, 9, 8, 41, 2],
      [41, -110, 9, 8, 37, 3],
    ];
    buildings.forEach((row, i) => {
      if (!lowMemory || i < 14 || i % 2 === 0) tower(...row);
    });

    const g = new THREE.BufferGeometry();
    const add = (name, list, size) =>
      g.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
    add("position", pos, 3);
    add("normal", normal, 3);
    add("uv", uv, 2);
    add("facade", facade, 2);
    add("span", span, 2);
    add("origin", origin, 1);
    g.setIndex(index);
    const names = ["wall", "reflection", "neon", "warm", "haze", "signs"];
    const uniforms = { finish: { value: 0 }, travel: { value: 0 } };
    for (const name of names) uniforms[name] = { value: new THREE.Color() };
    // Both passes use exactly the same coverage; zero-alpha fragments never own depth.
    const coverage = `
      float cityCoverage(float height, float fade){
        return fade * smoothstep(1.9, 6.2, height);
      }
      `;
    const m = new THREE.ShaderMaterial({
      uniforms,
      extensions: { derivatives: true },
      transparent: true,
      depthWrite: false,
      vertexShader: `
      attribute vec2 facade, span; attribute float origin;
      uniform float travel;
      varying vec2 cells, size, data; varying vec3 face, eye; varying float near;
      void main(){
        cells = uv; size = span; data = facade;
        face = normalMatrix * normal;
        float home = mod(origin + travel - (${FAR.toFixed(1)}), ${LOOP.toFixed(1)}) + (${FAR.toFixed(1)});
        vec3 at = position;
        at.z += home - origin;
        // Towers stand still and clear out of the distant haze as they near.
        near = smoothstep(${(FAR + 4).toFixed(1)}, ${(FAR + 64).toFixed(1)}, home);
        vec4 p = modelViewMatrix * vec4(at, 1.);
        eye = p.xyz;
        gl_Position = projectionMatrix * p;
      }`,
      fragmentShader: `
      uniform float finish;
      uniform vec3 wall, reflection, neon, warm, haze, signs;
      varying vec2 cells, size, data; varying vec3 face, eye; varying float near;
      ${coverage}
      float rand(vec2 p){
        vec3 q = fract(vec3(p.xyx) * .1031 + floor(data.y + .5) * .137);
        q += dot(q, q.yzx + 33.33);
        return fract((q.x + q.y) * q.z);
      }
      void main(){
        float kind = floor(data.x + .5), far = length(eye);
        vec3 n = normalize(face), look = eye / far;
        // Walls seen edge-on mirror the bright horizon.
        float rim = pow(clamp(1. - abs(dot(n, look)), 0., 1.), 3.);
        float up = cells.y;
        vec3 c = wall * (.62 + .5 * max(n.z, 0.) + .5 * max(n.y, 0.));
        if (kind < .5 || kind > 3.5) {
          float district = mod(floor(data.y + .5), 3.);
          float columns = max(2., floor(size.x / (.42 + .13*district)));
          vec2 grid = vec2(cells.x / size.x * columns, up / (.49 + .09*district));
          vec2 id = floor(grid), f = grid - id, w = fwidth(grid);
          vec2 soft = clamp(w * .7, .02, .4);
          vec2 pane = smoothstep(vec2(.16,.24) - soft, vec2(.16,.24) + soft, f)
                    * (1. - smoothstep(vec2(.84,.80) - soft, vec2(.84,.80) + soft, f));
          float glass = pane.x * pane.y;
          // Whole storeys and office blocks switch on together.
          float storey = rand(vec2(id.y, 7.));
          float office = rand(floor(id / vec2(3., 2.)) + 19.);
          float room = rand(id + 41.);
          float lit = step(.60, office * .62 + storey * .38) * step(.22, room);
          lit = max(lit, step(.955, room));
          float service = step(mod(id.y + floor(data.y + .5) * 3., 11.), .5);
          vec3 lamp = mix(warm, mix(neon, vec3(1.), .35), step(.66, rand(vec2(floor(id.y / 5.), 3.))));
          vec3 on = lamp * (.42 + .58 * room);
          vec3 off = wall * 1.5 + reflection * (.05 + .10 * f.y);
          vec3 panes = mix(c, mix(off, on, lit), glass * (1. - service));
          // Far away the panes merge into an even glow instead of flickering.
          vec3 blend = mix(c, mix(off, on, lit), .42 * (1. - service));
          c = mix(panes, blend, smoothstep(.45, 1.1, max(w.x, w.y)));
          c += reflection * rim * mix(.16, .42, smoothstep(2., 26., up));
          // Broad reflections stay continuous across the window grid.
          float height = up * .34 + data.y;
          float edgeDist = min(cells.x, size.x - cells.x);
          float bevel = 1. - smoothstep(.02, .12 + fwidth(cells.x), edgeDist);
          float sheen = smoothstep(.1, .95, sin(height + n.x * 2.));
          if (finish == 1.) {
            // Cold, reflective corners and shadowed seams under each ledge.
            float frostLine = smoothstep(.24, .49, f.y);
            float glint = 1. - smoothstep(.0, .27, abs(look.y + n.x * .14 - .18));
            c += reflection * (.04 + .16 * sheen + .18 * rim + .15 * glint);
            c += neon * (.22 * bevel + .14 * glass * (1. - frostLine));
            c += signs * service * (.12 + .16 * sheen);
            c *= .68 + .32 * smoothstep(.15, 1., size.y);
          } else if (finish == 2.) {
            // Smooth moon reflection on blue glass above the express line.
            float moon = max(0., dot(reflect(-look,n), normalize(vec3(.28,.42,.86))));
            c *= .5 + .37 * smoothstep(6.,21.,up);
            float sky = clamp(.44+1.5*look.y,0.,1.);
            c += vec3(.13,.28,.64)*sky*(.21+.35*glass);
            c += vec3(.29,.46,.92) * pow(moon, 18.) * (.22 + .58*glass);
            float horizon = 1. - smoothstep(.0, .44, abs(look.y - .09));
            vec3 sunset = mix(signs, reflection, smoothstep(-.7, .7, look.x + n.x));
            c += sunset * (.024 + .12*horizon) * (.35 + glass * .65);
            c += reflection * (.17 * rim + .066 * sheen) + neon * bevel * .14;
            float strip = 1. - smoothstep(.04, .16 + w.y, abs(f.y - .62));
            c += signs * service * (.08 + .36 * strip);
          } else if (finish == 3.) {
            float curtain = sin(height + 1.6 * sin(cells.x * .85 + data.y));
            c += mix(signs, neon, .5 + .5 * curtain) * (.08 + .25 * sheen);
          } else if (finish == 4.) {
            // Acid: diagonal hazard markings on mechanical floors.
            float stripe = sin(cells.x * 6. - up * 5.);
            float detail = 1. - smoothstep(.12, .55, fwidth(cells.x));
            c += neon * service * (.24 + .22 * stripe * detail);
            c += signs * bevel * .42;
          } else if (finish == 5.) {
            float sunset = smoothstep(.0, .85, 1. - abs(look.y) * 4.);
            c += mix(signs * .12, warm * .46, sunset) * (.5 + .5 * n.z);
          }
          if (kind > 3.5) {
            float edge = min(cells.x, size.x - cells.x), e = fwidth(cells.x);
            c += neon * (1. - smoothstep(.05, .07 + e * 1.4, edge)) * .85;
            c += neon * exp(-edge * 5.) * .16;
          }
        } else if (kind < 1.5) {
          c += reflection * (.07 + rim * .4);
        } else if (kind < 2.5) {
          c = mix(neon, vec3(1.), .3);
          if (finish == 2. && mod(data.y, 3.) < 1.) c = mix(signs, vec3(1.), .28);
        } else {
          // Sign: glyph blocks inside a lit frame.
          vec2 q = vec2(cells.x / size.x, fract(up / 1.25));
          vec2 dots = floor(vec2(q.x * 5., up / .25));
          float ink = step(.45, rand(dots)) * step(.14, q.x) * step(q.x, .86) * step(.2, q.y);
          float frame = 1. - step(.07, min(q.x, 1. - q.x));
          c = signs * (.22 + .95 * max(ink, frame));
        }
        // Snow settles on caps and spills unevenly over facade edges.
        if (finish == 1. && (kind < 1.5 || kind > 3.5)) {
          float crust = .16 + .06 * sin(cells.x * 4. + data.y);
          float aa = .025 + fwidth(size.y);
          float snow = 1. - smoothstep(crust, crust + aa, size.y);
          // Tapered icicles under wind-loaded cornices. Fade fine tips
          // before their spacing drops below a couple of pixels.
          float slot = cells.x * 4.5;
          float detail = 1. - smoothstep(.28, .72, fwidth(slot));
          float drop = max(0., size.y - crust);
          float reach = .12 + .62 * rand(vec2(floor(slot), 12.));
          float tip = drop / reach + abs(fract(slot) - .5) * 2.4;
          float ice = (1. - smoothstep(.62, 1.1, tip)) * detail;
          c = mix(c, neon, .72 * ice);
          c = mix(c, mix(neon, vec3(1.), .83), snow);
        }
        // Light from the streets under the cloud, then distance haze.
        c += neon * exp(-max(up - 1.6, 0.) * .30) * .26;
        c = mix(c, haze, smoothstep(34., 130., far) * .74);
        // The feet dissolve into the cloud deck.
        float alpha = cityCoverage(up, near);
        if (alpha <= 0.) discard;
        gl_FragColor = vec4(c, alpha);
      }`,
    });
    const mesh = new THREE.Mesh(g, m);
    // The shader moves the buildings, so the stored bounds do not apply.
    mesh.frustumCulled = false;
    // Before the walls, sparks and other see-through parts.
    mesh.renderOrder = -0.5;
    // Lay down depth first, so a half-clear tower shows only its front walls.
    // Only compute coverage in the depth pass, not windows, signs or reflections.
    const solid = new THREE.ShaderMaterial({
      uniforms: { travel: uniforms.travel },
      vertexShader: m.vertexShader,
      fragmentShader: `
        varying vec2 cells; varying float near;
        ${coverage}
        void main(){
          if (cityCoverage(cells.y, near) <= 0.) discard;
          gl_FragColor = vec4(1.);
        }`,
      transparent: true,
      colorWrite: false,
      depthWrite: true,
    });
    const depth = new THREE.Mesh(g, solid);
    depth.frustumCulled = false;
    depth.renderOrder = -0.6;
    mesh.add(depth);
    mesh.userData.setTheme = (key) => {
      uniforms.finish.value = ["frost", "mid", "aurora", "acid", "sun"].indexOf(key) + 1;
      const p = palette[key] || palette.mid;
      names.forEach((name, i) => uniforms[name].value.setHex(p[i]));
    };
    mesh.userData.travel = (distance) => {
      uniforms.travel.value = (uniforms.travel.value + distance) % LOOP;
    };
    // Scenery that hangs on the towers follows the same path.
    Object.assign(mesh.userData, { rows: buildings, loop: LOOP, far: FAR });
    mesh.userData.clock = uniforms.travel;
    mesh.userData.setTheme("mid");
    return mesh;
  }
  const api = { make };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.NeonRailCity = api;
})(typeof window !== "undefined" ? window : globalThis);
