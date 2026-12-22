// حقول المهارات
import { $, esc } from "../core/utils.js";

// المهارات (من فورم الانتساب)؛ «أخرى» تفتح خانة لكتابتها
export const SKILLS = [
  "تصميم",
  "تصوير",
  "مونتاج",
  "تقديم وإلقاء",
  "كتابة",
  "برمجة",
  "إسعاف",
  "طهي خلوي",
  "ريادة وحبال",
  "تنظيم فعاليات",
  "لغات",
  "رياضة",
  "إنشاد",
];
export function skillField(id, value = "", required = true) {
  const other = value && !SKILLS.includes(value);
  return `<select id="${id}" data-skill>${`<option value="">${required ? "— اختر المهارة —" : "— لا يوجد —"}</option>`}${SKILLS.map(k => `<option value="${k}" ${value === k ? "selected" : ""}>${k}</option>`).join("")}<option value="أخرى" ${other ? "selected" : ""}>أخرى</option></select>
  <input id="${id}-o" class="${other ? "" : "hidden"}" placeholder="اكتب المهارة" style="margin-top:8px" value="${other ? esc(value) : ""}">`;
}
export function getSkill(id) {
  const v = $("#" + id).value;
  return v === "أخرى" ? $("#" + id + "-o").value.trim() : v;
}
