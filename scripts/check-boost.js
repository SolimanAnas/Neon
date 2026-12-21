const assert = require("node:assert/strict");
const {
  Boost,
  DURATION,
  RECHARGE,
  hasChord,
  sweptHit,
} = require("../boost.js");
const levels = require("../levels.js");
const b = new Boost();
assert.equal(b.trigger(1), true);
assert.equal(b.advance(1, 2), 2);
assert.equal(b.trigger(2), false);
assert.equal(b.fraction(1), 1);
assert(b.fraction(2) < 1);
assert(Math.abs(b.advance(2, 4) - (2 + DURATION - 1)) < 1e-9);
assert(Math.abs(b.total - DURATION) < 1e-9);
assert.equal(b.active(1 + DURATION), false);
assert.equal(b.trigger(1 + DURATION + RECHARGE), true);
b.stop(10);
assert.equal(b.active(10), false);
assert.equal(b.trigger(10), false);
b.reset();
assert.equal(b.total, 0);
assert.equal(b.ready, 0);
// A release only cancels the input that actually started the Boost.
assert.equal(b.trigger(12, "touch"), true);
assert.equal(b.release(12.1, "key:b"), false);
assert.equal(b.active(12.1), true);
assert.equal(b.advance(12, 12.25), 0.5);
assert.equal(b.release(12.25, "touch"), true);
assert.equal(b.active(12.25), false);
assert.equal(b.advance(12.25, 12.5), 0.25);
assert.equal(b.total, 0.25);
assert.equal(b.trigger(12.25 + RECHARGE - 0.01, "touch"), false);
assert.equal(b.trigger(12.25 + RECHARGE, "key:b"), true);
assert.equal(b.release(18, "touch"), false);
assert.equal(b.release(18, "key:b"), true);
assert.equal(b.active(18), false);
const fingers = (...p) =>
  new Map(p.map(([side, finger], i) => [i, { side, finger }]));
assert.equal(hasChord(fingers([-1, true], [-1, true])), false);
assert.equal(hasChord(fingers([-1, true], [1, false])), false);
assert.equal(hasChord(fingers([-1, true], [1, true])), true);
assert.equal(sweptHit(-2, 4, 0.4, -0.39, 0.8, 0.1), true);
assert.equal(sweptHit(-2, 4, 0.4, -0.7, 0.2, 0.1), false);
assert.equal(sweptHit(-2, 4, 0.4, Math.PI * 2 - 0.1, 0.2, 0.1), true);
assert.equal(sweptHit(-2, 1, 0.4, 0, 0, 0.1), false);
assert(levels.get("starter").start >= 12.4);
assert(levels.get("cruise").start > levels.get("starter").start);
console.log(
  "2× motion timing, cooldown, chord rules, collision sweep and early-level pace passed.",
);
