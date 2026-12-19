/* Shared level profiles and single-run unlock requirements. */
(function (root) {
  "use strict";

  const profiles = Object.freeze({
    starter: Object.freeze({
      label: "Starter",
      hint: "A quicker start with generous space between obstacles.",
      start: 12.4,
      ramp: 0.21,
      spacing: 1.28,
      floor: 0.76,
      density: 0.008,
      pattern: 0.72,
    }),
    cruise: Object.freeze({
      label: "Cruise",
      hint: "A steady pace with time to line up each gap.",
      start: 12.95,
      ramp: 0.235,
      spacing: 1.19,
      floor: 0.68,
      density: 0.0095,
      pattern: 0.86,
    }),
    velocity: Object.freeze({
      label: "Velocity",
      hint: "A faster rhythm with more gates to read ahead.",
      start: 13,
      ramp: 0.24,
      spacing: 1.13,
      floor: 0.6,
      density: 0.011,
      pattern: 1,
    }),
    rush: Object.freeze({
      label: "Rush",
      hint: "Faster approaches and more frequent phase walls.",
      start: 14.5,
      ramp: 0.265,
      spacing: 1.04,
      floor: 0.54,
      density: 0.0115,
      pattern: 1.14,
    }),
    overdrive: Object.freeze({
      label: "Overdrive",
      hint: "Tighter spacing and earlier spinners.",
      start: 16,
      ramp: 0.29,
      spacing: 0.96,
      floor: 0.5,
      density: 0.012,
      pattern: 1.28,
    }),
    redline: Object.freeze({
      label: "Redline",
      hint: "Fastest start, shortest spacing, and early mixed gates.",
      start: 19.5,
      ramp: 0.35,
      spacing: 0.88,
      floor: 0.47,
      density: 0.013,
      pattern: 1.6,
    }),
  });

  const defaultLevel = "starter";
  const order = Object.freeze(Object.keys(profiles));
  // Level 3 keeps its gate milestone; the final three require survival time.
  const requirement = (key) => {
    const i = order.indexOf(key);
    if (i < 2) return null;
    return i === 2
      ? { previous: order[i - 1], points: 10 }
      : { previous: order[i - 1], seconds: 60 };
  };
  const unlocked = (key, points, times) => {
    const end = order.indexOf(key);
    if (end < 0) return false;
    for (let i = 2; i <= end; i++) {
      const req = requirement(order[i]);
      const earned = req.seconds
        ? times?.[req.previous]
        : points?.[req.previous];
      if (
        !Number.isFinite(earned) ||
        (!req.seconds && !Number.isSafeInteger(earned)) ||
        earned < (req.seconds || req.points)
      )
        return false;
    }
    return true;
  };
  const valid = (key) => Object.prototype.hasOwnProperty.call(profiles, key);
  const get = (key) => profiles[valid(key) ? key : defaultLevel];
  const speed = (p, t) => p.start + Math.min(t, 100) * p.ramp;
  const interval = (p, t) => Math.max(p.floor, p.spacing - t * p.density);
  const firstGateZ = -30;
  // Space from the preceding gate using its approximate arrival speed.
  // This avoids both the old oversized opening gap and gaps shrinking
  // unpredictably as the rail accelerates towards pre-spawned obstacles.
  const nextGate = (p, t, previousZ) => {
    const arrival = t + Math.max(0, -previousZ) / speed(p, t);
    const secs = interval(p, arrival);
    return { secs, distance: secs * speed(p, arrival), arrival };
  };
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
    firstGateZ,
    nextGate,
    bestKey,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.NeonRailLevels = api;
})(typeof window !== "undefined" ? window : globalThis);
