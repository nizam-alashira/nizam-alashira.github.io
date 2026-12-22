// الملاحظات
import { editSheet, toast } from "../core/dialogs.js";
import { addDoc, collection, db, deleteDoc, updateDoc } from "../core/firebase.js";
import { ICONS } from "../core/icons.js";
import { backBtn } from "../core/navigation.js";
import { S, has } from "../core/state.js";
import { $, esc, today } from "../core/utils.js";
import { allMembers, noteDocs } from "../shared/data.js";
import { LEAD } from "./registry.js";

Object.assign(LEAD, {
  async notes() {
    const members = await allMembers();
    const s = await noteDocs(members);
    const name = n => members.find(m => m.num === n)?.name || n;
    $("#main").innerHTML = `${backBtn()}<h2 class="sec">الملاحظات</h2>
  <div class="card"><h3>ملاحظة جديدة</h3><label for="nt-m" style="margin-top:0">العضو</label><select id="nt-m">${members.map(m => `<option value="${esc(m.num)}">#${m.num} – ${esc(m.name)}</option>`).join("")}</select>
  <label for="nt-t">الملاحظة</label><textarea id="nt-t"></textarea>
  <label for="nt-v">من يراها؟</label><select id="nt-v"><option value="internal">القيادة فقط (داخلية)</option><option value="member">العضو والقيادة</option></select>
  <button class="btn block" id="nt-save">حفظ الملاحظة</button></div>
  <div class="card list">${
    s.docs
      .map(d => {
        const n = d.data();
        return `<div class="it"><div class="grow"><b>${esc(name(n.num))}</b> <span class="pill">${n.visibility === "member" ? "ظاهرة للعضو" : "داخلية"}</span><p style="margin:4px 0" data-notr>${esc(n.text)}</p><div class="muted">${esc(n.date)} · ${esc(n.byName || "")}</div></div>${has("admin") || n.by === S.user.uid ? `<button class="edbtn" data-ned="${esc(d.id)}" aria-label="تعديل الملاحظة أو حذفها">${ICONS.edit}</button>` : ""}</div>`;
      })
      .join("") || '<p class="muted">لا ملاحظات.</p>'
  }</div>`;
    // تعديل الملاحظة أو حذفها (لكاتبها أو لمدير النظام)
    $("#main")
      .querySelectorAll("[data-ned]")
      .forEach(
        b =>
          (b.onclick = () => {
            const d = s.docs.find(x => x.id === b.dataset.ned),
              n = d.data();
            editSheet({
              title: `ملاحظة على ${name(n.num)}`,
              fields: [
                { k: "text", label: "الملاحظة", type: "textarea", value: n.text },
                {
                  k: "visibility",
                  label: "من يراها؟",
                  type: "select",
                  value: n.visibility,
                  options: [
                    ["internal", "القيادة فقط (داخلية)"],
                    ["member", "العضو والقيادة"],
                  ],
                },
              ],
              onSave: async v => {
                if (!v.text) {
                  toast("اكتب الملاحظة");
                  return false;
                }
                await updateDoc(d.ref, v);
                toast("تم التعديل");
                LEAD.notes();
              },
              onDelete: async () => {
                await deleteDoc(d.ref);
                toast("تم الحذف");
                LEAD.notes();
              },
            });
          }),
      );
    $("#nt-save").onclick = async () => {
      const t = $("#nt-t").value.trim();
      if (!t) return toast("اكتب الملاحظة");
      if ($("#nt-save").disabled) return;
      $("#nt-save").disabled = true;
      await addDoc(collection(db, "notes"), {
        num: $("#nt-m").value,
        text: t,
        visibility: $("#nt-v").value,
        date: today(),
        by: S.user.uid,
        byName: S.profile.name || "",
      });
      toast("تم الحفظ");
      LEAD.notes();
    };
  },
});
