// Boost lanes must be safe to hold through, rare enough to rest between, and
// must not pay for tapping.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const lanes = require("../lanes.js");
const course = require("../course.js");
const levels = require("../levels.js");
const O = require("../obstacles.js");
const near = (list, a) =>
  list.reduce((best, x) => (Math.abs(O.wrap(x - a)) < Math.abs(O.wrap(best - a)) ? x : best));

// Both sides are held to Boost on a touch screen, so this pilot cannot steer
// while boosting. It lines up `react` seconds after the first gate, a little
// off the line, and lets go of Boost `react` seconds after the lane has ended.
function fly(lane, gates, profile, react, slip, from) {
  const first = gates.findIndex((g) => g.distance >= lane.start) - 1;
  const dt = 1 / 240;
  let angle = 0;
  for (let i = 0; i <= first; i++)
    angle = gates[i].heart ?? gates[i].power?.angle ?? gates[i].gap ?? angle;
  angle = from ?? angle;
  let at = gates[first].distance, omega = 0, wait = react, aim = null, braking = false;
  for (let i = first + 1; gates[i].number <= lane.gate; ) {
    const gate = gates[i];
    wait -= dt;
    if (!braking && at >= lane.end) {
      braking = true;
      wait = react;
    }
    if (wait <= 0)
      aim = braking ? near(course.openAngles(gate, 0.12), angle) : O.wrap(lane.angle + slip);
    const lined = Math.abs(O.wrap(lane.angle + slip - angle)) < 0.09;
    const boost = at >= lane.start && lined && (!braking || wait > 0);
    const step = dt * (boost ? 2 : 1);
    const off = aim === null || boost ? 0 : O.wrap(aim - angle);
    omega += ((Math.abs(off) < 0.05 ? 0 : Math.sign(off) * O.TURN) - omega) * Math.min(1, step * 12);
    angle += omega * step;
    at += levels.speed(profile, gate.at) * step;
    if (at < gate.distance) continue;
    const turn = course.rotation(gate, 0);
    if (gate.parts.some((p) => Math.abs(O.wrap(angle - p.c - turn)) < p.w + O.HIT))
      return gate.number === lane.gate ? "after" : "inside";
    i++;
  }
  return null;
}

// v5 lanes pay and belong to the course. From v6 on they are guidance, found
// for a pilot who takes the nearest opening, and only where the way is wide.
const counts = { 5: {}, 6: {} };
let tested = 0, late = 0, edgeCases = 0;
for (const rules of [5, 6]) for (const level of levels.order) {
  const least = rules === 5 ? lanes.ROOM : lanes.GUIDE.room;
  const slips = rules === 5
    ? [[0.1, 0], [0.15, 0.05], [0.15, -0.05], [0.15, lanes.CUE], [0.15, -lanes.CUE], [0.2, 0.05]]
    : [[0.1, 0], [0.15, 0.15], [0.15, -0.15], [0.2, 0.05]];
  const profile = levels.get(level);
  let count = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const plain = course.create(profile, seed * 7919, rules);
    const run = lanes.follow(course.create(profile, seed * 7919, rules));
    const again = lanes.follow(course.create(profile, seed * 7919, rules));
    assert.equal(run.rules, rules);
    const gates = [], from = new Map();
    let angle = 0, passed = 0;
    do {
      const known = run.lanes.length;
      const gate = run.next();
      const { number, length, ...rest } = gate;
      // Lanes are read from the course. They never change it.
      assert.deepEqual(rest, plain.next());
      assert.equal(number, gates.length + 1);
      assert(Math.abs(length - (gate.distance - (gates.at(-1)?.distance ?? 0))) < 1e-9);
      // It is known before any of it can be in view, so it never pops in.
      if (run.lanes.length > known) assert(rules === 5 && run.lanes.at(-1).start > gate.distance);
      gates.push(gate);
      again.next();
      if (rules === 5 || gates.length < 6) continue;
      const here = gates[passed++], count = run.lanes.length, last = run.lanes.at(-1);
      const follows = seed % 2 && last && here.distance > last.start && here.distance < last.end;
      angle = follows ? last.angle : near(course.openAngles(here), angle);
      run.guide(here, angle);
      again.guide(here, angle);
      if (run.lanes.length === count) continue;
      const lane = run.lanes.at(-1);
      assert(Math.abs(O.wrap(lane.angle - angle)) <= lanes.REACH, "in sight of the ship");
      assert(lane.start - here.distance > 0.7 * here.pace, "time to see it coming");
      from.set(lane, near(course.openAngles(gates[passed]), angle));
    } while (gates.at(-1).at < 130);
    assert.deepEqual(run.lanes, again.lanes);
    let rest = lanes.FIRST;
    for (const lane of run.lanes) {
      if (lane.until > 120) continue;
      count++;
      const inside = gates.filter((g) => g.distance > lane.start && g.distance < lane.end);
      const last = gates[lane.gate - 1];
      assert(inside.length >= 1 && inside.length <= lanes.MOST);
      assert(gates.findLast((g) => g.distance < lane.start).at >= rest - 1e-9, "a rest between lanes");
      rest = last.at + lanes.EVERY;
      for (const gate of inside) {
        assert(!gate.spin && lanes.clearance(gate, lane.angle) >= Math.max(least, lane.room));
        // The arrows are never drawn wider than the way is clear.
        const edge = lane.span - 1e-9;
        if (rules === 6) assert(lane.span + lanes.GUIDE_MARGIN <= lane.room);
        for (const a of [lane.angle - edge, lane.angle + edge])
          assert(gate.parts.every((p) => Math.abs(O.wrap(a - p.c)) >= p.w + O.HIT), "safe anywhere on the arrows");
        // The outermost prompted location, including residual angular drift,
        // must remain within the safe opening at every internal gate.
        for (const offset of [-lanes.CUE, lanes.CUE, -lanes.LINE, lanes.LINE]) {
          const a = O.wrap(lane.angle + offset);
          assert(gate.parts.every(p => Math.abs(O.wrap(a - p.c)) >= p.w + O.HIT),
            "Boost cue/hold edges must clear each gate");
        }
        assert(!lanes.ready(lane, O.wrap(lane.angle + .29), 0));
        assert(!lanes.ready(lane, lane.angle, 1.3));
        assert(lanes.ready(lane, O.wrap(lane.angle + .05), .3));
        const prize = gate.heart ?? gate.power?.angle;
        if (prize != null) assert(Math.abs(O.wrap(prize - lane.angle)) <= 0.12 + 1e-9);
      }
      assert(last.distance - lane.end >= lanes.BRAKE * last.pace - 1e-9, "room to brake");
      if (rules === 6) for (const side of [-1,1]) for (const react of [0.1, 0.15]) {
        const crash = fly(lane, gates, profile, react, side * lane.span, from.get(lane));
        assert.equal(crash, null, `${level} seed ${seed}: visible guidance edge must permit entry, boost and braking`);
        edgeCases++;
      }
      for (const [react, slip] of slips) {
        const crash = fly(lane, gates, profile, react, slip, from.get(lane));
        assert.notEqual(crash, "inside", level + " seed " + seed + ": a lane is safe on its line");
        if (react < 0.2) assert.equal(crash, null, level + " seed " + seed + ": time to brake");
        else {
          tested++;
          if (crash) late++;
        }
      }
    }
  }
  counts[rules][level] = count / 20;
}
assert(late / tested < 0.05, "a slow pilot can brake too");
for (const found of Object.values(counts)) {
  assert(found.starter > 6 && found.cruise > 5 && found.velocity > 4, "the easy levels have lanes");
  assert(found.redline < found.starter / 3, "the hard ones stay a pure dodge");
}

// ---------- pay ----------
const gate = (number) => ({ number, distance: number * 10, length: 10 });
const lane = (i) => ({ start: i * 100 + 12, end: i * 100 + 32, gate: i * 10 + 4, angle: 0 });
// Flies one lane. `holds` lists the stretches of it flown in one hold each.
function play(run, i, holds, outcomes = {}, angle = 0) {
  const now = lane(i);
  let paid = null;
  for (let at = i * 100 + 10; at < i * 100 + 40; at++) {
    const index = holds.findIndex(([from, to]) => at >= from + i * 100 && at < to + i * 100);
    run.fly(now, at, at + 1, index < 0 ? null : i * 10 + index, angle, angle);
    if ((at + 1) % 10 === 0) {
      const number = (at + 1) / 10;
      paid = run.pass(now, gate(number), outcomes[number % 10] ?? "clear") ?? paid;
    }
  }
  return paid;
}
const run = new lanes.Run();
run.reset(true);
const full = [[12, 32]];
assert.deepEqual(play(run, 1, full), { points: 3, gem: false });
assert.deepEqual(play(run, 2, full), { points: 4, gem: false });
assert.deepEqual(play(run, 3, full), { points: 5, gem: true }, "every third lane adds a gem");
assert.deepEqual(play(run, 4, full), { points: 5, gem: false }, "5 points at most");
assert.equal(run.next, 4);
assert.equal(play(run, 5, []), null, "a lane may be skipped");
assert.deepEqual(play(run, 6, [[18, 32]]), { points: 3, gem: false }, "most of a lane is enough");
assert.equal(play(run, 7, [[12, 17], [17, 22], [22, 27], [27, 32]]), null, "tapping pays nothing");
assert.equal(play(run, 8, [[12, 20]]), null, "a short hold pays nothing");
assert.deepEqual(play(run, 9, [[2, 38]]), { points: 3, gem: true }, "one long hold counts from the lane's start");
assert.equal(play(run, 10, full, { 3: "hit" }), null, "a shield hit loses the lane");
assert.deepEqual(play(run, 11, full), { points: 3, gem: false });
assert.equal(play(run, 12, full, { 4: "void" }), null, "a broken gate is not cleared");
assert.deepEqual(play(run, 13, full), { points: 4, gem: false }, "but does not end the streak");
assert.equal(play(run, 14, full, { 4: "hit" }), null);
assert.equal(play(run, 15, full, {}, .3), null, "Boost outside marked line does not pay");
assert.equal(play(run, 16, full, { 3: "void" }), null, "Phantom or Shockwave inside lane does not pay");
run.reset(true);
const interrupted = lane(1);
run.fly(interrupted, interrupted.start, interrupted.start+6, 1, 0, 0);
run.fly(interrupted, interrupted.start+6, interrupted.start+12, 1, .3, .3);
run.fly(interrupted, interrupted.start+12, interrupted.end, 1, 0, 0);
assert.equal(run.pass(interrupted, gate(interrupted.gate), "clear"),null,"off-line gaps cannot combine into a paid hold");
// Older shared courses and the Daily Rail only show their lanes.
run.reset(false);
for (let i = 1; i < 5; i++) assert.equal(play(run, i, full), null);
assert.deepEqual([run.next, run.done, run.streak], [4, 0, 0]);

// A crash ends a lane that has begun, and only that one.
run.reset(true);
play(run, 1, full);
const begun = lane(2);
run.revive(begun, begun.start - 5);
assert(!begun.over && run.next === 1 && run.streak === 0);
run.revive(begun, begun.start + 5);
assert(begun.over && run.next === 2);

// The extra point for a gate needs the hold to have started half way to it.
run.reset(true);
run.fly(null, 0, 5, 1);
assert(run.held(gate(1)) && run.held(gate(2)));
run.fly(null, 5, 8);
assert(!run.held(gate(1)));
run.fly(null, 8, 10, 2);
assert(!run.held(gate(1)) && run.held(gate(2)));
run.fly(null, 10, 12, 3);
assert(run.held(gate(2)), "a new hold in the next step starts again");

// ---------- the game ----------
const read = (file) => fs.readFileSync(path.join(__dirname, "..", file), "utf8").replace(/\r\n/g, "\n");
const page = read("index.html");
assert(page.indexOf('src="course.js"') < page.indexOf('src="lanes.js"') && read("sw.js").includes('"lanes.js"'));
assert(page.includes("laneRun.reset(course.rules === window.NeonCourse.LANES);"));
assert(page.includes("boostRun.active(crossedAt) && (course.rules < window.NeonCourse.LANES || laneRun.held(obstacle))"));
assert(page.includes("window.NeonLanes.ready(lane, theta, omega)"));
// The gem goes towards the shield. It is never one to spend.
const shieldGem = page.slice(page.indexOf("function addShieldGem()"), page.indexOf("const runTime ="));
assert(shieldGem.length > 100 && !shieldGem.includes("pilot."));
console.log(
  Object.entries(counts).map(([rules, found]) => "v" + rules + " lanes in two minutes: " +
    Object.entries(found).map(([k, n]) => k + " " + n.toFixed(1)).join(", ")).join(". ") +
    ". Safe without steering, braking room, holds, streaks, shield gems and older courses passed. " + edgeCases + " full-edge guidance attempts passed.",
);

// The optional visual guide contains only the cyan floor arrows and start
// marker. No orange braking arrow/arch is drawn, even during a full Boost.
class Geometry {
  setAttribute(name, value) { this[name] = value; }
  setIndex(index) { this.index = index; }
}
class Attribute { constructor(array) { this.array = array; } }
class Material { constructor(options) { Object.assign(this, options); } }
class Mesh { constructor(geometry, material) { Object.assign(this, { geometry, material }); } }
const guideView = lanes.createView({
  BufferGeometry: Geometry, Float32BufferAttribute: Attribute,
  ShaderMaterial: Material, Mesh, DoubleSide: 2,
}, 1.45);
assert.deepEqual([...new Set(guideView.mesh.geometry.part.array)], [0, 2]);
assert.equal(guideView.mesh.geometry.index.length / 3, 24);
assert(guideView.mesh.material.fragmentShader.includes("1. - smoothstep(size - zone, size, at.y)"));
assert(!guideView.mesh.material.fragmentShader.includes("vec3(1., .62, .12)"));
const settings = page.match(/<dialog class="sheet" id="settingsSheet"[\s\S]*?<\/dialog>/)[0];
assert(settings.indexOf('id="checkUpdate"') < settings.indexOf('id="language"'));
assert(settings.includes('hidden id="checkUpdate"'));
assert.equal((page.match(/id="checkUpdate"/g) || []).length, 1);
assert.equal((page.match(/id="updateFeedback"/g) || []).length, 1);
const bullets = [...settings.matchAll(/<li>([^<]+)<\/li>/g)].map((m) => m[1]);
const language = require("../lang.js");
assert.equal(bullets.length, 6);
assert(bullets.every((line) => language.arabic(line) !== line));
console.log("Cyan-only guide geometry, concise bilingual help, native update button position passed.");
