// حساب الالتزام: الحضور والغياب والتنبيهات
import { COUNTS, INACTIVE, LATE_EARLY } from "../core/constants.js";
import { ICONS } from "../core/icons.js";
import { MT, OFF, S, activeYear, typesFor, viewYear } from "../core/state.js";

function rating(r) {
  const t = S.settings.thresholds;
  if (r == null) return "—";
  if (r >= t.excellent) return "متميز";
  if (r >= t.committed) return "ملتزم";
  if (r >= t.follow) return "يحتاج متابعة";
  if (r >= t.warn) return "تنبيه";
  return "إنذار";
}
// records: {1:"حاضر", 2:"غائب", ...} حسب رقم الشهر
// الانقطاع: غيابات بدون عذر منذ آخر حضور. العذر لا يزيد العدّ ولا يصفّره، والتوقف والمؤتمر يُتخطّيان، والسنة السابقة موصولة بالحالية
export const wentIn = (recs, y) => typesFor(y).some((t, i) => !OFF(t) && t !== "مؤتمر" && COUNTS.has((recs || {})[i + 1]));
function absRun(recs, prev, y = viewYear()) {
  let run = 0,
    exc = 0;
  for (const [yy, r] of [
    [y, recs],
    [y - 1, prev],
  ]) {
    const ty = typesFor(yy);
    for (let m = 12; m >= 1; m--) {
      const st = (r || {})[m];
      if (!st || OFF(ty[m - 1]) || ty[m - 1] === "مؤتمر") continue;
      if (COUNTS.has(st)) return { run, exc, last: { m, y: yy } };
      if (st === "غائب") run++;
      else if (st === "غائب بعذر") exc++;
    }
  }
  return { run, exc, last: null };
}
export const timesRow = n => (n === 1 ? "مرة واحدة" : n === 2 ? "مرتين متتاليتين" : `${n} ${n <= 10 ? "مرات" : "مرة"} متتالية`);
export const absN = n => (n === 1 ? "غياب واحد" : n === 2 ? "غيابان" : `${n} ${n <= 10 ? "غيابات" : "غياباً"}`),
  onceN = n => (n === 1 ? "مرة" : n === 2 ? "مرتين" : `${n} ${n <= 10 ? "مرات" : "مرة"}`);
export const lastSeen = l => (!l ? "لم يُسجَّل له حضور بعد" : `آخر حضور في شهر ${l.m}${l.y !== activeYear() ? " سنة " + l.y : ""}`);
export const alertHTML = (a, css = "") => `<div class="alert ${a.k}" style="${css}"><span class="ii">${ICONS.warn}</span><span>${a.t}</span></div>`;
export function computeStats(records, member, prev) {
  const types = MT();
  const c = { حاضر: 0, متأخر: 0, "مغادرة مبكرة": 0, "غائب بعذر": 0, غائب: 0 };
  let reg = 0,
    ok = 0,
    mReg = 0,
    mOk = 0,
    aReg = 0,
    aOk = 0,
    conf = null;
  for (let m = 1; m <= 12; m++) {
    const st = records[m];
    const ty = types[m - 1];
    if (!st || OFF(ty)) continue;
    if (ty === "مؤتمر") {
      conf = st;
      continue;
    }
    if (st === LATE_EARLY) {
      c["متأخر"]++;
      c["مغادرة مبكرة"]++;
    } else c[st] = (c[st] || 0) + 1;
    reg++;
    if (COUNTS.has(st)) ok++;
    if (ty === "لقاء") {
      mReg++;
      if (COUNTS.has(st)) mOk++;
    }
    if (ty === "نشاط") {
      aReg++;
      if (COUNTS.has(st)) aOk++;
    }
  }
  const rate = reg ? ok / reg : null;
  const alerts = [];
  const A = S.settings.alerts;
  const ab = absRun(records, prev),
    add = (k, t) => alerts.push({ k, t });
  if (ab.run >= (+A.run || 2)) add("cut", `انقطاع: غاب ${timesRow(ab.run)}`);
  else {
    if (c["غائب"] >= (+A.absent || 3)) add("gap", `غياب متقطع: ${absN(c["غائب"])} هذه السنة`);
    if (ab.exc >= (+A.exc || 3)) add("exc", `اعتذارات متكررة: ${timesRow(ab.exc)}`);
  }
  if (c["متأخر"] >= A.late) add("oth", "تأخير متكرر");
  if (c["مغادرة مبكرة"] >= A.early) add("oth", "مغادرة متكررة");
  if (conf === "غائب") add("oth", "غياب عن المؤتمر بدون عذر");
  const inactive = member && INACTIVE.has(member.status);
  return {
    c,
    reg,
    ok,
    mReg,
    mOk,
    aReg,
    aOk,
    rate,
    rating: rating(rate),
    meet: mReg ? mOk / mReg : null,
    act: aReg ? aOk / aReg : null,
    conf,
    alerts: inactive ? [] : alerts,
    inactive,
    last: ab.last,
    run: ab.run,
    exc: ab.exc,
  };
}
