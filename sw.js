const scope = self.registration.scope;
const prefix = `neon-rail:${scope}:`;
const cacheName = `${prefix}v107`;
const shell = new URL("index.html", scope).href;
const files = [
  "index.html",
  "privacy.html",
  "support.html",
  "testers.html",
  "privacy-ar.html",
  "support-ar.html",
  "testers-ar.html",
  "info.css",
  "assets/ui/wordmark.svg",
  "native.js",
  "gamepad.js",
  "tester-flow.js",
  "progress.js",
  "progress-view.js",
  "obstacles.js",
  "levels.js",
  "lives.js",
  "boost.js",
  "combo.js",
  "tilt.js",
  "music.js",
  "sounds.js",
  "assets/audio/sounds.mp3",
  "assets/audio/classic.mp3",
  "assets/audio/ion.mp3",
  "assets/audio/reactor.mp3",
  "assets/audio/solar.mp3",
  "assets/audio/void.mp3",
  "pilot.js",
  "fleet.js",
  "badges.js",
  "paint.js",
  "wreck.js",
  "hangar.js",
  "hangar.css",
  "assets/ui/hangar.webp",
  "assets/ui/worlds.webp",
  "assets/ui/frost.webp",
  "home.css",
  "vault.js",
  "vault-view.js",
  "vault.css",
  "course.js",
  "lanes.js",
  "ghost.js",
  "challenge.js",
  "share.js",
  "clip-file.js",
  "replay.js",
  "art.js",
  "visuals.js",
  "city.js",
  "frost.js",
  "midnight.js",
  "aurora.js",
  "acid.js",
  "sunset.js",
  "tokyo.js",
  "mars.js",
  "vice.js",
  "atlantis.js",
  "saturn.js",
  "updates.js",
  "app-update.js",
  "lang.js",
  "manifest.webmanifest",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-512.png",
  "icons/favicon-32.png",
  "icons/apple-touch-icon.png",
  "assets/ui/ui-icons.svg",
  "vendor/three.min.js",
  "vendor/fonts/chakra-petch-500.woff2",
  "vendor/fonts/chakra-petch-700.woff2",
  "vendor/fonts/changa-arabic.woff2",
].map((path) => new URL(path, scope).href);
const assets = new URL("assets/", scope).href;

// These models and effects can load before the worker controls the first page.
// Keep media optional so a failed request cannot block installation.
const coreArt = [
  "models/ship-arrow.glb",
  "models/ship-interceptor.glb",
  "models/ship-twin.glb",
  "models/rail-segment.glb",
  "models/pickup-gem.glb",
  "models/background-structures.glb",
  "textures/danger-emissive.png",
  "textures/phase-cyan-emissive.png",
  "textures/phase-magenta-emissive.png",
  "textures/gem-emissive.png",
  "textures/sky-night.webp",
  "textures/sky-night-low.webp",
  "textures/skyline-ring.png",
  "textures/cloud-deck.webp",
  "fx/fx-shield.png",
  "fx/fx-crash.png",
  "fx/fx-speed-lines.png",
].map((path) => new URL(path, assets).href);
const music = [
  "starter",
  "cruise",
  "velocity",
  "rush",
  "overdrive",
  "redline",
  "burrow",
].map((level) => new URL("music/" + level + ".mp3", assets).href);

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(cacheName)
      .then((cache) =>
        Promise.allSettled([...music, ...coreArt].map((url) => cache.add(url))),
      ),
  );
  event.waitUntil(
    caches
      .open(cacheName)
      .then((cache) =>
        cache.addAll(files.map((url) => new Request(url, { cache: "reload" }))),
      ),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith(prefix) && key !== cacheName)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const navigation =
    request.mode === "navigate" && request.url.startsWith(scope);
  const url = new URL(request.url);
  // A deep link such as support.html#delete uses the same cached document.
  url.hash = "";
  const appEntry =
    navigation &&
    (url.pathname === new URL(scope).pathname ||
      url.pathname === new URL(shell).pathname);
  if (request.url.startsWith(assets)) {
    event.respondWith(
      caches.open(cacheName).then(async (cache) => {
        const hit = await cache.match(request);
        if (hit) return hit;
        const response = await fetch(request);
        if (response.ok) cache.put(request, response.clone());
        return response;
      }),
    );
    return;
  }
  if (!appEntry && !files.includes(url.href)) return;
  event.respondWith(
    caches
      .open(cacheName)
      .then(
        async (cache) =>
          (await cache.match(appEntry ? shell : url.href)) || fetch(request),
      ),
  );
});

// Keep the new shell waiting until a player accepts the menu prompt.
self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") event.waitUntil(self.skipWaiting());
});
