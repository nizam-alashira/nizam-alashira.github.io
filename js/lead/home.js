// تبويب القيادة: القائمة وفتح الصفحات
import { refreshMyRoles } from "../auth/session.js";
import { MONTHS, ROLES } from "../core/constants.js";
import { db, doc, getDoc } from "../core/firebase.js";
import { ICONS, topo } from "../core/icons.js";
import { go } from "../core/navigation.js";
import { S, has, initial, isStaff, monthKey, myName } from "../core/state.js";
import { $, esc, wide } from "../core/utils.js";
import { activatedCount, allMembers } from "../shared/data.js";
import { pendingList } from "../shared/events.js";
import { fl } from "../shared/foulard.js";
import { appsTodo, trialOver } from "../shared/interviews.js";
import { backfillStatus } from "./applications.js";
import { viewDash } from "./dashboard.js";
import { LEAD } from "./registry.js";

// مدير المسابقات بلا دور آخر: قسمه فقط
export const isLead = () => isStaff() || (S.profile.roles || []).includes("follower");
// صفحات القيادة حسب الصلاحيات: للقائمة هنا وللقائمة الجانبية
export function leadGroups() {
  const lead = isLead();
  return [
    [
      "المتابعة",
      [
        has("attendance") && ["attendance", "الحضور والغياب", "المسح والتسجيل والتأكيد"],
        (has("attendance") || has("training") || has("finance")) && ["meetings", "اللقاءات والأنشطة", "المواعيد والتسجيل والردود"],
        lead && ["overview", "المتابعة", !isStaff() && S.profile.followRaht ? "التزام رهطك والتنبيهات" : "التزام الأعضاء والتنبيهات"],
        isStaff() && ["report", "التقرير الشهري", "ملخّص الشهر بصورة جاهزة للمشاركة"],
        lead && ["notes", "الملاحظات", "ملاحظة على عضو"],
        lead && ["skills", "دليل المهارات", "من يملك كل مهارة"],
      ],
    ],
    ["الأعضاء", [has("secretary") && ["apps", "طلبات الانتساب", "المراجعة والمقابلات"], lead && ["members", "الأعضاء", "صفحة كل عضو: بياناته وحضوره ورسومه"]]],
    [
      "المالية",
      [
        (has("finance") || has("senior") || (!!S.profile.followRaht && (S.profile.roles || []).includes("follower"))) && [
          "fees",
          "رسوم الأعضاء",
          has("finance") ? "الدفعات والمتبقي ومطالبة الأعضاء" : "المتبقي ومطالبة الأعضاء",
        ],
        has("finance") && ["fund", "صندوق العشيرة", "الوارد والصادر والرصيد"],
        has("custody") && ["custody", "العهدة", "أدوات العشيرة ومن استلمها"],
      ],
    ],
    [
      "المحتوى",
      [
        has("media") && ["announce", "الإعلانات", "نشر إعلان جديد"],
        has("training") && ["plan", "الخطة", "خطة اللقاءات والأنشطة"],
        has("training") && ["tasks", "التكاليف", "محاور كل لقاء وتكاليفه ومن أتمّها"],
        has("comps") && ["comps", "المسابقات", "الإنشاء والمعايير والمتابعة والترتيب"],
      ],
    ],
    ["الإدارة", [has("admin") && ["roles", "الأدوار", "توزيع الصلاحيات"], has("admin") && ["settings", "الإعدادات", "الرسوم والرهوط وأنواع الأشهر"]]],
  ]
    .map(([t, items]) => [t, items.filter(Boolean)])
    .filter(([, items]) => items.length);
}
export async function viewLead(sub) {
  if (!sub) refreshMyRoles();
  if (sub) return LEAD[sub]();
  const lead = isLead(),
    groups = leadGroups();
  if (wide() && lead) return viewDash();
  const first = myName().split(" ")[0] || "";
  $("#main").innerHTML = `
  <div class="lhero">${topo(40, 20, 0.11)}<div class="acc-head"><span class="av" data-notr>${esc(initial())}</span><div style="min-width:0">
    <p class="hi">أهلاً <span data-notr>${esc(first)}</span></p>
    <div class="chips" style="margin-top:4px">${(S.profile.roles || []).map(r => `<span class="pill">${esc(ROLES[r]?.t || r)}</span>`).join("")}</div></div>${fl(S.member || {}, 38, "on end")}</div>
    <div class="qk" id="lq"></div></div>
  ${groups.map(([t, items]) => `<p class="grp">${t}</p><div class="card lmenu">${items.map(([k, ti, d]) => `<button class="lrow" data-sub="${k}"><span class="ic">${ICONS[k]}</span><span class="tx"><b>${ti}</b><small>${d}</small></span><span class="bdg hidden" data-bdg="${k}"></span>${ICONS.chev}</button>`).join("")}</div>`).join("")}`;
  $("#main")
    .querySelectorAll("[data-sub]")
    .forEach(b => (b.onclick = () => go("lead", b.dataset.sub)));
  if (has("secretary")) backfillStatus().catch(() => {});
  // أرقام سريعة
  const q = [];
  const mm = new Date().getMonth() + 1;
  try {
    const [mem, apps, meet] = await Promise.all([
      isStaff() || S.profile.followRaht ? allMembers() : Promise.resolve(null),
      has("secretary") ? appsTodo() : Promise.resolve(null),
      getDoc(doc(db, "attendance", monthKey(mm))).catch(() => null),
    ]);
    if (mem) {
      q.push([mem.length, "الأعضاء المضافون"]);
      q.push([await activatedCount(mem), "الحسابات المفعّلة"]);
    }
    if (apps) {
      const n = apps.all + (mem || []).filter(trialOver).length;
      q.push([apps.news, "طلبات جديدة"]);
      const b = $('[data-bdg="apps"]');
      if (b && n) {
        b.textContent = n;
        b.classList.remove("hidden");
      }
    }
    const md = meet?.exists?.() ? meet.data() : null;
    if (lead) q.push([md?.date ? `<span dir="ltr">${md.date.slice(5).split("-").reverse().join("/")}</span>` : "—", `لقاء ${MONTHS[mm - 1]}`]);
  } catch (e) {}
  if (has("attendance"))
    pendingList()
      .then(l => {
        const b = $('[data-bdg="attendance"]');
        if (b && l.length) {
          b.textContent = l.length;
          b.classList.remove("hidden");
        }
      })
      .catch(() => {});
  if ($("#lq")) $("#lq").innerHTML = q.map(([v, l]) => `<div><b>${v}</b><span>${l}</span></div>`).join("");
}

// يُستدعى مرة واحدة من main.js بعد تحميل كل الملفات
export function init() {
  window.__go = (t, s) => go(t, s);
}
