// عشيرة وهمية كاملة: أسماء وأرقام مخترعة، واليوم فيها 18 / 7 / 2027
{
  const D = {},
    p2 = n => String(n).padStart(2, "0"),
    p4 = n => String(n).padStart(4, "0");
  const N = ["سامر خالد النجار", "هاشم وليد الربيع", "ليث سامر النعيمي", "رامي فادي السعدي", "كريم نادر الحسن", "جاد ماهر العلي", "تيم باسل الشامي", "آدم رائد الصالح", "نور زياد الخالد", "يامن طارق الأحمد"],
    R = ["رهط الصقور", "رهط الكرامة", "رهط البتراء", "رهط اليرموك", "رهط الفرسان"];
  D["settings/main"] = {
    year: 2027,
    firstYear: 2026,
    monthlyFee: 1,
    joinFee: 5,
    rahts: R,
    monthTypes: ["لقاء", "نشاط", "لقاء", "لقاء", "نشاط", "توقف", "لقاء", "لقاء", "لقاء", "نشاط", "لقاء", "مؤتمر"],
    thresholds: { excellent: 1, committed: 0.8, follow: 0.6, warn: 0.5 },
    alerts: { absent: 3, late: 3, early: 2 },
    defaultStart: "17:00",
    fundPublic: false,
  };
  N.forEach((name, i) => {
    const n = p4(i + 1);
    D["members/" + n] = { name, raht: R[i % 5], rank: "فرد رهط", phone: "07900000" + (10 + i), dob: "2004-05-" + p2(i + 1), status: "مستمر", city: "عمّان", joinDate: "2026-11-01" };
    D["private/" + n] = { nationalId: "2000000" + (100 + i) };
    D["numbers/" + n] = { state: i === 9 ? "new" : "active", gen: 0 };
    // مدفوع حتى شهر 7، والعضو 0004 حتى شهر 4 فقط
    for (const ym of ["2026-12", ...Array.from({ length: i === 3 ? 4 : 7 }, (_, j) => `2027-${p2(j + 1)}`)])
      D[`payments/${ym}-${n}`] = { num: n, ym, amount: 1, date: ym + "-05", ...(ym === "2026-12" ? { legacy: true } : {}) };
    D["payments/join-" + n] = { num: n, type: "join", amount: 5, date: "2026-12-10", legacy: true };
  });
  const day = { 1: 21, 2: 19, 3: 18, 4: 15, 5: 20, 7: 15, 8: 26 };
  for (const m in day) {
    const id = "attendance/2027-" + p2(m),
      date = `2027-${p2(m)}-${p2(day[m])}`;
    D[id] = { date, start: "17:00", end: "19:00", type: "لقاء", startMs: Date.parse(date + "T17:00:00+03:00"), closed: m < 7 };
    if (m < 7) N.forEach((_, i) => (D[`${id}/records/${p4(i + 1)}`] = { status: i === 3 && m > 2 ? "غائب" : "حاضر", time: "16:55" }));
  }
  // لقاء شهر 7: واحد اعتذر، ولم يُسجَّل أحد بعد
  D["attendance/2027-07/rsvp/0005"] = { status: "معتذر", note: "سفر" };
  [["2027-01-02", "in", 100], ["2027-02-19", "out", 30], ["2027-03-18", "in", 20]].forEach(([date, type, amount], i) => (D["fund/q" + i] = { date, type, amount, item: "حركة " + (i + 1), ref: "" }));
  D["announcements/a1"] = { title: "رحلة وادي رم", body: "التسجيل مفتوح.", target: "all", date: "2027-07-16", from: "2027-07-16", createdAt: 1 };
  D["tasks/t1"] = { year: 2027, ym: "2027-07", axis: "الإسعاف", title: "تجهيز حقيبة إسعاف" };
  D["public/honor"] = { list: [{ name: "سامر النجار", rate: "100%" }], updated: "2027-07-16" };
  D["public/rankings"] = { year: 2027, attend: R };
  D["council/rankings"] = { year: 2027, attend: R.map((k, i) => ({ k, v: 0.95 - i * 0.05 })) };
  D["plan/p1"] = { date: "2027-08-26", ym: "2027-08", year: 2027, title: "لقاء شهر 8", type: "لقاء", axes: ["القيادة"] };
  D["applications/A0000000000000000001"] = { name: "زيد عمر الفارس", phone: "0790000099", dob: "2006-03-03", status: "pending", statusKey: "k" };
  window.__DB = D;
}
