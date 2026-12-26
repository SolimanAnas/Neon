// Crash effects must be repeatable, stay out of the rail and end.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const W = require("../wreck.js");
const P = require("../pilot.js");
const info = {
  seed: 12345, strength: 1, direction: -1, from: [0, 1.1, 0],
  colors: [0x112233, 0x445566, 0x778899, 0xaabbcc],
};
function play(kind, seconds, few, seed = info.seed) {
  const s = W.scene(kind, { ...info, seed }, few);
  const centre = W.holeAt(info.from);
  for (let step = 0; step < seconds / W.STEP; step++)
    for (const body of [...s.chunks, ...s.sparks]) {
      const age = step * W.STEP;
      if (!body.on || age < body.born) continue;
      W.advance(body, kind, age, W.STEP, centre);
      assert(body.p.every(Number.isFinite), kind);
      if (kind !== "hole")
        assert(Math.hypot(body.p[0], body.p[1]) > 0.999, kind + " sinks into the rail");
      assert(Math.hypot(...body.p) < 60, kind + " flies away");
    }
  return s;
}
for (const kind of [null, ...Object.keys(P.wrecks)]) {
  for (const few of [false, true]) {
    const s = play(kind, W.LASTS, few);
    assert(s.chunks.length > 9 && s.chunks.length <= 260, kind + " " + s.chunks.length);
    assert(s.sparks.length <= 260, kind + " " + s.sparks.length);
    for (const c of s.chunks) assert(Number.isInteger(c.color), kind + " colour");
    if (few) assert(s.chunks.length < W.scene(kind, info, false).chunks.length);
  }
  assert.deepEqual(play(kind, 1, false), play(kind, 1, false), kind + " differs in the replay");
  assert.notDeepEqual(play(kind, 1, false), play(kind, 1, false, 99));
}
// The hole takes every piece and closes again.
assert(play("hole", 1.25).chunks.every((c) => !c.on));
assert(play("hole", 0.5).chunks.some((c) => c.on));
assert.equal(W.holeSize(0), 0);
assert.equal(W.holeSize(0.8), 1);
assert.equal(W.holeSize(1.4), 0);
// Every firework is over before the clip's end card.
const { plan } = require("../replay.js");
const shown = plan(6).cardAt - plan(6).crashAt;
assert(W.BURSTS.at(-1) < shown - 0.4 && 1.4 < shown);
const read = (file) => fs.readFileSync(path.join(__dirname, "..", file), "utf8");
assert(read("sw.js").includes('"wreck.js"') && read("index.html").includes('src="wreck.js"'));
console.log("Crash effects: 4 kinds, repeatable, clear of the rail, bounded and finished in time.");
