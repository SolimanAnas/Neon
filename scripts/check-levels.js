const assert = require("node:assert/strict");
const L = require("../levels.js");

assert.equal(L.order.length, 6);
assert.equal(L.defaultLevel, "starter");
assert.equal(L.bestKey("velocity"), "neonrail-best");
assert.equal(L.openingDistance(L.get("velocity")), 24);
assert.equal(L.get("redline").start / L.get("velocity").start, 1.5);
assert.equal(new Set(L.order.map(L.bestKey)).size, 6);

let progress = {};
for (const key of L.order.slice(0, 2))
  assert.equal(L.unlocked(key, progress), true);
for (const key of L.order.slice(2)) {
  const { previous, points } = L.requirement(key);
  assert.equal(L.unlocked(key, progress), false);
  progress[previous] = points - 1;
  assert.equal(L.unlocked(key, progress), false);
  progress[previous] = points;
  assert.equal(L.unlocked(key, progress), true);
}
assert.equal(L.unlocked("rush", { velocity: 14 }), false);
assert.equal(L.unlocked("redline", { ...progress, cruise: Infinity }), false);
for (let n = 0; n < 501; n++) {
  const t = n / 2;
  assert.equal(L.speed(L.get("velocity"), t), 13 + Math.min(t, 100) * 0.24);
  assert.equal(
    L.interval(L.get("velocity"), t),
    Math.max(0.62, 1.45 - t * 0.011),
  );
}
console.log(
  "Level order, unlock thresholds, and existing Velocity behavior passed.",
);
