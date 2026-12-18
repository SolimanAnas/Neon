const scope = self.registration.scope;
const prefix = `neon-rail:${scope}:`;
const cacheName = `${prefix}v1`;
const shell = new URL("index.html", scope).href;
const engine =
  "https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js";
const files = [
  "index.html",
  "obstacles.js",
  "manifest.webmanifest",
  "icons/icon-192.png",
  "icons/icon-512.png",
].map((path) => new URL(path, scope).href);

self.addEventListener("install", (event) => {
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
  const appEntry =
    navigation &&
    (url.pathname === new URL(scope).pathname ||
      url.pathname === new URL(shell).pathname);
  if (!appEntry && request.url !== engine && !files.includes(request.url))
    return;
  event.respondWith(
    caches
      .open(cacheName)
      .then(
        async (cache) =>
          (await cache.match(appEntry ? shell : request)) || fetch(request),
      ),
  );
});
