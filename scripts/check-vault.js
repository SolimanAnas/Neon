"use strict";

const assert = require("node:assert/strict");
const V = require("../vault.js");
const O = require("../obstacles.js");
const levels = require("../levels.js");

const gates = [
  { z: -10, gap: 0, parts: [] },
  { z: -32, gap: .5, parts: [{ c: 3, w: .4 }] },
];
const run = new V.Run(() => 0);
function due(t) {
  run.plan(t, gates, 15, O);
  return run.offer?.key;
}
assert.equal(due(0), undefined);
assert.equal(due(2), "magnet");
run.resolve(4, true);
run.tick(11.99);
assert.equal(run.power, "magnet");
run.tick(12);
assert.equal(run.power, null);
assert.equal(due(12), "white");
run.resolve(14, true);
assert.equal(due(15), "portal");
run.resolve(16, true);
assert.equal(run.bonus, 15);
assert.equal(due(24), undefined);
run.reset();
assert.equal(run.bonus, 0);

run.nextPower = run.nextRabbit = Infinity;
assert.equal(due(59), undefined);
assert.equal(due(60), "gold");
run.resolve(62, false);
assert.equal(due(120), undefined);
run.reset(true);
assert.equal(due(0), "comet");

for (const [roll, key] of [[.1,"magnet"], [.5,"warp"], [.8,"phantom"], [.99,"shock"]]) {
  const trial = new V.Run(() => roll);
  trial.plan(2, gates, 15, O);
  assert.equal(trial.resolve(4, true), key);
  assert(trial.nextPower >= 24 && trial.nextPower <= 36);
  if (key === "shock") {
    const gate = { z: -4 };
    assert(trial.breakGate(gate));
    assert(!trial.breakGate(gate));
    assert(trial.breakGate({ z: -4 }));
    assert(trial.breakGate({ z: -4 }));
    assert(!trial.breakGate({ z: -4 }));
  } else {
    trial.tick(4 + V.items[key].duration);
  }
  assert.equal(trial.power, null);
}

let stored = "invalid";
const storage = {
  getItem: () => stored,
  setItem: (key, value) => { stored = value; },
};
const vault = V.collection(storage);
vault.equip("gold");
assert(!vault.equipped.trail);
for (const key of ["white", "gold", "comet"]) {
  assert(vault.discover(key));
  assert(!vault.discover(key));
  vault.equip(key);
}
assert.deepEqual(V.collection(storage).equipped, { hull: "white", trail: "comet" });
vault.equip("comet");
assert(!V.collection(storage).equipped.trail);
assert(V.collection().discover("white"));

assert(!V.placement([gates[0], { ...gates[1], heart: 0 }], 15, O));
assert(!V.placement([{ ...gates[0], spin: 1 }, gates[1]], 15, O));
assert(!V.placement([gates[0], { ...gates[1], parts: [{ c: .5, w: 1 }] }], 15, O));

let seed = 17, tested = 0;
const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2**32);
for (const level of Object.values(levels.profiles)) {
  const generator = O.createGenerator(random);
  let last, count = 0;
  for (let i = 0; i < 160; i++) {
    const speed = levels.speed(level, i);
    const spacing = levels.interval(level, i);
    const gate = generator.next(i * level.pattern, spacing, level);
    if (last) {
      const gap = speed * (spacing + gate.extraSecs);
      const slot = V.placement([{ ...last, z: -speed }, { ...gate, z: -speed - gap }], speed, O);
      if (slot) {
        assert(!last.spin && !gate.spin);
        assert(Math.abs(O.wrap(slot.angle - last.gap)) < (gap - 1.4) / speed * O.TURN);
        for (const p of gate.parts)
          assert(Math.abs(O.wrap(slot.angle - p.c)) > p.w + O.HIT + V.tolerance);
        count++;
      }
    }
    last = gate;
  }
  assert(count > 15, level.label + " needs more eligible openings");
  tested += count;
}
console.log("Vault saves, powers, rare encounters and " + tested + " safe placements passed.");
