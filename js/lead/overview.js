// المتابعة
import { INACTIVE } from "../core/constants.js";
import { toast } from "../core/dialogs.js";
import { ICONS } from "../core/icons.js";
import { backBtn } from "../core/navigation.js";
import { isStaff, viewYear, yearPick } from "../core/state.js";
import { $, esc, pct } from "../core/utils.js";
import { bindCharts, chartsHTML } from "../shared/charts.js";
import { activatedCount, allMembers } from "../shared/data.js";
import { fuList, fuRow, fuTitle, rowsOf } from "../shared/follow-up.js";
import { flG } from "../shared/foulard.js";
import { groupByRaht, rankTag } from "../shared/groups.js";
import { updateHonor } from "../shared/honor.js";
import { LEAD } from "./registry.js";

Object.assign(LEAD, {
  async overview() {
    const members = await allMembers();
    const { byMonth: recsByMonth, rows } = await rowsOf(members, viewYear());
    const active = rows.filter(r => !r.st.inactive),
      withRate = active.filter(r => r.st.rate != null);
    const avg = withRate.length ? withRate.reduce((a, r) => a + r.st.rate, 0) / withRate.length : null;
    const alerted = active.filter(r => r.st.alerts.length),
      fu = fuList(active);
    const g = groupByRaht(rows);
    activatedCount(members).then(n => {
      const e = $("#ov-act");
      if (e) e.textContent = n;
    });
    $("#main").innerHTML = `${backBtn()}<h2 class="sec">المتابعة</h2>${yearPick()}
  <div class="kpis" style="margin-bottom:14px"><div class="kpi"><div class="v">${members.length}</div><div class="l">الأعضاء المضافون</div></div>
  <div class="kpi"><div class="v" id="ov-act">…</div><div class="l">الحسابات المفعّلة</div></div>
  <div class="kpi"><div class="v">${pct(avg)}</div><div class="l">الالتزام العام</div></div>
  <div class="kpi"><div class="v">${alerted.length}</div><div class="l">عليهم تنبيه</div></div>
</div>
  ${fu.length ? `<div class="card fuc"><h3>${fuTitle(fu.length)}</h3>${fu.map(fuRow).join("")}<div class="mlg"><span><i style="background:var(--bad)"></i>انقطاع</span><span><i style="background:#E0A021"></i>متقطع</span><span><i style="background:#98A2B3"></i>اعتذارات</span></div></div>` : ""}
  ${chartsHTML(
    members.filter(m => !INACTIVE.has(m.status)),
    recsByMonth,
    rows,
  )}
  ${isStaff() ? `<button class="btn block soft" id="ov-honor" style="margin:0 0 14px"><span class="ii">${ICONS.award}</span>تحديث لوحة الشرف للأعضاء</button>` : ""}
  ${Object.entries(g)
    .filter(([, l]) => l.length)
    .map(
      ([r, l]) => `<div class="card"><h3 class="flr">${flG(r, 32)}<span>${esc(r)}</span></h3>
  ${l
    .map(
      x => `<div class="ovr"><div class="between"><b>${esc(x.name)}${rankTag(x)}</b><span class="ovv">${x.st.inactive ? `<span class="pill">${esc(x.status)}</span>` : `<span class="pct">${pct(x.st.rate)}</span><span class="pill r-${x.st.rating.split(" ")[0]}">${x.st.rating}</span>`}</span></div>
    ${x.st.alerts.length ? `${x.st.alerts.map(a => `<div class="ova ${a.k}"><span class="ii">${ICONS.warn}</span><span>${a.t}</span></div>`).join("")}` : ""}</div>`,
    )
    .join("")}</div>`,
    )
    .join("")}`;
    bindCharts();
    const hb = $("#ov-honor");
    if (hb)
      hb.onclick = async () => {
        await updateHonor();
        toast("تم تحديث لوحة الشرف");
      };
  },
});
