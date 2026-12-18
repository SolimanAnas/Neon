const assert = require("node:assert/strict");
const O = require("../obstacles.js");
const L = require("../lives.js");

assert.equal(L.EASY_DISTANCES.length + L.HARD_MILESTONES.length, L.MAX_HEARTS);
assert.equal(L.MAX_HEARTS, 5);
assert(L.EASY_DISTANCES.every((position) => position > -40));
assert(!L.crossed(-5, -4, 0, 0, true));
assert(L.crossed(-1, 1, 0, 0.2, true));
assert(!L.crossed(-1, 1, 0, 0.2, false));
assert(L.crossed(-1, 1, 0.7, 0.7, false));

function randomFor(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}
let checked = 0;
for (let seed = 0; seed < 45; seed++) {
  const gen = O.createGenerator(randomFor(seed));
  gen.reset(0);
  let hard = 0;
  for (let i = 1; i <= 30 && hard < L.HARD_MILESTONES.length; i++) {
    const layout = gen.next(i * 1.5, 1.15);
    if (i < L.HARD_MILESTONES[hard]) continue;
    const angle = L.hardAngle(layout, O, hard % 2 ? -1 : 1);
    if (angle === null) continue;
    assert.equal(layout.spin, 0);
    for (const part of layout.parts) {
      assert(
        Math.abs(O.wrap(angle - part.c)) >= part.w + O.HIT + L.SAFE_MARGIN,
      );
    }
    hard++;
    checked++;
  }
  assert.equal(hard, 3);
}
console.log(
  "Five-heart cap, swept collection, and " +
    checked +
    " safe hard placements passed.",
);
