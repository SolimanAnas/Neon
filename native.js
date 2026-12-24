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
  async function share({ text, files = [] }) {
    try {
      const saved = [];
      for (const file of files) {
        const { uri } = await Filesystem.writeFile({
          path: file.name,
          data: await base64(file),
          directory: "CACHE",
        });
        saved.push(uri);
      }
      await Share.share({ text, ...(saved.length ? { files: saved } : {}) });
    } catch (error) {
      // Same error name as the web API when the player closes the sheet.
      if (/cancel/i.test(error?.message || ""))
        throw new DOMException("Share canceled", "AbortError");
      throw error;
    }
  }
  const define = (target, name, value) =>
    Object.defineProperty(target, name, { configurable: true, value });
  define(navigator, "share", share);
  define(navigator, "canShare", () => true);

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
  App.addListener("appUrlOpen", ({ url }) => {
    const hash = challengeHash(url);
    if (!hash) return;
    if (game) game.openLink(hash);
    else location.href = "./" + hash; // from the privacy or support page
  });
  function back() {
    const open = [...document.querySelectorAll("dialog[open]")];
    if (open.length) open.at(-1).close();
    else if (!game.back()) App.minimizeApp();
  }

  root.NeonNative = {
    // The game passes openLink(hash) and back(), which returns false when
    // there is nothing left to go back to.
    connect(handlers) {
      game = handlers;
      App.addListener("backButton", back);
    },
  };
})(window);
