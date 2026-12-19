const assert = require("node:assert/strict");
const O = require("../obstacles.js");
const L = require("../lives.js");
const levels = require("../levels.js");
const { sweptHit } = require("../boost.js");

assert.equal(L.MAX_HEARTS, 5);
assert.equal(L.OPENING_GEM_RATE, 0.7);
assert.equal(L.GEM_RATE, 0.35);
assert.deepEqual(L.MILESTONES, [2, 4, 7, 11, 16]);
const collect = (z, dz, angle, sweep) =>
  sweptHit(z, dz, 0.3, angle, sweep, L.HEART_TOLERANCE);
assert(collect(-2, 4, -0.26, 0.32));
assert(collect(-2, 4, Math.PI * 2 + 0.27, -0.32));
assert(!collect(-2, 4, 0.6, -0.32));
assert(!collect(-2, 1, 0, 0));

function randomFor(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

let checked = 0;
for (const profile of Object.values(levels.profiles)) {
  const plan = L.createPlanner(O);
  for (let seed = 0; seed < 40; seed++) {
    const generator = O.createGenerator(randomFor(seed));
    plan.reset();
    let offered = 0,
      lastDrop = 0,
      previous = 0,
      firstAngle;
    for (let i = 1; i <= 40; i++) {
      const t = (i - 1) * profile.spacing;
      const speed = levels.speed(profile, t);
      const spacing = levels.interval(profile, t);
      const ob = generator.next(t * profile.pattern, spacing);
      const distance = (spacing + ob.extraSecs) * speed - 0.4 - L.HEART_LEAD;
      const seconds = distance / levels.speed(profile, t + 86 / speed);
      const angle = plan.next(ob, seconds);
      if (angle !== null) {
        assert(i >= L.MILESTONES[offered]);
        assert(i - lastDrop >= 2);
        if (offered < 2) assert(Math.abs(angle) > L.HEART_TOLERANCE);
        if (!offered) firstAngle = angle;
        if (offered === 1)
          assert(Math.abs(O.wrap(angle - firstAngle)) >= 2 * L.HEART_TOLERANCE);
        assert(!ob.spin && previous !== null);
        assert(
          Math.abs(O.wrap(angle - previous)) <=
            (seconds - 0.16) * O.TURN * O.SAFETY,
        );
        for (const part of ob.parts)
          assert(
            Math.abs(O.wrap(angle - part.c)) >= part.w + O.HIT + L.SAFE_MARGIN,
          );
        lastDrop = i;
        offered++;
        checked++;
      }
      previous = ob.spin ? null : (angle ?? ob.gap);
    }
    assert.equal(offered, L.MAX_HEARTS, profile.label + " seed " + seed);
  }
}
console.log(
  checked + " reachable hearts across all six levels and 35% gem rate passed.",
);
