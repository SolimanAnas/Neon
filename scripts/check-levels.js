const assert = require("node:assert/strict");
const L = require("../levels.js");

assert.equal(L.order.length, 6);
assert.equal(L.defaultLevel, "starter");
assert.equal(L.bestKey("velocity"), "neonrail-best");
assert.equal(L.get("redline").start / L.get("velocity").start, 1.5);
assert.equal(new Set(L.order.map(L.bestKey)).size, 6);
assert.equal(L.firstGateZ, -30);
for (const key of L.order.slice(0, 2)) assert(L.unlocked(key, {}, {}));
assert(!L.unlocked("velocity", { cruise: 9 }, { cruise: 120 }));
assert(L.unlocked("velocity", { cruise: 10 }, {}));
const points = { cruise: 10, velocity: 14, rush: 18, overdrive: 22 };
const times = {};
for (const key of L.order.slice(3)) {
  const { previous, seconds } = L.requirement(key);
  assert.equal(seconds, 60);
  assert(!L.unlocked(key, points, times));
  times[previous] = 59.999;
  assert(!L.unlocked(key, points, times));
  times[previous] = 60;
  assert(L.unlocked(key, points, times));
}
assert(!L.unlocked("redline", { cruise: 9 }, times));
assert(!L.unlocked("redline", points, { ...times, rush: Infinity }));
assert(!L.unlocked("redline", points, { ...times, rush: "60" }));
assert(!L.unlocked("redline", points, { ...times, velocity: 25, rush: 20 }));
const oldStart = [1.59, 1.5, 1.45, 1.36, 1.27, 1.16];
for (const [i, key] of L.order.entries()) {
  const p = L.get(key);
  const next = L.nextGate(p, 0, L.firstGateZ);
  assert(next.secs < oldStart[i] * 0.82);
  assert(next.distance > 0 && next.distance < 24);
  assert(next.arrival > 0);
  assert(L.interval(p, 250) < L.interval(p, 0));
}
console.log(
  "Level order, tighter opening gaps, and exact 60-second thresholds passed.",
);
