// أرقام التنبيه على التبويبات
import { sideBadge } from "./sidebar.js";
import { loanLate } from "../shared/custody.js";
import { myPayments } from "../shared/data.js";
import { feeDue, joinDue, lateOf, paidMonths } from "../shared/fees.js";
import { TK_NOT, tasksOfYear } from "../shared/tasks.js";
import { collection, db, doc, getDoc, getDocs, query, where } from "./firebase.js";
import { S, activeYear } from "./state.js";
import { $ } from "./utils.js";

function setBadge(id, n) {
  const b = $("#" + id);
  if (!b) return;
  b.textContent = n > 9 ? "9+" : n;
  b.classList.toggle("hidden", !n);
  sideBadge(id.replace("-bdg", ""), n);
}
// الأرقام على التبويبات: «سجلي» = أشياء لازم يتصرّف فيها
export async function updateBadges() {
  const num = S.profile?.memberNumber;
  if (!num) return;
  try {
    let n = 0;
    const m = S.member || {};
    if (feeDue(m)) {
      const pm = paidMonths(await myPayments(num));
      if (lateOf(pm).length || (joinDue(m) && !pm.join)) n++;
    }
    const tasks = await tasksOfYear(activeYear());
    const st = await Promise.all(
      tasks.map(t =>
        getDoc(doc(db, "tasks", t.id, "status", num))
          .then(d => (d.exists() ? d.data().state : null))
          .catch(() => null),
      ),
    );
    n += st.filter(x => x === TK_NOT).length;
    const lq = await getDocs(query(collection(db, "loans"), where("num", "==", num), where("open", "==", true)));
    n += lq.docs.filter(d => loanLate(d.data())).length;
    setBadge("rec-bdg", n);
  } catch (e) {}
}
