/* Shared level profiles. Velocity preserves the original timing and record. */
(function (root) {
  "use strict";

  const profiles = Object.freeze({
    starter: Object.freeze({
      label: "Starter",
      hint: "A quicker start with generous space between obstacles.",
      start: 12.4,
      ramp: 0.21,
      spacing: 1.59,
      floor: 0.82,
      density: 0.008,
      pattern: 0.72,
    }),
    cruise: Object.freeze({
      label: "Cruise",
      hint: "A steady pace with time to line up each gap.",
      start: 12.95,
      ramp: 0.235,
      spacing: 1.5,
      floor: 0.72,
      density: 0.0095,
      pattern: 0.86,
    }),
    velocity: Object.freeze({
      label: "Velocity",
      hint: "The original Neon Rail pace. Your existing best time stays here.",
      start: 13,
      ramp: 0.24,
      spacing: 1.45,
      floor: 0.62,
      density: 0.011,
      pattern: 1,
    }),
    rush: Object.freeze({
      label: "Rush",
      hint: "Faster approaches and more frequent phase walls.",
      start: 14.5,
      ramp: 0.265,
      spacing: 1.36,
      floor: 0.59,
      density: 0.0115,
      pattern: 1.14,
    }),
    overdrive: Object.freeze({
      label: "Overdrive",
      hint: "Tighter spacing and earlier spinners.",
      start: 16,
      ramp: 0.29,
      spacing: 1.27,
      floor: 0.56,
      density: 0.012,
      pattern: 1.28,
    }),
    redline: Object.freeze({
      label: "Redline",
      hint: "Fastest start, shortest spacing, and early mixed gates.",
      start: 19.5,
      ramp: 0.35,
      spacing: 1.16,
      floor: 0.53,
      density: 0.013,
      pattern: 1.6,
    }),
  });

  const defaultLevel = "starter";
  const order = Object.freeze(Object.keys(profiles));
  // A score must be earned in a single run on the previous level.
  const unlockScores = Object.freeze([0, 0, 10, 14, 18, 22]);
  const requirement = (key) => {
    const i = order.indexOf(key);
    return i < 2 ? null : { previous: order[i - 1], points: unlockScores[i] };
  };
  const unlocked = (key, records) => {
    const end = order.indexOf(key);
    if (end < 0) return false;
    for (let i = 2; i <= end; i++) {
      const earned = Number(records?.[order[i - 1]]);
      if (!Number.isSafeInteger(earned) || earned < unlockScores[i])
        return false;
    }
    return true;
  };
  const valid = (key) => Object.prototype.hasOwnProperty.call(profiles, key);
  const get = (key) => profiles[valid(key) ? key : defaultLevel];
  const speed = (p, t) => p.start + Math.min(t, 100) * p.ramp;
  const interval = (p, t) => Math.max(p.floor, p.spacing - t * p.density);
  const openingDistance = (p) => 24 * (p.start / profiles.velocity.start);
  const bestKey = (key) =>
    !valid(key) || key === "velocity"
      ? "neonrail-best"
      : "neonrail-best-" + key;

  const api = {
    profiles,
    defaultLevel,
    order,
    requirement,
    unlocked,
    valid,
    get,
    speed,
    interval,
    openingDistance,
    bestKey,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.NeonRailLevels = api;
})(typeof window !== "undefined" ? window : globalThis);
