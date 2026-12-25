// شاشة الترحيب: تظهر مرة واحدة بعد تفعيل الحساب، ومعها البطاقة الرسمية
import { S } from "../core/state.js";
import { esc } from "../core/utils.js";
import { cardImage, saveCard } from "../member/membership-card.js";

const KEY = "nz_new";
// قبل إعادة التحميل مباشرة. again: حساب أُعيد تعيينه
export function markNew(num, again) {
  try {
    sessionStorage.setItem(KEY, num + "|" + (again ? 1 : 0));
  } catch (e) {}
}
// null إذا لم يكن الدخول بعد تفعيل، وإلا تكتمل عند الضغط على «ابدأ»
export async function welcome(num, m) {
  let f = "";
  try {
    f = sessionStorage.getItem(KEY) || "";
    sessionStorage.removeItem(KEY);
  } catch (e) {}
  const [n, again] = f.split("|");
  if (!n || n !== num || !window.__boot) return null;
  const url = await cardImage(num, m).catch(() => ""),
    name = String(m.name || S.profile.name || "").split(" ")[0],
    calm = window.__boot.calm,
    w = document.createElement("div");
  w.className = "wl";
  w.tabIndex = -1;
  w.setAttribute("role", "dialog");
  w.setAttribute("aria-modal", "true");
  w.setAttribute("aria-label", "تم تفعيل حسابك");
  w.innerHTML = `<div class="mid"><div class="bd"><i></i><i></i>${window.__boot.mark}</div>
    <h2><span>تم تفعيل حسابك يا</span> <span data-notr>${esc(name)}</span></h2><p class="hi">${again === "1" ? "أهلاً بعودتك إلى عشيرة الجوالة" : "أهلاً بك في عشيرة الجوالة"}</p>
    ${url ? `<div class="cd"><img src="${url}" alt="بطاقة العضوية"><i></i></div><button class="sv">حفظ البطاقة صورة</button>` : ""}
    <p class="nt">احفظ رقم عضويتك، تحتاجه مع كلمة السر للدخول من جهاز آخر.</p></div><button class="go">ابدأ</button>`;
  document.body.append(w);
  const q = s => w.querySelector(s),
    an = (e, k, d, o = {}) => e?.animate(k, { duration: d, fill: "both", easing: "cubic-bezier(.2,.8,.2,1)", ...o }),
    up = (e, delay) => an(e, [{ opacity: 0, transform: "translateY(14px)" }, { opacity: 1, transform: "none" }], 400, { delay });
  const done = new Promise(r => {
    q(".go").onclick = async () => {
      if (!calm) await an(w, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(1.04)" }], 280, { easing: "ease-in" }).finished.catch(() => {});
      w.remove();
      r();
    };
  });
  if (url) q(".sv").onclick = () => saveCard(url, num);
  if (calm) {
    w.classList.add("done");
    await window.__boot.end("welcome");
  } else {
    [q(".bd"), q("h2"), q(".hi"), q(".cd"), q(".sv"), q(".nt"), q(".go")].forEach(e => e && (e.style.visibility = "hidden"));
    const b = q(".bd").getBoundingClientRect();
    await window.__boot.end("welcome", { x: b.left, y: b.top, w: b.width });
    w.querySelectorAll('[style*="hidden"]').forEach(e => (e.style.visibility = ""));
    // البوصلة تصير علامة صح
    an(q(".face"), [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(.5)" }], 240);
    an(q(".ring"), [{ opacity: 1 }, { opacity: 0 }], 260);
    an(q(".cmp"), [{ transform: "none" }, { transform: "scale(.9)", offset: 0.5 }, { transform: "none" }], 420);
    an(q(".chk"), [{ strokeDashoffset: 100, opacity: 1 }, { strokeDashoffset: 0, opacity: 1 }], 360, { delay: 180 });
    w.querySelectorAll(".bd i").forEach((e, i) => an(e, [{ transform: "none", opacity: 0.4 }, { transform: `scale(${1.35 + i * 0.36})`, opacity: 0.16 - i * 0.05 }], 620, { delay: 200 + i * 110 }));
    up(q("h2"), 420);
    up(q(".hi"), 500);
    an(q(".cd"), [{ opacity: 0, transform: "translateY(-60px) scale(.86) rotate(-5deg)" }, { opacity: 1, transform: "translateY(8px) scale(1.02) rotate(.6deg)", offset: 0.65 }, { opacity: 1, transform: "none" }], 720, { delay: 620 });
    an(q(".cd i"), [{ transform: "translateX(-110%)" }, { transform: "translateX(110%)" }], 750, { delay: 1240, easing: "ease-in-out" });
    up(q(".sv"), 1360);
    up(q(".nt"), 1440);
    up(q(".go"), 1520);
  }
  w.focus({ preventScroll: true });
  return { done };
}
