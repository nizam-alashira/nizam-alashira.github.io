// الرهوط ومجلس القيادة وقادة المجموعة، وتجميع الأعضاء
import { RANKS, ROLES } from "../core/constants.js";
import { S } from "../core/state.js";
import { esc } from "../core/utils.js";

export const rankTag = (m, missing) =>
  m?.rank ? `<span class="rk rk-${RANKS.indexOf(m.rank)}">${esc(rankName(m))}</span>` : missing ? '<span class="rk rk-x">بدون صفة</span>' : "";
// حالة رقم العضوية (عامة بالرقم فقط): new = لم يُفعّل، active = مفعّل، reset = أعاد أمين السر تعيينه
// الصفة هي الأساس: «رائد رهط» = متابعة رهطه، «رائد أكبر» = الرائد الأكبر. باقي الأدوار من صفحة الأدوار
export const RANK_ROLES = ["follower", "senior"];
export const rankRoles = m => (m?.rank === "رائد رهط" && m.raht ? ["follower"] : m?.rank === "رائد أكبر" ? ["senior"] : []);
export function applyRankRoles() {
  S.profile.roles = [...(S.profile.roles || []).filter(r => !RANK_ROLES.includes(r)), ...rankRoles(S.member)];
  S.profile.followRaht = S.profile.roles.includes("follower") ? S.member.raht : "";
}
// سطور البطاقة: الصفة (مع الرهط لأفراد الرهط ورواده)، وتحتها مهام القائد. بدون «مدير النظام» وبدون حالة العضوية
export const cardLine1 = m => {
  const rk = rankName(m);
  const withRaht = m?.rank !== "رائد أكبر";
  return [rk, withRaht ? m?.raht || "" : ""].filter(Boolean).join(" · ") || "عشيرة الجوالة";
};
export const cardLine2 = roles =>
  (roles || [])
    .filter(r => !["admin", "follower", "senior"].includes(r))
    .map(r => ROLES[r]?.t || r)
    .join(" · ");
// سطر «الرهط · الحالة» بدون فاصل زايد، والقائد بتنكتب صفته مكان الرهط
export const subLine = m => [(m?.rank !== "رائد أكبر" && m?.raht) || rankName(m), m?.status || ""].filter(Boolean).map(esc).join(" · ");
// القادة والرائد الأكبر بمجموعة لحالهم، فما بيأثروا على نسبة التزام الرهوط
// ثلاث مجموعات: المجلس (إله دور أو رائد أكبر)، الرهوط (كل اللي إله رهط)، قادة المجموعة (قائد بلا دور وبلا رهط)
export const COUNCIL = "مجلس قيادة الجوالة",
  GROUP_LEADERS = "قادة المجموعة",
  NO_RAHT = "بدون رهط";
const LEAD_GROUP = COUNCIL;
// الصفة تحدد الفولار، والرهط يحدد مع من يُحسب، والدور صلاحيات فقط. القائد يُختار له: مجلس الجوالة أو قادة المجموعة
// (القادة المضافون قبل هذا الاختيار: من كان له دور فهو في المجلس، إلى أن تُراجع صفحته)
export const LEADS = ["مجلس قيادة الجوالة", "قادة المجموعة"];
export const leadOf = m => (m?.rank !== "قائد" ? "" : LEADS.includes(m.lead) ? m.lead : m.council === true ? LEADS[0] : LEADS[1]);
const isCouncil = m => m?.rank === "رائد أكبر" || leadOf(m) === LEADS[0];
export const groupKey = m => (m?.rank === "رائد أكبر" ? COUNCIL : m?.raht ? m.raht : leadOf(m) || NO_RAHT);
export const rankName = m => (m?.rank === "قائد" ? (leadOf(m) === LEADS[0] ? "قائد في مجلس الجوالة" : "قائد مجموعة") : m?.rank || "");
// قائمة تصفية موحّدة: الكل، ثم كل رهط باسمه، ثم مجلس قيادة الجوالة، ثم قادة المجموعة
export const groupOpts = list =>
  `<option value="">كل الأعضاء</option>${[...(S.settings.rahts || []), COUNCIL, GROUP_LEADERS, ...(list.some(m => groupKey(m) === NO_RAHT) ? [NO_RAHT] : [])].map(k => `<option value="${esc(k)}">${esc(k)}</option>`).join("")}`;
export const isRahtGroup = k => (S.settings.rahts || []).includes(k);
export function groupByRaht(list) {
  const g = {};
  S.settings.rahts.forEach(r => (g[r] = []));
  const extra = { [NO_RAHT]: [], [GROUP_LEADERS]: [], [COUNCIL]: [] };
  list.forEach(m => {
    const k = groupKey(m);
    (g[k] || extra[k] || (g[k] = [])).push(m);
  });
  Object.entries(extra).forEach(([k, l]) => {
    if (l.length) g[k] = l;
  });
  return g;
}
