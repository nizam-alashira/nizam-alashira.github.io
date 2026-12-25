// لوحة الشرف
import { setDoc as _setDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { INACTIVE } from "../core/constants.js";
import { db, doc, getDoc } from "../core/firebase.js";
import { ICONS } from "../core/icons.js";
import { S, activeYear, isStaff } from "../core/state.js";
import { $, esc, pct, shortName, today } from "../core/utils.js";
import { computeStats } from "./commitment.js";
import { allMembers, monthRecords } from "./data.js";

// لوحة الشرف بتنحسب تلقائياً من حضور السنة الحالية (أعلى 10، وعند التساوي الأقل تأخير ومغادرة)
let honorTimer = null;
export const queueHonor = () => {
  clearTimeout(honorTimer);
  honorTimer = setTimeout(updateHonor, 2500);
};
export async function updateHonor() {
  if (!isStaff()) return;
  try {
    const y = activeYear();
    const [members, recs] = await Promise.all([allMembers(), Promise.all(Array.from({ length: 12 }, (_, i) => monthRecords(i + 1, y)))]);
    const prevY = S.year;
    S.year = y;
    const top = members
      .filter(m => !INACTIVE.has(m.status))
      .map(m => {
        const r = {};
        recs.forEach((mr, i) => {
          if (mr[m.num]) r[i + 1] = mr[m.num].status;
        });
        const st = computeStats(r, m);
        return { name: m.name, rate: st.rate, pen: st.c["متأخر"] + st.c["مغادرة مبكرة"] };
      })
      .filter(x => x.rate != null)
      .sort((a, b) => b.rate - a.rate || a.pen - b.pen)
      .slice(0, 10)
      .map(x => ({ name: shortName(x.name), rate: pct(x.rate) }));
    S.year = prevY;
    await _setDoc(doc(db, "public", "honor"), { list: top, updated: today(), year: y });
  } catch (e) {}
}
export const warmHonor = () => getDoc(doc(db, "public", "honor"));
export async function renderHonor() {
  const el = $("#honor");
  if (!el) return;
  try {
    const h = await getDoc(doc(db, "public", "honor"));
    if (!h.exists() || !(h.data().list || []).length || (h.data().year && h.data().year !== activeYear())) {
      el.remove();
      return;
    }
    el.innerHTML = `<h3><span class="ii">${ICONS.award}</span>لوحة الشرف</h3>${h
      .data()
      .list.map(
        (x, i) =>
          `<div class="list"><div class="it"><b>${i + 1}</b><div class="grow">${esc(shortName(x.name))}</div><span class="pill">${esc(x.rate)}</span></div></div>`,
      )
      .join("")}<p class="muted">آخر تحديث: ${esc(h.data().updated || "")}</p>`;
  } catch (e) {
    el.remove();
  }
}
