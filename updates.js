// Offer a waiting service worker only at the menu. Other tabs can finish
// their runs even if this window chooses to switch versions.
// The Android app holds its own files and updates them in app-update.js. A
// worker there would keep serving the old files after an app update.
(() => {
  "use strict";
  if (
    !("serviceWorker" in navigator) ||
    !window.isSecureContext ||
    location.protocol === "file:" ||
    window.Capacitor?.isNativePlatform?.() === true
  )
    return;

  const byId = (id) => document.getElementById(id);
  const menu = byId("menu");
  const check = byId("checkUpdate");
  const apply = byId("applyUpdate");
  const toast = byId("updateToast");
  const later = byId("laterUpdate");
  const feedback = byId("updateFeedback");
  const status = byId("updateMessage");
  const workers = navigator.serviceWorker;
  let registration,
    dismissed,
    applying,
    lastCheck = 0;
  let refreshReady = false;
  const atMenu = () => !menu.classList.contains("hide");

  function offer() {
    const version = refreshReady ? workers.controller : registration?.waiting;
    if (!atMenu() || applying || !version || version === dismissed) {
      toast.hidden = true;
      return;
    }
    status.textContent = "A new version is ready.";
    feedback.textContent = "";
    apply.textContent = refreshReady ? "Reload" : "Update";
    if (byId("settingsSheet").open) byId("settingsSheet").close();
    toast.hidden = false;
  }

  later.addEventListener("click", () => {
    dismissed = refreshReady ? workers.controller : registration?.waiting;
    toast.hidden = true;
    byId("settings").focus({ preventScroll: true });
  });
  new MutationObserver(offer).observe(menu, {
    attributes: true,
    attributeFilter: ["class"],
  });

  // Do not reload on the very first installation or for another tab's
  // activation. Only an explicit choice in this tab may reload the game.
  let controlled = Boolean(workers.controller);
  workers.addEventListener("controllerchange", () => {
    if (applying && atMenu()) {
      location.reload();
    } else if (controlled) {
      refreshReady = true;
      offer();
    }
    controlled = true;
  });
  apply.addEventListener("click", () => {
    if (!atMenu() || applying) return;
    if (refreshReady) return location.reload();
    if (!registration?.waiting) return offer();
    applying = true;
    byId("play").disabled = check.disabled = true;
    toast.hidden = true;
    byId("menuFeedback").textContent = "Updating…";
    registration.waiting.postMessage({ type: "SKIP_WAITING" });
    setTimeout(() => {
      applying = false;
      byId("play").disabled = check.disabled = false;
      byId("menuFeedback").textContent = "Update delayed. Check again when online.";
    }, 12000);
  });

  function track(worker) {
    if (!worker) return;
    worker.addEventListener("statechange", () => {
      if (worker.state === "installed" && workers.controller) offer();
      if (worker.state === "redundant" && !registration.waiting)
        feedback.textContent = "Update unavailable. Try again later.";
    });
  }

  async function checkForUpdate(manual) {
    if (applying || check.disabled) return;
    if (!manual && Date.now() - lastCheck < 60000) return;
    if (manual) {
      dismissed = null;
      feedback.textContent = "Checking for updates…";
    }
    lastCheck = Date.now();
    check.disabled = true;
    try {
      if (!registration) {
        registration = await workers.register("./sw.js", {
          updateViaCache: "none",
        });
        registration.addEventListener("updatefound", () =>
          track(registration.installing),
        );
        track(registration.installing);
      } else if (
        !registration.waiting &&
        !registration.installing &&
        !refreshReady
      ) {
        await registration.update();
      }
      if (manual) {
        feedback.textContent =
          workers.controller && registration.installing
            ? "Downloading update…"
            : "You’re up to date.";
      }
      offer();
    } catch {
      if (manual)
        feedback.textContent =
          "Couldn’t check for updates. Check your connection.";
    } finally {
      check.disabled = false;
    }
  }

  check.hidden = false;
  check.addEventListener("click", () => checkForUpdate(true));
  window.addEventListener("load", () => checkForUpdate(false));
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) checkForUpdate(false);
  });
  window.addEventListener("online", () => checkForUpdate(false));
  setInterval(
    () => {
      if (!document.hidden) checkForUpdate(false);
    },
    15 * 60 * 1000,
  );
})();
