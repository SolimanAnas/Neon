const assert = require("node:assert/strict");
const saved = new Map();
global.localStorage = {
  getItem: key => saved.get(key) ?? null,
  setItem: (key, value) => saved.set(key, value),
};
const flow = require("../tester-flow.js");
const play = (web = true) => { flow.beginRun(); return flow.afterRun(web); };
assert.equal(play(), false, "ordinary players see no reminder");
flow.confirm("group", true);
assert.equal(flow.read().group, true);
assert.equal(play(), false, "group membership alone does not trigger reminder");
flow.confirm("opted", true);
assert.equal(play(false), false, "native players never receive reminder");
assert.equal(flow.read().runs, 0);
assert.equal(play(), false);
assert.equal(flow.afterRun(true), false, "revive and crash do not double count");
assert.equal(flow.read().runs, 1);
assert.equal(play(), false);
assert.equal(play(), true, "third distinct browser run displays the reminder");
assert.equal(play(), false, "reminder is one-time");
flow.confirm("installed", true);
assert.equal(play(), false, "installed testers see no reminders");
flow.confirm("group", false);
assert.deepEqual(flow.read(), {group:false,opted:false,installed:false,runs:0,reminded:false});
flow.confirm("opted", true);
assert.equal(flow.read().group, true);
flow.confirm("opted", false);
assert.equal(flow.read().installed, false);
saved.set("neonrail-tester-flow-v1", '{"group":false,"opted":true,"runs":33,"reminded":true}');
assert.equal(play(), false, "ignore inconsistent state");
saved.clear();
global.localStorage.setItem = () => { throw new Error("blocked"); };
flow.confirm("opted", true);
assert.equal(flow.read().opted, true, "usable in memory when storage is blocked");
// Joining goes through Google sign-in, so someone signed out still ends up on the group.
const { readFileSync } = require("node:fs");
const join = "https://accounts.google.com/ServiceLogin?passive=true&amp;continue=https%3A%2F%2Fgroups.google.com%2Fg%2Fneon-rail-test-pilots%2Fabout";
for (const page of ["testers.html", "testers-ar.html"])
  assert.ok(readFileSync(`${__dirname}/../${page}`, "utf8").includes(`href="${join}"`), `${page}: join link skips sign-in`);
console.log("Tester onboarding: confirmation, native exclusion, third-run reminder, persistence fallback passed.");
