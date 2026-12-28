// Same seed, same course: whatever the frame rate, Boost or Time Warp.
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const C = require("../challenge.js");
const course = require("../course.js");
const levels = require("../levels.js");
const O = require("../obstacles.js");
const V = require("../vault.js");

// ---------- courses ----------
const plan = (level, seed, count, rules = 2) => {
  const c = course.create(levels.get(level), seed, rules);
  return Array.from({ length: count }, () => c.next());
};
const digest = crypto.createHash("sha256");
let powers = 0;
for (const level of levels.order) {
  for (let seed = 1; seed <= 25; seed++) {
    const gates = plan(level, seed * 7919, 120);
    assert.deepEqual(gates, plan(level, seed * 7919, 120));
    digest.update(
      JSON.stringify(gates, (_, v) =>
        typeof v === "number" ? Number(v.toFixed(6)) : v,
      ),
    );
    // The tightest levels cannot always fit the fifth heart.
    const hearts = gates.filter((g) => g.heart !== null).length;
    assert(hearts <= 5 && hearts >= (level === "redline" ? 1 : 3));
    let last = -Infinity;
    gates.forEach((gate, i) => {
      if (i) assert(gate.distance > gates[i - 1].distance);
      if (!gate.power) return;
      powers++;
      assert(V.powerKeys.includes(gate.power.key));
      assert(gate.at - last >= 20 || last === -Infinity);
      last = gate.at;
      assert(gate.heart === null && !gate.spin);
      for (const p of gate.parts)
        assert(
          Math.abs(O.wrap(gate.power.angle - p.c)) >=
            p.w + O.HIT + V.tolerance,
        );
    });
  }
}
assert(powers > 300, "power-ups are offered");
assert.notDeepEqual(plan("rush", 1, 5), plan("rush", 2, 5));

// v1/v2 links must keep their exact historical pickup and gate layout.
assert.deepEqual(
  [C.OLDEST, digest.digest("hex").slice(0, 16)],
  [1, "85aed7efea3c6147"],
);

// Fly the game's spawn loop at different speeds. Each gate must reach the
// ship at the same rotation and leave the same distance to the next one.
function fly(dt, boost, warp) {
  const profile = levels.get("rush");
  const c = course.create(profile, 42);
  const gates = [];
  const passed = [];
  let last = null,
    t = 0;
  while (passed.length < 60) {
    while (!last || last.z > course.SPAWN_Z) {
      const gate = c.next();
      const origin = last ? last.z + last.distance : 0;
      last = { ...gate, z: origin - gate.distance };
      last.turn = course.rotation(gate, last.z);
      gates.push(last);
    }
    t += dt;
    const dz = levels.speed(profile, t) * dt * boost * warp;
    for (const g of gates) {
      const before = g.z;
      g.z += dz;
      g.turn += (g.spin * dz) / g.pace;
      if (before < 0 && g.z >= 0)
        passed.push([g.distance, g.turn - (g.spin * g.z) / g.pace, g.heart]);
    }
  }
  return passed.slice(0, 60);
}
const steady = fly(1 / 60, 1, 1);
for (const other of [fly(1 / 144, 1, 1), fly(1 / 23, 2, 1), fly(1 / 60, 1, 0.6)])
  other.forEach((gate, i) =>
    gate.forEach((value, k) => {
      if (value === null) assert.equal(steady[i][k], null);
      else assert(Math.abs(value - steady[i][k]) < 1e-6);
    }),
  );

// ---------- links ----------
const day = C.FIRST_DAY + 9;
const run = { seed: 4294967295, level: "redline", time: 4723, name: "Sam" };
const link = C.encode(run);
assert.match(link, /^#c=[\w.-]+$/);
assert.equal(C.publicLink(run), "https://solimananas.github.io/Neon/" + link);
assert.deepEqual(C.decode(new URL(C.publicLink(run)).hash, day), C.decode(link, day));
assert.deepEqual(C.decode(link, day), {
  day: null,
  number: null,
  seed: run.seed,
  level: "redline",
  time: 4723,
  from: "Sam",
  rules: 6,
});
for (const name of ["سليمان", "Zoë 7", ""])
  assert.equal(C.decode(C.encode({ ...run, name }), day).from, name);
assert.equal(C.cleanName("  <b>Sam</b>\n & co. "), "bSamb co");
assert.equal([...C.cleanName("x".repeat(99))].length, C.NAME_LENGTH);

for (const rules of [1,2]) {
  const old = C.encode({ ...run, rules });
  assert.equal(C.decode(old, day).rules, 2);
  assert.deepEqual(plan("redline", 42, 120, rules), plan("redline", 42, 120, 2));
}
// A v3 link keeps its own power-ups, which differ from today's.
assert.match(C.encode({ ...run, rules: 3 }), /^#c=3\./);
assert.equal(C.decode(C.encode({ ...run, rules: 3 }), day).rules, 3);
assert.equal(course.create(levels.get("redline"), 42, 3).rules, 3);
assert.notDeepEqual(plan("redline", 42, 120, 3), plan("redline", 42, 120, 4));
// A v4 link stays v4, where Boost lanes are only shown. v5 is the same course.
assert.equal(C.decode(C.encode({ ...run, rules: 4 }), day).rules, 4);
assert.equal(course.create(levels.get("redline"), 42, 4).rules, 4);
assert.equal(course.create(levels.get("redline"), 42, 5).rules, course.LANES);
assert.deepEqual(plan("redline", 42, 120, 5), plan("redline", 42, 120, 4));
assert.equal(C.decode(C.encode({ ...run, rules: 5 }), day).rules, 5);
assert.equal(C.decode(C.encode({ ...run, rules: 6 }), day).rules, 6);
assert.deepEqual(plan("redline", 42, 120, 6), plan("redline", 42, 120, 5));
assert.equal(course.RULES, C.VERSION);
const oldDay = C.BALANCED_DAY - 1;
assert.equal(C.daily(oldDay).rules, 2);
assert.equal(C.daily(C.BALANCED_DAY).rules, 3);
assert.equal(C.VARIED_DAY, Date.UTC(2026, 11, 30) / 86400000);
assert.equal(C.daily(C.VARIED_DAY - 1).rules, 3);
assert.equal(C.daily(C.VARIED_DAY).rules, 4);
assert.equal(C.decode(C.encode({ day: C.VARIED_DAY, time: 100 }), C.VARIED_DAY).rules, 4);
assert.equal(C.decode(C.encode({ day: C.VARIED_DAY, time: 100, rules: 3 }), C.VARIED_DAY).rules, 3);
assert.equal(C.decode(C.encode({ day: C.BALANCED_DAY, time: 100, rules: 2 }), C.BALANCED_DAY).rules, 2);
assert.equal(C.decode(C.encode({ day: C.BALANCED_DAY, time: 100 }), C.BALANCED_DAY).rules, 3);
const daily = C.decode(C.encode({ day, time: 100, name: "A" }), day);
assert.deepEqual(daily, { ...C.daily(day), time: 100, from: "A" });
assert.equal(daily.number, 10);
assert.equal(C.decode(C.encode({ day: day + 2, time: 100 }), day).error, "broken");
assert(!C.decode(C.encode({ day: day + 1, time: 100 }), day).error);

assert.equal(C.decode("", day), null);
assert.equal(C.decode("#delete", day), null);
for (let cut = 4; cut < link.length; cut++)
  assert.equal(C.decode(link.slice(0, cut), day).error, "broken");
assert.equal(C.decode("#c=" + (C.VERSION + 1) + ".anything", day).error, "newer");
assert.equal(C.decode(C.encode({ ...run, time: 0 }), day).error, "broken");

// ---------- daily ----------
assert.equal(C.FIRST_DAY, Date.UTC(2026, 11, 22) / 86400000);
const monday = Date.UTC(2026, 11, 28) / 86400000;
assert.deepEqual(
  C.WEEK.map((_, i) => C.daily(monday + i).level),
  C.WEEK,
);
assert.equal(
  new Set(Array.from({ length: 1000 }, (_, i) => C.daily(day + i).seed)).size,
  1000,
);
const store = {
  data: {},
  getItem: (k) => store.data[k] ?? null,
  setItem: (k, v) => (store.data[k] = v),
};
const record = C.record(store);
record.start(day);
assert(record.finish(day, 900));
record.start(day);
assert(!record.finish(day, 800));
assert.deepEqual(C.record(store).get(day), { best: 900, tries: 2 });
assert.deepEqual(record.get(day + 1), { best: 0, tries: 0 });
C.record(null).start(day);
// An old build's result for the new daily layout must not be compared.
store.data["neonrail-daily-v1"] = JSON.stringify({day:C.BALANCED_DAY,best:900,tries:2});
const migrated = C.record(store);
assert.deepEqual(migrated.get(C.BALANCED_DAY), {best:0,tries:0});
migrated.start(C.BALANCED_DAY);
assert(migrated.finish(C.BALANCED_DAY, 600));
assert.deepEqual(C.record(store).get(C.BALANCED_DAY), {best:600,tries:1});

// ---------- text ----------
assert.equal(C.hundredths(47.239), 4723);
assert.equal(C.squares(4723), "🟦🟦🟪🟪🟥💥");
assert.equal(C.squares(40), "🟦💥");
assert.equal(C.verdict(5043, 4723, "Sam"), "You beat Sam by 3.20s!");
assert.equal(C.verdict(4643, 4723, ""), "0.80s behind your friend");
assert(C.message(run, "LINK").endsWith("LINK"));
assert(C.message({ day, time: 100 }, "LINK").startsWith("NEON RAIL DAILY #10"));
assert(C.message({ day, time: 100, streak: 5 }, "LINK").includes("\n🔥 5-day streak\n"));
assert(!C.message({ day, time: 100, streak: 1 }, "LINK").includes("🔥"));

const worker = fs.readFileSync(path.join(__dirname, "../sw.js"), "utf8");
for (const file of ["course.js", "challenge.js", "share.js"])
  assert(worker.includes('"' + file + '"'), file + " works offline");
console.log("Seeded courses, challenge links, Daily Rail and share text passed.");

// The version 3 and 4 pickup balance is part of the same release gate.
require("./check-pickups.js");
