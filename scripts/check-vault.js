"use strict";

const assert = require("node:assert/strict");
const V = require("../vault.js");
const O = require("../obstacles.js");
const levels = require("../levels.js");

const gates = [
  { z: -10, gap: 0, parts: [] },
  { z: -32, gap: 0.5, parts: [{ c: 3, w: 0.4 }] },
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
let attempts = 0;
let duringRun = V.collection();
const qualify = (random) => {
  attempts++;
  return duringRun.qualifyForGold(random);
};
run.tick(59.99, qualify);
assert.equal(attempts, 0);
assert.equal(due(59), undefined);
run.tick(60, qualify);
assert.equal(attempts, 1);
assert.equal(due(60), "gold");
run.tick(61, qualify);
assert.equal(attempts, 1);

run.resolve(62, false);
assert.equal(due(120), undefined);
run.reset(true);
assert.equal(due(0), "comet");

for (const [roll, key] of [
  [0.1, "magnet"],
  [0.5, "warp"],
  [0.8, "phantom"],
  [0.99, "shock"],
]) {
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
    // On a slow frame during Boost the gate can already be at the ship.
    trial.power = "shock";
    trial.charges = 1;
    assert(trial.breakGate({ z: 1.4 }));
  } else {
    trial.tick(4 + V.items[key].duration);
  }
  assert.equal(trial.power, null);
}

let stored = "invalid";
const storage = {
  getItem: () => stored,
  setItem: (key, value) => {
    stored = value;
  },
};
const vault = V.collection(storage);
vault.equip("gold");
assert(!vault.equipped.trail);
for (const key of ["white", "gold", "comet"]) {
  assert(vault.discover(key));
  assert(!vault.discover(key));
  vault.equip(key);
}
assert.deepEqual(V.collection(storage).equipped, {
  hull: "white",
  trail: "comet",
});
vault.equip("comet");
assert(!V.collection(storage).equipped.trail);
assert(V.collection().discover("white"));

// The drive slot is independent of cosmetic pickups. Existing discoveries count.
const rewards = V.collection(storage);
assert.equal(rewards.found.size, 3);
assert(rewards.equipDrive("reactor"));
assert(!rewards.equipDrive("solar"));
assert(!rewards.equipDrive("constructor"));
assert.equal(V.collection(storage).equipped.drive, "reactor");
assert.equal(V.collection(storage).equipped.hull, "white");
assert.equal(V.collection({ getItem: () => '{"found":[],"drive":"void"}' }).equipped.drive, undefined);
const fresh = V.collection();
const unlocks = [1, 2, 3, 4, 4, 5, 5, 5, 6];
for (const [count, unlocked] of unlocks.entries()) {
  if (count) fresh.discover(Object.keys(V.items)[count - 1]);
  assert.equal(Object.keys(V.drives).filter(fresh.unlocked).length, unlocked);
}
assert(fresh.equipDrive("void"));
assert(fresh.equipDrive("plasma"));
assert.equal(fresh.found.size, 8);

// An ordinary clear still counts even when Phantom is active. Only a
// collision that was phased (or a destroyed gate) blocks credit.
assert(V.canScoreGate({}));
assert(V.canScoreGate({ hit: true }));
assert(!V.canScoreGate({ phased: true }));
assert(!V.canScoreGate({ broken: true }));
assert(!V.canScoreGate({ counted: true }));

// Nineteen failed rolls across reloads; the twentieth run queues gold
// even if a portal is already due or the next safe opening is delayed.
let rareSaved;
const rareStorage = {
  getItem: () => rareSaved,
  setItem: (_, v) => {
    rareSaved = v;
  },
};
for (let n = 1; n < 20; n++) {
  const reopened = V.collection(rareStorage);
  assert(!reopened.qualifyForGold(() => 0.9), "run " + n);
  assert.equal(JSON.parse(rareSaved).goldenRuns, n);
}
const guaranteed = new V.Run(() => 0.9);
guaranteed.pending = "portal";
guaranteed.tick(60, V.collection(rareStorage).qualifyForGold);
guaranteed.tick(61, V.collection(rareStorage).qualifyForGold);
assert.equal(JSON.parse(rareSaved).goldenRuns, 20);
assert(guaranteed.goldQueued);
guaranteed.plan(61, [], 15, O);
assert(!guaranteed.offer);
guaranteed.plan(62, gates, 15, O);
assert.equal(guaranteed.offer.key, "portal");
guaranteed.resolve(63, false);
guaranteed.plan(64, gates, 15, O);
assert.equal(guaranteed.offer.key, "gold");
guaranteed.resolve(65, false);
guaranteed.plan(80, [], 15, O);
assert(!guaranteed.offer);
const retry = V.collection(rareStorage);
assert(retry.qualifyForGold(() => 0.9)); // Missing it doesn't reset the guarantee.
assert(retry.discover("gold"));
assert(!V.collection(rareStorage).qualifyForGold(() => 0)); // Never repeats after discovery.

assert(!V.placement([gates[0], { ...gates[1], heart: 0 }], 15, O));
assert(!V.placement([{ ...gates[0], spin: 1 }, gates[1]], 15, O));
assert(
  !V.placement([gates[0], { ...gates[1], parts: [{ c: 0.5, w: 1 }] }], 15, O),
);

let seed = 17,
  tested = 0;
const random = () =>
  (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
for (const level of Object.values(levels.profiles)) {
  const generator = O.createGenerator(random);
  let last,
    count = 0;
  for (let i = 0; i < 160; i++) {
    const speed = levels.speed(level, i);
    const spacing = levels.interval(level, i);
    const gate = generator.next(i * level.pattern, spacing, level);
    if (last) {
      const gap = speed * (spacing + gate.extraSecs);
      const slot = V.placement(
        [
          { ...last, z: -speed },
          { ...gate, z: -speed - gap },
        ],
        speed,
        O,
      );
      if (slot) {
        assert(!last.spin && !gate.spin);
        assert(
          Math.abs(O.wrap(slot.angle - last.gap)) <
            ((gap - 1.4) / speed) * O.TURN,
        );
        for (const p of gate.parts)
          assert(
            Math.abs(O.wrap(slot.angle - p.c)) > p.w + O.HIT + V.tolerance,
          );
        count++;
      }
    }
    last = gate;
  }
  assert(count > 15, level.label + " needs more eligible openings");
  tested += count;
}
console.log(
  "Vault saves, powers, rare encounters and " +
    tested +
    " safe placements passed.",
);

const clock = new V.Run();
clock.advanceUnlockTime(0, 57);
clock.power = "phantom";
clock.end = 61;
clock.advanceUnlockTime(57, 60);
assert.equal(clock.unlockTime, 57);
clock.advanceUnlockTime(60, 62);
assert.equal(clock.unlockTime, 58); // Part of this frame was no longer assisted.
clock.power = "shock";
clock.advanceUnlockTime(62, 70);
assert.equal(clock.unlockTime, 58);
clock.power = "warp";
clock.end = 75;
clock.advanceUnlockTime(70, 75);
assert.equal(clock.unlockTime, 58);
assert(
  !levels.unlocked("rush", { cruise: 10 }, { velocity: clock.unlockTime }),
);
clock.power = "magnet";
clock.advanceUnlockTime(75, 77);
assert.equal(clock.unlockTime, 60);
assert(levels.unlocked("rush", { cruise: 10 }, { velocity: clock.unlockTime }));
for (const [key, delay] of Object.entries({
  starter: 2,
  cruise: 2,
  velocity: 2,
  rush: 10,
  overdrive: 14,
  redline: 18,
})) {
  const trial = new V.Run(() => 0);
  trial.reset(false, levels.get(key).firstPower);
  trial.nextRabbit = Infinity;
  trial.plan(delay - 0.21, gates, 15, O);
  assert(!trial.offer, key);
  trial.plan(delay, gates, 15, O);
  assert.equal(trial.offer?.key, "magnet", key);
  assert.equal(trial.unlockTime, 0);
}
