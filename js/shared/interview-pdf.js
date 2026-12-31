// ملفات المقابلة: تقييم كل مقيّم، وملخص اللجنة والقرار
import { IV_C, IV_K, IV_Q, IV_R, avgOf, dmy, ivDecided, n1, sumOf } from "./interviews.js";
import { pdfDoc } from "./pdf.js";

const MARK = "سري، للجنة المقابلة فقط",
  OPTS = Object.entries(IV_R);
const base = (v, title) => pdfDoc({ title, no: `طلب رقم ${v.no}`, date: dmy(v.date), mark: MARK });
const who = v => [
  ["اسم المتقدم", v.name, 2],
  ["العمر", v.age ? `${v.age} سنة` : "—"],
  ["تاريخ المقابلة", dmy(v.date)],
];
export async function evalPdf(v, num, e) {
  const d = await base(v, "تقييم مقابلة الانتساب");
  d.info([...who(v), ["المقيّم", v.names[num], 2], ["المكان", v.place, 2]]);
  let k = 0;
  for (const [t, , l] of IV_Q) {
    d.h2(t);
    d.qa(l.map((q, i) => [q, v.ans?.[k + i]]), k + 1);
    k += l.length;
  }
  d.h2("التقييم", 70);
  d.marks(IV_C.map(([a, b], i) => [a, b, e.m[i]]));
  d.total("المجموع", `${sumOf(e.m)} / 25`);
  d.h2("التوصية", 34);
  d.choice(OPTS, e.rec);
  d.notes([
    ["سبب التوصية", e.why],
    ["أبرز نقاط القوة", e.plus, true],
    ["نقاط تحتاج متابعة", e.minus, true],
  ]);
  d.sign([
    [v.names[num], "المقيّم"],
    ["", "التوقيع"],
  ]);
  return d;
}
export async function sumPdf(v, evals) {
  const d = await base(v, "ملخص مقابلة الانتساب"),
    P = v.panel.filter(n => evals[n]),
    E = P.map(n => evals[n]);
  d.info([...who(v), ["الدراسة أو العمل", v.edu, 2], ["المهارات", v.skills, 2]]);
  d.h2("تقييم اللجنة", 60);
  d.table(
    [{ t: "المعيار", w: 4 }, ...P.map(n => ({ t: v.names[n], w: 4, c: 1 })), { t: "المعدل", w: 2.4, c: 1 }],
    IV_C.map(([t], i) => [{ t, b: 1 }, ...E.map(e => e.m[i]), { t: (E.reduce((a, e) => a + e.m[i], 0) / E.length).toFixed(1), b: 1 }]),
    ["المجموع من 25", ...E.map(e => sumOf(e.m)), n1(avgOf(E))],
  );
  d.h2("التوصيات", 24);
  d.lines(P.map((n, i) => [v.names[n], E[i].why, IV_R[E[i].rec], { ok: "ok", wait: "wait", no: "bad" }[IV_K[E[i].rec]]]));
  d.h2("قرار اللجنة", 34);
  d.choice(OPTS, ivDecided(v) ? v.dec.v : "");
  if (v.dec?.note && ivDecided(v)) d.notes([["ملاحظة القرار", v.dec.note]]);
  if (v.number) {
    d.gap(3);
    d.info([
      ["رقم العضوية", "#" + v.number, 2],
      ["الحالة", "مستجد", 2],
    ]);
  }
  d.sign(P.map(n => [v.names[n], n === v.scribe ? "عضو اللجنة والكاتب" : "عضو اللجنة"]));
  return d;
}
