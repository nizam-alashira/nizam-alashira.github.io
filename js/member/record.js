// تبويب سجلي
import { COUNTS, MONTHS } from "../core/constants.js";
import { LANG } from "../core/i18n.js";
import { ICONS } from "../core/icons.js";
import { MT, OFF, S, activeYear, viewYear } from "../core/state.js";
import { $, esc, fmtMoney, pct } from "../core/utils.js";
import { alertHTML, computeStats, onceN, timesRow } from "../shared/commitment.js";
import { renderMyCustody } from "../shared/custody.js";
import { myPayments, myRecords } from "../shared/data.js";
import { extraHTML, extraStats } from "../shared/extra-participation.js";
import { feeDue, feeMonthsAll, joinDue, lateOf, monthLegend, monthStrip, paidMonths, paymentYm, ymLabel } from "../shared/fees.js";
import { prevRecs } from "../shared/follow-up.js";
import { renderMyTasks } from "../shared/tasks.js";
import { myNotes } from "./home.js";

// حلقة الالتزام ومربعات الأشهر: في «سجلي»، وفي لوحة العضو على اللابتوب
export const ringHTML = st => `<div>${(() => {
    const C = 2 * Math.PI * 74,
      v = st.rate || 0;
    return `<div class="ring"><svg viewBox="0 0 190 190" aria-hidden="true"><defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#B8102A"/><stop offset="1" stop-color="#FF5A5F"/></linearGradient></defs><circle cx="95" cy="95" r="74" fill="none" stroke="var(--track)" stroke-width="15"/>${v > 0 ? `<circle cx="95" cy="95" r="74" fill="none" stroke="url(#rg)" stroke-width="15" stroke-linecap="round" stroke-dasharray="${(C * v).toFixed(1)} 999"/>` : ""}</svg>
      <div class="rv0">${st.rate == null ? "<b>—</b>" : `<b dir="ltr" data-cu="${Math.round(v * 100)}" data-suf="%">${pct(st.rate)}</b><span class="pill r-${st.rating.split(" ")[0]}">${st.rating}</span>`}</div></div>`;
  })()}
    <p class="rsum">${st.rate == null ? "تظهر نسبتك بعد أول لقاء يُسجَّل فيه حضورك." : LANG === "en" ? `Attended <b>${st.ok}</b> of <b>${st.reg}</b> recorded meetings and activities` : `حضرت <b>${st.ok}</b> من أصل <b>${st.reg}</b> ${st.reg === 1 ? "لقاء ونشاط" : "لقاءات وأنشطة"} سُجّلت`}</p></div>`;
export const monthsHTML = (recs, types) => `<div class="ms">${MONTHS.map((mn, i) => {
      const s = recs[i + 1],
        k = s === "حاضر" ? "ok" : s && s.startsWith("غائب") ? "no" : s ? "wa1" : OFF(types[i]) ? "off" : "",
        cur = i === new Date().getMonth() && viewYear() === activeYear();
      return `<div class="${k}" style="--i:${i}" title="${esc(`${mn}: ${s || types[i]}`)}"><i>${k === "ok" ? ICONS.check : k === "no" ? ICONS.x : k === "wa1" ? ICONS.clock : ""}</i><span class="${cur ? "cur" : ""}">${i + 1}</span></div>`;
    }).join("")}</div>`;
// تجهيز بيانات «سجلي» قبل فتحها
export async function warmRecord() {
  const num = S.profile.memberNumber,
    recs = await myRecords(num);
  await Promise.all([myPayments(num), myNotes(num), extraStats(num), prevRecs(num, recs)]);
}
export async function viewRecord() {
  const at = S.renderToken;
  const num = S.profile.memberNumber;
  const tms = {};
  const [recs, pays, notes] = await Promise.all([myRecords(num, tms), myPayments(num), myNotes(num)]);
  const m = S.member || {};
  const st = computeStats(recs, m, await prevRecs(num, recs)),
    extra = extraHTML(await extraStats(num), "حضرت");
  if (S.renderToken !== at) return;
  const pm = paidMonths(pays);
  const fee = +S.settings.monthlyFee || 0;
  const due = feeDue(m);
  const late = due ? lateOf(pm).length : 0,
    jd = joinDue(m) && !pm.join,
    jf = +S.settings.joinFee || 0;
  const types = MT();
  const pastYears = [];
  for (let y = activeYear(); y >= 2026; y--) pastYears.push(y);
  $("#main").innerHTML =
    `  ${pastYears.length > 1 ? `<div class="ypick"><label for="rec-y">السنة</label><select id="rec-y">${pastYears.map(y => `<option ${y === viewYear() ? "selected" : ""}>${y}</option>`).join("")}</select></div>` : ""}
  ${ringHTML(st)}
  <div class="card"><div class="between" style="margin-bottom:12px"><h3 style="margin:0">أشهر السنة</h3>${st.conf ? `<span class="muted">المؤتمر: <b class="st-${esc(st.conf.split(" ")[0])}">${esc(st.conf)}</b></span>` : ""}</div>
    ${monthsHTML(recs, types)}
    <div class="mlg"><span><i style="background:var(--okb)"></i>حاضر</span><span><i style="background:var(--warnb)"></i>متأخر أو غادر مبكراً</span><span><i style="background:var(--badb)"></i>غائب</span></div>
    <details class="more"><summary>التفاصيل</summary>
    <div class="kpis" style="margin-bottom:12px">
      <div class="kpi"><div class="v">${st.mReg ? `${st.mOk} من ${st.mReg}` : "—"}</div><div class="l">حضور اللقاءات</div></div>
      <div class="kpi"><div class="v">${st.aReg ? `${st.aOk} من ${st.aReg}` : "—"}</div><div class="l">المشاركة في الأنشطة</div></div>
      <div class="kpi"><div class="v">${st.c["غائب"]}</div><div class="l">غياب</div></div>
      <div class="kpi"><div class="v">${st.c["متأخر"]}</div><div class="l">تأخير</div></div>
    </div><div class="tbl-wrap"><table class="rec"><tr><th>الشهر</th><th>النوع</th><th>الحضور</th><th>الوقت</th></tr>
  ${MONTHS.map((mn, i) => {
    const s = recs[i + 1] || (OFF(types[i]) ? types[i] : "—");
    const tm = COUNTS.has(s) ? tms[i + 1] || {} : {};
    return `<tr><td>${mn}</td><td class="muted">${types[i]}</td><td class="st-${esc(s.split(" ")[0])}">${esc(s)}</td><td class="muted" dir="ltr" style="text-align:end;white-space:nowrap">${esc(tm.time || "")}${tm.leave ? " → " + esc(tm.leave) : ""}</td></tr>`;
  }).join("")}
  </table></div></details></div>
  ${extra}
  <div class="card"><h3>نواقصي</h3>
    ${st.alerts.length ? st.alerts.map(a => alertHTML(a.k === "cut" ? { k: a.k, t: st.last ? `اشتقنا إليك. آخر حضور لك كان في شهر ${st.last.m}${st.last.y !== activeYear() ? " سنة " + st.last.y : ""}` : "اشتقنا إليك. ننتظرك في اللقاء القادم" } : a.k === "gap" ? { k: a.k, t: `غبت ${onceN(st.c["غائب"])} هذه السنة` } : a.k === "exc" ? { k: a.k, t: `اعتذرت ${timesRow(st.exc)}` } : a)).join("") : '<p class="muted">لا تنبيهات عليك. استمر</p>'}
    ${
      due
        ? `<div class="kpis" style="margin-top:8px">
      <div class="kpi"><div class="v">${fmtMoney(late * fee + (jd ? jf : 0))}</div><div class="l">المطلوب مني حتى اليوم</div></div>
      <div class="kpi"><div class="v">${late}</div><div class="l">أشهر متأخرة</div></div>
    </div>
    ${jd ? `<div class="alert"><span class="ii">${ICONS.warn}</span>رسوم الانتساب: ${fmtMoney(jf)} غير مدفوعة</div>` : ""}
`
        : ""
    }
  </div>
  ${notes.length ? `<div class="card"><h3>ملاحظات القيادة لك</h3>${notes.map(n => `<div class="note"><p data-notr>${esc(n.text)}</p><span class="muted" dir="ltr">${esc(n.date || "")}</span></div>`).join("")}</div>` : ""}
  <div id="tk-card"></div>
  <div id="cu-card"></div>
  <div class="card"><h3>رسومي الشهرية</h3>${(() => {
    const pm = paidMonths(pays);
    return (
      monthStrip(pm, true, [...new Set(feeMonthsAll().map(x => x.slice(0, 4)))]) +
      (joinDue(S.member)
        ? `<p style="margin:10px 0 0">رسوم الانتساب: <b class="fstate ${pm.join ? "p" : "u"}">${pm.join ? "مدفوعة" : "غير مدفوعة"}</b></p>`
        : "")
    );
  })()}${monthLegend()}
    ${
      pays.length
        ? `<details class="more"><summary>الدفعات المسجلة</summary><div class="tbl-wrap"><table><tr><th>الشهر</th><th>المبلغ</th><th>تاريخ الدفع</th></tr>${pays
            .sort((a, b) => paymentYm(a).localeCompare(paymentYm(b)) || (a.date || "").localeCompare(b.date || ""))
            .map(
              p =>
                `<tr><td>${p.type === "join" ? "رسوم الانتساب" : paymentYm(p) ? ymLabel(paymentYm(p)) : esc(p.note || "دفعة")}${p.legacy ? ' <span class="badge">سابقة</span>' : ""}</td><td>${fmtMoney(p.amount)}</td><td dir="ltr" style="text-align:end">${esc(p.date || "")}</td></tr>`,
            )
            .join("")}</table></div></details>`
        : '<p class="muted" style="margin-top:10px">لا دفعات مسجلة.</p>'
    }</div>`;
  await Promise.allSettled([renderMyTasks(), renderMyCustody()]);
}
