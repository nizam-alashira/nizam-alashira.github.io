// طلبات الانتساب وإنشاء العضو
import { serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { RANKS, RESERVED } from "../core/constants.js";
import { ask, toast } from "../core/dialogs.js";
import {
  audit,
  collection,
  db,
  doc,
  getDoc,
  getDocs,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from "../core/firebase.js";
import { backBtn } from "../core/navigation.js";
import { S } from "../core/state.js";
import { $, activationKey, esc, fmtMoney, pad4, statusKey, today } from "../core/utils.js";
import { eduOf, eduText } from "../shared/education.js";
import { LEADS } from "../shared/groups.js";
import { noNid } from "../shared/national-id.js";
import { LEAD } from "./registry.js";

// سجل البحث في «متابعة طلبي»: لكل عضو، سواء قدّم طلباً أو أضافه أمين السر مباشرة
export async function memberStatus(b, num, d) {
  if (d.nationalId && d.dob) b.set(doc(db, "applicationStatus", await statusKey(d.nationalId, d.dob)), { status: "approved", number: num });
}
// الأعضاء المضافون قبل هذه الميزة: يُجهَّز سجلهم مرة واحدة عند فتح أمين السر أو مدير النظام صفحة القيادة
export async function backfillStatus() {
  if (localStorage.getItem("nz-sk1")) return;
  const [m, p] = await Promise.all([getDocs(collection(db, "members")), getDocs(collection(db, "private"))]);
  const nid = Object.fromEntries(p.docs.map(d => [d.id, d.data().nationalId]));
  const need = [];
  for (const d of m.docs) {
    const x = { dob: d.data().dob, nationalId: nid[d.id] };
    if (!x.dob || !x.nationalId) continue;
    const s = await getDoc(doc(db, "applicationStatus", await statusKey(x.nationalId, x.dob)));
    if (s.data()?.number !== d.id) need.push([d.id, x]);
  }
  for (let i = 0; i < need.length; i += 400) {
    const b = writeBatch(db);
    for (const [n, x] of need.slice(i, i + 400)) await memberStatus(b, n, x);
    await b.commit();
  }
  localStorage.setItem("nz-sk1", "1");
}
// توليد الرقم التالي وإنشاء العضو ومفتاح تفعيله
export async function createMember(data, fixedNum) {
  if (fixedNum) {
    const ex = await getDoc(doc(db, "members", fixedNum));
    if (ex.exists()) throw new Error("الرقم مستخدم");
    const key = await activationKey(fixedNum, data.phone, data.dob, data.nationalId);
    const b = writeBatch(db);
    b.set(doc(db, "members", fixedNum), { joinDate: today(), ...noNid(data), createdAt: serverTimestamp() });
    b.set(doc(db, "private", fixedNum), { nationalId: data.nationalId || "" });
    b.set(doc(db, "activations", key), { number: fixedNum, name: data.name });
    b.set(doc(db, "numbers", fixedNum), { state: "new", gen: 0, at: serverTimestamp() });
    await memberStatus(b, fixedNum, data);
    await b.commit();
    return fixedNum;
  }
  const num = await runTransaction(db, async tx => {
    const ref = doc(db, "meta", "counters");
    const c = await tx.get(ref);
    const next = Math.max(RESERVED, c.exists() ? c.data().lastNumber || 0 : 0) + 1;
    tx.set(ref, { lastNumber: next }, { merge: true });
    return pad4(next);
  });
  const key = await activationKey(num, data.phone, data.dob, data.nationalId);
  const batch = writeBatch(db);
  batch.set(doc(db, "members", num), { joinDate: today(), ...noNid(data), createdAt: serverTimestamp() });
  batch.set(doc(db, "private", num), { nationalId: data.nationalId || "" });
  batch.set(doc(db, "activations", key), { number: num, name: data.name });
  batch.set(doc(db, "numbers", num), { state: "new", gen: 0, at: serverTimestamp() });
  await memberStatus(batch, num, data);
  await batch.commit();
  return num;
}
Object.assign(LEAD, {
  async apps() {
    const s = await getDocs(query(collection(db, "applications"), where("status", "==", "pending")));
    const list = s.docs.filter(d => /^[A-Za-z0-9]{1,40}$/.test(d.id)).map(d => ({ id: d.id, ...d.data() })); // المعرّف يختاره المُرسل، فلا يُعرض إلا السليم
    $("#main").innerHTML = `${backBtn()}<h2 class="sec">طلبات الانتساب</h2>${
      list.length
        ? list
            .map(
              a => `<div class="card">
    <h3>${esc(a.name)}</h3><p class="muted" style="margin:0 0 8px">${esc(a.phone)} · ${esc(a.dob)} · و: <span dir="ltr">${esc(a.nationalId || "")}</span> · ${esc(eduText(a))} · ${esc(a.city)} · ${esc(a.skill1)} ${a.skill2 ? "، " + esc(a.skill2) : ""}</p>
    <div class="row wrap"><div><label>الصفة</label><select data-rank="${esc(a.id)}">${RANKS.map(r => `<option>${r}</option>`).join("")}</select></div>
    <div data-rw="${esc(a.id)}"><label>الرهط</label><select data-raht="${esc(a.id)}"><option value="">بدون رهط</option>${S.settings.rahts.map(r => `<option>${esc(r)}</option>`).join("")}</select></div></div>
    <div class="hidden" data-lw="${esc(a.id)}"><label>تابع لـ</label><select data-lead="${esc(a.id)}"><option value="">— اختر —</option>${LEADS.map(l => `<option>${l}</option>`).join("")}</select></div>
    <div class="row wrap"><div><label>الحالة</label><select data-st="${esc(a.id)}"><option>مستجد</option><option>مستمر</option></select></div>
    <div class="hidden" data-jdw="${esc(a.id)}"><label>تاريخ الانضمام للمجموعة</label><input type="date" data-jd="${esc(a.id)}" max="${today()}" value="${today()}"></div></div>
    <p class="muted" style="margin:6px 0 0;font-size:13px" data-jfn="${esc(a.id)}">عليه رسوم انتساب ${fmtMoney(+S.settings.joinFee || 0)}.</p>
    <div class="row" style="margin-top:10px"><button class="btn" data-ok="${esc(a.id)}">اعتماد</button><button class="btn danger" data-no="${esc(a.id)}">رفض</button></div></div>`,
            )
            .join("")
        : '<p class="empty">لا طلبات جديدة.</p>'
    }`;
    $("#main")
      .querySelectorAll("[data-rank]")
      .forEach(
        sel =>
          (sel.onchange = () => {
            const id = sel.dataset.rank;
            $(`[data-lw="${id}"]`).classList.toggle("hidden", sel.value !== "قائد");
            $(`[data-rw="${id}"]`).classList.toggle("hidden", sel.value === "رائد أكبر");
          }),
      );
    // المستمر: تاريخ انضمامه الحقيقي وبدون رسوم انتساب. المستجد: اليوم ومع رسوم انتساب
    $("#main")
      .querySelectorAll("[data-st]")
      .forEach(
        sel =>
          (sel.onchange = () => {
            const id = sel.dataset.st,
              old = sel.value === "مستمر";
            $(`[data-jdw="${id}"]`).classList.toggle("hidden", !old);
            $(`[data-jfn="${id}"]`).textContent = old ? "بدون رسوم انتساب (عضو مستمر)." : `عليه رسوم انتساب ${fmtMoney(+S.settings.joinFee || 0)}.`;
          }),
      );
    $("#main")
      .querySelectorAll("[data-ok]")
      .forEach(
        b =>
          (b.onclick = async () => {
            const a = list.find(x => x.id === b.dataset.ok),
              rank = $(`[data-rank="${esc(a.id)}"]`).value,
              lead = rank === "قائد" ? $(`[data-lead="${esc(a.id)}"]`).value : "",
              raht = rank === "رائد أكبر" ? "" : $(`[data-raht="${esc(a.id)}"]`).value;
            if (rank === "قائد" && !lead) return toast("حدّد القائد: مجلس قيادة الجوالة أم قادة المجموعة");
            b.disabled = true;
            const st = $(`[data-st="${esc(a.id)}"]`).value,
              old = st === "مستمر";
            const dup = (await getDoc(doc(db, "applicationStatus", a.statusKey)).catch(() => null))?.data?.()?.number;
            if (dup) {
              b.disabled = false;
              return toast(`هذا الشخص عضو مسجّل برقم #${dup}. ارفض الطلب المكرر`);
            }
            const num = await createMember({
              name: a.name,
              phone: a.phone,
              dob: a.dob,
              nationalId: a.nationalId || "",
              eduStatus: eduOf(a),
              university: a.university || "",
              major: a.major || "",
              studyYear: a.studyYear || "",
              job: a.job || "",
              city: a.city,
              skill1: a.skill1,
              skill2: a.skill2,
              raht,
              rank,
              lead,
              status: st,
              joinFee: !old,
              joinDate: old ? $(`[data-jd="${esc(a.id)}"]`).value || today() : today(),
            });
            const batch = writeBatch(db);
            batch.update(doc(db, "applications", a.id), { status: "approved", number: num });
            batch.set(doc(db, "applicationStatus", a.statusKey), { status: "approved", number: num });
            await batch.commit();
            audit("اعتماد انتساب", `${num} ${a.name}`);
            toast(`تم الاعتماد: #${num}`);
            LEAD.apps();
          }),
      );
    $("#main")
      .querySelectorAll("[data-no]")
      .forEach(
        b =>
          (b.onclick = async () => {
            if (!(await ask("رفض طلب الانتساب؟", "رفض"))) return;
            const a = list.find(x => x.id === b.dataset.no);
            await updateDoc(doc(db, "applications", a.id), { status: "rejected" });
            // رفض طلب مكرر لعضو مسجّل لا يغيّر حالته
            if (!(await getDoc(doc(db, "applicationStatus", a.statusKey))).data()?.number) await setDoc(doc(db, "applicationStatus", a.statusKey), { status: "rejected" });
            audit("رفض انتساب", a.name);
            LEAD.apps();
          }),
      );
  },
});
