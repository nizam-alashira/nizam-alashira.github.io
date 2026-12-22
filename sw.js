// عامل الخدمة: يجلب أحدث نسخة من الشبكة دائماً (بدون ذاكرة المتصفح)،
// ويستخدم النسخة المحفوظة فقط عند انقطاع الإنترنت.
const CACHE = "nizam-shell";
const SHELL = ["./", "index.html", "config.js", "i18n.js", "lib/qrcode.js", "logo.svg", "manifest.webmanifest", "icon-180.png", "icon-512.png"];
self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: "reload" })))).catch(() => {})); });
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: "no-store" }).then(r => {
    if (r.ok && !u.pathname.endsWith("version.json")) { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
