// خطة العشيرة
import { MONTHS } from "../core/constants.js";
import { ask, editSheet, toast } from "../core/dialogs.js";
import { addDoc, audit, collection, db, deleteDoc, doc, getDocs, orderBy, query, updateDoc } from "../core/firebase.js";
import { ICONS } from "../core/icons.js";
import { backBtn } from "../core/navigation.js";
import { OFF, S, activeYear, typesFor, viewYear, yearPick } from "../core/state.js";
import { $, esc, today } from "../core/utils.js";
import { ymLabel } from "../shared/fees.js";
import { planAxes } from "../shared/tasks.js";
import { LEAD } from "./registry.js";

Object.assign(LEAD, {
  async plan() {
    const yr = viewYear();
    const all = await getDocs(query(collection(db, "plan"), orderBy("date")));
    const s = { docs: all.docs.filter(d => String(d.data().date || "").startsWith(yr + "-")) };
    $("#main").innerHTML = `${backBtn()}<h2 class="sec">خطة العشيرة ${yr}</h2>${yearPick()}
  <div class="card"><h3>إضافة للخطة</h3>
  <label for="pl-m" style="margin-top:0">الشهر</label><select id="pl-m">${MONTHS.map((n, i) => `<option value="${i + 1}" ${OFF(typesFor(yr)[i]) ? "disabled" : ""}>${n} – ${typesFor(yr)[i]}</option>`).join("")}</select>
  <div class="row wrap"><div><label for="pl-d">التاريخ</label><input id="pl-d" type="date"></div><div><label for="pl-y">النوع</label><select id="pl-y"><option>لقاء</option><option>نشاط</option><option>تطوع</option><option>دورة تأهيلية</option><option>مؤتمر</option></select></div></div>
  <label for="pl-t">العنوان</label><input id="pl-t">
  <label for="pl-n">عدد المحاور</label><select id="pl-n"><option value="1">محور واحد</option><option value="2">محورين</option></select>
  <div id="pl-axs"></div>
  <button class="btn block" id="pl-save">إضافة للخطة</button></div>
  <div class="card list">${
    s.docs
      .map(d => {
        const p = d.data();
        return `<div class="it"><div class="grow"><b>${esc(p.title)}</b><div class="muted">${p.ym ? esc(ymLabel(p.ym)) + " · " : ""}<span dir="ltr">${esc(p.date)}</span> · ${esc(p.type)}</div>${
          planAxes(p).length
            ? `<div class="muted" style="font-size:13px" data-notr>${planAxes(p)
                .map((a, i) => `${i + 1}. ${esc(a)}`)
                .join(" · ")}</div>`
            : ""
        }</div><button class="edbtn" data-ped="${esc(d.id)}" aria-label="تعديل">${ICONS.edit}</button><button class="btn sm danger" data-del="${esc(d.id)}">حذف</button></div>`;
      })
      .join("") || `<p class="muted">خطة ${yr} فارغة. أضف أول بند من الأعلى.</p>`
  }</div>`;
    const axIn = () => {
      const n = +$("#pl-n").value,
        old = [...document.querySelectorAll("[data-ax]")].map(i => i.value);
      $("#pl-axs").innerHTML = Array.from(
        { length: n },
        (_, i) =>
          `<label for="pl-ax${i}">اسم المحور ${n > 1 ? (i ? "الثاني" : "الأول") : ""}</label><input id="pl-ax${i}" data-ax="${i}" value="${esc(old[i] || "")}">`,
      ).join("");
    };
    axIn();
    $("#pl-n").onchange = axIn;
    // البند مربوط بشهر من الخطة: نوعه من نوع الشهر، وتاريخه جوّا الشهر (المؤتمر ممكن بالشهر اللي قبله)
    const mm2 = m => String(m).padStart(2, "0"),
      lastDay = m => new Date(yr, m, 0).getDate();
    const pickM = () => {
      const m = +$("#pl-m").value,
        ty = typesFor(yr)[m - 1],
        d = $("#pl-d");
      d.min = ty === "مؤتمر" && m > 1 ? `${yr}-${mm2(m - 1)}-01` : `${yr}-${mm2(m)}-01`;
      d.max = `${yr}-${mm2(m)}-${lastDay(m)}`;
      if (!d.value || d.value < d.min || d.value > d.max) d.value = today() >= d.min && today() <= d.max ? today() : `${yr}-${mm2(m)}-01`;
      if ([...$("#pl-y").options].some(o => o.value === ty)) $("#pl-y").value = ty;
    };
    {
      const cm = new Date().getMonth() + 1,
        first =
          [...$("#pl-m").options].find(o => !o.disabled && +o.value >= (yr === activeYear() ? cm : 1)) ||
          [...$("#pl-m").options].find(o => !o.disabled);
      if (first) $("#pl-m").value = first.value;
    }
    pickM();
    $("#pl-m").onchange = pickM;
    $("#pl-save").onclick = async () => {
      const t = $("#pl-t").value.trim(),
        d = $("#pl-d").value;
      if (!t || !d) return toast("أدخل التاريخ والعنوان");
      const axes = [...document.querySelectorAll("[data-ax]")].map(i => i.value.trim());
      if (axes.some(a => !a)) return toast(axes.length > 1 ? "اكتب اسم المحورين" : "اكتب اسم المحور");
      if (!d.startsWith(yr + "-")) return toast(`يجب أن يكون التاريخ في سنة ${yr}، أو غيّر السنة من الأعلى`);
      const pm = +$("#pl-m").value;
      if (d < $("#pl-d").min || d > $("#pl-d").max) return toast(`يجب أن يكون التاريخ في ${MONTHS[pm - 1]}`);
      if ($("#pl-save").disabled) return;
      $("#pl-save").disabled = true;
      await addDoc(collection(db, "plan"), {
        date: d,
        ym: `${yr}-${String(pm).padStart(2, "0")}`,
        type: $("#pl-y").value,
        title: t,
        axes,
        by: S.user.uid,
      });
      audit("خطة", t);
      LEAD.plan();
    };
    $("#main")
      .querySelectorAll("[data-del]")
      .forEach(
        b =>
          (b.onclick = async () => {
            if (await ask("حذف من الخطة؟", "حذف")) {
              await deleteDoc(doc(db, "plan", b.dataset.del));
              audit("حذف من الخطة", b.dataset.del);
              LEAD.plan();
            }
          }),
      );
    $("#main")
      .querySelectorAll("[data-ped]")
      .forEach(
        b =>
          (b.onclick = () => {
            const d = s.docs.find(x => x.id === b.dataset.ped),
              p = d.data();
            editSheet({
              title: "تعديل بند الخطة",
              fields: [
                { k: "date", label: "التاريخ", type: "date", value: p.date },
                { k: "type", label: "النوع", type: "select", value: p.type, options: ["لقاء", "نشاط", "تطوع", "دورة تأهيلية", "مؤتمر"] },
                { k: "title", label: "العنوان", value: p.title },
                { k: "ax1", label: "المحور الأول", value: planAxes(p)[0] || "" },
                { k: "ax2", label: "المحور الثاني (اتركه فارغاً إن كان محوراً واحداً)", value: planAxes(p)[1] || "" },
              ],
              onSave: async v => {
                if (!v.title || !v.date) {
                  toast("أدخل التاريخ والعنوان");
                  return false;
                }
                if (!v.ax1) {
                  toast("اكتب اسم المحور الأول");
                  return false;
                }
                v.axes = [v.ax1, v.ax2].filter(Boolean);
                delete v.ax1;
                delete v.ax2;
                v.ym = v.type === "مؤتمر" && p.ym ? p.ym : v.date.slice(0, 7);
                await updateDoc(d.ref, v);
                audit("تعديل الخطة", v.title);
                toast("تم التعديل");
                LEAD.plan();
              },
            });
          }),
      );
  },
});
