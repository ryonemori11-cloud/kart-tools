// 圏外でも起動できるように、ツール一式をiPhone/PCの中に保存しておく
// ツールを更新したら VERSION の数字を1つ上げてください（古い保存分が入れ替わります）
const VERSION = 41;
const CACHE = "kart-tools-v" + VERSION;
const FILES = [
  "./", "./index.html", "./setup-note.html", "./logger-compare-v3.html",
  "./setup-note.webmanifest", "./logger.webmanifest",
  "./icon-setup-180.png", "./icon-setup-192.png", "./icon-setup-512.png",
  "./icon-logger-180.png", "./icon-logger-192.png", "./icon-logger-512.png",
];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("kart-tools-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// 保存済みのものをすぐ出し、電波があれば裏で新しい版を取ってくる（次に開いた時に反映）
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;   // 天気など外部の通信はそのまま
  if (url.pathname.endsWith("/inbox.json")) return;    // リザルトの受け取り口は保存せず毎回取りに行く
  // 文字読み取りの部品（大きいので版が変わっても残し、一度取ったら取り直さない）
  if (url.pathname.includes("/ocr/")){
    e.respondWith((async () => {
      const c = await caches.open("ocr-parts-v1"), key = url.origin + url.pathname;
      const hit = await c.match(key); if (hit) return hit;
      const r = await fetch(req); if (r && r.ok) c.put(key, r.clone()); return r;
    })());
    return;
  }
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const key = url.origin + url.pathname;
    const hit = await cache.match(key);
    const net = fetch(req).then(r => { if (r && r.ok) cache.put(key, r.clone()); return r; }).catch(() => null);
    if (hit){ e.waitUntil(net); return hit; }
    const r = await net;
    if (r) return r;
    if (req.mode === "navigate") return (await cache.match(url.origin + url.pathname.replace(/[^/]*$/, "") + "index.html")) || Response.error();
    return Response.error();
  })());
});
