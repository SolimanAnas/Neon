const scope = self.registration.scope;
const prefix = `neon-rail:${scope}:`;
const cacheName = `${prefix}v16`;
const shell = new URL("index.html", scope).href;
const engine =
  "https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js";
const files = [
  "index.html",
  "privacy.html",
  "support.html",
  "info.css",
  "assets/ui/wordmark.svg",
  "obstacles.js",
  "levels.js",
  "lives.js",
  "boost.js",
  "music.js",
  "art.js",
  "visuals.js",
  "updates.js",
  "manifest.webmanifest",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "assets/ui/ui-icons.svg",
].map((path) => new URL(path, scope).href);
// art files load after the game starts, so they are cached the first time
// they are fetched instead of at install
const assets = new URL("assets/", scope).href;

// Cache the six loops for offline level unlocks. A failed audio request
// should never block installation of the game itself.
const music = ["starter", "cruise", "velocity", "rush", "overdrive", "redline"]
  .map((level) => new URL("music/" + level + ".mp3", assets).href);

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(cacheName).then((cache) =>
    Promise.allSettled(music.map((url) => cache.add(url))),
  ));
  event.waitUntil(
    caches
      .open(cacheName)
      .then((cache) =>
        cache.addAll([
          ...files.map((url) => new Request(url, { cache: "reload" })),
          new Request(engine, { mode: "cors" }),
        ]),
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
  if (!appEntry && request.url !== engine && !files.includes(url.href)) return;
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
