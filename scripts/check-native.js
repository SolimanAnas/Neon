const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const script = fs.readFileSync(require.resolve("../native.js"), "utf8");
const url = "https://solimananas.github.io/Neon/#c=2.test";
const next = "https://solimananas.github.io/Neon/index.html#c=2.next";
function setup({ session = new Map(), pathname = "/index.html" } = {}) {
  const events = {};
  const location = { pathname, href: "" };
  let resolve;
  const launch = new Promise((done) => { resolve = done; });
  const rootEvents = {}, docEvents = {}, timers = [];
  const window = { addEventListener: (name, fn) => { rootEvents[name] = fn; }, Capacitor: {
    isNativePlatform: () => true,
    Plugins: {
      App: { addListener: (name, fn) => { events[name] = fn; }, getLaunchUrl: () => launch },
      Filesystem: {}, Share: {},
      ScreenOrientation: { unlock: async () => {} },
    },
  }};
  vm.runInNewContext(script, {
    window, URL, location, navigator: {}, document: { documentElement: {}, addEventListener: (name, fn) => { docEvents[name] = fn; } }, screen: {}, setTimeout: (fn) => { timers.push(fn); },
    sessionStorage: { setItem: (key, value) => session.set(key, value), getItem: (key) => session.get(key) },
  });
  const seen = [];
  const connect = () => window.NeonNative.connect({ openLink: (hash) => seen.push(hash), back: () => true });
  const tick = () => new Promise((done) => setImmediate(done));
  return { resolve, connect, events, seen, session, location, tick, rootEvents, docEvents, timers };
}
(async () => {
  const early = setup();
  early.resolve({ url }); await early.tick();
  assert.equal(early.location.href, "");
  early.connect();
  assert.deepEqual(early.seen, ["#c=2.test"]);
  const late = setup();
  late.connect(); late.resolve({ url }); await late.tick();
  assert.deepEqual(late.seen, ["#c=2.test"]);
  late.events.appUrlOpen({ url: next });
  assert.deepEqual(late.seen, ["#c=2.test", "#c=2.next"]);
  const race = setup();
  race.events.appUrlOpen({ url: next });
  race.resolve({ url }); await race.tick();
  race.connect();
  assert.deepEqual(race.seen, ["#c=2.next"]);
  const reload = setup({ session: early.session });
  reload.connect(); reload.resolve({ url }); await reload.tick();
  assert.deepEqual(reload.seen, []);
  reload.events.appUrlOpen({ url });
  assert.deepEqual(reload.seen, ["#c=2.test"]);
  // Android keeps reporting the first link; a reload must not bring it back.
  late.connect();
  const newer = setup({ session: late.session });
  newer.connect(); newer.resolve({ url }); await newer.tick();
  assert.deepEqual(newer.seen, []);
  const other = setup();
  other.connect(); other.resolve({ url: url.replace("github.io/Neon/", "github.io/Other/") }); await other.tick();
  other.events.appUrlOpen({ url: "https://example.com/Neon/#c=2.test" });
  assert.deepEqual(other.seen, []);
  const legal = setup({ pathname: "/privacy.html" });
  legal.resolve({ url }); await legal.tick();
  assert.equal(legal.location.href, "./#c=2.test");
  const dropped = setup();
  dropped.connect();
  const stale = dropped.events.appUrlOpen;
  delete dropped.events.appUrlOpen;
  delete dropped.events.backButton;
  dropped.rootEvents.load();
  dropped.timers.forEach((fn) => fn());
  assert.equal(typeof dropped.events.backButton, "function");
  stale({ url });
  dropped.events.appUrlOpen({ url });
  assert.deepEqual(dropped.seen, ["#c=2.test"]);
  const browser = {};
  vm.runInNewContext(script, { window: browser });
  assert.equal(browser.NeonNative, undefined);
  console.log("Native: cold start before/after connect, warm link, race, reload, invalid origin/path, policy redirect and browser no-op passed.");
})().catch((error) => { console.error(error); process.exitCode = 1; });

// Exercise the actual challenge sheet's persistence across a WebView reload.
const shareScript = fs.readFileSync(require.resolve("../share.js"), "utf8");
const rules = require("../challenge.js");
const levels = require("../levels.js");
const pilot = require("../pilot.js");
const hash = rules.encode({ seed: 777, level: "rush", time: 1234, name: "Tester" });
function shareUI(session, atMenu = true) {
  const nodes = new Map();
  let played = null;
  function get(id) {
    if (!nodes.has(id)) nodes.set(id, {
      value: "", open: false, handlers: {},
      addEventListener(name, fn) { this.handlers[name] = fn; },
      setAttribute() {},
      showModal() { this.open = true; },
      close() { this.open = false; this.handlers.close?.(); },
    });
    return nodes.get(id);
  }
  const window = {
    NeonChallenge: rules, NeonRailLevels: levels, NeonPilot: pilot,
    Capacitor: { isNativePlatform: () => true },
    localStorage: { getItem: () => null },
  };
  const location = { hash: "", pathname: "/index.html", search: "" };
  vm.runInNewContext(shareScript, {
    window, location, history: { replaceState() {} }, addEventListener() {},
    sessionStorage: { setItem: (k, v) => session.set(k, v), getItem: (k) => session.get(k), removeItem: (k) => session.delete(k) },
    document: { getElementById: get, querySelectorAll: () => [...nodes.values()].filter((n) => n.open) },
  });
  const share = window.NeonShare({
    atMenu: () => atMenu,
    levelOpen: () => true,
    streak: () => ({ days: 0, best: 0, today: false, lastChance: false }),
    play: (run) => { played = run; },
  });
  return { share, get, played: () => played, menu: () => { atMenu = true; share.menu(); } };
}
const pendingSession = new Map();
const duringRun = shareUI(pendingSession, false);
duringRun.share.readLink(hash);
assert(!duringRun.get("challengeSheet").open);
duringRun.menu();
assert(duringRun.get("challengeSheet").open);
const reloaded = shareUI(pendingSession);
reloaded.share.readLink();
assert(reloaded.get("challengeSheet").open);
assert.equal(reloaded.get("challengeFrom").textContent, "Tester lasted");
reloaded.get("acceptChallenge").onclick();
assert.equal(reloaded.played().seed, 777);
assert(!pendingSession.has("neon-native-pending-challenge"));
const answered = shareUI(pendingSession);
answered.share.readLink();
assert(!answered.get("challengeSheet").open);
answered.share.readLink(hash);
answered.get("challengeSheet").close();
assert(!pendingSession.has("neon-native-pending-challenge"));
console.log("Native challenge UI: deferred during run, recover after reload, accept/dismiss clears pending.");
