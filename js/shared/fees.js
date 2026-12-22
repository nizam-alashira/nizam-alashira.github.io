// حساب الرسوم: المطلوب والمدفوع والمتأخر
import { INACTIVE } from "../core/constants.js";
import { ask } from "../core/dialogs.js";
import { S, activeYear, viewYear } from "../core/state.js";
import { esc, fmtMoney } from "../core/utils.js";

// تأكيد تسجيل الرسوم. إن شملت شهر 12 / 2026 يظهر خيار إضافته إلى الصندوق (مطفأ). يرجع null عند الإلغاء
export function askFees(text, months, fee) {
  if (!months.includes(PRE_YM)) return ask(text, "تسجيل", false).then(ok => (ok ? { pre: false } : null));
  return new Promise(res => {
    const w = document.createElement("div");
    w.className = "mdl";
    w.innerHTML = `<div class="box" role="dialog" aria-modal="true"><p>${esc(text)}</p>
      <label class="chk" style="font-weight:600"><input type="checkbox" id="pre-in"> <span>${esc(`أضف دفعة ${ymLabel(PRE_YM)} إلى الصندوق (دفعها الآن)`)}</span></label>
      <p class="muted" style="font-size:13px;font-weight:400;margin:2px 0 8px">اتركه دون علامة إن كانت محسوبة في الصندوق من قبل.</p>
      <p id="pre-sum" role="status" style="margin:0 0 12px"></p>
      <div class="row"><button class="btn ghost" data-a="0">إلغاء</button><button class="btn" data-a="1">تسجيل</button></div></div>`;
    const c = w.querySelector("#pre-in"),
      sum = () => {
        const n = (months.length - (c.checked ? 0 : 1)) * fee;
        w.querySelector("#pre-sum").textContent = n ? `سيُضاف إلى الصندوق: ${fmtMoney(n)}` : "لن يتغيّر الصندوق";
      };
    c.onchange = sum;
    sum();
    w.onclick = e => {
      const a = e.target.dataset?.a;
      if (a !== undefined || e.target === w) {
        w.remove();
        res(a === "1" ? { pre: c.checked } : null);
      }
    };
    document.body.append(w);
  });
}
export function feeDue(member) {
  return member && INACTIVE.has(member.status) ? 0 : S.settings.monthlyFee * 12;
}
// الرسوم: كل سنة مطلوب فيها 12 شهر فقط (سنة 2026 فيها ديسمبر فقط)، ومالياً كل السنين تنحسب مع بعض
export const feeKey = (num, ym) => `${ym}-${num}`;
export const ymNow = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};
export const ymLabel = ym => `شهر ${+ym.slice(5)} / ${ym.slice(0, 4)}`;
// كل أشهر الرسوم من بداية الحسبة لآخر السنة الحالية
// رسوم هذا الشهر موجودة في الصندوق مسبقاً (ضمن رأس المال)، فلا تُضاف إليه إلا باختيار قائد المالية
export const PRE_YM = "2026-12";
// في شهر 12 يمكن الدفع مسبقاً عن السنة القادمة
export const payYear = () => activeYear() + (new Date().getMonth() === 11 ? 1 : 0);
export function feeMonthsAll() {
  const end = `${Math.max(payYear(), viewYear())}-12`;
  const st = S.settings.feeStart || "2026-12";
  const out = [];
  let [y, m] = st.split("-").map(Number);
  while (`${y}-${String(m).padStart(2, "0")}` <= end) {
    out.push(`${y}-${String(m).padStart(2, "0")}`);
    if (++m > 12) {
      m = 1;
      y++;
    }
  }
  return out;
}
// أشهر سنة معيّنة
export const feeMonths = (y = viewYear()) => feeMonthsAll().filter(x => x.startsWith(y + "-"));
export const paymentYm = p => (p.type === "join" ? "" : p.ym || (p.month ? `${p.year || 2027}-${String(p.month).padStart(2, "0")}` : ""));
export function paidMonths(pays) {
  const set = new Set(),
    fee = +S.settings.monthlyFee || 0,
    fm = feeMonthsAll();
  let credit = 0;
  (pays || []).forEach(p => {
    if (p.type === "join") return;
    const ym = paymentYm(p);
    if (ym) {
      if (fm.includes(ym)) set.add(ym);
    } else credit += +p.amount || 0;
  });
  const legacy = new Set(); // دفعات قديمة بمبلغ إجمالي: تُغطّي الأشهر بالترتيب
  for (const ym of fm) {
    if (!(fee > 0 && credit >= fee - 1e-9)) break;
    if (!set.has(ym)) {
      set.add(ym);
      legacy.add(ym);
      credit -= fee;
    }
  }
  set.legacy = legacy;
  set.join = (pays || []).some(p => p.type === "join");
  return set;
}
// رسوم الانتساب للأعضاء الجدد (مرة واحدة)
export const joinDue = m => !!m && !INACTIVE.has(m.status) && (m.joinFee === true || (m.joinFee === undefined && m.status === "مستجد"));
// المتأخر: كل الأشهر المستحقة لحد اليوم من كل السنين
export const lateOf = pm => feeMonthsAll().filter(ym => ym <= ymNow() && !pm.has(ym));
// توزيع مبلغ على الأشهر غير المدفوعة بالترتيب (الأقدم أولاً) حتى نهاية السنة الفعّالة
export function spreadPay(pm, amount) {
  const fee = +S.settings.monthlyFee || 0,
    free = feeMonthsAll().filter(ym => +ym.slice(0, 4) <= payYear() && !pm.has(ym)),
    max = free.length * fee;
  if (!(fee > 0) || !(amount > 0)) return { months: [], max };
  const n = Math.round(amount / fee);
  if (Math.abs(n * fee - amount) > 1e-6) return { months: [], max, err: `المبلغ يجب أن يكون من مضاعفات ${fmtMoney(fee)}` };
  if (n > free.length)
    return {
      months: [],
      max,
      err: free.length ? `المبلغ أكبر من المتبقي. أقصى مبلغ حتى نهاية ${payYear()}: ${fmtMoney(max)}` : `كل الأشهر مدفوعة حتى نهاية ${payYear()}`,
    };
  return { months: free.slice(0, n), max, left: max - amount };
}
// «شهر 1 / 2027 إلى شهر 5 / 2027» والأشهر المتفرقة تُفصل بفاصلة
export function monthRange(l) {
  const all = feeMonthsAll(),
    g = [];
  l.forEach(ym => {
    const x = g[g.length - 1];
    if (x && all.indexOf(ym) === all.indexOf(x[1]) + 1) x[1] = ym;
    else g.push([ym, ym]);
  });
  return g.map(([a, b]) => (a === b ? ymLabel(a) : `${ymLabel(a)} إلى ${ymLabel(b)}`)).join("، ");
}
export function monthStrip(pm, big, years) {
  const now = ymNow(),
    fm = feeMonthsAll();
  years = years || [String(viewYear())];
  const rows = years.map(y => [y, fm.filter(x => x.startsWith(y + "-"))]).filter(([, l]) => l.length);
  return `<div role="img" aria-label="الأشهر المدفوعة: ${
    rows
      .flatMap(([, l]) => l)
      .filter(x => pm.has(x))
      .map(ymLabel)
      .join("، ") || "لا شيء"
  }">${rows.map(([y, l]) => `<div class="myr"><span>${y}</span><div class="mstrip ${big ? "big" : ""}">${l.map(ym => `<i class="${pm.has(ym) ? "p" : ym <= now ? "l" : ""} ${ym === now ? "cur" : ""}" title="${ymLabel(ym)}" style="grid-column:${+ym.slice(5)}">${+ym.slice(5)}</i>`).join("")}</div></div>`).join("")}</div>`;
}
// سنوات فيها متأخرات + السنة الحالية
export const lateYears = pm => [...new Set([...lateOf(pm).map(x => x.slice(0, 4)), String(activeYear())])].sort();
export const monthLegend = () =>
  '<div class="mlg"><span><i style="background:var(--okb)"></i>مدفوع</span><span><i style="background:var(--badb)"></i>متأخر</span><span><i style="background:var(--track)"></i>لم يحن بعد</span></div>';
