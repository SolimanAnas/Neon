/* Pickup placement and timing shared by the game and layout tests. */
(function (root) {
  "use strict";

  // Minimum gate numbers. Defer a drop when either gate is spinning or
  // the approach is too short. Never bunch delayed hearts together.
  const MILESTONES = Object.freeze([2, 4, 7, 11, 16]);
  const MAX_HEARTS = MILESTONES.length;
  const HEART_LEAD = 1;
  const HEART_TOLERANCE = 0.24;
  const SAFE_MARGIN = HEART_TOLERANCE + 0.06;
  const OPENING_GEM_RATE = 0.7;
  const GEM_RATE = 0.5 * OPENING_GEM_RATE;

  function heartAngle(obstacle, previous, seconds, index, lastAngle, api) {
    if (
      !Number.isFinite(previous) ||
      obstacle.spin ||
      !Number.isFinite(obstacle.gap)
    )
      return null;

    // Reserve time for the ship to turn and settle. Boost multiplies both
    // steering and distance by the same factor, so use unboosted seconds.
    const budget = (seconds - 0.16) * api.TURN * api.SAFETY;
    const side = index % 2 ? -1 : 1;
    for (const offset of [0.42, 0.32, 0.22, 0.12, 0]) {
      for (const sign of [side, -side]) {
        const angle = api.wrap(obstacle.gap + sign * offset);
        if (Math.abs(api.wrap(angle - previous)) > budget) continue;
        if (index < 2 && Math.abs(angle) < 0.36) continue;
        // Don't let one steering position collect both early hearts.
        if (
          index === 1 &&
          Math.abs(api.wrap(angle - lastAngle)) < 2 * HEART_TOLERANCE
        )
          continue;
        if (
          obstacle.parts.every(
            (p) =>
              Math.abs(api.wrap(angle - p.c)) >= p.w + api.HIT + SAFE_MARGIN,
          )
        )
          return angle;
      }
    }
    return null;
  }

  function createPlanner(api) {
    let gate, offered, lastDrop, previous, lastAngle;
    function reset() {
      gate = offered = lastDrop = 0;
      previous = lastAngle = 0;
    }
    reset();
    function next(obstacle, seconds) {
      gate++;
      let angle = null;
      if (
        offered < MAX_HEARTS &&
        gate >= MILESTONES[offered] &&
        gate - lastDrop >= 2
      ) {
        angle = heartAngle(
          obstacle,
          previous,
          seconds,
          offered,
          lastAngle,
          api,
        );
        if (angle !== null) {
          lastAngle = angle;
          lastDrop = gate;
          offered++;
        }
      }
      previous = obstacle.spin ? null : (angle ?? obstacle.gap);
      return angle;
    }
    return { next, reset };
  }

  const api = {
    MAX_HEARTS,
    MILESTONES,
    HEART_LEAD,
    HEART_TOLERANCE,
    SAFE_MARGIN,
    OPENING_GEM_RATE,
    GEM_RATE,
    createPlanner,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.NeonRailLives = api;
})(typeof window !== "undefined" ? window : globalThis);
