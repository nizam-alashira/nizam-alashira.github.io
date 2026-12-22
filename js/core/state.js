// حالة الجلسة (S): المستخدم والعضو والإعدادات والسنة والصلاحيات
import { DEFAULT_SETTINGS } from "./constants.js";
import { ask, toast } from "./dialogs.js";
import { PAGE_CACHE, db, doc, setDoc } from "./firebase.js";
import { render } from "./navigation.js";
import { toEnDigits } from "./utils.js";

export const S = { user: null, profile: null, member: null, settings: DEFAULT_SETTINGS, tab: "home" };
export const monthKey = (m, y = viewYear()) => `${y}-${String(m).padStart(2, "0")}`;
// يشتغل لسنين بدون تدخل: السنة الفعّالة = الأكبر بين سنة الإعدادات والسنة الحالية، وتتقدم لحالها كل سنة
// المتابعة لكل سنة لحال: من يناير لديسمبر حسب السنة الحالية
export const activeYear = () => new Date().getFullYear();
// أنواع الأشهر لكل سنة (من خطة العشيرة)، وتقدر الإدارة تعدّلها من الإعدادات
const PLAN_TYPES = {
  2026: ["توقف", "توقف", "توقف", "توقف", "توقف", "توقف", "توقف", "توقف", "توقف", "توقف", "توقف", "مؤتمر"],
  2027: ["لقاء", "نشاط", "لقاء", "لقاء", "نشاط", "توقف", "لقاء", "لقاء", "لقاء", "نشاط", "لقاء", "مؤتمر"],
  2028: ["لقاء", "لقاء", "نشاط", "لقاء", "نشاط", "توقف", "لقاء", "لقاء", "لقاء", "نشاط", "لقاء", "مؤتمر"],
};
export const MTYPES = ["لقاء", "نشاط", "مؤتمر", "توقف", "ملغى"];
export const OFF = t => t === "توقف" || t === "ملغى";
export const typesFor = y => S.settings.monthTypesByYear?.[y] || PLAN_TYPES[y] || S.settings.monthTypes;
export const MT = () => typesFor(viewYear());
export const viewYear = () => S.year || activeYear();
// السنوات المتاحة للقيادة: من أول سنة لسنتين قدام (عشان تجهّزوا السنة الجاية)
export const allYears = () => {
  const a = [];
  for (let y = Math.min(+S.settings.firstYear || activeYear(), activeYear()); y <= Math.max(activeYear() + 2, 2028, +S.settings.lastYear || 0); y++)
    a.push(y);
  return a;
};
// إضافة سنة جديدة (مدير النظام): أنواع أشهرها تنسخ من السنة اللي قبلها، وبتقدر تعدّلها من الإعدادات
async function addYear() {
  const ny = allYears().at(-1) + 1;
  if (!(await ask(`إضافة سنة ${ny}؟ ستصبح متاحة في الخطة والحضور والرسوم، وأنواع أشهرها منسوخة من ${ny - 1}.`, "إضافة"))) return;
  const ns = { ...S.settings, lastYear: ny, monthTypesByYear: { ...(S.settings.monthTypesByYear || {}), [ny]: [...typesFor(ny - 1)] } };
  try {
    await setDoc(doc(db, "settings", "main"), ns);
    S.settings = { ...DEFAULT_SETTINGS, ...ns };
    S.year = ny;
    S.tyear = ny;
    PAGE_CACHE.clear();
    toast(`أُضيفت سنة ${ny}`);
    render();
  } catch (e) {
    toast("تعذّر الحفظ: " + e.message);
  }
}
// اختيار السنة للقيادة فقط؛ العضو بيشوف السنة الحالية فقط
export const yearPick = () =>
  !anyRole()
    ? ""
    : `<div class="ypick"><label for="yr-pick">السنة</label><select id="yr-pick">${allYears()
        .slice()
        .reverse()
        .map(y => `<option ${y === viewYear() ? "selected" : ""}>${y}</option>`)
        .join("")}</select>${has("admin") ? '<button class="btn sm soft" data-addyear>+ سنة جديدة</button>' : ""}</div>`;
export const has = r => !!S.profile && (S.profile.roles || []).some(x => x === r || x === "admin");
export const isStaff = () =>
  ["admin", "attendance", "finance", "secretary", "media", "training", "senior", "custody"].some(r => (S.profile?.roles || []).includes(r));
export const anyRole = () => (S.profile?.roles || []).length > 0;
export const myName = () => (S.member?.name || S.profile?.name || "").trim();
export const initial = () => (myName() || "؟").charAt(0);

// يُستدعى مرة واحدة من main.js بعد تحميل كل الملفات
export function init() {
  document.addEventListener(
    "input",
    e => {
      const t = e.target;
      if (t.tagName !== "INPUT" || !/^(text|tel|search|password|email|)$/.test(t.type)) return;
      const v = t.value,
        n = toEnDigits(v);
      if (v === n) return;
      const p = t.selectionStart;
      t.value = n;
      try {
        t.setSelectionRange(p, p);
      } catch (_) {}
    },
    true,
  );
  // خانات الأرقام بتصير نصية بلوحة أرقام، لأن خانة «number» بالمتصفح بترفض الأرقام العربية
  document.addEventListener(
    "focusin",
    e => {
      const t = e.target;
      if (t.tagName === "INPUT" && t.type === "number") {
        t.type = "text";
        t.inputMode = "decimal";
        t.dir = "ltr";
      }
    },
    true,
  );
  document.addEventListener("click", e => {
    if (e.target.closest?.("[data-addyear]")) addYear();
  });
  document.addEventListener("change", e => {
    if (e.target.id === "yr-pick" || e.target.id === "rec-y") {
      S.year = +e.target.value;
      render();
    }
  });
}
