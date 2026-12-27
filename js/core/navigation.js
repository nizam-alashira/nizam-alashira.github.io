// التبويبات والتنقل بين الصفحات (render وgo)
import { viewLead } from "../lead/home.js";
import { closeUM, viewAccount } from "../member/account.js";
import { viewAnnouncements } from "../member/announcements.js";
import { viewClan } from "../member/clan.js";
import { viewHome } from "../member/home.js";
import { viewRecord } from "../member/record.js";
import { checkVer } from "./firebase.js";
import { ICONS } from "./icons.js";
import { S, anyRole, myName, viewYear } from "./state.js";
import { hold, ready, reveal } from "./page.js";
import { buildSide, markSide } from "./sidebar.js";
import { $, WIDE, calm, countUp, esc, greet } from "./utils.js";

export const goBtn = (view, label, num) => `<button class="btn ghost" data-go="${view}" ${num ? `data-num="${esc(num)}"` : ""}>${label}</button>`;
export const TITLES = {
  home: "بطاقتي",
  rec: "سجلي",
  clan: "العشيرة",
  ann: "الإعلانات",
  lead: "القيادة",
  account: "حسابي",
  attendance: "الحضور والغياب",
  fees: "رسوم الأعضاء",
  fund: "صندوق العشيرة",
  apps: "طلبات الانتساب",
  members: "الأعضاء",
  announce: "نشر إعلان",
  backup: "النسخ الاحتياطي",
  report: "التقرير الشهري",
  plan: "خطة العشيرة",
  tasks: "التكاليف",
  skills: "دليل المهارات",
  custody: "العهدة",
  overview: "المتابعة",
  meetings: "اللقاءات والأنشطة",
  notes: "الملاحظات",
  roles: "الأدوار",
  settings: "الإعدادات",
  audit: "سجل العمليات",
  comps: "المسابقات",
};
// بوصلة صغيرة داخل الزر، تظهر إذا تأخرت الصفحة
export const NEEDLE =
  '<svg class="cpn" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><g><path d="M12 4.6l2.3 7.4H9.7z"/><path d="M12 19.4l2.3-7.4H9.7z" opacity=".55"/></g></svg>';
export function buildTabs() {
  const t = [
    ["home", "بطاقتي"],
    ["rec", "سجلي"],
    ["clan", "العشيرة"],
    ["ann", "الإعلانات"],
  ];
  if (anyRole()) t.push(["lead", "القيادة"]);
  $("#tabs").innerHTML =
    t
      .map(
        ([k, l]) =>
          `<button data-tab="${k}" aria-label="${l}"><span class="ti">${ICONS[k]}${NEEDLE}</span><b>${l}</b>${k === "ann" ? '<span class="tbdg hidden" id="ann-bdg" data-notr></span>' : k === "rec" ? '<span class="tbdg hidden" id="rec-bdg" data-notr></span>' : ""}</button>`,
      )
      .join("") + '<i class="pillbg" aria-hidden="true"></i>';
  $("#tabs")
    .querySelectorAll("button")
    .forEach(b => (b.onclick = () => go(b.dataset.tab)));
  $("#tabs").querySelector(`[data-tab="${S.tab}"]`)?.classList.add("on");
  fitPill();
  buildSide(t);
}
// التنقل عبر العنوان (#lead/fees) ليعمل زر الرجوع في الجوال
export function go(tab, sub) {
  const h = "#" + tab + (sub ? "/" + sub : "");
  if (location.hash === h) render();
  else location.hash = h;
}
// مكان الحبّة الحمراء تحت التبويب المفتوح
function fitPill() {
  const p = $("#tabs .pillbg"),
    b = $("#tabs button.on");
  if (!p) return;
  p.style.opacity = b ? "1" : "0";
  if (!b) return;
  p.style.left = b.offsetLeft + "px";
  p.style.width = b.offsetWidth + "px";
}
// التبويب الجديد: الأماكن النهائية تُحسب مرة واحدة، ثم ينزلق كل زر إليها باتجاه واحد
function movePill(tab) {
  const n = $("#tabs"),
    p = n.querySelector(".pillbg"),
    B = [...n.querySelectorAll("button")],
    now = B.find(b => b.classList.contains("on"));
  if (!p || (now?.dataset.tab || "") === (B.some(b => b.dataset.tab === tab) ? tab : "")) return fitPill();
  const x = b => b.querySelector(".ti").getBoundingClientRect().left,
    from = B.map(x),
    r = p.getBoundingClientRect(),
    base = n.getBoundingClientRect().left + n.clientLeft;
  S.pill?.forEach(a => a.cancel());
  S.pill = [];
  B.forEach(b => {
    b.classList.toggle("on", b.dataset.tab === tab);
    b.classList.remove("ld");
  });
  fitPill();
  if (calm()) return;
  const o = { duration: 420, easing: "cubic-bezier(.22,.8,.26,1)" },
    go = (e, k) => S.pill.push(e.animate(k, o));
  B.forEach((b, i) => go(b, [{ transform: `translateX(${from[i] - x(b)}px)` }, { transform: "none" }]));
  const on = n.querySelector("button.on");
  if (!on) return;
  if (now) go(p, [{ left: r.left - base + "px", width: r.width + "px" }, { left: p.style.left, width: p.style.width }]);
  go(on.querySelector("b"), [{ opacity: 0 }, { opacity: 0, offset: 0.25 }, { opacity: 1 }]);
}
// ما فتح القارئ أو كتبه لا يُستبدل بتحديث في الخلفية
const busy = () => S.inner || S.hold || S.touched || !!document.querySelector(".mdl,.tour") || /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName || "");
const TAB_ORDER = ["home", "rec", "clan", "ann", "lead"];
// quiet: تحديث الصفحة نفسها بلا حركة. تُرجع وعداً يكتمل عند ظهور الصفحة
export function render({ quiet = false } = {}) {
  closeUM();
  S.inner = S.hold = S.asking = S.touched = false;
  if (!history.state?.n) history.replaceState({ n: Date.now() }, ""); // ترتيب الصفحات، لمعرفة الرجوع من التقدم
  S.guard = S.unsaved = null;
  S.backFn = null;
  document.querySelectorAll(".mdl").forEach(x => x.remove());
  let [tab, sub] = (location.hash.slice(1) || "home").split("/");
  if (!(tab === "rec" || (tab === "lead" && ["overview", "attendance", "meetings", "fees", "plan", "tasks"].includes(sub)))) S.year = 0; // باقي الصفحات على السنة الحالية
  if (!["home", "rec", "clan", "ann", "lead", "account"].includes(tab) || (tab === "lead" && !anyRole())) {
    tab = "home";
    sub = undefined;
  }
  S.tab = tab;
  S.sub = sub;
  movePill(tab);
  markSide();
  const was = TAB_ORDER.indexOf(S.lastTab),
    at = TAB_ORDER.indexOf(tab),
    dx = was < 0 || at < 0 || was === at ? 0 : (at > was ? -1 : 1) * (document.dir === "ltr" ? -24 : 24);
  S.lastTab = tab;
  const key = location.hash || "#home",
    first = !S.opened.has(key),
    inner = !!sub || tab === "account";
  S.opened.add(key);
  // الصفحة الحالية تبقى ظاهرة حتى تجهز الجديدة
  const main = hold(false, () => {
    $("#app").classList.toggle("isin", inner);
    if (first && !quiet) {
      main.classList.add("enter");
      countUp(main);
      setTimeout(() => main.classList.remove("enter"), 1900);
    }
  });
  main.className = main.className.replace(/\bw-\S+/g, "").trim();
  main.classList.add("w-" + (sub || tab).replace(/_.*/, "")); // ترتيب كل صفحة على اللابتوب (css/desktop.css)
  main.classList.toggle("inner", inner);
  main.classList.toggle("t-ann", tab === "ann");
  $("#b-back").classList.toggle("hidden", !inner);
  $("#h-logo").classList.toggle("hidden", inner);
  $("#h-title").textContent = tab === "home" ? myName().split(" ")[0] || "نظام العشيرة" : TITLES[sub || tab] || "نظام العشيرة";
  $("#h-title").toggleAttribute("data-notr", tab === "home");
  $("#h-sub").textContent = inner ? "" : tab === "home" ? greet() : tab === "rec" ? `سنة ${viewYear()}` : "عشيرة الجوالة";
  const token = ++S.renderToken,
    view = { home: viewHome, rec: viewRecord, clan: viewClan, ann: viewAnnouncements, lead: viewLead, account: viewAccount }[tab];
  // التبويبات تظهر فوراً بآخر نسخة، ثم تتحدّث بهدوء إذا تغيّر شيء. الصفحات الداخلية (التسجيل والتعبئة) تتأكد من الخادم أولاً
  const check = checkVer(),
    fast = !sub && S.synced;
  if (fast) check.then(changed => changed && token === S.renderToken && !busy() && render({ quiet: true }));
  const work = (fast ? Promise.resolve() : check.then(() => (S.synced = true))).then(() => token === S.renderToken && view(sub));
  S.work = work; // تنتهي حين تكتمل كل بيانات الصفحة، ولو ظهرت قبلها
  return (S.ready = ready(work, sub ? 5000 : 1500)
    .catch(e => {
      if (token === S.renderToken) $("#main").innerHTML = `<div class="card"><p class="msg err">تعذّر التحميل: ${esc(e.message)}</p></div>`;
    })
    .then(() => {
      if (token !== S.renderToken) return S.ready;
      if ($("#main") === main) reveal({ dx, quiet }); // وإلا فُتحت صفحة داخلية وتظهر وحدها
    }));
}
export const backBtn = () => "";

// يُستدعى مرة واحدة من main.js بعد تحميل كل الملفات
export function init() {
  addEventListener("hashchange", () => {
    if (S.user && !$("#app").classList.contains("hidden") && !S.guard?.()) render(); // guard: صفحة فيها تعديلات غير محفوظة
  });
  addEventListener("beforeunload", e => S.unsaved?.() && e.preventDefault());
  S.renderToken = 0;
  addEventListener("resize", fitPill);
  // تكبير النافذة أو تدوير التابلت: ترتيب الصفحة يتغيّر، إلا إن كان يكتب
  WIDE.addEventListener("change", () => {
    S.touched = false;
    if (S.user && !$("#app").classList.contains("hidden") && !busy()) render({ quiet: true });
  });
  document.fonts?.ready.then(fitPill);
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  $("#app").addEventListener("pointerdown", e => e.target.closest("#main") && (S.touched = true), { passive: true });
  addEventListener("scroll", () => $("#app").classList.toggle("scr", scrollY > 6), { passive: true });
  S.opened = new Set();
  $("#b-back").onclick = () => {
    if (S.inner) {
      S.inner = false;
      if (S.backFn) {
        const f = S.backFn;
        S.backFn = null;
        return f();
      }
      if (S.sub === "fees" && S.feeBack) {
        $("#h-title").textContent = TITLES.fees;
        return S.feeBack();
      }
      return render();
    }
    if (history.length > 1) history.back();
    else go(S.sub ? S.tab : "home");
  };
}
