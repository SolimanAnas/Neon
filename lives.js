/* Heart pickup rules shared by the game and layout tests. */
(function (root) {
  "use strict";
  const MAX_HEARTS = 5;
  const EASY_DISTANCES = Object.freeze([-19, -32]);
  const HARD_MILESTONES = Object.freeze([5, 9, 14]);
  const HARD_LEAD = 1.75;
  const SAFE_MARGIN = 0.23;
  const EASY_TOLERANCE = 0.36;
  const HARD_TOLERANCE = 0.16;
  const TAU = 2 * Math.PI;
  const wrap = (a) => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;

  function hardAngle(obstacle, obstacleAPI, side) {
    if (obstacle.spin || !Number.isFinite(obstacle.gap)) return null;
    const { HIT } = obstacleAPI;
    const safe = (angle) =>
      obstacle.parts.every(
        (part) => Math.abs(wrap(angle - part.c)) >= part.w + HIT + SAFE_MARGIN,
      );
    // Approach the edge of the open route, then step toward the centre until
    // the ship plus the entire pickup tolerance remains clear.
    for (const offset of [0.66, 0.56, 0.46, 0.36, 0.26]) {
      for (const sign of [side, -side]) {
        const angle = wrap(obstacle.gap + offset * sign);
        if (safe(angle)) return angle;
      }
    }
    return null;
  }

  function crossed(previousZ, z, targetAngle, theta, easy) {
    return (
      previousZ <= 0.24 &&
      z >= -0.24 &&
      Math.abs(wrap(theta - targetAngle)) <=
        (easy ? EASY_TOLERANCE : HARD_TOLERANCE)
    );
  }

  const api = {
    MAX_HEARTS,
    EASY_DISTANCES,
    HARD_MILESTONES,
    HARD_LEAD,
    SAFE_MARGIN,
    hardAngle,
    crossed,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.NeonRailLives = api;
})(typeof window !== "undefined" ? window : globalThis);
