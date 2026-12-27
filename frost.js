// Frost's alpine backdrop and snowfall. Both stay in the horizon frame,
// independent of the rotating rail and the course's random stream.
(function (root) {
  "use strict";

  function generator() {
    let seed = 621;
    return function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  // One quarter turn of the rail atlas. Fern ice grows from both guide
  // channels, leaving the central chevrons and panel seams legible.
  function railIce(THREE, document) {
    const random = generator();
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 1024;
    const ctx = canvas.getContext("2d");
    const frost = ctx.createLinearGradient(0, 0, 256, 0);
    for (const x of [0, 64, 128, 192, 256])
      frost.addColorStop(x / 256, x % 128 ? "#7199b6" : "#010614");
    ctx.fillStyle = frost;
    ctx.fillRect(0, 0, 256, 1024);
    function needle(x, y, angle, length, width) {
      const dx = Math.cos(angle), dy = Math.sin(angle);
      ctx.beginPath();
      ctx.moveTo(x - dy * width, y + dx * width);
      ctx.lineTo(x + length * dx, y + length * dy);
      ctx.lineTo(x + dy * width, y - dx * width);
      ctx.fill();
    }
    for (const guide of [64, 192]) {
      for (let i = 0; i < 130; i++) {
        const y = 50 + random() * 924;
        const angle = (random() < .5 ? 0 : Math.PI) + random() * 2 - 1;
        const length = 9 + 36 * random();
        ctx.fillStyle = random() < .5 ? "#defaffb0" : "#9adfff80";
        needle(guide, y, angle, length, 1.7);
        for (let j = 1; j <= 6; j++) {
          const t = j / 8;
          for (const side of [-1, 1])
            needle(guide + Math.cos(angle) * length * t,
              y + Math.sin(angle) * length * t,
              angle + side * .87, length * (1 - t) * .52, .95);
        }
      }
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    return texture;
  }

  function make(THREE, { lowMemory }) {
    const group = new THREE.Group();
    const random = generator();

    // Survey points along the crest (x, height). Leave a saddle behind
    // the track and a shallower slope under the planet on the right.
    const profile = [
      [-160, 20], [-115, 40], [-95, 22], [-74, 34], [-65, 19],
      [-49, 28], [-38, 21], [-29, 31], [-25, 28], [-17, 38],
      [-14, 32], [-11, 31], [-7, 21], [-2, 14], [3, 16],
      [8, 12], [16, 14], [22, 19], [24, 17], [32, 29],
      [39, 24], [44, 29], [58, 17], [71, 32], [86, 21],
      [98, 37], [112, 28], [160, 23],
    ];
    const ridge = [];
    function split(a, b) {
      const width = b[0] - a[0];
      if (width <= 1.25) {
        ridge.push(a);
        return;
      }
      const mid = [
        (a[0] + b[0]) / 2,
        (a[1] + b[1]) / 2 + (random() - .5) * Math.min(5, width * .65),
        (a[2] + b[2]) / 2 + (random() - .5) * Math.min(8, width),
      ];
      split(a, mid);
      split(mid, b);
    }
    const peaks = profile.map(([x, y]) => [x, y, -106 + random() * 9]);
    for (let i = 1; i < peaks.length; i++) split(peaks[i - 1], peaks[i]);
    ridge.push(peaks[peaks.length - 1]);

    // Carry folds downhill towards the cloud deck. Bake the sun-facing
    // snow, shaded rock and valley haze into one static vertex buffer.
    const positions = [], colors = [];
    const normal = new THREE.Vector3(), edge = new THREE.Vector3();
    const light = new THREE.Vector3(.75, .58, .32).normalize();
    const rock = new THREE.Color(0x1a306b), ice = new THREE.Color(0x6cb8e7);
    const powder = new THREE.Color(0xf3fcff), mist = new THREE.Color(0x9fc6ee);
    const tint = new THREE.Color(), shade = new THREE.Color();
    function facet(a, b, c) {
      normal.subVectors(b, a).cross(edge.subVectors(c, a)).normalize();
      const sun = Math.max(0, normal.dot(light));
      const snow = THREE.MathUtils.smoothstep(normal.y, .04, .54);
      tint.copy(rock).lerp(ice, .08 + .39 * snow + .27 * sun)
        .lerp(powder, sun * (.16 + .84 * snow));
      for (const v of [a, b, c]) {
        positions.push(v.x, v.y, v.z);
        const fog = 1 - THREE.MathUtils.smoothstep(v.y, 4, 31);
        shade.copy(tint).lerp(mist, .08 + .86 * fog);
        colors.push(shade.r, shade.g, shade.b, THREE.MathUtils.smoothstep(v.y, 0, 7));
      }
    }
    const rows = lowMemory ? 5 : 9;
    let previous;
    for (let j = 0; j <= rows; j++) {
      const t = j / rows, row = [];
      for (let i = 0; i < ridge.length; i++) {
        if (lowMemory && i % 2 && i !== ridge.length - 1) continue;
        const [x, y, z] = ridge[i];
        const fold = Math.sin(x * .53) * 2 + Math.sin(x * 1.7);
        const shoulder = Math.tanh((x + 17) * .22) - Math.tanh((x + 4) * .18);
        const drift = 8 * shoulder - 6 + 3 * Math.sin(x * .27);
        const scatter = Math.sin(t * Math.PI);
        row.push(new THREE.Vector3(
          x * (1 + .18 * t) + drift * t + (random() - .5) * .62 * scatter,
          y * (1 - t) + (random() - .5) * scatter * 2.8,
          z + 24 * t + scatter * (fold + (random() - .5) * 3),
        ));
      }
      if (previous) {
        for (let i = 1; i < row.length; i++) {
          facet(previous[i - 1], row[i - 1], previous[i]);
          facet(previous[i], row[i - 1], row[i]);
        }
      }
      previous = row;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 4));
    const mountains = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
      vertexColors: true, fog: false, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    }));
    mountains.renderOrder = -2; // after the rings, behind the skyline
    group.add(mountains);

    // Wrap a volume of snow with a soft boundary on each axis. Keep the
    // flakes sparse over the ship and incoming gates, even while banking.
    const flakes = new THREE.BufferGeometry(), points = [];
    for (let i = 0; i < (lowMemory ? 560 : 1200); i++)
      points.push(random() * 32, random() * 26, random() * 42);
    flakes.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
    const uniforms = { time: { value: 0 }, travel: { value: 0 } };
    const snow = new THREE.Points(flakes, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms,
      vertexShader: `
        uniform float time, travel;
        varying float opacity;
        void main() {
          float size = fract(position.x * 7.33);
          float sway = sin(time * .8 + position.z);
          vec3 p = mod(position + vec3(.52*time + .46*sway,
            -time*(.72 + size*.62), travel), vec3(32.,26.,42.));
          p -= vec3(16., 10., 42.);
          vec4 view = modelViewMatrix * vec4(p, 1.);
          gl_Position = projectionMatrix * view;
          gl_PointSize = clamp((28. + 58.*size) / -view.z, 1., 9.);
          vec2 screen = view.xy / -view.z;
          float clear = smoothstep(.10, .24, length(screen * vec2(1.45,1.)));
          float fade = smoothstep(0., 7., 42. + p.z) * smoothstep(0., 5., -p.z);
          fade *= 1. - smoothstep(14.,16.,abs(p.x));
          fade *= 1. - smoothstep(11.,13.,abs(p.y - 3.));
          opacity = (.36 + .49*size) * fade * clear;
        }`,
      fragmentShader: `
        varying float opacity;
        void main() {
          float r = length(gl_PointCoord - .5);
          gl_FragColor = vec4(.88,.97,1.,opacity * (1.-smoothstep(.08,.5,r)));
        }`,
    }));
    snow.frustumCulled = false;
    snow.renderOrder = 0.5;
    group.add(snow);
    return {
      group,
      update(dt, dz, calm) {
        snow.visible = !calm;
        if (calm) return;
        uniforms.time.value += dt;
        uniforms.travel.value = (uniforms.travel.value + dz) % 42;
      },
    };
  }

  if (typeof module !== "undefined" && module.exports) module.exports = { make, railIce };
  else root.NeonFrost = { make, railIce };
})(typeof window !== "undefined" ? window : globalThis);
