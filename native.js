/*
 * Android app support. In a browser this file does nothing.
 * The Capacitor WebView has no share sheet, no landscape lock and no address
 * bar, so the native plugins stand in for them behind the same web APIs.
 */
(function (root) {
  "use strict";
  const capacitor = root.Capacitor;
  if (capacitor?.isNativePlatform?.() !== true) return;
  const { App, Filesystem, ScreenOrientation, Share } = capacitor.Plugins;

  // Challenge links open the public game address. Returns the "#c=" part.
  function challengeHash(address) {
    try {
      const url = new URL(address);
      const game =
        url.origin === "https://solimananas.github.io" &&
        /^\/Neon\/(?:index\.html)?$/.test(url.pathname);
      return game && url.hash.startsWith("#c=") ? url.hash : "";
    } catch {
      return "";
    }
  }

  // ---------- share sheet ----------
  function base64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result.split(",")[1]);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
  }
  // Keep the bridge payload bounded for video files. Cache files retain their
  // extension for the receiving app, and different shares never overwrite one
  // another. Do not delete a completed file while Android may still be reading it.
  const shareChunk = 256 * 1024;
  let shareSerial = 0, sharing = false;
  const hasPlugin = (name) =>
    typeof capacitor.isPluginAvailable !== "function" || capacitor.isPluginAvailable(name);
  const canShare = ({ files = [] } = {}) =>
    hasPlugin("Share") && (!files.length || hasPlugin("Filesystem"));
  async function stageFile(file) {
    if (!file.size) throw new Error("Empty share file");
    const name = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-80);
    const path = "neon-share-" + Date.now().toString(36) + "-" +
      (++shareSerial).toString(36) + "-" + Math.random().toString(36).slice(2, 10) + "-" + name;
    const target = { path, directory: "CACHE" };
    try {
      let uri;
      for (let offset = 0; offset < file.size; offset += shareChunk) {
        const data = await base64(file.slice(offset, offset + shareChunk));
        if (offset === 0) ({ uri } = await Filesystem.writeFile({ ...target, data }));
        else await Filesystem.appendFile({ ...target, data });
      }
      const stat = await Filesystem.stat(target);
      if (!uri || stat.size !== file.size) throw new Error("Incomplete share file");
      return uri;
    } catch (error) {
      // Only remove this incomplete staging file, not any other app cache.
      try { await Filesystem.deleteFile(target); } catch {}
      throw error;
    }
  }
  async function share({ text, files = [] }) {
    if (!canShare({ files })) throw new Error("Native sharing is unavailable");
    if (sharing) throw new Error("A share is already open");
    sharing = true;
    try {
      const saved = [];
      for (const file of files) saved.push(await stageFile(file));
      await Share.share({ text, ...(saved.length ? { files: saved } : {}) });
    } catch (error) {
      // Same error name as the web API when the player closes the sheet.
      if (/cancel/i.test(error?.message || ""))
        throw new DOMException("Share canceled", "AbortError");
      throw error;
    } finally {
      sharing = false;
    }
  }
  const define = (target, name, value) =>
    Object.defineProperty(target, name, { configurable: true, value });
  define(navigator, "share", share);
  define(navigator, "canShare", canShare);

  // ---------- landscape ----------
  // The app is always full screen, and the WebView leaves HTML full screen
  // straight away, so the landscape button only needs the rotation lock.
  define(document.documentElement, "requestFullscreen", undefined);
  define(document.documentElement, "webkitRequestFullscreen", undefined);
  if (screen.orientation) {
    define(screen.orientation, "lock", (orientation) =>
      ScreenOrientation.lock({ orientation }),
    );
    define(screen.orientation, "unlock", () => {
      ScreenOrientation.unlock().catch(() => {});
    });
  }
  // A page reload forgets the landscape button, so forget the lock too.
  ScreenOrientation.unlock().catch(() => {});

  // ---------- Back button and links ----------
  let game = null;
  let pending = "";
  let sawOpenEvent = false;
  const launchKey = "neon-native-launch-url";
  const gamePage = /\/(?:index\.html)?$/.test(location.pathname);
  function deliver(address) {
    const hash = challengeHash(address);
    if (!hash) return;
    if (game) game.openLink(hash);
    else if (gamePage) pending = hash; // wait for the game to initialize
    else location.href = "./" + hash; // from the privacy or support page
  }
  function rememberLaunch(url) {
    try {
      sessionStorage.setItem(launchKey, url);
    } catch {}
  }
  // A late Capacitor Bridge.reset() can remove listeners registered during
  // page startup. Rebind after the page settles and on resume, keeping just
  // the newest callback active even if the previous removal is delayed.
  function listener(name, callback) {
    let generation = 0, subscription;
    return () => {
      const mine = ++generation;
      const previous = subscription;
      try {
        subscription = Promise.resolve(App.addListener(name, (event) => {
          if (mine === generation) callback(event);
        }));
        subscription.catch(() => {});
        previous?.then((handle) => handle?.remove?.()).catch(() => {});
      } catch {}
    };
  }
  const listenLinks = listener("appUrlOpen", ({ url }) => {
    if (!challengeHash(url)) return;
    sawOpenEvent = true;
    rememberLaunch(url);
    deliver(url);
  });
  listenLinks();
  // Android delivers a cold-start intent through getLaunchUrl, not just
  // appUrlOpen. A later live event wins over a stale startup result. The
  // launch URL never changes while the app runs, so any link already handled
  // in this session means it is old news after a reload.
  App.getLaunchUrl?.().then((launch) => {
    const url = launch?.url;
    if (sawOpenEvent || !challengeHash(url)) return;
    try {
      if (sessionStorage.getItem(launchKey)) return;
    } catch {}
    rememberLaunch(url);
    deliver(url);
  }).catch(() => {});
  function back() {
    // A controller's B can arrive both as Back and as a button.
    if (root.NeonGamepad && !root.NeonGamepad.nativeBack()) return;
    const open = [...document.querySelectorAll("dialog[open]")];
    if (open.length) open.at(-1).close();
    else if (!game.back()) App.minimizeApp();
  }

  const listenBack = listener("backButton", back);
  function refreshListeners() {
    listenLinks();
    if (game) listenBack();
  }
  const settle = () => [300, 1500].forEach((delay) => setTimeout(refreshListeners, delay));
  if (document.readyState === "complete") settle();
  else root.addEventListener("load", settle, { once: true });
  root.addEventListener("pageshow", (event) => { if (event.persisted) refreshListeners(); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refreshListeners(); });

  root.NeonNative = {
    // The game passes openLink(hash) and back(), which returns false when
    // there is nothing left to go back to.
    connect(handlers) {
      game = handlers;
      listenBack();
      if (pending) {
        const hash = pending;
        pending = "";
        game.openLink(hash);
      }
    },
  };
})(window);
