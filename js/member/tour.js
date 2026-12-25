// جولة أول دخول
import { S, anyRole } from "../core/state.js";
import { $, wide } from "../core/utils.js";

// الإعلانات اللي ما انقرأت بتطلع كعدد على تبويب الإعلانات
// بتطلع لحالها مرة وحدة، وبتنعاد من «حسابي». بتضوّي على الزر الحقيقي وبتشرحه بسطر
const at = k => (wide() ? `[data-side="${k}"]` : `[data-tab="${k}"]`); // الشريط السفلي، أو القائمة الجانبية على اللابتوب
const TOUR = () => [
  [null, "أهلاً بك في نظام العشيرة", "جولة سريعة تعرّفك على أهم الأماكن."],
  ["#qr-b", "رمز حضورك", "اعرضه على قائد الحضور يوم اللقاء. اضغط عليه ليكبر."],
  [at("rec"), "سجلي", "حضورك ورسومك وتكاليفك، شهراً بشهر."],
  [at("clan"), "العشيرة", "ترتيب الرهوط ولوحة الشرف."],
  [at("ann"), "الإعلانات", "كل جديد هنا، والرقم الأحمر يعني إعلاناً لم تقرأه."],
  ...(anyRole() ? [[at("lead"), "القيادة", "صفحات دورك وصلاحياتك."]] : []),
  [wide() ? '[data-side="account"]' : "#b-av", "حسابك", "اللغة والوضع الداكن وتغيير كلمة السر، وإعادة هذه الجولة."],
];
export const tourKey = () => "nz_tour_" + (S.profile?.memberNumber || "");
export const tourSeen = () => {
  try {
    return !!localStorage.getItem(tourKey());
  } catch (e) {
    return true;
  }
};
function startTour() {
  document.querySelector(".tour")?.remove();
  const st = TOUR().filter(([q]) => !q || document.querySelector(q)),
    w = document.createElement("div");
  w.className = "tour";
  let i = 0;
  try {
    localStorage.setItem(tourKey(), "1");
  } catch (e) {}
  w.innerHTML = '<div class="thole"></div><div class="tbox" role="dialog" aria-modal="true" aria-live="polite" tabindex="-1"></div>';
  document.body.append(w);
  const hole = w.firstChild,
    box = w.lastChild,
    place = () => {
      const q = st[i][0],
        e = q && document.querySelector(q);
      w.classList.toggle("nohole", !e);
      box.style.bottom = "auto";
      if (!e) {
        box.style.top = "50%";
        box.style.transform = "translate(-50%,-50%)";
        return;
      }
      const r = e.getBoundingClientRect(),
        p = 7,
        H = innerHeight,
        bh = box.offsetHeight;
      Object.assign(hole.style, {
        left: r.left - p + "px",
        top: r.top - p + "px",
        width: r.width + 2 * p + "px",
        height: r.height + 2 * p + "px",
        borderRadius: q === "#qr-b" ? "24px" : wide() ? "19px" : "40px",
      });
      box.style.transform = "translateX(-50%)";
      if (r.top > H / 2) {
        box.style.top = "auto";
        box.style.bottom = H - r.top + p + 14 + "px";
      } else box.style.top = Math.min(H - bh - 12, r.bottom + p + 14) + "px";
    };
  const end = () => {
    removeEventListener("resize", place);
    removeEventListener("hashchange", end);
    document.removeEventListener("keydown", key);
    w.remove();
  };
  const draw = () => {
    const [, t, d] = st[i],
      last = i === st.length - 1;
    box.innerHTML = `${i ? "" : '<img src="logo.svg" alt="" width="72" height="72">'}<h3>${t}</h3><p>${d}</p><div class="tdots" aria-hidden="true">${st.map((_, k) => `<i class="${k === i ? "on" : ""}"></i>`).join("")}</div><div class="tact"><button class="btn ghost" data-t="${i ? "prev" : "skip"}">${i ? "السابق" : "تخطّي"}</button><button class="btn" data-t="next">${last ? "ابدأ" : i ? "التالي" : "ابدأ الجولة"}</button></div>${i && !last ? '<button class="lnk tskip" data-t="skip">تخطّي الجولة</button>' : ""}`;
    place();
    box.focus({ preventScroll: true });
  };
  const act = a => {
    if (a === "skip" || (a === "next" && i === st.length - 1)) return end();
    i = Math.max(0, i + (a === "next" ? 1 : -1));
    draw();
  };
  const key = e => {
    if (e.key === "Escape") end();
  };
  w.onclick = e => {
    const a = e.target.dataset?.t;
    if (a) act(a);
  };
  addEventListener("resize", place);
  addEventListener("hashchange", end);
  document.addEventListener("keydown", key);
  draw();
}
// بتستنى لتجهز صفحة البطاقة وما يكون في نافذة مفتوحة
export function offerTour() {
  if (!S.user || tourSeen()) return;
  if (document.querySelector(".mdl,.tour") || S.tab !== "home" || S.sub || !$("#qr-b")) {
    setTimeout(offerTour, 1500);
    return;
  }
  scrollTo(0, 0);
  startTour();
}
