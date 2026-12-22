// سجل العمليات
import { collection, db, getDocs, limit, orderBy, query } from "../core/firebase.js";
import { backBtn } from "../core/navigation.js";
import { $, esc } from "../core/utils.js";
import { LEAD } from "./registry.js";

Object.assign(LEAD, {
  async audit() {
    const s = await getDocs(query(collection(db, "audit"), orderBy("at", "desc"), limit(100)));
    $("#main").innerHTML =
      `${backBtn()}<h2 class="sec">سجل العمليات</h2><div class="card"><div class="tbl-wrap"><table><tr><th>الوقت</th><th>من</th><th>العملية</th></tr>
  ${s.docs
    .map(d => {
      const a = d.data();
      return `<tr><td class="muted">${a.at?.toDate ? a.at.toDate().toLocaleString("en-GB") : ""}</td><td>${esc(a.byName)}</td><td>${esc(a.action)} <span class="muted">${esc(a.detail)}</span></td></tr>`;
    })
    .join("")}</table></div>${s.empty ? '<p class="empty">لا عمليات مسجلة بعد.</p>' : ""}</div>`;
  },
});
