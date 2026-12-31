// مقابلات الانتساب: الأسئلة والمعايير والحسابات المشتركة بين صفحة اللجنة وصفحة أمين السر
import { collection, db, getDocs, query, where } from "../core/firebase.js";
import { S } from "../core/state.js";
import { today } from "../core/utils.js";

export const IV_Q = [
  ["التعارف والدافع", 7, ["حدّثنا عن نفسك واهتماماتك.", "لماذا تريد الانضمام إلى العشيرة، ولماذا الآن؟", "ماذا تعرف عن الكشافة والجوالة؟ وهل لديك خبرة سابقة؟"]],
  ["الشخصية والمواقف", 7, ["حدّثنا عن مرة عملت فيها ضمن فريق. ماذا كان دورك؟", "إذا اختلفت مع عضو أو قائد، كيف تتصرف؟", "إذا تعب زميلك في منتصف المسير وأبطأ المجموعة، ماذا تفعل؟"]],
  [
    "الخدمة والالتزام",
    5,
    ["ماذا تعني لك خدمة المجتمع؟ وهل تطوعت من قبل؟", "كم من الوقت تستطيع أن تعطي أسبوعياً؟ وهل تتعارض دراستك أو عملك مع الاجتماعات والمخيمات؟", "ما المهارة التي تستطيع أن تضيفها، وماذا تحب أن تتعلم؟"],
  ],
  ["الختام", 3, ["ماذا تحب أن تسألنا؟"]],
];
export const IV_N = IV_Q.reduce((n, s) => n + s[2].length, 0);
export const IV_C = [
  ["الدافع", "سبب واضح وصادق للانضمام"],
  ["الالتزام", "وقت كافٍ للاجتماعات والمخيمات"],
  ["العمل الجماعي", "تعاون واحترام عند الاختلاف"],
  ["روح الخدمة", "استعداد لمساعدة الناس والمجتمع"],
  ["التواصل", "وضوح في الكلام وحسن استماع"],
];
export const IV_R = { yes: "قبول لفترة تجريبية", wait: "قائمة انتظار", no: "اعتذار" };
export const IV_S = { yes: "قبول", wait: "انتظار", no: "اعتذار" };
export const IV_K = { yes: "ok", wait: "wait", no: "no" };
export const sumOf = m => (m || []).reduce((a, b) => a + b, 0);
export const n1 = v => String(Math.round(v * 10) / 10);
export const avgOf = l => (l.length ? l.reduce((a, e) => a + sumOf(e.m), 0) / l.length : 0);
// القرار نهائي حين يوافق عليه كل أعضاء اللجنة
export const ivDecided = v => !!v.dec && v.panel.every(n => v.dec.ok.includes(n));
export const ivAllIn = v => v.panel.every(n => v.done.includes(n));
// الأيام المتبقية رقماً: 0 اليوم، وسالب لما مضى
export const dayGap = d => Math.round((new Date(d + "T12:00") - new Date(today() + "T12:00")) / 864e5);
export const dmy = d => (d ? d.split("-").map(Number).reverse().join("/") : "");
export const ageAt = (dob, at = today()) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dob || "")) return 0;
  return +at.slice(0, 4) - +dob.slice(0, 4) - (at.slice(5) < dob.slice(5) ? 1 : 0);
};
const rows = s => s.docs.map(d => ({ id: d.id, ...d.data() }));
// مقابلات العضو المفتوحة. open يفرغ عند إغلاق الطلب، فلا يبقى له اطلاع عليها
export const myInterviews = async () =>
  rows(await getDocs(query(collection(db, "interviews"), where("open", "array-contains", S.profile.memberNumber)))).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
export const openInterviews = async () => rows(await getDocs(query(collection(db, "interviews"), where("state", "==", "open"))));
export const pastInterviews = async key =>
  key ? rows(await getDocs(query(collection(db, "interviews"), where("statusKey", "==", key)))).filter(v => v.state === "closed" && v.result !== "cancel") : [];
export const appsBy = async st => rows(await getDocs(query(collection(db, "applications"), where("status", "==", st))));
// الفترة التجريبية: ثلاثة أشهر من تاريخ الانضمام
export const TRIAL = 3;
export const trialOver = m => {
  if (m.status !== "مستجد" || !m.joinDate) return false;
  const [y, mo, d] = m.joinDate.split("-").map(Number),
    x = new Date(y, mo - 1 + TRIAL, 1),
    last = new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate();
  x.setDate(Math.min(d, last));
  return today() >= `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
};
// ما ينتظر أمين السر: طلبات جديدة، وقرارات جاهزة، وفترات تجريبية انتهت
export async function appsTodo(members) {
  const [p, v] = await Promise.all([appsBy("pending"), openInterviews().catch(() => [])]),
    news = p.length,
    ready = v.filter(ivDecided).length,
    trial = (members || []).filter(trialOver).length;
  return { news, ready, trial, all: news + ready + trial };
}
