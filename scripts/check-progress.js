const assert = require("node:assert/strict");
const progress = require("../progress.js");
const levels = require("../levels.js");
const storage = (entries = {}) => {
  const values = new Map(Object.entries(entries));
  return {
    values,
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
};
const save = {
  ...Object.fromEntries(levels.order.map((key) => [levels.bestKey(key), "123.45"])),
  "neonrail-level-points": '{"starter":17,"cruise":29}',
  "neonrail-unlock-times": '{"velocity":103.31}',
  "neonrail-challenge-levels": '["rush","redline"]',
  "neonrail-vault": '{"found":["white","gold"],"goldenRuns":20,"trail":"gold","drive":"ion"}',
  "neonrail-pilot-v1": '{"xp":1234,"gems":99,"gemsEarned":471,"earningsEstimated":true,"gates":252,"shattered":7,"longest":61,"wins":2,"owned":["solar"],"trail":"solar","paints":["gold"],"paint":"gold","wrecks":["hole"],"wreck":"hole","badge":"rival","streak":{"day":20812,"days":4,"best":9},"daily":{"serial":20812,"scores":{"gates":20}},"weekly":{"serial":2973,"scores":{"gems":50}}}',
  "neonrail-daily-v1": '{"day":20812,"best":1234,"tries":4}',
  "neonrail-level": "rush",
  "neonrail-theme": "aurora",
  "neonrail-ship": "phantomX",
  "neonrail-sound": "off",
  "neonrail-music-volume": "55",
  "neonrail-tilt-sensitivity": "65",
  "neonrail-nickname": "فارس",
};
assert.equal(Object.keys(save).length, progress.keys.length);
for (const world of ["mid", "frost", "aurora", "acid", "sun", "tokyo", "mars", "vice", "atlantis", "saturn"]) {
  const source = storage({ ...save, "neonrail-theme": world });
  const destination = storage();
  progress.restore(destination, progress.exportSave(source));
  assert.deepEqual(destination.values, source.values);
}
const old = storage({ ...save, "sibling-app": "untouched", "neonrail-unknown": "not exported" });
const backup = progress.exportSave(old);
assert.deepEqual(progress.parse(backup), save);
const next = storage({ "neonrail-best": "1", "sibling-app": "kept", "neonrail-unknown": "kept" });
progress.restore(next, backup);
assert.deepEqual(Object.fromEntries(next.values), { ...save, "sibling-app": "kept", "neonrail-unknown": "kept" });
assert.equal(old.values.get("sibling-app"), "untouched");
for (const broken of [
  "not json",
  JSON.stringify({ app: "Neon Rail", version: 2, saves: save }),
  JSON.stringify({ app: "Neon Rail", version: 1, saves: { ...save, "other-app": "oops" } }),
  JSON.stringify({ app: "Neon Rail", version: 1, saves: { ...save, "neonrail-pilot-v1": "null" } }),
  JSON.stringify({ app: "Neon Rail", version: 1, saves: { ...save, "neonrail-best": "-5" } }),
  ...['{"wins":-1}', '{"gemsEarned":-1}', '{"gems":50,"gemsEarned":49}', '{"earningsEstimated":1}', '{"paints":[4]}', '{"paint":{}}', '{"wrecks":[1]}', '{"wreck":3}', '{"badge":9}', '{"streak":{"day":1}}', '{"streak":[]}'].map((pilot) =>
    JSON.stringify({ app: "Neon Rail", version: 1, saves: { ...save, "neonrail-pilot-v1": pilot } })),
  "x".repeat(progress.maxLength + 1),
]) {
  const before = [...next.values];
  assert.throws(() => progress.restore(next, broken));
  assert.deepEqual([...next.values], before);
}
// A backup from a newer version keeps its progress; only what this version lacks is skipped.
const newer = storage({ "neonrail-theme": "mars", "neonrail-future": "kept" });
progress.restore(newer, JSON.stringify({ app: "Neon Rail", version: 1, saves: {
  ...save, "neonrail-theme": "unknown-world", "neonrail-ship": "ufo", "neonrail-level": "warp9", "neonrail-future": "new",
} }));
const { "neonrail-theme": _world, "neonrail-ship": _ship, "neonrail-level": _level, ...earned } = save;
assert.deepEqual(Object.fromEntries(newer.values), { ...earned, "neonrail-future": "kept" });
assert.throws(() => progress.parse(JSON.stringify({ app: "Neon Rail", version: 1, saves: { "neonrail-theme": "unknown-world" } })));
const sparse = storage({ "neonrail-best": "8.5" });
progress.restore(next, progress.exportSave(sparse));
assert.equal(next.getItem("neonrail-pilot-v1"), null);
assert.equal(next.getItem("sibling-app"), "kept");
let fail = true;
const limited = storage({ "neonrail-best": "8.5", "sibling-app": "kept" });
const set = limited.setItem;
limited.setItem = (key, value) => {
  if (fail && key === "neonrail-pilot-v1") { fail = false; throw Error("QuotaExceeded"); }
  set(key, value);
};
assert.throws(() => progress.restore(limited, backup), /Previous saves were kept/);
assert.deepEqual(Object.fromEntries(limited.values), { "neonrail-best": "8.5", "sibling-app": "kept" });
console.log("Progress: all 18 current save keys, exact transfer, sparse restore, newer backups, validation, sibling isolation and rollback passed.");

// Drive the actual Settings transfer handlers with lightweight DOM doubles.
const vm = require("node:vm");
const fs = require("node:fs");
const ids = new Map();
function element(id) {
  if (!ids.has(id)) ids.set(id, {
    value: "", files: [], textContent: "", listeners: {},
    addEventListener(name, fn) { this.listeners[name] = fn; },
    focus() {}, select() {}, showModal() { this.open = true; },
    close() { this.open = false; this.listeners.close?.(); },
  });
  return ids.get(id);
}
let reloads = 0, copied = "";
const uiStore = storage({ "neonrail-best": "7", "other-app": "kept" });
vm.runInNewContext(fs.readFileSync(require.resolve("../progress-view.js"), "utf8"), {
  window: { NeonProgress: progress, Capacitor: { isNativePlatform: () => true } },
  document: { getElementById: element },
  navigator: { clipboard: { writeText: async (text) => { copied = text; } } },
  localStorage: uiStore, location: { reload: () => reloads++ },
});
(async () => {
  element("openProgress").onclick();
  assert(element("progressSheet").open);
  await element("copyProgress").onclick();
  assert.equal(progress.parse(copied)["neonrail-best"], "7");
  element("progressFile").files = [{ size: backup.length, text: async () => backup }];
  await element("progressFile").listeners.change();
  assert.equal(element("progressCode").value, backup);
  element("applyProgress").onclick();
  assert.equal(reloads, 0);
  assert.equal(uiStore.getItem("neonrail-best"), "7");
  element("applyProgress").onclick();
  assert.equal(reloads, 1);
  assert.equal(uiStore.getItem("neonrail-best"), "123.45");
  assert.equal(uiStore.getItem("other-app"), "kept");
  console.log("Transfer UI: copy, file selection, explicit confirmation, restore and reload passed.");
})().catch((error) => { console.error(error); process.exitCode = 1; });
