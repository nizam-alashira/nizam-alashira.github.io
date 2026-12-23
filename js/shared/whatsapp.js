// رسائل واتساب الجاهزة
import { S, myName } from "../core/state.js";

// رسالة بيانات التفعيل للعضو الجديد
export const activationMsg = (m, num) =>
  `السلام عليكم ${(m.name || "").split(" ")[0]}،\nأهلاً بك في عشيرة الجوالة – مجموعة الوفاق الكشفية\n\nرقم عضويتك: *${num}*\n\nفعّل حسابك من هنا:\n${location.origin}\nاختر «تفعيل حسابي»، واكتب رقم عضويتك ورقم هاتفك وتاريخ ميلادك ورقمك الوطني، ثم اختر كلمة سر.\n\nأخوك،\n${myName()}\nأمين السر – عشيرة الجوالة`;
// رسالة المطالبة المالية: قالب ثابت، وصيغته وتوقيعه حسب صفة المرسل
export const waPhone = p => {
  let d = String(p || "").replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.startsWith("962")) return d.length === 12 ? d : "";
  if (d.startsWith("0")) d = d.slice(1);
  return d.length === 9 && d.startsWith("7") ? "962" + d : "";
};
export function claimText(m, mo, as) {
  const first = (m.name || "").split(" ")[0];
  const me = myName();
  const amt = v => `${(+v || 0).toLocaleString("en-US", { maximumFractionDigits: 2 })} د.أ`;
  const head =
    mo === "join"
      ? `السلام عليكم ${first}،\nتحية كشفية طيبة، وأهلاً بك في عشيرة الجوالة\n\n*مطالبة مالية – رسوم الانتساب*\nقيمة رسوم الانتساب للأعضاء الجدد: *${amt(S.settings.joinFee)}* (تُدفع مرة واحدة)\n\n`
      : `السلام عليكم ${first}،\nتحية كشفية طيبة\n\n*مطالبة مالية – رسوم شهر ${+mo.slice(5)} من سنة ${mo.slice(0, 4)}*\nقيمة الاشتراك الشهري: *${amt(S.settings.monthlyFee)}*\n\n`;
  const tail =
    {
      finance: `نرجو التكرم بتسديدها لقائد المالية في أقرب لقاء.\nشاكرين التزامك.\n\nمع التحية،\n${me}\nقائد المالية – عشيرة الجوالة\nمجموعة الوفاق الكشفية`,
      senior: `نرجو تسديدها لقائد المالية في أقرب فرصة، فالتزامك يصنع فرقاً للعشيرة كلها.\n\nأخوك،\n${me}\nالرائد الأكبر – عشيرة الجوالة`,
      follower: `نرجو تسديدها لقائد المالية في أقرب لقاء، وإن كان لديك أي ظرف فتواصل معي لنتفاهم.\n\nأخوك،\n${me}\nرائد ${S.profile.followRaht || "الرهط"} – عشيرة الجوالة`,
    }[as] || "";
  return head + tail;
}
