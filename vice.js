// Vice Coast. All coordinates are in rail units. Only the scenery moves:
// flight, rewards and the course generator never consume this world's seed.
(function (root) {
  "use strict";

  const LOOP = 168, WATER = -5.4;
  const HUB_X = -17, HUB_Y = 18, RADIUS = "9.8", FIXED = 999;
  const noise = `
    float hash(vec2 p) {
      vec3 q = fract(p.xyx * vec3(.1031, .1030, .0973));
      q += dot(q, q.yzx + 33.33);
      return fract((q.x + q.y) * q.z);
    }
    float soft(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      f = f * f * (3. - 2. * f);
      return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x),
                 mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y);
    }`;

  // Sky and ocean share one continuous horizon, sun direction and surface.
  // Work in the banking backdrop's coordinates, independent of aspect ratio.
  const backdrop = `
    varying vec3 ray, eye;
    uniform float clock, travel;
    const vec2 SUN = vec2(-.132, .158);
    ${noise}
    vec3 sky(vec2 p) {
      float h = p.y;
      vec3 c = mix(vec3(1., .73, .51), vec3(.95, .407, .48), smoothstep(.01, .23, h));
      c = mix(c, vec3(.36, .22, .52), smoothstep(.16, .42, h));
      c = mix(c, vec3(.015, .17, .29), smoothstep(.34, .68, h));
      float r = length(p - SUN);
      c += vec3(.31, .18, .035) * exp(-5.2 * r);
      c += vec3(.29, .30, .09) * exp(-26. * abs(r - .079));
      c = mix(c, mix(vec3(1., .78, .32), vec3(1., 1., .84), smoothstep(.08, .232, h)),
              1. - smoothstep(.078, .080, r));

      // Thin banks of cirrus, with warm light caught under their edges.
      vec2 q = vec2(p.x * 4.7 + .007 * clock, h * 29.);
      #ifdef COMPACT
        float cloud = soft(q + vec2(0., p.x*.9));
      #else
        q.y += .43 * soft(q * .53) + p.x * .72;
        float cloud = .71 * soft(q) + .29 * soft(q * 2.4);
        cloud += .056 * (soft(q * 11.) - .5);
      #endif
      float wisp = smoothstep(.47, .72, cloud) * (1. - smoothstep(.25, .63, h));
      c = mix(c, mix(vec3(1., .685, .475), vec3(.53, .235, .42), smoothstep(.56, .78, cloud)),
              wisp * (.12 + .52 * smoothstep(.073, .22, r)));
      vec2 cell = p * 66.;
      float star = hash(floor(cell) + 4.);
      float spot = length(fract(cell) - .5);
      c += smoothstep(.31, .59, h) * smoothstep(.92, 1., star) * (1. - smoothstep(.01, .104, spot));

      // Two distant strips of skyline around the entrance to the bay.
      float coast = smoothstep(.068, .37, abs(p.x + .04));
      for (int i = 0; i < 2; i++) {
        vec2 block = vec2(p.x * (66. - float(i) * 20.), float(i));
        float k = hash(floor(block));
        float roof = .005 + (.026 + .08 * coast) * k * (1. - float(i) * .32);
        roof += .009 * step(.86, k) * step(abs(fract(block.x) - .5), .22);
        vec3 city = mix(vec3(.745, .374, .463), vec3(.365, .236, .412), float(i));
        city += vec3(.39, .24, .11) * (1. - coast) * .72;
        c = mix(c, city, 1. - smoothstep(roof - .001, roof + .001, h));
      }
      return c;
    }

    vec3 ocean(vec2 p) {
      float h = -p.y;
      // Project onto the sea without a second scene render. Compress the
      // ripples at the horizon and broaden the path of reflected sunlight.
      float range = (eye.y - (${WATER})) / max(.025, h);
      vec2 uv = vec2(eye.x + p.x * range, range);
      float t = clock * .46;
      vec2 wave = vec2(uv.x * .92, uv.y * 4.4);
      #ifdef COMPACT
        float swell = .5 + .36*sin(wave.y*.22 + t + .27*wave.x);
      #else
        float swell = soft(wave * .23 + t);
      #endif
      float ripple = soft(wave + vec2(t, 2.1 * swell)) - .5;
      #ifndef COMPACT
        ripple += (soft(wave * 2.7 - t) - .5) * .47;
      #endif
      float cut = smoothstep(.033, .19, h);
      ripple *= cut;
      float chop = (swell - .5) * cut;
      vec3 c = mix(vec3(.85, .43, .49), vec3(.082, .68, .70), smoothstep(.0, .14, h + ripple * .07));
      c = mix(c, vec3(.015, .087, .21), smoothstep(.163, .66, h + .08 * chop));
      c *= 1. + ripple * .50 + chop * .21;

      // Broken pastel reflections run along the two hotel fronts. Keep
      // their phase aligned with the quay as it passes and wraps.
      float side = abs(uv.x);
      float quay = range - eye.z + travel + (p.x < 0. ? 6. : 0.) + 1.9 * ripple;
      float stripe = fract(quay / 14.);
      float glow = smoothstep(4.5, 12., side + 4.6 * ripple) * smoothstep(.03, .16, h);
      if (p.x < 0.) glow *= smoothstep(26., 31., abs(mod(quay, ${LOOP}.0) - 77.));
      vec3 light = mix(vec3(.12, .89, .90), vec3(1., .33, .566), step(.5, fract(quay / 28.)));
      c = mix(c, vec3(.08, .114, .285), glow * .70);
      c += vec3(.0,.21,.19)*smoothstep(.05,.32,h)*(.74+.46*ripple);
      c += light * glow * (.11 + .75 * smoothstep(.17, .57, ripple + .20 * chop)
            + .36 * exp(-27. * abs(stripe - .25)));
      float reflected = abs(p.x - SUN.x + ripple * .155 + chop * .064);
      float width = .050 + h * .115;
      float path = exp(-reflected / width);
      c += vec3(.86, .28, .05) * path * .70;
      float glint = smoothstep(.16, .66, path + .86 * ripple - .56 * h);
      c = mix(c, vec3(1., .74, .34) + vec3(.18, .22, .36) * path, glint);
      return c;
    }
    void main() {
      vec2 p = ray.xy / max(.01, -ray.z);
      vec3 c = p.y >= 0. ? sky(p) : ocean(p);
      // The outer corners stay in blue hour behind the flight HUD.
      c *= 1. - .21 * smoothstep(.45, .92, length(p));
      gl_FragColor = vec4(c + (hash(gl_FragCoord.xy) - .5) / 255., 1.);
    }`;

  // One indexed batch for the whole marina. Origin belongs to the object,
  // not its corners, so even a long yacht crosses the loop intact.
  const vertex = `
    attribute vec3 tint;
    attribute vec2 tag;
    uniform float travel, clock;
    varying vec3 colour;
    varying vec2 st;
    varying float kind, depth, distanceToWrap;
    varying vec3 place;
    void main() {
      vec3 p = position;
      distanceToWrap = mod(tag.x + travel + 131., ${LOOP}.0);
      // Tags past the loop are fixed landmarks: they never stream or fade.
      if (tag.x > 500.) distanceToWrap = 100.;
      else p.z += distanceToWrap - 131. - tag.x;
      st = uv;
      kind = tag.y;
      if (kind < -.5) {
        // The wheel's frame turns about its hub; cabins stay upright.
        float spin = clock * .11;
        if (kind > -1.5) {
          vec2 arm = p.xy - vec2(${HUB_X}., ${HUB_Y}.);
          p.xy = vec2(${HUB_X}., ${HUB_Y}.) + arm * cos(spin) + vec2(-arm.y, arm.x) * sin(spin);
        } else p.xy += ${RADIUS} * (vec2(cos(uv.x + spin), sin(uv.x + spin)) - vec2(cos(uv.x), sin(uv.x)));
      }
      // The landmark also sits in less haze than the streaming quay.
      depth = tag.x > 500. ? 48. : -p.z;
      place = p;
      #ifdef MIRROR
        p.y = 2. * ${WATER} - p.y;
      #endif
      colour = tint;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
    }`;
  const surface = `
    uniform float clock;
    varying vec3 colour;
    varying vec2 st;
    varying float kind, depth, distanceToWrap;
    ${noise}
    vec3 facade(vec3 c) {
      vec2 pane = fract(st);
      vec2 box = abs(pane - .5);
      float aa = clamp(depth * .00125, .008, .13);
      float window = (1. - smoothstep(.336 - aa, .358 + aa, box.x)) *
                     (1. - smoothstep(.255 - aa, .278 + aa, box.y));
      float room = hash(floor(st) + floor(c.rb * 53. + .5));
      vec3 glass = mix(vec3(.073, .074, .183), vec3(.258, .28, .433), pane.y);
      glass = mix(glass, mix(vec3(.98, .54, .405), vec3(1., .93, .63), room),
        smoothstep(.68, .83, room));
      glass *= .79 + .21 * step(.045, box.x);
      vec3 wall = c * (.55 + .34 * pane.y);
      wall *= 1. - .32 * smoothstep(.91, .96, pane.y);
      wall = mix(wall, glass, window);
      wall *= .65 + .35 * smoothstep(0., 5., st.y);
      wall += vec3(.19, .072, .018) * smoothstep(.75, 1., pane.y) * window;
      wall *= 1. - .23 * step(.48, box.x);
      vec3 tube = kind < 1.5 ? vec3(.12, .89, 1.) : vec3(1., .20, .51);
      wall += tube*.14*window*smoothstep(.55,1.,pane.y);
      // Deep horizontal balcony shadows alternate with sunlit plaster.
      float lip = 1.-smoothstep(.055,.17,pane.y);
      wall = mix(wall, c*1.07, lip);
      wall *= .74+.26*smoothstep(.11,.32,pane.y);
      float ribbon = abs(fract(st.y / (kind < 1.5 ? 3. : 5.)) - .03);
      wall += tube * (.25 * max(0.,1.-ribbon*7.) + .71 * (1. - smoothstep(.004, .019, ribbon)));
      return wall;
    }
    void main() {
      vec3 c = colour;
      if (kind > 5.5) {
        // Wide canvas awnings carry alternating coral and ivory panels.
        c=mix(vec3(.96,.33,.29),vec3(1.,.87,.69),step(.5,fract(st.x*8.)));
        c*=.68+.32*st.y;
      } else if (kind > 4.5) {
        vec2 edge=min(st,1.-st);
        float water=.5+.27*sin(67.*st.y-clock)+.19*sin(21.*st.x+44.*st.y+clock);
        c=mix(vec3(.02,.34,.47),vec3(.29,.93,.91),water);
        c+=vec3(.87,.46,.31)*smoothstep(.69,.83,water);
        c=mix(vec3(.98,.73,.61),c,smoothstep(.024,.053,min(edge.x,edge.y)));
      } else if (kind > 3.5) {
        // Neon blade on the corner, with a stepped sunburst inlay.
        float x = abs(st.x - .5), y = st.y;
        float stepTop = .97 - floor(8. * x) * .031;
        float line = abs(fract(st.x * 5.) - .5);
        float bar = smoothstep(.05, .078, y) * (1. - smoothstep(stepTop, stepTop + .01, y));
        c = vec3(.155, .076, .20) + c * bar * (.82 * exp(-5. * line) + .36 * (1. - smoothstep(.06, .15, line)));
      } else if (kind > 2.5) {
        // Tapered split palm leaflets run down both sides of a curved rib.
        float crossLeaf = abs(st.x);
        float blade = fract(st.y * 23. - 1.44 * crossLeaf + .13 * sign(st.x));
        if (crossLeaf > .13 && blade < (.036 + .44 * crossLeaf) * smoothstep(.01, .14, crossLeaf)) discard;
        c *= .66 + .32 * blade + .19 * step(st.x, 0.);
        c += vec3(.11, .079, .01) * (1. - smoothstep(.02, .075, crossLeaf));
      } else if (kind > .5) {
        c = facade(c);
      }
      float mist = smoothstep(22., 130., depth);
      c = mix(c, vec3(.89, .472, .556), mist * .78);
      c *= 1. - .29 * (1. - smoothstep(6., 23., depth));
      gl_FragColor = vec4(c, smoothstep(0., 16., distanceToWrap));
    }`;

  // The larger profile reuses the same buffers below the waterline.
  // Short, broken reflections need neither a second camera nor a render target.
  const reflection = `
    varying vec3 colour, place;
    varying float kind, distanceToWrap;
    uniform float clock;
    ${noise}
    void main() {
      float h = max(0., place.y - (${WATER}));
      float wave = soft(vec2(place.x * 1.6, h * 8. - place.z * .79 + clock * .78));
      float fade = exp(-h * .265) * smoothstep(0., 16., distanceToWrap);
      float strength = mix(.79, .55 * smoothstep(.21, .72, wave), smoothstep(.08, .72, h));
      vec3 tint = mix(vec3(.035, .08, .18), colour, kind > .5 ? .16 : .52);
      gl_FragColor = vec4(tint, strength * fade);
    }`;

  function make(THREE, { lowMemory }) {
    const group = new THREE.Group();
    group.visible = false;
    const travel = { value: 0 }, clock = { value: 0 };
    const sky = new THREE.Mesh(new THREE.SphereGeometry(135, 20, 12),
      new THREE.ShaderMaterial({
        uniforms: { travel, clock },
        defines: lowMemory ? { COMPACT: 1 } : {},
        side: THREE.BackSide, depthWrite: false,
        vertexShader: `
          varying vec3 ray, eye;
          void main() {
            eye = (cameraPosition - modelMatrix[3].xyz) * mat3(modelMatrix);
            ray = position - eye;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
            gl_Position.z = gl_Position.w;
          }`,
        fragmentShader: backdrop,
      }));
    sky.renderOrder = 2;
    group.add(sky);

    let seed = 957, origin = 0;
    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    const pos = [], uv = [], tint = [], tag = [], indices = [];
    function quad(a, b, c, d, colour, shade = 1, kind = 0, w = 1, h = 1, y = 0) {
      const n = pos.length / 3;
      pos.push(...a, ...b, ...c, ...d);
      const x = kind === 3 ? -1 : 0;
      uv.push(x, y, w, y, w, y + h, x, y + h);
      const channel = shift => Math.min(255, Math.round((colour >> shift & 255) * shade));
      const r = channel(16), g = channel(8), bValue = channel(0);
      for (let i = 0; i < 4; i++) {
        tint.push(r, g, bValue);
        tag.push(origin, kind);
      }
      indices.push(n, n + 1, n + 2);
      if (c !== d) indices.push(n, n + 2, n + 3);
    }

    // Blocks only need the side facing the water and the end facing the
    // player. Cap visible terraces and overhangs from the rail's height.
    function block(x, y, z, w, h, d, colour, kind = 0, lit = false) {
      const left = x - Math.sign(x) * w / 2, right = 2 * x - left;
      const front = z + d / 2, back = z - d / 2, top = y + h;
      const floors = Math.max(1, Math.round(h / 1.38));
      quad([left,y,front], [right,y,front], [right,top,front], [left,top,front],
        colour, lit ? 1 : .72, kind, Math.round(w / 1.16), floors);
      quad([left,y,back], [left,y,front], [left,top,front], [left,top,back],
        colour, 1, kind, Math.round(d / 1.16), floors);
      // Omit buried undersides and subpixel trim caps on small GPUs.
      if (lowMemory && top > 1.62 && (lit || kind)) return;
      const cap = top < 1.62 ? top : y;
      quad([left,cap,front], [right,cap,front], [right,cap,back], [left,cap,back],
        colour, lit ? 1 : top < 1.62 ? 1.06 : .52);
    }
    const aqua = 0x64fffa, pink = 0xff79b0, gold = 0xffd49e;
    function hotel(side, z, index, height, far) {
      origin = z;
      const type = index % 3;
      const neon = index % 2 ? pink : aqua;
      const colour = [0xffdebe, 0xff9784, 0xfac7aa, 0x64c8bd, 0xf096b1][index % 5];
      const w = far ? 10 : 7 + type, d = far ? 12 : 10 + type;
      const x = side * ((far ? 25 : 13.35) + w / 2 + random() * 1.45);
      const base = WATER + .64;
      // Streamline Moderne corner suites. The two hotel wings step back
      // behind a curved glass drum with a projecting ivory roof.
      if (!far && type===1) {
        const cx=x-side*(w/2-.48), cz=z+d/2-1.28, r=1.89;
        const point=(a,y,radius)=>[cx-side*Math.cos(a)*radius,y,cz+Math.sin(a)*radius];
        const crown=base+height+.72;
        for (let i=0;i<5;i++) {
          const a=-1.48+i*.77, b=a+.77;
          quad(point(a,base,r),point(b,base,r),point(b,crown,r),point(a,crown,r),
            0xffd4ac,.84+.15*Math.cos(a),1,1,Math.round(height/1.32));
          quad(point(a,crown,r+.19),point(b,crown,r+.19),
            point(b,crown+.31,r+.19),point(a,crown+.31,r+.19),0xffeddb);
        }
      }
      block(x, base, z, w, height, d, far ? 0x776b93 : colour, 1 + index % 2);
      const roof = base + height;
      // Cascade projecting suites toward the water. Alternate recessed
      // penthouses with a broad pastel wing on the lower floors.
      if (!far && type !== 1) {
        for (let k=0; k<(lowMemory ? 2 : 3); k++) {
          const h = height * (.32 - .05*k);
          const floor = base + height * (.345*k - .025*k*k);
          const cx = x - side*(w*.5 + .43 - k*.29);
          const span = d*(.83-.19*k);
          block(cx,floor,z-1,1.74,h,span,colour,type===2 ? 1 : 2);
          block(cx,floor+h,z-1,1.93,.13,span+.23,k===1 ? gold : neon,0,true);
        }
      }
      const ribbon = (y, width, depth, col = neon) =>
        block(x, y, z, width + .18, .115, depth + .18, col, 0, true);
      ribbon(roof, w, d);
      if (far) {
        block(x, roof, z, w * .57, 1.5 + type, d * .8, 0x78648a);
        if (type) block(x, roof + 1.5, z, .14, 4, .18, gold);
        return;
      }

      // Stepped wedding-cake parapets, balcony lips and a vertical blade.
      for (let k = 1; k <= type + 1; k++) {
        const width = w - 1.52 * k, depth = d - 1.65 * k;
        const y = roof + .11 + (k - 1) * .82;
        block(x, y, z, width, .81, depth, colour);
        ribbon(y + .68, width, depth, k === 2 ? gold : neon);
      }
      const edge = x - side * (w / 2 + .33);
      const corner = type===1 ? z-d*.36 : z+d/2-1.52;
      const street=edge-side*1.14;
      quad([street,base+2.16,z-3.3],[street,base+2.16,z+2.4],
        [edge,base+2.78,z+2.4],[edge,base+2.78,z-3.3],gold,1,6);
      const crown = roof + 1.3 + type;
      block(edge, base, corner, .82, crown - base, 1.72, 0x533354);
      const a = edge - .412, b = edge + .412, face = corner + .87;
      quad([a,base,face], [b,base,face], [b,crown,face], [a,crown,face], neon, 1, 4);
      if (type === 1) {
        block(x, roof + 1.5, z, 2.8, 1.7, 3, colour);
        block(x, roof + 3.2, z, 3, .15, 3.2, gold, 0, true);
        block(x, roof + 3.3, z, .105, 2.65, .105, 0x4a325e);
        block(x, roof + 5.92, z, .18, .16, .18, pink, 0, true);
      }
      for (const offset of lowMemory ? [0] : [-.59, 0, .59]) {
        const top = crown + (offset ? -.24 : .36);
        block(edge - side * .45, base + 1, corner + offset, .11, top - base - 1, .135,
          offset ? neon : gold, 0, true);
      }
      if (!lowMemory) {
        ribbon(roof - .44, w, d);
        for (let y = base + 3; y < roof - 1; y += 4.1) {
          block(x, y, z, w + .64, .25, d + .55, colour);
          ribbon(y + .205, w + .64, d + .55);
        }
        block(x, base + 2.2, z, w + 1.32, .29, d + .95, 0x613450);
        ribbon(base + 2.47, w + 1.32, d + .95, gold);
      }
    }

    // Each palm has a bent, narrowing trunk and an umbrella of arched
    // ribbons. Split leaflets are cut by the shader, not individual meshes.
    function palm(x, z, height, size) {
      origin = z;
      const side = Math.sign(x), lean = side * (.42 + 1.11 * random());
      const base = WATER + .56;
      const bend = (t) => x - lean * (2 * t - t * t);
      const wood = (t, s) => [bend(t) + s * (.195 - .103 * t), base + t * height, z];
      for (let i = 0; i < 5; i++) {
        const t = i / 5, u = (i + 1) / 5;
        quad(wood(t,-1), wood(t,1), wood(u,1), wood(u,-1), 0x331e35);
        if (!lowMemory)
          quad(wood(t,-side), wood(t,-side * .63), wood(u,-side * .63), wood(u,-side), 0xb15c58);
      }
      const leaves = lowMemory ? 8 : 12, steps = lowMemory ? 3 : 5;
      const angle = random() * 6.28;
      for (let i = 0; i < leaves; i++) {
        const a = angle + i * 2.4;
        const high = i % 3;
        const span = (3.45 - high * .59 + random() * .53) * size;
        const lift = (2.1 + high * 1.44 + random()) * size;
        const dx = Math.cos(a), dz = Math.sin(a);
        const leaf = (t, sign) => {
          const width = (.02 + .385 * Math.sin(Math.PI * Math.pow(t, .86))) * size * sign;
          return [
            bend(1) + dx * t * span - dz * width,
            base + height + lift * t - 4.26 * size * t * t + width * dx,
            z + dz * t * span + dx * width,
          ];
        };
        for (let j = 0; j < steps; j++) {
          const t = j / steps, u = (j + 1) / steps;
          quad(leaf(t,-1), leaf(t,1), leaf(u,1), leaf(u,-1),
            high === 2 ? 0x216064 : 0x103044, .78 + high * .12, 3, 1, 1 / steps, t);
        }
      }
    }

    // Hull, tapered glass decks, radar post and navigation lights.
    function yacht(x, z, scale, sail) {
      origin = z;
      const tier = (y, w, length, top, beam, end, colour) => {
        const bottom = WATER + y * scale, roof = WATER + top * scale;
        const ring = (y, width, l) => [[-1,-3], [1,-3], [1,l * .52], [.34,l], [-.34,l], [-1,l * .52]]
          .map(([a,b]) => [x + a * width * scale, y, z + b * scale]);
        const a = ring(bottom, w, length), b = ring(roof, beam, end);
        for (let i = 1; i < 6; i++) {
          const j = (i + 1) % 6;
          quad(a[i], a[j], b[j], b[i], colour, [.85, .84, 1., .74, .86, .73][i]);
        }
        quad(b[0], b[1], b[2], b[5], colour);
        quad(b[5], b[2], b[3], b[4], colour);
      };
      tier(0, .92, 3.6, .24, 1.08, 4.3, 0x1a3058);
      tier(.24, 1.08, 4.3, .82, 1.33, 5, 0xffe3cc);
      tier(.82, 1.24, 3.48, 1.23, 1.05, 2.27, 0x1c3960);
      tier(1.23, 1.14, 2.56, 1.48, 1.22, 2.68, 0xffefd8);
      if (sail) {
        const mast = z - scale * .5;
        const corner = [x, WATER + scale * 1.68, mast];
        const top = [x, WATER + scale * 8, mast];
        block(x, corner[1], mast, .054, 6.5 * scale, .054, 0x593856);
        const f = [x + Math.sign(x) * scale * 1.32, corner[1] + .26, mast + scale * 3.15];
        const b = [x - Math.sign(x) * scale * 1.12, corner[1], mast - scale * 2.57];
        const half = top.map((p,i) => (p + f[i]) * .5);
        half[0] += Math.sign(x) * scale * .31;
        const hem = corner.map((p,i) => .90 * p + .10 * top[i]);
        const tip = f.map((p,i) => .90 * p + .10 * half[i]);
        quad(hem, tip, half, top, 0xffd2aa);
        quad(corner, f, tip, hem, 0xff826e);
        quad(corner, b, [x, top[1] - 1.6, mast], corner, 0xd6b4ca);
        return;
      }
      tier(1.48, .92, 1.51, 1.95, .78, .86, 0x29516d);
      tier(1.95, .93, 1.24, 2.1, .96, 1.3, gold);
      block(x, WATER + scale * 2, z - scale, .064, scale * 1.54, .07, 0x615379);
      block(x, WATER + scale * 2.5, z - scale, .75, .11, .22, 0xfff8e2);
      block(x, WATER + scale * 2.1, z + scale * .33, .43, .28, .41, 0xdfbeaa);
      block(x, WATER + scale * 3.5, z - scale, .18, .14, .18, pink, 0, true);
      if (!lowMemory) {
        for (const s of [-1,1])
          for (let j = -2; j < 3; j++)
            block(x + s * 1.25 * scale, WATER + .52 * scale, z + j * scale, .08, .12, .44, 0x303353);
      }
    }

    for (const side of [-1, 1]) {
      // Leave gaps in the street for the harbour, with taller towers
      // farther inland. Stagger the two banks of the channel.
      const heights = side > 0
        ? [8, 16, 0, 11, 24, 9, 0, 18, 10, 0, 14, 10]
        : [14, 0, 8, 21, 0, 0, 0, 0, 10, 16, 9, 0];
      for (let i = 0; i < 12; i++) {
        const z = -14 * i + (side < 0 ? 6 : 0);
        const n = side < 0 ? i + 1 : i;
        if (side < 0 && i >= 4 && i <= 7) {
          if (i === 5) yacht(-12.2, z - 5, .91, true);
          if (i === 7) yacht(-20, z, 1.3, false);
          continue;
        }
        origin = z;
        block(side * 24.5, WATER, z, 28, .66, 14.02, 0x985d66);
        block(side * 10.46, WATER + .46, z, .12, .09, 14.02, n % 2 ? pink : aqua, 0, true);
        // Lit paving, stepped seawalls and open-air pool clubs on vacant lots.
        if (!lowMemory) block(side*11.97,WATER+.66,z,2.86,.05,13.96,0xaa7480);
        if (!lowMemory) block(side*10.72,WATER+.71,z,.27,.09,13.96,0xffc291);
        if (heights[i]) hotel(side, z, n, heights[i], false);
        else {
          const pool=WATER+.82;
          block(side*16,WATER+.66,z,5.56,.15,9.86,0xffd6ad);
          quad([side*13.4,pool,z-4.75],[side*18.6,pool,z-4.75],
            [side*18.6,pool,z+4.75],[side*13.4,pool,z+4.75],aqua,1,5);
          for (const dz of [-3,0,3]) {
            const x=side*13, y=WATER+2.85;
            block(x,WATER+.66,z+dz,.105,2.19,.105,gold);
            for (let j=0;j<6;j++) {
              const rim=a=>[x+Math.cos(a)*1.16,y-.37,z+dz+Math.sin(a)*1.16];
              const tip=[x,y,z+dz];
              quad(rim(j*Math.PI/3),rim((j+1)*Math.PI/3),tip,tip,j%2 ? 0xff7056 : 0xffecce);
            }
          }
        }
        if (i % (lowMemory ? 4 : 2) === 0)
          hotel(side, z - 5, n + 1, 18 + 12 * random(), true);
        if (i % 3 === (side > 0 ? 2 : 1))
          yacht(side * 8.52, z, .83 + random() * .36, i === 8 || i === 10);
        palm(side * 11.5, z + 4.2, 9 + random() * 6.5, 1);
        if (!lowMemory) {
          // Illuminated bollards along the promenade.
          origin = z;
          for (const at of [z - 4.4, z + 2.5]) {
            block(side * 10.76, WATER + .65, at, .18, .66, .18, 0x221939);
            block(side * 10.76, WATER + 1.31, at, .2, .23, .2, gold, 0, true);
          }
        }
        if (!lowMemory && i % 3 === 0) palm(side * 11.7, z - 3.4, 8 + random() * 2, .67);
      }
    }

    function wheel(z) {
      origin = FIXED;
      const R = +RADIUS, rim = lowMemory ? 18 : 36, spokes = lowMemory ? 9 : 18;
      const at = (r, a, dz = 0) => [HUB_X + r * Math.cos(a), HUB_Y + r * Math.sin(a), z + dz];
      const bar = (a, b, width, colour, kind) => {
        const dx = b[0] - a[0], dy = b[1] - a[1], s = width / 2 / Math.hypot(dx, dy);
        quad([a[0] + dy * s, a[1] - dx * s, a[2]], [b[0] + dy * s, b[1] - dx * s, b[2]],
          [b[0] - dy * s, b[1] + dx * s, b[2]], [a[0] - dy * s, a[1] + dx * s, a[2]], colour, 1, kind);
      };
      // A-frame legs and the pier it stands on stay still.
      for (const side of [-1, 1]) {
        bar([HUB_X + side * 6.5, WATER, z - .2], [HUB_X, HUB_Y, z - .2], .8, 0x3a2150, 0);
        bar([HUB_X + side * 6.2, WATER, z - .15], [HUB_X - side * .35, HUB_Y, z - .15], .16, gold, 0);
      }
      block(HUB_X, WATER, z, 17.4, 1.5, 3, 0x3c355c);
      block(HUB_X, WATER + 1.5, z, 17.6, .24, 3.2, pink, 0, true);
      for (let i = 0; i < rim; i++) {
        const a = i * 2 * Math.PI / rim, b = (i + 1) * 2 * Math.PI / rim;
        const tube = Math.floor(i / (rim / 6)) % 2 ? aqua : pink;
        // A dark steel rim carries the neon, so it reads against the sun.
        bar(at(R, a), at(R, b), .95, 0x35204f, -1);
        bar(at(R + .12, a, .05), at(R + .12, b, .05), .3, tube, -1);
        bar(at(R - 1.45, a), at(R - 1.45, b), .34, 0x4d2c62, -1);
      }
      for (let i = 0; i < spokes; i++) {
        const a = i * 2 * Math.PI / spokes;
        bar(at(.5, a), at(R, a), .24, i % 3 ? 0x6a3a70 : gold, -1);
      }
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4, b = a + Math.PI / 4;
        quad(at(0, a, .1), at(1.5, a, .1), at(1.5, b, .1), at(0, b, .1), gold, 1, -1);
      }
      const cabins = lowMemory ? 9 : 12;
      for (let i = 0; i < cabins; i++) {
        const a = i * 2 * Math.PI / cabins, [x, y] = at(R, a);
        const pane = (w, top, bottom, colour) => {
          quad([x - w, y - bottom, z + .2], [x + w, y - bottom, z + .2],
            [x + w, y - top, z + .2], [x - w, y - top, z + .2], colour, 1, -2);
          for (let k = 0; k < 4; k++) uv[uv.length - 8 + 2 * k] = a;
        };
        pane(.82, .25, 1.75, 0x3b2458);
        if (!lowMemory) {
          pane(.92, .05, .42, i % 2 ? pink : aqua);
          pane(.6, .7, 1.22, gold);
        }
      }
    }
    wheel(-100);

    const geometry = new THREE.BufferGeometry();
    for (const [name, data, size] of [["position", pos, 3], ["uv", uv, 2], ["tag", tag, 2]])
      geometry.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
    geometry.setAttribute("tint", new THREE.Uint8BufferAttribute(tint, 3, true));
    geometry.setIndex(indices);
    const marina = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
      uniforms: { travel, clock }, vertexShader: vertex, fragmentShader: surface,
      side: THREE.DoubleSide, transparent: true,
    }));
    marina.renderOrder = -2;
    marina.frustumCulled = false;
    group.add(marina);
    if (!lowMemory) {
      const mirror = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
        uniforms: { travel, clock }, defines: { MIRROR: 1 },
        vertexShader: vertex, fragmentShader: reflection,
        side: THREE.DoubleSide, transparent: true, depthWrite: false,
      }));
      mirror.renderOrder = -1;
      mirror.frustumCulled = false;
      group.add(mirror);
    }

    return {
      group,
      show(on) { group.visible = on; },
      update(dt, dz, calm) {
        travel.value = (travel.value + dz) % LOOP;
        if (!calm) clock.value = (clock.value + dt) % 3600;
      },
    };
  }
  const api = { make, LOOP };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.NeonVice = api;
})(typeof window !== "undefined" ? window : globalThis);
