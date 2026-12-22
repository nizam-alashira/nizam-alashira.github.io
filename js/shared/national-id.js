// الرقم الوطني: محفوظ في مكان خاص
import {
  collection as _collection,
  deleteField,
  doc as _doc,
  getDocs as _getDocs,
  writeBatch as _writeBatch,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { toast } from "../core/dialogs.js";
import { audit, db, dirty, doc, getDoc } from "../core/firebase.js";
import { has } from "../core/state.js";
import { saveBackup } from "./backup-store.js";

// محفوظ لحاله في private/{رقم العضوية}، ويقرأه العضو نفسه وأمين السر ومدير النظام فقط
export async function nidOf(m, num) {
  if (m?.nationalId) return m.nationalId;
  try {
    const d = await getDoc(doc(db, "private", num || m.num));
    return d.exists() ? d.data().nationalId || "" : "";
  } catch (e) {
    return "";
  }
}
export const noNid = d => {
  const { nationalId, ...x } = d;
  return x;
};
// نقل الأرقام من بيانات الأعضاء إلى المكان المحمي: من حساب مدير النظام، بعد حفظ نسخة احتياطية، والنقل والحذف في عملية واحدة
export async function moveNids() {
  if (!has("admin")) return;
  try {
    const old = (await _getDocs(_collection(db, "members"))).docs.filter(d => d.data().nationalId);
    if (!old.length) return;
    await saveBackup();
    for (let i = 0; i < old.length; i += 150) {
      const b = _writeBatch(db);
      old.slice(i, i + 150).forEach(d => {
        b.set(_doc(db, "private", d.id), { nationalId: d.data().nationalId });
        b.update(_doc(db, "members", d.id), { nationalId: deleteField() });
      });
      await b.commit();
    }
    dirty();
    audit("حماية الأرقام الوطنية", `${old.length} عضواً`);
    toast("نُقلت الأرقام الوطنية إلى مكان محمي", true);
  } catch (e) {
    console.warn("moveNids", e);
  }
}
