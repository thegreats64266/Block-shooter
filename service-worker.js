const CACHE = "block-shooter-v1";
const FILES = ["./", "./index.html", "./styles.css", "./script.js", "./manifest.json", "./icon-512.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)));
});

self.addEventListener("fetch", (e) => {
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request)));
});
