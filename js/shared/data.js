// قراءة البيانات المشتركة: الأعضاء والدفعات والحضور
import { normRec } from "../core/constants.js";
import { collection, db, doc, getDoc, getDocs, limit, orderBy, query, updateDoc, where, writeBatch } from "../core/firebase.js";
import { S, has, isStaff, monthKey, viewYear } from "../core/state.js";

// عدد الحسابات المفعّلة فعلياً (من حالة رقم كل عضو، مش من حالة العضوية)
// لما ينعدّل اسم عضو: كل نسخة من اسمه بتتحدّث (حسابه، ولّي كتبه هو بالنظام)
export async function syncMyName(uid, name) {
  try {
    await updateDoc(doc(db, "users", uid), { name });
  } catch (e) {}
  const cols = [
    ["notes", true],
    ["announcements", has("media")],
    ["payments", has("finance")],
    ["fund", has("finance")],
  ];
  for (const [c, ok] of cols) {
    if (!ok) continue;
    try {
      const q = await getDocs(query(collection(db, c), where("by", "==", uid)));
      const b = writeBatch(db);
      let n = 0;
      q.docs.forEach(d => {
        if (d.data().byName !== name) {
          b.update(d.ref, { byName: name });
          n++;
        }
      });
      if (n) await b.commit();
    } catch (e) {}
  }
}
export async function activatedCount(list) {
  const r = await Promise.all(list.map(m => numInfo(m.num)));
  return r.filter(i => i?.state === "active").length;
}
export async function numInfo(num) {
  try {
    const d = await getDoc(doc(db, "numbers", num));
    return d.exists() ? d.data() : null;
  } catch (e) {
    return null;
  }
}
// سجل حضور عضو واحد لكل الأشهر
export async function myRecords(num, times, y) {
  /* times[m] = {time, leave} */
  const r = {};
  await Promise.all(
    Array.from({ length: 12 }, (_, i) => i + 1).map(async m => {
      try {
        const d = await getDoc(doc(db, "attendance", monthKey(m, y || viewYear()), "records", num));
        if (d.exists()) {
          r[m] = normRec(d.data()).status;
          if (times) times[m] = { time: d.data().time || "", leave: d.data().leave || "" };
        }
      } catch (e) {}
    }),
  );
  return r;
}
export async function myPayments(num) {
  const q = query(collection(db, "payments"), where("num", "==", num));
  return (await getDocs(q)).docs.map(d => ({ id: d.id, ...d.data() }));
}
export async function allMembers() {
  let q = collection(db, "members");
  if (!isStaff() && S.profile.followRaht) q = query(q, where("raht", "==", S.profile.followRaht));
  const s = await getDocs(q);
  return s.docs.map(d => ({ num: d.id, ...d.data() })).sort((a, b) => a.num.localeCompare(b.num));
}
// الدفعات: كلها للمالية والرائد الأكبر، ولرائد الرهط دفعات أفراد رهطه فقط
export async function payDocs(members) {
  if (has("finance") || has("senior")) return getDocs(collection(db, "payments"));
  const q = await Promise.all(members.map(m => getDocs(query(collection(db, "payments"), where("num", "==", m.num)))));
  return { docs: q.flatMap(x => x.docs) };
}
// الملاحظات: لرائد الرهط ملاحظات أفراد رهطه، ومن ملاحظاته هو الظاهرة له فقط
export async function noteDocs(members) {
  if (isStaff()) return getDocs(query(collection(db, "notes"), orderBy("date", "desc"), limit(40)));
  const me = S.profile.memberNumber,
    q = await Promise.all(
      members.map(m =>
        getDocs(
          m.num === me
            ? query(collection(db, "notes"), where("num", "==", me), where("visibility", "==", "member"))
            : query(collection(db, "notes"), where("num", "==", m.num)),
        ),
      ),
    );
  return {
    docs: q
      .flatMap(x => x.docs)
      .sort((a, b) => (b.data().date || "").localeCompare(a.data().date || ""))
      .slice(0, 40),
  };
}
export async function monthRecords(m, y) {
  return recordsOf(monthKey(m, y || viewYear()));
}
export async function recordsOf(id) {
  const s = await getDocs(collection(db, "attendance", id, "records")),
    r = {};
  s.docs.forEach(d => (r[d.id] = normRec(d.data())));
  return r;
}
// لقاءات السنة التي لها موعد: الأساسي معرّفه «السنة-الشهر»، والإضافي له لاحقة ولا يدخل في أي نسبة
export async function meetingsOf(y) {
  const s = await getDocs(collection(db, "attendance"));
  return s.docs
    .map(d => ({ ...d.data(), id: d.id }))
    .filter(m => m.id.startsWith(y + "-") && /^\d{4}-\d\d-\d\d$/.test(m.date || ""))
    .sort((a, b) => a.date.localeCompare(b.date) || (a.start || "").localeCompare(b.start || ""));
}
