// صفحة العهدة
import { serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { INACTIVE } from "../core/constants.js";
import { editSheet, toast } from "../core/dialogs.js";
import { addDoc, collection, db, deleteDoc, getDocs, updateDoc } from "../core/firebase.js";
import { ICONS } from "../core/icons.js";
import { S } from "../core/state.js";
import { $, daysSince, esc, today } from "../core/utils.js";
import { COND, loanLate } from "../shared/custody.js";
import { allMembers } from "../shared/data.js";
import { LEAD } from "./registry.js";

async function custodyPage() {
  const [aq, lq, members] = await Promise.all([getDocs(collection(db, "assets")), getDocs(collection(db, "loans")), allMembers()]);
  const assets = aq.docs.map(d => ({ id: d.id, ref: d.ref, ...d.data() })).sort((a, b) => (a.name || "").localeCompare(b.name || ""));
  const loans = lq.docs.map(d => ({ id: d.id, ref: d.ref, ...d.data() }));
  const open = loans.filter(l => l.open).sort((a, b) => (a.from || "").localeCompare(b.from || "")),
    done = loans
      .filter(l => !l.open)
      .sort((a, b) => (b.to || "").localeCompare(a.to || ""))
      .slice(0, 20);
  const out = id => open.filter(l => l.assetId === id).reduce((a, l) => a + (+l.qty || 0), 0);
  const act = members.filter(m => !INACTIVE.has(m.status)).sort((a, b) => a.num.localeCompare(b.num));
  const late = open.filter(loanLate);
  $("#main").innerHTML = `<h2 class="sec">العهدة</h2>
  <div class="kpis k3" style="margin-bottom:14px"><div class="kpi"><div class="v">${assets.length}</div><div class="l">الأدوات</div></div><div class="kpi"><div class="v">${open.length}</div><div class="l">عهدة عند الأعضاء</div></div><div class="kpi"><div class="v">${late.length}</div><div class="l">متأخرة عن موعدها</div></div></div>
  <div class="card"><h3>تسليم عهدة</h3>${
    assets.length
      ? `
    <label for="cu-a" style="margin-top:0">الأداة</label><select id="cu-a">${assets.map(a => `<option value="${esc(a.id)}" ${(+a.qty || 0) - out(a.id) <= 0 ? "disabled" : ""}>${esc(a.name)} – متوفر ${(+a.qty || 0) - out(a.id)} من ${+a.qty || 0}</option>`).join("")}</select>
    <label for="cu-m">العضو</label><select id="cu-m">${act.map(m => `<option value="${esc(m.num)}">${esc(m.name)} #${esc(m.num)}</option>`).join("")}</select>
    <div class="row"><div><label for="cu-q">العدد</label><input id="cu-q" type="number" min="1" value="1" inputmode="numeric"></div><div><label for="cu-d">تاريخ التسليم</label><input id="cu-d" type="date" value="${today()}"></div></div>
    <label for="cu-due">موعد الإرجاع <span class="req">*</span></label><input id="cu-due" type="date" min="${today()}">
    <label for="cu-n">ملاحظة (اختياري)</label><input id="cu-n" placeholder="مثلاً: لمخيم الشتوي">
    <button class="btn block" id="cu-give" style="margin-top:12px">تسليم</button>`
      : '<p class="muted" style="margin:0">أضف أدوات أولاً من الأسفل.</p>'
  }</div>
  <p class="grp">عند الأعضاء الآن</p><div class="card list">${
    open.length
      ? open
          .map(l => {
            const d = daysSince(l.from);
            return `<div class="it"><div class="grow"><b>${esc(l.assetName)}</b> <span class="muted">× ${+l.qty || 1}</span><div class="muted" style="font-size:13px">${esc(l.name)} #${esc(l.num)} · من <span dir="ltr">${esc(l.from)}</span>${l.due ? ` · ترجع <span dir="ltr">${esc(l.due)}</span>` : ""}${l.note ? " · " + esc(l.note) : ""}</div></div>${loanLate(l) ? '<span class="badge no">متأخرة</span>' : ""}<button class="btn sm soft" data-ret="${esc(l.id)}">إرجاع</button></div>`;
          })
          .join("")
      : '<p class="empty" style="margin:0">لا توجد عهدة عند أحد.</p>'
  }</div>
  <p class="grp">الأدوات</p><div class="card list">${assets.length ? assets.map(a => `<button class="it rowbtn" data-as="${esc(a.id)}"><div class="grow"><b>${esc(a.name)}</b><div class="muted" style="font-size:13px">العدد ${+a.qty || 0} · عند الأعضاء ${out(a.id)} · ${esc(a.cond || "سليمة")}${a.place ? " · " + esc(a.place) : ""}</div></div>${ICONS.edit}</button>`).join("") : '<p class="empty" style="margin:0">لا توجد أدوات بعد.</p>'}
    <button class="btn block soft" id="cu-add" style="margin-top:10px">+ إضافة أداة</button></div>
  ${done.length ? `<p class="grp">آخر المرجوعات</p><div class="card list">${done.map(l => `<div class="it"><div class="grow"><b>${esc(l.assetName)}</b> <span class="muted">× ${+l.qty || 1}</span><div class="muted" style="font-size:13px">${esc(l.name)} · <span dir="ltr">${esc(l.from)} → ${esc(l.to)}</span> · رجعت ${esc(l.returnCond || "")}</div></div></div>`).join("")}</div>` : ""}`;
  const assetFields = a => [
    { k: "name", label: "اسم الأداة", value: a?.name || "" },
    { k: "qty", label: "العدد الكلي", type: "number", value: a?.qty ?? 1 },
    { k: "cond", label: "الحالة", type: "select", value: a?.cond || "سليمة", options: COND },
    { k: "place", label: "مكان التخزين (اختياري)", value: a?.place || "" },
  ];
  $("#cu-add").onclick = () =>
    editSheet({
      title: "أداة جديدة",
      fields: assetFields(),
      onSave: async v => {
        if (!v.name || !(+v.qty > 0)) {
          toast("اكتب الاسم والعدد");
          return false;
        }
        await addDoc(collection(db, "assets"), { ...v, qty: +v.qty, createdAt: serverTimestamp() });
        toast("تمت إضافة الأداة");
        custodyPage();
      },
    });
  $("#main")
    .querySelectorAll("[data-as]")
    .forEach(
      b =>
        (b.onclick = () => {
          const a = assets.find(x => x.id === b.dataset.as);
          editSheet({
            title: a.name,
            fields: assetFields(a),
            onSave: async v => {
              if (!v.name || !(+v.qty >= out(a.id))) {
                toast(`يجب أن يكون العدد ${out(a.id)} أو أكثر`);
                return false;
              }
              await updateDoc(a.ref, { ...v, qty: +v.qty });
              toast("تم التعديل");
              custodyPage();
            },
            onDelete: out(a.id)
              ? null
              : async () => {
                  await deleteDoc(a.ref);
                  toast("تم حذف الأداة");
                  custodyPage();
                },
            note: out(a.id) ? "لا يمكن حذفها وبعضها عند الأعضاء." : "",
          });
        }),
    );
  $("#cu-give") &&
    ($("#cu-give").onclick = async () => {
      const a = assets.find(x => x.id === $("#cu-a").value),
        m = act.find(x => x.num === $("#cu-m").value),
        q = +$("#cu-q").value;
      if (!a || !m) return;
      const av = (+a.qty || 0) - out(a.id);
      if (!(q >= 1 && q <= av)) return toast(`المتوفر ${av} فقط`);
      const due = $("#cu-due").value;
      if (!due) return toast("حدّد موعد الإرجاع");
      if (due < ($("#cu-d").value || today())) return toast("يجب أن يكون موعد الإرجاع بعد التسليم");
      $("#cu-give").disabled = true;
      try {
        await addDoc(collection(db, "loans"), {
          assetId: a.id,
          assetName: a.name,
          num: m.num,
          name: m.name,
          qty: q,
          from: $("#cu-d").value || today(),
          due,
          note: $("#cu-n").value.trim(),
          open: true,
          by: S.user.uid,
          byName: S.profile.name || "",
          createdAt: serverTimestamp(),
        });
        toast(`انسلّمت لـ ${m.name.split(" ")[0]}`);
        custodyPage();
      } catch (e) {
        $("#cu-give").disabled = false;
        toast("تعذّر الحفظ: " + e.message);
      }
    });
  $("#main")
    .querySelectorAll("[data-ret]")
    .forEach(
      b =>
        (b.onclick = () => {
          const l = open.find(x => x.id === b.dataset.ret);
          editSheet({
            title: `${l.assetName} عند ${l.name}`,
            fields: [
              {
                k: "act",
                label: "ماذا تريد أن تفعل؟",
                type: "select",
                value: "ret",
                options: [
                  ["ret", "تسجيل الإرجاع"],
                  ["ext", "تمديد موعد الإرجاع"],
                ],
              },
              { k: "to", label: "تاريخ الإرجاع", type: "date", value: today() },
              { k: "returnCond", label: "حالتها عند الإرجاع", type: "select", value: "سليمة", options: COND },
              { k: "due", label: "موعد الإرجاع الجديد (للتمديد)", type: "date", value: l.due || "" },
            ],
            onSave: async v => {
              if (v.act === "ext") {
                if (!v.due || v.due < today()) {
                  toast("اختر موعداً جديداً من اليوم أو بعده");
                  return false;
                }
                await updateDoc(l.ref, { due: v.due });
                toast("انمدّد الموعد");
                return custodyPage();
              }
              await updateDoc(l.ref, { open: false, to: v.to || today(), returnCond: v.returnCond });
              if (v.returnCond !== "سليمة") {
                const a = assets.find(x => x.id === l.assetId);
                if (a) await updateDoc(a.ref, { cond: v.returnCond });
              }
              toast("تم الإرجاع");
              custodyPage();
            },
            onDelete: async () => {
              await deleteDoc(l.ref);
              toast("تم حذف التسليم");
              custodyPage();
            },
            delLabel: "حذف التسليم (إن سُجّل خطأً)",
          });
        }),
    );
}
Object.assign(LEAD, {
  async custody() {
    return custodyPage();
  },
});
