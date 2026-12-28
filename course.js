/*
 * Seeded course planner.
 *
 * A seed and a level always give the same gates, gems, hearts and power-ups.
 * Everything is planned by distance along the rail, using the time an
 * unboosted ship would arrive, so frame rate, Boost and Time Warp cannot
 * change the course. That is what lets a link send a friend the same run.
 *
 * If a change here, in obstacles.js, levels.js, lives.js or vault.js alters
 * the layouts, scripts/check-challenge.js fails. Keep the older planners
 * byte-for-byte equivalent for v1/v2 and v3 links; new layouts use v4, which
 * has the same gates as v3 but other power-ups, and so a few moved hearts.
 * v5 is the v4 course with Boost lanes that pay (lanes.js).
 */
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports;
  const O = node ? require("./obstacles.js") : root.NeonRailObstacles;
  const levels = node ? require("./levels.js") : root.NeonRailLevels;
  const lives = node ? require("./lives.js") : root.NeonRailLives;
  const vault = node ? require("./vault.js") : root.NeonVault;

  // Gates appear this far ahead; spinner angles are measured from here.
  const SPAWN_Z = -86;

  function mulberry32(seed) {
    return function () {
      seed = (seed + 0x6d2b79f5) | 0;
      let r = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Seconds to fly `distance` from time `t` while the rail accelerates.
  function travel(profile, t, distance) {
    let secs = distance / levels.speed(profile, t);
    for (let i = 0; i < 3; i++)
      secs = distance / levels.speed(profile, t + secs / 2);
    return secs;
  }

  const RULES = 6;
  const BALANCED = 3; // reachable pickups, spaced hearts and timely Warps
  const VARIED = 4; // Warp about once a minute; the others take turns
  const LANES = 5; // same course as v4, but Boost lanes pay
  const RUSH = 6; // same course, cumulative Boost Rush rewards
  const MIN_POWER_GAP = 16;
  const WARP_INTERVAL = 35;
  const VARIED_WARP_INTERVAL = 55;
  const EARLY = 15; // seconds with nothing but a Magnet

  // The gates turn by distance, not frame time. Sample the actual opening
  // at crossing, with a margin for the entire collision depth and rotation.
  function openAngles(gate, margin = .06) {
    if (!gate) return [0];
    const turn = rotation(gate, 0);
    const extra = Math.abs(gate.spin) * .8 / gate.pace;
    const safe = a => gate.parts.every(p =>
      Math.abs(O.wrap(a - p.c - turn)) >= p.w + O.HIT + margin + extra);
    const anchor = gate.heart ?? gate.power?.angle;
    if (anchor != null) return safe(anchor) ? [anchor] : [];
    const angles = [];
    if (gate.gap != null && safe(gate.gap)) angles.push(gate.gap);
    for (let i = 0; i < 72; i++) {
      const a = O.wrap(i * Math.PI / 36);
      if (safe(a)) angles.push(a);
    }
    return angles;
  }
  function nearAny(angle, options, budget) {
    return options.some(a => Math.abs(O.wrap(angle - a)) <= budget);
  }
  function turnBudget(distance, pace) {
    return Math.max(0, distance / pace - .12) * O.TURN * .75;
  }

  // Put a heart/power just before a gate, including spinning gates when
  // the crossing phase gives a genuine safe opening. Do not move the gate.
  function safePickup(previous, gate, gap, line, margin, exclude = []) {
    const from = openAngles(previous);
    const budget = turnBudget(gap - 1.6, gate.pace);
    const candidates = openAngles(gate, margin);
    const legal = candidates.filter(a =>
      nearAny(a, from, budget) &&
      exclude.every(b => Math.abs(O.wrap(a - b)) > .48));
    const aim = gate.gap ?? line;
    legal.sort((a,b) => Math.abs(O.wrap(a - aim)) - Math.abs(O.wrap(b - aim)));
    return legal[0] ?? null;
  }

  // Gem must be reachable from a legal exit and leave enough time to
  // arrive at a legal opening (or the heart/power in that opening).
  function gemPlacement(previous, gate, gap, line, offset) {
    const from = openAngles(previous);
    const to = openAngles(gate);
    const half = gap / 2;
    const before = turnBudget(half - .65, gate.pace);
    const after = turnBudget(half - (gate.heart != null || gate.power ? 1.45 : .65), gate.pace);
    const aim = O.wrap(line + offset * Math.min(.65, before));
    const candidates = [aim];
    for (let i = 0; i < 72; i++) candidates.push(O.wrap(i * Math.PI / 36));
    candidates.sort((a,b) => Math.abs(O.wrap(a-aim)) - Math.abs(O.wrap(b-aim)));
    const angle = candidates.find(a => nearAny(a, from, before) && nearAny(a, to, after));
    return angle === undefined ? null : { distance: gate.distance - half, angle };
  }

  function warpEligible(gate) {
    return gate.at >= EARLY && gate.pace >= 20;
  }

  // Deals the powers between Warps. Each comes up once before any repeats, and
  // never twice running, so a run soon shows what every power-up does.
  function createDealer(random) {
    let left = [];
    let last = null;
    return (magnetFirst) => {
      if (!left.length) {
        left = ["magnet", "phantom", "shock"];
        for (let i = left.length - 1; i > 0; i--) {
          const j = Math.floor(random() * (i + 1));
          [left[i], left[j]] = [left[j], left[i]];
        }
        if (left[0] === last) left.push(left.shift());
      }
      // MIN_POWER_GAP leaves room for only one offer this early.
      last = magnetFirst ? "magnet" : left[0];
      left = left.filter((key) => key !== last);
      return last;
    };
  }

  function create(profile, seed, rules = RULES) {
    const balanced = rules >= BALANCED;
    const varied = rules >= VARIED;
    const warpInterval = varied ? VARIED_WARP_INTERVAL : WARP_INTERVAL;
    // Separate streams: a change to pickups cannot move the gates.
    const gateRandom = mulberry32(seed);
    const gemRandom = mulberry32(seed ^ 0x5bd1e995);
    const powerRandom = mulberry32(seed ^ 0x1b873593);
    const deal = createDealer(powerRandom);
    const gen = O.createGenerator(gateRandom);
    const hearts = lives.createPlanner(O);
    gen.reset(0);
    let previous = null;
    let line = 0;
    let nextPower = (profile.firstPower ?? 2) + 1;
    let lastPower = -Infinity, lastWarp = -Infinity;
    let gateNumber = 0, heartCount = 0, lastHeartGate = 0, lastHeartAngle = 0, nextHeartAt = 0;

    function next() {
      const from = previous?.at ?? 0;
      const secs = previous ? levels.interval(profile, from) : 2;
      const ob = gen.next(from * profile.pattern, secs, profile);
      // The rail accelerates on the way, so use the speed halfway there.
      // The player then gets all of the steering time the gate was checked for.
      const time = secs + ob.extraSecs;
      const gap = previous
        ? time * levels.speed(profile, from + time / 2)
        : -levels.firstGateZ + ob.extraSecs * profile.start;
      const at = previous ? from + time : travel(profile, 0, gap);
      const pace = levels.speed(profile, at);
      const gate = {
        distance: (previous?.distance ?? 0) + gap,
        at,
        pace,
        type: ob.type,
        parts: ob.parts,
        gap: ob.gap,
        spin: ob.spin,
        rot: ob.rot,
        secs,
        extraSecs: ob.extraSecs,
        heart: null,
        gem: null,
        power: null,
      };
      gateNumber++;
      if (!balanced) gate.heart = hearts.next(ob, (gap - 0.4 - lives.HEART_LEAD) / pace);

      const opening = !previous;
      const rate = opening ? lives.OPENING_GEM_RATE : lives.GEM_RATE;
      // Always draw both numbers, so the stream stays in step.
      const roll = gemRandom();
      const offset = gemRandom() * 2 - 1;
      if (!balanced && roll < rate)
        gate.gem = opening
          ? { distance: 38, angle: offset }
          : {
              distance: gate.distance - gap / 2,
              angle: O.wrap(line + offset * 1.4),
            };

      if (!balanced && previous && at >= nextPower) {
        const near = SPAWN_Z;
        const slot = vault.placement(
          [
            { ...previous, z: near },
            { ...gate, z: near - gap },
          ],
          pace,
          O,
        );
        if (slot) {
          gate.power = {
            key: vault.powerFor(powerRandom()),
            angle: slot.angle,
          };
          nextPower = at + 20 + powerRandom() * 12;
        }
      }
      if (balanced) {
        // The first two hearts teach collection early. After that, offers
        // continue at spaced intervals: five is a carrying cap, not a lifetime cap.
        const heartDue = previous && gateNumber - lastHeartGate >= 2 &&
          at >= nextHeartAt && gateNumber >= (heartCount === 0 ? 2 : 4);
        const warpDue = warpEligible(gate) && at - lastWarp >= warpInterval;
        const powerDue = previous && at - lastPower >= MIN_POWER_GAP &&
          (at >= nextPower || warpDue);
        // Give a due Warp priority over a heart, but never force an unsafe drop.
        if (powerDue && (warpDue || !heartDue)) {
          const angle = safePickup(previous, gate, gap, line, vault.tolerance + .08);
          if (angle !== null) {
            let key;
            if (varied) key = warpDue ? "warp" : deal(at < EARLY);
            else {
              const roll = powerRandom();
              key = warpDue ? "warp" : !warpEligible(gate) ? "magnet" :
                roll < .49 ? "magnet" : roll < .80 ? "phantom" : "shock";
            }
            gate.power = { key, angle };
            lastPower = at;
            if (key === "warp") lastWarp = at;
            nextPower = at + 18 + powerRandom() * 6;
          }
        }
        if (heartDue && !gate.power) {
          const angle = safePickup(previous, gate, gap, line,
            lives.HEART_TOLERANCE + .08, heartCount === 0 ? [0] : heartCount === 1 ? [0,lastHeartAngle] : []);
          if (angle !== null) {
            gate.heart = lastHeartAngle = angle;
            heartCount++;
            lastHeartGate = gateNumber;
            nextHeartAt = at + (heartCount === 1 ? 2.5 : heartCount === 2 ? 20 : 27);
          }
        }
        if (roll < rate) gate.gem = gemPlacement(previous, gate, gap, line, offset);
      }
      line = gate.gap ?? line;
      previous = gate;
      return gate;
    }
    return { seed, rules: rules >= RUSH ? RUSH : rules >= LANES ? LANES : varied ? VARIED : balanced ? BALANCED : 2, next };
  }

  // A spinner's angle depends only on where it is, never on when it loaded.
  const rotation = (gate, z) =>
    gate.spin ? gate.rot + (gate.spin * (z - SPAWN_Z)) / gate.pace : 0;

  const api = { RULES, LANES, RUSH, SPAWN_Z, MIN_POWER_GAP, WARP_INTERVAL, VARIED_WARP_INTERVAL, EARLY, create, rotation, travel, mulberry32, openAngles, turnBudget, gemPlacement, warpEligible };
  if (node) module.exports = api;
  else root.NeonCourse = api;
})(globalThis);
