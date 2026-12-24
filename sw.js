// عامل الخدمة: يفتح التطبيق بلا إنترنت، ويبقي كل الملفات من نسخة واحدة
// أداة البناء تضع رقم النسخة. كل نسخة لها مخزن كامل: يُحفظ كله أو لا يُحفظ، ثم يُحذف القديم
const BUILD = "20261224115330";
const FILES = ["app/app.js", "app/app.css"];
const STATIC = ["./", "index.html", "lib/qrcode.js", "logo.svg", "manifest.webmanifest", "icon-180.png", "icon-512.png"];
const CACHE = "nizam-" + BUILD;
self.addEventListener("install", e => {
  self.skipWaiting();
  const urls = [...STATIC, ...FILES.map(f => f + "?v=" + BUILD)];
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(urls.map(u => new Request(u, { cache: "reload" })))));
});
self.addEventListener("activate", e =>
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim()))
);
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  const v = u.searchParams.get("v"), open = () => caches.open(CACHE);
  // ملف من هذه النسخة: لا يتغيّر أبداً، فيُفتح من المخزن مباشرة
  if (v === BUILD) return e.respondWith(open().then(c => c.match(e.request)).then(r => r || fetch(e.request)));
  // ملف من نسخة أخرى: من الشبكة فقط، حتى لا تختلط نسختان
  if (v) return e.respondWith(fetch(e.request));
  // الباقي: الأحدث من الشبكة، والمحفوظ عند انقطاع الإنترنت
  e.respondWith(fetch(e.request, { cache: "no-store" }).catch(() => open().then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || Response.error())));
});
