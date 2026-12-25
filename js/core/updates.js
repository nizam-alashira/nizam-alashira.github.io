// التحديث التلقائي عند نزول نسخة جديدة
import { PAGE_CACHE } from "./firebase.js";
import { render } from "./navigation.js";
import { S } from "./state.js";

// كل نسخة لها رقم (BUILD)؛ الموقع يقارنه بملف version.json على السيرفر.
const BUILD = __BUILD__;
const busy = () => {
  const a = document.activeElement;
  return !!(a && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && a.value) || !!document.querySelector("#reader:not(.hidden)");
};
let shownBar = false;
// لما ترجع للتطبيق بعد ما كان بالخلفية، الصفحة بتتحدّث لحالها (إذا ما في نافذة مفتوحة أو كتابة)
let hiddenAt = 0;
async function checkUpdate(onOpen = false) {
  try {
    const r = await fetch("version.json?t=" + Date.now(), { cache: "no-store" });
    if (!r.ok) return;
    const v = (await r.json()).build;
    if (!v || v === BUILD) return;
    // نعيد التحميل مرة واحدة فقط لكل نسخة، حتى لا يتكرر لو تأخر وصول النسخة الجديدة
    let tried = "";
    try {
      tried = sessionStorage.getItem("nz_upd") || "";
    } catch (e) {}
    if (onOpen && !busy() && tried !== v) {
      try {
        sessionStorage.setItem("nz_upd", v);
      } catch (e) {}
      return location.reload();
    }
    if (shownBar) return;
    shownBar = true;
    const bar = document.createElement("div");
    bar.className = "upd";
    bar.innerHTML = '<span>يتوفر تحديث جديد للموقع</span><button class="btn sm">تحديث</button>';
    bar.querySelector("button").onclick = () => location.reload();
    document.body.append(bar);
  } catch (e) {}
}

// يُستدعى مرة واحدة من main.js بعد تحميل كل الملفات
export function init() {
  if ("serviceWorker" in navigator)
    navigator.serviceWorker
      .register("sw.js", { updateViaCache: "none" })
      .then(r => {
        r.update().catch(() => {});
      })
      .catch(() => {});
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      hiddenAt = Date.now();
      return;
    }
    if (S.user && hiddenAt && Date.now() - hiddenAt > 20000 && !busy() && !document.querySelector(".mdl") && !S.inner) {
      PAGE_CACHE.clear();
      render({ quiet: true });
    }
  });
  checkUpdate(true);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") checkUpdate(true);
  });
  setInterval(() => checkUpdate(false), 5 * 60 * 1000);
}
