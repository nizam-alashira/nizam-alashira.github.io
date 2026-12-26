// قواعد الحماية الأساسية: من يقرأ ومن يكتب، لكل دور. المتوقع true مسموح وfalse مرفوض
import a from "node:assert/strict";
import { test } from "node:test";
import { check, load } from "./lib/rules.mjs";

const R = load(new URL("../firestore.rules", import.meta.url));
const role = (num, ...roles) => ({ memberNumber: num, name: "x", roles });
const DB = {
  "settings/main": { fundPublic: false },
  "users/admin": role("0001", "admin"),
  "users/fin": role("0002", "finance"),
  "users/sec": role("0003", "secretary"),
  "users/att": role("0004", "attendance"),
  "users/med": role("0005", "media"),
  "users/trn": role("0006", "training"),
  "users/lead": role("0007"),
  "users/mem": role("0008"),
  "users/oth": role("0009"),
  "members/0007": { rank: "رائد رهط", raht: "رهط الصقور" },
  "members/0008": { rank: "فرد رهط", raht: "رهط الصقور", name: "x" },
  "members/0009": { rank: "فرد رهط", raht: "رهط الكرامة" },
  "private/0008": { nationalId: "1" },
  "payments/2027-01-0008": { num: "0008", amount: 1 },
  "payments/2027-01-0009": { num: "0009", amount: 1 },
  "fund/f1": { amount: 5 },
  "attendance/2027-01": { date: "2027-01-21" },
  "attendance/2027-01/records/0008": { status: "حاضر" },
  "numbers/0008": { state: "active", gen: 0 },
  "applications/A1": { status: "pending" },
  "backups/b1": {},
  "audit/a1": {},
};
const WHO = ["admin", "fin", "sec", "att", "med", "trn", "lead", "mem", "oth", null];
const NAME = { admin: "مدير النظام", fin: "المالية", sec: "أمين السر", att: "الحضور", med: "الإعلام", trn: "التدريب", lead: "رائد الرهط", mem: "العضو", oth: "عضو آخر", null: "زائر" };
// allow: من يُسمح له فقط. كل من عداه يجب أن يُرفض
const only = (title, allow, path, op, after) => {
  for (const u of WHO)
    test(`${title}: ${NAME[u]}`, () => {
      const before = DB[path],
        next = after ? { ...before, ...after } : undefined,
        r = check(R, DB, u, u && `m${DB["users/" + u].memberNumber}@wefaq-rovers.app`, { op, path, before, after: next, dbAfter: { ...DB, [path]: next } });
      a.equal(r.ok, allow.includes(u), allow.includes(u) ? "المفروض مسموح: " + r.why : "المفروض مرفوض، والقواعد سمحت");
    });
};
only("قراءة دفعة عضو", ["admin", "fin", "lead", "mem"], "payments/2027-01-0008", "get");
only("قراءة دفعة عضو من رهط آخر", ["admin", "fin", "oth"], "payments/2027-01-0009", "get");
only("تسجيل دفعة", ["admin", "fin"], "payments/2027-02-0008", "create", { num: "0008", amount: 1 });
only("حذف دفعة", ["admin", "fin"], "payments/2027-01-0008", "delete");
only("قراءة الصندوق وهو مخفي", ["admin", "fin"], "fund/f1", "get");
only("الكتابة في الصندوق", ["admin", "fin"], "fund/f2", "create", { amount: 1 });
only("تعديل حركة في الصندوق", ["admin", "fin"], "fund/f1", "update", { amount: 9 });
only("قراءة الرقم الوطني", ["admin", "sec", "mem"], "private/0008", "get");
only("كل الأرقام الوطنية", ["admin", "sec"], "private", "list");
only("قراءة بيانات عضو", ["admin", "fin", "sec", "att", "med", "trn", "lead", "mem"], "members/0008", "get");
only("قائمة الأعضاء", ["admin", "fin", "sec", "att", "med", "trn"], "members", "list");
only("تعديل بيانات عضو", ["admin", "sec"], "members/0008", "update", { raht: "x" });
only("تسجيل حضور", ["admin", "att"], "attendance/2027-01/records/0009", "create", { status: "حاضر" });
only("تعديل حضور", ["admin", "att"], "attendance/2027-01/records/0008", "update", { status: "غائب" });
only("إعطاء دور", ["admin"], "users/mem", "update", { roles: ["admin"] });
only("قائمة الحسابات", ["admin", "sec"], "users", "list");
only("قراءة طلب انتساب", ["admin", "sec"], "applications/A1", "get");
only("نشر إعلان", ["admin", "med"], "announcements/n1", "create", { title: "x" });
only("قراءة نسخة احتياطية", ["admin"], "backups/b1", "get");
only("تغيير الإعدادات", ["admin"], "settings/main", "update", { monthlyFee: 9 });
