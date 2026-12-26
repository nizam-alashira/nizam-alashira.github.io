// الرسوم البيانية
import { COUNTS, LATE_EARLY, MONTHS, STATUSES } from "../core/constants.js";
import { MT, OFF } from "../core/state.js";
import { $, esc, pct } from "../core/utils.js";
import { flG, rahtBar } from "./foulard.js";
import { groupByRaht, isRahtGroup } from "./groups.js";

// نسبة الحضور لكل شهر. نفس قاعدة نسبة كل عضو: أشهر التوقف برا، والمؤتمر بيتابَع لحاله وما بيدخل بالنسب
export const monthRates = (nums, recsByMonth, types) =>
  recsByMonth.map((mr, i) => {
    if (OFF(types[i])) return { v: null, n: 0, stop: true };
    const l = Object.entries(mr)
      .filter(([n]) => nums.has(n))
      .map(([, r]) => r.status);
    return { v: l.length ? l.filter(s => COUNTS.has(s)).length / l.length : null, n: l.length, conf: types[i] === "مؤتمر" };
  });
export function chartsHTML(active, recsByMonth) {
  const types = MT();
  const nums = new Set(active.map(m => m.num));
  const per = monthRates(nums, recsByMonth, types);
  const confI = types.indexOf("مؤتمر"),
    cst = {};
  STATUSES.forEach(k => (cst[k] = 0));
  if (confI >= 0)
    Object.entries(recsByMonth[confI]).forEach(([n, r]) => {
      if (nums.has(n) && cst[r.status] != null) cst[r.status]++;
    });
  const ctot = Object.values(cst).reduce((a, b) => a + b, 0),
    cmiss = [...nums].filter(n => confI >= 0 && !recsByMonth[confI][n]).length;
  CH.months = per;
  const st = {};
  STATUSES.forEach(k => (st[k] = 0));
  recsByMonth.forEach((mr, i) => {
    if (OFF(types[i]) || types[i] === "مؤتمر") return;
    Object.entries(mr).forEach(([n, r]) => {
      if (nums.has(n) && st[r.status] != null) st[r.status]++;
    });
  });
  const tot = Object.values(st).reduce((a, b) => a + b, 0);
  const COL = { حاضر: "var(--ok)", متأخر: "#E0A100", "مغادرة مبكرة": "#E8730C", [LATE_EARLY]: "#B4530A", "غائب بعذر": "#9AA0A6", غائب: "var(--bad)" };
  const rahtRates = Object.entries(groupByRaht(active))
    .filter(([r, l]) => l.length && isRahtGroup(r))
    .map(([r, l]) => {
      let ok = 0,
        all = 0;
      l.forEach(m =>
        recsByMonth.forEach((mr, i) => {
          const x = mr[m.num];
          if (x && !OFF(types[i]) && types[i] !== "مؤتمر") {
            all++;
            if (COUNTS.has(x.status)) ok++;
          }
        }),
      );
      return [r, all ? ok / all : null];
    });
  const confCard = ctot
    ? `<div class="card"><h3>المؤتمر</h3><p class="muted" style="margin:-4px 0 10px;font-size:13px">يُتابَع منفصلاً ولا يدخل في نسب الالتزام، والغياب عنه بدون عذر يُظهر تنبيهاً.</p>
    <div class="kpis"><div class="kpi"><div class="v">${cst["حاضر"] + cst["متأخر"] + cst["مغادرة مبكرة"] + cst[LATE_EARLY]}</div><div class="l">حضروا</div></div><div class="kpi"><div class="v">${cst["غائب"]}</div><div class="l">غابوا بدون عذر</div></div><div class="kpi"><div class="v">${cst["غائب بعذر"]}</div><div class="l">بعذر</div></div><div class="kpi"><div class="v">${cmiss}</div><div class="l">غير مسجّلين</div></div></div></div>`
    : "";
  if (!tot)
    return (
      confCard +
      '<div class="card"><h3>الرسوم البيانية</h3><p class="muted" style="margin:0">تظهر نسب الالتزام بعد تسجيل أول لقاء أو نشاط (غير المؤتمر).</p></div>'
    );
  return (
    confCard +
    `<div class="card chart"><h3>نسبة الالتزام شهرياً</h3>
    <div class="vbars" id="ch-m" role="img" aria-label="نسبة الالتزام لكل شهر">${per.map((p, i) => `<div class="c ${p.v == null ? "na" : ""} ${p.conf ? "cf" : ""}" data-i="${i}" tabindex="0"><i style="height:${p.v == null ? 0 : Math.max(2, p.v * 100)}%"></i></div>`).join("")}</div>
    <div class="xl">${per.map((_, i) => `<span>${i + 1}</span>`).join("")}</div><div class="cap" id="ch-cap">اضغط على شهر لعرض نسبته</div></div>
  <div class="card"><h3>الالتزام حسب الرهط</h3><div class="hbars">${rahtRates.map(([r, v]) => `<div class="r fr"><span class="flr">${flG(r, 24)}<span>${esc(r)}</span></span><div class="t"><i style="width:${(v || 0) * 100}%;background:${rahtBar(r)}"></i></div><b>${pct(v)}</b></div>`).join("")}</div></div>
  <div class="card"><h3>توزيع حالات الحضور</h3><div class="stack" role="img" aria-label="توزيع الحالات">${STATUSES.filter(k => st[k])
    .map(k => `<i style="flex:${st[k]};background:${COL[k]}" title="${k}: ${st[k]}"></i>`)
    .join("")}</div>
    <div class="lgd">${STATUSES.filter(k => k !== LATE_EARLY || st[k])
      .map(
        k => `<span><i style="background:${COL[k]}"></i>${k} <b>${st[k]}</b> <span class="muted">(${Math.round((st[k] / tot) * 100)}%)</span></span>`,
      )
      .join("")}</div></div>`
  );
}
const CH = { months: [] };
export function bindCharts() {
  const box = $("#ch-m");
  if (!box) return;
  const show = c => {
    const i = +c.dataset.i,
      p = CH.months[i];
    box.querySelectorAll(".c").forEach(x => x.classList.toggle("sel", x === c));
    $("#ch-cap").innerHTML = p.stop
      ? `${MONTHS[i]}: ${MT()[i]}`
      : p.conf
        ? `${MONTHS[i]}: مؤتمر${p.v == null ? "" : ` <b>${pct(p.v)}</b>`} <span class="muted">(لا يدخل في النسبة)</span>`
        : p.v == null
          ? `${MONTHS[i]}: لم يُسجَّل حضور`
          : `${MONTHS[i]}: <b>${pct(p.v)}</b> <span class="muted">(${p.n} عضو)</span>`;
  };
  box.querySelectorAll(".c").forEach(c => {
    c.onclick = () => show(c);
    c.onmouseenter = () => show(c);
    c.onkeydown = e => {
      if (e.key === "Enter") show(c);
    };
  });
}
