// نموذج تعبئة يوم واحد في مسابقة: يستعمله العضو، ويستعمله المدير عند التصحيح والتقييم
import { ICONS } from "../core/icons.js";
import { esc } from "../core/utils.js";
import { answered, critMax, critPts, critsOn, dayPts } from "./comp-core.js";
import { critDesc, num, whenTxt } from "./competitions.js";

const field = (k, v, ro) => {
  const d = ro ? "disabled" : "";
  if (k.k === "yes")
    return `<div class="op">${[
      [1, "تم"],
      [0, "لم يتم"],
    ]
      .map(([x, t]) => `<button type="button" data-v="${x}" class="${answered(k, v) && +v === x ? "on" : ""}" aria-pressed="${answered(k, v) && +v === x}" ${d}>${t}</button>`)
      .join("")}</div>`;
  if (k.k === "one" || k.k === "list") {
    const on = o => (k.k === "one" ? v === o.i : (v || []).includes(o.i));
    return `<div class="op">${k.o.map(o => `<button type="button" data-v="${esc(o.i)}" class="${on(o) ? "on" : ""}" aria-pressed="${on(o)}" ${d}><span data-notr>${esc(o.t)}</span> <small dir="ltr">${num(o.p)}</small></button>`).join("")}</div>`;
  }
  if (k.k === "num")
    return `<div class="nst"><button type="button" data-s="1" aria-label="زيادة" ${d}>${ICONS.plus}</button><input inputmode="decimal" dir="ltr" value="${answered(k, v) ? esc(v) : ""}" placeholder="0" aria-label="${esc(k.t)}" ${d}><button type="button" data-s="-1" aria-label="إنقاص" ${d}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg></button>${k.u ? `<span class="mu" data-notr>${esc(k.u)}</span>` : ""}</div>`;
  return `<textarea maxlength="500" placeholder="اكتب هنا…" aria-label="${esc(k.t)}" ${d}>${esc(v || "")}</textarea>`;
};
const sub = k => {
  const l = [];
  if (k.once || (k.w?.length && k.w.length < 7)) l.push(`<span>${whenTxt(k)}</span>`);
  if (k.k === "num") l.push(`<span>${critDesc(k)}</span>`);
  if (k.k === "text" && k.m === "rate") l.push(`<span>يقيّمها المدير</span> · <span>حتى ${num(k.p)}</span>`);
  return l.length ? `<div class="mu">${l.join(" · ")}</div>` : "";
};
export const pillOf = (k, v, r) => {
  if (k.k === "text" && k.m === "rate" && answered(k, v) && r === undefined) return ["", "بانتظار التقييم"];
  const p = critPts(k, v, r);
  return answered(k, v) ? [p ? "on" : "", `+${num(p)}`] : ["", `${num(critMax(k))}`];
};
// st = { a: الإجابات, r: التقييم }. rate: يظهر حقل التقييم للمدير
export function fillForm(c, dn, st, { ro = false, rate = false } = {}) {
  const list = critsOn(c, dn);
  return (c.secs || [])
    .map(s => [s, list.filter(k => k.s === s.i)])
    .filter(([, l]) => l.length)
    .map(
      ([s, l]) => `<div class="sec"><span data-notr>${esc(s.t)}</span><small data-sec="${esc(s.i)}"></small></div><div class="card">${l
        .map(k => {
          const [cl, t] = pillOf(k, st.a[k.i], st.r[k.i]);
          return `<div class="crw" data-k="${esc(k.i)}"><div class="cfx"><div><b data-notr>${esc(k.t)}</b>${sub(k)}</div><span class="pt ${cl}">${t}</span></div>${field(k, st.a[k.i], ro)}${
            rate && k.k === "text" && k.m === "rate" && answered(k, st.a[k.i])
              ? `<label class="rtl"><span>التقييم من ${num(k.p)}</span><input inputmode="decimal" dir="ltr" data-rate value="${st.r[k.i] ?? ""}" placeholder="—"></label>`
              : ""
          }</div>`;
        })
        .join("")}</div>`,
    )
    .join("");
}
export function bindFill(root, c, dn, st, onChange) {
  const list = critsOn(c, dn);
  const paint = () => {
    list.forEach(k => {
      const e = root.querySelector(`[data-k="${k.i}"] .pt`);
      if (!e) return;
      const [cl, t] = pillOf(k, st.a[k.i], st.r[k.i]);
      e.className = "pt " + cl;
      e.textContent = t;
    });
    (c.secs || []).forEach(s => {
      const e = root.querySelector(`[data-sec="${s.i}"]`),
        l = list.filter(k => k.s === s.i);
      if (e) e.textContent = `${num(l.reduce((a, k) => a + critPts(k, st.a[k.i], st.r[k.i]), 0))} من ${num(l.reduce((a, k) => a + critMax(k), 0))}`;
    });
    onChange?.(dayPts(c, dn, st.a, st.r), false);
  };
  const set = (k, v) => {
    if (v === undefined) delete st.a[k.i];
    else st.a[k.i] = v;
    paint();
    onChange?.(dayPts(c, dn, st.a, st.r), true);
  };
  list.forEach(k => {
    const box = root.querySelector(`[data-k="${k.i}"]`);
    if (!box) return;
    box.querySelectorAll("[data-v]").forEach(
      b =>
        (b.onclick = () => {
          const x = b.dataset.v;
          if (k.k === "yes") set(k, st.a[k.i] === +x ? undefined : +x);
          else if (k.k === "one") set(k, st.a[k.i] === x ? undefined : x);
          else {
            const l = new Set(st.a[k.i] || []);
            l.has(x) ? l.delete(x) : l.add(x);
            set(k, l.size ? [...l] : undefined);
          }
          box.querySelectorAll("[data-v]").forEach(y => {
            const on = k.k === "yes" ? st.a[k.i] === +y.dataset.v : k.k === "one" ? st.a[k.i] === y.dataset.v : (st.a[k.i] || []).includes(y.dataset.v);
            y.classList.toggle("on", on);
            y.setAttribute("aria-pressed", on);
          });
        }),
    );
    const inp = box.querySelector(".nst input");
    if (inp) {
      const put = v => {
        const n = v === "" ? undefined : Math.min(k.mx, Math.max(0, Math.round((parseFloat(v) || 0) * 100) / 100));
        if (n !== undefined && String(n) !== v) inp.value = n;
        set(k, n);
      };
      inp.oninput = () => /^\d*\.?$|^\d+\.\d*0$/.test(inp.value) && inp.value.endsWith(".") ? 0 : put(inp.value.replace(/[^\d.]/g, ""));
      inp.onblur = () => put(inp.value.replace(/[^\d.]/g, ""));
      box.querySelectorAll("[data-s]").forEach(b => (b.onclick = () => put((inp.value = String((+inp.value || 0) + +b.dataset.s)))));
    }
    const tx = box.querySelector("textarea");
    if (tx) tx.oninput = () => set(k, tx.value.trim() ? tx.value : undefined);
    const rt = box.querySelector("[data-rate]");
    if (rt)
      rt.oninput = () => {
        const v = rt.value.replace(/[^\d.]/g, "");
        if (v === "") delete st.r[k.i];
        else {
          st.r[k.i] = Math.min(k.p, Math.max(0, +v || 0));
          if (+v > k.p) rt.value = k.p;
        }
        paint();
        onChange?.(dayPts(c, dn, st.a, st.r), true);
      };
  });
  paint();
}
