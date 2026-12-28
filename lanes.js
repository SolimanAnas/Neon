/*
 * Boost lanes: marked stretches of the rail where it is safe to hold Boost.
 * They pay in rules v5. In every other version they only show the way.
 *
 * On a touch screen both sides are held to Boost, so the ship cannot steer.
 * A lane is therefore one straight line that stays open through every gate it
 * passes, with room to line up before it and to brake and turn after it.
 *
 * Lanes are read from the course, never added to it, so gates, gems and
 * power-ups stay where the seed put them. Distances are along the rail, as in
 * course.js: frame rate, Boost and Time Warp cannot move a lane.
 */
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports;
  const O = node ? require("./obstacles.js") : root.NeonRailObstacles;
  const C = node ? require("./course.js") : root.NeonCourse;

  // Seconds are at normal speed. Boost halves them.
  const FIRST = 5; // only gates to learn before this
  const EVERY = 5; // rest between two lanes
  const SHORTEST = 0.8;
  const MOST = 5; // gates inside one lane
  const ROOM = 0.18; // least angle between the hull on the line and a wall
  const CUE = 0.10; // include residual steering drift, safely inside ROOM
  const LINE = 0.14; // paid hold tolerance, allowing bounded steering decay
  const REACT = 0.2;
  const BRAKE = 0.5; // always free before the gate that ends the lane
  const LATE = 0.4; // to let go of Boost, before turning for that gate
  const SPAN = 0.36; // legacy arrows
  const GUIDE_SPAN = 0.14; // visible safe line, leaving room for steering drift
  const GUIDE_MARGIN = 0.13; // angular margin beyond the visible edge
  const WARN = 0.7; // amber before the end, half of that when boosting
  const PACE = O.TURN * 0.7; // how fast a pilot is expected to turn
  const REACH = 1.2; // farthest a line may be from the last opening
  // From v6 on lanes only show the way: wider, and near the ship.
  const GUIDE = { room: 0.3, reach: 0.8, stray: 1.5 };
  const PAID = { room: ROOM, reach: REACH, stray: 0 };
  const HOLD = 0.55; // share of a lane to fly in one hold
  const GEM_EVERY = 3;

  const lines = Array.from({ length: 72 }, (_, i) => O.wrap((i * Math.PI) / 36));
  const apart = (a, b) => Math.abs(O.wrap(a - b));
  const pickup = (gate) => gate.heart ?? gate.power?.angle;
  // With touch Boost there is no steering. Predict the residual angular
  // displacement from steering decay (rate 12), not merely current angle.
  const ready = (lane, angle, omega) =>
    apart(lane.angle, angle) + Math.abs(omega) / 12 <= CUE;

  // Angle left between the hull on this line and the nearest wall. A lane
  // skips spinners, and does not fly past a heart or a power-up.
  function clearance(gate, angle) {
    const prize = pickup(gate);
    if (gate.spin || (prize != null && apart(angle, prize) > 0.12)) return -1;
    return Math.min(...gate.parts.map((p) => apart(angle, p.c) - p.w - O.HIT));
  }

  // The best lane that starts at the first of these gates, or null. `from` is
  // the opening the pilot comes through there, `need` what a lane must have.
  function fit(gates, from, need) {
    const first = gates[0];
    let best = null;
    for (const angle of lines) {
      const guided = need === GUIDE;
      const span = guided ? GUIDE_SPAN : SPAN;
      const start = first.at + REACT + (apart(angle, from) + (guided ? span : 0)) / PACE;
      if (apart(angle, from) > need.reach || start > gates[1].at - 0.1) continue;
      let room = Infinity;
      for (let i = 2; i < gates.length; i++) {
        room = Math.min(room, clearance(gates[i - 1], angle));
        if (room < need.room) break;
        const last = gates[i];
        const turn = Math.min(...C.openAngles(last, 0.12).map((a) => apart(a, angle)));
        const end = last.at - Math.max(BRAKE, LATE + (turn + (guided ? span : 0)) / PACE + (guided ? 0.07 : 0));
        if (end - start < SHORTEST || end < gates[i - 1].at + 0.05) continue;
        // Longer is better, and so is a line well clear of the walls.
        const score = end - start + 2 * Math.min(room, 0.4) - need.stray * apart(angle, from);
        if (best && score <= best.score) continue;
        best = {
          score,
          angle,
          room,
          span: guided ? Math.min(span, room - GUIDE_MARGIN) : Math.min(room, span),
          start: first.distance + (start - first.at) * first.pace,
          end: last.distance - (last.at - end) * last.pace,
          pace: last.pace,
          gate: last.number,
          until: last.at,
        };
      }
    }
    return best;
  }

  // The same course, read a few gates ahead so that a lane is known before
  // any of it comes into view. Lanes that pay are part of the course, the same
  // for everyone. Guidance is for the pilot: guide() finds it from where the
  // ship is.
  function follow(course) {
    const ahead = [];
    const guided = course.rules >= C.RUSH;
    const coming = []; // gates handed out that the ship has not passed
    const mark = (lane) => {
      if (!lane) return;
      lanes.push(lane);
      rest = lane.until + EVERY;
    };
    const lanes = [];
    let count = 0,
      line = 0,
      rest = FIRST;
    return {
      rules: course.rules,
      seed: course.seed,
      lanes,
      next() {
        while (ahead.length < MOST + 2) {
          const gate = course.next();
          gate.number = ++count;
          gate.length = gate.distance - (ahead.at(-1)?.distance ?? 0);
          ahead.push(gate);
        }
        const gate = ahead[0];
        line = pickup(gate) ?? gate.gap ?? line;
        if (guided) coming.push(gate);
        else if (gate.at >= rest) mark(fit(ahead, line, PAID));
        return ahead.shift();
      },
      // The ship has passed a gate at this angle. Marks a stretch behind the
      // next one, if there is a good one near the way it will take.
      guide(passed, angle) {
        while (coming.length && coming[0].number <= passed.number) coming.shift();
        const gates = [...coming, ...ahead].slice(0, MOST + 2);
        if (!guided || gates.length < 3 || gates[0].at < rest) return;
        const from = C.openAngles(gates[0], 0.06).reduce((a, b) => (a !== null && apart(a, angle) <= apart(b, angle) ? a : b), null);
        const lane = from === null ? null : fit(gates, from, GUIDE);
        // Farther round the rail than this it would be out of sight.
        if (!lane || apart(lane.angle, angle) > REACH) return;
        lane.seen = passed.distance; // it fades in from here
        mark(lane);
      },
    };
  }

  // What a run has made of its lanes. One unbroken hold has to cover most of a
  // lane, so tapping Boost earns nothing.
  class Run {
    constructor() {
      this.reset();
    }
    reset(pays = false) {
      this.pays = pays; // older shared courses only show their lanes
      this.next = this.done = this.streak = 0;
      this.hold = this.since = null;
      this.lose();
    }
    lose() {
      this.best = 0;
      this.hit = false;
      this.voided = false;
      this.alignedSince = null;
    }
    // The rail flown in one step. `hold` names the hold it was flown in.
    fly(lane, from, to, hold = null, previousAngle, angle) {
      if (hold !== this.hold) {
        this.since = hold === null ? null : from;
        this.alignedSince = null;
      }
      this.hold = hold;
      // A long hold elsewhere on the rail is not a completed marked lane.
      if (!lane || hold === null || !Number.isFinite(previousAngle) || !Number.isFinite(angle) ||
          apart(lane.angle, previousAngle) > LINE || apart(lane.angle, angle) > LINE) {
        this.alignedSince = null;
        return;
      }
      if (this.alignedSince === null) this.alignedSince = from;
      const covered = Math.min(to, lane.end) - Math.max(this.alignedSince, lane.start);
      this.best = Math.max(this.best, covered / (lane.end - lane.start));
    }
    // Has this hold carried the ship over at least half the way to a gate?
    held(gate) {
      return this.since !== null && this.since <= gate.distance - gate.length / 2;
    }
    // A gate is behind the ship: "clear", "hit", or "void" when a power-up
    // broke it or flew through it. Returns the reward if that ends a lane well.
    pass(lane, gate, outcome) {
      if (!lane || gate.distance < lane.start) return null;
      if (outcome === "hit") this.hit = true;
      if (outcome === "void") this.voided = true;
      if (gate.number < lane.gate) return null;
      const good = this.best >= HOLD && !this.hit;
      const voided = this.voided;
      this.next++;
      this.lose();
      if (!this.pays || (good && voided)) return null;
      this.streak = good ? this.streak + 1 : 0;
      if (!good) return null;
      this.done++;
      return { points: 2 + Math.min(3, this.streak), gem: this.done % GEM_EVERY === 0 };
    }
    // Back after a crash. A lane already begun is over.
    revive(lane, flown) {
      this.streak = 0;
      this.hold = this.since = null;
      this.lose();
      if (!lane || flown < lane.start) return;
      lane.over = true;
      this.next++;
    }
  }

  // Arrows along the line, flat on the rail and as wide as the way is clear.
  // Then four amber bars count down to an arch where to let go. The
  // rail is seen at a very flat angle, so the arrows are long, like those on a
  // road, and one stands over the start to be seen from afar. One small mesh,
  // moved to the lane in view.
  function createView(THREE, radius) {
    const TALL = 0.86;
    const position = [],
      part = [],
      index = [];
    // x runs from -1 to 1 across the lane, y is the height above the rail, and
    // z runs from 0 at the start of the lane to -1 at its end.
    const strip = (kind, low, high, near, far) => {
      const base = part.length;
      for (let i = 0; i <= 6; i++) {
        const across = i / 3 - 1;
        position.push(across, low, near, across, high, far);
        part.push(kind, kind);
        const at = base + 2 * i;
        if (i) index.push(at - 2, at, at - 1, at - 1, at, at + 1);
      }
    };
    strip(1, 0, TALL, -1, -1);
    strip(0, 0, 0, 0, -1);
    strip(2, 0, TALL, 0, 0);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute("part", new THREE.Float32BufferAttribute(part, 1));
    geometry.setIndex(index);
    const uniforms = {
      size: { value: 1 },
      span: { value: ROOM },
      zone: { value: 1 },
      flow: { value: 0 },
      power: { value: 0 },
      fade: { value: 1 },
    };
    const material = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: `attribute float part; varying vec2 at; varying float away, kind; uniform float size, span;
        void main() {
          kind = part;
          at = vec2(position.x, part < .5 ? -position.z * size : position.y / ${TALL.toFixed(2)});
          float turn = position.x * span, high = ${radius.toFixed(4)} + position.y;
          vec4 eye = modelViewMatrix * vec4(sin(turn) * high, cos(turn) * high, position.z, 1.);
          away = -eye.z;
          gl_Position = projectionMatrix * eye;
        }`,
      fragmentShader: `varying vec2 at; varying float away, kind;
        uniform float size, zone, flow, power, fade;
        void main() {
          float side = abs(at.x), core, glow, shade, shape, strength = .74 + .1 * power;
          vec3 cyan = vec3(.05, .82, 1.), hue = vec3(1., .62, .12);
          if (kind < .5) {
            float stop = step(size - zone, at.y);
            // Each arrow leads at the middle of the line and trails at its edges.
            float arrow = abs(fract((at.y + side * 5.) / 5.5 - flow) - .5) * 2.;
            float bar = abs(fract((size - at.y) / zone * 4.) - .5) * 2.;
            float beat = mix(arrow, bar, stop);
            core = 1. - smoothstep(.24, .34, beat);
            glow = (1. - smoothstep(.2, .85, beat)) * .22;
            shade = (1. - smoothstep(.32, .60, beat)) * .5;
            shape = (1. - smoothstep(.84, 1., side)) * smoothstep(0., 2., at.y);
            hue = mix(cyan, hue, stop);
          } else {
            // A peaked arch, open in the middle for the ship and the view. Only
            // its roof, an arrow, stands over the start.
            float roof = abs(at.y - (.92 - side * .30));
            float wall = kind < 1.5 && at.y < .92 - side * .30 ? abs(side - .92) * .36 : 1.;
            float line = min(roof, wall);
            core = 1. - smoothstep(.030, .055, line);
            glow = (1. - smoothstep(.02, .17, line)) * .30;
            shade = (1. - smoothstep(.055, .10, line)) * .5;
            shape = 1. - smoothstep(.965, 1., side);
            if (kind > 1.5) hue = cyan;
            else strength = .95;
          }
          // Clear of the camera behind the ship, and gone before the horizon.
          float seen = smoothstep(1.7, 3.3, away) * (1. - smoothstep(52., 78., away));
          // A dark edge keeps the colours readable on bright rails without
          // making them brighter on dark ones.
          float light = max(core, glow), alpha = max(light, shade);
          vec3 tone = mix(hue, vec3(1.), core * (.22 + .13 * power));
          gl_FragColor = vec4(tone * (light / max(alpha, .001)), alpha * shape * seen * strength * fade);
        }`,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.visible = false;
    return {
      mesh,
      update(lanes, flown, power, still) {
        const lane = lanes?.find((one) => !one.over && one.end > flown - 6);
        mesh.visible = !!lane && lane.start < flown + 80;
        if (!mesh.visible) return;
        mesh.rotation.z = -lane.angle;
        mesh.position.z = flown - lane.start;
        mesh.scale.z = uniforms.size.value = lane.end - lane.start;
        // The arrows also run on ahead a little, as if to lead the ship.
        uniforms.flow.value = still ? 0 : (flown * 0.12) % 1;
        uniforms.span.value = lane.span;
        uniforms.zone.value = Math.min(0.38 * mesh.scale.z, WARN * lane.pace);
        uniforms.power.value = power;
        uniforms.fade.value = lane.seen === undefined ? 1 : Math.min(1, Math.max(0, flown - lane.seen) / 5);
      },
    };
  }

  const api = { FIRST, EVERY, SHORTEST, MOST, ROOM, GUIDE, REACH, SPAN, GUIDE_SPAN, GUIDE_MARGIN, CUE, LINE, REACT, BRAKE, LATE, HOLD, GEM_EVERY, ready, clearance, follow, Run, createView };
  if (node) module.exports = api;
  else root.NeonLanes = api;
})(typeof window !== "undefined" ? window : globalThis);
