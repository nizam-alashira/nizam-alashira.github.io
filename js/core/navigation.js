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
import { $, countUp, esc, greet } from "./utils.js";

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
          `<button data-tab="${k}" aria-label="${l}">${ICONS[k]}<b>${l}</b>${k === "ann" ? '<span class="tbdg hidden" id="ann-bdg" data-notr></span>' : k === "rec" ? '<span class="tbdg hidden" id="rec-bdg" data-notr></span>' : ""}</button>`,
      )
      .join("") + '<i class="pillbg" aria-hidden="true"></i>';
  $("#tabs")
    .querySelectorAll("button")
    .forEach(b => (b.onclick = () => go(b.dataset.tab)));
}
// التنقل عبر العنوان (#lead/fees) ليعمل زر الرجوع في الجوال
export function go(tab, sub) {
  const h = "#" + tab + (sub ? "/" + sub : "");
  if (location.hash === h) render();
  else location.hash = h;
}
// الحبّة الحمراء تنزلق إلى التبويب المفتوح (تُعاد الحسبة أثناء تمدّد الاسم)
function movePill() {
  const n = $("#tabs"),
    p = n?.querySelector(".pillbg"),
    b = n?.querySelector("button.on");
  if (p) p.style.opacity = b ? "1" : "0";
  if (!p || !b) return;
  const step = () => {
    p.style.left = b.offsetLeft + "px";
    p.style.width = b.offsetWidth + "px";
  };
  p.style.transition = p.offsetWidth ? "" : "none";
  step();
  cancelAnimationFrame(S.pillRaf);
  const t0 = performance.now();
  const run = () => {
    step();
    if (performance.now() - t0 < 520) S.pillRaf = requestAnimationFrame(run);
  };
  S.pillRaf = requestAnimationFrame(run);
}
const TAB_ORDER = ["home", "rec", "clan", "ann", "lead"];
export function render() {
  closeUM();
  S.inner = S.hold = S.asking = false;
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
  $("#tabs")
    .querySelectorAll("button")
    .forEach(b => b.classList.toggle("on", b.dataset.tab === tab));
  const inner = !!sub || tab === "account";
  $("#main").classList.toggle("inner", inner);
  $("#b-back").classList.toggle("hidden", !inner);
  $("#h-logo").classList.toggle("hidden", inner);
  $("#main").classList.toggle("t-ann", tab === "ann");
  $("#app").classList.toggle("isin", inner);
  $("#h-title").textContent = tab === "home" ? myName().split(" ")[0] || "نظام العشيرة" : TITLES[sub || tab] || "نظام العشيرة";
  $("#h-title").toggleAttribute("data-notr", tab === "home");
  $("#h-sub").textContent = inner ? "" : tab === "home" ? greet() : tab === "rec" ? `سنة ${viewYear()}` : "عشيرة الجوالة";
  movePill();
  // عرض فوري: آخر نسخة من الصفحة تظهر على طول، والبيانات الجديدة بتتحدّث بالخلفية
  const main = $("#main");
  const was = TAB_ORDER.indexOf(S.lastTab),
    at = TAB_ORDER.indexOf(tab);
  main.style.setProperty("--dx", (was < 0 || was === at ? 0 : (at > was ? -1 : 1) * (document.dir === "ltr" ? -34 : 34)) + "px");
  S.lastTab = tab;
  const key = location.hash || "#home",
    first = !S.opened.has(key);
  S.opened.add(key);
  clearTimeout(S.enterT);
  main.classList.remove("enter");
  void main.offsetWidth;
  main.classList.add("enter");
  main.innerHTML = '<div class="sk"><i></i><i></i><i class="s"></i><i></i></div>';
  window.scrollTo(0, 0);
  const token = ++S.renderToken;
  checkVer()
    .then(() => ({ home: viewHome, rec: viewRecord, clan: viewClan, ann: viewAnnouncements, lead: viewLead, account: viewAccount })[tab](sub))
    .then(() => {
      if (token !== S.renderToken) return;
      main.classList.remove("stale");
      if (first) countUp(main);
      S.enterT = setTimeout(() => main.classList.remove("enter"), first ? 1900 : 700);
    })
    .catch(e => {
      if (token !== S.renderToken) return;
      main.classList.remove("stale");
      main.innerHTML = `<div class="card"><p class="msg err">تعذّر التحميل: ${esc(e.message)}</p></div>`;
    });
}
export const backBtn = () => "";

// يُستدعى مرة واحدة من main.js بعد تحميل كل الملفات
export function init() {
  addEventListener("hashchange", () => {
    if (S.user && !$("#app").classList.contains("hidden") && !S.guard?.()) render(); // guard: صفحة فيها تعديلات غير محفوظة
  });
  addEventListener("beforeunload", e => S.unsaved?.() && e.preventDefault());
  S.renderToken = 0;
  addEventListener("resize", () => movePill());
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
