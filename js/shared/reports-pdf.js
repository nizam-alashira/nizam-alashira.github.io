// كشوفات PDF: الرسوم وسند القبض والصندوق والأعضاء والحضور والتقرير الشهري. قراءة فقط، من البيانات المعروضة في الصفحة
import { fmtMoney, t12, today } from "../core/utils.js";
import { dmy } from "./interviews.js";
import { pdfDoc } from "./pdf.js";

const num = v => String(+(+v || 0).toFixed(2)),
  mark = () => `استُخرج في ${dmy(today())}`,
  until = () => `حتى ${dmy(today())}`,
  IN = "للاستخدام الداخلي";

// ---------- المبلغ كتابةً ----------
const ONE = ["", "واحد", "اثنان", "ثلاثة", "أربعة", "خمسة", "ستة", "سبعة", "ثمانية", "تسعة", "عشرة", "أحد عشر", "اثنا عشر", "ثلاثة عشر", "أربعة عشر", "خمسة عشر", "ستة عشر", "سبعة عشر", "ثمانية عشر", "تسعة عشر"],
  TEN = ["", "", "عشرون", "ثلاثون", "أربعون", "خمسون", "ستون", "سبعون", "ثمانون", "تسعون"],
  HUN = ["", "مئة", "مئتان", "ثلاثمئة", "أربعمئة", "خمسمئة", "ستمئة", "سبعمئة", "ثمانمئة", "تسعمئة"];
const say = n => {
  const o = [];
  if (n >= 1000) {
    const k = Math.floor(n / 1000);
    o.push(k === 1 ? "ألف" : k === 2 ? "ألفان" : k <= 10 ? `${ONE[k]} آلاف` : `${say(k)} ألفاً`);
    n %= 1000;
  }
  if (n >= 100) o.push(HUN[Math.floor(n / 100)]);
  n %= 100;
  if (n && n < 20) o.push(ONE[n]);
  else if (n) o.push([ONE[n % 10], TEN[Math.floor(n / 10)]].filter(Boolean).join(" و"));
  return o.join(" و");
};
export function moneyWords(v) {
  const f = Math.round((+v || 0) * 1000),
    d = Math.floor(f / 1000),
    r = f % 1000,
    e = d % 100;
  const dinar =
    d === 0
      ? ""
      : d === 1
        ? "دينار أردني واحد"
        : d === 2
          ? "ديناران أردنيان"
          : e >= 3 && e <= 10
            ? `${say(d)} دنانير أردنية`
            : e >= 11
              ? `${say(d)} ديناراً أردنياً`
              : `${say(d)} دينار أردني`;
  return [dinar, r ? `${r} ${r % 100 >= 3 && r % 100 <= 10 ? "فلوس" : r % 100 ? "فلساً" : "فلس"}` : ""].filter(Boolean).join(" و") || "صفر";
}

// ---------- الرسوم ----------
// rows: [{ m, late: أشهر متأخرة, join: انتساب غير مدفوع, due, paid, left }]
export async function feesPdf(rows, scope) {
  const d = await pdfDoc({ title: "كشف رسوم الأعضاء", no: scope, date: until(), mark: mark() }),
    sum = k => rows.reduce((a, r) => a + r[k], 0);
  d.info([
    ["عدد الأعضاء", String(rows.length)],
    ["المطلوب", fmtMoney(sum("due"))],
    ["المحصّل", fmtMoney(sum("paid"))],
    ["المتبقي", fmtMoney(sum("left"))],
  ]);
  d.gap(5);
  d.table(
    [{ t: "#", w: 1, c: 1 }, { t: "الاسم", w: 5.4 }, { t: "الرقم", w: 1.9, c: 1 }, { t: "الرهط", w: 3.2 }, { t: "المطلوب", w: 2, c: 1 }, { t: "المدفوع", w: 2, c: 1 }, { t: "المتبقي", w: 2, c: 1 }, { t: "الحالة", w: 3.6 }],
    rows.map((r, i) => [
      i + 1,
      { t: r.m.name, b: 1 },
      "#" + r.m.num,
      r.m.raht || r.m.rank || "—",
      num(r.due),
      num(r.paid),
      num(r.left),
      { t: r.left ? [r.late && (r.late === 1 ? "متأخر شهر" : r.late === 2 ? "متأخر شهرين" : `متأخر ${r.late} أشهر`), r.join && "انتساب"].filter(Boolean).join(" + ") : "ملتزم", k: r.left ? "bad" : "ok" },
    ]),
    ["", "المجموع", "", "", num(sum("due")), num(sum("paid")), num(sum("left")), ""],
  );
  d.sign([
    ["", "قائد المالية"],
    ["", "مدير النظام"],
  ]);
  return d;
}
// سند قبض: رقمه من رقم العضو والشهر، فيبقى نفسه كلما صُدّر
export async function receiptPdf(m, p) {
  const d = await pdfDoc({ title: "سند قبض", no: `رقم \u2066${p.no}\u2069`, date: dmy(p.date), mark: mark() });
  d.gap(4);
  d.big(fmtMoney(p.amount), moneyWords(p.amount));
  d.pairs([
    ["استلمنا من", m.name],
    ["رقم العضوية", "#" + m.num],
    ["وذلك عن", p.about],
    ["تاريخ الدفع", dmy(p.date) || "—"],
    ["المستلم", p.by],
  ]);
  d.gap(8);
  d.sign([
    [p.by, "توقيع المستلم"],
    [m.name, "توقيع الدافع"],
  ]);
  return d;
}

// ---------- الصندوق ----------
// rows: من الأقدم إلى الأحدث
export async function fundPdf(rows, scope, open) {
  const d = await pdfDoc({ title: "كشف صندوق العشيرة", no: scope, date: until(), mark: mark() }),
    of = t => rows.filter(r => r.type === t || (t === "out" && r.type !== "in")).reduce((a, r) => a + (+r.amount || 0), 0),
    tin = of("in"),
    tout = of("out");
  d.info([
    ["الرصيد في البداية", fmtMoney(open)],
    ["الوارد", fmtMoney(tin)],
    ["الصادر", fmtMoney(tout)],
    ["الرصيد في النهاية", fmtMoney(open + tin - tout)],
  ]);
  d.gap(5);
  let run = open;
  d.table(
    [{ t: "التاريخ", w: 2.4, c: 1 }, { t: "البيان", w: 8, wr: 1 }, { t: "المرجع", w: 2.8, wr: 1 }, { t: "وارد", w: 1.9, c: 1 }, { t: "صادر", w: 1.9, c: 1 }, { t: "الرصيد", w: 2.1, c: 1 }],
    rows.map(r => {
      const i = r.type === "in";
      run += (i ? 1 : -1) * (+r.amount || 0);
      return [dmy(r.date), r.item, r.ref || "", i ? { t: num(r.amount), k: "ok" } : "", i ? "" : { t: num(r.amount), k: "bad" }, { t: num(run), b: 1 }];
    }),
    ["", "المجموع", "", num(tin), num(tout), num(open + tin - tout)],
  );
  d.sign([
    ["", "قائد المالية"],
    ["", "مدير النظام"],
  ]);
  return d;
}

// ---------- الأعضاء ----------
export async function membersPdf(list, scope) {
  const d = await pdfDoc({ title: "قائمة الأعضاء", no: scope, date: dmy(today()), mark: IN });
  const n = f => String(list.filter(f).length);
  d.info([
    ["عدد الأعضاء", String(list.length)],
    ["المستمرون", n(m => m.status === "مستمر")],
    ["المستجدون", n(m => m.status === "مستجد")],
    ["غير ذلك", n(m => !["مستمر", "مستجد"].includes(m.status))],
  ]);
  d.gap(5);
  d.table(
    [{ t: "#", w: 1, c: 1 }, { t: "الاسم", w: 5.6 }, { t: "الرقم", w: 1.9, c: 1 }, { t: "الصفة", w: 2.4 }, { t: "الرهط", w: 3 }, { t: "الهاتف", w: 3, c: 1 }, { t: "الحالة", w: 2 }],
    list.map((m, i) => [i + 1, { t: m.name, b: 1 }, "#" + m.num, m.rank || "—", m.raht || "—", m.phone || "—", m.status || "مستمر"]),
  );
  return d;
}
// ملف العضو. ملاحظات القيادة لا تُطبع
export async function memberPdf(m, x) {
  const d = await pdfDoc({ title: "ملف عضو", no: "#" + m.num, date: dmy(today()), mark: IN });
  d.info([
    ["الاسم", m.name, 2],
    ["الصفة", m.rank],
    ["الرهط", m.raht],
    ["حالة العضوية", m.status || "مستمر"],
    ["تاريخ الانضمام", dmy(m.joinDate)],
    ["الحساب", x.acc, 2],
  ]);
  d.h2("البيانات");
  d.pairs(x.data.filter(r => r[1]));
  d.h2(`الالتزام ${x.year}`, 30);
  if (x.st.rate == null) d.pairs([["الحضور", "لا توجد لقاءات مسجّلة لهذه السنة بعد"]]);
  else {
    d.info([
      ["نسبة الالتزام", Math.round(x.st.rate * 100) + "%"],
      ["التقييم", x.st.rating],
      ["حضر", `${x.st.ok} من ${x.st.reg}`],
      ["غياب", String(x.st.c["غائب"] + x.st.c["غائب بعذر"])],
    ]);
    d.gap(3);
    d.table([{ t: "الشهر", w: 1 }, { t: "الحالة", w: 3 }], x.months.map(([k, v, c]) => [k, { t: v, k: c }]));
  }
  if (x.fees) {
    d.h2("الرسوم");
    d.pairs(x.fees);
  }
  return d;
}

// ---------- الحضور ----------
export async function attendancePdf(mt, list, scope) {
  const d = await pdfDoc({ title: "كشف حضور", no: mt.name, date: dmy(mt.date), mark: mark() }),
    n = f => String(list.filter(r => f(r.st)).length);
  d.info([
    ["الموعد", mt.name, 2],
    ["التاريخ", dmy(mt.date)],
    ["الوقت", t12(mt.start, mt.end, "ar")],
    ["المجموعة", scope, 2],
    ["حضروا", n(s => ["حاضر", "متأخر", "مغادرة مبكرة"].some(k => s.startsWith(k)))],
    ["غابوا", n(s => s.startsWith("غائب"))],
  ]);
  d.gap(5);
  d.table(
    [{ t: "#", w: 1, c: 1 }, { t: "الاسم", w: 5.2 }, { t: "الرقم", w: 1.9, c: 1 }, { t: "الرهط", w: 3 }, { t: "الحالة", w: 3.4 }, { t: "الوصول", w: 2.3, c: 1 }, { t: "المغادرة", w: 2.3, c: 1 }, { t: "ملاحظة", w: 3.3, wr: 1 }],
    list.map((r, i) => [i + 1, { t: r.m.name, b: 1 }, "#" + r.m.num, r.m.raht || r.m.rank || "—", { t: r.st || "لم يُسجَّل", k: !r.st ? "" : r.st === "حاضر" ? "ok" : r.st === "غائب" ? "bad" : "wait" }, t12(r.time, "", "ar"), t12(r.leave, "", "ar"), r.note || ""]),
  );
  d.sign([
    ["", "قائد الحضور والغياب"],
    ["", "أمين السر"],
  ]);
  return d;
}

// ---------- التقرير الشهري ----------
export async function reportPdf(R, label, tiles, sections) {
  const d = await pdfDoc({ title: "التقرير الشهري", no: label, date: R.date ? dmy(R.date) : "", mark: "أرقام فقط، بلا أسماء" });
  d.info([
    ["نوع اللقاء", R.type, 2],
    ["نسبة الحضور", R.att.n ? Math.round(R.att.v * 100) + "%" : "—"],
    ["الشهر السابق", R.prev == null ? "—" : Math.round(R.prev * 100) + "%"],
    ...(R.att.n ? tiles.map(([k, v]) => [k, String(v)]) : []),
  ]);
  if (R.rahts.length) {
    d.h2("الحضور حسب الرهط", 26);
    d.table([{ t: "الرهط", w: 3 }, { t: "نسبة الحضور", w: 1, c: 1 }], R.rahts.map(r => [{ t: r.k, b: 1 }, Math.round(r.v * 100) + "%"]));
  }
  sections.forEach(([t, rows]) => {
    d.h2(t, 20);
    d.pairs(rows);
  });
  return d;
}
