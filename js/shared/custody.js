// العهدة: حسابات مشتركة وعهدة العضو
import { collection, db, getDocs, query, where } from "../core/firebase.js";
import { ICONS } from "../core/icons.js";
import { S } from "../core/state.js";
import { $, esc, today } from "../core/utils.js";

export const COND = ["سليمة", "تحتاج صيانة", "تالفة", "مفقودة"];
export const loanLate = l => !!l.due && l.due < today();
export async function renderMyCustody() {
  const box = $("#cu-card");
  if (!box) return;
  try {
    const q = await getDocs(query(collection(db, "loans"), where("num", "==", S.profile.memberNumber), where("open", "==", true)));
    if (q.empty) return;
    box.innerHTML = `<div class="card"><h3><span class="ii">${ICONS.custody}</span>عهدتي</h3><div class="list">${q.docs
      .map(d => {
        const l = d.data();
        return `<div class="it"><div class="grow"><b>${esc(l.assetName)}</b> <span class="muted">× ${+l.qty || 1}</span><div class="muted" style="font-size:13px">من <span dir="ltr">${esc(l.from)}</span>${l.due ? ` · ترجعها قبل <span dir="ltr">${esc(l.due)}</span>` : ""}</div></div>${loanLate(l) ? '<span class="badge no">متأخرة</span>' : ""}</div>`;
      })
      .join("")}</div>
      <p class="muted" style="margin:8px 0 0;font-size:13px">للإرجاع سلّمها لأمين العهدة.</p></div>`;
  } catch (e) {}
}
