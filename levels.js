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
      floor: 0.7,
      density: 0.01,
      pattern: 0.72,
      steer: 0.62,
      drift: 0.34,
    }),
    cruise: Object.freeze({
      label: "Cruise",
      hint: "A steady pace with time to line up each gap.",
      start: 12.95,
      ramp: 0.235,
      spacing: 1.19,
      floor: 0.62,
      density: 0.012,
      pattern: 0.86,
      steer: 0.65,
      drift: 0.42,
    }),
    velocity: Object.freeze({
      label: "Velocity",
      hint: "A faster rhythm with more gates to read ahead.",
      start: 13,
      ramp: 0.24,
      spacing: 1.13,
      floor: 0.6,
      density: 0.013,
      pattern: 1,
      steer: 0.68,
      drift: 0.5,
    }),
    rush: Object.freeze({
      label: "Rush",
      hint: "Faster approaches and more frequent phase walls.",
      start: 14.5,
      ramp: 0.265,
      spacing: 1.04,
      floor: 0.54,
      density: 0.0135,
      pattern: 1.14,
      steer: 0.7,
      drift: 0.52,
      firstPower: 10,
    }),
    overdrive: Object.freeze({
      label: "Overdrive",
      hint: "Tighter spacing and earlier spinners.",
      start: 16,
      ramp: 0.29,
      spacing: 0.96,
      floor: 0.5,
      density: 0.014,
      pattern: 1.28,
      steer: 0.74,
      drift: 0.6,
      firstPower: 14,
    }),
    redline: Object.freeze({
      label: "Redline",
      hint: "Fastest start, shortest spacing, and early mixed gates.",
      start: 19.5,
      ramp: 0.35,
      spacing: 0.88,
      floor: 0.47,
      density: 0.015,
      pattern: 1.6,
      steer: 0.78,
      drift: 0.68,
      firstPower: 18,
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
  // `granted` holds levels opened by a friend's challenge. The levels before
  // one stay locked, and the next one is earned from it as usual.
  const unlocked = (key, points, times, granted) => {
    const end = order.indexOf(key);
    if (end < 0) return false;
    for (let i = end; i >= 2; i--) {
      if (granted?.has(order[i])) return true;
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
  // Speed climbs quickly for the first 100 seconds, then keeps climbing at
  // 40 % of that rate, so long runs keep getting harder instead of levelling
  // off.
  const speed = (p, t) =>
    p.start + Math.min(t, 100) * p.ramp + Math.max(0, t - 100) * p.ramp * 0.4;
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

  const unlockTimesKey = "neonrail-unlock-times";
  function saveUnlockTimes(storage, times) {
    try {
      storage.setItem(unlockTimesKey, JSON.stringify(times));
    } catch {}
  }
  function loadUnlockTimes(storage, oldBest) {
    let data = {};
    try {
      const saved = storage.getItem(unlockTimesKey);
      // Migrate once, before any assisted run can update the old best-time records.
      data = saved === null ? oldBest : JSON.parse(saved);
      if (saved === null) saveUnlockTimes(storage, oldBest);
    } catch {}
    const times = {};
    for (const key of order) {
      const time = data?.[key];
      if (Number.isFinite(time) && time > 0) times[key] = time;
    }
    return times;
  }

  const grantedKey = "neonrail-challenge-levels";
  function loadGranted(storage) {
    try {
      const saved = JSON.parse(storage.getItem(grantedKey));
      if (Array.isArray(saved)) return new Set(saved.filter(valid));
    } catch {}
    return new Set();
  }
  function saveGranted(storage, granted) {
    try {
      storage.setItem(grantedKey, JSON.stringify([...granted]));
    } catch {}
  }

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
    loadUnlockTimes,
    saveUnlockTimes,
    loadGranted,
    saveGranted,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.NeonRailLevels = api;
})(typeof window !== "undefined" ? window : globalThis);
