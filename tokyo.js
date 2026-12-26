// The Tokyo world: rain, splashes, shop signs and a lattice tower. Rain and
// signs move in the vertex shader, so the phone's processor does no work.
(function (root) {
  "use strict";
  // Shop signs, read from top to bottom.
  const SIGNS = [
    ["ネオン", "#ff5fae"],
    ["ラーメン", "#ffb13d"],
    ["東京", "#ff5a4a"],
    ["カラオケ", "#3fe0ff"],
    ["レール", "#8a93ff"],
    ["ホテル", "#ff8ad4"],
    ["珈琲", "#ffd98a"],
    ["ゲーム", "#5effb4"],
  ];
  const FALL = 21; // rain speed, units per second
  const FONT = '"Noto Sans JP","Noto Sans CJK JP","Yu Gothic","Hiragino Sans",sans-serif';

  // Without a Japanese font every letter comes out as the same empty box.
  function hasLetters(document) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 24;
    const g = canvas.getContext("2d", { willReadFrequently: true });
    const print = (letter) => {
      g.clearRect(0, 0, 24, 24);
      g.font = "20px " + FONT;
      g.fillText(letter, 1, 19);
      return g.getImageData(0, 0, 24, 24).data.join();
    };
    return print("東") !== print("ン");
  }

  function signSheet(document) {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 512;
    const g = canvas.getContext("2d");
    const readable = hasLetters(document);
    g.textAlign = "center";
    g.textBaseline = "middle";
    SIGNS.forEach(([word, color], i) => {
      const x = i * 128;
      g.fillStyle = "#0b0714";
      g.fillRect(x + 6, 6, 116, 500);
      g.shadowColor = g.strokeStyle = color;
      g.shadowBlur = 14;
      g.lineWidth = 6;
      g.strokeRect(x + 15, 15, 98, 482);
      const letters = [...word];
      const step = 452 / letters.length;
      letters.forEach((letter, n) => {
        const y = 30 + step * (n + 0.5);
        for (const [fill, blur] of [[color, 20], ["#fff6ef", 6]]) {
          g.fillStyle = fill;
          g.shadowBlur = blur;
          if (readable) {
            g.font = `900 ${Math.min(84, step * 0.86)}px ${FONT}`;
            g.fillText(letter, x + 64, y, 84);
          } else {
            g.fillRect(x + 36, y - step * 0.3, 56, 10);
            g.fillRect(x + 36, y, 56, 10);
            g.fillRect(x + 59, y - step * 0.3, 10, step * 0.6);
          }
        }
      });
      g.shadowBlur = 0;
    });
    return canvas;
  }

  // A steel lattice tower with a lit deck, seen through the rain.
  function towerPicture(document) {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 512;
    const g = canvas.getContext("2d");
    const half = (y) => 3 + 104 * Math.pow(Math.max(0, (y - 70) / 442), 2.1);
    const glow = g.createRadialGradient(128, 330, 8, 128, 330, 126);
    glow.addColorStop(0, "#ff6a3d3d");
    glow.addColorStop(1, "#ff6a3d00");
    g.fillStyle = glow;
    g.fillRect(0, 0, 256, 512);
    g.lineCap = "round";
    const line = (x1, y1, x2, y2, width, color) => {
      g.lineWidth = width;
      g.strokeStyle = color;
      g.beginPath();
      g.moveTo(x1, y1);
      g.lineTo(x2, y2);
      g.stroke();
    };
    line(128, 14, 128, 80, 4, "#ffd9b8");
    let y = 70, band = 0;
    while (y < 508) {
      const next = Math.min(512, y + 10 + half(y) * 0.62);
      const a = half(y), b = half(next);
      const color = band++ % 5 === 4 ? "#ffe3cf" : "#ff5a36";
      for (const side of [-1, 1]) {
        line(128 + side * a, y, 128 + side * b, next, 3 + a * 0.07, color);
        line(128 + side * a, y, 128 - side * b, next, 1.6, "#ff7d4e");
        if (a > 26) line(128 + side * a * 0.55, y, 128 + side * b * 0.55, next, 2.2, color);
      }
      line(128 - b, next, 128 + b, next, 2, "#ff9566");
      y = next;
    }
    for (const [at, w, h] of [[168, 17, 9], [322, 50, 20]]) {
      g.fillStyle = "#3a1420";
      g.fillRect(128 - w, at, w * 2, h);
      g.fillStyle = "#ffe9b8";
      for (let x = -w + 3; x < w - 3; x += 7) g.fillRect(128 + x, at + h * 0.3, 4, h * 0.4);
    }
    // The feet disappear into the mist.
    g.globalCompositeOperation = "destination-out";
    const mist = g.createLinearGradient(0, 400, 0, 505);
    mist.addColorStop(0, "#0000");
    mist.addColorStop(1, "#000");
    g.fillStyle = mist;
    g.fillRect(0, 400, 256, 112);
    return canvas;
  }

  // Signs hang from the towers in the front rows, facing the player. rows: [x, z, width, depth, height]
  function hangSigns(rows) {
    const list = [];
    rows.forEach(([x, z, w, d, h], i) => {
      if (Math.abs(x) > 20) return;
      const side = Math.sign(x);
      // One column of signs, from the mist up to the roof.
      let low = -4.6 + (i % 3) * 0.8;
      for (let n = 0; n < 3; n++) {
        const wide = 1.5 + ((i * 7 + n * 3) % 4) * 0.22;
        const tall = wide * 4;
        if (low + tall > h - 9.5) break;
        list.push({
          x: x - side * (w / 2 + wide / 2 + 0.15),
          y: low + tall / 2,
          z: z + d * 0.3,
          home: z, wide, tall, side,
          face: (i * 3 + n * 5) % SIGNS.length,
        });
        low += tall + 0.35;
      }
    });
    return list;
  }

  function make(THREE, { lowMemory, city, document }) {
    const group = new THREE.Group(); // turns with the horizon
    const weather = new THREE.Group(); // falls straight down
    // This group is attached directly to the scene before assets finish loading.
    group.visible = weather.visible = false;
    const picture = (canvas) => {
      const map = new THREE.CanvasTexture(canvas);
      map.anisotropy = 4;
      return map;
    };

    const tower = new THREE.Mesh(
      new THREE.PlaneGeometry(27, 54),
      new THREE.MeshBasicMaterial({
        map: picture(towerPicture(document)), transparent: true, depthWrite: false, fog: false,
      }),
    );
    tower.position.set(21, 16, -96);
    tower.renderOrder = -0.9;
    group.add(tower);

    if (city) {
      const { clock: travel, rows, loop, far } = city.userData;
      const pos = [], uv = [], origin = [], index = [];
      for (const s of hangSigns(rows)) {
        const first = pos.length / 3;
        for (const [a, b] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) {
          // Turned a little towards the rail.
          pos.push(s.x + a * s.wide * 0.96, s.y + b * s.tall, s.z - a * s.side * s.wide * 0.28);
          uv.push((s.face + 0.03 + (a + 0.5) * 0.94) / SIGNS.length, b + 0.5);
          origin.push(s.home);
        }
        index.push(first, first + 1, first + 2, first, first + 2, first + 3);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
      g.setAttribute("origin", new THREE.Float32BufferAttribute(origin, 1));
      g.setIndex(index);
      const signs = new THREE.Mesh(
        g,
        new THREE.ShaderMaterial({
          uniforms: { travel, map: { value: picture(signSheet(document)) }, haze: { value: new THREE.Color(0x5a2c5c) } },
          vertexShader: `
            attribute float origin;
            uniform float travel;
            varying vec2 at; varying float near, away;
            void main() {
              at = uv;
              // The same path as the towers in city.js.
              float home = mod(origin + travel - (${far.toFixed(1)}), ${loop.toFixed(1)}) + (${far.toFixed(1)});
              vec3 p = position;
              p.z += home - origin;
              near = smoothstep(${(far + 4).toFixed(1)}, ${(far + 64).toFixed(1)}, home);
              vec4 eye = modelViewMatrix * vec4(p, 1.);
              away = -eye.z;
              gl_Position = projectionMatrix * eye;
            }`,
          fragmentShader: `
            uniform sampler2D map;
            uniform vec3 haze;
            varying vec2 at; varying float near, away;
            void main() {
              vec3 c = texture2D(map, at).rgb * 1.25;
              c = mix(c, haze, smoothstep(40., 130., away) * .6);
              gl_FragColor = vec4(c, near);
            }`,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      signs.frustumCulled = false;
      signs.renderOrder = -0.4;
      group.add(signs);
    }

    const clock = { value: 0 }, pace = { value: 0 }, moved = { value: 0 };
    const uniforms = { clock, pace, moved };
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    function flakes(count, vertexShader, fragmentShader) {
      const spot = [], corner = [], index = [];
      for (let i = 0; i < count; i++) {
        const s = [rnd(), rnd(), rnd()];
        for (const c of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) {
          spot.push(...s);
          corner.push(...c);
        }
        index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
      g.setAttribute("corner", new THREE.Float32BufferAttribute(corner, 2));
      g.setIndex(index);
      const mesh = new THREE.Mesh(
        g,
        new THREE.ShaderMaterial({
          uniforms, vertexShader, fragmentShader,
          transparent: true, depthWrite: false, side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
        }),
      );
      mesh.frustumCulled = false;
      weather.add(mesh);
      return mesh;
    }
    // Each drop is drawn along the path it takes past the camera, so rain
    // leans towards you as you speed up.
    flakes(
      lowMemory ? 420 : 900,
      `
      attribute vec2 corner;
      uniform float clock, pace, moved;
      varying float light, across;
      void main() {
        float fall = ${FALL.toFixed(1)} * (.85 + .3 * position.x);
        vec3 p = vec3(
          (position.x * 34.) - 17. - 1.6 * position.y,
          mod(position.y * 22. - clock * fall, 22.) - 8.,
          mod(position.z * 46. + moved, 46.) - 43.);
        vec3 path = vec3(-1.4, -fall, pace) * .02;
        vec4 a = modelViewMatrix * vec4(p, 1.);
        vec4 b = modelViewMatrix * vec4(p - path, 1.);
        vec3 side = normalize(cross(b.xyz - a.xyz, a.xyz));
        vec4 at = mix(a, b, corner.y);
        at.xyz += side * corner.x * (.0045 + .0005 * -a.z);
        across = corner.x;
        light = smoothstep(.7, 3., -a.z) * (1. - smoothstep(22., 44., -a.z)) * (1. - corner.y * .85)
          / (1. + pace * .035); // a fast drop spreads its light over a longer line
        gl_Position = projectionMatrix * at;
      }`,
      `
      varying float light, across;
      void main() {
        gl_FragColor = vec4(.74, .80, 1., light * (1. - across * across) * .42);
      }`,
    );
    // Rings where drops land on top of the rail.
    flakes(
      lowMemory ? 50 : 110,
      `
      attribute vec2 corner;
      uniform float clock, pace;
      varying vec2 at; varying float life;
      float rand(float n) { return fract(sin(n * 91.345) * 4375.85); }
      void main() {
        float beat = clock / .34 + position.x * 9.;
        float turn = floor(beat);
        life = fract(beat);
        float a = (rand(turn + position.y * 77.) - .5) * 2.1;
        float z = 2. - 26. * pow(rand(turn * 1.7 + position.z * 53.), 1.6) + life * .34 * pace;
        at = vec2(corner.x, corner.y * 2. - 1.);
        float size = .012 + life * .05;
        vec3 up = vec3(sin(a), cos(a), 0.);
        vec3 p = up * 1.012 + vec3(up.y, -up.x, 0.) * at.x * size + vec3(0., 0., z + at.y * size);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
      }`,
      `
      varying vec2 at; varying float life;
      void main() {
        float r = length(at);
        float ring = smoothstep(.45, .72, r) * (1. - smoothstep(.78, 1., r));
        gl_FragColor = vec4(.8, .86, 1., ring * (1. - life) * .55);
      }`,
    );

    return {
      group,
      weather,
      show(on, calm) {
        group.visible = on;
        weather.visible = on && !calm;
      },
      update(dt, dz) {
        clock.value = (clock.value + dt) % 600;
        moved.value = (moved.value + dz) % 46;
        if (dt > 0) pace.value += (Math.min(60, dz / dt) - pace.value) * Math.min(1, dt * 8);
      },
      uniforms,
    };
  }

  const api = { SIGNS, hangSigns, make };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.NeonTokyo = api;
})(typeof window !== "undefined" ? window : globalThis);
