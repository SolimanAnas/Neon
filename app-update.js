/*
 * "Check for updates" inside the Android app. In a browser this file does nothing.
 * The app holds the whole game, so it always starts offline. An update copies
 * the website's current version into a new folder, checks every file, and only
 * then opens it. The app still remembers the old version at that point. Only the
 * new version can save itself, after it has drawn the game, so closing the app
 * before then always brings the old one back.
 */
(function (root) {
  "use strict";
  const capacitor = root.Capacitor;
  if (capacitor?.isNativePlatform?.() !== true) return;
  const { App, Filesystem, WebView } = capacitor.Plugins;
  const site = "https://solimananas.github.io/Neon/";
  const list = "app-files.json";
  const directory = "DATA", home = "web", trial = "web/trial";
  const chunk = 256 * 1024;
  // Bound a corrupt or malicious release before allocating storage or memory.
  const maxManifest = 512 * 1024, maxFile = 32 * 1024 * 1024, maxRelease = 128 * 1024 * 1024;
  const byId = (id) => document.getElementById(id);
  const button = byId("checkUpdate"), feedback = byId("updateFeedback"), menu = byId("menu");
  if (!button || !WebView || !Filesystem) return;

  const fail = (message) => { throw new Error(message); };
  const safePath = /^(?!.*\.\.)[\w-][\w./-]*\.\w+$/;
  function checkList(data) {
    const files = Object.entries(data?.files ?? {});
    if (files.length > 512 || !Number.isSafeInteger(data?.version) || data.version < 1 || !Number.isSafeInteger(data.minApp) || data.minApp < 1 || !/^[0-9a-f]{8}$/.test(data.id) ||
      !data.files["index.html"] || !files.every(([path, file]) => safePath.test(path) && Array.isArray(file) &&
        /^[0-9a-f]{64}$/.test(file[0]) && Number.isSafeInteger(file[1]) && file[1] >= 0 && file[1] <= maxFile) ||
        files.reduce((total, [, file]) => total + file[1], 0) > maxRelease)
      fail("Bad file list");
    return data;
  }
  async function read(address, options, limit = maxFile) {
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), 60000);
    try {
      const response = await fetch(address, { ...options, signal: stop.signal });
      if (!response.ok) fail("Status " + response.status);
      // Stream with a hard limit rather than buffering an unlimited response.
      if (!response.body?.getReader) {
        const data = await response.arrayBuffer();
        if (data.byteLength > limit) fail("Response too large");
        return data;
      }
      const reader = response.body.getReader(), parts = [];
      let size = 0;
      try {
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          if ((size += value.byteLength) > limit) fail("Response too large");
          parts.push(value);
        }
      } catch (error) {
        await reader.cancel().catch(() => {});
        throw error;
      } finally {
        reader.releaseLock();
      }
      const data = new Uint8Array(size);
      let offset = 0;
      for (const part of parts) { data.set(part, offset); offset += part.byteLength; }
      return data.buffer;
    } finally {
      clearTimeout(timer);
    }
  }
  const json = async (address, options) =>
    checkList(JSON.parse(new TextDecoder().decode(await read(address, options, maxManifest))));
  const online = { cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer", redirect: "error" };
  async function matches(data, [hash, size]) {
    if (data.byteLength !== size) return false;
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", data));
    return [...digest].map((byte) => byte.toString(16).padStart(2, "0")).join("") === hash;
  }
  function base64(data) {
    let text = "";
    for (let i = 0; i < data.length; i += 8192) text += String.fromCharCode(...data.subarray(i, i + 8192));
    return btoa(text);
  }
  async function write(path, data) {
    const bytes = new Uint8Array(data);
    await Filesystem.writeFile({ path, directory, data: base64(bytes.subarray(0, chunk)) });
    for (let at = chunk; at < bytes.length; at += chunk)
      await Filesystem.appendFile({ path, directory, data: base64(bytes.subarray(at, at + chunk)) });
    if ((await Filesystem.stat({ path, directory })).size !== bytes.length) fail("Incomplete file");
  }
  // Android ends a folder's address with "/".
  const plain = (address) => decodeURIComponent(address.replace(/^file:\/\//, "")).replace(/\/+$/, "");
  const remove = (path) => Filesystem.rmdir({ path, directory, recursive: true }).catch(() => {});

  // ---------- a new version reports that it works ----------
  const name = (next) => `v${next.version}-${next.id}`;
  const pause = (ms) => new Promise((done) => setTimeout(done, ms));
  let found = null, busy = false, startupDone = false;
  async function started() {
    while (!root.NeonGameReady) await pause(500);
    await pause(3000);
    const path = plain((await WebView.getServerBasePath()).path || "");
    const note = await Filesystem.readFile({ path: trial, directory, encoding: "utf8" }).catch(() => null);
    if (note && note.data.split("\n")[0] === path) {
      // First start of this version. Keep the old one until this one has also
      // survived a restart, which is a start without the note.
      await WebView.persistServerBasePath();
      await Filesystem.deleteFile({ path: trial, directory });
      return;
    }
    if (note) await Filesystem.deleteFile({ path: trial, directory });
    await clean(path);
  }
  async function clean(path) {
    const { files } = await Filesystem.readdir({ path: home, directory }).catch(() => ({ files: [] }));
    for (const file of files)
      if (/^v\d+-/.test(file.name) && !path.endsWith("/" + file.name)) await remove(home + "/" + file.name);
  }
  // A new download must never overlap startup rollback/cleanup: otherwise the
  // old page can remove the new trial marker or its partially written folder.
  button.disabled = true;
  const begin = () => started().then(() => {
    startupDone = true;
    button.disabled = false;
  }).catch((error) => {
    console.warn("Update check-in failed:", error);
    feedback.textContent = "The update didn’t finish. Your current version still works.";
  });
  if (document.readyState === "complete") begin();
  else root.addEventListener("load", begin, { once: true });

  // ---------- check, download, switch ----------
  const say = (text) => { feedback.textContent = text; };
  const changes = (mine, next) =>
    Object.entries(next.files).filter(([path, [hash]]) => mine.files[path]?.[0] !== hash);
  async function look() {
    say("Checking for updates…");
    let next, mine;
    try {
      next = await json(site + list + "?t=" + Date.now(), online);
      mine = await json("./" + list, { cache: "no-store" });
    } catch {
      return say("Couldn’t check for updates. Check your connection.");
    }
    const changed = changes(mine, next);
    if (next.version < mine.version || !changed.length) return say("You’re up to date.");
    if (Number((await App.getInfo()).build) < next.minApp)
      return say("Update Neon Rail in Google Play first.");
    found = { next, mine };
    const size = changed.reduce((sum, [, file]) => sum + file[1], 0) / 1048576;
    button.textContent = `Update now · ${Math.max(0.1, size).toFixed(1)} MB`;
    say("A new version is ready.");
  }
  async function install({ next, mine }) {
    const folder = home + "/" + name(next);
    const destination = plain((await Filesystem.getUri({ path: folder, directory })).uri);
    const active = plain((await WebView.getServerBasePath()).path || "");
    if (!destination || !active || destination === active) fail("Refusing to replace active version");
    const total = changes(mine, next).reduce((sum, [, file]) => sum + file[1], 0) || 1;
    let done = 0;
    say("Downloading update… 0%");
    try {
      await remove(folder);
      // One at a time: Android fails when two files create the same folder at once.
      const folders = new Set(Object.keys(next.files).map((path) => (folder + "/" + path).replace(/\/[^/]*$/, "")));
      for (const path of [...folders].sort()) await Filesystem.mkdir({ path, directory, recursive: true });
      const waiting = Object.entries(next.files);
      const work = async () => {
        for (let item; (item = waiting.shift()); ) {
          const [path, file] = item;
          const same = mine.files[path]?.[0] === file[0];
          let data = same ? await read("./" + path).catch(() => null) : null;
          if (!data || !(await matches(data, file))) {
            data = await read(site + path + "?v=" + file[0].slice(0, 12), online, file[1]);
            if (!(await matches(data, file))) fail("Changed file: " + path);
          }
          await write(folder + "/" + path, data);
          if (!same) say(`Downloading update… ${Math.min(99, Math.floor(((done += file[1]) / total) * 100))}%`);
        }
      };
      const results = await Promise.allSettled([work(), work(), work(), work()]);
      const broken = results.find((result) => result.status === "rejected");
      if (broken) throw broken.reason;
      await write(folder + "/" + list, new TextEncoder().encode(JSON.stringify(next)));
    } catch (error) {
      await remove(folder);
      throw error;
    }
    return folder;
  }
  const atMenu = () => !menu.classList.contains("hide");
  const menuOpen = () => atMenu() ? Promise.resolve() : new Promise((done) => {
    const watch = new MutationObserver(() => { if (atMenu()) { watch.disconnect(); done(); } });
    watch.observe(menu, { attributes: true, attributeFilter: ["class"] });
  });
  async function change(folder) {
    const path = plain((await Filesystem.getUri({ path: folder, directory })).uri);
    const before = plain((await WebView.getServerBasePath()).path || "");
    await menuOpen(); // never interrupt a run
    byId("play").disabled = true;
    say("Updating…");
    await Filesystem.writeFile({
      path: trial, directory, recursive: true, encoding: "utf8",
      data: path + "\n" + (before.startsWith("/") ? before : ""),
    });
    // This opens the new version and ends this page. If it fails, or the page is
    // still here later, say so: nothing was saved, so the old version stays.
    await WebView.setServerBasePath({ path });
    await pause(10000);
    fail("The new version did not open");
  }
  button.hidden = false;
  button.addEventListener("click", async () => {
    if (!startupDone || busy) return;
    busy = button.disabled = true;
    try {
      if (found) await change(await install(found));
      else await look();
    } catch (error) {
      console.warn("Update failed:", error);
      byId("play").disabled = false;
      found = null;
      button.textContent = "Check for updates";
      say("The update didn’t finish. Your current version still works.");
    } finally {
      busy = button.disabled = false;
    }
  });
})(window);
