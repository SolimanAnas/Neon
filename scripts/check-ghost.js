const assert = require("node:assert/strict");
const G = require("../ghost.js");
const C = require("../challenge.js");

// Fly a hard, twisting line at different frame rates and play it back.
const flight = (d) => 2 * Math.sin(d / 9) + d / 60;
for (const step of [0.2, 0.9, 7]) {
  const recorder = new G.Recorder();
  for (let d = step; d <= 400; d += step) recorder.add(d, flight(d));
  const ghost = G.play(recorder.line);
  assert(G.valid(recorder.line));
  assert(Math.abs(ghost.end - 400) <= G.STEP + step);
  if (step < 1)
    for (let d = 0; d < ghost.end; d += 0.7)
      assert(Math.abs(ghost.at(d) - flight(d)) < 0.08, step + " " + d);
  assert.equal(ghost.at(ghost.end + 0.1), null);
}
// A jump too big for one sample is caught up, not lost.
const jump = new G.Recorder();
jump.add(8, 0);
jump.add(8.01, 3);
jump.add(40, 3);
assert(Math.abs(G.play(jump.line).at(39) - 3) < G.UNIT);
// Long runs stop at the limit.
const long = new G.Recorder();
long.add(1e5, 1);
assert.equal(long.line.length, G.LIMIT);
long.reset();
assert.equal(long.line, "");
for (const bad of ["", "a b", "a_b", "a.b", null, "A".repeat(G.LIMIT + 1)])
  assert(!G.valid(bad));

// Links: with a ghost, without one, and from before ghosts existed.
const day = C.FIRST_DAY;
const run = { seed: 9, level: "rush", time: 4723, name: "Sam" };
const line = jump.line;
assert.equal(C.decode(C.encode({ ...run, ghost: line }), day).ghost, line);
assert.equal(C.decode(C.encode({ day, time: 9, ghost: line }), day).ghost, line);
assert.equal(C.decode(C.encode(run), day).ghost, undefined);
assert.equal(C.encode({ ...run, ghost: "no.good" }), C.encode(run));
assert.equal(C.decode("#c=1.32n9c.6y.U2Ft.q89n", day).from, "Sam");
const longest = C.publicLink({ ...run, ghost: "A".repeat(G.LIMIT) });
assert(longest.length < 450, "links stay short enough to send");
console.log("Ghost recording, playback and links passed.");
