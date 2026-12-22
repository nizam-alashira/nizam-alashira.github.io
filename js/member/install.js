// تثبيت التطبيق على الشاشة الرئيسية
import { ICONS } from "../core/icons.js";
import { S } from "../core/state.js";
import { isIOS, isInstalled, isPhone } from "../core/utils.js";
import { tourSeen } from "./tour.js";

export function offerInstall() {
  if (isInstalled() || !isPhone() || !S.user) return;
  try {
    if (localStorage.getItem("nz_inst")) return;
  } catch (e) {
    return;
  }
  if (document.querySelector(".mdl,.tour") || S.tab !== "home" || !tourSeen()) return void setTimeout(offerInstall, 3000);
  try {
    localStorage.setItem("nz_inst", "1");
  } catch (e) {}
  installSheet();
}
export function installSheet() {
  const ios = isIOS(),
    pr = window.__inst,
    w = document.createElement("div");
  w.className = "mdl";
  const steps = ios
    ? [
        [ICONS.share, "اضغط زر المشاركة في المتصفح"],
        [ICONS.plus, "اختر «إضافة إلى الشاشة الرئيسية»"],
        [ICONS.check, "اضغط «إضافة»"],
      ]
    : [
        [
          '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>',
          "افتح قائمة المتصفح (النقاط الثلاث)",
        ],
        [ICONS.plus, "اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية»"],
        [ICONS.check, "أكّد الإضافة"],
      ];
  w.innerHTML = `<div class="box inst" role="dialog" aria-modal="true" aria-label="ثبّت التطبيق على هاتفك"><img src="icon-180.png" alt="" width="68" height="68"><h3>ثبّت التطبيق على هاتفك</h3><p>يفتح من أيقونته مباشرة، وبدون شريط المتصفح.</p>
    ${pr ? "" : `<ol>${steps.map(([i, t]) => `<li><span>${i}</span><b>${t}</b></li>`).join("")}</ol>`}${ios ? '<p class="muted" style="font-size:13.5px">قد يطلب منك تسجيل الدخول مرة واحدة بعد التثبيت.</p>' : ""}
    ${pr ? '<button class="btn block" data-a="go">تثبيت الآن</button>' : ""}<button class="btn block ${pr ? "ghost" : ""}" data-a="x" style="margin-top:8px">${pr ? "لاحقاً" : "فهمت"}</button></div>`;
  w.onclick = async e => {
    const a = e.target.dataset?.a;
    if (a === "go") {
      w.remove();
      try {
        pr.prompt();
        await pr.userChoice;
      } catch (x) {}
      window.__inst = null;
    } else if (a === "x" || e.target === w) w.remove();
  };
  document.body.append(w);
}
