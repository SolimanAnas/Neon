const assert = require("node:assert/strict"), fs = require("node:fs"), vm = require("node:vm");
const { createHash, webcrypto } = require("node:crypto");
const source = fs.readFileSync(require.resolve("../app-update.js"), "utf8");
const site = "https://solimananas.github.io/Neon/";
const hash = (data) => createHash("sha256").update(data).digest("hex");
function release(version, files, minApp = 3) {
  const listed = Object.fromEntries(Object.entries(files).map(([name, data]) => [name, [hash(data), Buffer.byteLength(data)]]));
  return { files, list: { version, minApp, id: hash(JSON.stringify(listed)).slice(0, 8), files: listed } };
}
const big = "music".repeat(120000); // several 256 KB pieces
const v1 = release(52, { "index.html": "one", "game.js": "old", "assets/song.mp3": big });
const v2 = release(53, { "index.html": "two", "game.js": "new", "assets/song.mp3": big, "vice.js": "coast" });

function phone({ local = v1, remote = v2, build = "3", spoil = {}, base = "public", disk = new Map(), ready = true, writeFails = false, openFails = false, stays = false } = {}) {
  const made = new Set(), calls = [], asked = [], ids = {}, loads = [];
  const element = () => ({ textContent: "", hidden: true, disabled: false, classList: { contains: () => false },
    addEventListener(_, run) { this.click = run; } });
  for (const id of ["checkUpdate", "updateFeedback", "menu", "play"]) ids[id] = element();
  const reply = (data) => {
    const bytes = Buffer.from(data ?? "");
    let offset = 0;
    return { ok: data !== undefined, status: data === undefined ? 404 : 200, body: { getReader: () => ({
      async read() {
        if (offset >= bytes.length) return { done: true };
        const value = bytes.subarray(offset, offset + 65536);
        offset += value.byteLength;
        return { done: false, value };
      },
      async cancel() {}, releaseLock() {},
    }) } };
  };
  const Filesystem = {
    async mkdir({ path }) {
      if (made.has(path)) throw Error("Exists");
      await new Promise((r) => setImmediate(r));
      const parts = path.split("/");
      parts.forEach((_, i) => made.add(parts.slice(0, i + 1).join("/")));
    },
    async writeFile({ path, data, encoding, recursive }) {
      if (!recursive && !made.has(path.replace(/\/[^/]*$/, ""))) throw Error("Missing parent directory");
      if (recursive && !encoding) throw Error("Two files must not create one folder at the same time");
      if (writeFails && path.endsWith("song.mp3")) throw Error("No space");
      disk.set(path, encoding ? Buffer.from(data) : Buffer.from(data, "base64"));
    },
    async appendFile({ path, data }) { disk.set(path, Buffer.concat([disk.get(path), Buffer.from(data, "base64")])); },
    async readFile({ path }) { if (!disk.has(path)) throw Error("none"); return { data: disk.get(path).toString() }; },
    async stat({ path }) { return { size: disk.get(path).length }; },
    async deleteFile({ path }) { if (!disk.delete(path)) throw Error("none"); },
    async rmdir({ path }) { for (const key of [...disk.keys()]) if (key.startsWith(path + "/")) disk.delete(key); },
    async readdir({ path }) {
      return { files: [...new Set([...disk.keys()].filter((k) => k.startsWith(path + "/")).map((k) => k.slice(path.length + 1).split("/")[0]))].map((name) => ({ name })) };
    },
    async getUri({ path }) { return { uri: "file:///data/files/" + path + "/" }; },
  };
  const window = {
    NeonGameReady: ready, addEventListener: (_, run) => loads.push(run),
    Capacitor: { isNativePlatform: () => true, Plugins: { Filesystem, App: { getInfo: async () => ({ build }) }, WebView: {
      getServerBasePath: async () => ({ path: base }),
      setServerBasePath: async ({ path }) => {
        if (openFails) throw Error("Could not open");
        calls.push("use " + path);
        if (!stays) await new Promise(() => {}); // the page is gone
      },
      persistServerBasePath: async () => { calls.push("keep"); },
    } } },
  };
  vm.runInNewContext(source, { window, document: { readyState: "complete", getElementById: (id) => ids[id] },
    setTimeout: (run, ms) => {
      if (ms === 60000) return 0;
      const timer = setTimeout(run, 1);
      return ms === 500 ? timer.unref() : timer; // waiting for a game that never draws
    }, clearTimeout() {}, AbortController, console: { warn() {} }, TextDecoder, TextEncoder, crypto: webcrypto,
    btoa, Uint8Array, MutationObserver: class {},
    fetch: async (address) => {
      asked.push(address);
      if (address.startsWith(site)) {
        if (!remote) throw Error("offline");
        const name = address.slice(site.length).split("?")[0];
        return reply(name === "app-files.json" ? JSON.stringify(remote.list) : spoil[name] ?? remote.files[name]);
      }
      const name = address.slice(2);
      // Capacitor adds its bridge to local pages, so the page never matches its hash.
      return reply(name === "app-files.json" ? JSON.stringify(local.list) : name === "index.html" ? "bridge" : local.files[name]);
    } });
  return { window, ids, calls, asked, disk, tap: async () => {
      await until(() => !ids.checkUpdate.disabled, "updater startup cleanup");
      return ids.checkUpdate.click();
    }, says: () => ids.updateFeedback.textContent,
    wait: () => new Promise((r) => setTimeout(r, 30)) };
}
// Wait for the result, not for a fixed time: CI machines can be slow.
async function until(done, what) {
  for (const end = Date.now() + 10000; !done(); await new Promise((r) => setTimeout(r, 5)))
    assert(Date.now() < end, "still waiting: " + what);
}
const updates = (disk) => [...disk.keys()].filter((key) => key.startsWith("web/"));

process.exitCode = 1; // until the last line is reached
(async () => {
  let p = phone();
  assert.equal(p.ids.checkUpdate.hidden, false);
  assert.equal(p.ids.checkUpdate.disabled, true, "startup cleanup must finish before updates");
  await p.ids.checkUpdate.click(); // even a synthetic early click cannot bypass the gate
  assert.equal(p.asked.length, 0);

  await p.wait();
  assert.equal(p.asked.length, 0, "nothing goes online until the button is pressed");
  await p.tap();
  assert.equal(p.says(), "A new version is ready.");
  assert.match(p.ids.checkUpdate.textContent, /^Update now · [\d.]+ MB$/);
  assert.equal(updates(p.disk).length, 0, "looking downloads nothing");
  p.tap(); await until(() => p.calls.length, "the switch");
  const folder = "web/v53-" + v2.list.id;
  for (const [name, data] of Object.entries(v2.files)) assert.equal(p.disk.get(folder + "/" + name).toString(), data, name);
  assert.deepEqual(JSON.parse(p.disk.get(folder + "/app-files.json")), v2.list);
  assert.equal(p.disk.get("web/trial").toString(), "/data/files/" + folder + "\n");
  assert.deepEqual(p.calls, ["use /data/files/" + folder], "the old version never saves the new one");
  assert(!p.asked.some((a) => a.startsWith(site + "assets/song")), "unchanged files are reused");

  // The new version starts: it confirms itself and clears the older folder.
  p.disk.set("web/v51-00000000/index.html", Buffer.from("old"));
  const base = "/data/files/" + folder + "/", old = "web/v51-00000000/index.html";
  let next = phone({ local: v2, base, disk: p.disk, ready: false });
  await next.wait();
  assert(p.disk.has("web/trial") && p.disk.has(old) && !next.calls.length, "nothing is saved before the game draws");
  next.window.NeonGameReady = true;
  await until(() => !next.ids.checkUpdate.disabled, "the check-in");
  assert.deepEqual(next.calls, ["keep"]);
  assert(!p.disk.has("web/trial") && p.disk.has(old) && p.disk.has(folder + "/index.html"), "the old copy survives the first start");
  next = phone({ local: v2, base, disk: p.disk });
  await until(() => !p.disk.has(old), "the clean-up");
  assert(!p.disk.has(old) && p.disk.has(folder + "/index.html"), "the second start clears it");
  await next.tap();
  assert.equal(next.says(), "You’re up to date.");
  // A conflicting release ID must never delete the currently running folder.
  const collision = { ...v2, list: { ...v2.list, files: { ...v2.list.files,
    "game.js": [hash("different"), 9] } } };
  const current = phone({ local: v2, remote: collision, base, disk: p.disk });
  await current.tap(); await current.tap();
  assert(p.disk.has(folder + "/index.html"), "active folder must never be overwritten");
  assert.equal(current.says(), "The update didn’t finish. Your current version still works.");
  // An update from there names the folder to go back to.
  const v3 = release(54, { ...v2.files, "game.js": "newer" });
  const again = phone({ local: v2, remote: v3, base: "/data/files/" + folder, disk: p.disk });
  await again.tap(); again.tap(); await until(() => again.calls.length, "the second switch");
  assert.equal(p.disk.get("web/trial").toString().split("\n")[1], "/data/files/" + folder);
  // A version that never starts must not confirm itself.
  const broken = phone({ local: v3, disk: p.disk, ready: false });
  await broken.wait();
  assert(p.disk.has("web/trial"));

  for (const [options, message] of [
    [{ remote: null }, "Couldn’t check for updates. Check your connection."],
    [{ remote: release(40, { "index.html": "older" }) }, "You’re up to date."],
    [{ remote: release(53, v2.files, 9) }, "Update Neon Rail in Google Play first."],
    [{ remote: { ...v2, list: { ...v2.list, files: { ...v2.list.files, "giant.js": [hash("x"), 64 * 1024 * 1024] } } } }, "Couldn’t check for updates. Check your connection."],
    [{ remote: release(53, { "index.html": "x", "../escape.js": "x" }) }, "Couldn’t check for updates. Check your connection."],
  ]) {
    p = phone(options);
    await p.tap();
    assert.equal(p.says(), message);
    assert.deepEqual([p.calls.length, updates(p.disk).length], [0, 0]);
  }
  for (const options of [{ spoil: { "game.js": "bad" } }, { spoil: { "game.js": "too many bytes" } }, { spoil: { "vice.js": "coas" } }, { writeFails: true }]) {
    p = phone(options);
    await p.tap(); await p.tap();
    assert.equal(p.says(), "The update didn’t finish. Your current version still works.");
    assert.deepEqual([p.calls.length, updates(p.disk).length], [0, 0], "a failed update leaves nothing behind");
    assert.equal(p.ids.checkUpdate.textContent, "Check for updates");
  }
  // The new version does not open: say so, let the player play, save nothing.
  for (const options of [{ openFails: true }, { stays: true }]) {
    p = phone(options);
    await p.tap(); await p.tap();
    assert.equal(p.says(), "The update didn’t finish. Your current version still works.");
    assert.equal(p.ids.play.disabled, false);
    assert(!p.calls.includes("keep"));
  }
  // "Ready" comes from the frame loop, after drawing, and checks the graphics programs.
  const page = fs.readFileSync(require.resolve("../index.html"), "utf8");
  assert.equal(page.match(/NeonGameReady = /g).length, 1);
  assert(page.indexOf("function frame(now)") < page.indexOf("NeonGameReady = drawsProperly()"));
  assert(page.includes("gl.LINK_STATUS") && page.includes("gl.isContextLost()"));
  // In a browser it does nothing at all.
  vm.runInNewContext(source, { window: {} });
  console.log("App update: offline start, changed files only, checked files, switch, confirm, fallback and failures passed.");
  process.exitCode = 0;
})().catch((error) => { console.error(error); process.exitCode = 1; });
