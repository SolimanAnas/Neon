// What happens to the ship in a crash. Every effect is a small simulation
// that runs from a seed, so the replay clip shows the same crash again.
(function (root) {
  "use strict";
  const STEP = 1 / 120;
  const LASTS = 3.5; // seconds until everything has settled or gone
  const RAIL = 1; // radius of the rail
  const BURSTS = [0.09, 0.27, 0.46, 0.68, 0.92];
  const SHELLS = [0xff4fa3, 0xffd23f, 0x4de8ff, 0x8dff6a, 0xb98bff];

  function random(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let n = Math.imul(a ^ (a >>> 15), 1 | a);
      n = (n + Math.imul(n ^ (n >>> 7), 61 | n)) ^ n;
      return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Pieces of the ship (`chunks`) and points of light (`sparks`). `few` is
  // for phones with little memory.
  function scene(kind, { seed, strength = 0.5, direction = 1, colors, from }, few) {
    const rnd = random(seed);
    const some = (n) => Math.round(few ? n * 0.6 : n);
    const spread = (n) => (rnd() * 2 - 1) * n;
    const chunks = [],
      sparks = [];
    const force = 0.8 + strength * 0.5;
    const [x, y, z] = from;
    const chunk = (p, v, size, color, spin = 1) =>
      chunks.push({
        p, v, size, color, on: true, born: 0,
        turn: [spread(3), spread(3), spread(3)],
        spin: [spread(11) * spin, spread(11) * spin, spread(11) * spin],
      });
    const spark = (p, v, life, size, color, born = 0) =>
      sparks.push({ p, v, life, size, color, born, on: true });

    if (kind === "pixels") {
      // The ship turns into a block picture of itself, then falls apart.
      const cell = few ? 0.066 : 0.052;
      for (let row = -5; row <= 5; row++)
        for (let col = -6; col <= 6; col++) {
          const px = col * cell, pz = row * cell;
          if (Math.abs(px) > 0.07 + (pz + 0.29) * 0.5) continue;
          for (let up = 0; up < (Math.abs(col) < 2 ? 2 : 1); up++)
            chunk(
              [x + px, y + up * cell, z + pz],
              [px * 5.5 * force + spread(0.35), 1.1 + rnd() * 2.1 * force, 0.7 + pz * 2.4 + rnd() * 1.1],
              [cell * 0.92, cell * 0.92, cell * 0.92],
              colors[(Math.abs(col) + (row & 1) + up) % 3],
              0,
            );
        }
      for (const c of chunks) c.turn = [0, 0, 0];
      return { chunks, sparks };
    }
    const pieces = some(kind === "fireworks" ? 18 : kind === "hole" ? 54 : 58);
    for (let i = 0; i < pieces; i++) {
      const wing = spread(0.3);
      const big = i < pieces / 5 ? 1.7 : 1;
      // The wall stops the ship, so its pieces spring back and outwards.
      const kick = kind === "hole" ? 0.95 : 1;
      chunk(
        [x + wing, y + rnd() * 0.07, z + spread(0.24)],
        [
          (wing * 5 + spread(0.75) + direction * 0.35) * force * kick,
          (0.7 + rnd() * 2.3) * force * kick,
          (0.35 + rnd() * 1.9) * force * kick,
        ],
        [(0.02 + rnd() * 0.05) * big, (0.008 + rnd() * 0.014) * big, (0.03 + rnd() * 0.07) * big],
        colors[i % 7 === 0 ? 3 : i % 5 === 0 ? 2 : i % 3 === 0 ? 1 : 0],
      );
    }
    if (kind === "fireworks") {
      BURSTS.forEach((when, i) => {
        const side = i % 2 ? 1 : -1;
        const goal = [
          x + side * (0.18 + 0.55 * rnd() + i * 0.05),
          y + 0.55 + 0.75 * rnd() + i * 0.09,
          z - 0.5 * rnd(),
        ];
        // The rocket, then its burst.
        spark([x, y, z], goal.map((g, n) => (g - from[n]) / when), when, 0.026, 0xfff0c8);
        sparks[sparks.length - 1].free = true;
        const count = some(44);
        for (let n = 0; n < count; n++) {
          // Evenly spread over a sphere.
          const up = 1 - (2 * (n + 0.5)) / count;
          const around = n * 2.39996 + i;
          const flat = Math.sqrt(1 - up * up);
          const pace = 1.75 + rnd() * 0.4;
          spark(
            [...goal],
            [Math.cos(around) * flat * pace, up * pace, Math.sin(around) * flat * pace],
            0.75 + rnd() * 0.4, 0.0105, n % 6 ? SHELLS[(i + (seed >>> 3)) % 5] : 0xffffff, when,
          );
        }
      });
    } else if (kind !== "hole")
      for (let i = 0; i < some(70); i++)
        spark(
          [x + spread(0.08), y + 0.03, z - 0.05],
          [spread(3.4) * force, (0.4 + rnd() * 3) * force, (rnd() * 3.2 - 0.3) * force],
          0.25 + rnd() * 0.6, 0.012, i % 3 ? 0xffb14a : 0xfff3d0,
        );
    return { chunks, sparks };
  }

  // The hole opens above the rail, swallows the pieces and closes.
  const holeAt = ([x, y, z]) => [x, y + 0.34, z - 0.1];
  function holeSize(age) {
    const ease = (n) => n * n * (3 - 2 * n);
    const open = ease(Math.min(1, Math.max(0, (age - 0.06) / 0.34)));
    const shut = ease(Math.min(1, Math.max(0, (age - 1.1) / 0.2)));
    return open * (1 - shut);
  }

  function advance(body, kind, age, dt, centre) {
    const { p, v } = body;
    if (kind === "hole") {
      const d = [centre[0] - p[0], centre[1] - p[1], centre[2] - p[2]];
      const r = Math.hypot(...d);
      if (age > 0.12 && (r < 0.13 || age > 1.2)) return void (body.on = false);
      const pull = (holeSize(age) * (1.5 + age * 3.2)) / Math.max(0.16, r);
      // Sideways push makes the pieces circle as they fall in.
      v[0] += (d[0] * pull * 2.6 - d[1] * pull * 1.9) * dt;
      v[1] += (d[1] * pull * 2.6 + d[0] * pull * 1.9) * dt;
      v[2] += d[2] * pull * 3 * dt;
      const drag = Math.exp(-dt * 1.6);
      for (let i = 0; i < 3; i++) p[i] += (v[i] *= drag) * dt;
    } else {
      if (!body.free) v[1] -= (body.life ? (kind === "fireworks" ? 1.5 : 4) : 6.2) * dt;
      if (body.life && !body.free) {
        const drag = Math.exp(-dt * (kind === "fireworks" ? 2.3 : 1.2));
        for (let i = 0; i < 3; i++) v[i] *= drag;
      }
      for (let i = 0; i < 3; i++) p[i] += v[i] * dt;
      const r = Math.hypot(p[0], p[1]);
      const floor = RAIL + (body.life ? 0.005 : Math.min(...body.size) / 2 + 0.008);
      if (r < floor) {
        // Bounce off the round rail, losing speed each time.
        const nx = p[0] / r, ny = p[1] / r;
        const into = v[0] * nx + v[1] * ny;
        if (into < 0) {
          v[0] -= 1.42 * into * nx;
          v[1] -= 1.42 * into * ny;
          v[2] *= 0.62;
          if (body.spin) body.spin = body.spin.map((n) => n * 0.62);
        }
        p[0] = nx * floor;
        p[1] = ny * floor;
      }
    }
    if (body.spin) for (let i = 0; i < 3; i++) body.turn[i] += body.spin[i] * dt;
  }

  function create(THREE, few) {
    const group = new THREE.Group();
    group.visible = false;
    const MAX = 260;
    const box = new THREE.BoxGeometry(1, 1, 1);
    const pieces = new THREE.InstancedMesh(
      box,
      new THREE.MeshStandardMaterial({ roughness: 0.38, metalness: 0.25, emissive: 0xffffff, emissiveIntensity: 0.05 }),
      MAX,
    );
    const lights = new THREE.InstancedMesh(
      box,
      // Solid colour: added light would turn white against a bright sky.
      new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false }),
      MAX,
    );
    const hole = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 2.6),
      new THREE.ShaderMaterial({
        uniforms: {
          size: { value: 0 }, clock: { value: 0 }, flash: { value: 0 },
          inner: { value: new THREE.Color(0xffdca6) }, outer: { value: new THREE.Color(0xff6a24) },
        },
        vertexShader:
          "varying vec2 at;void main(){at=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: `
          uniform float size, clock, flash;
          uniform vec3 inner, outer;
          varying vec2 at;
          void main() {
            float r = length(at) / max(size, .001);
            // A tilted disc of light circles the dark middle.
            vec2 tilt = vec2(at.x, at.y * 3.1 + at.x * .5) / max(size, .001);
            float ring = length(tilt);
            float angle = ring > .0001 ? atan(tilt.y, tilt.x) : 0.;
            float swirl = .62 + .38 * sin(angle * 3. + ring * 7. - clock * 13.);
            float disc = smoothstep(.34, .46, ring) * (1. - smoothstep(.55, 1.2, ring)) * swirl;
            float rimOffset = (r - .36) * 15.;
            float rim = exp(-rimOffset * rimOffset);
            float dark = 1. - smoothstep(.31, .35, r);
            // The near half of the disc passes in front of the hole.
            float front = 1. - smoothstep(-.05, .05, tilt.y);
            float shown = disc * mix(1. - dark, 1., front);
            vec3 light = mix(inner, outer, smoothstep(.45, 1.05, ring)) * shown * 1.5
              + mix(inner, vec3(1.), .5) * rim * .85
              + outer * exp(-r * 2.6) * .35 * (1. - dark);
            float waveOffset = (length(at) - flash * 1.2) * 13.;
            float wave = exp(-waveOffset * waveOffset) * step(.001, flash) * (1. - flash);
            light += mix(inner, vec3(1.), .4) * wave;
            float edge = 1. - smoothstep(1.05, 1.28, length(at));
            float lit = clamp(max(light.r, max(light.g, light.b)), 0., 1.);
            gl_FragColor = vec4(light, max(dark * step(.01, size), lit) * edge);
          }`,
        transparent: true,
        depthWrite: false,
        depthTest: false,
      }),
    );
    hole.visible = false;
    hole.renderOrder = 4;
    lights.renderOrder = 5;
    pieces.frustumCulled = lights.frustumCulled = false;
    const tint = new THREE.Color();
    for (const mesh of [pieces, lights]) {
      mesh.setColorAt(0, tint);
      mesh.count = 0; // drawn empty, so the first crash has nothing to compile
      group.add(mesh);
    }
    group.add(hole);
    const matrix = new THREE.Matrix4(),
      place = new THREE.Vector3(),
      size = new THREE.Vector3(),
      turn = new THREE.Quaternion(),
      euler = new THREE.Euler(),
      ahead = new THREE.Vector3(0, 0, 1);
    let run = null;

    function hide() {
      group.visible = false;
      hole.visible = false;
      if (!run) return;
      run = null;
      pieces.count = lights.count = 0;
      hole.material.uniforms.size.value = hole.material.uniforms.flash.value = 0;
    }
    // info: { seed, strength, direction, from: [x, y, z],
    //   colors: [hull, second, trim, dark] }
    function show(kind, age, info, camera) {
      // Finished effects must not submit draws or update instance matrices.
      if (age >= LASTS) {
        hide();
        return;
      }
      group.visible = true;
      if (!run || run.info.seed !== info.seed || run.kind !== kind || age < run.age) {
        run = { kind, info, age: 0, steps: 0, ...scene(kind, info, few), centre: holeAt(info.from) };
        hole.position.set(...run.centre);
        run.chunks.forEach((c, i) => pieces.setColorAt(i, tint.set(c.color).multiplyScalar(1.5)));
        run.sparks.forEach((s, i) => lights.setColorAt(i, tint.set(s.color)));
        pieces.instanceColor.needsUpdate = lights.instanceColor.needsUpdate = true;
      }
      run.age = age;
      const until = Math.floor(Math.min(age, LASTS) / STEP);
      for (; run.steps < until; run.steps++) {
        const now = run.steps * STEP;
        for (const list of [run.chunks, run.sparks])
          for (const body of list)
            if (body.on && now >= body.born) advance(body, kind, now, STEP, run.centre);
      }
      pieces.count = run.chunks.length;
      lights.count = run.sparks.length;
      run.chunks.forEach((c, i) => {
        const fade = !c.on ? 0 : Math.min(1, (LASTS - age) * 3);
        if (kind === "pixels") {
          // Old games moved a whole block at a time.
          const grid = 0.026;
          place.set(...c.p.map((n) => Math.round(n / grid) * grid));
        } else place.set(...c.p);
        const near = kind === "hole" ? Math.min(1, place.distanceTo(hole.position) * 3) : 1;
        size.set(...c.size).multiplyScalar(Math.max(0.0001, fade * near));
        pieces.setMatrixAt(i, matrix.compose(place, turn.setFromEuler(euler.set(...c.turn)), size));
      });
      run.sparks.forEach((s, i) => {
        const left = age < s.born ? 0 : 1 - (age - s.born) / s.life;
        const width = s.size * Math.max(0, Math.min(1, left * 1.6));
        place.set(...s.v);
        const speed = place.length();
        turn.setFromUnitVectors(ahead, speed ? place.divideScalar(speed) : ahead);
        size.set(width, width, width ? width + speed * 0.075 : 0);
        if (!width) size.setScalar(0.0001);
        lights.setMatrixAt(i, matrix.compose(place.set(...s.p), turn, size));
      });
      pieces.instanceMatrix.needsUpdate = lights.instanceMatrix.needsUpdate = true;
      const { uniforms } = hole.material;
      uniforms.size.value = kind === "hole" ? holeSize(age) * 0.95 : 0;
      uniforms.flash.value = kind === "hole" ? Math.min(1, Math.max(0, (age - 1.22) / 0.4)) % 1 : 0;
      uniforms.clock.value = age;
      hole.visible = kind === "hole" && (uniforms.size.value > 0.01 || uniforms.flash.value > 0);
      if (hole.visible) hole.quaternion.copy(camera.quaternion);
    }
    return { group, show, hide };
  }

  const api = { LASTS, STEP, BURSTS, scene, advance, holeAt, holeSize, create };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.NeonWreck = api;
})(globalThis);
