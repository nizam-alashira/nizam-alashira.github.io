// القيم الثابتة: الحالات، الصفات، الأدوار، الإعدادات الافتراضية

export const RESERVED = 11; // الأرقام 0001–0011 محجوزة للقيادة
const DOMAIN = "wefaq-rovers.app"; // نطاق وهمي لتحويل رقم العضوية إلى بريد دخول
// بعد كل «إعادة تعيين» يتغير رقم الجيل، فيصير للعضو حساب دخول جديد ويُهمل القديم
export const emailFor = (n, gen = 0) => `m${n}${gen ? "r" + gen : ""}@${DOMAIN}`;
export const RSVP = { حاضر: "سأحضر", متأخر: "سأتأخر", معتذر: "معتذر" };
// من تأخر وغادر مبكراً يُحسب عليه الاثنان. يُحفظ «متأخر» مع علامة early
export const LATE_EARLY = "متأخر وغادر مبكراً";
export const STATUSES = ["حاضر", "متأخر", "مغادرة مبكرة", LATE_EARLY, "غائب بعذر", "غائب"];
export const COUNTS = new Set(["حاضر", "متأخر", "مغادرة مبكرة", LATE_EARLY]);
export const normRec = r => (r?.early && r.status === "متأخر" ? { ...r, status: LATE_EARLY } : r);
export const INACTIVE = new Set(["منسحب", "مفصول", "منتقل للقيادة"]);
// صفة العضو بالعشيرة (غير صلاحيات النظام)
export const RANKS = ["فرد رهط", "رائد رهط", "رائد أكبر", "قائد"];
export const MEMBER_STATUS = ["مستمر", "مستجد", "مجمّد مؤقتاً", "منقطع", "منسحب", "مفصول", "منتقل للقيادة"];
export const MONTHS = Array.from({ length: 12 }, (_, i) => `شهر ${i + 1}`); // الأشهر بالأرقام (الترجمة الإنجليزية تحوّلها لأسماء)
export const ROLES = {
  admin: { t: "مدير النظام", d: "كل الصلاحيات" },
  attendance: { t: "قائد الحضور والغياب", d: "تسجيل الحضور" },
  finance: { t: "قائد المالية", d: "الرسوم والصندوق" },
  secretary: { t: "أمين السر", d: "الانتساب والأعضاء" },
  media: { t: "قائد الإعلام", d: "الإعلانات" },
  training: { t: "قائد التطوير والتدريب", d: "الخطة والتكاليف" },
  senior: { t: "الرائد الأكبر", d: "متابعة كل الرهوط ورواد الرهوط" },
  custody: { t: "أمين العهدة", d: "أدوات العشيرة ومن استلمها" },
  comps: { t: "مدير المسابقات", d: "إنشاء المسابقات وإدارتها" },
  follower: { t: "رائد رهط", d: "متابعة أفراد رهطه" },
};
export const DEFAULT_SETTINGS = {
  year: 2026,
  firstYear: 2026,
  monthlyFee: 1,
  joinFee: 5,
  feeStart: "2026-12",
  imageDays: 90,
  monthTypes: ["لقاء", "نشاط", "لقاء", "لقاء", "نشاط", "توقف", "لقاء", "لقاء", "لقاء", "نشاط", "لقاء", "مؤتمر"],
  rahts: ["رهط 1", "رهط 2", "رهط 3", "رهط 4", "رهط 5"],
  thresholds: { excellent: 1, committed: 0.8, follow: 0.6, warn: 0.5 },
  alerts: { run: 2, absent: 3, exc: 3, late: 3, early: 2 },
  defaultStart: "17:00",
  defaultEnd: "19:00",
  grace: 10,
  fundPublic: false,
};
