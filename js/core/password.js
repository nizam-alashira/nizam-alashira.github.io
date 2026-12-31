// كلمة السر: الشروط وزر الإظهار
import { PWR } from "../auth/screens.js";
import { $ } from "./utils.js";

// زر إظهار/إخفاء كلمة السر. الرسمة تصف الحالة الآن: مشطوبة = مخفية، مفتوحة = ظاهرة
const EYE_ON =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
const EYE_OFF =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 3l18 18M10.6 5.1A10.8 10.8 0 0 1 12 5c6.5 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4.2M6.6 6.6C3.9 8.4 2 12 2 12s3.5 7 10 7c1.9 0 3.6-.6 5-1.4M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';
export function addEyes(root = document) {
  root.querySelectorAll('input[type="password"]').forEach(inp => {
    if (inp.parentNode.classList.contains("pw")) return;
    const w = document.createElement("div");
    w.className = "pw";
    inp.parentNode.insertBefore(w, inp);
    w.append(inp);
    const b = document.createElement("button");
    b.type = "button";
    b.className = "eye";
    b.innerHTML = EYE_OFF;
    b.setAttribute("aria-label", "إظهار كلمة السر");
    b.setAttribute("aria-pressed", "false");
    b.onclick = () => {
      const show = inp.type === "password";
      inp.type = show ? "text" : "password";
      b.innerHTML = show ? EYE_ON : EYE_OFF;
      b.setAttribute("aria-pressed", String(show));
      b.setAttribute("aria-label", show ? "إخفاء كلمة السر" : "إظهار كلمة السر");
    };
    w.append(b);
  });
}
export const pwOk = p => Object.values(PWR).every(f => f(p));
export function bindRules(inputSel, listSel) {
  $(inputSel).addEventListener("input", e => {
    const p = e.target.value;
    document.querySelectorAll(listSel + " li").forEach(li => li.classList.toggle("ok", PWR[li.dataset.r](p)));
  });
}
export const RULES_HTML =
  '<li data-r="len">8 أحرف أو أكثر</li><li data-r="up">حرف كبير A-Z</li><li data-r="lo">حرف صغير a-z</li><li data-r="sp">رمز خاص !@#$</li>';
