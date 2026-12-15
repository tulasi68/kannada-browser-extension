const CACHE_NAME = "accha-kannada-studio-v10";
self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    const indexUrl = new URL("../vocabulary.json", self.registration.scope);
    await cache.add(indexUrl.href);
    const response = await cache.match(indexUrl.href);
    const index = await response.json();
    const files = ["./", "./index.html", "./styles.css", "./app.js", "./proofreader.js", "./spelling-data.json", "./grammar-review.js", "./grammar-data.json", "./baraha-transliteration.js", "../trie_converter.js", ...index.shards.map(name => "../" + name)];
    await cache.addAll(files.map(path => new URL(path, self.registration.scope).href));
    await self.skipWaiting();
  })());
});
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith("accha-kannada-studio-") && key !== CACHE_NAME) await caches.delete(key);
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(event.request);
    if (cached) return cached;
    try {
      const response = await fetch(event.request);
      if (response.ok && new URL(event.request.url).origin === self.location.origin) cache.put(event.request, response.clone());
      return response;
    } catch (error) {
      return new Response("This resource is not available offline yet.", { status: 503, statusText: "Offline" });
    }
  })());
});
