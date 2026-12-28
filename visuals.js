// Lightweight scene accents. All geometry and uniforms are shared across
// frames. No full-screen render targets or additional texture requests.
window.NeonRailVisuals = (() => {
  function orbit(THREE) {
    // An inclined ring system. Draw its far half behind the night side
    // and its near half over the limb, before the city and horizon haze.
    const planet = new THREE.Mesh(
      new THREE.PlaneGeometry(55, 34),
      new THREE.ShaderMaterial({
        uniforms: {
          light: { value: new THREE.Color() },
          dusk: { value: new THREE.Color() },
        },
        transparent: true,
        extensions: { derivatives: true },
        depthWrite: false,
        vertexShader: `
          varying vec2 point;
          void main() {
            point = position.xy / 10.;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
          }`,
        fragmentShader: `
          varying vec2 point;
          uniform vec3 light, dusk;
          void main() {
            vec2 p = mat2(.954, .30, -.30, .954) * point;
            float r = length(p);
            float aa = max(.002,fwidth(r)*.56);
            float mask = 1. - smoothstep(1.-aa, 1.+aa, r);
            vec3 normal = vec3(p, sqrt(max(0., 1. - r*r)));
            float incidence = dot(normal, vec3(-.74, .28, -.61));
            float day = smoothstep(-.15, .50, incidence);
            float grazing = pow(max(0., 1.-normal.z), 2.5);
            float lat = normal.y * 29. + sin(normal.x*4.)*.28;
            float bands = .81 + .10*sin(lat) + .045*sin(4.*lat+sin(lat));
            vec3 night = vec3(.024,.038,.12) + dusk*(.044+.04*p.y);
            vec3 sea = mix(light, dusk, .26+.22*p.y) * bands;
            vec3 disc = night + sea * (.68*day + .08*(1.-normal.z));
            disc += grazing * (.18+.82*day) * (light + vec3(.37));
            float halo = exp(-5.5*abs(r-1.)) * (.21+.48*day);
            vec3 rgb = mix(light*halo, disc, mask);
            float opacity = mix(halo, 1., mask);
            float ring = length(p * vec2(1., 5.4));
            float footprint = max(.009, fwidth(ring));
            float belt = smoothstep(1.31,1.62,ring) * (1.-smoothstep(1.71,2.10,ring));
            float gap = smoothstep(.018,.06,abs(ring-1.75));
            float detail = 1.-smoothstep(.025,.079,footprint);
            float density = belt * mix(.84,gap,detail) * (.43+.12*detail*cos(70.*ring));
            float line = .018 + .60*footprint;
            density += .69 * (.022/line) * exp(-abs(ring-1.78)/line);
            density += .32 * (.023/line) * exp(-abs(ring-2.09)/line);
            density *= p.y < 0. ? 1. : (1.-mask)*.7;
            vec3 rings = mix(light,dusk,.45+.33*p.x) + vec3(.28);
            // Composite the two translucent layers in premultiplied space.
            rgb = mix(rgb, rings, density);
            opacity = mix(opacity, 1., density);
            gl_FragColor = vec4(rgb/max(opacity,.001), opacity);
          }`,
      }),
    );
    planet.position.set(10, 29, -95);
    planet.renderOrder = -3;
    return planet;
  }

  // Three tapered ribbons in ship-local coordinates. The centre and
  // outboard nozzles sit at different depths on the glider models.
  function exhaust(THREE) {
    const positions = [],
      uv = [];
    for (const nozzle of [-1, 0, 1]) {
      for (const [x, t] of [
        [-1, 0],
        [1, 0],
        [-1, 1],
        [1, 0],
        [1, 1],
        [-1, 1],
      ]) {
        positions.push(nozzle, 0.027, nozzle ? 0.229 : 0.191);
        uv.push(x, t);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(positions, 3),
    );
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    const material = new THREE.ShaderMaterial({
      uniforms: {
        tint: { value: new THREE.Color() },
        width: { value: 0.052 },
        effect: { value: 0 },
        thrust: { value: 0 },
        clock: { value: 0 },
      },
      vertexShader: `
        uniform float thrust, width;
        varying vec2 jet;
        void main() {
          jet = uv;
          float t = uv.y;
          float outer = abs(position.x);
          float center = position.x * width;
          float spread = (.048 + .015*thrust - outer*.011) * (1.-(.46-.14*thrust)*t);
          // Project the ship's rear axis once per ribbon so that a wide,
          // near-camera plume cannot fan sideways as its depth approaches
          // the camera. The root stays attached to each physical nozzle.
          vec4 root = modelViewMatrix * vec4(center,position.y,position.z,1.);
          vec4 axisRoot = modelViewMatrix * vec4(0.,position.y,position.z,1.);
          vec4 rear = modelViewMatrix * vec4(0.,0.,1.,0.);
          float maxRun = max(0.,min(-root.z,-axisRoot.z)-.42)/max(.001,rear.z);
          float run = t*min((.72+1.43*thrust)*(1.-outer*.27),maxRun);
          vec4 tip = projectionMatrix * (root + rear*run);
          vec4 nozzle = projectionMatrix * root;
          vec4 axisStart = projectionMatrix * axisRoot;
          vec4 axisTip = projectionMatrix * (axisRoot + rear*run);
          vec4 edge = projectionMatrix * (modelViewMatrix * vec4(center+uv.x*spread,position.y,position.z,1.));
          vec2 direction = axisTip.xy/axisTip.w-axisStart.xy/axisStart.w;
          vec2 ribbonWidth = edge.xy/edge.w-nozzle.xy/nozzle.w;
          vec2 screen = nozzle.xy/nozzle.w+direction+ribbonWidth;
          gl_Position = vec4(screen*tip.w,tip.z,tip.w);
        }`,
      fragmentShader: `
        uniform vec3 tint;
        uniform float thrust, clock, effect;
        varying vec2 jet;
        void main() {
          float fade = 1.-smoothstep(.02,1.,jet.y);
          float x = abs(jet.x);
          float flow = .93 + .07*cos(36.*jet.y - 26.*clock);
          float plasma = exp((-4.+.35*thrust)*x) * fade;
          float core = (1.-smoothstep(.03,.21,x)) * fade * mix(fade,1.,thrust);
          vec3 beam = tint * plasma * (1.1+1.5*thrust) + vec3(.80,.95,1.) * core * (1.+.45*thrust);
          // A single material keeps all eight effects aligned to the nozzles.
          float u = jet.y;
          float wave = 32.*u - clock*18.;
          float rim = 1.-smoothstep(.02,.2,abs(x-.42));
          if (effect == 1.) { // Solar flares
            beam += vec3(1.,.37,.03)*rim*fade*(.6+.4*cos(wave));
          } else if (effect == 2.) { // Frost crystals
            beam += vec3(.44,1.,1.)*fade*max(0.,1.-3.*(abs(x-.48)+abs(fract(wave*.13)-.5)));
          } else if (effect == 3.) { // Hollow double helix
            beam = tint*fade*(.4+rim*1.7)*(1.+.6*sin(wave+jet.x*5.));
          } else if (effect == 4.) { // Electric arc
            float arc = .48*sin(wave*2.)*sin(14.*u+clock);
            beam = .65*beam + vec3(.54,.8,1.)*fade*exp(-15.*abs(jet.x-arc));
          } else if (effect == 5.) { // Silver dust
            vec2 cell = vec2(5.*jet.x,40.*u-clock*12.);
            float seed = fract(sin(dot(floor(cell),vec2(43.,71.)))*1457.);
            beam += vec3(1.4)*fade*step(.71,seed)*(1.-smoothstep(.04,.38,length(fract(cell)-.5)));
          } else if (effect == 6.) { // Twin flames
            beam = (vec3(1.,.2,.03)*rim*(1.+.3*sin(wave)) + tint*plasma)*fade*1.8;
          } else if (effect == 7.) { // Void rings
            beam = tint*fade*(rim+1.5*pow(.5+.5*cos(wave+x*3.),6.));
          } else if (effect == 8.) { // Ion pulses
            beam *= 1.+.82*cos(20.*u-15.*clock);
          }
          gl_FragColor = vec4(beam * flow, 1.);
        }`,
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const jets = new THREE.Mesh(geometry, material);
    jets.frustumCulled = false;
    return jets;
  }

  // Local-space enamel shading stays aligned with the extruded heart
  // through its spin. Retain the scene fog for distant pickups.
  function heart(THREE) {
    return new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      fog: true,
      vertexShader: `
        #include <fog_pars_vertex>
        varying vec2 p;
        varying vec3 n;
        void main() {
          p = position.xy / .19;
          n = normalMatrix * normal;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.);
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `
        #include <fog_pars_fragment>
        varying vec2 p;
        varying vec3 n;
        void main() {
          vec2 lobe = vec2(abs(p.x)-.39,p.y-.30);
          float gloss = 1.-smoothstep(.16,.24,length(lobe*vec2(1.,1.7)-vec2(0.,.35)));
          vec3 berry = mix(vec3(.42,.012,.14),vec3(1.,.065,.32),smoothstep(-.72,.05,p.y));
          float reflection = smoothstep(.20,.23,p.y-.24*p.x*p.x+.14*p.x);
          berry += vec3(.10,.19,.26)*reflection*smoothstep(.0,.72,p.y);
          berry += vec3(.17,.04,.10)*exp(-12.*abs(p.y-.90*abs(p.x)+.62));
          berry += vec3(.02,.23,.28)*gloss*(p.x<0. ? 1. : .36);
          berry += vec3(1.,.85,.87)*exp(-100.*dot(p+vec2(.53,-.48),p+vec2(.53,-.48)));
          float bevel = 1.-smoothstep(.51,.91,n.z);
          vec3 cut = mix(vec3(.73,.04,.25),vec3(1.,.77,.87),clamp(.65+.65*n.y-.25*n.x,0.,1.));
          gl_FragColor = vec4(mix(berry,cut,bevel),1.);
          #include <fog_fragment>
        }`,
    });
  }

  // Flat normals give each facet its own reflection as the gem turns.
  function diamond(THREE, map) {
    const uniforms = THREE.UniformsUtils.clone(THREE.UniformsLib.fog);
    uniforms.tint = { value: new THREE.Color(0x04efff) };
    uniforms.glints = { value: map };
    return new THREE.ShaderMaterial({
      uniforms,
      fog: true,
      vertexShader: `
        #include <fog_pars_vertex>
        varying vec3 n;
        varying vec2 st;
        void main() {
          n = normalMatrix * normal;
          st = uv;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.);
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `
        #include <fog_pars_fragment>
        uniform vec3 tint;
        uniform sampler2D glints;
        varying vec3 n;
        varying vec2 st;
        void main() {
          vec3 face = normalize(n);
          float light = dot(face, normalize(vec3(-.6,.8,.65)));
          float flash = pow(max(0., dot(face, normalize(vec3(.42,-.56,.72)))), 18.);
          vec3 ice = mix(vec3(.02,.89,1.), tint, .52);
          vec3 facet = mix(vec3(.03,.16,.62), ice, smoothstep(-.65,.25,light));
          facet = mix(facet, vec3(1.), smoothstep(.43,1.,light));
          facet += flash * vec3(.48,.66,.85) + .22 * texture2D(glints,st).r;
          gl_FragColor = vec4(facet,1.);
          #include <fog_fragment>
        }`,
    });
  }

  // One batch of thin quads in clip space. Each head accelerates toward a
  // screen edge. Fade the tails before they reach the ship or the next gap.
  function speedTrails(THREE, count) {
    const positions = [], corners = [], indices = [];
    for (let i = 0; i < count; i++) {
      const angle = i * 2.399963; // golden angle, evenly spread at either count
      const x = Math.cos(angle), y = Math.sin(angle);
      const edge = Math.max(Math.abs(x), Math.abs(y));
      const phase = Math.random();
      const n = i * 4;
      for (let j = 0; j < 4; j++) {
        positions.push(x / edge, y / edge, phase);
        corners.push(j & 1, j < 2 ? -1 : 1);
      }
      indices.push(n, n + 1, n + 2, n + 2, n + 1, n + 3);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(corners, 2));
    geometry.setIndex(indices);
    const material = new THREE.ShaderMaterial({
      uniforms: {
        primary: { value: new THREE.Color() },
        secondary: { value: new THREE.Color() },
        clock: { value: 0 },
        strength: { value: 0 },
      },
      vertexShader: `
        uniform float clock;
        uniform vec3 primary, secondary;
        varying vec3 tint;
        varying vec2 trail;
        varying vec2 screenPos;
        void main() {
          float seed = position.z;
          float phase = fract(seed + clock * (.65 + .5 * fract(seed * 53.)));
          float head = .31 + 1.18 * phase * phase;
          float span = (.25 + .35 * fract(seed * 17.)) * (.45 + phase);
          float radius = max(.16, head - (1. - uv.x) * span);
          float size = fract(seed * 31.);
          float width = (.002 + .008 * size * size) * phase * (.2 + uv.x);
          vec2 dir = position.xy;
          screenPos = dir * radius + vec2(-dir.y, dir.x) * uv.y * width;
          trail = uv;
          tint = mix(primary, secondary, seed * seed * .85);
          gl_Position = vec4(screenPos, 0., 1.);
        }`,
      fragmentShader: `
        uniform float strength;
        varying vec3 tint;
        varying vec2 trail;
        varying vec2 screenPos;
        void main() {
          float fade = smoothstep(.4, .93, length(screenPos))
                     * (1. - smoothstep(.57, .86, screenPos.y));
          float core = 1. - abs(trail.y);
          float alpha = fade * strength * core * trail.x * trail.x;
          gl_FragColor = vec4(tint + vec3(.65 * core * trail.x), alpha);
        }`,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    return mesh;
  }

  return { orbit, exhaust, heart, diamond, speedTrails };
})();
