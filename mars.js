// Mars at dusk. The sky, analytic-normal barchan dunes and single-batch canyon
// scenery (stratified mesas, talus aprons, arches, geodesic bio-domes, landing
// pads, solar arrays and deep-space comms dishes) each use one draw call,
// paired with two optional wind-driven dust particle meshes (5 draws total).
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

    // Shared deterministic noise, Martian blue-sunset palette, height-aware
    // aerial scattering, and filmic highlight roll-off across sky, desert & land.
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
      }
      // Filmic ACES-like shoulder preserving deep canyon shadows and luminous highlights.
      vec3 filmic(vec3 x) {
        vec3 a = max(vec3(0.), x);
        return (a * (2.51 * a + .035)) / (a * (2.43 * a + .59) + .14);
      }`;
    const dusk = `
      const vec3 HAZE = vec3(.74, .27, .155);
      const vec3 BLUE = vec3(.32, .72, 1.12);
      const vec2 SUN = vec2(-.113, .166);
      const vec3 SUN_DIR = normalize(vec3(-.66, .34, -.67));`;

    // 1. Procedural Martian twilight sky: starfield, Milky Way dust band, pale
    // blue Earth, Stickney-grooved Phobos & Deimos, Mie blue sunset aureole,
    // crepuscular shafts, sunlit dust veils, Olympus Mons & 4-tier Valles Marineris.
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

          // Bowl, illuminated far wall, ejecta dust and raised rim. Coordinates
          // stretch at the limb so craters follow the moon's curvature.
          float crater(vec2 q) {
            float radius = length(q);
            float rim = radius - .9;
            return .52 * exp(-72. * rim * rim)
                + (1. - smoothstep(.50, .94, radius)) * (.66 * q.x + .44 * q.y - .35);
          }
          float pits(vec2 p) {
            vec2 cell = floor(p);
            float radius = .07 + .26 * rand(cell + 19.);
            vec2 center = .33 + .34 * vec2(rand(cell + 5.), rand(cell + 37.));
            return crater((fract(p) - center) / radius) * smoothstep(.12, .55, rand(cell + 25.));
          }
          vec3 moon(vec3 sky, vec2 p, float rough, float edge, float grooved) {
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
            // Phobos's iconic Stickney crater tidal striations.
            if (grooved > .5) {
              float gLine = sin((q.x * .82 + q.y * .57) * 34. + soft(q * 5., 99.) * 2.2);
              detail += gLine * .065 * smoothstep(-.2, .5, q.x);
            }
            #ifndef COMPACT
              detail += .48 * pits(q * 9.6) + .22 * (soft(q * 87., 99.) - .5);
            #endif
            float terrain = (ridge - .5) * .88 + detail;
            float incidence = dot(n, normalize(vec3(-.86, -.48, -.30))) + terrain * .40;
            float lit = smoothstep(-.035, .74, incidence);
            // Deep space-shadow night side with subtle rusty Mars-shine bounce on the lower limb.
            vec3 basalt = mix(vec3(.028, .036, .082), vec3(.14, .145, .235), .30 + .34 * n.y + .28 * terrain);
            basalt += vec3(.12, .042, .022) * (1. - smoothstep(-.85, .2, n.y)) * (1. - lit);
            vec3 light = mix(vec3(.88, .35, .17), vec3(1.42, 1.18, .82), lit);
            vec3 c = mix(basalt, light, sqrt(lit)) * clamp(.84 + terrain * .86, .28, 1.38);
            // Crisp grazing terminator rim light.
            c += mix(vec3(.38, .58, .96), vec3(1.35, .94, .52), lit) * .58 * exp(-18. * (1. - min(1., r)));
            c += min(sky, vec3(.40)) * .14;
            return mix(c, sky, smoothstep(1. - edge, 1. + edge, r));
          }

          void main() {
            vec2 p = way.xy / max(.01, -way.z);
            float h = p.y;
            // Scene-referred Martian twilight: molten copper horizon -> crimson dust -> deep space indigo.
            vec3 c = mix(vec3(1.22, .86, .48), vec3(1.12, .36, .16), smoothstep(.02, .20, h));
            c = mix(c, vec3(.32, .14, .24), smoothstep(.12, .35, h));
            c = mix(c, vec3(.022, .062, .155), smoothstep(.26, .48, h));
            c = mix(c, vec3(.006, .012, .046), smoothstep(.43, .72, h));

            // Milky Way dust band & crisp starfield above the dust deck.
            if (h > .21) {
              vec2 s = vec2(p.x, h - .508 - .48 * p.x);
              float cloud = soft(s * 8., 999.) * .65 + soft(s * 24., 999.) * .35;
              float band = exp(-abs(s.y + .105 * (cloud - .5)) * 14.);
              float deep = smoothstep(.21, .42, h);
              c += vec3(.16, .26, .42) * band * cloud * deep;
              float field = stars(p * 57., .115, .85);
              #ifndef COMPACT
                field += stars(p * 142., .162, .77) * (.22 + .46 * band);
              #endif
              c += vec3(1.08, 1.16, 1.32) * field * deep;
              // Earth: the iconic pale blue evening star above the sunset.
              float earth = length(p - vec2(-.048, .439));
              c += BLUE * (1.35 * exp(-earth * earth * 142000.) + .36 * exp(-earth * 130.));
            }

            vec2 delta = p - SUN;
            float off = length(delta);
            // Authentic Martian Mie forward-scattered blue sunset aureole!
            c = mix(c, vec3(.12, .42, 1.05), .97 * exp(-off * off * 27.));
            c += vec3(.26, .14, .055) * exp(-5.2 * off) * min(1., off * 5.);

            // Subtle crepuscular twilight shafts radiating upward from the setting sun.
            if (h > .02 && h < .48) {
              float ang = atan(delta.y, delta.x);
              float rays = pow(.5 + .5 * sin(ang * 15. + .6), 4.) * .65
                         + pow(.5 + .5 * sin(ang * 23. - 1.2), 5.) * .35;
              float fan = exp(-off * 4.4) * smoothstep(.04, .18, off) * smoothstep(.02, .12, h);
              c += mix(vec3(.88, .54, .32), BLUE, exp(-off * 4.8)) * rays * fan * .22;
            }

            if (h > .17) {
              c = moon(c, (p - vec2(.147, .327)) / vec2(.106, .098), .046, .008, 1.);
              c = moon(c, (p + vec2(.206, -.378)) / vec2(-.024, .021), .14, .036, 0.);
            }

            // Sunlit sheets of high-altitude Martian cirrus/dust clouds with backlit gold rims.
            if (h < .44) {
              vec2 q = vec2(p.x * 5.3, h * 34. + 1.6 * p.x);
              q.y += soft(q * .38 + 1., 999.) * 1.45;
              float veil = soft(q, 999.) * .62 + soft(q * 2.24, 999.) * .38;
              #ifndef COMPACT
                veil += (soft(q * 5., 999.) - .5) * .16;
              #endif
              float cloud = smoothstep(.47, .73, veil) * (1. - smoothstep(.17, .42, h));
              vec3 dust = mix(vec3(1.25, .78, .44), vec3(.42, .16, .19), smoothstep(.54, .82, veil));
              dust += BLUE * .35 * exp(-off * 7.);
              c = mix(c, dust, cloud * .50 * smoothstep(.03, .16, off));
            }

            // Limb-darkened Martian sun disc & horizontal atmospheric ice-crystal glare.
            c += vec3(.16, .46, .86) * exp(-off * 19.);
            c += BLUE * .24 * exp(-abs(delta.y) * 360. - abs(delta.x) * 6.5);
            if (off < .042) {
              float sr = off / .037;
              float limb = sqrt(max(.0, 1. - min(1., sr * sr)));
              vec3 sunCol = mix(vec3(1.4, 1.65, 2.0), vec3(2.4, 2.38, 2.25), .35 + .65 * limb);
              c = mix(c, sunCol, 1. - smoothstep(.94, 1.05, sr));
            }

            // Four Valles Marineris canyon rim tiers + Olympus Mons shield caldera with
            // slope-derived lit/shadowed ridge facets and backlit golden crests!
            if (h < .185) {
              float a = p.x;
              float volcano = .118 * (1. - smoothstep(.016, .31, abs(a - .155)))
                - .014 * (1. - smoothstep(.011, .031, abs(a - .155)));
              for (int i = 0; i < 4; i++) {
                float layer = float(i);
                float x = a * (9.5 + 4.8 * layer) + 37. * layer;
                float r0 = .044 * soft(vec2(x, 3.), 99.) + .020 * soft(vec2(x * 3.1, 9.), 99.)
                         + .008 * soft(vec2(x * 13., 7.), 99.);
                float r1 = .044 * soft(vec2(x + .06, 3.), 99.) + .020 * soft(vec2((x + .06) * 3.1, 9.), 99.)
                         + .008 * soft(vec2((x + .06) * 13., 7.), 99.);
                float top = r0 + .052 - .034 * layer + (i == 0 ? .55 * volcano : .0);
                // Slope-derived ridge facet shading: left-facing facets catch the sunset!
                float facet = clamp((r0 - r1) * 18., -1., 1.);
                float sunLit = smoothstep(-.45, .58, facet);
                float depthT = layer / 3.;
                // Atmospheric perspective: far Olympus range is warm hazy; nearer canyon walls step darker & deeper!
                vec3 shadowTone = mix(vec3(.52, .22, .19), vec3(.11, .042, .105), depthT);
                vec3 litTone = mix(vec3(.96, .42, .22), vec3(.44, .14, .13), depthT);
                vec3 tone = mix(shadowTone, litTone, sunLit);
                float strata = soft(vec2(4. * x, h * 95.), 999.);
                tone *= .78 + .34 * strata;
                // Canyon-floor valley mist sits strongest behind far ridges, lighter on the closest wall.
                tone = mix(tone, vec3(.86, .36, .18), .36 * smoothstep(.0, .058, top - h) * (1. - depthT * .52));
                // Crisp sunlit golden crest rim!
                tone += vec3(.34, .24, .12) * exp(-7.5 * off)
                      + vec3(.62, .26, .08) * exp(-135. * abs(h - top)) * (.40 + .60 * exp(-3.5 * off));
                c = mix(c, tone, 1. - smoothstep(-.001, .001, h - top));
              }
              c = mix(HAZE, c, smoothstep(-.072, .016, h));
            }
            c = filmic(c);
            gl_FragColor = vec4(c + (rand(gl_FragCoord.xy) - .5) / 255., 1.);
          }`,
      }),
    );
    sky.renderOrder = 2;
    group.add(sky);

    // 2. Analytic-normal Martian desert: sharp asymmetric wind-carved barchan
    // dunes, 32-degree shadowed slip faces, high-frequency aeolian sand ripples,
    // dark basaltic trough gravel, craters and local outpost ground light-spill!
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
          // Asymmetric sharp-crested Martian barchan dune heightfield (periodic every 160 units).
          float duneField(vec2 p) {
            float warp = soft(p / 20., 8.);
            float sand = soft(p / 8. + warp * 1.5, 20.);
            float phase = p.y * .27488936 + p.x * .24 + warp * 10.5 + sand * 3.2;
            // Steep leeward slip face + windward ramp + sharp sinuous crest!
            float s = sin(phase);
            float sharp = 1. - abs(s);
            float asym = sharp * sharp + .34 * sin(phase + .75);
            return asym * .72 + sand * .28;
          }
          float crater(vec2 p) {
            vec2 k = floor(p);
            k.y = mod(k.y, 4.);
            vec2 center = .31 + .38 * vec2(rand(k + 3.), rand(k + 5.));
            vec2 q = (fract(p) - center) / (.12 + .138 * rand(k));
            float r = length(q);
            float rim = 10. * (r - 1.);
            return (.34 * exp(-rim * rim) - .38 * (1. - smoothstep(.78, 1., r)))
              * (1. + q.y * .74) * step(.55, rand(k + 9.));
          }
          void main() {
            float far = length(eye);
            vec2 p = vec2(at.x, at.y - travel);
            float detail = 1. - smoothstep(18., 68., far);

            // Real world-scale slope normals resolving smooth windward ramps & leeward slip faces.
            float e = .38;
            float h0 = duneField(p);
            float hx = duneField(p + vec2(e, 0.));
            float hz = duneField(p + vec2(0., e));
            vec3 n = normalize(vec3((h0 - hx) / e * 2.15, 1., (h0 - hz) / e * 2.15));

            // Delicate aeolian wind ripples sculpted across sunlit Martian sand!
            float ripple = 0.;
            #ifndef COMPACT
              float ripPhase = p.y * 2.3561945 + p.x * 1.75 + soft(p / 4., 40.) * 5.8;
              ripple = sin(ripPhase) * detail;
              float ripSlope = cos(ripPhase) * .17 * detail;
              n = normalize(n + vec3(ripSlope, 0., ripSlope * .8));
            #endif

            float sunDiff = dot(n, SUN_DIR);
            float lit = smoothstep(-.32, .72, sunDiff);
            vec3 V = normalize(-eye);
            vec3 H = normalize(SUN_DIR + V);
            float sandSpec = pow(max(.0001, dot(n, H)), 22.) * lit;
            float fres = pow(max(.0001, 1. - max(0., dot(n, V))), 3.6);

            // Dark volcanic basaltic gravel in troughs; rich terracotta-ochre on sunlit windward crests!
            float trough = 1. - smoothstep(.16, .66, h0);
            float crest = smoothstep(.64, .95, h0);
            vec3 shadowSand = mix(vec3(.20, .068, .095), vec3(.11, .042, .082), trough);
            vec3 litSand = mix(vec3(1.04, .36, .14), vec3(.56, .19, .12), trough * .52);
            vec3 c = mix(shadowSand, litSand, lit);
            // Warm sunlit crest rim + subtle cool blue sky bounce in shadowed troughs.
            c += vec3(.48, .28, .12) * crest * (.22 + .78 * lit);
            c += BLUE * (1. - lit) * .032;
            c += vec3(.42, .56, .82) * sandSpec * .24 + vec3(.28, .15, .12) * fres * .26;
            c *= .82 + .34 * h0 + crater(p * .025);

            #ifndef COMPACT
              // Keep grain continuous across the 160-unit travel loop (160 * 3.4 = 544).
              float grain = soft(p * 3.4, 544.);
              c *= 1. + (.08 * ripple + .38 * (grain - .5)) * detail;
            #endif

            // Focused teal-amber habitat glow spilling softly onto the sand around each outpost!
            float bp = mod(p.y + 126., 160.) - 126.;
            float spill = exp(-dot(vec2(at.x - 14.2, bp + 31.), vec2(at.x - 14.2, bp + 31.)) * .048)
                        + exp(-dot(vec2(at.x + 13.8, bp + 45.), vec2(at.x + 13.8, bp + 45.)) * .052)
                        + exp(-dot(vec2(at.x - 15.0, bp + 84.5), vec2(at.x - 15.0, bp + 84.5)) * .044)
                        + exp(-dot(vec2(at.x + 14.0, bp + 97.), vec2(at.x + 14.0, bp + 97.)) * .050)
                        + exp(-dot(vec2(at.x + 13.4, bp - 8.), vec2(at.x + 13.4, bp - 8.)) * .050);
            c += vec3(.22, .64, .78) * min(1., spill) * .32;

            // Keep center rail trough moody so obstacles and ship glow pop cleanly.
            c *= .68 + .32 * smoothstep(0., 7.8, abs(at.x));
            c = mix(c, HAZE, smoothstep(26., 124., far));
            gl_FragColor = vec4(filmic(c), 1.);
          }`,
      }),
    );
    desert.rotation.x = -Math.PI / 2;
    desert.position.set(0, GROUND, -60);
    desert.renderOrder = 1;
    group.add(desert);

    // 3. Single batched mesh for canyon mesas, talus aprons, arches, boulders,
    // grounded research stations, solar arrays, comms dishes and beacons.
    const ROCK = 0, GLASS = 1, METAL = 2, LAMP = 3;
    const HULL = 4, WINDOWS = 5, SHADOW = 6, AMBER = 7, GLOW = 8, SOLAR = 9, PAD = 10, ROVER = 11;
    // SKIN is the rocket's ceramic; kinds from ROCKET up ride the launch.
    const SKIN = 2, FLAME = 31, SMOKE = 32, ROCKET = 40, FIXED = 999;
    const pos = [], normal = [], uv = [], kinds = [], origin = [];
    let seed = 11, home = 0;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

    function triangle(a, b, c, kind, uvs) {
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const size = Math.hypot(...n);
      if (size < 1e-7 && kind !== SMOKE) return;
      [a, b, c].forEach((p, i) => {
        pos.push(...p);
        normal.push(n[0] / (size || 1), n[1] / (size || 1), n[2] / (size || 1));
        uv.push(...(uvs ? uvs[i] : [0, 0]));
        kinds.push(kind);
        origin.push(home);
      });
    }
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
    // Jointed stratified sandstone cliff with flared talus apron & overhanging cap rock.
    function bluff(x, z, w, d, h, spire, small) {
      const sides = small ? 6 : lowMemory ? 8 : 12;
      const tilt = (rnd() - .5) * .24;
      const lean = (rnd() - .5) * .18;
      const ledge = .46 + rnd() * .27;
      const top = spire ? .36 : .74;
      // Wide scree/talus foot flares smoothly into the desert floor before rising into sheer ledges.
      const levels = small
        ? [[-.1, 1.24], [.28, .88], [.94, .66], [1, .60]]
        : [[-.1, 1.38], [.08, 1.14], [.18, 1.00], [.24, .93], [.26, .82],
           [ledge, .79], [ledge + .02, .68], [.91, top], [.94, top + .10], [1, top]];
      const edges = Array.from({ length: sides }, (_, i) => {
        const angle = 6.2831853 * (i + .3 * rnd()) / sides;
        const r = .78 + .28 * rnd();
        const flat = v => .5 * Math.sign(v) * Math.pow(Math.abs(v), .64) * r;
        return [flat(Math.cos(angle)), flat(Math.sin(angle)), (rnd() - .5) * .055];
      });
      let prev;
      for (const [t, s] of levels) {
        const size = t < .3 ? s : s * (spire ? 1.07 - .28 * t : 1);
        const ring = edges.map(([u, v, offset]) => {
          // Keep every flared talus vertex strictly clear of the |x| > 6 flight corridor!
          let vx = x + w * (u * size + lean * t);
          if (Math.abs(vx) < 6.45) vx = Math.sign(x) * 6.45;
          return [vx, GROUND + h * (t + tilt * u + offset), z + d * v * size];
        });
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
        const count = lowMemory ? 9 : 15;
        let prev;
        for (let i = 0; i <= count; i++) {
          const a = Math.PI * (1 - i / count), t = Math.sin(a), side = Math.cos(a);
          const mx = x + side * w * .376, my = GROUND - 1 + Math.pow(t, .71) * h * .90;
          const thick = d * (.355 + .33 * Math.abs(side) ** 4) * (.87 + rnd() * .27);
          const ring = Array.from({ length: 8 }, (_, j) => {
            const b = Math.PI * j / 4;
            const out = Math.cos(b) * thick * (.84 + rnd() * .3);
            let vx = mx + side * out;
            if (Math.abs(vx) < 6.45) vx = Math.sign(x) * 6.45;
            return [vx, my + t * out, z - Math.sin(b) * thick];
          });
          if (prev) join(prev, ring);
          prev = ring;
        }
        for (const side of [-1, 1])
          bluff(x + side * w * .41, z, w * .27, d, h * (.53 + rnd() * .31), false, true);
      }
    }

    const beacons = [];
    function shade(x, z, w, d) {
      const y = GROUND + .032;
      const sx = Math.sign(x) || 1;
      const clampX = (vx) => (Math.abs(vx) < 6.45 ? sx * 6.45 : vx);
      const a = [clampX(x - w), y, z - d], b = [clampX(x + w), y, z - d];
      const c = [clampX(x + w), y, z + d], e = [clampX(x - w), y, z + d];
      triangle(a, e, b, SHADOW, [[-1, -1], [-1, 1], [1, -1]]);
      triangle(b, e, c, SHADOW, [[1, -1], [-1, 1], [1, 1]]);
    }

    function lathe(x, z, scale, sides, profile) {
      const angles = Array.from({ length: sides }, (_, i) => Math.PI * 2 * i / sides);
      let prev;
      for (const [y, radius, kind, v0, v1] of profile) {
        const row = angles.map((a) => {
          let vx = x + Math.cos(a) * radius * scale;
          if (Math.abs(vx) < 6.45) vx = Math.sign(x) * 6.45;
          return [vx, GROUND + y * scale, z + Math.sin(a) * radius * scale];
        });
        if (prev) join(prev, row, kind, v0, v1);
        prev = row;
      }
      cap(prev, profile[profile.length - 1][2]);
    }

    // Tilted photovoltaic solar wing catching the Martian sunset specular glint!
    function solarWing(x, z, size, away) {
      const yBase = GROUND + .12;
      const mastH = size * .52;
      lathe(x, z, size * .35, 5, [[0, .18], [1.45, .14, METAL]]);
      // Tilted solar panel quad facing slightly toward the setting sun.
      const pw = size * .72, pl = size * 1.48;
      const tiltY = size * .26;
      const p0 = [x - away * pw, yBase + mastH - tiltY, z - pl * .5];
      const p1 = [x + away * pw, yBase + mastH + tiltY, z - pl * .5];
      const p2 = [x + away * pw, yBase + mastH + tiltY, z + pl * .5];
      const p3 = [x - away * pw, yBase + mastH - tiltY, z + pl * .5];
      triangle(p0, p3, p1, SOLAR, [[0, 0], [0, 1], [1, 0]]);
      triangle(p1, p3, p2, SOLAR, [[1, 0], [0, 1], [1, 1]]);
    }

    function habitat(x, z, s, secondary) {
      shade(x, z + .25 * s, 1.75 * s, 1.6 * s);
      // Grounded hexagonal foundation terrace / landing plinth so base never floats on sand!
      lathe(x, z, s, secondary ? 8 : 12, [
        [-.14, 1.38], [.05, 1.32, PAD], [.11, 1.24, METAL], [.13, 1.24, LAMP], [.15, 1.12, PAD],
      ]);
      const deck = [
        [.08, .92], [.18, 1.08, HULL], [.23, 1.08, METAL],
        [.255, .994, HULL], [.42, .994, WINDOWS], [.45, 1.07, HULL],
        [.50, 1.07, METAL], [.52, 1.07, LAMP], [.55, .95, HULL],
      ];
      if (secondary) {
        deck.push([.66, .81, METAL], [.83, .81, HULL],
          [.87, .87, LAMP], [1.0, .87, METAL], [1.14, .54, HULL]);
      } else {
        const steps = lowMemory ? 4 : 7;
        for (let i = 1; i <= steps; i++) {
          const turn = i * 1.36 / steps;
          deck.push([.55 + Math.sin(turn) * .84, .95 * Math.cos(turn), GLASS, (i - 1) / steps, i / steps]);
        }
        deck.push([1.40, .24, METAL], [1.44, .24, LAMP], [1.49, .18, HULL]);
      }
      lathe(x, z, s, lowMemory || secondary ? 9 : 18, deck);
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
        // Twin tilted photovoltaic solar wings beside the secondary module!
        solarWing(x + away * size * 1.45, z + size * .85, size * .72, away);
        solarWing(x + away * size * 2.15, z + size * .42, size * .65, away);
      }
      // Ribbed relay spire with observation deck, comms dish & pulsing warning mast.
      const mx = x + away * size * .68, mz = z + size * 1.16;
      const s = size * (index % 2 ? .78 : 1);
      shade(mx, mz, s * .54, s * .69);
      lathe(mx, mz, s, lowMemory ? 6 : 9, [
        [-.1, .28], [.34, .25, HULL], [.38, .21, LAMP], [.81, .14, METAL],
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
        // Sleek parabolic Earth-comms dish mounted on the relay tower!
        const dx = mx - away * .32 * s, dy = GROUND + 2.66 * s;
        const dishR = .24 * s;
        const rim = Array.from({ length: 8 }, (_, i) => {
          const a = (i * Math.PI) / 4;
          return [dx - away * .10 * s + Math.cos(a) * .16 * dishR, dy + Math.sin(a) * dishR, mz + Math.cos(a) * dishR];
        });
        const hub = [dx + away * .08 * s, dy, mz];
        for (let i = 0; i < 8; i++) triangle(rim[i], rim[(i + 1) % 8], hub, HULL);
        lathe(dx - away * .10 * s, mz, s * .25, 4, [[2.66 / .25 - .15, .14], [2.66 / .25 + .15, .14, LAMP]]);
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

    const rubbleCount = lowMemory ? 6 : 27; // the launch complex takes their triangles
    for (let i = 0; i < rubbleCount; i++) {
      const size = 0.5 + rnd() * rnd() * 2.6, x = (i % 2 ? 1 : -1) * (9.2 + rnd() * 26);
      home = FAR + ((i + rnd()) / rubbleCount) * LOOP;
      if (bases.some(([bx, bz, s]) => x * bx > 0 && Math.abs(x) < Math.abs(bx) + s * 3.2 + size && Math.abs(home - bz) < s * 2.2 + size)) continue;
      shade(x, home + .3 * size, 1.55 * size, 1.46 * size);
      stack(x, home, size * 2, size * 1.7, [[-0.4, 1.05, 0.12], [size * 0.5, 1, 0.14], [size * 0.95, 0.55, 0.14]], 6);
    }
    // The survey rover moves as a single rigid assembly in the land batch.
    // Offset its material IDs to keep the existing panel and lamp shading.
    function rover([bx,z]) {
      home = z;
      const x = Math.sign(bx)*9.05;
      function box(dx,y,dz,w,h,d,kind) {
        const ring = t => [[-w,-d],[w,-d],[w,d],[-w,d]].map(([u,v]) =>
          [x+dx+u,GROUND+t,z+dz+v]);
        join(ring(y),ring(y+h),ROVER+kind);
        cap(ring(y+h),ROVER+kind);
      }
      box(0,.33,0,.66,.47,1.15,HULL);
      box(0,.8,.42,.46,.47,.51,WINDOWS);
      box(0,1.27,.42,.51,.09,.57,HULL);
      box(0,.8,-.6,.058,.98,.058,METAL);
      box(0,1.78,-.6,.13,.14,.13,AMBER);
      for (const side of [-1,1]) {
        box(side*.48,.57,1.15,.11,.16,.05,LAMP);
        for (const dz of [-.78,.78]) box(side*.68,0,dz,.15,.54,.31,PAD);
      }
    }
    bases.forEach((row, i) => {
      if (i < (lowMemory ? 1 : 3)) rover(row);
      if (!lowMemory || i < 3) base(row, i);
    });

    // A launch pad on a butte: a fixed landmark above the gate. The rocket
    // lifts off every 24 seconds and the next one rises up into its place.
    function launchSite() {
      const x = 11.4, z = -91, deck = 6.4, round = lowMemory ? 6 : 10;
      const H = 1.1, W = 1.25; // the rocket's height and girth, clear of the moon
      home = FIXED;
      lathe(x, z, 1, round, [[-.1, 3.9], [2.2, 3.1], [deck - .8, 2.7, ROCK], [deck - .3, 3.6, ROCK],
        [deck, 3.6, PAD]]);
      const box = (dx, y, w, h, kind) => {
        const ring = (t) => [[-w, -w], [w, -w], [w, w], [-w, w]].map(([u, v]) => [x + dx + u, GROUND + t, z + v]);
        join(ring(y), ring(y + h), kind);
        cap(ring(y + h), kind);
      };
      // Service tower on the far side from the rail.
      for (const dx of [2.7, 3.9]) box(dx, deck, .15, 23 * H, METAL);
      for (let i = 0; i < (lowMemory ? 5 : 9); i++) {
        const up = (lowMemory ? 4.4 : 2.5) * H, y = GROUND + deck + i * up;
        const [a, b] = i % 2 ? [2.7, 3.9] : [3.9, 2.7];
        triangle([x + a, y, z], [x + a, y + .42, z], [x + b, y + up, z], METAL);
      }
      box(2.2, deck + 16.4 * H, .6, .4, METAL);
      box(3.3, deck + 23 * H, .85, .6, HULL);
      beacons.push([x + 3.3, GROUND + deck + 23 * H + 1.6, z, FIXED]);
      // The ascent vehicle itself.
      lathe(x, z, 1, round, [[.2, .75], [1.1, 1.05, METAL], [1.5, 1.45, HULL], [12.6, 1.45, SKIN],
        [13.4, 1.47, AMBER], [15.4, 1.43, SKIN], [16.4, 1.36, WINDOWS], [19.6, .98, SKIN], [22.6, .06, SKIN]]
        .map(([y, r, kind = 0]) => [deck + y * H, r * W, ROCKET + kind]));
      for (const side of [-1, 1]) {
        const root = x + side * 1.35 * W, tip = x + side * 2.7 * W, y = GROUND + deck;
        triangle([root, y + 1.2, z], [tip, y + .2, z], [root, y + 7, z], ROCKET + SKIN);
      }
      // Exhaust flame under the nozzle, and clouds that roll off the pad.
      const nozzle = GROUND + deck + .5;
      // A broad tongue with a narrow core laid over it.
      for (const [wide, long, ahead] of [[4.4, 17, 1.9], [1.8, 10, 2]]) {
        const tongue = (side, up) => [x + side * wide, nozzle + (up ? long * .18 : -long), z + ahead];
        triangle(tongue(-1, false), tongue(1, false), tongue(1, true), FLAME, [[-1, -1], [1, -1], [1, .28]]);
        triangle(tongue(-1, false), tongue(1, true), tongue(-1, true), FLAME, [[-1, -1], [1, .28], [-1, .28]]);
      }
      for (let i = 0; i < (lowMemory ? 3 : 6); i++) {
        const side = i % 2 ? 1 : -1, c = [x + side * (.6 + i * .25), GROUND + deck + 1.6 + (i % 3) * .7, z + 2 + i * .1];
        triangle(c, c, c, SMOKE, [[-1, -1], [1, -1], [-1, 1]]);
        triangle(c, c, c, SMOKE, [[-1, 1], [1, -1], [1, 1]]);
      }
    }
    launchSite();
    for (const [x, y, z, anchor] of beacons) {
      home = anchor;
      const a = [x - 1, y - 1, z], b = [x + 1, y - 1, z], c = [x - 1, y + 1, z], d = [x + 1, y + 1, z];
      triangle(a, b, c, GLOW, [[-1, -1], [1, -1], [-1, 1]]);
      triangle(c, b, d, GLOW, [[-1, 1], [1, -1], [1, 1]]);
    }

    const path = `
      attribute float origin;
      uniform float travel;
      varying float near;
      vec3 carry(vec3 p) {
        if (origin > 500.) { near = 1.; return p; }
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
        uniforms: { travel, clock },
        defines: lowMemory ? { COMPACT: 1 } : {},
        transparent: true,
        vertexShader: `
          attribute float kind;
          uniform float clock;
          ${path}
          varying vec3 face, stone, eye;
          varying vec2 cells;
          varying float what;
          void main() {
            face = normal;
            stone = position;
            cells = uv;
            what = kind;
            vec3 local = position;
            // Ignition at 12 s, gone by 20 s, the next rocket is up by 23.5 s.
            float cycle = mod(clock, 24.), go = max(0., cycle - 12.);
            float lift = go < 8. ? 2.6 * go * go : -30.5 * (1. - smoothstep(20., 23.5, cycle));
            float thrust = clamp(go * 1.6, 0., 1.) * step(cycle, 20.);
            bool gone = false;
            if (kind >= 40.) {
              what -= 40.;
              local.y += lift;
            } else if (kind >= 31.5) {
              float age = (cycle - 11.6) / 7.4;
              gone = age <= 0. || age >= 1.;
              float spread = 2. + 5.8 * sqrt(max(0., age));
              local.x += sign(position.x - 11.4) * age * 5.;
              local.y += age * 7.;
              local.xy += uv * spread;
              // Both effects use the soft glow material; shrinking it fades it.
              what = 8.;
              cells = uv * .62 / max(.08, smoothstep(0., .12, age) * (1. - age));
            } else if (kind >= 30.5) {
              gone = thrust <= 0.;
              local.y += lift;
              if (uv.y < -.5) local.y += (1. - thrust) * 9. + sin(clock * 41.) * .8;
              what = 8.;
              cells = uv * .66 / max(.08, thrust);
            } else if (kind >= 11.) {
              what -= 11.;
              local.z += 3.6*sin(clock*.54+origin);
            }
            vec4 p = modelViewMatrix * vec4(carry(local), 1.);
            // Haze reads eye's length, lighting only its direction: the fixed
            // launch site sits behind less dust than the scrolling rock.
            eye = origin > 500. ? p.xyz * .65 : p.xyz;
            gl_Position = gone ? vec4(2., 2., 2., 1.) : projectionMatrix * p;
          }`,
        fragmentShader: `
          varying vec3 face, stone, eye;
          varying vec2 cells;
          varying float what, near;
          ${noise}
          ${dusk}

          vec3 sandstone(vec3 n, float height, float far) {
            vec2 p = vec2(stone.x + stone.z * .61, height);
            // Multi-scale sedimentary bedding shelves, iron-oxide bands & columnar joint cracks!
            float shelf = p.y + soft(stone.xz * .26, 99.) * .72 + p.x * .048;
            float strata = soft(vec2(2.1, shelf * 1.8), 999.);
            float fineBed = soft(vec2(5.4, shelf * 5.2), 999.);
            float layer = soft(vec2(6.8, shelf * .38), 999.);
            float gully = soft(p * vec2(1.9, .28), 999.);
            float vein = 1. - smoothstep(.014, .095, abs(gully - .48));
            float crack = 1. - smoothstep(.015, .07, abs(fineBed - .52));

            // Coherent single-sun key + cool blue Martian sky shadow fill + warm desert bounce!
            float faceLight = dot(n, SUN_DIR);
            float bounce = max(0., n.x) * (1. - smoothstep(-15., 0., stone.x));
            float sun = smoothstep(-.16, .82, faceLight + .26 * (gully - .5) + .14 * (fineBed - .5));
            float uplight = clamp(n.y, 0., 1.);
            float overhangAO = .58 + .42 * smoothstep(-.55, .15, n.y);
            float edge = smoothstep(.72, .985, 1. - abs(dot(n, normalize(eye))));

            // Cool twilight violet-indigo shadow side vs blazing burnt-ochre sunlit sandstone!
            vec3 shade = mix(vec3(.072, .048, .128), vec3(.42, .125, .105), .24 + .42 * layer + .20 * n.y);
            vec3 red = mix(vec3(.88, .185, .065), vec3(1.24, .56, .20), .76 * layer + .44 * uplight);
            // Dark hematite/basalt mineral bands cutting through the canyon walls.
            float basaltBand = smoothstep(.76, .86, strata);
            red = mix(red, vec3(.42, .13, .09), basaltBand * .48);

            vec3 c = mix(shade, red, sun) * overhangAO;
            // Grazing sunset rim-scatter & upward-facing pale ochre windblown dust caps!
            float dustCap = smoothstep(.48, .88, n.y);
            c = mix(c, mix(vec3(.52, .24, .18), vec3(1.18, .66, .34), sun), dustCap * .42);
            c += vec3(.42, .22, .085) * (edge * .92 + uplight * .7) * (.35 + .65 * sun);
            c += vec3(.62, .24, .10) * bounce * (.25 + .55 * edge + .28 * gully);
            // Faint cool blue zenith sky fill on upward shadow facets.
            c += BLUE * uplight * (1. - sun) * .085;

            float grit = .5;
            #ifndef COMPACT
              grit = soft(p * 7.8, 999.);
            #endif
            float relief = .72 + strata * .26 + .28 * (gully - .5) + .26 * (grit - .5);
            c *= mix(relief * (1. - .28 * vein - .16 * crack), .92, smoothstep(34., 94., far));
            c += vec3(.28, .085, .025) * smoothstep(.74, .88, fineBed) * sun;
            // Talus/scree darkening right at the canyon foot contact.
            return c * (.54 + .46 * smoothstep(.0, 4.8, height));
          }

          void main() {
            if (near <= 0.) discard;
            vec3 n = normalize(face), c;
            float far = length(eye);
            float height = stone.y - (${GROUND.toFixed(1)});
            // Height-coupled Martian canyon haze: dense rust dust near the floor, thinner aloft!
            float hFactor = .45 + .55 * exp(-max(0., height) * .06);
            float haze = smoothstep(20., 118., far) * hFactor;

            if (what < .5) {
              c = sandstone(n, height, far);
              float seam = height*1.7 + soft(stone.xz*.48,999.)*1.2;
              float oxide = smoothstep(.77,.97,sin(seam));
              c *= 1.-.23*oxide*(1.-smoothstep(18.,63.,far));
              float veil = (1. - smoothstep(0., 5.8, height)) * smoothstep(6., 48., far);
              c = mix(c, vec3(1.06, .38, .13), veil * .36);
            } else if (what < 1.5) {
              // Pressurized hydroponic biodome: warm emerald-gold interior life + blue twilight glass!
              vec2 tile = cells * vec2(14., 4.);
              vec2 pane = abs(fract(vec2(tile.x + tile.y * .5, tile.x - tile.y * .5)) - .5);
              float frame = smoothstep(.38, .49, max(pane.x, pane.y));
              float room = rand(floor(tile));
              float azimuth = cells.x * 6.283185;
              float elevation = cells.y * 1.36;
              vec3 dome = vec3(cos(azimuth) * cos(elevation), sin(elevation), sin(azimuth) * cos(elevation));
              vec3 ray = reflect(normalize(eye), dome);
              float rim = 1. - abs(dot(dome, normalize(eye)));
              c = mix(vec3(.02, .075, .18), vec3(.18, .86, 1.02), cells.y * .82 + rim * .52);
              // Warm amber & lush bio-green interior bays glowing through the lower panes!
              vec3 bio = mix(vec3(1.15, .52, .12), vec3(.28, .92, .48), step(.74, room));
              c += bio * smoothstep(.54, .78, room) * (1. - cells.y * .85);
              c += vec3(1.35, .64, .26) * .72 * exp(-abs(ray.y - .08) * 13.);
              c += vec3(.48, .82, 1.18) * .74 * exp(-abs(ray.y - .84) * 20.);
              c = mix(c, vec3(.085, .12, .18), frame * .86);
              c += vec3(.20, .68, 1.05) * exp(-cells.y * 11.);
            } else if (what < 2.5) {
              float l = dot(n, SUN_DIR);
              vec3 H = normalize(SUN_DIR - normalize(eye));
              float spec = pow(max(.0001, dot(n, H)), 32.);
              c = mix(vec3(.22, .24, .36), vec3(1.18, .86, .58), smoothstep(-.45, .92, l))
                + vec3(.85, .92, 1.05) * spec * .45;
            } else if (what < 3.5) {
              c = vec3(.52, 1.48, 1.55);
            } else if (what < 4.5) {
              float l = max(0., dot(n, SUN_DIR));
              c = vec3(.038, .055, .115) + vec3(.28, .17, .16) * l + BLUE * .06 * max(0., n.y);
            } else if (what < 5.5) {
              float x = cells.x * 32.;
              float room = rand(vec2(floor(x), 5.));
              vec3 lamp = mix(vec3(.22, 1.18, 1.45), vec3(1.45, 1.02, .46), step(.48, room));
              c = mix(vec3(.06, .072, .12), lamp, step(.20, room) * smoothstep(.08, .24, fract(x)));
            } else if (what < 6.5) {
              float shadow = 1. - smoothstep(.0, 1., dot(cells, cells));
              if (shadow <= 0.) discard;
              gl_FragColor = vec4(.035, .022, .058, .76 * shadow * near * (1. - haze));
              return;
            } else if (what < 7.5) {
              c = vec3(1.55, .58, .16);
            } else if (what < 8.5) {
              float r = length(cells);
              if (r > 1.) discard;
              gl_FragColor = vec4(1., .38, .09, near * exp(-r * 4.2) * (1. - haze));
              return;
            } else if (what < 9.5) {
              // Photovoltaic solar panel array with metallic busbar cells & sunset specular!
              vec2 g = fract(cells * vec2(4., 10.));
              float grid = max(step(.90, g.x), step(.90, g.y));
              vec3 H = normalize(SUN_DIR - normalize(eye));
              float spec = pow(max(.0001, abs(dot(n, H))), 28.);
              c = mix(vec3(.04, .11, .28), vec3(.58, .76, 1.02), grid * .62);
              c += vec3(1.35, .88, .48) * spec * .85 + BLUE * .25 * (1. - grid);
            } else {
              // Composite foundation landing plinth with contact rim.
              float l = max(0., dot(n, SUN_DIR));
              c = vec3(.14, .12, .18) * (.65 + .65 * l);
            }
            c = mix(c, HAZE, haze * .90);
            gl_FragColor = vec4(filmic(c), near);
          }`,
      }),
    );
    land.frustumCulled = false;
    land.renderOrder = -0.5;
    group.add(land);

    // 4 & 5. Moving Martian wind: backlit swirling dust devils + wind-driven sand grains.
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
        float round = asin(across);
        float swirl = soft(vec2(round * 2.2 - clock * 4.2, up * 13. - clock * 1.6 - round * 1.4), 999.);
        float body = pow(max(.0001, 1. - across * across), .8);
        // Sun-facing left edge catches warm golden rim scatter; shadowed core stays deep rust!
        float sunEdge = 1. - smoothstep(-.85, .45, across);
        float shown = body * (.35 + .75 * swirl) * (1. - smoothstep(.45, 1., up)) * smoothstep(0., .02, up);
        vec3 col = mix(vec3(.42, .18, .14), vec3(1.15, .66, .38), swirl * .65 + sunEdge * .45);
        gl_FragColor = vec4(filmic(col), shown * .66 * near);
      }`,
    );
    devils.renderOrder = -0.4;
    group.add(devils);

    const grains = [];
    for (let i = 0; i < (lowMemory ? 110 : 260); i++) grains.push([[rnd(), rnd(), rnd()]]);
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
        gl_FragColor = vec4(1., .74, .52, light * (1. - across * across) * .56);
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
