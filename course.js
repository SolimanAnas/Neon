/*
 * Seeded course planner.
 *
 * A seed and a level always give the same gates, gems, hearts and power-ups.
 * Everything is planned by distance along the rail, using the time an
 * unboosted ship would arrive, so frame rate, Boost and Time Warp cannot
 * change the course. That is what lets a link send a friend the same run.
 *
 * If a change here, in obstacles.js, levels.js, lives.js or vault.js alters
 * the layouts, scripts/check-challenge.js fails: raise VERSION
 * and OLDEST in challenge.js so that old links are refused instead of giving
 * a different course.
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

  function create(profile, seed) {
    // Separate streams: a change to pickups cannot move the gates.
    const gateRandom = mulberry32(seed);
    const gemRandom = mulberry32(seed ^ 0x5bd1e995);
    const powerRandom = mulberry32(seed ^ 0x1b873593);
    const gen = O.createGenerator(gateRandom);
    const hearts = lives.createPlanner(O);
    gen.reset(0);
    let previous = null;
    let line = 0;
    let nextPower = (profile.firstPower ?? 2) + 1;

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
      gate.heart = hearts.next(ob, (gap - 0.4 - lives.HEART_LEAD) / pace);

      const opening = !previous;
      const rate = opening ? lives.OPENING_GEM_RATE : lives.GEM_RATE;
      // Always draw both numbers, so the stream stays in step.
      const roll = gemRandom();
      const offset = gemRandom() * 2 - 1;
      if (roll < rate)
        gate.gem = opening
          ? { distance: 38, angle: offset }
          : {
              distance: gate.distance - gap / 2,
              angle: O.wrap(line + offset * 1.4),
            };

      if (previous && at >= nextPower) {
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
      line = gate.gap ?? line;
      previous = gate;
      return gate;
    }
    return { seed, next };
  }

  // A spinner's angle depends only on where it is, never on when it loaded.
  const rotation = (gate, z) =>
    gate.spin ? gate.rot + (gate.spin * (z - SPAWN_Z)) / gate.pace : 0;

  const api = { SPAWN_Z, create, rotation, travel, mulberry32 };
  if (node) module.exports = api;
  else root.NeonCourse = api;
})(globalThis);
