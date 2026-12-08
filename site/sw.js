/* まちかどカーショップ物語：オフライン用サービスワーカー
   ゲームを更新したら CACHE_VERSION の数字を1つ上げてからアップロードしてください。 */
const CACHE_VERSION = "mcs-v9-3";
const CORE = ["./", "./index.html", "./manifest.webmanifest", "./icons/icon-192.png", "./icons/icon-512.png", "./privacy.html"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE_VERSION).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE_VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // 外部（フォントなど）はブラウザに任せる
  if (req.mode === "navigate") {
    // ページ本体：ネット優先（更新をすぐ反映）、つながらなければ保存版
    e.respondWith(fetch(req).then(res => { const copy = res.clone(); caches.open(CACHE_VERSION).then(c => c.put("./index.html", copy)); return res; })
      .catch(() => caches.match("./index.html")));
    return;
  }
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => { const copy = res.clone(); caches.open(CACHE_VERSION).then(c => c.put(req, copy)); return res; })));
});
