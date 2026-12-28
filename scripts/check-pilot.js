"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const P = require("../pilot.js");

const store = new Map([["neonrail-vault", '{"found":["gold"]}']]);
const storage = {
  getItem: (key) => store.get(key),
  setItem: (key, value) => store.set(key, value),
};
let date = new Date(2026, 2, 7, 23, 59);
const load = () => P.create(storage, () => date);
const pilot = load();
const times = (n, fn) => {
  for (let i = 0; i < n; i++) fn();
};

for (let rank = 2; rank <= 50; rank++) {
  assert.equal(P.rankAt(P.threshold(rank) - 1), rank - 1);
  assert.equal(P.rankAt(P.threshold(rank)), rank);
}
assert.equal(P.rankAt(100000), 50);
assert.equal(pilot.status().rank, 1);
assert(pilot.requirements(false, 0).viper);
times(13, () => pilot.earn("seconds"));
assert.equal(pilot.summary().xp, 26);
assert.equal(pilot.summary().gems, 4);
assert(!pilot.requirements(false, 0).viper);
pilot.crash();
assert.equal(pilot.summary().xp, 26);
times(32, () => pilot.earn("seconds"));
assert(pilot.requirements(false, 0).spectre);
times(13, () => pilot.earn("seconds"));
assert(!pilot.requirements(false, 0).spectre);
pilot.begin();
assert.equal(pilot.summary().xp, 0);
times(99, () => pilot.earn("gates", true));
times(49, () => pilot.earn("shatter"));
assert(pilot.requirements(false, 0).falcon);
assert(pilot.requirements(false, 0).titan);
pilot.earn("gates");
pilot.earn("shatter");
assert(Object.values(load().requirements(true, 3)).every((value) => !value));
assert(pilot.requirements(false, 2).phantomX);
assert(pilot.requirements(false, 2).eclipse);

// Track a full day's awards independently, including simultaneous mission
// completions and any rank-ups, then repeat the events and reload.
let expected = pilot.data.gems;
function credit(event) {
  const before = pilot.status().rank;
  if (event === "gems") expected++;
  for (const type of ["daily", "weekly"]) {
    const list = pilot.missions(type);
    const wins = list.filter(
      (g) =>
        (g.id === event || (event === "gates" && g.id === "fast")) &&
        g.value + 1 === g.target,
    );
    expected += wins.reduce((sum, g) => sum + g.gems, 0);
    if (
      type === "daily" &&
      wins.length &&
      list.filter((g) => !g.done).length === wins.length
    )
      expected += 10;
  }
  pilot.earn(event, true);
  for (let n = before + 1; n <= pilot.status().rank; n++)
    expected += P.reward(n);
  assert.equal(pilot.data.gems, expected);
}
for (const event of ["gates", "power", "seconds", "boost", "gems"])
  times(500, () => credit(event));
assert(
  load()
    .missions("daily")
    .every((m) => m.done),
);
assert(
  load()
    .missions("weekly")
    .every((m) => m.done),
);
assert.equal(load().data.gems, expected);
assert.equal(load().refresh(), false);

date = new Date(2026, 2, 8, 0, 1);
assert(pilot.refresh());
assert(pilot.missions("daily").every((m) => !m.value));
assert(pilot.missions("weekly").every((m) => m.done));
date = new Date(2026, 2, 9);
assert(pilot.refresh());
assert(pilot.missions("weekly").every((m) => !m.value));
assert.equal(pilot.data.gems, expected);

assert.equal(Object.keys(P.trails).length, 8);
assert(!pilot.buy("unknown"));
pilot.equip("solar");
assert.equal(pilot.data.trail, null);
assert(!P.create().buy("solar"));
for (const [id, [, , , price]] of Object.entries(P.trails)) {
  while (pilot.data.gems < price) pilot.earn("gems");
  const before = pilot.data.gems;
  assert(pilot.buy(id));
  assert(!pilot.buy(id));
  assert.equal(pilot.data.gems, before - price);
  pilot.equip(id);
  assert.equal(load().data.trail, id);
}
assert.equal(store.get("neonrail-vault"), '{"found":["gold"]}');

// Paints: gems buy some, ranks give the others, and neither can be skipped.
const looks = require("../paint.js").looks;
assert.deepEqual(Object.keys(P.paints).sort(), Object.keys(looks).sort());
{
  const disk = new Map();
  const open = () =>
    P.create({ getItem: (k) => disk.get(k), setItem: (k, v) => disk.set(k, v) }, () => date);
  const put = (save) => disk.set("neonrail-pilot-v1", JSON.stringify(save));
  for (const [id, [, price, rank, , days]] of Object.entries(P.paints)) {
    assert.equal([price, rank, days].filter((way) => way != null).length, 1, id + " needs one way to unlock");
    if (price !== null) {
      put({ gems: price - 1 });
      assert(!open().equipPaint(id, true));
      put({ gems: price + 3 });
      assert(!open().equipPaint(id));
      assert(open().equipPaint(id, true));
      assert.equal(open().data.gems, 3);
      assert(open().equipPaint(null) && open().equipPaint(id));
      assert.equal(open().data.gems, 3);
    } else if (days) {
      put({ xp: 99999, gems: 9999, streak: { day: 9, days: 1, best: days - 1 } });
      assert(!open().equipPaint(id, true));
      put({ streak: { day: 9, days: 1, best: days } });
      assert(open().equipPaint(id));
    } else {
      put({ xp: P.threshold(rank) - 1, gems: 9999 });
      assert(!open().equipPaint(id, true));
      put({ xp: P.threshold(rank), gems: 7 });
      assert(open().equipPaint(id));
      assert.equal(open().data.gems, 7);
    }
    assert.equal(open().data.paint, id);
  }
  // Crash effects: only gems unlock them, once, and the free one is always there.
  for (const [id, [, price]] of Object.entries(P.wrecks)) {
    put({ xp: 99999, gems: price - 1 });
    assert(!open().equipWreck(id, true));
    put({ gems: price + 2 });
    assert(!open().equipWreck(id));
    assert(open().equipWreck(id, true));
    assert(open().equipWreck(null) && open().equipWreck(id, true));
    assert.equal(open().data.gems, 2);
    assert.equal(open().data.wreck, id);
  }
  assert(!open().equipWreck("toString", true));
  put({ wreck: "hole", wrecks: ["pixels", "nope"] });
  assert.equal(open().data.wreck, null);
  assert.deepEqual(open().data.wrecks, ["pixels"]);
  put({ paint: "prism", paints: ["prism?", "gold"], badge: 4 });
  assert.equal(open().data.paint, null);
  assert.deepEqual(open().data.paints, ["gold"]);
  assert.equal(open().data.badge, null);
  open().earn("win");
  assert.equal(open().data.wins, 1);
  assert.equal(open().data.xp, 0);
  open().wear("gates");
  assert.equal(open().data.badge, "gates");
}

for (const [name, rank] of Object.values(P.worlds)) assert(name && rank > 1 && rank <= 50);
// Daily streak: one day at a time, one missed day forgiven, gifts paid once.
{
  const disk = new Map();
  let at = new Date(2026, 9, 20, 12);
  const open = () =>
    P.create({ getItem: (k) => disk.get(k), setItem: (k, v) => disk.set(k, v) }, () => at);
  const go = (days) => (at = new Date(at.getFullYear(), at.getMonth(), at.getDate() + days, 12));
  const play = () => {
    const p = open();
    p.playDaily(P.calendar(at).daily);
    return p;
  };
  const shows = (days, best, today, lastChance) =>
    assert.deepEqual(open().streak(), { days, best, today, lastChance });
  shows(0, 0, false, false);
  assert.deepEqual(play().summary().streakDay, { days: 1, best: 1, before: 0 });
  assert.equal(play().summary().streakDay, null);
  shows(1, 1, true, false);
  go(1);
  shows(1, 1, false, false);
  play();
  go(1);
  assert.equal(play().summary().gems, 15);
  assert.equal(open().data.gems, 15);
  go(2); // one day missed
  shows(3, 3, false, true);
  play();
  shows(4, 4, true, false);
  go(-1); // flying west, or a clock put back
  play();
  shows(4, 4, true, false);
  go(4); // two days missed
  shows(0, 4, false, false);
  play();
  shows(1, 4, true, false);
  // Through the end of summer time, and past day 3 again without a second gift.
  for (let i = 0; i < 6; i++) { go(1); play(); }
  shows(7, 7, true, false);
  assert.equal(open().data.gems, 15);
  assert(open().equipPaint("daybreak"));
  go(9);
  shows(0, 7, false, false);
  assert.equal(open().data.paint, "daybreak");
  go(-400); // the clock had been wrong
  play();
  shows(1, 7, true, false);
  // A run that starts before midnight and ends after it counts for its own day.
  const yesterday = P.calendar(at).daily;
  go(1);
  const late = open();
  late.playDaily(yesterday);
  shows(1, 7, false, false);
  for (const bad of ['{"streak":4}', '{"streak":{"day":"x","days":-2,"best":1e99}}']) {
    disk.set("neonrail-pilot-v1", bad);
    shows(0, 0, false, false);
  }
}
for (const [, kind, id] of P.streakGifts)
  assert(kind === "gems" || (kind === "paint" ? P.paints : require("../badges.js").catalog)[id]);

const B = require("../badges.js");
assert.equal(B.list({}).length, 7);
assert.equal(B.catalog.streak[2], P.streakGifts.find((gift) => gift[1] === "badge")[0]);
assert.equal(P.paints.daybreak[4], P.streakGifts.find((gift) => gift[1] === "paint")[0]);
assert(B.list({}).every((b) => !b.done && b.value === 0));
assert.equal(B.worn(B.list({}), "gates"), null);
const some = B.list({ redline: 45, gates: 499.9, wins: 3 });
assert.deepEqual(some.filter((b) => b.done).map((b) => b.id), ["redline", "rival"]);
assert.equal(some.find((b) => b.id === "gates").value, 499);
assert.equal(B.worn(some, "redline").id, "redline");
assert.equal(B.worn(some, "gates").id, "rival");
assert.equal(P.create().status().persistent, false);
for (const bad of [
  "broken",
  "null",
  '{"xp":-50,"owned":["bogus"],"trail":"void"}',
]) {
  store.set("neonrail-pilot-v1", bad);
  assert.equal(load().data.trail, null);
  assert.equal(load().status().rank, 1);
}
const worker = fs.readFileSync(path.join(__dirname, "../sw.js"), "utf8");
for (const file of ["pilot.js", "fleet.js", "paint.js", "badges.js", "hangar.js", "hangar.css"])
  assert(worker.includes('"' + file + '"'));
console.log(
  "50 ranks, fleet unlocks, mission payouts and resets, wallet, 8 exhausts, 9 paints, 3 crash effects, 7 badges and the Daily streak passed.",
);

async function sharedSave() {
  const records = new Map();
  const disk = {
    getItem: (id) => records.get(id) ?? null,
    setItem: (id, value) => records.set(id, value),
  };
  const now = () => new Date(2026, 11, 19, 12);
  // Two simultaneously open instances must merge each reward into the latest
  // shared snapshot. Run summaries should only count their own events.
  let queue = Promise.resolve();
  const locks = {
    request(_id, fn) {
      const next = queue.then(fn);
      queue = next.catch(() => {});
      return next;
    },
  };
  const a = P.create(disk, now, locks);
  const b = P.create(disk, now, locks);
  await Promise.all([a.earn("gems"), b.earn("gems")]);
  const recovered = P.create(disk, now);
  assert.equal(recovered.data.gems, 2);
  assert.equal(recovered.data.xp, 8);
  assert.equal(a.summary().xp, 4);
  assert.equal(b.summary().xp, 4);
  a.refresh();
  assert.equal(a.data.gems, 2);
  while (P.create(disk, now).data.gems < 12) await a.earn("gems");
  const savedBefore = P.create(disk, now).data.gems;
  assert.deepEqual(
    await Promise.all([a.equip("solar", true), b.equip("solar", true)]),
    [true, true],
  );
  const after = P.create(disk, now);
  assert.equal(after.data.gems, savedBefore - 12);
  assert.deepEqual(after.data.owned, ["solar"]);
  assert.equal(after.data.trail, "solar");

  // Same scenario without Web Locks: sequential calls still read fresh storage.
  const c = P.create(disk, now),
    d = P.create(disk, now);
  c.earn("gems");
  d.earn("gems");
  assert.equal(P.create(disk, now).data.gems, savedBefore - 10);
  console.log(
    "Two-session rewards and concurrent exhaust purchases preserve the shared save.",
  );
}
sharedSave().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

// Model the actual menu reconciliation functions with a second writer to the
// same save, including an imported backup with a lower rank.
{
  const vm = require("node:vm");
  const shell = fs.readFileSync(path.join(__dirname, "../index.html"), "utf8");
  const fragment = (start, end) => {
    const a = shell.indexOf(start), b = shell.indexOf(end, a);
    assert(a >= 0 && b > a);
    return shell.slice(a, b);
  };
  const map = new Map();
  const storage = { getItem: k => map.get(k) ?? null, setItem: (k,v) => map.set(k,v) };
  const pilot = P.create(storage);
  const buttons = ["frost", "tokyo", "vice", "mars", "atlantis", "saturn"].map(k => ({
    dataset: { k }, attributes: {}, classList: { toggle() {} },
    setAttribute(name, value) { this.attributes[name] = String(value); },
    tag: {}, querySelector() { return this.tag; },
  }));
  let applied = 0, choiceUpdates = 0;
  const feedback = {};
  const ctx = vm.createContext({
    pilot, window: { NeonPilot: P }, localStorage: storage,
    themeKey: "frost", ownWorld: "frost", swapTimer: 0,
    save: () => map.set("neonrail-theme", ctx.ownWorld), keys: buttons.map(b => b.dataset.k),
    THEMES: Object.fromEntries(buttons.map(b => [b.dataset.k, {label: P.worlds[b.dataset.k]?.[0] ?? b.dataset.k}])),
    ui() {}, clearTimeout() {}, setTimeout: () => 0, reduceMotion: {}, showChoice() { choiceUpdates++; },
    $: (id) => id === "themes" ? { children: buttons, querySelector: () => null, scrollTo() {} } : id === "fade" ? { classList: { add() {} } } : feedback,
    applyTheme: () => applied++,
    finishThemeSwap: () => applied++,
  });
  vm.runInContext(fragment("const worldOpen = (key)", "        if (!worldOpen(themeKey))"), ctx);
  vm.runInContext(fragment("function syncThemes()", "        let swapTimer"), ctx);
  vm.runInContext(fragment("function refreshWorldAccess(", "        $(\"themes\").addEventListener(\"keydown\""), ctx);
  vm.runInContext("refreshWorldAccess()", ctx);
  assert.equal(buttons[1].dataset.locked, "true");
  assert.equal(buttons[1].attributes["aria-disabled"], undefined);
  assert.equal(buttons[1].attributes["aria-label"], "Reach rank 10 to unlock Tokyo.");
  storage.setItem("neonrail-pilot-v1", JSON.stringify({ xp: P.threshold(10) }));
  vm.runInContext("refreshWorldAccess()", ctx);
  assert.equal(buttons[1].dataset.locked, "false");
  ctx.themeKey = ctx.ownWorld = "tokyo";
  storage.setItem("neonrail-pilot-v1", JSON.stringify({ xp: 0 }));
  vm.runInContext("refreshWorldAccess()", ctx);
  assert.equal(ctx.themeKey, "frost");
  assert.equal(buttons[0].attributes["aria-checked"], "true");
  assert.equal(buttons[1].dataset.locked, "true");
  assert.equal(storage.getItem("neonrail-theme"), "frost");
  assert.equal(applied, 1);
  assert.equal(P.paints.holo[2], 15);
  for (const rank of [14, 15, 24, 25, 29, 30, 34, 35]) {
    storage.setItem("neonrail-pilot-v1", JSON.stringify({ xp: P.threshold(rank), gems: 0 }));
    vm.runInContext("refreshWorldAccess()", ctx);
    assert.equal(buttons[1].dataset.locked, "false");
    assert.equal(buttons[2].dataset.locked, String(rank < 15));
    assert.equal(buttons[3].dataset.locked, String(rank < 25));
    assert.equal(buttons[4].dataset.locked, String(rank < 30));
    assert.equal(buttons[5].dataset.locked, String(rank < 35));
  }
  ctx.themeKey = ctx.ownWorld = "saturn";
  storage.setItem("neonrail-pilot-v1", JSON.stringify({ xp: P.threshold(35) - 1 }));
  vm.runInContext("refreshWorldAccess()", ctx);
  assert.equal(ctx.themeKey, "frost");
  assert.equal(buttons[5].dataset.locked, "true");
  ctx.themeKey = ctx.ownWorld = "atlantis";
  storage.setItem("neonrail-pilot-v1", JSON.stringify({ xp: P.threshold(30) - 1 }));
  vm.runInContext("refreshWorldAccess()", ctx);
  assert.equal(ctx.themeKey, "frost");
  assert.equal(buttons[4].dataset.locked, "true");
  ctx.themeKey = ctx.ownWorld = "vice";
  storage.setItem("neonrail-pilot-v1", JSON.stringify({ xp: P.threshold(15) - 1, gems: 500 }));
  vm.runInContext("refreshWorldAccess()", ctx);
  assert.equal(ctx.themeKey, "frost");
  assert.equal(buttons[2].dataset.locked, "true");
  // A locked world can be shown, but it is never saved and never used to play.
  const pick = (k) => vm.runInContext(`pickTheme("${k}")`, ctx);
  storage.setItem("neonrail-pilot-v1", JSON.stringify({ xp: P.threshold(10) }));
  pick("tokyo");
  assert.equal(storage.getItem("neonrail-theme"), "tokyo");
  pick("mars");
  assert.equal(ctx.themeKey, "mars");
  assert.equal(buttons[3].attributes["aria-checked"], "true");
  assert.equal(buttons[3].tag.textContent, "Rank 25");
  assert.equal(buttons[3].attributes["aria-disabled"], undefined);
  assert.equal(buttons[3].attributes["aria-label"], "Reach rank 25 to unlock Mars.");
  assert.equal(buttons[1].tag.textContent, "");
  assert.equal(feedback.textContent, "Reach rank 25 to unlock Mars.");
  ctx.save(); // picking a ship meanwhile saves too
  assert.equal(storage.getItem("neonrail-theme"), "tokyo");
  vm.runInContext("refreshWorldAccess()", ctx);
  assert.equal(ctx.themeKey, "mars", "coming back to the app keeps the preview");
  pick("saturn");
  assert.equal(ctx.ownWorld, "tokyo");
  vm.runInContext("refreshWorldAccess(true)", ctx); // Play
  assert.equal(ctx.themeKey, "tokyo");
  assert.equal(feedback.textContent, "");
  // The rank arrives while the world is on show: it becomes the player's.
  pick("vice");
  storage.setItem("neonrail-pilot-v1", JSON.stringify({ xp: P.threshold(15) }));
  const priorChoiceUpdates = choiceUpdates;
  vm.runInContext("refreshWorldAccess()", ctx);
  assert.equal(ctx.themeKey, "vice");
  assert.equal(ctx.ownWorld, "vice");
  assert.equal(storage.getItem("neonrail-theme"), "vice");
  assert.equal(feedback.textContent, "");
  assert.equal(buttons[2].dataset.locked, "false");
  assert.equal(buttons[2].tag.textContent, "");
  assert.equal(buttons[2].attributes["aria-label"], "Vice Coast");
  assert(choiceUpdates > priorChoiceUpdates);
  vm.runInContext("refreshWorldAccess(true)", ctx);
  assert.equal(ctx.themeKey, "vice");
  assert.equal(shell.match(/refreshWorldAccess\(true\)/g).length, 1);
  assert(/function start\(\)[\s\S]{0,700}refreshWorldAccess\(true\)/.test(shell));
  console.log("Tokyo, Vice Coast, Mars, Atlantis and Saturn Orbit: rank unlocks, backup downgrade and menu reconciliation passed.");
}

// Legacy earnings are estimated from retained paid items and wallet; new
// income is recorded separately, and purchases never reduce lifetime earnings.
{
  const key = "neonrail-pilot-v1";
  const map = new Map([[key, JSON.stringify({xp:594,gems:500,owned:["solar"],paints:["chrome","ember"],wrecks:["pixels"]})]]);
  const disk = { getItem: k=>map.get(k)??null, setItem: (k,v)=>map.set(k,v) };
  const p = P.create(disk, () => new Date(2026, 11, 27));
  assert.equal(p.data.gemsEarned, 662);
  assert.equal(p.data.earningsEstimated, true);
  const start = p.data.gemsEarned;
  let purchases = 0;
  const coin = () => purchases++;
  assert(p.equip("frost",true,coin));
  assert(p.equipPaint("gold",true,coin));
  assert(p.equipWreck("fireworks",true,coin));
  assert.equal(purchases,3);
  assert.equal(p.data.gemsEarned,start);
  assert(p.equip("frost",true,coin));
  assert(p.equipPaint("ember",true,coin)); // rank reward
  assert(p.equipWreck("fireworks",true,coin));
  assert(!p.equip("pulse",true,coin)); // insufficient gems
  assert.equal(purchases,3);
  const balance=p.data.gems;
  p.earn("gems");
  assert.equal(p.data.gemsEarned-start,p.data.gems-balance);
  const reloaded=P.create(disk,()=>new Date(2026,11,27));
  assert.equal(reloaded.data.gemsEarned,p.data.gemsEarned);
  assert.equal(reloaded.data.gems,p.data.gems);
  const fresh=P.create(null);
  fresh.earn("gems");
  assert.equal(fresh.data.gemsEarned, fresh.data.gems);
  assert.equal(fresh.data.earningsEstimated,false);
  console.log("Lifetime earnings, legacy estimate and purchase-only callback passed.");
}

assert(fs.readFileSync(path.join(__dirname, "../index.html"), "utf8").includes('let themeKey = "frost",'));
assert(fs.readFileSync(path.join(__dirname, "../index.html"), "utf8").includes('const keys = ["frost", "mid",'));
assert.deepEqual(P.worlds.saturn, ["Saturn Orbit", 35]);
assert.equal(P.threshold(35), 6494);
assert.deepEqual(P.worlds.atlantis, ["Atlantis", 30]);
assert.deepEqual(P.worlds.vice, ["Vice Coast", 15]);
assert.equal(P.threshold(15), 1274);
assert.equal(P.rankAt(1273), 14);
assert.equal(P.rankAt(1274), 15);

// Shuffle preferences are independent, persisted, free, and never select a
// locked catalog item. The selected run snapshot does not overwrite gear.
{
  const saved = new Map([["neonrail-pilot-v1", JSON.stringify({
    gems: 75, xp: 1000, owned: ["solar", "frost", "invalid"], trail: "solar",
    wrecks: ["pixels", "fireworks", "invalid"], wreck: "pixels"
  })]]);
  const disk = { getItem: key => saved.get(key) ?? null, setItem: (key, value) => saved.set(key, value) };
  const open = () => P.create(disk, () => date);
  const p = open();
  assert.equal(p.data.shuffleTrail, false);
  assert.equal(p.data.shuffleWreck, false);
  assert.deepEqual(p.runEffects(), { trail: "solar", wreck: "pixels" });
  assert(p.setShuffle("trail", true));
  assert(p.setShuffle("wreck", true));
  let previous = {};
  const trails = new Set(), wrecks = new Set();
  for (let i=0; i<100; i++) {
    const next = p.runEffects(previous, () => (i % 10)/10);
    assert([null, "solar", "frost"].includes(next.trail));
    assert([null, "pixels", "fireworks"].includes(next.wreck));
    assert.notEqual(next.trail, previous.trail);
    assert.notEqual(next.wreck, previous.wreck);
    trails.add(next.trail); wrecks.add(next.wreck);
    previous = next;
  }
  assert.equal(trails.size, 3);
  assert.equal(wrecks.size, 3);
  assert.equal(p.data.gems, 75);
  assert.equal(p.data.trail, "solar");
  assert.equal(p.data.wreck, "pixels");
  const restored = open();
  assert(restored.data.shuffleTrail && restored.data.shuffleWreck);
  assert(restored.equip("frost"));
  assert.equal(restored.data.shuffleTrail,false);
  assert.equal(restored.data.shuffleWreck,true);
  assert(!restored.equipWreck("hole",true));
  assert(restored.data.shuffleWreck);
  assert(restored.equipWreck("pixels"));
  assert(!restored.data.shuffleWreck);
  const fresh = P.create(null);
  fresh.setShuffle("trail", true);
  fresh.setShuffle("wreck", true);
  assert.deepEqual(fresh.runEffects(), {trail:null,wreck:null});
  console.log("Owned-only independent shuffle, no repetition, persistence and manual selection passed.");
}

// Exhaust projection: root is physical nozzle, all ribbon centrelines
// follow the projected rear axis even during Boost and tilted-flight.
// Exercise the same equations as the shader at portrait/landscape ratios.
{
  const THREE = require("../vendor/three.min.js");
  const shader = fs.readFileSync(path.join(__dirname,"../visuals.js"),"utf8");
  assert(shader.includes("axisTip.xy/axisTip.w-axisStart.xy/axisStart.w"));
  assert(shader.includes("min(-root.z,-axisRoot.z)-.42"));
  let samples = 0;
  const v = (x,y,z,w=1) => new THREE.Vector4(x,y,z,w);
  for (const aspect of [360/720,720/405]) {
    const cam = new THREE.PerspectiveCamera(70,aspect,.05,140);
    cam.position.set(0,1.62,2.65);
    cam.lookAt(0,1.42,-10); cam.updateMatrixWorld();
    for (const bank of [-.6,0,.6]) for (const thrust of [0,1]) for (const preview of [false,true]) {
      const ship = new THREE.Object3D();
      ship.position.set(0,preview?1.23:1.1,preview?1.45:0);
      ship.rotation.set(preview?0:.1,0,bank);ship.scale.setScalar(preview?1.55:1);ship.updateMatrixWorld();
      const mv = new THREE.Matrix4().multiplyMatrices(cam.matrixWorldInverse,ship.matrixWorld);
      const rear=v(0,0,1,0).applyMatrix4(mv);
      const project = pos => {
        const c=pos.clone().applyMatrix4(cam.projectionMatrix);
        assert(c.w > .05, "plume must stay in front of camera");
        return new THREE.Vector2(c.x/c.w,c.y/c.w);
      };
      for(const nozzle of [-1,0,1]) {
        const z=nozzle?.229:.191;
        const root=v(nozzle*.075,.027,z).applyMatrix4(mv);
        const center=v(0,.027,z).applyMatrix4(mv);
        const run=Math.min((.72+1.43*thrust)*(1-Math.abs(nozzle)*.27),Math.max(0,Math.min(-root.z,-center.z)-.42)/Math.max(.001,rear.z));
        const start=project(root), axisStart=project(center), axisEnd=project(center.clone().addScaledVector(rear,run));
        const tip=project(root.clone().addScaledVector(rear,run));
        const direction=axisEnd.clone().sub(axisStart);
        const corrected=start.clone().add(direction);
        assert(corrected.clone().sub(start).distanceTo(direction)<1e-9);
        assert(direction.y < 0, "rear exhaust must extend down in behind-ship view");
        assert(Number.isFinite(tip.x)&&Number.isFinite(tip.y));
        samples++;
      }
    }
  }
  console.log("Rear-axis plume projection and near-camera clipping passed:",samples,"samples");
}
