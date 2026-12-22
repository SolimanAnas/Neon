const assert = require("node:assert/strict");
const { Combo, CLOSE, WINDOW, MAX_BONUS } = require("../combo.js");
const { clearance, sweptHit } = require("../boost.js");
const O = require("../obstacles.js");

const c = new Combo();
assert.equal(c.pass(1, CLOSE), 0);
assert.equal(c.pass(1, Infinity), 0);
assert.equal(c.pass(1, undefined), 0);
assert.equal(c.pass(1, -0.01), 0);
assert.equal(c.pass(1, 0.05), 1);
assert.equal(c.pass(1 + WINDOW, 0.05), 2);
// A wide pass does not break the chain. Running out of time does.
assert.equal(c.pass(2 + WINDOW, 0.5), 0);
assert.equal(c.pass(3 + WINDOW, 0), 3);
assert.equal(c.pass(4 + 2 * WINDOW, 0), 1);
for (let i = 0; i < 9; i++) c.pass(20, 0);
assert.equal(c.pass(20, 0), MAX_BONUS);
c.crash();
assert.equal(c.pass(20.1, 0), 1);
assert(c.longest > MAX_BONUS && c.total > c.longest);
c.reset();
assert.deepEqual([c.count, c.total, c.longest, c.until], [0, 0, 0, 0]);

// Clearance is measured from the edge that causes a crash, across the seam.
assert.equal(clearance(-5, 1, 0.4, 0, 0, 0.1), Infinity);
assert(Math.abs(clearance(-0.1, 0.2, 0.4, 0.3, 0, 0.1) - 0.2) < 1e-9);
assert(
  Math.abs(clearance(-0.1, 0.2, 0.4, Math.PI * 2 - 0.3, 0, 0.1) - 0.2) < 1e-9,
);
for (let i = 0; i < 2000; i++) {
  const a = [-2 + i / 500, 0.7, 0.4, Math.sin(i) * 4, Math.cos(i * 3), 0.3];
  assert.equal(sweptHit(...a), clearance(...a) < 0);
}
// The narrowest opening still has a line down the middle that is not "close".
assert(O.MIN_OPEN / 2 > CLOSE * 2);
console.log("Near-miss distance, chains, bonus cap and resets passed.");
