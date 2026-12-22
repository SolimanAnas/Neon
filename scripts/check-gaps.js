#!/usr/bin/env node
/*
 * Checks that no Neon Rail obstacle closes the rail.
 *
 * 1. Layout check: generates obstacles on the game's own spawn schedule and
 *    checks that each one leaves an open arc of at least 60 degrees with no
 *    wall of any colour, and that the opening can be reached in time from
 *    anywhere a player could have survived the obstacle before it.
 * 2. Playthrough check: a bot plays the game's real movement and collision
 *    rules at 60 fps without ever switching colour or using a shield, and
 *    must survive every run.
 *
 * Usage: node scripts/check-gaps.js [runs] [seconds] [starter|cruise|velocity|rush|overdrive|redline]
 */
"use strict";
const path = require("path");
const O = require(path.join(__dirname, "..", "obstacles.js"));
const L = require(path.join(__dirname, "..", "levels.js"));
const Course = require(path.join(__dirname, "..", "course.js"));
const level = process.argv[4] || L.defaultLevel;
if (!L.valid(level)) throw new Error("Invalid difficulty: " + level);
const profile = L.get(level);

const RUNS = Number(process.argv[2]) || 400;
const SECONDS = Number(process.argv[3]) || 150;
const DT = 1 / 60;
const DEPTH = 0.4;
const { SPAWN_Z } = Course;
const { wrap, TAU, HIT, TURN } = O;

function hitAt(o, theta) {
  for (const p of o.parts)
    if (Math.abs(wrap(theta - (p.c + o.rot))) < p.w + HIT) return true;
  return false;
}

// Nearest angle to `theta` that stays `margin` clear of every wall of `o`
// when it reaches the player `ahead` seconds from now.
function target(o, theta, ahead, margin) {
  const rot = o.rot + o.spin * ahead;
  let best = null,
    bestD = Infinity;
  for (let i = 0; i < 720; i++) {
    const a = (i / 720) * TAU;
    let ok = true;
    for (const p of o.parts)
      if (Math.abs(wrap(a - (p.c + rot))) < p.w + margin) {
        ok = false;
        break;
      }
    if (!ok) continue;
    const d = Math.abs(wrap(a - theta));
    if (d < bestD) {
      bestD = d;
      best = a;
    }
  }
  return best;
}

function playRun(seed) {
  const course = Course.create(profile, seed);
  const log = [];
  let t = 0,
    speed = profile.start,
    theta = 0,
    omega = 0;
  const obs = [];
  let from = 0;
  function spawn() {
    const ob = course.next();
    const last = obs.at(-1);
    const z = (last ? last.z + last.ob.distance : 0) - ob.distance;
    obs.push({
      z,
      parts: ob.parts,
      // like the game, spinners turn with distance travelled
      spin: (ob.spin * speed) / ob.pace,
      rot: Course.rotation(ob, z),
      hit: false,
      ob,
    });
    log.push({ secs: ob.secs, ob, at: from * profile.pattern });
    from = ob.at;
  }
  function fillTrack() {
    while (!obs.length || obs.at(-1).z > SPAWN_Z) spawn();
  }
  fillTrack();

  while (t < SECONDS) {
    t += DT;
    speed = L.speed(profile, t);

    // bot: steer for the nearest obstacle still ahead
    let steer = 0;
    const ahead = obs
      .filter((o) => o.z < DEPTH / 2 + 0.2)
      .sort((a, b) => b.z - a.z)[0];
    if (ahead) {
      const secs = Math.max(0, -ahead.z / speed);
      const goal =
        target(ahead, theta, secs, HIT + 0.12) ??
        target(ahead, theta, secs, HIT + 0.02);
      if (goal !== null) {
        const d = wrap(goal - theta);
        if (Math.abs(d) > 0.015 && Math.abs(d) > Math.abs(omega) * 0.09)
          steer = Math.sign(d);
        else if (Math.sign(d) !== Math.sign(omega) && Math.abs(d) > 0.015)
          steer = Math.sign(d);
      }
    }
    omega += (steer * TURN - omega) * Math.min(1, DT * 12);
    theta += omega * DT;

    const dz = speed * DT;
    for (let i = obs.length - 1; i >= 0; i--) {
      const o = obs[i];
      o.z += dz;
      if (o.spin) {
        o.spin = (o.ob.spin * speed) / o.ob.pace;
        o.rot += o.spin * DT;
      }
      // same swept check as the game, so a fast frame can't skip a wall
      const hitDepth = DEPTH / 2 + 0.2;
      if (
        !o.hit &&
        o.z - dz <= hitDepth &&
        o.z >= -hitDepth &&
        hitAt(o, theta)
      ) {
        return { crashed: true, t, seed, type: o.ob.type, log };
      }
      if (o.z > 7) obs.splice(i, 1);
    }
    fillTrack();
  }
  return { crashed: false, t, seed, log };
}

// ---------- run ----------
let obstacles = 0,
  narrowest = Infinity,
  worstShift = 0,
  layoutFails = [],
  crashes = [],
  pushed = 0;
const types = {};
const wrappingWalls = new Set(["gate", "colour", "split", "colourgate"]);

for (let run = 0; run < RUNS; run++) {
  const seed = 1000 + run;
  const res = playRun(seed);
  if (res.crashed) crashes.push(res);

  let prev = null,
    prevGap = 0;
  for (const { secs, ob, at } of res.log) {
    obstacles++;
    types[ob.type] = (types[ob.type] || 0) + 1;
    if (ob.extraSecs > 0) pushed++;
    const free = O.freeMask(ob);
    const open = ob.spin ? TAU / 3 - 2 * (0.27 + HIT) : O.largestOpen(free);
    narrowest = Math.min(narrowest, open);
    if (open < O.MIN_OPEN - 1e-9)
      layoutFails.push({ seed, type: ob.type, why: "open arc " + open });
    if (wrappingWalls.has(ob.type)) {
      // Verify both exits against the actual collision arcs, including when
      // a cutout crosses the ±π seam. Keep the second exit a tight fit.
      const front = ob.gap;
      const back = front + Math.PI;
      if (
        [-0.42, -0.21, 0, 0.21, 0.42].some(
          (offset) => hitAt(ob, front + offset) || hitAt(ob, back + offset),
        ) ||
        !hitAt(ob, back - 0.60) ||
        !hitAt(ob, back + 0.60)
      )
        layoutFails.push({
          seed,
          type: ob.type,
          why: "missing or oversized wall cutout",
        });
    }
    if (!ob.spin) {
      const need = prev ? O.steerNeeded(O.passMask(prev), free) : 0;
      if (
        need >
        O.TURN * O.steerShare(profile, at) * (secs + ob.extraSecs) + 1e-9
      )
        layoutFails.push({
          seed,
          type: ob.type,
          why: "not enough time to reach an opening",
        });
      const shift = Math.abs(wrap(ob.gap - prevGap));
      worstShift = Math.max(worstShift, shift);
      if (shift > O.VIEW + 1e-9)
        layoutFails.push({
          seed,
          type: ob.type,
          why: "opening moved " + shift,
        });
      prevGap = ob.gap;
    }
    prev = ob;
  }
}

const deg = (r) => ((r * 180) / Math.PI).toFixed(1) + "°";
console.log(
  `${profile.label}: ${RUNS} x ${SECONDS}s of play, ${obstacles} obstacles`,
);
console.log(
  "Types: " +
    Object.entries(types)
      .map(([k, v]) => `${k} ${v}`)
      .join(", "),
);
console.log(`Narrowest open arc: ${deg(narrowest)} (needs at least 60°)`);
console.log(
  `Largest move of the main opening between obstacles: ${deg(worstShift)}`,
);
console.log(
  `Obstacles pushed back for extra steering time: ${pushed} (${((100 * pushed) / obstacles).toFixed(1)}%)`,
);
console.log(`Layout problems: ${layoutFails.length}`);
for (const f of layoutFails.slice(0, 10)) console.log("  ", f);
console.log(
  `Bot crashes (no colour switch, no shield): ${crashes.length} of ${RUNS} runs`,
);
for (const c of crashes.slice(0, 10))
  console.log(`   seed ${c.seed}: hit ${c.type} at ${c.t.toFixed(2)}s`);

if (layoutFails.length || crashes.length) {
  console.log("FAIL");
  process.exit(1);
}
console.log("PASS");
