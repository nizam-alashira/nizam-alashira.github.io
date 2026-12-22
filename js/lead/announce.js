// نشر إعلان
import { serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { ask, editSheet, toast } from "../core/dialogs.js";
import { addDoc, audit, collection, db, deleteDoc, doc, getDocs, limit, orderBy, query, updateDoc } from "../core/firebase.js";
import { ICONS } from "../core/icons.js";
import { backBtn } from "../core/navigation.js";
import { S } from "../core/state.js";
import { $, addDaysISO, compressImage, esc, today } from "../core/utils.js";
import { annFrom, annState, annUntil } from "../shared/announcements.js";
import { LEAD } from "./registry.js";

Object.assign(LEAD, {
  async announce() {
    const s = await getDocs(query(collection(db, "announcements"), orderBy("createdAt", "desc"), limit(30)));
    $("#main").innerHTML = `${backBtn()}<h2 class="sec">إعلان جديد</h2>
  <div class="card"><h3>إعلان جديد</h3><label for="an-t" style="margin-top:0">العنوان</label><input id="an-t"><label for="an-b">النص</label><textarea id="an-b"></textarea>
  <label>صور (اختياري، حتى 3 صور)</label><label class="filebtn" for="an-i">${ICONS.img}<span>إضافة صور</span></label><input id="an-i" type="file" accept="image/*" multiple class="hidden"><div id="an-prev" class="prev"></div>
  <div class="row"><div><label for="an-fr">يظهر من</label><input id="an-fr" type="date" value="${today()}"></div><div><label for="an-to">حتى</label><input id="an-to" type="date" value="${addDaysISO(today(), 7)}"></div></div>
  <p class="muted" style="margin:6px 0 0;font-size:13px">المدة الافتراضية أسبوع. بعد آخر يوم يختفي عند الأعضاء ويُحذف.</p>
  <label for="an-g">موجّه إلى</label><select id="an-g"><option value="all">العشيرة كلها</option>${S.settings.rahts.map(r => `<option>${esc(r)}</option>`).join("")}</select>
  <button class="btn block" id="an-save">نشر الإعلان</button></div>
  <div class="card list"><h3>الإعلانات المنشورة</h3>${s.docs.map(d => `<div class="it"><div class="grow"><b>${esc(d.data().title)}</b><div class="muted"><span dir="ltr">${esc(annFrom(d.data()))} → ${esc(annUntil(d.data()))}</span> · ${{ on: "ظاهر", soon: "لم يبدأ بعد", over: "انتهى" }[annState(d.data())]}</div></div><button class="edbtn" data-aed="${esc(d.id)}" aria-label="تعديل">${ICONS.edit}</button><button class="btn sm danger" data-del="${esc(d.id)}">حذف</button></div>`).join("") || '<p class="muted">لا شيء بعد.</p>'}</div>`;
    let imgs = [];
    $("#an-i").onchange = async e => {
      const files = [...e.target.files].slice(0, 3);
      if (e.target.files.length > 3) toast("الحد 3 صور؛ أخذنا أول 3");
      imgs = await Promise.all(files.map(f => compressImage(f)));
      $("#an-prev").innerHTML = imgs.map(d => `<img src="${d}" alt="معاينة صورة الإعلان">`).join("");
    };
    $("#an-save").onclick = async () => {
      const t = $("#an-t").value.trim(),
        b = $("#an-b").value.trim();
      if (!t || !b) return toast("أكمل العنوان والنص");
      const fr = $("#an-fr").value || today(),
        to = $("#an-to").value || addDaysISO(fr, 7);
      if (to < fr) return toast("يجب أن يكون تاريخ النهاية بعد البداية");
      $("#an-save").disabled = true;
      await addDoc(collection(db, "announcements"), {
        title: t,
        body: b,
        images: imgs,
        target: $("#an-g").value,
        date: today(),
        from: fr,
        until: to,
        by: S.user.uid,
        byName: S.profile.name || "",
        createdAt: serverTimestamp(),
      });
      audit("إعلان", t);
      toast("تم النشر");
      LEAD.announce();
    };
    $("#main")
      .querySelectorAll("[data-del]")
      .forEach(
        b =>
          (b.onclick = async () => {
            if (await ask("حذف الإعلان؟", "حذف")) {
              await deleteDoc(doc(db, "announcements", b.dataset.del));
              audit("حذف إعلان", b.dataset.del);
              LEAD.announce();
            }
          }),
      );
    $("#main")
      .querySelectorAll("[data-aed]")
      .forEach(
        b =>
          (b.onclick = () => {
            const d = s.docs.find(x => x.id === b.dataset.aed),
              a = d.data();
            editSheet({
              title: "تعديل الإعلان",
              fields: [
                { k: "title", label: "العنوان", value: a.title },
                { k: "body", label: "النص", type: "textarea", value: a.body },
                { k: "target", label: "موجّه إلى", type: "select", value: a.target, options: [["all", "العشيرة كلها"], ...S.settings.rahts] },
                { k: "from", label: "يظهر من", type: "date", value: annFrom(a) },
                { k: "until", label: "حتى", type: "date", value: annUntil(a) },
              ],
              onSave: async v => {
                if (!v.title || !v.body) {
                  toast("أكمل العنوان والنص");
                  return false;
                }
                await updateDoc(d.ref, v);
                audit("تعديل إعلان", v.title);
                toast("تم التعديل");
                LEAD.announce();
              },
            });
          }),
      );
  },
});
